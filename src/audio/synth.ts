import { SeededRandom } from '../domain/random.ts';
import type { CueDef, CueLayer, LoopDef } from './manifest.ts';
import type { Voice } from './music.ts';

/**
 * Prototype synthesis (masterplan §11). Renders manifest recipes into any
 * BaseAudioContext, so the same code plays live and renders offline for the
 * loudness check. Noise comes from a seeded generator: a cue sounds the same
 * every time apart from the small deterministic pitch variation the caller
 * passes in.
 */

const noiseCache = new WeakMap<BaseAudioContext, { white: AudioBuffer; brown: AudioBuffer }>();

function noise(ctx: BaseAudioContext, color: 'white' | 'brown'): AudioBuffer {
  let cached = noiseCache.get(ctx);
  if (!cached) {
    const length = Math.floor(ctx.sampleRate * 2);
    const white = ctx.createBuffer(1, length, ctx.sampleRate);
    const brown = ctx.createBuffer(1, length, ctx.sampleRate);
    const rng = new SeededRandom(0xbe17);
    const w = white.getChannelData(0);
    const b = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const v = rng.nextFloat() * 2 - 1;
      w[i] = v;
      last = (last + 0.02 * v) / 1.02;
      b[i] = last * 3.5;
    }
    cached = { white, brown };
    noiseCache.set(ctx, cached);
  }
  return cached[color];
}

function envelope(ctx: BaseAudioContext, at: number, attack: number, hold: number, release: number, peak: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(peak, at + attack);
  g.gain.setValueAtTime(peak, at + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
  g.gain.linearRampToValueAtTime(0, at + attack + hold + release + 0.01);
  return g;
}

function layerInto(ctx: BaseAudioContext, out: AudioNode, l: CueLayer, at: number, pitch: number): void {
  if (l.kind === 'clicks') {
    // Klykk-style clicks: tiny resonant noise bursts at a steady interval.
    for (let i = 0; i < l.count; i++) {
      const t = at + l.start + i * l.interval;
      const src = ctx.createBufferSource();
      src.buffer = noise(ctx, 'white');
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = l.freq * pitch;
      bp.Q.value = 9;
      const g = envelope(ctx, t, 0.001, 0.004, 0.025, l.gain * 2.2);
      src.connect(bp).connect(g).connect(out);
      src.start(t, (i * 0.037) % 1.5);
      src.stop(t + 0.04);
    }
    return;
  }
  const t = at + l.start;
  const end = t + l.attack + l.hold + l.release + 0.02;
  const g = envelope(ctx, t, l.attack, l.hold, l.release, l.gain);
  let head: AudioNode = g;
  if (l.filter) {
    const f = ctx.createBiquadFilter();
    f.type = l.filter.type;
    f.Q.value = l.filter.q;
    f.frequency.setValueAtTime(l.filter.from * pitch, t);
    f.frequency.exponentialRampToValueAtTime(l.filter.to * pitch, end);
    f.connect(g);
    head = f;
  }
  g.connect(out);
  if (l.kind === 'tone') {
    const osc = ctx.createOscillator();
    osc.type = l.wave;
    osc.frequency.setValueAtTime(l.from * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(l.to * pitch, t + l.attack + l.hold + l.release);
    if (l.vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = l.vibrato.rate;
      depth.gain.value = l.from * pitch * l.vibrato.depth;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(end);
    }
    osc.connect(head);
    osc.start(t);
    osc.stop(end);
  } else {
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx, l.color);
    src.loop = true;
    src.connect(head);
    src.start(t, (l.start * 7.3) % 1.5);
    src.stop(end);
  }
}

/** Schedule a one-shot cue at `at` (context time) into `out`. `pitch` is a small multiplier for variation. */
export function playCue(ctx: BaseAudioContext, out: AudioNode, cue: CueDef, at: number, pitch = 1): void {
  const bus = ctx.createGain();
  bus.gain.value = cue.gain;
  bus.connect(out);
  for (const l of cue.layers) layerInto(ctx, bus, l, at, pitch);
}

export interface LoopHandle {
  setLevel(level: number, at: number, seconds: number): void;
  setPitch(multiplier: number, at: number): void;
  stop(): void;
}

/** Start a continuous loop at zero level; the caller raises it with setLevel. */
export function startLoop(ctx: BaseAudioContext, out: AudioNode, loop: LoopDef): LoopHandle {
  const level = ctx.createGain();
  level.gain.value = 0;
  level.connect(out);
  const tunable: { node: AudioParam; base: number }[] = [];
  const stops: (() => void)[] = [];
  for (const l of loop.layers) {
    const g = ctx.createGain();
    g.gain.value = l.gain * loop.gain;
    let head: AudioNode = g;
    if (l.filter) {
      const f = ctx.createBiquadFilter();
      f.type = l.filter.type;
      f.frequency.value = l.filter.freq;
      f.Q.value = l.filter.q;
      f.connect(g);
      head = f;
      tunable.push({ node: f.frequency, base: l.filter.freq });
    }
    g.connect(level);
    if (l.lfo) {
      // Tremolo: an LFO wobbles this layer's gain around its level.
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = l.lfo.rate;
      depth.gain.value = l.gain * loop.gain * l.lfo.depth * 0.5;
      lfo.connect(depth).connect(g.gain);
      lfo.start();
      stops.push(() => lfo.stop());
    }
    if (l.kind === 'tone') {
      const osc = ctx.createOscillator();
      osc.type = l.wave;
      osc.frequency.value = l.freq;
      osc.connect(head);
      osc.start();
      tunable.push({ node: osc.frequency, base: l.freq });
      stops.push(() => osc.stop());
    } else {
      const src = ctx.createBufferSource();
      src.buffer = noise(ctx, l.color);
      src.loop = true;
      src.connect(head);
      src.start();
      stops.push(() => src.stop());
    }
  }
  return {
    setLevel: (v, at, seconds) => {
      level.gain.cancelScheduledValues(at);
      level.gain.setTargetAtTime(v, at, Math.max(0.01, seconds / 3));
    },
    setPitch: (m, at) => {
      for (const t of tunable) t.node.setTargetAtTime(t.base * m, at, 0.08);
    },
    stop: () => {
      for (const s of stops) s();
      level.disconnect();
    },
  };
}

/** One music note for the sequencer. */
export function playVoice(ctx: BaseAudioContext, out: AudioNode, voice: Voice, freq: number, at: number, seconds: number, velocity: number, padWave: OscillatorType): void {
  switch (voice) {
    case 'pad': {
      // Two slightly detuned oscillators through a soft low-pass, slow swell.
      const g = envelope(ctx, at, Math.min(0.8, seconds * 0.3), seconds * 0.5, seconds * 0.4, velocity * 0.32);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1100;
      f.Q.value = 0.5;
      f.connect(g).connect(out);
      for (const detune of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = padWave;
        o.frequency.value = freq;
        o.detune.value = detune;
        o.connect(f);
        o.start(at);
        o.stop(at + seconds * 1.25 + 0.05);
      }
      return;
    }
    case 'bass': {
      const g = envelope(ctx, at, 0.01, seconds * 0.6, seconds * 0.4, velocity * 0.5);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 500;
      f.connect(g).connect(out);
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = freq;
      o.connect(f);
      o.start(at);
      o.stop(at + seconds + 0.05);
      return;
    }
    case 'arp': {
      const g = envelope(ctx, at, 0.004, 0.02, Math.max(0.05, seconds * 1.6), velocity * 0.22);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 3200;
      f.connect(g).connect(out);
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = freq;
      o.connect(f);
      o.start(at);
      o.stop(at + seconds * 1.6 + 0.08);
      return;
    }
    case 'kick': {
      const g = envelope(ctx, at, 0.002, 0.02, 0.22, velocity * 0.9);
      g.connect(out);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, at);
      o.frequency.exponentialRampToValueAtTime(freq, at + 0.12);
      o.connect(g);
      o.start(at);
      o.stop(at + 0.3);
      return;
    }
    case 'snare':
    case 'hat':
    case 'click': {
      const g = envelope(ctx, at, 0.001, voice === 'snare' ? 0.03 : 0.005, voice === 'snare' ? 0.14 : 0.035, velocity * (voice === 'snare' ? 0.5 : voice === 'click' ? 0.6 : 0.22));
      const f = ctx.createBiquadFilter();
      f.type = voice === 'hat' ? 'highpass' : 'bandpass';
      f.frequency.value = voice === 'snare' ? 1800 : freq;
      f.Q.value = voice === 'click' ? 9 : 0.9;
      f.connect(g).connect(out);
      const src = ctx.createBufferSource();
      src.buffer = noise(ctx, 'white');
      src.connect(f);
      src.start(at, (at * 13.7) % 1.5);
      src.stop(at + 0.2);
      return;
    }
  }
}
