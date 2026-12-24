import { describe, expect, it } from 'vitest';
import { eligibleAmbience, NO_AMBIENCE, NO_LOCATION_SOUND, NO_RADIO, selectPortBoard, stepLocationSound, stepRadio } from '../../src/application/ambience.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { audioManifest, cueDuration } from '../../src/audio/manifest.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import type { GameState } from '../../src/domain/state.ts';
import { must, openWorld, rawContent } from './helpers.ts';

/**
 * Phase D, batch 1 (M7-WORLD-05, docs/design/living-world/places/): the rest of Anchor, Cinder and the Drift. The Shale
 * Belt, the Ember Ring and the Slag Fields get their own radio, sound and one inspectable landmark each; the Freeport
 * gets its port board, radio, sound and Sorrel's berth hails (tests/integration/station-hails.test.ts); the Glass Shoal
 * stays quiet (paced like the Armada) and the Ninth keeps Held-Chord's hail as its only voice. The pilots' own entries
 * and pools are untouched.
 */
const content = bundledContent();
const entries = [...content.ambience.entries.values()];
/** The campaign's epilogue (M8-CAMPAIGN T6b) adds lines at stations across the Reach, gated on the Heart's record (heart.provenance): not this batch's. */
const EPILOGUE = 'ambience.epilogue.';
const at = (location: string) => entries.filter((e) => e.location === location && !e.id.startsWith(EPILOGUE));
const BASE: GameState = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
const fresh = (): GameState => BASE;
const withDone = (s: GameState, ids: readonly string[]): GameState => ({ ...s, missions: { ...s.missions, active: Object.fromEntries(Object.entries(s.missions.active).filter(([id]) => !ids.includes(id))), completed: [...s.missions.completed, ...ids] } });
/** A mission under way (the campaign's chapter is the highest of the missions done or active). */
const withActive = (s: GameState, id: string): GameState => ({ ...s, missions: { ...s.missions, active: { ...s.missions.active, [id]: { stage: 0, counts: {}, done: [], missed: [], startedTick: 0 } } } });
const withFlags = (s: GameState, keys: readonly string[]): GameState => ({ ...s, flags: { ...s.flags, ...Object.fromEntries(keys.map((k) => [k, true])) } });
const CH1 = ['mission.ch1.broken-contract', 'mission.ch1.empty-rock', 'mission.ch1.hollow-17'];
const CH2 = [...CH1, 'mission.ch2.more-hands', 'mission.ch2.ember-run', 'mission.ch2.second-seat'];
const CH3 = [...CH2, 'mission.ch3.freeport-passage'];

const SHALE = 'sector.anchor.shale-belt';
const EMBER = 'sector.cinder.ember-ring';
const SLAG = 'sector.cinder.slag-fields';
const FREEPORT = 'station.drift.freeport';
const FREEPORT_SECTOR = 'sector.drift.freeport';
const SHOAL = 'sector.drift.glass-shoal';
const NINTH = 'station.drift.ninth';
/** Each new place: its id prefix and where its entries may live. */
const PLACES = [
  { prefix: 'ambience.shale-belt.', locations: [SHALE] },
  { prefix: 'ambience.ember-ring.', locations: [EMBER] },
  { prefix: 'ambience.slag-fields.', locations: [SLAG] },
  { prefix: 'ambience.freeport.', locations: [FREEPORT, FREEPORT_SECTOR] },
  { prefix: 'ambience.glass-shoal.', locations: [SHOAL] },
];
const NEW_SECTORS = [SHALE, EMBER, SLAG, FREEPORT_SECTOR, SHOAL];

const radioIds = (s: GameState, sector: string): string[] => eligibleAmbience(content, { ...s, sectorId: sector, dockedAt: null }, sector, 'radio', NO_AMBIENCE, s.tick).map((e) => e.id);

describe('phase D batch 1: the words', () => {
  it('every new entry lives at its own place, is public, and says nothing of Meridian or magic', () => {
    for (const place of PLACES) {
      const mine = entries.filter((e) => e.id.startsWith(place.prefix));
      expect(mine.length, place.prefix).toBeGreaterThan(0);
      for (const e of mine) {
        expect(place.locations, e.id).toContain(e.location);
        expect(e.spoiler, e.id).toBe('public');
        expect(e.lines.map((l) => l.text).join(' '), e.id).not.toMatch(/Meridian|magic|affinity/i);
      }
    }
    // Nothing new was written at these places under another place's prefix.
    for (const loc of [SHALE, FREEPORT, FREEPORT_SECTOR, SHOAL]) for (const e of at(loc)) expect(PLACES.some((p) => e.id.startsWith(p.prefix)), e.id).toBe(true);
  });

  it('counts per place: a talking harbour, three working sectors, and a quiet shoal', () => {
    const count = (location: string, kind: string, gated?: boolean): number =>
      at(location).filter((e) => e.kind === kind && (gated === undefined || (e.gate.flags.length + e.gate.missions.length + e.gate.notFlags.length + e.gate.notMissions.length > 0) === gated)).length;
    expect(count(SHALE, 'radio')).toBe(6);
    expect(count(SHALE, 'radio', false)).toBe(4);
    // The Ember Ring and the Slag Fields keep the Cinder pilot's one line each and add their own.
    expect(at(EMBER).filter((e) => e.id.startsWith('ambience.ember-ring.')).length).toBe(5);
    expect(count(EMBER, 'radio')).toBe(6);
    expect(at(SLAG).filter((e) => e.id.startsWith('ambience.slag-fields.')).length).toBe(4);
    expect(count(SLAG, 'radio')).toBe(5);
    // Plus the Other Sock's thanks once A Name on the Hull ends with the sisters together (M8-SIDE-EARLY-1).
    expect(count(FREEPORT, 'notice')).toBe(6 + 1);
    expect(count(FREEPORT, 'overheard')).toBe(11);
    expect(count(FREEPORT_SECTOR, 'radio')).toBe(5);
    expect(count(SHOAL, 'radio')).toBe(5);
    expect(count(SHOAL, 'radio', false)).toBe(3);
    // The Ninth keeps its quiet: no board, no talk; Held-Chord's hail stays the only line it speaks.
    expect(content.ambience.byLocation.has(NINTH)).toBe(false);
    expect(content.sectors.get(SHOAL)!.stations.find((s) => s.id === NINTH)!.sanctum!.hail).toBe('Your hull rings low, a little flat at the stern. Come in. Mind the step.');
    // The Freeport's mixed harbour: a Klykk, a Nimbri, a Red Wake crew off shift, and the harbour office.
    const roles = new Set(at(FREEPORT).flatMap((e) => e.lines.map((l) => l.role)));
    for (const r of ['Klykk pod clerk', 'Nimbri courier', 'Red Wake deckhand', 'harbour clerk', 'harbour office']) expect(roles.has(r), r).toBe(true);
  });

  it('leaves the three pilots exactly as they were', () => {
    // 15, and since M8-SIDE-EARLY-1 Last Shift's notice.
    // M8-ENDGAME B1: Homecoming's two notices (the party, the founders' board) and its nine party radio lines, gated on its flags.
    expect(at('station.anchor.dock-nine').length).toBe(15 + 1 + 2);
    expect(at('sector.anchor.dock-nine').length).toBe(5 + 9);
    expect(entries.filter((e) => e.id.startsWith('ambience.cinder.')).length).toBe(22);
    expect(entries.filter((e) => e.id.startsWith('ambience.armada.')).map((e) => e.location)).toEqual(Array(5).fill('sector.drift.broken-armada'));
    expect(content.ambience.radioQuiet.get('sector.drift.broken-armada')).toBe(3);
  });
});

describe('phase D batch 1: state variants wait for their moment', () => {
  it('the Shale Belt: the lane opens, the Kettle is emptied', () => {
    // A new game before Hollow-17's filing (openWorld opens the Cinder lane; take it away again).
    const s: GameState = { ...fresh(), flags: Object.fromEntries(Object.entries(fresh().flags).filter(([k]) => k !== 'unlock.cinder')) };
    expect(radioIds(s, SHALE)).not.toContain('ambience.shale-belt.radio.lane-open');
    expect(radioIds(s, SHALE)).not.toContain('ambience.shale-belt.radio.kettle-emptied');
    expect(radioIds(withFlags(s, ['unlock.cinder']), SHALE)).toContain('ambience.shale-belt.radio.lane-open');
    expect(radioIds(withFlags(s, ['salvaged.landmark.kettle']), SHALE)).toContain('ambience.shale-belt.radio.kettle-emptied');
  });

  it('the Ember Ring: Dory got home warm or cold, never both; the kiln line stops once the kiln is taken', () => {
    const s = withActive(withDone(fresh(), CH1), 'mission.ch2.ember-run');
    const warm = 'ambience.ember-ring.radio.dory-warm';
    const cold = 'ambience.ember-ring.radio.dory-cold';
    expect(radioIds(s, EMBER)).not.toContain(warm);
    expect(radioIds(s, EMBER)).not.toContain(cold);
    const rescued = radioIds(withFlags(s, ['dory.rescued', 'dory.resolved', 'dory.gone']), EMBER);
    expect(rescued).toContain(warm);
    expect(rescued).not.toContain(cold);
    const claimed = radioIds(withFlags(s, ['dory.claimed', 'dory.resolved', 'dory.gone']), EMBER);
    expect(claimed).toContain(cold);
    expect(claimed).not.toContain(warm);
    expect(radioIds(s, EMBER)).toContain('ambience.ember-ring.radio.kiln');
    expect(radioIds(withFlags(s, ['salvaged.landmark.old-kiln']), EMBER)).not.toContain('ambience.ember-ring.radio.kiln');
  });

  it('the Slag Fields: the Drift Lane talk waits for the lane', () => {
    const s = withActive(withDone(fresh(), CH1), 'mission.ch2.more-hands');
    expect(radioIds(s, SLAG)).not.toContain('ambience.slag-fields.radio.drift-lane');
    expect(radioIds(withFlags(s, ['unlock.drift']), SLAG)).toContain('ambience.slag-fields.radio.drift-lane');
  });

  it('the Freeport: papers or no papers, the mast, the prize, the filed lane', () => {
    const docked = withFlags({ ...withActive(withDone(fresh(), CH2), 'mission.ch3.freeport-passage'), sectorId: FREEPORT_SECTOR, dockedAt: FREEPORT }, ['unlock.drift', 'freeport.harbourmaster', 'freeport.broker']);
    const talk = (s: GameState): string[] => eligibleAmbience(content, s, FREEPORT, 'overheard', NO_AMBIENCE, s.tick).map((e) => e.id);
    const notices = (s: GameState): string[] => eligibleAmbience(content, s, FREEPORT, 'notice', NO_AMBIENCE, s.tick).map((e) => e.id);
    for (const id of ['ambience.freeport.new-column', 'ambience.freeport.stamp', 'ambience.freeport.mast']) expect(talk(docked)).not.toContain(id);
    expect(notices(docked)).not.toContain('ambience.freeport.notice.kepler-filed');
    expect(radioIds(docked, FREEPORT_SECTOR)).not.toContain('ambience.freeport.radio.prize');
    const unpapered = withFlags(docked, ['vess.deal']);
    expect(talk(unpapered)).toContain('ambience.freeport.new-column');
    expect(talk(unpapered)).not.toContain('ambience.freeport.stamp');
    const papered = withFlags(docked, ['freeport.registered']);
    expect(talk(papered)).toContain('ambience.freeport.stamp');
    expect(talk(papered)).not.toContain('ambience.freeport.new-column');
    const ch3 = withDone(papered, ['mission.ch3.freeport-passage', 'mission.ch3.no-captain']);
    expect(radioIds(ch3, FREEPORT_SECTOR)).toContain('ambience.freeport.radio.prize');
    const handshake = withFlags(ch3, ['credentials.offered', 'credentials.debrief']);
    expect(talk(handshake)).toContain('ambience.freeport.mast');
    const filed = withDone(withFlags(handshake, ['kepler.filed']), ['mission.ch3.broken-armada']);
    expect(talk(filed)).not.toContain('ambience.freeport.mast');
    expect(notices(filed)).toContain('ambience.freeport.notice.kepler-filed');
    // Over many visits the board shows only the Freeport's own words, two notices, never a gated line early.
    const gated = ['ambience.freeport.new-column', 'ambience.freeport.stamp', 'ambience.freeport.mast', 'ambience.freeport.notice.kepler-filed'];
    for (let seed = 1; seed <= 200; seed++) {
      const { board } = selectPortBoard(content, { ...docked, tick: seed * 1000 }, NO_AMBIENCE, new SeededRandom(seed), 'normal');
      expect(board!.station).toBe(FREEPORT);
      expect(board!.notices).toHaveLength(2);
      for (const id of [...board!.notices.map((n) => n.id), board!.overheard?.id ?? 'ambience.freeport.none']) {
        expect(id.startsWith('ambience.freeport.'), id).toBe(true);
        expect(gated).not.toContain(id);
      }
    }
  });

  it('the Glass Shoal: the Jackal goes by tow or by capture, one line for each', () => {
    const s = withDone(fresh(), CH3);
    const towed = 'ambience.glass-shoal.radio.dazzle-towed';
    const taken = 'ambience.glass-shoal.radio.quiet-again';
    expect(radioIds(s, SHOAL)).not.toContain(towed);
    expect(radioIds(s, SHOAL)).not.toContain(taken);
    const tow = radioIds(withFlags(s, ['jackal.towed', 'recovered.landmark.dazzle', 'jackal.done']), SHOAL);
    expect(tow).toContain(towed);
    expect(tow).not.toContain(taken);
    const board = radioIds(withFlags(s, ['jackal.boarded', 'jackal.done']), SHOAL);
    expect(board).toContain(taken);
    expect(board).not.toContain(towed);
  });
});

describe('phase D batch 1: radio in flight', { timeout: 120_000 }, () => {
  /** An hour of radio in one sector: the ids shown. */
  function hour(sector: string, seed: number, s: GameState = fresh()): string[] {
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

  it('each sector hears only its own lines', () => {
    const late = withFlags(withDone(fresh(), CH3), ['unlock.cinder', 'unlock.drift']);
    for (const sector of NEW_SECTORS) {
      const own = new Set(at(sector).map((e) => e.id));
      const shown = hour(sector, 11, late);
      expect(shown.length, sector).toBeGreaterThan(0);
      for (const id of shown) expect(own.has(id), `${sector}: ${id}`).toBe(true);
    }
  });

  it('the Glass Shoal is paced like the Armada and talks far less than the Freeport', () => {
    expect(content.ambience.radioQuiet.get(SHOAL)).toBe(3);
    for (const sector of [SHALE, EMBER, SLAG, FREEPORT_SECTOR]) expect(content.ambience.radioQuiet.has(sector), sector).toBe(false);
    const late = withDone(fresh(), CH3);
    let shoal = 0;
    let port = 0;
    for (const seed of [1, 2, 3]) {
      shoal += hour(SHOAL, seed, late).length;
      port += hour(FREEPORT_SECTOR, seed, late).length;
    }
    expect(shoal / 3).toBeLessThanOrEqual(14);
    expect(shoal).toBeLessThan(port);
  });
});

describe('phase D batch 1: the place sounds', { timeout: 120_000 }, () => {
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
    // The quiet place is the quietest and the sparsest; the harbour is the busiest of the batch.
    const shoal = content.ambience.sounds.get(SHOAL)!;
    for (const pool of content.ambience.sounds.values()) expect(shoal.level, pool.sector).toBeLessThanOrEqual(pool.level);
    expect(shoal.gapSeconds[0]).toBeGreaterThanOrEqual(25);
    expect(content.ambience.sounds.get(FREEPORT_SECTOR)!.level).toBeLessThanOrEqual(content.ambience.sounds.get('sector.anchor.dock-nine')!.level);
  });

  it('plays one cue at a time with real gaps, only from its own pool', () => {
    for (const sector of NEW_SECTORS) {
      const pool = content.ambience.sounds.get(sector)!;
      const rng = new SeededRandom(5);
      let m = NO_LOCATION_SOUND;
      const times: number[] = [];
      for (let tick = 0; tick < 600 * SIM_HZ; tick++) {
        const r = stepLocationSound(m, content, { ...fresh(), sectorId: sector, tick }, rng, false);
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

describe('phase D batch 1: inspectable landmarks', () => {
  const NEW = [
    { sector: SHALE, id: 'landmark.shale.tally-buoy', name: 'Lane tally buoy', must: [/Cinder Lane/, /five/, /three/] },
    { sector: EMBER, id: 'landmark.ember.mirror-crucible', name: 'Mirror crucible', must: [/mirror/, /before anyone built the Foundry/, /crane/] },
    { sector: SLAG, id: 'landmark.slag.heap-marker', name: 'Heap marker', must: [/painted 7/, /Union/, /Klykk/] },
  ];

  it('each sits where no rock ever stood: the seeded field is the same with or without it', () => {
    for (const l of NEW) {
      const raw = rawContent() as unknown as { sectors: { sectors: { id: string; landmarks: { id: string }[] }[] } };
      const s = raw.sectors.sectors.find((x) => x.id === l.sector)!;
      s.landmarks = s.landmarks.filter((x) => x.id !== l.id);
      const without = loadContent(raw as unknown as RawContent);
      expect(generateSectorRocks(content, l.sector), l.id).toEqual(generateSectorRocks(without, l.sector));
    }
  });

  it('carries no salvage, stands clear of the other landmarks, gates and hazards, and reads on the target card', () => {
    for (const l of NEW) {
      const sector = content.sectors.get(l.sector)!;
      const lm = sector.landmarks.find((x) => x.id === l.id)!;
      expect(lm.name).toBe(l.name);
      expect(lm.salvage, l.id).toBeNull();
      expect(lm.recover, l.id).toBeNull();
      for (const re of l.must) expect(lm.description, l.id).toMatch(re);
      expect(lm.description).not.toMatch(/Meridian/);
      for (const o of sector.landmarks.filter((x) => x.id !== l.id)) expect(Math.hypot(o.x - lm.x, o.y - lm.y), `${l.id} to ${o.id}`).toBeGreaterThan(900);
      for (const g of sector.gates) expect(Math.hypot(g.x - lm.x, g.y - lm.y), `${l.id} to ${g.id}`).toBeGreaterThan(900);
      for (const h of sector.hazards) expect(Math.hypot(h.x - lm.x, h.y - lm.y) - h.radius, `${l.id} to ${h.id}`).toBeGreaterThan(900);
      const s0 = { ...fresh(), sectorId: l.sector };
      const s1 = { ...s0, ship: { ...s0.ship, x: lm.x, y: lm.y + 300 }, flags: { ...s0.flags, [`seen.${l.id}`]: true as const } };
      const view = selectTarget(content, must(content, s1, { type: 'SelectTarget', target: l.id }))!;
      expect(view.name).toBe(l.name);
      expect(view.detail).toBe(lm.description);
    }
  });
});
