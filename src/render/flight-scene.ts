import Phaser from 'phaser';
import { joinAtlasPages, loadAtlasPages, pageLights } from './atlas-pages.ts';
import type { FlightView as GameController } from '../application/game.ts';
import { alliesHere, bandShapes, creatureFrame, escortsHere, limbTurn, nacreMarks, scenarioMarkers, selectTarget } from '../application/selectors.ts';
import { sporesBurning } from '../domain/fauna.ts';
import { guardingLimb } from '../domain/parts.ts';
import { missionMarkers } from '../application/navigation.ts';
import { landmarkShown, visibleContacts } from '../domain/world.ts';
import { FixedStepAccumulator } from '../domain/clock.ts';
import { machineStatus, powerReport, wantsPower } from '../domain/colony.ts';
import { shieldCover, turretShots } from '../domain/defence.ts';
import { LINK_TICKS } from '../domain/boarding.ts';
import { enemyIntent, GUN_STAGGER, gunsLive, hostileLaunchPoint, isDisabled, playerLaunchPoint, wallUp } from '../domain/combat.ts';
import { shotOn } from '../domain/shots.ts';
import { hostileShotLook, SHOT_EASE_TICKS, shotFrame, shotFrames, shotHead, shotPixels, type ShotLook } from './projectiles.ts';
import { firesOn } from '../domain/damage.ts';
import { isOverheated, phaseActive } from '../domain/systems.ts';
import { bossPhase, enemyRhythm, enemyWeapon } from '../domain/encounters.ts';
import { hostileById, hostiles } from '../domain/hostiles.ts';
import { aimPoint, defenceCentre, RUN_LOCK_FULL } from '../domain/scenarios.ts';
import type { MissPass } from '../domain/accuracy.ts';
import { cargoUsed, type AsteroidState, type EnemyState, type GameState } from '../domain/state.ts';
import { kitPlacements, seatedKit, tracerStyle, weaponMounts, type KitPart, type SeatedKit } from './weapon-mounts.ts';
import { HOSTILE_BOLT_EVERY, HOSTILE_CORE, hostileGunAnchor, MAGIC_SHOT_LOOKS, missileDrawPoint, missileLaunchTick, missKey, muzzleOffset, shotScale, SIDE_LOOKS } from './weapon-fx.ts';
import { drawBolt, drawBoltShadow, drawFlash, drawMissile } from './weapon-draw.ts';
import { gunBearings, hardpointOffset, HOSTILE_GUN_BEAT, hostileBears, hostileHardpoint, miningEmitters, relativeBearing, slotHardpoint } from '../domain/arcs.ts';
import { aimSteps, cutterHead, easeWithin, EDGE_TICK_RIM, edgeTickColour, GUN_PARKED_TINT, gunPose, quantizeAim, recoilPixels } from './gun-pose.ts';
import { brackets, firingMarks, lockNotches, notchesShown, snapFor, type Segment } from './lock-reticle.ts';
import { arcsContain, gunArcs } from '../domain/arc-set.ts';
import { autoFireHostile, pilotGuns } from '../domain/aim.ts';
import { reticleView } from '../application/aim-views.ts';
import { selectCradle } from '../application/cradle-views.ts';
import { cradleRigMoves, createCradleRig, CRADLE_RIG, stepCradleRig, type CradleRigPose } from './cradle-rig.ts';
import { STASIS_FIELD, stasisFieldPixels } from './stasis-field.ts';
import { aimLineDots, RETICLE_COLOURS, RETICLE_REACH, reticleRects } from './aim-reticle.ts';
import { feelPool, feelStop, hitKick, hitParts, hitShake, hitShare, NO_FEEL_STOP, playerShare, shipHitSources, type FeelStopMemory, type ShipHitSource } from './hit-feel.ts';
import { HitFeelFx, type FeelCounters, type FeelSink, type HostileDraw } from './hit-feel-fx.ts';
import { addChunks, bigHitOf, chunkAlpha, chunkSize, dodgeStreaks, DODGE_CUE_MS, KILL_MARK_MS, KILL_SHAKE, killDebris, killKick, killMark, shotLineAlpha, stepChunks, type BigHit, type DriftChunk } from './hit-juice.ts';
import { lockedOn } from '../domain/dodge.ts';
import type { ArcDef, EnemyDef, MountKind, StationDef } from '../domain/content-types.ts';
import { berthFor, dockingPhase } from '../domain/docking.ts';
import { sectorOf } from '../domain/commands.ts';
import { edgeDepth } from '../domain/edge.ts';
import { rockLook } from '../domain/rock-looks.ts';
import { heldKind } from '../domain/cradle.ts';
import { pulseSignals } from '../domain/scanner.ts';
import { NO_INPUT, type FlightInput } from '../domain/flight.ts';
import type { GameEvent } from '../domain/state.ts';
import { fittedModuleIds, shipStats, type FittedWeapon } from '../domain/stats.ts';
import { shipHull } from '../domain/extra-spots.ts';
import { blastTicks, cameraKick, hullShove, muzzleBlast } from './muzzle-blast.ts';
import type { AssetRegistry, RegistryBackground, RegistrySprite } from './asset-registry.ts';
import { edgeMarkerPoint, type Rect } from './edge-markers.ts';
import { lerp, lerpAngle, LOGICAL_HEIGHT, quantizeHeading, rotateAnchor } from './pixel-math.ts';
import { advanceSkyClock, driftOffset, SkyBody, SkyScheduler, type SkyClock, type SkyDrift } from './sky-body.ts';
import { BIG_SHIP_VIEW, bigShipZoom, DOCK_VIEW, dockViewTarget, ease, gatheringViewTarget, pushOffset, REST_RIG, SPEED_EFFECTS_ENABLED, stepCamera, type CameraRig } from './flight-camera.ts';
import { applyLook, flierShipMagic, ShipFx, ShipFxLayer, shipMagic } from './ship-fx-layer.ts';
import type { LifeCues } from './ship-life.ts';
import { hostileMagic, MAGIC_VIOLET, OUR_MARKS, PRISM, type MagicKind } from './magic-palette.ts';
import { CONJURE, conjureSeat, conjureSize, drawConjure, drawMotes, drawSigil, sigilPose, stepConjure, type PixelPlot } from './magic-shapes.ts';
import { SHIP_ANIM } from './ship-anim.ts';
import { SHIP_FX } from './ship-fx.ts';
import { SIM_HZ, STEP_SECONDS } from '../domain/clock.ts';
import { dustSpecks } from './motion-dust.ts';
import { DEPTH_BLUR, depthBlur } from './depth-blur.ts';
import { flicker as lightFlicker, lampLights, pickLights, sunVector, type LightQuality, type LocalLight } from './sprite-light.ts';
import { SPRITE_LIGHT_PIPELINE, SpriteLightPipeline, spriteLightSupported } from './sprite-light-pipeline.ts';
import { creatureClipFrame } from './creature-clip.ts';
import { awakeRocks, bedsHere, falserockGroup, falserockPlan, latchedMites, mimicOf, MOON_ROCK, unfurlTicks } from '../domain/falserocks.ts';
import { glintTint, gravelLayout, riderSpots, sleeperDrift, stirShake, unfurlFrame } from './falserock-draw.ts';
import { ENCOUNTER_PROPS, LANE_SPEED, trafficAt, trafficPlan, type TrafficPlan, type TrafficSprite } from './station-traffic.ts';
import { STATION_KITS, dockCameraOffset, markHolds, stationCues, type PlayerAtStation } from './station-life.ts';
import { StationRig } from './station-rig.ts';
import { SANCTUM_PORTS } from './ports/ninth.ts';
import { activeFind } from '../domain/random-encounters.ts';
import { ShieldFx, type ShieldBody } from './shield-fx.ts';
import { graphicsSink, SanctumView, drawStatic, type SanctumSink } from './sanctum-fx.ts';
import { isSanctum, stationCharted } from '../domain/sanctum.ts';
import { SPELL_FX, SpellFx, type SeedView } from './spell-fx.ts';
import { sheetPart, shipExtents, sweepAngles, wardEllipse, wardHex, type AlphaMask, type ExtentPart, type WardEllipse, type WardHex } from './ship-extents.ts';
import { magicLook, magicSheet } from './ship-magic.ts';
import { ChordFx, type ChordSink } from './chord-fx.ts';
import { rippleWard, sunseedOf } from '../domain/sigils.ts';
import { bubbleAxes, impactSize, patternFor, rimPoint } from './shield-look.ts';
import { hostileDrive, hostileLifeCues, hostileLifeMemory, type HostileLifeMemory } from './hostile-life.ts';
import { fliesLikeAShip } from '../domain/hostile-flight.ts';
import { cosmeticsLook, ShipDresser } from './livery.ts';
import { MonumentLayer } from './monuments.ts';
import { decalSeat } from './decals.ts';
import { BreakPool, ChipPool, crackable, crackIndex, crackLength, crackOrder, crackStage, drawCrack, rockBreakEvents, rockFrame, rockTones, seamHash, seamLayout, type PixelSink, type RockBreakEvent, type RockFrame, type RockTones, type SeamLayout } from './rock-break.ts';

/** Pixels of sky-body rendering per frame, shared by every living body in the sector (see docs/testing/evidence/performance.md). */
const SKY_BUDGET = 6_000;

/** Atlases whose images take the sprite-light shader (each has light data laid out like it). */
const LIT_ATLASES = new Set(['sprites', 'poses']);
/** Whether an image draws lit: an atlas sprite, or a ship life pose composed from one (M7-SHIP-LIFE). */
const litKey = (key: string): boolean => LIT_ATLASES.has(key) || (key.startsWith('life.') && !key.endsWith('.light'));

/** Ship life v2 (M7-SHIP-LIFE-V2): no events yet this frame. */
const NO_LIFE_EVENTS: { strafe: number; fold: boolean; cast: boolean; launch: boolean; dodge: number; heatRecovered: boolean; bumpFrom: number | null; bumpPower: number; flinchFrom: number | null; bell: boolean } = { strafe: 0, fold: false, cast: false, launch: false, dodge: 0, heatRecovered: false, bumpFrom: null, bumpPower: 0, flinchFrom: null, bell: false };
/** Weapons stay hot this long after you fire (ticks, 30 Hz); a hostile on the attack this near engages you; a scan pulse holds the scan pose this long (s). */
const LIFE_COMBAT_TICKS = 4 * 30;
const LIFE_ENGAGED_WITHIN = 700;
const LIFE_SCAN_S = 2;
/** The Arcshell reads as refilling for this long after it last rose; a rock bump this fast (units/s) is a full shudder; near-miss flinches at most this often. */
const LIFE_CHARGE_HOLD_MS = 400;
const LIFE_BUMP_FULL = 60;
const LIFE_FLINCH_GAP_MS = 350;
/** M7-ROSTER-02-BELL: a Quor bell struck this near the ship (units) is answered by the parts that carry a `bell` move. */
const LIFE_BELL_WITHIN = 1500;


/** Hit feedback on your own ship (M6-FEEL-01): a shield impact and hull sparks are shown at most this often (ms). */
const SHIELD_PULSE_GAP_MS = 180;
const HULL_SPARK_GAP_MS = 150;

/** A boss's shield wall stands this far off its sprite (M6-SHIELD-01): its collision ring plus 10, at least 8 px. */
/** Lane traffic far below the play plane (M7-STATION-PILOT depth), in whole steps: a multiply toward the deep navy. */
const DEPTH_TINTS = [0xa7bbc4, 0x70889a, 0x47596b] as const;
const wallMargin = (collisionRadius: number, size: readonly [number, number]): number => Math.max(8, collisionRadius + 10 - Math.ceil(Math.max(size[0], size[1]) / 2));


const TRADER_SPRITE = ENCOUNTER_PROPS.trader;
/** Top speed the engines of a civilian lane ship are read against (Magitech R3): cruising at LANE_SPEED is a steady 60%. */
const TRAFFIC_TOP = LANE_SPEED / 0.6;
/** A hired escort's engines are read against this speed (its offer has none; they keep station on you). */
const ESCORT_TOP = 120;

/**
 * Engine memory for a ship the simulation keeps no throttle for (hostiles, allies, escorts, traffic): its last place
 * and time (ticks, fractional for interpolated traffic), the velocity read from them, and the drive's floor and ceiling.
 */
/** A ship's wards fitted to its real pixels (src/render/ship-extents.ts). */
interface WardFit {
  /** The Arcshell bubble: its centre from the hull's pivot (ship facing north) and half-axes. */
  readonly bubble: WardEllipse;
  /** The ripple ward prism: its centre from the pivot and corner radius. */
  readonly ward: WardHex;
}

/** Atlas frames' opaque pixels, read once per session (the atlas does not change while the game runs). */
const SPRITE_MASKS = new Map<string, AlphaMask | null>();

interface DrivenFx {
  fx: ShipFx;
  x: number;
  y: number;
  tick: number;
  vx: number;
  vy: number;
  share: number;
  low: number;
  high: number;
}
const POD_SPRITE = ENCOUNTER_PROPS.pod;

export interface FlightSceneDeps {
  /** The game as flown (M6-SIM-01: the battle sim's arena while a round runs, else the real game). */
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
  /** Screen effects (M6-UI-CRT-01) on; off draws the minimal shield looks (M6-SHIELD-01) and drops a heavy gun's one-pixel camera kick (M6-COMBAT-05). On when absent. */
  readonly screenEffects?: () => boolean;
  /** The HUD's boxes in view pixels, which edge markers keep out from under (M4-12). */
  readonly hudBoxes: () => readonly Rect[];
  /**
   * Widen the view (M6-FEEL-01): 1 is rest, smaller shows more of the world. main.ts resizes the logical canvas in
   * whole steps and keeps its CSS box (src/render/flight-camera.ts); the scene keeps drawing 1:1 on whole pixels.
   */
  readonly zoomView: (zoom: number) => void;
  /** Experiment (M6-ART-EXP, `?normals=1`): light normal-mapped sprites from their PixelLab normal maps. Off by default. */
  readonly normalMaps?: boolean;
  /**
   * B. Aim stick (M7-COMBAT-STYLES): a finger is dragging the aim stick, so the aim line shows from the ship to the aim
   * point. Absent or false: no line.
   */
  readonly aimLine?: () => boolean;
  /** Damage numbers over hits (M7-COMBAT-OOMPH, a device setting). On when absent. */
  readonly damageNumbers?: () => boolean;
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

/** A worked rock's crack (M7-PHYS-01-ROCKS, src/render/rock-break.ts): made once, when it first cracks. */
interface RockCrack {
  readonly frame: RockFrame;
  readonly layout: SeamLayout;
  readonly order: Int16Array;
  readonly index: Int16Array;
  readonly tones: RockTones;
  readonly hash: number;
  /** Crack pixels showing now. */
  visible: number;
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
  /** Sprite lighting (M6-ART-LIGHT-01): the shader, null where WebGL lacks derivatives; this frame's local lights; station lamps. */
  private lightPipe: SpriteLightPipeline | null = null;
  private frameLights: LocalLight[] = [];
  private lamps: { light: LocalLight; phase: number }[] = [];
  /** Sigil sanctums in this sector (M7-SANCTUM-01, src/render/sanctum-fx.ts). */
  private sanctums: SanctumView[] = [];
  /** Lighting quality (render memory; kept across sectors): full, star only, or off (sprites drawn as authored). */
  private lightQuality: LightQuality = 'full';
  private skyScheduler = new SkyScheduler([]);
  /** Sky time in seconds since the sector was entered; it stops while paused and with Reduce motion. */
  private skyClock: SkyClock | null = null;
  private ship!: Phaser.GameObjects.Image;
  private shipSpriteId = '';
  private shipMeta!: RegistrySprite;
  /** Engine and damage looks (M6-SHIP-FX-01, src/render/ship-fx-layer.ts): the player's ship and each hostile's. */
  private fx!: ShipFxLayer;
  private playerFx: ShipFx | null = null;
  /** M8-ENDGAME A1: the flown ship's livery and decal (src/render/livery.ts) and the home monuments (src/render/monuments.ts). */
  private dresser!: ShipDresser;
  private monuments!: MonumentLayer;
  private readonly hostileFx = new Map<string, DrivenFx>();
  /**
   * M7-SHIP-LIFE-POLISH: each hostile's ship life memory (its shield last frame, the refill hold), the hostiles that
   * launched a missile since their last frame, and the tick each last drew a bolt leaving its gun (its recoil, once).
   */
  private readonly hostileLife = new Map<string, HostileLifeMemory>();
  private readonly hostileLaunched = new Set<string>();
  private readonly hostileBoltTick = new Map<string, number>();
  /** QA (M7-SHIP-LIFE-POLISH): per hostile, the recoils and launches its parts took and whether it is refilling now. */
  private readonly hostileLifeQa = new Map<string, { recoils: number; launches: number; charging: boolean }>();
  /** Magitech R3: our violet fire on convoy freighters and hired escorts, and on civilian lane traffic (no glint). */
  private readonly allyFx = new Map<string, DrivenFx>();
  private readonly escortFx = new Map<string, DrivenFx>();
  private trafficFx: (DrivenFx | null)[] = [];
  /** The pilot's last input as fed to the simulation (the brake drives the brake ports). */
  private lastInput: FlightInput = NO_INPUT;
  /**
   * The Worldbreaker's cradle (M7-SHIP-SCALE-CAPITAL, src/render/cradle-rig.ts): its jaws and lock pins (moved parts
   * of its ship life), the held rock drawn as its own sprite under the hull, a rock leaving the jaws this frame, and
   * one let go or handed over drifting off. Render-only, from selectCradle and the rock events.
   */
  private readonly cradleRig = createCradleRig();
  private cradleLet = false;
  private heldRock: Phaser.GameObjects.Image | null = null;
  private driftRock: { x: number; y: number; vx: number; vy: number; ms: number } | null = null;
  /** Real time for engine flicker; it stops while paused. */
  private fxClock = 0;
  /** How far between the last two ticks this frame is drawn (0..1): where shots in flight are drawn (M7-COMBAT-PROJECTILES). */
  private shotAlpha = 1;
  /**
   * Snap-on module kits on the player's hull (M4-13), rebuilt when the fit changes. A gun's kit knows its slot and
   * mount: on a tracking mount (side, turret) it swivels toward the target (`angle`, relative to the hull, eased);
   * a turret sits on a ring that turns with the hull (M6-COMBAT-01). M6-HARDPOINTS-04: an edge mount's kit is a base
   * docked on the hull (turning with it, like a ring) and a barrel hinged on the base's hull-side corner (the slot's
   * `at`), which is what aims; `base` is the ring or the docked base, `sprite` the part that aims.
   */
  /**
   * The fitted modules' kits. A gun's kit aims (M6-COMBAT-03): `angle` eased toward its pose, `drawn` the whole-step angle
   * it is drawn at (relative to the hull), `parkedAt` when it last parked at its arc's edge (real ms; null while it bears).
   */
  private kits: { sprite: Phaser.GameObjects.Image; ax: number; ay: number; slot: string; mount: MountKind | null; tracks: boolean; angle: number; drawn: number; parkedAt: number | null; barrel: number; lateral: number; base: Phaser.GameObjects.Image | null; aims: boolean; seated: SeatedKit }[] = [];
  private kitKey = '';
  /**
   * Ward fits by ship (src/render/ship-extents.ts; owner 2026-12-08: the ward covers the whole ship, about 10% bigger):
   * the extents' centre from the pivot, the Arcshell bubble's half-axes and the ripple ward's radius, worked out once per
   * sprite and fit from the atlas pixels. null: the pixels could not be read (the old box fit is used).
   */
  private readonly wardFits = new Map<string, WardFit | null>();
  /** The tick of the last cannon round the player's moving parts took as recoil (M7-SHIP-LIFE). */
  private lifeShotTick = -1;
  /** Ship life v2 (M7-SHIP-LIFE-V2): this frame's events for the player's parts, handed over once, and what they are read against. */
  private lifeEvents = { ...NO_LIFE_EVENTS };
  private lifeShield = -1;
  private lifeChargeMs = 0;
  private lifeStrafeReady = true;
  private lifeFlinchAt = -1e9;
  /**
   * Conjured shapes (Magitech R1, src/render/magic-shapes.ts): per player gun slot and per hostile, how far the
   * tetrahedron on its muzzle has grown (0..1), whether it fired this frame and on a shot's beat, and where it was last
   * (a hostile's muzzle offset and barrel angle), so it can shrink out after the burst. Render memory only.
   */
  private readonly conjures = new Map<string, { level: number; firing: boolean; shot: boolean; mount: { x: number; y: number } }>();
  private readonly hostileConjures = new Map<string, { level: number; firing: boolean; shot: boolean; ox: number; oy: number; angle: number; kind: MagicKind }>();
  /** One 1-px pixel into the overlay (magic shapes), made once. */
  private readonly plotOverlay: PixelPlot = (colour, alpha, x, y) => void this.overlay.fillStyle(colour, alpha).fillRect(x, y, 1, 1);
  /** Shield bubbles, impacts, collapse and knitting, and plating glances, for every ship (M6-SHIELD-01; render memory only). */
  private readonly shields = new ShieldFx();
  /** Spells and the Ripple ward (M7-SIGILS-01): pooled; the seeds and the ward view are reused every frame. */
  private readonly spells = new SpellFx();
  private readonly seedPool: { x: number; y: number; fuse: number | null; collapse: number | null; pullRadius: number }[] = Array.from({ length: 6 }, () => ({ x: 0, y: 0, fuse: null, collapse: null, pullRadius: 0 }));
  private readonly seedList: SeedView[] = [];
  private readonly wardView: { x: number; y: number; w: number; h: number; fight: boolean; ringing: boolean; r: number | undefined } = { x: 0, y: 0, w: 0, h: 0, fight: false, ringing: false, r: undefined };
  private wardFit = { hull: '', fitVersion: -1, ward: false };
  private readonly plotBack: PixelPlot = (colour, alpha, x, y) => void this.wardBack.fillStyle(colour, alpha).fillRect(x, y, 1, 1);
  /** Shots that missed (M6-COMBAT-04), by `missKey` of shooter, gun and tick: drawn passing by. Pruned as they fly off. */
  private readonly misses = new Map<string, { pass: MissPass; tick: number }>();
  /** Shots passing under a ship: drawn beneath every hull sprite (M6-COMBAT-04). Cleared each frame. */
  private underShots!: Phaser.GameObjects.Graphics;
  /** The far side of the wards' ripples, far facets and the idle shimmer (Magitech R1b): under the hulls, over the wakes. */
  private wardBack!: Phaser.GameObjects.Graphics;
  private wardBackSink: { fill(colour: number, x: number, y: number, w: number, h: number): void } = { fill: () => undefined };
  /**
   * The Quor chord field (M7-ALIEN-01, src/render/chord-fx.ts): its rings' far halves behind the bell-ships
   * (`chordBack`, under the landmarks) and their near halves, the nodes and the markers over them (`chordFront`).
   */
  private readonly chord = new ChordFx();
  private chordBack!: Phaser.GameObjects.Graphics;
  private chordFront!: Phaser.GameObjects.Graphics;
  private readonly chordBackSink: ChordSink = {
    line: (c, x0, y0, x1, y1) => void this.chordBack.lineStyle(1, c, 1).lineBetween(x0, y0, x1, y1),
    fill: (c, x, y, w, h) => void this.chordBack.fillStyle(c, 1).fillRect(x, y, w, h),
  };
  private readonly chordFrontSink: ChordSink = {
    line: (c, x0, y0, x1, y1) => void this.chordFront.lineStyle(1, c, 1).lineBetween(x0, y0, x1, y1),
    fill: (c, x, y, w, h) => void this.chordFront.fillStyle(c, 1).fillRect(x, y, w, h),
  };
  /** Point defence kills and missile hits: a small pop where it happened. Render-only. */
  private pops: { x: number; y: number; age: number; colour: number; from: { x: number; y: number } | null }[] = [];
  private readonly rocks = new Map<string, Phaser.GameObjects.Image>();
  /** Meteoroids drawn away from home last frame (so a settled one is put back exactly). */
  private readonly looseDrawn = new Set<string>();
  /** Falserocks (M6-FAUNA-MIMIC): sleepers drawn off their place last frame, mite-bed gravel by bed key, mites riding the hull. */
  private readonly sleepersMoved = new Set<string>();
  private readonly gravel = new Map<string, Phaser.GameObjects.Image[]>();
  private riders: Phaser.GameObjects.Image[] = [];
  private readonly contactSprites = new Map<string, Phaser.GameObjects.Image>();
  private overlay!: Phaser.GameObjects.Graphics;
  private fragments: Fragment[] = [];
  private pendingFragments: { x: number; y: number }[] = [];
  /**
   * Rocks that crack and break (M7-PHYS-01-ROCKS): each worked rock's crack, sprite frames decoded once (kept across
   * sectors), the pooled breaks and chips, their own clock (ms, stopped while paused), and counters for QA.
   */
  private rockFx!: Phaser.GameObjects.Graphics;
  private readonly cracks = new Map<string, RockCrack>();
  private readonly rockFrames = new Map<string, RockFrame | null>();
  private readonly breaks = new BreakPool();
  private readonly chips = new ChipPool();
  private rockClock = 0;
  private readonly rockSeen = { steps: 0, breaks: 0, piecesPeak: 0, lastPieces: 0 };
  private readonly rockSink: PixelSink = { fill: (c, x, y, w, h) => void this.rockFx.fillStyle(c, 1).fillRect(x, y, w, h) };
  private frameCount = 0;
  private colonySprites: Phaser.GameObjects.Image[] = [];
  private colonyKey = '';
  private readonly droneSprites = new Map<string, Phaser.GameObjects.Image>();
  /** Every hostile ship (the lead slot and the wing), by enemy id: its sprite, hit flash and last hull seen. */
  private readonly hostileSprites = new Map<string, { sprite: Phaser.GameObjects.Image; def: string; flash: number; lastHull: number; kits: { sprite: Phaser.GameObjects.Image; base: Phaser.GameObjects.Image | null; ax: number; ay: number; gun: boolean; barrel: number; lateral: number; rotation: number }[] }>();
  /** Allied freighters by id, and when each last took fire (frame count) for its shield ring. */
  private readonly allySprites = new Map<string, Phaser.GameObjects.Image>();
  /** Hired escort ships (M4-15b), drawn where the expedition's formation puts them. */
  private readonly escortSprites = new Map<string, Phaser.GameObjects.Image>();
  private readonly allyHitFrame = new Map<string, number>();
  private structureHitFrame = -100;
  private structureSprites = new Map<string, Phaser.GameObjects.Image>();
  private bursts: { x: number; y: number; age: number }[] = [];
  private debris: Debris[] = [];
  private fireballs: { x: number; y: number; age: number }[] = [];
  /**
   * Hit and kill juice (M7-COMBAT-FEEL, src/render/hit-juice.ts), render memory only: the hitstop (frames to hold,
   * armed after the frame that shows the hit), kill chunks drifting, your killing shot's marks, the kill's kick and
   * the clean dodge's streaks. Counters for the QA probe.
   */
  private freezePending = 0;
  private freezeLeft = 0;
  private chunks: DriftChunk[] = [];
  private killMarks: { x: number; y: number; at: number }[] = [];
  private killKickAt: { at: number; angle: number } | null = null;
  private dodgeCues: { at: number; side: 'left' | 'right' }[] = [];
  private juiceSeen = { hitstops: 0, frozenFrames: 0, kills: 0, killMarks: 0, dodges: 0, chunksPeak: 0 };
  /**
   * Hit feel (M7-COMBAT-OOMPH, src/render/hit-feel.ts and hit-feel-fx.ts), render memory only: each hit's flash,
   * stagger, impact and number, the hurt hulls' sparks and fires, the edge flash of a hit on you, the scaled hitstop's
   * memory and a big hit's one-pixel kick.
   */
  private readonly hitFeel = new HitFeelFx();
  private feelStopMemory: FeelStopMemory = NO_FEEL_STOP;
  private feelKickAt: { at: number; angle: number; share: number } | null = null;
  private readonly hostileMissileFrom = new Map<string, string>();
  private readonly feelSink: FeelSink = {
    fill: (c, a, x, y, w, h) => void this.overlay.fillStyle(c, a).fillRect(x, y, w, h),
    line: (c, a, x0, y0, x1, y1) => void this.overlay.lineStyle(1, c, a).lineBetween(x0, y0, x1, y1),
    ring: (c, a, x, y, r) => void this.overlay.lineStyle(1, c, a).strokeCircle(x, y, r),
    disc: (c, a, x, y, r) => void this.overlay.fillStyle(c, a).fillCircle(x, y, r),
  };
  /** Camera shake: amplitude in pixels and time left in ms (feedback only, never gameplay). */
  private shakeAmp = 0;
  private shakeLeft = 0;
  private shipFlashLeft = 0;
  /**
   * Docking presentation (M6-SHIP-ANIM-01), render memory only: the ship readies to dock (folds) inside a dock radius
   * when slow; after the Docked event it stays in view, folded, for a moment; after undocking it opens up again and
   * does not fold for that dock until it has left the radius.
   */
  private dockHoldLeft = 0;
  private dockDisarmed: string | null = null;
  /** False until the first frame of a scene: a ship that starts inside a dock radius (a new game, a sector arrival) does not fold for it. */
  private dockSeen = false;
  /** A hull hit on your ship this frame: the world angle toward the shooter. */
  private pendingHitFrom: number | null = null;
  private dockRing: { x: number; y: number; age: number } | null = null;
  /** Seconds since the last active pulse, or null; pings show for four seconds. */
  private pulseAge: number | null = null;
  /** Your missiles in flight, by id: the fitting index of the rack that launched each (from `MissileLaunched`). */
  private readonly missileGuns = new Map<string, number>();
  private laneTransit = false;
  /** Frame timing for the performance check (masterplan §14.1): ms per frame for simulation, scene update, Phaser's draw submission and the whole frame interval. Ring of the last 900 frames. */
  readonly timing = { sim: new Float32Array(900), update: new Float32Array(900), render: new Float32Array(900), interval: new Float32Array(900), n: 0 };
  /** The edge markers drawn on the last frame, in view pixels (read by the QA probe; render-only). */
  edgeMarks: { x: number; y: number }[] = [];
  private renderStart = 0;
  /** The flight camera's lead, widening and thrust push (src/render/flight-camera.ts); render memory only. */
  private rig: CameraRig = REST_RIG;
  /** The big-ship view's eased zoom (1 = rest; M7-SHIP-SCALE-PILOT). */
  private bigZoom = 1;
  /** Top speed by fit (shipStats is not free): recomputed when the state's revision changes. */
  private topSpeed = { revision: -1, value: 1, hullMax: 1, shieldMax: 0, cargo: 0 };
  /** Near-field dust and speed streaks, drawn behind the play layer. */
  private dust!: Phaser.GameObjects.Graphics;
  private lastShieldPulseAt = -Infinity;
  private lastHullSparkAt = -Infinity;
  /** How long softening this sector's far layers took when it was entered (ms; 0 once they are cached). */
  private softenMs = 0;
  private readonly landmarkSprites = new Map<string, Phaser.GameObjects.Image>();
  /** Chapter 6 images: vault seals and consoles by id, and a calmed creature resting (`calmed`). */
  private readonly nacreSprites = new Map<string, Phaser.GameObjects.Image>();
  /** The Glassmother calmed on this visit: where it stopped and the art it rests in (render memory only). */
  private calmed: { x: number; y: number; heading: number; sprite: string } | null = null;
  /** Life round the stations (src/render/station-traffic.ts): the plan for this sector and one image per item (null: no art). */
  private traffic: TrafficPlan = { lanes: [], drones: [], berths: [], runs: [] };
  /** Lane ships far below the play plane, drawn under the stations (M7-STATION-PILOT depth); one per lane. */
  private trafficFar: (Phaser.GameObjects.Image | null)[] = [];
  /** The stations' moving parts (M7-STATION-PILOT, src/render/station-rig.ts), with the station each belongs to. */
  private stationRigs: { readonly rig: StationRig; readonly station: StationDef }[] = [];
  /** The view framing a docking: the eased share of the way from the ship to its berth, and the eased zoom. */
  private dockFrame = { share: 0, zoom: 1 };
  private dockBerth = { x: 0, y: 0 };
  private trafficSprites: (Phaser.GameObjects.Image | null)[] = [];
  /** A trader in trouble (M6-WORLD-02 random encounter): where it was hailing from, the tick, and when its raiders were gone. */
  private trader: { sprite: Phaser.GameObjects.Image; fx: DrivenFx | null; x: number; y: number; dx: number; dy: number; tick: number; clearTick: number | null } | null = null;
  /** A drifting salvage find (M6-WORLD-02), drawn from the domain's `activeFind`. */
  private podSprite: Phaser.GameObjects.Image | null = null;
  /** The lead hostile as last drawn (so a creature calmed this tick can be left resting where it was). */
  private lastLead: { x: number; y: number; heading: number; def: string } | null = null;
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
    if (!this.textures.exists('sprites-light')) this.load.image('sprites-light', registry.atlas.light);
    if (this.deps.normalMaps && registry.atlas.lightNormal && !this.textures.exists('sprites-light-normal')) this.load.image('sprites-light-normal', registry.atlas.lightNormal);
    if (!this.textures.exists('sprites-ramps')) this.load.image('sprites-ramps', registry.atlas.ramps);
    // The atlas's later pages (M7-STATION-05), joined into 'sprites' at create (src/render/atlas-pages.ts).
    loadAtlasPages(this.load, this.textures, registry, this.deps.normalMaps === true);
    // Ship pose frames (M6-SHIP-ANIM-01).
    if (registry.poses && !this.textures.exists('poses')) this.load.atlas('poses', registry.poses.image, registry.poses.data);
    if (registry.poses && !this.textures.exists('poses-light')) this.load.image('poses-light', registry.poses.light);
    // Ship life part layers (M7-SHIP-LIFE): composed into each moving ship's pose texture (src/render/ship-life.ts).
    if (registry.life && !this.textures.exists('life')) this.load.atlas('life', registry.life.image, registry.life.data);
    if (registry.life && !this.textures.exists('life-light')) this.load.image('life-light', registry.life.light);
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
    this.sanctums = [];
    this.layers = [];
    this.living = [];
    this.skyScheduler = new SkyScheduler([]);
    this.skyClock = null;
    this.rocks.clear();
    this.looseDrawn.clear();
    this.sleepersMoved.clear();
    this.gravel.clear();
    this.riders = [];
    this.colonySprites = [];
    this.colonyKey = '';
    this.droneSprites.clear();
    this.hostileSprites.clear();
    this.allySprites.clear();
    this.escortSprites.clear();
    this.allyHitFrame.clear();
    this.structureSprites.clear();
    this.bursts = [];
    this.debris = [];
    this.fireballs = [];
    this.shakeLeft = 0;
    this.freezePending = 0;
    this.freezeLeft = 0;
    this.chunks = [];
    this.killMarks = [];
    this.killKickAt = null;
    this.dodgeCues = [];
    this.hitFeel.reset();
    this.feelKickAt = null;
    this.dockHoldLeft = 0;
    this.pendingHitFrom = null;
    this.dockSeen = false;
    this.dockRing = null;
    this.fragments = [];
    this.pendingFragments = [];
    this.cracks.clear();
    this.breaks.clear();
    this.chips.clear();
    this.playerFx = null;
    this.hostileFx.clear();
    this.hostileLife.clear();
    this.hostileLaunched.clear();
    this.hostileBoltTick.clear();
    this.hostileLifeQa.clear();
    this.allyFx.clear();
    this.escortFx.clear();
    this.trafficFx = [];
    this.kits = [];
    this.kitKey = '';
    this.shields.clear();
    this.misses.clear();
    this.pops = [];
    this.shipSpriteId = '';
    this.landmarkSprites.clear();
    this.nacreSprites.clear();
    this.calmed = null;
    this.traffic = { lanes: [], drones: [], berths: [], runs: [] };
    this.trafficSprites = [];
    this.trafficFar = [];
    this.stationRigs = [];
    this.dockFrame = { share: 0, zoom: 1 };
    this.trader = null;
    this.podSprite = null;
    this.frameLights = [];
    this.lamps = [];
    // The cradle's own objects die with the scene too (M7-WORLDBREAKER-LOOK): made again on the next held rock.
    this.heldRock = null;
    this.driftRock = null;
    this.stasisField = null;
    this.stasisKey = '';
  }

  /**
   * Sprite lighting (M6-ART-LIGHT-01): one shader for every atlas sprite in the scene, lit by the sector's star and
   * this frame's local lights. Atlas images take it as they are added; everything else draws as before.
   */
  private setupLighting(bg: RegistryBackground): void {
    const renderer = this.game.renderer;
    if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) || !spriteLightSupported(renderer)) return;
    if (!renderer.pipelines.has(SPRITE_LIGHT_PIPELINE)) renderer.pipelines.add(SPRITE_LIGHT_PIPELINE, new SpriteLightPipeline(this.game));
    const pipe = renderer.pipelines.get(SPRITE_LIGHT_PIPELINE) as SpriteLightPipeline;
    if (!this.textures.exists('sprite-light.none')) this.textures.addUint8Array('sprite-light.none', new Uint8Array([128, 128, 0, 255]), 1, 1);
    // Each atlas with its own light data, laid out like it: the sprites, and the ship pose frames (M6-SHIP-ANIM-01).
    pipe.sources.clear();
    const spriteLightKey = this.deps.normalMaps && this.textures.exists('sprites-light-normal') ? 'sprites-light-normal' : 'sprites-light';
    for (const [atlasKey, lightKey] of [['sprites', spriteLightKey], ['poses', 'poses-light']] as const) {
      if (!this.textures.exists(atlasKey) || !this.textures.exists(lightKey)) continue;
      const atlas = this.textures.get(atlasKey).source[0]!;
      const light = this.textures.get(lightKey).source[0]!.glTexture;
      if (atlas.glTexture && light) pipe.sources.set(atlas.glTexture, { light, size: [atlas.width, atlas.height] });
    }
    // The atlas's later pages (M7-STATION-05), each with its own light image.
    for (const p of pageLights(this.textures, this.deps.registry, spriteLightKey === 'sprites-light-normal')) {
      if (p.source.glTexture && p.light.glTexture) pipe.sources.set(p.source.glTexture, { light: p.light.glTexture, size: [p.source.width, p.source.height] });
    }
    pipe.rampTexture = this.textures.get('sprites-ramps').source[0]!.glTexture;
    pipe.noLight = this.textures.get('sprite-light.none').source[0]!.glTexture;
    pipe.owner = this;
    pipe.sun = this.lightQuality === 'off' ? [0, 0] : sunVector(bg.light);
    pipe.lights = [];
    this.lightPipe = pipe;
    const onAdded = (obj: Phaser.GameObjects.GameObject): void => {
      if (this.lightQuality !== 'off' && obj instanceof Phaser.GameObjects.Image && litKey(obj.texture.key)) obj.setPipeline(SPRITE_LIGHT_PIPELINE);
    };
    this.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, onAdded);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, onAdded);
      if (pipe.owner === this) pipe.lights = [];
    });
  }

  /**
   * Set the lighting quality. `off` puts every sprite back on Phaser's own pipeline (no shader cost at all); `star`
   * keeps the sector's star and drops local lights. Render only.
   */
  setLightQuality(quality: LightQuality): void {
    this.lightQuality = quality;
    const pipe = this.lightPipe;
    if (!pipe) return;
    pipe.sun = quality === 'off' ? [0, 0] : sunVector(this.background().light);
    for (const obj of this.children.list) {
      if (!(obj instanceof Phaser.GameObjects.Image) || !litKey(obj.texture.key)) continue;
      if (quality === 'off') obj.resetPipeline();
      else obj.setPipeline(SPRITE_LIGHT_PIPELINE);
    }
  }

  /** A short-lived light for this frame (muzzle flash, explosion, engine), in world units. */
  private light(x: number, y: number, radius: number, strength: number): void {
    if (this.lightPipe && this.lightQuality === 'full' && strength > 0) this.frameLights.push({ x, y, radius, strength });
  }

  /** An engine's glow behind a hull (forward is north in the sprite), by throttle. */
  private engineLight(x: number, y: number, heading: number, meta: RegistrySprite | undefined, throttle: number, phase: number): void {
    if (!meta || throttle <= 0.05) return;
    const back = meta.size[1] - meta.pivot[1] + 3;
    const s = lightFlicker(this.frameCount, phase, this.deps.reducedMotion());
    this.light(x - Math.sin(heading) * back, y + Math.cos(heading) * back, 22 + 22 * throttle, (0.25 + 0.4 * throttle) * s);
  }

  /** Hand this frame's lights to the shader (the brightest in view) and start the next frame's list. */
  private publishLights(): void {
    if (!this.lightPipe) return;
    const still = this.deps.reducedMotion();
    if (this.lightQuality === 'full') for (const l of this.lamps) this.frameLights.push(still ? l.light : { ...l.light, strength: l.light.strength * lightFlicker(this.frameCount >> 2, l.phase, false) });
    const v = this.cameras.main.worldView;
    this.lightPipe.lights = pickLights(this.frameLights, { x: v.x, y: v.y, w: v.width, h: v.height });
    this.frameLights = [];
  }

  create(): void {
    const { game } = this.deps;
    joinAtlasPages(this.textures, this.deps.registry);
    this.resetSectorObjects();
    const bg = this.background();
    this.setupLighting(bg);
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

    // Depth of field (M6-FEEL-01): the far layers are drawn from softened copies (src/render/depth-blur.ts), made once.
    const t0 = performance.now();
    for (const layer of bg.layers) {
      if (layer.kind === 'tile') {
        const tile = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, this.softened(layer.id, true)).setOrigin(0, 0).setScrollFactor(0);
        this.layers.push({ parallax: layer.parallax, tile });
      } else {
        // Softened like the rest of the far sky; a living body softens each animated frame as it finishes (M6-ART-LIGHT-01).
        const landmark = this.add.image(0, 0, this.softened(layer.id, false)).setScrollFactor(0);
        if (layer.origin) landmark.setOrigin(layer.origin[0], layer.origin[1]);
        this.layers.push({ parallax: layer.parallax, landmark, screenAnchor: layer.screenAnchor ?? [0.5, 0.5], ...(layer.drift ? { drift: layer.drift } : {}) });
        if (layer.sky) this.living.push(this.livingSky(layer.id, layer.sky, landmark));
      }
    }
    this.softenMs = performance.now() - t0;
    // Dust over the far sky and under everything in the play layer.
    this.dust = this.add.graphics();
    this.skyScheduler = new SkyScheduler(this.living.map((l) => l.body));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const l of this.living) this.textures.remove(l.key);
    });

    // The sector's edge is no longer a hard line: the wilds band is drawn in the overlay (drawEdge, M6-WORLD-01).
    const sector = sectorOf(game.content, game.state);

    // Traffic under everything else that moves: shuttles on the gate lanes, drones, ships at their berths. A sanctum
    // has no traffic unless it is built as a port (M7-STATION-03, the Ninth). A lane ship far off is far below the play
    // plane (M7-STATION-PILOT): those are drawn by a twin made before the stations, so they pass under them.
    this.traffic = trafficPlan({ ...sector, stations: sector.stations.filter((s) => !isSanctum(s) || STATION_KITS[s.sprite] !== undefined) });
    const placed = trafficAt(this.traffic, 0, true);
    this.trafficFar = placed.slice(0, this.traffic.lanes.length).map((t) => (this.deps.registry.sprites[t.sprite] ? this.placeSprite(t.sprite, t.x, t.y, t.heading).setVisible(false) : null));
    // Stations are drawn at a whole multiple of their sprite (M6-WORLD-02: larger); their collision radius matches. A
    // port (M7-STATION-PILOT) is drawn at 1x with its moving parts over its body.
    for (const s of sector.stations) {
      if (isSanctum(s)) this.placeSanctum(s.id, s.sprite, s.x, s.y);
      else this.placeSprite(s.sprite, s.x, s.y, 0).setScale(s.scale);
      const kit = STATION_KITS[s.sprite];
      if (kit && s.scale === 1) {
        const rig = new StationRig(this, this.deps.registry.sprites, s.x, s.y, kit);
        rig.berths = s.berths;
        // A dish listens down each gate's lane in turn (M7-STATION-03, the Freeport's mast).
        rig.aimDishes(sector.gates.map((g) => [g.x - s.x, g.y - s.y] as const));
        this.stationRigs.push({ rig, station: s });
      }
    }
    this.trafficSprites = placed.map((t) => (this.deps.registry.sprites[t.sprite] ? this.placeSprite(t.sprite, t.x, t.y, t.heading) : null));
    // Every contact gets a sprite; ones who arrive with a mission stay hidden until they do.
    for (const c of sector.contacts) this.contactSprites.set(c.id, this.placeSprite(c.sprite, c.x, c.y, c.heading).setVisible(false));
    for (const site of sector.claimSites) this.add.image(site.x, site.y, 'sprites', site.sprite);
    for (const g of sector.gates) this.placeSprite('station.union.jump-gate', g.x, g.y, 0);
    // The chord field's far halves pass behind the bell-ships; its near halves and nodes over them (M7-ALIEN-01).
    this.chordBack = this.add.graphics();
    for (const l of sector.landmarks) {
      const meta = this.deps.registry.sprites[l.sprite]!;
      const img = this.add.image(l.x, l.y, 'sprites', l.sprite).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]).setRotation(quantizeHeading(l.rotation));
      this.landmarkSprites.set(l.id, img);
    }
    this.chordFront = this.add.graphics();
    this.chord.reset();
    this.syncLandmarks();
    this.syncNacre();

    // Shots passing under the ship (M6-COMBAT-04): beneath the hull sprites, above the sky.
    this.underShots = this.add.graphics();
    this.ship = this.add.image(0, 0, 'sprites', 'ship.kestrel.base');
    this.fx = new ShipFxLayer(this);
    // Ship life poses (M7-SHIP-LIFE) are composed at run time, each with its own light data laid out like it.
    this.fx.litTexture = (key, lightKey) => {
      const pipe = this.lightPipe;
      if (!pipe || !this.textures.exists(key) || !this.textures.exists(lightKey)) return;
      const src = this.textures.get(key).source[0]!;
      const light = this.textures.get(lightKey).source[0]!.glTexture;
      if (src.glTexture && light) pipe.sources.set(src.glTexture, { light, size: [src.width, src.height] });
    };
    this.fx.unlitTexture = (key) => {
      const gl = this.lightPipe && this.textures.exists(key) ? this.textures.get(key).source[0]!.glTexture : null;
      if (gl) this.lightPipe!.sources.delete(gl);
    };
    // M8-ENDGAME A1: liveried and decalled looks are lit like composed poses; the monuments stand under the ship.
    this.dresser = new ShipDresser(this);
    this.dresser.litTexture = (key, light) => this.fx.litTexture?.(key, light);
    this.dresser.unlitTexture = (key) => this.fx.unlitTexture?.(key);
    this.monuments = new MonumentLayer(this, this.deps.registry.sprites);
    // Engine wakes (Magitech R1) drift under the hulls: just below the ship, so every hull added later draws over them.
    this.children.moveBelow(this.fx.wake as Phaser.GameObjects.GameObject, this.ship as Phaser.GameObjects.GameObject);
    // Ward ripples' far side (Magitech R1b) passes behind every hull: just under the ship, above its wake.
    this.wardBack = this.add.graphics();
    this.children.moveBelow(this.wardBack as Phaser.GameObjects.GameObject, this.ship as Phaser.GameObjects.GameObject);
    const back = this.wardBack;
    this.wardBackSink = { fill: (colour, x, y, w, h) => void back.fillStyle(colour, 1).fillRect(x, y, w, h) };
    this.fx.reset();
    // Hangar roofs over every ship (a ship in a bay goes in under it).
    for (const r of this.stationRigs) r.rig.addRoof();
    this.conjures.clear();
    this.hostileConjures.clear();
    this.overlay = this.add.graphics();
    // Cracks, breaking pieces and chips (M7-PHYS-01-ROCKS): kept just over the rocks (syncRocks), under the ship.
    this.rockFx = this.add.graphics();
    // Magitech R3: the lane ships (they come first) burn violet with their maker's wake, no prism glint; berths and drones
    // idle. Made once the effects layer and the overlay exist.
    this.trafficFx = this.trafficSprites.map((sprite, i) => (sprite !== null && i < this.traffic.lanes.length ? this.drivenFx(placed[i]!.sprite, sprite, 'civilian', placed[i]!.x, placed[i]!.y, game.state.tick) : null));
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
    // Ship life v2: out of a lane the ship arrives tucked for the jump and unfolds (M7-SHIP-LIFE-V2).
    if (this.arrived && this.laneTransit) this.playerFx?.startLifeMode('warp');
    this.laneTransit = false;
    if (!this.readyFired) {
      this.readyFired = true;
      this.deps.onReady();
    }
  }

  /**
   * The softened copy of a far layer's texture (`<id>.dof`), made on first use and kept for the session (textures
   * outlive the scene's restarts), so entering a sector again costs nothing.
   */
  private softened(id: string, wrap: boolean): string {
    const key = `${id}.dof`;
    if (this.textures.exists(key)) return key;
    const source = this.textures.get(id).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const w = source.width;
    const h = source.height;
    const canvas = this.textures.createCanvas(key, w, h);
    if (!canvas || w <= 0 || h <= 0) return id;
    const ctx = canvas.getContext();
    ctx.drawImage(source, 0, 0);
    const pixels = ctx.getImageData(0, 0, w, h);
    pixels.data.set(depthBlur(pixels.data, w, h, wrap));
    ctx.putImageData(pixels, 0, 0);
    canvas.refresh();
    return key;
  }

  /** A raw RGBA texture the body's animated frames are uploaded into; the image keeps its PNG until the first frame. */
  private livingSky(id: string, spec: NonNullable<RegistryBackground['layers'][number]['sky']>, image: Phaser.GameObjects.Image): LivingSky {
    const body = new SkyBody(spec, { soften: DEPTH_BLUR.mix });
    const key = `${id}.live`;
    if (this.textures.exists(key)) this.textures.remove(key);
    const bytes = new Uint8Array(body.display.buffer, body.display.byteOffset, body.display.byteLength);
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

  /**
   * A sigil sanctum (M7-SANCTUM-01): the far half of its ring and seams, the turning body, then the near half, rim
   * and collar. The ring, rim and collar are baked once into a texture; the seams, orbiters and lamps are a pair of
   * graphics layers redrawn only when their step changes (src/render/sanctum-fx.ts).
   */
  private placeSanctum(id: string, sprite: string, x: number, y: number): void {
    // A sanctum built as a port (M7-STATION-03): its content sprite is the gate fixture, drawn over the front layers; the
    // turning body and the ring's size come from its port table.
    const port = SANCTUM_PORTS[sprite];
    const bodyId = port?.body ?? sprite;
    const meta = this.deps.registry.sprites[bodyId];
    if (!meta) throw new Error(`asset registry has no ${bodyId}`);
    const half = port ? port.geom.bubble + 12 : 100;
    const backKey = `sanctum.${id}.back`;
    const frontKey = `sanctum.${id}.front`;
    if (!this.textures.exists(backKey) || !this.textures.exists(frontKey)) {
      const back = this.make.graphics({}, false);
      const front = this.make.graphics({}, false);
      drawStatic(graphicsSink(back, half, half), graphicsSink(front, half, half), port?.geom);
      back.generateTexture(backKey, half * 2, half * 2);
      front.generateTexture(frontKey, half * 2, half * 2);
      back.destroy();
      front.destroy();
    }
    const noop: SanctumSink = { px: () => undefined, clear: () => undefined };
    this.add.image(x, y, backKey);
    const liveBack = this.add.graphics();
    const body = this.add.image(x, y, 'sprites', bodyId).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]);
    this.add.image(x, y, frontKey);
    const liveFront = this.add.graphics();
    if (port) this.placeSprite(sprite, x + port.fixtureAt[0], y + port.fixtureAt[1], 0);
    this.sanctums.push(new SanctumView(body, noop, noop, graphicsSink(liveBack, x, y), graphicsSink(liveFront, x, y), port?.geom));
  }

  private placeSprite(id: string, x: number, y: number, heading: number): Phaser.GameObjects.Image {
    const meta = this.deps.registry.sprites[id];
    if (!meta) throw new Error(`asset registry has no ${id}`);
    // Station and building lamps light what flies near them (M6-ART-LIGHT-01).
    if (meta.lamps) for (const [k, l] of lampLights(x, y, quantizeHeading(heading), meta.lamps, 38, 0.42).entries()) this.lamps.push({ light: l, phase: this.lamps.length + k });
    return this.add.image(x, y, 'sprites', id).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]).setRotation(quantizeHeading(heading));
  }

  /** Create/remove rock sprites to match the domain; mined-out rocks disappear. */
  syncRocks(): void {
    const { game } = this.deps;
    const alive = new Set<string>();
    // A Falserock's rock is not drawn while its creature is out (src/domain/falserocks.ts).
    const awake = awakeRocks(game.state);
    for (const a of game.state.asteroids) {
      if (a.remaining <= 0 || awake.has(a.id)) continue;
      alive.add(a.id);
      let sprite = this.rocks.get(a.id);
      if (!sprite) {
        // Its look from the rock rule (src/domain/rock-looks.ts): resource, size class, rich or not, form.
        sprite = this.add.image(a.x, a.y, 'sprites', rockLook(game.content, game.state.sectorId, a).sprite);
        this.rocks.set(a.id, sprite);
      }
      // A worked rock cracks along its seams as it empties (M7-PHYS-01-ROCKS): the cracks tell how much is left. A
      // rock that never cracks (a Falserock: its crust splitting means it is waking) darkens in three steps as before.
      if (crackable(game.content, game.state, a)) {
        sprite.setTint(0xffffff);
        const stage = crackStage(a.remaining, a.initialYield, a.kind);
        const crack = stage > 0 ? this.crackOf(a, sprite) : this.cracks.get(a.id);
        if (crack) crack.visible = crackLength(crack.order.length / 2, stage, a.kind);
      } else {
        this.cracks.delete(a.id);
        const left = a.remaining / a.initialYield;
        sprite.setTint(left > 0.66 ? 0xffffff : left > 0.33 ? 0xd0d0d8 : 0xa0a0b0);
      }
    }
    for (const [id, sprite] of this.rocks) {
      if (alive.has(id)) continue;
      sprite.destroy();
      this.rocks.delete(id);
      this.cracks.delete(id);
    }
    // The cracks go just over the topmost rock, so the ship and everything raised below pass over them.
    let top: Phaser.GameObjects.Image | null = null;
    for (const sprite of this.rocks.values()) if (top === null || this.children.getIndex(sprite) > this.children.getIndex(top)) top = sprite;
    if (top !== null) this.children.moveAbove(this.rockFx as Phaser.GameObjects.GameObject, top as Phaser.GameObjects.GameObject);
    this.raiseShip();
    this.children.bringToTop(this.fx.graphics);
    this.children.bringToTop(this.overlay);
  }

  /** A rock sprite's frame, decoded once (and, for a rich look, its plain twin, so the lode is known); null if unreadable. */
  private rockFrameOf(id: string): RockFrame | null {
    if (this.rockFrames.has(id)) return this.rockFrames.get(id)!;
    const read = (name: string): Uint8ClampedArray | null => {
      if (!this.textures.get('sprites').has(name)) return null;
      const f = this.textures.getFrame('sprites', name);
      const source = f.source.image as HTMLImageElement | HTMLCanvasElement;
      const canvas = document.createElement('canvas');
      canvas.width = f.cutWidth;
      canvas.height = f.cutHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(source, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, f.cutWidth, f.cutHeight);
      return ctx.getImageData(0, 0, f.cutWidth, f.cutHeight).data;
    };
    let out: RockFrame | null;
    try {
      const f = this.textures.getFrame('sprites', id);
      const rgba = read(id);
      const plain = id.endsWith('-rich') ? read(id.slice(0, -'-rich'.length)) : null;
      out = rgba === null || !f ? null : rockFrame(f.cutWidth, f.cutHeight, rgba, plain);
    } catch {
      out = null;
    }
    this.rockFrames.set(id, out);
    return out;
  }

  /**
   * A worked rock's crack, made the first time it cracks: seams from the sector seed and the rock id, growing in from
   * the side the beam touches (where the ship is now, if it is mining this rock).
   */
  private crackOf(rock: AsteroidState, sprite: Phaser.GameObjects.Image): RockCrack | null {
    const had = this.cracks.get(rock.id);
    if (had) return had;
    const frame = this.rockFrameOf(sprite.frame.name);
    if (frame === null) return null;
    const { game } = this.deps;
    const seed = game.content.sectors.get(game.state.sectorId)!.seed;
    const layout = seamLayout(seed, rock.id, rock.kind, frame);
    const ship = game.state.ship;
    const touch = game.state.target === rock.id ? Math.atan2(ship.y - sprite.y, ship.x - sprite.x) - sprite.rotation : null;
    const order = crackOrder(layout, frame, touch);
    const crack: RockCrack = { frame, layout, order, index: crackIndex(order, frame), tones: rockTones(frame), hash: seamHash(seed, rock.id), visible: 0 };
    this.cracks.set(rock.id, crack);
    return crack;
  }

  /** A crack step (a chip jumps off its tip) or the break (the rock splits along its seams), as the sound plays. */
  private rockBroke(e: RockBreakEvent): void {
    const { game } = this.deps;
    const rock = game.state.asteroids.find((a) => a.id === e.rock);
    const sprite = this.rocks.get(e.rock);
    if (!rock || !sprite) return;
    const crack = this.crackOf(rock, sprite);
    if (crack === null) return;
    const still = this.deps.reducedMotion();
    const left = Math.round(sprite.x - crack.frame.w / 2);
    const top = Math.round(sprite.y - crack.frame.h / 2);
    if (e.kind === 'break') {
      const { pieces } = this.breaks.start(this.rockClock, crack.frame, crack.layout, crack.index, crack.hash, left, top, still);
      this.rockSeen.breaks++;
      this.rockSeen.lastPieces = pieces;
      this.rockSeen.piecesPeak = Math.max(this.rockSeen.piecesPeak, this.breaks.pieces(this.rockClock));
      return;
    }
    crack.visible = crackLength(crack.order.length / 2, e.stage, rock.kind);
    this.rockSeen.steps++;
    const tip = Math.max(0, crack.visible - 1);
    const tx = crack.order[tip * 2] ?? crack.layout.hubX;
    const ty = crack.order[tip * 2 + 1] ?? crack.layout.hubY;
    // Thrown away from the rock's middle, past the tip.
    this.chips.spawn(this.rockClock, left + tx, top + ty, tx - crack.layout.hubX || 1, ty - crack.layout.hubY || -1, crack.tones.chip, crack.tones.crack, rock.kind === 'small' ? 1 : 2, still);
  }

  /** Draw the cracks on the rocks in view, the breaks and the chips (M7-PHYS-01-ROCKS); frozen while paused. */
  private drawRocks(delta: number): void {
    if (!this.deps.isPaused()) this.rockClock += delta;
    this.rockFx.clear();
    const view = this.cameras.main.worldView;
    for (const [id, crack] of this.cracks) {
      if (crack.visible <= 0) continue;
      const sprite = this.rocks.get(id);
      if (!sprite || !sprite.visible) continue;
      const left = Math.round(sprite.x - crack.frame.w / 2);
      const top = Math.round(sprite.y - crack.frame.h / 2);
      if (left > view.right || top > view.bottom || left + crack.frame.w < view.x || top + crack.frame.h < view.y) continue;
      drawCrack(this.rockSink, crack.frame, crack.order, crack.index, crack.visible, crack.tones, left, top, sprite.rotation);
    }
    this.breaks.draw(this.rockClock, this.rockSink);
    this.chips.draw(this.rockClock, this.rockSink);
  }

  /**
   * Knocked meteoroids (M6-WORLD-01, src/domain/rocks.ts) are drawn where the simulation has them, tumbling a little
   * with their distance from home (whole steps of the ship rotation, back upright once home). Render only.
   */
  private syncLooseRocks(): void {
    for (const a of this.deps.game.state.asteroids) {
      const sprite = this.rocks.get(a.id);
      if (!sprite) continue;
      if (a.loose === undefined) {
        if (this.looseDrawn.delete(a.id)) sprite.setPosition(a.x, a.y).setRotation(0);
        continue;
      }
      this.looseDrawn.add(a.id);
      sprite.setPosition(Math.round(a.x), Math.round(a.y)).setRotation(quantizeHeading(((a.x - a.loose.hx) - (a.y - a.loose.hy)) * 0.03));
    }
  }

  /**
   * The Falserocks (M6-FAUNA-MIMIC; render only). Sleeping Lurkers and the false moon drift a pixel against the field
   * and their glint breathes; a stirring Lurker trembles. Dormant mite beds are a scatter of our procedural pebbles.
   * Mites riding the hull sit round the ship. Reduce motion stills the drift, breath and tremble.
   */
  private syncFalserocks(sx: number, sy: number, heading: number): void {
    const { game } = this.deps;
    const state = game.state;
    const still = this.deps.reducedMotion();
    const plan = falserockPlan(game.content, state.sectorId);
    const sleepers = [...plan.lurkers, ...(state.asteroids.some((a) => a.id === MOON_ROCK) ? [MOON_ROCK] : [])];
    for (const id of sleepers) {
      const sprite = this.rocks.get(id);
      const rock = state.asteroids.find((a) => a.id === id);
      if (!sprite || !rock) continue;
      if (mimicOf(game.content, state, rock) === null) {
        if (this.sleepersMoved.delete(id)) sprite.setPosition(rock.x, rock.y);
        continue;
      }
      const d = sleeperDrift(state.tick, id, still);
      const shake = state.fauna.dwell?.rock === id ? stirShake(state.tick, still) : 0;
      sprite.setPosition(rock.x + d.dx + shake, rock.y + d.dy);
      if (rock.remaining === rock.initialYield) sprite.setTint(glintTint(state.tick, id, still));
      this.sleepersMoved.add(id);
    }
    // Mite beds: gravel while they sleep, nothing once woken (until they regrow).
    const beds = new Map(bedsHere(game.content, state).map((b) => [b.key, b]));
    const radius = game.content.fauna.falserocks?.mites.radius ?? 0;
    for (const [key, pebbles] of this.gravel) {
      if (beds.has(key)) continue;
      for (const p of pebbles) p.destroy();
      this.gravel.delete(key);
    }
    for (const [key, bed] of beds) {
      let pebbles = this.gravel.get(key);
      if (!pebbles) {
        pebbles = gravelLayout(key, radius).filter((p) => this.deps.registry.sprites[p.sprite]).map((p) => this.add.image(bed.x + p.dx, bed.y + p.dy, 'sprites', p.sprite));
        this.gravel.set(key, pebbles);
      }
      const d = sleeperDrift(state.tick, key, still);
      gravelLayout(key, radius).forEach((p, i) => pebbles![i]?.setPosition(bed.x + p.dx + d.dx, bed.y + p.dy + d.dy));
    }
    // Mites riding the hull.
    const n = state.dockedAt === null ? latchedMites(state) : 0;
    while (this.riders.length > n) this.riders.pop()!.destroy();
    while (this.riders.length < n && this.deps.registry.sprites['creature.pebble-mite']) this.riders.push(this.add.image(0, 0, 'sprites', 'creature.pebble-mite'));
    const spots = riderSpots(this.riders.length, this.shipMeta ? Math.max(this.shipMeta.size[0], this.shipMeta.size[1]) / 2 : 16);
    this.riders.forEach((r, i) => {
      const o = rotateAnchor(spots[i]!.x, spots[i]!.y, heading);
      r.setPosition(Math.round(sx + o.x), Math.round(sy + o.y)).setRotation(heading + (i % 2 === 0 ? Math.PI : 0));
    });
    if (this.riders.length > 0) {
      this.children.bringToTop(this.ship);
      this.playerFx?.raiseMagic();
    }
    for (const r of this.riders) this.children.bringToTop(r);
    if (this.riders.length > 0) for (const r of this.stationRigs) r.rig.raiseRoof();
  }

  /** Wrecks look dead; stripped ones look stripped. */
  private syncLandmarks(): void {
    const { game } = this.deps;
    for (const l of sectorOf(game.content, game.state).landmarks) {
      const img = this.landmarkSprites.get(l.id);
      if (!img) continue;
      const stripped = game.state.flags[`salvaged.${l.id}`] === true;
      // A wreck towed home whole has left the sector; a landmark its flags hide is not there (M8-ENDGAME E1a).
      img.setVisible(game.state.flags[`recovered.${l.id}`] !== true && landmarkShown(l, game.state));
      // A rescue (the stranded probe) is live hardware with its lamp still on, not a dead hull: drawn untinted.
      img.setTint(l.rescue !== null ? 0xffffff : l.kind === 'wreck' ? (stripped ? 0x4a4f5a : 0x7a808c) : stripped ? 0x6a6f7a : 0x9aa0ac);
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
    this.raiseShip();
    this.children.bringToTop(this.fx.graphics);
    this.children.bringToTop(this.overlay);
  }

  /** Hostile ships, lead and wing: drawn where the simulation says, flashing on a hull hit, dark while disabled. */
  private syncHostiles(): void {
    const { game } = this.deps;
    const alive = new Set<string>();
    for (const enemy of hostiles(game.state)) {
      alive.add(enemy.id);
      let entry = this.hostileSprites.get(enemy.id);
      if (!entry) {
        const def = game.content.enemies.get(enemy.def)!;
        const meta = this.deps.registry.sprites[def.sprite]!;
        const sprite = this.add.image(0, 0, 'sprites', def.sprite).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]);
        // Its shield emitters, plates and pods on its own anchors (content `kits`; presentation only). A gun on a hull's
        // weapon hardpoint docks as yours do (M6-HARDPOINTS-04, the slot's `seat`): an edge mount's base on the hull and its
        // barrel on the hinge; a turret's gun alone, as before (no ring).
        const flown = [...game.content.hulls.values()].find((h) => h.sprite === def.sprite);
        const kits = def.kits.flatMap((k) => {
          const a = meta.anchors.find((x) => x.id === k.anchor);
          if (!a || !this.deps.registry.sprites[k.kit]) return [];
          const slot = flown?.slots.find((x) => x.id === a.id && x.type === 'weapon');
          const seated = seatedKit(this.deps.registry.sprites, k.kit, slot?.seat, null);
          const image = (part: KitPart): Phaser.GameObjects.Image => this.add.image(0, 0, 'sprites', part.sprite).setOrigin(part.pivot[0] / part.size[0], part.pivot[1] / part.size[1]);
          // (A missile rack is its own base, set into the hull, and is drawn on a turret spot too: M6-HARDPOINTS-05.)
          const base = seated.base === null || (slot?.seat?.on === 'top' && seated.gun !== null) ? null : image(seated.base);
          const part = seated.gun ?? (base === null ? null : seated.base);
          if (part === null) return [];
          const sprite = seated.gun === null && base !== null ? base : image(part);
          return [{ sprite, base: sprite === base ? null : base, ax: a.x, ay: a.y, gun: seated.gun !== null && /^weapon-\d+$/.test(a.id), barrel: seated.barrel, lateral: seated.lateral, rotation: 0 }];
        });
        entry = { sprite, def: enemy.def, flash: 0, lastHull: enemy.hull, kits };
        this.hostileSprites.set(enemy.id, entry);
        // Its engines and damage looks, by its own hull's profile (M6-SHIP-FX-01); creatures and stations have none.
        // Magitech R1: Red Wake fire burns red, scavengers' green, each with its broken wake; any other faction keeps its own fire.
        if (!def.creature && ShipFx.supports(meta)) this.hostileFx.set(enemy.id, { fx: new ShipFx(this, this.fx, def.sprite, meta, sprite, shipMagic(meta.engine!, hostileMagic(def.faction))), x: enemy.x, y: enemy.y, tick: game.state.tick, vx: 0, vy: 0, share: 0, low: 0, high: 0 });
        this.children.bringToTop(this.fx.graphics);
        this.children.bringToTop(this.overlay);
      }
      if (game.state.encounter.enemy?.id === enemy.id) this.lastLead = { x: enemy.x, y: enemy.y, heading: enemy.heading, def: enemy.def };
      // A limb turns outward from the body it rides on (chapter 6); everything else faces its heading.
      const eh = quantizeHeading(enemy.heading + limbTurn(game.content, game.state, enemy));
      entry.sprite.setPosition(Math.round(enemy.x), Math.round(enemy.y)).setRotation(eh);
      // A creature shows its telegraph (jaw open) or its damage (plates cracked) when that art exists, else its base sprite.
      const def = game.content.enemies.get(enemy.def)!;
      if (def.creature) {
        const state = creatureFrame(game.content, game.state, enemy);
        let frame = state === 'base' || !this.deps.registry.sprites[`${def.sprite}.${state}`] ? def.sprite : `${def.sprite}.${state}`;
        // A creature with clips (M6-ART-EXP: the shardling) swims in place and lunges while it attacks; still under Reduce motion or while disabled.
        // A Falserock waking (M6-FAUNA-MIMIC) plays its unfurl clip once, while the simulation holds it still.
        const woke = falserockGroup(enemy.group) === null ? null : unfurlFrame(this.deps.registry.sprites[def.sprite]?.clips?.['unfurl'], enemy.regroupUntilTick - unfurlTicks(game.content, enemy.group), game.state.tick, unfurlTicks(game.content, enemy.group), this.deps.reducedMotion());
        if (woke !== null) frame = woke;
        else if (frame === def.sprite) frame = creatureClipFrame(this.deps.registry.sprites[def.sprite]?.clips, enemy.mode === 'attack', game.state.tick, enemy.id, this.deps.reducedMotion() || isDisabled(enemy, game.state.tick)) ?? frame;
        if (entry.sprite.frame.name !== frame) entry.sprite.setFrame(frame);
      }
      // Its guns on tracking mounts (turret, broadside) swing toward what it is shooting at, inside their arcs (M6-COMBAT-01).
      const aim = enemy.aim === null ? null : aimPoint(game.content, game.state, enemy.aim);
      const tracks = def.mount.kind !== 'omni' && game.content.combat.mounts[def.mount.kind].tracks;
      // Its engines, part animation and damage look first (M6-SHIP-ANIM-01: a hull hit knocks it back a pixel, away from you).
      const motion = this.hostileFx.get(enemy.id);
      const struck = enemy.hull < entry.lastHull;
      if (motion) this.hostileEngines(enemy, def, motion, eh, entry.sprite, struck ? Math.atan2(game.state.ship.y - enemy.y, game.state.ship.x - enemy.x) : null);
      // M7-COMBAT-OOMPH: a hit staggers the drawn hull 1 to 3 px along the shot by its share, easing back (render only;
      // the simulated ship never moves). While it shows, it takes the place of the 1 px knock-back above.
      const felt = this.hitFeel.look(enemy.id, this.deps.reducedMotion());
      const shoved = felt.dx !== 0 || felt.dy !== 0 ? { x: felt.dx, y: felt.dy } : null;
      const knock = shoved ?? motion?.fx.offset ?? { x: 0, y: 0 };
      if (knock.x !== 0 || knock.y !== 0) entry.sprite.setPosition(Math.round(enemy.x) + knock.x, Math.round(enemy.y) + knock.y);
      for (const k of entry.kits) {
        const moved = motion?.fx.mountShift(k.ax, k.ay) ?? { dx: 0, dy: 0 };
        const off = rotateAnchor(k.ax + moved.dx, k.ay + moved.dy, eh);
        const kx = Math.round(enemy.x + off.x) + knock.x;
        const ky = Math.round(enemy.y + off.y) + knock.y;
        const tx = aim?.x ?? game.state.ship.x;
        const ty = aim?.y ?? game.state.ship.y;
        // Their guns obey the same rule as yours (M6-COMBAT-03): aim inside the arc, park at its edge; a fixed gun gimbals.
        // Each gun by its own hardpoint's line of fire past the hull (M6-COMBAT-05).
        k.rotation = k.gun && enemy.mode === 'attack' ? eh + quantizeAim(this.hostileGunArcs(def, k.ax, k.ay), relativeBearing(eh, kx, ky, tx, ty), aimSteps(tracks)) : eh;
        k.sprite.setPosition(kx, ky).setRotation(k.rotation);
        k.base?.setPosition(kx, ky).setRotation(eh);
        if (isDisabled(enemy, game.state.tick)) {
          k.sprite.setTint(0x6c7a93);
          k.base?.setTint(0x6c7a93);
        } else {
          k.sprite.clearTint();
          k.base?.clearTint();
        }
      }
      // A hull hit flashes it: a pale or white silhouette for one or two drawn frames by the hit's share, at most three
      // a second, none under Reduce motion (M7-COMBAT-OOMPH, src/render/hit-feel.ts `hullFlash`; a shield hit lights the
      // bubble instead). Engines and guns down turn it dark (flat palette shades).
      entry.lastHull = enemy.hull;
      if (isDisabled(enemy, game.state.tick)) entry.sprite.setTint(0x6c7a93);
      else if (felt.flash !== null) entry.sprite.setTintFill(felt.flash);
      else entry.sprite.clearTint();
    }
    for (const [id, entry] of this.hostileSprites) {
      if (alive.has(id)) continue;
      entry.sprite.destroy();
      for (const k of entry.kits) {
        k.sprite.destroy();
        k.base?.destroy();
      }
      this.hostileSprites.delete(id);
      this.hitFeel.forget(id);
      this.hostileFx.get(id)?.fx.destroy();
      this.hostileFx.delete(id);
      this.hostileLife.delete(id);
      this.hostileLaunched.delete(id);
      this.hostileBoltTick.delete(id);
      this.hostileLifeQa.delete(id);
    }
  }

  /**
   * A hostile's engines (M6-SHIP-FX-01). The simulation keeps no throttle for raiders, so it is read from how the
   * ship moves: speed as a share of its top speed burns the plume; a hard surge from slow flares it (boost); a hard
   * slow-down opens its brake ports. Disabled ships go dark and shed debris; damage follows its hull share.
   */
  private hostileEngines(enemy: EnemyState, def: EnemyDef, m: DrivenFx, heading: number, sprite: Phaser.GameObjects.Image, hitFrom: number | null): void {
    const state = this.deps.game.state;
    const paused = this.deps.isPaused();
    const dt = paused ? 0 : this.game.loop.delta;
    // A slow floor and a fast ceiling that drift back toward the current share: a surge or a slow-down stands out against them.
    const { share, surge, braking } = this.readDrive(m, enemy.x, enemy.y, state.tick, def.speed, dt, STEP_SECONDS);
    const dead = isDisabled(enemy, state.tick);
    // M7-AI-FLIGHT: a hostile flying a hull keeps its thrust and velocity; its plume and parts read those (hostile-life.ts).
    const drive = hostileDrive(fliesLikeAShip(this.deps.game.content, def), enemy, { share, vx: m.vx, vy: m.vy });
    m.fx.update({
      x: Math.round(enemy.x),
      y: Math.round(enemy.y),
      heading,
      rawHeading: enemy.heading,
      vx: drive.vx,
      vy: drive.vy,
      throttle: drive.throttle,
      share,
      braking,
      surge,
      hullShare: def.hull > 0 ? enemy.hull / (def.hull * 1000) : 1,
      dead,
      visible: true,
      dtMs: dt,
      nowMs: this.fxClock,
      reducedMotion: this.deps.reducedMotion(),
      alpha: 1,
      hitFrom: paused ? null : hitFrom,
      // Ship life v2: a raider on the attack has its weapons hot (M7-SHIP-LIFE-V2); M7-SHIP-LIFE-POLISH: its Arcshell
      // refilling or breaking and its missile launches too (src/render/hostile-life.ts; no heat or hold to read).
      life: this.hostileCues(enemy, share, dead, paused, dt),
    });
    applyLook(sprite, m.fx.texture);
    if (!dead) this.engineLight(Math.round(enemy.x), Math.round(enemy.y), heading, this.deps.registry.sprites[m.fx.spriteId], drive.throttle, enemy.id.length);
  }

  /** A hostile's ship life cues this frame (M7-SHIP-LIFE-POLISH), read from its state; read only. */
  private hostileCues(enemy: EnemyState, share: number, dead: boolean, paused: boolean, dt: number): LifeCues {
    let mem = this.hostileLife.get(enemy.id);
    if (!mem) {
      mem = hostileLifeMemory();
      this.hostileLife.set(enemy.id, mem);
    }
    const def = this.deps.game.content.enemies.get(enemy.def);
    const launched = this.hostileLaunched.has(enemy.id);
    if (!paused) this.hostileLaunched.delete(enemy.id);
    const cues = hostileLifeCues(mem, { share, attacking: enemy.mode === 'attack', shield: enemy.shield, shieldMax: (def?.shield ?? 0) * 1000, launched, dead, paused, dtMs: dt, strafeReadyTick: enemy.strafe.readyTick, strafeSide: enemy.strafe.side });
    const qa = this.hostileQa(enemy.id);
    if (cues.launch) qa.launches++;
    qa.charging = cues.wardCharging === true;
    return cues;
  }

  private hostileQa(id: string): { recoils: number; launches: number; charging: boolean } {
    let qa = this.hostileLifeQa.get(id);
    if (!qa) {
      qa = { recoils: 0, launches: 0, charging: false };
      this.hostileLifeQa.set(id, qa);
    }
    return qa;
  }

  /** QA (M7-SHIP-LIFE-POLISH): each hostile's ship life as drawn (mode, pose key) and the cues it took; read only. */
  get hostileLives(): readonly { readonly id: string; readonly mode: string | null; readonly pose: string; readonly recoils: number; readonly launches: number; readonly charging: boolean }[] {
    return [...this.hostileFx].flatMap(([id, m]) => {
      const now = m.fx.lifeNow;
      const qa = this.hostileLifeQa.get(id);
      return now === null ? [] : [{ id, mode: now.mode, pose: now.pose, recoils: qa?.recoils ?? 0, launches: qa?.launches ?? 0, charging: qa?.charging ?? false }];
    });
  }

  /** Hired escort ships in formation. Never tinted; hurt ones are marked in the overlay. */
  private syncEscorts(): void {
    const { game } = this.deps;
    const alive = new Set<string>();
    for (const e of escortsHere(game.content, game.state)) {
      alive.add(e.id);
      let sprite = this.escortSprites.get(e.id);
      if (!sprite) {
        const meta = this.deps.registry.sprites[e.sprite];
        if (!meta) continue;
        sprite = this.add.image(0, 0, 'sprites', e.sprite).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]);
        this.escortSprites.set(e.id, sprite);
        // Magitech R3: hired escorts fly with you, in our violet fire and their maker's wake.
        const fx = this.drivenFx(e.sprite, sprite, 'ally', e.x, e.y, game.state.tick);
        if (fx !== null) this.escortFx.set(e.id, fx);
        this.raiseShip();
        this.children.bringToTop(this.overlay);
      }
      const heading = quantizeHeading(e.heading);
      sprite.setPosition(Math.round(e.x), Math.round(e.y)).setRotation(heading);
      const fx = this.escortFx.get(e.id);
      if (fx) this.drivenEngines(fx, sprite, e.x, e.y, heading, game.state.tick, ESCORT_TOP, e.hullPercent / 100, 1, true);
    }
    for (const [id, sprite] of this.escortSprites) {
      if (alive.has(id)) continue;
      sprite.destroy();
      this.escortSprites.delete(id);
      this.escortFx.get(id)?.fx.destroy();
      this.escortFx.delete(id);
    }
  }

  /**
   * Moving hazard bands (M4-15b): while incoming, a dashed entry line with chevrons pointing the way it will sweep;
   * while sweeping, the strip itself (palette ice or debris, a flecked fill and a hard leading edge) in pieces with
   * the safe lanes left open; the lanes' edges are dotted while a band is incoming or sweeping. Reduce motion keeps
   * the flecks and chevrons still (the band still moves: that is the game). An energy arc (M8-ENGINE) sweeps the same way
   * but is drawn as a crackling line down its middle, with faint jagged edges, over a thin glow (the jag holds still
   * under Reduce motion).
   */
  private drawBands(g: Phaser.GameObjects.Graphics): void {
    const { game } = this.deps;
    const still = this.deps.reducedMotion();
    for (const band of bandShapes(game.content, game.state)) {
      if (band.phase === 'idle') continue;
      const ice = band.kind === 'ice';
      const arc = band.kind === 'arc';
      const edge = arc ? 0xc9b8ff : ice ? 0xa9d6e0 : 0x927862;
      const fill = arc ? 0x5a4a9a : ice ? 0x6ba3b8 : 0x6a5650;
      // Lanes: dotted corridors (shape, not colour: a lane is two parallel dotted lines).
      for (const lane of band.lanes) {
        for (const side of [lane.a, lane.b]) this.dottedLine(g, side[0].x, side[0].y, side[1].x, side[1].y, 0x74c5b3, 0.7, 14);
      }
      if (band.phase === 'incoming') {
        const blink = still || this.frameCount % 30 < 18;
        for (const p of band.pieces) {
          if (blink) this.dottedLine(g, p[0]!.x, p[0]!.y, p[3]!.x, p[3]!.y, 0xef8269, 0.9, 8);
          // Chevrons along the entry line, pointing along the sweep.
          const len = Math.hypot(p[3]!.x - p[0]!.x, p[3]!.y - p[0]!.y);
          const steps = Math.floor(len / 120);
          const shift = still ? 0 : ((this.frameCount % 40) / 40) * 30;
          for (let i = 1; i < steps; i++) {
            const t = i / steps;
            const cx = p[0]!.x + (p[3]!.x - p[0]!.x) * t + band.dx * (20 + shift);
            const cy = p[0]!.y + (p[3]!.y - p[0]!.y) * t + band.dy * (20 + shift);
            const nx = -band.dy;
            const ny = band.dx;
            g.lineStyle(2, 0xef8269, 0.8);
            g.lineBetween(cx - nx * 10 - band.dx * 8, cy - ny * 10 - band.dy * 8, cx, cy);
            g.lineBetween(cx + nx * 10 - band.dx * 8, cy + ny * 10 - band.dy * 8, cx, cy);
          }
        }
        continue;
      }
      if (arc) {
        for (const p of band.pieces) this.crackle(g, p, edge, fill, still);
        continue;
      }
      for (const p of band.pieces) {
        g.fillStyle(fill, 0.45).fillPoints(p.map((q) => new Phaser.Geom.Point(q.x, q.y)), true);
        // Hatching along its length: a texture, so the strip reads on any sky (shape, not colour alone).
        const depth = Math.hypot(p[1]!.x - p[0]!.x, p[1]!.y - p[0]!.y);
        for (let d = 10; d < depth; d += 18) {
          const k = d / depth;
          g.lineStyle(1, edge, 0.35).lineBetween(p[0]!.x + (p[1]!.x - p[0]!.x) * k, p[0]!.y + (p[1]!.y - p[0]!.y) * k, p[3]!.x + (p[2]!.x - p[3]!.x) * k, p[3]!.y + (p[2]!.y - p[3]!.y) * k);
        }
        // The leading edge, hard and bright; the trailing edge dim.
        g.lineStyle(2, edge, 0.9).lineBetween(p[1]!.x, p[1]!.y, p[2]!.x, p[2]!.y);
        g.lineStyle(1, edge, 0.4).lineBetween(p[0]!.x, p[0]!.y, p[3]!.x, p[3]!.y);
        // Flecks of ice or grit inside the strip (a fixed pattern that drifts unless Reduce motion is on).
        const across = Math.hypot(p[3]!.x - p[0]!.x, p[3]!.y - p[0]!.y);
        const deep = Math.hypot(p[1]!.x - p[0]!.x, p[1]!.y - p[0]!.y);
        const n = Math.min(120, Math.floor((across * deep) / 2400));
        for (let i = 0; i < n; i++) {
          const a = ((i * 0.618034) % 1 + (still ? 0 : (this.frameCount * 0.002 * ((i % 3) + 1)) % 1)) % 1;
          const b = (i * 0.414214) % 1;
          const x = p[0]!.x + (p[3]!.x - p[0]!.x) * a + (p[1]!.x - p[0]!.x) * b;
          const y = p[0]!.y + (p[3]!.y - p[0]!.y) * a + (p[1]!.y - p[0]!.y) * b;
          g.fillStyle(i % 5 === 0 ? 0xe6f8fa : edge, 0.9).fillRect(Math.round(x), Math.round(y), i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
        }
      }
    }
  }

  /**
   * One piece of a sweeping energy arc (M8-ENGINE): a thin glow over the strip, then a bright zigzag along its middle and
   * two dim ones at its edges, re-jagged every few frames (fixed under Reduce motion). Shape, not colour: a jagged line.
   */
  private crackle(g: Phaser.GameObjects.Graphics, p: readonly { readonly x: number; readonly y: number }[], edge: number, fill: number, still: boolean): void {
    g.fillStyle(fill, 0.22).fillPoints(p.map((q) => new Phaser.Geom.Point(q.x, q.y)), true);
    const seed = still ? 0 : Math.floor(this.frameCount / 4);
    const zig = (ax: number, ay: number, bx: number, by: number, amp: number, width: number, alpha: number, salt: number): void => {
      const len = Math.hypot(bx - ax, by - ay);
      const steps = Math.max(2, Math.floor(len / 24));
      const nx = -(by - ay) / (len || 1);
      const ny = (bx - ax) / (len || 1);
      g.lineStyle(width, edge, alpha).beginPath().moveTo(ax, ay);
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const jag = ((((i * 7919 + seed * 104729 + salt * 31) % 97) / 97) * 2 - 1) * amp;
        g.lineTo(Math.round(ax + (bx - ax) * t + nx * jag), Math.round(ay + (by - ay) * t + ny * jag));
      }
      g.lineTo(bx, by).strokePath();
    };
    // p[0]..p[3] run along the trailing edge, p[1]..p[2] the leading edge: the middle runs between their midpoints.
    const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const m0 = mid(p[0]!, p[1]!);
    const m1 = mid(p[3]!, p[2]!);
    const depth = Math.hypot(p[1]!.x - p[0]!.x, p[1]!.y - p[0]!.y);
    zig(m0.x, m0.y, m1.x, m1.y, Math.min(18, depth / 3), 2, 0.95, 1);
    zig(p[1]!.x, p[1]!.y, p[2]!.x, p[2]!.y, 6, 1, 0.5, 2);
    zig(p[0]!.x, p[0]!.y, p[3]!.x, p[3]!.y, 6, 1, 0.3, 3);
  }

  /**
   * The wilds band past the beacon net (M6-WORLD-01, src/domain/edge.ts): a caution hologram that fades in over the
   * last 600 units before the edge. Four stepped amber strips (the last hazard red) deepen toward the limit, a sparse
   * holo dot grid fills the band, the net's edge is a dashed amber rule, chevrons at mid-band point back inside and
   * the limit is a red rule with hazard ticks beyond it. While the autopilot has the helm, a dashed teal ring turns
   * round the ship. Reduce motion stills the flicker, the chevrons' creep and the ring. Render only.
   */
  private drawEdge(g: Phaser.GameObjects.Graphics, sx: number, sy: number): void {
    const { game } = this.deps;
    const state = game.state;
    if (state.dockedAt !== null) return;
    const sector = sectorOf(game.content, state);
    const depth = sector.edge.depth;
    const fade = Math.max(0, Math.min(1, (edgeDepth(sector, state.ship.x, state.ship.y) + 600) / 600));
    const still = this.deps.reducedMotion();
    if (fade > 0) {
      const cam = this.cameras.main;
      const vx0 = cam.scrollX - 8;
      const vy0 = cam.scrollY - 8;
      const vx1 = cam.scrollX + cam.width + 8;
      const vy1 = cam.scrollY + cam.height + 8;
      const hw = sector.halfWidth;
      const hh = sector.halfHeight;
      const AMBER = 0xe2ad58;
      const RED = 0xef8269;
      // A rectangle clipped to the view.
      const rect = (x0: number, y0: number, x1: number, y1: number): void => {
        const a = Math.max(x0, vx0);
        const b = Math.max(y0, vy0);
        const c = Math.min(x1, vx1);
        const d = Math.min(y1, vy1);
        if (c > a && d > b) g.fillRect(Math.round(a), Math.round(b), Math.round(c - a), Math.round(d - b));
      };
      // The ring between two concentric boxes (inner half-sizes iw, ih; outer ow, oh).
      const frame = (iw: number, ih: number, ow: number, oh: number): void => {
        rect(-ow, -oh, ow, -ih);
        rect(-ow, ih, ow, oh);
        rect(-ow, -ih, -iw, ih);
        rect(iw, -ih, ow, ih);
      };
      for (let k = 0; k < 4; k++) {
        g.fillStyle(k === 3 ? RED : AMBER, (0.07 + 0.035 * k) * fade);
        frame(hw + (k * depth) / 4, hh + (k * depth) / 4, hw + ((k + 1) * depth) / 4, hh + ((k + 1) * depth) / 4);
      }
      // Hologram scanlines across the band (every fourth row, drifting down a row at a time unless Reduce motion).
      const roll = still ? 0 : Math.floor(this.frameCount / 6) % 4;
      g.fillStyle(AMBER, 0.12 * fade);
      for (let y = Math.floor(vy0 / 4) * 4 + roll; y < vy1; y += 4) {
        if (Math.abs(y) > hh + depth) continue;
        if (Math.abs(y) > hh) rect(-hw - depth, y, hw + depth, y + 1);
        else {
          rect(-hw - depth, y, -hw, y + 1);
          rect(hw, y, hw + depth, y + 1);
        }
      }
      // Holo dot grid in the band, fixed to the world so it reads as a surface, not as noise.
      g.fillStyle(AMBER, 0.7 * fade);
      for (let x = Math.ceil(vx0 / 24) * 24; x < vx1; x += 24) {
        for (let y = Math.ceil(vy0 / 24) * 24; y < vy1; y += 24) {
          const d = edgeDepth(sector, x, y);
          if (d > 0 && d < depth) g.fillRect(x, y, 1, 1);
        }
      }
      // A dashed rule along the edge of a box (half-sizes w, h), dashes fixed to world coordinates.
      const rule = (w: number, h: number, colour: number, alpha: number, dash: number, gap: number, thick: number): void => {
        g.fillStyle(colour, alpha);
        const period = dash + gap;
        const along = (fixed: number, from: number, to: number, horizontal: boolean): void => {
          const lo = horizontal ? vx0 : vy0;
          const hi = horizontal ? vx1 : vy1;
          const fl = horizontal ? vy0 : vx0;
          const fh = horizontal ? vy1 : vx1;
          if (fixed < fl || fixed > fh) return;
          for (let p = Math.floor(Math.max(from, lo) / period) * period; p < Math.min(to, hi); p += period) {
            const a = Math.max(p, from);
            const b = Math.min(p + dash, to);
            if (b <= a) continue;
            if (horizontal) g.fillRect(Math.round(a), Math.round(fixed) - (thick >> 1), Math.round(b - a), thick);
            else g.fillRect(Math.round(fixed) - (thick >> 1), Math.round(a), thick, Math.round(b - a));
          }
        };
        along(-h, -w, w, true);
        along(h, -w, w, true);
        along(-w, -h, h, false);
        along(w, -h, h, false);
      };
      const flicker = !still && this.frameCount % 53 < 3 ? 0.45 : 1;
      rule(hw, hh, AMBER, 0.85 * fade * flicker, 10, 6, 2);
      rule(hw + 5, hh + 5, AMBER, 0.35 * fade, 2, 6, 1);
      rule(hw + depth, hh + depth, RED, 0.9 * fade, 6, 4, 2);
      // Hazard ticks just past the limit: short diagonals, tape-like.
      g.lineStyle(1, RED, 0.7 * fade);
      const lw = hw + depth;
      const lh = hh + depth;
      for (let x = Math.floor(vx0 / 16) * 16; x < vx1; x += 16) {
        if (x < -lw || x > lw) continue;
        if (-lh - 14 >= vy0 && -lh - 14 <= vy1) g.lineBetween(x, -lh - 4, x + 8, -lh - 12);
        if (lh + 14 >= vy0 && lh + 14 <= vy1) g.lineBetween(x, lh + 4, x + 8, lh + 12);
      }
      for (let y = Math.floor(vy0 / 16) * 16; y < vy1; y += 16) {
        if (y < -lh || y > lh) continue;
        if (-lw - 14 >= vx0 && -lw - 14 <= vx1) g.lineBetween(-lw - 4, y, -lw - 12, y + 8);
        if (lw + 14 >= vx0 && lw + 14 <= vx1) g.lineBetween(lw + 4, y, lw + 12, y + 8);
      }
      // Chevrons at mid-band pointing back inside, creeping inward.
      const creep = still ? 0 : ((this.frameCount % 60) / 60) * 24;
      const mid = depth * 0.55;
      g.lineStyle(2, AMBER, 0.75 * fade);
      const chevron = (cx: number, cy: number, nx: number, ny: number): void => {
        if (cx < vx0 || cx > vx1 || cy < vy0 || cy > vy1) return;
        const px = -ny;
        const py = nx;
        const tx = Math.round(cx + nx * creep);
        const ty = Math.round(cy + ny * creep);
        g.lineBetween(tx - nx * 9 + px * 9, ty - ny * 9 + py * 9, tx, ty);
        g.lineBetween(tx - nx * 9 - px * 9, ty - ny * 9 - py * 9, tx, ty);
      };
      for (let x = Math.floor(vx0 / 140) * 140; x < vx1; x += 140) {
        if (Math.abs(x) > hw) continue;
        chevron(x, -hh - mid, 0, 1);
        chevron(x, hh + mid, 0, -1);
      }
      for (let y = Math.floor(vy0 / 140) * 140; y < vy1; y += 140) {
        if (Math.abs(y) > hh) continue;
        chevron(-hw - mid, y, 1, 0);
        chevron(hw + mid, y, -1, 0);
      }
    }
    // The autopilot's ring while it has the helm.
    if (state.edgeRecall !== null) {
      const turn = still ? 0 : (this.frameCount % 120) / 120;
      const r = 28;
      g.lineStyle(1, 0x74c5b3, 0.9);
      for (let i = 0; i < 16; i += 2) {
        const a0 = (i / 16 + turn) * Math.PI * 2;
        const a1 = ((i + 1) / 16 + turn) * Math.PI * 2;
        g.lineBetween(Math.round(sx + Math.cos(a0) * r), Math.round(sy + Math.sin(a0) * r), Math.round(sx + Math.cos(a1) * r), Math.round(sy + Math.sin(a1) * r));
      }
    }
  }

  private dottedLine(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, colour: number, alpha: number, gap: number): void {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const view = this.cameras.main;
    g.fillStyle(colour, alpha);
    for (let d = 0; d < len; d += gap) {
      const x = x0 + ((x1 - x0) * d) / len;
      const y = y0 + ((y1 - y0) * d) / len;
      if (x < view.scrollX - 10 || x > view.scrollX + view.width + 10 || y < view.scrollY - 10 || y > view.scrollY + view.height + 10) continue;
      g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
    }
  }

  /** Allied freighters (a convoy) and any defended structure with its own sprite. Never tinted: the ally colour is in the markers. */
  private syncAllies(): void {
    const { game } = this.deps;
    const alive = new Set<string>();
    for (const a of alliesHere(game.content, game.state)) {
      alive.add(a.ship.id);
      let sprite = this.allySprites.get(a.ship.id);
      if (!sprite) {
        const meta = this.deps.registry.sprites[a.sprite]!;
        sprite = this.add.image(0, 0, 'sprites', a.sprite).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]);
        this.allySprites.set(a.ship.id, sprite);
        // Magitech R3: allies burn our violet fire with their maker's wake.
        const fx = this.drivenFx(a.sprite, sprite, 'ally', a.ship.x, a.ship.y, game.state.tick);
        if (fx !== null) this.allyFx.set(a.ship.id, fx);
        this.raiseShip();
        this.children.bringToTop(this.overlay);
      }
      const heading = quantizeHeading(a.ship.heading);
      sprite.setPosition(Math.round(a.ship.x), Math.round(a.ship.y)).setRotation(heading);
      const fx = this.allyFx.get(a.ship.id);
      if (fx) this.drivenEngines(fx, sprite, a.ship.x, a.ship.y, heading, game.state.tick, game.content.scenarios.convoys.get(a.convoy)?.speed ?? 0, a.hullMax > 0 ? a.ship.hull / (a.hullMax * 1000) : 1, 1, true);
    }
    for (const [id, sprite] of this.allySprites) {
      if (alive.has(id)) continue;
      sprite.destroy();
      this.allySprites.delete(id);
      this.allyFx.get(id)?.fx.destroy();
      this.allyFx.delete(id);
    }
    const zones = new Set<string>();
    for (const d of game.state.scenarios.defences) {
      const def = game.content.scenarios.defences.get(d.id)!;
      if (def.sector !== game.state.sectorId || def.structure.sprite === null) continue;
      zones.add(d.id);
      if (!this.structureSprites.has(d.id)) {
        const c = defenceCentre(game.content, def);
        const meta = this.deps.registry.sprites[def.structure.sprite]!;
        this.structureSprites.set(d.id, this.add.image(Math.round(c.x), Math.round(c.y), 'sprites', def.structure.sprite).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]));
        this.children.bringToTop(this.overlay);
      }
    }
    for (const [id, sprite] of this.structureSprites) {
      if (zones.has(id)) continue;
      sprite.destroy();
      this.structureSprites.delete(id);
    }
  }

  /** Drones are drawn where the simulation says they are, nose toward travel. */
  /** Station traffic at this moment of game time (stops while paused; a still picture with Reduce motion). Render only. */
  private syncTraffic(tick: number): void {
    const still = this.deps.reducedMotion();
    const now = trafficAt(this.traffic, tick / SIM_HZ, still);
    const view = this.cameras.main.worldView;
    // The player's berth: a moored ship there makes way (it is hidden while the player uses that berth).
    const playerBerth = this.playerBerth();
    now.forEach((t, i) => {
      const sprite = this.trafficSprites[i];
      if (!sprite) return;
      const heading = quantizeHeading(t.heading);
      // Depth (M7-STATION-PILOT): far below, it drifts less against the view (pulled toward the view's centre), darker
      // in whole steps, and past half it is the twin under the stations.
      const far = this.trafficFar[i] ?? null;
      const step = Math.min(3, Math.floor(t.depth * 4));
      const pull = still ? 0 : t.depth * 0.22;
      const x = Math.round(t.x + (view.centerX - t.x) * pull);
      const y = Math.round(t.y + (view.centerY - t.y) * pull);
      const under = far !== null && t.depth > 0.5;
      const hidden = t.berth !== undefined && t.berth === playerBerth;
      // A lane ship of the hangar the player is using holds back: it fades in only well clear of that bay's mouth.
      const alpha = t.bay !== undefined && t.bay.id === playerBerth ? t.alpha * Math.max(0, Math.min(1, (t.bay.fromMouth - (t.bay.clear ?? 60)) / 60)) : t.alpha;
      const shown = under ? far : sprite;
      (under ? sprite : far)?.setVisible(false);
      shown.setPosition(x, y).setRotation(heading).setAlpha(alpha).setVisible(alpha > 0 && !hidden);
      if (step > 0) shown.setTint(DEPTH_TINTS[step - 1]!);
      else shown.clearTint();
      // Its engines (Magitech R3), only while it can be seen: off screen it neither burns nor sheds a wake.
      const m = this.trafficFx[i];
      if (!m) return;
      const seen = !under && alpha > 0.05 && t.x > view.x - 40 && t.x < view.right + 40 && t.y > view.y - 40 && t.y < view.bottom + 40;
      this.drivenEngines(m, sprite, t.x, t.y, heading, tick, TRAFFIC_TOP, 1, alpha, seen);
    });
    this.syncEncounterProps(tick);
    this.syncStationRigs(tick, now);
  }

  /**
   * The held rock, sold whole at a berth whose claw takes rocks (M7-STATION-02): handed to that station's rig from
   * where it sits in the arms, so it does not drift off; the rig draws it into the crusher once the ship leaves.
   */
  private handRockToStation(station: string, resource: string): void {
    const rock = this.heldRock;
    const berth = this.playerBerth();
    const rig = this.stationRigs.find((r) => r.station.id === station)?.rig;
    if (!rock?.visible || berth === null || !rig || rig.rockClawAt(berth) < 0) return;
    const base = this.deps.game.content.resources.get(resource)?.asteroidSprite;
    const frames = [rock.frame.name, ...(base === undefined ? [] : [`${base}.medium`, `${base}.small`])].filter((f) => this.deps.registry.sprites[f] !== undefined);
    if (rig.takeRock(berth, frames, rock.x, rock.y, this.heldRadius)) rock.setVisible(false);
  }

  /** The held rock's radius as last drawn (the claw that takes it closes round it). */
  private heldRadius = 0;

  /** The berth the player's ship is using: its docking sequence's, or the one it is moored in at a port; else null. */
  private playerBerth(): string | null {
    const state = this.deps.game.state;
    if (state.docking !== null) return state.docking.berth.id;
    if (state.dockedAt === null) return null;
    const st = sectorOf(this.deps.game.content, state).stations.find((x) => x.id === state.dockedAt);
    return st?.berths.find((b) => Math.hypot(st.x + b.x - state.ship.x, st.y + b.y - state.ship.y) < 1)?.id ?? null;
  }

  /** The stations' moving parts (M7-STATION-PILOT): cues from the player's sequence, the traffic and the clock. */
  private syncStationRigs(tick: number, traffic: readonly TrafficSprite[]): void {
    if (this.stationRigs.length === 0) return;
    const state = this.deps.game.state;
    const paused = this.deps.isPaused();
    const dt = paused ? 0 : Math.min(100, this.game.loop.delta) / 1000;
    const berth = this.playerBerth();
    const pose = dockingPhase(state);
    const size = this.shipMeta?.size ?? [16, 16];
    for (const { rig, station } of this.stationRigs) {
      const mine = state.docking?.station === station.id || state.dockedAt === station.id;
      // The rock in its arms (a claw takes it, M7-STATION-02); the tugs push the hull where the sequence has it.
      const rock = state.systems.cradle !== null && this.heldRock?.visible ? { rock: { x: this.heldRock.x, y: this.heldRock.y, r: state.systems.cradle.radius } } : {};
      const player: PlayerAtStation | null = mine
        ? { berth, kind: state.docking?.kind ?? 'docked', phase: pose?.phase ?? null, u: pose?.u ?? 1, heading: state.docking ? state.docking.berth.heading : state.ship.heading, size, x: pose?.x ?? state.ship.x, y: pose?.y ?? state.ship.y, ...rock }
        : null;
      const moored = traffic.filter((t) => t.berth !== undefined && t.berth !== berth).map((t) => ({ berth: t.berth!, heading: t.heading, size: this.deps.registry.sprites[t.sprite]?.size ?? ([16, 16] as const) }));
      const base = stationCues(rig.kit, { x: station.x, y: station.y, berths: station.berths }, tick / SIM_HZ, this.deps.reducedMotion(), player, traffic.filter((t) => t.depth === 0), moored, (mark) => markHolds(state, mark));
      // The berth the station would give you now, in its reach and not yet docking (M7-STATION-03: the free spar's lamp).
      const offering = !mine && rig.kit.lamps.some((l) => l.onlyInUse === true) && Math.hypot(state.ship.x - station.x, state.ship.y - station.y) <= station.dockRadius;
      const cues = offering ? { ...base, offered: berthFor(this.deps.game.content, state, station)?.id ?? null } : base;
      // Listening dishes (M7-STATION-05, Farwatch's hydrophones) turn to the ship wherever it is.
      rig.near = [state.ship.x - station.x, state.ship.y - station.y];
      rig.update(cues, dt, player === null ? null : { ...player, heading: this.ship.rotation }, station.berths.find((b) => b.id === berth)?.kind ?? null);
    }
  }

  /** Engines for a ship drawn by the scene and read from how it moves (Magitech R3: allies, escorts, traffic), or null when its art has none. */
  private drivenFx(spriteId: string, sprite: Phaser.GameObjects.Image, flier: 'ally' | 'civilian', x: number, y: number, tick: number): DrivenFx | null {
    const meta = this.deps.registry.sprites[spriteId];
    if (!meta || !ShipFx.supports(meta)) return null;
    const fx = new ShipFx(this, this.fx, spriteId, meta, sprite, flierShipMagic(meta.engine!, flier));
    this.children.bringToTop(this.fx.graphics);
    this.children.bringToTop(this.overlay);
    return { fx, x, y, tick, vx: 0, vy: 0, share: 0, low: 0, high: 0 };
  }

  /**
   * How a driven ship's engines are burning (M6-SHIP-FX-01, shared by hostiles, allies, escorts and traffic): its
   * velocity read from where it was at the last tick (`tick` may be fractional for interpolated traffic; a jump of more
   * than `jump` units is a teleport, not speed), its speed as a share of `top`, a hard surge from slow (a boost) and a
   * hard slow-down (the brakes), against a floor and a ceiling that drift back toward the current share.
   */
  private readDrive(m: DrivenFx, x: number, y: number, tick: number, top: number, dt: number, minSecs: number, jump = Infinity): { share: number; surge: boolean; braking: boolean } {
    if (tick !== m.tick) {
      const secs = Math.max(minSecs, (tick - m.tick) * STEP_SECONDS);
      const far = Math.hypot(x - m.x, y - m.y) > jump;
      m.vx = far ? 0 : (x - m.x) / secs;
      m.vy = far ? 0 : (y - m.y) / secs;
      m.x = x;
      m.y = y;
      m.tick = tick;
    }
    const share = top > 0 ? Math.min(1, Math.hypot(m.vx, m.vy) / top) : 0;
    m.low = Math.min(share, m.low + (dt / 1000) * 0.6);
    m.high = Math.max(share, m.high - (dt / 1000) * 0.8);
    const surge = share - m.low > 0.25 && m.low < 0.35;
    if (surge) m.low = share;
    m.share = share;
    return { share, surge, braking: m.high - share > 0.2 && share > 0.08 };
  }

  /** One frame of a friendly or civilian ship's engines (Magitech R3): our violet plumes and its wake, read from its motion. */
  private drivenEngines(m: DrivenFx, sprite: Phaser.GameObjects.Image, x: number, y: number, heading: number, tick: number, top: number, hullShare: number, alpha: number, visible: boolean): void {
    const dt = this.deps.isPaused() ? 0 : this.game.loop.delta;
    const d = this.readDrive(m, x, y, tick, top, dt, 1e-3, 60);
    m.fx.update({
      x: Math.round(x),
      y: Math.round(y),
      heading,
      vx: m.vx,
      vy: m.vy,
      throttle: d.share > 0.05 ? 0.35 + 0.65 * d.share : 0,
      share: d.share,
      braking: d.braking,
      surge: d.surge,
      hullShare,
      dead: false,
      visible,
      dtMs: dt,
      nowMs: this.fxClock,
      reducedMotion: this.deps.reducedMotion(),
      alpha,
      hitFrom: null,
    });
    applyLook(sprite, m.fx.texture);
  }

  /**
   * Random encounters' props (M6-WORLD-02), render only: the trader in trouble limps away from its raiders, then
   * makes off once they are gone; a salvage find tumbles where the domain says it drifts.
   */
  private syncEncounterProps(tick: number): void {
    const { game } = this.deps;
    const state = game.state;
    const still = this.deps.reducedMotion();
    const tr = this.trader;
    if (tr) {
      const raiders = state.encounter.enemy?.group?.startsWith('random:encounter.random.distress:') === true;
      if (!raiders && tr.clearTick === null) tr.clearTick = state.tick;
      const slow = Math.min(tick, tr.clearTick ?? tick) - tr.tick;
      const fast = tr.clearTick === null ? 0 : tick - tr.clearTick;
      // Limping sideways out of the line of fire while its raiders are about, then off and away once they are gone.
      const side = (slow * 6) / SIM_HZ;
      const away = (fast * 55) / SIM_HZ;
      const fade = tr.clearTick === null ? 1 : Math.max(0, 1 - fast / (8 * SIM_HZ));
      const px = tr.x - tr.dy * side + tr.dx * away;
      const py = tr.y + tr.dx * side + tr.dy * away;
      const heading = quantizeHeading(tr.clearTick === null ? Math.atan2(-tr.dy, -tr.dx) : Math.atan2(tr.dx, -tr.dy));
      tr.sprite.setPosition(Math.round(px), Math.round(py)).setRotation(heading).setAlpha(fade);
      if (tr.fx) this.drivenEngines(tr.fx, tr.sprite, px, py, heading, tick, TRAFFIC_TOP, 1, fade, fade > 0.05);
      if (fade <= 0 || state.dockedAt !== null) {
        tr.sprite.destroy();
        tr.fx?.fx.destroy();
        this.trader = null;
      }
    }
    const find = state.dockedAt === null ? activeFind(game.content, state) : null;
    if (find === null) {
      this.podSprite?.setVisible(false);
      return;
    }
    if (!this.podSprite && this.deps.registry.sprites[POD_SPRITE]) this.podSprite = this.placeSprite(POD_SPRITE, find.x, find.y, 0);
    this.podSprite?.setVisible(true).setPosition(Math.round(find.x), Math.round(find.y)).setRotation(still ? 0 : quantizeHeading((tick / SIM_HZ) * 0.4));
  }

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
          this.raiseShip();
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

  /** The fitted modules' snap-on kits at their slots' anchors (src/render/weapon-mounts.ts `kitPlacements`). */
  private syncKits(): void {
    const { game, registry } = this.deps;
    // The ship's hull with its opened extra spots (M6-HARDPOINTS-02): a kit in one draws on its `extra-N` anchor.
    const hull = shipHull(game.content, game.state);
    const fitted = Object.entries(game.state.fit).map(([slot, instance]) => {
      const def = game.content.modules.get(game.state.modules[instance]!)!;
      return { slot, kit: def.kit, composite: hull.spriteByModule[def.id] !== undefined };
    });
    const key = `${this.shipSpriteId}|${JSON.stringify(fitted)}`;
    if (key === this.kitKey) return;
    this.kitKey = key;
    for (const k of this.kits) {
      k.sprite.destroy();
      k.base?.destroy();
    }
    this.kits = kitPlacements(this.shipMeta, fitted).flatMap((p) => {
      const km = registry.sprites[p.kit];
      if (!km) return [];
      const slotDef = hull.slots.find((x) => x.id === p.slot);
      const mount = slotDef?.mount ?? null;
      // Its parts as seated (src/render/weapon-mounts.ts `seatedKit`): the base (ring) first, so the gun draws over it.
      const seated = seatedKit(registry.sprites, p.kit, slotDef?.seat, mount);
      const image = (part: KitPart): Phaser.GameObjects.Image => this.add.image(0, 0, 'sprites', part.sprite).setOrigin(part.pivot[0] / part.size[0], part.pivot[1] / part.size[1]);
      const base = seated.base === null ? null : image(seated.base);
      // A kit that is all base (nothing turns) is drawn as its base, turning only with the hull.
      const aims = seated.gun !== null;
      const sprite = seated.gun !== null ? image(seated.gun) : base;
      if (sprite === null) return [];
      return [{ sprite, ax: p.x, ay: p.y, slot: p.slot, mount, tracks: mount !== null && game.content.combat.mounts[mount].tracks, angle: 0, drawn: 0, parkedAt: null, barrel: seated.barrel, lateral: seated.lateral, base: aims ? base : null, aims, seated }];
    });
    this.raiseShip();
    this.children.bringToTop(this.overlay);
  }

  /**
   * The player's hull to the top of the world layer, its snap-on kits over it (M6-COMBAT-01b, owner: turrets drawn on
   * top of the ship so the swivel reads): deck kits first, then the signature magic piece's near half, then fixed guns, then each base (a turret's ring, an edge mount's docked base,
   * M6-HARDPOINTS-04), then the guns on them.
   * Called wherever the hull is raised above newly made sprites; the fx graphics and the overlay are raised after.
   */
  private raiseShip(): void {
    this.children.bringToTop(this.ship);
    // Deck kits (utility modules) sit on the hull; its signature magic piece (Magitech R2b) floats over them if it is a
    // stone or a ring (a seam or spots stay set into the hull, under them), its far half back under the hull; the guns
    // come last, so no piece ever covers a gun.
    for (const k of this.kits) if (k.base === null && k.mount === null) this.children.bringToTop(k.sprite);
    this.playerFx?.raiseMagic(true);
    for (const k of this.kits) if (k.base === null && k.mount !== null) this.children.bringToTop(k.sprite);
    for (const k of this.kits) if (k.base !== null) this.children.bringToTop(k.base);
    for (const k of this.kits) if (k.base !== null) this.children.bringToTop(k.sprite);
    // A port's hangar roof stays over the hull, so a ship that flies into a bay goes in under it (M7-STATION-PILOT).
    for (const r of this.stationRigs) r.rig.raiseRoof();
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
    this.playerFx?.destroy();
    this.ship.setTexture('sprites', id);
    // Its engines and damage looks: plumes on its own exhaust anchors, under the hull (M6-SHIP-FX-01).
    this.playerFx = ShipFx.supports(meta) ? new ShipFx(this, this.fx, id, meta, this.ship, shipMagic(meta.engine!, 'ours')) : null;
    this.ship.setFrame(id).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]);
    this.raiseShip();
    this.children.bringToTop(this.overlay);
  }

  private onGameEvents(events: readonly GameEvent[]): void {
    let rocksChanged = false;
    // Hostiles your guns, missiles or spells hit in this batch: a kill among them was your shot (M7-COMBAT-FEEL).
    const yourHits = new Set<string>();
    let big: BigHit | null = null;
    // Hit feel (M7-COMBAT-OOMPH): the batch's biggest hit share and its shot's direction (the scaled hitstop and the
    // kick), the hostiles a missile struck (a HostileHit with no guns after one is that missile's), and where each hit
    // on you came from.
    let felt = { share: 0, angle: 0 };
    const missiled = new Set<string>();
    for (const e of events) if (e.type === 'MissileHit' && e.target !== 'player') missiled.add(e.target);
    const shipHitFrom = shipHitSources(events);
    let guns: readonly string[] | null = null;
    for (const e of events) {
      if (e.type === 'HostileHit') {
        yourHits.add(e.enemy);
        big = this.bigHit(e) ?? big;
        if (e.guns !== undefined && guns === null) guns = shipStats(this.deps.game.content, this.deps.game.state).weapons.map((w) => w.module);
        const hit = this.feltHit(e, missiled.has(e.enemy), guns ?? []);
        if (hit !== null && hit.share > felt.share) felt = hit;
      }
      if (e.type === 'LimbBroken' || (e.type === 'SubsystemDown' && e.ship !== 'player')) big = 'part';
      if (e.type === 'VolleyDodged') {
        this.dodgeCues.push({ at: performance.now(), side: e.side });
        this.juiceSeen.dodges++;
      }
      this.lifeEvent(e);
      if (e.type === 'DroneMined') rocksChanged = true;
      if (e.type === 'Salvaged' || e.type === 'WreckRecovered') this.syncLandmarks();
      // A trader in trouble: its hull where the call came from, heading away from the raiders (render only).
      if (e.type === 'RandomEncounter' && e.kind === 'distress' && this.deps.registry.sprites[TRADER_SPRITE]) {
        this.trader?.sprite.destroy();
        this.trader?.fx?.fx.destroy();
        const ship = this.deps.game.state.ship;
        const d = Math.hypot(e.x - ship.x, e.y - ship.y) || 1;
        const dx = (e.x - ship.x) / d;
        const dy = (e.y - ship.y) / d;
        const sprite = this.placeSprite(TRADER_SPRITE, e.x, e.y, Math.atan2(-dy, -dx));
        // Magitech R3: a civilian, so our violet fire and a wake by its maker, without the prism glint.
        this.trader = { sprite, fx: this.drivenFx(TRADER_SPRITE, sprite, 'civilian', e.x, e.y, this.deps.game.state.tick), x: e.x, y: e.y, dx, dy, tick: this.deps.game.state.tick, clearTick: null };
      }
      if (e.type === 'RandomFindTaken') this.podSprite?.setVisible(false);
      // Chapter 6: a calmed creature stays where it stopped, in its pacified art, for the rest of the visit; vaults change their art.
      if (e.type === 'EncounterResolved' && e.outcome === 'pacified') {
        const last = this.lastLead;
        const def = last === null ? undefined : this.deps.game.content.enemies.get(last.def);
        if (last && def?.pacify) this.calmed = { x: last.x, y: last.y, heading: last.heading, sprite: `${def.sprite}.pacified` };
        this.shake(1, 200);
      }
      if (e.type === 'VaultOpened') this.shake(3, 500);
      if (e.type === 'VaultSurge') this.shake(2.5, 300);
      if (e.type === 'LimbBroken') this.shake(2, 260);
      if (e.type === 'VaultOpened' || e.type === 'VaultConsolePowered' || e.type === 'VaultSurge' || e.type === 'VaultArmed' || e.type === 'EncounterResolved') this.syncNacre();
      if (e.type === 'WreckRecovered') this.shake(1, 120);
      if (e.type === 'BossPhaseChanged') this.shake(2, 260);
      if (e.type === 'LaneJumped') this.laneTransit = true;
      if (e.type === 'SectorChanged') {
        // Rebuild the world for the new sector after this frame.
        this.arrived = true;
        this.scene.restart();
        return;
      }
      if (e.type === 'EnemyDestroyed') {
        const dead = this.hostileSprites.get(e.enemy);
        if (dead) this.killJuice(dead.sprite.x, dead.sprite.y, yourHits.has(e.enemy));
        // M7-COMBAT-FEEL: a kill shakes harder than a hit (2.5 px before).
        this.shake(KILL_SHAKE.amp, KILL_SHAKE.ms);
      }
      if (e.type === 'AllyLost') {
        const lost = this.allySprites.get(e.ship);
        if (lost) this.explode(lost.x, lost.y);
        this.shake(2, 240);
      }
      if (e.type === 'AllyHit') {
        this.allyHitFrame.set(e.ship, this.frameCount);
        if (e.shield > 0) this.allyShieldHit(e.ship, e.shield);
      }
      if (e.type === 'StructureHit') this.structureHitFrame = this.frameCount;
      if (e.type === 'RamHit') this.shake(4, 420);
      if (e.type === 'GeneratorDown' || e.type === 'EscortsLaunched') this.shake(1.5, 200);
      if (e.type === 'ShipHit') this.shipHit(e.shield, e.hull, shipHitFrom.get(e) ?? null);
      if (e.type === 'ShotMissed') this.misses.set(missKey(e.shooter, e.gun, e.tick), { pass: e.pass, tick: e.tick });
      if (e.type === 'Strafed') this.strafePuff(e.side);
      if (e.type === 'ArcChained') this.spells.arc(e.cast, e.links);
      if (e.type === 'SeedBurst') {
        this.spells.burst(e.x, e.y, e.radius);
        this.shake(1.5, 180);
      }
      if (e.type === 'Folded') this.spells.fold(e.fromX, e.fromY, e.x, e.y);
      if (e.type === 'ShipDisabled') this.shake(4, 450);
      if (e.type === 'BoardingStarted' || e.type === 'EnemyDisabled') this.shake(1, 120);
      if (e.type === 'Docked') {
        this.shake(1, 140);
        this.dockHoldLeft = SHIP_ANIM.dockHoldMs;
        this.playerFx?.setDocked(1);
        const st = sectorOf(this.deps.game.content, this.deps.game.state).stations.find((x) => x.id === e.station);
        if (st) this.dockRing = { x: st.x, y: st.y, age: 0 };
      }
      if (e.type === 'Undocked') {
        this.dockHoldLeft = 0;
        this.dockDisarmed = e.station;
        this.playerFx?.setDocked(1);
      }
      if (e.type === 'ScanPulsed') this.pulseAge = 0;
      if (e.type === 'RockReleased' || e.type === 'RockDelivered') this.cradleLet = true;
      // Sold at a berth with a claw that takes rocks (M7-STATION-02, the Foundry's Hopper): the claw keeps it.
      if (e.type === 'RockDelivered') this.handRockToStation(e.station, e.resource);
      // Which rack launched each of your missiles (M7-COMBAT-HANDSON: racks launch on a press, not on a beat).
      if (e.type === 'MissileLaunched' && e.from === 'player' && e.gun !== undefined) this.missileGuns.set(e.missile, e.gun);
      // A hostile's missile leaving: its parts take the launch on its next frame (M7-SHIP-LIFE-POLISH).
      if (e.type === 'MissileLaunched' && e.from !== 'player') {
        this.hostileLaunched.add(e.from);
        // Who launched it, so its hit on you flashes the edge toward the launcher (M7-COMBAT-OOMPH); the oldest go.
        this.hostileMissileFrom.set(e.missile, e.from);
        if (this.hostileMissileFrom.size > 48) this.hostileMissileFrom.delete(this.hostileMissileFrom.keys().next().value!);
      }
      if (e.type === 'HostileHit') this.hostileShieldHit(e.enemy, e.shield, e.hull, e.deflected);
      if (e.type === 'MissileIntercepted') {
        const st = this.deps.game.state;
        const by = e.by === 'player' ? st.ship : hostileById(st, e.by);
        this.pops.push({ x: e.x, y: e.y, age: 0, colour: 0xffe1a0, from: by ? { x: by.x, y: by.y } : null });
      }
      // A missile striking a hostile draws its blast ring and debris through hit feel (M7-COMBAT-OOMPH); on you, the pop.
      if (e.type === 'MissileHit' && e.target === 'player') this.pops.push({ x: e.x, y: e.y, age: 0, colour: 0xef8269, from: null });
      if (e.type === 'VolleyFired' && e.guns.length > 0) this.volleyFx(e.guns, e.kind, e.target, e.x, e.y);
      if (e.type === 'Overheated' || e.type === 'SubsystemDown') this.shake(1, 140);
      if (e.type === 'OreExtracted') {
        rocksChanged = true;
        const rock = this.deps.game.state.asteroids.find((a) => a.id === e.asteroid);
        if (rock) for (let i = 0; i < Math.min(3, e.units); i++) this.pendingFragments.push({ x: rock.x, y: rock.y });
      }
      if (e.type === 'ModuleInstalled' || e.type === 'ModuleRemoved' || e.type === 'ShipSwitched') this.shipSpriteId = '';
      // A Falserock woke (its rock goes) or settled back (its rock returns), or one was killed (its rock is gone).
      if (e.type === 'FalserockWoke' || e.type === 'FalserockSettled' || e.type === 'EnemyDestroyed') rocksChanged = true;
      // The Quor chord field (M7-ALIEN-01): a bell struck rings out; the seam under the standing node is a new rock.
      if (e.type === 'BellStruck') this.chord.strike(e.x, e.y, this.fxClock);
      if (e.type === 'SeamShown') rocksChanged = true;
    }
    // Rocks crack a step at a time and break at the last unit (M7-PHYS-01-ROCKS), before a broken rock's sprite goes.
    for (const r of rockBreakEvents(this.deps.game.content, this.deps.game.state, events)) this.rockBroke(r);
    if (rocksChanged) this.syncRocks();
    this.syncColony();
    // A big hit holds the frame after the one that shows it (render only: the simulation keeps stepping). Scaled by the
    // biggest hit's share since M7-COMBAT-OOMPH (src/render/hit-feel.ts `feelStop`): none for small hits, 1 to 4 frames.
    const settings = { reducedMotion: this.deps.reducedMotion(), screenEffects: this.deps.screenEffects?.() ?? true };
    const stop = feelStop(this.feelStopMemory, big, felt.share, performance.now(), settings);
    this.feelStopMemory = stop.memory;
    const kick = hitKick(0, felt.angle, felt.share, settings.reducedMotion, settings.screenEffects);
    if (kick.x !== 0 || kick.y !== 0) this.feelKickAt = { at: performance.now(), angle: felt.angle, share: felt.share };
    if (stop.frames > 0) {
      this.freezePending = Math.max(this.freezePending, stop.frames);
      this.juiceSeen.hitstops++;
    }
  }

  /** What kind of big hit (railgun, plasma, crit) your fire just landed on a hostile, if any (src/render/hit-juice.ts). */
  private bigHit(e: Extract<GameEvent, { type: 'HostileHit' }>): BigHit | null {
    const { game } = this.deps;
    const enemy = hostileById(game.state, e.enemy);
    const def = enemy === null ? undefined : game.content.enemies.get(enemy.def);
    const full = def === undefined ? 0 : feelPool((def.hull + def.shield) * 1000);
    const modules = shipStats(game.content, game.state).weapons.map((w) => w.module);
    return bigHitOf(e.guns, modules, e.shield + e.hull, full);
  }

  /**
   * A hit on a hostile, felt (M7-COMBAT-OOMPH, src/render/hit-feel-fx.ts): its flash and stagger, an impact per gun at
   * the side facing the shot, a ricochet off armour and its numbers. Read from the hostile as drawn (a killing shot's
   * hostile is gone from the state by now, so its last drawn place and kind are used). Returns the hit's share and the
   * shot's direction, or null when the hostile was never drawn.
   */
  private feltHit(e: Extract<GameEvent, { type: 'HostileHit' }>, missile: boolean, modules: readonly string[]): { share: number; angle: number } | null {
    const { game } = this.deps;
    const live = hostileById(game.state, e.enemy);
    const drawn = this.hostileSprites.get(e.enemy);
    const def = game.content.enemies.get(live?.def ?? drawn?.def ?? '');
    if (!def || (!live && !drawn)) return null;
    const x = live?.x ?? drawn!.sprite.x;
    const y = live?.y ?? drawn!.sprite.y;
    const full = (def.hull + def.shield) * 1000;
    const dealt = e.shield + e.hull;
    const ship = game.state.ship;
    const angle = Math.atan2(y - ship.y, x - ship.x);
    const size = this.deps.registry.sprites[def.sprite]?.size ?? [def.collisionRadius * 2, def.collisionRadius * 2];
    const radius = Math.max(4, Math.min(def.collisionRadius, Math.ceil(Math.max(size[0], size[1]) / 2) - 3));
    const share = hitShare(dealt, full);
    const parts = hitParts(e.guns, modules, e.spell === true ? 'spell' : missile ? 'missile' : 'other', dealt, full);
    this.hitFeel.hostileHit({ id: e.enemy, x, y, radius, angle, parts, shield: e.shield, hull: e.hull, deflected: e.deflected, share }, this.deps.reducedMotion(), this.deps.damageNumbers?.() ?? true);
    return { share, angle };
  }

  /**
   * A kill (M7-COMBAT-FEEL): the explosion as before, hull chunks that drift and fade, a kick away from the blast, and
   * on your own killing shot a short bright mark. Fewer chunks under Reduce motion or with Screen effects off.
   */
  private killJuice(x: number, y: number, yours: boolean): void {
    this.explode(x, y);
    const still = this.deps.reducedMotion();
    const few = still || !(this.deps.screenEffects?.() ?? true);
    this.chunks = addChunks(this.chunks, killDebris(x, y, 0, 0, this.frameCount * 47 + Math.round(x), few));
    this.juiceSeen.chunksPeak = Math.max(this.juiceSeen.chunksPeak, this.chunks.length);
    this.juiceSeen.kills++;
    const ship = this.deps.game.state.ship;
    this.killKickAt = { at: performance.now(), angle: Math.atan2(y - ship.y, x - ship.x) };
    if (yours) {
      this.killMarks.push({ x: Math.round(x), y: Math.round(y), at: performance.now() });
      this.juiceSeen.killMarks++;
    }
  }

  /** QA (M7-COMBAT-FEEL): the juice counters and what is on screen now. */
  get juice(): { hitstops: number; frozenFrames: number; kills: number; killMarks: number; dodges: number; chunksPeak: number; chunksNow: number; marksNow: number; dodgeCuesNow: number; frozen: boolean; rocks: { steps: number; breaks: number; piecesPeak: number; lastPieces: number; cracked: number; breaksNow: number; piecesNow: number; chipsNow: number }; feel: FeelCounters & { particlesNow: number; numbersNow: number; numbersShown: readonly { target: string; kind: string; text: string; crit: boolean }[] } } {
    const rocks = { ...this.rockSeen, cracked: [...this.cracks.values()].filter((c) => c.visible > 0).length, breaksNow: this.breaks.active(this.rockClock), piecesNow: this.breaks.pieces(this.rockClock), chipsNow: this.chips.count(this.rockClock) };
    const feel = { ...this.hitFeel.seen, impacts: { ...this.hitFeel.seen.impacts }, particlesNow: this.hitFeel.particleCount, numbersNow: this.hitFeel.numberCount, numbersShown: this.hitFeel.numbersShown };
    return { ...this.juiceSeen, chunksNow: this.chunks.length, marksNow: this.killMarks.length, dodgeCuesNow: this.dodgeCues.length, frozen: this.freezeLeft > 0, rocks, feel };
  }

  /**
   * The ship readies to dock (M6-SHIP-ANIM-01, presentation only): inside a station's dock radius and slow, it folds
   * its clamps and forks; after undocking (or starting a scene inside the radius) it stays open until it has left it.
   */
  private dockTarget(speed: number): number {
    const { game } = this.deps;
    const ship = game.state.ship;
    const near = sectorOf(game.content, game.state).stations.find((st) => Math.hypot(ship.x - st.x, ship.y - st.y) <= st.dockRadius);
    if (!this.dockSeen) {
      this.dockSeen = true;
      this.dockDisarmed = near?.id ?? null;
    }
    if (this.dockDisarmed !== null && near?.id !== this.dockDisarmed) this.dockDisarmed = null;
    if (!near || near.id === this.dockDisarmed) return 0;
    return speed <= SHIP_ANIM.dockReadySpeed && ship.throttle < 0.05 ? 1 : 0;
  }

  /**
   * A hostile hit (M6-SHIELD-01): its shield's share lights an impact patch on its bubble facing you (sized by the hit);
   * a hit its shield wall soaked lights the wall; armour turning a hit aside glints on the plate and sparks glance off.
   */
  private hostileShieldHit(id: string, shield: number, hull: number, deflected: number): void {
    const { game } = this.deps;
    const enemy = hostileById(game.state, id);
    if (!enemy) return;
    const def = game.content.enemies.get(enemy.def)!;
    const toward = Math.atan2(game.state.ship.y - enemy.y, game.state.ship.x - enemy.x);
    if (shield > 0) this.shields.impact(id, toward, impactSize(shield, def.shield * 1000));
    else if (hull > 0 && wallUp(def, enemy, game.state.tick)) this.shields.impact(`${id}#wall`, toward, 'medium');
    if (deflected > 0 && enemy.shield <= 0) {
      const size = this.deps.registry.sprites[def.sprite]?.size ?? [def.collisionRadius * 2, def.collisionRadius * 2];
      this.shields.glance(id, enemy.x, enemy.y, toward, Math.max(4, Math.min(def.collisionRadius, Math.ceil(Math.max(size[0], size[1]) / 2) - 3)));
    }
  }

  /** An allied freighter's shield hit (M6-SHIELD-01): a patch on its bubble facing the nearest hostile. */
  private allyShieldHit(id: string, shield: number): void {
    const { game } = this.deps;
    const ally = alliesHere(game.content, game.state).find((a) => a.ship.id === id);
    if (!ally) return;
    const foe = hostiles(game.state).map((h) => ({ h, d: Math.hypot(h.x - ally.ship.x, h.y - ally.ship.y) })).sort((a, b) => a.d - b.d)[0];
    const toward = foe ? Math.atan2(foe.h.y - ally.ship.y, foe.h.x - ally.ship.x) : (this.frameCount % 8) * (Math.PI / 4);
    this.shields.impact(id, toward, impactSize(shield, ally.shieldMax * 1000));
  }

  /**
   * A hit on your ship (M6-FEEL-01), rate-limited in real time: the shield's share lights an impact patch on the
   * bubble on the shooter's side (M6-SHIELD-01, sized by the hit); the hull's share throws sparks off the side it came
   * from, with the flash and a small shake (those two are off with Reduce motion), and plating, if fitted, glints and
   * turns sparks aside.
   */
  private shipHit(shield: number, hull: number, from: ShipHitSource | null): void {
    const state = this.deps.game.state;
    if (state.dockedAt !== null) return;
    const now = performance.now();
    const ship = state.ship;
    // Where it came from (M7-COMBAT-OOMPH): the hostile that launched the missile or whose shot landed, else the nearest.
    const by = from?.missile !== undefined ? this.hostileMissileFrom.get(from.missile) : from?.shooter;
    const shooter = by === undefined ? null : hostileById(state, by);
    const foe = hostiles(state)
      .map((h) => ({ h, d: Math.hypot(h.x - ship.x, h.y - ship.y) }))
      .sort((a, b) => a.d - b.d)[0];
    const src = shooter ? { x: shooter.x, y: shooter.y } : foe ? { x: foe.h.x, y: foe.h.y } : null;
    const toward = src !== null && (src.x !== ship.x || src.y !== ship.y) ? Math.atan2(src.y - ship.y, src.x - ship.x) : null;
    // Its size against your whole shield and hull: the edge flash toward the shooter and the shake scale with it.
    this.speedShare();
    const share = playerShare(shield + hull, this.topSpeed.hullMax * 1000, this.topSpeed.shieldMax * 1000);
    if (toward !== null && shield + hull > 0) this.hitFeel.playerHit(toward, share, hull > 0);
    const shake = hitShake(share, hull > 0, this.deps.screenEffects?.() ?? true);
    if (shake !== null && hull <= 0) this.shake(shake.amp, shake.ms);
    if (shield > 0 && now - this.lastShieldPulseAt >= SHIELD_PULSE_GAP_MS) {
      this.lastShieldPulseAt = now;
      const stats = shipStats(this.deps.game.content, state);
      this.shields.impact('player', toward ?? (this.frameCount % 8) * (Math.PI / 4), impactSize(shield, stats.shieldMax * 1000));
    }
    if (hull > 0 && state.combat.shield <= 0 && shipStats(this.deps.game.content, state).defences.armourPermille > 0) {
      this.shields.glance('player', ship.x, ship.y, toward ?? 0, Math.max(6, Math.ceil(Math.max(this.shipMeta.size[0], this.shipMeta.size[1]) / 2) - 3));
    }
    if (hull > 0 && now - this.lastHullSparkAt >= HULL_SPARK_GAP_MS) {
      this.lastHullSparkAt = now;
      // The hull's own jolt (M6-SHIP-ANIM-01): a pixel of knock-back away from the shooter and its parts' hit pose.
      this.pendingHitFrom = toward ?? (this.frameCount % 8) * (Math.PI / 4);
      if (shake !== null) this.shake(shake.amp, shake.ms);
      this.shipFlashLeft = 90;
      this.hullSparks(toward);
    }
  }

  /** Hull sparks: a hot pop on the hull edge facing the shot and a fan of sparks thrown back out of it (fixed pattern). */
  private hullSparks(toward: number | null): void {
    const ship = this.deps.game.state.ship;
    const a0 = toward ?? (this.frameCount % 8) * (Math.PI / 4);
    const r = Math.max(6, Math.ceil(Math.max(this.shipMeta.size[0], this.shipMeta.size[1]) / 2) - 3);
    const x = ship.x + Math.cos(a0) * r;
    const y = ship.y + Math.sin(a0) * r;
    this.pops.push({ x, y, age: 0, colour: 0xef8269, from: null });
    const n = this.deps.reducedMotion() ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i - (n - 1) / 2) * 0.38;
      const speed = 55 + ((this.frameCount * 11 + i * 23) % 50);
      this.debris.push({ x, y, age: 0, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 0.24 + (i % 3) * 0.06, size: i % 3 === 0 ? 2 : 1, colour: i % 2 ? 0xffe1a0 : i % 3 ? 0xffffff : 0xef8269 });
    }
  }

  private shake(amp: number, ms: number): void {
    if (amp >= this.shakeAmp || this.shakeLeft <= 0) this.shakeAmp = amp;
    this.shakeLeft = Math.max(this.shakeLeft, ms);
  }

  /** A dashed circle (dash count from the radius), rotating by `turn` (0..1). */
  private dashedRing(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, colour: number, alpha: number, turn = 0): void {
    const dashes = Math.max(16, Math.floor(r / 6));
    g.lineStyle(1, colour, alpha);
    for (let i = 0; i < dashes; i += 2) {
      const a0 = (i / dashes + turn) * Math.PI * 2;
      const a1 = ((i + 1) / dashes + turn) * Math.PI * 2;
      g.lineBetween(Math.round(x + Math.cos(a0) * r), Math.round(y + Math.sin(a0) * r), Math.round(x + Math.cos(a1) * r), Math.round(y + Math.sin(a1) * r));
    }
  }

  /**
   * A small two-pixel health bar: hull in its colour over a dark back, shield as a line above it (`ward`: violet on an
   * ally's since Magitech R3, matching the HUD's ward bar; a hostile wing's keeps its teal line).
   */
  private bar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, hull: number, shield: number | null, colour: number, ward = 0x74c5b3, chip?: { readonly hull: number; readonly shield: number | null }): void {
    g.fillStyle(0x080d19, 0.85).fillRect(x - 1, y - 1, w + 2, shield === null ? 4 : 6);
    const hw = Math.max(0, Math.round(w * hull));
    // The chip (M7-COMBAT-OOMPH): the pale run between the bar now and where it stood before the last hits.
    if (chip !== undefined) {
      const cw = Math.max(hw, Math.round(w * chip.hull));
      if (cw > hw) g.fillStyle(0xffd6a8, 1).fillRect(x + hw, y + (shield === null ? 0 : 2), cw - hw, 2);
    }
    g.fillStyle(colour, 1).fillRect(x, y + (shield === null ? 0 : 2), hw, 2);
    if (shield !== null) {
      const sw = Math.max(0, Math.round(w * shield));
      const cw = chip?.shield == null ? sw : Math.max(sw, Math.round(w * chip.shield));
      if (cw > sw) g.fillStyle(0xc2f1da, 1).fillRect(x + sw, y, cw - sw, 1);
      g.fillStyle(ward, 1).fillRect(x, y, sw, 1);
    }
  }

  /** One hostile's telegraphs, fire and phase mechanics (lead or wing). */
  /**
   * The player's guns (M6-COMBAT-01): each fitted gun in reach and inside its mount's arc (the domain's `gunBearings`)
   * fires on its own cadence (`firesOn` with the combat step's stagger), from its muzzle (the kit's barrel tip on its
   * slot's anchor, turned as the kit is drawn), in the "ours" look: teal-edged dashes with a solid trail, teal-edged
   * beams, a pale muzzle cross. Since M7-COMBAT-PROJECTILES every shot in flight (both sides) is drawn from the
   * simulation first (`drawShots`), and this draws the guns' muzzle effects.
   */
  private drawPlayerGuns(g: Phaser.GameObjects.Graphics, sx: number, sy: number, heading: number): void {
    this.drawShots(g, sx, sy, heading);
    const { game } = this.deps;
    const state = game.state;
    const stats = shipStats(game.content, state);
    const mounts = weaponMounts(this.shipMeta, stats.weapons.map((w) => w.slot));
    if (game.aim !== null) {
      // Manual aim (M7-COMBAT-ACTIVE, src/domain/aim.ts): each gun the domain has firing shoots toward the reticle: at
      // the hostile it is on (its shield, its misses, as the auto-aim draws them), or on into open space to its range.
      // An Auto gun (M7-COMBAT-FIREMODES) shoots at its own target, which is never null while it fires.
      if (state.dockedAt !== null) return;
      for (const m of pilotGuns(game.content, state, stats, game.aim, gunsLive(state))) {
        if (!m.firing) continue;
        if (m.target === null) this.drawGunFire(g, m.weapon, m.index, mounts[m.index]!, sx, sy, heading, null, game.aim.x, game.aim.y);
        else {
          const land = this.shotLands(m.target.id, sx, sy);
          this.drawGunFire(g, m.weapon, m.index, mounts[m.index]!, sx, sy, heading, m.target, land?.x ?? m.target.x, land?.y ?? m.target.y);
        }
      }
      return;
    }
    const aimed = this.autoAimed();
    if (!aimed) return;
    // Shots that land stop on its shield while it holds (M6-SHIELD-01); misses fly past the hull (M6-COMBAT-04).
    const land = this.shotLands(aimed.id, sx, sy);
    const bearings = gunBearings(game.content, stats, state.ship, aimed.x, aimed.y, Math.hypot(aimed.x - state.ship.x, aimed.y - state.ship.y));
    stats.weapons.forEach((w, i) => {
      const b = bearings[i]!;
      if (!b.inRange || !b.inArc) return;
      this.drawGunFire(g, w, i, mounts[i]!, sx, sy, heading, aimed, land?.x ?? aimed.x, land?.y ?? aimed.y);
    });
  }

  /**
   * The manual-aim reticle at the aim point (src/render/aim-reticle.ts): an arm per weapon group, lit when its guns can
   * bear, slate when they cannot, coral when held but blocked, pale while firing; the centre coral on a hostile in reach.
   * Not drawn under Auto or while docked.
   */
  private drawAimReticle(g: Phaser.GameObjects.Graphics): void {
    const { game } = this.deps;
    const state = game.state;
    if (game.aim === null || state.dockedAt !== null) return;
    const view = reticleView(game.content, state, game.aim);
    const x = Math.round(view.x);
    const y = Math.round(view.y);
    // B. Aim stick: a dotted line from the ship to the aim, violet while a gun can bear that way, grey where none can.
    if (this.deps.aimLine?.() === true) {
      const bears = view.marks.some((m) => m.group !== 'missiles' && m.bearing > 0);
      const colour = bears ? RETICLE_COLOURS.bears : RETICLE_COLOURS.cannot;
      for (const d of aimLineDots(state.ship.x, state.ship.y, view.x, view.y)) {
        g.fillStyle(RETICLE_COLOURS.rim, 1).fillRect(d.x - 1, d.y - 1, 3, 3);
        g.fillStyle(colour, 1).fillRect(d.x, d.y, 1, 1);
      }
    }
    for (const r of reticleRects(view.marks, view.on !== null, view.auto)) g.fillStyle(r.colour, 1).fillRect(x + r.x, y + r.y, r.w, r.h);
  }

  /** The auto-aim's target: the selected hostile while FIRE is on, the guns live and the ship in flight; never under manual aim. */
  private autoAimed(): EnemyState | null {
    const { game } = this.deps;
    const state = game.state;
    return game.aim === null && state.combat.firing && state.dockedAt === null && gunsLive(state) ? hostileById(state, state.target) : null;
  }

  /**
   * One player gun's fire this frame, at its muzzle: the conjure, the flash and light on the ticks a shot leaves (on its
   * cadence, a lance on its beat, src/domain/shots.ts `shotOn`), and a cannon's blast. The shots themselves fly in the
   * simulation and are drawn from it (`drawShots`, M7-COMBAT-PROJECTILES); this draws nothing in flight.
   */
  private drawGunFire(g: Phaser.GameObjects.Graphics, w: FittedWeapon, i: number, mount: { readonly x: number; readonly y: number }, sx: number, sy: number, heading: number, aimed: EnemyState | null, toX: number, toY: number): void {
    const state = this.deps.game.state;
    const style = tracerStyle(w.module);
    const muzzle = this.playerMuzzle(w.slot, mount, heading);
    const mx = sx + Math.round(muzzle.x);
    const my = sy + Math.round(muzzle.y);
    const tx = Math.round(aimed?.x ?? toX);
    const ty = Math.round(aimed?.y ?? toY);
    const fired = (ticksAgo: number): boolean => (w.def.missile !== null ? firesOn(w.def, state.tick - ticksAgo, i * GUN_STAGGER) : shotOn(w.def, state.tick - ticksAgo, i * GUN_STAGGER));
    // Your own fire, a little bigger and brighter than anything shot at you (M6-COMBAT-03, src/render/weapon-fx.ts `shotScale`).
    const scale = shotScale('player', w.def.cadenceTicks >= 30 || style.kind === 'missile');
    // Magitech R1: every gun but a missile pod conjures its pyramid on the muzzle while it fires (drawConjures).
    if (style.kind !== 'missile') this.markConjure(w.slot, mount, fired(0));
    if (fired(0) || fired(1)) {
      drawFlash(g, 'ours', mx, my, scale.flash, true);
      this.light(mx, my, scale.light, 0.8);
    }
    if (style.kind !== 'missile') this.drawBlast(g, w, i, mx, my, heading, tx, ty);
  }

  /**
   * Every gun shot in flight (M7-COMBAT-PROJECTILES, src/render/projectiles.ts), both sides, from the simulation's own
   * record of it, where it is this frame between ticks: a hit flying onto its target (vanishing on it as it lands), a
   * miss passing beside, over or under and flying on to its gun's reach, fading. Ours in each gun's own look, a little
   * bigger and brighter (`shotScale`); theirs the coral (or a faction's magic) diamond with a broken trail. A shot
   * leaving its gun eases from the drawn barrel tip onto its line, and flashes at the muzzle as it leaves.
   */
  private drawShots(g: Phaser.GameObjects.Graphics, sx: number, sy: number, heading: number): void {
    const { game } = this.deps;
    const state = game.state;
    const shots = state.systems.shots;
    if (shots.length === 0) return;
    const still = this.deps.reducedMotion();
    const t = state.tick - 1 + this.shotAlpha;
    const stats = shipStats(game.content, state);
    const playerRadius = game.content.hulls.get(state.hullId)?.collisionRadius ?? 14;
    const mounts = weaponMounts(this.shipMeta, stats.weapons.map((w) => w.slot));
    for (const shot of shots) {
      const ours = shot.from === 'player';
      let live: { x: number; y: number; radius: number } | null = null;
      if (shot.hit) {
        if (shot.target === 'player') live = { x: sx, y: sy, radius: playerRadius };
        else {
          const e = hostileById(state, shot.target);
          if (e !== null) live = { x: Math.round(e.x), y: Math.round(e.y), radius: game.content.enemies.get(e.def)?.collisionRadius ?? 10 };
        }
      }
      // The drawn muzzle less the hardpoint the simulation fired from, while the shooter is still there to ask.
      let ease: { x: number; y: number } | null = null;
      let look: ShotLook;
      if (ours) {
        const w = stats.weapons[shot.gun];
        const style = tracerStyle(shot.weapon);
        const scale = shotScale('player', (w?.def.cadenceTicks ?? 0) >= 30);
        look = { kind: style.shot, colour: style.colour, core: style.core, trail: style.trail + scale.boltBonus * 2, side: SIDE_LOOKS.ours, rimmed: scale.rimmed };
        if (w !== undefined && t - shot.firedTick < SHOT_EASE_TICKS) {
          const muzzle = this.playerMuzzle(w.slot, mounts[shot.gun]!, heading);
          const at = playerLaunchPoint(game.content, state, w.slot);
          ease = { x: sx + muzzle.x - at.x, y: sy + muzzle.y - at.y };
        }
      } else {
        const def = game.content.enemies.get(shot.weapon);
        const magic = def === undefined ? null : hostileMagic(def.faction);
        const side = magic === null ? SIDE_LOOKS.theirs : MAGIC_SHOT_LOOKS[magic];
        look = hostileShotLook(side, magic === null ? HOSTILE_CORE : MAGIC_SHOT_LOOKS[magic].core, def?.boss != null ? 18 : 14);
        const e = hostileById(state, shot.from);
        if (e !== null && def !== undefined && t - shot.firedTick < SHOT_EASE_TICKS) {
          const bearing = relativeBearing(e.heading, e.x, e.y, shot.tx, shot.ty);
          const muzzle = this.hostileMuzzle(e, def, bearing, Math.floor(shot.firedTick / HOSTILE_BOLT_EVERY));
          const at = hostileLaunchPoint(game.content, def, e, shot.tx, shot.ty, shot.firedTick);
          ease = { x: Math.round(e.x) + Math.round(muzzle.x) - at.x, y: Math.round(e.y) + Math.round(muzzle.y) - at.y };
        }
      }
      const head = shotHead(shot, t, live, ease);
      if (head === null) continue;
      const frames = shotFrames(look.kind);
      const frame = shotFrame(this.fxClock, frames, still, Number(shot.id.slice(5)) % frames);
      const target = head.layer === 'under' ? this.underShots : g;
      const hx = Math.round(head.x);
      const hy = Math.round(head.y - head.lift);
      if (head.lift > 1) drawBoltShadow(g, Math.round(head.x - head.ux * 6), Math.round(head.y - head.uy * 6), Math.round(head.x), Math.round(head.y), 1, 1);
      for (const p of shotPixels(look, hx, hy, head.ux, head.uy, head.flown, frame, head.alpha)) target.fillStyle(p.colour, p.alpha).fillRect(p.x, p.y, p.w, p.h);
      // Leaving the gun: a flash at the muzzle (yours is drawn at the gun by drawGunFire) and a short-lived light.
      const age = t - shot.firedTick;
      if (!ours && age < 2) {
        const def = game.content.enemies.get(shot.weapon);
        const scale = shotScale('hostile', false, def?.boss != null);
        const x0 = Math.round(shot.x + (ease?.x ?? 0));
        const y0 = Math.round(shot.y + (ease?.y ?? 0));
        drawFlash(g, 'theirs', x0, y0, scale.flash, false, look.side);
        this.light(x0, y0, scale.light, 0.7);
      }
      if (look.kind === 'blob' || look.kind === 'orb') this.light(hx, hy, look.kind === 'blob' ? 22 : 12, 0.5 * head.alpha);
    }
  }

  /** A player gun fired on the selected hostile this frame (`shot`: on the tick a round leaves): its conjure grows. */
  private markConjure(slot: string, mount: { readonly x: number; readonly y: number }, shot: boolean): void {
    const c = this.conjures.get(slot);
    if (c) {
      c.firing = true;
      c.shot ||= shot;
      c.mount = { x: mount.x, y: mount.y };
    } else this.conjures.set(slot, { level: 0, firing: true, shot, mount: { x: mount.x, y: mount.y } });
  }

  /**
   * The conjured shapes (Magitech R1, docs/adr/0003-magitech-direction.md): a small wireframe tetrahedron just past each
   * firing gun's barrel tip (src/render/magic-shapes.ts `conjureSeat`; about 5 px across since 2026-12-08), turning in 3D and breathing; it grows in as the gun starts, flashes a tone brighter on
   * each shot and shrinks out after the burst. Ours glint with a prism pixel; hostile magic (red, green) is drawn with
   * an edge missing and no glint. Shots leave the muzzle through it. Reduce motion: it neither turns nor breathes.
   */
  private drawConjures(sx: number, sy: number, heading: number, delta: number): void {
    const state = this.deps.game.state;
    const dt = this.deps.isPaused() ? 0 : delta;
    const still = this.deps.reducedMotion();
    const now = this.fxClock;
    const ax = still ? 0.6 : now * CONJURE.spinX;
    const ay = still ? 0.9 : now * CONJURE.spinY;
    for (const [slot, c] of this.conjures) {
      c.level = stepConjure(c.level, c.firing && state.dockedAt === null, dt);
      const shot = c.shot;
      c.firing = false;
      c.shot = false;
      if (c.level <= 0) {
        this.conjures.delete(slot);
        continue;
      }
      if (!this.ship.visible) continue;
      const muzzle = this.playerMuzzle(slot, c.mount, heading);
      const kit = this.kits.find((k) => k.slot === slot);
      const a = kit ? heading + kit.drawn : heading;
      const size = conjureSize(c.level, now, still, CONJURE.size);
      // Seated just past the barrel tip at its largest size, so it never covers the gun (owner 2026-12-08).
      const seat = conjureSeat(sx + muzzle.x, sy + muzzle.y, a, CONJURE.size + CONJURE.pulse);
      drawConjure(this.plotOverlay, seat.x, seat.y, size, ax, ay, 'ours', shot, Math.sin(now / 150) > 0.3);
    }
    for (const [id, c] of this.hostileConjures) {
      const enemy = hostileById(state, id);
      c.level = enemy === null ? 0 : stepConjure(c.level, c.firing, dt);
      const shot = c.shot;
      c.firing = false;
      c.shot = false;
      if (c.level <= 0 || enemy === null) {
        this.hostileConjures.delete(id);
        continue;
      }
      const size = conjureSize(c.level, now, still, CONJURE.hostileSize);
      const seat = conjureSeat(Math.round(enemy.x) + c.ox, Math.round(enemy.y) + c.oy, c.angle, CONJURE.hostileSize + CONJURE.pulse);
      drawConjure(this.plotOverlay, seat.x, seat.y, size, -ax, ay, c.kind, shot, false);
    }
  }

  /**
   * STRAFE (M6-COMBAT-04): a burst of pale gas from the side thrusters opposite the kick (they push the hull the other
   * way). Particles in the shared budget; fewer with reduced motion.
   */
  private strafePuff(side: 'left' | 'right'): void {
    const ship = this.deps.game.state.ship;
    const s = side === 'right' ? -1 : 1;
    const dx = Math.cos(ship.heading) * s;
    const dy = Math.sin(ship.heading) * s;
    const count = this.deps.reducedMotion() ? 3 : 7;
    for (let k = 0; k < count; k++) {
      const along = (k - (count - 1) / 2) * 3;
      const spread = ((k * 7) % 5 - 2) / 10;
      this.fx.emit({ x: ship.x + dx * 8 - dy * along, y: ship.y + dy * 8 + dx * along, vx: ship.vx * 0.6 + (dx - dy * spread) * 60, vy: ship.vy * 0.6 + (dy + dx * spread) * 60, age: 0, life: 0.22 + (k % 3) * 0.05, size: 2, colours: [0xd7e0de, 0xa7bbc4, 0x70889a], grow: true });
    }
  }

  /** Is this gun a cannon (a round or a slug: autocannon, ion, railgun), and a heavy one (M6-COMBAT-05)? Null for beams and missiles. */
  private cannonOf(w: FittedWeapon): { heavy: boolean } | null {
    const style = tracerStyle(w.module);
    if (style.kind === 'missile' || style.kind === 'lance' || (style.beam && style.kind !== 'rail')) return null;
    return { heavy: w.def.cadenceTicks >= 24 };
  }

  /** The angle a gun's barrel points (its drawn kit), else straight at the target. */
  private barrelAngle(slot: string, heading: number, mx: number, my: number, tx: number, ty: number): number {
    const kit = this.kits.find((k) => k.slot === slot);
    return kit ? heading + kit.drawn : Math.atan2(tx - mx, -(ty - my));
  }

  /** A cannon's blast at its muzzle for the few ticks after each round (src/render/muzzle-blast.ts). */
  private drawBlast(g: Phaser.GameObjects.Graphics, w: FittedWeapon, i: number, mx: number, my: number, heading: number, tx: number, ty: number): void {
    const cannon = this.cannonOf(w);
    if (cannon === null) return;
    const tick = this.deps.game.state.tick;
    const since = Array.from({ length: blastTicks(cannon.heavy) }, (_, t) => t).find((t) => firesOn(w.def, tick - t, i * GUN_STAGGER));
    if (since === undefined) return;
    const pixels = muzzleBlast(since, this.barrelAngle(w.slot, heading, mx, my, tx, ty), cannon.heavy, tick - since + i * 31, this.deps.reducedMotion());
    for (const p of pixels) g.fillStyle(p.colour, 1).fillRect(mx + p.x, my + p.y, p.size, p.size);
  }

  /** Your most recent cannon round on the selected hostile within its blast: ticks since, the barrel's angle, heavy or not. */
  private latestCannonShot(): { since: number; angle: number; heavy: boolean } | null {
    const { game } = this.deps;
    const state = game.state;
    const stats = shipStats(game.content, state);
    // Manual aim: the guns the domain has firing toward the reticle (src/domain/aim.ts); else the auto-aim's target.
    const manual = game.aim !== null && state.dockedAt === null ? pilotGuns(game.content, state, stats, game.aim, gunsLive(state)) : null;
    const aimed = manual === null ? this.autoAimed() : null;
    if (manual === null && aimed === null) return null;
    const ax = aimed?.x ?? game.aim?.x ?? state.ship.x;
    const ay = aimed?.y ?? game.aim?.y ?? state.ship.y;
    const bearings = aimed === null ? null : gunBearings(game.content, stats, state.ship, aimed.x, aimed.y, Math.hypot(aimed.x - state.ship.x, aimed.y - state.ship.y));
    let best: { since: number; angle: number; heavy: boolean } | null = null;
    stats.weapons.forEach((w, i) => {
      const b = bearings?.[i];
      const cannon = this.cannonOf(w);
      const fires = manual !== null ? manual[i]!.firing : b !== undefined && b.inRange && b.inArc;
      if (!fires || cannon === null) return;
      const since = [0, 1].find((t) => firesOn(w.def, state.tick - t, i * GUN_STAGGER));
      if (since === undefined || (best !== null && best.since <= since && (best.heavy || !cannon.heavy))) return;
      best = { since, angle: this.barrelAngle(w.slot, state.ship.heading, state.ship.x, state.ship.y, ax, ay), heavy: cannon.heavy };
    });
    return best;
  }

  /** Ticks since one of your guns last fired on the selected hostile (0 or 1), or null when none fired that recently. */
  private playerShotAge(): number | null {
    const { game } = this.deps;
    const state = game.state;
    if (game.aim !== null) {
      // Aim per gun (M7-COMBAT-FIREMODES): the Auto guns firing on their own at it.
      let best: number | null = null;
      for (const m of this.autoFiring()) for (const t of [0, 1]) if (firesOn(m.weapon.def, state.tick - t, m.index * GUN_STAGGER) && (best === null || t < best)) best = t;
      return best;
    }
    const aimed = this.autoAimed();
    if (aimed === null) return null;
    const stats = shipStats(game.content, state);
    const bearings = gunBearings(game.content, stats, state.ship, aimed.x, aimed.y, Math.hypot(aimed.x - state.ship.x, aimed.y - state.ship.y));
    let best: number | null = null;
    stats.weapons.forEach((w, i) => {
      const b = bearings[i]!;
      if (!b.inRange || !b.inArc) return;
      for (const t of [0, 1]) if (firesOn(w.def, state.tick - t, i * GUN_STAGGER) && (best === null || t < best)) best = t;
    });
    return best;
  }

  /** Are any of your guns firing on the selected hostile now (firing, live, and at least one in reach and in arc)? */
  private gunsOnTarget(): boolean {
    const { game } = this.deps;
    const state = game.state;
    // Aim per gun (M7-COMBAT-FIREMODES): the lock shows the Auto guns firing on their own; the reticle shows the rest.
    if (game.aim !== null) return this.autoFiring().length > 0;
    const aimed = this.autoAimed();
    if (aimed === null) return false;
    const stats = shipStats(game.content, state);
    return gunBearings(game.content, stats, state.ship, aimed.x, aimed.y, Math.hypot(aimed.x - state.ship.x, aimed.y - state.ship.y)).some((b) => b.inRange && b.inArc);
  }

  /** Under Aim per gun, the Auto guns firing on their own this tick (M7-COMBAT-FIREMODES); none under All automatic. */
  private autoFiring(): ReturnType<typeof pilotGuns> {
    const { game } = this.deps;
    const state = game.state;
    if (game.aim === null || state.dockedAt !== null) return [];
    return pilotGuns(game.content, state, shipStats(game.content, state), game.aim, gunsLive(state)).filter((m) => m.mode === 'auto' && m.firing);
  }

  /** The lock-on reticle round a selected hostile at (tx, ty), radius r (src/render/lock-reticle.ts). */
  private drawLock(g: Phaser.GameObjects.Graphics, tx: number, ty: number, r: number, hostile: boolean): void {
    const still = this.deps.reducedMotion();
    const firing = this.gunsOnTarget();
    const age = firing ? this.playerShotAge() : null;
    const stroke = (segs: readonly Segment[], width: number, colour: number): void => {
      g.lineStyle(width, colour, 1);
      for (const s of segs) g.lineBetween(tx + s.x0, ty + s.y0, tx + s.x1, ty + s.y1);
    };
    // Coral for a hostile (theirs), steel for one that is not after you (a patrol, a resting creature).
    stroke(brackets(r, snapFor(age, still)), 1, hostile ? 0xef8269 : 0xa7bbc4);
    // Our lock: violet notches (Magitech R3; teal before), pale on the tick a shot leaves. Under manual aim they give
    // way while the reticle is on or near it (its arms run on the same axes; the corner brackets stay).
    if (notchesShown(this.deps.game.aim, tx, ty, r, RETICLE_REACH)) {
      stroke(lockNotches(r), 1, age === 0 && !still ? OUR_MARKS.notchFlash : OUR_MARKS.notch);
      g.fillStyle(OUR_MARKS.notch, 1).fillRect(tx - 1, ty - r - 6, 3, 2);
    }
    if (firing) {
      // Firing: a second, inner pair of notch strokes (solid; with Reduce motion this is the only firing mark).
      stroke(firingMarks(r), 1, OUR_MARKS.firing);
    }
  }

  /** A short ochre tick beyond each of your parked guns, across its line of fire at the arc's edge (bright, then steady). */
  private drawGunLimits(g: Phaser.GameObjects.Graphics): void {
    const state = this.deps.game.state;
    if (state.dockedAt !== null) return;
    for (const k of this.kits) {
      if (k.parkedAt === null || !k.sprite.visible) continue;
      const colour = edgeTickColour(this.time.now - k.parkedAt);
      if (colour === null) continue;
      const a = k.sprite.rotation;
      const ux = Math.sin(a);
      const uy = -Math.cos(a);
      // Five whole pixels across the line of fire just past the muzzle (a stop), and one more out along it, each on a
      // dark rim so the tick reads over a pale moon or nebula as well as black space.
      const d = k.barrel + 3;
      const cx = k.sprite.x + ux * d - uy * k.lateral;
      const cy = k.sprite.y + uy * d + ux * k.lateral;
      const dots = [-2, -1, 0, 1, 2].map((t) => [Math.round(cx - uy * t), Math.round(cy + ux * t)] as const);
      dots.push([Math.round(cx + ux * 3), Math.round(cy + uy * 3)]);
      g.fillStyle(EDGE_TICK_RIM, 1);
      for (const [x, y] of dots) g.fillRect(x - 1, y - 1, 3, 3);
      g.fillStyle(colour, 1);
      for (const [x, y] of dots) g.fillRect(x, y, 1, 1);
    }
  }

  /**
   * A volley let go (M7-COMBAT-STYLES, Charge and release): a tracer from each gun that fired to where it lands and a
   * ring there, brighter and with a kick for a full one. Render only; the hits were judged in the combat step.
   */
  private volleyFx(guns: readonly number[], kind: 'light' | 'early' | 'full', target: string | null, x: number, y: number): void {
    const game = this.deps.game;
    const state = game.state;
    const stats = shipStats(game.content, state);
    const mounts = weaponMounts(this.shipMeta, stats.weapons.map((w) => w.slot));
    const foe = target === null ? null : hostileById(state, target);
    const at = foe ?? { x, y };
    const heading = state.ship.heading;
    for (const i of guns) {
      const w = stats.weapons[i];
      const mount = mounts[i];
      if (w === undefined || mount === undefined) continue;
      const muzzle = this.playerMuzzle(w.slot, mount, heading);
      this.pops.push({ x: at.x, y: at.y, age: 0, colour: kind === 'full' ? 0xfff0b0 : 0xffc98a, from: { x: state.ship.x + muzzle.x, y: state.ship.y + muzzle.y } });
    }
    if (kind === 'full') this.shake(2, 160);
  }

  /** A player gun's muzzle as an offset from the ship's pivot: its kit's barrel tip, else its mount's anchor. */
  private playerMuzzle(slot: string, mount: { readonly x: number; readonly y: number }, heading: number): { x: number; y: number } {
    const kit = this.kits.find((k) => k.slot === slot);
    return kit ? muzzleOffset(kit.ax, kit.ay, heading, heading + kit.drawn, kit.barrel, kit.lateral) : rotateAnchor(mount.x, mount.y, heading);
  }

  /** Each hostile gun kit's arcs by def and anchor (M6-COMBAT-05), worked out once. */
  private readonly hostileArcCache = new Map<string, readonly ArcDef[]>();

  /**
   * The arcs a hostile's gun kit on anchor (ax, ay) is drawn inside: its mount kind's base arcs widened to where that
   * hardpoint clears its hull (the hull it flies, found by sprite), as yours are; the kind's arcs off a known hardpoint.
   */
  private hostileGunArcs(def: EnemyDef, ax: number, ay: number): readonly ArcDef[] {
    const key = `${def.id}@${ax},${ay}`;
    let arcs = this.hostileArcCache.get(key);
    if (arcs === undefined) {
      const hull = [...this.deps.game.content.hulls.values()].find((h) => h.sprite === def.sprite);
      const slot = hull?.slots.find((x) => x.type === 'weapon' && x.at !== undefined && x.at[0] === ax && x.at[1] === ay);
      arcs = slot?.clear === undefined ? def.arcs : gunArcs(this.deps.game.content.combat, def.mount.kind, slot.clear);
      this.hostileArcCache.set(key, arcs);
    }
    return arcs;
  }

  /** A hostile gun's muzzle as an offset from its pivot: the gun kit's tip on the anchor firing on `beat`, else the anchor. */
  private hostileMuzzle(enemy: EnemyState, def: EnemyDef, bearing: number, beat: number): { x: number; y: number } {
    const meta = this.deps.registry.sprites[def.sprite];
    const eh = quantizeHeading(enemy.heading);
    const kits = this.hostileSprites.get(enemy.id)?.kits ?? [];
    const hull = [...this.deps.game.content.hulls.values()].find((h) => h.sprite === def.sprite);
    const clears = hull?.slots.filter((x) => x.type === 'weapon').map((x) => x.clear) ?? [];
    const anchor = meta ? hostileGunAnchor(meta, def.mount.kind, bearing, beat, clears) : { x: 0, y: 0 };
    const kit = kits.find((x) => x.ax === anchor.x && x.ay === anchor.y);
    return muzzleOffset(anchor.x, anchor.y, eh, kit?.rotation ?? eh, kit?.barrel ?? 1, kit?.lateral ?? 0);
  }

  /**
   * Missiles in flight, side-coded (src/render/weapon-fx.ts): ours teal-rimmed with an unbroken trail, theirs coral with
   * a dotted one. Each is drawn out of the muzzle that launched it, easing onto its simulated path (M6-FIX-01); the
   * simulation already launches it from that gun's hardpoint (M6-FIX-02), so only the barrel's few pixels ease.
   */
  private drawMissiles(g: Phaser.GameObjects.Graphics, heading: number): void {
    const { game } = this.deps;
    const state = game.state;
    const stats = state.systems.missiles.some((m) => m.from === 'player') ? shipStats(game.content, state) : null;
    const mounts = stats ? weaponMounts(this.shipMeta, stats.weapons.map((w) => w.slot)) : [];
    if (this.missileGuns.size > 0) for (const id of [...this.missileGuns.keys()]) if (!state.systems.missiles.some((m) => m.id === id)) this.missileGuns.delete(id);
    for (const m of state.systems.missiles) {
      let muzzle: { x: number; y: number } | null = null;
      let age = Infinity;
      if (m.from === 'player' && stats) {
        const i = this.missileGuns.get(m.id) ?? -1;
        const w = i < 0 ? undefined : stats.weapons[i];
        if (w?.def.missile) {
          age = state.tick - missileLaunchTick(m.expiresTick, w.def.missile);
          const tip = this.playerMuzzle(w.slot, mounts[i]!, heading);
          const at = slotHardpoint(game.content, state.hullId, w.slot, state.openedSpots);
          const from = at === null ? { x: 0, y: 0 } : hardpointOffset(at, heading);
          muzzle = { x: tip.x - from.x, y: tip.y - from.y };
        }
      } else {
        const enemy = hostileById(state, m.from);
        const def = enemy ? game.content.enemies.get(enemy.def) : undefined;
        const gun = enemy && def ? enemyWeapon(def, enemy) : null;
        if (enemy && def && gun?.missile) {
          const launched = missileLaunchTick(m.expiresTick, gun.missile);
          age = state.tick - launched;
          const point = enemy.aim === null ? null : aimPoint(game.content, state, enemy.aim);
          const bearing = relativeBearing(enemy.heading, enemy.x, enemy.y, point?.x ?? state.ship.x, point?.y ?? state.ship.y);
          const tip = this.hostileMuzzle(enemy, def, bearing, Math.floor(launched / HOSTILE_BOLT_EVERY));
          const at = hostileHardpoint(game.content, def, bearing, Math.floor(launched / HOSTILE_GUN_BEAT));
          const from = at === null ? { x: 0, y: 0 } : hardpointOffset(at, quantizeHeading(enemy.heading));
          muzzle = { x: tip.x - from.x, y: tip.y - from.y };
        }
      }
      const p = missileDrawPoint(m.x, m.y, muzzle, age);
      drawMissile(g, m.from === 'player' ? 'ours' : 'theirs', Math.round(p.x), Math.round(p.y), m.heading, this.deps.reducedMotion() ? 3 : 7, m.spores !== null);
    }
  }

  private drawHostile(g: Phaser.GameObjects.Graphics, enemy: EnemyState, sx: number, sy: number): void {
    const { game } = this.deps;
    const state = game.state;
    const def = game.content.enemies.get(enemy.def)!;
    const ex = Math.round(enemy.x);
    const ey = Math.round(enemy.y);
    const disabled = isDisabled(enemy, state.tick);
    const intent = disabled ? 'repositioning' : enemyIntent(enemy, def, state.tick);
    const gun = enemyWeapon(def, enemy);
    const phase = bossPhase(def, enemy);
    if (disabled) {
      // Ion arcs crawling over a dead hull: two flickering pixel sparks on the collision ring (our arc magic, violet since Magitech R3).
      for (const k of [0, 1]) {
        const a = ((state.tick * (5 + k * 3) + k * 97) % 360) * (Math.PI / 180);
        if ((state.tick + k * 2) % 5 < 3) g.fillStyle(k === 0 ? MAGIC_VIOLET[4] : MAGIC_VIOLET[3], 1).fillRect(Math.round(ex + Math.cos(a) * def.collisionRadius * 0.7), Math.round(ey + Math.sin(a) * def.collisionRadius * 0.7), 2, 2);
      }
    }
    const d = Math.hypot(ex - sx, ey - sy) || 1;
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
    // The charge telegraph (M7-COMBAT-FEEL): the ring blinks while it charges; once it has locked (the last 0.4 s, the
    // clean-dodge window of src/domain/dodge.ts) the ring holds steady and bright and a dashed line runs down its aim
    // at you: move across it now.
    const locked = intent === 'charging' && enemy.aim === null && lockedOn(def, enemy, enemyRhythm(def, enemy));
    if (locked) {
      g.lineStyle(1, 0xffd6a8, 1).strokeCircle(ex, ey, def.collisionRadius + 4);
      const reach = d - def.collisionRadius - 10;
      const ux = (sx - ex) / d;
      const uy = (sy - ey) / d;
      for (let k = def.collisionRadius + 6; k < reach; k += 10) g.lineStyle(1, 0xef8269, 0.9).lineBetween(Math.round(ex + ux * k), Math.round(ey + uy * k), Math.round(ex + ux * Math.min(reach, k + 5)), Math.round(ey + uy * Math.min(reach, k + 5)));
    } else if (intent === 'charging' && this.frameCount % 8 < 4) g.lineStyle(1, 0xef8269, 1).strokeCircle(ex, ey, def.collisionRadius + 4);
    if (intent === 'charging' && def.boss !== null) {
      if (phase?.ram) {
        // A ram's telegraph is its line: a dashed lane down its heading, as long as the run will go.
        const rhythm = enemyRhythm(def, enemy);
        const length = ((def.speed * (phase.speedPercent / 100) * phase.ram.speedPercent) / 100) * (rhythm.fire / 30);
        const hx = Math.sin(enemy.heading);
        const hy = -Math.cos(enemy.heading);
        const px = -hy;
        const py = hx;
        const colour = this.frameCount % 16 < 10 ? 0xef8269 : 0xffd6a8;
        for (const side of [-1, 1]) {
          const ox = px * side * (def.collisionRadius * 0.7);
          const oy = py * side * (def.collisionRadius * 0.7);
          for (let k = 0; k < length; k += 12) g.lineStyle(1, colour, 0.9).lineBetween(Math.round(ex + ox + hx * k), Math.round(ey + oy + hy * k), Math.round(ex + ox + hx * (k + 6)), Math.round(ey + oy + hy * (k + 6)));
        }
        // The arrowhead at the end of the run.
        const tipX = ex + hx * length;
        const tipY = ey + hy * length;
        g.fillStyle(colour, 0.9).fillTriangle(Math.round(tipX + hx * 6), Math.round(tipY + hy * 6), Math.round(tipX + px * 5), Math.round(tipY + py * 5), Math.round(tipX - px * 5), Math.round(tipY - py * 5));
      } else {
        // A boss telegraph shows its reach: a dashed danger ring at the charged weapon's range, so "get beyond it" is something you can see.
        this.dashedRing(g, ex, ey, gun.range, this.frameCount % 16 < 10 ? 0xef8269 : 0xffd6a8, 0.9);
      }
    }
    // A ram under way: a short wake behind it.
    if (phase?.ram && intent === 'firing') {
      const hx = Math.sin(enemy.heading);
      const hy = -Math.cos(enemy.heading);
      for (let k = 1; k <= 4; k++) g.fillStyle(k % 2 ? 0xffd6a8 : 0xef8269, 1 - k * 0.2).fillRect(Math.round(ex - hx * (def.collisionRadius + k * 8)) - 1, Math.round(ey - hy * (def.collisionRadius + k * 8)) - 1, 3, 3);
    }
    // A shield wall: the wall itself is a hostile bubble drawn by the shield looks (M6-SHIELD-01, drawShields); here
    // the generator meter while it holds, and sparks on a broken ring once it is down.
    if (phase?.shieldWall) {
      // Round the whole hull: half the sprite's long side, never inside its collision ring.
      const size = this.deps.registry.sprites[def.sprite]?.size ?? [0, 0];
      const r = Math.max(def.collisionRadius + 10, Math.ceil(Math.max(size[0], size[1]) / 2) + 4);
      if (wallUp(def, enemy, state.tick)) {
        // The generator meter as a filling arc.
        const meter = enemy.generator / (phase.shieldWall.strength * 1000);
        if (meter > 0) {
          g.lineStyle(2, 0xbba5e5, 0.9);
          g.beginPath();
          g.arc(ex, ey, r + 4, -Math.PI / 2, -Math.PI / 2 + meter * Math.PI * 2);
          g.strokePath();
        }
      } else {
        this.dashedRing(g, ex, ey, r, 0x435a73, 0.6, (this.frameCount % 90) / 90);
        if (this.frameCount % 6 < 3) g.fillStyle(0xbba5e5, 1).fillRect(Math.round(ex + Math.cos(this.frameCount) * r) - 1, Math.round(ey + Math.sin(this.frameCount) * r) - 1, 2, 2);
      }
    }
    // A knocked-out subsystem: a slow red blink on its hull edge so the target card's warning has a place in space.
    if (Object.values(enemy.subsystems).some((until) => state.tick < until) && this.frameCount % 30 < 15) g.fillStyle(0xef8269, 1).fillRect(ex - 1, ey - def.collisionRadius - 4, 3, 2);
    // Regrouping: a slow ring in their colour (M6-SHIELD-01: teal is ours); its shield knitting back is drawn by drawShields.
    if (intent === 'regrouping' && this.frameCount % 20 < 12) g.lineStyle(1, 0xc35454, 0.8).strokeCircle(ex, ey, def.collisionRadius + 6);
    // Its fire: at you, or at the freighter or structure it is after.
    const point = enemy.aim === null ? null : aimPoint(game.content, state, enemy.aim);
    const ax = point?.x ?? sx;
    const ay = point?.y ?? sy;
    const da = Math.hypot(ax - ex, ay - ey) || 1;
    // M6-COMBAT-01: only while its guns bear (the combat rule), from its own gun anchors, in the hostile look: coral-edged
    // diamonds with a broken trail (src/render/weapon-fx.ts). Its continuous fire is drawn as a bolt every few ticks.
    if (intent === 'firing' && !phase?.ram && gun.missile === null && da <= gun.range + (point?.radius ?? 0) && state.dockedAt === null && hostileBears(game.content.combat, def, enemy, ax, ay)) {
      // Its shots in flight are the simulation's (M7-COMBAT-PROJECTILES), drawn with everyone's by drawShots, muzzle
      // flash included; here its conjure, its blast and its recoil, on the ticks a shot leaves (src/domain/shots.ts `shotOn`).
      const bearing = relativeBearing(enemy.heading, enemy.x, enemy.y, ax, ay);
      const leftAgo = [0, 1, 2, 3, 4, 5, 6].find((k) => shotOn(gun, state.tick - k));
      // Magitech R1: Red Wake and scavenger fire in their magic (same diamond and broken trail), conjured on the muzzle.
      const magic = hostileMagic(def.faction);
      if (magic !== null) {
        const beat = Math.floor(state.tick / HOSTILE_BOLT_EVERY);
        const muzzle = this.hostileMuzzle(enemy, def, bearing, beat);
        const c = this.hostileConjures.get(enemy.id) ?? { level: 0, firing: false, shot: false, ox: 0, oy: 0, angle: 0, kind: magic };
        c.firing = true;
        c.shot ||= leftAgo !== undefined && leftAgo <= 1;
        c.ox = Math.round(muzzle.x);
        c.oy = Math.round(muzzle.y);
        c.angle = Math.atan2(ax - (ex + c.ox), -(ay - (ey + c.oy)));
        this.hostileConjures.set(enemy.id, c);
        // Magitech R3: its cannon blast in its own magic (red or green, no prism) for the few ticks after each shot leaves.
        if (leftAgo !== undefined && leftAgo < blastTicks(def.boss !== null)) {
          const bx = ex + c.ox;
          const by = ey + c.oy;
          for (const p of muzzleBlast(leftAgo, c.angle, def.boss !== null, Math.floor((state.tick - leftAgo) / HOSTILE_BOLT_EVERY) * 7 + enemy.id.length, this.deps.reducedMotion(), magic)) g.fillStyle(p.colour, 1).fillRect(bx + p.x, by + p.y, p.size, p.size);
        }
      }
      // A shot leaving its gun this tick: its moving parts take the recoil once (M7-SHIP-LIFE-POLISH).
      if (leftAgo === 0 && this.hostileBoltTick.get(enemy.id) !== state.tick) {
        this.hostileBoltTick.set(enemy.id, state.tick);
        const fx = this.hostileFx.get(enemy.id)?.fx;
        if (fx) {
          fx.fired(Math.atan2(ay - ey, ax - ex));
          this.hostileQa(enemy.id).recoils++;
        }
      }
    }
    // Wing ships wear a small hull bar so a wave can be read at a glance.
    if (enemy.group !== null) {
      // Each hit's size reads on the bar (M7-COMBAT-OOMPH): it drops at once and a pale chip drains after a moment.
      const still = this.deps.reducedMotion();
      const hullChip = this.hitFeel.chip(`${enemy.id}:hull`, enemy.hull / (def.hull * 1000), still).chip;
      const shieldChip = def.shield > 0 ? this.hitFeel.chip(`${enemy.id}:shield`, enemy.shield / (def.shield * 1000), still).chip : null;
      this.bar(g, ex - 8, ey - def.collisionRadius - 8, 16, enemy.hull / (def.hull * 1000), def.shield > 0 ? enemy.shield / (def.shield * 1000) : null, 0xef8269, undefined, { hull: hullChip, shield: shieldChip });
    }
  }

  /**
   * Chapter 6 in the world (M4-17b), read-only from state and content (src/application/chapter6-views.ts):
   * - a crawler's shell as a hard arc on its front while whole (broken dashes once cracked);
   * - the limb your guns are on when you target a guarded core: corner brackets (shape, not colour);
   * - resonant nodules: a dashed ring, solid and pulsing while ringing (the chime), a cross once read;
   * - vault consoles: a ring at their reach, filled pips for their place once read, a bright ring when lit;
   * - beacons knocked out: drawn dark at their places; agitation from standing beacons: a slow shimmer on the boss;
   * - spores on the hull: green flecks round the ship. Reduce motion keeps rings still.
   */
  private drawNacre(g: Phaser.GameObjects.Graphics, sx: number, sy: number): void {
    const { game } = this.deps;
    const state = game.state;
    const still = this.deps.reducedMotion();
    const turn = still ? 0 : (this.frameCount % 240) / 240;
    const marks = nacreMarks(game.content, state);
    for (const e of state.encounter.wing) {
      const def = game.content.enemies.get(e.def)!;
      const shell = def.wildlife?.shell;
      if (!shell) continue;
      const r = def.collisionRadius + 5;
      const half = (shell.frontDegrees * Math.PI) / 360;
      const whole = state.tick >= e.generatorDownUntilTick;
      g.lineStyle(2, whole ? 0xee8e94 : 0x853268, whole ? 0.9 : 0.6);
      const steps = 10;
      for (let k = 0; k < steps; k++) {
        if (!whole && k % 2 === 1) continue;
        const a0 = e.heading - Math.PI / 2 - half + (2 * half * k) / steps;
        const a1 = e.heading - Math.PI / 2 - half + (2 * half * (k + 1)) / steps;
        g.lineBetween(Math.round(e.x + Math.cos(a0) * r), Math.round(e.y + Math.sin(a0) * r), Math.round(e.x + Math.cos(a1) * r), Math.round(e.y + Math.sin(a1) * r));
      }
    }
    const boss = state.encounter.enemy;
    if (boss !== null && state.target === boss.id) {
      const limb = guardingLimb(state, boss.id);
      if (limb) {
        const r = game.content.enemies.get(limb.def)!.collisionRadius + 4;
        const lx = Math.round(limb.x);
        const ly = Math.round(limb.y);
        g.lineStyle(1, 0xffe66b, 1);
        for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          g.lineBetween(lx + dx * r, ly + dy * r, lx + dx * (r - 5), ly + dy * r);
          g.lineBetween(lx + dx * r, ly + dy * r, lx + dx * r, ly + dy * (r - 5));
        }
      }
    }
    for (const n of marks.nodules) {
      const nx = Math.round(n.x);
      const ny = Math.round(n.y);
      if (n.known) {
        g.lineStyle(1, 0xa8c56a, 1).strokeCircle(nx, ny, 6);
        g.lineBetween(nx - 3, ny, nx + 3, ny).lineBetween(nx, ny - 3, nx, ny + 3);
      } else if (n.ringing) {
        const pulse = still ? 0 : (this.frameCount % 20) / 20;
        g.lineStyle(2, 0xffe66b, 1).strokeCircle(nx, ny, 7 + Math.round(pulse * 4));
      } else this.dashedRing(g, nx, ny, 7, 0xd9a21e, 0.8, turn);
    }
    for (const c of marks.consoles) {
      const cx = Math.round(c.x);
      const cy = Math.round(c.y);
      if (c.lit) g.lineStyle(2, 0xd6ecff, 1).strokeCircle(cx, cy, 20);
      this.dashedRing(g, cx, cy, c.reach, c.inReach ? 0x7fb4ff : 0x3f6fd8, c.inReach ? 0.8 : 0.4, turn);
      // Its place in the sequence, once read: that many pips under it (a count, not a colour).
      for (let k = 0; k < c.place; k++) g.fillStyle(0xd6ecff, 1).fillRect(cx - (c.place * 5) / 2 + k * 5, cy + 22, 3, 3);
    }
    for (const b of marks.darkBeacons) this.dashedRing(g, Math.round(b.x), Math.round(b.y), 14, 0x5e6470, 0.7);
    if (boss !== null && marks.agitation > 0 && this.frameCount % 30 < 18) {
      const r = game.content.enemies.get(boss.def)!.collisionRadius + 14;
      this.dashedRing(g, Math.round(boss.x), Math.round(boss.y), r, 0x7fb4ff, 0.35 + marks.agitation / 2000, -turn);
    }
    if (sporesBurning(state) && state.dockedAt === null) {
      for (let k = 0; k < 6; k++) {
        const a = ((still ? k * 60 : state.tick * 4 + k * 60) % 360) * (Math.PI / 180);
        if ((state.tick + k) % 4 < 3) g.fillStyle(k % 2 ? 0xa8c56a : 0x6d9257, 1).fillRect(Math.round(sx + Math.cos(a) * 14), Math.round(sy + Math.sin(a) * 14), 2, 2);
      }
    }
  }

  /** Vault seals (shut or open) and consoles as images, and a calmed Glassmother resting where it stopped. */
  private syncNacre(): void {
    const { game } = this.deps;
    const marks = nacreMarks(game.content, game.state);
    for (const s of marks.seals) {
      const want = s.sprite;
      let img = this.nacreSprites.get(s.vault);
      if (!img && this.deps.registry.sprites[want]) {
        img = this.add.image(Math.round(s.x), Math.round(s.y), 'sprites', want);
        this.nacreSprites.set(s.vault, img);
      }
      if (img && img.frame.name !== want && this.deps.registry.sprites[want]) img.setFrame(want);
    }
    for (const c of marks.consoles) {
      if (this.nacreSprites.has(c.id) || !this.deps.registry.sprites[c.sprite]) continue;
      this.nacreSprites.set(c.id, this.add.image(Math.round(c.x), Math.round(c.y), 'sprites', c.sprite));
    }
    for (const c of marks.consoles) this.nacreSprites.get(c.id)?.setTint(c.lit ? 0xffffff : 0x8d94a0);
    // Calmed on an earlier visit (or before a reload): she rests at her post.
    if (this.calmed === null && marks.resting[0]) this.calmed = { x: marks.resting[0].x, y: marks.resting[0].y, heading: 0, sprite: marks.resting[0].sprite };
    if (this.calmed && !this.nacreSprites.has('calmed') && this.deps.registry.sprites[this.calmed.sprite]) {
      this.nacreSprites.set('calmed', this.add.image(Math.round(this.calmed.x), Math.round(this.calmed.y), 'sprites', this.calmed.sprite).setRotation(quantizeHeading(this.calmed.heading)));
    }
    this.children.bringToTop(this.overlay);
  }

  /** Convoys, defended zones and evasion runs in this sector (read-only from state and content). */
  private drawSetPieces(g: Phaser.GameObjects.Graphics, sx: number, sy: number): void {
    const { game } = this.deps;
    const state = game.state;
    const turn = (this.frameCount % 480) / 480;
    const markers = scenarioMarkers(game.content, state);
    // The convoy's road ahead: a dotted teal line through the points still to come, the last one a ring.
    const road = markers.filter((m) => m.kind === 'convoy-path');
    for (const c of state.scenarios.convoys) {
      const lead = c.ships.find((x) => !x.arrived) ?? c.ships[0];
      if (!lead || road.length === 0) continue;
      let px = lead.x;
      let py = lead.y;
      for (const m of road) {
        const d = Math.hypot(m.x - px, m.y - py);
        for (let k = 0; k < d; k += 18) g.fillStyle(0x398b89, 0.8).fillRect(Math.round(px + ((m.x - px) * k) / d), Math.round(py + ((m.y - py) * k) / d), 2, 2);
        px = m.x;
        py = m.y;
      }
      const end = road.at(-1)!;
      this.dashedRing(g, end.x, end.y, end.radius, 0x74c5b3, 0.7, turn);
    }
    for (const m of markers) {
      if (m.kind === 'zone-armed') this.dashedRing(g, m.x, m.y, m.radius, 0xe2ad58, 0.5, turn);
      else if (m.kind === 'zone') {
        const hit = this.frameCount - this.structureHitFrame < 8;
        this.dashedRing(g, m.x, m.y, m.radius, 0xef8269, 0.55, -turn);
        if (hit) g.lineStyle(2, 0xef8269, 0.9).strokeCircle(Math.round(m.x), Math.round(m.y), 46);
      } else if (m.kind === 'run-start') {
        this.dashedRing(g, m.x, m.y, m.radius, 0xc2f1da, 0.7, turn);
        g.lineStyle(1, 0xc2f1da, 0.4 + 0.4 * ((this.frameCount % 60) / 60)).strokeCircle(Math.round(m.x), Math.round(m.y), Math.round(m.radius * 0.5));
      } else if (m.kind === 'run-next') {
        const pulse = (this.frameCount % 50) / 50;
        g.lineStyle(2, 0xc2f1da, 0.9).strokeCircle(Math.round(m.x), Math.round(m.y), Math.round(m.radius));
        g.lineStyle(1, 0xc2f1da, 1 - pulse).strokeCircle(Math.round(m.x), Math.round(m.y), Math.round(m.radius * (0.4 + 0.6 * pulse)));
      } else if (m.kind === 'run-waypoint') this.dashedRing(g, m.x, m.y, m.radius, 0x398b89, 0.6, turn);
    }
    // A live zone's structure: its integrity as a bar over the centre.
    for (const d of state.scenarios.defences) {
      const def = game.content.scenarios.defences.get(d.id)!;
      if (def.sector !== state.sectorId || d.status !== 'active') continue;
      const c = defenceCentre(game.content, def);
      this.bar(g, Math.round(c.x) - 20, Math.round(c.y) - def.structure.collisionRadius - 14, 40, d.integrity / (def.structure.integrity * 1000), null, 0xe2ad58);
    }
    // Allies: a violet chevron over each (ours, Magitech R3), its hull and ward bar, and a ring as it takes fire.
    for (const a of alliesHere(game.content, state)) {
      const ax = Math.round(a.ship.x);
      const ay = Math.round(a.ship.y);
      const top = ay - a.radius - 9;
      g.fillStyle(OUR_MARKS.ally, 1).fillTriangle(ax - 3, top - 4, ax + 3, top - 4, ax, top - 1);
      this.bar(g, ax - 10, top + 1, 20, a.ship.hull / (a.hullMax * 1000), a.shieldMax > 0 ? a.ship.shield / (a.shieldMax * 1000) : null, 0x74c5b3, OUR_MARKS.ward);
      // A hit on an unshielded ally: a ring (shielded ones show the impact on their bubble, drawShields).
      if (a.shieldMax <= 0 && this.frameCount - (this.allyHitFrame.get(a.ship.id) ?? -100) < 6) g.lineStyle(1, OUR_MARKS.ally, 0.9).strokeCircle(ax, ay, a.radius + 4);
    }
    // The interceptors' lock on you: a red arc round the ship that fills as it builds.
    for (const r of state.scenarios.runs) {
      if (r.status !== 'running' || r.lock <= 0) continue;
      const p = r.lock / RUN_LOCK_FULL;
      g.lineStyle(2, p > 0.66 && this.frameCount % 10 < 5 ? 0xffd6a8 : 0xef8269, 0.95);
      g.beginPath();
      g.arc(sx, sy, 26, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      g.strokePath();
    }
  }

  /**
   * Where a shot from (fromX, fromY) at this ship lands (M6-SHIELD-01): on its bubble's rim facing the shooter while its
   * shield (or a boss's wall) is up, so the hit is drawn on the shield, not the hull; null (its centre) otherwise.
   * `key` is 'player' or an enemy id. Presentation only: the hit itself was decided by the simulation.
   */
  private shotLands(key: string, fromX: number, fromY: number): { x: number; y: number } | null {
    const { game, registry } = this.deps;
    const state = game.state;
    let x: number;
    let y: number;
    let rot: number;
    let meta: RegistrySprite | undefined;
    let margin = 2;
    let fit: WardFit | null = null;
    if (key === 'player') {
      if (state.combat.shield <= 0) return null;
      ({ x, y, rotation: rot } = this.ship);
      meta = this.shipMeta;
      fit = this.playerWardFit();
    } else {
      const enemy = hostileById(state, key);
      const entry = this.hostileSprites.get(key);
      if (!enemy || !entry) return null;
      const def = game.content.enemies.get(enemy.def)!;
      meta = registry.sprites[def.sprite];
      const wall = wallUp(def, enemy, state.tick);
      if (!meta || (!wall && enemy.shield <= 0)) return null;
      if (wall) margin = wallMargin(def.collisionRadius, meta.size);
      else fit = this.hostileWardFit(def);
      ({ x, y, rotation: rot } = entry.sprite);
    }
    // The bubble as drawn (drawShields): fitted to the ship's real extents, or a boss's wall round its sprite box.
    const off = fit === null ? rotateAnchor(meta.size[0] / 2 - meta.pivot[0], meta.size[1] / 2 - meta.pivot[1], rot) : rotateAnchor(fit.bubble.cx, fit.bubble.cy, rot);
    const cx = Math.round(x + off.x);
    const cy = Math.round(y + off.y);
    const { rx, ry } = fit?.bubble ?? bubbleAxes(meta.size[0], meta.size[1], margin);
    const p = rimPoint(rx, ry, rot, Math.atan2(fromY - cy, fromX - cx));
    return { x: cx + p.x, y: cy + p.y };
  }

  /**
   * Shields (M6-SHIELD-01, src/render/shield-fx.ts): a bubble fitted to every shielded hull (yours and allies teal
   * honeycomb, hostiles coral in their maker's pattern), quiet at rest and shown only in a fight; impact patches and
   * ripples (Magitech R1b: ripples run across the shell, the far side drawn under the hulls in `wardBack`), segments
   * under 30%, a shatter at zero, knitting back from zero; a boss's shield wall while it holds.
   * Reads shares from state; never changes it. Lit by the sprite light (impacts and collapses add local lights).
   */
  /**
   * Spells and the Ripple ward (M7-SIGILS-01, src/render/spell-fx.ts): Sunseeds from state, the ward round your hull
   * while it is socketed (its far side in `wardBack`, under the hull), the Arc's bolts, bursts and folds from events.
   */
  private drawSpells(sx: number, sy: number, heading: number): void {
    const { game } = this.deps;
    const state = game.state;
    if (state.dockedAt !== null) {
      this.spells.clear();
      return;
    }
    // Whether the fit carries a Ripple ward, worked out again only when the hull or the fit changes.
    if (this.wardFit.hull !== state.hullId || this.wardFit.fitVersion !== state.fitVersion) this.wardFit = { hull: state.hullId, fitVersion: state.fitVersion, ward: rippleWard(shipStats(game.content, state)) !== null };
    let ward: typeof this.wardView | null = null;
    if (this.wardFit.ward && this.ship.visible) {
      // Round the whole ship (owner 2026-12-08): centred on its real extents and sized to them (src/render/ship-extents.ts).
      const fit = this.playerWardFit();
      const off = fit === null ? rotateAnchor(this.shipMeta.size[0] / 2 - this.shipMeta.pivot[0], this.shipMeta.size[1] / 2 - this.shipMeta.pivot[1], heading) : rotateAnchor(fit.ward.cx, fit.ward.cy, heading);
      const w = this.wardView;
      w.r = fit?.ward.r;
      w.x = Math.round(sx + off.x);
      w.y = Math.round(sy + off.y);
      w.w = this.shipMeta.size[0];
      w.h = this.shipMeta.size[1];
      w.fight = hostiles(state).length > 0;
      w.ringing = state.tick < state.systems.sigils.wardUntilTick;
      ward = w;
    }
    this.seedList.length = 0;
    for (const cast of state.systems.sigils.casts) {
      if (cast.kind !== 'sunseed' || this.seedList.length >= this.seedPool.length) continue;
      const def = sunseedOf(game.content, cast);
      if (def === null) continue;
      const v = this.seedPool[this.seedList.length]!;
      v.x = cast.x;
      v.y = cast.y;
      v.fuse = cast.collapseTick === null ? (state.tick - cast.bornTick) / Math.max(1, def.fuseSeconds * SIM_HZ) : null;
      v.collapse = cast.collapseTick === null ? null : (state.tick - cast.collapseTick) / Math.max(1, def.collapseSeconds * SIM_HZ);
      v.pullRadius = def.pullRadius;
      this.seedList.push(v);
    }
    this.spells.frame(this.plotOverlay, this.plotBack, this.fxClock, this.deps.reducedMotion(), ward, this.seedList);
  }

  /** An atlas frame's opaque pixels (src/render/ship-extents.ts), read from the loaded atlas once; null if unreadable. */
  private spriteMask(id: string): AlphaMask | null {
    const hit = SPRITE_MASKS.get(id);
    if (hit !== undefined) return hit;
    let mask: AlphaMask | null = null;
    const meta = this.deps.registry.sprites[id];
    const frame = meta && this.textures.exists('sprites') ? this.textures.getFrame('sprites', id) : null;
    const image = frame?.source.image as CanvasImageSource | undefined;
    // The packed atlas is not trimmed: a frame of another size is not read (the box fit is used instead).
    if (meta && frame && image && frame.cutWidth === meta.size[0] && frame.cutHeight === meta.size[1]) {
      const [w, h] = meta.size;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(image, frame.cutX, frame.cutY, w, h, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        const opaque = new Uint8Array(w * h);
        for (let i = 0; i < opaque.length; i++) opaque[i] = data[i * 4 + 3]! > 0 ? 1 : 0;
        mask = { w, h, opaque };
      }
    }
    SPRITE_MASKS.set(id, mask);
    return mask;
  }

  /** A ship's ward fit from its parts (`build`), kept by `key` (its sprite and fit). */
  private wardFitFor(key: string, build: () => ExtentPart[] | null): WardFit | null {
    const hit = this.wardFits.get(key);
    if (hit !== undefined) return hit;
    const parts = build();
    let fit: WardFit | null = null;
    if (parts !== null) {
      const ext = shipExtents(parts);
      fit = { bubble: wardEllipse(ext), ward: wardHex(ext, SPELL_FX.wardTilt, SPELL_FX.wardHeight) };
    }
    if (this.wardFits.size > 64) this.wardFits.clear();
    this.wardFits.set(key, fit);
    return fit;
  }

  /**
   * A kit's drawn parts as extents: its base fixed to the hull, its gun at every angle its arcs allow (`arcs`; null:
   * fixed). On a hull with moving parts (M7-SHIP-LIFE-02) a kit rides the part it is seated on, so it is also taken as
   * far as that hull's parts may move each way (`reach`, the life pad), like the hull itself.
   */
  private kitParts(seated: SeatedKit, ax: number, ay: number, baseDrawn: boolean, arcs: readonly ArcDef[] | null, reach = 0): ExtentPart[] | null {
    const out: ExtentPart[] = [];
    const shifts: readonly (readonly [number, number])[] = reach === 0 ? [[0, 0]] : [[0, 0], [-reach, 0], [reach, 0], [0, -reach], [0, reach]];
    for (const [part, turns] of [[baseDrawn ? seated.base : null, false], [seated.gun, true]] as const) {
      if (part === null) continue;
      const mask = this.spriteMask(part.sprite);
      if (mask === null) return null;
      const angles = turns && arcs !== null ? sweepAngles((a) => arcsContain(arcs, a), gunPose(arcs, null).aim) : [0];
      for (const [sx, sy] of shifts) out.push({ mask, pivot: part.pivot, x: ax + sx, y: ay + sy, angles });
    }
    return out;
  }

  /**
   * A hull as extents: its pixels, and for a ship with moving parts (M7-SHIP-LIFE) those pixels again as far as its
   * parts may move each way, so no pose pushes a part out of its bubble.
   */
  private hullParts(spriteId: string, hull: AlphaMask, pivot: readonly [number, number]): ExtentPart[] {
    const pad = this.deps.registry.sprites[spriteId]?.life?.pad ?? 0;
    const at = (x: number, y: number): ExtentPart => ({ mask: hull, pivot, x, y, angles: [0] });
    return pad === 0 ? [at(0, 0)] : [at(0, 0), at(-pad, 0), at(pad, 0), at(0, -pad), at(0, pad)];
  }

  /** A hull's signature magic piece over all its frames and looks, as extents (none if the hull has none). */
  private magicParts(spriteId: string): ExtentPart[] {
    const magic = this.deps.registry.sprites[spriteId]?.magic;
    if (!magic) return [];
    return ([undefined, 'ours', 'red', 'green'] as const).map((fire) => sheetPart(magicSheet(magic, magicLook(magic, fire, fire === 'ours'))));
  }

  /** The player's wards fitted to the hull, its fitted kits (guns over their arcs) and its magic piece. */
  private playerWardFit(): WardFit | null {
    return this.wardFitFor(`player|${this.shipSpriteId}|${this.kitKey}`, () => {
      const { game } = this.deps;
      const hull = this.spriteMask(this.shipSpriteId);
      if (hull === null) return null;
      const parts: ExtentPart[] = [...this.hullParts(this.shipSpriteId, hull, this.shipMeta.pivot), ...this.magicParts(this.shipSpriteId)];
      const armed = shipStats(game.content, game.state);
      for (const k of this.kits) {
        const arcs = k.mount === null || !k.aims ? null : (armed.weapons.find((w) => w.slot === k.slot)?.arcs ?? game.content.combat.mounts[k.mount].arcs);
        const more = this.kitParts(k.seated, k.ax, k.ay, true, arcs, this.shipMeta.life?.pad ?? 0);
        if (more === null) return null;
        parts.push(...more);
      }
      return parts;
    });
  }

  /** A hostile's wards fitted to its hull, its kits (guns over their arcs) and its magic piece, once per enemy kind. */
  private hostileWardFit(def: EnemyDef): WardFit | null {
    return this.wardFitFor(`enemy|${def.id}`, () => {
      const { game, registry } = this.deps;
      const meta = registry.sprites[def.sprite];
      const hull = this.spriteMask(def.sprite);
      if (!meta || hull === null) return null;
      const parts: ExtentPart[] = [...this.hullParts(def.sprite, hull, meta.pivot), ...this.magicParts(def.sprite)];
      // Its kits as hostileSprites draws them: a turret's gun alone (no ring), an edge mount's base and barrel.
      const flown = [...game.content.hulls.values()].find((h) => h.sprite === def.sprite);
      for (const k of def.kits) {
        const a = meta.anchors.find((x) => x.id === k.anchor);
        if (!a || !registry.sprites[k.kit]) continue;
        const slot = flown?.slots.find((x) => x.id === a.id && x.type === 'weapon');
        const seated = seatedKit(registry.sprites, k.kit, slot?.seat, null);
        const baseDrawn = seated.base !== null && !(slot?.seat?.on === 'top' && seated.gun !== null);
        const gun = seated.gun !== null && /^weapon-\d+$/.test(a.id);
        const more = this.kitParts(seated, a.x, a.y, baseDrawn, gun ? this.hostileGunArcs(def, a.x, a.y) : null, meta.life?.pad ?? 0);
        if (more === null) return null;
        parts.push(...more);
      }
      return parts;
    });
  }

  /** An ally's wards fitted to its hull and magic piece. */
  private hullWardFit(spriteId: string): WardFit | null {
    return this.wardFitFor(`hull|${spriteId}`, () => {
      const meta = this.deps.registry.sprites[spriteId];
      const hull = this.spriteMask(spriteId);
      return !meta || hull === null ? null : [...this.hullParts(spriteId, hull, meta.pivot), ...this.magicParts(spriteId)];
    });
  }

  private drawShields(g: Phaser.GameObjects.Graphics, sx: number, sy: number, heading: number, delta: number): void {
    const { game, registry } = this.deps;
    const state = game.state;
    const all = hostiles(state);
    const fight = all.length > 0 && state.dockedAt === null;
    const bodies: ShieldBody[] = [];
    // The bubble's centre: where it was fitted to the ship's pixels (src/render/ship-extents.ts), else its sprite box's.
    const centre = (x: number, y: number, h: number, size: readonly [number, number], pivot: readonly [number, number], fit: WardFit | null = null): { x: number; y: number } => {
      const off = fit === null ? rotateAnchor(size[0] / 2 - pivot[0], size[1] / 2 - pivot[1], h) : rotateAnchor(fit.bubble.cx, fit.bubble.cy, h);
      return { x: Math.round(x + off.x), y: Math.round(y + off.y) };
    };
    if (state.dockedAt === null) {
      // The fit's shield maximum, cached by state revision with the top speed (speedShare runs earlier this frame).
      const max = this.topSpeed.revision === state.revision ? this.topSpeed.shieldMax : shipStats(game.content, state).shieldMax;
      const fit = this.playerWardFit();
      const c = centre(sx, sy, heading, this.shipMeta.size, this.shipMeta.pivot, fit);
      if (max > 0) bodies.push({ key: 'player', x: c.x, y: c.y, w: this.shipMeta.size[0], h: this.shipMeta.size[1], heading, share: state.combat.shield / (max * 1000), side: 'ours', pattern: 'hex', margin: 2, axes: fit?.bubble, rest: fight });
    }
    for (const enemy of all) {
      const def = game.content.enemies.get(enemy.def)!;
      const entry = this.hostileSprites.get(enemy.id);
      const meta = registry.sprites[def.sprite];
      if (!entry || !meta) continue;
      const fit = this.hostileWardFit(def);
      const c = centre(entry.sprite.x, entry.sprite.y, entry.sprite.rotation, meta.size, meta.pivot, fit);
      // A boss's shield wall stays round its sprite box at its own margin.
      const box = centre(entry.sprite.x, entry.sprite.y, entry.sprite.rotation, meta.size, meta.pivot);
      // Magitech R1: Red Wake wards red, scavengers' green; other hostiles keep their own (theirs) ramp. Same lattice by maker.
      const base = { x: c.x, y: c.y, w: meta.size[0], h: meta.size[1], heading: entry.sprite.rotation, side: hostileMagic(def.faction) ?? ('theirs' as const), pattern: patternFor('theirs', def.sprite) };
      const wall = bossPhase(def, enemy)?.shieldWall != null;
      const up = wall && wallUp(def, enemy, state.tick);
      if (def.shield > 0) bodies.push({ ...base, key: enemy.id, share: enemy.shield / (def.shield * 1000), margin: 2, axes: fit?.bubble, rest: !up });
      if (wall || this.shields.knows(`${enemy.id}#wall`)) bodies.push({ ...base, x: box.x, y: box.y, key: `${enemy.id}#wall`, share: up ? 1 : 0, margin: wallMargin(def.collisionRadius, meta.size), rest: true, wall: true });
    }
    for (const a of alliesHere(game.content, state)) {
      const sprite = this.allySprites.get(a.ship.id);
      const meta = registry.sprites[a.sprite];
      if (!sprite || !meta || a.shieldMax <= 0) continue;
      const fit = this.hullWardFit(a.sprite);
      const c = centre(sprite.x, sprite.y, sprite.rotation, meta.size, meta.pivot, fit);
      bodies.push({ key: a.ship.id, x: c.x, y: c.y, w: meta.size[0], h: meta.size[1], heading: sprite.rotation, share: a.ship.shield / (a.shieldMax * 1000), side: 'ours', pattern: 'hex', margin: 2, axes: fit?.bubble, rest: fight });
    }
    const sink = { fill: (colour: number, x: number, y: number, w: number, h: number): void => void g.fillStyle(colour, 1).fillRect(x, y, w, h) };
    const sun = this.lightPipe?.sun ?? [0, 0];
    this.shields.frame(sink, bodies, this.deps.isPaused() ? 0 : delta, { still: this.deps.reducedMotion(), minimal: !(this.deps.screenEffects?.() ?? true), sun }, (x, y, r, k) => this.light(x, y, r, k), this.wardBackSink);
  }

  /**
   * Kill chunks drifting out of the wreck, your killing shot's mark (and the line back along it), and the clean dodge's
   * streaks round your hull (M7-COMBAT-FEEL, src/render/hit-juice.ts). Whole pixels, palette colours.
   */
  private drawJuice(g: Phaser.GameObjects.Graphics, sx: number, sy: number, delta: number): void {
    const still = this.deps.reducedMotion();
    const now = performance.now();
    this.chunks = stepChunks(this.chunks, this.deps.isPaused() ? 0 : delta);
    for (const c of this.chunks) {
      const a = chunkAlpha(c.age, c.life);
      if (a <= 0) continue;
      const size = chunkSize(c, still);
      g.fillStyle(c.colour, a).fillRect(Math.round(c.x), Math.round(c.y), size.w, size.h);
    }
    this.killMarks = this.killMarks.filter((m) => now - m.at < KILL_MARK_MS);
    for (const m of this.killMarks) {
      const age = now - m.at;
      const line = shotLineAlpha(age, still);
      if (line > 0) g.lineStyle(1, 0xffe1a0, line).lineBetween(sx, sy, m.x, m.y);
      for (const r of killMark(age, still)) g.fillStyle(r.colour, 1).fillRect(m.x + r.x, m.y + r.y, r.w, r.h);
    }
    this.dodgeCues = this.dodgeCues.filter((d) => now - d.at < DODGE_CUE_MS);
    const ship = this.deps.game.state.ship;
    const moving = Math.hypot(ship.vx, ship.vy) > 1 ? Math.atan2(ship.vy, ship.vx) : ship.heading - Math.PI / 2;
    const radius = Math.ceil(Math.max(this.shipMeta.size[0], this.shipMeta.size[1]) / 2);
    for (const d of this.dodgeCues) {
      const cue = dodgeStreaks(now - d.at, moving, radius, still, this.deps.screenEffects?.() ?? true);
      for (const l of cue.lines) g.lineStyle(1, MAGIC_VIOLET[4], l.alpha).lineBetween(sx + l.x0, sy + l.y0, sx + l.x1, sy + l.y1);
      if (cue.ring !== null) g.lineStyle(1, MAGIC_VIOLET[5], 1).strokeCircle(sx, sy, cue.ring);
    }
  }

  /**
   * Hit feel (M7-COMBAT-OOMPH, src/render/hit-feel-fx.ts): the hurt hulls' sparks and fires (from their compiled
   * embers and leaks) and every impact particle, the clinging ones following their hostile as drawn.
   */
  private drawHitFeel(delta: number): void {
    const { game } = this.deps;
    const still = this.deps.reducedMotion();
    const paused = this.deps.isPaused();
    const hurt: HostileDraw[] = [];
    for (const enemy of hostiles(game.state)) {
      const entry = this.hostileSprites.get(enemy.id);
      const def = game.content.enemies.get(enemy.def);
      if (!entry || !def || def.hull <= 0) continue;
      const share = enemy.hull / (def.hull * 1000);
      if (share >= 0.6) continue;
      const meta = this.deps.registry.sprites[def.sprite];
      const dmg = meta?.damage;
      const points = dmg ? [...dmg.embers, ...dmg.leaks.map((l) => [l[0], l[1]] as const)] : [];
      hurt.push({ id: enemy.id, x: entry.sprite.x, y: entry.sprite.y, heading: entry.sprite.rotation, radius: def.collisionRadius, hullShare: share, points, ownSmoke: this.hostileFx.has(enemy.id) });
    }
    this.hitFeel.drawDamage(this.feelSink, hurt, paused ? 0 : delta, still);
    this.hitFeel.drawParticles(this.feelSink, (id) => {
      const e = this.hostileSprites.get(id);
      return e === undefined ? null : { x: e.sprite.x, y: e.sprite.y };
    }, still);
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

  /** QA: each of your guns as last drawn (slot, angle to the hull in degrees, parked at its limit), for the capture script. */
  /** QA (M6-COMBAT-04): the misses being drawn now, as `shooter:gun@tick=pass`, fired within the last second. */
  get missesInFlight(): string[] {
    const tick = this.deps.game.state.tick;
    return [...this.misses].filter(([, m]) => tick - m.tick <= 30).map(([k, m]) => `${k.replace('enemy.instance.', 'e')}=${m.pass}`);
  }

  get gunPoses(): readonly { slot: string; degrees: number; parked: boolean; tick: number | null; visible: boolean; x: number; y: number }[] {
    return this.kits.filter((k) => k.mount !== null).map((k) => ({ slot: k.slot, degrees: Math.round((k.drawn * 180) / Math.PI), parked: k.parkedAt !== null, tick: edgeTickColour(k.parkedAt === null ? null : this.time.now - k.parkedAt), visible: k.sprite.visible, x: k.sprite.x, y: k.sprite.y }));
  }

  /** QA (M7-SHIP-LIFE-V2): the player ship's life now (its mode, live puffs and pose key), or null on a plain sprite. Read only. */
  get playerLife(): { readonly mode: string | null; readonly puffs: number; readonly pose: string } | null {
    return this.playerFx?.lifeNow ?? null;
  }

  /**
   * QA (M7-STATION-05): the 'sprites' texture as loaded: its sources (the atlas pages), every registry sprite it has no
   * frame for, and how many frames sit on each source. Read only.
   */
  get spriteFrames(): { sources: number; missing: string[]; perSource: number[] } {
    if (!this.textures.exists('sprites')) return { sources: 0, missing: Object.keys(this.deps.registry.sprites), perSource: [] };
    const tex = this.textures.get('sprites');
    const perSource = tex.source.map(() => 0);
    for (const name of tex.getFrameNames()) perSource[tex.get(name).sourceIndex] = (perSource[tex.get(name).sourceIndex] ?? 0) + 1;
    return { sources: tex.source.length, missing: Object.keys(this.deps.registry.sprites).filter((id) => !tex.has(id)), perSource };
  }

  /** Where a world point is on screen, in CSS pixels, and how many CSS pixels one world unit takes (for coaching highlights). */
  worldToScreen(x: number, y: number): { x: number; y: number; scale: number } {
    const rect = this.game.canvas.getBoundingClientRect();
    const cam = this.cameras.main;
    const scale = rect.width / cam.width;
    return { x: rect.left + (x - cam.scrollX) * scale, y: rect.top + (y - cam.scrollY) * scale, scale };
  }

  /** The flight camera as last drawn (read by the QA probe; render memory only). */
  cameraState(): { leadX: number; leadY: number; zoom: number; pushing: boolean; scrollX: number; scrollY: number; width: number; height: number; softenMs: number } {
    const cam = this.cameras.main;
    return { leadX: this.rig.shownX, leadY: this.rig.shownY, zoom: this.rig.zoom, pushing: this.rig.pushAge !== null, scrollX: cam.scrollX, scrollY: cam.scrollY, width: cam.width, height: cam.height, softenMs: Math.round(this.softenMs * 10) / 10 };
  }

  override update(_time: number, delta: number): void {
    const { game } = this.deps;
    const t0 = performance.now();
    let alpha = 1;
    if (this.deps.isPaused()) {
      this.accumulator.reset();
    } else {
      const frame = this.accumulator.advance(delta);
      for (let i = 0; i < frame.steps; i++) {
        this.lastInput = this.deps.readInput();
        game.step(this.lastInput);
      }
      alpha = frame.alpha;
    }
    const t1 = performance.now();
    // Hitstop (M7-COMBAT-FEEL): a big hit holds the drawn frame for two or three frames. The simulation above has
    // stepped as usual; only the drawing waits (the HUD and the sounds go on).
    if (this.freezeLeft > 0 && !this.deps.isPaused()) {
      this.freezeLeft--;
      this.juiceSeen.frozenFrames++;
      this.deps.onFrame();
      return;
    }
    this.frameCount++;
    // Hit feel's clock runs only on drawn frames (a held frame holds its effects too) and stops while paused.
    this.hitFeel.advance(this.deps.isPaused() ? 0 : delta);
    this.syncShipSprite();
    this.syncKits();

    const prev = game.previous;
    const state = game.state;
    const ship = state.ship;
    const x = lerp(prev.x, ship.x, alpha);
    const y = lerp(prev.y, ship.y, alpha);
    const heading = quantizeHeading(lerpAngle(prev.heading, ship.heading, alpha));

    // Round only at the rendering boundary; simulation stays continuous.
    const sx = Math.round(x);
    const sy = Math.round(y);
    // Docking (M6-SHIP-ANIM-01): after the Docked event the ship stays in view, folded, for a moment.
    if (this.dockHoldLeft > 0 && !this.deps.isPaused()) this.dockHoldLeft = Math.max(0, this.dockHoldLeft - delta);
    // Moored at a port (M7-STATION-PILOT) the ship stays where it is, in its berth: under the roof or in the clamps.
    const mooredAtPort = state.dockedAt !== null && this.playerBerth() !== null;
    const shown = state.dockedAt === null || this.dockHoldLeft > 0 || mooredAtPort;
    this.ship.setPosition(sx, sy).setRotation(heading).setVisible(shown);
    // Phased: the hull goes half out of the world (a flat alpha step, never a blur; it flickers unless Reduce motion).
    const phased = phaseActive(state);
    this.ship.setAlpha(phased ? (this.deps.reducedMotion() || this.frameCount % 8 < 5 ? 0.45 : 0.7) : 1);
    const cam = this.cameras.main;
    // The flight camera (M6-FEEL-01): lead, widening and the thrust push, eased on real time; frozen while paused.
    const paused = this.deps.isPaused();
    const share = this.speedShare();
    // The rest view's half size (the canvas is LOGICAL_HEIGHT tall at rest; widening keeps its shape).
    const restHalf = { w: (cam.width * LOGICAL_HEIGHT) / cam.height / 2, h: LOGICAL_HEIGHT / 2 };
    if (!paused) {
      this.rig = stepCamera(this.rig, {
        vx: ship.vx,
        vy: ship.vy,
        share,
        throttle: ship.throttle,
        heading: ship.heading,
        dtMs: delta,
        // The lead is a share of the rest view, so widening does not push the ship further out.
        halfW: restHalf.w,
        halfH: restHalf.h,
        // Speed effects off (owner): the rig stays at rest, as under Reduce motion.
        reducedMotion: !SPEED_EFFECTS_ENABLED || this.deps.reducedMotion(),
        still: state.dockedAt !== null || this.laneTransit,
      });
      // The big-ship view (M7-SHIP-SCALE-PILOT): a capital flown or locked nearby widens the view by whole steps.
      const bigTarget = bigShipZoom(this.bigShipLength(), LOGICAL_HEIGHT);
      this.bigZoom = this.deps.reducedMotion() ? bigTarget : ease(this.bigZoom, bigTarget, BIG_SHIP_VIEW.rate, Math.min(100, delta) / 1000);
      if (Math.abs(this.bigZoom - bigTarget) < 0.002) this.bigZoom = bigTarget;
      // The docking view (M7-STATION-PILOT): a sequence at a port centres between the ship and its berth and widens.
      const seq = state.docking;
      const port = seq !== null && seq.berth.id !== null;
      // A kit may aim the view off a berth (M7-STATION-05: the Ninth's Inner Landing keeps the tower in view).
      const aim = port ? dockCameraOffset(this.stationRigs.find((r) => r.station.id === seq.station)?.rig.kit, seq.berth.id) : ([0, 0] as const);
      const berthAt = port ? { x: seq.berth.x + aim[0], y: seq.berth.y + aim[1] } : mooredAtPort ? { x: ship.x, y: ship.y } : null;
      const length = this.shipMeta ? Math.max(this.shipMeta.size[0], this.shipMeta.size[1]) : 32;
      // The gathering view (M8-ENDGAME Z1): Dock Nine's party framed, lights and guests, while the ship is among them.
      const gathering = port || mooredAtPort ? null : this.gatheringTarget(state, { x, y }, restHalf.w * 2);
      const want = gathering ?? dockViewTarget({ x, y }, berthAt, !port && mooredAtPort, length, LOGICAL_HEIGHT);
      const dt = Math.min(100, delta) / 1000;
      this.dockFrame = this.deps.reducedMotion() ? want : { share: ease(this.dockFrame.share, want.share, DOCK_VIEW.rate, dt), zoom: ease(this.dockFrame.zoom, want.zoom, DOCK_VIEW.rate, dt) };
      if (Math.abs(this.dockFrame.zoom - want.zoom) < 0.002) this.dockFrame = { ...this.dockFrame, zoom: want.zoom };
      if (berthAt !== null) this.dockBerth = berthAt;
      else if (gathering !== null) this.dockBerth = gathering.at;
      this.deps.zoomView(Math.min(this.rig.zoom, this.bigZoom, this.dockFrame.zoom));
    }
    // Engines (M6-SHIP-FX-01): plumes by the hull's engine profile, a short flare in the plume when thrust starts
    // from rest or the stick goes to full (the engines' own rule; the camera is not involved), brake ports while
    // braking, the damage look by hull share.
    this.fx.clear();
    // M8-ENDGAME A1: the home monuments beside the first claim, as the flags say (made again only when that changes).
    this.monuments.sync(game.content, state, this.ship);
    if (!paused) this.fxClock += delta;
    for (const s of this.sanctums) s.frame(this.fxClock, this.deps.reducedMotion());
    if (this.playerFx) {
      const docked = state.dockedAt !== null;
      const speed = Math.hypot(ship.vx, ship.vy);
      const hitFrom = this.pendingHitFrom;
      this.pendingHitFrom = null;
      const braking = !docked && !paused && this.lastInput.brake && speed > SHIP_FX.brakeMinSpeed;
      this.stepCradle(this.playerFx, docked, braking, paused, delta);
      this.playerFx.update({
        dock: docked ? 1 : this.dockTarget(speed),
        hitFrom: paused ? null : hitFrom,
        x: sx,
        y: sy,
        heading,
        rawHeading: lerpAngle(prev.heading, ship.heading, alpha),
        vx: ship.vx,
        vy: ship.vy,
        throttle: docked ? 0 : ship.throttle,
        share,
        braking,
        surge: false,
        hullShare: state.combat.hull / (this.topSpeed.hullMax * 1000),
        dead: state.combat.hull <= 0,
        visible: shown,
        dtMs: paused ? 0 : delta,
        nowMs: this.fxClock,
        reducedMotion: this.deps.reducedMotion(),
        alpha: phased ? 0.45 : 1,
        life: this.playerLifeCues(paused, docked, delta),
      });
      // M8-ENDGAME A1: the look in the ship's livery with its decal (the look itself when it wears neither); render only.
      const seat = decalSeat(state.hullId);
      const seatShift = seat === null ? { dx: 0, dy: 0 } : this.playerFx.mountShift(seat.x + seat.size / 2, seat.y + seat.size / 2);
      applyLook(this.ship, this.dresser.look(this.playerFx.texture, cosmeticsLook(game.content, state), state.hullId, seatShift));
      const knock = this.playerFx.offset;
      if (knock.x !== 0 || knock.y !== 0) this.ship.setPosition(sx + knock.x, sy + knock.y);
      this.drawHeldRock(sx + knock.x, sy + knock.y, heading, shown, paused, delta);
    } else this.drawHeldRock(sx, sy, heading, false, paused, delta);
    // A cannon round shoves the hull a pixel back from its barrel on the tick it fires (M6-COMBAT-05,
    // src/render/muzzle-blast.ts); its guns ride the shove. None under Reduce motion.
    const blast = this.latestCannonShot();
    // Its moving parts take the round's recoil once per shot (M7-SHIP-LIFE).
    if (blast !== null && blast.since === 0 && this.lifeShotTick !== state.tick) {
      this.lifeShotTick = state.tick;
      this.playerFx?.fired(blast.angle);
    }
    const shove = blast === null ? { x: 0, y: 0 } : hullShove(blast.since, blast.angle, this.deps.reducedMotion());
    if (shove.x !== 0 || shove.y !== 0) this.ship.setPosition(this.ship.x + shove.x, this.ship.y + shove.y);
    // Every gun aims at the selected hostile inside its own arcs (M6-COMBAT-03, src/render/gun-pose.ts): turrets and side
    // mounts swivel, fixed mounts gimbal in their cone; outside its arcs a gun parks at its limit, dims and shows a tick
    // at the edge. Each shot kicks the gun back a pixel. Eased on real time; Reduce motion snaps and keeps it still.
    // Under manual aim (M7-COMBAT-ACTIVE) every gun follows the reticle instead, inside its own arcs, and kicks when the
    // domain has it firing.
    const armed = shipStats(game.content, state);
    const manual = game.aim !== null && state.dockedAt === null ? pilotGuns(game.content, state, armed, game.aim, gunsLive(state)) : null;
    // Under Aim per gun an Auto gun (M7-COMBAT-FIREMODES) follows its own target, not the reticle.
    const autoAt = manual === null ? null : autoFireHostile(game.content, state);
    const aimAt = state.dockedAt === null ? (game.aim !== null ? { x: game.aim.x, y: game.aim.y } : hostileById(state, state.target)) : null;
    const reach = aimAt === null ? 0 : armed.weaponRange + 120;
    const inReach = aimAt !== null && (manual !== null || Math.hypot(aimAt.x - x, aimAt.y - y) <= reach);
    const hot = aimAt !== null && state.combat.firing && gunsLive(state);
    const still = this.deps.reducedMotion();
    // Guns ride the part they are mounted on and the hull's knock-back (M6-SHIP-ANIM-01), and a shot's shove.
    const knocked = this.playerFx?.offset ?? { x: 0, y: 0 };
    const knock = { x: knocked.x + shove.x, y: knocked.y + shove.y };
    for (const k of this.kits) {
      const moved = this.playerFx?.mountShift(k.ax, k.ay) ?? { dx: 0, dy: 0 };
      const off = rotateAnchor(k.ax + moved.dx, k.ay + moved.dy, heading);
      const bx = sx + knock.x + Math.round(off.x);
      const by = sy + knock.y + Math.round(off.y);
      let px = bx;
      let py = by;
      let rotation = heading;
      let parked = false;
      if (k.mount !== null && k.aims) {
        // The gun's own arcs: its hardpoint's, cast from the hull (M6-COMBAT-05), the same the simulation fires by.
        const arcs = armed.weapons.find((w) => w.slot === k.slot)?.arcs ?? game.content.combat.mounts[k.mount].arcs;
        const autoGun = manual !== null && manual[armed.weapons.findIndex((w) => w.slot === k.slot)]?.mode === 'auto';
        const kitAt = autoGun ? autoAt : aimAt;
        const pose = gunPose(arcs, (autoGun || inReach) && kitAt !== null ? relativeBearing(heading, px, py, kitAt.x, kitAt.y) : null);
        k.angle = still ? pose.aim : easeWithin(arcs, k.angle, pose.aim, (delta / 1000) * (k.tracks ? 6 : 4));
        k.drawn = quantizeAim(arcs, k.angle, aimSteps(k.tracks));
        rotation = heading + k.drawn;
        parked = !pose.bears;
        if (!parked) k.parkedAt = null;
        else if (k.parkedAt === null) k.parkedAt = this.time.now;
        // Recoil: back along the barrel on the tick it fires (the combat rule's cadence and stagger).
        const wi = armed.weapons.findIndex((w) => w.slot === k.slot);
        const w = armed.weapons[wi];
        const kicks = manual !== null ? manual[wi]?.firing === true : hot && w !== undefined && pose.bears && aimAt !== null && Math.hypot(aimAt.x - x, aimAt.y - y) <= w.def.range;
        if (kicks && w !== undefined) {
          const since = [0, 1].find((t) => firesOn(w.def, state.tick - t, wi * GUN_STAGGER)) ?? null;
          const kick = recoilPixels(since, w.def.cadenceTicks >= 30, still);
          px -= Math.round(Math.sin(rotation) * kick);
          py += Math.round(Math.cos(rotation) * kick);
        }
      }
      k.sprite.setPosition(px, py).setRotation(rotation).setVisible(shown).setAlpha(phased ? 0.45 : 1);
      // Parked out of arc: a dark palette shade, so "can't bear" reads on the gun itself.
      if (parked) k.sprite.setTint(GUN_PARKED_TINT);
      else k.sprite.clearTint();
      k.base?.setPosition(bx, by).setRotation(heading).setVisible(shown).setAlpha(phased ? 0.45 : 1);
    }


    // The view's centre: the ship plus the lead and the push, whole pixels (the canvas may just have been resized).
    const push = pushOffset(this.rig);
    // Framing a docking: the eased share of the way to the berth (whole pixels).
    const toBerthX = Math.round((this.dockBerth.x - sx) * this.dockFrame.share);
    const toBerthY = Math.round((this.dockBerth.y - sy) * this.dockFrame.share);
    const fx = sx + this.rig.shownX + push.x + toBerthX;
    const fy = sy + this.rig.shownY + push.y + toBerthY;
    cam.setScroll(fx - Math.floor(cam.width / 2), fy - Math.floor(cam.height / 2));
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
    // A heavy gun's kick (M6-COMBAT-05): the view a pixel back from the shot for one frame; off under Reduce motion and
    // with Screen effects off.
    const kick = blast === null ? { x: 0, y: 0 } : cameraKick(blast.since, blast.angle, blast.heavy, this.deps.reducedMotion(), this.deps.screenEffects?.() ?? true);
    if (kick.x !== 0 || kick.y !== 0) cam.setScroll(cam.scrollX + kick.x, cam.scrollY + kick.y);
    // A kill's kick (M7-COMBAT-FEEL): a few pixels away from the blast, easing back; off under Reduce motion and with Screen effects off.
    if (this.killKickAt !== null) {
      const since = performance.now() - this.killKickAt.at;
      const k = killKick(since, this.killKickAt.angle, this.deps.reducedMotion(), this.deps.screenEffects?.() ?? true);
      if (k.x !== 0 || k.y !== 0) cam.setScroll(cam.scrollX + k.x, cam.scrollY + k.y);
      if (since > 200) this.killKickAt = null;
    }
    // A big hit's kick (M7-COMBAT-OOMPH): the view a pixel along the shot on the frame that shows it (a hitstop then
    // holds that frame); off under Reduce motion and with Screen effects off (src/render/hit-feel.ts `hitKick`).
    if (this.feelKickAt !== null) {
      const k = hitKick(0, this.feelKickAt.angle, this.feelKickAt.share, this.deps.reducedMotion(), this.deps.screenEffects?.() ?? true);
      if (k.x !== 0 || k.y !== 0) cam.setScroll(cam.scrollX + k.x, cam.scrollY + k.y);
      this.feelKickAt = null;
    }
    // Hit flashes in palette colours (none with reduced motion).
    this.shipFlashLeft = Math.max(0, this.shipFlashLeft - delta);
    if (this.shipFlashLeft > 0 && !this.deps.reducedMotion()) this.ship.setTint(0xef8269);
    else this.ship.clearTint();
    this.stepSky();
    for (const layer of this.layers) {
      // Parallax follows the view's centre (with the lead), so the far sky and the world move together.
      const px = Math.round(fx * layer.parallax);
      const py = Math.round(fy * layer.parallax);
      if (layer.tile) layer.tile.setTilePosition(px, py);
      else if (layer.landmark && layer.screenAnchor) {
        const [dx, dy] = driftOffset(layer.drift, this.skyClock?.t ?? 0);
        layer.landmark.setPosition(Math.round(cam.width * layer.screenAnchor[0]) - px + dx, Math.round(cam.height * layer.screenAnchor[1]) - py + dy);
      }
    }

    if (SPEED_EFFECTS_ENABLED) this.drawDust(share);
    else this.dust.clear();
    this.syncLooseRocks();
    this.syncFalserocks(sx, sy, heading);
    this.drawRocks(delta);
    this.syncTraffic(state.tick + alpha);
    this.syncDrones();
    this.syncHostiles();
    // Engine and damage particles (brake puffs, smoke, gas, sparks), shared budget; frozen while paused.
    this.fx.drawParticles(this.deps.isPaused() ? 0 : delta);
    // Engine wakes (Magitech R1): every ship has shed this frame's facets; frozen while paused.
    this.fx.drawWake(this.deps.isPaused() ? 0 : delta, this.deps.reducedMotion());
    this.syncAllies();
    this.syncEscorts();
    this.drawChord(x, y, alpha);
    this.shotAlpha = alpha;
    this.drawOverlay(sx, sy, heading, delta);
    if (state.dockedAt === null) this.engineLight(sx, sy, heading, this.shipMeta, ship.throttle, 0);
    this.publishLights();
    // Hit flashes count down in drawn frames.
    this.hitFeel.frameDrawn();
    // Arm the hold for the frames after this one, which shows the hit.
    if (this.freezePending > 0) {
      this.freezeLeft = this.freezePending;
      this.freezePending = 0;
    }
    this.deps.onFrame();
    const i = this.timing.n++ % 900;
    this.timing.sim[i] = t1 - t0;
    this.timing.update[i] = performance.now() - t1;
    this.timing.interval[i] = delta;
  }

  /** The Quor chord field (M7-ALIEN-01): rings, nodes, the next node's brackets, the standing node and strikes. */
  private drawChord(x: number, y: number, alpha: number): void {
    this.chordBack.clear();
    this.chordFront.clear();
    const { game } = this.deps;
    const state = game.state;
    const cam = this.cameras.main;
    const w = cam.width / cam.zoom;
    const h = cam.height / cam.zoom;
    this.chord.frame(
      {
        sector: sectorOf(game.content, state),
        flags: state.flags,
        tick: state.tick,
        alpha: this.deps.isPaused() ? 0 : alpha,
        shipX: x,
        shipY: y,
        viewX: cam.scrollX + (cam.width - w) / 2,
        viewY: cam.scrollY + (cam.height - h) / 2,
        viewW: w,
        viewH: h,
        still: this.deps.reducedMotion(),
        docked: state.dockedAt !== null,
        nowMs: this.fxClock,
      },
      this.chordBackSink,
      this.chordFrontSink,
    );
  }

  /**
   * Ship life v2 (M7-SHIP-LIFE-V2, docs/design/ship-life/motion-vocabulary.md): this frame's events for the player's
   * moving parts. Render memory only, read from events the scene already gets.
   */
  private lifeEvent(e: GameEvent): void {
    const state = this.deps.game.state;
    const cue = this.lifeEvents;
    if (e.type === 'Strafed') cue.strafe = e.side === 'right' ? 1 : -1;
    else if (e.type === 'Folded') cue.fold = true;
    else if (e.type === 'SpellCast' && e.spell !== 'fold') cue.cast = true;
    else if (e.type === 'MissileLaunched' && e.from === 'player') cue.launch = true;
    else if (e.type === 'VolleyDodged') cue.dodge = e.side === 'right' ? 1 : -1;
    else if (e.type === 'HeatRecovered') cue.heatRecovered = true;
    // M7-ROSTER-02-BELL: a Quor bell struck nearby; the Bell's tines answer it once (a hull without a `bell` move does nothing).
    else if (e.type === 'BellStruck' && Math.hypot(e.x - state.ship.x, e.y - state.ship.y) <= LIFE_BELL_WITHIN) cue.bell = true;
    else if (e.type === 'RockBumped') {
      const rock = state.asteroids.find((a) => a.id === e.asteroid);
      const ship = state.ship;
      cue.bumpFrom = rock ? Math.atan2(rock.y - ship.y, rock.x - ship.x) : Math.atan2(-Math.cos(ship.heading), Math.sin(ship.heading));
      cue.bumpPower = Math.min(1, e.speed / LIFE_BUMP_FULL);
    } else if (e.type === 'ShotMissed' && e.target === 'player') {
      // A near miss: a half jolt away from the shooter, at most every LIFE_FLINCH_GAP_MS.
      const now = performance.now();
      const foe = hostileById(state, e.shooter);
      if (foe && now - this.lifeFlinchAt >= LIFE_FLINCH_GAP_MS) {
        this.lifeFlinchAt = now;
        cue.flinchFrom = Math.atan2(foe.y - state.ship.y, foe.x - state.ship.x);
      }
    }
  }

  /** What the player's moving parts read this frame (M7-SHIP-LIFE-V2): the state and sim view, and the events gathered since the last frame. */
  /**
   * The Worldbreaker's cradle rig (M7-SHIP-SCALE-CAPITAL; rock capture ticket 2): from the read model, open the jaws
   * toward a rock that fits, close and lock them on a held one, hand it over at a dock, by moving the hull's jaw and
   * pin parts (render-only). A hull without jaws keeps them shut and shows no rock.
   */
  private stepCradle(fx: ShipFx, docked: boolean, braking: boolean, paused: boolean, delta: number): void {
    const { game } = this.deps;
    const state = game.state;
    const view = selectCradle(game.content, state);
    if (!view.grip) {
      this.cradleLet = false;
      return;
    }
    // The turn rate over the last tick (rad/s at the 30 Hz step).
    const d = state.ship.heading - game.previous.heading;
    const turnRate = paused ? 0 : Math.atan2(Math.sin(d), Math.cos(d)) * 30;
    const pose = stepCradleRig(this.cradleRig, {
      held: view.held,
      jaws: view.jaws,
      docked,
      braking: braking ? 1 : 0,
      turnRate,
      let: this.cradleLet,
      dtMs: paused ? 0 : delta,
      reducedMotion: this.deps.reducedMotion(),
    });
    this.cradleLet = false;
    for (const m of cradleRigMoves(pose)) fx.rig(m.part, m.dx, 0);
    // A rock leaving the jaws drifts on ahead from where it sat, then is gone (the domain keeps nothing of it).
    if (pose.let && this.heldRock?.visible) {
      const ship = state.ship;
      const v = CRADLE_RIG.driftPxPerS;
      this.driftRock = { x: this.heldRock.x, y: this.heldRock.y, vx: ship.vx + Math.sin(ship.heading) * v, vy: ship.vy - Math.cos(ship.heading) * v, ms: CRADLE_RIG.driftMs };
    }
    this.cradlePose = pose;
  }

  /** The cradle rig's pose this frame (its rock is null when none is held). */
  private cradlePose: CradleRigPose | null = null;
  /** The stasis field between the arms (M7-WORLDBREAKER-LOOK, src/render/stasis-field.ts), redrawn when its pixels change. */
  private stasisField: Phaser.GameObjects.Graphics | null = null;
  private stasisKey = '';
  private readonly stasisPixels: number[] = [];

  /** Draw the stasis field turned with the hull at (hx, hy), above the held rock and under the hull; hidden when off. */
  private drawStasisField(hx: number, hy: number, heading: number, radius: number | null): void {
    const pose = this.cradlePose;
    if (radius === null || pose === null || pose.rock === null || pose.field <= 0) {
      this.stasisField?.setVisible(false);
      return;
    }
    const still = this.deps.reducedMotion();
    const step = still ? -1 : Math.floor(this.fxClock / STASIS_FIELD.stepMs);
    const key = `${pose.jaw},${pose.pin},${pose.field},${pose.rock.x},${pose.rock.y},${radius},${step}`;
    this.stasisField ??= this.add.graphics();
    const g = this.stasisField;
    if (key !== this.stasisKey) {
      this.stasisKey = key;
      const n = stasisFieldPixels(pose, radius, this.fxClock, still, this.stasisPixels);
      g.clear();
      for (let i = 0; i < n; i++) {
        g.fillStyle(this.stasisPixels[i * 3 + 2]!, 1);
        g.fillRect(this.stasisPixels[i * 3]!, this.stasisPixels[i * 3 + 1]!, 1, 1);
      }
    }
    g.setPosition(hx, hy).setRotation(heading).setVisible(true);
  }

  /** Draw the held rock as its own sprite (its resource look, its size now) under the hull, or one drifting off. */
  private drawHeldRock(hx: number, hy: number, heading: number, shown: boolean, paused: boolean, delta: number): void {
    const { game, registry } = this.deps;
    const held = game.state.systems.cradle;
    const at = this.cradlePose?.rock ?? null;
    this.drawStasisField(hx, hy, heading, held !== null && at !== null && shown ? held.radius : null);
    if (held !== null && at !== null && shown) {
      this.driftRock = null;
      this.heldRadius = held.radius;
      const rock: AsteroidState = { id: held.rock, kind: heldKind(held), x: 0, y: 0, radius: held.radius, resource: held.resource, initialYield: held.initialYield, remaining: held.units };
      let frame = rockLook(game.content, held.sector, rock).sprite;
      if (!registry.sprites[frame]) frame = `${game.content.resources.get(held.resource)!.asteroidSprite}.${rock.kind}`;
      this.heldRock ??= this.add.image(0, 0, 'sprites', frame);
      const off = rotateAnchor(CRADLE_RIG.rockAt[0] + at.x, CRADLE_RIG.rockAt[1] + at.y, heading);
      this.heldRock.setFrame(frame).setPosition(Math.round(hx + off.x), Math.round(hy + off.y)).setRotation(heading).setVisible(true);
      this.children.moveBelow(this.heldRock, this.ship);
      // The field over the rock, under the hull.
      if (this.stasisField?.visible) this.children.moveBelow(this.stasisField, this.ship);
      return;
    }
    const drift = this.driftRock;
    if (drift !== null && this.heldRock !== null) {
      if (!paused) {
        drift.x += (drift.vx * delta) / 1000;
        drift.y += (drift.vy * delta) / 1000;
        drift.ms -= delta;
      }
      if (drift.ms > 0) {
        this.heldRock.setPosition(Math.round(drift.x), Math.round(drift.y)).setVisible(true);
        return;
      }
      this.driftRock = null;
    }
    this.heldRock?.setVisible(false);
  }

  private playerLifeCues(paused: boolean, docked: boolean, delta: number): LifeCues {
    const { game } = this.deps;
    const state = game.state;
    const ev = this.lifeEvents;
    this.lifeEvents = { ...NO_LIFE_EVENTS };
    const sys = state.systems;
    const shieldMax = this.topSpeed.shieldMax * 1000;
    const shield = state.combat.shield;
    // The Arcshell refilling: it rose since the last frame and is not full (held a moment, it rises in ticks).
    if (!paused) this.lifeChargeMs = this.lifeShield >= 0 && shield > this.lifeShield && shield < shieldMax ? LIFE_CHARGE_HOLD_MS : Math.max(0, this.lifeChargeMs - delta);
    const broke = !paused && this.lifeShield > 0 && shield <= 0 && shieldMax > 0;
    this.lifeShield = shield;
    // The side thrusters ready again after a kick.
    const strafe = game.content.hulls.get(state.hullId)?.strafe ?? null;
    const ready = state.tick >= sys.strafe.readyTick;
    const strafeReady = strafe !== null && sys.strafe.side !== null && ready && !this.lifeStrafeReady;
    this.lifeStrafeReady = ready;
    const ship = state.ship;
    // Weapons hot: you fired lately, your guns are on a target, or a hostile is on the attack near you.
    const fired = sys.pilotFire.tick > 0 && state.tick - sys.pilotFire.tick < LIFE_COMBAT_TICKS;
    const engaged = hostiles(state).some((h) => h.mode === 'attack' && Math.hypot(h.x - ship.x, h.y - ship.y) <= LIFE_ENGAGED_WITHIN);
    // M7-ROSTER-02-VOW: the threat a part points at: the hostile locked as the target, else the nearest one attacking.
    let threat = hostileById(state, state.target);
    if (threat === null) {
      let best = LIFE_ENGAGED_WITHIN;
      for (const h of hostiles(state)) {
        const d = Math.hypot(h.x - ship.x, h.y - ship.y);
        if (h.mode === 'attack' && d <= best) {
          best = d;
          threat = h;
        }
      }
    }
    const cap = this.topSpeed.cargo;
    return {
      strafeKick: paused ? 0 : ev.strafe,
      strafeReady: !paused && strafeReady,
      heat: Math.min(1, sys.heat / 100_000),
      heatLocked: sys.overheatedTick !== null,
      heatRecovered: !paused && ev.heatRecovered,
      cargo: cap > 0 ? Math.min(1, cargoUsed(state.cargo) / cap) : 0,
      wardCharging: !docked && this.lifeChargeMs > 0,
      wardBroke: broke,
      mining: !docked && state.mining.active,
      scanning: !docked && ((this.pulseAge !== null && this.pulseAge < LIFE_SCAN_S) || state.scanner.deep !== null),
      combat: !docked && (fired || (state.combat.firing && hostileById(state, state.target) !== null) || engaged),
      warp: this.laneTransit,
      // M7-SHIP-LIFE-03: a hostile selected as the target (the lock the reticle draws), and a boarding link running.
      locked: !docked && hostileById(state, state.target) !== null,
      boarding: !docked && state.boarding !== null,
      aimAt: docked || threat === null ? null : Math.atan2(threat.y - ship.y, threat.x - ship.x),
      fold: !paused && ev.fold,
      cast: !paused && ev.cast,
      bell: !paused && ev.bell,
      launch: !paused && ev.launch,
      dodge: paused ? 0 : ev.dodge,
      bumpFrom: paused ? null : ev.bumpFrom,
      bumpPower: ev.bumpPower,
      flinchFrom: paused ? null : ev.flinchFrom,
    };
  }

  /**
   * The gathering view's target (M8-ENDGAME Z1, src/render/flight-camera.ts `gatheringViewTarget`): the first station
   * kit in this sector whose gathering is on (its flag set, its end flag not) with the ship near it. Read-only.
   */
  private gatheringTarget(state: GameState, ship: { readonly x: number; readonly y: number }, restWidth: number): ReturnType<typeof gatheringViewTarget> {
    for (const { rig, station } of this.stationRigs) {
      const g = rig.kit.gathering;
      if (g === undefined || state.flags[g.when] !== true || state.flags[g.unless] === true) continue;
      const box = { x0: station.x + g.x0, y0: station.y + g.y0, x1: station.x + g.x1, y1: station.y + g.y1, near: g.near };
      const want = gatheringViewTarget(ship, box, restWidth, LOGICAL_HEIGHT);
      if (want !== null) return want;
    }
    return null;
  }

  /**
   * The longest ship the big-ship view should fit (M7-SHIP-SCALE-PILOT): the player's own hull, and a hostile locked as
   * the target within `BIG_SHIP_VIEW.nearPx` (its hull's measured length when it flies a player hull's sprite, else its
   * sprite's height). Read-only.
   */
  private bigShipLength(): number {
    const { game, registry } = this.deps;
    const state = game.state;
    let length = game.content.hulls.get(state.hullId)?.turning.lengthPx ?? 0;
    const foe = state.dockedAt === null ? hostileById(state, state.target) : null;
    if (foe !== null && Math.hypot(foe.x - state.ship.x, foe.y - state.ship.y) <= BIG_SHIP_VIEW.nearPx) {
      const sprite = game.content.enemies.get(foe.def)?.sprite;
      if (sprite !== undefined) {
        const hull = [...game.content.hulls.values()].find((h) => h.sprite === sprite);
        length = Math.max(length, hull?.turning.lengthPx ?? registry.sprites[sprite]?.size[1] ?? 0);
      }
    }
    return length;
  }

  /** Speed as a share of the fitted top speed (the speed gauge's number, src/application/hud-views.ts). */
  private speedShare(): number {
    const { game } = this.deps;
    const state = game.state;
    if (this.topSpeed.revision !== state.revision) {
      const stats = shipStats(game.content, state);
      this.topSpeed = { revision: state.revision, value: stats.maxSpeed, hullMax: Math.max(1, stats.hullMax), shieldMax: stats.shieldMax, cargo: stats.cargoCapacity };
    }
    const top = this.topSpeed.value;
    return top > 0 ? Math.min(1, Math.hypot(state.ship.vx, state.ship.vy) / top) : 0;
  }

  /**
   * Near-field dust (M6-FEEL-01, src/render/motion-dust.ts): specks fixed in space that stream past as you fly, more of
   * them with speed, drawn as stepped streaks from 40% of top speed. Hard pixels in two palette tones; none while
   * docked. Reduce motion keeps a few still specks (no streaks).
   */
  private drawDust(share: number): void {
    const g = this.dust;
    g.clear();
    const state = this.deps.game.state;
    if (state.dockedAt !== null) return;
    const cam = this.cameras.main;
    const specks = dustSpecks({ scrollX: cam.scrollX, scrollY: cam.scrollY, width: cam.width, height: cam.height, vx: state.ship.vx, vy: state.ship.vy, share, reducedMotion: this.deps.reducedMotion() });
    for (const d of specks) {
      const head = d.near ? 0xa7bbc4 : 0x435a73;
      if (d.tx !== 0 || d.ty !== 0) {
        // The streak: a bright half by the speck and a dim half trailing off, one-pixel lines on pixel centres.
        const mx = d.x + Math.round(d.tx / 2);
        const my = d.y + Math.round(d.ty / 2);
        g.lineStyle(1, head, 0.75).lineBetween(d.x + 0.5, d.y + 0.5, mx + 0.5, my + 0.5);
        g.lineStyle(1, d.near ? 0x6c7a93 : 0x253651, 0.6).lineBetween(mx + 0.5, my + 0.5, d.x + d.tx + 0.5, d.y + d.ty + 0.5);
      }
      g.fillStyle(head, 1).fillRect(d.x, d.y, 1, 1);
    }
  }

  private drawOverlay(sx: number, sy: number, heading: number, delta: number): void {
    const { game } = this.deps;
    const state = game.state;
    const g = this.overlay;
    g.clear();
    this.underShots.clear();
    this.wardBack.clear();
    // Misses are drawn while they fly past; anything older than four seconds is gone.
    for (const [k, m] of this.misses) if (state.tick - m.tick > 120 || m.tick > state.tick) this.misses.delete(k);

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
        else if (def.turret !== null || def.shield !== null || def.trade !== null || def.shipyard !== null) lamp = !wantsPower(def, b, game.content) ? 'none' : power.powered.has(b.id) ? 'ok' : 'stuck';
        if (lamp === 'ok') g.fillStyle(0x74c5b3, 1).fillRect(lx, ly, 2, 2);
        else if (lamp === 'stuck' && this.frameCount % 60 < 30) g.fillStyle(0xef8269, 1).fillRect(lx, ly, 2, 2);
      }
    }

    // A powered shield field over the ship while a raider is about: a faint ring, brighter as it takes fire.
    const all = hostiles(state);
    if (all.length > 0 && state.dockedAt === null) {
      const cover = shieldCover(game.content, state, state.ship.x, state.ship.y);
      // Our colony's ward (Magitech R3: violet; pale blue before). The breath is held still under Reduce motion.
      const breath = !this.deps.reducedMotion() && this.frameCount % 120 < 60 ? 0.1 : 0;
      if (cover !== null) g.lineStyle(1, OUR_MARKS.ward, 0.25 + breath).strokeCircle(Math.round(cover.x), Math.round(cover.y), Math.round(cover.radius));
    }
    // Turret tracers: the guns hit every tick (turretShots, the same rule the combat step uses); the bursts are drawn two ticks in three.
    for (const enemy of all) for (const shot of turretShots(game.content, state, enemy, all)) {
      const d = Math.hypot(enemy.x - shot.x, enemy.y - shot.y) || 1;
      const ux = (enemy.x - shot.x) / d;
      const uy = (enemy.y - shot.y) / d;
      const phase = state.tick % 3;
      if (phase === 2) continue;
      // Ours (M6-COMBAT-01): a violet-edged dash (Magitech R1) with a solid trail, and the pale muzzle cross at the barrels.
      const from = 6 + phase * Math.min(40, d / 3);
      const to = Math.min(d, from + 18);
      drawBolt(g, 'ours', Math.round(shot.x + ux * 5), Math.round(shot.y + uy * 5), Math.round(shot.x + ux * to), Math.round(shot.y + uy * to), (from + 4) / Math.max(1, to), MAGIC_VIOLET[5], 5);
      if (phase === 0) drawFlash(g, 'ours', Math.round(shot.x + ux * 5), Math.round(shot.y + uy * 5));
    }

    const target = selectTarget(game.content, state);
    if (target) {
      // Corner brackets: shape, not colour, marks the selection.
      const r = Math.round(target.radius + 5);
      const arm = Math.max(3, Math.round(r / 3));
      const tx = Math.round(target.x);
      const ty = Math.round(target.y);
      const inRange = target.action.kind !== 'none' && target.action.enabled;
      const locked = hostileById(state, target.id);
      if (locked !== null) {
        // A hostile: the lock-on reticle (M6-COMBAT-03, src/render/lock-reticle.ts). Coral brackets (theirs) that snap in
        // with each of your shots, violet lock notches (ours, Magitech R3) and a pip; Reduce motion keeps them still and
        // marks firing with solid strokes instead.
        this.drawLock(g, tx, ty, r, target.hostile === true);
      } else {
        // Coral for a hostile; violet (ours, Magitech R3) for an ally or anything you can act on now; steel otherwise.
        g.lineStyle(1, target.hostile ? 0xef8269 : target.ally ? OUR_MARKS.ally : inRange ? OUR_MARKS.inReach : 0xa7bbc4, 1);
        for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          g.lineBetween(tx + dx * r, ty + dy * r, tx + dx * (r - arm), ty + dy * r);
          g.lineBetween(tx + dx * r, ty + dy * r, tx + dx * r, ty + dy * (r - arm));
        }
        if (inRange && this.frameCount % 40 < 20) g.fillStyle(OUR_MARKS.inReach, 1).fillRect(tx - 1, ty - r - 4, 2, 2);
      }
    }
    // Your guns parked at their arc's edge: a short tick there (src/render/gun-pose.ts).
    this.drawGunLimits(g);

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

    this.drawBands(g);
    this.drawEdge(g, sx, sy);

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

    // Set pieces: zones, run rings, the convoy's road ahead; allies with their markers and the lock on you.
    this.drawSetPieces(g, sx, sy);
    // Chapter 6: shells, the guarded limb, nodules, consoles, dark beacons, agitation, spores.
    this.drawNacre(g, sx, sy);

    // Combat: tracers both ways, a shield ring when the shield takes a hit, red edge marker. Every hostile, lead and wing.
    for (const enemy of all) this.drawHostile(g, enemy, sx, sy);
    // The player's guns: every fitted weapon in reach and in arc fires from its own muzzle, in its own style and cadence.
    this.drawPlayerGuns(g, sx, sy, heading);
    this.drawConjures(sx, sy, heading, delta);
    this.drawShields(g, sx, sy, heading, delta);
    this.drawSpells(sx, sy, heading);
    // Missiles in flight, out of the muzzle that launched them.
    this.drawMissiles(g, heading);
    // Manual aim's reticle (M7-COMBAT-ACTIVE), over the ships and the fire.
    this.drawAimReticle(g);
    // Point defence kills and missile hits: a tracer from the gun and a small ring that grows and fades.
    this.pops = this.pops.filter((p) => {
      p.age += delta / 350;
      if (p.age >= 1) return false;
      if (p.from && p.age < 0.3) g.lineStyle(1, 0xffe1a0, 1).lineBetween(Math.round(p.from.x), Math.round(p.from.y), Math.round(p.x), Math.round(p.y));
      g.lineStyle(2, p.colour, 1 - p.age).strokeCircle(Math.round(p.x), Math.round(p.y), Math.round(3 + p.age * 9));
      if (p.age < 0.25) g.fillStyle(0xffffff, 1).fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
      return true;
    });
    // Overheated: vents puff from both flanks (stepped grey pixels; still with Reduce motion), and a phased hull wears a violet ring.
    if (state.dockedAt === null && isOverheated(state)) {
      for (const side of [-1, 1]) {
        const off = rotateAnchor(side * Math.max(6, this.shipMeta.pivot[0] - 4), 4, heading);
        for (let k = 0; k < 3; k++) {
          const rise = this.deps.reducedMotion() ? k * 2 : ((this.frameCount + k * 7) % 20) / 2;
          g.fillStyle(k === 0 ? 0xd7e0de : 0xa7bbc4, 0.9 - k * 0.25).fillRect(sx + Math.round(off.x + side * rise), sy + Math.round(off.y - rise * 0.4), 2, 2);
        }
      }
    }
    if (state.dockedAt === null && phaseActive(state)) this.dashedRing(g, sx, sy, Math.max(16, Math.ceil(Math.max(this.shipMeta.size[0], this.shipMeta.size[1]) / 2) + 3), 0xbba5e5, 0.8, this.deps.reducedMotion() ? 0 : (this.frameCount % 90) / 90);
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
      this.light(f.x, f.y, 50 + r * 2, 1 - f.age);
      const fade = 1 - f.age;
      g.fillStyle(0x883a47, 0.8 * fade).fillCircle(Math.round(f.x), Math.round(f.y), r + 3);
      g.fillStyle(0xef8269, fade).fillCircle(Math.round(f.x), Math.round(f.y), r);
      if (f.age < 0.6) g.fillStyle(0xffd6a8, 1 - f.age / 0.6).fillCircle(Math.round(f.x), Math.round(f.y), Math.max(2, Math.round(r * 0.55 * (1 - f.age))));
      return true;
    });
    this.drawJuice(g, sx, sy, delta);
    const feelStart = performance.now();
    this.drawHitFeel(delta);
    let feelMs = performance.now() - feelStart;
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
      // Magitech R1: a thin violet cut (coral before).
      g.lineStyle(1, state.tick % 6 < 3 ? MAGIC_VIOLET[3] : MAGIC_VIOLET[4], 1).lineBetween(bx, by, Math.round(bx + ((rock.x - bx) / dist) * reach), Math.round(by + ((rock.y - by) / dist) * reach));
    }

    // The mining emitters (M6-COMBAT-05, M6-HARDPOINTS-01): one small head per fitted mining module, on its own slot's
    // emitter, that swivels toward the selected rock inside the arcs its beam clears the hull (content/hull-arcs.json)
    // and parks at its limit (ochre tip) when the rock is where its beam would cross the ship. Shown while a rock is
    // selected; each fitted module cuts with its own beam. Presentation only: the simulation cuts as before (the mining
    // rate is the fitted modules' sum, src/domain/stats.ts).
    // An opened extra spot holding a mining laser (M6-HARDPOINTS-02) cuts from its own emitter too.
    const hullDef = game.content.hulls.has(state.hullId) ? shipHull(game.content, state) : undefined;
    const rock = state.asteroids.find((a) => a.id === state.target);
    const spotCutters = Object.entries(state.fit).filter(([slot, i]) => /^extra-\d+$/.test(slot) && (game.content.modules.get(state.modules[i]!)?.effects.miningRateMilli ?? 0) > 0).map(([slot]) => slot);
    const emitters = hullDef === undefined || rock === undefined || state.dockedAt !== null ? [] : miningEmitters(hullDef, spotCutters).filter((e) => state.fit[e.slot] !== undefined);
    const heads = emitters.map((e) => {
      const at = rotateAnchor(e.at[0], e.at[1], heading);
      return { at, head: cutterHead(e, heading, relativeBearing(heading, sx + at.x, sy + at.y, rock!.x, rock!.y)) };
    });
    if (this.ship.visible) {
      for (const { head } of heads) {
        const ox = sx + head.base.x;
        const oy = sy + head.base.y;
        g.fillStyle(EDGE_TICK_RIM, 1);
        for (const p of head.pixels) g.fillRect(ox + p.x - 1, oy + p.y - 1, 3, 3);
        for (const p of head.pixels) g.fillStyle(p.tip ? (head.bears ? MAGIC_VIOLET[4] : 0xe2ad58) : 0xa7bbc4, 1).fillRect(ox + p.x, oy + p.y, 1, 1);
      }
    }
    if (state.mining.active && target) {
      // A beam from each fitted emitter's head (its tip) to the rock face; with the rock where a head cannot turn, from
      // the hull's edge facing it, so no beam is drawn across the ship. A hull with no emitter data cuts from its nose.
      const fallback = this.shipMeta.anchors.find((a) => a.type === 'beam') ?? { x: 0, y: -this.shipMeta.pivot[1] };
      const origins: { x: number; y: number }[] = heads.length === 0 ? [{ x: sx + Math.round(rotateAnchor(fallback.x, fallback.y, heading).x), y: sy + Math.round(rotateAnchor(fallback.x, fallback.y, heading).y) }] : [];
      const rim = Math.max(4, this.shipMeta.collisionRadius ?? Math.max(this.shipMeta.size[0], this.shipMeta.size[1]) / 2);
      let parked = false;
      for (const { head } of heads) {
        if (head.bears) origins.push({ x: sx + head.base.x + head.tip.x, y: sy + head.base.y + head.tip.y });
        else if (!parked) {
          // Every parked head shares the one beam from the hull's edge (several there would draw one thick line).
          parked = true;
          const t = Math.hypot(target.x - sx, target.y - sy) || 1;
          origins.push({ x: Math.round(sx + ((target.x - sx) / t) * rim), y: Math.round(sy + ((target.y - sy) / t) * rim) });
        }
      }
      const pulse = state.tick % 6 < 3;
      const still = this.deps.reducedMotion();
      origins.forEach(({ x: bx, y: by }, i) => {
        const d = Math.hypot(target.x - bx, target.y - by) || 1;
        const reach = Math.max(0, d - target.radius * 0.7);
        const ux = (target.x - bx) / d;
        const uy = (target.y - by) / d;
        const ex = Math.round(bx + ux * reach);
        const ey = Math.round(by + uy * reach);
        // Magitech R1 (docs/adr/0003-magitech-direction.md): the beam sings a seam. Violet with a pale core and a little
        // cyan flicker running along it; where it touches rock the mining sigil (a circle split by a line) turns, and
        // motes drift off the cut. Presentation only; Reduce motion keeps the sigil still and drops the flicker and motes.
        g.lineStyle(3, pulse ? MAGIC_VIOLET[2] : MAGIC_VIOLET[3], 0.9).lineBetween(bx, by, ex, ey);
        g.lineStyle(1, MAGIC_VIOLET[5], 1).lineBetween(bx, by, ex, ey);
        if (!still) for (let t = ((state.tick * 2 + i * 3) % 9) + 2; t < reach - 2; t += 9) g.fillStyle(PRISM[1], 1).fillRect(Math.round(bx + ux * t), Math.round(by + uy * t), 1, 1);
        const pose = sigilPose(this.fxClock + i * 211, still);
        drawSigil(this.plotOverlay, ex, ey, pose.r, pose.turn);
        drawMotes(this.plotOverlay, ex, ey, this.fxClock + i * 333, still);
      });
    }

    // Edge markers for off-screen places: square = station, diamond = contact, triangle = current target.
    const cam = this.cameras.main;
    const margin = 7;
    const avoid = this.deps.hudBoxes();
    this.edgeMarks = [];
    const mark = (wx: number, wy: number, shape: 'square' | 'diamond' | 'triangle' | 'ring' | 'chevron', colour: number): void => {
      const lx = wx - cam.scrollX;
      const ly = wy - cam.scrollY;
      // On the edge band, slid out from under the minimap, the buttons and the status boxes.
      const at = edgeMarkerPoint(lx, ly, cam.width, cam.height, margin, avoid);
      if (at === null) return;
      this.edgeMarks.push(at);
      const mx = Math.round(cam.scrollX + at.x);
      const my = Math.round(cam.scrollY + at.y);
      g.lineStyle(1, colour, 1).fillStyle(colour, 1);
      if (shape === 'square') g.strokeRect(mx - 3, my - 3, 6, 6);
      else if (shape === 'ring') g.strokeCircle(mx, my, 4);
      else if (shape === 'chevron') {
        const a = Math.atan2(ly - cam.height / 2, lx - cam.width / 2);
        g.fillTriangle(mx + Math.cos(a) * 6, my + Math.sin(a) * 6, mx + Math.cos(a + 2.4) * 5, my + Math.sin(a + 2.4) * 5, mx + Math.cos(a - 2.4) * 5, my + Math.sin(a - 2.4) * 5);
      } else if (shape === 'diamond') g.strokePoints([{ x: mx, y: my - 4 }, { x: mx + 4, y: my }, { x: mx, y: my + 4 }, { x: mx - 4, y: my }], true);
      else g.fillTriangle(mx - 4, my + 3, mx + 4, my + 3, mx, my - 4);
    };
    // A sanctum is marked once it is charted (M7-SANCTUM-01): before that it is found, not pointed at.
    for (const st of sector.stations) if (st.id !== state.target && stationCharted(state, st)) mark(st.x, st.y, 'square', isSanctum(st) ? 0xbba5e5 : 0xa7bbc4);
    for (const cs of sector.claimSites) if (cs.id !== state.target) mark(cs.x, cs.y, 'square', 0xe2ad58);
    for (const gt of sector.gates) if (gt.id !== state.target) mark(gt.x, gt.y, 'ring', 0x74c5b3);
    // A salvage find (M6-WORLD-02): a slow amber ring round the pod, a diamond at the screen edge.
    const find = state.dockedAt === null ? activeFind(game.content, state) : null;
    if (find !== null) {
      this.dashedRing(g, Math.round(find.x), Math.round(find.y), game.content.randomEncounters.pickupRadius, 0xe2ad58, this.frameCount % 60 < 40 ? 0.9 : 0.5, this.deps.reducedMotion() ? 0 : (this.frameCount % 240) / 240);
      mark(find.x, find.y, 'diamond', 0xffe1a0);
    }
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
    for (const h of all) if (h.id !== state.target) mark(h.x, h.y, 'triangle', 0xef8269);
    // Allies off screen: a teal diamond each; the next run waypoint and a live zone get a chevron.
    for (const a of alliesHere(game.content, state)) if (a.ship.id !== state.target) mark(a.ship.x, a.ship.y, 'diamond', OUR_MARKS.ally);
    for (const sm of scenarioMarkers(game.content, state)) if (sm.kind === 'run-next' || sm.kind === 'run-start' || sm.kind === 'zone' || sm.kind === 'zone-armed') mark(sm.x, sm.y, 'chevron', sm.kind === 'zone' ? 0xef8269 : 0xc2f1da);
    if (target) mark(target.x, target.y, 'triangle', target.hostile ? 0xef8269 : OUR_MARKS.inReach);
    // Signals a pulse found but nobody has charted: a standing violet hint at the edge.
    for (const l of sector.landmarks) if (l.id !== state.target && state.flags[`signal.${l.id}`] && !state.flags[`seen.${l.id}`] && landmarkShown(l, state)) mark(l.x, l.y, 'diamond', 0xb48ee0);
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

    // Hit feel's numbers and the edge flash of hits on you, over everything else in the world (M7-COMBAT-OOMPH).
    const topStart = performance.now();
    const still = this.deps.reducedMotion();
    this.hitFeel.drawNumbers(this.feelSink, (id) => {
      const e = this.hostileSprites.get(id);
      const def = e === undefined ? undefined : this.deps.game.content.enemies.get(e.def);
      return e === undefined ? null : { x: e.sprite.x, y: e.sprite.y, radius: def?.collisionRadius ?? 8 };
    }, still);
    this.hitFeel.drawEdges(this.feelSink, cam.scrollX, cam.scrollY, cam.width, cam.height, still);
    feelMs += performance.now() - topStart;
    this.hitFeel.noteDraw(feelMs);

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
