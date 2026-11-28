import type { ThemeDef } from './manifest.ts';

/**
 * A tracker-like sequencer for prototype themes (masterplan §11: "tracker-like
 * musical phrasing"). Each theme is one bar of sixteen steps repeated over a
 * chord progression; three layers stack on it: base (pad, bass and, for the
 * Klykk, counting clicks), tension (arpeggio) and combat (drums and a doubled
 * bass). Everything is derived from the theme data, so a bar always sounds
 * the same and the loop is seamless by construction.
 */

export type Layer = 'base' | 'tension' | 'combat';
export type Voice = 'pad' | 'bass' | 'arp' | 'kick' | 'snare' | 'hat' | 'click';

export interface NoteEvent {
  readonly layer: Layer;
  readonly voice: Voice;
  /** Start and length in sixteenth-note steps within the bar. */
  readonly step: number;
  readonly steps: number;
  /** Frequency in Hz (drums use a nominal pitch). */
  readonly freq: number;
  readonly velocity: number;
}

export const STEPS_PER_BAR = 16;

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** MIDI note of a scale degree counted from the bar's chord root (degrees may run into the next octave). */
function degree(theme: ThemeDef, chordRoot: number, d: number): number {
  const n = chordRoot + d;
  const len = theme.scale.length;
  const octave = Math.floor(n / len);
  return theme.root + 12 * octave + theme.scale[((n % len) + len) % len]!;
}

export function stepSeconds(theme: ThemeDef): number {
  return 60 / theme.tempo / 4;
}

export function barSeconds(theme: ThemeDef): number {
  return stepSeconds(theme) * STEPS_PER_BAR;
}

/** All notes of one bar, every layer; the engine mutes layers by gain, never by skipping notes. */
export function barEvents(theme: ThemeDef, bar: number): NoteEvent[] {
  const chord = theme.progression[((bar % theme.progression.length) + theme.progression.length) % theme.progression.length]!;
  const out: NoteEvent[] = [];
  // Base: a sustained three-note chord an octave up, and the bass line.
  for (const d of [0, 2, 4]) out.push({ layer: 'base', voice: 'pad', step: 0, steps: STEPS_PER_BAR, freq: midiToHz(degree(theme, chord, d) + 12), velocity: 0.3 });
  theme.bass.forEach((d, step) => {
    if (d >= 0) out.push({ layer: 'base', voice: 'bass', step, steps: 2, freq: midiToHz(degree(theme, chord, d) - 12), velocity: 0.7 });
  });
  if (theme.clicks) [...theme.clicks].forEach((c, step) => c === 'x' && out.push({ layer: 'base', voice: 'click', step, steps: 1, freq: step % 3 === 0 ? 3200 : 2500, velocity: 0.5 }));
  // Tension: the arpeggio over the chord, two octaves up.
  theme.arp.forEach((d, step) => {
    if (d >= 0) out.push({ layer: 'tension', voice: 'arp', step, steps: 1, freq: midiToHz(degree(theme, chord, d) + 24), velocity: step % 4 === 0 ? 0.6 : 0.42 });
  });
  // Combat: drums and the bass doubled an octave up on the beat.
  for (const [voice, pattern] of [['kick', theme.drums.kick], ['snare', theme.drums.snare], ['hat', theme.drums.hat]] as const) {
    [...pattern].forEach((c, step) => c === 'x' && out.push({ layer: 'combat', voice, step, steps: 1, freq: voice === 'kick' ? 55 : voice === 'snare' ? 180 : 8000, velocity: voice === 'hat' ? 0.35 : 0.8 }));
  }
  theme.bass.forEach((d, step) => {
    if (d >= 0 && step % 4 === 0) out.push({ layer: 'combat', voice: 'bass', step, steps: 1, freq: midiToHz(degree(theme, chord, d)), velocity: 0.55 });
  });
  return out;
}

/** The scale's pitch classes, for checks that every melodic note stays in key. */
export function pitchClasses(theme: ThemeDef): Set<number> {
  return new Set(theme.scale.map((s) => (theme.root + s) % 12));
}
