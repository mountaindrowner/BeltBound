import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AudioDirector } from '../../src/app/audio-director.ts';
import { HAPTIC_FOR_SOUND, hapticForPress, hapticForSound, HapticsDirector, PRESS_TAP_ROUTE } from '../../src/app/haptics-director.ts';
import { cueForEvent, MIN_GAP_MS } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent } from '../../src/domain/state.ts';
import { HAPTIC_CUES, NoopHaptics, selectHaptics, VIBRATION_PATTERNS, WebVibrationHaptics, type HapticCue, type Haptics } from '../../src/platform/haptics/haptics.ts';
import type { WebAudioEngine } from '../../src/platform/audio/web-audio-engine.ts';
import { PressRouter } from '../../src/platform/input/press-router.ts';
import { hapticsTrace } from '../../tools/qa/m7-phys-haptics-trace.ts';

/**
 * Phone haptics (M7-PHYS-02-HAPTICS; paper docs/design/interactive-physicality-2026-12.md §5 proposal 2): the adapter
 * (Vibration API or nothing), the router keyed on the sounds, the rate limits, the switch, and that none of it touches
 * the game.
 */

const content = bundledContent();

/** A stubbed `navigator.vibrate` that records every pattern. */
function stubNavigator(): { nav: { vibrate: (p: number | number[]) => boolean }; calls: (number | number[])[] } {
  const calls: (number | number[])[] = [];
  return { nav: { vibrate: (p) => (calls.push(p), true) }, calls };
}

/** A fake adapter that records the cues asked for. */
function recorder(): Haptics & { cues: HapticCue[] } {
  const cues: HapticCue[] = [];
  return { supported: true, cues, play: (c) => void cues.push(c) };
}

describe('the adapter', () => {
  it('picks the Vibration API where navigator.vibrate is a function, and no-op otherwise (iPhone, desktop without it)', () => {
    const { nav } = stubNavigator();
    const web = selectHaptics(nav);
    expect(web).toBeInstanceOf(WebVibrationHaptics);
    expect(web.supported).toBe(true);
    for (const none of [null, undefined, {}, { vibrate: undefined }, { vibrate: true }, { vibrate: 'buzz' }]) {
      const h = selectHaptics(none);
      expect(h).toBeInstanceOf(NoopHaptics);
      expect(h.supported).toBe(false);
      expect(() => h.play('heavy')).not.toThrow();
    }
  });

  it('calls vibrate with the navigator as `this` (a detached navigator.vibrate throws in browsers)', () => {
    const seen: unknown[] = [];
    const nav = {
      vibrate(this: unknown, p: number | number[]): boolean {
        if (this !== nav) throw new TypeError('Illegal invocation');
        seen.push(p);
        return true;
      },
    };
    selectHaptics(nav).play('medium');
    expect(seen).toEqual([24]);
  });

  it('each cue sends its own short pattern', () => {
    const { nav, calls } = stubNavigator();
    const h = selectHaptics(nav);
    for (const cue of HAPTIC_CUES) h.play(cue);
    expect(Object.fromEntries(HAPTIC_CUES.map((c, i) => [c, calls[i]]))).toEqual({ light: 12, medium: 24, heavy: 45, selection: 8, success: [16, 60, 24], warning: [32, 70, 32] });
    // Crisp taps for discrete events: nothing longer than a fifth of a second in all.
    for (const cue of HAPTIC_CUES) {
      const p = VIBRATION_PATTERNS[cue];
      expect(typeof p === 'number' ? p : p.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(200);
    }
  });

  it('a browser that refuses or throws is harmless', () => {
    expect(() => new WebVibrationHaptics(() => false).play('heavy')).not.toThrow();
    expect(() => new WebVibrationHaptics(() => { throw new Error('policy'); }).play('heavy')).not.toThrow();
  });
});

describe('the router', () => {
  it('maps the listed sounds to their taps', () => {
    const expected: Record<string, HapticCue> = {
      'dock.clamp': 'medium',
      'ship.dock': 'medium',
      'mining.jaws-clamp': 'medium',
      'combat.hull-hit': 'heavy',
      'ui.select': 'selection',
      'mining.seam-crack': 'light',
      'mining.rock-break': 'medium',
      'ui.stamp': 'medium',
      'ui.lever': 'heavy',
      'ui.fit': 'heavy',
    };
    expect(Object.fromEntries(Object.entries(HAPTIC_FOR_SOUND).map(([id, r]) => [id, r.cue]))).toEqual(expected);
    // Through the real adapter: each mapped sound gives its cue's pattern.
    for (const [id, cue] of Object.entries(expected)) {
      const { nav, calls } = stubNavigator();
      new HapticsDirector(selectHaptics(nav), () => 0, () => true).onSound(id);
      const p = VIBRATION_PATTERNS[cue];
      expect(calls, id).toEqual([typeof p === 'number' ? p : [...p]]);
    }
  });

  it('the cues on this branch are the right events: clamps lock, the jaws grab, a hull hit, a selection', () => {
    expect(cueForEvent({ type: 'DockingPhase', station: 's', berth: 'b', phase: 'lock' })).toBe('dock.clamp');
    expect(cueForEvent({ type: 'Docked', station: 's' })).toBe('ship.dock');
    expect(cueForEvent({ type: 'RockGrabbed', rock: 'r', resource: 'resource.ferrite-ore', kind: 'large', units: 10, core: false })).toBe('mining.jaws-clamp');
    expect(cueForEvent({ type: 'ShipHit', shield: 0, hull: 300 })).toBe('combat.hull-hit');
    // A hit the shields take does not tap.
    expect(hapticForSound(cueForEvent({ type: 'ShipHit', shield: 300, hull: 0 })!)).toBeNull();
  });

  it('never on a gunshot, an ore unit, a shield hit or a near miss', () => {
    const quiet: GameEvent[] = [
      { type: 'OreExtracted', resource: 'resource.ferrite-ore', units: 1, asteroid: 'a' },
      { type: 'OreExtracted', resource: 'resource.xenon-gas', units: 1, asteroid: 'a' },
      { type: 'VolleyFired', kind: 'full', strengthPermille: 1000, guns: [0], target: null, x: 0, y: 0 },
      { type: 'VolleyFired', kind: 'light', strengthPermille: 300, guns: [0], target: null, x: 0, y: 0 },
      { type: 'MissileLaunched', missile: 'm', from: 'player', target: 'e' },
      { type: 'ShotMissed', shooter: 'e', target: 'player', gun: 0, tick: 0, pass: 'left' },
      { type: 'ShipHit', shield: 400, hull: 0 },
    ];
    for (const e of quiet) {
      const id = cueForEvent(e);
      expect(id === null || hapticForSound(id) === null, `${e.type} -> ${id}`).toBe(true);
    }
    // Every gun's cadence cue (played straight to the engine, never through a cue) is unmapped too.
    for (const id of ['combat.autocannon', 'combat.pulse-laser', 'combat.ion', 'combat.railgun', 'combat.missile-launch', 'combat.plasma', 'combat.enemy-fire', 'mining.pickup']) expect(hapticForSound(id), id).toBeNull();
  });

  it('a HUD tap ticks; a press (MISSILE, spells) and a hold (FIRE) do not', () => {
    const router = new PressRouter();
    const events = [...router.down(1, 'context', 'tap'), ...router.up(1, 'context'), ...router.down(2, 'fire', 'hold'), ...router.up(2, null), ...router.down(3, 'missile', 'press'), ...router.up(3, 'missile')];
    expect(events.map((e) => [e.type, hapticForPress(e)?.cue ?? null])).toEqual([['tap', 'selection'], ['hold-start', null], ['hold-end', null], ['press', null]]);
  });

  it('unknown cue ids are harmless: no tap, no throw', () => {
    const r = recorder();
    const d = new HapticsDirector(r, () => 0, () => true);
    for (const id of ['', 'no.such-cue', 'constructor', '__proto__', 'toString', 'hasOwnProperty', 'ui.selectx', 'UI.SELECT']) {
      expect(hapticForSound(id), id).toBeNull();
      expect(() => d.onSound(id)).not.toThrow();
    }
    expect(r.cues).toEqual([]);
  });
});

describe('rate limits', () => {
  it('every tap is at least as far apart as its sound may be', () => {
    for (const [id, route] of Object.entries(HAPTIC_FOR_SOUND)) expect(route.gapMs, id).toBeGreaterThanOrEqual(MIN_GAP_MS[id] ?? 30);
    expect(PRESS_TAP_ROUTE.gapMs).toBeGreaterThanOrEqual(MIN_GAP_MS['ui.select']!);
  });

  it('hull hits every tick for 3 s: the sound at its limit, the heavy tap at most once in 1.2 s', () => {
    const played: string[] = [];
    const r = recorder();
    let t = 0;
    const engine = { setLoops: () => undefined, setTheme: () => undefined, setMood: () => undefined, play: (id: string) => played.push(id) } as unknown as WebAudioEngine;
    const haptics = new HapticsDirector(r, () => t, () => true);
    const audio = new AudioDirector(content, engine, () => t, (id) => haptics.onSound(id));
    const state = createNewGame(content);
    const at: number[] = [];
    for (let i = 0; i < 90; i++) {
      t = (i * 1000) / 30;
      const before = r.cues.length;
      audio.onEvents([{ type: 'ShipHit', shield: 0, hull: 300 }], state);
      if (r.cues.length > before) at.push(t);
    }
    const hullSounds = played.filter((p) => p === 'combat.hull-hit').length;
    expect(hullSounds).toBeGreaterThan(10);
    expect(r.cues.every((c) => c === 'heavy')).toBe(true);
    expect(r.cues.length).toBe(3);
    expect(r.cues.length).toBeLessThan(hullSounds);
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeGreaterThanOrEqual(1200);
  });

  it('the clamps and the lock thunk half a second later tap once; a skipped dock still taps on the thunk', () => {
    const r = recorder();
    let t = 0;
    const d = new HapticsDirector(r, () => t, () => true);
    d.onSound('dock.clamp');
    t = 500;
    d.onSound('ship.dock');
    expect(r.cues).toEqual(['medium']);
    t = 10_000;
    d.onSound('ship.dock');
    expect(r.cues).toEqual(['medium', 'medium']);
  });

  it('crack steps are strongly limited; a menu tap and a HUD tap together tick once', () => {
    const r = recorder();
    let t = 0;
    const d = new HapticsDirector(r, () => t, () => true);
    for (let i = 0; i < 10; i++) {
      t = i * 100;
      d.onSound('mining.seam-crack');
    }
    expect(r.cues).toEqual(['light', 'light']);
    r.cues.length = 0;
    t = 5000;
    d.onSound('ui.select');
    d.onPress({ type: 'tap', control: 'context' });
    expect(r.cues).toEqual(['selection']);
    t = 5100;
    d.onPress({ type: 'tap', control: 'context' });
    expect(r.cues).toEqual(['selection', 'selection']);
  });

  it('through the audio director, taps never outnumber their sounds', () => {
    const { lines } = hapticsTrace();
    const sounds = lines.filter((l) => l.kind === 'sound');
    const taps = lines.filter((l) => l.kind === 'vibrate');
    // Every tap but the HUD tick comes with a sound at the same clock time.
    for (const tap of taps.filter((l) => l.scene !== 'hud')) expect(sounds.some((s) => s.t === tap.t && hapticForSound(s.what) !== null), `${tap.scene} ${tap.t}`).toBe(true);
    for (const id of Object.keys(HAPTIC_FOR_SOUND)) {
      const n = sounds.filter((s) => s.what === id).length;
      const tapped = taps.filter((tp) => sounds.some((s) => s.t === tp.t && s.what === id)).length;
      expect(tapped, id).toBeLessThanOrEqual(n);
    }
  });
});

describe('the Haptics switch', () => {
  it('off means no calls at all (sounds, HUD taps and the preview); on again taps', () => {
    const { nav, calls } = stubNavigator();
    let on = false;
    let t = 0;
    const d = new HapticsDirector(selectHaptics(nav), () => t, () => on);
    for (const id of Object.keys(HAPTIC_FOR_SOUND)) {
      t += 5000;
      d.onSound(id);
    }
    d.onPress({ type: 'tap', control: 'context' });
    d.preview('medium');
    expect(calls).toEqual([]);
    on = true;
    t += 5000;
    d.preview('medium');
    d.onSound('ui.lever');
    expect(calls).toEqual([24, 45]);
  });

  it('on an unsupported device nothing is asked of the adapter, whatever the switch says', () => {
    let asked = 0;
    const noop: Haptics = { supported: false, play: () => void asked++ };
    const d = new HapticsDirector(noop, () => 0, () => true);
    d.onSound('ui.lever');
    d.onPress({ type: 'tap', control: 'context' });
    d.preview('heavy');
    expect(asked).toBe(0);
  });

  it('is its own device setting: not Reduce motion, not in the save', () => {
    const main = readFileSync('src/app/main.ts', 'utf8');
    expect(main).toContain("const HAPTICS_KEY = 'beltborn.settings.haptics';");
    // The director's switch reads hapticsOn only; Reduce motion is never consulted.
    expect(main).toMatch(/new HapticsDirector\(haptics, \(\) => performance\.now\(\), \(\) => hapticsOn\)/);
    const codec = readFileSync('src/application/save-codec.ts', 'utf8');
    expect(codec).not.toMatch(/haptic/i);
    expect(readFileSync('src/domain/state.ts', 'utf8')).not.toMatch(/haptic/i);
  });
});

describe('no game state is touched', () => {
  it('the scripted dock, fight and menus leave every state the directors saw unchanged (frozen and compared)', () => {
    const { statesUnchanged, lines } = hapticsTrace();
    expect(statesUnchanged).toBe(true);
    // The scripted run's taps, in order (also written to docs/testing/evidence/m7-phys-haptics/router-trace.txt).
    expect(lines.filter((l) => l.kind === 'vibrate').map((l) => `${l.scene}: ${l.what}`)).toEqual([
      'dock: 8', // DOCK selects the station (ui.select)
      'dock: 24', // the clamps lock; the lock thunk 0.5 s later does not tap again
      'fight: 45',
      'fight: 45',
      'fight: 45',
      'menu: 8',
      'menu: 8',
      'menu: 8',
      'menu: 8',
      'menu: 8',
      'menu: 8', // the double tap's second press is inside the sound's own limit: one sound, one tick
      'hud: 8',
      'other tickets: 12', // three crack steps 0.25 s apart: one light tap
      'other tickets: 24',
      'other tickets: 24',
      'other tickets: 45',
    ]);
  });

  it('the haptics code imports nothing from the game rules or the application', () => {
    for (const file of ['src/platform/haptics/haptics.ts', 'src/app/haptics-director.ts']) {
      const src = readFileSync(file, 'utf8');
      expect(src, file).not.toMatch(/from '\.\.\/(\.\.\/)?(domain|application)\//);
    }
  });
});
