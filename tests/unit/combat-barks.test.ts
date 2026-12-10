import { describe, expect, it } from 'vitest';
import { BARK_GAP_TICKS, BARK_PRIORITY, barkQuiet, fillBark, FIRST_FIGHT_LESSON, HULL_LOW_PERMILLE, NO_ARC_TICKS, NO_BARKS, PIP_BARKS, stepBarks, type BarkContext, type BarkMemory, type BarkMoment } from '../../src/application/combat-barks.ts';
import { fireView, NO_ENGAGEMENT, stepEngagement } from '../../src/application/combat-clarity.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { enemyRhythm } from '../../src/domain/encounters.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { must, onNoseGun, openWorld } from '../integration/helpers.ts';

/**
 * M6-COMBAT-03c PIP's combat barks: which moment speaks, the global gap, once per engagement (kills excepted), rotating
 * variants, quiet while docked, in a conversation or behind a screen, the readings in the lines, and the lines' budget.
 */

const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const ENEMY = 'enemy.instance.50';

/** The starter ship past onboarding in open Shale space, full hull and shields. */
function pilot(): GameState {
  // The nose gun (its arc limited, so out of arc can show), not the main gun (M7-MAIN-GUNS).
  let s = must(content, openWorld(onNoseGun(createNewGame(content))), { type: 'SkipTutorial' });
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  const stats = shipStats(content, s);
  return { ...s, asteroids: [], target: null, encounter: { ...s.encounter, nextSpawnTick: null }, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, firing: false } };
}

/** A skirmisher `dx`,`dy` from the ship in its attack, at the start of its charge (engaging you). */
function raider(s: GameState, dx = 0, dy = -150, stage: 'charging' | 'repositioning' = 'charging'): EnemyState {
  const d = content.enemies.get(SKIRMISHER)!;
  const base: EnemyState = { id: ENEMY, def: SKIRMISHER, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
  const r = enemyRhythm(d, base);
  return { ...base, cycle: stage === 'charging' ? 0 : r.charge + r.fire };
}

const inFight = (s: GameState, enemy = raider(s)): GameState => ({ ...s, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 60 } });
const later = (s: GameState, ticks: number): GameState => ({ ...s, tick: s.tick + ticks });
const START: BarkContext = { started: true, engaged: true, quiet: false };
const ON: BarkContext = { started: false, engaged: true, quiet: false };
const OFF: BarkContext = { started: false, engaged: false, quiet: false };
const killed: GameEvent = { type: 'EnemyDestroyed', enemy: ENEMY, bounty: 0 };
const texts = (moment: BarkMoment): string[] => PIP_BARKS[moment].map((l) => l.text);
/** The fight's opening bark, then the memory with the gap run out. */
function opened(s: GameState): { memory: BarkMemory; state: GameState } {
  const first = stepBarks(NO_BARKS, content, s, [], START);
  expect(first.bark?.moment).toBe('fight-start');
  return { memory: first.memory, state: later(s, BARK_GAP_TICKS) };
}

describe('PIP combat barks: the moments', () => {
  it('a fight starting: one of the fight-start lines, by PIP, and never the banner words', () => {
    const s = inFight(pilot());
    const out = stepBarks(NO_BARKS, content, s, [], START);
    expect(out.bark).not.toBeNull();
    expect(out.bark!.speaker).toBe('PIP');
    expect(texts('fight-start')).toContain(out.bark!.text);
    expect(out.bark!.text.toUpperCase()).not.toContain('UNDER ATTACK');
    expect(out.memory.said).toEqual(['fight-start']);
    // Nothing happening and no fight: nothing said.
    expect(stepBarks(NO_BARKS, content, pilot(), [], OFF).bark).toBeNull();
  });

  it('hull at or under 30%: the hull-low line with the reading, rounded down', () => {
    const { memory, state } = opened(inFight(pilot()));
    const hullMax = shipStats(content, state).hullMax * 1000;
    const high = { ...state, combat: { ...state.combat, hull: Math.floor((hullMax * (HULL_LOW_PERMILLE + 10)) / 1000) } };
    expect(stepBarks(memory, content, high, [], ON).bark).toBeNull();
    const low = { ...state, combat: { ...state.combat, hull: Math.floor((hullMax * 279) / 1000) } };
    const out = stepBarks(memory, content, low, [], ON);
    expect(out.bark?.moment).toBe('hull-low');
    expect(out.bark!.text).toContain('Hull 27%');
    expect(out.bark!.text).not.toContain('{');
  });

  it('shields at zero, a system knocked out (with its countdown), guns that cannot bear for 4 s', () => {
    const { memory, state } = opened(inFight(pilot()));
    const noShields = stepBarks(memory, content, { ...state, combat: { ...state.combat, shield: 0 } }, [], ON);
    expect(noShields.bark?.moment).toBe('shields-down');

    const jammed = { ...state, systems: { ...state.systems, subsystems: { ...state.systems.subsystems, weapons: state.tick + 5 * 30 } } };
    const out = stepBarks(memory, content, jammed, [], ON);
    expect(out.bark?.moment).toBe('system-out');
    expect(out.bark!.text).not.toMatch(/OFFLINE|GUNS|Heavy hull damage/);
    expect(fillBark("Back in {left}… I'm counting.", { hull: 50, left: 5 })).toBe("Back in 5 seconds… I'm counting.");
    expect(fillBark('Back in {left}.', { hull: 50, left: 1 })).toBe('Back in 1 second.');

    // The raider behind the fixed nose gun, firing on it: no arc. Said only after NO_ARC_TICKS of it.
    const behind = { ...inFight(state, raider(state, 0, 120, 'repositioning')), target: ENEMY, combat: { ...state.combat, firing: true } };
    expect(fireView(content, behind)?.mode).toBe('no-arc');
    const a = stepBarks(memory, content, behind, [], ON);
    expect(a.bark).toBeNull();
    expect(a.memory.noArcSince).toBe(behind.tick);
    expect(stepBarks(a.memory, content, later(behind, NO_ARC_TICKS - 1), [], ON).bark).toBeNull();
    const b = stepBarks(a.memory, content, later(behind, NO_ARC_TICKS), [], ON);
    expect(b.bark?.moment).toBe('no-arc');
    // Turning onto it resets the wait.
    const ahead = { ...behind, encounter: { ...behind.encounter, enemy: raider(state, 0, -120, 'repositioning') } };
    expect(stepBarks(a.memory, content, later(ahead, 5), [], ON).memory.noArcSince).toBeNull();
  });

  it('a kill during a fight that goes on; the last kill (no hostile left) is the fight being over instead', () => {
    const { memory, state } = opened(inFight(pilot()));
    expect(stepBarks(memory, content, state, [killed], ON).bark?.moment).toBe('kill');
    const empty = { ...state, encounter: { ...state.encounter, enemy: null, wing: [] } };
    const over = stepBarks(memory, content, empty, [killed], OFF);
    expect(over.bark?.moment).toBe('fight-over');
    expect(texts('fight-over')).toContain(over.bark!.text);
    expect(over.memory.inFight).toBe(false);
  });

  it('the fight ending by docking, or by a lull with the hostile still there: nothing said', () => {
    const { memory, state } = opened(inFight(pilot()));
    const docked = { ...state, dockedAt: 'station.anchor.dock-nine', encounter: { ...state.encounter, enemy: null, wing: [] } };
    expect(stepBarks(memory, content, docked, [], OFF).bark).toBeNull();
    expect(stepBarks(memory, content, state, [], OFF).bark).toBeNull();
  });

  it('safety first when moments meet: hull low over the fight starting', () => {
    const s = inFight(pilot());
    const low = { ...s, combat: { ...s.combat, hull: 1000 } };
    expect(stepBarks(NO_BARKS, content, low, [], START).bark?.moment).toBe('hull-low');
    expect(BARK_PRIORITY[0]).toBe('hull-low');
    expect(new Set(BARK_PRIORITY)).toEqual(new Set(Object.keys(PIP_BARKS)));
  });
});

describe('PIP combat barks: sparse by rule', () => {
  it('a global gap of 8 s between barks; a state met inside it is said once the gap runs out', () => {
    const s = inFight(pilot());
    const first = stepBarks(NO_BARKS, content, s, [], START);
    const noShields = (t: GameState): GameState => ({ ...t, combat: { ...t.combat, shield: 0 } });
    const inside = stepBarks(first.memory, content, noShields(later(s, BARK_GAP_TICKS - 1)), [killed], ON);
    expect(inside.bark).toBeNull();
    const after = stepBarks(inside.memory, content, noShields(later(s, BARK_GAP_TICKS)), [], ON);
    expect(after.bark?.moment).toBe('shields-down');
  });

  it('an event met inside the gap is dropped, not queued', () => {
    const s = inFight(pilot());
    const first = stepBarks(NO_BARKS, content, s, [], START);
    const dropped = stepBarks(first.memory, content, later(s, 30), [killed], ON);
    expect(dropped.bark).toBeNull();
    expect(stepBarks(dropped.memory, content, later(s, BARK_GAP_TICKS), [], ON).bark).toBeNull();
  });

  it('any other PIP line in flight (a random encounter, the beacon edge) restarts the gap', () => {
    const { memory, state } = opened(inFight(pilot()));
    const pip: GameEvent = { type: 'RandomEncounter', encounter: 'random.raiders', kind: 'raiders' } as GameEvent;
    const out = stepBarks(memory, content, state, [pip, killed], ON);
    expect(out.bark).toBeNull();
    expect(out.memory.lastTick).toBe(state.tick);
  });

  it('once per engagement (kills excepted); a new engagement may say them again', () => {
    const { memory, state } = opened(inFight(pilot()));
    const noShields = { ...state, combat: { ...state.combat, shield: 0 } };
    const one = stepBarks(memory, content, noShields, [], ON);
    expect(one.bark?.moment).toBe('shields-down');
    expect(stepBarks(one.memory, content, later(noShields, BARK_GAP_TICKS), [], ON).bark).toBeNull();
    // Kills repeat (behind the gap).
    const k1 = stepBarks(one.memory, content, later(state, BARK_GAP_TICKS), [killed], ON);
    const k2 = stepBarks(k1.memory, content, later(state, 2 * BARK_GAP_TICKS), [killed], ON);
    expect([k1.bark?.moment, k2.bark?.moment]).toEqual(['kill', 'kill']);
    // A new fight: the fight-start and shields-down lines again.
    const again = stepBarks(k2.memory, content, later(noShields, 3 * BARK_GAP_TICKS), [], START);
    expect(again.bark?.moment).toBe('fight-start');
    expect(stepBarks(again.memory, content, later(noShields, 4 * BARK_GAP_TICKS), [], ON).bark?.moment).toBe('shields-down');
  });

  it('variants rotate: three kills say three different lines, then the first again; deterministic from the state', () => {
    let { memory, state } = opened(inFight(pilot()));
    const said: string[] = [];
    for (let i = 0; i < 4; i++) {
      const out = stepBarks(memory, content, state, [killed], ON);
      said.push(out.bark!.text);
      memory = out.memory;
      state = later(state, BARK_GAP_TICKS);
    }
    expect(new Set(said.slice(0, 3)).size).toBe(3);
    expect(said[3]).toBe(said[0]);
    // Same inputs, same bark.
    const s = inFight(pilot());
    expect(stepBarks(NO_BARKS, content, s, [], START)).toEqual(stepBarks(NO_BARKS, content, s, [], START));
  });

  it('quiet while docked, in a conversation, behind a screen, during PIP coaching or a boss telegraph; events then are dropped', () => {
    const s = inFight(pilot());
    const none = { screenOpen: false, coaching: false, telegraph: false };
    expect(barkQuiet(s, none)).toBe(false);
    expect(barkQuiet({ ...s, dockedAt: 'station.anchor.dock-nine' }, none)).toBe(true);
    expect(barkQuiet({ ...s, dialogue: { id: 'dialogue.brrk.first-contact', node: 'hail' } } as GameState, none)).toBe(true);
    expect(barkQuiet(s, { ...none, screenOpen: true })).toBe(true);
    expect(barkQuiet(s, { ...none, coaching: true })).toBe(true);
    expect(barkQuiet(s, { ...none, telegraph: true })).toBe(true);
    const hushed = stepBarks(NO_BARKS, content, s, [], { ...START, quiet: true });
    expect(hushed.bark).toBeNull();
    // The fight-start moment passed while quiet: not said later.
    expect(stepBarks(hushed.memory, content, later(s, 1), [], ON).bark).toBeNull();
    expect(hushed.memory.inFight).toBe(true);
  });

  it('a tick running backwards (a load, a new game) starts the memory over', () => {
    const s = later(inFight(pilot()), 1000);
    const first = stepBarks(NO_BARKS, content, s, [], START);
    const loaded = stepBarks(first.memory, content, later(s, -500), [], START);
    expect(loaded.bark?.moment).toBe('fight-start');
  });

  it('follows the combat-start alert: the alert frame barks, the rest of the opening does not', () => {
    const s = inFight(pilot());
    const fight = stepEngagement(NO_ENGAGEMENT, content, s);
    expect(fight.alert).not.toBeNull();
    const out = stepBarks(NO_BARKS, content, s, [], { started: fight.alert !== null, engaged: fight.memory.active, quiet: false });
    expect(out.bark?.moment).toBe('fight-start');
    const next = stepEngagement(fight.memory, content, later(s, 1));
    expect(stepBarks(out.memory, content, later(s, 1), [], { started: next.alert !== null, engaged: next.memory.active, quiet: false }).bark).toBeNull();
  });
});

describe('PIP combat barks: the lines', () => {
  const all = Object.values(PIP_BARKS).flat();
  it('two to four variants per moment, ids unique and namespaced', () => {
    for (const lines of Object.values(PIP_BARKS)) expect(lines.length >= 2 && lines.length <= 4).toBe(true);
    expect(new Set(all.map((l) => l.id)).size).toBe(all.length);
    for (const l of all) expect(l.id).toMatch(/^bark\.[a-z-]+\.\d$/);
  });

  it('six words or fewer, one sentence, no em dashes, no markup, only known readings', () => {
    for (const { text } of all) {
      const filled = fillBark(text, { hull: 27, left: 6 }).replace('6 seconds', '6s');
      expect(filled.split(/\s+/).length, text).toBeLessThanOrEqual(6);
      expect(text, text).not.toMatch(/[—–]|\[\[|\]\]/);
      // One sentence: no full stop, question or exclamation mark before more words.
      expect(text, text).not.toMatch(/[.!?]\s+\S/);
      expect(text.replace(/\{hull\}|\{left\}/g, ''), text).not.toMatch(/[{}]/);
    }
  });
});

describe('PIP combat barks: the first arcshell hit (M7-WORDS-02)', () => {
  const shellHit: GameEvent = { type: 'ShipHit', shield: 4000, hull: 0 };
  const hullHit: GameEvent = { type: 'ShipHit', shield: 0, hull: 4000 };

  it('said once a session, after the gap, while the arcshell holds; never for a hit that only reached the hull', () => {
    const s = inFight(pilot());
    const first = stepBarks(NO_BARKS, content, s, [], START);
    expect(first.memory.arcshellHit).toBe('unseen');
    // A hull-only hit does not count.
    expect(stepBarks(first.memory, content, later(s, 1), [hullHit], ON).memory.arcshellHit).toBe('unseen');
    // A hit inside the gap: kept, and said once the gap runs out.
    const early = stepBarks(first.memory, content, later(s, 1), [shellHit], ON);
    expect(early.bark).toBeNull();
    expect(early.memory.arcshellHit).toBe('pending');
    const out = stepBarks(early.memory, content, later(s, BARK_GAP_TICKS), [], ON);
    expect(out.bark?.moment).toBe('arcshell-hit');
    expect(texts('arcshell-hit')).toContain(out.bark!.text);
    expect(out.memory.arcshellHit).toBe('said');
    // Never again this session, not even in a new fight.
    const again = stepBarks(out.memory, content, later(s, 3 * BARK_GAP_TICKS), [shellHit], START);
    expect(again.bark?.moment).toBe('fight-start');
    expect(stepBarks(again.memory, content, later(s, 4 * BARK_GAP_TICKS), [shellHit], ON).bark).toBeNull();
    // A load (the tick running backwards) starts the session over.
    expect(stepBarks(out.memory, content, s, [shellHit], ON).bark?.moment).toBe('arcshell-hit');
  });

  it('a session that starts on a save past the raider lesson has heard it already: a load does not bring it back (M7-WORDS-03)', () => {
    expect(content.lessons.some((l) => l.id === FIRST_FIGHT_LESSON), FIRST_FIGHT_LESSON).toBe(true);
    const base = inFight(pilot());
    const learned: GameState = { ...base, tutorial: { ...base.tutorial, lessons: [...base.tutorial.lessons, FIRST_FIGHT_LESSON] } };
    const first = stepBarks(NO_BARKS, content, learned, [], START);
    expect(first.memory.arcshellHit).toBe('said');
    expect(stepBarks(first.memory, content, later(learned, BARK_GAP_TICKS), [shellHit], ON).bark).toBeNull();
    // Loaded again (the tick running backwards): still said.
    const loaded = stepBarks(first.memory, content, later(learned, 2 * BARK_GAP_TICKS), [], ON).memory;
    expect(stepBarks(loaded, content, learned, [shellHit], ON).memory.arcshellHit).toBe('said');
    // Learned during this session (a new pilot's first fight): the first hit is still said once.
    const fresh = stepBarks(NO_BARKS, content, base, [], START).memory;
    const mid = stepBarks(fresh, content, later(learned, 1), [shellHit], ON);
    expect(mid.memory.arcshellHit).toBe('pending');
    expect(stepBarks(mid.memory, content, later(learned, BARK_GAP_TICKS), [], ON).bark?.moment).toBe('arcshell-hit');
  });

  it('not "holding" once it is down: the shields-down line speaks instead, and the first-hit line waits', () => {
    const { memory, state } = opened(inFight(pilot()));
    const down = { ...state, combat: { ...state.combat, shield: 0 } };
    const out = stepBarks(memory, content, down, [shellHit], ON);
    expect(out.bark?.moment).toBe('shields-down');
    expect(out.memory.arcshellHit).toBe('pending');
  });
});
