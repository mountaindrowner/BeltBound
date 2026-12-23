import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import type { GameEvent } from '../../src/domain/state.ts';
import { bossFight, pacifyFight, pilot, type Loadout } from '../../tools/balance/ttk.ts';

/**
 * M8-WORLD-TERMINUS: the Heart Guardian fought to an end in the real simulation (tools/balance/ttk.ts pilots, the
 * Glassmother's method), on a chapter 8 hull: the Helix Specter, a heavy the player can buy by then. Masterplan §9: a
 * boss runs 5-8 minutes; the plan (docs/design/campaign-ch7-8-2026-12.md §2) aims at 6-8. Both routes are checked.
 */

const content = bundledContent();
const GUARDIAN = 'enemy.meridian.guardian';
const W = (m: string): string => `module.weapon.${m}`;
const D = (m: string): string => `module.defence.${m}`;

describe('the Heart Guardian, fought to an end with a chapter 8 hull', () => {
  it('the hunt: its four vanes, then the core through its ward, in 5-8 minutes; it falls and leaves exotic matter', { timeout: 60_000 }, () => {
    const l: Loadout = { id: 'ch8 Specter AC+AC+RAIL+RAIL sink+shield+armour+sink', chapter: 8, hull: 'hull.helix.specter', fit: { 'weapon-1': W('autocannon-mk1'), 'weapon-2': W('autocannon-mk1'), 'weapon-3': W('railgun-mk1'), 'weapon-4': W('railgun-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile'), 'utility-4': D('thermal-sink') } };
    const events: GameEvent[] = [];
    const r = bossFight(content, pilot(content, l)!, GUARDIAN, 14, 0.3, (_t, _s, e) => events.push(...e));
    expect(r.minutes).not.toBeNull();
    expect(r.minutes!).toBeGreaterThanOrEqual(5);
    expect(r.minutes!).toBeLessThanOrEqual(8);
    expect(r.phases).toBe(2); // warden, then ward, then unbound
    expect(events.filter((e) => e.type === 'LimbBroken')).toHaveLength(4);
    expect(events).toContainEqual({ type: 'EncounterResolved', encounter: 'encounter.ttk-boss', outcome: 'destroyed' });
    expect(events.filter((e) => e.type === 'SpoilsTaken').map((e) => e.type === 'SpoilsTaken' && e.resource)).toEqual(['resource.exotic-matter']);
  });

  it('the calm: its three emitters out, its four nodules read, in 5-8 minutes, never shooting it', { timeout: 60_000 }, () => {
    const l: Loadout = { id: 'ch8 Specter ION+ION+AC+AC sink+shield+armour+shield', chapter: 8, hull: 'hull.helix.specter', fit: { 'weapon-1': W('ion-cannon-mk1'), 'weapon-2': W('ion-cannon-mk1'), 'weapon-3': W('autocannon-mk1'), 'weapon-4': W('autocannon-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile'), 'utility-4': D('shield-booster') } };
    const r = pacifyFight(content, pilot(content, l)!, GUARDIAN);
    expect(r.outcome).toBe('pacified');
    expect(r.minutes!).toBeGreaterThanOrEqual(5);
    expect(r.minutes!).toBeLessThanOrEqual(8);
  });
});
