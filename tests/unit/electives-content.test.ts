import { describe, expect, it } from 'vitest';
import { loadContent } from '../../src/content/load.ts';
import { TEST_ELECTIVES, testRaw } from './electives-helpers.ts';

/**
 * content/electives.json's rules (M8-ENDGAME E1b, docs/design/endgame-side-quests-2026-12.md §4.3, §8.1): an elective
 * acts only on itself, so its resets can never clear a story flag. Each refusal names the elective.
 */
const DUEL = TEST_ELECTIVES[0]!;
const problems = (patch: Record<string, unknown>): string => {
  try {
    loadContent(testRaw([{ ...DUEL, ...patch }, ...TEST_ELECTIVES.slice(1)]));
    return '';
  } catch (e) {
    return String(e);
  }
};

describe('content/electives.json refusals', () => {
  it('the test electives load', () => {
    expect(loadContent(testRaw()).electives.size).toBe(TEST_ELECTIVES.length);
  });

  it('a piece the story uses is refused (its reset would clear a story flag)', () => {
    expect(problems({ pieces: { encounters: ['encounter.elective.test-duel', 'encounter.marked-jackal'], landmarks: ['landmark.patience'] } })).toContain('encounter.marked-jackal is used by the story');
    expect(problems({ pieces: { encounters: ['encounter.elective.test-duel'], landmarks: ['landmark.tallow'] } })).toContain('landmark.tallow is used by the story');
    expect(problems({ pieces: { encounters: ['encounter.elective.test-duel'], convoys: ['convoy.kepler.crown-supply'] } })).toContain('convoy.kepler.crown-supply is used by the story');
  });

  it('a flag outside its namespace, an effect off the list or another wing is refused', () => {
    expect(problems({ startEffects: [...(DUEL['startEffects'] as unknown[]), { type: 'flag', key: 'chapter.done' }] })).toContain('flag chapter.done is outside elective.test.duel.*');
    expect(problems({ startEffects: [...(DUEL['startEffects'] as unknown[]), { type: 'credits', amount: 100 }] })).toContain('credits effects do not belong on an elective');
    expect(problems({ startEffects: [...(DUEL['startEffects'] as unknown[]), { type: 'wing', wing: 'wing.helix.lance', action: 'join' }] })).toContain('names a wing that is not its own');
  });

  it('a piece it arms but does not list, a missing charter, a lead stage, a single option and a boss escort are refused', () => {
    expect(problems({ pieces: { landmarks: ['landmark.patience'] } })).toContain('encounter.elective.test-duel is not listed in its pieces');
    expect(problems({ requires: { flags: [], claims: 0 } })).toContain('requires charter.endgame');
    expect(problems({ options: [(DUEL['options'] as unknown[])[0]] })).toContain('a single option is not a choice');
    expect(problems({ options: [{ id: 'near', label: 'Near', effects: { nowhere: [] } }, { id: 'far', label: 'Far' }] })).toContain('effects for unknown stage nowhere');
    expect(problems({ escort: 'enemy.boss.crownbreaker' })).toMatch(/unknown escort|boss cannot fly/);
    expect(problems({ boards: ['station.nowhere'] })).toContain('is not a station');
    expect(problems({ stages: [{ ...(DUEL['stages'] as Record<string, unknown>[])[0], lead: 'x' }] })).toMatch(/lead/);
  });

  it('a landmark that is a mastery relic site is refused', () => {
    const raw = testRaw();
    const relic = (raw as unknown as { mastery: { relicSites: string[] } }).mastery.relicSites[0];
    if (relic === undefined) return; // no relic sites in content yet
    expect(problems({ pieces: { encounters: ['encounter.elective.test-duel'], landmarks: [relic] } })).toMatch(/mastery relic site|used by the story/);
  });

  it('a tier paying an unknown good, or tiers paying less as they rise, are refused', () => {
    const load = (patch: (rules: Record<string, unknown>) => void): string => {
      const raw = testRaw();
      patch(raw.electives);
      try {
        loadContent(raw);
        return '';
      } catch (e) {
        return String(e);
      }
    };
    expect(load((r) => ((r['tiers'] as Record<string, unknown>[])[0]!['goods'] = { 'resource.nothing': 1 }))).toContain('tier 1 pays unknown resource.nothing');
    expect(load((r) => ((r['tiers'] as Record<string, unknown>[])[4]!['credits'] = 100))).toContain('tier credits must not fall');
    expect(load((r) => ((r['tiers'] as unknown[]).length = 4))).not.toBe('');
  });

  it('out-of-range numbers are refused', () => {
    expect(problems({ payPermille: 2000 })).not.toBe('');
    expect(problems({ recommended: [] })).not.toBe('');
    expect(problems({ tags: ['battle', 'battle'] })).toContain('a tag is listed twice');
    expect(problems({ id: 'mission.not-an-elective' })).not.toBe('');
  });
});
