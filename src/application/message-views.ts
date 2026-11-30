import { SIM_HZ } from '../domain/clock.ts';
import type { Content } from '../domain/content-types.ts';
import { MESSAGE_CATEGORIES, type MessageCategory } from '../domain/message-log.ts';
import type { GameState } from '../domain/state.ts';
import type { HudIcon } from './hud-views.ts';

/**
 * The ship menu's message history (M5-HUD-02; the owner: "an organized history"): the saved log
 * (src/domain/message-log.ts) newest first, filtered by category, each message with the game time and the place it
 * happened. Pure; reads the state, never changes it.
 */

export const MESSAGE_FILTERS = ['all', ...MESSAGE_CATEGORIES] as const;
export type MessageFilter = (typeof MESSAGE_FILTERS)[number];

export const isMessageFilter = (f: unknown): f is MessageFilter => typeof f === 'string' && (MESSAGE_FILTERS as readonly string[]).includes(f);

export const CATEGORY_LABEL: Readonly<Record<MessageFilter, string>> = { all: 'All', missions: 'Missions', trade: 'Trade and credits', combat: 'Combat', discovery: 'Discovery', comms: 'Comms', system: 'Ship and claims' };
/** One word for each filter button. */
export const CATEGORY_SHORT: Readonly<Record<MessageFilter, string>> = { all: 'All', missions: 'Missions', trade: 'Trade', combat: 'Combat', discovery: 'Discovery', comms: 'Comms', system: 'Ship' };
export const CATEGORY_ICON: Readonly<Record<MessageFilter, HudIcon>> = { all: 'journal', missions: 'objective', trade: 'credits', combat: 'attack', discovery: 'scan', comms: 'talk', system: 'ship' };

/** Game time from the start of the game, as a clock: "0:04:09", "12:30:00". */
export function formatGameTime(tick: number): string {
  const s = Math.floor(Math.max(0, tick) / SIM_HZ);
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export interface MessageRowView {
  /** Stable while the menu is open (its place in the log). */
  readonly key: string;
  readonly category: MessageCategory;
  readonly icon: HudIcon;
  readonly categoryLabel: string;
  readonly text: string;
  readonly time: string;
  /** Short: the station when docked, else the sector. */
  readonly place: string;
  /** In full: "Docked at Crown Watch, Ore Crown · Kepler", "Shale Belt · Anchor" (a station named as its sector is said once). */
  readonly placeFull: string;
}

export interface MessageHistoryView {
  readonly filter: MessageFilter;
  /** Newest first. */
  readonly rows: readonly MessageRowView[];
  /** How many messages each filter holds. */
  readonly counts: Readonly<Record<MessageFilter, number>>;
}

export function selectMessageHistory(content: Content, state: GameState, filter: MessageFilter): MessageHistoryView {
  const counts = Object.fromEntries(MESSAGE_FILTERS.map((f) => [f, 0])) as Record<MessageFilter, number>;
  const rows: MessageRowView[] = [];
  for (let i = state.messageLog.length - 1; i >= 0; i--) {
    const m = state.messageLog[i]!;
    counts.all++;
    counts[m.category]++;
    if (filter !== 'all' && m.category !== filter) continue;
    const sector = content.sectors.get(m.sector);
    const station = m.station === null ? undefined : sector?.stations.find((s) => s.id === m.station);
    const system = sector ? content.systems.get(sector.system)?.name : undefined;
    const sectorName = sector?.name ?? 'Unknown space';
    rows.push({
      key: `m:${i}`,
      category: m.category,
      icon: CATEGORY_ICON[m.category],
      categoryLabel: CATEGORY_LABEL[m.category],
      text: m.text,
      time: formatGameTime(m.tick),
      place: station?.name ?? sectorName,
      placeFull: `${station ? `Docked at ${station.name}${station.name === sectorName ? '' : `, ${sectorName}`}` : sectorName}${system ? ` · ${system}` : ''}`,
    });
  }
  return { filter, rows, counts };
}
