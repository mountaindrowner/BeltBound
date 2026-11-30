/**
 * node tools/voice/render.ts [--raw <dir> <id,id,...>] [--variations <dir>] [--samples <dir>] [--no-lines] [id ...]
 *
 * Renders the translator voices (M5-VOICE-01, M5-VOICE-02) from audio/voice/recipes.json, each speaker in its
 * species' vocal profile from audio/voice/profiles.json. An authoring tool: it needs ffmpeg, the espeak-ng
 * binary and, for Kokoro, a Python with onnxruntime and numpy plus the downloaded model; it never runs in CI,
 * `npm run check` or the build (those only copy and validate the finished clips).
 *
 * Environment (paths on the authoring machine, never committed):
 * - BELTBORN_VOICE_PYTHON: a Python with onnxruntime and numpy (a scratch venv)
 * - BELTBORN_KOKORO_DIR: a download of onnx-community/Kokoro-82M-v1.0-ONNX at the recipe's revision (onnx/, voices/)
 * - BELTBORN_MISAKI_DATA: the data/ folder of the misaki wheel named in the recipe (its English dictionaries)
 *
 * Each segment goes through its engine adapter (`kokoro` or `espeak`; an adapter is a function from jobs to
 * WAV files, so another engine is one more adapter; Kokoro speaks in the profile's voice blend), then the
 * translator chain with its preset and the speaker's profile (voice motion, colour, stims); the speaker's
 * stims sometimes fall between two phrases. Segments are joined, levelled to the recipe's loudness (integrated
 * LUFS, held under the true-peak ceiling), given a 10 ms lead-in and written as small mono MP3s to
 * audio/voice/clean/, measured into audio/voice/clean/index.json.
 *
 * --raw <dir> <ids>: also writes, for those lines, the engines' output joined and levelled the same way but
 *   with no chain and no clicks (<id>.raw.mp3) next to a copy of the processed clip (<id>.processed.mp3).
 * --variations <dir>: renders the owner's listening set (every variation line in every listed voice at every
 *   strength) into <dir>, with variations.json describing them.
 * --samples <dir>: renders every profile's sample lines (not wired to dialogue) into <dir>, with samples.json; with
 *   --no-lines, ids name the profiles or samples to render (all when none).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { clickRun, join as joinPcm, limit, peak, rng, seedOf, translate, type Preset, type VoiceProfile } from './chain.ts';
import { readProfiles, readRecipes, VOICE_ROOT, type Profile, type Profiles, type Recipes, type SaySegment, type Segment } from './recipes.ts';
import { pickStim, stim, type Stims } from './stims.ts';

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
  /** The speaker's voice, for a segment that does not name one. */
  readonly voice: NonNullable<Profile['voice']>;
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
      // A segment that names a voice speaks in it alone; otherwise in the speaker's blend (style vectors averaged).
      const blend = j.seg.voice ? [[j.seg.voice, 1]] : j.voice.blend;
      return { text: j.seg.say, blend, speed: j.seg.speed ?? j.voice.speed, accent: j.seg.accent ?? j.voice.accent, out: j.out };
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

/** The profile a segment is spoken in: its own `profile`, else the line's speaker, else the translator itself. */
function profileOf(s: Segment, lineProfile: string | null, profiles: Profiles): Profile {
  const key = ('say' in s ? s.profile : undefined) ?? lineProfile ?? 'translator';
  return profiles.profiles[key]!;
}

/** What the chain needs from a profile. */
function chainProfile(p: Profile): VoiceProfile {
  return { motion: p.motion, glitch: p.glitch, colour: p.colour, stims: p.stims as Stims | null };
}

function engineLabel(s: SaySegment, p: Profile): string {
  if (s.engine === 'espeak') return `espeak:${s.voice}`;
  const blend = p.voice!.blend;
  const voice = s.voice ?? (blend.length === 1 ? blend[0]![0] : blend.map(([v, w]) => `${v}*${w}`).join('+'));
  return `kokoro:${voice}@${s.speed ?? p.voice!.speed}`;
}

interface SpeechList {
  readonly key: string;
  readonly segments: readonly Segment[];
  /** The speaker's profile key (null: the translator's own voice). */
  readonly profile: string | null;
  readonly voice?: { readonly voice: string; readonly speed: number; readonly accent: 'us' | 'gb' };
}

/** Render every say-segment of these segment lists in one batch per engine; returns the WAV path per segment. */
function renderSpeech(lists: readonly SpeechList[], recipes: Recipes, profiles: Profiles, work: string): Map<string, string> {
  const paths = new Map<string, string>();
  const byEngine = new Map<SaySegment['engine'], Job[]>();
  for (const list of lists) {
    list.segments.forEach((s, i) => {
      if (!('say' in s)) return;
      const seg: SaySegment = s.engine === 'kokoro' && list.voice ? { ...s, ...list.voice } : s;
      const out = join(work, `${list.key.replace(/[^a-z0-9.-]/g, '_')}.${i}.wav`);
      paths.set(`${list.key}#${i}`, out);
      byEngine.set(seg.engine, [...(byEngine.get(seg.engine) ?? []), { seg, out, voice: profileOf(s, list.profile, profiles).voice! }]);
    });
  }
  for (const [engine, jobs] of byEngine) ADAPTERS[engine](jobs, recipes, work);
  return paths;
}

/**
 * One line from its rendered segments: each spoken segment through the chain in its preset and profile (or no
 * chain, for the raw comparison), click and stim segments synthesised, the speaker's stims sometimes between
 * two phrases, all joined.
 */
function assemble(key: string, segments: readonly Segment[], line: { preset: string; species: string | null; seed?: number | undefined }, recipes: Recipes, profiles: Profiles, wavs: Map<string, string>, processed: boolean): Float32Array {
  const r = rng(seedOf(line.seed ? `${key}~${line.seed}` : key));
  const speaker = profiles.profiles[line.species ?? 'translator']!;
  const pieces: Float32Array[] = [];
  segments.forEach((s, i) => {
    if ('pause' in s) pieces.push(new Float32Array(Math.round(RATE * s.pause)));
    else if ('clicks' in s) {
      if (processed && speaker.clicks) pieces.push(clickRun(RATE, s.clicks, { ...speaker.clicks, level: s.level ?? speaker.clicks.level, atPauses: 0 }, r));
    } else if ('stim' in s) {
      if (processed && speaker.stims) pieces.push(stim(s.stim, RATE, speaker.stims as Stims, r));
    } else {
      let pcm = decodeWav(wavs.get(`${key}#${i}`)!);
      // Each piece of speech enters the chain at the same level, so presets and stims balance the same way everywhere.
      const p = peak(pcm);
      for (let j = 0; j < pcm.length; j++) pcm[j] = (pcm[j]! / (p || 1)) * 0.5;
      const profile = profileOf(s, line.species, profiles);
      if (processed) pcm = translate(pcm, RATE, recipes.presets[s.preset ?? line.preset]! as Preset, chainProfile(profile), r);
      pieces.push(pcm);
      // Between this phrase and the next, the speaker's own stims sometimes come through (never the translator's).
      const next = segments[i + 1];
      const stims = profile.stims as Stims | null;
      if (processed && stims && profile.species !== null && next && 'say' in next && r.next() < stims.betweenPhrases) {
        const kind = pickStim(stims, r);
        if (kind) pieces.push(stim(kind, RATE, stims, r));
      }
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
  const samples = take('--samples', 1)?.[0] ?? null;
  const noLines = args.includes('--no-lines');
  const only = new Set(args.filter((a) => !a.startsWith('--')));
  const profiles = readProfiles();
  const recipes = readRecipes(undefined, profiles);
  const work = mkdtempSync(join(tmpdir(), 'beltborn-voice-'));
  try {
    if (!noLines) {
      const lines = recipes.lines.filter((l) => only.size === 0 || only.has(l.id));
      const wavs = renderSpeech(lines.map((l) => ({ key: l.id, segments: l.segments, profile: l.species })), recipes, profiles, work);
      mkdirSync(CLEAN, { recursive: true });
      const indexPath = join(CLEAN, 'index.json');
      let index: VoiceEntry[] = existsSync(indexPath) ? (JSON.parse(readFileSync(indexPath, 'utf8')) as { entries: VoiceEntry[] }).entries : [];
      const rawIds = new Set(raw ? raw[1]!.split(',') : []);
      for (const l of lines) {
        const file = `${l.id}.mp3`;
        const m = finish(assemble(l.id, l.segments, l, recipes, profiles, wavs, true), join(CLEAN, file), recipes, work);
        const engines = [...new Set(l.segments.flatMap((s) => ('say' in s ? [engineLabel(s, profileOf(s, l.species, profiles))] : [])))];
        index = [...index.filter((e) => e.id !== l.id), { id: l.id, file, preset: l.preset, engines, ...m }];
        console.log(`${l.id}: ${m.seconds.toFixed(2)} s, ${(m.bytes / 1024).toFixed(0)} KB, ${m.lufs?.toFixed(1) ?? 'short'} LUFS, true peak ${m.truePeakDb.toFixed(1)} dBTP`);
        for (const [i, s] of l.segments.entries()) if ('say' in s && s.engine === 'kokoro') console.log(`  /${phonemes.get(wavs.get(`${l.id}#${i}`)!) ?? '?'}/`);
        if (raw && rawIds.has(l.id)) {
          mkdirSync(raw[0]!, { recursive: true });
          const r = finish(assemble(l.id, l.segments, l, recipes, profiles, wavs, false), join(raw[0]!, `${l.id}.raw.mp3`), recipes, work);
          copyFileSync(join(CLEAN, file), join(raw[0]!, `${l.id}.processed.mp3`));
          console.log(`  raw comparison: ${r.seconds.toFixed(2)} s, ${r.lufs?.toFixed(1)} LUFS`);
        }
      }
      const known = new Set(recipes.lines.map((l) => l.id));
      index = index.filter((e) => known.has(e.id)).sort((a, b) => a.id.localeCompare(b.id));
      writeFileSync(indexPath, JSON.stringify({ note: 'Written by node tools/voice/render.ts from audio/voice/recipes.json and audio/voice/profiles.json; measured from the clips. Do not edit by hand.', entries: index }, null, 2) + '\n');
    }
    if (variations) {
      mkdirSync(variations, { recursive: true });
      const v = recipes.variations;
      const lists = v.lines.flatMap((line) => v.voices.map((voice) => ({ key: `${line.id}.${voice.voice}`, segments: line.segments, profile: line.species, voice: { voice: voice.voice, speed: voice.speed, accent: voice.accent }, line, voiceDef: voice })));
      const wavs = renderSpeech(lists, recipes, profiles, work);
      const out: Record<string, unknown>[] = [];
      for (const l of lists) {
        for (const strength of v.strengths) {
          const file = `${l.line.id}.${l.voiceDef.voice}.${strength}.mp3`;
          const m = finish(assemble(l.key, l.segments, { preset: strength, species: l.line.species }, recipes, profiles, wavs, true), join(variations, file), recipes, work);
          out.push({ file, line: l.line.id, kind: l.line.kind, voice: l.voiceDef.voice, speed: l.voiceDef.speed, accent: l.voiceDef.accent, strength, seconds: m.seconds, lufs: m.lufs, truePeakDb: m.truePeakDb, bytes: m.bytes, note: l.voiceDef.note });
        }
        console.log(`variations ${l.key}: done`);
      }
      writeFileSync(join(variations, 'variations.json'), JSON.stringify({ note: 'Written by node tools/voice/render.ts --variations from audio/voice/recipes.json (variations).', clips: out }, null, 2) + '\n');
    }
    if (samples) {
      mkdirSync(samples, { recursive: true });
      const lists = Object.entries(profiles.profiles)
        .flatMap(([name, p]) => p.samples.map((sample) => ({ key: `${name}.${sample.id}`, segments: sample.segments, profile: name, sample, name, p })))
        .filter((l) => !noLines || only.size === 0 || only.has(l.name) || only.has(l.key));
      const wavs = renderSpeech(lists, recipes, profiles, work);
      const out: Record<string, unknown>[] = [];
      for (const l of lists) {
        const file = `${l.key}.mp3`;
        const m = finish(assemble(l.key, l.segments, { preset: 'working', species: l.name }, recipes, profiles, wavs, true), join(samples, file), recipes, work);
        const engines = [...new Set(l.segments.flatMap((s) => ('say' in s ? [engineLabel(s, profileOf(s, l.name, profiles))] : [])))];
        out.push({ file, profile: l.name, species: l.p.species, sample: l.sample.id, kind: l.sample.kind, engines, seconds: m.seconds, lufs: m.lufs, truePeakDb: m.truePeakDb, bytes: m.bytes, sha256: m.sha256 });
        console.log(`sample ${l.key}: ${m.seconds.toFixed(2)} s, ${m.lufs?.toFixed(1) ?? 'short'} LUFS, true peak ${m.truePeakDb.toFixed(1)} dBTP`);
      }
      writeFileSync(join(samples, 'samples.json'), JSON.stringify({ note: 'Written by node tools/voice/render.ts --samples from audio/voice/profiles.json (samples), each in the working preset. Not shipped.', clips: out }, null, 2) + '\n');
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
