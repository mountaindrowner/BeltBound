import { describe, expect, it } from 'vitest';
import { eligibleAmbience, NO_AMBIENCE, NO_LOCATION_SOUND, NO_RADIO, radioQuietShare, RADIO_QUIET_SHARE, stepLocationSound, stepRadio } from '../../src/application/ambience.ts';
import { EventNews, FIRST_SHIP_KEPT, newsDrafts, PALE_CLUE, type News } from '../../src/application/event-news.ts';
import { pipLines } from '../../src/application/pip-voice.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { audioManifest } from '../../src/audio/manifest.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import { appendMessages } from '../../src/domain/message-log.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import type { GameEvent, GameState, MissionProgress } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { cmd, must, openWorld, rawContent, steps } from './helpers.ts';

/**
 * Living world phase D, batch Pale (M7-WORLD-07; docs/design/living-world/places/comet-approach.md, tail-field.md,
 * deep-core.md): Procession Watch's board and Rill's sung berth hails, radio in all three Pale sectors (the Tail and the
 * Core kept quiet), three sound pools, one inspectable tender placed where no rock ever stood, clue M5 on chapter 5.1's
 * core stage (the First Haul's bins, or the fallback when the core stage completes) and PIP's line when the first made
 * ship is kept. Additive only: no mission, reward, route or save change.
 */
const content = bundledContent();
const WATCH = 'station.pale.procession-watch';
const APPROACH = 'sector.pale.comet-approach';
const TAIL = 'sector.pale.tail-field';
const CORE = 'sector.pale.deep-core';
const TAIL_GIANT = 'mission.ch5.tail-of-the-giant';
const TONS = 'mission.ch5.thousand-tons';
const ROCK = 'mission.ch5.rock-to-ship';
const CH1_4 = ['mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17', 'mission.ch2.more-hands', 'mission.ch2.ember-run', 'mission.ch2.second-seat', 'mission.ch3.freeport-passage', 'mission.ch3.no-captain', 'mission.ch3.broken-armada', 'mission.ch4.ore-crown-dispute', 'mission.ch4.supply-line', 'mission.ch4.crownbreaker'];
const PALE_PLACES = [WATCH, APPROACH, TAIL, CORE];
const entries = [...content.ambience.entries.values()];
/** The campaign's epilogue (M8-CAMPAIGN T6b) adds a line at Procession Watch, gated on the Heart's record (heart.provenance): not this batch's. */
const paleEntries = entries.filter((e) => PALE_PLACES.includes(e.location) && !e.id.startsWith('ambience.epilogue.'));
const of = (location: string, kind: string) => paleEntries.filter((e) => e.location === location && e.kind === kind);

const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const base = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
const progress = (stage: number, done: string[] = []): MissionProgress => ({ stage, counts: {}, done, missed: [], startedTick: 0 });
/** In a Pale sector, chapters 1-4 done, with these missions completed after them, this one active, and these flags. */
function inPale(sector: string, completed: readonly string[], active: Record<string, MissionProgress>, flags: readonly string[] = [], x = 0, y = 0): GameState {
  const s0 = enterSector(content, base, sector, x, y, 0, []);
  return {
    ...s0,
    ship: { ...s0.ship, x, y, vx: 0, vy: 0, throttle: 0 },
    flags: { ...s0.flags, ...Object.fromEntries(flags.map((f) => [f, true as const])) },
    missions: { active, completed: [...CH1_4, ...completed], pinned: Object.keys(active)[0] ?? null },
  };
}
const during = (sector = APPROACH): GameState => inPale(sector, [], { [TAIL_GIANT]: progress(1) });
const hauling = (sector = APPROACH): GameState => inPale(sector, [TAIL_GIANT], { [TONS]: progress(0) }, ['core.tagged']);
const after = (sector = APPROACH): GameState => inPale(sector, [TAIL_GIANT, TONS], { [ROCK]: progress(0) }, ['core.tagged', 'haul.done']);
const eligible = (s: GameState, location: string, kind: 'notice' | 'overheard' | 'radio'): string[] => eligibleAmbience(content, s, location, kind, NO_AMBIENCE, s.tick).map((e) => e.id);

describe('Pale ambience: what is written, and where', () => {
  it('Procession Watch has a board and Comet Approach a radio; the Tail and the Core have a little radio only, paced quiet', () => {
    expect(of(WATCH, 'notice')).toHaveLength(6);
    expect(of(WATCH, 'overheard')).toHaveLength(10);
    expect(of(APPROACH, 'radio')).toHaveLength(8);
    expect(of(TAIL, 'radio')).toHaveLength(3);
    expect(of(CORE, 'radio')).toHaveLength(3);
    expect(paleEntries).toHaveLength(30);
    // Ids by place; every Pale entry public, chapter 5 on, never a named speaker (the loader refuses one).
    for (const e of paleEntries) {
      expect(e.id, e.id).toMatch(/^ambience\.(procession-watch|tail-field|deep-core)\./);
      expect(e.spoiler, e.id).toBe('public');
      expect(e.gate.minChapter, e.id).toBe(5);
      // No instructions, prices or numbers on an ambient channel (the notices name a pier and the forty years in words).
      for (const l of e.lines) expect(l.text, e.id).not.toMatch(/\b(?:tap|press|salvage|credits?|Cr)\b|[0-35-9]/i);
    }
    // The file keeps its order: this batch is one contiguous block after everything before it.
    const ids = entries.map((e) => e.id);
    const first = ids.indexOf(paleEntries[0]!.id);
    expect(ids.slice(first, first + paleEntries.length)).toEqual(paleEntries.map((e) => e.id));
    // Quiet places stay quiet: the Tail two thirds silent, the Core three quarters (the Armada's pace); the Approach the default.
    expect(radioQuietShare(content, TAIL)).toBe(2);
    expect(radioQuietShare(content, CORE)).toBe(3);
    expect(radioQuietShare(content, APPROACH)).toBe(RADIO_QUIET_SHARE);
    // No board and no talk in the sectors without a station.
    for (const sector of [TAIL, CORE]) expect(paleEntries.filter((e) => e.location === sector && e.kind !== 'radio')).toEqual([]);
  });

  it('nothing in Pale before chapter 5, the event talk while the Procession is on, quieter routines after the haul', () => {
    const early = { ...during(), missions: { active: {}, completed: CH1_4.slice(0, 9), pinned: null } };
    for (const place of PALE_PLACES) for (const kind of ['notice', 'overheard', 'radio'] as const) expect(eligible(early, place, kind)).toEqual([]);
    // During the event: loading slots, bunks, travel cover; the homecoming talk.
    const now = eligible(during(), WATCH, 'notice');
    expect(now).toEqual(expect.arrayContaining(['ambience.procession-watch.notice.loading-slots', 'ambience.procession-watch.notice.spare-bunks', 'ambience.procession-watch.notice.travel-cover']));
    expect(now).not.toContain('ambience.procession-watch.notice.slots-closed');
    expect(eligible(during(), WATCH, 'overheard')).toEqual(expect.arrayContaining(['ambience.procession-watch.same-tender', 'ambience.procession-watch.first-time', 'ambience.procession-watch.niece']));
    expect(eligible(during(), WATCH, 'overheard')).not.toContain('ambience.procession-watch.three-favours');
    // The haul: the Mutual counts its escorts, the traffic counts loads, the core's new tag sings (not naming the player).
    expect(eligible(hauling(), WATCH, 'overheard')).toContain('ambience.procession-watch.three-favours');
    expect(eligible(hauling(), APPROACH, 'radio')).toEqual(expect.arrayContaining(['ambience.procession-watch.radio.fourth-load', 'ambience.procession-watch.radio.core-tag']));
    expect(eligible(during(), APPROACH, 'radio')).not.toContain('ambience.procession-watch.radio.core-tag');
    expect(eligible(hauling(TAIL), TAIL, 'radio')).toContain('ambience.tail-field.radio.counting');
    // After the haul: the slots closed, the quiet, next passage; the event's talk gone.
    const later = eligible(after(), WATCH, 'notice');
    expect(later).toContain('ambience.procession-watch.notice.slots-closed');
    for (const gone of ['loading-slots', 'spare-bunks', 'travel-cover']) expect(later).not.toContain(`ambience.procession-watch.notice.${gone}`);
    expect(eligible(after(), WATCH, 'overheard')).toEqual(expect.arrayContaining(['ambience.procession-watch.quiet-after', 'ambience.procession-watch.next-passage']));
    for (const gone of ['same-tender', 'three-favours', 'hot-meals']) expect(eligible(after(), WATCH, 'overheard')).not.toContain(`ambience.procession-watch.${gone}`);
    expect(eligible(after(), APPROACH, 'radio')).toContain('ambience.procession-watch.radio.slots-closing');
    expect(eligible(after(), APPROACH, 'radio')).not.toContain('ambience.procession-watch.radio.fourth-load');
    expect(eligible(after(TAIL), TAIL, 'radio')).not.toContain('ambience.tail-field.radio.counting');
    // Landmark lines wait until the player has charted the landmark.
    expect(eligible(during(TAIL), TAIL, 'radio')).not.toContain('ambience.tail-field.radio.brief-optimism');
    const tail = during(TAIL);
    expect(eligible({ ...tail, flags: { ...tail.flags, 'seen.landmark.brief-optimism': true } }, TAIL, 'radio')).toContain('ambience.tail-field.radio.brief-optimism');
  });

  it('an hour in the Deep Core is mostly silence; an hour at the Approach is not chatter on every corner', () => {
    const listen = (state: GameState, seed: number): number => {
      const rng = new SeededRandom(seed);
      let m = NO_RADIO;
      let shown = 0;
      for (let tick = 0; tick < 3600 * SIM_HZ; tick++) {
        const r = stepRadio(m, content, { ...state, tick }, rng, { quiet: false, chatter: 'normal' });
        m = r.memory;
        if (r.show !== null) shown++;
      }
      return shown;
    };
    const core = listen(during(CORE), 7);
    const approach = listen(hauling(), 7);
    expect(core).toBeGreaterThan(0);
    expect(core).toBeLessThanOrEqual(10);
    expect(approach).toBeLessThanOrEqual(30);
    expect(core).toBeLessThan(approach);
  });
});

describe("Rill's sung hails at Procession Watch", () => {
  it('every berth hails once a visit as docking starts: the log keeps the song, the toast the short line', () => {
    const st = content.sectors.get(APPROACH)!.stations.find((x) => x.id === WATCH)!;
    const s = during();
    const news = new EventNews(content);
    expect(st.berths).toHaveLength(9);
    for (const b of st.berths) {
      const hail = b.hail!;
      expect(hail.text.startsWith('Rill (sung): “')).toBe(true);
      expect(hail.text.length).toBeLessThanOrEqual(160);
      expect(hail.short.length).toBeLessThanOrEqual(34);
      news.read(s, [{ type: 'SectorChanged', from: APPROACH, to: APPROACH } as GameEvent], false);
      const started: GameEvent = { type: 'DockingStarted', station: st.id, berth: b.id, mode: 'auto' };
      expect(news.read(s, [started], false).map((n) => [n.text, n.short, n.category])).toEqual([[hail.text, hail.short, 'system']]);
      expect(news.read(s, [started], false)).toEqual([]);
    }
  });
});

describe('Pale sound', () => {
  it('three pools of their own cues, each two seconds at most; the Core lowest and sparsest, the Approach busiest', () => {
    const pools = [APPROACH, TAIL, CORE].map((id) => content.ambience.sounds.get(id)!);
    const others = [...content.ambience.sounds.values()].filter((p) => ![APPROACH, TAIL, CORE].includes(p.sector)).flatMap((p) => p.cues);
    const manifest = audioManifest();
    for (const p of pools) {
      for (const c of p.cues) {
        expect(others, c).not.toContain(c);
        const cue = manifest.cues.find((x) => x.id === c)!;
        expect(cue.group, c).toBe('ambience');
      }
    }
    const [approach, tail, core] = pools as [typeof pools[0], typeof pools[0], typeof pools[0]];
    expect(core.level).toBeLessThan(tail.level);
    expect(tail.level).toBeLessThan(approach.level);
    expect(core.gapSeconds[0]).toBeGreaterThan(tail.gapSeconds[0]);
    expect(tail.gapSeconds[0]).toBeGreaterThan(approach.gapSeconds[0]);
    // Never docked: the pool plays only in open flight (quiet skips the turn).
    const rng = new SeededRandom(5);
    let m = NO_LOCATION_SOUND;
    let heard = 0;
    const inCore = during(CORE);
    for (let tick = 0; tick < 600 * SIM_HZ; tick++) {
      const r = stepLocationSound(m, content, { ...inCore, tick }, rng, true);
      m = r.memory;
      if (r.cue !== null) heard++;
    }
    expect(heard).toBe(0);
  });
});

describe('the Choir tender Third Verse', () => {
  const ID = 'landmark.procession-watch.third-verse';
  it('sits where no rock ever stood, carries no salvage, and reads as layers of passages', () => {
    const raw = rawContent() as unknown as { sectors: { sectors: { id: string; landmarks: { id: string }[] }[] } };
    const s = raw.sectors.sectors.find((x) => x.id === APPROACH)!;
    s.landmarks = s.landmarks.filter((l) => l.id !== ID);
    const without = loadContent(raw as unknown as RawContent);
    expect(generateSectorRocks(content, APPROACH)).toEqual(generateSectorRocks(without, APPROACH));
    const sector = content.sectors.get(APPROACH)!;
    const l = sector.landmarks.find((x) => x.id === ID)!;
    expect(l.salvage).toBeNull();
    expect(l.recover).toBeNull();
    expect(l.description).not.toMatch(/Meridian/);
    for (const other of [...sector.landmarks.filter((x) => x.id !== ID), ...sector.contacts, ...sector.gates, ...sector.stations]) expect(Math.hypot(other.x - l.x, other.y - l.y), other.id).toBeGreaterThan(900);
    const d = during();
    const st = must(content, { ...d, ship: { ...d.ship, x: l.x, y: l.y + 300 }, flags: { ...d.flags, [`seen.${ID}`]: true } }, { type: 'SelectTarget', target: ID });
    expect(selectTarget(content, st)!.detail).toBe(l.description);
  });
});

describe('clue M5 on the core stage (Tail of the Giant)', () => {
  const firstHaul = content.sectors.get(CORE)!.landmarks.find((l) => l.id === PALE_CLUE.landmark)!;
  const marker = content.sectors.get(CORE)!.landmarks.find((l) => l.id === 'landmark.core-marker')!;
  const coreAt = content.missions.get(TAIL_GIANT)!.stages.findIndex((st) => st.id === PALE_CLUE.stage);
  const binsText = plainText(PALE_CLUE.bins);
  const tagText = plainText(PALE_CLUE.tag);
  const clue = (news: readonly News[]): News[] => news.filter((n) => n.text === binsText || n.text === tagText);
  /** At the core stage in the Deep Core, the old marker read. */
  const atCore = (x: number, y: number, flags: readonly string[] = []): GameState => inPale(CORE, [], { [TAIL_GIANT]: progress(coreAt, ['read-marker']) }, ['scanned.landmark.core-marker', ...flags], x, y);
  /** Plant the tag beside the marker: one tick there completes the core stage. */
  function plant(s: GameState): { state: GameState; events: GameEvent[] } {
    const events: GameEvent[] = [];
    const state = steps(content, { ...s, ship: { ...s.ship, x: marker.x, y: marker.y, vx: 0, vy: 0 } }, HOLD, 1, events);
    return { state, events };
  }

  it('the hook is real: the bins are the core stage’s optional objective, the core stage has no routes, every save passes it once', () => {
    const def = content.missions.get(TAIL_GIANT)!;
    const core = def.stages[coreAt]!;
    expect(core.routes).toEqual([]);
    const cache = core.objectives.find((o) => o.id === PALE_CLUE.objective)!;
    expect(cache).toMatchObject({ kind: 'salvage', landmark: PALE_CLUE.landmark, optional: true });
    expect(core.objectives.filter((o) => !o.optional).map((o) => o.id)).toEqual(['read-marker', 'plant-tag']);
    // Voiced: both tellings are PIP lines with clips by their words.
    expect(pipLines(content).find((l) => l.id === 'pipnews.pale-clue-bins')!.text).toBe(PALE_CLUE.bins);
    expect(pipLines(content).find((l) => l.id === 'pipnews.pale-clue-tag')!.text).toBe(PALE_CLUE.tag);
  });

  it('the bins salvaged while the core stage is open: PIP tells it once, into the saved log; the tag later says nothing', () => {
    const s0 = atCore(firstHaul.x - 40, firstHaul.y);
    const news = new EventNews(content);
    news.read(s0, [], false);
    const r = applySalvage(s0);
    const told = clue(news.read(r.state, r.events, false));
    expect(told.map((n) => n.text)).toEqual([binsText]);
    expect(told[0]).toMatchObject({ category: 'discovery', toast: true, pip: true, short: PALE_CLUE.short, delayMs: PALE_CLUE.binsDelayMs });
    // Into the saved log, through a save and a load.
    const logged = appendMessages(r.state, newsDrafts(told));
    if (!logged.ok) throw new Error(logged.detail);
    const back = decodeSave(encodeSave(logged.value, 5, 1), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state.messageLog.at(-1)!.text).toBe(newsDrafts(told)[0]!.text);
    // The tag planted afterwards completes the stage and tells only its own news (Nim's call): no second telling,
    // whether the same reader hears it or a new one after a load.
    const planted = plant(back.value.state);
    expect(planted.events).toContainEqual({ type: 'MissionStageCompleted', mission: TAIL_GIANT, stage: 'core' });
    expect(clue(news.read(planted.state, planted.events, false))).toEqual([]);
    expect(clue(new EventNews(content).read(planted.state, planted.events, false))).toEqual([]);
  });

  it('the fallback: the core stage completing with the bins never salvaged tells it once; the bins salvaged later say nothing', () => {
    const s0 = atCore(marker.x, marker.y);
    const planted = plant(s0);
    expect(planted.state.missions.active[TAIL_GIANT]!.stage).toBe(coreAt + 1);
    expect(planted.state.missions.active[TAIL_GIANT]!.missed).toContain(PALE_CLUE.objective);
    const told = new EventNews(content).read(planted.state, planted.events, false);
    expect(clue(told).map((n) => n.text)).toEqual([tagText]);
    // After the stage's own news, last in the batch (like M3).
    expect(told.at(-1)!.text).toBe(tagText);
    expect(told.some((n) => n.text.startsWith('Incoming transmission: '))).toBe(true);
    expect(told.at(-1)).toMatchObject({ category: 'discovery', pip: true, delayMs: PALE_CLUE.tagDelayMs });
    // Later: the bins salvaged in the report stage, and after the mission is done, tell nothing.
    const later = applySalvage(planted.state);
    expect(clue(new EventNews(content).read(later.state, later.events, false))).toEqual([]);
    const done = { ...planted.state, missions: { ...planted.state.missions, active: {}, completed: [...planted.state.missions.completed, TAIL_GIANT] } };
    expect(clue(new EventNews(content).read(done, [{ type: 'Salvaged', landmark: firstHaul.id, credits: 0, cargo: {} }], false))).toEqual([]);
    // More ticks at the tag: nothing more.
    const more: GameEvent[] = [];
    const on = steps(content, planted.state, HOLD, 3 * SIM_HZ, more);
    expect(clue(new EventNews(content).read(on, more, false))).toEqual([]);
  });

  it('salvaged early (before the core stage), the bins tell it then, and the core stage stays silent', () => {
    const tail = inPale(CORE, [], { [TAIL_GIANT]: progress(coreAt - 1) }, [], firstHaul.x - 40, firstHaul.y);
    const r = applySalvage(tail);
    expect(clue(new EventNews(content).read(r.state, r.events, false)).map((n) => n.text)).toEqual([binsText]);
    const s = { ...r.state, flags: { ...r.state.flags, 'scanned.landmark.core-marker': true as const }, missions: { ...r.state.missions, active: { [TAIL_GIANT]: progress(coreAt, ['read-marker', 'cache']) } } };
    const planted = plant(s);
    expect(planted.events).toContainEqual({ type: 'MissionStageCompleted', mission: TAIL_GIANT, stage: 'core' });
    expect(clue(new EventNews(content).read(planted.state, planted.events, false))).toEqual([]);
  });

  /** The real Salvage command beside the First Haul, and the events it reports. */
  function applySalvage(s: GameState): { state: GameState; events: readonly GameEvent[] } {
    const at = { ...s, ship: { ...s.ship, x: firstHaul.x - 40, y: firstHaul.y, vx: 0, vy: 0 } };
    const r = applyCommand(content, at, cmd({ type: 'Salvage', landmark: firstHaul.id }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events).toContainEqual(expect.objectContaining({ type: 'Salvaged', landmark: firstHaul.id }));
    return { state: r.value.state, events: r.value.events };
  }
});

describe('the first made ship kept (From Rock to Ship)', () => {
  const text = plainText(FIRST_SHIP_KEPT.text);
  const fateAt = content.missions.get(ROCK)!.stages.findIndex((st) => st.id === FIRST_SHIP_KEPT.stage);
  const atFate = (flags: readonly string[]): GameState => inPale(APPROACH, [TAIL_GIANT, TONS], { [ROCK]: progress(fateAt) }, flags, -2000, 2000);

  it('keeping it: PIP keeps the Kestrel’s maintenance history, once, after the chapter’s own news', () => {
    const events: GameEvent[] = [];
    const s = steps(content, atFate(['did.fly-made']), HOLD, 1, events);
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: ROCK, stage: 'fate', route: 'keep' });
    expect(events).toContainEqual({ type: 'MissionCompleted', mission: ROCK });
    const told = new EventNews(content).read(s, events, false);
    expect(told.filter((n) => n.text === text)).toHaveLength(1);
    expect(told.at(-1)).toMatchObject({ text, category: 'discovery', pip: true, delayMs: FIRST_SHIP_KEPT.delayMs });
    expect(FIRST_SHIP_KEPT.delayMs).toBeGreaterThan(4600 + 3500);
    expect(text).toMatch(/Kestrel's maintenance history/);
    expect(pipLines(content).find((l) => l.id === 'pipnews.first-ship-kept')!.text).toBe(FIRST_SHIP_KEPT.text);
    // Afterwards nothing repeats it.
    const more: GameEvent[] = [];
    const on = steps(content, s, HOLD, SIM_HZ, more);
    expect(new EventNews(content).read(on, more, false).filter((n) => n.text === text)).toEqual([]);
  });

  it('selling it: no line (Ivo has his own)', () => {
    const events: GameEvent[] = [];
    const s = steps(content, atFate(['did.sell-made']), HOLD, 1, events);
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: ROCK, stage: 'fate', route: 'sell' });
    expect(new EventNews(content).read(s, events, false).filter((n) => n.text === text)).toEqual([]);
  });
});
