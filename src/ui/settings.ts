import { h } from './dom.ts';
import type { SoundSettings } from './panels.ts';
import { ico, type IconName } from './sheet.ts';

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
  );
}
