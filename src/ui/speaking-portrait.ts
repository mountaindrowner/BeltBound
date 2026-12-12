import type { PortraitArt } from './portraits.ts';
import { deliveryOver, isSpeaking, portraitPose, talkFrameAt, talkStepMs, type SpeakingInput, type VoiceState } from './speaking.ts';

/**
 * Speaking portraits, the DOM half (M7-WORLD-SPEAK-01). One instance per dialogue panel and one timer for it, running
 * only while a page is being delivered: each tick asks the pure rules in speaking.ts whether the face talks, swaps the
 * portrait image between its still and talk frames, and stops (restoring the still face) when the delivery is over.
 * Presentation only: it reads the conversation and the voice channel and never changes either.
 *
 * Reduce motion: no frame swaps; a static marker beside the speaker's name shows while the line is delivered.
 */

export interface SpeakingPortraitDeps {
  /** Monotonic milliseconds (performance.now in the game). */
  readonly now: () => number;
  /** What the voice channel is doing with a clip id. */
  readonly voiceState: (clip: string) => VoiceState;
  readonly reducedMotion: () => boolean;
  /** The conversation panel is open and showing. */
  readonly open: () => boolean;
  /** The app is in the foreground. */
  readonly visible: () => boolean;
}

/** A page of a line starting to be delivered. */
export interface Delivery {
  /** `dialogue/node#page`: a new key is a new delivery. */
  readonly key: string;
  readonly speaker: string;
  /** This page's voice clip id, or null. */
  readonly clip: string | null;
  /** The silent window (speaking.ts `deliveryWindowMs` of the page's text). */
  readonly windowMs: number;
}

/** How often the timer looks again while nothing moves (a clip still decoding, the still steps). */
const POLL_MS = 100;

export class SpeakingPortrait {
  private readonly deps: SpeakingPortraitDeps;
  private delivery: Delivery | null = null;
  private startedAt = 0;
  private heard = false;
  private choosing = false;
  /** The portrait on screen (rebuilt by every panel redraw, so re-attached each time). */
  private img: HTMLImageElement | null = null;
  private frameEl: HTMLElement | null = null;
  private marker: HTMLElement | null = null;
  private speaker = '';
  /** The shown expression's talk frames in cycle order, each marked once its image has loaded. */
  private talk: { readonly src: string; readonly name: string; ready: boolean }[] = [];
  /** [still src, then the loaded talk frames in order]: what the cycle steps through. */
  private srcs: string[] = [];
  private names: string[] = ['still'];
  private artId = '';
  private readonly loaded = new Map<string, HTMLImageElement>();
  private shown = 0;
  private step = 0;
  private timer: number | null = null;
  /** One input object, refilled each tick (no allocation per tick). */
  private readonly input: SpeakingInput = { open: false, visible: true, portraitSpeaker: '', lineSpeaker: null, choosing: false, voice: 'none', voiceHeard: false, elapsedMs: 0, windowMs: 0 };
  private readonly tick = (): void => this.update();

  constructor(deps: SpeakingPortraitDeps) {
    this.deps = deps;
  }

  /** A page starts (a new line, the next page, a new speaker): the cycle restarts from the still face. */
  begin(delivery: Delivery): void {
    if (this.delivery?.key === delivery.key) return;
    this.delivery = delivery;
    this.startedAt = this.deps.now();
    this.heard = false;
    this.choosing = false;
    this.step = 0;
    this.wake();
  }

  /** The translator's warm-up ended and the real words show: the silent window starts over for them (a clip carries on). */
  restartWindow(): void {
    if (!this.delivery) return;
    this.startedAt = this.deps.now();
    this.wake();
  }

  /** The player pressed or keyed a reply: the line is over for them. */
  choose(): void {
    if (!this.delivery || this.choosing) return;
    this.choosing = true;
    this.update();
  }

  /** Look again now (the app came back to the foreground or went behind): stops or resumes with the line. */
  refresh(): void {
    if (this.delivery) this.update();
  }

  /** The conversation closed: still face, timer off. */
  end(): void {
    this.delivery = null;
    this.update();
  }

  /**
   * The portrait just drawn for `speaker` (its frame element, the art it shows, the nameplate marker), or nulls when
   * the panel shows no face. Called after each redraw; keeps the current frame.
   */
  attach(frame: HTMLElement | null, art: PortraitArt | null, speaker: string, marker: HTMLElement | null): void {
    this.frameEl = frame;
    this.img = frame?.querySelector<HTMLImageElement>('img.portrait-img') ?? null;
    this.marker = marker;
    this.speaker = speaker;
    if (!art || !this.img) {
      this.artId = '';
      this.talk = [];
      this.srcs = [];
      this.names = ['still'];
    } else if (art.id !== this.artId) {
      this.artId = art.id;
      this.talk = art.talk.map((t) => ({ src: t.src, name: t.id.slice(t.id.lastIndexOf('.') + 1), ready: false }));
      this.srcs = [art.src];
      this.names = ['still'];
      this.step = 0;
      for (const t of this.talk) this.preload(art.id, t);
    }
    this.shown = 0;
    this.update();
  }

  /** A talk frame joins the cycle once its image has loaded; a frame that fails to load never shows (static fallback). */
  private preload(artId: string, t: { readonly src: string; readonly name: string; ready: boolean }): void {
    const ready = (): void => {
      if (this.artId !== artId || t.ready) return;
      t.ready = true;
      const still = this.srcs[0]!;
      const on = this.talk.filter((f) => f.ready);
      this.srcs = [still, ...on.map((f) => f.src)];
      this.names = ['still', ...on.map((f) => f.name)];
    };
    const cached = this.loaded.get(t.src);
    if (cached) {
      if (cached.complete && cached.naturalWidth > 0) ready();
      else cached.addEventListener('load', ready, { once: true });
      return;
    }
    const img = new Image();
    img.decoding = 'async';
    img.addEventListener('load', ready, { once: true });
    img.src = t.src;
    this.loaded.set(t.src, img);
  }

  private wake(): void {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(this.tick, 0);
  }

  private update(): void {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    const d = this.delivery;
    const i = this.input;
    i.open = d !== null && this.deps.open();
    i.visible = this.deps.visible();
    i.portraitSpeaker = this.speaker;
    i.lineSpeaker = d?.speaker ?? null;
    i.choosing = this.choosing;
    i.voice = d?.clip ? this.deps.voiceState(d.clip) : 'none';
    if (i.voice === 'playing') this.heard = true;
    i.voiceHeard = this.heard;
    i.elapsedMs = d ? this.deps.now() - this.startedAt : 0;
    i.windowMs = d?.windowMs ?? 0;
    const speaking = isSpeaking(i);
    const pose = portraitPose(speaking, this.srcs.length - 1, this.deps.reducedMotion());
    this.show(pose === 'talking' ? talkFrameAt(this.step, this.srcs.length - 1) : 0);
    this.mark(pose === 'marked');
    if (deliveryOver(i)) {
      this.step = 0;
      return;
    }
    let wait = POLL_MS;
    if (pose === 'talking') {
      wait = talkStepMs(this.step);
      this.step++;
    } else this.step = 0;
    this.timer = window.setTimeout(this.tick, wait);
  }

  private show(index: number): void {
    const frame = this.frameEl;
    if (!this.img || !frame) return;
    const i = index < this.srcs.length ? index : 0;
    if (i === this.shown && frame.dataset['talk'] !== undefined) return;
    this.shown = i;
    const src = this.srcs[i];
    if (src && this.img.getAttribute('src') !== src) this.img.setAttribute('src', src);
    frame.dataset['talk'] = this.names[i] ?? 'still';
  }

  private mark(on: boolean): void {
    if (this.marker) this.marker.hidden = !on;
    if (this.frameEl) this.frameEl.classList.toggle('speaking', on);
  }
}
