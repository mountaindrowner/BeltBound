/**
 * node tools/art/hull-arcs.ts [--check]
 *
 * Casts every hull's gun and mining-emitter arcs from its compiled sprites (M6-COMBAT-05, tools/art/lib/hull-arcs.ts)
 * and writes content/hull-arcs.json. `--check` writes nothing and fails when the tracked file differs from the art
 * (npm run validate:content runs the same comparison). Offline and deterministic. Run it after changing a hull recipe,
 * a composite, a slot's `at` or a weapon slot's mount.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildArt, REPO_ROOT } from './lib/build.ts';
import type { ArcDef, HullMountKind } from '../../src/domain/content-types.ts';
import { computeHullArcs, type HullShape } from './lib/hull-arcs.ts';

export const HULL_ARCS_PATH = join(REPO_ROOT, 'content/hull-arcs.json');

/** The hull-arcs file the art gives now, as written to disk. */
export function expectedHullArcs(errors: string[], art = buildArt()): string {
  errors.push(...art.errors);
  const hulls = (JSON.parse(readFileSync(join(REPO_ROOT, 'content/hulls.json'), 'utf8')) as { hulls: HullShape[] }).hulls;
  const mounts = (JSON.parse(readFileSync(join(REPO_ROOT, 'content/combat.json'), 'utf8')) as { mounts: Record<HullMountKind, { arcs: ArcDef[]; cap?: ArcDef[] }> }).mounts;
  const cap = (k: HullMountKind): ArcDef[] => mounts[k].cap ?? mounts[k].arcs;
  const caps = { fixed: cap('fixed'), port: cap('port'), starboard: cap('starboard'), turret: cap('turret'), main: cap('main') };
  return JSON.stringify(computeHullArcs(hulls, art.sprites, caps, errors), null, 2) + '\n';
}

if (import.meta.main) {
  const errors: string[] = [];
  const text = expectedHullArcs(errors);
  if (errors.length > 0) {
    console.error(`hull-arcs failed:\n  ${errors.join('\n  ')}`);
    process.exit(1);
  }
  if (process.argv.includes('--check')) {
    const tracked = readFileSync(HULL_ARCS_PATH, 'utf8');
    if (tracked !== text) {
      console.error('content/hull-arcs.json differs from the art: run node tools/art/hull-arcs.ts');
      process.exit(1);
    }
    console.log('content/hull-arcs.json matches the art');
  } else {
    writeFileSync(HULL_ARCS_PATH, text);
    console.log(`wrote ${HULL_ARCS_PATH}`);
  }
}
