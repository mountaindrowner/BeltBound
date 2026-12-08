import { describe, expect, it } from 'vitest';
import { AudioDirector } from '../../src/app/audio-director.ts';
import { audioManifest, cueDuration, parseManifest } from '../../src/audio/manifest.ts';
import { ARCSHELL_DOWN_CUE, ARCSHELL_UP_CUE, arcshellCues, arcshellReading, cueForEvent, engineShimmer, loopLevels, MIN_GAP_MS, QUIET_LOOPS, weaponCue, type ArcshellReading } from '../../src/audio/routing.ts';
import { humstone, HUMSTONE_RATIOS, loopPartials, MAX_SHIMMER_MS, renderShimmer, renderShimmerLoop, SHIMMER_LOOP_SECONDS, SHIMMER_LOOPS, SHIMMER_MAX_GAIN, SHIMMER_RECIPES, SHIMMER_VOICES, shimmerGate, shimmerSeconds } from '../../src/audio/shimmer.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import type { WebAudioEngine } from '../../src/platform/audio/web-audio-engine.ts';

/**
 * Magitech R6, sound: the humstone shimmer under the player's magic (guns, the Arcshell, spells, the engine, the mining
 * beam), tuned in pure fifths, and the Arcshell's power-down (owner: "a power-down sound when the shield is gone").
 */

const RATE = 44100;
const content = bundledContent();
const manifest = audioManifest();
const cue = (id: string) => manifest.cues.find((c) => c.id === id)!;

describe('the humstone tuning', () => {
  it('is five pure fifths folded into an octave on A 880, and every step lands on it', () => {
    expect(humstone(0)).toBe(880);
    expect(humstone(5)).toBe(1760);
    expect(humstone(-5)).toBe(440);
    expect(humstone(3) / humstone(0)).toBe(3 / 2);
    // Each ratio is a stack of pure fifths (3/2)^k folded down by octaves.
    for (const r of HUMSTONE_RATIOS) {
      const k = [0, 1, 2, 3, 4].find((n) => {
        const v = (3 / 2) ** n;
        const folded = v / 2 ** Math.floor(Math.log2(v));
        return Math.abs(folded - r) < 1e-12;
      });
      expect(k, String(r)).toBeDefined();
    }
  });
});

describe('shimmer voices', () => {
  it('render light and short: finite, peak-normalised, inside their tail, faded to silence, the same every time', () => {
    for (const voice of SHIMMER_VOICES) {
      const r = SHIMMER_RECIPES[voice];
      expect(r.tailMs, voice).toBeLessThanOrEqual(MAX_SHIMMER_MS);
      for (let v = 0; v < r.variants.length; v++) {
        const x = renderShimmer(voice, RATE, v);
        expect(x.length, voice).toBe(Math.ceil((r.tailMs / 1000) * RATE));
        let peak = 0;
        for (const s of x) {
          expect(Number.isFinite(s)).toBe(true);
          peak = Math.max(peak, Math.abs(s));
        }
        expect(peak, voice).toBeCloseTo(0.9, 5);
        expect(Math.abs(x[x.length - 1]!), voice).toBeLessThan(1e-6);
        expect(renderShimmer(voice, RATE, v)).toEqual(x);
      }
      expect(shimmerSeconds(voice)).toBe(r.tailMs / 1000);
    }
  });

  it('a gun alternates its notes shot by shot; the variants differ', () => {
    const a = renderShimmer('conjure-autocannon', RATE, 0);
    const b = renderShimmer('conjure-autocannon', RATE, 1);
    expect(a).not.toEqual(b);
    expect(renderShimmer('conjure-autocannon', RATE, 2)).toEqual(a);
  });

  it('the power-down falls: its notes go down the scale and it is short', () => {
    const r = SHIMMER_RECIPES.collapse;
    const steps = r.notes.map((n) => n.step);
    for (let i = 1; i < steps.length; i++) expect(steps[i]!).toBeLessThanOrEqual(steps[i - 1]!);
    expect(r.notes.every((n) => (n.fall ?? 0) > 0)).toBe(true);
    expect(r.drain!.to).toBeLessThan(r.drain!.from);
    // Smaller pass (owner 2026-12-08, "too big"): about half a second (v50: 1.1 s), and still a clear fall.
    expect(r.tailMs).toBeGreaterThanOrEqual(500);
    expect(r.tailMs).toBeLessThanOrEqual(600);
    expect(steps[0]! - steps[steps.length - 1]!).toBeGreaterThanOrEqual(15);
  });

  it('the smaller pass: rings are short, the ripple ward and the Arcshell back are small', () => {
    expect(MAX_SHIMMER_MS).toBeLessThanOrEqual(900);
    for (const voice of SHIMMER_VOICES) if (voice.startsWith('conjure-') && voice !== 'conjure-railgun') expect(SHIMMER_RECIPES[voice].tailMs, voice).toBeLessThanOrEqual(300);
    expect(SHIMMER_RECIPES.ripple.notes.length).toBeLessThanOrEqual(3);
    expect(SHIMMER_RECIPES.ripple.tailMs).toBeLessThanOrEqual(400);
    expect(SHIMMER_RECIPES.restore.tailMs).toBeLessThanOrEqual(400);
  });

  it('rapid fire thins a gun shimmer instead of a wall of chimes; other voices are not gated', () => {
    expect(shimmerGate('conjure-plasma', 60)).toBe(0);
    expect(shimmerGate('conjure-plasma', 150)).toBeGreaterThan(0.5);
    expect(shimmerGate('conjure-plasma', 150)).toBeLessThan(1);
    expect(shimmerGate('conjure-railgun', 2000)).toBe(1);
    expect(shimmerGate('conjure-autocannon', Number.NaN)).toBe(0);
    expect(shimmerGate('ward', 10)).toBe(1);
    expect(shimmerGate('collapse', 0)).toBe(1);
  });

  it('the engine and beam loops close without a seam', () => {
    for (const which of SHIMMER_LOOPS) {
      for (const p of loopPartials(which)) {
        for (const f of [p.freq - p.beat / 2, p.freq + p.beat / 2, p.lfo]) expect(Number.isInteger(Math.round(f * SHIMMER_LOOP_SECONDS * 1e9) / 1e9), `${which} ${f}`).toBe(true);
      }
      const x = renderShimmerLoop(which, RATE);
      expect(x.length).toBe(SHIMMER_LOOP_SECONDS * RATE);
      // The jump from the last sample back to the first is no bigger than any step inside the loop.
      let largest = 0;
      for (let i = 1; i < x.length; i++) largest = Math.max(largest, Math.abs(x[i]! - x[i - 1]!));
      expect(Math.abs(x[0]! - x[x.length - 1]!), which).toBeLessThanOrEqual(largest);
    }
  });
});

describe('shimmer in the mix', () => {
  // The cues that carry the shimmer: the player's own magic only. A new one is a decision, so this list is exact.
  const SHIMMERED: Readonly<Record<string, string>> = {
    'combat.autocannon': 'conjure-autocannon',
    'combat.pulse-laser': 'conjure-pulse',
    'combat.ion': 'conjure-ion',
    'combat.railgun': 'conjure-railgun',
    'combat.plasma': 'conjure-plasma',
    'combat.shield-hit': 'ward',
    'spell.ripple': 'ripple',
    'spell.cast': 'cast',
    'spell.arc': 'arc',
    'spell.sunseed': 'sunseed',
    'spell.fold': 'fold',
    'combat.arcshell-down': 'collapse',
    'combat.arcshell-up': 'restore',
  };

  it('every player gun conjures a shimmer; exactly the player magic cues carry one', () => {
    for (const gun of ['module.weapon.autocannon-mk1', 'module.weapon.pulse-laser-mk1', 'module.weapon.ion-cannon-mk1', 'module.weapon.railgun-mk1', 'module.weapon.plasma-lance-mk1', 'module.weapon.autocannon-mk1.heavy']) {
      expect(cue(weaponCue(gun).cue).shimmer?.voice, gun).toMatch(/^conjure-/);
    }
    const shimmered = Object.fromEntries(manifest.cues.filter((c) => c.shimmer).map((c) => [c.id, c.shimmer!.voice]));
    expect(shimmered).toEqual(SHIMMERED);
  });

  it('enemy fire and hostile hits keep their sound: no shimmer for the Red Wake, scavengers or anyone else', () => {
    for (const id of ['combat.enemy-fire', 'combat.near-miss', 'combat.shield-resist', 'combat.deflect', 'combat.missile-launch', 'combat.missile-hit', 'combat.hull-hit', 'creature.glass-chime', 'combat.phase-on', 'combat.explosion']) expect(cue(id).shimmer, id).toBeUndefined();
    // A hit on a hostile's shield is theirs, not the Arcshell.
    expect(cueForEvent({ type: 'HostileHit', enemy: 'e', shield: 100, hull: 0, deflected: 0, damageType: 'energy' })).toBe('combat.shield-resist');
  });

  it('spells and the ripple ward route to their own shimmered cues', () => {
    const cast = { button: 0, slot: 's', module: 'm', shieldCost: 1, readyTick: 1, x: 0, y: 0, heading: 0 };
    expect(cueForEvent({ type: 'SpellCast', spell: 'arc-chain', ...cast })).toBe('spell.cast');
    expect(cueForEvent({ type: 'SpellCast', spell: 'sunseed', ...cast })).toBe('spell.cast');
    expect(cueForEvent({ type: 'SpellCast', spell: 'fold', ...cast })).toBe('spell.fold');
    expect(cueForEvent({ type: 'ArcChained', cast: 'c', links: [{ target: 't', missile: false, fromX: 0, fromY: 0, x: 1, y: 1, damage: 1 }] })).toBe('spell.arc');
    expect(cueForEvent({ type: 'ArcChained', cast: 'c', links: [] })).toBeNull();
    expect(cueForEvent({ type: 'SeedBurst', cast: 'c', x: 0, y: 0, radius: 1, hits: 0, missiles: 0 })).toBe('spell.sunseed');
    expect(cueForEvent({ type: 'WardRippled', reduced: 100 })).toBe('spell.ripple');
    // The spells keep the recorded sound they borrowed before R6.
    expect(cue('spell.cast').sample?.file).toBe(cue('creature.glass-chime').sample?.file);
    expect(cue('spell.fold').sample?.file).toBe(cue('combat.phase-on').sample?.file);
    expect(cue('spell.arc').sample?.file).toBe(cue('combat.ion').sample?.file);
    expect(cue('spell.sunseed').sample?.file).toBe(cue('combat.explosion').sample?.file);
  });

  it('shimmer gains stay inside their bound and under the sound they sit on', () => {
    for (const c of manifest.cues) {
      if (!c.shimmer) continue;
      expect(c.shimmer.gain, c.id).toBeGreaterThan(0);
      expect(c.shimmer.gain, c.id).toBeLessThanOrEqual(SHIMMER_MAX_GAIN);
      // On a cue with a recorded sound, the shimmer is a layer under it, not over it.
      if (c.sample) expect(c.shimmer.gain, c.id).toBeLessThan(c.sample.gain);
      expect(cueDuration(c), c.id).toBeLessThanOrEqual(2);
    }
    for (const which of SHIMMER_LOOPS) {
      const def = manifest.shimmerLoops[which];
      expect(def.gain).toBeGreaterThan(0);
      // A continuous shimmer stays well under the loop it shimmers on.
      expect(def.gain).toBeLessThanOrEqual(0.04);
    }
    // Smaller pass: every shimmer at least about 5 dB under v50's (the ripple and the return about 8 dB), and the
    // power-down quieter than any spell's bloom was.
    const V50: Readonly<Record<string, number>> = { 'combat.autocannon': 0.22, 'combat.pulse-laser': 0.16, 'combat.ion': 0.18, 'combat.railgun': 0.22, 'combat.plasma': 0.15, 'combat.shield-hit': 0.13, 'spell.ripple': 0.11, 'spell.cast': 0.25, 'spell.arc': 0.22, 'spell.sunseed': 0.28, 'spell.fold': 0.16, 'combat.arcshell-down': 0.32, 'combat.arcshell-up': 0.16 };
    for (const [id, old] of Object.entries(V50)) expect(20 * Math.log10(cue(id).shimmer!.gain / old), id).toBeLessThanOrEqual(-4.9);
    for (const id of ['spell.ripple', 'combat.arcshell-up']) expect(20 * Math.log10(cue(id).shimmer!.gain / V50[id]!), id).toBeLessThanOrEqual(-7.9);
    expect(manifest.shimmerLoops.engine.group).toBe(manifest.loops.find((l) => l.id === 'loop.engine')!.group);
    // The schema refuses a shimmer over its bound, and a cue with nothing to play.
    const raw = JSON.parse(JSON.stringify(manifest)) as { cues: { shimmer?: { gain: number }; layers: unknown[] }[] };
    raw.cues.find((c) => c.shimmer)!.shimmer!.gain = SHIMMER_MAX_GAIN + 0.01;
    expect(() => parseManifest(raw)).toThrow();
    const empty = JSON.parse(JSON.stringify(manifest)) as { cues: { shimmer?: unknown; layers: unknown[] }[] };
    const silent = empty.cues.find((c) => c.shimmer && c.layers.length === 0)!;
    delete silent.shimmer;
    expect(() => parseManifest(empty)).toThrow(/layers or a shimmer/);
  });

  it('the engine shimmer rises with speed and is silent at rest; the beam shimmers while it cuts', () => {
    expect(engineShimmer(0)).toBe(0);
    expect(engineShimmer(0.2)).toBe(0);
    expect(engineShimmer(0.5)).toBeCloseTo(0.5, 5);
    expect(engineShimmer(1)).toBe(1);
    expect(engineShimmer(3)).toBe(1);
    const s = { ...createNewGame(content), tutorial: { step: content.tutorialSteps.length - 1, skipped: true, lessons: [], replay: null } } as GameState;
    expect(loopLevels(content, { ...s, ship: { ...s.ship, vx: 0, vy: 0 } }, 0, false).shimmer.engine).toBe(0);
    expect(loopLevels(content, { ...s, ship: { ...s.ship, vx: 10_000, vy: 0 } }, 0, false).shimmer.engine).toBe(1);
    const rock = s.asteroids[0]!;
    expect(loopLevels(content, { ...s, target: rock.id, mining: { active: true, accumulator: 0 } }, 0, false).shimmer.beam).toBe(1);
    expect(loopLevels(content, s, 0, false).shimmer.beam).toBe(0);
    expect(loopLevels(content, { ...s, ship: { ...s.ship, vx: 10_000, vy: 0 } }, 0, true)).toEqual(QUIET_LOOPS);
  });
});

describe('the Arcshell power-down', () => {
  const r = (shield: number, max = 100_000, docked = false): ArcshellReading => ({ shield, max, docked });

  it('plays once as the bar reaches zero, and once as it comes back', () => {
    const frames = [r(50_000), r(10_000), r(0), r(0), r(0), r(120), r(4_000), r(0), r(0)];
    const heard: string[] = [];
    let before: ArcshellReading | null = null;
    for (const f of frames) {
      heard.push(...arcshellCues(before, f));
      before = f;
    }
    // Two depletions, two power-downs; one return between them.
    expect(heard).toEqual([ARCSHELL_DOWN_CUE, ARCSHELL_UP_CUE, ARCSHELL_DOWN_CUE]);
  });

  it('is silent on the first frame, across a dock, a capacity change, and on a hull with no Arcshell', () => {
    expect(arcshellCues(null, r(0))).toEqual([]);
    expect(arcshellCues(r(5_000, 100_000, true), r(0))).toEqual([]);
    expect(arcshellCues(r(5_000), r(0, 100_000, true))).toEqual([]);
    expect(arcshellCues(r(0, 100_000, true), r(100_000))).toEqual([]);
    expect(arcshellCues(r(5_000, 100_000), r(0, 80_000))).toEqual([]);
    expect(arcshellCues(r(0, 0), r(0, 0))).toEqual([]);
  });

  it('reads the real ship: a new game starts with a charged Arcshell', () => {
    const s = createNewGame(content);
    const reading = arcshellReading(content, s);
    expect(reading.max).toBeGreaterThan(0);
    expect(reading.docked).toBe(s.dockedAt !== null);
    expect(cue(ARCSHELL_DOWN_CUE).layers).toEqual([]);
    expect(cue(ARCSHELL_DOWN_CUE).shimmer?.voice).toBe('collapse');
    expect(MIN_GAP_MS[ARCSHELL_DOWN_CUE]).toBeGreaterThan(0);
  });

  it('the director plays it once per depletion from the frames it reads, and never writes the state', () => {
    const played: string[] = [];
    const engine = { setLoops: () => undefined, setTheme: () => undefined, setMood: () => undefined, play: (id: string) => played.push(id) } as unknown as WebAudioEngine;
    let clock = 0;
    const director = new AudioDirector(content, engine, () => clock);
    const start: GameState = { ...createNewGame(content), dockedAt: null };
    const max = arcshellReading(content, start).max;
    const frame = (shield: number): void => {
      const state = { ...start, combat: { ...start.combat, shield } };
      const frozen = JSON.stringify(state.combat);
      director.onFrame(state, false);
      expect(JSON.stringify(state.combat)).toBe(frozen);
      clock += 1000;
    };
    for (const shield of [max, max / 2, 0, 0, 0, 1_000, max, 0]) frame(shield);
    expect(played.filter((id) => id === ARCSHELL_DOWN_CUE)).toHaveLength(2);
    expect(played.filter((id) => id === ARCSHELL_UP_CUE)).toHaveLength(1);
  });
});
