import type { HudIcon } from '../application/selectors.ts';
import { h } from './dom.ts';
import { icon, type IconSize } from './icons.ts';
import { markSigil, sigilForIcon } from './sigils.ts';
import './menus.css';

/**
 * The shared sheet frame of the menu system (M5-UI-02, docs/design/menu-system.md): one header (Back or Close, an
 * icon and title, the credits chip), icon tabs with a short label, a body of a list on the left and the focused
 * item's detail on the right (on a narrow screen or at the Largest text size the detail replaces the list), and a
 * bottom bar for the docked screens. Presentation only: every button the pages put in it dispatches a command
 * through the Game controller; the frame keeps no game state.
 */

/** An icon by name: a HUD/menu icon, or a goods icon (`res:<resource tail>`). */
export type IconName = HudIcon | `res:${string}`;

export interface TabItem {
  readonly id: string;
  readonly icon: IconName;
  readonly label: string;
  readonly selected: boolean;
  readonly onClick: () => void;
  readonly disabled?: boolean;
  /** A short number or word on the tab (missions waiting, "later"). */
  readonly badge?: string;
  /** Spoken name when it differs from the label. */
  readonly aria?: string;
  readonly title?: string;
}

export interface FrameOptions {
  readonly label: string;
  /** The header's leading button: Close (the hub), Back (one level), or Undock/Leave (station and colony). */
  readonly lead: { readonly id: string; readonly icon: IconName; readonly label: string; readonly onClick: () => void } | null;
  readonly title: { readonly icon: IconName | null; readonly text: string; readonly sub?: string | null };
  readonly tabs?: readonly TabItem[];
  readonly chips?: readonly HTMLElement[] | undefined;
  readonly credits?: number | null;
  readonly rail?: readonly TabItem[];
  readonly bottom?: readonly TabItem[];
  readonly body: HTMLElement;
  readonly className?: string;
}

export function ico(name: IconName, size: IconSize = 16, extra = ''): HTMLElement {
  return icon(name as HudIcon, size, extra);
}

export function creditsChip(credits: number): HTMLElement {
  return h('div', { class: 'fr-chip', id: 'credits-chip', 'aria-label': `${credits.toLocaleString('en-US')} credits` }, ico('credits'), h('span', {}, credits.toLocaleString('en-US')));
}

/** A small gauge chip (the hold in the Cargo header): icon, bar and "35/60". */
export function gaugeChip(name: IconName, used: number, max: number, label: string, id?: string): HTMLElement {
  return h('div', { class: 'fr-chip', id, 'aria-label': `${label} ${used} of ${max}` }, ico(name), meter(max > 0 ? used / max : 0, 'dim'), h('span', {}, `${used}/${max}`));
}

/** A thin bar for a share (0..1); `tone` picks the colour; the words beside it carry the meaning. */
export function meter(share: number, tone: 'hull' | 'shield' | 'heat' | 'dim' | 'good' | 'warn' = 'dim', wide = false): HTMLElement {
  const fill = h('i', { class: `m-${tone}` });
  fill.style.width = `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%`;
  // Heat's ramp is pinned to the whole meter (Magitech R3), so the fill shows only as far as it has rung.
  if (tone === 'heat' && share > 0) fill.style.setProperty('--of', `${Math.round(100 / Math.min(1, share))}%`);
  return h('span', { class: wide ? 'meter wide' : 'meter', 'aria-hidden': 'true' }, fill);
}

function tabButton(t: TabItem, kind: 'tab' | 'rail' | 'bottom', size: IconSize): HTMLElement {
  const b = h(
    'button',
    { type: 'button', role: 'tab', id: t.id, class: `fr-${kind}-item`, 'aria-selected': String(t.selected), disabled: t.disabled === true, 'aria-label': t.aria ?? t.label, title: t.title ?? t.aria ?? t.label, click: t.onClick },
    ico(t.icon, size),
    kind === 'rail' ? null : h('span', { class: 'lbl' }, t.label),
    t.badge ? h('b', { class: 'badge' }, t.badge) : null,
  );
  return b;
}

/** The whole sheet: header, optional rail, body and optional bottom bar. */
export function frame(o: FrameOptions): HTMLElement {
  const head = h(
    'header',
    { class: 'fr-head' },
    o.lead ? h('button', { type: 'button', id: o.lead.id, class: 'fr-lead', 'aria-label': o.lead.label, title: o.lead.label, click: o.lead.onClick }, ico(o.lead.icon, 24)) : null,
    h('div', { class: 'fr-title' }, o.title.icon ? ico(o.title.icon) : null, h('h2', {}, o.title.text), o.title.sub ? h('span', { class: 'fr-sub' }, o.title.sub) : null),
    o.tabs && o.tabs.length > 0 ? h('div', { class: 'fr-tabs', role: 'tablist', 'aria-label': `${o.title.text} sections` }, ...o.tabs.map((t) => tabButton(t, 'tab', 16))) : null,
    h('div', { class: 'fr-space' }),
    ...(o.chips ?? []),
    o.credits === undefined || o.credits === null ? null : creditsChip(o.credits),
  );
  const rail = o.rail ? h('nav', { class: 'fr-rail', role: 'tablist', 'aria-orientation': 'vertical', 'aria-label': 'Ship menu' }, ...o.rail.map((t) => tabButton(t, 'rail', 24))) : null;
  const bottom = o.bottom ? h('nav', { class: 'fr-bottom', role: 'tablist', 'aria-label': `${o.title.text} screens` }, ...o.bottom.map((t) => tabButton(t, 'bottom', 24))) : null;
  const body = h('div', { class: 'fr-body' }, o.body);
  return h('section', { class: `frame${rail ? ' with-rail' : ''}${bottom ? ' with-bottom' : ''}${o.className ? ` ${o.className}` : ''}`, 'aria-label': o.label }, head, rail, body, bottom);
}

/**
 * PC sizes (M6-UI-PC): the breakpoints of the type scale in src/ui/hud.css (`--ui-k`, `--ui-px`) and menus.css. A
 * laptop or small monitor from 1280x720, a desktop monitor from 1600x900. Phones in landscape match neither.
 */
export const PC_LARGE = '(min-width: 1200px) and (min-height: 700px)';
export const PC_XL = '(min-width: 1500px) and (min-height: 850px)';

function matches(query: string): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
}

/** A PC screen (1280x720 and up): room to show what phones fold away. */
export function pcSize(): boolean {
  return matches(PC_LARGE);
}

/**
 * A picture's box (CSS px) for this screen: `base` on phones, up to 1.5x on a laptop and up to `xl` (2x) on a desktop
 * monitor. Sprites are drawn into it at the largest whole scale that fits (src/ui/icons.ts drawSprite), so they stay
 * whole-pixel.
 */
export function picBox(base: number, xl = 2): number {
  return Math.round(base * (matches(PC_XL) ? xl : matches(PC_LARGE) ? Math.min(1.5, xl) : 1));
}

/**
 * Whether the list and the detail share the screen (else the detail replaces the list): wide enough, and not the
 * Largest text size unless the screen is a PC's (M6-UI-PC: at 1280x720 and up there is room for both).
 */
export function twoPane(): boolean {
  if (window.innerWidth < 700) return false;
  return document.documentElement.dataset['textSize'] !== 'largest' || matches(PC_LARGE);
}

export interface ListRow {
  readonly key: string;
  readonly icon?: IconName | HTMLElement | null;
  readonly label: string;
  readonly sub?: string | null;
  readonly badge?: string | null;
  readonly badgeTone?: 'gold' | 'warn' | 'good' | null;
  readonly attrs?: Record<string, string>;
  readonly lock?: boolean;
  readonly dim?: boolean;
  readonly bar?: HTMLElement | null;
}

/** A list row: one tap focuses it and shows its detail. */
export function listRow(r: ListRow, selected: boolean, onSelect: (key: string) => void): HTMLElement {
  const lead = r.icon === undefined || r.icon === null ? null : typeof r.icon === 'string' ? ico(r.icon) : r.icon;
  return h(
    'button',
    { type: 'button', class: `li${selected ? ' on' : ''}${r.dim ? ' dim' : ''}`, 'aria-pressed': String(selected), 'data-row': r.key, ...(r.attrs ?? {}), click: () => onSelect(r.key) },
    lead,
    r.lock ? ico('lock', 16, 'li-lock') : null,
    h('span', { class: 'grow' }, h('span', { class: 'li-label' }, r.label), r.sub ? h('span', { class: 'li-sub' }, r.sub) : null),
    r.bar ?? null,
    r.badge ? h('span', { class: `li-badge${r.badgeTone ? ` ${r.badgeTone}` : ''}` }, r.badge) : null,
  );
}

/** A heading inside a list ("YOUR HOLD", "FOR SALE"). */
export function listHead(text: string, extra: HTMLElement | null = null): HTMLElement {
  return h('div', { class: 'li-head' }, h('span', {}, text), extra);
}

/**
 * The list and the focused item's detail side by side; in single-pane layouts `showDetail` decides which one shows,
 * and the detail carries a back-to-list button (Back/Escape does the same).
 */
export function listDetail(list: readonly (HTMLElement | null)[], detail: HTMLElement, showDetail: boolean, toList: () => void, className = ''): HTMLElement {
  const back = h('button', { type: 'button', class: 'ld-back', 'aria-label': 'Back to the list', click: toList }, ico('back'), h('span', {}, 'List'));
  return h('div', { class: `ld${showDetail ? ' show-detail' : ''}${className ? ` ${className}` : ''}` }, h('div', { class: 'ld-list', role: 'list' }, ...list), h('div', { class: 'ld-detail', 'aria-live': 'polite' }, back, detail));
}

export interface Fact {
  readonly icon: IconName;
  readonly text: string;
  readonly tone?: 'warn' | 'good' | null;
  readonly attrs?: Record<string, string>;
}

/** Icon-led facts in a column ("Sells best at the Helix Gate"). */
export function facts(list: readonly Fact[]): HTMLElement {
  return h('ul', { class: 'facts' }, ...list.map((f) => h('li', { class: f.tone ?? '', ...(f.attrs ?? {}) }, ico(f.icon), h('span', {}, f.text))));
}

export interface DetailOptions {
  readonly icon?: IconName | null;
  /** A picture (sprite canvas, portrait) shown beside the title block. */
  readonly picture?: HTMLElement | null;
  readonly title: string;
  readonly kind?: string | null;
  readonly text?: string | null;
  readonly body?: readonly (HTMLElement | null)[];
  readonly actions?: readonly (HTMLElement | null)[];
  readonly id?: string;
}

/** The one detail layout every kind of thing shares: picture, name, what it is, the words, the facts, the actions. */
export function detailPane(o: DetailOptions): HTMLElement {
  const head = h('div', { class: 'dt-head' }, h('h3', {}, o.icon ? ico(o.icon) : null, h('span', {}, o.title)), o.kind ? h('div', { class: 'dt-kind' }, o.kind) : null);
  // The body sits in its own box (display: contents on phones, so nothing moves there); on a wide PC detail pane the
  // words and buttons take the left column and the body (facts, objectives, stats) the right one (M6-UI-PC).
  const body = (o.body ?? []).filter((b): b is HTMLElement => b !== null);
  const main = h('div', { class: 'dt-main' }, head, o.text ? h('p', { class: 'dt-text' }, o.text) : null, body.length > 0 ? h('div', { class: 'dt-body' }, ...body) : null);
  const acts = (o.actions ?? []).filter((a): a is HTMLElement => a !== null);
  if (acts.length > 0) main.append(h('div', { class: 'btns' }, ...acts));
  const split = o.text && body.length > 0 ? ' dt-split' : '';
  return h('div', { class: `dt${o.picture ? ' with-pic' : ''}${split}`, id: o.id }, o.picture ? h('div', { class: 'dt-pic' }, o.picture) : null, main);
}

/** A button with an icon and a short word. */
export function btn(label: string, iconName: IconName | null, onClick: () => void, attrs: Record<string, string | boolean | undefined> = {}, primary = false): HTMLButtonElement {
  const button = h('button', { type: 'button', class: primary ? 'primary' : '', ...attrs, click: onClick }, iconName ? ico(iconName) : null, h('span', {}, label)) as HTMLButtonElement;
  // Magitech R3: a primary button whose icon names a job (flight, weapons, wards, mining) carries that job's sigil.
  if (primary) markSigil(button, sigilForIcon(iconName));
  return button;
}

/** A button that asks again before doing something that cannot be undone. */
export function confirmBtn(label: string, confirm: string, attrs: Record<string, string>, act: () => void, iconName: IconName | null = null): HTMLButtonElement {
  const button = btn(label, iconName, () => {
    if (button.dataset['armed'] !== 'yes') {
      button.dataset['armed'] = 'yes';
      button.querySelector('span')!.textContent = confirm;
      button.classList.add('warn');
      return;
    }
    act();
  }, attrs);
  return button;
}

/** An empty-state note in a list or detail. */
export function note(text: string, tone: 'warn' | 'good' | '' = '', id?: string): HTMLElement {
  return h('p', { class: `note${tone ? ` ${tone}` : ''}`, id }, text);
}

/** A segmented choice (quantities, job kinds). */
export function segmented(label: string, options: readonly { readonly key: string; readonly text: string; readonly disabled?: boolean; readonly attrs?: Record<string, string> }[], current: string, onPick: (key: string) => void): HTMLElement {
  return h('div', { class: 'seg', role: 'group', 'aria-label': label }, ...options.map((o) => h('button', { type: 'button', 'aria-pressed': String(o.key === current), disabled: o.disabled === true, ...(o.attrs ?? {}), click: () => onPick(o.key) }, o.text)));
}
