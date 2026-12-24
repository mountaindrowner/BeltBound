import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { selectWorkshop } from '../../src/application/selectors.ts';
import { selectCoach, type CoachContext } from '../../src/application/coach.ts';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { playerFires } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { miningEmitters } from '../../src/domain/arcs.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import type { Content, HullDef } from '../../src/domain/content-types.ts';
import { extraSpotPrice, openSpotQuote, shipHull } from '../../src/domain/extra-spots.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { lessonsDue } from '../../src/domain/tutorial.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, must, rawContent } from './helpers.ts';

/**
 * M6-HARDPOINTS-02: a station shipyard opens a hull's extra spot for a yard fee (owner 2026-12-05: "We should be able to
 * upgrade it. With fists.", read as fees). Save schema 28 keeps each ship's opened spots; an opened spot is an ordinary
 * weapon slot that also takes point defence (and a cutting laser on a fixed spot).
 */

const content = bundledContent();
const FIXTURE = 'tests/fixtures/save-v27-jackal-docked-at-dock-nine-kestrel-needle-hangar.json';
const JACKAL = 'hull.ragline.jackal';
const ION = 'module.weapon.ion-cannon-mk1';
const AC = 'module.weapon.autocannon-mk1';
const PD = 'module.defence.point-defence';
const CUTTER = 'module.mining.laser-mk1';
const RAIL = 'module.weapon.railgun-mk1';
const LANCE = 'module.weapon.plasma-lance-mk1';

function loadFixture(): { raw: GameState; s: GameState } {
  const text = readFileSync(FIXTURE, 'utf8').trim();
  const raw = JSON.parse((JSON.parse(text) as { payload: string }).payload) as GameState;
  const d = decodeSave(text, content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return { raw, s: d.value.state };
}

const open = (s: GameState, ship: string, spot: string, over: Partial<Extract<Command, { type: 'OpenExtraSpot' }>> = {}) => {
  const q = openSpotQuote(content, s, ship, spot);
  const fitVersion = ship === s.activeShipId ? s.fitVersion : s.hangar.find((h) => h.id === ship)?.fitVersion ?? 0;
  return applyCommand(content, s, cmd({ type: 'OpenExtraSpot', ship, spot, expectedFitVersion: fitVersion, quotedPrice: q.price ?? 0, ...over }));
};
const opened = (s: GameState, ship: string, spot: string): { state: GameState; events: readonly GameEvent[] } => {
  const r = open(s, ship, spot);
  if (!r.ok) throw new Error(`${r.code}: ${r.detail}`);
  return r.value;
};
const instanceOf = (s: GameState, def: string): string => Object.keys(s.modules).find((i) => s.modules[i] === def && !Object.values(s.fit).includes(i) && !s.hangar.some((h) => Object.values(h.fit).includes(i)))!;
const give = (s: GameState, def: string, n: number): GameState => ({ ...s, modules: { ...s.modules, [`module-instance.${700 + n}`]: def }, nextInstance: Math.max(s.nextInstance, 701 + n) });

describe('save schema 28: opened extra spots', () => {
  it('a v27 save written by the 7ce47b6 build (a Jackal docked at Dock Nine, a Kestrel and a Needle in the hangar) loads with no spot opened', () => {
    const { raw, s } = loadFixture();
    expect(raw.schemaVersion).toBe(27);
    expect(SAVE_SCHEMA_VERSION).toBe(39);
    expect(s.schemaVersion).toBe(39);
    expect(s.openedSpots).toEqual([]);
    expect(s.hangar.map((h) => [h.hullId, h.openedSpots])).toEqual([['hull.union.kestrel', []], ['hull.vela.needle', []]]);
    // Everything else is as written.
    // (v32 gives the ship a turn rate of 0 and every ship no fire mode chosen: a v27 save never held either.)
    for (const k of ['tick', 'ship', 'credits', 'hullId', 'fit', 'fitVersion', 'modules', 'rng', 'cargo', 'dockedAt'] as const) expect(s[k], k).toEqual(k === 'ship' ? { ...raw.ship, spin: 0 } : raw[k]);
    expect(s.hangar.every((h) => Object.keys(h.fireModes).length === 0)).toBe(true);
    expect(s.hangar.map(({ openedSpots, spotFees, fireModes, livery, ...h }) => (void openedSpots, void spotFees, void fireModes, void livery, h))).toEqual(raw.hangar);
    expect([s.spotFees, ...s.hangar.map((h) => h.spotFees)]).toEqual([{}, {}, {}]);
    assertInvariants(content, s);
    const back = decodeSave(encodeSave(s, 8, 2, content), content);
    expect(back.ok && back.value.state).toEqual(s);
  });

  it('a forged save is refused: a spot the hull lacks, a spot twice, spots out of the hull’s order, a fit on a spot not opened', () => {
    const { s } = loadFixture();
    const bad = (state: GameState) => decodeSave(encodeSave(state, 1, 0), content);
    expect(bad({ ...s, openedSpots: ['extra-9'] })).toMatchObject({ ok: false, code: 'invalid' });
    expect(bad({ ...s, openedSpots: ['extra-1', 'extra-1'] })).toMatchObject({ ok: false, code: 'invalid' });
    expect(bad({ ...s, openedSpots: ['extra-2', 'extra-1'] })).toMatchObject({ ok: false, code: 'invalid' });
    expect(bad({ ...s, hangar: s.hangar.map((h) => ({ ...h, openedSpots: ['extra-7'] })) })).toMatchObject({ ok: false, code: 'invalid' });
    const ion = instanceOf(s, ION);
    expect(bad({ ...s, fit: { ...s.fit, 'extra-1': ion } })).toMatchObject({ ok: false, code: 'invalid' });
    // The same fit with the spot opened is a fine save.
    const good = bad({ ...s, openedSpots: ['extra-1'], spotFees: { 'extra-1': 1700 }, fit: { ...s.fit, 'extra-1': ion } });
    expect(good.ok).toBe(true);
  });
});

describe('OpenExtraSpot: a yard fee at a station shipyard', () => {
  it('opens a spot on the flown Jackal for 1,700 Cr: the spot becomes a socket, the fit version moves, and it stays opened', () => {
    const { s } = loadFixture();
    expect(openSpotQuote(content, s, s.activeShipId, 'extra-1')).toEqual({ price: 1700, blocker: null });
    const { state, events } = opened(s, s.activeShipId, 'extra-1');
    expect(state.credits).toBe(s.credits - 1700);
    expect(state.openedSpots).toEqual(['extra-1']);
    expect(state.fitVersion).toBe(s.fitVersion + 1);
    expect(state.flags['did.open-spot']).toBe(true);
    expect(events).toContainEqual({ type: 'ExtraSpotOpened', ship: s.activeShipId, hull: JACKAL, spot: 'extra-1', credits: 1700 });
    expect(shipHull(content, state).slots.map((x) => x.id)).toEqual([...content.hulls.get(JACKAL)!.slots.map((x) => x.id), 'extra-1']);
    // The Jackal's other turret mark is its main mount now (M7-MAIN-GUNS): no second spot to open on it.
    expect(openSpotQuote(content, state, s.activeShipId, 'extra-2').blocker?.code).toBe('unknown-spot');
    // A second spot on the same ship costs half as much again, rounded: 2,520 -> 2,500 on a Jackal.
    expect(extraSpotPrice(content.shipyard.extraSpots!, content.hulls.get(JACKAL)!, 1)).toBe(2500);
    // On the parked Needle: the second spot costs more than the first, and the second opened first is still saved in
    // the hull's order.
    const needle = 'ship.instance.3';
    const first = openSpotQuote(content, state, needle, 'extra-2').price!;
    const afterFirst = opened(state, needle, 'extra-2').state;
    const second = openSpotQuote(content, afterFirst, needle, 'extra-1').price!;
    expect(second).toBeGreaterThan(first);
    const both = opened(afterFirst, needle, 'extra-1').state;
    expect(both.credits).toBe(s.credits - 1700 - first - second);
    expect(both.hangar.find((h) => h.id === needle)!.openedSpots).toEqual(['extra-1', 'extra-2']);
    assertInvariants(content, both);
    const back = decodeSave(encodeSave(both, 9, 3, content), content);
    expect(back.ok && back.value.state).toEqual(both);
  });

  it('refuses, changing nothing: undocked, no shipyard here, short of credits, unknown or open spots and ships, stale fit or fee', () => {
    const { s } = loadFixture();
    const me = s.activeShipId;
    expect(open({ ...s, dockedAt: null }, me, 'extra-1')).toMatchObject({ ok: false, code: 'not-docked' });
    // Crossing Customs sells no hulls: no shipyard.
    const customs = { ...s, sectorId: 'sector.kepler.narrow-crossing', dockedAt: 'station.kepler.crossing-customs' };
    expect(open(customs, me, 'extra-1')).toMatchObject({ ok: false, code: 'no-shipyard' });
    expect(open({ ...s, credits: 1699 }, me, 'extra-1')).toMatchObject({ ok: false, code: 'insufficient-credits' });
    expect(open({ ...s, credits: 1700 }, me, 'extra-1').ok).toBe(true);
    expect(open(s, me, 'extra-3')).toMatchObject({ ok: false, code: 'unknown-spot' });
    expect(open(s, 'ship.instance.99', 'extra-1')).toMatchObject({ ok: false, code: 'unknown-ship' });
    const once = opened(s, me, 'extra-1').state;
    expect(open(once, me, 'extra-1')).toMatchObject({ ok: false, code: 'already-open' });
    expect(open(s, me, 'extra-1', { expectedFitVersion: s.fitVersion - 1 })).toMatchObject({ ok: false, code: 'stale-fit' });
    expect(open(s, me, 'extra-1', { quotedPrice: 1500 })).toMatchObject({ ok: false, code: 'stale-quote' });
    expect(open(s, me, 'extra-1', { quotedPrice: Number.NaN })).toMatchObject({ ok: false, code: 'bad-command' });
    // A hull without extra spots (the Burro) has nothing to open.
    const burro = { ...s, hullId: 'hull.union.burro', fit: {} };
    expect(open(burro, me, 'extra-1')).toMatchObject({ ok: false, code: 'unknown-spot' });
    // A replayed command id is a no-op: paid once.
    const c = cmd({ type: 'OpenExtraSpot', ship: me, spot: 'extra-1', expectedFitVersion: s.fitVersion, quotedPrice: 1700 });
    const first = applyCommand(content, s, c);
    if (!first.ok) throw new Error(first.code);
    const again = applyCommand(content, first.value.state, c);
    expect(again.ok && again.value.duplicate).toBe(true);
    expect(again.ok && again.value.state.credits).toBe(s.credits - 1700);
  });

  it('opens a spot on a ship parked here; it follows the ship when you fly it, and a parked ship elsewhere or on a job is refused', () => {
    const { s } = loadFixture();
    const needle = s.hangar.find((h) => h.hullId === 'hull.vela.needle')!;
    // Needle, list 5,500: 12% = 660 -> 650 (S floor 500).
    expect(openSpotQuote(content, s, needle.id, 'extra-3').price).toBe(650);
    const r = opened(s, needle.id, 'extra-3').state;
    expect(r.hangar.find((h) => h.id === needle.id)).toMatchObject({ openedSpots: ['extra-3'], fitVersion: needle.fitVersion + 1 });
    expect(r.openedSpots).toEqual([]);
    expect(r.fitVersion).toBe(s.fitVersion);
    // Fly the Needle: its spot comes along; the Jackal parks with none.
    const flown = must(content, r, { type: 'SwitchShip', ship: needle.id });
    expect(flown.openedSpots).toEqual(['extra-3']);
    expect(flown.hangar.find((h) => h.hullId === JACKAL)!.openedSpots).toEqual([]);
    assertInvariants(content, flown);
    // A spot opened on the Jackal goes to the hangar with it, and comes back.
    const jackalOpen = opened(flown, flown.hangar.find((h) => h.hullId === JACKAL)!.id, 'extra-1').state;
    const back = must(content, jackalOpen, { type: 'SwitchShip', ship: s.activeShipId });
    expect(back.openedSpots).toEqual(['extra-1']);
    expect(back.hangar.find((h) => h.id === needle.id)!.openedSpots).toEqual(['extra-3']);
    const elsewhere = { ...s, hangar: s.hangar.map((h) => (h.id === needle.id ? { ...h, station: 'station.drift.freeport' } : h)) };
    expect(open(elsewhere, needle.id, 'extra-3')).toMatchObject({ ok: false, code: 'elsewhere' });
    const busy = { ...s, hangar: s.hangar.map((h) => (h.id === needle.id ? { ...h, job: { order: { kind: 'mine' as const, sector: 'sector.anchor.shale-belt', resource: 'resource.ferrite' }, phase: 'outbound' as const, ticks: 0, cargo: {}, recalled: false, profit: 0 } } : h)) };
    expect(open(busy, needle.id, 'extra-3')).toMatchObject({ ok: false, code: 'on-a-job' });
  });

  it('standing prices it like every yard service', () => {
    const { s } = loadFixture();
    const trusted = { ...s, reputation: { ...s.reputation, 'faction.belt-union': 60 } };
    const q = openSpotQuote(content, trusted, s.activeShipId, 'extra-1').price!;
    expect(q).toBeLessThan(1700);
    expect(opened(trusted, s.activeShipId, 'extra-1').state.credits).toBe(s.credits - q);
  });
});

describe('an opened spot is an ordinary weapon slot', () => {
  it('takes a gun of its size, which draws power and fires from the spot’s mount and arcs', () => {
    const { s } = loadFixture();
    let t = opened(s, s.activeShipId, 'extra-1').state;
    const ion = instanceOf(t, ION);
    t = must(content, t, { type: 'Install', slot: 'extra-1', instance: ion, expectedFitVersion: t.fitVersion });
    const st = shipStats(content, t);
    expect(st.weapons.map((w) => [w.slot, w.mount])).toEqual([['weapon-1', 'starboard'], ['weapon-2', 'starboard'], ['extra-1', 'turret']]);
    expect(st.weapons[2]!.arcs).toEqual(content.hulls.get(JACKAL)!.extraMounts[0]!.arcs);
    expect(st.powerUsed).toBe(shipStats(content, s).powerUsed + content.modules.get(ION)!.power);
    // Size: a medium hull's spot takes M (the railgun) but not L (the plasma lance).
    let u = give(t, RAIL, 1);
    u = must(content, u, { type: 'Install', slot: 'extra-1', instance: 'module-instance.701', expectedFitVersion: u.fitVersion });
    u = give(u, LANCE, 2);
    expect(applyCommand(content, u, cmd({ type: 'Install', slot: 'extra-1', instance: 'module-instance.702', expectedFitVersion: u.fitVersion }))).toMatchObject({ ok: false, code: 'wrong-size' });
    // Power still rules: a reactor already near full refuses one more gun.
    const hull = content.hulls.get(JACKAL)!;
    const greedy: Content = { ...content, hulls: new Map(content.hulls).set(JACKAL, { ...hull, base: { ...hull.base, power: shipStats(content, s).powerUsed + 1 } }) };
    const gOpen = applyCommand(greedy, s, cmd({ type: 'OpenExtraSpot', ship: s.activeShipId, spot: 'extra-1', expectedFitVersion: s.fitVersion, quotedPrice: 1700 }));
    if (!gOpen.ok) throw new Error(gOpen.code);
    const ion2 = instanceOf(gOpen.value.state, ION);
    expect(applyCommand(greedy, gOpen.value.state, cmd({ type: 'Install', slot: 'extra-1', instance: ion2, expectedFitVersion: gOpen.value.state.fitVersion }))).toMatchObject({ ok: false, code: 'power-deficit' });
  });

  it('a gun in the spot fires in the simulation: with only the spot armed, a raider astern takes damage', () => {
    const { s } = loadFixture();
    let t = opened(s, s.activeShipId, 'extra-1').state;
    t = must(content, t, { type: 'Install', slot: 'extra-1', instance: instanceOf(t, ION), expectedFitVersion: t.fitVersion });
    // Only the spot's gun fitted, so any damage is the spot's.
    t = must(content, t, { type: 'Uninstall', slot: 'weapon-1', expectedFitVersion: t.fitVersion });
    t = must(content, t, { type: 'Uninstall', slot: 'weapon-2', expectedFitVersion: t.fitVersion });
    t = must(content, must(content, t, { type: 'Undock' }), { type: 'SkipDocking' });
    t = enterSector(content, t, 'sector.anchor.shale-belt', -1500, 1350, 0, []);
    t = { ...t, asteroids: [], encounter: { ...t.encounter, nextSpawnTick: null } };
    const d = content.enemies.get('enemy.red-wake.skirmisher')!;
    const enemy: EnemyState = { id: 'enemy.instance.50', def: d.id, x: t.ship.x - 10, y: t.ship.y + 110, heading: 0, hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
    let f: GameState = { ...t, target: enemy.id, encounter: { ...t.encounter, enemy, nextEnemy: 51 }, combat: { ...t.combat, firing: true } };
    expect(playerFires(content, f).map((x) => x.slot)).toEqual(['extra-1']);
    const before = enemy.shield + enemy.hull;
    for (let i = 0; i < 90; i++) f = stepWorld(content, f, { thrust: { x: 0, y: 0 }, brake: true }).state;
    const after = f.encounter.enemy === null ? 0 : f.encounter.enemy.shield + f.encounter.enemy.hull;
    expect(after).toBeLessThan(before);
    assertInvariants(content, f);
  });

  it('also takes point defence on any spot, and a cutting laser only on a fixed spot near the nose', () => {
    const { s } = loadFixture();
    let t = opened(s, s.activeShipId, 'extra-1').state;
    t = give(t, PD, 3);
    t = must(content, t, { type: 'Install', slot: 'extra-1', instance: 'module-instance.703', expectedFitVersion: t.fitVersion });
    expect(shipStats(content, t).pointDefence).toHaveLength(1);
    t = must(content, t, { type: 'Uninstall', slot: 'extra-1', expectedFitVersion: t.fitVersion });
    // The Jackal's spots are turrets on top: no cutter.
    t = give(t, CUTTER, 4);
    expect(applyCommand(content, t, cmd({ type: 'Install', slot: 'extra-1', instance: 'module-instance.704', expectedFitVersion: t.fitVersion }))).toMatchObject({ ok: false, code: 'wrong-slot' });
    // A spot at the nose (content where the Jackal's first spot is a fixed mount) takes it, and it cuts from there.
    const hull = content.hulls.get(JACKAL)!;
    const nose: HullDef = { ...hull, extraMounts: hull.extraMounts.map((e, i) => (i === 0 ? { ...e, mount: 'fixed' as const } : e)) };
    const c2: Content = { ...content, hulls: new Map(content.hulls).set(JACKAL, nose) };
    const cut = applyCommand(c2, t, cmd({ type: 'Install', slot: 'extra-1', instance: 'module-instance.704', expectedFitVersion: t.fitVersion }));
    if (!cut.ok) throw new Error(`${cut.code}: ${cut.detail}`);
    expect(shipStats(c2, cut.value.state).miningRateMilli).toBe(shipStats(c2, t).miningRateMilli + content.modules.get(CUTTER)!.effects.miningRateMilli!);
    expect(miningEmitters(shipHull(c2, cut.value.state), ['extra-1']).map((e) => e.slot)).toContain('extra-1');
    expect(miningEmitters(shipHull(c2, cut.value.state)).map((e) => e.slot)).not.toContain('extra-1');
    // No extra spot in today's content is fixed (owner question): every one is a turret or a side mount.
    expect([...content.hulls.values()].flatMap((h) => h.extraMounts).filter((e) => e.mount === 'fixed')).toEqual([]);
  });
});

describe('the Workshop and PIP', () => {
  const ctx = (over: Partial<CoachContext> = {}): CoachContext => ({ panel: 'station', stationTab: 'workshop', menuPage: null, mirrored: false, hints: true, ...over });

  it('shows each locked spot with its fee and the reason it cannot open, and an opened one as a socket with its place', () => {
    const { s } = loadFixture();
    const v = selectWorkshop(content, s)!;
    // One spot: the Jackal's other turret mark is its main mount (M7-MAIN-GUNS).
    expect(v.lockedSpots.map((x) => [x.spot, x.place, x.price, x.blocked])).toEqual([['extra-1', 'Turret on top', 1700, null]]);
    expect(v.lockedSpots[0]!.takes).toBe('small and medium guns or point defence');
    expect(selectWorkshop(content, { ...s, credits: 100 })!.lockedSpots[0]!.blocked).toBe('Needs 1,700 Cr');
    const t = give(opened(s, s.activeShipId, 'extra-1').state, PD, 5);
    const w = selectWorkshop(content, t)!;
    expect(w.lockedSpots).toEqual([]);
    const slot = w.slots.find((x) => x.slot === 'extra-1')!;
    expect(slot.spot).toBe('Turret on top');
    expect(slot.offers.map((o) => o.module.id)).toEqual(expect.arrayContaining([ION, PD]));
    expect(slot.offers.find((o) => o.module.id === ION)!.blocked).toBeNull();
  });

  it('PIP’s lesson: due when docked at a yard with a locked spot, points at the padlocks, and is learned by opening one', () => {
    const { s } = loadFixture();
    expect(lessonsDue(content, s).map((l) => l.id)).toContain('lesson.extra-spots');
    const card = selectCoach(content, { ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id).filter((id) => id !== 'lesson.extra-spots') } }, ctx())[0]!;
    expect(card.id).toBe('lesson.extra-spots');
    expect(card.point).toEqual({ kind: 'element', selectors: ['button[data-open-spot]:not([disabled])', 'button[data-extra-spot]', '#ws-spots-note'], lit: true, ack: false });
    expect(lessonsDue(content, { ...s, dockedAt: null }).map((l) => l.id)).not.toContain('lesson.extra-spots');
    const customs = { ...s, sectorId: 'sector.kepler.narrow-crossing', dockedAt: 'station.kepler.crossing-customs' };
    expect(lessonsDue(content, customs).map((l) => l.id)).not.toContain('lesson.extra-spots');
    const r = opened(s, s.activeShipId, 'extra-1');
    expect(r.events).toContainEqual({ type: 'LessonLearned', lesson: 'lesson.extra-spots', dismissed: false });
  });
});

describe('content: the yard rules', () => {
  type Raw = ReturnType<typeof rawContent> & { shipyard: { extraSpots?: { floors: Record<string, number>; alsoTakes: { families: string[]; mounts: string[] }[] } } };
  const bad = (edit: (raw: Raw) => void): (() => Content) => () => {
    const raw = rawContent() as Raw;
    edit(raw);
    return loadContent(raw);
  };
  it('refuses floors that fall with the class, unknown families, guns and large modules in the list', () => {
    expect(bad((r) => (r.shipyard.extraSpots!.floors['H'] = 100))).toThrow(/floors must rise/);
    expect(bad((r) => (r.shipyard.extraSpots!.alsoTakes[0]!.families = ['module.nope']))).toThrow(/unknown module family module.nope/);
    expect(bad((r) => (r.shipyard.extraSpots!.alsoTakes[0]!.families = [AC]))).toThrow(/is a gun/);
    expect(bad((r) => (r.shipyard.extraSpots!.alsoTakes[0]!.families = [RAIL]))).toThrow(/is a gun/);
  });
  it('without the rules no yard opens a spot', () => {
    const c = bad((r) => delete r.shipyard.extraSpots)();
    const { s } = loadFixture();
    expect(openSpotQuote(c, s, s.activeShipId, 'extra-1')).toMatchObject({ price: null, blocker: { code: 'no-yard' } });
    expect(extraSpotPrice(content.shipyard.extraSpots!, content.hulls.get(JACKAL)!, 0)).toBe(1700);
  });
});
