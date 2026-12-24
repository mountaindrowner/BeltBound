import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { LOCKED_ON_YOU, selectTarget } from '../../src/application/selectors.ts';
import { cueForEvent, extraCuesForEvent, KILL_BOOM_CUE } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { CYCLE } from '../../src/domain/combat.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { cleanDodge, DODGE, dodgeable, dodgeWindow, lockedOn, lockNote, noteCode, signedCrossing, stepDodge, volleyDodged } from '../../src/domain/dodge.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { HOSTILE_AT_REST, type GameEvent, type GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, must, openWorld, withoutEndgameRecord, withoutHostileFlight } from './helpers.ts';

/**
 * Dodge through the telegraph (M7-COMBAT-FEEL, src/domain/dodge.ts): a hostile locks for the last 0.4 s of its 0.7 s
 * charge; a ship that gets across that line by the time it fires (STRAFE in the window, or a hard push across it) makes
 * the whole volley miss. Deterministic, survives a save mid-charge, no new saved field.
 */
const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const NEEDLE = 'hull.vela.needle';
const KESTREL = 'hull.union.kestrel';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: false };
const EAST: FlightInput = { thrust: { x: 1, y: 0 }, brake: false };
const W = dodgeWindow(CYCLE)!;

/** A bare ship nose north at rest in the Shale Belt, shields and hull full, nothing spawning. */
function flying(hull = NEEDLE): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  // A while into the game: the lock note sits up to 32 ticks under the lock tick and must stay above 0.
  s = { ...s, tick: s.tick + 3000, hullId: hull, fit: {}, fitVersion: s.fitVersion + 1, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
}

/** A skirmisher on the attack 140 north of the ship, facing it, at the start of its charge. */
function underFire(s: GameState): GameState {
  const raider = freshEnemy(content.enemies.get(SKIRMISHER)!, 'enemy.instance.1', s.ship.x, s.ship.y - 140, Math.PI, null, null, null);
  return { ...s, encounter: { ...s.encounter, enemy: { ...raider, mode: 'attack', cycle: CYCLE.total - 1 }, nextEnemy: 2 } };
}

const lead = (s: GameState) => s.encounter.enemy!;

/** Step until the raider's cycle reaches `cycle` (inputs from `input`, which may also issue commands), keeping events. */
function until(s: GameState, cycle: number, events: GameEvent[], input: (s: GameState) => { state: GameState; input: FlightInput } = (x) => ({ state: x, input: HOLD })): GameState {
  for (let i = 0; i < 400; i++) {
    if (s.encounter.enemy !== null && lead(s).cycle === cycle) return s;
    const pre = input(s);
    const out = stepWorld(content, pre.state, pre.input);
    events.push(...out.events);
    s = out.state;
  }
  throw new Error(`cycle ${cycle} never came`);
}

/** The raider's shots over one whole volley (its firing phase), with their events. */
function volley(s: GameState, events: GameEvent[]): GameState {
  return until(s, CYCLE.fire + CYCLE.charge, events);
}

const fromRaider = (events: GameEvent[]) => ({
  missed: events.filter((e) => e.type === 'ShotMissed' && e.target === 'player').length,
  landed: events.filter((e) => e.type === 'ShotLanded' && e.target === 'player').length,
  hit: events.filter((e) => e.type === 'ShipHit').length,
});

describe('the rule, pure', () => {
  it('the window is the last 12 ticks (0.4 s) of the 0.7 s charge; too short a charge has none', () => {
    expect(W).toEqual({ lock: 9, fire: 21 });
    expect(dodgeWindow({ charge: 12 })).toBeNull();
    expect(dodgeWindow({ charge: 13 })).toEqual({ lock: 1, fire: 13 });
  });

  it('measures the ship across the line, signed, and reads NaN and a zero line as still', () => {
    expect(signedCrossing({ x: 0, y: -100 }, { x: 0, y: 0, vx: 50, vy: 0 })).toBeCloseTo(50, 9);
    expect(signedCrossing({ x: 0, y: -100 }, { x: 0, y: 0, vx: -50, vy: 0 })).toBeCloseTo(-50, 9);
    // Along the line is not across it.
    expect(signedCrossing({ x: 0, y: -100 }, { x: 0, y: 0, vx: 0, vy: 90 })).toBeCloseTo(0, 9);
    expect(signedCrossing({ x: 0, y: -100 }, { x: 0, y: 0, vx: Number.NaN, vy: Number.POSITIVE_INFINITY })).toBe(0);
    expect(signedCrossing({ x: 0, y: 0 }, { x: 0, y: 0, vx: 50, vy: 0 })).toBe(0);
  });

  it('a clean dodge: across fast enough, faster that way than at the lock, and made in the window', () => {
    const L = 100;
    const F = 112;
    // Still at the lock, then a STRAFE in the window: yes, either way.
    expect(cleanDodge(0, 110, L, F, 104, 0)).toBe(true);
    expect(cleanDodge(0, -110, L, F, L, 0)).toBe(true);
    // A hard push as it fires (a boost): yes.
    expect(cleanDodge(0, DODGE.crossAtLeast, L, F, null, 1)).toBe(true);
    expect(cleanDodge(0, DODGE.crossAtLeast, L, F, null, DODGE.throttleAtLeast - 0.01)).toBe(false);
    // Reversing a slide: yes. Holding the slide it saw at the lock (an orbit; it leads you): no.
    expect(cleanDodge(-60, 60, L, F, 105, 0)).toBe(true);
    expect(cleanDodge(60, 60, L, F, 105, 1)).toBe(false);
    // Speeding up the same way by less than the change it needs: no; by enough: yes.
    expect(cleanDodge(40, 40 + DODGE.changeAtLeast - 1, L, F, null, 1)).toBe(false);
    expect(cleanDodge(40, 40 + DODGE.changeAtLeast, L, F, null, 1)).toBe(true);
    // Too slow across: no.
    expect(cleanDodge(0, DODGE.crossAtLeast - 0.1, L, F, 105, 1)).toBe(false);
    // Drifting across with no STRAFE and no push: no.
    expect(cleanDodge(0, 80, L, F, null, 0.5)).toBe(false);
    // A STRAFE before the lock, or in the last 0.1 s (it has not carried the hull clear): no.
    expect(cleanDodge(0, 80, L, F, L - 1, 0)).toBe(false);
    expect(cleanDodge(0, 80, L, F, F - DODGE.strafeLeadTicks + 1, 0)).toBe(false);
    expect(cleanDodge(0, 80, L, F, F - DODGE.strafeLeadTicks, 0)).toBe(true);
    // Bad numbers are refused.
    expect(cleanDodge(0, Number.NaN, L, F, 105, 1)).toBe(false);
    expect(cleanDodge(Number.NaN, 80, L, F, 105, 1)).toBe(false);
    expect(cleanDodge(0, 80, L, F, Number.NaN, Number.NaN)).toBe(false);
  });

  it('the lock note: speed across in 5 u/s steps from -80 to +80 below the lock tick; 0 is never', () => {
    expect(noteCode(0)).toBe(16);
    expect(noteCode(-80)).toBe(0);
    expect(noteCode(500)).toBe(32);
    expect(noteCode(Number.NaN)).toBe(16);
    expect(lockNote({ lockTick: 0 }, 0)).toBeNull();
    expect(lockNote({ lockTick: 50 - noteCode(0) }, 50)).toBe(0);
    expect(lockNote({ lockTick: 50 - noteCode(-22) }, 50)).toBe(-20);
    expect(lockNote({ lockTick: 50 - noteCode(23) }, 50)).toBe(25);
    expect(lockNote({ lockTick: 50 - 33 }, 50)).toBeNull();
    expect(lockNote({ lockTick: 51 }, 50)).toBeNull();
    // A "none" lockTick 0 never reads as a dodged volley on an early tick.
    expect(volleyDodged({ boss: null }, { cycle: 22, lockTick: 0 }, CYCLE, 1)).toBe(false);
  });

  it('bosses are not dodged this way (their telegraphs have their own answer)', () => {
    const boss = [...content.enemies.values()].find((d) => d.boss !== null)!;
    expect(dodgeable(boss)).toBe(false);
    expect(dodgeable(content.enemies.get(SKIRMISHER)!)).toBe(true);
    const s = underFire(flying());
    const e = { ...lead(s), cycle: W.lock };
    expect(stepDodge(content, s, boss, e, CYCLE, true, [])).toBe(e);
    expect(lockedOn(boss, e, CYCLE)).toBe(false);
    expect(lockedOn(content.enemies.get(SKIRMISHER)!, e, CYCLE)).toBe(true);
    expect(lockedOn(content.enemies.get(SKIRMISHER)!, { ...e, cycle: W.lock - 1 }, CYCLE)).toBe(false);
    expect(lockedOn(content.enemies.get(SKIRMISHER)!, { ...e, cycle: W.fire }, CYCLE)).toBe(false);
  });
});

describe('in the fight', () => {
  it('without a dodge the volley lands as before (the control)', () => {
    let s = underFire(flying());
    const events: GameEvent[] = [];
    s = until(s, W.fire - 1, events);
    volley(s, events);
    expect(events.some((e) => e.type === 'VolleyDodged')).toBe(false);
    expect(fromRaider(events).landed).toBeGreaterThan(0);
  });

  it('STRAFE after the lock: the whole volley misses, every shot of it, then the next charge starts fresh', () => {
    let s = underFire(flying());
    const events: GameEvent[] = [];
    s = until(s, W.lock + 2, events);
    expect(lockNote(lead(s), s.tick - 2)).toBe(0);
    s = must(content, s, { type: 'Strafe', side: 'right' });
    s = until(s, W.fire, events);
    const dodged = events.filter((e) => e.type === 'VolleyDodged');
    expect(dodged).toEqual([{ type: 'VolleyDodged', enemy: 'enemy.instance.1', side: expect.stringMatching(/^(left|right)$/) as unknown as 'left' }]);
    const before = { hull: s.combat.hull, shield: s.combat.shield };
    const shots: GameEvent[] = [];
    s = volley(s, shots);
    const r = fromRaider(shots);
    expect(r.missed).toBeGreaterThan(4);
    expect(r.landed).toBe(0);
    expect(r.hit).toBe(0);
    expect({ hull: s.combat.hull, shield: s.combat.shield }).toEqual(before);
    assertInvariants(content, s);
    // The next charge: held steady, its volley lands again.
    const next: GameEvent[] = [];
    s = until(s, W.fire - 1, next);
    volley(s, next);
    expect(next.some((e) => e.type === 'VolleyDodged')).toBe(false);
  });

  it('STRAFE before the lock does not count: it was already sliding, so it leads you', () => {
    let s = underFire(flying());
    const events: GameEvent[] = [];
    s = until(s, W.lock - 3, events);
    s = must(content, s, { type: 'Strafe', side: 'right' });
    s = until(s, W.fire, events);
    expect(Math.abs(lockNote(lead(s), s.tick - (W.fire - W.lock))!)).toBeGreaterThan(60);
    expect(events.some((e) => e.type === 'VolleyDodged')).toBe(false);
  });

  it('a Kestrel with no side thrusters: full stick across from the glow dodges; a push started after the lock is too late', () => {
    const run = (startAt: number): GameEvent[] => {
      let s = underFire(flying(KESTREL));
      const events: GameEvent[] = [];
      s = until(s, 0, events);
      until(s, W.fire, events, (x) => ({ state: x, input: lead(x).cycle >= startAt ? EAST : HOLD }));
      return events;
    };
    expect(run(0).some((e) => e.type === 'VolleyDodged')).toBe(true);
    // A push from just before the lock still dodges. (M7-AI-FLIGHT: two ticks before it, not one. The raider now flies
    // its attack run nose on instead of sliding sideways, so the line no longer swings across the Kestrel for it.)
    expect(run(W.lock - 2).some((e) => e.type === 'VolleyDodged')).toBe(true);
    expect(run(W.lock + 3).some((e) => e.type === 'VolleyDodged')).toBe(false);
  });

  it('a save mid-charge judges the same, and the same inputs give the same fight', () => {
    const play = (save: boolean): { state: GameState; events: GameEvent[] } => {
      let s = underFire(flying());
      const events: GameEvent[] = [];
      s = until(s, W.lock + 1, events);
      if (save) {
        const back = decodeSave(encodeSave(s, 1, 0, content), content);
        if (!back.ok) throw new Error(back.detail);
        s = back.value.state;
      }
      s = must(content, s, { type: 'Strafe', side: 'left' });
      s = until(s, W.fire + 30, events);
      return { state: s, events };
    };
    const a = play(false);
    const b = play(true);
    expect(a.events.some((e) => e.type === 'VolleyDodged')).toBe(true);
    expect(b.events.filter((e) => e.type !== 'Strafed')).toEqual(a.events.filter((e) => e.type !== 'Strafed'));
    expect(b.state.combat).toEqual(a.state.combat);
    expect(lead(b.state).lockTick).toBe(lead(a.state).lockTick);
  });

  it('lockTick is required from schema 32: a v31 save without it migrates to 0, and a bad one is refused', () => {
    const s = until(underFire(flying()), W.lock + 1, []);
    expect(lead(s).lockTick).toBeGreaterThan(0);
    // Rewrite the payload as a save from before M7-COMBAT-FEEL (no lockTick on any hostile), or with a bad value.
    // With `version`, sealed as a save of that schema (31: written before the bump to 32).
    const resealed = (lockTick: unknown, version?: number): string => {
      const envelope = JSON.parse(encodeSave(s, 1, 0, content)) as { payload: string; checksum: string; schemaVersion: number };
      const payload = JSON.parse(envelope.payload) as { schemaVersion: number; encounter: { enemy: Record<string, unknown> } };
      if (lockTick === undefined) delete payload.encounter.enemy['lockTick'];
      else payload.encounter.enemy['lockTick'] = lockTick;
      if (version !== undefined) payload.schemaVersion = version;
      // Sealed as an older schema: the volley (schema 33) was not written yet.
      if (version !== undefined && version < 33) delete (payload as unknown as { systems: Record<string, unknown> }).systems['volley'];
      if (version !== undefined && version < 35) delete (payload as unknown as { systems: Record<string, unknown> }).systems['cradle'];
      // Sealed as an older schema: the hostiles' flight state (schema 36) was not written yet.
      if (version !== undefined && version < 36) withoutHostileFlight(payload as unknown as Record<string, unknown>);
      // Shots in flight (schema 37) were not written yet either.
      if (version !== undefined && version < 37) {
        delete (payload as unknown as { systems: Record<string, unknown> }).systems['shots'];
        delete (payload as unknown as { systems: Record<string, unknown> }).systems['nextShot'];
      }
      // The allied wing (schema 38) was not written yet either.
      if (version !== undefined && version < 38) delete (payload as unknown as Record<string, unknown>)['alliedWing'];
      // The endgame record (schema 39) was not written yet either.
      if (version !== undefined && version < 39) withoutEndgameRecord(payload as unknown as Record<string, unknown>);
      const text = JSON.stringify(payload);
      return JSON.stringify({ ...envelope, schemaVersion: version ?? envelope.schemaVersion, payload: text, checksum: checksum(text) });
    };
    expect(decodeSave(resealed(undefined), content)).toMatchObject({ ok: false, code: 'corrupt' });
    const kept = decodeSave(resealed(lead(s).lockTick, 31), content);
    expect(kept.ok && lead(kept.value.state).lockTick).toBe(lead(s).lockTick);
    const old = decodeSave(resealed(undefined, 31), content);
    if (!old.ok) throw new Error(old.detail);
    expect(lead(old.value.state).lockTick).toBe(0);
    // Everything else as written; the hostile's flight state (schema 36) starts at rest.
    expect({ ...lead(old.value.state), lockTick: lead(s).lockTick }).toEqual({ ...lead(s), ...HOSTILE_AT_REST });
    // With no note, that charge's volley is not dodged: it plays as it did before the dodge existed.
    const t = must(content, old.value.state, { type: 'Strafe', side: 'left' });
    const events: GameEvent[] = [];
    until(t, W.fire + 2, events);
    expect(events.some((e) => e.type === 'VolleyDodged')).toBe(false);
    expect(decodeSave(resealed(s.tick + 1), content)).toMatchObject({ ok: false, code: 'invalid' });
    for (const bad of [-1, 1.5, 'x', null]) expect(decodeSave(resealed(bad), content).ok).toBe(false);
  });

  it('a refused STRAFE changes nothing and gives no dodge', () => {
    let s = underFire(flying(KESTREL));
    const events: GameEvent[] = [];
    s = until(s, W.lock + 2, events);
    const r = applyCommand(content, s, cmd({ type: 'Strafe', side: 'right' }));
    expect(r).toMatchObject({ ok: false, code: 'strafe-unavailable' });
    until(s, W.fire, events);
    expect(events.some((e) => e.type === 'VolleyDodged')).toBe(false);
  });
});

describe('how it reads', () => {
  it("the target card says it has locked for the window's 0.4 s, and charging before it", () => {
    const s = underFire(flying());
    const at = (cycle: number): string => JSON.stringify(selectTarget(content, { ...s, target: 'enemy.instance.1', encounter: { ...s.encounter, enemy: { ...lead(s), cycle } } }));
    expect(at(W.lock - 1)).toContain('Charging guns');
    expect(at(W.lock)).toContain(LOCKED_ON_YOU);
    expect(at(W.fire - 1)).toContain(LOCKED_ON_YOU);
    expect(at(W.fire)).not.toContain(LOCKED_ON_YOU);
  });
});

describe('how it sounds', () => {
  it('a clean dodge has its own whoosh; a kill adds the heavy boom under the explosion', () => {
    expect(cueForEvent({ type: 'VolleyDodged', enemy: 'enemy.instance.1', side: 'left' })).toBe('combat.dodge');
    expect(cueForEvent({ type: 'EnemyDestroyed', enemy: 'enemy.instance.1', bounty: 10 })).toBe('combat.explosion');
    expect(extraCuesForEvent({ type: 'EnemyDestroyed', enemy: 'enemy.instance.1', bounty: 10 })).toEqual([KILL_BOOM_CUE]);
    expect(extraCuesForEvent({ type: 'VolleyDodged', enemy: 'enemy.instance.1', side: 'left' })).toEqual([]);
  });
});
