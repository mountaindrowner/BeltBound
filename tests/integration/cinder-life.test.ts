import { describe, expect, it } from 'vitest';
import { eligibleAmbience, NO_AMBIENCE, NO_LOCATION_SOUND, NO_RADIO, selectPortBoard, stepLocationSound, stepRadio } from '../../src/application/ambience.ts';
import { CINDER_CLUE, EventNews, newsDrafts } from '../../src/application/event-news.ts';
import { pipLines } from '../../src/application/pip-voice.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { appendMessages } from '../../src/domain/message-log.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { cmd, must, openWorld, rawContent } from './helpers.ts';

/**
 * Cinder's living-world pilot (M7-WORLD-03, docs/design/living-world/pilots/cinder.md): the Foundry Exchange's board,
 * the Cinder radio, the Foundry's signature sound (and Dock Nine's left as it was), the two inspectable landmarks
 * placed where no rock ever stood, and clue M2 at the close of the Ember Run.
 */
const content = bundledContent();
const SECTOR = 'sector.cinder.foundry-exchange';
const FOUNDRY = 'station.cinder.foundry-exchange';
const DOCK_NINE = 'station.anchor.dock-nine';
const DOCK_NINE_SECTOR = 'sector.anchor.dock-nine';
const sector = content.sectors.get(SECTOR)!;
const fresh = (): GameState => must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
const withDone = (s: GameState, ids: readonly string[]): GameState => ({ ...s, missions: { ...s.missions, active: Object.fromEntries(Object.entries(s.missions.active).filter(([id]) => !ids.includes(id))), completed: [...s.missions.completed, ...ids] } });
const CH2 = ['mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17'];
const entries = [...content.ambience.entries.values()];
/** The campaign's epilogue (M8-CAMPAIGN T6b) adds lines at stations across the Reach, gated on the Heart's record (heart.provenance): not this batch's. */
const EPILOGUE = 'ambience.epilogue.';
const at = (location: string) => entries.filter((e) => e.location === location && !e.id.startsWith(EPILOGUE));

describe('Cinder ambience', () => {
  it('the Foundry has its own talk, notices and radio, with a little radio in the Ember Ring and the Slag Fields', () => {
    const count = (location: string, kind: string): number => at(location).filter((e) => e.kind === kind).length;
    expect(count(FOUNDRY, 'overheard')).toBeGreaterThanOrEqual(6);
    expect(count(FOUNDRY, 'notice')).toBeGreaterThanOrEqual(4);
    expect(count(SECTOR, 'radio')).toBeGreaterThanOrEqual(3);
    expect(count('sector.cinder.ember-ring', 'radio')).toBeGreaterThanOrEqual(1);
    expect(count('sector.cinder.slag-fields', 'radio')).toBeGreaterThanOrEqual(1);
    for (const e of entries.filter((x) => x.id.startsWith('ambience.cinder.'))) {
      expect(e.location.includes('cinder'), e.id).toBe(true);
      expect(e.spoiler, e.id).toBe('public');
      expect(e.lines.map((l) => l.text).join(' '), e.id).not.toMatch(/Meridian|humstone|magic/i);
    }
    // Two Klykk who differ on favours, and a mixed crew (Quor, Klykk and human roles) without a species lecture.
    const roles = new Set(at(FOUNDRY).flatMap((e) => e.lines.map((l) => l.role)));
    expect([...roles].filter((r) => r.startsWith('Klykk')).length).toBeGreaterThanOrEqual(3);
    expect(roles.has('Quor tuner')).toBe(true);
    expect(content.ambience.entries.get('ambience.cinder.bring-it-back')!.lines.at(-1)!.text).toMatch(/a visit/);
    expect(content.ambience.entries.get('ambience.cinder.half-a-shift')!.lines.at(-1)!.text).toMatch(/settled/);
  });

  it('the state variants wait for their milestone: drones after More Hands, the second line after Second Seat', () => {
    const docked: GameState = { ...fresh(), sectorId: SECTOR, dockedAt: FOUNDRY };
    const ids = (s: GameState): string[] => eligibleAmbience(content, s, FOUNDRY, 'overheard', NO_AMBIENCE, s.tick).map((e) => e.id);
    expect(ids(docked)).not.toContain('ambience.cinder.drones-somewhere');
    expect(ids(docked)).not.toContain('ambience.cinder.second-line');
    const drones = withDone(docked, [...CH2, 'mission.ch2.more-hands']);
    expect(ids(drones)).toContain('ambience.cinder.drones-somewhere');
    expect(ids(drones)).not.toContain('ambience.cinder.second-line');
    const seat = withDone(drones, ['mission.ch2.ember-run', 'mission.ch2.second-seat']);
    expect(ids(seat)).toContain('ambience.cinder.second-line');
    const radio = (s: GameState): string[] => eligibleAmbience(content, { ...s, dockedAt: null }, SECTOR, 'radio', NO_AMBIENCE, s.tick).map((e) => e.id);
    expect(radio(drones)).not.toContain('ambience.cinder.radio.second-hull');
    expect(radio(seat)).toContain('ambience.cinder.radio.second-hull');
    // Over many visits the board never shows a gated line early, and never another port's.
    for (let seed = 1; seed <= 200; seed++) {
      const { board } = selectPortBoard(content, { ...docked, tick: seed * 1000 }, NO_AMBIENCE, new SeededRandom(seed), 'normal');
      expect(board!.station).toBe(FOUNDRY);
      for (const id of [...board!.notices.map((n) => n.id), board!.overheard?.id ?? 'ambience.cinder.none']) {
        expect(id.startsWith('ambience.cinder.'), id).toBe(true);
        expect(['ambience.cinder.drones-somewhere', 'ambience.cinder.second-line']).not.toContain(id);
      }
    }
  });

  it('Cinder radio plays in Cinder only, and Dock Nine keeps exactly its own pool', () => {
    const rng = new SeededRandom(7);
    let m = NO_RADIO;
    const shown: string[] = [];
    const base = fresh();
    for (let tick = 0; tick < 3600 * SIM_HZ; tick++) {
      const r = stepRadio(m, content, { ...base, sectorId: SECTOR, tick }, rng, { quiet: false, chatter: 'normal' });
      m = r.memory;
      if (r.show !== null) shown.push(r.show.id);
    }
    expect(shown.length).toBeGreaterThan(5);
    for (const id of shown) expect(id.startsWith('ambience.cinder.radio.'), id).toBe(true);
    expect(new Set(at(DOCK_NINE).map((e) => e.id.split('.')[1]))).toEqual(new Set(['dock-nine']));
    // 15, and since M8-SIDE-EARLY-1 Last Shift's notice (gated on that side quest, not the radio).
    // M8-ENDGAME B1: Homecoming's two notices (the party, the founders' board) and its nine party radio lines, gated on its flags.
    expect(at(DOCK_NINE).length).toBe(15 + 1 + 2);
    expect(at(DOCK_NINE_SECTOR).length).toBe(5 + 9);
    expect(content.ambience.sounds.get(DOCK_NINE_SECTOR)).toEqual({ sector: DOCK_NINE_SECTOR, cues: ['ambient.latch', 'ambient.cargo-motor', 'ambient.vent-sigh'], gapSeconds: [14, 40], level: 0.55 });
  });
});

describe("the Foundry's signature sound", () => {
  it('starts within five seconds of arriving, shares no cue with Dock Nine, and leaves real gaps', () => {
    const pool = content.ambience.sounds.get(SECTOR)!;
    const dock = content.ambience.sounds.get(DOCK_NINE_SECTOR)!;
    expect(pool.cues.filter((c) => dock.cues.includes(c))).toEqual([]);
    expect(pool.level).toBeLessThanOrEqual(dock.level);
    const rng = new SeededRandom(3);
    let m = NO_LOCATION_SOUND;
    const base = fresh();
    const times: number[] = [];
    for (let tick = 0; tick < 300 * SIM_HZ; tick++) {
      const r = stepLocationSound(m, content, { ...base, sectorId: SECTOR, tick }, rng, false);
      m = r.memory;
      if (r.cue !== null) times.push(tick / SIM_HZ);
    }
    expect(times[0]!).toBeLessThan(5);
    for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(pool.gapSeconds[0]);
  });
});

describe("the Foundry's inspectable history", () => {
  const BOARD = 'landmark.foundry.old-grade-board';
  const MAST = 'landmark.foundry.assay-mast';

  it('both landmarks sit where no rock ever stood: the seeded field is the same with or without them', () => {
    const raw = rawContent() as unknown as { sectors: { sectors: { id: string; landmarks: { id: string }[] }[] } };
    const s = raw.sectors.sectors.find((x) => x.id === SECTOR)!;
    s.landmarks = s.landmarks.filter((l) => l.id !== BOARD && l.id !== MAST);
    const without = loadContent(raw as unknown as RawContent);
    expect(generateSectorRocks(content, SECTOR)).toEqual(generateSectorRocks(without, SECTOR));
  });

  it('carry no salvage and read as old, corrected and current at once, none of it Meridian', () => {
    const board = sector.landmarks.find((l) => l.id === BOARD)!;
    const mast = sector.landmarks.find((l) => l.id === MAST)!;
    for (const l of [board, mast]) {
      expect(l.salvage).toBeNull();
      expect(l.recover).toBeNull();
      expect(l.description).not.toMatch(/Meridian/);
    }
    expect(board.description).toMatch(/first grade board/);
    expect(board.description).toMatch(/corrected/);
    expect(board.description).toMatch(/still/);
    expect(mast.description).toMatch(/Quor tuning fork/);
    expect(mast.description).toMatch(/digital gauge/);
    expect(mast.description).toMatch(/still/);
    const s0 = { ...fresh(), sectorId: SECTOR, ship: { ...fresh().ship, x: board.x, y: board.y + 300 } };
    const s = must(content, { ...s0, flags: { ...s0.flags, [`seen.${BOARD}`]: true } }, { type: 'SelectTarget', target: BOARD });
    const view = selectTarget(content, s)!;
    expect(view.name).toBe('Old grade board');
    expect(view.detail).toBe(board.description);
  });
});

describe('the Foundry clue (M2)', () => {
  /** At Tikk's farewell, the Ember Run's fee just paid; the one reply closes the conversation. */
  function farewell(): GameState {
    const s = withDone(fresh(), [...CH2, 'mission.ch2.more-hands']);
    return { ...s, sectorId: SECTOR, flags: { ...s.flags, 'ember.paid': true, 'tikk.met': true }, dialogue: { id: CINDER_CLUE.dialogue, node: CINDER_CLUE.node } };
  }
  function close(s: GameState): { state: GameState; events: readonly GameEvent[] } {
    const r = applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: CINDER_CLUE.dialogue, node: CINDER_CLUE.node, choice: 'klik' }));
    if (!r.ok) throw new Error(r.detail);
    return r.value;
  }

  it('Tikk files the early reading and PIP ties it to Hollow-17, once, after the farewell, into the saved log', () => {
    const before = farewell();
    const news = new EventNews(content);
    news.read(before, [], false);
    const { state, events } = close(before);
    expect(events.slice(0, 2).map((e) => e.type)).toEqual(['ChoiceResolved', 'DialogueClosed']);
    const clue = new Set([plainText(`${CINDER_CLUE.speaker}: “${CINDER_CLUE.tikk}”`), plainText(CINDER_CLUE.pip)]);
    const told = news.read(state, events, false).filter((n) => clue.has(n.text));
    expect(told.map((n) => n.text)).toEqual([plainText(`${CINDER_CLUE.speaker}: “${CINDER_CLUE.tikk}”`), plainText(CINDER_CLUE.pip)]);
    expect(told[0]).toMatchObject({ category: 'discovery', toast: true, delayMs: CINDER_CLUE.tikkDelayMs, short: CINDER_CLUE.tikkShort });
    expect(told[0]!.pip).toBeUndefined();
    expect(told[1]).toMatchObject({ category: 'discovery', toast: true, pip: true, delayMs: CINDER_CLUE.pipDelayMs, short: CINDER_CLUE.pipShort });
    expect(CINDER_CLUE.pipDelayMs).toBeGreaterThan(CINDER_CLUE.tikkDelayMs + 4000);
    // PIP's half is voiced (a clip by its words); Tikk's is text, like the berth hails.
    expect(pipLines(content).find((l) => l.id === 'pipnews.cinder-clue')!.text).toBe(CINDER_CLUE.pip);
    // Kept in the saved message log, through a save and a load.
    const logged = appendMessages(state, newsDrafts(told));
    if (!logged.ok) throw new Error(logged.detail);
    const back = decodeSave(encodeSave(logged.value, 5, 1), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state.messageLog.slice(-2).map((m) => m.text)).toEqual(newsDrafts(told).map((d) => d.text));
    // Said once: the farewell pays out once, so a replay of it (or of any other node) says nothing.
    const again = { ...state, dialogue: { id: CINDER_CLUE.dialogue, node: CINDER_CLUE.node } };
    const second = close(again);
    expect(news.read(second.state, second.events, false).filter((n) => clue.has(n.text))).toEqual([]);
    const other = news.read(state, [{ type: 'ChoiceResolved', dialogue: CINDER_CLUE.dialogue, node: 'after', choice: 'bye' }], false);
    expect(other).toEqual([]);
    // A game loaded at the farewell (a new reader, nothing read before) still hears it.
    const loaded = close(farewell());
    expect(new EventNews(content).read(loaded.state, loaded.events, false).filter((n) => clue.has(n.text)).length).toBe(2);
  });

  it('the hook is real: the farewell is where both Ember Run routes end, and it opens only once', () => {
    const d = content.dialogues.get(CINDER_CLUE.dialogue)!;
    const bye = d.nodes[CINDER_CLUE.node]!;
    expect(bye.choices.map((c) => [c.id, c.next])).toEqual([['klik', null]]);
    expect(bye.choices[0]!.effects).toEqual([]);
    // Only the fee's choices lead to it, and both set ember.paid, after which the conversation opens on `after`.
    const into = Object.entries(d.nodes).flatMap(([id, n]) => n.choices.filter((c) => c.next === CINDER_CLUE.node).map((c) => ({ id, c })));
    expect(into.map((x) => x.id)).toEqual(['tools', 'tools']);
    for (const { c } of into) expect(c.effects).toContainEqual({ type: 'flag', key: 'ember.paid' });
    expect(d.entries[0]).toEqual({ flag: 'ember.paid', node: 'after' });
    expect(content.missions.get('mission.ch2.ember-run')!.stages.at(-1)!.objectives.map((o) => o.kind === 'flag' && o.key)).toEqual(['ember.paid']);
  });
});
