import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { castPreset, castProfile, castSchema, clash, npcVoice, primaryVoice, readCast, speakerPronounce, speakerVoice, templateVoice, tooClose, variationOf, type CastVoice } from '../../tools/voice/cast.ts';
import { optionSound, optionVoice, readOptions } from '../../tools/voice/options.ts';
import { profileSchema, readProfiles, readRecipes } from '../../tools/voice/recipes.ts';
import { withPronunciations } from '../../tools/voice/speech.ts';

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
/** A voice's blend without its people's accent voices (M5-VOICE-07), renormalised: the people's own voices. */
const own = (people: string, v: CastVoice): [string, number][] => {
  const accent = new Set((cast.generic[people]?.accent?.mix ?? []).map(([n]) => n));
  const kept = v.blend.filter(([n]) => !accent.has(n));
  const total = kept.reduce((a, [, w]) => a + w, 0);
  return kept.map(([n, w]) => [n, w / total]);
};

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
    // Ten since Archivist-7 (M8-CAMPAIGN T6b): the Archive's machine curator speaks through a human voice on comms.
    expect(groups.get('human')!.length).toBe(10);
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
        // A people whose NPCs may lean to the other sex (M5-VOICE-06) moves those further by the lean's own offsets.
        const lean = vr.lean ?? { semitones: 0, formant: 1 };
        expect(Math.abs(v.semitones - t.semitones), `${people} ${i} pitch`).toBeLessThanOrEqual(vr.semitones + Math.abs(lean.semitones) + 1e-9);
        expect(Math.abs(v.formant / t.formant - 1), `${people} ${i} formant`).toBeLessThanOrEqual((1 + vr.formant) * Math.max(lean.formant, 1 / lean.formant) - 1 + 1e-3);
        expect(Math.abs(v.speed / t.speed - 1), `${people} ${i} speed`).toBeLessThanOrEqual(vr.speed + 1e-3);
        expect(v.effects.length, `${people} ${i} effects`).toBeGreaterThanOrEqual(vr.effects[0]);
        expect(v.effects.length, `${people} ${i} effects`).toBeLessThanOrEqual(vr.effects[1]);
        // Up to four voices of the people's own, plus its accent's colour voices (M5-VOICE-07).
        expect(v.blend.length, `${people} ${i} blend`).toBeLessThanOrEqual(4 + (g.accent?.mix?.length ?? 0));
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
    // Every one blends a woman's and a man's voice, and between them they use most of the extra voices. Measured on the
    // Klykk's own voices: the owner's accent pick (M5-VOICE-07) adds a man's colour voice, jm_kumo, at 45% to every Klykk.
    for (const v of voices.map((x) => ({ blend: own('klykk', x) }))) {
      const women = v.blend.filter(([n]) => n[1] === 'f').reduce((a, [, w]) => a + w, 0);
      const men = v.blend.filter(([n]) => n[1] === 'm').reduce((a, [, w]) => a + w, 0);
      expect(Math.min(women, men) / (women + men)).toBeGreaterThan(0.25);
    }
    const used = new Set(voices.flatMap((v) => v.blend.map(([n]) => n)));
    for (const extra of vr.voices!) expect(used.has(extra), extra).toBe(true);
  });

  it('owner round 2 (M5-VOICE-06): Quor NPCs include women, Pelagi NPCs men, Tessel NPCs vary widely; Ink keeps her muffle', () => {
    const share = (people: string, sex: 'f' | 'm'): { leaning: number; voices: ReturnType<typeof npcVoice>[] } => {
      const voices = Array.from({ length: 60 }, (_, i) => npcVoice(cast, people, `npc.${people}.${i}`));
      const lean = variationOf(cast, people).lean!;
      // An NPC that leans: one of the lean voices holds at least half the blend.
      // Measured on the people's own voices, without the accent's colour voice (M5-VOICE-07).
      const leaning = voices.filter((v) => own(people, v).some(([n, w]) => lean.voices.includes(n) && n[1] === sex && w >= 0.45)).length;
      return { leaning, voices };
    };
    const quor = share('quor', 'f');
    expect(quor.leaning).toBeGreaterThanOrEqual(20);
    expect(quor.leaning).toBeLessThan(60);
    const pelagi = share('pelagi', 'm');
    expect(pelagi.leaning).toBeGreaterThanOrEqual(20);
    expect(pelagi.leaning).toBeLessThan(60);
    // The audition's seeded NPCs show the new variants.
    expect(['npc-1', 'npc-2', 'npc-3'].some((s) => own('quor', npcVoice(cast, 'quor', s)).some(([n, w]) => ['bf_isabella', 'af_nicole', 'af_bella'].includes(n) && w >= 0.45))).toBe(true);
    expect(['npc-1', 'npc-2', 'npc-3'].some((s) => own('pelagi', npcVoice(cast, 'pelagi', s)).some(([n, w]) => n[1] === 'm' && n !== 'am_michael' && w >= 0.45) || own('pelagi', npcVoice(cast, 'pelagi', s)).some(([n, w]) => n === 'am_michael' && w >= 0.7))).toBe(true);
    // Tessel: wider than the plan, an extra voice in every blend, one of the machine notes on many, every profile valid.
    const tv = variationOf(cast, 'tessel');
    expect(tv.semitones).toBeGreaterThan(cast.variation.semitones);
    const tessel = Array.from({ length: 60 }, (_, i) => npcVoice(cast, 'tessel', `npc.tessel.${i}`));
    for (const v of tessel) {
      expect(v.blend.some(([n]) => tv.lean!.voices.includes(n)), JSON.stringify(v.blend)).toBe(true);
      profileSchema.parse({ ...castProfile(profiles.profiles['tessel']!, v, cast), samples: [] });
      expect(v.accent).toBe('espeak:en-gb-x-gbclan');
    }
    const notes = new Set(tessel.flatMap((v) => v.effects.filter((e) => e.startsWith('drone-'))));
    expect(notes.size).toBe(3);
    expect(new Set(tessel.flatMap((v) => v.blend.map(([n]) => n))).size).toBeGreaterThanOrEqual(8);
    // Beeps 6 dB down and the data chirps halved under a Tessel.
    expect(profiles.profiles['tessel']!.stims!.level).toBeCloseTo(0.15, 5);
    expect(profiles.profiles['tessel']!.colour.chirps).toBe(0.5);
    // Pelagi: no broad muffle any more, a mid-high dip; Ink-in-a-Cup keeps the M5-VOICE-05 muffle until she is reviewed.
    const pb = profiles.profiles['pelagi']!.colour.body!;
    expect(pb.lowpass).toBe(0);
    expect(pb.peaks.some((p) => p.gain < 0 && p.freq >= 1500 && p.freq <= 4000)).toBe(true);
    const ink = castProfile(profiles.profiles['pelagi']!, cast.speakers['Ink-in-a-Cup']!, cast).colour.body!;
    expect(ink.lowpass).toBe(2800);
    expect(ink.peaks).toEqual([{ freq: 350, gain: 0.6, q: 1.2 }]);
    // Quor rings less and chimes less often (owner on Prism-Under-Rain).
    const q = profiles.profiles['quor']!;
    expect(q.colour.shine!.feedback).toBeLessThanOrEqual(0.5);
    expect(q.stims!.betweenPhrases).toBeLessThanOrEqual(0.3);
    expect(q.stims!.atPauses).toBeLessThanOrEqual(0.3);
  });

  it('the owner options (M5-VOICE-06) resolve, are rendered and indexed, and never reach the cast or the build', () => {
    const opts = readOptions(cast, profiles, recipes);
    const groups = new Map(opts.groups.map((g) => [g.id, g]));
    expect(groups.get('pip')!.options.length).toBe(4);
    expect(groups.get('translator')!.options.length).toBe(3);
    const sexShare = (v: CastVoice, sex: 'f' | 'm'): number => v.blend.filter(([n]) => n[1] === sex).reduce((a, [, w]) => a + w, 0) / v.blend.reduce((a, [, w]) => a + w, 0);
    for (const o of groups.get('pip')!.options) {
      // Young, male-leaning, higher: no woman's voice in the blend, pitched up, formants not raised (boyish, not feminine).
      const v = optionVoice(o, cast);
      expect(sexShare(v, 'm'), o.id).toBe(1);
      const { profile } = optionSound(o, cast, profiles, recipes);
      expect(profile.motion.semitones, o.id).toBeGreaterThanOrEqual(3);
      expect(profile.motion.formant, o.id).toBeLessThanOrEqual(1);
    }
    for (const o of groups.get('translator')!.options) {
      const v = optionVoice(o, cast);
      expect(sexShare(v, 'f'), o.id).toBeGreaterThanOrEqual(0.4);
      expect(sexShare(v, 'm'), o.id).toBeGreaterThanOrEqual(0.4);
      const { profile } = optionSound(o, cast, profiles, recipes);
      expect(profile.motion.flatten.amount, o.id).toBeGreaterThanOrEqual(0.9);
      expect(profile.motion.fall, o.id).toBeDefined();
    }
    const accents = opts.groups.filter((g) => g.id.startsWith('accent-'));
    expect(accents.length).toBeGreaterThanOrEqual(6);
    for (const g of accents) expect(g.options.length, g.id).toBeGreaterThanOrEqual(2);
    // Rendered, and the index matches the recipe.
    const index = JSON.parse(readFileSync('audio/voice/auditions/options/index.json', 'utf8')) as { groups: { id: string; options: { id: string; clips: { file: string; text: string }[]; wer: number | null }[] }[] };
    expect(index.groups.map((g) => g.id)).toEqual(opts.groups.map((g) => g.id));
    for (const g of index.groups) {
      for (const o of g.options) {
        for (const c of o.clips) {
          expect(existsSync(`audio/voice/auditions/options/${c.file}`), c.file).toBe(true);
          expect(c.text.length).toBeGreaterThan(0);
        }
        expect(o.wer, o.id).not.toBeNull();
      }
    }
    // Options are never cast as such: no cast voice or template names an option or a regional reading (a people's accent
    // lives in its own field, M5-VOICE-07), and the audio build reads only audio/voice/clean.
    expect(JSON.stringify(cast.speakers)).not.toMatch(/espeak:|"pip-[a-d]"|"translator-[a-c]"/);
    for (const g of Object.values(cast.generic)) expect(JSON.stringify([g.a, g.b])).not.toMatch(/espeak:/);
    expect(readFileSync('tools/audio/build.ts', 'utf8')).not.toMatch(/auditions|options\.json/);
  });

  it("owner round 3 (M5-VOICE-07): the picked options are cast exactly as defined; accents people-wide; humans a third", () => {
    const opts = readOptions(cast, profiles, recipes);
    const option = new Map(opts.groups.flatMap((g) => g.options.map((o) => [o.id, { o, g }] as const)));
    // PIP is pip-b and the translator translator-c: the same voice, profile and preset the option resolves to.
    for (const [name, id] of [['PIP', 'pip-b'], ['Translator', 'translator-c']] as const) {
      const { o } = option.get(id)!;
      const s = cast.speakers[name]!;
      const ov = optionVoice(o, cast);
      expect({ blend: s.blend, speed: s.speed, accent: s.accent }, name).toEqual({ blend: ov.blend, speed: ov.speed, accent: ov.accent });
      const sound = optionSound(o, cast, profiles, recipes);
      const { review: _r, note: _n, phrasing, ...profile } = castProfile(profiles.profiles[s.profile]!, s, cast);
      const { review: _r2, note: _n2, ...want } = sound.profile;
      void [_r, _n, _r2, _n2];
      expect(profile, name).toEqual(want);
      expect(phrasing, name).toEqual(o.phrasing);
      expect(castPreset(recipes.presets, s, cast), name).toEqual(sound.preset);
      // The owner accepted PIP's voice on 2026-12-05 (M6-VOICE-PIP-02: "Does PIP sound right?" "Yes."); the translator's is still a candidate.
      expect(s.review.status, name).toBe(name === 'PIP' ? 'approved' : 'candidate');
    }
    // The translator's own parts of alien lines speak in the same profile (no cast speaker of their own).
    expect(profiles.profiles['translator']!.voice).toEqual({ blend: cast.speakers['Translator']!.blend, speed: 0.84, accent: 'gb' });
    // Every alien people carries its pick on templates, NPCs and named characters, exactly as the option builds template A.
    const human = cast.generic['human']!;
    for (const [people, g] of Object.entries(cast.generic)) {
      const a = g.accent!;
      expect(a, people).toBeDefined();
      const { o, g: group } = option.get(a.option)!;
      expect(group.subject, people).toBe(`race-${people}`);
      if (people === 'human') continue;
      expect(templateVoice(cast, people, 'a'), people).toEqual(optionVoice(o, cast));
      expect(a.share, people).toBe(1);
      expect(g.review.status, people).toBe('candidate');
      for (let i = 0; i < 20; i++) {
        const v = npcVoice(cast, people, `npc.${people}.${i}`);
        if (a.phonemes) expect(v.accent).toBe(a.phonemes);
        else for (const [n, w] of a.mix!) expect(v.blend.find(([x]) => x === n)?.[1], `${people} ${i}`).toBeCloseTo(w, 2);
      }
    }
    // Named characters: their own pitch, formant, speed and effects kept, the accent added; Ink-in-a-Cup and Vess Nine
    // wait for the owner's re-review, unchanged.
    for (const [name, s] of named) {
      const heard = speakerVoice(cast, s);
      expect({ ...heard, blend: [], accent: '' }, name).toEqual({ ...s, blend: [], accent: '' });
      const a = cast.generic[s.profile]?.accent;
      if (!a?.named || s.peopleAccent?.off) expect(heard, name).toEqual(s);
      else if (a.phonemes) expect(heard.accent, name).toBe(a.phonemes);
      else for (const [n] of a.mix!) expect(heard.blend.some(([x]) => x === n), name).toBe(true);
    }
    expect(speakerVoice(cast, cast.speakers['Ink-in-a-Cup']!)).toEqual(cast.speakers['Ink-in-a-Cup']);
    expect(speakerVoice(cast, cast.speakers['Vess Nine']!)).toEqual(cast.speakers['Vess Nine']);
    // Humans: variance, not uniformity. Templates and named humans unchanged; about a third of generic NPCs Scottish.
    expect(human.accent!.templates).toBe(false);
    expect(human.accent!.named).toBe(false);
    expect(templateVoice(cast, 'human', 'a')).toEqual(human.a);
    const scots = Array.from({ length: 300 }, (_, i) => npcVoice(cast, 'human', `npc.human.${i}`)).filter((v) => v.accent === 'espeak:en-gb-scotland').length;
    expect(scots).toBeGreaterThan(70);
    expect(scots).toBeLessThan(130);
    // The accent draw is its own: an NPC's voice is otherwise the same with or without it.
    const { accent: _accent, ...unaccented } = human;
    void _accent;
    const plain = { ...cast, generic: { ...cast.generic, human: unaccented } };
    for (let i = 0; i < 30; i++) expect({ ...npcVoice(cast, 'human', `npc.human.${i}`), accent: 'us' }).toEqual(npcVoice(plain, 'human', `npc.human.${i}`));
  });

  it("a speaker's own pronunciations read only that speaker's words, over the sheet's (M6-VOICE-PIP-02)", () => {
    // No speaker carries any yet: PIP's "hull" trials did not pass the recogniser check, so no clip changed.
    for (const [name, s] of Object.entries(cast.speakers)) expect(s.pronounce, name).toBeUndefined();
    for (const [name, s] of Object.entries(cast.speakers)) expect(speakerPronounce(cast, s), name).toBe(cast.pronounce);
    const trial = structuredClone(cast);
    trial.speakers['PIP']!.pronounce = { hull: 'hˈʌːl', hulls: 'hˈʌːlz', Brrk: 'bˈɜːk' };
    expect(() => castSchema.parse(trial)).not.toThrow();
    const pip = speakerPronounce(trial, trial.speakers['PIP']!);
    expect(withPronunciations('Hull 1 percent. Biology hulls. Our own hull.', pip)).toBe('[Hull](/hˈʌːl/) 1 percent. Biology [hulls](/hˈʌːlz/). Our own [hull](/hˈʌːl/).');
    // His own entry wins over the sheet's; the sheet's other names still apply to him.
    expect(pip['Brrk']).toBe('bˈɜːk');
    expect(pip['Klykk']).toBe(cast.pronounce['Klykk']);
    // Nobody else hears his: Mara's "hull" stays the dictionary's.
    expect(withPronunciations('Our own hull.', speakerPronounce(trial, trial.speakers['Mara Venn']!))).toBe('Our own hull.');
    // Phonemes that would break the inline [word](/phonemes/) form are refused.
    trial.speakers['PIP']!.pronounce = { hull: 'h/ʌl' };
    expect(() => castSchema.parse(trial)).toThrow();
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
