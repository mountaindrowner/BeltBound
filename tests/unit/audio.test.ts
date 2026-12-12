import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { audioManifest, cueDuration, parseManifest } from '../../src/audio/manifest.ts';
import { barEvents, pitchClasses, STEPS_PER_BAR } from '../../src/audio/music.ts';
import { cueForEvent, jumpCue, layerGains, loopLevels, MIN_GAP_MS, MOOD_HOLD_MS, nextMood, playerFire, wantedMood } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { onNoseGun } from '../integration/helpers.ts';

const content = bundledContent();
const manifest = audioManifest();
const cueIds = new Set(manifest.cues.map((c) => c.id));
const loopIds = new Set(manifest.loops.map((l) => l.id));

describe('audio manifest', () => {
  it('parses, has no duplicate ids, and rejects a broken recipe', () => {
    expect(manifest.cues.length).toBeGreaterThan(30);
    const raw = JSON.parse(readFileSync('content/audio.json', 'utf8')) as { cues: { id: string }[] };
    raw.cues.push({ ...raw.cues[0]! });
    expect(() => parseManifest(raw)).toThrow(/duplicate id/);
  });

  it('every cue the code asks for exists, and every cue in the manifest is used', () => {
    const sources = ['src/audio/routing.ts', 'src/app/audio-director.ts', 'src/app/main.ts', 'src/platform/audio/web-audio-engine.ts', 'src/app/front-end.ts', 'src/render/intro-script.ts'].map((f) => readFileSync(f, 'utf8')).join('\n');
    const asked = new Set([...sources.matchAll(/'((?:ui|ship|mining|combat|industry|explore|alien|faction|comms|mission|title|intro|hazard|creature|expedition|fauna|scan|vault|lab|spell|dock)\.[a-z-]+)'/g)].map((m) => m[1]!));
    // Content asks too: each monitor theme's opening cue (content/monitors.json, M6-UI-CRT-01) must exist.
    for (const t of content.monitors.themes.values()) asked.add(t.boot.cue);
    // And each sector's signature sound pool (content/ambience.json, M7-WORLD-02).
    for (const pool of content.ambience.sounds.values()) for (const id of pool.cues) asked.add(id);
    for (const id of asked) expect(cueIds.has(id), `${id} is asked for but not in content/audio.json`).toBe(true);
    // Chapter 6 sounds (batch M5-ART-04) ship ahead of the chapter 6 mechanics, which route them on their own
    // branch. TEMPORARY: this list must be empty once that branch is merged; an entry that is routed fails here.
    const awaitingRoute = new Set<string>([]);
    for (const id of cueIds) expect(asked.has(id) || awaitingRoute.has(id), `${id} is never played`).toBe(true);
    for (const id of Object.keys(MIN_GAP_MS)) expect(cueIds.has(id)).toBe(true);
    const loopsAsked = new Set([...sources.matchAll(/'(loop\.[a-z.-]+)'/g)].map((m) => m[1]!));
    for (const id of loopIds) expect(loopsAsked.has(id) || awaitingRoute.has(id), `${id} is never started`).toBe(true);
    for (const id of awaitingRoute) {
      expect(cueIds.has(id) || loopIds.has(id), `${id} awaits routing but is not in content/audio.json`).toBe(true);
      expect(asked.has(id) || loopsAsked.has(id), `${id} is routed now: remove it from the awaiting list`).toBe(false);
    }
  });

  it('cues are short, and UI cues are short and quieter than combat (masterplan §11 mix reference)', () => {
    for (const c of manifest.cues) expect(cueDuration(c), c.id).toBeLessThanOrEqual(c.id === 'ship.lane' ? 3 : 2);
    const ui = manifest.cues.filter((c) => c.ui);
    const combat = manifest.cues.filter((c) => c.id.startsWith('combat.'));
    expect(ui.length).toBeGreaterThan(4);
    for (const c of ui) expect(cueDuration(c), c.id).toBeLessThanOrEqual(0.4);
    expect(Math.max(...ui.map((c) => c.gain))).toBeLessThan(Math.max(...combat.map((c) => c.gain)));
    expect(ui.reduce((a, c) => a + c.gain, 0) / ui.length).toBeLessThan(combat.reduce((a, c) => a + c.gain, 0) / combat.length);
  });
});

describe('music', () => {
  it('every open system has a theme; themes name real systems', () => {
    for (const t of manifest.music) expect(content.systems.has(t.system)).toBe(true);
    for (const s of content.systems.values()) if (s.sectors.length > 0) expect(manifest.music.some((t) => t.use === 'region' && t.system === s.id), s.id).toBe(true);
  });

  it('the title screen and the story intro have their own themes, and only region themes follow a system', () => {
    expect(manifest.music.filter((t) => t.use === 'title').map((t) => t.title)).toEqual(['Beltborn Title']);
    expect(manifest.music.filter((t) => t.use === 'story').map((t) => t.title)).toEqual(['Small Kindnesses']);
    const regional = manifest.music.filter((t) => t.use === 'region');
    expect(new Set(regional.map((t) => t.system)).size).toBe(regional.length);
  });

  it('bars are deterministic, stay inside the bar, and melodic notes stay in key', () => {
    for (const t of manifest.music) {
      const keys = pitchClasses(t);
      for (let bar = 0; bar < t.progression.length * 2; bar++) {
        const notes = barEvents(t, bar);
        expect(notes).toEqual(barEvents(t, bar));
        for (const n of notes) {
          expect(n.step).toBeGreaterThanOrEqual(0);
          expect(n.step + n.steps).toBeLessThanOrEqual(STEPS_PER_BAR);
          if (n.voice === 'pad' || n.voice === 'bass' || n.voice === 'arp') {
            const midi = Math.round(69 + 12 * Math.log2(n.freq / 440));
            expect(keys.has(((midi % 12) + 12) % 12), `${t.id} bar ${bar} ${n.voice} ${midi}`).toBe(true);
          }
        }
      }
      // The progression loops: bar n and bar n + its length are identical.
      expect(barEvents(t, t.progression.length)).toEqual(barEvents(t, 0));
    }
    // The Klykk theme counts in clicks; Anchor does not.
    expect(barEvents(manifest.music.find((t) => t.system === 'system.cinder')!, 0).some((n) => n.voice === 'click')).toBe(true);
    expect(barEvents(manifest.music.find((t) => t.system === 'system.anchor')!, 0).some((n) => n.voice === 'click')).toBe(false);
  });

  it('layers stack by mood and moods change only after holding (debounce)', () => {
    expect(layerGains('explore')).toEqual({ base: 1, tension: 0, combat: 0 });
    expect(layerGains('combat').combat).toBe(1);
    let m = { mood: 'explore' as const, pending: null, since: 0 } as Parameters<typeof nextMood>[0];
    m = nextMood(m, 'combat', 1000);
    expect(m.mood).toBe('explore');
    m = nextMood(m, 'combat', 1000 + MOOD_HOLD_MS.combat - 1);
    expect(m.mood).toBe('explore');
    m = nextMood(m, 'combat', 1000 + MOOD_HOLD_MS.combat);
    expect(m.mood).toBe('combat');
    // A brief lull does not drop the combat layer...
    m = nextMood(m, 'explore', 5000);
    m = nextMood(m, 'explore', 5000 + MOOD_HOLD_MS.explore - 1);
    expect(m.mood).toBe('combat');
    // ...and flickering back resets the wait.
    m = nextMood(m, 'combat', 9500);
    m = nextMood(m, 'explore', 9600);
    m = nextMood(m, 'explore', 9600 + MOOD_HOLD_MS.explore);
    expect(m.mood).toBe('explore');
  });
});

describe('routing', () => {
  // The gun on the Kestrel's fixed nose mount (its arc limited), not on its main mount (M7-MAIN-GUNS).
  const base = (): GameState => ({ ...onNoseGun(createNewGame(content)), tutorial: { step: content.tutorialSteps.length - 1, skipped: true, lessons: [], replay: null } });

  it('events map to cues; gate jumps sound, lane jumps use their own cue', () => {
    expect(cueForEvent({ type: 'ShipHit', shield: 300, hull: 0 })).toBe('combat.shield-hit');
    expect(cueForEvent({ type: 'ShipHit', shield: 0, hull: 300 })).toBe('combat.hull-hit');
    expect(cueForEvent({ type: 'ReputationBandChanged', faction: 'f', from: 'neutral', to: 'trusted' })).toBe('faction.better');
    expect(cueForEvent({ type: 'ReputationBandChanged', faction: 'f', from: 'neutral', to: 'restricted' })).toBe('faction.worse');
    expect(cueForEvent({ type: 'MiningStopped', reason: 'manual' })).toBeNull();
    expect(jumpCue([{ type: 'SectorChanged', from: 'a', to: 'b' }])).toBe('ship.jump');
    expect(jumpCue([{ type: 'LaneJumped', gate: 'g', fuel: 1, system: 's' }, { type: 'SectorChanged', from: 'a', to: 'b' }])).toBeNull();
  });

  it('loops follow state: quiet docked or paused, the mining texture follows the ore', () => {
    const s = base();
    expect(loopLevels(content, { ...s, dockedAt: 'station.anchor.dock-nine' }, 1, false).engine).toBe(0);
    expect(loopLevels(content, s, 1, true)).toMatchObject({ engine: 0, mining: null });
    const ice = s.asteroids.find((a) => a.resource === 'resource.water-ice')!;
    expect(loopLevels(content, { ...s, target: ice.id, mining: { active: true, accumulator: 0 } }, 0, false).mining).toBe('loop.mining.ice');
    const vent = content.sectors.get('sector.cinder.ember-ring')!.hazards[0]!;
    expect(loopLevels(content, { ...s, sectorId: 'sector.cinder.ember-ring', asteroids: [], ship: { ...s.ship, x: vent.x, y: vent.y } }, 0, false).vent).toBe(true);
  });

  it('the player weapon sounds only while really firing at a target in range and in arc, in its own timbre and cadence', () => {
    const s = base();
    // Ahead of the Kestrel's fixed forward gun (M6-COMBAT-01 firing arcs).
    const ahead = { x: s.ship.x + Math.sin(s.ship.heading) * 100, y: s.ship.y - Math.cos(s.ship.heading) * 100 };
    const enemy = { id: 'enemy.instance.1', def: 'enemy.red-wake.skirmisher', x: ahead.x, y: ahead.y, heading: 0, hull: 140_000, shield: 0, lastHitTick: 0, mode: 'attack' as const, cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
    const firing: GameState = { ...s, encounter: { ...s.encounter, enemy }, target: enemy.id, combat: { ...s.combat, firing: true } };
    // Two heavy rounds a second (M6-COMBAT-01: slower, bigger starter shots).
    expect(playerFire(content, firing)).toEqual({ cue: 'combat.autocannon', perSecond: 2 });
    expect(playerFire(content, { ...firing, combat: { ...firing.combat, firing: false } })).toBeNull();
    // Abeam to port, where the Kestrel's own hull stands between its fixed gun and the target (out of its arc,
    // M6-COMBAT-05): silent.
    const abeam = { x: s.ship.x - Math.cos(s.ship.heading) * 100, y: s.ship.y - Math.sin(s.ship.heading) * 100 };
    expect(playerFire(content, { ...firing, encounter: { ...firing.encounter, enemy: { ...enemy, ...abeam } } })).toBeNull();
    expect(playerFire(content, { ...firing, encounter: { ...firing.encounter, enemy: { ...enemy, x: s.ship.x + 900 } } })).toBeNull();
  });

  it('the mood reads the situation: calm docked, combat when attacked, tension near danger', () => {
    const s = base();
    expect(wantedMood(content, { ...s, dockedAt: 'station.anchor.dock-nine' }, 9999)).toBe('calm');
    expect(wantedMood(content, s, 9999)).toBe('explore');
    const enemy = { id: 'e', def: 'enemy.red-wake.skirmisher', x: s.ship.x + 200, y: s.ship.y, heading: 0, hull: 1000, shield: 0, lastHitTick: 0, mode: 'attack' as const, cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
    expect(wantedMood(content, { ...s, encounter: { ...s.encounter, enemy } }, 9999)).toBe('combat');
    expect(wantedMood(content, { ...s, encounter: { ...s.encounter, enemy: { ...enemy, mode: 'approach', x: s.ship.x + 900 } } }, 9999)).toBe('tension');
    expect(wantedMood(content, { ...s, combat: { ...s.combat, hull: 10_000 } }, 9999)).toBe('tension');
  });
});
