import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { missionMarkers, selectSectorMap } from '../../src/application/navigation.ts';
import { selectDialogue, selectHud, selectJournal, selectTransmissionLog, selectTransmissionReplay, withControlSide } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { nextObjective, objectiveStatus, stepMissions } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { visibleContacts } from '../../src/domain/world.ts';
import { assertInvariants, cmd, flyTo, must, steps } from './helpers.ts';

const content = bundledContent();
const sector = content.sectors.get('sector.anchor.dock-nine')!;
const dock = sector.stations[0]!;
const brrk = sector.contacts.find((c) => c.id === 'contact.brrk-of-seven')!;
const mara = sector.contacts.find((c) => c.id === 'contact.mara-venn')!;
const tallow = sector.landmarks.find((l) => l.id === 'landmark.tallow')!;
const site = sector.claimSites[0]!;
const HOLD = { thrust: { x: 0, y: 0 }, brake: true };
const SECOND = 30;
const OPENING = 'mission.ch1.broken-contract';
const MARA = 'mission.ch1.empty-rock';
const HOLLOW = 'mission.ch1.hollow-17';
const FERRITE = 'resource.ferrite-ore';
const SILICATE = 'resource.silicate';
const PLATES = 'resource.ferrite-plates';

/** Mine the nearest rocks of a resource until the hold carries `units` of it. */
function mineUntil(state: GameState, resource: string, units: number): GameState {
  let s = state;
  for (let guard = 0; guard < 12 && (s.cargo[resource] ?? 0) < units; guard++) {
    const rock = s.asteroids
      .filter((a) => a.resource === resource && a.remaining > 0)
      .sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0]!;
    s = must(content, s, { type: 'SelectTarget', target: rock.id });
    s = flyTo(content, s, rock.x, rock.y, rock.radius + 40);
    s = must(content, s, { type: 'StartMining' });
    for (let i = 0; i < 90 * SECOND && s.mining.active && (s.cargo[resource] ?? 0) < units; i++) s = steps(content, s, HOLD, 1);
    if (s.mining.active) s = must(content, s, { type: 'StopMining' });
  }
  return s;
}

function say(s: GameState, choice: string): GameState {
  return must(content, s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice });
}

/** The five-minute onboarding through real commands: mine, sell, fit, answer Brrk. Returns before the last answer. */
function beforeBrrkAnswers(): GameState {
  let s = mineUntil(createNewGame(content), FERRITE, 12);
  s = flyTo(content, s, dock.x, dock.y, dock.dockRadius - 30);
  s = must(content, s, { type: 'Dock', station: dock.id });
  s = must(content, s, { type: 'SellAll', quoteVersion: s.markets[dock.id]!.version });
  s = must(content, s, { type: 'BuyModule', module: 'module.utility.cargo-rack' });
  const rack = Object.keys(s.modules).find((i) => s.modules[i] === 'module.utility.cargo-rack')!;
  s = must(content, s, { type: 'Install', slot: 'utility-1', instance: rack, expectedFitVersion: s.fitVersion });
  s = must(content, s, { type: 'Undock' });
  s = flyTo(content, s, brrk.x, brrk.y, brrk.talkRadius - 15);
  s = must(content, s, { type: 'Talk', contact: brrk.id });
  s = say(s, 'help-free');
  return say(s, 'next');
}

function afterOpening(): GameState {
  return say(beforeBrrkAnswers(), 'lead-mining');
}

/** Read every waiting transmission, answering each with the given choices in order (or its first choice). */
function readComms(state: GameState, answers: Record<string, string[]> = {}): GameState {
  let s = state;
  // Finish a conversation already open before reading the queue.
  while (s.dialogue !== null) s = say(s, content.dialogues.get(s.dialogue.id)!.nodes[s.dialogue.node]!.choices[0]!.id);
  while (s.comms.length > 0) {
    const id = s.comms[0]!;
    s = must(content, s, { type: 'OpenComms' });
    const queue = [...(answers[id] ?? [])];
    while (s.dialogue !== null) {
      const node = content.dialogues.get(s.dialogue.id)!.nodes[s.dialogue.node]!;
      s = say(s, queue.shift() ?? node.choices[0]!.id);
    }
  }
  return s;
}

describe('missions: the journal', () => {
  it('a new game opens with Broken Contract in the journal and pinned, without a single event', () => {
    const s = createNewGame(content);
    expect(Object.keys(s.missions.active)).toEqual([OPENING]);
    expect(s.missions.pinned).toBe(OPENING);
    expect(nextObjective(content, s, OPENING)!.id).toBe('sell-ore');
    expect(s.comms).toEqual([]);
  });

  it('counts sales only from the stage start, latches yes/no objectives, and shows progress', () => {
    let s = mineUntil(createNewGame(content), FERRITE, 6);
    s = flyTo(content, s, dock.x, dock.y, dock.dockRadius - 30);
    s = must(content, s, { type: 'Dock', station: dock.id });
    s = must(content, s, { type: 'SellAll', quoteVersion: s.markets[dock.id]!.version });
    const def = content.missions.get(OPENING)!;
    const sell = def.stages[0]!.objectives.find((o) => o.id === 'sell-ore')!;
    const sold = s.missions.active[OPENING]!.counts['sell-ore']!;
    expect(sold).toBeGreaterThanOrEqual(6);
    expect(objectiveStatus(content, s, s.missions.active[OPENING]!, sell)).toEqual({ done: sold >= 10, have: Math.min(sold, 10), need: 10 });
  });

  it('optional calibration buoys latch when flown through and never block the mission', () => {
    let s = createNewGame(content);
    const buoy = content.missions.get(OPENING)!.stages[0]!.objectives.find((o) => o.id === 'buoy-1')!;
    if (buoy.kind !== 'reach') throw new Error('buoy is a waypoint');
    const events: GameEvent[] = [];
    s = flyTo(content, s, buoy.x, buoy.y, 20);
    s = steps(content, s, HOLD, 1, events);
    expect(s.missions.active[OPENING]!.done).toContain('buoy-1');
    expect(nextObjective(content, s, OPENING)!.id).toBe('sell-ore');
  });
});

describe('missions: what the player sees', () => {
  it('the HUD follows the pinned mission after onboarding, with progress; the journal lists objectives, rewards and what is done', () => {
    let s = must(content, mineUntil(createNewGame(content), FERRITE, 4), { type: 'SkipTutorial' });
    s = flyTo(content, s, dock.x, dock.y, dock.dockRadius - 30);
    s = must(content, s, { type: 'Dock', station: dock.id });
    s = must(content, s, { type: 'SellAll', quoteVersion: s.markets[dock.id]!.version });
    const sold = s.missions.active[OPENING]!.counts['sell-ore']!;
    expect(selectHud(content, s).objective).toBe(`Broken Contract: Mine ore and sell 10 units at Dock Nine (${sold}/10)`);
    const j = selectJournal(content, s);
    expect(j.active[0]).toMatchObject({ code: '1.1', title: 'Broken Contract', pinned: true, part: 'Part 1 of 1', reward: '300 Cr and a repair kit' });
    expect(j.active[0]!.objectives.filter((o) => o.optional).map((o) => o.id)).toEqual(['buoy-1', 'buoy-2', 'buoy-3']);
    expect(selectHud(content, must(content, s, { type: 'PinMission', mission: null })).objective).toBe('');
  });

  it('markers point at the next places of the pinned job, in flight and on the chart', () => {
    const s = afterOpening();
    expect(missionMarkers(content, s)).toEqual([]); // "meet Mara": her tug carries its own signal ring
    const finding: GameState = { ...s, flags: { ...s.flags, 'mara.met': true as const } };
    const next = stepMissions(content, finding, []);
    expect(missionMarkers(content, next)).toEqual([{ x: -760, y: 720, label: "Fly out to the Tallow's last position, south-west", kind: 'waypoint' }]);
    expect(selectSectorMap(content, next).places[0]).toMatchObject({ kind: 'mission', x: -760, y: 720 });
  });

  it('a locked dialogue choice is shown with its reason', () => {
    let s = readComms(afterOpening());
    s = flyTo(content, s, mara.x, mara.y, mara.talkRadius - 20);
    s = say(must(content, s, { type: 'Talk', contact: mara.id }), 'deal');
    s = must(content, s, { type: 'Talk', contact: mara.id });
    expect(selectDialogue(content, s)!.choices.map((c) => c.locked)).toEqual(["Salvage the Tallow's transponder first", null, null]);
  });
});

describe('chapter 1, end to end through commands and ticks', () => {
  it('Broken Contract completes from the onboarding, pays once, and ends with a choice of what next', () => {
    const before = beforeBrrkAnswers();
    const last = cmd({ type: 'ResolveChoice', dialogue: before.dialogue!.id, node: 'leads', choice: 'lead-mining' });
    const r = applyCommand(content, before, last);
    if (!r.ok) throw new Error(r.detail);
    let s = r.value.state;
    expect(r.value.events).toContainEqual({ type: 'MissionCompleted', mission: OPENING });
    expect(s.credits).toBe(before.credits + 300);
    expect(s.supplies).toEqual({ 'supply.repair-kit': 1 });
    expect(s.missions.active[MARA]).toBeDefined();
    expect(s.missions.pinned).toBe(MARA);
    expect(s.flags['mara.arrived']).toBe(true);
    // Replaying the same command is a no-op: no second reward.
    const again = applyCommand(content, s, last);
    expect(again.ok && again.value.duplicate).toBe(true);
    // The first freely chosen objective (masterplan §06.3): PIP offers Mara, the job board or free flight.
    s = must(content, s, { type: 'OpenComms' });
    expect(s.dialogue).toEqual({ id: 'dialogue.pip.next-steps', node: 'report' });
    s = say(s, 'free');
    expect(s.missions.pinned).toBeNull();
    s = say(s, 'ok');
    expect(s.dialogue).toBeNull();
    s = must(content, s, { type: 'PinMission', mission: MARA });
    expect(s.missions.pinned).toBe(MARA);
    expect(s.missions.completed).toEqual([OPENING]);
    assertInvariants(content, s);
  });

  it('the claim needs a deed, and Mara appears only once her job begins', () => {
    const early = flyTo(content, createNewGame(content), site.x, site.y, site.manageRadius - 25);
    expect(applyCommand(content, early, cmd({ type: 'Claim', site: site.id }))).toMatchObject({ ok: false, code: 'claim-locked' });
    expect(visibleContacts(sector, early).map((c) => c.id)).toEqual([brrk.id]);
    const nearMara = flyTo(content, createNewGame(content), mara.x, mara.y, mara.talkRadius - 20);
    expect(applyCommand(content, nearMara, cmd({ type: 'Talk', contact: mara.id }))).toMatchObject({ ok: false, code: 'unknown-contact' });
    expect(visibleContacts(sector, afterOpening()).map((c) => c.id)).toEqual([brrk.id, mara.id]);
  });

  it('The Empty Rock: meet Mara, find the Tallow (a raider comes), recover, deliver, choose a laser', () => {
    let s = readComms(afterOpening(), { 'dialogue.pip.next-steps': ['mara'] });
    s = flyTo(content, s, mara.x, mara.y, mara.talkRadius - 20);
    s = must(content, s, { type: 'Talk', contact: mara.id });
    expect(s.dialogue!.node).toBe('brief');
    s = say(s, 'catch');
    s = say(s, 'ok');
    expect(nextObjective(content, s, MARA)!.id).toBe('find-tallow');
    // Mara's job before the goods: the hand-over is refused with the reason, not hidden.
    s = must(content, s, { type: 'Talk', contact: mara.id });
    expect(s.dialogue!.node).toBe('check');
    expect(applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: s.dialogue!.id, node: 'check', choice: 'here' }))).toMatchObject({ ok: false, code: 'choice-locked', detail: "Salvage the Tallow's transponder first" });
    s = say(s, 'later');

    // Find the Tallow: arriving schedules the raid, five seconds out.
    const events: GameEvent[] = [];
    s = flyTo(content, s, tallow.x, tallow.y, 60);
    s = steps(content, s, HOLD, 1, events);
    expect(nextObjective(content, s, MARA)!.id).toBe('salvage-tallow');
    // The raid is due, or already here (it can arrive while the ship is still braking).
    expect(s.encounter.nextSpawnTick !== null || s.encounter.enemy !== null).toBe(true);
    s = must(content, s, { type: 'Salvage', landmark: tallow.id });
    for (let i = 0; i < 10 * SECOND && s.encounter.enemy === null; i++) s = steps(content, s, HOLD, 1, events);
    s = must(content, s, { type: 'SelectTarget', target: s.encounter.enemy!.id });
    s = must(content, s, { type: 'SetFiring', firing: true });
    // Fight the raider with the starter autocannon (the optional objective), steering at it.
    for (let i = 0; i < 120 * SECOND && !(s.encounter.defeated > 0); i++) {
      const e = s.encounter.enemy;
      if (e && s.target !== e.id) s = must(content, s, { type: 'SelectTarget', target: e.id });
      const dx = e ? e.x - s.ship.x : 0;
      const dy = e ? e.y - s.ship.y : 0;
      const d = Math.hypot(dx, dy) || 1;
      s = steps(content, s, e && d > 140 ? { thrust: { x: dx / d, y: dy / d }, brake: false } : HOLD, 1, events);
    }
    expect(s.encounter.defeated).toBe(1);
    expect(s.missions.active[MARA]!.done).toContain('drive-off');
    // Raiders do not keep coming before there is a claim to raid.
    expect(s.encounter.nextSpawnTick).toBeNull();

    s = mineUntil(s, SILICATE, 15);
    expect(nextObjective(content, s, MARA)!.id).toBe('hand-over');
    s = flyTo(content, s, mara.x, mara.y, mara.talkRadius - 20);
    s = must(content, s, { type: 'Talk', contact: mara.id });
    const silicate = s.cargo[SILICATE]!;
    const credits = s.credits;
    const modules = Object.keys(s.modules).length;
    s = say(s, 'here');
    s = say(s, 'take');
    expect(s.cargo[SILICATE] ?? 0).toBe(silicate - 15);
    s = say(s, 'mining');
    s = say(s, 'noted');
    expect(Object.keys(s.modules)).toHaveLength(modules + 1);
    expect(Object.values(s.modules)).toContain('module.mining.laser-mk2');
    expect(s.missions.completed).toEqual([OPENING, MARA]);
    expect(s.credits).toBe(credits + 450);
    expect(s.flags['deed.first-claim']).toBe(true);
    // Ivo calls; the next mission is pinned.
    expect(s.comms).toEqual(['dialogue.ivo.hollow-17']);
    expect(s.missions.pinned).toBe(HOLLOW);
    // Mara has moved on in her own conversation.
    s = must(content, s, { type: 'Talk', contact: mara.id });
    expect(s.dialogue!.node).toBe('after');
    s = say(s, 'fine');
    assertInvariants(content, s);

    // ---------- Hollow-17 ----------
    s = readComms(s);
    const survey = content.missions.get(HOLLOW)!.stages[0]!.objectives;
    for (const o of survey) {
      if (o.kind !== 'reach') throw new Error('survey points are waypoints');
      s = flyTo(content, s, o.x, o.y, 15);
    }
    s = steps(content, s, HOLD, 1);
    expect(nextObjective(content, s, HOLLOW)!.id).toBe('claim-rock');
    s = flyTo(content, s, site.x, site.y, site.manageRadius - 25);
    s = must(content, s, { type: 'Claim', site: site.id });
    s = must(content, s, { type: 'Build', def: 'building.industry.refinery', socket: 0 });
    s = must(content, s, { type: 'Build', def: 'building.power.solar-array', socket: 1 });
    s = must(content, s, { type: 'Build', def: 'building.storage.depot', socket: 2 });
    expect(nextObjective(content, s, HOLLOW)!.id).toBe('refine-plates');
    s = must(content, s, { type: 'SetRecipe', building: s.colony!.buildings[0]!.id, recipe: 'recipe.ferrite-plates' });
    s = mineUntil(s, FERRITE, 16);
    s = flyTo(content, s, site.x, site.y, site.manageRadius - 25);
    s = must(content, s, { type: 'Transfer', resource: FERRITE, units: s.cargo[FERRITE]!, direction: 'to-colony' });
    s = steps(content, s, HOLD, 4 * 12 * SECOND + 10);
    // Twelve plates finish the stage; Ivo calls.
    expect(nextObjective(content, s, HOLLOW)!.id).toBe('answer-ivo');
    expect(s.comms).toEqual(['dialogue.ivo.registered']);
    const plates = s.colony!.storage[PLATES] ?? 0;
    const beforeIvo = s.credits;
    s = readComms(s, { 'dialogue.ivo.registered': ['cinder', 'ok'] });
    expect(s.missions.completed).toEqual([OPENING, MARA, HOLLOW]);
    expect(s.credits).toBe(beforeIvo + 900);
    expect((s.colony!.storage[PLATES] ?? 0) + (s.cargo[PLATES] ?? 0)).toBeGreaterThan(plates);
    expect(s.flags['unlock.cinder']).toBe(true);
    expect(s.missions.pinned).toBeNull();
    assertInvariants(content, s);
  });
});

describe('mission rules', () => {
  it('a carried objective is live: the goods must be in the hold when the stage completes', () => {
    const base = afterOpening();
    const at: GameState = { ...base, flags: { ...base.flags, 'mara.met': true, [`salvaged.${tallow.id}`]: true }, missions: { ...base.missions, active: { [MARA]: { stage: 2, counts: {}, done: [], missed: [], startedTick: 0 } } } };
    const short = stepMissions(content, { ...at, cargo: { [SILICATE]: 14 } }, []);
    expect(short.missions.active[MARA]!.stage).toBe(2);
    const events: GameEvent[] = [];
    const enough = stepMissions(content, { ...at, cargo: { [SILICATE]: 15 } }, events);
    expect(enough.missions.active[MARA]!.stage).toBe(3);
    // The raider was never fought: the optional objective is recorded as missed, not failed.
    expect(enough.missions.active[MARA]!.missed).toEqual(['drive-off']);
    expect(events).toContainEqual({ type: 'MissionStageCompleted', mission: MARA, stage: 'recover' });
  });

  it('a completed mission never restarts or pays again, and unknown pins are refused', () => {
    const s = afterOpening();
    const again = stepMissions(content, s, [{ type: 'Sold', resource: FERRITE, units: 50, credits: 1 }]);
    expect(again.missions.completed).toEqual([OPENING]);
    expect(again.credits).toBe(s.credits);
    expect(applyCommand(content, s, cmd({ type: 'PinMission', mission: OPENING }))).toMatchObject({ ok: false, code: 'unknown-mission' });
    expect(applyCommand(content, s, cmd({ type: 'PinMission', mission: 'mission.nope' }))).toMatchObject({ ok: false, code: 'unknown-mission' });
  });

  it('comms open oldest first, one at a time, and an empty queue is refused', () => {
    let s = afterOpening();
    expect(s.comms).toEqual(['dialogue.pip.next-steps', 'dialogue.mara.hail']);
    s = must(content, s, { type: 'OpenComms' });
    expect(s.dialogue!.id).toBe('dialogue.pip.next-steps');
    expect(applyCommand(content, s, cmd({ type: 'OpenComms' }))).toMatchObject({ ok: false, code: 'in-dialogue' });
    s = readComms(s);
    expect(applyCommand(content, s, cmd({ type: 'OpenComms' }))).toMatchObject({ ok: false, code: 'no-comms' });
  });

  it('a repair kit restores 60 hull in flight, once, and is refused docked, at full hull or when none is left', () => {
    let s = afterOpening();
    const max = shipStats(content, s).hullMax * 1000;
    expect(applyCommand(content, s, cmd({ type: 'UseSupply', supply: 'supply.repair-kit' }))).toMatchObject({ ok: false, code: 'no-damage' });
    s = { ...s, combat: { ...s.combat, hull: max - 100_000 } };
    expect(applyCommand(content, { ...s, dockedAt: dock.id }, cmd({ type: 'UseSupply', supply: 'supply.repair-kit' }))).toMatchObject({ ok: false, code: 'docked' });
    s = must(content, s, { type: 'UseSupply', supply: 'supply.repair-kit' });
    expect(s.combat.hull).toBe(max - 40_000);
    expect(s.supplies).toEqual({});
    expect(applyCommand(content, s, cmd({ type: 'UseSupply', supply: 'supply.repair-kit' }))).toMatchObject({ ok: false, code: 'none-left' });
  });

  it('the Cinder lane stays closed until Hollow-17 is registered', () => {
    const shale = content.sectors.get('sector.anchor.shale-belt')!;
    const lane = shale.gates.find((g) => g.id === 'gate.shale.cinder-lane')!;
    const base = createNewGame(content);
    const at: GameState = { ...base, sectorId: shale.id, asteroids: [], ship: { ...base.ship, x: lane.x, y: lane.y }, cargo: { 'resource.fuel-cell': 1 } };
    expect(applyCommand(content, at, cmd({ type: 'Jump', gate: lane.id }))).toMatchObject({ ok: false, code: 'gate-locked' });
    const open = applyCommand(content, { ...at, flags: { 'unlock.cinder': true } }, cmd({ type: 'Jump', gate: lane.id }));
    expect(open.ok && open.value.state.sectorId).toBe('sector.cinder.foundry-exchange');
  });

  it('progress survives save and reload mid-mission, and a save that lies about it is refused', () => {
    const s = readComms(afterOpening(), { 'dialogue.pip.next-steps': ['mara'] });
    const back = decodeSave(encodeSave(s, 5, 1_800_000_000_000), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state.missions).toEqual(s.missions);
    expect(back.value.state.supplies).toEqual(s.supplies);
    const bad = (patch: Partial<GameState>): string => {
      const r = decodeSave(encodeSave({ ...s, ...patch }, 6, 1_800_000_000_000), content);
      return r.ok ? 'accepted' : r.detail;
    };
    expect(bad({ missions: { ...s.missions, completed: [OPENING, OPENING] } })).toMatch(/completed twice/);
    expect(bad({ missions: { ...s.missions, active: { [MARA]: { stage: 9, counts: {}, done: [], missed: [], startedTick: 0 } } } })).toMatch(/stage out of range/);
    expect(bad({ missions: { ...s.missions, pinned: HOLLOW } })).toMatch(/pinned mission is not active/);
    expect(bad({ comms: ['dialogue.nope'] })).toMatch(/unknown transmission/);
    expect(bad({ supplies: { 'supply.nope': 1 } })).toMatch(/unknown supply/);
  });

  it('a v11 save from before the campaign keeps its claim and lane, finishes the opening on the first tick, and is paid once', () => {
    const d = decodeSave(readFileSync('tests/fixtures/save-v11-colony-before-campaign.json', 'utf8').trim(), content);
    if (!d.ok) throw new Error(d.detail);
    const v12 = d.value.state;
    expect(v12.schemaVersion).toBe(12);
    expect(content.tutorialSteps[v12.tutorial.step]!.id).toBe('free');
    expect(v12.colony!.buildings).toHaveLength(2);
    expect(v12.flags['deed.first-claim'] && v12.flags['unlock.cinder']).toBe(true);
    const events: GameEvent[] = [];
    let s = steps(content, v12, HOLD, 1, events);
    expect(events).toContainEqual({ type: 'MissionCompleted', mission: OPENING });
    expect(s.credits).toBe(v12.credits + 300);
    s = steps(content, s, HOLD, 30);
    expect(s.credits).toBe(v12.credits + 300);
    expect(s.missions.active[MARA]).toBeDefined();
    expect(s.comms).toEqual(['dialogue.pip.next-steps', 'dialogue.mara.hail']);
    assertInvariants(content, s);
  });
});

describe('mission content validation (masterplan §12.1)', () => {
  const raw = (): RawContent => {
    const read = (f: string): unknown => JSON.parse(readFileSync(`content/${f}`, 'utf8'));
    const dialogues = ['brrk-first-contact', 'pip-next-steps', 'mara-hail', 'mara-empty-rock', 'ivo-hollow-17', 'ivo-registered'].map((d) => read(`dialogues/${d}.json`));
    return { resources: read('resources.json'), modules: read('modules.json'), hulls: read('hulls.json'), sectors: read('sectors.json'), dialogues, buildings: read('buildings.json'), recipes: read('recipes.json'), drones: read('drones.json'), enemies: read('enemies.json'), contracts: read('contracts.json'), factions: read('factions.json'), fleet: read('fleet.json'), languages: read('languages.json'), systems: read('systems.json'), tutorial: read('tutorial.json'), missions: read('missions.json'), supplies: read('supplies.json'), newGame: read('new-game.json') };
  };
  type M = { id: string; start: string; requires: { missions: string[] }; stages: { objectives: { kind: string; landmark?: string }[] }[]; rewards: unknown[] };

  it('the shipped campaign loads', () => {
    expect(() => loadContent(raw())).not.toThrow();
    expect([...content.missions.keys()]).toEqual([OPENING, MARA, HOLLOW]);
  });

  it('the first tutorial line names the stick side for either hand, and an unknown placeholder is refused', () => {
    const move = content.tutorialSteps[0]!.text;
    expect(withControlSide(move, false)).toBe('Drag on the left side of the screen to fly.');
    expect(withControlSide(move, true)).toBe('Drag on the right side of the screen to fly.');
    for (const step of content.tutorialSteps) for (const mirrored of [false, true]) expect(withControlSide(step.text, mirrored)).not.toMatch(/[{}]/);
    const r = raw();
    const tutorial = r.tutorial as { steps: { id: string; text: string }[] };
    tutorial.steps[0]!.text = 'Drag on the {side} side to fly.';
    expect(() => loadContent(r)).toThrow(/tutorial move: unknown placeholder \{side\}/);
  });

  it('refuses prerequisite cycles, unknown references, unstartable missions and deliveries that do not check the goods', () => {
    const r = raw();
    const missions = (r.missions as { missions: M[] }).missions;
    missions[0]!.requires.missions = [HOLLOW];
    missions[1]!.stages[2]!.objectives[0]!.landmark = 'landmark.nowhere';
    missions[2]!.rewards.push({ type: 'giveModule', module: 'module.nope' });
    missions.push({ ...missions[2]!, id: 'mission.ch1.orphan', start: 'effect' });
    const mara = (r.dialogues as { id: string; nodes: Record<string, { choices: { requires?: unknown[] }[] }> }[]).find((d) => d.id === 'dialogue.mara.empty-rock')!;
    delete mara.nodes['handover']!.choices[0]!.requires;
    expect(() => loadContent(r)).toThrow(/prerequisites form a cycle[\s\S]*/);
    const message = (() => {
      try {
        loadContent(r);
        return '';
      } catch (e) {
        return String(e);
      }
    })();
    expect(message).toMatch(/unknown landmark\.nowhere/);
    expect(message).toMatch(/gives unknown module\.nope/);
    expect(message).toMatch(/mission\.ch1\.orphan: nothing ever starts it/);
    expect(message).toMatch(/takes resource\.silicate without requiring it/);
  });
});


describe('missions: transmission history (masterplan §06.1 Dialogue: history, replay)', () => {
  const PIP = 'dialogue.pip.next-steps';
  const HAIL = 'dialogue.mara.hail';

  function deepFreeze<T>(value: T): T {
    if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.freeze(value);
      for (const v of Object.values(value)) deepFreeze(v);
    }
    return value;
  }

  it('lists only transmissions heard to the end, in campaign order, with speaker and first line', () => {
    let s = afterOpening();
    expect(s.comms).toEqual([PIP, HAIL]);
    expect(selectTransmissionLog(content, s)).toEqual([]); // waiting is not heard
    s = must(content, s, { type: 'OpenComms' });
    expect(selectTransmissionLog(content, s)).toEqual([]); // open but not finished
    s = say(s, 'mara');
    expect(selectTransmissionLog(content, s)).toEqual([{ id: PIP, speaker: 'PIP', firstLine: 'Contract status: void, technically, since there is no company left to hold it.' }]);
    s = readComms(s, { [HAIL]: ['who', 'coming'] });
    const log = selectTransmissionLog(content, s);
    expect(log.map((t) => t.id)).toEqual([PIP, HAIL]);
    expect(log[1]).toMatchObject({ speaker: 'Mara Venn' });
    for (const t of log) expect(t.firstLine.length).toBeLessThanOrEqual(90);
    // Face-to-face conversations (Brrk) are not transmissions.
    expect(s.flags['dialogue.done.dialogue.brrk.first-contact']).toBe(true);
    expect(log.some((t) => t.id === 'dialogue.brrk.first-contact')).toBe(false);
  });

  it('replays the path the player took, read-only, and nothing in the state changes', () => {
    let s = readComms(afterOpening(), { [PIP]: ['mara'], [HAIL]: ['who', 'coming'] });
    const before = structuredClone(s);
    deepFreeze(s);
    const replay = selectTransmissionReplay(content, s, HAIL)!;
    expect(replay.speaker).toBe('Mara Venn');
    expect(replay.lines.map((l) => l.reply)).toEqual(['Who gave you this frequency?', "I'll come over."]);
    expect(replay.lines[1]!.text).toMatch(/^Dock Nine's traffic board/);
    expect(selectTransmissionReplay(content, s, PIP)!.lines).toEqual([{ speaker: 'PIP', text: content.dialogues.get(PIP)!.nodes['report']!.text, reply: 'Patch me through to Mara.' }]);
    selectJournal(content, s);
    selectTransmissionLog(content, s);
    expect(s).toEqual(before);
    // Not heard yet, unknown, or not a transmission at all: nothing to replay.
    expect(selectTransmissionReplay(content, s, 'dialogue.ivo.hollow-17')).toBeNull();
    expect(selectTransmissionReplay(content, s, 'dialogue.nope')).toBeNull();
    expect(selectTransmissionReplay(content, s, 'dialogue.brrk.first-contact')).toBeNull();
    // The game goes on exactly as if the replay never happened: comms stay empty, progress is unchanged.
    expect(s.comms).toEqual([]);
    s = steps(content, s, HOLD, 5);
    expect(s.missions).toEqual(before.missions);
  });
});
