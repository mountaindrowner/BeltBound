import type { SaveSummary } from '../application/save-summary.ts';
import type { Content } from '../domain/content-types.ts';
import type { AssetRegistry } from '../render/asset-registry.ts';
import { loadCinematicAssets, PixelCanvas, type CinematicAssets } from '../render/cinematic.ts';
import { drawBeat, drawTitle, type Callout, type ReachChart } from '../render/intro-scenes.ts';
import { BOOT_MS, FADE_IN_MS, INTRO_BEATS, introSkip, introTap, introTick, introView, startIntro, textStartMs, type IntroState } from '../render/intro-script.ts';
import { drawWordmark, WORDMARK_H, WORDMARK_W } from '../render/wordmark.ts';
import { h } from '../ui/dom.ts';
import { confirmSheet, creditsSheet, menuView, settingsSheet, type TitleSettings, type TitleSheet } from '../ui/title.ts';
import type { AudioDirector } from './audio-director.ts';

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
  /** Replace the current game with a fresh one (and save it). Called at the intro's hand-off. */
  readonly newGame: () => void;
  /** Give the screen to the game: wake the loop and let input, sound and saves run. */
  readonly enterGame: () => void;
}

type Mode = 'boot' | 'press' | 'menu' | 'intro' | 'handoff' | 'off';
type Purpose = 'new' | 'replay';

const BOOT_BEAT_MS = 1900;
const HANDOFF_REVEAL_MS = 1200;
const HANDOFF_PLATE_MS = 4200;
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
  private cuePlayed = -1;
  private chirped = -1;
  private handoffPlate = true;
  /** Focus follows the menu only for keyboard players (no focus rings after a touch). */
  private keyboard = false;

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
    this.introEl = h('div', { id: 'intro', hidden: true }, this.callouts, this.stamp, this.bootLines, this.pips, this.plate, skip);
    this.root = h('div', { id: 'front', hidden: true }, this.canvasEl, this.bootEl, this.titleEl, this.versionEl, this.introEl, this.sheetEl);
    stage.append(this.root);
    this.root.addEventListener('click', (e) => this.onTap(e));
    window.addEventListener('pointerdown', () => {
      this.keyboard = false;
    }, { capture: true, passive: true });
    window.addEventListener('keydown', (e) => {
      this.keyboard = true;
      if (!this.blocking || (e.code !== 'Enter' && e.code !== 'Space')) return;
      if (this.mode === 'press' || this.mode === 'intro' || this.mode === 'boot') {
        e.preventDefault();
        this.onTap(null);
      }
    });
    window.addEventListener('resize', () => this.layout());
  }

  /** True while the title or the intro covers the game: the game must stay asleep and silent. */
  get blocking(): boolean {
    return this.mode === 'boot' || this.mode === 'press' || this.mode === 'menu' || this.mode === 'intro';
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
    this.introEl.hidden = mode !== 'intro' && mode !== 'handoff';
    if (mode !== 'menu') this.openSheet('none', true);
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
        },
        (sheet) => this.openSheet(sheet),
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
    // Foreground layers ("<id>.fg") belong to their scene and are not counted on their own.
    const scenes = [...(this.assets?.sceneInfo ?? [])].filter(([id]) => !id.endsWith('.fg')).map(([, s]) => s);
    this.sheetEl.replaceChildren(
      sheet === 'settings'
        ? settingsSheet(host.settings, () => this.startIntro('replay'), rerender, close)
        : sheet === 'credits'
          ? creditsSheet({ version: host.version, scenes: scenes.length, pixellabScenes: scenes.filter((s) => /pixellab/i.test(s.source ?? '')).length, portraits: this.assets?.portraitCount ?? 0, portraitCharacters: this.assets?.portraitCharacters ?? 0, pixellabPortraits: this.assets?.pixellabPortraits ?? 0 }, close)
          : summary
            ? confirmSheet(summary, () => this.startIntro('new'), close)
            : h('div', {}),
    );
    if (this.keyboard) this.sheetEl.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }

  private continueGame(): void {
    const host = this.host!;
    host.audio.cue('ui.confirm');
    this.handoffPlate = false;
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
    if (this.mode !== 'intro' || !this.intro) return;
    this.host?.audio.cue('ui.back');
    this.intro = introSkip(this.intro);
    this.finishIntro(true);
  }

  private finishIntro(skipped: boolean): void {
    const host = this.host!;
    if (this.purpose === 'replay') {
      this.toTitle();
      return;
    }
    // The hand-off: PIP's first line stays on screen as the game appears under it.
    const last = INTRO_BEATS.length - 1;
    this.showBeatText(last, INTRO_BEATS[last]!.text.length);
    this.bootLines.replaceChildren();
    this.callouts.replaceChildren();
    this.stamp.hidden = true;
    if (skipped || this.chirped !== last) host.audio.cue('comms.pip');
    this.plate.hidden = false;
    this.handoffPlate = true;
    this.setMode('handoff');
    host.newGame();
    host.enterGame();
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
    }
  }

  // ------------------------------------------------------------ drawing

  private layout(): void {
    this.pixel?.resize();
    const dpr = window.devicePixelRatio || 1;
    const target = Math.min(300, Math.max(180, window.innerWidth * 0.32));
    const k = Math.max(1, Math.round((target * dpr) / WORDMARK_W));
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
      const callouts = drawBeat(p, beat.id, { t: view.elapsed / 1000, progress: view.progress, reduced }, this.chart);
      if (view.cover > 0) p.dither(view.cover, '#080D19');
      this.showBeatText(view.beat, view.chars);
      this.place(callouts);
      if (beat.cue && this.cuePlayed !== view.beat && view.elapsed >= beat.cueAt) {
        this.cuePlayed = view.beat;
        this.host?.audio.cue(beat.cue);
      }
      if (beat.speaker && this.chirped !== view.beat && view.elapsed >= textStartMs(view.beat)) {
        this.chirped = view.beat;
        this.host?.audio.cue('comms.pip');
      }
      if (view.beat === last) this.pipBoot(view.elapsed);
      return;
    }
    if (this.mode === 'handoff') {
      const k = (this.clock - this.modeStarted) / HANDOFF_REVEAL_MS;
      if (k < 1) {
        if (this.handoffPlate) drawBeat(p, INTRO_BEATS[INTRO_BEATS.length - 1]!.id, { t: 9, progress: 1, reduced }, this.chart);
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
  }

  private showBeatText(index: number, chars: number): void {
    if (index !== this.shownBeat) this.enterBeat(index);
    if (chars === this.shownChars) return;
    this.shownChars = chars;
    const text = INTRO_BEATS[index]!.text;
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
    const left = (window.innerWidth - pixel.fit.cssWidth) / 2;
    const top = (window.innerHeight - pixel.fit.cssHeight) / 2;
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
