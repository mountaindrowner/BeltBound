import { applyCommand, type Command } from './commands.ts';
import type { Content, EnemyDef, HullDef, HullSlotDef, ModuleDef } from './content-types.ts';
import type { FlightInput } from './flight.ts';
import { simFields } from './hostile-log.ts';
import { generateSectorRocks, createNewGame } from './new-game.ts';
import { FOUND_PREFIX, windowOf } from './random-encounters.ts';
import { arenaGround, DUEL_DISTANCE, pinned, postBoss, postDuel, SIM_BOSS_RADIUS, SIM_COMMANDS, SIM_START, SIM_SECTOR, towEvent, WING_SPACING } from './sim.ts';
import { fail, NO_PILOT_FIRE, ok, type EnemyState, type GameEvent, type GameState, type Result } from './state.ts';
import { RESTOCKED } from './missile-racks.ts';
import { evaluateFit, shipStats, slotBlocker } from './stats.ts';
import { fireModesProblem, type FireModes } from './fire-modes.ts';
import { stepWorld, type WorldRules } from './world-step.ts';

/**
 * The combat tester (owner, 2026-12-08: "Could you build a combat tester off the main menu that has options to select
 * all the ships so I can test things?"). Pure.
 *
 * A tester round flies a throwaway state: a fresh `createNewGame` laid out as the battle sim's arena (`arenaGround`,
 * open Shale space with a few rocks kept for cover), with any hull, any fit the hull can take, and any hostiles the
 * battle sim can field (`simFields`), posted with the sim's own helpers. It is stepped by the same `stepWorld` and
 * commands as the game. The player's state is never read or written: the application layer (src/application/game.ts)
 * holds the round beside the real game, and the app never saves while it is open.
 *
 * The cheats (`TesterCheats`) live on the round, never in `GameState`, so no save can carry them: "can't die" is a
 * `WorldRules` flag on the tick (the hull holds at 1 point), "endless Arcshell" and "no heat" put the shield back to
 * full and the crystal back to cold after each tick and command.
 */

/** The most hostiles a tester round fields at once. */
export const TESTER_MAX_FOES = 5;
/** Where the hostiles start, in world units ahead of the ship (the sim's duel distance is the default). */
export const TESTER_DISTANCES = [200, DUEL_DISTANCE, 500, 800] as const;
/** Rocks kept for cover: the nearest few within this far of the start, clear of the ship and the hostiles' posts. */
export const TESTER_ROCK_RADIUS = 650;
export const TESTER_ROCK_COUNT = 8;
const ROCK_CLEARANCE = 70;
/** The gun the tester's Standard fit puts on every mount that takes it (hulls carry no stock guns in content). */
export const STANDARD_GUN = 'module.weapon.autocannon-mk1';
/** The slot kinds the tester fits (mining slots stay empty: the arena is for fighting). */
const FITTED_SLOTS: ReadonlySet<HullSlotDef['type']> = new Set(['weapon', 'utility', 'sigil']);
const REFUSED = 'The tester is for fighting only';

/**
 * The rock field (M7-WORLDBREAKER-03, docs/design/worldbreaker-rock-capture-2026-12.md): the tester is also how the
 * owner tries rock capture, since the campaign does not hand out the Worldbreaker yet. Its whole rocks are laid out
 * ahead of the ship's nose (east), offsets in world units from the start: three meteoroids (the first already in a
 * Worldbreaker's reach), three rocks either side of a clear lane and one boulder at its end, all on a phone's screen.
 * They are real rocks of the arena sector, moved, so their looks, yields and sealed cores are the sector's own. There is
 * no station in the arena, so no dock to sell at.
 */
export const TESTER_FIELD: readonly { readonly kind: 'small' | 'medium' | 'large'; readonly dx: number; readonly dy: number }[] = [
  { kind: 'small', dx: 90, dy: 0 },
  { kind: 'small', dx: 140, dy: -120 },
  { kind: 'small', dx: 150, dy: 120 },
  { kind: 'medium', dx: 220, dy: -105 },
  { kind: 'medium', dx: 240, dy: 115 },
  { kind: 'medium', dx: 330, dy: -130 },
  { kind: 'large', dx: 330, dy: 0 },
];
/** With the rock field, each empty mining slot gets this tool while the hull's power lasts (the jaw cutters crush with it). */
export const TESTER_MINING_TOOL = 'module.mining.laser-mk1';
/** Cover rocks closer than this to a field rock are left out. */
const FIELD_CLEARANCE = 80;

/** The commands a tester round takes: the battle sim's, and the rock capture commands for trying the Worldbreaker. */
export const TESTER_COMMANDS: ReadonlySet<Command['type']> = new Set([...SIM_COMMANDS, 'GrabRock', 'ReleaseRock', 'CrushRock']);

export interface TesterCheats {
  /** The hull never drops below 1 point. */
  readonly keepHull: boolean;
  /** The Arcshell (shield) is back to full after every tick and command. */
  readonly endlessArcshell: boolean;
  /** The crystal (heat) is back to cold after every tick and command: no lockout, full output. */
  readonly noHeat: boolean;
}

export const NO_CHEATS: TesterCheats = Object.freeze({ keepHull: false, endlessArcshell: false, noHeat: false });

/** What the setup screen chose. `fit`: slot id to module id, only the filled slots. `enemies`: definition ids, the first leads. */
export interface TesterSetup {
  readonly hull: string;
  readonly fit: Readonly<Record<string, string>>;
  /** Fire mode per gun slot (M7-COMBAT-FIREMODES, src/domain/fire-modes.ts); a slot not listed takes its mount's default. */
  readonly fireModes?: FireModes | undefined;
  readonly enemies: readonly string[];
  readonly distance: number;
  readonly cheats: TesterCheats;
  /**
   * The rock field (`TESTER_FIELD`), with mining tools in the empty mining slots; with it the round may field no
   * enemies at all, and the hold fills from crushing (the arena's other rewards stay pinned). Absent = off.
   */
  readonly rockField?: boolean | undefined;
}

/** A tester round: the throwaway state and what the tester keeps beside it. */
export interface TesterRound {
  readonly setup: TesterSetup;
  /** The round number this seed came from (the caller's counter). */
  readonly round: number;
  readonly state: GameState;
  /** How many times the hostiles have been posted (each boss post gets its own encounter id). */
  readonly posts: number;
  /** The ship was disabled (no "can't die"): the round stands still until it is reset. */
  readonly lost: boolean;
}

/** A stable string hash (FNV-1a) for the round's seed. */
function hashText(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

const byId = <T extends { readonly id: string }>(a: T, b: T): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Every hull in the game, in content order. */
export function testerHulls(content: Content): readonly HullDef[] {
  return [...content.hulls.values()];
}

/** Every hostile the tester can field: what the battle sim can (ships and creatures that fight on their own). */
export function testerFoes(content: Content): readonly EnemyDef[] {
  return [...content.enemies.values()].filter((d) => simFields(content, d));
}

/** The hull's slots the tester fits: weapon mounts, utility slots and sigil sockets, in the hull's order. */
export function testerSlots(content: Content, hullId: string): readonly HullSlotDef[] {
  return content.hulls.get(hullId)?.slots.filter((s) => FITTED_SLOTS.has(s.type)) ?? [];
}

/** Every module that can go in this slot of this hull on its own (slot family and size; `slotBlocker`). */
export function testerChoices(content: Content, hullId: string, slotId: string): readonly ModuleDef[] {
  if (!testerSlots(content, hullId).some((s) => s.id === slotId)) return [];
  return [...content.modules.values()].filter((m) => slotBlocker(content, hullId, slotId, m.id, {}) === null);
}

/**
 * The tester's Standard fit for a hull: every weapon mount gets an Autocannon Mk I, or where that does not fit the
 * first standard-edition gun that does (never a missile rack), while the hull's power lasts. The main mounts are armed
 * first (owner, 2026-12-09: the main guns are the pilot's own), then the rest in slot order, so a hull whose reactor
 * runs short (the Gnat feeds two of its mounts) always keeps its main gun. Utility slots and sockets stay empty.
 */
export function standardFit(content: Content, hullId: string): Readonly<Record<string, string>> {
  const fit: Record<string, string> = {};
  const slots = testerSlots(content, hullId);
  for (const slot of [...slots.filter((s) => s.mount === 'main'), ...slots.filter((s) => s.mount !== 'main')]) {
    if (slot.type !== 'weapon') continue;
    const choices = testerChoices(content, hullId, slot.id);
    const gun = choices.find((m) => m.id === STANDARD_GUN) ?? choices.find((m) => m.edition === 'standard' && m.effects.weapon !== undefined && m.effects.weapon.missile == null) ?? null;
    if (gun === null) continue;
    const next = { ...fit, [slot.id]: gun.id };
    const stats = evaluateFit(content, hullId, Object.values(next), Object.keys(next));
    if (stats.powerUsed <= stats.powerBudget) fit[slot.id] = gun.id;
  }
  return fit;
}

/** A first setup: the new game's hull with its Standard fit against one of the gentlest hostile. */
export function defaultSetup(content: Content): TesterSetup {
  const hull = content.newGame.hull;
  const foes = testerFoes(content).filter((d) => d.boss === null && d.wildlife === null);
  const first = [...foes].sort((a, b) => (a.hull + a.shield) - (b.hull + b.shield) || byId(a, b))[0] ?? testerFoes(content)[0]!;
  return { hull, fit: standardFit(content, hull), enemies: [first.id], distance: DUEL_DISTANCE, cheats: NO_CHEATS };
}

/** Why this setup cannot be flown, or null. The setup screen shows it and Start refuses with it. */
export function testerBlocker(content: Content, setup: TesterSetup): string | null {
  const hull = content.hulls.get(setup.hull);
  if (!hull) return 'Unknown ship';
  const slots = new Set(testerSlots(content, setup.hull).map((s) => s.id));
  for (const [slotId, moduleId] of Object.entries(setup.fit)) {
    if (!slots.has(slotId)) return `No slot ${slotId} on the ${hull.name}`;
    if (!content.modules.has(moduleId)) return 'Unknown module';
    const blocked = slotBlocker(content, setup.hull, slotId, moduleId, setup.fit);
    if (blocked !== null) return blocked;
  }
  const stats = evaluateFit(content, setup.hull, Object.values(setup.fit), Object.keys(setup.fit));
  if (stats.powerUsed > stats.powerBudget) return `Power deficit: needs ${stats.powerUsed}/${stats.powerBudget}`;
  if (setup.fireModes !== undefined && fireModesProblem(content, { hullId: setup.hull }, setup.fireModes) !== null) return 'Bad fire modes';
  if (setup.rockField !== undefined && typeof setup.rockField !== 'boolean') return 'Bad options';
  if (!Array.isArray(setup.enemies) || setup.enemies.length < (setup.rockField === true ? 0 : 1)) return 'Pick at least one enemy';
  if (setup.enemies.length > TESTER_MAX_FOES) return `${TESTER_MAX_FOES} enemies at most`;
  const fieldable = new Set(testerFoes(content).map((d) => d.id));
  for (const id of setup.enemies) if (!fieldable.has(id)) return 'Unknown enemy';
  const bosses = setup.enemies.filter((id) => content.enemies.get(id)!.boss !== null);
  if (bosses.length > 0 && setup.enemies.length > 1) return 'A boss fights alone';
  if (!(TESTER_DISTANCES as readonly number[]).includes(setup.distance)) return 'Unknown distance';
  const c = setup.cheats as Partial<TesterCheats> | null;
  if (c === null || typeof c !== 'object' || typeof c.keepHull !== 'boolean' || typeof c.endlessArcshell !== 'boolean' || typeof c.noHeat !== 'boolean') return 'Bad options';
  return null;
}

/** The boss encounter id for the n-th post (never a mission's: nothing in content waits on it). */
export const testerBossEncounter = (post: number): string => `encounter.tester-boss-${post}`;

/** Post the setup's hostiles `distance` ahead of the ship (east), as the battle sim does; the lead is targeted. */
function postFoes(content: Content, state: GameState, setup: TesterSetup, post: number): GameState {
  if (setup.enemies.length === 0) return state;
  let s = state;
  const first = content.enemies.get(setup.enemies[0]!)!;
  if (first.boss !== null) return postBoss(content, s, first.id, testerBossEncounter(post), s.ship.x + setup.distance, s.ship.y, SIM_BOSS_RADIUS);
  const n = s.encounter.nextEnemy;
  const lead = postDuel(s, first, `enemy.instance.${n}`, setup.distance);
  const wing = setup.enemies.slice(1).map((id, i) => postDuel(s, content.enemies.get(id)!, `enemy.instance.${n + i + 1}`, setup.distance + 40, (i % 2 === 0 ? 1 : -1) * WING_SPACING * (Math.floor(i / 2) + 1), `sim:${lead.id}`));
  s = { ...s, encounter: { ...s.encounter, enemy: lead, wing, nextEnemy: n + setup.enemies.length }, target: lead.id };
  return s;
}

/** The rocks kept for cover: the nearest few to the start, clear of the ship and every hostile's post. */
function coverRocks(content: Content, setup: TesterSetup): GameState['asteroids'] {
  const posts = [
    { x: SIM_START.x, y: SIM_START.y },
    ...setup.enemies.map((_, i) => (i === 0 ? { x: SIM_START.x + setup.distance, y: SIM_START.y } : { x: SIM_START.x + setup.distance + 40, y: SIM_START.y + (i % 2 === 1 ? 1 : -1) * WING_SPACING * (Math.floor((i - 1) / 2) + 1) })),
  ];
  const near = (r: { x: number; y: number }): number => Math.hypot(r.x - SIM_START.x, r.y - SIM_START.y);
  return generateSectorRocks(content, SIM_SECTOR)
    .filter((r) => near(r) <= TESTER_ROCK_RADIUS && posts.every((p) => Math.hypot(r.x - p.x, r.y - p.y) > ROCK_CLEARANCE + 40))
    .sort((a, b) => near(a) - near(b) || byId(a, b))
    .slice(0, TESTER_ROCK_COUNT);
}

/**
 * The rock field's rocks (`TESTER_FIELD`): for each place, the nearest whole rock of that size in the arena sector to
 * the start that is not one of `taken`, moved there. Deterministic: the sector's own layout, nearest first, ties by id.
 */
export function fieldRocks(content: Content, taken: ReadonlySet<string>): GameState['asteroids'] {
  const near = (r: { x: number; y: number }): number => Math.hypot(r.x - SIM_START.x, r.y - SIM_START.y);
  const pool = generateSectorRocks(content, SIM_SECTOR)
    .filter((r) => !taken.has(r.id) && r.remaining === r.initialYield)
    .sort((a, b) => near(a) - near(b) || byId(a, b));
  const used = new Set<string>();
  const out: GameState['asteroids'][number][] = [];
  for (const place of TESTER_FIELD) {
    const rock = pool.find((r) => r.kind === place.kind && !used.has(r.id));
    if (rock === undefined) continue;
    used.add(rock.id);
    out.push({ ...rock, x: SIM_START.x + place.dx, y: SIM_START.y + place.dy });
  }
  return out;
}

/** The round's rocks: the cover rocks, and with the rock field its rocks too (cover rocks too near one left out). */
function roundRocks(content: Content, setup: TesterSetup): GameState['asteroids'] {
  const cover = coverRocks(content, setup);
  if (setup.rockField !== true) return cover;
  const field = fieldRocks(content, new Set(cover.map((r) => r.id)));
  return [...cover.filter((c) => field.every((f) => Math.hypot(c.x - f.x, c.y - f.y) > FIELD_CLEARANCE)), ...field];
}

/** The rock field's fit: each empty mining slot gets `TESTER_MINING_TOOL` while the hull's power lasts. */
export function withMiningTools(content: Content, hullId: string, fit: Readonly<Record<string, string>>): Readonly<Record<string, string>> {
  const out: Record<string, string> = { ...fit };
  for (const slot of content.hulls.get(hullId)?.slots ?? []) {
    if (slot.type !== 'mining' || out[slot.id] !== undefined) continue;
    if (slotBlocker(content, hullId, slot.id, TESTER_MINING_TOOL, out) !== null) continue;
    const next = { ...out, [slot.id]: TESTER_MINING_TOOL };
    const stats = evaluateFit(content, hullId, Object.values(next), Object.keys(next));
    if (stats.powerUsed <= stats.powerBudget) out[slot.id] = TESTER_MINING_TOOL;
  }
  return out;
}

/**
 * The arena keeps no rewards (`pinned`: no bounty or spoils), except that with the rock field the hold keeps what the
 * jaw cutters crush into it, so the pilot sees the ore arrive.
 */
function keep(setup: TesterSetup, before: GameState, after: GameState): GameState {
  const p = pinned(before, after);
  return setup.rockField === true && p.cargo !== after.cargo ? { ...p, cargo: after.cargo } : p;
}

/** Random encounters (raids, salvage finds) held off for this tick's window and the next. */
function holdFinds(content: Content, s: GameState): GameState {
  const k = windowOf(content, s.tick);
  const a = `${FOUND_PREFIX}${k}`;
  const b = `${FOUND_PREFIX}${k + 1}`;
  return s.flags[a] === true && s.flags[b] === true ? s : { ...s, flags: { ...s.flags, [a]: true, [b]: true } };
}

/** The cheats on a state: the shield to full, the crystal to cold (as asked). */
function cheated(content: Content, cheats: TesterCheats, s: GameState): GameState {
  let out = s;
  if (cheats.endlessArcshell) {
    const full = shipStats(content, out).shieldMax * 1000;
    if (out.combat.shield !== full) out = { ...out, combat: { ...out.combat, shield: full } };
  }
  if (cheats.noHeat && (out.systems.heat !== 0 || out.systems.overheatedTick !== null)) out = { ...out, systems: { ...out.systems, heat: 0, overheatedTick: null } };
  return out;
}

/**
 * Set up a tester round: a fresh new game moved into the arena with the setup's hull and fit, the hostiles posted and
 * their factions hostile. Refused (nothing made) when the setup cannot be flown (`testerBlocker`).
 */
export function startTester(content: Content, setup: TesterSetup, round: number): Result<TesterRound> {
  if (!Number.isSafeInteger(round) || round < 0) return fail('bad-command', 'bad round number');
  const blocked = testerBlocker(content, setup);
  if (blocked !== null) return fail('tester-bad-setup', blocked);
  const fresh = createNewGame(content);
  const hull = content.hulls.get(setup.hull)!;
  const modules: Record<string, string> = {};
  const fit: Record<string, string> = {};
  const fitted = setup.rockField === true ? withMiningTools(content, setup.hull, setup.fit) : setup.fit;
  for (const slot of Object.keys(fitted).sort()) {
    const instance = `module-instance.test.${slot}`;
    modules[instance] = fitted[slot]!;
    fit[slot] = instance;
  }
  const reputation: Record<string, number> = {};
  for (const id of setup.enemies) reputation[content.enemies.get(id)!.faction] = -100;
  const base: GameState = { ...fresh, hullId: hull.id, shipName: hull.name, openedSpots: [], spotFees: {}, fireModes: { ...(setup.fireModes ?? {}) } };
  let s = arenaGround(content, base, { seed: hashText(`tester|${setup.hull}|${round}`), modules, fit, flags: {}, reputation, asteroids: roundRocks(content, setup) });
  s = holdFinds(content, postFoes(content, s, setup, 1));
  return ok({ setup, round, state: cheated(content, setup.cheats, s), posts: 1, lost: false });
}

/** Post the hostiles again where the ship is now (the ones still flying are taken away); the ship keeps its state. */
export function respawnTester(content: Content, t: TesterRound): TesterRound {
  if (t.lost) return t;
  const post = t.posts + 1;
  const s0 = t.state;
  const cleared: GameState = {
    ...s0,
    target: null,
    boarding: null,
    combat: { ...s0.combat, firing: false },
    // New foes, full racks (M7-COMBAT-HANDSON): the arena has no dock to restock at.
    systems: { ...s0.systems, racks: RESTOCKED, pilotFire: NO_PILOT_FIRE },
    encounter: { ...s0.encounter, enemy: null, wing: [], scripted: s0.encounter.scripted.filter((e) => !e.id.startsWith('encounter.tester-boss-')) },
  };
  return { ...t, posts: post, state: holdFinds(content, postFoes(content, cleared, t.setup, post)) };
}

/** The hostiles flying now (a boss's limbs and beacons are its own). */
export function testerFoesLeft(t: TesterRound): readonly EnemyState[] {
  const e = t.state.encounter;
  return [...(e.enemy === null ? [] : [e.enemy]), ...e.wing];
}

/**
 * One tick of a round: the throwaway state steps through `stepWorld` with the pilot's input under the cheats, rewards
 * pinned (no bounty or spoils in the arena), random encounters held off. Without "can't die" a disabled ship ends the
 * round on that tick, before the tow (as the battle sim does); a lost round does not step.
 */
export function stepTester(content: Content, t: TesterRound, input: FlightInput): { round: TesterRound; events: GameEvent[] } {
  if (t.lost) return { round: t, events: [] };
  const rules: WorldRules = { keepHull: t.setup.cheats.keepHull };
  const out = stepWorld(content, t.state, input, rules);
  const events = out.events;
  const disabled = events.findIndex((e) => e.type === 'ShipDisabled');
  if (disabled >= 0) {
    let cut = disabled;
    while (cut > 0 && towEvent(events[cut - 1]!)) cut--;
    const wreck: GameState = { ...t.state, tick: t.state.tick + 1, combat: { ...t.state.combat, hull: 0, shield: 0, firing: false } };
    return { round: { ...t, state: wreck, lost: true }, events: events.slice(0, cut) };
  }
  const s = cheated(content, t.setup.cheats, holdFinds(content, keep(t.setup, t.state, out.state)));
  return { round: { ...t, state: s }, events };
}

/** A player command in the round: only the fight's commands and rock capture (`TESTER_COMMANDS`); the rest is refused. */
export function testerCommand(content: Content, t: TesterRound, command: Command): Result<{ round: TesterRound; events: readonly GameEvent[] }> {
  if (t.lost) return fail('tester-lost', 'Your ship is down: reset the fight');
  if (!TESTER_COMMANDS.has(command.type)) return fail('tester-open', REFUSED);
  const r = applyCommand(content, t.state, command);
  if (!r.ok) return r;
  return ok({ round: { ...t, state: cheated(content, t.setup.cheats, keep(t.setup, t.state, r.value.state)) }, events: r.value.events });
}
