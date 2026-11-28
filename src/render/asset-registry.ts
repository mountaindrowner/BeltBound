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

export interface RegistrySprite {
  readonly size: readonly [number, number];
  /** Pixel-edge pivot inside the frame. */
  readonly pivot: readonly [number, number];
  readonly anchors: readonly RegistryAnchor[];
  readonly collisionRadius?: number;
  /** Hulls and ship composites only. */
  readonly hull?: string;
  readonly exhaustFx?: string;
  readonly manufacturer?: string;
  readonly species?: string;
  readonly description?: string;
  /** Set when the pixels are a cleaned PixelLab candidate (bespoke creatures; see art/provenance/<id>.md) rather than a recipe. */
  readonly source?: 'pixellab';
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
  readonly atlas: { readonly image: string; readonly data: string; readonly size: readonly [number, number]; readonly hash: string };
  readonly sprites: Readonly<Record<string, RegistrySprite>>;
  readonly backgrounds: Readonly<Record<string, RegistryBackground>>;
  /** Dialogue portraits by id: `portrait.<species>.<name>.<expression>`. */
  readonly portraits: Readonly<Record<string, RegistryImage>>;
  /** Story and title scene images by id (e.g. `scene.intro.01-reach`; `<id>.fg` is a foreground layer). */
  readonly scenes: Readonly<Record<string, RegistryImage>>;
}
