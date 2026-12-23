import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import type { PortraitDef } from '../../src/domain/content-types.ts';
import type { RegistryImage } from '../../src/render/asset-registry.ts';
import { faceCrop, PortraitBook, SMALL_PORTRAIT } from '../../src/ui/portraits.ts';
import { bespokeProvenance, buildArt, SCRIPT_PORTRAITS } from '../../tools/art/lib/build.ts';
import { rawContent } from '../integration/helpers.ts';

type RawNode = { speaker: string; expression?: string };
type RawDialogue = { id: string; nodes: Record<string, RawNode> };
type RawPortraits = { speakers: ({ speaker: string; portrait: string; expressions: string[]; face: [number, number]; talk?: Record<string, string[]> } | { speaker: string; portrait: null; reason: string })[]; pilots: { portrait: string; expressions: string[]; face: [number, number] }[] };

const dialogueFiles = readdirSync('content/dialogues').filter((f) => f.endsWith('.json')).sort();
const dialogues = dialogueFiles.map((f) => JSON.parse(readFileSync(`content/dialogues/${f}`, 'utf8')) as RawDialogue);
const mapping = JSON.parse(readFileSync('content/portraits.json', 'utf8')) as RawPortraits;
const CLEAN = 'art/pixellab/clean';
/** A face is a cleaned PixelLab file, or (M8-WORLD-TERMINUS: Archivist-7, a machine panel) drawn by a script the art build runs. */
const scripted = (portrait: string): boolean => Object.hasOwn(SCRIPT_PORTRAITS, portrait);
let built: ReturnType<typeof buildArt> | null = null;
const art = (): ReturnType<typeof buildArt> => (built ??= buildArt());
const hasFace = (portrait: string, id: string): boolean => (scripted(portrait) ? art().images.has(`portraits/${id}.png`) : existsSync(`${CLEAN}/${id}.png`));

describe('speaker → portrait mapping (content/portraits.json)', () => {
  it('gives every speaker in every dialogue a portrait, or an intentional "no portrait" with a reason', () => {
    const bySpeaker = new Map(mapping.speakers.map((s) => [s.speaker, s]));
    const missing: string[] = [];
    for (const [i, d] of dialogues.entries()) {
      for (const [node, n] of Object.entries(d.nodes)) {
        const entry = bySpeaker.get(n.speaker);
        if (!entry) missing.push(`${dialogueFiles[i]}/${node}: ${n.speaker}`);
        else if (entry.portrait === null) expect(entry.reason.length, n.speaker).toBeGreaterThan(0);
      }
    }
    expect(missing).toEqual([]);
  });

  it('points only at portraits that exist in art/pixellab/clean (or drawn by a listed script), each with a provenance record', { timeout: 60_000 }, () => {
    expect(Object.keys(SCRIPT_PORTRAITS)).toEqual(['portrait.ship-ai.archivist-7']);
    for (const s of mapping.speakers) {
      if (s.portrait === null) continue;
      expect(s.expressions[0], s.speaker).toBe('neutral');
      for (const e of s.expressions) {
        const id = `${s.portrait}.${e}`;
        expect(hasFace(s.portrait, id), `${s.speaker}: ${id}.png`).toBe(true);
        expect(bespokeProvenance(id)?.approval, `${id} provenance`).toBe('candidate');
      }
    }
  });

  it('uses every cleaned portrait (no orphan faces)', () => {
    const mapped = new Set([
      ...mapping.speakers.flatMap((s) => (s.portrait === null ? [] : s.expressions.map((e) => `${s.portrait}.${e}`))),
      // Speaking frames (M7-WORLD-SPEAK-01) are mapped through `talk`.
      ...mapping.speakers.flatMap((s) => (s.portrait === null ? [] : Object.entries(s.talk ?? {}).flatMap(([e, frames]) => frames.map((f) => `${s.portrait}.${e}.${f}`)))), ...mapping.pilots.flatMap((p) => p.expressions.map((e) => `${p.portrait}.${e}`))]);
    const clean = readdirSync(CLEAN).filter((f) => f.startsWith('portrait.')).map((f) => f.replace(/\.png$/, ''));
    expect(clean.filter((id) => !mapped.has(id))).toEqual([]);
  });

  it('maps only speakers someone hears (a dialogue, a sanctum keeper, a sigil pointer), or an explicit list ready for content not written yet', () => {
    // M7-ART-01b (owner: into the game, 2026-12-07): the Chantry priest and Mox are mapped under working names before
    // any content uses them. They are listed here by name so a new unheard speaker still fails this test.
    // M8-WORLD-TERMINUS: Archivist-7's face is drawn before its contact and lines (T6 of the chapter 7-8 plan).
    // Archivist-7 left this list when chapter 8 gave them lines (M8-CAMPAIGN T6b).
    const READY_FOR_UPCOMING_CONTENT = ['Chantry priest', 'Mox'];
    const content = bundledContent();
    const heard = new Set<string>();
    for (const d of content.dialogues.values()) for (const n of Object.values(d.nodes)) heard.add(n.speaker);
    for (const sector of content.sectors.values()) for (const st of sector.stations) if (st.sanctum) heard.add(st.sanctum.keeper);
    for (const p of content.sigils.pointers) heard.add(p.speaker);
    const unheard = mapping.speakers.map((s) => s.speaker).filter((s) => !heard.has(s));
    expect(unheard.sort()).toEqual([...READY_FOR_UPCOMING_CONTENT].sort());
    for (const s of READY_FOR_UPCOMING_CONTENT) expect(mapping.speakers.find((x) => x.speaker === s)?.portrait, s).toBeTruthy();
    // The sanctum keeper's face shows on the Keeper tab; the broker's line is still a text note in the Workshop.
    expect(mapping.speakers.find((s) => s.speaker === 'Held-Chord')?.portrait).toBe('portrait.quor.held-chord');
    expect(mapping.speakers.find((s) => s.speaker === 'Freeport broker')?.portrait).toBe('portrait.human.freeport-broker');
  });

  it('lists the twenty player pilot portraits (M6-ART-PILOT, 01-12 and addendum B 13-20) apart from the speakers, each cleaned, candidate and with a face inside the image', () => {
    expect(mapping.pilots.map((p) => p.portrait)).toEqual(Array.from({ length: 20 }, (_, i) => `portrait.pilot.${String(i + 1).padStart(2, '0')}`));
    for (const p of mapping.pilots) {
      expect(p.expressions, p.portrait).toEqual(['neutral']);
      expect(existsSync(`${CLEAN}/${p.portrait}.neutral.png`), p.portrait).toBe(true);
      expect(bespokeProvenance(`${p.portrait}.neutral`)?.approval, p.portrait).toBe('candidate');
      expect(faceCrop({ width: 96, height: 112, face: p.face }).y, p.portrait).toBeLessThan(40);
    }
    // The player is not a dialogue speaker.
    expect(mapping.speakers.some((s) => s.portrait?.startsWith('portrait.pilot.'))).toBe(false);
    const dup = rawContent() as ReturnType<typeof rawContent> & { portraits: RawPortraits };
    dup.portraits.pilots.push({ ...dup.portraits.pilots[0]! });
    expect(() => loadContent(dup)).toThrow(/pilot portrait\.pilot\.01 is listed twice/);
  });

  it('tags expressions only from the speaker\'s own set, and tags some in every story chapter cast', () => {
    const content = bundledContent();
    let tagged = 0;
    for (const d of content.dialogues.values())
      for (const n of Object.values(d.nodes)) {
        if (n.expression === null) continue;
        tagged++;
        expect(content.portraits.get(n.speaker)!.expressions, `${d.id} ${n.speaker}`).toContain(n.expression);
      }
    expect(tagged).toBeGreaterThan(10);
  });

  it('maps speaking frames (M7-WORLD-SPEAK-01 to -03) for every speaker with voice clips, each cleaned with a candidate provenance record', { timeout: 60_000 }, () => {
    const talking = mapping.speakers.filter((s) => s.portrait !== null && s.talk !== undefined).map((s) => s.speaker);
    // Archivist-7 (M8-WORLD-TERMINUS): its grille lights as it speaks, drawn by the same script as its face.
    expect(talking.sort()).toEqual([
      'Archivist-7', 'Auntie Ool', 'Brrk-of-Seven', 'Captain Kade', 'Director Sable Rook', 'Dory Kask', 'Dr. Lian Quill', 'Ink-in-a-Cup', 'Inspector Ilse Varga', 'Ivo Serrat', 'Mara Venn', 'Nim', 'Oriel Banda',
      'PIP', 'Pell Achterberg', 'Prism-Under-Rain', 'Rill', 'Sorrel Vane', 'Tave', 'Tikk-of-Two', 'Tuesday', 'Vess Nine', 'Zekk-of-Nine',
    ]);
    // M7-WORLD-SPEAK-03: the four still faces are heard as text only (Held-Chord, the Freeport broker) or have no lines yet.
    const still = mapping.speakers.filter((s) => s.portrait !== null && s.talk === undefined).map((s) => s.speaker);
    expect(still.sort()).toEqual(['Chantry priest', 'Freeport broker', 'Held-Chord', 'Mox']);
    for (const s of mapping.speakers) {
      if (s.portrait === null || !s.talk) continue;
      // Every expression of each talking speaker has its cycle (half open, open).
      expect(Object.keys(s.talk).sort(), s.speaker).toEqual([...s.expressions].sort());
      for (const [e, frames] of Object.entries(s.talk)) {
        expect(frames, `${s.speaker} ${e}`).toEqual(['talk1', 'talk2']);
        for (const f of frames) {
          const id = `${s.portrait}.${e}.${f}`;
          expect(hasFace(s.portrait, id), id).toBe(true);
          expect(bespokeProvenance(id)?.approval, `${id} provenance`).toBe('candidate');
        }
      }
    }
    expect(bundledContent().portraits.get('Mara Venn')!.talk['neutral']).toEqual(['talk1', 'talk2']);
    expect(bundledContent().portraits.get('Tikk-of-Two')!.talk['exasperated']).toEqual(['talk1', 'talk2']);
    expect(bundledContent().portraits.get('Dory Kask')!.talk['wry']).toEqual(['talk1', 'talk2']);
    expect(bundledContent().portraits.get('Held-Chord')!.talk).toEqual({});
  });

  it('rejects talk frames for an expression the speaker lacks, a repeated frame and a bad frame name', () => {
    const raw = rawContent() as ReturnType<typeof rawContent> & { portraits: RawPortraits };
    const mara = raw.portraits.speakers.find((s) => s.speaker === 'Mara Venn') as { talk: Record<string, string[]> };
    mara.talk = { furious: ['talk1'], neutral: ['talk1', 'talk1'] };
    expect(() => loadContent(raw)).toThrow(/Mara Venn has talk frames for "furious"[\s\S]*Mara Venn lists a "neutral" talk frame twice/);
    const bad = rawContent() as ReturnType<typeof rawContent> & { portraits: RawPortraits };
    (bad.portraits.speakers.find((s) => s.speaker === 'Mara Venn') as { talk: Record<string, string[]> }).talk = { neutral: ['open'] };
    expect(() => loadContent(bad)).toThrow();
  });

  it('rejects a speaker with no entry, an unknown expression, a duplicate and a bad portrait id', () => {
    const raw = rawContent() as ReturnType<typeof rawContent> & { portraits: RawPortraits };
    const ds = raw.dialogues as RawDialogue[];
    ds[0]!.nodes[Object.keys(ds[0]!.nodes)[0]!]!.speaker = 'Nobody Known';
    const pip = ds.find((d) => d.id === 'dialogue.pip.next-steps')!;
    pip.nodes['report']!.expression = 'furious';
    raw.portraits.speakers.push({ speaker: 'PIP', portrait: null, reason: 'twice' });
    expect(() => loadContent(raw)).toThrow(/PIP is listed twice[\s\S]*speaker "Nobody Known" has no entry[\s\S]*PIP has no "furious" portrait/);
    const bad = rawContent() as ReturnType<typeof rawContent> & { portraits: RawPortraits };
    (bad.portraits.speakers[0] as { portrait: string }).portrait = 'pip';
    expect(() => loadContent(bad)).toThrow();
    const noNeutral = rawContent() as ReturnType<typeof rawContent> & { portraits: RawPortraits };
    (noNeutral.portraits.speakers[0] as { expressions: string[] }).expressions = ['pleased', 'neutral'];
    expect(() => loadContent(noNeutral)).toThrow(/must list "neutral" first/);
  });
});

describe('compiled portraits and scenes', () => {
  const build = art();
  const registry = build.json.get('registry.json') as { portraits: Record<string, RegistryImage>; scenes: Record<string, RegistryImage> };

  it('lists every cleaned portrait at 96x112 with alpha, and every scene at 480x270 opaque, as PixelLab candidates (the Ninth and Archivist-7 drawn by script)', () => {
    expect(build.errors).toEqual([]);
    const portraits = Object.entries(registry.portraits);
    // 109 faces and 146 speaking frames, two per expression: 24 for Mara, Brrk and PIP (M7-WORLD-SPEAK-01), 36 for Kade,
    // Ivo, Sorrel, Tikk and Quill (M7-WORLD-SPEAK-02), 86 for the other fourteen speakers with voice clips (-03).
    // M8-WORLD-TERMINUS: + Archivist-7's two faces and four speaking frames, drawn by tools/art/lib/machine-portrait.ts.
    expect(portraits.length).toBe(255 + 6);
    expect(portraits.filter(([id]) => id.endsWith('.talk1') || id.endsWith('.talk2')).length).toBe(146 + 4);
    expect(portraits.filter(([, p]) => p.source === 'script').map(([id]) => id).sort()).toEqual(['answering', 'answering.talk1', 'answering.talk2', 'neutral', 'neutral.talk1', 'neutral.talk2'].map((e) => `portrait.ship-ai.archivist-7.${e}`));
    for (const [id, p] of portraits) {
      expect(p, id).toMatchObject({ file: `portraits/${id}.png`, width: 96, height: 112, source: id.startsWith('portrait.ship-ai.archivist-7.') ? 'script' : 'pixellab', approval: 'candidate' });
      const raster = build.images.get(p.file)!;
      expect(raster.hasPartialAlpha(), id).toBe(false);
    }
    // M7-INTRO-MONTAGE-2: the montage paintings, each with its motion layers (`<id>.cut.*`, `<id>.tint.*`; checked in
    // tests/unit/painted-motion.test.ts), which are not whole scenes.
    const motion = (id: string): boolean => /\.(cut|tint)\./.test(id);
    expect(Object.keys(registry.scenes).filter((id) => !motion(id)).sort()).toEqual([...['crossing-customs', 'crown-watch', 'dock-nine', 'farwatch-lab', 'foundry-exchange', 'freeport', 'helix-gate', 'ninth', 'procession-watch'].map((n) => `scene.dock.${n}`), 'scene.intro.01-reach', 'scene.intro.02-meridian', 'scene.intro.03-rim', 'scene.intro.04-transit', 'scene.intro.05-void', 'scene.intro.h1-homeworld', 'scene.intro.h2-workshops', 'scene.intro.h3-contact', 'scene.intro.h4-neighbours', 'scene.title.keyart']);
    expect(Object.keys(registry.scenes).filter(motion).every((id) => /^scene\.intro\.h[1-4]-[a-z]+\.(cut|tint)\.[a-z-]+$/.test(id))).toBe(true);
    for (const [id, s] of Object.entries(registry.scenes)) {
      if (motion(id)) continue;
      // M7-SANCTUM-01: the Ninth's tuning room is drawn by tools/art/lib/scene-ninth.ts.
      expect(s, id).toMatchObject({ file: `scenes/${id}.png`, width: 480, height: 270, source: id === 'scene.dock.ninth' ? 'script' : 'pixellab', approval: 'candidate' });
      const raster = build.images.get(s.file)!;
      for (let i = 3; i < raster.data.length; i += 4) if (raster.data[i] !== 255) throw new Error(`${id}: pixel ${(i - 3) / 4} is not opaque`);
    }
  });

  it('copies pixels exactly (the compiled image hashes like the cleaned file)', () => {
    for (const id of ['portrait.ship-ai.pip.neutral', 'scene.intro.03-rim']) expect(build.hashes[id]).toBe(registry[id.startsWith('scene.') ? 'scenes' : 'portraits'][id]!.hash);
  });
});

describe('PortraitBook', () => {
  const defs = new Map<string, PortraitDef>([
    ['PIP', { speaker: 'PIP', portrait: 'portrait.ship-ai.pip', expressions: ['neutral', 'pleased', 'alarmed'], face: [48, 34], reason: null, talk: { neutral: ['talk1', 'talk2'], pleased: ['talk1', 'talk2'] } }],
    ['Station', { speaker: 'Station', portrait: null, expressions: [], face: null, reason: 'a dock voice', talk: {} }],
  ]);
  const img = (file: string): RegistryImage => ({ file, width: 96, height: 112, source: 'pixellab', approval: 'candidate', hash: 'x' });
  const book = new PortraitBook(defs, {
    'portrait.ship-ai.pip.neutral.talk1': img('portraits/portrait.ship-ai.pip.neutral.talk1.png'),
    'portrait.ship-ai.pip.neutral.talk2': img('portraits/portrait.ship-ai.pip.neutral.talk2.png'),
    // A talk frame of another size would jump the bust: left out.
    'portrait.ship-ai.pip.pleased.talk1': { ...img('portraits/portrait.ship-ai.pip.pleased.talk1.png'), width: 64 },
    'portrait.ship-ai.pip.neutral': img('portraits/portrait.ship-ai.pip.neutral.png'), 'portrait.ship-ai.pip.pleased': img('portraits/portrait.ship-ai.pip.pleased.png'), 'portrait.ship-ai.pip.alarmed': img('https://example.invalid/x.png') });

  it('shows the asked-for expression and falls back to neutral', () => {
    expect(book.art('PIP', 'pleased')).toMatchObject({ id: 'portrait.ship-ai.pip.pleased', src: 'assets/portraits/portrait.ship-ai.pip.pleased.png', expression: 'pleased' });
    expect(book.art('PIP')?.id).toBe('portrait.ship-ai.pip.neutral');
    expect(book.art('PIP', 'thinking')?.id).toBe('portrait.ship-ai.pip.neutral');
    // A registry path that leaves the asset directory is never loaded.
    expect(book.art('PIP', 'alarmed')?.id).toBe('portrait.ship-ai.pip.neutral');
  });

  it('lists the shown expression\'s speaking frames in cycle order, only those the build has (M7-WORLD-SPEAK-01)', () => {
    expect(book.art('PIP')!.talk).toEqual([
      { id: 'portrait.ship-ai.pip.neutral.talk1', src: 'assets/portraits/portrait.ship-ai.pip.neutral.talk1.png' },
      { id: 'portrait.ship-ai.pip.neutral.talk2', src: 'assets/portraits/portrait.ship-ai.pip.neutral.talk2.png' },
    ]);
    // pleased's talk2 is missing and its talk1 is the wrong size: the face stays still.
    expect(book.art('PIP', 'pleased')!.talk).toEqual([]);
    // An expression falling back to neutral talks with neutral's frames.
    expect(book.art('PIP', 'thinking')!.talk.map((t) => t.id)).toEqual(['portrait.ship-ai.pip.neutral.talk1', 'portrait.ship-ai.pip.neutral.talk2']);
  });

  it('has no face for unmapped speakers or "no portrait" voices, and says why', () => {
    expect(book.art('Somebody')).toBeNull();
    expect(book.art('Station')).toBeNull();
    expect(book.reason('Station')).toBe('a dock voice');
    expect(new PortraitBook(defs, undefined).art('PIP')).toBeNull();
  });

  it('crops a whole-pixel square around the face, kept inside the image', () => {
    expect(faceCrop({ width: 96, height: 112, face: [48, 34] })).toEqual({ x: 24, y: 10 });
    expect(faceCrop({ width: 96, height: 112, face: [2, 2] })).toEqual({ x: 0, y: 0 });
    expect(faceCrop({ width: 96, height: 112, face: [95, 111] })).toEqual({ x: 96 - SMALL_PORTRAIT, y: 112 - SMALL_PORTRAIT });
    // The mapped faces give crops that show a face, not a collar: inside the top two thirds.
    for (const p of bundledContent().portraits.values()) if (p.face) expect(faceCrop({ width: 96, height: 112, face: p.face }).y, p.speaker).toBeLessThan(40);
  });
});
