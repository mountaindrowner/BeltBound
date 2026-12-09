import { describe, expect, it } from 'vitest';
import { COMBAT_STYLE_WORDS, COMBAT_STYLES, DEFAULT_COMBAT_STYLE, parseCombatStyle, STYLE_WORDS, styleLine, styleOption } from '../../src/application/combat-styles.ts';

/**
 * The combat style picker (M7-COMBAT-STYLES): four styles from the paper (docs/design/combat-variants-2026-12.md), a
 * device setting with Hold to fire (A) as the default, and plain words with no em dashes.
 */
describe('combat styles', () => {
  it('lists A, B, F and E in the paper build order, with A the default', () => {
    expect(COMBAT_STYLES).toEqual(['hold', 'stick', 'letgo', 'charge']);
    expect(DEFAULT_COMBAT_STYLE).toBe('hold');
    expect(COMBAT_STYLES.map((s) => COMBAT_STYLE_WORDS[s].letter)).toEqual(['A', 'B', 'F', 'E']);
    expect(styleOption('stick')).toBe('B. Aim stick');
  });

  it('reads a stored style, and anything else as the default', () => {
    for (const s of COMBAT_STYLES) expect(parseCombatStyle(s)).toBe(s);
    for (const bad of [null, undefined, '', 'HOLD', 'manual', 'charge ', '{"x":1}']) expect(parseCombatStyle(bad)).toBe('hold');
  });

  it('has one line per device for every style, short, with no em dashes', () => {
    const all = [...COMBAT_STYLES.flatMap((s) => [styleOption(s), styleLine(s, true), styleLine(s, false)]), ...Object.values(STYLE_WORDS)];
    for (const text of all) {
      expect(text).not.toMatch(/—/);
      expect(text.split(/\s+/).length).toBeLessThanOrEqual(14);
    }
    expect(styleLine('charge', false)).toContain('FIRE');
    expect(styleLine('charge', true)).not.toContain('FIRE');
  });
});
