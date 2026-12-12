import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ART_ROOT } from '../../tools/art/lib/build.ts';
import { Raster } from '../../tools/art/lib/raster.ts';
import { diffCount, MAX_TALK_EDIT, readTalkFrames, renderTalkFrame, talkFrameBase, talkFrameProblems } from '../../tools/art/lib/talk-frames.ts';

/** M7-WORLD-SPEAK-01: speaking frames are hand edits of their base portrait, rebuilt exactly from art/pixellab/talk-frames.json. */

const CLEAN = 'art/pixellab/clean';
const frames = readTalkFrames(ART_ROOT).frames;
const png = (id: string): Raster => Raster.fromPng(readFileSync(`${CLEAN}/${id}.png`));

describe('talk frames (art/pixellab/talk-frames.json)', () => {
  it('lists two frames for every expression of Mara, Brrk and PIP, once each', () => {
    const ids = frames.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(24);
    for (const base of ['portrait.human.mara', 'portrait.klykk.brrk', 'portrait.ship-ai.pip']) expect(ids.filter((id) => id.startsWith(`${base}.`)).length, base).toBe(8);
  });

  it('match the committed PNGs pixel for pixel, change few pixels and only in the base portrait\'s own colours', () => {
    for (const def of frames) {
      const base = png(talkFrameBase(def.id)!);
      const committed = png(def.id);
      expect(committed.hash(), def.id).toBe(renderTalkFrame(base, def).hash());
      expect(talkFrameProblems(def.id, committed, base), def.id).toEqual([]);
      const changed = diffCount(committed, base);
      expect(changed, def.id).toBeGreaterThan(0);
      expect(changed, def.id).toBeLessThanOrEqual(MAX_TALK_EDIT);
      // The silhouette barely moves: at most a handful of pixels change transparency (Brrk's mandible hook shifting one pixel out flips 14).
      let alphaFlips = 0;
      for (let i = 3; i < base.data.length; i += 4) if (base.data[i] !== committed.data[i]) alphaFlips++;
      expect(alphaFlips, def.id).toBeLessThanOrEqual(16);
    }
  });

  it('keeps Brrk\'s talking to his mouthparts and PIP\'s to his speaker grille (no human mouth drawn on either)', () => {
    const box = (id: string): [number, number, number, number] => {
      const a = png(talkFrameBase(id)!);
      const b = png(id);
      let x0 = 96, y0 = 112, x1 = -1, y1 = -1;
      for (let y = 0; y < 112; y++)
        for (let x = 0; x < 96; x++) {
          const i = (y * 96 + x) * 4;
          if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2] || a.data[i + 3] !== b.data[i + 3]) {
            x0 = Math.min(x0, x);
            y0 = Math.min(y0, y);
            x1 = Math.max(x1, x);
            y1 = Math.max(y1, y);
          }
        }
      return [x0, y0, x1, y1];
    };
    for (const def of frames) {
      const [x0, y0, x1, y1] = box(def.id);
      if (def.id.startsWith('portrait.klykk.brrk.')) expect([x0 >= 50, y0 >= 46, x1 <= 70, y1 <= 63], def.id).toEqual([true, true, true, true]);
      if (def.id.startsWith('portrait.ship-ai.pip.')) expect([x0 >= 45, y0 >= 53, x1 <= 64, y1 <= 62], def.id).toEqual([true, true, true, true]);
      if (def.id.startsWith('portrait.human.mara.')) expect([x0 >= 50, y0 >= 58, x1 <= 66, y1 <= 68], def.id).toEqual([true, true, true, true]);
    }
  });

  it('refuses a colour the base does not have, an edit outside the image and too many changed pixels', () => {
    const base = png('portrait.human.mara.neutral');
    expect(() => renderTalkFrame(base, { id: 'portrait.human.mara.neutral.talk3', what: 'x', ops: [{ colour: '#FF00FF', runs: [], px: [[50, 60]] }] })).toThrow(/not in its base/);
    expect(() => renderTalkFrame(base, { id: 'portrait.human.mara.neutral.talk3', what: 'x', ops: [{ move: [90, 0, 95, 5], by: [4, 0] }] })).toThrow(/outside/);
    const flood = renderTalkFrame(base, { id: 'portrait.human.mara.neutral.talk3', what: 'x', ops: [{ colour: '#140B10', runs: Array.from({ length: 10 }, (_, i) => [50 + i, 30, 50] as [number, number, number]), px: [] }] });
    expect(talkFrameProblems('portrait.human.mara.neutral.talk3', flood, base).join(' ')).toMatch(/pixels differ/);
    expect(talkFrameProblems('portrait.human.mara.neutral.talk3', base, base).join(' ')).toMatch(/identical/);
    expect(talkFrameBase('portrait.human.mara.neutral.talk1')).toBe('portrait.human.mara.neutral');
    expect(talkFrameBase('portrait.human.mara.neutral')).toBeNull();
  });
});
