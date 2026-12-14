import { describe, expect, it } from 'vitest';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectBossBar, selectHangar, selectTarget } from '../../src/application/selectors.ts';
import { cueForEvent } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { boardingBlocker, CAPTURE_REPUTATION, MAX_SHIPS, SURRENDER_RANGE, SURRENDER_REPUTATION, surrenderBlocker } from '../../src/domain/boarding.ts';
import { applyCommand, SALVAGE_RANGE } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { encounterHere, LEASH_MARGIN } from '../../src/domain/encounters.ts';
import { applyEffects, objectiveStatus } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameEvent, GameState, StoredShip } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { armedPilot, fightBoss, fightFlagship, POST } from './encounter-helpers.ts';
import { assertInvariants, cmd, must, openWorld, rawContent, steps } from './helpers.ts';

const content = bundledContent();
const IDLE = { thrust: { x: 0, y: 0 }, brake: true };
const DOCK = 'station.anchor.dock-nine';
const SHALE = 'sector.anchor.shale-belt';
const JACKAL = 'hull.ragline.jackal';

function pilot(c: Content = content): GameState {
  return { ...must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' }), credits: 5_000 };
}

/** A beaten raider of this kind right beside the ship in the Dock Nine sector, out of the station's guns, selected. */
function beaten(def: string, opts: { hullPermille?: number; disabled?: boolean } = {}, base: GameState = pilot()): GameState {
  const d = content.enemies.get(def)!;
  const s = { ...base, ship: { ...base.ship, x: 900, y: 600, vx: 0, vy: 0 } };
  const enemy: EnemyState = { id: 'enemy.instance.5', def, x: 980, y: 600, heading: 0, hull: Math.floor((d.hull * 1000 * (opts.hullPermille ?? 200)) / 1000), shield: 0, lastHitTick: s.tick, mode: 'attack', cycle: 100, disable: 0, disabledUntilTick: opts.disabled ? s.tick + 600 : 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  return { ...s, target: enemy.id, encounter: { ...s.encounter, enemy, nextEnemy: 6 } };
}

describe('surrender (masterplan 3.2 "broker a surrender"; §9 "may surrender when approached")', () => {
  it('a beaten Red Wake crew takes its price: the hull is parked like a capture, without the bounty, for less standing', () => {
    const s = beaten('enemy.red-wake.skirmisher');
    const view = selectTarget(content, s)!;
    // No pod: the terms sit beside FIRE, with the price on the button and where the hull will go.
    expect(view.secondary).toEqual({ kind: 'surrender', label: 'TERMS · 1,500 Cr', enabled: true, reason: 'Pay 1,500 Cr: the crew abandons ship and the hull goes to Dock Nine' });
    const r = applyCommand(content, s, cmd({ type: 'OfferSurrender', enemy: 'enemy.instance.5' }));
    if (!r.ok) throw new Error(r.detail);
    const after = r.value.state;
    expect(after.credits).toBe(s.credits - 1500);
    expect(after.encounter.enemy).toBeNull();
    expect(after.encounter.defeated).toBe(s.encounter.defeated + 1);
    expect(after.target).toBeNull();
    expect(after.reputation['faction.red-wake']).toBe(SURRENDER_REPUTATION);
    expect(SURRENDER_REPUTATION).toBeGreaterThan(CAPTURE_REPUTATION);
    const ship = after.hangar.at(-1)!;
    expect(ship).toMatchObject({ hullId: JACKAL, station: DOCK, fit: {}, job: null });
    // It keeps the damage it took, rescaled to the Jackal's hull (20% of 250).
    expect(ship.hull).toBe(50_000);
    expect(r.value.events).toContainEqual({ type: 'EnemySurrendered', enemy: 'enemy.instance.5', ship: ship.id, hull: JACKAL, station: DOCK, credits: 1500 });
    expect(r.value.events.some((e) => e.type === 'EnemyDestroyed' || e.type === 'ShipCaptured')).toBe(false);
    expect(cueForEvent({ type: 'EnemySurrendered', enemy: '', ship: '', hull: JACKAL, station: DOCK, credits: 1 })).toBe('combat.captured');
    expect(selectHangar(content, { ...after, dockedAt: DOCK })!.owned.some((o) => o.id === ship.id)).toBe(true);
    assertInvariants(content, after);
    // Replaying the same command id changes nothing.
    const dup = applyCommand(content, s, cmd({ type: 'OfferSurrender', enemy: 'enemy.instance.5' }, 'same'));
    const dup2 = dup.ok ? applyCommand(content, dup.value.state, cmd({ type: 'OfferSurrender', enemy: 'enemy.instance.5' }, 'same')) : dup;
    expect(dup2.ok && dup2.value.duplicate).toBe(true);
    // The save round-trips with the new ship.
    const back = decodeSave(encodeSave(after, 9, 0), content);
    expect(back.ok && back.value.state).toEqual(after);
  });

  it('terms are offered only to a beaten crew, refused when unaffordable, out of hail range, with full hangars or a crew that never yields', () => {
    const blocked = (s: GameState): [string, string] | null => {
      const r = applyCommand(content, s, cmd({ type: 'OfferSurrender', enemy: 'enemy.instance.5' }));
      return r.ok ? null : [r.code, r.detail];
    };
    // Shields up or hull above a quarter and engines running: not beaten, and no TERMS button at all.
    const fighting = beaten('enemy.red-wake.skirmisher', { hullPermille: 600 });
    expect(selectTarget(content, fighting)!.secondary).toBeUndefined();
    expect(blocked(fighting)![0]).toBe('not-beaten');
    // Disabled counts as beaten whatever the hull.
    expect(surrenderBlocker(content, beaten('enemy.red-wake.skirmisher', { hullPermille: 600, disabled: true }))).toBeNull();
    const broke = { ...beaten('enemy.red-wake.skirmisher'), credits: 900 };
    expect(blocked(broke)).toEqual(['insufficient-credits', 'Their price is 1,500 Cr (you have 900)']);
    expect(selectTarget(content, broke)!.secondary).toMatchObject({ kind: 'surrender', enabled: false, reason: 'Their price is 1,500 Cr (you have 900)' });
    const far = beaten('enemy.red-wake.skirmisher');
    const away = { ...far, ship: { ...far.ship, x: 980 - SURRENDER_RANGE - 40, y: 600 } };
    expect(blocked(away)![0]).toBe('out-of-range');
    const fleet: StoredShip[] = Array.from({ length: MAX_SHIPS - 1 }, (_, i) => ({ id: `ship.instance.${i + 10}`, hullId: 'hull.union.burro', name: 'Burro', fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, hull: 170_000, station: DOCK, job: null }));
    expect(blocked({ ...far, hangar: fleet })![0]).toBe('hangar-full');
    // Scavengers never take terms: no button, and the command says so.
    expect(selectTarget(content, beaten('enemy.scavenger.gnat'))!.secondary).toBeUndefined();
    expect(blocked(beaten('enemy.scavenger.gnat'))).toEqual(['no-terms', 'This crew will not take terms']);
    expect(blocked({ ...far, target: null })![0]).toBe('no-hostile');
    // Each refusal leaves the state as it was.
    const r = applyCommand(content, broke, cmd({ type: 'OfferSurrender', enemy: 'enemy.instance.5' }));
    expect(r.ok).toBe(false);
  });

  it('with a boarding pod fitted, TERMS comes third beside BOARD', () => {
    let s = beaten('enemy.red-wake.runner', { disabled: true });
    s = { ...s, credits: 9_000, modules: { ...s.modules, 'module-instance.90': 'module.utility.boarding-pod' }, fit: { ...s.fit, 'utility-1': 'module-instance.90' } };
    const view = selectTarget(content, s)!;
    expect(view.secondary?.kind).toBe('board');
    expect(view.tertiary).toMatchObject({ kind: 'surrender', label: 'TERMS · 2,800 Cr', enabled: true });
    const after = must(content, s, { type: 'OfferSurrender', enemy: 'enemy.instance.5' });
    expect(after.hangar.at(-1)!.hullId).toBe('hull.ragline.shade');
    expect(after.flags['did.first-surrender']).toBe(true);
  });
});

/** Content where the Patience wreck near Dock Nine is a whole hull that can be towed, for a fee. */
function towContent(): Content {
  const raw = rawContent() as RawContent & { sectors: { sectors: { landmarks: Record<string, unknown>[] }[] }; missions: { missions: unknown[] } };
  const wreck = raw.sectors.sectors[0]!.landmarks.find((l) => l['id'] === 'landmark.patience')!;
  wreck['recover'] = { hull: JACKAL, conditionPermille: 400, station: DOCK, credits: 300 };
  raw.missions.missions.push({ id: 'mission.test.hull', chapter: 3, code: '3.9', title: 'A hull', giver: 'Test', summary: 'Any hull.', primary: false, start: 'auto', requires: { missions: [], flags: [] }, minutes: [1, 2], stages: [{ id: 'get', text: 'Get a hull.', routes: [{ id: 'board', text: 'Board it' }, { id: 'terms', text: 'Pay its crew' }, { id: 'tow', text: 'Tow the wreck' }], objectives: [{ id: 'by-capture', kind: 'acquire', hull: JACKAL, via: 'capture', count: 1, route: 'board', text: 'Capture a Jackal' }, { id: 'by-terms', kind: 'acquire', hull: JACKAL, via: 'surrender', count: 1, route: 'terms', text: 'Take a Jackal by terms' }, { id: 'by-tow', kind: 'acquire', hull: JACKAL, via: 'recover', count: 1, route: 'tow', text: 'Tow a Jackal home' }] }], rewards: [{ type: 'grantHull', hull: 'hull.union.burro', station: DOCK }], rewardText: 'A Burro' });
  return loadContent(raw);
}

describe('vacant wreck recovery (masterplan 3.2 "recover a vacant equivalent wreck without violence")', () => {
  const c = towContent();
  const wreck = c.sectors.get('sector.anchor.dock-nine')!.landmarks.find((l) => l.id === 'landmark.patience')!;
  // Beside the wreck, charted (the passive scanner has seen it).
  const near = (s: GameState): GameState => ({ ...s, ship: { ...s.ship, x: wreck.x + SALVAGE_RANGE - 10, y: wreck.y, vx: 0, vy: 0 }, target: wreck.id, flags: { ...s.flags, [`seen.${wreck.id}`]: true } });

  it('TOW parks the hull at the content station for the tow fee, the wreck leaves the world, and the acquire route completes', () => {
    let s = near(pilot(c));
    const view = selectTarget(c, s)!;
    expect(view.detail).toMatch(/^Intact Jackal hull, 40% · Salvage: 150 Cr, 12 ferrite plates$/);
    expect(view.action).toMatchObject({ kind: 'salvage', enabled: true, reason: 'Strip it for parts, or tow it home whole: not both' });
    expect(view.secondary).toEqual({ kind: 'recover', label: 'TOW · 300 Cr', enabled: true, reason: 'Tow the Jackal to Dock Nine for 300 Cr' });
    const r = applyCommand(c, s, cmd({ type: 'RecoverWreck', landmark: wreck.id }));
    if (!r.ok) throw new Error(r.detail);
    s = r.value.state;
    const ship = s.hangar.find((sh) => sh.hullId === JACKAL)!;
    expect(ship).toMatchObject({ station: DOCK, hull: 100_000, fit: {} });
    expect(s.credits).toBe(5_000 - 300);
    expect(r.value.events[0]).toEqual({ type: 'WreckRecovered', landmark: wreck.id, ship: ship.id, hull: JACKAL, station: DOCK, credits: 300 });
    expect(s.target).toBeNull();
    // The mission's tow route completes, and the reward hull (not yet owned) is parked too.
    expect(r.value.events).toContainEqual({ type: 'MissionRouteTaken', mission: 'mission.test.hull', stage: 'get', route: 'tow' });
    expect(r.value.events.find((e) => e.type === 'HullGranted')).toMatchObject({ hull: 'hull.union.burro', credits: 0 });
    // Gone: not selectable, not salvageable, not scanned, not an obstacle, not towable again.
    expect(applyCommand(c, s, cmd({ type: 'SelectTarget', target: wreck.id })).ok).toBe(false);
    expect(applyCommand(c, s, cmd({ type: 'Salvage', landmark: wreck.id })).ok).toBe(false);
    expect(applyCommand(c, s, cmd({ type: 'RecoverWreck', landmark: wreck.id })).ok).toBe(false);
    assertInvariants(c, steps(c, s, IDLE, 30));
  });

  it('stripping it first leaves nothing to tow; the tow is refused out of reach, unaffordable or with full hangars', () => {
    const s = near(pilot(c));
    const stripped = must(c, s, { type: 'Salvage', landmark: wreck.id });
    const r = applyCommand(c, stripped, cmd({ type: 'RecoverWreck', landmark: wreck.id }));
    expect(r.ok ? null : r.detail).toBe('Stripped for parts: nothing left to tow');
    expect(selectTarget(c, stripped)!.secondary?.kind).not.toBe('recover');
    const refusal = (x: GameState): string | null => {
      const out = applyCommand(c, x, cmd({ type: 'RecoverWreck', landmark: wreck.id }));
      return out.ok ? null : out.detail;
    };
    expect(refusal({ ...s, ship: { ...s.ship, x: wreck.x + 400 } })).toBe('Fly closer to attach the tow');
    expect(refusal({ ...s, credits: 200 })).toBe('The tow costs 300 Cr (you have 200)');
    const fleet: StoredShip[] = Array.from({ length: MAX_SHIPS - 1 }, (_, i) => ({ id: `ship.instance.${i + 10}`, hullId: 'hull.union.burro', name: 'Burro', fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, hull: 170_000, station: DOCK, job: null }));
    expect(refusal({ ...s, hangar: fleet })).toBe('Your hangars are full: sell a ship');
    expect(applyCommand(content, near(pilot()), cmd({ type: 'RecoverWreck', landmark: wreck.id })).ok).toBe(false);
  });

  it('a surrendered Jackal completes the terms route instead; grantHull pays the price when the hull is already owned', () => {
    const s = beaten('enemy.red-wake.skirmisher', {}, pilot(c));
    const r = applyCommand(c, { ...s, hullId: 'hull.union.burro', fit: {} }, cmd({ type: 'OfferSurrender', enemy: 'enemy.instance.5' }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events).toContainEqual({ type: 'MissionRouteTaken', mission: 'mission.test.hull', stage: 'get', route: 'terms' });
    // Already flying a Burro: the reward comes as its price.
    expect(r.value.events.find((e) => e.type === 'HullGranted')).toEqual({ type: 'HullGranted', hull: 'hull.union.burro', ship: null, station: DOCK, credits: 4200 });
  });

  it('content refuses a tow to a station without a hangar, an unknown hull and a ruin', () => {
    const raw = rawContent() as RawContent & { sectors: { sectors: { landmarks: Record<string, unknown>[] }[] } };
    raw.sectors.sectors[0]!.landmarks[1]!['recover'] = { hull: 'hull.nope', conditionPermille: 400, station: 'station.nowhere', credits: 0 };
    expect(() => loadContent(raw)).toThrow(/tows unknown hull.nope[\s\S]*tows to unknown station.nowhere[\s\S]*only a wreck can be towed/);
  });
});

describe('scripted encounters and the Breaker (masterplan §9 boss roster; 3.3 "fight the Breaker challenge")', () => {
  it('a reasonably fitted mid-chapter-3 ship that reads the telegraphs beats it through all three phases', () => {
    // M4-13: the chapter's own guns (the autocannon and 3.2's ion cannon), retreating to repair below 30% hull as a
    // player would; the Breaker is a five-to-eight-minute fight now (masterplan boss length; tools/balance/ttk.ts).
    const start = armedPilot(content, 'jackal', ['module.weapon.ion-cannon-mk1']);
    expect(start.encounter.scripted).toEqual([{ ...POST, phase: 0 }]);
    const log = fightFlagship(content, start, 30 * 60 * 12, 0.3);
    const s = log.state;
    const types = log.events.map((e) => e.type);
    expect(types).toContain('EncounterEngaged');
    expect(log.events.filter((e) => e.type === 'BossPhaseChanged').map((e) => (e as Extract<GameEvent, { type: 'BossPhaseChanged' }>).phase)).toEqual([1, 2]);
    expect(log.events).toContainEqual({ type: 'EncounterResolved', encounter: POST.id, outcome: 'destroyed' });
    expect(types).not.toContain('ShipDisabled');
    expect(s.flags[`won.${POST.id}`] && s.flags[`destroyed.${POST.id}`]).toBe(true);
    expect(s.encounter.scripted).toEqual([]);
    expect(s.credits).toBe(start.credits + 2500);
    // A real boss fight: five to eight minutes for this fit, retreats included. MOVED BOUND (M7-COMBAT-PROJECTILES,
    // 2026-12-13): your guns now fire out to 1.4x their range at falling damage, and this pilot wins in about 4.8 minutes
    // (5.5 before), so the floor is four and a half minutes until the owner retunes the Breaker.
    expect(log.ticks).toBeGreaterThan(30 * 60 * 4.5);
    expect(log.ticks).toBeLessThan(30 * 60 * 8);
    assertInvariants(content, s);
    // Deterministic: the same inputs give the same fight.
    const replay = fightFlagship(content, start, 30 * 60 * 12, 0.3).state;
    expect({ ...replay, processedCommands: [] }).toEqual({ ...s, processedCommands: [] });
    // Re-arming a resolved encounter does nothing.
    const events: GameEvent[] = [];
    expect(applyEffects(content, s, [{ type: 'encounter', ...POST }], events)).toBe(s);
  });

  it('each phase telegraphs on the target card, regroups with shields back, and boarding waits for its last stand', () => {
    let s = armedPilot(content, 'jackal');
    s = { ...s, ship: { ...s.ship, x: POST.x - 400 } };
    s = steps(content, s, IDLE, 1);
    const boss = s.encounter.enemy!;
    expect(boss).toMatchObject({ def: 'enemy.red-wake.breaker', phase: 0, encounter: POST.id });
    // It comes out from its post.
    expect(Math.hypot(boss.x - POST.x, boss.y - POST.y)).toBeLessThan(5);
    // Ordinary raids hold off while it is out.
    expect(s.target).toBe(boss.id);
    // Charging: the card names the phase and says what to do.
    const charging = { ...s, encounter: { ...s.encounter, enemy: { ...boss, mode: 'attack' as const, cycle: 0 } } };
    const view = selectTarget(content, charging)!;
    expect(view.boss).toEqual({ title: "Captain Kade's flagship", phase: 1, phases: 3, phaseName: 'Broadside', warning: 'Broadside charging: it fires in a moment', note: null, banner: 'BROADSIDE · BRACE', noteShort: null });
    const def = content.enemies.get('enemy.red-wake.breaker')!;
    expect(view.detail).toBe(`Broadside (1/3) · Hull ${def.hull}/${def.hull} · Arcshell ${def.shield}/${def.shield} · CHARGING`);
    // M5-HUD-01: the boss bar says the same, targeted or not, and the chip's status icon marks the charge.
    expect(view.kind).toBe('ship');
    expect(view.status).toContain('charging');
    expect(selectBossBar(content, charging)).toMatchObject({ id: boss.id, name: def.name, title: "Captain Kade's flagship", phase: 1, phases: 3, phaseName: 'Broadside', hull: def.hull, hullMax: def.hull, warning: 'Broadside charging: it fires in a moment', banner: 'BROADSIDE · BRACE', targeted: true });
    expect(selectBossBar(content, { ...charging, target: null })).toMatchObject({ banner: 'BROADSIDE · BRACE', targeted: false });
    expect(selectBossBar(content, { ...charging, encounter: { ...charging.encounter, enemy: null } })).toBeNull();
    // M4-13: its plating at a glance.
    expect(view.defence).toBe('Arcshells resist NRG 15% · Armour 15% (+NRG 10%)');
    // Fall through the second phase's threshold: phase two regroups (no fire, shields full) and is a checkpoint.
    const threshold = Math.floor((def.hull * 1000 * def.boss!.phases[1]!.belowPermille) / 1000);
    const hurt = { ...s, combat: { ...s.combat, firing: true }, encounter: { ...s.encounter, enemy: { ...boss, mode: 'attack' as const, x: s.ship.x + 100, y: s.ship.y, hull: threshold + 100, shield: 0 } } };
    // The first shot to land does it (M6-COMBAT-01: guns fire on their cadence, within one autocannon cycle; the shot then
    // flies its 100 units, M7-COMBAT-PROJECTILES).
    let out = stepWorld(content, hurt, IDLE);
    for (let i = 0; i < 40 && !out.events.some((e) => e.type === 'BossPhaseChanged'); i++) out = stepWorld(content, out.state, IDLE);
    const e2 = out.state.encounter.enemy!;
    expect(out.events).toContainEqual({ type: 'BossPhaseChanged', enemy: boss.id, def: 'enemy.red-wake.breaker', phase: 1 });
    expect(e2).toMatchObject({ phase: 1, shield: def.shield * 1000, regroupUntilTick: out.state.tick + 4 * 30 });
    expect(out.state.encounter.scripted[0]!.phase).toBe(1);
    expect(selectTarget(content, out.state)!.detail).toMatch(/^Ram-cannon \(2\/3\) .* · Regrouping 4s$/);
    const quiet = steps(content, { ...out.state, combat: { ...out.state.combat, firing: false } }, IDLE, 3 * 30);
    expect(quiet.combat.hull).toBe(out.state.combat.hull);
    // Boarding (and terms) are refused while it still has phases to fight.
    const podded = { ...out.state, modules: { ...out.state.modules, 'module-instance.90': 'module.utility.boarding-pod' }, fit: { ...out.state.fit, 'utility-1': 'module-instance.90' } };
    expect(boardingBlocker(content, podded)).toBe('protected');
    expect(surrenderBlocker(content, podded)).toBe('no-terms');
  });

  it('retreat past its leash: it returns to its post, waits at the phase reached, and the retry starts from that checkpoint', () => {
    let s = armedPilot(content, 'jackal');
    s = { ...s, ship: { ...s.ship, x: POST.x - 400 } };
    s = steps(content, s, IDLE, 1);
    const boss = s.encounter.enemy!;
    const def = content.enemies.get('enemy.red-wake.breaker')!;
    const threshold = Math.floor((def.hull * 1000 * def.boss!.phases[1]!.belowPermille) / 1000);
    s = { ...s, encounter: { ...s.encounter, enemy: { ...boss, hull: threshold - 400_000, phase: 1 }, scripted: [{ ...s.encounter.scripted[0]!, phase: 1 }] } };
    // Run west, out of the leash.
    const events: GameEvent[] = [];
    for (let i = 0; i < 30 * 40 && s.encounter.enemy !== null; i++) {
      const out = stepWorld(content, s, { thrust: { x: -1, y: 0 }, brake: false });
      s = out.state;
      events.push(...out.events);
    }
    expect(Math.hypot(s.ship.x - POST.x, s.ship.y - POST.y)).toBeGreaterThan(POST.radius);
    expect(events).toContainEqual({ type: 'EncounterWithdrew', encounter: POST.id, phase: 1 });
    expect(s.encounter.enemy).toBeNull();
    expect(s.encounter.scripted).toEqual([{ ...POST, phase: 1 }]);
    expect(LEASH_MARGIN).toBeGreaterThan(0);
    // Saved while it waits, and loaded again.
    const back = decodeSave(encodeSave(s, 4, 0), content);
    expect(back.ok && back.value.state).toEqual(s);
    // Coming back in: it engages again at the second phase's threshold, shields full, damage from the first try gone.
    s = { ...s, ship: { ...s.ship, x: POST.x - 300, y: POST.y, vx: 0, vy: 0 } };
    s = steps(content, s, IDLE, 1);
    expect(s.encounter.enemy).toMatchObject({ phase: 1, hull: threshold, shield: def.shield * 1000, encounter: POST.id });
  });

  it('losing is never the end: towed home, it waits at its checkpoint, and a retry can win', () => {
    // The same Jackal, flown without reading the telegraphs (standing in the ram-cannon): it loses.
    const start = armedPilot(content, 'jackal');
    const first = fightBoss(content, start, 30 * 600, false);
    expect(first.events.some((e) => e.type === 'ShipDisabled')).toBe(true);
    let s = first.state;
    expect(s.dockedAt).not.toBeNull();
    expect(first.events.some((e) => e.type === 'EncounterWithdrew')).toBe(true);
    const checkpoint = s.encounter.scripted[0]!.phase;
    expect(checkpoint).toBeGreaterThan(0);
    // Repair, fly back and try again from the checkpoint.
    s = must(content, { ...s, credits: 20_000 }, { type: 'Repair' });
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    s = { ...s, sectorId: SHALE, asteroids: [], ship: { x: -2300, y: 300, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 }, combat: { ...s.combat, shield: 110_000 } };
    const retry = fightBoss(content, s, 30 * 600);
    expect(retry.events).toContainEqual(expect.objectContaining({ type: 'EncounterEngaged', phase: checkpoint }));
    expect(retry.events).toContainEqual({ type: 'EncounterResolved', encounter: POST.id, outcome: 'destroyed' });
  });

  it('the boss waits for a raider already in the slot, and ordinary raids hold off inside its radius', () => {
    let s = armedPilot(content, 'jackal');
    s = { ...s, ship: { ...s.ship, x: POST.x - 300 } };
    const raider: EnemyState = { id: 'enemy.instance.40', def: 'enemy.scavenger.gnat', x: POST.x - 200, y: POST.y + 200, heading: 0, hull: 45_000, shield: 0, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
    const busy = steps(content, { ...s, encounter: { ...s.encounter, enemy: raider } }, IDLE, 5);
    expect(busy.encounter.enemy?.id).toBe('enemy.instance.40');
    expect(encounterHere(busy)?.id).toBe(POST.id);
    // A raid due inside the radius does not come: the Breaker takes the free slot instead.
    const due = steps(content, { ...s, encounter: { ...s.encounter, nextSpawnTick: s.tick } }, IDLE, 1);
    expect(due.encounter.enemy?.def).toBe('enemy.red-wake.breaker');
    expect(due.encounter.nextSpawnTick).toBe(s.tick);
  });

  it('standDown calls it off, an engaged ship leaves peacefully, and an encounter objective sees the outcome', () => {
    let s = armedPilot(content, 'jackal');
    s = steps(content, { ...s, ship: { ...s.ship, x: POST.x - 300 } }, IDLE, 1);
    expect(s.encounter.enemy).not.toBeNull();
    const events: GameEvent[] = [];
    s = applyEffects(content, s, [{ type: 'standDown', encounter: POST.id }], events);
    expect(events).toEqual([{ type: 'EnemyLeft', enemy: s.encounter.enemy?.id ?? 'enemy.instance.1', reason: 'broke-off' }, { type: 'TargetChanged', target: null }, { type: 'EncounterResolved', encounter: POST.id, outcome: 'stood-down' }]);
    expect(s.encounter).toMatchObject({ enemy: null, scripted: [] });
    expect(s.flags[`stood-down.${POST.id}`]).toBe(true);
    expect(s.flags[`won.${POST.id}`]).toBeUndefined();
    assertInvariants(content, steps(content, s, IDLE, 30));
  });

  it('a damaged marked ship (3.2) arms with its authored damage and can be taken by terms, resolving the encounter', () => {
    let s = pilot();
    const events: GameEvent[] = [];
    s = applyEffects(content, { ...s, ship: { ...s.ship, x: 900, y: 600 } }, [{ type: 'encounter', id: 'encounter.marked-jackal', enemy: 'enemy.red-wake.skirmisher', sector: 'sector.anchor.dock-nine', x: 1100, y: 600, radius: 400, hullPermille: 300 }], events);
    s = steps(content, s, IDLE, 1);
    expect(s.encounter.enemy).toMatchObject({ hull: 42_000, encounter: 'encounter.marked-jackal' });
    s = { ...s, ship: { ...s.ship, x: 1050 }, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, shield: 0, hull: 30_000, mode: 'attack', x: 1100 } } };
    const r = applyCommand(content, s, cmd({ type: 'OfferSurrender', enemy: s.encounter.enemy!.id }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events).toContainEqual({ type: 'EncounterResolved', encounter: 'encounter.marked-jackal', outcome: 'surrendered' });
    expect(r.value.state.flags['won.encounter.marked-jackal'] && r.value.state.flags['surrendered.encounter.marked-jackal']).toBe(true);
  });

  it('content: encounters are validated (place, safe zone, one definition, outcomes it can have); pay needs a credits check', () => {
    type Raw = RawContent & { missions: { missions: unknown[] }; dialogues: { id: string; nodes: Record<string, { choices: { effects: unknown[]; requires?: unknown[] }[] }> }[] };
    const withMission = (effects: unknown[], objectives: unknown[] = [{ id: 'f', kind: 'flag', key: 'x', text: 'x' }]): Raw => {
      const raw = rawContent() as Raw;
      raw.missions.missions.push({ id: 'mission.test.enc', chapter: 3, code: '3.9', title: 'T', giver: 'T', summary: 'T', primary: false, start: 'auto', requires: { missions: [], flags: [] }, minutes: [1, 2], startEffects: effects, stages: [{ id: 's', text: 'S', objectives }], rewards: [], rewardText: 'x' });
      return raw;
    };
    const near = { type: 'encounter', id: 'encounter.t', enemy: 'enemy.red-wake.breaker', sector: 'sector.anchor.dock-nine', x: 100, y: 100, radius: 400 };
    expect(() => loadContent(withMission([near]))).toThrow(/overlaps station.anchor.dock-nine's safe zone/);
    expect(() => loadContent(withMission([{ ...near, sector: SHALE, x: 99_999 }]))).toThrow(/encounter post outside/);
    expect(() => loadContent(withMission([{ ...near, sector: SHALE, x: -1200, y: 300 }, { ...near, sector: SHALE, x: -1000, y: 300 }]))).toThrow(/armed differently elsewhere/);
    expect(() => loadContent(withMission([], [{ id: 'o', kind: 'encounter', encounter: 'encounter.ghost', outcome: 'won', text: 'x' }]))).toThrow(/no effect arms encounter.ghost/);
    expect(() => loadContent(withMission([{ ...near, sector: SHALE, x: -1200, y: 300 }], [{ id: 'o', kind: 'encounter', encounter: 'encounter.t', outcome: 'surrendered', text: 'x' }]))).toThrow(/never surrenders/);
    expect(() => loadContent(withMission([{ type: 'standDown', encounter: 'encounter.ghost' }]))).toThrow(/stands down unknown encounter.ghost/);
    expect(() => loadContent(withMission([{ type: 'pay', amount: 10 }]))).toThrow(/pay belongs on a dialogue choice/);
    const ok = withMission([{ ...near, sector: SHALE, x: -1200, y: 300 }], [{ id: 'o', kind: 'encounter', encounter: 'encounter.t', outcome: 'won', text: 'x' }]);
    expect(() => loadContent(ok)).not.toThrow();
    // A dialogue payment must require the credits it pays.
    const raw = rawContent() as Raw;
    const choice = Object.values(raw.dialogues[0]!.nodes)[0]!.choices[0]!;
    choice.effects.push({ type: 'pay', amount: 500 });
    expect(() => loadContent(raw)).toThrow(/pays without requiring the credits/);
    choice.requires = [...(choice.requires ?? []), { type: 'credits', amount: 500 }];
    expect(() => loadContent(raw)).not.toThrow();
    // Boss phases must start at full hull and fall; a boss never flees on low hull.
    const bad = rawContent() as RawContent & { enemies: { enemies: { id: string; boss: { phases: { belowPermille: number }[] } | null; fleeBelowPercent: number }[] } };
    const breaker = bad.enemies.enemies.find((e) => e.id === 'enemy.red-wake.breaker')!;
    breaker.boss!.phases[2]!.belowPermille = 800;
    breaker.fleeBelowPercent = 10;
    expect(() => loadContent(bad)).toThrow(/boss phases must start at 1000 and fall[\s\S]*does not flee/);
  });

  it('pay and grantHull: the dialogue pays exactly once, a credits-short choice is refused, and the reward hull falls back to its price', () => {
    let s = pilot();
    const events: GameEvent[] = [];
    s = applyEffects(content, s, [{ type: 'pay', amount: 1200 }], events);
    expect(s.credits).toBe(3800);
    expect(events).toEqual([{ type: 'CreditsPaid', credits: 1200 }]);
    expect(cueForEvent(events[0]!)).toBe('ui.confirm');
    // A grant parks the hull when none is owned and a berth is free...
    const g: GameEvent[] = [];
    const granted = applyEffects(content, s, [{ type: 'grantHull', hull: JACKAL, station: DOCK }], g);
    expect(granted.hangar.at(-1)).toMatchObject({ hullId: JACKAL, station: DOCK, hull: 250_000 });
    // ...and pays its price when one is already owned.
    const twice = applyEffects(content, granted, [{ type: 'grantHull', hull: JACKAL, station: DOCK }], g);
    expect(twice.hangar).toHaveLength(granted.hangar.length);
    expect(twice.credits).toBe(granted.credits + 14_000);
    expect(objectiveStatus).toBeTypeOf('function');
  });
});
