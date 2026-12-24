import { describe, expect, it } from 'vitest';
import { electivePreview } from '../../src/application/elective-views.ts';
import { selectSaveSummary, SUMMARY_WORDS } from '../../src/application/save-summary.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { partStatus } from '../../src/domain/mastery.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { startConvoy } from '../../src/domain/scenarios.ts';
import { resolveCollisions } from '../../src/domain/sector.ts';
import type { ShipState } from '../../src/domain/flight.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { finale } from '../unit/endgame-helpers.ts';
import { HOLD } from './campaign-helpers.ts';
import { must, rawContent, steps } from './helpers.ts';
import { trialStart } from '../../tools/balance/electives.ts';

/**
 * M8-ENDGAME-POLISH-01: the owner's endgame notes. The title's Continue names the endgame, the Procession Haul says it
 * needs a mining hull, the convoys can always be escorted home, and the two cheaper hot paths (collisions and the
 * mastery step) give the same answers as before.
 */
const content = bundledContent();
const HAUL = 'elective.pale.procession-haul';
const LANE = 'elective.terminus.licensed-lane';

describe('the title\'s Continue on an endgame save', () => {
  it('names the endgame, not the chapter 6 side job still pinned on its journal; the chapter is the last one played', () => {
    const s = finale(content);
    expect(s.flags['charter.endgame']).toBe(true);
    expect(s.missions.pinned).toBe('mission.ch6.false-moon');
    const summary = selectSaveSummary(content, s, null, 0);
    expect(summary.mission).toBe(SUMMARY_WORDS.endgame);
    expect(summary.mission).toBe('Charter work');
    expect(summary.chapter).toBe(8);
  });

  it('names an elective run in hand; a save still in the story names its pinned job, else its first, as before', () => {
    const start = trialStart(content, finale(content), LANE, 'chapter8');
    const run = must(content, start, { type: 'StartElective', elective: LANE, tier: 2, option: null, conditions: [] });
    expect(selectSaveSummary(content, run, null, 0).mission).toBe('The Licensed Lane, tier 2');
    // The same save before 8.3's flag: the pinned job.
    const flags = Object.fromEntries(Object.entries(start.flags).filter(([k]) => k !== 'charter.endgame')) as GameState['flags'];
    const story: GameState = { ...start, flags };
    expect(selectSaveSummary(content, story, null, 0)).toMatchObject({ mission: '6.4 The Moon That Moves', chapter: 6 });
    // A new game: the first job.
    const fresh = createNewGame(content);
    const first = Object.keys(fresh.missions.active).sort((a, b) => [...content.missions.keys()].indexOf(a) - [...content.missions.keys()].indexOf(b))[0];
    const want = first === undefined ? null : `${content.missions.get(first)!.code} ${content.missions.get(first)!.title}`;
    expect(selectSaveSummary(content, fresh, null, 0).mission).toBe(want);
  });
});

describe('the Procession Haul on the Charter board', () => {
  it('says plainly it needs a mining hull that can cut ice, ahead of the class and damage', () => {
    expect(content.electives.get(HAUL)!.fitNote).toBe('Needs a mining hull that can cut ice');
    const p = electivePreview(content, trialStart(content, finale(content), HAUL, 'chapter8'), { elective: HAUL, tier: 1, option: null, conditions: [] })!;
    const fit = p.facts.find((f) => f.label === 'Recommended fit')!;
    expect(fit.text).toMatch(/^Needs a mining hull that can cut ice · A heavy hull, 80 sustained damage · yours: /);
    // Every other elective's fit line is as it was (no note).
    for (const def of content.electives.values()) if (def.id !== HAUL) expect(def.fitNote ?? null, def.id).toBeNull();
  });

  it('the loader refuses an empty or overlong note', () => {
    for (const bad of ['', 'x'.repeat(91)]) {
      const raw = rawContent() as unknown as { electives: { electives: { id: string; fitNote?: unknown }[] } };
      raw.electives.electives.find((e) => e.id === HAUL)!.fitNote = bad;
      expect(() => loadContent(raw as unknown as RawContent)).toThrow();
    }
  });
});

describe('every convoy can be escorted home from beside it', () => {
  it('each convoy reaches its end with its escort holding off its lead freighter (M8-ENDGAME-POLISH-01: the Licensed Lane wedged on a loose rock)', () => {
    for (const cdef of content.scenarios.convoys.values()) {
      let s = enterSector(content, createNewGame(content), cdef.sector, cdef.path[0]!.x + 300, cdef.path[0]!.y, 0, []);
      s = startConvoy(content, { ...s, asteroids: generateSectorRocks(content, cdef.sector) }, cdef.id, []);
      let arrived = false;
      for (let t = 0; t < 30 * 60 * 15 && !arrived; t++) {
        const c = s.scenarios.convoys.find((x) => x.id === cdef.id);
        if (c === undefined) {
          arrived = true;
          break;
        }
        const lead = c.ships.find((x) => !x.arrived) ?? c.ships[0]!;
        // Inside the escort radius, off to one side, never on the road; no raiders (the run is about the road).
        s = { ...s, ship: { ...s.ship, x: lead.x + cdef.escortRadius * 0.6, y: lead.y - cdef.escortRadius * 0.6, vx: 0, vy: 0 }, encounter: { ...s.encounter, wing: [], nextSpawnTick: null } };
        s = steps(content, s, HOLD, 1);
      }
      expect(arrived, cdef.id).toBe(true);
      expect(s.scenarios.arrivals[cdef.id], cdef.id).toBe(cdef.ships.length);
    }
  }, 120_000);
});

describe('the cheaper hot paths give the same answers', () => {
  /** resolveCollisions as it was before the axis test (the reference). */
  function reference<T extends ShipState>(ship: T, shipRadius: number, world: { halfWidth: number; halfHeight: number; asteroids: readonly { x: number; y: number; radius: number }[] }): T {
    let { x, y, vx, vy } = ship;
    for (const a of world.asteroids) {
      const dx = x - a.x;
      const dy = y - a.y;
      const minDist = a.radius + shipRadius;
      const dist = Math.hypot(dx, dy);
      if (dist >= minDist) continue;
      const nx = dist > 1e-6 ? dx / dist : 0;
      const ny = dist > 1e-6 ? dy / dist : -1;
      x = a.x + nx * minDist;
      y = a.y + ny * minDist;
      const vn = vx * nx + vy * ny;
      if (vn < 0) {
        vx -= vn * nx;
        vy -= vn * ny;
      }
    }
    const maxX = world.halfWidth - shipRadius;
    const maxY = world.halfHeight - shipRadius;
    if (x < -maxX) { x = -maxX; if (vx < 0) vx = 0; }
    if (x > maxX) { x = maxX; if (vx > 0) vx = 0; }
    if (y < -maxY) { y = -maxY; if (vy < 0) vy = 0; }
    if (y > maxY) { y = maxY; if (vy > 0) vy = 0; }
    return { ...ship, x: x + 0, y: y + 0, vx: vx + 0, vy: vy + 0 };
  }

  it('resolveCollisions: the same ship over a grid round rocks, on the edges and at the bounds, and for NaN and infinite input', () => {
    const world = { halfWidth: 400, halfHeight: 300, asteroids: [{ x: 0, y: 0, radius: 30 }, { x: 45, y: 10, radius: 12 }, { x: -380, y: 280, radius: 20 }] };
    const base: ShipState = { x: 0, y: 0, vx: 0, vy: 0, heading: 0, throttle: 0 };
    const at = (x: number, y: number, vx = -3, vy = 2): ShipState => ({ ...base, x, y, vx, vy });
    const cases: ShipState[] = [];
    for (let x = -420; x <= 420; x += 7) for (let y = -320; y <= 320; y += 9) cases.push(at(x, y));
    // Exactly on a contact distance (radius 30 + ship 16 = 46), on each axis and the diagonal, and dead centre.
    cases.push(at(46, 0), at(0, -46), at(46 / Math.SQRT2, 46 / Math.SQRT2), at(0, 0), at(45, 10));
    cases.push(at(Number.NaN, 0), at(0, Number.NaN), at(Number.POSITIVE_INFINITY, 0), at(0, Number.NEGATIVE_INFINITY), at(10, 10, Number.NaN, 0));
    for (const c of cases) expect(resolveCollisions(c, 16, world), `${c.x},${c.y}`).toEqual(reference(c, 16, world));
  });

  it('mastery: each goal part reads the same on the finale save with every content, the cache keyed by the content it read', () => {
    const s = finale(content);
    const again = loadContent(rawContent());
    for (const goal of content.mastery.goals) for (const p of goal.parts) expect(partStatus(again, s, goal, p), `${goal.id} ${p.kind}`).toEqual(partStatus(content, s, goal, p));
    // A content without the relic sites counts none of them, though the bundled content's answer is cached.
    const raw = rawContent() as unknown as { mastery: { relicSites: string[] } };
    raw.mastery.relicSites = [];
    const none = loadContent(raw as unknown as RawContent);
    const relic = content.mastery.goals.flatMap((g) => g.parts.map((p) => ({ g, p }))).find((x) => x.p.kind === 'landmarksScanned');
    expect(relic).toBeDefined();
    if (relic !== undefined) {
      expect(partStatus(content, s, relic.g, relic.p).need).toBe(content.mastery.relicSites.length);
      expect(partStatus(none, s, relic.g, relic.p)).toMatchObject({ have: 0, need: 0 });
    }
  });
});

describe('the Homecoming party keeps its circle clear (M8-ENDGAME-POLISH-01 follow-up)', () => {
  it('the side-job givers that can be open during the party stand well clear of every guest and off every rock', () => {
    const dock = content.sectors.get('sector.anchor.dock-nine')!;
    const guests = dock.contacts.filter((c) => c.appearsWith === 'side.homecoming.party');
    expect(guests.length).toBeGreaterThanOrEqual(8);
    const rocks = generateSectorRocks(content, dock.id);
    for (const id of ['contact.brrk-fortune', 'contact.mara-last-shift']) {
      const g = dock.contacts.find((c) => c.id === id)!;
      for (const guest of guests) expect(Math.hypot(g.x - guest.x, g.y - guest.y), `${id} beside ${guest.id}`).toBeGreaterThan(400);
      for (const r of rocks) expect(Math.hypot(g.x - r.x, g.y - r.y) - r.radius, `${id} on ${r.id}`).toBeGreaterThan(g.collisionRadius + 60);
    }
  });
});
