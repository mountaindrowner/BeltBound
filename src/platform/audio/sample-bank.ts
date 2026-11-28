/**
 * Fetches and decodes recorded samples from the bundled `assets/audio/` folder (packaged with the app, so
 * it works in airplane mode; nothing is fetched from the network). Each file is decoded once and kept
 * until released; a file that is missing or fails to decode is remembered as failed, so the engine falls
 * back to its synthesised recipe and never asks again.
 */

export type SampleState = 'loading' | 'ready' | 'failed';

export class SampleBank {
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly states = new Map<string, SampleState>();
  private readonly pending = new Map<string, Promise<AudioBuffer | null>>();
  private readonly base: string;

  constructor(base = 'assets/audio/') {
    this.base = base;
  }

  get(file: string): AudioBuffer | null {
    return this.buffers.get(file) ?? null;
  }

  state(file: string): SampleState | null {
    return this.states.get(file) ?? null;
  }

  /** Start (or join) loading a file; resolves to its buffer, or null when it cannot be had. */
  load(ctx: BaseAudioContext, file: string): Promise<AudioBuffer | null> {
    const have = this.buffers.get(file);
    if (have) return Promise.resolve(have);
    if (this.states.get(file) === 'failed') return Promise.resolve(null);
    const already = this.pending.get(file);
    if (already) return already;
    this.states.set(file, 'loading');
    const job = (async (): Promise<AudioBuffer | null> => {
      try {
        const response = await fetch(this.base + file);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.arrayBuffer();
        const buffer = await decode(ctx, data);
        this.buffers.set(file, buffer);
        this.states.set(file, 'ready');
        return buffer;
      } catch {
        this.states.set(file, 'failed');
        return null;
      } finally {
        this.pending.delete(file);
      }
    })();
    this.pending.set(file, job);
    return job;
  }

  /** Load several files a few at a time (decoding is the expensive part; do not stall the audio thread). */
  async loadAll(ctx: BaseAudioContext, files: readonly string[], parallel = 3): Promise<void> {
    const queue = [...files];
    const worker = async (): Promise<void> => {
      for (let f = queue.shift(); f !== undefined; f = queue.shift()) await this.load(ctx, f);
    };
    await Promise.all(Array.from({ length: Math.min(parallel, queue.length) }, worker));
  }

  /** Drop decoded audio that is no longer needed (another region's music). Failed files stay failed. */
  release(file: string): void {
    if (this.states.get(file) === 'ready') {
      this.buffers.delete(file);
      this.states.delete(file);
    }
  }
}

/** decodeAudioData with the callback form as well, for older WebKit. */
function decode(ctx: BaseAudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((resolve, reject) => {
    const p = ctx.decodeAudioData(data, resolve, reject) as Promise<AudioBuffer> | undefined;
    if (p && typeof p.then === 'function') p.then(resolve, reject);
  });
}
