import type { RegistryMagic } from './ship-magic.ts';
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

/** A running lamp's blink (M6-SHIP-ANIM-01). */
export type LampBlink = 'none' | 'steady' | 'beacon' | 'double' | 'pulse' | 'breathe';

/**
 * One pre-rendered pose of a ship sprite (M6-SHIP-ANIM-01): a frame of the `poses` atlas, its own size and pivot,
 * and the parts it moved as pivot-relative rectangles [x, y, w, h, dx, dy] (edges inclusive), so nozzles, ports,
 * scorch and mounted guns inside a moved part move with it.
 */
export interface RegistryPose {
  readonly frame: string;
  readonly size: readonly [number, number];
  readonly pivot: readonly [number, number];
  readonly shifts: readonly (readonly [number, number, number, number, number, number])[];
}

/**
 * How a ship sprite animates (M6-SHIP-ANIM-01, art/recipes/ship-anim.json and a hull's `anim` block). Channels list
 * pose names in order of travel; 'rest' is the sprite's own atlas frame. Presentation only.
 */
export interface RegistryAnim {
  /** The maker family whose generic set it uses, and whether the hull has bespoke parts. */
  readonly family: string;
  readonly bespoke: boolean;
  readonly poses: Readonly<Record<string, RegistryPose>>;
  readonly thrust: readonly string[];
  readonly brake: readonly string[];
  readonly dock: readonly string[];
  readonly hit: string | null;
  readonly loose: string | null;
  readonly idle: { readonly poses: readonly string[]; readonly stepMs: number } | null;
  readonly lamp: { readonly colour: string; readonly blink: LampBlink; readonly periodMs: number; readonly points: readonly (readonly [number, number])[] };
  /** Whole pixels a hull hit knocks the ship back. */
  readonly recoil: number;
}

/**
 * One response of a ship life part, in whole pixels at full strength (M7-SHIP-LIFE): [dx, dy, lean, sweep, flare].
 * dx, dy move the part (ship space: x right, y toward the stern); lean shifts its rows sideways by up to that many
 * pixels, the farthest row from its pivot the most (a tilt drawn as a pixel shear); sweep shifts its columns
 * fore and aft the same way (a wing tip sweeping back); flare spreads its two halves apart about the pivot (a bell
 * opening). Presentation only.
 */
export type LifeMove = readonly [number, number, number, number, number];

/** A part layer of a living sprite (M7-SHIP-LIFE): its `life` atlas frame, where it sits and how it answers the ship's motion. */
export interface RegistryLifePart {
  readonly id: string;
  /** Frame in the `life` atlas (and its light data at the same place in `life-light`). */
  readonly frame: string;
  /** The frame's box in the sprite's own pixels. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Draw order: lower first; the core is 0. */
  readonly z: number;
  /** The hinge it leans, sweeps and flares about (pixel edges, sprite pixels) and its farthest pixel from there [x, y]. */
  readonly pivot: readonly [number, number];
  readonly reach: readonly [number, number];
  /** The most it may be moved, any way, in whole pixels (1 to 3). */
  readonly max: number;
  /** How late it hears the motion, real ms. */
  readonly lagMs: number;
  /** 'stretch': the part is drawn along its move too, so it stretches from where it sat instead of coming away. */
  readonly gap: 'none' | 'stretch';
  /** Held moves at full strength (null: none): forward thrust, braking or slowing, a right turn, a rightward slide, badly damaged. */
  readonly surge: LifeMove | null;
  readonly brake: LifeMove | null;
  readonly turn: LifeMove | null;
  readonly strafe: LifeMove | null;
  readonly damage: LifeMove | null;
  /**
   * Ship life v2 held moves (M7-SHIP-LIFE-V2, docs/design/ship-life/motion-vocabulary.md): thrust vectoring (a right
   * turn under thrust), heat (the bar full), cargo (the hold full), the Arcshell refilling.
   */
  readonly vector: LifeMove | null;
  readonly heat: LifeMove | null;
  readonly cargo: LifeMove | null;
  readonly ward: LifeMove | null;
  /**
   * M7-SHIP-LIFE-03 held moves, only on parts that make them (absent otherwise): a hostile locked as the target, and a
   * boarding link running from this ship. Both facts the scene already has (`state.target`, `state.boarding`).
   */
  readonly lock?: LifeMove | null;
  readonly board?: LifeMove | null;
  /**
   * M7-ROSTER-02-BELL, only on parts that make it (absent otherwise): a Quor bell struck nearby (the domain's
   * `BellStruck`), answered once as a shiver drawn directly, on and off in exact steps (src/render/ship-life.ts).
   */
  readonly bell?: LifeMove | null;
  /**
   * M7-ROSTER-02: a near miss passing on this part's side of the ship (the side its hinge is on): held at full strength
   * for a moment, then eased off (the Murmur's horn on that side flicks flat). Only on parts that make it.
   */
  readonly flinch?: LifeMove | null;
  /**
   * M7-ROSTER-02-VOW held move, only on parts that make it (absent otherwise): points at the threat, at full strength
   * when it is 45 degrees or more to the right of the nose (the hostile locked as the target, else the nearest attacker).
   */
  readonly aim?: LifeMove | null;
  /** Kicks (spring impulses) at full strength: a boost, a shot, and pixels knocked along a hull hit. */
  readonly boost: LifeMove | null;
  readonly recoil: LifeMove | null;
  readonly hit: number;
  /** v2 reflexes: a missile launch kick, a spell cast (rise, pulse, settle), a dodge snap to the right, pixels of a rock shudder. */
  readonly launch: LifeMove | null;
  readonly cast: LifeMove | null;
  readonly dodge: LifeMove | null;
  readonly bump: number;
  /** The idle breath: a move held for the top part of a slow wave. */
  readonly idle: { readonly move: LifeMove; readonly periodMs: number; readonly phase: number } | null;
  /** Held poses per mode, in `LIFE_MODES` order (null: the part holds its place in that mode). */
  readonly modes: readonly (RegistryLifeModePose | null)[];
  /** A flare opens only this many of the part's last rows (its mouth); 0: the whole part. */
  readonly flareRows: number;
}

/** Ship life v2 modes, highest priority first (M7-SHIP-LIFE-V2): a held pose entered with an eased move and a settle. */
export const LIFE_MODES = ['warp', 'dock', 'mining', 'scan', 'combat', 'cruise', 'park'] as const;
export type LifeModeName = (typeof LIFE_MODES)[number];

/** A part's pose in one mode, and an optional pulse held for the top of a wave while the mode is in (a dish turning, a breath). */
export interface RegistryLifeModePose {
  readonly move: LifeMove;
  /**
   * `phase` (0..1, M7-ROSTER-02-BELL) starts this part's wave that far into the period, and `duty` (0..1) holds the pulse
   * on for that share of each period as a step instead of the top of a sine: parts with phases a step apart take turns,
   * one at a time (the Bell's ring stepping round). Both absent: the top of a sine, from the part's lag (unchanged).
   */
  readonly pulse: { readonly move: LifeMove; readonly periodMs: number; readonly phase?: number; readonly duty?: number } | null;
}

/** A thruster vent on a part (M7-SHIP-LIFE-V2): sprite pixel it sits on, the way its puff blows (ship space) and its size (1 to 3 px). */
export interface RegistryLifeVent {
  readonly part: string;
  readonly x: number;
  readonly y: number;
  readonly dir: 'left' | 'right' | 'fore' | 'aft';
  readonly size: number;
}

/** How a living sprite's parts move (M7-SHIP-LIFE): the maker's feel, the padding its moves need, and its parts in draw order. */
export interface RegistryLife {
  readonly feel: {
    /** The parts' spring: natural frequency (Hz) and damping ratio (under 1 overshoots). */
    readonly hz: number;
    readonly damping: number;
    /** Steps of 1/60 s between redraws of a part's pixel (1 on ones, 2 on twos, 4 on fours). */
    readonly hold: number;
    /** How far past the next pixel a part must be pulled before it gives (0: at half a pixel). */
    readonly stick: number;
    /** Turn rate (rad/s) and acceleration (units/s²) that count as full strength. */
    readonly turnFull: number;
    readonly accelFull: number;
    /** v2 modes: how long a mode change takes (real ms) and how far past its mark it swings before it settles (px). */
    readonly modeMs: number;
    readonly settle: number;
  };
  /** Pixels round the sprite a composed frame needs for the largest move. */
  readonly pad: number;
  readonly parts: readonly RegistryLifePart[];
  /** Thruster vents for the puffs (v2), in draw order of nothing (they are effects). */
  readonly vents: readonly RegistryLifeVent[];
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
  /** Hulls and ship composites: part animation (M6-SHIP-ANIM-01). */
  readonly anim?: RegistryAnim;
  /** Hulls and ship composites with a part manifest (art/recipes/ship-life): the hull drawn as moving part layers (M7-SHIP-LIFE). */
  readonly life?: RegistryLife;
  /** Hulls and ship composites: the hull's signature magic piece (Magitech R2b, src/render/ship-magic.ts), drawn at render time. */
  readonly magic?: RegistryMagic;
  readonly manufacturer?: string;
  readonly species?: string;
  readonly description?: string;
  /** Set when the pixels are a cleaned PixelLab candidate (bespoke creatures; see art/provenance/<id>.md) rather than a recipe. */
  readonly source?: 'pixellab';
  /** Stations and buildings: lamp points relative to the pivot (emission anchors, then glowing pixels), lighting nearby sprites. */
  readonly lamps?: readonly (readonly [number, number])[];
  /**
   * Frame-by-frame clips of a bespoke creature (M6-ART-EXP, art/pixellab/anim/<sprite>.<clip>.png): each clip's
   * atlas frames in order, all the sprite's size and pivot. `idle` loops; `attack` loops while it attacks. Presentation only.
   */
  readonly clips?: Readonly<Record<string, readonly string[]>>;
  /** The atlas page its frame is on (M7-STATION-05; `atlas.pages[atlasPage - 1]`); unset: page 0, `atlas.image`. */
  readonly atlasPage?: number;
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
 * to the runtime asset directory. Among the scenes, `<scene>.cut.<name>` and `<scene>.tint.<name>` are a montage
 * painting's motion layers (M7-INTRO-MONTAGE-2, src/render/painted-motion.ts): smaller, cut from the painting.
 */
export interface RegistryImage {
  readonly file: string;
  readonly width: number;
  readonly height: number;
  /**
   * Where the pixels came from, for the credits: "pixellab" is PixelLab-assisted, "script" is drawn by a tracked
   * deterministic script in tools/art (see art/provenance/<id>.md).
   */
  readonly source: 'pixellab' | 'script';
  readonly approval: 'candidate' | 'approved';
  readonly hash: string;
}

export interface AssetRegistry {
  readonly registryVersion: 1;
  readonly palette: string;
  /** `light` and `ramps`: the sprite-light data laid out like the atlas and the palette ramp table (M6-ART-LIGHT-01, tools/art/lib/sprite-light.ts). */
  readonly atlas: {
    readonly image: string;
    readonly data: string;
    readonly size: readonly [number, number];
    readonly hash: string;
    readonly light: string;
    readonly ramps: string;
    /**
     * Experiment (M6-ART-EXP): light data like `light`, except that sprites with a PixelLab normal map
     * (art/pixellab/normal/<sprite>.png) take their tilt from it. Used only behind the `?normals=1` flag.
     */
    readonly lightNormal?: string;
    /**
     * Later atlas pages (M7-STATION-05): the first page was nearly full, so newer large sprites (the later ports) are
     * packed on these, each with its frame data and its light data laid out alike. The scene joins them into one
     * 'sprites' texture (src/render/atlas-pages.ts); a sprite's `atlasPage` says which page holds it.
     */
    readonly pages?: readonly { readonly image: string; readonly data: string; readonly size: readonly [number, number]; readonly hash: string; readonly light: string; readonly lightNormal?: string }[];
  };
  /** Ship pose frames (M6-SHIP-ANIM-01), a second atlas so the sprite atlas stays as it was; `light` is its sprite-light data, laid out like it. */
  readonly poses?: { readonly image: string; readonly data: string; readonly size: readonly [number, number]; readonly hash: string; readonly light: string };
  /** Ship life part layers (M7-SHIP-LIFE, tools/art/lib/ship-life.ts): one frame per part of each living sprite, and their light data laid out alike. */
  readonly life?: { readonly image: string; readonly data: string; readonly size: readonly [number, number]; readonly hash: string; readonly light: string };
  readonly sprites: Readonly<Record<string, RegistrySprite>>;
  readonly backgrounds: Readonly<Record<string, RegistryBackground>>;
  /** Dialogue portraits by id: `portrait.<species>.<name>.<expression>`. */
  readonly portraits: Readonly<Record<string, RegistryImage>>;
  /** Story and title scene images by id (e.g. `scene.intro.01-reach`; `<id>.fg` is a foreground layer). */
  readonly scenes: Readonly<Record<string, RegistryImage>>;
  /** Item illustrations by id: `item.<name>` (64x64, hard alpha; M6-ART-WORLD). Absent in older registries. */
  readonly items?: Readonly<Record<string, RegistryImage>>;
  /** The peoples' field-guide plates by id: `plate.<name>` (128x128, hard alpha; M6-ART-WORLD). */
  readonly plates?: Readonly<Record<string, RegistryImage>>;
  /** Glyph fonts by id: `font.<name>` (TrueType; M6-ART-WORLD). */
  readonly fonts?: Readonly<Record<string, RegistryFont>>;
}

/** A bundled glyph font (M6-ART-WORLD): a PixelLab-assisted TrueType file served offline from the asset directory. */
export interface RegistryFont {
  readonly file: string;
  readonly bytes: number;
  readonly source: 'pixellab';
  readonly approval: 'candidate' | 'approved';
  readonly hash: string;
}
