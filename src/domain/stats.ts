import type { ArcDef, AuraSigilDef, CombatRulesDef, Content, HullClass, HullMountKind, HullTurningDef, ModuleDef, ModuleSize, SpellSigilDef, TypeTable, WeaponDef } from './content-types.ts';
import { DAMAGE_TYPES } from './content-types.ts';
import { defencesFor, type Defences } from './damage.ts';
import { SIM_HZ } from './clock.ts';
import { turnRampSeconds, type FlightProfile } from './flight.ts';
import type { GameState } from './state.ts';
import { hullOf, slotTakes } from './extra-spots.ts';
import { gunReach } from './shots.ts';

/** One fitted gun: the slot it sits in (its mount and art anchor), its module and its profile. */
export interface FittedWeapon {
  readonly slot: string;
  readonly module: string;
  readonly def: WeaponDef;
  /** Its hardpoint's mount (the hull slot's): where it can fire (src/domain/arcs.ts). */
  readonly mount: HullMountKind;
  /** Where it can fire (M6-COMBAT-05): its hardpoint's arcs, its mount's cap inside what the hull clears (src/domain/arcs.ts). */
  readonly arcs: readonly ArcDef[];
  /**
   * How far it fires (M7-COMBAT-PROJECTILES, src/domain/shots.ts `gunReach`): past its full-damage `def.range` to its
   * reach, its damage falling off on the way; a missile rack's reach is its range.
   */
  readonly reach: number;
}

/** A socketed sigil (M7-SIGILS-01): the socket it sits in, its module and what it does. */
export interface FittedSigil<D = SpellSigilDef | AuraSigilDef> {
  readonly slot: string;
  readonly module: string;
  readonly def: D;
}

export interface ShipStats {
  readonly cargoCapacity: number;
  readonly powerBudget: number;
  readonly powerUsed: number;
  /** Total extraction rate of fitted mining tools, milli-units per second on ordinary ore. */
  readonly miningRateMilli: number;
  readonly speedPercent: number;
  readonly scanRange: number;
  /** Top speed in world units per second, after modules. */
  readonly maxSpeed: number;
  /** The hull's own points plus armour plating. */
  readonly hullMax: number;
  /** The hull's own shield plus shield boosters. */
  readonly shieldMax: number;
  /** Shield recharge, permille of the maximum per second, and the wait after a hit before it starts. */
  readonly shieldRechargePermille: number;
  readonly shieldDelayTicks: number;
  /** Armour and resistances, clamped to the masterplan caps (src/domain/damage.ts). */
  readonly defences: Defences;
  /** Adaptive plating, if fitted. */
  readonly adaptive: { readonly maxPermille: number; readonly perSecondPermille: number } | null;
  /** Point defence guns, one entry per module. */
  readonly pointDefence: readonly { readonly range: number; readonly everyTicks: number }[];
  /** A phase screen, if fitted. */
  readonly phase: { readonly seconds: number; readonly cooldownSeconds: number; readonly heat: number } | null;
  /**
   * The heat budget: heat per second of all guns firing, of the mining tools cutting and of socketed auras (always,
   * out of a dock), and cooling (in use, idle).
   */
  readonly heat: { readonly weapons: number; readonly mining: number; readonly auras: number; readonly coolingActive: number; readonly coolingIdle: number };
  /** Spell sigils in socket order: the first is spell button 1, the second spell button 2 (at most `spellButtons`). */
  readonly spells: readonly FittedSigil<SpellSigilDef>[];
  /** Aura sigils, always on while socketed. */
  readonly auras: readonly FittedSigil<AuraSigilDef>[];
  /** The first fitted weapon (slot order), or null: kept for views that name one gun. */
  readonly weapon: WeaponDef | null;
  /**
   * Every fitted weapon, in the hull's slot order. Each fires on its own at the selected hostile while that
   * hostile is inside its own range (src/domain/combat.ts); power is paid at fitting time (the reactor budget).
   */
  readonly weapons: readonly FittedWeapon[];
  /** Sum of the fitted weapons' nominal damage per second, and the longest and shortest reach among them (0 without guns). */
  readonly weaponDps: number;
  /** What the battery keeps up once heat has had its say (the overheat cycle, see `sustainedShare`). */
  readonly sustainedDps: number;
  readonly weaponRange: number;
  readonly weaponMinRange: number;
  /** Boarding strength: crew security by hull size plus any boarding pod; 0 means no pod, so no boarding. */
  readonly boarding: number;
  readonly security: number;
  readonly hullClass: HullClass;
  /** The hull's length and turn pivot (content/hull-turning.json, M7-FLIGHT-TURN): how it turns in `flightProfile`. */
  readonly turning: HullTurningDef;
}

/** Crew security by hull size (masterplan: crew abstracted into ratings). */
export const SECURITY_BY_CLASS = { S: 15, M: 25, H: 40, C: 60 } as const;

const NO_TYPES: TypeTable = { kinetic: 0, energy: 0, ion: 0, explosive: 0 };

/**
 * Share of nominal output a gun battery keeps up once heat cycles (masterplan §9 heat rules): with heat climbing
 * at `heatPerSecond` against `coolingActive`, it fires at full output to the soft mark, at the soft output to the
 * top, then locks until both the lock time has passed and idle cooling has brought it under the resume mark.
 * 1000 when cooling keeps up. Permille; pure, used by the Workshop and the balance harness.
 */
export function sustainedShare(heatPerSecond: number, coolingActive: number, coolingIdle: number, heat: CombatRulesDef['heat']): number {
  const net = heatPerSecond - coolingActive;
  if (net <= 0) return 1000;
  const lock = Math.max(heat.lockSeconds, coolingIdle > 0 ? (heat.max - heat.resumeBelow) / coolingIdle : heat.lockSeconds);
  const start = Math.max(0, heat.max - coolingIdle * lock);
  const full = Math.max(0, heat.softAt - start) / net;
  const soft = (heat.max - Math.max(start, heat.softAt)) / net;
  return Math.floor(((full + (soft * heat.softOutputPermille) / 1000) * 1000) / (full + soft + lock));
}

/** Which sizes a hull class takes (masterplan §8). */
export function sizesFor(content: Content, hullClass: HullClass): readonly ModuleSize[] {
  return content.combat.sizes[hullClass];
}

/**
 * Single source of truth for what a fit does. Used by the simulation, by
 * fitting validation and by UI previews (dry runs), so they can never disagree.
 */
export function evaluateFit(content: Content, hullId: string, fittedModuleIds: readonly string[], slots: readonly string[] = [], openedSpots: readonly string[] = []): ShipStats {
  // The hull with the ship's opened extra spots (M6-HARDPOINTS-02): a gun in one fires from its mount and arcs.
  const hull = hullOf(content, hullId, openedSpots);
  const rules = content.combat;
  let cargo = hull.base.cargo;
  let powerUsed = 0;
  let mining = 0;
  let speed = 100;
  let scan = 0;
  const weapons: FittedWeapon[] = [];
  let pod = 0;
  let shieldBonus = 0;
  let rechargeBonus = 0;
  let delayCut = 0;
  let armourHull = 0;
  let armour = 0;
  const resist: Record<keyof TypeTable, number> = { ...NO_TYPES };
  let adaptive: ShipStats['adaptive'] = null;
  const pointDefence: { range: number; everyTicks: number }[] = [];
  let phase: ShipStats['phase'] = null;
  let miningHeat = 0;
  let cooling = 0;
  // A legacy core (M8-ENDGAME E1a, module effect `powerBonus`) adds to the hull's power budget.
  let powerBonus = 0;
  const spells: FittedSigil<SpellSigilDef>[] = [];
  const auras: FittedSigil<AuraSigilDef>[] = [];
  fittedModuleIds.forEach((id, i) => {
    const def: ModuleDef | undefined = content.modules.get(id);
    if (!def) throw new Error(`unknown module ${id}`);
    const e = def.effects;
    powerUsed += def.power;
    cargo += e.cargo ?? 0;
    mining += e.miningRateMilli ?? 0;
    speed += e.speedPercent ?? 0;
    scan = Math.max(scan, e.scanRange ?? 0);
    if (e.weapon) {
      const slot = slots[i] ?? `weapon-${weapons.length + 1}`;
      const hardpoint = hull.slots.find((x) => x.id === slot);
      const mount = hardpoint?.mount ?? 'fixed';
      weapons.push({ slot, module: id, def: e.weapon, mount, arcs: hardpoint?.arcs ?? rules.mounts[mount].arcs, reach: gunReach(rules, e.weapon) });
    }
    pod += e.boarding ?? 0;
    if (e.miningRateMilli) miningHeat += e.heatPerSecond ?? 0;
    if (e.shield) {
      shieldBonus += e.shield.capacity;
      rechargeBonus += e.shield.rechargeBonusPermille;
      delayCut += e.shield.delayCutPermille;
    }
    if (e.armour) {
      armourHull += e.armour.hull;
      armour += e.armour.armourPermille;
      for (const t of DAMAGE_TYPES) resist[t] += e.armour.resist[t];
    }
    if (e.adaptive) adaptive = { ...e.adaptive };
    if (e.pointDefence) pointDefence.push({ ...e.pointDefence });
    if (e.phase) phase = { ...e.phase };
    cooling += e.cooling ?? 0;
    powerBonus += e.powerBonus ?? 0;
    if (e.sigil?.kind === 'spell') spells.push({ slot: slots[i] ?? `sigil-${spells.length + auras.length + 1}`, module: id, def: e.sigil });
    if (e.sigil?.kind === 'aura') auras.push({ slot: slots[i] ?? `sigil-${spells.length + auras.length + 1}`, module: id, def: e.sigil });
  });
  // Slot order, so the same fit always fires in the same order (the hull lists its slots).
  const order = hull.slots.map((x) => x.id);
  const bySlot = (a: { slot: string }, b: { slot: string }): number => (order.indexOf(a.slot) + 1 || 999) - (order.indexOf(b.slot) + 1 || 999);
  weapons.sort(bySlot);
  spells.sort(bySlot);
  auras.sort(bySlot);
  const auraHeat = auras.reduce((n, a) => n + a.def.heatPerSecond, 0);
  const weapon = weapons[0]?.def ?? null;
  const ranges = weapons.map((w) => w.def.range);
  const base = rules.heat.cooling[hull.class];
  const heat = { weapons: weapons.reduce((n, w) => n + w.def.heatPerSecond, 0), mining: miningHeat, auras: auraHeat, coolingActive: base.active + cooling, coolingIdle: base.idle + cooling };
  const weaponDps = weapons.reduce((n, w) => n + w.def.dps, 0);
  // An aura's heat comes on top of the guns', and keeps coming while they cool.
  const share = sustainedShare(heat.weapons + auraHeat, heat.coolingActive, Math.max(0, heat.coolingIdle - auraHeat), rules.heat);
  const speedPercent = Math.max(40, speed);
  const baseRecharge = rules.shields.rechargePermillePerSecond;
  const baseDelay = rules.shields.delaySeconds * SIM_HZ;
  return {
    cargoCapacity: Math.max(0, cargo),
    powerBudget: hull.base.power + powerBonus,
    powerUsed,
    miningRateMilli: mining,
    speedPercent,
    scanRange: scan,
    maxSpeed: (hull.base.speed * speedPercent) / 100,
    hullMax: hull.base.hull + armourHull,
    shieldMax: hull.base.shield + shieldBonus,
    shieldRechargePermille: Math.floor((baseRecharge * (1000 + rechargeBonus)) / 1000),
    shieldDelayTicks: Math.floor((baseDelay * Math.max(200, 1000 - delayCut)) / 1000),
    defences: defencesFor(rules.caps, armour, NO_TYPES, resist),
    adaptive,
    pointDefence,
    phase,
    heat,
    spells,
    auras,
    weapon,
    weapons,
    weaponDps,
    sustainedDps: Math.floor((weaponDps * share) / 100) / 10,
    weaponRange: ranges.length > 0 ? Math.max(...ranges) : 0,
    weaponMinRange: ranges.length > 0 ? Math.min(...ranges) : 0,
    security: SECURITY_BY_CLASS[hull.class],
    boarding: pod > 0 ? SECURITY_BY_CLASS[hull.class] + pod : 0,
    hullClass: hull.class,
    turning: hull.turning,
  };
}

/** Slot ids of the fit, in the same order as `fittedModuleIds`. */
export function fittedSlots(state: Pick<GameState, 'fit'>): string[] {
  return Object.keys(state.fit);
}

export function fittedModuleIds(state: Pick<GameState, 'fit' | 'modules'>): string[] {
  return Object.values(state.fit).map((instance) => {
    const def = state.modules[instance];
    if (def === undefined) throw new Error(`fit references unowned module instance ${instance}`);
    return def;
  });
}

export function shipStats(content: Content, state: Pick<GameState, 'hullId' | 'fit' | 'modules'> & { readonly openedSpots?: readonly string[] | undefined }): ShipStats {
  return evaluateFit(content, state.hullId, fittedModuleIds(state), fittedSlots(state), state.openedSpots ?? []);
}

/**
 * Why `moduleId` cannot go into `slotId` of `hullId` alongside the modules already fitted elsewhere (slot ids
 * mapped to module ids), or null: slot family, size rating, and one-per-ship modules. The Install command and
 * the Workshop share it (masterplan §06.2 "incompatible modules explain the reason").
 */
export function slotBlocker(content: Content, hullId: string, slotId: string, moduleId: string, others: Readonly<Record<string, string>>, openedSpots: readonly string[] = []): string | null {
  const hull = content.hulls.has(hullId) ? hullOf(content, hullId, openedSpots) : undefined;
  const def = content.modules.get(moduleId);
  const slot = hull?.slots.find((s) => s.id === slotId);
  if (!hull || !def || !slot) return 'Unknown slot or module';
  // An opened extra spot also takes point defence, and a mining laser on a fixed spot (M6-HARDPOINTS-02).
  if (!slotTakes(slot, def)) return `${def.name} needs a ${def.slotType} slot`;
  const sizes = sizesFor(content, hull.class);
  if (!sizes.includes(def.size)) return `Size ${def.size}: needs a ${def.size === 'L' ? 'heavy or capital' : 'medium or larger'} hull (the ${hull.name} takes size ${sizes.join('/')})`;
  if (def.unique && Object.entries(others).some(([s, m]) => s !== slotId && content.modules.get(m)?.family === def.family)) return `Only one ${content.modules.get(def.family)?.name ?? def.name} per ship`;
  // One spell per spell button (M7-SIGILS-01): the rest of the sockets take auras.
  const buttons = content.sigils.spellButtons;
  if (def.effects.sigil?.kind === 'spell' && Object.entries(others).filter(([s, m]) => s !== slotId && content.modules.get(m)?.effects.sigil?.kind === 'spell').length >= buttons) return `${buttons} spell sigils at most, one for each spell button`;
  return null;
}

/** Provisional Kestrel handling (see ADR 0001); modules scale speed and thrust together. The turn ramp and pivot come from the hull (`flightProfile`). */
const BASE_PROFILE: Omit<FlightProfile, 'turnAcceleration' | 'pivotAft'> = Object.freeze({ maxSpeed: 110, acceleration: 150, brakeDeceleration: 220, coastDeceleration: 28, turnRate: 4.2 });

/**
 * `enginesPermille`: a knocked-out engine subsystem (masterplan "engines disabled reduce thrust 75%") scales thrust and top speed.
 * Turning (M7-FLIGHT-TURN): every hull keeps the same top turn rate; a longer hull takes longer to spin up to it and to
 * ease out of it (`turnRampSeconds`) and turns about its own centre of mass (content/hull-turning.json).
 */
export function flightProfile(stats: ShipStats, engines: { readonly speedPermille: number; readonly thrustPermille: number } | null = null): FlightProfile {
  const speed = engines === null ? 1 : engines.speedPermille / 1000;
  const thrust = engines === null ? 1 : engines.thrustPermille / 1000;
  return hullProfile(stats.turning, stats.maxSpeed, speed, thrust);
}

/**
 * The handling of a hull flown at `maxSpeed` (`speed` and `thrust` scale top speed and thrust, as a knocked-out engine
 * does). The player's ship (`flightProfile`) and every hostile flying a hull (M7-AI-FLIGHT, src/domain/hostile-flight.ts)
 * share it, so a raider flying a Jackal turns, thrusts and brakes as your Jackal would at the raider's own top speed.
 */
export function hullProfile(turning: HullTurningDef, maxSpeed: number, speed = 1, thrust = 1): FlightProfile {
  // Faster hulls also accelerate harder, so every ship takes about the same time to reach top speed.
  const k = maxSpeed / BASE_PROFILE.maxSpeed;
  const turnAcceleration = BASE_PROFILE.turnRate / turnRampSeconds(turning.lengthPx);
  return { ...BASE_PROFILE, maxSpeed: BASE_PROFILE.maxSpeed * k * speed, acceleration: BASE_PROFILE.acceleration * k * thrust, turnAcceleration, pivotAft: turning.pivotAftPx };
}
