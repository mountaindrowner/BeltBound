import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { DOCK_VIEW, dockViewTarget, GATHERING_VIEW, gatheringViewTarget } from '../../src/render/flight-camera.ts';
import { chaseLevels, clampWanted, cranePose, DOCK_NINE_KIT, doorWanted, easePart, halfExtent, lampLit, radarHeading, stationCues, type PlayerAtStation } from '../../src/render/station-life.ts';

/** M7-STATION-PILOT: Dock Nine's moving parts move for a reason, and hold still under Reduce motion. Render only. */

const content = bundledContent();
const nine = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
const BAY_ONE = 'berth.dock-nine.bay-one';
const ARM = 'berth.dock-nine.long-arm';
const PIER = 'berth.dock-nine.breakwater';
const at = (berth: string, kind: PlayerAtStation['kind'], phase: string | null, u = 0.5, size: readonly [number, number] = [40, 43], heading = 0): PlayerAtStation => ({ berth, kind, phase, u, heading, size });
const cues = (player: PlayerAtStation | null, traffic: { x: number; y: number }[] = [], still = false, t = 3) => stationCues(DOCK_NINE_KIT, nine, t, still, player, traffic);

describe('doors', () => {
  const door = DOCK_NINE_KIT.doors.find((d) => d.berth === BAY_ONE)!;
  it('go up as the player nears the mouth, stay up through the enter, and shut once moored', () => {
    expect(doorWanted(door, cues(null))).toBe(0);
    expect(doorWanted(door, cues(at(BAY_ONE, 'dock', 'lineup', 0.1)))).toBe(0);
    expect(doorWanted(door, cues(at(BAY_ONE, 'dock', 'lineup', 0.6)))).toBe(1);
    expect(doorWanted(door, cues(at(BAY_ONE, 'dock', 'enter')))).toBe(1);
    expect(doorWanted(door, cues(at(BAY_ONE, 'docked', null)))).toBe(0);
    expect(doorWanted(door, cues(at(BAY_ONE, 'undock', 'out')))).toBe(1);
    expect(doorWanted(door, cues(at(BAY_ONE, 'undock', 'turn')))).toBe(0);
    // The other bay's door stays shut.
    expect(doorWanted(DOCK_NINE_KIT.doors.find((d) => d.berth !== BAY_ONE)!, cues(at(BAY_ONE, 'dock', 'enter')))).toBe(0);
  });
  it('go up for traffic at the mouth', () => {
    const b = nine.berths.find((x) => x.id === BAY_ONE)!;
    expect(doorWanted(door, cues(null, [{ x: nine.x + b.mouthX, y: nine.y + b.mouthY + 40 }]))).toBe(1);
    expect(doorWanted(door, cues(null, [{ x: nine.x + b.mouthX, y: nine.y + b.mouthY + 400 }]))).toBe(0);
  });
  it('roll at their rate, or snap under Reduce motion', () => {
    expect(easePart(0, 1, 1.6, 0.05, false)).toBeCloseTo(0.08, 6);
    // A long frame (a hitch) moves it no more than a tenth of a second's worth.
    expect(easePart(0, 1, 1.6, 0.25, false)).toBeCloseTo(0.16, 6);
    expect(easePart(0, 1, 1.6, 0.25, true)).toBe(1);
    expect(easePart(0.9, 1, 1.6, 0.25, false)).toBe(1);
  });
});

describe('clamps', () => {
  const arm = DOCK_NINE_KIT.clamps.find((c) => c.berth === ARM)!;
  const pier = DOCK_NINE_KIT.clamps.find((c) => c.berth === PIER)!;
  it('rest until a ship locks, then reach its hull (no further than they can)', () => {
    expect(clampWanted(arm, cues(null))).toBe(arm.rest);
    expect(clampWanted(arm, cues(at(ARM, 'dock', 'lineup', 0.5, [72, 88], Math.PI / 2)))).toBe(arm.rest);
    const titan = clampWanted(arm, cues(at(ARM, 'dock', 'lock', 0.5, [112, 148], Math.PI / 2)));
    const dredger = clampWanted(arm, cues(at(ARM, 'docked', null, 1, [60, 100], Math.PI / 2)));
    expect(dredger).toBeGreaterThan(titan);
    expect(dredger).toBeLessThanOrEqual(arm.reach);
    // The Dominion at the pier, nose north: its side is 96 from its centre.
    const need = clampWanted(pier, cues(at(PIER, 'docked', null, 1, [192, 288], 0)));
    expect(need).toBeGreaterThanOrEqual(pier.rest);
    expect(need).toBeLessThanOrEqual(pier.reach);
  });
  it('a hull reaches half its width across its nose and half its length along it', () => {
    expect(halfExtent([40, 100], 0, Math.PI / 2)).toBeCloseTo(20, 6);
    expect(halfExtent([40, 100], Math.PI / 2, Math.PI / 2)).toBeCloseTo(50, 6);
    expect(halfExtent([40, 100], 0, 0)).toBeCloseTo(50, 6);
  });
});

describe('the chase, the crane, the radar and the beacon', () => {
  const chase = DOCK_NINE_KIT.chases.find((c) => c.berth === BAY_ONE)!;
  it('the chase runs toward the berth only while it is cleared; still under Reduce motion', () => {
    expect(chaseLevels(chase, cues(null)).every((v) => v < 1)).toBe(true);
    const a = chaseLevels(chase, cues(at(BAY_ONE, 'dock', 'lineup'), [], false, 1));
    const b = chaseLevels(chase, cues(at(BAY_ONE, 'dock', 'lineup'), [], false, 1.3));
    expect(a.filter((v) => v === 1).length).toBeGreaterThan(0);
    expect(a).not.toEqual(b);
    expect(chaseLevels(chase, cues(at(BAY_ONE, 'dock', 'lineup'), [], true)).every((v) => v === 1)).toBe(true);
  });
  it('the crane carries a box across and comes back empty; parked under Reduce motion', () => {
    const crane = DOCK_NINE_KIT.cranes[0]!;
    expect(cranePose(crane, crane.seconds * 0.3, false)).toMatchObject({ carrying: true });
    expect(cranePose(crane, crane.seconds * 0.7, false)).toMatchObject({ carrying: false });
    expect(cranePose(crane, crane.seconds * 0.5, false).x).toBe(crane.toX);
    expect(cranePose(crane, 123, true)).toEqual({ x: crane.fromX, trolleyY: crane.topY, carrying: false });
    for (let t = 0; t < crane.seconds; t += 0.25) {
      const p = cranePose(crane, t, false);
      expect(p.x).toBeGreaterThanOrEqual(crane.fromX - 1e-9);
      expect(p.x).toBeLessThanOrEqual(crane.toX + 1e-9);
    }
  });
  it('the radar turns once in its period; the beacon blinks; both still under Reduce motion', () => {
    const radar = DOCK_NINE_KIT.radars[0]!;
    expect(radarHeading(radar, radar.seconds / 4, false)).toBeCloseTo(Math.PI / 2, 6);
    expect(radarHeading(radar, 5, true)).toBe(0);
    const beacon = DOCK_NINE_KIT.lamps[0]!;
    const lit = Array.from({ length: 40 }, (_, i) => lampLit(beacon, (i * beacon.seconds) / 40, false));
    expect(lit.some(Boolean)).toBe(true);
    expect(lit.every(Boolean)).toBe(false);
    expect(lampLit(beacon, 0.9, true)).toBe(true);
  });
});

describe('the docking view', () => {
  it('centres between the ship and its berth and widens to fit both, no wider than its floor', () => {
    expect(dockViewTarget({ x: 0, y: 0 }, null, false, 40, 270)).toEqual({ share: 0, zoom: 1 });
    const near = dockViewTarget({ x: 0, y: 0 }, { x: 0, y: 40 }, false, 40, 270);
    const far = dockViewTarget({ x: 0, y: 0 }, { x: 0, y: 400 }, false, 40, 270);
    expect(near.share).toBe(DOCK_VIEW.share);
    expect(far.zoom).toBeLessThan(near.zoom);
    expect(far.zoom).toBeGreaterThanOrEqual(DOCK_VIEW.zoomMin);
    expect(dockViewTarget({ x: 0, y: 0 }, { x: 0, y: 0 }, true, 40, 270)).toEqual({ share: 0, zoom: DOCK_VIEW.mooredZoom });
  });
});

describe('the gathering view (M8-ENDGAME Z1, the Homecoming party)', () => {
  const box = { x0: -250, y0: -95, x1: 150, y1: 230, near: 180 };
  it('frames the box while the ship is within reach of it, and stands down away from it or with no box', () => {
    expect(gatheringViewTarget({ x: 0, y: 0 }, null, 480, 270)).toBeNull();
    expect(gatheringViewTarget({ x: 0, y: 600 }, box, 480, 270)).toBeNull();
    expect(gatheringViewTarget({ x: 0, y: 0 }, box, 0, 270)).toBeNull();
    expect(gatheringViewTarget({ x: Number.NaN, y: 0 }, box, 480, 270)).toBeNull();
    const inside = gatheringViewTarget({ x: 0, y: 70 }, box, 480, 270)!;
    expect(inside.at).toEqual({ x: -50, y: 67.5 });
    expect(inside.share).toBe(GATHERING_VIEW.share);
    // The view holds the whole box: 325 tall in a 270 rest view needs a wider view, never past the floor.
    const centreY = 70 + (67.5 - 70) * inside.share;
    expect((270 / inside.zoom) * GATHERING_VIEW.fill / 2).toBeGreaterThanOrEqual(Math.max(box.y1 - centreY, centreY - box.y0) - 0.001);
    expect(inside.zoom).toBeGreaterThanOrEqual(GATHERING_VIEW.zoomMin);
    expect(inside.zoom).toBeLessThan(1);
    // Just outside the box but near: still framed; the further ship asks a wider view.
    const edge = gatheringViewTarget({ x: 300, y: 70 }, box, 480, 270)!;
    expect(edge.zoom).toBeLessThanOrEqual(inside.zoom);
  });

  it('Dock Nine\'s box fits the widest view on a phone (633 x 270) and a PC (480 x 270), and the ship never leaves the view (M8-ENDGAME-POLISH-01)', () => {
    const g = DOCK_NINE_KIT.gathering!;
    // Bounded by the widest view (the zoom floor) with the fill's margin: no guest cut at the top or bottom edge.
    expect(g.y1 - g.y0).toBeLessThanOrEqual((270 / GATHERING_VIEW.zoomMin) * GATHERING_VIEW.fill);
    for (const width of [633, 480]) {
      expect(g.x1 - g.x0).toBeLessThanOrEqual((width / GATHERING_VIEW.zoomMin) * GATHERING_VIEW.fill);
      // The ship anywhere in reach of the box (a grid round it): the view holds it, a margin inside every edge.
      for (let x = g.x0 - g.near; x <= g.x1 + g.near; x += 40) {
        for (let y = g.y0 - g.near; y <= g.y1 + g.near; y += 40) {
          const v = gatheringViewTarget({ x, y }, g, width, 270);
          if (v === null) continue;
          const cx = x + (v.at.x - x) * v.share;
          const cy = y + (v.at.y - y) * v.share;
          expect(Math.abs(x - cx) + GATHERING_VIEW.shipMargin, `${width}: ship at ${x},${y}`).toBeLessThanOrEqual(width / v.zoom / 2 + 0.001);
          expect(Math.abs(y - cy) + GATHERING_VIEW.shipMargin, `${width}: ship at ${x},${y}`).toBeLessThanOrEqual(270 / v.zoom / 2 + 0.001);
          expect(v.share).toBeGreaterThanOrEqual(0);
          expect(v.share).toBeLessThanOrEqual(GATHERING_VIEW.share);
        }
      }
    }
  });

  it('Dock Nine\'s kit frames its party from the garland on the lip, on the party flag until the guests go home', () => {
    expect(DOCK_NINE_KIT.gathering).toMatchObject({ when: 'side.homecoming.party', unless: 'side.homecoming.done' });
    const g = DOCK_NINE_KIT.gathering!;
    const garland = DOCK_NINE_KIT.lamps.filter((l) => l.when === 'side.homecoming.party').map((l) => l.at[1]);
    expect(g.y0).toBeLessThan(Math.max(...garland));
  });
});
