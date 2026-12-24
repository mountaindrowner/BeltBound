import { describe, expect, it } from 'vitest';
import { escortsHere } from '../../src/application/selectors.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { alliedWingOf, coveringShip, escortCoverPermille, flyingWings, wingShipId, wingSlot } from '../../src/domain/expeditions.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, must, openWorld, rawContent } from '../integration/helpers.ts';

/**
 * M8-ENGINE: the allied wing (docs/design/campaign-ch7-8-2026-12.md §2.7, §5.1). A `wing` effect brings a wing that flies
 * with you as hired escorts do (formation, guns inside their arcs, a share of the fire meant for you), with no escrow;
 * it leaves on a `wing` leave effect, when its mission completes, or outside its system. Test-local content: two wings
 * in the Anchor system (beside the shipped Red Meridian wings), a band and a mission that ends one of them.
 */

const shipped = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;
const SHALE = 'sector.anchor.shale-belt';
const CINDER = [...shipped.sectors.values()].find((x) => x.system === 'system.cinder')!.id;
const GUARD = 'wing.test.guard';
const GLASS = 'wing.test.glass';
const MISSION = 'mission.test.wing';

type Raw = RawContent & { expeditions: { bands: Record<string, unknown>[]; wings?: Record<string, unknown>[] }; missions: { missions: Record<string, unknown>[] } };

const guard = { id: GUARD, name: 'Test guard', faction: 'faction.belt-union', sprite: 'hull.union.hammerhead', system: 'system.anchor', mission: MISSION, ships: 3, dps: 12, range: 320, damageType: 'kinetic', coverPermille: 150, hull: 400, shield: 100, collisionRadius: 30, mount: { kind: 'turret', turnDegreesPerSecond: 120 } };
const glass = { ...guard, id: GLASS, name: 'Glass guard', mission: null, ships: 2, hull: 1, shield: 0, coverPermille: 100 };
/** Sweeps the Shale Belt east (as chapter 5's test band), its lane far from where the wing flies. */
const band = {
  id: 'band.test.wing-shale', name: 'Test band', kind: 'ice', system: 'system.anchor', sector: SHALE,
  heading: Math.PI / 2, width: 300, speed: 200, periodSeconds: 120, offsetSeconds: 0, warnSeconds: 6,
  damagePerSecond: 30, slowPermille: 500, lanes: [{ at: 1200, width: 270 }], description: 'A test band.',
};
const mission = {
  id: MISSION, chapter: 7, code: '7.9', title: 'Wing (test)', giver: 'Test', summary: 'Ends the test guard.', primary: false, start: 'auto',
  requires: { missions: [], flags: ['test.wing-mission'] }, minutes: [1, 2],
  stages: [{ id: 'done', text: 'Done', objectives: [{ id: 'flag', kind: 'flag', key: 'test.wing-done', text: 'Done' }] }],
  rewards: [{ type: 'flag', key: 'test.wing-rewarded' }], rewardText: 'Nothing',
};

function variant(edit: (raw: Raw) => void = () => {}): Content {
  const raw = rawContent() as Raw;
  raw.expeditions.wings = [structuredClone(guard), structuredClone(glass), ...(raw.expeditions.wings ?? [])];
  raw.missions.missions.push(structuredClone(mission));
  edit(raw);
  return loadContent(raw);
}
const content = variant();
const banded = variant((raw) => raw.expeditions.bands.push(structuredClone(band)));

function inShale(c: Content, x = -3000, y = 2700): GameState {
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  s = enterSector(c, s, SHALE, x, y, 0, []);
  s = { ...s, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(c, s);
  return { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}
function join(c: Content, s: GameState, wing = GUARD, events: GameEvent[] = []): GameState {
  return applyEffects(c, s, [{ type: 'wing', wing, action: 'join' }], events);
}
function run(c: Content, start: GameState, ticks: number, input: (s: GameState) => { thrust: { x: number; y: number }; brake: boolean } = () => HOLD): { state: GameState; events: GameEvent[] } {
  let s = start;
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const out = stepWorld(c, s, input(s));
    s = out.state;
    events.push(...out.events);
  }
  return { state: s, events };
}
const roundTrip = (c: Content, s: GameState): GameState => {
  const d = decodeSave(encodeSave(s, 9, 1), c);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
};
function raiderAt(s: GameState, dx: number): EnemyState {
  const raider = shipped.enemies.get('enemy.red-wake.skirmisher')!;
  return { id: 'enemy.instance.70', def: raider.id, x: s.ship.x + dx, y: s.ship.y, heading: 0, hull: raider.hull * 1000, shield: raider.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 25, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
}

describe('the allied wing: content', () => {
  it('loads from content/expeditions.json `wings`; the shipped content has chapter 7\'s four, one a pledge, and Range Trial\'s crew', () => {
    expect([...shipped.wings.keys()]).toEqual(['wing.union.claim-guard', 'wing.helix.lance', 'wing.red-wake.prize-crews', 'wing.charter.free-captains', 'wing.charter.range-crew']);
    for (const w of [...shipped.wings.values()].slice(0, 4)) expect([w.system, w.mission], w.id).toEqual(['system.red-meridian', 'mission.ch7.siege-line']);
    // The elective's wing (M8-ENDGAME B2): no mission of its own, it joins Range Trial's escort-only runs in Red Meridian.
    expect([shipped.wings.get('wing.charter.range-crew')!.system, shipped.wings.get('wing.charter.range-crew')!.mission]).toEqual(['system.red-meridian', null]);
    expect(content.wings.get(GUARD)).toMatchObject({ ships: 3, system: 'system.anchor', mission: MISSION, mount: { kind: 'turret' } });
    expect(content.wings.get(GLASS)!.mission).toBeNull();
  });

  it('refuses an unknown wing in a `wing` effect, a bad wing id, an omni mount, an unknown faction, system or mission', () => {
    const refused = (edit: (raw: Raw) => void): string => {
      try {
        variant(edit);
      } catch (e) {
        return String(e);
      }
      return 'loaded';
    };
    expect(refused((raw) => { raw.missions.missions.at(-1)!['startEffects'] = [{ type: 'wing', wing: 'wing.test.nobody', action: 'join' }]; })).toMatch(/names unknown wing\.test\.nobody/);
    expect(refused((raw) => { raw.missions.missions.at(-1)!['startEffects'] = [{ type: 'wing', wing: 'escort.test.guard', action: 'join' }]; })).not.toBe('loaded');
    expect(refused((raw) => { raw.missions.missions.at(-1)!['startEffects'] = [{ type: 'wing', wing: GUARD, action: 'stay' }]; })).not.toBe('loaded');
    expect(refused((raw) => { raw.expeditions.wings![0]!['id'] = 'escort.test.guard'; })).not.toBe('loaded');
    expect(refused((raw) => { raw.expeditions.wings![0]!['mount'] = { kind: 'omni', turnDegreesPerSecond: 120 }; })).toMatch(/a wing's guns need a mount with arcs, not omni/);
    expect(refused((raw) => { raw.expeditions.wings![0]!['faction'] = 'faction.nobody'; })).toMatch(/wing\.test\.guard: unknown faction\.nobody/);
    expect(refused((raw) => { raw.expeditions.wings![0]!['system'] = 'system.nowhere'; })).toMatch(/wing\.test\.guard: unknown system\.nowhere/);
    expect(refused((raw) => { raw.expeditions.wings![0]!['mission'] = 'mission.test.none'; })).toMatch(/leaves with unknown mission\.test\.none/);
    expect(refused((raw) => { raw.expeditions.wings![0]!['ships'] = 5; })).not.toBe('loaded');
    expect(refused((raw) => { raw.expeditions.wings!.push(structuredClone(guard)); })).toMatch(/duplicate wing id wing\.test\.guard/);
    // A good effect loads.
    expect(refused((raw) => { raw.missions.missions.at(-1)!['startEffects'] = [{ type: 'wing', wing: GUARD, action: 'join' }, { type: 'wing', wing: GUARD, action: 'leave' }]; })).toBe('loaded');
  });
});

describe('the allied wing: joining and flying', () => {
  it('joins on its effect, every ship in its slot at full hull and shield; the same join again changes nothing', () => {
    const s0 = inShale(content);
    const events: GameEvent[] = [];
    const s = join(content, s0, GUARD, events);
    expect(events).toEqual([{ type: 'WingJoined', wing: GUARD }]);
    expect(s.alliedWing).toEqual({
      wing: GUARD, lost: 0, joinedTick: s0.tick,
      ships: [1, 2, 3].map((n, i) => ({ id: wingShipId(GUARD, n), ...wingSlot(s0, i, 3), hull: 400_000, shield: 100_000, lastHitTick: 0 })),
    });
    const again: GameEvent[] = [];
    expect(join(content, s, GUARD, again)).toBe(s);
    expect(again).toEqual([]);
    assertInvariants(content, s);
  });

  it('flies in its own wider arrowhead behind you, clear of a hired escort\'s places, and is drawn with the escorts', () => {
    let s = join(content, inShale(content));
    s = run(content, s, 60, () => ({ thrust: { x: 1, y: 0 }, brake: false })).state;
    const ships = s.alliedWing!.ships;
    expect(ships).toHaveLength(3);
    ships.forEach((sh, i) => {
      const slot = wingSlot(s, i, 3);
      expect([sh.x, sh.y]).toEqual([slot.x, slot.y]);
      const d = Math.hypot(sh.x - s.ship.x, sh.y - s.ship.y);
      expect(d).toBeGreaterThan(140);
      expect(d).toBeLessThan(300);
    });
    // Never on top of each other.
    for (let i = 0; i < ships.length; i++) for (let j = i + 1; j < ships.length; j++) expect(Math.hypot(ships[i]!.x - ships[j]!.x, ships[i]!.y - ships[j]!.y)).toBeGreaterThan(60);
    expect(escortsHere(content, s).map((e) => [e.id, e.sprite, e.hullPercent])).toEqual(ships.map((sh) => [sh.id, 'hull.union.hammerhead', 100]));
    // Docked, none is drawn and none covers you.
    expect(escortsHere(content, { ...s, dockedAt: 'station.anchor.dock-nine' })).toEqual([]);
    expect(escortCoverPermille(content, { ...s, dockedAt: 'station.anchor.dock-nine' })).toBe(0);
  });

  it('takes its share of hostile fire meant for you (capped at 600 with any escort) and its guns hurt what you fight', () => {
    const base = inShale(content);
    const s = join(content, base);
    expect(escortCoverPermille(content, s)).toBe(450);
    expect(flyingWings(content, s)).toHaveLength(1);
    expect(coveringShip(content, s)).toBe(wingShipId(GUARD, 1));
    // With a hired escort as well, the cover adds up to the one cap.
    const escorted: GameState = { ...s, expeditions: [{ id: 'expedition.none', status: 'launched', launchedTick: 0, elapsed: 0, fired: 0, haul: { units: 0, value: 0, bought: {}, checkpoint: 0 }, escort: { offer: 'escort.none', ships: [], escrow: 0, hired: 1, lost: 0, hiredTick: 0 } }] };
    expect(escortCoverPermille(content, escorted)).toBe(450);
    const strong: Content = { ...content, wings: new Map([[GUARD, { ...content.wings.get(GUARD)!, coverPermille: 300 }]]) };
    expect(escortCoverPermille(strong, s)).toBe(600);
    // A raider attacking: part of its fire lands on a wing ship; the wing fires back, and it hurts more than without it.
    const fight = (from: GameState): { state: GameState; events: GameEvent[] } => run(content, { ...from, encounter: { ...from.encounter, enemy: raiderAt(from, 150), nextEnemy: 71 } }, 3 * SECOND);
    const withWing = fight(s);
    const alone = fight(base);
    expect(withWing.events.some((e) => e.type === 'EscortCovered' && e.ship.startsWith(`${GUARD}.ship-`))).toBe(true);
    expect(alone.events.some((e) => e.type === 'EscortCovered')).toBe(false);
    const left = (r: { state: GameState }): number => (r.state.encounter.enemy === null ? 0 : r.state.encounter.enemy.hull + r.state.encounter.enemy.shield);
    expect(left(withWing)).toBeLessThan(left(alone));
    // The covered fire came off a wing ship's shield first.
    const hurt = withWing.state.alliedWing!.ships.filter((sh) => sh.shield < 100_000 || sh.hull < 400_000);
    expect(hurt.length).toBeGreaterThan(0);
    // And less reached your own hull and shield.
    const taken = (r: { state: GameState }, from: GameState): number => from.combat.hull + from.combat.shield - (r.state.combat.hull + r.state.combat.shield);
    expect(taken(withWing, s)).toBeLessThan(taken(alone, base));
    assertInvariants(content, withWing.state);
  });

  it('loses a ship at no hull (WingShipLost); the last one lost, the wing is gone with no WingLeft', () => {
    // The glass wing (1 hull each) sits in the band's path as it sweeps by.
    const at = 6 * SECOND + Math.round((5350 / 200) * SECOND);
    let s = join(banded, { ...inShale(banded, 0, -600), tick: at - 5 }, GLASS);
    s = { ...s, ship: { ...s.ship, x: 0, y: -600 } };
    const out = run(banded, s, 2 * SECOND);
    expect(out.events.filter((e) => e.type === 'WingShipLost')).toEqual([{ type: 'WingShipLost', wing: GLASS, ship: wingShipId(GLASS, 1) }, { type: 'WingShipLost', wing: GLASS, ship: wingShipId(GLASS, 2) }]);
    expect(out.events.some((e) => e.type === 'WingLeft')).toBe(false);
    expect(out.state.alliedWing).toBeNull();
    // It can join again (its contact sends it again).
    expect(join(banded, out.state, GLASS).alliedWing!.ships).toHaveLength(2);
  });

  it('a lost ship is counted, and the rest close up in formation', () => {
    // The band burns every ship it covers; only the second ship is too weak to live through two seconds of it.
    const at = 6 * SECOND + Math.round((5350 / 200) * SECOND);
    let s = join(banded, { ...inShale(banded, 0, -600), tick: at - 5 });
    const w = s.alliedWing!;
    s = { ...s, ship: { ...s.ship, x: 0, y: -600 }, alliedWing: { ...w, ships: w.ships.map((sh, i) => (i === 1 ? { ...sh, hull: 1000, shield: 0 } : sh)) } };
    const out = run(banded, s, 2 * SECOND);
    expect(out.events.filter((e) => e.type === 'WingShipLost')).toEqual([{ type: 'WingShipLost', wing: GUARD, ship: wingShipId(GUARD, 2) }]);
    const after = out.state.alliedWing!;
    expect(after.lost).toBe(1);
    expect(after.ships.map((sh) => sh.id)).toEqual([wingShipId(GUARD, 1), wingShipId(GUARD, 3)]);
    after.ships.forEach((sh, i) => expect([sh.x, sh.y]).toEqual([wingSlot(out.state, i, 2).x, wingSlot(out.state, i, 2).y]));
    // The survivors were burned too (shields first), and their shields come back 5 s after the last burn.
    expect(after.ships.every((sh) => sh.shield < 100_000 && sh.hull === 400_000)).toBe(true);
    const later = run(banded, out.state, 8 * SECOND).state.alliedWing!;
    expect(later.ships.every((sh, i) => sh.shield > after.ships[i]!.shield)).toBe(true);
    expect(roundTrip(banded, out.state).alliedWing).toEqual(after);
  });
});

describe('the allied wing: leaving', () => {
  it('leaves on its leave effect (reason effect); a leave naming another wing changes nothing', () => {
    const s = join(content, inShale(content));
    const other: GameEvent[] = [];
    expect(applyEffects(content, s, [{ type: 'wing', wing: GLASS, action: 'leave' }], other)).toEqual(s);
    expect(other).toEqual([]);
    const events: GameEvent[] = [];
    const gone = applyEffects(content, s, [{ type: 'wing', wing: GUARD, action: 'leave' }], events);
    expect(events).toEqual([{ type: 'WingLeft', wing: GUARD, reason: 'effect' }]);
    expect(gone.alliedWing).toBeNull();
    // Another wing joining sends the first one off first.
    const swapped: GameEvent[] = [];
    expect(join(content, s, GLASS, swapped).alliedWing!.wing).toBe(GLASS);
    expect(swapped).toEqual([{ type: 'WingLeft', wing: GUARD, reason: 'effect' }, { type: 'WingJoined', wing: GLASS }]);
  });

  it('leaves outside its system (reason sector): a jump away, or a save loaded elsewhere, on the first step', () => {
    const s = join(content, inShale(content));
    const away = enterSector(content, s, CINDER, 0, 0, 0, []);
    const out = stepWorld(content, away, HOLD);
    expect(out.events).toContainEqual({ type: 'WingLeft', wing: GUARD, reason: 'sector' });
    expect(out.state.alliedWing).toBeNull();
    // A save written with the wing in another system loads with it and it leaves cleanly on the first tick.
    const loaded = roundTrip(content, away);
    expect(loaded.alliedWing).toEqual(away.alliedWing);
    const first = stepWorld(content, loaded, HOLD);
    expect(first.events.filter((e) => e.type === 'WingLeft')).toEqual([{ type: 'WingLeft', wing: GUARD, reason: 'sector' }]);
    // Inside its system it stays.
    expect(stepWorld(content, s, HOLD).state.alliedWing).not.toBeNull();
  });

  it('leaves when its mission completes (reason mission)', () => {
    let s = join(content, inShale(content));
    s = { ...s, flags: { ...s.flags, 'test.wing-mission': true } };
    let r = run(content, s, 2);
    expect(r.state.missions.active[MISSION]).toBeDefined();
    expect(r.state.alliedWing).not.toBeNull();
    r = run(content, { ...r.state, flags: { ...r.state.flags, 'test.wing-done': true } }, 2);
    expect(r.state.missions.completed).toContain(MISSION);
    expect(r.events).toContainEqual({ type: 'WingLeft', wing: GUARD, reason: 'mission' });
    expect(r.state.alliedWing).toBeNull();
    // A wing with no mission is not touched by it.
    let g = join(content, inShale(content), GLASS);
    g = { ...g, flags: { ...g.flags, 'test.wing-mission': true, 'test.wing-done': true } };
    expect(run(content, g, 4).state.alliedWing).not.toBeNull();
  });

  it('a wing this build no longer has is dropped without a word on the next step', () => {
    const s = join(content, inShale(content));
    const out = stepWorld(shipped, s, HOLD);
    expect(out.state.alliedWing).toBeNull();
    expect(out.events.some((e) => e.type === 'WingLeft')).toBe(false);
    expect(alliedWingOf(shipped, s)).toBeNull();
  });
});

describe('the allied wing: replay and saves', () => {
  it('the same effects and inputs give the same state, and a save mid-fight reads back exactly and plays on the same', () => {
    const start = inShale(content);
    const play = (): GameState => {
      let s = join(content, start);
      s = { ...s, encounter: { ...s.encounter, enemy: raiderAt(s, 150), nextEnemy: 71 } };
      return run(content, s, 2 * SECOND, (x) => ({ thrust: { x: Math.cos(x.tick / 20), y: Math.sin(x.tick / 20) }, brake: false })).state;
    };
    const a = play();
    expect(play()).toEqual(a);
    const back = roundTrip(content, a);
    expect(back).toEqual(a);
    expect(run(content, back, 45).state).toEqual(run(content, a, 45).state);
  });

  it('refuses a save with an unknown wing, a ship out of its range, too many ships, or a join from the future', () => {
    const s = run(content, join(content, inShale(content)), 3).state;
    const w = s.alliedWing!;
    const refused = (bad: GameState): string => {
      const d = decodeSave(encodeSave(bad, 3, 1), content);
      return d.ok ? 'loaded' : d.detail;
    };
    expect(refused({ ...s, alliedWing: { ...w, wing: 'wing.test.nobody', ships: w.ships.map((sh) => ({ ...sh, id: sh.id.replace(GUARD, 'wing.test.nobody') })) } })).toBe('unknown wing wing.test.nobody');
    expect(refused({ ...s, alliedWing: { ...w, ships: [{ ...w.ships[0]!, hull: 400_001 }] } })).toBe('an allied wing ship is out of range');
    expect(refused({ ...s, alliedWing: { ...w, ships: [{ ...w.ships[0]!, hull: 0 }] } })).toBe('an allied wing ship is out of range');
    expect(refused({ ...s, alliedWing: { ...w, lost: 1 } })).toBe('an allied wing counts more ships than it has');
    expect(refused({ ...s, alliedWing: { ...w, joinedTick: s.tick + 1 } })).toBe('an allied wing joined in the future');
    expect(refused({ ...s, alliedWing: { ...w, ships: [] } })).toBe('save payload is malformed');
    expect(refused({ ...s, alliedWing: { ...w, ships: w.ships.map((sh) => ({ ...sh, id: 'escort.someone.1' })) } })).toBe('save payload is malformed');
    expect(refused(s)).toBe('loaded');
  });
});
