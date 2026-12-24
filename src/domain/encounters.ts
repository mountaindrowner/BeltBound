import { SIM_HZ } from './clock.ts';
import type { BossPhaseDef, Content, EncounterOutcome, EnemyDef, SectorDef, WeaponDef } from './content-types.ts';
import { ENEMY_SYSTEMS, HOSTILE_AT_REST, STANDARD_LIVERY, type EnemyState, type GameEvent, type GameState, type ScriptedEncounter, type StoredShip } from './state.ts';

/**
 * Named enemies and scripted encounters (masterplan §9 boss roster and
 * telegraphs, §12.4 "fail/recovery", 3.2 the marked Jackal, 3.3 Kade's
 * Breaker). Pure helpers shared by combat, boarding, the commands, the
 * mission effects and the HUD.
 *
 * One lead slot: the world has at most one lead hostile at a time
 * (`encounter.enemy`); a boss's escorts and set-piece raiders fly in the wing
 * (`encounter.wing`, src/domain/hostiles.ts). A scripted encounter waits in a sector until the
 * player comes within its radius and the slot is free; while it waits,
 * ordinary raids hold off inside that radius, and a raider already there
 * is dealt with first (the scripted one waits for the slot, it never
 * replaces a ship mid-fight). Retreating (out of the leash, docking, a tow,
 * a jump) withdraws it; it waits again from the phase it reached
 * (checkpoint), so a boss can always be retried and never fails the
 * campaign. It ends when destroyed, captured, surrendered or stood down.
 */

/** How far past its radius you can pull a scripted enemy before it breaks off and returns to its post. */
export const LEASH_MARGIN = 500;
/** Scripted enemies keep away from stations this far even in sectors without raiders. */
export const SCRIPTED_SAFE_RADIUS = 600;
/** Masterplan §9: a ship "below 25% hull, with shields down" may surrender. */
export const BEATEN_HULL_PERMILLE = 250;
export const DEFAULT_RHYTHM = { charge: 21, fire: 75, reposition: 24 } as const;

export function bossPhase(def: EnemyDef, enemy: EnemyState): BossPhaseDef | null {
  return def.boss?.phases[Math.min(enemy.phase, def.boss.phases.length - 1)] ?? null;
}

/** The weapon it fires now: the boss phase's, else its own. Combat, the HUD and the renderer share it. */
export function enemyWeapon(def: EnemyDef, enemy: EnemyState): WeaponDef {
  return bossPhase(def, enemy)?.weapon ?? def.weapon;
}

export function enemySpeed(def: EnemyDef, enemy: EnemyState): number {
  const phase = bossPhase(def, enemy);
  return phase === null ? def.speed : (def.speed * phase.speedPercent) / 100;
}

/** Charge, fire, reposition in ticks, and the whole cycle. */
export function enemyRhythm(def: EnemyDef | undefined, enemy: EnemyState): { readonly charge: number; readonly fire: number; readonly total: number } {
  const r = (def && bossPhase(def, enemy)?.rhythm) ?? DEFAULT_RHYTHM;
  return { charge: r.charge, fire: r.fire, total: r.charge + r.fire + r.reposition };
}

export function isRegrouping(enemy: EnemyState, tick: number): boolean {
  return tick < enemy.regroupUntilTick;
}

/** True when its hull has fallen to the next phase's threshold. */
export function nextPhaseDue(def: EnemyDef, enemy: EnemyState): boolean {
  const next = def.boss?.phases[enemy.phase + 1];
  return next !== undefined && enemy.hull * 1000 <= def.hull * 1000 * next.belowPermille;
}

/** Enter the next phase: a regroup (no fire, shields back, disable shaken off) and the checkpoint moves on. */
export function advancePhase(state: GameState, def: EnemyDef, enemy: EnemyState, events: GameEvent[]): { state: GameState; enemy: EnemyState } {
  const phase = enemy.phase + 1;
  const regroup = def.boss!.phases[phase]!.regroupSeconds * SIM_HZ;
  const next: EnemyState = { ...enemy, phase, regroupUntilTick: state.tick + regroup, shield: def.shield * 1000, cycle: 0, disable: 0, disabledUntilTick: 0, lastHitTick: state.tick };
  events.push({ type: 'BossPhaseChanged', enemy: enemy.id, def: def.id, phase });
  const scripted = enemy.encounter === null ? state.encounter.scripted : state.encounter.scripted.map((e) => (e.id === enemy.encounter ? { ...e, phase } : e));
  return { state: { ...state, encounter: { ...state.encounter, scripted } }, enemy: next };
}

/** Boarding and surrender are refused while a boss still has phases to fight (masterplan: "not under protection of an unresolved boss phase"). */
export function protectedByPhase(def: EnemyDef, enemy: EnemyState): boolean {
  return def.boss !== null && enemy.phase < def.boss.phases.length - 1;
}

/** Shields down and either engines dark or hull below a quarter. */
export function isBeaten(def: EnemyDef, enemy: EnemyState, tick: number): boolean {
  return enemy.shield === 0 && (tick < enemy.disabledUntilTick || enemy.hull * 1000 < def.hull * 1000 * BEATEN_HULL_PERMILLE);
}

// ---------- Scripted encounters ----------

export const outcomeFlag = (outcome: EncounterOutcome | 'won', id: string): string => `${outcome}.${id}`;

export function encounterResolved(state: GameState, id: string): boolean {
  return (['destroyed', 'captured', 'surrendered', 'stood-down', 'decoyed', 'pacified'] as const).some((o) => state.flags[outcomeFlag(o, id)] === true);
}

/** Its ship taken (M8-ENDGAME B1, the `taken` outcome): boarded, or given up by its crew on terms. */
export function encounterTaken(state: GameState, id: string): boolean {
  return state.flags[outcomeFlag('captured', id)] === true || state.flags[outcomeFlag('surrendered', id)] === true;
}

/** Arm a scripted encounter (the `encounter` effect). Re-arming one that is armed or resolved changes nothing. */
export function armEncounter(state: GameState, e: Omit<ScriptedEncounter, 'phase'>, events: GameEvent[]): GameState {
  if (encounterResolved(state, e.id) || state.encounter.scripted.some((x) => x.id === e.id)) return state;
  events.push({ type: 'EncounterArmed', encounter: e.id, sector: e.sector });
  return { ...state, encounter: { ...state.encounter, scripted: [...state.encounter.scripted, { ...e, phase: 0 }] } };
}

/** The armed encounter whose radius the ship is inside, in this sector. */
export function encounterHere(state: GameState): ScriptedEncounter | null {
  return state.encounter.scripted.find((e) => e.sector === state.sectorId && Math.hypot(state.ship.x - e.x, state.ship.y - e.y) <= e.radius) ?? null;
}

export function scriptedSafe(sector: SectorDef, x: number, y: number): boolean {
  const radius = sector.threat?.safeRadius ?? SCRIPTED_SAFE_RADIUS;
  return sector.stations.some((s) => Math.hypot(s.x - x, s.y - y) <= radius);
}

/** A scripted enemy as it engages: at its post, from its checkpoint (a boss phase's threshold) or its authored damage. */
export function scriptedEnemy(content: Content, state: GameState, e: ScriptedEncounter): EnemyState {
  const def = content.enemies.get(e.enemy)!;
  const phase = def.boss ? Math.min(e.phase, def.boss.phases.length - 1) : 0;
  const permille = phase > 0 ? Math.min(e.hullPermille, def.boss!.phases[phase]!.belowPermille) : e.hullPermille;
  const hull = Math.max(1000, Math.floor((def.hull * 1000 * permille) / 1000));
  const heading = Math.atan2(state.ship.x - e.x, -(state.ship.y - e.y)) + 0;
  return { id: `enemy.instance.${state.encounter.nextEnemy}`, def: def.id, x: e.x, y: e.y, heading, hull, shield: def.shield * 1000, lastHitTick: 0, mode: 'approach', cycle: 0, disable: 0, disabledUntilTick: 0, phase, regroupUntilTick: 0, encounter: e.id, group: null, provokedTick: 0, aim: null, generator: 0, generatorDownUntilTick: 0, rammedTick: 0, lockTick: 0, ...ENEMY_SYSTEMS, ...HOSTILE_AT_REST };
}

/** A scripted enemy left without being beaten: it waits again (from the phase it reached). */
export function withdrawn(enemy: EnemyState, events: GameEvent[]): void {
  if (enemy.encounter !== null) events.push({ type: 'EncounterWithdrew', encounter: enemy.encounter, phase: enemy.phase });
}

/** Close a scripted encounter for good: outcome flags, the record gone. */
export function resolveEncounter(state: GameState, id: string, outcome: EncounterOutcome, events: GameEvent[]): GameState {
  if (encounterResolved(state, id)) return state;
  const flags: Record<string, true> = { ...state.flags, [outcomeFlag(outcome, id)]: true };
  // Standing down, decoying and calming a creature are ways round a fight, not wins over it.
  if (outcome !== 'stood-down' && outcome !== 'decoyed' && outcome !== 'pacified') flags[outcomeFlag('won', id)] = true;
  events.push({ type: 'EncounterResolved', encounter: id, outcome });
  return { ...state, flags, encounter: { ...state.encounter, scripted: state.encounter.scripted.filter((e) => e.id !== id) } };
}

/**
 * The `standDown` effect: an armed encounter is called off; a ship already engaged leaves without a fight. A
 * released lure (the Comet Maw's decoy) ends it the same way with the outcome `decoyed`, and a calmed creature (the
 * Glassmother's pacify route, src/domain/parts.ts) with `pacified`.
 */
export function standDown(state: GameState, id: string, events: GameEvent[], outcome: 'stood-down' | 'decoyed' | 'pacified' = 'stood-down'): GameState {
  if (encounterResolved(state, id)) return state;
  let s = state;
  const enemy = s.encounter.enemy;
  if (enemy !== null && enemy.encounter === id) {
    events.push({ type: 'EnemyLeft', enemy: enemy.id, reason: 'broke-off' });
    s = { ...s, boarding: null, combat: { ...s.combat, firing: false }, encounter: { ...s.encounter, enemy: null } };
    if (s.target === enemy.id) {
      s = { ...s, target: null };
      events.push({ type: 'TargetChanged', target: null });
    }
  }
  return resolveEncounter(s, id, outcome, events);
}

/**
 * Take an armed encounter off the board with no outcome (M8-ENDGAME E1b: an elective's leftovers at a new run or its
 * end): its record goes, and a ship of it already engaged leaves with its escorts. No flag is set.
 */
export function withdrawEncounter(state: GameState, id: string, events: GameEvent[]): GameState {
  let s = state;
  const enemy = s.encounter.enemy;
  if (enemy !== null && enemy.encounter === id) {
    events.push({ type: 'EnemyLeft', enemy: enemy.id, reason: 'broke-off' });
    const escorts = s.encounter.wing.filter((e) => e.group === `escort:${enemy.id}`);
    for (const e of escorts) events.push({ type: 'EnemyLeft', enemy: e.id, reason: 'broke-off' });
    s = { ...s, boarding: null, combat: { ...s.combat, firing: false }, encounter: { ...s.encounter, enemy: null, wing: s.encounter.wing.filter((e) => e.group !== `escort:${enemy.id}`) } };
    if (s.target === enemy.id || escorts.some((e) => e.id === s.target)) {
      s = { ...s, target: null };
      events.push({ type: 'TargetChanged', target: null });
    }
  }
  if (!s.encounter.scripted.some((e) => e.id === id)) return s;
  return { ...s, encounter: { ...s.encounter, scripted: s.encounter.scripted.filter((e) => e.id !== id) } };
}

// ---------- Prizes: hulls that join the fleet ----------

/** Park a hull you now own at a station's hangar (capture, surrender, a towed wreck, a reward). The caller checks the berth. */
export function parkHull(content: Content, state: GameState, hullId: string, hullMilli: number, station: string): { state: GameState; ship: string } {
  const prize = content.hulls.get(hullId)!;
  const id = `ship.instance.${state.nextShip}`;
  const sameKind = 1 + state.hangar.filter((sh) => sh.hullId === prize.id).length + (state.hullId === prize.id ? 1 : 0);
  const hull = Math.max(1000, Math.min(prize.base.hull * 1000, hullMilli));
  const stored: StoredShip = { id, hullId: prize.id, name: sameKind > 1 ? `${prize.name} ${sameKind}` : prize.name, fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: STANDARD_LIVERY, hull, station, job: null };
  return { state: { ...state, hangar: [...state.hangar, stored], nextShip: state.nextShip + 1 }, ship: id };
}

/** You own a ship of this hull: flying it or parked anywhere. */
export function ownsHull(state: GameState, hullId: string): boolean {
  return state.hullId === hullId || state.hangar.some((sh) => sh.hullId === hullId);
}
