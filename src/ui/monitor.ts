import type { Content, MonitorThemeDef } from '../domain/content-types.ts';
import type { GameState } from '../domain/state.ts';
import { h } from './dom.ts';
import { LEVER_HOLD_MS, LEVER_TRAVEL_PX } from './lever-pull.ts';
import { leverDown } from './monitor-controls.ts';
import './monitor.css';

/**
 * The menu is the ship's own monitor (M6-UI-CRT-01, content/monitors.json): a skin over the sheet frame (bezel,
 * glass, palette, glow) and its opening and closing. Presentation only: it reads which hull is flown and where the
 * ship is docked, and changes nothing.
 *
 * Which screen: docked, the sheet is the station's own terminal (every station tab, and a conversation there);
 * anywhere else (the ship menu, comms in flight, a colony at a claim, which is run over the ship's link) it is the
 * monitor of the hull being flown.
 *
 * Every effect is CSS (src/ui/menus.css, "Monitor"): the glass, scanlines, flicker and the boot overlay sit in one
 * persistent layer above the sheet with `pointer-events: none`, so the sheet is usable from its first frame while the
 * boot plays, and nothing runs per frame in JS (one timer ends the boot or the close). The close plays on a blank
 * "ghost" of the screen outside #panel, which carries no ids or text, so nothing can find or tap it (after an undock by the
 * lever it shows only the lever's art, handle down, where the lever was; M7-PHYS-03-STAMP).
 * `body[data-monitor-fx]` is "boot" or "close" while either plays (the QA harness waits for it before a picture).
 */

/** The theme of the screen in use: the station's terminal when docked, else the flown hull's monitor. */
export function monitorFor(content: Content, state: GameState): MonitorThemeDef | null {
  const m = content.monitors;
  const id = state.dockedAt !== null ? m.byStation.get(state.dockedAt) : m.byHull.get(state.hullId);
  return id === undefined ? null : (m.themes.get(id) ?? null);
}

/** The monitor a hull comes with, as the Hangar names it (null when there are no themes). */
export function hullMonitorName(content: Content, hull: string): string | null {
  const id = content.monitors.byHull.get(hull);
  return id === undefined ? null : (content.monitors.themes.get(id)?.name ?? null);
}

/** `#RRGGBB` at an opacity, as CSS. */
function alpha(hex: string, percent: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r} ${g} ${b} / ${percent}%)`;
}

/** The custom properties and data attributes the CSS skin reads (set once per theme change, never per frame). */
function applyTheme(node: HTMLElement, t: MonitorThemeDef): void {
  const p = t.palette;
  const vars: Record<string, string> = {
    '--mon-bz-theme': `${t.bezel.width}px`,
    '--mon-curve-theme': `${t.screen.curve}px`,
    '--mon-vig': String(t.screen.vignette),
    '--mon-scan-a': String(t.screen.scanlines?.strength ?? 0),
    '--mon-scan-p': `${t.screen.scanlines?.pitch ?? 3}px`,
    '--mon-flicker': String(t.screen.flicker),
    '--mon-glow-theme': `${(t.screen.glow * 4).toFixed(1)}px`,
    '--mon-glow-c': alpha(p.text, 55),
    '--mon-glare': `${(2 + t.screen.vignette * 5).toFixed(1)}%`,
    '--mon-screen': p.screen,
    '--mon-panel': p.panel,
    '--mon-line': p.line,
    '--mon-faint': p.faint,
    '--mon-dim': p.dim,
    '--mon-text': p.text,
    '--mon-accent': p.accent,
    '--mon-bright': p.bright,
    '--mon-gold': p.gold,
    '--mon-warn': p.warn,
    '--mon-bezel': t.bezel.colour,
    '--mon-bezel-light': t.bezel.light,
    '--mon-bezel-shade': t.bezel.shade,
    '--mon-trim': t.bezel.trim,
    '--mon-trim-glow': alpha(t.bezel.trim, 35),
    '--mon-tint': alpha(p.accent, 12),
    '--mon-tint-strong': alpha(p.accent, 30),
    '--mon-boot-ms': `${t.boot.ms}ms`,
    '--mon-close-ms': `${t.close.ms}ms`,
    '--mon-boot-chars': String(t.boot.line?.length ?? 0),
  };
  for (const [k, v] of Object.entries(vars)) node.style.setProperty(k, v);
  node.dataset['monitor'] = t.id.slice('monitor.'.length);
  node.dataset['bezel'] = t.bezel.style;
  node.dataset['scan'] = t.screen.scanlines ? 'on' : 'off';
  node.dataset['flicker'] = t.screen.flicker > 0 ? 'on' : 'off';
}

function clearTheme(node: HTMLElement): void {
  for (const attr of ['data-monitor', 'data-bezel', 'data-scan', 'data-flicker', 'data-boot', 'data-close']) node.removeAttribute(attr);
}

export class MonitorScreen {
  /** The glass and boot layer: kept in #panel across redraws, never moved, so its animations run on. */
  readonly fx: HTMLElement;
  private readonly root: HTMLElement;
  private readonly bootText: HTMLElement;
  private readonly ghost: HTMLElement;
  private shown: MonitorThemeDef | null = null;
  private bootTimer: number | null = null;
  private closeTimer: number | null = null;
  /**
   * The Undock lever just caught (M7-PHYS-03-STAMP): where its art was, how it is drawn, and whether it already
   * travelled under the finger. The close that follows draws it down in place on the ghost, with a flicker.
   */
  private lever: { readonly at: DOMRect; readonly zoom: number; readonly flicker: boolean; readonly clunk: boolean } | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.bootText = h('span', { class: 'mon-boot-text' });
    this.fx = h(
      'div',
      { class: 'mon-fx', 'aria-hidden': 'true' },
      h('div', { class: 'mon-glass-box' }, h('div', { class: 'mon-glass' }, h('i', { class: 'mon-roll' })), h('div', { class: 'mon-boot' }, h('i', { class: 'mon-boot-line' }), this.bootText)),
      // Magitech R3: a small violet crystal held in a clasp on the bezel (decoration only; nothing on the screen changes for it).
      h('i', { class: 'mon-gem' }, h('b', {})),
    );
    root.append(this.fx);
    this.ghost = h('div', { class: 'mon-ghost', 'aria-hidden': 'true', hidden: true }, h('i', {}));
    this.ghost.inert = true;
    root.after(this.ghost);
  }

  /**
   * Before #panel redraws: when the screen is about to close, the blank ghost takes the sheet's place and plays the
   * theme's close (the one layout read happens here, once per close).
   */
  beforeRender(willShow: boolean): void {
    const t = this.shown;
    if (willShow || t === null) return;
    const frame = this.root.querySelector<HTMLElement>(':scope > .frame');
    const r = frame?.getBoundingClientRect();
    const stage = this.root.parentElement?.getBoundingClientRect();
    if (!r || !stage || r.width === 0) return;
    if (this.closeTimer !== null) window.clearTimeout(this.closeTimer);
    clearTheme(this.ghost);
    applyTheme(this.ghost, t);
    Object.assign(this.ghost.style, { left: `${r.left - stage.left}px`, top: `${r.top - stage.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    this.ghost.dataset['close'] = t.close.style;
    const held = this.placeLever(r) ? LEVER_HOLD_MS : 0;
    this.ghost.hidden = false;
    document.body.dataset['monitorFx'] = 'close';
    this.closeTimer = window.setTimeout(() => this.endClose(), t.close.ms + held);
  }

  /**
   * The Undock lever caught (M7-PHYS-03-STAMP): `at` is its art's box, `zoom` its art scale (2 on a large PC screen),
   * `flicker` false under Reduce motion or with screen effects off, `clunk` false when a drag already brought it down.
   * Used by the next close only; `clearLever` drops it when the undock was refused.
   */
  leverCaught(at: DOMRect, zoom: number, flicker: boolean, clunk: boolean): void {
    this.lever = { at, zoom, flicker, clunk };
  }

  clearLever(): void {
    this.lever = null;
  }

  /**
   * The caught lever, handle down, at its place on the ghost (`frame` is the sheet's box, which the ghost covers); true
   * when there is one, and the close then waits LEVER_HOLD_MS on the lit screen so the clunk is seen (menus.css).
   */
  private placeLever(frame: DOMRect): boolean {
    this.ghost.querySelector(':scope > .mon-ghost-lever')?.remove();
    delete this.ghost.dataset['lever'];
    const lever = this.lever;
    this.lever = null;
    if (lever === null) return false;
    const border = getComputedStyle(this.ghost);
    const art = leverDown(LEVER_TRAVEL_PX);
    if (lever.zoom !== 1) art.style.zoom = String(lever.zoom);
    const node = h('span', { class: lever.clunk ? 'mon-ghost-lever clunk' : 'mon-ghost-lever' }, art);
    node.style.left = `${Math.round(lever.at.left - frame.left - parseFloat(border.borderLeftWidth))}px`;
    node.style.top = `${Math.round(lever.at.top - frame.top - parseFloat(border.borderTopWidth))}px`;
    this.ghost.append(node);
    this.ghost.dataset['lever'] = lever.flicker ? 'flicker' : 'still';
    return true;
  }

  /**
   * After #panel redrew: `theme` is the screen in use now (null: closed, or no themes). A screen that appears, or
   * changes (undocking into a call), boots; `cue` plays the theme's keyboard clatter with it.
   */
  afterRender(theme: MonitorThemeDef | null, cue: ((id: string) => void) | null): void {
    const prev = this.shown;
    this.shown = theme;
    if (theme === null) {
      if (prev !== null) this.endBoot();
      clearTheme(this.root);
      return;
    }
    if (prev?.id === theme.id) return;
    if (this.closeTimer !== null) this.endClose();
    applyTheme(this.root, theme);
    this.bootText.textContent = theme.boot.line ?? '';
    // Restart the boot's CSS animations if one was still playing.
    if (this.root.dataset['boot'] !== undefined) {
      delete this.root.dataset['boot'];
      void this.root.offsetWidth;
    }
    this.root.dataset['boot'] = theme.boot.style;
    document.body.dataset['monitorFx'] = 'boot';
    if (this.bootTimer !== null) window.clearTimeout(this.bootTimer);
    this.bootTimer = window.setTimeout(() => this.endBoot(), theme.boot.ms);
    cue?.(theme.boot.cue);
  }

  private endBoot(): void {
    if (this.bootTimer !== null) window.clearTimeout(this.bootTimer);
    this.bootTimer = null;
    delete this.root.dataset['boot'];
    if (document.body.dataset['monitorFx'] === 'boot') delete document.body.dataset['monitorFx'];
  }

  private endClose(): void {
    if (this.closeTimer !== null) window.clearTimeout(this.closeTimer);
    this.closeTimer = null;
    this.ghost.hidden = true;
    delete this.ghost.dataset['close'];
    delete this.ghost.dataset['lever'];
    this.ghost.querySelector(':scope > .mon-ghost-lever')?.remove();
    if (document.body.dataset['monitorFx'] === 'close') delete document.body.dataset['monitorFx'];
  }
}
