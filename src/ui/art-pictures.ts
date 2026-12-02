import { h } from './dom.ts';
import type { GlyphFont, IllustrationArt, IllustrationBook } from './illustrations.ts';

/**
 * DOM pieces for the bespoke illustrations (M6-ART-WORLD): a framed illustration at a whole scale (item art in item
 * details, the peoples' plates in the Codex) and glyph text in an alien font with the readable words beside it.
 * Presentation only. A picture that fails to load removes itself, and the detail keeps its icon.
 */

/** An illustration drawn at `scale` CSS px per art pixel (pixelated), in the detail pane's picture slot. */
export function illustration(art: IllustrationArt, alt: string, scale: number, kind: 'item' | 'plate'): HTMLElement {
  const frame = h('span', { class: `art-frame art-${kind}`, 'data-art': art.id });
  const img = h('img', { class: 'art-img', src: art.src, alt, width: String(art.width * scale), height: String(art.height * scale), decoding: 'async', draggable: 'false' });
  img.addEventListener('error', () => frame.remove(), { once: true });
  frame.append(img);
  return frame;
}

/**
 * Glyph text: `text` drawn in the glyph font (hidden from screen readers) with the readable words under it, or just the
 * readable words when there is no font. `title` is the hover hint (a phrase's meaning).
 */
export function glyphText(font: GlyphFont | null, text: string, readable: string, cls = ''): HTMLElement {
  if (!font) return h('span', { class: `glyphs ${cls}`.trim() }, readable);
  return h(
    'span',
    { class: `glyph-pair ${cls}`.trim(), 'data-glyph-font': font.id },
    h('span', { class: 'glyph-script', 'aria-hidden': 'true', style: `font-family: '${font.family}', monospace` }, text),
    h('span', { class: 'glyph-read' }, readable),
  );
}

/** A good's illustration for its detail (M6-ART-WORLD), at 2x; null keeps the plain icon. */
export function itemPicture(art: IllustrationBook, resource: string, name: string): HTMLElement | null {
  const a = art.item(resource);
  return a ? illustration(a, name, 2, 'item') : null;
}

/** A people's field-guide plate for the Codex (M6-ART-WORLD), at 1x (the pane shows it at 2x on large screens by CSS); null when none. */
export function platePicture(art: IllustrationBook, species: string, name: string): HTMLElement | null {
  const a = art.plate(species);
  return a ? illustration(a, name, 1, 'plate') : null;
}
