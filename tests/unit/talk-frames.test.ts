import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ART_ROOT } from '../../tools/art/lib/build.ts';
import { Raster } from '../../tools/art/lib/raster.ts';
import { diffCount, MAX_TALK_EDIT, MAX_TALK_FRAMES, readTalkFrames, renderTalkFrame, talkFrameBase, talkFrameProblems, talkFramesSchema } from '../../tools/art/lib/talk-frames.ts';

/** M7-WORLD-SPEAK-01: speaking frames are hand edits of their base portrait, rebuilt exactly from art/pixellab/talk-frames.json. */

const CLEAN = 'art/pixellab/clean';
const frames = readTalkFrames(ART_ROOT).frames;
const png = (id: string): Raster => Raster.fromPng(readFileSync(`${CLEAN}/${id}.png`));

describe('talk frames (art/pixellab/talk-frames.json)', () => {
  it('lists two frames for every expression of Mara, Brrk, PIP (M7-WORLD-SPEAK-01), Kade, Ivo, Sorrel, Tikk, Quill (-02) and the other fourteen voiced speakers (-03), once each', () => {
    const ids = frames.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(146);
    // The list cap only bounds the list's length; it sits above the cast's frames.
    expect(ids.length).toBeLessThanOrEqual(MAX_TALK_FRAMES);
    const perBase = {
      'portrait.human.mara': 8, 'portrait.klykk.brrk': 8, 'portrait.ship-ai.pip': 8, 'portrait.human.kade': 8, 'portrait.human.ivo': 8, 'portrait.nimbri.sorrel': 6, 'portrait.klykk.tikk': 6, 'portrait.human.quill': 8,
      'portrait.human.dory': 6, 'portrait.varkuun.vess': 6, 'portrait.human.rook': 8, 'portrait.human.varga': 6, 'portrait.human.banda': 6, 'portrait.human.achterberg': 6, 'portrait.klykk.zekk': 6,
      'portrait.ool.auntie': 6, 'portrait.nimbri.rill': 6, 'portrait.eidu.nim': 6, 'portrait.eidu.tave': 6, 'portrait.thrum.tuesday': 6, 'portrait.pelagi.ink-in-a-cup': 6, 'portrait.quor.prism-under-rain': 6,
    };
    expect(Object.values(perBase).reduce((a, b) => a + b, 0)).toBe(ids.length);
    for (const [base, n] of Object.entries(perBase)) expect(ids.filter((id) => id.startsWith(`${base}.`)).length, base).toBe(n);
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

  it('keeps each face\'s talking to its own mouth: mouthparts, PIP\'s grille, beaks, a jaw, drawn mouths, a crystal mouth\'s light, an arm web, the humans\' lips', () => {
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
      // M7-WORLD-SPEAK-02. Tikk (Klykk): the right mandible hook and the mouth plate's lower edge, no human mouth.
      if (def.id.startsWith('portrait.klykk.tikk.')) expect([x0 >= 62, y0 >= 47, x1 <= 78, y1 <= 59], def.id).toEqual([true, true, true, true]);
      // Sorrel (Nimbri): the lower mandible of the beak, in front of the cheek.
      if (def.id.startsWith('portrait.nimbri.sorrel.')) expect([x0 >= 63, y0 >= 54, x1 <= 78, y1 <= 65], def.id).toEqual([true, true, true, true]);
      // The humans: lips under the nose, above the chin.
      if (def.id.startsWith('portrait.human.kade.')) expect([x0 >= 52, y0 >= 59, x1 <= 64, y1 <= 65], def.id).toEqual([true, true, true, true]);
      if (def.id.startsWith('portrait.human.ivo.')) expect([x0 >= 52, y0 >= 57, x1 <= 66, y1 <= 63], def.id).toEqual([true, true, true, true]);
      if (def.id.startsWith('portrait.human.quill.')) expect([x0 >= 52, y0 >= 56, x1 <= 66, y1 <= 65], def.id).toEqual([true, true, true, true]);
      // M7-WORLD-SPEAK-03. More humans: lips and jaw under the nose, above the chin (Banda's under the moustache).
      if (def.id.startsWith('portrait.human.dory.')) expect([x0 >= 55, y0 >= 59, x1 <= 63, y1 <= 63], def.id).toEqual([true, true, true, true]);
      if (def.id.startsWith('portrait.human.rook.')) expect([x0 >= 53, y0 >= 57, x1 <= 65, y1 <= 63], def.id).toEqual([true, true, true, true]);
      if (def.id.startsWith('portrait.human.varga.')) expect([x0 >= 53, y0 >= 58, x1 <= 64, y1 <= 63], def.id).toEqual([true, true, true, true]);
      if (def.id.startsWith('portrait.human.banda.')) expect([x0 >= 54, y0 >= 57, x1 <= 68, y1 <= 61], def.id).toEqual([true, true, true, true]);
      if (def.id.startsWith('portrait.human.achterberg.')) expect([x0 >= 52, y0 >= 60, x1 <= 65, y1 <= 66], def.id).toEqual([true, true, true, true]);
      // Vess (Varkuun): the jaw at the snout's mouth line. Zekk (Klykk): the gold mandible tips under the mouth plate.
      if (def.id.startsWith('portrait.varkuun.vess.')) expect([x0 >= 56, y0 >= 51, x1 <= 74, y1 <= 54], def.id).toEqual([true, true, true, true]);
      if (def.id.startsWith('portrait.klykk.zekk.')) expect([x0 >= 47, y0 >= 50, x1 <= 69, y1 <= 55], def.id).toEqual([true, true, true, true]);
      // Rill (Nimbri): the lower mandible of the beak. Auntie Ool, Nim and Tave: their drawn mouths.
      if (def.id.startsWith('portrait.nimbri.rill.')) expect([x0 >= 49, y0 >= 58, x1 <= 68, y1 <= 69], def.id).toEqual([true, true, true, true]);
      if (def.id.startsWith('portrait.ool.auntie.')) expect([x0 >= 55, y0 >= 55, x1 <= 65, y1 <= 60], def.id).toEqual([true, true, true, true]);
      if (def.id.startsWith('portrait.eidu.nim.')) expect([x0 >= 56, y0 >= 36, x1 <= 67, y1 <= 44], def.id).toEqual([true, true, true, true]);
      if (def.id.startsWith('portrait.eidu.tave.')) expect([x0 >= 58, y0 >= 37, x1 <= 64, y1 <= 41], def.id).toEqual([true, true, true, true]);
      // Tuesday (Thrum): the cook's mouth (left) and the detective's (right), nothing between or above them.
      if (def.id.startsWith('portrait.thrum.tuesday.')) {
        const cook = def.id.includes('.cooking.') || def.id.includes('.neutral.');
        const detective = def.id.includes('.sleuthing.') || def.id.includes('.neutral.');
        expect([x0 >= (cook ? 35 : 70), y0 >= (detective ? 61 : 67), x1 <= (detective ? 77 : 50), y1 <= (cook ? 74 : 65)], def.id).toEqual([true, true, true, true]);
      }
      // Ink-in-a-Cup (Pelagi, no visible mouth): the arm web over the hidden mouth. Prism-Under-Rain (Quor): the lit mouth.
      if (def.id.startsWith('portrait.pelagi.ink-in-a-cup.')) expect([x0 >= 47, y0 >= 55, x1 <= 61, y1 <= 59], def.id).toEqual([true, true, true, true]);
      if (def.id.startsWith('portrait.quor.prism-under-rain.')) expect([x0 >= 57, y0 >= 59, x1 <= 66, y1 <= 65], def.id).toEqual([true, true, true, true]);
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
    // The list cap (M7-WORLD-SPEAK-03 raised it to fit the cast) still refuses a list past it.
    const list = (n: number): unknown => ({ note: 'x', frames: Array.from({ length: n }, () => frames[0]!) });
    expect(() => talkFramesSchema.parse(list(MAX_TALK_FRAMES))).not.toThrow();
    expect(() => talkFramesSchema.parse(list(MAX_TALK_FRAMES + 1))).toThrow();
    expect(MAX_TALK_EDIT).toBe(80);
  });
});
