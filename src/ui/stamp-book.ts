import type { StampKind, StampWords } from '../application/stamp-words.ts';

/**
 * The station terminal's rubber stamp, the pure half (M7-PHYS-03-STAMP; docs/design/interactive-physicality-2026-12.md
 * §5 proposal 3). No DOM here, so every rule is testable: which command a stamped button sends (exactly the one the
 * plain button sent before), that the ink goes down only when that command went through, which rows carry ink, that the
 * ink is wiped when the player leaves the page, and where the stamp is in its fall at a given moment.
 *
 * The stamp is feedback, never a gate: the command is dispatched on the tap, first, and the stamp only reads its result.
 * The drawing (src/ui/monitor-controls.ts) is CSS keyframes started with a negative delay, so a redraw in the middle of
 * a fall (every command redraws the page) carries on where it was instead of starting again or blocking the next tap.
 */

/** The head touches the row this long after the tap (the brief: within about a tenth of a second). */
export const STAMP_LAND_MS = 80;
/** It stays pressed a pixel down this long, then lifts. */
export const STAMP_SQUASH_MS = 40;
/** The whole fall, press and lift; after this only the ink is drawn. */
export const STAMP_MS = 260;
/** Ink marks kept on one row: a fourth sale on the same row lifts the oldest. */
export const STAMP_MARKS_PER_ROW = 3;

/** One ink mark on a row. `at` is the tap's time (performance.now() in the browser, any clock in tests). */
export interface InkMark {
  readonly kind: StampKind;
  readonly word: string;
  readonly line: string;
  readonly at: number;
  /** A serial for the whole page (0 the first mark), so each press is its own element in a redraw. */
  readonly n: number;
}

/** A command's result as the stamp reads it (src/ui/panels.ts CommandResultLike). */
export interface StampResult {
  readonly ok: boolean;
  readonly detail?: string;
}

/**
 * The ink on one page of the station screens. Marks are kept by row key until the page changes (another tab, another
 * screen, the screen closing); the panel calls `enter` with the page on every redraw.
 */
export class StampBook {
  private page: string | null = null;
  private readonly rows = new Map<string, InkMark[]>();
  private stamps = 0;

  /** The page now on screen; a different page wipes the ink. */
  enter(page: string): void {
    if (page === this.page) return;
    this.page = page;
    this.rows.clear();
  }

  /** Ink a row (the command went through). Returns the new mark. */
  stamp(key: string, kind: StampKind, words: StampWords, at: number): InkMark {
    const pile = this.rows.get(key) ?? [];
    const mark: InkMark = { kind, word: words.word, line: words.line, at, n: this.stamps++ };
    // Setting an inked row again keeps its place in `keys()` (the order of first ink).
    this.rows.set(key, [...pile, mark].slice(-STAMP_MARKS_PER_ROW));
    return mark;
  }

  /** The marks on a row, oldest first (none: an empty list). */
  on(key: string): readonly InkMark[] {
    return this.rows.get(key) ?? [];
  }

  /** Every inked row, in the order it was first stamped. */
  keys(): readonly string[] {
    return [...this.rows.keys()];
  }

  get size(): number {
    return this.rows.size;
  }
}

/** A stamped button: the command it sends (unchanged from the plain button) and the row its ink goes on. */
export interface StampedCommand<C> {
  readonly command: C;
  readonly key: string;
  readonly kind: StampKind;
}

/** Row keys: the Market's "Sell all ore" bar, a good in the hold, a contract (it moves from the board to YOURS). */
export const SELL_ALL_ROW = 'sell-all';
export const sellRow = (resource: string): string => `sell:${resource}`;
export const contractRow = (contract: string): string => `contract:${contract}`;

/** Sell all ore (the Market's hold bar). */
export function sellAllStamp(quoteVersion: number): StampedCommand<{ readonly type: 'SellAll'; readonly quoteVersion: number }> {
  return { command: { type: 'SellAll', quoteVersion }, key: SELL_ALL_ROW, kind: 'sell' };
}

/** Sell one, or all held, of a good (the Market detail's Sell button). */
export function sellStamp(resource: string, units: number, quoteVersion: number): StampedCommand<{ readonly type: 'Sell'; readonly resource: string; readonly units: number; readonly quoteVersion: number }> {
  return { command: { type: 'Sell', resource, units, quoteVersion }, key: sellRow(resource), kind: 'sell' };
}

/** Accept a contract from the board (the Jobs detail's Accept button). */
export function acceptStamp(contract: string): StampedCommand<{ readonly type: 'AcceptContract'; readonly contract: string }> {
  return { command: { type: 'AcceptContract', contract }, key: contractRow(contract), kind: 'accept' };
}

/**
 * Send the stamped button's command, exactly once, and ink its row only if the command went through. The result is
 * returned untouched for the caller to report as the plain button did (a refusal's reason, a redraw).
 */
export function stampCommand<C, R extends StampResult>(book: StampBook, s: StampedCommand<C>, dispatch: (command: C) => R, words: (kind: StampKind) => StampWords, now: number): { readonly result: R; readonly mark: InkMark | null } {
  const result = dispatch(s.command);
  return { result, mark: result.ok ? book.stamp(s.key, s.kind, words(s.kind), now) : null };
}

/** How a mark is drawn at `now`: with the head still in its fall (and how far in), or as ink alone. */
export interface StampPose {
  /** The stamp head is on screen. */
  readonly head: boolean;
  /** The CSS animation delay that puts the fall where it is now (0 or negative); 0 when nothing moves. */
  readonly delayMs: number;
  /** The ink has been pressed (or, still, is simply there). */
  readonly inked: boolean;
  /** Whether the ink and head animate at all. */
  readonly moving: boolean;
}

/**
 * Where a mark is at `now`. Under Reduce motion (`still`) the ink is there at once, with no head and no travel. Otherwise
 * the head falls for STAMP_LAND_MS, presses for STAMP_SQUASH_MS and lifts away by STAMP_MS; the ink shows from landing.
 */
export function stampPose(mark: InkMark, now: number, still: boolean): StampPose {
  const elapsed = Math.max(0, now - mark.at);
  if (still || elapsed >= STAMP_MS) return { head: false, delayMs: 0, inked: true, moving: false };
  return { head: true, delayMs: 0 - Math.round(elapsed), inked: elapsed >= STAMP_LAND_MS, moving: true };
}

/**
 * The whole-pixel offset of a mark `age` presses old (0 the newest): the newest sits in its place, older ones peek out
 * to its right (toward the row's badge, away from the name), so a pile of sales reads as separate presses.
 */
export function inkOffset(age: number): readonly [number, number] {
  const OFFSETS: readonly (readonly [number, number])[] = [[0, 0], [5, -2], [10, 1]];
  return OFFSETS[Math.min(Math.max(0, age), OFFSETS.length - 1)]!;
}

/** When the thunk plays after the tap: on the landing, or at once when nothing falls. */
export function stampCueDelay(still: boolean): number {
  return still ? 0 : STAMP_LAND_MS;
}
