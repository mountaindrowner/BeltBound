/**
 * node tools/audio/oomph-clips.ts [--out <dir>]
 *
 * Listening clips for M7-COMBAT-OOMPH (owner 2026-12-13: "i want it to feel more meaningful with each hit, and each
 * weapon to have unique appropriate sound effects"): every gun's shot in every edition, its impacts on a hostile, the
 * hits you take and a few seconds of real fighting, before and after, rendered offline from the same numbers the game
 * plays. Recorded samples are decoded with ffmpeg exactly as shipped (audio/pixellab/clean) at their cue gain; rendered
 * voices (src/audio/body-voice.ts: the M6-COMBAT-05 low ends before, the fire, impact and incoming voices after) and the
 * humstone shimmer by their own pure functions, with the engine's per-cue gates and variant walks; everything through
 * the cue's group level and the master gain at default sliders (the limiter is left out; peaks are reported before it).
 *
 * - **Single clips** call the routing directly (`cueForEventIn`, `combatLayers`, `playerFires`' levels) on events built
 *   against a real combat tester round (the gun fitted, a Helix shield frigate at 200 m).
 * - **Bursts** fly that round for four seconds (the tester's holding pilot, firing) and play its real events: "after"
 *   through the game's own AudioDirector (gaps, voice limits, level variation) with a recording engine; "before" through
 *   the rules as they were before this ticket (no fire voice, the M6-COMBAT-05 body on the shot, a clean hull hit
 *   silent, the shield shimmer and ricochet at 650 and 450 ms).
 *
 * Left out of every clip: the ±3% pitch variation the engine gives a sample per play, the limiter, and cues with no
 * recorded sample that only the Web Audio recipe synthesiser can play (the tool lists any it skipped). Writes mono MP3s
 * and listen.html to docs/testing/evidence/m7-combat-oomph-audio/ by default. Offline: no network, no new dependency.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { audioManifest } from '../../src/audio/manifest.ts';
import type { CueDef } from '../../src/audio/manifest.ts';
import { bodyGate, nextVariant } from '../../src/audio/cannon-body.ts';
import { bodySeed, bodyVariants, renderBody, type BodyVoice } from '../../src/audio/body-voice.ts';
import { renderShimmer, shimmerGate } from '../../src/audio/shimmer.ts';
import { combatLayers, cueForEventIn, EDITION_LEVEL, editionOf, extraCuesForEvent, fireVoiceCue, levelForEvent, MIN_GAP_MS, playerFires, shotLevel, weaponCue } from '../../src/audio/routing.ts';
import { EDITIONS, WEAPON_FAMILIES, type Edition, type WeaponFamily } from '../../src/audio/weapon-voice.ts';
import { AudioDirector } from '../../src/app/audio-director.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { holdingInput } from '../../src/domain/sim.ts';
import { shipStats } from '../../src/domain/stats.ts';
import type { Command } from '../../src/domain/commands.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { NO_CHEATS, startTester, stepTester, testerBlocker, testerChoices, testerCommand, testerFoesLeft, testerHulls, testerSlots, type TesterRound, type TesterSetup } from '../../src/domain/tester.ts';
import type { WebAudioEngine } from '../../src/platform/audio/web-audio-engine.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const RATE = 44100;
const at = process.argv.indexOf('--out');
const OUT = at > 0 && process.argv[at + 1] ? resolve(process.argv[at + 1]!) : join(ROOT, 'docs/testing/evidence/m7-combat-oomph-audio');
const manifest = audioManifest();
const content = bundledContent();
const MASTER = 0.9;
const HULL = 'hull.helix.wasp';
const FOE = 'enemy.helix.shield-frigate';

const MODULE: Readonly<Record<WeaponFamily, string>> = {
  autocannon: 'module.weapon.autocannon-mk1',
  pulse: 'module.weapon.pulse-laser-mk1',
  ion: 'module.weapon.ion-cannon-mk1',
  railgun: 'module.weapon.railgun-mk1',
  missile: 'module.weapon.missile-rack-mk1',
  plasma: 'module.weapon.plasma-lance-mk1',
};
const NAME: Readonly<Record<WeaponFamily, string>> = { autocannon: 'Autocannon', pulse: 'Pulse laser', ion: 'Ion cannon', railgun: 'Railgun', missile: 'Missile rack', plasma: 'Plasma lance' };
const EDITION_NAME: Readonly<Record<Edition, string>> = { standard: 'Standard', heavy: 'Heavy-Duty', precision: 'Precision', efficient: 'Efficient' };
/** The shot cues' rendered low end before M7-COMBAT-OOMPH (content/audio.json at 463f782): family and gain. */
const OLD_BODY: Readonly<Record<string, readonly [BodyVoice, number]>> = { 'combat.autocannon': ['autocannon', 0.55], 'combat.pulse-laser': ['pulse', 0.3], 'combat.ion': ['ion', 0.4], 'combat.railgun': ['railgun', 0.5], 'combat.plasma': ['plasma', 0.35] };
/** The gaps that changed in this ticket, as they were. */
const OLD_GAP: Readonly<Record<string, number>> = { 'combat.shield-resist': 650, 'combat.deflect': 450 };

const decoded = new Map<string, Float32Array>();
function decode(file: string): Float32Array {
  let d = decoded.get(file);
  if (!d) {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', join(ROOT, 'audio/pixellab/clean', file), '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 64 << 20 });
    d = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
    decoded.set(file, d);
  }
  return d;
}
const bodies = new Map<string, Float32Array>();
function body(voice: BodyVoice, variant: number): Float32Array {
  const key = `${voice}#${variant}`;
  let d = bodies.get(key);
  if (!d) bodies.set(key, (d = renderBody(voice, RATE, bodySeed(voice, variant))));
  return d;
}
function cue(id: string): CueDef {
  const c = manifest.cues.find((x) => x.id === id);
  if (!c) throw new Error(`no cue ${id}`);
  return c;
}
const group = (c: CueDef): number => manifest.groups[c.group] * MASTER;
const skipped = new Set<string>();

class Track {
  readonly data: Float32Array;
  constructor(seconds: number) {
    this.data = new Float32Array(Math.ceil(seconds * RATE));
  }
  add(src: Float32Array, gain: number, atSeconds: number): void {
    const start = Math.round(atSeconds * RATE);
    for (let i = 0; i < src.length && start + i < this.data.length; i++) this.data[start + i] = this.data[start + i]! + src[i]! * gain;
  }
}

/** The engine's `play` (src/platform/audio/web-audio-engine.ts) into a track, with its per-cue gates and variant walks. */
class Mixer {
  readonly track: Track;
  /** Before this ticket: the shot cues still carried their M6-COMBAT-05 body. */
  readonly old: boolean;
  private readonly bodyLast = new Map<string, { at: number; variant: number; shots: number }>();
  private readonly shimmerLast = new Map<string, { at: number; plays: number }>();
  constructor(seconds: number, old: boolean) {
    this.track = new Track(seconds);
    this.old = old;
  }
  play(id: string, level: number, atSeconds: number): void {
    const c = cue(id);
    const g = group(c);
    const b = this.old ? (OLD_BODY[id] ? { family: OLD_BODY[id][0], gain: OLD_BODY[id][1] } : c.body) : c.body;
    if (b) {
      const last = this.bodyLast.get(id) ?? { at: -Infinity, variant: 0, shots: 0 };
      const gate = bodyGate((atSeconds - last.at) * 1000);
      if (gate > 0) {
        const variant = nextVariant(last.variant, last.shots, bodyVariants(b.family));
        this.track.add(body(b.family, variant), b.gain * level * gate * g, atSeconds + 0.005);
        this.bodyLast.set(id, { at: atSeconds, variant, shots: last.shots + 1 });
      }
    }
    if (c.shimmer) {
      const last = this.shimmerLast.get(id) ?? { at: -Infinity, plays: 0 };
      const gate = shimmerGate(c.shimmer.voice, (atSeconds - last.at) * 1000);
      if (gate > 0) {
        this.track.add(renderShimmer(c.shimmer.voice, RATE, last.plays), c.shimmer.gain * level * gate * g, atSeconds + 0.005);
        this.shimmerLast.set(id, { at: atSeconds, plays: last.plays + 1 });
      }
    }
    if (c.sample) this.track.add(decode(c.sample.file), c.sample.gain * level * g, atSeconds + 0.005);
    else if (c.layers.length > 0) skipped.add(id);
  }
}

// ---------- A real round to build events against ----------

function say(t: TesterRound, body: Omit<Command, 'id'>): TesterRound {
  const r = testerCommand(content, t, { ...body, id: `oomph-clips.${t.state.tick}.${body.type}` } as Command);
  return r.ok ? r.value.round : t;
}

/** The weapon slots of a hull that take `module`. */
const slotsFor = (hull: string, module: string) => testerSlots(content, hull).filter((s) => s.type === 'weapon' && testerChoices(content, hull, s.id).some((m) => m.id === module));

/** The Wasp, or for a gun it cannot mount (the plasma lance) the first hull in the tester's list that can. */
function hullFor(module: string): string {
  return slotsFor(HULL, module).length > 0 ? HULL : testerHulls(content).find((h) => slotsFor(h.id, module).length > 0)!.id;
}

/**
 * A tester round with `module` on every weapon slot that takes it (as many as the power allows), facing the frigate.
 * "Can't die" is on for the ship (the fight is the point), as the owner's tester offers.
 */
function round(module: string): TesterRound {
  const hull = hullFor(module);
  let fit: Record<string, string> = Object.fromEntries(slotsFor(hull, module).map((s) => [s.id, module]));
  const setup = (f: Record<string, string>): TesterSetup => ({ hull, fit: f, enemies: [FOE], distance: 200, cheats: { ...NO_CHEATS, keepHull: true } });
  while (Object.keys(fit).length > 1 && testerBlocker(content, setup(fit)) !== null) fit = Object.fromEntries(Object.entries(fit).slice(0, -1));
  const r = startTester(content, setup(fit), 0);
  if (!r.ok) throw new Error(`${module}: ${r.detail}`);
  let t = r.value;
  const foe = testerFoesLeft(t)[0]!;
  t = say(t, { type: 'SelectTarget', target: foe.id } as Omit<Command, 'id'>);
  return t;
}

// ---------- Clips ----------

interface Clip { readonly key: string; readonly title: string; readonly what: string; readonly before: Track | null; readonly after: Track }
interface Section { readonly title: string; readonly lede: string; readonly clips: Clip[] }
const sections: Section[] = [];

/** Seconds between a gun's shots, as the game times them (its module's cadence, the Precision edition faster). */
function shotGap(module: string): number {
  const w = content.modules.get(module)!.effects.weapon!;
  return w.cadenceTicks > 1 ? w.cadenceTicks / 30 : 1 / weaponCue(module).perSecond;
}

// Fire: every gun in every edition. Before, an edition sounded exactly like its standard gun.
{
  const s: Section = { title: 'Fire', lede: 'Each gun firing at its own cadence. Before: the recorded shot with its M6-COMBAT-05 low end and the humstone shimmer, the same for every edition. After: the recorded shot with the gun\'s own fire voice, louder or softer by edition.', clips: [] };
  for (const family of WEAPON_FAMILIES) {
    for (const edition of EDITIONS) {
      const module = edition === 'standard' ? MODULE[family] : `${MODULE[family]}.${edition}`;
      const shots = family === 'plasma' ? 6 : family === 'missile' ? 2 : 3;
      const gap = Math.min(shotGap(module), family === 'missile' ? 1 : 1.2);
      const seconds = gap * (shots - 1) + 1;
      const before = new Mixer(seconds, true);
      const after = new Mixer(seconds, false);
      const shot = family === 'missile' ? 'combat.missile-launch' : weaponCue(module).cue;
      const base = family === 'missile' ? shotLevel('player', shot) : shotLevel('player', shot);
      const level = base * EDITION_LEVEL[editionOf(module)];
      for (let n = 0; n < shots; n++) {
        const t = 0.05 + n * gap;
        before.play(shot, base, t);
        after.play(shot, level, t);
        after.play(fireVoiceCue(module)!, family === 'missile' ? EDITION_LEVEL[edition] : level, t);
      }
      s.clips.push({ key: `fire-${family}-${edition}`, title: `${NAME[family]}, ${EDITION_NAME[edition]}`, what: `${shots} shots, ${(1 / gap).toFixed(2)} a second (\`${fireVoiceCue(module)}\` at level ${level.toFixed(2)}).`, before: before.track, after: after.track });
    }
  }
  sections.push(s);
}

/** One HostileHit from the gun at fitting index `gun` against the round's frigate, sized as shares of its full shield and hull. */
function hostileHit(t: TesterRound, family: WeaponFamily, part: { shield?: number; hull?: number; deflected?: number }): { state: GameState; events: GameEvent[] } {
  const foe = testerFoesLeft(t)[0]!;
  const def = content.enemies.get(foe.def)!;
  const full = (def.hull + def.shield) * 1000;
  const shield = Math.round((part.shield ?? 0) * full);
  const hull = Math.round((part.hull ?? 0) * full);
  const deflected = Math.round((part.deflected ?? 0) * full);
  const weapons = shipStats(content, t.state).weapons;
  const index = weapons.findIndex((w) => w.module === MODULE[family]);
  const damageType = content.modules.get(MODULE[family])!.effects.weapon!.type;
  const after = { ...foe, shield: Math.max(0, foe.shield - shield), hull: Math.max(1, foe.hull - hull) };
  const state: GameState = { ...t.state, encounter: { ...t.state.encounter, enemy: t.state.encounter.enemy?.id === foe.id ? after : t.state.encounter.enemy, wing: t.state.encounter.wing.map((w) => (w.id === foe.id ? after : w)) } };
  const events: GameEvent[] = family === 'missile'
    ? [{ type: 'MissileHit', missile: 'm', target: foe.id, shield, hull, x: foe.x, y: foe.y }, { type: 'HostileHit', enemy: foe.id, shield, hull, deflected, damageType }]
    : [{ type: 'ShotLanded', shooter: 'player', target: foe.id, gun: index, tick: t.state.tick }, { type: 'HostileHit', enemy: foe.id, shield, hull, deflected, damageType, guns: weapons.map((_, i) => (i === index ? shield + hull : 0)) }];
  return { state, events };
}

/** One frame's events as the game plays them, before (old rules) and after, into two mixers at `atSeconds`. */
function playEvents(before: Mixer, after: Mixer, state: GameState, events: readonly GameEvent[], atSeconds: number): void {
  for (const e of events) {
    const id = cueForEventIn(content, state, e);
    if (e.type === 'ShipHit') {
      before.play('combat.enemy-fire', 1, atSeconds);
      after.play('combat.enemy-fire', 1, atSeconds);
    }
    if (id && id !== 'combat.hull-clank') before.play(id, levelForEvent(e), atSeconds);
    if (id) after.play(id, levelForEvent(e), atSeconds);
    for (const x of extraCuesForEvent(e)) {
      before.play(x, 1, atSeconds);
      after.play(x, 1, atSeconds);
    }
  }
  for (const l of combatLayers(content, state, events)) after.play(l.cue, l.level, atSeconds);
}

// Impacts: each gun on the frigate's shield, on armour, a small and a big hull hit.
{
  const s: Section = { title: 'Impacts on a hostile', lede: 'One hit from each gun on a Helix shield frigate (880 shield and hull). Before: the shield shimmer, the ricochet, or nothing for a hull hit. After: the surface (the shimmer, the ricochet, the bare hull\'s clank) with the gun\'s own impact, light for a small hit, full for a solid one, and the crunch under a big one.', clips: [] };
  const kinds: readonly (readonly [string, string, { shield?: number; hull?: number; deflected?: number }])[] = [
    ['shield', 'on its shield (5% of shield and hull)', { shield: 0.05 }],
    ['armour', 'turned by armour', { deflected: 0.05 }],
    ['hull-small', 'a small hull hit (1.5%: a tick)', { hull: 0.015 }],
    ['hull-big', 'a big hull hit (20%: hit-juice\'s crit, the crunch)', { hull: 0.2 }],
  ];
  for (const family of WEAPON_FAMILIES) {
    const t = round(MODULE[family]);
    for (const [key, what, part] of kinds) {
      const before = new Mixer(1.2, true);
      const after = new Mixer(1.2, false);
      const hit = hostileHit(t, family, part);
      playEvents(before, after, hit.state, hit.events, 0.05);
      const layers = combatLayers(content, hit.state, hit.events).map((l) => `\`${l.cue}\` ${l.level.toFixed(2)}`).join(', ');
      s.clips.push({ key: `impact-${family}-${key}`, title: `${NAME[family]}: ${key.replace('-', ' ')}`, what: `${what}. After plays \`${cueForEventIn(content, hit.state, hit.events[hit.events.length - 1]!) ?? 'no surface'}\` with ${layers}.`, before: before.track, after: after.track });
    }
  }
  // The groan: a solid hit that takes the frigate's hull from 30% to 20%.
  {
    const t = round(MODULE.autocannon);
    const foe = testerFoesLeft(t)[0]!;
    const def = content.enemies.get(foe.def)!;
    const low = { ...foe, shield: 0, hull: Math.round(def.hull * 1000 * 0.3) };
    const t2: TesterRound = { ...t, state: { ...t.state, encounter: { ...t.state.encounter, enemy: low } } };
    const before = new Mixer(1.5, true);
    const after = new Mixer(1.5, false);
    const hit = hostileHit(t2, 'autocannon', { hull: (def.hull * 0.1) / (def.hull + def.shield) });
    playEvents(before, after, hit.state, hit.events, 0.05);
    s.clips.push({ key: 'impact-groan', title: 'Beaten low: the groan', what: 'An autocannon hit that takes the frigate from 30% to 20% of its hull: the clank, the impact and the frame\'s groan (once per hostile).', before: before.track, after: after.track });
  }
  sections.push(s);
}

// Hits on you: a round, a beam and a warhead, small and big; the Arcshell taking one.
{
  const s: Section = { title: 'Hits you take', lede: 'Before: the hostile\'s shot with the hull or Arcshell hit sound. After: a layer by what fired it, louder and lower as the hit grows, and the heavy layer for a big hit.', clips: [] };
  const t = round(MODULE.autocannon);
  const stats = shipStats(content, t.state);
  const full = (stats.shieldMax + stats.hullMax) * 1000;
  const shooters: Readonly<Record<string, string>> = { kinetic: 'enemy.red-wake.skirmisher', energy: 'enemy.red-wake.runner' };
  const cases: readonly (readonly [string, string, string, number, boolean])[] = [
    ['kinetic-small', 'A round on your hull, small (2%)', 'kinetic', 0.02, true],
    ['kinetic-big', 'A round on your hull, big (15%)', 'kinetic', 0.15, true],
    ['energy-small', 'A beam on your hull, small (2%)', 'energy', 0.02, true],
    ['energy-big', 'A beam on your hull, big (15%)', 'energy', 0.15, true],
    ['blast-big', 'A warhead on your hull (15%)', 'blast', 0.15, true],
    ['shield-solid', 'A round on your Arcshell (6%)', 'kinetic', 0.06, false],
  ];
  for (const [key, title, kind, share, onHull] of cases) {
    const amount = Math.round(full * share);
    const hit: GameEvent = { type: 'ShipHit', shield: onHull ? 0 : amount, hull: onHull ? amount : 0 };
    let state = t.state;
    const events: GameEvent[] = [];
    if (kind === 'blast') events.push({ type: 'MissileHit', missile: 'm', target: 'player', shield: hit.shield, hull: hit.hull, x: 0, y: 0 });
    else {
      const foe = { ...testerFoesLeft(t)[0]!, def: shooters[kind]! };
      state = { ...state, encounter: { ...state.encounter, enemy: foe, wing: [] } };
      events.push({ type: 'ShotLanded', shooter: foe.id, target: 'player', gun: 0, tick: state.tick });
    }
    events.push(hit);
    const before = new Mixer(1.4, true);
    const after = new Mixer(1.4, false);
    playEvents(before, after, state, events, 0.05);
    s.clips.push({ key: `incoming-${key}`, title, what: `After adds ${combatLayers(content, state, events).map((l) => `\`${l.cue}\` ${l.level.toFixed(2)}`).join(', ') || 'nothing'}.`, before: before.track, after: after.track });
  }
  sections.push(s);
}

// Bursts: four seconds of real fighting per gun.
{
  const s: Section = { title: 'Bursts', lede: 'Four seconds of a real fight (after three unheard seconds while the pilot closes in) in the combat tester: a Wasp (a Hammerhead for the plasma lance, which the Wasp cannot mount) with the gun on every weapon mount its power allows, firing on a Helix shield frigate 200 m off, which fires back. After: through the game\'s own AudioDirector (every hit heard, gaps, voice limits, level variation). Before: the same events through the rules as they were.', clips: [] };
  for (const family of WEAPON_FAMILIES) {
    let t = round(MODULE[family]);
    // Three seconds of the same fight first, unheard: the holding pilot closes to the gun's reach and the fight settles.
    for (let i = 0; i < 90; i++) {
      if (!t.state.combat.firing) t = say(t, { type: 'SetFiring', firing: true } as Omit<Command, 'id'>);
      const foe = testerFoesLeft(t)[0];
      t = stepTester(content, t, foe ? holdingInput(content, t.state, foe) : { thrust: { x: 0, y: 0 }, brake: true }).round;
    }
    const seconds = 4;
    const ticks = seconds * 30;
    const before = new Mixer(seconds + 1, true);
    const after = new Mixer(seconds + 1, false);
    let now = 0;
    const plays: { id: string; level: number; at: number }[] = [];
    const engine = { play: (id: string, level = 1) => plays.push({ id, level, at: now / 1000 }), setLoops: () => undefined, setTheme: () => undefined, setMood: () => undefined } as unknown as WebAudioEngine;
    const director = new AudioDirector(content, engine, () => now);
    // The old director's state: last play per cue (old gaps) and each gun's next audible shot.
    const lastOld = new Map<string, number>();
    const nextShot = new Map<string, number>();
    const oldCue = (id: string, level: number): void => {
      const gap = OLD_GAP[id] ?? MIN_GAP_MS[id] ?? 30;
      if (now - (lastOld.get(id) ?? -Infinity) < gap) return;
      lastOld.set(id, now);
      before.play(id, level, now / 1000);
    };
    let hits = 0;
    for (let i = 0; i < ticks; i++) {
      now = (i * 1000) / 30;
      if (!t.state.combat.firing) t = say(t, { type: 'SetFiring', firing: true } as Omit<Command, 'id'>);
      const foe = testerFoesLeft(t)[0];
      const out = stepTester(content, t, foe ? holdingInput(content, t.state, foe) : { thrust: { x: 0, y: 0 }, brake: true });
      t = out.round;
      hits += out.events.filter((e) => e.type === 'HostileHit').length;
      director.onEvents(out.events, t.state);
      director.onFrame(t.state, false, null);
      // Before: the old rules on the same events.
      for (const e of out.events) {
        if (e.type === 'ShipHit' || (e.type === 'ShotMissed' && e.target === 'player')) oldCue('combat.enemy-fire', 1);
        const id = cueForEventIn(content, t.state, e);
        if (id && id !== 'combat.hull-clank') oldCue(id, levelForEvent(e));
        for (const x of extraCuesForEvent(e)) oldCue(x, 1);
      }
      for (const fire of playerFires(content, t.state, null)) {
        if (now < (nextShot.get(fire.slot) ?? 0)) continue;
        before.play(fire.cue, shotLevel('player', fire.cue), now / 1000);
        nextShot.set(fire.slot, now + 1000 / fire.perSecond);
      }
    }
    for (const p of plays) after.play(p.id, p.level, p.at);
    const guns = shipStats(content, t.state).weapons.filter((w) => w.module === MODULE[family]).length;
    console.error(`burst ${family}: ${guns} guns, ${hits} hits, ${plays.length} plays`);
    s.clips.push({ key: `burst-${family}`, title: `${NAME[family]} burst`, what: `${content.hulls.get(t.setup.hull)!.name}, ${guns} gun${guns === 1 ? '' : 's'}; ${hits} hits on the frigate in 4 s; ${plays.length} sounds played after.`, before: before.track, after: after.track });
  }
  sections.push(s);
}

// ---------- Output ----------

const db = (v: number): number => (v <= 0 ? -120 : Math.round(20 * Math.log10(v) * 10) / 10);
function rms(x: Float32Array): number {
  let s = 0;
  let n = 0;
  for (const v of x) {
    s += v * v;
    n++;
  }
  return Math.sqrt(s / Math.max(1, n));
}
const peak = (x: Float32Array): number => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
/** Is a track silent (nothing played)? */
const silent = (x: Float32Array): boolean => peak(x) < 1e-6;

function writeMp3(name: string, x: Float32Array): number {
  const fade = Math.ceil(0.01 * RATE);
  for (let i = 0; i < fade; i++) x[x.length - 1 - i] = x[x.length - 1 - i]! * (i / fade);
  const wav = Buffer.alloc(44 + x.length * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + x.length * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) {
    const v = Math.max(-1, Math.min(1, x[i]!));
    wav.writeInt16LE(Math.round(v < 0 ? v * 0x8000 : v * 0x7fff), 44 + i * 2);
  }
  const tmp = join(OUT, `${name}.wav`);
  writeFileSync(tmp, wav);
  const mp3 = join(OUT, `${name}.mp3`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-codec:a', 'libmp3lame', '-b:a', '96k', '-ac', '1', mp3]);
  rmSync(tmp);
  return statSync(mp3).size;
}

mkdirSync(OUT, { recursive: true });
let bytes = 0;
let count = 0;
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/`([^`]+)`/g, '<code>$1</code>');
const table: string[] = [];
const cards: string[] = [];
for (const s of sections) {
  cards.push(`  <h2>${esc(s.title)}</h2>\n  <p class="lede">${esc(s.lede)}</p>`);
  for (const c of s.clips) {
    const beforeSilent = c.before === null || silent(c.before.data);
    // A Heavy-Duty or Efficient edition's "before" is its standard gun's (same sound, same cadence): one file for them.
    const sharedBefore = /^fire-.*-(heavy|efficient)$/.test(c.key) ? c.key.replace(/-(heavy|efficient)$/, '-standard') : null;
    if (!beforeSilent && sharedBefore === null) bytes += writeMp3(`${c.key}.before`, c.before!.data);
    bytes += writeMp3(`${c.key}.after`, c.after.data);
    count += (beforeSilent || sharedBefore !== null ? 0 : 1) + 1;
    const b = beforeSilent ? null : db(rms(c.before!.data));
    const a = db(rms(c.after.data));
    const p = db(peak(c.after.data));
    table.push(`| ${c.key} | ${b ?? 'silent'} → ${a} | ${p} |`);
    const beforeButton = beforeSilent ? '<span class="none">Before: nothing played</span>' : `<button data-src="${sharedBefore ?? c.key}.before.mp3">Before</button>`;
    cards.push(`    <section>
      <h3>${esc(c.title)}</h3>
      <p>${esc(c.what)}</p>
      <div class="row">
        ${beforeButton}
        <button data-src="${c.key}.after.mp3" class="after">After</button>
      </div>
      <p class="num">RMS ${b === null ? '' : `before ${b} dB, `}after ${a} dB; peak after ${p} dBFS before the limiter.</p>
    </section>`);
  }
}
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Combat oomph clips</title>
<style>
  :root { --bg: #f6f5fa; --fg: #1c1a26; --muted: #5d5a6e; --card: #ffffff; --line: #d9d5e8; --accent: #b4462f; --accent-fg: #ffffff; }
  @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #14121c; --fg: #ece9f7; --muted: #a29fb5; --card: #1e1b2a; --line: #332e47; --accent: #ff8a66; --accent-fg: #14121c; } }
  :root[data-theme="dark"] { --bg: #14121c; --fg: #ece9f7; --muted: #a29fb5; --card: #1e1b2a; --line: #332e47; --accent: #ff8a66; --accent-fg: #14121c; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.5 system-ui, sans-serif; }
  main { max-width: 760px; margin: 0 auto; padding: 24px 16px 48px; }
  h1 { font-size: 1.5rem; margin: 0 0 4px; }
  h2 { font-size: 1.2rem; margin: 28px 0 4px; }
  h3 { font-size: 1rem; margin: 0 0 4px; }
  p { margin: 0 0 8px; }
  .lede { color: var(--muted); margin-bottom: 14px; }
  section { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 12px 16px; margin: 0 0 10px; }
  .row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin: 6px 0 8px; }
  button { font: inherit; padding: 8px 18px; border-radius: 8px; border: 1px solid var(--line); background: transparent; color: var(--fg); cursor: pointer; min-width: 96px; }
  button.after { background: var(--accent); color: var(--accent-fg); border-color: var(--accent); }
  button.playing { outline: 2px solid var(--accent); outline-offset: 2px; }
  .none { color: var(--muted); font-size: 0.9rem; }
  .num { color: var(--muted); font-size: 0.85rem; }
  code { font-size: 0.85em; overflow-wrap: anywhere; }
</style>
</head>
<body>
<main>
  <h1>Combat oomph: weapon sounds and hits (M7-COMBAT-OOMPH)</h1>
  <p class="lede">Candidate, unheard by a person: rendered offline from the game's own numbers (synthesised voices, the recorded shots as shipped, the humstone shimmer). Each gun has its own fire voice and its own impact; every hit on a hostile is heard and scales with its size; hits on you carry what fired them. Levels at full sliders before the limiter; the engine's small per-play pitch variation is left out. Headphones or a phone speaker both help.</p>
${cards.join('\n')}
</main>
<script>
  let current = null;
  let currentButton = null;
  for (const b of document.querySelectorAll('button[data-src]')) {
    b.addEventListener('click', () => {
      if (current) { current.pause(); current.currentTime = 0; }
      if (currentButton) currentButton.classList.remove('playing');
      if (currentButton === b) { current = null; currentButton = null; return; }
      current = new Audio(b.dataset.src);
      currentButton = b;
      b.classList.add('playing');
      current.addEventListener('ended', () => { b.classList.remove('playing'); if (currentButton === b) { current = null; currentButton = null; } });
      void current.play();
    });
  }
</script>
</body>
</html>
`;
writeFileSync(join(OUT, 'listen.html'), html);
console.log('| Clip | RMS before → after (dB) | Peak after (dBFS) |');
console.log('|---|---|---|');
for (const r of table) console.log(r);
if (skipped.size > 0) console.log(`\nSkipped (recipe-only cues the offline tool cannot synthesise): ${[...skipped].sort().join(', ')}`);
console.log(`\n${count} clips, ${(bytes / 1024).toFixed(0)} KB of MP3 in ${OUT}`);
