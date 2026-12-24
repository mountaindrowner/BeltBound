/**
 * The five mastery decals (M8-ENDGAME A1, docs/design/endgame-side-quests-2026-12.md §4.4, §6.1): small emblems a pilot
 * may wear on the ship they fly. Deterministic code drawings, palette colours only, hard alpha, at most 9 x 9 at 1x (the
 * plan's limit), each with a one-pixel space-navy outline so it reads on any hull. Compiled into the atlas by
 * `npm run art:compile` (tools/art/lib/build.ts `SCRIPT_DECALS`, the machine portrait's pattern) on atlas page 1, so
 * page 0 does not move. No randomness, no external input, no generator service.
 *
 * Each decal comes in three cuts: the full 9 x 9 (`decal.<name>`), a 7 x 7 (`decal.<name>.small`) for slim hulls and a
 * 5 x 5 (`decal.<name>.tiny`) for the two smallest (the Pipit and the Gnat, whose kits leave no bigger flat patch). Each
 * hull's seat (`tools/art/decal-seats.ts`, art/recipes/decals/seats.json) names the largest cut that fits it; how it is
 * painted onto the flown ship is `src/render/decals.ts`.
 */
import type { Palette } from './lib/palette.ts';
import { Raster } from './lib/raster.ts';

/** The decal box at 1x (the plan: at most 9 x 9), and the smaller cuts, largest first. */
export const DECAL_SIZE = 9;
export const DECAL_CUTS = [9, 7, 5] as const;
export type DecalCut = (typeof DECAL_CUTS)[number];
/** The sprite id suffix of each cut. */
export const CUT_SUFFIX: Readonly<Record<DecalCut, string>> = { 9: '', 7: '.small', 5: '.tiny' };

/** A decal drawn as grids: one character per pixel, `.` clear, others a [ramp, tone] from `legend`. */
interface DecalGrid {
  readonly description: string;
  readonly legend: Readonly<Record<string, readonly [string, number]>>;
  readonly cuts: Readonly<Record<DecalCut, readonly string[]>>;
}

const OUTLINE: readonly [string, number] = ['space-navy', 0];

/**
 * The drawings. Light from the upper-left: the upper-left faces take the ramp's high tones, the lower-right its low
 * tones. Each matches its monument (art/recipes/monuments) so the pair reads as one reward.
 */
export const DECAL_GRIDS: Readonly<Record<string, DecalGrid>> = {
  // A cog: the Industrial goal's works.
  'decal.industrial': {
    description: 'Industrial mastery decal: an ochre cog with a dark hub (the crucible tower\'s works).',
    legend: { o: OUTLINE, A: ['industrial-ochre', 4], B: ['industrial-ochre', 3], C: ['industrial-ochre', 2], D: ['industrial-ochre', 1], k: ['space-navy', 1] },
    cuts: {
      9: ['...ooo...', '.oooAooo.', '.oABBBCo.', 'ooBBkBCoo', 'oABkkkCDo', 'ooBCkCDoo', '.oCCCDDo.', '.oooDooo.', '...ooo...'],
      7: ['..oAo..', '.oABBo.', 'oABkBCo', 'AAkkkCD', 'oBCkCDo', '.oCDDo.', '..oDo..'],
      5: ['.oAo.', 'oBkCo', 'AkkkD', 'oCkDo', '.oDo.'],
    },
  },
  // A cut gem: every hull in the catalogue, the rarest kept on the plinth.
  'decal.collector': {
    description: 'Collector mastery decal: a cut violet gem with a bright facet (every hull, the rarest on the plinth).',
    legend: { o: OUTLINE, W: ['quor-violet', 4], A: ['quor-violet', 3], B: ['quor-violet', 2], C: ['quor-violet', 1], D: ['quor-violet', 0] },
    cuts: {
      9: ['....o....', '...oWo...', '..oWABo..', '.oWAABCo.', 'oAAABBCCo', '.oBBBCDo.', '..oBCDo..', '...oDo...', '....o....'],
      7: ['...o...', '..oWo..', '.oWABo.', 'oAABBCo', '.oBCDo.', '..oDo..', '...o...'],
      5: ['..o..', '.oWo.', 'oABCo', '.oDo.', '..o..'],
    },
  },
  // An ensign on a staff: the Fleet goal's mast.
  'decal.fleet': {
    description: 'Fleet mastery decal: a red ensign flying from a steel staff (the mast with an ensign).',
    legend: { o: OUTLINE, S: ['steel', 3], T: ['steel', 1], A: ['hazard-red', 4], B: ['hazard-red', 3], C: ['hazard-red', 2], D: ['hazard-red', 1] },
    cuts: {
      9: ['ooo......', 'oSooooo..', 'oSoAABBoo', 'oSoABBCCo', 'oSoBCCDoo', 'oSoooooo.', 'oTo......', 'oTo......', 'ooo......'],
      7: ['ooo....', 'oSoooo.', 'oSoABBo', 'oSoBCDo', 'oSoooo.', 'oTo....', 'ooo....'],
      5: ['ooooo', 'oSABo', 'oSCDo', 'oTooo', 'ooo..'],
    },
  },
  // A compass star: every sector surveyed, the relic sites read.
  'decal.explorer': {
    description: 'Explorer mastery decal: a four-point compass star in teal around a dark eye (the chart beacon).',
    legend: { o: OUTLINE, W: ['coolant-teal', 4], A: ['coolant-teal', 3], B: ['coolant-teal', 2], C: ['coolant-teal', 1], k: ['space-navy', 1] },
    cuts: {
      9: ['....o....', '...oWo...', '...oAo...', '.ooABBoo.', 'oWAAkBBCo', '.ooBBCoo.', '...oCo...', '...oCo...', '....o....'],
      7: ['...o...', '..oWo..', '.ooAoo.', 'oWAkBCo', '.ooBoo.', '..oCo..', '...o...'],
      5: ['..o..', '.oWo.', 'oAkBo', '.oCo.', '..o..'],
    },
  },
  // A Klykk ledger bell: rung when the books balance.
  'decal.commerce': {
    description: 'Commerce mastery decal: a brass Klykk ledger bell with its clapper (the ledger bell).',
    legend: { o: OUTLINE, W: ['klykk-brass', 4], A: ['klykk-brass', 3], B: ['klykk-brass', 2], C: ['klykk-brass', 1], D: ['klykk-brass', 0] },
    cuts: {
      9: ['...ooo...', '..oWABo..', '..oABCo..', '.oWABBCo.', '.oAABCCo.', 'oWABBCCDo', 'ooooooooo', '...oDo...', '...ooo...'],
      7: ['..ooo..', '.oWABo.', '.oABCo.', 'oWABCDo', 'ooooooo', '..oDo..', '..ooo..'],
      5: ['.ooo.', '.oAo.', 'oWBCo', 'ooooo', '..o..'],
    },
  },
};

/** The sprite id of a decal's cut (`decal.fleet` at 7 is `decal.fleet.small`). */
export function decalCutId(decal: string, cut: DecalCut): string {
  return `${decal}${CUT_SUFFIX[cut]}`;
}

/** The decal a cut's sprite id belongs to (`decal.fleet.small` is `decal.fleet`). */
export function decalOfCut(id: string): string {
  return id.replace(/\.(small|tiny)$/, '');
}

/** Draw every decal cut (sprite id -> raster); throws on a grid of the wrong size or a colour not in the palette. */
export function drawDecals(palette: Palette): Map<string, Raster> {
  const out = new Map<string, Raster>();
  for (const [id, grid] of Object.entries(DECAL_GRIDS)) {
    for (const cut of DECAL_CUTS) {
      const rows = grid.cuts[cut];
      if (rows.length !== cut || rows.some((r) => r.length !== cut)) throw new Error(`${id}: its ${cut} px cut is not ${cut} x ${cut}`);
      const raster = new Raster(cut, cut);
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const ch = row[x]!;
          if (ch === '.') continue;
          const slot = grid.legend[ch];
          if (!slot) throw new Error(`${id}: row ${y} of its ${cut} px cut uses unknown legend char "${ch}"`);
          raster.set(x, y, palette.colour(slot[0], slot[1]));
        }
      });
      out.set(decalCutId(id, cut), raster);
    }
  }
  return out;
}
