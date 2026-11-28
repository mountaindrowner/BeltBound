import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyOffline } from '../../src/domain/offline.ts';
import { assertInvariants, must, steps } from './helpers.ts';

const content = bundledContent();
const site = content.sectors.get('sector.anchor.dock-nine')!.claimSites[0]!;
const FERRITE = 'resource.ferrite-ore';
const fixture = (name: string): string => readFileSync(`tests/fixtures/${name}`, 'utf8').trim();

describe('save migrations', () => {
  it('v1 (M1 first loop) loads through every migration and keeps all player data', () => {
    const decoded = decodeSave(fixture('save-v1-after-first-loop.json'), content);
    if (!decoded.ok) throw new Error(`${decoded.code}: ${decoded.detail}`);
    const s = decoded.value.state;
    expect(decoded.value.sequence).toBe(12);
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(s.colonies).toEqual([]);
    expect(s.credits).toBe(946);
    expect(s.cargo).toEqual({ [FERRITE]: 12 });
    // The starter autocannon arrives with v4 and is fitted into the empty weapon slot.
    expect(Object.values(s.modules)).toEqual(['module.mining.laser-mk1', 'module.utility.cargo-rack', 'module.weapon.autocannon-mk1']);
    expect(s.fit['weapon-1']).toBe('module-instance.3');
    expect(s.combat).toEqual({ hull: 130_000, shield: 60_000, lastHitTick: 0, firing: false });
    expect(s.encounter).toEqual({ enemy: null, nextSpawnTick: null, defeated: 0, nextEnemy: 1, scripted: [], wing: [] });
    expect(s.flags['brrk.helped-paid']).toBe(true);
    // The old tutorial's claim step is now chapter 1's job: onboarding is over, the opening mission is in the journal,
    // and the claim and the Cinder lane stay open as they were before the campaign.
    expect(content.tutorialSteps[s.tutorial.step]!.id).toBe('free');
    expect(Object.keys(s.missions.active)).toEqual(['mission.ch1.broken-contract']);
    expect(s.flags['deed.first-claim'] && s.flags['unlock.cinder']).toBe(true);
    // Offline production is anchored to when the old save was written.
    expect(s.wallClockMs).toBe(1795000000000);
    const played = steps(content, must(content, s, { type: 'SelectTarget', target: site.id }), { thrust: { x: 0, y: 0 }, brake: true }, 30);
    assertInvariants(content, played);
  });

  it('v2 (colony mid-batch) keeps buildings, reservations and progress, and gains an empty drone roster', () => {
    const decoded = decodeSave(fixture('save-v2-colony-mid-batch.json'), content);
    if (!decoded.ok) throw new Error(`${decoded.code}: ${decoded.detail}`);
    const s = decoded.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    // A colony owner gets the first pirate after the normal delay from where they left off.
    expect(s.encounter.nextSpawnTick).toBe(s.tick + 240 * 30);
    expect(s.colonies[0]).toMatchObject({ storage: { [FERRITE]: 4, 'resource.ferrite-plates': 3 }, drones: [], nextDrone: 1 });
    expect(s.colonies[0]!.buildings.map((b) => [b.def, b.progress, b.reserved])).toEqual([
      ['building.industry.refinery', 140, { [FERRITE]: 4 }],
      ['building.power.solar-array', 0, null],
    ]);
    expect(s.wallClockMs).toBe(1795100000000);
    // The batch in progress finishes from where it was: 360 ticks per batch, 140 done.
    const after = steps(content, s, { thrust: { x: 0, y: 0 }, brake: true }, 220);
    expect(after.colonies[0]!.storage['resource.ferrite-plates']).toBe(6);
    assertInvariants(content, after);
    // Re-saved at the current version and loaded again unchanged.
    const again = decodeSave(encodeSave(after, 41, 0), content);
    expect(again.ok && again.value.state).toEqual(after);
  });

  it('a migrated save gets exactly the capped offline time once, however often it is reloaded', () => {
    const decoded = decodeSave(fixture('save-v2-colony-mid-batch.json'), content);
    if (!decoded.ok) throw new Error(decoded.detail);
    const now = 1795100000000 + 10 * 60 * 1000;
    const a = applyOffline(content, decoded.value.state, now);
    const b = applyOffline(content, decoded.value.state, now);
    expect(a).toEqual(b);
    expect(a.appliedMs).toBe(10 * 60 * 1000);
  });

  it('v3 (drone out mining) keeps the drone mid-job with its cargo', () => {
    const decoded = decodeSave(fixture('save-v3-drones-out.json'), content);
    if (!decoded.ok) throw new Error(`${decoded.code}: ${decoded.detail}`);
    const s = decoded.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(s.colonies[0]!.drones.map((d) => [d.phase, d.status, d.cargo])).toEqual([['working', 'mining', { [FERRITE]: 2 }]]);
    expect(s.credits).toBe(3250);
    expect(s.wallClockMs).toBe(1795200000000);
    const after = steps(content, s, { thrust: { x: 0, y: 0 }, brake: true }, 60 * 30);
    expect(after.colonies[0]!.storage[FERRITE]! + (after.colonies[0]!.drones[0]!.cargo[FERRITE] ?? 0)).toBeGreaterThan(16 + 2);
    assertInvariants(content, after);
  });

  it('v4 (docked, damaged, spare laser) becomes a one-ship fleet keeping its damage and locker', () => {
    const decoded = decodeSave(fixture('save-v4-docked-damaged.json'), content);
    if (!decoded.ok) throw new Error(`${decoded.code}: ${decoded.detail}`);
    const s = decoded.value.state;
    expect(s).toMatchObject({ schemaVersion: SAVE_SCHEMA_VERSION, activeShipId: 'ship.instance.1', shipName: 'Kestrel', hangar: [], nextShip: 2, dockedAt: 'station.anchor.dock-nine', credits: 2400 });
    expect(s.combat.hull).toBe(88_000);
    expect(s.modules['module-instance.4']).toBe('module.weapon.pulse-laser-mk1');
    expect(Object.values(s.fit)).not.toContain('module-instance.4');
    const bought = must(content, { ...s, credits: 9000 }, { type: 'BuyHull', hull: 'hull.vela.needle' });
    expect(bought.hangar[0]!.id).toBe('ship.instance.2');
    assertInvariants(content, bought);
  });

  it('rejects payloads whose shape does not match their declared version, and future versions', () => {
    const v1 = JSON.parse(fixture('save-v1-after-first-loop.json')) as Record<string, unknown>;
    const v2 = JSON.parse(fixture('save-v2-colony-mid-batch.json')) as Record<string, unknown>;
    expect(decodeSave(JSON.stringify({ ...v1, schemaVersion: SAVE_SCHEMA_VERSION + 1 }), content)).toMatchObject({ ok: false, code: 'unsupported-version' });
    expect(decodeSave(JSON.stringify({ ...v1, schemaVersion: 0 }), content)).toMatchObject({ ok: false, code: 'unsupported-version' });
    expect(decodeSave(JSON.stringify({ ...v1, schemaVersion: 2 }), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(JSON.stringify({ ...v2, schemaVersion: 1 }), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(JSON.stringify({ ...v2, schemaVersion: 3 }), content)).toMatchObject({ ok: false, code: 'corrupt' });
    const v3 = JSON.parse(fixture('save-v3-drones-out.json')) as Record<string, unknown>;
    expect(decodeSave(JSON.stringify({ ...v3, schemaVersion: 4 }), content)).toMatchObject({ ok: false, code: 'corrupt' });
    const v4 = JSON.parse(fixture('save-v4-docked-damaged.json')) as Record<string, unknown>;
    expect(decodeSave(JSON.stringify({ ...v4, schemaVersion: 5 }), content)).toMatchObject({ ok: false, code: 'corrupt' });
  });
});
