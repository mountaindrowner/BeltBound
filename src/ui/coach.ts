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
  /** The player's ship on screen (CSS px), so a card in flight never covers it (M6-UI-MOBILE-01). */
  readonly ship?: () => { x: number; y: number; scale: number } | null;
}

type Rect = { left: number; top: number; right: number; bottom: number };
type Placement = 'left' | 'right' | 'bottom';

const SUCCESS_MS = 800;
/** How often the free space on an open sheet is measured again while a card sits on it (ms). */
const SHEET_SCAN_MS = 250;
/** The grid the free-space search steps on (CSS px). */
const CELL = 6;
/** What a card on a sheet keeps clear of everything it must not cover, and of its target (CSS px). */
const CLEAR = 4;
const TARGET_CLEAR = 10;
/** The narrowest header strip the card is tried in (CSS px at the phone type scale). */
const STRIP_MIN = 240;
const rectOf = (node: Element | null): Rect | null => {
  if (!node) return null;
  const r = node.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null;
};

/**
 * `r` cut to the screen of the sheet `node` is on (the frame's padding box, inside its bezel); unchanged off a sheet.
 * Presentation only (M6-UI-MOBILE-02).
 */
function toSheet(node: Element, r: Rect): Rect {
  const frame = node.closest<HTMLElement>('#panel .frame');
  if (!frame) return r;
  const f = frame.getBoundingClientRect();
  const left = f.left + frame.clientLeft;
  const top = f.top + frame.clientTop;
  return { left: Math.max(r.left, left), top: Math.max(r.top, top), right: Math.min(r.right, left + frame.clientWidth), bottom: Math.min(r.bottom, top + frame.clientHeight) };
}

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
  /** On a sheet with no free space for the card: PIP's face as a small chip that opens the card on a tap (M6-UI-MOBILE-01). */
  private readonly chip = h('button', { type: 'button', id: 'coach-chip', class: 'coach-chip', hidden: true, 'aria-expanded': 'false' });
  private chipOpen = false;
  /** Where the card (or chip) sits on the current sheet, and what it was placed for. */
  private sheetSpot: { key: string; mode: 'card' | 'chip'; dock: 'strip' | 'space'; x: number; y: number; w: number; fold?: boolean } | null = null;
  private sheetScan = 0;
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
    const chipFace = (deps.portrait?.cloneNode(true) as HTMLElement | undefined) ?? h('div', { class: 'coach-avatar glyph', 'aria-hidden': 'true' }, h('span', { class: 'lens' }));
    this.chip.append(h('span', { class: 'coach-chip-face' }, chipFace), h('span', { class: 'coach-chip-dot', 'aria-hidden': 'true' }));
    this.layer.append(this.lit, this.spot, this.bracket, this.edge, this.stick, this.card, this.chip);
    parent.insertBefore(this.layer, before);
    this.chip.addEventListener('click', () => {
      this.chipOpen = !this.chipOpen;
      if (!this.chipOpen) this.detailOpen = false;
      this.renderDetail();
    });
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
    const seen = (at: Element | null): void => {
      const card = this.shown;
      if (at === null || !card || card.kind !== 'lesson' || card.point.kind !== 'element' || !card.point.ack || !this.element) return;
      // The thing itself, not the tab that reveals it (the Codex rail button on the way to Factions), and matched by
      // its selector rather than the node last found, which a page redraw may already have replaced (M6-FIX-01).
      if (card.point.selectors.some((s) => at.closest(s) !== null)) deps.onDismiss(card.id);
    };
    document.addEventListener('click', (e) => seen(e.target instanceof Element ? e.target : null), { capture: true });
    // The flight's action buttons act as the finger lifts, before any click (and MANAGE opens a sheet over itself, so
    // no click ever comes): the finger lifting on one is its tap.
    document.addEventListener(
      'pointerup',
      (e) => {
        const at = document.elementFromPoint(e.clientX, e.clientY);
        if (at?.closest('#action-cluster')) seen(at);
      },
      { capture: true },
    );
  }

  /** PIP is coaching a tutorial step or a replay (or its success beat) now: his card is talking, so his combat barks wait. */
  get coaching(): boolean {
    return this.shown !== null && (this.shown.kind !== 'lesson' || this.success !== null);
  }

  /** The card on screen (or folded to the chip) and whether its "Why?" is open, or null: for PIP's voice (M6-VOICE-PIP-01). */
  get spoken(): { readonly card: CoachCard; readonly detail: boolean } | null {
    return this.shown ? { card: this.shown, detail: this.detailOpen } : null;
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
   * `side`: a panel is open, so the card sits in the sheet's free space (or folds to a chip) instead of over the world.
   */
  update(cards: readonly CoachCard[], side: boolean, now: number): void {
    if (this.success && now >= this.success.until) this.success = null;
    let card: CoachCard | null = null;
    let element: Element | null = null;
    if (this.success) card = this.success.card;
    // PIP is already talking on the sheet (the Hangar, right after you buy a ship): one PIP at a time.
    else if (document.querySelector('#panel .hg-pip') === null) {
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
    document.body.classList.toggle('coach-sheet', card !== null && side);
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
    if (this.shown?.id !== card.id) {
      this.detailOpen = false;
      this.chipOpen = false;
    }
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
    this.chip.setAttribute('aria-label', `${card.speaker}: ${plainText(card.text)}`);
    this.chip.title = plainText(card.text);
    this.renderDetail();
  }

  private renderDetail(): void {
    const text = this.shown?.detail ?? null;
    this.detail.hidden = !this.detailOpen || text === null;
    this.detail.replaceChildren(text === null ? '' : richText(text));
    this.why.setAttribute('aria-expanded', String(this.detailOpen));
    this.why.textContent = this.detailOpen ? 'Less' : 'Why?';
    // The card grew or shrank: find it room again.
    this.sheetScan = 0;
  }

  private hideAll(): void {
    this.card.hidden = true;
    this.chip.hidden = true;
    this.chipOpen = false;
    this.sheetSpot = null;
    unfoldHeads();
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
        // Only when it is not wholly in view already (M6-UI-MOBILE-02: a taller Workshop detail with the stats under
        // it was scrolled to centre its button, hiding the module's name above).
        const box = rectOf(element);
        const view = rectOf(element.closest(`${SCROLLERS}, .body`));
        const whole = box !== null && box.top >= Math.max(0, view?.top ?? 0) && box.bottom <= Math.min(window.innerHeight, view?.bottom ?? Infinity) && box.left >= 0 && box.right <= window.innerWidth;
        if (!whole) element.scrollIntoView({ block: 'center', inline: 'nearest' });
      }
      // Inside a scrolling panel, the frame stops at the panel's edge like the rows do.
      const clip = rectOf(element.closest(`${SCROLLERS}, .body`));
      const within = (x: Rect): Rect => (clip ? { left: Math.max(x.left, clip.left), top: Math.max(x.top, clip.top), right: Math.min(x.right, clip.right), bottom: Math.min(x.bottom, clip.bottom) } : x);
      const r = within(rectOf(element)!);
      // On a sheet the frame stops at the sheet's screen, never reaching onto its bezel (M6-UI-MOBILE-02: the colony
      // Overview tab's frame reached past the sheet's edge).
      const pad = clip ? 2 : 4;
      const padded = { left: r.left - pad, top: r.top - pad, right: r.right + pad, bottom: r.bottom + pad };
      const onSheet = toSheet(element, padded);
      this.box(this.spot, onSheet, 0);
      // Cut at the sheet's edge: its pulse rings inward there, so it does not reach onto the bezel either.
      this.spot.classList.toggle('at-edge', onSheet.left !== padded.left || onSheet.top !== padded.top || onSheet.right !== padded.right || onSheet.bottom !== padded.bottom);
      // A lit slot: the old sheet's slot box, or (M5-UI-02) the socket on the Workshop's ship the module snaps onto.
      const socket = element.getAttribute('data-slot');
      const slot = point.lit ? (element.closest('.slot') ?? (socket ? document.querySelector(`[data-socket="${socket}"]`) : null)) : null;
      const sr = rectOf(slot);
      if (sr && slot) this.box(this.lit, toSheet(slot, slot.classList.contains('slot') ? within(sr) : sr), 0);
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
   * Put the card where it covers neither its target, the line from the ship to it, the ship, the stick, nor the
   * action buttons: on the side of the screen away from the target (M6-UI-MOBILE-01), under the status box if it
   * can, else low in the middle (clear of both thumbs), else under the minimap. When nothing is entirely clear, the
   * spot covering the least of what matters most wins. Over an open sheet the card goes to its free space instead.
   */
  private place(side: boolean, target: Rect | null): void {
    const card = this.card;
    card.classList.toggle('docked', side);
    if (!side) {
      card.classList.remove('strip');
      delete card.dataset['dock'];
    }
    card.classList.toggle('compact', this.shown?.kind === 'lesson' && !side);
    if (side) {
      card.classList.remove('faded');
      this.placeOnSheet(target);
      return;
    }
    this.chip.hidden = true;
    this.sheetSpot = null;
    unfoldHeads();
    card.hidden = false;
    card.style.width = '';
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
    // The player's ship (M6-UI-MOBILE-01): the card never sits on it.
    const at = this.deps.ship?.() ?? null;
    const half = at ? Math.max(30, 26 * at.scale) : 0;
    const ship: Rect | null = at ? { left: at.x - half, top: at.y - half, right: at.x + half, bottom: at.y + half } : null;
    const must = [target, ship, byId('action-cluster'), byId('target-card'), rectOf(this.stick.hidden ? null : this.stick), byId('stick-base'), byId('toast'), byId('outages'), thumb].filter((r): r is Rect => r !== null);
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
    // The way to the target: the line from the ship to it (or to its edge arrow), and which side of the screen it is on.
    const tx = target ? (target.left + target.right) / 2 : 0;
    const ty = target ? (target.top + target.bottom) / 2 : 0;
    const lineHits = (r: Rect): number => {
      if (!target || !at) return 0;
      let n = 0;
      for (let i = 0; i <= 24; i++) {
        const x = at.x + ((tx - at.x) * i) / 24;
        const y = at.y + ((ty - at.y) * i) / 24;
        if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6) n++;
      }
      return n;
    };
    const cx = at?.x ?? W / 2;
    const cy = at?.y ?? H / 2;
    const offCentre = target !== null && Math.hypot(tx - cx, ty - cy) > W * 0.12;
    const towardTarget = (r: Rect): boolean => offCentre && ((r.left + r.right) / 2 - cx) * (tx - cx) + ((r.top + r.bottom) / 2 - cy) * (ty - cy) > 0;
    const score = (p: Placement): number => {
      const s = spots[p];
      const r = { left: s.x, top: s.y, right: s.x + w, bottom: s.y + hgt };
      const outside = r.left < 0 || r.top < 0 || r.right > W || r.bottom > H ? 1e9 : 0;
      const pad = { left: r.left - 8, top: r.top - 8, right: r.right + 8, bottom: r.bottom + 8 };
      return outside + (target ? area(pad, target) * 1000 : 0) + lineHits(r) * 1e5 + (towardTarget(r) ? 5e5 : 0) + must.reduce((n, k) => n + area(r, k) * 10, 0) + soft.reduce((n, k) => n + area(r, k), 0);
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

  /**
   * A card over an open sheet (M6-UI-MOBILE-01): the sheet keeps its full width and the card goes where the sheet has
   * nothing (no words, buttons, prices, pictures or tab bar, and well clear of the target), as close to the target as
   * that allows. Where no such space exists the card folds to PIP's chip, itself in free space; a tap opens the card
   * over the sheet (the player's choice) and another tap folds it again. Measured again a few times a second, so a
   * scrolled list or a redrawn page moves it only when it must.
   */
  private placeOnSheet(target: Rect | null): void {
    const card = this.card;
    const panel = document.getElementById('panel');
    // The screen inside the monitor's bezel (the frame's border is the bezel, its padding box the screen).
    const screen = panel?.querySelector<HTMLElement>('.frame') ?? panel;
    const outer = rectOf(screen ?? null);
    const area = outer && screen ? { left: outer.left + screen.clientLeft, top: outer.top + screen.clientTop, right: outer.left + screen.clientLeft + screen.clientWidth, bottom: outer.top + screen.clientTop + screen.clientHeight } : null;
    const now = performance.now();
    const key = `${this.shownKey}|${this.detailOpen}|${this.chipOpen}|${target ? `${Math.round(target.left)},${Math.round(target.top)}` : '-'}|${window.innerWidth}x${window.innerHeight}`;
    // A redrawn sheet brings its header's small print back: measure again at once rather than sit on it.
    const refolded = this.sheetSpot?.fold !== true || (panel?.querySelector('.frame > .fr-head.pip-strip') ?? null) !== null;
    if (this.sheetSpot && this.sheetSpot.key === key && refolded && now - this.sheetScan < SHEET_SCAN_MS) return;
    this.sheetScan = now;
    // Measured with the header's small print showing; the strip folds it again only if it needs the room.
    unfoldHeads();
    if (!panel || !area) {
      card.hidden = false;
      return;
    }
    const blocks = sheetBlocks(panel, target);
    const W = window.innerWidth;
    const k = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-k')) || 1;
    const goal = target ? { x: (target.left + target.right) / 2, y: (target.top + target.bottom) / 2 } : { x: area.right, y: area.top };
    card.hidden = false;
    // The strip across the header first (M6-UI-MOBILE-02, owner: "That access strip on the top is much better").
    if (!this.chipOpen && this.placeOnStrip(panel, area, blocks, target, goal.x, k, key)) return;
    const grid = freeGrid(area, blocks);
    // Still clear where it is (same card, same target)? Then it stays.
    const keep = this.sheetSpot;
    if (keep && keep.key === key && keep.dock === 'space') {
      // The strip's try left its own width on the card: back to the width it was placed at.
      if (keep.mode === 'card') card.style.width = `${keep.w}px`;
      const h = keep.mode === 'card' ? card.offsetHeight : this.chip.offsetHeight;
      if (grid.cost(keep.x, keep.y, keep.w, h) === 0) {
        // The card was shown above to measure the strip: folded to the chip (and not opened), it hides again.
        if (keep.mode === 'chip') card.hidden = !(this.chipOpen || this.detailOpen);
        return;
      }
    }
    // Else the sheet's free space: the card at a few widths, widest first (slim, then narrower and taller); the first
    // width with any clear spot wins, at the spot nearest the target.
    const widths = [Math.min(520 * k, W * 0.62), Math.min(320 * k, W * 0.42), Math.min(260 * k, W * 0.34), Math.min(210 * k, W * 0.28)].map(Math.round);
    if (!this.chipOpen) {
      for (const w of widths) {
        card.style.width = `${w}px`;
        const best = grid.best(w, card.offsetHeight, goal, false);
        if (best) {
          this.sheetSpot = { key, mode: 'card', dock: 'space', x: best.x, y: best.y, w };
          this.showOnSheet('card', best.x, best.y);
          return;
        }
      }
    }
    // No room: the chip, in free space near the top right; open, the card goes below it where it covers least. A card
    // whose "Why?" was just opened stays open there rather than folding away under the player's finger.
    const open = this.chipOpen || this.detailOpen;
    this.chip.hidden = false;
    const cw = this.chip.offsetWidth;
    const ch = this.chip.offsetHeight;
    const spot = grid.best(cw, ch, { x: area.right, y: area.top }, false) ?? { x: area.right - cw - 6, y: area.top + 6 };
    this.chip.style.left = `${Math.round(spot.x)}px`;
    this.chip.style.top = `${Math.round(spot.y)}px`;
    this.chip.classList.toggle('open', open);
    this.chip.setAttribute('aria-expanded', String(open));
    this.sheetSpot = { key, mode: 'chip', dock: 'space', x: spot.x, y: spot.y, w: cw };
    if (open) {
      const w = widths[1]!;
      card.style.width = `${w}px`;
      const chipRect = { left: spot.x, top: spot.y, right: spot.x + cw, bottom: spot.y + ch };
      const near = grid.best(w, card.offsetHeight, { x: spot.x + cw / 2, y: spot.y + ch + 40 }, true, chipRect) ?? grid.best(w, card.offsetHeight, { x: spot.x, y: spot.y }, true) ?? spot;
      this.showOnSheet('chip-open', near.x, near.y);
      return;
    }
    this.showOnSheet('chip', spot.x, spot.y);
  }

  /**
   * The slim strip across the sheet's header (M6-UI-MOBILE-02): the gap between the title (and its tabs) and the chips
   * on the right, the header's own height. The card goes there at the gap's width (as wide as 760 px at the type's
   * scale), as near its target's x as the gap allows, first in its usual docked look (a head row, then the line), then
   * with the speaker and buttons in a column at its right so the line has the width for one or two lines. It fits when
   * it is no taller than the header's inside and covers nothing on the blocked list (the title, the chips, the target
   * and its margin); otherwise false and the free-space search runs.
   */
  private placeOnStrip(panel: HTMLElement, area: Rect, blocks: readonly Rect[], target: Rect | null, goalX: number, k: number, key: string): boolean {
    const card = this.card;
    card.classList.remove('strip');
    const head = panel.querySelector<HTMLElement>('.frame > .fr-head');
    const space = head?.querySelector<HTMLElement>(':scope > .fr-space') ?? null;
    if (!head || !space) return false;
    if (this.fitStrip(head, space, area, blocks, goalX, k, key, false)) return true;
    // M6-UI-MOBILE-03 (owner: "yes"): a header too full for the card (the colony's "Dock Nine · Claim 1 of 1 · licence
    // 1/1" on a phone) folds its small print away while the card sits there; the title and the chips stay. It comes
    // back when the card leaves the strip or goes (unfoldHeads).
    const sub = head.querySelector(':scope > .fr-title > .fr-sub');
    if (!sub || rectOf(sub) === null) return false;
    head.classList.add('pip-strip');
    if (this.fitStrip(head, space, area, sheetBlocks(panel, target), goalX, k, key, true)) return true;
    head.classList.remove('pip-strip');
    return false;
  }

  /** The card in the header's gap as it is now (see placeOnStrip); `fold` records that the small print was folded for it. */
  private fitStrip(head: HTMLElement, space: HTMLElement, area: Rect, blocks: readonly Rect[], goalX: number, k: number, key: string, fold: boolean): boolean {
    const card = this.card;
    const hr = head.getBoundingClientRect();
    const sr = space.getBoundingClientRect();
    const top = Math.max(area.top, hr.top + head.clientTop);
    const bottom = Math.min(area.bottom, hr.top + head.clientTop + head.clientHeight);
    const left = Math.max(area.left, sr.left);
    const right = Math.min(area.right, sr.right);
    const w = Math.round(Math.min(right - left, 760 * k));
    if (w < Math.round(STRIP_MIN * k) || bottom - top < 24) return false;
    const x = Math.round(Math.max(left, Math.min(right - w, goalX - w / 2)));
    card.style.width = `${w}px`;
    for (const compact of [false, true]) {
      card.classList.toggle('strip', compact);
      const hgt = card.offsetHeight;
      if (hgt > bottom - top) continue;
      const y = Math.round(top + (bottom - top - hgt) / 2);
      const r = { left: x, top: y, right: x + w, bottom: y + hgt };
      if (blocks.some((b) => r.left < b.right + CLEAR && r.right > b.left - CLEAR && r.top < b.bottom + CLEAR && r.bottom > b.top - CLEAR)) continue;
      this.sheetSpot = { key, mode: 'card', dock: 'strip', x, y, w, fold };
      this.showOnSheet('card', x, y, true);
      return true;
    }
    card.classList.remove('strip');
    return false;
  }

  private showOnSheet(mode: 'card' | 'chip' | 'chip-open', x: number, y: number, strip = false): void {
    const card = this.card;
    card.dataset['dock'] = mode === 'card' && strip ? 'strip' : mode === 'card' ? 'space' : mode;
    card.dataset['place'] = mode === 'card' ? 'sheet' : mode;
    card.hidden = mode === 'chip';
    this.chip.hidden = mode === 'card';
    if (mode === 'chip') return;
    card.style.left = `${Math.round(x)}px`;
    card.style.top = `${Math.round(y)}px`;
  }
}

/** The header's small print back on every sheet (M6-UI-MOBILE-03): the card left the strip, or is gone. */
function unfoldHeads(): void {
  for (const head of Array.from(document.querySelectorAll('.fr-head.pip-strip'))) head.classList.remove('pip-strip');
}

/** The panels' scrolling parts: what is scrolled out of one is not on screen. */
const SCROLLERS = '.ld-list, .ld-detail, .scroll, .ws-chips, .hg-cars';

/** Things drawn as a box (a frame or a fill), covered whole rather than by their words. */
const BOXED = '.ship-fig, .stage-hold, .ws-stats .st, .hg-tile, .meter, .fr-bottom, .fr-chip, .stats6 > *, .li, .job-row, .advice-box, .card, .dt-pic, .seg, .repair, details';

/**
 * What a card on a sheet must not cover: every word (the text itself, measured tightly), button, picture, meter and
 * framed box (rows, stats, notes in a frame) in the panel, the bottom tab bar whole, and the target with a margin.
 * Rows scrolled out of their list do not count.
 */
function sheetBlocks(panel: HTMLElement, target: Rect | null): Rect[] {
  const blocks: Rect[] = [];
  if (target) blocks.push({ left: target.left - TARGET_CLEAR, top: target.top - TARGET_CLEAR, right: target.right + TARGET_CLEAR, bottom: target.bottom + TARGET_CLEAR });
  const range = document.createRange();
  const clipOf = new Map<Element, Rect | null>();
  for (const el of Array.from(panel.querySelectorAll('*'))) {
    if (el.closest('.dock-backdrop')) continue;
    const tag = el.tagName;
    const solid = tag === 'BUTTON' || tag === 'CANVAS' || tag === 'IMG' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'SUMMARY' || tag === 'svg' || el.matches(BOXED);
    let r: Rect | null = null;
    if (solid) r = rectOf(el);
    else if (Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '')) {
      range.selectNodeContents(el);
      const b = range.getBoundingClientRect();
      r = b.width > 0 && b.height > 0 ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom } : null;
    }
    if (!r) continue;
    const scroller = el.closest(`${SCROLLERS}, .fr-body`);
    if (scroller) {
      if (!clipOf.has(scroller)) clipOf.set(scroller, rectOf(scroller));
      const c = clipOf.get(scroller);
      if (c) r = { left: Math.max(r.left, c.left), top: Math.max(r.top, c.top), right: Math.min(r.right, c.right), bottom: Math.min(r.bottom, c.bottom) };
      if (r.right <= r.left || r.bottom <= r.top) continue;
    }
    blocks.push(r);
  }
  return blocks;
}

interface FreeGrid {
  /** How many blocked cells a box at (x, y) of w x h covers (0 = clear; Infinity = outside the area). */
  readonly cost: (x: number, y: number, w: number, h: number) => number;
  /** The clear box nearest `goal` (or, `leastBad`, the one covering least), or null when none is clear. */
  readonly best: (w: number, h: number, goal: { x: number; y: number }, leastBad: boolean, avoid?: Rect) => { x: number; y: number } | null;
}

/** Free space inside `area` on a CELL grid, with a summed-area table so any box is checked at once. */
function freeGrid(area: Rect, blocks: readonly Rect[]): FreeGrid {
  const x0 = area.left + 4;
  const y0 = area.top + 4;
  const cols = Math.max(0, Math.floor((area.right - 4 - x0) / CELL));
  const rows = Math.max(0, Math.floor((area.bottom - 4 - y0) / CELL));
  const stride = cols + 1;
  const sum = new Int32Array(stride * (rows + 1));
  const busy = new Uint8Array(cols * rows);
  for (const b of blocks) {
    const c0 = Math.max(0, Math.floor((b.left - CLEAR - x0) / CELL));
    const c1 = Math.min(cols - 1, Math.floor((b.right + CLEAR - x0) / CELL));
    const r0 = Math.max(0, Math.floor((b.top - CLEAR - y0) / CELL));
    const r1 = Math.min(rows - 1, Math.floor((b.bottom + CLEAR - y0) / CELL));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) busy[r * cols + c] = 1;
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) sum[(r + 1) * stride + c + 1] = busy[r * cols + c]! + sum[r * stride + c + 1]! + sum[(r + 1) * stride + c]! - sum[r * stride + c]!;
  const cells = (c: number, r: number, cw: number, rh: number): number => {
    if (c < 0 || r < 0 || c + cw > cols || r + rh > rows) return Infinity;
    return sum[(r + rh) * stride + c + cw]! - sum[r * stride + c + cw]! - sum[(r + rh) * stride + c]! + sum[r * stride + c]!;
  };
  // A box placed on a cell edge covers exactly the cells under it (blocks are already widened by CLEAR and to whole cells).
  const span = (n: number): number => Math.ceil(n / CELL);
  return {
    cost: (x, y, w, h) => cells(Math.round((x - x0) / CELL), Math.round((y - y0) / CELL), span(w), span(h)),
    best: (w, h, goal, leastBad, avoid) => {
      const cw = span(w);
      const rh = span(h);
      let found: { x: number; y: number; cost: number; d: number } | null = null;
      for (let r = 0; r + rh <= rows; r++) {
        for (let c = 0; c + cw <= cols; c++) {
          const cost = cells(c, r, cw, rh);
          if (cost > 0 && !leastBad) continue;
          const x = x0 + c * CELL;
          const y = y0 + r * CELL;
          if (avoid && x < avoid.right + CLEAR && x + w > avoid.left - CLEAR && y < avoid.bottom + CLEAR && y + h > avoid.top - CLEAR) continue;
          const d = Math.hypot(x + w / 2 - goal.x, y + h / 2 - goal.y);
          if (!found || cost < found.cost || (cost === found.cost && d < found.d)) found = { x, y, cost, d };
        }
      }
      return found ? { x: found.x, y: found.y } : null;
    },
  };
}
