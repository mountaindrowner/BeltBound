import type { AudioManifest, CueDef, LoopDef, LoopSampleDef, ThemeDef, VolumeGroup } from '../../audio/manifest.ts';
import { cueDuration } from '../../audio/manifest.ts';
import { barEvents, barSeconds, stepSeconds, type Layer } from '../../audio/music.ts';
import type { LoopLevels, Mood } from '../../audio/routing.ts';
import { FADE_SECONDS, layerGains } from '../../audio/routing.ts';
import { effectFiles, loopPosition, mapPosition, takeFor, takeLevel, themeTakes, wantedTake, type Take } from '../../audio/samples.ts';
import { loopSource, playSample, seamCheck, startSampleLoop } from '../../audio/sample-voice.ts';
import { playCue, playVoice, startLoop, type LoopHandle } from '../../audio/synth.ts';
import { bodyGate, nextVariant } from '../../audio/cannon-body.ts';
import { bodySeed, bodyVariants, renderBody, type BodyVoice } from '../../audio/body-voice.ts';
import { renderShimmer, renderShimmerLoop, SHIMMER_LOOP_SECONDS, SHIMMER_LOOPS, SHIMMER_VOICES, shimmerGate, shimmerVariants, type ShimmerLoop, type ShimmerVoice } from '../../audio/shimmer.ts';
import { SampleBank } from './sample-bank.ts';

/**
 * The audio adapter (masterplan §03 stack: Web Audio plus a thin manager and
 * lifecycle handling). The context is created on the first touch (browsers
 * and WebViews refuse to start audio without a gesture), suspended when the
 * app goes to the background and resumed when it returns. Four volume
 * groups (music, effects, ambience, dialogue chirps) and mute feed a master
 * limiter so nothing clips. Music layers keep running and only their gains
 * move, so a pirate alert never restarts the track.
 *
 * Recorded samples (M5-AUDIO-01) go through the same groups and limiter.
 * Effects and loops are decoded once after the first touch; a region's music
 * takes are decoded when the region's theme is asked for (arrival, title,
 * story) and released when another region's theme has taken over, so boot
 * never waits for audio. Until a sample is ready, or if it is missing or
 * fails to decode, the synthesised recipe plays instead.
 */

export interface AudioSettings {
  readonly music: number;
  readonly effects: number;
  readonly ambience: number;
  readonly dialogue: number;
  /** The translator's spoken lines (M5-VOICE-01). */
  readonly voice: number;
  /** Voiced lines on or off (subtitles carry every line either way). */
  readonly voices: boolean;
  readonly muted: boolean;
}

/** A translator voice clip as the engine plays it: one at a time, cut short by the next line. */
interface VoicePlayback {
  readonly file: string;
  readonly source: AudioBufferSourceNode | null;
  readonly gain: GainNode | null;
}

/** A clip that is still loading is dropped if it would start this late (the line has moved on, or nearly). */
const VOICE_LATE_S = 1.2

const LOOKAHEAD_S = 0.3;
const TICK_MS = 60;
const VARIATION = [1, 1.03, 0.97, 1.015, 0.985];
/** How long a region's recorded theme may take to load before the sequencer covers for it. */
const SAMPLE_WAIT_S = 2.5;

interface ThemePlayer {
  readonly theme: ThemeDef;
  readonly out: GainNode;
  readonly layers: Record<Layer, GainNode>;
  bar: number;
  nextBarAt: number;
}

interface TakeVoice {
  readonly take: Take;
  readonly def: LoopSampleDef;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  readonly startedAt: number;
  readonly offset: number;
}

/** A theme played from its recorded takes: one take audible at a time, crossfading on mood changes. */
interface SamplePlayer {
  readonly theme: ThemeDef;
  readonly out: GainNode;
  voice: TakeVoice | null;
  level: number;
  fadedAt: number | null;
}

export class WebAudioEngine {
  private ctx: AudioContext | null = null;
  private groups: Record<VolumeGroup, GainNode> | null = null;
  private master: GainNode | null = null;
  /** Between the music group and the master: dips while a translator voice speaks. */
  private duck: GainNode | null = null;
  private voice: VoicePlayback | null = null;
  /** Voice clips this engine asked the bank to decode (and so may release). */
  private readonly voiceFiles = new Set<string>();
  private loops = new Map<string, LoopHandle>();
  private loopTargets = new Map<string, number>();
  private player: ThemePlayer | null = null;
  private fading: ThemePlayer[] = [];
  private sampled: SamplePlayer | null = null;
  private fadingSampled: SamplePlayer[] = [];
  private timer: number | null = null;
  private mood: Mood = 'explore';
  private wantedTheme: string | null = null;
  private wantedSince = 0;
  private variation = 0;
  private readonly bank = new SampleBank();
  private readonly cues: Map<string, CueDef>;
  private readonly manifest: AudioManifest;
  private settings: AudioSettings;

  constructor(manifest: AudioManifest, settings: AudioSettings) {
    this.manifest = manifest;
    this.settings = settings;
    this.cues = new Map(manifest.cues.map((c) => [c.id, c]));
  }

  /** Stop the scheduler and close the context (tests, hot reload). */
  dispose(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    for (const l of this.loops.values()) l.stop();
    this.loops.clear();
    for (const p of [this.sampled, ...this.fadingSampled]) if (p?.voice) p.voice.source.stop();
    this.sampled = null;
    this.fadingSampled = [];
    void this.ctx?.close();
    this.ctx = null;
  }

  get running(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  /** What the music is playing, for QA: `sample:<theme>:<take>`, `synth:<theme>`, or null. */
  get musicSource(): string | null {
    if (this.sampled?.voice) return `sample:${this.sampled.theme.id}:${this.sampled.voice.take}`;
    if (this.player) return `synth:${this.player.theme.id}`;
    return null;
  }

  /** Call from a user gesture. Safe to call repeatedly. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && document.visibilityState === 'visible') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor({ latencyHint: 'interactive' });
    // Limiter: a fast, hard compressor below 0 dBFS, then a little headroom (masterplan: peaks under -1 dBFS).
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    const master = ctx.createGain();
    master.connect(limiter).connect(ctx.destination);
    const mk = (): GainNode => {
      const g = ctx.createGain();
      g.connect(master);
      return g;
    };
    const duck = ctx.createGain();
    duck.connect(master);
    const music = ctx.createGain();
    music.connect(duck);
    this.groups = { music, effects: mk(), ambience: mk(), dialogue: mk(), voice: mk() };
    this.duck = duck;
    this.master = master;
    this.ctx = ctx;
    this.applySettings();
    for (const loop of this.manifest.loops) this.loops.set(loop.id, startLoop(ctx, this.groups[loop.group], loop));
    this.warmShimmers();
    this.timer = window.setInterval(() => this.schedule(), TICK_MS);
    if (this.wantedTheme) {
      const wanted = this.wantedTheme;
      this.wantedTheme = null;
      this.setTheme(wanted);
    }
    // Effects and loops are small: decode them all in the background, then swap the loops over.
    void this.bank.loadAll(ctx, effectFiles(this.manifest)).then(() => {
      for (const loop of this.manifest.loops) this.swapLoopToSample(loop);
    });
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setSettings(settings: AudioSettings): void {
    this.settings = settings;
    this.applySettings();
  }

  private applySettings(): void {
    if (!this.ctx || !this.groups || !this.master) return;
    const now = this.ctx.currentTime;
    const base = this.manifest.groups;
    for (const g of ['music', 'effects', 'ambience', 'dialogue'] as const) this.groups[g].gain.setTargetAtTime(base[g] * this.settings[g], now, 0.05);
    this.groups.voice.gain.setTargetAtTime(this.settings.voices ? base.voice * this.settings.voice : 0, now, 0.05);
    if (!this.settings.voices) this.speak(null);
    this.master.gain.setTargetAtTime(this.settings.muted ? 0 : 0.9, now, 0.05);
  }

  /**
   * Rendered voices (src/audio/body-voice.ts: a gun's low end since M6-COMBAT-05; fire, impact and incoming voices since
   * M7-COMBAT-OOMPH), every variant, made once in this context (see warmShimmers, or on first use).
   */
  private readonly bodies = new Map<BodyVoice, AudioBuffer[]>();
  /** Per cue: when its body last played (context seconds), which variant, and how many shots so far. */
  private readonly bodyLast = new Map<string, { at: number; variant: number; shots: number }>();

  /** A voice's rendered variants in this context (made once). */
  private bodySet(voice: BodyVoice): AudioBuffer[] {
    const ctx = this.ctx!;
    let set = this.bodies.get(voice);
    if (!set) {
      set = Array.from({ length: bodyVariants(voice) }, (_, n) => toBuffer(ctx, renderBody(voice, ctx.sampleRate, bodySeed(voice, n))));
      this.bodies.set(voice, set);
    }
    return set;
  }

  /** A cue's rendered voice (a gun's low end, fire voice or an impact): a seeded variant, thinned in rapid fire. */
  private playBody(cueId: string, voice: BodyVoice, gain: number): void {
    if (!this.ctx || !this.groups) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const last = this.bodyLast.get(cueId) ?? { at: -Infinity, variant: 0, shots: 0 };
    const gate = bodyGate((now - last.at) * 1000);
    if (gate <= 0) return;
    const set = this.bodySet(voice);
    const variant = nextVariant(last.variant, last.shots, set.length);
    this.bodyLast.set(cueId, { at: now, variant, shots: last.shots + 1 });
    playSample(ctx, this.groups.effects, set[variant]!, gain * gate, now + 0.005);
  }

  /** Rendered humstone shimmers (R6) per voice, every variant, made once in this context (see warmShimmers). */
  private readonly shimmers = new Map<ShimmerVoice, AudioBuffer[]>();
  /** Per cue: when its shimmer last played (context seconds) and how many plays so far (the variant walk). */
  private readonly shimmerLast = new Map<string, { at: number; plays: number }>();

  /**
   * Render the shimmer loops and voices a little at a time after the first touch (one every 30 ms), so a phone never
   * renders one in the middle of a fight; a voice asked for before its turn is rendered then. Each loop starts at the
   * level the game already wants for it.
   */
  private warmShimmers(): void {
    // The rendered voices the manifest plays (gun shots, impacts, hits taken) after the shimmers, so a fight's first hit never waits for one.
    const voices = [...new Set(this.manifest.cues.flatMap((c) => (c.body ? [c.body.family] : [])))];
    const jobs: (() => void)[] = [...SHIMMER_LOOPS.map((which) => () => this.startShimmerLoop(which)), ...SHIMMER_VOICES.map((voice) => () => void this.shimmerSet(voice)), ...voices.map((voice) => () => void this.bodySet(voice))];
    const next = (): void => {
      const job = jobs.shift();
      if (!job || !this.ctx) return;
      job();
      window.setTimeout(next, 30);
    };
    window.setTimeout(next, 120);
  }

  private startShimmerLoop(which: ShimmerLoop): void {
    if (!this.ctx || !this.groups) return;
    const id = shimmerLoopId(which);
    const def = this.manifest.shimmerLoops[which];
    const handle = startSampleLoop(this.ctx, this.groups[def.group], toBuffer(this.ctx, renderShimmerLoop(which, this.ctx.sampleRate)), { gain: def.gain, loopStart: 0, loopEnd: SHIMMER_LOOP_SECONDS });
    handle.setLevel(Math.max(0, this.loopTargets.get(id) ?? 0), this.ctx.currentTime, 0.15);
    this.loops.set(id, handle);
  }

  /** A voice's rendered variants in this context (made once). */
  private shimmerSet(voice: ShimmerVoice): AudioBuffer[] {
    const ctx = this.ctx!;
    let set = this.shimmers.get(voice);
    if (!set) {
      set = Array.from({ length: shimmerVariants(voice) }, (_, n) => toBuffer(ctx, renderShimmer(voice, ctx.sampleRate, n)));
      this.shimmers.set(voice, set);
    }
    return set;
  }

  /** A cue's humstone shimmer (src/audio/shimmer.ts), in the cue's group: a gun's thins out in rapid fire. */
  private playShimmer(cueId: string, voice: ShimmerVoice, out: AudioNode, gain: number): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const last = this.shimmerLast.get(cueId) ?? { at: -Infinity, plays: 0 };
    const gate = shimmerGate(voice, (now - last.at) * 1000);
    if (gate <= 0) return;
    const set = this.shimmerSet(voice);
    this.shimmerLast.set(cueId, { at: now, plays: last.plays + 1 });
    playSample(ctx, out, set[last.plays % set.length]!, gain * gate, now + 0.005);
  }

  /** Play a cue; `level` scales it for one side of a fight (src/audio/routing.ts `SHOT_LEVEL`, M6-COMBAT-03). */
  play(cueId: string, level = 1): void {
    const cue = this.cues.get(cueId);
    if (!cue || !this.ctx || !this.groups || this.ctx.state !== 'running') return;
    if (cue.body) this.playBody(cue.id, cue.body.family, cue.body.gain * level);
    if (cue.shimmer) this.playShimmer(cue.id, cue.shimmer.voice, this.groups[cue.group], cue.shimmer.gain * level);
    if (cue.layers.length === 0 && !cue.sample) return; // the shimmer is the whole cue
    const pitch = VARIATION[this.variation++ % VARIATION.length]!;
    const buffer = cue.sample ? this.bank.get(cue.sample.file) : null;
    if (cue.sample && buffer) playSample(this.ctx, this.groups[cue.group], buffer, cue.sample.gain * level, this.ctx.currentTime + 0.005, cue.ui ? 1 : pitch);
    else {
      let out: AudioNode = this.groups[cue.group];
      if (level !== 1) {
        const g = this.ctx.createGain();
        g.gain.value = level;
        g.connect(out);
        out = g;
        window.setTimeout(() => g.disconnect(), (cueDuration(cue) + 0.5) * 1000);
      }
      playCue(this.ctx, out, cue, this.ctx.currentTime + 0.005, cue.ui ? 1 : pitch);
    }
  }

  /** What the translator is saying, for QA: the clip file, or null. */
  get speaking(): string | null {
    return this.voice?.source ? this.voice.file : null;
  }

  /** The clip the voice channel is on: asked for (still decoding) or playing, or null (M6-VOICE-PIP-01). */
  get voiceOn(): string | null {
    return this.voice?.file ?? null;
  }

  /** Stop this clip if the voice channel is still on it; any other line (a conversation's) is left alone (M6-VOICE-PIP-01). */
  hush(file: string): void {
    if (this.voice?.file === file) this.speak(null);
  }

  /**
   * Start decoding the clips near the current line so its pages speak on time, and drop decoded clips no longer near
   * it (M5-VOICE-03: every line is voiced, so a whole campaign's clips must never pile up decoded). Safe before the
   * first touch (no-op).
   */
  preloadVoices(files: readonly string[]): void {
    const keep = new Set(files);
    for (const f of this.voiceFiles) {
      if (keep.has(f) || f === this.voice?.file) continue;
      this.bank.release(f);
      this.voiceFiles.delete(f);
    }
    if (!this.ctx || !this.settings.voices) return;
    for (const f of files) this.voiceFiles.add(f);
    void this.bank.loadAll(this.ctx, files, 2);
  }

  /**
   * Say a translator line (a file under assets/audio/), or stop (null). The previous line fades out over 80 ms; the
   * music dips under speech and comes back when it ends. A clip that is missing, fails to decode, or would start
   * too late is skipped: the subtitles carry the line. Nothing plays before the first touch or with voices off.
   */
  speak(file: string | null): void {
    const ctx = this.ctx;
    const old = this.voice;
    this.voice = null;
    if (ctx && old?.source && old.gain) {
      const now = ctx.currentTime;
      old.gain.gain.setTargetAtTime(0, now, 0.025);
      old.source.stop(now + 0.12);
    }
    if (!ctx || !this.groups || file === null || !this.settings.voices || ctx.state !== 'running') {
      this.unduck();
      return;
    }
    const asked = ctx.currentTime;
    const start = (buffer: AudioBuffer): void => {
      if (this.voice?.file !== file || this.voice.source || !this.groups) return;
      if (ctx.currentTime - asked > VOICE_LATE_S) {
        this.voice = null;
        this.unduck();
        return;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      source.connect(gain).connect(this.groups.voice);
      source.start(ctx.currentTime + 0.01);
      const playing: VoicePlayback = { file, source, gain };
      this.voice = playing;
      this.duckFor(true);
      source.onended = () => {
        gain.disconnect();
        if (this.voice === playing) {
          this.voice = null;
          this.unduck();
        }
      };
    };
    this.voice = { file, source: null, gain: null };
    const ready = this.bank.get(file);
    if (ready) start(ready);
    else {
      this.voiceFiles.add(file);
      void this.bank.load(ctx, file).then((b) => {
        if (b) start(b);
        else if (this.voice?.file === file) this.voice = null;
      });
    }
  }

  private duckFor(on: boolean): void {
    if (!this.ctx || !this.duck) return;
    this.duck.gain.setTargetAtTime(on ? this.manifest.duck : 1, this.ctx.currentTime, on ? 0.08 : 0.35);
  }

  private unduck(): void {
    if (!this.voice?.source) this.duckFor(false);
  }

  /** Replace a synthesised loop with its decoded sample, at the level the loop has now. */
  private swapLoopToSample(loop: LoopDef): void {
    if (!this.ctx || !this.groups || !loop.sample) return;
    const buffer = this.bank.get(loop.sample.file);
    if (!buffer) return;
    const now = this.ctx.currentTime;
    const old = this.loops.get(loop.id);
    const handle = startSampleLoop(this.ctx, this.groups[loop.group], buffer, loop.sample);
    handle.setLevel(Math.max(0, this.loopTargets.get(loop.id) ?? 0), now, 0.15);
    this.loops.set(loop.id, handle);
    if (old) {
      old.setLevel(0, now, 0.15);
      window.setTimeout(() => old.stop(), 600);
    }
  }

  /** Continuous sounds for this frame; only changes are sent to the audio thread. */
  setLoops(levels: LoopLevels): void {
    if (!this.ctx) return;
    const targets = new Map<string, number>([['loop.engine', levels.engine], ['loop.vent', levels.vent ? 1 : 0], ['loop.deep-scan', levels.deepScan ? 1 : 0], [shimmerLoopId('engine'), levels.shimmer.engine], [shimmerLoopId('beam'), levels.shimmer.beam]]);
    for (const loop of this.manifest.loops) if (loop.id.startsWith('loop.mining.')) targets.set(loop.id, levels.mining === loop.id ? 1 : 0);
    const now = this.ctx.currentTime;
    for (const [id, v] of targets) {
      const before = this.loopTargets.get(id) ?? -1;
      if (Math.abs(before - v) < 0.04) continue;
      this.loopTargets.set(id, v);
      this.loops.get(id)?.setLevel(v, now, v > before ? 0.12 : 0.35);
    }
    this.loops.get('loop.engine')?.setPitch(levels.enginePitch, now);
  }

  /**
   * The regional theme (crossfades over two seconds when the system changes). A theme with recorded
   * takes starts loading them now; it plays once the calm take is decoded, or the sequencer covers for
   * it if that takes longer than SAMPLE_WAIT_S or fails.
   */
  setTheme(themeId: string): void {
    if (this.wantedTheme === themeId) return;
    this.wantedTheme = themeId;
    if (!this.ctx || !this.groups) return;
    const theme = this.manifest.music.find((t) => t.id === themeId);
    if (!theme) return;
    this.wantedSince = this.ctx.currentTime;
    const takes = themeTakes(theme);
    if (takes.length === 0) {
      this.startSynth(theme);
      return;
    }
    // Only the calm take on arrival (a decoded stereo take is ~30 MB); tension and combat load when the mood first asks for them.
    void this.bank.load(this.ctx, takes[0]![1].file);
    this.reconcileMusic();
  }

  setMood(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.applyMood(FADE_SECONDS[mood]);
    this.reconcileMusic();
  }

  private applyMood(seconds: number): void {
    if (!this.ctx || !this.player) return;
    const gains = layerGains(this.mood);
    const now = this.ctx.currentTime;
    for (const l of ['base', 'tension', 'combat'] as const) this.player.layers[l].gain.setTargetAtTime(gains[l], now, seconds / 3);
  }

  /** Fade out whatever theme is playing (synth or sampled) except the one given. */
  private fadeOthers(keep: ThemePlayer | SamplePlayer | null): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.player && this.player !== keep) {
      this.player.out.gain.setTargetAtTime(0, now, 0.6);
      this.fading.push(this.player);
      this.player = null;
    }
    if (this.sampled && this.sampled !== keep) {
      this.sampled.out.gain.setTargetAtTime(0, now, 0.6);
      this.sampled.fadedAt = now;
      this.fadingSampled.push(this.sampled);
      this.sampled = null;
    }
  }

  private startSynth(theme: ThemeDef): void {
    if (!this.ctx || !this.groups || this.player?.theme.id === theme.id) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.value = 0;
    out.gain.setTargetAtTime(1, now, 0.6);
    out.connect(this.groups.music);
    const layer = (): GainNode => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(out);
      return g;
    };
    const player: ThemePlayer = { theme, out, layers: { base: layer(), tension: layer(), combat: layer() }, bar: 0, nextBarAt: now + 0.1 };
    this.fadeOthers(this.sampled?.theme.id === theme.id ? this.sampled : null);
    this.player = player;
    this.applyMood(0.5);
  }

  private startSampled(theme: ThemeDef): void {
    if (!this.ctx || !this.groups) return;
    const out = this.ctx.createGain();
    out.gain.value = 0;
    out.gain.setTargetAtTime(1, this.ctx.currentTime, 0.6);
    out.connect(this.groups.music);
    const player: SamplePlayer = { theme, out, voice: null, level: -1, fadedAt: null };
    this.fadeOthers(player);
    this.sampled = player;
  }

  /** Bring the music in line with the wanted theme, the mood and what has loaded. Called every tick and on changes. */
  private reconcileMusic(): void {
    if (!this.ctx || !this.wantedTheme) return;
    const theme = this.manifest.music.find((t) => t.id === this.wantedTheme);
    if (!theme?.samples) return;
    if (this.sampled?.theme.id !== theme.id) {
      const calm = this.bank.state(theme.samples.calm.file);
      if (calm === 'ready') this.startSampled(theme);
      else if ((calm === 'failed' || this.ctx.currentTime - this.wantedSince > SAMPLE_WAIT_S) && this.player?.theme.id !== theme.id) this.startSynth(theme);
      if (this.sampled?.theme.id !== theme.id) return;
    }
    const player = this.sampled;
    const samples = theme.samples;
    // Danger: fetch the tension and combat takes (both, as combat usually follows); until they decode, a calmer take keeps playing.
    if (wantedTake(this.mood) !== 'calm') for (const t of ['tension', 'combat'] as const) if (samples[t] && this.bank.state(samples[t].file) === null) void this.bank.load(this.ctx, samples[t].file);
    const take = takeFor(this.mood, (t) => samples[t] !== undefined && this.bank.get(samples[t].file) !== null);
    if (!take) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const level = takeLevel(this.mood);
    const fade = FADE_SECONDS[this.mood];
    if (player.voice?.take === take) {
      if (Math.abs(player.level - level) > 0.01) player.voice.gain.gain.setTargetAtTime(level * player.voice.def.gain, now, fade / 3);
      player.level = level;
      return;
    }
    const def = samples[take]!;
    const buffer = this.bank.get(def.file)!;
    const old = player.voice;
    const offset = old ? mapPosition(old.def, loopPosition(old.def, old.offset, now - old.startedAt), def) : def.loopStart;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(level * def.gain, now, old ? fade / 3 : 0.3);
    gain.connect(player.out);
    const source = loopSource(ctx, buffer, def, offset);
    source.connect(gain);
    player.voice = { take, def, source, gain, startedAt: now, offset };
    player.level = level;
    if (old) {
      old.gain.gain.setTargetAtTime(0, now, fade / 3);
      old.source.stop(now + fade * 2);
    }
  }

  /** Lookahead scheduler: queue whole bars a little before they are due. */
  private schedule(): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    for (const p of [this.player, ...this.fading]) {
      if (!p) continue;
      while (p.nextBarAt < now + LOOKAHEAD_S) {
        const step = stepSeconds(p.theme);
        for (const n of barEvents(p.theme, p.bar)) playVoice(this.ctx, p.layers[n.layer], n.voice, n.freq, p.nextBarAt + n.step * step, n.steps * step, n.velocity, p.theme.pad);
        p.bar++;
        p.nextBarAt += barSeconds(p.theme);
      }
    }
    // Drop themes that have faded out.
    this.fading = this.fading.filter((p) => {
      if (p.out.gain.value > 0.001) return true;
      p.out.disconnect();
      return false;
    });
    this.fadingSampled = this.fadingSampled.filter((p) => {
      if (p.out.gain.value > 0.001 && now - (p.fadedAt ?? now) < 8) return true;
      p.voice?.source.stop();
      p.out.disconnect();
      // Free the decoded takes of a theme nobody is playing any more.
      if (this.sampled?.theme.id !== p.theme.id && this.wantedTheme !== p.theme.id) for (const [, s] of themeTakes(p.theme)) this.bank.release(s.file);
      return false;
    });
    this.reconcileMusic();
  }
}

/** A shimmer loop's handle id, beside the manifest's loops. */
function shimmerLoopId(which: ShimmerLoop): string {
  return `shimmer.${which}`;
}

/** Mono samples rendered in plain code (the shimmer) as a buffer of this context. */
function toBuffer(ctx: BaseAudioContext, data: Float32Array<ArrayBuffer>): AudioBuffer {
  const buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
  buf.copyToChannel(data, 0);
  return buf;
}

/** Peak and loudness of a rendered buffer, for the mastering check. */
export interface RenderStats {
  readonly id: string;
  readonly group: VolumeGroup;
  /** Where the sound came from: prototype synthesis or a recorded sample file. */
  readonly source: 'synth' | 'sample';
  readonly seconds: number;
  readonly peakDb: number;
  readonly rmsDb: number;
  /** Looping samples: how well the audio before the loop end matches the audio before the loop start (1 = identical), and the jump at the seam against a typical step. */
  readonly seam?: { readonly correlation: number; readonly jumpRatio: number };
}

const db = (v: number): number => (v <= 0 ? -120 : 20 * Math.log10(v));

function stats(id: string, group: VolumeGroup, source: 'synth' | 'sample', buf: AudioBuffer): RenderStats {
  let peak = 0;
  let sum = 0;
  let n = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i]!);
      if (a > peak) peak = a;
      sum += d[i]! * d[i]!;
      n++;
    }
  }
  return { id, group, source, seconds: buf.duration, peakDb: db(peak), rmsDb: db(Math.sqrt(sum / Math.max(1, n))) };
}

/** 16-bit PCM WAV of a buffer, for the listening review. */
export function toWav(buf: AudioBuffer): Uint8Array {
  const ch = buf.numberOfChannels;
  const len = buf.length;
  const bytes = new Uint8Array(44 + len * ch * 2);
  const view = new DataView(bytes.buffer);
  const text = (o: number, s: string): void => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + len * ch * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, ch, true);
  view.setUint32(24, buf.sampleRate, true);
  view.setUint32(28, buf.sampleRate * ch * 2, true);
  view.setUint16(32, ch * 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, len * ch * 2, true);
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, buf.getChannelData(c)[i]!));
      view.setInt16(44 + (i * ch + c) * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
    }
  }
  return bytes;
}

/**
 * Render every cue and every theme's layers offline through the same mix
 * chain as the game (group level, master, limiter) and report peaks and
 * loudness; then every recorded sample the same way (effects at their cue
 * gain, loops and music takes over their whole loop body, in stereo where
 * the file is stereo) with a seam check of each loop. Used by the browser QA
 * run; nothing here plays out loud. WAVs are written for the synthesised
 * sounds only: the sample files themselves are the listening copies.
 */
export async function renderAll(manifest: AudioManifest, wantWav: boolean): Promise<{ stats: RenderStats[]; wav: Record<string, string> }> {
  const rate = 44100;
  const out: RenderStats[] = [];
  const wav: Record<string, string> = {};
  const chain = (ctx: OfflineAudioContext, group: VolumeGroup): AudioNode => {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    const master = ctx.createGain();
    master.gain.value = 0.9;
    const g = ctx.createGain();
    g.gain.value = manifest.groups[group];
    g.connect(master).connect(limiter).connect(ctx.destination);
    return g;
  };
  const keep = (id: string, group: VolumeGroup, buf: AudioBuffer): void => {
    out.push(stats(id, group, 'synth', buf));
    if (wantWav) {
      let s = '';
      const b = toWav(buf);
      for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
      wav[id] = btoa(s);
    }
  };
  for (const cue of manifest.cues) {
    if (cue.layers.length > 0) {
      const ctx = new OfflineAudioContext(1, Math.ceil((cueDuration(cue) + 0.1) * rate), rate);
      playCue(ctx, chain(ctx, cue.group), cue, 0.01, 1);
      keep(cue.id, cue.group, await ctx.startRendering());
    }
    if (cue.shimmer) {
      // The humstone shimmer (R6), its first variant, through the same chain.
      const data = renderShimmer(cue.shimmer.voice, rate, 0);
      const s = new OfflineAudioContext(1, data.length + Math.ceil(0.05 * rate), rate);
      playSample(s, chain(s, cue.group), toBuffer(s, data), cue.shimmer.gain, 0.01);
      keep(`${cue.id}.shimmer`, cue.group, await s.startRendering());
    }
    if (cue.body) {
      // The cue's rendered voice (a gun's low end, fire voice, impact or hit taken), its first variant, through the same chain.
      const data = renderBody(cue.body.family, rate, bodySeed(cue.body.family, 0));
      const b = new OfflineAudioContext(1, data.length + Math.ceil(0.05 * rate), rate);
      const buf = b.createBuffer(1, data.length, rate);
      buf.copyToChannel(data, 0);
      playSample(b, chain(b, cue.group), buf, cue.body.gain, 0.01);
      keep(`${cue.id}.body`, cue.group, await b.startRendering());
    }
  }
  for (const loop of manifest.loops) {
    const ctx = new OfflineAudioContext(1, rate * 2, rate);
    const h = startLoop(ctx, chain(ctx, loop.group), loop);
    h.setLevel(1, 0, 0.01);
    keep(loop.id, loop.group, await ctx.startRendering());
  }
  for (const which of SHIMMER_LOOPS) {
    const def = manifest.shimmerLoops[which];
    const data = renderShimmerLoop(which, rate);
    const ctx = new OfflineAudioContext(1, data.length, rate);
    playSample(ctx, chain(ctx, def.group), toBuffer(ctx, data), def.gain, 0);
    keep(shimmerLoopId(which), def.group, await ctx.startRendering());
  }
  for (const theme of manifest.music) {
    for (const mood of ['explore', 'tension', 'combat'] as const) {
      const bars = 4;
      const ctx = new OfflineAudioContext(1, Math.ceil((barSeconds(theme) * bars + 1) * rate), rate);
      const bus = chain(ctx, 'music');
      const gains = layerGains(mood);
      const layers: Record<Layer, GainNode> = { base: ctx.createGain(), tension: ctx.createGain(), combat: ctx.createGain() };
      for (const l of ['base', 'tension', 'combat'] as const) {
        layers[l].gain.value = gains[l];
        layers[l].connect(bus);
      }
      const step = stepSeconds(theme);
      for (let bar = 0; bar < bars; bar++) for (const n of barEvents(theme, bar)) playVoice(ctx, layers[n.layer], n.voice, n.freq, 0.05 + bar * barSeconds(theme) + n.step * step, n.steps * step, n.velocity, theme.pad);
      keep(`${theme.id}.${mood}`, 'music', await ctx.startRendering());
    }
  }
  // Recorded samples, decoded the way the game decodes them.
  const bank = new SampleBank();
  const decoder = new OfflineAudioContext(2, 1, rate);
  const decoded = async (file: string): Promise<AudioBuffer> => {
    const b = await bank.load(decoder, file);
    if (!b) throw new Error(`audio sample ${file} is missing or does not decode`);
    return b;
  };
  for (const cue of manifest.cues) {
    if (!cue.sample) continue;
    const buffer = await decoded(cue.sample.file);
    const ctx = new OfflineAudioContext(buffer.numberOfChannels, Math.ceil((buffer.duration + 0.05) * rate), rate);
    playSample(ctx, chain(ctx, cue.group), buffer, cue.sample.gain, 0.01);
    out.push(stats(`${cue.id}.sample`, cue.group, 'sample', await ctx.startRendering()));
    bank.release(cue.sample.file);
  }
  const renderLoop = async (id: string, group: VolumeGroup, def: LoopSampleDef, level: number): Promise<void> => {
    const buffer = await decoded(def.file);
    const body = def.loopEnd - def.loopStart;
    const ctx = new OfflineAudioContext(buffer.numberOfChannels, Math.ceil(body * rate), rate);
    const g = ctx.createGain();
    g.gain.value = def.gain * level;
    g.connect(chain(ctx, group));
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(g);
    src.start(0, def.loopStart, body);
    out.push({ ...stats(id, group, 'sample', await ctx.startRendering()), seam: seamCheck(buffer, def) });
    bank.release(def.file);
  };
  for (const loop of manifest.loops) if (loop.sample) await renderLoop(`${loop.id}.sample`, loop.group, loop.sample, 1);
  for (const theme of manifest.music) for (const [take, def] of themeTakes(theme)) await renderLoop(`${theme.id}.${take}.sample`, 'music', def, 1);
  return { stats: out, wav };
}
