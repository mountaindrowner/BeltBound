import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import type { GameEvent } from '../../src/domain/state.ts';
import { bossFight, pacifyFight, pilot, type Loadout } from '../../tools/balance/ttk.ts';

/**
 * M8-WORLD-TERMINUS: the Heart Guardian fought to an end in the real simulation (tools/balance/ttk.ts pilots, the
 * Glassmother's method) in open space, on two chapter 8 hulls: the Helix Specter, a heavy the player can buy by then,
 * and the player's own medium Jackal (the chapter six save's guns with its spare ion cannon on the main mount). Both
 * routes are checked for each.
 *
 * M8-POLISH-01 retuned it (DECISIONS 2026-12-24): the owner's goal is a reasonably fitted medium in roughly 5-9 minutes
 * and a heavy or capital faster. Before the retune the Specter took 6.7 (hunt) and 7.4 (calm) minutes and this Jackal
 * never got the Guardian out of its first phase. tests/integration/guardian-balance.test.ts measures the medium, a
 * medium warship, a capital and a small ship in the real Heart Chamber (its heat and arcs).
 */

const content = bundledContent();
const GUARDIAN = 'enemy.meridian.guardian';
const W = (m: string): string => `module.weapon.${m}`;
const D = (m: string): string => `module.defence.${m}`;
/** The chapter six save's Jackal: its autocannon and railgun, the spare ion cannon on the main mount, its three defences. */
const JACKAL: Loadout = { id: 'ch8 Jackal AC+RAIL+main ION sink+shield+armour', chapter: 8, hull: 'hull.ragline.jackal', fit: { 'weapon-1': W('autocannon-mk1'), 'weapon-2': W('railgun-mk1'), 'extra-2': W('ion-cannon-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile') } };

describe('the Heart Guardian, fought to an end with chapter 8 hulls', () => {
  it('the hunt on the heavy: its four vanes, then the core through its ward, in 2.5-5 minutes; it falls and leaves exotic matter', { timeout: 60_000 }, () => {
    const l: Loadout = { id: 'ch8 Specter AC+AC+RAIL+RAIL sink+shield+armour+sink', chapter: 8, hull: 'hull.helix.specter', fit: { 'weapon-1': W('autocannon-mk1'), 'weapon-2': W('autocannon-mk1'), 'weapon-3': W('railgun-mk1'), 'weapon-4': W('railgun-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile'), 'utility-4': D('thermal-sink') } };
    const events: GameEvent[] = [];
    const r = bossFight(content, pilot(content, l)!, GUARDIAN, 14, 0.3, (_t, _s, e) => events.push(...e));
    expect(r.minutes).not.toBeNull();
    expect(r.minutes!).toBeGreaterThanOrEqual(2.5);
    expect(r.minutes!).toBeLessThanOrEqual(5);
    expect(r.phases).toBe(2); // warden, then ward, then unbound
    expect(events.filter((e) => e.type === 'LimbBroken')).toHaveLength(4);
    expect(events).toContainEqual({ type: 'EncounterResolved', encounter: 'encounter.ttk-boss', outcome: 'destroyed' });
    expect(events.filter((e) => e.type === 'SpoilsTaken').map((e) => e.type === 'SpoilsTaken' && e.resource)).toEqual(['resource.exotic-matter']);
  });

  it('the calm on the heavy: its three emitters out, its four nodules read, in 3-6 minutes, never shooting it', { timeout: 60_000 }, () => {
    const l: Loadout = { id: 'ch8 Specter ION+ION+AC+AC sink+shield+armour+shield', chapter: 8, hull: 'hull.helix.specter', fit: { 'weapon-1': W('ion-cannon-mk1'), 'weapon-2': W('ion-cannon-mk1'), 'weapon-3': W('autocannon-mk1'), 'weapon-4': W('autocannon-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile'), 'utility-4': D('shield-booster') } };
    const r = pacifyFight(content, pilot(content, l)!, GUARDIAN);
    expect(r.outcome).toBe('pacified');
    expect(r.minutes!).toBeGreaterThanOrEqual(3);
    expect(r.minutes!).toBeLessThanOrEqual(6);
  });

  it("the player's medium Jackal: the hunt (one or two retreats to repair) and the calm each in 5-9 minutes, where the heavy takes 5 at most", { timeout: 60_000 }, () => {
    const hunt = bossFight(content, pilot(content, JACKAL)!, GUARDIAN, 14, 0.3);
    expect(hunt.minutes).not.toBeNull();
    expect(hunt.minutes!).toBeGreaterThanOrEqual(5);
    expect(hunt.minutes!).toBeLessThanOrEqual(9);
    expect(hunt.retreats).toBeGreaterThanOrEqual(1);
    expect(hunt.retreats).toBeLessThanOrEqual(2);
    const calm = pacifyFight(content, pilot(content, JACKAL)!, GUARDIAN);
    expect(calm.outcome).toBe('pacified');
    expect(calm.minutes!).toBeGreaterThanOrEqual(5);
    expect(calm.minutes!).toBeLessThanOrEqual(9);
  });
});
