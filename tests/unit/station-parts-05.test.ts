import { describe, expect, it } from 'vitest';
import { FARWATCH_LAB, FARWATCH_LAB_KIT } from '../../src/render/ports/farwatch-lab.ts';
import { NINTH_KIT } from '../../src/render/ports/ninth.ts';
import { PROCESSION_WATCH, PROCESSION_WATCH_KIT } from '../../src/render/ports/procession-watch.ts';
import {
  STATION_KITS,
  breathSwell,
  dishWant,
  dockCameraOffset,
  fanSinging,
  fanSpread,
  fanVanes,
  lampLit,
  ribbonPoints,
  walkerPoints,
  type Offset,
} from '../../src/render/station-life.ts';

/**
 * M7-STATION-05's parts (src/render/station-life.ts): Procession Watch's breathing sacs, ribbon vanes, singing feather
 * fan and Nimbri walkers; Farwatch Lab's fronds, listening hydrophones and soft cradles; the docking view's per-berth
 * aim (the Ninth's Inner Landing). Pure functions of the clock and the cues; Reduce motion holds each still.
 */

const PW = PROCESSION_WATCH_KIT;
const FW = FARWATCH_LAB_KIT;
const times = Array.from({ length: 200 }, (_, i) => i * 0.137);

describe('Procession Watch parts', () => {
  it('the sacs breathe a pixel out and back, each out of step; still: settled', () => {
    expect(PW.breaths!.length).toBe(4);
    for (const b of PW.breaths!) {
      const seen = new Set(times.map((t) => breathSwell(b, t, false)));
      expect([...seen].sort()).toEqual([0, 1]);
      for (const t of times) expect(breathSwell(b, t, true)).toBe(0);
    }
    const phases = PW.breaths!.map((b) => b.phase);
    expect(new Set(phases).size).toBe(phases.length);
  });

  it('the ribbon vanes ripple from a still root and hang straight under Reduce motion', () => {
    expect(PW.ribbons!.length).toBeGreaterThanOrEqual(4);
    for (const r of PW.ribbons!) {
      const still = ribbonPoints(r, 3, true);
      expect(still[0]).toEqual([Math.round(r.from[0]), Math.round(r.from[1])]);
      // Straight: every point on the hang's line (within rounding).
      for (const p of still) expect(Math.abs((p[0] - r.from[0]) * Math.cos(r.dir) + (p[1] - r.from[1]) * Math.sin(r.dir))).toBeLessThanOrEqual(1);
      // Moving: the root stays, the tip swings no further than its amplitude, and it does move.
      const tips = times.map((t) => ribbonPoints(r, t, false)).map((pts) => {
        expect(pts[0]).toEqual(still[0]);
        for (let i = 1; i < pts.length; i++) expect(Math.max(Math.abs(pts[i]![0] - pts[i - 1]![0]), Math.abs(pts[i]![1] - pts[i - 1]![1]))).toBeLessThanOrEqual(1 + r.amp);
        return pts[pts.length - 1]!;
      });
      expect(new Set(tips.map((p) => p.join(','))).size).toBeGreaterThan(1);
      const stillTip = still[still.length - 1]!;
      for (const p of tips) expect(Math.hypot(p[0] - stillTip[0], p[1] - stillTip[1])).toBeLessThanOrEqual(r.amp + 1.5);
    }
  });

  it('the feather fan opens while the mast sings and folds between; the cyan lamp sings only while it is open; still: open, lamp lit', () => {
    const fan = PW.fans![0]!;
    const lamp = PW.lamps.find((l) => l.pattern !== undefined)!;
    expect(lamp.at).toEqual([0, PROCESSION_WATCH.mast.lamp]);
    for (let i = 0; i < 160; i++) {
      const t = i * 0.05;
      const spread = fanSpread(fan, t, false);
      expect(spread).toBeGreaterThanOrEqual(fan.folded - 1e-9);
      expect(spread).toBeLessThanOrEqual(fan.open + 1e-9);
      if (!fanSinging(fan, t, false)) expect(spread).toBeCloseTo(fan.folded, 9);
      if (lampLit(lamp, t, false)) expect(fanSinging(fan, t, false), `t ${t}`).toBe(true);
    }
    expect(Math.max(...times.map((t) => fanSpread(fan, t, false)))).toBeGreaterThan(fan.open - 0.1);
    expect(fanSpread(fan, 2, true)).toBe(fan.open);
    expect(fanSinging(fan, 7.9, true)).toBe(true);
    expect(lampLit(lamp, 7.9, true)).toBe(true);
    // Seven vanes, symmetric about north, rooted at the boss, the middle one the longest.
    const vanes = fanVanes(fan, fan.open);
    expect(vanes.length).toBe(fan.vanes);
    for (const [root] of vanes) expect(root).toEqual(fan.at);
    for (let i = 0; i < vanes.length; i++) {
      const a = vanes[i]![1];
      const b = vanes[vanes.length - 1 - i]![1];
      expect(a[0] - fan.at[0] + (b[0] - fan.at[0])).toBe(0);
      expect(a[1]).toBe(b[1]);
    }
    const mid = vanes[Math.floor(vanes.length / 2)]![1];
    expect(mid).toEqual([fan.at[0], fan.at[1] - fan.length]);
  });

  it('Nimbri walk the window ring, half each way; still: none', () => {
    const w = PW.walkers![0]!;
    expect(w.r).toBe(PROCESSION_WATCH.hall.windows);
    for (const t of times) {
      const pts = walkerPoints(w, t, false);
      expect(pts.length).toBe(w.count);
      for (const p of pts) expect(Math.abs(Math.hypot(p[0] - w.at[0], p[1] - w.at[1]) - w.r)).toBeLessThanOrEqual(1);
      expect(walkerPoints(w, t, true)).toEqual([]);
    }
    expect(walkerPoints(w, 1, false)).not.toEqual(walkerPoints(w, 4, false));
  });

  it('the telescope tracks its own aims (the comet north-east), not the gates; still: north', () => {
    const dish = PW.dishes![0]!;
    const gates: Offset[] = [[-2000, 0]];
    for (const t of times) {
      const h = dishWant(dish, gates, null, t, false);
      // North-east: between north and east.
      expect(h).toBeGreaterThan(0);
      expect(h).toBeLessThan(Math.PI / 2);
      expect(dishWant(dish, gates, null, t, true)).toBe(0);
    }
  });
});

describe('Farwatch Lab parts', () => {
  it('the hydrophones turn to your ship when it is near and back to their watch when it is not; still: north', () => {
    const phones = FW.dishes!.filter((d) => d.listen !== undefined);
    expect(phones.length).toBe(FARWATCH_LAB.hydrophones.length);
    for (const d of phones) {
      const near: Offset = [d.at[0] - 300, d.at[1]];
      expect(dishWant(d, [], near, 5, false)).toBeCloseTo(-Math.PI / 2, 9);
      const below: Offset = [d.at[0], d.at[1] + 200];
      expect(Math.abs(dishWant(d, [], below, 5, false))).toBeCloseTo(Math.PI, 9);
      const far: Offset = [d.at[0] + d.listen! + 50, d.at[1]];
      const watch = dishWant(d, [], far, 5, false);
      expect(watch).not.toBeCloseTo(Math.PI / 2, 3);
      expect(watch).toBe(dishWant(d, [], null, 5, false));
      expect(dishWant(d, [], near, 5, true)).toBe(0);
    }
  });

  it('the cradles close on soft green pads, not steel', () => {
    expect(FW.clamps.length).toBe(FARWATCH_LAB.cradles.length * 2 + 2);
    for (const c of FW.clamps) {
      expect(c.ram).toBe('soft');
      expect(c.sprite).toBe(`${FARWATCH_LAB.sprite}.pad`);
    }
  });

  it('the garden fronds sway in the dome and hang still under Reduce motion', () => {
    for (const r of FW.ribbons!) {
      expect(Math.hypot(r.from[0], r.from[1]) + r.length).toBeLessThanOrEqual(FARWATCH_LAB.dome.r);
      const still = ribbonPoints(r, 2, true);
      expect(ribbonPoints(r, 7, true)).toEqual(still);
    }
  });
});

describe('the docking view aim (M7-STATION-05)', () => {
  it('is none unless a kit names the berth', () => {
    expect(dockCameraOffset(undefined, 'x')).toEqual([0, 0]);
    expect(dockCameraOffset(PW, null)).toEqual([0, 0]);
    for (const kit of Object.values(STATION_KITS)) for (const c of kit.dockCamera ?? []) expect(dockCameraOffset(kit, c.berth)).toEqual(c.offset);
  });

  it("the Ninth's Inner Landing looks up toward the tower, so the tower stays in view while you land", () => {
    const aims = NINTH_KIT.dockCamera ?? [];
    expect(aims.length).toBe(1);
    const [dx, dy] = dockCameraOffset(NINTH_KIT, aims[0]!.berth);
    expect(dx).toBe(0);
    expect(dy).toBeLessThan(0);
    // Not so far the ship leaves the phone view (a phone's half height is about 180 world units at the flight zoom).
    expect(Math.abs(dy)).toBeLessThanOrEqual(140);
    expect(aims[0]!.berth).toMatch(/inner-landing/);
  });
});
