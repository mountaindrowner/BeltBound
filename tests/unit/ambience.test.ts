import { describe, expect, it } from 'vitest';
import { ambienceBlocker, ambienceGateOpen, captionMs, enterVisit, NO_AMBIENCE, NO_LOCATION_SOUND, NO_RADIO, parseChatter, pickAmbience, RADIO_FIRST_SECONDS, RADIO_GAP_SECONDS, RADIO_RETRY_SECONDS, RECENT_SIZE, rememberHeard, selectPortBoard, stepLocationSound, stepRadio, type AmbienceMemory, type ChatterLevel, type RadioMemory } from '../../src/application/ambience.ts';
import { audioManifest, cueDuration } from '../../src/audio/manifest.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import type { GameState } from '../../src/domain/state.ts';
import { rawContent } from '../integration/helpers.ts';

/**
 * Ambient life (M7-WORLD-02, docs/design/living-world/AMBIENCE_FORMAT.md): the content rules, the pure picker, the port
 * board, the radio schedule and the place sound. Every pick is seeded, so each test is deterministic.
 */
const content = bundledContent();
const DOCK = 'station.anchor.dock-nine';
const SECTOR = 'sector.anchor.dock-nine';

const base = createNewGame(content);
const at = (tick: number, extra: Partial<GameState> = {}): GameState => ({ ...base, sectorId: SECTOR, tick, ...extra });
const docked = (tick: number, extra: Partial<GameState> = {}): GameState => at(tick, { dockedAt: DOCK, ...extra });
const withDone = (s: GameState, ids: readonly string[]): GameState => ({ ...s, missions: { ...s.missions, completed: [...s.missions.completed, ...ids] } });

type RawEntry = Record<string, unknown>;
const raw = rawContent();
const file = raw.ambience as { entries: RawEntry[]; sounds: RawEntry[] };
/** Load the content with one entry added (or the sounds replaced); returns the loader's error, or '' when it loads. */
function loadWith(entry: RawEntry | null, sounds?: RawEntry[]): string {
  try {
    loadContent({ ...raw, ambience: { ...file, entries: entry === null ? file.entries : [...file.entries, entry], sounds: sounds ?? file.sounds } });
    return '';
  } catch (e) {
    return String(e);
  }
}
const overheard = (patch: RawEntry = {}): RawEntry => ({ id: 'ambience.test.one', kind: 'overheard', location: DOCK, lines: [{ role: 'dock worker', text: 'Late again.' }], ...patch });
/**
 * A sector with no ambient life at all. Every built sector is getting its own (M7-WORLD-05 gave the Shale Belt radio and
 * a sound pool), so the tests for "nothing plays where nothing is written" build one: the content with the Shale Belt's
 * entries and pool taken out. Same rules, same picker.
 */
const SILENT = 'sector.anchor.shale-belt';
const silentFile = { ...file, entries: file.entries.filter((e) => e['location'] !== SILENT), sounds: file.sounds.filter((p) => p['sector'] !== SILENT) };
const silentContent = loadContent({ ...raw, ambience: silentFile });

describe('ambience content', () => {
  it('loads the Dock Nine pilot: overheard talk, notices, radio and a sound pool, all at real places', () => {
    const kinds = { overheard: 0, notice: 0, radio: 0 };
    for (const e of content.ambience.entries.values()) kinds[e.kind]++;
    expect(kinds.overheard).toBeGreaterThanOrEqual(6);
    expect(kinds.notice).toBeGreaterThanOrEqual(4);
    expect(kinds.radio).toBeGreaterThanOrEqual(3);
    // Dock Nine (M7-WORLD-02), the Broken Armada's radio (M7-WORLD-04, tests/integration/armada-life.test.ts) and Cinder (M7-WORLD-03).
    expect([...content.ambience.byLocation.keys()]).toEqual(expect.arrayContaining([SECTOR, 'sector.drift.broken-armada', DOCK]));
    expect(content.ambience.sounds.get(SECTOR)!.cues.length).toBeGreaterThan(0);
    // Dock Nine is mostly ordinary life: most of it is public and ungated. (The Armada's radio is gated on purpose: an
    // expedition has to be there to talk.)
    // Side jobs' lines (M8-SIDE-EARLY-1's notice, M8-ENDGAME B1's Homecoming party) are gated on their own flags by
    // design and only play while that job runs: the share is of the port's everyday life.
    const all = [...content.ambience.entries.values()].filter((e) => e.location === SECTOR || e.location === DOCK);
    const sideJob = (e: (typeof all)[number]): boolean => [...e.gate.flags, ...e.gate.notFlags].some((f) => f.startsWith('side.'));
    expect(all.filter(sideJob).length).toBeLessThanOrEqual(12);
    const dockNine = all.filter((e) => !sideJob(e));
    const open = dockNine.filter((e) => e.gate.missions.length === 0 && e.gate.flags.length === 0);
    expect(open.length / dockNine.length).toBeGreaterThan(0.6);
    // Dock Nine keeps the default radio pace.
    expect(content.ambience.radioQuiet.has(SECTOR)).toBe(false);
    expect(loadWith(null)).toBe('');
  });

  it('refuses entries that break the rules, naming the entry', () => {
    const cases: [RawEntry, RegExp][] = [
      [overheard({ id: 'ambience.dock-nine.late-shift' }), /duplicate id/],
      [overheard({ lines: [{ role: 'dock worker', text: `Late again ${String.fromCharCode(0x2014)} as usual.` }] }), /dashes/],
      [overheard({ lines: [{ role: 'dock worker', text: 'Press [[UNDOCK]].' }] }), /REFERENCE/],
      [overheard({ lines: [{ role: 'Mara Venn', text: 'Late again.' }] }), /named speaker/],
      [overheard({ lines: [1, 2, 3, 4, 5].map(() => ({ role: 'dock worker', text: 'Again.' })) }), /lines/],
      [overheard({ lines: [{ role: 'dock worker', text: 'x'.repeat(121) }] }), /at most 120/],
      [overheard({ location: SECTOR }), /needs a station/],
      [overheard({ kind: 'radio' }), /needs a sector/],
      [overheard({ kind: 'notice' }), /needs its title/],
      [overheard({ kind: 'radio', location: SECTOR }), /source label/],
      [overheard({ gate: { missions: ['mission.ch9.nowhere'] } }), /unknown mission\.ch9\.nowhere/],
      [overheard({ gate: { flags: ['made.up-flag'] } }), /made\.up-flag is not a flag/],
      [overheard({ gate: { flags: ['seen.landmark.nowhere'] } }), /unknown landmark/],
      [overheard({ gate: { minChapter: 4, maxChapter: 2 } }), /maxChapter is before minChapter/],
      [overheard({ spoiler: 'rumour' }), /must name the gate that reveals it/],
      [overheard({ spoiler: 'rumour', reveal: { chapter: 3 } }), /its gate does not hold its reveal/],
      [overheard({ spoiler: 'public', reveal: { chapter: 3 } }), /public entry names no reveal/],
    ];
    for (const [entry, expected] of cases) expect(loadWith(entry), JSON.stringify(entry)).toMatch(expected);
    // A spoiler tier with its reveal held by its own gate loads; so do flags the game sets per landmark.
    expect(loadWith(overheard({ spoiler: 'rumour', reveal: { chapter: 3 }, gate: { minChapter: 3 } }))).toBe('');
    expect(loadWith(overheard({ gate: { flags: ['seen.landmark.patience', 'unlock.cinder'], missions: ['mission.ch1.hollow-17'] } }))).toBe('');
    expect(loadWith(null, [{ sector: 'sector.nowhere', cues: ['ambient.latch'], gapSeconds: [10, 20], level: 0.5 }])).toMatch(/unknown sector\.nowhere/);
    expect(loadWith(null, [{ sector: SECTOR, cues: ['ambient.latch'], gapSeconds: [30, 20], level: 0.5 }])).toMatch(/gapSeconds/);
    // A radio pace (M7-WORLD-04) names a real sector with radio lines, once, and a share in range.
    const paced = (radioPace: RawEntry[]): string => {
      try {
        loadContent({ ...raw, ambience: { ...silentFile, radioPace } });
        return '';
      } catch (e) {
        return String(e);
      }
    };
    expect(paced([{ sector: 'sector.nowhere', quietShare: 2 }])).toMatch(/unknown sector\.nowhere/);
    expect(paced([{ sector: SILENT, quietShare: 2 }])).toMatch(/no radio lines to pace/);
    expect(paced([{ sector: SECTOR, quietShare: 2 }, { sector: SECTOR, quietShare: 3 }])).toMatch(/paced twice/);
    expect(paced([{ sector: SECTOR, quietShare: 0 }])).toMatch(/quietShare/);
    expect(paced([{ sector: SECTOR, quietShare: 2 }])).toBe('');
  });
});

describe('the picker', () => {
  const late = content.ambience.entries.get('ambience.dock-nine.late-shift')!;
  const filing = content.ambience.entries.get('ambience.dock-nine.filing-went-through')!;
  const drones = content.ambience.entries.get('ambience.dock-nine.drone-sales')!;

  it('opens a gate only on its missions, flags and chapters', () => {
    const s = docked(100);
    expect(ambienceGateOpen(content, s, late)).toBe(true);
    expect(ambienceGateOpen(content, s, filing)).toBe(false);
    expect(ambienceGateOpen(content, withDone(s, ['mission.ch1.hollow-17']), filing)).toBe(true);
    // The filing chatter is old news by chapter 3 (maxChapter 2).
    expect(ambienceGateOpen(content, withDone(s, ['mission.ch1.hollow-17', 'mission.ch3.freeport-passage']), filing)).toBe(false);
    expect(ambienceGateOpen(content, withDone(s, ['mission.ch2.more-hands']), drones)).toBe(true);
    const notice = content.ambience.entries.get('ambience.dock-nine.notice.cinder-lane')!;
    expect(ambienceGateOpen(content, s, notice)).toBe(false);
    expect(ambienceGateOpen(content, { ...s, flags: { ...s.flags, 'unlock.cinder': true } }, notice)).toBe(true);
  });

  it('never picks a spoiler-tier entry before its reveal, whatever its weight', () => {
    const tiered = { ...late, id: 'ambience.test.rumour', spoiler: 'rumour' as const, reveal: { chapter: 3 }, weight: 10 };
    expect(ambienceGateOpen(content, docked(0), tiered)).toBe(false);
    expect(ambienceGateOpen(content, docked(0), { ...tiered, reveal: null })).toBe(false);
  });

  it('keeps a line out within its cooldown, within the visit and while it is recent', () => {
    let m = enterVisit(NO_AMBIENCE, 'v1');
    m = rememberHeard(m, late.id, 1000);
    expect(ambienceBlocker(content, docked(1001), late, m, 1001)).toBe('visit');
    m = enterVisit(m, 'v2');
    expect(ambienceBlocker(content, docked(1001), late, m, 1001)).toBe('cooldown');
    const after = 1000 + late.cooldownSeconds * SIM_HZ;
    expect(ambienceBlocker(content, docked(after), late, m, after)).toBe('recent');
    // Lines from elsewhere do not push it out; newer talk at the same place does (at most half the pool, at most RECENT_SIZE).
    // The pool is the talk whose gates are open now: a line still waiting for its chapter is not counted (M8-CAMPAIGN T6b).
    for (let i = 0; i < RECENT_SIZE; i++) m = rememberHeard(m, `ambience.dock-nine.radio.test-${i}`, after);
    expect(ambienceBlocker(content, docked(after), late, m, after)).toBe('recent');
    const talk = (content.ambience.byLocation.get(DOCK) ?? []).filter((e) => e.kind === 'overheard' && e.id !== late.id && ambienceGateOpen(content, docked(after), e));
    expect((content.ambience.byLocation.get(DOCK) ?? []).some((e) => e.kind === 'overheard' && !ambienceGateOpen(content, docked(after), e))).toBe(true);
    const ring = Math.min(RECENT_SIZE, Math.floor((talk.length + 1) / 2));
    for (const e of talk.slice(0, ring - 1)) m = rememberHeard(m, e.id, after);
    expect(ambienceBlocker(content, docked(after), late, m, after)).toBe('recent');
    m = rememberHeard(m, talk[ring - 1]!.id, after);
    expect(ambienceBlocker(content, docked(after), late, m, after)).toBe(null);
  });

  it('does not repeat a line within its cooldown over many picks, and quiet is a real outcome', () => {
    const rng = new SeededRandom(7);
    let m: AmbienceMemory = NO_AMBIENCE;
    const last = new Map<string, number>();
    let quiet = 0;
    for (let i = 0; i < 400; i++) {
      const tick = i * 20 * SIM_HZ;
      m = enterVisit(m, `v${i}`);
      const p = pickAmbience(content, docked(tick), DOCK, 'overheard', m, tick, rng, 4);
      m = p.memory;
      if (p.entry === null) {
        quiet++;
        continue;
      }
      const before = last.get(p.entry.id);
      if (before !== undefined) expect(tick - before).toBeGreaterThanOrEqual(p.entry.cooldownSeconds * SIM_HZ);
      last.set(p.entry.id, tick);
    }
    expect(quiet).toBeGreaterThan(0);
    expect(last.size).toBeGreaterThanOrEqual(5);
  });

  it('is deterministic: the same state, memory and seed give the same picks', () => {
    const run = (): (string | null)[] => {
      const rng = new SeededRandom(42);
      let m: AmbienceMemory = NO_AMBIENCE;
      const out: (string | null)[] = [];
      for (let i = 0; i < 30; i++) {
        const p = pickAmbience(content, docked(i * 9000), DOCK, 'overheard', enterVisit(m, `v${i}`), i * 9000, rng, 2);
        m = p.memory;
        out.push(p.entry?.id ?? null);
      }
      return out;
    };
    expect(run()).toEqual(run());
  });

  it('reads chatter settings safely', () => {
    expect(parseChatter(null)).toBe('normal');
    expect(parseChatter('off')).toBe('off');
    expect(parseChatter('fewer')).toBe('fewer');
    expect(parseChatter('loud')).toBe('normal');
  });
});

describe('the port board', () => {
  it('shows at most two notices and one overheard exchange, the same for the same seed', () => {
    const s = docked(5000);
    const a = selectPortBoard(content, s, NO_AMBIENCE, new SeededRandom(3), 'normal');
    const b = selectPortBoard(content, s, NO_AMBIENCE, new SeededRandom(3), 'normal');
    expect(a).toEqual(b);
    expect(a.board!.notices.length).toBe(2);
    expect(new Set(a.board!.notices.map((n) => n.id)).size).toBe(2);
    expect(a.board!.overheard).not.toBeNull();
    expect(a.board!.overheard!.lines.length).toBeGreaterThanOrEqual(1);
    for (const n of a.board!.notices) expect(content.ambience.entries.get(n.id)!.kind).toBe('notice');
  });

  it('has no overheard talk with chatter off, but keeps the notices (nothing required is hidden)', () => {
    const off = selectPortBoard(content, docked(5000), NO_AMBIENCE, new SeededRandom(3), 'off').board!;
    expect(off.overheard).toBeNull();
    expect(off.notices.length).toBe(2);
  });

  it('keeps notices on the board visit after visit (a posted notice skips the recent ring)', () => {
    let m: AmbienceMemory = NO_AMBIENCE;
    const rng = new SeededRandom(11);
    for (let visit = 0; visit < 12; visit++) {
      const r = selectPortBoard(content, docked(visit * 40 * SIM_HZ), m, rng, 'normal');
      m = r.memory;
      expect(r.board!.notices.length, `visit ${visit}`).toBe(2);
    }
  });

  it('is quieter on "Fewer" and offers nothing away from a station with ambience', () => {
    let talk = { normal: 0, fewer: 0 };
    for (const level of ['normal', 'fewer'] as const) {
      const rng = new SeededRandom(5);
      for (let i = 0; i < 200; i++) if (selectPortBoard(content, docked(i * 1000), NO_AMBIENCE, rng, level).board!.overheard !== null) talk = { ...talk, [level]: talk[level] + 1 };
    }
    expect(talk.normal).toBe(200);
    expect(talk.fewer).toBeLessThan(150);
    expect(talk.fewer).toBeGreaterThan(50);
    expect(selectPortBoard(content, at(10), NO_AMBIENCE, new SeededRandom(1), 'normal').board).toBeNull();
    // A station with no ambience of its own: Crown Watch with its entries (M7-WORLD-06) taken out of the content.
    const bare = loadContent({ ...raw, ambience: { ...file, entries: file.entries.filter((e) => e['location'] !== 'station.kepler.crown-watch') } });
    expect(selectPortBoard(bare, docked(10, { dockedAt: 'station.kepler.crown-watch' }), NO_AMBIENCE, new SeededRandom(1), 'normal').board).toBeNull();
  });
});

describe('radio captions', () => {
  /** Runs the radio for `seconds` of game time, one step a sim tick; returns when each caption showed (seconds). */
  function listen(seconds: number, chatter: ChatterLevel, quiet: (t: number) => boolean = () => false, start: RadioMemory = NO_RADIO, sector = SECTOR): { shown: { t: number; id: string }[]; memory: RadioMemory; hides: number } {
    const rng = new SeededRandom(99);
    let m = start;
    let hides = 0;
    const shown: { t: number; id: string }[] = [];
    for (let tick = 0; tick < seconds * SIM_HZ; tick++) {
      const r = stepRadio(m, content, at(tick, { sectorId: sector }), rng, { quiet: quiet(tick / SIM_HZ), chatter });
      m = r.memory;
      if (r.hide) hides++;
      if (r.show !== null) shown.push({ t: tick / SIM_HZ, id: r.show.id });
    }
    return { shown, memory: m, hides };
  }

  it('waits after arriving, then spaces captions 45-120 s apart with some opportunities quiet', () => {
    const { shown } = listen(3600, 'normal');
    expect(shown.length).toBeGreaterThan(5);
    expect(shown[0]!.t).toBeGreaterThanOrEqual(RADIO_FIRST_SECONDS[0]);
    for (let i = 1; i < shown.length; i++) expect(shown[i]!.t - shown[i - 1]!.t).toBeGreaterThanOrEqual(RADIO_GAP_SECONDS.normal[0]);
    // Quiet picks: fewer captions than opportunities (an hour at most 120 s apart is at least 29).
    expect(shown.length).toBeLessThan(3600 / RADIO_GAP_SECONDS.normal[0]);
    // No line comes back within its cooldown.
    const last = new Map<string, number>();
    for (const s of shown) {
      const e = content.ambience.entries.get(s.id)!;
      if (last.has(s.id)) expect(s.t - last.get(s.id)!).toBeGreaterThanOrEqual(e.cooldownSeconds);
      last.set(s.id, s.t);
    }
  });

  it('says nothing with chatter off, and less on "Fewer"', () => {
    expect(listen(3600, 'off').shown).toEqual([]);
    expect(listen(3600, 'fewer').shown.length).toBeLessThan(listen(3600, 'normal').shown.length);
  });

  it('never starts while something else has the player, and tries again soon after', () => {
    const busyUntil = 400;
    const { shown } = listen(900, 'normal', (t) => t < busyUntil);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown[0]!.t).toBeGreaterThanOrEqual(busyUntil);
    // The waiting opportunity comes back within the retry; it may then be a quiet pick, and the next comes a gap later.
    expect(shown[0]!.t).toBeLessThanOrEqual(busyUntil + RADIO_RETRY_SECONDS + 4 * RADIO_GAP_SECONDS.normal[1]);
    const rng = new SeededRandom(1);
    const waiting = stepRadio({ ...NO_RADIO, sector: SECTOR, nextTick: 100, seenTick: 99 }, content, at(100), rng, { quiet: true, chatter: 'normal' });
    expect(waiting.show).toBeNull();
    expect(waiting.memory.nextTick).toBe(100 + RADIO_RETRY_SECONDS * SIM_HZ);
  });

  it('takes a caption down when the player gets busy, and cancels it on a sector change', () => {
    const first = listen(200, 'normal');
    const showing = first.shown.at(-1)!;
    const live = stepRadio({ ...first.memory, showing: { id: showing.id, until: first.memory.seenTick + 1000 } }, content, at(first.memory.seenTick + 1), new SeededRandom(1), { quiet: true, chatter: 'normal' });
    expect(live.hide).toBe(true);
    expect(live.memory.showing).toBeNull();
    const moved = stepRadio({ ...first.memory, showing: { id: showing.id, until: first.memory.seenTick + 1000 } }, silentContent, at(first.memory.seenTick + 1, { sectorId: SILENT }), new SeededRandom(1), { quiet: false, chatter: 'normal' });
    expect(moved.hide).toBe(true);
    expect(moved.memory.sector).toBe(SILENT);
    // A sector with no radio lines: nothing is scheduled there.
    expect(moved.memory.nextTick).toBeNull();
    expect(moved.show).toBeNull();
  });

  it('gives each caption time to read', () => {
    expect(captionMs([{ role: 'tug', text: 'Copy.' }])).toBe(5000);
    expect(captionMs([{ role: 'tug', text: 'word '.repeat(40).trim() }])).toBe(9000);
  });
});

describe('the place sound', () => {
  it('plays one cue from the sector pool at a time, inside its gaps, and none while quiet or elsewhere', () => {
    const pool = content.ambience.sounds.get(SECTOR)!;
    const rng = new SeededRandom(8);
    let m = NO_LOCATION_SOUND;
    const times: number[] = [];
    for (let tick = 0; tick < 600 * SIM_HZ; tick++) {
      const r = stepLocationSound(m, content, at(tick), rng, false);
      m = r.memory;
      if (r.cue !== null) {
        expect(pool.cues).toContain(r.cue.id);
        expect(r.cue.level).toBe(pool.level);
        times.push(tick / SIM_HZ);
      }
    }
    expect(times.length).toBeGreaterThan(600 / pool.gapSeconds[1] - 2);
    for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(pool.gapSeconds[0]);
    let q = NO_LOCATION_SOUND;
    for (let tick = 0; tick < 600 * SIM_HZ; tick++) {
      const r = stepLocationSound(q, content, at(tick), rng, true);
      q = r.memory;
      expect(r.cue).toBeNull();
    }
    let elsewhere = NO_LOCATION_SOUND;
    for (let tick = 0; tick < 300 * SIM_HZ; tick++) {
      const r = stepLocationSound(elsewhere, silentContent, at(tick, { sectorId: SILENT }), rng, false);
      elsewhere = r.memory;
      expect(r.cue).toBeNull();
    }
  });

  it('names only short synthesized cues in the Ambience volume group', () => {
    const cues = new Map(audioManifest().cues.map((c) => [c.id, c]));
    for (const pool of content.ambience.sounds.values()) {
      for (const id of pool.cues) {
        const cue = cues.get(id);
        expect(cue, id).toBeDefined();
        expect(cue!.group, id).toBe('ambience');
        expect(cueDuration(cue!), id).toBeLessThanOrEqual(2);
      }
    }
  });
});
