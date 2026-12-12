import { z } from 'zod';
import type { AmbienceDef, AmbienceEntryDef, AmbienceKind, AmbienceSoundDef, DialogueDef, ExpeditionDef, MissionDef, SectorDef } from '../domain/content-types.ts';

/**
 * content/ambience.json (M7-WORLD-02): the ambient life of each place, as data every location shares. Format and
 * authoring rules: docs/design/living-world/AMBIENCE_FORMAT.md. Presentation only: nothing here changes the game.
 *
 * Validated like the rest of the content: ids unique and namespaced; each entry's place exists and fits its kind (a
 * station for overheard talk and notices, a sector for radio and sound); lengths bounded per kind; plain one-line text
 * with no em or en dashes and no reference marks; speakers are roles, never names; gates name real missions and flags
 * the game can set; chapters in range; and anything above the `public` tier names the gate that reveals it, which the
 * entry's own gate must hold (the spoiler rule, docs/design/living-world/CANON_LEDGER.md).
 */

const KINDS = ['overheard', 'notice', 'radio'] as const satisfies readonly AmbienceKind[];
const TIERS = ['public', 'specialist', 'contested', 'rumour', 'author-only'] as const;
/** The campaign's chapters (masterplan: eight; 7 and 8 not built yet, but a gate may already name them). */
export const LAST_CHAPTER = 8;

/** The bounds per kind: lines, characters per line, and whether a heading or a source label is required. */
export const AMBIENCE_LIMITS: Readonly<Record<AmbienceKind, { readonly lines: readonly [number, number]; readonly chars: number }>> = {
  overheard: { lines: [1, 4], chars: 120 },
  notice: { lines: [1, 1], chars: 200 },
  radio: { lines: [1, 3], chars: 90 },
};

const flagKey = z.string().regex(/^[a-z0-9.-]+$/);
const missionId = z.string().regex(/^mission\.[a-z0-9]+([.-][a-z0-9]+)*$/);
/** One plain line of player-facing text: no layout breaks, no reference marks, no em or en dashes. */
const plain = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((s) => s.trim() === s && !/[\n\r\u2028\u2029]/.test(s), 'one trimmed line')
    .refine((s) => !/[\u2014\u2013]/.test(s), 'no em or en dashes (house voice)')
    .refine((s) => !s.includes('[[') && !s.includes(']]'), 'no [[REFERENCE]] marks on ambient text');
/** A speaker is a role ("dock worker", "Klykk clerk"), never a name (checked against the cast below). */
const role = z.string().min(2).max(28).regex(/^[a-zA-Z][a-zA-Z' -]*$/, 'a role in words ("dock worker")');

const gateSchema = z
  .strictObject({
    flags: z.array(flagKey).max(8).default([]),
    missions: z.array(missionId).max(8).default([]),
    notFlags: z.array(flagKey).max(8).default([]),
    notMissions: z.array(missionId).max(8).default([]),
    minChapter: z.number().int().min(1).max(LAST_CHAPTER).default(1),
    maxChapter: z.number().int().min(1).max(LAST_CHAPTER).nullable().default(null),
  })
  .default({ flags: [], missions: [], notFlags: [], notMissions: [], minChapter: 1, maxChapter: null });

const revealSchema = z.union([z.strictObject({ chapter: z.number().int().min(1).max(LAST_CHAPTER) }), z.strictObject({ mission: missionId }), z.strictObject({ flag: flagKey })]);

const entrySchema = z.strictObject({
  id: z.string().regex(/^ambience\.[a-z0-9-]+(\.[a-z0-9-]+)+$/),
  kind: z.enum(KINDS),
  location: z.string().regex(/^(station|sector)\.[a-z0-9]+([.-][a-z0-9]+)*$/),
  title: plain(30).optional(),
  source: plain(30).optional(),
  lines: z.array(z.strictObject({ role, text: plain(200) })).min(1).max(4),
  gate: gateSchema,
  spoiler: z.enum(TIERS).default('public'),
  reveal: revealSchema.nullable().default(null),
  weight: z.number().int().min(1).max(10).default(1),
  cooldownSeconds: z.number().int().min(0).max(7200).default(600),
  /** Default: true for talk and notices (a dock visit), false for radio (a sector stay is long; cooldowns space it). */
  oncePerVisit: z.boolean().optional(),
  /** Authoring note (where a line comes from, what it checks); never shown. */
  note: z.string().max(240).optional(),
});

const soundSchema = z.strictObject({
  sector: z.string().regex(/^sector\.[a-z0-9]+([.-][a-z0-9]+)*$/),
  cues: z.array(z.string().regex(/^ambient\.[a-z-]+$/)).min(1).max(8),
  gapSeconds: z.tuple([z.number().int().min(4).max(600), z.number().int().min(4).max(600)]).refine(([a, b]) => a <= b, 'gapSeconds must be [min, max]'),
  level: z.number().min(0.05).max(1),
  note: z.string().max(240).optional(),
});

/** A sector's radio pace (M7-WORLD-04): how much silence competes at each radio opportunity (default 1, about half). */
const paceSchema = z.strictObject({
  sector: z.string().regex(/^sector\.[a-z0-9]+([.-][a-z0-9]+)*$/),
  quietShare: z.number().int().min(1).max(9),
  note: z.string().max(240).optional(),
});

const ambienceSchema = z.strictObject({
  note: z.string().optional(),
  entries: z.array(entrySchema).default([]),
  sounds: z.array(soundSchema).default([]),
  radioPace: z.array(paceSchema).default([]),
});

/** Flags the simulation sets itself (src/domain), outside any content effect. */
const DOMAIN_FLAGS = new Set(['did.fit', 'did.refine', 'did.scan', 'did.first-pirate', 'did.first-capture', 'did.first-surrender', 'did.first-recovery', 'falsemoon.bio']);
/** Flags the simulation sets per content id: `<prefix><id>` is real when the id is (landmarks, sectors, dialogues). */
const LANDMARK_FLAG = /^(seen|scanned|salvaged|recovered|signal)\.(landmark\..+)$/;

/**
 * Every flag key the content itself names: set by an effect (`{ type: 'flag', key }`), awaited by an objective
 * (`{ kind: 'flag', key }`), required by a mission or choice (`requires.flags`, `{ type: 'flag', key }`), or gating a
 * place (`flag`, `appearsWith`, `leavesWith`). Anything named there is a flag the game reads or writes.
 */
export function contentFlags(...roots: readonly unknown[]): Set<string> {
  const out = new Set<string>();
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) {
      for (const x of v) walk(x);
      return;
    }
    if (v === null || typeof v !== 'object') return;
    if (v instanceof Map) {
      for (const x of v.values()) walk(x);
      return;
    }
    const o = v as Record<string, unknown>;
    if ((o['type'] === 'flag' || o['kind'] === 'flag') && typeof o['key'] === 'string') out.add(o['key']);
    for (const k of ['flag', 'appearsWith', 'leavesWith']) if (typeof o[k] === 'string') out.add(o[k]);
    if (Array.isArray(o['flags'])) for (const f of o['flags']) if (typeof f === 'string') out.add(f);
    for (const x of Object.values(o)) walk(x);
  };
  for (const r of roots) walk(r);
  return out;
}

export interface AmbienceContext {
  readonly sectors: ReadonlyMap<string, SectorDef>;
  readonly missions: ReadonlyMap<string, MissionDef>;
  readonly dialogues: ReadonlyMap<string, DialogueDef>;
  readonly expeditions: ReadonlyMap<string, ExpeditionDef>;
  /** Other content that names flags (scenarios, sigils): walked for flag keys only. */
  readonly more?: readonly unknown[];
}

/** Why a flag key in a gate is not one the game can set, or null when it is. */
function flagProblem(key: string, known: ReadonlySet<string>, ctx: AmbienceContext): string | null {
  if (known.has(key) || DOMAIN_FLAGS.has(key)) return null;
  const landmark = LANDMARK_FLAG.exec(key);
  if (landmark) return [...ctx.sectors.values()].some((s) => s.landmarks.some((l) => l.id === landmark[2])) ? null : `names unknown landmark ${landmark[2]}`;
  if (key.startsWith('visited.')) return ctx.sectors.has(key.slice('visited.'.length)) ? null : `names unknown sector ${key.slice('visited.'.length)}`;
  if (key.startsWith('dialogue.done.')) return ctx.dialogues.has(key.slice('dialogue.done.'.length)) ? null : `names unknown dialogue ${key.slice('dialogue.done.'.length)}`;
  return 'is not a flag any content or game rule sets';
}

/** Throws nothing: every problem goes into `errors` (the loader throws once with all of them). */
export function loadAmbience(raw: unknown, ctx: AmbienceContext, errors: string[]): AmbienceDef {
  const empty: AmbienceDef = { entries: new Map(), byLocation: new Map(), sounds: new Map(), radioQuiet: new Map() };
  if (raw === undefined) return empty;
  const parsed = ambienceSchema.safeParse(raw);
  if (!parsed.success) {
    errors.push(`content/ambience.json: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
    return empty;
  }
  const stations = new Map([...ctx.sectors.values()].flatMap((s) => s.stations.map((st) => [st.id, s.id] as const)));
  const cast = new Set([...ctx.dialogues.values()].flatMap((d) => Object.values(d.nodes).map((n) => n.speaker.toLowerCase())));
  const known = contentFlags(ctx.missions, ctx.dialogues, ctx.expeditions, ctx.sectors, ...(ctx.more ?? []));
  const entries = new Map<string, AmbienceEntryDef>();
  const byLocation = new Map<string, AmbienceEntryDef[]>();
  for (const e of parsed.data.entries) {
    const at = `ambience ${e.id}`;
    if (entries.has(e.id)) errors.push(`${at}: duplicate id`);
    // The place exists and fits the channel: talk and notices are heard docked at a station, radio in a sector.
    if (e.kind === 'radio' ? !ctx.sectors.has(e.location) : !stations.has(e.location)) errors.push(`${at}: ${e.kind} needs ${e.kind === 'radio' ? 'a sector' : 'a station'}, not ${e.location}`);
    const limit = AMBIENCE_LIMITS[e.kind];
    if (e.lines.length < limit.lines[0] || e.lines.length > limit.lines[1]) errors.push(`${at}: a ${e.kind} has ${limit.lines[0]}-${limit.lines[1]} lines`);
    for (const l of e.lines) if (l.text.length > limit.chars) errors.push(`${at}: a ${e.kind} line is at most ${limit.chars} characters ("${l.text.slice(0, 30)}…")`);
    // Roles, never the named cast: an unnamed worker never becomes Brrk or Mara by accident (CANON_LEDGER §4).
    for (const l of e.lines) if (cast.has(l.role.toLowerCase())) errors.push(`${at}: "${l.role}" is a named speaker; ambient lines use roles`);
    if (e.kind === 'notice' && e.title === undefined) errors.push(`${at}: a notice needs its title`);
    if (e.kind === 'radio' && e.source === undefined) errors.push(`${at}: a radio line needs its source label`);
    if (e.kind !== 'notice' && e.title !== undefined) errors.push(`${at}: only a notice has a title`);
    if (e.kind !== 'radio' && e.source !== undefined) errors.push(`${at}: only radio has a source label`);
    // Gates: real missions, real flags, chapters in order, nothing both required and forbidden.
    const g = e.gate;
    for (const m of [...g.missions, ...g.notMissions]) if (!ctx.missions.has(m)) errors.push(`${at}: unknown ${m}`);
    for (const f of [...g.flags, ...g.notFlags]) {
      const problem = flagProblem(f, known, ctx);
      if (problem !== null) errors.push(`${at}: flag ${f} ${problem}`);
    }
    if (g.maxChapter !== null && g.maxChapter < g.minChapter) errors.push(`${at}: maxChapter is before minChapter`);
    if (g.flags.some((f) => g.notFlags.includes(f)) || g.missions.some((m) => g.notMissions.includes(m))) errors.push(`${at}: a gate both requires and forbids the same thing`);
    // Spoilers: public names no reveal; anything else names one, and the entry's own gate holds it.
    if (e.spoiler === 'public' && e.reveal !== null) errors.push(`${at}: a public entry names no reveal gate`);
    if (e.spoiler !== 'public') {
      const r = e.reveal;
      if (r === null) errors.push(`${at}: a ${e.spoiler} entry must name the gate that reveals it`);
      else if ('chapter' in r ? g.minChapter < r.chapter : 'mission' in r ? !g.missions.includes(r.mission) : !g.flags.includes(r.flag)) errors.push(`${at}: its gate does not hold its reveal (${JSON.stringify(r)})`);
      else if ('mission' in r && !ctx.missions.has(r.mission)) errors.push(`${at}: unknown ${r.mission}`);
    }
    const def: AmbienceEntryDef = { id: e.id, kind: e.kind, location: e.location, title: e.title ?? '', source: e.source ?? '', lines: e.lines, gate: g, spoiler: e.spoiler, reveal: e.reveal, weight: e.weight, cooldownSeconds: e.cooldownSeconds, oncePerVisit: e.oncePerVisit ?? e.kind !== 'radio' };
    entries.set(e.id, def);
    byLocation.set(e.location, [...(byLocation.get(e.location) ?? []), def]);
  }
  const sounds = new Map<string, AmbienceSoundDef>();
  for (const s of parsed.data.sounds) {
    if (!ctx.sectors.has(s.sector)) errors.push(`ambience sounds: unknown ${s.sector}`);
    if (sounds.has(s.sector)) errors.push(`ambience sounds: ${s.sector} has two pools`);
    if (new Set(s.cues).size !== s.cues.length) errors.push(`ambience sounds: ${s.sector} names a cue twice`);
    sounds.set(s.sector, { sector: s.sector, cues: s.cues, gapSeconds: s.gapSeconds, level: s.level });
  }
  const radioQuiet = new Map<string, number>();
  for (const p of parsed.data.radioPace) {
    if (!ctx.sectors.has(p.sector)) errors.push(`ambience radioPace: unknown ${p.sector}`);
    if (radioQuiet.has(p.sector)) errors.push(`ambience radioPace: ${p.sector} is paced twice`);
    if (![...entries.values()].some((e) => e.kind === 'radio' && e.location === p.sector)) errors.push(`ambience radioPace: ${p.sector} has no radio lines to pace`);
    radioQuiet.set(p.sector, p.quietShare);
  }
  return { entries, byLocation, sounds, radioQuiet };
}
