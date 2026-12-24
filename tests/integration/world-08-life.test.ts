import { describe, expect, it } from 'vitest';
import { eligibleAmbience, NO_AMBIENCE, NO_LOCATION_SOUND, NO_RADIO, selectPortBoard, stepLocationSound, stepRadio } from '../../src/application/ambience.ts';
import { EventNews, NACRE_CLUE, newsDrafts } from '../../src/application/event-news.ts';
import { pipLines } from '../../src/application/pip-voice.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { audioManifest, cueDuration } from '../../src/audio/manifest.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { appendMessages, clipMessage } from '../../src/domain/message-log.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { must, openWorld, rawContent } from './helpers.ts';

/**
 * Phase D, Nacre and chapter 6 (M7-WORLD-08, docs/design/living-world/places/): Farwatch Lab gets Quill's berth hails
 * (tests/integration/station-hails.test.ts), its port board and radio; the Nursery stays quiet round the Glassmother; the
 * Silent Vault is near silent, like the Armada and the Glass Shoal. Each sector gets its own sound pool, and Farwatch an
 * inspectable landmark where no rock ever stood. Clue M6 rides three required stages of chapter 6, once a save, kept in
 * the message log; the chapter's own runs are asserted in tests/integration/chapter6.test.ts.
 */
const content = bundledContent();
const entries = [...content.ambience.entries.values()];
/** The campaign's epilogue (M8-CAMPAIGN T6b) adds lines at stations across the Reach, gated on the Heart's record (heart.provenance): not this phase's. */
const EPILOGUE = 'ambience.epilogue.';
const at = (location: string) => entries.filter((e) => e.location === location && !e.id.startsWith(EPILOGUE));
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const BASE: GameState = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
const withDone = (s: GameState, ids: readonly string[]): GameState => ({ ...s, missions: { ...s.missions, active: Object.fromEntries(Object.entries(s.missions.active).filter(([id]) => !ids.includes(id))), completed: [...s.missions.completed, ...ids] } });
/** A mission under way, and pinned (a save only pins an active mission). */
const withActive = (s: GameState, id: string, stage = 0): GameState => ({ ...s, missions: { ...s.missions, pinned: id, active: { ...s.missions.active, [id]: { stage, counts: {}, done: [], missed: [], startedTick: 0 } } } });
const withFlags = (s: GameState, keys: readonly string[]): GameState => ({ ...s, flags: { ...s.flags, ...Object.fromEntries(keys.map((k) => [k, true])) } });

/** Every mission of chapters 1 to 5, as content lists them. */
const CH5 = [...content.missions.values()].filter((m) => m.chapter <= 5).map((m) => m.id);
const DISTRESS = 'mission.ch6.farwatch-distress';
const GLASS = 'mission.ch6.glassmother';
const VAULT = 'mission.ch6.silent-vault';
const MOON = 'mission.ch6.false-moon';

const LAB = 'station.nacre.farwatch-lab';
const FARWATCH = 'sector.nacre.farwatch';
const NURSERY = 'sector.nacre.nursery';
const VAULT_SECTOR = 'sector.nacre.silent-vault';
const PLACES = [
  { prefix: 'ambience.farwatch.', locations: [LAB, FARWATCH] },
  { prefix: 'ambience.nursery.', locations: [NURSERY] },
  { prefix: 'ambience.silent-vault.', locations: [VAULT_SECTOR] },
];
const NEW_SECTORS = [FARWATCH, NURSERY, VAULT_SECTOR];

/** Chapter 6 under way: everything before it done, the given mission active. */
const ch6 = (active: string, stage = 0): GameState => withActive(withDone(BASE, CH5), active, stage);
const radioIds = (s: GameState, sector: string): string[] => eligibleAmbience(content, { ...s, sectorId: sector, dockedAt: null }, sector, 'radio', NO_AMBIENCE, s.tick).map((e) => e.id);
const docked = (s: GameState): GameState => ({ ...s, sectorId: FARWATCH, dockedAt: LAB });
const talk = (s: GameState): string[] => eligibleAmbience(content, docked(s), LAB, 'overheard', NO_AMBIENCE, s.tick).map((e) => e.id);
const notices = (s: GameState): string[] => eligibleAmbience(content, docked(s), LAB, 'notice', NO_AMBIENCE, s.tick).map((e) => e.id);

describe('phase D, Nacre: the words', () => {
  it('every new entry lives at its own place, is public, and names nothing the chapter has not shown', () => {
    for (const place of PLACES) {
      const mine = entries.filter((e) => e.id.startsWith(place.prefix));
      expect(mine.length, place.prefix).toBeGreaterThan(0);
      for (const e of mine) {
        expect(place.locations, e.id).toContain(e.location);
        expect(e.spoiler, e.id).toBe('public');
        expect(e.lines.map((l) => l.text).join(' '), e.id).not.toMatch(/Meridian|magic|affinity|Earth|ancest|seed|prophe|human|candidate/i);
      }
    }
    for (const loc of [LAB, ...NEW_SECTORS]) for (const e of at(loc)) expect(PLACES.some((p) => e.id.startsWith(p.prefix)), e.id).toBe(true);
  });

  it('counts per place: a lab that talks, a quiet nursery, a near-silent vault', () => {
    const count = (location: string, kind: string, gated?: boolean): number =>
      at(location).filter((e) => e.kind === kind && (gated === undefined || (e.gate.flags.length + e.gate.missions.length + e.gate.notFlags.length + e.gate.notMissions.length > 0) === gated)).length;
    expect(count(LAB, 'notice')).toBe(7);
    expect(count(LAB, 'notice', false)).toBe(4);
    expect(count(LAB, 'overheard')).toBe(9);
    expect(count(LAB, 'overheard', false)).toBe(5);
    expect(count(FARWATCH, 'radio')).toBe(5);
    expect(count(FARWATCH, 'radio', false)).toBe(4);
    expect(count(NURSERY, 'radio')).toBe(6);
    expect(count(NURSERY, 'radio', false)).toBe(4);
    expect(count(VAULT_SECTOR, 'radio')).toBe(3);
    expect(count(VAULT_SECTOR, 'radio', false)).toBe(2);
    // No board and no talk where there is no station.
    for (const sector of [NURSERY, VAULT_SECTOR]) for (const e of at(sector)) expect(e.kind, e.id).toBe('radio');
    // Farwatch's mixed crew: a Glubbi, a Pelagi, and the Lab's own staff.
    const roles = new Set(at(LAB).flatMap((e) => e.lines.map((l) => l.role)));
    for (const r of ['Glubbi archivist', 'Pelagi liaison', 'hydrophone tech', 'catalogue office']) expect(roles.has(r), r).toBe(true);
  });

  it('the new entries were appended as one block after the last one before them, nothing reordered', () => {
    const ids = entries.map((e) => e.id);
    const mine = ids.filter((id) => PLACES.some((p) => id.startsWith(p.prefix)));
    const first = ids.indexOf(mine[0]!);
    expect(ids.slice(first, first + mine.length)).toEqual(mine);
    // Appended at the end, after the other phase D batches merged before it (M7-WORLD-05 to -07): Nacre's block closed the
    // list until the campaign appended its places after it, and only those follow: chapter 7's Red Meridian block
    // (M8-CAMPAIGN-CH7, 41), then chapter 8's (M8-CAMPAIGN T6b, 33: Terminus, the epilogue across the Reach, and the five
    // Charter Ring and Den lines that wait on chapter 8's flags), then the early side quests' two notices (M8-SIDE-EARLY-1),
    // then the late side jobs' block (M8-ENDGAME B1, 17: the ghost watch's radio, Vess's tow, the Homecoming party), then
    // the Charter Ring's elective notice (M8-ENDGAME B2).
    const after = entries.slice(first + mine.length);
    expect(after.length).toBe(41 + 33 + 2 + 17 + 1);
    expect(after.slice(0, 41).every((e) => /^(sector|station)\.red-meridian\./.test(e.location))).toBe(true);
    for (const e of after.slice(41, 41 + 33)) expect(e.id).toMatch(/^ambience\.(gatewatch|broken-gate|archive|epilogue|charter-ring|den)\./);
    expect(after.slice(41 + 33, 41 + 33 + 2).map((e) => e.id)).toEqual(['ambience.dock-nine.notice.last-shift', 'ambience.freeport.notice.other-sock']);
    for (const e of after.slice(41 + 33 + 2, 41 + 33 + 2 + 17)) expect(e.id).toMatch(/^ambience\.(broken-gate|gatewatch|charter-ring|forge-graveyard|dock-nine)\./);
    expect(after.slice(41 + 33 + 2 + 17).map((e) => e.id)).toEqual(['ambience.charter-ring.notice.elective-board']);
    expect(first + mine.length + after.length).toBe(ids.length);
    expect(ids.indexOf('ambience.glass-shoal.radio.quiet-again')).toBeLessThan(first);
  });
});

describe('phase D, Nacre: state variants wait for their moment', () => {
  it('Farwatch: the ringing, then the hunt or the calm (never both), the probe, the vault, the false moon', () => {
    const before = withDone(BASE, CH5);
    for (const id of ['ambience.farwatch.ringing', 'ambience.farwatch.calmed', 'ambience.farwatch.hunted', 'ambience.farwatch.two-charts']) expect(talk(before)).not.toContain(id);
    expect(radioIds(before, FARWATCH)).not.toContain('ambience.farwatch.radio.probe-home');
    const ringing = ch6(GLASS);
    expect(talk(ringing)).toContain('ambience.farwatch.ringing');
    expect(radioIds(withDone(ringing, [DISTRESS]), FARWATCH)).toContain('ambience.farwatch.radio.probe-home');
    const calmed = withFlags(ringing, ['glass.calmed', 'glass.over']);
    expect(talk(calmed)).toContain('ambience.farwatch.calmed');
    expect(talk(calmed)).not.toContain('ambience.farwatch.hunted');
    expect(talk(calmed)).not.toContain('ambience.farwatch.ringing');
    const hunted = withFlags(ringing, ['glass.hunted', 'glass.over']);
    expect(talk(hunted)).toContain('ambience.farwatch.hunted');
    expect(talk(hunted)).not.toContain('ambience.farwatch.calmed');
    expect(notices(hunted)).not.toContain('ambience.farwatch.notice.clearance');
    const vaulted = withDone(hunted, [GLASS, VAULT]);
    expect(talk(vaulted)).toContain('ambience.farwatch.two-charts');
    expect(notices(vaulted)).toContain('ambience.farwatch.notice.clearance');
    expect(notices(vaulted)).not.toContain('ambience.farwatch.notice.false-moon');
    expect(notices(withDone(vaulted, [MOON]))).toContain('ambience.farwatch.notice.false-moon');
    // The lost cache is asked for until it is found.
    expect(notices(before)).toContain('ambience.farwatch.notice.cache');
    expect(notices(withFlags(before, ['salvaged.landmark.lab-cache']))).not.toContain('ambience.farwatch.notice.cache');
  });

  it('the Nursery rings until she is quiet, then says the same on both routes', () => {
    const ringing = ch6(GLASS);
    expect(radioIds(ringing, NURSERY)).toContain('ambience.nursery.radio.ringing');
    expect(radioIds(ringing, NURSERY)).not.toContain('ambience.nursery.radio.quiet');
    for (const route of ['glass.calmed', 'glass.hunted']) {
      const after = radioIds(withFlags(ringing, [route, 'glass.over']), NURSERY);
      expect(after, route).toContain('ambience.nursery.radio.quiet');
      expect(after, route).not.toContain('ambience.nursery.radio.ringing');
    }
    // Before chapter 6 nothing rings at all.
    expect(radioIds(withDone(BASE, CH5), NURSERY)).not.toContain('ambience.nursery.radio.ringing');
  });

  it('the Silent Vault: one line once it is open', () => {
    const s = ch6(VAULT);
    expect(radioIds(s, VAULT_SECTOR)).not.toContain('ambience.silent-vault.radio.after');
    expect(radioIds(withFlags(s, ['opened.vault.nacre.silent']), VAULT_SECTOR)).toContain('ambience.silent-vault.radio.after');
  });

  it('the port board shows only the Lab\'s own words, two notices, never a gated line early', () => {
    const s = withDone(BASE, CH5);
    const gated = entries.filter((e) => e.id.startsWith('ambience.farwatch.') && e.gate.missions.length + e.gate.flags.length > 0).map((e) => e.id);
    expect(gated.length).toBeGreaterThan(0);
    for (let seed = 1; seed <= 200; seed++) {
      const { board } = selectPortBoard(content, { ...docked(s), tick: seed * 1000 }, NO_AMBIENCE, new SeededRandom(seed), 'normal');
      expect(board!.station).toBe(LAB);
      expect(board!.notices).toHaveLength(2);
      for (const id of [...board!.notices.map((n) => n.id), board!.overheard?.id ?? 'ambience.farwatch.none']) {
        expect(id.startsWith('ambience.farwatch.'), id).toBe(true);
        expect(gated).not.toContain(id);
      }
    }
  });
});

describe('phase D, Nacre: radio in flight', { timeout: 120_000 }, () => {
  function hour(sector: string, seed: number, s: GameState): string[] {
    const rng = new SeededRandom(seed);
    let m = NO_RADIO;
    const shown: string[] = [];
    for (let tick = 0; tick < 3600 * SIM_HZ; tick++) {
      const r = stepRadio(m, content, { ...s, sectorId: sector, tick }, rng, { quiet: false, chatter: 'normal' });
      m = r.memory;
      if (r.show !== null) shown.push(r.show.id);
    }
    return shown;
  }

  it('each sector hears only its own lines; the vault is the quietest, the nursery quieter than Farwatch', () => {
    expect(content.ambience.radioQuiet.get(NURSERY)).toBe(2);
    expect(content.ambience.radioQuiet.get(VAULT_SECTOR)).toBe(4);
    expect(content.ambience.radioQuiet.has(FARWATCH)).toBe(false);
    for (const q of content.ambience.radioQuiet.values()) expect(q).toBeLessThanOrEqual(4);
    const s = ch6(GLASS);
    const heard: Record<string, number> = {};
    for (const sector of NEW_SECTORS) {
      const own = new Set(at(sector).map((e) => e.id));
      let n = 0;
      for (const seed of [1, 2, 3]) {
        const shown = hour(sector, seed, s);
        for (const id of shown) expect(own.has(id), `${sector}: ${id}`).toBe(true);
        n += shown.length;
      }
      expect(n, sector).toBeGreaterThan(0);
      heard[sector] = n;
    }
    expect(heard[VAULT_SECTOR]!).toBeLessThan(heard[NURSERY]!);
    expect(heard[NURSERY]!).toBeLessThan(heard[FARWATCH]!);
  });
});

describe('phase D, Nacre: the place sounds', { timeout: 120_000 }, () => {
  const cues = new Map(audioManifest().cues.map((c) => [c.id, c]));

  it('every new sector has its own pool of short synthesized cues, sharing no cue with any other place', () => {
    const seen = new Map<string, string>();
    for (const pool of content.ambience.sounds.values()) {
      for (const id of pool.cues) {
        expect(seen.get(id), `${id} in ${pool.sector} and ${seen.get(id)}`).toBeUndefined();
        seen.set(id, pool.sector);
      }
    }
    for (const sector of NEW_SECTORS) {
      const pool = content.ambience.sounds.get(sector)!;
      expect(pool, sector).toBeDefined();
      expect(pool.cues.length).toBeGreaterThanOrEqual(3);
      for (const id of pool.cues) {
        expect(cues.get(id)?.group, id).toBe('ambience');
        expect(cueDuration(cues.get(id)!), id).toBeLessThanOrEqual(2);
      }
    }
    // The vault is as quiet as the quietest place, with the longest gaps of all; the nursery sits between it and the Lab.
    const vault = content.ambience.sounds.get(VAULT_SECTOR)!;
    for (const pool of content.ambience.sounds.values()) {
      expect(vault.level, pool.sector).toBeLessThanOrEqual(pool.level);
      expect(vault.gapSeconds[0], pool.sector).toBeGreaterThanOrEqual(pool.gapSeconds[0]);
    }
    expect(content.ambience.sounds.get(NURSERY)!.level).toBeLessThan(content.ambience.sounds.get(FARWATCH)!.level);
  });

  it('plays one cue at a time with real gaps, only from its own pool', () => {
    for (const sector of NEW_SECTORS) {
      const pool = content.ambience.sounds.get(sector)!;
      const rng = new SeededRandom(5);
      let m = NO_LOCATION_SOUND;
      const times: number[] = [];
      for (let tick = 0; tick < 900 * SIM_HZ; tick++) {
        const r = stepLocationSound(m, content, { ...BASE, sectorId: sector, tick }, rng, false);
        m = r.memory;
        if (r.cue !== null) {
          expect(pool.cues).toContain(r.cue.id);
          times.push(tick / SIM_HZ);
        }
      }
      expect(times.length, sector).toBeGreaterThan(2);
      for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!, sector).toBeGreaterThanOrEqual(pool.gapSeconds[0]);
    }
  });
});

describe('phase D, Nacre: the first reef chart', () => {
  const ID = 'landmark.farwatch.first-chart';

  it('sits where no rock ever stood: the seeded field is the same with or without it', () => {
    const raw = rawContent() as unknown as { sectors: { sectors: { id: string; landmarks: { id: string }[] }[] } };
    const s = raw.sectors.sectors.find((x) => x.id === FARWATCH)!;
    s.landmarks = s.landmarks.filter((x) => x.id !== ID);
    const without = loadContent(raw as unknown as RawContent);
    expect(generateSectorRocks(content, FARWATCH)).toEqual(generateSectorRocks(without, FARWATCH));
  });

  it('carries no salvage, stands clear of the station, landmarks, gates and hazards, and reads on the target card', () => {
    const sector = content.sectors.get(FARWATCH)!;
    const lm = sector.landmarks.find((x) => x.id === ID)!;
    expect(lm.name).toBe('First reef chart');
    expect(lm.salvage).toBeNull();
    expect(lm.recover).toBeNull();
    expect(lm.description).toMatch(/shardlings as rocks/);
    expect(lm.description).toMatch(/corrected chart is painted beside it/);
    // Farwatch's three listening buoys are still the only buoys (tests/integration/nacre.test.ts).
    expect(sector.landmarks.filter((x) => x.sprite === 'station.farwatch.buoy')).toHaveLength(3);
    for (const o of sector.landmarks.filter((x) => x.id !== ID)) expect(Math.hypot(o.x - lm.x, o.y - lm.y), `to ${o.id}`).toBeGreaterThan(900);
    for (const st of sector.stations) expect(Math.hypot(st.x - lm.x, st.y - lm.y), `to ${st.id}`).toBeGreaterThan(900);
    for (const g of sector.gates) expect(Math.hypot(g.x - lm.x, g.y - lm.y), `to ${g.id}`).toBeGreaterThan(900);
    for (const h of sector.hazards) expect(Math.hypot(h.x - lm.x, h.y - lm.y) - h.radius, `to ${h.id}`).toBeGreaterThan(900);
    const s0 = { ...BASE, sectorId: FARWATCH };
    const s1 = { ...s0, ship: { ...s0.ship, x: lm.x, y: lm.y + 300 }, flags: { ...s0.flags, [`seen.${ID}`]: true as const } };
    const view = selectTarget(content, must(content, s1, { type: 'SelectTarget', target: ID }))!;
    expect(view.name).toBe('First reef chart');
    expect(view.detail).toBe(lm.description);
  });
});

describe('clue M6 in Nacre (M7-WORLD-08)', () => {
  const told = (s: GameState, events: readonly GameEvent[]) => new EventNews(content).read(s, events, false);
  const quillText = plainText(`${NACRE_CLUE.quill.speaker}: “${NACRE_CLUE.quill.text}”`);
  const clueTexts = new Set([plainText(NACRE_CLUE.glass.text), plainText(NACRE_CLUE.heart.text), quillText]);
  const stage = (mission: string, id: string): number => content.missions.get(mission)!.stages.findIndex((x) => x.id === id);

  it('rides required stages only: the Glassmother on both routes, the Heart, the clearance; no optional scene and not 6.4', () => {
    const glass = content.missions.get(GLASS)!;
    const vault = content.missions.get(VAULT)!;
    expect(glass.stages.find((x) => x.id === NACRE_CLUE.glass.stage)!.routes.map((r) => r.id).sort()).toEqual(['calm', 'hunt']);
    for (const [m, id] of [[glass, NACRE_CLUE.glass.stage], [vault, NACRE_CLUE.heart.stage], [vault, NACRE_CLUE.quill.stage]] as const) {
      const st = m.stages.find((x) => x.id === id)!;
      expect(st, id).toBeDefined();
      expect(m.primary, m.id).toBe(true);
      // The stage's own objectives are not optional: it completes once on every path through the mission.
      expect(st.objectives.some((o) => !o.optional), id).toBe(true);
    }
    expect(content.missions.get(MOON)!.primary).toBe(false);
  });

  it('the Heart: reached once, told once, voiced, kept in the saved log', () => {
    // 6.3 at the Heart stage, the vault open, the ship arriving at the Heart.
    const s0 = withFlags({ ...ch6(VAULT, stage(VAULT, 'heart')), sectorId: VAULT_SECTOR }, ['opened.vault.nacre.silent', 'vault.briefed']);
    const s1 = { ...s0, ship: { ...s0.ship, x: 1800, y: -200, vx: 0, vy: 0 } };
    const out = stepWorld(content, s1, HOLD);
    expect(out.events).toContainEqual({ type: 'MissionStageCompleted', mission: VAULT, stage: 'heart' });
    const news = told(out.state, out.events);
    const heart = news.filter((n) => n.text === plainText(NACRE_CLUE.heart.text));
    expect(heart).toHaveLength(1);
    expect(heart[0]).toMatchObject({ pip: true, category: 'discovery', toast: true, short: NACRE_CLUE.heart.short, delayMs: NACRE_CLUE.heart.delayMs });
    expect(news.filter((n) => clueTexts.has(n.text))).toHaveLength(1);
    // Voiced with PIP's other news lines.
    const pip = pipLines(content);
    expect(pip.find((l) => l.id === 'pipnews.nacre-heart')!.text).toBe(NACRE_CLUE.heart.text);
    expect(pip.find((l) => l.id === 'pipnews.nacre-glass')!.text).toBe(NACRE_CLUE.glass.text);
    // Kept in the log whole (under the log's 600 characters), through a save and a load.
    for (const t of clueTexts) expect(clipMessage(t)).toBe(t);
    const logged = appendMessages(out.state, newsDrafts(heart));
    if (!logged.ok) throw new Error(logged.detail);
    const back = decodeSave(encodeSave(logged.value, 5, 1), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state.messageLog.at(-1)!.text).toBe(plainText(NACRE_CLUE.heart.text));
    // Once a save: the stage is done, so flying on at the Heart says nothing more.
    let s = out.state;
    for (let i = 0; i < 30; i++) {
      const next = stepWorld(content, s, HOLD);
      expect(next.events.some((e) => e.type === 'MissionStageCompleted' && e.mission === VAULT && e.stage === 'heart')).toBe(false);
      expect(told(next.state, next.events).filter((n) => clueTexts.has(n.text))).toEqual([]);
      s = next.state;
    }
  });

  it('says nothing for any other stage, and only the one part for its own stage', () => {
    const s = ch6(VAULT);
    for (const [m, st] of [[DISTRESS, 'answer'], [DISTRESS, 'survey'], [DISTRESS, 'report'], [GLASS, 'accord'], [VAULT, 'listen'], [VAULT, 'consoles'], [MOON, 'read'], [MOON, 'wake'], [MOON, 'report']]) {
      expect(told(s, [{ type: 'MissionStageCompleted', mission: m!, stage: st! }]).filter((n) => clueTexts.has(n.text)), `${m} ${st}`).toEqual([]);
    }
    const glass = told(s, [{ type: 'MissionStageCompleted', mission: GLASS, stage: 'glassmother' }]).filter((n) => clueTexts.has(n.text));
    expect(glass.map((n) => [n.text, n.pip === true])).toEqual([[plainText(NACRE_CLUE.glass.text), true]]);
    const quill = told(s, [{ type: 'MissionStageCompleted', mission: VAULT, stage: 'clearance' }]).filter((n) => clueTexts.has(n.text));
    expect(quill.map((n) => [n.text, n.pip === true, n.category])).toEqual([[quillText, false, 'discovery']]);
  });

  it('the fallback: Quill\'s part carries the Glassmother evidence itself, for a save that never heard PIP\'s', () => {
    // A save loaded past 6.2 (or one where the toast was missed) still learns, at the clearance, what she did and that it is unexplained.
    for (const fact of [/she stopped/, /one note, at your core's pitch/, /revised/, /struck through, beside the new one/, /unknown/]) expect(NACRE_CLUE.quill.text).toMatch(fact);
    // Each part stands alone: none refers to an earlier toast or a later clue, and none refers to chapters 4 or 5.
    for (const t of [NACRE_CLUE.glass.text, NACRE_CLUE.heart.text, NACRE_CLUE.quill.text]) expect(t).not.toMatch(/\bM[1-9]\b|Parade|Choir|Pale|heist|Wrecker/i);
  });
});
