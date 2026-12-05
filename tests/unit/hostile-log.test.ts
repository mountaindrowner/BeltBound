import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { HARDER_PAIR_BELOW, HOSTILE_LOG_MAX, noteFought, SIM_CAP_SECONDS, SIM_REFUSALS, simBlocker, simFields, simOpponents, simUnlocked, threatOf } from '../../src/domain/hostile-log.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';

/**
 * PIP's log of hostiles fought (M6-SIM-01, save schema 30): what counts as a fight, the order (least recent first),
 * the bound, and the three opponents the Workshop's battle sim draws from it (docs/design/ship-builder.md §10).
 */

const content = bundledContent();
const GNAT = 'enemy.scavenger.gnat';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const RUNNER = 'enemy.red-wake.runner';
const CORVETTE = 'enemy.helix.patrol-corvette';
const FRIGATE = 'enemy.helix.shield-frigate';
const SHARDLING = 'enemy.fauna.shardling';
const BREAKER = 'enemy.red-wake.breaker';
const MAW = 'enemy.creature.comet-maw';
const LIMB = 'enemy.creature.glassmother-limb';
const BEACON = 'enemy.meridian.beacon';
const MITE = 'enemy.fauna.pebble-mite';

const base = createNewGame(content);
const withLog = (hostileLog: readonly string[]): GameState => ({ ...base, hostileLog });
/** A state with one hostile of `def` in the sector as `enemy.instance.7`. */
const withHostile = (def: string): GameState => ({ ...base, encounter: { ...base.encounter, enemy: freshEnemy(content.enemies.get(def)!, 'enemy.instance.7', 100, 0, 0, null, null, null) } });

describe('noteFought: the hostiles traded fire with this tick go to the end of the log', () => {
  const s = withHostile(SKIRMISHER);
  const events: Record<string, GameEvent> = {
    shot: { type: 'ShotLanded', shooter: 'player', target: 'enemy.instance.7', gun: 0, tick: 1 },
    missed: { type: 'ShotMissed', shooter: 'enemy.instance.7', target: 'player', gun: 0, tick: 1, pass: 'left' },
    missile: { type: 'MissileLaunched', missile: 'missile.1', from: 'player', target: 'enemy.instance.7', gun: 1 },
    theirMissile: { type: 'MissileLaunched', missile: 'missile.2', from: 'enemy.instance.7', target: 'player' },
    ram: { type: 'RamHit', enemy: 'enemy.instance.7' },
    beam: { type: 'HostileHit', enemy: 'enemy.instance.7', shield: 10, hull: 0, deflected: 0, damageType: 'energy', guns: [10] },
  };
  for (const [name, e] of Object.entries(events)) {
    it(`counts ${name}`, () => {
      expect(noteFought(content, s, s, [e]).hostileLog).toEqual([SKIRMISHER]);
    });
  }

  it('does not count a hit from someone else (a turret, an ally, a missile’s own HostileHit), a hail, or another ship’s fight', () => {
    const quiet: GameEvent[] = [
      { type: 'HostileHit', enemy: 'enemy.instance.7', shield: 10, hull: 0, deflected: 0, damageType: 'kinetic' },
      { type: 'PatrolHailed', enemy: 'enemy.instance.7', def: SKIRMISHER, warning: true },
      { type: 'ShotLanded', shooter: 'enemy.instance.7', target: 'ally.convoy.1', gun: 0, tick: 1 },
    ];
    expect(noteFought(content, s, s, quiet)).toBe(s);
  });

  it('reads only the events from `from` on, and an unknown instance is ignored', () => {
    const e: GameEvent = { type: 'ShotLanded', shooter: 'player', target: 'enemy.instance.7', gun: 0, tick: 1 };
    expect(noteFought(content, s, s, [e], 1)).toBe(s);
    expect(noteFought(content, s, s, [{ ...e, target: 'enemy.instance.99' }])).toBe(s);
  });

  it('a hostile destroyed this tick is found in the state before it', () => {
    const after = { ...s, encounter: { ...s.encounter, enemy: null } };
    expect(noteFought(content, s, after, [{ type: 'ShotLanded', shooter: 'player', target: 'enemy.instance.7', gun: 0, tick: 1 }]).hostileLog).toEqual([SKIRMISHER]);
  });

  it('moves a hostile fought again to the end, keeps the same state when it is already newest, and stays bounded', () => {
    const e: GameEvent = { type: 'ShotLanded', shooter: 'player', target: 'enemy.instance.7', gun: 0, tick: 1 };
    const logged = { ...s, hostileLog: [SKIRMISHER, GNAT] };
    expect(noteFought(content, logged, logged, [e]).hostileLog).toEqual([GNAT, SKIRMISHER]);
    const newest = { ...s, hostileLog: [GNAT, SKIRMISHER] };
    expect(noteFought(content, newest, newest, [e])).toBe(newest);
    const full = { ...s, hostileLog: Array.from({ length: HOSTILE_LOG_MAX }, (_, i) => `x.${i}`) };
    const out = noteFought(content, full, full, [e]).hostileLog;
    expect(out).toHaveLength(HOSTILE_LOG_MAX);
    expect(out.at(-1)).toBe(SKIRMISHER);
    expect(out[0]).toBe('x.1');
  });
});

describe('which logged hostiles the sim fields, and how hard each is', () => {
  it('ships and creatures that fight on their own; not a boss’s limbs, Meridian constructs or pebble mites', () => {
    for (const id of [GNAT, SKIRMISHER, CORVETTE, SHARDLING, BREAKER, MAW]) expect(simFields(content, content.enemies.get(id)!), id).toBe(true);
    for (const id of [LIMB, BEACON, 'enemy.meridian.sentry', MITE]) expect(simFields(content, content.enemies.get(id)!), id).toBe(false);
  });

  it('threat is (hull + shield) × gun damage per second', () => {
    const gnat = content.enemies.get(GNAT)!;
    expect(threatOf(gnat)).toBe((gnat.hull + gnat.shield) * gnat.weapon.dps);
    expect(threatOf(content.enemies.get(FRIGATE)!)).toBeGreaterThan(threatOf(content.enemies.get(CORVETTE)!));
  });
});

describe('the three opponents (§10)', () => {
  it('nothing logged: nothing to fight, and the sim is locked', () => {
    expect(simOpponents(content, withLog([]))).toEqual({ basic: null, harder: null, hardest: null });
    expect(simUnlocked(withLog([]))).toBe(false);
  });

  it('Basic is the weakest ordinary hostile fought; Harder the strongest alone when it is at least 4× Basic', () => {
    const o = simOpponents(content, withLog([CORVETTE, GNAT, SKIRMISHER]));
    expect(threatOf(content.enemies.get(CORVETTE)!)).toBeGreaterThanOrEqual(threatOf(content.enemies.get(GNAT)!) * HARDER_PAIR_BELOW);
    expect(o.basic).toEqual({ tier: 'basic', enemies: [GNAT], boss: false, capSeconds: 180, key: `basic:${GNAT}` });
    expect(o.harder).toEqual({ tier: 'harder', enemies: [CORVETTE], boss: false, capSeconds: 180, key: `harder:${CORVETTE}` });
  });

  it('Harder is a pair when the strongest is under 4× Basic: the strongest and the next, or two of the only kind', () => {
    expect(threatOf(content.enemies.get(RUNNER)!)).toBeLessThan(threatOf(content.enemies.get(SKIRMISHER)!) * HARDER_PAIR_BELOW);
    expect(simOpponents(content, withLog([RUNNER, SKIRMISHER])).harder!.enemies).toEqual([RUNNER, SKIRMISHER]);
    expect(simOpponents(content, withLog([GNAT])).harder!.enemies).toEqual([GNAT, GNAT]);
  });

  it('Hardest is the most recent boss met at its real stats, else a wing of three of the strongest', () => {
    expect(simOpponents(content, withLog([GNAT, CORVETTE])).hardest).toEqual({ tier: 'hardest', enemies: [CORVETTE, CORVETTE, CORVETTE], boss: false, capSeconds: SIM_CAP_SECONDS.hardest, key: `hardest:${CORVETTE}+${CORVETTE}+${CORVETTE}` });
    const o = simOpponents(content, withLog([BREAKER, GNAT, MAW, CORVETTE]));
    expect(o.hardest).toEqual({ tier: 'hardest', enemies: [MAW], boss: true, capSeconds: 480, key: `hardest:${MAW}` });
    expect(simOpponents(content, withLog([MAW, BREAKER])).hardest!.enemies).toEqual([BREAKER]);
    // Bosses only: Basic and Harder wait for an ordinary fight.
    expect(simOpponents(content, withLog([BREAKER]))).toMatchObject({ basic: null, harder: null, hardest: { enemies: [BREAKER] } });
  });

  it('ignores ids no longer in content and kinds the sim cannot field; the same log gives the same line-ups', () => {
    const o = simOpponents(content, withLog(['enemy.gone', LIMB, MITE, GNAT]));
    expect(o.basic!.enemies).toEqual([GNAT]);
    expect(simOpponents(content, withLog([SKIRMISHER, GNAT]))).toEqual(simOpponents(content, withLog([SKIRMISHER, GNAT])));
  });
});

describe('where the sim opens', () => {
  const dock = (s: GameState): GameState => ({ ...s, dockedAt: 'station.anchor.dock-nine' });
  it('docked at a station that sells hulls, after the first fight', () => {
    expect(simBlocker(content, dock(withLog([GNAT])))).toBeNull();
    expect(simBlocker(content, withLog([GNAT]))).toBe(SIM_REFUSALS.undocked);
    expect(simBlocker(content, dock(withLog([])))).toBe(SIM_REFUSALS.locked);
    const customs = { ...withLog([GNAT]), sectorId: 'sector.kepler.narrow-crossing', dockedAt: 'station.kepler.crossing-customs' };
    expect(simBlocker(content, customs)).toBe(SIM_REFUSALS.noYard);
  });
});
