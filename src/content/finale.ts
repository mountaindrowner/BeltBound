import { z } from 'zod';
import finaleJson from '../../content/finale.json' with { type: 'json' };
import type { Content } from '../domain/content-types.ts';

/**
 * content/finale.json (M8-FINALE-UI, docs/design/campaign-ch7-8-2026-12.md §4.3): the final scene's words. PIP's line
 * over the first rock, the sentence for each ending, and Mara's retrospective, a list of lines picked by flags (first
 * match per slot, in slot order; src/application/finale.ts `retrospectiveLines`). Presentation only: nothing here
 * changes the game.
 *
 * Validated like the rest of the content: line ids unique and plain; each line in a known slot; its conditions drawn
 * only from that slot's flags (the plan's table, so a typo cannot hide a line); the opening and closing lines
 * unconditional, and both present once any line is; every voice clip exactly `finale.mara-<line id>`; one page of
 * plain text per line (no em or en dashes, no reference marks, 50 words or fewer); the first rock a real claim site.
 * An empty list is valid: the words arrive later (T4 writes them, T6 wires them).
 */

/**
 * Mara's retrospective slots, in the order they play (§4.3). Ten, not the plan's eight (M8-WORDS, DECISIONS 2026-12-23):
 * one flag per line, so the war is split into the side (`war`) and how the line ended (`war-end`), and the Heart into the
 * Guardian (`heart`) and the relay's reading (`affinity`).
 */
export const RETRO_SLOTS = ['opening', 'crown', 'first-ship', 'glassmother', 'war', 'war-end', 'heart', 'affinity', 'ending', 'closing'] as const;
export type RetroSlot = (typeof RETRO_SLOTS)[number];

/** The flags each slot may read (§4.3's table, split as above). The opening and closing always play. */
export const SLOT_FLAGS: Readonly<Record<RetroSlot, readonly string[]>> = {
  opening: [],
  crown: ['crown.by-fight', 'crown.by-hold', 'crown.by-ceasefire'],
  'first-ship': ['yard.first-kept', 'yard.first-sold'],
  glassmother: ['glass.calmed', 'glass.hunted'],
  war: ['pledge.union', 'pledge.helix', 'pledge.red-wake', 'pledge.charter'],
  'war-end': ['siege.by-fight', 'siege.by-sabotage', 'siege.by-truce'],
  heart: ['guardian.calmed', 'guardian.hunted'],
  affinity: ['affinity.opened', 'affinity.withheld'],
  ending: ['ending.open', 'ending.license', 'ending.seal'],
  closing: [],
};

/** The voice clip id of a retrospective line (§5.1: `finale.mara-<line id>`). */
export const retroClip = (lineId: string): string => `finale.mara-${lineId}`;

export type EndingKey = 'open' | 'license' | 'seal';

export interface RetroLineDef {
  readonly id: string;
  readonly slot: RetroSlot;
  /** Every one of these flags must be set (empty: no condition). */
  readonly requires: readonly string[];
  /** None of these flags may be set. */
  readonly unless: readonly string[];
  readonly text: string;
  readonly voice: string;
}

export interface FinaleContent {
  readonly firstRock: { readonly site: string; readonly pip: { readonly text: string; readonly voice: string | null } | null };
  readonly endings: Readonly<Record<EndingKey, string | null>>;
  readonly retrospective: readonly RetroLineDef[];
}

const flagKey = z.string().regex(/^[a-z0-9.-]+$/);
const clipId = z.string().regex(/^[a-z0-9]+([.-][a-z0-9]+)*$/);
const MAX_WORDS = 50;
/** One page of plain player-facing text: trimmed, no page breaks, no em or en dashes, no reference marks. */
const page = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((s) => s.trim() === s && !s.includes('\n\n'), 'one trimmed page')
    .refine((s) => !/[\u2014\u2013]/.test(s), 'no em or en dashes (house voice)')
    .refine((s) => !s.includes('[[') && !s.includes(']]'), 'no [[REFERENCE]] marks')
    .refine((s) => s.split(/\s+/).filter(Boolean).length <= MAX_WORDS, `${MAX_WORDS} words or fewer`);

const lineSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  slot: z.enum(RETRO_SLOTS),
  requires: z.array(flagKey).max(4).default([]),
  unless: z.array(flagKey).max(4).default([]),
  text: page(320),
  voice: clipId,
});

const finaleSchema = z.strictObject({
  note: z.string().optional(),
  firstRock: z.strictObject({
    site: z.string().regex(/^site\.[a-z0-9]+([.-][a-z0-9]+)*$/),
    pip: z.strictObject({ text: page(200), voice: clipId.nullable() }).nullable(),
  }),
  endings: z.strictObject({ open: page(200).nullable(), license: page(200).nullable(), seal: page(200).nullable() }),
  retrospective: z.array(lineSchema).max(48),
});

/**
 * Parse and check content/finale.json. With the game's content, the first rock must be one of its claim sites.
 * Throws with every problem listed, like the main loader.
 */
export function loadFinale(raw: unknown, content?: Content): FinaleContent {
  const parsed = finaleSchema.safeParse(raw);
  if (!parsed.success) throw new Error(`finale validation failed:\n  ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n  ')}`);
  const data = parsed.data;
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const line of data.retrospective) {
    if (seen.has(line.id)) errors.push(`retrospective: line ${line.id} twice`);
    seen.add(line.id);
    if (line.voice !== retroClip(line.id)) errors.push(`retrospective.${line.id}: voice must be ${retroClip(line.id)}, not ${line.voice}`);
    const allowed = SLOT_FLAGS[line.slot];
    for (const f of [...line.requires, ...line.unless]) if (!allowed.includes(f)) errors.push(`retrospective.${line.id}: the ${line.slot} slot does not read ${f}`);
    if (line.requires.some((f) => line.unless.includes(f))) errors.push(`retrospective.${line.id}: a flag both required and excluded (the line can never play)`);
    if ((line.slot === 'opening' || line.slot === 'closing') && line.requires.length + line.unless.length > 0) errors.push(`retrospective.${line.id}: the ${line.slot} always plays, so it takes no condition`);
  }
  if (data.retrospective.length > 0) for (const slot of ['opening', 'closing'] as const) if (!data.retrospective.some((l) => l.slot === slot)) errors.push(`retrospective: no ${slot} line`);
  if (content) {
    const site = [...content.sectors.values()].some((s) => s.claimSites.some((c) => c.id === data.firstRock.site));
    if (!site) errors.push(`firstRock: unknown claim site ${data.firstRock.site}`);
  }
  if (errors.length > 0) throw new Error(`finale validation failed:\n  ${errors.join('\n  ')}`);
  return { firstRock: data.firstRock, endings: data.endings, retrospective: data.retrospective };
}

let cached: FinaleContent | null = null;
/** The finale words shipped in the bundle, checked against the game's content on first use. */
export function bundledFinale(content: Content): FinaleContent {
  cached ??= loadFinale(finaleJson, content);
  return cached;
}
