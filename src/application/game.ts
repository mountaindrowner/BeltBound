import { applyCommand, type Command } from '../domain/commands.ts';
import type { Content } from '../domain/content-types.ts';
import type { FlightInput, ShipState } from '../domain/flight.ts';
import { appendMessages, type MessageDraft } from '../domain/message-log.ts';
import { createNewGame } from '../domain/new-game.ts';
import { applyOffline, type OfflineResult } from '../domain/offline.ts';
import { fail, type GameEvent, type GameState, type Result } from '../domain/state.ts';
import { stepWorld } from '../domain/world-step.ts';

type CommandBody = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
type Listener = (events: readonly GameEvent[], state: GameState) => void;

/**
 * The only write path into game state for UI, input and rendering:
 * `dispatch` for player intents, `step` for simulation ticks.
 */
export class Game {
  readonly content: Content;
  private current: GameState;
  private previousShip: ShipState;
  private readonly listeners = new Set<Listener>();
  private readonly rejectListeners = new Set<(code: string) => void>();
  private commandCounter = 0;
  private readonly sessionId: string;

  constructor(content: Content, state?: GameState, sessionId = 's') {
    this.content = content;
    this.current = state ?? createNewGame(content);
    this.previousShip = this.current.ship;
    this.sessionId = sessionId;
  }

  get state(): GameState {
    return this.current;
  }

  /** Ship state before the most recent tick, for render interpolation only. */
  get previous(): ShipState {
    return this.previousShip;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Hear about refused commands (for feedback such as an "invalid" sound); state never changes on a refusal. */
  onRejected(listener: (code: string) => void): () => void {
    this.rejectListeners.add(listener);
    return () => this.rejectListeners.delete(listener);
  }

  private emit(events: readonly GameEvent[]): void {
    if (events.length === 0) return;
    for (const l of this.listeners) l(events, this.current);
  }

  dispatch(body: CommandBody): Result<readonly GameEvent[]> {
    const command = { ...body, id: `${this.sessionId}.${this.current.revision}.${this.commandCounter++}` } as Command;
    const result = applyCommand(this.content, this.current, command);
    if (!result.ok) {
      for (const l of this.rejectListeners) l(result.code);
      return fail(result.code, result.detail);
    }
    this.current = result.value.state;
    if (body.type === 'Dock' || body.type === 'Talk') this.previousShip = this.current.ship;
    this.emit(result.value.events);
    return { ok: true, value: result.value.events };
  }

  step(input: FlightInput): void {
    const before = this.current.ship;
    const { state, events } = stepWorld(this.content, this.current, input);
    this.previousShip = before;
    this.current = state;
    this.emit(events);
  }

  /** Credit capped offline production up to `nowMs` (load, or return from background). */
  creditOffline(nowMs: number): OfflineResult {
    const result = applyOffline(this.content, this.current, nowMs);
    this.current = result.state;
    return result;
  }

  /** Mark the colony as accounted for up to `nowMs` (called on every save while playing). */
  recordWallClock(nowMs: number): void {
    if (Number.isFinite(nowMs) && nowMs > 0) this.current = { ...this.current, wallClockMs: Math.floor(nowMs) };
  }

  /**
   * Keep news in the saved message log (M5-HUD-02): src/domain/message-log.ts validates every draft and stamps the
   * game time and place; a refused batch changes nothing. Like the wall clock, this is bookkeeping, not a player
   * intent: nothing in the simulation reads the log, so it is no command and bumps no revision.
   */
  logMessages(drafts: readonly MessageDraft[]): boolean {
    if (drafts.length === 0) return true;
    const result = appendMessages(this.current, drafts);
    if (!result.ok) return false;
    this.current = result.value;
    return true;
  }

  /** Replace the whole state (new game / load). */
  reset(state: GameState): void {
    this.current = state;
    this.previousShip = state.ship;
  }
}
