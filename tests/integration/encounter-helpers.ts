import { applyEffects } from '../../src/domain/missions.ts';
import { enemyIntent } from '../../src/domain/combat.ts';
import { enemyWeapon } from '../../src/domain/encounters.ts';
import type { Content } from '../../src/domain/content-types.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { must, openWorld } from './helpers.ts';

/** The Breaker's post for these tests: open space in the Shale Belt (no station, so no safe zone). */
export const POST = { id: 'encounter.test-breaker', enemy: 'enemy.red-wake.breaker', sector: 'sector.anchor.shale-belt', x: -1200, y: 300, radius: 600, hullPermille: 1000 } as const;

/** A pilot past onboarding, in the Shale Belt west of the post, with the encounter armed. */
export function armedPilot(content: Content, hull: 'kestrel' | 'jackal'): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = { ...s, sectorId: POST.sector, asteroids: [], sectorRocks: {}, ship: { x: -2300, y: 300, vx: 0, vy: 0, heading: Math.PI / 2, throttle: 0 } };
  if (hull === 'jackal') {
    // A mid-chapter-3 ship: the Jackal 3.2 hands over, with the starter autocannon moved across.
    const gun = Object.entries(s.modules).find(([, m]) => m === 'module.weapon.autocannon-mk1')![0];
    s = { ...s, hullId: 'hull.ragline.jackal', shipName: 'Jackal', fit: { 'weapon-1': gun }, fitVersion: s.fitVersion + 1 };
  }
  const stats = shipStats(content, s);
  s = { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
  const events: GameEvent[] = [];
  return applyEffects(content, s, [{ type: 'encounter', ...POST }], events);
}

export interface FightLog {
  readonly state: GameState;
  readonly events: GameEvent[];
  readonly ticks: number;
}

/**
 * A player who reads the telegraphs: keeps the Breaker inside their own gun range and trades fire,
 * but when it charges a heavy shot (the ram-cannon) breaks away beyond its reach until the shot is
 * spent. `smart = false` stands and fights through every telegraph. Fires throughout.
 */
export function fightBoss(content: Content, start: GameState, maxTicks: number, smart = true): FightLog {
  let s = start;
  const events: GameEvent[] = [];
  let t = 0;
  for (; t < maxTicks; t++) {
    const enemy = s.encounter.enemy;
    let input: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
    if (enemy !== null) {
      if (s.target !== enemy.id) s = must(content, s, { type: 'SelectTarget', target: enemy.id });
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      const def = content.enemies.get(enemy.def)!;
      const dx = enemy.x - s.ship.x;
      const dy = enemy.y - s.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      const mine = shipStats(content, s).weapon!.range;
      const theirs = enemyWeapon(def, enemy).range;
      const intent = enemyIntent(enemy, def, s.tick);
      const heavy = enemyWeapon(def, enemy).dps >= 20;
      if (smart && heavy && (intent === 'charging' || intent === 'firing') && d < theirs + 25) input = { thrust: { x: -dx / d, y: -dy / d }, brake: false };
      else if (d > mine - 12) input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else if (s.dockedAt === null && s.encounter.scripted.length > 0) {
      // Fly into the post to start (or restart) the fight.
      const post = s.encounter.scripted[0]!;
      const dx = post.x - s.ship.x;
      const dy = post.y - s.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else break;
    const out = stepWorld(content, s, input);
    s = out.state;
    events.push(...out.events);
    if (events.some((e) => e.type === 'EncounterResolved' || e.type === 'ShipDisabled')) break;
  }
  return { state: s, events, ticks: t };
}
