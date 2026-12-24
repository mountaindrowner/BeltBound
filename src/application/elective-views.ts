import type { Content, ElectiveDef, HullClass } from '../domain/content-types.ts';
import type { Game } from './game.ts';
import { liveryKnown, setLivery } from '../domain/cosmetics.ts';
import { boardElectives, CHARTER_HOME, conditionsOffered, ELECTIVE_CONDITIONS, electiveQuote as quoteRun, electiveRunView, type ElectiveBlocker, type ElectiveQuote as E1bQuote } from '../domain/electives.ts';
import { moduleQuote } from '../domain/shipyard.ts';
import { STANDARD_LIVERY, type ColonyState, type ElectiveCondition, type GameState } from '../domain/state.ts';
import { shipStats } from '../domain/stats.ts';
import { allStations, knownPrices } from '../domain/trade.ts';
import { liveryName } from './charter-views.ts';
import { seenAgo } from './selectors.ts';

/**
 * Views for ticket U2 (M8-ENDGAME-UI-BOARD; docs/design/endgame-side-quests-2026-12.md §4.2, §4.3, §4.5, §3.7, §10):
 * the Station > Charter board (electives with a tier, an option and conditions, priced before the start), the run's
 * HUD box, the Hangar's livery picker, the Market's price history and the yard's module plans. Read only: every
 * function takes state and returns words and numbers; nothing here changes the game. Each number comes from the rule's
 * own function (`moduleQuote`, `setLivery` as a dry run, `knownPrices`, `electiveQuote`).
 *
 * Words: `narrative/passes/2026-12-24-endgame-late-words.md` ("Tiers, conditions and refusals", "Legacy plans",
 * liveries) verbatim; the rest (marked CANDIDATE below) written for U2 and listed in DECISIONS (M8-ENDGAME U2).
 */

// ---------------------------------------------------------------------------------------------------------------
// E1b binding: every rule is E1b's (src/domain/electives.ts): the listing (`boardElectives`), the conditions offered
// (`conditionsOffered`), the quote and its refusal (`electiveQuote`, the pay StartElective's win pays) and the run's
// view (`electiveRunView`). This file only words them (W1's table) and lays them out.
// ---------------------------------------------------------------------------------------------------------------

export { ELECTIVE_CONDITIONS };

/** Dock Nine's board lists every elective (§4.1; E1b's `CHARTER_HOME`). */
export const ALL_ELECTIVES_BOARD = CHARTER_HOME;

/**
 * W1 wrote two lines per elective that §9's `ElectiveDef` has no field for yet: the board's one line (`board`) and
 * why it is not open (`lockedText`, Two Fronts'). Read when content carries them (a proposal for B2, DECISIONS U2).
 */
type Worded = ElectiveDef & { readonly board?: string | null; readonly lockedText?: string | null };
const worded = (def: ElectiveDef): Worded => def as Worded;

/** What the player picks before a run (StartElective's fields without the id). */
export interface ElectiveChoice {
  readonly elective: string;
  readonly tier: number;
  readonly option: string | null;
  readonly conditions: readonly ElectiveCondition[];
}

/** E1b's quote with the low-cost limit at this tier and its refusal in W1's words. */
export interface ElectiveQuote extends E1bQuote {
  readonly lowCostLimit: number;
  /** The refusal, worded (`text` is W1's sentence; `code` is E1b's). */
  readonly blocker: ElectiveBlocker | null;
}

const claimed = (state: GameState, site: string): boolean => state.colonies.some((c) => c.site === site);

/** The reason after W1's "Not open yet: " for an `elective-locked` refusal (words only; E1b decided it). */
function lockedWords(state: GameState, def: ElectiveDef, detail: string): string {
  const claimsShort = state.colonies.length < def.requires.claims;
  const flagsSet = def.requires.flags.every((f) => state.flags[f] === true);
  // CANDIDATE words (U2). E1b's order: the board, the flags, the claims.
  if (state.dockedAt === null || (state.dockedAt !== CHARTER_HOME && !def.boards.includes(state.dockedAt))) return 'pick it at its station board or at Dock Nine';
  if (!flagsSet) return 'its part of the story is still ahead';
  if (claimsShort) return worded(def).lockedText ?? `it needs ${def.requires.claims} claims, and you hold ${state.colonies.length}`;
  return detail;
}

/** E1b's refusal in W1's words (the choice tells apart the three `elective-condition` cases). */
function wordedBlocker(state: GameState, def: ElectiveDef, choice: ElectiveChoice, b: ElectiveBlocker | null): ElectiveBlocker | null {
  if (b === null) return null;
  if (b.code === 'elective-locked') return { code: b.code, text: REFUSAL_WORDS['elective-locked']!.replace('{reason}', lockedWords(state, def, b.text)) };
  if (b.code === 'elective-condition') {
    if (new Set(choice.conditions).size !== choice.conditions.length) return b;
    const offered = conditionsOffered(def);
    // CANDIDATE words (U2): the board moves the pick to tier 5 itself, so this shows only to a hand-made choice.
    if (choice.conditions.every((c) => offered.includes(c)) && choice.conditions.includes('max-threat')) return { code: b.code, text: 'Maximum threat runs at tier 5.' };
    return { code: b.code, text: REFUSAL_WORDS['elective-condition']! };
  }
  return { code: b.code, text: REFUSAL_WORDS[b.code] ?? b.text };
}

/**
 * The pay for a choice and why it cannot start: E1b's `electiveQuote` (the pay a win with every condition kept
 * gives), its refusal in W1's words, and the low-cost limit at this tier. Null for an unknown elective or a tier off
 * 1 to 5 (the board never offers one).
 */
export function electiveQuote(content: Content, state: GameState, choice: ElectiveChoice): ElectiveQuote | null {
  const def = content.electives.get(choice.elective);
  const q = quoteRun(content, state, choice.elective, choice.tier, choice.option, choice.conditions);
  if (def === undefined || q === null) return null;
  return { ...q, lowCostLimit: content.electiveRules.lowCostPerTier * choice.tier, blocker: wordedBlocker(state, def, choice, q.blocker) };
}

/** The command the board's Start sends. */
export function startElectiveCommand(choice: ElectiveChoice): Parameters<Game['dispatch']>[0] {
  return { type: 'StartElective', elective: choice.elective, tier: choice.tier, option: choice.option, conditions: [...choice.conditions] };
}

/** The command Abandon sends. */
export function abandonElectiveCommand(): Parameters<Game['dispatch']>[0] {
  return { type: 'AbandonElective' };
}

// ---------------------------------------------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------------------------------------------

/** The refusals' words (W1's table "Tiers, conditions and refusals"), by the commands' refusal codes. */
export const REFUSAL_WORDS: Readonly<Record<string, string>> = {
  'elective-busy': 'Another elective is running. Finish it or abandon it first.',
  'elective-locked': 'Not open yet: {reason}',
  'elective-tier': 'Choose a tier from 1 to 5.',
  'elective-option': "Choose one of this elective's options.",
  'elective-condition': "That condition isn't offered on this elective.",
  'fit-locked': 'Fixed loadout: fitting is locked until the run ends.',
  'guns-locked': 'Escort only: your guns stay cold until the run ends.',
  'livery-locked': "That livery isn't unlocked yet.",
  'title-locked': "That title isn't earned yet.",
  'decal-locked': "That decal isn't earned yet.",
  'plan-unknown': "You don't hold that plan.",
  'yard-missing': 'Build this at a claim with a shipyard.',
};

/** A refused command's words: the table's for the codes it has, else the command's own sentence. */
export function refusalText(code: string, detail: string): string {
  const words = REFUSAL_WORDS[code];
  // E1b's `elective-condition` covers three cases (not offered, picked twice, Maximum threat off tier 5): its own sentence then.
  return words === undefined || words.includes('{reason}') || code === 'elective-condition' ? detail : words;
}

/** The board's words (W1, verbatim). */
export const BOARD_WORDS = {
  tab: 'Charter',
  heading: 'Elective work',
  start: 'Start the run',
  abandon: 'Abandon',
  abandonConfirm: 'Abandon the run? You keep everything earned so far. Only the pay is lost.',
  firstClear: 'First clear at this tier: credits ×1.5, once',
  broken: '{condition} broken. Its bonus is gone; the run goes on.',
  tiers: ['Tier 1 · Steady', 'Tier 2 · Hard', 'Tier 3 · Harder', 'Tier 4 · Brutal', 'Tier 5 · Maximum threat'],
  // CANDIDATE words (U2): the pickers' group names, the running line and the record.
  tierLabel: 'Tier',
  optionLabel: 'Option',
  conditionsHead: 'CONDITIONS',
  running: 'Running now',
  runningElsewhere: 'Another run is under way: {name}, tier {tier}.',
  record: 'Your record: {runs}, {wins} won · best tier {best}',
  recordNone: 'Your record: not run yet',
} as const;

/** The conditions' names and rules (W1, verbatim; `{limit}` is the low-cost limit). */
export const CONDITION_WORDS: Readonly<Record<ElectiveCondition, { readonly name: string; readonly rule: string }>> = {
  'max-threat': { name: 'Maximum threat', rule: 'Runs at tier 5.' },
  'fixed-loadout': { name: 'Fixed loadout', rule: 'No fitting, no ship swaps and no module purchases until the run ends. +15% credits.' },
  'escort-only': { name: 'Escort only', rule: "Your guns stay cold; the elective's wing fights for you. +20% credits." },
  pacifist: { name: 'Pacifist', rule: "Nothing in the run's sectors is destroyed, by anyone. Finish without a fight. +25% credits." },
  'low-cost': { name: 'Low cost', rule: 'Spend {limit} Cr or less during the run, on anything. +15% credits.' },
};

const fmt = (n: number): string => n.toLocaleString('en-US');
const CLASS_WORDS: Readonly<Record<HullClass, string>> = { S: 'light', M: 'medium', H: 'heavy', C: 'capital' };
const times = (permille: number): string => `×${(permille / 1000).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

// ---------------------------------------------------------------------------------------------------------------
// Station > Charter: the board
// ---------------------------------------------------------------------------------------------------------------

export interface ElectiveRowView {
  readonly id: string;
  readonly name: string;
  readonly board: string;
  readonly summary: string;
  /** "Slag Fields, Cinder" (the sectors it runs in). */
  readonly place: string;
  readonly locked: string | null;
  readonly running: boolean;
  readonly bestTier: number;
}

export interface ElectiveBoardView {
  readonly station: string;
  readonly rows: readonly ElectiveRowView[];
  /** The run under way, wherever it is. */
  readonly active: { readonly id: string; readonly name: string; readonly tier: number } | null;
}

function placeOf(content: Content, def: ElectiveDef): string {
  const names = def.sectors.map((s) => content.sectors.get(s)).filter((s) => s !== undefined);
  const systemOf = (s: (typeof names)[number]): string => content.systems.get(s.system)?.name ?? s.system;
  const systems = new Set(names.map(systemOf));
  // One system: "Slag Fields, Cinder". Several: each sector with its own system, "Dock Nine, Anchor · Ore Crown, Kepler".
  if (systems.size <= 1) return `${names.map((s) => s.name).join(', ')}${systems.size === 1 ? `, ${[...systems][0]!}` : ''}`;
  return names.map((s) => `${s.name}, ${systemOf(s)}`).join(' · ');
}

/**
 * The board at `station` (the docked one when omitted): every elective that lists it (all of them at Dock Nine), once
 * the charter is signed. Null when there is nothing to show (no charter, no electives here, no tier table): the
 * Station hides its Charter tab.
 */
export function electiveBoard(content: Content, state: GameState, station: string | null = state.dockedAt): ElectiveBoardView | null {
  if (station === null || state.flags['charter.endgame'] !== true) return null;
  const at = allStations(content).find((s) => s.station.id === station)?.station;
  if (at === undefined) return null;
  // E1b's listing: every required flag set (an ending's own elective only on that ending), here or at Dock Nine.
  const defs = boardElectives(content, state, station);
  if (defs.length === 0) return null;
  const active = state.electives.active;
  const activeDef = active === null ? undefined : content.electives.get(active.id);
  // A row is locked when E1b refuses it for a lock (not for the run under way): asked as if no run were under way.
  const idle: GameState = { ...state, electives: { ...state.electives, active: null } };
  const locked = (d: ElectiveDef): string | null => {
    const c = normaliseChoice(state, d, { elective: d.id, tier: 1, option: null, conditions: [] });
    const b = electiveQuote(content, idle, c)?.blocker ?? null;
    return b?.code === 'elective-locked' ? lockedWords(idle, d, b.text) : null;
  };
  return {
    station: at.name,
    rows: defs.map((d) => ({ id: d.id, name: d.name, board: worded(d).board ?? d.summary, summary: d.summary, place: placeOf(content, d), locked: locked(d), running: active?.id === d.id, bestTier: state.electives.record[d.id]?.bestTier ?? 0 })),
    active: active === null ? null : { id: active.id, name: activeDef?.name ?? active.id, tier: active.tier },
  };
}

export interface ElectiveFact {
  readonly label: string;
  readonly text: string;
  readonly tone: 'good' | 'warn' | null;
}

export interface ElectivePreview {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
  readonly choice: ElectiveChoice;
  /** Place, time, danger, pay and the recommended fit for the chosen tier (§4.3 "clear reward, danger, time and required fit"). */
  readonly facts: readonly ElectiveFact[];
  readonly tiers: readonly { readonly tier: number; readonly label: string }[];
  readonly options: readonly { readonly id: string; readonly label: string; readonly blocked: string | null }[];
  readonly conditions: readonly { readonly id: ElectiveCondition; readonly name: string; readonly rule: string; readonly offered: boolean; readonly on: boolean }[];
  readonly firstClear: string | null;
  readonly record: string;
  readonly quote: ElectiveQuote;
  /** The Start button: enabled when null; else the words why not. */
  readonly blocked: string | null;
}

/**
 * Normalise a picked choice the way the pickers behave: Maximum threat means tier 5, a lower tier drops it; the first
 * option that is open is the default; conditions not offered here are dropped. Pure.
 */
export function normaliseChoice(state: GameState, def: ElectiveDef, choice: ElectiveChoice): ElectiveChoice {
  const offered = conditionsOffered(def);
  let conditions = ELECTIVE_CONDITIONS.filter((c) => choice.conditions.includes(c) && offered.includes(c));
  let tier = Number.isSafeInteger(choice.tier) ? Math.min(5, Math.max(1, choice.tier)) : 1;
  if (conditions.includes('max-threat')) tier = 5;
  const option = def.options.length === 0 ? null : (def.options.find((o) => o.id === choice.option) ?? def.options.find((o) => o.requires.site === null || claimed(state, o.requires.site)) ?? def.options[0]!).id;
  if (tier !== 5) conditions = conditions.filter((c) => c !== 'max-threat');
  return { elective: def.id, tier, option, conditions };
}

/** The board's detail for one elective and the current choice: every number the run would pay, from `electiveQuote`. */
export function electivePreview(content: Content, state: GameState, choice: ElectiveChoice): ElectivePreview | null {
  const def = content.electives.get(choice.elective);
  if (def === undefined) return null;
  const c = normaliseChoice(state, def, choice);
  const quote = electiveQuote(content, state, c);
  if (quote === null) return null;
  const row = quote.tierRow;
  const rec: ElectiveDef['recommended'][number] | undefined = quote.recommended;
  const stats = shipStats(content, state);
  const flown = content.hulls.get(state.hullId);
  const goods = Object.entries(quote.goods).filter(([, n]) => n > 0).map(([r, n]) => `${content.resources.get(r)?.name.toLowerCase() ?? r} ${n}`);
  // CANDIDATE words (U2): the facts' sentences; the labels are W1's ("Place · Time · Danger · Pay · Recommended fit").
  const danger = `Enemy hulls ${times(row.hullPermille)} · damage ${times(row.damagePermille)}${row.escorts > 0 ? ` · ${row.escorts} extra escort${row.escorts === 1 ? '' : 's'} each fight` : ''}${def.tags.includes('haul') ? ` · haul ${times(row.haulPermille)}` : ''}`;
  const facts: ElectiveFact[] = [
    { label: 'Place', text: placeOf(content, def), tone: null },
    { label: 'Time', text: `${quote.minutes[0]} to ${quote.minutes[1]} min`, tone: null },
    { label: 'Danger', text: danger, tone: c.tier >= 4 ? 'warn' : null },
    { label: 'Pay', text: `${fmt(quote.credits)} Cr${goods.length > 0 ? ` + ${goods.join(', ')}` : ''}`, tone: 'good' },
  ];
  if (rec !== undefined) {
    const short = flown !== undefined && (CLASS_ORDER.indexOf(flown.class) < CLASS_ORDER.indexOf(rec.hullClass) || stats.sustainedDps < rec.dps);
    // An elective's own note goes first (M8-ENDGAME-POLISH-01: the Procession Haul needs a hull that can cut ice).
    const need = def.fitNote ? `${def.fitNote} · ` : '';
    facts.push({ label: 'Recommended fit', text: `${need}A ${CLASS_WORDS[rec.hullClass]} hull, ${fmt(rec.dps)} sustained damage · yours: ${flown ? CLASS_WORDS[flown.class] : '?'}, ${fmt(Math.floor(stats.sustainedDps))}`, tone: short ? 'warn' : null });
  }
  const record = state.electives.record[def.id];
  return {
    id: def.id,
    name: def.name,
    summary: def.summary,
    choice: c,
    facts,
    tiers: BOARD_WORDS.tiers.map((label, i) => ({ tier: i + 1, label })),
    // CANDIDATE words (U2): an option whose claim you do not hold.
    options: def.options.map((o) => ({ id: o.id, label: o.label, blocked: o.requires.site !== null && !claimed(state, o.requires.site) ? `Needs your claim at ${siteName(content, o.requires.site)}` : null })),
    conditions: ELECTIVE_CONDITIONS.map((id) => ({ id, name: CONDITION_WORDS[id].name, rule: CONDITION_WORDS[id].rule.replace('{limit}', fmt(quote.lowCostLimit)), offered: quote.offered.includes(id), on: c.conditions.includes(id) })),
    firstClear: quote.firstClear ? BOARD_WORDS.firstClear : null,
    record: record === undefined || record.runs === 0 ? BOARD_WORDS.recordNone : BOARD_WORDS.record.replace('{runs}', `${record.runs} run${record.runs === 1 ? '' : 's'}`).replace('{wins}', String(record.wins)).replace('{best}', record.bestTier > 0 ? String(record.bestTier) : 'none'),
    quote,
    blocked: quote.blocker?.text ?? null,
  };
}

const CLASS_ORDER: readonly HullClass[] = ['S', 'M', 'H', 'C'];

function siteName(content: Content, site: string): string {
  for (const s of content.sectors.values()) for (const c of s.claimSites) if (c.id === site) return c.name;
  return site;
}

// ---------------------------------------------------------------------------------------------------------------
// The run's HUD box
// ---------------------------------------------------------------------------------------------------------------

export interface ElectiveHudView {
  readonly id: string;
  readonly name: string;
  readonly tier: number;
  /** "T3" on the chip; the full tier label for screen readers. */
  readonly tierShort: string;
  readonly tierLabel: string;
  /** The current stage's first open objective (its short words), or the stage's line. */
  readonly objective: string;
  readonly conditions: readonly { readonly id: ElectiveCondition; readonly name: string; readonly kept: boolean; readonly note: string | null }[];
  /** The once-only line for each broken condition (W1: "{condition} broken. Its bonus is gone; the run goes on."). */
  readonly brokenLines: readonly { readonly key: string; readonly text: string }[];
}

/** The run under way, for the flight HUD's box; null when no elective is running. */
export function electiveHud(content: Content, state: GameState): ElectiveHudView | null {
  // E1b's view: the stage as its tier sets it, the next objective, the low-cost limit (null: an unknown elective).
  const view = electiveRunView(content, state);
  if (view === null) return null;
  const { def, run, stage, next } = view;
  const objective = next?.short ?? next?.text ?? stage.text;
  const limit = view.spendLimit ?? 0;
  return {
    id: run.id,
    name: def.name,
    tier: run.tier,
    tierShort: `T${run.tier}`,
    tierLabel: BOARD_WORDS.tiers[run.tier - 1] ?? `Tier ${run.tier}`,
    objective,
    conditions: run.conditions.map((c) => ({ id: c, name: CONDITION_WORDS[c].name, kept: !run.broken.includes(c), note: c === 'low-cost' ? `${fmt(run.spent)} / ${fmt(limit)} Cr` : null })),
    brokenLines: run.broken.map((c) => ({ key: `${run.id}@${run.startedTick}:${c}`, text: BOARD_WORDS.broken.replace('{condition}', CONDITION_WORDS[c].name) })),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Hangar: liveries
// ---------------------------------------------------------------------------------------------------------------

export interface LiveryPickerView {
  readonly ship: string;
  /** W1's "Livery: {livery}". */
  readonly heading: string;
  readonly current: string;
  readonly options: readonly { readonly id: string; readonly name: string; readonly on: boolean; readonly blocked: string | null }[];
  /** Why this ship cannot be repainted here at all (parked at another station), or null. */
  readonly note: string | null;
}

/**
 * The livery picker for one of your ships while docked: the standard paint and every listed livery, each with the
 * SetLivery command's own refusal (a dry run of `setLivery`, the function the command calls). Null when only the
 * standard paint exists (nothing to pick) or the ship is not yours.
 */
export function liveryPicker(content: Content, state: GameState, ship: string): LiveryPickerView | null {
  const flown = ship === state.activeShipId;
  const parked = state.hangar.find((s) => s.id === ship);
  if (!flown && parked === undefined) return null;
  const ids = [STANDARD_LIVERY, ...[...content.cosmetics.liveries.keys()].filter((id) => id !== STANDARD_LIVERY)];
  if (ids.length < 2) return null;
  const current = liveryKnown(content, flown ? state.livery : parked!.livery) ? (flown ? state.livery : parked!.livery) : STANDARD_LIVERY;
  let note: string | null = null;
  const options = ids.map((id) => {
    const r = setLivery(content, state, ship, id);
    // Not here to be repainted (undocked, or parked at another station): said once, under the picker.
    if (!r.ok && (r.code === 'elsewhere' || r.code === 'not-docked')) note = r.detail.charAt(0).toUpperCase() + r.detail.slice(1);
    return { id, name: liveryName(content, id), on: id === current, blocked: r.ok ? null : refusalText(r.code, r.detail) };
  });
  return { ship, heading: `Livery: ${liveryName(content, current)}`, current, options, note };
}

// ---------------------------------------------------------------------------------------------------------------
// Market: price history (4.4 The Empty Convoy's reward, `tool.market-history`)
// ---------------------------------------------------------------------------------------------------------------

export const HISTORY_FLAG = 'tool.market-history';

/** CANDIDATE words (U2), plain UI; the note echoes Achterberg's line ("Helix's price log, opened to your MARKET tab"). */
export const HISTORY_WORDS = {
  open: 'Price history',
  close: 'Back to the market',
  head: 'PRICES YOU HAVE SEEN',
  pick: 'Tap a good to see what every station paid and asked when you were last there.',
  empty: 'No prices remembered yet. Every market you dock at is written down here.',
  note: "Helix's price log: the last prices you saw at each station. They have moved since.",
  kind: 'Last seen at {n} stations',
  kindOne: 'Last seen at 1 station',
} as const;

export interface PriceHistoryRow {
  readonly station: string;
  readonly system: string;
  readonly here: boolean;
  readonly unitSell: number;
  readonly unitBuy: number;
  readonly stock: number;
  readonly seen: string;
}

export interface PriceHistoryView {
  readonly goods: readonly { readonly resource: string; readonly name: string; readonly stations: number; readonly best: number }[];
  readonly rows: Readonly<Record<string, readonly PriceHistoryRow[]>>;
}

/**
 * The price history (UI only, from `marketMemory`): for every good some remembered market trades, the last prices you
 * saw at each station (this one too), best sale first, the same `knownPrices` the Market's best run reads. Null until
 * The Empty Convoy's reward (`tool.market-history`).
 */
export function priceHistory(content: Content, state: GameState): PriceHistoryView | null {
  if (state.flags[HISTORY_FLAG] !== true) return null;
  const traded = new Set<string>();
  for (const { station } of allStations(content)) if (state.marketMemory[station.id] !== undefined) for (const r of Object.keys(station.market)) traded.add(r);
  const goods: PriceHistoryView['goods'][number][] = [];
  const rows: Record<string, PriceHistoryRow[]> = {};
  for (const resource of [...traded].sort((a, b) => (content.resources.get(a)?.name ?? a).localeCompare(content.resources.get(b)?.name ?? b))) {
    const known = knownPrices(content, state, resource, null);
    if (known.length === 0) continue;
    rows[resource] = known.map((k) => ({ station: k.station.name, system: content.systems.get(content.sectors.get(k.sector)?.system ?? '')?.name ?? '', here: k.station.id === state.dockedAt, unitSell: k.unitSell, unitBuy: k.unitBuy, stock: k.stock, seen: seenAgo(k.ageTicks) }));
    goods.push({ resource, name: content.resources.get(resource)?.name ?? resource, stations: known.length, best: known[0]!.unitSell });
  }
  return { goods, rows };
}

// ---------------------------------------------------------------------------------------------------------------
// Yard: module plans (§4.2, QueueModule)
// ---------------------------------------------------------------------------------------------------------------

/** W1's yard words ("Legacy plans, modules and recipe"). */
export const YARD_MODULE_WORDS = { head: 'Module plans', job: 'Building {module}' } as const;

export interface ModulePlanView {
  readonly plan: string;
  readonly module: string;
  readonly name: string;
  /** "utility S" */
  readonly kind: string;
  readonly lines: readonly { readonly name: string; readonly need: number; readonly have: number; readonly missing: number }[];
  readonly credits: number;
  readonly minutes: number;
  readonly blocked: string | null;
}

/** Every module plan at this yard with `moduleQuote`'s exact bill and blocker (the QueueModule command's quote). Empty when content has none. */
export function modulePlans(content: Content, state: GameState, colony: ColonyState, building: string): readonly ModulePlanView[] {
  return [...content.shipyard.modules.values()].flatMap((p): ModulePlanView[] => {
    const q = moduleQuote(content, state, colony, building, p.id);
    const m = content.modules.get(p.module);
    if (q === null || m === undefined) return [];
    return [{ plan: p.id, module: m.id, name: m.name, kind: `${m.slotType} ${m.size}`, lines: q.lines.map((l) => ({ name: content.resources.get(l.resource)?.name ?? l.resource, need: l.need, have: l.have, missing: l.missing })), credits: q.credits, minutes: Math.max(1, Math.round(q.seconds / 60)), blocked: q.blocker }];
  });
}
