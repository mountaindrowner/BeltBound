import { layoutText, type TextLine, type TextPage } from '../application/text-layout.ts';
import { h } from './dom.ts';

/**
 * Text layout markup on screen (M6-TEXT-02; the parser is src/application/text-layout.ts). Lines are block spans, so
 * the markup works inside a `<p>`; references are `.tx-ref` spans in the theme's `--text-ref` colour. Text is only
 * ever set as text nodes (never innerHTML).
 */

function lineNode(line: TextLine): HTMLElement {
  return h('span', { class: 'tx-line' }, ...line.map((s) => (s.ref ? h('span', { class: 'tx-ref' }, s.text) : s.text)));
}

/** One page: its lines. */
export function pageNode(page: TextPage): HTMLElement {
  return h('span', { class: 'tx-page' }, ...page.lines.map(lineNode));
}

/** The whole text: every page, a gap between pages (no paging: history, comms replay, the coach card, details). */
export function richText(text: string): HTMLElement {
  return h('span', { class: 'tx' }, ...layoutText(text).map(pageNode));
}
