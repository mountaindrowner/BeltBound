import type { Content, HullClass, MissionStageDef } from '../domain/content-types.ts';
import type { Game } from './game.ts';
import { liveryKnown, setLivery } from '../domain/cosmetics.ts';
import { electiveRewardPermille } from '../domain/endings.ts';
import { CHARTER_FLAG } from '../domain/mastery.ts';
import { moduleQuote } from '../domain/shipyard.ts';
import { STANDARD_LIVERY, type ColonyState, type ElectiveCondition, type GameState } from '../domain/state.ts';
import { shipStats } from '../domain/stats.ts';
import { allStations, knownPrices } from '../domain/trade.ts';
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
// E1b binding. The elective runtime (E1b, branch `m8-endgame-electives`, 3a07f5b) is not in this branch's base, so the
// board mirrors its contract here, and only here: the same fields (`content.electives`, `content.electiveRules` with
// `conditions` and `lowCostPerTier`), the same pay (`electivePay`: credits rounded down at each step, goods half up),
// the same refusal order and codes (`electiveBlocker`) and the same listing (`boardElectives`). The merge edits:
// - `electiveDefs`/`electiveRules`: read `content.electives`/`content.electiveRules` (typed there);
// - `electiveQuote`/`choiceBlocker`/`offeredConditions`: call E1b's `electiveQuote` and `conditionsOffered` (the
//   blocker's text then goes through `refusalText`, so W1's words stay);
// - `electiveBoard`'s filter: E1b's `boardElectives`; `electiveHud`'s objective and limit: `electiveRunView`
//   (`next`, `spendLimit`: its stage is the tier-scaled one);
// - `ELECTIVE_COMMANDS_READY`: true (StartElective { id, elective, tier, option, conditions }, AbandonElective { id }).
//   Until then no button sends them: an unknown command type is not a refusal in `applyCommand`.
// ---------------------------------------------------------------------------------------------------------------

/** Whether StartElective and AbandonElective exist (E1b). While false the board's Start and the HUD's Abandon are disabled. */
export const ELECTIVE_COMMANDS_READY = false;

/** The five conditions (§9, E1b), in the board's order. */
export const ELECTIVE_CONDITIONS: readonly ElectiveCondition[] = ['max-threat', 'fixed-loadout', 'escort-only', 'pacifist', 'low-cost'];

/** One elective as §9's content contract has it (the fields the board reads). `board` and `lockedText` are optional proposals (DECISIONS U2). */
export interface ElectiveDefLike {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
  /** The board's one line (W1 wrote one per elective; not in §9's contract yet): the summary when absent. */
  readonly board?: string | null;
  /** Why it is not open yet, in words (W1 wrote Two Fronts'); a reason is composed when absent. */
  readonly lockedText?: string | null;
  readonly boards: readonly string[];
  readonly sectors: readonly string[];
  readonly tags: readonly string[];
  readonly requires: { readonly flags: readonly string[]; readonly claims: number };
  readonly minutes: readonly [number, number];
  readonly payPermille: number;
  readonly recommended: readonly { readonly hullClass: HullClass; readonly dps: number }[];
  readonly options: readonly { readonly id: string; readonly label: string; readonly requires: { readonly site: string | null } }[];
  readonly wing: string | null;
  readonly stages: readonly MissionStageDef[];
}

/** One tier row (§9 "Elective tiers"). */
export interface ElectiveTierLike {
  readonly hullPermille: number;
  readonly damagePermille: number;
  readonly escorts: number;
  readonly haulPermille: number;
  readonly credits: number;
  readonly goods: Readonly<Record<string, number>>;
}

/** The tier table, the first-clear share and the condition bonuses (§9 "Elective tiers"). */
export interface ElectiveRulesLike {
  readonly tiers: readonly ElectiveTierLike[];
  readonly firstClearPermille: number;
  /** Each condition's bonus on the credits, permille (E1b's `conditions`). */
  readonly conditions: Readonly<Record<ElectiveCondition, number>>;
  /** Low cost: the run may spend this many credits times the tier. */
  readonly lowCostPerTier: number;
}

/** Electives in content, by id (read structurally, as src/domain/mastery.ts does, until E1b types the field). */
export function electiveDefs(content: Content): readonly ElectiveDefLike[] {
  const raw = (content as { readonly electives?: unknown }).electives;
  return raw instanceof Map ? [...(raw as ReadonlyMap<string, ElectiveDefLike>).values()] : [];
}

/** The tier table (read structurally until E1b types it); null when content has none (then no elective is listed). */
export function electiveRules(content: Content): ElectiveRulesLike | null {
  const raw = (content as { readonly electiveRules?: ElectiveRulesLike }).electiveRules;
  return raw !== undefined && Array.isArray(raw.tiers) && raw.tiers.length === 5 ? raw : null;
}

/** What the player picks before a run (StartElective's fields without the id). */
export interface ElectiveChoice {
  readonly elective: string;
  readonly tier: number;
  readonly option: string | null;
  readonly conditions: readonly ElectiveCondition[];
}

export type ElectiveRefusal = 'elective-busy' | 'elective-locked' | 'elective-tier' | 'elective-option' | 'elective-condition' | 'elective-none';

export interface ElectiveQuote {
  /** Credits on a win with every chosen condition kept. */
  readonly credits: number;
  readonly goods: Readonly<Record<string, number>>;
  /** This tier's first clear (its bonus is in `credits`). */
  readonly firstClear: boolean;
  /** The kept conditions' bonuses together, permille. */
  readonly bonusPermille: number;
  /** The low-cost condition's spending limit at this tier. */
  readonly lowCostLimit: number;
  readonly blocker: { readonly code: ElectiveRefusal; readonly text: string } | null;
}

/** The conditions this elective offers (§4.3 "Where offered"). */
export function offeredConditions(def: ElectiveDefLike): readonly ElectiveCondition[] {
  return ELECTIVE_CONDITIONS.filter((c) => (c === 'escort-only' ? def.wing !== null : c === 'pacifist' ? def.tags.includes('pacifist-ok') : true));
}

const claimed = (state: GameState, site: string): boolean => state.colonies.some((c) => c.site === site);

/** Dock Nine's board lists every elective (§4.1; E1b's `CHARTER_HOME`). */
export const ALL_ELECTIVES_BOARD = 'station.anchor.dock-nine';
/** The resources the ending's relic share scales (E1b's `RELIC_GOODS`); every other good takes the goods share. */
const RELIC_GOODS: readonly string[] = ['resource.relic-core'];

/** Why an elective is not open (E1b's `electiveBlocker` order: the board, the flags, the claims), as the reason after "Not open yet: ", or null. */
function lockReason(state: GameState, def: ElectiveDefLike): string | null {
  // CANDIDATE words (U2), after W1's "Not open yet: {reason}".
  if (state.dockedAt === null || (state.dockedAt !== ALL_ELECTIVES_BOARD && !def.boards.includes(state.dockedAt))) return 'pick it at its station board or at Dock Nine';
  const flagsMissing = state.flags[CHARTER_FLAG] !== true || def.requires.flags.some((f) => state.flags[f] !== true);
  const claimsShort = state.colonies.length < def.requires.claims;
  if (!flagsMissing && !claimsShort) return null;
  if (def.lockedText) return def.lockedText;
  if (claimsShort && !flagsMissing) return `it needs ${def.requires.claims} claims, and you hold ${state.colonies.length}`;
  return 'its part of the story is still ahead';
}

/**
 * The pay for a choice and why it cannot start (planned shape, §4.3; E1b's quote replaces it at the merge): the tier's
 * credits × the elective's `payPermille`, × (1000 + the chosen conditions' bonuses), × the first-clear share when this
 * tier has not been cleared, × the ending's credits share (`electiveRewardPermille`); goods: the tier's, relic cores ×
 * the relic share and the rest × the goods share. Every step rounds down.
 */
export function electiveQuote(content: Content, state: GameState, choice: ElectiveChoice): ElectiveQuote | null {
  const def = electiveDefs(content).find((d) => d.id === choice.elective);
  const rules = electiveRules(content);
  if (def === undefined || rules === null) return null;
  const tierOk = Number.isSafeInteger(choice.tier) && choice.tier >= 1 && choice.tier <= 5;
  const row = rules.tiers[(tierOk ? choice.tier : 1) - 1]!;
  const bonus = choice.conditions.reduce((n, c) => n + (rules.conditions[c] ?? 0), 0);
  const record = state.electives.record[def.id];
  const firstClear = tierOk && !(record?.firstClears ?? []).includes(choice.tier);
  let credits = Math.floor((row.credits * def.payPermille) / 1000);
  credits = Math.floor((credits * (1000 + bonus)) / 1000);
  if (firstClear) credits = Math.floor((credits * rules.firstClearPermille) / 1000);
  credits = Math.floor((credits * electiveRewardPermille(state, 'credits')) / 1000);
  const goods: Record<string, number> = {};
  // Goods round half up (E1b's `electivePay`); credits round down at each step.
  for (const [resource, units] of Object.entries(row.goods)) goods[resource] = Math.floor((units * electiveRewardPermille(state, RELIC_GOODS.includes(resource) ? 'relic' : 'goods') + 500) / 1000);
  return { credits, goods, firstClear, bonusPermille: bonus, lowCostLimit: rules.lowCostPerTier * (tierOk ? choice.tier : 1), blocker: choiceBlocker(state, def, choice, tierOk) };
}

/** Why a choice cannot start, in the order and with the codes of E1b's `electiveBlocker` (3a07f5b); W1's words. */
function choiceBlocker(state: GameState, def: ElectiveDefLike, choice: ElectiveChoice, tierOk: boolean): ElectiveQuote['blocker'] {
  if (state.electives.active !== null) return { code: 'elective-busy', text: REFUSAL_WORDS['elective-busy']! };
  const reason = lockReason(state, def);
  if (reason !== null) return { code: 'elective-locked', text: REFUSAL_WORDS['elective-locked']!.replace('{reason}', reason) };
  if (!tierOk) return { code: 'elective-tier', text: REFUSAL_WORDS['elective-tier']! };
  const option = def.options.find((o) => o.id === choice.option);
  const optionBad = def.options.length === 0 ? choice.option !== null : option === undefined || (option.requires.site !== null && !claimed(state, option.requires.site));
  if (optionBad) return { code: 'elective-option', text: REFUSAL_WORDS['elective-option']! };
  const offered = offeredConditions(def);
  const once = new Set(choice.conditions).size === choice.conditions.length;
  if (!once || !choice.conditions.every((c) => offered.includes(c))) return { code: 'elective-condition', text: REFUSAL_WORDS['elective-condition']! };
  // CANDIDATE words (U2): the board moves the pick to tier 5 itself, so this shows only to a hand-made choice.
  if (choice.conditions.includes('max-threat') && choice.tier !== 5) return { code: 'elective-condition', text: 'Maximum threat runs at tier 5.' };
  return null;
}
/** The command the board's Start sends (null until E1b's command exists). */
export function startElectiveCommand(choice: ElectiveChoice): Parameters<Game['dispatch']>[0] | null {
  if (!ELECTIVE_COMMANDS_READY) return null;
  return { type: 'StartElective', elective: choice.elective, tier: choice.tier, option: choice.option, conditions: [...choice.conditions] } as unknown as Parameters<Game['dispatch']>[0];
}

/** The command Abandon sends (null until E1b's command exists). */
export function abandonElectiveCommand(): Parameters<Game['dispatch']>[0] | null {
  if (!ELECTIVE_COMMANDS_READY) return null;
  return { type: 'AbandonElective' } as unknown as Parameters<Game['dispatch']>[0];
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
  record: 'Your record: {runs} runs, {wins} won · best tier {best}',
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

/** An elective whose required flags include an ending not taken is not this save's (slot 8; §4.1 "exactly eight"). */

function placeOf(content: Content, def: ElectiveDefLike): string {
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
  if (station === null || state.flags['charter.endgame'] !== true || electiveRules(content) === null) return null;
  const at = allStations(content).find((s) => s.station.id === station)?.station;
  if (at === undefined) return null;
  const defs = electiveDefs(content).filter((d) => (station === ALL_ELECTIVES_BOARD || d.boards.includes(station)) && d.requires.flags.every((f) => state.flags[f] === true));
  if (defs.length === 0) return null;
  const active = state.electives.active;
  const activeDef = active === null ? undefined : electiveDefs(content).find((d) => d.id === active.id);
  return {
    station: at.name,
    rows: defs.map((d) => ({ id: d.id, name: d.name, board: d.board ?? d.summary, summary: d.summary, place: placeOf(content, d), locked: lockReason(state, d), running: active?.id === d.id, bestTier: state.electives.record[d.id]?.bestTier ?? 0 })),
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
export function normaliseChoice(state: GameState, def: ElectiveDefLike, choice: ElectiveChoice): ElectiveChoice {
  const offered = offeredConditions(def);
  let conditions = ELECTIVE_CONDITIONS.filter((c) => choice.conditions.includes(c) && offered.includes(c));
  let tier = Number.isSafeInteger(choice.tier) ? Math.min(5, Math.max(1, choice.tier)) : 1;
  if (conditions.includes('max-threat')) tier = 5;
  const option = def.options.length === 0 ? null : (def.options.find((o) => o.id === choice.option) ?? def.options.find((o) => o.requires.site === null || claimed(state, o.requires.site)) ?? def.options[0]!).id;
  if (tier !== 5) conditions = conditions.filter((c) => c !== 'max-threat');
  return { elective: def.id, tier, option, conditions };
}

/** The board's detail for one elective and the current choice: every number the run would pay, from `electiveQuote`. */
export function electivePreview(content: Content, state: GameState, choice: ElectiveChoice): ElectivePreview | null {
  const def = electiveDefs(content).find((d) => d.id === choice.elective);
  const rules = electiveRules(content);
  if (def === undefined || rules === null) return null;
  const c = normaliseChoice(state, def, choice);
  const quote = electiveQuote(content, state, c)!;
  const row = rules.tiers[c.tier - 1]!;
  const rec = def.recommended[c.tier - 1];
  const stats = shipStats(content, state);
  const flown = content.hulls.get(state.hullId);
  const goods = Object.entries(quote.goods).filter(([, n]) => n > 0).map(([r, n]) => `${content.resources.get(r)?.name.toLowerCase() ?? r} ${n}`);
  // CANDIDATE words (U2): the facts' sentences; the labels are W1's ("Place · Time · Danger · Pay · Recommended fit").
  const danger = `Enemy hulls ${times(row.hullPermille)} · damage ${times(row.damagePermille)}${row.escorts > 0 ? ` · ${row.escorts} extra escort${row.escorts === 1 ? '' : 's'} each fight` : ''}${def.tags.includes('haul') ? ` · haul ${times(row.haulPermille)}` : ''}`;
  const facts: ElectiveFact[] = [
    { label: 'Place', text: placeOf(content, def), tone: null },
    { label: 'Time', text: `${def.minutes[0]} to ${def.minutes[1]} min`, tone: null },
    { label: 'Danger', text: danger, tone: c.tier >= 4 ? 'warn' : null },
    { label: 'Pay', text: `${fmt(quote.credits)} Cr${goods.length > 0 ? ` + ${goods.join(', ')}` : ''}`, tone: 'good' },
  ];
  if (rec !== undefined) {
    const short = flown !== undefined && (CLASS_ORDER.indexOf(flown.class) < CLASS_ORDER.indexOf(rec.hullClass) || stats.sustainedDps < rec.dps);
    facts.push({ label: 'Recommended fit', text: `A ${CLASS_WORDS[rec.hullClass]} hull, ${fmt(rec.dps)} sustained damage · yours: ${flown ? CLASS_WORDS[flown.class] : '?'}, ${fmt(Math.floor(stats.sustainedDps))}`, tone: short ? 'warn' : null });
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
    conditions: ELECTIVE_CONDITIONS.map((id) => ({ id, name: CONDITION_WORDS[id].name, rule: CONDITION_WORDS[id].rule.replace('{limit}', fmt(quote.lowCostLimit)), offered: offeredConditions(def).includes(id), on: c.conditions.includes(id) })),
    firstClear: quote.firstClear ? BOARD_WORDS.firstClear : null,
    record: record === undefined || record.runs === 0 ? BOARD_WORDS.recordNone : BOARD_WORDS.record.replace('{runs}', String(record.runs)).replace('{wins}', String(record.wins)).replace('{best}', record.bestTier > 0 ? String(record.bestTier) : 'none'),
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
  readonly canAbandon: boolean;
}

/** The run under way, for the flight HUD's box; null when no elective is running. */
export function electiveHud(content: Content, state: GameState): ElectiveHudView | null {
  const run = state.electives.active;
  if (run === null) return null;
  const def = electiveDefs(content).find((d) => d.id === run.id);
  const stage: MissionStageDef | undefined = def?.stages[run.progress.stage];
  const open = stage?.objectives.find((o) => !o.optional && !run.progress.done.includes(o.id));
  const objective = open?.short ?? open?.text ?? stage?.text ?? '';
  const limit = (electiveRules(content)?.lowCostPerTier ?? 1000) * run.tier;
  return {
    id: run.id,
    name: def?.name ?? run.id,
    tier: run.tier,
    tierShort: `T${run.tier}`,
    tierLabel: BOARD_WORDS.tiers[run.tier - 1] ?? `Tier ${run.tier}`,
    objective,
    conditions: run.conditions.map((c) => ({ id: c, name: CONDITION_WORDS[c].name, kept: !run.broken.includes(c), note: c === 'low-cost' ? `${fmt(run.spent)} / ${fmt(limit)} Cr` : null })),
    brokenLines: run.broken.map((c) => ({ key: `${run.id}@${run.startedTick}:${c}`, text: BOARD_WORDS.broken.replace('{condition}', CONDITION_WORDS[c].name) })),
    canAbandon: ELECTIVE_COMMANDS_READY,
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

/** W1's livery names for the four liveries; content's name wins when it lists one. */
const LIVERY_WORDS: Readonly<Record<string, string>> = { 'livery.standard': 'Yard colours', 'livery.founder': "Founder's colours", 'livery.ragline': 'Ragline black', 'livery.registry': "First owner's colours" };
const liveryName = (content: Content, id: string): string => content.cosmetics.liveries.get(id)?.name ?? LIVERY_WORDS[id] ?? id;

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
