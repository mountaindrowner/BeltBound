import type { Content, MasteryGoalDef, MasteryPartDef } from '../domain/content-types.ts';
import { decalBlocker, titleBlocker } from '../domain/cosmetics.ts';
import { CHARTER_FLAG, goalFlag, hullsKnown, partStatus, type PartStatus } from '../domain/mastery.ts';
import { onLead } from '../domain/missions.ts';
import { activeSpecialists } from '../domain/specialists.ts';
import { STANDARD_LIVERY, type GameEvent, type GameState, type HullSource } from '../domain/state.ts';
import { finaleFleet, type FinaleShip } from './finale.ts';

/**
 * The endgame's Journal and menu views (M8-ENDGAME U1; docs/design/endgame-side-quests-2026-12.md §2, §4.4, §4.5, §9
 * "Code contracts"), the pure half of src/ui/charter.ts and src/ui/exhibition.ts: Journal > Charter (mastery, legacy
 * plans, elective records), Journal > Missions' Leads, Journal > Story's homecoming and its exhibition, the Pilot card's
 * title and decal pickers, Fleet > Specialists, Codex > Ships' collection, and the mastery toasts. Everything is read
 * from the state through the domain's own measures (`partStatus`, `hullsKnown`, the cosmetic blockers,
 * `activeSpecialists`), so a card and the rule never disagree. Nothing here takes or returns a command.
 *
 * Words: narrative/passes/2026-12-24-endgame-late-words.md (Mastery, Specialists and liveries, Leads, the exhibition,
 * the pilot pickers, the refusals), verbatim. The few labels the pass did not give are marked "U1 label, candidate"
 * (DECISIONS 2026-12-24, M8-ENDGAME U1).
 */

const fmt = (n: number): string => n.toLocaleString('en-US');

/** Is the charter open (8.3 done in any ending)? Journal > Charter shows from then on (§4.1). */
export const charterOpen = (state: GameState): boolean => state.flags[CHARTER_FLAG] === true;

// ---------- Mastery (§4.4) ----------

/** An elective's name for a line: E1b's content when it has one, else its id's last part in words. */
type ElectiveNames = ReadonlyMap<string, { readonly name?: string }>;
export function electiveName(content: Content, id: string): string {
  const named = (content as { readonly electives?: ElectiveNames }).electives?.get(id)?.name;
  if (named) return named;
  const tail = id.split('.').pop() ?? id;
  return tail.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/** A part's line with its true numbers (the pass's Mastery table, keyed by the part's kind so content can tune numbers). */
export function partText(content: Content, state: GameState, part: MasteryPartDef, status: PartStatus): string {
  const p = part.params;
  const n = fmt(status.have);
  const of = fmt(status.need);
  switch (part.kind) {
    case 'throughput':
      return `Steady output: ${n} of ${of} minutes; last minute ${fmt(Math.min(state.legacy.throughput.units, p.units))} of ${fmt(p.units)}`;
    case 'capitalBuilt':
      return 'A capital built at your own yard, no voucher';
    case 'supplyChain':
      // The pass says "Three systems"; another number is written in digits (U1 label, candidate).
      return status.need === 3 ? `Three systems hauling at once: ${n} of 3` : `${of} systems hauling at once: ${n} of ${of}`;
    case 'hullsKnown':
      return `Hulls known ${n} / ${of}`;
    case 'hullsOwned':
      return `Hulls owned ${n} / ${of}`;
    case 'tierWin':
      return `A tier ${p.tier} ${p.tag} elective won`;
    case 'capitalRecovered':
      return 'A capital wreck recovered';
    case 'electiveWon':
      return `${electiveName(content, p.elective ?? '')} held, at any tier`;
    case 'sectorsSurveyed':
      return `Sectors surveyed ${n} / ${of}`;
    case 'landmarksScanned':
      return `Relic sites read ${n} / ${of}`;
    case 'catalogue':
      return `Specimens catalogued ${n} / ${of}`;
    case 'highVolumeContract':
      return 'A high-volume contract completed';
    case 'profitableRoutes':
      return `Trade routes in profit ${n} / ${of}`;
    case 'turnover':
      return `Turnover ${n} / ${of} Cr`;
  }
}

export interface MasteryPartView {
  readonly id: string;
  readonly text: string;
  readonly done: boolean;
  readonly have: number;
  readonly need: number;
}

export type RewardKind = 'title' | 'decal' | 'specialist' | 'monument';

export interface MasteryRewardView {
  readonly kind: RewardKind;
  readonly id: string;
  readonly name: string;
}

export interface MasteryGoalView {
  readonly id: string;
  readonly name: string;
  readonly done: boolean;
  readonly partsDone: number;
  readonly parts: readonly MasteryPartView[];
  /** What the goal's flag unlocks, read from content (title, decal, specialist, monument). */
  readonly rewards: readonly MasteryRewardView[];
}

export interface MasteryView {
  readonly goals: readonly MasteryGoalView[];
  readonly goalsDone: number;
}

/** Everything a flag unlocks, in the order the Charter lists rewards. */
export function unlocksOf(content: Content, flag: string): readonly MasteryRewardView[] {
  const out: MasteryRewardView[] = [];
  for (const t of content.cosmetics.titles.values()) if (t.unlockedBy === flag) out.push({ kind: 'title', id: t.id, name: t.name });
  for (const d of content.cosmetics.decals.values()) if (d.unlockedBy === flag) out.push({ kind: 'decal', id: d.id, name: d.name });
  for (const s of content.specialists.values()) if (s.unlockedBy === flag) out.push({ kind: 'specialist', id: s.id, name: s.name });
  for (const m of content.cosmetics.monuments.values()) if (m.unlockedBy === flag) out.push({ kind: 'monument', id: m.id, name: m.name });
  return out;
}

function goalView(content: Content, state: GameState, goal: MasteryGoalDef): MasteryGoalView {
  const parts = goal.parts.map((part): MasteryPartView => {
    const status = partStatus(content, state, goal, part);
    return { id: part.id, text: partText(content, state, part, status), done: status.done, have: status.have, need: status.need };
  });
  const partsDone = parts.filter((p) => p.done).length;
  return { id: goal.id, name: goal.name, done: state.flags[goalFlag(goal.id)] === true || partsDone === parts.length, partsDone, parts, rewards: unlocksOf(content, goalFlag(goal.id)) };
}

/** Journal > Charter's five cards: each goal's three parts with true numbers, its rewards and done marks. */
export function masteryView(content: Content, state: GameState): MasteryView {
  const goals = content.mastery.goals.map((g) => goalView(content, state, g));
  return { goals, goalsDone: goals.filter((g) => g.done).length };
}

// ---------- Legacy plans (§4.2) ----------

/** The legacy plans that are not module plans (a hull plan and a lab recipe, §4.2 L5 and L6), by the flag they need. */
export const LEGACY_HULL_PLANS: readonly string[] = ['plan.hull.meridian.reliquary'];
export const LEGACY_RECIPE_FLAGS: readonly string[] = ['blueprint.plan.recipe.exotic-condenser'];

export interface LegacyPlanView {
  readonly id: string;
  readonly kind: 'module' | 'hull' | 'recipe';
  readonly name: string;
  readonly restored: boolean;
  /** How to get it (the plan's locked text), or null once held. */
  readonly how: string | null;
  /** Where it is built or run. */
  readonly where: string;
}

/** Journal > Charter's legacy plans: every module plan, the Reliquary's hull plan and the condenser recipe, held or not. */
export function legacyView(content: Content, state: GameState): readonly LegacyPlanView[] {
  const held = (flag: string | undefined): boolean => flag === undefined || state.flags[flag] === true;
  const out: LegacyPlanView[] = [];
  for (const p of content.shipyard.modules.values()) {
    const restored = held(p.requires?.flag);
    out.push({ id: p.id, kind: 'module', name: `${content.modules.get(p.module)?.name ?? p.module} plan`, restored, how: restored ? null : (p.requires?.lockedText ?? null), where: 'Build this at a claim with a shipyard.' });
  }
  for (const id of LEGACY_HULL_PLANS) {
    const p = content.shipyard.plans.get(id);
    if (!p) continue;
    const restored = held(p.requires?.flag);
    out.push({ id, kind: 'hull', name: `${content.hulls.get(p.hull)?.name ?? p.hull} plan`, restored, how: restored ? null : (p.requires?.lockedText ?? null), where: 'Build this at a claim with a shipyard.' });
  }
  for (const r of content.recipes.values()) {
    if (r.requires === null || !LEGACY_RECIPE_FLAGS.includes(r.requires.flag)) continue;
    const restored = held(r.requires.flag);
    const machine = [...content.buildings.values()].find((b) => b.machine === r.machine)?.name.toLowerCase() ?? r.machine;
    // U1 label, candidate (the pass's condenser copy says "Runs in any advanced lab").
    out.push({ id: r.id, kind: 'recipe', name: `${r.name} plan`, restored, how: restored ? null : r.requires.lockedText, where: `Runs in any ${machine}.` });
  }
  return out;
}

// ---------- Elective records (§4.1) ----------

export interface ElectiveRecordView {
  readonly id: string;
  readonly name: string;
  readonly runs: number;
  readonly wins: number;
  readonly bestTier: number;
  /** "Best tier 3 · 2 won of 4" (U1 label, candidate). */
  readonly line: string;
}

/** Journal > Charter's elective records: each elective run at least once, best tier and wins. */
export function electiveRecords(content: Content, state: GameState): readonly ElectiveRecordView[] {
  return Object.entries(state.electives.record)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, r]) => ({ id, name: electiveName(content, id), runs: r.runs, wins: r.wins, bestTier: r.bestTier, line: `${r.bestTier > 0 ? `Best tier ${r.bestTier}` : 'Not won yet'} · ${fmt(r.wins)} won of ${fmt(r.runs)}` }));
}

// ---------- Leads (§2) ----------

/** At most three Leads show until "Show all" (§2). */
export const LEADS_SHOWN = 3;

export interface LeadView {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly giver: string;
  readonly chapter: number;
  readonly pinned: boolean;
}

export interface LeadsView {
  /** The Leads to list now (the first three, or all of them). */
  readonly shown: readonly LeadView[];
  readonly total: number;
  /** "Show all leads (5)", or null when every lead already shows. */
  readonly showAll: string | null;
  /** The content offers side jobs as Leads at all (else the section is left out entirely). */
  readonly offered: boolean;
  readonly heading: string;
  readonly empty: string;
}

/**
 * Journal > Missions' Leads: side jobs on their lead stage (domain `onLead`), earliest chapter first (then content
 * order), never mixed into the jobs in hand.
 */
export function leadsView(content: Content, state: GameState, all: boolean): LeadsView {
  const order = [...content.missions.keys()];
  const leads = Object.keys(state.missions.active)
    .filter((id) => onLead(content, state, id))
    .map((id): LeadView => {
      const m = content.missions.get(id)!;
      return { id, code: m.code, title: m.title, giver: m.giver, chapter: m.chapter, pinned: state.missions.pinned === id };
    })
    .sort((a, b) => a.chapter - b.chapter || order.indexOf(a.id) - order.indexOf(b.id));
  const offered = [...content.missions.values()].some((m) => m.stages[0]?.lead === true);
  const shown = all ? leads : leads.slice(0, LEADS_SHOWN);
  return { shown, total: leads.length, showAll: shown.length < leads.length ? `Show all leads (${leads.length})` : null, offered, heading: 'Leads', empty: 'No leads right now. Somebody will call.' };
}

/** Is this mission a Lead now (Journal > Missions lists it under Leads, not with the jobs)? */
export const isLead = (content: Content, state: GameState, id: string): boolean => onLead(content, state, id);

// ---------- Homecoming and the exhibition (§2.4) ----------

export const HOMECOMING_MISSION = 'mission.ch8.homecoming';

/** The exhibition opens when Homecoming completes, and on nothing else. */
export function exhibitionOpensOn(events: readonly GameEvent[]): boolean {
  return events.some((e) => e.type === 'MissionCompleted' && e.mission === HOMECOMING_MISSION);
}

/** Journal > Story's "The homecoming" exists once Homecoming is complete. */
export function homecomingReplayAvailable(state: GameState): boolean {
  return state.missions.completed.includes(HOMECOMING_MISSION);
}

/** A livery's name: content's, the standard paint's own words when content does not list it, else its id. */
export function liveryName(content: Content, livery: string): string {
  return content.cosmetics.liveries.get(livery)?.name ?? (livery === STANDARD_LIVERY ? 'Yard colours' : livery);
}

export interface ExhibitionShip extends FinaleShip {
  /** The livery's id (the board paints the ship in it, A1's repaint) and its name. */
  readonly liveryId: string;
  readonly livery: string;
  /** "Livery: Founder's colours". */
  readonly liveryLabel: string;
}

export interface ExhibitionView {
  readonly title: string;
  readonly caption: string;
  readonly close: string;
  readonly story: string;
  readonly ships: readonly ExhibitionShip[];
}

/** Dock Nine's board: every owned ship (the finale's fleet row, in its order) with the livery each wears. */
export function exhibitionView(content: Content, state: GameState): ExhibitionView {
  const paint = (id: string): string => (id === state.activeShipId ? state.livery : (state.hangar.find((sh) => sh.id === id)?.livery ?? STANDARD_LIVERY));
  const ships = finaleFleet(content, state).map((s): ExhibitionShip => {
    const liveryId = paint(s.id);
    const livery = liveryName(content, liveryId);
    return { ...s, liveryId, livery, liveryLabel: `Livery: ${livery}` };
  });
  return { title: "Dock Nine's board", caption: 'Every ship you own, at one scale, in the colours it wears.', close: 'Back to the party', story: 'The homecoming', ships };
}

// ---------- The Pilot card's title and decal (§4.4) ----------

export interface LookOption {
  /** null: none. */
  readonly id: string | null;
  readonly name: string;
  /** Why it cannot be picked now (the pass's refusal), or null. */
  readonly locked: string | null;
  readonly current: boolean;
}

export interface LookPicker {
  /** "Title: Founder", "Decal: None". */
  readonly label: string;
  readonly options: readonly LookOption[];
  /** Content lists none of this kind: nothing to pick, so the picker is left out. */
  readonly empty: boolean;
}

export interface CosmeticsView {
  readonly title: LookPicker;
  readonly decal: LookPicker;
  /** The title shown beside the pilot's name, or null. */
  readonly titleName: string | null;
}

/** The Pilot card's pickers: None and every title or decal, locked ones with the pass's refusal (the commands' own checks). */
export function cosmeticsView(content: Content, state: GameState): CosmeticsView {
  const none = 'None';
  const titleName = state.pilot.title === null ? null : (content.cosmetics.titles.get(state.pilot.title)?.name ?? null);
  const decalName = state.pilot.decal === null ? null : (content.cosmetics.decals.get(state.pilot.decal)?.name ?? null);
  const titles: LookOption[] = [{ id: null, name: none, locked: null, current: state.pilot.title === null }, ...[...content.cosmetics.titles.values()].map((t) => ({ id: t.id, name: t.name, locked: titleBlocker(content, state, t.id) === null ? null : "That title isn't earned yet.", current: state.pilot.title === t.id }))];
  const decals: LookOption[] = [{ id: null, name: none, locked: null, current: state.pilot.decal === null }, ...[...content.cosmetics.decals.values()].map((d) => ({ id: d.id, name: d.name, locked: decalBlocker(content, state, d.id) === null ? null : "That decal isn't earned yet.", current: state.pilot.decal === d.id }))];
  return {
    title: { label: `Title: ${titleName ?? none}`, options: titles, empty: content.cosmetics.titles.size === 0 },
    decal: { label: `Decal: ${decalName ?? none}`, options: decals, empty: content.cosmetics.decals.size === 0 },
    titleName,
  };
}

// ---------- Fleet > Specialists (§4.5) ----------

/** What each kind of standing discount touches (U1 labels, candidate). */
const EFFECT_LABEL: Readonly<Record<string, string>> = {
  fleetMining: 'Fleet mining yield',
  towFee: 'Tow fees',
  restoreParts: 'Restoration parts',
  restoreTime: 'Restoration time',
  assembly: 'Yard assembly',
  hullPrice: 'Hull prices',
  repair: 'Repairs',
  fuelPrice: 'Fuel cells',
  brokerage: 'Brokerage fees',
};
const CLASS_WORD: Readonly<Record<string, string>> = { S: 'small', M: 'medium', H: 'heavy', C: 'capital' };

export interface SpecialistView {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** "Repairs −15%", "Tow fees −50% (heavy hulls)". */
  readonly effects: readonly string[];
}

export interface SpecialistsView {
  readonly heading: string;
  readonly active: readonly SpecialistView[];
  /** Specialists in content not working for you yet (a count only, never named). */
  readonly toEarn: number;
}

/** Fleet > Specialists: the specialists working for you (domain `activeSpecialists`), with each effect's true number. */
export function specialistsView(content: Content, state: GameState): SpecialistsView {
  const ids = activeSpecialists(content, state);
  const active = ids.map((id): SpecialistView => {
    const sp = content.specialists.get(id)!;
    const effects = sp.effects.map((e) => {
      const change = e.permille - 1000;
      const pct = `${change < 0 ? '−' : '+'}${Math.abs(change) / 10}%`;
      return `${EFFECT_LABEL[e.kind] ?? e.kind} ${pct}${e.hullClass === null ? '' : ` (${CLASS_WORD[e.hullClass]} hulls)`}`;
    });
    return { id, name: sp.name, description: sp.description, effects };
  });
  return { heading: 'Specialists', active, toEarn: content.specialists.size - ids.length };
}

// ---------- Codex > Ships: the collection (§4.5) ----------

/** How a hull first came to you (U1 labels, candidate). */
export const SOURCE_TEXT: Readonly<Record<HullSource, string>> = {
  start: 'your first ship',
  bought: 'bought at a hangar',
  built: 'built at your yard',
  restored: 'restored at your yard',
  contracted: 'built for you by an allied yard',
  captured: 'captured',
  recovered: 'recovered from a wreck',
  granted: 'granted',
  given: 'a gift',
  'before-v39': 'yours before this logbook began',
};

export interface CollectionRow {
  readonly hull: string;
  readonly name: string;
  /** Ships of this hull you own now (the flown one and the hangar). */
  readonly owned: number;
  /** "First yours: bought at a hangar", or null for a hull you have never owned. */
  readonly source: string | null;
  /** "Wearing: Yard colours ×2, Founder's colours", or null when you own none now. */
  readonly liveries: string | null;
  /** The list's badge: "×3" for duplicates grouped in one row, "yours" for one, else null (the Codex's own word). */
  readonly badge: string | null;
}

/** Each known hull (domain `hullsKnown`) once, with how many you own, its first source and the liveries worn. */
export function collectionView(content: Content, state: GameState): readonly CollectionRow[] {
  const known = hullsKnown(content, state);
  const ships = [{ hull: state.hullId, livery: state.livery }, ...state.hangar.map((sh) => ({ hull: sh.hullId, livery: sh.livery }))];
  return [...content.hulls.values()]
    .filter((h) => known.has(h.id))
    .map((h): CollectionRow => {
      const mine = ships.filter((s) => s.hull === h.id);
      const counts = new Map<string, number>();
      for (const s of mine) counts.set(s.livery, (counts.get(s.livery) ?? 0) + 1);
      const worn = [...counts].map(([l, k]) => `${liveryName(content, l)}${k > 1 ? ` ×${k}` : ''}`).join(', ');
      const source = state.legacy.hulls[h.id];
      return { hull: h.id, name: h.name, owned: mine.length, source: source === undefined ? null : `First yours: ${SOURCE_TEXT[source]}`, liveries: mine.length === 0 ? null : `Wearing: ${worn}`, badge: mine.length > 1 ? `×${mine.length}` : mine.length === 1 ? 'yours' : null };
    });
}

// ---------- Mastery toasts (§4.4: parts and goals toast; PIP's voiced line is B2's) ----------

export interface MasteryNews {
  readonly text: string;
  readonly short: string;
}

/** The toast for a mastery event, with the part's true numbers now, or null (an event for a goal this content lacks). */
export function masteryNews(content: Content, state: GameState, e: GameEvent): MasteryNews | null {
  if (e.type === 'MasterySummary') return e.parts.length === 0 ? null : { text: `Mastery so far: ${e.parts.length} parts done`, short: `Mastery: ${e.parts.length} parts` };
  if (e.type !== 'MasteryPartDone' && e.type !== 'MasteryGoalDone') return null;
  const goal = content.mastery.goals.find((g) => g.id === e.goal);
  if (!goal) return null;
  if (e.type === 'MasteryGoalDone') return { text: `${goal.name} mastery complete`, short: `${goal.name} mastery` };
  const part = goal.parts.find((p) => p.id === e.part);
  if (!part) return null;
  return { text: `Mastery · ${goal.name}: ${partText(content, state, part, partStatus(content, state, goal, part))}`, short: `Mastery · ${goal.name}` };
}
