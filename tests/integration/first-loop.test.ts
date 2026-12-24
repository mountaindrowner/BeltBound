import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand, miningBlocker } from '../../src/domain/commands.ts';
import { quoteBuy, quoteSell, unitBuyPrice, unitSellPrice } from '../../src/domain/market.ts';
import { createNewGame, liftedRocks } from '../../src/domain/new-game.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import { cargoUsed, type GameEvent, type GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { assertInvariants, cmd, flyTo, must, pastTranslator, rawContent, steps, totalOre } from './helpers.ts';

const content = bundledContent();
const sector = content.sectors.get('sector.anchor.dock-nine')!;
const dock = sector.stations[0]!;
const brrk = sector.contacts[0]!;
const FERRITE = 'resource.ferrite-ore';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;

function atFirstRock(): GameState {
  const s0 = createNewGame(content);
  const rock = s0.asteroids[0]!;
  const s1 = must(content, s0, { type: 'SelectTarget', target: rock.id });
  return flyTo(content, s1, rock.x, rock.y, rock.radius + 40);
}

function minedAndDocked(): GameState {
  let s = must(content, atFirstRock(), { type: 'StartMining' });
  s = steps(content, s, HOLD, 30 * 12);
  s = must(content, s, { type: 'SelectTarget', target: dock.id });
  s = flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20);
  return must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
}

describe('content', () => {
  it('loads, cross-validates and matches the M1 starting brief', () => {
    const s = createNewGame(content);
    expect(s.credits).toBe(900);
    expect(shipStats(content, s)).toMatchObject({ cargoCapacity: 50, powerBudget: 40, powerUsed: 22, miningRateMilli: 2000, hullMax: 130, shieldMax: 60, weapon: { dps: 16 } });
    expect(s.combat).toEqual({ hull: 130_000, shield: 60_000, lastHitTick: 0, firing: false });
    // Base 9, chapter 3 licences add nickel, volatile ice and alloy plates; the Drift adds carbon and quartz; Pale adds xenon;
    // chapter 5's mechanics (M4-15b) add comet specimens and the seven intermediates of the ship-building chain (wire, composite,
    // lattice, circuits, cores, chassis, coils); Nacre (M4-17a) and chapter 6 (M4-17b) add biomass, chitin, relic fragments,
    // bio-gel, adaptive plates, relic cores, research samples and the Farwatch probe (quest cargo).
    // M6-FAUNA-MIMIC: lure ore, from a glintback's gut. Red Meridian (M8-WORLD-RED): tungsten ore, armour tiles, capital
    // sections and the Lantern Row lifepod (quest cargo). M8-WORLD-TERMINUS: exotic matter and the phase matrix.
    // M8-SIDE-EARLY-1: Agnes Tull's lifepod and the Quor bell crates (quest cargo). M8-ENDGAME C2: the Choir's winter
    // stock (quest cargo) and relic specimens.
    expect(content.resources.size).toBe(32 + 4 + 2 + 2 + 2);
    // M4-13: 18 standard modules, and three editions each of the six guns, the shield booster and the armour tile.
    // M7-SIGILS-01: the four sigils load as modules. M8-WORLD-TERMINUS: the exotic cutter. M8-SIDE-EARLY-1: three side
    // quest rewards (Cargo rack Mk II, Foundry beam, Quiet drive). M8-ENDGAME C2: the Collector's eye. M8-ENDGAME B2: the
    // four legacy modules (legacy core, resonance cutter, Meridian plating, lattice booster), made from yard plans.
    expect(content.modules.size).toBe(18 + 8 * 3 + 4 + 1 + 3 + 1 + 4);
    // M7-STATION-PILOT: Dock Nine rebuilt as a port lifted the few generated rocks in its approaches out of the field.
    expect(s.asteroids.length + liftedRocks(content, sector.id).length).toBe(sector.fixedAsteroids.length + sector.field.count + sector.field.clusters.reduce((n, c) => n + c.count, 0));
    expect(liftedRocks(content, sector.id).length).toBeLessThanOrEqual(8);
    expect(createNewGame(content)).toEqual(s);
  });

  it('rejects broken content with every problem listed', () => {
    const bad = {
      resources: { resources: [{ id: 'resource.a', name: 'A', referencePrice: 5, hardnessPermille: 1000, protected: false, kind: 'raw', asteroidSprite: 'asteroid.ferrite' }] },
      modules: { modules: [] },
      hulls: { hulls: [{ id: 'hull.x.y', name: 'Y', manufacturer: 'm', role: 'common', class: 'S', sprite: 's', price: 1, description: 'd', collisionRadius: 5, base: { cargo: 1, power: 1, hull: 10, shield: 0, speed: 100 }, slots: [{ id: 'mining-1', type: 'mining' }] }] },
      sectors: { sectors: [] },
      dialogues: [{ id: 'dialogue.d', start: 'a', nodes: { a: { speaker: 'S', text: 't', choices: [{ id: 'c', text: 't', next: 'missing', effects: [] }] }, orphan: { speaker: 'S', text: 't', choices: [{ id: 'c', text: 't', next: 'a', effects: [] }] } } }],
      buildings: { buildings: [] },
      drones: { drones: [] },
      enemies: { enemies: [] },
      contracts: { templates: [] },
      factions: { factions: [] },
      languages: { ranks: [{ id: 'unfamiliar', name: 'U', phrases: 0 }, { id: 'conversational', name: 'C', phrases: 3 }, { id: 'fluent', name: 'F', phrases: 7 }, { id: 'specialist', name: 'S', phrases: 12 }], languages: [], utterances: [] },
      fleet: {commandPointsByChapter: [1, 3, 5, 8, 12, 16, 22, 28], 'commandCost': {'S': 1, 'M': 2, 'H': 4, 'C': 6}, 'captainFee': {'S': 500, 'M': 1500, 'H': 3000, 'C': 5000}, 'travelSeconds': {'sameSector': 20, 'perGate': 40}, 'unloadSeconds': 6, 'raidWearPermille': 20, 'returnBelowPermille': 300},
      systems: { systems: [], links: [] },
      recipes: { recipes: [{ id: 'recipe.r', name: 'R', machine: 'smelter', seconds: 5, inputs: { 'resource.a': 1 }, outputs: { 'resource.zzz': 1 } }] },
      tutorial: { steps: [{ id: 'move', text: 'm' }] },
      missions: { missions: [] },
      supplies: { supplies: [] },
      newGame: { contentVersion: '0.0.1', credits: 1, sector: 'sector.none', hull: 'hull.x.y', fit: { 'mining-1': 'module.none' } },
      portraits: { note: '', speakers: [{ speaker: 'S', portrait: null, reason: 'a test voice' }] },
      combat: rawContent().combat,
      pilot: rawContent().pilot,
      hullTurning: { note: 't', method: { pivot: 'centre-of-mass' }, hulls: { 'hull.x.y': { lengthPx: 10, pivotAftPx: 4 } } },
    };
    expect(() => loadContent(bad)).toThrow(/no building provides machine "smelter"[\s\S]*unknown resource\.zzz[\s\S]*missing node "missing"[\s\S]*unreachable[\s\S]*can never end[\s\S]*unknown sector\.none[\s\S]*unknown module\.none[\s\S]*last step/);
  });
});

describe('mining', () => {
  it('extracts whole units at ~2/s into cargo, conserving ore exactly', () => {
    const start = must(content, atFirstRock(), { type: 'StartMining' });
    const events: GameEvent[] = [];
    const after = steps(content, start, HOLD, 300, events); // 10 seconds
    const mined = after.cargo[FERRITE] ?? 0;
    expect(mined).toBe(20);
    expect(after.asteroids[0]!.remaining).toBe(start.asteroids[0]!.initialYield - 20);
    expect(events.filter((e) => e.type === 'OreExtracted').reduce((n, e) => n + (e.type === 'OreExtracted' ? e.units : 0), 0)).toBe(20);
    assertInvariants(content, after);
  });

  it('gives the same ore regardless of pauses between ticks, and none from idle ticks after stopping', () => {
    let s = must(content, atFirstRock(), { type: 'StartMining' });
    s = steps(content, s, HOLD, 14); // just before the first unit (15 ticks)
    expect(cargoUsed(s.cargo)).toBe(0);
    s = must(content, s, { type: 'StopMining' });
    s = steps(content, s, HOLD, 100);
    expect(cargoUsed(s.cargo)).toBe(0);
    // Restarting begins a fresh quantum: stop/start cannot be used to bank partial progress into free ore.
    s = must(content, s, { type: 'StartMining' });
    s = steps(content, s, HOLD, 14);
    expect(cargoUsed(s.cargo)).toBe(0);
    s = steps(content, s, HOLD, 1);
    expect(cargoUsed(s.cargo)).toBe(1);
  });

  it('stops with a reason when the hold fills, the rock empties, or the ship leaves range', () => {
    const rockId = atFirstRock().asteroids[0]!.id;
    // Depletion: 60 units in the first rock, hold is 50 -> cargo fills first.
    const events: GameEvent[] = [];
    let s = steps(content, must(content, atFirstRock(), { type: 'StartMining' }), HOLD, 30 * 40, events);
    expect(cargoUsed(s.cargo)).toBe(50);
    expect(s.mining.active).toBe(false);
    expect(events.some((e) => e.type === 'MiningStopped' && e.reason === 'cargo-full')).toBe(true);
    expect(miningBlocker(content, s)).toBe('cargo-full');
    expect(applyCommand(content, s, cmd({ type: 'StartMining' }))).toMatchObject({ ok: false, code: 'cargo-full' });

    // Out of range: thrust away while mining.
    const ev2: GameEvent[] = [];
    let t = must(content, atFirstRock(), { type: 'StartMining' });
    t = steps(content, t, { thrust: { x: -1, y: 0 }, brake: false }, 30 * 6, ev2);
    expect(t.mining.active).toBe(false);
    expect(ev2.some((e) => e.type === 'MiningStopped' && e.reason === 'out-of-range')).toBe(true);

    // Depletion: empty the hold by selling, come back and finish the rock.
    s = must(content, s, { type: 'SelectTarget', target: dock.id });
    s = flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20);
    s = must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    s = must(content, s, { type: 'SellAll', quoteVersion: s.markets[dock.id]!.version });
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    s = must(content, s, { type: 'SelectTarget', target: rockId });
    const rock = s.asteroids[0]!;
    s = flyTo(content, s, rock.x, rock.y, rock.radius + 40);
    const ev3: GameEvent[] = [];
    s = steps(content, must(content, s, { type: 'StartMining' }), HOLD, 30 * 10, ev3);
    expect(s.asteroids[0]!.remaining).toBe(0);
    expect(s.cargo[FERRITE]).toBe(10);
    expect(s.target).toBeNull();
    expect(ev3.some((e) => e.type === 'MiningStopped' && e.reason === 'depleted')).toBe(true);
    // A mined-out rock no longer blocks flight and cannot be selected.
    expect(applyCommand(content, s, cmd({ type: 'SelectTarget', target: rockId }))).toMatchObject({ ok: false, code: 'unknown-target' });
    assertInvariants(content, s);
  });
});

describe('market', () => {
  const ferrite = content.resources.get(FERRITE)!;
  const entry = dock.market[FERRITE]!;

  it('pays about the reference price and moves with stock', () => {
    expect(quoteSell(ferrite, entry, 40).total).toBeGreaterThan(440);
    expect(quoteSell(ferrite, entry, 40).total).toBeLessThan(540);
    expect(unitSellPrice(ferrite, entry.target, 0)).toBeGreaterThan(unitSellPrice(ferrite, entry.target, entry.target * 2));
  });

  it('always keeps a positive spread: no buy/sell cycle at one station can profit', () => {
    // Every good the station lists (goods it does not trade have no price here).
    for (const r of Object.keys(dock.market).map((id) => content.resources.get(id)!)) {
      const e = dock.market[r.id]!;
      for (let stock = 0; stock <= e.target * 3; stock += 7) {
        // Buying a unit at `stock` leaves stock-1; selling it back pays the price at stock-1.
        if (stock > 0) expect(unitBuyPrice(r, e.target, stock), `${r.id}@${stock}`).toBeGreaterThan(unitSellPrice(r, e.target, stock - 1));
      }
      const buy = quoteBuy(r, e, 30);
      const sellBack = quoteSell(r, { target: e.target, stock: buy.stockAfter }, buy.units);
      expect(sellBack.total).toBeLessThan(buy.total);
    }
  });

  it('sells exactly once: replays, stale quotes and bad quantities change nothing', () => {
    const docked = minedAndDocked();
    const held = docked.cargo[FERRITE]!;
    expect(held).toBe(24);
    const version = docked.markets[dock.id]!.version;
    const expected = quoteSell(ferrite, { target: entry.target, stock: docked.markets[dock.id]!.stock[FERRITE]! }, held).total;

    const sell = cmd({ type: 'Sell', resource: FERRITE, units: held, quoteVersion: version }, 'sale-1');
    const first = applyCommand(content, docked, sell);
    if (!first.ok) throw new Error(first.detail);
    const sold = first.value.state;
    expect(sold.credits).toBe(900 + expected);
    expect(sold.cargo[FERRITE]).toBeUndefined();
    expect(sold.markets[dock.id]!.stock[FERRITE]).toBe(docked.markets[dock.id]!.stock[FERRITE]! + held);

    // Same command id again (double tap, retry after a crash): no second payment.
    const replay = applyCommand(content, sold, sell);
    expect(replay).toMatchObject({ ok: true, value: { duplicate: true } });
    if (replay.ok) expect(replay.value.state).toBe(sold);

    // A different command with the old quote version is refused.
    expect(applyCommand(content, sold, cmd({ type: 'Sell', resource: FERRITE, units: 1, quoteVersion: version }))).toMatchObject({ ok: false, code: 'stale-quote' });
    for (const units of [0, -3, 1.5, Number.NaN, 9999]) {
      const r = applyCommand(content, docked, cmd({ type: 'Sell', resource: FERRITE, units, quoteVersion: version }));
      expect(r.ok, String(units)).toBe(false);
    }
    expect(applyCommand(content, createNewGame(content), cmd({ type: 'SellAll', quoteVersion: 1 }))).toMatchObject({ ok: false, code: 'not-docked' });
    assertInvariants(content, sold);
  });

  it('buys with stock, credit and cargo limits', () => {
    let s = minedAndDocked();
    s = { ...must(content, s, { type: 'SellAll', quoteVersion: s.markets[dock.id]!.version }), credits: 5000 };
    const v = s.markets[dock.id]!.version;
    const copper = 'resource.copper-ore';
    expect(applyCommand(content, s, cmd({ type: 'Buy', resource: copper, units: 51, quoteVersion: v }))).toMatchObject({ ok: false, code: 'cargo-full' });
    expect(applyCommand(content, s, cmd({ type: 'Buy', resource: copper, units: 151, quoteVersion: v }))).toMatchObject({ ok: false, code: 'insufficient-stock' });
    const before = s.credits;
    s = must(content, s, { type: 'Buy', resource: copper, units: 10, quoteVersion: v });
    expect(s.cargo[copper]).toBe(10);
    expect(before - s.credits).toBe(quoteBuy(content.resources.get(copper)!, dock.market[copper]!, 10).total);
    const poor = { ...s, credits: 3 };
    expect(applyCommand(content, poor, cmd({ type: 'Buy', resource: copper, units: 1, quoteVersion: s.markets[dock.id]!.version }))).toMatchObject({ ok: false, code: 'insufficient-credits' });
  });
});

describe('fitting', () => {
  it('buys, snaps on and changes real capabilities; refuses invalid fits atomically', () => {
    let s = minedAndDocked();
    s = must(content, s, { type: 'SellAll', quoteVersion: s.markets[dock.id]!.version });
    const credits = s.credits;
    s = must(content, s, { type: 'BuyModule', module: 'module.utility.cargo-rack' });
    expect(s.credits).toBe(credits - 450);
    const rack = Object.keys(s.modules).find((i) => s.modules[i] === 'module.utility.cargo-rack')!;

    expect(applyCommand(content, s, cmd({ type: 'Install', slot: 'mining-1', instance: rack, expectedFitVersion: s.fitVersion }))).toMatchObject({ ok: false, code: 'wrong-slot' });
    expect(applyCommand(content, s, cmd({ type: 'Install', slot: 'utility-1', instance: rack, expectedFitVersion: s.fitVersion + 5 }))).toMatchObject({ ok: false, code: 'stale-fit' });
    expect(applyCommand(content, s, cmd({ type: 'Install', slot: 'utility-1', instance: 'module-instance.999', expectedFitVersion: s.fitVersion }))).toMatchObject({ ok: false, code: 'not-owned' });

    s = must(content, s, { type: 'Install', slot: 'utility-1', instance: rack, expectedFitVersion: s.fitVersion });
    expect(shipStats(content, s)).toMatchObject({ cargoCapacity: 70, speedPercent: 95 });
    expect(applyCommand(content, s, cmd({ type: 'Install', slot: 'utility-2', instance: rack, expectedFitVersion: s.fitVersion }))).toMatchObject({ ok: false, code: 'already-fitted' });

    // Power: Mk II laser (18) + autocannon (10) + tuning (10) = 38 of 40; the rack is free.
    s = { ...s, credits: 5000 };
    for (const m of ['module.mining.laser-mk2', 'module.utility.thruster-tune', 'module.utility.survey-scanner']) s = must(content, s, { type: 'BuyModule', module: m });
    const inst = (def: string): string => Object.keys(s.modules).find((i) => s.modules[i] === def)!;
    s = must(content, s, { type: 'Install', slot: 'mining-1', instance: inst('module.mining.laser-mk2'), expectedFitVersion: s.fitVersion });
    expect(shipStats(content, s).miningRateMilli).toBe(3000);
    expect(Object.values(s.fit)).not.toContain(inst('module.mining.laser-mk1')); // swapped out to storage, still owned
    expect(s.modules[inst('module.mining.laser-mk1')]).toBe('module.mining.laser-mk1');
    s = must(content, s, { type: 'Install', slot: 'utility-2', instance: inst('module.utility.thruster-tune'), expectedFitVersion: s.fitVersion });
    expect(shipStats(content, s)).toMatchObject({ powerUsed: 38, speedPercent: 107 });
    // The scanner (8) would take it to 46: refused, nothing changes.
    const scanner = inst('module.utility.survey-scanner');
    expect(applyCommand(content, s, cmd({ type: 'Install', slot: 'utility-1', instance: scanner, expectedFitVersion: s.fitVersion }))).toMatchObject({ ok: false, code: 'power-deficit' });

    // A hold holding more than the hull alone can carry blocks removing the rack.
    const loaded = { ...s, cargo: { [FERRITE]: 60 } };
    expect(applyCommand(content, loaded, cmd({ type: 'Uninstall', slot: 'utility-1', expectedFitVersion: loaded.fitVersion }))).toMatchObject({ ok: false, code: 'cargo-over-capacity' });
    s = must(content, s, { type: 'Uninstall', slot: 'utility-1', expectedFitVersion: s.fitVersion });
    expect(shipStats(content, s).cargoCapacity).toBe(50);
    assertInvariants(content, s);

    const broke = applyCommand(content, { ...s, credits: 10 }, cmd({ type: 'BuyModule', module: 'module.utility.cargo-rack' }));
    expect(broke).toMatchObject({ ok: false, code: 'insufficient-credits' });
    expect(applyCommand(content, must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' }), cmd({ type: 'BuyModule', module: 'module.utility.cargo-rack' }))).toMatchObject({ ok: false, code: 'not-docked' });
  });

  it('rejects a fit that exceeds reactor power', () => {
    // Give the hull a smaller reactor to exercise the power gate with real modules.
    const small = { ...content, hulls: new Map([...content.hulls].map(([id, h]) => [id, { ...h, base: { ...h.base, power: 20 } }])) };
    let s = minedAndDocked();
    s = { ...s, credits: 5000 };
    s = must(small, s, { type: 'BuyModule', module: 'module.utility.thruster-tune' });
    const tune = Object.keys(s.modules).find((i) => s.modules[i] === 'module.utility.thruster-tune')!;
    const before = s;
    expect(applyCommand(small, s, cmd({ type: 'Install', slot: 'utility-1', instance: tune, expectedFitVersion: s.fitVersion }))).toMatchObject({ ok: false, code: 'power-deficit' });
    expect(s).toBe(before);
  });
});

describe('first contact', () => {
  function atBrrk(): GameState {
    const s = must(content, createNewGame(content), { type: 'SelectTarget', target: brrk.id });
    return flyTo(content, s, brrk.x, brrk.y, brrk.talkRadius - 15);
  }

  it('needs range, pauses the world, pays each node once and remembers the choice', () => {
    expect(applyCommand(content, createNewGame(content), cmd({ type: 'Talk', contact: brrk.id }))).toMatchObject({ ok: false, code: 'out-of-range' });
    let s = must(content, atBrrk(), { type: 'Talk', contact: brrk.id });
    // M5-VOICE-01: first contact opens on the translator that does not work yet; the paid choices come after it.
    expect(s.dialogue).toEqual({ id: brrk.dialogue, node: 'static' });
    const tick = s.tick;
    expect(steps(content, s, { thrust: { x: 1, y: 0 }, brake: false }, 50)).toBe(s); // frozen
    expect(s.tick).toBe(tick);
    expect(applyCommand(content, s, cmd({ type: 'SelectTarget', target: null }))).toMatchObject({ ok: false, code: 'in-dialogue' });
    expect(applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: brrk.dialogue, node: 'hail', choice: 'help-free' }))).toMatchObject({ ok: false, code: 'stale-choice' });
    s = pastTranslator(content, s);
    expect(s.credits).toBe(900);
    expect(s.tick).toBe(tick);

    const choose = cmd({ type: 'ResolveChoice', dialogue: brrk.dialogue, node: 'hail', choice: 'help-free' }, 'choice-1');
    const r = applyCommand(content, s, choose);
    if (!r.ok) throw new Error(r.detail);
    s = r.value.state;
    expect(s.credits).toBe(1050);
    expect(s.reputation['faction.klykk-mutual']).toBe(5);
    expect(s.flags['brrk.helped-free']).toBe(true);
    expect(applyCommand(content, s, choose)).toMatchObject({ ok: true, value: { duplicate: true } });
    expect(applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: brrk.dialogue, node: 'hail', choice: 'help-paid' }))).toMatchObject({ ok: false, code: 'stale-choice' });

    s = must(content, s, { type: 'ResolveChoice', dialogue: brrk.dialogue, node: 'freed-gift', choice: 'next' });
    s = must(content, s, { type: 'ResolveChoice', dialogue: brrk.dialogue, node: 'leads', choice: 'lead-explore' });
    expect(s.dialogue).toBeNull();
    expect(s.flags['lead.explore']).toBe(true);

    // Talking again reopens at the repeat node and can never pay the reward again.
    s = must(content, s, { type: 'Talk', contact: brrk.id });
    expect(s.dialogue?.node).toBe('leads');
    s = must(content, s, { type: 'ResolveChoice', dialogue: brrk.dialogue, node: 'leads', choice: 'lead-mining' });
    expect(s.credits).toBe(1050);
    expect(s.resolvedChoices[`${brrk.dialogue}/hail`]).toBe('help-free');
  });
});

describe('five-minute loop end to end', () => {
  it('fly, mine, dock, sell, fit, talk — tutorial follows real state and finishes', () => {
    const start = createNewGame(content);
    let s = start;
    const seen: number[] = [];
    const track = (): void => {
      if (seen.at(-1) !== s.tutorial.step) seen.push(s.tutorial.step);
    };
    track();
    s = minedAndDocked();
    track();
    expect(content.tutorialSteps[s.tutorial.step]!.id).toBe('sell');
    s = must(content, s, { type: 'SellAll', quoteVersion: s.markets[dock.id]!.version });
    track();
    s = must(content, s, { type: 'BuyModule', module: 'module.utility.cargo-rack' });
    const rack = Object.keys(s.modules).find((i) => s.modules[i] === 'module.utility.cargo-rack')!;
    s = must(content, s, { type: 'Install', slot: 'utility-1', instance: rack, expectedFitVersion: s.fitVersion });
    track();
    expect(content.tutorialSteps[s.tutorial.step]!.id).toBe('talk');
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    s = must(content, s, { type: 'SelectTarget', target: brrk.id });
    s = flyTo(content, s, brrk.x, brrk.y, brrk.talkRadius - 15);
    s = pastTranslator(content, must(content, s, { type: 'Talk', contact: brrk.id }));
    s = must(content, s, { type: 'ResolveChoice', dialogue: brrk.dialogue, node: 'hail', choice: 'help-sandwich' });
    s = must(content, s, { type: 'ResolveChoice', dialogue: brrk.dialogue, node: 'freed-sandwich', choice: 'next' });
    s = must(content, s, { type: 'ResolveChoice', dialogue: brrk.dialogue, node: 'leads', choice: 'lead-upgrades' });
    track();
    // The five-minute onboarding ends here (masterplan §06.3); the claim is taught by chapter 1 missions.
    expect(content.tutorialSteps[s.tutorial.step]!.id).toBe('free');
    // Broken Contract is done and paid once; PIP offers the next activity and Mara's job is in the journal.
    expect(s.missions.completed).toEqual(['mission.ch1.broken-contract']);
    expect(s.supplies['supply.repair-kit']).toBe(1);
    expect(s.missions.pinned).toBe('mission.ch1.empty-rock');
    expect(s.comms).toEqual(['dialogue.pip.next-steps', 'dialogue.mara.hail']);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(totalOre(content, s, start)).toBe(totalOre(content, start, start));
    // Under five minutes of simulated time even with a slow autopilot.
    expect(s.tick / 30).toBeLessThan(300);
    assertInvariants(content, s);
  });

  it('skipping the tutorial keeps every tool available', () => {
    let s = must(content, createNewGame(content), { type: 'SkipTutorial' });
    expect(s.tutorial).toEqual({ step: content.tutorialSteps.length - 1, skipped: true, lessons: [], replay: null });
    s = must(content, s, { type: 'SelectTarget', target: s.asteroids[0]!.id });
    expect(s.target).toBe(s.asteroids[0]!.id);
  });
});

describe('randomised command streams', () => {
  it('never break invariants, mint credits from nothing, or lose ore', () => {
    for (const seed of [11, 404, 2026, 90210]) {
      const rng = new SeededRandom(seed);
      const start = createNewGame(content);
      let s = start;
      const pick = <T>(xs: readonly T[]): T => xs[rng.nextInt(xs.length)]!;
      let earned = 0;
      let spent = 0;
      for (let i = 0; i < 700; i++) {
        const v = s.markets[dock.id]!.version + (rng.nextInt(12) === 0 ? 1 : 0);
        const resources = [...content.resources.keys(), 'resource.nonsense'];
        const instances = [...Object.keys(s.modules), 'module-instance.404'];
        const body = pick([
          { type: 'SelectTarget', target: pick([...s.asteroids.map((a) => a.id), dock.id, brrk.id, 'asteroid.zzz', null]) },
          { type: 'StartMining' },
          { type: 'StopMining' },
          { type: 'Dock', station: pick([dock.id, 'station.none']) },
          { type: 'Undock' },
          { type: 'Sell', resource: pick(resources), units: pick([1, 5, 50, 0, -1, 2.5]), quoteVersion: v },
          { type: 'SellAll', quoteVersion: v },
          { type: 'Buy', resource: pick(resources), units: pick([1, 8, 40, 500]), quoteVersion: v },
          { type: 'BuyModule', module: pick([...content.modules.keys(), 'module.none']) },
          { type: 'Install', slot: pick(['mining-1', 'weapon-1', 'utility-1', 'utility-2', 'nope-1']), instance: pick(instances), expectedFitVersion: s.fitVersion + (rng.nextInt(10) === 0 ? 1 : 0) },
          { type: 'Uninstall', slot: pick(['mining-1', 'utility-1', 'utility-2']), expectedFitVersion: s.fitVersion },
          { type: 'Talk', contact: brrk.id },
          // The translator introduction (M5-VOICE-01) comes first, so its nodes and replies are in the mix too.
          { type: 'ResolveChoice', dialogue: brrk.dialogue, node: pick(['static', 'pip-fix', 'booting', 'mostly', 'hail', 'leads', 'freed-paid']), choice: pick(['ask-pip', 'smack', 'working', 'go-on', 'help-paid', 'next', 'lead-mining', 'zzz']) },
        ] as const);
        const before = s;
        const r = applyCommand(content, s, cmd(body as Parameters<typeof cmd>[0]));
        if (r.ok) {
          s = r.value.state;
          for (const e of r.value.events) {
            if (e.type === 'Sold') earned += e.credits;
            if (e.type === 'Bought' || e.type === 'ModuleBought') spent += e.credits;
          }
        } else {
          expect(s).toBe(before);
        }
        // Wander: fly at a random nearby point of interest for a while.
        const goal = pick([s.asteroids[rng.nextInt(4)]!, dock, brrk]);
        const dx = goal.x - s.ship.x;
        const dy = goal.y - s.ship.y;
        const d = Math.hypot(dx, dy) || 1;
        s = steps(content, s, { thrust: { x: dx / d, y: dy / d }, brake: rng.nextInt(5) === 0 }, 1 + rng.nextInt(40));
        assertInvariants(content, s);
      }
      // Credits only come from sales and the one-off dialogue reward (max 250).
      const dialogueReward = s.credits - (900 + earned - spent);
      expect([0, 100, 150, 250]).toContain(dialogueReward);
      expect(totalOre(content, s, start)).toBe(totalOre(content, start, start));
    }
  });
});
