import { MAX_SHIPS } from './boarding.ts';
import { SIM_HZ } from './clock.ts';
import { addUnits, hasUnits, siteOf, withColony } from './colony.ts';
import type { Content, HullBillDef, HullClass, HullPlanDef } from './content-types.ts';
import { parkHull } from './encounters.ts';
import { portsOf } from './sanctum.ts';
import { discounted, specialistPermille } from './specialists.ts';
import type { BuildingState, ColonyState, GameEvent, GameState, VoucherState, YardJob } from './state.ts';

/**
 * The shipyard (masterplan v1.0 §7 "Shipyard | 5 | 8,000 | 36 alloy, 4 cores | 22 | hull manufacture and
 * restoration"; §8 "Hull build plans use size-scaled recipes, then a unique requirement per model; shipyard
 * displays exact list ... Manufacturing duration 1/2/4/6 active minutes light through capital ... Shipyard queues
 * never require hours of real-time waiting"; §5 "Secure wrecks can be restored at a shipyard: common hulls
 * require ~40% of normal parts value, rare hulls ~60%").
 *
 * A shipyard is a colony building with one assembly line and a short queue. Queuing a job takes its materials from
 * colony storage and its assembly fee from your credits at once (held by the job, so a cancel returns all of it,
 * and the held materials still count against storage). The first job works while the yard has power, in active
 * time and in the closed-game allowance like any machine (src/domain/colony.ts); when it is done the hull is parked
 * in the hangar of the station that serves the colony (or, for a restoration, the parked ship is made whole). With
 * every berth full a finished hull waits in the yard until one is free: it is never lost.
 *
 * Every rule here is shared by the commands and the colony sheet (src/application/selectors.ts).
 *
 * M8-ENDGAME E1a: a yard also makes modules from module plans (`moduleQuote`, kind `module`; the finished module joins
 * the locker), and the specialists (src/domain/specialists.ts) take their share off assembly fees, restoration parts
 * and restoration time. A restoration-time specialist gives the job a head start (its progress begins at the share
 * saved), so a job's length stays a content rule and nothing new is saved.
 */

export const yardJobId = (n: number): string => `yard-job.${n}`;

/** A hull's class bill plus its plan's extras. */
export function planBill(content: Content, plan: HullPlanDef): HullBillDef & { readonly hullClass: HullClass } {
  const hull = content.hulls.get(plan.hull)!;
  const base = content.shipyard.classes[hull.class]!;
  return { materials: addUnits(base.materials, plan.extra, 1), credits: base.credits, seconds: base.seconds, hullClass: hull.class };
}

/** The voucher a build of this plan spends: one named for the hull first, else one for its class, else none. */
export function voucherFor(content: Content, state: GameState, plan: HullPlanDef): VoucherState | null {
  const cls = content.hulls.get(plan.hull)!.class;
  return state.industry.vouchers.find((v) => v.hull === plan.hull) ?? state.industry.vouchers.find((v) => v.hull === null && v.hullClass === cls) ?? null;
}

/** A bill with a voucher's share paid: every material and the fee reduced by its permille (rounded in your favour). */
export function withVoucher(bill: { readonly materials: Readonly<Record<string, number>>; readonly credits: number }, voucher: VoucherState | null): { materials: Readonly<Record<string, number>>; credits: number } {
  if (voucher === null) return { materials: bill.materials, credits: bill.credits };
  const materials: Record<string, number> = {};
  for (const [r, n] of Object.entries(bill.materials)) {
    const due = n - Math.ceil((n * voucher.partsPermille) / 1000);
    if (due > 0) materials[r] = due;
  }
  return { materials, credits: bill.credits - Math.ceil((bill.credits * voucher.assemblyPermille) / 1000) };
}

export interface BillLine {
  readonly resource: string;
  readonly need: number;
  readonly have: number;
  readonly missing: number;
}

export interface YardQuote {
  readonly lines: readonly BillLine[];
  readonly credits: number;
  readonly seconds: number;
  readonly voucher: VoucherState | null;
  /** Why it cannot be queued now (the first reason), or null. */
  readonly blocker: string | null;
}

const lines = (materials: Readonly<Record<string, number>>, storage: Readonly<Record<string, number>>): BillLine[] =>
  Object.entries(materials).sort(([a], [b]) => (a < b ? -1 : 1)).map(([resource, need]) => {
    const have = storage[resource] ?? 0;
    return { resource, need, have, missing: Math.max(0, need - have) };
  });

/** The station whose hangar a colony's shipyard delivers to: the colony's sector's station, else its system's first. */
export function yardStation(content: Content, colony: ColonyState): string | null {
  const site = siteOf(content, colony);
  for (const sector of content.sectors.values()) {
    if (!sector.claimSites.some((c) => c.id === site.id)) continue;
    if (portsOf(sector).length > 0) return portsOf(sector)[0]!.id;
    const system = content.systems.get(sector.system);
    for (const entry of system?.sectors ?? []) {
      const s = content.sectors.get(entry.sector);
      if (s && portsOf(s).length > 0) return portsOf(s)[0]!.id;
    }
  }
  return null;
}

function yardProblem(content: Content, colony: ColonyState, building: BuildingState | undefined): string | null {
  if (!building) return 'No such building';
  const def = content.buildings.get(building.def)!;
  if (def.shipyard === null) return 'Only a shipyard builds hulls';
  if ((building.yard?.jobs.length ?? 0) >= def.shipyard.queue) return `The queue is full (${def.shipyard.queue} jobs)`;
  if (yardStation(content, colony) === null) return 'No station in this system to deliver to';
  return null;
}

/** Everything a build of `planId` at this yard costs, what storage is short of, and why it cannot be queued (or null). */
export function buildQuote(content: Content, state: GameState, colony: ColonyState, buildingId: string, planId: string): YardQuote | null {
  const plan = content.shipyard.plans.get(planId);
  if (!plan || content.shipyard.classes[content.hulls.get(plan.hull)!.class] === undefined) return null;
  const bill = planBill(content, plan);
  const voucher = voucherFor(content, state, plan);
  const paid = withVoucher(bill, voucher);
  const due = { materials: paid.materials, credits: discounted(paid.credits, specialistPermille(content, state, 'assembly', bill.hullClass)) };
  const rows = lines(due.materials, colony.storage);
  const building = colony.buildings.find((b) => b.id === buildingId);
  const blocker =
    yardProblem(content, colony, building) ??
    (plan.requires !== null && !state.flags[plan.requires.flag] ? plan.requires.lockedText : null) ??
    (state.credits < due.credits ? `Needs ${due.credits.toLocaleString('en-US')} Cr for assembly` : null) ??
    (rows.some((l) => l.missing > 0) ? `Storage is short: ${rows.filter((l) => l.missing > 0).map((l) => `${l.missing} ${content.resources.get(l.resource)?.name.toLowerCase() ?? l.resource}`).join(', ')}` : null);
  return { lines: rows, credits: due.credits, seconds: bill.seconds, voucher, blocker };
}

/** Is this parked ship in a shipyard right now (being restored)? It cannot be flown, sold or sent on a job meanwhile. */
export function inYard(state: GameState, shipId: string): boolean {
  return state.colonies.some((c) => c.buildings.some((b) => b.yard?.jobs.some((j) => j.ship === shipId) === true));
}

/** A restoration's bill for a parked ship: its class bill at the common or rare share, and the time at its share. */
export function restoreQuote(content: Content, state: GameState, colony: ColonyState, buildingId: string, shipId: string): YardQuote | null {
  const ship = state.hangar.find((sh) => sh.id === shipId);
  if (!ship) return null;
  const hull = content.hulls.get(ship.hullId)!;
  const base = content.shipyard.classes[hull.class];
  if (base === undefined) return null;
  const r = content.shipyard.restoration;
  const share = r.rare.includes(hull.id) ? r.rarePermille : r.commonPermille;
  const parts = specialistPermille(content, state, 'restoreParts', hull.class);
  const materials: Record<string, number> = {};
  for (const [res, n] of Object.entries(base.materials)) materials[res] = Math.max(1, discounted(Math.ceil((n * share) / 1000), parts));
  const credits = Math.ceil((base.credits * share) / 1000);
  const seconds = Math.ceil(restoreTicks(content, hull.class, specialistPermille(content, state, 'restoreTime', hull.class)) / SIM_HZ);
  const rows = lines(materials, colony.storage);
  const building = colony.buildings.find((b) => b.id === buildingId);
  const station = yardStation(content, colony);
  const blocker =
    yardProblem(content, colony, building) ??
    (ship.station !== station ? `Your ${ship.name} must be parked at the yard's station` : null) ??
    (ship.hull * 1000 > hull.base.hull * 1000 * r.belowPermille ? `Your ${ship.name} is sound: restoration is for hulls under ${Math.floor(r.belowPermille / 10)}%` : null) ??
    (ship.job !== null ? `Your ${ship.name} is out on a job` : null) ??
    (inYard(state, ship.id) ? `Your ${ship.name} is already in the yard` : null) ??
    (state.credits < credits ? `Needs ${credits.toLocaleString('en-US')} Cr for the work` : null) ??
    (rows.some((l) => l.missing > 0) ? `Storage is short: ${rows.filter((l) => l.missing > 0).map((l) => `${l.missing} ${content.resources.get(l.resource)?.name.toLowerCase() ?? l.resource}`).join(', ')}` : null);
  return { lines: rows, credits, seconds, voucher: null, blocker };
}

/**
 * Put a quoted job in the yard's queue: materials out of storage and the fee out of credits, both held by the job.
 * `headStart`: active ticks already done (a restoration-time specialist's share, `restoreHeadStart`).
 */
export function queueJob(content: Content, state: GameState, colony: ColonyState, buildingId: string, job: Omit<YardJob, 'id' | 'progress' | 'station'>, events: GameEvent[], headStart = 0): GameState {
  const id = yardJobId(state.industry.nextJob);
  const station = yardStation(content, colony)!;
  const full: YardJob = { ...job, id, progress: headStart, station };
  const buildings = colony.buildings.map((b) => (b.id === buildingId ? { ...b, yard: { jobs: [...(b.yard?.jobs ?? []), full] } } : b));
  const vouchers = job.voucher === null ? state.industry.vouchers : state.industry.vouchers.filter((v) => v.id !== job.voucher!.id);
  const next = withColony({ ...state, credits: state.credits - job.credits, industry: { ...state.industry, nextJob: state.industry.nextJob + 1, vouchers } }, { ...colony, buildings, storage: addUnits(colony.storage, job.reserved, -1) });
  events.push({ type: 'YardQueued', site: colony.site, building: buildingId, job: id, kind: job.kind, hull: job.hull, credits: job.credits, voucher: job.voucher?.id ?? null });
  return next;
}

/** Cancel a job: its materials back to storage (they still counted against it), its fee and any voucher back to you. */
export function cancelJob(state: GameState, colony: ColonyState, building: BuildingState, job: YardJob, events: GameEvent[]): GameState {
  const jobs = building.yard!.jobs.filter((j) => j.id !== job.id);
  const buildings = colony.buildings.map((b) => (b.id === building.id ? { ...b, yard: { jobs } } : b));
  const vouchers = job.voucher === null ? state.industry.vouchers : [...state.industry.vouchers, job.voucher];
  events.push({ type: 'YardCancelled', site: colony.site, building: building.id, job: job.id });
  return withColony({ ...state, credits: state.credits + job.credits, industry: { ...state.industry, vouchers } }, { ...colony, buildings, storage: addUnits(colony.storage, job.reserved, 1) });
}

/** Active ticks a restoration of a hull of this class takes, after a restoration-time specialist's share (1000 = none). */
function restoreTicks(content: Content, hullClass: HullClass, timePermille: number): number {
  const base = content.shipyard.classes[hullClass];
  if (base === undefined) return SIM_HZ;
  const full = Math.max(1, Math.ceil((base.seconds * content.shipyard.restoration.secondsPermille) / 1000)) * SIM_HZ;
  return Math.max(SIM_HZ, discounted(full, timePermille));
}

/** The progress a restoration starts at: the ticks a restoration-time specialist saves (0 with none). */
export function restoreHeadStart(content: Content, state: GameState, hullId: string): number {
  const cls = content.hulls.get(hullId)!.class;
  return restoreTicks(content, cls, 1000) - restoreTicks(content, cls, specialistPermille(content, state, 'restoreTime', cls));
}

/** Active ticks a job takes. */
export function jobTicks(content: Content, job: YardJob): number {
  if (job.kind === 'module') return (content.shipyard.modules.get(job.plan ?? '')?.seconds ?? 1) * SIM_HZ;
  const hull = content.hulls.get(job.hull)!;
  const base = content.shipyard.classes[hull.class];
  if (base === undefined) return 1;
  if (job.kind === 'build') return base.seconds * SIM_HZ;
  return restoreTicks(content, hull.class, 1000);
}

/**
 * A module plan's bill at this yard (M8-ENDGAME E1a, §8.1): its materials from the claim's storage, its credits (after
 * an assembly specialist) and its active seconds, behind its lock; and why it cannot be queued (or null).
 */
export function moduleQuote(content: Content, state: GameState, colony: ColonyState, buildingId: string, planId: string): YardQuote | null {
  const plan = content.shipyard.modules.get(planId);
  if (!plan) return null;
  const credits = discounted(plan.credits, specialistPermille(content, state, 'assembly'));
  const rows = lines(plan.materials, colony.storage);
  const building = colony.buildings.find((b) => b.id === buildingId);
  const blocker =
    yardProblem(content, colony, building) ??
    (plan.requires !== null && !state.flags[plan.requires.flag] ? plan.requires.lockedText : null) ??
    (state.credits < credits ? `Needs ${credits.toLocaleString('en-US')} Cr for the work` : null) ??
    (rows.some((l) => l.missing > 0) ? `Storage is short: ${rows.filter((l) => l.missing > 0).map((l) => `${l.missing} ${content.resources.get(l.resource)?.name.toLowerCase() ?? l.resource}`).join(', ')}` : null);
  return { lines: rows, credits, seconds: plan.seconds, voucher: null, blocker };
}

/** The yard's first job still has work to do (it asks for power). */
export function yardWorking(content: Content, building: BuildingState): boolean {
  const job = building.yard?.jobs[0];
  return job !== undefined && job.progress < jobTicks(content, job);
}

/** One tick of work on a powered yard's first job (src/domain/colony.ts calls it; closed-game time too). */
export function workYard(content: Content, building: BuildingState): BuildingState {
  const job = building.yard?.jobs[0];
  if (job === undefined || job.progress >= jobTicks(content, job)) return building;
  return { ...building, yard: { jobs: [{ ...job, progress: job.progress + 1 }, ...building.yard!.jobs.slice(1)] } };
}

/** Deliver finished jobs (active play only): park the new hull (a berth permitting) or make the restored ship whole. */
export function stepYards(content: Content, state: GameState, events: GameEvent[]): GameState {
  let s = state;
  for (const original of state.colonies) {
    for (const b of original.buildings) {
      const job = b.yard?.jobs[0];
      if (job === undefined || job.progress < jobTicks(content, job)) continue;
      const colony = s.colonies.find((c) => c.id === original.id)!;
      if (job.kind === 'module') {
        // A module plan's module joins the locker (`modules`, `nextInstance`); a module needs no berth.
        const instance = `module-instance.${s.nextInstance}`;
        const fresh = s.colonies.find((c) => c.id === colony.id)!;
        const buildings = fresh.buildings.map((x) => (x.id === b.id ? { ...x, yard: { jobs: x.yard!.jobs.slice(1) } } : x));
        s = withColony({ ...s, modules: { ...s.modules, [instance]: job.hull }, nextInstance: s.nextInstance + 1 }, { ...fresh, buildings });
        events.push({ type: 'ModuleManufactured', site: colony.site, job: job.id, module: job.hull, instance });
        continue;
      }
      let ship: string;
      if (job.kind === 'build') {
        if (s.hangar.length + 1 >= MAX_SHIPS) continue;
        const hull = content.hulls.get(job.hull)!;
        const parked = parkHull(content, s, hull.id, hull.base.hull * 1000, job.station);
        s = parked.state;
        ship = parked.ship;
      } else {
        const hull = content.hulls.get(job.hull)!;
        ship = job.ship!;
        s = { ...s, hangar: s.hangar.map((sh) => (sh.id === ship ? { ...sh, hull: hull.base.hull * 1000 } : sh)), flags: { ...s.flags, [`restored.${ship}`]: true } };
      }
      const fresh = s.colonies.find((c) => c.id === colony.id)!;
      const buildings = fresh.buildings.map((x) => (x.id === b.id ? { ...x, yard: { jobs: x.yard!.jobs.slice(1) } } : x));
      s = withColony(s, { ...fresh, buildings });
      // `made.<ship>`: this ship came out of your yard (selling one sets `did.sell-made`, which 5.3's sell-or-keep reads).
      s = { ...s, flags: { ...s.flags, [`made.${ship}`]: true }, industry: { ...s.industry, built: s.industry.built + (job.kind === 'build' ? 1 : 0), restored: s.industry.restored + (job.kind === 'restore' ? 1 : 0) } };
      events.push({ type: 'HullManufactured', site: colony.site, job: job.id, kind: job.kind, hull: job.hull, ship, station: job.station, voucher: job.voucher?.id ?? null });
    }
  }
  return s;
}

// ---------- Contracted builds at an allied yard (masterplan 5.3 "build or access allied shipyard") ----------

/**
 * What a contracted build of `planId` costs: the plan's bill (after a matching voucher) carried in the hold, and the
 * allied yard's fee (`feePermille` of the assembly fee due). The yard is someone else's, so it needs no shipyard of
 * your own and no time in your queue; the plan's licence still applies. Shared by the choice requirement and the effect.
 */
export function contractQuote(content: Content, state: GameState, planId: string, feePermille: number): { readonly lines: readonly BillLine[]; readonly credits: number; readonly voucher: VoucherState | null; readonly blocker: string | null } | null {
  const plan = content.shipyard.plans.get(planId);
  if (!plan || content.shipyard.classes[content.hulls.get(plan.hull)!.class] === undefined) return null;
  const voucher = voucherFor(content, state, plan);
  const due = withVoucher(planBill(content, plan), voucher);
  const credits = discounted(Math.ceil((due.credits * feePermille) / 1000), specialistPermille(content, state, 'assembly', content.hulls.get(plan.hull)!.class));
  const rows = lines(due.materials, state.cargo);
  const blocker =
    (plan.requires !== null && !state.flags[plan.requires.flag] ? plan.requires.lockedText : null) ??
    (state.hangar.length + 1 >= MAX_SHIPS ? `Your hangar is full: you can own up to ${MAX_SHIPS} ships` : null) ??
    (rows.some((l) => l.missing > 0) ? `Needs in the hold: ${rows.filter((l) => l.missing > 0).map((l) => `${l.need} ${content.resources.get(l.resource)?.name.toLowerCase() ?? l.resource} (${l.have})`).join(', ')}` : null) ??
    (state.credits < credits ? `Needs ${credits.toLocaleString('en-US')} Cr for the yard's fee` : null);
  return { lines: rows, credits, voucher, blocker };
}

/** The `contractHull` effect: the bill out of the hold, the fee paid, the voucher spent, the hull parked. Re-checks, so it never overdraws. */
export function contractHull(content: Content, state: GameState, planId: string, station: string, feePermille: number, events: GameEvent[]): GameState {
  const quote = contractQuote(content, state, planId, feePermille);
  if (quote === null || quote.blocker !== null) return state;
  const plan = content.shipyard.plans.get(planId)!;
  const materials = Object.fromEntries(quote.lines.map((l) => [l.resource, l.need]));
  const vouchers = quote.voucher === null ? state.industry.vouchers : state.industry.vouchers.filter((v) => v.id !== quote.voucher!.id);
  const hull = content.hulls.get(plan.hull)!;
  const parked = parkHull(content, { ...state, credits: state.credits - quote.credits, cargo: addUnits(state.cargo, materials, -1), industry: { ...state.industry, vouchers } }, hull.id, hull.base.hull * 1000, station);
  events.push({ type: 'HullContracted', plan: planId, hull: hull.id, ship: parked.ship, station, credits: quote.credits, voucher: quote.voucher?.id ?? null });
  return { ...parked.state, flags: { ...parked.state.flags, [`made.${parked.ship}`]: true } };
}

/** The `voucher` effect: held until a matching build spends it; the same id is granted at most once. */
export function grantVoucher(state: GameState, v: VoucherState, events: GameEvent[]): GameState {
  if (state.industry.vouchersSeen.includes(v.id)) return state;
  events.push({ type: 'VoucherGranted', voucher: v.id });
  return { ...state, industry: { ...state.industry, vouchers: [...state.industry.vouchers, v], vouchersSeen: [...state.industry.vouchersSeen, v.id] } };
}

/** Do the colony's stores hold this bill? */
export const storesHold = (colony: ColonyState, materials: Readonly<Record<string, number>>): boolean => hasUnits(colony.storage, materials);
