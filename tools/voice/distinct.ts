/**
 * node tools/voice/distinct.ts [<auditions dir>] [<report.md>]
 *
 * The acoustic distinctness report (M5-VOICE-03): for every named character's audition clips (audio/voice/auditions/,
 * written by render.ts --auditions), measure the median pitch (f0), the pitch range (10th to 90th percentile, in
 * semitones) and the spectral centroid (brightness), then compare every pair of characters of the same people (all
 * humans with each other) and flag any pair whose measurements are all too close to tell apart. An authoring tool:
 * it needs ffmpeg to decode the clips and never runs in the checks or the build. A machine stand-in for a listener's
 * "these two sound the same", not a replacement for one.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pitchTrack } from './motion.ts';

const RATE = 24000;
/** Too close: every one of these differences is under its threshold. */
export const CLOSE = { f0Semitones: 1.0, centroid: 0.08, rangeSemitones: 2.0 } as const;

interface Clip {
  readonly id: string;
  readonly file: string;
  readonly kind: string;
  readonly species: string;
  readonly speaker: string | null;
}

export interface Measure {
  readonly medianHz: number;
  readonly rangeSemitones: number;
  readonly centroidHz: number;
  readonly voicedSeconds: number;
}

function decode(path: string): Float32Array {
  const out = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength));
}

/** In-place radix-2 FFT (re, im of a power-of-two length). */
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k);
        const wi = Math.sin(ang * k);
        const ar = re[i + k + len / 2]! * wr - im[i + k + len / 2]! * wi;
        const ai = re[i + k + len / 2]! * wi + im[i + k + len / 2]! * wr;
        re[i + k + len / 2] = re[i + k]! - ar;
        im[i + k + len / 2] = im[i + k]! - ai;
        re[i + k]! += ar;
        im[i + k]! += ai;
      }
    }
  }
}

/** Energy-weighted mean spectral centroid over the louder frames (1024-sample Hann frames, hop 512). */
export function centroid(x: Float32Array, rate = RATE): number {
  const N = 1024;
  const win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const frames: { c: number; e: number }[] = [];
  for (let at = 0; at + N <= x.length; at += N / 2) {
    const re = Float64Array.from({ length: N }, (_, i) => x[at + i]! * win[i]!);
    const im = new Float64Array(N);
    fft(re, im);
    let num = 0;
    let den = 0;
    for (let k = 1; k < N / 2; k++) {
      const m = Math.hypot(re[k]!, im[k]!);
      num += m * ((k * rate) / N);
      den += m;
    }
    if (den > 0) frames.push({ c: num / den, e: den });
  }
  const loud = Math.max(...frames.map((f) => f.e));
  const kept = frames.filter((f) => f.e > loud * 0.1);
  return kept.reduce((a, f) => a + f.c * f.e, 0) / kept.reduce((a, f) => a + f.e, 0);
}

const pct = (sorted: readonly number[], p: number): number => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * p)))]!;

/** One speaker's measurements over all of their clips. */
export function measure(clips: readonly Float32Array[]): Measure {
  const f0: number[] = [];
  let cSum = 0;
  let cWeight = 0;
  for (const x of clips) {
    const t = pitchTrack(x, RATE);
    for (const f of t.f0) if (f > 0) f0.push(f);
    const seconds = x.length / RATE;
    cSum += centroid(x) * seconds;
    cWeight += seconds;
  }
  f0.sort((a, b) => a - b);
  return { medianHz: pct(f0, 0.5), rangeSemitones: 12 * Math.log2(pct(f0, 0.9) / pct(f0, 0.1)), centroidHz: cSum / cWeight, voicedSeconds: (f0.length * 0.005) };
}

/** How far apart two speakers measure; `close` when every difference is under its threshold. */
export function compare(a: Measure, b: Measure): { f0: number; centroid: number; range: number; close: boolean } {
  const f0 = Math.abs(12 * Math.log2(a.medianHz / b.medianHz));
  const c = Math.abs(a.centroidHz / b.centroidHz - 1);
  const range = Math.abs(a.rangeSemitones - b.rangeSemitones);
  return { f0, centroid: c, range, close: f0 < CLOSE.f0Semitones && c < CLOSE.centroid && range < CLOSE.rangeSemitones };
}

if (process.argv[1]?.endsWith('distinct.ts')) {
  const root = resolve(import.meta.dirname, '../..');
  const dir = process.argv[2] ?? join(root, 'audio/voice/auditions');
  const report = process.argv[3] ?? join(root, 'docs/testing/evidence/m5-voice-03/distinctness.md');
  const clips = (JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')) as { clips: Clip[] }).clips.filter((c) => c.kind === 'character');
  const bySpeaker = new Map<string, Clip[]>();
  for (const c of clips) bySpeaker.set(c.speaker!, [...(bySpeaker.get(c.speaker!) ?? []), c]);
  const measures = new Map<string, { species: string; m: Measure }>();
  for (const [speaker, list] of bySpeaker) measures.set(speaker, { species: list[0]!.species, m: measure(list.map((c) => decode(join(dir, c.file)))) });
  const groups = new Map<string, string[]>();
  for (const [speaker, { species }] of measures) groups.set(species, [...(groups.get(species) ?? []), speaker]);
  const r = (v: number, p = 1): string => v.toFixed(p);
  const lines: string[] = [
    '# Voice distinctness (M5-VOICE-03)',
    '',
    'Written by `node tools/voice/distinct.ts` from the character audition clips in `audio/voice/auditions/` (two real dialogue clips per named speaker, one for the translator). Per speaker: median pitch (f0, YIN tracker from `tools/voice/motion.ts`, 65-450 Hz), pitch range (10th to 90th percentile, semitones) and spectral centroid (energy-weighted, Hz), measured on the finished clips (after the translator chain or radio colour). Every pair of the same people is compared (all humans with each other); a pair is **too close** when the median pitch is within ' + `${CLOSE.f0Semitones} semitone, the centroid within ${CLOSE.centroid * 100}% and the range within ${CLOSE.rangeSemitones} semitones, all at once.`,
    '',
    'A machine stand-in for a listener, not a replacement: the owner\'s ear decides (review statuses in `audio/voice/cast.json`).',
    '',
    '## Measurements',
    '',
    '| Speaker | People | Median f0 (Hz) | Range (st) | Centroid (Hz) | Voiced s |',
    '|---|---|---|---|---|---|',
  ];
  const sorted = [...measures].sort(([a, x], [b, y]) => x.species.localeCompare(y.species) || a.localeCompare(b));
  for (const [speaker, { species, m }] of sorted) lines.push(`| ${speaker} | ${species} | ${r(m.medianHz)} | ${r(m.rangeSemitones)} | ${r(m.centroidHz, 0)} | ${r(m.voicedSeconds)} |`);
  lines.push('', '## Same-people pairs', '', '| People | Pair | Δ median f0 (st) | Δ centroid | Δ range (st) | Verdict |', '|---|---|---|---|---|---|');
  let flagged = 0;
  let pairs = 0;
  for (const [species, members] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    if (members.length < 2) continue;
    members.sort();
    for (let i = 0; i < members.length; i++) {
      for (let j = i + 1; j < members.length; j++) {
        const c = compare(measures.get(members[i]!)!.m, measures.get(members[j]!)!.m);
        pairs++;
        if (c.close) flagged++;
        lines.push(`| ${species} | ${members[i]} / ${members[j]} | ${r(c.f0, 2)} | ${r(c.centroid * 100)}% | ${r(c.range, 2)} | ${c.close ? '**too close**' : 'distinct'} |`);
      }
    }
  }
  lines.push('', `**${pairs} pairs compared, ${flagged} flagged too close.**`, '');
  writeFileSync(report, lines.join('\n'));
  console.log(`${pairs} pairs, ${flagged} too close; report: ${report}`);
}
