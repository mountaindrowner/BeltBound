import type { AudioManifest, LoopSampleDef, ThemeDef } from './manifest.ts';
import type { Mood } from './routing.ts';

/**
 * Decisions about recorded samples (M5-AUDIO-01), kept pure so they are testable without an audio
 * context: which take of a theme a mood plays, how loud, where a crossfade picks the new take up, and
 * which files a theme or the effects need. The engine (platform) only applies these.
 */

export type Take = 'calm' | 'tension' | 'combat';

/** The take a mood wants: calm and explore share the calm take; tension and combat have their own. */
export function wantedTake(mood: Mood): Take {
  return mood === 'combat' ? 'combat' : mood === 'tension' ? 'tension' : 'calm';
}

/**
 * The take to play for a mood given what is available (made and loaded): the wanted one, else the
 * nearest calmer one, else null (the caller keeps what it has, or falls back to the sequencer).
 */
export function takeFor(mood: Mood, available: (take: Take) => boolean): Take | null {
  const order: readonly Take[] = wantedTake(mood) === 'combat' ? ['combat', 'tension', 'calm'] : wantedTake(mood) === 'tension' ? ['tension', 'calm'] : ['calm'];
  return order.find(available) ?? null;
}

/** Level of the playing take by mood; docked (calm) sits under the explore level, as the synth layers do. */
export function takeLevel(mood: Mood): number {
  return mood === 'calm' ? 0.55 : 1;
}

/** Position (seconds in the file) of a take that started at `offset` and has played `elapsed` seconds, looping its body. */
export function loopPosition(s: Pick<LoopSampleDef, 'loopStart' | 'loopEnd'>, offset: number, elapsed: number): number {
  const at = offset + elapsed;
  if (at < s.loopEnd) return at;
  const body = s.loopEnd - s.loopStart;
  return s.loopStart + ((at - s.loopStart) % body);
}

/**
 * Where the new take starts when a mood changes: the same fraction of the way through its loop body as
 * the take it replaces, so the restyled melody picks up about where the old one was instead of restarting.
 */
export function mapPosition(from: Pick<LoopSampleDef, 'loopStart' | 'loopEnd'>, position: number, to: Pick<LoopSampleDef, 'loopStart' | 'loopEnd'>): number {
  const fromBody = from.loopEnd - from.loopStart;
  const fraction = position <= from.loopStart ? 0 : ((position - from.loopStart) % fromBody) / fromBody;
  return to.loopStart + fraction * (to.loopEnd - to.loopStart);
}

/** The recorded takes of a theme, calmest first. */
export function themeTakes(theme: ThemeDef): readonly (readonly [Take, LoopSampleDef])[] {
  const s = theme.samples;
  if (!s) return [];
  return (['calm', 'tension', 'combat'] as const).flatMap((t) => (s[t] ? [[t, s[t]] as const] : []));
}

/** Every effect and loop sample: small, loaded once after the first touch and kept. */
export function effectFiles(manifest: AudioManifest): readonly string[] {
  return [...new Set([...manifest.cues.flatMap((c) => (c.sample ? [c.sample.file] : [])), ...manifest.loops.flatMap((l) => (l.sample ? [l.sample.file] : []))])];
}

/** Every file the manifest names, for build and test checks. */
export function allSampleFiles(manifest: AudioManifest): readonly string[] {
  return [...new Set([...effectFiles(manifest), ...manifest.music.flatMap((t) => themeTakes(t).map(([, s]) => s.file))])];
}
