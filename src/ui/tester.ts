import { foeRowMin, TESTER_WORDS as W, testerSetupView, withFireModeDraft, withHull, withModule, type TesterDraft, type TesterLogEntry } from '../application/tester-views.ts';
import { FIRE_MODE_WORDS as FW } from '../application/aim-views.ts';
import { CRADLE_WORDS as CW } from '../application/cradle-hud.ts';
import type { FireMode } from '../domain/fire-modes.ts';
import { COMBAT_STYLES, STYLE_WORDS as SW, styleLine, styleOption, type CombatStyle } from '../application/combat-styles.ts';
import type { Content } from '../domain/content-types.ts';
import { standardFit, type TesterCheats } from '../domain/tester.ts';
import { h } from './dom.ts';
import { spritePicture } from './hub.ts';
import { btn, frame, ico, segmented, type IconName } from './sheet.ts';

/**
 * The combat tester's screens (owner, 2026-12-08; src/domain/tester.ts): the setup sheet on the title screen and the
 * small bar over the fight. Presentation only: the sheet edits a draft (form state, never game state) and hands it
 * to `start`; the bar's buttons call the app, which goes through the Game controller. Every rule shown here (what
 * fits, power, a boss alone) comes from src/application/tester-views.ts, which reads the domain's own functions.
 */

export interface TesterSheetHost {
  readonly content: Content;
  readonly draft: () => TesterDraft;
  readonly setDraft: (draft: TesterDraft) => void;
  /**
   * The combat style for the tester (M7-COMBAT-STYLES; replaces the Aim row): starts from the Controls setting, and a
   * change here lasts for this session's tester only (never stored). The tester always flies Hands-on.
   */
  readonly style: () => CombatStyle;
  readonly setStyle: (style: CombatStyle) => void;
  /** A mouse is there: the style's line for PC. */
  readonly mouse: () => boolean;
  /** Start the fight; the reason when it is refused. */
  readonly start: () => string | null;
  readonly close: () => void;
  readonly cue: (name: 'ui.select' | 'ui.back') => void;
}

const select = (id: string, label: string, options: readonly { readonly id: string; readonly label: string }[], current: string | null, empty: string | null, onPick: (id: string | null) => void): HTMLSelectElement => {
  const s = h('select', { id, 'aria-label': label });
  if (empty !== null) s.append(h('option', { value: '' }, empty));
  for (const o of options) s.append(h('option', { value: o.id }, o.label));
  s.value = current ?? '';
  s.addEventListener('change', () => onPick(s.value === '' ? null : s.value));
  return s;
};

const toggle = (id: string, label: string, iconName: IconName, on: boolean, act: () => void, words: readonly [string, string] = ['On', 'Off']): HTMLElement =>
  h('div', { class: 'set-row' }, h('span', { class: 'set-name' }, ico(iconName), label), h('button', { type: 'button', id, class: 'toggle', role: 'switch', 'aria-checked': String(on), 'aria-pressed': String(on), 'aria-label': label, click: act }, h('i', {}), h('span', {}, on ? words[0] : words[1])));

/** The setup sheet. It redraws itself in place on every pick, keeping its scroll position. */
export function testerSheet(host: TesterSheetHost): HTMLElement {
  const scroll = h('div', { class: 'settings scroll tester-setup' });
  let refusal: string | null = null;
  const set = (draft: TesterDraft): void => {
    refusal = null;
    host.setDraft(draft);
    host.cue('ui.select');
    draw();
  };
  const draw = (): void => {
    const top = scroll.scrollTop;
    const content = host.content;
    const draft = host.draft();
    const v = testerSetupView(content, draft);
    const head = (text: string, extra: HTMLElement | null = null): HTMLElement => h('div', { class: 'set-row set-head wide' }, h('span', { class: 'set-name' }, text), extra);
    const ship = h(
      'div',
      { class: 'set-row wide tester-ship' },
      h('div', { class: 'tester-pic' }, spritePicture(v.hull.sprite, 72, 'ship', 'ours')),
      h('div', { class: 'grow' }, select('tester-hull', W.ship, v.hulls, v.hull.id, null, (id) => id !== null && set(withHull(content, draft, id))), h('div', { class: 'sub' }, v.hull.line)),
    );
    // Each gun gets its fire mode beside it (M7-COMBAT-FIREMODES): one small switch, Auto or Manual.
    const modeButton = (slot: string, label: string, mode: FireMode): HTMLElement =>
      h('button', { type: 'button', id: `tester-mode-${slot}`, class: `tester-mode ${mode}`, 'aria-label': `${label}, ${FW.label}: ${mode === 'auto' ? FW.auto : FW.manual}`, title: mode === 'auto' ? FW.autoLine : FW.manualLine, click: () => set(withFireModeDraft(draft, slot, mode === 'auto' ? 'manual' : 'auto')) }, mode === 'auto' ? FW.auto : FW.manual);
    const slots = v.slots.map((s) => h('div', { class: 'set-row', 'data-slot': s.slot }, h('span', { class: 'set-name' }, s.label), select(`tester-slot-${s.slot}`, s.label, s.options, s.current, W.empty, (id) => set(withModule(draft, s.slot, id))), s.fireMode === null ? null : modeButton(s.slot, s.label, s.fireMode)));
    const power = h('span', { class: `tester-power${v.power.used > v.power.budget ? ' warn' : ''}`, id: 'tester-power' }, `Power ${v.power.used}/${v.power.budget}`);
    const foes = v.groups.map((g, i) =>
      h(
        'div',
        { class: 'set-row wide tester-foe', 'data-row': String(i) },
        select(`tester-foe-${i}`, `${W.enemies} ${i + 1}`, v.foes, g.def, null, (id) => id !== null && set({ ...draft, groups: draft.groups.map((x, j) => (j === i ? { ...x, def: id } : x)) })),
        h(
          'div',
          { class: 'seg tester-count', role: 'group', 'aria-label': 'How many' },
          h('button', { type: 'button', id: `tester-less-${i}`, 'aria-label': 'One fewer', disabled: g.count <= foeRowMin(draft), click: () => set({ ...draft, groups: draft.groups.map((x, j) => (j === i ? { ...x, count: x.count - 1 } : x)) }) }, '−'),
          h('b', { id: `tester-count-${i}` }, String(g.count)),
          h('button', { type: 'button', id: `tester-more-${i}`, 'aria-label': 'One more', disabled: v.foeCount >= v.foeMax, click: () => set({ ...draft, groups: draft.groups.map((x, j) => (j === i ? { ...x, count: x.count + 1 } : x)) }) }, '+'),
        ),
        v.groups.length > 1 ? btn(W.remove, 'close', () => set({ ...draft, groups: draft.groups.filter((_, j) => j !== i) }), { id: `tester-remove-${i}`, 'aria-label': `${W.remove} ${i + 1}` }) : null,
      ),
    );
    const addKind = btn(W.addKind, 'attack', () => set({ ...draft, groups: [...draft.groups, { def: draft.groups.at(-1)?.def ?? v.foes[0]!.id, count: 1 }] }), { id: 'tester-add', disabled: v.foeCount >= v.foeMax });
    const distance = h('div', { class: 'set-row wide' }, h('span', { class: 'set-name' }, W.distance), segmented(W.distance, v.distances.map((d) => ({ key: d.id, text: d.label, attrs: { id: `tester-distance-${d.id}` } })), String(draft.distance), (key) => set({ ...draft, distance: Number(key) })));
    const cheat = (key: keyof TesterCheats): void => set({ ...draft, cheats: { ...draft.cheats, [key]: !draft.cheats[key] } });
    const style = host.style();
    const styleRow = h(
      'div',
      { class: 'set-row wide tester-style' },
      h('span', { class: 'set-name' }, ico('attack'), SW.row),
      select('tester-style', SW.row, COMBAT_STYLES.map((id) => ({ id, label: styleOption(id) })), style, null, (id) => {
        if (id === null) return;
        host.setStyle(id as CombatStyle);
        host.cue('ui.select');
        draw();
      }),
    );
    const styleNote = h('div', { class: 'set-row wide set-note' }, h('span', { class: 'sub', id: 'tester-style-line' }, styleLine(style, host.mouse())));
    const options = [
      toggle('tester-keep-hull', W.keepHull, 'hull', draft.cheats.keepHull, () => cheat('keepHull')),
      toggle('tester-arcshell', W.endlessArcshell, 'shield', draft.cheats.endlessArcshell, () => cheat('endlessArcshell')),
      toggle('tester-no-heat', W.noHeat, 'heat', draft.cheats.noHeat, () => cheat('noHeat')),
      // Rock capture (M7-WORLDBREAKER-03): a field of whole rocks ahead, to try a ship with jaws in.
      toggle('tester-rock-field', CW.rockField, 'mine', draft.rockField === true, () => set({ ...draft, rockField: draft.rockField !== true, groups: draft.rockField === true ? draft.groups.map((g) => ({ ...g, count: Math.max(1, g.count) })) : draft.groups })),
    ];
    const fieldNote = draft.rockField === true ? h('div', { class: 'set-row wide set-note' }, h('span', { class: 'sub', id: 'tester-rock-field-line' }, CW.rockFieldLine)) : null;
    const blocker = refusal ?? v.blocker;
    const start = btn(W.start, 'attack', () => {
      refusal = host.start();
      if (refusal !== null) draw();
    }, { id: 'tester-start', disabled: v.blocker !== null }, true);
    const parts: (HTMLElement | null)[] = [
      head(W.ship),
      ship,
      head(W.loadout, h('span', { class: 'tester-head-tools' }, power, btn(W.standard, 'attack', () => set({ ...draft, fit: standardFit(content, draft.hull) }), { id: 'tester-standard' }))),
      h('div', { class: 'set-grid' }, ...slots),
      head(v.foeCount === 0 ? `${W.enemies}: ${CW.noEnemies}` : `${W.enemies} (${v.foeCount}/${v.foeMax})`),
      ...foes,
      h('div', { class: 'set-row wide tester-add-row' }, addKind),
      distance,
      head(W.options),
      styleRow,
      styleNote,
      h('div', { class: 'set-grid' }, ...options),
      fieldNote,
      blocker === null ? null : h('p', { class: 'note warn', id: 'tester-blocker', role: 'status' }, blocker),
      h('div', { class: 'tester-go' }, start),
      h('p', { class: 'note' }, W.safe),
    ];
    scroll.replaceChildren(...parts.filter((p): p is HTMLElement => p !== null));
    scroll.scrollTop = top;
  };
  draw();
  return frame({ label: W.title, lead: { id: 'tester-back', icon: 'back', label: 'Back', onClick: host.close }, title: { icon: 'attack', text: W.title }, body: scroll, className: 'title-settings tester-sheet' });
}

export interface TesterBarActions {
  readonly respawn: () => void;
  readonly reset: () => void;
  readonly setup: () => void;
  readonly exit: () => void;
}

/** The bar over a tester fight: the TEST tag, its four buttons and the last few combat events. */
export class TesterBar {
  private readonly root: HTMLElement;
  private readonly log: HTMLElement;
  private readonly down: HTMLElement;
  private shown: readonly TesterLogEntry[] = [];
  private lost = false;

  constructor(root: HTMLElement, log: HTMLElement, actions: TesterBarActions) {
    this.root = root;
    this.log = log;
    const b = (id: string, label: string, act: () => void): HTMLButtonElement => h('button', { type: 'button', id, click: act }, label);
    this.down = h('p', { id: 'tester-down', role: 'status', hidden: true }, W.down);
    root.replaceChildren(
      h('div', { class: 'tester-buttons' }, h('b', { class: 'tester-tag' }, W.tag), b('tester-respawn', W.respawn, actions.respawn), b('tester-reset', W.reset, actions.reset), b('tester-setup', W.setup, actions.setup), b('tester-exit', W.exit, actions.exit)),
      this.down,
    );
    root.hidden = true;
    log.hidden = true;
  }

  show(visible: boolean): void {
    if (this.root.hidden === !visible) return;
    this.root.hidden = !visible;
    this.log.hidden = !visible;
    document.body.classList.toggle('tester', visible);
    if (!visible) this.update([], false);
  }

  update(entries: readonly TesterLogEntry[], lost: boolean): void {
    if (lost !== this.lost) {
      this.lost = lost;
      this.down.hidden = !lost;
    }
    if (entries === this.shown) return;
    this.shown = entries;
    this.log.replaceChildren(...entries.map((e) => h('li', {}, e.text)));
  }
}
