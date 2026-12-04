/**
 * Species "stims" (M5-VOICE-02): the small non-verbal sounds a speaker makes between phrases and in pauses,
 * coming through the translator with the words. All procedural: synthesised from oscillators and seeded
 * noise, never sampled from a recording of a person or an animal. Each is short (20-450 ms) and quiet.
 *
 * Klykk: click (mandible), tic (a double mandible tic), chirp (a stridulated rising squeak), hum (a short
 * nasal "mm" near the voice's pitch), trill (a rolled "brrr"). Other peoples: whistle, rumble, bubble,
 * breath, chime, beep, spore, sniff, duet, burble. M5-VOICE-05: servo and blip (PIP's small motors and bleeps), glug
 * (a big bubble rising in a jar), splash (Glubbi), plate and growl (Varkuun's plates and chest).
 */
import { biquad, envelope, type Rng } from './dsp.ts';

export const STIM_KINDS = ['click', 'tic', 'chirp', 'hum', 'trill', 'whistle', 'rumble', 'bubble', 'breath', 'chime', 'beep', 'spore', 'sniff', 'duet', 'burble', 'servo', 'blip', 'glug', 'splash', 'plate', 'growl'] as const;
export type StimKind = (typeof STIM_KINDS)[number];

export interface Stims {
  /** Relative weights of the kinds this species makes. */
  readonly kinds: Partial<Readonly<Record<StimKind, number>>>;
  readonly level: number;
  /** Chance of a stim in each pause inside a phrase. */
  readonly atPauses: number;
  /** Chance of a stim between two spoken segments. */
  readonly betweenPhrases: number;
  /** The speaker's pitch in Hz, for hums and trills. */
  readonly hz: number;
  /** Mandible click colour, Hz (Klykk). */
  readonly clickHz: number;
}

const between = (r: Rng, lo: number, hi: number): number => lo + (hi - lo) * r.next();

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

const TAU = 2 * Math.PI;

function normalise(x: Float32Array, level: number): Float32Array {
  let p = 0;
  for (const v of x) p = Math.max(p, Math.abs(v));
  for (let i = 0; i < x.length; i++) x[i] = (x[i]! / (p || 1)) * level;
  return x;
}

/** Attack/decay envelope in samples. */
const ad = (i: number, n: number, attack: number): number => Math.min(1, i / Math.max(1, attack)) * Math.max(0, 1 - i / n) ** 1.5;

export function stim(kind: StimKind, rate: number, s: Stims, r: Rng): Float32Array {
  const len = (ms: number): number => Math.round((rate * ms) / 1000);
  switch (kind) {
    case 'click':
      return normalise(mandibleClick(rate, s.clickHz, 1, r), s.level);
    case 'tic': {
      const gap = len(between(r, 12, 22));
      const a = mandibleClick(rate, s.clickHz * 1.4, 1, r);
      const b = mandibleClick(rate, s.clickHz * 1.6, 0.7, r);
      const out = new Float32Array(gap + b.length);
      out.set(a);
      for (let i = 0; i < b.length; i++) out[gap + i]! += b[i]!;
      return normalise(out, s.level * 0.8);
    }
    case 'chirp': {
      // A rising squeak, pulsed at a stridulation rate: an insect's chirp, not a bird's.
      const n = len(between(r, 45, 90));
      const f0 = between(r, 1800, 2600);
      const f1 = f0 * between(r, 1.3, 1.8);
      const pulse = between(r, 90, 160);
      const out = new Float32Array(n);
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        ph += (TAU * (f0 + (f1 - f0) * u)) / rate;
        out[i] = (Math.sin(ph) + 0.3 * Math.sin(2 * ph)) * (0.5 + 0.5 * Math.sin((TAU * pulse * i) / rate)) * ad(i, n, len(4));
      }
      return normalise(out, s.level * 0.7);
    }
    case 'hum': {
      // A short closed-mouth "mm" near the speaker's pitch: a few harmonics through a nasal formant.
      const n = len(between(r, 140, 260));
      const f = s.hz * between(r, 0.9, 1.25);
      const glide = between(r, -0.12, 0.18);
      const out = new Float32Array(n);
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        ph += (TAU * f * (1 + glide * u)) / rate;
        let v = 0;
        for (let h = 1; h <= 6; h++) v += Math.sin(h * ph) / h;
        out[i] = v * Math.min(1, i / len(25), (n - i) / len(40));
      }
      biquad(out, rate, 'lowpass', 900, 0.9);
      return normalise(out, s.level * 0.55);
    }
    case 'trill': {
      // A rolled "brrr": a buzzy tone amplitude-modulated at 22-32 Hz, gliding a little.
      const n = len(between(r, 160, 280));
      const f = s.hz * between(r, 1.6, 2.4);
      const roll = between(r, 22, 32);
      const out = new Float32Array(n);
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        ph += (TAU * f * (1 + 0.1 * Math.sin(Math.PI * u))) / rate;
        const saw = 2 * ((ph / TAU) % 1) - 1;
        out[i] = saw * (0.35 + 0.65 * Math.max(0, Math.sin((TAU * roll * i) / rate))) * Math.min(1, i / len(15), (n - i) / len(30));
      }
      biquad(out, rate, 'bandpass', f * 2.2, 1.2);
      return normalise(out, s.level * 0.6);
    }
    case 'whistle': {
      const n = len(between(r, 120, 260));
      const f0 = between(r, 1500, 2400);
      const f1 = f0 * between(r, 0.75, 1.5);
      const out = new Float32Array(n);
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        ph += (TAU * (f0 + (f1 - f0) * u) * (1 + 0.02 * Math.sin((TAU * 9 * i) / rate))) / rate;
        out[i] = Math.sin(ph) * Math.sin(Math.PI * u);
      }
      return normalise(out, s.level * 0.6);
    }
    case 'rumble': {
      const n = len(between(r, 180, 320));
      const f = s.hz * between(r, 0.45, 0.6);
      const out = new Float32Array(n);
      let ph = 0;
      for (let i = 0; i < n; i++) {
        ph += (TAU * f * (1 + 0.04 * Math.sin((TAU * 7 * i) / rate))) / rate;
        out[i] = (2 * ((ph / TAU) % 1) - 1 + (r.next() * 2 - 1) * 0.4) * Math.min(1, i / len(30), (n - i) / len(60));
      }
      biquad(out, rate, 'lowpass', 420, 0.8);
      biquad(out, rate, 'highpass', 70, 0.7);
      return normalise(out, s.level * 0.8);
    }
    case 'bubble': {
      const count = 1 + Math.floor(r.next() * 3);
      const each = len(between(r, 25, 45));
      const out = new Float32Array(count * len(55) + each);
      for (let k = 0; k < count; k++) {
        const at = k * len(between(r, 40, 60));
        const f0 = between(r, 260, 500);
        let ph = 0;
        for (let i = 0; i < each && at + i < out.length; i++) {
          ph += (TAU * f0 * (1 + 2.2 * (i / each) ** 2)) / rate;
          out[at + i]! += Math.sin(ph) * Math.sin((Math.PI * i) / each);
        }
      }
      return normalise(out, s.level * 0.7);
    }
    case 'breath': {
      const n = len(between(r, 260, 450));
      const out = Float32Array.from({ length: n }, () => r.next() * 2 - 1);
      biquad(out, rate, 'bandpass', between(r, 700, 1400), 0.8);
      for (let i = 0; i < n; i++) out[i]! *= Math.sin((Math.PI * i) / n) ** 2;
      return normalise(out, s.level * 0.45);
    }
    case 'chime': {
      // Inharmonic partials with long, staggered decays: a struck crystal.
      const n = len(between(r, 300, 450));
      const f = between(r, 900, 1600);
      const out = new Float32Array(n);
      const partials = [[1, 1, 9], [2.76, 0.5, 14], [5.4, 0.25, 22]] as const;
      for (let i = 0; i < n; i++) {
        let v = 0;
        for (const [m, a, d] of partials) v += a * Math.sin((TAU * f * m * i) / rate) * Math.exp((-d * i) / rate);
        out[i] = v * Math.min(1, i / len(2));
      }
      return normalise(out, s.level * 0.6);
    }
    case 'beep': {
      const tones = 1 + Math.floor(r.next() * 3);
      const each = len(between(r, 35, 60));
      const out = new Float32Array(tones * each);
      for (let k = 0; k < tones; k++) {
        const f = [880, 1175, 1320, 1760][Math.floor(r.next() * 4)]!;
        for (let i = 0; i < each; i++) out[k * each + i] = (Math.sin((TAU * f * i) / rate) > 0 ? 1 : -1) * Math.min(1, i / 30, (each - i) / 30);
      }
      biquad(out, rate, 'lowpass', 3500, 0.7);
      return normalise(out, s.level * 0.45);
    }
    case 'spore': {
      // Soft spore pops over a low filament hum.
      const n = len(between(r, 220, 380));
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = Math.sin((TAU * s.hz * 0.5 * i) / rate) * 0.3 * Math.sin((Math.PI * i) / n);
      const pops = 4 + Math.floor(r.next() * 6);
      for (let k = 0; k < pops; k++) {
        const at = Math.floor(r.next() * (n - len(4)));
        for (let i = 0; i < len(3); i++) out[at + i]! += (r.next() * 2 - 1) * Math.exp(-i / 20);
      }
      biquad(out, rate, 'lowpass', 2500, 0.7);
      return normalise(out, s.level * 0.5);
    }
    case 'sniff': {
      const n = len(80);
      const out = new Float32Array(len(200));
      for (const at of [0, len(between(r, 90, 120))]) for (let i = 0; i < n && at + i < out.length; i++) out[at + i] = (r.next() * 2 - 1) * Math.sin((Math.PI * i) / n);
      biquad(out, rate, 'highpass', 2500, 0.7);
      return normalise(out, s.level * 0.4);
    }
    case 'duet': {
      // Two short voices a fifth apart, one after the other: host and symbiont.
      const each = len(between(r, 70, 110));
      const out = new Float32Array(each * 2 + len(20));
      const f = s.hz * between(r, 2, 2.6);
      for (const [k, m] of [[0, 1], [1, 1.5]] as const) {
        let ph = 0;
        for (let i = 0; i < each; i++) {
          ph += (TAU * f * m * (1 + 0.08 * (i / each))) / rate;
          out[k * (each + len(20)) + i]! += Math.sin(ph) * Math.sin((Math.PI * i) / each);
        }
      }
      return normalise(out, s.level * 0.55);
    }
    case 'burble': {
      // A watery gurgle: noise through a resonance that wanders quickly.
      const n = len(between(r, 160, 280));
      const out = new Float32Array(n);
      let y1 = 0;
      let y2 = 0;
      for (let i = 0; i < n; i++) {
        const f = 400 + 350 * Math.sin((TAU * 11 * i) / rate + Math.sin((TAU * 3 * i) / rate));
        const w = (TAU * f) / rate;
        const q = 0.985;
        const y = (r.next() * 2 - 1) * 0.05 + 2 * q * Math.cos(w) * y1 - q * q * y2;
        y2 = y1;
        y1 = y;
        out[i] = y * Math.sin((Math.PI * i) / n);
      }
      return normalise(out, s.level * 0.55);
    }
    case 'servo': {
      // A tiny motor turning: a pulse wave gliding up and settling, buzzing with the gear teeth.
      const n = len(between(r, 110, 200));
      const f0 = between(r, 380, 520);
      const peakAt = between(r, 0.45, 0.7);
      const teeth = between(r, 45, 70);
      const out = new Float32Array(n);
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        const f = f0 * (u < peakAt ? 1 + 0.7 * (u / peakAt) : 1.7 - 0.35 * ((u - peakAt) / (1 - peakAt)));
        ph = (ph + f / rate) % 1;
        const pulse = ph < 0.3 ? 1 : -0.43;
        out[i] = pulse * (0.6 + 0.4 * Math.sign(Math.sin((TAU * teeth * i) / rate))) * Math.min(1, i / len(8), (n - i) / len(15));
      }
      biquad(out, rate, 'bandpass', 1400, 0.8);
      return normalise(out, s.level * 0.5);
    }
    case 'blip': {
      // Two or three little square bleeps, each sliding up: a happy machine.
      const notes = 2 + Math.floor(r.next() * 2);
      const each = len(between(r, 45, 70));
      const gap = len(12);
      const out = new Float32Array(notes * (each + gap));
      let base = between(r, 900, 1300);
      for (let k = 0; k < notes; k++) {
        let ph = 0;
        const slide = between(r, 1.15, 1.5);
        for (let i = 0; i < each; i++) {
          const f = base * (1 + (slide - 1) * (i / each) ** 0.5);
          ph = (ph + f / rate) % 1;
          out[k * (each + gap) + i] = (ph < 0.5 ? 1 : -1) * Math.min(1, i / 24, (each - i) / 40);
        }
        base *= r.next() < 0.7 ? between(r, 1.12, 1.35) : between(r, 0.75, 0.9);
      }
      biquad(out, rate, 'lowpass', 4200, 0.7);
      return normalise(out, s.level * 0.42);
    }
    case 'glug': {
      // A big bubble breaking free and rising in a jar, then a few small ones after it.
      const n = len(between(r, 260, 380));
      const out = new Float32Array(n);
      const big = len(between(r, 70, 100));
      const f0 = between(r, 170, 240);
      let ph = 0;
      for (let i = 0; i < big; i++) {
        ph += (TAU * f0 * (1 + 1.4 * (i / big) ** 1.6)) / rate;
        out[i] = Math.sin(ph) * Math.sin((Math.PI * i) / big) * (1 + 0.3 * Math.sin(ph * 2));
      }
      const small = 2 + Math.floor(r.next() * 3);
      for (let k = 0; k < small; k++) {
        const at = big + len(between(r, 10, 40) + k * 45);
        const each = len(between(r, 18, 30));
        const f = between(r, 420, 760);
        let p = 0;
        for (let i = 0; i < each && at + i < n; i++) {
          p += (TAU * f * (1 + 1.8 * (i / each) ** 2)) / rate;
          out[at + i]! += 0.55 * Math.sin(p) * Math.sin((Math.PI * i) / each);
        }
      }
      return normalise(out, s.level * 0.75);
    }
    case 'splash': {
      // A little slosh: a soft noise splash, then droplets falling back.
      const n = len(between(r, 220, 340));
      const out = new Float32Array(n);
      const burst = len(between(r, 50, 80));
      for (let i = 0; i < burst; i++) out[i] = (r.next() * 2 - 1) * Math.exp((-5 * i) / burst);
      biquad(out, rate, 'bandpass', between(r, 1800, 2600), 0.6);
      const drops = 3 + Math.floor(r.next() * 4);
      for (let k = 0; k < drops; k++) {
        const at = burst + Math.floor(r.next() * (n - burst - len(30)));
        const each = len(between(r, 12, 22));
        const f = between(r, 900, 1800);
        let p = 0;
        for (let i = 0; i < each && at + i < n; i++) {
          p += (TAU * f * (1 + 0.9 * (i / each))) / rate;
          out[at + i]! += 0.5 * Math.sin(p) * Math.exp((-4 * i) / each);
        }
      }
      return normalise(out, s.level * 0.6);
    }
    case 'plate': {
      // A heavy plate shifting against another: a low knock and a short, dark metallic ring.
      const n = len(between(r, 220, 340));
      const f = between(r, 110, 160);
      const out = new Float32Array(n);
      const partials = [[1, 1, 10], [2.32, 0.55, 16], [3.86, 0.3, 26], [5.1, 0.15, 34]] as const;
      for (let i = 0; i < n; i++) {
        let v = 0;
        for (const [m, a, d] of partials) v += a * Math.sin((TAU * f * m * i) / rate) * Math.exp((-d * i) / rate);
        out[i] = v * Math.min(1, i / len(1.5)) + (i < len(8) ? (r.next() * 2 - 1) * 0.6 * Math.exp(-i / len(2)) : 0);
      }
      biquad(out, rate, 'lowpass', 1400, 0.7);
      return normalise(out, s.level * 0.85);
    }
    case 'growl': {
      // A chest growl: a low tone roughened at a throat-flutter rate.
      const n = len(between(r, 260, 420));
      const f = s.hz * between(r, 0.8, 1.05);
      const flutter = between(r, 22, 32);
      const out = new Float32Array(n);
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        ph += (TAU * f * (1 - 0.12 * u)) / rate;
        const saw = 2 * ((ph / TAU) % 1) - 1;
        out[i] = (saw + 0.5 * Math.sin(ph / 2)) * (0.45 + 0.55 * Math.abs(Math.sin((TAU * flutter * i) / rate))) * Math.min(1, i / len(40), (n - i) / len(80));
      }
      biquad(out, rate, 'lowpass', 380, 0.8);
      biquad(out, rate, 'highpass', 40, 0.7);
      return normalise(out, s.level * 0.9);
    }
  }
}

/** A weighted, seeded choice of this species' stim kinds. */
export function pickStim(s: Stims, r: Rng): StimKind | null {
  const entries = Object.entries(s.kinds).filter(([, w]) => (w ?? 0) > 0) as [StimKind, number][];
  const total = entries.reduce((a, [, w]) => a + w, 0);
  if (total <= 0) return null;
  let u = r.next() * total;
  for (const [k, w] of entries) {
    u -= w;
    if (u <= 0) return k;
  }
  return entries[entries.length - 1]![0];
}

/** Mix stims into the pauses inside a phrase (where the speaker's own sounds come through the translator). */
export function stimsAtPauses(x: Float32Array, rate: number, s: Stims, r: Rng): Float32Array {
  if (s.atPauses <= 0 || s.level <= 0) return x;
  const env = envelope(x, rate, 30);
  let peak = 0;
  for (const v of env) peak = Math.max(peak, v);
  const quiet = peak * 0.06;
  const minGap = Math.round(rate * 0.09);
  let run = 0;
  for (let i = 0; i < x.length; i++) {
    run = env[i]! < quiet ? run + 1 : 0;
    if (run === minGap && r.next() < s.atPauses) {
      const kind = pickStim(s, r);
      if (!kind) break;
      const piece = stim(kind, rate, s, r);
      const at = i - Math.round(minGap * 0.8);
      for (let j = 0; j < piece.length && at + j < x.length; j++) x[at + j]! += piece[j]!;
    }
  }
  return x;
}
