import type { SaveSummary } from '../application/save-summary.ts';
import { h } from './dom.ts';
import type { SoundSettings } from './panels.ts';

/**
 * The title screen's menu and its sheets (ticket M5-INTRO-01): Continue with
 * the save's summary, New game, Settings, the story again, Credits. DOM only;
 * every action is a callback the app wires to the same paths the pause menu
 * uses. Text is set with textContent (dom.ts), never innerHTML.
 */

export interface TitleSettings {
  readonly sound: () => SoundSettings;
  readonly setSound: (s: SoundSettings) => void;
  readonly textSize: () => string;
  readonly nextTextSize: () => void;
  readonly reducedMotion: () => boolean;
  readonly toggleReducedMotion: () => void;
  readonly isMirrored: () => boolean;
  readonly toggleMirror: () => void;
}

export interface TitleActions {
  readonly onContinue: () => void;
  /** New game chosen (after the confirmation when a save exists). */
  readonly onNewGame: () => void;
  readonly onStory: () => void;
}

export interface CreditsInfo {
  readonly version: string;
  /** Bespoke scene images compiled into this build, and how many came from PixelLab. */
  readonly scenes: number;
  readonly pixellabScenes: number;
  readonly portraits: number;
  readonly portraitCharacters: number;
  /** Portraits made with PixelLab assistance (marked in art/provenance). */
  readonly pixellabPortraits: number;
}

export type TitleSheet = 'none' | 'settings' | 'credits' | 'confirm';

export function menuView(summary: SaveSummary | null, notice: string | null, actions: TitleActions, open: (sheet: TitleSheet) => void): HTMLElement {
  const nav = h('nav', { id: 'title-menu', 'aria-label': 'Title menu' });
  if (summary) {
    nav.append(
      h(
        'button',
        { type: 'button', id: 'title-continue', class: 'title-main primary', click: actions.onContinue },
        h('span', { class: 'title-label' }, 'Continue'),
        h('span', { class: 'title-sub' }, `${summary.ship} · ${summary.credits}`),
        h('span', { class: 'title-sub' }, `${summary.mission ?? `Chapter ${summary.chapter}`} · ${summary.location}`),
        h('span', { class: 'title-sub dim' }, `Played ${summary.playTime}${summary.saved ? ` · ${summary.saved}` : ''}`),
      ),
      h('button', { type: 'button', id: 'title-new', class: 'title-main', click: () => open('confirm') }, h('span', { class: 'title-label' }, 'New game')),
    );
  } else {
    nav.append(h('button', { type: 'button', id: 'title-new', class: 'title-main primary', click: actions.onNewGame }, h('span', { class: 'title-label' }, 'New game'), h('span', { class: 'title-sub' }, 'A worn Kestrel and a void contract')));
  }
  nav.append(
    h(
      'div',
      { class: 'title-row' },
      h('button', { type: 'button', id: 'title-settings', click: () => open('settings') }, 'Settings'),
      h('button', { type: 'button', id: 'title-story', click: actions.onStory, 'aria-label': 'Watch the story intro again' }, 'Story'),
      h('button', { type: 'button', id: 'title-credits', click: () => open('credits') }, 'Credits'),
    ),
  );
  if (notice) nav.append(h('p', { class: 'note warn', id: 'title-notice' }, notice));
  return nav;
}

export function confirmSheet(summary: SaveSummary, onNewGame: () => void, close: () => void): HTMLElement {
  const body = h(
    'div',
    { class: 'body' },
    h('p', {}, 'Start over from the beginning?'),
    h('p', { class: 'note warn' }, `Your save (${summary.ship}, ${summary.credits}, ${summary.mission ?? `chapter ${summary.chapter}`}, played ${summary.playTime}) is replaced when the new game begins, after the story intro. Until then it stays as it is.`),
    h('button', { type: 'button', id: 'title-new-confirm', class: 'primary', click: onNewGame }, 'Start a new game'),
    h('button', { type: 'button', id: 'title-confirm-back', click: close }, 'Keep my save'),
  );
  return h('section', { class: 'sheet', 'aria-label': 'New game' }, h('header', {}, h('h2', {}, 'New game'), h('button', { type: 'button', id: 'title-new-back', click: close }, 'Back')), body);
}

export function settingsSheet(settings: TitleSettings, onStory: () => void, rerender: () => void, close: () => void): HTMLElement {
  const s = settings.sound();
  const slider = (key: 'music' | 'effects' | 'ambience' | 'dialogue', label: string): HTMLElement => {
    const input = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(s[key] * 100)), id: `title-vol-${key}`, 'aria-label': `${label} volume` }) as HTMLInputElement;
    const value = h('span', { class: 'sub' }, `${Math.round(s[key] * 100)}%`);
    input.addEventListener('input', () => {
      settings.setSound({ ...settings.sound(), [key]: Number(input.value) / 100 });
      value.textContent = `${input.value}%`;
    });
    return h('div', { class: 'row volume' }, h('label', { class: 'grow', for: `title-vol-${key}` }, label), input, value);
  };
  const body = h(
    'div',
    { class: 'body' },
    h('button', { type: 'button', id: 'title-mute', 'aria-pressed': String(s.muted), click: () => { settings.setSound({ ...settings.sound(), muted: !settings.sound().muted }); rerender(); } }, s.muted ? 'Sound is off: tap to turn on' : 'Mute all sound'),
    h('div', { class: 'slot' }, slider('music', 'Music'), slider('effects', 'Effects'), slider('ambience', 'Ambience'), slider('dialogue', 'Alien chatter')),
    h('button', { type: 'button', id: 'title-text-size', click: () => { settings.nextTextSize(); rerender(); } }, `Text size: ${settings.textSize()}`),
    h('button', { type: 'button', id: 'title-motion', 'aria-pressed': String(settings.reducedMotion()), click: () => { settings.toggleReducedMotion(); rerender(); } }, settings.reducedMotion() ? 'Reduce motion: on (no shake, flashes or pans)' : 'Reduce motion: off'),
    h('button', { type: 'button', id: 'title-controls', 'aria-pressed': String(settings.isMirrored()), click: () => { settings.toggleMirror(); rerender(); } }, `Controls: stick on the ${settings.isMirrored() ? 'right' : 'left'}`),
    h('button', { type: 'button', id: 'title-settings-story', click: onStory }, 'Watch the story intro again'),
    h('p', { class: 'note' }, 'Settings are kept on this device. The same settings are in the pause menu during play.'),
  );
  return h('section', { class: 'sheet', 'aria-label': 'Settings' }, h('header', {}, h('h2', {}, 'Settings'), h('button', { type: 'button', id: 'title-settings-back', click: close }, 'Back')), body);
}

export function creditsSheet(info: CreditsInfo, close: () => void): HTMLElement {
  const line = (head: string, text: string): HTMLElement => h('div', { class: 'row wrap' }, h('div', { class: 'grow' }, h('div', { class: 'credit-head' }, head), h('div', { class: 'sub' }, text)));
  const scenes =
    info.scenes === 0
      ? 'Story scenes are composed live from the game’s own sprites and backgrounds.'
      : `${info.scenes} story scene image${info.scenes === 1 ? '' : 's'}${info.pixellabScenes > 0 ? `, ${info.pixellabScenes} made with PixelLab assistance and marked as such` : ''}; candidate art, not yet approved.`;
  const body = h(
    'div',
    { class: 'body' },
    h('p', { class: 'note' }, `BELTBORN ${info.version} · prototype build. Offline: no accounts, no ads, nothing sent anywhere.`),
    h(
      'div',
      { class: 'slot' },
      line('Design, code and writing', 'The BELTBORN project, built with Claude Code (AI-assisted development) under the owner’s direction.'),
      line('Pixel art', info.portraits + info.pixellabScenes > 0 ? 'Ships, stations, rocks and skies: candidate art authored as tracked recipes in the project’s own pipeline. Portraits and story scenes: PixelLab-assisted candidates, cleaned and recorded one by one. Nothing here is final until the owner approves it.' : 'Candidate art authored as tracked recipes in the project’s own pipeline. Nothing here is final until the owner approves it.'),
      line('Story scenes', scenes),
      line('Portraits', info.portraits === 0 ? 'Placeholders until the portrait set is approved.' : `${info.portraits} candidate portrait image${info.portraits === 1 ? '' : 's'} of ${info.portraitCharacters} character${info.portraitCharacters === 1 ? '' : 's'}, expressions included${info.pixellabPortraits > 0 ? `, ${info.pixellabPortraits === info.portraits ? 'all' : info.pixellabPortraits} made with PixelLab assistance and marked as such in the art provenance records` : ''}; not yet approved.`),
      line('Music and sound', 'Prototype synthesis played live by the game: Beltborn Title, Small Kindnesses and the regional themes. The final score comes from an owner-approved source.'),
      line('Engine', 'Phaser 3.90 (MIT licence), TypeScript, Vite. Text in the system monospace font.'),
    ),
  );
  return h('section', { class: 'sheet', 'aria-label': 'Credits' }, h('header', {}, h('h2', {}, 'Credits'), h('button', { type: 'button', id: 'title-credits-back', click: close }, 'Back')), body);
}
