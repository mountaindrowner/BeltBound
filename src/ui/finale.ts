import { FINALE_MISSION, finaleClose, finaleFrame, finaleNext, finaleOpensOn, finaleReplayAvailable, finaleSkip, finaleTick, finaleView, hearMara, startFinale, type FinaleFrame, type FinalePlayer, type FinaleView, type FinaleVoice, type PlacedSprite } from '../application/finale.ts';
import type { Game } from '../application/game.ts';
import { bundledFinale } from '../content/finale.ts';
import type { Content } from '../domain/content-types.ts';
import type { GameEvent } from '../domain/state.ts';
import type { RegistryBackground } from '../render/asset-registry.ts';
import { h } from './dom.ts';
import { drawSpriteScaled, icon } from './icons.ts';
import type { Open, PanelHost } from './panels.ts';
import { portraitFull, type PortraitBook } from './portraits.ts';
import { btn, detailPane, listDetail, listRow, type TabItem } from './sheet.ts';
import './finale.css';

/**
 * The final scene (M8-FINALE-UI, docs/design/campaign-ch7-8-2026-12.md §4.3), the DOM half: a full-screen overlay over
 * the game when 8.3 completes, and again from Journal > Story. Three cards (the first rock under the Anchor sky, the
 * fleet, the numbers), Mara's retrospective on request, Skip always there, Back to the Reach to close. It draws the
 * view and steps the player from src/application/finale.ts and nothing else: no command, no state change. main.ts
 * pauses the game while it shows.
 *
 * Mobile first: one card at a time, sized from the screen, pixel art at whole device pixels per art pixel. Reduce
 * motion: stills (no drift, bob, slide or fade); the cards and lines still move on by their timings or a tap.
 */

export interface FinaleDeps {
  readonly game: Game;
  readonly content: Content;
  /** The sky layers by background id (the asset registry's). */
  readonly backgrounds: Readonly<Record<string, RegistryBackground>>;
  /** A sprite's size in art pixels, or null when the atlas has none. */
  readonly spriteSize: (id: string) => readonly [number, number] | null;
  readonly portraits: PortraitBook;
  readonly reducedMotion: () => boolean;
  /** Play a voice clip by id, or stop (null). */
  readonly speak: (clip: string | null) => void;
  readonly voiceState: (clip: string) => FinaleVoice;
  /** The scene opened (main.ts drops the touch in progress) or closed. */
  readonly onChange?: (open: boolean) => void;
}

const MARA = 'Mara Venn';

/** The overlay. One per game; `open` shows the scene for the state as it is now. */
export class FinaleOverlay {
  private readonly deps: FinaleDeps;
  private readonly root: HTMLElement;
  private readonly sky: HTMLElement;
  private readonly pips: HTMLElement;
  private readonly skipBtn: HTMLButtonElement;
  private readonly body: HTMLElement;
  private view: FinaleView | null = null;
  private player: FinalePlayer | null = null;
  private shownKey = '';
  private spoken: string | null = null;
  private raf = 0;
  private last = 0;
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.code !== 'Escape' || !this.isOpen) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const f = this.frame();
    if (f && f.skip) this.act(finaleSkip);
    else this.close();
  };

  constructor(deps: FinaleDeps, parent: HTMLElement = document.getElementById('stage') ?? document.body) {
    this.deps = deps;
    this.sky = h('div', { class: 'fn-sky', 'aria-hidden': 'true' });
    this.pips = h('div', { class: 'fn-pips', 'aria-hidden': 'true' });
    this.skipBtn = h('button', { type: 'button', id: 'finale-skip', class: 'fn-skip' }, 'Skip ›');
    this.skipBtn.addEventListener('click', () => this.act(finaleSkip));
    this.body = h('div', { class: 'fn-body' });
    this.root = h('div', { id: 'finale', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'finale-title' }, this.sky, h('div', { class: 'fn-top' }, this.pips, this.skipBtn), this.body);
    this.root.hidden = true;
    parent.append(this.root);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Play the scene for the game as it is now (read once; the scene changes nothing). */
  open(): void {
    const { content, game } = this.deps;
    this.view = finaleView(content, bundledFinale(content), game.state);
    this.player = startFinale(this.deps.reducedMotion());
    this.shownKey = '';
    this.root.hidden = false;
    this.root.classList.toggle('still', this.player.reduced);
    this.paintSky();
    window.addEventListener('keydown', this.onKey, true);
    this.render();
    this.last = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.loop);
    this.deps.onChange?.(true);
  }

  /** Back to the Reach: close onto the game, which runs on. */
  close(): void {
    if (this.root.hidden) return;
    if (this.player) this.player = finaleClose(this.player);
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKey, true);
    if (this.spoken !== null) this.deps.speak(null);
    this.spoken = null;
    this.root.hidden = true;
    this.body.replaceChildren();
    this.deps.onChange?.(false);
  }

  /** QA: the scene as shown (card, line, whether stills), or null when closed. */
  get shown(): { readonly card: string; readonly line: string | null; readonly still: boolean; readonly lines: number } | null {
    const f = this.frame();
    return f && this.view ? { card: f.card, line: f.line?.line.id ?? null, still: f.still, lines: this.view.retrospective.length } : null;
  }

  private frame(): FinaleFrame | null {
    return this.player && this.view && !this.player.closed ? finaleFrame(this.player, this.view) : null;
  }

  private readonly loop = (now: number): void => {
    if (!this.player || !this.view || this.player.closed) return;
    const dt = now - this.last;
    this.last = now;
    if (!document.hidden) {
      const f = finaleFrame(this.player, this.view);
      const voice: FinaleVoice = f.speak === null ? 'none' : this.deps.voiceState(f.speak);
      this.player = finaleTick(this.player, dt, this.view.retrospective, voice);
      this.render();
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  private act(step: (p: FinalePlayer, lines: number) => FinalePlayer): void {
    if (!this.player || !this.view) return;
    this.player = step(this.player, this.view.retrospective.length);
    if (this.player.closed) this.close();
    else this.render();
  }

  /** Redraw when what shows changes; keep the clip in step with it. */
  private render(): void {
    const f = this.frame();
    const view = this.view;
    if (!f || !view) return;
    if (f.speak !== this.spoken) {
      this.spoken = f.speak;
      this.deps.speak(f.speak);
    }
    const key = `${f.card}|${f.line?.index ?? '-'}|${f.hearMara}|${f.skip}`;
    if (key === this.shownKey) return;
    const cardChanged = this.shownKey.split('|')[0] !== f.card || (this.shownKey.split('|')[1] === '-') !== (f.line === null);
    this.shownKey = key;
    this.skipBtn.hidden = !f.skip;
    this.skipBtn.setAttribute('aria-label', f.line ? 'Skip Mara' : 'Skip to the end');
    this.pips.replaceChildren(...['rock', 'fleet', 'numbers'].map((c) => h('i', { class: c === f.card ? 'on' : '' })));
    this.root.dataset['card'] = f.line ? 'mara' : f.card;
    const card = f.line ? this.maraCard(f) : f.card === 'rock' ? this.rockCard(view) : f.card === 'fleet' ? this.fleetCard(view) : this.numbersCard(f, view);
    if (cardChanged) card.classList.add('fn-enter');
    this.body.replaceChildren(card);
    const focus = card.querySelector<HTMLElement>(f.focus === 'back' ? '#finale-back' : '#finale-next') ?? (f.skip ? this.skipBtn : null);
    focus?.focus({ preventScroll: true });
  }

  private nextButton(): HTMLButtonElement {
    const b = h('button', { type: 'button', id: 'finale-next', class: 'fn-next' }, 'Next ›');
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      this.act(finaleNext);
    });
    return b;
  }

  /** Whole device pixels per art pixel for something `artPx` tall in `cssPx` of room (at least 1). */
  private scaleFor(cssPx: number, artPx: number): number {
    const dpr = window.devicePixelRatio || 1;
    return Math.max(1, Math.floor((cssPx * dpr) / Math.max(1, artPx)));
  }

  /** The current sector-of-the-rock sky: tile layers drifting (still under Reduce motion), the landmark where the game puts it. */
  private paintSky(): void {
    const view = this.view;
    const bg = view?.rock ? this.deps.backgrounds[view.rock.background] : undefined;
    this.sky.replaceChildren();
    this.sky.style.background = bg?.backdropColour ?? '';
    if (!bg) return;
    const dpr = window.devicePixelRatio || 1;
    const k = this.rockScale();
    for (const layer of bg.layers) {
      const w = (layer.size[0] * k) / dpr;
      const ht = (layer.size[1] * k) / dpr;
      if (layer.kind === 'tile') {
        const speed = Math.max(1, layer.parallax * 120);
        const node = h('div', { class: 'fn-tile', style: `background-image:url("assets/${layer.file}");background-size:${w}px ${ht}px;--tile:${w}px;--steps:${Math.max(1, Math.round(w))};animation-duration:${Math.round(w / speed)}s` });
        this.sky.append(node);
      } else {
        const [ax, ay] = layer.screenAnchor ?? [0.5, 0.5];
        const [ox, oy] = layer.origin ?? [0.5, 0.5];
        const img = h('img', { class: 'fn-landmark', src: `assets/${layer.file}`, alt: '', draggable: 'false', style: `width:${w}px;height:${ht}px;left:calc(${ax * 100}% - ${Math.round(w * ox)}px);top:calc(${ay * 100}% - ${Math.round(ht * oy)}px)` });
        img.addEventListener('error', () => img.remove(), { once: true });
        this.sky.append(img);
      }
    }
  }

  /** The rock's extent in art pixels from its centre (half the square that holds every part). */
  private rockExtent(): number {
    let e = 16;
    for (const p of this.view?.rock?.parts ?? []) {
      const size = this.deps.spriteSize(p.sprite);
      if (!size) continue;
      e = Math.max(e, Math.abs(p.x) + size[0] / 2, Math.abs(p.y) + size[1] / 2);
    }
    return Math.ceil(e);
  }

  private rockScale(): number {
    return this.scaleFor(window.innerHeight * 0.56, this.rockExtent() * 2);
  }

  private rockCard(view: FinaleView): HTMLElement {
    const rock = view.rock;
    const card = h('section', { class: 'fn-card fn-rock' });
    card.addEventListener('click', () => this.act(finaleNext));
    if (rock) {
      const dpr = window.devicePixelRatio || 1;
      const k = this.rockScale();
      const e = this.rockExtent();
      const side = (2 * e * k) / dpr;
      const art = h('div', { class: 'fn-rock-art', style: `width:${side}px;height:${side}px`, 'aria-hidden': 'true' });
      for (const part of rock.parts) art.append(this.placed(part, e, k, dpr));
      card.append(h('h2', { id: 'finale-title', class: 'fn-place' }, rock.name), art);
      if (rock.pip) card.append(h('p', { class: 'fn-caption', role: 'status' }, h('b', {}, 'PIP'), h('span', {}, rock.pip.text)));
    } else card.append(h('h2', { id: 'finale-title', class: 'fn-place' }, view.title));
    card.append(this.nextButton());
    return card;
  }

  /** One sprite of the rock's picture, centred on its place, at whole device pixels. */
  private placed(part: PlacedSprite, e: number, k: number, dpr: number): HTMLElement {
    const size = this.deps.spriteSize(part.sprite);
    const canvas = h('canvas', { class: 'fn-sprite', 'data-sprite': part.sprite });
    if (!size) return canvas;
    const [w, ht] = size;
    drawSpriteScaled(canvas, part.sprite, (w * k) / dpr, (ht * k) / dpr, k, dpr, 'ours');
    canvas.style.left = `${(Math.round(e + part.x - w / 2) * k) / dpr}px`;
    canvas.style.top = `${(Math.round(e + part.y - ht / 2) * k) / dpr}px`;
    return canvas;
  }

  private fleetCard(view: FinaleView): HTMLElement {
    const card = h('section', { class: 'fn-card fn-fleet' });
    card.addEventListener('click', () => this.act(finaleNext));
    const dpr = window.devicePixelRatio || 1;
    const tallest = Math.max(16, ...view.fleet.map((s) => this.deps.spriteSize(s.sprite)?.[1] ?? 16));
    const k = this.scaleFor(Math.min(window.innerHeight * 0.4, 300), tallest);
    const row = h('ol', { class: 'fn-ships' });
    view.fleet.forEach((ship, i) => {
      const size = this.deps.spriteSize(ship.sprite);
      const canvas = h('canvas', { class: 'fn-ship-art', 'aria-hidden': 'true' });
      if (size) drawSpriteScaled(canvas, ship.sprite, (size[0] * k) / dpr, (size[1] * k) / dpr, k, dpr, 'ours');
      const item = h('li', { class: `fn-ship${ship.flown ? ' flown' : ''}${ship.capital ? ' capital' : ''}`, 'data-ship': ship.id, style: `--i:${i}` }, h('div', { class: 'fn-ship-pic', style: `height:${(tallest * k) / dpr}px` }, canvas), h('b', {}, ship.name), h('span', {}, ship.hull));
      row.append(item);
    });
    card.append(h('h2', { id: 'finale-title', class: 'fn-place' }, 'The fleet'), row, this.nextButton());
    return card;
  }

  private numbersCard(f: FinaleFrame, view: FinaleView): HTMLElement {
    const back = h('button', { type: 'button', id: 'finale-back', class: 'primary fn-back' }, icon('undock', 16), h('span', {}, 'Back to the Reach'));
    back.addEventListener('click', () => this.close());
    const hear = f.hearMara ? h('button', { type: 'button', id: 'finale-hear', class: 'fn-hear' }, icon('talk', 16), h('span', {}, 'Hear Mara')) : null;
    hear?.addEventListener('click', () => this.act(hearMara));
    return h(
      'section',
      { class: 'fn-card fn-numbers' },
      h('h2', { id: 'finale-title', class: 'fn-place' }, view.title),
      h('dl', { class: 'fn-stats' }, ...view.rows.flatMap((r) => [h('dt', { 'data-stat': r.key }, r.label), h('dd', { 'data-stat': r.key }, r.value)])),
      view.ending ? h('p', { class: 'fn-ending', id: 'finale-ending' }, view.ending) : null,
      h('div', { class: 'fn-actions' }, hear, back),
    );
  }

  private maraCard(f: FinaleFrame): HTMLElement {
    const line = f.line!;
    return h(
      'section',
      { class: 'fn-card fn-mara', 'data-line': line.line.id },
      h('div', { class: 'fn-face' }, portraitFull(this.deps.portraits, MARA, 'neutral')),
      h('div', { class: 'fn-words' }, h('h2', { id: 'finale-title', class: 'fn-speaker' }, MARA.toUpperCase()), h('p', { class: 'fn-line', role: 'status' }, line.line.text), h('div', { class: 'fn-count' }, h('span', {}, `${line.index + 1} of ${line.of}`), this.nextButton())),
    );
  }
}

// ---------- Hooks: the event handler (main.ts) and Journal > Story (hub.ts) ----------

let replay: (() => void) | null = null;

/**
 * Make the overlay and its two ways in: `onEvents` opens it when 8.3 completes (main.ts's event handler), and Journal
 * > Story's Watch again replays it.
 */
export function installFinale(deps: FinaleDeps): { readonly overlay: FinaleOverlay; readonly onEvents: (events: readonly GameEvent[]) => void } {
  const overlay = new FinaleOverlay(deps);
  replay = () => overlay.open();
  return {
    overlay,
    onEvents: (events) => {
      if (finaleOpensOn(events)) overlay.open();
    },
  };
}

/** Journal's Story tab, once 8.3 is complete (null before). */
export function finaleStoryTab(host: PanelHost, o: Extract<Open, { kind: 'menu' }>): TabItem | null {
  if (!finaleReplayAvailable(host.game.state)) return null;
  return { id: 'journal-tab-story', icon: 'codex', label: 'Story', selected: o.sub === 'story', onClick: () => host.go({ kind: 'menu', tab: 'journal', sub: 'story' }) };
}

/** Another entry on Journal > Story (M8-ENDGAME U1: "The homecoming", src/ui/exhibition.ts). */
export interface StoryEntry {
  readonly key: string;
  readonly label: string;
  readonly sub: string;
  readonly attrs: Record<string, string>;
  readonly detail: () => HTMLElement;
}

/** Journal > Story: the final scene, to watch again, and any later entries (`more`, in order after it). */
export function finaleStoryPage(host: PanelHost, more: readonly StoryEntry[] = []): HTMLElement {
  const { game } = host;
  const available = finaleReplayAvailable(game.state);
  const title = game.content.missions.get(FINALE_MISSION)?.title ?? 'The Future of the Reach';
  const key = 'story:finale';
  const focus = host.pick([...(available ? [key] : []), ...more.map((m) => m.key)]);
  const list = [
    ...(available ? [listRow({ key, icon: 'codex', label: title, sub: game.content.missions.get(FINALE_MISSION)?.code ?? '8.3', attrs: { 'data-story': 'finale' } }, focus === key, (k) => host.select(k))] : []),
    ...more.map((m) => listRow({ key: m.key, icon: 'codex', label: m.label, sub: m.sub, attrs: m.attrs }, focus === m.key, (k) => host.select(k))),
  ];
  const extra = more.find((m) => m.key === focus);
  const detail = extra
    ? extra.detail()
    : available
      ? detailPane({ icon: 'codex', title, kind: 'Story', actions: [btn('Watch again', 'objective', () => replay?.(), { id: 'btn-finale-replay' }, true)] })
      : h('p', { class: 'note' }, 'Nothing here yet.');
  return listDetail(list, detail, host.showDetail, () => host.toList());
}
