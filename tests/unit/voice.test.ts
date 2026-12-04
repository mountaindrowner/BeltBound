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
import { band, biquad, crush, limit, peak, rng, seedOf, stutters, translate, type Preset, type VoiceProfile } from '../../tools/voice/chain.ts';
import { body, fry, shine, sub, vocoder, wet } from '../../tools/voice/timbre.ts';
import { grainStretch, motionControl, onsets, phraseFall, pitchMarks, pitchTrack, psola, tape, wordRepeats } from '../../tools/voice/motion.ts';
import { ellipsisSplit, phrased, readProfiles, readRecipes, renderSegments, spokenWithin, words, type Ellipsis, type RenderSegment, type SaySegment, type Segment } from '../../tools/voice/recipes.ts';
import { nodePageVoices } from '../../src/application/selectors.ts';
import { pageTexts, readAloud } from '../../tools/voice/speech.ts';
import { STIM_KINDS, stim, type Stims } from '../../tools/voice/stims.ts';
import { rawContent } from '../integration/helpers.ts';

const content = bundledContent();
const profiles = readProfiles();
const recipes = readRecipes(undefined, profiles);
const index = new Map(readVoiceIndex().map((e) => [e.id, e]));

describe('voices: recipes, content and clips agree (M5-VOICE-01; every page since M5-VOICE-03)', () => {
  it('every recipe line is a dialogue page that names it, and every voiced page has a recipe', () => {
    expect(recipes.lines.length).toBeGreaterThanOrEqual(10);
    for (const l of recipes.lines) {
      const node = content.dialogues.get(l.dialogue)?.nodes[l.node];
      expect(node, `${l.id}: ${l.dialogue}/${l.node}`).toBeDefined();
      // A paged line names one clip per page; the recipe says which page it speaks.
      const pages = nodePageVoices(node!);
      if (pages.length > 1) expect(l.page, `${l.id}: a paged line's clip names its page`).toBeDefined();
      expect(pages[(l.page ?? 1) - 1], l.id).toBe(l.id);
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
      // A page can be a few words ("Pick one."), so a clip may be short, but never a blip.
      expect(e.seconds, e.id).toBeGreaterThan(0.8);
      expect(e.seconds, e.id).toBeLessThan(30);
      expect(e.bytes, e.id).toBeLessThan(200 * 1024);
      expect(e.truePeakDb, e.id).toBeLessThanOrEqual(recipes.loudness.truePeakDb);
      expect(Math.abs(e.lufs! - recipes.loudness.lufs), e.id).toBeLessThanOrEqual(1);
    }
  });

  it('the voice never says words its page does not show (lines marked exact), page by page', () => {
    const exact = recipes.lines.filter((l) => l.subtitle === 'exact');
    expect(exact.length).toBeGreaterThan(6);
    for (const l of exact) {
      const node = content.dialogues.get(l.dialogue)!.nodes[l.node]!;
      const page = pageTexts(node.text)[(l.page ?? 1) - 1]!;
      expect(page, l.id).toBeDefined();
      const spoken = l.segments.flatMap((s) => ('say' in s ? words(s.say) : []));
      // The page as read aloud: "1,000 Cr" is read "1000 credits" and "81%" "81 percent"; no other word is added.
      expect(spokenWithin(spoken, words(readAloud(page))), `${l.id} says "${spoken.join(' ')}"`).toBe(true);
    }
    // The reading aids change how a number or unit is said, never a word.
    expect(readAloud('Pay it. (4,500 Cr) at 81%')).toBe('Pay it. (4500 credits) at 81 percent');
    // Garbled lines are only the broken and booting translator, and they say so on screen.
    for (const l of recipes.lines.filter((x) => x.subtitle === 'garble')) {
      const node = content.dialogues.get(l.dialogue)!.nodes[l.node]!;
      expect(['dead', 'booting'], l.id).toContain(l.preset);
      expect(`${node.text} ${node.glitch?.frames.join(' ') ?? ''}`, l.id).toMatch(/\[(TRANSLATOR|LANGUAGE)/);
    }
    expect(spokenWithin(['a', 'c'], ['a', 'b', 'c'])).toBe(true);
    expect(spokenWithin(['c', 'a'], ['a', 'b', 'c'])).toBe(false);
  });

  it('every line is voiced, one clip per page (owner, 2026-12-01: humans and PIP too; aliens through the translator)', () => {
    const byId = new Map(recipes.lines.map((l) => [l.id, l]));
    let pages = 0;
    for (const d of content.dialogues.values()) {
      for (const [id, node] of Object.entries(d.nodes)) {
        const clips = nodePageVoices(node);
        pages += clips.length;
        for (const clip of clips) {
          expect(clip, `${d.id}/${id}`).not.toBeNull();
          const line = byId.get(clip!)!;
          expect(line, `${clip} has no recipe`).toBeDefined();
          // Who speaks how: humans straight with a radio colour, PIP on the intercom, aliens through the translator.
          const species = line.species === null ? 'translator' : line.species;
          if (species === 'human') expect(line.preset, clip!).toBe('comms');
          else if (species === 'pip') expect(line.preset, clip!).toBe('intercom');
          else expect(['working', 'booting', 'dead', 'system'], clip!).toContain(line.preset);
        }
      }
    }
    expect(pages).toBe(recipes.lines.length);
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

describe('vocal profiles per people (audio/voice/profiles.json, M5-VOICE-02)', () => {
  const peoples = [...content.species.values()].filter((s) => s.form === 'people' && s.id !== 'species.ship-ai');
  const rawProfiles = (): { note: string; profiles: Record<string, Record<string, unknown>> } => JSON.parse(readFileSync('audio/voice/profiles.json', 'utf8'));
  const tmp = (data: unknown): string => {
    const path = join(tmpdir(), `beltborn-voice-profiles-${seedOf(JSON.stringify(data))}.json`);
    writeFileSync(path, JSON.stringify(data));
    return path;
  };

  it('every one of the twelve peoples has exactly one profile, and only Humans go untranslated', () => {
    expect(peoples.length).toBe(12);
    for (const s of peoples) {
      const p = profiles.profiles[s.id.replace('species.', '')];
      expect(p, s.id).toBeDefined();
      expect(p!.species).toBe(s.id);
      expect(p!.translated, s.id).toBe(s.id !== 'species.human');
      if (p!.translated) {
        expect(p!.voice!.blend.length, s.id).toBeGreaterThanOrEqual(1);
        expect(p!.stims, s.id).not.toBeNull();
        if (s.id !== 'species.klykk') expect(p!.samples.length, s.id).toBeGreaterThanOrEqual(2);
      }
    }
    expect(profiles.profiles['translator']!.species).toBeNull();
  });

  it('the Klykk voice is androgynous: an even blend of a female and a male voice, mid-placed, with clicks and stims', () => {
    const k = profiles.profiles['klykk']!;
    const sexes = k.voice!.blend.map(([v]) => v[1]);
    expect(sexes).toContain('f');
    expect(sexes).toContain('m');
    const weight = (sex: string): number => k.voice!.blend.filter(([v]) => v[1] === sex).reduce((a, [, w]) => a + w, 0);
    expect(Math.abs(weight('f') - weight('m'))).toBeLessThanOrEqual(0.2);
    expect(Math.abs(k.motion.semitones)).toBeLessThanOrEqual(2);
    expect(Math.abs(k.motion.formant - 1)).toBeLessThanOrEqual(0.08);
    expect(k.clicks).not.toBeNull();
    for (const kind of ['click', 'chirp', 'hum', 'trill'] as const) expect(k.stims!.kinds[kind] ?? 0, kind).toBeGreaterThan(0);
    // Every voice a profile blends has a tracked SHA-256.
    for (const p of Object.values(profiles.profiles)) for (const [v] of p.voice?.blend ?? []) expect(recipes.engines.kokoro.voices[v], v).toBeDefined();
  });

  it('refuses a missing people, an unknown species, an untranslated profile with a voice, and an untracked voice', () => {
    const missing = rawProfiles();
    delete missing.profiles['quor'];
    expect(() => readProfiles(tmp(missing))).toThrow(/species\.quor has no vocal profile/);
    const unknown = rawProfiles();
    unknown.profiles['wombat'] = { ...unknown.profiles['quor']!, species: 'species.wombat' };
    expect(() => readProfiles(tmp(unknown))).toThrow(/not a people/);
    const humanVoice = rawProfiles();
    humanVoice.profiles['human'] = { ...humanVoice.profiles['human']!, voice: { blend: [['bf_emma', 1]], speed: 1, accent: 'gb' } };
    expect(() => readProfiles(tmp(humanVoice))).toThrow();
    const untracked = rawProfiles();
    untracked.profiles['quor'] = { ...untracked.profiles['quor']!, voice: { blend: [['af_river', 1]], speed: 1, accent: 'us' } };
    expect(() => readRecipes(undefined, readProfiles(tmp(untracked)))).toThrow(/no tracked SHA-256/);
    const badStim = rawProfiles();
    badStim.profiles['quor'] = { ...badStim.profiles['quor']!, stims: { kinds: { kazoo: 1 }, level: 0.3, atPauses: 0.5, betweenPhrases: 0.5, hz: 140, clickHz: 3200 } };
    expect(() => readProfiles(tmp(badStim))).toThrow();
  });
});

describe('dialogue voice and glitch fields are validated in content', () => {
  type Raw = { dialogues: { id: string; nodes: Record<string, { voice?: string | string[] | null; text: string; glitch?: { frames: string[]; fixes: { wrong: string; right: string }[] } | null; fx?: string | null }> }[] };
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
    // One clip per page (M5-VOICE-03): a paged line needs a list as long as its pages; a one-page line a single id.
    expect(broken((raw) => (brrk(raw)['freed-gift']!.voice = 'brrk-first-contact.freed-gift'))).toMatch(/3 page\(s\) but 1 voice clip/);
    expect(broken((raw) => ((brrk(raw)['freed-gift'] as { voice: unknown }).voice = ['brrk-first-contact.freed-gift', 'brrk-first-contact.freed-gift.p2']))).toMatch(/3 page\(s\) but 2 voice clip/);
    expect(broken((raw) => ((brrk(raw)['freed-paid'] as { voice: unknown }).voice = ['brrk-first-contact.freed-paid', 'brrk-first-contact.freed-paid.p2']))).toMatch(/1 page\(s\) but 2 voice clip|one-page line names its clip as a string/);
    expect(broken((raw) => ((brrk(raw)['freed-gift'] as { voice: unknown }).voice = ['brrk-first-contact.freed-gift', 'brrk-first-contact.hail', 'brrk-first-contact.freed-gift.p3']))).toMatch(/voice brrk-first-contact\.hail is already used/);
    expect(broken((raw) => (brrk(raw)['freed-paid']!.fx = 'explode'))).not.toBe('loaded');
    expect(broken((raw) => (brrk(raw)['freed-paid']!.glitch = { frames: [], fixes: [] }))).not.toBe('loaded');
  });
});

describe('the translator chain (tools/voice/chain.ts)', () => {
  const RATE = 24000;
  const tone = (seconds: number, freq: number): Float32Array => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => 0.5 * Math.sin((2 * Math.PI * freq * i) / RATE) * (1 + 0.3 * Math.sin((2 * Math.PI * 3 * i) / RATE)));
  const energy = (x: Float32Array): number => x.reduce((a, v) => a + v * v, 0);

  const klykk = (): VoiceProfile => {
    const p = profiles.profiles['klykk']!;
    return { motion: p.motion, glitch: p.glitch, colour: p.colour, stims: p.stims as Stims };
  };

  it('is deterministic for a seed and different for another, with and without a vocal profile', () => {
    const p = recipes.presets['working']! as Preset;
    for (const profile of [klykk(), null]) {
      const a = translate(tone(1.5, 220), RATE, p, profile, rng(seedOf('a')));
      const b = translate(tone(1.5, 220), RATE, p, profile, rng(seedOf('a')));
      const c = translate(tone(1.5, 220), RATE, p, profile, rng(seedOf('b')));
      expect(Buffer.from(a.buffer).equals(Buffer.from(b.buffer))).toBe(true);
      expect(Buffer.from(a.buffer).equals(Buffer.from(c.buffer))).toBe(false);
      for (const v of a) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('moves the pitch in the voice itself: PSOLA shifts f0 by the ratio, rebuilds the input at ratio 1, and the booting state bends it further', () => {
    const x = tone(1, 150);
    const track = pitchTrack(x, RATE);
    const voiced = [...track.f0].filter((f) => f > 0);
    expect(voiced.length).toBeGreaterThan(150);
    expect(Math.abs(voiced[voiced.length >> 1]! - 150)).toBeLessThan(2);
    const marks = pitchMarks(x, RATE, track);
    const same = psola(x, RATE, track, marks, () => ({ ratio: 1, formant: 1 }));
    let err = 0;
    let sig = 0;
    for (let i = 2400; i < x.length - 2400; i++) {
      err += (same[i]! - x[i]!) ** 2;
      sig += x[i]! ** 2;
    }
    expect(10 * Math.log10(sig / err)).toBeGreaterThan(30);
    const up = pitchTrack(psola(x, RATE, track, marks, () => ({ ratio: 2 ** (4 / 12), formant: 1 })), RATE).f0.filter((f) => f > 0);
    expect(Math.abs(up[up.length >> 1]! - 150 * 2 ** (4 / 12))).toBeLessThan(4);
    // The motion curve: the booting preset moves the pitch further from the input than the working one does.
    const spread = (preset: string): number => {
      const ctl = motionControl(x, RATE, track, profiles.profiles['klykk']!.motion, recipes.presets[preset]!.motion, [], rng(3));
      const st = Array.from({ length: track.f0.length }, (_, f) => 12 * Math.log2(ctl(f, 150).ratio));
      return Math.max(...st) - Math.min(...st);
    };
    expect(spread('working')).toBeGreaterThan(1);
    expect(spread('booting')).toBeGreaterThan(spread('working'));
    // Flattening pulls toward one pitch; quantising lands on the step grid.
    const flat = motionControl(x, RATE, track, { ...profiles.profiles['tessel']!.motion, flatten: { amount: 1, hz: 135 }, jumps: { ...profiles.profiles['tessel']!.motion.jumps, perSecond: 0 }, drift: { semitones: 0, seconds: 1 } }, { pitch: 1, jumps: 1 }, [], rng(3));
    expect(150 * flat(100, 150).ratio).toBeCloseTo(135, 3);
    const q = motionControl(x, RATE, track, { ...profiles.profiles['quor']!.motion, jumps: { ...profiles.profiles['quor']!.motion.jumps, perSecond: 0 }, drift: { semitones: 0, seconds: 1 } }, { pitch: 1, jumps: 1 }, [], rng(3));
    const steps = 12 * Math.log2((150 * q(100, 150).ratio) / 55);
    expect(Math.abs(steps / 2 - Math.round(steps / 2))).toBeLessThan(1e-9);
  });

  it('repeats, tape slow-downs and grain stretches lengthen a line; repeats report their pitch steps', () => {
    const x = Float32Array.from({ length: 3 * RATE }, (_, i) => Math.sin((2 * Math.PI * 180 * i) / RATE) * (Math.sin((2 * Math.PI * 2.5 * i) / RATE) > 0 ? 0.5 : 0.01));
    const rep = wordRepeats(x, RATE, { perSecond: 1, ms: [120, 120], steps: [3, 6], gapMs: 30 }, 1, rng(5));
    expect(rep.x.length).toBeGreaterThan(x.length);
    expect(rep.regions.length).toBeGreaterThan(0);
    for (const r of rep.regions) expect([3, 6]).toContain(r.semitones);
    expect(tape(x, RATE, { perSecond: 1, ms: [300, 300], depth: 0.5 }, 1, rng(5)).length).toBeGreaterThan(x.length);
    expect(grainStretch(x, RATE, { perSecond: 1, ms: [200, 200], factor: [2, 2] }, 1, rng(5)).length).toBeGreaterThan(x.length);
    expect(onsets(x, RATE).length).toBeGreaterThanOrEqual(5);
  });

  it('the timbre stages (M5-VOICE-05) do what they say: muffle, rumble, shine, buzz, gravel and wet; all deterministic', () => {
    const hi = (x: Float32Array): number => energy(biquad(biquad(Float32Array.from(x), RATE, 'highpass', 3000, 0.7), RATE, 'highpass', 3000, 0.7));
    const lo = (x: Float32Array): number => energy(biquad(biquad(Float32Array.from(x), RATE, 'lowpass', 180, 0.7), RATE, 'lowpass', 180, 0.7));
    // A voice-like tone rich in harmonics, with no energy under the comms band (as after it).
    const voice = (): Float32Array => {
      const x = Float32Array.from({ length: RATE }, (_, i) => {
        let v = 0;
        for (let h = 1; h <= 20; h++) v += Math.sin((2 * Math.PI * 110 * h * i) / RATE) / h;
        return 0.3 * v;
      });
      return band(x, RATE, { low: 300, high: 3800 });
    };
    const muffled = body(voice(), RATE, { lowpass: 1500, peaks: [], comb: { freq: 300, feedback: 0, mix: 0 }, room: { ms: [], decay: 0, mix: 0 } });
    expect(hi(muffled)).toBeLessThan(hi(voice()) * 0.15);
    const rumble = sub(voice(), RATE, { fundamental: 0.5, octave: 0.3, growl: 0.5, lowpass: 220 }, rng(1));
    expect(lo(rumble)).toBeGreaterThan(lo(voice()) * 10);
    const bright = shine(voice(), RATE, { from: 1800, freq: 2640, feedback: 0.75, shift: 0, shimmer: 7, mix: 0.5 }, rng(1));
    expect(hi(bright)).toBeGreaterThan(hi(voice()));
    for (const make of [
      (r: ReturnType<typeof rng>) => vocoder(voice(), RATE, { bands: 16, low: 120, high: 5000, mix: 0.5, carrier: 'square', hz: 130, follow: 0.3, quantize: 0, noise: 0.1 }, r),
      (r: ReturnType<typeof rng>) => fry(voice(), RATE, { rate: 32, depth: 0.45, jitter: 0.45, grit: 0.1 }, r),
      (r: ReturnType<typeof rng>) => wet(voice(), RATE, { rate: 6, freq: 1100, depth: 0.5, mix: 0.4 }, r),
      (r: ReturnType<typeof rng>) => sub(voice(), RATE, { fundamental: 0.5, octave: 0.3, growl: 0.5, lowpass: 220 }, r),
    ]) {
      const a = make(rng(5));
      expect(a.length).toBe(RATE);
      for (const v of a) expect(Number.isFinite(v)).toBe(true);
      expect(Buffer.from(a.buffer).equals(Buffer.from(make(rng(5)).buffer))).toBe(true);
      expect(energy(a)).toBeGreaterThan(energy(voice()) * 0.2);
    }
    // An approved profile carries none of the stages, so it renders exactly as before they existed (byte-identical clips).
    const plain = profiles.profiles['klykk']!;
    expect(Object.keys(plain.colour).sort()).toEqual(['chorus', 'comb', 'double', 'ring']);
  });

  it('M5-VOICE-06: a negative body peak dips its band, phrase ends fall, and a voice can soften the data chirps', () => {
    const sine = (hz: number): Float32Array => Float32Array.from({ length: RATE }, (_, i) => 0.3 * Math.sin((2 * Math.PI * hz * i) / RATE));
    const flat = { lowpass: 0, comb: { freq: 300, feedback: 0, mix: 0 }, room: { ms: [], decay: 0, mix: 0 } };
    // Pelagi's mid-high dip: 2.4 kHz loses most of its level, 400 Hz and 6 kHz far less.
    const dip = (hz: number): number => energy(body(sine(hz), RATE, { ...flat, peaks: [{ freq: 2400, gain: -0.6, q: 0.75 }] })) / energy(sine(hz));
    expect(dip(2400)).toBeLessThan(0.25);
    expect(dip(400)).toBeGreaterThan(0.6);
    expect(dip(6000)).toBeGreaterThan(0.5);
    // The falling line end: two voiced phrases with a gap; each one's last frames go down, the start is untouched.
    const f0 = new Float32Array(400);
    f0.fill(150, 10, 150);
    f0.fill(150, 250, 380);
    const fall = phraseFall({ hop: 120, f0 }, RATE, { semitones: 4, ms: 300 });
    expect(fall[20]).toBe(0);
    expect(fall[149]).toBeCloseTo(4, 5);
    expect(fall[379]).toBeCloseTo(4, 5);
    expect(fall[130]!).toBeGreaterThan(0);
    expect(fall[200]).toBe(0);
    // Data chirps scaled by the voice: 0 leaves no chirp energy over what the voice has.
    const preset: Preset = { ...(recipes.presets['working'] as Preset), chirp: { perSecond: 4, ms: [40, 40], level: 0.5 } };
    const p = profiles.profiles['tessel']!;
    const vp = (chirps: number | undefined): VoiceProfile => ({ motion: p.motion, glitch: p.glitch, colour: { ...p.colour, chirps }, stims: null });
    const quiet = Float32Array.from({ length: RATE }, (_, i) => 0.001 * Math.sin((2 * Math.PI * 200 * i) / RATE));
    const loud = energy(translate(Float32Array.from(quiet), RATE, preset, vp(1), rng(3)));
    const soft = energy(translate(Float32Array.from(quiet), RATE, preset, vp(0.5), rng(3)));
    expect(soft).toBeLessThan(loud * 0.5);
  });

  it('every stim kind is short, finite, at most its level, and never silent', () => {
    const s: Stims = { kinds: { click: 1 }, level: 0.4, atPauses: 1, betweenPhrases: 1, hz: 160, clickHz: 3200 };
    for (const kind of STIM_KINDS) {
      const a = stim(kind, RATE, s, rng(9));
      expect(a.length, kind).toBeGreaterThan(RATE * 0.015);
      expect(a.length, kind).toBeLessThan(RATE * 0.5);
      expect(peak(a), kind).toBeLessThanOrEqual(0.4 + 1e-6);
      expect(peak(a), kind).toBeGreaterThan(0.05);
      for (const v of a) expect(Number.isFinite(v)).toBe(true);
    }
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

describe('voices: a … is heard as a pause (M6-TEXT-05b)', () => {
  const e: Ellipsis = { note: 'test', inside: 0.45, sentence: 0.6, cue: 'ellipsis' };
  const say = (text: string): SaySegment => ({ engine: 'kokoro', say: text });
  const texts = (segs: readonly RenderSegment[]): string[] => segs.map((s) => ('say' in s ? s.say : 'ellipsis' in s ? `[${s.ellipsis} ${s.pause}]` : '[other]'));

  it('cuts inside a sentence with the inside pause, the piece before ending in the cue rather than a full stop', () => {
    expect(texts(ellipsisSplit(say('I only want you to know... that I know.'), e))).toEqual(['I only want you to know...', '[inside 0.45]', 'that I know.']);
    expect(texts(ellipsisSplit(say('Owners… always owe someone.'), { ...e, cue: 'comma' }))).toEqual(['Owners,', '[inside 0.45]', 'always owe someone.']);
    // A piece that already ends in a comma keeps it; "I" after the cut does not start a new sentence.
    expect(texts(ellipsisSplit(say('Yours,... is reconciled.'), e))).toEqual(['Yours,', '[inside 0.45]', 'is reconciled.']);
    expect(texts(ellipsisSplit(say('And then... I am going to sit.'), e))).toEqual(['And then...', '[inside 0.45]', 'I am going to sit.']);
  });

  it('cuts after a sentence end, or before a new sentence, with the sentence pause', () => {
    expect(texts(ellipsisSplit(say('I would know. ...I signed it.'), e))).toEqual(['I would know.', '[sentence 0.6]', 'I signed it.']);
    expect(texts(ellipsisSplit(say('Plates, coils, cores... There. Done.'), e))).toEqual(['Plates, coils, cores...', '[sentence 0.6]', 'There. Done.']);
    // A leading … at the very start of a clip stays as the engine reads it (no pause before the first word); later ones cut.
    expect(texts(ellipsisSplit(say('...Ah. ...A new one.'), e))).toEqual(['...Ah.', '[sentence 0.6]', 'A new one.']);
  });

  it('leaves text without a cut alone, and pauses at a segment edge only when something else in the clip is on that side', () => {
    const plain = say('No ellipsis here, just commas.');
    expect(ellipsisSplit(plain, e)).toEqual([plain]);
    expect(ellipsisSplit(plain, e)[0]).toBe(plain);
    const edges = say("...you're never coming back...");
    expect(ellipsisSplit(edges, e)[0]).toBe(edges);
    expect(texts(ellipsisSplit(edges, e, { before: true, after: true }))).toEqual(['[sentence 0.6]', "you're never coming back...", '[sentence 0.6]']);
  });

  it('the translator keeps its own phrasing; other speech is cut; unchanged segments stay the same objects', () => {
    const translator: SaySegment = { engine: 'kokoro', say: 'Language pack... loading. Done.', profile: 'translator', preset: 'system' };
    const clicks: Segment = { clicks: 2 };
    const speaker = say('Con, con... contraption!');
    const plain = say('Contractor!');
    const phrasing = { comma: 0.45, sentence: 0.7 };
    const out = renderSegments([translator, clicks, speaker, plain], (s) => (s.profile === 'translator' ? phrasing : undefined), e);
    expect(out).toEqual([...phrased(translator, phrasing), clicks, say('Con, con...'), { pause: 0.45, ellipsis: 'inside' }, say('contraption!'), plain]);
    expect(out.slice(0, 3).some((s) => 'ellipsis' in s)).toBe(false);
    expect(out.at(-1)).toBe(plain);
    // The pieces say exactly the words of the segment, in order.
    expect(out.flatMap((s) => ('say' in s && s.profile !== 'translator' ? words(s.say) : []))).toEqual(words('Con, con... contraption! Contractor!'));
  });

  it('every voiced line still says the same words; a line without … is rendered from its own segments', () => {
    expect(recipes.ellipsis.inside).toBeLessThan(recipes.ellipsis.sentence);
    const said = (segs: readonly RenderSegment[]): string[] => segs.flatMap((s) => ('say' in s ? words(s.say) : []));
    for (const l of recipes.lines) {
      const out = renderSegments(l.segments, () => undefined, recipes.ellipsis);
      expect(said(out), l.id).toEqual(said(l.segments));
      if (!l.segments.some((s) => 'say' in s && /\.\.\.|…/.test(s.say))) out.forEach((s, i) => expect(s, l.id).toBe(l.segments[i]));
    }
  });
});
