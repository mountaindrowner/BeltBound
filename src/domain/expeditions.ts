import { SIM_HZ } from './clock.ts';
import { addUnits } from './colony.ts';
import type { Content, EscortOfferDef, ExpeditionDef, ManifestItemDef } from './content-types.ts';
import { bandAt, bandBurn } from './bands.ts';
import { applyEffects } from './missions.ts';
import { cargoUsed, MAX_CREDITS, type EscortShipState, type EscortState, type ExpeditionState, type GameEvent, type GameState } from './state.ts';
import { shipStats } from './stats.ts';
import { mountFacing, mountTurn } from './arcs.ts';
import { hostileById } from './hostiles.ts';
import { engages } from './patrols.ts';

/**
 * Expeditions (masterplan 5.1 "prepare by inspecting manifest: fuel, cooling, cargo or allies. No permanent event
 * timer until player launches"; 5.2 "multi-stage expedition with a target 800 resource units delivered over several
 * trips or autonomous haulers ... contract cargo escorts with escrow, split delivery or ... rare specimens to meet
 * alternate value target ... checkpoint after each phase").
 *
 * - An `expedition` effect **offers** one. Its manifest (`manifestLines`) can be read at any station it launches
 *   from; nothing runs down and no clock runs while it is only offered.
 * - **Launch** (a command, docked at a launch station, every required line ticked) starts its clock. The clock counts
 *   active time only while you are undocked in one of its sectors; its timed `events` fire their effects once each.
 * - Its **haul** counts goods of its list delivered after launch (sold at its stations from the hold, by a trade
 *   dock's shuttle or by a fleet ship's job), by units and by reference value, into books no stage ever resets.
 *   Units bought at those stations after launch are netted off first, so buying goods back and selling them again
 *   adds nothing. Each checkpoint reached fires once; meeting the units or the value target completes it.
 * - **Escorts** are hired into escrow (a command, docked at a launch station). They fly in formation with you,
 *   fire on what you fight (src/domain/combat.ts) only inside their mount's arcs, turning in place to bring their
 *   guns to bear (M6-FIX-02), and take a share of hostile fire meant for you; bands burn them
 *   too. A ship lost refunds its share of the escrow at once; the rest is paid to them when you next deliver haul
 *   goods from the hold at a haul station (arrival). Dismissed before arrival, towed home, or the expedition
 *   recalled: every credit still in escrow comes back. Escrow is never lost unfairly.
 * - **Coolant** aboard vents an overheat at once while you are in its sectors (masterplan "cooling").
 */

/** At most this much of the fire aimed at you goes to the escort wing, however many ships fly. */
export const ESCORT_COVER_CAP = 600;
const ESCORT_RECHARGE_DELAY = 5 * SIM_HZ;

export const escortShipId = (expedition: string, n: number): string => `escort.${expedition}.${n}`;

export function expeditionOf(state: GameState, id: string): ExpeditionState | null {
  return state.expeditions.find((e) => e.id === id) ?? null;
}

function withExpedition(state: GameState, next: ExpeditionState): GameState {
  return { ...state, expeditions: state.expeditions.map((e) => (e.id === next.id ? next : e)) };
}

/** True while the expedition's clock may run: launched, the ship undocked in one of its sectors. */
export function onExpedition(content: Content, state: GameState, e: ExpeditionState): boolean {
  if (e.status !== 'launched' || state.dockedAt !== null) return false;
  return content.expeditions.get(e.id)?.sectors.includes(state.sectorId) === true;
}

/** The escort contract currently flying, with its expedition and offer, if any. */
export function activeEscort(content: Content, state: GameState): { readonly expedition: ExpeditionState; readonly escort: EscortState; readonly offer: EscortOfferDef } | null {
  for (const e of state.expeditions) {
    if (e.escort === null || e.escort.ships.length === 0) continue;
    const offer = content.expeditions.get(e.id)?.escorts.find((o) => o.id === e.escort!.offer);
    if (offer) return { expedition: e, escort: e.escort, offer };
  }
  return null;
}

// ---------- Effects ----------

export function offerExpedition(content: Content, state: GameState, id: string, events: GameEvent[]): GameState {
  if (!content.expeditions.has(id) || expeditionOf(state, id) !== null) return state;
  events.push({ type: 'ExpeditionOffered', expedition: id });
  const fresh: ExpeditionState = { id, status: 'offered', launchedTick: null, elapsed: 0, fired: 0, haul: { units: 0, value: 0, bought: {}, checkpoint: 0 }, escort: null };
  return { ...state, expeditions: [...state.expeditions, fresh] };
}

/** Every credit still in escrow back to you (a dismissal, a tow, a recall). */
function refundEscort(state: GameState, e: ExpeditionState, reason: 'dismissed' | 'towed' | 'recalled', events: GameEvent[]): GameState {
  if (e.escort === null) return state;
  const refunded = Math.min(e.escort.escrow, MAX_CREDITS - state.credits);
  events.push({ type: 'EscrowSettled', expedition: e.id, paid: 0, refunded, reason });
  return withExpedition({ ...state, credits: state.credits + refunded }, { ...e, escort: null });
}

export function completeExpedition(state: GameState, id: string, events: GameEvent[]): GameState {
  const e = expeditionOf(state, id);
  if (e === null || e.status === 'complete') return state;
  let s = e.escort !== null ? refundEscort(state, e, 'recalled', events) : state;
  s = withExpedition(s, { ...expeditionOf(s, id)!, status: 'complete' });
  events.push({ type: 'ExpeditionCompleted', expedition: id });
  return s;
}

/** Stand an expedition down: an offered one goes away; a launched one is recalled (clock stopped, haul kept, escrow refunded). */
export function stopExpedition(state: GameState, id: string, events: GameEvent[]): GameState {
  const e = expeditionOf(state, id);
  if (e === null || e.status === 'complete') return state;
  if (e.status === 'offered' && e.haul.units === 0 && e.elapsed === 0) return { ...state, expeditions: state.expeditions.filter((x) => x.id !== id) };
  const s = refundEscort(state, e, 'recalled', events);
  events.push({ type: 'ExpeditionRecalled', expedition: id });
  return withExpedition(s, { ...expeditionOf(s, id)!, status: 'offered' });
}

// ---------- The manifest ----------

export interface ManifestLine {
  readonly id: string;
  readonly text: string;
  readonly required: boolean;
  readonly ok: boolean;
  /** "3/2 fuel cells", "120 free" ... in words, never colour alone. */
  readonly detail: string;
}

/** The pre-launch manifest, line by line (shared by the Launch command and the Expedition tab). */
export function manifestLines(content: Content, state: GameState, def: ExpeditionDef): readonly ManifestLine[] {
  const stats = shipStats(content, state);
  const e = expeditionOf(state, def.id);
  return def.manifest.map((item: ManifestItemDef): ManifestLine => {
    const base = { id: item.id, text: item.text, required: item.required };
    switch (item.kind) {
      case 'cargo': {
        const have = state.cargo[item.resource] ?? 0;
        const name = content.resources.get(item.resource)?.name.toLowerCase() ?? item.resource;
        return { ...base, ok: have >= item.units, detail: `${have}/${item.units} ${name} aboard` };
      }
      case 'space': {
        const free = Math.max(0, stats.cargoCapacity - cargoUsed(state.cargo));
        return { ...base, ok: free >= item.units, detail: `${free}/${item.units} hold free` };
      }
      case 'hull': {
        const permille = stats.hullMax > 0 ? Math.floor(state.combat.hull / stats.hullMax) : 0;
        return { ...base, ok: permille >= item.permille, detail: `Hull ${Math.floor(permille / 10)}% (needs ${Math.floor(item.permille / 10)}%)` };
      }
      case 'escort': {
        const flying = e?.escort?.ships.length ?? 0;
        return { ...base, ok: flying > 0, detail: flying > 0 ? `${flying} escort ship${flying === 1 ? '' : 's'} under contract` : 'No escort hired' };
      }
      case 'fleet': {
        const working = state.hangar.filter((sh) => sh.job !== null).length;
        return { ...base, ok: working >= item.count, detail: `${working}/${item.count} fleet ship${item.count === 1 ? '' : 's'} on a job` };
      }
    }
  });
}

/** A station the expedition launches from (and hires escorts at): its list, or any station when the list is empty. */
export function launchesFrom(def: ExpeditionDef, station: string | null): boolean {
  return station !== null && (def.launchFrom.length === 0 || def.launchFrom.includes(station));
}

/** Why the expedition cannot be launched now, or null. Shared by the command and the Launch button. */
export function launchBlocker(content: Content, state: GameState, id: string): string | null {
  const def = content.expeditions.get(id);
  const e = expeditionOf(state, id);
  if (!def || e === null) return 'No such expedition is on offer';
  if (e.status === 'launched') return 'Already under way';
  if (e.status === 'complete') return 'This expedition is complete';
  if (state.dockedAt === null) return 'Launch from a station: dock first';
  if (!launchesFrom(def, state.dockedAt)) return 'This expedition does not launch from here';
  const missing = manifestLines(content, state, def).find((l) => l.required && !l.ok);
  return missing ? `Manifest: ${missing.text} (${missing.detail})` : null;
}

export function launchExpedition(state: GameState, id: string, events: GameEvent[]): GameState {
  const e = expeditionOf(state, id)!;
  events.push({ type: 'ExpeditionLaunched', expedition: id });
  return withExpedition(state, { ...e, status: 'launched', launchedTick: e.launchedTick ?? state.tick });
}

// ---------- Escorts and escrow ----------

/** Escrow for an offer: ships × escrow per ship. */
export const escrowOf = (offer: EscortOfferDef): number => offer.ships * offer.escrowPerShip;

/** Why this escort cannot be hired now, or null. Shared by the command and the escrow card. */
export function hireBlocker(content: Content, state: GameState, id: string, offerId: string): string | null {
  const def = content.expeditions.get(id);
  const e = expeditionOf(state, id);
  if (!def || e === null) return 'No such expedition is on offer';
  const offer = def.escorts.find((o) => o.id === offerId);
  if (!offer) return 'No such escort contract';
  if (e.status === 'complete') return 'This expedition is complete';
  if (state.dockedAt === null || !launchesFrom(def, state.dockedAt)) return 'Hire escorts while docked where the expedition launches';
  if (e.escort !== null) return 'An escort contract is already running';
  if (activeEscort(content, state) !== null) return 'Another escort is already flying with you';
  if (state.credits < escrowOf(offer)) return `Needs ${escrowOf(offer).toLocaleString('en-US')} Cr for the escrow`;
  return null;
}

export function hireEscort(content: Content, state: GameState, id: string, offerId: string, events: GameEvent[]): GameState {
  const e = expeditionOf(state, id)!;
  const offer = content.expeditions.get(id)!.escorts.find((o) => o.id === offerId)!;
  const escrow = escrowOf(offer);
  const ships: EscortShipState[] = Array.from({ length: offer.ships }, (_, i) => ({ id: escortShipId(id, i + 1), ...formationSlot(state, i, offer.ships), hull: offer.hull * 1000, shield: offer.shield * 1000, lastHitTick: 0 }));
  events.push({ type: 'EscortHired', expedition: id, offer: offer.id, ships: offer.ships, escrow });
  const s = { ...state, credits: state.credits - escrow, flags: { ...state.flags, [`escort.hired.${id}`]: true as const } };
  return withExpedition(s, { ...e, escort: { offer: offer.id, ships, escrow, hired: offer.ships, lost: 0, hiredTick: state.tick } });
}

/** Why the escort cannot be dismissed (only while docked, with a contract running), or null. */
export function dismissBlocker(state: GameState, id: string): string | null {
  const e = expeditionOf(state, id);
  if (e === null || e.escort === null) return 'No escort contract is running';
  if (state.dockedAt === null) return 'Dismiss your escort while docked';
  return null;
}

export function dismissEscort(state: GameState, id: string, events: GameEvent[]): GameState {
  return refundEscort(state, expeditionOf(state, id)!, 'dismissed', events);
}

/** Where escort ship `i` of `n` flies: a loose arrowhead behind the ship. */
export function formationSlot(state: Pick<GameState, 'ship'>, i: number, n: number): { x: number; y: number; heading: number } {
  const side = n === 1 ? 0 : i % 2 === 0 ? -1 : 1;
  const rank = Math.floor(i / 2) + 1;
  const back = 34 + rank * 20;
  const across = side * (26 + rank * 12);
  const h = state.ship.heading;
  // Behind (opposite the heading) and to either side.
  const x = state.ship.x - Math.sin(h) * back + Math.cos(h) * across;
  const y = state.ship.y + Math.cos(h) * back + Math.sin(h) * across;
  return { x, y, heading: h };
}

/**
 * What the escort wing is fighting, if anything: the hostile you have selected, else the lead hostile while it is
 * attacking (the same rule as their guns, src/domain/combat.ts `escortVolley`); never a patrol that is not engaging.
 */
export function escortQuarry(content: Content, state: GameState): { readonly x: number; readonly y: number; readonly radius: number } | null {
  if (state.dockedAt !== null) return null;
  const lead = state.encounter.enemy;
  const picked = hostileById(state, state.target) ?? (lead !== null && lead.mode === 'attack' ? lead : null);
  if (picked === null || picked.hull <= 0) return null;
  const def = content.enemies.get(picked.def);
  if (!def || (def.patrol !== null && !engages(def, picked, state))) return null;
  return { x: picked.x, y: picked.y, radius: def.collisionRadius };
}

/** Escorts turn toward a quarry this far beyond their guns' reach, so their guns bear as it closes. */
const ESCORT_TURN_REACH = 1.5;

/**
 * An escort ship's heading this tick (M6-FIX-02): with a quarry near its reach it turns, at its offer's rate, to bring
 * its mount's arcs onto it (a fixed gun's nose on it; a turret keeps the formation's heading unless the quarry sits in
 * its blind arc), as hostiles do (src/domain/arcs.ts `mountFacing`); otherwise it comes back to the formation heading.
 */
export function escortHeading(content: Content, offer: EscortOfferDef, ship: { readonly x: number; readonly y: number; readonly heading: number }, formation: number, quarry: { readonly x: number; readonly y: number; readonly radius: number } | null): number {
  const near = quarry !== null && Math.hypot(quarry.x - ship.x, quarry.y - ship.y) <= offer.range * ESCORT_TURN_REACH + quarry.radius;
  const desired = near ? mountFacing(content.combat, offer.mount.kind, ship, formation, quarry.x, quarry.y) : formation;
  return mountTurn(offer.mount.turnDegreesPerSecond, ship.heading, desired);
}

/** Share of a hostile hit the escort wing takes instead of you, permille (0 with no escort or while docked). */
export function escortCoverPermille(content: Content, state: GameState): number {
  if (state.dockedAt !== null) return 0;
  const active = activeEscort(content, state);
  if (active === null) return 0;
  return Math.min(ESCORT_COVER_CAP, active.escort.ships.length * active.offer.coverPermille);
}

/** The escort ship that takes covered fire: the one with the most hull left (the first on a tie). */
export function coveringShip(content: Content, state: GameState): string | null {
  const active = activeEscort(content, state);
  if (active === null) return null;
  let best: EscortShipState | null = null;
  for (const sh of active.escort.ships) if (best === null || sh.hull + sh.shield > best.hull + best.shield) best = sh;
  return best?.id ?? null;
}

// ---------- Deliveries, settlement and tows (after every command and tick) ----------

/**
 * Count the step's deliveries into every launched expedition's haul, settle escrow on arrival, refund it on a tow,
 * fire checkpoints and complete expeditions whose target is met. Called after a command's own events and after
 * each tick (src/domain/commands.ts, world-step.ts), before missions, so an objective sees the books at once.
 */
export function noteExpeditionEvents(content: Content, state: GameState, events: GameEvent[]): GameState {
  if (state.expeditions.length === 0) return state;
  const step = [...events];
  let s = state;
  for (const original of state.expeditions) {
    const def = content.expeditions.get(original.id);
    let e = expeditionOf(s, original.id)!;
    if (!def) continue;
    if (e.escort !== null && step.some((x) => x.type === 'ShipDisabled')) {
      s = refundEscort(s, e, 'towed', events);
      e = expeditionOf(s, e.id)!;
    }
    if (e.status !== 'launched') continue;
    const at = (station: string): boolean => def.haul.to.length === 0 || def.haul.to.includes(station);
    let haul = e.haul;
    let arrived = false;
    for (const x of step) {
      if (x.type === 'Bought' && def.haul.goods.includes(x.resource) && at(x.station)) {
        haul = { ...haul, bought: addUnits(haul.bought, { [x.resource]: x.units }, 1) };
        continue;
      }
      const sale = x.type === 'Sold' ? { resource: x.resource, station: x.station, units: x.units, hold: true } : x.type === 'DockTraded' && x.kind === 'sell' ? { resource: x.resource, station: x.station, units: x.units, hold: false } : x.type === 'FleetSold' ? { resource: x.resource, station: x.station, units: x.units, hold: false } : null;
      if (sale === null || !def.haul.goods.includes(sale.resource) || !at(sale.station)) continue;
      const netted = Math.min(sale.units, haul.bought[sale.resource] ?? 0);
      const units = sale.units - netted;
      if (netted > 0) haul = { ...haul, bought: addUnits(haul.bought, { [sale.resource]: netted }, -1) };
      if (units === 0) continue;
      const value = units * (content.resources.get(sale.resource)?.referencePrice ?? 0);
      haul = { ...haul, units: haul.units + units, value: haul.value + value };
      events.push({ type: 'HaulDelivered', expedition: e.id, resource: sale.resource, units, value });
      if (sale.hold) arrived = true;
    }
    if (haul === e.haul) continue;
    e = { ...e, haul };
    s = withExpedition(s, e);
    // Arrival: a delivery from your own hold pays the escort what is left in escrow.
    if (arrived && e.escort !== null) {
      events.push({ type: 'EscrowSettled', expedition: e.id, paid: e.escort.escrow, refunded: 0, reason: 'delivered' });
      e = { ...e, escort: null };
      s = withExpedition({ ...s, flags: { ...s.flags, [`escort.settled.${e.id}`]: true } }, e);
    }
    // Checkpoints, each once (progress never goes back).
    while (e.haul.checkpoint < def.haul.checkpoints.length && def.haul.checkpoints[e.haul.checkpoint]!.units <= e.haul.units) {
      const cp = def.haul.checkpoints[e.haul.checkpoint]!;
      e = { ...e, haul: { ...e.haul, checkpoint: e.haul.checkpoint + 1 } };
      s = withExpedition(s, e);
      events.push({ type: 'HaulCheckpoint', expedition: e.id, checkpoint: e.haul.checkpoint, text: cp.text });
      s = applyEffects(content, s, cp.effects, events);
      e = expeditionOf(s, e.id)!;
    }
    if (e.status === 'launched' && (e.haul.units >= def.haul.units || e.haul.value >= def.haul.value)) s = completeExpedition(s, e.id, events);
  }
  return s;
}

// ---------- The tick ----------

/**
 * One tick of expeditions: the clock and its timed events, coolant venting an overheat, the escort wing in
 * formation (covered fire and bands burn it; shields recharge; a lost ship refunds its share). After combat.
 */
export function stepExpeditions(content: Content, state: GameState, events: GameEvent[]): GameState {
  if (state.expeditions.length === 0) return state;
  let s = state;
  for (const original of state.expeditions) {
    const def = content.expeditions.get(original.id);
    if (!def) continue;
    let e = expeditionOf(s, original.id)!;
    if (onExpedition(content, s, e)) {
      e = { ...e, elapsed: e.elapsed + 1 };
      s = withExpedition(s, e);
      while (e.fired < def.events.length && e.elapsed >= def.events[e.fired]!.atSeconds * SIM_HZ) {
        const ev = def.events[e.fired]!;
        e = { ...e, fired: e.fired + 1 };
        s = withExpedition(s, e);
        events.push({ type: 'ExpeditionEvent', expedition: e.id, index: e.fired - 1, text: ev.text });
        s = applyEffects(content, s, ev.effects, events);
        e = expeditionOf(s, e.id)!;
      }
      // Coolant vents an overheat at once (the lockout this tick never bites).
      if (def.coolant !== null && s.systems.overheatedTick === s.tick && (s.cargo[def.coolant.resource] ?? 0) >= def.coolant.units) {
        const resume = content.combat.heat.resumeBelow * 1000;
        s = { ...s, cargo: addUnits(s.cargo, { [def.coolant.resource]: def.coolant.units }, -1), systems: { ...s.systems, heat: Math.max(0, resume - 1000), overheatedTick: null } };
        events.push({ type: 'CoolantVented', expedition: e.id, units: def.coolant.units }, { type: 'HeatRecovered' });
      }
    }
    if (e.escort !== null) s = stepEscort(content, s, e, events);
  }
  return s;
}

function stepEscort(content: Content, state: GameState, e: ExpeditionState, events: GameEvent[]): GameState {
  const escort = e.escort!;
  const offer = content.expeditions.get(e.id)!.escorts.find((o) => o.id === escort.offer)!;
  const covered = new Map<string, number>();
  for (const x of events) if (x.type === 'EscortCovered') covered.set(x.ship, (covered.get(x.ship) ?? 0) + x.damage);
  let s = state;
  let escrow = escort.escrow;
  let lost = escort.lost;
  const quarry = escortQuarry(content, s);
  const ships: EscortShipState[] = [];
  escort.ships.forEach((ship, i) => {
    const slot = formationSlot(s, i, escort.ships.length);
    let { hull, shield, lastHitTick } = ship;
    let burn = covered.get(ship.id) ?? 0;
    if (s.dockedAt === null) {
      const band = bandAt(content, s.sectorId, s.tick, slot.x, slot.y);
      if (band !== null) burn += bandBurn(band);
    }
    if (burn > 0) {
      const fromShield = Math.min(shield, burn);
      shield -= fromShield;
      hull = Math.max(0, hull - (burn - fromShield));
      lastHitTick = s.tick;
      if (s.tick % 10 === 0 || hull === 0) events.push({ type: 'EscortHit', ship: ship.id, shield: fromShield, hull: burn - fromShield });
    } else if (s.tick - lastHitTick >= ESCORT_RECHARGE_DELAY) {
      // Masterplan §9: shields regenerate at 4% of max per second after 5 seconds without incoming damage.
      shield = Math.min(offer.shield * 1000, shield + Math.ceil((offer.shield * 1000 * 40) / 1000 / SIM_HZ));
    }
    if (hull <= 0) {
      const refund = Math.min(offer.escrowPerShip, escrow, MAX_CREDITS - s.credits);
      escrow -= Math.min(offer.escrowPerShip, escrow);
      lost += 1;
      s = { ...s, credits: s.credits + refund };
      events.push({ type: 'EscortLost', expedition: e.id, ship: ship.id, refund });
      return;
    }
    // Docked, it sits in its berth at the formation heading; out here it turns to bring its guns to bear.
    const heading = s.dockedAt === null ? escortHeading(content, offer, { x: slot.x, y: slot.y, heading: ship.heading }, slot.heading, quarry) : slot.heading;
    ships.push({ ...ship, x: slot.x, y: slot.y, heading, hull, shield, lastHitTick });
  });
  if (ships.length === 0) {
    events.push({ type: 'EscrowSettled', expedition: e.id, paid: 0, refunded: 0, reason: 'wiped-out' });
    return withExpedition(s, { ...expeditionOf(s, e.id)!, escort: null });
  }
  return withExpedition(s, { ...expeditionOf(s, e.id)!, escort: { ...escort, ships, escrow, lost } });
}
