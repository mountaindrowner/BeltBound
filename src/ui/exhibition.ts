import { exhibitionOpensOn, exhibitionView, homecomingReplayAvailable, HOMECOMING_MISSION, type ExhibitionView } from '../application/charter-views.ts';
import type { Game } from '../application/game.ts';
import type { Content } from '../domain/content-types.ts';
import type { GameEvent } from '../domain/state.ts';
import { h } from './dom.ts';
import type { StoryEntry } from './finale.ts';
import { liveryPass } from './electives.ts';
import { drawSpriteScaled, icon } from './icons.ts';
import type { PanelHost } from './panels.ts';
import { btn, detailPane } from './sheet.ts';
import './exhibition.css';

/**
 * The ship exhibition (M8-ENDGAME U1; docs/design/endgame-side-quests-2026-12.md §2.4), the DOM half: when Homecoming
 * completes, Dock Nine's board over the game, every owned ship in a row at one scale with its name, hull and the livery
 * it wears (the finale's fleet card, src/application/finale.ts `finaleFleet`, through `exhibitionView`). Back to the
 * party closes it. Watched again from Journal > Story ("The homecoming"). It reads the state and changes nothing: no
 * command; main.ts pauses the game under it as under the finale.
 *
 * Each ship is painted in the livery it wears (M8-ENDGAME Z1): A1's repaint over the drawn sprite (src/render/livery.ts,
 * through the Hangar's `liveryPass`), with the livery's name under it.
 */

export interface ExhibitionDeps {
  readonly game: Game;
  readonly content: Content;
  /** A sprite's size in art pixels, or null when the atlas has none. */
  readonly spriteSize: (id: string) => readonly [number, number] | null;
  readonly reducedMotion: () => boolean;
  /** The board opened (main.ts drops the touch in progress) or closed. */
  readonly onChange?: (open: boolean) => void;
}

export class ExhibitionOverlay {
  private readonly deps: ExhibitionDeps;
  private readonly root: HTMLElement;
  private view: ExhibitionView | null = null;
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.code !== 'Escape' || !this.isOpen) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.close();
  };
  private readonly onResize = (): void => {
    if (this.isOpen) this.render();
  };

  constructor(deps: ExhibitionDeps, parent: HTMLElement = document.getElementById('stage') ?? document.body) {
    this.deps = deps;
    this.root = h('div', { id: 'exhibition', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'exhibition-title' });
    this.root.hidden = true;
    parent.append(this.root);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** QA: the board as shown (ship ids and livery labels), or null when closed. */
  get shown(): { readonly ships: readonly { readonly id: string; readonly livery: string; readonly paint: string }[] } | null {
    return this.isOpen && this.view ? { ships: this.view.ships.map((s) => ({ id: s.id, livery: s.liveryLabel, paint: s.liveryId })) } : null;
  }

  /** Show the board for the game as it is now (read once). */
  open(): void {
    this.view = exhibitionView(this.deps.content, this.deps.game.state);
    this.root.hidden = false;
    this.root.classList.toggle('still', this.deps.reducedMotion());
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('resize', this.onResize);
    this.render();
    this.deps.onChange?.(true);
  }

  close(): void {
    if (this.root.hidden) return;
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('resize', this.onResize);
    this.root.hidden = true;
    this.root.replaceChildren();
    this.deps.onChange?.(false);
  }

  /** Whole device pixels per art pixel for something `artPx` tall in `cssPx` of room (at least 1). */
  private scaleFor(cssPx: number, artPx: number): number {
    const dpr = window.devicePixelRatio || 1;
    return Math.max(1, Math.floor((cssPx * dpr) / Math.max(1, artPx)));
  }

  private render(): void {
    const view = this.view;
    if (!view) return;
    const dpr = window.devicePixelRatio || 1;
    const tallest = Math.max(16, ...view.ships.map((s) => this.deps.spriteSize(s.sprite)?.[1] ?? 16));
    // One scale for every ship (their true sizes to each other), from the screen's height.
    const k = this.scaleFor(Math.min(window.innerHeight * 0.36, 280), tallest);
    const row = h('ol', { class: 'fn-ships ex-ships' });
    view.ships.forEach((ship, i) => {
      const size = this.deps.spriteSize(ship.sprite);
      const canvas = h('canvas', { class: 'fn-ship-art', 'aria-hidden': 'true', 'data-livery-picture': ship.liveryId });
      if (size) drawSpriteScaled(canvas, ship.sprite, (size[0] * k) / dpr, (size[1] * k) / dpr, k, dpr, 'ours', liveryPass(this.deps.content, ship.liveryId) ?? undefined);
      row.append(
        h(
          'li',
          { class: `fn-ship${ship.flown ? ' flown' : ''}${ship.capital ? ' capital' : ''}`, 'data-ship': ship.id, style: `--i:${i}` },
          h('div', { class: 'fn-ship-pic', style: `height:${(tallest * k) / dpr}px` }, canvas),
          h('b', {}, ship.name),
          h('span', {}, ship.hull),
          h('small', { class: 'ex-livery', 'data-livery': ship.id }, ship.liveryLabel),
        ),
      );
    });
    const back = h('button', { type: 'button', id: 'exhibition-close', class: 'primary' }, icon('undock', 16), h('span', {}, view.close));
    back.addEventListener('click', () => this.close());
    this.root.replaceChildren(
      h(
        'section',
        { class: 'ex-card' },
        h('h2', { id: 'exhibition-title', class: 'fn-place' }, view.title),
        h('p', { class: 'ex-caption' }, view.caption),
        row,
        h('div', { class: 'fn-actions' }, back),
      ),
    );
    back.focus({ preventScroll: true });
  }
}

// ---------- Hooks: the event handler (main.ts) and Journal > Story (hub.ts) ----------

let replay: (() => void) | null = null;

/** Make the board and its two ways in: Homecoming completing (main.ts's event handler) and Journal > Story. */
export function installExhibition(deps: ExhibitionDeps): { readonly overlay: ExhibitionOverlay; readonly onEvents: (events: readonly GameEvent[]) => void } {
  const overlay = new ExhibitionOverlay(deps);
  replay = () => overlay.open();
  return {
    overlay,
    onEvents: (events) => {
      if (exhibitionOpensOn(events)) overlay.open();
    },
  };
}

/** Journal > Story's "The homecoming", once Homecoming is complete (none before). */
export function homecomingStoryEntries(host: PanelHost): readonly StoryEntry[] {
  const { game } = host;
  if (!homecomingReplayAvailable(game.state)) return [];
  const view = exhibitionView(game.content, game.state);
  const code = game.content.missions.get(HOMECOMING_MISSION)?.code ?? '8.5';
  return [
    {
      key: 'story:homecoming',
      label: view.story,
      sub: code,
      attrs: { 'data-story': 'homecoming' },
      detail: () => detailPane({ icon: 'codex', title: view.story, kind: 'Story', text: view.caption, actions: [btn('Watch again', 'objective', () => replay?.(), { id: 'btn-exhibition-replay' }, true)] }),
    },
  ];
}
