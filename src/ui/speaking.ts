/**
 * Speaking portraits, the pure half (M7-WORLD-SPEAK-01; owner's spec: docs/design/living-world/package-2026-12/
 * BELTBORN_Narrative_Revision.md §12). No DOM, no clock: the dialogue panel feeds in what the conversation is doing and
 * when, and this decides whether the face on screen is talking and which frame of its cycle shows.
 *
 * The dialogue controller stays the authority: a portrait talks only while the conversation is open, the line on
 * screen is that portrait's speaker's, and the line is being delivered. Delivered means its page's voice clip is
 * playing; with voices off, a missing clip or audio not started yet, a short window measured from the page's text
 * (capped) stands in. Once the clip has ended, the window has passed or the player is choosing a reply, the face goes
 * still, so it never flaps while the player only reads.
 */

/** What the voice channel is doing with this page's clip, as the audio engine reports it. */
export type VoiceState = 'none' | 'loading' | 'playing';

/** The silent delivery window: this long per character of the page's text, clamped (ms). */
export const TALK_WINDOW = Object.freeze({ perCharMs: 28, minMs: 400, maxMs: 1600 });

/** How long a page "speaks" without a voice clip: proportional to its text, at least a beat, at most `maxMs`. */
export function deliveryWindowMs(textLength: number): number {
  if (!Number.isFinite(textLength) || textLength <= 0) return 0;
  return Math.min(TALK_WINDOW.maxMs, Math.max(TALK_WINDOW.minMs, Math.round(textLength * TALK_WINDOW.perCharMs)));
}

export interface SpeakingInput {
  /** The conversation panel is open and showing. */
  open: boolean;
  /** The app is in the foreground (not hidden or backgrounded). */
  visible: boolean;
  /** Whose face this is (the speaker the portrait was drawn for). */
  portraitSpeaker: string;
  /** Who says the line being delivered; null when no line is being delivered. */
  lineSpeaker: string | null;
  /** The player has started on the replies (pressed or keyed a choice): the line is over for them. */
  choosing: boolean;
  /** This page's clip: none (no clip, voices off, ended or dropped), loading, or playing. */
  voice: VoiceState;
  /** This page's clip has been heard playing during this delivery (once it stops, the line is said). */
  voiceHeard: boolean;
  /** Time since this page's delivery began (ms). */
  elapsedMs: number;
  /** The silent delivery window for this page (`deliveryWindowMs`). */
  windowMs: number;
}

/** Whether the face is talking now. */
export function isSpeaking(i: SpeakingInput): boolean {
  if (!i.open || !i.visible || i.choosing) return false;
  if (i.lineSpeaker === null || i.lineSpeaker !== i.portraitSpeaker) return false;
  if (i.voice === 'playing') return true;
  // The clip played and has stopped: the line has been said.
  if (i.voiceHeard) return false;
  return i.elapsedMs < i.windowMs;
}

/**
 * Whether this delivery can no longer start talking again, so the shared timer may stop: the panel closed or the
 * player is choosing, the clip was heard and ended, or there is no clip and the window has passed. A clip still
 * decoding after the window keeps it alive (a late start still moves the face).
 */
export function deliveryOver(i: SpeakingInput): boolean {
  if (!i.open || i.choosing || i.lineSpeaker === null) return true;
  if (i.voice === 'playing' || i.voice === 'loading') return false;
  return i.voiceHeard || i.elapsedMs >= i.windowMs;
}

/** What the portrait shows: the still face, its talk cycle, or (Reduce motion) the still face with a speaking marker. */
export type PortraitPose = 'still' | 'talking' | 'marked';

export function portraitPose(speaking: boolean, talkFrames: number, reducedMotion: boolean): PortraitPose {
  if (!speaking) return 'still';
  if (reducedMotion) return 'marked';
  return talkFrames > 0 ? 'talking' : 'still';
}

/**
 * The talk cycle: how open each step is (0 still, 1 half, 2 open) and how long it holds (120-180 ms, varied so it does
 * not tick like a metronome). Eight steps, then it repeats.
 */
export const TALK_CYCLE: readonly { readonly open: 0 | 1 | 2; readonly ms: number }[] = Object.freeze([
  { open: 2, ms: 150 },
  { open: 1, ms: 130 },
  { open: 2, ms: 170 },
  { open: 0, ms: 140 },
  { open: 1, ms: 160 },
  { open: 2, ms: 125 },
  { open: 1, ms: 175 },
  { open: 0, ms: 145 },
]);

/**
 * Which frame shows at a step of the cycle: 0 is the still face, 1..n the talk frames in order (talk1 half open, the
 * last fully open). With one talk frame, half and open both use it.
 */
export function talkFrameAt(step: number, talkFrames: number): number {
  if (talkFrames <= 0) return 0;
  const open = TALK_CYCLE[((step % TALK_CYCLE.length) + TALK_CYCLE.length) % TALK_CYCLE.length]!.open;
  if (open === 0) return 0;
  return open === 2 ? talkFrames : 1;
}

/** How long a step of the cycle holds (ms). */
export function talkStepMs(step: number): number {
  return TALK_CYCLE[((step % TALK_CYCLE.length) + TALK_CYCLE.length) % TALK_CYCLE.length]!.ms;
}
