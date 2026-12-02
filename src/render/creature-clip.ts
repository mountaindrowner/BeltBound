/**
 * Creature clips (M6-ART-EXP): which atlas frame a bespoke creature shows this tick, from its registry clips
 * (`idle` loops; `attack` loops while it attacks). Presentation only: it reads the simulation tick and the
 * creature's mode and changes nothing. Each creature starts at its own offset so a school does not move in step.
 */

/** Simulation ticks per animation frame (30 Hz / 3 = 10 frames a second). */
export const CLIP_TICKS_PER_FRAME = 3;

function offsetOf(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 997;
}

/**
 * The frame to show, or null to keep the still sprite (no clips, Reduce motion, or engines down).
 * `attacking` picks the attack clip when there is one; otherwise the idle clip.
 */
export function creatureClipFrame(clips: Readonly<Record<string, readonly string[]>> | undefined, attacking: boolean, tick: number, id: string, still: boolean): string | null {
  if (!clips || still || !Number.isFinite(tick)) return null;
  const clip = (attacking ? clips['attack'] : undefined) ?? clips['idle'];
  if (!clip || clip.length === 0) return null;
  const step = Math.floor((Math.max(0, tick) + offsetOf(id)) / CLIP_TICKS_PER_FRAME);
  return clip[step % clip.length]!;
}
