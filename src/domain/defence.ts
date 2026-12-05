import { buildingPosition, powerReport } from './colony.ts';
import type { Content, WeaponDef } from './content-types.ts';
import { sectorOfSite } from './world.ts';
import type { EnemyState, GameState } from './state.ts';

/**
 * Colony defences (masterplan v1.0 §7 buildings: turret "automated local defense", shield array "raid
 * damage protection"; §9 "defensive strength from turrets, shields, ..."). Ordinary raiders hunt the
 * player's ship, not the colony (colonies take no raid damage); a scripted defence (src/domain/scenarios.ts)
 * sends raiders at a structure, and the same two buildings help there:
 *
 * - a powered turret fires at the nearest hostile in the player's sector within the turret's range of
 *   its socket (the lead slot or a wing ship): the same integer damage as any weapon (shields first), every tick, whether or not the
 *   player is firing. It holds fire on a ship that is disabled or has a boarding pod attached, so a prize
 *   is never shot to pieces (the player's guns behave the same way);
 * - a powered shield array projects a field around its socket: raider fire at a ship, an allied freighter or a defended structure inside it
 *   is reduced by `reductionPermille` (several arrays do not stack; the strongest applies).
 *
 * Both read the colony's power exactly as the machines do, so a power deficit silences them.
 */

export interface TurretShot {
  readonly site: string;
  readonly building: string;
  readonly x: number;
  readonly y: number;
  readonly weapon: WeaponDef;
}

/** A turret holds fire on a ship that is disabled or has a boarding pod attached. */
const fairGame = (state: GameState, enemy: EnemyState): boolean => state.tick >= enemy.disabledUntilTick && !(state.boarding !== null && state.boarding.enemy === enemy.id);

/**
 * Turrets that fire at `enemy` this tick. Shared by the combat step and the renderer (tracers). With several
 * hostiles about (`others`), each turret fires at the nearest one it may shoot, so a gun is never split.
 */
export function turretShots(content: Content, state: GameState, enemy: EnemyState | null, others: readonly EnemyState[] = []): TurretShot[] {
  if (enemy === null || state.dialogue !== null) return [];
  if (!fairGame(state, enemy)) return [];
  const shots: TurretShot[] = [];
  for (const colony of state.colonies) {
    if (sectorOfSite(content, colony.site) !== state.sectorId) continue;
    let power: ReturnType<typeof powerReport> | null = null;
    for (const b of colony.buildings) {
      const def = content.buildings.get(b.def)!;
      if (def.turret === null) continue;
      power ??= powerReport(content, colony);
      if (!power.powered.has(b.id)) continue;
      const at = buildingPosition(content, colony, b);
      const d = Math.hypot(enemy.x - at.x, enemy.y - at.y);
      if (d > def.turret.range) continue;
      // Another hostile strictly nearer this turret (and in its reach) takes its fire instead.
      if (others.some((o) => o.id !== enemy.id && fairGame(state, o) && Math.hypot(o.x - at.x, o.y - at.y) < d)) continue;
      shots.push({ site: colony.site, building: b.id, x: at.x, y: at.y, weapon: { dps: def.turret.dps, range: def.turret.range, hullPermille: def.turret.hullPermille, shieldPermille: def.turret.shieldPermille, disablePermille: 0, type: 'kinetic', heatPerSecond: 0, trackingPermille: 1000, cadenceTicks: 1, missile: null, accuracyPermille: 1000 } });
    }
  }
  return shots;
}

export interface ShieldCover {
  readonly reductionPermille: number;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/** The strongest powered shield field over the point (x, y) in the player's sector, or null. */
export function shieldCover(content: Content, state: GameState, x: number, y: number): ShieldCover | null {
  let best: ShieldCover | null = null;
  for (const colony of state.colonies) {
    if (sectorOfSite(content, colony.site) !== state.sectorId) continue;
    let power: ReturnType<typeof powerReport> | null = null;
    for (const b of colony.buildings) {
      const def = content.buildings.get(b.def)!;
      if (def.shield === null) continue;
      power ??= powerReport(content, colony);
      if (!power.powered.has(b.id)) continue;
      const at = buildingPosition(content, colony, b);
      if (Math.hypot(x - at.x, y - at.y) > def.shield.radius) continue;
      if (best === null || def.shield.reductionPermille > best.reductionPermille) best = { reductionPermille: def.shield.reductionPermille, x: at.x, y: at.y, radius: def.shield.radius };
    }
  }
  return best;
}
