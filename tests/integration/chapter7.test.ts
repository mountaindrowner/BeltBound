import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EventNews, RELAY_CLUE } from '../../src/application/event-news.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { enemyIntent } from '../../src/domain/combat.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { enemyWeapon, LEASH_MARGIN } from '../../src/domain/encounters.ts';
import { assignBlocker, commandPoints } from '../../src/domain/fleet.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { buildQuote, restoreQuote } from '../../src/domain/shipyard.ts';
import type { EnemyState, FleetOrder, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { vaultOf } from '../../src/domain/vaults.ts';
import { gateRoute, visibleContacts } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, flyTo, must, steps } from './helpers.ts';

/**
 * Chapter 7, the war of claims (docs/design/campaign-ch7-8-2026-12.md §2.1-2.3; words in
 * narrative/passes/2026-12-23-campaign-ch7-8-words.md), end to end from the v37 save that closed chapter 6 at Farwatch,
 * through real commands and fixed ticks: 7.1 The Vote of Captains (the vote heard, a pledge with 8 arc coils, 40 alloy
 * plates for that side's war chest, the pledge filed), 7.2 Shipwright's Promise (a capital chosen with Ivo, then built,
 * hauled in sections, bought in shares or towed and restored; a fleet order) and 7.3 The Siege Line (the pledged side's
 * wing mustered, the line relay struck, sabotaged or its log salvaged, Lantern Row escorted or evacuated, the flagship
 * standoff fought, sabotaged on the array run or settled at Varga's truce table, the debrief).
 *
 * Four runs, one per pledge, cover every route of every stage between them; the charter run never fires a shot. Long
 * hauls inside a sector put the ship at rest at the far point and a few cargo loads are put in storage directly (as
 * chapter5/6.test.ts do); every conversation, purchase, sale, dock, jump, yard job, salvage, scan and fight is real.
 * Fights retreat below 30% hull and come back repaired, as the balance pilot does. Raiders are held off (`calm`).
 */

const content = bundledContent();
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const SECOND = 30;
const MINUTE = 60 * SECOND;
const VOTE = 'mission.ch7.vote-of-captains';
const PROMISE = 'mission.ch7.shipwrights-promise';
const SIEGE_M = 'mission.ch7.siege-line';
const SIEGE = 'sector.red-meridian.siege-line';
const GRAVE = 'sector.red-meridian.forge-graveyard';
const HELIX_GATE = 'sector.kepler.helix-gate';
const DOCK_NINE = 'sector.anchor.dock-nine';
const RING = 'station.red-meridian.charter-ring';
const FLAGSHIP = 'encounter.siege-flagship';
const RELAY = 'encounter.line-relay';
const LINE_VAULT = 'vault.red-meridian.line-relay';
const R = (id: string): string => `resource.${id}`;
const COIL = R('shield-coil');
const PLATES = R('alloy-plates');
const CORE = R('power-core');
const SECTION = R('capital-section');
const FUEL = R('fuel-cell');
const V37 = 'tests/fixtures/save-v37-chapter-six-done-at-farwatch.json';

type Side = 'union' | 'helix' | 'red-wake' | 'charter';
const sector = (id: string) => content.sectors.get(id)!;
const contact = (id: string) => [...content.sectors.values()].flatMap((x) => x.contacts.map((c) => ({ ...c, sector: x.id }))).find((c) => c.id === id)!;
const landmark = (sec: string, id: string) => sector(sec).landmarks.find((l) => l.id === id)!;
const station = (id: string) => [...content.sectors.values()].flatMap((x) => x.stations.map((st) => ({ ...st, sector: x.id }))).find((st) => st.id === id)!;
const PLEDGE: Record<Side, { contact: string; chest: string; wing: string; flagship: string; pledge: string[]; muster: string[] }> = {
  union: { contact: 'contact.ivo-slip', chest: 'station.kepler.crown-watch', wing: 'wing.union.claim-guard', flagship: 'enemy.helix.aegis', pledge: ['pledge', 'bye'], muster: ['muster', 'bye'] },
  helix: { contact: 'contact.rook-war-table', chest: 'station.kepler.helix-gate', wing: 'wing.helix.lance', flagship: 'enemy.red-wake.siege-ark', pledge: ['pledge', 'bye'], muster: ['muster'] },
  'red-wake': { contact: 'contact.kade-den', chest: 'station.red-meridian.den', wing: 'wing.red-wake.prize-crews', flagship: 'enemy.helix.aegis', pledge: ['pledge', 'bye'], muster: ['muster'] },
  charter: { contact: 'contact.sorrel-charter', chest: RING, wing: 'wing.charter.free-captains', flagship: 'enemy.red-wake.siege-ark', pledge: ['pledge', 'bye'], muster: ['muster'] },
};

// ---------- Helpers (as chapter6.test.ts) ----------

const calm = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, nextSpawnTick: null } });
/** Put the ship at rest at a point (a long haul inside one sector), then let one tick see it there. */
function at(s0: GameState, x: number, y: number): GameState {
  const s = leave(s0);
  return steps(content, calm({ ...s, ship: { ...s.ship, x, y, vx: 0, vy: 0, throttle: 0 } }), HOLD, 1);
}
function leave(s: GameState): GameState {
  return s.dockedAt === null ? s : must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
}
function through(s: GameState, gateId: string, events: GameEvent[] = []): GameState {
  const g = sector(s.sectorId).gates.find((x) => x.id === gateId)!;
  const r = act(at(leave(s), g.x, g.y), { type: 'Jump', gate: g.id });
  events.push(...r.events);
  return calm(r.state);
}
function go(s: GameState, to: string, events: GameEvent[] = []): GameState {
  let t = s;
  for (const g of gateRoute(content, t.sectorId, to, t.flags)!) t = through(t, g, events);
  return t;
}
/** Dock at a station of the sector the ship is in (the first, or the one named). */
function dock(s: GameState, id?: string, events: GameEvent[] = []): GameState {
  if (s.dockedAt !== null && (id === undefined || s.dockedAt === id)) return s;
  const st = id === undefined ? sector(s.sectorId).stations[0]! : sector(s.sectorId).stations.find((x) => x.id === id)!;
  const r = act(flyTo(content, at(leave(s), st.x, st.y + st.collisionRadius + 120), st.x, st.y, st.dockRadius - 40), { type: 'Dock', station: st.id });
  events.push(...r.events);
  const skip = act(r.state, { type: 'SkipDocking' });
  events.push(...skip.events);
  return skip.state;
}
/** Fly to a station anywhere and dock there. */
function dockAt(s: GameState, id: string): GameState {
  const st = station(id);
  return dock(s.sectorId === st.sector ? s : go(s, st.sector), id);
}
function say(s: GameState, choice: string, events: GameEvent[] = []): GameState {
  const r = act(s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice });
  events.push(...r.events);
  return r.state;
}
function talk(s: GameState, contactId: string, answers: readonly string[], events: GameEvent[] = []): GameState {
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
function readComms(state: GameState, answers: Record<string, string[]> = {}): GameState {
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
function run(start: GameState, ticks: number, input: (s: GameState) => FlightInput = () => HOLD, until: (s: GameState, e: readonly GameEvent[]) => boolean = () => false, events: GameEvent[] = []): GameState {
  let s = start;
  for (let i = 0; i < ticks; i++) {
    const out = stepWorld(content, calm(s), input(s));
    s = out.state;
    events.push(...out.events);
    if (until(s, out.events)) break;
  }
  return s;
}
const toward = (s: GameState, x: number, y: number): FlightInput => {
  const dx = x - s.ship.x;
  const dy = y - s.ship.y;
  const d = Math.hypot(dx, dy) || 1;
  return { thrust: { x: dx / d, y: dy / d }, brake: false };
};
function act(s: GameState, body: Parameters<typeof cmd>[0]): { state: GameState; events: readonly GameEvent[] } {
  const r = applyCommand(content, s, cmd(body));
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return { state: r.value.state, events: r.value.events };
}
function buy(s: GameState, resource: string, units: number): GameState {
  return must(content, s, { type: 'Buy', resource, units, quoteVersion: s.markets[s.dockedAt!]!.version });
}
function sell(s: GameState, resource: string, units: number, events: GameEvent[] = []): GameState {
  const r = act(s, { type: 'Sell', resource, units, quoteVersion: s.markets[s.dockedAt!]!.version });
  events.push(...r.events);
  return r.state;
}
const stageOf = (s: GameState, mission: string): string | null => {
  const p = s.missions.active[mission];
  return p === undefined ? null : content.missions.get(mission)!.stages[p.stage]!.id;
};
const flagship = (s: GameState) => s.encounter.scripted.find((e) => e.id === FLAGSHIP) ?? null;
/** Repair in full, as a dock would (the fight pilots below come back from a retreat this way, as tools/balance/ttk.ts does). */
function repaired(s: GameState): GameState {
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
}

/**
 * Fight at a scripted post until it resolves (tools/balance/ttk.ts bossFight's pilot): the nearest hostile first
 * (pickets and escorts before the boss), guns on it, side-stepping rams and stepping back from heavy telegraphs; below
 * 30% hull it retreats past the leash and comes back repaired.
 */
function fightAt(start: GameState, encounter: string, events: GameEvent[], maxTicks = 16 * MINUTE, until: (s: GameState) => boolean = () => false): { state: GameState; ticks: number; retreats: number } {
  let s = start;
  const post = s.encounter.scripted.find((e) => e.id === encounter)!;
  let retreats = 0;
  let retreating = false;
  let t = 0;
  for (; t < maxTicks; t++) {
    const hostiles: EnemyState[] = [...(s.encounter.enemy ? [s.encounter.enemy] : []), ...s.encounter.wing.filter((e) => e.mode !== 'flee')];
    const boss = s.encounter.enemy;
    const stats = shipStats(content, s);
    let input: FlightInput = HOLD;
    if (retreating) {
      const dx = s.ship.x - post.x;
      const dy = s.ship.y - post.y;
      const d = Math.hypot(dx, dy) || 1;
      if (hostiles.length === 0 && d > post.radius + LEASH_MARGIN + 50) {
        s = repaired(s);
        retreating = false;
      } else input = { thrust: { x: dx / d, y: dy / d }, brake: false };
    } else if (hostiles.length > 0) {
      if (s.combat.hull < stats.hullMax * 1000 * 0.3) {
        retreating = true;
        retreats++;
        if (s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: false });
        continue;
      }
      const target = [...hostiles].sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0]!;
      if (s.target !== target.id) s = must(content, s, { type: 'SelectTarget', target: target.id });
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      const tx = target.x - s.ship.x;
      const ty = target.y - s.ship.y;
      const td = Math.hypot(tx, ty) || 1;
      input = td > stats.weaponMinRange - 12 ? { thrust: { x: tx / td, y: ty / td }, brake: false } : { thrust: { x: tx / td / 4, y: ty / td / 4 }, brake: true };
      if (boss !== null) {
        const def = content.enemies.get(boss.def)!;
        const bx = boss.x - s.ship.x;
        const by = boss.y - s.ship.y;
        const bd = Math.hypot(bx, by) || 1;
        const intent = enemyIntent(boss, def, s.tick);
        const phase = def.boss?.phases[boss.phase];
        const gun = enemyWeapon(def, boss);
        if (phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 120) input = { thrust: { x: Math.cos(boss.heading) * 0.9 - (bx / bd) * 0.3, y: Math.sin(boss.heading) * 0.9 - (by / bd) * 0.3 }, brake: false };
        else if (gun.dps >= 20 && !phase?.ram && (intent === 'charging' || intent === 'firing') && bd < gun.range + 25) input = { thrust: { x: -bx / bd, y: -by / bd }, brake: false };
      }
    } else if (s.encounter.scripted.some((e) => e.id === encounter)) input = toward(s, post.x, post.y);
    else break;
    const out = stepWorld(content, calm(s), input);
    s = out.state;
    events.push(...out.events);
    if (out.events.some((e) => e.type === 'EncounterResolved' && e.encounter === encounter)) break;
    if (out.events.some((e) => e.type === 'ShipDisabled')) throw new Error(`disabled fighting ${encounter}`);
    if (until(s)) break;
  }
  return { state: s, ticks: t + 1, retreats };
}

/** Any fleet order the ship can take from where it is parked (the first the Hangar would accept). */
function anyOrder(s: GameState, shipId: string): FleetOrder {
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
function commission(s0: GameState, events: GameEvent[]): GameState {
  const ship = s0.hangar.find((x) => content.hulls.get(x.hullId)!.class === 'C')!;
  let s = dockAt(s0, ship.station);
  if (ship.station === 'station.anchor.dock-nine') s = stocked(s, s.colonies[0]!.site, [{ resource: R('ferrite-plates'), missing: 20 }]);
  if (ship.station === RING) {
    const own = s.activeShipId;
    s = must(content, s, { type: 'SwitchShip', ship: ship.id });
    s = must(content, s, { type: 'BuyModule', module: 'module.mining.laser-mk2' });
    const laser = Object.entries(s.modules).find(([i, d]) => d === 'module.mining.laser-mk2' && !Object.values(s.fit).includes(i))![0];
    s = must(content, s, { type: 'Install', slot: 'mining-1', instance: laser, expectedFitVersion: s.fitVersion });
    s = must(content, s, { type: 'SwitchShip', ship: own });
  }
  s = must(content, s, { type: 'HireCaptain', ship: ship.id });
  const r = act(s, { type: 'AssignJob', ship: ship.id, order: anyOrder(s, ship.id) });
  events.push(...r.events);
  return steps(content, r.state, HOLD, 1, events);
}

// ---------- The runs ----------

function load(text: string): GameState {
  const d = decodeSave(text, content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
}
/** The v37 save that closed chapter 6, docked at Farwatch Lab, one tick on: 7.1 has started. (Its own waiting
 * transmissions, chapter six's close and 6.4's call, are read with Zekk's.) */
function started(): GameState {
  return steps(content, calm(load(readFileSync(V37, 'utf8').trim())), HOLD, 1);
}

/** 7.1 to the pledge stage: Farwatch's goods sold and fuel bought there, the Ring reached, coils and plates bought, the vote heard. */
function voteHeard(events: GameEvent[]): GameState {
  let s = started();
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
function voteDone(side: Side, events: GameEvent[]): GameState {
  let s = voteHeard(events);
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

const PICK: Record<string, [string, string]> = { 'forge-ark': ['works', 'forge-ark'], worldbreaker: ['works', 'worldbreaker'], leviathan: ['fights', 'leviathan'], mothership: ['fights', 'mothership'] };
const HULL: Record<string, string> = { 'forge-ark': 'hull.union.forge-ark', worldbreaker: 'hull.union.worldbreaker', leviathan: 'hull.helix.leviathan', mothership: 'hull.tessel.mothership' };

/** 7.2's first stage: the capital chosen with Ivo (its plan learned, the promise voucher held). */
function chosen(s0: GameState, hull: string, events: GameEvent[] = []): GameState {
  const s = talk(s0, 'contact.ivo-slip', ['capital', ...PICK[hull]!, 'bye'], events);
  expect(s.flags[`blueprint.plan.hull.${HULL[hull]!.slice(5)}`]).toBe(true);
  expect(s.industry.vouchers.map((v) => v.id)).toEqual(['voucher.capital-promise']);
  expect(stageOf(s, PROMISE)).toBe('promise');
  return s;
}

/** Fill a colony's storage with what a yard quote still misses (a haul from the market, put in directly). */
function stocked(s: GameState, site: string, lines: readonly { resource: string; missing: number }[]): GameState {
  return { ...s, colonies: s.colonies.map((c) => (c.site !== site ? c : { ...c, storage: lines.reduce((st, l) => (l.missing > 0 ? { ...st, [l.resource]: (st[l.resource] ?? 0) + l.missing } : st), c.storage) })) };
}

/** 7.3 to the relay stage: Zekk's call read, the pledged side's wing mustered (Kade at the Den, the rest at the Ring). */
function mustered(s0: GameState, side: Side, events: GameEvent[]): GameState {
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
function expectRelayRead(s: GameState, events: readonly GameEvent[], route: string): GameState {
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
function expectCiviliansSafe(s0: GameState, side: Side, events: readonly GameEvent[], route: string): GameState {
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

/** Masterplan §9's boss window (plan §2.7: the chapter's medium hull with its wing, 5-8 minutes), counted from 1,400 out. */
function expectBossWindow(ticks: number): void {
  expect(ticks / MINUTE).toBeGreaterThanOrEqual(5);
  expect(ticks / MINUTE).toBeLessThanOrEqual(8);
}
/** The fight route tried on a copy of the standoff (the run itself goes another way), repaired first as at the Ring: won with the wing in the window. */
function expectFightable(s: GameState): void {
  const copy: GameEvent[] = [];
  const fight = fightAt(at(repaired(s), 2400, 800), FLAGSHIP, copy);
  expect(copy).toContainEqual(expect.objectContaining({ type: 'EncounterResolved', encounter: FLAGSHIP, outcome: 'destroyed' }));
  expectBossWindow(fight.ticks);
}

/** The standoff ended (any route) and the debrief: 7.3 complete with its §5.1 contract. */
function debriefed(s0: GameState, route: string, events: GameEvent[]): GameState {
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

describe('chapter 7 from the chapter six save', () => {
  it('the v37 save (chapter six done at Farwatch) starts 7.1 on load: the charter flag and Zekk\'s call', () => {
    const loaded = load(readFileSync(V37, 'utf8').trim());
    expect(loaded.missions.active[VOTE]).toBeUndefined();
    const events: GameEvent[] = [];
    const s = steps(content, calm(loaded), HOLD, 1, events);
    expect(events).toContainEqual({ type: 'MissionStarted', mission: VOTE });
    expect(stageOf(s, VOTE)).toBe('arrive');
    expect(s.flags['meridian.charter']).toBe(true);
    expect(s.comms.at(-1)).toBe('dialogue.zekk.vote-call');
    expect(s.comms.filter((c) => c === 'dialogue.zekk.vote-call')).toHaveLength(1);
    // Nothing of 7.2 or 7.3 yet; the Ring's people are there for the charter.
    expect(s.missions.active[PROMISE]).toBeUndefined();
    expect(s.missions.active[SIEGE_M]).toBeUndefined();
    expect(visibleContacts(sector(SIEGE), s).map((c) => c.id).sort()).toEqual(['contact.ivo-slip', 'contact.rook-war-table', 'contact.sorrel-charter', 'contact.zekk-charter']);
    assertInvariants(content, s);
  });
});

describe('chapter 7, the union run: build, strike, convoy, fight', () => {
  it('Union pledge (Crown Watch chest); the Leviathan built at the home yard on the voucher; the relay struck; the convoy escorted; the Aegis fought with the claim guard', { timeout: 600_000 }, () => {
    const events: GameEvent[] = [];
    let s = voteDone('union', events);
    // 7.2: the Leviathan, built at the home claim's shipyard with the voucher paying 60% of the parts and all the assembly.
    s = chosen(s, 'leviathan');
    s = go(leave(s), DOCK_NINE);
    const home = s.colonies[0]!;
    const site = sector(DOCK_NINE).claimSites.find((c) => c.id === home.site)!;
    s = flyTo(content, at(s, site.x - 120, site.y + 120), site.x, site.y, site.manageRadius - 25);
    const yard = home.buildings.find((b) => b.def === 'building.industry.shipyard')!.id;
    const before = buildQuote(content, s, home, yard, 'plan.hull.helix.leviathan')!;
    expect(before.voucher?.id).toBe('voucher.capital-promise');
    expect(before.credits).toBe(0);
    s = stocked(s, home.site, before.lines);
    const quote = buildQuote(content, s, s.colonies[0]!, yard, 'plan.hull.helix.leviathan')!;
    expect(quote.blocker).toBeNull();
    s = must(content, s, { type: 'QueueHull', building: yard, plan: 'plan.hull.helix.leviathan' });
    expect(s.industry.vouchers).toEqual([]);
    s = run(s, 8 * MINUTE, () => HOLD, (_x, e) => e.some((x) => x.type === 'HullManufactured'), events);
    expect(events).toContainEqual(expect.objectContaining({ type: 'HullManufactured', hull: 'hull.helix.leviathan', kind: 'build' }));
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: PROMISE, stage: 'promise', route: 'build' });
    expect(stageOf(s, PROMISE)).toBe('commission');
    // The command centre's 6 points: one capital's command, while it stands (plan D14).
    const points = commandPoints(content, s);
    s = commission(s, events);
    expect(s.missions.completed).toContain(PROMISE);
    expect(commandPoints(content, s)).toBe(points);
    expect(stageOf(s, SIEGE_M)).toBe('muster');
    expect(s.flags['siege.begun']).toBe(true);
    expect(vaultOf(s, LINE_VAULT)?.status).toBe('armed');
    expect(s.encounter.scripted.find((e) => e.id === RELAY)).toMatchObject({ enemy: 'enemy.red-wake.line-relay', x: 1400, y: -300 });
    s = readComms(s);
    s = go(s, SIEGE);

    // 7.3: the claim guard mustered at the Long Slip.
    s = mustered(s, 'union', events);
    expect(s.alliedWing!.ships).toHaveLength(4);
    // The relay struck: its pickets and the relay itself destroyed; the vault stands down with it.
    s = fightAt(at(s, 600, -300), RELAY, events).state;
    expect(events).toContainEqual(expect.objectContaining({ type: 'EncounterResolved', encounter: RELAY, outcome: 'destroyed' }));
    s = steps(content, s, HOLD, 1, events);
    s = expectRelayRead(s, events, 'strike');
    expect(vaultOf(s, LINE_VAULT)?.status ?? 'stopped').not.toBe('armed');
    // Lantern Row: Dory's convoy escorted to the Ring.
    s = talk(s, 'contact.dory-lantern', ['convoy', 'go'], events);
    expect(s.scenarios.convoys.map((c) => c.id)).toEqual(['convoy.red-meridian.lantern-convoy']);
    const lead = (x: GameState) => x.scenarios.convoys[0]?.ships.find((y) => !y.arrived) ?? { x: x.ship.x, y: x.ship.y };
    s = escort(s, lead, events);
    expect(s.scenarios.arrivals['convoy.red-meridian.lantern-convoy']).toBeGreaterThanOrEqual(2);
    s = expectCiviliansSafe(s, 'union', events, 'convoy');
    // The Aegis, fought with the wing.
    const fight = fightAt(at(repaired(s), 2400, 800), FLAGSHIP, events);
    s = fight.state;
    expectBossWindow(fight.ticks);
    expect(events).toContainEqual(expect.objectContaining({ type: 'EncounterResolved', encounter: FLAGSHIP, outcome: 'destroyed' }));
    s = steps(content, s, HOLD, 1, events);
    s = debriefed(s, 'fight', events);
    expect(s.missions.active[SIEGE_M]).toBeUndefined();
  });
});

/** Escort a convoy to its end: by the lead, turning on any raider that springs, guns firing. */
function escort(start: GameState, lead: (s: GameState) => { x: number; y: number }, events: GameEvent[]): GameState {
  let s = start;
  for (let t = 0; t < 10 * MINUTE; t++) {
    const hostiles = [...(s.encounter.enemy ? [s.encounter.enemy] : []), ...s.encounter.wing.filter((e) => e.mode !== 'flee')];
    let input: FlightInput;
    if (hostiles.length > 0) {
      const target = [...hostiles].sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0]!;
      if (s.target !== target.id) s = must(content, s, { type: 'SelectTarget', target: target.id });
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      const d = Math.hypot(target.x - s.ship.x, target.y - s.ship.y);
      input = d > shipStats(content, s).weaponMinRange - 12 ? toward(s, target.x, target.y) : HOLD;
    } else {
      if (s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: false });
      const l = lead(s);
      input = Math.hypot(l.x + 60 - s.ship.x, l.y + 80 - s.ship.y) > 50 ? toward(s, l.x + 60, l.y + 80) : HOLD;
    }
    const out = stepWorld(content, calm(s), input);
    s = out.state;
    events.push(...out.events);
    if (s.combat.hull < shipStats(content, s).hullMax * 1000 * 0.3) s = repaired(s);
    if (stageOf(s, SIEGE_M) !== 'civilians') break;
  }
  return s;
}

/** Salvage Lantern Row's three lifepods and land them at the Ring. */
function evacuated(s0: GameState, events: GameEvent[]): GameState {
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

describe('chapter 7, the helix run: sections, sabotage, evacuation, a wing lost and rejoined', () => {
  it('Helix pledge (Helix Gate chest); 30 capital sections landed at the Long Slip for a Forge Ark (the voucher handed in); the relay\'s buoys woken; the pods flown in; a first go at the Siege Ark lost (towed to the Ring), the lance lost on a trip out of Red Meridian, mustered again and the Ark fought', { timeout: 600_000 }, () => {
    const events: GameEvent[] = [];
    let s = voteDone('helix', events);
    s = chosen(s, 'forge-ark');
    // Not yet: Ivo will not land a capital without the sections.
    expect(applyCommand(content, talkingTo(s, 'contact.ivo-slip'), cmd({ type: 'ResolveChoice', dialogue: 'dialogue.ivo.long-slip', node: 'promise-forge-ark', choice: 'sections' })).ok).toBe(false);
    s = dockAt(s, 'station.kepler.helix-gate');
    s = buy(s, SECTION, 30);
    s = steps(content, s, HOLD, 1, events);
    expect(s.missions.active[PROMISE]!.done).toContain('sections-buy');
    s = talk(s, 'contact.ivo-slip', ['sections', 'bye'], events);
    s = steps(content, s, HOLD, 1, events);
    expect(s.cargo[SECTION] ?? 0).toBe(0);
    expect(s.industry.vouchers).toEqual([]);
    expect(s.hangar.find((x) => x.hullId === 'hull.union.forge-ark')!.station).toBe(RING);
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: PROMISE, stage: 'promise', route: 'sections' });
    s = commission(s, events);
    expect(s.missions.completed).toContain(PROMISE);
    s = readComms(s);

    s = mustered(s, 'helix', events);
    // Sabotage: the relay's two junction buoys woken in their order (south, then north), never firing on it.
    const vault = content.vaults.get(LINE_VAULT)!;
    for (const c of vault.sequence) {
      const console = vault.consoles.find((x) => x.id === c)!;
      const r = act({ ...leave(s), ship: { ...s.ship, x: console.x, y: console.y + 60, vx: 0, vy: 0 } }, { type: 'RouteVaultPower', vault: LINE_VAULT, console: c });
      events.push(...r.events);
      s = steps(content, calm(r.state), HOLD, 1, events);
    }
    expect(events).toContainEqual({ type: 'VaultOpened', vault: LINE_VAULT });
    s = expectRelayRead(s, events, 'sabotage');
    // The relay stood down with the sabotage: no fight left there.
    expect(s.encounter.scripted.some((e) => e.id === RELAY)).toBe(false);
    s = evacuated(s, events);
    expect(events.filter((e) => e.type === 'Rescued')).toHaveLength(3);
    s = expectCiviliansSafe(s, 'helix', events, 'evacuate');
    expect(s.scenarios.convoys).toEqual([]);
    // The Siege Ark, flown in already battered (2% hull) and not retreating: the ship is disabled and towed to the Ring;
    // the lance flies on (a tow inside its system keeps it), the flagship withdraws to its post and waits.
    s = at(s, 2400, 800);
    s = { ...s, combat: { ...s.combat, hull: Math.ceil(shipStats(content, s).hullMax * 20) } };
    const first: GameEvent[] = [];
    s = run(s, 4 * MINUTE, (x) => {
      const target = x.encounter.enemy ?? x.encounter.wing[0];
      return target ? toward(x, target.x, target.y) : toward(x, 3800, 800);
    }, (_x, e) => e.some((x) => x.type === 'ShipDisabled'), first);
    events.push(...first);
    expect(first).toContainEqual(expect.objectContaining({ type: 'ShipDisabled', station: RING }));
    expect(s.alliedWing?.wing).toBe('wing.helix.lance');
    expect(flagship(s)).toMatchObject({ enemy: 'enemy.red-wake.siege-ark' });
    // Out to Helix Gate for repairs: the lance will not leave Red Meridian, so it goes home (lost to you).
    s = dock(go(s, HELIX_GATE, events), 'station.kepler.helix-gate');
    s = steps(content, repaired(s), HOLD, 1, events);
    expect(s.alliedWing).toBeNull();
    expect(events).toContainEqual({ type: 'WingLeft', wing: 'wing.helix.lance', reason: 'sector' });
    expect(stageOf(s, SIEGE_M)).toBe('standoff');
    // Back to the war table: Rook musters the lance again.
    s = talk(s, 'contact.rook-war-table', ['muster'], events);
    expect(s.alliedWing).toMatchObject({ wing: 'wing.helix.lance', lost: 0 });
    expect(s.alliedWing!.ships).toHaveLength(3);
    expect(events.filter((e) => e.type === 'WingJoined')).toHaveLength(2);
    const fight = fightAt(at(repaired(s), 2400, 800), FLAGSHIP, events);
    expectBossWindow(fight.ticks);
    s = fight.state;
    expect(events).toContainEqual(expect.objectContaining({ type: 'EncounterResolved', encounter: FLAGSHIP, outcome: 'destroyed' }));
    s = steps(content, s, HOLD, 1, events);
    debriefed(s, 'fight', events);
  });
});

/** Open a contact's conversation without answering (to try a choice). */
function talkingTo(s0: GameState, contactId: string): GameState {
  const c = contact(contactId);
  let s = s0.sectorId === c.sector ? leave(s0) : go(s0, c.sector);
  s = flyTo(content, at(s, c.x - 250, c.y + 60), c.x, c.y, c.talkRadius - 30);
  return must(content, s, { type: 'Talk', contact: c.id });
}

describe('chapter 7, the red wake run: a wreck restored, the log, the convoy, the array run', () => {
  it('Red Wake pledge at the Den; the Open Hand towed from the Graveyard and restored at a yard on the forge shelf (the voucher kept); the relay\'s log salvaged; the convoy escorted; the Aegis\'s array blinded on the flank run', { timeout: 600_000 }, () => {
    const events: GameEvent[] = [];
    let s = voteDone('red-wake', events);
    s = chosen(s, 'worldbreaker');
    // The Graveyard: Vess Nine says which wreck is which; the Open Hand towed to the Ring for 4,000 Cr.
    s = talk(s, 'contact.vess-graveyard', ['which', 'bye']);
    const hand = landmark(GRAVE, 'landmark.graveyard.open-hand');
    const credits = s.credits;
    const tow = act(at(s, hand.x, hand.y + hand.collisionRadius + 40), { type: 'RecoverWreck', landmark: hand.id });
    events.push(...tow.events);
    s = steps(content, tow.state, HOLD, 1, events);
    expect(s.credits).toBe(credits - 4000);
    const wreck = s.hangar.find((x) => x.hullId === 'hull.union.worldbreaker')!;
    expect(wreck.station).toBe(RING);
    expect(s.missions.active[PROMISE]!.done).toContain('derelict-tow');
    // The forge shelf (7.1's deed, the third claim): two solar arrays, a depot and a shipyard, its port the Ring.
    const shelf = sector(GRAVE).claimSites[0]!;
    s = flyTo(content, at(s, shelf.x - 150, shelf.y + 150), shelf.x, shelf.y, shelf.manageRadius - 25);
    s = must(content, s, { type: 'Claim', site: shelf.id });
    s = stocked(s, shelf.id, [{ resource: PLATES, missing: 36 }, { resource: CORE, missing: 4 }]);
    for (const [def, socket] of [['building.power.solar-array', 0], ['building.power.solar-array', 1], ['building.storage.depot', 2], ['building.industry.shipyard', 3]] as const) s = must(content, s, { type: 'Build', def, socket });
    const colony = s.colonies.find((c) => c.site === shelf.id)!;
    const yard = colony.buildings.find((b) => b.def === 'building.industry.shipyard')!.id;
    const quote = restoreQuote(content, s, colony, yard, wreck.id)!;
    expect(quote.voucher).toBeNull();
    s = stocked(s, shelf.id, quote.lines);
    s = must(content, s, { type: 'QueueRestore', building: yard, ship: wreck.id });
    s = run(s, 6 * MINUTE, () => HOLD, (_x, e) => e.some((x) => x.type === 'HullManufactured'), events);
    expect(events).toContainEqual(expect.objectContaining({ type: 'HullManufactured', hull: 'hull.union.worldbreaker', kind: 'restore' }));
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: PROMISE, stage: 'promise', route: 'derelict' });
    // Restoring spends no voucher: Ivo's promise is still in hand.
    expect(s.industry.vouchers.map((v) => v.id)).toEqual(['voucher.capital-promise']);
    s = commission(s, events);
    expect(s.missions.completed).toContain(PROMISE);
    s = readComms(s);

    s = mustered(s, 'red-wake', events);
    // The log: the drive drifting by Lantern Row, salvaged without a shot.
    const drive = landmark(SIEGE, 'landmark.siege-line.relay-log');
    const salvage = act(at(s, drive.x, drive.y + 60), { type: 'Salvage', landmark: drive.id });
    events.push(...salvage.events);
    s = steps(content, salvage.state, HOLD, 1, events);
    s = expectRelayRead(s, events, 'log');
    expect(s.encounter.scripted.some((e) => e.id === RELAY)).toBe(false);
    expect(vaultOf(s, LINE_VAULT)?.status ?? 'stopped').not.toBe('armed');
    s = talk(s, 'contact.dory-lantern', ['pods', 'convoy', 'go'], events);
    const lead = (x: GameState) => x.scenarios.convoys[0]?.ships.find((y) => !y.arrived) ?? { x: x.ship.x, y: x.ship.y };
    s = escort(s, lead, events);
    s = expectCiviliansSafe(s, 'red-wake', events, 'convoy');
    expectFightable(s);
    // The array run: into the start ring, then each waypoint along the flank, until escaped.
    const def = content.scenarios.runs.get('run.red-meridian.array-run')!;
    s = at(s, def.start.x - 300, def.start.y);
    s = run(s, 8 * MINUTE, (x) => {
      const r = x.scenarios.runs[0];
      if (!r) return HOLD;
      const wp = r.status === 'armed' ? def.start : def.waypoints[r.waypoint]!;
      return toward(x, wp.x, wp.y);
    }, (x) => stageOf(x, SIEGE_M) !== 'standoff', events);
    expect(events).toContainEqual({ type: 'ScenarioEnded', kind: 'run', id: def.id, outcome: 'escaped', survivors: 0 });
    debriefed(s, 'sabotage', events);
  });
});

describe('chapter 7, the charter run: no combat at all', () => {
  it('Charter pledge at the Ring; twelve shares bought from Brrk; the relay\'s log salvaged; the pods flown in; the truce: Lantern Row supplied and the evidence filed with Varga; never a shot fired', { timeout: 600_000 }, () => {
    const events: GameEvent[] = [];
    let s = voteDone('charter', events);
    s = chosen(s, 'mothership');
    const credits = s.credits;
    s = talk(s, 'contact.brrk-shares', ['buy', 'bye'], events);
    s = steps(content, s, HOLD, 1, events);
    expect(s.credits).toBe(credits - 14_400);
    expect(s.hangar.find((x) => x.hullId === 'hull.tessel.mothership')!.station).toBe(RING);
    expect(s.industry.vouchers).toEqual([]);
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: PROMISE, stage: 'promise', route: 'shares' });
    // Mara Venn turns up once the capital is chosen.
    expect(visibleContacts(sector(SIEGE), s).some((c) => c.id === 'contact.mara-meridian')).toBe(true);
    s = commission(s, events);
    expect(s.missions.completed).toContain(PROMISE);
    s = readComms(s);

    s = mustered(s, 'charter', events);
    const drive = landmark(SIEGE, 'landmark.siege-line.relay-log');
    const salvage = act(at(s, drive.x, drive.y + 60), { type: 'Salvage', landmark: drive.id });
    events.push(...salvage.events);
    s = steps(content, salvage.state, HOLD, 1, events);
    s = expectRelayRead(s, events, 'log');
    s = evacuated(s, events);
    s = expectCiviliansSafe(s, 'charter', events, 'evacuate');
    expectFightable(s);
    // The truce: 6 power cores sold on the Ring's market for Lantern Row, and the relay's log filed with Varga.
    s = dock(s);
    s = buy(s, CORE, 6);
    s = sell(s, CORE, 6, events);
    s = steps(content, s, HOLD, 1, events);
    expect(s.missions.active[SIEGE_M]!.done).toContain('supply');
    s = talk(s, 'contact.varga-truce', ['enter', 'bye'], events);
    s = steps(content, s, HOLD, 1, events);
    debriefed(s, 'truce', events);
    // Not one shot, from the vote to the debrief.
    const shots = ['ShotLanded', 'ShotMissed', 'HostileHit', 'ShipHit', 'EnemySpawned', 'EnemyDestroyed', 'EncounterEngaged', 'MissileLaunched', 'VolleyFired', 'WingShipLost'];
    expect(events.filter((e) => shots.includes(e.type) || (e.type === 'EncounterResolved' && e.outcome !== 'stood-down'))).toEqual([]);
    // The two scripted fights stood down unfought: the relay (its log) and the flagship (the truce).
    expect(events.filter((e) => e.type === 'EncounterResolved').map((e) => (e.type === 'EncounterResolved' ? e.encounter : ''))).toEqual([RELAY, FLAGSHIP]);
  });
});

describe('chapter 7 is voiced', () => {
  const CH7_DIALOGUES = ['zekk-vote-call', 'zekk-charter-ring', 'ivo-long-slip', 'rook-war-table', 'sorrel-charter', 'kade-den', 'brrk-capital-shares', 'vess-graveyard', 'mara-war-of-claims', 'dory-lantern-row', 'varga-truce-table', 'zekk-siege-call', 'war-standoff-brief', 'pip-relay-log', 'pip-chapter-seven-one', 'pip-chapter-seven-two', 'pip-chapter-seven'];
  const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
  const index = new Map((read('audio/voice/clean/index.json') as { entries: { id: string; speaker: string; seconds: number }[] }).entries.map((e) => [e.id, e]));
  const cast = (read('audio/voice/cast.json') as { speakers: Record<string, { id: string }> }).speakers;

  it('every page of every chapter 7 dialogue has its clip, in its speaker\'s cast voice, 30 seconds at most', () => {
    let clips = 0;
    for (const stem of CH7_DIALOGUES) {
      const d = read(`content/dialogues/${stem}.json`) as { id: string; nodes: Record<string, { speaker: string; voice: string | string[] | null }> };
      const recipe = read(`audio/voice/lines/${stem}.json`) as { lines: { id: string; speaker: string }[] };
      for (const [node, n] of Object.entries(d.nodes)) {
        const ids = n.voice === null ? [] : Array.isArray(n.voice) ? n.voice : [n.voice];
        expect(ids.length, `${d.id}/${node} is voiced`).toBeGreaterThan(0);
        const speaker = cast[n.speaker];
        expect(speaker, `${n.speaker} is cast`).toBeDefined();
        for (const id of ids) {
          const clip = index.get(id);
          expect(clip, id).toBeDefined();
          expect(clip!.speaker, id).toBe(speaker!.id);
          expect(clip!.seconds, id).toBeLessThanOrEqual(30);
          expect(recipe.lines.some((l) => l.id === id && l.speaker === speaker!.id), `${id} has its recipe`).toBe(true);
          clips++;
        }
      }
    }
    expect(clips).toBe(134);
  });

  it('PIP reads clue M7 in his own voice, 30 seconds at most', () => {
    const clip = index.get('pipnews.relay-log');
    expect(clip?.speaker).toBe(cast['PIP']!.id);
    expect(clip!.seconds).toBeLessThanOrEqual(30);
  });
});
