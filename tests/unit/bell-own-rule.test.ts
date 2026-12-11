import { describe, expect, it } from 'vitest';
import { advancedStats, ownRuleWords, scanSeconds, selectTarget } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { DEEP_SCAN_TICKS, deepScanTicks, stepScanner } from '../../src/domain/scanner.ts';
import { shipStats } from '../../src/domain/stats.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { rawContent } from '../integration/helpers.ts';

/**
 * M7-ROSTER-02-BELL, the Bell's own rule (owner, 2026-12-11): its deep scans take half as long. The rule is data on the
 * hull (`ownRule` in content/hulls.json, validated by src/content/load.ts, null for every other hull), counted by the
 * pure scanner (`deepScanTicks`), and shown through the same function in the Workshop and the hangar.
 */
const content = bundledContent();
const BELL = 'hull.quor.bell';

/** Undocked 600 from the surface of the starting sector's first rock (too far to read its yield, near enough to scan it), a deep scan of it begun, flying `hullId`. */
function scanning(hullId: string): GameState {
  const base = createNewGame(content);
  const rock = base.asteroids[0]!;
  return { ...base, hullId, dockedAt: null, ship: { ...base.ship, x: rock.x + rock.radius + 600, y: rock.y }, target: rock.id, scanner: { ...base.scanner, deep: { target: rock.id, ticks: 0 } } };
}

/** Ticks until the deep scan lands (DeepScanned), or -1 if it never does within `cap`. */
function ticksToScan(hullId: string, cap = 200): number {
  let state = scanning(hullId);
  for (let t = 1; t <= cap; t++) {
    const events: GameEvent[] = [];
    state = stepScanner(content, state, events);
    if (events.some((e) => e.type === 'DeepScanned')) return t;
    if (state.scanner.deep === null) return -1;
  }
  return -1;
}

const variant = (edit: (bell: Record<string, unknown>) => void): (() => unknown) => () => {
  const raw = rawContent() as unknown as { hulls: { hulls: Record<string, unknown>[] } };
  edit(raw.hulls.hulls.find((h) => h['id'] === BELL)!);
  return loadContent(raw as never);
};

describe('the Bell: deep scans in half the time (M7-ROSTER-02-BELL)', () => {
  it('is data on the Bell and on no other hull', () => {
    expect(content.hulls.get(BELL)!.ownRule).toEqual({ kind: 'quick-deep-scan', scanPermille: 500 });
    const others = [...content.hulls.values()].filter((h) => h.id !== BELL);
    expect(others.length).toBeGreaterThan(30);
    for (const h of others) expect(h.ownRule, h.id).toBeNull();
  });

  it('the scanner counts half the ticks on the Bell and the usual count on every other hull', () => {
    expect(DEEP_SCAN_TICKS).toBe(60);
    expect(deepScanTicks(content, { hullId: BELL })).toBe(30);
    for (const h of content.hulls.values()) if (h.id !== BELL) expect(deepScanTicks(content, { hullId: h.id }), h.id).toBe(DEEP_SCAN_TICKS);
    // A hull id the content does not know changes nothing (the scanner never throws mid-tick).
    expect(deepScanTicks(content, { hullId: 'hull.nobody' })).toBe(DEEP_SCAN_TICKS);
  });

  it('a deep scan of a rock lands in 30 ticks on the Bell, 60 on the Kestrel and the Lantern, the same every run', () => {
    expect(ticksToScan(BELL)).toBe(30);
    expect(ticksToScan('ship.kestrel.base')).toBe(60);
    expect(ticksToScan('hull.vela.lantern')).toBe(60);
    expect(ticksToScan(BELL)).toBe(ticksToScan(BELL));
  });

  it('rounds up and never reaches zero', () => {
    const custom = (permille: number): number => {
      const raw = rawContent() as unknown as { hulls: { hulls: Record<string, unknown>[] } };
      raw.hulls.hulls.find((h) => h['id'] === BELL)!['ownRule'] = { kind: 'quick-deep-scan', scanPermille: permille };
      return deepScanTicks(loadContent(raw as never), { hullId: BELL });
    };
    expect(custom(250)).toBe(15);
    expect(custom(333)).toBe(20);
    expect(custom(999)).toBe(60);
  });

  it('the loader refuses a bad rule and defaults a missing one to none', () => {
    expect(variant(() => {})).not.toThrow();
    for (const bad of [0, 249, 1000, 1500, 500.5, -500, Number.NaN, '500', null]) {
      expect(variant((b) => { b['ownRule'] = { kind: 'quick-deep-scan', scanPermille: bad }; }), String(bad)).toThrow();
    }
    expect(variant((b) => { b['ownRule'] = { kind: 'quick-mining', scanPermille: 500 }; })).toThrow();
    expect(variant((b) => { b['ownRule'] = { kind: 'quick-deep-scan', scanPermille: 500, extra: 1 }; })).toThrow();
    expect(variant((b) => { b['ownRule'] = 'quick-deep-scan'; })).toThrow();
    const raw = rawContent() as unknown as { hulls: { hulls: Record<string, unknown>[] } };
    delete raw.hulls.hulls.find((h) => h['id'] === BELL)!['ownRule'];
    expect(loadContent(raw as never).hulls.get(BELL)!.ownRule).toBeNull();
  });

  it('the Workshop and hangar words come from the same count the scanner uses', () => {
    expect(scanSeconds(60)).toBe('2 s');
    expect(scanSeconds(30)).toBe('1 s');
    expect(scanSeconds(45)).toBe('1.5 s');
    expect(ownRuleWords(content, BELL)).toEqual({ label: 'Resonance scanner', value: 'Deep scans take 1 s (usually 2 s)', short: 'Deep scans in 1 s' });
    expect(ownRuleWords(content, 'hull.vela.lantern')).toBeNull();
    const state = { ...createNewGame(content), hullId: BELL };
    const rows = advancedStats(content, shipStats(content, state), BELL);
    expect(rows.find((r) => r.label === 'Resonance scanner')?.value).toBe('Deep scans take 1 s (usually 2 s)');
    expect(advancedStats(content, shipStats(content, state), 'hull.vela.lantern').some((r) => r.label === 'Resonance scanner')).toBe(false);
    expect(advancedStats(content, shipStats(content, state)).some((r) => r.label === 'Resonance scanner')).toBe(false);
    // The DEEP SCAN button's reason and progress, from the same count.
    const begun = scanning(BELL);
    const idle = selectTarget(content, { ...begun, scanner: { ...begun.scanner, deep: null } })!;
    expect(idle.secondary).toMatchObject({ kind: 'deep-scan', label: 'DEEP SCAN', reason: '1 s · reveals contents or yield' });
    const half = selectTarget(content, { ...begun, scanner: { ...begun.scanner, deep: { target: begun.target!, ticks: 15 } } })!;
    expect(half.secondary).toMatchObject({ kind: 'deep-scan', label: 'SCANNING 50%', progress: 0.5 });
    const lantern = scanning('hull.vela.lantern');
    expect(selectTarget(content, { ...lantern, scanner: { ...lantern.scanner, deep: null } })!.secondary).toMatchObject({ reason: '2 s · reveals contents or yield' });
  });
});
