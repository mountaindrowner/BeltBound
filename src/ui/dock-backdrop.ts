import { h } from './dom.ts';
import type { IllustrationArt } from './illustrations.ts';

/**
 * The docked station's backdrop (M6-ART-WORLD): the station's interior scene behind the station screens' body, under
 * a scrim in the screen's own colour so every list and detail stays readable. Drawn at a whole number of device
 * pixels per art pixel, as large as it needs to cover the body (the edges crop). A slow drift runs only without
 * Reduce motion. Presentation only.
 */

/** Device pixels per art pixel that cover a box of `w`x`h` CSS px (at least 1), and the drawn size in CSS px. */
export function coverScale(w: number, h: number, art: { readonly width: number; readonly height: number }, dpr: number): { readonly scale: number; readonly width: number; readonly height: number } {
  const ratio = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const need = Math.max((w * ratio) / art.width, (h * ratio) / art.height, 1);
  const scale = Math.ceil(need - 1e-9);
  return { scale, width: (art.width * scale) / ratio, height: (art.height * scale) / ratio };
}

export function dockBackdrop(art: IllustrationArt, still: boolean): HTMLElement {
  const img = h('img', { class: 'dock-backdrop-img', src: art.src, alt: '', width: String(art.width), height: String(art.height), decoding: 'async', draggable: 'false' });
  const layer = h('div', { class: `dock-backdrop${still ? ' still' : ''}`, 'aria-hidden': 'true', 'data-backdrop': art.id }, img, h('div', { class: 'dock-scrim' }));
  img.addEventListener('error', () => layer.remove(), { once: true });
  return layer;
}

/** Size the backdrop image to cover its layer at whole device pixels (called once the layer is laid out). */
export function fitDockBackdrop(layer: HTMLElement, art: IllustrationArt): void {
  const img = layer.querySelector<HTMLImageElement>('.dock-backdrop-img');
  if (!img) return;
  const r = layer.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return;
  const fit = coverScale(r.width, r.height, art, window.devicePixelRatio);
  img.style.width = `${fit.width}px`;
  img.style.height = `${fit.height}px`;
}
