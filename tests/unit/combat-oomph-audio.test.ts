import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AudioDirector } from '../../src/app/audio-director.ts';
import { audioManifest, cueDuration, parseManifest } from '../../src/audio/manifest.ts';
import { BODY_VOICES, bodySeed, bodyVariants, renderBody } from '../../src/audio/body-voice.ts';
import {
  admitVoice,
  combatLayers,
  cueForEvent,
  cueForEventIn,
  EDITION_LEVEL,
  editionOf,
  fireVoiceCue,
  HIT_TIER,
  hitFamilies,
  hitTier,
  incomingKind,
  levelJitter,
  MAX_IMPACTS_PER_FRAME,
  MAX_VOICES,
  MIN_GAP_MS,
  playerFires,
  shotLevel,
  TIER_LEVEL,
  VOICE_LIFE_MS,
  weaponCue,
  weaponFamily,
  type Layer,
} from '../../src/audio/routing.ts';
import { EDITION_TONE, EDITIONS, fireVoice, MAX_VOICE_MS, renderWeaponVoice, voiceMs, WEAPON_FAMILIES, WEAPON_VOICES, type Edition, type WeaponFamily } from '../../src/audio/weapon-voice.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import type { Command } from '../../src/domain/commands.ts';
import { HITSTOP } from '../../src/render/hit-juice.ts';
import { shipStats } from '../../src/domain/stats.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { NO_CHEATS, startTester, testerChoices, testerCommand, testerFoesLeft, testerSlots, type TesterRound } from '../../src/domain/tester.ts';
import type { WebAudioEngine } from '../../src/platform/audio/web-audio-engine.ts';

/**
 * M7-COMBAT-OOMPH, the sound side (owner 2026-12-13: "lets work on the combat oomph factor, i want it to feel more
 * meaningful with each hit, and each weapon to have unique appropriate sound effects"). Sound is presentation only:
 * everything here is decided from events and state, and nothing is written back.
 */

const content = bundledContent();
const manifest = audioManifest();
const RATE = 44100;
const cue = (id: string) => {
  const c = manifest.cues.find((x) => x.id === id);
  if (!c) throw new Error(`no cue ${id}`);
  return c;
};
const MODULE: Readonly<Record<WeaponFamily, string>> = {
  autocannon: 'module.weapon.autocannon-mk1',
  pulse: 'module.weapon.pulse-laser-mk1',
  ion: 'module.weapon.ion-cannon-mk1',
  railgun: 'module.weapon.railgun-mk1',
  missile: 'module.weapon.missile-rack-mk1',
  plasma: 'module.weapon.plasma-lance-mk1',
};
const moduleOf = (family: WeaponFamily, edition: Edition): string => (edition === 'standard' ? MODULE[family] : `${MODULE[family]}.${edition}`);

/** A few plain measurements of a render: energy shares under 200 Hz and over 4 kHz, the time it takes to fall 30 dB. */
function features(x: Float32Array): { low: number; high: number; fallMs: number; zcr: number; energy: number } {
  const cut = (hz: number): number => 1 - Math.exp((-2 * Math.PI * hz) / RATE);
  let a = 0, c = 0, low = 0, high = 0, all = 0, zc = 0, peak = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    a += cut(200) * (v - a);
    c += cut(4000) * (v - c);
    low += a * a;
    high += (v - c) ** 2;
    all += v * v;
    if (i > 0 && Math.sign(v) !== Math.sign(x[i - 1]!)) zc++;
    peak = Math.max(peak, Math.abs(v));
  }
  const win = Math.round(0.005 * RATE);
  let last = 0;
  for (let i = 0; i < x.length; i += win) {
    let m = 0;
    for (let j = i; j < Math.min(x.length, i + win); j++) m = Math.max(m, Math.abs(x[j]!));
    if (m > peak * 0.0316) last = i;
  }
  return { low: low / all, high: high / all, fallMs: (last / RATE) * 1000, zcr: zc / x.length, energy: all / RATE };
}
/** Averaged over every variant the engine renders, so one lucky seed proves nothing. */
function avg(voice: (typeof WEAPON_VOICES)[number]): ReturnType<typeof features> {
  const fs = Array.from({ length: bodyVariants(voice) }, (_, n) => features(renderWeaponVoice(voice, RATE, bodySeed(voice, n))));
  const mean = (k: keyof ReturnType<typeof features>): number => fs.reduce((s, f) => s + f[k], 0) / fs.length;
  return { low: mean('low'), high: mean('high'), fallMs: mean('fallMs'), zcr: mean('zcr'), energy: mean('energy') };
}

// ---------- A real round to route against ----------

function say(t: TesterRound, body: Omit<Command, 'id'>): TesterRound {
  const r = testerCommand(content, t, { ...body, id: `oomph-test.${t.state.tick}.${body.type}` } as Command);
  return r.ok ? r.value.round : t;
}
/** A Wasp with an autocannon and a railgun (by fitting index 0 and 1), a Helix shield frigate selected. */
function arena(): { state: GameState; foe: EnemyState; ac: number; rail: number } {
  const hull = 'hull.helix.wasp';
  const slots = testerSlots(content, hull).filter((s) => s.type === 'weapon');
  const takes = (slot: string, m: string): boolean => testerChoices(content, hull, slot).some((x) => x.id === m);
  const acSlot = slots.find((s) => takes(s.id, MODULE.autocannon))!;
  const railSlot = slots.find((s) => s.id !== acSlot.id && takes(s.id, MODULE.railgun))!;
  const r = startTester(content, { hull, fit: { [acSlot.id]: MODULE.autocannon, [railSlot.id]: MODULE.railgun }, enemies: ['enemy.helix.shield-frigate'], distance: 200, cheats: NO_CHEATS }, 0);
  if (!r.ok) throw new Error(r.detail);
  let t = r.value;
  const foe = testerFoesLeft(t)[0]!;
  t = say(t, { type: 'SelectTarget', target: foe.id } as Omit<Command, 'id'>);
  const modules = shipStats(content, t.state).weapons.map((w) => w.module);
  return { state: t.state, foe, ac: modules.indexOf(MODULE.autocannon), rail: modules.indexOf(MODULE.railgun) };
}
const A = arena();
const FULL = (content.enemies.get(A.foe.def)!.hull + content.enemies.get(A.foe.def)!.shield) * 1000;
/** The arena with the frigate's hull set to `hullMilli` (after the hit). */
const withFoe = (over: Partial<EnemyState>): GameState => ({ ...A.state, encounter: { ...A.state.encounter, enemy: { ...A.foe, ...over } } });
function hit(part: { shield?: number; hull?: number; deflected?: number }, gun = A.ac, extra: Partial<Extract<GameEvent, { type: 'HostileHit' }>> = {}): Extract<GameEvent, { type: 'HostileHit' }> {
  const shield = part.shield ?? 0;
  const hull = part.hull ?? 0;
  const guns = shipStats(content, A.state).weapons.map((_, i) => (i === gun ? shield + hull : 0));
  return { type: 'HostileHit', enemy: A.foe.id, shield, hull, deflected: part.deflected ?? 0, damageType: 'kinetic', guns, ...extra };
}

/** A hit with no gun shares (a spell or a missile's own hit). */
function bare(part: { shield?: number; hull?: number }, extra: Partial<Extract<GameEvent, { type: 'HostileHit' }>>): Extract<GameEvent, { type: 'HostileHit' }> {
  const event = hit(part);
  return { type: event.type, enemy: event.enemy, shield: event.shield, hull: event.hull, deflected: event.deflected, damageType: event.damageType, ...extra };
}
const cues = (layers: readonly Layer[]): string[] => layers.map((l) => l.cue);

describe('M7-COMBAT-OOMPH: every gun sounds like itself', () => {
  it('each of the six guns and each edition fires its own voice with its recorded shot, at its edition level', () => {
    const seen = new Set<string>();
    for (const family of WEAPON_FAMILIES) {
      for (const edition of EDITIONS) {
        const module = moduleOf(family, edition);
        expect(content.modules.has(module), module).toBe(true);
        expect(weaponFamily(module)).toBe(family);
        expect(editionOf(module)).toBe(edition);
        const voice = fireVoiceCue(module)!;
        expect(voice).toBe(`combat.${fireVoice(family, edition)}`);
        // The voice cue plays the rendered voice of the same name, alone (no sample, no recipe).
        expect(cue(voice).body?.family).toBe(fireVoice(family, edition));
        expect(cue(voice).sample).toBeUndefined();
        expect(cue(voice).layers).toEqual([]);
        seen.add(voice);
        // The recorded shot is the standard gun's, as before (the rack's is its launch).
        if (family !== 'missile') expect(weaponCue(module).cue).toBe(weaponCue(MODULE[family]).cue);
      }
    }
    expect(seen.size).toBe(24);
    // Heavy-Duty louder, Precision a touch softer, Efficient clearly softer.
    expect(EDITION_LEVEL.heavy).toBeGreaterThan(EDITION_LEVEL.standard);
    expect(EDITION_LEVEL.efficient).toBeLessThan(EDITION_LEVEL.precision);
    expect(EDITION_LEVEL.precision).toBeLessThanOrEqual(EDITION_LEVEL.standard);
    // Not a gun: no voice.
    expect(fireVoiceCue('module.mining.laser-mk1')).toBeNull();
  });

  it('the frame loop plays each firing gun with its voice and its edition level', () => {
    const s = { ...A.state, combat: { ...A.state.combat, firing: true } };
    const ahead = { ...A.foe, x: s.ship.x + Math.sin(s.ship.heading) * 120, y: s.ship.y - Math.cos(s.ship.heading) * 120 };
    const firing = { ...s, encounter: { ...s.encounter, enemy: ahead } };
    const fires = playerFires(content, firing);
    expect(fires.length).toBeGreaterThan(0);
    for (const f of fires) {
      const module = shipStats(content, firing).weapons.find((w) => w.slot === f.slot)!.module;
      expect(f.voice).toBe(fireVoiceCue(module));
      expect(f.level).toBeCloseTo(shotLevel('player', f.cue) * EDITION_LEVEL[editionOf(module)], 6);
    }
  });

  it('a missile launch of yours adds the rack\'s voice for its edition; a hostile\'s does not', () => {
    const launch = (from: string, gun?: number): GameEvent => ({ type: 'MissileLaunched', missile: 'm', from, target: 't', ...(gun === undefined ? {} : { gun }) });
    expect(combatLayers(content, A.state, [launch('player')])).toEqual([{ cue: 'combat.fire-missile', level: 1 }]);
    expect(combatLayers(content, A.state, [launch('enemy.instance.4')])).toEqual([]);
  });

  it('renders are finite, peak-normalised, inside their length, faded to silence and the same for the same seed', () => {
    for (const voice of WEAPON_VOICES) {
      const x = renderWeaponVoice(voice, RATE, 77);
      expect(x.length, voice).toBe(Math.ceil((voiceMs(voice) / 1000) * RATE));
      expect(voiceMs(voice)).toBeLessThanOrEqual(MAX_VOICE_MS);
      expect(x.every(Number.isFinite), voice).toBe(true);
      expect(Math.max(...x.map(Math.abs)), voice).toBeCloseTo(0.95, 3);
      expect(Math.abs(x[x.length - 1]!), voice).toBeLessThan(1e-3);
      expect(renderWeaponVoice(voice, RATE, 77)).toEqual(x);
      // Variants differ (a little: same instrument).
      expect(renderWeaponVoice(voice, RATE, 78)).not.toEqual(x);
    }
    // Every voice is in the manifest's list; any other name is refused.
    for (const v of WEAPON_VOICES) expect(BODY_VOICES).toContain(v);
    const raw = JSON.parse(readFileSync('content/audio.json', 'utf8')) as { cues: { id: string; body?: { family: string } }[] };
    raw.cues.find((c) => c.id === 'combat.fire-railgun')!.body!.family = 'fire-banjo';
    expect(() => parseManifest(raw)).toThrow();
  });

  it('the six fire voices are clearly different from one another', () => {
    const f = Object.fromEntries(WEAPON_FAMILIES.map((family) => [family, avg(fireVoice(family, 'standard'))])) as Record<WeaponFamily, ReturnType<typeof features>>;
    // A distance on plain measurements: low and high shares, the 30 dB fall (per 100 ms) and the zero-crossing rate.
    const d = (a: ReturnType<typeof features>, b: ReturnType<typeof features>): number => Math.hypot(a.low - b.low, (a.high - b.high) * 2, (a.fallMs - b.fallMs) / 100, (a.zcr - b.zcr) * 10);
    for (const a of WEAPON_FAMILIES) for (const b of WEAPON_FAMILIES) if (a < b) expect(d(f[a], f[b]), `${a} vs ${b}`).toBeGreaterThan(0.08);
    // What each is: the railgun's tail rings longest of the shots, the pulse laser is clipped shortest; the rack's hiss and
    // the plasma's sear carry more top than the autocannon's chug.
    for (const other of ['autocannon', 'pulse', 'ion', 'plasma'] as const) expect(f.railgun.fallMs, other).toBeGreaterThan(f[other].fallMs);
    for (const other of WEAPON_FAMILIES) if (other !== 'pulse') expect(f.pulse.fallMs, other).toBeLessThan(f[other].fallMs);
    expect(f.missile.high).toBeGreaterThan(f.autocannon.high);
    expect(f.plasma.high).toBeGreaterThan(f.autocannon.high);
  });

  it('editions are the same gun played differently: Heavy-Duty deeper and longer, Precision tighter and brighter, Efficient lighter', () => {
    expect(EDITION_TONE.heavy.pitch).toBeLessThan(1);
    expect(EDITION_TONE.heavy.weight).toBeGreaterThan(1);
    expect(EDITION_TONE.precision.bright).toBeGreaterThan(1);
    expect(EDITION_TONE.precision.length).toBeLessThan(1);
    expect(EDITION_TONE.efficient.bright).toBeLessThan(1);
    expect(EDITION_TONE.efficient.weight).toBeLessThan(1);
    for (const family of WEAPON_FAMILIES) {
      const std = avg(fireVoice(family, 'standard'));
      const heavy = avg(fireVoice(family, 'heavy'));
      const precision = avg(fireVoice(family, 'precision'));
      const efficient = avg(fireVoice(family, 'efficient'));
      expect(heavy.low, family).toBeGreaterThan(std.low);
      expect(heavy.fallMs, family).toBeGreaterThan(std.fallMs);
      expect(precision.high, family).toBeGreaterThan(std.high);
      expect(precision.fallMs, family).toBeLessThan(std.fallMs);
      // The top end against everything over the sub: Precision's leans brighter, Efficient's softer.
      const tilt = (x: ReturnType<typeof features>): number => x.high / (1 - x.low);
      expect(tilt(precision), family).toBeGreaterThan(tilt(std));
      expect(tilt(efficient), family).toBeLessThan(tilt(std));
      // Lighter: less low end as heard (the render's low energy at the edition's level), Heavy-Duty more.
      const lowHeard = (x: ReturnType<typeof features>, e: Edition): number => x.low * x.energy * EDITION_LEVEL[e] ** 2;
      expect(lowHeard(efficient, 'efficient'), family).toBeLessThan(lowHeard(std, 'standard'));
      expect(lowHeard(heavy, 'heavy'), family).toBeGreaterThan(lowHeard(std, 'standard'));
    }
  });
});

describe('M7-COMBAT-OOMPH: every hit on a hostile is heard', () => {
  it('a clean hull hit is no longer silent: the clank and the gun\'s impact (it was drawn, not heard)', () => {
    const e = hit({ hull: 0.05 * FULL });
    expect(cueForEvent(e)).toBe('combat.hull-clank');
    expect(cueForEventIn(content, withFoe({ hull: A.foe.hull - e.hull }), e)).toBe('combat.hull-clank');
    expect(cues(combatLayers(content, withFoe({ hull: A.foe.hull - e.hull }), [e]))).toEqual(['combat.impact-autocannon']);
  });

  it('each kind of hit plays its surface and the gun\'s impact, scaled by its size', () => {
    const s = withFoe({});
    // On the shield: the shimmer, the impact softer (the shield caught it).
    const shield = hit({ shield: 0.05 * FULL });
    expect(cueForEvent(shield)).toBe('combat.shield-resist');
    expect(combatLayers(content, s, [shield])).toEqual([{ cue: 'combat.impact-autocannon', level: TIER_LEVEL.solid * 0.7 }]);
    // Turned by armour: the ricochet and a light impact.
    const turned = { ...hit({ deflected: 4000 }), guns: [0, 0] };
    expect(cueForEvent(turned)).toBe('combat.deflect');
    const landed: GameEvent = { type: 'ShotLanded', shooter: 'player', target: A.foe.id, gun: A.ac, tick: 1 };
    expect(combatLayers(content, s, [landed, turned])).toEqual([{ cue: 'combat.impact-autocannon-light', level: TIER_LEVEL.tick * 0.8 }]);
    // A small hull hit is a tick: the light impact.
    const small = hit({ hull: 0.01 * FULL });
    expect(hitTier(small.hull, FULL)).toBe('tick');
    expect(combatLayers(content, withFoe({ hull: A.foe.hull - small.hull }), [small])).toEqual([{ cue: 'combat.impact-autocannon-light', level: TIER_LEVEL.tick }]);
    // A big one (hit-juice's crit share) the full impact and the crunch under it.
    const big = hit({ hull: (HITSTOP.critShare / 1000) * FULL });
    expect(hitTier(big.hull, FULL)).toBe('heavy');
    expect(combatLayers(content, withFoe({ hull: A.foe.hull - big.hull }), [big])).toEqual([{ cue: 'combat.impact-autocannon', level: TIER_LEVEL.heavy }, { cue: 'combat.impact-crunch', level: 1 }]);
    // Through the shield onto plate: the clank joins the shimmer.
    const through = hit({ shield: 0.02 * FULL, hull: 0.02 * FULL });
    expect(cues(combatLayers(content, withFoe({ hull: A.foe.hull - through.hull }), [through]))).toEqual(['combat.impact-autocannon', 'combat.hull-clank']);
    expect(HIT_TIER.heavyPermille).toBe(HITSTOP.critShare);
  });

  it('the impact is the gun that hit: by its share of the damage, a spell by its type, a missile\'s own hit the rack\'s', () => {
    const modules = shipStats(content, A.state).weapons.map((w) => w.module);
    const both = { ...hit({ hull: 30_000 }), guns: modules.map((_, i) => (i === A.rail ? 20_000 : i === A.ac ? 10_000 : 0)) };
    expect(hitFamilies(both, modules).map((f) => f.family)).toEqual(['railgun', 'autocannon']);
    expect(cues(combatLayers(content, withFoe({ hull: A.foe.hull - 30_000 }), [both]))).toEqual(['combat.impact-railgun', 'combat.impact-autocannon']);
    const spell = bare({ hull: 1000 }, { spell: true, damageType: 'ion' });
    expect(hitFamilies(spell, modules)).toEqual([{ family: 'ion', dealt: 1000 }]);
    const missile = bare({ hull: 1000 }, { damageType: 'explosive' });
    expect(hitFamilies(missile, modules)).toEqual([{ family: 'missile', dealt: 1000 }]);
    // A slug or a warhead is never a tick, even on a boss.
    expect(hitTier(1, 1_000_000, 'railgun')).toBe('solid');
    expect(hitTier(1, 1_000_000, 'missile')).toBe('solid');
    expect(hitTier(1, 1_000_000, 'plasma')).toBe('tick');
    // A target that is gone (its killing hit) or unknown counts as a solid hit.
    expect(hitTier(5000, 0)).toBe('solid');
    expect(hitTier(Number.NaN, FULL)).toBe('solid');
    // Every gun's impact exists in both forms.
    for (const family of WEAPON_FAMILIES) for (const form of ['', '-light']) expect(cue(`combat.impact-${family}${form}`).body?.family).toBe(`impact-${family}${form}`);
  });

  it('many hits in one frame are thinned: at most two impacts, the biggest first and the second softer', () => {
    const modules = shipStats(content, A.state).weapons.map((w) => w.module);
    const spell = bare({ hull: 900 }, { spell: true, damageType: 'energy' });
    const missile = bare({ hull: 5000 }, { damageType: 'explosive' });
    const rail = { ...hit({ hull: 20_000 }), guns: modules.map((_, i) => (i === A.rail ? 20_000 : 0)) };
    const layers = combatLayers(content, withFoe({ hull: A.foe.hull - 25_900 }), [spell, missile, rail]);
    const impacts = layers.filter((l) => l.cue.startsWith('combat.impact-'));
    expect(impacts.length).toBe(MAX_IMPACTS_PER_FRAME);
    expect(impacts[0]!.cue).toBe('combat.impact-railgun');
    expect(impacts[1]!.cue).toBe('combat.impact-missile');
    expect(impacts[1]!.level).toBeLessThan(impacts[0]!.level);
  });

  it('a ship taken under a quarter of its hull groans once; a creature never clanks or groans', () => {
    const max = content.enemies.get(A.foe.def)!.hull * 1000;
    const e = hit({ hull: Math.round(max * 0.1) });
    // From 30% to 20%: the groan.
    expect(cues(combatLayers(content, withFoe({ hull: Math.round(max * 0.2) }), [e]))).toContain('combat.hull-groan');
    // Already under a quarter (from 20% to 10%): no groan again.
    expect(cues(combatLayers(content, withFoe({ hull: Math.round(max * 0.1) }), [e]))).not.toContain('combat.hull-groan');
    // Two hits in one frame that cross together: one groan.
    const half = hit({ hull: Math.round(max * 0.05) });
    expect(cues(combatLayers(content, withFoe({ hull: Math.round(max * 0.2) }), [half, half])).filter((c) => c === 'combat.hull-groan')).toHaveLength(1);
    // Destroyed (no longer flying): the kill's boom, not a groan.
    expect(cues(combatLayers(content, { ...A.state, encounter: { ...A.state.encounter, enemy: null } }, [e]))).not.toContain('combat.hull-groan');
    // A creature: the gun's impact alone.
    const lurker = withFoe({ def: 'enemy.fauna.lurker', hull: 20_000 });
    const onLurker = hit({ hull: 100_000 });
    expect(cueForEventIn(content, lurker, onLurker)).toBeNull();
    expect(cues(combatLayers(content, lurker, [onLurker])).some((c) => c === 'combat.hull-groan' || c === 'combat.hull-clank')).toBe(false);
    expect(cues(combatLayers(content, lurker, [onLurker]))[0]).toMatch(/^combat\.impact-autocannon/);
  });
});

describe('M7-COMBAT-OOMPH: the hits you take', () => {
  const stats = shipStats(content, A.state);
  const full = (stats.shieldMax + stats.hullMax) * 1000;
  const shooter = (def: string): { state: GameState; landed: GameEvent } => {
    const foe = { ...A.foe, def };
    return { state: { ...A.state, encounter: { ...A.state.encounter, enemy: foe } }, landed: { type: 'ShotLanded', shooter: foe.id, target: 'player', gun: 0, tick: 1 } };
  };

  it('carry what fired them: a round, a beam or a warhead; a hazard adds nothing', () => {
    const round = shooter('enemy.red-wake.skirmisher');
    const beam = shooter('enemy.red-wake.runner');
    expect(incomingKind(content, round.state, [round.landed])).toBe('kinetic');
    expect(incomingKind(content, beam.state, [beam.landed])).toBe('energy');
    expect(incomingKind(content, A.state, [{ type: 'MissileHit', missile: 'm', target: 'player', shield: 0, hull: 1, x: 0, y: 0 }])).toBe('blast');
    expect(incomingKind(content, A.state, [{ type: 'RamHit', enemy: 'e' }])).toBe('kinetic');
    expect(incomingKind(content, A.state, [{ type: 'ShipHit', shield: 0, hull: 5 }])).toBeNull();
    // A hit with no known source (spores, band ice) is told by its own cues.
    expect(combatLayers(content, A.state, [{ type: 'ShipHit', shield: 0, hull: Math.round(full * 0.05) }])).toEqual([]);
  });

  it('louder as they grow, softer on the Arcshell, and a big one adds the heavy layer', () => {
    const { state, landed } = shooter('enemy.red-wake.skirmisher');
    const on = (shield: number, hull: number): readonly Layer[] => combatLayers(content, state, [landed, { type: 'ShipHit', shield: Math.round(full * shield), hull: Math.round(full * hull) }]);
    const small = on(0, 0.01);
    const solid = on(0, 0.06);
    const big = on(0, 0.2);
    expect(cues(small)).toEqual(['combat.incoming-kinetic']);
    expect(cues(solid)).toEqual(['combat.incoming-kinetic']);
    expect(cues(big)).toEqual(['combat.incoming-kinetic', 'combat.incoming-heavy']);
    expect(small[0]!.level).toBeLessThan(solid[0]!.level);
    expect(solid[0]!.level).toBeLessThan(big[0]!.level);
    const shielded = on(0.06, 0);
    expect(shielded[0]!.level).toBeLessThan(solid[0]!.level);
    expect(on(0.2, 0).find((l) => l.cue === 'combat.incoming-heavy')!.level).toBeLessThan(big.find((l) => l.cue === 'combat.incoming-heavy')!.level);
    // The heavy layer is the lowest sound of the set.
    const lowShare = (id: string): number => features(renderBody(cue(id).body!.family, RATE, 1)).low;
    expect(lowShare('combat.incoming-heavy')).toBeGreaterThan(lowShare('combat.incoming-energy'));
    // The base cues keep their split.
    expect(cueForEvent({ type: 'ShipHit', shield: 5, hull: 0 })).toBe('combat.shield-hit');
    expect(cueForEvent({ type: 'ShipHit', shield: 0, hull: 5 })).toBe('combat.hull-hit');
  });
});

describe('M7-COMBAT-OOMPH: mix discipline', () => {
  // One cue per rendered voice; the hostile guns' cues (M7-COMBAT-POLISH) replay the fire voices under their own ids and
  // are checked in tests/unit/combat-polish-audio.test.ts.
  const NEW = manifest.cues.filter((c) => c.body && c.body.family !== 'ion' && !c.id.startsWith('combat.hostile-')).map((c) => c.id);

  it('every new hit cue is spaced and voice-limited; fire voices are thinned by the engine\'s body gate', () => {
    expect(NEW.length).toBe(WEAPON_VOICES.length);
    for (const id of NEW) {
      expect(cueDuration(cue(id)), id).toBeLessThanOrEqual(MAX_VOICE_MS / 1000);
      if (id.startsWith('combat.fire-')) continue;
      expect(MIN_GAP_MS[id], id).toBeGreaterThanOrEqual(120);
      expect(MAX_VOICES[id], id).toBeGreaterThanOrEqual(1);
      expect(MAX_VOICES[id], id).toBeLessThanOrEqual(2);
    }
    // The shield shimmer and ricochet now sound on most hits (they were 650 and 450 ms apart).
    expect(MIN_GAP_MS['combat.shield-resist']).toBe(300);
    expect(MIN_GAP_MS['combat.deflect']).toBe(250);
  });

  it('a voice over its limit is dropped until an older one has finished', () => {
    let starts: readonly number[] = [];
    const tryAt = (t: number): boolean => {
      const r = admitVoice(starts, t, 2);
      starts = r.starts;
      return r.admit;
    };
    expect(tryAt(0)).toBe(true);
    expect(tryAt(100)).toBe(true);
    expect(tryAt(200)).toBe(false);
    expect(tryAt(VOICE_LIFE_MS + 1)).toBe(true);
    expect(admitVoice([1, 2, 3], 4, undefined).admit).toBe(true);
    // Level variation stays small and safe.
    expect(levelJitter(0)).toBeCloseTo(0.92, 6);
    expect(levelJitter(1)).toBeCloseTo(1.08, 6);
    expect(levelJitter(Number.NaN)).toBe(1);
  });

  it('through the director, a plasma lance\'s burn (a hit every tick) and two guns rippling never stack past the limits', () => {
    const plays: { id: string; at: number; level: number }[] = [];
    let now = 0;
    const engine = { play: (id: string, level = 1) => plays.push({ id, at: now, level }), setLoops: () => undefined, setTheme: () => undefined, setMood: () => undefined } as unknown as WebAudioEngine;
    const director = new AudioDirector(content, engine, () => now);
    const modules = shipStats(content, A.state).weapons.map((w) => w.module);
    for (let tick = 0; tick < 120; tick++) {
      now = (tick * 1000) / 30;
      const ac = tick % 4 === 0 ? 15_000 : 0;
      const rail = tick % 30 === 0 ? 120_000 : 0;
      const events: GameEvent[] = [{ ...hit({ hull: 2000 + ac + rail }), guns: modules.map((_, i) => (i === A.ac ? 2000 + ac : i === A.rail ? rail : 0)) }, { type: 'HostileHit', enemy: A.foe.id, shield: 500, hull: 0, deflected: 0, damageType: 'energy', spell: true }];
      director.onEvents(events, withFoe({ hull: 400_000 }));
    }
    const by = new Map<string, number[]>();
    for (const p of plays) by.set(p.id, [...(by.get(p.id) ?? []), p.at]);
    // Every hit cue spaced by its gap and never more voices at once than its limit.
    for (const [id, times] of by) {
      for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!, id).toBeGreaterThanOrEqual((MIN_GAP_MS[id] ?? 30) - 1e-9);
      const max = MAX_VOICES[id];
      if (max !== undefined) for (const t of times) expect(times.filter((u) => u <= t && t - u < VOICE_LIFE_MS).length, id).toBeLessThanOrEqual(max);
    }
    // Heard: the clank, the autocannon's and the railgun's impacts and the crunch under the slug.
    expect([...by.keys()]).toEqual(expect.arrayContaining(['combat.hull-clank', 'combat.impact-railgun', 'combat.impact-crunch']));
    expect([...by.keys()].some((k) => k.startsWith('combat.impact-autocannon'))).toBe(true);
    // At most two impacts on any one frame.
    const frames = new Map<number, number>();
    for (const p of plays) if (p.id.startsWith('combat.impact-') && p.id !== 'combat.impact-crunch') frames.set(p.at, (frames.get(p.at) ?? 0) + 1);
    expect(Math.max(...frames.values())).toBeLessThanOrEqual(MAX_IMPACTS_PER_FRAME);
    // Each play's level varies a little around its routed level.
    const levels = new Set(plays.filter((p) => p.id === 'combat.hull-clank').map((p) => p.level.toFixed(4)));
    expect(levels.size).toBeGreaterThan(1);
  });

  it('your shot stays louder than theirs (M6-COMBAT-03), with the new voices and layers counted', () => {
    interface Entry { file: string; rmsDb: number }
    const index = new Map(((JSON.parse(readFileSync('audio/pixellab/clean/index.json', 'utf8')) as { entries: Entry[] }).entries).map((e) => [e.file, e]));
    const sampleDb = (id: string, scale = 1): number => index.get(cue(id).sample!.file)!.rmsDb + 20 * Math.log10(cue(id).sample!.gain * scale);
    const voiceDb = (id: string, scale = 1): number => {
      const b = cue(id).body!;
      const x = renderBody(b.family, RATE, bodySeed(b.family, 0));
      let s = 0;
      for (const v of x) s += v * v;
      return 10 * Math.log10(s / x.length) + 20 * Math.log10(b.gain * scale);
    };
    const sum = (...db: number[]): number => 10 * Math.log10(db.reduce((a, d) => a + 10 ** (d / 10), 0));
    const theirs = Math.max(sum(sampleDb('combat.enemy-fire'), sampleDb('combat.hull-hit')), sum(sampleDb('combat.enemy-fire'), sampleDb('combat.shield-hit')));
    // Their shot with a solid hit on your hull and its new layer.
    const theirsLayered = sum(sampleDb('combat.enemy-fire'), sampleDb('combat.hull-hit'), voiceDb('combat.incoming-kinetic', 0.8));
    for (const family of WEAPON_FAMILIES) {
      for (const edition of EDITIONS) {
        const module = moduleOf(family, edition);
        const shot = family === 'missile' ? 'combat.missile-launch' : weaponCue(module).cue;
        const level = shotLevel('player', shot) * (family === 'missile' ? 1 : EDITION_LEVEL[edition]);
        const yours = sum(sampleDb(shot, level), voiceDb(fireVoiceCue(module)!, family === 'missile' ? EDITION_LEVEL[edition] : level));
        expect(yours - theirs, module).toBeGreaterThanOrEqual(3);
        // An Efficient gun plays softer by design; every other edition also clears their shot with its new hit layer.
        if (edition !== 'efficient') expect(yours - theirsLayered, module).toBeGreaterThanOrEqual(3);
      }
    }
  });
});
