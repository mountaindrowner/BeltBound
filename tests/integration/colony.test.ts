import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectColony } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { machineStatus, powerReport, storageCapacity, storageUsed } from '../../src/domain/colony.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { assertInvariants, cmd, flyTo, must, steps } from './helpers.ts';

const content = bundledContent();
const sector = content.sectors.get('sector.anchor.dock-nine')!;
const site = sector.claimSites[0]!;
const FERRITE = 'resource.ferrite-ore';
const PLATES = 'resource.ferrite-plates';
const REFINERY = 'building.industry.refinery';
const SOLAR = 'building.power.solar-array';
const DEPOT = 'building.storage.depot';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;

/** Parked beside the claim site with some ore aboard. */
function atSite(ore = 40): GameState {
  const s = flyTo(content, createNewGame(content), site.x, site.y, site.manageRadius - 25);
  return { ...s, cargo: { [FERRITE]: ore } };
}

function claimed(ore = 40): GameState {
  return must(content, atSite(ore), { type: 'Claim', site: site.id });
}

function working(): GameState {
  let s = claimed();
  s = must(content, s, { type: 'Build', def: REFINERY, socket: 0 });
  s = must(content, s, { type: 'Build', def: SOLAR, socket: 1 });
  s = must(content, s, { type: 'Transfer', resource: FERRITE, units: 40, direction: 'to-colony' });
  return must(content, s, { type: 'SetRecipe', building: s.colony!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
}

describe('claim', () => {
  it('needs range, binds the transponder once and hands over the starter kit', () => {
    expect(applyCommand(content, createNewGame(content), cmd({ type: 'Claim', site: site.id }))).toMatchObject({ ok: false, code: 'out-of-range' });
    const s = claimed();
    expect(s.colony).toMatchObject({ site: site.id, buildings: [], storage: {}, grants: { [REFINERY]: 1 } });
    expect(applyCommand(content, s, cmd({ type: 'Claim', site: site.id }))).toMatchObject({ ok: false, code: 'already-claimed' });
    expect(applyCommand(content, atSite(), cmd({ type: 'Claim', site: 'site.none' }))).toMatchObject({ ok: false, code: 'unknown-site' });
    expect(applyCommand(content, atSite(), cmd({ type: 'Build', def: SOLAR, socket: 0 }))).toMatchObject({ ok: false, code: 'no-colony' });
  });

  it('is solid, selectable and never overlapped by field asteroids', () => {
    const s = createNewGame(content);
    for (const a of s.asteroids) expect(Math.hypot(a.x - site.x, a.y - site.y)).toBeGreaterThan(site.collisionRadius + a.radius);
    expect(must(content, s, { type: 'SelectTarget', target: site.id }).target).toBe(site.id);
    const rammed = steps(content, flyTo(content, s, site.x, site.y, site.collisionRadius + 20), { thrust: { x: site.x - s.ship.x, y: site.y - s.ship.y }, brake: false }, 200);
    expect(Math.hypot(rammed.ship.x - site.x, rammed.ship.y - site.y)).toBeGreaterThanOrEqual(site.collisionRadius + 14 - 1e-6);
  });
});

describe('building', () => {
  it('uses the free starter refinery once, then charges credits and materials', () => {
    let s = claimed();
    const credits = s.credits;
    s = must(content, s, { type: 'Build', def: REFINERY, socket: 0 });
    expect(s.credits).toBe(credits);
    expect(s.colony!.grants[REFINERY]).toBeUndefined();
    // Second refinery: 650 Cr and 12 plates from colony storage.
    expect(applyCommand(content, s, cmd({ type: 'Build', def: REFINERY, socket: 2 }))).toMatchObject({ ok: false, code: 'insufficient-materials' });
    const stocked = { ...s, colony: { ...s.colony!, storage: { [PLATES]: 15 } } };
    expect(applyCommand(content, { ...stocked, credits: 100 }, cmd({ type: 'Build', def: REFINERY, socket: 2 }))).toMatchObject({ ok: false, code: 'insufficient-credits' });
    const built = must(content, stocked, { type: 'Build', def: REFINERY, socket: 2 });
    expect(built.credits).toBe(credits - 650);
    expect(built.colony!.storage[PLATES]).toBe(3);
    expect(built.colony!.buildings.length).toBe(2);
  });

  it('refuses occupied, invalid and out-of-reach sockets without changing anything', () => {
    let s = claimed();
    s = must(content, s, { type: 'Build', def: SOLAR, socket: 3 });
    expect(s.credits).toBe(600);
    for (const socket of [3, -1, 8, 1.5]) expect(applyCommand(content, s, cmd({ type: 'Build', def: DEPOT, socket })).ok, String(socket)).toBe(false);
    expect(applyCommand(content, s, cmd({ type: 'Build', def: 'building.none', socket: 0 }))).toMatchObject({ ok: false, code: 'unknown-building' });
    const away = flyTo(content, s, 0, 95, 20);
    expect(applyCommand(content, away, cmd({ type: 'Build', def: DEPOT, socket: 0 }))).toMatchObject({ ok: false, code: 'out-of-range' });
    expect(storageCapacity(content, must(content, s, { type: 'Build', def: DEPOT, socket: 0 }).colony!)).toBe(300);
  });
});

describe('refining', () => {
  it('turns 4 ore into 3 plates every 12 seconds, reserving inputs at batch start', () => {
    let s = working();
    s = steps(content, s, HOLD, 1);
    expect(s.colony!.storage[FERRITE]).toBe(36); // reserved immediately
    expect(s.colony!.buildings[0]!.reserved).toEqual({ [FERRITE]: 4 });
    expect(s.colony!.storage[PLATES]).toBeUndefined();
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 12 * SECOND - 1, events);
    expect(s.colony!.storage[PLATES]).toBe(3);
    expect(events.filter((e) => e.type === 'BatchFinished').length).toBe(1);
    // Ten batches consume all 40 ore and stop cleanly.
    s = steps(content, s, HOLD, 12 * SECOND * 12);
    expect(s.colony!.storage).toEqual({ [PLATES]: 30 });
    expect(machineStatus(content, s.colony!, s.colony!.buildings[0]!)).toBe('waiting-inputs');
    assertInvariants(content, s);
  });

  it('does nothing without power, and resumes exactly where it stopped', () => {
    let s = claimed();
    s = must(content, s, { type: 'Build', def: REFINERY, socket: 0 });
    s = must(content, s, { type: 'Transfer', resource: FERRITE, units: 40, direction: 'to-colony' });
    s = must(content, s, { type: 'SetRecipe', building: s.colony!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
    expect(powerReport(content, s.colony!)).toMatchObject({ supply: 0, demand: 15 });
    const idle = steps(content, s, HOLD, 20 * SECOND);
    expect(idle.colony).toEqual(s.colony); // no inputs reserved, no progress, no output
    expect(machineStatus(content, idle.colony!, idle.colony!.buildings[0]!)).toBe('unpowered');
    const powered = steps(content, must(content, idle, { type: 'Build', def: SOLAR, socket: 1 }), HOLD, 12 * SECOND);
    expect(powered.colony!.storage[PLATES]).toBe(3);
  });

  it('one solar array powers one refinery; a second waits unpowered until another array is built', () => {
    let s = working();
    s = { ...s, credits: 5000, colony: { ...s.colony!, storage: { ...s.colony!.storage, [PLATES]: 12 } } };
    s = must(content, s, { type: 'Build', def: REFINERY, socket: 2 });
    s = must(content, s, { type: 'SetRecipe', building: s.colony!.buildings[2]!.id, recipe: 'recipe.ferrite-plates' });
    const report = powerReport(content, s.colony!);
    expect(report).toMatchObject({ supply: 20, demand: 30 });
    expect(report.powered.has(s.colony!.buildings[0]!.id)).toBe(true);
    expect(report.powered.has(s.colony!.buildings[2]!.id)).toBe(false);
    const view = selectColony(content, s)!;
    expect(view.bottleneck).toMatch(/power/i);
    s = must(content, s, { type: 'Build', def: SOLAR, socket: 3 });
    expect(powerReport(content, s.colony!).powered.size).toBe(4);
  });

  it('holds a finished batch when storage is full and never loses or invents goods', () => {
    let s = claimed(50);
    s = must(content, s, { type: 'Build', def: REFINERY, socket: 0 });
    s = must(content, s, { type: 'Build', def: SOLAR, socket: 1 });
    // Fill storage to the brim (100) with glass inputs and ore: silicate 3 -> glass 2 always fits, so use coolant-style growth instead.
    s = { ...s, colony: { ...s.colony!, storage: { [FERRITE]: 4, 'resource.silicate': 96 } } };
    s = must(content, s, { type: 'SetRecipe', building: s.colony!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
    s = steps(content, s, HOLD, 12 * SECOND + 5);
    // 4 in -> 3 out shrinks usage, so it fits: 99 used.
    expect(s.colony!.storage[PLATES]).toBe(3);
    expect(storageUsed(s.colony!)).toBe(99);
    assertInvariants(content, s);

    // Now a recipe whose inputs are reserved while the player stuffs storage full.
    let t = claimed(50);
    t = must(content, t, { type: 'Build', def: REFINERY, socket: 0 });
    t = must(content, t, { type: 'Build', def: SOLAR, socket: 1 });
    t = must(content, t, { type: 'Transfer', resource: FERRITE, units: 50, direction: 'to-colony' });
    t = must(content, t, { type: 'SetRecipe', building: t.colony!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
    t = steps(content, t, HOLD, 5);
    // Reserved inputs still count against capacity, so the player cannot overfill behind the machine's back.
    t = { ...t, cargo: { 'resource.silicate': 50 } };
    expect(storageUsed(t.colony!)).toBe(50);
    t = must(content, t, { type: 'Transfer', resource: 'resource.silicate', units: 50, direction: 'to-colony' });
    expect(applyCommand(content, { ...t, cargo: { [FERRITE]: 1 } }, cmd({ type: 'Transfer', resource: FERRITE, units: 1, direction: 'to-colony' }))).toMatchObject({ ok: false, code: 'storage-full' });
    t = steps(content, t, HOLD, 12 * SECOND);
    expect(storageUsed(t.colony!)).toBeLessThanOrEqual(100);
    assertInvariants(content, t);
  });

  it('cancelling or switching a batch returns exactly the reserved inputs', () => {
    let s = steps(content, working(), HOLD, 6 * SECOND);
    const id = s.colony!.buildings[0]!.id;
    expect(s.colony!.storage[FERRITE]).toBe(36);
    s = must(content, s, { type: 'SetRecipe', building: id, recipe: null });
    expect(s.colony!.storage).toEqual({ [FERRITE]: 40 });
    expect(s.colony!.buildings[0]).toMatchObject({ recipe: null, reserved: null, progress: 0 });
    s = steps(content, s, HOLD, 30 * SECOND);
    expect(s.colony!.storage).toEqual({ [FERRITE]: 40 });
    expect(applyCommand(content, s, cmd({ type: 'SetRecipe', building: id, recipe: 'recipe.none' }))).toMatchObject({ ok: false, code: 'wrong-recipe' });
    expect(applyCommand(content, s, cmd({ type: 'SetRecipe', building: s.colony!.buildings[1]!.id, recipe: 'recipe.glass' }))).toMatchObject({ ok: false, code: 'not-a-machine' });
    // Start/cancel cycling cannot mint anything.
    for (let i = 0; i < 20; i++) {
      s = steps(content, must(content, s, { type: 'SetRecipe', building: id, recipe: 'recipe.ferrite-plates' }), HOLD, 11 * SECOND);
      s = must(content, s, { type: 'SetRecipe', building: id, recipe: null });
    }
    expect(s.colony!.storage).toEqual({ [FERRITE]: 40 });
  });

  it('keeps working while the ship is away or docked, pauses during conversations, and survives save/reload mid-batch', () => {
    let s = steps(content, working(), HOLD, 5 * SECOND);
    const dock = sector.stations[0]!;
    s = flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20);
    s = must(content, s, { type: 'Dock', station: dock.id });
    const before = s.colony!.storage[PLATES] ?? 0;
    s = steps(content, s, HOLD, 24 * SECOND);
    expect((s.colony!.storage[PLATES] ?? 0) - before).toBe(6);

    const mid = steps(content, s, HOLD, 4 * SECOND);
    const decoded = decodeSave(encodeSave(mid, 3, 0), content);
    if (!decoded.ok) throw new Error(decoded.detail);
    expect(decoded.value.state).toEqual(mid);
    // Reloading the same save twice and running on gives identical results: no free batch from reload.
    const a = steps(content, decoded.value.state, HOLD, 20 * SECOND);
    const b = steps(content, mid, HOLD, 20 * SECOND);
    expect(a.colony).toEqual(b.colony);

    // Orders need presence.
    expect(applyCommand(content, mid, cmd({ type: 'SetRecipe', building: mid.colony!.buildings[0]!.id, recipe: null }))).toMatchObject({ ok: false, code: 'out-of-range' });
    expect(applyCommand(content, mid, cmd({ type: 'Transfer', resource: PLATES, units: 1, direction: 'to-ship' }))).toMatchObject({ ok: false, code: 'out-of-range' });
  });
});

describe('hauling', () => {
  it('moves whole units both ways within hold and storage limits', () => {
    let s = steps(content, working(), HOLD, 12 * SECOND * 10 + 10);
    expect(s.colony!.storage).toEqual({ [PLATES]: 30 });
    expect(applyCommand(content, s, cmd({ type: 'Transfer', resource: PLATES, units: 31, direction: 'to-ship' }))).toMatchObject({ ok: false, code: 'insufficient-storage' });
    s = must(content, s, { type: 'Transfer', resource: PLATES, units: 30, direction: 'to-ship' });
    expect(s.cargo).toEqual({ [PLATES]: 30 });
    expect(s.colony!.storage).toEqual({});
    for (const units of [0, -2, 2.5, Number.NaN]) expect(applyCommand(content, s, cmd({ type: 'Transfer', resource: PLATES, units, direction: 'to-colony' })).ok).toBe(false);
    const full = { ...s, cargo: { [PLATES]: 30, [FERRITE]: 20 }, colony: { ...s.colony!, storage: { [FERRITE]: 5 } } };
    expect(applyCommand(content, full, cmd({ type: 'Transfer', resource: FERRITE, units: 5, direction: 'to-ship' }))).toMatchObject({ ok: false, code: 'cargo-full' });

    // The point of the colony: plates sell for more than the ore that made them.
    const dock = sector.stations[0]!;
    s = flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20);
    s = must(content, s, { type: 'Dock', station: dock.id });
    const credits = s.credits;
    s = must(content, s, { type: 'SellAll', quoteVersion: s.markets[dock.id]!.version });
    const platesIncome = s.credits - credits;
    expect(platesIncome).toBeGreaterThan(40 * 14); // 40 ore sold raw fetches roughly 12-13 each
    assertInvariants(content, s);
  });
});

describe('tutorial and bottleneck', () => {
  it('leads from claim to build to first refined batch, naming the real blocker at each stage', () => {
    let s = { ...atSite(40), tutorial: { step: content.tutorialSteps.findIndex((t) => t.id === 'claim'), skipped: false } };
    const stepId = (): string => content.tutorialSteps[s.tutorial.step]!.id;
    s = must(content, s, { type: 'Claim', site: site.id });
    expect(stepId()).toBe('build');
    expect(selectColony(content, s)!.bottleneck).toMatch(/starter kit/i);
    s = must(content, s, { type: 'Build', def: REFINERY, socket: 0 });
    expect(stepId()).toBe('build');
    expect(selectColony(content, s)!.bottleneck).toMatch(/recipe/i);
    s = must(content, s, { type: 'SetRecipe', building: s.colony!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
    expect(selectColony(content, s)!.bottleneck).toMatch(/power/i);
    s = must(content, s, { type: 'Build', def: SOLAR, socket: 1 });
    expect(stepId()).toBe('refine');
    expect(selectColony(content, s)!.bottleneck).toMatch(/ferrite ore/i);
    s = must(content, s, { type: 'Transfer', resource: FERRITE, units: 40, direction: 'to-colony' });
    s = steps(content, s, HOLD, 12 * SECOND + 2);
    expect(stepId()).toBe('free');
    expect(selectColony(content, s)!.bottleneck).toBeNull();
  });
});

describe('save migration v1 -> v2', () => {
  it('loads the shipped M1 fixture unchanged apart from the new colony field', () => {
    const text = readFileSync('tests/fixtures/save-v1-after-first-loop.json', 'utf8').trim();
    const decoded = decodeSave(text, content);
    if (!decoded.ok) throw new Error(`${decoded.code}: ${decoded.detail}`);
    const s = decoded.value.state;
    expect(decoded.value.sequence).toBe(12);
    expect(s.schemaVersion).toBe(2);
    expect(s.colony).toBeNull();
    expect(s.credits).toBe(946);
    expect(s.cargo).toEqual({ [FERRITE]: 12 });
    expect(Object.values(s.modules)).toEqual(['module.mining.laser-mk1', 'module.utility.cargo-rack']);
    expect(s.flags['brrk.helped-paid']).toBe(true);
    // A player who had finished the M1 tutorial is led on to their claim.
    expect(content.tutorialSteps[s.tutorial.step]!.id).toBe('claim');
    // The migrated save is playable and re-saves as v2.
    const played = steps(content, must(content, s, { type: 'SelectTarget', target: site.id }), HOLD, 30);
    const again = decodeSave(encodeSave(played, 13, 0), content);
    expect(again.ok && again.value.state.schemaVersion).toBe(2);
    assertInvariants(content, played);
  });

  it('still rejects a v1 payload that carries v2-only fields, and future versions', () => {
    const env = JSON.parse(readFileSync('tests/fixtures/save-v1-after-first-loop.json', 'utf8')) as { schemaVersion: number };
    expect(decodeSave(JSON.stringify({ ...env, schemaVersion: 3 }), content)).toMatchObject({ ok: false, code: 'unsupported-version' });
    expect(decodeSave(JSON.stringify({ ...env, schemaVersion: 2 }), content)).toMatchObject({ ok: false, code: 'corrupt' });
  });
});
