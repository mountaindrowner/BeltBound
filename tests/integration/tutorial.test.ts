import { plainText } from '../../src/application/text-layout.ts';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { coachPoint, selectCoach, selectLessonLog, type CoachCard, type CoachContext } from '../../src/application/coach.ts';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { selectHud, withControlSide } from '../../src/application/selectors.ts';
import { cueForEvent } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { lessonCondition, lessonsAlreadyLearned, lessonsDue, REPLAY_STEPS } from '../../src/domain/tutorial.ts';
import { armedPilot, POST } from './encounter-helpers.ts';
import { assertInvariants, cmd, flyTo, must, openWorld, pastTranslator, rawContent, steps } from './helpers.ts';

/**
 * PIP's coaching (masterplan §06.3): the onboarding presented as coaching on the exact thing each
 * step needs, just-in-time lessons after it (one concept at a time, the first time it matters, never
 * repeated once learned), the Hints setting, a coaching-only replay, and saves.
 */

const content = bundledContent();
const dockNine = content.sectors.get('sector.anchor.dock-nine')!;
const dock = dockNine.stations[0]!;
const brrk = dockNine.contacts.find((c) => c.id === 'contact.brrk-of-seven')!;
const site = dockNine.claimSites[0]!;
const SECOND = 30;
const HOLD = { thrust: { x: 0, y: 0 }, brake: true };
const FERRITE = 'resource.ferrite-ore';

const ctx = (over: Partial<CoachContext> = {}): CoachContext => ({ panel: 'none', stationTab: null, menuPage: null, mirrored: false, hints: true, ...over });
const atStation = (tab: CoachContext['stationTab']): CoachContext => ctx({ panel: 'station', stationTab: tab });
const first = (s: GameState, c: CoachContext = ctx()): CoachCard | undefined => selectCoach(content, s, c)[0];
const selectorsOf = (c: CoachCard | undefined): readonly string[] => (c?.point.kind === 'element' ? c.point.selectors : []);
const due = (s: GameState): string[] => lessonsDue(content, s).map((l) => l.id);
const skipped = (): GameState => must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
/** Learned lessons and the events a command produced. */
function act(s: GameState, body: Parameters<typeof cmd>[0]): { state: GameState; events: readonly GameEvent[] } {
  const r = applyCommand(content, s, cmd(body));
  if (!r.ok) throw new Error(`${body.type}: ${r.detail}`);
  return { state: r.value.state, events: r.value.events };
}
const learnedBy = (events: readonly GameEvent[]): string[] => events.flatMap((e) => (e.type === 'LessonLearned' ? [e.lesson] : []));

function nearestRock(s: GameState): GameState['asteroids'][number] {
  return [...s.asteroids].filter((a) => a.remaining > 0 && a.resource === FERRITE).sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0]!;
}

// ---------- The onboarding, coached ----------

let onboarded: GameState | null = null;

describe('onboarding coaching (the first five minutes)', () => {
  it('PIP points at exactly what each step needs, and only real state moves it on', () => {
    let s = createNewGame(content);
    // 1. Move: the stick zone, on the side the controls are set to.
    let c = first(s);
    expect(c).toMatchObject({ id: 'move', kind: 'step', speaker: 'PIP', dismissable: false, progress: { step: 1, of: content.tutorialSteps.length - 1 } });
    expect(c!.point).toEqual({ kind: 'stick', side: 'left' });
    expect(c!.text).toBe('Drag on the left side of the screen to fly.');
    const mirrored = first(s, ctx({ mirrored: true }))!;
    expect(mirrored.point).toEqual({ kind: 'stick', side: 'right' });
    expect(mirrored.text).toBe('Drag on the right side of the screen to fly.');
    expect(c!.detail).toMatch(/BRAKE/);
    // Nothing but flying moves it on: a lesson dismissal is refused for a step, and the step stays.
    expect(applyCommand(content, s, cmd({ type: 'DismissLesson', lesson: 'move' })).ok).toBe(false);
    s = steps(content, s, { thrust: { x: 1, y: 0 }, brake: false }, 20);
    s = steps(content, s, HOLD, 30);

    // 2. Select: a bracket on the nearest rock.
    c = first(s);
    expect(c!.id).toBe('select');
    const rock = nearestRock(s);
    expect(c!.point).toMatchObject({ kind: 'world', id: rock.id, x: rock.x, y: rock.y });
    s = must(content, s, { type: 'SelectTarget', target: rock.id });

    // 3. Mine: the rock while out of range, then the MINE button, then the cargo count while ore flows.
    c = first(s);
    expect(c!.id).toBe('mine');
    expect(c!.point).toMatchObject({ kind: 'world', id: rock.id });
    s = flyTo(content, s, rock.x, rock.y, rock.radius + 40);
    expect(selectorsOf(first(s))).toEqual(['#btn-action']);
    s = must(content, s, { type: 'StartMining' });
    expect(selectorsOf(first(s))).toEqual(['#cargo']);
    for (let i = 0; i < 20 * SECOND && Object.values(s.cargo).reduce((a, b) => a + b, 0) < 12; i++) s = steps(content, s, HOLD, 1);
    if (s.mining.active) s = must(content, s, { type: 'StopMining' });

    // 4. Dock: the station, then DOCK once it is selected and in range.
    c = first(s);
    expect(c!.id).toBe('dock');
    expect(c!.point).toMatchObject({ kind: 'world', id: dock.id });
    s = must(content, flyTo(content, s, dock.x, dock.y, dock.dockRadius - 30), { type: 'SelectTarget', target: dock.id });
    expect(selectorsOf(first(s))).toEqual(['#btn-action']);
    s = must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });

    // 5. Sell: inside the station, the Trade tab, then Sell all.
    expect(first(s, atStation('workshop'))!.id).toBe('sell');
    expect(selectorsOf(first(s, atStation('workshop')))).toEqual(['#tab-trade']);
    expect(selectorsOf(first(s, atStation('trade')))).toEqual(['#btn-sell-all:not([disabled])']);
    s = must(content, s, { type: 'SellAll', quoteVersion: s.markets[dock.id]!.version });

    // 6. Fit: the Workshop tab, then a module it can fit now on a lit (empty) slot: the cargo rack first.
    expect(selectorsOf(first(s, atStation('trade')))).toEqual(['#tab-workshop']);
    c = first(s, atStation('workshop'));
    expect(c!.point).toMatchObject({ kind: 'element', lit: true });
    expect(selectorsOf(c)[0]).toBe('button[data-module="module.utility.cargo-rack"][data-slot="utility-1"]:not([disabled])');
    s = must(content, s, { type: 'BuyModule', module: 'module.utility.cargo-rack' });
    const rack = Object.keys(s.modules).find((i) => s.modules[i] === 'module.utility.cargo-rack')!;
    s = must(content, s, { type: 'Install', slot: 'utility-1', instance: rack, expectedFitVersion: s.fitVersion });

    // 7. Talk: Undock first, then Brrk's ship, then TALK. The line says "Undock." only while still docked (M5-F1).
    const signalling = 'Someone is signalling to the south-west. Tap their ship, then [[TALK]].';
    expect(first(s, atStation('workshop'))!.id).toBe('talk');
    expect(selectorsOf(first(s, atStation('workshop')))).toEqual(['#btn-undock']);
    expect(first(s, atStation('workshop'))!.text).toBe(`[[UNDOCK]]. ${signalling}`);
    // The HUD objective strip is one plain line (M6-TEXT-02): the reference brackets are stripped.
    expect(selectHud(content, s).objective).toBe(plainText(`[[UNDOCK]]. ${signalling}`));
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    expect(first(s)!.point).toMatchObject({ kind: 'world', id: brrk.id });
    expect(first(s)!.text).toBe(signalling);
    expect(selectHud(content, s).objective).toBe(plainText(signalling));
    s = must(content, flyTo(content, s, brrk.x, brrk.y, brrk.talkRadius - 15), { type: 'SelectTarget', target: brrk.id });
    expect(selectorsOf(first(s))).toEqual(['#btn-action']);
    s = must(content, s, { type: 'Talk', contact: brrk.id });
    // No coaching over a conversation.
    expect(selectCoach(content, s, ctx({ panel: 'dialogue' }))).toEqual([]);
    s = pastTranslator(content, s);
    expect(selectCoach(content, s, ctx({ panel: 'dialogue' }))).toEqual([]);
    for (const choice of ['help-free', 'next', 'lead-mining']) s = must(content, s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice });
    expect(content.tutorialSteps[s.tutorial.step]!.id).toBe('free');
    // The onboarding is over: lessons begin (PIP's call is waiting), still within five minutes of game time.
    expect(first(s)!.kind).toBe('lesson');
    expect(s.tick / SECOND).toBeLessThan(300);
    assertInvariants(content, s);
    onboarded = s;
  });

  it('a coached step is a chirp; hints off hides the coaching but keeps the objective strip', () => {
    expect(cueForEvent({ type: 'TutorialAdvanced', step: 2 })).toBe('comms.pip');
    expect(cueForEvent({ type: 'LessonLearned', lesson: 'lesson.claim', dismissed: false })).toBe('comms.pip');
    expect(cueForEvent({ type: 'LessonLearned', lesson: 'lesson.claim', dismissed: true })).toBeNull();
    const s = createNewGame(content);
    expect(selectCoach(content, s, ctx({ hints: false }))).toEqual([]);
    expect(withControlSide(selectHud(content, s).objective, false)).toBe('Drag on the left side of the screen to fly.');
  });

  it('cannot point at what is not on screen: no station targets in flight, no flight targets inside a station', () => {
    let s = createNewGame(content);
    expect(coachPoint(content, s, ctx(), 'sell')).toMatchObject({ kind: 'world', id: dock.id });
    expect(coachPoint(content, s, ctx({ panel: 'menu', menuPage: 'main' }), 'stick')).toBeNull();
    s = must(content, must(content, flyTo(content, s, dock.x, dock.y, dock.dockRadius - 30), { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    expect(coachPoint(content, s, atStation('trade'), 'scan')).toBeNull();
    expect(coachPoint(content, s, atStation('trade'), 'stick')).toEqual({ kind: 'element', selectors: ['#btn-undock'], lit: false, ack: false });
  });
});

// ---------- Lessons ----------

/** A pilot after onboarding, flying, who has claimed the rock (raids come once there is a claim). */
function claimed(): GameState {
  const s = skipped();
  return must(content, flyTo(content, s, site.x, site.y, site.manageRadius - 25), { type: 'Claim', site: site.id });
}

describe('just-in-time lessons', () => {
  it('none while the onboarding runs; a skipped onboarding still offers them (unless hints are off)', () => {
    const fresh = createNewGame(content);
    expect(due({ ...fresh, comms: ['dialogue.pip.next-steps'] })).toEqual([]);
    const s = { ...skipped(), comms: ['dialogue.pip.next-steps'] };
    expect(due(s)).toContain('lesson.comms');
    expect(first(s)!.id).toBe('lesson.comms');
    expect(selectCoach(content, s, ctx({ hints: false }))).toEqual([]);
    // Hints are a display setting: the lesson is still due, just not shown.
    expect(due(s)).toContain('lesson.comms');
  });

  it('the first claim, MANAGE, building with power, a recipe, unloading, the advice line: each in turn, learned by doing it', () => {
    let s = skipped();
    s = flyTo(content, s, site.x, site.y, site.manageRadius - 25);
    expect(due(s)).toContain('lesson.claim');
    expect(first(s, ctx())!.point).toMatchObject({ kind: 'world', id: site.id });
    s = must(content, s, { type: 'SelectTarget', target: site.id });
    const claimCard = selectCoach(content, s, ctx()).find((c) => c.id === 'lesson.claim')!;
    expect(claimCard.point).toMatchObject({ kind: 'element', selectors: ['#btn-action'] });
    let out = act(s, { type: 'Claim', site: site.id });
    expect(learnedBy(out.events)).toEqual(['lesson.claim']);
    s = out.state;
    // MANAGE: tapping it is how it is learned (it has nothing else to wait for until something is built).
    expect(due(s).slice(0, 2)).toEqual(['lesson.manage', 'lesson.build']);
    const manage = selectCoach(content, s, ctx()).find((c) => c.id === 'lesson.manage')!;
    expect(manage.point).toEqual({ kind: 'element', selectors: ['#btn-action'], lit: false, ack: true });
    // In flight the build lesson routes through MANAGE; inside the colony sheet it points at a power building.
    expect(coachPoint(content, s, ctx(), 'build')).toMatchObject({ selectors: ['#btn-action'] });
    expect(selectorsOf(selectCoach(content, s, ctx({ panel: 'colony' })).find((c) => c.id === 'lesson.build'))[0]).toBe('button[data-build="building.power.solar-array"]:not([disabled])');
    out = act(s, { type: 'Build', def: 'building.power.solar-array', socket: 1 });
    expect(learnedBy(out.events).sort()).toEqual(['lesson.build', 'lesson.manage']);
    s = out.state;
    out = act(s, { type: 'Build', def: 'building.industry.refinery', socket: 0 });
    s = out.state;
    expect(due(s)).toContain('lesson.recipe');
    out = act(s, { type: 'SetRecipe', building: s.colonies[0]!.buildings.find((b) => b.def === 'building.industry.refinery')!.id, recipe: 'recipe.ferrite-plates' });
    expect(learnedBy(out.events)).toEqual(['lesson.recipe']);
    s = out.state;
    // The advice line has no completion of its own: it is put away, by tapping Show or "Got it".
    expect(due(s)).toContain('lesson.advice');
    expect(due(s)).not.toContain('lesson.unload');
    // Carrying the refinery's ore at the rock: unload it.
    s = { ...s, cargo: { [FERRITE]: 20 } };
    expect(due(s)).toContain('lesson.unload');
    out = act(s, { type: 'Transfer', resource: FERRITE, units: 20, direction: 'to-colony' });
    expect(learnedBy(out.events)).toEqual(['lesson.unload']);
    s = out.state;
    const advice = act(s, { type: 'DismissLesson', lesson: 'lesson.advice' });
    expect(advice.events).toEqual([{ type: 'LessonLearned', lesson: 'lesson.advice', dismissed: true }]);
    // Idempotent: a second dismissal changes nothing and says nothing.
    const again = act(advice.state, { type: 'DismissLesson', lesson: 'lesson.advice' });
    expect(again.events).toEqual([]);
    expect(again.state.tutorial).toEqual(advice.state.tutorial);
    expect(due(advice.state)).not.toContain('lesson.advice');
    assertInvariants(content, advice.state);
  });

  it('drone bay and drones: learned when a drone has a job', () => {
    let s = claimed();
    s = applyEffects(content, s, [{ type: 'grantBuilding', building: 'building.industry.drone-bay', site: null }], []);
    s = must(content, s, { type: 'Build', def: 'building.industry.drone-bay', socket: 3 });
    expect(due(s)).toContain('lesson.drones');
    expect(selectorsOf(selectCoach(content, s, ctx({ panel: 'colony' })).find((c) => c.id === 'lesson.drones'))).toEqual(['#colony-drones button[data-job]:not([disabled])']);
    s = applyEffects(content, s, [{ type: 'giveDrone', drone: 'drone.mining.mk1', site: null }], []);
    const out = act(s, { type: 'AssignDrone', drone: s.colonies[0]!.drones[0]!.id, task: { kind: 'mine', resource: FERRITE } });
    expect(learnedBy(out.events)).toEqual(['lesson.drones']);
  });

  it('the first raider: tap it, then FIRE; learned when the guns are on', () => {
    let s = claimed();
    s = flyTo(content, s, 520, 260, 20);
    s = steps(content, { ...s, encounter: { ...s.encounter, nextSpawnTick: s.tick + 1 } }, HOLD, 2);
    const enemy = s.encounter.enemy!;
    expect(due(s)[0]).toBe('lesson.raider');
    // Not selected yet: the raider itself; selected (an arriving raider takes the selection): FIRE.
    expect(first({ ...s, target: null })!.point).toMatchObject({ kind: 'world', id: enemy.id });
    if (s.target !== enemy.id) s = must(content, s, { type: 'SelectTarget', target: enemy.id });
    expect(selectorsOf(first(s))).toEqual(['#btn-action']);
    const out = act(s, { type: 'SetFiring', firing: true });
    expect(learnedBy(out.events)).toEqual(['lesson.raider']);
    expect(due(out.state)).not.toContain('lesson.raider');
  });

  it('a boss: its telegraph line; a beaten crew: TERMS or BOARD; a whole wreck: TOW', () => {
    let s = armedPilot(content, 'kestrel');
    s = flyTo(content, s, POST.x - POST.radius + 40, POST.y, 10);
    s = steps(content, s, HOLD, 2);
    expect(s.encounter.enemy?.def).toBe(POST.enemy);
    expect(due(s)).toContain('lesson.boss');
    s = must(content, s, { type: 'SelectTarget', target: s.encounter.enemy!.id });
    expect(selectorsOf(selectCoach(content, s, ctx()).find((c) => c.id === 'lesson.boss'))).toEqual(['#target-warning:not([hidden])', '#boss-bar', '#target-card']);
    // Beaten: shields down and engines out.
    const e = s.encounter.enemy!;
    const beaten = { ...s, encounter: { ...s.encounter, enemy: { ...e, shield: 0, disabledUntilTick: s.tick + 60 } } };
    expect(due(beaten)).toContain('lesson.beaten');
    expect(lessonCondition(content, { ...beaten, flags: { ...beaten.flags, 'did.first-surrender': true } }, 'took-ship')).toBe(true);
    // A vacant wreck that can be towed (the Dazzle in the Glass Shoal).
    const shoal = content.sectors.get('sector.drift.glass-shoal')!;
    const dazzle = shoal.landmarks.find((l) => l.recover !== null)!;
    const wreck = { ...skipped(), sectorId: shoal.id, asteroids: [], ship: { x: dazzle.x - 40, y: dazzle.y, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 }, target: dazzle.id };
    expect(due(wreck)).toContain('lesson.tow');
    expect(selectorsOf(selectCoach(content, wreck, ctx()).find((c) => c.id === 'lesson.tow'))[0]).toMatch(/^#btn-action/);
    expect(lessonCondition(content, { ...wreck, flags: { ...wreck.flags, [`salvaged.${dazzle.id}`]: true } }, 'wreck-towable')).toBe(false);
  });

  it('scanner pulse and deep scan, the map, gates and lanes', () => {
    let s = skipped();
    // Uncharted wrecks around Dock Nine: SCAN.
    expect(due(s)).toContain('lesson.scan');
    expect(selectorsOf(selectCoach(content, s, ctx()).find((c) => c.id === 'lesson.scan'))).toEqual(['#btn-scan']);
    let out = act(s, { type: 'ScanPulse' });
    expect(learnedBy(out.events)).toContain('lesson.scan');
    s = out.state;
    // A far rock: DEEP SCAN reads it.
    const far = s.asteroids.find((a) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - a.radius > 200 && Math.hypot(a.x - s.ship.x, a.y - s.ship.y) < 1200)!;
    s = must(content, s, { type: 'SelectTarget', target: far.id });
    expect(due(s)).toContain('lesson.deep-scan');
    s = must(content, s, { type: 'StartDeepScan' });
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 3 * SECOND, events);
    expect(learnedBy(events)).toContain('lesson.deep-scan');
    // A gate: JUMP; and once across, the map.
    const gate = dockNine.gates.find((g) => g.fuel === 0)!;
    expect(due(s)).not.toContain('lesson.map');
    s = must(content, flyTo(content, s, gate.x, gate.y, 30), { type: 'SelectTarget', target: gate.id });
    expect(due(s)).toContain('lesson.gate');
    out = act(s, { type: 'Jump', gate: gate.id });
    expect(learnedBy(out.events)).toContain('lesson.gate');
    s = out.state;
    expect(due(s)).toContain('lesson.map');
    expect(selectCoach(content, s, ctx()).find((c) => c.id === 'lesson.map')!.point).toEqual({ kind: 'element', selectors: ['#minimap'], lit: false, ack: true });
    // A lane: fuel cells.
    const shale = content.sectors.get(s.sectorId)!;
    const lane = shale.gates.find((g) => g.fuel > 0);
    if (lane) {
      const atLane = { ...s, target: lane.id };
      expect(due(atLane)).toContain('lesson.lane');
      expect(lessonCondition(content, atLane, 'lane-jumped', [{ type: 'LaneJumped', gate: lane.id, fuel: 1, system: 'x' }])).toBe(true);
    }
  });

  it('journal, comms, contracts, standing, a second ship, remembered prices', () => {
    let s = skipped();
    // Two jobs: the journal (Menu, then Journal; tapping it is how it is learned).
    expect(Object.keys(s.missions.active).length).toBe(1);
    expect(due(s)).not.toContain('lesson.journal');
    s = must(content, must(content, flyTo(content, s, dock.x, dock.y, dock.dockRadius - 30), { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    expect(due(s)).toContain('lesson.contracts');
    expect(selectorsOf(selectCoach(content, s, atStation('trade')).find((c) => c.id === 'lesson.contracts'))).toEqual(['#tab-contracts']);
    expect(selectorsOf(selectCoach(content, s, atStation('contracts')).find((c) => c.id === 'lesson.contracts'))).toEqual(['button[data-accept]:not([disabled])']);
    const offer = s.contracts.boards[dock.id]!.offers[0]!;
    let out = act(s, { type: 'AcceptContract', contract: offer.id });
    expect(learnedBy(out.events)).toContain('lesson.contracts');
    s = out.state;
    expect(due(s)).toContain('lesson.journal');
    expect(coachPoint(content, s, ctx(), 'journal')).toBeNull(); // docked: not in flight
    const undocked = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    expect(selectorsOf(selectCoach(content, undocked, ctx()).find((c) => c.id === 'lesson.journal'))).toEqual(['#btn-pause']);
    expect(selectCoach(content, undocked, ctx({ panel: 'menu', menuPage: 'main' })).find((c) => c.id === 'lesson.journal')!.point).toEqual({ kind: 'element', selectors: ['#btn-journal'], lit: false, ack: true });
    // Comms.
    const calling = { ...undocked, comms: ['dialogue.pip.next-steps'] };
    expect(due(calling)).toContain('lesson.comms');
    out = act(calling, { type: 'OpenComms' });
    expect(learnedBy(out.events)).toContain('lesson.comms');
    // Standing that has moved enough to matter.
    expect(due({ ...undocked, reputation: { ...undocked.reputation, 'faction.belt-union': 4 } })).not.toContain('lesson.standing');
    expect(due({ ...undocked, reputation: { ...undocked.reputation, 'faction.belt-union': 10 } })).toContain('lesson.standing');
    // Its pointer (M6-FIX-01): the menu button in flight, then the Factions tab (#btn-standing, on the Codex page) from
    // whichever menu page is open; the menu opens on the Journal, and the UI reveals the tab through the Codex button.
    const moved = { ...undocked, reputation: { ...undocked.reputation, 'faction.belt-union': 10 }, tutorial: { ...undocked.tutorial, lessons: content.lessons.map((l) => l.id).filter((id) => id !== 'lesson.standing') } };
    const standingIn = (c: CoachContext) => selectCoach(content, moved, c).find((x) => x.id === 'lesson.standing')?.point;
    expect(standingIn(ctx())).toEqual({ kind: 'element', selectors: ['#btn-pause'], lit: false, ack: false });
    for (const menuPage of ['journal', 'main', 'standing', 'other'] as const) expect(standingIn(ctx({ panel: 'menu', menuPage }))).toEqual({ kind: 'element', selectors: ['#btn-standing'], lit: false, ack: true });
    expect(standingIn(ctx({ panel: 'map', menuPage: 'main' }))).toEqual({ kind: 'element', selectors: ['#btn-standing'], lit: false, ack: true });
    // The lesson's words are unchanged.
    expect(content.lessons.find((l) => l.id === 'lesson.standing')!.text).toBe('Factions remember what you do. Your standing with each is under Factions, in the [[CODEX]].');
    // A second ship in the hangar here: Hangar, then hire or fly.
    const parked = { ...s, hangar: [{ id: 'ship.instance.9', hullId: 'hull.vela.pipit', name: 'Pipit', fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 95_000, station: dock.id, job: null }], nextShip: 10, credits: 50_000 };
    expect(due(parked)).toContain('lesson.hangar');
    expect(selectorsOf(selectCoach(content, parked, atStation('hangar')).find((c) => c.id === 'lesson.hangar'))).toEqual(['button[data-hire]:not([disabled])', 'button[data-fly]:not([disabled])']);
    out = act(parked, { type: 'HireCaptain', ship: 'ship.instance.9' });
    expect(learnedBy(out.events)).toContain('lesson.hangar');
    // Prices remembered from two stations: the best run on the Trade tab.
    const foundry = content.sectors.get('sector.cinder.foundry-exchange')!.stations[0]!;
    const remembered = { ...s, marketMemory: { ...s.marketMemory, [foundry.id]: { tick: 0, stock: s.markets[foundry.id]!.stock } } };
    expect(due(remembered)).toContain('lesson.trade-memory');
    expect(selectorsOf(selectCoach(content, remembered, atStation('trade')).find((c) => c.id === 'lesson.trade-memory'))).toEqual(['#trade-best-run']);
  });

  it('chapter 4: a second rock once the licence covers it, a trade dock until it has a route, fusion fuel', () => {
    // At home with the first claim and a two-rock licence: the Ore Crown deed opens the second lesson in its sector.
    let s = must(content, flyTo(content, skipped(), site.x, site.y, site.manageRadius - 25), { type: 'Claim', site: site.id });
    s = { ...s, claimSlots: 2 };
    expect(due(s)).not.toContain('lesson.second-claim');
    const crown = content.sectors.get('sector.kepler.ore-crown')!;
    const crownSite = crown.claimSites[0]!;
    const there = { ...s, sectorId: crown.id, asteroids: [], ship: { ...s.ship, x: crownSite.x, y: crownSite.y + 140, vx: 0, vy: 0 } };
    expect(due(there)).not.toContain('lesson.second-claim');
    const deeded = { ...there, flags: { ...there.flags, 'deed.ore-crown': true as const } };
    expect(due(deeded)).toContain('lesson.second-claim');
    const second = act(deeded, { type: 'Claim', site: crownSite.id });
    expect(learnedBy(second.events)).toContain('lesson.second-claim');
    // A trade dock (granted here, as 4.2's kit is) is offered until it has a route.
    const colony = s.colonies[0]!;
    const withDock = { ...s, colonies: [{ ...colony, buildings: [{ id: 'building.instance.9', def: 'building.logistics.trade-dock', socket: 3, recipe: null, reserved: null, progress: 0, route: null, yard: null }] }] };
    expect(due(withDock)).toContain('lesson.trade-dock');
    const routed = { ...withDock, colonies: [{ ...withDock.colonies[0]!, buildings: [{ ...withDock.colonies[0]!.buildings[0]!, route: { order: { kind: 'sell' as const, resource: 'resource.ferrite-plates', station: dock.id, keep: 0 }, phase: 'home' as const, ticks: 0, cargo: {} } }] }] };
    expect(lessonCondition(content, routed, 'route-set')).toBe(true);
    expect(due(routed)).not.toContain('lesson.trade-dock');
    // A fusion reactor: learned by acknowledging (fuel is a fact to know, not an action).
    const fusion = { ...s, colonies: [{ ...colony, buildings: [{ id: 'building.instance.9', def: 'building.power.fusion-reactor', socket: 3, recipe: null, reserved: null, progress: 0, route: null, yard: null }] }] };
    expect(due(fusion)).toContain('lesson.fusion');
    expect(due(must(content, fusion, { type: 'DismissLesson', lesson: 'lesson.fusion' }))).not.toContain('lesson.fusion');
  });

  it('chapter 5: the expedition manifest until launch, escrow until an escort is hired, a band telegraphing, a shipyard until a hull is queued', () => {
    const pale = content.sectors.get('sector.pale.comet-approach')!;
    const watch = pale.stations[0]!;
    let s = applyEffects(content, { ...skipped(), credits: 20_000, cargo: { 'resource.fuel-cell': 2 } }, [{ type: 'expedition', expedition: 'expedition.great-haul', action: 'offer' }], []);
    s = { ...s, sectorId: pale.id, asteroids: [], ship: { ...s.ship, x: watch.x, y: watch.y + 60, vx: 0, vy: 0 } };
    expect(due(s)).not.toContain('lesson.expedition');
    s = must(content, must(content, s, { type: 'Dock', station: watch.id }), { type: 'SkipDocking' });
    expect(due(s)).toEqual(expect.arrayContaining(['lesson.expedition', 'lesson.escrow']));
    // On the Expedition tab: LAUNCH, then the escrow card; from the Trade tab the way there is the tab.
    expect(selectorsOf(selectCoach(content, s, atStation('expedition')).find((c) => c.id === 'lesson.expedition'))).toEqual(['#btn-launch', '#expedition-body']);
    expect(selectorsOf(selectCoach(content, s, atStation('trade')).find((c) => c.id === 'lesson.expedition'))).toEqual(['#tab-expedition']);
    expect(selectorsOf(selectCoach(content, s, atStation('expedition')).find((c) => c.id === 'lesson.escrow'))).toEqual(['#escrow']);
    let out = act(s, { type: 'LaunchExpedition', expedition: 'expedition.great-haul' });
    expect(learnedBy(out.events)).toContain('lesson.expedition');
    out = act(out.state, { type: 'HireEscort', expedition: 'expedition.great-haul', offer: 'escort.union-pickets' });
    expect(learnedBy(out.events)).toContain('lesson.escrow');
    // A band telegraphing in your sector, in flight: the bands lesson, pointing at the HUD's warning line.
    const band = content.bands.get('band.pale.approach-debris')!;
    const flying = { ...must(content, out.state, { type: 'Undock' }), tick: 0 };
    const warned = { ...flying, tick: (band.periodSeconds - band.offsetSeconds) * SECOND };
    expect(lessonCondition(content, warned, 'band-incoming')).toBe(true);
    expect(selectorsOf(selectCoach(content, warned, ctx()).find((c) => c.id === 'lesson.bands'))).toEqual(['#ship-alert']);
    // A shipyard at the home rock: offered (in the colony sheet, at the plans) until a hull is queued.
    let home = must(content, flyTo(content, skipped(), site.x, site.y, site.manageRadius - 25), { type: 'Claim', site: site.id });
    home = { ...home, credits: 20_000, flags: { ...home.flags, 'shipyard.authorization': true } };
    home = applyEffects(content, home, [{ type: 'grantBuilding', building: 'building.industry.shipyard', site: site.id }], []);
    home = must(content, home, { type: 'Build', def: 'building.industry.shipyard', socket: 0 });
    expect(due(home)).toContain('lesson.shipyard');
    expect(selectorsOf(selectCoach(content, home, ctx({ panel: 'colony' })).find((c) => c.id === 'lesson.shipyard'))).toEqual(['#btn-yard-plans', '[data-yard]']);
    const yard = home.colonies[0]!.buildings.find((b) => b.def === 'building.industry.shipyard')!;
    const stocked = applyEffects(content, home, Object.entries({ 'resource.alloy-plates': 49, 'resource.carbon-composite': 24, 'resource.circuit': 12, 'resource.power-core': 4, 'resource.shield-coil': 3 }).map(([resource, units]) => ({ type: 'giveStorage' as const, resource, units, site: site.id })), []);
    const queued = act(stocked, { type: 'QueueHull', building: yard.id, plan: 'plan.hull.union.mole' });
    expect(learnedBy(queued.events)).toContain('lesson.shipyard');
  });

  it('humstone in the hold (M7-WORDS-02): points at a station that buys it, until put away', () => {
    const s = skipped();
    expect(due(s)).not.toContain('lesson.humstone');
    const carrying = { ...s, cargo: { ...s.cargo, 'resource.quartz-crystal': 2 } };
    expect(lessonCondition(content, carrying, 'carrying-humstone')).toBe(true);
    expect(due(carrying)).toContain('lesson.humstone');
    // In flight: the nearest station; docked: the Trade tab, then its sell button.
    const card = (c: CoachContext, st: GameState = carrying) => selectCoach(content, st, c).find((x) => x.id === 'lesson.humstone');
    expect(card(ctx())?.point.kind).toBe('world');
    expect(card(ctx())!.text).toBe('[[HUMSTONE]] in the hold.\nIt hums when power runs through it. So does the stone in our core.');
    const docked = must(content, must(content, flyTo(content, carrying, dock.x, dock.y, dock.dockRadius - 30), { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    expect(selectorsOf(card(atStation('workshop'), docked))).toEqual(['#tab-trade']);
    // Dock Nine trades it, as the line says.
    expect(dock.market['resource.quartz-crystal']).toBeDefined();
    // Sold, the card goes (not learned); put away, it never comes back.
    expect(due({ ...carrying, cargo: { ...carrying.cargo, 'resource.quartz-crystal': 0 } })).not.toContain('lesson.humstone');
    const put = must(content, carrying, { type: 'DismissLesson', lesson: 'lesson.humstone' });
    expect(due(put)).not.toContain('lesson.humstone');
    expect(content.lessons.find((l) => l.id === 'lesson.humstone')!.done).toBeNull();
  });

  it('every lesson in the content has a test above (a new lesson needs one)', () => {
    const covered = ['lesson.humstone', 'lesson.raider', 'lesson.boss', 'lesson.beaten', 'lesson.tow', 'lesson.comms', 'lesson.claim', 'lesson.manage', 'lesson.build', 'lesson.recipe', 'lesson.unload', 'lesson.advice', 'lesson.drones', 'lesson.scan', 'lesson.deep-scan', 'lesson.map', 'lesson.gate', 'lesson.lane', 'lesson.journal', 'lesson.contracts', 'lesson.standing', 'lesson.hangar', 'lesson.trade-memory', 'lesson.second-claim', 'lesson.trade-dock', 'lesson.fusion', 'lesson.expedition', 'lesson.escrow', 'lesson.bands', 'lesson.shipyard',
      // M6-HARDPOINTS-02: tested in tests/integration/extra-spots.test.ts (the yard, the padlocks, learned by opening a spot).
      'lesson.extra-spots',
      // M6-SIM-01: tested in tests/integration/sim.test.ts (docked at a yard after the first fight, points at SIM).
      'lesson.sim'];
    expect(content.lessons.map((l) => l.id).sort()).toEqual([...covered].sort());
  });

  it('one at a time, in order, and never again once learned', () => {
    const s = { ...skipped(), comms: ['dialogue.pip.next-steps'] };
    const cards = selectCoach(content, s, ctx());
    expect(cards.map((c) => c.id)).toEqual(due(s).filter((id) => cards.some((c) => c.id === id)));
    expect(cards[0]!.id).toBe('lesson.comms');
    const put = must(content, s, { type: 'DismissLesson', lesson: 'lesson.comms' });
    expect(due(put)).not.toContain('lesson.comms');
    expect(first(put)?.id).not.toBe('lesson.comms');
    expect(applyCommand(content, s, cmd({ type: 'DismissLesson', lesson: 'lesson.nope' }))).toMatchObject({ ok: false, code: 'unknown-lesson' });
  });

  it('the journal keeps every lesson learned to read again, and the basics', () => {
    const s = must(content, skipped(), { type: 'DismissLesson', lesson: 'lesson.scan' });
    const log = selectLessonLog(content, s, true);
    expect(log.basics.map((b) => b.id)).toEqual(content.tutorialSteps.filter((x) => x.id !== 'free').map((x) => x.id));
    expect(log.basics[0]!.text).toBe('Drag on the right side of the screen to fly.');
    expect(log.learned.map((l) => l.id)).toEqual(['lesson.scan']);
    expect(log.ahead).toBe(content.lessons.length - 1);
    expect(log.onboardingDone).toBe(true);
  });
});

// ---------- Replay ----------

describe('replaying the tutorial', () => {
  it('coaches the basics again without touching progress, and can be ended', () => {
    expect(applyCommand(content, createNewGame(content), cmd({ type: 'ReplayTutorial' }))).toMatchObject({ ok: false, code: 'cannot-replay' });
    let s = onboarded ?? skipped();
    const before = { credits: s.credits, missions: s.missions, flags: s.flags, lessons: s.tutorial.lessons, step: s.tutorial.step };
    s = must(content, s, { type: 'ReplayTutorial' });
    expect(s.tutorial.replay).toBe(0);
    const c = first(s);
    expect(c).toMatchObject({ id: 'replay.move', kind: 'replay', dismissable: false });
    expect(c!.point).toEqual({ kind: 'stick', side: 'left' });
    // Lessons wait while the replay runs; with hints off the replay still shows (the player asked for it).
    expect(due(s)).toEqual([]);
    expect(first(s, ctx({ hints: false }))!.id).toBe('replay.move');
    const seen: string[] = [];
    const events: GameEvent[] = [];
    s = steps(content, s, { thrust: { x: 0, y: 1 }, brake: false }, 25, events);
    s = steps(content, s, HOLD, 30, events);
    const rock = nearestRock(s);
    s = must(content, s, { type: 'SelectTarget', target: rock.id });
    seen.push(first(s)!.id);
    s = must(content, flyTo(content, s, rock.x, rock.y, rock.radius + 40), { type: 'StartMining' });
    seen.push(first(s)!.id);
    s = steps(content, s, HOLD, 3 * SECOND);
    s = must(content, s, { type: 'StopMining' });
    s = must(content, must(content, flyTo(content, s, dock.x, dock.y, dock.dockRadius - 30), { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    seen.push(first(s, atStation('trade'))!.id);
    s = must(content, s, { type: 'SellAll', quoteVersion: s.markets[dock.id]!.version });
    seen.push(first(s, atStation('trade'))!.id);
    const out = act(s, { type: 'Undock' });
    expect(seen).toEqual(['replay.mine', 'replay.dock', 'replay.sell', 'replay.fit']);
    expect(out.events).toContainEqual({ type: 'TutorialReplayed', step: null, finished: true });
    s = must(content, out.state, { type: 'SkipDocking' });
    expect(s.tutorial.replay).toBeNull();
    // Coaching only: the onboarding pointer, missions and lessons are as they were (credits moved only by the sale).
    expect(s.tutorial.step).toBe(before.step);
    expect(s.tutorial.lessons).toEqual(expect.arrayContaining([...before.lessons]));
    expect(s.missions.completed).toEqual(before.missions.completed);
    expect(REPLAY_STEPS).not.toContain('talk');
    // Ending one early.
    const again = must(content, s, { type: 'ReplayTutorial' });
    const ended = act(again, { type: 'EndTutorialReplay' });
    expect(ended.state.tutorial.replay).toBeNull();
    expect(ended.events).toEqual([{ type: 'TutorialReplayed', step: null, finished: false }]);
    // Docked: start it in flight.
    const docked = must(content, must(content, flyTo(content, s, dock.x, dock.y, dock.dockRadius - 30), { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    expect(applyCommand(content, docked, cmd({ type: 'ReplayTutorial' }))).toMatchObject({ ok: false, detail: 'Undock first: the replay starts in flight' });
  });
});

// ---------- Saves ----------

describe('saves (schema 14)', () => {
  const fixture = (name: string): string => readFileSync(`tests/fixtures/${name}`, 'utf8').trim();

  it('lessons learned and a replay in progress survive a save and load exactly', () => {
    let s = must(content, skipped(), { type: 'DismissLesson', lesson: 'lesson.scan' });
    s = must(content, s, { type: 'ReplayTutorial' });
    const d = decodeSave(encodeSave(s, 3, 1_800_000_000_000), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state).toEqual(s);
    expect(d.value.state.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
  });

  it('refuses a lesson learned twice or a replay during the onboarding; forgets lessons this build lacks', () => {
    const s = skipped();
    const twice = { ...s, tutorial: { ...s.tutorial, lessons: ['lesson.scan', 'lesson.scan'] } };
    expect(decodeSave(encodeSave(twice, 1, 0), content)).toMatchObject({ ok: false, detail: 'a lesson is learned twice' });
    const early = { ...createNewGame(content), tutorial: { step: 0, skipped: false, lessons: [], replay: 0 } };
    expect(decodeSave(encodeSave(early, 1, 0), content)).toMatchObject({ ok: false, detail: 'tutorial replay is inconsistent' });
    const gone = { ...s, tutorial: { ...s.tutorial, lessons: ['lesson.retired', 'lesson.scan'] } };
    const d = decodeSave(encodeSave(gone, 1, 0), content);
    expect(d.ok && d.value.state.tutorial.lessons).toEqual(['lesson.scan']);
  });

  it('a v13 save after chapter 1 (written by 0.22.0) marks what it has clearly used as learned', () => {
    const d = decodeSave(fixture('save-v13-chapter1-done-at-the-rock.json'), content);
    if (!d.ok) throw new Error(d.detail);
    const s = d.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(s.tutorial).toMatchObject({ step: content.tutorialSteps.length - 1, skipped: false, replay: null });
    // A colony with a solar array and a refinery at work, a raider fought, calls answered, a jump not yet made.
    expect(s.tutorial.lessons).toEqual(expect.arrayContaining(['lesson.claim', 'lesson.manage', 'lesson.build', 'lesson.recipe', 'lesson.unload', 'lesson.raider', 'lesson.comms']));
    expect(s.tutorial.lessons).not.toContain('lesson.gate');
    expect(s.tutorial.lessons).not.toContain('lesson.drones');
    expect(s.tutorial.lessons).toEqual(lessonsAlreadyLearned(content, s));
    // Ivo's drone-bay call is waiting: nothing to re-teach about COMMS. Play goes on.
    expect(due(s)).not.toContain('lesson.comms');
    const next = steps(content, s, HOLD, 30);
    assertInvariants(content, next);
    expect(decodeSave(encodeSave(next, 89, 1_796_100_100_000), content).ok).toBe(true);
  });

  it('a v13 save made mid-onboarding keeps its step and has nothing learned yet', () => {
    const d = decodeSave(fixture('save-v13-onboarding-docked-before-selling.json'), content);
    if (!d.ok) throw new Error(d.detail);
    const s = d.value.state;
    expect(content.tutorialSteps[s.tutorial.step]!.id).toBe('sell');
    expect(s.tutorial.lessons).toEqual([]);
    expect(first(s, atStation('trade'))).toMatchObject({ id: 'sell', point: { kind: 'element', selectors: ['#btn-sell-all:not([disabled])'] } });
  });
});

// ---------- Content validation ----------

describe('tutorial content validation', () => {
  type Raw = { steps: { id: string; text: string; dockedText?: string; target?: string }[]; lessons: { id: string; trigger: string; done: string | null; target: string; text: string; detail?: string }[] };
  const broken = (edit: (t: Raw) => void): (() => unknown) => {
    const r = rawContent();
    edit(r.tutorial as Raw);
    return () => loadContent(r);
  };

  it('ships valid, and refuses unknown triggers, targets, duplicate ids, self-completing lessons and stray placeholders', () => {
    expect(() => loadContent(rawContent())).not.toThrow();
    expect(broken((t) => (t.lessons[0]!.trigger = 'moon-is-full'))).toThrow();
    expect(broken((t) => (t.lessons[0]!.target = 'the-fridge'))).toThrow();
    expect(broken((t) => (t.steps[0]!.target = 'the-fridge'))).toThrow();
    expect(broken((t) => t.lessons.push({ ...t.lessons[0]! }))).toThrow(/duplicate lesson ids/);
    expect(broken((t) => (t.lessons[0]!.done = t.lessons[0]!.trigger))).toThrow(/trigger and its completion are the same/);
    expect(broken((t) => (t.lessons[0]!.target = 'stick'))).toThrow(/points at something the player uses/);
    expect(broken((t) => (t.lessons[0]!.detail = 'Hold the {side} button.'))).toThrow(/unknown placeholder \{side\}/);
    expect(broken((t) => (t.lessons[0]!.id = 'raider'))).toThrow();
    // A step's docked wording (M5-F1) is a real line too: never empty, and no stray placeholders.
    expect(broken((t) => (t.steps[0]!.dockedText = ''))).toThrow();
    expect(broken((t) => (t.steps[0]!.dockedText = 'Undock, then drag the {side}.'))).toThrow(/unknown placeholder \{side\}/);
  });
});
