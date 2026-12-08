import type { Content } from '../domain/content-types.ts';
import type { GameState } from '../domain/state.ts';
import type { SaveStore } from '../platform/save/save-store.ts';
import { decodeSave, encodeSave, type DecodedSave } from './save-codec.ts';

const SLOTS = ['save.slot-a', 'save.slot-b'] as const;

export interface LoadReport {
  readonly save: DecodedSave | null;
  /** Human-readable notes about slots that were rejected. */
  readonly problems: readonly string[];
}

/**
 * Two rotating slots (masterplan §05.4). A save is written to the slot that
 * does NOT hold the newest valid save, then read back and verified, so a
 * failed or torn write can never destroy the last good save.
 */
export class SaveService {
  private readonly store: SaveStore;
  private readonly content: Content;
  private readonly now: () => number;
  private sequence = 0;
  private newestSlot = -1;
  private chain: Promise<unknown> = Promise.resolve();

  constructor(store: SaveStore, content: Content, now: () => number) {
    this.store = store;
    this.content = content;
    this.now = now;
  }

  async load(): Promise<LoadReport> {
    const problems: string[] = [];
    let best: DecodedSave | null = null;
    let bestSlot = -1;
    for (let i = 0; i < SLOTS.length; i++) {
      let text: string | null;
      try {
        text = await this.store.read(SLOTS[i]!);
      } catch (error) {
        problems.push(`${SLOTS[i]}: could not be read (${String(error)})`);
        continue;
      }
      if (text === null) continue;
      const decoded = decodeSave(text, this.content);
      if (!decoded.ok) {
        problems.push(`${SLOTS[i]}: ${decoded.detail}`);
        continue;
      }
      if (best === null || decoded.value.sequence > best.sequence) {
        best = decoded.value;
        bestSlot = i;
      }
    }
    this.sequence = best?.sequence ?? 0;
    this.newestSlot = bestSlot;
    return { save: best, problems };
  }

  /** Queue a save; writes never overlap. Resolves true when verified on disk. */
  save(state: GameState): Promise<boolean> {
    const run = this.chain.then(() => this.writeVerified(state));
    this.chain = run.catch(() => undefined);
    return run;
  }

  private async writeVerified(state: GameState): Promise<boolean> {
    const slot = this.newestSlot === 0 ? 1 : 0;
    const sequence = this.sequence + 1;
    const text = encodeSave(state, sequence, this.now(), this.content);
    try {
      await this.store.write(SLOTS[slot]!, text);
      const back = await this.store.read(SLOTS[slot]!);
      if (back !== text) return false;
    } catch {
      return false;
    }
    this.sequence = sequence;
    this.newestSlot = slot;
    return true;
  }

  async clear(): Promise<void> {
    await this.chain;
    for (const slot of SLOTS) await this.store.remove(slot);
    this.sequence = 0;
    this.newestSlot = -1;
  }
}

/**
 * Save the game as played, unless the game holds its saves (the combat tester is open, `Game.savesHeld`): then nothing
 * is written or read and the result is null. The app's every save goes through here.
 */
export function saveUnlessHeld(saves: Pick<SaveService, 'save'>, game: { readonly savesHeld: boolean; readonly state: GameState }): Promise<boolean> | null {
  if (game.savesHeld) return null;
  return saves.save(game.state);
}
