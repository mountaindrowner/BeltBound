import { readFileSync } from 'node:fs';
import { expect } from 'vitest';
import { EventNews, RELAY_CLUE } from '../../src/application/event-news.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { enemyIntent } from '../../src/domain/combat.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { enemyWeapon, LEASH_MARGIN } from '../../src/domain/encounters.ts';
import { assignBlocker } from '../../src/domain/fleet.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { guardingLimb, nodulesHere } from '../../src/domain/parts.ts';
import type { FleetOrder, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { gateRoute, visibleContacts } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, flyTo, must, steps } from './helpers.ts';

/**
 * Shared drivers for the campaign's end-to-end tests (M8-CAMPAIGN merge): chapter7.test.ts, chapter8.test.ts and
 * whole-story.test.ts play the story through real commands and fixed ticks with these. The chapter 7 half (navigation,
 * talk, trade, 7.1-7.3's steps with their checks) was chapter7.test.ts's (T6a); the chapter 8 half (the masts, the
 * Heart's consoles, the Guardian's hunt and calm, the Archive's caches, the stabilise run) chapter8.test.ts's (T6b).
 *
 * Conventions, as chapter5/6/7.test.ts: a long haul inside one sector puts the ship at rest at the far point (`at`);
 * a few cargo loads are put in storage directly (`stocked`); fight pilots that retreat below 30% hull come back
 * repaired (`repaired`), as tools/balance/ttk.ts does; raiders are held off (`calm`). Everything else (every
 * conversation, purchase, sale, dock, jump, yard job, salvage, scan and fight) is a real command or tick.
 */

const content = bundledContent();
export const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
export const SECOND = 30;
export const MINUTE = 60 * SECOND;
export const VOTE = 'mission.ch7.vote-of-captains';
export const PROMISE = 'mission.ch7.shipwrights-promise';
export const SIEGE_M = 'mission.ch7.siege-line';
export const SIEGE = 'sector.red-meridian.siege-line';
export const GRAVE = 'sector.red-meridian.forge-graveyard';
export const HELIX_GATE = 'sector.kepler.helix-gate';
export const DOCK_NINE = 'sector.anchor.dock-nine';
export const RING = 'station.red-meridian.charter-ring';
export const FLAGSHIP = 'encounter.siege-flagship';
export const RELAY = 'encounter.line-relay';
export const LINE_VAULT = 'vault.red-meridian.line-relay';
export const R = (id: string): string => `resource.${id}`;
export const COIL = R('shield-coil');
export const PLATES = R('alloy-plates');
export const CORE = R('power-core');
export const SECTION = R('capital-section');
export const FUEL = R('fuel-cell');
export const V37 = 'tests/fixtures/save-v37-chapter-six-done-at-farwatch.json';

export type Side = 'union' | 'helix' | 'red-wake' | 'charter';
export const sector = (id: string) => content.sectors.get(id)!;
export const contact = (id: string) => [...content.sectors.values()].flatMap((x) => x.contacts.map((c) => ({ ...c, sector: x.id }))).find((c) => c.id === id)!;
export const landmark = (sec: string, id: string) => sector(sec).landmarks.find((l) => l.id === id)!;
export const station = (id: string) => [...content.sectors.values()].flatMap((x) => x.stations.map((st) => ({ ...st, sector: x.id }))).find((st) => st.id === id)!;
export const PLEDGE: Record<Side, { contact: string; chest: string; wing: string; flagship: string; pledge: string[]; muster: string[] }> = {
  union: { contact: 'contact.ivo-slip', chest: 'station.kepler.crown-watch', wing: 'wing.union.claim-guard', flagship: 'enemy.helix.aegis', pledge: ['pledge', 'bye'], muster: ['muster', 'bye'] },
  helix: { contact: 'contact.rook-war-table', chest: 'station.kepler.helix-gate', wing: 'wing.helix.lance', flagship: 'enemy.red-wake.siege-ark', pledge: ['pledge', 'bye'], muster: ['muster'] },
  'red-wake': { contact: 'contact.kade-den', chest: 'station.red-meridian.den', wing: 'wing.red-wake.prize-crews', flagship: 'enemy.helix.aegis', pledge: ['pledge', 'bye'], muster: ['muster'] },
  charter: { contact: 'contact.sorrel-charter', chest: RING, wing: 'wing.charter.free-captains', flagship: 'enemy.red-wake.siege-ark', pledge: ['pledge', 'bye'], muster: ['muster'] },
};


// ---------- Helpers (as chapter6.test.ts) ----------

export const calm = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, nextSpawnTick: null } });
/** Put the ship at rest at a point (a long haul inside one sector), then let one tick see it there. */
export function at(s0: GameState, x: number, y: number): GameState {
  const s = leave(s0);
  return steps(content, calm({ ...s, ship: { ...s.ship, x, y, vx: 0, vy: 0, throttle: 0 } }), HOLD, 1);
}
export function leave(s: GameState): GameState {
  return s.dockedAt === null ? s : must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
}
export function through(s: GameState, gateId: string, events: GameEvent[] = []): GameState {
  const g = sector(s.sectorId).gates.find((x) => x.id === gateId)!;
  const r = act(at(leave(s), g.x, g.y), { type: 'Jump', gate: g.id });
  events.push(...r.events);
  return calm(r.state);
}
export function go(s: GameState, to: string, events: GameEvent[] = []): GameState {
  let t = s;
  for (const g of gateRoute(content, t.sectorId, to, t.flags)!) t = through(t, g, events);
  return t;
}
/** Dock at a station of the sector the ship is in (the first, or the one named). */
export function dock(s: GameState, id?: string, events: GameEvent[] = []): GameState {
  if (s.dockedAt !== null && (id === undefined || s.dockedAt === id)) return s;
  const st = id === undefined ? sector(s.sectorId).stations[0]! : sector(s.sectorId).stations.find((x) => x.id === id)!;
  const r = act(flyTo(content, at(leave(s), st.x, st.y + st.collisionRadius + 120), st.x, st.y, st.dockRadius - 40), { type: 'Dock', station: st.id });
  events.push(...r.events);
  const skip = act(r.state, { type: 'SkipDocking' });
  events.push(...skip.events);
  return skip.state;
}
/** Fly to a station anywhere and dock there. */
export function dockAt(s: GameState, id: string): GameState {
  const st = station(id);
  return dock(s.sectorId === st.sector ? s : go(s, st.sector), id);
}
export function say(s: GameState, choice: string, events: GameEvent[] = []): GameState {
  const r = act(s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice });
  events.push(...r.events);
  return r.state;
}
export function talk(s: GameState, contactId: string, answers: readonly string[], events: GameEvent[] = []): GameState {
  const c = contact(contactId);
  let t = s.sectorId === c.sector ? leave(s) : go(s, c.sector);
  if (Math.hypot(t.ship.x - c.x, t.ship.y - c.y) > 600) t = at(t, c.x - 250, c.y + 60);
  t = flyTo(content, calm(t), c.x, c.y, c.talkRadius - 30);
  t = must(content, t, { type: 'Talk', contact: c.id });
  for (const a of answers) t = say(t, a, events);
  expect(t.dialogue, `${contactId} still talking after ${answers.join(', ')}`).toBeNull();
  return t;
}
/** Read every waiting transmission, answering with the given choices (or each node's first). */
export function readComms(state: GameState, answers: Record<string, string[]> = {}): GameState {
  let s = state;
  while (s.comms.length > 0) {
    const id = s.comms[0]!;
    s = must(content, s, { type: 'OpenComms' });
    const queue = [...(answers[id] ?? [])];
    while (s.dialogue !== null) s = say(s, queue.shift() ?? content.dialogues.get(s.dialogue.id)!.nodes[s.dialogue.node]!.choices[0]!.id);
  }
  return s;
}
/** Run ticks (raiders held off), collecting events, until `until` holds. */
export function run(start: GameState, ticks: number, input: (s: GameState) => FlightInput = () => HOLD, until: (s: GameState, e: readonly GameEvent[]) => boolean = () => false, events: GameEvent[] = []): GameState {
  let s = start;
  for (let i = 0; i < ticks; i++) {
    const out = stepWorld(content, calm(s), input(s));
    s = out.state;
    events.push(...out.events);
    if (until(s, out.events)) break;
  }
  return s;
}
export const toward = (s: GameState, x: number, y: number): FlightInput => {
  const dx = x - s.ship.x;
  const dy = y - s.ship.y;
  const d = Math.hypot(dx, dy) || 1;
  return { thrust: { x: dx / d, y: dy / d }, brake: false };
};
export function act(s: GameState, body: Parameters<typeof cmd>[0]): { state: GameState; events: readonly GameEvent[] } {
  const r = applyCommand(content, s, cmd(body));
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return { state: r.value.state, events: r.value.events };
}
export function buy(s: GameState, resource: string, units: number): GameState {
  return must(content, s, { type: 'Buy', resource, units, quoteVersion: s.markets[s.dockedAt!]!.version });
}
export function sell(s: GameState, resource: string, units: number, events: GameEvent[] = []): GameState {
  const r = act(s, { type: 'Sell', resource, units, quoteVersion: s.markets[s.dockedAt!]!.version });
  events.push(...r.events);
  return r.state;
}
export const stageOf = (s: GameState, mission: string): string | null => {
  const p = s.missions.active[mission];
  return p === undefined ? null : content.missions.get(mission)!.stages[p.stage]!.id;
};
export const flagship = (s: GameState) => s.encounter.scripted.find((e) => e.id === FLAGSHIP) ?? null;
/** Repair in full, as a dock would (the fight pilots below come back from a retreat this way, as tools/balance/ttk.ts does). */
export function repaired(s: GameState): GameState {
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
}

/** Any fleet order the ship can take from where it is parked (the first the Hangar would accept). */
export function anyOrder(s: GameState, shipId: string): FleetOrder {
  const ship = s.hangar.find((x) => x.id === shipId)!;
  const home = station(ship.station);
  const system = sector(home.sector).system;
  const orders: FleetOrder[] = [];
  for (const sec of content.sectors.values()) {
    if (sec.system !== system) continue;
    for (const to of sec.stations) for (const r of Object.keys(home.market)) if (to.id !== home.id && to.market[r] !== undefined) orders.push({ kind: 'trade', resource: r, to: to.id });
  }
  for (const c of s.colonies) for (const r of Object.keys(c.storage)) orders.push({ kind: 'haul', resource: r, site: c.site });
  for (const sec of content.sectors.values()) if (sec.system === system) for (const r of content.resources.keys()) orders.push({ kind: 'mine', sector: sec.id, resource: r });
  const order = orders.find((o) => assignBlocker(content, s, ship, o) === null);
  if (!order) throw new Error(`no order for ${ship.hullId} at ${ship.station}: ${orders.map((o) => assignBlocker(content, s, ship, o)).join('; ')}`);
  return order;
}
/**
 * 7.2's commission: a captain hired for the new capital where it is parked, and a fleet order. At Dock Nine (Anchor's
 * only port, so no trade route) it hauls from the home claim: 20 ferrite plates the refinery would have made are put in
 * its storage. At the Charter Ring (no margin between the Ring and the Den) it mines: you take the capital out, fit the
 * Ring's cutting laser to it, park it again, and send it to a charted Red Meridian field.
 */
export function commission(s0: GameState, events: GameEvent[]): GameState {
  const ship = s0.hangar.find((x) => content.hulls.get(x.hullId)!.class === 'C')!;
  let s = dockAt(s0, ship.station);
  if (ship.station === 'station.anchor.dock-nine') s = stocked(s, s.colonies[0]!.site, [{ resource: R('ferrite-plates'), missing: 20 }]);
  if (ship.station === RING) {
    const own = s.activeShipId;
    s = must(content, s, { type: 'SwitchShip', ship: ship.id });
    const bought = act(s, { type: 'BuyModule', module: 'module.mining.laser-mk2' });
    events.push(...bought.events);
    s = bought.state;
    const laser = Object.entries(s.modules).find(([i, d]) => d === 'module.mining.laser-mk2' && !Object.values(s.fit).includes(i))![0];
    s = must(content, s, { type: 'Install', slot: 'mining-1', instance: laser, expectedFitVersion: s.fitVersion });
    s = must(content, s, { type: 'SwitchShip', ship: own });
  }
  const hired = act(s, { type: 'HireCaptain', ship: ship.id });
  events.push(...hired.events);
  s = hired.state;
  const r = act(s, { type: 'AssignJob', ship: ship.id, order: anyOrder(s, ship.id) });
  events.push(...r.events);
  return steps(content, r.state, HOLD, 1, events);
}

export function load(text: string): GameState {
  const d = decodeSave(text, content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
}
/** The v37 save that closed chapter 6, docked at Farwatch Lab, one tick on: 7.1 has started. (Its own waiting
 * transmissions, chapter six's close and 6.4's call, are read with Zekk's.) */
export function started(): GameState {
  return steps(content, calm(load(readFileSync(V37, 'utf8').trim())), HOLD, 1);
}

/** 7.1 to the pledge stage: Farwatch's goods sold and fuel bought there, the Ring reached, coils and plates bought, the vote heard. */
export function voteHeard(events: GameEvent[], start: GameState = started()): GameState {
  let s = start;
  s = readComms(s, { 'dialogue.zekk.vote-call': ['why', 'ok'] });
  // At Farwatch: the specimens sold and cells bought for the road.
  for (const r of Object.keys(s.cargo)) if (r !== FUEL) s = sell(s, r, s.cargo[r]!);
  s = buy(s, FUEL, 10 - (s.cargo[FUEL] ?? 0));
  s = go(s, SIEGE);
  expect(stageOf(s, VOTE)).toBe('arrive');
  s = dock(s);
  expect(s.dockedAt).toBe(RING);
  expect(stageOf(s, VOTE)).toBe('vote');
  if ((s.cargo[FUEL] ?? 0) < 10) s = buy(s, FUEL, 10 - (s.cargo[FUEL] ?? 0));
  // The arc coils for a pledge and the war chest's 40 plates, from the Ring's market.
  s = buy(s, COIL, 8);
  s = buy(s, PLATES, 40);
  s = talk(s, 'contact.zekk-charter', ['hear', 'listen', 'listen', 'listen', 'listen', 'listen', 'ok'], events);
  expect(s.flags['war.vote-heard']).toBe(true);
  expect(stageOf(s, VOTE)).toBe('pledge');
  return steps(content, s, HOLD, 1, events);
}

/** 7.1 through: the pledge (8 arc coils), the chest (40 plates sold at the side's station) and the pledge filed. */
export function voteDone(side: Side, events: GameEvent[], start?: GameState): GameState {
  let s = voteHeard(events, start);
  const p = PLEDGE[side];
  s = talk(s, p.contact, p.pledge, events);
  expect(s.flags[`pledge.${side}`]).toBe(true);
  expect(s.flags['war.pledged']).toBe(true);
  expect(s.cargo[COIL] ?? 0).toBe(0);
  s = dockAt(s, p.chest);
  s = sell(s, PLATES, 40, events);
  expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: VOTE, stage: 'pledge', route: side });
  expect(stageOf(s, VOTE)).toBe('charter');
  s = talk(s, 'contact.zekk-charter', ['file', 'bye'], events);
  s = steps(content, s, HOLD, 1, events);
  expect(s.missions.completed).toContain(VOTE);
  expect(s.flags['blueprint.plan.building.command-center']).toBe(true);
  expect(s.flags['deed.forge-shelf']).toBe(true);
  expect(s.claimSlots).toBe(3);
  // 7.2 opens at once with Ivo's offer.
  expect(stageOf(s, PROMISE)).toBe('choose');
  expect(s.flags['capital.offered']).toBe(true);
  return readComms(s);
}

export const PICK: Record<string, [string, string]> = { 'forge-ark': ['works', 'forge-ark'], worldbreaker: ['works', 'worldbreaker'], leviathan: ['fights', 'leviathan'], mothership: ['fights', 'mothership'] };
export const HULL: Record<string, string> = { 'forge-ark': 'hull.union.forge-ark', worldbreaker: 'hull.union.worldbreaker', leviathan: 'hull.helix.leviathan', mothership: 'hull.tessel.mothership' };

/** 7.2's first stage: the capital chosen with Ivo (its plan learned, the promise voucher held). */
export function chosen(s0: GameState, hull: string, events: GameEvent[] = []): GameState {
  const s = talk(s0, 'contact.ivo-slip', ['capital', ...PICK[hull]!, 'bye'], events);
  expect(s.flags[`blueprint.plan.hull.${HULL[hull]!.slice(5)}`]).toBe(true);
  expect(s.industry.vouchers.map((v) => v.id)).toEqual(['voucher.capital-promise']);
  expect(stageOf(s, PROMISE)).toBe('promise');
  return s;
}

/** Fill a colony's storage with what a yard quote still misses (a haul from the market, put in directly). */
export function stocked(s: GameState, site: string, lines: readonly { resource: string; missing: number }[]): GameState {
  return { ...s, colonies: s.colonies.map((c) => (c.site !== site ? c : { ...c, storage: lines.reduce((st, l) => (l.missing > 0 ? { ...st, [l.resource]: (st[l.resource] ?? 0) + l.missing } : st), c.storage) })) };
}

/** 7.3 to the relay stage: Zekk's call read, the pledged side's wing mustered (Kade at the Den, the rest at the Ring). */
export function mustered(s0: GameState, side: Side, events: GameEvent[]): GameState {
  expect(stageOf(s0, SIEGE_M)).toBe('muster');
  let s = readComms(s0, { 'dialogue.zekk.siege-call': ['relay', 'ok'] });
  s = talk(s, PLEDGE[side].contact, PLEDGE[side].muster, events);
  s = steps(content, s, HOLD, 1, events);
  expect(s.flags['siege.mustered']).toBe(true);
  expect(s.alliedWing?.wing).toBe(PLEDGE[side].wing);
  expect(stageOf(s, SIEGE_M)).toBe('relay');
  return s.sectorId === SIEGE ? s : go(s, SIEGE);
}

/** The relay stage closed: relay.read, the log transmission read, the clue told once. */
export function expectRelayRead(s: GameState, events: readonly GameEvent[], route: string): GameState {
  expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: SIEGE_M, stage: 'relay', route });
  expect(s.flags['relay.read']).toBe(true);
  expect(s.flags[`siege.relay-by-${route}`]).toBe(true);
  expect(s.comms).toContain('dialogue.pip.relay-log');
  expect(stageOf(s, SIEGE_M)).toBe('civilians');
  // Clue M7: once, PIP's, in the saved log's discovery category, its toast and voice after the transmission.
  const told = new EventNews(content).read(s, events, false).filter((n) => n.text === plainText(RELAY_CLUE.text));
  expect(told).toHaveLength(1);
  expect(told[0]).toMatchObject({ toast: true, category: 'discovery', pip: true, delayMs: RELAY_CLUE.delayMs, short: RELAY_CLUE.short });
  return readComms(s, { 'dialogue.pip.relay-log': ['let', 'read', 'who', 'ok'] });
}

/** Lantern Row cleared (either route): the standoff brief read, which arms the flagship by the pledge. */
export function expectCiviliansSafe(s0: GameState, side: Side, events: readonly GameEvent[], route: string): GameState {
  expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: SIEGE_M, stage: 'civilians', route });
  expect(s0.flags['siege.civilians-safe']).toBe(true);
  expect(stageOf(s0, SIEGE_M)).toBe('standoff');
  expect(s0.scenarios.runs.map((r) => r.id)).toEqual(['run.red-meridian.array-run']);
  expect(flagship(s0)).toBeNull();
  const s = readComms(s0);
  expect(flagship(s)).toMatchObject({ enemy: PLEDGE[side].flagship, sector: SIEGE, x: 3800, y: 800, radius: 1400 });
  // Dory has gone with her people.
  expect(visibleContacts(sector(SIEGE), s).some((c) => c.id === 'contact.dory-lantern')).toBe(false);
  return s;
}

/** The standoff ended (any route) and the debrief: 7.3 complete with its §5.1 contract. */
export function debriefed(s0: GameState, route: string, events: GameEvent[]): GameState {
  expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: SIEGE_M, stage: 'standoff', route });
  expect(s0.flags['siege.standoff-over']).toBe(true);
  expect(s0.flags[`siege.by-${route}`]).toBe(true);
  expect(s0.alliedWing).toBeNull();
  expect(flagship(s0)).toBeNull();
  expect(s0.scenarios.runs).toEqual([]);
  const credits = s0.credits;
  let s = talk(s0, 'contact.zekk-charter', ['report', 'bye'], events);
  s = steps(content, s, HOLD, 1, events);
  expect(s.missions.completed).toContain(SIEGE_M);
  expect(s.flags['unlock.terminus']).toBe(true);
  expect(s.flags['unlock.late-manufacturers']).toBe(true);
  expect(s.credits).toBe(credits + 30_000);
  expect(s.comms).toContain('dialogue.pip.chapter-seven');
  expect(events.filter((e) => e.type === 'MissionCompleted' && e.mission === SIEGE_M)).toHaveLength(1);
  assertInvariants(content, s);
  // The save holds it all.
  expect(load(encodeSave(s, 1, 0, content))).toEqual(s);
  return readComms(s);
}

/** Salvage Lantern Row's three lifepods and land them at the Ring. */
export function evacuated(s0: GameState, events: GameEvent[]): GameState {
  let s = s0;
  for (const pod of ['landmark.lantern-row.pod-a', 'landmark.lantern-row.pod-b', 'landmark.lantern-row.pod-c']) {
    const l = landmark(SIEGE, pod);
    const r = act(at(leave(s), l.x, l.y + 60), { type: 'Salvage', landmark: pod });
    events.push(...r.events);
    s = r.state;
  }
  s = dock(s, undefined, events);
  return steps(content, s, HOLD, 1, events);
}

// ---------- Chapter 8: the Broken Gate, the Heart Chamber ----------

const HEART_M = 'mission.ch8.heart-chamber';
const ARCHIVE = 'sector.terminus.archive';
const HEART_VAULT = 'vault.terminus.heart';
const GUARDIAN = 'encounter.heart-guardian';
const vaultDef = content.vaults.get(HEART_VAULT)!;
const consoleAt = (id: string) => vaultDef.consoles.find((c) => c.id === id)!;

/** A deep scan of a landmark from 300 to its west. */
export function scanLandmark(s0: GameState, id: string): GameState {
  const l = landmark(s0.sectorId, id);
  let s = must(content, at(leave(s0), l.x - 300, l.y), { type: 'SelectTarget', target: id });
  s = must(content, s, { type: 'StartDeepScan' });
  return run(s, 4 * SECOND, () => HOLD, (x) => x.flags[`scanned.${id}`] === true);
}

/** The Heart's stabilisers woken in glyph order, the ship put beside each (the sentries are left standing). */
export const routeHeartPower = (s: GameState, c: string) => act({ ...s, ship: { ...s.ship, x: consoleAt(c).x, y: consoleAt(c).y + 60, vx: 0, vy: 0 } }, { type: 'RouteVaultPower', vault: HEART_VAULT, console: c });
export function powered(s0: GameState, events: GameEvent[] = []): GameState {
  let s = s0;
  for (const c of vaultDef.sequence) {
    const r = routeHeartPower(s, c);
    events.push(...r.events);
    s = r.state;
  }
  return s;
}

/** A careful pilot keeps out of the core's heat (hazard.heart.core-heat, 260 round the core): inside 340 of it, the stick points out. */
export function clearOfCore(s: GameState, input: FlightInput): FlightInput {
  const d = Math.hypot(s.ship.x, s.ship.y);
  if (d > 340) return input;
  const k = d || 1;
  return { thrust: { x: s.ship.x / k, y: s.ship.y / k }, brake: false };
}

/**
 * The hunt (tools/balance/ttk.ts bossFight on the real post): guns on the vane guarding the core, then the core,
 * breaking from heavy pulses; below 30% hull it breaks off past the leash and is repaired in full.
 */
export function hunt(start: GameState, events: GameEvent[], maxTicks = 16 * MINUTE): GameState {
  let s = start;
  const post = s.encounter.scripted.find((e) => e.id === GUARDIAN)!;
  let retreating = false;
  for (let t = 0; t < maxTicks; t++) {
    const boss = s.encounter.enemy;
    const stats = shipStats(content, s);
    let input: FlightInput = HOLD;
    if (retreating) {
      const dx = s.ship.x - post.x;
      const dy = s.ship.y - post.y;
      const d = Math.hypot(dx, dy) || 1;
      if (boss === null && d > post.radius + LEASH_MARGIN + 50) {
        s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
        retreating = false;
      } else input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else if (boss !== null) {
      if (s.combat.hull < stats.hullMax * 1000 * 0.3) {
        retreating = true;
        continue;
      }
      const def = content.enemies.get(boss.def)!;
      // Its escorts first (the ward phase launches them), as bossFight does; then the vane guarding the core, then the core.
      const escort = s.encounter.wing.filter((e) => e.group === `escort:${boss.id}` && e.mode !== 'flee').sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0];
      const target = escort ?? boss;
      if (s.target !== target.id) s = must(content, s, { type: 'SelectTarget', target: target.id });
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      const limb = target === boss ? guardingLimb(s, boss.id) : null;
      const bx = boss.x - s.ship.x;
      const by = boss.y - s.ship.y;
      const bd = Math.hypot(bx, by) || 1;
      const aim = limb ?? target;
      const tx = aim.x - s.ship.x;
      const ty = aim.y - s.ship.y;
      const td = Math.hypot(tx, ty) || 1;
      const intent = enemyIntent(boss, def, s.tick);
      const phase = def.boss?.phases[boss.phase];
      const gun = enemyWeapon(def, boss);
      if (phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 120) input = { thrust: { x: Math.cos(boss.heading) * 0.9 - (bx / bd) * 0.3, y: Math.sin(boss.heading) * 0.9 - (by / bd) * 0.3 }, brake: false };
      else if (gun.dps >= 20 && !phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 25) input = { thrust: { x: -bx / bd, y: -by / bd }, brake: false };
      else if (gun.dps >= 20 && !phase?.ram && (intent === 'charging' || intent === 'firing') && target === boss) input = { thrust: { x: (tx / td) * 0.2, y: (ty / td) * 0.2 }, brake: true };
      else input = td > stats.weaponMinRange - 12 ? { thrust: { x: tx / td, y: ty / td }, brake: false } : { thrust: { x: (tx / td) * 0.2, y: (ty / td) * 0.2 }, brake: true };
    } else if (s.encounter.scripted.some((e) => e.id === GUARDIAN)) input = toward(s, post.x, post.y);
    else break;
    const out = stepWorld(content, calm(s), clearOfCore(s, input));
    s = out.state;
    events.push(...out.events);
    if (out.events.some((e) => e.type === 'EncounterResolved')) break;
    if (out.events.some((e) => e.type === 'ShipDisabled')) throw new Error('disabled while hunting the Guardian');
  }
  return s;
}

/** The calm (tools/balance/ttk.ts pacifyFight): the emitters shot out, then each nodule read close by; never a shot at the Guardian. */
export function soothe(start: GameState, events: GameEvent[], maxTicks = 16 * MINUTE): GameState {
  let s = start;
  const post = s.encounter.scripted.find((e) => e.id === GUARDIAN)!;
  let retreating = false;
  for (let t = 0; t < maxTicks; t++) {
    const boss = s.encounter.enemy;
    const stats = shipStats(content, s);
    let input: FlightInput = HOLD;
    if (retreating) {
      const dx = s.ship.x - post.x;
      const dy = s.ship.y - post.y;
      const d = Math.hypot(dx, dy) || 1;
      if (boss === null && d > post.radius + LEASH_MARGIN + 50) {
        s = { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
        retreating = false;
      } else input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else if (boss !== null) {
      if (s.combat.hull < stats.hullMax * 1000 * 0.3) {
        retreating = true;
        if (s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: false });
        continue;
      }
      const def = content.enemies.get(boss.def)!;
      const beacon = s.encounter.wing.filter((e) => e.group?.startsWith(`beacon:${boss.id}:`)).sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0];
      const nodule = beacon ? null : (nodulesHere(content, s).find((n) => !n.known) ?? null);
      const bx = boss.x - s.ship.x;
      const by = boss.y - s.ship.y;
      const bd = Math.hypot(bx, by) || 1;
      const intent = enemyIntent(boss, def, s.tick);
      const phase = def.boss?.phases[boss.phase];
      const gun = enemyWeapon(def, boss);
      if (beacon) {
        if (s.target !== beacon.id) s = must(content, s, { type: 'SelectTarget', target: beacon.id });
        if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
        if (Math.hypot(beacon.x - s.ship.x, beacon.y - s.ship.y) > stats.weaponMinRange - 12) input = toward(s, beacon.x, beacon.y);
      } else if (nodule) {
        if (s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: false });
        if (s.target !== nodule.id) s = must(content, s, { type: 'SelectTarget', target: nodule.id });
        if (s.scanner.deep === null && applyCommand(content, s, cmd({ type: 'StartDeepScan' })).ok) s = must(content, s, { type: 'StartDeepScan' });
        if (Math.hypot(nodule.x - s.ship.x, nodule.y - s.ship.y) > 300) input = toward(s, nodule.x, nodule.y);
      }
      if (phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 120) input = { thrust: { x: Math.cos(boss.heading) * 0.9 - (bx / bd) * 0.3, y: Math.sin(boss.heading) * 0.9 - (by / bd) * 0.3 }, brake: false };
      else if (gun.dps >= 20 && !phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 25) input = { thrust: { x: -bx / bd, y: -by / bd }, brake: false };
    } else if (s.encounter.scripted.some((e) => e.id === GUARDIAN)) input = toward(s, post.x, post.y);
    else break;
    const out = stepWorld(content, calm(s), clearOfCore(s, input));
    s = out.state;
    events.push(...out.events);
    if (out.events.some((e) => e.type === 'EncounterResolved')) break;
    if (out.events.some((e) => e.type === 'ShipDisabled')) throw new Error('disabled while calming the Guardian');
  }
  return s;
}

/** The Archive's two caches salvaged (two relic cores and a phase matrix each): 8.2's matrices without a lab. */
export function caches(s0: GameState): GameState {
  let s = go(s0, ARCHIVE);
  for (const id of ['landmark.archive.cache-east', 'landmark.archive.cache-west']) {
    const l = landmark(ARCHIVE, id);
    s = must(content, flyTo(content, at(s, l.x - 200, l.y + 100), l.x, l.y, 45), { type: 'Salvage', landmark: id });
    s = run(s, 20 * SECOND, () => HOLD, (x) => x.flags[`salvaged.${id}`] === true);
  }
  return s;
}

/** Stabilise: two phase matrices aboard, fly to the core. */
export function stabilised(s0: GameState, events: GameEvent[]): GameState {
  const s = at(s0, 0, 500);
  return run(s, 20 * SECOND, (x) => toward(x, 0, 0), (x) => x.missions.completed.includes(HEART_M), events);
}
