import { SeededRandom } from '../../src/domain/random.ts';
import { colonyAt } from '../../src/domain/colony.ts';
import { applyCommand, saleOffer, type Command } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { openSpotQuote, shipHull } from '../../src/domain/extra-spots.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { cargoUsed, type GameEvent, type GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

/**
 * Scripted players for the balance harness (masterplan §13.2). They play the
 * real game: every action is a validated command, every second is real
 * fixed-step simulation. A seed varies what a person varies: reaction time,
 * which ore they like, how brave they are. Measurements are game time; none
 * of this proves pacing or fun for a human.
 */

type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;

export const TICKS_PER_MINUTE = 30 * 60;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };

export interface Milestones {
  firstSale?: number;
  firstUpgrade?: number;
  secondShip?: number;
  firstDrone?: number;
  firstContract?: number;
  firstKill?: number;
  firstCapture?: number;
  /** First medium hull (masterplan: typical 18–45k), first 18k+ hull, first heavy hull. */
  mediumHull?: number;
  bigHull?: number;
  heavyHull?: number;
  /** M6-HARDPOINTS-02: first time docked at a yard with a locked spot on the flown ship and the fee in hand; first spot opened. */
  spotAffordable?: number;
  firstSpot?: number;
}

export interface RunResult {
  readonly agent: string;
  readonly seed: number;
  readonly minutes: number;
  /** Net worth sampled every 5 minutes: credits plus hold contents at reference price. */
  readonly worth: number[];
  readonly credits: number;
  readonly milestones: Milestones;
  readonly income: { mining: number; contracts: number; bounties: number; drones: number; fleet: number; salvage: number };
  readonly losses: { tows: number; towFees: number; cargoLost: number };
  /** Seconds from engaging a pirate to destroying it, per enemy type. */
  readonly ttk: Record<string, number[]>;
  /** The longest stretch, in minutes, between purchases or milestones (masterplan: no repetitive stretch over 30 minutes). */
  readonly longestFlat: number;
  /** M6-HARDPOINTS-02: per hull flown, the first minute the pilot was docked at a yard with its next spot's fee in hand. */
  readonly spotAffordable: Readonly<Record<string, number>>;
  /** Minutes at which each purchase happened, in order. */
  readonly purchases: { readonly what: string; readonly minute: number }[];
}

export class Sim {
  s: GameState;
  readonly content: Content;
  readonly rng: SeededRandom;
  private n = 0;
  readonly log: GameEvent[] = [];
  constructor(content: Content, seed: number) {
    this.content = content;
    // Hash the seed: neighbouring small seeds must not share their first draws.
    this.rng = new SeededRandom(Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0);
    // Bots skip the story: they hold the chapter 1 claim deed from the start, as before the campaign existed,
    // so the economy numbers stay comparable. Story pacing is not what this harness measures.
    const fresh = createNewGame(content);
    this.s = { ...fresh, flags: { ...fresh.flags, 'deed.first-claim': true } };
    this.cmd({ type: 'SkipTutorial' });
  }
  cmd(body: Body): boolean {
    const r = applyCommand(this.content, this.s, { ...body, id: `agent.${this.n++}` } as Command);
    if (!r.ok) return false;
    this.s = r.value.state;
    this.log.push(...r.value.events);
    return true;
  }
  step(input: FlightInput): void {
    const out = stepWorld(this.content, this.s, input);
    this.s = out.state;
    if (out.events.length) this.log.push(...out.events);
  }
  get tick(): number {
    return this.s.tick;
  }
}

/**
 * A pilot that remembers being stuck: when the ship crawls without arriving
 * for two seconds (wedged between rocks), it side-steps for a moment, the
 * way a player nudges the stick, alternating sides.
 */
export class Pilot {
  private stuck = 0;
  private side = 0;
  private sign = 1;
  fly(s: GameState, x: number, y: number, within: number): { input: FlightInput; arrived: boolean } {
    const go = steer(s, x, y, within);
    if (go.arrived) {
      this.stuck = 0;
      return go;
    }
    if (this.side > 0) {
      this.side--;
      const dx = x - s.ship.x;
      const dy = y - s.ship.y;
      const d = Math.hypot(dx, dy) || 1;
      return { input: { thrust: { x: (-dy / d) * this.sign * 0.9 - (dx / d) * 0.3, y: (dx / d) * this.sign * 0.9 - (dy / d) * 0.3 }, brake: false }, arrived: false };
    }
    this.stuck = Math.hypot(s.ship.vx, s.ship.vy) < 6 && Math.hypot(x - s.ship.x, y - s.ship.y) > within + 4 ? this.stuck + 1 : 0;
    if (this.stuck > 60) {
      this.stuck = 0;
      this.side = 40;
      this.sign = -this.sign;
    }
    return go;
  }
}

/** Autopilot: thrust at a point, brake early enough to stop inside `within`. */
export function steer(s: GameState, x: number, y: number, within: number): { input: FlightInput; arrived: boolean } {
  const dx = x - s.ship.x;
  const dy = y - s.ship.y;
  const d = Math.hypot(dx, dy);
  const v = Math.hypot(s.ship.vx, s.ship.vy);
  if (d <= within && v < 4) return { input: HOLD, arrived: true };
  if (d <= within || (v > 8 && d - within < (v * v) / 400 + 6)) return { input: HOLD, arrived: false };
  return { input: { thrust: { x: dx / d, y: dy / d }, brake: false }, arrived: false };
}

function dockStation(s: GameState, content: Content) {
  return content.sectors.get(s.sectorId)!.stations[0]!;
}

/**
 * Credits, plus the hold at reference price, plus every owned ship at what the Dock Nine broker would pay for it: the
 * hull and, since M6-HARDPOINTS-03, half the yard fees paid for its opened extra spots (`saleOffer`, as SellShip pays).
 */
function worth(content: Content, s: GameState): number {
  let w = s.credits;
  for (const [r, n] of Object.entries(s.cargo)) w += n * (content.resources.get(r)?.referencePrice ?? 0);
  const broker = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!.brokerPercent;
  w += saleOffer(content, broker, { hullId: s.hullId, hull: s.combat.hull, spotFees: s.spotFees }).credits;
  for (const sh of s.hangar) w += saleOffer(content, broker, sh).credits;
  return w;
}

interface Plan {
  readonly name: string;
  /** Upgrades bought in order when affordable with a cushion. */
  /** Bought in order when affordable with a cushion; a new hull gets every mining slot filled with Mk II lasers and a rack. */
  /** A `spot` upgrade opens an extra spot at the yard (OpenExtraSpot, M6-HARDPOINTS-02) and fits `module` there (a spare one first). */
  readonly upgrades: readonly ({ readonly kind: 'module'; readonly module: string; readonly slot: string; readonly replace?: boolean } | { readonly kind: 'hull'; readonly hull: string } | { readonly kind: 'spot'; readonly spot: string; readonly module: string })[];
  readonly contracts: boolean;
  readonly colony: boolean;
  readonly hunt: boolean;
}

const LADDER = [
      { kind: 'module', module: 'module.utility.cargo-rack', slot: 'utility-1' },
      { kind: 'module', module: 'module.mining.laser-mk2', slot: 'mining-1', replace: true },
      { kind: 'hull', hull: 'hull.union.burro' },
      { kind: 'hull', hull: 'hull.union.mole' },
      { kind: 'hull', hull: 'hull.union.dredger' },
      { kind: 'hull', hull: 'hull.union.hammerhead' },
      { kind: 'hull', hull: 'hull.union.titan' },
    ] as const;

export const PLANS: Readonly<Record<string, Plan>> = {
  miner: {
    name: 'miner',
    upgrades: LADDER,
    contracts: false,
    colony: false,
    hunt: false,
  },
  contractor: {
    name: 'contractor',
    upgrades: LADDER,
    contracts: true,
    colony: false,
    hunt: false,
  },
  colonist: {
    name: 'colonist',
    upgrades: [{ kind: 'module', module: 'module.utility.cargo-rack', slot: 'utility-1' }],
    contracts: false,
    colony: true,
    hunt: false,
  },
  hunter: {
    name: 'hunter',
    // The pulse laser replaces the starter autocannon; then the Kestrel's first extra spot (500 Cr) takes that spare gun.
    upgrades: [
      { kind: 'module', module: 'module.weapon.pulse-laser-mk1', slot: 'weapon-1', replace: true },
      { kind: 'spot', spot: 'extra-1', module: 'module.weapon.autocannon-mk1' },
    ],
    contracts: false,
    // Raiders only come once there is a claim worth raiding: hunters stake one, then patrol.
    colony: true,
    hunt: true,
  },
};

/** Play one agent for `minutes` of game time and report what happened. */
export function play(content: Content, planName: string, seed: number, minutes: number): RunResult {
  const plan = PLANS[planName]!;
  const sim = new Sim(content, seed);
  (sim as Sim & { huntOnly?: boolean }).huntOnly = plan.hunt;
  const r = sim.rng;
  // Human variation: reaction pause after each decision, a favourite ore, bravery.
  const react = 15 + r.nextInt(45);
  const favourite = ['resource.ferrite-ore', 'resource.silicate', 'resource.copper-ore', 'resource.water-ice'][r.nextInt(4)]!;
  const brave = 0.35 + r.nextFloat() * 0.3;
  const milestones: Milestones = {};
  const income = { mining: 0, contracts: 0, bounties: 0, drones: 0, fleet: 0, salvage: 0 };
  const losses = { tows: 0, towFees: 0, cargoLost: 0 };
  const ttk: Record<string, number[]> = {};
  const worthSamples: number[] = [];
  const purchases: { what: string; minute: number }[] = [];
  const spotAffordable: Record<string, number> = {};
  let engagedAt: { id: string; def: string; tick: number } | null = null;
  let upgradeIndex = 0;
  let wait = 0;
  let phase: 'to-rock' | 'mining' | 'to-dock' | 'docked' | 'fight' | 'to-colony' | 'hunt' = 'to-rock';
  let rock: string | null = null;
  // Rocks the autopilot could not reach (wedged between others): skipped, as a player would.
  const unreachable = new Set<string>();
  let stuckTicks = 0;
  const pilot = new Pilot();
  let lastProgressTick = 0;
  let longestFlat = 0;
  const progress = (): void => {
    longestFlat = Math.max(longestFlat, (sim.tick - lastProgressTick) / TICKS_PER_MINUTE);
    lastProgressTick = sim.tick;
  };
  const stamp = (key: keyof Milestones): void => {
    if (milestones[key] === undefined) {
      milestones[key] = sim.tick / TICKS_PER_MINUTE;
      progress();
    }
  };
  const end = minutes * TICKS_PER_MINUTE;
  let colonyStage = 0;
  let processed = 0;

  while (sim.tick < end) {
    if (sim.tick % (5 * TICKS_PER_MINUTE) === 0) worthSamples.push(worth(content, sim.s));
    // Read new events for the ledger.
    for (; processed < sim.log.length; processed++) {
      const e = sim.log[processed]!;
      if (e.type === 'Sold') {
        income.mining += e.credits;
        stamp('firstSale');
      } else if (e.type === 'ContractCompleted') {
        income.contracts += e.credits;
        stamp('firstContract');
      } else if (e.type === 'EnemyDestroyed') {
        income.bounties += e.bounty;
        stamp('firstKill');
        if (engagedAt && engagedAt.id === e.enemy) (ttk[engagedAt.def] ??= []).push((sim.tick - engagedAt.tick) / 30);
        engagedAt = null;
      } else if (e.type === 'DroneSold') income.drones += e.credits;
      else if (e.type === 'FleetSold') income.fleet += e.credits;
      else if (e.type === 'Salvaged') income.salvage += e.credits;
      else if (e.type === 'ShipDisabled') {
        losses.tows++;
        losses.towFees += e.fee;
        losses.cargoLost += Object.values(e.lost).reduce((a, b) => a + b, 0);
        phase = 'docked';
        wait = react;
      } else if (e.type === 'ShipCaptured') stamp('firstCapture');
      else if (e.type === 'ModuleInstalled' || e.type === 'HullBought' || e.type === 'DroneBought' || e.type === 'Built') progress();
    }
    if (wait > 0) {
      wait--;
      sim.step(HOLD);
      continue;
    }
    // Docking and undocking take a few seconds now (M7-STATION-PILOT): the agent lets the autopilot finish, as a player
    // who does not skip would; its stick is ignored meanwhile.
    if (sim.s.docking !== null) {
      sim.step(HOLD);
      continue;
    }
    const s = sim.s;
    const stats = shipStats(content, s);
    const enemy = s.encounter.enemy;
    const station = dockStation(s, content);

    // Pirates: fight if healthy (and armed), otherwise run for the station.
    if (enemy && s.dockedAt === null) {
      const healthy = s.combat.hull >= stats.hullMax * 1000 * brave && stats.weapon !== null;
      if (healthy) {
        if (s.target !== enemy.id) sim.cmd({ type: 'SelectTarget', target: enemy.id });
        if (!sim.s.combat.firing) sim.cmd({ type: 'SetFiring', firing: true });
        if (!engagedAt || engagedAt.id !== enemy.id) engagedAt = { id: enemy.id, def: enemy.def, tick: sim.tick };
        const d = Math.hypot(enemy.x - s.ship.x, enemy.y - s.ship.y);
        const range = stats.weapon!.range * 0.8;
        sim.step(d > range ? pilot.fly(s, enemy.x, enemy.y, range * 0.8).input : HOLD);
      } else {
        const go = pilot.fly(s, station.x, station.y, station.dockRadius - 25);
        if (go.arrived) {
          sim.cmd({ type: 'Dock', station: station.id });
          phase = 'docked';
        } else sim.step(go.input);
      }
      continue;
    }

    if (phase === 'docked' || s.dockedAt !== null) {
      // Sell, repair, take jobs, upgrade, then leave.
      if (s.dockedAt === null) {
        const go = pilot.fly(s, station.x, station.y, station.dockRadius - 25);
        if (go.arrived) sim.cmd({ type: 'Dock', station: station.id });
        else sim.step(go.input);
        continue;
      }
      // Hand in jobs before selling, or the delivery goes to the market.
      if (plan.contracts) for (const c of [...sim.s.contracts.accepted]) sim.cmd({ type: 'CompleteContract', contract: c.id });
      if (cargoUsed(sim.s.cargo) > 0) sim.cmd({ type: 'SellAll', quoteVersion: sim.s.markets[station.id]!.version });
      if (sim.s.combat.hull < stats.hullMax * 1000) sim.cmd({ type: 'Repair' });
      if (plan.contracts) {
        // Take a raw-ore delivery; turn down what cannot be mined so the board refills (as a person would).
        for (let tries = 0; tries < 3 && sim.s.contracts.accepted.length === 0; tries++) {
          const board = sim.s.contracts.boards[station.id]?.offers ?? [];
          const doable = board.find((c) => c.terms.kind === 'deliver' && content.resources.get(c.terms.resource)?.kind === 'raw' && c.terms.units <= shipStats(content, sim.s).cargoCapacity);
          if (doable) sim.cmd({ type: 'AcceptContract', contract: doable.id });
          else if (board[0]) sim.cmd({ type: 'DeclineContract', contract: board[0].id });
        }
      }
      // When could this pilot first pay for an extra spot on the ship it flies (whether or not its plan buys one)?
      const locked = shipHull(content, sim.s).extraMounts.find((m) => !sim.s.openedSpots.includes(m.id));
      if (locked && openSpotQuote(content, sim.s, sim.s.activeShipId, locked.id).blocker === null) {
        stamp('spotAffordable');
        spotAffordable[sim.s.hullId] ??= sim.tick / TICKS_PER_MINUTE;
      }
      const next = plan.upgrades[upgradeIndex];
      if (next) {
        const cushion = 150;
        if (next.kind === 'spot') {
          const quote = openSpotQuote(content, sim.s, sim.s.activeShipId, next.spot);
          const spare = (): string | undefined => Object.entries(sim.s.modules).find(([i, d]) => d === next.module && !Object.values(sim.s.fit).includes(i) && !sim.s.hangar.some((h) => Object.values(h.fit).includes(i)))?.[0];
          const extra = spare() === undefined ? content.modules.get(next.module)!.price : 0;
          if (quote.blocker === null && quote.price !== null && sim.s.credits >= quote.price + extra + cushion && sim.cmd({ type: 'OpenExtraSpot', ship: sim.s.activeShipId, spot: next.spot, expectedFitVersion: sim.s.fitVersion, quotedPrice: quote.price })) {
            stamp('firstSpot');
            purchases.push({ what: `extra spot ${next.spot}`, minute: sim.tick / TICKS_PER_MINUTE });
            if (spare() === undefined) sim.cmd({ type: 'BuyModule', module: next.module });
            const inst = spare();
            if (inst) sim.cmd({ type: 'Install', slot: next.spot, instance: inst, expectedFitVersion: sim.s.fitVersion });
            progress();
            upgradeIndex++;
          }
        } else if (next.kind === 'module') {
          const price = content.modules.get(next.module)!.price;
          if (sim.s.credits >= price + cushion && sim.cmd({ type: 'BuyModule', module: next.module })) {
            const inst = Object.entries(sim.s.modules).filter(([, d]) => d === next.module).map(([i]) => i).find((i) => !Object.values(sim.s.fit).includes(i))!;
            if (next.replace && sim.s.fit[next.slot]) sim.cmd({ type: 'Uninstall', slot: next.slot, expectedFitVersion: sim.s.fitVersion });
            if (sim.cmd({ type: 'Install', slot: next.slot, instance: inst, expectedFitVersion: sim.s.fitVersion })) {
              stamp('firstUpgrade');
              purchases.push({ what: content.modules.get(next.module)!.name, minute: sim.tick / TICKS_PER_MINUTE });
              progress();
            }
            upgradeIndex++;
          }
        } else {
          const hull = content.hulls.get(next.hull)!;
          // Keep enough for the lasers the new hull needs, so it can work the moment it is bought.
          const slots = hull.slots.filter((x) => x.type === 'mining').length;
          const lasers = Math.max(0, slots - 1) * content.modules.get('module.mining.laser-mk2')!.price;
          if (sim.s.credits >= hull.price + lasers + cushion && sim.cmd({ type: 'BuyHull', hull: next.hull })) {
            const shipId = sim.s.hangar.at(-1)!.id;
            // Strip the useful modules here, switch, then fill every mining slot and a utility slot there.
            const carried: string[] = [];
            for (const [slot, inst] of Object.entries(sim.s.fit)) {
              const def = sim.s.modules[inst]!;
              if ((def === 'module.mining.laser-mk2' || def === 'module.utility.cargo-rack') && sim.cmd({ type: 'Uninstall', slot, expectedFitVersion: sim.s.fitVersion })) carried.push(inst);
            }
            if (sim.cmd({ type: 'SwitchShip', ship: shipId })) {
              stamp('secondShip');
              if (hull.class === 'M') stamp('mediumHull');
              if (hull.price >= 18000) stamp('bigHull');
              if (hull.class === 'H') stamp('heavyHull');
              for (const slot of hull.slots) {
                if (slot.type !== 'mining' && slot.type !== 'utility') continue;
                const want = slot.type === 'mining' ? 'module.mining.laser-mk2' : 'module.utility.cargo-rack';
                if (slot.type === 'utility' && Object.values(sim.s.fit).some((i) => sim.s.modules[i] === want)) continue;
                let inst = carried.find((i) => sim.s.modules[i] === want && !Object.values(sim.s.fit).includes(i));
                if (!inst && slot.type === 'mining' && sim.cmd({ type: 'BuyModule', module: want })) inst = Object.entries(sim.s.modules).find(([i, d]) => d === want && !Object.values(sim.s.fit).includes(i) && !sim.s.hangar.some((h) => Object.values(h.fit).includes(i)))?.[0];
                if (inst) sim.cmd({ type: 'Install', slot: slot.id, instance: inst, expectedFitVersion: sim.s.fitVersion });
              }
              // The old ship goes to the broker: a player keeps one or two, not a museum.
              const old = sim.s.hangar.find((h) => h.id !== shipId && h.job === null && h.station === station.id);
              if (old && sim.s.hangar.length > 1) sim.cmd({ type: 'SellShip', ship: old.id });
              purchases.push({ what: hull.name, minute: sim.tick / TICKS_PER_MINUTE });
              progress();
            }
            upgradeIndex++;
          }
        }
      }
      // Colony: claim, power, a drone bay, then drones, as money allows.
      if (plan.colony) colonyStage = colonyWork(sim, content, colonyStage, stamp);
      sim.cmd({ type: 'Undock' });
      phase = plan.colony && colonyStage > 0 && colonyStage < 9 ? 'to-colony' : 'to-rock';
      wait = react;
      continue;
    }

    if (phase === 'to-colony') {
      const site = content.sectors.get(s.sectorId)!.claimSites[0]!;
      const go = pilot.fly(s, site.x, site.y + site.manageRadius - 40, 25);
      if (!go.arrived) {
        sim.step(go.input);
        continue;
      }
      colonyStage = colonyWork(sim, content, colonyStage, stamp);
      // Still carrying something the colony did not take (not ferrite): sell it.
      phase = cargoUsed(sim.s.cargo) > 0 ? 'to-dock' : 'to-rock';
      wait = react;
      continue;
    }

    if (plan.hunt && phase === 'to-rock' && colonyStage >= 2) {
      // Hunters patrol outside the safe zone and mine a little between raids.
      const spot = { x: station.x + 600, y: station.y + 400 };
      const go = pilot.fly(s, spot.x, spot.y, 40);
      sim.step(go.input);
      if (go.arrived && cargoUsed(s.cargo) === 0 && s.encounter.nextSpawnTick !== null) phase = 'to-rock';
      if (s.combat.hull < stats.hullMax * 1000 * 0.6) phase = 'to-dock';
      continue;
    }

    const full = cargoUsed(s.cargo) >= stats.cargoCapacity;
    // Colonists feed the refinery first: ore goes to the rock, not the market, until the drones run it.
    if (full && plan.colony && colonyStage >= 3 && colonyStage < 9 && (s.cargo['resource.ferrite-ore'] ?? 0) > 0 && phase !== 'to-dock') {
      phase = 'to-colony';
      continue;
    }
    if (full || phase === 'to-dock') {
      phase = 'to-dock';
      const go = pilot.fly(s, station.x, station.y, station.dockRadius - 25);
      if (go.arrived) {
        sim.cmd({ type: 'Dock', station: station.id });
        phase = 'docked';
      } else sim.step(go.input);
      continue;
    }

    // Pick a rock: the contract's ore, or the favourite, else the nearest with anything left.
    const want = plan.contracts && s.contracts.accepted[0]?.terms.kind === 'deliver' ? s.contracts.accepted[0].terms.resource : plan.colony ? 'resource.ferrite-ore' : favourite;
    let target = s.asteroids.find((a) => a.id === rock && a.remaining > 0);
    if (!target) {
      const live = s.asteroids.filter((a) => a.remaining > 0 && !unreachable.has(a.id));
      const near = (list: typeof live): (typeof live)[number] | undefined => list.sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0];
      target = near(live.filter((a) => a.resource === want && Math.hypot(a.x - station.x, a.y - station.y) < 1400)) ?? near(live);
      rock = target?.id ?? null;
      if (!target) {
        sim.step(HOLD);
        continue;
      }
      wait = react;
    }
    // Stop inside mining range but outside the two hulls touching (big hulls cannot get as close).
    const miningRange = content.sectors.get(s.sectorId)!.miningRange;
    const touching = target.radius + content.hulls.get(s.hullId)!.collisionRadius + 4;
    const reach = Math.max(miningRange + target.radius - 12, touching);
    const inRange = Math.hypot(target.x - s.ship.x, target.y - s.ship.y) - target.radius <= miningRange - 2;
    if (!s.mining.active) {
      const go = steer(s, target.x, target.y, reach);
      if (inRange) {
        stuckTicks = 0;
        if (s.target !== target.id) sim.cmd({ type: 'SelectTarget', target: target.id });
        if (!sim.cmd({ type: 'StartMining' })) rock = null;
        sim.step(HOLD);
      } else {
        stuckTicks = Math.hypot(s.ship.vx, s.ship.vy) < 6 ? stuckTicks + 1 : 0;
        if (stuckTicks > 90) {
          unreachable.add(target.id);
          rock = null;
          stuckTicks = 0;
        }
        sim.step(go.input);
      }
      continue;
    }
    sim.step(HOLD);
  }
  worthSamples.push(worth(content, sim.s));
  longestFlat = Math.max(longestFlat, (sim.tick - lastProgressTick) / TICKS_PER_MINUTE);
  return { agent: planName, seed, minutes, worth: worthSamples, credits: sim.s.credits, milestones, income, losses, ttk, longestFlat, purchases, spotAffordable };
}

/** Hunters only stake the claim (to draw raiders); they build nothing. */
function planHuntOnly(sim: Sim): boolean {
  return (sim as Sim & { huntOnly?: boolean }).huntOnly === true;
}

/** Colony steps, each tried when the agent is at the rock or docked: claim, build, drones, jobs. Returns the next stage. */
function colonyWork(sim: Sim, content: Content, stage: number, stamp: (k: keyof Milestones) => void): number {
  const site = content.sectors.get('sector.anchor.dock-nine')!.claimSites[0]!;
  const near = sim.s.dockedAt === null && Math.hypot(sim.s.ship.x - site.x, sim.s.ship.y - site.y) <= site.manageRadius;
  // The colonist works one rock: the home claim (several claims are a chapter 4 matter).
  const colony = colonyAt(sim.s, site.id);
  const plates = (): number => colony?.storage['resource.ferrite-plates'] ?? 0;
  if (stage === 0) return sim.s.credits >= 400 ? 1 : 0;
  if (!near) return stage;
  if (stage === 1 && sim.cmd({ type: 'Claim', site: site.id })) return 2;
  if (stage === 2 && planHuntOnly(sim)) return 2;
  if (stage === 2) {
    const b = colonyAt(sim.s, site.id)!.buildings;
    if (!b.some((x) => x.def === 'building.industry.refinery')) sim.cmd({ type: 'Build', def: 'building.industry.refinery', socket: 0 });
    if (!colonyAt(sim.s, site.id)!.buildings.some((x) => x.def === 'building.power.solar-array')) sim.cmd({ type: 'Build', def: 'building.power.solar-array', socket: 1 });
    const ref = colonyAt(sim.s, site.id)!.buildings.find((x) => x.def === 'building.industry.refinery');
    if (ref && ref.recipe === null) sim.cmd({ type: 'SetRecipe', building: ref.id, recipe: 'recipe.ferrite-plates' });
    return colonyAt(sim.s, site.id)!.buildings.length >= 2 ? 3 : 2;
  }
  // Feed the refinery with what the hold carries.
  const ore = sim.s.cargo['resource.ferrite-ore'] ?? 0;
  if (ore > 0) sim.cmd({ type: 'Transfer', resource: 'resource.ferrite-ore', units: ore, direction: 'to-colony' });
  if (stage === 3 && plates() >= 6 && sim.s.credits >= 500 && sim.cmd({ type: 'Build', def: 'building.industry.drone-bay', socket: 2 })) return 4;
  if (stage === 4 && sim.s.credits >= 1250 && sim.cmd({ type: 'BuyDrone', def: 'drone.mining.mk1' })) {
    stamp('firstDrone');
    const d = colonyAt(sim.s, site.id)!.drones.at(-1)!;
    sim.cmd({ type: 'AssignDrone', drone: d.id, task: { kind: 'mine', resource: 'resource.ferrite-ore' } });
    return 5;
  }
  if (stage === 5 && sim.s.credits >= 900 && sim.cmd({ type: 'BuyDrone', def: 'drone.cargo.mk1' })) {
    const d = colonyAt(sim.s, site.id)!.drones.at(-1)!;
    sim.cmd({ type: 'AssignDrone', drone: d.id, task: { kind: 'sell', resource: 'resource.ferrite-plates', station: 'station.anchor.dock-nine' } });
    return 9;
  }
  void content;
  return stage;
}
