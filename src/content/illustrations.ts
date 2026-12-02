import { z } from 'zod';
import type { GlyphFontDef, IllustrationsDef, LanguageDef, ResourceDef, SectorDef, SpeciesDef, VaultDef } from '../domain/content-types.ts';

/**
 * content/illustrations.json (M6-ART-WORLD): which bespoke illustration belongs to which station, resource, people,
 * language or vault. Presentation only. Checked here: every resource, people and language exists (a plate only for a
 * people), every art id has its kind's form, nothing is listed twice. A station or vault that is not loaded (a system left
 * dormant, or cut from a test's content) is skipped, not an error; tests/unit/illustrations.test.ts checks every listed
 * station and vault against the full content. Whether the art itself is compiled is checked by tools/content/validate.ts.
 */

const id = (prefix: string): z.ZodString => z.string().regex(new RegExp(`^${prefix}\\.[a-z0-9]+([.-][a-z0-9]+)*$`));

const schema = z.strictObject({
  note: z.string().optional(),
  dockBackdrops: z.array(z.strictObject({ station: id('station'), scene: z.string().regex(/^scene\.dock\.[a-z0-9-]+$/) })).max(64),
  items: z.array(z.strictObject({ resource: id('resource'), art: z.string().regex(/^item\.[a-z0-9-]+$/) })).max(256),
  plates: z.array(z.strictObject({ species: id('species'), plate: z.string().regex(/^plate\.[a-z0-9-]+$/) })).max(64),
  fonts: z
    .array(
      z.strictObject({
        font: z.string().regex(/^font\.[a-z0-9-]+$/),
        family: z.string().regex(/^[A-Za-z][A-Za-z0-9 ]{2,40}$/),
        language: id('language').nullable().default(null),
        species: z.array(id('species')).max(12).default([]),
        vault: id('vault').nullable().default(null),
      }),
    )
    .max(16),
});

const EMPTY: IllustrationsDef = { dockBackdrops: new Map(), items: new Map(), plates: new Map(), fonts: [] };

export interface IllustrationRefs {
  readonly sectors: ReadonlyMap<string, SectorDef>;
  readonly resources: ReadonlyMap<string, ResourceDef>;
  readonly species: ReadonlyMap<string, SpeciesDef>;
  readonly languages: ReadonlyMap<string, LanguageDef>;
  readonly vaults: ReadonlyMap<string, VaultDef>;
}

export function loadIllustrations(raw: unknown, refs: IllustrationRefs, errors: string[]): IllustrationsDef {
  if (raw === undefined) return EMPTY;
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    errors.push(`illustrations.json: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
    return EMPTY;
  }
  const data = parsed.data;
  const stations = new Set([...refs.sectors.values()].flatMap((s) => s.stations.map((st) => st.id)));
  const pairs = <K extends string, V extends string>(what: string, rows: readonly Record<K | V, string>[], key: K, value: V, known: (k: string) => string | null, skip: (k: string) => boolean = () => false): Map<string, string> => {
    const out = new Map<string, string>();
    const arts = new Set<string>();
    for (const r of rows) {
      if (skip(r[key])) continue;
      const problem = known(r[key]);
      if (problem) errors.push(`illustrations.json ${what}: ${problem}`);
      if (out.has(r[key])) errors.push(`illustrations.json ${what}: ${r[key]} is listed twice`);
      if (arts.has(r[value])) errors.push(`illustrations.json ${what}: ${r[value]} is used twice`);
      arts.add(r[value]);
      out.set(r[key], r[value]);
    }
    return out;
  };
  const dockBackdrops = pairs('dockBackdrops', data.dockBackdrops, 'station', 'scene', () => null, (s) => !stations.has(s));
  const items = pairs('items', data.items, 'resource', 'art', (r) => (refs.resources.has(r) ? null : `no resource ${r}`));
  const plates = pairs('plates', data.plates, 'species', 'plate', (s) => {
    const sp = refs.species.get(s);
    return !sp ? `no species ${s}` : sp.form !== 'people' ? `${s} is not a people (plates are for the peoples)` : null;
  });
  const fonts: GlyphFontDef[] = [];
  const families = new Set<string>();
  for (const f of data.fonts) {
    const where = `illustrations.json fonts ${f.font}`;
    if (fonts.some((x) => x.font === f.font)) errors.push(`${where}: listed twice`);
    if (families.has(f.family)) errors.push(`${where}: family "${f.family}" is used twice`);
    families.add(f.family);
    if ((f.language === null) === (f.vault === null)) errors.push(`${where}: writes either a language or a vault's glyphs`);
    if (f.language !== null && !refs.languages.has(f.language)) errors.push(`${where}: no language ${f.language}`);
    // A vault that is not loaded (dormant) leaves its font unused, not invalid.
    for (const s of f.species) {
      const sp = refs.species.get(s);
      if (!sp || sp.form !== 'people') errors.push(`${where}: ${s} is not a people`);
    }
    if (f.vault !== null && f.species.length > 0) errors.push(`${where}: a vault's glyphs are no people's speech`);
    fonts.push({ font: f.font, family: f.family, language: f.language, species: f.species, vault: f.vault });
  }
  for (const a of fonts) for (const b of fonts) if (a !== b && a.species.some((s) => b.species.includes(s))) errors.push(`illustrations.json fonts: ${a.font} and ${b.font} both claim one people's speech`);
  return { dockBackdrops, items, plates, fonts };
}
