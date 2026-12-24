import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatAgo, formatPlayTime, selectSaveSummary } from '../../src/application/save-summary.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { coverFit } from '../../src/render/cover-fit.ts';
import { BOOT_MS, CALLOUT_MS, FADE_IN_MS, FADE_OUT_MS, GATE_FAILS_MS, INTRO_BEATS, LAUNCH_MS, MORPH_MS, STAMP_MS, CAPTION_MIN_MS, CAPTION_SPLIT_WORDS, TYPE_CPS, beatMs, captionSchedule, captionsOf, introSkip, introTap, introTick, introView, morphsOut, phraseTypedMs, startIntro, textStartMs, totalMs, type IntroBeat, type IntroState } from '../../src/render/intro-script.ts';
import { drawWordmark, WORDMARK_H, WORDMARK_W } from '../../src/render/wordmark.ts';
import { audioManifest } from '../../src/audio/manifest.ts';

const content = bundledContent();

/** The six beats the owner approved (M5-INTRO-01, M7-WORDS-02, M7-WORDS-03), word for word: the montage must not touch them. */
const APPROVED: readonly IntroBeat[] = [
  { id: 'scene.intro.01-reach', kicker: 'The Vesper Reach', text: 'The manuscripts say the Weave of all magic is older than the stars, wiser than kings, and… it goes on like that. Nine hundred pages.\nThen someone really smart measured it, gauged it, attached screens.\nMagic is engineering now.', speaker: null, mood: 'calm', cue: 'intro.whoosh', cueAt: 0 },
  { id: 'scene.intro.02-meridian', kicker: 'The Meridian Combine', text: "The Meridian Combine ran eight systems' gates on humstone, tuned to the percent.\nThen the gates failed, and the Combine with them.\nNobody has a table for that.", speaker: null, mood: 'calm', cue: 'intro.fail', cueAt: GATE_FAILS_MS },
  { id: 'scene.intro.03-rim', kicker: 'The rim', text: 'Now the rim is open again: claims for the taking, salvage crews, factions with plans, and things that drift in from deep space.', speaker: null, mood: 'tension', cue: 'intro.whoosh', cueAt: 0 },
  { id: 'scene.intro.04-transit', kicker: 'Calloway Survey & Freight', text: 'You signed with Calloway Survey & Freight. They gave you a worn Kestrel survey-miner, a dormant claim transponder and a navigation assistant called PIP.', speaker: null, mood: 'explore', cue: 'intro.signal', cueAt: CALLOUT_MS[1]! },
  { id: 'scene.intro.05-void', kicker: 'In transit', text: 'Calloway folded while you were in transit. The contract is void. The ship is yours.', speaker: null, mood: 'calm', cue: 'intro.stamp', cueAt: STAMP_MS },
  { id: 'scene.intro.06-pip', kicker: 'Dock Nine · exterior', text: 'Emergency power. Hello. I am PIP.', speaker: 'PIP', mood: 'calm', cue: 'intro.power', cueAt: 500 },
];

/** The public-history montage (M7-INTRO-MONTAGE; Creative Directions 0.3 §6), words as given. */
const MONTAGE: readonly { id: string; kicker: string; text: string; mood: string; morph: boolean }[] = [
  { id: 'scene.intro.h1-homeworld', kicker: 'The homeworld', text: 'A green world, a long time ago.\nKingdoms. Wizards in towers. Things in the forests with opinions.\nMagic was everywhere, and nobody agreed on what it was.', mood: 'calm', morph: false },
  { id: 'scene.intro.h2-workshops', kicker: 'The workshops', text: 'Then people started writing it down.\nWizards took apprentices, apprentices took patents, and the towers grew chimneys.\nThe stones that hummed went into engines.', mood: 'explore', morph: true },
  { id: 'scene.intro.h3-contact', kicker: 'First contact', text: 'The first ship made it to the next star and found the neighbours already there.\nOlder peoples in older ships, running on gates and stones somebody else had left behind.\nThey were very polite about it.', mood: 'explore', morph: true },
  { id: 'scene.intro.h4-neighbours', kicker: 'The neighbours', text: "The neighbours had instruments for magic. Humans had a habit of talking to it, and sometimes it answered.\nEach side thought the other's method was faintly embarrassing.\nThey argued about it for ten thousand years, and built everything together anyway.", mood: 'calm', morph: false },
];

const at = (id: string): number => INTRO_BEATS.findIndex((b) => b.id === id);

/** Tap until the beat starts leaving (one tap per caption, two when it is still typing). */
function tapOut(from: IntroState, now: number): IntroState {
  let s = from;
  for (let i = 0; i < 20 && s.leavingAt === null && !s.done; i++) s = introTap(s, now);
  return s;
}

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
  it('opens with the four-beat history montage, then the six approved beats unchanged, word for word', () => {
    expect(INTRO_BEATS.map((b) => b.id)).toEqual([...MONTAGE.map((m) => m.id), ...APPROVED.map((b) => b.id)]);
    // The approved beats are the same objects field for field (no morph, no reading cap, nothing added).
    expect(INTRO_BEATS.slice(MONTAGE.length)).toStrictEqual(APPROVED);
    MONTAGE.forEach((m, i) => {
      const b = INTRO_BEATS[i]!;
      expect({ id: b.id, kicker: b.kicker, text: b.text, mood: b.mood, morph: b.morph === true }).toEqual(m);
      expect(b.speaker).toBeNull();
      // One page each: 50 words or fewer, three lines.
      expect(b.text.split(/\s+/).length, b.id).toBeLessThanOrEqual(50);
      expect(b.text.split('\n'), b.id).toHaveLength(3);
    });
    // The typing and fade constants are unchanged; the scene moments are timed to the words (below).
    expect({ TYPE_CPS, FADE_IN_MS, FADE_OUT_MS, BOOT_MS }).toEqual({ TYPE_CPS: 42, FADE_IN_MS: 700, FADE_OUT_MS: 450, BOOT_MS: 1600 });
  });

  it('shows one caption at a time, in the beats\' own words (owner, 2026-12-13: "limited size text boxes with less text")', () => {
    for (const b of INTRO_BEATS) {
      const captions = captionsOf(b.text);
      // Nothing added, dropped or reworded: the captions rejoin into the beat's text.
      expect(captions.join(' '), b.id).toBe(b.text.replace(/\n/g, ' '));
      for (const c of captions) {
        expect(c.trim(), b.id).toBe(c);
        // Short enough for a two-line box: a line over the split length is cut at its sentence ends or colon.
        expect(c.length, `${b.id}: ${c}`).toBeLessThanOrEqual(115);
      }
    }
    expect(CAPTION_SPLIT_WORDS).toBe(16);
    expect(captionsOf(INTRO_BEATS[at('scene.intro.01-reach')]!.text)).toEqual([
      'The manuscripts say the Weave of all magic is older than the stars, wiser than kings, and… it goes on like that.',
      'Nine hundred pages.',
      'Then someone really smart measured it, gauged it, attached screens.',
      'Magic is engineering now.',
    ]);
    expect(captionsOf(INTRO_BEATS[at('scene.intro.03-rim')]!.text)[0]).toBe('Now the rim is open again:');
    // A short line with several sentences stays one caption.
    expect(captionsOf(INTRO_BEATS[at('scene.intro.05-void')]!.text)).toHaveLength(1);
  });

  it('the transit call-outs and the stamp land as their words type', () => {
    const transit = INTRO_BEATS[at('scene.intro.04-transit')]!.text;
    expect(CALLOUT_MS).toEqual([phraseTypedMs(transit, 'Kestrel survey-miner'), phraseTypedMs(transit, 'claim transponder'), phraseTypedMs(transit, 'called PIP')]);
    expect(CALLOUT_MS[0]!).toBeLessThan(CALLOUT_MS[1]!);
    expect(CALLOUT_MS[1]!).toBeLessThan(CALLOUT_MS[2]!);
    expect(INTRO_BEATS[at('scene.intro.04-transit')]!.cueAt).toBe(CALLOUT_MS[1]);
    expect(STAMP_MS).toBe(phraseTypedMs(INTRO_BEATS[at('scene.intro.05-void')]!.text, 'The contract is void.'));
  });

  it('the montage keeps the fair-play twist: no spoiler words, no dates, no em dashes in any beat', () => {
    // The world shown is never named; nothing about ancestry, seeding, a prophecy or the Combine before its own slide.
    for (const b of INTRO_BEATS.slice(0, MONTAGE.length)) {
      const words = `${b.kicker}\n${b.text}`;
      expect(words, b.id).not.toMatch(/\bearth|\bancest|\bseed|\bprophe|\bmeridian|\bcombine\b|\bweave\b/i);
      // Only the owner's "ten thousand years" (canon ledger C5); no numerical date.
      expect(words, b.id).not.toMatch(/\d/);
    }
    for (const b of INTRO_BEATS) expect(`${b.kicker} ${b.text}`, b.id).not.toMatch(/[—–]/);
  });

  it('tells the six beats the art is made for, short and in the masterplan story', () => {
    for (const b of INTRO_BEATS.slice(MONTAGE.length)) {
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
    const m = at('scene.intro.02-meridian');
    const meridian = INTRO_BEATS[m]!;
    const said = phraseTypedMs(meridian.text, 'gates failed');
    expect(said).toBe(textStartMs(m) + captionSchedule(meridian.text)[1]!.start + Math.round(('Then the gates failed'.length / TYPE_CPS) * 1000));
    expect(meridian.cue).toBe('intro.fail');
    expect(meridian.cueAt).toBe(GATE_FAILS_MS);
    expect(GATE_FAILS_MS - said).toBeGreaterThanOrEqual(500);
    expect(GATE_FAILS_MS - said).toBeLessThanOrEqual(1500);
    expect(GATE_FAILS_MS).toBeLessThan(textStartMs(m) + captionSchedule(meridian.text)[2]!.start);
    // Every slide is one page: 50 words or fewer, no em dashes.
    for (const b of INTRO_BEATS) {
      expect(b.text.split(/\s+/).length, b.id).toBeLessThanOrEqual(50);
      expect(b.text, b.id).not.toMatch(/[—–]/);
    }
  });

  it('runs about a minute and a half untouched (60 to 105 s), each caption long enough to read and none dragging', () => {
    for (let i = 0; i < INTRO_BEATS.length; i++) {
      for (const c of captionSchedule(INTRO_BEATS[i]!.text)) {
        expect(c.end - c.start).toBeGreaterThanOrEqual(CAPTION_MIN_MS);
        expect(c.end - c.start).toBeLessThanOrEqual(7000);
        // Every caption holds at least 0.9 s after it has typed.
        expect(c.end - c.typed).toBeGreaterThanOrEqual(900);
      }
      expect(beatMs(i)).toBeLessThanOrEqual(15_000);
    }
    expect(textStartMs(INTRO_BEATS.length - 1)).toBe(FADE_IN_MS + BOOT_MS);
    const total = totalMs();
    expect(total).toBeGreaterThan(60_000);
    expect(total).toBeLessThan(105_000);
    // The approved beats alone take about what they took before (55.2 s with their fades).
    const approved = INTRO_BEATS.slice(MONTAGE.length).reduce((sum, _, i) => sum + beatMs(i + MONTAGE.length) + FADE_OUT_MS, 0);
    expect(approved).toBeGreaterThan(45_000);
    expect(approved).toBeLessThan(60_000);
    const { starts, end } = watch(startIntro(1000), 1000);
    expect(starts).toHaveLength(INTRO_BEATS.length);
    // The untouched run ends within a frame or two of the computed length.
    expect(Math.abs(end - 1000 - total)).toBeLessThanOrEqual(16 * INTRO_BEATS.length * 2);
    // Each beat starts exactly where the previous one finished fading out.
    for (let i = 1; i < starts.length; i++) expect(starts[i]! - starts[i - 1]!).toBeGreaterThanOrEqual(beatMs(i - 1) + FADE_OUT_MS);
  });

  it('a tap finishes the caption first, the next shows the next caption, the last moves on; taps while fading are ignored', () => {
    // From the Vesper Reach slide into the Meridian slide (a fade through black, not a morph).
    const r = at('scene.intro.01-reach');
    const captions = captionsOf(INTRO_BEATS[r]!.text);
    let s: IntroState = { beat: r, startedAt: 0, shift: 0, leavingAt: null, done: false, skipped: false };
    const midTyping = textStartMs(r) + 300;
    expect(introView(s, midTyping, false)).toMatchObject({ caption: 0 });
    expect(introView(s, midTyping, false).chars).toBeLessThan(captions[0]!.length);
    s = introTap(s, midTyping);
    expect(s.leavingAt).toBeNull();
    expect(introView(s, midTyping, false)).toMatchObject({ caption: 0, chars: captions[0]!.length });
    // Each further tap brings the next caption in, typing from its first letter.
    for (let k = 1; k < captions.length; k++) {
      s = introTap(s, midTyping + 10 * k);
      expect(introView(s, midTyping + 10 * k, false)).toMatchObject({ caption: k, chars: 0 });
      s = introTap(s, midTyping + 10 * k);
      expect(introView(s, midTyping + 10 * k, false)).toMatchObject({ caption: k, chars: captions[k]!.length });
    }
    expect(s.leavingAt).toBeNull();
    s = introTap(s, midTyping + 100);
    expect(s.leavingAt).toBe(midTyping + 100);
    expect(introTap(s, midTyping + 150)).toBe(s);
    expect(introView(s, midTyping + 100 + FADE_OUT_MS / 2, false).cover).toBeCloseTo(0.5, 1);
    s = introTick(s, midTyping + 100 + FADE_OUT_MS);
    expect(s.beat).toBe(r + 1);
    expect(s.startedAt).toBe(midTyping + 100 + FADE_OUT_MS);
    expect(introView(s, s.startedAt, false)).toMatchObject({ chars: 0, cover: 1, morph: null });
  });

  it('a finished caption holds for its reading time, then the next comes in by itself; the last one moves the beat on', () => {
    const schedule = captionSchedule(INTRO_BEATS[0]!.text);
    const s = introTap(startIntro(0), 100); // the first caption typed at once
    const next = 100 + schedule[1]!.start - schedule[0]!.typed;
    expect(introView(s, next - 1, false).caption).toBe(0);
    expect(introView(s, next, false)).toMatchObject({ caption: 1, chars: 0 });
    const end = 100 + schedule[schedule.length - 1]!.end - schedule[0]!.typed;
    expect(introTick(s, end - 1).leavingAt).toBeNull();
    expect(introTick(s, end).leavingAt).toBe(end);
  });

  it('skip ends it at once from anywhere, and it stays ended', () => {
    const s = introSkip(introTap(startIntro(0), 50));
    expect(s).toMatchObject({ done: true, skipped: true });
    expect(introTick(s, 99_999)).toBe(s);
    expect(introTap(s, 99_999)).toBe(s);
    expect(introSkip(s)).toBe(s);
  });

  it('the hand-off beat ends without fading to black (the game appears under it)', () => {
    let s: IntroState = { beat: INTRO_BEATS.length - 1, startedAt: 0, shift: 0, leavingAt: null, done: false, skipped: false };
    s = tapOut(s, 20);
    expect(s.leavingAt).toBe(20);
    s = introTick(s, 20 + FADE_OUT_MS);
    expect(s).toMatchObject({ done: true, skipped: false, beat: INTRO_BEATS.length - 1 });
  });

  it('the changing of things: h1 to h2 to h3 dissolve in place, never through black; h3 to h4 and h4 to the Reach fade', () => {
    expect(INTRO_BEATS.map((_, i) => morphsOut(i))).toEqual([true, true, false, false, false, false, false, false, false, false]);
    expect(MORPH_MS).toBeGreaterThanOrEqual(300);
    expect(MORPH_MS).toBeLessThanOrEqual(1200);
    // h1 runs out by itself: it never covers to black as it leaves.
    let s = startIntro(0);
    const leave = beatMs(0);
    s = introTick(s, leave);
    expect(s.leavingAt).toBe(leave);
    for (const k of [0, 0.25, 0.5, 0.99]) expect(introView(s, leave + FADE_OUT_MS * k, false).cover).toBe(0);
    s = introTick(s, leave + FADE_OUT_MS);
    expect(s.beat).toBe(1);
    // h2 comes in over it: no cover, a dissolve from 0 to 1 over MORPH_MS with h1 under it at the end of its move.
    const start = s.startedAt;
    const v0 = introView(s, start, false);
    expect(v0.cover).toBe(0);
    expect(v0.morph).toEqual({ from: 0, fromElapsed: beatMs(0) + FADE_OUT_MS, amount: 0 });
    let last = -1;
    for (let t = 0; t < MORPH_MS; t += 50) {
      const v = introView(s, start + t, false);
      expect(v.cover).toBe(0);
      expect(v.morph!.amount).toBeGreaterThan(last);
      expect(v.morph!.from).toBe(0);
      last = v.morph!.amount;
    }
    expect(introView(s, start + MORPH_MS / 2, false).morph!.amount).toBeCloseTo(0.5, 5);
    expect(introView(s, start + MORPH_MS, false).morph).toBeNull();
    // The line types under the dissolve as on any beat.
    expect(introView(s, start + MORPH_MS, false).chars).toBeGreaterThan(0);
    // h2 to h3 the same way.
    s = introTick(tapOut(s, start + 2000), start + 2001 + FADE_OUT_MS);
    expect(s.beat).toBe(2);
    expect(introView(s, s.startedAt + 10, false)).toMatchObject({ cover: 0, morph: { from: 1 } });
    // h3 to h4 fades through black, and h4 fades in.
    s = tapOut(s, s.startedAt + 2000);
    expect(introView(s, s.leavingAt! + FADE_OUT_MS / 2, false).cover).toBeCloseTo(0.5, 1);
    s = introTick(s, s.leavingAt! + FADE_OUT_MS);
    expect(s.beat).toBe(3);
    expect(introView(s, s.startedAt, false)).toMatchObject({ cover: 1, morph: null });
    // h4 to the Reach: a fade out, then the Reach fades in.
    s = tapOut(s, s.startedAt + 2000);
    expect(introView(s, s.leavingAt! + FADE_OUT_MS / 2, false).cover).toBeCloseTo(0.5, 1);
    s = introTick(s, s.leavingAt! + FADE_OUT_MS);
    expect(INTRO_BEATS[s.beat]!.id).toBe('scene.intro.01-reach');
    expect(introView(s, s.startedAt, false)).toMatchObject({ cover: 1, morph: null });
  });

  it('Reduce motion makes the morphs hard cuts: no dissolve, no black, the camera still', () => {
    let s = introTick(tapOut(startIntro(0), 20), 20 + FADE_OUT_MS);
    expect(s.beat).toBe(1);
    for (const t of [0, MORPH_MS / 2, MORPH_MS]) expect(introView(s, s.startedAt + t, true)).toMatchObject({ cover: 0, morph: null, progress: 0.5 });
    s = introTick(tapOut(s, s.startedAt + 20), s.startedAt + 20 + FADE_OUT_MS);
    expect(introView(s, s.startedAt, true)).toMatchObject({ beat: 2, cover: 0, morph: null });
  });

  it('tap and skip keep working in the middle of a morph', () => {
    let s = introTick(tapOut(startIntro(0), 20), 20 + FADE_OUT_MS);
    const mid = s.startedAt + MORPH_MS / 2;
    const before = introView(s, mid, false);
    // A tap finishes the caption; the dissolve runs on by the clock.
    s = introTap(s, mid);
    expect(introView(s, mid, false)).toMatchObject({ caption: 0, chars: captionsOf(INTRO_BEATS[1]!.text)[0]!.length, morph: before.morph });
    // Tapping on starts h2 leaving even mid-dissolve; h3 then comes in over h2.
    s = tapOut(s, mid + 50);
    expect(s.leavingAt).toBe(mid + 50);
    expect(introView(s, mid + 60, false).cover).toBe(0);
    s = introTick(s, mid + 50 + FADE_OUT_MS);
    expect(introView(s, s.startedAt, false).morph).toMatchObject({ from: 1, amount: 0 });
    // Skip ends it at once.
    const skipped = introSkip(s);
    expect(skipped).toMatchObject({ done: true, skipped: true });
    expect(introTick(skipped, s.startedAt + 100)).toBe(skipped);
  });

  it('first contact launches after its dissolve, and each montage cue plays on its beat', () => {
    const h3 = INTRO_BEATS[at('scene.intro.h3-contact')]!;
    expect(h3.cue).toBe('intro.launch');
    expect(h3.cueAt).toBe(LAUNCH_MS);
    expect(LAUNCH_MS).toBeGreaterThan(MORPH_MS);
    for (const b of INTRO_BEATS.slice(0, MONTAGE.length)) if (b.cue) expect(b.cueAt, b.id).toBeLessThan(beatMs(INTRO_BEATS.indexOf(b)));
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
    expect(s).toEqual({ ship: 'Kestrel', credits: '900 Cr', location: 'Dock Nine, Anchor', chapter: 1, mission: '1.1 Broken Contract', playTime: '<1 min', saved: 'Saved 2 min ago', pilot: { name: 'Kit Marrow', portrait: 'portrait.pilot.01', title: null } });
  });

  it('names the title the pilot wears (M8-ENDGAME, plan §4.4), and none for a title this build does not list', () => {
    const base = createNewGame(content);
    const worn = { ...base, pilot: { ...base.pilot, title: 'title.founder' } };
    expect(selectSaveSummary(content, worn, null, 0).pilot).toEqual({ name: 'Kit Marrow', portrait: 'portrait.pilot.01', title: 'Founder' });
    expect(selectSaveSummary(content, { ...base, pilot: { ...base.pilot, title: 'title.unknown' } }, null, 0).pilot.title).toBeNull();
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
