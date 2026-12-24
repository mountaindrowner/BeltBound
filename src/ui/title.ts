import type { SaveSummary } from '../application/save-summary.ts';
import { TESTER_WORDS } from '../application/tester-views.ts';
import { h } from './dom.ts';
import type { SoundSettings } from './panels.ts';
import { settingsBody, type ChatterSettings, type ControlSettings, type DamageNumberSettings, type HapticsSettings } from './settings.ts';
import { btn, frame, ico } from './sheet.ts';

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
  readonly screenEffects: () => boolean;
  readonly toggleScreenEffects: () => void;
  /** Aim and fire controls (M7-COMBAT-ACTIVE, src/ui/settings.ts). */
  readonly controls?: ControlSettings;
  /** The Haptics switch (M7-PHYS-02-HAPTICS, src/ui/settings.ts). */
  readonly haptics?: HapticsSettings;
  /** Ambient chatter (M7-WORLD-02, src/ui/settings.ts). */
  readonly chatter?: ChatterSettings;
  /** Damage numbers (M7-COMBAT-OOMPH, src/ui/settings.ts). */
  readonly damageNumbers?: DamageNumberSettings;
}

export interface TitleActions {
  readonly onContinue: () => void;
  /** New game chosen (after the confirmation when a save exists). */
  readonly onNewGame: () => void;
  readonly onStory: () => void;
  /** The combat tester (owner, 2026-12-08), when this build shows it (src/app/build-flags.ts). */
  readonly onTester?: (() => void) | undefined;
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

export type TitleSheet = 'none' | 'settings' | 'credits' | 'confirm' | 'tester';

export function menuView(summary: SaveSummary | null, notice: string | null, actions: TitleActions, open: (sheet: TitleSheet) => void, face: (portrait: string) => HTMLElement): HTMLElement {
  const nav = h('nav', { id: 'title-menu', 'aria-label': 'Title menu' });
  if (summary) {
    nav.append(
      h(
        'button',
        { type: 'button', id: 'title-continue', class: 'title-main primary with-pilot', click: actions.onContinue },
        h('span', { class: 'title-face', 'aria-hidden': 'true' }, face(summary.pilot.portrait)),
        h('span', { class: 'title-label' }, 'Continue'),
        h('span', { class: 'title-sub title-pilot' }, summary.pilot.title === null ? summary.pilot.name : `${summary.pilot.name} · ${summary.pilot.title}`),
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
  if (actions.onTester) nav.append(h('div', { class: 'title-row' }, h('button', { type: 'button', id: 'title-tester', class: 'title-tester', click: actions.onTester }, TESTER_WORDS.menu)));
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

/** Settings from the title screen: the ship menu's own Settings page (M5-UI-02) in the shared frame, plus the story. */
export function settingsSheet(settings: TitleSettings, onStory: () => void, rerender: () => void, close: () => void): HTMLElement {
  const body = h(
    'div',
    { class: 'settings scroll' },
    settingsBody(settings, 'title', rerender),
    h('div', { class: 'set-grid' }, h('div', { class: 'set-row' }, h('span', { class: 'set-name' }, ico('journal'), 'Story'), btn('Watch again', 'journal', onStory, { id: 'title-settings-story', 'aria-label': 'Watch the story intro again' }))),
    h('p', { class: 'note' }, 'Settings are kept on this device. The same settings are in the ship menu during play.'),
  );
  return frame({ label: 'Settings', lead: { id: 'title-settings-back', icon: 'back', label: 'Back', onClick: close }, title: { icon: 'settings', text: 'Settings' }, body, className: 'title-settings' });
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
      line('Voices', 'Synthetic voices, not a person’s: Kokoro-82M by hexgrad (Apache-2.0; its training data includes Koniwa audio, CC BY 3.0, and SIWIS audio, CC BY 4.0) and eSpeak NG, rendered once while the game was made. Alien lines come through the translator’s own warble, human lines over a light radio hiss, PIP over the ship’s intercom. Candidate audio, not yet approved.'),
      line('Engine', 'Phaser 3.90 (MIT licence), TypeScript, Vite. Text in the system monospace font.'),
    ),
  );
  return h('section', { class: 'sheet', 'aria-label': 'Credits' }, h('header', {}, h('h2', {}, 'Credits'), h('button', { type: 'button', id: 'title-credits-back', click: close }, 'Back')), body);
}
