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
 *
 * M5-VOICE-03: lines come from audio/voice/recipes.json and the generated audio/voice/lines/*.json; a line that names a
 * cast speaker is spoken in that speaker's voice from audio/voice/cast.json (blend, pitch, formant, effects).
 * M6-TEXT-05b: a `…` in a speaker's text is a pause (recipes.json `ellipsis`; `renderSegments` in recipes.ts): the text is
 *   cut there, the pieces synthesised apart, trimmed of the engine's padding at the cut and joined with the pause before
 *   the chain. The cut segments are part of the recipe hash, so only clips with a cut `…` go stale.
 * M6-VOICE-PIP-01: PIP's lines outside conversations (audio/voice/pip/lines.json, tools/voice/pip-lines.ts) are rendered
 *   after the dialogue lines in his cast voice, through the same casting and chain; they share the clean/ folder and index.
 * M8-CAMPAIGN T6b: the final scene's lines (audio/voice/finale/lines.json, tools/voice/finale-lines.ts) come last, the same way.
 * --stale: only clips whose recipe hash (in the index) changed or whose file is missing; --list-stale prints their ids
 *   and renders nothing (M5-VOICE-07).
 * --shard i/n --entries <file>: render every n-th clip and write its index entries to <file> (parallel runs);
 *   --merge <file,file,...> folds those files into audio/voice/clean/index.json.
 * --auditions <dir>: the owner's audition set (species samples, generic A/B and seeded NPCs, character clips) with index.json.
 * --options [--wer <asr.json>]: the owner's voice options (M5-VOICE-06, audio/voice/options.json; tools/voice/options.ts)
 *   into audio/voice/auditions/options/ with index.json; --wer folds a speech recogniser's word error rates (the
 *   output of tools/voice/asr-check.py, `wer_norm` where present) into the index, per option the mean over its clips.
 *   Options are never cast and never shipped.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { clickRun, join as joinPcm, limit, peak, rng, seedOf, translate, type Preset, type VoiceProfile } from './chain.ts';
import { castPreset, castProfile, describeVoice, npcVoice, primaryVoice, readCast, speakerVoice, templateVoice, type Cast, type CastVoice } from './cast.ts';
import { readFinaleLines, readPipLines, readProfiles, readRecipes, renderSegments, VOICE_ROOT, type FinaleVoiceLine, type PipVoiceLine, type Profile, type Profiles, type Recipes, type RenderSegment, type SaySegment, type VoiceLine } from './recipes.ts';
import { withPronunciations } from './speech.ts';
import { pickStim, stim, type Stims } from './stims.ts';
import { body } from './timbre.ts';
import { groupClips, optionSegments, optionSound, optionVoice, readOptions } from './options.ts';

const ROOT = resolve(import.meta.dirname, '../..');
/** Lines per engine batch (progress is written after each). */
const BATCH = 24;
const CLEAN = join(VOICE_ROOT, 'clean');
const RATE = 24000;

export interface VoiceEntry {
  readonly id: string;
  readonly file: string;
  readonly preset: string;
  /** The cast speaker (M5-VOICE-03), or null for a line in a species profile's own voice. */
  readonly speaker?: string | null;
  /** SHA-256 of everything the clip was rendered from (line, effective profile and preset, loudness): `--stale` re-renders on a change. */
  readonly recipe?: string;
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
function profileOf(s: RenderSegment, lineProfile: string | null, profiles: Profiles): Profile {
  const key = ('say' in s ? s.profile : undefined) ?? lineProfile ?? 'translator';
  return profiles.profiles[key]!;
}

/** A sung line (Rill's jingles, M5-VOICE-03): the pitch snapped to whole tones with a singer's vibrato. */
function sungProfile(p: Profile): Profile {
  return { ...p, motion: { ...p.motion, quantize: 2, wobble: { rate: 5.5, semitones: 0.35 }, jumps: { ...p.motion.jumps, perSecond: 0 } } };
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
  readonly segments: readonly RenderSegment[];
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
      let seg: SaySegment = s.engine === 'kokoro' && list.voice ? { ...s, ...list.voice } : s;
      const voice = profileOf(s, list.profile, profiles).voice!;
      // A sung line is spoken a little slower, so the stepped melody has room (M5-VOICE-03).
      if (seg.engine === 'kokoro' && seg.sung) seg = { ...seg, speed: Math.round((seg.speed ?? voice.speed) * 0.9 * 1000) / 1000 };
      const out = join(work, `${list.key.replace(/[^a-z0-9.-]/g, '_')}.${i}.wav`);
      paths.set(`${list.key}#${i}`, out);
      byEngine.set(seg.engine, [...(byEngine.get(seg.engine) ?? []), { seg, out, voice }]);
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
function assemble(key: string, segments: readonly RenderSegment[], line: { preset: string; species: string | null; seed?: number | undefined }, recipes: Recipes, profiles: Profiles, wavs: Map<string, string>, processed: boolean): Float32Array {
  const r = rng(seedOf(line.seed ? `${key}~${line.seed}` : key));
  const speaker = profiles.profiles[line.species ?? 'translator']!;
  const pieces: Float32Array[] = [];
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i]!;
    if ('pause' in s) pieces.push(new Float32Array(Math.round(RATE * s.pause)));
    else if ('clicks' in s) {
      if (processed && speaker.clicks) pieces.push(clickRun(RATE, s.clicks, { ...speaker.clicks, level: s.level ?? speaker.clicks.level, atPauses: 0 }, r));
    } else if ('stim' in s) {
      if (processed && speaker.stims) pieces.push(inBody(stim(s.stim, RATE, speaker.stims as Stims, r), speaker));
    } else {
      // A sentence cut at its `…` (M6-TEXT-05b): the pieces, synthesised apart, are joined with the ellipsis pauses
      // before the chain, so the chain hears one utterance with a pause in it (a radio's static rises in it, as in any
      // pause) instead of separate phrases.
      const said: Float32Array[] = [decodeWav(wavs.get(`${key}#${i}`)!)];
      const gaps: number[] = [];
      for (let n = segments[i + 1], m = segments[i + 2]; n && 'ellipsis' in n && m && 'say' in m; n = segments[i + 1], m = segments[i + 2]) {
        gaps.push(n.pause);
        said.push(decodeWav(wavs.get(`${key}#${i + 2}`)!));
        i += 2;
      }
      let pcm = said.length === 1 ? said[0]! : joinPcm(said.flatMap((w, k) => [...(k > 0 ? [silence(gaps[k - 1]!)] : []), trimQuiet(w, k > 0, k < said.length - 1)]), RATE, 0);
      // Each piece of speech enters the chain at the same level, so presets and stims balance the same way everywhere.
      const p = peak(pcm);
      for (let j = 0; j < pcm.length; j++) pcm[j] = (pcm[j]! / (p || 1)) * 0.5;
      const profile = 'sung' in s && s.sung ? sungProfile(profileOf(s, line.species, profiles)) : profileOf(s, line.species, profiles);
      if (processed) pcm = translate(pcm, RATE, recipes.presets[s.preset ?? line.preset]! as Preset, chainProfile(profile), r);
      pieces.push(pcm);
      // Between this phrase and the next, the speaker's own stims sometimes come through (never the translator's, which
      // has none; PIP's motors and bleeps since M5-VOICE-05).
      const next = segments[i + 1];
      const stims = profile.stims as Stims | null;
      if (processed && stims && next && 'say' in next && r.next() < stims.betweenPhrases) {
        const kind = pickStim(stims, r);
        if (kind) pieces.push(inBody(stim(kind, RATE, stims, r), profile));
      }
    }
  }
  return joinPcm(pieces, RATE, 0.06);
}

/** Kept around the words at an ellipsis cut (M6-TEXT-05b), so a soft onset or release is never clipped. */
const CUT_MARGIN = 0.02;

/**
 * The engine's own silence at an ellipsis cut (M6-TEXT-05b): Kokoro pads every piece with about 0.3 s before and
 * 0.3-0.5 s after the words. At a cut it is taken off, down to CUT_MARGIN around anything within 35 dB of the piece's
 * loudest 5 ms, so the pause between the words is the pause as set. The clip's own edges keep their padding.
 */
function trimQuiet(pcm: Float32Array, start: boolean, end: boolean): Float32Array {
  const frame = Math.round(RATE * 0.005);
  const margin = Math.round(RATE * CUT_MARGIN);
  const rms = Array.from({ length: Math.floor(pcm.length / frame) }, (_, k) => {
    let sum = 0;
    for (let j = k * frame; j < (k + 1) * frame; j++) sum += pcm[j]! ** 2;
    return Math.sqrt(sum / frame);
  });
  const floor = Math.max(0, ...rms) * 10 ** (-35 / 20);
  const first = rms.findIndex((v) => v > floor);
  const last = rms.findLastIndex((v) => v > floor);
  if (first < 0) return pcm;
  return pcm.subarray(start ? Math.max(0, first * frame - margin) : 0, end ? Math.min(pcm.length, (last + 1) * frame + margin) : pcm.length);
}

/** An ellipsis pause: the time from the end of one piece's words to the start of the next's, margins included. */
function silence(pause: number): Float32Array {
  return new Float32Array(Math.max(0, Math.round(RATE * (pause - 2 * CUT_MARGIN))));
}

/** A stim heard in the same space as the voice (M5-VOICE-05: an Ool's bubbles inside the jar); unchanged without a body. */
function inBody(pcm: Float32Array, p: Profile): Float32Array {
  return p.colour.body ? body(pcm, RATE, p.colour.body) : pcm;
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

/** A line with the cast folded in: `species` and `preset` name the speaker's effective profile and preset. */
type CastLine = Omit<VoiceLine | PipVoiceLine, 'segments'> & { readonly segments: readonly RenderSegment[]; readonly basePreset: string };
interface Casting {
  readonly cast: Cast;
  readonly profiles: Profiles;
  readonly recipes: Recipes;
  readonly lines: readonly CastLine[];
}

/**
 * Fold the casting sheet into the profiles and presets (M5-VOICE-03): each speaker's profile with its own voice, pitch,
 * formant and effects under `@<id>`, and each preset it is heard in, with its effects, under `@<id>~<preset>`. A line
 * that names a speaker then renders through the same chain as before.
 */
function withCast(cast: Cast, profiles: Profiles, recipes: Recipes, pipLines: readonly PipVoiceLine[] = [], finaleLines: readonly FinaleVoiceLine[] = []): Casting {
  const P: Record<string, Profile> = { ...profiles.profiles };
  const presets: Record<string, Recipes['presets'][string]> = { ...recipes.presets };
  const byId = new Map(Object.values(cast.speakers).map((s) => [s.id, s]));
  // M6-VOICE-PIP-01: PIP's lines outside conversations come after the dialogue lines, cast the same way; then the final
  // scene's (M8-CAMPAIGN T6b: Mara's retrospective, PIP over the first rock).
  const lines = [...recipes.lines, ...pipLines, ...finaleLines].map((l): CastLine => {
    if (l.speaker === undefined) return { ...l, segments: renderSegments(l.segments, () => undefined, recipes.ellipsis), basePreset: l.preset };
    const sp = byId.get(l.speaker);
    if (!sp) throw new Error(`${l.id}: speaker ${l.speaker} is not cast`);
    const key = `@${sp.id}`;
    // The speaker as heard: with their people's accent where the cast gives it (M5-VOICE-07).
    P[key] ??= castProfile(profiles.profiles[sp.profile]!, speakerVoice(cast, sp), cast);
    const pk = `@${sp.id}~${l.preset}`;
    presets[pk] ??= castPreset(recipes.presets, sp, cast, l.preset);
    // A segment spoken in a profile with phrasing (M5-VOICE-07: the translator's own voice) becomes phrases with pauses.
    // Every other say-segment is cut at its `…`, with silence between the pieces (M6-TEXT-05b).
    const segments = renderSegments(l.segments, (s) => P[s.profile ?? key]?.phrasing, recipes.ellipsis);
    return { ...l, segments, species: key, preset: pk, basePreset: l.preset };
  });
  return { cast, profiles: { ...profiles, profiles: P }, recipes: { ...recipes, presets }, lines };
}

/** A profile's words about itself (M5-VOICE-05): changing a note or the owner's verdict never re-renders a clip. */
const PROFILE_WORDS = new Set(['note', 'brief', 'review', 'samples']);
const sound = (p: Profile | undefined): unknown => (p ? Object.fromEntries(Object.entries(p).filter(([k]) => !PROFILE_WORDS.has(k))) : p);

/** What a clip is rendered from, hashed: a change to the line, its speaker's cast voice, profile or preset re-renders it. */
function recipeHash(l: CastLine, c: Casting): string {
  const segProfiles = l.segments.flatMap((s) => ('say' in s && s.profile ? [sound(c.profiles.profiles[s.profile])] : []));
  const segPresets = l.segments.flatMap((s) => ('say' in s && s.preset ? [c.recipes.presets[s.preset]] : []));
  const spec = { line: { ...l, species: undefined, preset: l.basePreset }, profile: sound(c.profiles.profiles[l.species ?? 'translator']), preset: c.recipes.presets[l.preset], segProfiles, segPresets, loudness: c.recipes.loudness };
  return createHash('sha256').update(JSON.stringify(spec)).digest('hex');
}

function readIndex(): Map<string, VoiceEntry> {
  const path = join(CLEAN, 'index.json');
  return new Map((existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as { entries: VoiceEntry[] }).entries : []).map((e) => [e.id, e]));
}

function writeIndex(index: ReadonlyMap<string, VoiceEntry>, lines: readonly { readonly id: string }[]): void {
  const known = new Set(lines.map((l) => l.id));
  const entries = [...index.values()].filter((e) => known.has(e.id)).sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(join(CLEAN, 'index.json'), JSON.stringify({ note: 'Written by node tools/voice/render.ts from audio/voice/recipes.json, audio/voice/lines/, audio/voice/cast.json and audio/voice/profiles.json; measured from the clips. Do not edit by hand.', entries }, null, 1) + '\n');
}

/**
 * The owner's audition set (M5-VOICE-03), into `dir` with index.json: per people, its profile sample (template A saying
 * the first generic line); per named speaker, their audition clips (copies of the shipped page clips); per people,
 * templates A and B and three seeded NPCs saying the second generic line.
 */
function renderAuditions(dir: string, c: Casting, recipes: Recipes, profiles: Profiles, work: string): void {
  mkdirSync(dir, { recursive: true });
  const { cast } = c;
  const P: Record<string, Profile> = { ...c.profiles.profiles };
  const presets: Record<string, Recipes['presets'][string]> = { ...c.recipes.presets };
  interface Job { id: string; kind: 'species' | 'generic'; species: string; speaker: string | null; text: string; voice: CastVoice; seed?: string }
  const jobs: Job[] = [];
  for (const [people, g] of Object.entries(cast.generic)) {
    // Templates as heard: with the people's accent where it applies to them (M5-VOICE-07).
    const a = templateVoice(cast, people, 'a');
    jobs.push({ id: `species.${people}`, kind: 'species', species: people, speaker: null, text: g.lines[0], voice: a });
    jobs.push({ id: `generic.${people}.a`, kind: 'generic', species: people, speaker: `generic ${people} A`, text: g.lines[1], voice: a });
    jobs.push({ id: `generic.${people}.b`, kind: 'generic', species: people, speaker: `generic ${people} B`, text: g.lines[1], voice: templateVoice(cast, people, 'b') });
    for (const seed of ['npc-1', 'npc-2', 'npc-3']) jobs.push({ id: `generic.${people}.${seed}`, kind: 'generic', species: people, speaker: `generic ${people}, seed ${seed}`, text: g.lines[1], voice: npcVoice(cast, people, seed), seed });
  }
  const lists = jobs.map((j) => {
    const key = `@aud:${j.id}`;
    P[key] = castProfile(profiles.profiles[j.voice.profile]!, j.voice, cast);
    presets[key] = castPreset(recipes.presets, j.voice, cast);
    // Cut at each `…` like the dialogue clips (M6-TEXT-05b).
    const segments = renderSegments([{ engine: 'kokoro', say: withPronunciations(j.text, cast.pronounce) }], () => undefined, recipes.ellipsis);
    return { key: j.id, segments, profile: key, job: j };
  });
  const aud: Profiles = { ...c.profiles, profiles: P };
  const audRecipes: Recipes = { ...c.recipes, presets };
  const wavs = renderSpeech(lists, audRecipes, aud, work);
  const summary = (v: CastVoice): Record<string, unknown> => ({
    base: primaryVoice(v),
    blend: v.blend,
    pitch: Math.round((profiles.profiles[v.profile]!.motion.semitones + v.semitones) * 100) / 100,
    formant: Math.round(profiles.profiles[v.profile]!.motion.formant * v.formant * 1000) / 1000,
    speed: v.speed,
    chain: v.preset,
    effects: v.effects.map((e) => cast.effects[e]!.words),
    words: describeVoice(v, cast, profiles),
  });
  const out: Record<string, unknown>[] = [];
  for (const l of lists) {
    const file = `${l.job.id}.mp3`;
    const m = finish(assemble(l.key, l.segments, { preset: l.profile, species: l.profile }, audRecipes, aud, wavs, true), join(dir, file), recipes, work);
    // A species clip carries the profile's verdict, unless the people's accent (M5-VOICE-07) changed it: then the people's.
    const people = cast.generic[l.job.species]!;
    const review = l.job.kind === 'species' && l.job.species !== 'human' && !people.accent?.templates ? profiles.profiles[l.job.species]!.review : people.review;
    out.push({ id: l.job.id, file, kind: l.job.kind, species: l.job.species, speaker: l.job.speaker, text: l.job.text, ...(l.job.seed ? { seed: l.job.seed } : {}), cast: summary(l.job.voice), review, seconds: m.seconds, bytes: m.bytes });
    console.log(`audition ${l.job.id}: ${m.seconds.toFixed(2)} s`);
  }
  // Named speakers: their real clips, as shipped.
  const index = readIndex();
  for (const [name, sp] of Object.entries(cast.speakers)) {
    sp.audition.forEach((clip, i) => {
      const e = index.get(clip);
      const line = recipes.lines.find((l) => l.id === clip);
      if (!e || !line) throw new Error(`audition ${name}: clip ${clip} is not rendered`);
      const file = `character.${sp.id}.${i + 1}.mp3`;
      copyFileSync(join(CLEAN, e.file), join(dir, file));
      const text = line.segments.map((s) => ('say' in s ? s.say.replace(/\[([^\]]+)\]\(\/[^/]+\/\)/g, '$1') : 'clicks' in s ? '(clicks)' : '')).filter(Boolean).join(' ');
      out.push({ id: `character.${sp.id}.${i + 1}`, file, kind: 'character', species: sp.profile, speaker: name, text, clip, cast: summary(speakerVoice(cast, sp)), review: sp.review, seconds: e.seconds, bytes: e.bytes });
    });
  }
  const order = { species: 0, character: 1, generic: 2 } as const;
  out.sort((a, b) => order[a['kind'] as keyof typeof order] - order[b['kind'] as keyof typeof order] || String(a['species']).localeCompare(String(b['species'])) || String(a['id']).localeCompare(String(b['id'])));
  writeFileSync(join(dir, 'index.json'), JSON.stringify({ note: "The owner's audition set (M5-VOICE-03), written by node tools/voice/render.ts --auditions from audio/voice/cast.json and audio/voice/profiles.json. kind species: the people's profile (template A) saying its sample line; character: a named speaker's real dialogue clip, as shipped; generic: templates A and B and three seeded NPC voices saying one line. `cast` is the voice in plain words; `review` is the verdict on file (the owner's, M5-VOICE-05). Not shipped in the game.", clips: out }, null, 1) + '\n');
}

/**
 * The owner's voice options (M5-VOICE-06) into `dir`: every option of every group saying the group's clips, and an
 * index.json shaped for the review page (groups, options, clips, and the recogniser's WER when `werFile` is given).
 */
function renderOptions(dir: string, c: Casting, recipes: Recipes, profiles: Profiles, work: string, werFile: string | null): void {
  mkdirSync(dir, { recursive: true });
  const opts = readOptions(c.cast, profiles, recipes);
  const P: Record<string, Profile> = { ...c.profiles.profiles };
  const presets: Record<string, Recipes['presets'][string]> = { ...c.recipes.presets };
  const lists: (SpeechList & { file: string; text: string })[] = [];
  for (const g of opts.groups) {
    const clips = groupClips(g, c.cast, recipes);
    for (const o of g.options) {
      const key = `@opt:${o.id}`;
      const sound = optionSound(o, c.cast, profiles, recipes);
      P[key] = sound.profile;
      presets[key] = sound.preset;
      clips.forEach((clip, i) => lists.push({ key: `${o.id}.${i + 1}`, segments: optionSegments(o, clip.say), profile: key, file: `${o.id}.${i + 1}.mp3`, text: clip.text }));
    }
  }
  const optProfiles: Profiles = { ...c.profiles, profiles: P };
  const optRecipes: Recipes = { ...c.recipes, presets };
  const wavs = renderSpeech(lists, optRecipes, optProfiles, work);
  const seconds = new Map<string, number>();
  for (const l of lists) {
    const m = finish(assemble(l.key, l.segments, { preset: l.profile!, species: l.profile }, optRecipes, optProfiles, wavs, true), join(dir, l.file), recipes, work);
    seconds.set(l.file, m.seconds);
    console.log(`option ${l.key}: ${m.seconds.toFixed(2)} s`);
  }
  const wer = new Map<string, number>();
  if (werFile) for (const r of JSON.parse(readFileSync(werFile, 'utf8')) as { file: string; wer: number; wer_norm?: number }[]) wer.set(r.file.split('/').pop()!, r.wer_norm ?? r.wer);
  const groups = opts.groups.map((g) => {
    const clips = groupClips(g, c.cast, recipes);
    return {
      id: g.id,
      title: g.title,
      subject: g.subject,
      note: g.note,
      options: g.options.map((o) => {
        const files = clips.map((clip, i) => ({ file: `${o.id}.${i + 1}.mp3`, text: clip.text, seconds: seconds.get(`${o.id}.${i + 1}.mp3`) }));
        const got = files.map((f) => wer.get(f.file)).filter((v): v is number => v !== undefined);
        const v = optionVoice(o, c.cast);
        return { id: o.id, label: o.label, describe: o.describe, voice: { blend: v.blend, speed: v.speed, accent: v.accent }, clips: files, wer: got.length === files.length ? round(got.reduce((a, b) => a + b, 0) / got.length, 3) : null };
      }),
    };
  });
  writeFileSync(join(dir, 'index.json'), JSON.stringify({ note: "The owner's voice options (M5-VOICE-06), written by node tools/voice/render.ts --options from audio/voice/options.json. Each group is one choice; each option says the same clips. `wer`: Whisper base.en word error rate (numbers spelled out), the mean over the option's clips; a machine stand-in for a listener. Not cast and not shipped in the game.", groups }, null, 1) + '\n');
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
  const auditions = take('--auditions', 1)?.[0] ?? null;
  const werFile = take('--wer', 1)?.[0] ?? null;
  const options = args.includes('--options');
  const entriesOut = take('--entries', 1)?.[0] ?? null;
  const shardArg = take('--shard', 1)?.[0] ?? null;
  const shard = shardArg ? (shardArg.split('/').map(Number) as [number, number]) : null;
  const mergeArg = take('--merge', 1)?.[0] ?? null;
  const merge = mergeArg ? mergeArg.split(',') : null;
  const stale = args.includes('--stale');
  const listStale = args.includes('--list-stale');
  const noLines = args.includes('--no-lines');
  const only = new Set(args.filter((a) => !a.startsWith('--')));
  const profiles = readProfiles();
  const recipes = readRecipes(undefined, profiles);
  const pipLines = readPipLines(undefined, new Set(recipes.lines.map((l) => l.id)));
  const cast = withCast(readCast(profiles, recipes), profiles, recipes, pipLines, readFinaleLines(undefined, new Set([...recipes.lines, ...pipLines].map((l) => l.id))));
  const work = mkdtempSync(join(tmpdir(), 'beltborn-voice-'));
  try {
    if (merge) {
      // Shards rendered in parallel each wrote their entries to a file; fold them into the index.
      const index = readIndex();
      for (const f of merge) for (const e of (JSON.parse(readFileSync(f, 'utf8')) as { entries: VoiceEntry[] }).entries) index.set(e.id, e);
      writeIndex(index, cast.lines);
      console.log(`merged ${merge.length} shard file(s): ${index.size} clips in the index`);
    } else if (listStale) {
      // The clips --stale would render, one id per line, without rendering anything (M5-VOICE-07).
      const index = readIndex();
      for (const l of cast.lines) if (index.get(l.id)?.recipe !== recipeHash(l, cast) || !existsSync(join(CLEAN, `${l.id}.mp3`))) console.log(l.id);
    } else if (options) {
      renderOptions(join(VOICE_ROOT, 'auditions/options'), cast, recipes, profiles, work, werFile);
    } else if (!noLines) {
      const index = readIndex();
      let lines = cast.lines.filter((l) => only.size === 0 || only.has(l.id));
      if (stale) lines = lines.filter((l) => index.get(l.id)?.recipe !== recipeHash(l, cast) || !existsSync(join(CLEAN, `${l.id}.mp3`)));
      if (shard) lines = lines.filter((_, i) => i % shard[1] === shard[0]);
      console.log(`rendering ${lines.length} clip(s)${shard ? ` (shard ${shard[0]}/${shard[1]})` : ''}`);
      mkdirSync(CLEAN, { recursive: true });
      const rawIds = new Set(raw ? raw[1]!.split(',') : []);
      const done: VoiceEntry[] = [];
      // In batches, so a long run keeps what it has finished (resume with --stale).
      for (let at = 0; at < lines.length; at += BATCH) {
        const batch = lines.slice(at, at + BATCH);
        const wavs = renderSpeech(batch.map((l) => ({ key: l.id, segments: l.segments, profile: l.species })), recipes, cast.profiles, work);
        for (const l of batch) {
          const file = `${l.id}.mp3`;
          const m = finish(assemble(l.id, l.segments, l, cast.recipes, cast.profiles, wavs, true), join(CLEAN, file), recipes, work);
          const engines = [...new Set(l.segments.flatMap((s) => ('say' in s ? [engineLabel(s, profileOf(s, l.species, cast.profiles))] : [])))];
          const entry: VoiceEntry = { id: l.id, file, preset: l.basePreset, speaker: l.speaker ?? null, recipe: recipeHash(l, cast), engines, ...m };
          done.push(entry);
          index.set(l.id, entry);
          console.log(`${l.id}: ${m.seconds.toFixed(2)} s, ${(m.bytes / 1024).toFixed(0)} KB, ${m.lufs?.toFixed(1) ?? 'short'} LUFS, true peak ${m.truePeakDb.toFixed(1)} dBTP`);
          if (raw && rawIds.has(l.id)) {
            mkdirSync(raw[0]!, { recursive: true });
            const r = finish(assemble(l.id, l.segments, l, cast.recipes, cast.profiles, wavs, false), join(raw[0]!, `${l.id}.raw.mp3`), recipes, work);
            copyFileSync(join(CLEAN, file), join(raw[0]!, `${l.id}.processed.mp3`));
            console.log(`  raw comparison: ${r.seconds.toFixed(2)} s, ${r.lufs?.toFixed(1)} LUFS`);
          }
        }
        if (entriesOut) writeFileSync(entriesOut, JSON.stringify({ entries: done }, null, 1) + '\n');
        else writeIndex(index, cast.lines);
        rmSync(work, { recursive: true, force: true });
        mkdirSync(work, { recursive: true });
      }
    }
    if (auditions) renderAuditions(auditions, cast, recipes, profiles, work);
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
