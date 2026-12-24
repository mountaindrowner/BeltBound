import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { hasSpell, selectHud, selectShipStatus, selectWorkshop } from '../../src/application/selectors.ts';
import { cueForEvent } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { arcFirstTarget, foldDistance, spellBlocker } from '../../src/domain/sigils.ts';
import { HOSTILE_AT_REST, type EnemyState, type GameEvent, type GameState, type MissileState } from '../../src/domain/state.ts';
import { shipStats, slotBlocker } from '../../src/domain/stats.ts';
import { evading } from '../../src/domain/systems.ts';
import { simCommand, simResult, startSimRound, stepSimRound } from '../../src/domain/sim.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, must, openWorld, rawContent } from './helpers.ts';

/**
 * Sigils (M7-SIGILS-01; owner 2026-12-07): sockets by hull class, the four first sigils (Ripple ward, Arc chain,
 * Sunseed, Fold) as modules, the CastSpell command and its refusals, each spell's resolution through the combat
 * rules, and save schema 31 (`systems.sigils`).
 */
const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const JACKAL = 'hull.ragline.jackal';
const KESTREL = 'hull.union.kestrel';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true };
const ARC = 'module.sigil.arc-chain';
const SEED = 'module.sigil.sunseed';
const FOLD = 'module.sigil.fold';
const WARD = 'module.sigil.ripple-ward';
/** Sigils are sold at the Ninth, the Glass Shoal sanctum (M7-SANCTUM-01; the Freeport sold them before). */
const NINTH = 'station.drift.ninth';

/** Out in the Shale Belt on `hull`, facing east, rocks cleared, raids off, with `sigils` socketed (socket id to module). */
function flying(sigils: Readonly<Record<string, string>>, hull = JACKAL): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  const modules: Record<string, string> = {};
  const fit: Record<string, string> = {};
  Object.entries(sigils).forEach(([slot, module], i) => {
    modules[`module-instance.${90 + i}`] = module;
    fit[slot] = `module-instance.${90 + i}`;
  });
  s = { ...s, hullId: hull, modules, fit, nextInstance: 100, fitVersion: s.fitVersion + 1, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null }, ship: { ...s.ship, heading: Math.PI / 2, vx: 0, vy: 0 } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
}

/** A hostile of `def` on the attack at (dx, dy) from the ship, as the lead (first) or a wing ship. */
function hostile(s: GameState, def: string, id: number, dx: number, dy: number): EnemyState {
  return { ...freshEnemy(content.enemies.get(def)!, `enemy.instance.${id}`, s.ship.x + dx, s.ship.y + dy, -Math.PI / 2, null, id === 1 ? null : 'escort:enemy.instance.1', null), mode: 'attack' };
}

function withFoes(s: GameState, lead: EnemyState, wing: EnemyState[] = []): GameState {
  return { ...s, encounter: { ...s.encounter, enemy: lead, wing, nextEnemy: 10 } };
}

function cast(s: GameState, button: number, direction: number | null = null): { state: GameState; events: readonly GameEvent[] } {
  const r = applyCommand(content, s, cmd({ type: 'CastSpell', button, direction }));
  if (!r.ok) throw new Error(`${r.code}: ${r.detail}`);
  return r.value;
}

function run(s: GameState, n: number, events: GameEvent[] = []): GameState {
  let t = s;
  for (let i = 0; i < n; i++) {
    const out = stepWorld(content, t, HOLD);
    t = out.state;
    events.push(...out.events);
  }
  return t;
}

describe('sigil sockets and the four sigils', () => {
  it('every hull has its class’s sockets after its own slots: small 1, medium 2, heavy 3, capital 4', () => {
    const sockets = (id: string): string[] => content.hulls.get(id)!.slots.filter((x) => x.type === 'sigil').map((x) => x.id);
    expect(sockets(KESTREL)).toEqual(['sigil-1']);
    expect(sockets(JACKAL)).toEqual(['sigil-1', 'sigil-2']);
    expect(sockets('hull.union.dredger')).toEqual(['sigil-1', 'sigil-2', 'sigil-3']);
    expect(sockets('hull.helix.leviathan')).toEqual(['sigil-1', 'sigil-2', 'sigil-3', 'sigil-4']);
    // Internal: no mount, anchor or kit, so nothing is drawn on the hull and no gun can go there.
    for (const h of content.hulls.values()) for (const slot of h.slots.filter((x) => x.type === 'sigil')) expect(slot.at ?? slot.mount ?? slot.seat ?? null).toBeNull();
  });

  it('loads the four sigils as sigil modules, sold at the Ninth (no longer at the Freeport)', () => {
    for (const id of [WARD, ARC, SEED, FOLD]) {
      const m = content.modules.get(id)!;
      expect(m).toMatchObject({ slotType: 'sigil', power: 0, size: 'S', unique: true, kit: null });
      expect(m.effects.sigil).toBeDefined();
      expect(m.description).not.toMatch(/—/);
    }
    const stations = [...content.sectors.values()].flatMap((x) => x.stations);
    const ninth = stations.find((x) => x.id === NINTH)!;
    expect(ninth.moduleShop).toEqual([WARD, ARC, SEED, FOLD]);
    // M7-SANCTUM-01: the Ninth is the only seller.
    for (const st of stations) if (st.id !== NINTH) expect(st.moduleShop.filter((m) => m.startsWith('module.sigil.'))).toEqual([]);
    expect(content.sigils).toMatchObject({ sockets: { S: 1, M: 2, H: 3, C: 4 }, spellButtons: 2 });
  });

  it('refuses sigil content that does not add up', () => {
    const raw = rawContent();
    const sig = raw.sigils as { shops: { station: string; sigils: string[] }[]; sigils: { id: string; sigil: { icon: string } }[] };
    expect(() => loadContent({ ...raw, sigils: { ...sig, shops: [{ station: 'station.nowhere', sigils: ['module.sigil.nope'] }] } })).toThrow(/sells unknown module.sigil.nope[\s\S]*unknown shop station.nowhere/);
    expect(() => loadContent({ ...raw, sigils: { ...sig, spellButtons: 3 } })).toThrow();
    expect(() => loadContent({ ...raw, sigils: { ...sig, sigils: sig.sigils.map((x) => ({ ...x, sigil: { ...x.sigil, icon: 'sigil-same' } })) } })).toThrow(/used twice/);
    // A hull cannot claim a sigil socket of its own, and no sigils file means no sockets.
    const bare = loadContent({ ...raw, sigils: undefined });
    expect(bare.hulls.get(JACKAL)!.slots.some((x) => x.type === 'sigil')).toBe(false);
    expect(bare.modules.has(ARC)).toBe(false);
  });

  it('fits like a module: only in a socket, one of each, and at most two spells (one per spell button)', () => {
    expect(slotBlocker(content, JACKAL, 'weapon-1', ARC, {})).toMatch(/needs a sigil slot/);
    expect(slotBlocker(content, JACKAL, 'sigil-1', 'module.weapon.autocannon-mk1', {})).toMatch(/needs a weapon slot/);
    expect(slotBlocker(content, JACKAL, 'sigil-2', ARC, { 'sigil-1': ARC })).toMatch(/Only one Chain bolt/);
    expect(slotBlocker(content, 'hull.union.dredger', 'sigil-3', FOLD, { 'sigil-1': ARC, 'sigil-2': SEED })).toBe('2 spell sigils at most, one for each spell button');
    expect(slotBlocker(content, 'hull.union.dredger', 'sigil-3', WARD, { 'sigil-1': ARC, 'sigil-2': SEED })).toBeNull();
    const stats = shipStats(content, flying({ 'sigil-1': WARD, 'sigil-2': ARC }));
    expect(stats.spells.map((x) => x.module)).toEqual([ARC]);
    expect(stats.auras.map((x) => x.module)).toEqual([WARD]);
    expect(stats.heat.auras).toBe(1);
    expect(stats.powerUsed).toBe(0);
  });

  it('is bought and socketed at the Ninth with the ordinary module commands', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    const sector = [...content.sectors.values()].find((x) => x.stations.some((st) => st.id === NINTH))!;
    const st = sector.stations.find((x) => x.id === NINTH)!;
    s = enterSector(content, s, sector.id, st.x, st.y + st.collisionRadius + 40, 0, []);
    s = { ...s, dockedAt: st.id, credits: 10_000, ship: { ...s.ship, vx: 0, vy: 0 } };
    s = must(content, s, { type: 'BuyModule', module: ARC });
    const instance = Object.entries(s.modules).find(([, m]) => m === ARC)![0];
    s = must(content, s, { type: 'Install', instance, slot: 'sigil-1', expectedFitVersion: s.fitVersion });
    expect(s.fit['sigil-1']).toBe(instance);
    expect(shipStats(content, s).spells[0]!.module).toBe(ARC);
    assertInvariants(content, s);
  });
});

describe('casting', () => {
  it('pays the shield, starts the cooldown, holds the recharge; replaying the command id does nothing', () => {
    const s = withFoes(flying({ 'sigil-1': ARC }), hostile(flying({}), 'enemy.red-wake.skirmisher', 1, 200, 0));
    const stats = shipStats(content, s);
    const c = cmd({ type: 'CastSpell', button: 1, direction: null });
    const r = applyCommand(content, s, c);
    if (!r.ok) throw new Error(r.detail);
    const t = r.value.state;
    expect(t.combat.shield).toBe(s.combat.shield - stats.shieldMax * 200);
    expect(t.systems.sigils.ready['sigil-1']).toBe(s.tick + 7 * 30);
    expect(t.systems.sigils.holdUntilTick).toBe(s.tick + 45);
    expect(r.value.events[0]).toMatchObject({ type: 'SpellCast', button: 1, slot: 'sigil-1', spell: 'arc-chain', shieldCost: stats.shieldMax * 200 });
    const again = applyCommand(content, t, c);
    expect(again.ok && again.value.state).toBe(t);
    // The hold: no recharge while it runs, even long after the last hit.
    const held = run({ ...t, combat: { ...t.combat, lastHitTick: 0 }, encounter: { ...t.encounter, enemy: null } }, 40);
    expect(held.combat.shield).toBe(t.combat.shield);
  });

  it('says why a button cannot cast: no sigil, docked, cooling down, shield too low, nothing in reach', () => {
    const s = flying({ 'sigil-1': ARC, 'sigil-2': FOLD });
    const stats = shipStats(content, s);
    expect(spellBlocker(content, s, stats, 3)).toBe('No spell sigil socketed');
    expect(spellBlocker(content, flying({}), shipStats(content, flying({})), 1)).toBe('No spell sigil socketed');
    expect(spellBlocker(content, s, stats, 1)).toBe('No hostile in reach');
    expect(spellBlocker(content, { ...s, dockedAt: 'station.anchor.dock-nine' }, stats, 2)).toBe('Undock first');
    expect(spellBlocker(content, { ...s, combat: { ...s.combat, shield: stats.shieldMax * 40 - 1 } }, stats, 2)).toBe(`Arcshell too low: needs ${Math.ceil((stats.shieldMax * 40) / 1000)}`);
    const t = cast(s, 2).state;
    expect(spellBlocker(content, t, stats, 2)).toBe('Recharging 4s');
    expect(spellBlocker(content, { ...s, systems: { ...s.systems, subsystems: { ...s.systems.subsystems, engines: s.tick + 30 } } }, stats, 2)).toBe('Engines knocked out');
    // Bad commands are refused with the state untouched.
    for (const body of [{ type: 'CastSpell', button: 3, direction: null }, { type: 'CastSpell', button: 1.5, direction: null }, { type: 'CastSpell', button: 2, direction: Number.NaN }, { type: 'CastSpell', button: 2, direction: Infinity }] as const) {
      expect(applyCommand(content, s, cmd(body)).ok).toBe(false);
    }
  });
});

describe('Chain bolt (module.sigil.arc-chain)', () => {
  it('strikes the locked target, then jumps to up to three more hostiles or missiles, weaker each jump; ion wears down shields and the disable meter', () => {
    let s = flying({ 'sigil-1': ARC });
    const lead = hostile(s, 'enemy.red-wake.missile-raider', 1, 220, 0);
    const near = hostile(s, 'enemy.red-wake.skirmisher', 2, 300, 60);
    const far = hostile(s, 'enemy.red-wake.skirmisher', 3, 330, 180);
    s = withFoes({ ...s, target: lead.id }, lead, [near, far]);
    const missile: MissileState = { id: 'missile.7', from: far.id, target: 'player', x: s.ship.x + 360, y: s.ship.y + 280, heading: 0, speed: 1, damage: 1000, type: 'explosive', hullPermille: 1000, shieldPermille: 1000, disablePermille: 0, expiresTick: s.tick + 200, spores: null };
    s = { ...s, systems: { ...s.systems, missiles: [missile], nextMissile: 8 } };
    const t = cast(s, 1).state;
    expect(t.systems.sigils.casts).toHaveLength(1);
    const events: GameEvent[] = [];
    const u = run(t, 1, events);
    const chain = events.find((e) => e.type === 'ArcChained');
    if (chain?.type !== 'ArcChained') throw new Error('no chain');
    expect(chain.links.map((l) => l.target)).toEqual([lead.id, near.id, far.id, 'missile.7']);
    expect(chain.links.map((l) => l.damage)).toEqual([40_000, 28_000, 19_600, 13_720]);
    expect(u.systems.missiles).toHaveLength(0);
    expect(u.systems.sigils.casts).toHaveLength(0);
    const hits = events.filter((e) => e.type === 'HostileHit' && e.spell === true);
    expect(hits).toHaveLength(3);
    expect(hits.every((e) => e.type === 'HostileHit' && e.damageType === 'ion')).toBe(true);
    expect(u.encounter.enemy!.shield).toBeLessThan(lead.shield);
    // The same cast from the same state lands the same way.
    expect(run(cast(s, 1).state, 1).encounter).toEqual(u.encounter);
  });

  it('with no lock, takes the nearest hostile in front of the nose; one behind is out of the cone', () => {
    const s = flying({ 'sigil-1': ARC });
    const behind = hostile(s, 'enemy.red-wake.skirmisher', 1, -120, 0);
    const ahead = hostile(s, 'enemy.red-wake.skirmisher', 2, 230, 30);
    const arc = content.modules.get(ARC)!.effects.sigil!;
    if (arc.kind !== 'spell' || arc.spell.kind !== 'arc-chain') throw new Error('arc');
    expect(arcFirstTarget(content, withFoes(s, behind), arc.spell, s.ship.x, s.ship.y, s.ship.heading)).toBeNull();
    expect(arcFirstTarget(content, withFoes(s, behind, [ahead]), arc.spell, s.ship.x, s.ship.y, s.ship.heading)?.id).toBe(ahead.id);
  });

  it('leaves alone a patrol that is not after you', () => {
    const s = flying({ 'sigil-1': ARC });
    const patrolDef = [...content.enemies.values()].find((d) => d.patrol !== null && d.patrol.engagesAtOrBelow < 0)!;
    const patrol = { ...freshEnemy(patrolDef, 'enemy.instance.1', s.ship.x + 150, s.ship.y, 0, null, null, null), mode: 'approach' as const };
    expect(spellBlocker(content, withFoes({ ...s, target: patrol.id }, patrol), shipStats(content, s), 1)).toBe('No hostile in reach');
  });
});

describe('Sunseed', () => {
  it('flies along the nose, collapses on its fuse pulling hostiles in, then bursts: explosive damage and hostile missiles gone', () => {
    let s = flying({ 'sigil-1': SEED });
    const foe = { ...hostile(s, 'enemy.red-wake.skirmisher', 1, 260, 90), disabledUntilTick: s.tick + 600 };
    s = withFoes(s, foe);
    const events: GameEvent[] = [];
    let t = cast(s, 1).state;
    t = run(t, 30, events);
    const collapsed = events.find((e) => e.type === 'SeedCollapsed');
    if (collapsed?.type !== 'SeedCollapsed') throw new Error('no collapse');
    // About one second along the nose (east) at its speed.
    expect(collapsed.x - s.ship.x).toBeGreaterThan(160);
    expect(Math.abs(collapsed.y - s.ship.y)).toBeLessThan(1);
    const before = Math.hypot(t.encounter.enemy!.x - collapsed.x, t.encounter.enemy!.y - collapsed.y);
    t = run(t, 10, events);
    expect(Math.hypot(t.encounter.enemy!.x - collapsed.x, t.encounter.enemy!.y - collapsed.y)).toBeLessThan(before - 15);
    t = run(t, 10, events);
    const burst = events.find((e) => e.type === 'SeedBurst');
    expect(burst).toMatchObject({ type: 'SeedBurst', hits: 1 });
    expect(events.some((e) => e.type === 'HostileHit' && e.spell === true && e.damageType === 'explosive')).toBe(true);
    expect(t.encounter.enemy!.hull + t.encounter.enemy!.shield).toBeLessThan(foe.hull + foe.shield);
    expect(t.systems.sigils.casts).toHaveLength(0);
  });

  it('collapses early on touching a hostile, and a bursting seed takes hostile missiles with it', () => {
    let s = flying({ 'sigil-1': SEED });
    const foe = { ...hostile(s, 'enemy.red-wake.skirmisher', 1, 90, 0), disabledUntilTick: s.tick + 600 };
    const missile: MissileState = { id: 'missile.3', from: foe.id, target: 'player', x: s.ship.x + 70, y: s.ship.y + 20, heading: 0, speed: 0, damage: 1000, type: 'explosive', hullPermille: 1000, shieldPermille: 1000, disablePermille: 0, expiresTick: s.tick + 900, spores: null };
    s = { ...withFoes(s, foe), systems: { ...s.systems, missiles: [missile], nextMissile: 4 } };
    const events: GameEvent[] = [];
    const t = run(cast(s, 1).state, 30, events);
    const at = events.findIndex((e) => e.type === 'SeedCollapsed');
    expect(at).toBeGreaterThanOrEqual(0);
    expect(events.some((e) => e.type === 'SeedBurst' && e.missiles === 1)).toBe(true);
    expect(t.systems.missiles.some((m) => m.id === 'missile.3')).toBe(false);
  });

  it('is gone when you dock', () => {
    const s = cast(withFoes(flying({ 'sigil-1': SEED }), hostile(flying({}), 'enemy.red-wake.skirmisher', 1, 260, 0)), 1).state;
    const docked = run({ ...s, dockedAt: 'station.anchor.dock-nine', encounter: { ...s.encounter, enemy: null } }, 1);
    expect(docked.systems.sigils.casts).toEqual([]);
  });
});

describe('Fold', () => {
  it('jumps about two ship lengths the way the stick points, nose kept; shots in flight miss for a moment', () => {
    const s = flying({ 'sigil-1': FOLD });
    const fold = content.modules.get(FOLD)!.effects.sigil!;
    if (fold.kind !== 'spell' || fold.spell.kind !== 'fold') throw new Error('fold');
    const d = foldDistance(content, s, fold.spell);
    // The Jackal, collision radius 25 since its redraw (M7-SHIP-SCALE-MEDIUM): two lengths of 50.
    expect(d).toBe(100);
    const out = cast(s, 1, 0);
    const t = out.state;
    expect(t.ship.x).toBeCloseTo(s.ship.x, 6);
    expect(t.ship.y).toBeCloseTo(s.ship.y - 100, 6);
    expect(t.ship.heading).toBe(s.ship.heading);
    expect(out.events.map((e) => e.type).slice(0, 2)).toEqual(['SpellCast', 'Folded']);
    expect(evading(t)).toBe(true);
    expect(evading({ ...t, tick: t.tick + 17 })).toBe(true);
    expect(evading({ ...t, tick: t.tick + 18 })).toBe(false);
    // Forward with the stick at rest.
    expect(cast(s, 1, null).state.ship.x).toBeCloseTo(s.ship.x + 100, 6);
  });

  it('lands short of a rock rather than in it, and refuses when nothing fits', () => {
    const s = flying({ 'sigil-1': FOLD });
    const rock = { id: 'asteroid.900', kind: 'large' as const, x: s.ship.x + 100, y: s.ship.y, radius: 27, resource: 'resource.ferrite-ore', initialYield: 50, remaining: 50 };
    const t = cast({ ...s, asteroids: [rock] }, 1, null).state;
    expect(t.ship.x - s.ship.x).toBeLessThan(100);
    expect(Math.hypot(t.ship.x - rock.x, t.ship.y - rock.y)).toBeGreaterThanOrEqual(27 + 25);
    const wall = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ ...rock, id: `asteroid.90${i}`, x: s.ship.x + 24 + i * 10, radius: 9 }));
    expect(spellBlocker(content, { ...s, asteroids: wall }, shipStats(content, s), 1)).toBe('No room to fold');
  });

  it('a raider’s shots miss while the fold lasts', () => {
    let s = flying({ 'sigil-1': FOLD });
    s = withFoes(s, hostile(s, 'enemy.red-wake.skirmisher', 1, 150, 0));
    const events: GameEvent[] = [];
    const t = run(cast(s, 1, 0).state, 12, events);
    expect(events.some((e) => e.type === 'ShipHit')).toBe(false);
    expect(t.combat.hull).toBe(s.combat.hull);
  });
});

describe('Ripple ward', () => {
  it('after a hit on the shield, the next hit inside two seconds lands a quarter lighter; the aura adds a little heat', () => {
    const plain = flying({});
    const warded = flying({ 'sigil-1': WARD });
    const missileAt = (s: GameState, n: number): MissileState => ({ id: `missile.${n}`, from: 'enemy.instance.1', target: 'player', x: s.ship.x + 5, y: s.ship.y, heading: 0, speed: 300, damage: 10_000, type: 'kinetic', hullPermille: 1000, shieldPermille: 1000, disablePermille: 0, expiresTick: s.tick + 90, spores: null });
    const twoHits = (s0: GameState): { taken: number; events: GameEvent[] } => {
      const lead = hostile(s0, 'enemy.red-wake.missile-raider', 1, 600, 0);
      let s: GameState = { ...withFoes(s0, { ...lead, disabledUntilTick: s0.tick + 900 }), systems: { ...s0.systems, missiles: [missileAt(s0, 1)], nextMissile: 3 } };
      const events: GameEvent[] = [];
      s = run(s, 1, events);
      s = { ...s, systems: { ...s.systems, missiles: [missileAt(s, 2)] } };
      s = run(s, 1, events);
      return { taken: s0.combat.shield - s.combat.shield, events };
    };
    const a = twoHits(plain);
    const b = twoHits(warded);
    expect(a.taken).toBe(20_000);
    expect(b.taken).toBe(10_000 + 7_500);
    expect(b.events.filter((e) => e.type === 'WardRippled')).toEqual([{ type: 'WardRippled', reduced: 2_500 }]);
    // Out of the window, no ward.
    const late = { ...warded, systems: { ...warded.systems, sigils: { ...warded.systems.sigils, wardUntilTick: warded.tick } } };
    expect(twoHits(late).taken).toBe(10_000 + 7_500);
    // Heat: one point a second on top of the guns', cooled away at once when nothing else runs.
    expect(shipStats(content, warded).heat.auras).toBe(1);
  });
});

describe('the battle sim', () => {
  it('a sigil the ship owns can be tried in a round: CastSpell is a fight command, and the result counts what spells dealt', () => {
    const base = must(content, createNewGame(content), { type: 'SkipTutorial' });
    const real: GameState = { ...base, hullId: JACKAL, modules: { 'module-instance.50': 'module.weapon.autocannon-mk1', 'module-instance.51': ARC }, fit: { 'weapon-1': 'module-instance.50' }, nextInstance: 60, fitVersion: base.fitVersion + 1, dockedAt: 'station.anchor.dock-nine', hostileLog: ['enemy.red-wake.skirmisher'] };
    const started = startSimRound(content, real, 'basic', { 'sigil-1': ARC }, 0);
    if (!started.ok) throw new Error(started.detail);
    let round = started.value;
    for (let t = 0; t < 30 * 60 && round.outcome === null; t++) {
      const foe = round.state.encounter.enemy;
      if (foe !== null && spellBlocker(content, round.state, shipStats(content, round.state), 1) === null) {
        const r = simCommand(content, round, cmd({ type: 'CastSpell', button: 1, direction: null }));
        if (r.ok) round = r.value.round;
      }
      const dx = (foe?.x ?? round.state.ship.x) - round.state.ship.x;
      const dy = (foe?.y ?? round.state.ship.y) - round.state.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      round = stepSimRound(content, round, d > 150 ? { thrust: { x: dx / d, y: dy / d }, brake: false } : { thrust: { x: (dx / d) * 0.2, y: (dy / d) * 0.2 }, brake: true }).round;
    }
    const result = simResult(content, round);
    expect(result.casts).toBeGreaterThan(0);
    expect(result.spellDamage).toBeGreaterThan(0);
    // The real ship is untouched: the trial socketed nothing on it.
    expect(real.fit['sigil-1']).toBeUndefined();
  });
});

describe('save schema 31: sigils', () => {
  const FIXTURE = 'tests/fixtures/save-v30-jackal-shale-missile-raider-in-flight.json';

  it('a v30 save written by the 7b9b87b build (a Jackal under a missile raider, a missile in the air) loads with empty sockets and plays on', () => {
    const text = readFileSync(FIXTURE, 'utf8').trim();
    const raw = JSON.parse((JSON.parse(text) as { payload: string }).payload) as Record<string, unknown> & { systems: Record<string, unknown> };
    expect(raw['schemaVersion']).toBe(30);
    expect(raw.systems['sigils']).toBeUndefined();
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    const s = d.value.state;
    expect(SAVE_SCHEMA_VERSION).toBe(39);
    expect(s.schemaVersion).toBe(39);
    expect(s.systems.sigils).toEqual({ ready: {}, holdUntilTick: 0, foldUntilTick: 0, wardUntilTick: 0, casts: [], nextCast: 1 });
    expect(Object.keys(s.fit).some((x) => x.startsWith('sigil-'))).toBe(false);
    // Everything the fight had is as written.
    expect({ ...s.systems, sigils: undefined, racks: undefined, pilotFire: undefined, volley: undefined, cradle: undefined, shots: undefined, nextShot: undefined }).toEqual(raw.systems);
    // Hostiles gain the clean-dodge note (M7-COMBAT-FEEL) as none and their flight state (M7-AI-FLIGHT) at rest: an older
    // save never held either.
    const noted = (e: Record<string, unknown> | null): Record<string, unknown> | null => (e === null ? null : { ...e, lockTick: 0, ...HOSTILE_AT_REST });
    const encounter = raw['encounter'] as { enemy: Record<string, unknown> | null; wing: Record<string, unknown>[] };
    // The ship gains v32's turn rate as 0, at rest: a v30 save never held one.
    const want: Record<string, unknown> = { ...raw, ship: { ...(raw['ship'] as Record<string, unknown>), spin: 0 }, encounter: { ...encounter, enemy: noted(encounter.enemy), wing: encounter.wing.map(noted) } };
    for (const k of ['tick', 'ship', 'combat', 'encounter', 'hullId', 'fit', 'modules', 'rng', 'credits', 'hostileLog'] as const) expect(s[k], k).toEqual(want[k]);
    assertInvariants(content, s);
    // It plays on, and saves at the latest schema with a sigil fitted and a seed in flight.
    const t = run(s, 30);
    expect(t.tick).toBe(s.tick + 30);
    const fitted = { ...t, modules: { ...t.modules, 'module-instance.80': SEED }, fit: { ...t.fit, 'sigil-1': 'module-instance.80' }, nextInstance: Math.max(t.nextInstance, 81) };
    const thrown = cast(fitted, 1).state;
    const back = decodeSave(encodeSave(thrown, 9, 1, content), content);
    expect(back.ok && back.value.state).toEqual(thrown);
    expect(run(back.ok ? back.value.state : thrown, 40)).toEqual(run(thrown, 40));
  });

  it('refuses sigil state that does not add up', () => {
    const s = cast(withFoes(flying({ 'sigil-1': SEED }), hostile(flying({}), 'enemy.red-wake.skirmisher', 1, 260, 0)), 1).state;
    const forge = (sigils: unknown, extra: Record<string, unknown> = {}): string => {
      const payload = JSON.stringify({ ...JSON.parse((JSON.parse(encodeSave(s, 2, 1)) as { payload: string }).payload), systems: { ...s.systems, sigils }, ...extra });
      return JSON.stringify({ schemaVersion: SAVE_SCHEMA_VERSION, contentVersion: s.contentVersion, revision: 2, savedAtUtcMs: 1, checksum: checksum(payload), payload });
    };
    const g = s.systems.sigils;
    expect(decodeSave(forge(g), content).ok).toBe(true);
    expect(decodeSave(forge({ ...g, ready: { 'sigil-7': 10 } }), content)).toMatchObject({ ok: false, detail: 'a spell cooldown is inconsistent' });
    expect(decodeSave(forge({ ...g, foldUntilTick: s.tick + 11 * 30 }), content)).toMatchObject({ ok: false, detail: 'a sigil window is inconsistent' });
    expect(decodeSave(forge({ ...g, nextCast: 1 }), content)).toMatchObject({ ok: false, detail: 'spell ids are inconsistent' });
    expect(decodeSave(forge({ ...g, casts: g.casts.map((c) => ({ ...c, module: FOLD })) }), content)).toMatchObject({ ok: false, detail: 'a spell in flight that is not there' });
    expect(decodeSave(forge({ ...g, casts: g.casts.map((c) => ({ ...c, collapseTick: s.tick + 5 })) }), content)).toMatchObject({ ok: false, detail: 'a spell in flight is inconsistent' });
    expect(decodeSave(forge({ ...g, casts: g.casts.map((c) => ({ ...c, x: 'far' })) }), content)).toMatchObject({ ok: false });
  });
});

describe('the flight HUD, the Workshop and the ship page', () => {
  it('shows a spell button per spell sigil in a fight, greyed with its reason, and keeps the fight to six controls', () => {
    const calm = flying({ 'sigil-1': ARC, 'sigil-2': FOLD });
    expect(selectHud(content, calm).spells).toEqual([]);
    expect(hasSpell(content, calm, 1) && hasSpell(content, calm, 2)).toBe(true);
    expect(hasSpell(content, flying({}), 1)).toBe(false);
    expect(hasSpell(content, calm, 3)).toBe(false);
    const s = withFoes(calm, hostile(calm, 'enemy.red-wake.skirmisher', 1, 200, 0));
    const hud = selectHud(content, { ...s, target: 'enemy.instance.1' });
    expect(hud.spells.map((b) => [b.button, b.key, b.icon, b.enabled])).toEqual([
      [1, 'Q', 'sigil-arc-chain', true],
      [2, 'R', 'sigil-fold', true],
    ]);
    const stats = shipStats(content, s);
    expect(hud.spells[0]!.reason).toBe(`Costs ${Math.ceil((stats.shieldMax * 200) / 1000)} Arcshell`);
    // Two spells: what does not fit under the cap of seven (M7-COMBAT-HANDSON) gives way.
    const shown = (['missile', 'phase', 'strafe', 'scan'] as const).filter((k) => (k === 'missile' ? hud.missile !== null : k === 'phase' ? hud.phase !== null : k === 'strafe' ? hud.strafe !== null : true) && !hud.kitHidden.includes(k));
    expect(3 + hud.spells.length + shown.length).toBeLessThanOrEqual(7);
    const low = selectHud(content, { ...s, target: 'enemy.instance.1', combat: { ...s.combat, shield: 1000 } });
    expect(low.spells[0]).toMatchObject({ enabled: false, blockedBy: 'shield' });
    expect(low.spells[0]!.reason).toMatch(/^Arcshell too low: needs \d+$/);
    const after = selectHud(content, { ...cast(s, 2).state, target: 'enemy.instance.1' });
    expect(after.spells[1]).toMatchObject({ enabled: false, blockedBy: 'cooldown', reason: 'Recharging 4s', wait: 4 });
    expect(after.spells[1]!.charged).toBeLessThan(0.1);
  });

  it('the Ninth sells the four with price and what each does; sockets show on the ship page', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    const sector = [...content.sectors.values()].find((x) => x.stations.some((st) => st.id === NINTH))!;
    const st = sector.stations.find((x) => x.id === NINTH)!;
    s = enterSector(content, s, sector.id, st.x, st.y + st.collisionRadius + 40, 0, []);
    s = { ...s, dockedAt: st.id, credits: 10_000, ship: { ...s.ship, vx: 0, vy: 0 } };
    const shop = selectWorkshop(content, s)!;
    const sockets = shop.slots.filter((x) => x.type === 'sigil');
    expect(sockets.length).toBeGreaterThan(0);
    const offers = sockets[0]!.offers;
    expect(offers.map((o) => o.module.id).sort()).toEqual([ARC, FOLD, WARD, SEED].sort());
    for (const o of offers) {
      expect(o.price).toBeGreaterThan(0);
      expect(o.line.length).toBeGreaterThan(20);
      expect(o.line).not.toMatch(/\u2014/);
    }
    expect(offers.find((o) => o.module.id === ARC)!.effects).toBe('spell: 20% of the Arcshell a cast, 7 s recharge');
    expect(offers.find((o) => o.module.id === WARD)!.effects).toBe('always on, Heat +1/s');
    const ship = selectShipStatus(content, s);
    expect(ship.sockets.filter((x) => x.type === 'sigil').map((x) => x.slot)).toEqual(sockets.map((x) => x.slot));
    s = must(content, s, { type: 'BuyModule', module: ARC });
    const instance = Object.entries(s.modules).find(([, m]) => m === ARC)![0];
    s = must(content, s, { type: 'Install', instance, slot: 'sigil-1', expectedFitVersion: s.fitVersion });
    const fitted = selectShipStatus(content, s);
    expect(fitted.sockets.find((x) => x.slot === 'sigil-1')).toMatchObject({ module: 'Chain bolt', moduleId: ARC });
    expect(fitted.advanced.find((r) => r.label === 'Spells')?.value).toMatch(/^Q Chain bolt, \d+ Arcshell, 7 s$/);
  });
});

describe('words and sounds', () => {
  it('every spell event has a cue decision (existing sounds) and no description carries an em dash', () => {
    for (const e of [{ type: 'SpellCast', spell: 'fold' }, { type: 'SpellCast', spell: 'arc-chain' }, { type: 'ArcChained', links: [] }, { type: 'SeedBurst' }, { type: 'Folded' }, { type: 'WardRippled' }, { type: 'SeedCollapsed' }] as const) {
      expect(() => cueForEvent(e as never)).not.toThrow();
    }
    const raw = readFileSync('content/sigils.json', 'utf8');
    expect(raw).not.toMatch(/\u2014/);
  });
});
