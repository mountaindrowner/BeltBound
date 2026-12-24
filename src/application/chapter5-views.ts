import { SIM_HZ } from '../domain/clock.ts';
import { bandAt, bandAxes, bandStatus, bandsIn } from '../domain/bands.ts';
import { powerReport } from '../domain/colony.ts';
import type { BandKind, Content } from '../domain/content-types.ts';
import { activeEscort, alliedWingOf, dismissBlocker, escrowOf, hireBlocker, launchBlocker, launchesFrom, manifestLines, onExpedition, type ManifestLine } from '../domain/expeditions.ts';
import { lurableHere, lureBlocker } from '../domain/lure.ts';
import { glassFrame } from './chapter6-views.ts';
import { buildQuote, inYard, jobTicks, restoreQuote, yardStation, type YardQuote } from '../domain/shipyard.ts';
import { MAX_SHIPS } from '../domain/boarding.ts';
import type { BuildingState, ColonyState, GameState } from '../domain/state.ts';

/**
 * Read-only views of chapter 5's mechanics for the HUD, the station's Expedition tab, the colony sheet's shipyard
 * and the renderer (M4-15b). Every rule comes from the domain function the command uses (launchBlocker,
 * hireBlocker, dismissBlocker, buildQuote, restoreQuote, lureBlocker); nothing is re-derived here. Re-exported
 * by src/application/selectors.ts.
 */

const clock = (ticks: number): string => {
  const s = Math.floor(ticks / SIM_HZ);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const cr = (n: number): string => `${n.toLocaleString('en-US')} Cr`;
const lower = (content: Content, id: string): string => content.resources.get(id)?.name.toLowerCase() ?? id;

// ---------- Bands ----------

/** The most urgent band telegraph in the ship's sector, in words (never colour alone), or null. */
export function bandAlert(content: Content, state: GameState): string | null {
  if (state.dockedAt !== null) return null;
  const sector = content.sectors.get(state.sectorId);
  if (!sector) return null;
  const inside = bandAt(content, state.sectorId, state.tick, state.ship.x, state.ship.y, state.flags);
  if (inside !== null) return `IN THE ${inside.name.toUpperCase()}: get to a lane`;
  let best: { text: string; seconds: number } | null = null;
  for (const band of bandsIn(content, state.sectorId, state.flags)) {
    const st = bandStatus(band, sector, state.tick);
    if (st.phase === 'incoming') {
      const text = `${band.name.toUpperCase()} FROM ${st.from.replace('the ', '').toUpperCase()} ${Math.ceil(st.seconds)}s · lanes marked`;
      if (best === null || st.seconds < best.seconds) best = { text, seconds: st.seconds };
    } else if (st.phase === 'sweeping') {
      // Sweeping toward you: how soon its leading edge reaches the ship (along its travel).
      const a = bandAxes(band.heading);
      const u = state.ship.x * a.dx + state.ship.y * a.dy;
      const gap = u - (st.position + band.width / 2);
      // Over you, but you are in one of its lanes: say so (it passes either side).
      if (Math.abs(u - st.position) <= band.width / 2) {
        if (best === null || best.seconds > 0) best = { text: `SAFE LANE: the ${band.name.toLowerCase()} passes either side`, seconds: 0 };
      } else if (gap > 0) {
        const seconds = gap / band.speed;
        if (seconds <= 15 && (best === null || seconds < best.seconds)) best = { text: `${band.name.toUpperCase()} HITS IN ${Math.ceil(seconds)}s · find a lane`, seconds };
      }
    }
  }
  return best?.text ?? null;
}

/** What the renderer and the maps draw for one band now: its strip segments (between lanes) and its lanes, in world coordinates. */
export interface BandShape {
  readonly id: string;
  readonly name: string;
  readonly kind: BandKind;
  readonly phase: 'incoming' | 'sweeping' | 'idle';
  readonly seconds: number;
  /** Corner quads of the strip pieces (sweeping) or of its entry line (incoming); four points each. */
  readonly pieces: readonly (readonly { readonly x: number; readonly y: number }[])[];
  /** Each safe lane as a corridor: its two edges, start and end points across the sector. */
  readonly lanes: readonly { readonly a: readonly [{ x: number; y: number }, { x: number; y: number }]; readonly b: readonly [{ x: number; y: number }, { x: number; y: number }] }[];
  /** Unit vector of travel (for chevrons). */
  readonly dx: number;
  readonly dy: number;
}

export function bandShapes(content: Content, state: GameState, sectorId = state.sectorId): readonly BandShape[] {
  const sector = content.sectors.get(sectorId);
  if (!sector) return [];
  return bandsIn(content, sectorId, state.flags).map((band): BandShape => {
    const st = bandStatus(band, sector, state.tick);
    const a = bandAxes(band.heading);
    const pt = (u: number, v: number): { x: number; y: number } => ({ x: a.dx * u + a.nx * v, y: a.dy * u + a.ny * v });
    // Openings across the band: lanes, sorted, clipped to the sector.
    const cuts = [...band.lanes].map((l) => [l.at - l.width / 2, l.at + l.width / 2] as const).sort((p, q) => p[0] - q[0]);
    const spans: [number, number][] = [];
    let from = -st.across;
    for (const [lo, hi] of cuts) {
      if (lo > from) spans.push([from, Math.min(lo, st.across)]);
      from = Math.max(from, hi);
    }
    if (from < st.across) spans.push([from, st.across]);
    const u0 = st.phase === 'sweeping' ? st.position - band.width / 2 : st.position;
    const u1 = st.phase === 'sweeping' ? st.position + band.width / 2 : st.position + 6;
    const pieces = st.phase === 'idle' ? [] : spans.map(([v0, v1]) => [pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1)]);
    const lanes = band.lanes.map((l) => ({
      a: [pt(-st.along, l.at - l.width / 2), pt(st.along, l.at - l.width / 2)] as const,
      b: [pt(-st.along, l.at + l.width / 2), pt(st.along, l.at + l.width / 2)] as const,
    }));
    return { id: band.id, name: band.name, kind: band.kind, phase: st.phase, seconds: st.seconds, pieces, lanes, dx: a.dx, dy: a.dy };
  });
}

// ---------- Expeditions ----------

/** A haul of rescues (Cold Storage's pods, M8-ENDGAME C2): every good is a rescue item, handed over rather than sold. */
export function rescueHaul(content: Content, goods: readonly string[]): boolean {
  return goods.length > 0 && goods.every((g) => [...content.sectors.values()].some((sec) => sec.landmarks.some((l) => l.rescue?.item === g)));
}

/** One HUD line for a launched expedition: haul books, clock and escort, in words. */
export function expeditionLine(content: Content, state: GameState): string | null {
  for (const e of state.expeditions) {
    if (e.status !== 'launched') continue;
    const def = content.expeditions.get(e.id);
    if (!def) continue;
    const parts = [rescueHaul(content, def.haul.goods) ? `${def.name}: ${e.haul.units}/${def.haul.units} brought in` : `${def.name}: ${e.haul.units}/${def.haul.units} units or ${cr(e.haul.value)}/${cr(def.haul.value)}`];
    parts.push(onExpedition(content, state, e) ? `${clock(e.elapsed)} out` : `clock paused at ${clock(e.elapsed)}`);
    if (e.escort !== null) parts.push(`escort ${e.escort.ships.length}/${e.escort.hired}`);
    return parts.join(' · ');
  }
  return null;
}

export interface EscortOfferView {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly ships: number;
  readonly escrow: number;
  readonly perShip: number;
  readonly faction: string;
  /** Why it cannot be hired now (the command's own rule), or null. */
  readonly blocked: string | null;
}

export interface ExpeditionView {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly status: 'offered' | 'launched' | 'complete';
  readonly statusText: string;
  readonly manifest: readonly ManifestLine[];
  readonly launchBlocked: string | null;
  readonly canLaunch: boolean;
  readonly haul: { readonly rescue: boolean; readonly units: number; readonly unitsTarget: number; readonly value: number; readonly valueTarget: number; readonly goods: string; readonly to: string; readonly checkpoints: readonly { readonly units: number; readonly text: string; readonly reached: boolean }[] };
  readonly offers: readonly EscortOfferView[];
  readonly escort: { readonly name: string; readonly flying: number; readonly hired: number; readonly lost: number; readonly escrow: number; readonly line: string; readonly dismissBlocked: string | null } | null;
}

/** The expeditions this station deals with (it launches them), for the Expedition tab; empty elsewhere. */
export function selectExpeditions(content: Content, state: GameState): readonly ExpeditionView[] {
  const out: ExpeditionView[] = [];
  for (const e of state.expeditions) {
    const def = content.expeditions.get(e.id);
    if (!def || !launchesFrom(def, state.dockedAt)) continue;
    const blocked = launchBlocker(content, state, e.id);
    const escortDef = e.escort === null ? null : (def.escorts.find((o) => o.id === e.escort!.offer) ?? null);
    const stations = def.haul.to.length === 0 ? 'any station that buys them' : def.haul.to.map((id) => [...content.sectors.values()].flatMap((s) => s.stations).find((s) => s.id === id)?.name ?? id).join(', ');
    out.push({
      id: e.id,
      name: def.name,
      description: def.description,
      status: e.status,
      statusText: e.status === 'offered' ? (e.elapsed > 0 ? `Recalled at ${clock(e.elapsed)}: launch again to go on` : 'Not launched: no clock runs until you launch') : e.status === 'launched' ? `Under way · ${clock(e.elapsed)} out in ${content.systems.get(def.system)?.name ?? def.system}` : 'Complete',
      manifest: manifestLines(content, state, def),
      launchBlocked: e.status === 'offered' ? blocked : null,
      canLaunch: e.status === 'offered' && blocked === null,
      haul: {
        rescue: rescueHaul(content, def.haul.goods),
        units: e.haul.units,
        unitsTarget: def.haul.units,
        value: e.haul.value,
        valueTarget: def.haul.value,
        goods: def.haul.goods.map((g) => lower(content, g)).join(', '),
        to: stations,
        checkpoints: def.haul.checkpoints.map((c, i) => ({ units: c.units, text: c.text, reached: i < e.haul.checkpoint })),
      },
      offers: e.escort !== null || e.status === 'complete' ? [] : def.escorts.map((o) => ({ id: o.id, name: o.name, description: o.description, ships: o.ships, escrow: escrowOf(o), perShip: o.escrowPerShip, faction: content.factions.get(o.faction)?.name ?? o.faction, blocked: hireBlocker(content, state, e.id, o.id) })),
      escort: e.escort === null || escortDef === null ? null : {
        name: escortDef.name,
        flying: e.escort.ships.length,
        hired: e.escort.hired,
        lost: e.escort.lost,
        escrow: e.escort.escrow,
        line: `${e.escort.ships.length} of ${e.escort.hired} flying · ${cr(e.escort.escrow)} in escrow, paid when you deliver haul goods from your hold here${e.escort.lost > 0 ? ` · ${e.escort.lost} lost, ${cr(e.escort.lost * escortDef.escrowPerShip)} refunded` : ''}`,
        dismissBlocked: dismissBlocker(state, e.id),
      },
    });
  }
  return out;
}

/** Escort ships to draw (hired escorts, then the allied wing's, M8-ENGINE), with their sprite and how hurt they are. */
export function escortsHere(content: Content, state: GameState): readonly { readonly id: string; readonly x: number; readonly y: number; readonly heading: number; readonly sprite: string; readonly hullPercent: number }[] {
  if (state.dockedAt !== null) return [];
  const active = activeEscort(content, state);
  const allied = alliedWingOf(content, state);
  const hired = active === null ? [] : active.escort.ships.map((sh) => ({ id: sh.id, x: sh.x, y: sh.y, heading: sh.heading, sprite: active.offer.sprite, hullPercent: Math.round((sh.hull * 100) / (active.offer.hull * 1000)) }));
  const wing = allied === null ? [] : allied.wing.ships.map((sh) => ({ id: sh.id, x: sh.x, y: sh.y, heading: sh.heading, sprite: allied.def.sprite, hullPercent: Math.round((sh.hull * 100) / (allied.def.hull * 1000)) }));
  return [...hired, ...wing];
}

// ---------- The Maw ----------

/** The LURE action when a creature that takes one is here: enabled, or why not (the command's rule). */
export function lureAction(content: Content, state: GameState): { readonly encounter: string; readonly label: string; readonly enabled: boolean; readonly reason: string } | null {
  const id = lurableHere(content, state);
  if (id === null) return null;
  const blocked = lureBlocker(content, state, id);
  const post = state.encounter.scripted.find((e) => e.id === id)!;
  const lure = content.enemies.get(post.enemy)!.lure!;
  if (blocked?.code === 'out-of-range' && state.encounter.enemy?.encounter !== id) return null;
  return { encounter: id, label: 'Lure', enabled: blocked === null, reason: blocked?.text ?? lure.text };
}

/** Which art state a creature boss shows: its telegraph (charging), damaged (plates shattered or under a third of its hull), or base. */
export function creatureFrame(content: Content, state: GameState, enemy: GameState['encounter']['enemy']): 'base' | 'telegraph' | 'damaged' {
  if (enemy === null) return 'base';
  const def = content.enemies.get(enemy.def);
  if (!def?.creature) return 'base';
  // A boss with limbs (the Glassmother, M4-17b) shows damage by its broken limbs (src/application/chapter6-views.ts).
  const glass = enemy.encounter !== null ? glassFrame(content, state, enemy) : null;
  if (glass !== null) return glass;
  const phase = def.boss?.phases[Math.min(enemy.phase, (def.boss?.phases.length ?? 1) - 1)];
  const rhythm = phase?.rhythm;
  if (rhythm && enemy.mode === 'attack' && enemy.cycle < rhythm.charge && state.tick >= enemy.regroupUntilTick) return 'telegraph';
  if (enemy.generatorDownUntilTick > state.tick || enemy.hull * 3 < def.hull * 1000) return 'damaged';
  return 'base';
}

// ---------- The shipyard ----------

export interface YardPlanView {
  readonly plan: string;
  readonly hull: string;
  readonly name: string;
  readonly hullClass: string;
  readonly lines: readonly { readonly name: string; readonly need: number; readonly have: number; readonly missing: number }[];
  readonly credits: number;
  readonly minutes: number;
  readonly voucher: string | null;
  readonly blocked: string | null;
}

export interface YardJobView {
  readonly id: string;
  readonly label: string;
  readonly percent: number;
  readonly status: string;
}

export interface YardView {
  readonly station: string;
  readonly jobs: readonly YardJobView[];
  readonly plans: readonly YardPlanView[];
  readonly restores: readonly (YardPlanView & { readonly ship: string })[];
  readonly vouchers: readonly string[];
}

const quoteLines = (content: Content, q: YardQuote): YardPlanView['lines'] => q.lines.map((l) => ({ name: content.resources.get(l.resource)?.name ?? l.resource, need: l.need, have: l.have, missing: l.missing }));

/** A shipyard's queue, every build plan with its exact bill against storage, and the damaged ships it could restore. */
export function yardView(content: Content, state: GameState, colony: ColonyState, building: BuildingState): YardView {
  const powered = powerReport(content, colony).powered.has(building.id);
  const stationId = yardStation(content, colony);
  const station = [...content.sectors.values()].flatMap((s) => s.stations).find((s) => s.id === stationId);
  const berthFull = state.hangar.length + 1 >= MAX_SHIPS;
  const jobs = (building.yard?.jobs ?? []).map((j, i): YardJobView => {
    const total = jobTicks(content, j);
    const name = content.hulls.get(j.hull)?.name ?? j.hull;
    const ship = j.ship === null ? null : state.hangar.find((sh) => sh.id === j.ship);
    // A module job (M8-ENDGAME U2) keeps its module id in `hull`: its own row, W1's "Building {module}" (the time is the status line's).
    const label = j.kind === 'module' ? `Building ${content.modules.get(j.hull)?.name ?? j.hull}` : j.kind === 'build' ? `Build: ${name}` : `Restore: ${ship?.name ?? name}`;
    const left = Math.max(0, Math.ceil((total - j.progress) / SIM_HZ));
    const status = i > 0 ? 'Queued' : j.progress >= total ? (berthFull && j.kind !== 'module' ? 'Finished: waiting for a free berth (every hangar berth is full)' : 'Finished: delivering') : !powered ? 'Unpowered: the yard waits for power' : `Working · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} active time left`;
    return { id: j.id, label, percent: Math.min(100, Math.floor((j.progress * 100) / total)), status };
  });
  const plans = [...content.shipyard.plans.values()].flatMap((p): YardPlanView[] => {
    const q = buildQuote(content, state, colony, building.id, p.id);
    if (q === null) return [];
    const hull = content.hulls.get(p.hull)!;
    return [{ plan: p.id, hull: hull.id, name: hull.name, hullClass: hull.class, lines: quoteLines(content, q), credits: q.credits, minutes: Math.round(q.seconds / 60), voucher: q.voucher?.text ?? null, blocked: q.blocker }];
  });
  const restores = state.hangar.flatMap((sh) => {
    const q = restoreQuote(content, state, colony, building.id, sh.id);
    const hull = content.hulls.get(sh.hullId)!;
    if (q === null || sh.station !== stationId || inYard(state, sh.id) || sh.hull * 1000 > hull.base.hull * 1000 * content.shipyard.restoration.belowPermille) return [];
    return [{ plan: `restore:${sh.id}`, ship: sh.id, hull: hull.id, name: `${sh.name} (hull ${Math.floor((sh.hull * 100) / (hull.base.hull * 1000))}%)`, hullClass: hull.class, lines: quoteLines(content, q), credits: q.credits, minutes: Math.max(1, Math.round(q.seconds / 60)), voucher: null, blocked: q.blocker }];
  });
  return { station: station?.name ?? 'no station', jobs, plans, restores, vouchers: state.industry.vouchers.map((v) => v.text) };
}
