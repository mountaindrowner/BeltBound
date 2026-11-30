import type { DefeatView } from '../application/defeat-view.ts';
import type { HudIcon } from '../application/selectors.ts';
import { el, h } from './dom.ts';
import { icon } from './icons.ts';
import './defeat-card.css';

/**
 * "Hull breached" (M6-FEEL-01): when your ship is beaten and towed, this card says what happened before you carry on
 * at the station: what did it, where you were towed, the fee, what was lost and how to fix the hull. It shows a view
 * (src/application/defeat-view.ts) and nothing else; main.ts pauses the game while it is open (as for the info panel),
 * and Continue (or Escape) closes it. No command, no state change.
 */
export class DefeatCard {
  private readonly root: HTMLElement;
  private readonly sheet: HTMLElement;
  private readonly ok: HTMLButtonElement;
  private onClose: (() => void) | null = null;

  constructor(parent: HTMLElement = el('stage')) {
    this.ok = h('button', { type: 'button', id: 'defeat-ok', class: 'defeat-ok' }, icon('undock', 16), h('span', {}, 'Continue'));
    this.ok.addEventListener('click', () => this.close());
    this.sheet = h('section', { class: 'defeat-sheet' });
    this.root = h('div', { id: 'defeat', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'defeat-title', 'aria-describedby': 'defeat-lines' }, this.sheet);
    this.root.hidden = true;
    parent.append(this.root);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Show the card; `onClose` runs once when the player closes it. A second defeat while open replaces the card. */
  open(view: DefeatView, onClose: () => void): void {
    this.onClose = onClose;
    const row = (name: HudIcon, text: string, cls = ''): HTMLElement => h('li', { class: cls }, icon(name, 16), h('span', {}, text));
    const causeIcon: HudIcon = view.causeKind === 'vent' ? 'heat' : view.causeKind === 'foe' ? 'attack' : 'warn';
    this.sheet.replaceChildren(
      h('div', { class: 'defeat-head' }, icon('hull', 24), h('h2', { id: 'defeat-title' }, view.title.toUpperCase())),
      h('p', { class: 'defeat-cause' }, icon(causeIcon, 16), h('span', {}, view.cause)),
      h(
        'ul',
        { id: 'defeat-lines' },
        row('dock', `Towed to ${view.station}${view.sector && view.sector !== view.station ? ` · ${view.sector}` : ''}`),
        row('credits', view.feeLine, view.fee > 0 ? 'cost' : ''),
        row('cargo', view.lostLine, view.lost.length > 0 ? 'cost' : ''),
        row('workshop', view.hullLine),
      ),
      this.ok,
    );
    this.root.dataset['full'] = view.log;
    this.root.hidden = false;
    this.root.classList.remove('show');
    void this.root.offsetWidth;
    this.root.classList.add('show');
    this.ok.focus({ preventScroll: true });
  }

  close(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    const done = this.onClose;
    this.onClose = null;
    done?.();
  }
}
