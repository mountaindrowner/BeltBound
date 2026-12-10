import { describe, expect, it } from 'vitest';
import { basicStats, basicStatsAfter, selectWorkshop } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { must } from './helpers.ts';

/**
 * M6-UI-MOBILE-03: the Workshop's stats strip shows each offer's six large stats with the module fitted ("Cargo
 * 50→70"). Those numbers must be the ones the real Buy and Install commands produce, and the detail's remaining
 * change lines must be exactly the parts of the delta the strip does not show.
 */
const content = bundledContent();
const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
const BASIC = ['hull ', 'arcshell ', 'cargo ', 'speed ', 'damage ', 'power '];

function docked(credits: number, hullMilli: number | null = null): GameState {
  let s = must(content, createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, credits, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  return hullMilli === null ? s : { ...s, combat: { ...s.combat, hull: hullMilli } };
}

describe('the Workshop stats strip (M6-UI-MOBILE-03)', () => {
  it('every unblocked offer previews the six stats the Buy and Install commands then give, with the old values', () => {
    for (const hullMilli of [null, 40_000]) {
      const s0 = docked(50_000, hullMilli);
      const view = selectWorkshop(content, s0)!;
      let checked = 0;
      for (const slot of view.slots) {
        for (const offer of slot.offers.filter((o) => o.blocked === null && o.instance === null)) {
          let s = must(content, s0, { type: 'BuyModule', module: offer.module.id });
          s = must(content, s, { type: 'Install', slot: slot.slot, instance: `module-instance.${s.nextInstance - 1}`, expectedFitVersion: s.fitVersion });
          const real = basicStats(shipStats(content, s), Math.ceil(s.combat.hull / 1000));
          expect(offer.basic.map((c) => [c.label, c.value, c.note])).toEqual(real.map((c) => [c.label, c.value, c.note]));
          offer.basic.forEach((c, i) => {
            const now = view.basic[i]!;
            expect(c.was).toBe(c.value === now.value ? undefined : now.value);
            if (c.label === 'Power') expect(c.trend).toBeUndefined();
          });
          // The detail lists the rest: the delta's parts minus the six stats, in the same words and order.
          const rest = offer.delta.split(' · ').filter((p) => !BASIC.some((b) => p.startsWith(b)));
          expect(offer.deltaRest).toBe(rest.join(' · '));
          checked++;
        }
      }
      expect(checked).toBeGreaterThan(3);
    }
  });

  it('marks a change up or down by the stat, and a fit that lowers the maximum below the hull shows the hull cut to it', () => {
    const s = docked(0);
    const before = shipStats(content, s);
    const more = { ...before, cargoCapacity: before.cargoCapacity + 20, speedPercent: before.speedPercent - 5, powerUsed: before.powerUsed + 2 };
    const cells = basicStatsAfter(before, more, s.combat.hull);
    expect(cells.find((c) => c.label === 'Cargo')).toMatchObject({ was: String(before.cargoCapacity), value: String(before.cargoCapacity + 20), trend: 'up' });
    expect(cells.find((c) => c.label === 'Speed')).toMatchObject({ trend: 'down' });
    expect(cells.find((c) => c.label === 'Power')!.was).toBe(`${before.powerUsed}/${before.powerBudget}`);
    expect(cells.find((c) => c.label === 'Power')!.trend).toBeUndefined();
    expect(cells.find((c) => c.label === 'Arcshell')!.was).toBeUndefined();
    const less = { ...before, hullMax: before.hullMax - 30 };
    const hull = basicStatsAfter(before, less, before.hullMax * 1000).find((c) => c.label === 'Hull')!;
    expect(hull).toMatchObject({ was: `${before.hullMax}/${before.hullMax}`, value: `${before.hullMax - 30}/${before.hullMax - 30}`, trend: 'down' });
  });
});
