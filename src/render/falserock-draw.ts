/**
 * How the Falserocks are drawn (M6-FAUNA-MIMIC; presentation only, src/domain/falserocks.ts decides everything).
 * The tells a careful pilot can read: a sleeper drifts a pixel against the field and its glint breathes slowly; a
 * stirring Lurker trembles. A waking creature plays its unfurl clip once while the simulation holds it still. Mite beds
 * are a scatter of our procedural pebbles; mites riding the hull sit round the ship. Reduce motion: no drift, no
 * breathing, no tremble, no unfurl (still sprites), and the pebbles and riders still show.
 */

/** Simulation ticks a second (kept local: render code reads ticks, it never steps them). */
const HZ = 30;

function seedOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/** A sleeper's slow drift against the field: a whole-pixel offset along a slanted line, about one pixel, every ~7 s. */
export function sleeperDrift(tick: number, id: string, still: boolean): { dx: number; dy: number } {
  if (still || !Number.isFinite(tick)) return { dx: 0, dy: 0 };
  const seed = seedOf(id);
  const phase = ((seed % 1000) / 1000) * Math.PI * 2;
  const v = Math.sin((tick / (7 * HZ)) * Math.PI * 2 + phase);
  const step = v > 0.5 ? 1 : v < -0.5 ? -1 : 0;
  return seed % 2 === 0 ? { dx: step, dy: 0 } : { dx: step, dy: -step };
}

/** The glint's slow breath: the sprite's tint, full at the top of the breath and a little dimmer at the bottom (~5 s). */
export function glintTint(tick: number, id: string, still: boolean): number {
  if (still || !Number.isFinite(tick)) return 0xffffff;
  const phase = ((seedOf(id) >>> 10) % 1000) / 1000;
  const v = Math.sin((tick / (5 * HZ) + phase) * Math.PI * 2);
  return v < -0.6 ? 0xd6cebe : v < -0.2 ? 0xebe5d8 : 0xffffff;
}

/** A stirring Lurker trembles a pixel side to side. */
export function stirShake(tick: number, still: boolean): number {
  if (still || !Number.isFinite(tick)) return 0;
  return Math.floor(tick / 2) % 2 === 0 ? 1 : -1;
}

/**
 * The unfurl clip's frame for a creature woken at `wokeTick`, spread over its hold-still time, or null (no clip, Reduce
 * motion, or done: the creature's own sprite and clips take over).
 */
export function unfurlFrame(clip: readonly string[] | undefined, wokeTick: number, tick: number, unfurlTicks: number, still: boolean): string | null {
  if (!clip || clip.length === 0 || still || unfurlTicks <= 0 || !Number.isFinite(tick)) return null;
  const t = tick - wokeTick;
  if (t < 0 || t >= unfurlTicks) return null;
  return clip[Math.min(clip.length - 1, Math.floor((t * clip.length) / unfurlTicks))]!;
}

export const PEBBLES = ['asteroid.ferrite.pebble', 'asteroid.ferrite.pebble-b', 'asteroid.ferrite.pebble-c'] as const;

/** A bed's gravel: seven pebbles at stable offsets within half its radius (a hash of its key), each one of our pebbles. */
export function gravelLayout(key: string, radius: number): { dx: number; dy: number; sprite: string }[] {
  let h = seedOf(key);
  const next = (): number => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const out: { dx: number; dy: number; sprite: string }[] = [];
  for (let i = 0; i < 7; i++) {
    const a = next() * Math.PI * 2;
    const r = Math.sqrt(next()) * radius * 0.5;
    out.push({ dx: Math.round(Math.cos(a) * r), dy: Math.round(Math.sin(a) * r), sprite: PEBBLES[Math.floor(next() * PEBBLES.length)]! });
  }
  return out;
}

/** Where riders sit on the hull (ship space, the ship facing north): round the hull, nearest the engines first. */
export function riderSpots(n: number, hullRadius: number): { x: number; y: number }[] {
  const r = Math.max(6, hullRadius - 4);
  const angles = [160, 200, 120, 240, 80, 280, 30, 330];
  return angles.slice(0, Math.max(0, Math.min(n, angles.length))).map((deg) => {
    const a = (deg * Math.PI) / 180;
    return { x: Math.round(Math.sin(a) * r), y: Math.round(-Math.cos(a) * r) };
  });
}
