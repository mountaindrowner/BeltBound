import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { castPreset, castProfile, clash, npcVoice, primaryVoice, readCast, tooClose, variationOf, type CastVoice } from '../../tools/voice/cast.ts';
import { readProfiles, readRecipes } from '../../tools/voice/recipes.ts';

/**
 * The casting sheet (audio/voice/cast.json, M5-VOICE-03): every speaker cast, every named character told apart from
 * the others of their people, generic NPCs varied by seed, and every voice reviewable by the owner.
 */
const content = bundledContent();
const profiles = readProfiles();
const recipes = readRecipes(undefined, profiles);
const cast = readCast(profiles, recipes);
const speakers = new Set([...content.dialogues.values()].flatMap((d) => Object.values(d.nodes).map((n) => n.speaker)));
const named = Object.entries(cast.speakers).filter(([, s]) => s.named);

describe('the casting sheet', () => {
  it('casts every dialogue speaker, plus PIP and the translator, each on a profile that exists', () => {
    expect(speakers.size).toBeGreaterThanOrEqual(20);
    for (const sp of speakers) expect(cast.speakers[sp], `${sp} is not cast`).toBeDefined();
    expect(cast.speakers['PIP']!.profile).toBe('pip');
    expect(cast.speakers['Translator']!.profile).toBe('translator');
    // PIP is a ship AI with his own voice, never the translator's.
    expect(primaryVoice(cast.speakers['PIP']!)).not.toBe(primaryVoice(cast.speakers['Translator']!));
    // Every clip's recipe names the cast entry of its node's speaker.
    const idOf = new Map(Object.entries(cast.speakers).map(([name, s]) => [name, s.id]));
    for (const l of recipes.lines) expect(l.speaker, l.id).toBe(idOf.get(content.dialogues.get(l.dialogue)!.nodes[l.node]!.speaker));
  });

  it('has a species profile for every people with a speaker, and generic templates for every people', () => {
    const peoples = [...content.species.values()].filter((s) => s.form === 'people' && s.id !== 'species.ship-ai');
    for (const s of peoples) {
      const key = s.id.replace('species.', '');
      expect(profiles.profiles[key], s.id).toBeDefined();
      expect(cast.generic[key], `${s.id} generic templates`).toBeDefined();
    }
    for (const [, s] of named) expect(profiles.profiles[s.profile], s.id).toBeDefined();
  });

  it('humans are voiced straight with a radio colour; aliens through the translator; PIP on the intercom', () => {
    for (const [name, s] of Object.entries(cast.speakers)) {
      const p = profiles.profiles[s.profile]!;
      if (p.species === 'species.human') {
        expect(s.preset, name).toBe('comms');
        // No translator warble: the comms colour has no stutter, glitch, warble or voice motion beyond the cast placement.
        const preset = castPreset(recipes.presets, s, cast);
        expect(preset.stutter.perSecond, name).toBe(0);
        expect(preset.motion.glitch, name).toBe(0);
        expect(preset.motion.jumps, name).toBe(0);
        expect(preset.chirp.perSecond, name).toBe(0);
        expect(castProfile(p, s, cast).stims, name).toBeNull();
      } else if (s.profile === 'pip') expect(s.preset, name).toBe('intercom');
      else if (s.profile === 'translator') expect(s.preset, name).toBe('system');
      else expect(s.preset, name).toBe('working');
    }
  });

  it('every named character is distinguishable from every other of their people (and every human from every human)', () => {
    const groups = new Map<string, [string, CastVoice][]>();
    for (const [name, s] of named) groups.set(s.profile, [...(groups.get(s.profile) ?? []), [name, s]]);
    expect(groups.get('human')!.length).toBe(9);
    expect(groups.get('klykk')!.length).toBe(3);
    for (const [, members] of groups) {
      for (let i = 0; i < members.length; i++) {
        for (let j = i + 1; j < members.length; j++) {
          const [a, va] = members[i]!;
          const [b, vb] = members[j]!;
          expect(tooClose(va, vb), `${a} and ${b} share ${primaryVoice(va)} within 1.5 st, 3% formant and 5% speed`).toBe(false);
          // Where two share a lead voice, their effects differ too.
          if (primaryVoice(va) === primaryVoice(vb)) expect([...va.effects].sort().join(), `${a} / ${b}`).not.toBe([...vb.effects].sort().join());
        }
      }
    }
    // The rule itself: the same lead voice with small offsets is too close; any one clear difference is enough.
    const base = cast.speakers['Mara Venn']!;
    expect(tooClose(base, { ...base, semitones: base.semitones + 1 })).toBe(true);
    expect(tooClose(base, { ...base, semitones: base.semitones + 1.6 })).toBe(false);
    expect(tooClose(base, { ...base, formant: base.formant * 1.04 })).toBe(false);
    expect(tooClose(base, { ...base, speed: base.speed * 1.06 })).toBe(false);
    expect(tooClose(base, { ...base, blend: [['af_sky', 1]] })).toBe(false);
  });

  it('generic NPCs: a pure function of the id, within the casting plan ranges, never the same voice for two seeds', () => {
    for (const [people, g] of Object.entries(cast.generic)) {
      const seen = new Set<string>();
      // Each people's own ranges where it has them (Klykk, M5-VOICE-05), else the sheet-wide plan (2 st, 4%, 6%, 2-3 effects).
      const vr = variationOf(cast, people);
      for (let i = 0; i < 60; i++) {
        const v = npcVoice(cast, people, `npc.${people}.${i}`);
        expect(npcVoice(cast, people, `npc.${people}.${i}`)).toEqual(v);
        const t = g[v.template];
        expect(Math.abs(v.semitones - t.semitones), `${people} ${i} pitch`).toBeLessThanOrEqual(vr.semitones + 1e-9);
        expect(Math.abs(v.formant / t.formant - 1), `${people} ${i} formant`).toBeLessThanOrEqual(vr.formant + 1e-3);
        expect(Math.abs(v.speed / t.speed - 1), `${people} ${i} speed`).toBeLessThanOrEqual(vr.speed + 1e-3);
        expect(v.effects.length, `${people} ${i} effects`).toBeGreaterThanOrEqual(vr.effects[0]);
        expect(v.effects.length, `${people} ${i} effects`).toBeLessThanOrEqual(vr.effects[1]);
        expect(v.blend.length, `${people} ${i} blend`).toBeLessThanOrEqual(4);
        for (const [name, w] of v.blend) {
          expect(name in recipes.engines.kokoro.voices, `${people} ${i}: ${name}`).toBe(true);
          expect(w, `${people} ${i}: ${name}`).toBeGreaterThan(0);
        }
        for (const e of v.effects) expect(g.pool, `${people} ${i}`).toContain(e);
        v.effects.forEach((e, k) => v.effects.slice(k + 1).forEach((f) => expect(clash(cast, e, f), `${e} + ${f}`).toBe(false)));
        // A different blend from the template it starts from.
        expect(JSON.stringify(v.blend), `${people} ${i} blend`).not.toBe(JSON.stringify(t.blend));
        const key = JSON.stringify(v);
        expect(seen.has(key), `${people}: seed ${i} repeats an earlier voice`).toBe(false);
        seen.add(key);
      }
    }
  });

  it('Klykk generic NPCs vary more widely than the plan (owner, M5-VOICE-05), and stay androgynous', () => {
    expect(variationOf(cast, 'human')).toBe(cast.variation);
    const vr = variationOf(cast, 'klykk');
    expect(vr.semitones).toBeGreaterThan(cast.variation.semitones);
    expect(vr.formant).toBeGreaterThan(cast.variation.formant);
    const voices = Array.from({ length: 60 }, (_, i) => npcVoice(cast, 'klykk', `npc.klykk.${i}`));
    const pitches = voices.map((v) => v.semitones);
    expect(Math.max(...pitches) - Math.min(...pitches)).toBeGreaterThan(5);
    // Every one blends a woman's and a man's voice, and between them they use most of the extra voices.
    for (const v of voices) {
      const women = v.blend.filter(([n]) => n[1] === 'f').reduce((a, [, w]) => a + w, 0);
      const men = v.blend.filter(([n]) => n[1] === 'm').reduce((a, [, w]) => a + w, 0);
      expect(Math.min(women, men) / (women + men)).toBeGreaterThan(0.25);
    }
    const used = new Set(voices.flatMap((v) => v.blend.map(([n]) => n)));
    for (const extra of vr.voices!) expect(used.has(extra), extra).toBe(true);
  });

  it('every voice carries a review status the owner can change, and every species profile too', () => {
    for (const [name, s] of Object.entries(cast.speakers)) expect(['candidate', 'approved', 'redo'], name).toContain(s.review.status);
    for (const [people, g] of Object.entries(cast.generic)) expect(['candidate', 'approved', 'redo'], people).toContain(g.review.status);
    for (const [key, p] of Object.entries(profiles.profiles)) expect(['candidate', 'approved', 'redo'], key).toContain(p.review.status);
  });

  it('each named speaker auditions with their own real clips, and the audition index lists every clip it should', () => {
    const byId = new Map(recipes.lines.map((l) => [l.id, l]));
    for (const [name, s] of Object.entries(cast.speakers)) {
      for (const clip of s.audition) {
        const line = byId.get(clip)!;
        expect(line, `${name}: ${clip}`).toBeDefined();
        // The speaker's own line, or (the translator, who has no node of its own) a clip it speaks entirely.
        const theirs = line.speaker === s.id || line.segments.every((g) => !('say' in g) || g.profile === s.profile);
        expect(theirs, `${name}: ${clip}`).toBe(true);
      }
    }
    const path = 'audio/voice/auditions/index.json';
    expect(existsSync(path)).toBe(true);
    const clips = (JSON.parse(readFileSync(path, 'utf8')) as { clips: { id: string; file: string; kind: string; species: string; speaker: string | null; text: string; cast: { base: string; pitch: number; effects: string[] }; seconds: number }[] }).clips;
    const ids = new Set(clips.map((c) => c.id));
    for (const people of Object.keys(cast.generic)) {
      expect(ids.has(`species.${people}`), people).toBe(true);
      for (const v of ['a', 'b', 'npc-1', 'npc-2', 'npc-3']) expect(ids.has(`generic.${people}.${v}`), `${people} ${v}`).toBe(true);
    }
    for (const [, s] of Object.entries(cast.speakers)) s.audition.forEach((_, i) => expect(ids.has(`character.${s.id}.${i + 1}`), s.id).toBe(true));
    for (const c of clips) {
      expect(existsSync(`audio/voice/auditions/${c.file}`), c.file).toBe(true);
      expect(c.text.length, c.id).toBeGreaterThan(0);
      expect(c.cast.base, c.id).toMatch(/^[a-z]{2}_[a-z]+$/);
      expect(c.seconds, c.id).toBeGreaterThan(0.5);
    }
  });
});
