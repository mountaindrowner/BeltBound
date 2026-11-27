import { checkFit, distanceToAsteroidSurface, miningBlocker, miningBlockerText, sectorOf } from '../domain/commands.ts';
import type { Content, ModuleDef } from '../domain/content-types.ts';
import { quoteBuy, quoteSell } from '../domain/market.ts';
import { cargoUsed, type GameState } from '../domain/state.ts';
import { evaluateFit, shipStats, type ShipStats } from '../domain/stats.ts';

/** Read-only views for the UI. The UI never recomputes game rules itself. */

export interface HudView {
  readonly credits: number;
  readonly cargoUsed: number;
  readonly cargoCapacity: number;
  readonly objective: string;
  readonly tutorialDone: boolean;
  readonly docked: boolean;
  readonly inDialogue: boolean;
}

export function selectHud(content: Content, state: GameState): HudView {
  const stats = shipStats(content, state);
  const last = content.tutorialSteps.length - 1;
  return {
    credits: state.credits,
    cargoUsed: cargoUsed(state.cargo),
    cargoCapacity: stats.cargoCapacity,
    objective: content.tutorialSteps[state.tutorial.step]!.text,
    tutorialDone: state.tutorial.step >= last,
    docked: state.dockedAt !== null,
    inDialogue: state.dialogue !== null,
  };
}

export type ContextAction =
  | { readonly kind: 'none' }
  | { readonly kind: 'mine' | 'stop' | 'dock' | 'talk'; readonly label: string; readonly enabled: boolean; readonly reason: string };

export interface TargetView {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
  readonly distance: number;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly action: ContextAction;
}

export function selectTarget(content: Content, state: GameState): TargetView | null {
  if (state.target === null || state.dockedAt !== null) return null;
  const sector = sectorOf(content, state);
  const stats = shipStats(content, state);

  const asteroid = state.asteroids.find((a) => a.id === state.target);
  if (asteroid) {
    const resource = content.resources.get(asteroid.resource)!;
    const surface = distanceToAsteroidSurface(state, asteroid.id)!;
    const distance = Math.max(0, Math.round(surface));
    // Yield is readable up close, or from afar with a survey scanner.
    const known = surface <= sector.miningRange || surface <= stats.scanRange;
    const detail = known ? `${resource.name} · ${asteroid.remaining} left` : `${resource.name} · yield unknown`;
    let action: ContextAction;
    if (state.mining.active) action = { kind: 'stop', label: 'STOP', enabled: true, reason: 'Mining' };
    else {
      const blocker = miningBlocker(content, state);
      action = { kind: 'mine', label: 'MINE', enabled: blocker === null, reason: blocker === null ? 'In range' : miningBlockerText(blocker) };
    }
    return { id: asteroid.id, name: 'Asteroid', detail, distance, x: asteroid.x, y: asteroid.y, radius: asteroid.radius, action };
  }

  const station = sector.stations.find((s) => s.id === state.target);
  if (station) {
    const d = Math.hypot(state.ship.x - station.x, state.ship.y - station.y);
    const inRange = d <= station.dockRadius;
    return {
      id: station.id, name: station.name, detail: 'Station · trade and workshop', distance: Math.max(0, Math.round(d - station.dockRadius)), x: station.x, y: station.y, radius: station.collisionRadius,
      action: { kind: 'dock', label: 'DOCK', enabled: inRange, reason: inRange ? 'In range' : 'Fly closer' },
    };
  }

  const contact = sector.contacts.find((c) => c.id === state.target);
  if (contact) {
    const d = Math.hypot(state.ship.x - contact.x, state.ship.y - contact.y);
    const inRange = d <= contact.talkRadius;
    return {
      id: contact.id, name: contact.name, detail: state.flags[`dialogue.done.${contact.dialogue}`] ? 'Klykk escort · eating' : 'Klykk escort · signalling', distance: Math.max(0, Math.round(d - contact.talkRadius)), x: contact.x, y: contact.y, radius: contact.collisionRadius,
      action: { kind: 'talk', label: 'TALK', enabled: inRange, reason: inRange ? 'In range' : 'Fly closer' },
    };
  }
  return null;
}

export interface TradeRow {
  readonly resource: string;
  readonly name: string;
  readonly held: number;
  readonly stock: number;
  readonly unitSell: number;
  readonly unitBuy: number;
  /** Exact credits for selling everything held of this resource. */
  readonly sellAllTotal: number;
  readonly buyUnits: number;
  readonly buyTotal: number;
  readonly buyBlocked: string | null;
}

export interface TradeView {
  readonly station: string;
  readonly quoteVersion: number;
  readonly rows: readonly TradeRow[];
  readonly sellEverythingUnits: number;
  readonly sellEverythingTotal: number;
}

export const BUY_BATCH = 5;

export function selectTrade(content: Content, state: GameState): TradeView | null {
  const station = sectorOf(content, state).stations.find((s) => s.id === state.dockedAt);
  if (!station) return null;
  const market = state.markets[station.id]!;
  const space = shipStats(content, state).cargoCapacity - cargoUsed(state.cargo);
  let allUnits = 0;
  let allTotal = 0;
  const rows = Object.entries(station.market).map(([id, entry]): TradeRow => {
    const def = content.resources.get(id)!;
    const live = { target: entry.target, stock: market.stock[id] ?? 0 };
    const held = state.cargo[id] ?? 0;
    const sellAll = quoteSell(def, live, held).total;
    if (!def.protected) {
      allUnits += held;
      allTotal += sellAll;
    }
    const buy = quoteBuy(def, live, BUY_BATCH);
    const buyBlocked = buy.units < BUY_BATCH ? 'Out of stock' : buy.total > state.credits ? 'Not enough credits' : space < BUY_BATCH ? 'No cargo space' : null;
    return { resource: id, name: def.name, held, stock: live.stock, unitSell: quoteSell(def, live, 1).total, unitBuy: quoteBuy(def, live, 1).total, sellAllTotal: sellAll, buyUnits: BUY_BATCH, buyTotal: buy.total, buyBlocked };
  });
  return { station: station.name, quoteVersion: market.version, rows, sellEverythingUnits: allUnits, sellEverythingTotal: allTotal };
}

export interface ModuleOffer {
  readonly module: ModuleDef;
  /** Owned instance ready to fit, or null when it must be bought first. */
  readonly instance: string | null;
  readonly effects: string;
  /** Stat changes versus the current fit, as signed text (never colour alone). */
  readonly delta: string;
  readonly blocked: string | null;
}

export interface SlotView {
  readonly slot: string;
  readonly type: string;
  readonly fitted: ModuleDef | null;
  readonly removeBlocked: string | null;
  readonly offers: readonly ModuleOffer[];
}

export interface WorkshopView {
  readonly fitVersion: number;
  readonly stats: ShipStats;
  readonly credits: number;
  readonly slots: readonly SlotView[];
}

function describeEffects(m: ModuleDef): string {
  const parts: string[] = [];
  if (m.effects.miningRateMilli) parts.push(`mines ${(m.effects.miningRateMilli / 1000).toFixed(1)}/s`);
  if (m.effects.cargo) parts.push(`${m.effects.cargo > 0 ? '+' : ''}${m.effects.cargo} cargo`);
  if (m.effects.speedPercent) parts.push(`${m.effects.speedPercent > 0 ? '+' : ''}${m.effects.speedPercent}% speed`);
  if (m.effects.scanRange) parts.push(`scan ${m.effects.scanRange}`);
  parts.push(`power ${m.power}`);
  return parts.join(' · ');
}

function describeDelta(before: ShipStats, after: ShipStats): string {
  const sign = (n: number): string => (n > 0 ? `+${n}` : String(n));
  const parts: string[] = [];
  if (after.cargoCapacity !== before.cargoCapacity) parts.push(`cargo ${sign(after.cargoCapacity - before.cargoCapacity)}`);
  if (after.miningRateMilli !== before.miningRateMilli) parts.push(`mining ${sign((after.miningRateMilli - before.miningRateMilli) / 1000)}/s`);
  if (after.speedPercent !== before.speedPercent) parts.push(`speed ${sign(after.speedPercent - before.speedPercent)}%`);
  if (after.scanRange !== before.scanRange) parts.push(`scan ${sign(after.scanRange - before.scanRange)}`);
  parts.push(`power ${after.powerUsed}/${after.powerBudget}`);
  return parts.join(' · ');
}

export function selectWorkshop(content: Content, state: GameState): WorkshopView | null {
  const station = sectorOf(content, state).stations.find((s) => s.id === state.dockedAt);
  if (!station) return null;
  const hull = content.hulls.get(state.hullId)!;
  const stats = shipStats(content, state);
  const fittedInstances = new Set(Object.values(state.fit));
  const spare = Object.entries(state.modules).filter(([instance]) => !fittedInstances.has(instance));

  const slots = hull.slots.map((slot): SlotView => {
    const current = state.fit[slot.id];
    const fitted = current === undefined ? null : content.modules.get(state.modules[current]!)!;
    const without = Object.fromEntries(Object.entries(state.fit).filter(([s]) => s !== slot.id));
    const removeCheck = fitted ? checkFit(content, state, without) : null;
    const offers: ModuleOffer[] = [];
    const seen = new Set<string>();
    const consider = (module: ModuleDef, instance: string | null): void => {
      if (module.slotType !== slot.type || seen.has(module.id) || module.id === fitted?.id) return;
      seen.add(module.id);
      // Dry run with the same evaluator and validation the real command uses.
      const trialIds = [...Object.values(without).map((i) => state.modules[i]!), module.id];
      const after = evaluateFit(content, state.hullId, trialIds);
      let blocked: string | null = null;
      if (after.powerUsed > after.powerBudget) blocked = `Power deficit: needs ${after.powerUsed}/${after.powerBudget}`;
      else if (cargoUsed(state.cargo) > after.cargoCapacity) blocked = 'Hold would overflow';
      else if (instance === null && module.price > state.credits) blocked = `Needs ${module.price} Cr`;
      offers.push({ module, instance, effects: describeEffects(module), delta: describeDelta(stats, after), blocked });
    };
    for (const [instance, defId] of spare) consider(content.modules.get(defId)!, instance);
    for (const id of station.moduleShop) consider(content.modules.get(id)!, null);
    return { slot: slot.id, type: slot.type, fitted, removeBlocked: removeCheck && !removeCheck.ok ? removeCheck.detail : null, offers };
  });
  return { fitVersion: state.fitVersion, stats, credits: state.credits, slots };
}

export interface DialogueView {
  readonly dialogue: string;
  readonly node: string;
  readonly speaker: string;
  readonly text: string;
  readonly choices: readonly { readonly id: string; readonly text: string }[];
}

export function selectDialogue(content: Content, state: GameState): DialogueView | null {
  if (state.dialogue === null) return null;
  const node = content.dialogues.get(state.dialogue.id)!.nodes[state.dialogue.node]!;
  return { dialogue: state.dialogue.id, node: state.dialogue.node, speaker: node.speaker, text: node.text, choices: node.choices.map((c) => ({ id: c.id, text: c.text })) };
}

/** Entity under a world-space tap, preferring the closest. */
export function pickEntity(content: Content, state: GameState, x: number, y: number, slop: number): string | null {
  const sector = sectorOf(content, state);
  const candidates = [
    ...state.asteroids.filter((a) => a.remaining > 0).map((a) => ({ id: a.id, x: a.x, y: a.y, r: a.radius })),
    ...sector.stations.map((s) => ({ id: s.id, x: s.x, y: s.y, r: s.collisionRadius })),
    ...sector.contacts.map((c) => ({ id: c.id, x: c.x, y: c.y, r: c.collisionRadius })),
  ];
  let best: string | null = null;
  let bestD = Infinity;
  for (const c of candidates) {
    const d = Math.hypot(c.x - x, c.y - y) - c.r;
    if (d <= slop && d < bestD) {
      bestD = d;
      best = c.id;
    }
  }
  return best;
}
