import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { targetInfo, type TargetView } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import type { AssetRegistry, RegistryImage } from '../../src/render/asset-registry.ts';
import { coverScale } from '../../src/ui/dock-backdrop.ts';
import { IllustrationBook, speakerSpecies } from '../../src/ui/illustrations.ts';
import { bespokeProvenance, buildArt } from '../../tools/art/lib/build.ts';
import { rawContent } from '../integration/helpers.ts';

/** M6-ART-WORLD: dock backdrops, item art, species plates and glyph fonts, from content to the compiled registry to the screens' lookups. */

const content = bundledContent();
const ill = content.illustrations;
type RawIll = { dockBackdrops: { station: string; scene: string }[]; items: { resource: string; art: string }[]; plates: { species: string; plate: string }[]; fonts: Record<string, unknown>[] };

describe('content/illustrations.json', () => {
  it('gives every station a dock backdrop, every resource an illustration and every people a plate (PIP is a ship, not a people to draw)', () => {
    // Chapter 7's painted art waits for an owner budget (docs/design/campaign-ch7-8-2026-12.md §3.4, optional items):
    // these stations dock without a backdrop and these goods show their plain icon, exactly these and no others.
    const UNPAINTED_STATIONS = ['station.red-meridian.charter-ring', 'station.red-meridian.den'];
    const UNPAINTED_GOODS = ['resource.tungsten-ore', 'resource.armour-tile', 'resource.capital-section', 'resource.lantern-pod'];
    const stations = [...content.sectors.values()].flatMap((s) => s.stations.map((st) => st.id));
    // M8-WORLD-TERMINUS: Gatewatch's backdrop and the two Terminus items are optional owner-budget art (plan
    // docs/design/campaign-ch7-8-2026-12.md §3.4: no backdrop and the plain icon until a batch is approved). Exactly
    // these wait; anything else without art still fails.
    // M8-ENDGAME C2: the side quests' two goods (plan docs/design/endgame-side-quests-2026-12.md §3.9, §3.12: their icons are
    // A1's art) show the plain icon until that art lands.
    const AWAITING_BUDGET = { stations: ['station.terminus.gatewatch'], resources: ['resource.exotic-matter', 'resource.phase-matrix'], sideQuest: ['resource.winter-stock', 'resource.relic-specimen'] };
    expect(stations.filter((s) => !ill.dockBackdrops.has(s))).toEqual([...UNPAINTED_STATIONS, ...AWAITING_BUDGET.stations]);
    // M8-SIDE-EARLY-1: the early side quests' cargo (Agnes Tull's lifepod, Vess's bell crates) shows its plain icon, as
    // the Lantern Row lifepod does; no painted item is planned for either (plan §3.1, §3.6).
    const QUEST_CARGO = ['resource.miner-pod', 'resource.bell-crate'];
    // In content order: C1's two goods were appended before C2's (the C1 and C2 merge).
    expect([...content.resources.keys()].filter((r) => !ill.items.has(r))).toEqual([...UNPAINTED_GOODS, ...AWAITING_BUDGET.resources, ...QUEST_CARGO, ...AWAITING_BUDGET.sideQuest]);
    const peoples = [...content.species.values()].filter((s) => s.form === 'people' && s.id !== 'species.ship-ai').map((s) => s.id);
    expect(peoples.filter((s) => !ill.plates.has(s))).toEqual([]);
    expect(ill.plates.size).toBe(12);
    expect(ill.fonts.map((f) => [f.font, f.language, f.vault])).toEqual([
      ['font.clicktrade', 'language.clicktrade', null],
      ['font.vault-glyphs', null, 'vault.nacre.silent'],
    ]);
  });

  it('names only stations and vaults that exist in the full content (the loader skips ones a dormant system leaves out)', () => {
    const raw = rawContent() as unknown as { illustrations: RawIll; sectors: { sectors: { stations?: { id: string }[] }[] }; vaults: { vaults: { id: string }[] } };
    const stations = new Set(raw.sectors.sectors.flatMap((s) => (s.stations ?? []).map((st) => st.id)));
    expect(raw.illustrations.dockBackdrops.filter((d) => !stations.has(d.station))).toEqual([]);
    const vaults = new Set(raw.vaults.vaults.map((v) => v.id));
    expect(raw.illustrations.fonts.filter((f) => typeof f['vault'] === 'string' && !vaults.has(f['vault'] as string))).toEqual([]);
    const withExtra = rawContent() as ReturnType<typeof rawContent> & { illustrations: RawIll };
    withExtra.illustrations.dockBackdrops.push({ station: 'station.nowhere.dock', scene: 'scene.dock.nowhere' });
    expect(loadContent(withExtra).illustrations.dockBackdrops.has('station.nowhere.dock')).toBe(false);
  });

  it('refuses unknown resources, a plate for a creature, a font for both a language and a vault, and duplicates', () => {
    const raw = rawContent() as ReturnType<typeof rawContent> & { illustrations: RawIll };
    raw.illustrations.items.push({ resource: 'resource.unobtainium', art: 'item.unobtainium' });
    raw.illustrations.plates.push({ species: 'species.shardling', plate: 'plate.shardling' });
    raw.illustrations.plates.push({ species: 'species.human', plate: 'plate.human-again' });
    raw.illustrations.fonts.push({ font: 'font.both', family: 'Beltborn Both', language: 'language.clicktrade', vault: 'vault.nacre.silent' });
    expect(() => loadContent(raw)).toThrow(/no resource resource\.unobtainium[\s\S]*species\.shardling is not a people[\s\S]*species\.human is listed twice[\s\S]*font\.both: writes either a language or a vault/);
    const bad = rawContent() as ReturnType<typeof rawContent> & { illustrations: RawIll };
    bad.illustrations.items[0]!.art = 'portrait.nope';
    expect(() => loadContent(bad)).toThrow(/illustrations\.json/);
  });

  it('is optional: without the file nothing is drawn and nothing breaks', () => {
    const { illustrations: _omit, ...raw } = rawContent();
    void _omit;
    const c = loadContent(raw);
    expect([c.illustrations.dockBackdrops.size, c.illustrations.items.size, c.illustrations.plates.size, c.illustrations.fonts.length]).toEqual([0, 0, 0, 0]);
  });
});

describe('the compiled art (art:compile)', () => {
  const build = buildArt();
  const registry = build.json.get('registry.json') as AssetRegistry;

  it('compiles every mapped backdrop, item, plate and font with its size, a provenance record and candidate approval', () => {
    expect(build.errors).toEqual([]);
    // The Ninth's tuning room is drawn by a tracked script (M7-SANCTUM-01, tools/art/lib/scene-ninth.ts), not PixelLab.
    const SCRIPTED = new Set(['scene.dock.ninth']);
    const check = (set: Readonly<Record<string, RegistryImage>> | undefined, id: string, w: number, h: number, dir: string): void => {
      const img = set?.[id];
      expect(img, id).toBeDefined();
      const scripted = SCRIPTED.has(id);
      expect([img!.width, img!.height, img!.file, img!.source, img!.approval], id).toEqual([w, h, `${dir}/${id}.png`, scripted ? 'script' : 'pixellab', 'candidate']);
      expect(bespokeProvenance(id), id).toMatchObject({ approval: 'candidate' });
      expect(existsSync(`art/pixellab/raw/${id}`), id).toBe(!scripted);
    };
    for (const id of ill.dockBackdrops.values()) check(registry.scenes, id, 480, 270, 'scenes');
    for (const id of ill.items.values()) check(registry.items, id, 64, 64, 'items');
    for (const id of ill.plates.values()) check(registry.plates, id, 128, 128, 'plates');
    for (const f of ill.fonts) {
      const font = registry.fonts?.[f.font];
      expect(font, f.font).toMatchObject({ file: `fonts/${f.font}.ttf`, source: 'pixellab', approval: 'candidate' });
      expect(build.files.get(`fonts/${f.font}.ttf`)?.length, f.font).toBe(font!.bytes);
      expect(readFileSync(`art/pixellab/clean/${f.font}.ttf`).subarray(0, 4)).toEqual(Buffer.from([0, 1, 0, 0]));
    }
  });

  it('keeps the style gates: items and plates hard-alpha with a transparent background and at most 32 colours, backdrops opaque', () => {
    const images = [...build.images.entries()];
    for (const [file, r] of images.filter(([f]) => f.startsWith('items/') || f.startsWith('plates/'))) {
      expect(r.hasPartialAlpha(), file).toBe(false);
      expect(r.colours().size, file).toBeLessThanOrEqual(32);
    }
    for (const [file, r] of images.filter(([f]) => f.startsWith('scenes/scene.dock.'))) {
      let clear = 0;
      for (let i = 3; i < r.data.length; i += 4) if (r.data[i] !== 255) clear++;
      expect(clear, file).toBe(0);
    }
  });

  it('resolves what each screen shows: the docked station\'s backdrop, an item\'s and a people\'s art, the fonts', () => {
    const book = new IllustrationBook(ill, registry);
    expect(book.backdrop('station.anchor.dock-nine')).toEqual({ id: 'scene.dock.dock-nine', src: 'assets/scenes/scene.dock.dock-nine.png', width: 480, height: 270 });
    expect(book.backdrop(null)).toBeNull();
    expect(book.item('resource.ferrite-ore')?.src).toBe('assets/items/item.ferrite-ore.png');
    expect(book.plate('species.glubbi')?.src).toBe('assets/plates/plate.glubbi.png');
    expect(book.plate('species.shardling')).toBeNull();
    expect(book.speechFont('species.klykk')).toEqual({ id: 'font.clicktrade', family: 'Beltborn Clicktrade', src: 'assets/fonts/font.clicktrade.ttf' });
    expect(book.speechFont('species.human')).toBeNull();
    expect(book.languageFont('language.clicktrade')?.id).toBe('font.clicktrade');
    expect(book.vaultFont('vault.nacre.silent')?.family).toBe('Beltborn Vault Glyphs');
    expect(book.fonts().map((f) => f.id)).toEqual(['font.clicktrade', 'font.vault-glyphs']);
  });
});

describe('illustration lookups', () => {
  const img = (file: string): RegistryImage => ({ file, width: 64, height: 64, source: 'pixellab', approval: 'candidate', hash: 'x' });

  it('falls back to nothing when the art is missing or its path leaves the asset directory', () => {
    const book = new IllustrationBook(ill, { scenes: {}, items: { 'item.ferrite-ore': img('https://example.invalid/x.png'), 'item.silicate': img('../x.png') } });
    expect(book.backdrop('station.anchor.dock-nine')).toBeNull();
    expect(book.item('resource.ferrite-ore')).toBeNull();
    expect(book.item('resource.silicate')).toBeNull();
    expect(book.speechFont('species.klykk')).toBeNull();
    expect(new IllustrationBook(undefined, undefined).fonts()).toEqual([]);
  });

  it('reads a speaker\'s people from their portrait id', () => {
    expect(speakerSpecies('portrait.klykk.brrk')).toBe('species.klykk');
    expect(speakerSpecies(null)).toBeNull();
    expect(speakerSpecies('nonsense')).toBeNull();
    const brrk = content.portraits.get('Brrk-of-Seven');
    expect(speakerSpecies(brrk?.portrait ?? null)).toBe('species.klykk');
  });

  it('covers the station body at whole device pixels per art pixel', () => {
    expect(coverScale(844, 300, { width: 480, height: 270 }, 1)).toEqual({ scale: 2, width: 960, height: 540 });
    expect(coverScale(844, 300, { width: 480, height: 270 }, 3)).toEqual({ scale: 6, width: 960, height: 540 });
    expect(coverScale(1600, 800, { width: 480, height: 270 }, 2)).toEqual({ scale: 7, width: 1680, height: 945 });
    expect(coverScale(100, 50, { width: 480, height: 270 }, 1).scale).toBe(1);
    expect(coverScale(844, 300, { width: 480, height: 270 }, Number.NaN).scale).toBe(2);
  });

  it('passes a vault console\'s glyph to the info panel, and nothing for other targets', () => {
    const base: TargetView = { id: 'vault.nacre.silent.console.north', kind: 'console', name: 'North console', detail: 'Silent Vault · glyph Root', sprite: null, status: [], distance: 0, x: 0, y: 0, radius: 16, action: { kind: 'none' } as TargetView['action'] };
    expect(targetInfo({ ...base, glyph: { word: 'Root', vault: 'vault.nacre.silent' } }).glyph).toEqual({ word: 'Root', vault: 'vault.nacre.silent' });
    expect(targetInfo(base).glyph).toBeNull();
  });
});
