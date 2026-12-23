import type { Content, LessonCondition, LessonDef } from './content-types.ts';
import { colonyAt, firstColony } from './colony.ts';
import { isDisabled } from './combat.ts';
import { isBeaten } from './encounters.ts';
import { deepScanBlocker } from './scanner.ts';
import { cargoUsed, type GameEvent, type GameState, type TutorialState } from './state.ts';
import { presentLandmarks } from './world.ts';
import { bandsIn, bandStatus } from './bands.ts';
import { launchesFrom } from './expeditions.ts';
import { hasShipyard } from './extra-spots.ts';
import { simBlocker } from './hostile-log.ts';

/**
 * Onboarding and lessons (masterplan §06.3). The five-minute onboarding is a step pointer moved only
 * by real state; after it, just-in-time lessons teach one concept at a time, the first time it matters,
 * and are recorded once learned (by doing it, or dismissed) so they are never offered again. A replay
 * coaches the onboarding's actions again without touching progress: it only moves its own pointer.
 */

export function lastTutorialStep(content: Content): number {
  return content.tutorialSteps.length - 1;
}

/** The onboarding is still running (not finished and not skipped). */
export function onboardingActive(content: Content, state: GameState): boolean {
  return state.tutorial.step < lastTutorialStep(content);
}

function stepSatisfied(content: Content, state: GameState, id: string): boolean {
  switch (id) {
    case 'move': {
      const start = content.sectors.get(state.sectorId)!.start;
      return Math.hypot(state.ship.x - start.x, state.ship.y - start.y) > 25;
    }
    case 'select':
      return state.asteroids.some((a) => a.id === state.target) || cargoUsed(state.cargo) > 0 || state.flags['did.sell'] === true;
    case 'mine':
      return cargoUsed(state.cargo) >= 10 || state.flags['did.sell'] === true;
    case 'dock':
      return state.flags['did.dock'] === true;
    case 'sell':
      return state.flags['did.sell'] === true;
    case 'fit':
      return state.flags['did.fit'] === true;
    case 'talk':
      return state.flags['did.talk'] === true;
    case 'claim':
      return state.colonies.length > 0;
    case 'build': {
      const home = firstColony(state);
      if (home === null) return false;
      const defs = home.buildings.map((b) => content.buildings.get(b.def)!);
      return defs.some((d) => d.machine !== null) && defs.some((d) => d.power > 0);
    }
    case 'refine':
      return state.flags['did.refine'] === true;
    default:
      return false;
  }
}

// ---------- Replay: coaching only ----------

/** The onboarding steps a replay walks through again (talking to Brrk is a one-time story moment). */
export const REPLAY_STEPS: readonly string[] = ['move', 'select', 'mine', 'dock', 'sell', 'fit'];

/** Replay steps are met by doing the action again now: this batch's events or what the ship is doing. */
function replaySatisfied(id: string, state: GameState, events: readonly GameEvent[]): boolean {
  const happened = (type: GameEvent['type']): boolean => events.some((e) => e.type === type);
  switch (id) {
    case 'move':
      return Math.hypot(state.ship.vx, state.ship.vy) > 30;
    case 'select':
      return state.asteroids.some((a) => a.id === state.target);
    case 'mine':
      return state.mining.active || happened('OreExtracted');
    case 'dock':
      return state.dockedAt !== null;
    case 'sell':
      // Nothing to sell, or the player moved on: the next step is the useful one.
      return happened('Sold') || happened('Undocked') || (state.dockedAt !== null && cargoUsed(state.cargo) === 0);
    case 'fit':
      return happened('ModuleInstalled') || happened('Undocked');
    default:
      return true;
  }
}

/** Index of the first replay step at or after `from`, or null when the replay is over. */
function nextReplayStep(content: Content, from: number): number | null {
  for (let i = from; i < content.tutorialSteps.length; i++) if (REPLAY_STEPS.includes(content.tutorialSteps[i]!.id)) return i;
  return null;
}

export function firstReplayStep(content: Content): number | null {
  return nextReplayStep(content, 0);
}

/** Why a replay cannot start now, or null. The ReplayTutorial command and the menu share it. */
export function replayBlocker(content: Content, state: GameState): string | null {
  if (onboardingActive(content, state)) return 'The tutorial is still running';
  if (firstReplayStep(content) === null) return 'Nothing to replay';
  if (state.dialogue !== null) return 'Finish the conversation first';
  if (state.dockedAt !== null) return 'Undock first: the replay starts in flight';
  return null;
}

// ---------- Lessons ----------

const contactDialogues = new WeakMap<Content, ReadonlySet<string>>();

/** Dialogues spoken face to face; any other conversation is a transmission (opened with COMMS). */
function faceToFace(content: Content): ReadonlySet<string> {
  let set = contactDialogues.get(content);
  if (!set) {
    set = new Set([...content.sectors.values()].flatMap((s) => s.contacts.map((c) => c.dialogue)));
    contactDialogues.set(content, set);
  }
  return set;
}

/** Humstone (M7-WORDS-01 renamed the resource on screen; the id is unchanged). */
export const HUMSTONE = 'resource.quartz-crystal';

const anyFlag = (state: GameState, prefix: string): boolean => Object.keys(state.flags).some((k) => k.startsWith(prefix));

/**
 * One named test of the state (and of this batch's events, for things learned by doing them once).
 * With no events it reads the state alone, which is how saves from before lessons are judged.
 */
export function lessonCondition(content: Content, state: GameState, condition: LessonCondition, events: readonly GameEvent[] = []): boolean {
  const sector = content.sectors.get(state.sectorId)!;
  // Lessons teach the first claim (the home rock); later claims need no second lesson.
  const colony = firstColony(state);
  const defs = colony === null ? [] : colony.buildings.map((b) => content.buildings.get(b.def)!);
  const happened = (test: (e: GameEvent) => boolean): boolean => events.some(test);
  const enemy = state.encounter.enemy;
  const flying = state.dockedAt === null;
  switch (condition) {
    case 'claim-ready':
      return colony === null && flying && sector.claimSites.some((site) => site.requires === null || state.flags[site.requires.flag] === true);
    case 'has-colony':
      return colony !== null;
    case 'built-any':
      return defs.length > 0;
    case 'has-power':
      return defs.some((d) => d.power > 0);
    case 'has-machine':
      return defs.some((d) => d.machine !== null);
    case 'recipe-set':
      return colony?.buildings.some((b) => b.recipe !== null) === true || state.flags['did.refine'] === true;
    case 'carrying-input':
      return colony !== null && flying && sector.claimSites.some((s) => s.id === colony.site) && colony.buildings.some((b) => b.recipe !== null && Object.keys(content.recipes.get(b.recipe)!.inputs).some((r) => (state.cargo[r] ?? 0) > 0));
    case 'unloaded':
      return happened((e) => e.type === 'Transferred' && e.direction === 'to-colony') || state.flags['did.refine'] === true;
    case 'has-drone-bay':
      return defs.some((d) => d.drones > 0);
    case 'drone-working':
      return colony?.drones.some((d) => d.task !== null) === true;
    case 'hostile-near':
      return enemy !== null && flying;
    case 'fired':
      // Hands-on (M7-COMBAT-HANDSON): a held FIRE or a MISSILE puts your own shots out without switching FIRE on.
      return state.combat.firing || happened((e) => (e.type === 'FiringChanged' && e.firing) || ((e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.shooter === 'player') || (e.type === 'MissileLaunched' && e.from === 'player') || (e.type === 'HostileHit' && e.guns !== undefined)) || state.flags['did.first-pirate'] === true || state.encounter.defeated > 0;
    case 'boss-engaged':
      return enemy !== null && flying && content.enemies.get(enemy.def)?.boss != null;
    case 'enemy-beaten': {
      if (enemy === null || state.target !== enemy.id || !flying) return false;
      const def = content.enemies.get(enemy.def)!;
      return isDisabled(enemy, state.tick) || isBeaten(def, enemy, state.tick);
    }
    case 'took-ship':
      return state.flags['did.first-capture'] === true || state.flags['did.first-surrender'] === true || happened((e) => e.type === 'BoardingStarted');
    case 'wreck-towable': {
      const l = flying ? presentLandmarks(sector, state).find((x) => x.id === state.target) : undefined;
      return l !== undefined && l.recover !== null && state.flags[`salvaged.${l.id}`] !== true;
    }
    case 'towed':
      return state.flags['did.first-recovery'] === true;
    case 'uncharted-here':
      return flying && presentLandmarks(sector, state).some((l) => state.flags[`seen.${l.id}`] !== true);
    case 'scanned':
      return state.flags['did.scan'] === true;
    case 'deep-scan-ready':
      return state.target !== null && deepScanBlocker(content, state, state.target) === null;
    case 'deep-scanned':
      return happened((e) => e.type === 'DeepScanned') || state.scanner.knownRocks.length > 0 || anyFlag(state, 'scanned.');
    case 'wider-reach':
      return state.sectorId !== content.newGame.sector || Object.keys(state.sectorRocks).length > 0;
    case 'gate-targeted':
      return flying && sector.gates.some((g) => g.id === state.target && g.fuel === 0);
    case 'jumped':
      return happened((e) => e.type === 'SectorChanged') || state.sectorId !== content.newGame.sector || Object.keys(state.sectorRocks).length > 0;
    case 'lane-targeted':
      return flying && sector.gates.some((g) => g.id === state.target && g.fuel > 0);
    case 'lane-jumped': {
      const home = content.sectors.get(content.newGame.sector)!.system;
      return happened((e) => e.type === 'LaneJumped') || [state.sectorId, ...Object.keys(state.sectorRocks)].some((id) => content.sectors.get(id)?.system !== home);
    }
    case 'two-jobs':
      return Object.keys(state.missions.active).length + state.contracts.accepted.length >= 2;
    case 'comms-waiting':
      return state.comms.length > 0 && state.dialogue === null;
    case 'comms-opened': {
      const spoken = faceToFace(content);
      return happened((e) => e.type === 'DialogueOpened' && !spoken.has(e.dialogue)) || Object.keys(state.resolvedChoices).some((k) => !spoken.has(k.slice(0, k.lastIndexOf('/'))));
    }
    case 'board-here':
      return state.dockedAt !== null && sector.stations.some((st) => st.id === state.dockedAt && st.contracts !== null);
    case 'contract-taken':
      return state.contracts.accepted.length > 0 || state.flags['did.first-contract'] === true || happened((e) => e.type === 'ContractAccepted');
    case 'standing-changed':
      // Enough to matter: a few jobs' worth either way.
      return Object.values(state.reputation).some((v) => Math.abs(v) >= 10);
    case 'second-ship':
      return state.dockedAt !== null && state.hangar.some((sh) => sh.station === state.dockedAt);
    case 'ship-crewed':
      return anyFlag(state, 'captain.') || happened((e) => e.type === 'ShipSwitched' || e.type === 'CaptainHired');
    case 'markets-known':
      return state.dockedAt !== null && Object.keys(state.marketMemory).length >= 2;
    // Chapter 4: a second rock, automated trade and fusion power (any claim, not only the first).
    case 'second-claim-ready':
      return colony !== null && state.colonies.length < state.claimSlots && flying && sector.claimSites.some((site) => colonyAt(state, site.id) === null && (site.requires === null || state.flags[site.requires.flag] === true));
    case 'has-second-colony':
      return state.colonies.length >= 2;
    case 'has-trade-dock':
      return state.colonies.some((c) => c.buildings.some((b) => content.buildings.get(b.def)!.trade !== null));
    case 'route-set':
      return state.colonies.some((c) => c.buildings.some((b) => b.route !== null)) || happened((e) => e.type === 'RouteSet' && e.order !== null);
    case 'has-fusion':
      return state.colonies.some((c) => c.buildings.some((b) => content.buildings.get(b.def)!.fuel !== null));
    // Chapter 5: the expedition manifest, moving hazard bands, escrowed escorts and the shipyard.
    case 'expedition-offered':
      return state.expeditions.some((e) => e.status === 'offered' && launchesFrom(content.expeditions.get(e.id)!, state.dockedAt));
    case 'expedition-launched':
      return state.expeditions.some((e) => e.launchedTick !== null) || happened((e) => e.type === 'ExpeditionLaunched');
    case 'band-incoming':
      return flying && bandsIn(content, state.sectorId, state.flags).some((b) => bandStatus(b, sector, state.tick).phase !== 'idle');
    case 'escort-offered':
      return state.expeditions.some((e) => e.status !== 'complete' && e.escort === null && content.expeditions.get(e.id)!.escorts.length > 0 && launchesFrom(content.expeditions.get(e.id)!, state.dockedAt));
    case 'escort-hired':
      return anyFlag(state, 'escort.hired.') || happened((e) => e.type === 'EscortHired');
    case 'has-shipyard':
      return state.colonies.some((c) => c.buildings.some((b) => content.buildings.get(b.def)!.shipyard !== null));
    case 'spots-at-yard': {
      const station = state.dockedAt === null ? undefined : sector.stations.find((st) => st.id === state.dockedAt);
      return station !== undefined && hasShipyard(station) && content.shipyard.extraSpots !== null && (content.hulls.get(state.hullId)?.extraMounts.length ?? 0) > state.openedSpots.length;
    }
    case 'sim-at-yard':
      return simBlocker(content, state) === null;
    case 'carrying-humstone':
      return (state.cargo[HUMSTONE] ?? 0) > 0;
    case 'spot-opened':
      return state.flags['did.open-spot'] === true || happened((e) => e.type === 'ExtraSpotOpened');
    case 'hull-queued':
      return state.industry.built + state.industry.restored > 0 || state.colonies.some((c) => c.buildings.some((b) => (b.yard?.jobs.length ?? 0) > 0)) || happened((e) => e.type === 'YardQueued');
  }
}

export function isLearned(state: GameState, lesson: string): boolean {
  return state.tutorial.lessons.includes(lesson);
}

/**
 * Lessons relevant right now and not learned, in content (priority) order. None while the onboarding
 * or a replay runs, or during a conversation. Whether hints are shown at all is the player's device
 * setting; the UI shows the first of these whose target is on screen.
 */
export function lessonsDue(content: Content, state: GameState): readonly LessonDef[] {
  if (onboardingActive(content, state) || state.tutorial.replay !== null || state.dialogue !== null) return [];
  return content.lessons.filter((l) => !isLearned(state, l.id) && lessonCondition(content, state, l.trigger) && (l.done === null || !lessonCondition(content, state, l.done)));
}

/** Lessons a state shows the player has already used (for saves from before lessons): their completion test holds. */
export function lessonsAlreadyLearned(content: Content, state: GameState): string[] {
  return content.lessons.filter((l) => l.done !== null && lessonCondition(content, state, l.done)).map((l) => l.id);
}

/**
 * After every command and tick: move the onboarding pointer past every step whose goal is met, move
 * a replay along, and record lessons learned by doing them.
 */
export function advanceTutorial(content: Content, state: GameState, events: GameEvent[]): GameState {
  const t = state.tutorial;
  const last = lastTutorialStep(content);
  let step = t.step;
  while (step < last && stepSatisfied(content, state, content.tutorialSteps[step]!.id)) step++;
  if (step !== t.step) events.push({ type: 'TutorialAdvanced', step });

  let replay = t.replay;
  if (replay !== null) {
    let at: number | null = replay;
    while (at !== null && replaySatisfied(content.tutorialSteps[at]!.id, state, events)) at = nextReplayStep(content, at + 1);
    if (at !== replay) events.push({ type: 'TutorialReplayed', step: at, finished: at === null });
    replay = at;
  }

  let lessons = t.lessons;
  for (const l of content.lessons) {
    if (l.done === null || lessons.includes(l.id) || !lessonCondition(content, state, l.done, events)) continue;
    lessons = [...lessons, l.id];
    events.push({ type: 'LessonLearned', lesson: l.id, dismissed: false });
  }

  if (step === t.step && replay === t.replay && lessons === t.lessons) return state;
  const tutorial: TutorialState = { ...t, step, replay, lessons };
  return { ...state, tutorial };
}
