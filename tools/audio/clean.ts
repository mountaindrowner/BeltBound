/**
 * node tools/audio/clean.ts [--review] [id ...]
 *
 * Turns picked raw PixelLab takes (audio/pixellab/raw, kept unmodified) into the cleaned files the game
 * ships (audio/pixellab/clean), following the tracked recipe audio/pixellab/clean-recipes.json, and
 * measures them into audio/pixellab/clean/index.json (duration, sample peak, loudness, loop points, seam
 * check, hash). `--review` also draws spectrograms into audio/review/. Offline: it needs ffmpeg and never
 * calls PixelLab. Only gain, trims, fades, a high-pass and loop construction are applied; dynamic
 * processing would break a loop's periodicity, so music is levelled with one linear gain.
 *
 * Targets (documented in audio/provenance/pixellab-m5-audio-01.md):
 * - music: the loop body at the returned loop points plus 0.5 s of the take's own (periodic) audio on
 *   either side, so a decoder that adds or trims a few milliseconds still loops cleanly; 30 Hz high-pass;
 *   one gain to -16 LUFS integrated, lowered if the true peak would pass -1.5 dBTP; stereo MP3 96 kbps.
 * - effects: trimmed, faded, a 10 ms silent lead-in, 30 Hz high-pass, peak-normalised to -1.5 dBFS (MP3 encoding can overshoot by a few tenths), mono MP3 96 kbps. The in-game
 *   level is the cue's sample gain in content/audio.json, not the file.
 * - effect loops: a steady stretch made periodic with an equal-power crossfade, padded the same way.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../..');
const RAW = join(ROOT, 'audio/pixellab/raw');
const CLEAN = join(ROOT, 'audio/pixellab/clean');
const REVIEW = join(ROOT, 'audio/review');
const RATE = 44100;

interface MusicRecipe { readonly id: string; readonly raw: string; readonly loopStart?: number; readonly loopEnd?: number; readonly note?: string }
interface EffectRecipe { readonly id: string; readonly raw: string; readonly start?: number; readonly end?: number; readonly fadeOut?: number; readonly peakDb?: number; readonly note?: string }
interface LoopRecipe { readonly id: string; readonly raw: string; readonly start: number; readonly length: number; readonly crossfade: number; readonly note?: string }
interface Recipes { readonly music: readonly MusicRecipe[]; readonly effects: readonly EffectRecipe[]; readonly loops: readonly LoopRecipe[] }

export interface CleanEntry {
  readonly id: string;
  readonly kind: 'music' | 'effect' | 'loop';
  readonly file: string;
  readonly raw: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly channels: number;
  readonly sampleRate: number;
  /** Decoded length in seconds. */
  readonly seconds: number;
  readonly peakDb: number;
  /** RMS over the whole decoded file (short clips: LUFS gating makes LUFS unreliable under 0.4 s). */
  readonly rmsDb: number;
  /** Integrated loudness; null for clips too short for the 0.4 s gating blocks. */
  readonly lufs: number | null;
  readonly truePeakDb: number;
  /** Loops: loop points in the cleaned file (seconds) and the seam check on the decoded file. */
  readonly loopStart?: number;
  readonly loopEnd?: number;
  readonly seam?: { readonly correlation: number; readonly jumpRatio: number };
  /** Gain (dB) applied to reach the target. */
  readonly gainDb: number;
}

const PAD_MUSIC = 0.5;
const PAD_LOOP = 0.25;
const dB = (v: number): number => (v <= 0 ? -120 : 20 * Math.log10(v));

function ffmpeg(args: readonly string[], input?: Buffer): Buffer {
  return execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { input, maxBuffer: 1 << 30 });
}

/** Decode to interleaved float PCM at 44.1 kHz with a 30 Hz high-pass. */
function decode(path: string, channels: number, filter = true): Float32Array {
  const out = ffmpeg(['-i', path, ...(filter ? ['-af', 'highpass=f=30'] : []), '-f', 'f32le', '-ac', String(channels), '-ar', String(RATE), '-']);
  return new Float32Array(out.buffer, out.byteOffset, out.byteLength / 4);
}

function encode(pcm: Float32Array, channels: number, path: string, kbps: number): void {
  ffmpeg(['-y', '-f', 'f32le', '-ac', String(channels), '-ar', String(RATE), '-i', '-', '-c:a', 'libmp3lame', '-b:a', `${kbps}k`, '-ac', String(channels), '-map_metadata', '-1', '-id3v2_version', '0', '-write_xing', '1', path], Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength));
}

function loudness(path: string): { lufs: number; truePeakDb: number } {
  const text = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', path, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr;
  const j = JSON.parse(text.slice(text.lastIndexOf('{'))) as { input_i: string; input_tp: string };
  return { lufs: Number(j.input_i), truePeakDb: Number(j.input_tp) };
}

function peak(pcm: Float32Array): number {
  let p = 0;
  for (const v of pcm) p = Math.max(p, Math.abs(v));
  return p;
}

function rms(pcm: Float32Array): number {
  let s = 0;
  for (const v of pcm) s += v * v;
  return Math.sqrt(s / Math.max(1, pcm.length));
}

function scale(pcm: Float32Array, gain: number): void {
  for (let i = 0; i < pcm.length; i++) pcm[i]! *= gain;
}

/** The same seam measure the browser check uses (src/audio/sample-voice.ts), on the first channel. */
function seam(pcm: Float32Array, channels: number, loopStart: number, loopEnd: number): { correlation: number; jumpRatio: number } {
  const at = (i: number): number => pcm[i * channels] ?? 0;
  const a = Math.round(loopStart * RATE);
  const b = Math.round(loopEnd * RATE);
  const w = Math.min(Math.round(0.05 * RATE), a);
  let pq = 0;
  let pp = 0;
  let qq = 0;
  for (let i = 1; i <= w; i++) {
    pq += at(b - i) * at(a - i);
    pp += at(b - i) ** 2;
    qq += at(a - i) ** 2;
  }
  let steps = 0;
  for (let i = a + 1; i < b; i++) steps += Math.abs(at(i) - at(i - 1));
  const typical = steps / Math.max(1, b - a - 1);
  return { correlation: Math.round((pq / Math.sqrt(pp * qq || 1)) * 10000) / 10000, jumpRatio: Math.round((Math.abs(at(b - 1) - at(a)) / (typical || 1)) * 100) / 100 };
}

function slice(pcm: Float32Array, channels: number, from: number, to: number): Float32Array {
  return pcm.slice(Math.max(0, Math.round(from * RATE)) * channels, Math.min(pcm.length / channels, Math.round(to * RATE)) * channels);
}

function measure(id: string, kind: CleanEntry['kind'], raw: string, channels: number, gainDb: number, loop?: { loopStart: number; loopEnd: number }): CleanEntry {
  const file = `${id}.mp3`;
  const path = join(CLEAN, file);
  const data = readFileSync(path);
  const pcm = decode(path, channels, false);
  const { lufs, truePeakDb } = loudness(path);
  return {
    id, kind, file, raw, bytes: statSync(path).size, sha256: createHash('sha256').update(data).digest('hex'), channels, sampleRate: RATE,
    seconds: Math.round((pcm.length / channels / RATE) * 1000) / 1000, peakDb: Math.round(dB(peak(pcm)) * 100) / 100, rmsDb: Math.round(dB(rms(pcm)) * 100) / 100, lufs: Number.isFinite(lufs) ? lufs : null, truePeakDb,
    ...(loop ? { loopStart: loop.loopStart, loopEnd: loop.loopEnd, seam: seam(pcm, channels, loop.loopStart, loop.loopEnd) } : {}),
    gainDb: Math.round(gainDb * 100) / 100,
  };
}

function cleanMusic(r: MusicRecipe): CleanEntry {
  const src = join(RAW, r.raw);
  // Loop points: the recipe's, else the ones PixelLab returned for this take (its sidecar).
  const sidecar = JSON.parse(readFileSync(src.replace(/\.mp3$/, '.json'), 'utf8')) as { result: { loop_start_s: number | null; loop_end_s: number | null } };
  const loopStart = r.loopStart ?? sidecar.result.loop_start_s;
  const loopEnd = r.loopEnd ?? sidecar.result.loop_end_s;
  if (loopStart == null || loopEnd == null) throw new Error(`${r.id}: ${r.raw} has no loop points`);
  const pcm = slice(decode(src, 2), 2, loopStart - PAD_MUSIC, loopEnd + PAD_MUSIC);
  const tmp = join(tmpdir(), `beltborn-${r.id}.wav`);
  // Measure the cut, then one linear gain to -16 LUFS, held back if the true peak would pass -1.5 dBTP.
  ffmpeg(['-y', '-f', 'f32le', '-ac', '2', '-ar', String(RATE), '-i', '-', tmp], Buffer.from(pcm.buffer));
  const before = loudness(tmp);
  rmSync(tmp);
  const gainDb = Math.min(-16 - before.lufs, -1.5 - before.truePeakDb);
  scale(pcm, 10 ** (gainDb / 20));
  encode(pcm, 2, join(CLEAN, `${r.id}.mp3`), 96);
  const body = loopEnd - loopStart;
  return measure(r.id, 'music', r.raw, 2, gainDb, { loopStart: PAD_MUSIC, loopEnd: Math.round((PAD_MUSIC + body) * 10000) / 10000 });
}

function fadeEnds(pcm: Float32Array, fadeIn: number, fadeOut: number): void {
  const n = pcm.length;
  const fi = Math.min(n, Math.round(fadeIn * RATE));
  const fo = Math.min(n, Math.round(fadeOut * RATE));
  for (let i = 0; i < fi; i++) pcm[i]! *= i / fi;
  for (let i = 0; i < fo; i++) pcm[n - 1 - i]! *= (i / fo) ** 2;
}

function cleanEffect(r: EffectRecipe): CleanEntry {
  let pcm = decode(join(RAW, r.raw), 1);
  const p = peak(pcm);
  // Default trim: from just before the first sample within 45 dB of the peak to the last within 50 dB.
  const first = pcm.findIndex((v) => Math.abs(v) > p * 10 ** (-45 / 20));
  let last = pcm.length - 1;
  while (last > first && Math.abs(pcm[last]!) < p * 10 ** (-50 / 20)) last--;
  const start = r.start ?? Math.max(0, (first - Math.round(0.002 * RATE)) / RATE);
  const end = r.end ?? Math.min(pcm.length, last + 1) / RATE;
  pcm = slice(pcm, 1, start, end);
  const seconds = pcm.length / RATE;
  fadeEnds(pcm, 0.002, r.fadeOut ?? Math.max(0.01, Math.min(0.08, seconds * 0.2)));
  // Peak target -1.5 dBFS; a recipe may lower it for a take whose MP3 encoding overshoots past the -0.9 dBFS ceiling.
  const gainDb = (r.peakDb ?? -1.5) - dB(peak(pcm));
  scale(pcm, 10 ** (gainDb / 20));
  // 10 ms of silence first: Chromium's MP3 decoder loses part of a transient in the file's first milliseconds
  // (a click at the very start rendered 7.7 dB low in the browser check); the lead-in keeps the onset whole.
  const lead = new Float32Array(Math.round(0.01 * RATE) + pcm.length);
  lead.set(pcm, Math.round(0.01 * RATE));
  encode(lead, 1, join(CLEAN, `${r.id}.mp3`), 96);
  return measure(r.id, 'effect', r.raw, 1, gainDb);
}

function cleanLoop(r: LoopRecipe): CleanEntry {
  const src = decode(join(RAW, r.raw), 1);
  const a = Math.round(r.start * RATE);
  const L = Math.round(r.length * RATE);
  const F = Math.round(r.crossfade * RATE);
  if ((a + L + F) > src.length) throw new Error(`${r.id}: start + length + crossfade runs past the take`);
  // y(t) = x(a+t) after the crossfade; over the first F samples, x(a+t) fades in against x(a+L+t) fading out,
  // so y wraps from x(a+L-) straight into x(a+L): one period with no seam.
  const body = new Float32Array(L);
  for (let t = 0; t < L; t++) {
    if (t >= F) body[t] = src[a + t]!;
    else {
      const k = t / F;
      body[t] = src[a + t]! * Math.sqrt(k) + src[a + L + t]! * Math.sqrt(1 - k);
    }
  }
  const pad = Math.round(PAD_LOOP * RATE);
  const pcm = new Float32Array(L + 2 * pad);
  for (let i = 0; i < pcm.length; i++) pcm[i] = body[(((i - pad) % L) + L) % L]!;
  const gainDb = -1.5 - dB(peak(body));
  scale(pcm, 10 ** (gainDb / 20));
  encode(pcm, 1, join(CLEAN, `${r.id}.mp3`), 96);
  return measure(r.id, 'loop', r.raw, 1, gainDb, { loopStart: PAD_LOOP, loopEnd: Math.round((PAD_LOOP + r.length) * 10000) / 10000 });
}

/** Spectrograms for the listening proxy: the whole file, and for loops the two seconds either side of the seam joined as playback would join them. */
function review(e: CleanEntry): void {
  mkdirSync(REVIEW, { recursive: true });
  const path = join(CLEAN, e.file);
  const pic = (input: string[], out: string, size: string): void => {
    ffmpeg(['-y', ...input, '-lavfi', `showspectrumpic=s=${size}:legend=0:scale=log:fscale=log`, join(REVIEW, out)]);
  };
  pic(['-i', path], `${e.id}.png`, e.kind === 'music' ? '480x120' : '240x80');
  if (e.loopStart !== undefined && e.loopEnd !== undefined) {
    const w = Math.min(2, (e.loopEnd - e.loopStart) / 2);
    const pcm = decode(path, e.channels, false);
    const joined = new Float32Array([...slice(pcm, e.channels, e.loopEnd - w, e.loopEnd), ...slice(pcm, e.channels, e.loopStart, e.loopStart + w)]);
    const tmp = join(tmpdir(), `beltborn-seam-${e.id}.wav`);
    ffmpeg(['-y', '-f', 'f32le', '-ac', String(e.channels), '-ar', String(RATE), '-i', '-', tmp], Buffer.from(joined.buffer));
    pic(['-i', tmp], `${e.id}.seam.png`, '240x80');
    rmSync(tmp);
  }
}

{
  const args = process.argv.slice(2);
  const wantReview = args.includes('--review');
  const only = new Set(args.filter((a) => !a.startsWith('--')));
  const recipes = JSON.parse(readFileSync(join(ROOT, 'audio/pixellab/clean-recipes.json'), 'utf8')) as Recipes;
  mkdirSync(CLEAN, { recursive: true });
  const indexPath = join(CLEAN, 'index.json');
  let index: CleanEntry[] = existsSync(indexPath) ? (JSON.parse(readFileSync(indexPath, 'utf8')) as { entries: CleanEntry[] }).entries : [];
  const jobs: (() => CleanEntry)[] = [
    ...recipes.music.filter((r) => only.size === 0 || only.has(r.id)).map((r) => () => cleanMusic(r)),
    ...recipes.effects.filter((r) => only.size === 0 || only.has(r.id)).map((r) => () => cleanEffect(r)),
    ...recipes.loops.filter((r) => only.size === 0 || only.has(r.id)).map((r) => () => cleanLoop(r)),
  ];
  for (const job of jobs) {
    const e = job();
    index = [...index.filter((x) => x.id !== e.id), e];
    if (wantReview) review(e);
    console.log(`${e.id}: ${e.seconds.toFixed(2)} s, ${(e.bytes / 1024).toFixed(0)} KB, peak ${e.peakDb.toFixed(1)} dBFS, ${e.lufs === null ? 'short' : e.lufs.toFixed(1) + ' LUFS'}${e.seam ? `, seam r=${e.seam.correlation} jump ${e.seam.jumpRatio}x` : ''}`);
  }
  const known = new Set([...recipes.music, ...recipes.effects, ...recipes.loops].map((r) => r.id));
  index = index.filter((e) => known.has(e.id)).sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(indexPath, JSON.stringify({ note: 'Written by node tools/audio/clean.ts from audio/pixellab/clean-recipes.json; measured from the cleaned files. Do not edit by hand.', entries: index }, null, 2) + '\n');
}
