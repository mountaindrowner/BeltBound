import { applyEffects } from '../../src/domain/missions.ts';
import { enemyIntent } from '../../src/domain/combat.ts';
import { enemyWeapon, LEASH_MARGIN } from '../../src/domain/encounters.ts';
import type { Content } from '../../src/domain/content-types.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { aim } from '../../src/domain/sim.ts';
import { openSpotQuote } from '../../src/domain/extra-spots.ts';
import { must, openWorld } from './helpers.ts';

/**
 * The pilot's ship with an extra spot opened through the real OpenExtraSpot command (M6-HARDPOINTS-02) at Dock Nine's
 * shipyard: the boss-window tests fly the intended chapter 4-6 Jackal, which has bought one. A test shortcut takes the
 * ship to the yard and back (it is put back where it was, sector, dock and all) and pays the fee from credits it is
 * given first, so the fight starts with the same credits; the purchase itself is the command's, refusals and all.
 */
export function boughtSpot(content: Content, s0: GameState, spot: string): GameState {
  const yard = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
  const atYard: GameState = { ...s0, sectorId: 'sector.anchor.dock-nine', dockedAt: yard.id };
  const price = openSpotQuote(content, { ...atYard, credits: Number.MAX_SAFE_INTEGER }, s0.activeShipId, spot).price;
  if (price === null) throw new Error(`no yard fee for ${spot}`);
  const paid = must(content, { ...atYard, credits: s0.credits + price }, { type: 'OpenExtraSpot', ship: s0.activeShipId, spot, expectedFitVersion: s0.fitVersion, quotedPrice: price });
  if (paid.credits !== s0.credits) throw new Error('the yard fee was not what it quoted');
  return { ...paid, sectorId: s0.sectorId, dockedAt: s0.dockedAt };
}

/** The Breaker's post for these tests: open space in the Shale Belt (no station, so no safe zone). */
export const POST = { id: 'encounter.test-breaker', enemy: 'enemy.red-wake.breaker', sector: 'sector.anchor.shale-belt', x: -1200, y: 300, radius: 600, hullPermille: 1000 } as const;

/** A pilot past onboarding, in the Shale Belt west of the post, with the encounter armed. `extraGuns` go in the Jackal's next weapon slots. */
export function armedPilot(content: Content, hull: 'kestrel' | 'jackal', extraGuns: readonly string[] = []): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = { ...s, sectorId: POST.sector, asteroids: [], sectorRocks: {}, ship: { x: -2300, y: 300, vx: 0, vy: 0, heading: Math.PI / 2, throttle: 0, spin: 0 } };
  if (hull === 'jackal') {
    // A mid-chapter-3 ship: the Jackal 3.2 hands over, with the starter autocannon moved across (and, if asked, 3.2's ion cannon).
    const gun = Object.entries(s.modules).find(([, m]) => m === 'module.weapon.autocannon-mk1')![0];
    const fit: Record<string, string> = { 'weapon-1': gun };
    const modules: Record<string, string> = { ...s.modules };
    extraGuns.forEach((m, i) => {
      modules[`module-instance.${150 + i}`] = m;
      fit[`weapon-${i + 2}`] = `module-instance.${150 + i}`;
    });
    s = { ...s, hullId: 'hull.ragline.jackal', shipName: 'Jackal', modules, fit, fitVersion: s.fitVersion + 1 };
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
 * Straight away from the boss for a heavy telegraph; but near the arena's edge (its post's radius plus the leash), across
 * the boss's line toward the middle instead. A pilot backing out of every charge walks the fight out of the arena, and a
 * scripted boss past its leash breaks off (M7-COMBAT-PROJECTILES: the fight is fought where it was posted).
 */
function breakAway(s: GameState, post: { readonly x: number; readonly y: number; readonly radius: number }, bx: number, by: number, bd: number): FlightInput {
  const px = s.ship.x - post.x;
  const py = s.ship.y - post.y;
  const pd = Math.hypot(px, py) || 1;
  let ax = -bx / bd;
  let ay = -by / bd;
  if (pd > post.radius + LEASH_MARGIN - 250 && ax * px + ay * py > 0) {
    const sign = -ay * px + ax * py > 0 ? -1 : 1;
    [ax, ay] = [-ay * sign, ax * sign];
  }
  return { thrust: { x: ax, y: ay }, brake: false };
}

/**
 * A player who reads the telegraphs: keeps the Breaker inside their own gun range and trades fire,
 * but when it charges a heavy shot (the ram-cannon) breaks away beyond its reach and holds there, nose
 * back on it, until the shot is spent. `smart = false` stands and fights through every telegraph. Fires throughout.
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
      if (smart && heavy && (intent === 'charging' || intent === 'firing') && d < theirs + 25) input = breakAway(s, s.encounter.scripted[0] ?? { x: enemy.x, y: enemy.y, radius: Infinity }, dx, dy, d);
      // Out of its reach while the shot is still to come: hold there, nose back on it, until the shot is spent. Ships
      // turn about their middle (2026-12-11), so turning straight back in would cost a full turn and a second break.
      else if (smart && heavy && (intent === 'charging' || intent === 'firing')) input = aim(dx, dy);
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

/**
 * A pilot for an escorted flagship (the Crownbreaker): clears escorts first (nearest first), then works the
 * flagship from inside its own shortest gun range; breaks away from heavy charges, and sidesteps a ram by
 * flying across the line the flagship lines up on. Below `retreatBelow` of its hull it breaks off past the
 * leash (a retreat: the boss keeps its checkpoint), is repaired in full as a dock would, and comes back.
 * Fires throughout. Returns the log and how many retreats it took.
 */
export function fightFlagship(content: Content, start: GameState, maxTicks: number, retreatBelow = 0.3): FightLog & { readonly retreats: number } {
  let s = start;
  const events: GameEvent[] = [];
  let retreats = 0;
  let retreating = false;
  let t = 0;
  const post = start.encounter.scripted[0]!;
  for (; t < maxTicks; t++) {
    const boss = s.encounter.enemy;
    const stats = shipStats(content, s);
    let input: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
    if (retreating) {
      // Out past the leash, then a full repair (what docking and the Workshop would do), then back in.
      const dx = s.ship.x - post.x;
      const dy = s.ship.y - post.y;
      const d = Math.hypot(dx, dy) || 1;
      if (boss === null && d > post.radius + LEASH_MARGIN + 50) {
        s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
        retreating = false;
      } else input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else if (boss !== null) {
      if (s.combat.hull < stats.hullMax * 1000 * retreatBelow) {
        retreating = true;
        retreats++;
        continue;
      }
      const def = content.enemies.get(boss.def)!;
      // Escorts that are running are let go: chasing them past the leash would end the fight.
      const escorts = s.encounter.wing.filter((e) => e.group === `escort:${boss.id}` && e.mode !== 'flee');
      const nearest = [...escorts].sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0];
      const target = nearest ?? boss;
      if (s.target !== target.id) s = must(content, s, { type: 'SelectTarget', target: target.id });
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      const bx = boss.x - s.ship.x;
      const by = boss.y - s.ship.y;
      const bd = Math.hypot(bx, by) || 1;
      const tx = target.x - s.ship.x;
      const ty = target.y - s.ship.y;
      const td = Math.hypot(tx, ty) || 1;
      const intent = enemyIntent(boss, def, s.tick);
      const phase = def.boss?.phases[boss.phase];
      const gun = enemyWeapon(def, boss);
      if (phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 120) {
        // Across its line (its heading is the line it will drive down), and a little away from it.
        input = { thrust: { x: Math.cos(boss.heading) * 0.9 - (bx / bd) * 0.3, y: Math.sin(boss.heading) * 0.9 - (by / bd) * 0.3 }, brake: false };
      } else if (gun.dps >= 20 && !phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 25) {
        input = breakAway(s, post, bx, by, bd);
      } else if (td > stats.weaponMinRange - 12) input = { thrust: { x: tx / td, y: ty / td }, brake: false };
    } else if (s.dockedAt === null && s.encounter.scripted.length > 0) {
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
  return { state: s, events, ticks: t, retreats };
}
