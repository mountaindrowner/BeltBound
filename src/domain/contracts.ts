import { SIM_HZ } from './clock.ts';
import type { Content, ContractTemplateDef, Range, StationDef } from './content-types.ts';
import { contractPayPermille } from './endings.ts';
import { SeededRandom } from './random.ts';
import { boardBonus } from './reputation.ts';
import type { ContractBoardState, ContractState, ContractTerms, GameEvent, GameState } from './state.ts';
import { landmarkShown } from './world.ts';

/**
 * Repeatable contracts (masterplan v1.0 "Repeatable contract system"). Each
 * station with a board shows a few offers made from parameterised templates.
 * Offers are deterministic: offer N at a station always has the same terms,
 * so reloading or re-docking cannot reroll a better job. Holes left by taken
 * or declined offers refill after two of them; the whole board refreshes when
 * the player returns after 10 active minutes away. Accepted contracts never
 * expire. Pay scales with reference value (deliveries), danger (bounties) or
 * distance (surveys); delivered goods come out of the hold, so they cannot
 * also be sold.
 */

export const MAX_ACCEPTED = 3;
export const BOARD_REFRESH_TICKS = 10 * 60 * SIM_HZ;
const REFILL_AFTER = 2;
/** Reputation lost for walking away from an accepted contract (the stated cost). */
export const ABANDON_REPUTATION = -2;

function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

const pick = (rng: SeededRandom, [min, max]: Range): number => min + rng.nextInt(max - min + 1);
const roundTo = (n: number, step: number): number => Math.max(step, Math.round(n / step) * step);

/** The station a contract board belongs to, if the player is docked at one. */
export function dockedBoardStation(content: Content, state: GameState): StationDef | null {
  if (state.dockedAt === null) return null;
  const station = content.sectors.get(state.sectorId)?.stations.find((s) => s.id === state.dockedAt);
  return station?.contracts ? station : null;
}

function sameJob(a: ContractTerms, b: ContractTerms): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'deliver' && b.kind === 'deliver') return a.resource === b.resource;
  if (a.kind === 'bounty' && b.kind === 'bounty') return a.sector === b.sector;
  if (a.kind === 'survey' && b.kind === 'survey') return a.landmark === b.landmark;
  return false;
}

/**
 * Terms for one offer, or null if this template has nothing sensible to offer right now (or is not offered: its
 * `requires` flag is unset). The pay is the ending's share of the terms' (src/domain/endings.ts `contractPayPermille`),
 * fixed when the offer is made: an offer already on a board keeps its terms.
 */
function makeTerms(content: Content, state: GameState, station: StationDef, template: ContractTemplateDef, rng: SeededRandom, taken: readonly ContractTerms[]): { terms: ContractTerms; reward: number } | null {
  if (template.requires !== null && state.flags[template.requires] !== true) return null;
  const made = baseTerms(content, state, station, template, rng, taken);
  const pay = contractPayPermille(state);
  return made === null || pay === 1000 ? made : { terms: made.terms, reward: roundTo((made.reward * pay) / 1000, 10) };
}

function baseTerms(content: Content, state: GameState, station: StationDef, template: ContractTemplateDef, rng: SeededRandom, taken: readonly ContractTerms[]): { terms: ContractTerms; reward: number } | null {
  const home = [...content.sectors.values()].find((s) => s.stations.some((st) => st.id === station.id))!;
  const systemSectors = content.systems.get(home.system)?.sectors.map((x) => content.sectors.get(x.sector)!) ?? [home];
  if (template.kind === 'deliver') {
    const options = template.resources.filter((r) => !taken.some((t) => t.kind === 'deliver' && t.resource === r));
    if (options.length === 0) return null;
    const resource = options[rng.nextInt(options.length)]!;
    const units = roundTo(pick(rng, template.units), 2);
    const value = units * content.resources.get(resource)!.referencePrice;
    return { terms: { kind: 'deliver', resource, units }, reward: roundTo((value * pick(rng, template.payPermille)) / 1000, 10) };
  }
  if (template.kind === 'bounty') {
    // A station posts bounties only on raiders that are not its own owners' ships (Helix does not pay for Helix patrols).
    const options = systemSectors.filter((s) => s.threat !== null && s.threat.enemies.some((e) => bountyCounts(template, station.faction, content.enemies.get(e)?.faction ?? null)) && !taken.some((t) => t.kind === 'bounty' && t.sector === s.id));
    if (options.length === 0) return null;
    const sector = options[rng.nextInt(options.length)]!;
    const count = pick(rng, template.count);
    return { terms: { kind: 'bounty', sector: sector.id, count }, reward: roundTo(count * pick(rng, template.payPerTarget), 10) };
  }
  // Survey: only places the player has not charted, so the job is real work.
  const options = systemSectors.flatMap((s) => s.landmarks.filter((l) => landmarkShown(l, state)).map((l) => ({ sector: s.id, landmark: l.id }))).filter((o) => !state.flags[`seen.${o.landmark}`] && !taken.some((t) => t.kind === 'survey' && t.landmark === o.landmark));
  if (options.length === 0) return null;
  const o = options[rng.nextInt(options.length)]!;
  // Further sectors pay more.
  const away = o.sector === home.id ? 0 : 120;
  return { terms: { kind: 'survey', sector: o.sector, landmark: o.landmark }, reward: roundTo(pick(rng, template.pay) + away, 10) };
}

/** Whether a ship of `faction` counts toward this bounty: one of its listed targets, or (none listed) anyone but the issuer's own. */
export function bountyCounts(template: ContractTemplateDef & { kind: 'bounty' }, issuer: string | null, faction: string | null): boolean {
  if (faction === null) return true;
  return template.targets.length > 0 ? template.targets.includes(faction) : faction !== issuer;
}

/** Fill a board up to its size with fresh offers, drawing serials in order. */
function fill(content: Content, state: GameState, station: StationDef, offers: readonly ContractState[], serial: number): { offers: ContractState[]; serial: number } {
  const board = station.contracts!;
  const size = board.size + boardBonus(state, station);
  const out = [...offers];
  let next = serial;
  // A bounded number of draws, so a board with nothing to offer cannot loop.
  for (let tries = 0; out.length < size && tries < size * 6; tries++) {
    const n = next++;
    const rng = new SeededRandom(hash(`${station.id}#${n}`));
    const template = content.contractTemplates.get(board.templates[rng.nextInt(board.templates.length)]!)!;
    const taken = [...out, ...state.contracts.accepted].map((c) => c.terms);
    const made = makeTerms(content, state, station, template, rng, taken);
    if (!made || taken.some((t) => sameJob(t, made.terms))) continue;
    out.push({ id: `contract.offer.${n}`, template: template.id, station: station.id, terms: made.terms, reward: made.reward, reputation: template.reputation, progress: 0 });
  }
  return { offers: out, serial: next };
}

/** On docking: create the board on first visit, or refresh it after 10 active minutes away. */
export function refreshBoardOnDock(content: Content, state: GameState, station: StationDef): GameState {
  if (!station.contracts) return state;
  const board = state.contracts.boards[station.id];
  if (board && (board.leftTick === null || state.tick - board.leftTick < BOARD_REFRESH_TICKS)) return withBoard(state, station.id, { ...board, leftTick: null });
  const filled = fill(content, state, station, [], state.contracts.nextSerial);
  const next = withBoard(state, station.id, { offers: filled.offers, turnover: 0, leftTick: null });
  return { ...next, contracts: { ...next.contracts, nextSerial: filled.serial } };
}

export function markBoardLeft(state: GameState, stationId: string): GameState {
  const board = state.contracts.boards[stationId];
  return board ? withBoard(state, stationId, { ...board, leftTick: state.tick }) : state;
}

function withBoard(state: GameState, stationId: string, board: ContractBoardState): GameState {
  return { ...state, contracts: { ...state.contracts, boards: { ...state.contracts.boards, [stationId]: board } } };
}

/** An offer left the board (taken, declined or completed): count it, and refill holes after two. */
export function turnOver(content: Content, state: GameState, station: StationDef): GameState {
  const board = state.contracts.boards[station.id];
  if (!board) return state;
  const turnover = board.turnover + 1;
  if (turnover < REFILL_AFTER) return withBoard(state, station.id, { ...board, turnover });
  const filled = fill(content, state, station, board.offers, state.contracts.nextSerial);
  const next = withBoard(state, station.id, { ...board, offers: filled.offers, turnover: 0 });
  return { ...next, contracts: { ...next.contracts, nextSerial: filled.serial } };
}

/** Whether an accepted contract can be handed in now, and if not, why. */
export function completionBlocker(content: Content, state: GameState, contract: ContractState): string | null {
  const t = contract.terms;
  if (t.kind === 'deliver') {
    const have = state.cargo[t.resource] ?? 0;
    if (have < t.units) return `Bring ${t.units - have} more ${content.resources.get(t.resource)!.name.toLowerCase()}`;
  } else if (t.kind === 'bounty') {
    if (contract.progress < t.count) return `${t.count - contract.progress} more raider${t.count - contract.progress === 1 ? '' : 's'} in ${content.sectors.get(t.sector)!.name}`;
  } else if (!state.flags[`seen.${t.landmark}`]) {
    return `Chart it: fly within scanner range in ${content.sectors.get(t.sector)!.name}`;
  }
  if (state.dockedAt !== contract.station) return 'Hand in at the station that issued it';
  return null;
}

/** Per tick: raiders destroyed or taken count toward bounties in that sector. */
/**
 * Count this tick's kills and captures toward accepted bounties in this sector. `faction` is the faction
 * of the ship they happened to (there is one enemy slot); a bounty never counts its own issuer's ships.
 */
export function stepContracts(content: Content, state: GameState, events: readonly GameEvent[], faction: string | null = null): GameState {
  const kills = events.filter((e) => e.type === 'EnemyDestroyed' || e.type === 'ShipCaptured' || e.type === 'EnemySurrendered').length;
  if (kills === 0 || state.contracts.accepted.length === 0) return state;
  let changed = false;
  const issuer = (station: string): string | null => {
    for (const s of content.sectors.values()) for (const st of s.stations) if (st.id === station) return st.faction;
    return null;
  };
  const accepted = state.contracts.accepted.map((c) => {
    if (c.terms.kind !== 'bounty' || c.terms.sector !== state.sectorId || c.progress >= c.terms.count) return c;
    const template = content.contractTemplates.get(c.template);
    if (faction !== null && template?.kind === 'bounty' && !bountyCounts(template, issuer(c.station), faction)) return c;
    changed = true;
    return { ...c, progress: Math.min(c.terms.count, c.progress + kills) };
  });
  return changed ? { ...state, contracts: { ...state.contracts, accepted } } : state;
}
