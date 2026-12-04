/**
 * The casting sheet (audio/voice/cast.json, M5-VOICE-03): who speaks in which voice. Every dialogue speaker, PIP
 * and the translator, each built on a vocal profile from audio/voice/profiles.json (aliens through the translator
 * chain; humans voiced straight by Kokoro with a light radio colour; PIP on the ship's intercom), plus two generic
 * templates (A and B) per people and a seeded per-NPC variation. Pure data and pure functions: read by
 * tools/voice/render.ts (authoring) and by tests/unit/voice-cast.test.ts (the uniqueness checks).
 *
 * A cast voice names its Kokoro blend, speed and accent outright; `semitones` is added to the profile's base pitch
 * and `formant` multiplies its formant ratio. `effects` are named entries of the effect library, each a partial
 * overlay on the preset (the chain) or on the profile (motion, glitch, colour), applied in order.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { rng, seedOf } from './dsp.ts';
import { presetSchema, profileSchema, reviewSchema, VOICE_ROOT, type Profile, type Profiles, type Recipes } from './recipes.ts';

const kokoroVoice = z.string().regex(/^[abefhijpz][fm]_[a-z]+$/);
const overlay = z.record(z.string(), z.unknown());

export const castVoiceSchema = z.strictObject({
  /** The vocal profile this voice builds on (a key of profiles.json). */
  profile: z.string().regex(/^[a-z]+$/),
  /** The chain preset it is heard through (recipes.json `presets`): `working` for aliens, `comms` for humans, `intercom` for PIP. */
  preset: z.string().regex(/^[a-z]+$/),
  blend: z.array(z.tuple([kokoroVoice, z.number().positive().max(1)])).min(1).max(4),
  speed: z.number().min(0.7).max(1.4),
  accent: z.enum(['us', 'gb']),
  /** Added to the profile's base pitch. */
  semitones: z.number().min(-6).max(6),
  /** Multiplies the profile's formant ratio. */
  formant: z.number().min(0.85).max(1.15),
  effects: z.array(z.string().regex(/^[a-z-]+$/)).max(4),
});
export type CastVoice = z.infer<typeof castVoiceSchema>;

const speakerSchema = castVoiceSchema.extend({
  /** Stable id (recipes name it as a line's `speaker`). */
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** Why this voice: the card it was cast to (age, temperament, humour). */
  card: z.string().min(1),
  /** True for a dialogue speaker with a name (the uniqueness rule applies); false for the translator. */
  named: z.boolean(),
  /** The owner's audition: one or two of this speaker's real clips (ids of rendered pages), short and characteristic. */
  audition: z.array(z.string().regex(/^[a-z0-9-]+\.[a-z0-9-]+(\.p\d+)?$/)).min(1).max(2),
  review: reviewSchema,
});
export type CastSpeaker = z.infer<typeof speakerSchema>;

/** The seeded per-NPC variation (owner's casting plan): ranges either side of the template. */
const variationSchema = z.strictObject({
  semitones: z.number().min(0).max(4),
  formant: z.number().min(0).max(0.1),
  speed: z.number().min(0).max(0.15),
  blend: z.tuple([z.number().min(0).max(0.5), z.number().min(0).max(0.5)]),
  effects: z.tuple([z.number().int().min(0), z.number().int().min(0)]),
  /**
   * M5-VOICE-05 (owner: more Klykk variants): extra Kokoro voices an NPC's blend may take in, one woman's and one man's
   * voice at `voiceWeight` between them, so an androgynous people stays androgynous while its NPCs sound like different
   * people. Absent: the blend only moves between the two templates' voices.
   */
  voices: z.array(kokoroVoice).min(2).max(12).optional(),
  voiceWeight: z.tuple([z.number().min(0).max(0.5), z.number().min(0).max(0.5)]).optional(),
  /**
   * M5-VOICE-06 (owner: Quor "add some female variants", Pelagi "add some male variants"): a `share` of the NPCs lean
   * to one voice from `voices`, which takes `weight` of the blend, so that share sounds like a woman (or a man) whatever
   * template it started from, with its pitch moved by `semitones` and its formants by `formant` (a profile pitched for
   * one sex needs that to sound like the other). Absent: no lean, and no extra random draws.
   */
  lean: z.strictObject({
    voices: z.array(kokoroVoice).min(1).max(12),
    share: z.number().min(0).max(1),
    weight: z.tuple([z.number().min(0.3).max(0.9), z.number().min(0.3).max(0.9)]).refine(([a, b]) => b >= a, 'a range runs low to high'),
    semitones: z.number().min(-4).max(4),
    formant: z.number().min(0.9).max(1.1),
  }).optional(),
});
export type Variation = z.infer<typeof variationSchema>;

export const castSchema = z.strictObject({
  note: z.string(),
  variation: variationSchema,
  effects: z.record(z.string().regex(/^[a-z-]+$/), z.strictObject({ words: z.string().min(1), preset: overlay.optional(), motion: overlay.optional(), glitch: overlay.optional(), colour: overlay.optional() })),
  /** Per people (profile key): the generic templates A and B and the effect pool generic NPCs draw from. */
  generic: z.record(
    z.string().regex(/^[a-z]+$/),
    z.strictObject({
      a: castVoiceSchema,
      b: castVoiceSchema,
      pool: z.array(z.string().regex(/^[a-z-]+$/)).min(3).max(10),
      /** This people's own variation ranges (M5-VOICE-05), in place of the sheet-wide `variation`. */
      variation: variationSchema.optional(),
      lines: z.tuple([z.string().min(1).max(200), z.string().min(1).max(200)]),
      review: reviewSchema,
    }),
  ),
  /** Inline phonemes (Kokoro's symbols) for names the dictionaries do not know or the fallback reads badly. */
  pronounce: z.record(z.string().regex(/^[A-Za-z-]+$/), z.string().min(1).max(60)),
  /** Clips whose glitches are re-rolled (the recipe's `seed`) because a roll made them hard to follow: clip id to seed. */
  reseed: z.record(z.string().regex(/^[a-z0-9-]+\.[a-z0-9-]+(\.p\d+)?$/), z.number().int().min(1).max(999)),
  /** Every speaker: the dialogue speaker name as content writes it, plus "PIP" and "Translator". */
  speakers: z.record(z.string().min(1).max(40), speakerSchema),
});
export type Cast = z.infer<typeof castSchema>;

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Deep merge: objects merge key by key, anything else (numbers, arrays) replaces. */
export function merge<T>(base: T, over: Json | undefined): T {
  if (!over) return base;
  const out: Json = { ...(base as Json) };
  for (const [k, v] of Object.entries(over)) out[k] = isObj(v) && isObj(out[k]) ? merge(out[k], v) : v;
  return out as T;
}

/** The voice a blend leads with: the heaviest weight, the first listed on a tie. */
export function primaryVoice(v: Pick<CastVoice, 'blend'>): string {
  return v.blend.reduce((best, cur) => (cur[1] > best[1] ? cur : best))[0];
}

/** The profile a cast voice speaks in: the base profile with this voice, its pitch and formant offsets, and its effects. */
export function castProfile(base: Profile, v: CastVoice, cast: Cast): Profile {
  let p: Profile = { ...base, voice: { blend: v.blend, speed: v.speed, accent: v.accent }, motion: { ...base.motion, semitones: base.motion.semitones + v.semitones, formant: base.motion.formant * v.formant } };
  for (const name of v.effects) {
    const e = cast.effects[name]!;
    p = { ...p, motion: merge(p.motion, e.motion), glitch: merge(p.glitch, e.glitch), colour: merge(p.colour, e.colour) };
  }
  return p;
}

/** The chain preset a cast voice is heard through, with its effects' preset overlays. */
export function castPreset(presets: Recipes['presets'], v: CastVoice, cast: Cast, presetName = v.preset): Recipes['presets'][string] {
  let p = presets[presetName]!;
  for (const name of v.effects) p = merge(p, cast.effects[name]!.preset);
  return p;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const round = (v: number, places: number): number => Math.round(v * 10 ** places) / 10 ** places;

/**
 * A generic NPC's voice from its id (the casting plan's seeded variation): template A or B, then pitch, formant and
 * speed moved within the variation ranges, the other template's lead voice mixed in, and 2-3 effects drawn from the
 * people's pool (never the same set on everyone). Pure: the same people and seed always give the same voice.
 */
export function npcVoice(cast: Cast, people: string, seed: string): CastVoice & { readonly template: 'a' | 'b' } {
  const g = cast.generic[people];
  if (!g) throw new Error(`no generic templates for ${people}`);
  const r = rng(seedOf(`npc:${people}:${seed}`));
  const useA = r.next() < 0.5;
  const t = useA ? g.a : g.b;
  const other = primaryVoice(useA ? g.b : g.a);
  const vr = variationOf(cast, people);
  const spread = (): number => r.next() * 2 - 1;
  let semitones = round(clamp(t.semitones + spread() * vr.semitones, -6, 6), 2);
  let formant = round(clamp(t.formant * (1 + spread() * vr.formant), 0.85, 1.15), 3);
  const speed = round(clamp(t.speed * (1 + spread() * vr.speed), 0.7, 1.4), 3);
  // A different blend: the other template's lead voice mixed in when it is the same sex (a woman's template never
  // turns androgynous by accident), else the template's own voices reweighted.
  const shift = vr.blend[0] + r.next() * (vr.blend[1] - vr.blend[0]);
  const lead = primaryVoice(t);
  const sameSex = other[1] === lead[1];
  const blend = new Map<string, number>(t.blend.map(([v, w]) => [v, w]));
  if (sameSex) {
    for (const [v, w] of blend) blend.set(v, w * (1 - shift));
    blend.set(other, (blend.get(other) ?? 0) + shift);
  } else if (t.blend.length > 1) {
    const second = t.blend.find(([v]) => v !== lead)![0];
    const moved = blend.get(lead)! * shift;
    blend.set(lead, blend.get(lead)! - moved);
    blend.set(second, blend.get(second)! + moved);
  }
  // A people with its own voice pool (M5-VOICE-05): one woman's and one man's voice from it join the blend.
  if (vr.voices && vr.voiceWeight) {
    const w = vr.voiceWeight[0] + r.next() * (vr.voiceWeight[1] - vr.voiceWeight[0]);
    const women = vr.voices.filter((v) => v[1] === 'f');
    const men = vr.voices.filter((v) => v[1] === 'm');
    const picks = [women[Math.floor(r.next() * women.length)], men[Math.floor(r.next() * men.length)]].filter((v): v is string => v !== undefined);
    if (picks.length > 0) {
      for (const [v, wt] of blend) blend.set(v, wt * (1 - w));
      for (const v of picks) blend.set(v, (blend.get(v) ?? 0) + w / picks.length);
    }
  }
  // A people whose NPCs partly lean to a woman's or a man's voice (M5-VOICE-06).
  if (vr.lean) {
    const leans = r.next() < vr.lean.share;
    const w = vr.lean.weight[0] + r.next() * (vr.lean.weight[1] - vr.lean.weight[0]);
    const v = vr.lean.voices[Math.floor(r.next() * vr.lean.voices.length)]!;
    if (leans) {
      for (const [k, wt] of blend) blend.set(k, wt * (1 - w));
      blend.set(v, (blend.get(v) ?? 0) + w);
      semitones = round(clamp(semitones + vr.lean.semitones, -6, 6), 2);
      formant = round(clamp(formant * vr.lean.formant, 0.85, 1.15), 3);
    }
  }
  const pool = [...g.pool];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(r.next() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  const count = vr.effects[0] + Math.floor(r.next() * (vr.effects[1] - vr.effects[0] + 1));
  // Never two effects that set the same thing (a narrow and a wide radio at once).
  const effects: string[] = [];
  for (const e of pool) if (effects.length < count && effects.every((x) => !clash(cast, x, e))) effects.push(e);
  return { ...t, semitones, formant, speed, blend: [...blend].map(([v, w]) => [v, round(w, 3)] as [string, number]), effects, template: useA ? 'a' : 'b' };
}

/** The variation ranges a people's generic NPCs use: its own (M5-VOICE-05), else the sheet-wide ones. */
export function variationOf(cast: Cast, people: string): Variation {
  return cast.generic[people]?.variation ?? cast.variation;
}

/** The settings an effect overlays, as paths (`preset.band`, `motion.jumps`, ...). */
function touches(cast: Cast, name: string): string[] {
  const e = cast.effects[name]!;
  return (['preset', 'motion', 'glitch', 'colour'] as const).flatMap((part) => Object.keys(e[part] ?? {}).map((k) => `${part}.${k}`));
}

/** Two effects that set the same thing, so the second would silently undo the first. */
export function clash(cast: Cast, a: string, b: string): boolean {
  const ta = touches(cast, a);
  return touches(cast, b).some((p) => ta.includes(p));
}

/** The cast voice in plain words, for the owner's listening page. */
export function describeVoice(v: CastVoice, cast: Cast, profiles: Profiles): string {
  const total = v.blend.reduce((a, [, w]) => a + w, 0);
  const blend = v.blend.map(([name, w]) => `${name} ${Math.round((w / total) * 100)}%`).join(' + ');
  const pitch = profiles.profiles[v.profile]!.motion.semitones + v.semitones;
  const fx = v.effects.map((e) => cast.effects[e]!.words);
  const chain = v.preset === 'comms' ? 'over a distant radio link' : v.preset === 'intercom' ? 'ship intercom' : v.preset === 'system' ? 'the translator itself' : `through the translator (${v.preset}), ${v.profile} profile`;
  return `${blend}; pitch ${pitch >= 0 ? '+' : ''}${round(pitch, 2)} st, formants x${round(profiles.profiles[v.profile]!.motion.formant * v.formant, 3)}, speed ${v.speed}; ${chain}${fx.length ? `; ${fx.join(', ')}` : ''}`;
}

/**
 * Read and check the cast against the profiles and recipes: every profile, preset, voice and effect it names exists,
 * ids are unique, every people has generic templates, and every effective preset and profile is still valid.
 */
export function readCast(profiles: Profiles, recipes: Recipes, path = resolve(VOICE_ROOT, 'cast.json')): Cast {
  const cast = castSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
  const check = (v: CastVoice, where: string): void => {
    const base = profiles.profiles[v.profile];
    if (!base) throw new Error(`${where}: unknown profile ${v.profile}`);
    if (!(v.preset in recipes.presets)) throw new Error(`${where}: unknown preset ${v.preset}`);
    for (const [name] of v.blend) if (!(name in recipes.engines.kokoro.voices)) throw new Error(`${where}: Kokoro voice ${name} has no tracked SHA-256`);
    for (const e of v.effects) if (!(e in cast.effects)) throw new Error(`${where}: unknown effect ${e}`);
    if (new Set(v.effects).size !== v.effects.length) throw new Error(`${where}: an effect is listed twice`);
    v.effects.forEach((e, i) => v.effects.slice(i + 1).forEach((f) => {
      if (clash(cast, e, f)) throw new Error(`${where}: effects ${e} and ${f} set the same thing`);
    }));
    const profile = castProfile(base, v, cast);
    // Every motion, glitch and colour value still in range (a cast voice always has a voice, so it is checked as voiced).
    profileSchema.parse({ ...profile, translated: true, samples: [] });
    presetSchema.parse(castPreset(recipes.presets, v, cast));
    // A translated people is heard through the translator; a human never is (only the radio colour).
    if (base.species === 'species.human' && v.preset !== 'comms') throw new Error(`${where}: humans are heard over comms, not ${v.preset}`);
    if (base.translated && base.species !== null && ['comms', 'intercom'].includes(v.preset)) throw new Error(`${where}: an alien speaks through the translator, not ${v.preset}`);
  };
  const ids = new Set<string>();
  for (const [name, s] of Object.entries(cast.speakers)) {
    check(s, `cast ${name}`);
    if (ids.has(s.id)) throw new Error(`cast: duplicate id ${s.id}`);
    ids.add(s.id);
  }
  for (const [people, g] of Object.entries(cast.generic)) {
    if (!profiles.profiles[people] || profiles.profiles[people]!.species === null) throw new Error(`generic ${people}: not a people's profile`);
    check(g.a, `generic ${people} A`);
    check(g.b, `generic ${people} B`);
    if (g.a.profile !== people || g.b.profile !== people) throw new Error(`generic ${people}: templates must build on the ${people} profile`);
    for (const e of g.pool) if (!(e in cast.effects)) throw new Error(`generic ${people}: unknown effect ${e} in the pool`);
  }
  for (const [key, p] of Object.entries(profiles.profiles)) if (p.species !== null && !cast.generic[key]) throw new Error(`${p.species} has no generic templates in cast.json`);
  return cast;
}

/** The species a speaker belongs to, for the uniqueness rule: the profile key (`human`, `klykk`, ... or `pip`, `translator`). */
export function speciesOf(s: CastVoice): string {
  return s.profile;
}

/**
 * Two voices too close to tell apart (the uniqueness rule): the same lead Kokoro voice AND within 1.5 semitones AND
 * within 3% formant AND within 5% speed.
 */
export function tooClose(a: CastVoice, b: CastVoice): boolean {
  return primaryVoice(a) === primaryVoice(b) && Math.abs(a.semitones - b.semitones) < 1.5 && Math.abs(a.formant / b.formant - 1) < 0.03 && Math.abs(a.speed / b.speed - 1) < 0.05;
}
