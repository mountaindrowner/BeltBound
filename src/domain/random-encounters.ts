import { SIM_HZ } from './clock.ts';
import { addUnits } from './colony.ts';
import { takeSelection } from './combat.ts';
import type { Content, RandomEncounterDef, RandomLineupDef, SectorDef } from './content-types.ts';
import { edgeZone } from './edge.ts';
import { encounterWeightPermille } from './endings.ts';
import { LEASH_MARGIN } from './encounters.ts';
import { groupKey, isRandomGroup, launchWing } from './hostiles.ts';
import { campaignChapter } from './missions.ts';
import { SeededRandom } from './random.ts';
import { scenarioActiveHere } from './scenarios.ts';
import { portsOf } from './sanctum.ts';
import { cargoUsed, MAX_CREDITS, type EnemyState, type GameEvent, type GameState } from './state.ts';
import { shipStats } from './stats.ts';

/**
 * Random encounters (M6-WORLD-02; owner, 2026-11-30: "random encounters now and then, matched to the area and the
 * player's strength"). Pure, and derived: nothing new is saved for the schedule.
 *
 * - **When.** Time is cut into windows of `windowSeconds`. Each window rolls, from the game's seed (`state.rng`, fixed
 *   at the new game) and its index, whether it holds an encounter and at which tick. A window whose previous window
 *   rolled one stays quiet: that is the cooldown, so encounters are at least half a window apart and at most one in
 *   two windows. The first window is always quiet.
 * - **What.** At that tick, the sector the player is in picks an entry by weight (content/random-encounters.json:
 *   the systems it belongs to, frontier sectors only or not). The player's strength (hull class, guns, chapter)
 *   picks the hostile lineup: the strongest one that fits. Nothing fits, nothing comes.
 * - **Hostiles only while raids are on** (`encounter.nextSpawnTick` set: from the first claim, or a mission calling
 *   raids in): a pilot with nothing worth raiding meets finds, not raiders.
 * - **Never** before the onboarding is over or during its replay, docked, in a fight, during a set piece in this
 *   sector, within reach of an armed scripted post, near a station, or out in the wilds band. A hostile encounter
 *   happens on its tick or not at all.
 * - **Hostiles** are an ordinary raid out of schedule: the lineup's first ship takes the lead slot, marked with the
 *   group `random:<entry>:<window>:<lineup>`, the rest fly as its escorts (and leave when it is gone). The lead is
 *   fought, boarded, bountied and counted for contracts like any raider; when it goes down to a kill or is captured,
 *   the lineup's reward is paid on top, once (that group never comes back). It leaves like any raider (a jump, a
 *   tow, the station's guns), and the raid schedule carries on from then as after any raid.
 * - **A salvage find** drifts at a point of the sector picked from the seed for its window's `findSeconds`. Flying
 *   into it takes it aboard (hold first, the rest paid at reference price); the one flag `random.found.<window>`
 *   remembers that, and replaces the previous one, so the flags never grow.
 * - **Machines** (M8-ENGINE) are a hostile kind like raiders, sending old Meridian constructs. **A checkpoint** sends
 *   nobody hostile and leaves nothing to take: it is announced to a pilot out in space (not in a fight) and that is all.
 * - **Gated and weighted by the story** (M8-ENGINE): an entry with `requires` can happen only while its flag is set, and
 *   the campaign's ending scales the weights (src/domain/endings.ts `encounterWeightPermille`; with no ending, none).
 */

/** FNV-1a over the text: a stable seed that does not touch any random stream the game keeps. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

const seedOf = (state: Pick<GameState, 'rng'>): string => state.rng.join('.');
const windowTicks = (content: Content): number => content.randomEncounters.windowSeconds * SIM_HZ;
export const FOUND_PREFIX = 'random.found.';

export function windowOf(content: Content, tick: number): number {
  return Math.floor(tick / windowTicks(content));
}

const ROLLS = new Map<string, { readonly fires: boolean; readonly at: number }>();

/** Whether window `k` rolls an encounter, and its tick inside the window (a fifth to four fifths of the way in). */
function rolled(content: Content, seed: string, k: number): { readonly fires: boolean; readonly at: number } {
  const w = windowTicks(content);
  const key = `${seed}|${k}|${w}|${content.randomEncounters.chancePermille}`;
  const known = ROLLS.get(key);
  if (known !== undefined) return known;
  const rng = new SeededRandom(hash(`${seed}|window|${k}`));
  const fires = rng.nextInt(1000) < content.randomEncounters.chancePermille;
  const roll = { fires, at: k * w + Math.floor(w / 5) + rng.nextInt(Math.max(1, Math.floor((w * 3) / 5))) };
  // A small memo (the same few windows are asked about every tick); it only saves work, never changes an answer.
  if (ROLLS.size >= 64) ROLLS.clear();
  ROLLS.set(key, roll);
  return roll;
}

/** The tick window `k` holds an encounter at, or null (no roll, the cooldown after the window before, or window 0). */
export function scheduledTick(content: Content, state: Pick<GameState, 'rng'>, k: number): number | null {
  if (k < 1 || content.randomEncounters.encounters.size === 0) return null;
  const seed = seedOf(state);
  const here = rolled(content, seed, k);
  return here.fires && !rolled(content, seed, k - 1).fires ? here.at : null;
}

/** The entries that can happen in this sector now (an entry that `requires` a flag only while it is set). */
export function entriesFor(content: Content, sector: SectorDef, state: Pick<GameState, 'flags'>): RandomEncounterDef[] {
  return [...content.randomEncounters.encounters.values()].filter((e) => e.systems.includes(sector.system) && (!e.frontierOnly || portsOf(sector).length === 0) && (e.requires === null || state.flags[e.requires] === true));
}

/** An entry's weight now: its listed weight scaled by the ending (at least 1; with no ending, exactly the listed weight). */
export function entryWeight(state: Pick<GameState, 'flags'>, entry: RandomEncounterDef): number {
  const permille = encounterWeightPermille(state, entry);
  return permille === 1000 ? entry.weight : Math.max(1, Math.floor((entry.weight * permille) / 1000));
}

/** Window `k`'s entry in this sector, by weight, from the seed. */
export function entryFor(content: Content, state: Pick<GameState, 'rng' | 'flags'>, k: number, sector: SectorDef): RandomEncounterDef | null {
  const list = entriesFor(content, sector, state);
  if (list.length === 0) return null;
  const rng = new SeededRandom(hash(`${seedOf(state)}|entry|${k}|${sector.id}`));
  const weights = list.map((e) => entryWeight(state, e));
  let roll = rng.nextInt(weights.reduce((n, w) => n + w, 0));
  for (let i = 0; i < list.length; i++) {
    if (roll < weights[i]!) return list[i]!;
    roll -= weights[i]!;
  }
  return list[0]!;
}

/** The player's strength: points for the hull class, the guns (nominal damage per second) and the chapter; the tier from the points. */
export function playerStrength(content: Content, state: GameState): { readonly score: number; readonly tier: number } {
  const def = content.randomEncounters.strength;
  const stats = shipStats(content, state);
  const score = def.classPoints[stats.hullClass] + Math.min(def.maxDpsPoints, Math.floor(stats.weaponDps / def.dpsPerPoint)) + Math.floor((campaignChapter(content, state) - 1) / def.chaptersPerPoint);
  return { score, tier: 1 + def.tierFrom.filter((t) => score >= t).length };
}

/** The strongest lineup a player of this tier meets, or null when the entry has nothing for them. */
export function lineupFor(entry: RandomEncounterDef, tier: number): RandomLineupDef | null {
  let best: RandomLineupDef | null = null;
  for (const l of entry.lineups) if (l.minTier <= tier) best = l;
  return best;
}

export type QuietReason = 'tutorial' | 'docked' | 'no-raids' | 'dialogue' | 'busy' | 'set-piece' | 'scripted' | 'station' | 'wilds';

/** Why nothing hostile may start now, or null when one may. */
export function hostileQuietReason(content: Content, state: GameState): QuietReason | null {
  if (state.tutorial.step < content.tutorialSteps.length - 1 || state.tutorial.replay !== null) return 'tutorial';
  if (state.dockedAt !== null) return 'docked';
  if (state.dialogue !== null) return 'dialogue';
  // Hostiles ride on the raid schedule: none until raids are on (the first claim, or a mission calling them in).
  if (state.encounter.nextSpawnTick === null && state.encounter.enemy === null) return 'no-raids';
  if (state.encounter.enemy !== null || state.encounter.wing.length > 0 || state.boarding !== null || state.edgeRecall !== null) return 'busy';
  if (scenarioActiveHere(content, state)) return 'set-piece';
  const reach = content.randomEncounters.spawnDistance + LEASH_MARGIN;
  if (state.encounter.scripted.some((e) => e.sector === state.sectorId && Math.hypot(state.ship.x - e.x, state.ship.y - e.y) <= e.radius + reach)) return 'scripted';
  const sector = content.sectors.get(state.sectorId)!;
  const clear = content.randomEncounters.stationClearance;
  if (sector.stations.some((s) => Math.hypot(s.x - state.ship.x, s.y - state.ship.y) < clear)) return 'station';
  if (edgeZone(sector, state.ship.x, state.ship.y) !== 'net') return 'wilds';
  return null;
}

/** A salvage find adrift now in the player's sector, where it is and until when; null if there is none (or it was taken). */
export function activeFind(content: Content, state: GameState): { readonly entry: RandomEncounterDef; readonly window: number; readonly x: number; readonly y: number; readonly untilTick: number } | null {
  const rules = content.randomEncounters;
  const k = windowOf(content, state.tick);
  // A find can outlast its window by a little: look at this window and the one before.
  for (const w of [k, k - 1]) {
    const at = scheduledTick(content, state, w);
    if (at === null || state.tick < at || state.tick >= at + rules.findSeconds * SIM_HZ) continue;
    if (state.tutorial.step < content.tutorialSteps.length - 1 || state.flags[`${FOUND_PREFIX}${w}`]) return null;
    const sector = content.sectors.get(state.sectorId)!;
    const entry = entryFor(content, state, w, sector);
    if (entry?.kind !== 'salvage') return null;
    const place = findPlace(content, state, w, sector);
    return place === null ? null : { entry, window: w, ...place, untilTick: at + rules.findSeconds * SIM_HZ };
  }
  return null;
}

/** Where window `w`'s find drifts in this sector: inside the beacon net, clear of stations and gates, from the seed. */
function findPlace(content: Content, state: GameState, w: number, sector: SectorDef): { x: number; y: number } | null {
  const rng = new SeededRandom(hash(`${seedOf(state)}|find|${w}|${sector.id}`));
  const margin = 400;
  for (let i = 0; i < 24; i++) {
    const x = Math.round((rng.nextFloat() * 2 - 1) * Math.max(0, sector.halfWidth - margin)) + 0;
    const y = Math.round((rng.nextFloat() * 2 - 1) * Math.max(0, sector.halfHeight - margin)) + 0;
    if (sector.stations.some((s) => Math.hypot(s.x - x, s.y - y) < content.randomEncounters.stationClearance)) continue;
    if (sector.gates.some((g) => Math.hypot(g.x - x, g.y - y) < 300)) continue;
    return { x, y };
  }
  return null;
}

/** The commonest field resource of the sector (what a find carries), or null for a sector with no field. */
function fieldResource(sector: SectorDef): string | null {
  let best: { resource: string; weight: number } | null = null;
  for (const r of sector.field.resources) if (best === null || r.weight > best.weight) best = r;
  return best?.resource ?? null;
}

/** The entry, window and lineup a random group belongs to (`random:<entry>:<window>:<lineup>`), or null. */
export function randomGroupOf(group: string | null): { readonly entry: string; readonly window: number; readonly lineup: number } | null {
  if (!isRandomGroup(group)) return null;
  const parts = group!.slice('random:'.length).split(':');
  if (parts.length !== 3) return null;
  const [entry, window, lineup] = [parts[0]!, Number(parts[1]), Number(parts[2])];
  return Number.isSafeInteger(window) && window >= 0 && Number.isSafeInteger(lineup) && lineup >= 0 ? { entry, window, lineup } : null;
}

/** A saved random group is one content can still send: its entry and lineup exist and the lineup has this ship in it. */
export function randomGroupBelongs(content: Content, group: string, def: string): boolean {
  const ref = randomGroupOf(group);
  const entry = ref === null ? undefined : content.randomEncounters.encounters.get(ref.entry);
  return entry !== undefined && entry.kind !== 'salvage' && entry.lineups[ref!.lineup]?.enemies.includes(def) === true;
}

/**
 * One tick, after combat: pay for a random group cleared this tick with a kill; start this window's encounter if this
 * is its tick and the moment allows; take a find aboard if the ship has flown into it. `wingBefore` is the wing as
 * it was before combat this tick.
 */
export function stepRandomEncounters(content: Content, state: GameState, leadBefore: EnemyState | null, events: GameEvent[], from: number): GameState {
  if (content.randomEncounters.encounters.size === 0) return state;
  let s = state;

  // Cleared: the random lead of before this tick's fight went down to a kill or was captured this tick.
  const ref = leadBefore === null ? null : randomGroupOf(leadBefore.group);
  if (ref !== null && s.encounter.enemy?.id !== leadBefore!.id) {
    const entry = content.randomEncounters.encounters.get(ref.entry);
    const beaten = events.slice(from).some((e) => (e.type === 'EnemyDestroyed' || e.type === 'ShipCaptured') && e.enemy === leadBefore!.id);
    if (entry && beaten) {
      const credits = Math.min(MAX_CREDITS - s.credits, entry.lineups[ref.lineup]?.reward ?? 0);
      if (credits > 0) s = { ...s, credits: s.credits + credits };
      events.push({ type: 'RandomEncounterCleared', encounter: entry.id, credits });
    }
  }

  const k = windowOf(content, s.tick);
  if (scheduledTick(content, s, k) === s.tick) s = startEncounter(content, s, k, events);

  // A find flown into.
  const find = activeFind(content, s);
  if (find !== null && s.dockedAt === null && Math.hypot(s.ship.x - find.x, s.ship.y - find.y) <= content.randomEncounters.pickupRadius) {
    const sector = content.sectors.get(s.sectorId)!;
    const resource = fieldResource(sector);
    const units = resource === null ? 0 : find.entry.find!.fieldUnits;
    const room = Math.max(0, shipStats(content, s).cargoCapacity - cargoUsed(s.cargo));
    const held = Math.min(room, units);
    const paid = resource === null ? 0 : (units - held) * (content.resources.get(resource)?.referencePrice ?? 0);
    const credits = Math.min(MAX_CREDITS - s.credits, find.entry.find!.credits + paid);
    const flags: Record<string, true> = Object.fromEntries(Object.entries(s.flags).filter(([key]) => !key.startsWith(FOUND_PREFIX)));
    flags[`${FOUND_PREFIX}${find.window}`] = true;
    s = { ...s, flags, credits: s.credits + credits, ...(held > 0 ? { cargo: addUnits(s.cargo, { [resource!]: held }, 1) } : {}) };
    events.push({ type: 'RandomFindTaken', encounter: find.entry.id, credits, cargo: held > 0 ? { [resource!]: held } : {} });
  }
  return s;
}

function startEncounter(content: Content, state: GameState, k: number, events: GameEvent[]): GameState {
  const sector = content.sectors.get(state.sectorId)!;
  const entry = entryFor(content, state, k, sector);
  if (entry === null) return state;
  const tier = playerStrength(content, state).tier;
  if (entry.kind === 'salvage') {
    // The find drifts whatever the player is doing; it is announced to a pilot out in space after the onboarding.
    const find = activeFind(content, state);
    if (find === null || state.dockedAt !== null) return state;
    events.push({ type: 'RandomEncounter', encounter: entry.id, kind: entry.kind, tier, x: find.x, y: find.y });
    return state;
  }
  if (entry.kind === 'checkpoint') {
    // A coalition checkpoint hails a pilot out in space after the onboarding, not in a fight or a conversation; nothing else happens.
    const quiet = hostileQuietReason(content, state);
    if (quiet === 'tutorial' || quiet === 'docked' || quiet === 'dialogue' || quiet === 'busy') return state;
    events.push({ type: 'RandomEncounter', encounter: entry.id, kind: entry.kind, tier, x: Math.round(state.ship.x), y: Math.round(state.ship.y) });
    return state;
  }
  if (hostileQuietReason(content, state) !== null) return state;
  const lineup = lineupFor(entry, tier);
  if (lineup === null) return state;
  const index = entry.lineups.indexOf(lineup);
  // In from the side away from the nearest station (or the sector's middle), fanned out, so the way home is behind the player.
  const home = sector.stations.reduce<{ x: number; y: number } | null>((best, st) => (best === null || Math.hypot(st.x - state.ship.x, st.y - state.ship.y) < Math.hypot(best.x - state.ship.x, best.y - state.ship.y) ? st : best), null) ?? { x: 0, y: 0 };
  let dx = state.ship.x - home.x;
  let dy = state.ship.y - home.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) {
    dx = 0;
    dy = -1;
  } else {
    dx /= len;
    dy /= len;
  }
  const base = Math.atan2(dy, dx);
  const d = content.randomEncounters.spawnDistance;
  const place = (i: number): { x: number; y: number } => {
    const a = base + (i - (lineup.enemies.length - 1) / 2) * 0.35;
    return { x: state.ship.x + Math.cos(a) * d, y: state.ship.y + Math.sin(a) * d };
  };
  // The lead is placed as a wing ship is (clear of rocks, inside the sector), then takes the lead slot.
  const at0 = place(0);
  let s = launchWing(content, state, lineup.enemies[0]!, at0.x, at0.y, groupKey('random', `${entry.id}:${k}:${index}`), null, events);
  const lead = s.encounter.wing.at(-1);
  if (lead === undefined || lead.id !== `enemy.instance.${state.encounter.nextEnemy}`) return state;
  s = { ...s, encounter: { ...s.encounter, enemy: lead, wing: s.encounter.wing.slice(0, -1) } };
  for (let i = 1; i < lineup.enemies.length; i++) {
    const p = place(i);
    s = launchWing(content, s, lineup.enemies[i]!, p.x, p.y, groupKey('escort', lead.id), null, events);
  }
  // The trader in trouble has run most of the way to the player, a little to one side, its raiders behind it (drawn by
  // the renderer; it takes no part in the fight).
  const at = entry.kind === 'distress' ? { x: Math.round(state.ship.x + dx * d * 0.33 - dy * 30), y: Math.round(state.ship.y + dy * d * 0.33 + dx * 30) } : { x: Math.round(lead.x), y: Math.round(lead.y) };
  events.push({ type: 'RandomEncounter', encounter: entry.id, kind: entry.kind, tier, x: at.x, y: at.y });
  return takeSelection(s, lead, events);
}
