import { h } from './dom.ts';
import { drawPart } from './icons.ts';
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

/** Size the backdrop image to cover its layer at whole device pixels, now and whenever the layer changes size. */
export function fitDockBackdrop(layer: HTMLElement, art: IllustrationArt): void {
  const box = layer.querySelector<HTMLElement>('.dock-art') ?? layer.querySelector<HTMLElement>('.dock-backdrop-img');
  if (!box) return;
  const fit = (): void => {
    if (!layer.isConnected) {
      observer.disconnect();
      return;
    }
    const r = layer.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const size = coverScale(r.width, r.height, art, window.devicePixelRatio);
    box.style.width = `${size.width}px`;
    box.style.height = `${size.height}px`;
  };
  const observer = new ResizeObserver(fit);
  observer.observe(layer);
  fit();
}

// ---------- The dock round the monitor (M6-UI-STATION) ----------

/** A light in the scene that flickers or breathes: its box in the scene's own pixels, its colour, and how it goes. */
export interface DockLight {
  readonly box: readonly [x: number, y: number, w: number, h: number];
  readonly colour: string;
  readonly beat: 'tube' | 'lantern' | 'blink' | 'pulse';
}

/** What moves in a dock, in the painted scene's pixels (480x270), kept to the edges a PC's monitor leaves in view. */
export interface DockLife {
  readonly lights: readonly DockLight[];
  /** Where someone is welding. */
  readonly sparks: readonly (readonly [x: number, y: number])[];
  /** Whether a hauler drone climbs past beside the monitor. */
  readonly drone: boolean;
}

/**
 * The dock behind a PC's station monitor was "just a still" (the owner, 2026-12-04, who likes it there): a lamp that
 * flickers, a welder, a drone climbing past. Placed by eye on each painted scene, over things that are already lamps,
 * lanterns and tubes in it.
 */
export const DOCK_LIFE: Readonly<Record<string, DockLife>> = {
  'scene.dock.dock-nine': { lights: [{ box: [76, 7, 80, 6], colour: '#d9fff0', beat: 'tube' }, { box: [101, 31, 70, 5], colour: '#d9fff0', beat: 'tube' }], sparks: [[40, 196]], drone: true },
  'scene.dock.foundry-exchange': { lights: [{ box: [414, 134, 14, 18], colour: '#ffb45e', beat: 'lantern' }, { box: [462, 72, 14, 60], colour: '#ffcf70', beat: 'blink' }, { box: [206, 208, 50, 22], colour: '#ff8a3c', beat: 'pulse' }, { box: [286, 238, 60, 30], colour: '#ff8a3c', beat: 'pulse' }], sparks: [[300, 250]], drone: false },
  'scene.dock.freeport': { lights: [{ box: [36, 168, 14, 20], colour: '#ffb45e', beat: 'lantern' }, { box: [400, 176, 14, 20], colour: '#ffb45e', beat: 'lantern' }, { box: [462, 176, 14, 20], colour: '#ffb45e', beat: 'lantern' }], sparks: [[62, 232]], drone: true },
  'scene.dock.ninth': { lights: [{ box: [30, 118, 42, 18], colour: '#c8ceff', beat: 'pulse' }, { box: [392, 30, 76, 20], colour: '#ffcf70', beat: 'pulse' }], sparks: [], drone: false },
  'scene.dock.crossing-customs': { lights: [{ box: [424, 106, 14, 12], colour: '#ff5a4a', beat: 'blink' }, { box: [248, 34, 20, 18], colour: '#ff5a4a', beat: 'blink' }, { box: [368, 28, 20, 18], colour: '#ff5a4a', beat: 'blink' }], sparks: [], drone: true },
  'scene.dock.helix-gate': { lights: [{ box: [24, 72, 22, 32], colour: '#ffcf70', beat: 'blink' }, { box: [28, 140, 50, 18], colour: '#ffcf70', beat: 'tube' }, { box: [70, 220, 16, 26], colour: '#ffb45e', beat: 'lantern' }], sparks: [], drone: true },
  'scene.dock.crown-watch': { lights: [{ box: [34, 6, 44, 50], colour: '#fff0c0', beat: 'tube' }], sparks: [[52, 214]], drone: false },
  'scene.dock.procession-watch': { lights: [{ box: [422, 104, 20, 24], colour: '#9ff7ff', beat: 'pulse' }], sparks: [], drone: false },
  'scene.dock.farwatch-lab': { lights: [{ box: [412, 178, 20, 28], colour: '#7dffb0', beat: 'pulse' }, { box: [460, 176, 18, 30], colour: '#7dffb0', beat: 'pulse' }, { box: [66, 14, 50, 50], colour: '#e8f4ff', beat: 'tube' }], sparks: [], drone: true },
};

const ART = { w: 480, h: 270 } as const;
const part = (n: number, of: number): string => `${Math.round((n / of) * 10000) / 100}%`;

/**
 * The dock round a PC's station monitor: the station's own scene, bright, with a little life in it (none under Reduce
 * motion), or a plain dock wall where a station has no painted scene yet. Behind the sheet, seen only where the monitor
 * leaves room (src/ui/station.css shows it on PC sizes).
 */
export function dockScene(art: IllustrationArt | null, still: boolean): HTMLElement {
  const layer = h('div', { class: `dock-backdrop dock-scene${still ? ' still' : ''}${art === null ? ' bare' : ''}`, 'aria-hidden': 'true', ...(art === null ? {} : { 'data-dock-scene': art.id }) });
  if (art === null) return layer;
  const img = h('img', { src: art.src, alt: '', width: String(art.width), height: String(art.height), decoding: 'async', draggable: 'false' });
  const box = h('div', { class: 'dock-art' }, img);
  img.addEventListener('error', () => layer.classList.add('bare'), { once: true });
  layer.append(box);
  const life = still ? undefined : DOCK_LIFE[art.id];
  if (life === undefined) return layer;
  life.lights.forEach((l, i) => {
    const [x, y, w, hgt] = l.box;
    box.append(h('i', { class: `dock-light ${l.beat}`, style: `left:${part(x, ART.w)};top:${part(y, ART.h)};width:${part(w, ART.w)};height:${part(hgt, ART.h)};--lit:${l.colour};animation-delay:${-1.7 * i}s` }));
  });
  life.sparks.forEach(([x, y]) => box.append(h('i', { class: 'dock-spark', style: `left:${part(x, ART.w)};top:${part(y, ART.h)}` })));
  if (life.drone) {
    const canvas = h('canvas', { class: 'dock-drone' });
    const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
    if (drawPart(canvas, 'drone.union.hauler', 3 * dpr, dpr)) layer.append(canvas);
  }
  return layer;
}
