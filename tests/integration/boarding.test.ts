import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { selectHangar, selectTarget } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { BOARD_RANGE, boardingBlocker, CHARGE_RESOURCE, contest, LINK_TICKS } from '../../src/domain/boarding.ts';
import { DISABLE_TICKS, isDisabled } from '../../src/domain/combat.ts';
import { applyCommand, brokerOffer } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { aimAt, assertInvariants, cmd, flyTo, must, steps, openWorld } from './helpers.ts';

const content = bundledContent();
const DOCK_SECTOR = content.sectors.get('sector.anchor.dock-nine')!;
const dock = DOCK_SECTOR.stations[0]!;
const ION = 'module.weapon.ion-cannon-mk1';
const POD = 'module.utility.boarding-pod';
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };

/** A Kestrel refitted at Dock Nine with an ion cannon on its main mount and a boarding pod, out east with a skirmisher arriving. */
function raiderReady(opts: { pod?: boolean; charges?: number } = {}): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = { ...flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20), credits: 20_000 };
  s = must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  s = must(content, s, { type: 'Uninstall', slot: 'extra-2', expectedFitVersion: s.fitVersion });
  s = must(content, s, { type: 'BuyModule', module: ION });
  const ion = Object.entries(s.modules).find(([, d]) => d === ION)![0];
  s = must(content, s, { type: 'Install', slot: 'extra-2', instance: ion, expectedFitVersion: s.fitVersion });
  if (opts.pod !== false) {
    s = must(content, s, { type: 'BuyModule', module: POD });
    const pod = Object.entries(s.modules).find(([, d]) => d === POD)![0];
    s = must(content, s, { type: 'Install', slot: 'utility-1', instance: pod, expectedFitVersion: s.fitVersion });
  }
  if (opts.charges) s = { ...s, cargo: { ...s.cargo, [CHARGE_RESOURCE]: opts.charges } };
  s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
  s = flyTo(content, s, 520, 260, 20);
  s = { ...s, encounter: { ...s.encounter, nextSpawnTick: s.tick + 1 } };
  const events: GameEvent[] = [];
  s = steps(content, s, HOLD, 2, events);
  expect(events.some((e) => e.type === 'EnemySpawned')).toBe(true);
  return s;
}

/** Close to `distance` of the pirate every tick, firing when allowed, until `until` says stop. */
function hunt(state: GameState, until: (s: GameState) => boolean, distance: number, events: GameEvent[] = [], max = 3000): GameState {
  let s = state;
  for (let i = 0; i < max && !until(s); i++) {
    const e = s.encounter.enemy;
    if (e && s.target !== e.id) s = must(content, s, { type: 'SelectTarget', target: e.id });
    if (e && !s.combat.firing && s.target === e.id && !isDisabled(e, s.tick)) {
      const r = applyCommand(content, s, cmd({ type: 'SetFiring', firing: true }));
      if (r.ok) s = r.value.state;
    }
    let input = HOLD;
    if (e) {
      const dx = e.x - s.ship.x;
      const dy = e.y - s.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      const speed = Math.hypot(s.ship.vx, s.ship.vy);
      if (d > distance && !(speed > 8 && d - distance < (speed * speed) / 400 + 4)) input = { thrust: { x: dx / d, y: dy / d }, brake: false };
      // Turning is manual (M6-COMBAT-01b): holding station, the pilot keeps the nose on it with a light touch.
      else input = aimAt(s, e.x, e.y);
    }
    const out = stepWorld(content, s, input);
    s = out.state;
    events.push(...out.events);
  }
  return s;
}

const enemyOf = (s: GameState): EnemyState => s.encounter.enemy!;

describe('disable meter', () => {
  it('an ion cannon strips shields, then knocks out engines and guns before the hull is badly hurt', () => {
    const events: GameEvent[] = [];
    let s = raiderReady();
    const def = content.enemies.get(enemyOf(s).def)!;
    expect(def.id).toBe('enemy.red-wake.skirmisher');
    s = hunt(s, (x) => x.encounter.enemy === null || isDisabled(enemyOf(x), x.tick), 120, events);
    const e = enemyOf(s);
    expect(isDisabled(e, s.tick)).toBe(true);
    expect(e.shield).toBe(0);
    // Most of the hull is left: the ion cannon is built for taking ships, not wrecking them.
    expect(e.hull).toBeGreaterThan(def.hull * 1000 * 0.6);
    expect(s.combat.firing).toBe(false);
    expect(events.filter((x) => x.type === 'EnemyDisabled')).toHaveLength(1);

    // Disabled: it neither moves, fires nor recharges, and it stays put for the full window.
    const before = { x: e.x, y: e.y, shield: e.shield };
    const hits: GameEvent[] = [];
    const later = steps(content, s, HOLD, 10 * 30, hits);
    expect(enemyOf(later)).toMatchObject(before);
    // (M7-COMBAT-PROJECTILES: a shot it fired before it went dark may still land; none leaves its guns after.)
    expect(hits.some((x) => x.type === 'ShotLanded' && x.target === 'player' && x.tick > s.tick)).toBe(false);
    expect(later.systems.shots.some((x) => x.from === e.id && x.firedTick > s.tick)).toBe(false);
    // Then the engines come back.
    const back = steps(content, s, HOLD, DISABLE_TICKS + 30);
    expect(back.encounter.enemy === null || !isDisabled(enemyOf(back), back.tick)).toBe(true);
    assertInvariants(content, later);
  });

  it('an autocannon wrecks the hull long before it disables anything', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = flyTo(content, s, 520, 260, 20);
    s = { ...s, encounter: { ...s.encounter, nextSpawnTick: s.tick + 1 } };
    s = steps(content, s, HOLD, 2);
    const events: GameEvent[] = [];
    hunt(s, (x) => x.encounter.enemy === null, 100, events);
    expect(events.some((x) => x.type === 'EnemyDestroyed' || x.type === 'EnemyLeft')).toBe(true);
    expect(events.some((x) => x.type === 'EnemyDisabled')).toBe(false);
  });
});

describe('boarding and capture', () => {
  function disabledAlongside(opts?: { pod?: boolean; charges?: number }): GameState {
    let s = raiderReady(opts);
    s = hunt(s, (x) => x.encounter.enemy === null || isDisabled(enemyOf(x), x.tick), 120);
    return hunt(s, (x) => Math.hypot(x.ship.x - enemyOf(x).x, x.ship.y - enemyOf(x).y) <= BOARD_RANGE, BOARD_RANGE - 10);
  }

  it('refuses without a pod, with shields up or out of range, and says why', () => {
    const noPod = disabledAlongside({ pod: false });
    expect(applyCommand(content, noPod, cmd({ type: 'StartBoarding' }))).toMatchObject({ ok: false, code: 'no-pod' });
    const raw = raiderReady();
    const fresh = must(content, raw, { type: 'SelectTarget', target: enemyOf(raw).id });
    expect(boardingBlocker(content, fresh)).toBe('shields-up');
    const s = disabledAlongside();
    const far = { ...s, encounter: { ...s.encounter, enemy: { ...enemyOf(s), x: s.ship.x + 400 } } };
    expect(boardingBlocker(content, far)).toBe('out-of-range');
    const docked = { ...fresh, dockedAt: dock.id };
    expect(boardingBlocker(content, docked)).toBe('docked');
  });

  it('a disabled pirate is taken after five uninterrupted seconds and parked at Dock Nine, damaged and empty', () => {
    let s = disabledAlongside();
    const e = enemyOf(s);
    const def = content.enemies.get(e.def)!;
    const odds = contest(content, s, e);
    expect(odds.outcome).toBe('certain');
    const credits = s.credits;
    s = must(content, s, { type: 'StartBoarding' });
    expect(s.boarding).toEqual({ enemy: e.id, ticks: 0 });
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, LINK_TICKS - 1, events);
    expect(s.boarding?.ticks).toBe(LINK_TICKS - 1);
    s = steps(content, s, HOLD, 1, events);
    const captured = events.find((x) => x.type === 'ShipCaptured');
    expect(captured).toMatchObject({ hull: 'hull.ragline.jackal', station: dock.id, chargeUsed: false });
    expect(s.encounter.enemy).toBeNull();
    expect(s.boarding).toBeNull();
    expect(s.credits).toBe(credits); // no bounty on a capture
    const prize = s.hangar.at(-1)!;
    const jackal = content.hulls.get('hull.ragline.jackal')!;
    expect(prize).toMatchObject({ hullId: jackal.id, name: 'Jackal', fit: {}, station: dock.id });
    // Its damage carries over, rescaled to the Jackal's own hull (nothing hit it during the link).
    expect(prize.hull).toBe(Math.floor((jackal.base.hull * e.hull) / def.hull));
    expect(prize.hull).toBeLessThan(jackal.base.hull * 1000);
    expect(s.reputation['faction.red-wake']).toBe(-10);
    expect(s.flags['did.first-capture']).toBe(true);
    assertInvariants(content, s);
    const d = decodeSave(encodeSave(s, 3, 0), content);
    expect(d.ok && d.value.state).toEqual(s);
  });

  it('flying out of range or the shields coming back breaks the link; cancelling works too', () => {
    let s = disabledAlongside();
    s = must(content, s, { type: 'StartBoarding' });
    const events: GameEvent[] = [];
    const moved = { ...s, encounter: { ...s.encounter, enemy: { ...enemyOf(s), x: s.ship.x + 300 } } };
    const broken = steps(content, moved, HOLD, 1, events);
    expect(broken.boarding).toBeNull();
    expect(events).toContainEqual({ type: 'BoardingBroken', enemy: enemyOf(s).id, reason: 'range' });
    const shielded = steps(content, { ...s, encounter: { ...s.encounter, enemy: { ...enemyOf(s), shield: 1000 } } }, HOLD, 1);
    expect(shielded.boarding).toBeNull();
    const cancelled = must(content, s, { type: 'CancelBoarding' });
    expect(cancelled.boarding).toBeNull();
    expect(applyCommand(content, cancelled, cmd({ type: 'CancelBoarding' }))).toMatchObject({ ok: false, code: 'not-boarding' });
    // Docking mid-link ends it (the save would otherwise hold a link to a ship that is gone).
    const r = applyCommand(content, { ...s, ship: { ...s.ship, x: dock.x, y: dock.y + 40 } }, cmd({ type: 'Dock', station: dock.id }));
    expect(r.ok && r.value.state.boarding).toBeNull();
    expect(r.ok && r.value.events).toContainEqual({ type: 'BoardingBroken', enemy: enemyOf(s).id, reason: 'docked' });
  });

  it('a crew that is not disabled needs a boarding charge, which is spent; a strong crew cannot be boarded', () => {
    let s = disabledAlongside({ charges: 2 });
    // Engines back up but shields still down and alongside: marginal odds.
    const awake = { ...s, encounter: { ...s.encounter, enemy: { ...enemyOf(s), disabledUntilTick: 0 } } };
    const c = contest(content, awake, enemyOf(awake));
    expect(c.outcome).toBe('needs-charge');
    expect(boardingBlocker(content, { ...awake, cargo: {} })).toBe('no-charge');
    // The link would break as it moves; pin it in place to test the contest itself.
    let t = must(content, awake, { type: 'StartBoarding' });
    const events: GameEvent[] = [];
    for (let i = 0; i < LINK_TICKS; i++) {
      const out = stepWorld(content, { ...t, encounter: t.encounter.enemy ? { ...t.encounter, enemy: { ...enemyOf(t), x: enemyOf(awake).x, y: enemyOf(awake).y, shield: 0, lastHitTick: t.tick, mode: 'flee' } } : t.encounter }, HOLD);
      t = out.state;
      events.push(...out.events);
    }
    expect(events.filter((x) => x.type.startsWith('Boarding'))).toEqual([]);
    expect(events.find((x) => x.type === 'ShipCaptured')).toMatchObject({ chargeUsed: true });
    expect(t.cargo[CHARGE_RESOURCE]).toBe(1);

    // An untouched blockade runner's crew is far too strong for a small ship.
    const runner = content.enemies.get('enemy.red-wake.runner')!;
    const strong: EnemyState = { ...enemyOf(s), def: runner.id, hull: runner.hull * 1000, shield: 0, disabledUntilTick: 0 };
    s = { ...s, encounter: { ...s.encounter, enemy: strong } };
    expect(contest(content, s, strong).outcome).toBe('impossible');
    expect(boardingBlocker(content, s)).toBe('too-strong');
  });

  it('is deterministic: the same fight and boarding give the same state', () => {
    const a = disabledAlongside();
    const b = disabledAlongside();
    const run = (x: GameState): GameState => steps(content, must(content, x, { type: 'StartBoarding' }), HOLD, LINK_TICKS);
    const ra = run(a);
    const rb = run(b);
    expect({ ...ra, processedCommands: [] }).toEqual({ ...rb, processedCommands: [] });
  });
});

describe('boarding in the HUD', () => {
  it('offers BOARD beside FIRE with the same blocker and odds the command uses, then ABORT while linked', () => {
    let s = raiderReady();
    s = must(content, s, { type: 'SelectTarget', target: enemyOf(s).id });
    let view = selectTarget(content, s)!;
    expect(view.action.kind).toBe('attack');
    expect(view.secondary).toMatchObject({ kind: 'board', label: 'BOARD', enabled: false });
    expect(view.secondary!.kind !== 'none' && view.secondary!.reason).toContain('Knock its arcshell down first');
    s = hunt(s, (x) => x.encounter.enemy === null || isDisabled(enemyOf(x), x.tick), 120);
    expect(selectTarget(content, s)!.detail).toMatch(/ENGINES DOWN \d+s/);
    s = hunt(s, (x) => Math.hypot(x.ship.x - enemyOf(x).x, x.ship.y - enemyOf(x).y) <= BOARD_RANGE, BOARD_RANGE - 10);
    view = selectTarget(content, s)!;
    expect(view.secondary).toMatchObject({ kind: 'board', enabled: true });
    expect(view.secondary!.kind !== 'none' && view.secondary!.reason).toMatch(/odds \d+%/);
    s = must(content, s, { type: 'StartBoarding' });
    s = steps(content, s, HOLD, LINK_TICKS / 2);
    view = selectTarget(content, s)!;
    expect(view.action).toMatchObject({ kind: 'abort-board', enabled: true, reason: 'Boarding team aboard · 50%' });
    expect(view.secondary).toBeUndefined();
  });

  it('no pod: no BOARD button at all; capture-only hulls are listed as locked in the hangar', () => {
    const s = raiderReady({ pod: false });
    expect(selectTarget(content, must(content, s, { type: 'SelectTarget', target: enemyOf(s).id }))!.secondary).toBeUndefined();
    let d = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    d = must(content, must(content, flyTo(content, d, dock.x, dock.y, dock.dockRadius - 20), { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    const gnat = selectHangar(content, d)!.forSale.find((f) => f.hull === 'hull.ragline.gnat')!;
    expect(gnat.blocked).toBe('Capture only: board a disabled scavenger swarm skiff');
    expect(selectHangar(content, d)!.owned[0]!.brokerOffer).toBeNull();
  });
});

describe('ship broker', () => {
  it('buys a parked ship for a share of its price scaled by condition; its modules go to the locker', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = { ...flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20), credits: 20_000 };
    s = must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    s = must(content, s, { type: 'BuyHull', hull: 'hull.vela.pipit' });
    const ship = s.hangar[0]!;
    const pipit = content.hulls.get('hull.vela.pipit')!;
    const damaged = { ...s, hangar: [{ ...ship, hull: pipit.base.hull * 250 }] };
    expect(brokerOffer(content, 25, pipit.id, pipit.base.hull * 1000)).toBe(Math.floor(pipit.price / 4));
    // Never below half value for condition, so a wreck is still worth hauling home.
    expect(brokerOffer(content, 25, pipit.id, pipit.base.hull * 250)).toBe(Math.floor(pipit.price / 8));
    const before = damaged.credits;
    const sold = must(content, damaged, { type: 'SellShip', ship: ship.id });
    expect(sold.hangar).toEqual([]);
    expect(sold.credits).toBe(before + Math.floor(pipit.price / 8));
    // The flown ship cannot be sold, nor one elsewhere, nor while undocked.
    expect(applyCommand(content, s, cmd({ type: 'SellShip', ship: s.activeShipId }))).toMatchObject({ ok: false, code: 'unknown-ship' });
    expect(applyCommand(content, { ...s, hangar: [{ ...ship, station: 'station.elsewhere' }] }, cmd({ type: 'SellShip', ship: ship.id }))).toMatchObject({ ok: false, code: 'elsewhere' });
    expect(applyCommand(content, must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' }), cmd({ type: 'SellShip', ship: ship.id }))).toMatchObject({ ok: false, code: 'not-docked' });
    assertInvariants(content, sold);
  });

  it('a fitted ship sold keeps its modules in the locker', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = { ...flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20), credits: 20_000 };
    s = must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    s = must(content, s, { type: 'BuyHull', hull: 'hull.vela.pipit' });
    const pipitId = s.hangar[0]!.id;
    s = must(content, s, { type: 'SwitchShip', ship: pipitId });
    s = must(content, s, { type: 'BuyModule', module: 'module.utility.cargo-rack' });
    const rack = Object.entries(s.modules).find(([, d]) => d === 'module.utility.cargo-rack')![0];
    const slot = content.hulls.get('hull.vela.pipit')!.slots.find((x) => x.type === 'utility')!.id;
    s = must(content, s, { type: 'Install', slot, instance: rack, expectedFitVersion: s.fitVersion });
    s = must(content, s, { type: 'SwitchShip', ship: s.hangar[0]!.id });
    const events = applyCommand(content, s, cmd({ type: 'SellShip', ship: pipitId }));
    if (!events.ok) throw new Error(events.detail);
    expect(events.value.events).toContainEqual(expect.objectContaining({ type: 'ShipSold', modulesReturned: 1 }));
    const after = events.value.state;
    expect(after.modules[rack]).toBe('module.utility.cargo-rack');
    expect(Object.values(after.fit)).not.toContain(rack);
    assertInvariants(content, after);
  });
});

describe('v6 save migration', () => {
  it('v6 (Shale Belt, pirate attacking, ship parked at Dock Nine, colony at Dock Nine) loads into boarding-ready v7', () => {
    const decoded = decodeSave(readFileSync('tests/fixtures/save-v6-shale-with-pirate.json', 'utf8').trim(), content);
    if (!decoded.ok) throw new Error(`${decoded.code}: ${decoded.detail}`);
    const s = decoded.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(s.sectorId).toBe('sector.anchor.shale-belt');
    expect(s.boarding).toBeNull();
    expect(s.encounter.enemy).toMatchObject({ def: 'enemy.scavenger.gnat', disable: 0, disabledUntilTick: 0, hull: 45_000 });
    expect(s.hangar.map((h) => [h.name, h.station])).toEqual([['Pipit', 'station.anchor.dock-nine']]);
    expect(s.colonies[0]?.site).toBe('site.anchor.first-claim');
    const after = steps(content, s, HOLD, 60);
    assertInvariants(content, after);
    const again = decodeSave(encodeSave(after, 9, 0), content);
    expect(again.ok && again.value.state).toEqual(after);
  });

  it('rejects an impossible boarding link', () => {
    const decoded = decodeSave(readFileSync('tests/fixtures/save-v6-shale-with-pirate.json', 'utf8').trim(), content);
    if (!decoded.ok) throw new Error(decoded.detail);
    const s = decoded.value.state;
    expect(decodeSave(encodeSave({ ...s, boarding: { enemy: 'enemy.instance.99', ticks: 0 } }, 2, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
  });
});
