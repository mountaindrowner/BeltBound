/**
 * The translator chain (M5-VOICE-01): what the Kestrel's translator does to a rendered line. Pure functions on
 * mono Float32 PCM with a seeded random source, so the same recipe always renders the same clip. Used by
 * tools/voice/render.ts (an authoring tool); the game plays the finished files and runs none of this.
 *
 * Order: stutters (the structure), warble (pitch wobble from a modulated delay), ring modulation and a
 * flanger, the band-pass "comms" colour, mandible clicks for species that have them, bit-crush with
 * sample-rate reduction, dropouts, data chirps, and crackle on top.
 */

export interface Rng {
  next(): number;
}

/** mulberry32: small, fast, deterministic. */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return {
    next(): number {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

/** A stable 32-bit seed from a string (FNV-1a). */
export function seedOf(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

const between = (r: Rng, lo: number, hi: number): number => lo + (hi - lo) * r.next();

/** RBJ cookbook biquad, applied in place. */
export function biquad(x: Float32Array, rate: number, type: 'lowpass' | 'highpass' | 'bandpass', freq: number, q: number): Float32Array {
  const w = (2 * Math.PI * Math.min(freq, rate * 0.45)) / rate;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  let b0: number, b1: number, b2: number;
  if (type === 'lowpass') [b0, b1, b2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
  else if (type === 'highpass') [b0, b1, b2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
  else [b0, b1, b2] = [alpha, 0, -alpha];
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    const y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
  return x;
}

/** Short-window RMS envelope (one value per sample, via a running sum). */
export function envelope(x: Float32Array, rate: number, windowMs = 20): Float32Array {
  const n = Math.max(1, Math.round((rate * windowMs) / 1000));
  const out = new Float32Array(x.length);
  let sum = 0;
  for (let i = 0; i < x.length; i++) {
    sum += x[i]! * x[i]!;
    if (i >= n) sum -= x[i - n]! * x[i - n]!;
    out[i] = Math.sqrt(Math.max(0, sum) / n);
  }
  return out;
}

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

export interface Clicks { readonly freq: number; readonly level: number; readonly atPauses: number }
/** One Klykk mandible click: a resonant burst with a low knock under it. */
export function mandibleClick(rate: number, freq: number, level: number, r: Rng): Float32Array {
  const len = Math.round(rate * 0.035);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) out[i] = (r.next() * 2 - 1) * Math.exp((-i / rate) * 260);
  biquad(out, rate, 'bandpass', freq * between(r, 0.9, 1.12), 7);
  const knock = freq * 0.32;
  for (let i = 0; i < len; i++) out[i]! += Math.sin((2 * Math.PI * knock * i) / rate) * Math.exp((-i / rate) * 140) * 0.35;
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < len; i++) out[i] = (out[i]! / (peak || 1)) * level;
  return out;
}

/** A run of clicks (Klik-klik!), spaced like a Klykk counting. */
export function clickRun(rate: number, count: number, c: Clicks, r: Rng): Float32Array {
  const gap = Math.round(rate * 0.075);
  const out = new Float32Array(count * gap + Math.round(rate * 0.06));
  for (let k = 0; k < count; k++) {
    const click = mandibleClick(rate, c.freq, c.level * between(r, 0.8, 1), r);
    const at = k * gap + Math.round(between(r, 0, gap * 0.25));
    for (let i = 0; i < click.length && at + i < out.length; i++) out[at + i]! += click[i]!;
  }
  return out;
}

/** Mix clicks into the pauses of a line (where the speaker's own mandibles come through the translator). */
export function clicksAtPauses(x: Float32Array, rate: number, c: Clicks, r: Rng): Float32Array {
  if (c.atPauses <= 0) return x;
  const env = envelope(x, rate, 30);
  let peak = 0;
  for (const v of env) peak = Math.max(peak, v);
  const quiet = peak * 0.06;
  const minGap = Math.round(rate * 0.09);
  let run = 0;
  for (let i = 0; i < x.length; i++) {
    run = env[i]! < quiet ? run + 1 : 0;
    if (run === minGap && r.next() < c.atPauses) {
      const clicks = clickRun(rate, 1 + Math.floor(r.next() * 3), c, r);
      const at = i - Math.round(minGap * 0.7);
      for (let j = 0; j < clicks.length && at + j < x.length; j++) x[at + j]! += clicks[j]!;
    }
  }
  return x;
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
}

/** The whole chain on one rendered segment. `clicks` is the species flavour (null for none). */
export function translate(input: Float32Array, rate: number, p: Preset, clicks: Clicks | null, r: Rng): Float32Array {
  let x = stutters(input, rate, p.stutter, r);
  x = warble(x, rate, p.warble, r);
  x = ringMod(x, rate, p.ring);
  x = flanger(x, rate, p.flanger);
  x = band(x, rate, p.band);
  if (clicks) x = clicksAtPauses(x, rate, clicks, r);
  x = crush(x, rate, p.crush);
  x = dropouts(x, rate, p.dropout, r);
  x = chirps(x, rate, p.chirp, r);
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

export function peak(x: Float32Array): number {
  let p = 0;
  for (const v of x) p = Math.max(p, Math.abs(v));
  return p;
}

/** Concatenate pieces with silent gaps (seconds). */
export function join(pieces: readonly Float32Array[], rate: number, gap: number): Float32Array {
  const g = Math.round(rate * gap);
  const out = new Float32Array(pieces.reduce((n, p) => n + p.length, 0) + g * Math.max(0, pieces.length - 1));
  let at = 0;
  pieces.forEach((p, i) => {
    out.set(p, at);
    at += p.length + (i < pieces.length - 1 ? g : 0);
  });
  return out;
}
