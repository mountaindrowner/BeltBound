/**
 * npm run validate:content
 *
 * M0 scope: the only authored data is art (palette, sprite recipes, loadouts,
 * asteroid and background recipes, provenance). Validates schemas, cross
 * references, palette/alpha style gates, hash drift and provenance coverage.
 * Game content registries (hulls, resources, missions...) join here from M1.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { ART_ROOT, bespokeProvenance, buildArt, hashDrift } from './lib/build.ts';

const provenanceSchema = z.strictObject({
  note: z.string(),
  records: z.array(
    z.strictObject({
      match: z.string().min(1),
      method: z.string().min(1),
      author: z.string().min(1),
      externalSources: z.array(z.string()),
      license: z.string().min(1),
      approval: z.enum(['candidate', 'approved']),
    }),
  ),
});

const errors: string[] = [];
const build = buildArt();
errors.push(...build.errors);
if (build.errors.length === 0) errors.push(...hashDrift(build.hashes));

const provenancePath = join(ART_ROOT, 'provenance/m0-local-generation.json');
if (!existsSync(provenancePath)) {
  errors.push('missing art/provenance/m0-local-generation.json');
} else {
  const parsed = provenanceSchema.safeParse(JSON.parse(readFileSync(provenancePath, 'utf8')));
  if (!parsed.success) errors.push(`provenance: ${parsed.error.message}`);
  else {
    for (const id of Object.keys(build.hashes)) {
      if (id.startsWith('atlas.')) continue;
      // Bespoke images (portraits, scenes, item art, plates) and glyph fonts carry one record each: art/provenance/<id>.md.
      if (['portrait.', 'scene.', 'item.', 'plate.', 'font.'].some((p) => id.startsWith(p))) {
        // A montage painting's motion layers (M7-INTRO-MONTAGE-2, `<scene>.cut.*`/`<scene>.tint.*`) are cut from it by a
        // tracked tool and covered by the painting's own record (art:compile checks that it names the tool).
        const owner = /^(scene\.[a-z0-9-]+\.[a-z0-9-]+)\.(cut|tint)\.[a-z0-9-]+$/.exec(id)?.[1] ?? id;
        if (!bespokeProvenance(owner)) errors.push(`no provenance record art/provenance/${owner}.md`);
        continue;
      }
      // Bespoke creature sprites (PixelLab, M5-ART-03) also carry one record each; a recipe-made creature falls through to the records below.
      if (id.startsWith('creature.') && bespokeProvenance(id)) continue;
      if (!parsed.data.records.some((r) => id.startsWith(r.match))) errors.push(`no provenance record covers ${id}`);
    }
  }
}

// Each loadout must be visibly different from its bare hull and from the others.
const loadoutHashes = build.loadoutIds.map((id) => build.hashes[id]);
if (new Set(loadoutHashes).size !== loadoutHashes.length) errors.push('two loadouts compile to identical pixels');

if (errors.length > 0) {
  console.error(`validate:content failed:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`validate:content ok — ${build.recipes.size} sprite recipes, ${build.loadoutIds.length} loadouts, ${Object.keys(build.hashes).length} hashed outputs`);
