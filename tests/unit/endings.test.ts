import { describe, expect, it } from 'vitest';
import { selectTrade } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import type { RandomEncounterDef, SectorDef, StationDef } from '../../src/domain/content-types.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { refreshBoardOnDock } from '../../src/domain/contracts.ts';
import { BASE_BUY_MARKUP, buyMarkupPermille, contractPayPermille, encounterWeightPermille, endingOf, raidIntervalPermille } from '../../src/domain/endings.ts';
import { unitBuyPrice } from '../../src/domain/market.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { entryWeight } from '../../src/domain/random-encounters.ts';
import { raidIntervalTicks } from '../../src/domain/reputation.ts';
import type { GameState } from '../../src/domain/state.ts';
import { tradeBuyQuote } from '../../src/domain/trade.ts';
import { cmd, openWorld } from '../integration/helpers.ts';

/**
 * M8-ENGINE: what the ending changes (docs/design/campaign-ch7-8-2026-12.md §4.2; src/domain/endings.ts). Each rule
 * under each ending and with none; a board already made keeps its offers; the buy price a screen shows is the price
 * the Buy command charges, under every ending.
 */

const content = bundledContent();
type Flags = Readonly<Record<string, true>>;
const NONE: Flags = {};
const OPEN: Flags = { 'ending.open': true };
const LICENSE: Flags = { 'ending.license': true };
const SEAL: Flags = { 'ending.seal': true };
const ENDINGS = [['none', NONE], ['open', OPEN], ['license', LICENSE], ['seal', SEAL]] as const;

const fresh = openWorld(createNewGame(content));
const withFlags = (s: GameState, flags: Flags): GameState => ({ ...s, flags: { ...s.flags, ...flags } });
const DOCK9 = content.sectors.get('sector.anchor.dock-nine')!;
const STATION = DOCK9.stations[0]!;
const entry = (kind: RandomEncounterDef['kind'], weight = 10): RandomEncounterDef => ({ id: `random.test.${kind}`, kind, weight } as unknown as RandomEncounterDef);
const sectorIn = (system: string): SectorDef => [...content.sectors.values()].find((s) => s.system === system && s.threat !== null)!;

describe('the ending flag', () => {
  it('reads open, license or seal (open first if more than one is set), null before the decision', () => {
    expect(endingOf({ flags: NONE })).toBeNull();
    expect(endingOf({ flags: OPEN })).toBe('open');
    expect(endingOf({ flags: LICENSE })).toBe('license');
    expect(endingOf({ flags: SEAL })).toBe('seal');
    expect(endingOf({ flags: { ...SEAL, ...OPEN } })).toBe('open');
    expect(endingOf({ flags: { ...SEAL, ...LICENSE } })).toBe('license');
  });
});

describe('each rule, per ending', () => {
  it('buy markup: 1,080 open, 1,120 otherwise (the market\'s own)', () => {
    expect(ENDINGS.map(([, f]) => buyMarkupPermille({ flags: f }))).toEqual([BASE_BUY_MARKUP, 1080, 1120, 1120]);
    expect(BASE_BUY_MARKUP).toBe(1120);
    // The default markup is the old price (ceil(ref * scarcity * 112 / 88): 1,120 / 880 is the same fraction), to the credit, for every good and stock level; open never charges more.
    for (const res of content.resources.values()) {
      for (const stock of [0, 10, 40, 120]) {
        expect(unitBuyPrice(res, 40, stock)).toBe(unitBuyPrice(res, 40, stock, 1120));
        expect(unitBuyPrice(res, 40, stock, 1080)).toBeLessThanOrEqual(unitBuyPrice(res, 40, stock));
      }
    }
    // Open, a station sells for less; license and seal as before.
    const at = (f: Flags): number => tradeBuyQuote(content, withFlags(fresh, f), STATION, 'resource.fuel-cell', 20).total;
    expect(at(OPEN)).toBeLessThan(at(NONE));
    expect(at(LICENSE)).toBe(at(NONE));
    expect(at(SEAL)).toBe(at(NONE));
  });

  it('contract pay: x1.15 under license on new offers, rounded to 10; unchanged otherwise', () => {
    expect(ENDINGS.map(([, f]) => contractPayPermille({ flags: f }))).toEqual([1000, 1000, 1150, 1000]);
    const board = (f: Flags) => refreshBoardOnDock(content, withFlags(fresh, f), STATION).contracts.boards[STATION.id]!.offers;
    const plain = board(NONE);
    expect(plain.length).toBeGreaterThan(0);
    expect(board(OPEN)).toEqual(plain);
    expect(board(SEAL)).toEqual(plain);
    const licensed = board(LICENSE);
    expect(licensed.map((o) => o.terms)).toEqual(plain.map((o) => o.terms));
    licensed.forEach((o, i) => {
      expect(o.reward).toBe(Math.round((plain[i]!.reward * 1150) / 1000 / 10) * 10);
      expect(o.reward % 10).toBe(0);
    });
  });

  it('old contract offers keep their pay: a board made before the decision is unchanged after it', () => {
    const before = refreshBoardOnDock(content, fresh, STATION);
    const offers = before.contracts.boards[STATION.id]!.offers;
    // The decision is made; the player docks again before the board refreshes: the same offers.
    const left = { ...before, contracts: { ...before.contracts, boards: { [STATION.id]: { ...before.contracts.boards[STATION.id]!, leftTick: before.tick } } } };
    const after = refreshBoardOnDock(content, withFlags({ ...left, tick: left.tick + 30 }, LICENSE), STATION);
    expect(after.contracts.boards[STATION.id]!.offers).toEqual(offers);
    // Accepted contracts are never re-priced either.
    expect(after.contracts.accepted).toEqual(before.contracts.accepted);
  });

  it('random encounter weights: open doubles distress and 1.5x salvage; seal halves creature and machine; none and license leave them', () => {
    const kinds = ['raiders', 'distress', 'salvage', 'creature', 'machine', 'checkpoint'] as const;
    const table = (f: Flags) => kinds.map((k) => encounterWeightPermille({ flags: f }, { kind: k }));
    expect(table(NONE)).toEqual([1000, 1000, 1000, 1000, 1000, 1000]);
    expect(table(LICENSE)).toEqual([1000, 1000, 1000, 1000, 1000, 1000]);
    expect(table(OPEN)).toEqual([1000, 2000, 1500, 1000, 1000, 1000]);
    expect(table(SEAL)).toEqual([1000, 1000, 1000, 500, 500, 1000]);
    // Applied to a listed weight: exact with none, scaled (never below 1) with an ending.
    expect(entryWeight({ flags: NONE }, entry('distress', 7))).toBe(7);
    expect(entryWeight({ flags: OPEN }, entry('distress', 7))).toBe(14);
    expect(entryWeight({ flags: OPEN }, entry('salvage', 7))).toBe(10);
    expect(entryWeight({ flags: SEAL }, entry('creature', 7))).toBe(3);
    expect(entryWeight({ flags: SEAL }, entry('machine', 1))).toBe(1);
  });

  it('raid interval: 1.5x in Nacre and Terminus once sealed; everywhere else, and under the other endings, unchanged', () => {
    expect(raidIntervalPermille({ flags: SEAL }, 'system.nacre')).toBe(1500);
    expect(raidIntervalPermille({ flags: SEAL }, 'system.terminus')).toBe(1500);
    expect(raidIntervalPermille({ flags: SEAL }, 'system.anchor')).toBe(1000);
    for (const f of [NONE, OPEN, LICENSE]) for (const sys of ['system.nacre', 'system.terminus', 'system.anchor']) expect(raidIntervalPermille({ flags: f }, sys)).toBe(1000);
    const nacre = sectorIn('system.nacre');
    const anchor = sectorIn('system.anchor');
    const ticks = (sec: SectorDef, f: Flags): number => raidIntervalTicks(content, withFlags(fresh, f), sec, 9001);
    expect(ticks(nacre, NONE)).toBe(9001);
    expect(ticks(nacre, SEAL)).toBe(13_501);
    expect(ticks(nacre, OPEN)).toBe(9001);
    expect(ticks(anchor, SEAL)).toBe(9001);
  });
});

describe('the buy price shown is the price charged, under every ending', () => {
  const docked = (f: Flags): GameState => {
    let s = withFlags({ ...fresh, credits: 50_000, ship: { ...fresh.ship, x: 0, y: -40, vx: 0, vy: 0 } }, f);
    const r = applyCommand(content, s, cmd({ type: 'Dock', station: STATION.id }));
    if (!r.ok) throw new Error(r.detail);
    s = r.value.state;
    const skip = applyCommand(content, s, cmd({ type: 'SkipDocking' }));
    return skip.ok ? skip.value.state : s;
  };

  for (const [name, flags] of ENDINGS) {
    it(`${name}: the trade screen's unit and batch prices are what Buy takes`, () => {
      const s = docked(flags);
      const view = selectTrade(content, s)!;
      const station: StationDef = STATION;
      const rows = view.rows.filter((r) => r.buyBlocked === null && r.buyUnits > 0 && r.stock >= r.buyUnits).slice(0, 4);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.buyTotal).toBe(tradeBuyQuote(content, s, station, row.resource, row.buyUnits).total);
        const bought = applyCommand(content, s, cmd({ type: 'Buy', resource: row.resource, units: row.buyUnits, quoteVersion: s.markets[station.id]!.version }));
        if (!bought.ok) throw new Error(bought.detail);
        expect(s.credits - bought.value.state.credits).toBe(row.buyTotal);
        const one = applyCommand(content, s, cmd({ type: 'Buy', resource: row.resource, units: 1, quoteVersion: s.markets[station.id]!.version }));
        if (!one.ok) throw new Error(one.detail);
        expect(s.credits - one.value.state.credits).toBe(row.unitBuy);
      }
    });
  }
});
