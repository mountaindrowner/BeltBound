import Phaser from 'phaser';
import type { RegistryAnim, RegistryEngine, RegistryPose, RegistrySprite } from './asset-registry.ts';
import { HEADING_STEPS, quantizeHeading, rotateAnchor } from './pixel-math.ts';
import {
  boostShape,
  damageStage,
  decodeDamage,
  flicker,
  hash3,
  hexToInt,
  hullVariant,
  idleCells,
  lightsOut,
  maxPlume,
  plumeCells,
  plumeLength,
  REST_DRIVE,
  SHIP_FX,
  stepDrive,
  type DriveFx,
  type PlumeCells,
} from './ship-fx.ts';
import { choosePose, lampOn, recoilOffset, REST_ANIM, shiftAt, stepAnim, type AnimMemory } from './ship-anim.ts';
import { atRest, composeLife, createLife, forEachPuff, lifeMode, lifeOwners, lifePaint, lifePixelShift, lifeShifts, lifeTilt, mountPixel, poseKey, puffCount, restLife, setLifeRig, startMode, stepLife, VENT_DIR, type LifeCues, type LifeLayer, type LifePaint, type LifeState } from './ship-life.ts';
import type { LifeModeName } from './asset-registry.ts';
import { MAGIC_FIRE, PRISM, type MagicKind } from './magic-palette.ts';
import { plotLine } from './magic-shapes.ts';
import { ShipMagicPieces } from './ship-magic-layer.ts';
import { magicLook } from './ship-magic.ts';
import { emptyFacet, facetSegments, mayShed, MAX_SEGMENTS, shedFacet, sputtersOut, WAKE, type ShipMagic, type WakeFacet, type WakeKind } from './magic-wake.ts';

export { flierShipMagic, shipMagic, type ShipMagic } from './magic-wake.ts';

/**
 * The Phaser side of ship engine and damage looks (M6-SHIP-FX-01; rules in src/render/ship-fx.ts). Render memory
 * only: it reads what the scene passes in and draws; it never touches game state.
 *
 * Plume frames are built once per engine profile into one RGBA sheet (`fx.plume.<sprite>`); damaged hull looks
 * once per sprite and stage (`fx.hull.<sprite>.<variant>`): the atlas frame with the compiled scorch and unlit
 * pixels written in. Both outlive scene restarts. Particles (brake puffs, smoke, vented gas, sparks, drifting
 * debris) share one pool under `SHIP_FX.particleCap`.
 */

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  /** Colours stepped through over the life (hard pixels, no fading alpha). */
  colours: readonly number[];
  grow: boolean;
}

/** What the scene knows about one ship this frame. */
export interface ShipFrame {
  readonly x: number;
  readonly y: number;
  /** Already quantised heading (radians, 0 = north, clockwise). */
  readonly heading: number;
  readonly vx: number;
  readonly vy: number;
  readonly throttle: number;
  readonly share: number;
  readonly braking: boolean;
  /** A surge read from motion (ships with no throttle): flare the plume now. */
  readonly surge: boolean;
  readonly hullShare: number;
  readonly dead: boolean;
  readonly visible: boolean;
  /** Real ms since the last frame (0 while paused) and the real clock for flicker. */
  readonly dtMs: number;
  readonly nowMs: number;
  readonly reducedMotion: boolean;
  readonly alpha: number;
  /** Part animation (M6-SHIP-ANIM-01): docking target (1 folded for the dock, 0 open for flight) and a hull hit this frame (world angle toward its source). */
  readonly dock?: number;
  readonly hitFrom?: number | null;
  /** Ship life (M7-SHIP-LIFE): the heading before quantising, for a smooth turn rate (else `heading`). */
  readonly rawHeading?: number;
  /** Ship life v2 (M7-SHIP-LIFE-V2): what else the scene knows (heat, cargo, Arcshell, modes, this frame's events). */
  readonly life?: LifeCues;
}

/** What a ship sprite should show: atlas key and frame (undefined for a whole-texture look) and its origin. */
export interface ShipLook {
  readonly key: string;
  readonly frame: string | undefined;
  readonly origin: readonly [number, number];
}

/** Put a look on a sprite, re-applying the origin (each pose frame has its own size and pivot). */
export function applyLook(sprite: Phaser.GameObjects.Image, look: ShipLook): void {
  if (sprite.texture.key !== look.key || (look.frame !== undefined && sprite.frame.name !== look.frame)) sprite.setTexture(look.key, look.frame);
  if (sprite.originX !== look.origin[0] || sprite.originY !== look.origin[1]) sprite.setOrigin(look.origin[0], look.origin[1]);
}

const SPARK = [0xffffff, 0xffe1a0, 0xef8269];

/** A living sprite's part layers (M7-SHIP-LIFE), read once from the `life` atlas, and its damage paint per look. */
interface LifeSheet {
  readonly layers: readonly LifeLayer[];
  readonly owner: Int16Array;
  readonly size: readonly [number, number];
  readonly pad: number;
  readonly paints: Map<string, LifePaint>;
}
/** Part layers by sprite id: pixel reads are made once per game, not per scene (null: the sprite cannot be cut here). */
const LIFE_SHEETS = new Map<string, LifeSheet | null>();
/** Composed pose textures kept per layer before the least recently used are dropped. */
const LIFE_CACHE = 160;
/** A ship this far outside the camera's view holds its rest pose (nothing is composed for it). */
const LIFE_MARGIN = 48;
/**
 * M7-SHIP-LIFE-POLISH: a plume or retro jet on a leaning part turns with the lean in half heading steps (5.6 degrees, as
 * a fixed gun gimbals, src/render/gun-pose.ts): a 1 px lean over a 10 px reach is one step.
 */
const LEAN_STEPS = HEADING_STEPS * 2;
/** Steel 3 (art/style/palette.json): the first, palest tone of a smoke wisp. */
const SMOKE_PALE = 0xa7bbc4;

export class ShipFxLayer {
  private readonly scene: Phaser.Scene;
  readonly graphics: Phaser.GameObjects.Graphics;
  /** Engine wakes (Magitech R1, src/render/magic-wake.ts): under the hulls; the scene places it in the display list. */
  readonly wake: Phaser.GameObjects.Graphics;
  private particles: Particle[] = [];
  private scratch: HTMLCanvasElement | null = null;
  /** The wake pool: WAKE.cap slots made once (a `life` of 0 is free), so a long flight allocates nothing. */
  private readonly facets: WakeFacet[] = Array.from({ length: WAKE.cap }, emptyFacet);
  private readonly segments = new Float64Array(MAX_SEGMENTS * 4);
  private wakeLive = 0;
  /** Composed ship life poses (M7-SHIP-LIFE): texture key to its light key and the frame it was last shown. */
  private readonly lifeTextures = new Map<string, { light: string; used: number }>();
  private lifeFrame = 0;
  /**
   * Set by the scene when sprite lighting is on: give a composed pose texture its light data (and take it back when
   * the texture is dropped). Without it composed poses draw unlit, like the damage looks.
   */
  litTexture: ((key: string, light: string) => void) | null = null;
  unlitTexture: ((key: string) => void) | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.wake = scene.add.graphics();
    this.graphics = scene.add.graphics();
    // Composed ship life poses live in the game's texture manager: let them go with the scene.
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const [key, v] of this.lifeTextures) {
        this.unlitTexture?.(key);
        if (scene.textures.exists(key)) scene.textures.remove(key);
        if (scene.textures.exists(v.light)) scene.textures.remove(v.light);
      }
      this.lifeTextures.clear();
    });
  }

  get wakeCount(): number {
    return this.wakeLive;
  }

  /**
   * Shed one wake facet if a pool slot is free (none are taken from live ones). See `shedFacet` for the arguments;
   * a `background` ship (civilian traffic) only while the pool is under its share (`mayShed`).
   */
  shed(kind: WakeKind, x: number, y: number, vx: number, vy: number, heading: number, seq: number, width: number, own: { readonly light: number; readonly mid: number }, still: boolean, glint = true, background = false): void {
    if (!mayShed(this.wakeLive, background)) return;
    const slot = this.facets.find((f) => f.life <= 0);
    if (!slot) return;
    shedFacet(slot, kind, x, y, vx, vy, heading, seq, width, own, still, glint);
    this.wakeLive++;
  }

  /** Step and draw every wake facet (call once per frame, after the ships have shed theirs). */
  drawWake(dtMs: number, still: boolean): void {
    const g = this.wake;
    const dt = Math.max(0, dtMs);
    const plot = (colour: number, alpha: number, x: number, y: number): void => void g.fillStyle(colour, alpha).fillRect(x, y, 1, 1);
    let live = 0;
    for (const f of this.facets) {
      if (f.life <= 0) continue;
      f.age += dt;
      if (f.age >= f.life) {
        f.life = 0;
        continue;
      }
      live++;
      f.x += (f.vx * dt) / 1000;
      f.y += (f.vy * dt) / 1000;
      f.rot += f.vr * dt;
      if (sputtersOut(f, still)) continue;
      const t = f.age / f.life;
      const colour = t < 0.5 ? f.light : f.mid;
      const alpha = Math.min(1, 1.15 - t);
      const n = facetSegments(f, this.segments);
      if (n === 0) plot(colour, alpha, Math.round(f.x), Math.round(f.y));
      for (let k = 0; k < n; k++) plotLine(plot, this.segments[k * 4]!, this.segments[k * 4 + 1]!, this.segments[k * 4 + 2]!, this.segments[k * 4 + 3]!, colour, alpha);
      if (f.glint && t < 0.6) plot(PRISM[(f.seed + Math.floor(f.age / 120)) % 3]!, alpha, Math.round(f.x), Math.round(f.y));
    }
    this.wakeLive = live;
  }

  get particleCount(): number {
    return this.particles.length;
  }

  /** Add a particle if the shared budget allows (oldest are never dropped for new ones). */
  emit(p: Particle): void {
    if (this.particles.length >= SHIP_FX.particleCap) return;
    this.particles.push(p);
  }

  /** The plume sheet for one sprite's engine profile, built on first use. Frame names: `i` idle, `<len>.<f>.<hot>`. */
  plumeTexture(spriteId: string, engine: RegistryEngine, fire: MagicKind | null = null): string {
    const key = fire === null ? `fx.plume.${spriteId}` : `fx.plume.${spriteId}.${fire}`;
    if (this.scene.textures.exists(key)) return key;
    const max = maxPlume(engine);
    const w = engine.width + 6;
    const cols = max;
    const sheetW = w * cols;
    const sheetH = max * 6 + 2;
    const bytes = new Uint8Array(sheetW * sheetH * 4);
    const rgb = engine.colours.map((c) => hexToInt(c));
    const blit = (cells: PlumeCells, ox: number, oy: number): void => {
      for (let y = 0; y < cells.h; y++) {
        for (let x = 0; x < cells.w; x++) {
          const v = cells.cells[y * cells.w + x]!;
          if (v === 0) continue;
          const c = rgb[v - 1]!;
          const i = ((oy + y) * sheetW + ox + x) * 4;
          bytes[i] = (c >> 16) & 255;
          bytes[i + 1] = (c >> 8) & 255;
          bytes[i + 2] = c & 255;
          bytes[i + 3] = 255;
        }
      }
    };
    const frames: { name: string; x: number; y: number; w: number; h: number }[] = [];
    for (let len = 1; len <= max; len++) {
      for (let hot = 0; hot < 2; hot++) {
        for (let f = 0; f < 3; f++) {
          const cells = plumeCells(engine.shape, engine.width, len, f, hot === 1, engine.seed);
          const ox = (len - 1) * w;
          const oy = (hot * 3 + f) * max;
          blit(cells, ox, oy);
          frames.push({ name: `${len}.${f}.${hot}`, x: ox, y: oy, w, h: len });
        }
      }
    }
    if (engine.idleGlow > 0) {
      const idle = idleCells(engine.width, engine.idleGlow as 1 | 2);
      blit(idle, 0, max * 6);
      frames.push({ name: 'i', x: 0, y: max * 6, w, h: idle.h });
    }
    const texture = this.scene.textures.addUint8Array(key, bytes, sheetW, sheetH);
    if (!texture) return key;
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    for (const f of frames) texture.add(f.name, 0, f.x, f.y, f.w, f.h);
    return key;
  }

  /**
   * A damaged look of an atlas sprite (`variant` from hullVariant), built on first use; null if it cannot be. With a
   * pose (M6-SHIP-ANIM-01) it is built from the pose frame, the scorch and lights moved with the parts they sit on.
   */
  hullTexture(spriteId: string, meta: RegistrySprite, variant: string, pose?: RegistryPose): string | null {
    const key = pose ? `fx.hull.${pose.frame}.${variant}` : `fx.hull.${spriteId}.${variant}`;
    if (this.scene.textures.exists(key)) return key;
    if (!meta.damage) return null;
    const frame = pose ? this.scene.textures.getFrame('poses', pose.frame) : this.scene.textures.getFrame('sprites', spriteId);
    if (!frame) return null;
    const w = frame.cutWidth;
    const h = frame.cutHeight;
    this.scratch ??= document.createElement('canvas');
    const canvas = this.scratch;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, w, h, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h);
    const stage = Number(variant[1]);
    const out = variant.endsWith('x');
    const map = decodeDamage(meta.damage);
    const paint = (bx: number, by: number, hex: string): void => {
      // Base-frame pixel -> this frame: through the pivot, plus its part's travel in the pose.
      let x = bx;
      let y = by;
      if (pose) {
        const px = bx - meta.pivot[0];
        const py = by - meta.pivot[1];
        const d = shiftAt(pose, px + 0.5, py + 0.5);
        x = px + d.dx + pose.pivot[0];
        y = py + d.dy + pose.pivot[1];
      }
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const i = (y * w + x) * 4;
      if (pixels.data[i + 3] === 0) return;
      const c = hexToInt(hex);
      pixels.data[i] = (c >> 16) & 255;
      pixels.data[i + 1] = (c >> 8) & 255;
      pixels.data[i + 2] = c & 255;
    };
    if (out) for (const [x, y, c] of map.lights) paint(x, y, c);
    for (const [x, y, s, c] of map.scorch) if (s <= stage) paint(x, y, c);
    const bytes = new Uint8Array(pixels.data.buffer.slice(0));
    const texture = this.scene.textures.addUint8Array(key, bytes, w, h);
    texture?.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return texture ? key : null;
  }

  /**
   * A living sprite's part layers (M7-SHIP-LIFE), read from the `life` atlas and its light data once per game; null
   * when the atlas is not loaded or a frame is missing (the ship then draws as its plain sprite).
   */
  lifeSheet(spriteId: string, meta: RegistrySprite): LifeSheet | null {
    const hit = LIFE_SHEETS.get(spriteId);
    if (hit !== undefined) return hit;
    let sheet: LifeSheet | null = null;
    const life = meta.life;
    const tex = this.scene.textures;
    if (life && tex.exists('life') && tex.exists('life-light')) {
      const colour = this.readTexture('life');
      const light = this.readTexture('life-light');
      const layers: LifeLayer[] = [];
      for (const part of life.parts) {
        const f = tex.getFrame('life', part.frame);
        if (!colour || !light || !f || f.cutWidth !== part.w || f.cutHeight !== part.h) {
          layers.length = 0;
          break;
        }
        const c = new Uint8Array(part.w * part.h * 4);
        const l = new Uint8Array(part.w * part.h * 4);
        for (let y = 0; y < part.h; y++) {
          const from = ((f.cutY + y) * colour.w + f.cutX) * 4;
          c.set(colour.data.subarray(from, from + part.w * 4), y * part.w * 4);
          l.set(light.data.subarray(from, from + part.w * 4), y * part.w * 4);
        }
        layers.push({ part, colour: c, light: l });
      }
      if (layers.length === life.parts.length) sheet = { layers, owner: lifeOwners(layers, meta.size), size: meta.size, pad: life.pad, paints: new Map() };
    }
    LIFE_SHEETS.set(spriteId, sheet);
    return sheet;
  }

  /** A whole loaded texture's pixels (one canvas read; the `life` atlases are small and read once per game). */
  private readTexture(key: string): { data: Uint8ClampedArray; w: number } | null {
    const src = this.scene.textures.get(key).getSourceImage() as CanvasImageSource & { width: number; height: number };
    this.scratch ??= document.createElement('canvas');
    const canvas = this.scratch;
    canvas.width = src.width;
    canvas.height = src.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.clearRect(0, 0, src.width, src.height);
    ctx.drawImage(src, 0, 0);
    return { data: ctx.getImageData(0, 0, src.width, src.height).data, w: src.width };
  }

  /**
   * The texture of a living sprite in this pose and damage look (`variant`, or null), composed on first use and kept
   * (the least recently shown are dropped past LIFE_CACHE). Its light data goes to the scene through `litTexture`.
   */
  lifeTexture(spriteId: string, meta: RegistrySprite, sheet: LifeSheet, state: LifeState, variant: string | null): string {
    const key = `life.${spriteId}.${variant ?? 'n'}.${poseKey(state)}`;
    const cached = this.lifeTextures.get(key);
    if (cached) {
      cached.used = this.lifeFrame;
      return key;
    }
    const lightKey = `${key}.light`;
    const tex = this.scene.textures;
    if (!tex.exists(key) || !tex.exists(lightKey)) {
      const w = sheet.size[0] + sheet.pad * 2;
      const h = sheet.size[1] + sheet.pad * 2;
      const colour = new Uint8Array(w * h * 4);
      const light = new Uint8Array(w * h * 4);
      let paint: LifePaint | null = null;
      if (variant && meta.damage) {
        paint = sheet.paints.get(variant) ?? lifePaint(meta.damage, variant);
        sheet.paints.set(variant, paint);
      }
      composeLife(sheet.layers, sheet.size, sheet.pad, state.shown, colour, light, paint, sheet.owner, state.rig);
      if (tex.exists(key)) tex.remove(key);
      if (tex.exists(lightKey)) tex.remove(lightKey);
      tex.addUint8Array(key, colour, w, h)?.setFilter(Phaser.Textures.FilterMode.NEAREST);
      tex.addUint8Array(lightKey, light, w, h)?.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    this.litTexture?.(key, lightKey);
    this.lifeTextures.set(key, { light: lightKey, used: this.lifeFrame });
    if (this.lifeTextures.size > LIFE_CACHE) this.dropLifeTextures();
    return key;
  }

  /** Drop the composed poses not shown for a while (never one shown this frame or the last). */
  private dropLifeTextures(): void {
    const old = [...this.lifeTextures].filter(([, v]) => this.lifeFrame - v.used > 2).sort((a, b) => a[1].used - b[1].used);
    for (const [key, v] of old.slice(0, Math.max(0, this.lifeTextures.size - LIFE_CACHE / 2))) {
      this.unlitTexture?.(key);
      this.scene.textures.remove(key);
      this.scene.textures.remove(v.light);
      this.lifeTextures.delete(key);
    }
  }

  /** Mark a composed pose shown this frame; false when it is no longer kept. */
  touchLife(key: string): boolean {
    const hit = this.lifeTextures.get(key);
    if (hit) hit.used = this.lifeFrame;
    return hit !== undefined;
  }

  /** How many composed ship life poses are kept now. */
  get lifeTextureCount(): number {
    return this.lifeTextures.size;
  }

  /** Step and draw every particle (call once per frame after the ships). */
  drawParticles(dtMs: number): void {
    const g = this.graphics;
    const dt = dtMs / 1000;
    this.particles = this.particles.filter((p) => {
      p.age += dt;
      if (p.age >= p.life) return false;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.97;
      p.vy *= 0.97;
      const t = p.age / p.life;
      const colour = p.colours[Math.min(p.colours.length - 1, Math.floor(t * p.colours.length))]!;
      const size = p.grow ? p.size + (t > 0.5 ? 1 : 0) : p.size;
      g.fillStyle(colour, 1).fillRect(Math.round(p.x - size / 2), Math.round(p.y - size / 2), size, size);
      return true;
    });
  }

  clear(): void {
    this.graphics.clear();
    this.wake.clear();
    this.lifeFrame++;
  }

  reset(): void {
    this.particles = [];
    for (const f of this.facets) f.life = 0;
    this.wakeLive = 0;
  }
}

/** Ships made so far, so two of one hull bob out of step. */
let pieceCount = 0;
const e0Seed = (meta: RegistrySprite): number => meta.engine?.seed ?? 0;

/** One ship's engines and damage: plume sprites at its nozzles, retro jets, ports, smoke and sparks. */
export class ShipFx {
  readonly spriteId: string;
  private readonly meta: RegistrySprite;
  private readonly engine: RegistryEngine;
  private readonly layer: ShipFxLayer;
  private readonly plumeKey: string;
  private readonly plumes: Phaser.GameObjects.Image[];
  private readonly retros: Phaser.GameObjects.Image[];
  private drive: DriveFx = REST_DRIVE;
  private smokeClock = 0;
  private sparkClock = 0;
  private lastStage: 0 | 1 | 2 = 0;
  /** Its wake (Magitech R1): which shape, the emission clock, the facet count so far, the engine's own tones for a plain wake. */
  private readonly wakeKind: WakeKind | null;
  private readonly wakeGlint: boolean;
  private readonly wakeBackground: boolean;
  private wakeClock = 0;
  private wakeSeq = 0;
  private readonly ownTones: { readonly light: number; readonly mid: number };
  private readonly plumeLens: number[];
  private readonly anim: RegistryAnim | null;
  private motion: AnimMemory = REST_ANIM;
  private poseName = 'rest';
  /** The hull texture the scene should show (`sprites` atlas frame, a pose frame or a damaged look) and its origin. */
  texture: ShipLook;
  /** The hull's signature magic piece (Magitech R2b, src/render/ship-magic-layer.ts), or null when its art has none. */
  private readonly pieces: ShipMagicPieces | null;
  /** Whole-pixel knock-back of a hull hit this frame (M6-SHIP-ANIM-01); the scene moves the hull and its guns by it. */
  offset: { x: number; y: number } = { x: 0, y: 0 };
  /** Ship life (M7-SHIP-LIFE): the hull drawn as its own moving parts, when its sprite has a part manifest. */
  private readonly scene: Phaser.Scene;
  private readonly lifeSheet: LifeSheet | null;
  private readonly life: LifeState | null;
  private lifePose: RegistryPose | undefined = undefined;
  private lifeVersion = -1;
  private shotAt: number | null = null;
  private boostedLast = false;
  private lifeKey: string | null = null;
  private lifeKeyVersion = -1;
  private lifeKeyVariant: string | null = null;
  /** Puff tones (M7-SHIP-LIFE-V2): the engine ramp's light, mid and dark (the magic fire's ramp on a magic ship). */
  private readonly puffTones: readonly number[];
  /** The pixel each mount asked about (guns, nozzles, ports) is seated on (mountPixel), found once. */
  private readonly mountPixels = new Map<number, number>();

  constructor(scene: Phaser.Scene, layer: ShipFxLayer, spriteId: string, meta: RegistrySprite, below: Phaser.GameObjects.GameObject, magic: ShipMagic | null = null) {
    this.spriteId = spriteId;
    this.meta = meta;
    this.scene = scene;
    this.lifeSheet = meta.life ? layer.lifeSheet(spriteId, meta) : null;
    this.life = this.lifeSheet && meta.life ? createLife(meta.life) : null;
    // Magic fire (Magitech R1): the same shape, flicker, boost and brake, burning the magic ramp instead of the hull's own.
    const fire = magic?.fire ?? null;
    this.engine = fire === null ? meta.engine! : { ...meta.engine!, colours: MAGIC_FIRE[fire] };
    this.layer = layer;
    this.wakeKind = magic?.wake ?? null;
    this.wakeGlint = magic?.glint ?? true;
    this.wakeBackground = magic?.background ?? false;
    this.ownTones = { light: hexToInt(this.engine.colours[3]), mid: hexToInt(this.engine.colours[2]) };
    this.puffTones = [hexToInt(this.engine.colours[3]), hexToInt(this.engine.colours[2]), hexToInt(this.engine.colours[1])];
    this.plumeLens = this.engine.nozzles.map(() => 0);
    this.plumeKey = layer.plumeTexture(spriteId, this.engine, fire);
    const make = (): Phaser.GameObjects.Image => {
      const img = scene.add.image(0, 0, this.plumeKey, scene.textures.get(this.plumeKey).has('i') ? 'i' : '1.0.0').setOrigin(0.5, 0).setVisible(false);
      scene.children.moveBelow(img as Phaser.GameObjects.GameObject, below);
      return img;
    };
    this.plumes = this.engine.nozzles.map(make);
    this.retros = this.engine.brake.kind === 'retro' ? this.engine.brake.ports.map(make) : [];
    this.anim = meta.anim && scene.textures.exists('poses') ? meta.anim : null;
    this.texture = { key: 'sprites', frame: spriteId, origin: [meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]] };
    // Its signature piece (Magitech R2b) in the flier's colours: ours violet (the glint for you and allies), the Red
    // Wake's red and cracked, the scavengers' green and chipped, any other hostile its hull's own; no flier, the hull's own.
    this.pieces = meta.magic ? new ShipMagicPieces(scene, spriteId, meta.magic, magicLook(meta.magic, magic ? magic.fire : undefined, magic?.glint ?? meta.magic.glint), below, e0Seed(meta) + (pieceCount++ % 64) * 977) : null;
    // Build every damaged look now (one small canvas readback each), not mid-fight when the hull first drops.
    if (meta.damage) for (const v of ['s0x', 's1', 's1x', 's2', 's2x']) layer.hullTexture(spriteId, meta, v);
  }

  static supports(meta: RegistrySprite | undefined): boolean {
    return meta?.engine !== undefined && meta.engine.nozzles.length > 0;
  }

  destroy(): void {
    this.pieces?.destroy();
    for (const p of this.plumes) p.destroy();
    for (const p of this.retros) p.destroy();
  }

  /**
   * One frame: steps the drive memory, places the plumes and retro jets, draws ports, rings and damage into the
   * layer's graphics, emits particles. Never touches the camera.
   */
  update(frame: ShipFrame): { boosted: boolean } {
    const e = this.engine;
    const g = this.layer.graphics;
    // Part animation first (M6-SHIP-ANIM-01): the pose and the knock-back move everything drawn below.
    const pre = damageStage(frame.hullShare);
    this.motion = stepAnim(this.motion, { throttle: frame.visible ? frame.throttle : 0, braking: frame.braking, dock: frame.dock ?? 0, hitFrom: frame.hitFrom ?? null, stage: pre, dead: frame.dead, dtMs: frame.dtMs, seed: e.seed, reducedMotion: frame.reducedMotion });
    // A living hull (M7-SHIP-LIFE) moves its own parts instead of showing the pre-rendered pose frames.
    this.poseName = this.anim && !this.life ? choosePose(this.anim, this.motion, frame.nowMs, frame.reducedMotion, frame.dead) : 'rest';
    if (this.life) this.stepLife(frame, pre);
    this.offset = this.anim ? recoilOffset(this.motion, this.anim.recoil) : { x: 0, y: 0 };
    const s: ShipFrame = { ...frame, x: frame.x + this.offset.x, y: frame.y + this.offset.y };
    const step = stepDrive(this.drive, { throttle: s.throttle, share: s.share, braking: s.braking && !s.dead, dtMs: s.dtMs, surge: s.surge && !s.dead, reducedMotion: s.reducedMotion });
    this.drive = step.fx;
    this.boostedLast = step.boostStarted;
    const stage = damageStage(s.hullShare);
    this.lastStage = stage;
    const out = lightsOut(stage, s.dead, e.seed, s.nowMs, s.reducedMotion);
    const variant = this.meta.damage ? hullVariant(stage, out) : null;
    const pose = this.pose;
    if (this.life && this.lifeSheet && this.lifePose) {
      // Moving parts: the composed pose (its damage look painted on the parts), padded round the sprite; looked up
      // again only when the pose or the look changes.
      if (this.lifeKey === null || this.lifeKeyVersion !== this.life.version || this.lifeKeyVariant !== variant || !this.layer.touchLife(this.lifeKey)) {
        this.lifeKey = this.layer.lifeTexture(this.spriteId, this.meta, this.lifeSheet, this.life, variant);
        this.lifeKeyVersion = this.life.version;
        this.lifeKeyVariant = variant;
      }
      const key = this.lifeKey;
      this.texture = { key, frame: undefined, origin: [this.lifePose.pivot[0] / this.lifePose.size[0], this.lifePose.pivot[1] / this.lifePose.size[1]] };
    } else {
      const key = variant ? this.layer.hullTexture(this.spriteId, this.meta, variant, pose) : null;
      const origin: readonly [number, number] = pose ? [pose.pivot[0] / pose.size[0], pose.pivot[1] / pose.size[1]] : [this.meta.pivot[0] / this.meta.size[0], this.meta.pivot[1] / this.meta.size[1]];
      this.texture = key ? { key, frame: undefined, origin } : pose ? { key: 'poses', frame: pose.frame, origin } : { key: 'sprites', frame: this.spriteId, origin };
    }

    // Plumes: length from throttle, boost and flicker; hidden while dead or braking hard (the retro jets take over).
    const boost = boostShape(this.drive.boostAge);
    const fl = flicker(e.flicker, e.flickerMs, e.seed, s.nowMs, s.reducedMotion);
    const throttle = s.dead || !s.visible ? 0 : s.throttle;
    this.plumes.forEach((img, i) => {
      const n = e.nozzles[i]!;
      // Each nozzle a little out of step with its neighbours, so a row of burners does not blink as one.
      const own = i === 0 ? fl : flicker(e.flicker, e.flickerMs, e.seed + i * 7919, s.nowMs, s.reducedMotion);
      const len = plumeLength(e, n.scale, throttle, boost.length, own.length);
      this.plumeLens[i] = len;
      const moved = this.shiftOf(n.x, n.y);
      const off = rotateAnchor(n.x + moved.dx, n.y + moved.dy, s.heading);
      // M7-SHIP-LIFE-POLISH: a nozzle on a leaning part (a nacelle swinging into a turn) points its plume along the lean.
      const tilt = this.tiltOf(n.x, n.y);
      if (len > 0) img.setFrame(`${Math.min(len, maxPlume(e))}.${own.frame}.${boost.hot ? 1 : 0}`);
      else if (e.idleGlow > 0 && !s.dead && s.visible && stage < 2) img.setFrame('i');
      else {
        img.setVisible(false);
        return;
      }
      // Badly hurt: an idle nozzle stutters dark now and then.
      if (len === 0 && stage === 1 && hash3(Math.floor(s.nowMs / 90), e.seed, i) % 5 === 0) {
        img.setVisible(false);
        return;
      }
      img.setVisible(true).setPosition(Math.round(s.x + off.x), Math.round(s.y + off.y)).setRotation(tilt === 0 ? s.heading : quantizeHeading(s.heading + tilt, LEAN_STEPS)).setAlpha(s.alpha);
    });

    // The signature piece (Magitech R2b) rides the hull: its pivot, heading, pose and knock-back; gone with the ship.
    // M7-SHIP-LIFE-POLISH: on a living hull it rides the pixel under its middle, lean included (else its part's box).
    this.pieces?.update(s.x, s.y, s.heading, pose, s.alpha, s.visible && !s.dead, s.nowMs, s.reducedMotion, this.pieces && this.life ? this.seatShift(this.pieces.anchorX, this.pieces.anchorY) : null);

    // The wake (Magitech R1): facets shed behind the plumes while thrusting, from each nozzle in turn.
    if (this.wakeKind !== null && s.visible && !s.dead) this.shedWake(s, throttle, this.wakeKind);

    // Boost: a pixel shock ring (or its style's flourish) at each nozzle.
    if (boost.ring !== null && s.visible && !s.dead) this.drawBoost(g, s, boost.ring);

    // Braking: panels open, retro jets, puffs or a field pulse.
    if (s.visible && (this.drive.panel > 0 || this.drive.braking)) this.drawBrake(g, s, step.puffs);
    else for (const r of this.retros) r.setVisible(false);

    // Damage: smoke and gas from the damaged side, sparks from embers; dead ships shed a little debris.
    if (s.visible) this.drawDamage(g, s, stage);
    // Thruster puffs from the parts' own vents (M7-SHIP-LIFE-V2): information, so drawn under Reduce motion too.
    if (this.life && s.visible && !s.dead) this.drawPuffs(g, s);
    // The running lamp (M6-SHIP-ANIM-01): one pixel at each emission anchor, in the family's rhythm; out with the lights.
    if (this.anim && s.visible && !s.dead && !out && lampOn(this.anim.lamp.blink, this.anim.lamp.periodMs, e.seed, s.nowMs, s.reducedMotion)) {
      const lamp = hexToInt(this.anim.lamp.colour);
      for (const [lx, ly] of this.anim.lamp.points) {
        const at = this.world(lx, ly, s);
        g.fillStyle(lamp, s.alpha).fillRect(at.x, at.y, 1, 1);
      }
    }
    return { boosted: step.boostStarted };
  }

  /**
   * Re-seat the signature piece round the hull after the scene re-stacks the hull: its far half under the hull, its
   * near half just over it, or (`top`) over everything so far, so it floats above the deck kits raised before it.
   */
  raiseMagic(top = false): void {
    this.pieces?.raise(top);
  }

  /** The pose shown this frame (undefined at rest). */
  get pose(): RegistryPose | undefined {
    if (this.life) return this.lifePose;
    return this.poseName === 'rest' ? undefined : this.anim?.poses[this.poseName];
  }

  /** One of this ship's guns fired (world angle of its barrel): its parts take the recoil on the next frame (M7-SHIP-LIFE). */
  fired(angle: number): void {
    this.shotAt = angle;
  }

  /**
   * Set a living hull part's rigged move (M7-SHIP-SCALE-CAPITAL: the Worldbreaker's jaws and lock pins, from
   * src/render/cradle-rig.ts), whole sprite pixels; false when the hull has no such part. Render-only.
   */
  rig(part: string, dx: number, dy: number): boolean {
    return this.life !== null && setLifeRig(this.life, part, dx, dy);
  }

  /** Whether this ship draws as moving part layers (M7-SHIP-LIFE). */
  get living(): boolean {
    return this.life !== null;
  }

  /**
   * Ship life (M7-SHIP-LIFE): step the parts from this frame's motion. Off screen (or hidden) the ship holds its rest
   * pose and nothing is composed; at rest the plain atlas sprite is shown.
   */
  private stepLife(frame: ShipFrame, stage: 0 | 1 | 2): void {
    const life = this.life!;
    const view = this.scene.cameras.main.worldView;
    const seen = frame.visible && frame.x > view.x - LIFE_MARGIN && frame.x < view.right + LIFE_MARGIN && frame.y > view.y - LIFE_MARGIN && frame.y < view.bottom + LIFE_MARGIN;
    if (!seen) restLife(life);
    else {
      stepLife(life, {
        throttle: frame.throttle,
        braking: frame.braking,
        vx: frame.vx,
        vy: frame.vy,
        heading: frame.rawHeading ?? frame.heading,
        dock: frame.dock ?? 0,
        stage,
        dead: frame.dead,
        hitFrom: frame.hitFrom ?? null,
        shotAt: this.shotAt,
        boost: this.boostedLast,
        dtMs: frame.dtMs,
        seed: this.engine.seed,
        reducedMotion: frame.reducedMotion,
        speedShare: frame.share,
        ...frame.life,
      });
    }
    this.shotAt = null;
    if (life.version === this.lifeVersion) return;
    this.lifeVersion = life.version;
    const sheet = this.lifeSheet!;
    this.lifePose = atRest(life)
      ? undefined
      : { frame: 'life', size: [sheet.size[0] + sheet.pad * 2, sheet.size[1] + sheet.pad * 2], pivot: [this.meta.pivot[0] + sheet.pad, this.meta.pivot[1] + sheet.pad], shifts: lifeShifts(life, this.meta.pivot) };
  }

  get poseId(): string {
    return this.poseName;
  }

  /**
   * A ship-local mount point moved with its part in this pose (for guns drawn as their own sprites). A living hull
   * (M7-SHIP-LIFE) moves it with the part that owns the pixel the gun is seated on, lean and sweep included.
   */
  mountShift(x: number, y: number): { dx: number; dy: number } {
    return this.shiftOf(x, y);
  }

  /**
   * How a pivot-relative point moves in this pose. A living hull moves it exactly as the pixel it is seated on
   * (mountPixel, M7-SHIP-LIFE-02: the pixel under it, else the nearest within 3; lean, sweep and flare included), so a
   * gun, a plume or a puff stays on its moving part; a point on no part does not move. Else the pose's rects. The
   * seat pixel is looked up once per point.
   */
  private shiftOf(x: number, y: number): { dx: number; dy: number } {
    if (!this.life || !this.lifeSheet) return shiftAt(this.pose, x, y);
    return this.seatShift(x, y) ?? { dx: 0, dy: 0 };
  }

  /** The sprite pixel a pivot-relative point is seated on (mountPixel, -1 for none), looked up once per point. */
  private seatOf(x: number, y: number): number {
    const sheet = this.lifeSheet!;
    const key = Math.floor(this.meta.pivot[1] + y) * 4096 + Math.floor(this.meta.pivot[0] + x);
    let at = this.mountPixels.get(key);
    if (at === undefined) {
      at = mountPixel(sheet.owner, sheet.size, this.meta.pivot, x, y);
      this.mountPixels.set(key, at);
    }
    return at;
  }

  /** A living hull's move of the pixel a point is seated on (null when it sits on no pixel). */
  private seatShift(x: number, y: number): { dx: number; dy: number } | null {
    if (!this.life || !this.lifeSheet) return null;
    const at = this.seatOf(x, y);
    if (at < 0) return null;
    if (!this.lifePose) return { dx: 0, dy: 0 };
    const w = this.lifeSheet.size[0];
    return lifePixelShift(this.life, this.lifeSheet.owner[at]!, at % w, Math.floor(at / w));
  }

  /** M7-SHIP-LIFE-POLISH: the tilt a point's part lean gives a line leaving it (lifeTilt), 0 off a living hull or at rest. */
  private tiltOf(x: number, y: number): number {
    if (!this.life || !this.lifeSheet || !this.lifePose) return 0;
    const at = this.seatOf(x, y);
    if (at < 0) return 0;
    return lifeTilt(this.life, this.lifeSheet.owner[at]!);
  }

  /** The puffs (M7-SHIP-LIFE-V2): each cell a palette pixel of the engine's own ramp (its magic fire's, on a magic ship). */
  private drawPuffs(g: Phaser.GameObjects.Graphics, s: ShipFrame): void {
    const life = this.life!;
    if (puffCount(life) === 0) return;
    const tones = this.puffTones;
    const px = this.meta.pivot[0];
    const py = this.meta.pivot[1];
    forEachPuff(life, (vent, vx, vy, cells) => {
      const [ax, ay] = VENT_DIR[vent.dir];
      for (let k = 0; k < cells.length; k += 3) {
        const along = cells[k]!;
        const across = cells[k + 1]!;
        // Ship space: along the vent's way, across it (perpendicular), from the vent pixel's centre.
        const lx = vx + 0.5 + ax * along - ay * across - px;
        const ly = vy + 0.5 + ay * along + ax * across - py;
        const o = rotateAnchor(lx, ly, s.heading);
        g.fillStyle(tones[cells[k + 2]!]!, s.alpha).fillRect(Math.floor(s.x + o.x), Math.floor(s.y + o.y), 1, 1);
      }
    });
  }


  /** Ship life v2: start already in a mode (a ship arriving through a lane starts tucked and unfolds). */
  startLifeMode(mode: LifeModeName): void {
    if (this.life) startMode(this.life, mode);
  }

  /** Ship life v2 (QA): the mode shifted to and how many puffs are live. */
  get lifeNow(): { readonly mode: LifeModeName | null; readonly puffs: number; readonly pose: string } | null {
    return this.life ? { mode: lifeMode(this.life), puffs: puffCount(this.life), pose: poseKey(this.life) } : null;
  }

  /** Start folded for the dock and open up (after undocking). */
  setDocked(level: number): void {
    this.motion = { ...this.motion, dock: Math.max(0, Math.min(1, level)) };
  }

  get stage(): 0 | 1 | 2 {
    return this.lastStage;
  }

  get braking(): boolean {
    return this.drive.braking;
  }

  get panel(): number {
    return this.drive.panel;
  }

  /** Shed wake facets on this frame's clock: one per WAKE.everyMs at full throttle (fewer under Reduce motion). */
  private shedWake(s: ShipFrame, throttle: number, kind: WakeKind): void {
    const e = this.engine;
    if (throttle <= 0.1) {
      this.wakeClock = 0;
      return;
    }
    const every = (WAKE.everyMs * (s.reducedMotion ? WAKE.reducedEvery : 1)) / Math.max(0.35, Math.min(1, throttle));
    this.wakeClock += s.dtMs;
    let budget = 3;
    while (this.wakeClock >= every && budget-- > 0) {
      this.wakeClock -= every;
      const i = this.wakeSeq % e.nozzles.length;
      const n = e.nozzles[i]!;
      const len = this.plumeLens[i] ?? 0;
      this.wakeSeq++;
      if (len <= 0) continue;
      // Just past the plume's tail, where the fire thins.
      const at = this.world(n.x, n.y + Math.round(len * 0.8), s);
      this.layer.shed(kind, at.x, at.y, s.vx, s.vy, s.heading, this.wakeSeq + e.seed * 131, Math.round(e.width * n.scale), this.ownTones, s.reducedMotion, this.wakeGlint, this.wakeBackground);
    }
    if (this.wakeClock > every) this.wakeClock = 0;
  }

  private world(x: number, y: number, s: ShipFrame): { x: number; y: number } {
    const d = this.shiftOf(x, y);
    const o = rotateAnchor(x + d.dx, y + d.dy, s.heading);
    return { x: Math.round(s.x + o.x), y: Math.round(s.y + o.y) };
  }

  private drawBoost(g: Phaser.GameObjects.Graphics, s: ShipFrame, t: number): void {
    const e = this.engine;
    const hot = hexToInt(e.colours[4]);
    const warm = hexToInt(e.colours[3]);
    const mid = hexToInt(e.colours[2]);
    for (const [i, n] of e.nozzles.entries()) {
      // The ring sits just behind the nozzle.
      const c = this.world(n.x, n.y + 2, s);
      const r = Math.round(2 + t * (4 + e.width / 2));
      const colour = t < 0.35 ? hot : t < 0.7 ? warm : mid;
      // The first instant: a hot bloom in the nozzle mouth.
      if (t < 0.2) g.fillStyle(hot, 1).fillRect(c.x - (e.width > 4 ? 2 : 1), c.y - 2, e.width > 4 ? 4 : 2, 2);
      switch (e.boost) {
        case 'ring':
        case 'bubbles': {
          const dots = e.boost === 'ring' ? 12 : 6;
          for (let k = 0; k < dots; k++) {
            if (e.boost === 'ring' && k % 2 === 1 && t > 0.5) continue;
            const a = (k / dots) * Math.PI * 2 + i;
            const size = e.boost === 'bubbles' ? 2 : 1;
            g.fillStyle(colour, 1).fillRect(Math.round(c.x + Math.cos(a) * r), Math.round(c.y + Math.sin(a) * r), size, size);
          }
          break;
        }
        case 'square': {
          g.lineStyle(1, colour, 1).strokeRect(c.x - r, c.y - r, r * 2, r * 2);
          break;
        }
        case 'diamond': {
          for (let k = -r; k <= r; k++) {
            const d = r - Math.abs(k);
            g.fillStyle(colour, 1).fillRect(c.x + k, c.y - d, 1, 1).fillRect(c.x + k, c.y + d, 1, 1);
          }
          break;
        }
        case 'flash': {
          if (t < 0.5) g.fillStyle(t < 0.25 ? hot : warm, 1).fillRect(c.x - 1, c.y - 1, 3, 3);
          break;
        }
        case 'sparkle': {
          // A cross of four hot pixels flung out, plus sparks behind (fewer with Reduce motion).
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) g.fillStyle(colour, 1).fillRect(c.x + dx * r, c.y + dy * r, 1, 1);
          break;
        }
      }
      if (t < 0.05 && (e.boost === 'sparkle' || e.boost === 'bubbles')) {
        const count = s.reducedMotion ? 1 : 3;
        for (let k = 0; k < count; k++) {
          const a = s.heading + Math.PI / 2 + ((hash3(k, e.seed, i) % 60) - 30) * (Math.PI / 180);
          const v = 40 + (hash3(k, e.seed, 3) % 30);
          // Thrown backward (ship-local south), keeping the ship's own drift.
          this.layer.emit({ x: c.x, y: c.y, vx: s.vx * 0.5 + Math.cos(a) * v, vy: s.vy * 0.5 + Math.sin(a) * v, age: 0, life: 0.22 + (k % 2) * 0.08, size: 1, colours: [hot, warm, mid], grow: false });
        }
      }
    }
  }

  private drawBrake(g: Phaser.GameObjects.Graphics, s: ShipFrame, puffs: number): void {
    const e = this.engine;
    const open = this.drive.panel;
    const panel = hexToInt(e.brake.panel);
    const hot = hexToInt(e.colours[4]);
    const warm = hexToInt(e.colours[3]);
    const kind = e.brake.kind;
    const air = [0xd7e0de, 0xa7bbc4, 0x70889a];
    const jet = [hot, warm, hexToInt(e.colours[2]), hexToInt(e.colours[1])];
    const emission = s.reducedMotion ? SHIP_FX.reducedEmission : 1;
    for (const [i, p] of e.brake.ports.entries()) {
      const at = this.world(p.x, p.y, s);
      // The port's outward direction in the world.
      const d = rotateAnchor(p.dx, p.dy, s.heading);
      if (kind === 'field') {
        // The air pulses: arcs ahead of the nose, one every puff (a resonance brake, no moving parts).
        const t = this.drive.braking ? (this.drive.brakeAge % 240) / 240 : 1 - open;
        const r = Math.round(4 + t * 10);
        const colour = t < 0.4 ? hot : t < 0.75 ? warm : hexToInt(e.colours[1]);
        for (let k = -3; k <= 3; k++) {
          const a = Math.atan2(d.y, d.x) + k * 0.22;
          g.fillStyle(colour, 1).fillRect(Math.round(at.x + Math.cos(a) * r), Math.round(at.y + Math.sin(a) * r), 1, 1);
        }
        continue;
      }
      if (kind === 'retro' && this.retros[i]) {
        // A short plume blowing forward out of the port.
        const img = this.retros[i]!;
        const len = this.drive.braking ? Math.max(2, Math.round((2 + e.width) * (this.drive.brakeAge < 150 ? 1.4 : 1) * (0.8 + 0.2 * ((hash3(Math.floor(s.nowMs / 60), e.seed, i) % 3) / 2)))) : 0;
        if (len > 0) {
          const rot = s.heading + Math.atan2(-p.dx, p.dy);
          // M7-SHIP-LIFE-POLISH: a port on a leaning part blows along the lean.
          const tilt = this.tiltOf(p.x, p.y);
          img.setFrame(`${Math.min(len, maxPlume(e))}.${Math.floor(s.nowMs / e.flickerMs) % 3}.${this.drive.brakeAge < 150 ? 1 : 0}`).setVisible(true).setPosition(at.x, at.y).setRotation(tilt === 0 ? quantizeHeading(rot) : quantizeHeading(rot + tilt, LEAN_STEPS)).setAlpha(s.alpha);
        } else img.setVisible(false);
      }
      // The panel: a hull-coloured flap hinged at the port that swings out (up to 2 px; 3 for wing flaps, 1 for
      // gills), with the hot slit it uncovers beside the hinge.
      const swing = Math.round(open * (kind === 'gills' ? 1 : kind === 'flaps' ? 3 : 2));
      if (swing > 0 && kind !== 'retro') {
        // Hinged on the aft edge: the flap leans out and forward, along the port's direction.
        for (let k = 1; k <= swing; k++) g.fillStyle(panel, 1).fillRect(Math.round(at.x + d.x * k), Math.round(at.y + d.y * k), 1, 1);
        if (this.drive.braking) {
          // The slit: one pixel inboard of the flap's root, the hot tone (gills glow warm).
          const back = rotateAnchor(0, 1, s.heading);
          g.fillStyle(kind === 'gills' ? warm : hot, 1).fillRect(Math.round(at.x - back.x), Math.round(at.y - back.y), 1, 1);
        }
      }
      for (let k = 0; k < puffs; k++) {
        if (emission < 1 && hash3(k, Math.floor(s.nowMs), i) % 2 === 1) continue;
        const spread = ((hash3(k, Math.floor(s.nowMs / 16), i + e.seed) % 41) - 20) / 100;
        const v = kind === 'retro' ? 70 : kind === 'gills' ? 30 : 50;
        const vx = d.x - d.y * spread;
        const vy = d.y + d.x * spread;
        // Puffs keep most of the ship's drift (they leave with it, then fall behind as they slow).
        this.layer.emit({
          x: at.x + d.x * 2,
          y: at.y + d.y * 2,
          vx: s.vx * 0.85 + vx * v,
          vy: s.vy * 0.85 + vy * v,
          age: 0,
          life: kind === 'gills' ? 0.32 : 0.26 + (k % 2) * 0.08,
          size: kind === 'gills' ? 1 : 2,
          colours: kind === 'vents' || kind === 'flaps' ? air : jet,
          grow: kind !== 'retro',
        });
      }
    }
  }

  private drawDamage(g: Phaser.GameObjects.Graphics, s: ShipFrame, stage: 0 | 1 | 2): void {
    const d = this.meta.damage;
    if (!d) return;
    const e = this.engine;
    const dt = s.dtMs;
    if (s.dead) {
      // Drifting debris: a few chips that circle slowly out from the hull (still with Reduce motion).
      const r0 = Math.max(6, Math.ceil(Math.max(this.meta.size[0], this.meta.size[1]) / 2) - 2);
      const tones = [hexToInt(d.smoke[1]), hexToInt(d.smoke[0]), hexToInt(e.brake.panel)];
      for (let k = 0; k < 5; k++) {
        const t = s.reducedMotion ? 0 : s.nowMs / 1000;
        const a = (hash3(k, e.seed) % 360) * (Math.PI / 180) + t * (0.15 + k * 0.04) * (k % 2 ? 1 : -1);
        const r = r0 * (0.8 + 0.25 * Math.sin(t * 0.5 + k)) + k;
        g.fillStyle(tones[k % 3]!, 1).fillRect(Math.round(s.x + Math.cos(a) * r), Math.round(s.y + Math.sin(a) * r), k % 3 === 0 ? 2 : 1, 1);
      }
      return;
    }
    if (stage === 0) return;
    const emission = s.reducedMotion ? SHIP_FX.reducedEmission : 1;
    // Smoke from the leaks on the damaged side: stage 1 steady grey wisps (M6-COMBAT-01b: stronger, they read at phone
    // scale), stage 2 thicker and faster with vented gas. Reduce motion halves the emission (`emission`).
    this.smokeClock += dt * emission;
    const every = stage === 2 ? SHIP_FX.smokeTwoMs : SHIP_FX.smokeOneMs;
    while (this.smokeClock >= every) {
      this.smokeClock -= every;
      const leak = d.leaks[hash3(Math.floor(s.nowMs / every), e.seed) % Math.max(1, d.leaks.length)];
      if (!leak) break;
      const at = this.world(leak[0], leak[1], s);
      const dir = rotateAnchor(leak[2], leak[3], s.heading);
      const gas = stage === 2 && hash3(Math.floor(s.nowMs), e.seed, 4) % 3 === 0;
      this.layer.emit({
        x: at.x,
        y: at.y,
        vx: s.vx * 0.6 + dir.x * (gas ? 36 : 14),
        vy: s.vy * 0.6 + dir.y * (gas ? 36 : 14),
        age: 0,
        life: gas ? 0.35 : stage === 2 ? 0.95 : 0.8,
        size: gas ? 1 : 2,
        // A pale steel puff first (steel 3: a wisp reads against dark space), then the profile's two smoke tones.
        colours: gas ? [hexToInt(d.gas), hexToInt(d.smoke[1])] : [SMOKE_PALE, hexToInt(d.smoke[1]), hexToInt(d.smoke[0])],
        grow: !gas,
      });
    }
    // Stage 2: embers glow and spit sparks now and then.
    if (stage === 2) {
      for (const [k, em] of d.embers.entries()) {
        const at = this.world(em[0], em[1], s);
        if (hash3(Math.floor(s.nowMs / 110), e.seed, k) % 3 !== 0) g.fillStyle(k % 2 ? 0xef8269 : 0xffd27a, 1).fillRect(at.x, at.y, 1, 1);
      }
      this.sparkClock += dt * emission;
      const gap = 260 + (hash3(Math.floor(s.nowMs / 260), e.seed) % 340);
      if (this.sparkClock >= gap && d.embers.length > 0) {
        this.sparkClock = 0;
        const em = d.embers[hash3(Math.floor(s.nowMs), e.seed, 2) % d.embers.length]!;
        const at = this.world(em[0], em[1], s);
        const n = s.reducedMotion ? 1 : 3;
        for (let k = 0; k < n; k++) {
          const a = (hash3(k, Math.floor(s.nowMs), e.seed) % 360) * (Math.PI / 180);
          const v = 30 + (hash3(k, e.seed, 9) % 40);
          this.layer.emit({ x: at.x, y: at.y, vx: s.vx * 0.7 + Math.cos(a) * v, vy: s.vy * 0.7 + Math.sin(a) * v, age: 0, life: 0.2 + k * 0.05, size: 1, colours: SPARK, grow: false });
        }
      }
    }
  }
}
