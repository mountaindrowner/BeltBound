import { h } from './dom.ts';
import { FIRE_MODE_WORDS } from '../application/aim-views.ts';
import { codeLabel, DEFAULT_BINDINGS, FIRE_ACTIONS, rebind, unbind, type AimMode, type FireAction, type FireBindings } from '../application/bindings.ts';
import type { SoundSettings } from './panels.ts';
import { ico, type IconName } from './sheet.ts';
import { COMBAT_STYLES, STYLE_WORDS, styleLine, styleOption, type CombatStyle } from '../application/combat-styles.ts';
import { CHATTER_LEVELS, CHATTER_WORDS, type ChatterLevel } from '../application/ambience.ts';

/** The device settings the ship menu and the title screen share (sound, text size, mirror, motion, screen effects). */
export interface DeviceSettings {
  readonly sound: () => SoundSettings;
  readonly setSound: (s: SoundSettings) => void;
  readonly textSize: () => string;
  readonly nextTextSize: () => void;
  readonly reducedMotion: () => boolean;
  readonly toggleReducedMotion: () => void;
  readonly isMirrored: () => boolean;
  readonly toggleMirror: () => void;
  /** The cockpit monitor's scanlines, curvature, flicker and glow (M6-UI-CRT-01); the bezel and colours stay. */
  readonly screenEffects: () => boolean;
  readonly toggleScreenEffects: () => void;
  /** Aim and fire controls (M7-COMBAT-ACTIVE); the Aim row on every device (M7-COMBAT-HANDSON), bindings with a mouse. */
  readonly controls?: ControlSettings;
  /** The Haptics switch (M7-PHYS-02-HAPTICS): its own device setting, never tied to Reduce motion. */
  readonly haptics?: HapticsSettings;
  /** Ambient chatter (M7-WORLD-02): Off, Fewer or Normal; overheard talk and radio captions, never anything required. */
  readonly chatter?: ChatterSettings;
  /** Damage numbers over hits (M7-COMBAT-OOMPH): on unless turned off on this device. */
  readonly damageNumbers?: DamageNumberSettings;
}

/** The Damage numbers switch, kept in the browser's settings store by the app (never in the save). */
export interface DamageNumberSettings {
  readonly on: () => boolean;
  readonly toggle: () => void;
}

/** The Damage numbers row's words (the owner's own words, 2026-12-13). */
export const DAMAGE_NUMBERS_ROW = 'Damage numbers';

/** The Ambient chatter setting, kept in the browser's settings store by the app (never in the save). */
export interface ChatterSettings {
  readonly level: () => ChatterLevel;
  readonly set: (level: ChatterLevel) => void;
}

/** The Ambient chatter row's words (narrative pass `narrative/passes/2026-12-12-dock-nine-living-words.md`). */
export const CHATTER_ROW = 'Ambient chatter';

/** The Haptics switch, kept in the browser's settings store by the app (never in the save). */
export interface HapticsSettings {
  /** This device can tap at all (false: the row says so and has no switch; every iPhone browser today). */
  readonly available: () => boolean;
  readonly on: () => boolean;
  readonly toggle: () => void;
}

/** The Haptics row's words (narrative pass `narrative/passes/2026-12-12-haptics-words.md`). */
export const HAPTICS_WORDS = { row: 'Haptics', unavailable: 'Not on this device' } as const;

/** The Controls section: the aim mode and the fire bindings, kept in the browser's settings store by the app. */
export interface ControlSettings {
  /** The section shows at all. */
  readonly available: () => boolean;
  /** A mouse is there to aim with: the fire bindings show (phones and tablets see only the Aim row). */
  readonly mouse: () => boolean;
  readonly aimMode: () => AimMode;
  readonly toggleAimMode: () => void;
  /** The combat style (M7-COMBAT-STYLES, src/application/combat-styles.ts): a device setting, applied with Hands-on. */
  readonly style: () => CombatStyle;
  readonly setStyle: (style: CombatStyle) => void;
  readonly bindings: () => FireBindings;
  readonly setBindings: (b: FireBindings) => void;
}

/** The fire actions' names in the list. */
export const FIRE_ACTION_LABELS: Readonly<Record<FireAction, string>> = { 'fire-left': 'Main gun', 'fire-right': 'Second main gun', 'fire-all': 'All main guns', 'fire-missiles': 'Missiles' };

/** A binding slot waiting for its key or button (one at a time, across both settings screens), and the last refusal. */
let listening: { readonly action: FireAction; readonly slot: 0 | 1 } | null = null;
let refusal: string | null = null;
let stopListening: (() => void) | null = null;

/**
 * Wait for the next key or mouse button and give it to `done` (null: cancelled with Escape). The press is swallowed so
 * it reaches neither the game nor the menu, and a right click opens no browser menu.
 */
function listenOnce(done: (code: string | null) => void): () => void {
  const finish = (code: string | null): void => {
    stop();
    done(code);
  };
  const key = (e: KeyboardEvent): void => {
    e.preventDefault();
    e.stopImmediatePropagation();
    finish(e.code === 'Escape' ? null : e.code);
  };
  const press = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    finish(`Mouse${e.button}`);
  };
  const quiet = (e: Event): void => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const stop = (): void => {
    window.removeEventListener('keydown', key, true);
    window.removeEventListener('pointerdown', press, true);
    // The click and the menu that follow the press are swallowed a moment longer.
    setTimeout(() => {
      window.removeEventListener('click', quiet, true);
      window.removeEventListener('auxclick', quiet, true);
      window.removeEventListener('contextmenu', quiet, true);
    }, 0);
  };
  window.addEventListener('keydown', key, true);
  window.addEventListener('pointerdown', press, true);
  window.addEventListener('click', quiet, true);
  window.addEventListener('auxclick', quiet, true);
  window.addEventListener('contextmenu', quiet, true);
  return stop;
}

/**
 * The Controls section (M7-COMBAT-ACTIVE): Aim (All automatic, or Per gun since M7-COMBAT-FIREMODES: each gun on its own
 * fire mode) and one row per fire action with two slots each.
 */
function controlsSection(c: ControlSettings, id: (inGame: string, title: string) => string, rerender: () => void): HTMLElement[] {
  if (!c.available()) return [];
  const manual = c.aimMode() === 'manual';
  const mouse = c.mouse();
  const b = c.bindings();
  const slotButton = (action: FireAction, slot: 0 | 1): HTMLElement => {
    const code = b[action][slot];
    const waiting = listening?.action === action && listening.slot === slot;
    const label = waiting ? 'Press a key or button…' : code === null ? 'Not set' : codeLabel(code);
    return h('button', {
      type: 'button',
      id: id(`bind-${action}-${slot}`, `title-bind-${action}-${slot}`),
      class: `bind${waiting ? ' on' : ''}${code === null ? ' empty' : ''}`,
      'aria-label': `${FIRE_ACTION_LABELS[action]}, ${slot === 0 ? 'first' : 'second'} control: ${label}`,
      click: () => {
        stopListening?.();
        refusal = null;
        listening = { action, slot };
        stopListening = listenOnce((pressed) => {
          stopListening = null;
          listening = null;
          if (pressed === 'Backspace' || pressed === 'Delete') c.setBindings(unbind(c.bindings(), action, slot));
          else if (pressed !== null) {
            const next = rebind(c.bindings(), action, slot, pressed);
            if (next === null) refusal = `${codeLabel(pressed)} already flies the ship. Pick another.`;
            else c.setBindings(next);
          }
          rerender();
        });
        rerender();
      },
    }, label);
  };
  const rows: HTMLElement[] = [
    h('div', { class: 'set-row wide set-head' }, h('span', { class: 'set-name' }, ico('attack'), 'Controls')),
    h(
      'div',
      { class: 'set-row' },
      h('span', { class: 'set-name' }, ico('lock'), 'Aim'),
      h('button', { type: 'button', id: id('btn-aim-mode', 'title-aim-mode'), class: 'toggle', role: 'switch', 'aria-checked': String(manual), 'aria-pressed': String(manual), 'aria-label': `Aim: ${manual ? FIRE_MODE_WORDS.aimPerGun : FIRE_MODE_WORDS.aimAll}`, click: () => { c.toggleAimMode(); rerender(); } }, h('i', {}), h('span', {}, manual ? FIRE_MODE_WORDS.aimPerGun : FIRE_MODE_WORDS.aimAll)),
    ),
    h('div', { class: 'set-row set-note' }, h('span', { class: 'sub' }, manual ? (mouse ? FIRE_MODE_WORDS.aimPerGunNote : FIRE_MODE_WORDS.aimPerGunNoteTouch) : FIRE_MODE_WORDS.aimAllNote)),
    styleRow(c, id, manual, rerender),
    h('div', { class: 'set-row set-note' }, h('span', { class: 'sub', id: id('combat-style-line', 'title-combat-style-line') }, manual ? styleLine(c.style(), mouse) : STYLE_WORDS.needsHandsOn)),
  ];
  if (!mouse) return rows;
  rows.push(
    ...FIRE_ACTIONS.map((a) => h('div', { class: `set-row bind-row${manual ? '' : ' idle'}` }, h('span', { class: 'set-name' }, FIRE_ACTION_LABELS[a]), slotButton(a, 0), slotButton(a, 1))),
    h(
      'div',
      { class: 'set-row wide set-note' },
      h('span', { class: refusal ? 'warn' : 'sub' }, refusal ?? 'Nose guns fire with either side. Click a control, then press a key or button. Backspace clears it.'),
      h('button', { type: 'button', id: id('btn-bind-reset', 'title-bind-reset'), class: 'bind', click: () => { c.setBindings(DEFAULT_BINDINGS); refusal = null; rerender(); } }, 'Reset'),
    ),
  );
  return rows;
}

/** The combat style picker (M7-COMBAT-STYLES): one select, the style's line under it. */
function styleRow(c: ControlSettings, id: (inGame: string, title: string) => string, manual: boolean, rerender: () => void): HTMLElement {
  const selectId = id('combat-style', 'title-combat-style');
  const s = h('select', { id: selectId, 'aria-label': STYLE_WORDS.row, class: manual ? 'style-pick' : 'style-pick idle' }) as HTMLSelectElement;
  for (const style of COMBAT_STYLES) s.append(h('option', { value: style }, styleOption(style)));
  s.value = c.style();
  s.addEventListener('change', () => {
    c.setStyle(s.value as CombatStyle);
    rerender();
  });
  return h('div', { class: 'set-row' }, h('label', { class: 'set-name', for: selectId }, ico('attack'), STYLE_WORDS.row), s);
}

/** The Haptics row: the switch where the device can tap, else the row says it cannot (no dead switch). */
function hapticsRow(hp: HapticsSettings, id: (inGame: string, title: string) => string, toggle: (elId: string, label: string, iconName: IconName, on: boolean, act: () => void) => HTMLElement): HTMLElement {
  const elId = id('btn-haptics', 'title-haptics');
  if (!hp.available()) return h('div', { class: 'set-row' }, h('span', { class: 'set-name' }, ico('ring'), HAPTICS_WORDS.row), h('span', { class: 'sub', id: elId }, HAPTICS_WORDS.unavailable));
  return toggle(elId, HAPTICS_WORDS.row, 'ring', hp.on(), () => hp.toggle());
}

/** The Ambient chatter row: three choices in one segmented control, like Text size but each one tappable. */
function chatterRow(c: ChatterSettings, id: (inGame: string, title: string) => string, rerender: () => void): HTMLElement {
  const now = c.level();
  return h(
    'div',
    { class: 'set-row' },
    h('span', { class: 'set-name' }, ico('talk'), CHATTER_ROW),
    h(
      'div',
      { class: 'seg-pick', role: 'radiogroup', 'aria-label': CHATTER_ROW, id: id('chatter', 'title-chatter') },
      ...CHATTER_LEVELS.map((level) => h('button', { type: 'button', role: 'radio', class: level === now ? 'on' : '', 'aria-checked': String(level === now), 'data-chatter': level, click: () => { c.set(level); rerender(); } }, CHATTER_WORDS[level])),
    ),
  );
}

const TEXT_SIZES = ['Normal', 'Large', 'Largest'] as const;

/**
 * One settings page for the ship menu and the title screen (M5-UI-02): a row per setting with an icon, its name and
 * its control. `scope` keeps each screen's element ids ("btn": the ship menu; "title": the title screen).
 */
export function settingsBody(s: DeviceSettings, scope: 'btn' | 'title', rerender: () => void): HTMLElement {
  const id = (inGame: string, title: string): string => (scope === 'btn' ? inGame : title);
  const sound = s.sound();
  const slider = (key: 'music' | 'effects' | 'ambience' | 'dialogue' | 'voice', label: string, iconName: IconName): HTMLElement => {
    const inputId = id(`vol-${key}`, `title-vol-${key}`);
    const input = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(sound[key] * 100)), id: inputId, 'aria-label': `${label} volume` }) as HTMLInputElement;
    const value = h('span', { class: 'set-value' }, `${Math.round(sound[key] * 100)}%`);
    input.addEventListener('input', () => {
      s.setSound({ ...s.sound(), [key]: Number(input.value) / 100 });
      value.textContent = `${input.value}%`;
    });
    return h('div', { class: 'set-row' }, h('label', { class: 'set-name', for: inputId }, ico(iconName), label), input, value);
  };
  const toggle = (elId: string, label: string, iconName: IconName, on: boolean, act: () => void, words: readonly [string, string] = ['On', 'Off']): HTMLElement =>
    h('div', { class: 'set-row' }, h('span', { class: 'set-name' }, ico(iconName), label), h('button', { type: 'button', id: elId, class: 'toggle', role: 'switch', 'aria-checked': String(on), 'aria-pressed': String(on), 'aria-label': label, click: () => { act(); rerender(); } }, h('i', {}), h('span', {}, on ? words[0] : words[1])));
  const size = s.textSize();
  return h(
    'div',
    { class: 'set-grid' },
    toggle(id('btn-mute', 'title-mute'), 'Sound', 'sound', !sound.muted, () => s.setSound({ ...s.sound(), muted: !s.sound().muted }), ['On', 'Muted']),
    slider('music', 'Music', 'sound'),
    slider('effects', 'Effects', 'sound'),
    slider('ambience', 'Ambience', 'sound'),
    slider('dialogue', 'Alien chatter', 'talk'),
    ...(s.chatter ? [chatterRow(s.chatter, id, rerender)] : []),
    // M5-VOICE-01: the translator reads alien lines aloud; since M5-VOICE-03 every line is voiced. Subtitles carry every line with it off.
    toggle(id('btn-voices', 'title-voices'), 'Voiced lines', 'language', sound.voices, () => s.setSound({ ...s.sound(), voices: !s.sound().voices })),
    slider('voice', 'Voices', 'language'),
    h(
      'div',
      { class: 'set-row' },
      h('span', { class: 'set-name' }, ico('textsize'), 'Text size'),
      h('button', { type: 'button', id: id('btn-text-size', 'title-text-size'), class: 'seg-cycle', 'aria-label': `Text size: ${size} (tap for the next size)`, click: () => { s.nextTextSize(); rerender(); } }, ...TEXT_SIZES.map((t) => h('span', { class: t === size ? 'on' : '' }, t === 'Normal' ? 'A' : t === 'Large' ? 'A+' : 'A++'))),
      h('span', { class: 'set-value' }, size),
    ),
    toggle(id('btn-mirror', 'title-controls'), 'Mirror controls', 'mirror', s.isMirrored(), () => s.toggleMirror(), ['Stick right', 'Stick left']),
    toggle(id('btn-motion', 'title-motion'), 'Reduce motion', 'motion', s.reducedMotion(), () => s.toggleReducedMotion()),
    toggle(id('btn-screen-fx', 'title-screen-fx'), 'Screen effects', 'scan', s.screenEffects(), () => s.toggleScreenEffects()),
    ...(s.damageNumbers ? [toggle(id('btn-damage-numbers', 'title-damage-numbers'), DAMAGE_NUMBERS_ROW, 'attack', s.damageNumbers.on(), () => s.damageNumbers!.toggle())] : []),
    ...(s.haptics ? [hapticsRow(s.haptics, id, toggle)] : []),
    ...(s.controls ? controlsSection(s.controls, id, rerender) : []),
  );
}
