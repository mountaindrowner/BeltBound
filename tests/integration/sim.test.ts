import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { selectCoach, type CoachContext } from '../../src/application/coach.ts';
import { Game } from '../../src/application/game.ts';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { selectWorkshop } from '../../src/application/selectors.ts';
import { TOAST_MAX, toastShort } from '../../src/application/hud-views.ts';
import { clock, lineup, selectSim, selectSimCard, SIM_HARDEST_TOAST, SIM_PIP, sinceLast } from '../../src/application/sim-view.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { SIM_REFUSALS } from '../../src/domain/hostile-log.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { postDuel, SIM_BOSS_ENCOUNTER, SIM_SECTOR, simCommand, simRoundHeadless, startSimRound, stepSimRound, trialBlocker, type SimResult } from '../../src/domain/sim.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { lessonsDue } from '../../src/domain/tutorial.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, must } from './helpers.ts';

/**
 * M6-SIM-01: the Workshop's battle sim (docs/design/ship-builder.md §10; owner, 2026-12-05: "a battle sim where your
 * ship can fight in a simulated arena against different enemies, basic, harder, and then harder, just so that we can
 * try the weapons and stuff"). A round flies a sandbox copy through the same stepWorld and commands; the real state is
 * never written (checked by hash after every kind of round), a trial fit is never bought, and while a round runs the
 * application refuses every command but the fight's.
 */

const content = bundledContent();
const GNAT = 'enemy.scavenger.gnat';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const CORVETTE = 'enemy.helix.patrol-corvette';
const BREAKER = 'enemy.red-wake.breaker';
const DOCK = 'station.anchor.dock-nine';
const AC = 'module.weapon.autocannon-mk1';
const PL = 'module.weapon.pulse-laser-mk1';
const ION = 'module.weapon.ion-cannon-mk1';
const MISSILES = 'module.weapon.missile-rack-mk1';
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };

const hash = (s: GameState): string => createHash('sha256').update(JSON.stringify(s)).digest('hex');

/** A Jackal (AC + PL, sink, shield booster, armour) docked at Dock Nine after the onboarding, with this log. */
function docked(hostileLog: readonly string[], fit: Readonly<Record<string, string>> = { 'weapon-1': AC, 'weapon-2': PL, 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster', 'utility-3': 'module.defence.armour-tile' }): GameState {
  const s = must(content, createNewGame(content), { type: 'SkipTutorial' });
  const modules: Record<string, string> = {};
  const fitted: Record<string, string> = {};
  Object.entries(fit).forEach(([slot, m], i) => {
    modules[`module-instance.${50 + i}`] = m;
    fitted[slot] = `module-instance.${50 + i}`;
  });
  return { ...s, hullId: 'hull.ragline.jackal', shipName: 'Jackal', modules, fit: fitted, fitVersion: s.fitVersion + 1, dockedAt: DOCK, credits: 20_000, hostileLog };
}

describe('the log fills in a real fight', () => {
  it('trading fire with a raider logs its kind on that tick (stepWorld)', () => {
    let s = enterSector(content, must(content, createNewGame(content), { type: 'SkipTutorial' }), SIM_SECTOR, -3500, 600, Math.PI / 2, []);
    s = { ...s, asteroids: [] };
    const lead = postDuel(s, content.enemies.get(SKIRMISHER)!, 'enemy.instance.1');
    s = { ...s, encounter: { ...s.encounter, enemy: lead, nextEnemy: 2 } };
    s = must(content, s, { type: 'SelectTarget', target: lead.id });
    s = must(content, s, { type: 'SetFiring', firing: true });
    expect(s.hostileLog).toEqual([]);
    for (let t = 0; t < 90 && s.hostileLog.length === 0; t++) s = stepWorld(content, s, HOLD).state;
    expect(s.hostileLog).toEqual([SKIRMISHER]);
  });
});

describe('a round (src/domain/sim.ts)', () => {
  it('is refused away from a yard, before the first fight, with nothing in the tier, a bad round number or a fit the ship cannot fly', () => {
    expect(startSimRound(content, { ...docked([GNAT]), dockedAt: null }, 'basic', {}, 0)).toMatchObject({ ok: false, detail: SIM_REFUSALS.undocked });
    expect(startSimRound(content, { ...docked([GNAT]), sectorId: 'sector.kepler.narrow-crossing', dockedAt: 'station.kepler.crossing-customs' }, 'basic', {}, 0)).toMatchObject({ ok: false, detail: SIM_REFUSALS.noYard });
    expect(startSimRound(content, docked([]), 'basic', {}, 0)).toMatchObject({ ok: false, detail: SIM_REFUSALS.locked });
    expect(startSimRound(content, docked([BREAKER]), 'basic', {}, 0)).toMatchObject({ ok: false, code: 'sim-no-opponent' });
    expect(startSimRound(content, docked([GNAT]), 'basic', {}, -1)).toMatchObject({ ok: false, code: 'bad-command' });
    expect(startSimRound(content, docked([GNAT]), 'basic', {}, 0.5)).toMatchObject({ ok: false, code: 'bad-command' });
    expect(startSimRound(content, docked([GNAT]), 'basic', { 'weapon-9': AC }, 0)).toMatchObject({ ok: false, code: 'sim-bad-trial' });
  });

  it('sets up the arena: open Shale with no rocks, full hull and shield, cold, nothing aboard, raids off, the opponent ahead', () => {
    const real = { ...docked([GNAT, CORVETTE]), combat: { hull: 1000, shield: 0, lastHitTick: 0, firing: false }, cargo: { 'resource.ore.ferrite': 5 }, supplies: { 'supply.repair-kit': 2 } } as GameState;
    const r = startSimRound(content, real, 'harder', {}, 3);
    if (!r.ok) throw new Error(r.detail);
    const s = r.value.state;
    const stats = shipStats(content, s);
    expect(s.sectorId).toBe(SIM_SECTOR);
    expect(s.dockedAt).toBeNull();
    expect(s.asteroids).toEqual([]);
    expect(s.combat).toEqual({ hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false });
    expect(s.systems.heat).toBe(0);
    expect([s.cargo, s.supplies, s.hangar, s.colonies, s.expeditions, s.missions.active]).toEqual([{}, {}, [], [], [], {}]);
    expect(s.encounter.nextSpawnTick).toBeNull();
    expect(s.encounter.enemy).toMatchObject({ id: 'enemy.instance.1', def: CORVETTE, mode: 'approach' });
    expect(s.target).toBe('enemy.instance.1');
    expect(s.reputation['faction.helix-consortium']).toBe(-100);
    expect(r.value.foes).toEqual(['enemy.instance.1']);
    expect(s.credits).toBe(real.credits);
    assertInvariants(content, s);
  });

  it('every tier, flown to its end, leaves the real state byte for byte as it was', () => {
    const real = docked([GNAT, SKIRMISHER, CORVETTE, BREAKER]);
    const before = hash(real);
    for (const tier of ['basic', 'harder', 'hardest'] as const) {
      const r = simRoundHeadless(content, real, tier, {}, 1);
      if (!r.ok) throw new Error(r.detail);
      expect(['beaten', 'driven-off', 'lost', 'timeout']).toContain(r.value.outcome);
      expect(r.value.seconds).toBeGreaterThan(0);
      expect(r.value.seconds).toBeLessThanOrEqual(r.value.capSeconds);
    }
    expect(hash(real)).toBe(before);
  });

  it('is deterministic: the same state, tier, trial and round number give the same card', () => {
    const real = docked([GNAT, SKIRMISHER, CORVETTE]);
    const a = simRoundHeadless(content, real, 'harder', {}, 7);
    const b = simRoundHeadless(content, real, 'harder', {}, 7);
    expect(a).toEqual(b);
  });

  it('the card: a Basic gnat is beaten fast; damage per gun adds up to the damage per second; nothing is rewarded', () => {
    const real = docked([GNAT]);
    const r = simRoundHeadless(content, real, 'basic', {}, 0);
    if (!r.ok) throw new Error(r.detail);
    const v = r.value;
    expect(v.outcome).toBe('beaten');
    expect(v.seconds).toBeLessThan(30);
    expect(v.guns.map((g) => g.module)).toEqual([AC, PL]);
    const dealt = v.guns.reduce((n, g) => n + g.damage, 0);
    expect(dealt).toBeGreaterThanOrEqual(content.enemies.get(GNAT)!.hull + content.enemies.get(GNAT)!.shield - 2);
    expect(Math.abs(v.dps - dealt / v.seconds)).toBeLessThanOrEqual(1);
    expect(v.accuracy).not.toBeNull();
    expect(v.powerUsed).toBeLessThanOrEqual(v.powerBudget);
  });

  it('holds raids, salvage finds and rewards off for a whole round, even one that runs to the limit', () => {
    const r = startSimRound(content, docked([GNAT]), 'basic', {}, 2);
    if (!r.ok) throw new Error(r.detail);
    let round = r.value;
    const seen: GameEvent[] = [];
    // Never fire: the round runs to the limit (or the gnat wins); a kill is never paid either way.
    while (round.outcome === null) {
      const out = stepSimRound(content, round, HOLD);
      round = out.round;
      seen.push(...out.events);
    }
    expect(['timeout', 'lost']).toContain(round.outcome);
    expect(seen.filter((e) => e.type.startsWith('Random') || e.type === 'EncounterArmed' || e.type === 'SectorChanged' || e.type === 'Docked')).toEqual([]);
    expect(round.state.credits).toBe(20_000);
    expect(round.state.encounter.nextSpawnTick).toBeNull();
  });

  it('a lost round ends on the hit, before the tow: no docking, no fee, the wreck shown at zero hull', () => {
    const real = docked([GNAT, CORVETTE], { 'weapon-1': AC });
    const r = simRoundHeadless(content, real, 'hardest', {}, 0);
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.outcome).toBe('lost');
    expect(r.value.hullTaken).toBeGreaterThan(0);
    expect(r.value.hullTaken).toBeLessThanOrEqual(r.value.hullMax);
  });

  it('a boss round posts the last boss met at its real stats and ends when its encounter is resolved', () => {
    const real = docked([BREAKER, GNAT]);
    const r = startSimRound(content, real, 'hardest', {}, 0);
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.opponent).toMatchObject({ enemies: [BREAKER], boss: true, capSeconds: 480 });
    expect(r.value.state.encounter.scripted).toEqual([expect.objectContaining({ id: SIM_BOSS_ENCOUNTER, enemy: BREAKER, hullPermille: 1000, sector: SIM_SECTOR })]);
    const full = simRoundHeadless(content, real, 'hardest', {}, 0);
    if (!full.ok) throw new Error(full.detail);
    expect(['beaten', 'lost', 'timeout']).toContain(full.value.outcome);
  });

  it('takes only the fight’s commands; anything else is refused and changes nothing', () => {
    const r = startSimRound(content, docked([GNAT]), 'basic', {}, 0);
    if (!r.ok) throw new Error(r.detail);
    for (const body of [{ type: 'Undock' }, { type: 'BuyModule', module: AC }, { type: 'Dock', station: DOCK }, { type: 'UseSupply', supply: 'supply.repair-kit' }, { type: 'Jump', gate: 'gate.x' }, { type: 'SkipTutorial' }] as const) {
      expect(simCommand(content, r.value, cmd(body as never))).toMatchObject({ ok: false, code: 'sim-open' });
    }
    const fire = simCommand(content, r.value, cmd({ type: 'SetFiring', firing: true }));
    expect(fire.ok && fire.value.round.state.combat.firing).toBe(true);
  });
});

describe('a trial fit: flown, never bought', () => {
  it('is checked like Install (slot, size, sold here or owned, power), not by price', () => {
    const real = docked([GNAT]);
    expect(trialBlocker(content, real, { 'weapon-2': ION })).toBeNull();
    expect(trialBlocker(content, { ...real, credits: 0 }, { 'weapon-2': ION })).toBeNull();
    expect(trialBlocker(content, real, { 'weapon-9': ION })).toBe('No slot weapon-9 on this ship');
    expect(trialBlocker(content, real, { 'utility-1': ION })).toMatch(/needs a weapon slot/);
    expect(trialBlocker(content, real, { 'weapon-2': 'module.weapon.nope' })).toBe('Unknown module');
    expect(trialBlocker(content, real, { 'weapon-2': MISSILES })).toMatch(/not sold here/);
  });

  it('flies the trial module in the copy only; afterwards Buy & fit is the ordinary quote through the real commands', () => {
    const real = docked([GNAT, SKIRMISHER]);
    const before = hash(real);
    const r = simRoundHeadless(content, real, 'harder', { 'weapon-2': ION }, 0);
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.guns.map((g) => [g.slot, g.module])).toEqual([['weapon-1', AC], ['weapon-2', ION]]);
    expect(r.value.guns[1]!.damage).toBeGreaterThan(0);
    expect(hash(real)).toBe(before);
    // The card's Buy & fit: the Workshop's own offer, at its quote.
    const card = selectSimCard(content, real, r.value, null);
    const offer = selectWorkshop(content, real)!.slots.find((s) => s.slot === 'weapon-2')!.offers.find((o) => o.module.id === ION)!;
    expect(card.offer).toEqual({ slot: 'weapon-2', offer });
    const bought = must(content, real, { type: 'BuyModule', module: ION });
    const instance = Object.keys(bought.modules).find((k) => bought.modules[k] === ION && !(k in real.modules))!;
    const fitted = must(content, bought, { type: 'Install', slot: 'weapon-2', instance, expectedFitVersion: bought.fitVersion });
    expect(real.credits - fitted.credits).toBe(offer.price);
    expect(fitted.modules[fitted.fit['weapon-2']!]).toBe(ION);
  });

  it('a missile rack’s damage is counted to its rack', () => {
    const real = { ...docked([SKIRMISHER]), modules: { ...docked([]).modules, 'module-instance.90': MISSILES } };
    const r = simRoundHeadless(content, real, 'basic', { 'weapon-2': MISSILES }, 0);
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.guns[1]).toMatchObject({ slot: 'weapon-2', module: MISSILES });
    expect(r.value.guns[1]!.damage).toBeGreaterThan(0);
  });
});

describe('the application hosts a round as a second state (src/application/game.ts)', () => {
  it('refuses real commands while a round runs, flies the arena, pauses the real world, and keeps the card', () => {
    const real = docked([GNAT, SKIRMISHER]);
    const before = hash(real);
    const game = new Game(content, real, 't');
    const realEvents: GameEvent[] = [];
    const flown: GameEvent[] = [];
    const rejected: string[] = [];
    game.subscribe((e) => realEvents.push(...e));
    game.flight.subscribe((e) => flown.push(...e));
    game.onRejected((code) => rejected.push(code));
    const changes: string[] = [];
    game.onSim((c) => changes.push(c.kind));

    expect(game.openSim('basic').ok).toBe(true);
    expect(game.simOpen).toBe(true);
    expect(game.flight.state.sectorId).toBe(SIM_SECTOR);
    expect(game.state).toBe(real);
    expect(game.openSim('harder')).toMatchObject({ ok: false, code: 'sim-open' });
    for (const body of [{ type: 'Undock' }, { type: 'BuyModule', module: ION }, { type: 'Sell', resource: 'resource.ore.ferrite', units: 1, quoteVersion: 1 }] as const) {
      expect(game.dispatch(body as never)).toMatchObject({ ok: false, code: 'sim-open', detail: 'Leave the sim first' });
    }
    expect(rejected.filter((c) => c === 'sim-open')).toHaveLength(4);
    expect(game.dispatch({ type: 'SetFiring', firing: true }).ok).toBe(true);
    expect(game.flight.state.combat.firing).toBe(true);
    // (One second: the gnat is inside the guns' reach from the start, M7-COMBAT-PROJECTILES, and falls in about 1.5 s.)
    for (let t = 0; t < 30; t++) game.step(HOLD);
    expect(game.flight.state.tick).toBe(30);
    expect(game.state).toBe(real);
    expect(realEvents).toEqual([]);
    expect(flown.length).toBeGreaterThan(0);

    game.stopSim();
    expect(game.simOpen).toBe(false);
    expect(changes).toEqual(['opened', 'ended', 'closed']);
    expect(game.simReport?.result.outcome).toMatch(/stopped|beaten/);
    expect(game.simReport?.previous).toBeNull();
    expect(hash(game.state)).toBe(before);
    expect(game.flight.state).toBe(game.state);

    // A second round against the same opponent: the card compares with the first.
    const first = game.simReport!.result;
    expect(game.openSim('basic').ok).toBe(true);
    // Not fired on: it runs to the 3:00 limit, then the arena holds 1.5 s before it closes.
    for (let t = 0; t < 30 * 200 && game.simOpen; t++) game.step(HOLD);
    expect(game.simOpen).toBe(false);
    expect(game.simReport!.previous).toEqual(first);
    expect(hash(game.state)).toBe(before);
    // The real game works again.
    expect(game.dispatch({ type: 'Undock' }).ok).toBe(true);
  });

  it('a round that ends by itself holds the arena a moment, then closes', () => {
    const game = new Game(content, docked([GNAT]), 't');
    const changes: string[] = [];
    game.onSim((c) => changes.push(c.kind));
    game.openSim('basic');
    game.dispatch({ type: 'SetFiring', firing: true });
    let steps = 0;
    while (game.simRound?.outcome == null && steps < 3000) {
      const s = game.flight.state;
      const e = s.encounter.enemy;
      game.step(e ? { thrust: { x: Math.sign(e.x - s.ship.x) * 0.2, y: 0 }, brake: true } : HOLD);
      steps++;
    }
    expect(game.simRound?.outcome).toBe('beaten');
    expect(changes).toEqual(['opened', 'ended']);
    for (let t = 0; t < 44; t++) game.step(HOLD);
    expect(game.simOpen).toBe(true);
    game.step(HOLD);
    expect(changes).toEqual(['opened', 'ended', 'closed']);
  });
});

describe('the Workshop’s words and lesson (src/application/sim-view.ts)', () => {
  it('the SIM button shows only at a yard; locked before the first fight', () => {
    expect(selectSim(content, docked([GNAT]), {})).toMatchObject({ here: true, blocked: null });
    expect(selectSim(content, docked([]), {})).toMatchObject({ here: true, blocked: SIM_REFUSALS.locked });
    expect(selectSim(content, { ...docked([GNAT]), sectorId: 'sector.kepler.narrow-crossing', dockedAt: 'station.kepler.crossing-customs' }, {}).here).toBe(false);
    const v = selectSim(content, docked([BREAKER]), { 'weapon-2': ION });
    expect(v.tiers.map((t) => [t.label, t.sub, t.limit])).toEqual([['Basic', 'Not in the log yet', '3:00 limit'], ['Harder', 'Not in the log yet', '3:00 limit'], ['Hardest', 'Breaker', '8:00 limit']]);
    expect(v.trial).toMatchObject({ slot: 'weapon-2', module: ION, blocked: null });
  });

  it('words a line-up, a clock and the change since the last round', () => {
    expect(lineup(content, [GNAT])).toBe(content.enemies.get(GNAT)!.name);
    expect(lineup(content, [CORVETTE, CORVETTE])).toMatch(/ ×2$/);
    expect(lineup(content, [CORVETTE, SKIRMISHER])).toContain(' and ');
    expect(clock(83.9)).toBe('1:23');
    // PIP's round lines on the toast: "Sim over" fits whole; the Hardest line keeps its point, not just "Hardest".
    expect(toastShort(SIM_PIP.over)).toBe('Sim over. The damage was imaginary');
    expect(SIM_HARDEST_TOAST.length).toBeLessThanOrEqual(TOAST_MAX);
    expect(SIM_PIP.hardest.startsWith(SIM_HARDEST_TOAST)).toBe(true);
    const a = { outcome: 'beaten', seconds: 40, shieldTaken: 30, hullTaken: 10, dps: 20 } as SimResult;
    expect(sinceLast(a, null)).toBeNull();
    // No rolled shots: a gun that fires shots stayed quiet, or the guns are missile racks (the plasma lance fires
    // rolled bolts since M7-COMBAT-PROJECTILES).
    const quiet = { ...a, accuracy: null, guns: [{ slot: 'weapon-1', module: AC, damage: 0 }, { slot: 'weapon-2', module: PL, damage: 0 }], shieldMax: 1, hullMax: 1, peakHeatPercent: 0, lockedSeconds: 0, powerUsed: 0, powerBudget: 1, capSeconds: 180, trial: {}, opponent: { tier: 'basic', enemies: [GNAT], boss: false, capSeconds: 180, key: 'k' } } as SimResult;
    const accuracy = (r: SimResult): string | undefined => selectSimCard(content, docked([GNAT]), r, null).facts.find((f) => f.label === 'Accuracy')?.value;
    expect(accuracy(quiet)).toBe('No shots fired');
    const lance = { slot: 'weapon-2', module: 'module.weapon.plasma-lance-mk1', damage: 0 };
    expect(content.modules.get(lance.module)!.effects.weapon!.cadenceTicks).toBe(1);
    expect(accuracy({ ...quiet, guns: [lance] })).toBe('No shots fired');
    expect(accuracy({ ...quiet, guns: [{ slot: 'weapon-1', module: MISSILES, damage: 0 }] })).toBe('Missiles only: no shots to miss');
    expect(sinceLast({ ...a, seconds: 28, shieldTaken: 10, dps: 26 }, a)).toBe('12 s faster · 20 less damage taken · DPS +6');
    expect(sinceLast({ ...a, outcome: 'timeout' }, a)).toBe('not beaten this time · same damage taken · DPS +0');
  });

  it('PIP’s lesson: due docked at a yard once the log has a fight, pointing at SIM', () => {
    const s = docked([GNAT]);
    expect(lessonsDue(content, s).map((l) => l.id)).toContain('lesson.sim');
    expect(lessonsDue(content, docked([])).map((l) => l.id)).not.toContain('lesson.sim');
    expect(lessonsDue(content, { ...s, dockedAt: null }).map((l) => l.id)).not.toContain('lesson.sim');
    const ctx: CoachContext = { panel: 'station', stationTab: 'workshop', menuPage: null, mirrored: false, hints: true };
    const card = selectCoach(content, { ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id).filter((id) => id !== 'lesson.sim') } }, ctx)[0]!;
    expect(card.id).toBe('lesson.sim');
    expect(card.text).toBe('Tap [[SIM]] to test this fit against ships you have fought.');
    expect(card.point).toMatchObject({ kind: 'element', selectors: ['#btn-sim:not([disabled])'] });
  });
});

describe('save schema 30: PIP’s log of hostiles fought', () => {
  const FIXTURE = 'tests/fixtures/save-v29-jackal-dock-nine-breaker-beaten-comet-maw-phase-two.json';

  it('a v29 save written by the b73f407 build starts the log with the scripted hostiles it shows were met', () => {
    const text = readFileSync(FIXTURE, 'utf8').trim();
    const raw = JSON.parse((JSON.parse(text) as { payload: string }).payload) as GameState;
    expect(raw.schemaVersion).toBe(29);
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    const s = d.value.state;
    expect(SAVE_SCHEMA_VERSION).toBe(39);
    expect(s.schemaVersion).toBe(39);
    // The Maw fought into its second phase (missions first), then Kade's Breaker beaten (a conversation's choice). The
    // marked Jackal was stood down, never met; ordinary raiders were never recorded by kind and start from the next fight.
    expect(s.hostileLog).toEqual(['enemy.creature.comet-maw', BREAKER]);
    // Nothing else changes. (On disk a rock list is a list of changes to the generated field, schema 24, so the rocks are
    // compared as loaded, against the same save's rocks loaded again below.)
    // The Ninth (M7-SANCTUM-01) is added on load: its empty market, and the flag mission 3.2's reward now gives.
    // So is Gatewatch (M8-WORLD-TERMINUS): its market opens at the stock it lists.
    const { 'station.drift.ninth': ninthMarket, 'station.red-meridian.charter-ring': charterMarket, 'station.red-meridian.den': denMarket, 'station.terminus.gatewatch': gatewatchMarket, ...loadedMarkets } = s.markets;
    expect(ninthMarket).toEqual({ version: 1, stock: {} });
    // Red Meridian (M8-WORLD-RED): the Charter Ring's and the Den's markets, and Helix Gate's capital sections, join at their
    // listed stock.
    expect([charterMarket?.version, denMarket?.version]).toEqual([1, 1]);
    const helixGate = loadedMarkets['station.kepler.helix-gate']!;
    expect(helixGate.stock['resource.capital-section']).toBe(40);
    const helixStock = Object.fromEntries(Object.entries(helixGate.stock).filter(([r]) => r !== 'resource.capital-section'));
    // The early side quests (M8-SIDE-EARLY-1): copper wire at Dock Nine and the Foundry Exchange, and Crown Watch's bell
    // crates, join at their listed stock; so do Farwatch Lab's relic specimens (the Collector's Eye, M8-ENDGAME C2).
    const SIDE_AT: Readonly<Record<string, string>> = { 'station.anchor.dock-nine': 'resource.copper-wire', 'station.cinder.foundry-exchange': 'resource.copper-wire', 'station.kepler.crown-watch': 'resource.bell-crate', 'station.nacre.farwatch-lab': 'resource.relic-specimen' };
    const listed = (station: string, r: string): number => [...content.sectors.values()].flatMap((x) => x.stations).find((t) => t.id === station)!.market[r]!.stock;
    const sideMarkets = Object.fromEntries(
      Object.entries(loadedMarkets).map(([id, m]) => {
        const r = SIDE_AT[id];
        if (r === undefined) return [id, m];
        expect(m.stock[r], id).toBe(listed(id, r));
        return [id, { ...m, stock: Object.fromEntries(Object.entries(m.stock).filter(([k]) => k !== r)) }];
      }),
    );
    const markets = { ...sideMarkets, 'station.kepler.helix-gate': { ...helixGate, stock: helixStock } };
    const gatewatch = content.sectors.get('sector.terminus.broken-gate')!.stations[0]!;
    expect(gatewatchMarket).toEqual({ version: 1, stock: Object.fromEntries(Object.entries(gatewatch.market).map(([r, m]) => [r, m.stock])) });
    const { 'seen.station.drift.ninth': charted, ...flags } = s.flags;
    expect(charted).toBe(s.flags['jackal.done'] === true ? true : undefined);
    expect(s.ship.spin).toBe(0); // v32: at rest (a v29 save never held a turn rate)
    expect(s.hangar.every((sh) => Object.keys(sh.fireModes).length === 0)).toBe(true); // v32: no mode chosen
    expect({ ...s, docking: undefined, schemaVersion: 29, alliedWing: undefined, legacy: undefined, electives: undefined, livery: undefined, pilot: { ...s.pilot, title: undefined, decal: undefined }, hostileLog: undefined, fireModes: undefined, ship: { ...s.ship, spin: undefined }, hangar: s.hangar.map((sh) => ({ ...sh, fireModes: undefined, livery: undefined })), systems: { ...s.systems, sigils: undefined, racks: undefined, pilotFire: undefined, volley: undefined, cradle: undefined, shots: undefined, nextShot: undefined }, asteroids: [], markets, flags }).toEqual({ ...raw, hostileLog: undefined, asteroids: [] });
    assertInvariants(content, s);
    const back = decodeSave(encodeSave(s, 9, 2, content), content);
    expect(back.ok && back.value.state).toEqual(s);
    // The sim is open at Dock Nine: Hardest is the Breaker, Basic and Harder wait for an ordinary fight.
    expect(selectSim(content, s, {}).tiers.map((t) => t.sub)).toEqual(['Not in the log yet', 'Not in the log yet', 'Breaker']);
  });

  it('refuses a log with an id twice or too long, and drops ids content no longer has', () => {
    const s = docked([GNAT]);
    const forged = (log: unknown): string => encodeSave({ ...s, hostileLog: log } as GameState, 1, 1);
    expect(decodeSave(forged([GNAT, GNAT]), content).ok).toBe(false);
    expect(decodeSave(forged(Array.from({ length: 65 }, (_, i) => `x.${i}`)), content).ok).toBe(false);
    expect(decodeSave(forged(['']), content).ok).toBe(false);
    const gone = decodeSave(forged([GNAT, 'enemy.gone']), content);
    expect(gone.ok && gone.value.state.hostileLog).toEqual([GNAT]);
  });
});
