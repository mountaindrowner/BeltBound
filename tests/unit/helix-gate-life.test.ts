import { describe, expect, it } from 'vitest';
import { HELIX_GATE_KIT } from '../../src/render/ports/helix-gate.ts';
import { kitBerths, lampLit, lampOn, stationCues, type CuePlayer } from '../../src/render/station-life.ts';
import { bundledContent } from '../../src/content/bundled.ts';

/**
 * M7-STATION-04: Helix Gate's welding arcs on the capital in Slip A. They spark on their own patterns, go dark while the
 * player's own ship uses the slip (no welding on your hull), and are dark under Reduce motion (no sparks). Render only.
 */

const content = bundledContent();
const hg = content.sectors.get('sector.kepler.helix-gate')!.stations.find((s) => s.id === 'station.kepler.helix-gate')!;
const SLIP_A = 'berth.helix-gate.slip-a';
const SLIP_B = 'berth.helix-gate.slip-b';
const welds = HELIX_GATE_KIT.lamps.filter((l) => l.weld !== undefined);
const at = (berth: string): CuePlayer => {
  const b = hg.berths.find((x) => x.id === berth)!;
  return { berth, kind: 'docked', phase: null, u: 1, heading: b.heading, size: [192, 288], x: hg.x + b.x, y: hg.y + b.y };
};
const sparks = (l: (typeof welds)[number], cues?: Parameters<typeof lampLit>[3]): string =>
  Array.from({ length: 64 }, (_, i) => (lampLit(l, (i + 0.5) * (l.seconds / 64), false, cues) ? '1' : '0')).join('');

describe('Helix Gate: the welding arcs in Slip A', () => {
  it('three arcs on the slip, each on its own pattern, out of step with the others', () => {
    expect(welds).toHaveLength(3);
    for (const l of welds) expect(l.weld).toBe(SLIP_A);
    expect(kitBerths(HELIX_GATE_KIT)).toContain(SLIP_A);
    const runs = welds.map((l) => sparks(l, { holds: () => false, player: null }));
    for (const r of runs) {
      expect(r).toContain('1');
      expect(r).toContain('0');
    }
    expect(new Set(runs).size).toBe(3);
  });

  it('dark under Reduce motion, and while the player is in Slip A; working while the player is anywhere else', () => {
    for (const l of welds) {
      expect(lampLit(l, 0.3, true)).toBe(false);
      expect(lampLit(l, 0.3, true, { holds: () => false, player: null })).toBe(false);
      expect(sparks(l, { holds: () => false, player: at(SLIP_A) })).toBe('0'.repeat(64));
      expect(sparks(l, { holds: () => false, player: at(SLIP_B) })).toBe(sparks(l, { holds: () => false, player: null }));
    }
    // Through the scene's cues, as the renderer asks: none lit with the player moored in Slip A, or under Reduce motion.
    const cues = (still: boolean, player: CuePlayer | null) => stationCues(HELIX_GATE_KIT, hg, 3, still, player, [], [], () => false);
    for (const l of welds) {
      expect(lampOn(l, cues(true, null))).toBe(false);
      expect(lampOn(l, cues(false, at(SLIP_A)))).toBe(false);
    }
    // Every other lamp still burns steady under Reduce motion.
    for (const l of HELIX_GATE_KIT.lamps.filter((x) => x.weld === undefined && x.when === undefined && x.unless === undefined && x.forPlayer !== true)) expect(lampLit(l, 0.3, true)).toBe(true);
  });
});
