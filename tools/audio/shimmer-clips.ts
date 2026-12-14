/**
 * node tools/audio/shimmer-clips.ts [--out <dir>]
 *
 * Listening clips for the humstone shimmer (Magitech R6, src/audio/shimmer.ts): every changed cue before and after,
 * rendered offline from the same numbers the game plays. Recorded samples are decoded with ffmpeg exactly as shipped
 * (audio/pixellab/clean) at their cue gain; the guns' synthesised low end (src/audio/cannon-body.ts) and the shimmer are
 * rendered by their own pure functions; everything goes through the cue's group level and the master gain at default
 * sliders (the limiter is left out; peaks are reported before it). Loops follow the game's level and pitch rules
 * (src/audio/routing.ts). Writes short mono MP3s and listen.html (before and after buttons per cue, relative paths)
 * to docs/testing/evidence/m7-sound-r6/ by default. Offline: no network, no new dependency.
 *
 * What a clip leaves out: the ±3% pitch variation the engine gives a sample per play, the limiter, and other cues that
 * play in the same moment (a hostile's shot with the hit that empties the Arcshell).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { audioManifest } from '../../src/audio/manifest.ts';
import type { CueDef, LoopSampleDef } from '../../src/audio/manifest.ts';
import { bodyGate, nextVariant } from '../../src/audio/cannon-body.ts';
import { bodySeed, bodyVariants, renderBody } from '../../src/audio/body-voice.ts';
import { engineShimmer, shotLevel, weaponCue } from '../../src/audio/routing.ts';
import { renderShimmer, renderShimmerLoop, shimmerGate } from '../../src/audio/shimmer.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const RATE = 44100;
const at = process.argv.indexOf('--out');
const OUT = at > 0 && process.argv[at + 1] ? resolve(process.argv[at + 1]!) : join(ROOT, 'docs/testing/evidence/m7-sound-r6');
const manifest = audioManifest();
const MASTER = 0.9;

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

function cue(id: string): CueDef {
  const c = manifest.cues.find((x) => x.id === id);
  if (!c) throw new Error(`no cue ${id}`);
  return c;
}

/** A clip under construction: mono, at RATE. */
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

const group = (c: { group: 'effects' | 'ambience' | 'dialogue' }): number => manifest.groups[c.group] * MASTER;

/** State the engine keeps per cue between plays: the gun body's and the shimmer's gates and variant walks. */
interface Plays { bodyAt: number; bodyVariant: number; bodyShots: number; shimmerAt: number; shimmerPlays: number }
const fresh = (): Plays => ({ bodyAt: -Infinity, bodyVariant: 0, bodyShots: 0, shimmerAt: -Infinity, shimmerPlays: 0 });

/** One play of a cue as the engine plays it (src/platform/audio/web-audio-engine.ts `play`), with or without its shimmer. */
function playCue(t: Track, id: string, atSeconds: number, withShimmer: boolean, plays: Plays, level = 1): void {
  const c = cue(id);
  const g = group(c);
  if (c.body) {
    const gate = bodyGate((atSeconds - plays.bodyAt) * 1000);
    if (gate > 0) {
      const variant = nextVariant(plays.bodyVariant, plays.bodyShots, bodyVariants(c.body.family));
      t.add(renderBody(c.body.family, RATE, bodySeed(c.body.family, variant)), c.body.gain * level * gate * g, atSeconds + 0.005);
      plays.bodyAt = atSeconds;
      plays.bodyVariant = variant;
      plays.bodyShots++;
    }
  }
  if (c.shimmer && withShimmer) {
    const gate = shimmerGate(c.shimmer.voice, (atSeconds - plays.shimmerAt) * 1000);
    if (gate > 0) {
      t.add(renderShimmer(c.shimmer.voice, RATE, plays.shimmerPlays), c.shimmer.gain * level * gate * g, atSeconds + 0.005);
      plays.shimmerAt = atSeconds;
      plays.shimmerPlays++;
    }
  }
  if (c.sample) t.add(decode(c.sample.file), c.sample.gain * level * g, atSeconds + 0.005);
  else if (c.layers.length > 0) throw new Error(`${id}: a synthesised-only cue cannot be rendered here`);
}

/** A sample loop played at a level and playback rate that change over time (linear interpolation, loop body wrap). */
function loopInto(t: Track, def: LoopSampleDef, groupGain: number, level: (s: number) => number, rate: (s: number) => number): void {
  const src = decode(def.file);
  const a = def.loopStart * RATE;
  const b = Math.min(def.loopEnd * RATE, src.length - 1);
  let pos = a;
  for (let i = 0; i < t.data.length; i++) {
    const s = i / RATE;
    const k = Math.floor(pos);
    const f = pos - k;
    const v = src[k]! * (1 - f) + src[Math.min(src.length - 1, k + 1)]! * f;
    t.data[i] = t.data[i]! + v * def.gain * level(s) * groupGain;
    pos += rate(s);
    if (pos >= b) pos = a + (pos - b);
  }
}

/** A shimmer loop at a level that changes over time. */
function shimmerLoopInto(t: Track, which: 'engine' | 'beam', level: (s: number) => number): void {
  const def = manifest.shimmerLoops[which];
  const src = renderShimmerLoop(which, RATE);
  const g = manifest.groups[def.group] * MASTER * def.gain;
  for (let i = 0; i < t.data.length; i++) t.data[i] = t.data[i]! + src[i % src.length]! * level(i / RATE) * g;
}

/** Levels follow the game's setTargetAtTime smoothing (a third of the ramp time as the constant), from silence. */
function smoothed(target: (s: number) => number, rampSeconds: number): (s: number) => number {
  const step = 1 / RATE;
  const k = 1 - Math.exp(-step / Math.max(0.01, rampSeconds / 3));
  const cache = new Float32Array(Math.ceil(12 * RATE));
  let v = 0;
  for (let i = 0; i < cache.length; i++) {
    v += (target(i / RATE) - v) * k;
    cache[i] = v;
  }
  return (s) => cache[Math.min(cache.length - 1, Math.round(s * RATE))]!;
}

interface Clip {
  readonly key: string;
  readonly title: string;
  readonly what: string;
  readonly before: Track | null;
  readonly after: Track;
  /** The shimmer alone (as mixed), for the level column. */
  readonly shimmer: Track;
}

const clips: Clip[] = [];

/** A cue clip: the same plays with and without the shimmer, and the shimmer alone. */
function cueClip(key: string, title: string, what: string, seconds: number, plays: readonly { id: string; at: number; level?: number }[], silentBefore = false): void {
  const before = new Track(seconds);
  const after = new Track(seconds);
  const shimmer = new Track(seconds);
  const pb = new Map<string, Plays>();
  const pa = new Map<string, Plays>();
  const ps = new Map<string, Plays>();
  const get = (m: Map<string, Plays>, id: string): Plays => {
    let p = m.get(id);
    if (!p) m.set(id, (p = fresh()));
    return p;
  };
  for (const p of plays) {
    const c = cue(p.id);
    const isNew = c.layers.length === 0 && !c.sample;
    if (!isNew) playCue(before, beforeId(p.id), p.at, false, get(pb, p.id), p.level);
    playCue(after, p.id, p.at, true, get(pa, p.id), p.level);
    if (c.shimmer) {
      const s = get(ps, p.id);
      const gate = shimmerGate(c.shimmer.voice, (p.at - s.shimmerAt) * 1000);
      if (gate > 0) {
        shimmer.add(renderShimmer(c.shimmer.voice, RATE, s.shimmerPlays), c.shimmer.gain * (p.level ?? 1) * gate * group(c), p.at + 0.005);
        s.shimmerAt = p.at;
        s.shimmerPlays++;
      }
    }
  }
  clips.push({ key, title, what, before: silentBefore ? null : before, after, shimmer });
}

/** What played before R6 for a cue that is new in R6 but replaces an older one (the spells borrowed other cues). */
function beforeId(id: string): string {
  return ({ 'spell.cast': 'creature.glass-chime', 'spell.fold': 'combat.phase-on', 'spell.arc': 'combat.ion', 'spell.sunseed': 'combat.explosion' } as Record<string, string>)[id] ?? id;
}

// The player's guns: three shots at each gun's own cadence.
const guns: readonly [string, string][] = [
  ['module.weapon.autocannon-mk1', 'Autocannon'],
  ['module.weapon.pulse-laser-mk1', 'Pulse laser'],
  ['module.weapon.ion-cannon-mk1', 'Ion cannon'],
  ['module.weapon.railgun-mk1', 'Railgun'],
  ['module.weapon.plasma-lance-mk1', 'Plasma lance'],
];
for (const [module, name] of guns) {
  const w = weaponCue(module);
  const gap = 1 / w.perSecond;
  const shots = w.perSecond >= 4 ? 6 : 3;
  cueClip(`gun-${w.cue.replace('combat.', '')}`, `${name} (conjured shot)`, `\`${w.cue}\`: ${shots} shots at its cadence (${w.perSecond} a second)${shots > 3 ? '; rapid fire thins the shimmer' : ''}.`, gap * (shots - 1) + 1.2, Array.from({ length: shots }, (_, n) => ({ id: w.cue, at: 0.05 + n * gap, level: shotLevel('player', w.cue) })));
}
cueClip('arcshell-hit', 'Arcshell hit', '`combat.shield-hit`: two hits on your Arcshell, 0.4 s apart.', 1.4, [{ id: 'combat.shield-hit', at: 0.05 }, { id: 'combat.shield-hit', at: 0.45 }]);
cueClip('ripple-ward', 'Ripple ward', 'A hit with the ripple ward up: `combat.shield-hit` and the new `spell.ripple` (before, only the hit played).', 1.2, [{ id: 'combat.shield-hit', at: 0.05 }, { id: 'spell.ripple', at: 0.05 }]);
cueClip('spell-arc-chain', 'Arc chain', 'The cast (`spell.cast`, was the glass chime) and the chain (`spell.arc`, was the ion shot) together.', 1.6, [{ id: 'spell.cast', at: 0.05 }, { id: 'spell.arc', at: 0.05 }]);
cueClip('spell-sunseed', 'Sunseed', 'The cast (`spell.cast`), then the burst (`spell.sunseed`, was the explosion) a second later (the delay here is illustrative).', 3, [{ id: 'spell.cast', at: 0.05 }, { id: 'spell.sunseed', at: 1.05 }]);
cueClip('spell-fold', 'Fold', '`spell.fold` (was the phase screen coming on).', 1.4, [{ id: 'spell.fold', at: 0.05 }]);
cueClip('arcshell-down', 'Arcshell power-down (new)', 'The hit that empties the bar (`combat.shield-hit`), then the new `combat.arcshell-down`. Before, only the hit played.', 1.8, [{ id: 'combat.shield-hit', at: 0.05 }, { id: 'combat.arcshell-down', at: 0.1 }]);
cueClip('arcshell-up', 'Arcshell back (new)', 'The new `combat.arcshell-up` as the bar starts to recharge. Before, nothing played.', 1, [{ id: 'combat.arcshell-up', at: 0.05 }], true);

// The engine: from rest to top speed over 4 s, holding for 2 s (level and pitch as src/audio/routing.ts loopLevels).
{
  const seconds = 6;
  const share = (s: number): number => Math.min(1, s / 4);
  const engine = manifest.loops.find((l) => l.id === 'loop.engine')!;
  const before = new Track(seconds);
  const after = new Track(seconds);
  const shimmer = new Track(seconds);
  const level = smoothed((s) => Math.min(1, 0.25 + 0.75 * share(s)), 0.12);
  const pitch = (s: number): number => 0.85 + 0.5 * share(s);
  for (const t of [before, after]) loopInto(t, engine.sample!, manifest.groups[engine.group] * MASTER, level, pitch);
  const sl = smoothed((s) => engineShimmer(share(s)), 0.12);
  shimmerLoopInto(after, 'engine', sl);
  shimmerLoopInto(shimmer, 'engine', sl);
  clips.push({ key: 'engine', title: 'Engine, rest to top speed', what: '`loop.engine` from rest to top speed over 4 s, then holding; the humstone shimmer rises from a fifth of top speed.', before, after, shimmer });
}
// The mining beam on ferrite for 3 s.
{
  const seconds = 3;
  const ferrite = manifest.loops.find((l) => l.id === 'loop.mining.ferrite')!;
  const before = new Track(seconds);
  const after = new Track(seconds);
  const shimmer = new Track(seconds);
  const level = smoothed((s) => (s < 2.6 ? 1 : 0), 0.12);
  for (const t of [before, after]) loopInto(t, ferrite.sample!, manifest.groups[ferrite.group] * MASTER, level, () => 1);
  shimmerLoopInto(after, 'beam', level);
  shimmerLoopInto(shimmer, 'beam', level);
  clips.push({ key: 'mining-beam', title: 'Mining beam', what: '`loop.mining.ferrite` for about 2.6 s; the beam shimmer sings under it.', before, after, shimmer });
}

// Short fades at the ends, then 16-bit WAV to MP3 with ffmpeg.
const db = (v: number): number => (v <= 0 ? -120 : Math.round(20 * Math.log10(v) * 10) / 10);
function rms(x: Float32Array): number {
  let s = 0;
  for (const v of x) s += v * v;
  return Math.sqrt(s / Math.max(1, x.length));
}
const peak = (x: Float32Array): number => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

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
const rows: { clip: Clip; beforeDb: number | null; afterDb: number; shimmerDb: number; peakDb: number }[] = [];
for (const c of clips) {
  rows.push({ clip: c, beforeDb: c.before ? db(rms(c.before.data)) : null, afterDb: db(rms(c.after.data)), shimmerDb: db(rms(c.shimmer.data)), peakDb: db(peak(c.after.data)) });
  if (c.before) bytes += writeMp3(`${c.key}.before`, c.before.data);
  bytes += writeMp3(`${c.key}.after`, c.after.data);
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/`([^`]+)`/g, '<code>$1</code>');
const under = (r: (typeof rows)[number]): string => {
  if (r.beforeDb === null) return 'new';
  const d = Math.round((r.beforeDb - r.shimmerDb) * 10) / 10;
  return d >= 0 ? `${d} dB under the sound` : `${-d} dB over what played before: a new sound on top`;
};
const cards = rows
  .map(
    (r) => `    <section>
      <h2>${esc(r.clip.title)}</h2>
      <p>${esc(r.clip.what)}</p>
      <div class="row">
        ${r.clip.before ? `<button data-src="${r.clip.key}.before.mp3">Before</button>` : '<span class="none">Before: nothing played</span>'}
        <button data-src="${r.clip.key}.after.mp3" class="after">After</button>
      </div>
      <p class="num">RMS ${r.beforeDb === null ? '' : `before ${r.beforeDb} dB, `}after ${r.afterDb} dB; shimmer alone ${r.shimmerDb} dB (${under(r)}); peak ${r.peakDb} dBFS before the limiter.</p>
    </section>`,
  )
  .join('\n');
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Humstone shimmer clips</title>
<style>
  :root { --bg: #f6f5fa; --fg: #1c1a26; --muted: #5d5a6e; --card: #ffffff; --line: #d9d5e8; --accent: #6b3fd1; --accent-fg: #ffffff; }
  @media (prefers-color-scheme: dark) { :root { --bg: #14121c; --fg: #ece9f7; --muted: #a29fb5; --card: #1e1b2a; --line: #332e47; --accent: #a585ff; --accent-fg: #14121c; } }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.5 system-ui, sans-serif; }
  main { max-width: 760px; margin: 0 auto; padding: 24px 16px 48px; }
  h1 { font-size: 1.5rem; margin: 0 0 4px; }
  h2 { font-size: 1.05rem; margin: 0 0 4px; }
  p { margin: 0 0 8px; }
  .lede { color: var(--muted); margin-bottom: 20px; }
  section { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 14px 16px; margin: 0 0 12px; }
  .row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin: 6px 0 8px; }
  button { font: inherit; padding: 8px 18px; border-radius: 8px; border: 1px solid var(--line); background: transparent; color: var(--fg); cursor: pointer; min-width: 96px; }
  button.after { background: var(--accent); color: var(--accent-fg); border-color: var(--accent); }
  button.playing { outline: 2px solid var(--accent); outline-offset: 2px; }
  .none { color: var(--muted); font-size: 0.9rem; }
  .num { color: var(--muted); font-size: 0.85rem; }
  code { font-size: 0.85em; }
</style>
</head>
<body>
<main>
  <h1>Humstone shimmer (Magitech R6)</h1>
  <p class="lede">Each sound before and after the shimmer, rendered offline from the game's own numbers (candidate). Before: no shimmer. After: the smaller pass (2026-12-08, after "too big"): every shimmer about 5 dB down with shorter rings, the ripple ward and the Arcshell back about 8 dB down and quicker, the power-down about half a second. Headphones or a phone speaker both help. Levels are at full sliders (the group levels the game mixes at), before the limiter.</p>
${cards}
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
console.log('| Clip | RMS before → after (dB) | Shimmer alone (dB) | Peak after (dBFS) |');
console.log('|---|---|---|---|');
for (const r of rows) console.log(`| ${r.clip.key} | ${r.beforeDb ?? '—'} → ${r.afterDb} | ${r.shimmerDb} (${under(r)}) | ${r.peakDb} |`);
console.log(`\n${clips.length} clips, ${(bytes / 1024).toFixed(0)} KB of MP3 in ${OUT}`);
