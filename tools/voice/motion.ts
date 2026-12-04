/**
 * Pitch and formant movement in the voice itself (M5-VOICE-02): the stages that bend the spoken line, as
 * opposed to the translator's fuzz on top (tools/voice/chain.ts). Pure functions on mono Float32 PCM with a
 * seeded random source, so a line always renders the same. Authoring only; the game plays finished files.
 *
 * - `pitchTrack`: YIN-style f0 per 5 ms frame (0 = unvoiced).
 * - `psola`: time-domain pitch-synchronous overlap-add. Each grain (two pitch periods, Hann-windowed) is
 *   placed at the new pitch spacing, so pitch moves while the spectral envelope (the formants, the vowels)
 *   stays; each grain is also resampled by the formant ratio, which moves the formants on their own.
 * - `motionControl`: the per-frame pitch and formant curve from a profile: base shift, slow drift, wobble,
 *   sudden jumps at stressed onsets, the pitch steps of word repeats, optional flattening toward one pitch
 *   (a synthetic monotone) and quantising to a step (a resonant, stepped melody).
 * - `wordRepeats`: a word's start played again before the word, each repeat a pitch step away ("con- con- contraption").
 * - `tape`: a tape slow-down on a word (speed and pitch sag together, then snap back).
 * - `grainStretch`: a granular stretch of a word (drawn out, pitch kept, smeared).
 */
import { biquad, envelope, join, type Rng } from './dsp.ts';
import type { Body, Fry, Shine, Sub, Vocoder, Wet } from './timbre.ts';

const between = (r: Rng, lo: number, hi: number): number => lo + (hi - lo) * r.next();
const semis = (st: number): number => 2 ** (st / 12);

function interp(x: Float32Array, p: number): number {
  const j = Math.floor(p);
  if (j < 0 || j + 1 >= x.length) return 0;
  const f = p - j;
  return x[j]! * (1 - f) + x[j + 1]! * f;
}

export interface PitchTrack {
  /** Samples per frame. */
  readonly hop: number;
  /** f0 in Hz per frame; 0 where unvoiced or silent. */
  readonly f0: Float32Array;
}

/** f0 per 5 ms frame (YIN cumulative-mean-normalised difference on a 2x decimated copy), median-smoothed. */
export function pitchTrack(x: Float32Array, rate: number, minHz = 65, maxHz = 450): PitchTrack {
  const hop = Math.round(rate * 0.005);
  const lp = biquad(biquad(Float32Array.from(x), rate, 'lowpass', 2800, 0.707), rate, 'lowpass', 2800, 0.707);
  const d = new Float32Array(Math.floor(lp.length / 2));
  for (let i = 0; i < d.length; i++) d[i] = lp[2 * i]!;
  const r2 = rate / 2;
  const W = Math.round(r2 * 0.03);
  const minLag = Math.max(2, Math.floor(r2 / maxHz));
  const maxLag = Math.ceil(r2 / minHz);
  const frames = Math.ceil(x.length / hop);
  const rms = new Float32Array(frames);
  let loudest = 0;
  for (let f = 0; f < frames; f++) {
    const s = Math.floor((f * hop) / 2) - (W >> 1);
    let e = 0;
    for (let j = 0; j < W; j++) e += (d[s + j] ?? 0) ** 2;
    rms[f] = Math.sqrt(e / W);
    loudest = Math.max(loudest, rms[f]!);
  }
  const raw = new Float32Array(frames);
  const diff = new Float32Array(maxLag + 1);
  for (let f = 0; f < frames; f++) {
    if (rms[f]! < loudest * 0.04) continue;
    const s = Math.floor((f * hop) / 2) - (W >> 1);
    if (s < 0 || s + W + maxLag >= d.length) continue;
    let run = 0;
    let best = -1;
    let bestV = Infinity;
    for (let tau = 1; tau <= maxLag; tau++) {
      let sum = 0;
      for (let j = 0; j < W; j++) {
        const v = d[s + j]! - d[s + j + tau]!;
        sum += v * v;
      }
      run += sum;
      diff[tau] = run > 0 ? (sum * tau) / run : 1;
    }
    for (let tau = minLag; tau <= maxLag; tau++) {
      if (diff[tau]! < 0.2) {
        while (tau + 1 <= maxLag && diff[tau + 1]! < diff[tau]!) tau++;
        best = tau;
        break;
      }
      if (diff[tau]! < bestV) {
        bestV = diff[tau]!;
        best = tau;
      }
    }
    if (best < 0 || diff[best]! > 0.35) continue;
    // Parabolic refinement of the lag.
    const a = diff[best - 1] ?? diff[best]!;
    const c = diff[best + 1] ?? diff[best]!;
    const den = a - 2 * diff[best]! + c;
    const lag = best + (den !== 0 ? (0.5 * (a - c)) / den : 0);
    raw[f] = r2 / lag;
  }
  // Median of 5 over voiced neighbours, so single-frame octave errors do not become pitch spikes.
  const f0 = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    if (raw[f] === 0) continue;
    const near: number[] = [];
    for (let k = -2; k <= 2; k++) if ((raw[f + k] ?? 0) > 0) near.push(raw[f + k]!);
    near.sort((p, q) => p - q);
    f0[f] = near[near.length >> 1]!;
  }
  return { hop, f0 };
}

export interface Marks {
  readonly pos: Float64Array;
  readonly period: Float64Array;
  readonly voiced: Uint8Array;
}

/** Analysis marks: one per pitch period where voiced (snapped to the waveform peak), every 6 ms where not. */
export function pitchMarks(x: Float32Array, rate: number, track: PitchTrack): Marks {
  const pos: number[] = [];
  const period: number[] = [];
  const voiced: number[] = [];
  const uv = Math.round(rate * 0.006);
  const f0At = (t: number): number => track.f0[Math.min(track.f0.length - 1, Math.max(0, Math.floor(t / track.hop)))] ?? 0;
  let t = 0;
  while (t < x.length) {
    const f = f0At(t);
    const P = f > 0 ? rate / f : uv;
    pos.push(t);
    period.push(P);
    voiced.push(f > 0 ? 1 : 0);
    let next = t + P;
    if (f0At(next) > 0) {
      const Pn = rate / f0At(next);
      let best = Math.round(next);
      let bestV = -Infinity;
      for (let j = Math.round(next - 0.25 * Pn); j <= Math.round(next + 0.25 * Pn); j++) {
        if (j <= t + 0.5 * Pn || j >= x.length) continue;
        if (x[j]! > bestV) {
          bestV = x[j]!;
          best = j;
        }
      }
      next = best;
    }
    t = Math.max(t + 1, next);
  }
  // The period is the real distance to the next mark (when plausible), so grains placed at that spacing land exactly
  // on the marks again: at ratio 1 the overlap-add rebuilds the input, with no drift between voiced and unvoiced runs.
  for (let k = 0; k + 1 < pos.length; k++) {
    const spacing = pos[k + 1]! - pos[k]!;
    if (spacing > 0.4 * period[k]! && spacing < 2 * period[k]!) period[k] = spacing;
  }
  return { pos: Float64Array.from(pos), period: Float64Array.from(period), voiced: Uint8Array.from(voiced) };
}

/** Pitch ratio and formant ratio for one frame, given the frame's own f0 (0 = unvoiced). */
export type Control = (frame: number, f0: number) => { readonly ratio: number; readonly formant: number };

/** TD-PSOLA with a per-frame pitch ratio and formant ratio; the duration is kept. */
export function psola(x: Float32Array, rate: number, track: PitchTrack, marks: Marks, control: Control, delay = 0): Float32Array {
  const n = x.length;
  const out = new Float32Array(n);
  const ws = new Float32Array(n);
  let t = marks.pos[0] ?? 0;
  let k = 0;
  const m = marks.pos.length;
  while (t < n && m > 0) {
    while (k + 1 < m && Math.abs(marks.pos[k + 1]! - t) <= Math.abs(marks.pos[k]! - t)) k++;
    const P = marks.period[k]!;
    const v = marks.voiced[k] === 1;
    const frame = Math.min(track.f0.length - 1, Math.floor(t / track.hop));
    const { ratio, formant } = control(frame, v ? rate / P : 0);
    const Pout = v ? P / Math.max(0.4, Math.min(2.5, ratio)) : P;
    const A = Math.min(3 * P, Math.max(P, formant * Pout));
    const half = A / formant;
    const centre = marks.pos[k]!;
    const ti = Math.round(t + delay);
    const h = Math.floor(half);
    for (let j = -h; j <= h; j++) {
      const at = ti + j;
      if (at < 0 || at >= n) continue;
      const w = 0.5 * (1 + Math.cos((Math.PI * j) / half));
      out[at]! += w * interp(x, centre + j * formant);
      ws[at]! += w;
    }
    t += Pout;
  }
  for (let i = 0; i < n; i++) out[i] = ws[i]! > 1e-6 ? out[i]! / Math.max(ws[i]!, 0.35) : 0;
  return out;
}

/**
 * Syllable onsets: points where the 25 ms envelope has risen by at least 20% of the line's peak over the last
 * 60 ms and is above 30% of it (the start of a stressed or loud syllable), at least 120 ms apart.
 */
export function onsets(x: Float32Array, rate: number): number[] {
  const env = envelope(x, rate, 25);
  let peak = 0;
  for (const v of env) peak = Math.max(peak, v);
  const out: number[] = [];
  const step = Math.round(rate * 0.005);
  const back = Math.round(rate * 0.06);
  for (let i = back; i < x.length - Math.round(rate * 0.12); i += step) {
    if (env[i]! < peak * 0.3) continue;
    let low = Infinity;
    for (let j = i - back; j < i; j += step) low = Math.min(low, env[j]!);
    if (env[i]! - low < peak * 0.2) continue;
    if (out.length === 0 || i - out[out.length - 1]! > rate * 0.12) out.push(i);
  }
  return out;
}

/** Pick about `perSecond * seconds` of the candidates at random, at least `gap` seconds apart, in order. */
export function pick(candidates: readonly number[], rate: number, length: number, perSecond: number, gap: number, r: Rng): number[] {
  if (perSecond <= 0 || candidates.length === 0) return [];
  const want = Math.floor((perSecond * length) / rate + r.next());
  const at: number[] = [];
  for (let tries = 0; at.length < want && tries < want * 20; tries++) {
    const p = candidates[Math.floor(r.next() * candidates.length)]!;
    if (at.every((q) => Math.abs(q - p) > rate * gap)) at.push(p);
  }
  return at.sort((a, b) => a - b);
}

export interface Region {
  readonly from: number;
  readonly to: number;
  readonly semitones: number;
}

export interface Repeats {
  readonly perSecond: number;
  readonly ms: readonly [number, number];
  /** Pitch step of each repeat in semitones, first to last; the number of steps is the number of repeats. */
  readonly steps: readonly number[];
  readonly gapMs: number;
}

/**
 * Word repeats: at an onset, the first `ms` of the word is played once per step, each followed by a short gap,
 * and then the word itself ("con- con- contraption"). The repeats' sample ranges are returned so the pitch
 * control can put each one a step away (formants kept).
 */
export function wordRepeats(x: Float32Array, rate: number, s: Repeats, scale: number, r: Rng): { x: Float32Array; regions: Region[] } {
  const at = pick(onsets(x, rate), rate, x.length, s.perSecond * scale, 0.9, r);
  if (at.length === 0 || s.steps.length === 0) return { x, regions: [] };
  const pieces: Float32Array[] = [];
  const regions: Region[] = [];
  let from = 0;
  let out = 0;
  const fade = Math.round(rate * 0.006);
  for (const p of at) {
    pieces.push(x.subarray(from, p));
    out += p - from;
    const len = Math.round((between(r, s.ms[0], s.ms[1]) * rate) / 1000);
    const src = x.subarray(p, Math.min(x.length, p + len));
    const slice = Float32Array.from(src, (v, j) => v * Math.min(1, j / fade, (src.length - j) / fade));
    // Not every repeat uses every step: one to all of them, so a line does not repeat the same pattern each time.
    const count = 1 + Math.floor(r.next() * s.steps.length);
    for (const step of s.steps.slice(0, count)) {
      pieces.push(slice);
      regions.push({ from: out, to: out + slice.length, semitones: step });
      out += slice.length;
      const gap = new Float32Array(Math.round((s.gapMs * between(r, 0.6, 1.4) * rate) / 1000));
      pieces.push(gap);
      out += gap.length;
    }
    from = p;
  }
  pieces.push(x.subarray(from));
  return { x: join(pieces, rate, 0), regions };
}

export interface Motion {
  /** Base pitch shift, semitones. */
  readonly semitones: number;
  /** Base formant ratio (above 1: smaller head, brighter vowels; below 1: larger, darker). */
  readonly formant: number;
  readonly drift: { readonly semitones: number; readonly seconds: number };
  readonly wobble: { readonly rate: number; readonly semitones: number };
  readonly jumps: { readonly perSecond: number; readonly semitones: readonly [number, number]; readonly ms: readonly [number, number]; readonly up: number };
  readonly formantWobble: { readonly rate: number; readonly amount: number };
  /** Pull the voice toward one pitch (1 = a monotone at `hz`). */
  readonly flatten: { readonly amount: number; readonly hz: number };
  /** Snap the pitch to steps of this many semitones (0 = off). */
  readonly quantize: number;
  /** M5-VOICE-06: the last `ms` of each phrase glides down by `semitones`, after flattening (a dry, falling line end). */
  readonly fall?: { readonly semitones: number; readonly ms: number } | undefined;
}

export interface MotionScale {
  /** Scales drift and wobble depth. */
  readonly pitch: number;
  /** Scales jump rate and size. */
  readonly jumps: number;
}

/** The per-frame pitch and formant curve for a line. `extra` adds semitones in sample ranges (the repeat steps). */
export function motionControl(x: Float32Array, rate: number, track: PitchTrack, m: Motion, scale: MotionScale, extra: readonly Region[], r: Rng): Control {
  const frames = track.f0.length;
  const hop = track.hop;
  const st = new Float32Array(frames).fill(m.semitones);
  // Slow drift: cosine-eased random targets every `seconds`.
  const every = Math.max(1, Math.round((m.drift.seconds * rate) / hop));
  let a = between(r, -1, 1);
  let b = between(r, -1, 1);
  for (let f = 0; f < frames; f++) {
    if (f % every === 0 && f > 0) {
      a = b;
      b = between(r, -1, 1);
    }
    const u = (f % every) / every;
    st[f]! += (a + (b - a) * (0.5 - 0.5 * Math.cos(Math.PI * u))) * m.drift.semitones * scale.pitch;
  }
  // Wobble: an LFO whose rate itself wanders a little.
  let ph = r.next() * Math.PI * 2;
  for (let f = 0; f < frames; f++) {
    ph += (2 * Math.PI * m.wobble.rate * (1 + 0.25 * Math.sin(f * 0.013)) * hop) / rate;
    st[f]! += Math.sin(ph) * m.wobble.semitones * scale.pitch;
  }
  // Jumps at stressed onsets: a sudden step, held, then a quick return.
  const jumpAt = pick(onsets(x, rate), rate, x.length, m.jumps.perSecond * scale.jumps, 0.35, r);
  for (const p of jumpAt) {
    const size = between(r, m.jumps.semitones[0], m.jumps.semitones[1]) * Math.min(2, Math.max(1, Math.sqrt(scale.jumps))) * (r.next() < m.jumps.up ? 1 : -1);
    const len = Math.round((between(r, m.jumps.ms[0], m.jumps.ms[1]) * rate) / 1000 / hop);
    const f0 = Math.floor(p / hop);
    for (let k = 0; k < len + 6; k++) {
      const f = f0 + k;
      if (f >= frames) break;
      const g = k < 2 ? k / 2 : k > len ? 1 - (k - len) / 6 : 1;
      st[f]! += size * g;
    }
  }
  for (const reg of extra) for (let f = Math.floor(reg.from / hop); f < Math.min(frames, Math.ceil(reg.to / hop)); f++) st[f]! += reg.semitones;
  const fm = new Float32Array(frames);
  let fph = r.next() * Math.PI * 2;
  for (let f = 0; f < frames; f++) {
    fph += (2 * Math.PI * m.formantWobble.rate * hop) / rate;
    fm[f] = m.formant * (1 + Math.sin(fph) * m.formantWobble.amount * scale.pitch);
  }
  const fall = m.fall ? phraseFall(track, rate, m.fall) : null;
  return (frame, f0) => {
    let ratio = semis(st[frame] ?? m.semitones);
    if (f0 > 0 && m.flatten.amount > 0) ratio *= (m.flatten.hz / (f0 * ratio)) ** m.flatten.amount;
    if (f0 > 0 && m.quantize > 0) {
      const target = 12 * Math.log2((f0 * ratio) / 55);
      ratio = (55 * semis(Math.round(target / m.quantize) * m.quantize)) / f0;
    }
    if (fall) ratio *= semis(-(fall[frame] ?? 0));
    return { ratio, formant: fm[frame] ?? m.formant };
  };
}

/**
 * The falling line end (M5-VOICE-06, the translator's deadpan): per frame, how many semitones down. A phrase is a run
 * of voiced frames with gaps under 200 ms; over its last `ms` the pitch glides down, slowly then faster, to `semitones`.
 * Uses no random numbers.
 */
export function phraseFall(track: PitchTrack, rate: number, f: { readonly semitones: number; readonly ms: number }): Float32Array {
  const frames = track.f0.length;
  const out = new Float32Array(frames);
  const gap = Math.round((rate * 0.2) / track.hop);
  const len = Math.max(1, Math.round((rate * f.ms) / 1000 / track.hop));
  let last = -1;
  let start = -1;
  const close = (end: number): void => {
    const from = Math.max(start, end - len + 1);
    for (let k = from; k <= end; k++) out[k] = f.semitones * ((k - from + 1) / (end - from + 1)) ** 1.6;
  };
  for (let i = 0; i < frames; i++) {
    if ((track.f0[i] ?? 0) <= 0) continue;
    if (last >= 0 && i - last > gap) close(last);
    if (last < 0 || i - last > gap) start = i;
    last = i;
  }
  if (last >= 0) close(last);
  return out;
}

export interface Tape {
  readonly perSecond: number;
  readonly ms: readonly [number, number];
  /** The slowest speed reached (0.5: half speed, an octave down). */
  readonly depth: number;
}

/** Tape slow-downs on words: the read speed sags from 1 to `depth` over the region, then snaps back. */
export function tape(x: Float32Array, rate: number, t: Tape, scale: number, r: Rng): Float32Array {
  const at = pick(onsets(x, rate), rate, x.length, t.perSecond * scale, 1.2, r);
  if (at.length === 0) return x;
  const pieces: Float32Array[] = [];
  let from = 0;
  for (const p of at) {
    const len = Math.round((between(r, t.ms[0], t.ms[1]) * rate) / 1000);
    if (p + len >= x.length) continue;
    pieces.push(x.subarray(from, p));
    const out: number[] = [];
    let pos = 0;
    while (pos < len) {
      const u = pos / len;
      out.push(interp(x, p + pos));
      pos += 1 - (1 - t.depth) * Math.min(1, u * 1.6);
    }
    pieces.push(Float32Array.from(out));
    from = p + len;
  }
  pieces.push(x.subarray(from));
  return join(pieces, rate, 0);
}

export interface Stretch {
  readonly perSecond: number;
  readonly ms: readonly [number, number];
  readonly factor: readonly [number, number];
}

/** Granular stretch: a word's region re-read by 35 ms grains at 1/factor speed with a little jitter. */
export function grainStretch(x: Float32Array, rate: number, s: Stretch, scale: number, r: Rng): Float32Array {
  const at = pick(onsets(x, rate), rate, x.length, s.perSecond * scale, 1.2, r);
  if (at.length === 0) return x;
  const grain = Math.round(rate * 0.035);
  const hop = Math.round(rate * 0.009);
  const pieces: Float32Array[] = [];
  let from = 0;
  for (const p of at) {
    const len = Math.round((between(r, s.ms[0], s.ms[1]) * rate) / 1000);
    if (p + len + grain >= x.length) continue;
    const factor = between(r, s.factor[0], s.factor[1]);
    const outLen = Math.round(len * factor);
    const out = new Float32Array(outLen + grain);
    const ws = new Float32Array(outLen + grain);
    for (let o = 0; o < outLen; o += hop) {
      const src = p + o / factor + between(r, -0.003, 0.003) * rate;
      for (let j = 0; j < grain; j++) {
        const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * j) / grain);
        out[o + j]! += w * interp(x, src + j);
        ws[o + j]! += w;
      }
    }
    // Crossfade the region's edges into the untouched audio (no clicks), then trim to the region's new length.
    const body = Float32Array.from(out.subarray(0, outLen), (v, i) => v / Math.max(ws[i]!, 0.5));
    const fade = Math.round(rate * 0.006);
    for (let i = 0; i < fade && i < body.length; i++) {
      body[i] = body[i]! * (i / fade) + (x[p + i] ?? 0) * (1 - i / fade);
      const e = body.length - 1 - i;
      body[e] = body[e]! * (i / fade) + (x[p + len - 1 - i] ?? 0) * (1 - i / fade);
    }
    pieces.push(x.subarray(from, p), body);
    from = p + len;
  }
  pieces.push(x.subarray(from));
  return join(pieces, rate, 0);
}

export interface Colour {
  readonly ring: { readonly freq: number; readonly mix: number };
  /** A tuned feedback comb: metallic or crystalline resonance. */
  readonly comb: { readonly freq: number; readonly feedback: number; readonly mix: number };
  /** Extra copies of the voice at small pitch offsets: a collective speaking as one. */
  readonly chorus: { readonly voices: number; readonly semitones: number; readonly mix: number };
  /** A second voice at an interval, slightly late: a symbiont echoing its host. */
  readonly double: { readonly semitones: number; readonly mix: number; readonly delayMs: number };
  /** M5-VOICE-05 timbre stages (tools/voice/timbre.ts), each optional: absent, the voice renders as before. */
  readonly vocoder?: Vocoder | undefined;
  readonly fry?: Fry | undefined;
  readonly wet?: Wet | undefined;
  readonly body?: Body | undefined;
  readonly sub?: Sub | undefined;
  readonly shine?: Shine | undefined;
  /** M5-VOICE-06: scales the translator's data chirps under this voice (absent: as the preset has them). */
  readonly chirps?: number | undefined;
}

export function comb(x: Float32Array, rate: number, c: Colour['comb']): Float32Array {
  if (c.mix <= 0) return x;
  const d = rate / c.freq;
  const buf = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    buf[i] = x[i]! + interp(buf, i - d) * c.feedback;
    x[i] = x[i]! * (1 - c.mix) + buf[i]! * (1 - c.feedback) * c.mix;
  }
  return x;
}

export interface Glitch {
  readonly repeats: Repeats;
  readonly tape: Tape;
  readonly stretch: Stretch;
}

/**
 * The voice stages on one rendered segment, in order: word repeats, pitch and formant motion (PSOLA, with the
 * chorus and double copies), tape slow-downs, granular stretches. `glitchScale` scales the rates of the last
 * three and of the repeats (the translator's state: booting is far glitchier than working).
 */
export function voiceMotion(input: Float32Array, rate: number, m: Motion, g: Glitch, c: Colour, scale: MotionScale & { readonly glitch: number }, r: Rng): Float32Array {
  const rep = wordRepeats(input, rate, g.repeats, scale.glitch, r);
  const x = rep.x;
  const track = pitchTrack(x, rate);
  const marks = pitchMarks(x, rate, track);
  const control = motionControl(x, rate, track, m, scale, rep.regions, r);
  let y = psola(x, rate, track, marks, control);
  if (c.chorus.voices > 0 && c.chorus.mix > 0) {
    const mix = new Float32Array(y.length);
    for (let v = 0; v < c.chorus.voices; v++) {
      const off = (v % 2 === 0 ? 1 : -1) * c.chorus.semitones * (1 + Math.floor(v / 2) * 0.6);
      const delay = Math.round(rate * between(r, 0.008, 0.028));
      const copy = psola(x, rate, track, marks, (f, f0) => {
        const base = control(f, f0);
        return { ratio: base.ratio * semis(off + 0.15 * Math.sin(f * 0.02 + v)), formant: base.formant * semis(off * 0.3) };
      }, delay);
      for (let i = 0; i < y.length; i++) mix[i]! += copy[i]! / c.chorus.voices;
    }
    for (let i = 0; i < y.length; i++) y[i] = y[i]! * (1 - c.chorus.mix * 0.5) + mix[i]! * c.chorus.mix;
  }
  if (c.double.mix > 0) {
    const copy = psola(x, rate, track, marks, (f, f0) => {
      const base = control(f, f0);
      return { ratio: base.ratio * semis(c.double.semitones), formant: base.formant * semis(c.double.semitones * 0.4) };
    }, Math.round((c.double.delayMs * rate) / 1000));
    for (let i = 0; i < y.length; i++) y[i] = y[i]! * (1 - c.double.mix * 0.4) + copy[i]! * c.double.mix;
  }
  y = tape(y, rate, g.tape, scale.glitch, r);
  y = grainStretch(y, rate, g.stretch, scale.glitch, r);
  return y;
}
