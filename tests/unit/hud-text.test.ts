import { describe, expect, it } from 'vitest';
import { objectiveChip, selectHud, telegraphBanner } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { BANNER_MAX, HUD_SHORT_MAX, loadContent, ROUTE_SHORT_MAX, type RawContent } from '../../src/content/load.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { rawContent } from '../integration/helpers.ts';

/**
 * The flight HUD's own words (M5-HUD-01): every shipped objective, route, onboarding step and boss telegraph has a
 * few words written for the HUD (content, validated by the loader), never a cut-down sentence.
 */
const content = bundledContent();
const missions = [...content.missions.values()];
const objectives = missions.flatMap((m) => m.stages.flatMap((st, stage) => st.objectives.map((o) => ({ m, stage, st, o }))));

/** A few plain words: starts with a capital or a digit, no ellipsis or trailing stop, not a long sentence itself. */
const readable = (short: string, text: string): void => {
  expect(short, text).toMatch(/^[A-Z0-9]/);
  expect(short, text).not.toMatch(/(\.\.\.|…|[.,;:!?])$/);
  if (text.length > HUD_SHORT_MAX) expect(short, text).not.toBe(text);
  expect(short.split(' ').length, text).toBeLessThanOrEqual(5);
};

describe('HUD words in content (M5-HUD-01)', () => {
  it('every mission objective has short chip words of its own', () => {
    expect(objectives.length).toBeGreaterThan(100);
    for (const { m, o } of objectives) {
      expect(o.short, `${m.id} ${o.id}`).not.toBeNull();
      expect(o.short!.length, `${m.id} ${o.id}`).toBeLessThanOrEqual(HUD_SHORT_MAX);
      readable(o.short!, o.text);
    }
  });

  it('every route has a word or two, and every stage with routes fits them on the chip', () => {
    for (const m of missions)
      for (const st of m.stages) {
        for (const r of st.routes) {
          expect(r.short, `${m.id} ${st.id} ${r.id}`).not.toBeNull();
          expect(r.short!.length).toBeLessThanOrEqual(ROUTE_SHORT_MAX);
          readable(r.short!, r.text);
        }
        if (st.routes.length > 0) expect(new Set(st.routes.map((r) => r.short)).size, `${m.id} ${st.id}`).toBe(st.routes.length);
      }
  });

  it('every onboarding step has chip words for when hints are off', () => {
    for (const step of content.tutorialSteps) {
      expect(step.short, step.id).not.toBeNull();
      expect(step.short!.length).toBeLessThanOrEqual(HUD_SHORT_MAX);
      readable(step.short!, step.text);
    }
  });

  it('every boss telegraph has a banner of a few capital words, and keeps its full line', () => {
    let phases = 0;
    for (const def of content.enemies.values())
      for (const phase of def.boss?.phases ?? []) {
        phases++;
        expect(phase.banner, `${def.id} ${phase.id}`).not.toBeNull();
        expect(phase.banner!.length).toBeLessThanOrEqual(BANNER_MAX);
        expect(phase.banner).toBe(phase.banner!.toUpperCase());
        expect(phase.telegraph.length).toBeGreaterThan(phase.banner!.length - 8);
        expect(telegraphBanner(phase)).toBe(phase.banner);
      }
    expect(phases).toBeGreaterThanOrEqual(13);
    // Content without a banner of its own (new content): the telegraph's opening words, in capitals.
    expect(telegraphBanner({ telegraph: 'Spitting ice: open the range or brace', banner: null })).toBe('SPITTING ICE');
  });

  it('the loader refuses chip words that are too long, carry a colon or a placeholder, and new content may leave them out', () => {
    const raw = (): RawContent & { missions: { missions: { stages: { objectives: Record<string, unknown>[]; routes?: Record<string, unknown>[] }[] }[] } } => rawContent() as never;
    const objective = (r: ReturnType<typeof raw>) => r.missions.missions[0]!.stages[0]!.objectives[0]!;
    const tooLong = raw();
    objective(tooLong)['short'] = 'Mine a great deal of ore today';
    expect(() => loadContent(tooLong)).toThrow();
    const colon = raw();
    objective(colon)['short'] = 'Sell: ore';
    expect(() => loadContent(colon)).toThrow(/a few plain words/);
    const placeholder = raw();
    objective(placeholder)['short'] = 'Drag on the {stick}';
    expect(() => loadContent(placeholder)).toThrow(/a few plain words/);
    const none = raw();
    delete objective(none)['short'];
    expect(loadContent(none).missions.get('mission.ch1.broken-contract')!.stages[0]!.objectives[0]!.short).toBeNull();
    const banner = rawContent() as RawContent & { enemies: { enemies: { boss?: { phases: Record<string, unknown>[] } | null }[] } };
    banner.enemies.enemies.find((e) => e.boss)!.boss!.phases[0]!['banner'] = 'BROADSIDE CHARGING NOW · OPEN THE RANGE OR BRACE';
    expect(() => loadContent(banner)).toThrow();
  });
});

describe('the objective chip shows those words for every objective (M5-HUD-01)', () => {
  const base: GameState = { ...createNewGame(content), tutorial: { ...createNewGame(content).tutorial, step: content.tutorialSteps.length - 1 } };

  /** The mission pinned at this objective's stage, everything else in the stage done (a carry objective is live: left empty). */
  const at = (missionId: string, stage: number, objectiveId: string): GameState => {
    const def = content.missions.get(missionId)!;
    const st = def.stages[stage]!;
    const target = st.objectives.find((x) => x.id === objectiveId)!;
    // Its route started (another objective of the same route done), so the chip names the objective, not the routes.
    const done = st.objectives.filter((x) => x.id !== objectiveId && (x.route === null || x.route === target.route)).map((x) => x.id);
    // A carry objective never latches: another one in the same stage (8.1's relic cores beside its phase matrices,
    // M8-CAMPAIGN T6b) counts as done only with its goods aboard.
    const cargo: Record<string, number> = {};
    for (const x of st.objectives) if (x.kind === 'carry' && x.id !== objectiveId && done.includes(x.id) && x.resource) cargo[x.resource] = x.units ?? 1;
    return { ...base, cargo: { ...base.cargo, ...cargo }, missions: { ...base.missions, active: { [missionId]: { stage, counts: {}, done, missed: [], startedTick: 0 } }, pinned: missionId } };
  };

  it('icon, its own words and the count, with the whole objective kept for the journal', () => {
    let checked = 0;
    for (const { m, stage, st, o } of objectives) {
      if (o.optional) continue;
      const routeMates = o.route === null ? 0 : st.objectives.filter((x) => x.route === o.route && x.id !== o.id).length;
      if (o.route !== null && routeMates === 0) continue;
      const s = at(m.id, stage, o.id);
      const hud = selectHud(content, s);
      const chip = objectiveChip(content, s, hud);
      expect(chip, `${m.id} ${o.id}`).not.toBeNull();
      expect(chip!.text, `${m.id} ${o.id}`).toBe(o.short);
      expect(chip!.full).toBe(hud.objective);
      expect(chip!.full.length).toBeGreaterThan(chip!.text.length);
      if (chip!.count !== null) expect(chip!.count).toMatch(/^[\d,]+\/[\d,]+( Cr)?$/);
      checked++;
    }
    expect(checked).toBeGreaterThan(80);
  });

  it('a stage with routes none of which is started names them side by side', () => {
    const def = content.missions.get('mission.ch6.glassmother')!;
    const stage = def.stages.findIndex((st) => st.routes.length > 0);
    const s: GameState = { ...base, missions: { ...base.missions, active: { [def.id]: { stage, counts: {}, done: [], missed: [], startedTick: 0 } }, pinned: def.id } };
    const chip = objectiveChip(content, s, selectHud(content, s))!;
    expect(chip.text).toBe('Hunt or Calm');
    expect(chip.full).toMatch(/^The Glassmother: Hunt her/);
  });

  it('during onboarding the chip shows the step words and keeps the line (hints off)', () => {
    const s = createNewGame(content);
    const chip = objectiveChip(content, s, selectHud(content, s))!;
    expect(chip.text).toBe('Drag to fly');
    expect(chip.full).toBe('Drag on the {stick} side of the screen to fly.');
    expect(chip.count).toBeNull();
  });

  it('nothing pinned: no chip', () => {
    const s: GameState = { ...base, missions: { ...base.missions, pinned: null } };
    expect(objectiveChip(content, s, selectHud(content, s))).toBeNull();
  });
});
