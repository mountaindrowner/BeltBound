import type { GameEvent } from '../domain/state.ts';
import { MAGIC_VIOLET } from './magic-palette.ts';

/**
 * Hit feel (M7-COMBAT-OOMPH, owner 2026-12-13: "i want it to feel more meaningful with each hit"). Pure rules for how a
 * hit is drawn: its size against the target, which gun made it, the flash, the stagger, the impact, the damage number,
 * the chip on a bar, the damage look of a hurt hull, the edge flash and shake of a hit on you, and the scaled hitstop.
 * Presentation only: everything is decided from events and state the simulation already has, nothing here reads or
 * writes a game rule. src/render/hit-feel-fx.ts keeps the pools and draws; src/render/flight-scene.ts and
 * src/ui/hud.ts call in. Whole pixels and palette colours (art/style/palette.json) everywhere.
 *
 * The **share** of a hit is what it took (shield plus hull, milli-points) against the target's full shield plus hull,
 * with that pool capped at `HIT_FEEL.poolCap`, so a railgun slug still lands big on a boss with thousands of points.
 */

export const HIT_FEEL = {
  /** The pool a hit is measured against is the target's full shield plus hull, at most this (milli-points). */
  poolCap: 400_000,
  /** Share bounds of the tiers: tiny below `small`, small, medium, big, crit (the old crit share, M7-COMBAT-FEEL). */
  small: 0.015,
  medium: 0.04,
  big: 0.08,
  crit: 0.125,
  /** A hit this big or bigger holds the frame four frames. */
  huge: 0.25,
  /** The struck hull's flash: at most one each this long per hostile (ms; three a second at most, flash-safe). */
  flashGapMs: 334,
  /** The stagger eases back over this long (ms). */
  staggerMs: 150,
  /** At most this many impacts from one HostileHit event (one per gun that hit). */
  partsMax: 3,
} as const;

/** Which gun made a hit, as drawn: the six player guns, a spell, or anything else (turrets, allies). */
export type HitWeapon = 'autocannon' | 'pulse' | 'ion' | 'rail' | 'plasma' | 'missile' | 'spell' | 'other';

/** 0 tiny, 1 small, 2 medium, 3 big, 4 crit. */
export type HitTier = 0 | 1 | 2 | 3 | 4;

const WEAPON_BY_MODULE: Readonly<Record<string, HitWeapon>> = {
  'module.weapon.autocannon-mk1': 'autocannon',
  'module.weapon.pulse-laser-mk1': 'pulse',
  'module.weapon.ion-cannon-mk1': 'ion',
  'module.weapon.railgun-mk1': 'rail',
  'module.weapon.plasma-lance-mk1': 'plasma',
  'module.weapon.missile-rack-mk1': 'missile',
};

/** A fitted gun's look by its module (editions share their gun's). */
export function weaponOf(module: string): HitWeapon {
  return WEAPON_BY_MODULE[module] ?? WEAPON_BY_MODULE[module.replace(/\.(efficient|heavy|precision)$/, '')] ?? 'other';
}

/** The heavy guns: they stagger the hull a pixel further. */
export function heavyWeapon(w: HitWeapon): boolean {
  return w === 'rail' || w === 'plasma' || w === 'missile';
}

/** The pool a hit is measured against (milli-points): the full shield plus hull, capped; 0 when unknown. */
export function feelPool(fullMilli: number): number {
  return Number.isFinite(fullMilli) && fullMilli > 0 ? Math.min(fullMilli, HIT_FEEL.poolCap) : 0;
}

/** A hit's share, 0..1, of the target's (capped) full shield plus hull. */
export function hitShare(dealtMilli: number, fullMilli: number): number {
  const pool = feelPool(fullMilli);
  if (pool <= 0 || !Number.isFinite(dealtMilli) || dealtMilli <= 0) return 0;
  return Math.min(1, dealtMilli / pool);
}

export function hitTier(share: number): HitTier {
  const s = Number.isFinite(share) ? share : 0;
  return s >= HIT_FEEL.crit ? 4 : s >= HIT_FEEL.big ? 3 : s >= HIT_FEEL.medium ? 2 : s >= HIT_FEEL.small ? 1 : 0;
}

/** One gun's part of a hit: what it was and its share. */
export interface HitPart {
  readonly weapon: HitWeapon;
  readonly dealt: number;
  readonly share: number;
}

/**
 * The parts of a HostileHit to draw: one per gun that put damage in (`byGun`, the event's `guns`; `modules` your
 * fitted guns by the same index), biggest first, at most `HIT_FEEL.partsMax`. A missile's hit, a spell's or any other
 * (no `guns`) is one part. A hit that did nothing (all deflected) has no parts. Pure.
 */
export function hitParts(byGun: readonly number[] | undefined, modules: readonly string[], source: 'missile' | 'spell' | 'other', dealt: number, fullMilli: number): HitPart[] {
  if (!(dealt > 0)) return [];
  if (byGun !== undefined) {
    const parts: HitPart[] = [];
    for (let i = 0; i < byGun.length; i++) {
      const d = byGun[i] ?? 0;
      if (d > 0) parts.push({ weapon: weaponOf(modules[i] ?? ''), dealt: d, share: hitShare(d, fullMilli) });
    }
    if (parts.length > 0) return parts.sort((a, b) => b.dealt - a.dealt).slice(0, HIT_FEEL.partsMax);
  }
  return [{ weapon: source, dealt, share: hitShare(dealt, fullMilli) }];
}

// ---------- The struck hull: flash and stagger ----------

/** Palette white (vela-alloy) and pale steel (steel 4). */
export const FLASH_WHITE = 0xffffff;
export const FLASH_PALE = 0xd7e0de;

/**
 * The struck hull's flash: a pale silhouette for one drawn frame, white for two on a big hit; none under Reduce
 * motion, none within `HIT_FEEL.flashGapMs` of the last one on this hostile (at most three a second). Shield hits do
 * not flash the hull (the bubble takes it). Pure.
 */
export function hullFlash(lastAt: number, now: number, share: number, still: boolean): { readonly frames: number; readonly colour: number } | null {
  if (still || !Number.isFinite(now) || now - lastAt < HIT_FEEL.flashGapMs) return null;
  const tier = hitTier(share);
  return { frames: tier >= 3 ? 2 : 1, colour: tier >= 2 ? FLASH_WHITE : FLASH_PALE };
}

/** How far a hit shoves the drawn hull (whole pixels, 0..3): by share, a pixel more for a heavy gun. */
export function staggerPixels(share: number, weapon: HitWeapon): number {
  const tier = hitTier(share);
  const base = tier >= 3 ? 3 : tier === 2 ? 2 : tier === 1 ? 1 : 0;
  return Math.min(3, heavyWeapon(weapon) ? Math.max(1, base + 1) : base);
}

/**
 * The drawn hull's offset `ageMs` after a stagger of `px` along `angle` (the shot's direction, from the shooter): out
 * at once, back in whole-pixel steps over `HIT_FEEL.staggerMs`. Nothing under Reduce motion. The simulated ship never
 * moves. Pure.
 */
export function staggerOffset(ageMs: number, angle: number, px: number, still: boolean): { readonly x: number; readonly y: number } {
  if (still || !(px > 0) || !Number.isFinite(ageMs) || ageMs < 0 || ageMs >= HIT_FEEL.staggerMs || !Number.isFinite(angle)) return { x: 0, y: 0 };
  const k = Math.ceil(px * (1 - ageMs / HIT_FEEL.staggerMs));
  return { x: Math.round(Math.cos(angle) * k) + 0, y: Math.round(Math.sin(angle) * k) + 0 };
}

// ---------- Impacts ----------

/** How a hit throws its particles. */
export type ImpactThrow = 'back' | 'through' | 'radial' | 'glance';

/**
 * What one impact is made of, sized by its tier (whole pixels, palette ramps hot to cold). Counts are the full ones;
 * Reduce motion halves them (at least one), and nothing that clings flickers.
 */
export interface ImpactSpec {
  readonly weapon: HitWeapon | 'ricochet';
  /** Hot sparks (1 px dots, or streaks for `streaks`), thrown `throw`, `speed` u/s, living `life` s. */
  readonly sparks: number;
  readonly streaks: boolean;
  readonly throw: ImpactThrow;
  readonly spread: number;
  readonly speed: readonly [number, number];
  readonly life: readonly [number, number];
  readonly sparkRamp: readonly number[];
  /** Metal chips or debris that tumble slowly (2x1, steel). */
  readonly chips: number;
  /** A cross flare at the contact, px arm (0 none), on the first frames. */
  readonly flare: number;
  /** A hot pop at the contact (a white-cored disc, radius px; 0 none) for a few frames: "it hit, here". */
  readonly pop: number;
  /** A glow that sticks to the hull and cools through `glowRamp` (radius px, ms; 0 none). */
  readonly glow: number;
  readonly glowMs: number;
  readonly glowRamp: readonly number[];
  /** A crackling arc that clings to the hull (ms; 0 none) and how many links. */
  readonly arcMs: number;
  readonly arcLinks: number;
  /** A blast ring growing to this radius (px; 0 none). */
  readonly ring: number;
  /** A scorch mark left on the hull (ms; 0 none). */
  readonly scorchMs: number;
}

/** Spark ramps, hot to cold (palette: vela white, ochre 4..2, exhaust, hazard red, steel, magic violet, quor violet). */
export const RAMPS = {
  metal: [0xffffff, 0xffe1a0, 0xe2ad58, 0xba7b38],
  laser: [0xeef0ff, 0xffd27a, 0xef8269, 0x883a47],
  ion: [0xeef0ff, 0xc8ceff, 0x8fa0ff, 0x5a4ae0],
  rail: [0xffffff, 0xeef0ff, 0xbba5e5, 0x8770c1],
  molten: [0xfff6d8, 0xffd27a, 0xf08a3c, 0xc35454, 0x883a47],
  blast: [0xffd6a8, 0xef8269, 0xc35454, 0x883a47],
  steel: [0xd7e0de, 0xa7bbc4, 0x70889a, 0x47596b],
  spell: [MAGIC_VIOLET[5], MAGIC_VIOLET[4], MAGIC_VIOLET[3], MAGIC_VIOLET[2]],
} as const;

const NONE = { chips: 0, flare: 0, pop: 0, glow: 0, glowMs: 0, glowRamp: [] as readonly number[], arcMs: 0, arcLinks: 0, ring: 0, scorchMs: 0, streaks: false } as const;

/**
 * Each gun's impact, distinct at a glance and scaled by tier (0 tiny .. 4 crit):
 * - autocannon: hot sparks thrown back off the plate and a metal chip tumbling away;
 * - pulse laser: a bright cross flare that burns down to a scorch mark, a few embers;
 * - ion: a violet arc that crawls over the hull for a moment, a few blue sparks;
 * - railgun: a small entry flash and a spray of white-violet streaks out of the far side;
 * - plasma: a molten splash, droplets thrown and a glow on the hull that cools from white through orange to red;
 * - missile: a blast ring and steel debris;
 * - spell / other: a small violet (spell) or metal (other) burst.
 * Pure.
 */
export function impactSpec(weapon: HitWeapon, tier: HitTier): ImpactSpec {
  const t = tier;
  switch (weapon) {
    case 'autocannon':
      return { ...NONE, weapon, sparks: 4 + t * 2, throw: 'back', spread: 0.75, speed: [60, 130], life: [0.18, 0.34], sparkRamp: RAMPS.metal, chips: t >= 3 ? 2 : 1, pop: 1 + Math.floor(t / 2) };
    case 'pulse':
      return { ...NONE, weapon, sparks: 3 + t, throw: 'back', spread: 0.9, speed: [30, 70], life: [0.22, 0.44], sparkRamp: RAMPS.laser, flare: 3 + Math.min(3, t), scorchMs: 600 + t * 150 };
    case 'ion':
      return { ...NONE, weapon, sparks: 3 + t, throw: 'radial', spread: Math.PI, speed: [25, 55], life: [0.18, 0.34], sparkRamp: RAMPS.ion, arcMs: 360 + t * 120, arcLinks: 4 + Math.min(4, t), pop: 1 };
    case 'rail':
      return { ...NONE, weapon, sparks: 8 + t * 2, streaks: true, throw: 'through', spread: 0.35, speed: [140, 230], life: [0.2, 0.36], sparkRamp: RAMPS.rail, flare: 3, pop: 2, chips: t >= 3 ? 1 : 0 };
    case 'plasma':
      return { ...NONE, weapon, sparks: 3 + t * 2, throw: 'back', spread: 1.1, speed: [25, 60], life: [0.35, 0.65], sparkRamp: RAMPS.molten, glow: Math.min(5, 2 + Math.ceil(t * 0.75)), glowMs: 480 + t * 120, glowRamp: RAMPS.molten, pop: 1 };
    case 'missile':
      return { ...NONE, weapon, sparks: 5 + t, throw: 'radial', spread: Math.PI, speed: [40, 90], life: [0.22, 0.42], sparkRamp: RAMPS.blast, chips: 3 + t, ring: 7 + t * 2, pop: 2 + Math.floor(t / 2) };
    case 'spell':
      return { ...NONE, weapon, sparks: 3 + t, throw: 'radial', spread: Math.PI, speed: [30, 70], life: [0.18, 0.32], sparkRamp: RAMPS.spell, pop: 1 };
    case 'other':
      return { ...NONE, weapon, sparks: 3 + t, throw: 'back', spread: 0.8, speed: [50, 100], life: [0.16, 0.3], sparkRamp: RAMPS.metal, pop: 1 };
  }
}

/** Armour turning a hit aside: one bright streak glancing off and a spark or two. */
export function ricochetSpec(): ImpactSpec {
  return { ...NONE, weapon: 'ricochet', sparks: 2, streaks: true, throw: 'glance', spread: 0.25, speed: [150, 200], life: [0.14, 0.2], sparkRamp: RAMPS.metal };
}

/** A count under Reduce motion: half, at least one (none stays none). */
export function stillCount(n: number, still: boolean): number {
  return n <= 0 ? 0 : still ? Math.max(1, Math.floor(n / 2)) : n;
}

/** A ramp's colour `t` (0..1) through its life, in whole steps. */
export function rampAt(ramp: readonly number[], t: number): number {
  if (ramp.length === 0) return 0xffffff;
  const i = Math.min(ramp.length - 1, Math.max(0, Math.floor((Number.isFinite(t) ? t : 1) * ramp.length)));
  return ramp[i]!;
}

/** A particle's opacity through its life: full, then two flat steps (no smooth fade). */
export function stepAlpha(t: number): number {
  return t < 0.6 ? 1 : t < 0.85 ? 0.66 : t < 1 ? 0.33 : 0;
}

// ---------- The hurt hull ----------

export type DamageLook = 'none' | 'smoke' | 'sparks' | 'fire';

/** The damage look by hull share: smoke under 60%, sparks under 35%, fire under 15% (each adds to the last). */
export const DAMAGE_LOOK = { smoke: 0.6, sparks: 0.35, fire: 0.15 } as const;

export function damageLook(hullShare: number): DamageLook {
  const s = Number.isFinite(hullShare) ? hullShare : 1;
  return s <= 0 ? 'none' : s < DAMAGE_LOOK.fire ? 'fire' : s < DAMAGE_LOOK.sparks ? 'sparks' : s < DAMAGE_LOOK.smoke ? 'smoke' : 'none';
}

/** Flame colours, hot to cold (exhaust, ochre, hazard red). */
export const FLAME = [0xfff6d8, 0xffd27a, 0xf08a3c, 0xef8269, 0xc35454] as const;

/**
 * A small fire's pixels at a point (relative), this instant: a 1–2 px column that flickers and licks up 1–3 px, in
 * flame colours; held still (one fixed shape) under Reduce motion. `up` is the screen's up in the hull's frame (always
 * screen-up: fire rises in the view). Pure.
 */
export function flamePixels(nowMs: number, seed: number, still: boolean): { readonly x: number; readonly y: number; readonly colour: number }[] {
  const beat = still ? 0 : Math.floor(nowMs / 70);
  const h = hash(beat, seed);
  const tall = 1 + (h % 3);
  const out: { x: number; y: number; colour: number }[] = [{ x: 0, y: 0, colour: FLAME[2] }];
  for (let k = 1; k <= tall; k++) out.push({ x: k === tall && h % 5 === 0 ? (h % 2 ? 1 : -1) : 0, y: -k, colour: FLAME[Math.min(FLAME.length - 1, Math.max(0, tall - k))]! });
  if (h % 4 === 0) out.push({ x: h % 2 ? 1 : -1, y: 0, colour: FLAME[3] });
  return out;
}

/** Small integer hash for flicker patterns. */
export function hash(a: number, b: number, c = 0): number {
  let x = (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791)) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

// ---------- Damage numbers ----------

export type NumberKind = 'hull' | 'shield' | 'deflected';

/** A rising damage number: one per target and kind, merging rapid hits into a running tally. */
export interface DamageNumber {
  readonly target: string;
  readonly kind: NumberKind;
  milli: number;
  crit: boolean;
  /** When it first showed and when a hit last joined it (ms, the effects clock). */
  readonly bornAt: number;
  lastAt: number;
  /** Where it was last placed (world), kept when the target is gone. */
  x: number;
  y: number;
}

export const NUMBERS = {
  /** A hit joins the number already up for that target and kind if it came within this long of the last (ms). */
  mergeMs: 600,
  /** A number stays this long after its last hit (ms). */
  holdMs: 750,
  /** It rises this many pixels over its first `riseMs`. */
  rise: 8,
  riseMs: 480,
  /** At most this many on screen; the oldest goes first. */
  cap: 8,
  /** A joining hit makes the number pop a size up for this long (ms; not under Reduce motion). */
  popMs: 90,
} as const;

/** Number colours: hull pale steel, shield teal (the hostile's shield line), deflected grey, a crit gold. */
export const NUMBER_COLOURS: Readonly<Record<NumberKind | 'crit', number>> = { hull: 0xd7e0de, shield: 0x74c5b3, deflected: 0x70889a, crit: 0xffe66b };

/**
 * Adds a hit to the numbers on screen (mutating the list it returns): it joins the target's number of that kind if
 * one got a hit within `NUMBERS.mergeMs`, else starts a new one, dropping the oldest past the cap. Pure apart from that.
 */
export function addNumber(list: DamageNumber[], target: string, kind: NumberKind, milli: number, crit: boolean, now: number, x: number, y: number): DamageNumber[] {
  if (!(milli > 0) || !Number.isFinite(now)) return list;
  const open = list.find((n) => n.target === target && n.kind === kind && now - n.lastAt < NUMBERS.mergeMs);
  if (open) {
    open.milli += milli;
    open.crit ||= crit;
    open.lastAt = now;
    return list;
  }
  list.push({ target, kind, milli, crit, bornAt: now, lastAt: now, x, y });
  while (list.length > NUMBERS.cap) list.shift();
  return list;
}

/** Drops numbers past their hold. Returns the same list. */
export function pruneNumbers(list: DamageNumber[], now: number): DamageNumber[] {
  for (let i = list.length - 1; i >= 0; i--) if (now - list[i]!.lastAt >= NUMBERS.holdMs) list.splice(i, 1);
  return list;
}

/** The text of a number: whole points, at least 1. */
export function numberText(milli: number): string {
  return String(Math.max(1, Math.round((Number.isFinite(milli) ? milli : 0) / 1000)));
}

/**
 * How a number is drawn now: its rise (px up), opacity (flat steps), scale (2 for a crit, a pop of one size up when a
 * hit just joined) and colour. Under Reduce motion it does not rise or pop. Null once gone.
 */
export function numberLook(n: Pick<DamageNumber, 'kind' | 'crit' | 'bornAt' | 'lastAt'>, now: number, still: boolean): { readonly rise: number; readonly alpha: number; readonly scale: number; readonly colour: number } | null {
  const since = now - n.lastAt;
  if (!Number.isFinite(since) || since >= NUMBERS.holdMs || since < 0) return null;
  const age = now - n.bornAt;
  const rise = still ? 0 : Math.min(NUMBERS.rise, Math.floor((Math.max(0, age) / NUMBERS.riseMs) * NUMBERS.rise));
  const alpha = since < NUMBERS.holdMs - 250 ? 1 : since < NUMBERS.holdMs - 120 ? 0.66 : 0.33;
  const base = n.crit ? 2 : 1;
  const pop = !still && !n.crit && since < NUMBERS.popMs && age >= NUMBERS.popMs ? 1 : 0;
  return { rise, alpha, scale: base + pop, colour: n.crit ? NUMBER_COLOURS.crit : NUMBER_COLOURS[n.kind] };
}

/** A 3x5 pixel font for digits, rows top to bottom, bit 2 the left column. */
const DIGITS: Readonly<Record<string, readonly number[]>> = {
  '0': [7, 5, 5, 5, 7],
  '1': [2, 6, 2, 2, 7],
  '2': [7, 1, 7, 4, 7],
  '3': [7, 1, 3, 1, 7],
  '4': [5, 5, 7, 1, 1],
  '5': [7, 4, 7, 1, 7],
  '6': [7, 4, 7, 5, 7],
  '7': [7, 1, 1, 2, 2],
  '8': [7, 5, 7, 5, 7],
  '9': [7, 5, 7, 1, 7],
};

/** The lit cells of `text` (digits only) at `scale`, from the text's top-left, with its width and height. Pure. */
export function glyphCells(text: string, scale: number): { readonly cells: readonly { x: number; y: number }[]; readonly w: number; readonly h: number } {
  const s = Math.max(1, Math.floor(scale));
  const cells: { x: number; y: number }[] = [];
  let x = 0;
  for (const ch of text) {
    const rows = DIGITS[ch];
    if (!rows) continue;
    rows.forEach((bits, row) => {
      for (let col = 0; col < 3; col++) if (bits & (4 >> col)) cells.push({ x: x + col * s, y: row * s });
    });
    x += 4 * s;
  }
  return { cells, w: Math.max(0, x - s), h: 5 * s };
}

// ---------- The chip on a bar ----------

/** A bar's chip: the pale segment between what the bar showed and what it shows now, draining after a moment. */
export interface ChipBar {
  readonly value: number;
  readonly chip: number;
  readonly holdUntil: number;
  readonly at: number;
}

export const CHIP = {
  /** The chip holds this long after the last drop (ms), then drains at `drainPerSecond` of the bar. */
  holdMs: 380,
  drainPerSecond: 1.6,
} as const;

export const NO_CHIP: ChipBar = { value: 1, chip: 1, holdUntil: 0, at: Number.NaN };

/**
 * One step of a bar's chip. `value` is the bar's share now (0..1): the bar drops at once, the chip stays at the old
 * level (a run of hits keeps it up, so the whole burst reads), holds `CHIP.holdMs`, then drains; under Reduce motion it
 * holds and then goes in one step. A bar that rises (a shield refilling, a new target) carries no chip. Pure.
 */
export function stepChip(m: ChipBar, value: number, now: number, still: boolean): ChipBar {
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  if (!Number.isFinite(m.at) || !Number.isFinite(now)) return { value: v, chip: v, holdUntil: 0, at: now };
  const dt = Math.max(0, Math.min(250, now - m.at));
  if (v < m.value - 1e-6) return { value: v, chip: Math.max(m.chip, m.value), holdUntil: now + CHIP.holdMs, at: now };
  if (v >= m.chip) return { value: v, chip: v, holdUntil: 0, at: now };
  if (now < m.holdUntil) return { value: v, chip: m.chip, holdUntil: m.holdUntil, at: now };
  const chip = still ? v : Math.max(v, m.chip - (CHIP.drainPerSecond * dt) / 1000);
  return { value: v, chip, holdUntil: m.holdUntil, at: now };
}

// ---------- A hit on you ----------

/** A hit on you as a share of your full shield plus hull (milli-points), 0..1. */
export function playerShare(dealtMilli: number, hullMaxMilli: number, shieldMaxMilli: number): number {
  const pool = (Number.isFinite(hullMaxMilli) ? hullMaxMilli : 0) + (Number.isFinite(shieldMaxMilli) ? shieldMaxMilli : 0);
  if (!(pool > 0) || !(dealtMilli > 0)) return 0;
  return Math.min(1, dealtMilli / pool);
}

/**
 * The shake of a hit on you by its share: 1 px for a scratch up to 4 px for a hit of a fifth of you or more, a little
 * longer as it grows. Screen effects off keeps the old flat 1.5 px; Reduce motion has no shake at all (the scene's
 * rule). Shield-only hits shake only when big. Pure.
 */
export function hitShake(share: number, hull: boolean, screenEffects: boolean): { readonly amp: number; readonly ms: number } | null {
  const s = Number.isFinite(share) ? Math.max(0, share) : 0;
  if (!hull && s < HIT_FEEL.big) return null;
  if (!screenEffects) return hull ? { amp: 1.5, ms: 120 } : null;
  const amp = Math.min(4, 1 + Math.floor(s / 0.05));
  return { amp: hull ? amp : 1, ms: Math.min(320, 120 + Math.round(s * 1000)) };
}

export const EDGE_FLASH_MS = 320;

/**
 * The edge flash toward the shooter: a band along the view's edge where a line from the centre toward `angle` (world
 * radians) leaves it, two fifths of that edge long, 3–5 px thick by share, with a dimmer fringe inside; coral for the hull, violet for the shield.
 * Bright for a moment and then two dim steps; under Reduce motion one steady dim band (colour, no flash). Rects in
 * view pixels from the view's top-left. Pure.
 */
export function edgeFlash(ageMs: number, angle: number, share: number, hull: boolean, w: number, h: number, still: boolean): { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly colour: number; readonly alpha: number }[] {
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs >= EDGE_FLASH_MS || !Number.isFinite(angle) || !(w > 8) || !(h > 8)) return [];
  const alpha = still ? 0.45 : ageMs < 70 ? 0.9 : ageMs < 170 ? 0.55 : 0.3;
  const thick = Math.min(5, 3 + Math.floor((Number.isFinite(share) ? share : 0) / 0.08));
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  // Where the ray from the centre meets the edge.
  const tx = dx === 0 ? Infinity : (w / 2) / Math.abs(dx);
  const ty = dy === 0 ? Infinity : (h / 2) / Math.abs(dy);
  const outer = hull ? 0xc35454 : MAGIC_VIOLET[2];
  const inner = hull ? 0xef8269 : MAGIC_VIOLET[4];
  const out: { x: number; y: number; w: number; h: number; colour: number; alpha: number }[] = [];
  // The band, a bright inner line, and a dimmer fringe two pixels deeper (so it reads as a glow, not a bar).
  const fringe = Math.round(alpha * 0.45 * 100) / 100;
  if (tx <= ty) {
    const len = Math.round(h * 0.4);
    const cy = Math.round(h / 2 + dy * tx);
    const y0 = Math.max(0, Math.min(h - len, cy - Math.round(len / 2)));
    const right = dx > 0;
    out.push({ x: right ? w - thick : 0, y: y0, w: thick, h: len, colour: outer, alpha });
    out.push({ x: right ? w - thick - 1 : thick, y: y0 + 3, w: 1, h: Math.max(1, len - 6), colour: inner, alpha });
    out.push({ x: right ? w - thick - 3 : thick + 1, y: y0 + 8, w: 2, h: Math.max(1, len - 16), colour: outer, alpha: fringe });
  } else {
    const len = Math.round(w * 0.4);
    const cx = Math.round(w / 2 + dx * ty);
    const x0 = Math.max(0, Math.min(w - len, cx - Math.round(len / 2)));
    const down = dy > 0;
    out.push({ x: x0, y: down ? h - thick : 0, w: len, h: thick, colour: outer, alpha });
    out.push({ x: x0 + 3, y: down ? h - thick - 1 : thick, w: Math.max(1, len - 6), h: 1, colour: inner, alpha });
    out.push({ x: x0 + 8, y: down ? h - thick - 3 : thick + 1, w: Math.max(1, len - 16), h: 2, colour: outer, alpha: fringe });
  }
  return out;
}

// ---------- Hitstop and kick, scaled ----------

/** The scaled hitstop's memory: the last hold, the last plasma burn, and the frames held in the current second. */
export interface FeelStopMemory {
  readonly lastAt: number;
  readonly plasmaAt: number;
  readonly windowAt: number;
  readonly windowFrames: number;
}

export const NO_FEEL_STOP: FeelStopMemory = { lastAt: -Infinity, plasmaAt: -Infinity, windowAt: -Infinity, windowFrames: 0 };

export const FEEL_STOP = {
  /** At most one hold in this long (ms; the M7-COMBAT-FEEL gap). */
  gapMs: 350,
  /** A plasma lance only holds on its first burn after this long quiet (ms). */
  burstQuietMs: 500,
  /** At most this many frames held in any one second. */
  framesPerSecond: 6,
  maxFrames: 4,
} as const;

/** Frames a hit of this share holds by itself: none for tiny and small, 1 medium, 2 big, 3 crit, 4 for a quarter or more. */
export function shareFrames(share: number): number {
  const s = Number.isFinite(share) ? share : 0;
  return s >= HIT_FEEL.huge ? 4 : s >= HIT_FEEL.crit ? 3 : s >= HIT_FEEL.big ? 2 : s >= HIT_FEEL.medium ? 1 : 0;
}

/**
 * The scaled hitstop (extends M7-COMBAT-FEEL's): frames from the biggest hit's share this batch, at least 2 for a
 * railgun slug or a plasma lance's first burn after quiet (when the hit is more than tiny), 3 for a part broken; at
 * most `FEEL_STOP.maxFrames`, one hold per `FEEL_STOP.gapMs`, `FEEL_STOP.framesPerSecond` frames a second. None under
 * Reduce motion or with Screen effects off. Pure.
 */
export function feelStop(m: FeelStopMemory, kind: 'rail' | 'plasma' | 'crit' | 'part' | null, share: number, now: number, settings: { readonly reducedMotion: boolean; readonly screenEffects: boolean }): { readonly memory: FeelStopMemory; readonly frames: number } {
  if (!Number.isFinite(now)) return { memory: m, frames: 0 };
  const plasmaAt = kind === 'plasma' ? now : m.plasmaAt;
  const quietBurst = kind !== 'plasma' || now - m.plasmaAt >= FEEL_STOP.burstQuietMs;
  let frames = shareFrames(share);
  if (kind === 'part') frames = Math.max(frames, 3);
  if ((kind === 'rail' || (kind === 'plasma' && quietBurst)) && hitTier(share) >= 1) frames = Math.max(frames, 2);
  if (kind === 'crit') frames = Math.max(frames, 3);
  frames = Math.min(FEEL_STOP.maxFrames, frames);
  const windowAt = now - m.windowAt >= 1000 ? now : m.windowAt;
  const spent = windowAt === m.windowAt ? m.windowFrames : 0;
  frames = Math.min(frames, FEEL_STOP.framesPerSecond - spent);
  if (frames <= 0 || settings.reducedMotion || !settings.screenEffects || now - m.lastAt < FEEL_STOP.gapMs) return { memory: { ...m, plasmaAt, windowAt, windowFrames: spent }, frames: 0 };
  return { memory: { lastAt: now, plasmaAt, windowAt, windowFrames: spent + frames }, frames };
}

/** A big hit's kick: the view a pixel along the shot for one frame's worth (60 ms); none under Reduce motion or Screen effects off. */
export function hitKick(sinceMs: number, angle: number, share: number, still: boolean, screenEffects: boolean): { readonly x: number; readonly y: number } {
  if (still || !screenEffects || hitTier(share) < 3 || !Number.isFinite(sinceMs) || sinceMs < 0 || sinceMs >= 60 || !Number.isFinite(angle)) return { x: 0, y: 0 };
  return { x: Math.round(Math.cos(angle)) + 0, y: Math.round(Math.sin(angle)) + 0 };
}

// ---------- Where a hit on you came from ----------

/** Where a hit on you came from: the missile that struck (by id) or the hostile whose shot landed. */
export interface ShipHitSource {
  readonly missile?: string;
  readonly shooter?: string;
}

/**
 * Each ShipHit's source in a batch of events (M7-COMBAT-OOMPH): a missile's hit on you follows its ShipHit, a gun's
 * ShotLanded comes before it. Pure; events with no source are left out.
 */
export function shipHitSources(events: readonly GameEvent[]): Map<GameEvent, ShipHitSource> {
  const out = new Map<GameEvent, ShipHitSource>();
  let shooter: string | null = null;
  events.forEach((e, i) => {
    if (e.type === 'ShotLanded' && e.target === 'player') shooter = e.shooter;
    if (e.type !== 'ShipHit') return;
    for (let k = i + 1; k < Math.min(events.length, i + 4); k++) {
      const m = events[k]!;
      if (m.type === 'ShipHit') break;
      if (m.type === 'MissileHit' && m.target === 'player') {
        out.set(e, { missile: m.missile });
        return;
      }
    }
    if (shooter !== null) out.set(e, { shooter });
  });
  return out;
}
