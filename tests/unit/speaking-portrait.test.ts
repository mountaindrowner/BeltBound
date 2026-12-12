import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PortraitArt } from '../../src/ui/portraits.ts';
import { deliveryOver, deliveryWindowMs, isSpeaking, portraitPose, TALK_CYCLE, TALK_WINDOW, talkFrameAt, talkStepMs, type SpeakingInput, type VoiceState } from '../../src/ui/speaking.ts';
import { SpeakingPortrait } from '../../src/ui/speaking-portrait.ts';

/** M7-WORLD-SPEAK-01: a face talks only while its speaker's line is being delivered. */

const base = (over: Partial<SpeakingInput> = {}): SpeakingInput => ({ open: true, visible: true, portraitSpeaker: 'Mara Venn', lineSpeaker: 'Mara Venn', choosing: false, voice: 'none', voiceHeard: false, elapsedMs: 0, windowMs: 1000, ...over });

describe('the silent delivery window', () => {
  it('grows with the page text, at least a beat and at most 1.6 s', () => {
    expect(deliveryWindowMs(0)).toBe(0);
    expect(deliveryWindowMs(Number.NaN)).toBe(0);
    expect(deliveryWindowMs(-4)).toBe(0);
    expect(deliveryWindowMs(3)).toBe(TALK_WINDOW.minMs);
    expect(deliveryWindowMs(30)).toBe(30 * TALK_WINDOW.perCharMs);
    expect(deliveryWindowMs(300)).toBe(1600);
    expect(TALK_WINDOW.maxMs).toBeLessThanOrEqual(1600);
  });
});

describe('isSpeaking', () => {
  it('talks while the voice clip plays, however long it is', () => {
    expect(isSpeaking(base({ voice: 'playing', voiceHeard: true, elapsedMs: 9000 }))).toBe(true);
  });

  it('stops when the clip ends, even inside the silent window', () => {
    expect(isSpeaking(base({ voice: 'none', voiceHeard: true, elapsedMs: 10 }))).toBe(false);
  });

  it('without a voice (voices off, no clip, audio not started), talks only for the window', () => {
    expect(isSpeaking(base({ elapsedMs: 0 }))).toBe(true);
    expect(isSpeaking(base({ elapsedMs: 999 }))).toBe(true);
    expect(isSpeaking(base({ elapsedMs: 1000 }))).toBe(false);
    expect(isSpeaking(base({ elapsedMs: 5000 }))).toBe(false);
    // A page with no text never talks silently.
    expect(isSpeaking(base({ windowMs: 0 }))).toBe(false);
  });

  it('a clip still decoding counts as the window (no flapping before a late clip, none after the window)', () => {
    expect(isSpeaking(base({ voice: 'loading', elapsedMs: 200 }))).toBe(true);
    expect(isSpeaking(base({ voice: 'loading', elapsedMs: 1200 }))).toBe(false);
  });

  it('is still for another speaker\'s line, no line, a closed or hidden panel, and once the player is choosing', () => {
    expect(isSpeaking(base({ lineSpeaker: 'PIP', voice: 'playing' }))).toBe(false);
    expect(isSpeaking(base({ lineSpeaker: null }))).toBe(false);
    expect(isSpeaking(base({ open: false, voice: 'playing' }))).toBe(false);
    expect(isSpeaking(base({ visible: false, voice: 'playing' }))).toBe(false);
    expect(isSpeaking(base({ choosing: true, voice: 'playing' }))).toBe(false);
  });
});

describe('deliveryOver', () => {
  it('ends with the clip, the window, a choice or the panel, and waits for a clip still decoding', () => {
    expect(deliveryOver(base({ voice: 'playing' }))).toBe(false);
    expect(deliveryOver(base({ voice: 'none', voiceHeard: true }))).toBe(true);
    expect(deliveryOver(base({ elapsedMs: 500 }))).toBe(false);
    expect(deliveryOver(base({ elapsedMs: 1000 }))).toBe(true);
    expect(deliveryOver(base({ voice: 'loading', elapsedMs: 3000 }))).toBe(false);
    expect(deliveryOver(base({ choosing: true, voice: 'playing' }))).toBe(true);
    expect(deliveryOver(base({ open: false }))).toBe(true);
    expect(deliveryOver(base({ lineSpeaker: null }))).toBe(true);
    // Hidden is not over: back in front, a clip still playing moves the face again.
    expect(deliveryOver(base({ visible: false, voice: 'playing' }))).toBe(false);
  });
});

describe('portraitPose and the talk cycle', () => {
  it('Reduce motion marks the speaker instead of moving; a face without frames stays still', () => {
    expect(portraitPose(true, 2, false)).toBe('talking');
    expect(portraitPose(true, 2, true)).toBe('marked');
    expect(portraitPose(true, 0, true)).toBe('marked');
    expect(portraitPose(true, 0, false)).toBe('still');
    expect(portraitPose(false, 2, false)).toBe('still');
    expect(portraitPose(false, 2, true)).toBe('still');
  });

  it('steps 120-180 ms, varied, through still, half and open frames', () => {
    const ms = TALK_CYCLE.map((s) => s.ms);
    expect(Math.min(...ms)).toBeGreaterThanOrEqual(120);
    expect(Math.max(...ms)).toBeLessThanOrEqual(180);
    expect(new Set(ms).size).toBeGreaterThan(4);
    expect(talkStepMs(TALK_CYCLE.length)).toBe(talkStepMs(0));
    const frames = TALK_CYCLE.map((_, i) => talkFrameAt(i, 2));
    expect(new Set(frames)).toEqual(new Set([0, 1, 2]));
    expect(TALK_CYCLE.map((_, i) => talkFrameAt(i, 1)).every((f) => f === 0 || f === 1)).toBe(true);
    expect(talkFrameAt(3, 0)).toBe(0);
    expect(talkFrameAt(-1, 2)).toBe(talkFrameAt(TALK_CYCLE.length - 1, 2));
  });
});

/** Minimal stand-ins for the dialogue panel's portrait elements (the unit tests run without a DOM). */
function fakePortrait(): { frame: HTMLElement; img: { src: string }; marker: { hidden: boolean }; classes: Set<string> } {
  const img = { src: 'assets/still.png', getAttribute: () => img.src, setAttribute: (_: string, v: string) => (img.src = v) };
  const classes = new Set<string>();
  const frame = { dataset: {} as Record<string, string>, classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) }, querySelector: () => img };
  return { frame: frame as unknown as HTMLElement, img, marker: { hidden: true }, classes };
}

const art: PortraitArt = {
  id: 'portrait.human.mara.neutral',
  src: 'assets/still.png',
  width: 96,
  height: 112,
  face: [48, 44],
  expression: 'neutral',
  talk: [
    { id: 'portrait.human.mara.neutral.talk1', src: 'assets/talk1.png' },
    { id: 'portrait.human.mara.neutral.talk2', src: 'assets/talk2.png' },
  ],
};

describe('SpeakingPortrait (one shared timer per panel)', () => {
  let now = 0;
  let voice: VoiceState = 'none';
  let reduced = false;
  let open = true;
  let visible = true;
  const make = (): SpeakingPortrait => new SpeakingPortrait({ now: () => now, voiceState: () => voice, reducedMotion: () => reduced, open: () => open, visible: () => visible });
  const advance = (ms: number): void => {
    now += ms;
    vi.advanceTimersByTime(ms);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    now = 0;
    voice = 'none';
    reduced = false;
    open = true;
    visible = true;
    vi.stubGlobal('window', globalThis);
    // Talk frames "load" at once.
    vi.stubGlobal(
      'Image',
      class {
        complete = true;
        naturalWidth = 96;
        decoding = '';
        src = '';
        addEventListener(_: string, fn: () => void): void {
          fn();
        }
      },
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('cycles talk frames while the clip plays and returns to the still face when it ends', () => {
    const p = fakePortrait();
    const s = make();
    s.begin({ key: 'd/n#0', speaker: 'Mara Venn', clip: 'd.n', windowMs: 400 });
    s.attach(p.frame, art, 'Mara Venn', p.marker as HTMLElement);
    voice = 'playing';
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
      advance(90);
      seen.add(p.frame.dataset['talk']!);
    }
    expect(seen).toEqual(new Set(['still', 'talk1', 'talk2']));
    voice = 'none';
    advance(200);
    expect(p.frame.dataset['talk']).toBe('still');
    expect(p.img.src).toBe('assets/still.png');
    // The timer has stopped: nothing is pending.
    expect(vi.getTimerCount()).toBe(0);
  });

  it('without a voice, talks for the window only, then holds still while the player reads', () => {
    const p = fakePortrait();
    const s = make();
    s.begin({ key: 'd/n#0', speaker: 'Mara Venn', clip: null, windowMs: 600 });
    s.attach(p.frame, art, 'Mara Venn', p.marker as HTMLElement);
    advance(20);
    expect(p.frame.dataset['talk']).not.toBe('still');
    advance(800);
    expect(p.frame.dataset['talk']).toBe('still');
    expect(vi.getTimerCount()).toBe(0);
    advance(5000);
    expect(p.frame.dataset['talk']).toBe('still');
  });

  it('a new page restarts the cycle; a reply pressed, the panel closing or the app hidden stops it', () => {
    const p = fakePortrait();
    const s = make();
    voice = 'playing';
    s.begin({ key: 'd/n#0', speaker: 'Mara Venn', clip: 'd.n', windowMs: 400 });
    s.attach(p.frame, art, 'Mara Venn', p.marker as HTMLElement);
    advance(20);
    expect(p.frame.dataset['talk']).toBe('talk2');
    s.choose();
    expect(p.frame.dataset['talk']).toBe('still');
    s.begin({ key: 'd/n#1', speaker: 'Mara Venn', clip: 'd.n.p2', windowMs: 400 });
    advance(20);
    expect(p.frame.dataset['talk']).toBe('talk2');
    visible = false;
    s.refresh();
    expect(p.frame.dataset['talk']).toBe('still');
    visible = true;
    s.refresh();
    advance(20);
    expect(p.frame.dataset['talk']).not.toBeUndefined();
    s.end();
    expect(p.frame.dataset['talk']).toBe('still');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('another speaker\'s line leaves this face still', () => {
    const p = fakePortrait();
    const s = make();
    voice = 'playing';
    s.begin({ key: 'd/n#0', speaker: 'PIP', clip: 'd.n', windowMs: 400 });
    s.attach(p.frame, art, 'Mara Venn', p.marker as HTMLElement);
    for (let i = 0; i < 10; i++) {
      advance(100);
      expect(p.frame.dataset['talk']).toBe('still');
    }
  });

  it('Reduce motion: never swaps frames, shows the static marker while the line is said, hides it after', () => {
    reduced = true;
    const p = fakePortrait();
    const s = make();
    voice = 'playing';
    s.begin({ key: 'd/n#0', speaker: 'Mara Venn', clip: 'd.n', windowMs: 400 });
    s.attach(p.frame, art, 'Mara Venn', p.marker as HTMLElement);
    for (let i = 0; i < 10; i++) {
      advance(100);
      expect(p.frame.dataset['talk']).toBe('still');
      expect(p.marker.hidden).toBe(false);
    }
    expect(p.classes.has('speaking')).toBe(true);
    voice = 'none';
    advance(150);
    expect(p.marker.hidden).toBe(true);
    expect(p.classes.has('speaking')).toBe(false);
  });

  it('a face without talk frames stays on its still image (static fallback)', () => {
    const p = fakePortrait();
    const s = make();
    voice = 'playing';
    s.begin({ key: 'd/n#0', speaker: 'Mara Venn', clip: 'd.n', windowMs: 400 });
    s.attach(p.frame, { ...art, talk: [] }, 'Mara Venn', p.marker as HTMLElement);
    for (let i = 0; i < 10; i++) {
      advance(100);
      expect(p.img.src).toBe('assets/still.png');
    }
  });
});
