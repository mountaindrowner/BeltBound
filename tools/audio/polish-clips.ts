/**
 * node tools/audio/polish-clips.ts [--out <dir>]
 *
 * Listening clips for M7-COMBAT-POLISH (owner approved "combat cleanup", 2026-12-23), before and after, rendered
 * offline from the same numbers the game plays, in the manner of tools/audio/oomph-clips.ts (recorded samples decoded
 * with ffmpeg as shipped, rendered voices and shimmers by their own pure functions with the engine's per-cue gates and
 * variant walks, the group level and the master gain at default sliders; no limiter):
 *
 * - **Hostile guns:** each voice a hostile gun crew now fires with (`hostileFireCue`), at its level under yours, as its
 *   shot leaves; before, every hostile sounded the one shared `combat.enemy-fire` as its shot arrived. Both with the
 *   hull hit as the shot lands 0.75 s later.
 * - **A crowd:** four seconds of four hostiles firing at you in the combat tester, after through the game's own
 *   AudioDirector (gaps, the shared pool of hostile voices), before through the old rule.
 * - **Volley release:** a full charged volley from each gun family; before, the railgun's recorded shot for every gun;
 *   after, the gun's own recorded shot and its release voice with the heavier tail. A tap (light volley): before the
 *   autocannon's shot, after the gun's ordinary fire voice.
 * - **Near miss:** `combat.near-miss` has no recorded sample, only a Web Audio recipe; this renders that recipe offline
 *   with a small port of src/audio/synth.ts (`recipe` below: the same envelope and exponential sweeps, RBJ biquads for
 *   the Web Audio filters). An approximation of the browser's render, not the browser itself.
 *
 * Writes mono MP3s and listen.html to docs/testing/evidence/m7-combat-polish/cleanup-2026-12-23/ by default. Offline:
 * no network, no new dependency.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { audioManifest } from '../../src/audio/manifest.ts';
import type { CueDef, CueLayer } from '../../src/audio/manifest.ts';
import { bodyGate, nextVariant } from '../../src/audio/cannon-body.ts';
import { bodySeed, bodyVariants, renderBody, type BodyVoice } from '../../src/audio/body-voice.ts';
import { renderShimmer, shimmerGate } from '../../src/audio/shimmer.ts';
import { cueForEventIn, extraCuesForEvent, hostileFireCue, hostileFireLevel, levelForEvent, MIN_GAP_MS, volleyLayers } from '../../src/audio/routing.ts';
import { WEAPON_FAMILIES, type WeaponFamily } from '../../src/audio/weapon-voice.ts';
import { AudioDirector } from '../../src/app/audio-director.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { SeededRandom } from '../../src/domain/random.ts';
import { shipStats } from '../../src/domain/stats.ts';
import type { GameEvent } from '../../src/domain/state.ts';
import { NO_CHEATS, startTester, stepTester, testerBlocker, testerChoices, testerHulls, testerSlots, type TesterRound, type TesterSetup } from '../../src/domain/tester.ts';
import type { WebAudioEngine } from '../../src/platform/audio/web-audio-engine.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const RATE = 44100;
const at = process.argv.indexOf('--out');
const OUT = at > 0 && process.argv[at + 1] ? resolve(process.argv[at + 1]!) : join(ROOT, 'docs/testing/evidence/m7-combat-polish/cleanup-2026-12-23');
const manifest = audioManifest();
const content = bundledContent();
const MASTER = 0.9;

const MODULE: Readonly<Record<WeaponFamily, string>> = {
  autocannon: 'module.weapon.autocannon-mk1',
  pulse: 'module.weapon.pulse-laser-mk1',
  ion: 'module.weapon.ion-cannon-mk1',
  railgun: 'module.weapon.railgun-mk1',
  missile: 'module.weapon.missile-rack-mk1',
  plasma: 'module.weapon.plasma-lance-mk1',
};
const NAME: Readonly<Record<WeaponFamily, string>> = { autocannon: 'Autocannon', pulse: 'Pulse laser', ion: 'Ion cannon', railgun: 'Railgun', missile: 'Missile rack', plasma: 'Plasma lance' };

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

// ---------- The recipe synthesiser, offline (a port of src/audio/synth.ts for noise and tone layers) ----------

/** Web Audio's biquad (RBJ cookbook), its cutoff moved per block. */
function biquad(type: 'lowpass' | 'highpass' | 'bandpass', q: number): (x: number, hz: number) => number {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let lastHz = -1;
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  return (x, hz) => {
    if (Math.abs(hz - lastHz) > 0.5) {
      lastHz = hz;
      const w = (2 * Math.PI * Math.min(hz, RATE * 0.45)) / RATE;
      const alpha = Math.sin(w) / (2 * Math.max(0.0001, q));
      const cos = Math.cos(w);
      const a0 = 1 + alpha;
      if (type === 'lowpass') [b0, b1, b2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
      else if (type === 'highpass') [b0, b1, b2] = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
      else [b0, b1, b2] = [alpha, 0, -alpha];
      [b0, b1, b2, a1, a2] = [b0 / a0, b1 / a0, b2 / a0, (-2 * cos) / a0, (1 - alpha) / a0];
    }
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y;
  };
}

/** One noise or tone layer (clicks are not used by the cues rendered here), as synth.ts schedules it. */
function layer(l: CueLayer, out: Float32Array, gain: number): void {
  if (l.kind === 'clicks') throw new Error('clicks layers are not rendered by this tool');
  const t0 = l.start;
  const dur = l.attack + l.hold + l.release;
  const end = t0 + dur + 0.02;
  const env = (t: number): number => {
    if (t < t0) return 0;
    const u = t - t0;
    if (u < l.attack) return (u / Math.max(1e-6, l.attack)) * l.gain;
    if (u < l.attack + l.hold) return l.gain;
    if (u < dur) return l.gain * Math.pow(0.0001 / 1, (u - l.attack - l.hold) / Math.max(1e-6, l.release));
    return u < dur + 0.01 ? 0.0001 * l.gain * (1 - (u - dur) / 0.01) : 0;
  };
  const sweep = (from: number, to: number, t: number, span: number): number => from * Math.pow(to / from, Math.min(1, Math.max(0, (t - t0) / span)));
  const filter = l.filter ? biquad(l.filter.type as 'lowpass' | 'highpass' | 'bandpass', l.filter.q) : null;
  const rng = new SeededRandom(0xbe17);
  let brown = 0;
  let phase = 0;
  for (let i = Math.floor(t0 * RATE); i < Math.min(out.length, Math.ceil(end * RATE)); i++) {
    const t = i / RATE;
    let x: number;
    if (l.kind === 'tone') {
      let hz = sweep(l.from, l.to, t, dur);
      if (l.vibrato) hz += l.from * l.vibrato.depth * Math.sin(2 * Math.PI * l.vibrato.rate * (t - t0));
      phase = (phase + hz / RATE) % 1;
      x = l.wave === 'sine' ? Math.sin(2 * Math.PI * phase) : l.wave === 'square' ? (phase < 0.5 ? 1 : -1) : l.wave === 'sawtooth' ? 2 * phase - 1 : 1 - 4 * Math.abs(phase - 0.5);
    } else {
      const v = rng.nextFloat() * 2 - 1;
      brown = (brown + 0.02 * v) / 1.02;
      x = l.color === 'brown' ? brown * 3.5 : v;
    }
    if (filter && l.filter) x = filter(x, sweep(l.filter.from, l.filter.to, t, end - t0));
    out[i] = out[i]! + x * env(t) * gain;
  }
}

/** A recipe-only cue rendered offline at `level`. */
function recipe(c: CueDef, level: number): Float32Array {
  const seconds = Math.max(...c.layers.map((l) => (l.kind === 'clicks' ? 0 : l.start + l.attack + l.hold + l.release))) + 0.05;
  const out = new Float32Array(Math.ceil(seconds * RATE));
  for (const l of c.layers) layer(l, out, c.gain * level);
  return out;
}

// ---------- The engine's play, into a track ----------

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

class Mixer {
  readonly track: Track;
  private readonly bodyLast = new Map<string, { at: number; variant: number; shots: number }>();
  private readonly shimmerLast = new Map<string, { at: number; plays: number }>();
  constructor(seconds: number) {
    this.track = new Track(seconds);
  }
  play(id: string, level: number, atSeconds: number): void {
    const c = cue(id);
    const g = group(c);
    if (c.body) {
      const last = this.bodyLast.get(id) ?? { at: -Infinity, variant: 0, shots: 0 };
      const gate = bodyGate((atSeconds - last.at) * 1000);
      if (gate > 0) {
        const variant = nextVariant(last.variant, last.shots, bodyVariants(c.body.family));
        this.track.add(body(c.body.family, variant), c.body.gain * level * gate * g, atSeconds + 0.005);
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
    else if (c.layers.length > 0) this.track.add(recipe(c, 1), level * g, atSeconds + 0.005);
  }
}

// ---------- Rounds ----------

const slotsFor = (hull: string, module: string) => testerSlots(content, hull).filter((s) => s.type === 'weapon' && testerChoices(content, hull, s.id).some((m) => m.id === module));
function hullFor(module: string): string {
  return slotsFor('hull.helix.wasp', module).length > 0 ? 'hull.helix.wasp' : testerHulls(content).find((h) => slotsFor(h.id, module).length > 0)!.id;
}
/** A tester round with `module` on as many weapon slots as the power allows, `foes` at `distance`, the hull kept. */
function round(module: string, foes: readonly string[], distance: number): TesterRound {
  const hull = hullFor(module);
  let fit: Record<string, string> = Object.fromEntries(slotsFor(hull, module).map((s) => [s.id, module]));
  const setup = (f: Record<string, string>): TesterSetup => ({ hull, fit: f, enemies: [...foes], distance, cheats: { ...NO_CHEATS, keepHull: true } });
  while (Object.keys(fit).length > 1 && testerBlocker(content, setup(fit)) !== null) fit = Object.fromEntries(Object.entries(fit).slice(0, -1));
  const r = startTester(content, setup(fit), 0);
  if (!r.ok) throw new Error(`${module}: ${r.detail}`);
  return r.value;
}

interface Clip { readonly key: string; readonly title: string; readonly what: string; readonly before: Track | null; readonly after: Track }
interface Section { readonly title: string; readonly lede: string; readonly clips: Clip[] }
const sections: Section[] = [];

// Hostile guns, one by one.
{
  const s: Section = { title: 'Hostile guns', lede: 'One hostile shot, then its hit on your hull as it lands 0.75 s later. Before: every hostile sounded the same shared cue as the shot arrived. After: the gun crew\'s own family voice as the shot leaves, under yours (a boss deeper and longer, not louder).', clips: [] };
  const crews = [...content.enemies.values()].map((d) => [hostileFireCue(content, d.id, d.weapon.type), d] as const).filter((e): e is readonly [string, (typeof e)[1]] => e[0] !== null);
  for (const [id, def] of new Map(crews.map(([c, d]) => [c, d] as const))) {
    const before = new Mixer(1.8);
    const after = new Mixer(1.8);
    before.play('combat.enemy-fire', 1, 0.8);
    before.play('combat.hull-hit', 1, 0.8);
    after.play(id, hostileFireLevel(id), 0.05);
    after.play('combat.hull-hit', 1, 0.8);
    const users = crews.filter(([c]) => c === id).map(([, d]) => d.name);
    s.clips.push({ key: `hostile-${id.slice('combat.hostile-'.length)}`, title: users.join(', ') || def.name, what: `\`${id}\` at level ${hostileFireLevel(id).toFixed(2)} (yours play at 1).`, before: before.track, after: after.track });
  }
  sections.push(s);
}

// A crowd: four hostiles firing at you for four seconds.
{
  const s: Section = { title: 'A crowd', lede: 'Four seconds of two Red Wake skirmishers, a runner and a Helix patrol corvette firing at you in the combat tester (your hull kept, your guns quiet so theirs are heard), after three unheard seconds while they close. After: through the game\'s own AudioDirector (each gun\'s voice as it fires, one gap per voice, at most three hostile voices at once). Before: the same events through the old rule (the shared cue on every hit and pass, 250 ms apart).', clips: [] };
  let t = round(MODULE.autocannon, ['enemy.red-wake.skirmisher', 'enemy.red-wake.skirmisher', 'enemy.red-wake.runner', 'enemy.helix.patrol-corvette'], 200);
  const hold = { thrust: { x: 0, y: 0 }, brake: true } as const;
  for (let i = 0; i < 90; i++) t = stepTester(content, t, hold).round;
  const seconds = 4;
  const before = new Mixer(seconds + 1);
  const after = new Mixer(seconds + 1);
  let now = 0;
  const plays: { id: string; level: number; at: number }[] = [];
  const engine = { play: (id: string, level = 1) => plays.push({ id, level, at: now / 1000 }), setLoops: () => undefined, setTheme: () => undefined, setMood: () => undefined } as unknown as WebAudioEngine;
  const director = new AudioDirector(content, engine, () => now);
  const lastOld = new Map<string, number>();
  const oldCue = (id: string, level: number): void => {
    if (now - (lastOld.get(id) ?? -Infinity) < (MIN_GAP_MS[id] ?? 30)) return;
    lastOld.set(id, now);
    before.play(id, level, now / 1000);
  };
  let fired = 0;
  for (let i = 0; i < seconds * 30; i++) {
    now = (i * 1000) / 30;
    const was = t.state.tick;
    const out = stepTester(content, t, hold);
    t = out.round;
    fired += t.state.systems.shots.filter((x) => x.from !== 'player' && x.firedTick > was).length;
    director.onEvents(out.events, t.state);
    director.onFrame(t.state, false, null);
    for (const e of out.events) {
      if (e.type === 'ShipHit' || (e.type === 'ShotMissed' && e.target === 'player')) oldCue('combat.enemy-fire', 1);
      const id = cueForEventIn(content, t.state, e);
      if (id) oldCue(id, levelForEvent(e));
      for (const x of extraCuesForEvent(e)) oldCue(x, 1);
    }
  }
  // Only the sounds of the fight (no loops or music: the recording engine ignores them).
  for (const p of plays) if (manifest.cues.some((c) => c.id === p.id)) after.play(p.id, p.level, p.at);
  const voices = plays.filter((p) => p.id.startsWith('combat.hostile-')).length;
  s.clips.push({ key: 'crowd', title: 'Four hostiles firing at you', what: `${fired} hostile shots in 4 s; ${voices} hostile gun voices played after (the rest thinned by the gaps and the pool).`, before: before.track, after: after.track });
  sections.push(s);
}

// Volley release.
{
  const s: Section = { title: 'Charged volley release', lede: 'Before: a full volley played the railgun\'s recorded shot and a tap the autocannon\'s, whatever gun you had. After: the gun\'s own recorded shot with its release voice, its fire voice with a bigger, heavier tail; a tap is the gun\'s ordinary fire voice.', clips: [] };
  for (const family of WEAPON_FAMILIES) {
    if (family === 'missile') continue;
    const t = round(MODULE[family], ['enemy.helix.shield-frigate'], 200);
    const weapons = shipStats(content, t.state).weapons;
    const gun = weapons.findIndex((w) => w.module === MODULE[family]);
    for (const kind of ['full', 'light'] as const) {
      const e: Extract<GameEvent, { type: 'VolleyFired' }> = { type: 'VolleyFired', kind, strengthPermille: kind === 'full' ? 1000 : 300, guns: [gun], target: null, x: 0, y: 0 };
      const before = new Mixer(1.4);
      const after = new Mixer(1.4);
      before.play(kind === 'full' ? 'combat.railgun' : 'combat.autocannon', 1, 0.05);
      const layers = volleyLayers(content, t.state, e);
      for (const l of layers) after.play(l.cue, l.level, 0.05);
      s.clips.push({ key: `volley-${family}-${kind}`, title: `${NAME[family]}, ${kind === 'full' ? 'full volley' : 'a tap'}`, what: `After plays ${layers.map((l) => `\`${l.cue}\` ${l.level.toFixed(2)}`).join(', ')}.`, before: before.track, after: after.track });
    }
  }
  sections.push(s);
}

// Near miss.
{
  const s: Section = { title: 'Near miss', lede: 'A hostile shot passing you whooshes (at most one in 0.4 s). It has no recorded sample: this is its Web Audio recipe rendered offline by a small port of the game\'s synthesiser, close to but not exactly the browser\'s render. Unchanged by this ticket; it could not be heard offline before.', clips: [] };
  const alone = new Mixer(0.6);
  alone.play('combat.near-miss', 1, 0.05);
  s.clips.push({ key: 'near-miss', title: 'The near miss alone', what: '`combat.near-miss` at its cue gain.', before: null, after: alone.track });
  const pass = new Mixer(1.6);
  const id = hostileFireCue(content, 'enemy.red-wake.skirmisher', 'kinetic')!;
  pass.play(id, hostileFireLevel(id), 0.05);
  pass.play('combat.near-miss', 1, 0.8);
  s.clips.push({ key: 'near-miss-pass', title: 'A skirmisher\'s shot going past you', what: `\`${id}\` as it fires, the whoosh as it passes 0.75 s later.`, before: null, after: pass.track });
  sections.push(s);
}

// ---------- Output ----------

const db = (v: number): number => (v <= 0 ? -120 : Math.round(20 * Math.log10(v) * 10) / 10);
function rms(x: Float32Array): number {
  let s = 0;
  for (const v of x) s += v * v;
  return Math.sqrt(s / Math.max(1, x.length));
}
const peak = (x: Float32Array): number => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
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
    if (!beforeSilent) bytes += writeMp3(`${c.key}.before`, c.before!.data);
    bytes += writeMp3(`${c.key}.after`, c.after.data);
    count += (beforeSilent ? 0 : 1) + 1;
    const b = beforeSilent ? null : db(rms(c.before!.data));
    const a = db(rms(c.after.data));
    const p = db(peak(c.after.data));
    table.push(`| ${c.key} | ${b ?? 'none'} → ${a} | ${p} |`);
    const beforeButton = c.before === null ? '<span class="none">No before: could not be heard offline</span>' : beforeSilent ? '<span class="none">Before: nothing played</span>' : `<button data-src="${c.key}.before.mp3">Before</button>`;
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
<title>Combat cleanup clips</title>
<style>
  :root { --bg: #f6f5fa; --fg: #1c1a26; --muted: #5d5a6e; --card: #ffffff; --line: #d9d5e8; --accent: #b4462f; --accent-fg: #ffffff; }
  @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #14121c; --fg: #ece9f7; --muted: #a29fb5; --card: #1e1b2a; --line: #332e47; --accent: #ff8a66; --accent-fg: #14121c; } }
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
  <h1>Combat cleanup: hostile guns, the volley release, the near miss (M7-COMBAT-POLISH)</h1>
  <p class="lede">Candidate, unheard by a person: rendered offline from the game's own numbers. Levels at full sliders before the limiter; the engine's small per-play pitch variation is left out. The first page of combat sounds is <code>../../m7-combat-oomph-audio/listen.html</code>.</p>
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
console.log(`\n${count} clips, ${(bytes / 1024).toFixed(0)} KB of MP3 in ${OUT}`);
