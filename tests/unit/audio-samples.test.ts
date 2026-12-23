import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { audioManifest } from '../../src/audio/manifest.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { cueForEvent, systemCues, weaponCue } from '../../src/audio/routing.ts';
import { allSampleFiles, effectFiles, loopPosition, mapPosition, takeFor, takeLevel, themeTakes, wantedTake } from '../../src/audio/samples.ts';

/**
 * Recorded samples (PixelLab batches M5-AUDIO-01, the M5-AUDIO-02 music pilot and its grit-folk redo): the decisions about which take plays, and the files
 * themselves, measured offline. The measurements come from audio/pixellab/clean/index.json (written by
 * tools/audio/clean.ts from the cleaned files); the MP3 durations are re-derived here from the files' own
 * frame headers so the index cannot drift from what ships.
 */

const manifest = audioManifest();
interface Entry { id: string; kind: 'music' | 'effect' | 'loop'; file: string; bytes: number; sha256: string; channels: number; seconds: number; peakDb: number; rmsDb: number; lufs: number; truePeakDb: number; loopStart?: number; loopEnd?: number; seam?: { correlation: number; jumpRatio: number } }
const index = new Map(((JSON.parse(readFileSync('audio/pixellab/clean/index.json', 'utf8')) as { entries: Entry[] }).entries).map((e) => [e.file, e]));
const entry = (file: string): Entry => {
  const e = index.get(file);
  if (!e) throw new Error(`${file} is not in audio/pixellab/clean/index.json`);
  return e;
};

/** Duration of an MPEG-1 Layer III file from its frames, minus the encoder delay and padding in its LAME tag. */
function mp3Seconds(bytes: Uint8Array): number {
  const bitrates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  const rates = [44100, 48000, 32000];
  let i = 0;
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) i = 10 + ((bytes[6]! << 21) | (bytes[7]! << 14) | (bytes[8]! << 7) | bytes[9]!);
  let frames = 0;
  let rate = 44100;
  let trim = 0;
  let first = true;
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff || (bytes[i + 1]! & 0xfe) !== 0xfa) throw new Error(`no MPEG-1 Layer III frame at byte ${i}`);
    const bitrate = bitrates[bytes[i + 2]! >> 4]!;
    rate = rates[(bytes[i + 2]! >> 2) & 3]!;
    const length = Math.floor((144000 * bitrate) / rate) + ((bytes[i + 2]! >> 1) & 1);
    if (first) {
      // The first frame may be the Xing/Info tag (no audio); its LAME extension holds delay and padding.
      const text = String.fromCharCode(...bytes.subarray(i, i + length));
      const tag = Math.max(text.indexOf('Info'), text.indexOf('Xing'));
      if (tag >= 0) {
        const at = i + tag + 141;
        trim = ((bytes[at]! << 4) | (bytes[at + 1]! >> 4)) + (((bytes[at + 1]! & 0x0f) << 8) | bytes[at + 2]!);
        i += length;
        first = false;
        continue;
      }
    }
    first = false;
    frames++;
    i += length;
  }
  return (frames * 1152 - trim) / rate;
}

describe('sample decisions', () => {
  it('calm and explore share the calm take; tension and combat fall back to calmer takes that exist', () => {
    expect(wantedTake('calm')).toBe('calm');
    expect(wantedTake('explore')).toBe('calm');
    expect(takeFor('combat', () => true)).toBe('combat');
    expect(takeFor('combat', (t) => t !== 'combat')).toBe('tension');
    expect(takeFor('tension', (t) => t === 'calm')).toBe('calm');
    expect(takeFor('explore', (t) => t === 'combat')).toBeNull();
    expect(takeLevel('calm')).toBeLessThan(takeLevel('explore'));
  });

  it('loops wrap inside the body, and a mood change picks the new take up at the same point of its body', () => {
    const a = { loopStart: 0.5, loopEnd: 80.5 };
    const b = { loopStart: 0.5, loopEnd: 100.5 };
    expect(loopPosition(a, 0.5, 10)).toBeCloseTo(10.5);
    expect(loopPosition(a, 0.5, 80)).toBeCloseTo(0.5);
    expect(loopPosition(a, 70, 20)).toBeCloseTo(10);
    expect(mapPosition(a, 40.5, b)).toBeCloseTo(50.5);
    expect(mapPosition(a, 0.2, b)).toBeCloseTo(0.5);
  });
});

describe('combat-depth sounds (M4-13 events)', () => {
  it('missiles, point defence, resistance, deflection, heat, subsystems and the phase screen have their own cues', () => {
    expect(cueForEvent({ type: 'MissileLaunched', missile: 'm', from: 'enemy.instance.1', target: 'player' })).toBe('combat.missile-launch');
    // Your racks launch on a press (M7-COMBAT-HANDSON): each launch sounds, louder than theirs.
    expect(cueForEvent({ type: 'MissileLaunched', missile: 'm', from: 'player', target: 'enemy.instance.1' })).toBe('combat.missile-launch');
    expect(cueForEvent({ type: 'MissileIntercepted', missile: 'm', by: 'player', x: 0, y: 0 })).toBe('combat.point-defence');
    expect(cueForEvent({ type: 'MissileHit', missile: 'm', target: 'enemy.instance.1', shield: 0, hull: 10, x: 0, y: 0 })).toBe('combat.missile-hit');
    expect(cueForEvent({ type: 'MissileHit', missile: 'm', target: 'player', shield: 0, hull: 10, x: 0, y: 0 })).toBeNull();
    expect(cueForEvent({ type: 'HostileHit', enemy: 'e', shield: 5, hull: 0, deflected: 0, damageType: 'energy' })).toBe('combat.shield-resist');
    expect(cueForEvent({ type: 'HostileHit', enemy: 'e', shield: 0, hull: 3, deflected: 4, damageType: 'kinetic' })).toBe('combat.deflect');
    // M7-COMBAT-OOMPH: a clean hull hit is heard now (it was drawn, not heard): the bare hull's clank.
    expect(cueForEvent({ type: 'HostileHit', enemy: 'e', shield: 0, hull: 3, deflected: 0, damageType: 'kinetic' })).toBe('combat.hull-clank');
    expect(cueForEvent({ type: 'Overheated' })).toBe('combat.overheat');
    expect(cueForEvent({ type: 'HeatRecovered' })).toBe('combat.cooldown');
    expect(cueForEvent({ type: 'PhaseActivated', untilTick: 10 })).toBe('combat.phase-on');
    expect(weaponCue('module.weapon.railgun-mk1').cue).toBe('combat.railgun');
    expect(weaponCue('module.weapon.plasma-lance-mk1').cue).toBe('combat.plasma');
    expect(weaponCue('module.weapon.missile-rack-mk1').cue).toBe('combat.missile-launch');
    // Edges without events: a subsystem back up, the phase screen dropping; nothing on the first frame.
    expect(systemCues(null, { down: 0, phase: false })).toEqual([]);
    expect(systemCues({ down: 1, phase: true }, { down: 0, phase: false })).toEqual(['combat.subsystem-up', 'combat.phase-off']);
    expect(systemCues({ down: 0, phase: false }, { down: 1, phase: true })).toEqual([]);
  });
});

describe('sample files', () => {
  it('every sample named in content/audio.json is cleaned, indexed, unchanged and in the format its use needs', () => {
    const files = allSampleFiles(manifest);
    expect(files.length).toBeGreaterThan(20);
    for (const file of files) {
      const e = entry(file);
      const path = `audio/pixellab/clean/${file}`;
      expect(existsSync(path), path).toBe(true);
      const data = readFileSync(path);
      expect(createHash('sha256').update(data).digest('hex'), file).toBe(e.sha256);
      expect(Math.abs(mp3Seconds(new Uint8Array(data)) - e.seconds), `${file}: frame-header duration vs index`).toBeLessThan(0.03);
      expect(existsSync(`audio/provenance/${e.id}.md`), `${e.id} provenance`).toBe(true);
      expect(e.channels, file).toBe(e.kind === 'music' ? 2 : 1);
    }
  });

  it('loop points in the content match the cleaned files, and every loop seam is continuous', () => {
    const loops = [...manifest.loops.flatMap((l) => (l.sample ? [l.sample] : [])), ...manifest.music.flatMap((t) => themeTakes(t).map(([, s]) => s))];
    expect(loops.length).toBeGreaterThan(10);
    for (const s of loops) {
      const e = entry(s.file);
      expect(e.loopStart, s.file).toBeCloseTo(s.loopStart, 3);
      expect(e.loopEnd, s.file).toBeCloseTo(s.loopEnd, 3);
      expect(s.loopEnd, s.file).toBeLessThanOrEqual(e.seconds);
      // The audio before the loop end matches the audio before the loop start, and the jump is an ordinary step, not a click.
      expect(e.seam!.correlation, s.file).toBeGreaterThan(0.8);
      expect(e.seam!.jumpRatio, s.file).toBeLessThan(8);
    }
  });

  it('music takes: one seamless loop of 60-120 s per mood, levelled to -16 LUFS with headroom', () => {
    const regions = manifest.music.filter((t) => t.use === 'region' && t.samples);
    expect(regions.map((t) => t.system).sort()).toEqual(['system.anchor', 'system.cinder', 'system.drift', 'system.kepler', 'system.nacre', 'system.pale']);
    for (const t of regions) expect(themeTakes(t).map(([take]) => take), t.id).toEqual(['calm', 'tension', 'combat']);
    // The title has calm and tension; the story intro has its calm take only (its tension loop came back 151 s long, too big to keep decoded for one beat), so its tension beat falls back to calm.
    expect(themeTakes(manifest.music.find((t) => t.use === 'title')!).map(([take]) => take)).toEqual(['calm', 'tension']);
    expect(themeTakes(manifest.music.find((t) => t.use === 'story')!).map(([take]) => take)).toEqual(['calm']);
    for (const t of manifest.music) {
      for (const [take, s] of themeTakes(t)) {
        const e = entry(s.file);
        expect(s.loopEnd - s.loopStart, `${t.id} ${take}`).toBeGreaterThanOrEqual(60);
        expect(s.loopEnd - s.loopStart, `${t.id} ${take}`).toBeLessThanOrEqual(120);
        expect(Math.abs(e.lufs + 16), `${t.id} ${take} loudness ${e.lufs}`).toBeLessThan(1);
        expect(e.truePeakDb, `${t.id} ${take}`).toBeLessThanOrEqual(-1);
      }
    }
  });

  it('the grit-folk redo (M5-AUDIO-02 redo) plays on Anchor of Home and the title calm; the title tension stays on the cyber-folk pilot; every take they replaced stays indexed, unchanged and recorded for rollback', () => {
    // The style of each active take. The redo's cap did not cover a grit-folk title tension, so that slot keeps the pilot take.
    const active = [
      ['music.anchor-of-home', [['calm', 'gritfolk'], ['tension', 'gritfolk'], ['combat', 'gritfolk']]],
      ['music.beltborn-title', [['calm', 'gritfolk'], ['tension', 'cyberfolk']]],
    ] as const;
    const unchanged = (file: string): Entry => {
      const e = entry(file);
      const path = `audio/pixellab/clean/${e.file}`;
      expect(existsSync(path), path).toBe(true);
      expect(createHash('sha256').update(readFileSync(path)).digest('hex'), path).toBe(e.sha256);
      return e;
    };
    for (const [id, takes] of active) {
      const theme = manifest.music.find((t) => t.id === id)!;
      expect(themeTakes(theme).map(([take, s]) => [take, s.file]), id).toEqual(takes.map(([k, style]) => [k, `${id}.${style}.${k}.mp3`]));
      for (const [k, style] of takes) {
        // The orchestral M5-AUDIO-01 take.
        const orchestral = unchanged(`${id}.${k}.mp3`);
        expect(readFileSync(`audio/provenance/${orchestral.id}.md`, 'utf8'), orchestral.id).toContain('## Previous take (M5-AUDIO-02');
        // The cyber-folk pilot take: replaced where the redo made a grit-folk take, else still playing and recorded as such.
        const pilot = unchanged(`${id}.cyberfolk.${k}.mp3`);
        expect(readFileSync(`audio/provenance/${pilot.id}.md`, 'utf8'), pilot.id).toContain(style === 'gritfolk' ? '## Previous take (M5-AUDIO-02 redo' : '## Still active after the M5-AUDIO-02 redo');
        if (style === 'gritfolk') expect(readFileSync(`audio/provenance/${id}.gritfolk.${k}.md`, 'utf8'), `${id}.gritfolk.${k}`).toContain('Batch: M5-AUDIO-02 redo');
      }
    }
  });

  it('every open system (Kepler and its chapter 4 sectors included) plays a recorded theme with a combat take for its fights and its boss', () => {
    const content = bundledContent();
    // Chapters 7 and 8 (docs/design/campaign-ch7-8-2026-12.md D22): Red Meridian's theme is the sequencer's until the
    // owner budgets recorded takes. It has a theme of its own, and no samples it does not have.
    // Recorded region music for Terminus is an optional owner-budget item too (plan campaign-ch7-8 §3.4, M8-WORLD-TERMINUS):
    // until the owner approves one, its sequencer theme plays. Named here so any other system without a take still fails.
    const SEQUENCER = ['system.red-meridian', 'system.terminus'];
    for (const s of content.systems.values()) {
      if (s.sectors.length === 0) continue;
      const theme = manifest.music.find((t) => t.use === 'region' && t.system === s.id);
      if (SEQUENCER.includes(s.id)) {
        expect(theme, s.id).toBeDefined();
        expect(theme!.samples, s.id).toBeUndefined();
        continue;
      }
      expect(theme?.samples, s.id).toBeDefined();
      // A boss fight is the combat mood (the director has no separate boss state): it plays the combat take.
      expect(takeFor('combat', (t) => theme!.samples![t] !== undefined), s.id).toBe('combat');
    }
    expect(content.enemies.get('enemy.red-wake.crownbreaker')?.boss).toBeTruthy();
  });

  it('effect samples are short, UI samples are short and quieter than combat, and no file clips', () => {
    const cues = manifest.cues.filter((c) => c.sample);
    expect(cues.length).toBeGreaterThan(30);
    for (const c of cues) expect(entry(c.sample!.file).seconds, c.id).toBeLessThanOrEqual(c.id === 'ship.lane' ? 3 : 2);
    for (const c of cues.filter((x) => x.ui)) expect(entry(c.sample!.file).seconds, c.id).toBeLessThanOrEqual(0.4);
    for (const e of index.values()) expect(e.peakDb, e.file).toBeLessThanOrEqual(-0.9);
    // Level in the mix: the file's RMS plus the cue's sample gain (the group level is shared by both sides here).
    const level = (c: (typeof cues)[number]): number => entry(c.sample!.file).rmsDb + 20 * Math.log10(c.sample!.gain);
    const ui = cues.filter((c) => c.ui).map(level);
    const combat = cues.filter((c) => c.id.startsWith('combat.')).map(level);
    expect(ui.length).toBeGreaterThan(4);
    expect(Math.max(...ui)).toBeLessThan(Math.max(...combat));
    expect(ui.reduce((a, b) => a + b, 0) / ui.length).toBeLessThan(combat.reduce((a, b) => a + b, 0) / combat.length);
  });

  it('effects and loops are a small set loaded after the first touch; music is per theme', () => {
    const bytes = effectFiles(manifest).reduce((a, f) => a + entry(f).bytes, 0);
    expect(bytes).toBeLessThan(1.5 * 1024 * 1024);
    for (const t of manifest.music) expect(themeTakes(t).reduce((a, [, s]) => a + entry(s.file).bytes, 0), t.id).toBeLessThan(4.5 * 1024 * 1024);
  });
});
