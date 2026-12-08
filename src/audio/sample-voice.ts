import type { LoopSampleDef } from './manifest.ts';
import type { LoopHandle } from './synth.ts';

/**
 * Playing decoded samples into any BaseAudioContext (live or offline), next to the synthesiser: one-shot
 * cues and sample-accurate loops (AudioBufferSourceNode loop points, so a loop body repeats without a gap).
 */

/** Schedule a one-shot sample at `at` into `out`. `rate` is a small playback-rate variation. */
export function playSample(ctx: BaseAudioContext, out: AudioNode, buffer: AudioBuffer, gain: number, at: number, rate = 1): void {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g).connect(out);
  src.onended = () => g.disconnect();
  src.start(at);
}

/** A looping source over a sample's loop body, starting at `offset` seconds into the file. */
export function loopSource(ctx: BaseAudioContext, buffer: AudioBuffer, def: Pick<LoopSampleDef, 'loopStart' | 'loopEnd'>, offset: number): AudioBufferSourceNode {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.loopStart = def.loopStart;
  src.loopEnd = Math.min(def.loopEnd, buffer.duration);
  src.start(ctx.currentTime, Math.max(0, Math.min(offset, src.loopEnd - 0.01)));
  return src;
}

/** A continuous sample loop at zero level, behind the same handle as a synthesised loop (level, pitch, stop). */
export function startSampleLoop(ctx: BaseAudioContext, out: AudioNode, buffer: AudioBuffer, def: Pick<LoopSampleDef, 'gain' | 'loopStart' | 'loopEnd'>): LoopHandle {
  const level = ctx.createGain();
  level.gain.value = 0;
  level.connect(out);
  const g = ctx.createGain();
  g.gain.value = def.gain;
  g.connect(level);
  const src = loopSource(ctx, buffer, def, def.loopStart);
  src.connect(g);
  return {
    setLevel: (v, at, seconds) => {
      level.gain.cancelScheduledValues(at);
      level.gain.setTargetAtTime(v, at, Math.max(0.01, seconds / 3));
    },
    setPitch: (m, at) => src.playbackRate.setTargetAtTime(m, at, 0.08),
    stop: () => {
      src.stop();
      level.disconnect();
    },
  };
}

/** Seam check of a decoded loop: how well the audio just before loopEnd matches the audio just before loopStart. */
export function seamCheck(buffer: AudioBuffer, def: Pick<LoopSampleDef, 'loopStart' | 'loopEnd'>): { correlation: number; jumpRatio: number } {
  const rate = buffer.sampleRate;
  const a = Math.round(def.loopStart * rate);
  const b = Math.round(def.loopEnd * rate);
  const w = Math.min(Math.round(0.05 * rate), a);
  const x = buffer.getChannelData(0);
  let pq = 0;
  let pp = 0;
  let qq = 0;
  for (let i = 1; i <= w; i++) {
    const p = x[b - i] ?? 0;
    const q = x[a - i] ?? 0;
    pq += p * q;
    pp += p * p;
    qq += q * q;
  }
  // The jump the loop makes (last sample of the body to its first), against a typical sample-to-sample step.
  let steps = 0;
  for (let i = a + 1; i < b; i++) steps += Math.abs(x[i]! - x[i - 1]!);
  const typical = steps / Math.max(1, b - a - 1);
  const jump = Math.abs((x[b - 1] ?? 0) - (x[a] ?? 0));
  return { correlation: w === 0 || pp === 0 || qq === 0 ? (pp === qq ? 1 : 0) : pq / Math.sqrt(pp * qq), jumpRatio: typical === 0 ? 0 : jump / typical };
}
