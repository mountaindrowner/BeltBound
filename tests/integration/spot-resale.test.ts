import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { selectHangar, spotRefundLine } from '../../src/application/selectors.ts';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand, brokerOffer, saleOffer, type Command } from '../../src/domain/commands.ts';
import { extraSpotPrice, listSpotFees, openSpotQuote, spotRefund } from '../../src/domain/extra-spots.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { assertInvariants, cmd, must, rawContent } from './helpers.ts';

/**
 * M6-HARDPOINTS-03: selling a ship gives back half of what was paid to open its extra spots (owner 2026-12-05).
 * Each ship keeps the fee actually paid per opened spot (`spotFees`, standing included; save schema 29), and the broker
 * adds `resalePermille` (500) of their sum to the hull's price. v28 saves kept no record: their spots are taken to have
 * cost the list fee with no standing, in the hull's order.
 */

const content = bundledContent();
const FIXTURE = 'tests/fixtures/save-v28-jackal-one-spot-kestrel-two-spots-dock-nine.json';
const JACKAL = 'hull.ragline.jackal';
const KESTREL_SHIP = 'ship.instance.1';
const NEEDLE_SHIP = 'ship.instance.3';
const DOCK_NINE = 'station.anchor.dock-nine';

function loadFixture(): { raw: GameState; s: GameState } {
  const text = readFileSync(FIXTURE, 'utf8').trim();
  const raw = JSON.parse((JSON.parse(text) as { payload: string }).payload) as GameState;
  const d = decodeSave(text, content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return { raw, s: d.value.state };
}

const open = (s: GameState, ship: string, spot: string): { state: GameState; events: readonly GameEvent[] } => {
  const q = openSpotQuote(content, s, ship, spot);
  const fitVersion = ship === s.activeShipId ? s.fitVersion : s.hangar.find((h) => h.id === ship)!.fitVersion;
  const r = applyCommand(content, s, cmd({ type: 'OpenExtraSpot', ship, spot, expectedFitVersion: fitVersion, quotedPrice: q.price ?? 0 } as Command));
  if (!r.ok) throw new Error(`${r.code}: ${r.detail}`);
  return r.value;
};
const sell = (s: GameState, ship: string): { state: GameState; events: readonly GameEvent[] } => {
  const r = applyCommand(content, s, cmd({ type: 'SellShip', ship }));
  if (!r.ok) throw new Error(`${r.code}: ${r.detail}`);
  return r.value;
};
const broker = (): number => content.sectors.get('sector.anchor.dock-nine')!.stations.find((x) => x.id === DOCK_NINE)!.brokerPercent;
/** Fly the Needle so the Jackal is parked (and can be sold) at Dock Nine. */
const parkJackal = (s: GameState): GameState => must(content, s, { type: 'SwitchShip', ship: NEEDLE_SHIP });

describe('save schema 29: the fee paid for each opened spot', () => {
  it('a v28 save written by the 4bdb869 build (Jackal with extra-1, Kestrel with both spots, Needle with none) gets list fees in hull order', () => {
    const { raw, s } = loadFixture();
    expect(raw.schemaVersion).toBe(28);
    expect(SAVE_SCHEMA_VERSION).toBe(39);
    expect(s.schemaVersion).toBe(39);
    // The flown Jackal: its one spot at the Jackal's first list fee.
    expect(s.hullId).toBe(JACKAL);
    expect(s.openedSpots).toEqual(['extra-1']);
    expect(s.spotFees).toEqual({ 'extra-1': 1700 });
    // The Kestrel's spots were bought extra-2 first (500) then extra-1 (750); the save did not say so, so the migration
    // takes the hull's order: extra-1 500, extra-2 750. The total, which is all resale reads, is the same.
    // From schema 34 (M7-MAIN-GUNS) the Kestrel's extra-2 is its main mount, built in: it is taken off its opened
    // spots and its list fee (750, the second spot) is refunded to the credits.
    const [kestrel, needle] = s.hangar;
    expect(raw.hangar[0]!.openedSpots).toEqual(['extra-1', 'extra-2']);
    expect(kestrel!.openedSpots).toEqual(['extra-1']);
    expect(kestrel!.spotFees).toEqual({ 'extra-1': 500 });
    expect(needle!.spotFees).toEqual({});
    expect(s.credits).toBe(raw.credits + 750);
    // Everything else is as written.
    // (v32 gives the ship a turn rate of 0 and every ship no fire mode chosen: a v28 save never held either.)
    for (const k of ['tick', 'ship', 'hullId', 'fit', 'fitVersion', 'openedSpots', 'modules', 'rng', 'cargo', 'dockedAt', 'reputation'] as const) expect(s[k], k).toEqual(k === 'ship' ? { ...raw.ship, spin: 0 } : raw[k]);
    expect(s.hangar.every((h) => Object.keys(h.fireModes).length === 0)).toBe(true);
    expect(s.hangar.map(({ spotFees, fireModes, openedSpots, livery, ...h }) => (void spotFees, void fireModes, void openedSpots, void livery, h))).toEqual(raw.hangar.map(({ openedSpots, ...h }) => (void openedSpots, h)));
    assertInvariants(content, s);
    const back = decodeSave(encodeSave(s, 9, 2, content), content);
    expect(back.ok && back.value.state).toEqual(s);
  });

  it('listSpotFees: list fees with no standing, in the hull’s order, whatever order the ids come in', () => {
    const rules = content.shipyard.extraSpots!;
    const needle = content.hulls.get('hull.vela.needle')!;
    expect(listSpotFees(content, needle.id, [])).toEqual({});
    expect(listSpotFees(content, needle.id, ['extra-4', 'extra-2'])).toEqual({ 'extra-2': extraSpotPrice(rules, needle, 0), 'extra-4': extraSpotPrice(rules, needle, 1) });
    expect(listSpotFees(content, needle.id, ['extra-4', 'extra-2'])).toEqual(listSpotFees(content, needle.id, ['extra-2', 'extra-4']));
  });

  it('a forged save is refused: a fee for a spot not open, a missing fee, a negative or fractional fee', () => {
    const { s } = loadFixture();
    const bad = (state: GameState) => decodeSave(encodeSave(state, 1, 0), content);
    expect(bad(s).ok).toBe(true);
    expect(bad({ ...s, spotFees: {} })).toMatchObject({ ok: false, code: 'invalid' });
    expect(bad({ ...s, spotFees: { 'extra-1': 1700, 'extra-2': 2500 } })).toMatchObject({ ok: false, code: 'invalid' });
    expect(bad({ ...s, spotFees: { 'extra-2': 1700 } })).toMatchObject({ ok: false, code: 'invalid' });
    expect(bad({ ...s, spotFees: { 'extra-1': -1 } })).toMatchObject({ ok: false, code: 'corrupt' });
    expect(bad({ ...s, spotFees: { 'extra-1': 1700.5 } })).toMatchObject({ ok: false, code: 'corrupt' });
    expect(bad({ ...s, hangar: s.hangar.map((h) => (h.id === KESTREL_SHIP ? { ...h, spotFees: {} } : h)) })).toMatchObject({ ok: false, code: 'invalid' });
    // A promoted spot (M7-MAIN-GUNS: the Kestrel's extra-2 is its main mount) cannot be listed as opened from schema 34.
    expect(bad({ ...s, hangar: s.hangar.map((h) => (h.id === KESTREL_SHIP ? { ...h, openedSpots: ['extra-1', 'extra-2'], spotFees: { 'extra-1': 500, 'extra-2': 750 } } : h)) })).toMatchObject({ ok: false, code: 'invalid' });
    expect(bad({ ...s, hangar: s.hangar.map((h) => (h.id === NEEDLE_SHIP ? { ...h, spotFees: { 'extra-1': 650 } } : h)) })).toMatchObject({ ok: false, code: 'invalid' });
  });
});

describe('OpenExtraSpot records what was paid', () => {
  it('on the flown ship and on a hangar ship, at escalating fees; SwitchShip carries the record both ways', () => {
    const { s } = loadFixture();
    // The flown Jackal's one spot is open at 1,700 (its other turret mark is its main mount, M7-MAIN-GUNS).
    expect(s.spotFees).toEqual({ 'extra-1': 1700 });
    // A hangar ship: the Needle's spots at 650, then 1,000 (opened out of hull order; the record keeps each spot's own fee).
    let t = open(s, NEEDLE_SHIP, 'extra-3').state;
    t = open(t, NEEDLE_SHIP, 'extra-1').state;
    expect(t.hangar.find((h) => h.id === NEEDLE_SHIP)!.spotFees).toEqual({ 'extra-3': 650, 'extra-1': 1000 });
    assertInvariants(content, t);
    // Fly the Needle: the Jackal parks with its record, and the Needle brings its own.
    const swapped = must(content, t, { type: 'SwitchShip', ship: NEEDLE_SHIP });
    expect(swapped.spotFees).toEqual({ 'extra-3': 650, 'extra-1': 1000 });
    expect(swapped.hangar.find((h) => h.hullId === JACKAL)!.spotFees).toEqual({ 'extra-1': 1700 });
    assertInvariants(content, swapped);
  });

  it('with standing, the record is the discounted fee actually paid', () => {
    const { s } = loadFixture();
    const trusted: GameState = { ...s, reputation: { ...s.reputation, 'faction.belt-union': 30 } };
    // The Needle's first spot lists at 650.
    const fee = openSpotQuote(content, trusted, NEEDLE_SHIP, 'extra-2').price!;
    expect(fee).toBe(Math.ceil((650 * 950) / 1000)); // trusted (standing 30): 95% of list
    expect(open(trusted, NEEDLE_SHIP, 'extra-2').state.hangar.find((h) => h.id === NEEDLE_SHIP)!.spotFees).toEqual({ 'extra-2': 618 });
  });
});

describe('selling an upgraded ship: half the spot fees back', () => {
  it('spotRefund: half the fees paid, rounded down, and how many spots', () => {
    expect(content.shipyard.extraSpots!.resalePermille).toBe(500);
    expect(spotRefund(content, {})).toEqual({ credits: 0, spots: 0 });
    expect(spotRefund(content, { 'extra-1': 1700 })).toEqual({ credits: 850, spots: 1 });
    expect(spotRefund(content, { 'extra-1': 1700, 'extra-2': 2500 })).toEqual({ credits: 2100, spots: 2 });
    expect(spotRefund(content, { 'extra-1': 1615 })).toEqual({ credits: 807, spots: 1 });
    // Content with no spot rules refunds nothing; the share is content.
    const raw = rawContent() as unknown as { shipyard: { extraSpots: Record<string, unknown> } };
    const quarter = loadContent({ ...raw, shipyard: { ...raw.shipyard, extraSpots: { ...raw.shipyard.extraSpots, resalePermille: 250 } } } as never);
    expect(spotRefund(quarter, { 'extra-1': 1700 }).credits).toBe(425);
    expect(() => loadContent({ ...raw, shipyard: { ...raw.shipyard, extraSpots: { ...raw.shipyard.extraSpots, resalePermille: 1001 } } } as never)).toThrow();
    expect(() => loadContent({ ...raw, shipyard: { ...raw.shipyard, extraSpots: { ...raw.shipyard.extraSpots, resalePermille: undefined } } } as never)).toThrow();
  });

  it('the Jackal with one spot opened at 1,700 sells for 850 more than the bare hull, and the Hangar says so', () => {
    const { s } = loadFixture();
    const parked = parkJackal(s);
    const jackal = parked.hangar.find((h) => h.hullId === JACKAL)!;
    const bare = brokerOffer(content, broker(), JACKAL, jackal.hull);
    expect(saleOffer(content, broker(), jackal)).toEqual({ credits: bare + 850, hull: bare, spots: { credits: 850, spots: 1 } });
    // The Hangar shows the same offer, with the refund line.
    const view = selectHangar(content, parked)!.owned.find((o) => o.id === jackal.id)!;
    expect(view.brokerOffer).toBe(bare + 850);
    expect(view.spotRefund).toEqual({ credits: 850, spots: 1, line: 'Includes half the yard fee for 1 extra spot (850\u00a0Cr)' });
    // Selling pays exactly that.
    const sold = sell(parked, jackal.id);
    expect(sold.state.credits).toBe(parked.credits + bare + 850);
    expect(sold.events).toContainEqual(expect.objectContaining({ type: 'ShipSold', ship: jackal.id, credits: bare + 850, spotRefund: 850 }));
    assertInvariants(content, sold.state);
  });

  it('with standing: half of the discounted fees actually paid, two spots at escalating fees', () => {
    const { s } = loadFixture();
    const trusted: GameState = { ...s, reputation: { ...s.reputation, 'faction.belt-union': 30 } };
    // The parked Needle: its first spot at 95% of 650 = 618, its second at 95% of 1,000 = 950.
    const upgraded = open(open(trusted, NEEDLE_SHIP, 'extra-1').state, NEEDLE_SHIP, 'extra-2').state;
    const needle = upgraded.hangar.find((h) => h.id === NEEDLE_SHIP)!;
    expect(needle.spotFees).toEqual({ 'extra-1': 618, 'extra-2': 950 });
    const bare = brokerOffer(content, broker(), needle.hullId, needle.hull);
    const view = selectHangar(content, upgraded)!.owned.find((o) => o.id === needle.id)!;
    expect(view.spotRefund).toEqual({ credits: 784, spots: 2, line: 'Includes half the yard fees for 2 extra spots (784\u00a0Cr)' });
    expect(sell(upgraded, needle.id).state.credits).toBe(upgraded.credits + bare + 784);
  });

  it('a migrated hangar ship (the Kestrel, one spot left at list 500, M7-MAIN-GUNS) refunds 250; a ship with no spots refunds nothing and shows no line', () => {
    const { s } = loadFixture();
    const kestrel = s.hangar.find((h) => h.id === KESTREL_SHIP)!;
    const bare = brokerOffer(content, broker(), kestrel.hullId, kestrel.hull);
    const view = selectHangar(content, s)!;
    expect(view.owned.find((o) => o.id === KESTREL_SHIP)).toMatchObject({ brokerOffer: bare + 250, spotRefund: { credits: 250, spots: 1 } });
    expect(view.owned.find((o) => o.id === NEEDLE_SHIP)).toMatchObject({ spotRefund: null });
    expect(view.owned.find((o) => o.active)).toMatchObject({ brokerOffer: null, spotRefund: null });
    const sold = sell(s, KESTREL_SHIP);
    expect(sold.state.credits).toBe(s.credits + bare + 250);
    expect(sold.events).toContainEqual(expect.objectContaining({ type: 'ShipSold', spotRefund: 250 }));
    const needle = s.hangar.find((h) => h.id === NEEDLE_SHIP)!;
    expect(sell(s, NEEDLE_SHIP).events).toContainEqual(expect.objectContaining({ type: 'ShipSold', credits: brokerOffer(content, broker(), needle.hullId, needle.hull), spotRefund: 0 }));
  });

  it('opening a spot and selling the ship at once never makes money (no farming)', () => {
    const { s } = loadFixture();
    const after = open(s, NEEDLE_SHIP, 'extra-1').state;
    const sold = sell(after, NEEDLE_SHIP).state;
    // Paid 650 for the Needle's spot, got 325 back.
    expect(sold.credits - sell(s, NEEDLE_SHIP).state.credits).toBe(-325);
  });

  it('the line reads the share from content', () => {
    expect(spotRefundLine({ credits: 850, spots: 1 }, 500)).toBe('Includes half the yard fee for 1 extra spot (850\u00a0Cr)');
    expect(spotRefundLine({ credits: 12500, spots: 3 }, 500)).toBe('Includes half the yard fees for 3 extra spots (12,500\u00a0Cr)');
    expect(spotRefundLine({ credits: 425, spots: 1 }, 250)).toBe('Includes 25% of the yard fee for 1 extra spot (425\u00a0Cr)');
  });
});
