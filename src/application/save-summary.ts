import type { Content } from '../domain/content-types.ts';
import type { GameState } from '../domain/state.ts';
import { SIM_HZ } from '../domain/clock.ts';

/**
 * What the title screen says about a save before you continue it (ticket
 * M5-INTRO-01): the ship, credits, where it is, the job in hand and how long
 * it has been played. Pure; reads state, never changes it.
 */
export interface SaveSummary {
  /** The ship's name and, when it differs, its hull: "Kestrel" or "Tallow (Burro)". */
  readonly ship: string;
  readonly credits: string;
  /** "Dock Nine, Anchor". */
  readonly location: string;
  /** Campaign chapter of the job in hand (1 when nothing is open). */
  readonly chapter: number;
  /**
   * Where the player is: "1.3 Hollow-17" (the pinned job first) while the story runs; once it is done, the elective
   * run in hand ("The Licensed Lane, tier 1") or "Charter work"; null when the journal is empty.
   */
  readonly mission: string | null;
  /** Active play time from the simulation clock ("<1 min", "42 min", "3 h 05 min"). */
  readonly playTime: string;
  /** "Saved 4 min ago", or null when the save time is unknown. */
  readonly saved: string | null;
  /**
   * Who flies it: the pilot's name and portrait id (M6-PILOT-01), and the title they wear (M8-ENDGAME, plan §4.4: the
   * pilot card, the save summary and the finale's numbers show it), or null.
   */
  readonly pilot: { readonly name: string; readonly portrait: string; readonly title: string | null };
}

/** The title the pilot wears, by its content name (null: none, or one this build no longer lists). */
export function pilotTitleName(content: Content, state: GameState): string | null {
  return state.pilot.title === null ? null : (content.cosmetics.titles.get(state.pilot.title)?.name ?? null);
}

export function formatPlayTime(ticks: number): string {
  const minutes = Math.floor(Math.max(0, ticks) / SIM_HZ / 60);
  if (minutes < 1) return '<1 min';
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

export function formatAgo(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

/** CANDIDATE words (M8-ENDGAME-POLISH-01): the save's place once the story is done and no job is in hand. */
export const SUMMARY_WORDS = { endgame: 'Charter work', elective: '{name}, tier {tier}' } as const;

/** The flag 8.3 sets in every ending (src/domain/mastery.ts CHARTER_FLAG): the story is done, the endgame is open. */
const STORY_DONE = 'charter.endgame';

export function selectSaveSummary(content: Content, state: GameState, savedAtUtcMs: number | null, nowMs: number): SaveSummary {
  const hull = content.hulls.get(state.hullId)?.name ?? 'ship';
  const sector = content.sectors.get(state.sectorId);
  const system = sector ? content.systems.get(sector.system) : undefined;
  const order = [...content.missions.keys()];
  const active = Object.keys(state.missions.active).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const pinned = state.missions.pinned !== null && state.missions.active[state.missions.pinned] ? state.missions.pinned : null;
  // Once the story is done the save is in the endgame (M8-ENDGAME-POLISH-01: a finale save named the chapter 6 side
  // job still pinned on its journal): the elective run in hand, else "Charter work", the chapter the last one played.
  const storyDone = state.flags[STORY_DONE] === true;
  const run = state.electives.active;
  const runDef = run === null ? undefined : content.electives.get(run.id);
  const current = storyDone ? null : (pinned ?? active[0] ?? null);
  const def = current === null ? undefined : content.missions.get(current);
  const done = state.missions.completed.map((id) => content.missions.get(id)?.chapter ?? 1);
  const chapter = def?.chapter ?? (done.length > 0 ? Math.max(...done) : 1);
  const endgame = runDef !== undefined ? SUMMARY_WORDS.elective.replace('{name}', runDef.name).replace('{tier}', String(run!.tier)) : SUMMARY_WORDS.endgame;
  const mission = def ? `${def.code} ${def.title}` : storyDone ? endgame : null;
  return {
    ship: state.shipName === hull ? hull : `${state.shipName} (${hull})`,
    credits: `${state.credits.toLocaleString('en-US')} Cr`,
    location: sector ? `${sector.name}${system ? `, ${system.name}` : ''}` : 'unknown space',
    chapter,
    mission,
    playTime: formatPlayTime(state.tick),
    pilot: { name: state.pilot.name, portrait: state.pilot.portrait, title: pilotTitleName(content, state) },
    saved: savedAtUtcMs === null || !Number.isFinite(savedAtUtcMs) || savedAtUtcMs <= 0 ? null : `Saved ${formatAgo(nowMs - savedAtUtcMs)}`,
  };
}
