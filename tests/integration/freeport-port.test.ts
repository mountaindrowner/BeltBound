import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content, HullClass, StationDef } from '../../src/domain/content-types.ts';
import { assignBerth, berthFor, dockPose, hullReach, sequenceTicks, stationCircles } from '../../src/domain/docking.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame, generateSectorRocks, liftedRocks } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { FREEPORT, FREEPORT_KIT, SPAR_BERTH, polar, sparBerth } from '../../src/render/ports/freeport.ts';
import { STATION_KITS, kitSprites, stationCues } from '../../src/render/station-life.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { assertInvariants, cmd, must, openWorld, rawContent } from './helpers.ts';

/**
 * M7-STATION-03: the Freeport as a port, on the pilot's docking system (src/domain/docking.ts). Twelve free spars for
 * small and medium ships (first come, first served: the spar whose mouth is nearest), the two hold doors for heavies,
 * the Yoke and the Stern Bollards for capitals. Built round the old station's place without moving any rock but the one
 * the paper lifts (asteroid.139), and without moving any contact.
 */

const content = bundledContent();
const SECTOR = 'sector.drift.freeport';
const sector = content.sectors.get(SECTOR)!;
const fp = sector.stations.find((s) => s.id === 'station.drift.freeport')!;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const COAST: FlightInput = { thrust: { x: 0, y: 0 }, brake: false };
const BY_CLASS: Record<HullClass, string> = { S: 'hull.union.kestrel', M: 'hull.union.mule', H: 'hull.union.titan', C: 'hull.helix.dominion' };
const berth = (id: string) => fp.berths.find((b) => b.id === id)!;

function run(s: GameState, ticks: number, events: GameEvent[] = [], input: FlightInput = HOLD): GameState {
  let out = s;
  for (let i = 0; i < ticks; i++) {
    const r = stepWorld(content, out, input);
    out = r.state;
    events.push(...r.events);
  }
  return out;
}

/** In the Freeport's sector in a hull, stopped at (x, y), no raids due. */
function flying(hullId: string, x: number, y: number, heading = 0): GameState {
  const s0 = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const s = enterSector(content, s0, SECTOR, x, y, heading, []);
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

/** Open points inside the dock reach, clear of the hull by the ship's radius, round the station. */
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

function dockFrom(s: GameState): { state: GameState; events: GameEvent[]; berth: string } {
  const r = applyCommand(content, s, cmd({ type: 'Dock', station: fp.id }));
  if (!r.ok) throw new Error(r.code);
  const seq = r.value.state.docking!;
  const events: GameEvent[] = [...r.value.events];
  const end = run(r.value.state, sequenceTicks(seq) + 1, events);
  return { state: end, events, berth: seq.berth.id! };
}

describe('the Freeport as a port: content and geometry', () => {
  it('is drawn at 1x as the port, and its berths are where its picture puts them', () => {
    expect(fp.sprite).toBe(FREEPORT.sprite);
    expect(fp.scale).toBe(1);
    expect([fp.x, fp.y]).toEqual([0, -80]);
    expect(fp.berths).toHaveLength(16);
    expect([...new Set(fp.berths.flatMap((b) => b.classes))].sort()).toEqual(['C', 'H', 'M', 'S']);
    // Twelve spars numbered 1 to 13 with no 4 (Spar 4 is an empty bracket), each berth off its tip, nose to the spar.
    expect(FREEPORT.spars.map((s) => s.n)).toEqual([1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(FREEPORT.spars.some((s) => s.bearing === FREEPORT.bracket.bearing)).toBe(false);
    for (const s of FREEPORT.spars) {
      const b = berth(`berth.freeport.spar-${s.n}`);
      expect(b).toMatchObject({ name: `Spar ${s.n}`, kind: 'hangar', classes: ['S', 'M'], takesRock: false, exit: null });
      const [tx, ty] = polar(s.tip, s.bearing);
      expect(Math.abs(Math.hypot(b.x - tx, b.y - ty) - SPAR_BERTH)).toBeLessThanOrEqual(1.5);
      // The nose points back along the spar: a step forward from the berth is a step toward the tip.
      const nx = b.x + Math.sin(b.heading) * 10;
      const ny = b.y - Math.cos(b.heading) * 10;
      expect(Math.hypot(nx - tx, ny - ty)).toBeLessThan(SPAR_BERTH - 8);
      expect(sparBerth(s)).toMatchObject({ x: b.x, y: b.y, mouthX: b.mouthX, mouthY: b.mouthY });
    }
    // Spars of uneven length: no two neighbours the same.
    const tips = FREEPORT.spars.map((s) => s.tip);
    for (let i = 1; i < tips.length; i++) expect(tips[i]).not.toBe(tips[i - 1]);
    expect(berth(FREEPORT.portHold.berth)).toMatchObject({ kind: 'bay', classes: ['H'], x: FREEPORT.portHold.x, y: FREEPORT.portHold.y });
    expect(berth(FREEPORT.starboardHold.berth)).toMatchObject({ kind: 'bay', classes: ['H'], x: FREEPORT.starboardHold.x, y: FREEPORT.starboardHold.y });
    expect(berth(FREEPORT.yoke.berth)).toMatchObject({ name: 'The Yoke', kind: 'clamp', classes: ['C'], x: 0, y: FREEPORT.yoke.y });
    expect(berth(FREEPORT.bollards.berth)).toMatchObject({ name: 'Stern Bollards', kind: 'clamp', classes: ['C'], x: 0, y: FREEPORT.bollards.y });
    expect(fp.berths.filter((b) => b.takesRock)).toEqual([]);
  });

  it('rebuilt, it keeps every rock id and place but asteroid.139, and every contact where it was', () => {
    expect(fp.fieldLayout).toEqual({ x: 0, y: -80, r: 42 });
    // The field as the old station laid it out: 168 across at 2x, at the same place, nothing lifted.
    const before: Content = { ...content, sectors: new Map([...content.sectors].map(([id, x]) => [id, id === SECTOR ? { ...x, stations: x.stations.map((st) => ({ ...st, collisionRadius: 84, scale: 2, fieldLayout: null, hull: [], berths: [] })) } : x])) };
    const old = generateSectorRocks(before, SECTOR);
    const now = generateSectorRocks(content, SECTOR);
    const byId = new Map(old.map((a) => [a.id, a]));
    for (const a of now) expect(a).toEqual(byId.get(a.id));
    const lifted = old.filter((a) => !now.some((b) => b.id === a.id));
    expect(lifted.map((a) => a.id)).toEqual(['asteroid.139']);
    expect(liftedRocks(content, SECTOR)).toEqual(lifted);
    for (const a of now) for (const c of stationCircles(fp)) expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(c.radius + a.radius);
    // Sorrel's harbour office and Vess's salvage board stay where they were, clear of the hull and of every mouth.
    const at = Object.fromEntries(sector.contacts.map((c) => [c.id, c]));
    expect([at['contact.sorrel-vane']!.x, at['contact.sorrel-vane']!.y]).toEqual([-340, 120]);
    expect([at['contact.vess-nine']!.x, at['contact.vess-nine']!.y]).toEqual([360, 90]);
    for (const c of sector.contacts) {
      for (const h of stationCircles(fp)) expect(Math.hypot(c.x - h.x, c.y - h.y), c.id).toBeGreaterThan(h.radius + c.collisionRadius);
      for (const b of fp.berths) {
        const w = b.classes.includes('C') ? 113 : b.classes.includes('H') ? 58 : 32;
        expect(Math.hypot(c.x - fp.x - b.mouthX, c.y - fp.y - b.mouthY), `${c.id} ${b.id}`).toBeGreaterThan(w + c.collisionRadius);
      }
    }
  });

  it('the moving parts belong to its berths, every berth has its lights and its hold, and their art is compiled', () => {
    expect(STATION_KITS[fp.sprite]).toBe(FREEPORT_KIT);
    const ids = new Set(fp.berths.map((b) => b.id));
    const k = FREEPORT_KIT;
    for (const part of [...k.clamps, ...k.chases, ...(k.lines ?? [])]) expect(ids.has(part.berth), part.berth).toBe(true);
    for (const b of fp.berths) {
      expect(k.chases.some((c) => c.berth === b.id), b.id).toBe(true);
      // A spar takes a ship on a line, lit by its tip lamp only while it is offered or in use; holds by three clamps
      // at the door, the Yoke and the Bollards by two.
      if (b.kind === 'hangar') {
        expect((k.lines ?? []).filter((l) => l.berth === b.id), b.id).toHaveLength(1);
        expect(k.lamps.filter((l) => l.berth === b.id && l.onlyInUse === true), b.id).toHaveLength(1);
      } else expect(k.clamps.filter((c) => c.berth === b.id), b.id).toHaveLength(b.kind === 'bay' ? 3 : 2);
    }
    const art = buildArt();
    for (const id of kitSprites(k)) expect(art.sprites.has(id), id).toBe(true);
    // The body stays inside the 544 recipe limit; the yoke and the bollards are shown past it.
    const meta = art.sprites.get(fp.sprite)!;
    expect(meta.raster.width).toBeLessThanOrEqual(544);
    expect(meta.raster.height).toBeLessThanOrEqual(544);
    for (const id of [`${fp.sprite}.yoke`, `${fp.sprite}.bollards`]) expect((k.shows ?? []).some((s) => s.sprite === id && s.when === undefined && s.unless === undefined)).toBe(true);
    // The tank's bubbles, the crane's foot and the dish are on the body.
    const on = (x: number, y: number): boolean => x + meta.pivot[0] >= 0 && x + meta.pivot[0] < meta.raster.width && y + meta.pivot[1] >= 0 && y + meta.pivot[1] < meta.raster.height;
    for (const b of k.bubbles ?? []) expect(on(b.x0, b.y0) && on(b.x1, b.y1)).toBe(true);
    for (const j of k.jibs ?? []) expect(on(j.base[0], j.base[1])).toBe(true);
    for (const d of k.dishes ?? []) expect(on(d.at[0], d.at[1])).toBe(true);
  }, 60_000);

  it('the free spar nearest you lights as you come in: the lamp the harbour offers is the berth docking would give', () => {
    const s = flying(BY_CLASS.S, fp.x + 420, fp.y - 40);
    const offered = berthFor(content, s, fp)!.id!;
    expect(offered).toMatch(/^berth\.freeport\.spar-/);
    const base = stationCues(FREEPORT_KIT, { x: fp.x, y: fp.y, berths: fp.berths }, 0, false, null, []);
    const lit = (cues: typeof base): string[] => FREEPORT_KIT.lamps.filter((l) => l.onlyInUse === true && l.berth !== undefined && (cues.offered === l.berth || cues.moored.has(l.berth) || cues.approaching.has(l.berth))).map((l) => l.berth!);
    expect(lit(base)).toEqual([]);
    expect(lit({ ...base, offered })).toEqual([offered]);
  });
});

describe('every class docks at the Freeport', () => {
  const kinds: Record<HullClass, string> = { S: 'hangar', M: 'hangar', H: 'bay', C: 'clamp' };
  for (const cls of ['S', 'M', 'H', 'C'] as const) {
    it(`class ${cls}: the autopilot takes it to a ${kinds[cls]} in 3 to 5 seconds, never through the hull, and out again`, () => {
      const hull = content.hulls.get(BY_CLASS[cls])!;
      const points = openPoints(fp, hull.collisionRadius);
      expect(points.length).toBeGreaterThan(8);
      for (const p of points) {
        const s0 = flying(hull.id, p.x, p.y, Math.atan2(p.x - fp.x, -(p.y - fp.y)));
        const r = applyCommand(content, s0, cmd({ type: 'Dock', station: fp.id }));
        if (!r.ok) throw new Error(`${r.code} at ${p.x.toFixed(0)},${p.y.toFixed(0)}`);
        const seq = r.value.state.docking!;
        expect(seq.berth.kind).toBe(kinds[cls]);
        expect(sequenceTicks(seq) / 30).toBeGreaterThanOrEqual(3);
        expect(sequenceTicks(seq) / 30).toBeLessThanOrEqual(5);
        for (let k = 0; k < seq.lineupEnd; k++) {
          const at = dockPose(seq, k);
          for (const c of stationCircles(fp)) expect(Math.hypot(at.x - c.x, at.y - c.y), `${cls} k=${k}`).toBeGreaterThan(c.radius + hull.collisionRadius * 0.5);
        }
        const end = run(r.value.state, sequenceTicks(seq) + 1);
        expect(end.dockedAt).toBe(fp.id);
        expect([end.ship.x, end.ship.y, end.ship.heading]).toEqual([seq.berth.x, seq.berth.y, seq.berth.heading]);
        assertInvariants(content, end);
        // Out from its own berth, clear of the hull.
        const u = applyCommand(content, end, cmd({ type: 'Undock' }));
        if (!u.ok) throw new Error(u.code);
        expect(u.value.state.docking!.berth.id).toBe(seq.berth.id);
        const out = run(u.value.state, sequenceTicks(u.value.state.docking!));
        for (const c of stationCircles(fp)) expect(Math.hypot(out.ship.x - c.x, out.ship.y - c.y)).toBeGreaterThan(c.radius + hull.collisionRadius - 1e-6);
        assertInvariants(content, out);
      }
    });
  }

  it('first come, first served: off each spar’s mouth, that spar', () => {
    for (const s of FREEPORT.spars) {
      const b = sparBerth(s);
      const [ox, oy] = polar(30, s.bearing);
      for (const cls of ['S', 'M'] as const) expect(dockFrom(flying(BY_CLASS[cls], fp.x + b.mouthX + ox, fp.y + b.mouthY + oy)).berth, `${cls} ${b.id}`).toBe(b.id);
    }
    // A heavy goes to the hold nearer it, a capital to the Yoke or the Bollards nearer it.
    expect(assignBerth(fp, 'H', fp.x - 300, fp.y - 260)!.id).toBe(FREEPORT.portHold.berth);
    expect(assignBerth(fp, 'H', fp.x + 300, fp.y + 260)!.id).toBe(FREEPORT.starboardHold.berth);
    expect(assignBerth(fp, 'C', fp.x - 200, fp.y - 500)!.id).toBe(FREEPORT.yoke.berth);
    expect(assignBerth(fp, 'C', fp.x - 200, fp.y + 500)!.id).toBe(FREEPORT.bollards.berth);
  });

  it('by hand: flying slowly into a spar’s mouth from outside catches it; sideways or from inside does not', () => {
    const b = berth('berth.freeport.spar-11');
    const at = (s: GameState, speed: number): GameState => {
      const len = Math.hypot(b.x - b.mouthX, b.y - b.mouthY);
      const ux = (b.x - b.mouthX) / len;
      const uy = (b.y - b.mouthY) / len;
      const back = b.captureRadius + 0.3;
      return { ...s, ship: { x: fp.x + b.mouthX - ux * back, y: fp.y + b.mouthY - uy * back, vx: ux * speed, vy: uy * speed, heading: b.heading, throttle: 0, spin: 0 } };
    };
    const captured = (s: GameState): string | null => stepWorld(content, s, COAST).state.docking?.berth.id ?? null;
    expect(captured(at(flying(BY_CLASS.S, 0, 0), 20))).toBe(b.id);
    expect(captured(at(flying(BY_CLASS.M, 0, 0), 20))).toBe(b.id);
    // A heavy does not tie up at a spar.
    expect(captured(at(flying(BY_CLASS.H, 0, 0), 20))).toBeNull();
    const side = at(flying(BY_CLASS.S, 0, 0), 20);
    expect(captured({ ...side, ship: { ...side.ship, heading: side.ship.heading + Math.PI / 2 } })).toBeNull();
    const inside = at(flying(BY_CLASS.S, 0, 0), 20);
    expect(captured({ ...inside, ship: { ...inside.ship, x: fp.x + b.mouthX, y: fp.y + b.mouthY } })).toBeNull();
  });
});

describe('the loader and the words', () => {
  it('refuses a seventeenth berth; sixteen load', () => {
    const raw = rawContent();
    const sectors = JSON.parse(JSON.stringify(raw.sectors)) as { sectors: { id: string; stations: { id: string; berths: Record<string, unknown>[] }[] }[] };
    const st = sectors.sectors.find((x) => x.id === SECTOR)!.stations[0]!;
    expect(st.berths).toHaveLength(16);
    expect(() => loadContent({ ...raw, sectors })).not.toThrow();
    st.berths.push({ ...st.berths[0]!, id: 'berth.freeport.spar-14' });
    expect(() => loadContent({ ...raw, sectors })).toThrow();
  });

  it("every berth hails in Sorrel's drafted words with its own name (wired M7-WORLD-05), and no name has an em dash", () => {
    // narrative/passes/2026-12-10-station-batch-3-words.md, wired as text like Banda's and Varga's (DECISIONS 2026-12-11).
    for (const b of fp.berths) {
      const verb = b.name === 'Stern Bollards' ? 'are' : 'is';
      expect(b.hail, b.id).toEqual({ text: `Sorrel: “Harbour office. ${b.name} ${verb} free. Mind the Klykk pod; it is newer than the chart.”`, short: 'Sorrel: Mind the Klykk pod.' });
      expect(b.name.includes(String.fromCharCode(0x2014))).toBe(false);
    }
  });
});
