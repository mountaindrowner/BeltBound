/** Minimal durable key/value port. Web uses IndexedDB; native packaging adds its own adapter later. */
export interface SaveStore {
  read(key: string): Promise<string | null>;
  write(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export class MemorySaveStore implements SaveStore {
  readonly data = new Map<string, string>();
  /** Test hook: make the next N writes fail, as a full or broken disk would. */
  failWrites = 0;

  read(key: string): Promise<string | null> {
    return Promise.resolve(this.data.get(key) ?? null);
  }

  write(key: string, value: string): Promise<void> {
    if (this.failWrites > 0) {
      this.failWrites--;
      return Promise.reject(new Error('simulated write failure'));
    }
    this.data.set(key, value);
    return Promise.resolve();
  }

  remove(key: string): Promise<void> {
    this.data.delete(key);
    return Promise.resolve();
  }
}
