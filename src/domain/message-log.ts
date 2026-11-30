import type { Content } from './content-types.ts';
import { fail, ok, type GameState, type Result } from './state.ts';

/**
 * The saved message log (M5-HUD-02; the owner: "an organized history" of messages, saved, not session-only). Every
 * piece of news the flight HUD tells as a toast is kept here in full, with the game time it happened, the place
 * (the sector, and the station when docked) and one of a small fixed set of categories, so the ship menu's Journal
 * can show it newest first and filtered by category after a reload.
 *
 * The words are written by the application layer from game events (src/application/event-news.ts); this module only
 * validates them, stamps the time and place from the state, and keeps the newest MESSAGE_LOG_SIZE. It never decides
 * a game rule and nothing in the simulation reads the log. Pure and deterministic: the same state and the same news
 * give the same log.
 */

/** The categories, in the order the history's filters show them. */
export const MESSAGE_CATEGORIES = ['missions', 'trade', 'combat', 'discovery', 'comms', 'system'] as const;
export type MessageCategory = (typeof MESSAGE_CATEGORIES)[number];

/** The newest entries kept (older ones drop off the end). */
export const MESSAGE_LOG_SIZE = 200;
/** The longest text kept (the longest toast today is under 300 characters). */
export const MESSAGE_TEXT_MAX = 600;
/** The most entries one batch of news may add. */
export const MESSAGE_BATCH_MAX = 32;

export interface MessageEntry {
  /** Simulation tick (30 Hz, from the start of the game) when it was logged. */
  readonly tick: number;
  readonly category: MessageCategory;
  /** The whole message, as the toast told it. */
  readonly text: string;
  /** Where the ship was: its sector, and the station when docked. */
  readonly sector: string;
  readonly station: string | null;
}

/** A message to log: the place and time come from the state. */
export interface MessageDraft {
  readonly category: MessageCategory;
  readonly text: string;
}

export const isMessageCategory = (c: unknown): c is MessageCategory => typeof c === 'string' && (MESSAGE_CATEGORIES as readonly string[]).includes(c);

// Control characters (C0, DEL, C1) and the line and paragraph separators: a message is one plain line of text.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;

/** Why a message text cannot be logged, or null when it can: one trimmed line, 1–MESSAGE_TEXT_MAX characters. */
export function messageTextProblem(text: unknown): string | null {
  if (typeof text !== 'string') return 'not text';
  if (text.length === 0 || text.trim() !== text) return 'empty or padded';
  if (text.length > MESSAGE_TEXT_MAX) return 'too long';
  if (CONTROL.test(text)) return 'not one plain line';
  return null;
}

/** Fit any text to the log's rules: one line, trimmed, at most MESSAGE_TEXT_MAX characters (an ellipsis when cut). */
export function clipMessage(text: string): string {
  // eslint-disable-next-line no-control-regex
  const line = text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim();
  return line.length <= MESSAGE_TEXT_MAX ? line : `${line.slice(0, MESSAGE_TEXT_MAX - 1).trimEnd()}…`;
}

/**
 * Add news to the log, stamped with the state's tick and place, keeping the newest MESSAGE_LOG_SIZE. Every draft is
 * checked first; one bad draft refuses the whole batch and the state is returned untouched. An empty batch is a no-op.
 */
export function appendMessages(state: GameState, drafts: readonly MessageDraft[]): Result<GameState> {
  if (!Array.isArray(drafts) || drafts.length > MESSAGE_BATCH_MAX) return fail('invalid', `at most ${MESSAGE_BATCH_MAX} messages at a time`);
  for (const d of drafts) {
    if (d === null || typeof d !== 'object' || !isMessageCategory(d.category)) return fail('invalid', 'unknown message category');
    const problem = messageTextProblem(d.text);
    if (problem !== null) return fail('invalid', `message text is ${problem}`);
  }
  if (drafts.length === 0) return ok(state);
  const added: MessageEntry[] = drafts.map((d) => ({ tick: state.tick, category: d.category, text: d.text, sector: state.sectorId, station: state.dockedAt }));
  const all = [...state.messageLog, ...added];
  return ok({ ...state, messageLog: all.length > MESSAGE_LOG_SIZE ? all.slice(all.length - MESSAGE_LOG_SIZE) : all });
}

/**
 * Why a saved log does not add up, or null when it does (src/application/save-codec.ts calls this on load): within the
 * bound, oldest first, never ahead of the clock, every text one plain line, every place a sector (and a station in it)
 * this build has.
 */
export function messageLogProblem(content: Content, state: GameState): { readonly code: 'invalid' | 'unknown-content'; readonly detail: string } | null {
  const log = state.messageLog;
  if (log.length > MESSAGE_LOG_SIZE) return { code: 'invalid', detail: 'the message log is too long' };
  let last = 0;
  for (const m of log) {
    if (!Number.isSafeInteger(m.tick) || m.tick < last || m.tick > state.tick) return { code: 'invalid', detail: 'the message log is out of order' };
    last = m.tick;
    if (!isMessageCategory(m.category) || messageTextProblem(m.text) !== null) return { code: 'invalid', detail: 'a logged message is malformed' };
    const sector = content.sectors.get(m.sector);
    if (!sector) return { code: 'unknown-content', detail: `the message log names unknown sector ${m.sector}` };
    if (m.station !== null && !sector.stations.some((s) => s.id === m.station)) return { code: 'unknown-content', detail: `the message log names unknown station ${m.station}` };
  }
  return null;
}
