import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { eligibleAmbience, NO_AMBIENCE, NO_LOCATION_SOUND, NO_RADIO, radioQuietShare, RADIO_QUIET_SHARE, selectPortBoard, stepLocationSound, stepRadio } from '../../src/application/ambience.ts';
import { CROWN_CLUE, EventNews, newsDrafts, type News } from '../../src/application/event-news.ts';
import { pipLines } from '../../src/application/pip-voice.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import { appendMessages, MESSAGE_TEXT_MAX } from '../../src/domain/message-log.ts';
import { campaignChapter } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { must, openWorld } from './helpers.ts';

/**
 * Kepler's living world (M7-WORLD-06, phase D; docs/design/living-world/places/): Narrow Crossing and Crossing Customs,
 * Helix Gate (its berth board's drafted hails wired as text), Ore Crown and Crown Watch, each with its board, radio and
 * sound pool on the pilots' format; and clue M4 (CROWN_CLUE): the old survey camp's work log, told where the player
 * recovers it during 4.1, else from Banda's copy as the deed is registered, once a save. The clue on every route of the
 * real mission is played in tests/integration/chapter4.test.ts (`register` and the arbitration test).
 */
const content = bundledContent();
const CROSSING = 'sector.kepler.narrow-crossing';
const CUSTOMS = 'station.kepler.crossing-customs';
const GATE = 'sector.kepler.helix-gate';
const HELIX = 'station.kepler.helix-gate';
const CROWN = 'sector.kepler.ore-crown';
const WATCH = 'station.kepler.crown-watch';
const DISPUTE = 'mission.ch4.ore-crown-dispute';
const CH1_3 = ['mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17', 'mission.ch2.more-hands', 'mission.ch2.ember-run', 'mission.ch2.second-seat', 'mission.ch3.freeport-passage', 'mission.ch3.no-captain', 'mission.ch3.broken-armada'];
const PLACES = [
  { prefix: 'ambience.crossing.', station: CUSTOMS, sector: CROSSING },
  { prefix: 'ambience.helix-gate.', station: HELIX, sector: GATE },
  { prefix: 'ambience.crown.', station: WATCH, sector: CROWN },
] as const;
const entries = [...content.ambience.entries.values()];
const kepler = entries.filter((e) => PLACES.some((p) => e.id.startsWith(p.prefix)));

const base = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
/** Chapter 4: chapters 1-3 done, 4.1 under way (or the given missions done too), in a Kepler sector, with these flags. */
function inKepler(sector: string, flags: readonly string[] = [], done: readonly string[] = [], tick = 100): GameState {
  const active = done.includes(DISPUTE) ? {} : { [DISPUTE]: { stage: 0, counts: {}, done: [], missed: [], startedTick: 0 } };
  return { ...base, tick, sectorId: sector, flags: { ...base.flags, 'unlock.kepler': true, ...Object.fromEntries(flags.map((f) => [f, true as const])) }, missions: { active, completed: [...CH1_3, ...done], pinned: null } };
}
const docked = (station: string, sector: string, flags: readonly string[] = [], done: readonly string[] = []): GameState => ({ ...inKepler(sector, flags, done), dockedAt: station });
const eligible = (s: GameState, location: string, kind: 'overheard' | 'notice' | 'radio'): string[] => eligibleAmbience(content, s, location, kind, NO_AMBIENCE, s.tick).map((e) => e.id);

describe('Kepler ambience', () => {
  it('three places, one contiguous block, each with a board and radio of its own, all chapter 4, public and plain', () => {
    expect(campaignChapter(content, inKepler(CROWN))).toBe(4);
    const ids = entries.map((e) => e.id);
    const first = ids.findIndex((id) => id.startsWith('ambience.crossing.'));
    expect(ids.slice(first, first + kepler.length)).toEqual(kepler.map((e) => e.id));
    for (const p of PLACES) {
      const mine = kepler.filter((e) => e.id.startsWith(p.prefix));
      const count = (kind: string): number => mine.filter((e) => e.kind === kind).length;
      expect(count('overheard'), p.prefix).toBeGreaterThanOrEqual(5);
      expect(count('notice'), p.prefix).toBeGreaterThanOrEqual(4);
      expect(count('radio'), p.prefix).toBeGreaterThanOrEqual(4);
      for (const e of mine) expect(e.location, e.id).toBe(e.kind === 'radio' ? p.sector : p.station);
    }
    for (const e of kepler) {
      expect(e.gate.minChapter, e.id).toBe(4);
      expect(e.spoiler, e.id).toBe('public');
      const words = e.lines.map((l) => l.text).join(' ');
      // Nothing required, priced or directed on an ambient channel; no clue words (M4 is PIP's, said once).
      expect(words, e.id).not.toMatch(/\b(?:tap|press|scan|salvage|credits?|Cr|magic|affinity|humstone)\b/i);
      expect(words, e.id).not.toMatch(/[—–]/);
    }
  });

  it('Crown Watch: layered stamps and empty shelves during the dispute; outcome lines only once each outcome is real', () => {
    const notices = (s: GameState): string[] => eligible(s, WATCH, 'notice');
    const talk = (s: GameState): string[] => eligible(s, WATCH, 'overheard');
    const dispute = docked(WATCH, CROWN);
    expect(notices(dispute)).toEqual(expect.arrayContaining(['ambience.crown.notice.stamps', 'ambience.crown.notice.stores-empty', 'ambience.crown.notice.crew-list']));
    expect(notices(dispute)).not.toContain('ambience.crown.notice.stamps-settled');
    expect(talk(dispute)).toEqual(expect.arrayContaining(['ambience.crown.next-contract', 'ambience.crown.which-stamp', 'ambience.crown.empty-shelves']));
    for (const id of ['ambience.crown.old-beacons', 'ambience.crown.no-wait', 'ambience.crown.tenth', 'ambience.crown.kept-word']) expect(talk(dispute)).not.toContain(id);
    // The deed registered: the stamps settle, the work list waits for a hirer, the dispute talk stops.
    const deed = docked(WATCH, CROWN, ['deed.registered'], [DISPUTE]);
    expect(notices(deed)).toContain('ambience.crown.notice.stamps-settled');
    expect(notices(deed)).not.toContain('ambience.crown.notice.stamps');
    expect(talk(deed)).toContain('ambience.crown.old-beacons');
    expect(talk(deed)).not.toContain('ambience.crown.next-contract');
    // The supply line landed: full shelves.
    const supplied = docked(WATCH, CROWN, ['deed.registered', 'supply.contract', 'supply.delivered'], [DISPUTE]);
    expect(notices(supplied)).toContain('ambience.crown.notice.stores-full');
    expect(notices(supplied)).not.toContain('ambience.crown.notice.stores-empty');
    expect(talk(supplied)).toContain('ambience.crown.no-wait');
    // The Crownbreaker on the commons, then gone: Kade's toll, then his word kept (every route's own scene).
    const kade = docked(WATCH, CROWN, ['deed.registered', 'supply.delivered', 'kepler.kade'], [DISPUTE]);
    expect(talk(kade)).toContain('ambience.crown.tenth');
    expect(eligible({ ...kade, dockedAt: null }, CROWN, 'radio')).toContain('ambience.crown.radio.picket');
    const gone = docked(WATCH, CROWN, ['deed.registered', 'supply.delivered', 'kepler.kade', 'crown.secure', 'kade.crown-gone'], [DISPUTE]);
    expect(talk(gone)).toContain('ambience.crown.kept-word');
    expect(talk(gone)).not.toContain('ambience.crown.tenth');
    expect(eligible({ ...gone, dockedAt: null }, CROWN, 'radio')).not.toContain('ambience.crown.radio.picket');
  });

  it('Crossing Customs and Helix Gate: the hearing\'s amendment and the convoy only when they happened', () => {
    const customs = docked(CUSTOMS, CROSSING);
    expect(eligible(customs, CUSTOMS, 'notice')).not.toContain('ambience.crossing.notice.amendment');
    expect(eligible(customs, CUSTOMS, 'overheard')).not.toContain('ambience.crossing.signed');
    expect(eligible(customs, CUSTOMS, 'overheard')).not.toContain('ambience.crossing.convoy-stamp');
    const contract = docked(CUSTOMS, CROSSING, ['supply.contract'], [DISPUTE]);
    expect(eligible(contract, CUSTOMS, 'overheard')).toContain('ambience.crossing.convoy-stamp');
    expect(eligible({ ...contract, flags: { ...contract.flags, 'supply.delivered': true } }, CUSTOMS, 'overheard')).not.toContain('ambience.crossing.convoy-stamp');
    // Varga's file closes on the ceasefire route only (her own 'closed' node opens on the same flag).
    const varga = content.dialogues.get('dialogue.varga.checkpoint')!;
    expect(varga.entries).toContainEqual({ flag: 'crown.by-ceasefire', node: 'closed' });
    const heard = docked(CUSTOMS, CROSSING, ['crown.secure', 'crown.by-ceasefire'], [DISPUTE]);
    expect(eligible(heard, CUSTOMS, 'notice')).toContain('ambience.crossing.notice.amendment');
    expect(eligible(heard, CUSTOMS, 'overheard')).toContain('ambience.crossing.signed');
    const fought = docked(CUSTOMS, CROSSING, ['crown.secure', 'crown.by-fight'], [DISPUTE]);
    expect(eligible(fought, CUSTOMS, 'notice')).not.toContain('ambience.crossing.notice.amendment');
    expect(eligible({ ...fought, dockedAt: null }, CROSSING, 'radio')).toContain('ambience.crossing.radio.pickets-gone');
    const helix = docked(HELIX, GATE);
    expect(eligible(helix, HELIX, 'overheard')).toContain('ambience.helix-gate.ring-log');
    expect(eligible(helix, HELIX, 'overheard')).not.toContain('ambience.helix-gate.leviathan');
    expect(eligible({ ...helix, flags: { ...helix.flags, 'crown.secure': true } }, HELIX, 'overheard')).toContain('ambience.helix-gate.leviathan');
  });

  it('each board shows only its own station\'s lines, two notices a visit, over many visits and states', () => {
    const states = [[], ['deed.registered', 'supply.contract'], ['deed.registered', 'supply.delivered', 'kepler.kade'], ['deed.registered', 'supply.delivered', 'crown.secure', 'crown.by-ceasefire']] as const;
    for (const p of PLACES) {
      for (const [i, flags] of states.entries()) {
        const s0 = docked(p.station, p.sector, flags, i === 0 ? [] : [DISPUTE]);
        for (let seed = 1; seed <= 40; seed++) {
          const { board } = selectPortBoard(content, { ...s0, tick: seed * 1000 }, NO_AMBIENCE, new SeededRandom(seed), 'normal');
          expect(board!.station).toBe(p.station);
          expect(board!.notices.length).toBe(2);
          for (const id of [...board!.notices.map((n) => n.id), ...(board!.overheard ? [board!.overheard.id] : [])]) expect(id.startsWith(p.prefix), id).toBe(true);
        }
      }
    }
  });
});

describe('Kepler radio and sound', () => {
  function listen(sector: string, seconds: number, flags: readonly string[] = [], seed = 11): string[] {
    const rng = new SeededRandom(seed);
    let m = NO_RADIO;
    const shown: string[] = [];
    for (let tick = 0; tick < seconds * SIM_HZ; tick++) {
      const r = stepRadio(m, content, inKepler(sector, flags, [], tick), rng, { quiet: false, chatter: 'normal' });
      m = r.memory;
      if (r.show !== null) shown.push(r.show.id);
    }
    return shown;
  }

  it('each sector plays only its own lines; the Crossing is paced quieter, Helix Gate and Ore Crown keep the default', () => {
    expect(radioQuietShare(content, CROSSING)).toBe(2);
    expect(radioQuietShare(content, GATE)).toBe(RADIO_QUIET_SHARE);
    expect(radioQuietShare(content, CROWN)).toBe(RADIO_QUIET_SHARE);
    const heard = Object.fromEntries(PLACES.map((p) => [p.sector, listen(p.sector, 3600)]));
    for (const p of PLACES) {
      expect(heard[p.sector]!.length, p.sector).toBeGreaterThan(3);
      for (const id of heard[p.sector]!) expect(id.startsWith(`${p.prefix}radio.`), id).toBe(true);
    }
    // The Crossing is the quietest of the three over the same four seeds.
    const total = (sector: string): number => [1, 2, 3, 4].reduce((n, seed) => n + listen(sector, 1800, [], seed).length, 0);
    expect(total(CROSSING)).toBeLessThan(total(GATE));
    // Off: nothing.
    const rng = new SeededRandom(1);
    let m = NO_RADIO;
    for (let tick = 0; tick < 600 * SIM_HZ; tick++) {
      const r = stepRadio(m, content, inKepler(GATE, [], [], tick), rng, { quiet: false, chatter: 'off' });
      m = r.memory;
      expect(r.show).toBeNull();
    }
  });

  it('three sound pools of new synthesized cues: Helix Gate the busiest, Ore Crown the sparest, none shared with the pilots', () => {
    const pilots = ['sector.anchor.dock-nine', 'sector.drift.broken-armada', 'sector.cinder.foundry-exchange'].flatMap((s) => content.ambience.sounds.get(s)?.cues ?? []);
    const pools = PLACES.map((p) => content.ambience.sounds.get(p.sector)!);
    const cues = pools.flatMap((p) => p.cues);
    expect(new Set(cues).size).toBe(cues.length);
    for (const c of cues) expect(pilots, c).not.toContain(c);
    const [crossing, gate, crown] = pools as [typeof pools[0], typeof pools[0], typeof pools[0]];
    expect(gate.gapSeconds[1]).toBeLessThan(crossing.gapSeconds[1]);
    expect(crown.gapSeconds[0]).toBeGreaterThan(gate.gapSeconds[0]);
    expect(crown.cues.length).toBeLessThan(gate.cues.length);
    const played = (sector: string): number[] => {
      const rng = new SeededRandom(5);
      let m = NO_LOCATION_SOUND;
      const times: number[] = [];
      for (let tick = 0; tick < 600 * SIM_HZ; tick++) {
        const r = stepLocationSound(m, content, inKepler(sector, [], [], tick), rng, false);
        m = r.memory;
        if (r.cue !== null) times.push(tick / SIM_HZ);
      }
      return times;
    };
    const [c, g, o] = [played(CROSSING), played(GATE), played(CROWN)];
    expect(g.length).toBeGreaterThan(c.length);
    expect(c.length).toBeGreaterThan(o.length - 1);
    expect(o.length).toBeGreaterThan(3);
    for (let i = 1; i < o.length; i++) expect(o[i]! - o[i - 1]!).toBeGreaterThanOrEqual(crown.gapSeconds[0]);
  });
});

describe('Helix Gate berth board (drafted hails, wired as text)', () => {
  it('every berth hails once a visit with its own code: door for slots, clamp for bays, the Leviathan at the slips', () => {
    const st = content.sectors.get(GATE)!.stations.find((x) => x.id === HELIX)!;
    expect(st.berths).toHaveLength(12);
    const s = inKepler(GATE);
    const news = new EventNews(content);
    for (const b of st.berths) {
      const hail = b.hail!;
      expect(hail.text.startsWith(`Berth board: ${b.name}. Docking is free. `), b.id).toBe(true);
      expect(hail.short.startsWith('Board: '), b.id).toBe(true);
      expect(hail.short.length).toBeLessThanOrEqual(34);
      const turn = { hangar: 'Everything past the door has a price.', bay: 'Everything past the clamp has a price.' }[b.kind as 'hangar' | 'bay'] ?? (b.name === 'Slip A' ? 'Welding resumes when you leave.' : 'The capital beside you is not.');
      expect(hail.text).toBe(`Berth board: ${b.name}. Docking is free. ${turn}`);
      news.read(s, [{ type: 'SectorChanged', from: GATE, to: GATE } as GameEvent], false);
      const started: GameEvent = { type: 'DockingStarted', station: st.id, berth: b.id, mode: 'auto' };
      expect(news.read(s, [started], false).map((n) => [n.text, n.short])).toEqual([[hail.text, hail.short]]);
      expect(news.read(s, [started], false)).toEqual([]);
    }
  });
});

describe('clue M4 (three plans for one ring)', () => {
  const salvaged: GameEvent = { type: 'Salvaged', landmark: CROWN_CLUE.landmark, credits: 120, cargo: { 'resource.coolant': 12 } };
  const registered: GameEvent[] = [{ type: 'MissionStageCompleted', mission: DISPUTE, stage: 'register' }, { type: 'MissionCompleted', mission: DISPUTE }];
  const clueOf = (told: readonly News[]): News[] => told.filter((n) => n.short === CROWN_CLUE.short);

  it('at the camp during 4.1: PIP, voiced, after the batch\'s own news, into the saved log', () => {
    const s = inKepler(CROWN, [`salvaged.${CROWN_CLUE.landmark}`, 'crown.routes']);
    const told = new EventNews(content).read(s, [salvaged], false);
    expect(clueOf(told)).toEqual([{ text: plainText(CROWN_CLUE.camp), category: 'discovery', toast: true, ms: 8000, short: CROWN_CLUE.short, icon: 'scan', delayMs: CROWN_CLUE.campDelayMs, pip: true }]);
    expect(told.at(-1)!.short).toBe(CROWN_CLUE.short);
    expect(told[0]!.text).toMatch(/^Salvaged 120 Cr/);
    // The saved log keeps it whole.
    const logged = appendMessages(s, newsDrafts(told));
    expect(logged.ok && logged.value.messageLog.at(-1)!.text).toBe(plainText(CROWN_CLUE.camp));
    // Registration afterwards says nothing more: the camp was recovered during 4.1.
    const after = { ...s, missions: { ...s.missions, active: {}, completed: [...s.missions.completed, DISPUTE] }, flags: { ...s.flags, 'deed.registered': true as const } };
    expect(clueOf(new EventNews(content).read(after, registered, false))).toEqual([]);
  });

  it('the fallback: registration tells it from Banda\'s copy when the camp was never recovered, on any route', () => {
    const after: GameState = { ...inKepler(CROWN, ['deed.registered', 'crown.deed-won'], [DISPUTE]) };
    const told = new EventNews(content).read(after, [...registered, { type: 'TransmissionQueued', dialogue: 'dialogue.pip.second-claim' }], false);
    expect(clueOf(told).map((n) => [n.text, n.delayMs])).toEqual([[plainText(CROWN_CLUE.file), CROWN_CLUE.fileDelayMs]]);
    expect(told.at(-1)!.short).toBe(CROWN_CLUE.short);
    // After the mission's own news and PIP's call is announced.
    expect(told.some((n) => n.text.startsWith('Mission complete: Ore Crown Dispute.'))).toBe(true);
    expect(told.some((n) => n.text === 'Incoming transmission: PIP. Tap COMMS.')).toBe(true);
    // Recovering the camp after 4.1 is over tells nothing (it was told at registration).
    expect(clueOf(new EventNews(content).read({ ...after, flags: { ...after.flags, [`salvaged.${CROWN_CLUE.landmark}`]: true } }, [salvaged], false))).toEqual([]);
  });

  it('once a save, across a save and load; nothing for other landmarks, stages or missions', () => {
    // Camp, saved, loaded, registered: still once.
    const s = inKepler(CROWN, [`salvaged.${CROWN_CLUE.landmark}`]);
    const loaded = decodeSave(encodeSave(s, 1000, 0, content), content);
    expect(loaded.ok).toBe(true);
    const back = loaded.ok ? loaded.value.state : s;
    expect(back.flags[`salvaged.${CROWN_CLUE.landmark}`]).toBe(true);
    const done = { ...back, missions: { ...back.missions, active: {}, completed: [...back.missions.completed, DISPUTE] } };
    expect(clueOf(new EventNews(content).read(done, registered, false))).toEqual([]);
    const plain = inKepler(CROWN);
    expect(clueOf(new EventNews(content).read(plain, [{ type: 'Salvaged', landmark: 'landmark.second-thought', credits: 300, cargo: {} }], false))).toEqual([]);
    for (const stage of ['claims', 'deed']) expect(clueOf(new EventNews(content).read(plain, [{ type: 'MissionStageCompleted', mission: DISPUTE, stage }], false))).toEqual([]);
    expect(clueOf(new EventNews(content).read(plain, [{ type: 'MissionStageCompleted', mission: 'mission.ch4.supply-line', stage: 'register' }], false))).toEqual([]);
    // Before 4.1 (no Kepler mission under way), the camp says nothing.
    const early: GameState = { ...plain, missions: { active: {}, completed: CH1_3.slice(0, -1), pinned: null } };
    expect(clueOf(new EventNews(content).read(early, [salvaged], false))).toEqual([]);
  });

  it('fits the log, is voiced from the offline clips, and rides on real data: the camp, its salvage, the register stage', () => {
    for (const text of [CROWN_CLUE.camp, CROWN_CLUE.file]) {
      expect(plainText(text).length).toBeLessThanOrEqual(MESSAGE_TEXT_MAX);
      expect(text).not.toMatch(/[—–]|\[\[/);
      // The three plans, and the one faction that takes notice (sparingly).
      for (const w of ['public works', 'licensed network', 'salvage', 'Gate of Record', 'Meridian', 'timestamps']) expect(text).toContain(w);
      expect(text).not.toMatch(/\b(?:human|Earth|ancest|seed|magic|affinity|chosen|prophe|manuscript)/i);
    }
    const lines = pipLines(content);
    for (const [id, text] of [['pipnews.crown-clue', CROWN_CLUE.camp], ['pipnews.crown-clue-file', CROWN_CLUE.file]] as const) {
      expect(lines.find((l) => l.id === id)!.text).toBe(text);
      expect(existsSync(new URL(`../../audio/voice/clean/${id}.mp3`, import.meta.url))).toBe(true);
    }
    const camp = content.sectors.get(CROWN)!.landmarks.find((l) => l.id === CROWN_CLUE.landmark)!;
    expect(camp.salvage).not.toBeNull();
    const mission = content.missions.get(DISPUTE)!;
    expect(mission.stages.map((st) => st.id)).toEqual(['claims', 'deed', 'register']);
    expect(mission.stages[1]!.objectives.find((o) => o.id === 'walk-camp')).toMatchObject({ kind: 'salvage', landmark: CROWN_CLUE.landmark, route: 'arbiter' });
  });
});
