/**
 * Voice options for the owner to choose between (M5-VOICE-06): audio/voice/options.json, rendered by
 * `node tools/voice/render.ts --options` into audio/voice/auditions/options/ with an index.json. Options are never
 * cast: nothing in the game or the casting sheet reads them, and the build copies only audio/voice/clean/.
 *
 * A group is one choice the owner makes (PIP's voice, the translator's, an accent for one people). Each option
 * names a voice, either written out like a cast voice or taken from a people's generic template with other Kokoro
 * voices mixed into its blend; optional overlays on its profile (motion, glitch, colour, stims) and preset (the
 * chain); optional phrasing (each comma and sentence end becomes its own phrase, with a pause after it). Every
 * option speaks the group's clips: real dialogue pages (their words exactly) or a people's generic line.
 *
 * The accent of an option may also be `espeak:<variant>`, an eSpeak NG regional English voice that phonemises the
 * words (tools/voice/kokoro.py); the casting sheet itself still allows only `us` and `gb`.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { castPreset, castProfile, castVoiceSchema, merge, type Cast, type CastVoice } from './cast.ts';
import { withPronunciations } from './speech.ts';
import { profileSchema, presetSchema, VOICE_ROOT, type Profile, type Profiles, type Recipes, type Segment } from './recipes.ts';

/** Regional English voices eSpeak NG phonemises for an accent option (kept equal to ACCENTS in tools/voice/kokoro.py). */
export const REGIONAL = ['en-gb-scotland', 'en-gb-x-gbclan', 'en-gb-x-gbcwmd', 'en-gb-x-rp', 'en-029', 'en-us-nyc', 'en-us', 'en-gb'] as const;
const accentSchema = z.union([z.enum(['us', 'gb']), z.enum(REGIONAL.map((v) => `espeak:${v}`) as [string, ...string[]])]);
const kokoroVoice = z.string().regex(/^[abefhijpz][fm]_[a-z]+$/);
const overlay = z.record(z.string(), z.unknown());
const clipId = z.string().regex(/^[a-z0-9-]+\.[a-z0-9-]+(\.p\d+)?$/);

const voiceSchema = z.union([
  castVoiceSchema.extend({ accent: accentSchema }),
  z.strictObject({
    /** A people's generic template (cast.json `generic`). */
    generic: z.string().regex(/^[a-z]+$/),
    template: z.enum(['a', 'b']),
    /** Voices mixed into the template's blend at these weights; the template keeps the rest. */
    mix: z.array(z.tuple([kokoroVoice, z.number().positive().max(0.8)])).max(2).optional(),
    accent: accentSchema.optional(),
  }),
]);

const optionSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  label: z.string().min(1).max(60),
  /** One plain-English sentence of what the option does. */
  describe: z.string().min(1).max(400),
  voice: voiceSchema,
  profile: z.strictObject({ motion: overlay.optional(), glitch: overlay.optional(), colour: overlay.optional(), stims: overlay.nullable().optional() }).optional(),
  preset: overlay.optional(),
  /** Each comma (and colon, semicolon) and each sentence end its own phrase, followed by this much silence (s). */
  phrasing: z.strictObject({ comma: z.number().min(0).max(1.5), sentence: z.number().min(0).max(2) }).optional(),
});
export type VoiceOption = z.infer<typeof optionSchema>;

const groupSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  /** What the choice is for: a cast entry (`char-<id>`) or a people (`race-<people>`). */
  subject: z.string().regex(/^(char|race)-[a-z0-9-]+$/),
  /** What the owner asked. */
  note: z.string().min(1),
  clips: z.array(z.union([z.strictObject({ line: clipId }), z.strictObject({ generic: z.string().regex(/^[a-z]+$/), index: z.union([z.literal(0), z.literal(1)]) })])).min(1).max(3),
  options: z.array(optionSchema).min(1).max(6),
});
export type OptionGroup = z.infer<typeof groupSchema>;

export const optionsSchema = z.strictObject({ note: z.string(), groups: z.array(groupSchema).min(1) });
export type Options = z.infer<typeof optionsSchema>;

export const OPTIONS_PATH = resolve(VOICE_ROOT, 'options.json');

const strip = (t: string): string => t.replace(/\[([^\]]+)\]\(\/[^/]+\/\)/g, '$1');

/** The cast voice an option speaks in (its accent may be a regional eSpeak voice). */
export function optionVoice(o: VoiceOption, cast: Cast): CastVoice {
  const v = o.voice;
  if (!('generic' in v)) return v as CastVoice;
  const g = cast.generic[v.generic];
  if (!g) throw new Error(`option ${o.id}: no generic templates for ${v.generic}`);
  const t = g[v.template];
  const mixed = (v.mix ?? []).reduce((a, [, w]) => a + w, 0);
  if (mixed >= 1) throw new Error(`option ${o.id}: the mix leaves nothing of the template`);
  const blend = new Map<string, number>(t.blend.map(([n, w]) => [n, w * (1 - mixed)]));
  for (const [n, w] of v.mix ?? []) blend.set(n, (blend.get(n) ?? 0) + w);
  return { ...t, blend: [...blend].map(([n, w]) => [n, Math.round(w * 1000) / 1000] as [string, number]), accent: (v.accent ?? t.accent) as CastVoice['accent'] };
}

/** The profile and preset an option is heard through: the cast voice's, with the option's overlays. */
export function optionSound(o: VoiceOption, cast: Cast, profiles: Profiles, recipes: Recipes): { profile: Profile; preset: Recipes['presets'][string] } {
  const v = optionVoice(o, cast);
  const base = profiles.profiles[v.profile];
  if (!base) throw new Error(`option ${o.id}: unknown profile ${v.profile}`);
  if (!(v.preset in recipes.presets)) throw new Error(`option ${o.id}: unknown preset ${v.preset}`);
  let profile = castProfile(base, v, cast);
  if (o.profile) {
    profile = { ...profile, motion: merge(profile.motion, o.profile.motion), glitch: merge(profile.glitch, o.profile.glitch), colour: merge(profile.colour, o.profile.colour) };
    if (o.profile.stims !== undefined) profile = { ...profile, stims: o.profile.stims === null ? null : merge(profile.stims ?? ({} as NonNullable<Profile['stims']>), o.profile.stims) };
  }
  const preset = merge(castPreset(recipes.presets, v, cast), o.preset);
  return { profile, preset };
}

/** A group's clips: the words to say (with inline phonemes) and the words as shown. */
export function groupClips(g: OptionGroup, cast: Cast, recipes: Recipes): { say: string[]; text: string }[] {
  return g.clips.map((c) => {
    if ('line' in c) {
      const line = recipes.lines.find((l) => l.id === c.line);
      if (!line) throw new Error(`option group ${g.id}: no clip ${c.line}`);
      const say = line.segments.flatMap((s) => ('say' in s ? [s.say] : []));
      return { say, text: strip(say.join(' ')) };
    }
    const gen = cast.generic[c.generic];
    if (!gen) throw new Error(`option group ${g.id}: no generic templates for ${c.generic}`);
    const text = gen.lines[c.index];
    return { say: [withPronunciations(text, cast.pronounce)], text };
  });
}

/** The segments an option speaks a clip in: each say-part (in phrases, with pauses, when the option asks). */
export function optionSegments(o: VoiceOption, say: readonly string[]): Segment[] {
  const out: Segment[] = [];
  for (const part of say) {
    if (!o.phrasing) {
      out.push({ engine: 'kokoro', say: part } as Segment);
      continue;
    }
    const phrases = part.split(/(?<=[.!?…,;:])\s+/).filter((p) => p.trim().length > 0);
    phrases.forEach((p, i) => {
      out.push({ engine: 'kokoro', say: p } as Segment);
      if (i < phrases.length - 1) out.push({ pause: /[.!?…]$/.test(p) ? o.phrasing!.sentence : o.phrasing!.comma } as Segment);
    });
  }
  return out;
}

/** Read and check the options against the cast, profiles and recipes: every voice resolves and every value is in range. */
export function readOptions(cast: Cast, profiles: Profiles, recipes: Recipes, path = OPTIONS_PATH): Options {
  const opts = optionsSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
  const ids = new Set<string>();
  for (const g of opts.groups) {
    if (ids.has(g.id)) throw new Error(`options: duplicate group ${g.id}`);
    ids.add(g.id);
    groupClips(g, cast, recipes);
    for (const o of g.options) {
      if (ids.has(o.id)) throw new Error(`options: duplicate option ${o.id}`);
      ids.add(o.id);
      const v = optionVoice(o, cast);
      for (const [name] of v.blend) if (!(name in recipes.engines.kokoro.voices)) throw new Error(`option ${o.id}: Kokoro voice ${name} has no tracked SHA-256`);
      if (v.blend.length > 4) throw new Error(`option ${o.id}: more than four voices in the blend`);
      const { profile, preset } = optionSound(o, cast, profiles, recipes);
      profileSchema.parse({ ...profile, voice: { ...profile.voice!, accent: 'us' }, translated: true, samples: [] });
      presetSchema.parse(preset);
    }
  }
  return opts;
}
