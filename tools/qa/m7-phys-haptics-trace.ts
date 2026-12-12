/**
 * node tools/qa/m7-phys-haptics-trace.ts [out-file]
 *
 * M7-PHYS-02-HAPTICS evidence, offline (no browser): haptics cannot be felt in headless Chromium, so this shows the
 * router firing instead. A scripted run goes through the real audio director and the real haptics director, with a
 * stubbed `navigator.vibrate` that records each pattern, on a manual clock:
 * 1. an autopilot dock at Dock Nine (the real domain sequence: DOCK, door, clamps, lock);
 * 2. mining a rock for two seconds (ore every few ticks: must never tap);
 * 3. a fight: the player's guns firing (no tap), shield hits (no tap), then hull hits every tick for three seconds
 *    (heavy, rate-limited);
 * 4. menu taps (the click listener's `ui.select`, a double tap inside the sound's limit) and the HUD's buttons through
 *    the press router (a tap ticks; FIRE held and MISSILE pressed do not);
 * 5. the cues other tickets are adding (`mining.seam-crack`, `mining.rock-break`, `ui.stamp`, `ui.lever`) asked for
 *    by id, as their directors will, plus an unknown id;
 * 6. the Haptics switch off, and the dock again: no taps at all.
 * Prints the log and writes it to `out-file` (default docs/testing/evidence/m7-phys-haptics/router-trace.txt).
 * The scenario is exported for tests/unit/haptics.test.ts, which checks the same run.
 */
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { AudioDirector } from '../../src/app/audio-director.ts';
import { HapticsDirector } from '../../src/app/haptics-director.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { selectHaptics } from '../../src/platform/haptics/haptics.ts';
import type { WebAudioEngine } from '../../src/platform/audio/web-audio-engine.ts';
import { PressRouter } from '../../src/platform/input/press-router.ts';

export interface TraceLine {
  /** Milliseconds on the scripted clock. */
  readonly t: number;
  readonly scene: string;
  /** A sound the audio director played, or a vibrate call with its pattern. */
  readonly kind: 'sound' | 'vibrate';
  readonly what: string;
}

const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const TICK_MS = 1000 / 30;

/** The scripted run (deterministic: a manual clock, the seeded new game, no randomness of its own). */
export function hapticsTrace(): { readonly lines: readonly TraceLine[]; readonly statesUnchanged: boolean } {
  const content = bundledContent();
  const lines: TraceLine[] = [];
  let t = 0;
  let scene = '';
  let on = true;
  let statesUnchanged = true;
  const engine = { setLoops: () => undefined, setTheme: () => undefined, setMood: () => undefined, play: (id: string) => lines.push({ t, scene, kind: 'sound', what: id }) } as unknown as WebAudioEngine;
  const nav = { vibrate: (p: number | number[]) => (lines.push({ t, scene, kind: 'vibrate', what: JSON.stringify(p) }), true) };
  const haptics = new HapticsDirector(selectHaptics(nav), () => t, () => on);
  const audio = new AudioDirector(content, engine, () => t, (id) => haptics.onSound(id));
  /** The director reads events and state only: the state's JSON is the same after (a write would also throw: frozen). */
  const hear = (events: readonly GameEvent[], state: GameState): void => {
    const before = JSON.stringify(state);
    audio.onEvents(events, Object.freeze(state));
    if (JSON.stringify(state) !== before) statesUnchanged = false;
  };

  // 1. Dock Nine, autopilot.
  const dock = (): void => {
    const nine = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
    const fresh = createNewGame(content);
    const skipped = applyCommand(content, { ...fresh, flags: { ...fresh.flags, 'deed.first-claim': true, 'unlock.cinder': true } }, { type: 'SkipTutorial', id: `trace.skip.${t}` });
    if (!skipped.ok) throw new Error(skipped.code);
    let s: GameState = { ...skipped.value.state, encounter: { ...skipped.value.state.encounter, nextSpawnTick: null }, ship: { x: nine.x + 40, y: nine.y + 420, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 } };
    const r = applyCommand(content, s, { type: 'Dock', station: nine.id, id: `trace.dock.${t}` });
    if (!r.ok) throw new Error(r.code);
    s = r.value.state;
    hear(r.value.events, s);
    for (let i = 0; i < 30 * 6 && s.dockedAt === null; i++) {
      t += TICK_MS;
      const out = stepWorld(content, s, HOLD);
      s = out.state;
      hear(out.events, s);
    }
    if (s.dockedAt === null) throw new Error('the autopilot did not dock');
  };
  scene = 'dock';
  dock();

  // 2. Mining: ore lands in the hold every 5 ticks for 2 s.
  scene = 'mining';
  const flying = createNewGame(content);
  for (let i = 0; i < 60; i++) {
    t += TICK_MS;
    if (i % 5 === 0) hear([{ type: 'OreExtracted', resource: 'resource.ferrite-ore', units: 1, asteroid: 'trace.rock' }], flying);
  }

  // 3. A fight: your guns, their shots on your shields, then on your hull every tick for 3 s.
  scene = 'fight';
  t += 500;
  for (let i = 0; i < 30; i++) {
    t += TICK_MS;
    if (i % 10 === 0) hear([{ type: 'VolleyFired', kind: 'full', strengthPermille: 1000, guns: [0], target: null, x: 0, y: 0 }], flying);
    hear([{ type: 'ShipHit', shield: 400, hull: 0 }], flying);
  }
  for (let i = 0; i < 90; i++) {
    t += TICK_MS;
    hear([{ type: 'ShipHit', shield: 0, hull: 300 }], flying);
  }

  // 4. Menu taps: five tabs 0.3 s apart, then a double tap 40 ms apart (the sound's own limit swallows the second).
  scene = 'menu';
  t += 1000;
  for (let i = 0; i < 5; i++) {
    t += 300;
    audio.cue('ui.select');
  }
  t += 300;
  audio.cue('ui.select');
  t += 40;
  audio.cue('ui.select');
  // The HUD's buttons: MINE tapped (a tick), FIRE held and let go, MISSILE pressed (neither ticks).
  scene = 'hud';
  const router = new PressRouter();
  t += 500;
  for (const e of router.down(1, 'context', 'tap')) haptics.onPress(e);
  t += 90;
  for (const e of router.up(1, 'context')) haptics.onPress(e);
  t += 300;
  for (const e of router.down(2, 'fire', 'hold')) haptics.onPress(e);
  t += 800;
  for (const e of router.up(2, 'fire')) haptics.onPress(e);
  t += 300;
  for (const e of router.down(3, 'missile', 'press')) haptics.onPress(e);
  for (const e of router.up(3, 'missile')) haptics.onPress(e);

  // 5. The parallel tickets' cues, asked for by id as their directors will (their sounds are not on this branch, so the
  //    fake engine just records the id), three crack steps in a row, and an unknown id.
  scene = 'other tickets';
  for (const id of ['mining.seam-crack', 'mining.seam-crack', 'mining.seam-crack', 'mining.rock-break', 'ui.stamp', 'ui.lever', 'no.such-cue']) {
    t += 250;
    audio.cue(id);
  }

  // 6. Switch off: the same dock taps nothing.
  scene = 'switch off, dock again';
  on = false;
  t += 2000;
  dock();

  return { lines, statesUnchanged };
}

function format(lines: readonly TraceLine[]): string {
  const out: string[] = [];
  let scene = '';
  for (const l of lines) {
    if (l.scene !== scene) {
      scene = l.scene;
      out.push('', `## ${scene}`);
    }
    out.push(`${(l.t / 1000).toFixed(3).padStart(8)} s  ${l.kind === 'sound' ? 'sound  ' : 'VIBRATE'}  ${l.what}`);
  }
  return out.join('\n');
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(import.meta.dirname, '../..');
  const file = resolve(process.argv[2] ?? join(root, 'docs/testing/evidence/m7-phys-haptics/router-trace.txt'));
  const { lines, statesUnchanged } = hapticsTrace();
  const taps = lines.filter((l) => l.kind === 'vibrate');
  const head = [
    '# M7-PHYS-02-HAPTICS router trace (node tools/qa/m7-phys-haptics-trace.ts)',
    '# Real audio and haptics directors, stubbed navigator.vibrate, scripted clock. "sound" = a cue the audio director played;',
    '# "VIBRATE" = a navigator.vibrate call and its pattern in ms. Every VIBRATE comes with its sound at the same clock time,',
    '# except the HUD tap tick (the context button has no sound of its own). The Dock command\'s first tick is the station',
    '# being selected as the target (TargetChanged plays ui.select).',
    `# sounds: ${lines.length - taps.length}, vibrate calls: ${taps.length}, game state unchanged by the directors: ${statesUnchanged}`,
  ].join('\n');
  const text = `${head}\n${format(lines)}\n`;
  writeFileSync(file, text);
  console.log(text);
}
