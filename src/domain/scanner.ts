import { SIM_HZ } from './clock.ts';
import type { Content } from './content-types.ts';
import type { GameEvent, GameState } from './state.ts';
import { learnPhrase } from './language.ts';
import { presentLandmarks } from './world.ts';
import { hostileById } from './hostiles.ts';
import { catalogueEntryOf, recordCatalogue, sensorsFouled } from './fauna.ts';
import { noduleAt, noduleResonance, scanNodule } from './parts.ts';
import { consoleAt, revealGlyph } from './vaults.ts';
import { mimicOf } from './falserocks.ts';

/**
 * Active scanning (masterplan v1.0 §3 "Scanning and exploration"). The
 * passive scanner charts things within 600 units (world-step). An active
 * pulse reveals signal classes within 1,500 units every 8 seconds: wrecks and
 * ruins become "signals" on the maps until charted, rich fields and hostiles
 * are pinged with a direction. A deep scan of a selected landmark or rock
 * takes 2 seconds of holding it in range (1 second in a Quor Bell, its own rule: `deepScanTicks`) and reveals wreck
 * contents or exact yield. Pings give directions, never a pixel hunt.
 *
 * M4-17b (masterplan 6.1 "scan three organisms", 6.2 "scan resonant nodules", 6.3 "use scanner to reveal sequence"):
 * the same deep scan, focused, also reads a creature (cataloguing it for Farwatch), a resonant nodule on a boss and a
 * vault console's place in its sequence. Focused scans reach `FOCUS_RANGE`, not the pulse's. Spores foul the scanner:
 * no pulse and no deep scan while they last.
 */

/** A focused scan (creature, nodule, console) works within this range: close enough to read living tissue. */
export const FOCUS_RANGE = 600;

export const PULSE_RANGE = 1500;
export const PULSE_COOLDOWN_TICKS = 8 * SIM_HZ;
export const DEEP_SCAN_TICKS = 2 * SIM_HZ;

/**
 * How many ticks a deep scan takes in the ship flown now: `DEEP_SCAN_TICKS`, or less on a hull whose own rule is a
 * quicker deep scan (M7-ROSTER-02-BELL: the Quor Bell's resonance scanner, half the time). Shared by the scan itself,
 * the HUD's progress and the Workshop's hull card. A boss's resonant nodule keeps its own timing (`noduleResonance`).
 */
export function deepScanTicks(content: Content, state: Pick<GameState, 'hullId'>): number {
  const rule = content.hulls.get(state.hullId)?.ownRule ?? null;
  if (rule === null || rule.kind !== 'quick-deep-scan') return DEEP_SCAN_TICKS;
  return Math.max(1, Math.ceil((DEEP_SCAN_TICKS * rule.scanPermille) / 1000));
}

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
export function deepScanBlocker(content: Content, state: GameState, target: string | null): 'docked' | 'no-target' | 'nothing-to-learn' | 'out-of-range' | 'fouled' | null {
  if (state.dockedAt !== null) return 'docked';
  if (target === null) return 'no-target';
  const point = deepScanPoint(content, state, target);
  if (!point) return 'no-target';
  if (point.known) return 'nothing-to-learn';
  if (sensorsFouled(state)) return 'fouled';
  if (Math.hypot(point.x - state.ship.x, point.y - state.ship.y) > point.range) return 'out-of-range';
  return null;
}

/** How far a deep scan of this target reaches: the pulse's range for wrecks and rocks, the focused range for the rest. */
export function deepScanRange(content: Content, state: GameState, target: string): number {
  return deepScanPoint(content, state, target)?.range ?? PULSE_RANGE;
}

/** A creature in the sector a focused scan can read (it has a catalogue entry), and whether this one was read this visit. */
export function organismAt(content: Content, state: GameState, target: string | null): { x: number; y: number; known: boolean; entry: string; def: string } | null {
  const enemy = hostileById(state, target);
  if (enemy === null) return null;
  const entry = catalogueEntryOf(content, enemy.def);
  return entry === null ? null : { x: enemy.x, y: enemy.y, known: state.scanner.organisms.includes(enemy.id), entry: entry.id, def: enemy.def };
}

function deepScanPoint(content: Content, state: GameState, target: string): { x: number; y: number; known: boolean; range: number } | null {
  const organism = organismAt(content, state, target);
  if (organism) return { ...organism, range: FOCUS_RANGE };
  const nodule = noduleAt(content, state, target);
  if (nodule) return { x: nodule.x, y: nodule.y, known: nodule.known, range: FOCUS_RANGE };
  const console = consoleAt(content, state, target);
  if (console) return { x: console.console.x, y: console.console.y, known: console.known, range: FOCUS_RANGE };
  return landmarkOrRock(content, state, target);
}

function landmarkOrRock(content: Content, state: GameState, target: string): { x: number; y: number; known: boolean; range: number } | null {
  const sector = content.sectors.get(state.sectorId)!;
  const l = presentLandmarks(sector, state).find((x) => x.id === target);
  if (l) return { x: l.x, y: l.y, known: state.flags[`scanned.${l.id}`] === true || state.flags[`salvaged.${l.id}`] === true, range: PULSE_RANGE };
  const a = state.asteroids.find((x) => x.id === target);
  if (a) return { x: a.x, y: a.y, known: state.scanner.knownRocks.includes(a.id) || a.remaining <= 0, range: PULSE_RANGE };
  return null;
}

/** Per tick: advance a deep scan in progress, break it if the target moves out of reach or changes. */
export function stepScanner(content: Content, state: GameState, events: GameEvent[]): GameState {
  const deep = state.scanner.deep;
  if (deep === null) return state;
  const broken = (reason: 'range' | 'target' | 'docked' | 'fouled'): GameState => {
    events.push({ type: 'DeepScanBroken', target: deep.target, reason });
    return { ...state, scanner: { ...state.scanner, deep: null } };
  };
  if (state.dockedAt !== null) return broken('docked');
  if (state.target !== deep.target) return broken('target');
  const blocker = deepScanBlocker(content, state, deep.target);
  if (blocker === 'out-of-range') return broken('range');
  if (blocker === 'fouled') return broken('fouled');
  if (blocker !== null) return { ...state, scanner: { ...state.scanner, deep: null } };
  // A resonant nodule rings only while its creature chimes (src/domain/parts.ts): the scan holds between chimes.
  const resonance = noduleResonance(content, state, deep.target);
  if (resonance !== null && !resonance.ringing) return state;
  const ticks = deep.ticks + 1;
  if (ticks < (resonance?.ticks ?? deepScanTicks(content, state))) return { ...state, scanner: { ...state.scanner, deep: { ...deep, ticks } } };
  events.push({ type: 'DeepScanned', target: deep.target });
  const cleared: GameState = { ...state, scanner: { ...state.scanner, deep: null } };
  // A creature: read and catalogued (once per creature per visit; the entry once ever).
  const organism = organismAt(content, state, deep.target);
  if (organism) {
    const first = state.flags[organism.entry] !== true;
    events.push({ type: 'OrganismScanned', enemy: deep.target, def: organism.def, entry: organism.entry, first });
    const read: GameState = { ...cleared, scanner: { ...cleared.scanner, organisms: [...cleared.scanner.organisms, deep.target] } };
    return recordCatalogue(content, read, organism.entry, events);
  }
  const nodule = noduleAt(content, state, deep.target);
  if (nodule) return scanNodule(content, cleared, nodule.encounter, nodule.nodule, events);
  const console = consoleAt(content, state, deep.target);
  if (console) return revealGlyph(content, cleared, console.def.id, console.console.id, events);
  const sector = content.sectors.get(state.sectorId)!;
  if (sector.landmarks.some((l) => l.id === deep.target)) {
    if (!state.flags[`seen.${deep.target}`]) events.push({ type: 'Discovered', landmark: deep.target });
    const scanned: GameState = { ...state, scanner: { ...state.scanner, deep: null }, flags: { ...state.flags, [`seen.${deep.target}`]: true, [`scanned.${deep.target}`]: true } };
    // A log or beacon aboard can be read from afar (masterplan: phrases from lost recordings).
    const teaches = sector.landmarks.find((l) => l.id === deep.target)!.teaches;
    return teaches ? learnPhrase(content, scanned, teaches, 'deep-scan', events) : scanned;
  }
  const read: GameState = { ...state, scanner: { ...state.scanner, deep: null, knownRocks: [...state.scanner.knownRocks, deep.target] } };
  // A sleeping Falserock reads faintly alive (M6-FAUNA-MIMIC, src/domain/falserocks.ts): the fair tell before you cut.
  const kind = mimicOf(content, state, state.asteroids.find((a) => a.id === deep.target));
  if (kind === null) return read;
  events.push({ type: 'BioReading', rock: deep.target, kind });
  return kind === 'moon' && read.flags['falsemoon.bio'] !== true ? { ...read, flags: { ...read.flags, 'falsemoon.bio': true } } : read;
}
