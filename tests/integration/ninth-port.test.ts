import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { HullClass, StationDef } from '../../src/domain/content-types.ts';
import { dockPose, hullReach, sequenceTicks, stationCircles } from '../../src/domain/docking.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { isSanctum, portsOf, stepSanctums } from '../../src/domain/sanctum.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { SCANNER_RANGE, stepWorld } from '../../src/domain/world-step.ts';
import { NINTH, NINTH_GEOM, NINTH_KIT, SANCTUM_PORTS } from '../../src/render/ports/ninth.ts';
import { STATION_KITS, apertureWanted, inWardHex, kitSprites, stationCues } from '../../src/render/station-life.ts';
import { trafficPlan } from '../../src/render/station-traffic.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { assertInvariants, cmd, must, openWorld } from './helpers.ts';

/**
 * M7-STATION-03: the Ninth as a port. Still a sanctum (Held-Chord, the four sigils, the hail, never a home port): now
 * with a ward gate through the bottom of its bubble. Small and medium ships come through the gate to the Inner Landing;
 * a heavy lies at the west of the outer clamp face, a capital at the east. Moved 200 north into a clearer patch; the
 * rock field ignores sanctums, so no rock moves (tests/integration/sanctum.test.ts).
 */

const content = bundledContent();
const SHOAL = 'sector.drift.glass-shoal';
const sector = content.sectors.get(SHOAL)!;
const ninth = sector.stations.find((s) => s.id === 'station.drift.ninth')!;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const COAST: FlightInput = { thrust: { x: 0, y: 0 }, brake: false };
const BY_CLASS: Record<HullClass, string> = { S: 'hull.union.kestrel', M: 'hull.union.mule', H: 'hull.union.titan', C: 'hull.helix.dominion' };
const berth = (id: string) => ninth.berths.find((b) => b.id === id)!;

function run(s: GameState, ticks: number, events: GameEvent[] = []): GameState {
  let out = s;
  for (let i = 0; i < ticks; i++) {
    const r = stepWorld(content, out, HOLD);
    out = r.state;
    events.push(...r.events);
  }
  return out;
}

function flying(hullId: string, x: number, y: number, heading = 0): GameState {
  const s0 = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const s = enterSector(content, s0, SHOAL, x, y, heading, []);
  const hull = content.hulls.get(hullId)!;
  return {
    ...s,
    hullId: hull.id,
    fit: {},
    combat: { ...s.combat, hull: hull.base.hull * 1000, shield: hull.base.shield * 1000 },
    encounter: { ...s.encounter, nextSpawnTick: null },
    ship: { x, y, vx: 0, vy: 0, heading, throttle: 0, spin: 0 },
  };
}

function openPoints(st: StationDef, radius: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (const d of [st.dockRadius - 4, st.dockRadius * 0.8, hullReach(st) + radius + 6]) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const x = st.x + Math.cos(a) * d;
      const y = st.y + Math.sin(a) * d;
      if (Math.hypot(x - st.x, y - st.y) > st.dockRadius) continue;
      if (stationCircles(st).every((c) => Math.hypot(x - c.x, y - c.y) > c.radius + radius)) out.push({ x, y });
    }
  }
  return out;
}

describe('the Ninth as a port: content and geometry', () => {
  it('is still a sanctum, drawn as its ward gate over a bubble twice the size, with three berths', () => {
    expect(isSanctum(ninth)).toBe(true);
    expect(portsOf(sector).some((s) => s.id === ninth.id)).toBe(false);
    expect([ninth.x, ninth.y]).toEqual([-700, -2000]);
    expect(ninth.sprite).toBe(NINTH.sprite);
    expect(SANCTUM_PORTS[ninth.sprite]).toMatchObject({ body: NINTH.body, geom: NINTH_GEOM });
    expect(ninth.collisionRadius).toBe(NINTH_GEOM.bubble);
    expect(ninth.sanctum?.hail).toBe('Your hull rings low, a little flat at the stern. Come in. Mind the step.');
    expect(ninth.berths.map((b) => [b.id, b.kind, b.classes])).toEqual([
      [NINTH.landing.berth, 'hangar', ['S', 'M']],
      [NINTH.westFace.berth, 'bay', ['H']],
      [NINTH.eastFace.berth, 'clamp', ['C']],
    ]);
    // The landing is inside the bubble, straight through the gate from its mouth; the turning body never reaches a
    // ship moored there (the widest it takes, a Mule, 88 long).
    const L = berth(NINTH.landing.berth);
    expect([L.x, L.y, L.heading, L.mouthX]).toEqual([0, NINTH.landing.y, 0, 0]);
    expect(Math.hypot(L.x, L.y)).toBeLessThan(ninth.collisionRadius);
    expect(L.mouthY).toBeGreaterThan(NINTH.gate.y + NINTH.gate.frame);
    expect(L.y - 44).toBeGreaterThan(NINTH.sweep);
    // The faces lie nose-on under their beams, outside the bubble.
    for (const id of [NINTH.westFace.berth, NINTH.eastFace.berth]) {
      const b = berth(id);
      expect(b.heading).toBe(0);
      expect(Math.hypot(b.x, b.y)).toBeGreaterThan(ninth.collisionRadius);
    }
  });

  it('its parts answer its berths, every berth has its hold and its lights, and its art is compiled', () => {
    expect(STATION_KITS[ninth.sprite]).toBe(NINTH_KIT);
    const k = NINTH_KIT;
    for (const b of ninth.berths) {
      expect(k.chases.some((c) => c.berth === b.id), b.id).toBe(true);
      if (b.kind === 'hangar') expect((k.apertures ?? []).filter((a) => a.berth === b.id)).toHaveLength(1);
      else expect(k.clamps.filter((c) => c.berth === b.id)).toHaveLength(3);
    }
    const art = buildArt();
    for (const id of [...kitSprites(k), NINTH.body]) expect(art.sprites.has(id), id).toBe(true);
    // The body turns about the rock's centre and stays inside its sweep.
    const body = art.sprites.get(NINTH.body)!;
    const [px, py] = body.pivot;
    for (let y = 0; y < body.raster.height; y++) for (let x = 0; x < body.raster.width; x++) if (body.raster.alpha(x, y) !== 0) expect(Math.hypot(x + 0.5 - px, y + 0.5 - py)).toBeLessThanOrEqual(NINTH.sweep + 1.5);
    // The readout sits on the west beam, in the dark plate painted for it.
    const fix = art.sprites.get(NINTH.sprite)!;
    const [rx, ry] = NINTH.readout;
    const fx = rx + fix.pivot[0] - NINTH.gate.x;
    const fy = ry + fix.pivot[1] - NINTH.gate.y;
    expect(fix.raster.alpha(fx, fy)).not.toBe(0);
    expect(fix.raster.alpha(fx + 6, fy + 4)).not.toBe(0);
  }, 60_000);

  it('the ward opens to the hull’s width plus six metres as it comes through, then shuts behind it', () => {
    const ap = NINTH_KIT.apertures![0]!;
    const L = berth(NINTH.landing.berth);
    const cueAt = (phase: string, u: number, kind: 'dock' | 'undock' = 'dock', size: readonly [number, number] = [40, 43]) =>
      stationCues(NINTH_KIT, { x: 0, y: 0, berths: ninth.berths }, 1, false, { berth: L.id, kind, phase, u, heading: 0, size, x: 0, y: L.y + 100 }, []);
    // A Kestrel is 40 wide: APERTURE 46 M (the paper's number).
    expect(apertureWanted(ap, cueAt('lineup', 0.2))).toMatchObject({ open: 0, width: 46 });
    const enter = apertureWanted(ap, cueAt('enter', 0.3));
    expect(enter.width).toBe(46);
    expect(enter.open).toBeGreaterThan(0);
    // The hole is just wide enough: the hull's half width fits across it, a hull six metres wider would not.
    expect(inWardHex(20, 0, enter.open)).toBe(true);
    expect(inWardHex(27, 0, enter.open)).toBe(false);
    expect(enter.ripple).not.toBeNull();
    expect(apertureWanted(ap, cueAt('lock', 0.5)).open).toBe(0);
    expect(apertureWanted(ap, cueAt('out', 0.2, 'undock')).open).toBeGreaterThan(0);
    // A Mule: 78, nearly as wide as the ward opens (its vertex radius).
    const mule = apertureWanted(ap, cueAt('enter', 0.3, 'dock', [72, 88]));
    expect(mule.width).toBe(78);
    expect(mule.open).toBeGreaterThan(ap.max - 2);
    expect(mule.open).toBeLessThanOrEqual(ap.max);
    // Nothing coming: shut, nothing read out.
    expect(apertureWanted(ap, stationCues(NINTH_KIT, { x: 0, y: 0, berths: ninth.berths }, 1, false, null, []))).toEqual({ open: 0, width: null, ripple: null });
  });

  it('has traffic at its landing like a port (the scene draws a kit sanctum’s lanes)', () => {
    const plan = trafficPlan({ ...sector, stations: sector.stations.filter((s) => !isSanctum(s) || STATION_KITS[s.sprite] !== undefined) });
    expect(plan.lanes.length).toBeGreaterThan(0);
  });
});

describe('every class docks at the Ninth', () => {
  const kinds: Record<HullClass, string> = { S: 'hangar', M: 'hangar', H: 'bay', C: 'clamp' };
  for (const cls of ['S', 'M', 'H', 'C'] as const) {
    it(`class ${cls}: to its ${kinds[cls]} in 3 to 5 seconds, round the bubble, and out again clear of it`, () => {
      const hull = content.hulls.get(BY_CLASS[cls])!;
      const points = openPoints(ninth, hull.collisionRadius);
      expect(points.length).toBeGreaterThan(8);
      for (const p of points) {
        const s0 = flying(hull.id, p.x, p.y, Math.atan2(p.x - ninth.x, -(p.y - ninth.y)));
        const r = applyCommand(content, s0, cmd({ type: 'Dock', station: ninth.id }));
        if (!r.ok) throw new Error(`${r.code} at ${p.x.toFixed(0)},${p.y.toFixed(0)}`);
        const seq = r.value.state.docking!;
        expect(seq.berth.kind).toBe(kinds[cls]);
        expect(sequenceTicks(seq) / 30).toBeGreaterThanOrEqual(3);
        expect(sequenceTicks(seq) / 30).toBeLessThanOrEqual(5);
        for (let k = 0; k < seq.lineupEnd; k++) {
          const at = dockPose(seq, k);
          for (const c of stationCircles(ninth)) expect(Math.hypot(at.x - c.x, at.y - c.y), `${cls} k=${k}`).toBeGreaterThan(c.radius + hull.collisionRadius * 0.5);
        }
        // The way in from the mouth to the landing is straight up through the gate's hole, inside the ward.
        if (cls === 'S' || cls === 'M') {
          for (let k = seq.lineupEnd; k < sequenceTicks(seq); k++) {
            const at = dockPose(seq, k);
            expect(Math.abs(at.x - ninth.x)).toBeLessThan(0.5);
          }
        }
        const end = run(r.value.state, sequenceTicks(seq) + 1);
        expect(end.dockedAt).toBe(ninth.id);
        expect([end.ship.x, end.ship.y, end.ship.heading]).toEqual([seq.berth.x, seq.berth.y, seq.berth.heading]);
        assertInvariants(content, end);
        const u = applyCommand(content, end, cmd({ type: 'Undock' }));
        if (!u.ok) throw new Error(u.code);
        expect(u.value.state.docking!.berth.id).toBe(seq.berth.id);
        const out = run(u.value.state, sequenceTicks(u.value.state.docking!));
        for (const c of stationCircles(ninth)) expect(Math.hypot(out.ship.x - c.x, out.ship.y - c.y)).toBeGreaterThan(c.radius + hull.collisionRadius - 1e-6);
        assertInvariants(content, out);
      }
    });
  }

  it('by hand: in through the gate’s mouth from outside, slowly, nose first', () => {
    const b = berth(NINTH.landing.berth);
    const at = (s: GameState, speed: number, heading = b.heading): GameState => {
      const back = b.captureRadius + 0.3;
      return { ...s, ship: { x: ninth.x + b.mouthX, y: ninth.y + b.mouthY + back, vx: 0, vy: -speed, heading, throttle: 0, spin: 0 } };
    };
    const captured = (s: GameState): string | null => stepWorld(content, s, COAST).state.docking?.berth.id ?? null;
    expect(captured(at(flying(BY_CLASS.S, 0, 0), 20))).toBe(b.id);
    expect(captured(at(flying(BY_CLASS.M, 0, 0), 20))).toBe(b.id);
    expect(captured(at(flying(BY_CLASS.H, 0, 0), 20))).toBeNull();
    expect(captured(at(flying(BY_CLASS.S, 0, 0), 20, Math.PI / 2))).toBeNull();
  });

  it('Held-Chord still hails you once as you come into the dock reach, wider now', () => {
    const s = flying(BY_CLASS.S, ninth.x, ninth.y + ninth.dockRadius + 1);
    const flags: Record<string, true> = { ...s.flags, [`seen.${ninth.id}`]: true };
    const outside = { ...s, flags };
    const inside = { ...outside, ship: { ...outside.ship, y: ninth.y + ninth.dockRadius - 20 } };
    const hail: GameEvent[] = [];
    stepSanctums(sector, outside, inside, SCANNER_RANGE, hail);
    expect(hail).toEqual([{ type: 'SanctumHailed', station: ninth.id }]);
  });
});
