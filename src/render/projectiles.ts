import type { ShotState } from '../domain/state.ts';
import { SIM_HZ } from '../domain/clock.ts';
import { shotPoint } from '../domain/shots.ts';
import { missLift, SIDE_LOOKS, type SideLook } from './weapon-fx.ts';
import type { ProjectileKind } from './weapon-mounts.ts';

/**
 * Shots in flight on screen (M7-COMBAT-PROJECTILES; owner, 2026-12-13: "projectiles should have longer more obvious
 * framerates and not fly to fast"). Every gun shot is drawn from the simulation's own record of it
 * (`ShipSystemsState.shots`, src/domain/shots.ts), each frame, where it is between ticks: a hit flies to the target and
 * vanishes on it as it lands (the impact is drawn from the arrival events elsewhere); a miss passes beside, over or
 * under the target and flies on to its gun's reach, fading over its last ticks.
 *
 * Each gun keeps its own look (weapon-mounts.ts `ProjectileKind`), with a longer trail than the old bolts and two to
 * four frames of animation: the autocannon a hot slug with a flickering tip, the pulse laser a travelling pulse whose
 * bright band runs along it, the ion cannon a crackling orb with sparks turning round it, the railgun a small white slug
 * dragging a long streak, the plasma lance a glowing blob that pulses. Hostile fire is the "theirs" diamond with a
 * broken trail (weapon-fx.ts). The player's own shots are drawn a little bigger and brighter (a dark rim and a longer
 * trail, M6-COMBAT-03 `shotScale`). Reduce motion holds every shot on its first frame (no flicker, turn or pulse).
 *
 * Pure: geometry and pixels only, whole pixels in palette colours; flight-scene.ts fills them.
 */

/** Ticks over which a shot eases from the drawn muzzle onto its simulated line (the gun's barrel tip vs its hardpoint). */
export const SHOT_EASE_TICKS = 6;
/** Ticks over which a shot flying on fades before it is gone at its reach. */
export const SHOT_FADE_TICKS = 6;
/** Milliseconds a frame of a shot's animation lasts. */
export const SHOT_FRAME_MS = 70;

/** Where a shot is drawn this frame. */
export interface ShotHead {
  readonly x: number;
  readonly y: number;
  /** The way it is flying (unit vector). */
  readonly ux: number;
  readonly uy: number;
  /** How far it has flown from its muzzle, px (the trail never reaches back past it). */
  readonly flown: number;
  /** Lifted toward the camera, px up the screen (a miss passing over the hull). */
  readonly lift: number;
  readonly layer: 'level' | 'over' | 'under';
  /** Drawn at this strength (fading at the end of its flight). */
  readonly alpha: number;
}

/**
 * Where `shot` is drawn at render time `t` (ticks, fractional between them), or null once it has landed or is gone.
 * `live`: where its target is drawn now and its collision radius, for a hit still flying (it follows a target that turns
 * away from where it was led, so it always meets it: the correction grows from nothing at the muzzle to all of it on
 * arrival). `ease`: the drawn muzzle less the simulated hardpoint it left from (null: none).
 */
export function shotHead(shot: ShotState, t: number, live: { readonly x: number; readonly y: number; readonly radius: number } | null, ease: { readonly x: number; readonly y: number } | null): ShotHead | null {
  const age = Math.max(0, t - shot.firedTick);
  if (shot.hit && !shot.passed && t >= shot.arriveTick) return null;
  if (t >= shot.endTick) return null;
  const p = shotPoint(shot, shot.firedTick + age);
  let x = p.x;
  let y = p.y;
  const d = Math.hypot(shot.ax - shot.x, shot.ay - shot.y);
  const ux = d > 0 ? (shot.ax - shot.x) / d : 0;
  const uy = d > 0 ? (shot.ay - shot.y) / d : -1;
  if (shot.hit && live !== null) {
    const k = Math.min(1, age / Math.max(1, shot.arriveTick - shot.firedTick));
    // Where it was led to meet the target's centre, and where that put the target now; the gap closes as it flies.
    const cx = shot.ax + ux * live.radius;
    const cy = shot.ay + uy * live.radius;
    const px = shot.tx + (cx - shot.tx) * k;
    const py = shot.ty + (cy - shot.ty) * k;
    x += (live.x - px) * k;
    y += (live.y - py) * k;
  }
  if (ease !== null && age < SHOT_EASE_TICKS) {
    const k = 1 - age / SHOT_EASE_TICKS;
    x += ease.x * k;
    y += ease.y * k;
  }
  // A miss over or under the hull: lifted with a shadow as it crosses, or beneath the ship sprites.
  const run = Math.max(1, shot.endTick - shot.firedTick);
  const passAt = (shot.arriveTick - shot.firedTick) / run;
  const layer: ShotHead['layer'] = !shot.hit && (shot.pass === 'over' || shot.pass === 'under') ? shot.pass : 'level';
  const lift = layer === 'over' ? missLift(age / run, passAt, 6) : 0;
  const alpha = shot.hit ? 1 : Math.max(0, Math.min(1, (shot.endTick - t) / SHOT_FADE_TICKS));
  const flown = Math.max(0, (shot.speed * age) / SIM_HZ);
  return { x, y, ux, uy, flown, lift, layer, alpha };
}

/** One filled pixel rectangle. */
export interface ShotPixel {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly colour: number;
  readonly alpha: number;
}

/** How one shot is drawn: its kind, its colours and trail, whose it is. */
export interface ShotLook {
  readonly kind: ProjectileKind | 'hostile';
  /** The gun's own colour (body, trail) and its hot core. */
  readonly colour: number;
  readonly core: number;
  /** Trail length, px. */
  readonly trail: number;
  /** The side's outline, rim and trail colours (ours violet; theirs coral or a faction's magic). */
  readonly side: SideLook;
  /** The player's own: a dark rim and a longer trail (M6-COMBAT-03). */
  readonly rimmed: boolean;
}

/** The animation frame at `ms` (0 under Reduce motion): 0..frames-1. */
export function shotFrame(ms: number, frames: number, still: boolean, seed = 0): number {
  if (still || !Number.isFinite(ms)) return 0;
  return (Math.floor(ms / SHOT_FRAME_MS) + seed) % frames;
}

/**
 * The pixels of one shot whose head is at (hx, hy) (whole pixels) flying (ux, uy), its trail at most `flown` long, on
 * animation `frame`. Trail first, head on top, so the head always reads.
 */
export function shotPixels(look: ShotLook, hx: number, hy: number, ux: number, uy: number, flown: number, frame: number, alpha = 1): ShotPixel[] {
  const out: ShotPixel[] = [];
  const x0 = Math.round(hx);
  const y0 = Math.round(hy);
  const px = (x: number, y: number, size: number, colour: number, a: number): void => {
    if (a <= 0.02) return;
    const o = Math.floor((size - 1) / 2);
    out.push({ x: x - o, y: y - o, w: size, h: size, colour, alpha: Math.min(1, a) * alpha });
  };
  const sq = (r: number, colour: number, a = 1): void => void out.push({ x: x0 - r, y: y0 - r, w: 2 * r + 1, h: 2 * r + 1, colour, alpha: a * alpha });
  const plus = (r: number, colour: number, a = 1): void => {
    out.push({ x: x0 - r, y: y0 - r + 1, w: 2 * r + 1, h: 2 * r - 1, colour, alpha: a * alpha });
    out.push({ x: x0 - r + 1, y: y0 - r, w: 2 * r - 1, h: 2 * r + 1, colour, alpha: a * alpha });
  };
  /** Pixels back along the line from the head, `from` to `to` px behind it, every `step` px. */
  const along = (from: number, to: number, step: number, each: (x: number, y: number, k: number, share: number) => void): void => {
    const end = Math.min(to, flown);
    const seen = new Set<string>();
    for (let k = from; k <= end; k += step) {
      const x = Math.round(hx - ux * k);
      const y = Math.round(hy - uy * k);
      const key = `${x},${y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      each(x, y, k, to > 0 ? k / to : 1);
    }
  };
  const s = look.side;
  const trail = look.trail;
  switch (look.kind) {
    case 'slug': {
      // A hot slug: a long solid trail in the side's colour with the gun's body down its middle, a rimmed square head
      // whose tip flickers white on alternate frames.
      if (look.rimmed) along(1, trail, 1, (x, y, _k, f) => px(x, y, 3, s.rim, 0.55 * (1 - f)));
      along(1, trail, 1, (x, y, _k, f) => px(x, y, 2, s.trail, 0.9 * (1 - f)));
      along(1, Math.floor(trail / 2), 1, (x, y, _k, f) => px(x, y, 1, look.colour, 1 - f));
      if (look.rimmed) sq(2, s.rim);
      sq(1, s.outline);
      px(x0, y0, 1, frame === 1 ? 0xffffff : look.core, 1);
      if (frame === 1) px(Math.round(hx + ux * 2), Math.round(hy + uy * 2), 1, look.core, 0.9);
      break;
    }
    case 'pulse': {
      // A travelling pulse: a long dash (rim, outline, body) with a white band running down it, two frames, and a short
      // faint wake.
      const dash = Math.max(6, Math.floor(trail / 2));
      along(dash, trail, 1, (x, y, _k, f) => px(x, y, 1, s.trail, 0.7 * (1 - f)));
      if (look.rimmed) along(0, dash, 1, (x, y) => px(x, y, 4, s.rim, 1));
      along(0, dash, 1, (x, y) => px(x, y, 3, s.outline, 1));
      along(0, dash, 1, (x, y) => px(x, y, 1, look.colour, 1));
      const band = frame === 0 ? [0, Math.floor(dash / 3)] : [Math.floor(dash / 3), Math.floor((2 * dash) / 3)];
      along(band[0]!, band[1]!, 1, (x, y) => px(x, y, 1, look.core, 1));
      px(x0, y0, 1, 0xffffff, 1);
      break;
    }
    case 'orb': {
      // A crackling orb: a round head (rim, outline, a bright core), sparks turning round it a quarter turn a frame, and a
      // trail of flickering sparks.
      along(3, trail, 2, (x, y, k, f) => {
        const off = ((k + frame) % 4) - 1.5;
        px(Math.round(x - uy * off), Math.round(y + ux * off), 1, (k + frame) % 2 === 0 ? look.core : look.colour, 1 - f);
      });
      if (look.rimmed) plus(3, s.rim);
      plus(2, s.outline);
      sq(1, look.colour);
      px(x0, y0, 1, look.core, 1);
      const turns: readonly (readonly [number, number])[] = [[3, -3], [3, 3], [-3, 3], [-3, -3]];
      const a = turns[frame % 4]!;
      const b = turns[(frame + 2) % 4]!;
      px(x0 + a[0], y0 + a[1], 1, look.core, 1);
      px(x0 + b[0], y0 + b[1], 1, s.outline, 1);
      break;
    }
    case 'rail': {
      // A small white slug dragging a long streak: outline wide near the head and thinning, the core white then the gun's
      // colour; the streak's tail shimmers on alternate frames.
      if (look.rimmed) along(1, Math.floor(trail * 0.6), 1, (x, y, _k, f) => px(x, y, 3, s.rim, 0.6 * (1 - f)));
      along(1, trail, 1, (x, y, k, f) => px(x, y, f < 0.5 ? 2 : 1, s.outline, (1 - f) * (frame === 1 && k % 6 === 0 ? 0.5 : 0.95)));
      along(1, trail, 1, (x, y, _k, f) => px(x, y, 1, f < 0.35 ? 0xffffff : look.colour, 1 - f));
      if (look.rimmed) sq(2, s.rim);
      sq(1, s.outline);
      out.push({ x: x0 - 1, y: y0 - 1, w: 2, h: 2, colour: 0xffffff, alpha });
      break;
    }
    case 'blob': {
      // A glowing blob: a thick deep trail, a round head that swells a pixel on alternate frames, a hot core.
      along(2, trail, 1, (x, y, _k, f) => px(x, y, f < 0.5 ? 3 : 2, look.colour, 0.85 * (1 - f)));
      along(2, Math.floor(trail / 2), 1, (x, y, _k, f) => px(x, y, 1, s.trail, 1 - f));
      const r = frame === 1 ? 3 : 2;
      if (look.rimmed) plus(r + 1, s.rim);
      plus(r, s.outline);
      plus(r - 1, look.colour);
      sq(Math.max(0, r - 2), look.core);
      px(x0, y0, 1, 0xffffff, 1);
      break;
    }
    default: {
      // Theirs (weapon-fx.ts SIDE_LOOKS.theirs or a faction's magic): a broken, dotted trail and a diamond head round a
      // hot core that flickers to the flash colour on alternate frames.
      along(3, trail, 3, (x, y, _k, f) => px(x, y, f < 0.4 ? 2 : 1, s.trail, 1 - f));
      out.push({ x: x0 - 1, y: y0 - 2, w: 3, h: 5, colour: s.rim, alpha }, { x: x0 - 2, y: y0 - 1, w: 5, h: 3, colour: s.rim, alpha });
      out.push({ x: x0, y: y0 - 2, w: 1, h: 5, colour: s.outline, alpha }, { x: x0 - 2, y: y0, w: 5, h: 1, colour: s.outline, alpha }, { x: x0 - 1, y: y0 - 1, w: 3, h: 3, colour: s.outline, alpha });
      px(x0, y0, 1, frame === 1 ? s.flash : look.core, 1);
      break;
    }
  }
  return out;
}

/** The look of a hostile's shot: the "theirs" look (or a faction's magic look) with its hot core and broken trail. */
export function hostileShotLook(side: SideLook = SIDE_LOOKS.theirs, core: number, trail = 14): ShotLook {
  return { kind: 'hostile', colour: side.outline, core, trail, side, rimmed: false };
}
