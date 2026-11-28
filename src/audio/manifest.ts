import { z } from 'zod';
import raw from '../../content/audio.json' with { type: 'json' };

/**
 * The audio manifest (masterplan §11): every cue with its id, volume group,
 * licence and, for prototype synthesis, its recipe. Validated once; the
 * engine and the routing only ever see these typed records.
 */

export type VolumeGroup = 'music' | 'effects' | 'ambience' | 'dialogue';

const filter = z.strictObject({ type: z.enum(['lowpass', 'highpass', 'bandpass']), from: z.number().positive(), to: z.number().positive(), q: z.number().positive() });
const envelope = { start: z.number().min(0).max(4).default(0), attack: z.number().min(0.0005).max(2), hold: z.number().min(0).max(4), release: z.number().min(0.005).max(4), gain: z.number().min(0).max(1) };
const layer = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('tone'), wave: z.enum(['sine', 'square', 'sawtooth', 'triangle']), from: z.number().min(20).max(12000), to: z.number().min(20).max(12000), ...envelope, filter: filter.optional(), vibrato: z.strictObject({ rate: z.number().positive().max(60), depth: z.number().min(0).max(0.5) }).optional() }),
  z.strictObject({ kind: z.literal('noise'), color: z.enum(['white', 'brown']), ...envelope, filter: filter.optional() }),
  z.strictObject({ kind: z.literal('clicks'), count: z.number().int().min(1).max(12), interval: z.number().min(0.01).max(0.5), freq: z.number().min(200).max(10000), start: z.number().min(0).max(4).default(0), gain: z.number().min(0).max(1) }),
]);
const cue = z.strictObject({ id: z.string().regex(/^[a-z]+\.[a-z-]+$/), group: z.enum(['effects', 'ambience', 'dialogue']), ui: z.boolean().default(false), gain: z.number().min(0).max(1), layers: z.array(layer).min(1).max(6) });
const loopFilter = z.strictObject({ type: z.enum(['lowpass', 'highpass', 'bandpass']), freq: z.number().positive(), q: z.number().positive() });
const loopLayer = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('tone'), wave: z.enum(['sine', 'square', 'sawtooth', 'triangle']), freq: z.number().min(20).max(12000), gain: z.number().min(0).max(1), filter: loopFilter.optional(), lfo: z.strictObject({ rate: z.number().positive().max(40), depth: z.number().min(0).max(1) }).optional() }),
  z.strictObject({ kind: z.literal('noise'), color: z.enum(['white', 'brown']), gain: z.number().min(0).max(1), filter: loopFilter.optional(), lfo: z.strictObject({ rate: z.number().positive().max(40), depth: z.number().min(0).max(1) }).optional() }),
]);
const loop = z.strictObject({ id: z.string().regex(/^loop\.[a-z.-]+$/), group: z.enum(['effects', 'ambience']), gain: z.number().min(0).max(1), layers: z.array(loopLayer).min(1).max(4) });
const pattern = z.string().regex(/^[x.]{16}$/);
const theme = z.strictObject({
  id: z.string().regex(/^music\.[a-z-]+$/),
  title: z.string().min(1),
  system: z.string().regex(/^system\.[a-z-]+$/),
  /** What plays it: a system's exploration theme (the default), the title screen, or the story intro. */
  use: z.enum(['region', 'title', 'story']).default('region'),
  tempo: z.number().int().min(50).max(180),
  root: z.number().int().min(28).max(72),
  scale: z.array(z.number().int().min(0).max(11)).min(5).max(7),
  progression: z.array(z.number().int().min(0).max(6)).min(1).max(8),
  pad: z.enum(['sine', 'square', 'sawtooth', 'triangle']),
  arp: z.array(z.number().int().min(-1).max(14)).length(16),
  bass: z.array(z.number().int().min(-1).max(6)).length(16),
  drums: z.strictObject({ kick: pattern, snare: pattern, hat: pattern }),
  clicks: pattern.nullable(),
});
const manifestSchema = z.strictObject({
  note: z.string(),
  license: z.string().min(1),
  groups: z.strictObject({ music: z.number().min(0).max(1), effects: z.number().min(0).max(1), ambience: z.number().min(0).max(1), dialogue: z.number().min(0).max(1) }),
  cues: z.array(cue).min(1),
  loops: z.array(loop),
  music: z.array(theme).min(1),
});

export type CueDef = z.infer<typeof cue>;
export type CueLayer = z.infer<typeof layer>;
export type LoopDef = z.infer<typeof loop>;
export type LoopLayer = z.infer<typeof loopLayer>;
export type ThemeDef = z.infer<typeof theme>;
export type AudioManifest = z.infer<typeof manifestSchema>;

export function parseManifest(data: unknown): AudioManifest {
  const m = manifestSchema.parse(data);
  const ids = [...m.cues.map((c) => c.id), ...m.loops.map((l) => l.id), ...m.music.map((t) => t.id)];
  const dup = ids.find((id, i) => ids.indexOf(id) !== i);
  if (dup) throw new Error(`audio manifest: duplicate id ${dup}`);
  for (const t of m.music) for (const step of [...t.arp, ...t.bass]) if (step >= t.scale.length * 2) throw new Error(`${t.id}: step ${step} beyond two octaves of the scale`);
  return m;
}

let cached: AudioManifest | null = null;
export function audioManifest(): AudioManifest {
  cached ??= parseManifest(raw);
  return cached;
}

/** Length of a one-shot cue in seconds. */
export function cueDuration(c: CueDef): number {
  return Math.max(...c.layers.map((l) => (l.kind === 'clicks' ? l.start + l.count * l.interval + 0.03 : l.start + l.attack + l.hold + l.release)));
}
