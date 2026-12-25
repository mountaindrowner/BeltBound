import type { PanelHost } from './panels.ts';
import { pictureBox, type ShipPicture } from '../render/ship-picture.ts';
import { cueForControl } from '../audio/routing.ts';
import { h } from './dom.ts';
import { drawPart, drawShipParts, spriteSize, type ShipShow } from './icons.ts';
import { ico } from './sheet.ts';
import './station.css';

/**
 * The ship in the bay (M6-UI-STATION, docs/design/station-menus/mockup.html): the hull with its real guns as large as
 * the free room allows at a whole number of device pixels per sprite pixel, a marker on every spot outside the hull, and
 * the part being looked at blinking in place. The Workshop and the Hangar share it. Presentation only: it draws what it
 * is given and reports taps; the pages send the commands.
 */

export interface StageMark {
  readonly slot: string;
  readonly label: string;
  readonly filled: boolean;
  readonly locked: boolean;
  readonly selected: boolean;
  /** Sprite pixels from the hull's pivot. */
  readonly at: readonly [number, number];
  readonly onClick: () => void;
}

export interface StageOptions {
  readonly hull: string;
  readonly picture: ShipPicture;
  /** The livery it wears (src/ui/electives.ts `liveryPass`). */
  readonly paint: { readonly livery: string; readonly pass: ((ctx: CanvasRenderingContext2D) => void) | null } | null;
  readonly marks: readonly StageMark[];
  /** The ship with the chosen part on `slot`: that part blinks where it would sit. */
  readonly preview: { readonly slot: string; readonly picture: ShipPicture } | null;
  /** Things laid over the bay (stats, chips, tray): the ship keeps clear of them. */
  readonly around: () => readonly (Element | null)[];
}

export interface Stage {
  readonly el: HTMLElement;
  /** The box the ship is drawn in. */
  readonly hold: HTMLElement;
  /** Draw the ship again: all of it, or without one slot's part (while it is in the air). */
  draw(show: ShipShow): void;
  /** Where a spot is in `hold`, CSS px (the middle of the hull for something fitted inside it). */
  spot(at: readonly [number, number] | null): { readonly x: number; readonly y: number };
  /** Device pixels per sprite pixel, as laid out. */
  scale(): number;
  /** The free room the ship stands in, in the bay's CSS px. */
  room(): { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
}

/** Clear room kept round the ship, and between two markers' middles, CSS px at the phone's text size. */
const MARGIN = 10;
const MARK_GAP = 42;
/** A marker this far off its spot gets a line back to it; a ship with more markers than this can be a crowd. */
const LEAD_FROM = 16;
const CROWD = 9;
/** The largest scale, CSS px per sprite pixel: a skiff should not fill the bay with four huge blocks. */
const MAX_SCALE = 9;
/** Sprite pixels round the hull in its canvas, at least. */
const PAD = 4;

const dprOf = (): number => Math.max(1, Math.round(window.devicePixelRatio || 1));

interface Edges {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * Markers pushed apart until no two targets overlap (`gap` between middles), and kept inside `within` (where a marker's
 * middle may be); the same input always lands the same way.
 */
export function spreadMarks(points: readonly Point[], gap: number, within: Edges | null = null): { x: number; y: number }[] {
  const inside = (p: { x: number; y: number }): void => {
    if (within === null) return;
    p.x = Math.max(within.left, Math.min(within.right, p.x));
    p.y = Math.max(within.top, Math.min(within.bottom, p.y));
  };
  const out = points.map((p) => ({ x: p.x, y: p.y }));
  out.forEach(inside);
  for (let pass = 0; pass < 60; pass++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i]!;
        const b = out[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= gap - 0.01) continue;
        moved = true;
        // Two spots on one point part along x.
        const ux = d < 0.01 ? 1 : dx / d;
        const uy = d < 0.01 ? 0 : dy / d;
        const push = (gap - d) / 2;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
        inside(a);
        inside(b);
      }
    }
    if (!moved) break;
  }
  return out;
}

/** The free room for the ship: the bay less what is laid over its edges, CSS px. A `bar` lies along the top or the
 *  bottom (a row of filters, the row of spots); anything else stands at the left or the right. */
export function clearRoom(bay: Edges, over: readonly (Edges & { readonly bar?: boolean })[]): { readonly x: number; readonly y: number; readonly w: number; readonly h: number } {
  const W = bay.right - bay.left;
  const H = bay.bottom - bay.top;
  let left = 0;
  let right = 0;
  let top = 0;
  let bottom = 0;
  for (const r of over) {
    const w = r.right - r.left;
    if (w <= 0 || r.bottom <= r.top) continue;
    if (r.bar === true) {
      if ((r.top + r.bottom) / 2 - bay.top > H / 2) bottom = Math.max(bottom, bay.bottom - r.top);
      else top = Math.max(top, r.bottom - bay.top);
    } else if ((r.left + r.right) / 2 - bay.left < W / 2) left = Math.max(left, r.right - bay.left);
    else right = Math.max(right, bay.right - r.left);
  }
  return { x: left, y: top, w: Math.max(40, W - left - right), h: Math.max(40, H - top - bottom) };
}

export function shipStage(o: StageOptions): Stage {
  const ship = h('canvas', { class: 'stage-ship', 'aria-hidden': 'true', ...(o.paint === null ? {} : { 'data-livery-picture': o.paint.livery }) }) as HTMLCanvasElement;
  const ghost = h('canvas', { class: 'stage-ghost', 'aria-hidden': 'true', hidden: o.preview === null }) as HTMLCanvasElement;
  const buttons = o.marks.map((m) =>
    h('button', { type: 'button', class: `mk${m.locked ? ' locked' : m.filled ? '' : ' empty'}${m.selected ? ' on' : ''}${o.preview?.slot === m.slot ? ' prev' : ''}`, 'data-mark': m.slot, 'aria-label': m.label, title: m.label, 'aria-pressed': String(m.selected), click: m.onClick }, h('span', { 'aria-hidden': 'true' }), m.locked ? ico('lock') : null),
  );
  const leads = o.marks.map(() => h('i', { class: 'mk-lead', 'aria-hidden': 'true', hidden: true }));
  const hold = h('div', { class: 'stage-hold', 'data-hull': o.hull }, ship, ghost, ...leads, ...buttons);
  const pad = h('div', { class: 'stage-pad', 'aria-hidden': 'true' });
  const el = h('div', { class: 'ship-bay' }, pad, hold);
  const boxes = [o.picture, ...(o.preview === null ? [] : [o.preview.picture])].map(pictureBox);
  // The canvas margin holds the parts that overhang the hull, so nothing is cut off at its edge.
  const margin = Math.max(PAD, ...boxes.flatMap((b) => [-b.x, -b.y, b.x + b.w - o.picture.size[0], b.y + b.h - o.picture.size[1]]).map(Math.ceil));
  let scale = 1;
  let dpr = 1;
  let shown: ShipShow = { kind: 'all' };
  const spot = (at: readonly [number, number] | null): { x: number; y: number } => {
    const [px, py] = o.picture.pivot;
    const k = scale / dpr;
    return at === null ? { x: (margin + o.picture.size[0] / 2) * k, y: (margin + o.picture.size[1] / 2) * k } : { x: (margin + px + at[0]) * k, y: (margin + py + at[1]) * k };
  };
  const draw = (show: ShipShow): void => {
    shown = show;
    const pass = o.paint?.pass ?? undefined;
    const p = o.preview;
    // A part that changes the whole hull's picture (the Kestrel's rack) blinks the hull; any other blinks alone.
    const whole = p !== null && p.picture.hull !== o.picture.hull;
    drawShipParts(ship, o.picture, scale, dpr, margin, p !== null && !whole && show.kind === 'all' ? { kind: 'without', slot: p.slot } : show, 'ours', pass);
    if (p !== null) drawShipParts(ghost, p.picture, scale, dpr, margin, whole ? { kind: 'all' } : { kind: 'only', slot: p.slot }, 'ours', whole ? pass : undefined);
  };
  let done = '';
  let room = { x: 0, y: 0, w: 0, h: 0 } as ReturnType<typeof clearRoom>;
  const layout = (): void => {
    if (!el.isConnected) {
      observer.disconnect();
      return;
    }
    const bay = el.getBoundingClientRect();
    // Where each thing lies once it has slid in, not where its animation has it now.
    const over = o.around().flatMap((n) => (n instanceof HTMLElement ? [{ left: bay.left + n.offsetLeft, top: bay.top + n.offsetTop, right: bay.left + n.offsetLeft + n.offsetWidth, bottom: bay.top + n.offsetTop + n.offsetHeight, bar: n.dataset['bar'] !== undefined }] : []));
    dpr = dprOf();
    room = clearRoom(bay, over);
    const key = `${JSON.stringify(room)}@${dpr}`;
    if (bay.width === 0 || key === done) return;
    done = key;
    const bw = Math.max(...boxes.map((b) => b.w));
    const bh = Math.max(...boxes.map((b) => b.h));
    scale = Math.max(1, Math.min(MAX_SCALE * dpr, Math.floor(Math.min(((room.w - 2 * MARGIN) * dpr) / bw, ((room.h - 2 * MARGIN) * dpr) / bh))));
    draw(shown);
    const w = ship.width / dpr;
    const hgt = ship.height / dpr;
    hold.style.left = `${Math.round(room.x + (room.w - w) / 2)}px`;
    hold.style.top = `${Math.round(room.y + (room.h - hgt) / 2)}px`;
    hold.style.width = `${w}px`;
    hold.style.height = `${hgt}px`;
    pad.style.left = `${room.x + 8}px`;
    pad.style.top = `${room.y + 8}px`;
    pad.style.width = `${room.w - 16}px`;
    pad.style.height = `${room.h - 16}px`;
    const target = buttons[0]?.offsetWidth ?? 0;
    const gap = Math.max(MARK_GAP, target - 2);
    // Each marker's whole target stays in the ship's room (`hold`'s own pixels).
    const edge = target / 2;
    const x0 = room.x - hold.offsetLeft;
    const y0 = room.y - hold.offsetTop;
    const within = { left: x0 + edge, top: y0 + edge, right: x0 + room.w - edge, bottom: y0 + room.h - edge };
    const place = (marks: readonly StageMark[]): { mark: StageMark; from: Point; to: Point; off: number }[] => {
      const real = marks.map((m) => spot(m.at));
      return spreadMarks(real, gap, within).map((to, i) => ({ mark: marks[i]!, from: real[i]!, to, off: Math.hypot(to.x - real[i]!.x, to.y - real[i]!.y) }));
    };
    let placed = place(o.marks);
    // A giant with a crowd of spots: its padlocked ones are in the row below only, so the ship itself is seen.
    if (o.marks.length > CROWD && placed.some((p) => p.off >= LEAD_FROM)) placed = place(o.marks.filter((m) => !m.locked || m.selected));
    o.marks.forEach((m, i) => {
      const p = placed.find((x) => x.mark === m);
      const b = buttons[i]!;
      const lead = leads[i]!;
      b.hidden = p === undefined;
      lead.hidden = p === undefined || p.off < LEAD_FROM;
      if (p === undefined) return;
      b.style.left = `${Math.round(p.to.x)}px`;
      b.style.top = `${Math.round(p.to.y)}px`;
      // Pushed well off its gun: a thin line back to it.
      lead.style.left = `${Math.round(p.from.x)}px`;
      lead.style.top = `${Math.round(p.from.y)}px`;
      lead.style.width = `${Math.round(p.off)}px`;
      lead.style.transform = `rotate(${Math.atan2(p.to.y - p.from.y, p.to.x - p.from.x)}rad)`;
    });
  };
  const observer = new ResizeObserver(layout);
  observer.observe(el);
  return { el, hold, draw, spot, scale: () => scale, room: () => room };
}

/** A sprite as large as whole device pixels allow in a box of CSS px (a part's picture). */
export function partPicture(sprite: string, boxW: number, boxH: number): HTMLElement {
  const canvas = h('canvas', { class: 'part-pic', 'aria-hidden': 'true' }) as HTMLCanvasElement;
  const size = spriteSize(sprite);
  if (size === null) return ico('workshop', 24);
  const dpr = dprOf();
  drawPart(canvas, sprite, Math.max(1, Math.min(4 * dpr, Math.floor(Math.min((boxW * dpr) / size[0], (boxH * dpr) / size[1])))), dpr);
  return canvas;
}

// ---------- The moment a part goes on ----------

const FLY_MS = 620;
const STAMP_MS = 1500;
const BITS = 18;
const BIT_COLOURS = ['#ffffff', '#ffe1a0', '#e2ad58', '#c2f1da'] as const;

export interface FitMoment {
  readonly slot: string;
  /** The part's sprite, and where on the hull it lands (null: inside). */
  readonly sprite: string;
  readonly at: readonly [number, number] | null;
  /** Where it flies from (the tray's row), viewport CSS px. */
  readonly from: { readonly left: number; readonly top: number } | null;
  readonly word: string;
  readonly still: boolean;
}

/**
 * The part flies from the tray to its spot, hangs over it for a beat, and slams on: a heavy clunk, sparks, a jolt of the
 * whole monitor and a stamp beside the ship (owner: "there should be an obvious sound effect"). Reduce motion: the
 * clunk and the stamp only. The command has already gone through; a redraw in the middle simply shows it fitted.
 */
export function playFit(host: PanelHost, stage: Stage, m: FitMoment): void {
  const { hold } = stage;
  const at = stage.spot(m.at);
  const land = (): void => {
    if (!hold.isConnected) return;
    stage.draw({ kind: 'all' });
    host.menu.controlCue(cueForControl('fit'));
    stampWord(stage, m.word);
    if (m.still) return;
    burst(hold, at.x, at.y);
    const frame = hold.closest<HTMLElement>('.frame');
    frame?.classList.remove('thunk');
    void frame?.offsetWidth;
    frame?.classList.add('thunk');
  };
  if (m.still || m.from === null || typeof hold.animate !== 'function') {
    land();
    return;
  }
  const part = h('canvas', { class: 'stage-fly', 'aria-hidden': 'true' }) as HTMLCanvasElement;
  const dpr = dprOf();
  if (!drawPart(part, m.sprite, stage.scale(), dpr)) {
    land();
    return;
  }
  stage.draw({ kind: 'without', slot: m.slot });
  const w = part.width / dpr;
  const hgt = part.height / dpr;
  part.style.left = `${Math.round(at.x - w / 2)}px`;
  part.style.top = `${Math.round(at.y - hgt / 2)}px`;
  hold.append(part);
  const box = hold.getBoundingClientRect();
  const dx = Math.round(m.from.left - box.left - (at.x - w / 2));
  const dy = Math.round(m.from.top - box.top - (at.y - hgt / 2));
  const up = 'translate(0, -46px) scale(1.25)';
  part.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: up, offset: 0.72 }, { transform: up, offset: 0.86 }, { transform: 'none' }], { duration: FLY_MS, easing: 'steps(16)' }).onfinish = () => {
    part.remove();
    land();
  };
}

function burst(hold: HTMLElement, x: number, y: number): void {
  for (let i = 0; i < BITS; i++) {
    const bit = h('i', { class: 'fit-bit', 'aria-hidden': 'true', style: `left:${x}px;top:${y}px;background:${BIT_COLOURS[i % BIT_COLOURS.length]!}` });
    hold.append(bit);
    const a = (i / BITS) * Math.PI * 2;
    // A fixed scatter (no dice needed for sparks): three rings of throw and three speeds.
    const d = 38 + (i % 3) * 20;
    bit.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.round(Math.cos(a) * d)}px, ${Math.round(Math.sin(a) * d)}px)`, opacity: 0 }], { duration: 420 + (i % 4) * 60, easing: 'steps(7)' }).onfinish = () => bit.remove();
  }
}

function stampWord(stage: Stage, word: string): void {
  stage.el.querySelector('.fit-stamp')?.remove();
  const stamp = h('div', { class: 'fit-stamp', role: 'status' }, word);
  // Beside the ship, never over the new gun: on the side with more room, and inside the ship's own room.
  const { hold } = stage;
  const room = stage.room();
  stage.el.append(stamp);
  const half = stamp.offsetWidth / 2 + 6;
  const before = hold.offsetLeft - room.x;
  const after = room.x + room.w - (hold.offsetLeft + hold.offsetWidth);
  const x = after >= before - 1 ? Math.min(room.x + room.w - half, hold.offsetLeft + hold.offsetWidth + half) : Math.max(room.x + half, hold.offsetLeft - half);
  stamp.style.left = `${Math.round(x)}px`;
  stamp.style.top = `${Math.round(hold.offsetTop + hold.offsetHeight * 0.42)}px`;
  window.setTimeout(() => stamp.remove(), STAMP_MS);
}

// ---------- Saying no, loudly ----------

/** A message on the page (beside a bay's stats; red when it is a refusal), for about three seconds. */
export function say(page: ParentNode, text: string, bad = false): void {
  const place = '.bay, .dock-page';
  const bay = page.querySelector<HTMLElement>('.mk-counter') ?? page.querySelector<HTMLElement>(place) ?? (page instanceof HTMLElement && page.matches(place) ? page : null);
  if (bay === null) return;
  bay.querySelector('.bay-say')?.remove();
  const line = h('p', { class: `bay-say${bad ? ' bad' : ''}`, role: bad ? 'alert' : 'status' }, text);
  bay.append(line);
  window.setTimeout(() => line.remove(), 3400);
}

export const again = (el: Element | null, name: string): void => {
  if (!(el instanceof HTMLElement)) return;
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
};

/**
 * A refused button (owner: running out of money wasn't obvious): it stays pressable, shakes, buzzes and says what is
 * short beside the stats; when it is money, the credits flash red too.
 */
export function refuse(host: PanelHost, button: HTMLElement, r: { readonly text: string; readonly money: boolean }): void {
  host.menu.controlCue('ui.invalid');
  again(button, 'shake');
  const frame = button.closest('.frame');
  if (frame !== null) say(frame, r.text, true);
  if (!r.money) return;
  const chip = frame?.querySelector('#credits-chip') ?? null;
  again(chip, 'short');
  window.setTimeout(() => chip?.classList.remove('short'), 1100);
}
