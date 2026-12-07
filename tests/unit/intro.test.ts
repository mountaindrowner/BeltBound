import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatAgo, formatPlayTime, selectSaveSummary } from '../../src/application/save-summary.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { coverFit } from '../../src/render/cover-fit.ts';
import { BOOT_MS, FADE_IN_MS, FADE_OUT_MS, GATE_FAILS_MS, INTRO_BEATS, TYPE_CPS, beatMs, introSkip, introTap, introTick, introView, readMs, startIntro, textStartMs, totalMs, typeMs, type IntroState } from '../../src/render/intro-script.ts';
import { drawWordmark, WORDMARK_H, WORDMARK_W } from '../../src/render/wordmark.ts';
import { audioManifest } from '../../src/audio/manifest.ts';

const content = bundledContent();

/** Run the timeline with nobody touching it, in 16 ms frames, until it ends; returns the time each beat started. */
function watch(from: IntroState, start: number): { starts: number[]; end: number } {
  let s = from;
  const starts = [start];
  let now = start;
  while (!s.done && now < start + 5 * 60_000) {
    now += 16;
    const next = introTick(s, now);
    if (next.beat !== s.beat) starts.push(next.startedAt);
    s = next;
  }
  return { starts, end: now };
}

describe('story intro script', () => {
  it('tells the six beats the art is made for, in order, short and in the masterplan story', () => {
    expect(INTRO_BEATS.map((b) => b.id)).toEqual(['scene.intro.01-reach', 'scene.intro.02-meridian', 'scene.intro.03-rim', 'scene.intro.04-transit', 'scene.intro.05-void', 'scene.intro.06-pip']);
    for (const b of INTRO_BEATS) {
      // One to three lines on a phone plate. Slide 01 may run to four (owner, 2026-12-07, DECISIONS "fewer questions;
      // passing lines, slide 1…": a fourth line so the opening can scoff at the manuscripts properly).
      expect(b.text.length, b.id).toBeLessThanOrEqual(b.id === 'scene.intro.01-reach' ? 240 : 160);
      expect(b.text.length, b.id).toBeGreaterThan(20);
    }
    expect(INTRO_BEATS.at(-1)!.speaker).toBe('PIP');
    expect(INTRO_BEATS.at(-1)!.text).toBe('Emergency power. Hello. I am PIP.');
    expect(INTRO_BEATS.map((b) => b.text).join(' ')).toMatch(/Calloway Survey & Freight[\s\S]*Kestrel[\s\S]*transponder[\s\S]*PIP[\s\S]*void/);
  });

  it('every cue it plays exists in the audio manifest', () => {
    const cues = new Set(audioManifest().cues.map((c) => c.id));
    for (const b of INTRO_BEATS) if (b.cue) expect(cues.has(b.cue), b.cue).toBe(true);
    for (const id of ['title.sting', 'title.start', 'comms.pip', 'ui.confirm', 'ui.back', 'ui.select']) expect(cues.has(id), id).toBe(true);
  });

  it('the gates fail on screen a second or so after slide 02 says so, and before its last line has typed (M7-WORDS-02)', () => {
    const meridian = INTRO_BEATS[1]!;
    const said = textStartMs(1) + ((meridian.text.indexOf('gates failed') + 'gates failed'.length) / TYPE_CPS) * 1000;
    expect(meridian.cue).toBe('intro.fail');
    expect(meridian.cueAt).toBe(GATE_FAILS_MS);
    expect(GATE_FAILS_MS - said).toBeGreaterThanOrEqual(500);
    expect(GATE_FAILS_MS - said).toBeLessThanOrEqual(1500);
    expect(GATE_FAILS_MS).toBeLessThan(textStartMs(1) + typeMs(meridian));
    // Every slide is one page: 50 words or fewer, no em dashes.
    for (const b of INTRO_BEATS) {
      expect(b.text.split(/\s+/).length, b.id).toBeLessThanOrEqual(50);
      expect(b.text, b.id).not.toMatch(/[—–]/);
    }
  });

  it('runs about a minute untouched, each beat long enough to read and none dragging', () => {
    for (let i = 0; i < INTRO_BEATS.length; i++) {
      expect(readMs(INTRO_BEATS[i]!)).toBeGreaterThanOrEqual(3000);
      expect(beatMs(i)).toBeLessThanOrEqual(15_000);
      expect(textStartMs(i) + typeMs(INTRO_BEATS[i]!)).toBeLessThan(beatMs(i));
    }
    expect(textStartMs(INTRO_BEATS.length - 1)).toBe(FADE_IN_MS + BOOT_MS);
    const total = totalMs();
    expect(total).toBeGreaterThan(40_000);
    expect(total).toBeLessThan(75_000);
    const { starts, end } = watch(startIntro(1000), 1000);
    expect(starts).toHaveLength(INTRO_BEATS.length);
    // The untouched run ends within a frame or two of the computed length.
    expect(Math.abs(end - 1000 - total)).toBeLessThanOrEqual(16 * INTRO_BEATS.length * 2);
    // Each beat starts exactly where the previous one finished fading out.
    for (let i = 1; i < starts.length; i++) expect(starts[i]! - starts[i - 1]!).toBeGreaterThanOrEqual(beatMs(i - 1) + FADE_OUT_MS);
  });

  it('a tap finishes the typing first, the next tap moves on; taps while fading are ignored', () => {
    let s = startIntro(0);
    const midTyping = textStartMs(0) + 300;
    expect(introView(s, midTyping, false).chars).toBeLessThan(INTRO_BEATS[0]!.text.length);
    s = introTap(s, midTyping);
    expect(s.typedAt).toBe(midTyping);
    expect(s.leavingAt).toBeNull();
    expect(introView(s, midTyping, false).chars).toBe(INTRO_BEATS[0]!.text.length);
    s = introTap(s, midTyping + 100);
    expect(s.leavingAt).toBe(midTyping + 100);
    expect(introTap(s, midTyping + 150)).toBe(s);
    expect(introView(s, midTyping + 100 + FADE_OUT_MS / 2, false).cover).toBeCloseTo(0.5, 1);
    s = introTick(s, midTyping + 100 + FADE_OUT_MS);
    expect(s.beat).toBe(1);
    expect(s.startedAt).toBe(midTyping + 100 + FADE_OUT_MS);
    expect(introView(s, s.startedAt, false)).toMatchObject({ chars: 0, cover: 1 });
  });

  it('a finished line holds for its reading time, then moves on by itself', () => {
    let s = introTap(startIntro(0), 100); // typed at once
    expect(introTick(s, 100 + readMs(INTRO_BEATS[0]!) - 1).leavingAt).toBeNull();
    s = introTick(s, 100 + readMs(INTRO_BEATS[0]!));
    expect(s.leavingAt).toBe(100 + readMs(INTRO_BEATS[0]!));
  });

  it('skip ends it at once from anywhere, and it stays ended', () => {
    const s = introSkip(introTap(startIntro(0), 50));
    expect(s).toMatchObject({ done: true, skipped: true });
    expect(introTick(s, 99_999)).toBe(s);
    expect(introTap(s, 99_999)).toBe(s);
    expect(introSkip(s)).toBe(s);
  });

  it('the hand-off beat ends without fading to black (the game appears under it)', () => {
    let s: IntroState = { beat: INTRO_BEATS.length - 1, startedAt: 0, typedAt: 10, leavingAt: null, done: false, skipped: false };
    s = introTap(s, 20);
    expect(s.leavingAt).toBe(20);
    s = introTick(s, 20 + FADE_OUT_MS);
    expect(s).toMatchObject({ done: true, skipped: false, beat: INTRO_BEATS.length - 1 });
  });

  it('Reduce motion holds the camera still (cuts, not pans); otherwise the camera moves through the beat', () => {
    const s = startIntro(0);
    expect(introView(s, 0, true).progress).toBe(0.5);
    expect(introView(s, beatMs(0), true).progress).toBe(0.5);
    const a = introView(s, 500, false).progress;
    const b = introView(s, beatMs(0), false).progress;
    expect(a).toBeGreaterThanOrEqual(0);
    expect(b).toBeGreaterThan(a);
    expect(b).toBeLessThanOrEqual(1);
  });
});

describe('front-end canvas fit', () => {
  it('covers the screen at a whole-number scale near 270 rows', () => {
    for (const [w, h, dpr] of [[844, 390, 3], [844, 390, 2], [844, 390, 1], [1024, 768, 2], [1366, 1024, 2], [667, 375, 2], [932, 430, 3]] as const) {
      const f = coverFit(w, h, dpr);
      expect(Number.isInteger(f.scale), `${w}x${h}@${dpr}`).toBe(true);
      expect(f.cssWidth).toBeGreaterThanOrEqual(w - 1 / dpr);
      expect(f.cssHeight).toBeGreaterThanOrEqual(h - 1 / dpr);
      expect(f.height, `${w}x${h}@${dpr}`).toBeGreaterThanOrEqual(220);
      expect(f.height, `${w}x${h}@${dpr}`).toBeLessThanOrEqual(400);
      expect(f.width).toBeGreaterThanOrEqual(f.height);
    }
    expect(coverFit(844, 390, 3)).toMatchObject({ scale: 4, width: 633, height: 293 });
  });
});

describe('wordmark', () => {
  it('uses palette colours only, hard alpha, and is the same every time', () => {
    const palette = JSON.parse(readFileSync('art/style/palette.json', 'utf8')) as { ramps: Record<string, string[]> };
    const allowed = new Set(Object.values(palette.ramps).flat().map((c) => c.toUpperCase()));
    allowed.add('#FFFFFF'); // the glint: meridian-pale's top
    const a = new Uint8ClampedArray(WORDMARK_W * WORDMARK_H * 4);
    const b = new Uint8ClampedArray(WORDMARK_W * WORDMARK_H * 4);
    drawWordmark(a, 40);
    drawWordmark(b, 40);
    expect(a).toEqual(b);
    let opaque = 0;
    for (let i = 0; i < a.length; i += 4) {
      expect([0, 255]).toContain(a[i + 3]);
      if (a[i + 3] === 0) continue;
      opaque++;
      const hex = `#${[a[i]!, a[i + 1]!, a[i + 2]!].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
      expect(allowed.has(hex), hex).toBe(true);
    }
    expect(opaque).toBeGreaterThan(WORDMARK_W * WORDMARK_H * 0.4);
  });
});

describe('save summary on the title screen', () => {
  it('formats play time and save age', () => {
    expect(formatPlayTime(0)).toBe('<1 min');
    expect(formatPlayTime(30 * 60 * 42)).toBe('42 min');
    expect(formatPlayTime(30 * 60 * 185)).toBe('3 h 05 min');
    expect(formatPlayTime(-5)).toBe('<1 min');
    expect(formatAgo(30_000)).toBe('just now');
    expect(formatAgo(4 * 60_000)).toBe('4 min ago');
    expect(formatAgo(5 * 3_600_000)).toBe('5 h ago');
    expect(formatAgo(3 * 86_400_000)).toBe('3 days ago');
  });

  it('a new game: the Kestrel at Dock Nine, 900 Cr, the opening job, chapter 1', () => {
    const state = createNewGame(content);
    const s = selectSaveSummary(content, state, 1_000_000, 1_000_000 + 120_000);
    expect(s).toEqual({ ship: 'Kestrel', credits: '900 Cr', location: 'Dock Nine, Anchor', chapter: 1, mission: '1.1 Broken Contract', playTime: '<1 min', saved: 'Saved 2 min ago', pilot: { name: 'Kit Marrow', portrait: 'portrait.pilot.01' } });
  });

  it('follows the pinned job, a renamed ship, credits and time played; never changes the state', () => {
    const base = createNewGame(content);
    const state = { ...base, credits: 12_345, shipName: 'Tallow', tick: 30 * 60 * 75, missions: { active: { ...base.missions.active, 'mission.ch2.ember-run': { stage: 0, counts: {}, done: [], missed: [], startedTick: 0 } }, completed: ['mission.ch1.broken-contract'], pinned: 'mission.ch2.ember-run' } };
    const frozen = JSON.stringify(state);
    const s = selectSaveSummary(content, state, null, 0);
    expect(s).toMatchObject({ ship: 'Tallow (Kestrel)', credits: '12,345 Cr', chapter: 2, mission: '2.2 The Ember Run', playTime: '1 h 15 min', saved: null });
    expect(JSON.stringify(state)).toBe(frozen);
  });

  it('with an empty journal it names the last chapter finished', () => {
    const base = createNewGame(content);
    const state = { ...base, missions: { active: {}, completed: ['mission.ch1.broken-contract', 'mission.ch2.more-hands'], pinned: null } };
    expect(selectSaveSummary(content, state, Number.NaN, 0)).toMatchObject({ mission: null, chapter: 2, saved: null });
  });
});
