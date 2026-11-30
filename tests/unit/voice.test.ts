import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { audioManifest } from '../../src/audio/manifest.ts';
import { voiceFile } from '../../src/audio/voices.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { buildAudio, contentVoices, readVoiceIndex, VOICE_PROVENANCE } from '../../tools/audio/build.ts';
import { band, crush, limit, peak, rng, seedOf, stutters, translate, type Preset } from '../../tools/voice/chain.ts';
import { readRecipes, spokenWithin, words } from '../../tools/voice/recipes.ts';
import { rawContent } from '../integration/helpers.ts';

const content = bundledContent();
const recipes = readRecipes();
const index = new Map(readVoiceIndex().map((e) => [e.id, e]));

describe('translator voices: recipes, content and clips agree (M5-VOICE-01)', () => {
  it('every recipe line is a dialogue line that names it, and every voiced line has a recipe', () => {
    expect(recipes.lines.length).toBeGreaterThanOrEqual(10);
    for (const l of recipes.lines) {
      const node = content.dialogues.get(l.dialogue)?.nodes[l.node];
      expect(node, `${l.id}: ${l.dialogue}/${l.node}`).toBeDefined();
      expect(node!.voice, l.id).toBe(l.id);
    }
    const recipeIds = new Set(recipes.lines.map((l) => l.id));
    for (const [voice, where] of contentVoices()) expect(recipeIds.has(voice), `${where} names ${voice}, which has no recipe`).toBe(true);
  });

  it('every clip exists, is unchanged since it was measured, and is covered by the batch provenance record', () => {
    const provenance = readFileSync(`audio/provenance/${VOICE_PROVENANCE}`, 'utf8');
    expect(provenance).toMatch(/^- Approval: candidate\b/m);
    expect(provenance).toMatch(/not a person's voice/i);
    for (const l of recipes.lines) {
      const e = index.get(l.id);
      expect(e, `${l.id} is not in audio/voice/clean/index.json`).toBeDefined();
      const path = `audio/voice/clean/${e!.file}`;
      expect(existsSync(path), path).toBe(true);
      expect(createHash('sha256').update(readFileSync(path)).digest('hex'), path).toBe(e!.sha256);
      expect(provenance.includes(`\`${l.id}\``), `${l.id} provenance`).toBe(true);
      expect(voiceFile(l.id)).toBe(`voice/${e!.file}`);
    }
    // The build ships exactly these, with no errors.
    const build = buildAudio();
    expect(build.errors).toEqual([]);
    for (const l of recipes.lines) expect(build.files.has(`audio/${voiceFile(l.id)}`), l.id).toBe(true);
  });

  it('clips are small mono files at the dialogue loudness, under the true-peak ceiling', () => {
    for (const e of index.values()) {
      expect(e.seconds, e.id).toBeGreaterThan(2);
      expect(e.seconds, e.id).toBeLessThan(30);
      expect(e.bytes, e.id).toBeLessThan(200 * 1024);
      expect(e.truePeakDb, e.id).toBeLessThanOrEqual(recipes.loudness.truePeakDb);
      expect(Math.abs(e.lufs! - recipes.loudness.lufs), e.id).toBeLessThanOrEqual(1);
    }
  });

  it('the voice never says words the subtitle does not show (lines marked exact)', () => {
    const exact = recipes.lines.filter((l) => l.subtitle === 'exact');
    expect(exact.length).toBeGreaterThan(6);
    for (const l of exact) {
      const node = content.dialogues.get(l.dialogue)!.nodes[l.node]!;
      const spoken = l.segments.flatMap((s) => ('say' in s ? words(s.say) : []));
      expect(spokenWithin(spoken, words(node.text)), `${l.id} says "${spoken.join(' ')}"`).toBe(true);
    }
    // Garbled lines are only the broken and booting translator, and they say so on screen.
    for (const l of recipes.lines.filter((x) => x.subtitle === 'garble')) {
      const node = content.dialogues.get(l.dialogue)!.nodes[l.node]!;
      expect(['dead', 'booting'], l.id).toContain(l.preset);
      expect(`${node.text} ${node.glitch?.frames.join(' ') ?? ''}`, l.id).toMatch(/\[(TRANSLATOR|LANGUAGE)/);
    }
    expect(spokenWithin(['a', 'c'], ['a', 'b', 'c'])).toBe(true);
    expect(spokenWithin(['c', 'a'], ['a', 'b', 'c'])).toBe(false);
  });

  it('only chapter 1 is voiced: Brrk-of-Seven and the translator itself; humans speak Trade Basic', () => {
    const humans = new Set(['Mara Venn', 'Ivo Serrat', 'Captain Kade', 'Dory Kask']);
    for (const d of content.dialogues.values()) {
      for (const [id, node] of Object.entries(d.nodes)) {
        if (node.voice === null) continue;
        expect(d.id, `${d.id}/${id}`).toBe('dialogue.brrk.first-contact');
        expect(humans.has(node.speaker), `${d.id}/${id}`).toBe(false);
      }
    }
    // Brrk's yard nodes belong to later chapters and stay silent.
    for (const n of ['berth', 'favour', 'account', 'berth-order', 'mole', 'mule', 'sifter']) expect(content.dialogues.get('dialogue.brrk.first-contact')!.nodes[n]!.voice).toBeNull();
  });

  it('rendering never runs in the checks or the build: no script calls the render tool or an engine', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string>; dependencies: Record<string, string>; devDependencies: Record<string, string> };
    for (const [name, script] of Object.entries(pkg.scripts)) expect(script, name).not.toMatch(/tools\/voice|kokoro|espeak|onnx/);
    for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) expect(dep).not.toMatch(/kokoro|espeak|onnx|tts/i);
    // The compile step only copies and checks: it imports nothing from tools/voice and starts no process.
    for (const f of ['tools/art/compile.ts', 'tools/audio/build.ts']) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/from '[^']*voice\/|node:child_process/);
    }
  });

  it('the recipe records exact engine sources and refuses MBROLA voices and unknown presets', () => {
    expect(recipes.engines.kokoro.repo).toBe('onnx-community/Kokoro-82M-v1.0-ONNX');
    expect(recipes.engines.kokoro.revision).toMatch(/^[0-9a-f]{40}$/);
    expect(recipes.engines.kokoro.model.file).toMatch(/\.onnx$/);
    expect(recipes.engines.kokoro.attribution).toMatch(/Koniwa \(CC BY 3\.0\).*SIWIS \(CC BY 4\.0\)/);
    const raw = JSON.parse(readFileSync('audio/voice/recipes.json', 'utf8')) as { lines: { segments: Record<string, unknown>[]; preset: string }[] };
    const withSegment = structuredClone(raw);
    withSegment.lines[0]!.segments.push({ engine: 'espeak', voice: 'mb-en1', speed: 150, pitch: 50, say: 'hello' });
    const tmp = (data: unknown): string => {
      const path = join(tmpdir(), `beltborn-voice-recipes-${seedOf(JSON.stringify(data))}.json`);
      writeFileSync(path, JSON.stringify(data));
      return path;
    };
    expect(() => readRecipes(tmp(withSegment))).toThrow();
    const badPreset = structuredClone(raw);
    badPreset.lines[0]!.preset = 'nonsense';
    expect(() => readRecipes(tmp(badPreset))).toThrow(/unknown preset/);
  });
});

describe('dialogue voice and glitch fields are validated in content', () => {
  type Raw = { dialogues: { id: string; nodes: Record<string, { voice?: string | null; text: string; glitch?: { frames: string[]; fixes: { wrong: string; right: string }[] } | null; fx?: string | null }> }[] };
  const broken = (edit: (raw: Raw) => void): string => {
    const raw = rawContent();
    edit(raw as unknown as Raw);
    try {
      loadContent(raw);
      return 'loaded';
    } catch (e) {
      return String(e);
    }
  };
  const brrk = (raw: Raw) => raw.dialogues.find((d) => d.id === 'dialogue.brrk.first-contact')!.nodes;

  it('loads the shipped content, with the booting line resolving to its real text', () => {
    expect(broken(() => undefined)).toBe('loaded');
    const booting = content.dialogues.get('dialogue.brrk.first-contact')!.nodes['booting']!;
    expect(booting.fx).toBe('smack');
    expect(booting.glitch!.frames.length).toBeGreaterThanOrEqual(2);
    for (const f of booting.glitch!.fixes) {
      expect(booting.glitch!.frames.some((x) => x.includes(f.wrong))).toBe(true);
      expect(booting.text).toContain(f.right);
    }
  });

  it('refuses a mistranslation that never appears, a correction missing from the line, a frame equal to the line and a reused voice', () => {
    expect(broken((raw) => (brrk(raw)['booting']!.glitch!.fixes[0]!.wrong = 'WOMBAT'))).toMatch(/mistranslation "WOMBAT" appears in no glitch frame/);
    expect(broken((raw) => (brrk(raw)['booting']!.glitch!.fixes[0]!.right = 'Wombat'))).toMatch(/correction "Wombat" is not in the settled line/);
    expect(broken((raw) => brrk(raw)['booting']!.glitch!.frames.push(brrk(raw)['booting']!.text))).toMatch(/a glitch frame repeats the settled line/);
    expect(broken((raw) => (brrk(raw)['freed-paid']!.voice = 'brrk-first-contact.hail'))).toMatch(/voice brrk-first-contact\.hail is already used/);
    expect(broken((raw) => (brrk(raw)['freed-paid']!.voice = 'Not An Id'))).not.toBe('loaded');
    expect(broken((raw) => (brrk(raw)['freed-paid']!.fx = 'explode'))).not.toBe('loaded');
    expect(broken((raw) => (brrk(raw)['freed-paid']!.glitch = { frames: [], fixes: [] }))).not.toBe('loaded');
  });
});

describe('the translator chain (tools/voice/chain.ts)', () => {
  const RATE = 24000;
  const tone = (seconds: number, freq: number): Float32Array => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => 0.5 * Math.sin((2 * Math.PI * freq * i) / RATE) * (1 + 0.3 * Math.sin((2 * Math.PI * 3 * i) / RATE)));
  const energy = (x: Float32Array): number => x.reduce((a, v) => a + v * v, 0);

  it('is deterministic for a seed and different for another', () => {
    const p = recipes.presets['working']! as Preset;
    const a = translate(tone(1.5, 220), RATE, p, recipes.species['klykk']!, rng(seedOf('a')));
    const b = translate(tone(1.5, 220), RATE, p, recipes.species['klykk']!, rng(seedOf('a')));
    const c = translate(tone(1.5, 220), RATE, p, recipes.species['klykk']!, rng(seedOf('b')));
    expect(Buffer.from(a.buffer).equals(Buffer.from(b.buffer))).toBe(true);
    expect(Buffer.from(a.buffer).equals(Buffer.from(c.buffer))).toBe(false);
    for (const v of a) expect(Number.isFinite(v)).toBe(true);
  });

  it('band-passes like a comms channel, crushes to its bit depth, stutters longer, and the limiter holds its ceiling', () => {
    const low = energy(band(tone(1, 60), RATE, { low: 300, high: 3500 }));
    const mid = energy(band(tone(1, 1000), RATE, { low: 300, high: 3500 }));
    expect(low).toBeLessThan(mid * 0.05);
    const crushed = crush(tone(0.2, 440), RATE, { bits: 3, holdHz: 8000, mix: 1 });
    expect(new Set(crushed).size).toBeLessThanOrEqual(9);
    const st = stutters(tone(2, 300), RATE, { perSecond: 2, sliceMs: [50, 50], repeats: [2, 2] }, rng(1));
    expect(st.length).toBeGreaterThan(2 * RATE);
    const loud = Float32Array.from(tone(0.5, 500), (v, i) => (i % 2000 === 0 ? 1.8 : v * 2));
    expect(peak(limit(loud, RATE, 0.6))).toBeLessThanOrEqual(0.6 + 1e-6);
  });

  it('every preset the recipes name exists, from light to dead in rising crush', () => {
    for (const name of ['light', 'working', 'heavy', 'booting', 'dead', 'system']) expect(recipes.presets[name], name).toBeDefined();
    const bits = ['light', 'working', 'heavy', 'booting', 'dead'].map((n) => recipes.presets[n]!.crush.bits);
    expect([...bits].sort((a, b) => b - a)).toEqual(bits);
  });
});

describe('the voices group in the audio manifest', () => {
  it('has a voices group and ducks the music under speech', () => {
    const m = audioManifest();
    expect(m.groups.voice).toBeGreaterThan(0);
    expect(m.duck).toBeLessThan(1);
    expect(m.cues.some((c) => c.id === 'comms.translator-smack')).toBe(true);
  });
});
