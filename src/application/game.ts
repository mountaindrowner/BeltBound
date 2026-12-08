import { applyCommand, type Command } from '../domain/commands.ts';
import type { Content } from '../domain/content-types.ts';
import type { FlightInput, ShipState } from '../domain/flight.ts';
import { appendMessages, type MessageDraft } from '../domain/message-log.ts';
import { createNewGame } from '../domain/new-game.ts';
import { applyOffline, type OfflineResult } from '../domain/offline.ts';
import { fail, type GameEvent, type GameState, type Result } from '../domain/state.ts';
import { stepWorld } from '../domain/world-step.ts';
import type { SimTier } from '../domain/hostile-log.ts';
import { aimProblem, groupsProblem, type AimInput, type WeaponGroup } from '../domain/aim.ts';
import { simCommand, simResult, startSimRound, stepSimRound, stopSimRound, type SimResult, type SimRound, type TrialFit } from '../domain/sim.ts';
import { respawnTester, startTester, stepTester, testerCommand, type TesterRound, type TesterSetup } from '../domain/tester.ts';

type CommandBody = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;

/**
 * The pilot's manual aim (M7-COMBAT-ACTIVE, src/domain/aim.ts), as application commands: `SetAim` moves the reticle to a
 * world point (null: back to Auto, the groups released), `FireGroups` sets the weapon groups held down (only under manual
 * aim). Each is validated by the domain's own check; the aim then rides into every tick as data, like the stick, so it
 * is never saved and never bumps the revision.
 */
export type AimCommand = { readonly type: 'SetAim'; readonly point: { readonly x: number; readonly y: number } | null } | { readonly type: 'FireGroups'; readonly groups: readonly WeaponGroup[] };
type Listener = (events: readonly GameEvent[], state: GameState) => void;

/** A round of the Workshop's battle sim changed (M6-SIM-01): it opened, it ended (with its card), or the arena closed. */
export type SimChange = { readonly kind: 'opened'; readonly round: SimRound } | { readonly kind: 'ended'; readonly result: SimResult } | { readonly kind: 'closed' };

/** The combat tester changed (src/domain/tester.ts): a round started (or was reset), its hostiles were posted again, or it closed. */
export type TesterChange = { readonly kind: 'opened' | 'respawned'; readonly round: TesterRound } | { readonly kind: 'closed' };

/** The last round's card for the Workshop, with the card from the round before against the same opponent (this session). */
export interface SimReport {
  readonly result: SimResult;
  readonly previous: SimResult | null;
}

/**
 * What the flight scene and HUD draw and fly (M6-SIM-01): the real game, or the battle sim's arena while a round runs.
 * Read-only views and the tick; the commands still go through `Game.dispatch`.
 */
export interface FlightView {
  readonly content: Content;
  readonly state: GameState;
  readonly previous: ShipState;
  /** The pilot's manual aim, or null under Auto (read-only: change it with `Game.aim`). */
  readonly aim: AimInput | null;
  step(input: FlightInput): void;
  subscribe(listener: Listener): () => void;
}

/** After a round ends the arena stays on screen this many ticks (the last explosion plays out), then closes. */
export const SIM_LINGER_TICKS = 45;

/**
 * The only write path into game state for UI, input and rendering:
 * `dispatch` for player intents, `step` for simulation ticks.
 *
 * The Workshop's battle sim (M6-SIM-01, src/domain/sim.ts) runs here as a second state: `openSim` starts a round in a
 * sandbox copy, and while it runs `step` flies the sandbox (the real world waits, as it does in a conversation),
 * `dispatch` takes only the fight's commands into it and refuses every other command with `sim-open`, and `flight`
 * shows the arena. The real state is never written by a round. When the round ends its card is kept for the Workshop
 * (`simReport`, this session only, with the last card against the same opponent) and the sandbox is thrown away.
 */
export class Game {
  readonly content: Content;
  private current: GameState;
  private previousShip: ShipState;
  private readonly listeners = new Set<Listener>();
  private readonly flightListeners = new Set<Listener>();
  private readonly rejectListeners = new Set<(code: string) => void>();
  private readonly simListeners = new Set<(change: SimChange) => void>();
  private commandCounter = 0;
  private readonly sessionId: string;
  private sim: SimRound | null = null;
  private simPreviousShip: ShipState | null = null;
  private simLinger = 0;
  /** Rounds started this session: the sandbox seed mixes it in (never the clock). */
  private simCounter = 0;
  /** The last card per opponent (`SimOpponent.key`), this session only. */
  private readonly simCards = new Map<string, SimResult>();
  private report: SimReport | null = null;
  /** Manual aim (`aim`): the reticle and the groups held, passed into every tick; null under Auto. */
  private manualAim: AimInput | null = null;
  /** The combat tester's round (its own throwaway state), or null. */
  private tester: TesterRound | null = null;
  private testerPreviousShip: ShipState | null = null;
  /** Tester rounds started this session: each round's seed mixes it in (never the clock). */
  private testerCounter = 0;
  private readonly testerListeners = new Set<(change: TesterChange) => void>();
  /** The view the flight scene draws: the arena while a round runs, else the real game. */
  readonly flight: FlightView;

  constructor(content: Content, state?: GameState, sessionId = 's') {
    this.content = content;
    this.current = state ?? createNewGame(content);
    this.previousShip = this.current.ship;
    this.sessionId = sessionId;
    const stateNow = (): GameState => this.tester?.state ?? this.sim?.state ?? this.current;
    const previousNow = (): ShipState => (this.tester !== null ? (this.testerPreviousShip ?? this.tester.state.ship) : this.sim === null ? this.previousShip : (this.simPreviousShip ?? this.sim.state.ship));
    const aimNow = (): AimInput | null => this.manualAim;
    this.flight = {
      content,
      get state() {
        return stateNow();
      },
      get previous() {
        return previousNow();
      },
      get aim() {
        return aimNow();
      },
      step: (input) => this.step(input),
      subscribe: (listener) => {
        this.flightListeners.add(listener);
        return () => this.flightListeners.delete(listener);
      },
    };
  }

  /** A battle sim round is on screen (running, or just ended and closing). */
  get simOpen(): boolean {
    return this.sim !== null;
  }

  /** The round on screen, or null. */
  get simRound(): SimRound | null {
    return this.sim;
  }

  /** The combat tester is flying (its own throwaway state; the real game waits, untouched). */
  get testerOpen(): boolean {
    return this.tester !== null;
  }

  /** The tester's round, or null. */
  get testerRound(): TesterRound | null {
    return this.tester;
  }

  /**
   * True while nothing may be saved: the combat tester is open. The real state does not change then, and the app must
   * not write it either (a save stamps the clock and the sequence, so even the same state would change the bytes).
   */
  get savesHeld(): boolean {
    return this.tester !== null;
  }

  /** Hear when the tester opens, is reset, posts its hostiles again, or closes. */
  onTester(listener: (change: TesterChange) => void): () => void {
    this.testerListeners.add(listener);
    return () => this.testerListeners.delete(listener);
  }

  /**
   * Start a combat tester round (src/domain/tester.ts) with this setup, or start it again (Reset fight): a fresh
   * throwaway state, never the player's. Refused, with nothing changed, while a battle sim round runs or for a setup
   * the domain refuses.
   */
  openTester(setup: TesterSetup): Result<TesterRound> {
    if (this.sim !== null) return this.refuse('sim-open', 'A round is already running');
    const started = startTester(this.content, setup, this.testerCounter);
    if (!started.ok) return this.refuse(started.code, started.detail);
    this.testerCounter++;
    this.tester = started.value;
    this.testerPreviousShip = this.tester.state.ship;
    // A new fight starts with nothing held (the reticle stays if manual aim is on).
    if (this.manualAim !== null) this.manualAim = { ...this.manualAim, held: [] };
    for (const l of this.testerListeners) l({ kind: 'opened', round: this.tester });
    return started;
  }

  /** Post the tester's hostiles again where the ship is (Respawn enemies). Nothing while it is closed or the ship is down. */
  respawnTester(): void {
    if (this.tester === null || this.tester.lost) return;
    this.tester = respawnTester(this.content, this.tester);
    for (const l of this.testerListeners) l({ kind: 'respawned', round: this.tester });
  }

  /** Close the tester: its state is thrown away, and the real game is as it was. */
  closeTester(): void {
    if (this.tester === null) return;
    this.tester = null;
    this.testerPreviousShip = null;
    if (this.manualAim !== null) this.manualAim = { ...this.manualAim, held: [] };
    for (const l of this.testerListeners) l({ kind: 'closed' });
  }

  /** The last round's card and the one before it against the same opponent, or null before the first round. */
  get simReport(): SimReport | null {
    return this.report;
  }

  /** Hear when a sim round opens, ends or closes. */
  onSim(listener: (change: SimChange) => void): () => void {
    this.simListeners.add(listener);
    return () => this.simListeners.delete(listener);
  }

  /**
   * Start a battle sim round (src/domain/sim.ts): docked at a shipyard after the first fight, against the tier's
   * opponent from PIP's log, with `trial` fitted to the copy only. Refused (state untouched) for the domain's reasons.
   */
  openSim(tier: SimTier, trial: TrialFit = {}): Result<SimRound> {
    if (this.sim !== null) return this.refuse('sim-open', 'A round is already running');
    if (this.tester !== null) return this.refuse('tester-open', 'Leave the combat tester first');
    const started = startSimRound(this.content, this.current, tier, trial, this.simCounter);
    if (!started.ok) return this.refuse(started.code, started.detail);
    this.simCounter++;
    this.sim = started.value;
    this.simPreviousShip = this.sim.state.ship;
    this.simLinger = 0;
    for (const l of this.simListeners) l({ kind: 'opened', round: this.sim });
    return started;
  }

  /** End the running round now (the SIM tag's End): its card is kept like any other. */
  stopSim(): void {
    if (this.sim === null) return;
    if (this.sim.outcome === null) this.finishSim(stopSimRound(this.sim));
    this.closeSim();
  }

  private finishSim(round: SimRound): void {
    this.sim = round;
    const result = simResult(this.content, round);
    this.report = { result, previous: this.simCards.get(result.opponent.key) ?? null };
    this.simCards.set(result.opponent.key, result);
    for (const l of this.simListeners) l({ kind: 'ended', result });
  }

  private closeSim(): void {
    if (this.sim === null) return;
    this.sim = null;
    this.simPreviousShip = null;
    for (const l of this.simListeners) l({ kind: 'closed' });
  }

  private refuse(code: string, detail: string): Result<never> {
    for (const l of this.rejectListeners) l(code);
    return fail(code, detail);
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
    if (this.sim === null && this.tester === null) for (const l of this.flightListeners) l(events, this.current);
  }

  private emitTester(events: readonly GameEvent[]): void {
    if (events.length === 0 || this.tester === null) return;
    for (const l of this.flightListeners) l(events, this.tester.state);
  }

  private emitSim(events: readonly GameEvent[]): void {
    if (events.length === 0 || this.sim === null) return;
    for (const l of this.flightListeners) l(events, this.sim.state);
  }

  dispatch(body: CommandBody): Result<readonly GameEvent[]> {
    if (this.tester !== null) {
      // While the tester flies only the fight's commands reach its state; nothing reaches the real one.
      const result = testerCommand(this.content, this.tester, { ...body, id: `${this.sessionId}.test.${this.commandCounter++}` } as Command);
      if (!result.ok) return this.refuse(result.code, result.detail);
      this.tester = result.value.round;
      this.emitTester(result.value.events);
      return { ok: true, value: result.value.events };
    }
    if (this.sim !== null) {
      // While a round runs only the fight's commands reach the arena; nothing reaches the real state.
      const result = simCommand(this.content, this.sim, { ...body, id: `${this.sessionId}.sim.${this.commandCounter++}` } as Command);
      if (!result.ok) return this.refuse(result.code, result.detail);
      this.sim = result.value.round;
      this.emitSim(result.value.events);
      return { ok: true, value: result.value.events };
    }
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

  /** The pilot's manual aim, or null under Auto. */
  get aimInput(): AimInput | null {
    return this.manualAim;
  }

  /**
   * Take an aim command (see `AimCommand`). Refused, with nothing changed, for a point that is not finite or is out of
   * bounds, an unknown or repeated group, or groups held under Auto. It works the same in the battle sim's arena.
   */
  aim(command: AimCommand): Result<AimInput | null> {
    if (command.type === 'SetAim') {
      if (command.point === null) {
        this.manualAim = null;
        return { ok: true, value: null };
      }
      const next: AimInput = { x: command.point.x, y: command.point.y, held: this.manualAim?.held ?? [] };
      const problem = aimProblem(next);
      if (problem !== null) return this.refuse('bad-aim', problem);
      this.manualAim = next;
      return { ok: true, value: next };
    }
    if (command.type === 'FireGroups') {
      if (this.manualAim === null) return this.refuse('auto-aim', 'weapon groups fire only under manual aim');
      const problem = groupsProblem(command.groups);
      if (problem !== null) return this.refuse('bad-aim', problem);
      // In a fixed order, so the same keys held always give the same input.
      const held = (['left', 'right', 'centre', 'missiles'] as const).filter((g) => command.groups.includes(g));
      this.manualAim = { ...this.manualAim, held };
      return { ok: true, value: this.manualAim };
    }
    return this.refuse('bad-aim', 'unknown aim command');
  }

  step(input: FlightInput): void {
    // The tick's aim is the application's (`aim`), never whatever the caller's input carried.
    input = { thrust: input.thrust, brake: input.brake, aim: this.manualAim };
    if (this.tester !== null) {
      this.testerPreviousShip = this.tester.state.ship;
      const out = stepTester(this.content, this.tester, input);
      this.tester = out.round;
      this.emitTester(out.events);
      return;
    }
    if (this.sim !== null) {
      if (this.sim.outcome !== null) {
        // The round is over: the arena holds still a moment, then closes.
        if (++this.simLinger >= SIM_LINGER_TICKS) this.closeSim();
        return;
      }
      this.simPreviousShip = this.sim.state.ship;
      const out = stepSimRound(this.content, this.sim, input);
      this.sim = out.round;
      this.emitSim(out.events);
      if (out.round.outcome !== null) this.finishSim(out.round);
      return;
    }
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
    this.closeSim();
    this.closeTester();
    // A new game or a load starts with nothing held (the reticle stays if manual aim is on).
    if (this.manualAim !== null) this.manualAim = { ...this.manualAim, held: [] };
    this.current = state;
    this.previousShip = state.ship;
  }
}
