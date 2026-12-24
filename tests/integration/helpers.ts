import { readdirSync, readFileSync } from 'node:fs';
import type { RawContent } from '../../src/content/load.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { storageCapacity, storageUsed } from '../../src/domain/colony.ts';
import type { Content } from '../../src/domain/content-types.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { hostileById } from '../../src/domain/hostiles.ts';
import { onLead } from '../../src/domain/missions.ts';
import { cargoUsed, type GameEvent, type GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { shipHull } from '../../src/domain/extra-spots.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

let counter = 0;
type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;

/** Unique per test run, so ids never collide with commands recorded inside fixture saves. */
const RUN = `${Date.now().toString(36)}${process.pid.toString(36)}`;

export function cmd(body: Body, id = `test-cmd.${RUN}.${counter++}`): Command {
  return { ...body, id } as Command;
}

/** Apply a command that must succeed. */
export function must(content: Content, state: GameState, body: Body): GameState {
  const r = applyCommand(content, state, cmd(body));
  if (!r.ok) throw new Error(`${body.type} failed: ${r.code} ${r.detail}`);
  return r.value.state;
}

/**
 * Brrk's first contact opens on the translator introduction (M5-VOICE-01): garble, ask PIP, smack the translator,
 * "does it work?", "go on". Walks those four replies, checking each is asked where expected, and returns the state at
 * Brrk's real opening line ("hail") with the translator fixed.
 */
export const TRANSLATOR_INTRO: readonly (readonly [node: string, choice: string])[] = [['static', 'ask-pip'], ['pip-fix', 'smack'], ['booting', 'working'], ['mostly', 'go-on']];
export function pastTranslator(content: Content, state: GameState): GameState {
  let s = state;
  for (const [node, choice] of TRANSLATOR_INTRO) {
    if (s.dialogue?.id !== 'dialogue.brrk.first-contact' || s.dialogue.node !== node) throw new Error(`translator intro: expected node ${node}, at ${JSON.stringify(s.dialogue)}`);
    s = must(content, s, { type: 'ResolveChoice', dialogue: s.dialogue.id, node, choice });
  }
  if (s.dialogue?.node !== 'hail' || s.flags['translator.fixed'] !== true) throw new Error('translator intro: should end at Brrk\'s hail with the translator fixed');
  return s;
}

export function steps(content: Content, state: GameState, input: FlightInput, n: number, events: GameEvent[] = []): GameState {
  let s = state;
  for (let i = 0; i < n; i++) {
    const out = stepWorld(content, s, input);
    s = out.state;
    events.push(...out.events);
  }
  return s;
}

const IDLE: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };

/**
 * Holding station and steering to aim (M6-COMBAT-01b: turning is fully manual, the ship never turns itself): a light
 * touch on the stick toward (x, y), braking, turns the nose at the hull's own rate without surging. As tools/balance/ttk.ts `aim`.
 */
export function aimAt(state: GameState, x: number, y: number): FlightInput {
  const dx = x - state.ship.x;
  const dy = y - state.ship.y;
  const d = Math.hypot(dx, dy);
  return d === 0 ? IDLE : { thrust: { x: (dx / d) * 0.2, y: (dy / d) * 0.2 }, brake: true };
}

/** `aimAt` the selected hostile, if there is one; otherwise the stick at rest, braking. */
export function aimAtTarget(state: GameState): FlightInput {
  const t = hostileById(state, state.target);
  return t === null ? IDLE : aimAt(state, t.x, t.y);
}

/**
 * Autopilot for tests: steer straight at a point until within `distance`, then brake to rest. Gives up after 200 s
 * of flight (100 s before every sector doubled, M6-WORLD-SCALE: twice the distance at the same speed).
 */
export function flyTo(content: Content, state: GameState, x: number, y: number, distance: number): GameState {
  let s = state;
  for (let i = 0; i < 6000; i++) {
    const dx = x - s.ship.x;
    const dy = y - s.ship.y;
    const d = Math.hypot(dx, dy);
    if (d <= distance) break;
    const speed = Math.hypot(s.ship.vx, s.ship.vy);
    // Brake early enough to stop inside the target distance.
    const mustBrake = speed > 8 && d - distance < (speed * speed) / (2 * 200) + 4;
    const input: FlightInput = mustBrake ? IDLE : { thrust: { x: dx / d, y: dy / d }, brake: false };
    s = stepWorld(content, s, input).state;
  }
  return steps(content, s, IDLE, 40);
}

/** Invariants that must hold after any sequence of commands and ticks. */
export function assertInvariants(content: Content, state: GameState): void {
  const problems: string[] = [];
  if (!Number.isSafeInteger(state.credits) || state.credits < 0) problems.push(`credits ${state.credits}`);
  for (const [r, n] of Object.entries(state.cargo)) if (!Number.isSafeInteger(n) || n <= 0) problems.push(`cargo ${r}=${n}`);
  const stats = shipStats(content, state);
  if (cargoUsed(state.cargo) > stats.cargoCapacity) problems.push('cargo over capacity');
  if (stats.powerUsed > stats.powerBudget) problems.push('power over budget');
  const fitted = Object.values(state.fit);
  if (new Set(fitted).size !== fitted.length) problems.push('module fitted twice');
  for (const i of fitted) if (state.modules[i] === undefined) problems.push(`fitted unowned ${i}`);
  // Every fitted slot is one of the hull's (M6-HARDPOINTS-01: a test that sets a fit by hand cannot fly a gun on a slot
  // the hull no longer has). M6-HARDPOINTS-02: the hull with the ship's opened extra spots.
  const hull = content.hulls.has(state.hullId) ? shipHull(content, state) : undefined;
  for (const slot of Object.keys(state.fit)) if (!hull?.slots.some((x) => x.id === slot)) problems.push(`fitted slot ${slot} not on ${state.hullId}`);
  // M6-HARDPOINTS-03: every ship keeps one fee per opened spot, and none for a spot that is not open.
  for (const ship of [{ name: state.shipName, openedSpots: state.openedSpots, spotFees: state.spotFees }, ...state.hangar]) {
    const keys = Object.keys(ship.spotFees);
    if (keys.length !== ship.openedSpots.length || !ship.openedSpots.every((id) => Number.isSafeInteger(ship.spotFees[id]) && ship.spotFees[id]! >= 0)) problems.push(`spot fees ${keys.join()} do not match the ${ship.name}'s opened spots ${ship.openedSpots.join()}`);
  }
  for (const a of state.asteroids) if (a.remaining < 0 || a.remaining > a.initialYield || !Number.isSafeInteger(a.remaining)) problems.push(`asteroid ${a.id} remaining ${a.remaining}`);
  for (const m of Object.values(state.markets)) for (const [r, n] of Object.entries(m.stock)) if (!Number.isSafeInteger(n) || n < 0) problems.push(`stock ${r}=${n}`);
  for (const v of Object.values(state.ship)) if (!Number.isFinite(v)) problems.push('ship not finite');
  if (state.mining.active && state.dockedAt !== null) problems.push('mining while docked');
  // M7-WORLDBREAKER-02: a rock in the jaws only on a hull with jaws, never mined at once, never more than was caught.
  const held = state.systems.cradle;
  if (held !== null) {
    if (content.hulls.get(state.hullId)?.grip == null) problems.push('a rock held by a hull without jaws');
    if (state.mining.active) problems.push('mining with a rock in the jaws');
    if (!Number.isSafeInteger(held.units) || held.units < 1 || held.chipped < 0 || held.units + held.chipped > held.captured) problems.push(`held rock units ${held.units}+${held.chipped} of ${held.captured}`);
    if (held.crushing && state.dockedAt !== null) problems.push('crushing while docked');
  }
  if (new Set(state.colonies.map((c) => c.site)).size !== state.colonies.length) problems.push('a rock claimed twice');
  if (state.colonies.length > state.claimSlots) problems.push('more claims than the licence');
  for (const c of state.colonies) {
    for (const [r, n] of Object.entries(c.storage)) if (!Number.isSafeInteger(n) || n <= 0) problems.push(`colony ${r}=${n}`);
    if (storageUsed(c) > storageCapacity(content, c)) problems.push('colony storage over capacity');
    if (new Set(c.buildings.map((b) => b.socket)).size !== c.buildings.length) problems.push('two buildings on one socket');
    for (const b of c.buildings) if (b.reserved !== null && b.recipe === null && content.buildings.get(b.def)!.fuel === null) problems.push('reserved inputs without a recipe');
  }
  if (problems.length > 0) throw new Error(`invariant broken: ${problems.join('; ')}`);
}

/** Ore is conserved: everything missing from rocks is in the hold or was sold into station stock. */
export function totalOre(content: Content, state: GameState, initial: GameState): number {
  const inRocks = state.asteroids.reduce((sum, a) => sum + a.remaining, 0);
  const stockGain = Object.entries(state.markets).reduce((sum, [id, m]) => sum + Object.entries(m.stock).reduce((s, [r, n]) => s + n - (initial.markets[id]!.stock[r] ?? 0), 0), 0);
  void content;
  return inRocks + cargoUsed(state.cargo) + stockGain;
}

/** Every content file read fresh from disk (every dialogue in content/dialogues), for validation tests that break a copy. */
export function rawContent(): RawContent {
  const read = (f: string): unknown => JSON.parse(readFileSync(`content/${f}`, 'utf8'));
  const dialogues = readdirSync('content/dialogues').filter((f) => f.endsWith('.json')).sort().map((f) => read(`dialogues/${f}`));
  return { resources: read('resources.json'), modules: read('modules.json'), hulls: read('hulls.json'), sectors: read('sectors.json'), dialogues, buildings: read('buildings.json'), recipes: read('recipes.json'), drones: read('drones.json'), enemies: read('enemies.json'), contracts: read('contracts.json'), factions: read('factions.json'), fleet: read('fleet.json'), languages: read('languages.json'), systems: read('systems.json'), tutorial: read('tutorial.json'), missions: read('missions.json'), supplies: read('supplies.json'), newGame: read('new-game.json'), portraits: read('portraits.json'), scenarios: read('scenarios.json'), combat: read('combat.json'), expeditions: read('expeditions.json'), shipyard: read('shipyard.json'), species: read('species.json'), fauna: read('fauna.json'), vaults: read('vaults.json'), monitors: read('monitors.json'), pilot: read('pilot.json'), randomEncounters: read('random-encounters.json'), illustrations: read('illustrations.json'), hullArcs: read('hull-arcs.json'), hullTurning: read('hull-turning.json'), sigils: read('sigils.json'), ambience: read('ambience.json'), mastery: read('mastery.json'), specialists: read('specialists.json'), cosmetics: read('cosmetics.json'), electives: read('electives.json') };
}

/**
 * The starting Kestrel with its autocannon on the fixed nose mount (weapon-1), as the game began before M7-MAIN-GUNS
 * put it on the main mount (extra-2). For tests of a gun with a limited arc (out of arc, the nose gun's gimbal), which
 * a main gun, firing all round, never shows. The gun on the nose fires Auto by default.
 */
export function onNoseGun(state: GameState): GameState {
  const gun = state.fit['extra-2'];
  if (gun === undefined) return state;
  const { 'extra-2': _main, ...rest } = state.fit;
  void _main;
  return { ...state, fit: { ...rest, 'weapon-1': gun }, fitVersion: state.fitVersion + 1 };
}

/**
 * A pilot past chapter 1's story gates: holds the claim deed and may use the Cinder lane.
 * System tests use it so they exercise claims and lanes without replaying the campaign;
 * the campaign itself is tested in missions.test.ts.
 */
export function openWorld(state: GameState): GameState {
  return { ...state, flags: { ...state.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
}

/**
 * Station markets as an older save wrote them: a good this build newly lists (lure ore at Farwatch Lab, M6-FAUNA-MIMIC)
 * joins a loaded save's market at its listed stock (save-codec `withNewContent`), so migration tests that compare a
 * loaded save with the file leave those listings out of the comparison and check everything else.
 */
export function withoutNewListings<T>(markets: T): T {
  // Helix Gate's capital sections came with Red Meridian (M8-WORLD-RED); Farwatch Lab's relic specimens with the
  // Collector's Eye (M8-ENDGAME C2).
  const NEW = ['resource.lure-ore', 'resource.capital-section', 'resource.relic-specimen'];
  // Stations added since (their empty markets are filled in on load): the Ninth, a sigil sanctum (M7-SANCTUM-01); the
  // Charter Ring and the Den (M8-WORLD-RED); Gatewatch, the Choir's camp at the Broken Gate (M8-WORLD-TERMINUS).
  const NEW_STATIONS = ['station.drift.ninth', 'station.red-meridian.charter-ring', 'station.red-meridian.den', 'station.terminus.gatewatch'];
  // Goods newly listed at one station only (M8-SIDE-EARLY-1): copper wire at Dock Nine and the Foundry Exchange (Debt
  // of Steel), the bell crates' buyer at Crown Watch (A Quiet Crossing). Elsewhere those goods are still compared.
  const NEW_AT: Readonly<Record<string, readonly string[]>> = { 'station.anchor.dock-nine': ['resource.copper-wire'], 'station.cinder.foundry-exchange': ['resource.copper-wire'], 'station.kepler.crown-watch': ['resource.bell-crate'] };
  return Object.fromEntries(Object.entries(markets as Record<string, { stock: Record<string, number> }>).filter(([id]) => !NEW_STATIONS.includes(id)).map(([id, m]) => [id, { ...m, stock: Object.fromEntries(Object.entries(m.stock).filter(([r]) => !NEW.includes(r) && !(NEW_AT[id] ?? []).includes(r))) }])) as T;
}

/**
 * Takes the schema-36 hostile flight state (velocity, spin, throttle, side thrusters) off every hostile in a save
 * payload, so a test can seal the payload as a save written before M7-AI-FLIGHT.
 */
export function withoutHostileFlight(payload: Record<string, unknown>): void {
  const encounter = payload['encounter'] as { enemy: Record<string, unknown> | null; wing: Record<string, unknown>[] } | undefined;
  for (const e of [encounter?.enemy ?? null, ...(encounter?.wing ?? [])]) {
    if (e === null) continue;
    for (const key of ['vx', 'vy', 'spin', 'throttle', 'strafe']) Reflect.deleteProperty(e, key);
  }
}

/**
 * Takes the schema-39 fields (M8-ENDGAME E1a: `legacy`, `electives`, `livery`, the pilot's `title` and `decal`, each
 * parked ship's `livery` and each fleet job's `profit`) off a save payload, so a test can seal it as an older save.
 */
export function withoutEndgameRecord(payload: Record<string, unknown>): void {
  for (const key of ['legacy', 'electives', 'livery']) Reflect.deleteProperty(payload, key);
  const pilot = payload['pilot'] as Record<string, unknown> | undefined;
  if (pilot !== undefined) for (const key of ['title', 'decal']) Reflect.deleteProperty(pilot, key);
  for (const sh of (payload['hangar'] as Record<string, unknown>[] | undefined) ?? []) {
    Reflect.deleteProperty(sh, 'livery');
    const job = sh['job'] as Record<string, unknown> | null;
    if (job !== null && job !== undefined) Reflect.deleteProperty(job, 'profit');
  }
}

/**
 * The active missions without the side jobs only offered as Leads, not taken (M8-SIDE-EARLY-1: from chapter 1 a save
 * carries side quests as leads, so "the next chapter begins" is read from what the captain is actually on).
 */
export function activeMain(content: Content, state: GameState): string[] {
  return Object.keys(state.missions.active).filter((id) => !onLead(content, state, id));
}
