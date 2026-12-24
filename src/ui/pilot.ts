import type { PilotDef } from '../domain/content-types.ts';
import { checkPilotName, PILOT_NAME_MAX } from '../domain/pilot.ts';
import { pickerMove } from '../render/pilot-script.ts';
import { h } from './dom.ts';
import './pilot.css';

/**
 * The pilot's face and name (M6-PILOT-01): the portrait picker, the name field and the small face shown on the
 * title's Continue and the Ship tab's Pilot card. DOM only; the pilot changes only through the SetPilot command
 * (the front end's hand-off, the Pilot card's Save). The same picker serves both places.
 *
 * Until the portraits land (PixelLab batch M6-ART-PILOT) a face shows a placeholder frame: a plain head-and-shoulders
 * glyph and its number, like PIP's coach card falls back to a lens.
 */

export interface PilotArt {
  byId(base: string): { readonly id: string; readonly src: string; readonly width: number; readonly height: number } | null;
}

export type FaceSize = 'tile' | 'full' | 'small';

/** "portrait.pilot.07" → "07"; anything else → its position in the list. */
function faceNumber(id: string, index: number): string {
  const tail = id.split('.').pop() ?? '';
  return /^\d+$/.test(tail) ? tail : String(index + 1).padStart(2, '0');
}

/** One face: the portrait at whole pixels, or the placeholder frame while the art is missing. */
export function pilotFace(art: PilotArt, id: string, index: number, size: FaceSize): HTMLElement {
  const img = art.byId(id);
  const placeholder = (): HTMLElement => h('span', { class: `pilot-face ${size} missing`, 'data-face': id, 'data-art': 'none' }, h('span', { class: 'pf-head' }), h('span', { class: 'pf-body' }), size === 'small' ? null : h('span', { class: 'pf-num' }, faceNumber(id, index)));
  if (!img) return placeholder();
  const frame = h('span', { class: `pilot-face ${size}`, 'data-face': id, 'data-art': img.id });
  const pic = h('img', { src: img.src, alt: '', width: String(img.width), height: String(img.height), decoding: 'async', draggable: 'false' });
  pic.addEventListener('error', () => frame.replaceWith(placeholder()), { once: true });
  frame.append(pic);
  return frame;
}

/** How many faces sit in the picker's first row (its columns), read from the laid-out grid. */
function columnsOf(grid: HTMLElement): number {
  const items = [...grid.children] as HTMLElement[];
  if (items.length === 0) return 1;
  const top = items[0]!.offsetTop;
  const n = items.filter((el) => el.offsetTop === top).length;
  return Math.max(1, n);
}

const ARROWS: Record<string, 'left' | 'right' | 'up' | 'down' | 'home' | 'end'> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Home: 'home', End: 'end' };

/**
 * The portrait picker: a radio group of faces (44 px targets or larger), any number of entries, wrapped into as many
 * rows as the space needs and scrolled when there are more. Arrow keys move and pick (roving focus), as a radio
 * group does; a tap picks. `onPick` gets the face id.
 */
export function portraitPicker(art: PilotArt, ids: readonly string[], selected: string, onPick: (id: string) => void): HTMLElement {
  let current = Math.max(0, ids.indexOf(selected));
  const grid = h('div', { class: 'pilot-grid', role: 'radiogroup', 'aria-label': 'Portrait' });
  const buttons = ids.map((id, i) =>
    h(
      'button',
      { type: 'button', role: 'radio', class: 'pilot-tile', 'data-portrait': id, 'aria-checked': String(i === current), 'aria-label': `Portrait ${i + 1} of ${ids.length}`, tabindex: i === current ? '0' : '-1', click: () => pick(i, false) },
      pilotFace(art, id, i, 'tile'),
    ),
  );
  const pick = (i: number, focus: boolean): void => {
    current = i;
    buttons.forEach((b, j) => {
      b.setAttribute('aria-checked', String(j === i));
      b.tabIndex = j === i ? 0 : -1;
    });
    if (focus) buttons[i]?.focus({ preventScroll: false });
    onPick(ids[i]!);
  };
  grid.addEventListener('keydown', (e) => {
    const key = ARROWS[e.key];
    if (!key) return;
    e.preventDefault();
    e.stopPropagation();
    const next = pickerMove(current, key, ids.length, columnsOf(grid));
    if (next !== current) pick(next, true);
  });
  grid.append(...buttons);
  return grid;
}

export interface NameField {
  readonly el: HTMLElement;
  readonly input: HTMLInputElement;
  /** The canonical name, or null while what is typed breaks the rule (the field says why). */
  value(): string | null;
}

/**
 * The name field: 1–16 characters after trimming, letters (accented too), digits, space, apostrophe, hyphen and full
 * stop, checked live with the command's own rule (src/domain/pilot.ts) so the field never accepts what the command
 * would refuse. Random draws from content/pilot.json's list. On a phone the field scrolls itself into view when the
 * keyboard opens.
 */
export function nameField(initial: string, randomNames: readonly string[], onChange: (name: string | null) => void, id = 'pilot-name'): NameField {
  const input = h('input', { type: 'text', id, class: 'pilot-input', value: initial, autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'done', inputmode: 'text', 'aria-describedby': `${id}-hint`, maxlength: String(PILOT_NAME_MAX * 3) });
  const hint = h('p', { class: 'pilot-hint', id: `${id}-hint`, 'aria-live': 'polite' });
  const check = (): string | null => {
    const r = checkPilotName(input.value);
    hint.textContent = r.ok ? `Up to ${PILOT_NAME_MAX} characters.` : `${r.detail[0]!.toUpperCase()}${r.detail.slice(1)}.`;
    hint.classList.toggle('warn', !r.ok);
    input.setAttribute('aria-invalid', String(!r.ok));
    return r.ok ? r.value : null;
  };
  input.addEventListener('input', () => onChange(check()));
  input.addEventListener('focus', () => {
    // The phone keyboard takes most of a landscape screen: keep the field above it.
    window.setTimeout(() => input.closest('.pilot-name')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }), 250);
  });
  const random = h('button', { type: 'button', id: `${id}-random`, class: 'pilot-random', click: () => {
    const pool = randomNames.filter((n) => n !== input.value.trim());
    if (pool.length === 0) return;
    // Presentation only: a suggestion for the field, not game state, so the UI's own randomness is fine here.
    input.value = pool[Math.floor(Math.random() * pool.length)]!;
    onChange(check());
  } }, 'Random');
  check();
  const el = h('div', { class: 'pilot-name' }, h('label', { for: id, class: 'pilot-label' }, 'Name'), h('div', { class: 'pilot-name-row' }, input, random), hint);
  return { el, input, value: () => check() };
}

/**
 * The Pilot card's editor (Ship tab): the same picker and name field, with Save and Cancel. Save hands the choice to
 * the caller, which dispatches SetPilot; nothing changes before that.
 */
export function pilotEditor(art: PilotArt, def: PilotDef, pilot: { readonly name: string; readonly portrait: string }, onSave: (name: string, portrait: string) => void, onCancel: () => void): HTMLElement {
  let portrait = pilot.portrait;
  const preview = h('div', { class: 'pilot-preview' }, pilotFace(art, portrait, def.portraits.indexOf(portrait), 'full'));
  const save = h('button', { type: 'button', id: 'pilot-save', class: 'primary', click: () => {
    const name = field.value();
    if (name !== null) onSave(name, portrait);
  } }, 'Save');
  const field = nameField(pilot.name, def.randomNames, (name) => {
    save.disabled = name === null;
  }, 'pilot-edit-name');
  const grid = portraitPicker(art, def.portraits, portrait, (id) => {
    portrait = id;
    preview.replaceChildren(pilotFace(art, id, def.portraits.indexOf(id), 'full'));
  });
  field.input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      save.click();
    }
  });
  return h('div', { class: 'pilot-editor', id: 'pilot-editor' }, h('div', { class: 'pilot-pick' }, preview, grid), field.el, h('div', { class: 'btns' }, h('button', { type: 'button', id: 'pilot-cancel', click: onCancel }, 'Cancel'), save));
}

/** One choice in a look picker (M8-ENDGAME U1): a title or decal, or None (id null); locked ones say why. */
export interface LookChoice {
  readonly id: string | null;
  readonly name: string;
  readonly locked: string | null;
  readonly current: boolean;
}

/**
 * The Pilot card's title or decal picker (M8-ENDGAME U1; plan §4.4): a radio group of 44 px rows, None first, locked
 * ones disabled with the pass's refusal under their name, and Done. A tap hands the choice to the caller, which
 * dispatches SetTitle or SetDecal (the command checks again); nothing changes before that.
 */
export function lookPicker(kind: 'title' | 'decal', label: string, choices: readonly LookChoice[], onPick: (id: string | null) => void, onDone: () => void): HTMLElement {
  const group = h(
    'div',
    { class: 'look-list', role: 'radiogroup', 'aria-label': label },
    ...choices.map((c) =>
      h(
        'button',
        { type: 'button', role: 'radio', class: `look-choice${c.locked ? ' locked' : ''}`, 'data-look': `${kind}:${c.id ?? 'none'}`, 'aria-checked': String(c.current), disabled: c.locked !== null, title: c.locked ?? '', click: () => onPick(c.id) },
        h('span', { class: 'look-mark', 'aria-hidden': 'true' }, c.current ? '●' : c.locked ? '×' : '○'),
        h('span', { class: 'look-name' }, c.name, c.locked ? h('small', { class: 'warn' }, c.locked) : null),
      ),
    ),
  );
  return h('div', { class: 'pilot-looks', id: `pilot-${kind}-picker` }, h('div', { class: 'pilot-label' }, label), group, h('div', { class: 'btns' }, h('button', { type: 'button', id: `pilot-${kind}-done`, click: onDone }, 'Done')));
}
