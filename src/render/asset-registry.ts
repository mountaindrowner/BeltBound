import type { SkyBodySpec, SkyDrift } from './sky-body.ts';

/**
 * Shape of public/assets/registry.json, emitted by `npm run art:compile`.
 * The runtime only reads this compiled registry; it never reads art recipes.
 */
export interface RegistryAnchor {
  readonly id: string;
  readonly type: string;
  /** Logical pixels relative to the sprite pivot (x right, y down, ship facing north). */
  readonly x: number;
  readonly y: number;
  readonly layer: number;
}

/** Engine looks (M6-SHIP-FX-01, art/recipes/engines.json + a hull's `engine` block); presentation only. */
export type PlumeShape = 'cone' | 'furnace' | 'sooty' | 'needle' | 'seam' | 'diamonds' | 'beads' | 'blocks' | 'bubbles' | 'motes' | 'rings' | 'ribbon' | 'fork' | 'wisp' | 'prism';
export type FlickerPattern = 'steady' | 'flutter' | 'sputter' | 'pulse' | 'shimmer';
export type BoostKind = 'ring' | 'diamond' | 'sparkle' | 'bubbles' | 'flash' | 'square';
export type BrakeKind = 'retro' | 'vents' | 'gills' | 'flaps' | 'field';

/** A brake port: a pixel edge relative to the pivot and the way it blows (ship space, north = -y). */
export interface RegistryPort {
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
}

export interface RegistryEngine {
  /** The style it came from (engines.json), for review. */
  readonly style: string;
  readonly shape: PlumeShape;
  /** Five palette colours: fringe or smoke first, hottest last (#RRGGBB). */
  readonly colours: readonly [string, string, string, string, string];
  /** Nozzle aperture in pixels (even). */
  readonly width: number;
  /** Plume length at full throttle in pixels (a nozzle's scale multiplies it). */
  readonly length: number;
  /** One per exhaust anchor: pivot-relative pixel edge and its length scale. */
  readonly nozzles: readonly { readonly x: number; readonly y: number; readonly scale: number }[];
  readonly flicker: FlickerPattern;
  readonly flickerMs: number;
  /** Rows of glow at the nozzle while idle (0: dark). */
  readonly idleGlow: 0 | 1 | 2;
  /** From the hull id: phase and pattern variation. */
  readonly seed: number;
  readonly boost: BoostKind;
  readonly brake: { readonly kind: BrakeKind; readonly ports: readonly RegistryPort[]; readonly panel: string };
}

/**
 * Damage looks for one ship sprite (M6-SHIP-FX-01). Pixel lists are packed as text (`x,y,stage,c;...` and
 * `x,y,c;...`, raster coordinates, `c` an index into `colours`) so the registry stays small; points are pivot-relative.
 */
export interface RegistryDamage {
  /** Palette colours the pixel lists index. */
  readonly colours: readonly string[];
  /** Scorched pixels: stage 1 shows below 60% hull, stage 2 below 30% (applied after stage 1). */
  readonly scorch: string;
  /** Lit glass and lamps (their unlit colour): they flicker when hurt and go out when the ship is dead. */
  readonly lights: string;
  /** Pivot-relative hot points that throw sparks at stage 2. */
  readonly embers: readonly (readonly [number, number])[];
  /** Pivot-relative leak points on the damaged side, with an outward direction [x, y, dx, dy]. */
  readonly leaks: readonly (readonly [number, number, number, number])[];
  /** Vented gas and smoke tones. */
  readonly gas: string;
  readonly smoke: readonly [string, string];
}

export interface RegistrySprite {
  readonly size: readonly [number, number];
  /** Pixel-edge pivot inside the frame. */
  readonly pivot: readonly [number, number];
  readonly anchors: readonly RegistryAnchor[];
  readonly collisionRadius?: number;
  /** Hulls and ship composites only. */
  readonly hull?: string;
  readonly exhaustFx?: string;
  /** Hulls and ship composites: engine and damage looks (M6-SHIP-FX-01). */
  readonly engine?: RegistryEngine;
  readonly damage?: RegistryDamage;
  readonly manufacturer?: string;
  readonly species?: string;
  readonly description?: string;
  /** Set when the pixels are a cleaned PixelLab candidate (bespoke creatures; see art/provenance/<id>.md) rather than a recipe. */
  readonly source?: 'pixellab';
  /** Stations and buildings: lamp points relative to the pivot (emission anchors, then glowing pixels), lighting nearby sprites. */
  readonly lamps?: readonly (readonly [number, number])[];
  readonly approval: 'candidate' | 'approved';
  readonly hash: string;
}

export interface RegistryBackgroundLayer {
  readonly id: string;
  readonly file: string;
  readonly kind: 'tile' | 'landmark';
  readonly size: readonly [number, number];
  readonly parallax: number;
  /** Landmarks only: position as a fraction of the view. */
  readonly screenAnchor?: readonly [number, number];
  /** Image origin placed at the screen anchor (default the middle); sky bodies use their centre, which a crop moves. */
  readonly origin?: readonly [number, number];
  /** Living sky body: the model the renderer animates; the PNG is its frame at t = 0. */
  readonly sky?: SkyBodySpec;
  /** Slow drift of the whole layer (moons on their orbits). */
  readonly drift?: SkyDrift;
  readonly hash: string;
}

export interface RegistryBackground {
  readonly id: string;
  readonly approval: 'candidate' | 'approved';
  /** The sector's star: screen direction toward it (degrees, y down) and its strength on the sprites (M6-ART-LIGHT-01). */
  readonly light: { readonly azimuth: number; readonly strength: number };
  readonly backdropColour: string;
  readonly layers: readonly RegistryBackgroundLayer[];
}

/**
 * A bespoke image compiled from a cleaned candidate (art/pixellab/clean) rather than a recipe:
 * dialogue portraits (96x112, hard alpha) and story scenes (480x270, opaque). `file` is relative
 * to the runtime asset directory.
 */
export interface RegistryImage {
  readonly file: string;
  readonly width: number;
  readonly height: number;
  /** Where the pixels came from, for the credits: "pixellab" is PixelLab-assisted (see art/provenance/<id>.md). */
  readonly source: 'pixellab';
  readonly approval: 'candidate' | 'approved';
  readonly hash: string;
}

export interface AssetRegistry {
  readonly registryVersion: 1;
  readonly palette: string;
  /** `light` and `ramps`: the sprite-light data laid out like the atlas and the palette ramp table (M6-ART-LIGHT-01, tools/art/lib/sprite-light.ts). */
  readonly atlas: { readonly image: string; readonly data: string; readonly size: readonly [number, number]; readonly hash: string; readonly light: string; readonly ramps: string };
  readonly sprites: Readonly<Record<string, RegistrySprite>>;
  readonly backgrounds: Readonly<Record<string, RegistryBackground>>;
  /** Dialogue portraits by id: `portrait.<species>.<name>.<expression>`. */
  readonly portraits: Readonly<Record<string, RegistryImage>>;
  /** Story and title scene images by id (e.g. `scene.intro.01-reach`; `<id>.fg` is a foreground layer). */
  readonly scenes: Readonly<Record<string, RegistryImage>>;
}
