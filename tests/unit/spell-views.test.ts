import { describe, expect, it } from 'vitest';
import { ALWAYS_IN_A_FIGHT, COMBAT_CONTROL_LIMIT, kitHidden, sigilEffects, type KitButton } from '../../src/application/spell-views.ts';

const ALL: Readonly<Record<KitButton, boolean>> = { phase: true, strafe: true, scan: true };

describe('the combat-control budget with spell buttons (M7-SIGILS-01)', () => {
  it('never shows more than six persistent controls in a fight', () => {
    for (const spells of [0, 1, 2])
      for (const phase of [false, true])
        for (const strafe of [false, true]) {
          const present = { phase, strafe, scan: true };
          const hidden = kitHidden(true, spells, present);
          const kit = (Object.keys(present) as KitButton[]).filter((k) => present[k] && !hidden.includes(k)).length;
          // Without spells nothing changes from before (the kit is at most three anyway).
          expect(ALWAYS_IN_A_FIGHT + spells + kit).toBeLessThanOrEqual(COMBAT_CONTROL_LIMIT);
          if (spells === 0) expect(hidden).toEqual([]);
        }
  });

  it('gives way in the order scan, strafe, phase', () => {
    expect(kitHidden(true, 2, ALL)).toEqual(['strafe', 'scan']);
    expect(kitHidden(true, 1, ALL)).toEqual(['scan']);
    expect(kitHidden(true, 2, { phase: false, strafe: true, scan: true })).toEqual(['scan']);
  });

  it('hides nothing out of a fight', () => {
    expect(kitHidden(false, 2, ALL)).toEqual([]);
  });

  it('says what a sigil does in the Workshop line', () => {
    expect(sigilEffects({ kind: 'aura', icon: 'sigil-x', heatPerSecond: 1, aura: { kind: 'ripple-ward', windowSeconds: 2, reducePermille: 250 } })).toBe('always on, Heat +1/s');
    expect(sigilEffects({ kind: 'spell', icon: 'sigil-x', shieldCostPermille: 200, cooldownSeconds: 7, holdSeconds: 1.5, spell: { kind: 'fold', lengths: 2, minDistance: 64, immuneSeconds: 0.6 } })).toBe('spell: 20% of the Arcshell a cast, 7 s recharge');
  });
});
