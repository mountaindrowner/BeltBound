/**
 * Timbre stages (M5-VOICE-05, the owner's casting review): optional colour a profile can ask for on top of the
 * M5-VOICE-02 ring, comb, chorus and double. Pure functions on mono Float32 PCM with a seeded random source, so a
 * line always renders the same; a profile without these keys renders exactly as before. Authoring only.
 *
 * Before the comms band (on the voice itself):
 * - `vocoder`: a channel vocoder, the voice's band envelopes imposed on a buzzy saw or square carrier that follows
 *   the voice's own pitch (or holds one note), mixed with the dry voice so the words stay clear: a robot's buzz.
 * - `fry`: vocal fry and grit, the voice chopped by an irregular glottal pulse train with a little rasp: gravel.
 * - `wet`: a resonance that sweeps quickly and unevenly through the voice: a liquid, gurgling wetness.
 *
 * After the comms band (so their low end and high shine survive it):
 * - `body`: the space the voice is in: a low-pass muffle, resonant peaks and a short tuned body (a comb), and a few
 *   early reflections (a voice in a jar, a voice under water).
 * - `sub`: a bass rumble that follows the voice: its fundamental and the octave below, rebuilt from the pitch,
 *   roughened by a slow growl.
 * - `shine`: a crystal shine: the voice's upper band through a high tuned comb, frequency-shifted and shimmering.
 */
import { biquad, envelope, type Rng } from './dsp.ts';
import { pitchTrack } from './motion.ts';

const TAU = 2 * Math.PI;
const between = (r: Rng, lo: number, hi: number): number => lo + (hi - lo) * r.next();

function rms(x: Float32Array): number {
  let s = 0;
  for (const v of x) s += v * v;
  return Math.sqrt(s / Math.max(1, x.length));
}

export interface Vocoder {
  /** Number of analysis bands, log-spaced between `low` and `high` Hz. */
  readonly bands: number;
  readonly low: number;
  readonly high: number;
  /** Wet share (0 = the dry voice only). */
  readonly mix: number;
  readonly carrier: 'saw' | 'square';
  /** The carrier's note in Hz when it does not follow the voice (`follow` 0), and where an unvoiced run holds. */
  readonly hz: number;
  /** 1 = the carrier follows the voice's pitch, 0 = it holds `hz`; between: a geometric mix of the two. */
  readonly follow: number;
  /** Snap the carrier's pitch to steps of this many semitones (0 = off). */
  readonly quantize: number;
  /** Noise in the carrier (consonants), 0-1; unvoiced frames are always noise. */
  readonly noise: number;
}

/** A channel vocoder: band envelopes of the voice on a pitched carrier, mixed with the dry voice. */
export function vocoder(x: Float32Array, rate: number, v: Vocoder, r: Rng): Float32Array {
  if (v.mix <= 0 || x.length === 0) return x;
  const track = pitchTrack(x, rate, 65, 600);
  const n = x.length;
  // The carrier: a saw or square at the (smoothed) pitch, noise where the voice is unvoiced.
  const carrier = new Float32Array(n);
  const voicedAmt = new Float32Array(n);
  let ph = 0;
  let held = v.hz;
  let f = v.hz;
  let vs = 0;
  for (let i = 0; i < n; i++) {
    const f0 = track.f0[Math.min(track.f0.length - 1, Math.floor(i / track.hop))] ?? 0;
    if (f0 > 0) held = f0;
    let target = v.hz ** (1 - v.follow) * held ** v.follow;
    if (v.quantize > 0) target = 55 * 2 ** (Math.round((12 * Math.log2(target / 55)) / v.quantize) * v.quantize / 12);
    f += (target - f) * (v.quantize > 0 ? 0.02 : 0.004);
    vs += ((f0 > 0 ? 1 : 0) - vs) * 0.003;
    ph = (ph + f / rate) % 1;
    const osc = v.carrier === 'saw' ? 2 * ph - 1 : ph < 0.5 ? 1 : -1;
    const noise = r.next() * 2 - 1;
    const voiced = vs * (1 - v.noise);
    carrier[i] = osc * voiced + noise * (1 - voiced) * 0.6;
    voicedAmt[i] = vs;
  }
  const out = new Float32Array(n);
  const ratio = (v.high / v.low) ** (1 / v.bands);
  const q = 1 / (Math.sqrt(ratio) - 1 / Math.sqrt(ratio));
  const att = Math.exp(-1 / (rate * 0.002));
  const rel = Math.exp(-1 / (rate * 0.018));
  for (let b = 0; b < v.bands; b++) {
    const fc = v.low * ratio ** (b + 0.5);
    const mod = biquad(biquad(Float32Array.from(x), rate, 'bandpass', fc, q), rate, 'bandpass', fc, q);
    const car = biquad(biquad(Float32Array.from(carrier), rate, 'bandpass', fc, q), rate, 'bandpass', fc, q);
    let env = 0;
    for (let i = 0; i < n; i++) {
      const a = Math.abs(mod[i]!);
      env = a > env ? att * env + (1 - att) * a : rel * env + (1 - rel) * a;
      out[i]! += car[i]! * env;
    }
  }
  // Same loudness as the dry voice, then the mix.
  const g = rms(x) / (rms(out) || 1);
  for (let i = 0; i < n; i++) x[i] = x[i]! * (1 - v.mix) + out[i]! * g * v.mix;
  return x;
}

export interface Fry {
  /** Glottal pulses per second (a creak: 25-60). */
  readonly rate: number;
  /** How far the level falls between pulses (0-1). */
  readonly depth: number;
  /** Random spread of the pulse spacing (0-1): the irregularity that makes it gravel, not a buzz. */
  readonly jitter: number;
  /** Rasp: band-limited noise riding the voice's own envelope (0-1). */
  readonly grit: number;
}

/** Vocal fry and grit: an irregular pulse train chops the voice, and a little rasp follows its level. */
export function fry(x: Float32Array, rate: number, fr: Fry, r: Rng): Float32Array {
  if (fr.depth <= 0 && fr.grit <= 0) return x;
  const env = envelope(x, rate, 15);
  const noise = Float32Array.from({ length: x.length }, () => r.next() * 2 - 1);
  biquad(noise, rate, 'bandpass', 1400, 0.7);
  const nr = rms(noise) || 1;
  let next = 0;
  let last = 0;
  let period = rate / fr.rate;
  for (let i = 0; i < x.length; i++) {
    if (i >= next) {
      last = i;
      period = (rate / fr.rate) * (1 + fr.jitter * between(r, -1, 1));
      next = i + period;
    }
    const t = (i - last) / period;
    const g = 1 - fr.depth * (1 - Math.exp(-t * 6)) * (0.6 + 0.4 * t);
    x[i] = x[i]! * g + (noise[i]! / nr) * env[i]! * fr.grit * (1.2 - t);
  }
  return x;
}

export interface Wet {
  /** How fast the resonance moves (Hz). */
  readonly rate: number;
  /** Centre of the sweep (Hz). */
  readonly freq: number;
  /** Sweep depth as a share of the centre (0-1). */
  readonly depth: number;
  readonly mix: number;
}

/** A liquid wobble: the voice through a narrow resonance that sweeps quickly and unevenly, mixed in. */
export function wet(x: Float32Array, rate: number, w: Wet, r: Rng): Float32Array {
  if (w.mix <= 0) return x;
  const out = new Float32Array(x.length);
  let ph = r.next() * TAU;
  let ph2 = r.next() * TAU;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    ph += (TAU * w.rate) / rate;
    ph2 += (TAU * w.rate * 0.37) / rate;
    const f = w.freq * (1 + w.depth * (0.7 * Math.sin(ph) + 0.3 * Math.sin(ph2 + Math.sin(ph))));
    const wv = (TAU * Math.max(80, f)) / rate;
    const q = 0.97;
    const y = x[i]! * (1 - q) + 2 * q * Math.cos(wv) * y1 - q * q * y2;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  const g = rms(x) / (rms(out) || 1);
  for (let i = 0; i < x.length; i++) x[i] = x[i]! * (1 - w.mix * 0.5) + out[i]! * g * w.mix;
  return x;
}

export interface Body {
  /** Low-pass corner in Hz (24 dB per octave), 0 = none: the muffle. */
  readonly lowpass: number;
  /** Resonant peaks: a band-passed copy added back at `gain`. */
  readonly peaks: readonly { readonly freq: number; readonly gain: number; readonly q: number }[];
  /** A short tuned body: a feedback comb (a bottle's or a jar's ring). */
  readonly comb: { readonly freq: number; readonly feedback: number; readonly mix: number };
  /** Early reflections in ms, each `decay` quieter than the last, mixed in at `mix`: a small hard space. */
  readonly room: { readonly ms: readonly number[]; readonly decay: number; readonly mix: number };
}

/** The space a voice is in: muffle, resonant peaks, a tuned body and a few early reflections. */
export function body(x: Float32Array, rate: number, b: Body): Float32Array {
  if (b.lowpass > 0) for (let k = 0; k < 2; k++) biquad(x, rate, 'lowpass', b.lowpass, 0.707);
  if (b.peaks.length > 0) {
    const add = new Float32Array(x.length);
    for (const p of b.peaks) {
      const c = biquad(Float32Array.from(x), rate, 'bandpass', p.freq, p.q);
      for (let i = 0; i < x.length; i++) add[i]! += c[i]! * p.gain;
    }
    for (let i = 0; i < x.length; i++) x[i]! += add[i]!;
  }
  if (b.comb.mix > 0) {
    const d = rate / b.comb.freq;
    const buf = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) {
      const j = i - d;
      const k = Math.floor(j);
      const f = j - k;
      const back = k >= 0 ? buf[k]! * (1 - f) + (buf[k + 1] ?? 0) * f : 0;
      buf[i] = x[i]! + back * b.comb.feedback;
      x[i] = x[i]! * (1 - b.comb.mix) + buf[i]! * (1 - b.comb.feedback) * b.comb.mix;
    }
  }
  if (b.room.mix > 0 && b.room.ms.length > 0) {
    const dry = Float32Array.from(x);
    let g = 1;
    for (const ms of b.room.ms) {
      const d = Math.round((rate * ms) / 1000);
      for (let i = d; i < x.length; i++) x[i]! += dry[i - d]! * g * b.room.mix;
      g *= b.room.decay;
    }
  }
  return x;
}

export interface Sub {
  /** Level of the rebuilt fundamental, relative to the voice. */
  readonly fundamental: number;
  /** Level of the octave below. */
  readonly octave: number;
  /** Slow random roughness on the rumble (0-1). */
  readonly growl: number;
  /** Low-pass on the rumble (Hz). */
  readonly lowpass: number;
}

/** A bass rumble under the voice: its fundamental and the octave below rebuilt from the pitch track, growled. */
export function sub(x: Float32Array, rate: number, s: Sub, r: Rng): Float32Array {
  if (s.fundamental <= 0 && s.octave <= 0) return x;
  const track = pitchTrack(x, rate, 50, 300);
  const env = envelope(x, rate, 25);
  const n = x.length;
  const out = new Float32Array(n);
  let ph = 0;
  let f = 0;
  let held = 0;
  let on = 0;
  let growl = 0;
  let target = 0;
  for (let i = 0; i < n; i++) {
    const f0 = track.f0[Math.min(track.f0.length - 1, Math.floor(i / track.hop))] ?? 0;
    if (f0 > 0) held = f0;
    on += ((f0 > 0 ? 1 : 0) - on) * 0.002;
    if (held <= 0) continue;
    f = f === 0 ? held : f + (held - f) * 0.01;
    ph += (TAU * f) / rate / 2;
    if (i % Math.round(rate / 30) === 0) target = between(r, -1, 1);
    growl += (target - growl) * 0.004;
    const tone = s.fundamental * Math.sin(2 * ph) + s.octave * Math.sin(ph) * (1 + 0.6 * Math.sin(2 * ph));
    out[i] = tone * env[i]! * on * (1 + s.growl * growl);
  }
  for (let k = 0; k < 2; k++) biquad(out, rate, 'lowpass', s.lowpass, 0.707);
  biquad(out, rate, 'highpass', 35, 0.707);
  // Scale so `fundamental` 1 sits at the voice's own level.
  const g = (rms(x) / (rms(out) || 1)) * Math.max(s.fundamental, s.octave);
  for (let i = 0; i < n; i++) x[i]! += out[i]! * g;
  return x;
}

export interface Shine {
  /** High-pass on the voice copy that feeds the shine (Hz). */
  readonly from: number;
  /** The comb's tuning (Hz) and feedback: the crystal's ring. */
  readonly freq: number;
  readonly feedback: number;
  /** Frequency shift of the shine (Hz, 0 = none): inharmonic sparkle. */
  readonly shift: number;
  /** Tremolo on the shine (Hz): the shimmer. */
  readonly shimmer: number;
  readonly mix: number;
}

/** A crystal shine over the voice: its upper band rung through a high comb, shifted, shimmering, mixed in. */
export function shine(x: Float32Array, rate: number, s: Shine, r: Rng): Float32Array {
  if (s.mix <= 0) return x;
  const hi = Float32Array.from(x);
  for (let k = 0; k < 2; k++) biquad(hi, rate, 'highpass', s.from, 0.707);
  const d = rate / s.freq;
  const buf = new Float32Array(hi.length);
  for (let i = 0; i < hi.length; i++) {
    const j = i - d;
    const k = Math.floor(j);
    const f = j - k;
    const back = k >= 0 ? buf[k]! * (1 - f) + (buf[k + 1] ?? 0) * f : 0;
    buf[i] = hi[i]! + back * s.feedback;
  }
  // A frequency shift by single-sideband-ish ring modulation: the ring's partials move off the harmonic series.
  const ph0 = r.next() * TAU;
  const out = new Float32Array(hi.length);
  for (let i = 0; i < hi.length; i++) {
    const v = buf[i]! * (1 - s.feedback);
    const shifted = s.shift > 0 ? 0.5 * v + 0.5 * v * Math.cos(ph0 + (TAU * s.shift * i) / rate) : v;
    out[i] = shifted * (0.65 + 0.35 * Math.sin((TAU * s.shimmer * i) / rate + ph0));
  }
  for (let k = 0; k < 2; k++) biquad(out, rate, 'highpass', s.from, 0.707);
  const g = rms(hi) / (rms(out) || 1);
  for (let i = 0; i < x.length; i++) x[i]! += out[i]! * g * s.mix;
  return x;
}
