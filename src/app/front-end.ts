import type { SaveSummary } from '../application/save-summary.ts';
import type { Content } from '../domain/content-types.ts';
import type { AssetRegistry } from '../render/asset-registry.ts';
import { loadCinematicAssets, PixelCanvas, type CinematicAssets } from '../render/cinematic.ts';
import { drawBeat, drawTitle, type Callout, type ReachChart } from '../render/intro-scenes.ts';
import { afterStory, pilotNext, type PilotAction, type PilotStep } from '../render/pilot-script.ts';
import { BOOT_MS, FADE_IN_MS, INTRO_BEATS, captionsOf, introSkip, introTap, introTick, introView, startIntro, textStartMs, type IntroState } from '../render/intro-script.ts';
import { drawWordmark, WORDMARK_H, WORDMARK_W } from '../render/wordmark.ts';
import { h } from '../ui/dom.ts';
import { PC_LARGE, PC_XL } from '../ui/sheet.ts';
import { nameField, pilotFace, portraitPicker, type PilotArt } from '../ui/pilot.ts';
import { withPilotName } from '../domain/pilot.ts';
import { confirmSheet, creditsSheet, menuView, settingsSheet, type TitleSettings, type TitleSheet } from '../ui/title.ts';
import type { AudioDirector } from './audio-director.ts';
import { testerSheet, type TesterSheetHost } from '../ui/tester.ts';

/**
 * The front end (ticket M5-INTRO-01): a short boot beat, the title screen and
 * its menu, and the story intro, drawn on their own pixel canvas over the game.
 * While any of it is up the game loop sleeps (the host stops Phaser), so no
 * simulation runs behind it; the intro changes nothing, and a new game only
 * replaces the save at the hand-off, through the same path as the pause
 * menu's New game. Presentation and navigation only.
 */

export interface FrontEndHost {
  readonly content: Content;
  readonly registry: AssetRegistry;
  readonly audio: AudioDirector;
  readonly audioRunning: () => boolean;
  readonly settings: TitleSettings;
  /** The save on this device, or null for a first launch. */
  readonly summary: () => SaveSummary | null;
  /** A problem with the save to mention on the title (a damaged slot was skipped), or null. */
  readonly notice: () => string | null;
  readonly version: string;
  /** Replace the current game with a fresh one flown by this pilot (and save it). Called at the intro's hand-off. */
  readonly newGame: (pilot: { readonly name: string; readonly portrait: string }) => void;
  /** Pilot faces by portrait id (the picker and Continue; M6-PILOT-01). */
  readonly faces: PilotArt;
  /** Give the screen to the game: wake the loop and let input, sound and saves run. */
  readonly enterGame: () => void;
  /** PIP says this line aloud if it is voiced (M6-VOICE-PIP-01), cutting his last; null stops his last. */
  readonly pipSay?: (text: string | null) => void;
  /**
   * The combat tester (owner, 2026-12-08), when the build shows it: its setup sheet's draft and aim, and `start`, which
   * opens the fight (the reason when refused). The fight takes the screen like Continue, through `enterTester`.
   */
  readonly tester?: (Omit<TesterSheetHost, 'close' | 'cue' | 'content'> & { readonly enterTester: () => void }) | undefined;
}

type Mode = 'boot' | 'press' | 'menu' | 'intro' | 'pilot' | 'handoff' | 'off';
type Purpose = 'new' | 'replay';

const BOOT_BEAT_MS = 1900;
const HANDOFF_REVEAL_MS = 1200;
const HANDOFF_PLATE_MS = 4200;
/** The film plate's gaps (CSS px) below the picture and above the screen's bottom edge (M7-INTRO-LAYOUT). */
const FILM_GAP_TOP = 4;
const FILM_GAP_BOTTOM = 6;
/** The film plate's type shrinks to fit the band down to this share of the player's text size, never below. */
const PLATE_FLOOR = 0.75;
const TITLE_FADE_MS = 650;
const PIP_BOOT_LINES = ['MAIN BUS ········ OFFLINE', 'EMERGENCY POWER ······ ON', 'NAV ASSIST ········ PIP'];

export class FrontEnd {
  private readonly root: HTMLElement;
  private readonly canvasEl: HTMLCanvasElement;
  private readonly bootEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly pressEl: HTMLElement;
  private readonly menuHolder: HTMLElement;
  private readonly sheetEl: HTMLElement;
  private readonly versionEl: HTMLElement;
  private readonly wordmark: HTMLCanvasElement;
  private readonly wordmarkPixels: ImageData | null;
  private readonly introEl: HTMLElement;
  private readonly plate: HTMLElement;
  private readonly kicker: HTMLElement;
  private readonly typed: HTMLElement;
  private readonly rest: HTMLElement;
  private readonly live: HTMLElement;
  private readonly pips: HTMLElement;
  private readonly callouts: HTMLElement;
  private readonly stamp: HTMLElement;
  private readonly bootLines: HTMLElement;
  /** PIP's boot sequence after the story (M6-PILOT-01): his line on one side, the step's controls on the other. */
  private readonly pilotEl: HTMLElement;
  private readonly pilotSay: HTMLElement;
  private readonly pilotLive: HTMLElement;
  private readonly pilotControls: HTMLElement;
  private pilotStep: PilotStep = 'self-check';
  private pilotChoice = { name: '', portrait: '' };
  private host: FrontEndHost | null = null;
  private assets: CinematicAssets | null = null;
  private pixel: PixelCanvas | null = null;
  private chart: ReachChart = { systems: [], links: [] };
  private mode: Mode = 'off';
  private sheet: TitleSheet = 'none';
  private clock = 0;
  private last = 0;
  private raf = 0;
  private bootStarted = 0;
  private modeStarted = 0;
  private titleStarted = 0;
  private intro: IntroState | null = null;
  private purpose: Purpose = 'new';
  private shownBeat = -1;
  private shownChars = -1;
  private shownCaption = -1;
  private cuePlayed = -1;
  private chirped = -1;
  private handoffPlate = true;
  /** What the hand-off reveal dithers away: PIP's scene (after the story) or the title (Continue). */
  private handoffScene: 'pip' | 'title' = 'pip';
  /** Focus follows the menu only for keyboard players (no focus rings after a touch). */
  private keyboard = false;
  /** The screen and type size the film plate's type was last fitted for (M7-INTRO-LAYOUT). */
  private filmKey = '';

  constructor(stage: HTMLElement) {
    this.canvasEl = h('canvas', { id: 'front-canvas', 'aria-hidden': 'true' });
    this.bootEl = h('div', { id: 'front-boot', 'aria-hidden': 'true' }, h('div', { class: 'boot-rule' }), h('div', { class: 'boot-mark' }, 'A BELTBORN PROJECT'), h('div', { class: 'boot-rule' }));
    this.wordmark = h('canvas', { id: 'title-wordmark', role: 'img', 'aria-label': 'BELTBORN' });
    this.wordmark.width = WORDMARK_W;
    this.wordmark.height = WORDMARK_H;
    const wctx = this.wordmark.getContext('2d');
    this.wordmarkPixels = wctx ? wctx.createImageData(WORDMARK_W, WORDMARK_H) : null;
    this.pressEl = h('button', { type: 'button', id: 'title-press', class: 'title-press' }, 'Tap to start');
    this.menuHolder = h('div', { id: 'title-menu-holder' });
    this.titleEl = h('div', { id: 'front-title' }, h('h1', { class: 'sr-only' }, 'BELTBORN'), this.wordmark, h('div', { class: 'title-tagline' }, 'The Vesper Reach'), this.pressEl, this.menuHolder);
    this.sheetEl = h('div', { id: 'front-sheet', class: 'panel menu', hidden: true });
    this.versionEl = h('div', { id: 'front-version' });
    this.kicker = h('div', { class: 'intro-kicker' });
    this.typed = h('span', { 'aria-hidden': 'true' });
    this.rest = h('span', { class: 'intro-rest', 'aria-hidden': 'true' });
    this.live = h('p', { class: 'sr-only', 'aria-live': 'polite' });
    this.plate = h('div', { id: 'intro-plate' }, this.kicker, h('p', { class: 'intro-text' }, this.typed, this.rest), this.live);
    this.pips = h('div', { id: 'intro-pips', 'aria-hidden': 'true' }, ...INTRO_BEATS.map(() => h('span', {})));
    this.callouts = h('div', { id: 'intro-callouts', 'aria-hidden': 'true' });
    this.stamp = h('div', { id: 'intro-stamp', hidden: true }, h('div', { class: 'stamp-from' }, 'Calloway Survey & Freight'), h('div', { class: 'stamp-word' }, 'Contract void'), h('div', { class: 'stamp-from' }, 'Company dissolved · assets in transit revert to the operator'));
    this.bootLines = h('div', { id: 'intro-boot', 'aria-hidden': 'true' });
    const skip = h('button', { type: 'button', id: 'intro-skip', 'aria-label': 'Skip the story intro' }, 'Skip ›');
    skip.addEventListener('click', (e) => {
      e.stopPropagation();
      this.skipIntro();
    });
    this.pilotSay = h('p', { class: 'pilot-say', 'aria-hidden': 'true' });
    this.pilotLive = h('p', { class: 'sr-only', 'aria-live': 'polite' });
    this.pilotControls = h('div', { class: 'pilot-controls' });
    this.pilotEl = h('section', { id: 'pilot', hidden: true, 'aria-label': 'Pilot record' }, h('div', { class: 'pilot-text' }, h('div', { class: 'intro-kicker speaker' }, 'PIP'), this.pilotSay, this.pilotLive), this.pilotControls);
    this.introEl = h('div', { id: 'intro', hidden: true }, this.callouts, this.stamp, this.bootLines, this.pips, this.plate, this.pilotEl, skip);
    this.root = h('div', { id: 'front', hidden: true }, this.canvasEl, this.bootEl, this.titleEl, this.versionEl, this.introEl, this.sheetEl);
    stage.append(this.root);
    this.root.addEventListener('click', (e) => this.onTap(e));
    window.addEventListener('pointerdown', () => {
      this.keyboard = false;
    }, { capture: true, passive: true });
    window.addEventListener('keydown', (e) => {
      this.keyboard = true;
      if (!this.blocking || (e.code !== 'Enter' && e.code !== 'Space')) return;
      if (this.mode === 'press' || this.mode === 'intro' || this.mode === 'boot' || (this.mode === 'pilot' && this.pilotStep === 'self-check' && !(e.target instanceof HTMLButtonElement))) {
        e.preventDefault();
        this.onTap(null);
      }
    });
    window.addEventListener('resize', () => this.layout());
    // A phone keyboard over the name field: keep the field and its buttons in the part of the screen still visible.
    window.visualViewport?.addEventListener('resize', () => this.fitKeyboard());
    window.visualViewport?.addEventListener('scroll', () => this.fitKeyboard());
  }

  /** True while the title or the intro covers the game: the game must stay asleep and silent. */
  get blocking(): boolean {
    return this.mode === 'boot' || this.mode === 'press' || this.mode === 'menu' || this.mode === 'intro' || this.mode === 'pilot';
  }

  /** The boot beat, shown at once while the game loads behind it. */
  showBoot(): void {
    this.bootStarted = performance.now();
    this.setMode('boot');
    this.root.hidden = false;
    this.loop();
  }

  /** The game is loaded: draw from the registry and move on to the title when the boot beat is over. */
  async ready(host: FrontEndHost): Promise<void> {
    this.host = host;
    this.versionEl.textContent = `v${host.version} · prototype`;
    const systems = [...host.content.systems.values()];
    this.chart = { systems: systems.map((s) => ({ name: s.name, x: s.map.x, y: s.map.y, star: s.star, home: s.id === 'system.anchor' })), links: host.content.systemLinks.map(([a, b]) => [systems.findIndex((s) => s.id === a), systems.findIndex((s) => s.id === b)] as const).filter(([a, b]) => a >= 0 && b >= 0) };
    this.assets = await loadCinematicAssets(host.registry);
    this.pixel = new PixelCanvas(this.canvasEl, this.assets);
    this.layout();
    if (this.mode === 'boot' && performance.now() - this.bootStarted >= BOOT_BEAT_MS) this.toTitle();
  }

  /** Back to the title from the game (pause menu); the host has already put the game to sleep. */
  showTitle(): void {
    this.root.hidden = false;
    this.toTitle();
    this.loop();
  }

  /** Hardware back / Escape: close a sheet, skip the boot beat or the intro. True when handled. */
  back(): boolean {
    if (!this.blocking) return false;
    if (this.sheet !== 'none') {
      this.openSheet('none');
      return true;
    }
    if (this.mode === 'boot') this.endBoot();
    else if (this.mode === 'intro') this.skipIntro();
    else if (this.mode === 'pilot') this.pilotAct('back');
    return true;
  }

  // ------------------------------------------------------------ modes

  private setMode(mode: Mode): void {
    this.mode = mode;
    this.modeStarted = this.clock;
    this.root.className = `front ${mode}`;
    document.body.dataset['front'] = mode;
    this.bootEl.hidden = mode !== 'boot';
    this.titleEl.hidden = mode !== 'press' && mode !== 'menu';
    this.versionEl.hidden = mode !== 'press' && mode !== 'menu';
    this.pressEl.hidden = mode !== 'press';
    this.introEl.hidden = mode !== 'intro' && mode !== 'handoff' && mode !== 'pilot';
    this.pilotEl.hidden = mode !== 'pilot';
    if (mode !== 'pilot') this.root.classList.remove('kb-open');
    if (mode !== 'menu') this.openSheet('none', true);
    this.frame();
  }

  // ------------------------------------------------------------ the film frame (M7-INTRO-LAYOUT)

  /** True for an intro beat that shows a painting (the montage and slides 01 to 05, when their art is loaded). */
  private paintedBeat(index: number): boolean {
    const beat = INTRO_BEATS[index];
    return index < INTRO_BEATS.length - 1 && beat !== undefined && (this.assets?.scenes.has(beat.id) ?? false);
  }

  /**
   * A painted beat shows its whole painting above the text band (`filmFit`); everything else (the title, the PIP
   * hand-off, the live-drawn fallbacks, screens too short for the band) keeps the cover fit with the plate over the
   * scene. Called on every mode change, beat change and resize.
   */
  private frame(): void {
    this.pixel?.setFilm(this.mode === 'intro' && this.shownBeat >= 0 && this.paintedBeat(this.shownBeat));
    this.fitPlate();
  }

  /**
   * The plate in the band under the picture: as wide as the band allows (at least the picture, at most 1100 px), its
   * type fitted once per screen so the longest caption of a painted beat fits the band, from the player's text size
   * down to three quarters of it (so the text-size setting still counts). What still does not fit grows the band, and
   * the picture shrinks above it: the plate never covers the picture.
   */
  private fitPlate(): void {
    let film = this.mode === 'intro' ? (this.pixel?.film ?? null) : null;
    this.introEl.classList.toggle('film', film !== null);
    if (!film) {
      this.plate.style.removeProperty('top');
      for (const k of ['top', 'left', 'right']) this.pips.style.removeProperty(k);
      return;
    }
    const s = this.introEl.style;
    const gaps = FILM_GAP_TOP + FILM_GAP_BOTTOM;
    const base = parseFloat(getComputedStyle(this.introEl).fontSize) || 14;
    const key = `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio || 1}/${base}`;
    // Measured only while the plate is laid out (a hidden plate measures nothing). Owner, 2026-12-13 (iPhone): the
    // plate must never cover the picture. When the player's text does not fit the default band even at the smallest
    // type, the band grows to the plate's height and the picture shrinks above it.
    if (key !== this.filmKey && !this.plate.hidden && this.pixel) {
      this.filmKey = key;
      this.pixel.setFilmBand(0);
      const plain = this.pixel.film;
      if (plain) {
        s.setProperty('--film-pic-w', `${plain.pictureCss.width}px`);
        const room = plain.band.height - gaps;
        // The band is the plate's own height: taller than the default grows it, shorter centres picture and plate.
        this.pixel.setFilmBand(this.fitFilmType(base, room) + gaps);
      }
      film = this.pixel.film ?? film;
    }
    s.setProperty('--film-pic-w', `${film.pictureCss.width}px`);
    s.setProperty('--film-band-top', `${film.band.top}px`);
    const top = Math.round(Math.max(0, Math.min(film.band.top + FILM_GAP_TOP, window.innerHeight - FILM_GAP_BOTTOM - this.plate.offsetHeight)));
    this.plate.style.top = `${top}px`;
    // The progress dashes move off the picture's top-left corner onto the plate's kicker row, at its right end.
    const box = this.plate.getBoundingClientRect();
    const css = getComputedStyle(this.plate);
    const inset = (parseFloat(css.borderRightWidth) || 0) + (parseFloat(css.paddingRight) || 0);
    const kickerMid = (parseFloat(css.borderTopWidth) || 0) + this.kicker.offsetTop + this.kicker.offsetHeight / 2;
    this.pips.style.left = 'auto';
    this.pips.style.right = `${Math.round(window.innerWidth - box.right + inset)}px`;
    this.pips.style.top = `${Math.round(top + kickerMid - this.pips.offsetHeight / 2)}px`;
  }

  /**
   * The largest type (half-pixel steps, from `base` to three quarters of it) at which every caption of every painted
   * beat fits `room`. The plate is then held at the tallest caption's height, so the box keeps one size throughout.
   */
  private fitFilmType(base: number, room: number): number {
    const s = this.introEl.style;
    const floor = PLATE_FLOOR * base;
    // Line height eases from 1.45 at the full size to 1.25 at the floor.
    const set = (font: number): void => {
      const k = (font - floor) / (base - floor);
      s.setProperty('--film-font', `${font}px`);
      s.setProperty('--film-lh', (1.25 + 0.2 * Math.max(0, Math.min(1, k))).toFixed(3));
    };
    const keep = [this.kicker.textContent, this.typed.textContent, this.rest.textContent] as const;
    const painted = INTRO_BEATS.filter((_, i) => this.paintedBeat(i));
    s.removeProperty('--film-plate-h');
    let chosen = floor;
    let need = 0;
    for (let font = base; font >= floor - 1e-6; font -= 0.5) {
      set(font);
      let tallest = 0;
      for (const beat of painted) {
        this.kicker.textContent = beat.kicker;
        this.typed.textContent = '';
        for (const caption of captionsOf(beat.text)) {
          this.rest.textContent = caption;
          tallest = Math.max(tallest, this.plate.offsetHeight);
        }
      }
      need = tallest;
      if (tallest <= room) {
        chosen = font;
        break;
      }
    }
    set(chosen);
    s.setProperty('--film-plate-h', `${need}px`);
    [this.kicker.textContent, this.typed.textContent, this.rest.textContent] = keep;
    return need;
  }

  private endBoot(): void {
    if (this.host && this.pixel) this.toTitle();
    else this.bootStarted = -Infinity; // the title follows as soon as the game is ready
  }

  private toTitle(): void {
    const host = this.host;
    if (!host) return;
    const running = host.audioRunning();
    this.setMode(running ? 'menu' : 'press');
    this.titleStarted = this.clock;
    if (running) this.renderMenu();
    else this.menuHolder.replaceChildren();
    // Before the first tap this only chooses the theme; it starts with the audio.
    host.audio.frontEnd('title', running ? 'tension' : 'explore');
    this.layout();
  }

  private renderMenu(): void {
    const host = this.host!;
    const summary = host.summary();
    this.menuHolder.replaceChildren(
      menuView(
        summary,
        host.notice(),
        {
          onContinue: () => this.continueGame(),
          onNewGame: () => this.startIntro('new'),
          onStory: () => this.startIntro('replay'),
          onTester: host.tester ? () => this.openSheet('tester') : undefined,
        },
        (sheet) => this.openSheet(sheet),
        (portrait: string) => pilotFace(host.faces, portrait, host.content.pilot.portraits.indexOf(portrait), 'small'),
      ),
    );
  }

  private openSheet(sheet: TitleSheet, silent = false): void {
    const host = this.host;
    if (!silent && host && sheet !== this.sheet) host.audio.cue(sheet === 'none' ? 'ui.back' : 'ui.select');
    this.sheet = sheet;
    document.body.dataset['frontSheet'] = sheet;
    this.sheetEl.hidden = sheet === 'none';
    this.menuHolder.classList.toggle('behind', sheet !== 'none');
    if (sheet === 'none' || !host) {
      this.sheetEl.replaceChildren();
      return;
    }
    const close = (): void => this.openSheet('none');
    const rerender = (): void => this.openSheet(this.sheet, true);
    const summary = host.summary();
    // Foreground layers ("<id>.fg") and motion layers ("<id>.cut.*", "<id>.tint.*") belong to their scene and are not counted on their own.
    const scenes = [...(this.assets?.sceneInfo ?? [])].filter(([id]) => !id.endsWith('.fg') && !/\.(cut|tint)\./.test(id)).map(([, s]) => s);
    const tester = host.tester;
    this.sheetEl.replaceChildren(
      sheet === 'tester' && tester
        ? testerSheet({
            content: host.content,
            draft: tester.draft,
            setDraft: tester.setDraft,
            style: tester.style,
            setStyle: tester.setStyle,
            mouse: tester.mouse,
            cue: (name) => host.audio.cue(name),
            close,
            start: () => {
              const refused = tester.start();
              if (refused === null) this.enterTester();
              return refused;
            },
          })
        : sheet === 'settings'
        ? settingsSheet(host.settings, () => this.startIntro('replay'), rerender, close)
        : sheet === 'credits'
          ? creditsSheet({ version: host.version, scenes: scenes.length, pixellabScenes: scenes.filter((s) => /pixellab/i.test(s.source ?? '')).length, portraits: this.assets?.portraitCount ?? 0, portraitCharacters: this.assets?.portraitCharacters ?? 0, pixellabPortraits: this.assets?.pixellabPortraits ?? 0 }, close)
          : summary
            ? confirmSheet(summary, () => this.startIntro('new'), close)
            : h('div', {}),
    );
    if (this.keyboard) this.sheetEl.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }

  /** The tester's fight takes the screen (as Continue does): the title dithers away over it. */
  private enterTester(): void {
    const host = this.host!;
    host.audio.cue('ui.confirm');
    this.handoffPlate = false;
    this.handoffScene = 'title';
    this.setMode('handoff');
    this.plate.hidden = true;
    host.tester?.enterTester();
  }

  /** Back to the title from a tester fight, with its setup sheet open (the host has put the game to sleep). */
  showTester(): void {
    this.showTitle();
    if (this.mode === 'menu') this.openSheet('tester', true);
  }

  private continueGame(): void {
    const host = this.host!;
    host.audio.cue('ui.confirm');
    this.handoffPlate = false;
    this.handoffScene = 'title';
    this.setMode('handoff');
    this.plate.hidden = true;
    host.enterGame();
  }

  private startIntro(purpose: Purpose): void {
    const host = this.host!;
    host.audio.cue('ui.confirm');
    this.purpose = purpose;
    this.intro = startIntro(this.clock);
    this.shownBeat = -1;
    this.cuePlayed = -1;
    this.chirped = -1;
    this.setMode('intro');
    this.plate.hidden = false;
  }

  private skipIntro(): void {
    if (this.mode === 'pilot') {
      this.pilotAct('skip');
      return;
    }
    if (this.mode !== 'intro' || !this.intro) return;
    this.host?.audio.cue('ui.back');
    this.intro = introSkip(this.intro);
    this.finishIntro(true);
  }

  private finishIntro(skipped: boolean): void {
    const host = this.host!;
    const next = afterStory(this.purpose, skipped);
    if (next === 'title') {
      this.toTitle();
      return;
    }
    if (next !== 'game') {
      this.startPilot();
      return;
    }
    // Skipped: the default pilot (the Ship tab's Pilot card can change it later).
    // The hand-off: PIP's first line stays on screen as the game appears under it.
    const last = INTRO_BEATS.length - 1;
    const lastCaptions = captionsOf(INTRO_BEATS[last]!.text);
    this.showBeatText(last, lastCaptions.length - 1, lastCaptions[lastCaptions.length - 1]!.length);
    this.bootLines.replaceChildren();
    this.callouts.replaceChildren();
    this.stamp.hidden = true;
    if (skipped || this.chirped !== last) host.audio.cue('comms.pip');
    this.plate.hidden = false;
    this.handoffPlate = true;
    this.handoffScene = 'pip';
    this.setMode('handoff');
    host.newGame({ name: host.content.pilot.defaultName, portrait: host.content.pilot.defaultPortrait });
    host.enterGame();
  }

  // ------------------------------------------------------------ PIP's boot sequence and the pilot (M6-PILOT-01)

  private startPilot(): void {
    const def = this.host!.content.pilot;
    this.pilotChoice = { name: def.defaultName, portrait: def.defaultPortrait };
    this.bootLines.replaceChildren();
    this.callouts.replaceChildren();
    this.stamp.hidden = true;
    this.plate.hidden = true;
    this.setMode('pilot');
    this.showPilotStep('self-check');
  }

  /** An action in the sequence: move to the step it leads to, or hand over to the game. */
  private pilotAct(action: PilotAction): void {
    if (this.mode !== 'pilot') return;
    const next = pilotNext(this.pilotStep, action);
    if (next === this.pilotStep) return;
    const host = this.host!;
    host.audio.cue(action === 'back' || action === 'skip' ? 'ui.back' : 'ui.confirm');
    if (next === 'game') this.finishPilot(action === 'skip');
    else this.showPilotStep(next);
  }

  private finishPilot(skipped: boolean): void {
    const host = this.host!;
    const def = host.content.pilot;
    const pilot = skipped ? { name: def.defaultName, portrait: def.defaultPortrait } : this.pilotChoice;
    // Into the game: PIP's boot line stops (his coaching takes over).
    host.pipSay?.(null);
    this.pilotControls.replaceChildren();
    delete document.body.dataset['pilotStep'];
    this.plate.hidden = true;
    this.handoffPlate = false;
    this.handoffScene = 'pip';
    this.setMode('handoff');
    host.newGame(pilot);
    host.enterGame();
  }

  private say(text: string): void {
    this.pilotSay.textContent = text;
    this.pilotLive.textContent = `PIP: ${text.replace(/\n+/g, ' ')}`;
    this.pilotSay.classList.remove('arrive');
    // Restart the line's short arrival (CSS; none with Reduce motion).
    void this.pilotSay.offsetWidth;
    this.pilotSay.classList.add('arrive');
    this.host?.audio.cue('comms.pip');
    this.host?.pipSay?.(text);
  }

  private showPilotStep(step: PilotStep): void {
    const host = this.host!;
    const def = host.content.pilot;
    this.pilotStep = step;
    document.body.dataset['pilotStep'] = step;
    this.pilotEl.dataset['step'] = step;
    this.root.classList.remove('kb-open');
    const primary = (id: string, label: string, action: PilotAction): HTMLButtonElement => h('button', { type: 'button', id, class: 'primary', click: () => this.pilotAct(action) }, label);
    const plain = (id: string, label: string, action: PilotAction): HTMLButtonElement => h('button', { type: 'button', id, click: () => this.pilotAct(action) }, label);
    let focus: HTMLElement | null = null;
    switch (step) {
      case 'self-check': {
        this.say(def.lines.selfCheck);
        const next = primary('pilot-next', 'Continue', 'next');
        this.pilotControls.replaceChildren(h('div', { class: 'pilot-actions' }, next));
        focus = next;
        break;
      }
      case 'portrait': {
        this.say(def.lines.record);
        const preview = h('div', { class: 'pilot-preview' }, pilotFace(host.faces, this.pilotChoice.portrait, def.portraits.indexOf(this.pilotChoice.portrait), 'full'));
        const grid = portraitPicker(host.faces, def.portraits, this.pilotChoice.portrait, (id) => {
          this.pilotChoice = { ...this.pilotChoice, portrait: id };
          preview.replaceChildren(pilotFace(host.faces, id, def.portraits.indexOf(id), 'full'));
          host.audio.cue('ui.select');
        });
        this.pilotControls.replaceChildren(h('div', { class: 'pilot-pick' }, preview, grid), h('div', { class: 'pilot-actions' }, primary('pilot-next', 'Next', 'next')));
        focus = grid.querySelector<HTMLElement>('[aria-checked="true"]');
        break;
      }
      case 'name': {
        this.say(def.lines.nameAsk);
        const next = primary('pilot-next', 'Confirm', 'next');
        const field = nameField(this.pilotChoice.name, def.randomNames, (name) => {
          next.disabled = name === null;
          if (name !== null) this.pilotChoice = { ...this.pilotChoice, name };
        });
        next.addEventListener('click', (e) => {
          // The field's own rule decides; a name it refuses never leaves this step.
          const name = field.value();
          if (name === null) e.stopImmediatePropagation();
          else this.pilotChoice = { ...this.pilotChoice, name };
        }, { capture: true });
        field.input.addEventListener('keydown', (e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            e.preventDefault();
            next.click();
          }
        });
        field.input.addEventListener('focus', () => this.fitKeyboard());
        field.input.addEventListener('blur', () => window.setTimeout(() => this.fitKeyboard(), 50));
        this.pilotControls.replaceChildren(h('div', { class: 'pilot-pick small' }, pilotFace(host.faces, this.pilotChoice.portrait, def.portraits.indexOf(this.pilotChoice.portrait), 'tile'), field.el), h('div', { class: 'pilot-actions' }, plain('pilot-back', 'Back', 'back'), next));
        focus = field.input;
        break;
      }
      case 'confirm': {
        this.say(withPilotName(def.lines.confirm, this.pilotChoice.name));
        const ask = plain('pilot-ask', def.lines.askName, 'ask');
        ask.classList.add('pilot-choice');
        const fly = primary('pilot-fly', def.lines.fly, 'fly');
        fly.classList.add('pilot-choice');
        this.pilotControls.replaceChildren(h('div', { class: 'pilot-choices' }, ask, fly));
        focus = ask;
        break;
      }
      case 'answer': {
        this.say(def.lines.answer);
        const fly = primary('pilot-fly', def.lines.fly, 'fly');
        fly.classList.add('pilot-choice');
        this.pilotControls.replaceChildren(h('div', { class: 'pilot-choices' }, fly));
        focus = fly;
        break;
      }
    }
    if (this.keyboard && focus) focus.focus({ preventScroll: true });
  }

  /** With a phone keyboard open over the name field, pin the panel to the part of the screen still visible. */
  private fitKeyboard(): void {
    const vv = window.visualViewport;
    const typing = this.mode === 'pilot' && this.pilotStep === 'name' && document.activeElement instanceof HTMLInputElement;
    const open = typing && vv !== null && vv !== undefined && window.innerHeight - vv.height > 80;
    this.root.classList.toggle('kb-open', open);
    if (open && vv) {
      this.root.style.setProperty('--vv-top', `${Math.round(vv.offsetTop)}px`);
      this.root.style.setProperty('--vv-h', `${Math.round(vv.height)}px`);
      this.pilotControls.scrollTop = 0;
    }
  }

  private onTap(e: MouseEvent | null): void {
    if (e && e.target instanceof Element && e.target.closest('button, input, label, .sheet')) {
      // Buttons do their own thing, except the big "Tap to start".
      if (!(this.mode === 'press' && e.target.closest('#title-press'))) return;
    }
    if (this.mode === 'boot') this.endBoot();
    else if (this.mode === 'press') {
      const host = this.host;
      if (!host) return;
      host.audio.cue('title.start');
      host.audio.cue('title.sting');
      this.setMode('menu');
      this.renderMenu();
      host.audio.frontEnd('title', 'tension');
      if (this.keyboard) this.menuHolder.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    } else if (this.mode === 'intro' && this.intro) {
      this.intro = introTap(this.intro, this.clock);
    } else if (this.mode === 'pilot' && this.pilotStep === 'self-check') {
      this.pilotAct('next');
    }
  }

  // ------------------------------------------------------------ drawing

  private layout(): void {
    this.pixel?.resize();
    this.frame();
    const dpr = window.devicePixelRatio || 1;
    // M6-UI-PC: a larger wordmark on a PC screen, kept inside the title column (whole pixels, rounded down there).
    const pc = window.matchMedia?.(PC_XL).matches ? 470 : window.matchMedia?.(PC_LARGE).matches ? 400 : 0;
    const target = Math.min(pc || 300, Math.max(180, window.innerWidth * 0.32));
    const k = Math.max(1, (pc ? Math.floor : Math.round)((target * dpr) / WORDMARK_W));
    this.wordmark.style.width = `${(WORDMARK_W * k) / dpr}px`;
    this.wordmark.style.height = `${(WORDMARK_H * k) / dpr}px`;
  }

  private loop(): void {
    if (this.raf) return;
    this.last = performance.now();
    const frame = (now: number): void => {
      this.raf = 0;
      // A clock that only runs while frames are drawn: a hidden tab pauses the intro instead of skipping it.
      this.clock += Math.min(100, Math.max(0, now - this.last));
      this.last = now;
      this.draw(now);
      if (this.mode !== 'off') this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  private reduced(): boolean {
    return this.host?.settings.reducedMotion() ?? document.body.classList.contains('reduce-motion');
  }

  private draw(now: number): void {
    if (this.mode === 'boot') {
      if (this.host && this.pixel && now - this.bootStarted >= BOOT_BEAT_MS) this.toTitle();
      return;
    }
    const p = this.pixel?.painter;
    if (!p) return;
    const reduced = this.reduced();
    const t = this.clock / 1000;
    if (this.mode === 'press' || this.mode === 'menu') {
      drawTitle(p, { t, progress: 0, reduced });
      const fade = 1 - (this.clock - this.titleStarted) / TITLE_FADE_MS;
      if (fade > 0) p.dither(fade, '#080D19');
      this.drawWordmark(t, reduced);
      return;
    }
    if (this.mode === 'intro' && this.intro) {
      this.intro = introTick(this.intro, this.clock);
      const s = this.intro;
      const last = INTRO_BEATS.length - 1;
      if (s.done || (s.beat === last && s.leavingAt !== null)) {
        this.finishIntro(false);
        return;
      }
      const view = introView(s, this.clock, reduced);
      const beat = INTRO_BEATS[view.beat]!;
      if (view.beat !== this.shownBeat) this.enterBeat(view.beat);
      const clock = { t: view.elapsed / 1000, progress: view.progress, reduced };
      // The montage's era morph (M7-INTRO-MONTAGE): the last era stays under while this one dissolves in over it.
      const morph = view.morph;
      let callouts: Callout[];
      // In the film frame both eras are placed by the same fit, so the dissolve lines up to the pixel as before.
      const film = this.pixel?.film?.picture;
      if (morph) {
        drawBeat(p, INTRO_BEATS[morph.from]!.id, { t: morph.fromElapsed / 1000, progress: 1, reduced }, this.chart, film);
        callouts = p.dissolve(morph.amount, (q) => drawBeat(q, beat.id, clock, this.chart, film));
      } else callouts = drawBeat(p, beat.id, clock, this.chart, film);
      if (view.cover > 0) p.dither(view.cover, '#080D19');
      this.showBeatText(view.beat, view.caption, view.chars);
      this.place(callouts);
      if (beat.cue && this.cuePlayed !== view.beat && view.elapsed >= beat.cueAt) {
        this.cuePlayed = view.beat;
        this.host?.audio.cue(beat.cue);
      }
      if (beat.speaker && this.chirped !== view.beat && view.elapsed >= textStartMs(view.beat)) {
        this.chirped = view.beat;
        this.host?.audio.cue('comms.pip');
        this.host?.pipSay?.(beat.text);
      }
      if (view.beat === last) this.pipBoot(view.elapsed);
      return;
    }
    if (this.mode === 'pilot') {
      // PIP's scene stays behind the pilot record, still drifting (fixed with Reduce motion).
      const since = (this.clock - this.modeStarted) / 1000;
      drawBeat(p, INTRO_BEATS[INTRO_BEATS.length - 1]!.id, { t: reduced ? 9 : 9 + since, progress: 1, reduced }, this.chart);
      p.dither(0.35, '#080D19');
      return;
    }
    if (this.mode === 'handoff') {
      const k = (this.clock - this.modeStarted) / HANDOFF_REVEAL_MS;
      if (k < 1) {
        if (this.handoffScene === 'pip') drawBeat(p, INTRO_BEATS[INTRO_BEATS.length - 1]!.id, { t: 9, progress: 1, reduced }, this.chart);
        else drawTitle(p, { t, progress: 0, reduced });
        // Punch the picture away in dither steps to reveal the game underneath.
        p.ctx.globalCompositeOperation = 'destination-out';
        p.dither(Math.max(0, k), '#000000');
        p.ctx.globalCompositeOperation = 'source-over';
      } else p.ctx.clearRect(0, 0, p.w, p.h);
      const plateFor = this.handoffPlate ? HANDOFF_PLATE_MS : HANDOFF_REVEAL_MS;
      this.plate.classList.toggle('leaving', this.clock - this.modeStarted > plateFor - 500);
      if (this.clock - this.modeStarted >= plateFor) {
        this.plate.classList.remove('leaving');
        this.setMode('off');
        this.root.hidden = true;
      }
    }
  }

  private drawWordmark(t: number, reduced: boolean): void {
    const ctx = this.wordmark.getContext('2d');
    if (!ctx || !this.wordmarkPixels) return;
    // A glint crosses the word every eight seconds.
    const cycle = t % 8;
    const glint = reduced || cycle > 1.4 ? -99 : Math.round((cycle / 1.4) * (WORDMARK_W + 30)) - 15;
    const key = String(glint);
    if (this.wordmark.dataset['glint'] === key) return;
    this.wordmark.dataset['glint'] = key;
    drawWordmark(this.wordmarkPixels.data, glint);
    ctx.putImageData(this.wordmarkPixels, 0, 0);
  }

  private enterBeat(index: number): void {
    this.shownBeat = index;
    this.shownChars = -1;
    this.shownCaption = 0;
    const beat = INTRO_BEATS[index]!;
    this.host?.audio.frontEnd('story', beat.mood);
    this.kicker.textContent = beat.speaker ?? beat.kicker;
    this.kicker.classList.toggle('speaker', beat.speaker !== null);
    this.live.textContent = `${beat.speaker ? `${beat.speaker}: ` : `${beat.kicker}. `}${beat.text}`;
    this.pips.querySelectorAll('span').forEach((s, i) => s.classList.toggle('on', i <= index));
    document.body.dataset['introBeat'] = String(index);
    this.callouts.replaceChildren();
    this.stamp.hidden = true;
    this.bootLines.replaceChildren();
    // The plate holds the whole caption from the start (the untyped rest invisible), so it is measured and framed now.
    this.typed.textContent = '';
    this.rest.textContent = captionsOf(beat.text)[0]!;
    this.frame();
  }

  /** One caption at a time (owner, 2026-12-13: "limited size text boxes with less text"), typed into its own space. */
  private showBeatText(index: number, caption: number, chars: number): void {
    if (index !== this.shownBeat) this.enterBeat(index);
    if (chars === this.shownChars && caption === this.shownCaption) return;
    this.shownChars = chars;
    this.shownCaption = caption;
    const text = captionsOf(INTRO_BEATS[index]!.text)[caption] ?? '';
    this.typed.textContent = text.slice(0, chars);
    this.rest.textContent = text.slice(chars);
    this.plate.classList.toggle('show', chars > 0 || index < INTRO_BEATS.length - 1);
  }

  private pipBoot(elapsed: number): void {
    const n = Math.max(0, Math.min(PIP_BOOT_LINES.length, Math.floor((elapsed - FADE_IN_MS * 0.6) / (BOOT_MS / PIP_BOOT_LINES.length)) + 1));
    if (this.bootLines.childElementCount === n) return;
    this.bootLines.replaceChildren(...PIP_BOOT_LINES.slice(0, n).map((l) => h('div', {}, l)));
  }

  /** Label the scene's call-outs in HTML text (crisp at any scale), pinned to their logical-pixel anchors. */
  private place(callouts: readonly Callout[]): void {
    const pixel = this.pixel;
    if (!pixel) return;
    this.stamp.hidden = !callouts.some((c) => c.id === 'stamp');
    const { left, top } = pixel.origin();
    const seen = new Set<string>();
    for (const c of callouts) {
      if (c.id === 'stamp') continue;
      seen.add(c.id);
      let label = this.callouts.querySelector<HTMLElement>(`[data-callout="${c.id}"]`);
      if (!label) {
        label = h('div', { class: `callout ${c.side}`, 'data-callout': c.id }, c.text);
        this.callouts.append(label);
      }
      const at = pixel.toCss(c.x, c.y);
      label.style.left = `${Math.round(left + at.x)}px`;
      label.style.top = `${Math.round(top + at.y)}px`;
    }
    for (const el of [...this.callouts.children]) if (!seen.has((el as HTMLElement).dataset['callout'] ?? '')) el.remove();
  }
}
