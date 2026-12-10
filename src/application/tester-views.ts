import type { Content, HullSlotDef } from '../domain/content-types.ts';
import { defaultFireMode, withFireMode, type FireMode, type FireModes } from '../domain/fire-modes.ts';
import { hostiles } from '../domain/hostiles.ts';
import type { GameEvent, GameState } from '../domain/state.ts';
import { evaluateFit } from '../domain/stats.ts';
import { standardFit, TESTER_DISTANCES, TESTER_MAX_FOES, testerBlocker, testerChoices, testerFoes, testerHulls, testerSlots, type TesterCheats, type TesterSetup } from '../domain/tester.ts';

/**
 * The combat tester's setup screen and its fight readout (src/domain/tester.ts), as views: the UI draws these and
 * builds a `TesterSetup` from the player's picks; every rule (what fits where, power, which hostiles, a boss alone)
 * is the domain's own (`testerChoices`, `testerBlocker`). Candidate words: narrative/passes/2026-12-08-combat-tester-words.md.
 */

/** The words of the tester (candidate; plain UI labels, no speaker). */
export const TESTER_WORDS = {
  menu: 'Combat tester',
  menuSub: 'Any ship, any guns, any enemy',
  title: 'Combat tester',
  ship: 'Your ship',
  loadout: 'Guns and modules',
  standard: 'Standard guns',
  empty: 'Empty',
  enemies: 'Enemies',
  addKind: 'Add another kind',
  remove: 'Remove',
  distance: 'Start distance',
  options: 'Options',
  keepHull: "Can't die",
  endlessArcshell: 'Endless Arcshell',
  noHeat: 'No heat',
  start: 'Start fight',
  safe: 'Your save is not touched. Nothing here is saved.',
  tag: 'TEST',
  respawn: 'Respawn enemies',
  reset: 'Reset fight',
  setup: 'Back to setup',
  exit: 'Exit to title',
  down: 'Your ship is down. Reset the fight to go again.',
} as const;

const MOUNT_WORDS: Readonly<Record<string, string>> = { fixed: 'nose', port: 'left', starboard: 'right', turret: 'turret', main: 'main' };

/** One enemy row on the setup screen: a kind and how many. */
export interface FoeGroup {
  readonly def: string;
  readonly count: number;
}

/** The setup as the screen edits it: enemies grouped by kind (flattened into `TesterSetup.enemies` in order). */
export interface TesterDraft {
  readonly hull: string;
  readonly fit: Readonly<Record<string, string>>;
  /** Fire mode per gun slot (M7-COMBAT-FIREMODES); a slot not listed takes its mount's default. */
  readonly fireModes?: FireModes | undefined;
  readonly groups: readonly FoeGroup[];
  readonly distance: number;
  readonly cheats: TesterCheats;
  /** The rock field (M7-WORLDBREAKER-03, src/domain/tester.ts `TESTER_FIELD`); absent = off. */
  readonly rockField?: boolean | undefined;
}

export function draftSetup(draft: TesterDraft): TesterSetup {
  return { hull: draft.hull, fit: draft.fit, ...(draft.fireModes === undefined ? {} : { fireModes: draft.fireModes }), enemies: draft.groups.flatMap((g) => Array.from({ length: Math.max(0, g.count) }, () => g.def)), distance: draft.distance, cheats: draft.cheats, ...(draft.rockField === true ? { rockField: true } : {}) };
}

/**
 * The fewest of one enemy kind the setup screen allows on a row: one, except that with the rock field a lone row may
 * go to none (a calm field to try the jaws in).
 */
export function foeRowMin(draft: TesterDraft): number {
  return draft.rockField === true && draft.groups.length === 1 ? 0 : 1;
}

export function setupDraft(setup: TesterSetup): TesterDraft {
  const groups: FoeGroup[] = [];
  for (const id of setup.enemies) {
    const last = groups.at(-1);
    if (last && last.def === id) groups[groups.length - 1] = { def: id, count: last.count + 1 };
    else groups.push({ def: id, count: 1 });
  }
  return { hull: setup.hull, fit: setup.fit, ...(setup.fireModes === undefined ? {} : { fireModes: setup.fireModes }), groups, distance: setup.distance, cheats: setup.cheats, ...(setup.rockField === true ? { rockField: true } : {}) };
}

/** The draft with another ship: that hull's Standard guns, the rest emptied (the old fit may not fit it), every gun on its default mode. */
export function withHull(content: Content, draft: TesterDraft, hull: string): TesterDraft {
  return content.hulls.has(hull) ? { ...draft, hull, fit: standardFit(content, hull), fireModes: {} } : draft;
}

/** The draft with the gun in `slot` on `mode` (M7-COMBAT-FIREMODES). */
export function withFireModeDraft(draft: TesterDraft, slot: string, mode: FireMode): TesterDraft {
  return { ...draft, fireModes: withFireMode(draft.fireModes ?? {}, slot, mode) };
}

/** The draft with `module` in `slot` (null: emptied). */
export function withModule(draft: TesterDraft, slot: string, module: string | null): TesterDraft {
  const fit = Object.fromEntries(Object.entries(draft.fit).filter(([s]) => s !== slot));
  if (module !== null) fit[slot] = module;
  return { ...draft, fit };
}

export interface HullOption {
  readonly id: string;
  readonly label: string;
}

export interface SlotView {
  readonly slot: string;
  readonly kind: HullSlotDef['type'];
  readonly label: string;
  readonly current: string | null;
  readonly options: readonly { readonly id: string; readonly label: string }[];
  /** The fitted gun's fire mode (its toggle), or null when the slot holds no gun (M7-COMBAT-FIREMODES). */
  readonly fireMode: FireMode | null;
}

export interface TesterSetupView {
  readonly hulls: readonly HullOption[];
  readonly hull: { readonly id: string; readonly name: string; readonly sprite: string; readonly line: string };
  readonly slots: readonly SlotView[];
  readonly power: { readonly used: number; readonly budget: number };
  readonly foes: readonly HullOption[];
  readonly groups: readonly FoeGroup[];
  /** How many enemies the draft fields, and the most it may. */
  readonly foeCount: number;
  readonly foeMax: number;
  readonly distances: readonly HullOption[];
  /** Why Start is refused, or null. */
  readonly blocker: string | null;
}

const CLASS_WORDS: Readonly<Record<string, string>> = { S: 'small', M: 'medium', H: 'heavy', C: 'capital' };

/** The setup screen's view of a draft. */
export function testerSetupView(content: Content, draft: TesterDraft): TesterSetupView {
  const hull = content.hulls.get(draft.hull) ?? testerHulls(content)[0]!;
  const counters: Record<string, number> = {};
  const all = testerSlots(content, hull.id);
  const gunOn = (slot: string): { missile?: unknown } | undefined => (draft.fit[slot] === undefined ? undefined : content.modules.get(draft.fit[slot]!)?.effects.weapon);
  const mainArmed = all.some((s) => s.mount === 'main' && gunOn(s.id) !== undefined && gunOn(s.id)!.missile == null);
  const slots = all.map((s): SlotView => {
    counters[s.type] = (counters[s.type] ?? 0) + 1;
    const n = counters[s.type]!;
    const label = s.type === 'weapon' ? `Gun ${n} · ${MOUNT_WORDS[s.mount ?? 'fixed'] ?? s.mount}` : s.type === 'sigil' ? `Sigil ${n}` : `Utility ${n}`;
    const current = draft.fit[s.id] ?? null;
    const weapon = current === null ? undefined : content.modules.get(current)?.effects.weapon;
    const fireMode = weapon === undefined ? null : (draft.fireModes?.[s.id] ?? defaultFireMode(s.mount ?? 'fixed', weapon.missile != null, mainArmed));
    return { slot: s.id, kind: s.type, label, current, options: testerChoices(content, hull.id, s.id).map((m) => ({ id: m.id, label: m.name })), fireMode };
  });
  const stats = evaluateFit(content, hull.id, Object.values(draft.fit).filter((m) => content.modules.has(m)), Object.keys(draft.fit).filter((s) => content.modules.has(draft.fit[s]!)));
  const foeCount = draft.groups.reduce((n, g) => n + g.count, 0);
  return {
    hulls: testerHulls(content).map((h) => ({ id: h.id, label: `${h.name} (${CLASS_WORDS[h.class] ?? h.class})` })),
    hull: { id: hull.id, name: hull.name, sprite: hull.sprite, line: `${CLASS_WORDS[hull.class] ?? hull.class} · hull ${hull.base.hull} · Arcshell ${hull.base.shield} · speed ${hull.base.speed}` },
    slots,
    power: { used: stats.powerUsed, budget: stats.powerBudget },
    foes: testerFoes(content).map((d) => ({ id: d.id, label: d.boss !== null ? `${d.name} (boss)` : d.name })),
    groups: draft.groups,
    foeCount,
    foeMax: TESTER_MAX_FOES,
    distances: TESTER_DISTANCES.map((d) => ({ id: String(d), label: `${d}` })),
    blocker: testerBlocker(content, draftSetup(draft)),
  };
}

// ------------------------------------------------------------ the fight readout

/** One line of the readout; consecutive hits on the same hostile within a second add up on one line. */
export interface TesterLogEntry {
  readonly key: string;
  readonly tick: number;
  readonly text: string;
  readonly shield: number;
  readonly hull: number;
  readonly count: number;
}

/** Lines the readout keeps. */
export const TESTER_LOG_LINES = 6;
const MERGE_TICKS = 30;

/** Hostile instance id to its kind's name, kept across ticks so a kill can still be named. */
export function noteNames(content: Content, state: GameState, names: ReadonlyMap<string, string>): ReadonlyMap<string, string> {
  let out: Map<string, string> | null = null;
  for (const e of hostiles(state)) {
    if (names.has(e.id)) continue;
    out ??= new Map(names);
    out.set(e.id, content.enemies.get(e.def)?.name ?? 'Hostile');
  }
  return out ?? names;
}

const pts = (milli: number): number => Math.round(milli / 1000);
const damage = (shield: number, hull: number): string => [shield > 0 ? `${pts(shield)} Arcshell` : null, hull > 0 ? `${pts(hull)} hull` : null].filter((x) => x !== null).join(', ') || 'no damage';

/** A release's kind in the readout (Charge and release). */
const VOLLEY_WORDS: Readonly<Record<'light' | 'early' | 'full', string>> = { light: 'Light shot', early: 'Early volley', full: 'Full volley' };

/**
 * The readout after one batch of events (a tick or a command): hits dealt and taken, misses both ways, dodged volleys
 * and kills, newest last, at most `TESTER_LOG_LINES`. Pure; it reads events only and changes nothing.
 */
export function pushTesterLog(log: readonly TesterLogEntry[], names: ReadonlyMap<string, string>, tick: number, events: readonly GameEvent[]): readonly TesterLogEntry[] {
  const out = [...log];
  const name = (id: string): string => names.get(id) ?? 'Hostile';
  const add = (key: string, shield: number, hull: number, text: (e: { shield: number; hull: number; count: number }) => string): void => {
    const last = out.at(-1);
    if (last && last.key === key && tick - last.tick <= MERGE_TICKS) {
      const merged = { shield: last.shield + shield, hull: last.hull + hull, count: last.count + 1 };
      out[out.length - 1] = { key, tick, ...merged, text: text(merged) };
      return;
    }
    out.push({ key, tick, shield, hull, count: 1, text: text({ shield, hull, count: 1 }) });
  };
  const times = (n: number): string => (n > 1 ? ` (x${n})` : '');
  for (const e of events) {
    if (e.type === 'HostileHit') add(`hit:${e.enemy}:${e.spell === true ? 's' : 'g'}`, e.shield, e.hull, (m) => `${e.spell === true ? 'Spell hit' : 'You hit'} ${name(e.enemy)}: ${damage(m.shield, m.hull)}`);
    else if (e.type === 'ShotMissed' && e.shooter === 'player') add(`miss:${e.target}`, 0, 0, (m) => `You missed ${name(e.target)}${times(m.count)}`);
    else if (e.type === 'ShotMissed' && e.target === 'player') add(`dodge:${e.shooter}`, 0, 0, (m) => `${name(e.shooter)} missed you${times(m.count)}`);
    else if (e.type === 'VolleyDodged') add(`volley:${e.enemy}`, 0, 0, (m) => `Dodged ${name(e.enemy)}'s volley${times(m.count)}`);
    else if (e.type === 'ShipHit') add('taken', e.shield, e.hull, (m) => `You took ${damage(m.shield, m.hull)}`);
    else if (e.type === 'EnemyDestroyed') add(`kill:${e.enemy}`, 0, 0, () => `${name(e.enemy)} destroyed`);
    // E. Charge and release (M7-COMBAT-STYLES): what each release was, so a tester can tell the band from an early let-go.
    else if (e.type === 'VolleyFired') add(`let-go:${e.kind}`, 0, 0, (m) => `${VOLLEY_WORDS[e.kind]}${e.guns.length === 0 ? ': no gun could bear' : ''}${times(m.count)}`);
    else if (e.type === 'ChargeLost' && e.reason === 'overheld') add('overheld', 0, 0, (m) => `Held too long: guns locked${times(m.count)}`);
  }
  return out.slice(-TESTER_LOG_LINES);
}
