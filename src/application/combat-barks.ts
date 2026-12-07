import { SIM_HZ } from '../domain/clock.ts';
import type { Content } from '../domain/content-types.ts';
import { SUBSYSTEMS } from '../domain/content-types.ts';
import { hostiles } from '../domain/hostiles.ts';
import type { GameEvent, GameState } from '../domain/state.ts';
import { shipStats } from '../domain/stats.ts';
import { subsystemDown } from '../domain/systems.ts';
import { fireView } from './combat-clarity.ts';

/**
 * PIP's combat barks (M6-COMBAT-03c). The owner, asked whether PIP should speak in fights: "Minor lines or phrases".
 * So a short line from PIP at a few key moments of a fight, sparse by rule: one bark at a time, at least
 * BARK_GAP_TICKS of game time between them (and after any other line PIP says in flight), each moment at most once
 * per engagement except a hostile destroyed, and never while a screen, a conversation, the dock, PIP's own coaching
 * or a boss's telegraph banner is up. The barks add character; the HUD already carries every essential warning (the
 * "UNDER ATTACK" banner, the vitals, the outage row, the firing state), so no bark repeats one.
 *
 * Pure. The memory is presentation memory kept by the caller (src/app/main.ts), never saved: no save schema change.
 * The lines are text only, unvoiced and candidate (narrative/passes/2026-12-04-pip-combat-barks.md); their ids are
 * stable so they can be voiced later.
 */

export type BarkMoment = 'fight-start' | 'shields-down' | 'arcshell-hit' | 'hull-low' | 'system-out' | 'kill' | 'fight-over' | 'no-arc';

export interface BarkLine {
  readonly id: string;
  /** `{hull}`: hull now, in percent rounded down. `{left}`: the knocked-out system's restart countdown ("6 seconds"). */
  readonly text: string;
}

/** Who says them (the coach card's speaker too). */
export const BARK_SPEAKER = 'PIP';

/** PIP's lines per moment (candidate, unvoiced; each one sentence or a fragment, six words or fewer). */
export const PIP_BARKS: Readonly<Record<BarkMoment, readonly BarkLine[]>> = {
  'fight-start': [
    { id: 'bark.fight-start.1', text: 'Logging this one as hostile.' },
    { id: 'bark.fight-start.2', text: 'Recording, in case of a tow.' },
    { id: 'bark.fight-start.3', text: 'Odds of a friendly visit: revised.' },
  ],
  'shields-down': [
    { id: 'bark.shields-down.1', text: 'Arcshell down, hull next.' },
    { id: 'bark.shields-down.2', text: 'Arcshell reading: zero.' },
    { id: 'bark.shields-down.3', text: 'Arcshell recharges once the shooting stops.' },
  ],
  // The first hit your arcshell takes in a session (M7-WORDS-02, the opening's after-intro beat): which glow is whose.
  'arcshell-hit': [
    { id: 'bark.arcshell-hit.1', text: 'Arcshell holding; the violet is ours.' },
    { id: 'bark.arcshell-hit.2', text: 'Arcshell holding; the red is theirs.' },
  ],
  'hull-low': [
    { id: 'bark.hull-low.1', text: 'Hull {hull}%, and I live here.' },
    { id: 'bark.hull-low.2', text: 'Hull {hull}%… nearest dock, perhaps?' },
    { id: 'bark.hull-low.3', text: 'Hull {hull}%, rounded down.' },
  ],
  'system-out': [
    { id: 'bark.system-out.1', text: 'That hit tripped a breaker.' },
    { id: 'bark.system-out.2', text: 'Something important just went quiet.' },
    { id: 'bark.system-out.3', text: "Back in {left}… I'm counting." },
  ],
  kill: [
    { id: 'bark.kill.1', text: 'One fewer contact.' },
    { id: 'bark.kill.2', text: 'Off my scope.' },
    { id: 'bark.kill.3', text: 'Logged.' },
  ],
  'fight-over': [
    { id: 'bark.fight-over.1', text: "Scope's clear." },
    { id: 'bark.fight-over.2', text: "Clear… I'll start counting dents." },
    { id: 'bark.fight-over.3', text: 'Incident log closed.' },
  ],
  'no-arc': [
    { id: 'bark.no-arc.1', text: "Turn us; the guns can't bear." },
    { id: 'bark.no-arc.2', text: "They're outside our gun arcs." },
    { id: 'bark.no-arc.3', text: 'No angle from here.' },
  ],
};

/** When two moments meet in one frame, the first here speaks: safety first, then what just happened. */
export const BARK_PRIORITY: readonly BarkMoment[] = ['hull-low', 'system-out', 'fight-start', 'fight-over', 'shields-down', 'arcshell-hit', 'kill', 'no-arc'];

/** Moments that may be said again in the same engagement (still behind the gap). */
const REPEATABLE: ReadonlySet<BarkMoment> = new Set(['kill']);

/** Game time between two barks, or after any other line PIP says in flight (8 s). */
export const BARK_GAP_TICKS = 8 * SIM_HZ;
/** Hull at or under this share of its maximum (per mille) is "hull low". */
export const HULL_LOW_PERMILLE = 300;
/** Firing with no gun able to bear on the target for this long before PIP says so (4 s). */
export const NO_ARC_TICKS = 4 * SIM_HZ;
/** How long a bark shows (ms). */
export const BARK_MS = 2800;

/** Events whose news is a PIP line (src/application/event-news.ts): he has just spoken, so the gap starts again. */
const PIP_NEWS: ReadonlySet<GameEvent['type']> = new Set(['EdgeEntered', 'EdgeRecall', 'RandomEncounter', 'RandomEncounterCleared', 'RandomFindTaken']);

export interface BarkMemory {
  /** A fight is on (the combat-clarity engagement, as the caller last saw it). */
  readonly inFight: boolean;
  /** Moments already said in this engagement. */
  readonly said: readonly BarkMoment[];
  /** The tick PIP last spoke (a bark or one of his news lines), or null. */
  readonly lastTick: number | null;
  /** The next variant per moment (a rotating index, first set from the tick it was first needed). */
  readonly turns: Readonly<Partial<Record<BarkMoment, number>>>;
  /** Since when your guns have been firing with none able to bear, or null. */
  readonly noArcSince: number | null;
  /** The tick of the last step (a tick running backwards, a load or a new game, starts over). */
  readonly seenTick: number;
  /** The first hit on your arcshell: not yet taken, taken and waiting to be said, or said (never again; see FIRST_FIGHT_LESSON). */
  readonly arcshellHit: 'unseen' | 'pending' | 'said';
}

/**
 * The lesson a save carries once its pilot has met a raider (learned or dismissed; content/tutorial.json). A session
 * that starts on such a save counts the first arcshell hit as said: no repeat after a load, and nothing new saved
 * (M7-WORDS-03).
 */
export const FIRST_FIGHT_LESSON = 'lesson.raider';

export const NO_BARKS: BarkMemory = { inFight: false, said: [], lastTick: null, turns: {}, noArcSince: null, seenTick: -1, arcshellHit: 'unseen' };

/** The caller's view of this frame: the engagement as combat-clarity's `stepEngagement` left it, and whether PIP must keep quiet. */
export interface BarkContext {
  /** A fight started this frame (the combat-start alert showed). */
  readonly started: boolean;
  /** A fight is on after this frame. */
  readonly engaged: boolean;
  /** Something else has the player's attention (see `barkQuiet`). */
  readonly quiet: boolean;
}

export interface Bark {
  readonly moment: BarkMoment;
  readonly id: string;
  readonly speaker: string;
  readonly text: string;
  readonly ms: number;
}

/**
 * Whether PIP must keep quiet now: in a conversation, docked, with a screen or menu open (or the game paused), while
 * he coaches a tutorial step (his card is already talking), or while a boss's telegraph banner flashes.
 */
export function barkQuiet(state: GameState, flags: { readonly screenOpen: boolean; readonly coaching: boolean; readonly telegraph: boolean }): boolean {
  return state.dialogue !== null || state.dockedAt !== null || flags.screenOpen || flags.coaching || flags.telegraph;
}

const seconds = (n: number): string => `${n} second${n === 1 ? '' : 's'}`;

/** A line with its readings filled in. */
export function fillBark(text: string, readings: { readonly hull: number; readonly left: number }): string {
  return text.replaceAll('{hull}', String(readings.hull)).replaceAll('{left}', seconds(readings.left));
}

/**
 * One frame. `events` are the game events since the last call. Returns the new memory and the bark to show, if any.
 * The moments:
 * - fight-start: the combat-start alert showed this frame (PIP's line sits beside the banner, never repeats it);
 * - fight-over: the fight ended with no hostile left (not by docking, not by a lull);
 * - kill: a hostile destroyed during a fight that goes on (the last one is fight-over);
 * - arcshell-hit: the first hit your arcshell takes, said once while it still holds; a session that starts on a save
 *   past the raider lesson (FIRST_FIGHT_LESSON) has heard it already, so a load does not bring it back;
 * - hull-low, shields-down, system-out: states during a fight (hull at or under 30%, shields at zero on a ship that has
 *   them, a system of yours knocked out), said once each when the gap allows, so a moment met in the gap is not lost;
 * - no-arc: your guns firing for NO_ARC_TICKS with none able to bear on the target.
 * A moment met while PIP must keep quiet or inside the gap is dropped if it was an event, kept if it is a state.
 */
export function stepBarks(memory: BarkMemory, content: Content, state: GameState, events: readonly GameEvent[], ctx: BarkContext): { readonly memory: BarkMemory; readonly bark: Bark | null } {
  let m = state.tick < memory.seenTick ? NO_BARKS : memory;
  if (m.seenTick === -1 && m.arcshellHit === 'unseen' && state.tutorial.lessons.includes(FIRST_FIGHT_LESSON)) m = { ...m, arcshellHit: 'said' };
  if (events.some((e) => PIP_NEWS.has(e.type))) m = { ...m, lastTick: state.tick };
  const wasInFight = m.inFight;
  if (ctx.started) m = { ...m, said: [], noArcSince: null };
  if (m.arcshellHit === 'unseen' && events.some((e) => e.type === 'ShipHit' && e.shield > 0)) m = { ...m, arcshellHit: 'pending' };
  const fighting = ctx.started || ctx.engaged;
  const moments = new Set<BarkMoment>();
  if (ctx.started) moments.add('fight-start');
  const over = wasInFight && !fighting && state.dockedAt === null && hostiles(state).length === 0;
  if (over) moments.add('fight-over');
  let noArcSince: number | null = null;
  let hull = 0;
  let left = 0;
  if (fighting) {
    if (events.some((e) => e.type === 'EnemyDestroyed')) moments.add('kill');
    const stats = shipStats(content, state);
    const hullMax = stats.hullMax * 1000;
    if (hullMax > 0) {
      // Rounded down (one line says so), never 0% while the ship still flies.
      hull = Math.max(1, Math.floor((state.combat.hull * 100) / hullMax));
      if (state.combat.hull > 0 && state.combat.hull * 1000 <= hullMax * HULL_LOW_PERMILLE) moments.add('hull-low');
    }
    if (stats.shieldMax > 0 && state.combat.shield <= 0) moments.add('shields-down');
    if (m.arcshellHit === 'pending' && state.combat.shield > 0) moments.add('arcshell-hit');
    const down = SUBSYSTEMS.find((s) => subsystemDown(state.systems.subsystems, s, state.tick));
    if (down !== undefined) {
      moments.add('system-out');
      left = Math.max(1, Math.ceil((state.systems.subsystems[down] - state.tick) / SIM_HZ));
    }
    if (fireView(content, state)?.mode === 'no-arc') {
      noArcSince = m.noArcSince ?? state.tick;
      if (state.tick - noArcSince >= NO_ARC_TICKS) moments.add('no-arc');
    }
  }
  m = { ...m, inFight: fighting, noArcSince, seenTick: state.tick };
  if (ctx.quiet || (m.lastTick !== null && state.tick - m.lastTick < BARK_GAP_TICKS)) return { memory: m, bark: null };
  const moment = BARK_PRIORITY.find((x) => moments.has(x) && (REPEATABLE.has(x) || !m.said.includes(x)));
  if (moment === undefined) return { memory: m, bark: null };
  const lines = PIP_BARKS[moment];
  const turn = m.turns[moment] ?? state.tick % lines.length;
  const line = lines[turn % lines.length]!;
  const bark: Bark = { moment, id: line.id, speaker: BARK_SPEAKER, text: fillBark(line.text, { hull, left }), ms: BARK_MS };
  return {
    memory: { ...m, said: m.said.includes(moment) ? m.said : [...m.said, moment], lastTick: state.tick, turns: { ...m.turns, [moment]: (turn + 1) % lines.length }, arcshellHit: moment === 'arcshell-hit' ? 'said' : m.arcshellHit },
    bark,
  };
}
