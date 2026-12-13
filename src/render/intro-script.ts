/**
 * The story intro (ticket M5-INTRO-01): six short beats from the Vesper Reach
 * to PIP waking up at Dock Nine, opened since M7-INTRO-MONTAGE by four beats of
 * public history (Creative Directions 0.3 §6; canon ledger C4): the homeworld,
 * its workshops, first contact and the neighbours. The montage is true about the
 * world it shows and never names it (the fair-play twist). Pure data and a pure timeline: no DOM, no
 * clock of its own (callers pass `now` in milliseconds), so the timing rules
 * are unit-tested. Presentation only; nothing here touches game state.
 */

export type IntroMood = 'calm' | 'explore' | 'tension';

/** Characters typed per second. */
export const TYPE_CPS = 42;
/** Dither in from black, and out to black, in milliseconds. */
export const FADE_IN_MS = 700;
export const FADE_OUT_MS = 450;
/** The hand-off beat boots PIP's terminal before the line starts typing. */
export const BOOT_MS = 1600;
/** Every beat but the hand-off starts typing this long after it starts (during its fade in). */
const TEXT_START_MS = FADE_IN_MS * 0.6;

/**
 * Captions (owner, 2026-12-13: "Maybe limited size text boxes with less text?"): the plate shows one caption at a
 * time, in a box sized for the longest caption, like subtitles. A caption is one line of the beat (its `\n`s); a
 * line longer than `CAPTION_SPLIT_WORDS` words is split at its sentence ends (and colons), pieces merged back while they fit.
 * The words are the beats' own, unchanged.
 */
export const CAPTION_SPLIT_WORDS = 16;
/** A caption stays up, from its first letter, for `CAPTION_BASE_MS` plus `CAPTION_WORD_MS` a word (about 230 words a minute)... */
export const CAPTION_BASE_MS = 700;
export const CAPTION_WORD_MS = 260;
/** ...and never less than `CAPTION_MIN_MS`, or less than its typing plus `CAPTION_HOLD_MIN_MS`. */
export const CAPTION_MIN_MS = 2400;
export const CAPTION_HOLD_MIN_MS = 900;

const wordCount = (s: string): number => s.split(/\s+/).filter(Boolean).length;

/** A beat's text as its captions, in order. */
export function captionsOf(text: string): readonly string[] {
  const out: string[] = [];
  for (const line of text.split('\n')) {
    if (wordCount(line) <= CAPTION_SPLIT_WORDS) {
      out.push(line);
      continue;
    }
    // A sentence ends at . ! ? before a space and a capital ("and… it" runs on); a colon may end a caption too.
    const sentences = line.split(/(?<=[.!?])\s+(?=[A-Z])|(?<=:)\s+/);
    let current = '';
    for (const sentence of sentences) {
      const joined = current ? `${current} ${sentence}` : sentence;
      if (current && wordCount(joined) > CAPTION_SPLIT_WORDS) {
        out.push(current);
        current = sentence;
      } else current = joined;
    }
    out.push(current);
  }
  return out;
}

export function captionTypeMs(caption: string): number {
  return Math.round((caption.length / TYPE_CPS) * 1000);
}

/** How long a caption stays up, from its first letter to the next caption (or the end of the beat). */
export function captionMs(caption: string): number {
  return Math.max(CAPTION_MIN_MS, CAPTION_BASE_MS + wordCount(caption) * CAPTION_WORD_MS, captionTypeMs(caption) + CAPTION_HOLD_MIN_MS);
}

export interface CaptionTime {
  readonly text: string;
  /** When it starts typing, has typed, and gives way, in ms from the moment the beat's text starts. */
  readonly start: number;
  readonly typed: number;
  readonly end: number;
}

export function captionSchedule(text: string): readonly CaptionTime[] {
  let at = 0;
  return captionsOf(text).map((caption) => {
    const start = at;
    at += captionMs(caption);
    return { text: caption, start, typed: start + captionTypeMs(caption), end: at };
  });
}

/** The caption showing `t` ms after the text started (the first before it starts, the last after it ends). */
export function captionAt(schedule: readonly CaptionTime[], t: number): number {
  let k = 0;
  while (k < schedule.length - 1 && t >= schedule[k + 1]!.start) k++;
  return k;
}

/** When `phrase` has typed, untouched, in ms from the start of a beat (not the hand-off) with this text. */
export function phraseTypedMs(text: string, phrase: string): number {
  for (const c of captionSchedule(text)) {
    const i = c.text.indexOf(phrase);
    if (i >= 0) return Math.round(TEXT_START_MS + c.start + ((i + phrase.length) / TYPE_CPS) * 1000);
  }
  throw new Error(`intro: "${phrase}" is not in "${text.slice(0, 30)}…"`);
}

const MERIDIAN_TEXT = "The Meridian Combine ran eight systems' gates on humstone, tuned to the percent.\nThen the gates failed, and the Combine with them.\nNobody has a table for that.";
const TRANSIT_TEXT = 'You signed with Calloway Survey & Freight. They gave you a worn Kestrel survey-miner, a dormant claim transponder and a navigation assistant called PIP.';
const VOID_TEXT = 'Calloway folded while you were in transit. The contract is void. The ship is yours.';

/**
 * Moments the scenes and their cues share (ms from the beat's start), timed to the words. The gate fails just under a
 * second after slide 02 has typed "Then the gates failed".
 */
export const GATE_FAILS_MS = phraseTypedMs(MERIDIAN_TEXT, 'Then the gates failed') + 900;
/** The stamp lands as "The contract is void." finishes typing. */
export const STAMP_MS = phraseTypedMs(VOID_TEXT, 'The contract is void.');
/** The transit beat's three call-outs, each as its words type: the ship, the transponder, PIP. */
export const CALLOUT_MS: readonly number[] = [phraseTypedMs(TRANSIT_TEXT, 'Kestrel survey-miner'), phraseTypedMs(TRANSIT_TEXT, 'claim transponder'), phraseTypedMs(TRANSIT_TEXT, 'called PIP')];
/** First contact: the ship on the hill lights its violet fire (after the gantry has dissolved in over the workshops). */
export const LAUNCH_MS = 1700;

export interface IntroBeat {
  /** Scene art id in the asset registry (`scenes`); the hand-off beat has none. */
  readonly id: string;
  /** Small location line above the text. */
  readonly kicker: string;
  readonly text: string;
  /** Set for a character's line (the plate shows the name instead of the kicker). */
  readonly speaker: string | null;
  /** Music layers under this beat. */
  readonly mood: IntroMood;
  /** One synth cue during the beat, if any, and when it plays (ms from the beat's start; scenes time their moments to it). */
  readonly cue: string | null;
  readonly cueAt: number;
  /**
   * "The changing of things" (M7-INTRO-MONTAGE): this beat dissolves in over the last one in place, with no fade to
   * black between them (the same hill seen in another era). See `introView`'s `morph`.
   */
  readonly morph?: boolean;
}

/** How long a morph beat takes to dissolve in over the one before it (Bayer dither steps, as the fades). */
export const MORPH_MS = 1100;

export const INTRO_BEATS: readonly IntroBeat[] = [
  { id: 'scene.intro.h1-homeworld', kicker: 'The homeworld', text: 'A green world, a long time ago.\nKingdoms. Wizards in towers. Things in the forests with opinions.\nMagic was everywhere, and nobody agreed on what it was.', speaker: null, mood: 'calm', cue: 'intro.chime', cueAt: 900 },
  { id: 'scene.intro.h2-workshops', kicker: 'The workshops', text: 'Then people started writing it down.\nWizards took apprentices, apprentices took patents, and the towers grew chimneys.\nThe stones that hummed went into engines.', speaker: null, mood: 'explore', cue: 'intro.clank', cueAt: 1300, morph: true },
  { id: 'scene.intro.h3-contact', kicker: 'First contact', text: 'The first ship made it to the next star and found the neighbours already there.\nOlder peoples in older ships, running on gates and stones somebody else had left behind.\nThey were very polite about it.', speaker: null, mood: 'explore', cue: 'intro.launch', cueAt: LAUNCH_MS, morph: true },
  { id: 'scene.intro.h4-neighbours', kicker: 'The neighbours', text: "The neighbours had instruments for magic. Humans had a habit of talking to it, and sometimes it answered.\nEach side thought the other's method was faintly embarrassing.\nThey argued about it for ten thousand years, and built everything together anyway.", speaker: null, mood: 'calm', cue: null, cueAt: 0 },
  { id: 'scene.intro.01-reach', kicker: 'The Vesper Reach', text: 'The manuscripts say the Weave of all magic is older than the stars, wiser than kings, and… it goes on like that. Nine hundred pages.\nThen someone really smart measured it, gauged it, attached screens.\nMagic is engineering now.', speaker: null, mood: 'calm', cue: 'intro.whoosh', cueAt: 0 },
  { id: 'scene.intro.02-meridian', kicker: 'The Meridian Combine', text: MERIDIAN_TEXT, speaker: null, mood: 'calm', cue: 'intro.fail', cueAt: GATE_FAILS_MS },
  { id: 'scene.intro.03-rim', kicker: 'The rim', text: 'Now the rim is open again: claims for the taking, salvage crews, factions with plans, and things that drift in from deep space.', speaker: null, mood: 'tension', cue: 'intro.whoosh', cueAt: 0 },
  { id: 'scene.intro.04-transit', kicker: 'Calloway Survey & Freight', text: TRANSIT_TEXT, speaker: null, mood: 'explore', cue: 'intro.signal', cueAt: CALLOUT_MS[1]! },
  { id: 'scene.intro.05-void', kicker: 'In transit', text: VOID_TEXT, speaker: null, mood: 'calm', cue: 'intro.stamp', cueAt: STAMP_MS },
  { id: 'scene.intro.06-pip', kicker: 'Dock Nine · exterior', text: 'Emergency power. Hello. I am PIP.', speaker: 'PIP', mood: 'calm', cue: 'intro.power', cueAt: 500 },
];

/** When the line starts typing, from the beat's start. */
export function textStartMs(index: number): number {
  return index === INTRO_BEATS.length - 1 ? FADE_IN_MS + BOOT_MS : TEXT_START_MS;
}

/** How long a beat runs untouched before it moves on by itself: its captions, one after another. */
export function beatMs(index: number): number {
  const schedule = captionSchedule(INTRO_BEATS[index]!.text);
  return textStartMs(index) + schedule[schedule.length - 1]!.end;
}

export function totalMs(): number {
  return INTRO_BEATS.reduce((sum, _, i) => sum + beatMs(i) + FADE_OUT_MS, 0);
}

export interface IntroState {
  readonly beat: number;
  readonly startedAt: number;
  /** Milliseconds the taps have moved the captions ahead of the picture (finishing a caption, skipping to the next). */
  readonly shift: number;
  /** Set when the beat started fading out. */
  readonly leavingAt: number | null;
  readonly done: boolean;
  readonly skipped: boolean;
}

export function startIntro(now: number): IntroState {
  return { beat: 0, startedAt: now, shift: 0, leavingAt: null, done: false, skipped: false };
}

/** The captions' clock: ms since the beat's text started, plus what the taps skipped. */
function textClock(s: IntroState, now: number): number {
  return now - s.startedAt - textStartMs(s.beat) + s.shift;
}

/** A tap: finish the caption if it is still typing, else show the next one, else move on. Taps while a beat fades out do nothing. */
export function introTap(s: IntroState, now: number): IntroState {
  if (s.done || s.leavingAt !== null) return s;
  const schedule = captionSchedule(INTRO_BEATS[s.beat]!.text);
  const t = textClock(s, now);
  const k = captionAt(schedule, t);
  if (t < schedule[k]!.typed) return { ...s, shift: s.shift + schedule[k]!.typed - t };
  if (k < schedule.length - 1) return { ...s, shift: s.shift + schedule[k + 1]!.start - t };
  return { ...s, leavingAt: now };
}

/** Skip the rest at once. */
export function introSkip(s: IntroState): IntroState {
  return s.done ? s : { ...s, done: true, skipped: true };
}

/** Advance time: a beat whose last caption has been read moves on; a finished fade starts the next beat (or ends). */
export function introTick(s: IntroState, now: number): IntroState {
  if (s.done) return s;
  if (s.leavingAt === null) {
    const schedule = captionSchedule(INTRO_BEATS[s.beat]!.text);
    if (textClock(s, now) >= schedule[schedule.length - 1]!.end) return { ...s, leavingAt: now };
    return s;
  }
  if (now - s.leavingAt < FADE_OUT_MS) return s;
  // The hand-off beat does not fade out to black: the game is revealed under it.
  if (s.beat >= INTRO_BEATS.length - 1) return { ...s, done: true };
  return { beat: s.beat + 1, startedAt: s.leavingAt + FADE_OUT_MS, shift: 0, leavingAt: null, done: false, skipped: false };
}

export interface IntroView {
  readonly beat: number;
  /** Milliseconds since the beat started. */
  readonly elapsed: number;
  /** The caption on the plate (an index into `captionsOf(text)`), and how many of its characters have typed. */
  readonly caption: number;
  readonly chars: number;
  /** 0..1 along the beat's camera move (fixed at the middle with Reduce motion: cuts, not pans). */
  readonly progress: number;
  /** 0 = clear, 1 = black (the dither transition). */
  readonly cover: number;
  /**
   * Set while a morph beat dissolves in over the beat before it (M7-INTRO-MONTAGE): draw beat `from` (at the end of its
   * camera move, `fromElapsed` ms into it), then this beat over it in `amount` (0..1) of dither. Null otherwise, and
   * always null with Reduce motion (a hard cut).
   */
  readonly morph: { readonly from: number; readonly fromElapsed: number; readonly amount: number } | null;
}

const easeInOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** True when the beat after `index` dissolves in over it (so `index` leaves without fading to black). */
export function morphsOut(index: number): boolean {
  return INTRO_BEATS[index + 1]?.morph === true;
}

export function introView(s: IntroState, now: number, reducedMotion: boolean): IntroView {
  const beat = INTRO_BEATS[s.beat]!;
  const elapsed = Math.max(0, now - s.startedAt);
  const schedule = captionSchedule(beat.text);
  const t = textClock(s, now);
  const caption = captionAt(schedule, t);
  const shown = schedule[caption]!;
  const chars = t >= shown.typed ? shown.text.length : Math.max(0, Math.min(shown.text.length, Math.floor(((t - shown.start) * TYPE_CPS) / 1000)));
  // The camera keeps drifting a little past the expected length rather than stopping dead.
  const progress = reducedMotion ? 0.5 : easeInOut(Math.min(1, elapsed / (beatMs(s.beat) + FADE_OUT_MS * 2)));
  // A morph beat comes in over the last one, so neither the leaving beat nor this one fades through black.
  const fadeIn = beat.morph ? 0 : Math.max(0, 1 - elapsed / FADE_IN_MS);
  const fadeOut = s.leavingAt === null || morphsOut(s.beat) ? 0 : Math.min(1, (now - s.leavingAt) / FADE_OUT_MS);
  const dissolving = beat.morph === true && !reducedMotion && s.beat > 0 && elapsed < MORPH_MS;
  // The beat before ran its full camera move: it is drawn where it ended (its own clock kept running under the dissolve).
  const morph = dissolving ? { from: s.beat - 1, fromElapsed: beatMs(s.beat - 1) + FADE_OUT_MS + elapsed, amount: elapsed / MORPH_MS } : null;
  return { beat: s.beat, elapsed, caption, chars, progress, cover: Math.max(fadeIn, fadeOut), morph };
}
