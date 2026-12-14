import { describe, expect, it } from 'vitest';
import { actionBar, OUT_OF_ARC, selectTarget } from '../../src/application/selectors.ts';
import { playerFires } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { bearingInArc, gunBearings, hostileBears, hostileFacing, hostileTurn, mountAim, relativeBearing, turnToward } from '../../src/domain/arcs.ts';
import { playerGunsOn } from '../../src/domain/combat.ts';
import type { Content, EnemyDef } from '../../src/domain/content-types.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { flightProfile, shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { hostileGunAnchor, muzzleOffset, SIDE_LOOKS } from '../../src/render/weapon-fx.ts';
import { flightTicksOf } from '../../src/domain/shots.ts';
import { must, openWorld, rawContent } from './helpers.ts';

/**
 * M6-COMBAT-01: firing arcs and slower base fire. Every gun sits on a hardpoint with a firing arc (content/combat.json
 * `mounts`, the mount per weapon slot in content/hulls.json and per hostile in content/enemies.json): fixed forward
 * (narrow), a side mount (its own flank only), a turret on top (wide, tracking). A gun out of its arc holds its fire and
 * the target line says why; hostiles turn to bring their guns to bear; the starter guns fire slower, bigger shots and a
 * Precision edition cycles faster.
 */

const content = bundledContent();
const rules = content.combat;
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const AC = 'module.weapon.autocannon-mk1';
const PL = 'module.weapon.pulse-laser-mk1';
const DEG = Math.PI / 180;
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
/** The stick held toward the north: the pilot steers north. */
const STEER_NORTH = { thrust: { x: 0, y: -1 }, brake: true } as const;
/** A light touch on the stick toward the west, braking: the pilot turns the nose without surging. */
const AIM_WEST = { thrust: { x: -0.2, y: 0 }, brake: true } as const;

/** A pilot in open Shale space flying `hull` with `fit` (slot -> module), heading north, raids off. */
function pilot(c: Content, hull: string, fit: Readonly<Record<string, string>>): GameState {
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  s = enterSector(c, s, SHALE, -1500, 1350, 0, []);
  const modules: Record<string, string> = {};
  const slots: Record<string, string> = {};
  Object.entries(fit).forEach(([slot, m], i) => {
    modules[`module-instance.${400 + i}`] = m;
    slots[slot] = `module-instance.${400 + i}`;
  });
  s = { ...s, hullId: hull, modules: { ...s.modules, ...modules }, fit: slots, fitVersion: s.fitVersion + 1, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(c, s);
  return { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

/** A skirmisher `dx, dy` from the ship, selected, held dark (engines and guns down) so it stays where it is put. */
function withTarget(s: GameState, dx: number, dy: number, patch: Partial<EnemyState> = {}): GameState {
  const d = content.enemies.get(SKIRMISHER)!;
  const enemy: EnemyState = { id: 'enemy.instance.60', def: SKIRMISHER, x: s.ship.x + dx, y: s.ship.y + dy, heading: 0, hull: d.hull * 1000, shield: 0, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: s.tick + 10_000, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...patch };
  return { ...s, target: enemy.id, combat: { ...s.combat, firing: true }, encounter: { ...s.encounter, enemy, nextEnemy: 61 } };
}

function fire(s: GameState, ticks: number, input: typeof HOLD | typeof STEER_NORTH | typeof AIM_WEST = HOLD): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  let x = s;
  for (let i = 0; i < ticks; i++) {
    const out = stepWorld(content, x, input);
    x = out.state;
    events.push(...out.events);
  }
  return { state: x, events };
}

const hits = (events: readonly GameEvent[]): number => events.filter((e) => e.type === 'HostileHit').length;
/** Shots fired in the first `ticks` that landed, given time to get there (M7-COMBAT-PROJECTILES: hits land on arrival). */
const landedWithin = (s: GameState, ticks: number, input: typeof HOLD | typeof STEER_NORTH | typeof AIM_WEST): number => fire(s, ticks + 20, input).events.filter((e) => e.type === 'ShotLanded' && e.shooter === 'player' && e.tick <= s.tick + ticks).length;

describe('firing arcs (M6-COMBAT-01)', () => {
  it('each mount covers its own arc: fixed a narrow cone off the nose, a side its own flank, a turret all round', () => {
    const at = (kind: Parameters<typeof bearingInArc>[1], degrees: number): boolean => bearingInArc(rules, kind, degrees * DEG);
    expect([at('fixed', 0), at('fixed', 19), at('fixed', -19), at('fixed', 25), at('fixed', 90)]).toEqual([true, true, true, false, false]);
    // A starboard gun reaches its own side, a little across the nose and the stern, never the port side.
    expect([at('starboard', 90), at('starboard', 5), at('starboard', 175), at('starboard', -90), at('starboard', -45)]).toEqual([true, true, true, false, false]);
    expect([at('port', -90), at('port', -5), at('port', 90), at('port', 45)]).toEqual([true, true, false, false]);
    // A turret on top of the ship fires in any direction (M6-HARDPOINTS-01, the owner: "guns on top or in the center or
    // on solid parts of the ship ... are meant to be able to shoot in any direction").
    expect([at('turret', 0), at('turret', 140), at('turret', -140), at('turret', 180), at('turret', 165)]).toEqual([true, true, true, true, true]);
    // A hostile broadside covers both flanks and not the nose; a creature reaches all round.
    expect([at('broadside', 90), at('broadside', -90), at('broadside', 0), at('broadside', 180)]).toEqual([true, true, false, false]);
    expect([at('omni', 0), at('omni', 180), at('omni', 77)]).toEqual([true, true, true]);
    // Every hull mount covers the nose: pointing at a target brings every gun to bear.
    for (const kind of ['fixed', 'port', 'starboard', 'turret'] as const) expect(at(kind, 0)).toBe(true);
    // Bearings are relative to the heading, clockwise: east of a north-facing ship is +90, of an east-facing one 0.
    expect(relativeBearing(0, 0, 0, 100, 0)).toBeCloseTo(Math.PI / 2);
    expect(relativeBearing(Math.PI / 2, 0, 0, 100, 0)).toBeCloseTo(0);
    expect(relativeBearing(0, 0, 0, -100, 0)).toBeCloseTo(-Math.PI / 2);
  });

  it('a turret tracks its target all round; a fixed gun gimbals inside its cone and rests at its edge (M6-COMBAT-03)', () => {
    for (const deg of [-140, -60, 0, 35, 120]) expect(mountAim(rules, 'turret', deg * DEG)).toBeCloseTo(deg * DEG);
    // Dead astern too (M6-HARDPOINTS-01: a turret on top fires in any direction).
    expect(mountAim(rules, 'turret', 179 * DEG)).toBeCloseTo(179 * DEG);
    expect(mountAim(rules, 'turret', 170 * DEG)).toBeCloseTo(170 * DEG);
    expect(mountAim(rules, 'turret', -170 * DEG)).toBeCloseTo(-170 * DEG);
    // A side gun swivels on its own flank; a fixed gun gimbals inside its 40° cone and parks on the cone's edge when the
    // target is outside it (the owner's rule: the gun's movement shows what it cannot reach).
    expect(mountAim(rules, 'starboard', 60 * DEG)).toBeCloseTo(60 * DEG);
    expect(mountAim(rules, 'starboard', -90 * DEG)).toBeCloseTo(-20 * DEG);
    expect(mountAim(rules, 'fixed', 15 * DEG)).toBeCloseTo(15 * DEG);
    expect(mountAim(rules, 'fixed', -90 * DEG)).toBeCloseTo(-20 * DEG);
    expect(mountAim(rules, 'fixed', 170 * DEG)).toBeCloseTo(20 * DEG);
    // An all-round mount always follows.
    expect(mountAim(rules, 'omni', 135 * DEG)).toBeCloseTo(135 * DEG);
    // Hull mounts come from content (M6-HARDPOINTS-01, the owner's marks): the Bastion's turret on its spine and a gun on
    // each flank, twice; the Jackal's two guns on its starboard flank; the Kestrel's fixed nose gun.
    // From M7-MAIN-GUNS each also has its main mounts on top (two on the Bastion, a large hull; one on the Jackal).
    expect(content.hulls.get('hull.helix.bastion')!.slots.filter((x) => x.type === 'weapon').map((x) => x.mount)).toEqual(['turret', 'port', 'starboard', 'port', 'starboard', 'main', 'main']);
    expect(content.hulls.get('hull.ragline.jackal')!.slots.filter((x) => x.type === 'weapon').map((x) => x.mount)).toEqual(['starboard', 'starboard', 'main']);
    expect(content.hulls.get('hull.union.kestrel')!.slots.find((x) => x.type === 'weapon')!.mount).toBe('fixed');
    for (const hull of content.hulls.values()) for (const slot of hull.slots) expect(slot.type === 'weapon' ? slot.mount !== undefined : slot.mount === undefined, `${hull.id} ${slot.id}`).toBe(true);
  });

  it('a fixed gun fires only where it gimbals clear of the hull: abeam across its own hull it holds, and the target line says to turn', () => {
    // The Kestrel's autocannon sits on the starboard side of its nose (M6-COMBAT-05: its arcs are cast from the hull,
    // content/hull-arcs.json): it gimbals from 54° to port round to dead abeam to starboard, never across the hull (M6-HARDPOINTS-05: seated flush on the starboard nose prong's outer wall).
    const arcs = shipStats(content, pilot(content, 'hull.union.kestrel', { 'weapon-1': AC })).weapons[0]!.arcs;
    expect(arcs).toEqual([{ centre: 18, width: 144 }]);
    // The pilot steering north, a skirmisher 100 to the west (abeam to port, the far side of the hull).
    const abeam = withTarget(pilot(content, 'hull.union.kestrel', { 'weapon-1': AC }), -100, 0);
    expect(playerGunsOn(content, abeam, shipStats(content, abeam), abeam.encounter.enemy!)).toEqual([]);
    const held = fire(abeam, 45, STEER_NORTH);
    expect(hits(held.events)).toBe(0);
    expect(held.state.encounter.enemy!.hull).toBe(abeam.encounter.enemy!.hull);
    expect(selectTarget(content, abeam)!.action).toMatchObject({ kind: 'cease', reason: OUT_OF_ARC });
    // The big button says so too, with a warning icon, instead of FIRING.
    expect(actionBar(selectTarget(content, abeam)).primary).toMatchObject({ word: 'NO ARC', icon: 'warn' });
    expect(playerFires(content, abeam)).toEqual([]);
    // Ahead of it (north), the same gun fires within one cycle, a shot of its cadence's weight.
    const ahead = withTarget(pilot(content, 'hull.union.kestrel', { 'weapon-1': AC }), 0, -100);
    expect(landedWithin(ahead, 15, STEER_NORTH)).toBe(1);
    expect(selectTarget(content, ahead)!.action).toMatchObject({ kind: 'cease', reason: 'Your guns are firing' });
    // M7-COMBAT-OOMPH: with the gun's own fire voice.
    expect(playerFires(content, ahead)).toEqual([{ cue: 'combat.autocannon', perSecond: 2, slot: 'weapon-1', level: 1, voice: 'combat.fire-autocannon' }]);
    // Well off the nose to starboard, where nothing of the hull is in the way, it swings round and fires (the owner,
    // 2026-12-05: guns swivel wherever they do not cross the ship); dead astern it never does.
    const wide = withTarget(pilot(content, 'hull.union.kestrel', { 'weapon-1': AC }), 100, -40);
    expect(playerGunsOn(content, wide, shipStats(content, wide), wide.encounter.enemy!).map((w) => w.slot)).toEqual(['weapon-1']);
    expect(landedWithin(wide, 15, STEER_NORTH)).toBe(1);
    const astern = withTarget(pilot(content, 'hull.union.kestrel', { 'weapon-1': AC }), 0, 100);
    expect(playerGunsOn(content, astern, shipStats(content, astern), astern.encounter.enemy!)).toEqual([]);
  });

  it('a side gun cannot fire across the hull; a turret on top tracks round to the flank', () => {
    // The Bastion (M6-HARDPOINTS-01): turret on its spine (weapon-1, autocannon), port (weapon-2, pulse laser),
    // starboard (weapon-3, pulse laser), the side guns on its forward shoulders.
    const s = pilot(content, 'hull.helix.bastion', { 'weapon-1': AC, 'weapon-2': PL, 'weapon-3': PL });
    const stats = shipStats(content, s);
    const slotsOn = (dx: number, dy: number): string[] => {
      const t = withTarget(s, dx, dy);
      return playerGunsOn(content, t, stats, t.encounter.enemy!).map((w) => w.slot);
    };
    // To starboard (east of a north-facing ship): the turret and the starboard gun; the port gun cannot fire through the hull.
    expect(slotsOn(120, 0)).toEqual(['weapon-1', 'weapon-3']);
    // To port: the turret and the port gun.
    expect(slotsOn(-120, 0)).toEqual(['weapon-1', 'weapon-2']);
    // Ahead: everything bears. Dead astern: the turret on top, which fires in any direction (M6-HARDPOINTS-01), and both
    // side guns, which reach a little past the stern.
    expect(slotsOn(0, -120)).toEqual(['weapon-1', 'weapon-2', 'weapon-3']);
    expect(slotsOn(0, 120)).toEqual(['weapon-1', 'weapon-2', 'weapon-3']);
    // The target line counts them.
    const flank = withTarget(s, 120, 0);
    expect(selectTarget(content, flank)!.action).toMatchObject({ kind: 'cease', reason: '2 of 3 guns bear · 1 out of arc' });
    // In play: a target on the port side is never hit by the starboard gun alone.
    const starboardOnly = pilot(content, 'hull.helix.bastion', { 'weapon-3': PL });
    expect(hits(fire(withTarget(starboardOnly, -120, 0), 40, STEER_NORTH).events)).toBe(0);
    expect(hits(fire(withTarget(starboardOnly, 120, 0), 40, STEER_NORTH).events)).toBeGreaterThan(0);
    // The turret's aim follows the target round, as the renderer draws it.
    const aims = [30, 90, 140].map((deg) => {
      const t = withTarget(s, Math.sin(deg * DEG) * 120, -Math.cos(deg * DEG) * 120);
      return gunBearings(content, stats, t.ship, t.encounter.enemy!.x, t.encounter.enemy!.y, 120)[0]!.aim / DEG;
    });
    aims.forEach((a, i) => expect(a).toBeCloseTo([30, 90, 140][i]!));
  });

  it('turning is fully manual: with the stick still the ship holds its heading and guns out of arc hold; the pilot steers them to bear', () => {
    // Owner (M6-COMBAT-01b): no turn assist. A Kestrel's fixed nose gun, a skirmisher 100 to the west (abeam to port,
    // across its hull: out of its arc).
    const abeam = withTarget(pilot(content, 'hull.union.kestrel', { 'weapon-1': AC }), -100, 0);
    const stats = shipStats(content, abeam);
    const turnRate = flightProfile(stats).turnRate;
    // The stick at rest, firing: the hull does not move its nose, the gun holds, and the big button says NO ARC.
    const still = fire(abeam, 30, HOLD);
    expect(still.state.ship.heading).toBe(abeam.ship.heading);
    expect(hits(still.events)).toBe(0);
    expect(actionBar(selectTarget(content, still.state)).primary).toMatchObject({ word: 'NO ARC', icon: 'warn' });
    // Not firing, nothing selected or out beyond reach: nothing turns the ship but the stick either.
    expect(stepWorld(content, { ...abeam, combat: { ...abeam.combat, firing: false } }, HOLD).state.ship.heading).toBe(abeam.ship.heading);
    expect(stepWorld(content, { ...abeam, target: null }, HOLD).state.ship.heading).toBe(abeam.ship.heading);
    const far = withTarget(pilot(content, 'hull.union.kestrel', { 'weapon-1': AC }), -400, 0);
    expect(stepWorld(content, far, HOLD).state.ship.heading).toBe(far.ship.heading);
    // The pilot steers toward the target (a light touch past the dead zone, braking): the nose starts round at once,
    // building toward the hull's top turn rate (M7-FLIGHT-TURN: the turn ramps up, no longer at full rate on the first tick)...
    const first = stepWorld(content, abeam, AIM_WEST).state.ship;
    expect(first.heading).toBeLessThan(0);
    expect(first.heading).toBeGreaterThan(-turnRate / 30);
    expect(first.spin).toBeLessThan(0);
    // ...and inside a second the nose is round and the gun opens up.
    const out = fire(abeam, 30, AIM_WEST);
    expect(out.state.ship.heading).toBeCloseTo(-Math.PI / 2, 1);
    expect(hits(out.events)).toBeGreaterThan(0);
    // A turret-only fit with the target inside its arc fires without the ship turning at all.
    const turret = withTarget(pilot(content, 'hull.ragline.jackal', { 'weapon-1': AC }), 100, 0);
    const swung = fire(turret, 30, HOLD);
    expect(swung.state.ship.heading).toBe(turret.ship.heading);
    expect(hits(swung.events)).toBeGreaterThan(0);
    // Deterministic.
    expect(fire(abeam, 30, AIM_WEST).state).toEqual(out.state);
  });

  it('hostiles obey arcs too: a fixed-gun raider turns its nose onto you before it fires; a broadside turns a flank', () => {
    const skirmisher = content.enemies.get(SKIRMISHER)!;
    expect(skirmisher.mount).toEqual({ kind: 'fixed', turnDegreesPerSecond: 150 });
    const s = pilot(content, 'hull.union.kestrel', { 'weapon-1': AC });
    // In its firing window, 100 east of the ship, facing away (east): no shot lands.
    const away: EnemyState = { id: 'enemy.instance.70', def: SKIRMISHER, x: s.ship.x + 100, y: s.ship.y, heading: Math.PI / 2, hull: skirmisher.hull * 1000, shield: skirmisher.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 30, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
    expect(hostileBears(rules, skirmisher, away, s.ship.x, s.ship.y)).toBe(false);
    const raided = { ...s, encounter: { ...s.encounter, enemy: away, nextEnemy: 71 } };
    const first = stepWorld(content, raided, HOLD);
    expect(first.events.some((e) => e.type === 'ShipHit')).toBe(false);
    // It comes round as a ship turns (M7-AI-FLIGHT): this close it extends a moment, then turns back in at its hull's
    // turn rate, never more than a player's 4.2 rad/s (0.14 rad a tick)…
    const turnedBy = Math.abs(first.state.encounter.enemy!.heading - Math.PI / 2);
    expect(turnedBy).toBeLessThanOrEqual(4.2 / 30 + 1e-9);
    // …and once its nose is on you, it hits.
    let x = first.state;
    let hit = false;
    for (let i = 0; i < 90 && !hit; i++) {
      const out = stepWorld(content, x, HOLD);
      x = out.state;
      hit = out.events.some((e) => e.type === 'ShipHit');
    }
    expect(hit).toBe(true);
    expect(hostileBears(rules, skirmisher, x.encounter.enemy!, x.ship.x, x.ship.y)).toBe(true);
    // Facing rules: a fixed mount wants its nose on the target; a broadside the nearer flank; a turret flies its path.
    const breaker = content.enemies.get('enemy.red-wake.breaker')!;
    expect(breaker.mount.kind).toBe('broadside');
    const at = { x: 0, y: 0 };
    expect(hostileFacing(rules, skirmisher, at, 0, 100, 0)).toBeCloseTo(Math.PI / 2);
    // A broadside flying north with you to the east keeps you on its starboard flank (heading north).
    expect(hostileFacing(rules, breaker, at, 0, 100, 0)).toBeCloseTo(0);
    expect(hostileBears(rules, breaker, { ...at, heading: 0 }, 100, 0)).toBe(true);
    expect(hostileBears(rules, breaker, { ...at, heading: 0 }, 0, -100)).toBe(false);
    const frigate = content.enemies.get('enemy.helix.shield-frigate')!;
    expect(frigate.mount.kind).toBe('turret');
    expect(hostileFacing(rules, frigate, at, 0.3, 100, 0)).toBe(0.3);
    // A turret fires all round (M6-HARDPOINTS-01): with you dead astern it keeps flying its path.
    expect(hostileFacing(rules, frigate, at, 0, 0, 100)).toBe(0);
    // Turning is rate-limited.
    expect(hostileTurn(skirmisher, 0, Math.PI)).toBeCloseTo(5 * DEG);
    expect(turnToward(0, -0.01, 1)).toBeCloseTo(-0.01);
    // A creature reaches all round.
    expect(content.enemies.get('enemy.creature.comet-maw')!.mount.kind).toBe('omni');
  });

  it('starter guns fire slower, bigger shots; a Precision edition cycles faster; a beam stays a beam', () => {
    const w = (id: string) => content.modules.get(id)!.effects.weapon!;
    expect([w(AC).cadenceTicks, w(PL).cadenceTicks, w('module.weapon.ion-cannon-mk1').cadenceTicks]).toEqual([15, 20, 24]);
    // Damage per second is kept: a shot carries the cadence's worth.
    expect(w(AC).dps).toBe(16);
    // Precision: 30% faster cycling (cadence x0.7); the others keep the standard's.
    expect(w(`${AC}.precision`).cadenceTicks).toBe(11);
    expect(w(`${PL}.precision`).cadenceTicks).toBe(14);
    expect(w(`${AC}.heavy`).cadenceTicks).toBe(15);
    expect(w(`${AC}.efficient`).cadenceTicks).toBe(15);
    expect(w('module.weapon.railgun-mk1.precision').cadenceTicks).toBe(42);
    expect(w('module.weapon.plasma-lance-mk1.precision').cadenceTicks).toBe(1);
    // And it sounds at its cadence.
    const fast = withTarget(pilot(content, 'hull.union.kestrel', { 'weapon-1': `${AC}.precision` }), 0, -100);
    expect(playerFires(content, fast)[0]!.perSecond).toBe(2.73);
  });

  it('content refuses a weapon slot without a mount, a mount on another slot, a ship that fires all round, and arcs that break the rules', () => {
    const raw = rawContent() as ReturnType<typeof rawContent> & { hulls: { hulls: { id: string; slots: { id: string; type: string; mount?: string }[] }[] }; enemies: { enemies: (EnemyDef & { mount: { kind: string } })[] }; combat: { mounts: Record<string, { arcs: { centre: number; width: number }[] }> } };
    const kestrel = raw.hulls.hulls.find((h) => h.id === 'hull.union.kestrel')!;
    delete kestrel.slots.find((x) => x.type === 'weapon')!.mount;
    kestrel.slots.find((x) => x.type === 'mining')!.mount = 'turret';
    raw.enemies.enemies.find((e) => e.id === SKIRMISHER)!.mount.kind = 'omni';
    raw.combat.mounts.port!.arcs = [{ centre: 0, width: 360 }];
    raw.combat.mounts.fixed!.arcs = [{ centre: 0, width: 360 }];
    let message = '';
    try {
      loadContent(raw);
    } catch (e) {
      message = String(e);
    }
    for (const expected of ['hull.union.kestrel: weapon slot weapon-1 needs a mount', 'mining-1 is not a weapon slot and cannot have a mount', `${SKIRMISHER}: only a creature or a construct fires all round`, 'a port mount covers its own flank', 'a fixed mount must be narrower than a turret']) expect(message).toContain(expected);
    // An unknown mount kind and a missing hostile mount fail the schema.
    const bad = rawContent() as typeof raw;
    bad.hulls.hulls.find((h) => h.id === 'hull.union.kestrel')!.slots.find((x) => x.type === 'weapon')!.mount = 'dorsal';
    expect(() => loadContent(bad)).toThrow();
    const missing = rawContent() as typeof raw;
    delete (missing.enemies.enemies.find((e) => e.id === SKIRMISHER) as { mount?: unknown }).mount;
    expect(() => loadContent(missing)).toThrow();
    const wide = rawContent() as typeof raw;
    wide.combat.mounts.turret!.arcs = [{ centre: 0, width: 400 }];
    expect(() => loadContent(wide)).toThrow();
  });
});

describe('shots that say whose they are (M6-COMBAT-01, presentation rules)', () => {
  it('ours and theirs differ in outline, head shape, trail rhythm and flash, not only in hue', () => {
    const ours = SIDE_LOOKS.ours;
    const theirs = SIDE_LOOKS.theirs;
    expect(ours.outline).not.toBe(theirs.outline);
    expect([ours.head, theirs.head]).toEqual(['dash', 'diamond']);
    expect([ours.trailStyle, theirs.trailStyle]).toEqual(['solid', 'broken']);
    expect([ours.flashShape, theirs.flashShape]).toEqual(['cross', 'star']);
  });

  it('shots fly from the muzzle to the target over their flight (simulated since M7-COMBAT-PROJECTILES)', () => {
    // 150 units at 450 units a second is 10 ticks at 30 Hz; never less than one.
    expect(flightTicksOf(150, 450)).toBe(10);
    expect(flightTicksOf(1, 450)).toBe(1);
    // The muzzle: the mount turned with the hull, then the barrel along the gun's own angle.
    const m = muzzleOffset(5, -18, 0, 0, 6);
    expect([m.x, m.y]).toEqual([5, -24]);
    const swung = muzzleOffset(0, 0, 0, Math.PI / 2, 4);
    expect(swung.x).toBeCloseTo(4);
    expect(swung.y).toBeCloseTo(0);
  });

  it("a hostile's fire leaves its own gun anchors: a broadside from the flank facing you, a fixed gun from its first gun", () => {
    const meta = { pivot: [34, 46] as const, anchors: [{ id: 'weapon-1', type: 'utility', x: -14, y: -19, layer: 0 }, { id: 'weapon-2', type: 'utility', x: 13, y: -19, layer: 0 }, { id: 'weapon-4', type: 'utility', x: 8, y: -11, layer: 0 }] };
    expect(hostileGunAnchor(meta, 'broadside', 1, 0)).toEqual({ x: 13, y: -19 });
    expect(hostileGunAnchor(meta, 'broadside', 1, 1)).toEqual({ x: 8, y: -11 });
    expect(hostileGunAnchor(meta, 'broadside', -1, 5)).toEqual({ x: -14, y: -19 });
    expect(hostileGunAnchor(meta, 'fixed', 0.2, 3)).toEqual({ x: -14, y: -19 });
    // No gun anchors (a creature): its nose.
    expect(hostileGunAnchor({ pivot: [10, 12], anchors: [] }, 'omni', 0, 0)).toEqual({ x: 0, y: -10 });
  });
});
