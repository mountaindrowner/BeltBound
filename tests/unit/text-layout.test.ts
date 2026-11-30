import { describe, expect, it } from 'vitest';
import { layoutText, lintNarrativeText, pageCount, parseLine, plainText, wordCount } from '../../src/application/text-layout.ts';

const codes = (text: string): string[] => lintNarrativeText(text).map((p) => p.code);

describe('text layout markup (M6-TEXT-02)', () => {
  it('plain text is one page of one line of one segment, unchanged', () => {
    expect(layoutText('Hold is full. Sell it.')).toEqual([{ lines: [[{ text: 'Hold is full. Sell it.', ref: false }]] }]);
    expect(plainText('Hold is full. Sell it.')).toBe('Hold is full. Sell it.');
    expect(pageCount('Hold is full.')).toBe(1);
  });

  it('one newline is a new line; a blank line is a new page', () => {
    const pages = layoutText('First line.\nSecond line.\n\nNext page.');
    expect(pages).toHaveLength(2);
    expect(pages[0]!.lines.map((l) => l[0]!.text)).toEqual(['First line.', 'Second line.']);
    expect(pages[1]!.lines).toEqual([[{ text: 'Next page.', ref: false }]]);
    // Windows line ends and longer runs read the same.
    expect(layoutText('A\r\nB\r\n\r\nC')).toEqual(layoutText('A\nB\n\nC'));
    expect(pageCount('A\n\n\nB')).toBe(2);
  });

  it('references lose their brackets and read in capitals', () => {
    expect(parseLine('Open the [[MAP]], then [[SELL]].')).toEqual([
      { text: 'Open the ', ref: false },
      { text: 'MAP', ref: true },
      { text: ', then ', ref: false },
      { text: 'SELL', ref: true },
      { text: '.', ref: false },
    ]);
    expect(parseLine('[[HOLD]]')).toEqual([{ text: 'HOLD', ref: true }]);
    expect(parseLine('[[the hold]]')).toEqual([{ text: 'THE HOLD', ref: true }]);
  });

  it('broken marks are shown literally, never swallowed', () => {
    expect(parseLine('a [[MAP b')).toEqual([{ text: 'a [[MAP b', ref: false }]);
    expect(parseLine('a [[]] b')).toEqual([{ text: 'a [[]] b', ref: false }]);
    expect(parseLine('x ]] y')).toEqual([{ text: 'x ]] y', ref: false }]);
    expect(parseLine('[[A [[B]] C')).toEqual([
      { text: '[[A ', ref: false },
      { text: 'B', ref: true },
      { text: ' C', ref: false },
    ]);
  });

  it('plainText strips the markup onto one line', () => {
    expect(plainText('Your [[HOLD]] is full.\nSell at the [[MARKET]].\n\nThen come back.')).toBe('Your HOLD is full. Sell at the MARKET. Then come back.');
    expect(plainText('[[MAP]]')).toBe('MAP');
    expect(wordCount('Tap [[SELL ALL]].\n\nDone.')).toBe(4);
    expect(wordCount('')).toBe(0);
  });

  it('blank pages and lines are dropped from the layout (the lint reports them)', () => {
    expect(layoutText('\n\nA\n \nB\n\n')).toEqual([{ lines: [[{ text: 'A', ref: false }], [{ text: 'B', ref: false }]] }]);
    expect(layoutText('')).toEqual([{ lines: [[{ text: '', ref: false }]] }]);
  });
});

describe('lintNarrativeText', () => {
  it('passes well-formed text', () => {
    expect(lintNarrativeText('Your [[HOLD]] is full.\nSell it.\n\nThen fly back.')).toEqual([]);
    expect(lintNarrativeText('A\n\n\nB')).toEqual([]);
  });

  it('finds unbalanced, nested, empty and lowercase references', () => {
    expect(codes('Open the [[MAP')).toEqual(['unbalanced-ref']);
    expect(codes('Open the MAP]]')).toEqual(['unbalanced-ref']);
    expect(codes('[[A [[B]] C]]')).toContain('nested-ref');
    expect(codes('Tap [[]] now')).toEqual(['empty-ref']);
    expect(codes('Tap [[  ]] now')).toEqual(['empty-ref']);
    expect(codes('Tap [[Sell]] now')).toEqual(['lowercase-ref']);
    expect(codes('Tap [[SELL\nALL]] now')).toContain('unbalanced-ref');
  });

  it('finds em dashes, empty pages and lines, and runs of newlines', () => {
    expect(codes('Wait — no.')).toEqual(['em-dash']);
    expect(codes('Wait - no. Wait – no.')).toEqual([]);
    expect(codes('\n\nA')).toEqual(['empty-page']);
    expect(codes('A\n\n')).toEqual(['empty-page']);
    expect(codes('A\n \nB')).toEqual(['empty-line']);
    expect(codes('\nA')).toEqual(['empty-line']);
    expect(codes('A\n\n\n\nB')).toEqual(['too-many-newlines']);
  });

  it('counts a page by its words with the markup stripped', () => {
    const fifty = Array.from({ length: 50 }, (_, i) => `w${i}`).join(' ');
    expect(codes(fifty)).toEqual([]);
    expect(codes(`${fifty} more`)).toEqual(['long-page']);
    // The markup is not a word of its own; two pages of 50 are fine.
    expect(codes(`${fifty.replace('w0', '[[W0]]')}\n\n${fifty}`)).toEqual([]);
    expect(lintNarrativeText(`${fifty} more`)[0]!.message).toMatch(/51 words/);
  });
});
