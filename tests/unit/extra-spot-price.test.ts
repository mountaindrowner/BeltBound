import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import type { ExtraSpotRulesDef } from '../../src/domain/content-types.ts';
import { extraSpotPrice, hasShipyard, slotTakes, sortedSpots } from '../../src/domain/extra-spots.ts';

/**
 * M6-HARDPOINTS-02: the yard fee for opening an extra spot. max(class floor, 12% of list) × 1.5 per spot already
 * opened, to the nearest 50 Cr (content/shipyard.json `extraSpots`).
 */

const content = bundledContent();
const rules = content.shipyard.extraSpots!;
const hull = (id: string) => content.hulls.get(id)!;

describe('extra spot price', () => {
  it('reads its numbers from content/shipyard.json', () => {
    expect(rules).toMatchObject({ listPermille: 120, floors: { S: 500, M: 1500, H: 4000, C: 10000 }, stepPermille: 1500, roundTo: 50 });
  });

  it('the lead’s example: the Jackal (14,000 list) pays about 1,700, then about 2,500, then 3,800', () => {
    const jackal = hull('hull.ragline.jackal');
    expect(jackal.price).toBe(14_000);
    // 12% of 14,000 = 1,680 (over the M floor of 1,500): 1,700; ×1.5 = 2,520: 2,500; ×2.25 = 3,780: 3,800.
    expect([0, 1, 2].map((n) => extraSpotPrice(rules, jackal, n))).toEqual([1700, 2500, 3800]);
  });

  it('a cheap hull pays its class floor, rising by half each time', () => {
    const kestrel = hull('hull.union.kestrel'); // S, 2,000: 12% = 240, under the 500 floor
    expect([0, 1, 2].map((n) => extraSpotPrice(rules, kestrel, n))).toEqual([500, 750, 1150]); // 1,125 rounds half up
    expect(extraSpotPrice(rules, { class: 'M', price: 6800 }, 0)).toBe(1500); // Mole: 816 < 1,500
    expect(extraSpotPrice(rules, { class: 'H', price: 22_000 }, 0)).toBe(4000); // Dredger: 2,640 < 4,000
    expect(extraSpotPrice(rules, { class: 'C', price: 220_000 }, 0)).toBe(26_400); // Leviathan: over the 10,000 floor
  });

  it('a hull with list price 0 (Meridian One) pays the floor', () => {
    expect(extraSpotPrice(rules, { class: 'C', price: 0 }, 0)).toBe(10_000);
    expect(extraSpotPrice(rules, { class: 'C', price: 0 }, 1)).toBe(15_000);
  });

  it('rounds to the nearest step, half up, with exact arithmetic for large counts', () => {
    const r: ExtraSpotRulesDef = { ...rules, floors: { S: 1, M: 1, H: 1, C: 1 } };
    expect(extraSpotPrice(r, { class: 'S', price: 1_000 }, 0)).toBe(100); // 120 → 100
    expect(extraSpotPrice(r, { class: 'S', price: 625 }, 0)).toBe(100); // 75 → 100 (half up)
    expect(extraSpotPrice(r, { class: 'S', price: 600 }, 0)).toBe(50); // 72 → 50
    expect(extraSpotPrice(rules, { class: 'C', price: 360_000 }, 11)).toBe(Math.round((43_200 * 1.5 ** 11) / 50) * 50);
    // Every price is a whole multiple of the step and rises with the count.
    for (const h of content.hulls.values()) {
      const p = [0, 1, 2, 3].map((n) => extraSpotPrice(rules, h, n));
      for (const x of p) expect(x % 50).toBe(0);
      expect(p[1]!).toBeGreaterThan(p[0]!);
      expect(p[0]!).toBeGreaterThanOrEqual(rules.floors[h.class]);
    }
  });

  it('refuses a count that is not a whole number of spots', () => {
    for (const bad of [-1, 0.5, Number.NaN, Infinity]) expect(() => extraSpotPrice(rules, { class: 'S', price: 0 }, bad)).toThrow();
  });
});

describe('extra spot helpers', () => {
  it('a shipyard is a station that sells hulls', () => {
    const stations = [...content.sectors.values()].flatMap((s) => s.stations);
    // The Ninth is a sigil sanctum (M7-SANCTUM-01): no hangar, no yard. Gatewatch is the Choir's camp at the Broken Gate,
    // with no hangar (plan campaign-ch7-8 §3.3, M8-WORLD-TERMINUS).
    expect(stations.filter((s) => !hasShipyard(s)).map((s) => s.id).sort()).toEqual(['station.drift.ninth', 'station.kepler.crossing-customs', 'station.terminus.gatewatch']);
  });

  it('an opened spot takes its own kind plus the families it lists', () => {
    const pd = content.modules.get('module.defence.point-defence')!;
    const cutter = content.modules.get('module.mining.laser-mk1')!;
    const gun = content.modules.get('module.weapon.autocannon-mk1')!;
    expect(slotTakes({ type: 'weapon' }, gun)).toBe(true);
    expect(slotTakes({ type: 'weapon' }, pd)).toBe(false);
    expect(slotTakes({ type: 'weapon', alsoTakes: [pd.family] }, pd)).toBe(true);
    expect(slotTakes({ type: 'weapon', alsoTakes: [pd.family] }, cutter)).toBe(false);
  });

  it('keeps opened ids in the hull’s order', () => {
    expect(sortedSpots(hull('hull.vela.needle'), ['extra-3', 'extra-1', 'extra-9'])).toEqual(['extra-1', 'extra-3']);
  });
});
