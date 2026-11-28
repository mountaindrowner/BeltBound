import type { AudioManifest, CueDef, ThemeDef, VolumeGroup } from '../../audio/manifest.ts';
import { cueDuration } from '../../audio/manifest.ts';
import { barEvents, barSeconds, stepSeconds, type Layer } from '../../audio/music.ts';
import type { LoopLevels, Mood } from '../../audio/routing.ts';
import { FADE_SECONDS, layerGains } from '../../audio/routing.ts';
import { playCue, playVoice, startLoop, type LoopHandle } from '../../audio/synth.ts';

/**
 * The audio adapter (masterplan §03 stack: Web Audio plus a thin manager and
 * lifecycle handling). The context is created on the first touch (browsers
 * and WebViews refuse to start audio without a gesture), suspended when the
 * app goes to the background and resumed when it returns. Four volume
 * groups (music, effects, ambience, dialogue chirps) and mute feed a master
 * limiter so nothing clips. Music layers keep running and only their gains
 * move, so a pirate alert never restarts the track.
 */

export interface AudioSettings {
  readonly music: number;
  readonly effects: number;
  readonly ambience: number;
  readonly dialogue: number;
  readonly muted: boolean;
}

const LOOKAHEAD_S = 0.3;
const TICK_MS = 60;
const VARIATION = [1, 1.03, 0.97, 1.015, 0.985];

interface ThemePlayer {
  readonly theme: ThemeDef;
  readonly out: GainNode;
  readonly layers: Record<Layer, GainNode>;
  bar: number;
  nextBarAt: number;
}

export class WebAudioEngine {
  private ctx: AudioContext | null = null;
  private groups: Record<VolumeGroup, GainNode> | null = null;
  private master: GainNode | null = null;
  private loops = new Map<string, LoopHandle>();
  private loopTargets = new Map<string, number>();
  private player: ThemePlayer | null = null;
  private fading: ThemePlayer[] = [];
  private timer: number | null = null;
  private mood: Mood = 'explore';
  private wantedTheme: string | null = null;
  private variation = 0;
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
    void this.ctx?.close();
    this.ctx = null;
  }

  get running(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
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
    this.groups = { music: mk(), effects: mk(), ambience: mk(), dialogue: mk() };
    this.master = master;
    this.ctx = ctx;
    this.applySettings();
    for (const loop of this.manifest.loops) this.loops.set(loop.id, startLoop(ctx, this.groups[loop.group], loop));
    this.timer = window.setInterval(() => this.schedule(), TICK_MS);
    if (this.wantedTheme) this.setTheme(this.wantedTheme);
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
    this.master.gain.setTargetAtTime(this.settings.muted ? 0 : 0.9, now, 0.05);
  }

  play(cueId: string): void {
    const cue = this.cues.get(cueId);
    if (!cue || !this.ctx || !this.groups || this.ctx.state !== 'running') return;
    const pitch = VARIATION[this.variation++ % VARIATION.length]!;
    playCue(this.ctx, this.groups[cue.group], cue, this.ctx.currentTime + 0.005, cue.ui ? 1 : pitch);
  }

  /** Continuous sounds for this frame; only changes are sent to the audio thread. */
  setLoops(levels: LoopLevels): void {
    if (!this.ctx) return;
    const targets = new Map<string, number>([['loop.engine', levels.engine], ['loop.vent', levels.vent ? 1 : 0], ['loop.deep-scan', levels.deepScan ? 1 : 0]]);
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

  /** The regional theme (crossfades over two seconds when the system changes). */
  setTheme(themeId: string): void {
    this.wantedTheme = themeId;
    if (!this.ctx || !this.groups || this.player?.theme.id === themeId) return;
    const theme = this.manifest.music.find((t) => t.id === themeId);
    if (!theme) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    if (this.player) {
      this.player.out.gain.setTargetAtTime(0, now, 0.6);
      this.fading.push(this.player);
    }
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
    this.player = { theme, out, layers: { base: layer(), tension: layer(), combat: layer() }, bar: 0, nextBarAt: now + 0.1 };
    this.applyMood(0.5);
  }

  setMood(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.applyMood(FADE_SECONDS[mood]);
  }

  private applyMood(seconds: number): void {
    if (!this.ctx || !this.player) return;
    const gains = layerGains(this.mood);
    const now = this.ctx.currentTime;
    for (const l of ['base', 'tension', 'combat'] as const) this.player.layers[l].gain.setTargetAtTime(gains[l], now, seconds / 3);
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
  }
}

/** Peak and loudness of a rendered buffer, for the mastering check. */
export interface RenderStats {
  readonly id: string;
  readonly seconds: number;
  readonly peakDb: number;
  readonly rmsDb: number;
}

const db = (v: number): number => (v <= 0 ? -120 : 20 * Math.log10(v));

function stats(id: string, buf: AudioBuffer): RenderStats {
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
  return { id, seconds: buf.duration, peakDb: db(peak), rmsDb: db(Math.sqrt(sum / Math.max(1, n))) };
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
 * loudness. Used by the browser QA run; nothing here plays out loud.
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
  const keep = (id: string, buf: AudioBuffer): void => {
    out.push(stats(id, buf));
    if (wantWav) {
      let s = '';
      const b = toWav(buf);
      for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
      wav[id] = btoa(s);
    }
  };
  for (const cue of manifest.cues) {
    const ctx = new OfflineAudioContext(1, Math.ceil((cueDuration(cue) + 0.1) * rate), rate);
    playCue(ctx, chain(ctx, cue.group), cue, 0.01, 1);
    keep(cue.id, await ctx.startRendering());
  }
  for (const loop of manifest.loops) {
    const ctx = new OfflineAudioContext(1, rate * 2, rate);
    const h = startLoop(ctx, chain(ctx, loop.group), loop);
    h.setLevel(1, 0, 0.01);
    keep(loop.id, await ctx.startRendering());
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
      keep(`${theme.id}.${mood}`, await ctx.startRendering());
    }
  }
  return { stats: out, wav };
}
