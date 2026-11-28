import { SIM_HZ } from './clock.ts';
import type { Content } from './content-types.ts';
import type { GameEvent, GameState } from './state.ts';
import { learnPhrase } from './language.ts';
import { presentLandmarks } from './world.ts';

/**
 * Active scanning (masterplan v1.0 §3 "Scanning and exploration"). The
 * passive scanner charts things within 600 units (world-step). An active
 * pulse reveals signal classes within 1,500 units every 8 seconds: wrecks and
 * ruins become "signals" on the maps until charted, rich fields and hostiles
 * are pinged with a direction. A deep scan of a selected landmark or rock
 * takes 2 seconds of holding it in range and reveals wreck contents or exact
 * yield. Pings give directions, never a pixel hunt.
 */

export const PULSE_RANGE = 1500;
export const PULSE_COOLDOWN_TICKS = 8 * SIM_HZ;
export const DEEP_SCAN_TICKS = 2 * SIM_HZ;

export type SignalKind = 'wreck' | 'ruin' | 'ore' | 'hostile' | 'hazard';

export interface Signal {
  readonly id: string;
  readonly kind: SignalKind;
  readonly x: number;
  readonly y: number;
  readonly distance: number;
  /** Charted already, so the name is known. */
  readonly charted: boolean;
}

/** Everything an active pulse would pick up from where the ship is now. Read-only, for the command and the HUD pings. */
export function pulseSignals(content: Content, state: GameState): Signal[] {
  const sector = content.sectors.get(state.sectorId)!;
  const { x, y } = state.ship;
  const out: Signal[] = [];
  const add = (id: string, kind: SignalKind, sx: number, sy: number, reach: number, charted: boolean): void => {
    const distance = Math.hypot(sx - x, sy - y);
    if (distance - reach <= PULSE_RANGE) out.push({ id, kind, x: sx, y: sy, distance: Math.round(distance), charted });
  };
  for (const l of presentLandmarks(sector, state)) add(l.id, l.kind, l.x, l.y, 0, state.flags[`seen.${l.id}`] === true);
  for (const f of sector.field.clusters) add(f.id, 'ore', f.x, f.y, f.radius, true);
  for (const h of sector.hazards) add(h.id, 'hazard', h.x, h.y, h.radius, true);
  const enemy = state.encounter.enemy;
  if (enemy) add(enemy.id, 'hostile', enemy.x, enemy.y, 0, true);
  return out.sort((a, b) => a.distance - b.distance);
}

export function pulseReadyIn(state: GameState): number {
  return Math.max(0, state.scanner.readyTick - state.tick);
}

/** Whether a target can be deep-scanned, and if not, why. Shared by the command and the HUD. */
export function deepScanBlocker(content: Content, state: GameState, target: string | null): 'docked' | 'no-target' | 'nothing-to-learn' | 'out-of-range' | null {
  if (state.dockedAt !== null) return 'docked';
  if (target === null) return 'no-target';
  const point = deepScanPoint(content, state, target);
  if (!point) return 'no-target';
  if (point.known) return 'nothing-to-learn';
  if (Math.hypot(point.x - state.ship.x, point.y - state.ship.y) > PULSE_RANGE) return 'out-of-range';
  return null;
}

function deepScanPoint(content: Content, state: GameState, target: string): { x: number; y: number; known: boolean } | null {
  const sector = content.sectors.get(state.sectorId)!;
  const l = presentLandmarks(sector, state).find((x) => x.id === target);
  if (l) return { x: l.x, y: l.y, known: state.flags[`scanned.${l.id}`] === true || state.flags[`salvaged.${l.id}`] === true };
  const a = state.asteroids.find((x) => x.id === target);
  if (a) return { x: a.x, y: a.y, known: state.scanner.knownRocks.includes(a.id) || a.remaining <= 0 };
  return null;
}

/** Per tick: advance a deep scan in progress, break it if the target moves out of reach or changes. */
export function stepScanner(content: Content, state: GameState, events: GameEvent[]): GameState {
  const deep = state.scanner.deep;
  if (deep === null) return state;
  const broken = (reason: 'range' | 'target' | 'docked'): GameState => {
    events.push({ type: 'DeepScanBroken', target: deep.target, reason });
    return { ...state, scanner: { ...state.scanner, deep: null } };
  };
  if (state.dockedAt !== null) return broken('docked');
  if (state.target !== deep.target) return broken('target');
  const blocker = deepScanBlocker(content, state, deep.target);
  if (blocker === 'out-of-range') return broken('range');
  if (blocker !== null) return { ...state, scanner: { ...state.scanner, deep: null } };
  const ticks = deep.ticks + 1;
  if (ticks < DEEP_SCAN_TICKS) return { ...state, scanner: { ...state.scanner, deep: { ...deep, ticks } } };
  events.push({ type: 'DeepScanned', target: deep.target });
  const sector = content.sectors.get(state.sectorId)!;
  if (sector.landmarks.some((l) => l.id === deep.target)) {
    if (!state.flags[`seen.${deep.target}`]) events.push({ type: 'Discovered', landmark: deep.target });
    const scanned: GameState = { ...state, scanner: { ...state.scanner, deep: null }, flags: { ...state.flags, [`seen.${deep.target}`]: true, [`scanned.${deep.target}`]: true } };
    // A log or beacon aboard can be read from afar (masterplan: phrases from lost recordings).
    const teaches = sector.landmarks.find((l) => l.id === deep.target)!.teaches;
    return teaches ? learnPhrase(content, scanned, teaches, 'deep-scan', events) : scanned;
  }
  return { ...state, scanner: { ...state.scanner, deep: null, knownRocks: [...state.scanner.knownRocks, deep.target] } };
}
