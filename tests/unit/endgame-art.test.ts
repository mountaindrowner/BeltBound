import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { decalCutSprite, decalSeat, DECALS, seatedHulls, slotCode, stampDecal } from '../../src/render/decals.ts';
import { cosmeticsLook, KEPT_RAMPS, LIVERIES, LIVERY_SWAPS, liveryProblems, liveryTable, PALETTE_RAMPS, repaint, STANDARD_LIVERY } from '../../src/render/livery.ts';
import { COLLECTOR_PAD, collectorPad, hullOnStand, MONUMENTS, monumentsShown, rarestHull, type SpriteMeta } from '../../src/render/monuments.ts';
import { DOCK_NINE_KIT, lampLit, PARTY_MARK, PARTY_OVER, partyLamps } from '../../src/render/station-life.ts';
import { DECAL_CUTS } from '../../tools/art/decals.ts';
import { KIT_CLEAR, kitAnchors, planSeats, readHulls, seatProblem, SEATS_PATH } from '../../tools/art/decal-seats.ts';
import { buildArt, REPO_ROOT, type ArtBuild } from '../../tools/art/lib/build.ts';

/**
 * M8-ENDGAME A1 (docs/design/endgame-side-quests-2026-12.md §10): liveries, decals, monuments, the quest icons and the
 * homecoming party lights. Art and render only: the state is read, never written.
 */
let build: ArtBuild;
beforeAll(() => {
  build = buildArt();
}, 120_000);

const content = bundledContent();
const hulls = readHulls();
const rgb = (hex: string): number => parseInt(hex.slice(1, 7), 16);
const hexOf = (n: number): string => `#${n.toString(16).padStart(6, '0').toUpperCase()}`;
/** Every opaque colour of an RGBA buffer, as 0xRRGGBB. */
const coloursOf = (data: ArrayLike<number>): Set<number> => {
  const out = new Set<number>();
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] !== 0) out.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
  return out;
};
/** The first ramp holding a colour (the light data's rule). */
const rampOf = (c: number): string | null => Object.entries(PALETTE_RAMPS).find(([, tones]) => tones.some((h) => rgb(h) === c))?.[0] ?? null;
/** Every raster a hull is drawn from: its base, its module variants, its pose frames and its ship-life part frames. */
const hullRasters = (hull: (typeof hulls)[number]): { id: string; data: Uint8Array; light: Uint8Array | null }[] => {
  const ids = [hull.sprite, ...Object.values(hull.spriteByModule ?? {})];
  const out = ids.filter((id) => build.sprites.has(id)).map((id) => ({ id, data: build.sprites.get(id)!.raster.data, light: null as Uint8Array | null }));
  const name = hull.sprite.replace(/^hull\./, '').split('.').slice(1).join('.');
  for (const [f, fr] of build.life.frames) if (f.startsWith(`life.ship.${name}.`)) out.push({ id: f, data: fr.colour.data, light: fr.light.data });
  return out;
};

describe('liveries', () => {
  it('are valid ramp swaps: known ramps of equal length, outlines, glow and magic kept, shared colours sent one way', () => {
    for (const l of LIVERIES) expect(liveryProblems(l.id, l.swaps), l.id).toEqual([]);
    for (const ramp of KEPT_RAMPS) expect(PALETTE_RAMPS[ramp], ramp).toBeDefined();
    expect(LIVERIES.map((l) => l.id)).toEqual([STANDARD_LIVERY, 'livery.founder', 'livery.ragline', 'livery.registry']);
  });

  it('cover every body ramp every hull, variant and ship-life part uses, and stay inside the palette', () => {
    const allowed = new Set(Object.values(PALETTE_RAMPS).flat().map(rgb));
    const used = new Set<string>();
    for (const hull of hulls) for (const r of hullRasters(hull)) for (const c of coloursOf(r.data)) used.add(rampOf(c) ?? `off-palette ${hexOf(c)} in ${r.id}`);
    for (const ramp of used) expect(ramp.startsWith('off-palette'), ramp).toBe(false);
    for (const [id, swaps] of Object.entries(LIVERY_SWAPS)) {
      for (const ramp of used) if (!KEPT_RAMPS.has(ramp)) expect(swaps[ramp], `${id} has no swap for ${ramp}`).toBeDefined();
      const table = liveryTable(swaps);
      for (const hull of hulls) {
        for (const r of hullRasters(hull)) {
          const out = repaint(r.data, r.light, table);
          for (const c of coloursOf(out.colour)) expect(allowed.has(c), `${id} on ${r.id} paints ${hexOf(c)}`).toBe(true);
          // The light code moves with the colour: each repainted pixel's slot is its new colour's.
          if (out.light !== null) {
            for (let i = 0; i < out.colour.length; i += 4) {
              if (out.colour[i + 3] === 0 || r.light![i + 2] === 0) continue;
              const c = (out.colour[i]! << 16) | (out.colour[i + 1]! << 8) | out.colour[i + 2]!;
              expect(out.light[i + 2], `${id} on ${r.id} pixel ${i / 4}`).toBe(slotCode(c));
            }
          }
        }
      }
    }
  }, 30_000);

  it('change every hull, and never repaint the outline or the glow', () => {
    for (const [id, swaps] of Object.entries(LIVERY_SWAPS)) {
      const table = liveryTable(swaps);
      for (const hull of hulls) {
        const base = build.sprites.get(hull.sprite)!.raster.data;
        const out = repaint(base, null, table).colour;
        let changed = 0;
        for (let i = 0; i < base.length; i += 4) {
          if (base[i + 3] === 0) continue;
          const before = (base[i]! << 16) | (base[i + 1]! << 8) | base[i + 2]!;
          const after = (out[i]! << 16) | (out[i + 1]! << 8) | out[i + 2]!;
          if (before !== after) changed++;
          const ramp = rampOf(before)!;
          if (KEPT_RAMPS.has(ramp)) expect(after, `${id} repaints ${ramp} on ${hull.id}`).toBe(before);
        }
        expect(changed, `${id} changes ${hull.id}`).toBeGreaterThan(0);
      }
    }
  });

  it('Ragline black reads black: every hull\'s repainted body darker than its yard colours, and dark overall (M8-ENDGAME-POLISH-01)', () => {
    const table = liveryTable(LIVERY_SWAPS['livery.ragline']!);
    const luma = (c: number): number => 0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255);
    for (const hull of hulls) {
      const base = build.sprites.get(hull.sprite)!.raster.data;
      const out = repaint(base, null, table).colour;
      let before = 0;
      let after = 0;
      let n = 0;
      for (let i = 0; i < base.length; i += 4) {
        if (base[i + 3] === 0) continue;
        const c = (base[i]! << 16) | (base[i + 1]! << 8) | base[i + 2]!;
        if (KEPT_RAMPS.has(rampOf(c)!)) continue;
        before += luma(c);
        after += luma((out[i]! << 16) | (out[i + 1]! << 8) | out[i + 2]!);
        n++;
      }
      if (n === 0) continue;
      // At least 15% darker than the yard's paint (a hull already gunmetal goes to morrow dusk), unless the yard's paint
      // is black already (the Morrow Murmur, mostly morrow dusk: it goes to gunmetal so it still changes); and dark
      // overall: the painted body averages under 100 of 255 (near-black ramps, the trim and highlights in charcoal).
      if (before / n >= 60) expect(after / n, `${hull.id} darker`).toBeLessThan((before / n) * 0.85);
      expect(after / n, `${hull.id} dark`).toBeLessThan(100);
    }
  });

  it('the standard livery with no decal is the look itself', () => {
    const state = createNewGame(content);
    expect(cosmeticsLook(content, state)).toEqual({ livery: STANDARD_LIVERY, swaps: {}, decal: null, decalSprite: null });
    const worn = cosmeticsLook(content, { ...state, livery: 'livery.ragline', pilot: { ...state.pilot, decal: 'decal.fleet' } } as GameState);
    // Content's swaps (B2 copied A1's table into content/cosmetics.json) are the table's, value for value.
    expect(worn.swaps).toEqual(LIVERY_SWAPS['livery.ragline']);
    expect(worn.decalSprite).toBe('decal.fleet');
  });
});

describe('decals', () => {
  it('are drawn in every cut, hard-pixel and inside the palette (the style gate)', () => {
    const allowed = build.palette.allColours();
    for (const d of DECALS) {
      for (const cut of DECAL_CUTS) {
        const s = build.sprites.get(decalCutSprite(d.sprite, cut));
        expect(s, `${d.sprite} at ${cut}`).toBeDefined();
        expect([s!.raster.width, s!.raster.height]).toEqual([cut, cut]);
        expect(s!.raster.hasPartialAlpha()).toBe(false);
        for (const c of s!.raster.colours()) expect(allowed.has(c), `${s!.id} ${c}`).toBe(true);
        expect(s!.approval).toBe('candidate');
      }
    }
  });

  it('every one of the 34 hulls has a seat: inside its mask, off its kit anchors and its lamps, the same on every variant', () => {
    expect(hulls).toHaveLength(34);
    expect(seatedHulls().sort()).toEqual(hulls.map((h) => h.id).sort());
    for (const hull of hulls) {
      const seat = decalSeat(hull.id)!;
      const s = build.sprites.get(hull.sprite)!;
      expect(seat.sprite).toBe(hull.sprite);
      const bx = s.pivot[0] + seat.x;
      const by = s.pivot[1] + seat.y;
      expect(seatProblem(build, hull, bx, by, false, seat.size), hull.id).toBeNull();
      for (let y = by; y < by + seat.size; y++) for (let x = bx; x < bx + seat.size; x++) expect(s.raster.data[(y * s.raster.width + x) * 4 + 3], `${hull.id} ${x},${y}`).toBe(255);
      for (const [ax, ay] of kitAnchors(build, hull)) {
        const inside = ax >= seat.x - KIT_CLEAR && ax <= seat.x + seat.size + KIT_CLEAR && ay >= seat.y - KIT_CLEAR && ay <= seat.y + seat.size + KIT_CLEAR;
        expect(inside, `${hull.id} kit anchor ${ax},${ay}`).toBe(false);
      }
    }
  }, 30_000);

  it('the seat file is what the planner computes from the compiled hulls today', () => {
    const { file, errors } = planSeats(build);
    expect(errors).toEqual([]);
    expect(readFileSync(SEATS_PATH, 'utf8')).toBe(`${JSON.stringify(file, null, 2)}\n`);
  }, 60_000);

  it('a stamp paints only over the hull and gives each pixel its colour’s light slot', () => {
    const decal = build.sprites.get('decal.fleet')!.raster;
    const w = 12;
    const colour = new Uint8Array(w * w * 4);
    const light = new Uint8Array(w * w * 4);
    for (let i = 0; i < colour.length; i += 4) if ((i / 4) % w < 6) colour.set([0x9a, 0xa6, 0xb5, 255], i);
    const painted = stampDecal(colour, light, w, w, 1, 1, { data: decal.data, w: decal.width, h: decal.height });
    expect(painted).toBeGreaterThan(0);
    for (let i = 0; i < colour.length; i += 4) {
      if ((i / 4) % w >= 6) expect(colour[i + 3]).toBe(0);
      else if (light[i + 2] !== 0) expect(light[i + 2]).toBe(slotCode((colour[i]! << 16) | (colour[i + 1]! << 8) | colour[i + 2]!));
    }
  });
});

describe('monuments and icons', () => {
  const NEW = [...MONUMENTS.map((m) => m.sprite), 'icon.res.miner-pod.16', 'icon.res.bell-crate.16', 'icon.res.winter-stock.16', 'icon.res.relic-specimen.16'];

  it('pass the style gate, stay candidate, sit on atlas page 1 and have provenance', () => {
    const allowed = build.palette.allColours();
    const provenance = readFileSync(join(REPO_ROOT, 'art/provenance/m0-local-generation.json'), 'utf8');
    for (const id of NEW) {
      const s = build.sprites.get(id);
      expect(s, id).toBeDefined();
      expect(s!.raster.hasPartialAlpha(), id).toBe(false);
      for (const c of s!.raster.colours()) expect(allowed.has(c), `${id} ${c}`).toBe(true);
      expect(s!.approval).toBe('candidate');
      expect(build.pageOf(id), id).toBe(1);
      expect(provenance.includes(`"${id.split('.').slice(0, id.startsWith('icon.') ? 3 : 1).join('.')}.`), id).toBe(true);
      if (id.startsWith('monument.')) expect(Math.max(s!.raster.width, s!.raster.height)).toBeLessThanOrEqual(48);
    }
    expect(build.sprites.get('monument.collector')!.anchors.some((a) => a.id === 'stand')).toBe(true);
  });

  const meta = (id: string): SpriteMeta => {
    const s = build.sprites.get(id)!;
    return { size: [s.raster.width, s.raster.height], pivot: s.pivot, anchors: s.anchors };
  };
  const registry = (): Record<string, SpriteMeta> => Object.fromEntries([...build.sprites.keys()].filter((k) => k.startsWith('monument.') || k.startsWith('hull.')).map((k) => [k, meta(k)]));

  it('show beside the first claim as their flags are set, the Collector with the rarest hull clear of the rock', () => {
    const fresh = createNewGame(content);
    const home = { ...fresh, sectorId: 'sector.anchor.dock-nine' };
    expect(monumentsShown(content, home)).toEqual([]);
    const all = { ...home, flags: { ...home.flags, ...Object.fromEntries(MONUMENTS.map((m) => [m.unlockedBy, true])) }, hangar: [{ hullId: 'hull.union.worldbreaker' }] } as unknown as GameState;
    expect(rarestHull(content, all)).toBe('hull.union.worldbreaker');
    // The six as A1 lays them out: the shipped list (B1's founder's trophy, B2's five mastery monuments) places them
    // exactly where the art's own table does (the content's list emptied, so the table stands in).
    const artOnly = { ...content, cosmetics: { ...content.cosmetics, monuments: new Map() } } as typeof content;
    const table = monumentsShown(artOnly, all, registry());
    expect(table.map((m) => m.id)).toEqual(MONUMENTS.map((m) => m.id));
    const shown = monumentsShown(content, all, registry());
    expect([...shown].map((m) => [m.id, m.x, m.y]).sort()).toEqual([...table].map((m) => [m.id, m.x, m.y]).sort());
    const site = content.sectors.get('sector.anchor.dock-nine')!.claimSites.find((s) => s.id === 'site.anchor.first-claim')!;
    // Boxes of every monument (and the Collector's hull) clear of the rock's collision circle and of each other.
    const boxes = shown.flatMap((m) => {
      const p = meta(m.sprite);
      const box = { x0: m.x - p.pivot[0], y0: m.y - p.pivot[1], x1: m.x - p.pivot[0] + p.size[0], y1: m.y - p.pivot[1] + p.size[1], id: m.id };
      if (m.hull === null) return [box];
      const stand = p.anchors.find((a) => a.id === 'stand')!;
      const h = meta(m.hull);
      const [ox, oy] = hullOnStand(stand, h);
      const hx = m.x + ox - h.pivot[0];
      const hy = m.y + oy - h.pivot[1];
      expect(hy + h.size[1], 'the hull rests on the deck').toBe(m.y + stand.y);
      return [box, { x0: hx, y0: hy, x1: hx + h.size[0], y1: hy + h.size[1], id: `${m.id} hull` }];
    });
    for (const b of boxes) {
      const nx = Math.max(b.x0, Math.min(site.x, b.x1));
      const ny = Math.max(b.y0, Math.min(site.y, b.y1));
      expect(Math.hypot(nx - site.x, ny - site.y), `${b.id} clears the rock`).toBeGreaterThan(site.collisionRadius);
    }
    for (const a of boxes) for (const b of boxes) if (a.id < b.id && !(a.id.startsWith(b.id) || b.id.startsWith(a.id))) expect(a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1, `${a.id} and ${b.id} overlap`).toBe(false);
    expect(collectorPad(meta('monument.collector'), null)[0]).toBeGreaterThanOrEqual(COLLECTOR_PAD);
    expect(monumentsShown(content, { ...all, sectorId: 'sector.drift.freeport' })).toEqual([]);
  });
});

describe('party lights', () => {
  const party = DOCK_NINE_KIT.lamps.filter((l) => l.when === PARTY_MARK);
  it('burn on every Dock Nine lamp, every other chase lamp and a garland while the party is on, and go when Homecoming is done', () => {
    const own = DOCK_NINE_KIT.lamps.filter((l) => l.when === undefined);
    expect(party.length).toBeGreaterThan(partyLamps(own, DOCK_NINE_KIT.chases).length);
    for (const l of own) expect(party.some((p) => p.at[0] === l.at[0] && p.at[1] === l.at[1]), `a party light on ${l.at.join(',')}`).toBe(true);
    expect(party.length).toBeGreaterThan(20);
    for (const l of party) expect(l.unless).toBe(PARTY_OVER);
    const colours = new Set(Object.values(PALETTE_RAMPS).flat().map(rgb));
    for (const l of party) expect(colours.has(l.colour), hexOf(l.colour)).toBe(true);
    // Moving under normal motion, steady under Reduce motion.
    const lamp = party[0]!;
    const states = new Set([0, 0.3, 0.6, 0.9, 1.2, 1.5].map((t) => lampLit(lamp, t, false)));
    expect(states.size).toBe(2);
    expect([0, 0.3, 0.6, 0.9].every((t) => lampLit(lamp, t, true))).toBe(true);
  });
});

describe('render only', () => {
  it('reading the cosmetics, placing the monuments and repainting a look leave the game state as it was', () => {
    const fresh = createNewGame(content);
    const state = { ...fresh, sectorId: 'sector.anchor.dock-nine', livery: 'livery.founder', pilot: { ...fresh.pilot, decal: 'decal.explorer' }, flags: { ...fresh.flags, 'mastery.collector': true, 'mastery.fleet': true } } as unknown as GameState;
    const hash = (s: unknown): string => createHash('sha256').update(JSON.stringify(s)).digest('hex');
    const before = hash(state);
    const wear = cosmeticsLook(content, state);
    monumentsShown(content, state, registry2());
    rarestHull(content, state);
    const hull = hulls.find((h) => h.id === state.hullId)!;
    const base = build.sprites.get(hull.sprite)!;
    const out = repaint(base.raster.data, null, liveryTable(wear.swaps));
    const seat = decalSeat(state.hullId)!;
    const decal = build.sprites.get(decalCutSprite(wear.decalSprite!, seat.size))!.raster;
    stampDecal(out.colour, null, base.raster.width, base.raster.height, base.pivot[0] + seat.x, base.pivot[1] + seat.y, { data: decal.data, w: decal.width, h: decal.height });
    expect(hash(state)).toBe(before);
  });
  const registry2 = (): Record<string, SpriteMeta> => Object.fromEntries([...build.sprites.entries()].filter(([k]) => k.startsWith('monument.')).map(([k, s]) => [k, { size: [s.raster.width, s.raster.height], pivot: s.pivot, anchors: s.anchors }]));
});
