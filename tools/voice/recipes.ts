/**
 * The tracked voice recipes (audio/voice/recipes.json, M5-VOICE-01) and vocal profiles (audio/voice/profiles.json,
 * M5-VOICE-02): for each voiced dialogue line, what the translator says (engine, text), how it is processed
 * (the preset for its translator state and the speaker's vocal profile: voice blend, pitch and formant motion,
 * glitches, colour and stims), and the engines' exact sources with SHA-256 sums. Read by tools/voice/render.ts (the
 * authoring tool, never in CI) and by tests/unit/voice.test.ts (which checks recipes, content and clips agree).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import { STIM_KINDS } from './stims.ts';

export const VOICE_ROOT = resolve(import.meta.dirname, '../../audio/voice');

const range = z.tuple([z.number().min(0), z.number().min(0)]).refine(([a, b]) => b >= a, 'a range runs low to high');
export const presetSchema = z.strictObject({
  note: z.string().min(1),
  warble: z.strictObject({ rate: z.number().min(0).max(30), depthMs: z.number().min(0).max(5), driftMs: z.number().min(0).max(5) }),
  ring: z.strictObject({ freq: z.number().min(1).max(2000), mix: z.number().min(0).max(1) }),
  flanger: z.strictObject({ delayMs: z.number().min(0).max(20), depthMs: z.number().min(0).max(20), rate: z.number().min(0).max(10), feedback: z.number().min(0).max(0.9), mix: z.number().min(0).max(1) }),
  band: z.strictObject({ low: z.number().min(20).max(2000), high: z.number().min(1000).max(11000) }),
  crush: z.strictObject({ bits: z.number().int().min(2).max(16), holdHz: z.number().min(1000).max(24000), mix: z.number().min(0).max(1) }),
  stutter: z.strictObject({ perSecond: z.number().min(0).max(4), sliceMs: range, repeats: z.tuple([z.number().int().min(1), z.number().int().min(1)]) }),
  dropout: z.strictObject({ perSecond: z.number().min(0).max(6), ms: range, floor: z.number().min(0).max(1) }),
  chirp: z.strictObject({ perSecond: z.number().min(0).max(4), ms: range, level: z.number().min(0).max(1) }),
  crackle: z.strictObject({ perSecond: z.number().min(0).max(40), level: z.number().min(0).max(1), hiss: z.number().min(0).max(0.1) }),
  /**
   * A distant radio link (humans over comms, owner request 2026-12-01): a mid presence lift and a hard compressor
   * flatten the voice the way a handset does, a soft clip saturates it, the signal fades in and out, a static bed
   * rises in the pauses (the set's gain chases the noise), an occasional heterodyne whine, and squelch tails on the
   * key-up and key-down. Optional: presets without it render exactly as before.
   */
  radio: z.strictObject({
    presence: z.strictObject({ freq: z.number().min(300).max(5000), gain: z.number().min(0).max(4), q: z.number().min(0.2).max(5) }),
    compress: z.strictObject({ threshold: z.number().min(0.01).max(1), ratio: z.number().min(1).max(30) }),
    drive: z.number().min(0).max(10),
    fade: z.strictObject({ perSecond: z.number().min(0).max(4), depth: z.number().min(0).max(0.9) }),
    static: z.strictObject({ bed: z.number().min(0).max(0.2), pause: z.number().min(0).max(0.3) }),
    whine: z.strictObject({ freq: z.number().min(200).max(4000), level: z.number().min(0).max(0.1) }),
    squelch: z.strictObject({ ms: z.number().min(0).max(400), level: z.number().min(0).max(0.5) }),
  }).optional(),
  /** How hard this translator state bends the speaker's voice motion (1 = the species profile as written). */
  motion: z.strictObject({ pitch: z.number().min(0).max(4), jumps: z.number().min(0).max(5), glitch: z.number().min(0).max(5) }),
});

/** The owner's verdict on a voice (M5-VOICE-03): every cast entry and species profile starts as a candidate. */
export const reviewSchema = z.strictObject({ status: z.enum(['candidate', 'approved', 'redo']), note: z.string() });

const sha = z.string().regex(/^[0-9a-f]{64}$/);
/** eSpeak NG voices: never an MBROLA voice (mb-*), whose voice data carries non-commercial terms. */
const espeakVoice = z.string().regex(/^(?!mb)[a-z]{2,3}(-[a-z0-9]+)?(\+[a-z0-9]+)?$/);
const kokoroVoice = z.string().regex(/^[abefhijpz][fm]_[a-z]+$/);

/** Regional English voices eSpeak NG phonemises for an accent (M5-VOICE-06; kept equal to ACCENTS in tools/voice/kokoro.py). */
export const REGIONAL = ['en-gb-scotland', 'en-gb-x-gbclan', 'en-gb-x-gbcwmd', 'en-gb-x-rp', 'en-029', 'en-us-nyc', 'en-us', 'en-gb'] as const;
/**
 * The accent Kokoro reads the words in: misaki's American or British dictionary, or (M5-VOICE-06 options; M5-VOICE-07
 * cast, a people's accent) `espeak:<variant>`, an eSpeak NG regional English voice that phonemises the words.
 */
export const accentSchema = z.union([z.enum(['us', 'gb']), z.enum(REGIONAL.map((v) => `espeak:${v}`) as [string, ...string[]])]);
export type Accent = z.infer<typeof accentSchema>;

/** Phrasing (M5-VOICE-06 options, M5-VOICE-07 the translator): each comma (colon, semicolon) and sentence end its own phrase, then this much silence (s). */
export const phrasingSchema = z.strictObject({ comma: z.number().min(0).max(1.5), sentence: z.number().min(0).max(2) });
export type Phrasing = z.infer<typeof phrasingSchema>;

const say = z.discriminatedUnion('engine', [
  z.strictObject({
    engine: z.literal('kokoro'),
    voice: kokoroVoice.optional(),
    speed: z.number().min(0.5).max(2).optional(),
    accent: z.enum(['us', 'gb']).optional(),
    say: z.string().min(1).max(600),
    preset: z.string().optional(),
    profile: z.string().optional(),
    /** A sung line (M5-VOICE-03, Rill's jingles): the pitch snaps to whole tones with a vibrato, a little slower. */
    sung: z.literal(true).optional(),
  }),
  z.strictObject({ engine: z.literal('espeak'), voice: espeakVoice, speed: z.number().int().min(80).max(450), pitch: z.number().int().min(0).max(99), say: z.string().min(1).max(600), preset: z.string().optional(), profile: z.string().optional() }),
]);
export const segmentSchema = z.union([
  say,
  z.strictObject({ clicks: z.number().int().min(1).max(8), level: z.number().min(0).max(1).optional() }),
  z.strictObject({ pause: z.number().min(0.02).max(2) }),
  /** One of the speaker's stims on its own (a Klykk trill between phrases). */
  z.strictObject({ stim: z.enum(STIM_KINDS) }),
]);

/** One clip: a dialogue page and how it is spoken. */
export const lineSchema = z.strictObject({
  /** `<conversation>.<node>`, and `.p2`... for a paged line's later pages (M5-VOICE-03). */
  id: z.string().regex(/^[a-z0-9-]+\.[a-z0-9-]+(\.p([2-9]|1[0-2]))?$/),
  dialogue: z.string().regex(/^dialogue\.[a-z0-9.-]+$/),
  node: z.string().regex(/^[a-z0-9-]+$/),
  /** The page of the node this clip speaks (1 = the first; M5-VOICE-03). Absent: a one-page line. */
  page: z.number().int().min(1).max(12).optional(),
  /** The speaker's cast entry (audio/voice/cast.json `speakers[...].id`, M5-VOICE-03); absent: the species profile as written. */
  speaker: z.string().regex(/^[a-z0-9-]+$/).optional(),
  /** The translator state this line is heard in (aliens), or the comms or intercom colour (humans, PIP). */
  preset: z.string().regex(/^[a-z]+$/),
  /** The speaker's vocal profile (audio/voice/profiles.json); null: the translator's own voice. */
  species: z.string().regex(/^[a-z]+$/).nullable(),
  /**
   * `exact`: every spoken word is a word of the subtitle, in order (the voice never says what the screen does not).
   * `garble`: deliberately not words (no language detected, the reboot), the subtitle shows the garble and its meaning.
   */
  subtitle: z.enum(['exact', 'garble']),
  /** Re-rolls the line's glitches (where the repeats, jumps and stims fall) without changing its id; absent = 0. */
  seed: z.number().int().min(1).max(999).optional(),
  segments: z.array(segmentSchema).min(1).max(10),
});

/** A generated line file (audio/voice/lines/<conversation>.json, M5-VOICE-03): the clips of one conversation. */
export const lineFileSchema = z.strictObject({ note: z.string(), dialogue: z.string().regex(/^dialogue\.[a-z0-9.-]+$/), lines: z.array(lineSchema) });

export const recipesSchema = z.strictObject({
  note: z.string(),
  engines: z.strictObject({
    kokoro: z.strictObject({
      note: z.string(),
      repo: z.literal('onnx-community/Kokoro-82M-v1.0-ONNX'),
      revision: z.string().regex(/^[0-9a-f]{40}$/),
      upstream: z.strictObject({ repo: z.literal('hexgrad/Kokoro-82M'), revision: z.string().regex(/^[0-9a-f]{40}$/) }),
      licence: z.string().min(1),
      attribution: z.string().min(1),
      model: z.strictObject({ file: z.string(), bytes: z.number().int().positive(), sha256: sha }),
      voices: z.record(kokoroVoice, z.strictObject({ sha256: sha, note: z.string().min(1) })),
      lexicon: z.strictObject({ note: z.string(), wheel: z.string(), wheelSha256: sha, files: z.record(z.string().regex(/^(us|gb)_(gold|silver)\.json$/), sha) }),
    }),
    espeak: z.strictObject({ note: z.string(), package: z.string(), licence: z.string() }),
  }),
  loudness: z.strictObject({ lufs: z.number().min(-30).max(-10), truePeakDb: z.number().min(-6).max(-1), kbps: z.number().int().min(32).max(96), sampleRate: z.literal(24000) }),
  presets: z.record(z.string().regex(/^[a-z]+$/), presetSchema),
  lines: z.array(lineSchema),
  /** The owner's listening set: a few short lines in several voices at three strengths. Not shipped. */
  variations: z.strictObject({
    note: z.string(),
    lines: z.array(z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), kind: z.string().min(1), species: z.string().nullable(), segments: z.array(segmentSchema).min(1).max(6) })),
    voices: z.array(z.strictObject({ voice: kokoroVoice, speed: z.number().min(0.5).max(2), accent: z.enum(['us', 'gb']), note: z.string().min(1) })),
    strengths: z.array(z.string().regex(/^[a-z]+$/)),
  }),
});

const semitoneRange = z.tuple([z.number().min(0).max(12), z.number().min(0).max(12)]).refine(([a, b]) => b >= a, 'a range runs low to high');
const factorRange = z.tuple([z.number().min(1).max(4), z.number().min(1).max(4)]).refine(([a, b]) => b >= a, 'a range runs low to high');

/**
 * A vocal profile (M5-VOICE-02): how one people sounds through the Kestrel's translator. The voice (a Kokoro
 * voice or a blend of style vectors), its pitch and formant placement, how the pitch moves, how often words
 * repeat, stretch and sag, the chain colour, and the species' own stims between words.
 */
export const profileSchema = z
  .strictObject({
    /** The species this profile voices (content/species.json); null for the translator's own voice. */
    species: z.string().regex(/^species\.[a-z-]+$/).nullable(),
    note: z.string().min(1),
    /** From the masterplan's species table: what the profile is reaching for. */
    brief: z.string().min(1),
    /** False: this people speaks Trade Basic and gets no translator voice. */
    translated: z.boolean(),
    voice: z
      .strictObject({
        blend: z.array(z.tuple([kokoroVoice, z.number().positive().max(1)])).min(1).max(4),
        speed: z.number().min(0.5).max(2),
        accent: accentSchema,
      })
      .nullable(),
    /** M5-VOICE-07 (the translator, option C): every segment spoken in this profile is split into phrases with pauses. */
    phrasing: phrasingSchema.optional(),
    motion: z.strictObject({
      semitones: z.number().min(-12).max(12),
      formant: z.number().min(0.7).max(1.4),
      drift: z.strictObject({ semitones: z.number().min(0).max(6), seconds: z.number().min(0.2).max(5) }),
      wobble: z.strictObject({ rate: z.number().min(0).max(14), semitones: z.number().min(0).max(3) }),
      jumps: z.strictObject({ perSecond: z.number().min(0).max(3), semitones: semitoneRange, ms: range, up: z.number().min(0).max(1) }),
      formantWobble: z.strictObject({ rate: z.number().min(0).max(10), amount: z.number().min(0).max(0.2) }),
      flatten: z.strictObject({ amount: z.number().min(0).max(1), hz: z.number().min(60).max(400) }),
      quantize: z.number().min(0).max(12),
      /** M5-VOICE-06: each phrase's last `ms` of voice glides down by `semitones`, after any flattening (a dry, falling line end). */
      fall: z.strictObject({ semitones: z.number().min(0).max(12), ms: z.number().min(50).max(1500) }).optional(),
    }),
    glitch: z.strictObject({
      repeats: z.strictObject({ perSecond: z.number().min(0).max(2), ms: range, steps: z.array(z.number().min(-12).max(12)).max(4), gapMs: z.number().min(0).max(200) }),
      tape: z.strictObject({ perSecond: z.number().min(0).max(1), ms: range, depth: z.number().min(0.3).max(1) }),
      stretch: z.strictObject({ perSecond: z.number().min(0).max(1), ms: range, factor: factorRange }),
    }),
    colour: z.strictObject({
      ring: z.strictObject({ freq: z.number().min(1).max(2000), mix: z.number().min(0).max(1) }),
      comb: z.strictObject({ freq: z.number().min(50).max(4000), feedback: z.number().min(0).max(0.95), mix: z.number().min(0).max(1) }),
      chorus: z.strictObject({ voices: z.number().int().min(0).max(3), semitones: z.number().min(0).max(2), mix: z.number().min(0).max(1) }),
      double: z.strictObject({ semitones: z.number().min(-12).max(12), mix: z.number().min(0).max(1), delayMs: z.number().min(0).max(120) }),
      /** M5-VOICE-05 timbre stages (tools/voice/timbre.ts), each optional. A channel vocoder on a buzzy carrier: */
      vocoder: z.strictObject({ bands: z.number().int().min(6).max(40), low: z.number().min(60).max(1000), high: z.number().min(2000).max(10000), mix: z.number().min(0).max(1), carrier: z.enum(['saw', 'square']), hz: z.number().min(50).max(600), follow: z.number().min(0).max(1), quantize: z.number().min(0).max(12), noise: z.number().min(0).max(1) }).optional(),
      /** Vocal fry and grit (gravel). */
      fry: z.strictObject({ rate: z.number().min(10).max(120), depth: z.number().min(0).max(1), jitter: z.number().min(0).max(1), grit: z.number().min(0).max(1) }).optional(),
      /** A sweeping resonance (a liquid wobble). */
      wet: z.strictObject({ rate: z.number().min(0.5).max(20), freq: z.number().min(150).max(4000), depth: z.number().min(0).max(0.9), mix: z.number().min(0).max(1) }).optional(),
      /** The space the voice is in, after the comms band: muffle, peaks, a tuned body, early reflections. */
      body: z.strictObject({
        lowpass: z.number().min(0).max(11000),
        // A negative gain takes the band out instead (a dip, M5-VOICE-06: Pelagi's mid-high cut).
        peaks: z.array(z.strictObject({ freq: z.number().min(40).max(8000), gain: z.number().min(-0.95).max(4), q: z.number().min(0.3).max(20) })).max(4),
        comb: z.strictObject({ freq: z.number().min(50).max(4000), feedback: z.number().min(0).max(0.95), mix: z.number().min(0).max(1) }),
        room: z.strictObject({ ms: z.array(z.number().min(1).max(120)).max(8), decay: z.number().min(0).max(1), mix: z.number().min(0).max(1) }),
      }).optional(),
      /** A bass rumble rebuilt from the pitch, after the comms band. */
      sub: z.strictObject({ fundamental: z.number().min(0).max(2), octave: z.number().min(0).max(2), growl: z.number().min(0).max(1), lowpass: z.number().min(80).max(400) }).optional(),
      /** A crystal shine over the voice, after the comms band. */
      shine: z.strictObject({ from: z.number().min(500).max(6000), freq: z.number().min(200).max(6000), feedback: z.number().min(0).max(0.95), shift: z.number().min(0).max(2000), shimmer: z.number().min(0).max(20), mix: z.number().min(0).max(2) }).optional(),
      /** M5-VOICE-06: scales the translator's data chirps under this voice (Tessel: quieter); absent = as the preset has them. */
      chirps: z.number().min(0).max(2).optional(),
    }),
    /** Mandible clicks for `{ clicks: n }` segments (Klik-klik!); null for peoples without them. */
    clicks: z.strictObject({ freq: z.number().min(500).max(9000), level: z.number().min(0).max(1) }).nullable(),
    stims: z
      .strictObject({
        kinds: z.partialRecord(z.enum(STIM_KINDS), z.number().min(0).max(1)),
        level: z.number().min(0).max(1),
        atPauses: z.number().min(0).max(1),
        betweenPhrases: z.number().min(0).max(1),
        hz: z.number().min(40).max(1000),
        clickHz: z.number().min(500).max(9000),
      })
      .nullable(),
    /** The owner's verdict on this people's voice (M5-VOICE-03); every profile starts as a candidate. */
    review: reviewSchema,
    /** Short sample lines for the owner's listening (not wired to dialogue). */
    samples: z.array(z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), kind: z.string().min(1), segments: z.array(segmentSchema).min(1).max(8) })).max(3),
  })
  .superRefine((p, ctx) => {
    if (p.translated && p.voice === null) ctx.addIssue({ code: 'custom', message: 'a translated profile needs a voice' });
    if (!p.translated && (p.voice !== null || p.samples.length > 0)) ctx.addIssue({ code: 'custom', message: 'an untranslated profile has no voice and no samples' });
    if (p.stims && Object.values(p.stims.kinds).every((w) => !w)) ctx.addIssue({ code: 'custom', message: 'stims need at least one kind with a weight' });
  });

export const profilesSchema = z.strictObject({ note: z.string(), profiles: z.record(z.string().regex(/^[a-z]+$/), profileSchema) });
export type Profile = z.infer<typeof profileSchema>;
export type Profiles = z.infer<typeof profilesSchema>;

/**
 * Read audio/voice/profiles.json and check it against content/species.json: every people (form "people",
 * except the ship's assistant, which is never translated) has exactly one profile under its own name, every
 * profile names a real people, and the translator's own profile exists.
 */
export function readProfiles(path = resolve(VOICE_ROOT, 'profiles.json'), speciesPath = resolve(VOICE_ROOT, '../../content/species.json')): Profiles {
  const p = profilesSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
  const species = (JSON.parse(readFileSync(speciesPath, 'utf8')) as { species: { id: string; form: string }[] }).species;
  const peoples = species.filter((s) => s.form === 'people' && s.id !== 'species.ship-ai').map((s) => s.id);
  const named = new Map<string, string>();
  for (const [key, prof] of Object.entries(p.profiles)) {
    if (prof.species === null) continue;
    if (!peoples.includes(prof.species)) throw new Error(`profile ${key}: ${prof.species} is not a people in content/species.json`);
    if (`species.${key}` !== prof.species) throw new Error(`profile ${key}: the key must be the species' own name (${prof.species})`);
    named.set(prof.species, key);
  }
  for (const id of peoples) if (!named.has(id)) throw new Error(`${id} has no vocal profile in audio/voice/profiles.json`);
  const own = p.profiles['translator'];
  if (!own || own.species !== null || !own.translated) throw new Error('profiles: the translator\'s own profile ("translator", species null, translated) is missing');
  return p;
}

export type Recipes = z.infer<typeof recipesSchema>;
export type VoiceLine = Recipes['lines'][number];
export type Segment = z.infer<typeof segmentSchema>;
export type SaySegment = z.infer<typeof say>;

/** The generated per-conversation line files (M5-VOICE-03), each validated like the hand-written lines. */
export const LINES_DIR = resolve(VOICE_ROOT, 'lines');

export function readLineFiles(dir = LINES_DIR): z.infer<typeof lineFileSchema>[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => {
      const file = lineFileSchema.parse(JSON.parse(readFileSync(join(dir, f), 'utf8')));
      for (const l of file.lines) if (l.dialogue !== file.dialogue) throw new Error(`${f}: line ${l.id} belongs to ${l.dialogue}, not ${file.dialogue}`);
      return file;
    });
}

/**
 * Read the recipes: audio/voice/recipes.json (engines, presets, the hand-written lines) plus every generated line file
 * (`lineDir`, null for none), all checked the same way. `speakers`: the cast ids lines may name (null: not checked here).
 */
export function readRecipes(path = resolve(VOICE_ROOT, 'recipes.json'), profiles: Profiles = readProfiles(), lineDir: string | null = LINES_DIR, speakers: ReadonlySet<string> | null = null): Recipes {
  const own = recipesSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
  const r: Recipes = { ...own, lines: [...own.lines, ...(lineDir === null ? [] : readLineFiles(lineDir).flatMap((f) => f.lines))] };
  const known = (name: string, table: Record<string, unknown>, what: string, where: string): void => {
    if (!(name in table)) throw new Error(`${where}: unknown ${what} "${name}"`);
  };
  const voiceKnown = (p: Profile, where: string): void => {
    for (const [v] of p.voice?.blend ?? []) if (!(v in r.engines.kokoro.voices)) throw new Error(`${where}: Kokoro voice "${v}" has no tracked SHA-256`);
  };
  for (const [key, p] of Object.entries(profiles.profiles)) {
    voiceKnown(p, `profile ${key}`);
    for (const sample of p.samples) {
      for (const s of sample.segments) {
        if ('say' in s && s.preset) known(s.preset, r.presets, 'preset', `profile ${key}/${sample.id}`);
        if ('say' in s && s.profile) known(s.profile, profiles.profiles, 'profile', `profile ${key}/${sample.id}`);
        if ('clicks' in s && !p.clicks) throw new Error(`profile ${key}/${sample.id}: click segment for a profile without clicks`);
      }
    }
  }
  const ids = new Set<string>();
  for (const l of r.lines) {
    if (ids.has(l.id)) throw new Error(`voice recipes: duplicate line ${l.id}`);
    ids.add(l.id);
    known(l.preset, r.presets, 'preset', l.id);
    const lineProfile = l.species ?? 'translator';
    known(lineProfile, profiles.profiles, 'vocal profile', l.id);
    if (speakers && l.speaker !== undefined && !speakers.has(l.speaker)) throw new Error(`${l.id}: speaker ${l.speaker} has no cast entry`);
    // A line spoken in a species profile's own voice needs one; a cast speaker brings its voice (humans, M5-VOICE-03).
    if (l.speaker === undefined && !profiles.profiles[lineProfile]!.voice) throw new Error(`${l.id}: profile ${lineProfile} has no voice of its own and the line names no cast speaker`);
    for (const s of l.segments) {
      if ('say' in s && s.preset) known(s.preset, r.presets, 'preset', l.id);
      if ('say' in s && s.profile) known(s.profile, profiles.profiles, 'vocal profile', l.id);
      if ('clicks' in s && !profiles.profiles[lineProfile]!.clicks) throw new Error(`${l.id}: click segment, but profile ${lineProfile} has no clicks`);
      if ('say' in s && s.engine === 'kokoro' && s.voice) known(s.voice, r.engines.kokoro.voices, 'Kokoro voice (no tracked SHA-256)', l.id);
    }
  }
  for (const v of r.variations.voices) known(v.voice, r.engines.kokoro.voices, 'Kokoro voice (no tracked SHA-256)', 'variations');
  for (const s of r.variations.strengths) known(s, r.presets, 'preset', 'variations');
  return r;
}

/** The words a text says, for comparing speech with subtitles: inline phonemes and punctuation removed. */
export function words(text: string): string[] {
  return text
    .replace(/\[([^\]]+)\]\(\/[^/]+\/\)/g, '$1')
    .toLowerCase()
    .replace(/[^a-z0-9']+/g, ' ')
    .split(' ')
    .filter(Boolean);
}

/** True when every spoken word appears in the subtitle in the same order (the subtitle may say more). */
export function spokenWithin(spoken: readonly string[], subtitle: readonly string[]): boolean {
  let at = 0;
  for (const w of spoken) {
    while (at < subtitle.length && subtitle[at] !== w) at++;
    if (at === subtitle.length) return false;
    at++;
  }
  return true;
}

/** What a line says aloud, as text (for the listening notes). */
export function spokenText(segments: readonly Segment[]): string {
  return segments.map((s) => ('say' in s ? s.say : 'clicks' in s ? `(${s.clicks} click${s.clicks > 1 ? 's' : ''})` : 'stim' in s ? `(${s.stim})` : '(pause)')).join(' ');
}

/**
 * A say-segment split into phrases (M5-VOICE-06 options; M5-VOICE-07 the translator's own voice): each comma, colon,
 * semicolon and sentence end closes a phrase, followed by a pause (`sentence` after a sentence end, else `comma`).
 * Every phrase keeps the segment's other settings (engine, preset, profile).
 */
export function phrased(seg: SaySegment, p: Phrasing): Segment[] {
  const out: Segment[] = [];
  const phrases = seg.say.split(/(?<=[.!?…,;:])\s+/).filter((t) => t.trim().length > 0);
  phrases.forEach((t, i) => {
    out.push({ ...seg, say: t } as Segment);
    if (i < phrases.length - 1) out.push({ pause: /[.!?…]$/.test(t) ? p.sentence : p.comma } as Segment);
  });
  return out;
}
