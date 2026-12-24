import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { exhibitionOpensOn } from '../../src/application/charter-views.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { surrenderBlocker } from '../../src/domain/boarding.ts';
import { liveryBlocker, standingMonuments, titleBlocker } from '../../src/domain/cosmetics.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { onLead, openingNode } from '../../src/domain/missions.ts';
import { gatheringViewTarget } from '../../src/render/flight-camera.ts';
import { DOCK_NINE as DOCK_NINE_PORT, DOCK_NINE_KIT } from '../../src/render/station-life.ts';
import { generateSectorRocks } from '../../src/domain/new-game.ts';
import { restoreQuote } from '../../src/domain/shipyard.ts';
import { specialistPermille } from '../../src/domain/specialists.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { vaultOf } from '../../src/domain/vaults.ts';
import { presentLandmarks, visibleContacts } from '../../src/domain/world.ts';
import { PARTY_MARK, PARTY_OVER } from '../../src/render/station-life.ts';
import { assertInvariants, flyTo, must, rawContent, steps } from './helpers.ts';
import {
  act, at, buy, calm, contact, CORE, dockAt, FUEL, DOCK_NINE, go, GRAVE, HOLD, leave, load, MINUTE, R, readComms, repaired, RING, run, say, scanLandmark, SECOND, sector, sell, stageOf, stocked, talk, toward,
} from './campaign-helpers.ts';

/**
 * The four late side jobs (M8-ENDGAME B1; docs/design/endgame-side-quests-2026-12.md §2): 7.4 Broken Oath, 7.5 Fleet of
 * One, 8.4 Ghost in the Gate and 8.5 Homecoming, every route played by real commands and fixed ticks from the v38 save
 * that finished the finale at Dock Nine (all four leads open on its first tick), including the routes without a shot:
 * Broken Oath by Kade's ledger, Fleet of One under the Den's writ, Ghost in the Gate with no surge. A defeat at the
 * escort tows the ship to the Den and the job waits; a lost Vigil tow forms again. The endings change only lines.
 * Conventions as campaign-helpers.ts (long hauls inside a sector put the ship at rest; raiders held off).
 */

const content = bundledContent();
const V38 = 'tests/fixtures/save-v38-finale-done-at-dock-nine.json';
const OATH = 'mission.ch7.broken-oath';
const VIGIL = 'mission.ch7.fleet-of-one';
const GHOST = 'mission.ch8.ghost-in-the-gate';
const HOME = 'mission.ch8.homecoming';
const DEN = 'sector.red-meridian.red-wake-den';
const DEN_STATION = 'station.red-meridian.den';
const BROKEN = 'sector.terminus.broken-gate';
const ARCHIVE = 'sector.terminus.archive';
const HEART = 'sector.terminus.heart-chamber';
const HOLLOW = 'sector.anchor.hollow-17';
const DOCK = 'station.anchor.dock-nine';
const ESCORT = 'encounter.oath-escort';
const ECHO = 'vault.terminus.ring-echo';
const TITAN = 'hull.union.titan';
const COOLANT = R('coolant');
const TILES = R('armour-tile');
const SENTRY = 'enemy.meridian.sentry';
const GUESTS = ['brrk', 'ivo', 'dory', 'tikk', 'sorrel', 'quill'] as const;
/** The open middle of the Homecoming party, below Dock Nine's bays (M8-ENDGAME Z1). */
const PARTY = { x: 0, y: 70 } as const;
/**
 * At rest a talking distance from a guest, as a pilot would come: from the party's middle side, turned as little as
 * needed to keep the flown hull clear of the other guests and the rocks.
 */
function beside(s: GameState, id: string): GameState {
  const c = contact(id);
  const r = c.talkRadius - 15;
  const toward = Math.atan2(PARTY.y - c.y, PARTY.x - c.x);
  const hull = content.hulls.get(s.hullId)!.collisionRadius;
  const others = sector(c.sector).contacts.filter((o) => o.id !== id && o.id.endsWith('-party'));
  for (const turn of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.5, -1.5]) {
    const x = c.x + Math.cos(toward + turn) * r;
    const y = c.y + Math.sin(toward + turn) * r;
    const clear = others.every((o) => Math.hypot(o.x - x, o.y - y) > o.collisionRadius + hull + 6) && s.asteroids.every((a) => Math.hypot(a.x - x, a.y - y) > a.radius + hull + 6);
    if (clear) return at(s, x, y);
  }
  throw new Error(`no clear spot to talk to ${id}`);
}
/**
 * Half the diagonal of each party sprite as compiled (public/assets/sprites.json, from the tracked recipes): the most a
 * hull reaches from its centre at any heading.
 */
const DRAWN: Record<string, readonly [number, number]> = {
  'hull.ragline.sifter': [58, 74],
  'hull.ragline.chimera': [96, 128],
  'hull.klykk.vow': [68, 78],
  'hull.union.burro': [40, 44],
  'hull.union.mole': [60, 64],
  'hull.nimbri.rookery': [64, 56],
  'hull.vela.lantern': [48, 68],
};
/** Mara at Dock Nine before, at and after the party: never two of her on the map. */
const MARAS = ['contact.mara-homecoming', 'contact.mara-party', 'contact.mara-home'] as const;
const drawnRadius = (sprite: string): number => Math.hypot(...DRAWN[sprite]!) / 2;

const B1_CONTACTS: Record<string, readonly string[]> = {
  'sector.red-meridian.siege-line': ['contact.dory-oath'],
  [DEN]: ['contact.kade-oath'],
  [GRAVE]: ['contact.vess-vigil'],
  [BROKEN]: ['contact.rill-ghost'],
  [ARCHIVE]: ['contact.archivist-7-ghost'],
  [DOCK_NINE]: ['contact.mara-party', ...GUESTS.map((g) => `contact.${g}-party`), 'contact.kade-party'],
};

/** The v38 save that finished the finale, docked at Dock Nine, one tick on: all four late side jobs are Leads. */
function v38(): GameState {
  const s = steps(content, calm(load(readFileSync(V38, 'utf8').trim())), HOLD, 1);
  // Fuel for the lanes, bought at Dock Nine where the save stands.
  return buy(s, FUEL, Math.min(30 - (s.cargo[FUEL] ?? 0), s.markets[DOCK]!.stock[FUEL] ?? 0));
}
const shown = (s: GameState, id: string): boolean => {
  const c = contact(id);
  return visibleContacts(sector(c.sector), s).some((x) => x.id === id);
};
/** Any sign of a fight: a shot either way, a hostile out, one beaten. */
const FIGHT = new Set(['ShotLanded', 'ShotMissed', 'HostileHit', 'ShipHit', 'EnemySpawned', 'EncounterEngaged', 'MissileLaunched', 'VolleyFired', 'EnemyDestroyed', 'ShipCaptured', 'EnemySurrendered']);
const hostileShots = (events: readonly GameEvent[]) => events.filter((e) => FIGHT.has(e.type));
const ending = (s: GameState, which: 'open' | 'license' | 'seal'): GameState => {
  const flags = Object.fromEntries(Object.entries(s.flags).filter(([k]) => !k.startsWith('ending.')));
  return { ...s, flags: { ...flags, [`ending.${which}`]: true as const } };
};

/** Open the next waiting transmission and say what node it opened at; then read it out (first choices). */
function heard(s0: GameState, dialogue: string, answers: string[] = []): { state: GameState; node: string } {
  expect(s0.comms[0]).toBe(dialogue);
  const s = must(content, s0, { type: 'OpenComms' });
  const node = s.dialogue!.node;
  const done = readComms({ ...s, dialogue: null, comms: [dialogue, ...s.comms] }, { [dialogue]: answers });
  return { state: done, node };
}

describe('the four late leads', () => {
  it('open on the v38 save\'s first tick: Leads (never pinned), two calls waiting, every giver on the map, no rock moved', () => {
    const s = v38();
    for (const m of [OATH, VIGIL, GHOST, HOME]) {
      expect(stageOf(s, m), m).toBe('offer');
      expect(onLead(content, s, m), m).toBe(true);
      expect(s.missions.pinned).not.toBe(m);
    }
    expect(s.comms).toEqual(expect.arrayContaining(['dialogue.dory.broken-oath-call', 'dialogue.ivo.fleet-of-one-call']));
    for (const c of ['contact.dory-oath', 'contact.kade-oath', 'contact.vess-vigil', 'contact.rill-ghost', 'contact.archivist-7-ghost', 'contact.mara-homecoming']) expect(shown(s, c), c).toBe(true);
    // The party is not on yet: no guest, the old Mara at the dock.
    for (const c of B1_CONTACTS[DOCK_NINE]!) expect(shown(s, c), c).toBe(false);
    expect(openingNode(content.dialogues.get('dialogue.mara.homecoming')!, s)).toBe('offer');
    assertInvariants(content, s);
  });

  it('the party reads as a party (Z1): every guest in a horseshoe round an open middle below the bays, the lights in the same view', () => {
    const dock = sector(DOCK_NINE);
    const st = dock.stations.find((x) => x.id === DOCK)!;
    const party = B1_CONTACTS[DOCK_NINE]!.map((id) => dock.contacts.find((c) => c.id === id)!);
    const lip = st.y + DOCK_NINE_PORT.lipY1;
    // The gathering view (src/render/flight-camera.ts) holds the kit's box from the garland on the lip down: every guest's
    // hull inside it, and the middle in it, so a ship among the guests has the lights and all of them in one view.
    const g = DOCK_NINE_KIT.gathering!;
    const box = { x0: st.x + g.x0, y0: st.y + g.y0, x1: st.x + g.x1, y1: st.y + g.y1 };
    expect(box.y0).toBeLessThan(lip);
    expect(gatheringViewTarget(PARTY, { ...box, near: g.near }, 480, 270)).not.toBeNull();
    for (const c of party) {
      expect(c.x - c.collisionRadius, c.id).toBeGreaterThanOrEqual(box.x0);
      expect(c.x + c.collisionRadius, c.id).toBeLessThanOrEqual(box.x1);
      expect(c.y + c.collisionRadius, c.id).toBeLessThanOrEqual(box.y1);
      expect(c.y, c.id).toBeGreaterThan(lip);
      // Gathered, not scattered: every guest within 230 of the middle, and the middle open (a medium hull and room).
      expect(Math.hypot(c.x - PARTY.x, c.y - PARTY.y), c.id).toBeLessThanOrEqual(230);
      expect(Math.hypot(c.x - PARTY.x, c.y - PARTY.y) - c.collisionRadius, c.id).toBeGreaterThanOrEqual(60);
      // Room between guests for their hulls as drawn (the largest party sprite is 128 pixels, Kade's Chimera).
      for (const o of party) if (o !== c) expect(Math.hypot(c.x - o.x, c.y - o.y), `${c.id} ${o.id}`).toBeGreaterThan(70);
      // Clear of every way out: a medium hull at a bay's mouth, a heavy one (radius 58) all the way south of the Long Arm's.
      for (const b of st.berths.filter((x) => x.kind === 'hangar')) expect(Math.hypot(c.x - (st.x + b.mouthX), c.y - (st.y + b.mouthY)), `${b.id} ${c.id}`).toBeGreaterThan(c.collisionRadius + 32);
      const arm = st.berths.find((x) => x.id === 'berth.dock-nine.long-arm')!;
      expect(Math.abs(c.x - (st.x + arm.mouthX)), `long arm ${c.id}`).toBeGreaterThan(c.collisionRadius + 58);
      // Each hull as drawn (any heading: half its sprite's diagonal) inside the box, so no guest is cut at the view's edge
      // (M8-ENDGAME-POLISH-01: on a phone Kade's and Mara's sterns were cut off).
      const r = drawnRadius(c.sprite);
      expect(c.x - r, `${c.id} drawn`).toBeGreaterThanOrEqual(box.x0);
      expect(c.x + r, `${c.id} drawn`).toBeLessThanOrEqual(box.x1);
      expect(c.y + r, `${c.id} drawn`).toBeLessThanOrEqual(box.y1);
    }
  });

  it('Brrk\'s fortunes desk, open while the lead is, stands clear of the party, the bays, the Long Arm and the breakwater (M8-ENDGAME-POLISH-01)', () => {
    const dock = sector(DOCK_NINE);
    const st = dock.stations.find((x) => x.id === DOCK)!;
    const desk = dock.contacts.find((c) => c.id === 'contact.brrk-fortune')!;
    const r = drawnRadius(desk.sprite);
    const g = DOCK_NINE_KIT.gathering!;
    // Not a guest standing just outside the circle: wholly outside the party's box, with room for a hull between.
    expect(desk.x + r + 60, 'clear of the party box').toBeLessThan(st.x + g.x0);
    for (const b of st.berths) expect(Math.hypot(desk.x - (st.x + b.mouthX), desk.y - (st.y + b.mouthY)), b.id).toBeGreaterThan(desk.collisionRadius + 120);
    for (const c of dock.contacts.filter((x) => x.id !== desk.id && x.appearsWith !== 'side.homecoming.party')) expect(Math.hypot(desk.x - c.x, desk.y - c.y), c.id).toBeGreaterThan(desk.collisionRadius + c.collisionRadius + 40);
    // Never among the rocks: the field is seeded round it (the "no rock moved" check is in side-quests-early-1).
    for (const a of generateSectorRocks(content, DOCK_NINE)) expect(Math.hypot(desk.x - a.x, desk.y - a.y), a.id).toBeGreaterThan(desk.collisionRadius + a.radius + 20);
    // Open while the lead is open, gone once the job is done.
    expect(desk.appearsWith).toBe('side.tiny-fortune.lead');
    expect(desk.leavesWith).toBe('side.tiny-fortune.done');
  });

  it('every new giver and guest stands where no rock ever stood: each sector\'s seeded field is the same without them', () => {
    // Mara back home after the party (M8-ENDGAME-POLISH-01) stands where she offered the job, on the same field.
    for (const [sec, ids] of Object.entries({ ...B1_CONTACTS, [DOCK_NINE]: [...B1_CONTACTS[DOCK_NINE]!, 'contact.mara-home'] })) {
      const raw = rawContent() as unknown as { sectors: { sectors: { id: string; contacts: { id: string }[] }[] }; missions: { missions: { stages: { objectives: { at?: string | null }[] }[] }[] } };
      const def = raw.sectors.sectors.find((x) => x.id === sec)!;
      def.contacts = def.contacts.filter((c) => !ids.includes(c.id));
      // The jobs that point at them point at someone else (the loader wants every `at` to stand somewhere).
      for (const m of raw.missions.missions) for (const st of m.stages) for (const o of st.objectives) if (o.at !== undefined && o.at !== null && ids.includes(o.at)) o.at = 'contact.mara-venn';
      const without = loadContent(raw as unknown as RawContent);
      expect(generateSectorRocks(content, sec), sec).toEqual(generateSectorRocks(without, sec));
    }
  });
});

// ---------- 7.4 Broken Oath ----------

const ANCHORAGE = { x: 3600, y: -1000 };

/** Take Dory's job (her call read first). */
function oathTaken(s0: GameState): GameState {
  let s = readComms(s0);
  s = talk(s, 'contact.dory-oath', ['take', 'bye']);
  s = steps(content, s, HOLD, 1);
  expect(stageOf(s, OATH)).toBe('find');
  // The Fair Share waits at its anchorage only once it is found (the find stage's effect).
  expect(s.encounter.scripted.some((e) => e.id === ESCORT)).toBe(false);
  return s;
}

/** Fight the Fair Share down and offer terms the moment they would be taken (the fight pilot repairs below 30%). */
function takeTheShade(start: GameState, events: GameEvent[]): GameState {
  let s = start;
  for (let t = 0; t < 4 * MINUTE; t++) {
    const enemy = s.encounter.enemy;
    if (enemy === null) {
      const out = stepWorld1(s, toward(s, ANCHORAGE.x, ANCHORAGE.y));
      s = out.state;
      events.push(...out.events);
      if (s.flags[`surrendered.${ESCORT}`] || s.flags[`captured.${ESCORT}`] || s.flags[`destroyed.${ESCORT}`]) break;
      continue;
    }
    if (s.target !== enemy.id) s = must(content, s, { type: 'SelectTarget', target: enemy.id });
    if (surrenderBlocker(content, s) === null) {
      const r = act(s, { type: 'OfferSurrender', enemy: enemy.id });
      events.push(...r.events);
      s = r.state;
      break;
    }
    // Hold fire once its hull is under a third, so the terms come before the wreck does.
    const low = enemy.hull < content.enemies.get(enemy.def)!.hull * 1000 * 0.3 && enemy.shield === 0;
    if (s.combat.firing === low) s = must(content, s, { type: 'SetFiring', firing: !low });
    const d = Math.hypot(enemy.x - s.ship.x, enemy.y - s.ship.y);
    const out = stepWorld1(s, d > 160 ? toward(s, enemy.x, enemy.y) : HOLD);
    s = out.state;
    events.push(...out.events);
    if (s.combat.hull < shipStats(content, s).hullMax * 1000 * 0.3) s = repaired(s);
  }
  return steps(content, s, HOLD, 1, events);
}
function stepWorld1(s: GameState, input: FlightInput): { state: GameState; events: readonly GameEvent[] } {
  const events: GameEvent[] = [];
  const state = run(s, 1, () => input, () => false, events);
  return { state, events };
}

describe('7.4 Broken Oath', () => {
  it('by the ledger, without a shot: Kade says where, 60 coolant sold at the Ring, the entry closed; the escort stands down; Dory\'s hauler home', { timeout: 240_000 }, () => {
    const events: GameEvent[] = [];
    let s = oathTaken(v38());
    // Ask Kade (his standing rule is met): the find stage's ask route.
    s = talk(s, 'contact.kade-oath', ['where', 'bye'], events);
    s = steps(content, s, HOLD, 1, events);
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: OATH, stage: 'find', route: 'ask' });
    expect(stageOf(s, OATH)).toBe('settle');
    expect(s.encounter.scripted.some((e) => e.id === ESCORT)).toBe(true);
    // Water for Lantern Row: coolant bought at Dock Nine, sold at the Charter Ring (its new coolant row).
    s = buy(dockAt(s, DOCK), COOLANT, 60);
    s = sell(dockAt(s, RING), COOLANT, 60, events);
    const red = s.reputation['faction.red-wake'] ?? 0;
    s = talk(s, 'contact.kade-oath', ['close', 'bye'], events);
    s = steps(content, s, HOLD, 1, events);
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: OATH, stage: 'settle', route: 'ledger' });
    expect(s.flags[`stood-down.${ESCORT}`]).toBe(true);
    expect(s.encounter.scripted.some((e) => e.id === ESCORT)).toBe(false);
    expect(s.reputation['faction.red-wake']).toBe(red + 10);
    expect(s.flags['side.broken-oath.by-ledger']).toBe(true);
    // Home: Dory's ledger line, the rewards, her ending line by transmission (the licence, the save's own ending).
    const credits = s.credits;
    const union = s.reputation['faction.belt-union'] ?? 0;
    s = talk(s, 'contact.dory-oath', ['home'], events);
    s = steps(content, s, HOLD, 1, events);
    expect(s.missions.completed).toContain(OATH);
    expect(s.credits).toBe(credits + 12_000);
    expect(s.reputation['faction.belt-union']).toBe(union + 5);
    expect(Object.values(s.modules)).toContain('module.utility.boarding-pod');
    expect(liveryBlocker(content, s, 'livery.ragline')).toBeNull();
    expect(heard(s, 'dialogue.dory.broken-oath-home').node).toBe('home-license');
    expect(hostileShots(events)).toEqual([]);
    expect(shown(s, 'contact.dory-oath') || shown(s, 'contact.kade-oath')).toBe(false);
    expect(openingNode(content.dialogues.get('dialogue.kade.broken-oath')!, s)).toBe('after-ledger');
    assertInvariants(content, s);
    expect(load(encodeSave(s, 1, 0, content))).toEqual(s);
  });

  it('by capture, tracked: a defeat at the escort tows the ship to the Den and the job waits; then the Fair Share takes terms', { timeout: 240_000 }, () => {
    const events: GameEvent[] = [];
    let s = oathTaken(v38());
    // Kade will not say where to a captain below his standing rule: the track route finds the anchorage instead.
    const low = { ...s, reputation: { ...s.reputation, 'faction.red-wake': -40 } };
    const asked = go(low, DEN);
    const kade = contact('contact.kade-oath');
    const talking = must(content, at(asked, kade.x - 60, kade.y), { type: 'Talk', contact: kade.id });
    expect(() => act(talking, { type: 'ResolveChoice', dialogue: talking.dialogue!.id, node: talking.dialogue!.node, choice: 'where' })).toThrow(/choice-locked/);
    s = at(go(s, DEN), ANCHORAGE.x - 900, ANCHORAGE.y);
    s = run(s, MINUTE, (x) => toward(x, ANCHORAGE.x, ANCHORAGE.y), (x) => stageOf(x, OATH) !== 'find', events);
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: OATH, stage: 'find', route: 'track' });
    expect(stageOf(s, OATH)).toBe('settle');
    // The Fair Share comes out; on a sliver of hull the ship goes down and is towed to the Den.
    s = run(s, 20 * SECOND, () => HOLD, (x) => x.encounter.enemy !== null, events);
    expect(s.encounter.enemy?.def).toBe('enemy.red-wake.oath-escort');
    const towed: GameEvent[] = [];
    // (Its arcshell kept down and its hull at a sliver: a fight already lost.)
    for (let t = 0; t < 2 * MINUTE && !towed.some((y) => y.type === 'ShipDisabled'); t++) {
      const beaten = { ...s, combat: { ...s.combat, hull: Math.min(s.combat.hull, 1000), shield: 0 } };
      s = run(beaten, 1, (x) => (x.encounter.enemy ? toward(x, x.encounter.enemy.x, x.encounter.enemy.y) : HOLD), () => false, towed);
    }
    expect(towed).toContainEqual(expect.objectContaining({ type: 'ShipDisabled', station: DEN_STATION }));
    expect(s.dockedAt).toBe(DEN_STATION);
    expect(stageOf(s, OATH)).toBe('settle');
    expect(s.encounter.scripted.some((e) => e.id === ESCORT)).toBe(true);
    expect(load(encodeSave(s, 1, 0, content))).toEqual(s);
    // Back out, repaired: beaten, then terms.
    s = at(repaired(s), ANCHORAGE.x - 300, ANCHORAGE.y);
    const red = s.reputation['faction.red-wake'] ?? 0;
    s = takeTheShade(s, events);
    expect(s.flags[`surrendered.${ESCORT}`] || s.flags[`captured.${ESCORT}`]).toBe(true);
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: OATH, stage: 'settle', route: 'capture' });
    expect(s.hangar.some((x) => x.hullId === 'hull.ragline.shade')).toBe(true);
    // Kade disowned them: taking their Shade costs no Red Wake standing (the route gives back what the prize took).
    expect(s.reputation['faction.red-wake'] ?? 0).toBeGreaterThanOrEqual(red);
    expect(stageOf(s, OATH)).toBe('return');
    s = talk(s, 'contact.dory-oath', ['home'], events);
    s = steps(content, s, HOLD, 1, events);
    expect(s.missions.completed).toContain(OATH);
    expect(s.flags['side.broken-oath.by-capture']).toBe(true);
    expect(openingNode(content.dialogues.get('dialogue.kade.homecoming-party')!, s)).toBe('captured');
    assertInvariants(content, s);
  });
});

// ---------- 7.5 Fleet of One ----------

/** Vess's job taken, the hulk read and the parts bought at the Ring: the patched node is next. */
function vigilPatched(s0: GameState, tow: string, events: GameEvent[]): GameState {
  let s = readComms(s0);
  s = talk(s, 'contact.vess-vigil', ['take', 'bye'], events);
  s = steps(content, s, HOLD, 1, events);
  expect(stageOf(s, VIGIL)).toBe('survey');
  s = steps(content, scanLandmark(s, 'landmark.graveyard.range-hulk'), HOLD, 1, events);
  expect(stageOf(s, VIGIL)).toBe('patch');
  s = buy(buy(dockAt(s, RING), TILES, 12), CORE, 4);
  s = talk(s, 'contact.vess-vigil', ['give', tow, 'bye'], events);
  s = steps(content, s, HOLD, 1, events);
  expect(stageOf(s, VIGIL)).toBe('tow');
  // Vess's crew took the parts with the stage.
  expect(s.cargo[TILES] ?? 0).toBe(0);
  expect(s.cargo[CORE] ?? 0).toBe(0);
  // The hulk leaves the range with the tow (no second Titan beside the moving one).
  expect(presentLandmarks(sector(GRAVE), s).some((l) => l.id === 'landmark.graveyard.range-hulk')).toBe(false);
  return s;
}

/** Stay with the tow (fighting off what comes) until the tow stage is done. */
function withTheTow(start: GameState, events: GameEvent[], until: (s: GameState) => boolean = (x) => stageOf(x, VIGIL) !== 'tow'): GameState {
  let s = start;
  for (let t = 0; t < 12 * MINUTE; t++) {
    const hostiles = [...(s.encounter.enemy ? [s.encounter.enemy] : []), ...s.encounter.wing.filter((e) => e.mode !== 'flee')];
    let input: FlightInput;
    if (hostiles.length > 0) {
      const target = [...hostiles].sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0]!;
      if (s.target !== target.id) s = must(content, s, { type: 'SelectTarget', target: target.id });
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      const d = Math.hypot(target.x - s.ship.x, target.y - s.ship.y);
      input = d > 150 ? toward(s, target.x, target.y) : HOLD;
    } else {
      if (s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: false });
      const lead = s.scenarios.convoys[0]?.ships.find((y) => !y.arrived);
      input = lead === undefined ? HOLD : Math.hypot(lead.x + 120 - s.ship.x, lead.y + 160 - s.ship.y) > 60 ? toward(s, lead.x + 120, lead.y + 160) : HOLD;
    }
    const out = stepWorld1(s, input);
    s = out.state;
    events.push(...out.events);
    if (s.combat.hull < shipStats(content, s).hullMax * 1000 * 0.3) s = repaired(s);
    if (until(s)) break;
    if (process.env['B1_DEBUG'] && t % 600 === 0) console.log(t, Math.round(s.ship.x), Math.round(s.ship.y), JSON.stringify(s.scenarios.convoys.map((c) => c.ships.map((x) => [Math.round(x.x), Math.round(x.y), x.leg, x.hull, x.arrived]))), stageOf(s, VIGIL), s.sectorId, s.dockedAt);
  }
  return s;
}

/** Vess hands the Iron Vigil over at the Ring; a yard on the forge shelf restores it. */
function restored(s0: GameState, events: GameEvent[]): GameState {
  let s = talk(s0, 'contact.vess-vigil', ['bye'], events);
  s = steps(content, s, HOLD, 1, events);
  const vigil = s.hangar.find((x) => x.hullId === TITAN)!;
  expect(vigil).toMatchObject({ station: RING, hull: content.hulls.get(TITAN)!.base.hull * 400 });
  // The forge shelf (its port the Ring): two solar arrays, a depot and a shipyard.
  const shelf = sector(GRAVE).claimSites[0]!;
  s = flyTo(content, at(go(s, GRAVE), shelf.x - 150, shelf.y + 150), shelf.x, shelf.y, shelf.manageRadius - 25);
  s = must(content, s, { type: 'Claim', site: shelf.id });
  s = stocked(s, shelf.id, [{ resource: R('alloy-plates'), missing: 36 }, { resource: CORE, missing: 4 }]);
  for (const [def, socket] of [['building.power.solar-array', 0], ['building.power.solar-array', 1], ['building.storage.depot', 2], ['building.industry.shipyard', 3]] as const) s = must(content, s, { type: 'Build', def, socket });
  const colony = s.colonies.find((c) => c.site === shelf.id)!;
  const yard = colony.buildings.find((b) => b.def === 'building.industry.shipyard')!.id;
  const quote = restoreQuote(content, s, colony, yard, vigil.id)!;
  s = stocked(s, shelf.id, quote.lines);
  s = must(content, s, { type: 'QueueRestore', building: yard, ship: vigil.id });
  return run(s, 8 * MINUTE, () => HOLD, (x) => x.missions.completed.includes(VIGIL), events);
}

describe('7.5 Fleet of One', () => {
  it('under the Den\'s writ, without a shot: the quiet tow to the Siege Line Gate; the Iron Vigil handed over at 40% and restored; Vess\'s yard crew', { timeout: 400_000 }, () => {
    const events: GameEvent[] = [];
    const credits0 = v38().credits;
    let s = vigilPatched(v38(), 'writ', events);
    expect(s.credits).toBeLessThanOrEqual(credits0 - 8_000);
    expect(s.scenarios.convoys.map((c) => c.id)).toEqual(['convoy.red-meridian.vigil-tow-quiet']);
    s = withTheTow(at(go(s, GRAVE), -1700, -500), events);
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: VIGIL, stage: 'tow', route: 'quiet' });
    for (const f of ['side.fleet-of-one.towed', 'side.fleet-of-one.by-quiet']) expect(s.flags[f], f).toBe(true);
    expect(hostileShots(events)).toEqual([]);
    expect(stageOf(s, VIGIL)).toBe('restore');
    const credits = s.credits;
    s = restored(s, events);
    expect(events).toContainEqual(expect.objectContaining({ type: 'HullManufactured', hull: TITAN, kind: 'restore' }));
    expect(s.missions.completed).toContain(VIGIL);
    expect(s.flags['side.fleet-of-one.done']).toBe(true);
    expect(s.credits).toBeGreaterThan(credits);
    expect(specialistPermille(content, s, 'towFee', 'H')).toBe(500);
    expect(specialistPermille(content, s, 'towFee', 'M')).toBe(1000);
    expect(heard(s, 'dialogue.ivo.fleet-of-one-home').node).toBe('home-license');
    assertInvariants(content, s);
  });

  it('escorted: a lost tow forms again at the range; flying cover, the breakers driven off, the Vigil gets through', { timeout: 400_000 }, () => {
    const events: GameEvent[] = [];
    let s = vigilPatched(v38(), 'escort', events);
    expect(s.scenarios.convoys.map((c) => c.id)).toEqual(['convoy.red-meridian.vigil-tow']);
    // A tow lost (its hull already gone to a sliver, then the first ambush): it forms again, the stage stands.
    s = { ...s, scenarios: { ...s.scenarios, convoys: s.scenarios.convoys.map((c) => ({ ...c, ships: c.ships.map((x) => ({ ...x, hull: 1000 })) })) } };
    s = at(go(s, GRAVE), -1700, -500);
    const lost: GameEvent[] = [];
    s = withTheTow(s, lost, (x) => x.flags['lost.convoy.red-meridian.vigil-tow'] === true);
    expect(lost).toContainEqual(expect.objectContaining({ type: 'ScenarioEnded', kind: 'convoy', id: 'convoy.red-meridian.vigil-tow', outcome: 'lost' }));
    s = steps(content, s, HOLD, 2, events);
    expect(stageOf(s, VIGIL)).toBe('tow');
    expect(s.scenarios.convoys.map((c) => c.id)).toEqual(['convoy.red-meridian.vigil-tow']);
    s = withTheTow(at(repaired(s), -1700, -500), events);
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: VIGIL, stage: 'tow', route: 'escort' });
    expect(s.flags['side.fleet-of-one.by-escort']).toBe(true);
    expect(stageOf(s, VIGIL)).toBe('restore');
    assertInvariants(content, s);
  });

  it('Kade\'s word runs the quiet tow once Broken Oath is settled; before that the choice is locked', () => {
    let s = readComms(v38());
    s = talk(s, 'contact.vess-vigil', ['take', 'bye']);
    s = steps(content, scanLandmark(steps(content, s, HOLD, 1), 'landmark.graveyard.range-hulk'), HOLD, 1);
    s = buy(buy(dockAt(s, RING), TILES, 12), CORE, 4);
    s = talk(s, 'contact.vess-vigil', ['give', 'later']);
    const vess = contact('contact.vess-vigil');
    const open = must(content, at(go(s, GRAVE), vess.x - 60, vess.y), { type: 'Talk', contact: vess.id });
    expect(open.dialogue!.node).toBe('patched');
    expect(() => act(open, { type: 'ResolveChoice', dialogue: open.dialogue!.id, node: 'patched', choice: 'kade' })).toThrow(/choice-locked/);
    const settled = { ...open, flags: { ...open.flags, 'side.broken-oath.done': true as const } };
    const r = act(settled, { type: 'ResolveChoice', dialogue: open.dialogue!.id, node: 'patched', choice: 'kade' });
    expect(r.state.scenarios.convoys.map((c) => c.id)).toEqual(['convoy.red-meridian.vigil-tow-quiet']);
    expect(r.state.credits).toBe(open.credits);
  });
});

// ---------- 8.4 Ghost in the Gate ----------

const echo = content.vaults.get(ECHO)!;
const consoleOf = (id: string) => echo.consoles.find((c) => c.id === id)!;
function powerTo(s: GameState, id: string, events: GameEvent[]): GameState {
  const c = consoleOf(id);
  const r = act(at(s, c.x, c.y + 60), { type: 'RouteVaultPower', vault: ECHO, console: id });
  events.push(...r.events);
  return steps(content, r.state, HOLD, 1, events);
}
function ghostTaken(s0: GameState): GameState {
  let s = talk(readComms(s0), 'contact.rill-ghost', ['take', 'bye']);
  s = steps(content, s, HOLD, 1);
  expect(stageOf(s, GHOST)).toBe('answer');
  expect(vaultOf(s, ECHO)?.status).toBe('armed');
  return s;
}
const sentriesUp = (s: GameState) => s.encounter.wing.filter((e) => e.def === SENTRY && e.group?.startsWith(`vault:${ECHO}:`) === true);

describe('8.4 Ghost in the Gate', () => {
  it('with no surge, no fight: the consoles woken in the handshake\'s order (no sentry ever wakes); the three pieces; the entry rebuilt; the last cycle heard', { timeout: 300_000 }, () => {
    const events: GameEvent[] = [];
    let s = ghostTaken(v38());
    // Inside the vault and lingering: nothing wakes.
    s = run(at(s, consoleOf('east').x - 200, consoleOf('east').y), 10 * SECOND, () => HOLD, () => false, events);
    expect(sentriesUp(s)).toEqual([]);
    for (const c of echo.sequence) s = powerTo(s, c, events);
    expect(s.flags[`opened.${ECHO}`]).toBe(true);
    expect(events.some((e) => e.type === 'VaultSurge' || (e.type === 'EnemySpawned' && e.def === SENTRY))).toBe(false);
    expect(s.flags['side.ghost-gate.answered']).toBe(true);
    s = heard(s, 'dialogue.pip.ghost-answer').state;
    expect(stageOf(s, GHOST)).toBe('pieces');
    // The pieces: the First Camp, the Reading Room's plates, the first console in the Heart.
    s = scanLandmark(s, 'landmark.broken-gate.first-camp');
    s = scanLandmark(go(s, ARCHIVE), 'landmark.archive.reading-room');
    s = scanLandmark(go(s, HEART), 'landmark.heart.first-console');
    s = steps(content, s, HOLD, 1, events);
    expect(stageOf(s, GHOST)).toBe('assemble');
    s = talk(s, 'contact.archivist-7-ghost', ['enter', 'ok'], events);
    s = steps(content, s, HOLD, 1, events);
    expect(s.flags['side.ghost-gate.entered']).toBe(true);
    expect(stageOf(s, GHOST)).toBe('hear');
    const credits = s.credits;
    const log = heard(s, 'dialogue.archivist.ghost-log', ['go', 'more', 'pip', 'heard']);
    expect(log.node).toBe('license');
    s = steps(content, log.state, HOLD, 1, events);
    expect(s.missions.completed).toContain(GHOST);
    expect(s.credits).toBe(credits + 15_000);
    expect(s.flags['blueprint.plan.module.legacy-core']).toBe(true);
    expect(hostileShots(events)).toEqual([]);
    expect(shown(s, 'contact.rill-ghost') || shown(s, 'contact.archivist-7-ghost')).toBe(false);
    assertInvariants(content, s);
  });

  it('a wrong console surges and wakes the two sentries; woken right after that, the seal opens and they stand down', { timeout: 120_000 }, () => {
    const events: GameEvent[] = [];
    let s = ghostTaken(v38());
    s = powerTo(s, 'north', events);
    expect(events).toContainEqual(expect.objectContaining({ type: 'VaultSurge', vault: ECHO, console: 'north' }));
    s = steps(content, s, HOLD, 2, events);
    expect(sentriesUp(s)).toHaveLength(2);
    for (const c of echo.sequence) s = powerTo(repaired(s), c, events);
    expect(s.flags[`opened.${ECHO}`]).toBe(true);
    expect(sentriesUp(s)).toEqual([]);
    expect(stageOf(s, GHOST)).toBe('pieces');
  });
});

// ---------- 8.5 Homecoming ----------

describe('8.5 Homecoming', () => {
  it('Hollow-17, the fleet on the board, home to the party (guests, lights, the toast); the exhibition opens on completion; the founder\'s rewards', { timeout: 300_000 }, () => {
    const events: GameEvent[] = [];
    let s = readComms(v38());
    s = talk(s, 'contact.mara-homecoming', ['yes', 'bye'], events);
    s = steps(content, s, HOLD, 1, events);
    expect(stageOf(s, HOME)).toBe('hollow');
    s = at(go(s, HOLLOW, events), 0, 120);
    expect(stageOf(s, HOME)).toBe('showcase');
    s = heard(s, 'dialogue.pip.homecoming-hollow').state;
    // The fleet: five ships, two on orders (the save's Mothership already mines; a new Kestrel hauls from home).
    s = dockAt(s, DOCK);
    s = must(content, s, { type: 'BuyHull', hull: 'hull.union.kestrel' });
    s = must(content, s, { type: 'BuyHull', hull: 'hull.vela.needle' });
    const kestrel = s.hangar.find((x) => x.hullId === 'hull.union.kestrel')!;
    s = stocked(s, s.colonies[0]!.site, [{ resource: R('ferrite-plates'), missing: 20 }]);
    s = must(content, s, { type: 'HireCaptain', ship: kestrel.id });
    const assigned = act(s, { type: 'AssignJob', ship: kestrel.id, order: { kind: 'haul', resource: R('ferrite-plates'), site: s.colonies[0]!.site } });
    events.push(...assigned.events);
    s = steps(content, assigned.state, HOLD, 1, events);
    expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: HOME, stage: 'showcase', route: 'fleet' });
    // Docked at Dock Nine already: the party starts at once.
    s = steps(content, s, HOLD, 1, events);
    expect(events).toContainEqual({ type: 'MissionStageCompleted', mission: HOME, stage: 'party' });
    expect(stageOf(s, HOME)).toBe('toast');
    expect(s.flags[PARTY_MARK]).toBe(true);
    expect(s.flags[PARTY_OVER]).toBeUndefined();
    for (const c of B1_CONTACTS[DOCK_NINE]!) expect(shown(s, c), c).toBe(true);
    expect(shown(s, 'contact.mara-homecoming')).toBe(false);
    // One Mara at a time: at the party she is the host.
    expect(MARAS.filter((c) => shown(s, c))).toEqual(['contact.mara-party']);
    // Every guest remembers something real: the save's own flags pick their lines.
    expect(openingNode(content.dialogues.get('dialogue.quill.homecoming-party')!, s)).toBe('calmed');
    expect(openingNode(content.dialogues.get('dialogue.sorrel.homecoming-party')!, s)).toBe('pledged');
    expect(openingNode(content.dialogues.get('dialogue.kade.homecoming-party')!, s)).toBe('uninvited');
    // Each guest from the party's open middle side of them (Z1 gathered them in a horseshoe below the bays).
    for (const g of [...GUESTS, 'kade']) {
      s = must(content, beside(s, `contact.${g}-party`), { type: 'Talk', contact: `contact.${g}-party` });
      s = say(s, 'bye', events);
      expect(s.dialogue, g).toBeNull();
    }
    s = steps(content, s, HOLD, 1, events);
    for (const g of GUESTS) expect(s.missions.active[HOME]!.done).toContain(`met-${g}`);
    const credits = s.credits;
    const end: GameEvent[] = [];
    s = talk(s, 'contact.mara-party', ['ready', 'drink'], end);
    s = steps(content, s, HOLD, 1, end);
    events.push(...end);
    expect(s.missions.completed).toContain(HOME);
    expect(exhibitionOpensOn(end)).toBe(true);
    // 10,000 Cr (and whatever the save's mining Mothership sold meanwhile).
    expect(s.credits).toBeGreaterThanOrEqual(credits + 10_000);
    expect(s.flags[PARTY_OVER]).toBe(true);
    for (const g of [...GUESTS, 'kade']) expect(shown(s, `contact.${g}-party`), g).toBe(false);
    // Mara leaves the party like every guest (M8-ENDGAME-POLISH-01) and is back where she offered the job, her
    // after-party line on the same dialogue.
    expect(shown(s, 'contact.mara-party')).toBe(false);
    expect(shown(s, 'contact.mara-home')).toBe(true);
    expect(MARAS.filter((c) => shown(s, c))).toEqual(['contact.mara-home']);
    expect(content.sectors.get(DOCK_NINE)!.contacts.find((c) => c.id === 'contact.mara-home')!.dialogue).toBe('dialogue.mara.homecoming-party');
    expect(openingNode(content.dialogues.get('dialogue.mara.homecoming-party')!, s)).toBe('after');
    expect(liveryBlocker(content, s, 'livery.founder')).toBeNull();
    expect(titleBlocker(content, s, 'title.founder')).toBeNull();
    expect(standingMonuments(content, s)).toContain('monument.founder-trophy');
    assertInvariants(content, s);
    expect(load(encodeSave(s, 1, 0, content))).toEqual(s);
  });

  it('the party has no fight and no clock: leaving before the toast keeps the guests waiting', () => {
    let s = readComms(v38());
    s = talk(s, 'contact.mara-homecoming', ['yes', 'bye']);
    const party = { ...steps(content, s, HOLD, 1), flags: { ...s.flags, 'side.homecoming.party': true as const } };
    const later = run(leave(party), 2 * MINUTE);
    for (const c of B1_CONTACTS[DOCK_NINE]!) expect(shown(later, c), c).toBe(true);
  });
});

// ---------- The endings change only their lines ----------

describe('the endings', () => {
  it('pick only the opening lines of Dory\'s, Ivo\'s, the log\'s and Mara\'s ending conversations; no late mission reads an ending flag', () => {
    const s = v38();
    const node = (d: string, e: 'open' | 'license' | 'seal') => openingNode(content.dialogues.get(d)!, ending(s, e));
    expect(['open', 'license', 'seal'].map((e) => node('dialogue.dory.broken-oath-home', e as 'open'))).toEqual(['home-open', 'home-license', 'home']);
    expect(['open', 'license', 'seal'].map((e) => node('dialogue.ivo.fleet-of-one-home', e as 'open'))).toEqual(['home-open', 'home-license', 'home']);
    expect(['open', 'license', 'seal'].map((e) => node('dialogue.archivist.ghost-log', e as 'open'))).toEqual(['open', 'license', 'seal']);
    expect(['open', 'license', 'seal'].map((e) => node('dialogue.mara.homecoming-party', e as 'open'))).toEqual(['toast-open', 'toast-license', 'toast-seal']);
    for (const m of [OATH, VIGIL, GHOST, HOME]) expect(JSON.stringify(content.missions.get(m)), m).not.toMatch(/ending\./);
  });
});
