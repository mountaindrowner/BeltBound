import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import type { AssetRegistry } from '../../src/render/asset-registry.ts';
import { flierMagic } from '../../src/render/magic-palette.ts';
import { magicFrame, magicLook, magicSheet, SIGNATURE, SIGNATURE_FRAMES, sheetColours, type MagicSheet, type RegistryMagic } from '../../src/render/ship-magic.ts';
import { seatedKit } from '../../src/render/weapon-mounts.ts';
import { buildArt, hashDrift } from '../../tools/art/lib/build.ts';
import { keepClear, signatureErrors, signatureMagic, type Magitech } from '../../tools/art/lib/magitech.ts';
import { expandRows, rasterizeShaded, type SpriteRecipe } from '../../tools/art/lib/sprite-recipe.ts';

/**
 * Magitech R2b (docs/design/magitech/r2b/README.md): every content hull carries ONE signature magic piece by its
 * shipyard's tradition, drawn at render time over and under the hull (src/render/ship-magic.ts), never baked into the
 * sprite. Its anchors are data in the recipe's `magitech.signature`, validated by tools/art/lib/magitech.ts.
 */

const art = buildArt();
const content = bundledContent();
const palette = art.palette;
const registry = art.json.get('registry.json') as AssetRegistry;
/**
 * Hulls whose piece is off for now: the Kestrel's (the owner, 2026-12-08: its stone between its prongs, "too big, its
 * jammed in between. just remove it for now"; a smaller one comes later) and the Mole's (M7-MAIN-GUNS, the lead's
 * call, candidate: its floating stone sat on the only deck where the main gun's ring fits; a smaller one placed clear
 * of the ring is an owner question).
 */
const REMOVED = new Set(['hull.union.kestrel', 'hull.union.mole']);
/**
 * Alien-built hulls you fly: they keep the violet Arcshell stone (their R2 ward) and carry their own yard's magic in
 * place of a human-style piece (docs/design/magitech/alien-magic/v2/README.md, "Already agreed and kept": "alien-built
 * hulls you fly keep the violet Arcshell stone and swap their human-style pieces for their yard's own magic"). The
 * Murmur's is Morrow magic, "between looks", which is a rule and not a painted piece (M7-ROSTER-02, candidate). The
 * Bell's is Quor magic, whole humstone that rings: its own crystal tines and ring, which answer the rock, the scan and a
 * struck bell (art/recipes/ship-life/bell.json), so it carries no human-style piece either (M7-ROSTER-02-BELL, candidate).
 * The Vow is not here: its three cradled shards beating one, two, three are the Klykk piece the Atlas carries too, the
 * ledger counting in threes (docs/design/magitech/alien-magic/v2/README.md, "Klykk: the ledger (Vow)"; M7-ROSTER-02-VOW).
 */
const OWN_YARD_MAGIC = new Set(['hull.morrow.murmur', 'hull.quor.bell']);
const allHullRecipes: SpriteRecipe[] = [...content.hulls.values()].map((h) => art.recipes.get(h.id)!);
const hullRecipes: SpriteRecipe[] = allHullRecipes.filter((r) => !REMOVED.has(r.id) && !OWN_YARD_MAGIC.has(r.id));
const rgb = (hex: string): number => parseInt(hex.slice(1), 16);
const rampInts = (name: string): Set<number> => new Set(palette.data.ramps[name]!.map(rgb));
const RAMP = { violet: 'magic-violet', red: 'magic-red', green: 'magic-green' } as const;
const PRISM = rampInts('magic-prism');
const ALL = new Set(Object.values(palette.data.ramps).flat().map(rgb));

/** Pivot-relative cells a sheet's near layer covers in any frame. */
const nearCells = (sheet: MagicSheet, frames: readonly number[] = Array.from({ length: SIGNATURE_FRAMES }, (_, i) => i)): Set<string> => {
  const out = new Set<string>();
  for (const f of frames) {
    const a = sheet.near[f]!;
    for (let i = 0; i < a.length; i++) if (a[i]) out.add(`${sheet.x + (i % sheet.w)},${sheet.y + Math.floor(i / sheet.w)}`);
  }
  return out;
};
const magicOf = (r: SpriteRecipe): RegistryMagic => signatureMagic(r.magitech!, r.pivot, palette, r.size[0])!;
const LOOKS = (m: RegistryMagic) => [undefined, 'ours', 'red', 'green', null].map((fire) => magicLook(m, fire as never, fire === 'ours'));

describe('Magitech R2b signature pieces', () => {
  it('compiles clean; every content hull has a signature (but the ones removed for now), and the registry carries it on hulls and their composites', () => {
    expect(art.errors).toEqual([]);
    // 34 with the Quor Bell, the Morrow Murmur and the Klykk Vow (M7-ROSTER-02; the Vow keeps its Klykk piece).
    expect(allHullRecipes).toHaveLength(34);
    expect(hullRecipes).toHaveLength(34 - REMOVED.size - OWN_YARD_MAGIC.size);
    for (const id of [...REMOVED, ...OWN_YARD_MAGIC]) {
      // Removed for now: no piece on the hull, its composites or in the registry; the rest of its magic layer stays.
      const r = art.recipes.get(id)!;
      expect(r.magitech?.signature, id).toBeUndefined();
      expect(r.magitech?.features.length, id).toBeGreaterThan(0);
      expect(registry.sprites[id]!.magic, id).toBeUndefined();
    }
    for (const r of hullRecipes) {
      expect(r.magitech?.signature, r.id).toBeDefined();
      expect(registry.sprites[r.id]!.magic, r.id).toEqual(magicOf(r));
    }
    for (const h of content.hulls.values()) for (const id of Object.values(h.spriteByModule)) expect(registry.sprites[id]!.magic, id).toEqual(registry.sprites[h.id]!.magic);
  });

  it('follows each tradition: Union and Klykk stones, Helix hex and Vela prism seams, Tessel and Meridian rings, Pelagi spots, Glubbi a round stone', () => {
    for (const r of hullRecipes) {
      const s = r.magitech!.signature!;
      const yard = r.id.split('.')[1]!;
      const kind = { union: 'stone', klykk: 'stone', ragline: 'stone', glubbi: 'stone', helix: 'seam', vela: 'seam', tessel: 'ring', meridian: 'ring', pelagi: 'spots' }[yard];
      expect(s.kind, r.id).toBe(kind);
      if (s.kind === 'seam') expect(s.style, r.id).toBe(yard === 'helix' ? 'hex' : 'prism');
      if (s.kind === 'ring') expect(s.style, r.id).toBe(yard === 'tessel' ? 'tessel' : 'meridian');
      if (s.kind === 'stone' && yard === 'glubbi') expect(s.cut, r.id).toBe('round');
      if (s.kind === 'stone' && yard === 'klykk') expect(s.stones.length, r.id).toBeGreaterThan(1);
      if (s.kind === 'stone' && yard === 'union') expect(s.stones.length, r.id).toBe(1);
    }
    const sig = (id: string) => art.recipes.get(id)!.magitech!.signature!;
    for (const id of ['hull.ragline.jackal', 'hull.ragline.shade', 'hull.ragline.sifter', 'hull.ragline.chimera']) expect(sig(id), id).toMatchObject({ cracked: true, sputter: true });
    expect(sig('hull.ragline.gnat')).toMatchObject({ mount: 'wire', chipped: true });
  });

  it('rejects a piece off the hull, over the ward stone or the cockpit, on a cradle in space or on a loose wire', () => {
    // The Burro (Union, a stone like the Kestrel had before 2026-12-08) is the worked example.
    const kestrel = art.recipes.get('hull.union.burro')!;
    const errorsFor = (signature: unknown): string[] => {
      const m = { ...kestrel.magitech!, signature } as Magitech;
      return signatureErrors(kestrel.id, m, expandRows(kestrel), rasterizeShaded(kestrel, palette), kestrel.pivot, palette);
    };
    expect(errorsFor(kestrel.magitech!.signature)).toEqual([]);
    const ward = kestrel.magitech!.features.find((f) => f.kind === 'ward')!;
    const glass = kestrel.magitech!.features.find((f) => f.kind === 'glass')!;
    expect(errorsFor({ kind: 'spots', cells: [[0, 0], [1, 0], [2, 0]] }).join()).toMatch(/not inside the hull/);
    expect(errorsFor({ kind: 'spots', cells: [[ward.at[0] + 1, ward.at[1] + 1], [ward.at[0] + 1, ward.at[1] + 2], [ward.at[0] + 2, ward.at[1] + 1]] }).join()).toMatch(/covers the ward stone or the cockpit/);
    expect(errorsFor({ kind: 'stone', cut: 'shard', mount: 'none', stones: [{ at: [glass.rect[0], glass.rect[1]], size: [4, 6], beats: 1 }] }).join()).toMatch(/covers the ward stone or the cockpit/);
    expect(errorsFor({ kind: 'stone', cut: 'shard', mount: 'cradle', stones: [{ at: [0, 0], size: [3, 5], beats: 1 }] }).join()).toMatch(/cradle cell .* is not on the hull/);
    expect(errorsFor({ kind: 'stone', cut: 'shard', mount: 'wire', stones: [{ at: [0, 0], size: [3, 5], beats: 1, wire: [0, 1] }] }).join()).toMatch(/wire must hang from a hull cell/);
    expect(errorsFor({ kind: 'stone', cut: 'shard', mount: 'none', stones: [{ at: [18, 1], size: [4, 6], beats: 1, wire: [20, 12] }] }).join()).toMatch(/not hung on one/);
  });

  it('draws in palette tones only: ours violet with the prism glint, the Red Wake red and the scavengers green with none', () => {
    for (const r of hullRecipes) {
      const m = magicOf(r);
      const clasp = new Set(m.clasp.map(rgb));
      for (const look of LOOKS(m)) {
        const colours = sheetColours(magicSheet(m, look));
        const allowed = new Set([...rampInts(RAMP[look.ramp]), ...clasp, ...(look.glint ? PRISM : [])]);
        for (const c of colours) {
          expect(ALL.has(c), `${r.id} ${look.ramp} #${c.toString(16)}`).toBe(true);
          expect(allowed.has(c), `${r.id} ${look.ramp} #${c.toString(16)}`).toBe(true);
        }
        expect([...colours].some((c) => rampInts(RAMP[look.ramp]).has(c)), r.id).toBe(true);
        if (look.ramp !== 'violet') expect(look.glint, r.id).toBe(false);
      }
      // Ours shows the glint somewhere in the loop on every hull that may glint.
      if (m.glint) expect([...sheetColours(magicSheet(m, magicLook(m, 'ours', true)))].some((c) => PRISM.has(c)), r.id).toBe(true);
    }
    // Who flies decides the look: the player and allies ours with a glint, civilians ours without, hostiles theirs.
    const kestrel = magicOf(art.recipes.get('hull.union.burro')!);
    const as = (flier: Parameters<typeof flierMagic>[0], faction?: string) => {
      const f = flierMagic(flier, faction);
      return magicLook(kestrel, f.fire, f.glint);
    };
    expect(as('player')).toMatchObject({ ramp: 'violet', glint: true, cracked: false });
    expect(as('civilian')).toMatchObject({ ramp: 'violet', glint: false });
    expect(as('hostile', 'faction.red-wake')).toMatchObject({ ramp: 'red', glint: false, cracked: true, sputter: true });
    expect(as('hostile', 'faction.scavengers')).toMatchObject({ ramp: 'green', glint: false, chipped: true });
    expect(as('hostile', 'faction.helix-remnant')).toMatchObject({ glint: false });
  });

  it('holds the still pose under Reduce motion: the same frame at any time, a stone at rest with no sputter spark', () => {
    for (const t of [0, 1234, 4799, 98_765]) for (const seed of [0, 977, 12_345]) expect(magicFrame(t, seed, true)).toBe(SIGNATURE.still);
    for (let t = 0; t < SIGNATURE.loopMs * 2; t += 37) {
      const f = magicFrame(t, 977, false);
      expect(Number.isInteger(f) && f >= 0 && f < SIGNATURE.frames).toBe(true);
    }
    for (const r of hullRecipes) {
      const m = magicOf(r);
      if (m.piece.kind !== 'stone') continue;
      for (const look of LOOKS(m)) {
        const sheet = magicSheet(m, look);
        const still = nearCells(sheet, [SIGNATURE.still]);
        // Every still cell lies in a stone's rest box (its outline included) or on its cradle or wire.
        const rest = (x: number, y: number): boolean =>
          (m.piece.kind === 'stone' && m.piece.stones.some((s) => (x >= s.x - 1 && x <= s.x + s.w && y >= s.y - 1 && y <= s.y + s.h) || (y === s.y + s.h + 2 && x >= s.x - 1 && x <= s.x + s.w))) ||
          (m.piece.kind === 'stone' && m.piece.mount === 'wire');
        for (const c of still) {
          const [x, y] = c.split(',').map(Number) as [number, number];
          expect(rest(x, y), `${r.id} ${look.ramp} still ${c}`).toBe(true);
        }
        // And the loop does move: some frame differs from the still pose.
        const moved = sheet.near.slice(0, SIGNATURE.frames).some((fr) => fr.some((c, i) => c !== sheet.near[SIGNATURE.still]![i]));
        expect(moved, r.id).toBe(true);
      }
    }
  });

  it('builds sheets once and deterministically; the flight layer allocates nothing per frame', () => {
    const m = magicOf(art.recipes.get('hull.tessel.osprey')!);
    const look = magicLook(m, 'ours', true);
    const a = magicSheet(m, look);
    const b = magicSheet(m, look);
    expect([a.x, a.y, a.w, a.h]).toEqual([b.x, b.y, b.w, b.h]);
    for (let f = 0; f < SIGNATURE_FRAMES; f++) {
      expect(a.far[f]!.length).toBe(a.w * a.h);
      expect([...a.near[f]!]).toEqual([...b.near[f]!]);
      expect([...a.far[f]!]).toEqual([...b.far[f]!]);
    }
    // A ring passes behind the hull: its far half is in the far layer.
    expect(a.far.some((fr) => fr.some((c) => c !== 0))).toBe(true);
    // The per-frame path (update and place) makes no arrays, closures or objects: sheets, textures and frame names are
    // built once, outside it.
    const src = readFileSync('src/render/ship-magic-layer.ts', 'utf8');
    const body = (name: string): string => {
      const start = src.indexOf(name);
      expect(start, name).toBeGreaterThan(0);
      let depth = 0;
      let i = src.indexOf('{', src.indexOf(')', start));
      const from = i;
      for (; i < src.length; i++) {
        if (src[i] === '{') depth++;
        if (src[i] === '}' && --depth === 0) break;
      }
      return src.slice(from, i);
    };
    for (const name of ['  update(x: number', 'function place(']) {
      const code = body(name);
      expect(code, name).not.toMatch(/new |=>|\[\s*\]|\{\s*\}|\.map\(|\.filter\(|\.slice\(|`/);
    }
    expect(src).toMatch(/const SHEETS = new Map/);
    expect(src).toMatch(/if \(scene\.textures\.exists\(key\)\) return true;/);
  });

  it('keeps every piece off the gun seats, and floating pieces off them for every gun kit', () => {
    const sprites = registry.sprites;
    const kits = [...new Set([...content.modules.values()].filter((d) => d.slotType === 'weapon' && d.kit && sprites[d.kit]).map((d) => d.kit!))];
    expect(kits.length).toBeGreaterThan(5);
    for (const h of content.hulls.values()) {
      if (REMOVED.has(h.id) || OWN_YARD_MAGIC.has(h.id)) continue;
      const r = art.recipes.get(h.id)!;
      const m = magicOf(r);
      const cells = new Set<string>();
      for (const look of LOOKS(m)) for (const c of nearCells(magicSheet(m, look))) cells.add(c);
      const spots = [...h.slots.filter((s) => s.type === 'weapon'), ...(h.extraMounts ?? [])];
      const flat = m.piece.kind === 'seam' || m.piece.kind === 'spots';
      for (const s of spots) {
        if (!s.at) continue;
        // A flat inlay may run under a gun's barrel (the kit is drawn over it), never under its seat; a floating piece
        // clears every gun kit whole.
        for (const kit of flat ? ['kit.module.autocannon'] : kits) {
          const seated = seatedKit(sprites, kit, s.seat, s.mount ?? null);
          for (const part of flat ? [seated.base] : [seated.base, seated.gun]) {
            if (!part) continue;
            const x0 = s.at[0] - part.pivot[0];
            const y0 = s.at[1] - part.pivot[1];
            for (let y = y0; y < y0 + part.size[1]; y++) for (let x = x0; x < x0 + part.size[0]; x++) {
              expect(cells.has(`${x},${y}`), `${h.id} ${s.id} ${kit} ${x},${y}`).toBe(false);
            }
          }
        }
      }
    }
  });

  it('never covers the ward stone or the cockpit glass in any frame or look', () => {
    for (const r of hullRecipes) {
      const m = magicOf(r);
      const clear = keepClear(r.magitech!, rasterizeShaded(r, palette), palette);
      expect(clear.size, r.id).toBeGreaterThan(0);
      for (const look of LOOKS(m)) {
        for (const c of nearCells(magicSheet(m, look))) {
          const [x, y] = c.split(',').map(Number) as [number, number];
          expect(clear.has(`${x + r.pivot[0]},${y + r.pivot[1]}`), `${r.id} ${look.ramp} ${c}`).toBe(false);
        }
      }
    }
  });

  it('is render-time only: no sprite pixel changes, and the arc, seat and hull files stay as they were', () => {
    const hullIds = new Set(hullRecipes.map((r) => r.id));
    const drift = hashDrift(art.hashes).filter((line) => [...hullIds].some((id) => line.startsWith(`${id}`)) || line.includes('ship.'));
    expect(drift).toEqual([]);
    // The R2 test (tests/unit/magitech-r2.test.ts) checks the three content files against what the art gives; here the
    // signature itself must not reach them.
    for (const path of ['content/hull-arcs.json', 'content/hardpoint-plan.json', 'content/hulls.json']) expect(readFileSync(path, 'utf8'), path).not.toMatch(/"signature"\s*:|"magic"\s*:/);
  });
});
