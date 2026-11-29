import { SIM_HZ } from './clock.ts';
import type { Content, EnemyDef } from './content-types.ts';
import { standDown } from './encounters.ts';
import { takeSpoils } from './fauna.ts';
import { freshEnemy, MAX_WING, withdrawGroup } from './hostiles.ts';
import type { EnemyState, GameEvent, GameState } from './state.ts';

/**
 * Multi-part bosses and the pacify route (M4-17b; masterplan 6.2 The Glassmother: "attack armored limbs then core, or
 * scan resonant nodules and disable nearby Meridian beacons to pacify it"; §9 "at least one subsystem or environmental
 * mechanic", "nonlethal resolution supported").
 *
 * - **Limbs**: as the boss engages, each limb not yet broken joins the wing (group `limb:<boss>:<limb>`), carried at
 *   its offset from the body. While any limb stands, the core takes only `corePassPermille` of a hit, and guns aimed
 *   at the core strike the nearest standing limb instead (`aimedAt`). A broken limb is a flag `limb.<encounter>.<id>`:
 *   it stays broken through a retreat (a checkpoint).
 * - **Beacons**: Meridian constructs at offsets from the encounter post (group `beacon:<boss>:<beacon>`). Each one
 *   standing makes the creature more dangerous (`agitationPermille`), so knocking them out helps either route. Down
 *   (destroyed, or EMP'd: constructs do not reboot) is a flag `beacon.<encounter>.<id>`.
 * - **Nodules**: points on the body a focused scan reads (`<encounter>.nodule.<id>` targets; flag
 *   `nodule.<encounter>.<id>`).
 * Every nodule scanned and every beacon down: the encounter ends `pacified`; the reward is recovered.
 */

export type PartKind = 'limb' | 'beacon';

export const partGroup = (kind: PartKind, boss: string, part: string): string => `${kind}:${boss}:${part}`;

/** A wing ship's part role, from its group: which boss (instance id) it belongs to and which part it is. */
export function partOf(group: string | null): { readonly kind: PartKind; readonly boss: string; readonly part: string } | null {
  if (group === null) return null;
  const kind = group.startsWith('limb:') ? 'limb' : group.startsWith('beacon:') ? 'beacon' : null;
  if (kind === null) return null;
  const rest = group.slice(kind.length + 1);
  const at = rest.lastIndexOf(':');
  return at < 0 ? null : { kind, boss: rest.slice(0, at), part: rest.slice(at + 1) };
}

export const limbFlag = (encounter: string, limb: string): string => `limb.${encounter}.${limb}`;
export const beaconFlag = (encounter: string, beacon: string): string => `beacon.${encounter}.${beacon}`;
export const noduleFlag = (encounter: string, nodule: string): string => `nodule.${encounter}.${nodule}`;
export const noduleTarget = (encounter: string, nodule: string): string => `${encounter}.nodule.${nodule}`;

/** (x, y) facing north, turned to `heading` (radians clockwise from north) and placed at (cx, cy). */
export function bodyPoint(cx: number, cy: number, heading: number, x: number, y: number): { x: number; y: number } {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  return { x: cx + x * c - y * s, y: cy + x * s + y * c };
}

/** The boss's limbs out in the wing now. */
export function limbsOut(state: GameState, boss: string): EnemyState[] {
  return state.encounter.wing.filter((e) => {
    const p = partOf(e.group);
    return p !== null && p.kind === 'limb' && p.boss === boss;
  });
}

/** How many limbs are broken (flags) of how many. */
export function limbsBroken(content: Content, state: GameState, encounter: string): { broken: number; of: number } {
  const def = encounterDef(content, state, encounter);
  const limbs = def?.parts?.limbs ?? [];
  return { broken: limbs.filter((l) => state.flags[limbFlag(encounter, l.id)] === true).length, of: limbs.length };
}

export function beaconsDown(content: Content, state: GameState, encounter: string): { down: number; of: number } {
  const def = encounterDef(content, state, encounter);
  const beacons = def?.pacify?.beacons ?? [];
  return { down: beacons.filter((b) => state.flags[beaconFlag(encounter, b.id)] === true).length, of: beacons.length };
}

export function nodulesScanned(content: Content, state: GameState, encounter: string): { scanned: number; of: number } {
  const def = encounterDef(content, state, encounter);
  const nodules = def?.pacify?.nodules ?? [];
  return { scanned: nodules.filter((n) => state.flags[noduleFlag(encounter, n.id)] === true).length, of: nodules.length };
}

/** The enemy definition an encounter id fights: from its post while armed. */
function encounterDef(content: Content, state: GameState, encounter: string): EnemyDef | null {
  const post = state.encounter.scripted.find((e) => e.id === encounter);
  const lead = state.encounter.enemy?.encounter === encounter ? state.encounter.enemy : null;
  const id = lead?.def ?? post?.enemy;
  return id === undefined ? null : (content.enemies.get(id) ?? null);
}

/** Put the boss's standing limbs and beacons into the wing (as it engages; again when a fight resumes). */
export function launchParts(content: Content, state: GameState, def: EnemyDef, boss: EnemyState, events: GameEvent[]): GameState {
  const encounter = boss.encounter;
  if (encounter === null || (def.parts === null && def.pacify === null)) return state;
  const post = state.encounter.scripted.find((e) => e.id === encounter);
  let s = state;
  const add = (enemyId: string, group: string, x: number, y: number, heading: number): void => {
    if (s.encounter.wing.length >= MAX_WING || s.encounter.wing.some((e) => e.group === group)) return;
    const part = content.enemies.get(enemyId)!;
    const e: EnemyState = { ...freshEnemy(part, `enemy.instance.${s.encounter.nextEnemy}`, x, y, heading, null, group, null), mode: 'idle' };
    events.push({ type: 'EnemySpawned', enemy: e.id, def: part.id });
    s = { ...s, encounter: { ...s.encounter, wing: [...s.encounter.wing, e], nextEnemy: s.encounter.nextEnemy + 1 } };
  };
  for (const limb of def.parts?.limbs ?? []) {
    if (s.flags[limbFlag(encounter, limb.id)]) continue;
    const at = bodyPoint(boss.x, boss.y, boss.heading, limb.x, limb.y);
    add(def.parts!.enemy, partGroup('limb', boss.id, limb.id), at.x, at.y, boss.heading);
  }
  for (const b of def.pacify?.beacons ?? []) {
    if (s.flags[beaconFlag(encounter, b.id)] || post === undefined) continue;
    add(def.pacify!.beacon, partGroup('beacon', boss.id, b.id), post.x + b.x, post.y + b.y, 0);
  }
  return s;
}

/** Where a part sits this tick: a limb on the body, a beacon at its place in the arena. Null when the boss is gone. */
export function partPlace(content: Content, state: GameState, enemy: EnemyState): { x: number; y: number; heading: number } | null {
  const p = partOf(enemy.group);
  const boss = state.encounter.enemy;
  if (p === null || boss === null || boss.id !== p.boss) return null;
  const def = content.enemies.get(boss.def)!;
  if (p.kind === 'limb') {
    const limb = def.parts?.limbs.find((l) => l.id === p.part);
    if (!limb) return null;
    return { ...bodyPoint(boss.x, boss.y, boss.heading, limb.x, limb.y), heading: boss.heading };
  }
  const post = state.encounter.scripted.find((e) => e.id === boss.encounter);
  const b = def.pacify?.beacons.find((x) => x.id === p.part);
  return post && b ? { x: post.x + b.x, y: post.y + b.y, heading: enemy.heading } : { x: enemy.x, y: enemy.y, heading: enemy.heading };
}

/** The limb guns aimed at the core strike: the standing limb nearest the ship. */
export function guardingLimb(state: GameState, boss: string): EnemyState | null {
  let best: EnemyState | null = null;
  let bestD = Infinity;
  for (const l of limbsOut(state, boss)) {
    const d = Math.hypot(l.x - state.ship.x, l.y - state.ship.y);
    if (d < bestD) {
      best = l;
      bestD = d;
    }
  }
  return best;
}

/** The player's guns are on this hostile: it is selected, or it is the limb that guards a selected core. */
export function aimedAt(state: GameState, enemy: EnemyState): boolean {
  if (state.target === enemy.id) return true;
  const p = partOf(enemy.group);
  return p !== null && p.kind === 'limb' && state.target === p.boss && guardingLimb(state, p.boss)?.id === enemy.id;
}

/** Limbs still stand between the guns and this core. */
export function coreGuarded(def: EnemyDef, state: GameState, boss: EnemyState): boolean {
  return def.parts !== null && limbsOut(state, boss.id).length > 0;
}

/** How dangerous it is now, permille: 1000 plus `agitationPermille` for each beacon still standing. */
export function agitationPermille(content: Content, state: GameState, def: EnemyDef, boss: EnemyState): number {
  if (def.pacify === null || boss.encounter === null) return 1000;
  const { down, of } = beaconsDown(content, state, boss.encounter);
  return 1000 + def.pacify.agitationPermille * (of - down);
}

/** A part fell (a limb broken, a beacon down): its flag and its event. */
export function partDown(content: Content, state: GameState, enemy: EnemyState, events: GameEvent[]): GameState {
  const p = partOf(enemy.group);
  const boss = p === null ? null : state.encounter.enemy?.id === p.boss ? state.encounter.enemy : null;
  if (p === null || boss === null || boss.encounter === null) return state;
  const encounter = boss.encounter;
  const flag = p.kind === 'limb' ? limbFlag(encounter, p.part) : beaconFlag(encounter, p.part);
  if (state.flags[flag]) return state;
  const s: GameState = { ...state, flags: { ...state.flags, [flag]: true } };
  if (p.kind === 'limb') {
    const n = limbsBroken(content, s, encounter);
    events.push({ type: 'LimbBroken', encounter, limb: p.part, broken: n.broken, of: n.of });
  } else {
    const n = beaconsDown(content, s, encounter);
    events.push({ type: 'BeaconDown', encounter, beacon: p.part, down: n.down, of: n.of });
  }
  return s;
}

/** A nodule target in this sector: where it is on the body now and whether it has been read. */
export function noduleAt(content: Content, state: GameState, target: string): { x: number; y: number; known: boolean; encounter: string; nodule: string; name: string } | null {
  const boss = state.encounter.enemy;
  if (boss === null || boss.encounter === null || !target.startsWith(`${boss.encounter}.nodule.`)) return null;
  const def = content.enemies.get(boss.def)!;
  const id = target.slice(`${boss.encounter}.nodule.`.length);
  const n = def.pacify?.nodules.find((x) => x.id === id);
  if (!n) return null;
  const at = bodyPoint(boss.x, boss.y, boss.heading, n.x, n.y);
  return { ...at, known: state.flags[noduleFlag(boss.encounter, n.id)] === true, encounter: boss.encounter, nodule: n.id, name: n.name };
}

/**
 * A nodule target's resonance: it rings only while its creature charges (the telegraph), and a scan needs
 * `resonanceSeconds` of ringing. Null for any other target. Shared by the scanner and the HUD.
 */
export function noduleResonance(content: Content, state: GameState, target: string): { ringing: boolean; ticks: number } | null {
  if (noduleAt(content, state, target) === null) return null;
  const boss = state.encounter.enemy!;
  const def = content.enemies.get(boss.def)!;
  const ringing = state.tick >= boss.regroupUntilTick && boss.mode === 'attack' && boss.cycle < (bossPhaseRhythm(def, boss)?.charge ?? 0) && state.tick >= boss.disabledUntilTick;
  return { ringing, ticks: def.pacify!.resonanceSeconds * SIM_HZ };
}

const bossPhaseRhythm = (def: EnemyDef, boss: EnemyState): { charge: number } | null => def.boss?.phases[Math.min(boss.phase, def.boss.phases.length - 1)]?.rhythm ?? null;

/** Nodule targets of the boss fighting now (for selection, taps and markers). */
export function nodulesHere(content: Content, state: GameState): { id: string; x: number; y: number; known: boolean; name: string }[] {
  const boss = state.encounter.enemy;
  if (boss === null || boss.encounter === null) return [];
  const def = content.enemies.get(boss.def)!;
  return (def.pacify?.nodules ?? []).map((n) => {
    const at = noduleAt(content, state, noduleTarget(boss.encounter!, n.id))!;
    return { id: noduleTarget(boss.encounter!, n.id), x: at.x, y: at.y, known: at.known, name: n.name };
  });
}

/** A nodule read by a deep scan: its flag and its event. */
export function scanNodule(content: Content, state: GameState, encounter: string, nodule: string, events: GameEvent[]): GameState {
  const flag = noduleFlag(encounter, nodule);
  if (state.flags[flag]) return state;
  const s: GameState = { ...state, flags: { ...state.flags, [flag]: true } };
  const n = nodulesScanned(content, s, encounter);
  events.push({ type: 'NoduleScanned', encounter, nodule, scanned: n.scanned, of: n.of });
  return s;
}

/** What the pacify route still needs for the boss fighting now, or null when it has none. */
export function pacifyProgress(content: Content, state: GameState, boss: EnemyState): { nodules: number; nodulesOf: number; beacons: number; beaconsOf: number; text: string } | null {
  const def = content.enemies.get(boss.def)!;
  if (def.pacify === null || boss.encounter === null) return null;
  const n = nodulesScanned(content, state, boss.encounter);
  const b = beaconsDown(content, state, boss.encounter);
  return { nodules: n.scanned, nodulesOf: n.of, beacons: b.down, beaconsOf: b.of, text: def.pacify.text };
}

/**
 * Per tick, after the scanner: once every nodule of the boss fighting now is read and every beacon is down, it calms.
 * The encounter ends `pacified` (it is not a win over it, and its spoils are not taken: the reward is), its parts
 * leave, and the reward is recovered.
 */
export function stepPacify(content: Content, state: GameState, events: GameEvent[]): GameState {
  const boss = state.encounter.enemy;
  if (boss === null || boss.encounter === null) return state;
  const def = content.enemies.get(boss.def)!;
  const p = pacifyProgress(content, state, boss);
  if (p === null || p.nodules < p.nodulesOf || p.beacons < p.beaconsOf) return state;
  let s = standDown(state, boss.encounter, events, 'pacified');
  s = withdrawGroup(s, (g) => partOf(g)?.boss === boss.id, events);
  return takeSpoils(content, s, boss.id, def.pacify!.reward, events);
}
