/**
 * node tools/voice/render.ts [--raw <dir> <id,id,...>] [--variations <dir>] [--no-lines] [id ...]
 *
 * Renders the translator voices (M5-VOICE-01) from audio/voice/recipes.json. An authoring tool: it needs
 * ffmpeg, the espeak-ng binary and, for Kokoro, a Python with onnxruntime and numpy plus the downloaded model;
 * it never runs in CI, `npm run check` or the build (those only copy and validate the finished clips).
 *
 * Environment (paths on the authoring machine, never committed):
 * - BELTBORN_VOICE_PYTHON: a Python with onnxruntime and numpy (a scratch venv)
 * - BELTBORN_KOKORO_DIR: a download of onnx-community/Kokoro-82M-v1.0-ONNX at the recipe's revision (onnx/, voices/)
 * - BELTBORN_MISAKI_DATA: the data/ folder of the misaki wheel named in the recipe (its English dictionaries)
 *
 * Each segment goes through its engine adapter (`kokoro` or `espeak`; an adapter is a function from jobs to
 * WAV files, so another engine is one more adapter), then the translator chain with its preset and the line's
 * species flavour; segments are joined, levelled to the recipe's loudness (integrated LUFS, held under the
 * true-peak ceiling), given a 10 ms lead-in and written as small mono MP3s to audio/voice/clean/, measured
 * into audio/voice/clean/index.json.
 *
 * --raw <dir> <ids>: also writes, for those lines, the engines' output joined and levelled the same way but
 *   with no chain and no clicks (<id>.raw.mp3) next to a copy of the processed clip (<id>.processed.mp3).
 * --variations <dir>: renders the owner's listening set (every variation line in every listed voice at every
 *   strength) into <dir>, with variations.json describing them.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { clickRun, join as joinPcm, limit, peak, rng, seedOf, translate, type Clicks, type Preset } from './chain.ts';
import { readRecipes, VOICE_ROOT, type Recipes, type SaySegment, type Segment } from './recipes.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const CLEAN = join(VOICE_ROOT, 'clean');
const RATE = 24000;

export interface VoiceEntry {
  readonly id: string;
  readonly file: string;
  readonly preset: string;
  readonly engines: readonly string[];
  readonly bytes: number;
  readonly sha256: string;
  readonly seconds: number;
  readonly peakDb: number;
  readonly lufs: number | null;
  readonly truePeakDb: number;
  readonly gainDb: number;
}

const dB = (v: number): number => (v <= 0 ? -120 : 20 * Math.log10(v));
const round = (v: number, places = 2): number => Math.round(v * 10 ** places) / 10 ** places;

function ffmpeg(args: readonly string[], input?: Buffer): Buffer {
  return execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { input, maxBuffer: 1 << 30 });
}

function decodeWav(path: string): Float32Array {
  const out = ffmpeg(['-i', path, '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-']);
  return new Float32Array(out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength));
}

function writeWav(pcm: Float32Array, path: string): void {
  ffmpeg(['-y', '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-i', '-', path], Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength));
}

function loudness(path: string): { lufs: number; truePeakDb: number } {
  const text = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', path, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr;
  const j = JSON.parse(text.slice(text.lastIndexOf('{'))) as { input_i: string; input_tp: string };
  return { lufs: Number(j.input_i), truePeakDb: Number(j.input_tp) };
}

// ---------- engine adapters: jobs in, WAV files out ----------

interface Job {
  readonly seg: SaySegment;
  readonly out: string;
}
type Adapter = (jobs: readonly Job[], recipes: Recipes, work: string) => void;

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set (see the header of tools/voice/render.ts)`);
  return v;
}

const kokoro: Adapter = (jobs, recipes, work) => {
  if (jobs.length === 0) return;
  const k = recipes.engines.kokoro;
  const dir = env('BELTBORN_KOKORO_DIR');
  const lexicon = env('BELTBORN_MISAKI_DATA');
  // The lexicon is data from a pinned wheel: check it is the one the recipe records before it is read.
  for (const [file, sum] of Object.entries(k.lexicon.files)) {
    const got = createHash('sha256').update(readFileSync(join(lexicon, file))).digest('hex');
    if (got !== sum) throw new Error(`${file}: SHA-256 ${got} is not the recorded ${sum}`);
  }
  const spec = {
    model: join(dir, k.model.file),
    modelSha256: k.model.sha256,
    lexicon,
    voices: join(dir, 'voices'),
    voiceSha256: Object.fromEntries(Object.entries(k.voices).map(([v, d]) => [v, d.sha256])),
    jobs: jobs.map((j) => {
      if (j.seg.engine !== 'kokoro') throw new Error('kokoro adapter given another engine');
      return { text: j.seg.say, voice: j.seg.voice ?? recipes.translator.voice, speed: j.seg.speed ?? recipes.translator.speed, accent: j.seg.accent ?? recipes.translator.accent, out: j.out };
    }),
  };
  const specPath = join(work, `kokoro-${seedOf(JSON.stringify(spec.jobs))}.json`);
  writeFileSync(specPath, JSON.stringify(spec));
  const out = execFileSync(env('BELTBORN_VOICE_PYTHON'), ['-I', join(ROOT, 'tools/voice/kokoro.py'), specPath], { encoding: 'utf8', maxBuffer: 1 << 26 });
  for (const r of JSON.parse(out) as { out: string; phonemes: string }[]) phonemes.set(r.out, r.phonemes);
};

const espeak: Adapter = (jobs) => {
  for (const j of jobs) {
    if (j.seg.engine !== 'espeak') throw new Error('espeak adapter given another engine');
    if (j.seg.voice.startsWith('mb')) throw new Error(`MBROLA voice ${j.seg.voice} refused`);
    execFileSync('espeak-ng', ['-v', j.seg.voice, '-s', String(j.seg.speed), '-p', String(j.seg.pitch), '-w', j.out, j.seg.say]);
  }
};

const ADAPTERS: Readonly<Record<SaySegment['engine'], Adapter>> = { kokoro, espeak };
const phonemes = new Map<string, string>();

/** Render every say-segment of these segment lists in one batch per engine; returns the WAV path per segment. */
function renderSpeech(lists: readonly { readonly key: string; readonly segments: readonly Segment[]; readonly voice?: { readonly voice: string; readonly speed: number; readonly accent: 'us' | 'gb' } }[], recipes: Recipes, work: string): Map<string, string> {
  const paths = new Map<string, string>();
  const byEngine = new Map<SaySegment['engine'], Job[]>();
  for (const list of lists) {
    list.segments.forEach((s, i) => {
      if (!('say' in s)) return;
      const seg: SaySegment = s.engine === 'kokoro' && list.voice ? { ...s, ...list.voice } : s;
      const out = join(work, `${list.key.replace(/[^a-z0-9.-]/g, '_')}.${i}.wav`);
      paths.set(`${list.key}#${i}`, out);
      byEngine.set(seg.engine, [...(byEngine.get(seg.engine) ?? []), { seg, out }]);
    });
  }
  for (const [engine, jobs] of byEngine) ADAPTERS[engine](jobs, recipes, work);
  return paths;
}

/** One line from its rendered segments: chain (or none, for the raw comparison), clicks, joined. */
function assemble(key: string, segments: readonly Segment[], lineToggle: { preset: string; species: string | null }, recipes: Recipes, wavs: Map<string, string>, processed: boolean): Float32Array {
  const r = rng(seedOf(key));
  const clicks: Clicks | null = lineToggle.species === null ? null : recipes.species[lineToggle.species]!;
  const pieces: Float32Array[] = [];
  segments.forEach((s, i) => {
    if ('pause' in s) pieces.push(new Float32Array(Math.round(RATE * s.pause)));
    else if ('clicks' in s) {
      if (processed && clicks) pieces.push(clickRun(RATE, s.clicks, { ...clicks, level: s.level ?? clicks.level }, r));
    } else {
      let pcm = decodeWav(wavs.get(`${key}#${i}`)!);
      // Each piece of speech enters the chain at the same level, so presets and clicks balance the same way everywhere.
      const p = peak(pcm);
      for (let j = 0; j < pcm.length; j++) pcm[j] = (pcm[j]! / (p || 1)) * 0.5;
      if (processed) pcm = translate(pcm, RATE, recipes.presets[s.preset ?? lineToggle.preset]! as Preset, clicks, r);
      pieces.push(pcm);
    }
  });
  return joinPcm(pieces, RATE, 0.06);
}

/** Level to the target loudness under the true-peak ceiling, add the lead-in, encode, and measure the file. */
function finish(pcm: Float32Array, out: string, recipes: Recipes, work: string): { gainDb: number; seconds: number; peakDb: number; lufs: number | null; truePeakDb: number; bytes: number; sha256: string } {
  const tmp = join(work, `level-${seedOf(out)}.wav`);
  writeWav(pcm, tmp);
  const { lufs: target, truePeakDb: ceilingDb } = recipes.loudness;
  const lead = Math.round(RATE * 0.01);
  // Gain to the loudness target, a limiter on sample peaks starting 1 dB under the true-peak ceiling. Measured on the
  // encoded file (MP3 adds its own overshoot, most on crushed lines): the gain and the limiter's own ceiling are
  // corrected and the file re-encoded until both targets hold (a few passes).
  let gainDb = target - loudness(tmp).lufs;
  let limitDb = ceilingDb - 1;
  const encode = (): { lufs: number; truePeakDb: number } => {
    const level = limit(Float32Array.from(pcm, (v) => v * 10 ** (gainDb / 20)), RATE, 10 ** (limitDb / 20));
    // 10 ms of silence first, as for the effects: Chromium's MP3 decoder can lose part of an onset in the first milliseconds.
    const framed = new Float32Array(lead + level.length + Math.round(RATE * 0.05));
    framed.set(level.map((v) => Math.max(-1, Math.min(1, v))), lead);
    ffmpeg(['-y', '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-i', '-', '-c:a', 'libmp3lame', '-b:a', `${recipes.loudness.kbps}k`, '-ac', '1', '-map_metadata', '-1', '-id3v2_version', '0', '-write_xing', '1', out], Buffer.from(framed.buffer));
    return loudness(out);
  };
  let got = encode();
  for (let pass = 0; pass < 8 && (got.truePeakDb > ceilingDb || Math.abs(target - got.lufs) > 0.3); pass++) {
    if (got.truePeakDb > ceilingDb) limitDb -= got.truePeakDb - ceilingDb + 0.2;
    gainDb += target - got.lufs;
    got = encode();
  }
  // The ceiling is the hard rule: if the passes ran out above it, give up loudness, not headroom.
  for (let pass = 0; pass < 4 && got.truePeakDb > ceilingDb; pass++) {
    gainDb -= got.truePeakDb - ceilingDb + 0.1;
    got = encode();
  }
  if (got.truePeakDb > ceilingDb) throw new Error(`${out}: true peak ${got.truePeakDb} dBTP is over the ${ceilingDb} dBTP ceiling`);
  const decoded = decodeWav(out);
  const after = loudness(out);
  const data = readFileSync(out);
  return { gainDb: round(gainDb), seconds: round(decoded.length / RATE, 3), peakDb: round(dB(peak(decoded))), lufs: Number.isFinite(after.lufs) ? after.lufs : null, truePeakDb: after.truePeakDb, bytes: statSync(out).size, sha256: createHash('sha256').update(data).digest('hex') };
}

{
  const args = process.argv.slice(2);
  const take = (flag: string, n: number): string[] | null => {
    const i = args.indexOf(flag);
    if (i < 0) return null;
    const v = args.splice(i, n + 1).slice(1);
    if (v.length !== n) throw new Error(`${flag} needs ${n} value(s)`);
    return v;
  };
  const raw = take('--raw', 2);
  const variations = take('--variations', 1)?.[0] ?? null;
  const noLines = args.includes('--no-lines');
  const only = new Set(args.filter((a) => !a.startsWith('--')));
  const recipes = readRecipes();
  const work = mkdtempSync(join(tmpdir(), 'beltborn-voice-'));
  try {
    if (!noLines) {
      const lines = recipes.lines.filter((l) => only.size === 0 || only.has(l.id));
      const wavs = renderSpeech(lines.map((l) => ({ key: l.id, segments: l.segments })), recipes, work);
      mkdirSync(CLEAN, { recursive: true });
      const indexPath = join(CLEAN, 'index.json');
      let index: VoiceEntry[] = existsSync(indexPath) ? (JSON.parse(readFileSync(indexPath, 'utf8')) as { entries: VoiceEntry[] }).entries : [];
      const rawIds = new Set(raw ? raw[1]!.split(',') : []);
      for (const l of lines) {
        const file = `${l.id}.mp3`;
        const m = finish(assemble(l.id, l.segments, l, recipes, wavs, true), join(CLEAN, file), recipes, work);
        const engines = [...new Set(l.segments.flatMap((s) => ('say' in s ? [s.engine === 'kokoro' ? `kokoro:${s.voice ?? recipes.translator.voice}@${s.speed ?? recipes.translator.speed}` : `espeak:${s.voice}`] : [])))];
        index = [...index.filter((e) => e.id !== l.id), { id: l.id, file, preset: l.preset, engines, ...m }];
        console.log(`${l.id}: ${m.seconds.toFixed(2)} s, ${(m.bytes / 1024).toFixed(0)} KB, ${m.lufs?.toFixed(1) ?? 'short'} LUFS, true peak ${m.truePeakDb.toFixed(1)} dBTP`);
        for (const [i, s] of l.segments.entries()) if ('say' in s && s.engine === 'kokoro') console.log(`  /${phonemes.get(wavs.get(`${l.id}#${i}`)!) ?? '?'}/`);
        if (raw && rawIds.has(l.id)) {
          mkdirSync(raw[0]!, { recursive: true });
          const r = finish(assemble(l.id, l.segments, l, recipes, wavs, false), join(raw[0]!, `${l.id}.raw.mp3`), recipes, work);
          copyFileSync(join(CLEAN, file), join(raw[0]!, `${l.id}.processed.mp3`));
          console.log(`  raw comparison: ${r.seconds.toFixed(2)} s, ${r.lufs?.toFixed(1)} LUFS`);
        }
      }
      const known = new Set(recipes.lines.map((l) => l.id));
      index = index.filter((e) => known.has(e.id)).sort((a, b) => a.id.localeCompare(b.id));
      writeFileSync(indexPath, JSON.stringify({ note: 'Written by node tools/voice/render.ts from audio/voice/recipes.json; measured from the clips. Do not edit by hand.', entries: index }, null, 2) + '\n');
    }
    if (variations) {
      mkdirSync(variations, { recursive: true });
      const v = recipes.variations;
      const lists = v.lines.flatMap((line) => v.voices.map((voice) => ({ key: `${line.id}.${voice.voice}`, segments: line.segments, voice: { voice: voice.voice, speed: voice.speed, accent: voice.accent }, line, voiceDef: voice })));
      const wavs = renderSpeech(lists, recipes, work);
      const out: Record<string, unknown>[] = [];
      for (const l of lists) {
        for (const strength of v.strengths) {
          const file = `${l.line.id}.${l.voiceDef.voice}.${strength}.mp3`;
          const m = finish(assemble(l.key, l.segments, { preset: strength, species: l.line.species }, recipes, wavs, true), join(variations, file), recipes, work);
          out.push({ file, line: l.line.id, kind: l.line.kind, voice: l.voiceDef.voice, speed: l.voiceDef.speed, accent: l.voiceDef.accent, strength, seconds: m.seconds, lufs: m.lufs, truePeakDb: m.truePeakDb, bytes: m.bytes, note: l.voiceDef.note });
        }
        console.log(`variations ${l.key}: done`);
      }
      writeFileSync(join(variations, 'variations.json'), JSON.stringify({ note: 'Written by node tools/voice/render.ts --variations from audio/voice/recipes.json (variations).', clips: out }, null, 2) + '\n');
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
