import { describe, expect, it } from 'vitest';
import { NO_LOCATION_SOUND, NO_RADIO, radioQuietShare, RADIO_QUIET_SHARE, stepLocationSound, stepRadio, type ChatterLevel } from '../../src/application/ambience.ts';
import { ARMADA_CLUE, EventNews } from '../../src/application/event-news.ts';
import { selectSectorMap } from '../../src/application/navigation.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { SCANNER_RANGE } from '../../src/domain/world-step.ts';
import { must, openWorld, rawContent } from './helpers.ts';

/**
 * The Broken Armada's living-world pilot (M7-WORLD-04, docs/design/living-world/pilots/broken-armada.md): silence first
 * (a sparse hull-conducted sound pool and a radio that is mostly quiet), expedition radio only when an expedition is
 * there, three inspectable wrecks that read as a network failure rather than a battle (placed where no rock ever stood,
 * clear of Kade's fight and the dark lane), and clue M3 at the Ninth Hour. The clue on each of Kade's three routes, from
 * the real mission, is played in tests/integration/chapter3.test.ts (`expectArmadaClue`).
 */
const content = bundledContent();
const ARMADA = 'sector.drift.broken-armada';
const DOCK_NINE = 'sector.anchor.dock-nine';
const MISSION = 'mission.ch3.broken-armada';
const EVIDENCE = ['landmark.armada.recurring-decimal', 'landmark.armada.carry-the-one', 'landmark.armada.partial-sum'];
const sector = content.sectors.get(ARMADA)!;
const radioIds = [...(content.ambience.byLocation.get(ARMADA) ?? [])].filter((e) => e.kind === 'radio').map((e) => e.id);

const base = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
/** Chapter 3 under way (3.1 done), in the Armada, with these flags. */
function inArmada(tick: number, flags: readonly string[] = []): GameState {
  return { ...base, tick, sectorId: ARMADA, missions: { ...base.missions, completed: [...base.missions.completed, 'mission.ch3.freeport-passage'] }, flags: { ...base.flags, ...Object.fromEntries(flags.map((f) => [f, true as const])) } };
}

/** An hour (or `seconds`) of radio in a state, one step a sim tick: the captions that showed, with their times. */
function listen(state: (tick: number) => GameState, seconds: number, chatter: ChatterLevel = 'normal', seed = 99): { t: number; id: string }[] {
  const rng = new SeededRandom(seed);
  let m = NO_RADIO;
  const shown: { t: number; id: string }[] = [];
  for (let tick = 0; tick < seconds * SIM_HZ; tick++) {
    const r = stepRadio(m, content, state(tick), rng, { quiet: false, chatter });
    m = r.memory;
    if (r.show !== null) shown.push({ t: tick / SIM_HZ, id: r.show.id });
  }
  return shown;
}

describe('Broken Armada radio', () => {
  it('is five sparse lines, all gated to an expedition being there, with long cooldowns and no gameplay words', () => {
    expect(radioIds).toHaveLength(5);
    for (const id of radioIds) {
      const e = content.ambience.entries.get(id)!;
      expect(e.gate.minChapter, id).toBe(3);
      expect(e.gate.flags.length, id).toBeGreaterThan(0);
      expect(e.cooldownSeconds, id).toBeGreaterThanOrEqual(2700);
      expect(e.spoiler, id).toBe('public');
      // No instructions, prices or directions on an ambient channel.
      for (const l of e.lines) expect(l.text, id).not.toMatch(/\b(?:tap|press|scan|salvage|dock|credits?|Cr)\b|\d/i);
    }
    // No overheard talk or notices: the Armada has no station.
    expect(sector.stations).toEqual([]);
    expect([...content.ambience.entries.values()].filter((e) => e.location === ARMADA && e.kind !== 'radio')).toEqual([]);
  });

  it('says nothing at all before the gate-key expedition starts, or in chapter 1 and 2 saves that wander in', () => {
    expect(listen((tick) => inArmada(tick), 3600)).toEqual([]);
    expect(listen((tick) => ({ ...base, tick, sectorId: ARMADA, flags: { ...base.flags, 'credentials.offered': true, 'armada.kade': true } }), 1800)).toEqual([]);
  });

  it('once the expedition is on: salvors talk; Kade\'s picket only while he is in the sector; the marker once it is charted', () => {
    const heard = (flags: readonly string[]): Set<string> => new Set(listen((tick) => inArmada(tick, flags), 4 * 3600).map((x) => x.id));
    const salvors = ['ambience.armada.radio.still-counting', 'ambience.armada.radio.gap', 'ambience.armada.radio.tool-racks'];
    expect([...heard(['credentials.offered'])].sort()).toEqual([...salvors].sort());
    expect(heard(['credentials.offered', 'armada.kade']).has('ambience.armada.radio.picket')).toBe(true);
    // Kade's contact leaves with kade.fight (he takes the Breaker out); his picket goes quiet with him.
    expect(heard(['credentials.offered', 'armada.kade', 'kade.fight']).has('ambience.armada.radio.picket')).toBe(false);
    expect(heard(['credentials.offered', 'seen.landmark.graveyard-marker']).has('ambience.armada.radio.marker')).toBe(true);
    // Pacing matches the contact: the picket's gate is the contact's own appear and leave flags.
    const kade = sector.contacts.find((c) => c.id === 'contact.captain-kade')!;
    const picket = content.ambience.entries.get('ambience.armada.radio.picket')!;
    expect(picket.gate.flags).toEqual([kade.appearsWith]);
    expect(picket.gate.notFlags).toEqual([kade.leavesWith]);
  });

  it('is mostly quiet: far fewer captions than Dock Nine, none within its cooldown, fewer still on "Fewer"', () => {
    expect(radioQuietShare(content, ARMADA)).toBeGreaterThan(RADIO_QUIET_SHARE);
    expect(radioQuietShare(content, DOCK_NINE)).toBe(RADIO_QUIET_SHARE);
    const all = ['credentials.offered', 'armada.kade', 'seen.landmark.graveyard-marker'];
    const armada = listen((tick) => inArmada(tick, all), 3600);
    const dock = listen((tick) => ({ ...base, tick, sectorId: DOCK_NINE }), 3600);
    expect(armada.length).toBeGreaterThan(0);
    // About one caption in five or six minutes; Dock Nine about one a minute and a half.
    expect(armada.length).toBeLessThanOrEqual(14);
    expect(armada.length * 2).toBeLessThan(dock.length);
    const last = new Map<string, number>();
    for (const s of armada) {
      const e = content.ambience.entries.get(s.id)!;
      if (last.has(s.id)) expect(s.t - last.get(s.id)!).toBeGreaterThanOrEqual(e.cooldownSeconds);
      last.set(s.id, s.t);
    }
    // Over an hour the cooldowns run out the pool either way; in the first half hour "Fewer" says less (four seeds).
    const firstHalf = (chatter: ChatterLevel): number => [1, 2, 3, 99].reduce((n, seed) => n + listen((tick) => inArmada(tick, all), 1800, chatter, seed).length, 0);
    expect(firstHalf('fewer')).toBeLessThan(firstHalf('normal'));
    expect(listen((tick) => inArmada(tick, all), 3600, 'off')).toEqual([]);
  });
});

describe('Broken Armada sound', () => {
  it('is its own pool: hull-conducted creaks and ticks and a lone ping, sparser and lower than Dock Nine, sharing no cue', () => {
    const pool = content.ambience.sounds.get(ARMADA)!;
    const dock = content.ambience.sounds.get(DOCK_NINE)!;
    // Dock Nine's pool is exactly what the Dock Nine pilot shipped.
    expect(dock).toEqual({ sector: DOCK_NINE, cues: ['ambient.latch', 'ambient.cargo-motor', 'ambient.vent-sigh'], gapSeconds: [14, 40], level: 0.55 });
    expect(pool.cues).toEqual(['ambient.hull-creak', 'ambient.hull-tick', 'ambient.sensor-ping']);
    expect(pool.cues.some((c) => dock.cues.includes(c))).toBe(false);
    expect(pool.gapSeconds[0]).toBeGreaterThan(dock.gapSeconds[1] - 15);
    expect(pool.level).toBeLessThan(dock.level);
    // Ten minutes in flight: a handful of sounds and long silence between them.
    const rng = new SeededRandom(4);
    let m = NO_LOCATION_SOUND;
    const times: number[] = [];
    for (let tick = 0; tick < 600 * SIM_HZ; tick++) {
      const r = stepLocationSound(m, content, inArmada(tick), rng, false);
      m = r.memory;
      if (r.cue !== null) times.push(tick / SIM_HZ);
    }
    expect(times.length).toBeGreaterThanOrEqual(5);
    expect(times.length).toBeLessThanOrEqual(21);
    for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(pool.gapSeconds[0]);
  });
});

describe('Broken Armada evidence wrecks', () => {
  const evidence = EVIDENCE.map((id) => sector.landmarks.find((l) => l.id === id)!);

  it('sit where no rock ever stood: the seeded field is the same with or without them', () => {
    const raw = rawContent() as unknown as { sectors: { sectors: { id: string; landmarks: { id: string }[] }[] } };
    const s = raw.sectors.sectors.find((x) => x.id === ARMADA)!;
    s.landmarks = s.landmarks.filter((l) => !EVIDENCE.includes(l.id));
    const without = loadContent(raw as unknown as RawContent);
    expect(generateSectorRocks(content, ARMADA)).toEqual(generateSectorRocks(without, ARMADA));
  });

  it('keep clear of the other wrecks, Kade\'s graveyard core, the dark lane, the Ninth Hour and the way in', () => {
    const mission = content.missions.get(MISSION)!;
    const waypoints = mission.stages.flatMap((st) => st.objectives).flatMap((o) => (o.kind === 'reach' ? [{ x: o.x, y: o.y }] : []));
    expect(waypoints).toHaveLength(3);
    const core = sector.field.clearings.find((c) => c.id === 'clearing.graveyard-core')!;
    const kade = sector.contacts.find((c) => c.id === 'contact.captain-kade')!;
    const gate = sector.gates[0]!;
    for (const l of evidence) {
      expect(l.salvage, l.id).toBeNull();
      expect(l.recover, l.id).toBeNull();
      expect(l.collisionRadius, l.id).toBe(0);
      for (const o of sector.landmarks.filter((x) => !EVIDENCE.includes(x.id) || x.id < l.id)) if (o.id !== l.id) expect(Math.hypot(o.x - l.x, o.y - l.y), `${l.id} to ${o.id}`).toBeGreaterThan(900);
      expect(Math.hypot(core.x - l.x, core.y - l.y), l.id).toBeGreaterThan(core.radius + 400);
      // The Breaker's arena (encounter radius 600 round Kade's post, src content/dialogues/kade-armada.json).
      expect(Math.hypot(kade.x - l.x, kade.y - l.y), l.id).toBeGreaterThan(1200);
      for (const w of waypoints) expect(Math.hypot(w.x - l.x, w.y - l.y), l.id).toBeGreaterThan(1500);
      expect(Math.hypot(gate.x - l.x, gate.y - l.y), l.id).toBeGreaterThan(SCANNER_RANGE);
      expect(Math.abs(l.x)).toBeLessThan(sector.halfWidth - sector.edge.depth);
      expect(Math.abs(l.y)).toBeLessThan(sector.halfHeight - sector.edge.depth);
    }
  });

  it('read as a network that failed, not a battle: a route log, correct readings beside an impossible fix, an orderly list that stops', () => {
    const [log, panel, list] = evidence.map((l) => l!.description);
    expect(log).toMatch(/route log/);
    expect(log).toMatch(/No chart aboard/);
    expect(panel).toMatch(/every reading green/);
    expect(panel).toMatch(/"Arrived"/);
    expect(list).toMatch(/in order/);
    expect(list).toMatch(/ticks stop/);
    for (const l of evidence) {
      expect(l.description, l.id).not.toMatch(/\b(?:fired|guns?|battle|fight|weapons?|blast|Earth|human|ancest|face|Meridian)/i);
      expect(l.description, l.id).not.toMatch(/[—–]/);
    }
  });

  it('show their story on the target card and the map once charted, with nothing to strip', () => {
    for (const l of evidence) {
      const s0: GameState = { ...inArmada(10), ship: { ...base.ship, x: l.x, y: l.y + 300 }, flags: { ...inArmada(10).flags, [`seen.${l.id}`]: true as const } };
      const s = must(content, s0, { type: 'SelectTarget', target: l.id });
      const view = selectTarget(content, s)!;
      expect(view.name).toBe(l.name);
      expect(view.detail).toBe(l.description);
      expect(view.action.kind).toBe('none');
      expect(selectSectorMap(content, s).places.find((p) => p.id === l.id)!.note).toMatch(l.description.slice(0, 20));
      // Not charted yet: an unknown signal, no story.
      const unseen = must(content, inArmada(10), { type: 'SelectTarget', target: l.id });
      expect(selectTarget(content, unseen)!.name).toBe('Unknown wreck signal');
    }
  });
});

describe('clue M3 (the Ninth Hour)', () => {
  it('PIP says it once, after the mission\'s own news, only when the Broken Armada\'s handshake stage completes', () => {
    const s = inArmada(100, ['credentials.offered']);
    const news = new EventNews(content);
    const woke: GameEvent[] = [
      { type: 'DeepScanned', target: 'landmark.ninth-hour' },
      { type: 'MissionStageCompleted', mission: MISSION, stage: 'handshake' },
      { type: 'TransmissionQueued', dialogue: 'dialogue.sorrel.handshake' },
    ];
    const told = news.read(s, woke, false);
    const clue = told.at(-1)!;
    expect(clue).toMatchObject({ text: plainText(ARMADA_CLUE.text), pip: true, toast: true, category: 'discovery', delayMs: ARMADA_CLUE.delayMs, short: ARMADA_CLUE.short });
    expect(told.filter((n) => n.pip === true)).toHaveLength(1);
    expect(told.some((n) => n.text === 'Incoming transmission: Sorrel Vane. Tap COMMS.')).toBe(true);
    // The other stages of the mission, and other missions, say nothing of it.
    for (const stage of ['seals', 'share', 'file']) expect(news.read(s, [{ type: 'MissionStageCompleted', mission: MISSION, stage }], false).some((n) => n.pip === true)).toBe(false);
    expect(news.read(s, [{ type: 'MissionStageCompleted', mission: 'mission.ch3.no-captain', stage: 'handshake' }], false).some((n) => n.pip === true)).toBe(false);
    // It fits the saved log whole (the log keeps 600 characters a message).
    expect(clue.text.length).toBeLessThanOrEqual(600);
    // The stage it rides on is the real one, between the share and filing; the mission's data is not touched by it.
    expect(content.missions.get(MISSION)!.stages.map((st) => st.id)).toEqual(['seals', 'share', 'handshake', 'file']);
  });
});
