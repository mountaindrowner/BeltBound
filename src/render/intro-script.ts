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

/**
 * Moments the scenes and their cues share (ms from the beat's start). The gate fails about a second after slide 02 has
 * typed "Then the gates failed" (M7-WORDS-02: the new slide moved it from 3.2 s to 3.8 s).
 */
export const GATE_FAILS_MS = 3800;
export const STAMP_MS = 1900;
/** The transit beat's three call-outs: the ship, the transponder, PIP. */
export const CALLOUT_MS: readonly number[] = [1200, 2600, 4000];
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
  /** A shorter cap on the reading hold than `readMs`'s 5.5 s, for the montage (its pictures carry part of the line). */
  readonly readMaxMs?: number;
}

/** How long a morph beat takes to dissolve in over the one before it (Bayer dither steps, as the fades). */
export const MORPH_MS = 1100;
/** The montage's reading hold cap: a long line still holds at least `readMs`'s 3 s floor. */
export const MONTAGE_READ_MAX_MS = 4000;

export const INTRO_BEATS: readonly IntroBeat[] = [
  { id: 'scene.intro.h1-homeworld', kicker: 'The homeworld', text: 'A green world, a long time ago.\nKingdoms. Wizards in towers. Things in the forests with opinions.\nMagic was everywhere, and nobody agreed on what it was.', speaker: null, mood: 'calm', cue: 'intro.chime', cueAt: 900, readMaxMs: MONTAGE_READ_MAX_MS },
  { id: 'scene.intro.h2-workshops', kicker: 'The workshops', text: 'Then people started writing it down.\nWizards took apprentices, apprentices took patents, and the towers grew chimneys.\nThe stones that hummed went into engines.', speaker: null, mood: 'explore', cue: 'intro.clank', cueAt: 1300, morph: true, readMaxMs: MONTAGE_READ_MAX_MS },
  { id: 'scene.intro.h3-contact', kicker: 'First contact', text: 'The first ship made it to the next star and found the neighbours already there.\nOlder peoples in older ships, running on gates and stones somebody else had left behind.\nThey were very polite about it.', speaker: null, mood: 'explore', cue: 'intro.launch', cueAt: LAUNCH_MS, morph: true, readMaxMs: MONTAGE_READ_MAX_MS },
  { id: 'scene.intro.h4-neighbours', kicker: 'The neighbours', text: "The neighbours had instruments for magic. Humans had a habit of talking to it, and sometimes it answered.\nEach side thought the other's method was faintly embarrassing.\nThey argued about it for ten thousand years, and built everything together anyway.", speaker: null, mood: 'calm', cue: null, cueAt: 0, readMaxMs: MONTAGE_READ_MAX_MS },
  { id: 'scene.intro.01-reach', kicker: 'The Vesper Reach', text: 'The manuscripts say the Weave of all magic is older than the stars, wiser than kings, and… it goes on like that. Nine hundred pages.\nThen someone really smart measured it, gauged it, attached screens.\nMagic is engineering now.', speaker: null, mood: 'calm', cue: 'intro.whoosh', cueAt: 0 },
  { id: 'scene.intro.02-meridian', kicker: 'The Meridian Combine', text: "The Meridian Combine ran eight systems' gates on humstone, tuned to the percent.\nThen the gates failed, and the Combine with them.\nNobody has a table for that.", speaker: null, mood: 'calm', cue: 'intro.fail', cueAt: GATE_FAILS_MS },
  { id: 'scene.intro.03-rim', kicker: 'The rim', text: 'Now the rim is open again: claims for the taking, salvage crews, factions with plans, and things that drift in from deep space.', speaker: null, mood: 'tension', cue: 'intro.whoosh', cueAt: 0 },
  { id: 'scene.intro.04-transit', kicker: 'Calloway Survey & Freight', text: 'You signed with Calloway Survey & Freight. They gave you a worn Kestrel survey-miner, a dormant claim transponder and a navigation assistant called PIP.', speaker: null, mood: 'explore', cue: 'intro.signal', cueAt: 2600 },
  { id: 'scene.intro.05-void', kicker: 'In transit', text: 'Calloway folded while you were in transit. The contract is void. The ship is yours.', speaker: null, mood: 'calm', cue: 'intro.stamp', cueAt: STAMP_MS },
  { id: 'scene.intro.06-pip', kicker: 'Dock Nine · exterior', text: 'Emergency power. Hello. I am PIP.', speaker: 'PIP', mood: 'calm', cue: 'intro.power', cueAt: 500 },
];

/** Characters typed per second. */
export const TYPE_CPS = 42;
/** Dither in from black, and out to black, in milliseconds. */
export const FADE_IN_MS = 700;
export const FADE_OUT_MS = 450;
/** The hand-off beat boots PIP's terminal before the line starts typing. */
export const BOOT_MS = 1600;

export function typeMs(beat: IntroBeat): number {
  return Math.round((beat.text.length / TYPE_CPS) * 1000);
}

/** Time to hold a finished line (reading starts while it types): never rushed, never dragging. */
export function readMs(beat: IntroBeat): number {
  const words = beat.text.split(/\s+/).filter(Boolean).length;
  return Math.max(3000, Math.min(beat.readMaxMs ?? 5500, 1200 + words * 220));
}

/** When the line starts typing, from the beat's start. */
export function textStartMs(index: number): number {
  return index === INTRO_BEATS.length - 1 ? FADE_IN_MS + BOOT_MS : FADE_IN_MS * 0.6;
}

/** How long a beat runs untouched before it moves on by itself. */
export function beatMs(index: number): number {
  const beat = INTRO_BEATS[index]!;
  return textStartMs(index) + typeMs(beat) + readMs(beat);
}

export function totalMs(): number {
  return INTRO_BEATS.reduce((sum, _, i) => sum + beatMs(i) + FADE_OUT_MS, 0);
}

export interface IntroState {
  readonly beat: number;
  readonly startedAt: number;
  /** Set when a tap finished the typing early. */
  readonly typedAt: number | null;
  /** Set when the beat started fading out. */
  readonly leavingAt: number | null;
  readonly done: boolean;
  readonly skipped: boolean;
}

export function startIntro(now: number): IntroState {
  return { beat: 0, startedAt: now, typedAt: null, leavingAt: null, done: false, skipped: false };
}

function fullyTyped(s: IntroState, now: number): boolean {
  return s.typedAt !== null || now - s.startedAt >= textStartMs(s.beat) + typeMs(INTRO_BEATS[s.beat]!);
}

/** A tap: finish the line if it is still typing, otherwise move on. Taps while a beat fades out do nothing. */
export function introTap(s: IntroState, now: number): IntroState {
  if (s.done || s.leavingAt !== null) return s;
  if (!fullyTyped(s, now)) return { ...s, typedAt: now };
  return { ...s, leavingAt: now };
}

/** Skip the rest at once. */
export function introSkip(s: IntroState): IntroState {
  return s.done ? s : { ...s, done: true, skipped: true };
}

/** Advance time: a beat that has been read moves on; a finished fade starts the next beat (or ends). */
export function introTick(s: IntroState, now: number): IntroState {
  if (s.done) return s;
  if (s.leavingAt === null) {
    const typedEnd = s.typedAt !== null ? s.typedAt - s.startedAt : textStartMs(s.beat) + typeMs(INTRO_BEATS[s.beat]!);
    if (now - s.startedAt >= typedEnd + readMs(INTRO_BEATS[s.beat]!)) return { ...s, leavingAt: now };
    return s;
  }
  if (now - s.leavingAt < FADE_OUT_MS) return s;
  // The hand-off beat does not fade out to black: the game is revealed under it.
  if (s.beat >= INTRO_BEATS.length - 1) return { ...s, done: true };
  return { beat: s.beat + 1, startedAt: s.leavingAt + FADE_OUT_MS, typedAt: null, leavingAt: null, done: false, skipped: false };
}

export interface IntroView {
  readonly beat: number;
  /** Milliseconds since the beat started. */
  readonly elapsed: number;
  /** Characters of the line visible now. */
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
  const typing = s.typedAt !== null ? beat.text.length : Math.floor(((elapsed - textStartMs(s.beat)) * TYPE_CPS) / 1000);
  const chars = Math.max(0, Math.min(beat.text.length, typing));
  // The camera keeps drifting a little past the expected length rather than stopping dead.
  const progress = reducedMotion ? 0.5 : easeInOut(Math.min(1, elapsed / (beatMs(s.beat) + FADE_OUT_MS * 2)));
  // A morph beat comes in over the last one, so neither the leaving beat nor this one fades through black.
  const fadeIn = beat.morph ? 0 : Math.max(0, 1 - elapsed / FADE_IN_MS);
  const fadeOut = s.leavingAt === null || morphsOut(s.beat) ? 0 : Math.min(1, (now - s.leavingAt) / FADE_OUT_MS);
  const dissolving = beat.morph === true && !reducedMotion && s.beat > 0 && elapsed < MORPH_MS;
  // The beat before ran its full camera move: it is drawn where it ended (its own clock kept running under the dissolve).
  const morph = dissolving ? { from: s.beat - 1, fromElapsed: beatMs(s.beat - 1) + FADE_OUT_MS + elapsed, amount: elapsed / MORPH_MS } : null;
  return { beat: s.beat, elapsed, chars, progress, cover: Math.max(fadeIn, fadeOut), morph };
}
