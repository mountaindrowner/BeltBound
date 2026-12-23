import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AudioDirector } from '../../src/app/audio-director.ts';
import { bodySeed, bodyVariants, renderBody } from '../../src/audio/body-voice.ts';
import { audioManifest } from '../../src/audio/manifest.ts';
import {
  combatLayers,
  cueForEvent,
  EDITION_LEVEL,
  editionOf,
  enemyFireOnArrival,
  fireVoiceCue,
  HOSTILE_FIRE_GAP_MS,
  HOSTILE_FIRE_PER_FRAME,
  HOSTILE_FIRE_VOICES,
  HOSTILE_FAMILIES,
  hostileFireCue,
  hostileFireLevel,
  hostileFires,
  MAX_VOICES,
  MIN_GAP_MS,
  SECOND_IMPACT,
  shotLevel,
  VOICE_LIFE_MS,
  volleyCue,
  volleyLayers,
  VOLLEY_LEVEL,
  weaponCue,
} from '../../src/audio/routing.ts';
import { EDITIONS, fireVoice, renderWeaponVoice, volleyVoice, WEAPON_FAMILIES, type Edition, type WeaponFamily } from '../../src/audio/weapon-voice.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import type { Command } from '../../src/domain/commands.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import type { EnemyState, GameEvent, GameState, ShotState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { NO_CHEATS, startTester, testerChoices, testerCommand, testerFoesLeft, testerSlots, type TesterRound } from '../../src/domain/tester.ts';
import type { WebAudioEngine } from '../../src/platform/audio/web-audio-engine.ts';

/**
 * M7-COMBAT-POLISH, the sound side (owner approved "combat cleanup", 2026-12-23): hostile guns fire with the gun-family
 * voices (src/audio/weapon-voice.ts) under yours, inside a shared voice pool; a charged volley's release plays the guns'
 * own voices with a heavier tail instead of the railgun's or the autocannon's shot. Sound only: decided from events and
 * state, nothing written back.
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

function say(t: TesterRound, body: Omit<Command, 'id'>): TesterRound {
  const r = testerCommand(content, t, { ...body, id: `polish-test.${t.state.tick}.${body.type}` } as Command);
  return r.ok ? r.value.round : t;
}
/** A Wasp with an autocannon and a railgun, a Red Wake skirmisher selected 200 away. */
function arena(): { state: GameState; foe: EnemyState; ac: number; rail: number } {
  const hull = 'hull.helix.wasp';
  const slots = testerSlots(content, hull).filter((s) => s.type === 'weapon');
  const takes = (slot: string, m: string): boolean => testerChoices(content, hull, slot).some((x) => x.id === m);
  const acSlot = slots.find((s) => takes(s.id, MODULE.autocannon))!;
  const railSlot = slots.find((s) => s.id !== acSlot.id && takes(s.id, MODULE.railgun))!;
  const r = startTester(content, { hull, fit: { [acSlot.id]: MODULE.autocannon, [railSlot.id]: MODULE.railgun }, enemies: ['enemy.red-wake.skirmisher'], distance: 200, cheats: NO_CHEATS }, 0);
  if (!r.ok) throw new Error(r.detail);
  let t = r.value;
  const foe = testerFoesLeft(t)[0]!;
  t = say(t, { type: 'SelectTarget', target: foe.id } as Omit<Command, 'id'>);
  const modules = shipStats(content, t.state).weapons.map((w) => w.module);
  return { state: t.state, foe, ac: modules.indexOf(MODULE.autocannon), rail: modules.indexOf(MODULE.railgun) };
}
const A = arena();

/** A hostile of `def` at (dx, dy) from the ship. */
function foe(id: string, def: string, dx: number, dy: number): EnemyState {
  const d = content.enemies.get(def)!;
  return { id, def, x: A.state.ship.x + dx, y: A.state.ship.y + dy, heading: 0, hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
}
/** A shot from `from` (a hostile) leaving at (x, y) on `tick`, at the player. */
function shotFrom(from: EnemyState, tick: number, n: number, type: ShotState['type'] = 'kinetic'): ShotState {
  return { id: `shot.${n}`, from: from.id, target: 'player', gun: 0, weapon: from.def, x: from.x, y: from.y, ax: A.state.ship.x, ay: A.state.ship.y, tx: A.state.ship.x, ty: A.state.ship.y, speed: 200, firedTick: tick, arriveTick: tick + 20, endTick: tick + 30, hit: true, pass: null, passed: false, damage: 1000, type, hullPermille: 1000, shieldPermille: 1000, disablePermille: 0 };
}
function withFoes(foes: readonly EnemyState[], shots: readonly ShotState[], tick = A.state.tick): GameState {
  const [lead, ...wing] = foes;
  return { ...A.state, tick, encounter: { ...A.state.encounter, enemy: lead ?? null, wing: [...wing] }, systems: { ...A.state.systems, shots: [...shots] } };
}

describe('hostile guns sound like their gun family', () => {
  it('each gun crew has a voice by its shot\'s damage type, the hand-set ships and its weight; creatures and the beacon keep the shared cue', () => {
    const at = (def: string): string | null => hostileFireCue(content, def, content.enemies.get(def)!.weapon.type);
    expect(at('enemy.red-wake.skirmisher')).toBe('combat.hostile-autocannon');
    expect(at('enemy.scavenger.gnat')).toBe('combat.hostile-autocannon-efficient');
    expect(at('enemy.red-wake.runner')).toBe('combat.hostile-pulse');
    expect(at('enemy.red-wake.breaker')).toBe('combat.hostile-autocannon-heavy');
    expect(at('enemy.red-wake.crownbreaker')).toBe('combat.hostile-autocannon-heavy');
    expect(at('enemy.helix.patrol-corvette')).toBe('combat.hostile-pulse-precision');
    expect(at('enemy.helix.shield-frigate')).toBe('combat.hostile-pulse-heavy');
    expect(at('enemy.meridian.sentry')).toBe('combat.hostile-ion');
    for (const def of ['enemy.fauna.shardling', 'enemy.creature.comet-maw', 'enemy.creature.glassmother', 'enemy.fauna.lurker', 'enemy.meridian.beacon']) expect(at(def), def).toBeNull();
    // An ion shot from a kinetic ship sounds as an ion cannon (the shot's type decides, a phase's weapon included).
    expect(hostileFireCue(content, 'enemy.red-wake.skirmisher', 'ion')).toBe('combat.hostile-ion');
    expect(hostileFireCue(content, 'enemy.nobody', 'kinetic')).toBeNull();
  });

  it('every hostile cue the mapping can give exists and plays the player\'s fire voice of that family and edition, alone', () => {
    for (const family of HOSTILE_FAMILIES) {
      for (const edition of EDITIONS) {
        const id = edition === 'standard' ? `combat.hostile-${family}` : `combat.hostile-${family}-${edition}`;
        const c = cue(id);
        expect(c.body?.family, id).toBe(fireVoice(family, edition));
        expect(c.body?.gain, id).toBe(cue(`combat.${fireVoice(family, edition)}`).body?.gain);
        expect(c.sample, id).toBeUndefined();
        expect(c.layers, id).toEqual([]);
        // Its own id, so a hostile's play never gates your gun's voice in the engine.
        expect(id).not.toBe(fireVoiceCue(moduleOf(family, edition)));
      }
    }
    for (const def of content.enemies.values()) for (const type of ['kinetic', 'energy', 'ion', 'explosive'] as const) {
      const id = hostileFireCue(content, def.id, type);
      if (id !== null) expect(manifest.cues.some((c) => c.id === id), id).toBe(true);
    }
  });

  it('a shot is heard as it leaves the gun: fresh shots only, nearest first, at most two a frame, never your own', () => {
    const near = foe('enemy.instance.81', 'enemy.red-wake.skirmisher', 0, -120);
    const far = foe('enemy.instance.82', 'enemy.helix.patrol-corvette', 0, -400);
    const third = foe('enemy.instance.83', 'enemy.red-wake.runner', 200, -200);
    const crab = foe('enemy.instance.84', 'enemy.fauna.shardling', 60, -60);
    const t = A.state.tick;
    const mine: ShotState = { ...shotFrom(near, t, 1), from: 'player', target: near.id, weapon: MODULE.autocannon };
    const s = withFoes([far, near, third, crab], [shotFrom(far, t, 2, 'energy'), shotFrom(near, t, 3), shotFrom(third, t, 4, 'energy'), shotFrom(crab, t, 5), mine, shotFrom(near, t - 3, 6)]);
    const heard = hostileFires(content, s, t - 1);
    expect(heard.length).toBe(HOSTILE_FIRE_PER_FRAME);
    expect(heard[0]).toEqual({ cue: 'combat.hostile-autocannon', level: hostileFireLevel('combat.hostile-autocannon') });
    expect(heard[1]!.cue).toBe('combat.hostile-pulse');
    // Farther shooters are a little softer, never under half.
    expect(heard[1]!.level).toBeLessThan(hostileFireLevel('combat.hostile-pulse'));
    expect(heard[1]!.level).toBeGreaterThanOrEqual(hostileFireLevel('combat.hostile-pulse') * 0.5);
    // Nothing fresh after this tick; nothing while docked.
    expect(hostileFires(content, s, t)).toEqual([]);
    expect(hostileFires(content, { ...s, dockedAt: 'station.dock-nine' }, t - 1)).toEqual([]);
  });

  it('the shared cue on arrival stays only for what is not a gun crew\'s shot', () => {
    const gunner = foe('enemy.instance.81', 'enemy.red-wake.skirmisher', 0, -120);
    const crab = foe('enemy.instance.84', 'enemy.fauna.shardling', 60, -60);
    const s = withFoes([gunner, crab], []);
    const hitBy = (shooter: string): GameEvent[] => [{ type: 'ShotLanded', shooter, target: 'player', gun: 0, tick: s.tick }, { type: 'ShipHit', shield: 0, hull: 2000 }];
    expect(enemyFireOnArrival(content, s, hitBy(gunner.id))).toBe(false);
    expect(enemyFireOnArrival(content, s, hitBy(crab.id))).toBe(true);
    expect(enemyFireOnArrival(content, s, [{ type: 'ShotMissed', shooter: gunner.id, target: 'player', gun: 0, tick: s.tick, pass: 'left' }])).toBe(false);
    expect(enemyFireOnArrival(content, s, [{ type: 'ShotMissed', shooter: crab.id, target: 'player', gun: 0, tick: s.tick, pass: 'left' }])).toBe(true);
    // A hit with no shot behind it (a missile, a ram) keeps it.
    expect(enemyFireOnArrival(content, s, [{ type: 'ShipHit', shield: 0, hull: 2000 }])).toBe(true);
    expect(enemyFireOnArrival(content, s, [])).toBe(false);
  });

  it('through the director, a big fight stays clear: a gap per cue, a shared pool of three, and no shared cue for gun shots', () => {
    const plays: { id: string; at: number; level: number }[] = [];
    let now = 0;
    const engine = { play: (id: string, level = 1) => plays.push({ id, at: now, level }), setLoops: () => undefined, setTheme: () => undefined, setMood: () => undefined } as unknown as WebAudioEngine;
    const director = new AudioDirector(content, engine, () => now);
    // Six skirmishers and runners firing on their beats (every 9 ticks, staggered) for four seconds.
    const foes = Array.from({ length: 6 }, (_, i) => foe(`enemy.instance.${90 + i}`, i % 2 === 0 ? 'enemy.red-wake.skirmisher' : 'enemy.red-wake.runner', (i - 3) * 40, -150));
    let n = 100;
    let shots: ShotState[] = [];
    const start = A.state.tick;
    for (let tick = start; tick < start + 120; tick++) {
      now = ((tick - start) * 1000) / 30;
      shots = shots.filter((x) => x.arriveTick > tick);
      foes.forEach((f, i) => {
        if ((tick + i * 2) % 9 === 0) shots.push(shotFrom(f, tick, n++, i % 2 === 0 ? 'kinetic' : 'energy'));
      });
      const s = withFoes(foes, shots, tick);
      const landed = shots.filter((x) => x.arriveTick === tick + 1);
      if (landed.length > 0) director.onEvents([{ type: 'ShotLanded', shooter: landed[0]!.from, target: 'player', gun: 0, tick }, { type: 'ShipHit', shield: 500, hull: 0 }], s);
      director.onFrame(s, false);
    }
    const hostile = plays.filter((p) => p.id.startsWith('combat.hostile-'));
    expect(new Set(hostile.map((p) => p.id))).toEqual(new Set(['combat.hostile-autocannon', 'combat.hostile-pulse']));
    for (const id of new Set(hostile.map((p) => p.id))) {
      const times = hostile.filter((p) => p.id === id).map((p) => p.at);
      for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!, id).toBeGreaterThanOrEqual(HOSTILE_FIRE_GAP_MS - 1e-9);
    }
    for (const p of hostile) expect(hostile.filter((q) => q.at <= p.at && p.at - q.at < VOICE_LIFE_MS).length).toBeLessThanOrEqual(HOSTILE_FIRE_VOICES);
    expect(hostile.length).toBeGreaterThan(8);
    // Their gun shots no longer sound the shared cue as they land; the hit sounds still play.
    expect(plays.some((p) => p.id === 'combat.enemy-fire')).toBe(false);
    expect(plays.some((p) => p.id === 'combat.shield-hit')).toBe(true);
  });

  it('their guns stay under yours: every gun and edition of yours at least 3 dB over a hostile voice with its hit on your hull, 6 dB over the voice alone', () => {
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
    const theirs = [...content.enemies.values()].map((d) => hostileFireCue(content, d.id, d.weapon.type)).filter((c): c is string => c !== null);
    expect(theirs.length).toBeGreaterThan(5);
    for (const family of WEAPON_FAMILIES) {
      for (const edition of EDITIONS) {
        const module = moduleOf(family, edition);
        const shot = family === 'missile' ? 'combat.missile-launch' : weaponCue(module).cue;
        const level = shotLevel('player', shot) * (family === 'missile' ? 1 : EDITION_LEVEL[edition]);
        const yours = sum(sampleDb(shot, level), voiceDb(fireVoiceCue(module)!, family === 'missile' ? EDITION_LEVEL[edition] : level));
        for (const id of theirs) {
          const voice = voiceDb(id, hostileFireLevel(id));
          expect(yours - sum(voice, sampleDb('combat.hull-hit')), `${module} vs ${id}`).toBeGreaterThanOrEqual(3);
          expect(yours - voice, `${module} vs ${id}`).toBeGreaterThanOrEqual(6);
        }
      }
    }
  });

  it('the hostile cues are routed only by the director\'s pool, not the per-cue limits', () => {
    for (const c of manifest.cues.filter((x) => x.id.startsWith('combat.hostile-'))) {
      expect(MAX_VOICES[c.id], c.id).toBeUndefined();
      expect(MIN_GAP_MS[c.id], c.id).toBeUndefined();
    }
  });
});

describe('a charged volley\'s release is the guns\' own', () => {
  const volley = (kind: 'full' | 'early' | 'light', guns: readonly number[]): Extract<GameEvent, { type: 'VolleyFired' }> => ({ type: 'VolleyFired', kind, strengthPermille: kind === 'full' ? 1000 : 500, guns, target: A.foe.id, x: 0, y: 0 });

  it('no longer the generic shot cue on the event', () => {
    for (const kind of ['full', 'early', 'light'] as const) expect(cueForEvent(volley(kind, [0]))).toBeNull();
  });

  it('a full volley: the heaviest gun\'s recorded shot, its release voice and a softer second family', () => {
    const layers = volleyLayers(content, A.state, volley('full', [A.ac, A.rail]));
    expect(layers).toEqual([
      { cue: weaponCue(MODULE.railgun).cue, level: shotLevel('player', weaponCue(MODULE.railgun).cue) },
      { cue: volleyCue('railgun'), level: VOLLEY_LEVEL.full },
      { cue: volleyCue('autocannon'), level: VOLLEY_LEVEL.full * SECOND_IMPACT },
    ]);
    // combatLayers carries it.
    expect(combatLayers(content, A.state, [volley('full', [A.ac])]).map((l) => l.cue)).toEqual([weaponCue(MODULE.autocannon).cue, volleyCue('autocannon')]);
  });

  it('an early one plays a little under; a tap (never charged) is the gun\'s ordinary fire voice; nothing fired is silent', () => {
    expect(volleyLayers(content, A.state, volley('early', [A.ac]))[1]).toEqual({ cue: volleyCue('autocannon'), level: VOLLEY_LEVEL.early });
    expect(VOLLEY_LEVEL.early).toBeLessThan(VOLLEY_LEVEL.full);
    expect(volleyLayers(content, A.state, volley('light', [A.ac]))).toEqual([{ cue: weaponCue(MODULE.autocannon).cue, level: 1 }, { cue: fireVoiceCue(MODULE.autocannon), level: 1 }]);
    expect(volleyLayers(content, A.state, volley('full', []))).toEqual([]);
    expect(volleyLayers(content, A.state, volley('full', [99]))).toEqual([]);
    expect(editionOf(MODULE.autocannon)).toBe('standard');
  });

  it('every family\'s release voice is its fire voice with a longer, heavier tail, inside the voice limit', () => {
    const energy = (x: Float32Array, from: number): number => {
      let e = 0;
      for (let i = Math.floor(from * RATE); i < x.length; i++) e += x[i]! * x[i]!;
      return e;
    };
    /** Energy under 200 Hz (both renders are peak-normalised to the same level). */
    const lowEnergy = (x: Float32Array): number => {
      const k = 1 - Math.exp((-2 * Math.PI * 200) / RATE);
      let a = 0, low = 0;
      for (const v of x) {
        a += k * (v - a);
        low += a * a;
      }
      return low;
    };
    for (const family of WEAPON_FAMILIES) {
      const id = volleyCue(family);
      expect(cue(id).body?.family).toBe(volleyVoice(family));
      expect(MIN_GAP_MS[id], id).toBeGreaterThanOrEqual(120);
      expect(MAX_VOICES[id], id).toBe(1);
      for (let n = 0; n < bodyVariants(volleyVoice(family)); n++) {
        const tail = renderWeaponVoice(volleyVoice(family), RATE, bodySeed(volleyVoice(family), n));
        const shot = renderWeaponVoice(fireVoice(family, 'standard'), RATE, bodySeed(fireVoice(family, 'standard'), n));
        expect(tail.length, family).toBeGreaterThan(shot.length);
        // More of its sound after a quarter second, and more low end (at least half again).
        expect(energy(tail, 0.25) / energy(tail, 0), family).toBeGreaterThan(energy(shot, 0.25) / Math.max(1e-12, energy(shot, 0)));
        expect(lowEnergy(tail), family).toBeGreaterThan(lowEnergy(shot) * 1.5);
      }
    }
  });
});
