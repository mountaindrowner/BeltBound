import Phaser from 'phaser';
import { FixedStepAccumulator } from '../domain/clock.ts';
import type { FlightInput } from '../domain/flight.ts';
import type { Simulation } from '../domain/simulation.ts';
import type { AssetRegistry, RegistryBackground } from './asset-registry.ts';
import { lerp, lerpAngle, quantizeHeading, rotateAnchor } from './pixel-math.ts';

const SHIP_ID = 'ship.kestrel.standard';
const BACKGROUND_ID = 'background.anchor.amber-belt';
const EXHAUST_FRAMES = ['fx.exhaust.small-0', 'fx.exhaust.small-1', 'fx.exhaust.small-2'] as const;

export interface FlightSceneDeps {
  readonly simulation: Simulation;
  readonly registry: AssetRegistry;
  readonly readInput: () => FlightInput;
  readonly isPaused: () => boolean;
  readonly onFrame: (info: { speed: number; tick: number }) => void;
  readonly onReady: () => void;
}

interface ParallaxLayer {
  readonly parallax: number;
  readonly tile?: Phaser.GameObjects.TileSprite;
  readonly landmark?: Phaser.GameObjects.Image;
  readonly screenAnchor?: readonly [number, number];
}

/**
 * Read-only presentation of the simulation. It steps the fixed clock, then
 * draws an interpolated snapshot; it never changes domain state itself.
 */
export class FlightScene extends Phaser.Scene {
  private readonly deps: FlightSceneDeps;
  private readonly accumulator = new FixedStepAccumulator();
  private layers: ParallaxLayer[] = [];
  private ship!: Phaser.GameObjects.Image;
  private exhausts: { sprite: Phaser.GameObjects.Image; ax: number; ay: number }[] = [];

  constructor(deps: FlightSceneDeps) {
    super('flight');
    this.deps = deps;
  }

  preload(): void {
    const { registry } = this.deps;
    this.load.setPath('assets/');
    this.load.atlas('sprites', registry.atlas.image, registry.atlas.data);
    for (const layer of this.background().layers) this.load.image(layer.id, layer.file);
  }

  private background(): RegistryBackground {
    const bg = this.deps.registry.backgrounds[BACKGROUND_ID];
    if (!bg) throw new Error(`asset registry has no ${BACKGROUND_ID}`);
    return bg;
  }

  create(): void {
    const { registry, simulation } = this.deps;
    const bg = this.background();
    this.cameras.main.setBackgroundColor(bg.backdropColour);
    this.cameras.main.setRoundPixels(true);

    for (const layer of bg.layers) {
      if (layer.kind === 'tile') {
        const tile = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, layer.id).setOrigin(0, 0).setScrollFactor(0);
        this.layers.push({ parallax: layer.parallax, tile });
      } else {
        const landmark = this.add.image(0, 0, layer.id).setScrollFactor(0);
        this.layers.push({ parallax: layer.parallax, landmark, screenAnchor: layer.screenAnchor ?? [0.5, 0.5] });
      }
    }

    const { sector } = simulation.state;
    const border = this.add.graphics();
    border.lineStyle(1, 0x253651, 1);
    border.strokeRect(-sector.halfWidth, -sector.halfHeight, sector.halfWidth * 2, sector.halfHeight * 2);

    for (const a of sector.asteroids) {
      this.add.image(a.x, a.y, 'sprites', `asteroid.belt-rock.${a.kind}`);
    }

    const shipMeta = registry.sprites[SHIP_ID];
    if (!shipMeta) throw new Error(`asset registry has no ${SHIP_ID}`);
    for (const anchor of shipMeta.anchors.filter((a) => a.type === 'exhaust')) {
      const sprite = this.add.image(0, 0, 'sprites', EXHAUST_FRAMES[0]).setOrigin(0.5, 0).setVisible(false);
      this.exhausts.push({ sprite, ax: anchor.x, ay: anchor.y });
    }
    this.ship = this.add
      .image(0, 0, 'sprites', SHIP_ID)
      .setOrigin(shipMeta.pivot[0] / shipMeta.size[0], shipMeta.pivot[1] / shipMeta.size[1]);

    this.scale.on(Phaser.Scale.Events.RESIZE, () => this.layoutLayers());
    this.layoutLayers();
    this.deps.onReady();
  }

  private layoutLayers(): void {
    for (const layer of this.layers) layer.tile?.setSize(this.scale.width, this.scale.height);
  }

  override update(_time: number, delta: number): void {
    const { simulation } = this.deps;
    let alpha = 1;
    if (this.deps.isPaused()) {
      this.accumulator.reset();
    } else {
      const frame = this.accumulator.advance(delta);
      for (let i = 0; i < frame.steps; i++) simulation.step(this.deps.readInput());
      alpha = frame.alpha;
    }

    const prev = simulation.previous;
    const { ship, clock } = simulation.state;
    const x = lerp(prev.x, ship.x, alpha);
    const y = lerp(prev.y, ship.y, alpha);
    const heading = quantizeHeading(lerpAngle(prev.heading, ship.heading, alpha));

    // Round only at the rendering boundary; simulation stays continuous.
    const sx = Math.round(x);
    const sy = Math.round(y);
    this.ship.setPosition(sx, sy).setRotation(heading);

    const frameIndex = ship.throttle <= 0.02 ? -1 : Math.min(2, Math.floor(ship.throttle * 2.2 + (clock.tick % 4 < 2 ? 0.45 : 0)));
    for (const e of this.exhausts) {
      if (frameIndex < 0) {
        e.sprite.setVisible(false);
        continue;
      }
      const off = rotateAnchor(e.ax, e.ay, heading);
      e.sprite.setVisible(true).setFrame(EXHAUST_FRAMES[frameIndex]!).setPosition(sx + Math.round(off.x), sy + Math.round(off.y)).setRotation(heading);
    }

    const cam = this.cameras.main;
    cam.setScroll(sx - Math.floor(cam.width / 2), sy - Math.floor(cam.height / 2));
    for (const layer of this.layers) {
      const px = Math.round(sx * layer.parallax);
      const py = Math.round(sy * layer.parallax);
      if (layer.tile) layer.tile.setTilePosition(px, py);
      else if (layer.landmark && layer.screenAnchor) {
        layer.landmark.setPosition(Math.round(cam.width * layer.screenAnchor[0]) - px, Math.round(cam.height * layer.screenAnchor[1]) - py);
      }
    }

    this.deps.onFrame({ speed: Math.hypot(ship.vx, ship.vy), tick: clock.tick });
  }
}
