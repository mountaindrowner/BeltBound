import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { voiceFile } from '../../src/audio/voices.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { bundledFinale, retroClip } from '../../src/content/finale.ts';
import { buildAudio, finaleVoices, readVoiceIndex, VOICE_PROVENANCE } from '../../tools/audio/build.ts';
import { readCast } from '../../tools/voice/cast.ts';
import { FINALE_LINES, readFinaleLines, readPipLines, readProfiles, readRecipes, spokenWithin, words } from '../../tools/voice/recipes.ts';
import { readAloud } from '../../tools/voice/speech.ts';

/**
 * The final scene's voice (M8-CAMPAIGN T6b): PIP over the first rock and every line of Mara's retrospective in
 * content/finale.json has a recipe (audio/voice/finale/lines.json, from `node tools/voice/finale-lines.ts`) and a clip:
 * rendered locally, unchanged since it was measured, covered by the batch provenance record, shipped, under 30 s.
 */

const content = bundledContent();
const finale = bundledFinale(content);
const recipes = readRecipes();
const lines = readFinaleLines(FINALE_LINES, new Set([...recipes.lines.map((l) => l.id), ...readPipLines().map((l) => l.id)]));
const index = new Map(readVoiceIndex().map((e) => [e.id, e]));

describe("the final scene's voice", () => {
  it('the recipe file is up to date with content/finale.json: PIP\'s line first, then each retrospective line, its own words', () => {
    const want = [
      ...(finale.firstRock.pip?.voice ? [{ id: finale.firstRock.pip.voice, text: finale.firstRock.pip.text, speaker: 'pip' }] : []),
      ...finale.retrospective.map((l) => ({ id: l.voice, text: l.text, speaker: 'mara-venn' })),
    ];
    expect(lines.map((l) => ({ id: l.id, text: l.text, speaker: l.speaker }))).toEqual(want);
    expect(want).toHaveLength(24);
    for (const l of finale.retrospective) expect(l.voice).toBe(retroClip(l.id));
    // Each in its speaker's cast voice and colour: Mara on comms, PIP on the intercom.
    const cast = readCast(readProfiles(), recipes);
    for (const l of lines) {
      const sp = Object.values(cast.speakers).find((s) => s.id === l.speaker)!;
      expect(l.preset, l.id).toBe(sp.preset);
    }
    expect([...finaleVoices().keys()]).toEqual(want.map((l) => l.id));
  });

  it('the voice says only the words the line shows, in order', () => {
    for (const l of lines) {
      const spoken = l.segments.flatMap((s) => ('say' in s ? words(s.say) : []));
      expect(spokenWithin(spoken, words(readAloud(l.text))), `${l.id} says "${spoken.join(' ')}"`).toBe(true);
    }
  });

  it('every line has a clip: rendered, unchanged since measured, covered by the batch record, shipped, 0.8 to 30 s', () => {
    const provenance = readFileSync(`audio/provenance/${VOICE_PROVENANCE}`, 'utf8');
    const build = buildAudio();
    expect(build.errors).toEqual([]);
    for (const l of lines) {
      const e = index.get(l.id);
      expect(e, `${l.id} is not in audio/voice/clean/index.json`).toBeDefined();
      const path = `audio/voice/clean/${e!.file}`;
      expect(existsSync(path), path).toBe(true);
      expect(createHash('sha256').update(readFileSync(path)).digest('hex'), path).toBe(e!.sha256);
      expect(provenance.includes(`\`${l.id}\``), `${l.id} provenance`).toBe(true);
      expect(build.files.has(`audio/${voiceFile(l.id)}`), l.id).toBe(true);
      expect(e!.seconds, l.id).toBeGreaterThan(0.8);
      expect(e!.seconds, l.id).toBeLessThan(30);
    }
  });
});
