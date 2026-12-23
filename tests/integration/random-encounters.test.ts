import { describe, expect, it } from 'vitest';
import { portsOf } from '../../src/domain/sanctum.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import type { Content, SectorDef } from '../../src/domain/content-types.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { isRandomGroup } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { activeFind, entriesFor, entryFor, FOUND_PREFIX, hostileQuietReason, lineupFor, playerStrength, randomGroupOf, scheduledTick, windowOf } from '../../src/domain/random-encounters.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { enterSector } from '../../src/domain/world.ts';
import { aimAtTarget, must, rawContent } from './helpers.ts';

/**
 * M6-WORLD-02 random encounters (src/domain/random-encounters.ts, content/random-encounters.json): the schedule is
 * derived from the game's seed and the tick, so these tests find a window by asking the same functions the game uses.
 */

const content = bundledContent();
const rules = content.randomEncounters;
const W = rules.windowSeconds * SIM_HZ;
const SHALE = 'sector.anchor.shale-belt';
const DOCK = 'sector.anchor.dock-nine';
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };

const sector = (id: string): SectorDef => content.sectors.get(id)!;

/** Raids are on (hostile encounters ride on them) but the next ordinary raid is hours away. */
const raidsOn = (tick: number): number => tick + 10 * 3600 * SIM_HZ;

/** A pilot past the onboarding at rest at (x, y) in `sectorId`, raids on but the next ordinary one not yet due, at `tick`. */
function pilotAt(sectorId: string, x: number, y: number, tick = 0, seed?: number): GameState {
  let s = must(content, createNewGame(content), { type: 'SkipTutorial' });
  if (seed !== undefined) s = { ...s, rng: new SeededRandom(seed).getState() };
  if (sectorId !== s.sectorId) s = enterSector(content, s, sectorId, x, y, 0, []);
  return { ...s, tick, ship: { x, y, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 }, encounter: { ...s.encounter, nextSpawnTick: raidsOn(tick) } };
}

/** The first window (from `from`) that holds an encounter of one of `kinds` in this sector, and its tick. */
function findWindow(state: GameState, sectorId: string, kinds: readonly string[], from = 1): { k: number; at: number } {
  for (let k = from; k < from + 2000; k++) {
    const at = scheduledTick(content, state, k);
    if (at !== null && kinds.includes(entryFor(content, state, k, sector(sectorId))!.kind)) return { k, at };
  }
  throw new Error(`no ${kinds.join('/')} window in ${sectorId}`);
}

function run(s0: GameState, n: number, events: GameEvent[] = [], input: (s: GameState) => FlightInput = () => HOLD): GameState {
  let s = s0;
  for (let i = 0; i < n; i++) {
    const out = stepWorld(content, s, input(s));
    s = out.state;
    events.push(...out.events);
  }
  return s;
}

describe('random encounters: the table (content/random-encounters.json)', () => {
  it('loads, and every built sector has something that can happen there', () => {
    expect(rules.encounters.size).toBeGreaterThanOrEqual(4);
    for (const sec of content.sectors.values()) expect(entriesFor(content, sec, { flags: {} }).length, sec.id).toBeGreaterThan(0);
    // Raiders keep to the frontier; Nacre sends creatures, never raiders.
    for (const sec of content.sectors.values()) {
      const kinds = entriesFor(content, sec, { flags: {} }).map((e) => e.kind);
      // A sigil sanctum is not a port (M7-SANCTUM-01): the Glass Shoal stays frontier, raiders and all.
      if (portsOf(sec).length > 0) expect(kinds).not.toContain('raiders');
      if (sec.system === 'system.nacre') expect(kinds).not.toContain('raiders');
      if (sec.system === 'system.nacre') expect(kinds).toContain('creature');
    }
  });

  it('refuses a broken table: bosses, patrols, creatures in a raid, salvage with ships, unknown places, em dashes and stray tokens', () => {
    const broken = (mutate: (t: { encounters: Record<string, unknown>[] } & Record<string, unknown>) => void): RegExp | string => {
      const raw = rawContent();
      const table = JSON.parse(JSON.stringify(raw.randomEncounters)) as { encounters: Record<string, unknown>[] } & Record<string, unknown>;
      mutate(table);
      try {
        loadContent({ ...raw, randomEncounters: table });
        return 'loaded';
      } catch (e) {
        return (e as Error).message;
      }
    };
    const raiders = (t: { encounters: Record<string, unknown>[] }): Record<string, unknown> => t.encounters.find((e) => e.kind === 'raiders')!;
    expect(broken(() => {})).toBe('loaded');
    expect(broken((t) => { (raiders(t).lineups as { enemies: string[] }[])[0]!.enemies = ['enemy.red-wake.breaker']; })).toMatch(/is a boss, a patrol or a construct/);
    expect(broken((t) => { (raiders(t).lineups as { enemies: string[] }[])[0]!.enemies = ['enemy.helix.patrol-corvette']; })).toMatch(/is a boss, a patrol or a construct/);
    expect(broken((t) => { (raiders(t).lineups as { enemies: string[] }[])[0]!.enemies = ['enemy.fauna.shardling']; })).toMatch(/is a creature/);
    expect(broken((t) => { (raiders(t).lineups as { reward: number }[])[0]!.reward = 0; })).toMatch(/clearing raiders pays/);
    expect(broken((t) => { (raiders(t).lineups as { minTier: number }[])[1]!.minTier = 1; })).toMatch(/must rise in minTier/);
    expect(broken((t) => { t.encounters.find((e) => e.kind === 'salvage')!.lineups = [{ minTier: 1, enemies: ['enemy.scavenger.gnat'], reward: 10 }]; })).toMatch(/salvage has no lineups/);
    expect(broken((t) => { raiders(t).systems = ['system.nowhere']; })).toMatch(/unknown system.nowhere/);
    expect(broken((t) => { raiders(t).announce = 'PIP: Contacts — closing.'; })).toMatch(/em dash/);
    expect(broken((t) => { raiders(t).done = 'PIP: {items} paid.'; })).toMatch(/token \{items\}/);
    expect(broken((t) => { t.encounters = t.encounters.filter((e) => !(e.systems as string[]).includes('system.nacre')); })).toMatch(/system.nacre has no entry/);
    expect(broken((t) => { (t.strength as { tierFrom: number[] }).tierFrom = [4, 2]; })).toMatch(/tierFrom must rise/);
    expect(broken((t) => { t.chancePermille = 1001; })).toMatch(/random-encounters.json: chancePermille/);
  });
});

describe('random encounters: the schedule', () => {
  const s = createNewGame(content);

  it('is the same for the same seed, different for another, and the first window is always quiet', () => {
    const a = Array.from({ length: 400 }, (_, k) => scheduledTick(content, s, k));
    expect(Array.from({ length: 400 }, (_, k) => scheduledTick(content, s, k))).toEqual(a);
    const other = { ...s, rng: new SeededRandom(12345).getState() };
    expect(Array.from({ length: 400 }, (_, k) => scheduledTick(content, other, k))).not.toEqual(a);
    expect(a[0]).toBeNull();
    // Each tick lies inside its own window, a fifth to four fifths of the way in.
    a.forEach((t, k) => {
      if (t === null) return;
      expect(windowOf(content, t)).toBe(k);
      expect(t - k * W).toBeGreaterThanOrEqual(Math.floor(W / 5));
      expect(t - k * W).toBeLessThan(Math.floor(W / 5) + Math.floor((W * 3) / 5));
    });
  });

  it('never fires in two windows running, so encounters are at least 1.4 windows (210 s) apart', () => {
    for (const seed of [1, 2, 3, 99, 2026]) {
      const st = { ...s, rng: new SeededRandom(seed).getState() };
      let last: number | null = null;
      for (let k = 0; k < 3000; k++) {
        const t = scheduledTick(content, st, k);
        if (t === null) continue;
        expect(scheduledTick(content, st, k - 1)).toBeNull();
        if (last !== null) expect(t - last).toBeGreaterThanOrEqual((W * 7) / 5 - 1);
        last = t;
      }
    }
  });

  it('frequency: about one window in four over a long run (chance 50%, never twice running), over many seeds', () => {
    // 20 seeds x 2,000 windows of 150 s: 1,667 game hours of schedule. Expected share p(1-p) = 0.25.
    let fired = 0;
    let windows = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const st = { ...s, rng: new SeededRandom(seed).getState() };
      let mine = 0;
      for (let k = 1; k <= 2000; k++) if (scheduledTick(content, st, k) !== null) mine++;
      // Each seed on its own stays near the expectation (one in four, so one every 10 minutes of play).
      expect(mine / 2000).toBeGreaterThan(0.2);
      expect(mine / 2000).toBeLessThan(0.3);
      fired += mine;
      windows += 2000;
    }
    expect(fired / windows).toBeGreaterThan(0.23);
    expect(fired / windows).toBeLessThan(0.27);
  });

  it('the area picks the entry by weight: raiders, distress and salvage in the Shale Belt; distress and salvage at Dock Nine', () => {
    const shale = new Map<string, number>();
    const dock = new Map<string, number>();
    for (let k = 1; k <= 4000; k++) {
      const a = entryFor(content, s, k, sector(SHALE))!.kind;
      const b = entryFor(content, s, k, sector(DOCK))!.kind;
      shale.set(a, (shale.get(a) ?? 0) + 1);
      dock.set(b, (dock.get(b) ?? 0) + 1);
    }
    // Weights 4 : 2 : 3 in the frontier, 2 : 3 by a station.
    expect((shale.get('raiders') ?? 0) / 4000).toBeGreaterThan(0.4);
    expect((shale.get('raiders') ?? 0) / 4000).toBeLessThan(0.49);
    expect((shale.get('distress') ?? 0) / 4000).toBeGreaterThan(0.18);
    expect((shale.get('salvage') ?? 0) / 4000).toBeGreaterThan(0.29);
    expect(dock.has('raiders')).toBe(false);
    expect((dock.get('salvage') ?? 0) / 4000).toBeGreaterThan(0.55);
  });
});

describe('random encounters: matched to the player', () => {
  it('a new pilot in the starting Kestrel is tier 1; a heavy hull with guns late in the campaign is tier 3', () => {
    const s = must(content, createNewGame(content), { type: 'SkipTutorial' });
    expect(playerStrength(content, s)).toEqual({ score: 0, tier: 1 });
    // A heavy hull: 2 points; chapter 5 adds 2 more (one point per two chapters past the first).
    const heavy = [...content.hulls.values()].find((h) => h.class === 'H')!;
    const late = { ...s, hullId: heavy.id, fit: {}, missions: { ...s.missions, completed: [...content.missions.values()].filter((m) => m.primary && m.chapter <= 5).map((m) => m.id) } };
    expect(playerStrength(content, late).tier).toBe(3);
    const medium = [...content.hulls.values()].find((h) => h.class === 'M')!;
    const mid = { ...s, hullId: medium.id, fit: {}, missions: { ...s.missions, completed: [...content.missions.values()].filter((m) => m.primary && m.chapter <= 3).map((m) => m.id) } };
    expect(playerStrength(content, mid).tier).toBe(2);
  });

  it('the strongest lineup that fits is sent: two skiffs for tier 1, Red Wake for tier 3; a find has none', () => {
    const raiders = rules.encounters.get('encounter.random.raiders')!;
    expect(lineupFor(raiders, 1)!.enemies).toEqual(['enemy.scavenger.gnat', 'enemy.scavenger.gnat']);
    expect(lineupFor(raiders, 2)!.minTier).toBe(2);
    expect(lineupFor(raiders, 3)!.enemies).toContain('enemy.red-wake.missile-raider');
    expect(lineupFor(raiders, 9)).toBe(lineupFor(raiders, 3));
    expect(lineupFor({ ...raiders, lineups: raiders.lineups.filter((l) => l.minTier >= 2) }, 1)).toBeNull();
    expect(lineupFor(rules.encounters.get('encounter.random.salvage')!, 3)).toBeNull();
  });
});

describe('random encounters: in the world (stepWorld)', () => {
  it('raiders come on their tick in open space as a raid out of schedule; beating the lead pays its bounty and the reward, once', () => {
    const base = pilotAt(SHALE, 0, 0);
    const { k, at } = findWindow(base, SHALE, ['raiders', 'distress']);
    let s: GameState = { ...base, tick: at - 3, encounter: { ...base.encounter, nextSpawnTick: raidsOn(at) } };
    const events: GameEvent[] = [];
    s = run(s, 4, events);
    const started = events.find((e) => e.type === 'RandomEncounter');
    expect(started, 'the encounter starts on its tick').toBeDefined();
    const entry = rules.encounters.get(started!.type === 'RandomEncounter' ? started!.encounter : '')!;
    const lineup = lineupFor(entry, 1)!;
    // The first of the lineup leads (marked with its encounter), the rest fly as its escorts.
    const lead = s.encounter.enemy!;
    expect(lead.def).toBe(lineup.enemies[0]);
    expect(randomGroupOf(lead.group)).toEqual({ entry: entry.id, window: k, lineup: entry.lineups.indexOf(lineup) });
    expect(s.encounter.wing.map((e) => e.def).sort()).toEqual(lineup.enemies.slice(1).sort());
    for (const e of s.encounter.wing) expect(e.group).toBe(`escort:${lead.id}`);
    // The lead is selected: FIRE is one tap away.
    expect(s.target).toBe(lead.id);
    // Spawned at the encounter's distance from the ship.
    for (const e of [lead, ...s.encounter.wing]) expect(Math.hypot(e.x - s.ship.x, e.y - s.ship.y)).toBeGreaterThan(rules.spawnDistance - 80);

    // A save in the middle of it loads as written.
    const back = decodeSave(encodeSave(s, 2, 1), content);
    expect(back.ok, back.ok ? '' : `${back.code}: ${back.detail}`).toBe(true);
    if (back.ok) expect(back.value.state.encounter).toEqual(s.encounter);

    // Fight it out: the lead is down to its last hull point; select, fire, aim.
    s = { ...s, encounter: { ...s.encounter, enemy: { ...lead, hull: 1000, shield: 0 } } };
    const credits = s.credits;
    const fight: GameEvent[] = [];
    for (let i = 0; i < 60 * SIM_HZ && s.encounter.enemy !== null; i++) {
      if (s.target !== s.encounter.enemy.id) s = must(content, s, { type: 'SelectTarget', target: s.encounter.enemy.id });
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      s = run(s, 1, fight, aimAtTarget);
    }
    expect(s.encounter.enemy).toBeNull();
    s = run(s, 2, fight);
    // Its escorts leave with it.
    expect(s.encounter.wing).toEqual([]);
    const cleared = fight.filter((e) => e.type === 'RandomEncounterCleared');
    expect(cleared).toEqual([{ type: 'RandomEncounterCleared', encounter: entry.id, credits: lineup.reward }]);
    // The lead's ordinary bounty, and the reward on top.
    expect(s.credits - credits).toBe(content.enemies.get(lead.def)!.bounty + lineup.reward);
    // It never comes back: the rest of the window is quiet.
    const after: GameEvent[] = [];
    run({ ...s, encounter: { ...s.encounter, nextSpawnTick: raidsOn(s.tick) } }, W - (s.tick % W), after);
    expect(after.filter((e) => e.type === 'RandomEncounter')).toEqual([]);
  });

  it('raiders who are left behind (a jump) pay nothing', () => {
    const base = pilotAt(SHALE, 0, 0);
    const { at } = findWindow(base, SHALE, ['raiders', 'distress']);
    let s = run({ ...base, tick: at - 1, encounter: { ...base.encounter, nextSpawnTick: raidsOn(at) } }, 2);
    expect(isRandomGroup(s.encounter.enemy?.group ?? null)).toBe(true);
    const events: GameEvent[] = [];
    s = enterSector(content, s, DOCK, 0, 300, 0, events);
    s = run(s, 2, events);
    expect(s.encounter.enemy).toBeNull();
    expect(s.encounter.wing).toEqual([]);
    expect(events.some((e) => e.type === 'RandomEncounterCleared')).toBe(false);
  });

  it('nothing hostile during the onboarding, its replay, docked, in a fight, a set piece, near a scripted post or a station, or in the wilds', () => {
    const base = pilotAt(SHALE, 0, 0);
    const { at } = findWindow(base, SHALE, ['raiders', 'distress']);
    const quiet = (s: GameState, reason: string): void => {
      expect(hostileQuietReason(content, { ...s, tick: at }), reason).toBe(reason);
      const events: GameEvent[] = [];
      run({ ...s, tick: at - 1 }, 2, events);
      expect(events.filter((e) => e.type === 'RandomEncounter'), reason).toEqual([]);
    };
    expect(hostileQuietReason(content, { ...base, tick: at })).toBeNull();
    // Before raids are on (no claim yet, no mission calling them in), no raiders either; a find can still drift.
    quiet({ ...base, encounter: { ...base.encounter, nextSpawnTick: null } }, 'no-raids');
    quiet({ ...base, tutorial: { ...base.tutorial, step: 0, skipped: false } }, 'tutorial');
    quiet({ ...base, tutorial: { ...base.tutorial, replay: 2 } }, 'tutorial');
    // A scripted fight under way holds the lead slot: nothing random joins it.
    const boss = content.enemies.get('enemy.red-wake.breaker')!;
    const lead = { id: 'enemy.instance.900', def: boss.id, x: 300, y: 0, heading: 0, hull: boss.hull * 1000, shield: boss.shield * 1000, lastHitTick: 0, mode: 'approach' as const, cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: 'encounter.test', group: null, provokedTick: 0, aim: null, generator: 0, generatorDownUntilTick: 0, rammedTick: 0, subsystems: base.encounter.enemy?.subsystems ?? { weapons: 0, engines: 0, shields: 0 } };
    quiet({ ...base, encounter: { ...base.encounter, enemy: lead as unknown as NonNullable<GameState['encounter']['enemy']> } }, 'busy');
    // An armed scripted post close by: its fight is the one that happens here.
    quiet({ ...base, encounter: { ...base.encounter, scripted: [{ id: 'encounter.test', sector: SHALE, enemy: boss.id, x: 600, y: 0, radius: 500, hullPermille: 1000, phase: 0 }] } }, 'scripted');
    // By a station, and in the wilds band past the beacon net.
    const dock = sector(DOCK).stations[0]!;
    const byStation = pilotAt(DOCK, dock.x + 500, dock.y + 300);
    expect(hostileQuietReason(content, byStation)).toBe('station');
    const wilds = pilotAt(SHALE, sector(SHALE).halfWidth + 100, 0);
    expect(hostileQuietReason(content, wilds)).toBe('wilds');
  });

  it('a set piece under way in the sector holds random encounters off', () => {
    const convoy = [...content.scenarios.convoys.values()][0]!;
    const base = pilotAt(convoy.sector, 0, 0);
    const running = { ...base, scenarios: { ...base.scenarios, convoys: [{ id: convoy.id, ships: [], waypoint: 0, status: 'escorting', ambush: 0, startedTick: 0 } as unknown as GameState['scenarios']['convoys'][number]] } };
    expect(hostileQuietReason(content, running)).toBe('set-piece');
  });

  it('a salvage find drifts at a marked point for its time; flying into it takes it aboard once, and the flag replaces the last', () => {
    const base = pilotAt(DOCK, 0, 1500);
    const { k, at } = findWindow(base, DOCK, ['salvage']);
    const events: GameEvent[] = [];
    let s = run({ ...base, tick: at - 1, flags: { ...base.flags, [`${FOUND_PREFIX}${k + 5000}`]: true } }, 2, events);
    const find = activeFind(content, s)!;
    expect(find).not.toBeNull();
    expect(find.window).toBe(k);
    expect(events.filter((e) => e.type === 'RandomEncounter')).toEqual([{ type: 'RandomEncounter', encounter: 'encounter.random.salvage', kind: 'salvage', tier: 1, x: find.x, y: find.y }]);
    // Inside the beacon net and clear of the station.
    expect(Math.abs(find.x)).toBeLessThanOrEqual(sector(DOCK).halfWidth);
    expect(Math.abs(find.y)).toBeLessThanOrEqual(sector(DOCK).halfHeight);
    for (const st of sector(DOCK).stations) expect(Math.hypot(st.x - find.x, st.y - find.y)).toBeGreaterThanOrEqual(rules.stationClearance);
    // Not taken from afar.
    s = run(s, 10);
    expect(activeFind(content, s)).not.toBeNull();
    // Fly into it (put the ship there) and it is aboard.
    const credits = s.credits;
    const taken: GameEvent[] = [];
    s = run({ ...s, ship: { ...s.ship, x: find.x, y: find.y + 20 } }, 1, taken);
    const got = taken.find((e) => e.type === 'RandomFindTaken');
    expect(got).toBeDefined();
    expect(s.credits).toBeGreaterThanOrEqual(credits + 90);
    expect(activeFind(content, s)).toBeNull();
    expect(Object.keys(s.flags).filter((f) => f.startsWith(FOUND_PREFIX))).toEqual([`${FOUND_PREFIX}${k}`]);
    // Once only.
    const again: GameEvent[] = [];
    run(s, 30, again);
    expect(again.some((e) => e.type === 'RandomFindTaken')).toBe(false);
  });

  it('a find left alone drifts off after its time', () => {
    const base = pilotAt(DOCK, 0, 1500);
    const { at } = findWindow(base, DOCK, ['salvage']);
    expect(activeFind(content, { ...base, tick: at })).not.toBeNull();
    expect(activeFind(content, { ...base, tick: at + rules.findSeconds * SIM_HZ - 1 })).not.toBeNull();
    expect(activeFind(content, { ...base, tick: at + rules.findSeconds * SIM_HZ })).toBeNull();
    expect(activeFind(content, { ...base, tick: at - 1 })).toBeNull();
  });

  it('deterministic: the same state and inputs give the same encounters, events and state', () => {
    const base = pilotAt(SHALE, 0, 0);
    const { at } = findWindow(base, SHALE, ['raiders', 'distress']);
    const a: GameEvent[] = [];
    const b: GameEvent[] = [];
    const sa = run({ ...base, tick: at - 30 }, 300, a, aimAtTarget);
    const sb = run({ ...base, tick: at - 30 }, 300, b, aimAtTarget);
    expect(a).toEqual(b);
    expect(sa).toEqual(sb);
    expect(a.some((e) => e.type === 'RandomEncounter')).toBe(true);
  });

  // Two hours of game time ticked through stepWorld in the doubled Shale Belt: a few seconds alone, more under a loaded
  // suite, so its own timeout; the bounds come from the schedule (one window in four) and the entries possible here.
  it('frequency over two hours in the frontier: occasional, never closer than the cooldown', { timeout: 60_000 }, () => {
    let s = pilotAt(SHALE, 0, 0, 0, 7);
    const ticks = 2 * 3600 * SIM_HZ;
    const starts: number[] = [];
    for (let i = 0; i < ticks; i++) {
      const out = stepWorld(content, s, HOLD);
      s = out.state;
      if (out.events.some((e) => e.type === 'RandomEncounter')) starts.push(s.tick);
      // Whatever comes is seen off at once (and ordinary raids kept away), so the next window is free to roll.
      if (s.encounter.wing.length > 0 || s.encounter.enemy !== null) s = { ...s, target: null, encounter: { ...s.encounter, enemy: null, wing: [], nextSpawnTick: raidsOn(s.tick) } };
    }
    // 48 windows, about 12 scheduled (one in four); in the Shale Belt every entry can happen.
    expect(starts.length).toBeGreaterThanOrEqual(6);
    expect(starts.length).toBeLessThanOrEqual(20);
    for (let i = 1; i < starts.length; i++) expect(starts[i]! - starts[i - 1]!).toBeGreaterThanOrEqual((W * 7) / 5 - 1);
  });
});

describe('random encounters: the campaign is untouched where they cannot happen', () => {
  it('an empty table changes nothing: no schedule, no events', () => {
    const empty: Content = { ...content, randomEncounters: { ...rules, encounters: new Map() } };
    const s = pilotAt(SHALE, 0, 0);
    expect(Array.from({ length: 50 }, (_, k) => scheduledTick(empty, s, k)).every((t) => t === null)).toBe(true);
  });
});
