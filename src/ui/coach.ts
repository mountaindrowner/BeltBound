import { COACH_SPEAKER, type CoachCard, type CoachPoint } from '../application/coach.ts';
import type { GameEvent } from '../domain/state.ts';
import { plainText } from '../application/text-layout.ts';
import { h } from './dom.ts';
import { portraitSmall, type PortraitBook } from './portraits.ts';
import { richText } from './rich-text.ts';
import './coach.css';

/**
 * PIP's coach card and the highlight on what it points at (masterplan §06.3). Presentation only: it
 * reads coach cards from the application layer, never blocks input (everything is pointer-transparent
 * except its own two small buttons) and never acts for the player. Putting a lesson away is a
 * DismissLesson command sent through `onDismiss`.
 */

export interface CoachDeps {
  /** PIP's face (a crop of the dialogue portrait) when the art exists; null shows a placeholder glyph. */
  readonly portrait: HTMLElement | null;
  readonly worldToScreen: (x: number, y: number) => { x: number; y: number; scale: number };
  readonly stickActive: () => boolean;
  readonly onDismiss: (lesson: string) => void;
  readonly onEndReplay: () => void;
  /** Where an element a card points at would appear when it is not on screen (the menu system's tab or row; M5-UI-02). */
  readonly reveal?: (selector: string) => string | null;
}

type Rect = { left: number; top: number; right: number; bottom: number };
type Placement = 'left' | 'right' | 'bottom';

const SUCCESS_MS = 800;
const rectOf = (node: Element | null): Rect | null => {
  if (!node) return null;
  const r = node.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null;
};

/** The coach's face: the coach speaker's portrait through the same speaker → portrait mapping as dialogue, or null. */
export function coachPortrait(book: PortraitBook): HTMLElement | null {
  if (!book.art(COACH_SPEAKER)) return null;
  const face = portraitSmall(book, COACH_SPEAKER, null, '');
  face.classList.add('coach-avatar');
  return face;
}

export class Coach {
  private readonly deps: CoachDeps;
  private readonly layer = h('div', { id: 'coach-layer' });
  private readonly card = h('section', { id: 'coach', class: 'coach-card', role: 'status', 'aria-live': 'polite', hidden: true });
  private readonly speaker = h('span', { class: 'coach-speaker' });
  private readonly line = h('p', { class: 'coach-line' });
  private readonly detail = h('p', { class: 'coach-detail', hidden: true });
  private readonly why = h('button', { type: 'button', id: 'coach-why', class: 'coach-button', 'aria-expanded': 'false' }, 'Why?');
  private readonly ok = h('button', { type: 'button', id: 'coach-ok', class: 'coach-button', hidden: true }, 'Got it');
  private readonly end = h('button', { type: 'button', id: 'coach-end', class: 'coach-button', hidden: true }, 'End');
  private readonly spot = h('div', { id: 'coach-spot', hidden: true });
  private readonly lit = h('div', { id: 'coach-lit', hidden: true });
  private readonly bracket = h('div', { id: 'coach-bracket', hidden: true }, h('i', { class: 'tl' }), h('i', { class: 'tr' }), h('i', { class: 'bl' }), h('i', { class: 'br' }));
  private readonly edge = h('div', { id: 'coach-edge', hidden: true });
  private readonly stick = h('div', { id: 'coach-stick', hidden: true }, h('div', { class: 'ring' }), h('div', { class: 'knob' }), h('div', { class: 'finger' }));
  private shown: CoachCard | null = null;
  private shownKey = '';
  private element: Element | null = null;
  private elementKey = '';
  private placement: Placement = 'left';
  private closedHeight = 0;
  private detailOpen = false;
  /** A step or lesson just done: its card stays a moment with a check (the success beat). */
  private success: { card: CoachCard; until: number } | null = null;
  /** After a lesson is put away with "Got it", the next one waits a little. */
  private quietUntil = 0;

  constructor(parent: HTMLElement, before: Element | null, deps: CoachDeps) {
    this.deps = deps;
    const avatar = deps.portrait ?? h('div', { class: 'coach-avatar glyph', 'aria-hidden': 'true' }, h('span', { class: 'lens' }));
    const check = h('div', { class: 'coach-check', 'aria-hidden': 'true' }, '✓');
    this.card.append(h('div', { class: 'coach-face' }, avatar, check), h('div', { class: 'coach-main' }, h('div', { class: 'coach-head' }, this.speaker, h('span', { class: 'coach-actions' }, this.why, this.ok, this.end)), this.line, this.detail));
    this.layer.append(this.lit, this.spot, this.bracket, this.edge, this.stick, this.card);
    parent.insertBefore(this.layer, before);
    this.why.addEventListener('click', () => {
      this.detailOpen = !this.detailOpen;
      this.renderDetail();
    });
    this.ok.addEventListener('click', () => {
      if (this.shown?.kind !== 'lesson') return;
      // Put away by hand: the next lesson waits a little (PIP is not constant commentary).
      this.quietUntil = performance.now() + 5000;
      deps.onDismiss(this.shown.id);
    });
    this.end.addEventListener('click', () => deps.onEndReplay());
    // Tapping the very thing a lesson points at counts as having seen it (only where nothing else would say so).
    document.addEventListener(
      'click',
      (e) => {
        const card = this.shown;
        if (!card || card.kind !== 'lesson' || card.point.kind !== 'element' || !card.point.ack || !this.element) return;
        // The thing itself, not the tab that reveals it (the Codex rail button on the way to Factions), and matched by
        // its selector rather than the node last found, which a page redraw may already have replaced (M6-FIX-01).
        const point = card.point;
        if (e.target instanceof Element && point.selectors.some((s) => e.target instanceof Element && e.target.closest(s) !== null)) deps.onDismiss(card.id);
      },
      { capture: true },
    );
  }

  /** PIP is coaching a tutorial step or a replay (or its success beat) now: his card is talking, so his combat barks wait. */
  get coaching(): boolean {
    return this.shown !== null && (this.shown.kind !== 'lesson' || this.success !== null);
  }

  /** Game events: a check and a chirp (the chirp comes from audio routing) when a coached step or lesson is done. */
  onEvents(events: readonly GameEvent[], now: number): void {
    for (const e of events) {
      const card = this.shown;
      if (!card) continue;
      const doneStep = e.type === 'TutorialAdvanced' && card.kind === 'step';
      const doneReplay = e.type === 'TutorialReplayed' && card.kind === 'replay' && (e.step !== null || e.finished);
      const doneLesson = e.type === 'LessonLearned' && card.kind === 'lesson' && e.lesson === card.id;
      if (doneStep || doneReplay || (doneLesson && !e.dismissed)) this.success = { card, until: now + SUCCESS_MS };
    }
  }

  /**
   * Once per frame. `cards` are candidates in order; the first whose highlight is on screen is shown.
   * `side`: a panel is open, so the card sits in a column beside it instead of over the world.
   */
  update(cards: readonly CoachCard[], side: boolean, now: number): void {
    if (this.success && now >= this.success.until) this.success = null;
    let card: CoachCard | null = null;
    let element: Element | null = null;
    if (this.success) card = this.success.card;
    else {
      for (const c of cards) {
        if (c.kind === 'lesson' && now < this.quietUntil) continue;
        const found = c.point.kind === 'element' ? this.find(c.point.selectors) : null;
        if (c.point.kind === 'element' && !found) continue;
        card = c;
        element = found;
        break;
      }
    }
    document.body.classList.toggle('coaching', card !== null && card.kind !== 'lesson');
    document.body.classList.toggle('coach-side', card !== null && side);
    document.body.dataset['coach'] = card?.id ?? '';
    if (!card) {
      this.hideAll();
      this.shown = null;
      this.shownKey = '';
      return;
    }
    this.renderCard(card);
    const point = this.success ? ({ kind: 'none' } as const) : card.point;
    this.element = element;
    document.body.dataset['coachTarget'] = this.describe(point, element);
    const target = this.highlight(point, element);
    this.place(side, target);
  }

  private find(selectors: readonly string[]): Element | null {
    const shown = (s: string): Element | null => {
      const node = document.querySelector(s);
      return node && rectOf(node) && !node.closest('[hidden]') ? node : null;
    };
    for (const s of selectors) {
      const node = shown(s);
      if (node) return node;
    }
    // Behind a tab or a row of the menu system: point at what reveals it.
    for (const s of selectors) {
      const way = this.deps.reveal?.(s) ?? null;
      const node = way === null ? null : shown(way);
      if (node) return node;
    }
    return null;
  }

  private describe(point: CoachPoint, element: Element | null): string {
    if (point.kind === 'stick') return `stick:${point.side}`;
    if (point.kind === 'world') return `world:${point.id}`;
    if (point.kind === 'element' && element) return `element:${element.id ? `#${element.id}` : point.selectors.find((s) => element.matches(s)) ?? point.selectors[0]}`;
    return 'none';
  }

  private renderCard(card: CoachCard): void {
    const key = `${card.id}|${card.text}|${this.success ? 'done' : ''}`;
    if (key === this.shownKey) return;
    if (this.shown?.id !== card.id) this.detailOpen = false;
    this.shownKey = key;
    this.shown = card;
    this.card.hidden = false;
    this.card.classList.toggle('done', this.success !== null);
    this.card.dataset['kind'] = card.kind;
    this.speaker.textContent = card.kind === 'replay' ? `${card.speaker} · REPLAY` : card.progress ? `${card.speaker} · ${card.progress.step} of ${card.progress.of}` : card.speaker;
    // Lines and references laid out (M6-TEXT-02); a blank line is only a gap here, the card never pages.
    this.line.replaceChildren(richText(card.text));
    // The line on one line, as read aloud and as tools compare it (lines run together in textContent).
    this.line.dataset['text'] = plainText(card.text);
    this.why.hidden = card.detail === null;
    this.ok.hidden = !card.dismissable;
    this.end.hidden = card.kind !== 'replay';
    this.card.setAttribute('aria-label', `${card.speaker}: ${plainText(card.text)}`);
    this.renderDetail();
  }

  private renderDetail(): void {
    const text = this.shown?.detail ?? null;
    this.detail.hidden = !this.detailOpen || text === null;
    this.detail.replaceChildren(text === null ? '' : richText(text));
    this.why.setAttribute('aria-expanded', String(this.detailOpen));
    this.why.textContent = this.detailOpen ? 'Less' : 'Why?';
  }

  private hideAll(): void {
    this.card.hidden = true;
    this.spot.hidden = true;
    this.lit.hidden = true;
    this.bracket.hidden = true;
    this.edge.hidden = true;
    this.stick.hidden = true;
    this.element = null;
    this.elementKey = '';
    document.body.dataset['coachTarget'] = '';
  }

  private box(node: HTMLElement, r: Rect, pad: number): void {
    node.hidden = false;
    node.style.left = `${Math.round(r.left - pad)}px`;
    node.style.top = `${Math.round(r.top - pad)}px`;
    node.style.width = `${Math.round(r.right - r.left + pad * 2)}px`;
    node.style.height = `${Math.round(r.bottom - r.top + pad * 2)}px`;
  }

  /** Draw the highlight; returns the screen rectangle the card must keep clear of. */
  private highlight(point: CoachPoint, element: Element | null): Rect | null {
    this.spot.hidden = point.kind !== 'element';
    this.lit.hidden = true;
    this.bracket.hidden = point.kind !== 'world';
    this.edge.hidden = true;
    this.stick.hidden = point.kind !== 'stick';
    if (point.kind === 'element' && element) {
      // Bring it into view once when it first becomes the target (never fight the player's own scrolling).
      const key = `${this.shown?.id}|${point.selectors.join(',')}`;
      if (key !== this.elementKey) {
        this.elementKey = key;
        element.scrollIntoView({ block: 'center', inline: 'nearest' });
      }
      // Inside a scrolling panel, the frame stops at the panel's edge like the rows do.
      const clip = rectOf(element.closest('.ld-list, .ld-detail, .scroll, .body'));
      const within = (x: Rect): Rect => (clip ? { left: Math.max(x.left, clip.left), top: Math.max(x.top, clip.top), right: Math.min(x.right, clip.right), bottom: Math.min(x.bottom, clip.bottom) } : x);
      const r = within(rectOf(element)!);
      this.box(this.spot, r, clip ? 2 : 4);
      // A lit slot: the old sheet's slot box, or (M5-UI-02) the socket on the Workshop's ship the module snaps onto.
      const socket = element.getAttribute('data-slot');
      const slot = point.lit ? (element.closest('.slot') ?? (socket ? document.querySelector(`[data-socket="${socket}"]`) : null)) : null;
      const sr = rectOf(slot);
      if (sr) this.box(this.lit, slot?.classList.contains('slot') ? within(sr) : sr, 0);
      return { left: r.left - 6, top: r.top - 6, right: r.right + 6, bottom: r.bottom + 6 };
    }
    this.elementKey = '';
    if (point.kind === 'world') {
      const p = this.deps.worldToScreen(point.x, point.y);
      const half = Math.max(16, point.radius * p.scale + 8);
      const W = window.innerWidth;
      const H = window.innerHeight;
      const margin = 28;
      if (p.x < margin || p.y < margin || p.x > W - margin || p.y > H - margin) {
        // Off screen: an arrow on the edge, pointing the way.
        this.bracket.hidden = true;
        this.edge.hidden = false;
        const x = Math.min(W - margin, Math.max(margin, p.x));
        const y = Math.min(H - margin, Math.max(margin, p.y));
        const angle = Math.atan2(p.y - H / 2, p.x - W / 2);
        this.edge.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) rotate(${angle}rad)`;
        return { left: x - 20, top: y - 20, right: x + 20, bottom: y + 20 };
      }
      const r = { left: p.x - half, top: p.y - half, right: p.x + half, bottom: p.y + half };
      this.box(this.bracket, r, 0);
      return r;
    }
    if (point.kind === 'stick') {
      const active = this.deps.stickActive();
      this.stick.hidden = active;
      this.stick.classList.toggle('right', point.side === 'right');
      return rectOf(this.stick);
    }
    return null;
  }

  /**
   * Put the card where it covers neither its target, the stick, nor the action buttons: under the status
   * box if it can, else low in the middle (clear of both thumbs), else under the minimap. When nothing is
   * entirely clear, the spot covering the least of what matters most wins.
   */
  private place(side: boolean, target: Rect | null): void {
    const card = this.card;
    card.classList.toggle('side', side);
    card.classList.toggle('compact', this.shown?.kind === 'lesson' && !side);
    if (side) {
      card.style.left = '';
      card.style.top = '';
      card.classList.remove('faded');
      return;
    }
    const W = window.innerWidth;
    const H = window.innerHeight;
    const w = card.offsetWidth;
    // Opening "Why?" must not send the card elsewhere: it is placed by its closed height.
    if (this.detail.hidden) this.closedHeight = card.offsetHeight;
    const hgt = this.closedHeight || card.offsetHeight;
    const byId = (id: string): Rect | null => rectOf(document.getElementById(id));
    const status = byId('status');
    const objective = document.body.classList.contains('coaching') ? null : byId('objective');
    const minimap = byId('minimap');
    const course = byId('course');
    const mirrored = document.getElementById('stage')?.classList.contains('mirrored') === true;
    // The thumbs: the stick's side of the lower screen, and the action buttons with the target card above them.
    const thumb: Rect = mirrored ? { left: W - 200, top: H - 130, right: W, bottom: H } : { left: 0, top: H - 130, right: 200, bottom: H };
    const must = [target, byId('action-cluster'), byId('target-card'), rectOf(this.stick.hidden ? null : this.stick), byId('stick-base'), byId('toast'), byId('outages'), thumb].filter((r): r is Rect => r !== null);
    const soft = [byId('top-buttons'), minimap, course, status, objective].filter((r): r is Rect => r !== null);
    // Low in the middle: as far toward the middle as the right-hand (or, mirrored, left-hand) controls allow.
    const controls = [byId('action-cluster'), byId('target-card')].filter((r): r is Rect => r !== null);
    const centred = Math.round((W - w) / 2);
    const bottomX = mirrored ? Math.max(centred, ...controls.map((r) => r.right + 12)) : Math.min(centred, ...controls.map((r) => r.left - 12 - w));
    const spots: Record<Placement, { x: number; y: number }> = {
      // Under the vitals (M5-HUD-01: the objective chip is top centre now, not under them).
      left: { x: status?.left ?? 12, y: (status?.bottom ?? 92) + 8 },
      bottom: { x: bottomX, y: H - card.offsetHeight - 72 },
      right: { x: W - 12 - w, y: Math.max(minimap?.bottom ?? 0, course?.bottom ?? 0) + 8 },
    };
    const area = (a: Rect, b: Rect): number => Math.max(0, Math.min(a.right, b.right + 6) - Math.max(a.left, b.left - 6)) * Math.max(0, Math.min(a.bottom, b.bottom + 6) - Math.max(a.top, b.top - 6));
    const score = (p: Placement): number => {
      const s = spots[p];
      const r = { left: s.x, top: s.y, right: s.x + w, bottom: s.y + hgt };
      const outside = r.left < 0 || r.top < 0 || r.right > W || r.bottom > H ? 1e9 : 0;
      return outside + (target ? area(r, target) * 1000 : 0) + must.reduce((n, k) => n + area(r, k) * 10, 0) + soft.reduce((n, k) => n + area(r, k), 0);
    };
    // The preferred spot whenever it is clear; otherwise stay put while clear; otherwise the least bad.
    // A lesson (PIP's tip, M4-21/M5-HUD-01) stays small and out of the busy middle band, where the ship and what
    // it is about to tap are: under the vitals or under the minimap, never low in the middle.
    const order: Placement[] = this.shown?.kind === 'lesson' ? ['left', 'right'] : ['left', 'bottom', 'right'];
    if (!order.includes(this.placement)) this.placement = 'left';
    if (score('left') === 0) this.placement = 'left';
    else if (score(this.placement) !== 0) this.placement = order.reduce((best, p) => (score(p) < score(best) ? p : best), order[0]!);
    const s = spots[this.placement];
    card.style.left = `${Math.round(s.x)}px`;
    card.style.top = `${Math.round(s.y)}px`;
    card.dataset['place'] = this.placement;
    // A thumb that lands under the card wins: the card fades so the stick stays visible.
    const stick = byId('stick-base');
    const placed = { left: s.x, top: s.y, right: s.x + w, bottom: s.y + card.offsetHeight };
    card.classList.toggle('faded', stick !== null && area(placed, stick) > 0);
  }
}
