/**
 * The translator chain (M5-VOICE-01): what the Kestrel's translator does to a rendered line. Pure functions on
 * mono Float32 PCM with a seeded random source, so the same recipe always renders the same clip. Used by
 * tools/voice/render.ts (an authoring tool); the game plays the finished files and runs none of this.
 *
 * Order: the voice motion of the speaker's species profile (tools/voice/motion.ts, M5-VOICE-02), then
 * stutters, warble (pitch wobble from a modulated delay), ring modulation, the species comb and a flanger,
 * the band-pass "comms" colour, species stims in the pauses (tools/voice/stims.ts), bit-crush with
 * sample-rate reduction, dropouts, data chirps, and crackle on top.
 */

import { biquad, envelope, join, type Rng } from './dsp.ts';

import { comb, voiceMotion, type Colour, type Glitch, type Motion, type MotionScale } from './motion.ts';
import { stimsAtPauses, type Stims } from './stims.ts';
import { body, fry, shine, sub, vocoder, wet } from './timbre.ts';

export { biquad, envelope, join, peak, rng, seedOf, type Rng } from './dsp.ts';
export { clickRun, mandibleClick, type Clicks } from './stims.ts';

const between = (r: Rng, lo: number, hi: number): number => lo + (hi - lo) * r.next();

export interface Stutter { readonly perSecond: number; readonly sliceMs: readonly [number, number]; readonly repeats: readonly [number, number] }
/** Repeat short slices of voiced audio ("c-c-contractor"): the clip gets a little longer. */
export function stutters(x: Float32Array, rate: number, s: Stutter, r: Rng): Float32Array {
  if (s.perSecond <= 0) return x;
  const env = envelope(x, rate);
  let peak = 0;
  for (const v of env) peak = Math.max(peak, v);
  // Where: voiced points (a stutter on silence is inaudible), at least 0.3 s apart, about perSecond of them.
  const voiced: number[] = [];
  for (let i = Math.round(rate * 0.05); i < x.length - Math.round(rate * 0.1); i += Math.round(rate * 0.01)) if (env[i]! > peak * 0.3) voiced.push(i);
  const want = Math.floor((s.perSecond * x.length) / rate + r.next());
  const at: number[] = [];
  for (let tries = 0; at.length < want && tries < want * 20 && voiced.length > 0; tries++) {
    const p = voiced[Math.floor(r.next() * voiced.length)]!;
    if (at.every((q) => Math.abs(q - p) > rate * 0.3)) at.push(p);
  }
  at.sort((a, b) => a - b);
  // Each: a slice repeated a few times with a short fade-in, the translator re-buffering ("c-c-contractor").
  const pieces: Float32Array[] = [];
  let from = 0;
  for (const p of at) {
    pieces.push(x.subarray(from, p));
    const len = Math.round((between(r, s.sliceMs[0], s.sliceMs[1]) * rate) / 1000);
    const reps = s.repeats[0] + Math.floor(r.next() * (s.repeats[1] - s.repeats[0] + 1));
    const slice = Float32Array.from(x.subarray(p, Math.min(x.length, p + len)), (v, j) => v * Math.min(1, j / 48));
    for (let k = 0; k < reps; k++) pieces.push(slice);
    from = p;
  }
  pieces.push(x.subarray(from));
  return join(pieces, rate, 0);
}

export interface Warble { readonly rate: number; readonly depthMs: number; readonly driftMs: number }
/** Pitch wobble: read through a delay line whose length swings with an LFO plus a slow random drift. */
export function warble(x: Float32Array, rate: number, w: Warble, r: Rng): Float32Array {
  if (w.depthMs <= 0 && w.driftMs <= 0) return x;
  const out = new Float32Array(x.length);
  const base = ((w.depthMs + w.driftMs) * rate) / 1000 + 2;
  let drift = 0;
  let target = 0;
  const phase = r.next() * Math.PI * 2;
  for (let i = 0; i < x.length; i++) {
    if (i % Math.round(rate * 0.18) === 0) target = between(r, -1, 1);
    drift += (target - drift) * (6 / rate);
    const d = base + (Math.sin(phase + (2 * Math.PI * w.rate * i) / rate) * w.depthMs * rate) / 1000 + (drift * w.driftMs * rate) / 1000;
    const p = i - d;
    const j = Math.floor(p);
    const f = p - j;
    out[i] = (x[j] ?? 0) * (1 - f) + (x[j + 1] ?? 0) * f;
  }
  return out;
}

export interface Ring { readonly freq: number; readonly mix: number }
export function ringMod(x: Float32Array, rate: number, m: Ring): Float32Array {
  if (m.mix <= 0) return x;
  for (let i = 0; i < x.length; i++) x[i] = x[i]! * (1 - m.mix) + x[i]! * Math.sin((2 * Math.PI * m.freq * i) / rate) * m.mix;
  return x;
}

export interface Flanger { readonly delayMs: number; readonly depthMs: number; readonly rate: number; readonly feedback: number; readonly mix: number }
export function flanger(x: Float32Array, rate: number, f: Flanger): Float32Array {
  if (f.mix <= 0) return x;
  const out = new Float32Array(x.length);
  const buf = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const d = ((f.delayMs + f.depthMs * (0.5 + 0.5 * Math.sin((2 * Math.PI * f.rate * i) / rate))) * rate) / 1000;
    const p = i - d;
    const j = Math.floor(p);
    const t = p - j;
    const delayed = (buf[j] ?? 0) * (1 - t) + (buf[j + 1] ?? 0) * t;
    buf[i] = x[i]! + delayed * f.feedback;
    out[i] = x[i]! * (1 - f.mix) + delayed * f.mix;
  }
  return out;
}

export interface Band { readonly low: number; readonly high: number }
/** The comms colour: two-pole high-pass and low-pass, each twice (24 dB/octave skirts). */
export function band(x: Float32Array, rate: number, b: Band): Float32Array {
  for (let k = 0; k < 2; k++) {
    biquad(x, rate, 'highpass', b.low, 0.707);
    biquad(x, rate, 'lowpass', b.high, 0.707);
  }
  return x;
}

export interface Crush { readonly bits: number; readonly holdHz: number; readonly mix: number }
/** Bit-crush and sample-and-hold rate reduction, mixed with the clean signal. */
export function crush(x: Float32Array, rate: number, c: Crush): Float32Array {
  if (c.mix <= 0) return x;
  const levels = 2 ** (c.bits - 1);
  const step = rate / c.holdHz;
  let held = 0;
  let next = 0;
  for (let i = 0; i < x.length; i++) {
    if (i >= next) {
      held = Math.round(x[i]! * levels) / levels;
      next += step;
    }
    x[i] = x[i]! * (1 - c.mix) + held * c.mix;
  }
  return x;
}

export interface Dropout { readonly perSecond: number; readonly ms: readonly [number, number]; readonly floor: number }
/** The signal briefly falls away (a weak link), with short ramps so it does not click. */
export function dropouts(x: Float32Array, rate: number, d: Dropout, r: Rng): Float32Array {
  const count = Math.round((d.perSecond * x.length) / rate);
  const ramp = Math.round(rate * 0.004);
  for (let k = 0; k < count; k++) {
    const at = Math.floor(between(r, 0.1, 0.95) * x.length);
    const len = Math.round((between(r, d.ms[0], d.ms[1]) * rate) / 1000);
    for (let i = 0; i < len + 2 * ramp && at + i < x.length; i++) {
      const g = i < ramp ? 1 - (1 - d.floor) * (i / ramp) : i > len + ramp ? d.floor + (1 - d.floor) * ((i - len - ramp) / ramp) : d.floor;
      x[at + i]! *= g;
    }
  }
  return x;
}

export interface Chirp { readonly perSecond: number; readonly ms: readonly [number, number]; readonly level: number }
/** Data chirps: a few milliseconds of the line replaced by a square-wave squawk (the translator thinking out loud). */
export function chirps(x: Float32Array, rate: number, c: Chirp, r: Rng): Float32Array {
  const count = Math.round((c.perSecond * x.length) / rate);
  for (let k = 0; k < count; k++) {
    const at = Math.floor(between(r, 0.05, 0.95) * x.length);
    const len = Math.round((between(r, c.ms[0], c.ms[1]) * rate) / 1000);
    const f0 = between(r, 700, 2400);
    const f1 = f0 * between(r, 0.5, 2);
    let ph = 0;
    for (let i = 0; i < len && at + i < x.length; i++) {
      const f = f0 + ((f1 - f0) * i) / len;
      ph += (2 * Math.PI * f) / rate;
      const env = Math.min(1, i / 40, (len - i) / 40);
      x[at + i] = x[at + i]! * 0.15 + (Math.sin(ph) > 0 ? 1 : -1) * c.level * env;
    }
  }
  return x;
}

export interface Crackle { readonly perSecond: number; readonly level: number; readonly hiss: number }
/** Crackle (sparse impulsive pops) and a faint hiss bed. */
export function crackle(x: Float32Array, rate: number, c: Crackle, r: Rng): Float32Array {
  const hiss = new Float32Array(x.length);
  for (let i = 0; i < hiss.length; i++) hiss[i] = (r.next() * 2 - 1) * c.hiss;
  biquad(hiss, rate, 'bandpass', 2500, 0.6);
  for (let i = 0; i < x.length; i++) x[i]! += hiss[i]!;
  const count = Math.round((c.perSecond * x.length) / rate);
  for (let k = 0; k < count; k++) {
    const at = Math.floor(r.next() * x.length);
    const amp = c.level * between(r, 0.4, 1) * (r.next() < 0.5 ? -1 : 1);
    const len = Math.round(rate * between(r, 0.0008, 0.003));
    for (let i = 0; i < len && at + i < x.length; i++) x[at + i]! += amp * Math.exp((-5 * i) / len) * (r.next() * 2 - 1);
  }
  return x;
}

export interface Radio {
  readonly presence: { readonly freq: number; readonly gain: number; readonly q: number };
  readonly compress: { readonly threshold: number; readonly ratio: number };
  readonly drive: number;
  readonly fade: { readonly perSecond: number; readonly depth: number };
  readonly static: { readonly bed: number; readonly pause: number };
  readonly whine: { readonly freq: number; readonly level: number };
  readonly squelch: { readonly ms: number; readonly level: number };
}
/**
 * A distant radio link (owner request 2026-12-01, humans over comms): runs after the comms band. A mid presence
 * lift and a fast, hard compressor flatten the voice like a handset speaker (less body, less closeness), a soft
 * clip saturates it, the band is applied again so the clip's harmonics stay inside it, the signal fades slowly in
 * and out, a band-limited static bed is always there and rises in the pauses (the receiver's gain chases the
 * noise), a faint heterodyne whine wanders under it, and a burst of squelch marks the key-up and key-down.
 */
export function radio(x: Float32Array, rate: number, b: Band, d: Radio, r: Rng): Float32Array {
  // Presence: add a band-passed copy (a peak EQ around the handset's resonance).
  if (d.presence.gain > 0) {
    const mid = Float32Array.from(x);
    biquad(mid, rate, 'bandpass', d.presence.freq, d.presence.q);
    for (let i = 0; i < x.length; i++) x[i]! += mid[i]! * d.presence.gain;
  }
  // Compressor: fast attack, short release, on the peak envelope; flattens the dynamics.
  let pk = 0;
  for (const v of x) pk = Math.max(pk, Math.abs(v));
  if (pk > 0) for (let i = 0; i < x.length; i++) x[i]! /= pk;
  const att = Math.exp(-1 / (rate * 0.002)), rel = Math.exp(-1 / (rate * 0.06));
  let env = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]!);
    env = a > env ? att * env + (1 - att) * a : rel * env + (1 - rel) * a;
    const over = env > d.compress.threshold ? d.compress.threshold * (env / d.compress.threshold) ** (1 / d.compress.ratio) : env;
    x[i]! *= env > 1e-6 ? over / env : 1;
  }
  // Make-up and soft clip (saturation): tanh with drive, normalised so a full-scale sample stays near full scale.
  const makeup = 1 / d.compress.threshold ** (1 - 1 / d.compress.ratio);
  const norm = Math.tanh(1 + d.drive);
  for (let i = 0; i < x.length; i++) x[i] = d.drive > 0 ? Math.tanh(x[i]! * makeup * (1 + d.drive)) / norm : x[i]! * makeup;
  band(x, rate, b);
  // Fading (QSB): a slow random gain curve, smoothed, dipping by up to `depth`.
  if (d.fade.perSecond > 0 && d.fade.depth > 0) {
    const n = Math.max(2, Math.ceil((x.length / rate) * d.fade.perSecond) + 2);
    const pts = Array.from({ length: n }, () => 1 - d.fade.depth * r.next() ** 2);
    for (let i = 0; i < x.length; i++) {
      const t = (i / x.length) * (n - 1), k = Math.floor(t), f = t - k;
      const s = (1 - Math.cos(Math.PI * f)) / 2;
      x[i]! *= pts[k]! * (1 - s) + pts[Math.min(n - 1, k + 1)]! * s;
    }
  }
  // Squelch tails: the key-up burst before the voice and the key-down burst after it.
  const sq = Math.round((rate * d.squelch.ms) / 1000);
  const out = new Float32Array(x.length + 2 * sq);
  out.set(x, sq);
  // Static: noise in the band, louder where the voice is quiet.
  const loud = envelope(out, rate, 40);
  let top = 0;
  for (const v of loud) top = Math.max(top, v);
  const noise = new Float32Array(out.length);
  for (let i = 0; i < noise.length; i++) noise[i] = r.next() * 2 - 1;
  band(noise, rate, b);
  biquad(noise, rate, 'bandpass', 1800, 0.5);
  let nk = 0;
  for (const v of noise) nk = Math.max(nk, Math.abs(v));
  let ph = 0, wf = d.whine.freq;
  for (let i = 0; i < out.length; i++) {
    const quiet = top > 0 ? 1 - Math.min(1, loud[i]! / (top * 0.35)) : 1;
    const inSquelch = i < sq ? 1 - i / Math.max(1, sq) * 0.6 : i >= out.length - sq ? 0.4 + 0.6 * ((i - (out.length - sq)) / Math.max(1, sq)) : 0;
    const level = d.static.bed + d.static.pause * quiet + d.squelch.level * inSquelch;
    out[i]! += (nk > 0 ? noise[i]! / nk : 0) * level;
    if (d.whine.level > 0) {
      wf += (r.next() - 0.5) * 0.4;
      wf = Math.min(d.whine.freq * 1.15, Math.max(d.whine.freq * 0.85, wf));
      ph += (2 * Math.PI * wf) / rate;
      out[i]! += Math.sin(ph) * d.whine.level * (0.5 + 0.5 * quiet);
    }
  }
  // Clicks on key-up and key-down.
  for (const at of [Math.max(0, sq - 1), Math.min(out.length - 1, out.length - sq)]) for (let i = 0; i < Math.round(rate * 0.003) && at + i < out.length; i++) out[at + i]! += 0.25 * Math.exp((-6 * i) / (rate * 0.003)) * (r.next() * 2 - 1);
  return out;
}

export interface Preset {
  readonly warble: Warble;
  readonly ring: Ring;
  readonly flanger: Flanger;
  readonly band: Band;
  readonly crush: Crush;
  readonly stutter: Stutter;
  readonly dropout: Dropout;
  readonly chirp: Chirp;
  readonly crackle: Crackle;
  readonly radio?: Radio;
  /** How hard the translator's state bends the species' voice motion (M5-VOICE-02): 1 = the profile as written. */
  readonly motion: MotionScale & { readonly glitch: number };
}

/** A species' voice as the chain needs it (M5-VOICE-02; from audio/voice/profiles.json). */
export interface VoiceProfile {
  readonly motion: Motion;
  readonly glitch: Glitch;
  readonly colour: Colour;
  readonly stims: Stims | null;
}

/**
 * The whole chain on one rendered segment. First the voice itself moves (the species profile scaled by the
 * translator state: word repeats with pitch steps, PSOLA pitch drift, wobble and jumps with the formant
 * shift, chorus or double voice, tape slow-downs, granular stretches), then the translator's fuzz on top:
 * stutters, warble, ring modulation (translator and species), the species comb, flanger, comms band, stims in
 * the pauses, bit-crush, dropouts, data chirps and crackle. `profile` null: the fuzz alone (M5-VOICE-01).
 */
export function translate(input: Float32Array, rate: number, p: Preset, profile: VoiceProfile | null, r: Rng): Float32Array {
  let x = profile ? voiceMotion(input, rate, profile.motion, profile.glitch, profile.colour, p.motion, r) : input;
  // The voice's own timbre (M5-VOICE-05): gravel, a vocoder's buzz, a liquid wobble. Absent keys draw no random numbers.
  if (profile?.colour.fry) x = fry(x, rate, profile.colour.fry, r);
  if (profile?.colour.vocoder) x = vocoder(x, rate, profile.colour.vocoder, r);
  if (profile?.colour.wet) x = wet(x, rate, profile.colour.wet, r);
  x = stutters(x, rate, p.stutter, r);
  x = warble(x, rate, p.warble, r);
  x = ringMod(x, rate, p.ring);
  if (profile) {
    x = ringMod(x, rate, profile.colour.ring);
    x = comb(x, rate, profile.colour.comb);
  }
  x = flanger(x, rate, p.flanger);
  x = band(x, rate, p.band);
  if (p.radio) x = radio(x, rate, p.band, p.radio, r);
  if (profile?.stims) x = stimsAtPauses(x, rate, profile.stims, r);
  // After the band, so the rumble's low end and the crystal's shine survive it; the space last, around everything.
  if (profile?.colour.sub) x = sub(x, rate, profile.colour.sub, r);
  if (profile?.colour.shine) x = shine(x, rate, profile.colour.shine, r);
  if (profile?.colour.body) x = body(x, rate, profile.colour.body);
  x = crush(x, rate, p.crush);
  x = dropouts(x, rate, p.dropout, r);
  // A voice may soften the translator's data chirps (M5-VOICE-06, Tessel); absent, the preset's own.
  x = chirps(x, rate, profile?.colour.chirps !== undefined ? { ...p.chirp, level: p.chirp.level * profile.colour.chirps } : p.chirp, r);
  x = crackle(x, rate, p.crackle, r);
  // The crush and the pops alias up to the top of the spectrum: a last gentle low-pass keeps the digital grit and loses the fizz.
  return biquad(x, rate, 'lowpass', Math.min(rate * 0.4, p.band.high * 2), 0.6);
}

/**
 * A lookahead peak limiter: the gain each sample needs to stay under `ceiling`, min-filtered over the lookahead,
 * box-averaged over the same length (so the gain is already down when the peak arrives, without a click), and
 * allowed to recover only at the release rate. Pops and clicks then stop deciding how loud the speech can be.
 */
export function limit(x: Float32Array, rate: number, ceiling: number, lookaheadMs = 3, releaseMs = 60): Float32Array {
  const la = Math.max(1, Math.round((rate * lookaheadMs) / 1000));
  const need = Float32Array.from(x, (v) => (Math.abs(v) > ceiling ? ceiling / Math.abs(v) : 1));
  const low = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    let m = 1;
    for (let j = i; j <= i + la && j < x.length; j++) m = Math.min(m, need[j]!);
    low[i] = m;
  }
  const rel = 1 - Math.exp(-1 / ((rate * releaseMs) / 1000));
  const out = new Float32Array(x.length);
  let sum = 0;
  let g = 1;
  for (let i = 0; i < x.length; i++) {
    sum += low[i]!;
    if (i > la) sum -= low[i - la - 1]!;
    const box = sum / Math.min(i + 1, la + 1);
    g = Math.min(box, g + (1 - g) * rel);
    out[i] = x[i]! * g;
  }
  return out;
}

