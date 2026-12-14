/**
 * node tools/audio/cannon-report.ts [--json <path>]
 *
 * Measures the player's gun shots before and after their synthesised low end (M6-COMBAT-05, src/audio/cannon-body.ts):
 * each gun cue's recorded sample alone (decoded with ffmpeg exactly as shipped, at its cue gain) and with its body
 * layered under it (first variant, at its body gain), through the effects group and master gains (the limiter is left
 * out: peaks are reported before it). Loudness is RMS over the shot's first 300 ms; the low band is the RMS of the
 * signal band-passed 40–120 Hz (two second-order high-passes at 40 Hz and two low-passes at 120 Hz). Also reports a
 * hostile shot with its hit, the M6-COMBAT-03 comparison. Offline; reads audio/pixellab/clean and content/audio.json.
 * Since M7-COMBAT-OOMPH the low end is part of each gun's fire voice (src/audio/weapon-voice.ts, a cue of its own played
 * with the shot): "after" is the shot with its standard fire voice.
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { audioManifest } from '../../src/audio/manifest.ts';
import { bodySeed, renderBody } from '../../src/audio/body-voice.ts';
import { fireVoiceCue, shotLevel, weaponCue } from '../../src/audio/routing.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const RATE = 44100;
const WINDOW = Math.round(0.3 * RATE);

function decode(file: string): Float32Array {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', join(ROOT, 'audio/pixellab/clean', file), '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 64 << 20 });
  return new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
}

/** RBJ biquad, applied in place over a copy. */
function biquad(x: Float32Array, type: 'lowpass' | 'highpass', f0: number, q = Math.SQRT1_2): Float32Array {
  const w = (2 * Math.PI * f0) / RATE;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  const b0 = type === 'lowpass' ? (1 - cos) / 2 : (1 + cos) / 2;
  const b1 = type === 'lowpass' ? 1 - cos : -(1 + cos);
  const b2 = b0;
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i]! + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]!; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

const db = (v: number): number => (v <= 0 ? -120 : Math.round(20 * Math.log10(v) * 10) / 10);
function rms(x: Float32Array): number {
  let s = 0;
  const n = Math.min(x.length, WINDOW);
  for (let i = 0; i < n; i++) s += x[i]! * x[i]!;
  return Math.sqrt(s / Math.max(1, n));
}
const peak = (x: Float32Array): number => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const band = (x: Float32Array): Float32Array => biquad(biquad(biquad(biquad(x, 'highpass', 40), 'highpass', 40), 'lowpass', 120), 'lowpass', 120);

const manifest = audioManifest();
const out = manifest.groups.effects * 0.9;
function mix(...parts: { data: Float32Array; gain: number }[]): Float32Array {
  const length = Math.max(WINDOW, ...parts.map((p) => p.data.length));
  const m = new Float32Array(length);
  for (const p of parts) for (let i = 0; i < p.data.length; i++) m[i] = m[i]! + p.data[i]! * p.gain * out;
  return m;
}
const cue = (id: string): NonNullable<ReturnType<typeof manifest.cues.find>> => {
  const c = manifest.cues.find((x) => x.id === id);
  if (!c?.sample) throw new Error(`${id} has no sample`);
  return c;
};

interface Row { gun: string; cue: string; family: string | null; before: { rmsDb: number; lowDb: number; peakDb: number }; after: { rmsDb: number; lowDb: number; peakDb: number }; bodyAlone: { rmsDb: number; lowDb: number } | null }
const rows: Row[] = [];
const guns = ['module.weapon.autocannon-mk1', 'module.weapon.pulse-laser-mk1', 'module.weapon.ion-cannon-mk1', 'module.weapon.railgun-mk1', 'module.weapon.plasma-lance-mk1'];
for (const gun of guns) {
  const id = weaponCue(gun).cue;
  const c = cue(id);
  const level = shotLevel('player', id);
  const sample = { data: decode(c.sample!.file), gain: c.sample!.gain * level };
  const before = mix(sample);
  const voice = fireVoiceCue(gun);
  const def = c.body ?? (voice === null ? undefined : manifest.cues.find((x) => x.id === voice)?.body);
  const body = def ? { data: renderBody(def.family, RATE, bodySeed(def.family, 0)), gain: def.gain * level } : null;
  const after = body ? mix(sample, body) : before;
  const alone = body ? mix(body) : null;
  rows.push({
    gun, cue: id, family: def?.family ?? null,
    before: { rmsDb: db(rms(before)), lowDb: db(rms(band(before))), peakDb: db(peak(before)) },
    after: { rmsDb: db(rms(after)), lowDb: db(rms(band(after))), peakDb: db(peak(after)) },
    bodyAlone: alone ? { rmsDb: db(rms(alone)), lowDb: db(rms(band(alone))) } : null,
  });
}
const hostileShot = mix({ data: decode(cue('combat.enemy-fire').sample!.file), gain: cue('combat.enemy-fire').sample!.gain });
const hostileWithHit = mix({ data: decode(cue('combat.enemy-fire').sample!.file), gain: cue('combat.enemy-fire').sample!.gain }, { data: decode(cue('combat.hull-hit').sample!.file), gain: cue('combat.hull-hit').sample!.gain });
const hostile = { shotRmsDb: db(rms(hostileShot)), shotLowDb: db(rms(band(hostileShot))), withHitRmsDb: db(rms(hostileWithHit)), withHitLowDb: db(rms(band(hostileWithHit))) };

console.log('| Gun | Family | RMS before → after (dB) | Low band 40–120 Hz before → after (dB) | Peak before → after (dBFS, pre-limiter) |');
console.log('|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.gun.replace('module.weapon.', '')} | ${r.family ?? '—'} | ${r.before.rmsDb} → ${r.after.rmsDb} | ${r.before.lowDb} → ${r.after.lowDb} | ${r.before.peakDb} → ${r.after.peakDb} |`);
console.log(`\nHostile shot: RMS ${hostile.shotRmsDb} dB, low band ${hostile.shotLowDb} dB; with its hull hit: RMS ${hostile.withHitRmsDb} dB, low band ${hostile.withHitLowDb} dB.`);
const at = process.argv.indexOf('--json');
if (at > 0 && process.argv[at + 1]) writeFileSync(process.argv[at + 1]!, JSON.stringify({ windowMs: 300, rows, hostile }, null, 2) + '\n');
