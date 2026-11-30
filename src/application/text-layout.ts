/**
 * Text layout markup (M6-TEXT-02; decision in docs/production/DECISIONS.md). Dialogue, tutorial and lesson strings stay
 * plain JSON strings with three marks:
 *
 * - `\n` (one newline): a new line inside the same page.
 * - `\n\n` (a blank line; any run of two or more newlines): a new page. In a conversation the player taps to continue.
 * - `[[TERM]]`: an in-game reference (a button, a screen or tab, an item, a resource, the hold, the map), shown without
 *   the brackets, in capitals and in the reference colour.
 *
 * Pure: no DOM, no Phaser. The UI renders `layoutText`; everything that shows text on one line, measures it or
 * compares it (aria labels, toasts and the message log, list summaries, voice word checks) uses `plainText`.
 * A mark that does not close (`[[` with no `]]`, or a second `[[` before it closes) is shown literally;
 * `lintNarrativeText` reports it.
 */

export interface TextSegment {
  readonly text: string;
  /** An in-game reference: drawn in capitals and the reference colour. */
  readonly ref: boolean;
}

/** One line of a page: its segments in order (never empty). */
export type TextLine = readonly TextSegment[];

export interface TextPage {
  readonly lines: readonly TextLine[];
}

export const REF_OPEN = '[[';
export const REF_CLOSE = ']]';
/** The longest page a text box shows before the writer should start a new one (narrative doctrine, owner 2026-11-30). */
export const PAGE_WORD_LIMIT = 50;

const normalise = (text: string): string => text.replace(/\r\n?/g, '\n');

/** A line's segments: references found left to right; an unclosed or nested opening is kept as text. */
export function parseLine(line: string): TextLine {
  const out: TextSegment[] = [];
  let plain = '';
  let i = 0;
  while (i < line.length) {
    const open = line.indexOf(REF_OPEN, i);
    if (open < 0) {
      plain += line.slice(i);
      break;
    }
    const close = line.indexOf(REF_CLOSE, open + REF_OPEN.length);
    const nested = close < 0 ? -1 : line.indexOf(REF_OPEN, open + REF_OPEN.length);
    if (close < 0 || (nested >= 0 && nested < close)) {
      // Not a reference: keep the brackets as written and look again after them.
      plain += line.slice(i, open + REF_OPEN.length);
      i = open + REF_OPEN.length;
      continue;
    }
    const inner = line.slice(open + REF_OPEN.length, close).trim();
    plain += line.slice(i, open);
    if (inner.length === 0) {
      plain += line.slice(open, close + REF_CLOSE.length);
    } else {
      if (plain.length > 0) out.push({ text: plain, ref: false });
      plain = '';
      out.push({ text: inner.toUpperCase(), ref: true });
    }
    i = close + REF_CLOSE.length;
  }
  if (plain.length > 0 || out.length === 0) out.push({ text: plain, ref: false });
  return out;
}

/**
 * Text → pages → lines → segments. Blank pages and blank lines are dropped (the lint reports them), so a renderer never
 * shows an empty box; text with no marks is one page of one line of one segment, exactly as written.
 */
export function layoutText(text: string): readonly TextPage[] {
  const pages = normalise(text)
    .split(/\n{2,}/)
    .map((page) => ({ lines: page.split('\n').filter((l) => l.trim().length > 0).map(parseLine) }))
    .filter((p) => p.lines.length > 0);
  return pages.length > 0 ? pages : [{ lines: [[{ text: '', ref: false }]] }];
}

/** How many pages a conversation box shows for this text. */
export function pageCount(text: string): number {
  return layoutText(text).length;
}

const lineText = (line: TextLine): string => line.map((s) => s.text).join('');

/** One page as plain text: its lines joined by a space (references in capitals, no brackets). */
export function pagePlainText(page: TextPage): string {
  return page.lines.map(lineText).join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * The text with the markup stripped, on one line: references in capitals without brackets, line and page breaks as
 * spaces. For aria labels, toasts and the message log, summaries, search and word checks.
 */
export function plainText(text: string): string {
  if (!text.includes('\n') && !text.includes('\r') && !text.includes(REF_OPEN)) return text;
  return layoutText(text).map(pagePlainText).join(' ').trim();
}

/** Words as a reader counts them (markup stripped). */
export function wordCount(text: string): number {
  const plain = plainText(text).trim();
  return plain.length === 0 ? 0 : plain.split(/\s+/).length;
}

export interface TextProblem {
  readonly code: 'unbalanced-ref' | 'nested-ref' | 'empty-ref' | 'lowercase-ref' | 'em-dash' | 'empty-page' | 'empty-line' | 'too-many-newlines' | 'long-page';
  readonly message: string;
}

/**
 * The writing rules the layout depends on (M6-TEXT-02): every `[[` closes and none nests, no empty or lowercase
 * reference, no em dash, no empty page or line, at most three newlines in a row, at most PAGE_WORD_LIMIT words a page.
 * Pure; returns every problem found (none: []).
 */
export function lintNarrativeText(text: string): TextProblem[] {
  const problems: TextProblem[] = [];
  const add = (code: TextProblem['code'], message: string): void => {
    problems.push({ code, message });
  };
  const t = normalise(text);
  // References: scan the marks in order.
  let depth = 0;
  let start = -1;
  for (let i = 0; i < t.length; ) {
    if (t.startsWith(REF_OPEN, i)) {
      if (depth > 0) add('nested-ref', `"[[" at ${i} opens inside the reference opened at ${start}`);
      else start = i;
      depth++;
      i += REF_OPEN.length;
    } else if (t.startsWith(REF_CLOSE, i)) {
      if (depth === 0) add('unbalanced-ref', `"]]" at ${i} closes nothing`);
      else if (depth === 1) {
        const inner = t.slice(start + REF_OPEN.length, i);
        if (inner.trim().length === 0) add('empty-ref', `empty reference at ${start}`);
        else if (inner !== inner.toUpperCase()) add('lowercase-ref', `reference "${inner}" is not in capitals`);
        if (inner.includes('\n')) add('unbalanced-ref', `reference at ${start} runs over a line break`);
      }
      depth = Math.max(0, depth - 1);
      i += REF_CLOSE.length;
    } else i++;
  }
  if (depth > 0) add('unbalanced-ref', `"[[" at ${start} never closes`);
  if (t.includes('—')) add('em-dash', 'an em dash (—): use a full stop, a comma or a new line');
  if (/\n{4,}/.test(t)) add('too-many-newlines', 'more than three newlines in a row');
  const pages = t.split(/\n{2,}/);
  pages.forEach((page, p) => {
    if (page.trim().length === 0) {
      add('empty-page', `page ${p + 1} is empty`);
      return;
    }
    page.split('\n').forEach((line, l) => {
      if (line.trim().length === 0) add('empty-line', `page ${p + 1}, line ${l + 1} is empty`);
    });
    const words = wordCount(page);
    if (words > PAGE_WORD_LIMIT) add('long-page', `page ${p + 1} has ${words} words (at most ${PAGE_WORD_LIMIT})`);
  });
  return problems;
}
