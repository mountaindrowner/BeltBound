import type { Content, HullDef, HullSlotDef } from '../domain/content-types.ts';
import { hullOf } from '../domain/extra-spots.ts';
import { evaluateFit } from '../domain/stats.ts';
import type { ModuleOffer, StatCell } from './selectors.ts';

/**
 * What the Workshop's ship view and the Hangar's showroom say and measure (M6-UI-STATION, docs/design/station-menus):
 * plain names for the spots on a hull, a share for each stat's bar, one short line per part, what is short when a part
 * is refused, a role for every hull, and a ship's guns, cutters and hold at a glance. Every number is the simulation's
 * own (`evaluateFit`); nothing here changes the game. Words: narrative/passes/2026-12-24-station-menus.md (candidate).
 */

const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');

// ---------- Spots ----------

const GUN: Readonly<Record<string, string>> = { fixed: 'Nose gun', port: 'Left gun', starboard: 'Right gun', turret: 'Top gun', main: 'Main gun' };
/** Where an extra spot is, for its heading ("Extra spot, right side"). */
export const SPOT_SIDE: Readonly<Record<string, string>> = { fixed: 'nose', port: 'left side', starboard: 'right side', turret: 'on top' };

function baseName(slot: HullSlotDef): string {
  if (slot.type === 'mining') return 'Cutter';
  if (slot.type === 'weapon') return GUN[slot.mount ?? 'fixed'] ?? 'Gun';
  return slot.type === 'sigil' ? 'Sigil socket' : 'Inside bay';
}

/**
 * A plain name for each slot of a hull (with its opened spots): "Right gun, front", "Cutter, left", "Inside bay 2". Two
 * of a kind say how they lie (front and back, or left and right); three and more are numbered from the front.
 */
export function spotNames(hull: Pick<HullDef, 'slots'>): ReadonlyMap<string, string> {
  const groups = new Map<string, HullSlotDef[]>();
  for (const s of hull.slots) groups.set(baseName(s), [...(groups.get(baseName(s)) ?? []), s]);
  const out = new Map<string, string>();
  for (const [name, slots] of groups) {
    if (slots.length === 1) {
      out.set(slots[0]!.id, name);
      continue;
    }
    if (slots.some((s) => s.at === undefined)) {
      slots.forEach((s, i) => out.set(s.id, `${name} ${i + 1}`));
      continue;
    }
    if (slots.length === 2) {
      const [a, b] = slots as [HullSlotDef, HullSlotDef];
      const dx = b.at![0] - a.at![0];
      const dy = b.at![1] - a.at![1];
      const across = Math.abs(dx) > Math.abs(dy);
      const first = (across ? dx : dy) >= 0;
      const words = across ? ['left', 'right'] : ['front', 'back'];
      out.set(a.id, `${name}, ${first ? words[0]! : words[1]!}`);
      out.set(b.id, `${name}, ${first ? words[1]! : words[0]!}`);
      continue;
    }
    [...slots].sort((p, q) => p.at![1] - q.at![1] || p.at![0] - q.at![0]).forEach((s, i) => out.set(s.id, `${name} ${i + 1}`));
  }
  return out;
}

// ---------- Stats ----------

export interface StatBar {
  readonly label: string;
  /** What to print: "250", "120/250" when damaged, "34/s", "12/40". */
  readonly now: string;
  /** With a part chosen that changes it: what it is today. */
  readonly was: string | null;
  readonly trend: 'up' | 'down' | null;
  /** A short second line (what heat lets the guns keep up). */
  readonly note: string | null;
  /** 0..1 of the bar's length, today and with the part chosen. */
  readonly from: number;
  readonly to: number;
}

const tops = new WeakMap<object, Map<string, Readonly<Record<string, number>>>>();

/** How long each bar can get on this hull: room for the best guns in every weapon spot, a doubled hold, and so on. */
export function statTops(content: Content, hullId: string): Readonly<Record<string, number>> {
  let byHull = tops.get(content);
  if (byHull === undefined) tops.set(content, (byHull = new Map()));
  const had = byHull.get(hullId);
  if (had !== undefined) return had;
  const hull = content.hulls.get(hullId)!;
  const guns = hull.slots.filter((s) => s.type === 'weapon');
  const best = guns.length === 0 ? 0 : Math.max(0, ...[...content.modules.values()].filter((m) => m.effects.weapon !== undefined).map((m) => evaluateFit(content, hullId, [m.id], [guns[0]!.id]).weaponDps));
  const top = { Hull: hull.base.hull * 1.5, Arcshell: Math.max(80, hull.base.shield * 2), Damage: Math.max(40, best * guns.length), Speed: 150, Cargo: hull.base.cargo * 2 + 20 };
  byHull.set(hullId, top);
  return top;
}

const first = (value: string): number => Number(/-?[\d,]+(?:\.\d+)?/.exec(value)?.[0]?.replaceAll(',', '') ?? 0);
/** "250/250" reads as "250"; a damaged hull keeps "120/250", and power its budget. */
const short = (label: string, value: string): string => {
  const [a, b] = value.split('/');
  return label !== 'Power' && b !== undefined && a === b ? a! : value;
};

/** The six stats as bars, from the selector's cells (today's, or a part's preview). */
export function statBars(content: Content, hullId: string, cells: readonly StatCell[]): StatBar[] {
  const top = statTops(content, hullId);
  const share = (label: string, value: string): number => {
    const max = label === 'Power' ? Number(value.split('/')[1] ?? 0) : (top[label] ?? 1);
    return max <= 0 ? 0 : Math.max(0, Math.min(1, first(value) / max));
  };
  return cells.map((c) => {
    const over = c.label === 'Power' && first(c.value) > Number(c.value.split('/')[1] ?? 0);
    return {
      label: c.label,
      now: short(c.label, c.value),
      // "16→18/s", "28→32/72": the unit once, so a phone's narrow column holds both numbers.
      was: c.was === undefined ? null : short(c.label, c.was).replace(/\/.*$/, ''),
      trend: over ? 'down' : (c.trend ?? null),
      note: c.note ?? null,
      from: share(c.label, c.was ?? c.value),
      to: share(c.label, c.value),
    };
  });
}

// ---------- Parts ----------

/**
 * What a part changes, in a few words for its row: "+12 damage, −5% speed" from the offer's signed changes ("damage +12
 * · speed -5% · power 14/40"). The power draw is in the bars and sustained fire is under Details, so the first two
 * other changes are enough here. `down` when every change shown is a loss.
 */
export function partLine(delta: string, limit = 2): { readonly text: string; readonly down: boolean } {
  const parts = delta.split(' · ').flatMap((p) => {
    const m = /^(.+?) ([+-])([\d.,]+)(%|\/s)?( .*)?$/.exec(p.trim());
    return m === null || m[1] === 'power' || m[1] === 'sustained' ? [] : [{ text: `${m[2] === '-' ? '−' : '+'}${m[3]!}${m[4] === '%' ? '%' : ''} ${m[1]!}`, down: m[2] === '-' }];
  });
  const shown = parts.slice(0, limit);
  return { text: shown.map((p) => p.text).join(', '), down: shown.length > 0 && shown.every((p) => p.down) };
}

/** The first sentence of a longer text. */
export const firstSentence = (text: string): string => /^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text;

/** Why a part, a hull or a repair is refused, loudly: the button's few words, the message, and whether it is money. */
export interface Refusal {
  readonly label: string;
  readonly text: string;
  readonly money: boolean;
}

export const STATION_WORDS = {
  shortBy: (n: number): string => `${fmt(n)} Cr short`,
  noMoney: (n: number): string => `Not enough credits: ${fmt(n)} Cr short`,
  morePower: (n: number): string => `Needs ${fmt(n)} more power`,
  noPower: (n: number): string => `Not enough power: needs ${fmt(n)} more`,
  holdFull: 'Hold too full',
  holdText: 'Sell some cargo first. It would not fit.',
  wontFit: 'Can’t fit this',
  buyFit: (price: number): string => `Buy & fit · ${fmt(price)}`,
  fit: 'Fit it',
  takeOff: 'Take it off',
  onShip: 'On the ship now',
  fitted: 'FITTED',
  installed: 'INSTALLED',
  yours: 'YOURS',
  pick: 'Pick a part to see it on your ship.',
  nothing: 'This yard has nothing else for this spot.',
  numbers: 'All numbers',
  practice: 'Practice fight',
  details: 'Details',
  tryIt: 'Try it',
  wontOpen: 'Can’t open this',
  undo: 'Undo last fit',
  locker: (name: string): string => `${name} is in your locker`,
  extraSpot: (side: string): string => `Extra spot, ${side}`,
  extraShort: 'Extra spot, locked',
  // The Hangar.
  mine: (n: number): string => `Yours ${n}`,
  sale: 'For sale',
  fly: 'Fly this ship',
  flying: 'FLYING',
  openWorkshop: 'Open in Workshop',
  buy: (price: number): string => `Buy · ${fmt(price)}`,
  notSold: 'Not for sale',
  none: 'None',
  noCutter: 'Can’t mine',
  // The second ship's line is content's `lesson.hangar`, word for word (so his voice clip fits it).
  secondShip: 'Your second ship waits in the Hangar. Fly it, or hire a captain to send it on jobs.',
  newShip: (name: string): string => `Your ${name} waits in the Hangar. Fly it?`,
  nowFlying: (name: string): string => `You’re flying the ${name}`,
  working: 'WORKING',
  noSale: 'Locked',
  cantFly: 'Can’t fly it now',
  cantBuy: 'Can’t buy it now',
  sellFirst: 'Sell cargo first',
  gunNone: 'no guns',
  cutterNone: 'can’t mine',
  crewShort: 'More',
  aboutShort: 'More',
  command: (used: number, total: number): string => `Command points: ${used} of ${total} used`,
  of: (fitted: number, spots: number): string => `${fitted} of ${spots}`,
  guns: (n: number, owned: boolean): string => (owned ? (n === 1 ? 'gun' : 'guns') : n === 1 ? 'gun spot' : 'gun spots'),
  cutters: (n: number, owned: boolean): string => (owned ? (n === 1 ? 'cutter' : 'cutters') : n === 1 ? 'cutter spot' : 'cutter spots'),
  cargo: 'cargo',
  versus: (name: string): string => `Gold mark: your ${name}`,
  shipSale: 'Ships for sale',
  shipMine: 'Your ships',
  list: 'Which ships',
  filter: 'Filter hulls by role',
  about: 'About this ship',
  crew: 'Captain, paint and sale',
  flyNow: 'Fly it now',
  later: 'Later',
  smallHold: (name: string, cargo: number): string => `Sell cargo first: the ${name} holds ${fmt(cargo)}`,
  comesEmpty: 'Comes empty. Fit it from your locker or the Workshop.',
  ownFit: 'Each ship keeps its own fit and damage. Parts come from one shared locker.',
} as const;

/** What is short when an offer is blocked, or null when it can be bought and fitted. */
export function offerRefusal(offer: Pick<ModuleOffer, 'blocked' | 'short'>): Refusal | null {
  if (offer.blocked === null) return null;
  const W = STATION_WORDS;
  switch (offer.short?.kind) {
    case 'credits':
      return { label: W.shortBy(offer.short.by), text: W.noMoney(offer.short.by), money: true };
    case 'power':
      return { label: W.morePower(offer.short.by), text: W.noPower(offer.short.by), money: false };
    case 'hold':
      return { label: W.holdFull, text: W.holdText, money: false };
    default:
      return { label: W.wontFit, text: offer.blocked, money: false };
  }
}

// ---------- The showroom ----------

/**
 * What each hull is for, in two or three words (owner: "is not a mining ship. But does it have a gun?"). Candidate
 * words from the hulls' own descriptions (content/hulls.json); tests/integration/station-views.test.ts holds one for
 * every hull.
 */
export const HULL_JOB: Readonly<Record<string, string>> = {
  'hull.union.kestrel': 'Survey miner',
  'hull.vela.needle': 'Light fighter',
  'hull.ragline.jackal': 'Salvage raider',
  'hull.vela.pipit': 'Courier',
  'hull.union.burro': 'Cargo skiff',
  'hull.union.mole': 'Prospector',
  'hull.vela.lantern': 'Survey ship',
  'hull.union.mule': 'Freighter',
  'hull.ragline.sifter': 'Salvager',
  'hull.union.dredger': 'Deep miner',
  'hull.klykk.atlas': 'Heavy hauler',
  'hull.tessel.osprey': 'Drone tender',
  'hull.union.hammerhead': 'Industrial cutter',
  'hull.glubbi.hearth': 'Mobile refinery',
  'hull.union.titan': 'Bulk excavator',
  'hull.ragline.shade': 'Blockade runner',
  'hull.helix.wasp': 'Interceptor',
  'hull.helix.tern': 'Escort corvette',
  'hull.klykk.vow': 'Contract escort',
  'hull.helix.specter': 'Stealth frigate',
  'hull.pelagi.manta': 'Scout',
  'hull.helix.bastion': 'Defence frigate',
  'hull.vela.nomad': 'Expedition cruiser',
  'hull.ragline.chimera': 'Monster hunter',
  'hull.meridian.reliquary': 'Science ship',
  'hull.helix.leviathan': 'Battlecruiser',
  'hull.union.forge-ark': 'Mobile factory',
  'hull.tessel.mothership': 'Drone carrier',
  'hull.helix.dominion': 'Dreadnought',
  'hull.union.worldbreaker': 'Excavation capital',
  'hull.meridian.meridian-one': 'Flagship',
  'hull.ragline.gnat': 'Swarm skiff',
  'hull.morrow.murmur': 'Quiet scout',
  'hull.quor.bell': 'Resonance miner',
};

export interface ShowroomShip {
  readonly job: string;
  readonly guns: { readonly fitted: number; readonly spots: number };
  readonly cutters: { readonly fitted: number; readonly spots: number };
  readonly cargo: number;
  readonly hull: number;
  readonly shield: number;
  readonly speed: number;
  readonly power: number;
}

/** A ship as the showroom shows it: `fit` by slot to module id (empty for a hull on the shelf), with its opened spots. */
export function showroomShip(content: Content, hullId: string, fit: Readonly<Record<string, string>> = {}, openedSpots: readonly string[] = []): ShowroomShip {
  const hull = hullOf(content, hullId, openedSpots);
  const stats = evaluateFit(content, hullId, Object.values(fit), Object.keys(fit), openedSpots);
  const spots = (type: string): number => hull.slots.filter((s) => s.type === type).length;
  const fitted = (type: string): number => Object.values(fit).filter((m) => content.modules.get(m)?.slotType === type).length;
  return {
    job: HULL_JOB[hullId] ?? hull.role,
    guns: { fitted: fitted('weapon'), spots: spots('weapon') },
    cutters: { fitted: fitted('mining'), spots: spots('mining') },
    cargo: stats.cargoCapacity,
    hull: stats.hullMax,
    shield: stats.shieldMax,
    speed: Math.round(stats.maxSpeed),
    power: stats.powerBudget,
  };
}

export interface VersusRow {
  readonly key: 'hull' | 'shield' | 'speed' | 'power';
  readonly label: string;
  readonly value: number;
  /** This ship's number less the flown ship's; null for the flown ship itself. */
  readonly diff: number | null;
  /** The bar and the flown ship's tick, 0..1 of the longer of the two. */
  readonly share: number;
  readonly tick: number;
}

/** A ship against the one you fly: each bar runs to the longer of the two, so the tick always reads. */
export function versus(ship: ShowroomShip, flown: ShowroomShip, same: boolean): VersusRow[] {
  const rows = [['hull', 'Hull'], ['shield', 'Arcshell'], ['speed', 'Speed'], ['power', 'Power']] as const;
  return rows.map(([key, label]) => {
    const top = Math.max(1, ship[key], flown[key]) * 1.05;
    return { key, label, value: ship[key], diff: same ? null : ship[key] - flown[key], share: ship[key] / top, tick: flown[key] / top };
  });
}
