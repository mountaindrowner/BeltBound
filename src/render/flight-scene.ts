import Phaser from 'phaser';
import type { Game as GameController } from '../application/game.ts';
import { selectTarget } from '../application/selectors.ts';
import { missionMarkers } from '../application/navigation.ts';
import { visibleContacts } from '../domain/world.ts';
import { FixedStepAccumulator } from '../domain/clock.ts';
import { machineStatus, powerReport, wantsPower } from '../domain/colony.ts';
import { shieldCover, turretShots } from '../domain/defence.ts';
import { LINK_TICKS } from '../domain/boarding.ts';
import { enemyIntent, isDisabled } from '../domain/combat.ts';
import { enemyWeapon } from '../domain/encounters.ts';
import { sectorOf } from '../domain/commands.ts';
import { pulseSignals } from '../domain/scanner.ts';
import type { FlightInput } from '../domain/flight.ts';
import type { GameEvent } from '../domain/state.ts';
import { fittedModuleIds, shipStats } from '../domain/stats.ts';
import type { AssetRegistry, RegistryBackground, RegistrySprite } from './asset-registry.ts';
import { lerp, lerpAngle, quantizeHeading, rotateAnchor } from './pixel-math.ts';
import { advanceSkyClock, driftOffset, SkyBody, SkyScheduler, type SkyClock, type SkyDrift } from './sky-body.ts';

/** Pixels of sky-body rendering per frame, shared by every living body in the sector (see docs/testing/evidence/performance.md). */
const SKY_BUDGET = 5_000;


export interface FlightSceneDeps {
  readonly game: GameController;
  readonly registry: AssetRegistry;
  readonly readInput: () => FlightInput;
  readonly isPaused: () => boolean;
  /** Art-review override: show this sprite instead of the fitted ship. */
  readonly reviewSprite: () => string | null;
  readonly onFrame: () => void;
  readonly onReady: () => void;
  /** Where the player's course points in this sector, if anywhere. */
  readonly waypoint: () => { x: number; y: number } | null;
  /** Accessibility: no camera shake or flashes. */
  readonly reducedMotion: () => boolean;
}

/** One piece of an explosion: drifts, spins and fades. Render-only. */
interface Debris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  colour: number;
}

interface ParallaxLayer {
  readonly parallax: number;
  readonly tile?: Phaser.GameObjects.TileSprite;
  readonly landmark?: Phaser.GameObjects.Image;
  readonly screenAnchor?: readonly [number, number];
  readonly drift?: SkyDrift;
}

/** A living sky body: its static PNG shows until the first animated frame is ready in its texture. */
interface LivingSky {
  readonly body: SkyBody;
  readonly image: Phaser.GameObjects.Image;
  readonly key: string;
  readonly texture: Phaser.Textures.Texture;
  /** The body's pixel buffer as bytes, uploaded straight to the GPU (no 2D canvas in between). */
  readonly bytes: Uint8Array;
}

interface Fragment {
  readonly sprite: Phaser.GameObjects.Rectangle;
  readonly fromX: number;
  readonly fromY: number;
  age: number;
}

/**
 * Read-only presentation of the game. It steps the fixed clock through the
 * Game controller, then draws an interpolated snapshot. Effects here are
 * visual only: nothing in this file grants ore, credits or progress.
 */
export class FlightScene extends Phaser.Scene {
  private readonly deps: FlightSceneDeps;
  private readonly accumulator = new FixedStepAccumulator();
  private layers: ParallaxLayer[] = [];
  private living: LivingSky[] = [];
  private skyScheduler = new SkyScheduler([]);
  /** Sky time in seconds since the sector was entered; it stops while paused and with Reduce motion. */
  private skyClock: SkyClock | null = null;
  private ship!: Phaser.GameObjects.Image;
  private shipSpriteId = '';
  private shipMeta!: RegistrySprite;
  private exhausts: { sprite: Phaser.GameObjects.Image; ax: number; ay: number }[] = [];
  private exhaustFrames: readonly string[] = [];
  private readonly rocks = new Map<string, Phaser.GameObjects.Image>();
  private readonly contactSprites = new Map<string, Phaser.GameObjects.Image>();
  private overlay!: Phaser.GameObjects.Graphics;
  private fragments: Fragment[] = [];
  private pendingFragments: { x: number; y: number }[] = [];
  private frameCount = 0;
  private colonySprites: Phaser.GameObjects.Image[] = [];
  private colonyKey = '';
  private readonly droneSprites = new Map<string, Phaser.GameObjects.Image>();
  private enemySprite: Phaser.GameObjects.Image | null = null;
  private enemyId = '';
  private bursts: { x: number; y: number; age: number }[] = [];
  private debris: Debris[] = [];
  private fireballs: { x: number; y: number; age: number }[] = [];
  /** Camera shake: amplitude in pixels and time left in ms (feedback only, never gameplay). */
  private shakeAmp = 0;
  private shakeLeft = 0;
  private shipFlashLeft = 0;
  private enemyFlashLeft = 0;
  private lastEnemyHull = -1;
  private dockRing: { x: number; y: number; age: number } | null = null;
  /** Seconds since the last active pulse, or null; pings show for four seconds. */
  private pulseAge: number | null = null;
  private laneTransit = false;
  /** Frame timing for the performance check (masterplan §14.1): ms per frame for simulation, scene update, Phaser's draw submission and the whole frame interval. Ring of the last 900 frames. */
  readonly timing = { sim: new Float32Array(900), update: new Float32Array(900), render: new Float32Array(900), interval: new Float32Array(900), n: 0 };
  private renderStart = 0;
  private lastShieldHit = -100;
  private readonly landmarkSprites = new Map<string, Phaser.GameObjects.Image>();
  private readyFired = false;
  private arrived = false;

  constructor(deps: FlightSceneDeps) {
    super('flight');
    this.deps = deps;
  }

  preload(): void {
    const { registry } = this.deps;
    this.load.setPath('assets/');
    if (!this.textures.exists('sprites')) this.load.atlas('sprites', registry.atlas.image, registry.atlas.data);
    // Every sector's background, so jumping never waits on the network.
    for (const bg of Object.values(registry.backgrounds)) for (const layer of bg.layers) if (!this.textures.exists(layer.id)) this.load.image(layer.id, layer.file);
  }

  private background(): RegistryBackground {
    const id = sectorOf(this.deps.game.content, this.deps.game.state).background;
    const bg = this.deps.registry.backgrounds[id];
    if (!bg) throw new Error(`asset registry has no ${id}`);
    return bg;
  }

  /** The scene is rebuilt on every jump; drop references to the old sector's objects. */
  private resetSectorObjects(): void {
    this.contactSprites.clear();
    this.layers = [];
    this.living = [];
    this.skyScheduler = new SkyScheduler([]);
    this.skyClock = null;
    this.rocks.clear();
    this.colonySprites = [];
    this.colonyKey = '';
    this.droneSprites.clear();
    this.enemySprite = null;
    this.enemyId = '';
    this.bursts = [];
    this.debris = [];
    this.fireballs = [];
    this.shakeLeft = 0;
    this.dockRing = null;
    this.fragments = [];
    this.pendingFragments = [];
    this.exhausts = [];
    this.shipSpriteId = '';
    this.landmarkSprites.clear();
  }

  create(): void {
    const { game } = this.deps;
    this.resetSectorObjects();
    const bg = this.background();
    this.cameras.main.setBackgroundColor(bg.backdropColour);
    this.cameras.main.setRoundPixels(true);
    const preRender = (): void => { this.renderStart = performance.now(); };
    const postRender = (): void => { this.timing.render[(this.timing.n + 899) % 900] = performance.now() - this.renderStart; };
    this.game.events.on(Phaser.Core.Events.PRE_RENDER, preRender);
    this.game.events.on(Phaser.Core.Events.POST_RENDER, postRender);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.PRE_RENDER, preRender);
      this.game.events.off(Phaser.Core.Events.POST_RENDER, postRender);
    });

    for (const layer of bg.layers) {
      if (layer.kind === 'tile') {
        const tile = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, layer.id).setOrigin(0, 0).setScrollFactor(0);
        this.layers.push({ parallax: layer.parallax, tile });
      } else {
        const landmark = this.add.image(0, 0, layer.id).setScrollFactor(0);
        if (layer.origin) landmark.setOrigin(layer.origin[0], layer.origin[1]);
        this.layers.push({ parallax: layer.parallax, landmark, screenAnchor: layer.screenAnchor ?? [0.5, 0.5], ...(layer.drift ? { drift: layer.drift } : {}) });
        if (layer.sky) this.living.push(this.livingSky(layer.id, layer.sky, landmark));
      }
    }
    this.skyScheduler = new SkyScheduler(this.living.map((l) => l.body));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const l of this.living) this.textures.remove(l.key);
    });

    const sector = sectorOf(game.content, game.state);
    const border = this.add.graphics();
    border.lineStyle(1, 0x253651, 1);
    border.strokeRect(-sector.halfWidth, -sector.halfHeight, sector.halfWidth * 2, sector.halfHeight * 2);

    for (const s of sector.stations) this.placeSprite(s.sprite, s.x, s.y, 0);
    // Every contact gets a sprite; ones who arrive with a mission stay hidden until they do.
    for (const c of sector.contacts) this.contactSprites.set(c.id, this.placeSprite(c.sprite, c.x, c.y, c.heading).setVisible(false));
    for (const site of sector.claimSites) this.add.image(site.x, site.y, 'sprites', site.sprite);
    for (const g of sector.gates) this.placeSprite('station.union.jump-gate', g.x, g.y, 0);
    for (const l of sector.landmarks) {
      const meta = this.deps.registry.sprites[l.sprite]!;
      const img = this.add.image(l.x, l.y, 'sprites', l.sprite).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]).setRotation(quantizeHeading(l.rotation));
      this.landmarkSprites.set(l.id, img);
    }
    this.syncLandmarks();

    this.ship = this.add.image(0, 0, 'sprites', 'ship.kestrel.base');
    this.overlay = this.add.graphics();
    this.syncRocks();
    this.syncColony();
    this.syncShipSprite();

    const unsubscribe = game.subscribe((events) => this.onGameEvents(events));
    const onResize = (): void => this.layoutLayers();
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubscribe();
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });
    this.layoutLayers();
    // Gates inside a system fade quickly; a lane to another system takes a longer transit.
    if (this.arrived) this.cameras.main.fadeIn(this.laneTransit ? 2600 : 450, 8, 13, 25);
    this.laneTransit = false;
    if (!this.readyFired) {
      this.readyFired = true;
      this.deps.onReady();
    }
  }

  /** A raw RGBA texture the body's animated frames are uploaded into; the image keeps its PNG until the first frame. */
  private livingSky(id: string, spec: NonNullable<RegistryBackground['layers'][number]['sky']>, image: Phaser.GameObjects.Image): LivingSky {
    const body = new SkyBody(spec);
    const key = `${id}.live`;
    if (this.textures.exists(key)) this.textures.remove(key);
    const bytes = new Uint8Array(body.pixels.buffer, body.pixels.byteOffset, body.pixels.byteLength);
    const texture = this.textures.addUint8Array(key, bytes, body.width, body.height)!;
    return { body, image, key, texture, bytes };
  }

  /** Advance the living sky within its pixel budget; publish finished frames. Frozen with Reduce motion or while paused. */
  private stepSky(): void {
    const frozen = this.deps.reducedMotion() || this.deps.isPaused();
    this.skyClock = advanceSkyClock(this.skyClock, this.deps.game.state.tick, frozen);
    if (frozen || this.living.length === 0 || this.skyClock.t === 0) return;
    for (const index of this.skyScheduler.step(this.skyClock.t, SKY_BUDGET)) {
      const l = this.living[index]!;
      // texImage2D from the typed array: one copy, no canvas readback (masterplan §14.1: no per-frame canvas churn).
      const gl = l.texture.source[0]!.glTexture;
      if (gl) gl.update(l.bytes, gl.width, gl.height, gl.flipY, gl.wrapS, gl.wrapT, gl.minFilter, gl.magFilter, gl.format);
      if (l.image.texture.key !== l.key) l.image.setTexture(l.key);
    }
  }

  private placeSprite(id: string, x: number, y: number, heading: number): Phaser.GameObjects.Image {
    const meta = this.deps.registry.sprites[id];
    if (!meta) throw new Error(`asset registry has no ${id}`);
    return this.add.image(x, y, 'sprites', id).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]).setRotation(quantizeHeading(heading));
  }

  /** Create/remove rock sprites to match the domain; mined-out rocks disappear. */
  syncRocks(): void {
    const { game } = this.deps;
    const alive = new Set<string>();
    for (const a of game.state.asteroids) {
      if (a.remaining <= 0) continue;
      alive.add(a.id);
      let sprite = this.rocks.get(a.id);
      if (!sprite) {
        const family = game.content.resources.get(a.resource)!.asteroidSprite;
        sprite = this.add.image(a.x, a.y, 'sprites', `${family}.${a.kind}`);
        this.rocks.set(a.id, sprite);
      }
      // Worked rocks darken in three visible stages as they empty.
      const left = a.remaining / a.initialYield;
      sprite.setTint(left > 0.66 ? 0xffffff : left > 0.33 ? 0xd0d0d8 : 0xa0a0b0);
    }
    for (const [id, sprite] of this.rocks) {
      if (alive.has(id)) continue;
      sprite.destroy();
      this.rocks.delete(id);
    }
    this.children.bringToTop(this.ship);
    for (const e of this.exhausts) this.children.bringToTop(e.sprite);
    this.children.bringToTop(this.overlay);
  }

  /** Wrecks look dead; stripped ones look stripped. */
  private syncLandmarks(): void {
    const { game } = this.deps;
    for (const l of sectorOf(game.content, game.state).landmarks) {
      const img = this.landmarkSprites.get(l.id);
      if (!img) continue;
      const stripped = game.state.flags[`salvaged.${l.id}`] === true;
      // A wreck towed home whole has left the sector.
      img.setVisible(game.state.flags[`recovered.${l.id}`] !== true);
      img.setTint(l.kind === 'wreck' ? (stripped ? 0x4a4f5a : 0x7a808c) : stripped ? 0x6a6f7a : 0x9aa0ac);
    }
  }

  /** Buildings on the player's rocks in this sector, placed on their sockets. Every claim visibly grows. */
  private syncColony(): void {
    const { game } = this.deps;
    const sector = sectorOf(game.content, game.state);
    const here = game.state.colonies.filter((c) => sector.claimSites.some((s) => s.id === c.site));
    const key = here.map((c) => `${c.site}|${c.buildings.map((b) => `${b.def}@${b.socket}`).join(',')}`).join(';');
    if (key === this.colonyKey) return;
    this.colonyKey = key;
    for (const s of this.colonySprites) s.destroy();
    this.colonySprites = [];
    for (const colony of here) {
      const site = sector.claimSites.find((s) => s.id === colony.site)!;
      this.colonySprites.push(this.add.image(site.x, site.y, 'sprites', 'building.union.claim-beacon'));
      for (const b of colony.buildings) {
        const socket = site.sockets[b.socket]!;
        this.colonySprites.push(this.add.image(site.x + socket.x, site.y + socket.y, 'sprites', game.content.buildings.get(b.def)!.sprite));
      }
    }
    this.children.bringToTop(this.ship);
    for (const e of this.exhausts) this.children.bringToTop(e.sprite);
    this.children.bringToTop(this.overlay);
  }

  private syncEnemy(): void {
    const { game } = this.deps;
    const enemy = game.state.encounter.enemy;
    if (enemy === null) {
      this.enemySprite?.destroy();
      this.enemySprite = null;
      this.enemyId = '';
      return;
    }
    if (enemy.id !== this.enemyId || this.enemySprite === null) {
      this.enemySprite?.destroy();
      const def = game.content.enemies.get(enemy.def)!;
      const meta = this.deps.registry.sprites[def.sprite]!;
      this.enemySprite = this.add.image(0, 0, 'sprites', def.sprite).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]);
      this.enemyId = enemy.id;
      this.children.bringToTop(this.overlay);
    }
    this.enemySprite.setPosition(Math.round(enemy.x), Math.round(enemy.y)).setRotation(quantizeHeading(enemy.heading));
    // A hull hit flashes the pirate briefly; engines and guns down turn it dark (flat palette shades).
    if (this.lastEnemyHull >= 0 && enemy.hull < this.lastEnemyHull && this.enemyFlashLeft <= 0) this.enemyFlashLeft = 60;
    this.lastEnemyHull = enemy.hull;
    this.enemyFlashLeft = Math.max(0, this.enemyFlashLeft - this.game.loop.delta);
    if (isDisabled(enemy, game.state.tick)) this.enemySprite.setTint(0x6c7a93);
    else if (this.enemyFlashLeft > 30 && !this.deps.reducedMotion()) this.enemySprite.setTintFill(0xffe1a0);
    else this.enemySprite.clearTint();
  }

  /** Drones are drawn where the simulation says they are, nose toward travel. */
  private syncDrones(): void {
    const { game } = this.deps;
    // Drones of every colony in this sector; keys carry the colony id, since drone ids repeat between colonies.
    const sector = sectorOf(game.content, game.state);
    const alive = new Set<string>();
    for (const colony of game.state.colonies) {
      if (!sector.claimSites.some((c) => c.id === colony.site)) continue;
      const drones = colony.drones;
      for (const d of drones) {
        const key = `${colony.id}/${d.id}`;
        alive.add(key);
        let sprite = this.droneSprites.get(key);
        if (!sprite) {
          sprite = this.add.image(0, 0, 'sprites', game.content.drones.get(d.def)!.sprite);
          this.droneSprites.set(key, sprite);
          this.children.bringToTop(this.ship);
          this.children.bringToTop(this.overlay);
        }
        // Parked drones sit on their bay instead of all stacking on the rock's centre.
        const parked = d.phase === 'home';
        const index = drones.indexOf(d);
        sprite.setPosition(Math.round(d.x + (parked ? -10 + index * 8 : 0)), Math.round(d.y + (parked ? 46 : 0))).setRotation(parked ? 0 : quantizeHeading(d.heading));
      }
    }
    for (const [id, sprite] of this.droneSprites) {
      if (alive.has(id)) continue;
      sprite.destroy();
      this.droneSprites.delete(id);
    }
  }

  /** Pick the composite that matches what is actually fitted. */
  private syncShipSprite(): void {
    const { game, registry } = this.deps;
    const review = this.deps.reviewSprite();
    const fitted = fittedModuleIds(game.state);
    const hull = game.content.hulls.get(game.state.hullId)!;
    const variant = Object.entries(hull.spriteByModule).find(([module]) => fitted.includes(module))?.[1];
    const id = review ?? variant ?? hull.sprite;
    if (id === this.shipSpriteId) return;
    const meta = registry.sprites[id];
    if (!meta) throw new Error(`asset registry has no ${id}`);
    this.shipSpriteId = id;
    this.shipMeta = meta;
    for (const e of this.exhausts) e.sprite.destroy();
    const fx = meta.exhaustFx ?? 'fx.exhaust.small';
    this.exhaustFrames = [0, 1, 2].map((n) => `${fx}-${n}`);
    this.exhausts = meta.anchors
      .filter((a) => a.type === 'exhaust')
      .map((a) => ({ sprite: this.add.image(0, 0, 'sprites', this.exhaustFrames[0]).setOrigin(0.5, 0).setVisible(false), ax: a.x, ay: a.y }));
    this.ship.setFrame(id).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]);
    this.children.bringToTop(this.ship);
    this.children.bringToTop(this.overlay);
  }

  private onGameEvents(events: readonly GameEvent[]): void {
    let rocksChanged = false;
    for (const e of events) {
      if (e.type === 'DroneMined') rocksChanged = true;
      if (e.type === 'Salvaged' || e.type === 'WreckRecovered') this.syncLandmarks();
      if (e.type === 'WreckRecovered') this.shake(1, 120);
      if (e.type === 'BossPhaseChanged') this.shake(2, 260);
      if (e.type === 'LaneJumped') this.laneTransit = true;
      if (e.type === 'SectorChanged') {
        // Rebuild the world for the new sector after this frame.
        this.arrived = true;
        this.scene.restart();
        return;
      }
      if (e.type === 'EnemyDestroyed' && this.enemySprite) this.explode(this.enemySprite.x, this.enemySprite.y);
      if (e.type === 'EnemyDestroyed') this.shake(2.5, 280);
      if (e.type === 'ShipHit' && e.hull > 0) {
        this.shake(1.5, 120);
        this.shipFlashLeft = 90;
      }
      if (e.type === 'ShipDisabled') this.shake(4, 450);
      if (e.type === 'BoardingStarted' || e.type === 'EnemyDisabled') this.shake(1, 120);
      if (e.type === 'Docked') {
        this.shake(1, 140);
        const st = sectorOf(this.deps.game.content, this.deps.game.state).stations.find((x) => x.id === e.station);
        if (st) this.dockRing = { x: st.x, y: st.y, age: 0 };
      }
      if (e.type === 'ScanPulsed') this.pulseAge = 0;
      if (e.type === 'ShipHit' && e.shield > 0) this.lastShieldHit = this.deps.game.state.tick;
      if (e.type === 'OreExtracted') {
        rocksChanged = true;
        const rock = this.deps.game.state.asteroids.find((a) => a.id === e.asteroid);
        if (rock) for (let i = 0; i < Math.min(3, e.units); i++) this.pendingFragments.push({ x: rock.x, y: rock.y });
      }
      if (e.type === 'ModuleInstalled' || e.type === 'ModuleRemoved' || e.type === 'ShipSwitched') this.shipSpriteId = '';
    }
    if (rocksChanged) this.syncRocks();
    this.syncColony();
  }

  private shake(amp: number, ms: number): void {
    if (amp >= this.shakeAmp || this.shakeLeft <= 0) this.shakeAmp = amp;
    this.shakeLeft = Math.max(this.shakeLeft, ms);
  }

  /** A pirate breaks up: a flash, a ring, hull plates flying apart, embers and smoke. */
  private explode(x: number, y: number): void {
    this.bursts.push({ x, y, age: 0 });
    this.fireballs.push({ x, y, age: 0 });
    // Two late secondary blasts, offset: the hull breaking up, not a single pop.
    this.fireballs.push({ x: x + 9, y: y - 5, age: -0.18 }, { x: x - 7, y: y + 8, age: -0.32 });
    const plates = [0x6c7a93, 0xa7bbc4, 0xd7e0de, 0x883a47];
    for (let i = 0; i < 34; i++) {
      // A fixed fan of directions with a little spread, so every explosion reads the same way.
      const a = (i / 34) * Math.PI * 2 + ((i * 37) % 11) / 20;
      const speed = 40 + ((i * 53) % 90);
      const kind = i % 3;
      this.debris.push({
        x, y,
        age: 0,
        vx: kind === 0 ? Math.cos(a) * speed * 0.35 : Math.cos(a) * speed,
        vy: kind === 0 ? Math.sin(a) * speed * 0.35 : Math.sin(a) * speed,
        life: kind === 0 ? 1.5 : 0.7 + ((i * 29) % 5) / 10,
        size: kind === 0 ? 7 + (i % 4) : kind === 1 ? 3 : 2,
        colour: kind === 0 ? 0x435a73 : kind === 1 ? plates[i % plates.length]! : i % 2 ? 0xffe1a0 : 0xef8269,
      });
    }
  }

  /** After a load or new game. */
  resync(): void {
    this.shipSpriteId = '';
    this.syncRocks();
    this.syncColony();
  }

  private layoutLayers(): void {
    for (const layer of this.layers) layer.tile?.setSize(this.scale.width, this.scale.height);
  }

  /** Convert a viewport position in CSS pixels to world coordinates. */
  screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.game.canvas.getBoundingClientRect();
    const cam = this.cameras.main;
    return { x: cam.scrollX + ((clientX - rect.left) / rect.width) * cam.width, y: cam.scrollY + ((clientY - rect.top) / rect.height) * cam.height };
  }

  /** Where a world point is on screen, in CSS pixels, and how many CSS pixels one world unit takes (for coaching highlights). */
  worldToScreen(x: number, y: number): { x: number; y: number; scale: number } {
    const rect = this.game.canvas.getBoundingClientRect();
    const cam = this.cameras.main;
    const scale = rect.width / cam.width;
    return { x: rect.left + (x - cam.scrollX) * scale, y: rect.top + (y - cam.scrollY) * scale, scale };
  }

  override update(_time: number, delta: number): void {
    const { game } = this.deps;
    const t0 = performance.now();
    let alpha = 1;
    if (this.deps.isPaused()) {
      this.accumulator.reset();
    } else {
      const frame = this.accumulator.advance(delta);
      for (let i = 0; i < frame.steps; i++) game.step(this.deps.readInput());
      alpha = frame.alpha;
    }
    const t1 = performance.now();
    this.frameCount++;
    this.syncShipSprite();

    const prev = game.previous;
    const state = game.state;
    const ship = state.ship;
    const x = lerp(prev.x, ship.x, alpha);
    const y = lerp(prev.y, ship.y, alpha);
    const heading = quantizeHeading(lerpAngle(prev.heading, ship.heading, alpha));

    // Round only at the rendering boundary; simulation stays continuous.
    const sx = Math.round(x);
    const sy = Math.round(y);
    this.ship.setPosition(sx, sy).setRotation(heading).setVisible(state.dockedAt === null);

    const frameIndex = ship.throttle <= 0.02 || state.dockedAt !== null ? -1 : Math.min(2, Math.floor(ship.throttle * 2.2 + (state.tick % 4 < 2 ? 0.45 : 0)));
    for (const e of this.exhausts) {
      if (frameIndex < 0) {
        e.sprite.setVisible(false);
        continue;
      }
      const off = rotateAnchor(e.ax, e.ay, heading);
      e.sprite.setVisible(true).setFrame(this.exhaustFrames[frameIndex]!).setPosition(sx + Math.round(off.x), sy + Math.round(off.y)).setRotation(heading);
    }

    const cam = this.cameras.main;
    cam.setScroll(sx - Math.floor(cam.width / 2), sy - Math.floor(cam.height / 2));
    // Shake: whole-pixel offsets from a fixed pattern, decaying; off with reduced motion.
    if (this.shakeLeft > 0) {
      this.shakeLeft -= delta;
      if (!this.deps.reducedMotion()) {
        const k = Math.max(0, this.shakeLeft) / 200;
        const amp = Math.round(this.shakeAmp * Math.min(1, k + 0.3));
        const pattern = [[1, 0], [-1, 1], [0, -1], [1, 1], [-1, -1], [0, 1]] as const;
        const [jx, jy] = pattern[this.frameCount % pattern.length]!;
        cam.setScroll(cam.scrollX + jx * amp, cam.scrollY + jy * amp);
      }
    }
    // Hit flashes in palette colours (none with reduced motion).
    this.shipFlashLeft = Math.max(0, this.shipFlashLeft - delta);
    if (this.shipFlashLeft > 0 && !this.deps.reducedMotion()) this.ship.setTint(0xef8269);
    else this.ship.clearTint();
    this.stepSky();
    for (const layer of this.layers) {
      const px = Math.round(sx * layer.parallax);
      const py = Math.round(sy * layer.parallax);
      if (layer.tile) layer.tile.setTilePosition(px, py);
      else if (layer.landmark && layer.screenAnchor) {
        const [dx, dy] = driftOffset(layer.drift, this.skyClock?.t ?? 0);
        layer.landmark.setPosition(Math.round(cam.width * layer.screenAnchor[0]) - px + dx, Math.round(cam.height * layer.screenAnchor[1]) - py + dy);
      }
    }

    this.syncDrones();
    this.syncEnemy();
    this.drawOverlay(sx, sy, heading, delta);
    this.deps.onFrame();
    const i = this.timing.n++ % 900;
    this.timing.sim[i] = t1 - t0;
    this.timing.update[i] = performance.now() - t1;
    this.timing.interval[i] = delta;
  }

  private drawOverlay(sx: number, sy: number, heading: number, delta: number): void {
    const { game } = this.deps;
    const state = game.state;
    const g = this.overlay;
    g.clear();

    // Signal ring on contacts the player has not finished talking to.
    const sector = sectorOf(game.content, state);
    const present = visibleContacts(sector, state);
    for (const [id, img] of this.contactSprites) img.setVisible(present.some((c) => c.id === id));
    for (const c of present) {
      if (state.flags[`dialogue.done.${c.dialogue}`]) continue;
      const phase = (this.frameCount % 90) / 90;
      g.lineStyle(1, 0xe2ad58, 1 - phase);
      g.strokeCircle(c.x, c.y, Math.round(c.collisionRadius + 6 + phase * 22));
    }

    // Colony lamps: steady teal when a machine works (or a reactor burns, a gun or field has power), slow red blink when it is stuck.
    for (const colony of state.colonies) {
      const site = sector.claimSites.find((s) => s.id === colony.site);
      if (!site) continue;
      const power = powerReport(game.content, colony);
      for (const b of colony.buildings) {
        const def = game.content.buildings.get(b.def)!;
        const socket = site.sockets[b.socket]!;
        const lx = site.x + socket.x + 6;
        const ly = site.y + socket.y - 8;
        let lamp: 'ok' | 'stuck' | 'none' = 'none';
        if (def.machine !== null) {
          const status = machineStatus(game.content, colony, b, power);
          lamp = status === 'running' ? 'ok' : status === 'no-recipe' ? 'none' : 'stuck';
        } else if (def.fuel !== null) lamp = power.lit.has(b.id) ? 'ok' : power.demand > 0 ? 'stuck' : 'none';
        else if (def.turret !== null || def.shield !== null || def.trade !== null) lamp = !wantsPower(def, b) ? 'none' : power.powered.has(b.id) ? 'ok' : 'stuck';
        if (lamp === 'ok') g.fillStyle(0x74c5b3, 1).fillRect(lx, ly, 2, 2);
        else if (lamp === 'stuck' && this.frameCount % 60 < 30) g.fillStyle(0xef8269, 1).fillRect(lx, ly, 2, 2);
      }
    }

    // A powered shield field over the ship while a raider is about: a faint ring, brighter as it takes fire.
    if (state.encounter.enemy !== null && state.dockedAt === null) {
      const cover = shieldCover(game.content, state, state.ship.x, state.ship.y);
      if (cover !== null) g.lineStyle(1, 0x8fd3f0, 0.25 + (this.frameCount % 120 < 60 ? 0.1 : 0)).strokeCircle(Math.round(cover.x), Math.round(cover.y), Math.round(cover.radius));
    }
    // Turret tracers: the guns hit every tick (turretShots, the same rule the combat step uses); the bursts are drawn two ticks in three.
    for (const shot of turretShots(game.content, state, state.encounter.enemy)) {
      const enemy = state.encounter.enemy!;
      const d = Math.hypot(enemy.x - shot.x, enemy.y - shot.y) || 1;
      const ux = (enemy.x - shot.x) / d;
      const uy = (enemy.y - shot.y) / d;
      const phase = state.tick % 3;
      if (phase === 2) continue;
      const from = 6 + phase * Math.min(40, d / 3);
      const to = Math.min(d, from + 18);
      g.lineStyle(2, 0xffe1a0, 1).lineBetween(Math.round(shot.x + ux * from), Math.round(shot.y + uy * from), Math.round(shot.x + ux * to), Math.round(shot.y + uy * to));
      // Muzzle flash at the barrels on the first tick of each burst.
      if (phase === 0) g.fillStyle(0xfff6d8, 1).fillRect(Math.round(shot.x + ux * 5) - 1, Math.round(shot.y + uy * 5) - 1, 3, 3);
    }

    const target = selectTarget(game.content, state);
    if (target) {
      // Corner brackets: shape, not colour, marks the selection.
      const r = Math.round(target.radius + 5);
      const arm = Math.max(3, Math.round(r / 3));
      const tx = Math.round(target.x);
      const ty = Math.round(target.y);
      const inRange = target.action.kind !== 'none' && target.action.enabled;
      g.lineStyle(1, target.hostile ? 0xef8269 : inRange ? 0xc2f1da : 0xa7bbc4, 1);
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        g.lineBetween(tx + dx * r, ty + dy * r, tx + dx * (r - arm), ty + dy * r);
        g.lineBetween(tx + dx * r, ty + dy * r, tx + dx * r, ty + dy * (r - arm));
      }
      if (inRange && this.frameCount % 40 < 20) g.fillStyle(0xc2f1da, 1).fillRect(tx - 1, ty - r - 4, 2, 2);
    }

    // Heat vents: a hot core, a slow pulsing rim and flickering embers, all in palette colours.
    const view = this.cameras.main;
    for (const hz of sector.hazards) {
      const inView = hz.x + hz.radius > view.scrollX && hz.x - hz.radius < view.scrollX + view.width && hz.y + hz.radius > view.scrollY && hz.y - hz.radius < view.scrollY + view.height;
      if (!inView) continue;
      const hx = Math.round(hz.x);
      const hy = Math.round(hz.y);
      const beat = (this.frameCount % 90) / 90;
      g.lineStyle(1, 0xc35454, 0.55).strokeCircle(hx, hy, hz.radius);
      g.lineStyle(1, 0xef8269, 0.35 + 0.35 * (1 - beat)).strokeCircle(hx, hy, Math.round(hz.radius * (0.55 + 0.4 * beat)));
      g.fillStyle(0x883a47, 0.35).fillCircle(hx, hy, Math.round(hz.radius * 0.28));
      g.fillStyle(0xef8269, 0.5).fillCircle(hx, hy, Math.round(hz.radius * 0.12));
      for (let i = 0; i < 10; i++) {
        const a = ((i * 137 + this.frameCount * (i % 3 === 0 ? 2 : 1)) % 360) * (Math.PI / 180);
        const r = ((i * 53 + this.frameCount) % 100) / 100;
        if ((this.frameCount + i * 7) % 12 < 8) g.fillStyle(i % 2 ? 0xffd6a8 : 0xef8269, 1).fillRect(Math.round(hx + Math.cos(a) * hz.radius * r), Math.round(hy + Math.sin(a) * hz.radius * r), 1, 1);
      }
    }

    // Armed encounters waiting here: a slow dashed ring marks the post (entering it starts the fight; leaving it ends a retreat).
    if (state.encounter.enemy?.encounter == null) {
      for (const post of state.encounter.scripted) {
        if (post.sector !== state.sectorId) continue;
        const dashes = 48;
        const turn = (this.frameCount % 480) / 480;
        g.lineStyle(1, 0xc35454, 0.55);
        for (let i = 0; i < dashes; i += 2) {
          const a0 = (i / dashes + turn) * Math.PI * 2;
          const a1 = ((i + 1) / dashes + turn) * Math.PI * 2;
          g.lineBetween(Math.round(post.x + Math.cos(a0) * post.radius), Math.round(post.y + Math.sin(a0) * post.radius), Math.round(post.x + Math.cos(a1) * post.radius), Math.round(post.y + Math.sin(a1) * post.radius));
        }
      }
    }

    // Combat: tracers both ways, a shield ring when the shield takes a hit, red edge marker.
    const enemy = state.encounter.enemy;
    if (enemy) {
      const def = game.content.enemies.get(enemy.def)!;
      const ex = Math.round(enemy.x);
      const ey = Math.round(enemy.y);
      const d = Math.hypot(ex - sx, ey - sy) || 1;
      const disabled = isDisabled(enemy, state.tick);
      const intent = disabled ? 'repositioning' : enemyIntent(enemy, def, state.tick);
      const enemyGun = enemyWeapon(def, enemy);
      if (disabled) {
        // Ion arcs crawling over a dead hull: two flickering pixel sparks on the collision ring.
        for (const k of [0, 1]) {
          const a = ((state.tick * (5 + k * 3) + k * 97) % 360) * (Math.PI / 180);
          if ((state.tick + k * 2) % 5 < 3) g.fillStyle(k === 0 ? 0xc2f1da : 0x74c5b3, 1).fillRect(Math.round(ex + Math.cos(a) * def.collisionRadius * 0.7), Math.round(ey + Math.sin(a) * def.collisionRadius * 0.7), 2, 2);
        }
      }
      if (state.boarding !== null && state.boarding.enemy === enemy.id) {
        // The pod's tether, and the team's progress as a closing ring.
        g.lineStyle(1, 0xe2ad58, 1);
        const steps = Math.max(2, Math.floor(d / 6));
        for (let i = 0; i < steps; i += 2) g.lineBetween(sx + ((ex - sx) * i) / steps, sy + ((ey - sy) * i) / steps, sx + ((ex - sx) * (i + 1)) / steps, sy + ((ey - sy) * (i + 1)) / steps);
        const p = state.boarding.ticks / LINK_TICKS;
        g.beginPath();
        g.arc(ex, ey, def.collisionRadius + 6, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
        g.strokePath();
      }
      if (intent === 'charging' && this.frameCount % 8 < 4) g.lineStyle(1, 0xef8269, 1).strokeCircle(ex, ey, def.collisionRadius + 4);
      // A boss telegraph shows its reach: a dashed danger ring at the charged weapon's range, so "get beyond it" is something you can see.
      if (intent === 'charging' && def.boss !== null) {
        const r = enemyGun.range;
        const dashes = Math.max(24, Math.floor(r / 6));
        g.lineStyle(1, this.frameCount % 16 < 10 ? 0xef8269 : 0xffd6a8, 0.9);
        for (let i = 0; i < dashes; i += 2) {
          const a0 = (i / dashes) * Math.PI * 2;
          const a1 = ((i + 1) / dashes) * Math.PI * 2;
          g.lineBetween(Math.round(ex + Math.cos(a0) * r), Math.round(ey + Math.sin(a0) * r), Math.round(ex + Math.cos(a1) * r), Math.round(ey + Math.sin(a1) * r));
        }
      }
      // Regrouping: shields coming back up, a slow teal shimmer.
      if (intent === 'regrouping' && this.frameCount % 20 < 12) g.lineStyle(1, 0x74c5b3, 0.8).strokeCircle(ex, ey, def.collisionRadius + 6);
      if (intent === 'firing' && d <= enemyGun.range && state.dockedAt === null && state.tick % 4 < 2) {
        const k = 6 + ((state.tick * 7) % 10);
        g.lineStyle(1, 0xef8269, 1).lineBetween(ex + ((sx - ex) / d) * k, ey + ((sy - ey) / d) * k, ex + ((sx - ex) / d) * (k + 9), ey + ((sy - ey) / d) * (k + 9));
        g.lineBetween(ex + ((sx - ex) / d) * (d * 0.5), ey + ((sy - ey) / d) * (d * 0.5), ex + ((sx - ex) / d) * (d * 0.5 + 8), ey + ((sy - ey) / d) * (d * 0.5 + 8));
      }
      const weapon = state.combat.firing && state.target === enemy.id ? shipStats(game.content, state).weapon : null;
      if (weapon && d <= weapon.range && state.tick % 3 === 0) {
        for (const f of [0.25, 0.6]) {
          const px = sx + ((ex - sx) / d) * d * f;
          const py = sy + ((ey - sy) / d) * d * f;
          g.lineStyle(1, 0xffe1a0, 1).lineBetween(px, py, px + ((ex - sx) / d) * 6, py + ((ey - sy) / d) * 6);
        }
        g.fillStyle(0xffffff, 1).fillRect(ex - 1 + ((state.tick * 3) % 5) - 2, ey - 1 + ((state.tick * 7) % 5) - 2, 2, 2);
      }
      if (state.tick - this.lastShieldHit < 6) g.lineStyle(1, 0x74c5b3, 0.9).strokeCircle(sx, sy, 22);
    }
    // Explosion debris and smoke: integer positions, palette colours, gone in under a second and a half.
    this.debris = this.debris.filter((d) => {
      d.age += delta / 1000;
      if (d.age >= d.life) return false;
      const t = d.age / d.life;
      d.x += (d.vx * delta) / 1000;
      d.y += (d.vy * delta) / 1000;
      d.vx *= 0.985;
      d.vy *= 0.985;
      if (d.size >= 5) g.fillStyle(d.colour, 0.45 * (1 - t)).fillCircle(Math.round(d.x), Math.round(d.y), Math.round(d.size * (0.6 + t)));
      else g.fillStyle(d.colour, 1 - t * t).fillRect(Math.round(d.x), Math.round(d.y), d.size, d.size);
      return true;
    });
    // Fireballs: stepped palette discs (hot core, flame, ember rim) that swell and burn out.
    this.fireballs = this.fireballs.filter((f) => {
      f.age += delta / 520;
      if (f.age >= 1) return false;
      if (f.age < 0) return true;
      const r = Math.round(6 + 16 * Math.sqrt(f.age));
      const fade = 1 - f.age;
      g.fillStyle(0x883a47, 0.8 * fade).fillCircle(Math.round(f.x), Math.round(f.y), r + 3);
      g.fillStyle(0xef8269, fade).fillCircle(Math.round(f.x), Math.round(f.y), r);
      if (f.age < 0.6) g.fillStyle(0xffd6a8, 1 - f.age / 0.6).fillCircle(Math.round(f.x), Math.round(f.y), Math.max(2, Math.round(r * 0.55 * (1 - f.age))));
      return true;
    });
    if (this.dockRing) {
      this.dockRing.age += delta / 500;
      if (this.dockRing.age >= 1) this.dockRing = null;
      else g.lineStyle(1, 0xc2f1da, 1 - this.dockRing.age).strokeCircle(this.dockRing.x, this.dockRing.y, Math.round(30 + this.dockRing.age * 40));
    }
    this.bursts = this.bursts.filter((b) => {
      b.age += delta / 600;
      if (b.age >= 1) return false;
      const r = Math.round(4 + b.age * 26);
      if (b.age < 0.12 && !this.deps.reducedMotion()) g.fillStyle(0xffe1a0, 1 - b.age * 6).fillCircle(b.x, b.y, Math.round(10 + b.age * 40));
      g.lineStyle(2, b.age < 0.4 ? 0xffe1a0 : 0xef8269, 1 - b.age).strokeCircle(b.x, b.y, r);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + b.age;
        g.fillStyle(0xe2ad58, 1 - b.age).fillRect(Math.round(b.x + Math.cos(a) * r * 1.3), Math.round(b.y + Math.sin(a) * r * 1.3), 2, 2);
      }
      return true;
    });

    // Drone cutting beams: short and thin, from the drone's prong to the rock.
    for (const d of this.droneSprites.size > 0 ? state.colonies.filter((c) => sector.claimSites.some((s) => s.id === c.site)).flatMap((c) => c.drones) : []) {
      if (d.phase !== 'working') continue;
      const rock = state.asteroids.find((a) => a.id === d.rock);
      if (!rock) continue;
      const tip = rotateAnchor(0, -5, d.heading);
      const bx = Math.round(d.x + tip.x);
      const by = Math.round(d.y + tip.y);
      const dist = Math.hypot(rock.x - bx, rock.y - by) || 1;
      const reach = Math.max(0, dist - rock.radius * 0.7);
      g.lineStyle(1, state.tick % 6 < 3 ? 0xef8269 : 0xffd6a8, 1).lineBetween(bx, by, Math.round(bx + ((rock.x - bx) / dist) * reach), Math.round(by + ((rock.y - by) / dist) * reach));
    }

    if (state.mining.active && target) {
      // Beam from the cutter's emitter anchor to the rock face.
      const beam = this.shipMeta.anchors.find((a) => a.type === 'beam') ?? { x: 0, y: -this.shipMeta.pivot[1] };
      const off = rotateAnchor(beam.x, beam.y, heading);
      const bx = sx + Math.round(off.x);
      const by = sy + Math.round(off.y);
      const d = Math.hypot(target.x - bx, target.y - by) || 1;
      const reach = Math.max(0, d - target.radius * 0.7);
      const ex = Math.round(bx + ((target.x - bx) / d) * reach);
      const ey = Math.round(by + ((target.y - by) / d) * reach);
      const pulse = state.tick % 6 < 3;
      g.lineStyle(3, pulse ? 0xc35454 : 0xef8269, 0.9).lineBetween(bx, by, ex, ey);
      g.lineStyle(1, 0xffd6a8, 1).lineBetween(bx, by, ex, ey);
      // Endpoint sparks, positions derived from the tick (no gameplay effect).
      for (let i = 0; i < 4; i++) {
        const k = (state.tick * 7 + i * 13) % 11;
        g.fillStyle(i % 2 ? 0xffe1a0 : 0xffffff, 1).fillRect(ex + (k % 5) - 2, ey + ((k * 3) % 5) - 2, 1, 1);
      }
    }

    // Edge markers for off-screen places: square = station, diamond = contact, triangle = current target.
    const cam = this.cameras.main;
    const margin = 7;
    const mark = (wx: number, wy: number, shape: 'square' | 'diamond' | 'triangle' | 'ring' | 'chevron', colour: number): void => {
      const lx = wx - cam.scrollX;
      const ly = wy - cam.scrollY;
      if (lx >= 0 && ly >= 0 && lx <= cam.width && ly <= cam.height) return;
      const mx = Math.round(cam.scrollX + Math.max(margin, Math.min(cam.width - margin, lx)));
      const my = Math.round(cam.scrollY + Math.max(margin + 34, Math.min(cam.height - margin, ly)));
      g.lineStyle(1, colour, 1).fillStyle(colour, 1);
      if (shape === 'square') g.strokeRect(mx - 3, my - 3, 6, 6);
      else if (shape === 'ring') g.strokeCircle(mx, my, 4);
      else if (shape === 'chevron') {
        const a = Math.atan2(ly - cam.height / 2, lx - cam.width / 2);
        g.fillTriangle(mx + Math.cos(a) * 6, my + Math.sin(a) * 6, mx + Math.cos(a + 2.4) * 5, my + Math.sin(a + 2.4) * 5, mx + Math.cos(a - 2.4) * 5, my + Math.sin(a - 2.4) * 5);
      } else if (shape === 'diamond') g.strokePoints([{ x: mx, y: my - 4 }, { x: mx + 4, y: my }, { x: mx, y: my + 4 }, { x: mx - 4, y: my }], true);
      else g.fillTriangle(mx - 4, my + 3, mx + 4, my + 3, mx, my - 4);
    };
    for (const st of sector.stations) if (st.id !== state.target) mark(st.x, st.y, 'square', 0xa7bbc4);
    for (const cs of sector.claimSites) if (cs.id !== state.target) mark(cs.x, cs.y, 'square', 0xe2ad58);
    for (const gt of sector.gates) if (gt.id !== state.target) mark(gt.x, gt.y, 'ring', 0x74c5b3);
    // Course waypoint: a pulsing ring in the world and a chevron at the screen edge.
    const wp = this.deps.waypoint();
    if (wp) {
      const pulse = 10 + (this.frameCount % 40) / 4;
      g.lineStyle(1, 0xc2f1da, 0.9).strokeCircle(Math.round(wp.x), Math.round(wp.y), Math.round(pulse));
      mark(wp.x, wp.y, 'chevron', 0xc2f1da);
    }
    for (const c of present) if (c.id !== state.target && !state.flags[`dialogue.done.${c.dialogue}`]) mark(c.x, c.y, 'diamond', 0xe2ad58);
    // The pinned mission: calibration buoys and survey points as small blinking beacons, sites as a slow ring; chevrons at the edge.
    for (const m of missionMarkers(game.content, state)) {
      const mx = Math.round(m.x);
      const my = Math.round(m.y);
      if (m.kind === 'waypoint') {
        const lit = this.frameCount % 60 < 40;
        g.fillStyle(0x253651, 1).fillRect(mx - 1, my - 1, 3, 7);
        g.fillStyle(lit ? 0xffe1a0 : 0xe2ad58, 1).fillRect(mx - 1, my - 4, 3, 3);
        g.lineStyle(1, 0xe2ad58, lit ? 0.9 : 0.5).strokeCircle(mx, my, 12);
      } else {
        const phase = (this.frameCount % 120) / 120;
        g.lineStyle(1, 0xffe1a0, 0.8 - phase * 0.6).strokeCircle(mx, my, Math.round(34 + phase * 16));
      }
      mark(m.x, m.y, 'chevron', 0xffe1a0);
    }
    // A waiting challenge is always findable: a dim red chevron toward its post.
    if (state.encounter.enemy?.encounter == null) for (const post of state.encounter.scripted) if (post.sector === state.sectorId) mark(post.x, post.y, 'chevron', 0xc35454);
    if (state.encounter.enemy && state.encounter.enemy.id !== state.target) mark(state.encounter.enemy.x, state.encounter.enemy.y, 'triangle', 0xef8269);
    if (target) mark(target.x, target.y, 'triangle', target.hostile ? 0xef8269 : 0xc2f1da);
    // Signals a pulse found but nobody has charted: a standing violet hint at the edge.
    for (const l of sector.landmarks) if (l.id !== state.target && state.flags[`signal.${l.id}`] && !state.flags[`seen.${l.id}`]) mark(l.x, l.y, 'diamond', 0xb48ee0);
    // Active pulse: a ring sweeping out from the ship, then every return pinged for four seconds.
    if (this.pulseAge !== null) {
      this.pulseAge += delta / 1000;
      if (this.pulseAge >= 4) this.pulseAge = null;
      else {
        const sweep = Math.min(1, this.pulseAge / 0.7);
        if (sweep < 1) g.lineStyle(1, 0xc2f1da, 1 - sweep).strokeCircle(sx, sy, Math.round(12 + sweep * cam.width * 0.6));
        const blink = this.frameCount % 20 < 14;
        for (const sig of pulseSignals(this.deps.game.content, state)) {
          if (sig.id === state.target) continue;
          const colour = sig.kind === 'hostile' ? 0xef8269 : sig.kind === 'ore' ? 0xe2ad58 : 0xb48ee0;
          if (blink) mark(sig.x, sig.y, sig.kind === 'hostile' ? 'triangle' : sig.kind === 'ore' ? 'ring' : 'diamond', colour);
          const lx = sig.x - cam.scrollX;
          const ly = sig.y - cam.scrollY;
          if (lx >= 0 && ly >= 0 && lx <= cam.width && ly <= cam.height) g.lineStyle(1, colour, blink ? 1 : 0.5).strokeCircle(Math.round(sig.x), Math.round(sig.y), 10);
        }
      }
    }

    // Ore fragments drift from the rock into the hold.
    for (const p of this.pendingFragments.splice(0)) {
      const jx = ((this.frameCount * 5 + this.fragments.length * 7) % 9) - 4;
      const sprite = this.add.rectangle(p.x + jx, p.y - jx, 2, 2, 0xe2ad58);
      this.fragments.push({ sprite, fromX: p.x + jx, fromY: p.y - jx, age: 0 });
    }
    this.fragments = this.fragments.filter((f) => {
      f.age += delta / 450;
      if (f.age >= 1) {
        f.sprite.destroy();
        return false;
      }
      const t = f.age * f.age;
      f.sprite.setPosition(Math.round(lerp(f.fromX, sx, t)), Math.round(lerp(f.fromY, sy, t)));
      return true;
    });
  }
}
