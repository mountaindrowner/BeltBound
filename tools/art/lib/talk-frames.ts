import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { hexToRgba, Raster } from './raster.ts';

/**
 * Speaking-portrait frames (M7-WORLD-SPEAK-01): hand edits of a cleaned PixelLab portrait, written down as data in
 * art/pixellab/talk-frames.json so every changed pixel is reviewable and the frame can be rebuilt exactly. Nothing is
 * generated: a frame is its base portrait with a few pixels repainted or shifted, in the base image's own colours.
 */

/** A talk frame's id: its base portrait's id plus `.talk1`-`.talk3`. */
export const TALK_FRAME_ID = /^(portrait\.[a-z0-9-]+\.[a-z0-9-]+\.[a-z]+)\.(talk[1-3])$/;
/** At most this many pixels may differ from the base (a mouth, mandibles or a grille, never a redraw). */
export const MAX_TALK_EDIT = 80;
/**
 * The list holds at most this many frames. It only caps the list's length (a runaway or pasted-twice list), never a
 * frame: every frame still meets MAX_TALK_EDIT and the checks in talkFrameProblems. 64 fitted the first eight speakers
 * (60 frames); M7-WORLD-SPEAK-03 brings the cast with voice clips to 22 speakers and 146 frames, so it is 192.
 */
export const MAX_TALK_FRAMES = 192;

const hex = z.string().regex(/^#[0-9A-F]{6}$/);
const coord = z.number().int().min(0).max(111);
const paint = z.strictObject({ colour: hex, runs: z.array(z.tuple([coord, coord, coord])).default([]), px: z.array(z.tuple([coord, coord])).default([]) });
const move = z.strictObject({ move: z.tuple([coord, coord, coord, coord]), by: z.tuple([z.number().int().min(-4).max(4), z.number().int().min(-4).max(4)]), vacate: z.union([z.literal('clear'), hex]).optional() });
export const talkFramesSchema = z.strictObject({
  note: z.string(),
  frames: z.array(z.strictObject({ id: z.string().regex(TALK_FRAME_ID), what: z.string().min(1).max(160), ops: z.array(z.union([paint, move])).min(1) })).max(MAX_TALK_FRAMES),
});
export type TalkFrames = z.infer<typeof talkFramesSchema>;
export type TalkFrameDef = TalkFrames['frames'][number];

export function readTalkFrames(artRoot: string): TalkFrames {
  return talkFramesSchema.parse(JSON.parse(readFileSync(join(artRoot, 'pixellab/talk-frames.json'), 'utf8')));
}

/** The base portrait id of a talk frame id, or null when it is not one. */
export function talkFrameBase(id: string): string | null {
  return TALK_FRAME_ID.exec(id)?.[1] ?? null;
}

/** Pixels that differ between two same-sized rasters. */
export function diffCount(a: Raster, b: Raster): number {
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2] || a.data[i + 3] !== b.data[i + 3]) n++;
  }
  return n;
}

/**
 * Apply a frame's edits to (a copy of) its base. Throws on a colour the base does not have or an edit outside the
 * image; the result is checked by `talkFrameProblems`.
 */
export function renderTalkFrame(base: Raster, def: TalkFrameDef): Raster {
  const out = new Raster(base.width, base.height);
  out.data.set(base.data);
  const colours = base.colours();
  const colour = (c: string): readonly [number, number, number, number] => {
    if (!colours.has(c)) throw new Error(`${def.id}: colour ${c} is not in its base portrait`);
    return hexToRgba(c);
  };
  const inside = (x: number, y: number): void => {
    if (!base.inBounds(x, y)) throw new Error(`${def.id}: pixel ${x},${y} is outside the portrait`);
  };
  for (const op of def.ops) {
    if ('colour' in op) {
      const c = colour(op.colour);
      for (const [y, x0, x1] of op.runs) {
        if (x1 < x0) throw new Error(`${def.id}: run ${y},${x0}-${x1} runs backwards`);
        for (let x = x0; x <= x1; x++) {
          inside(x, y);
          out.set(x, y, c);
        }
      }
      for (const [x, y] of op.px) {
        inside(x, y);
        out.set(x, y, c);
      }
      continue;
    }
    const [x0, y0, x1, y1] = op.move;
    const [dx, dy] = op.by;
    inside(x0, y0);
    inside(x1 + dx, y1 + dy);
    inside(x0 + dx, y0 + dy);
    inside(x1, y1);
    const snap = new Raster(out.width, out.height);
    snap.data.set(out.data);
    const vacate = op.vacate === undefined ? null : op.vacate === 'clear' ? ([0, 0, 0, 0] as const) : colour(op.vacate);
    if (vacate) {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          // A pixel the moved block lands on again is overwritten below; only the ones it leaves are vacated.
          const landed = x - dx >= x0 && x - dx <= x1 && y - dy >= y0 && y - dy <= y1 && snap.alpha(x - dx, y - dy) === 255;
          if (snap.alpha(x, y) === 255 && !landed) out.set(x, y, vacate);
        }
      }
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (snap.alpha(x, y) === 255) out.set(x + dx, y + dy, snap.get(x, y));
  }
  return out;
}

/** Why a talk frame may not ship next to its base (size, colours, too many changed pixels, partial alpha), or []. */
export function talkFrameProblems(id: string, frame: Raster, base: Raster): string[] {
  const problems: string[] = [];
  if (frame.width !== base.width || frame.height !== base.height) return [`${id}: ${frame.width}x${frame.height}, its base is ${base.width}x${base.height}`];
  if (frame.hasPartialAlpha()) problems.push(`${id}: partial alpha is not allowed`);
  const baseColours = base.colours();
  for (const c of frame.colours()) if (!baseColours.has(c)) problems.push(`${id}: colour ${c} is not in its base portrait`);
  const changed = diffCount(frame, base);
  if (changed === 0) problems.push(`${id}: identical to its base`);
  if (changed > MAX_TALK_EDIT) problems.push(`${id}: ${changed} pixels differ from its base (at most ${MAX_TALK_EDIT})`);
  return problems;
}
