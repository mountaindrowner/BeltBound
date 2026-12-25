import { batchTicks, buildBlocker, buildingCost, burnTicks, claimBlocker, colonyAt, firstColony, freeSockets as freeSocketsOf, machineStatus, powerReport, siteOf, storageCapacity, storageUsed, wantsPower } from '../domain/colony.ts';
import { turretShots } from '../domain/defence.ts';
import { dockStations, dockStatus, goodsName, routeBlocker } from '../domain/trade-dock.ts';
import { colonyFlow, minerRatePerMinute, type ColonyFlow } from '../domain/colony-flow.ts';
import { droneBuyBlocker, droneCapacity, minimumLoad, nearestRock } from '../domain/drones.ts';
import { isVisited } from './navigation.ts';
import { boardingBlocker, boardingBlockerText, contest, LINK_TICKS, surrenderBlocker, surrenderBlockerText, surrenderTerms } from '../domain/boarding.ts';
import { bossPhase, enemyRhythm, isBeaten } from '../domain/encounters.ts';
import { lockedOn } from '../domain/dodge.ts';
import { hostileById, hostiles } from '../domain/hostiles.ts';
import { allyDef, convoyOfAlly, defenceCentre, formConvoy, RUN_LOCK_FULL, runStartBlocker, scenarioFlag } from '../domain/scenarios.ts';
import { bestHoldRun, brokerage, knownPrices, restrictedBlocker, tradeBuyQuote, tradeSellQuote } from '../domain/trade.ts';
import { hailOf, passing } from '../domain/patrols.ts';
import { isSanctum, sanctumRefitBlocker } from '../domain/sanctum.ts';
import { defaultFireMode, gunFireMode, mainGunFitted, type FireMode } from '../domain/fire-modes.ts';
import { enemyIntent, homeStation, isDisabled, playerGunsOn, wallUp, weaponsInRange } from '../domain/combat.ts';
import { bandAlert, expeditionLine, lureAction, yardView, type YardView } from './chapter5-views.ts';
import { consoleTargetView, faunaLine, guardedReason, nacreMarks, noduleTargetView, organismAction, partLine, partsNote, partsNoteShort, partsTelegraph, sporesAlert, vaultLine } from './chapter6-views.ts';
import { bioLine, falserockLine, mitesAlert, moonName } from './falserock-views.ts';
import { nodulesHere } from '../domain/parts.ts';
import { DEEP_SCAN_TICKS, deepScanBlocker, deepScanTicks, pulseReadyIn } from '../domain/scanner.ts';
import { clauseBonusPermille, fluencyName, fluencyOf, knownPhrases, translate, type Translation } from '../domain/language.ts';
import { assignBlocker, captainFee, commandCost, commandPoints, commandUsed, hasCaptain, laneFreeRoute, mineableIn, planJob, stationOf } from '../domain/fleet.ts';
import { completionBlocker, dockedBoardStation, MAX_ACCEPTED } from '../domain/contracts.ts';
import { BAND_NAMES, bandOf, contractRefusal, priceAt, priceChangePercent, restitutionCost, type Band } from '../domain/reputation.ts';
import { SIM_HZ } from '../domain/clock.ts';
import { checkFit, colonyInReach, FUEL_CELL, hullPrice, licenceBlocker, recoverBlocker, repairPrice, towFee, saleOffer, distanceToAsteroidSurface, JUMP_RANGE, miningBlocker, miningBlockerText, SALVAGE_RANGE, sectorOf } from '../domain/commands.ts';
import { contactReadings, enemyReading, organismReading, type SpeciesReading } from '../domain/species.ts';
import type { ContactDef, Content, ConvoyDef, DialogueDef, Effect, HullRole, ModuleDef, ObjectiveDef, StationDef, TutorialStepDef } from '../domain/content-types.ts';
import { berthFor, hullReach, stationCircles } from '../domain/docking.ts';
import { choiceBlocker, nextObjective, objectiveStatus } from '../domain/missions.ts';
import { gateRoute, laneFuel, presentLandmarks, rocksIn, sectorOfSite, visibleContacts } from '../domain/world.ts';
import { cargoUsed, type BuildingState, type ColonyState, type ContractState, type DroneTask, type FleetOrder, type GameState, type StoredShip, type TradeOrder } from '../domain/state.ts';
import { evaluateFit, shipStats, slotBlocker, sustainedShare, type ShipStats } from '../domain/stats.ts';
import { shipHull, slotTakes, spotQuotes } from '../domain/extra-spots.ts';
import { heatOutputPermille, lockoutSeconds, phaseActive, phaseBlocker, strafeBlocker, subsystemDown } from '../domain/systems.ts';
import { DAMAGE_TYPES, SUBSYSTEMS, type CombatRulesDef, type DamageType, type EnemyDef } from '../domain/content-types.ts';
import { hardnessWords, rockLook, type SizeClass } from '../domain/rock-looks.ts';
import { edgeDepth } from '../domain/edge.ts';
import { layoutText, plainText, type TextPage } from './text-layout.ts';
import { falloffView, type FalloffView } from './falloff-views.ts';
import { fireView, OUTAGE_WORDS, outageViews, type FireView, type OutageView } from './combat-clarity.ts';

/** Read-only views for the UI. The UI never recomputes game rules itself. */

export interface HudView {
  readonly shipName: string;
  readonly credits: number;
  readonly hull: number;
  readonly hullMax: number;
  readonly shield: number;
  readonly shieldMax: number;
  readonly cargoUsed: number;
  readonly cargoCapacity: number;
  readonly objective: string;
  readonly tutorialDone: boolean;
  readonly docked: boolean;
  readonly inDialogue: boolean;
  /** The active scanner button: label shows the recharge countdown. */
  readonly scan: { readonly ready: boolean; readonly label: string };
  /** Waiting transmissions: how many, and who is calling first. */
  readonly comms: { readonly count: number; readonly from: string } | null;
  /** The shared heat budget (masterplan §8): a percent, a level for colour, and words that say it without colour. */
  readonly heat: { readonly percent: number; readonly level: 'cool' | 'warm' | 'hot' | 'locked'; readonly label: string };
  /** Missiles coming in, a hazard band, spores, the wilds, phased: one line (null when nothing is wrong). */
  readonly alert: string | null;
  /** Your systems knocked out by hull damage, each with an icon, a countdown and why (M6-COMBAT-03). */
  readonly outages: readonly OutageView[];
  /** What your guns are doing at the selected hostile (M6-COMBAT-03), or null with no hostile selected. */
  readonly fire: FireView | null;
  /** The phase screen button, when one is fitted. */
  readonly phase: { readonly label: string; readonly enabled: boolean; readonly reason: string; readonly charged: number } | null;
  /** The STRAFE button (M6-COMBAT-04): only on a hull with side thrusters, and only in a fight; `charged` fills its ring. */
  readonly strafe: { readonly label: string; readonly enabled: boolean; readonly reason: string; readonly charged: number } | null;
  /** The MISSILE button (M7-COMBAT-HANDSON): only with a missile rack, in a fight. */
  readonly missile: MissileButtonView | null;
  /** A launched expedition's haul, clock and escort in one line (M4-15b), or null. */
  readonly expedition: string | null;
  /** The spell buttons (M7-SIGILS-01): one per spell sigil socketed, shown in a fight (as STRAFE is). */
  readonly spells: readonly SpellButtonView[];
  /** Kit buttons left out in a fight so the persistent combat controls stay at six (src/application/spell-views.ts). */
  readonly kitHidden: readonly KitButton[];
  /** The Quor chord field's tag beside the Arcshell bar (M7-ALIEN-01): RECHARGE x3, RECHARGE ON HOLD or the next node. */
  readonly chord: ChordTagView | null;
  /** Rock capture (M7-WORLDBREAKER-03): GRAB / LET GO and CRUSH on a hull with jaws, in flight; null otherwise. */
  readonly cradle: CradleHudView | null;
}

const SUBSYSTEM_WORDS = OUTAGE_WORDS;

/** Heat as the HUD shows it: the same output rule the guns and cutters obey (src/domain/systems.ts). */
export function heatView(content: Content, state: GameState): HudView['heat'] {
  const rules = content.combat;
  const percent = Math.min(100, Math.ceil(state.systems.heat / 1000));
  if (state.systems.overheatedTick !== null) return { percent, level: 'locked', label: `LOCKED ${lockoutSeconds(rules, shipStats(content, state), state.systems, state.tick)}s` };
  const soft = heatOutputPermille(rules, state.systems) < 1000;
  return { percent, level: soft ? 'hot' : percent >= 50 ? 'warm' : 'cool', label: soft ? `Heat ${percent} · guns ${Math.round(rules.heat.softOutputPermille / 10)}%` : `Heat ${percent}` };
}

/**
 * A moving hazard band's telegraph (or you being inside one), spores, mites, the wilds, incoming missiles and the phase
 * screen. Your knocked-out subsystems have their own HUD row with a reason since M6-COMBAT-03 (`outages`).
 */
function alertLine(content: Content, state: GameState): string | null {
  const parts: string[] = [];
  // Past the beacon net (M6-WORLD-01): the wilds, and the autopilot when it has the helm.
  if (state.dockedAt === null) {
    if (state.edgeRecall !== null) parts.push('IN THE WILDS: AUTOPILOT HAS THE HELM');
    else if (edgeDepth(sectorOf(content, state), state.ship.x, state.ship.y) > 0) parts.push('IN THE WILDS: NO BEACONS, NO COMMS');
  }
  const band = bandAlert(content, state);
  if (band !== null) parts.push(band);
  const spores = sporesAlert(state);
  if (spores !== null) parts.push(spores);
  const mites = mitesAlert(content, state);
  if (mites !== null) parts.push(mites);
  const incoming = state.systems.missiles.filter((m) => m.target === 'player').length;
  if (incoming > 0) parts.push(`${incoming} MISSILE${incoming === 1 ? '' : 'S'} INBOUND`);
  if (phaseActive(state)) parts.push(`PHASED ${Math.ceil((state.systems.phase.untilTick - state.tick) / SIM_HZ)}s`);
  return parts.length === 0 ? null : parts.join(' · ');
}

/** Placeholders a tutorial line may use; the content loader refuses any other `{...}`. */
export const CONTROL_SIDE_PLACEHOLDER = '{stick}';

/** An onboarding step's line as it stands now: its docked wording while still in the station (M5-F1: "Undock." only until you have). */
export function stepLine(step: TutorialStepDef, state: GameState): string {
  return state.dockedAt !== null && step.dockedText !== null ? step.dockedText : step.text;
}

/** Fill in the thumbstick's side, which depends on the device's mirrored-controls setting (masterplan §06.2: mirror controls). */
export function withControlSide(text: string, mirrored: boolean): string {
  return text.replaceAll(CONTROL_SIDE_PLACEHOLDER, mirrored ? 'right' : 'left');
}

export { bandAlert, bandShapes, creatureFrame, escortsHere, expeditionLine, lureAction, selectExpeditions, yardView, type BandShape, type ExpeditionView, type YardView } from './chapter5-views.ts';
export { consoleTargetView, faunaLine, limbTurn, nacreMarks, noduleTargetView, partsNote, sporesAlert, vaultLine, type NacreMarks } from './chapter6-views.ts';
export { OUT_OF_ARC } from './hud-views.ts';
import { cooldownCharged, missileButton, type MissileButtonView } from './ability-views.ts';
export { missileButton, type MissileButtonView } from './ability-views.ts';
import { inFight, kitHidden, sigilEffects, sigilRows, spellButtons, type KitButton, type SpellButtonView } from './spell-views.ts';
export { COMBAT_CONTROL_LIMIT, hasSpell, inFight, kitHidden, SPELL_KEYS, spellButtons, type KitButton, type SpellButtonView } from './spell-views.ts';
import { GUNS_OFFLINE, OUT_OF_ARC } from './hud-views.ts';
import { bellReadout, CHORD_WORDS, chordTag, strikeAction, type ChordTagView } from './chord-views.ts';
import { seamId } from '../domain/chord-bells.ts';
import { cradleCardLine, cradleHud, type CradleHudView } from './cradle-hud.ts';
import { selectCradle } from './cradle-views.ts';
export { actionBar, actionWord, alertIcon, chipHint, distanceText, heatIcon, holdOf, HOLD_COUNT_AT, HUD_ICONS, KIND_ICON, kindLabel, objectiveChip, objectiveIcon, SPEED_FAST_AT, speedGauge, STATUS_ICON, STATUS_WORDS, targetInfo, TOAST_MAX, toastIcon, toastShort, vitalsView, wayTo, type ActionBarView, type ActionSlot, type HudIcon, type InfoLine, type ObjectiveChip, type SpeedGauge, type TargetInfoView, type VitalsView } from './hud-views.ts';

export function selectHud(content: Content, state: GameState): HudView {
  const stats = shipStats(content, state);
  const last = content.tutorialSteps.length - 1;
  return {
    shipName: state.shipName,
    credits: state.credits,
    hull: Math.ceil(state.combat.hull / 1000),
    hullMax: stats.hullMax,
    shield: Math.ceil(state.combat.shield / 1000),
    shieldMax: stats.shieldMax,
    cargoUsed: cargoUsed(state.cargo),
    cargoCapacity: stats.cargoCapacity,
    // Once onboarding is over the strip disappears; the final line is shown once as a toast instead.
    // After it, the first accepted contract's next step is the standing objective (the journal always shows the next action).
    objective: state.tutorial.step >= last ? scenarioLine(content, state) ?? vaultLine(content, state) ?? (missionObjective(content, state) || contractObjective(content, state)) : plainText(stepLine(content.tutorialSteps[state.tutorial.step]!, state)),
    tutorialDone: state.tutorial.step >= last,
    docked: state.dockedAt !== null,
    inDialogue: state.dialogue !== null,
    scan: pulseReadyIn(state) === 0 ? { ready: true, label: 'Scan' } : { ready: false, label: `Scan ${Math.ceil(pulseReadyIn(state) / SIM_HZ)}s` },
    comms: selectComms(content, state),
    heat: heatView(content, state),
    alert: alertLine(content, state),
    outages: state.dockedAt === null ? outageViews(content, state) : [],
    fire: fireView(content, state),
    expedition: expeditionLine(content, state),
    phase: stats.phase === null ? null : phaseButton(stats, state),
    strafe: strafeButton(content, state),
    missile: missileButton(content, state, stats),
    ...spellsAndKit(content, state, stats),
    chord: chordTag(content, state),
    cradle: content.hulls.get(state.hullId)?.grip == null ? null : cradleHud(content, state),
  };
}

/** The spell buttons in a fight, and which kit buttons give way to them (M7-SIGILS-01). */
function spellsAndKit(content: Content, state: GameState, stats: ShipStats): Pick<HudView, 'spells' | 'kitHidden'> {
  const fight = inFight(state);
  const spells = fight ? spellButtons(content, state, stats) : [];
  return { spells, kitHidden: kitHidden(fight, spells.length, { missile: missileButton(content, state, stats) !== null, phase: stats.phase !== null, strafe: strafeButton(content, state) !== null, scan: true }) };
}

/** How near a hostile on the attack has to be for the STRAFE button to show (world units). */
export const STRAFE_SHOWN_WITHIN = 700;

/**
 * The STRAFE button (M6-COMBAT-04; owner: "some ships could come with like a strafe button or like a boost, a side
 * boost, but not all"): shown only on a hull with side thrusters (content/hulls.json `strafe`), undocked, while a
 * hostile is your target or is on the attack near you; greyed with the reason (recharging, engines out) from the same
 * rule the Strafe command checks (src/domain/systems.ts `strafeBlocker`).
 */
export function strafeButton(content: Content, state: GameState): HudView['strafe'] {
  const def = content.hulls.get(state.hullId)?.strafe ?? null;
  if (def === null || state.dockedAt !== null) return null;
  const fighting = hostileById(state, state.target) !== null || hostiles(state).some((h) => h.mode === 'attack' && Math.hypot(h.x - state.ship.x, h.y - state.ship.y) <= STRAFE_SHOWN_WITHIN);
  if (!fighting) return null;
  const blocked = strafeBlocker(content, state);
  const charged = cooldownCharged(state, state.systems.strafe.readyTick, def.cooldownSeconds);
  if (blocked !== null && state.tick < state.systems.strafe.readyTick) return { label: `Strafe ${Math.ceil((state.systems.strafe.readyTick - state.tick) / SIM_HZ)}s`, enabled: false, reason: blocked, charged };
  return { label: 'Strafe', enabled: blocked === null, reason: blocked ?? `A sideways kick out of the line of fire, every ${def.cooldownSeconds} s`, charged };
}

function phaseButton(stats: ShipStats, state: GameState): NonNullable<HudView['phase']> {
  const blocked = phaseBlocker(stats, state);
  const charged = cooldownCharged(state, state.systems.phase.readyTick, stats.phase!.cooldownSeconds);
  if (phaseActive(state)) return { label: `PHASED ${Math.ceil((state.systems.phase.untilTick - state.tick) / SIM_HZ)}s`, enabled: false, reason: 'Incoming fire passes through', charged: 0 };
  if (blocked !== null && state.tick < state.systems.phase.readyTick) return { label: `Phase ${Math.ceil((state.systems.phase.readyTick - state.tick) / SIM_HZ)}s`, enabled: false, reason: blocked, charged };
  return { label: 'Phase', enabled: blocked === null, reason: blocked ?? `${stats.phase!.seconds} s of evasion, +${stats.phase!.heat} heat`, charged };
}

/** A hostile's shields, armour and point defence at a glance (target card). */
export function defenceLine(content: Content, def: EnemyDef): string {
  const name = (t: DamageType): string => content.combat.damageTypes.find((x) => x.id === t)?.short ?? t;
  const d = def.defence;
  const parts: string[] = [];
  const shieldRes = DAMAGE_TYPES.filter((t) => d.shieldResist[t] > 0).map((t) => `${name(t)} ${Math.round(d.shieldResist[t] / 10)}%`);
  if (def.shield > 0) parts.push(shieldRes.length > 0 ? `Arcshells resist ${shieldRes.join(', ')}` : 'Plain arcshells');
  else parts.push('No arcshell');
  const hullRes = DAMAGE_TYPES.filter((t) => d.hullResist[t] > 0).map((t) => `${name(t)} ${Math.round(d.hullResist[t] / 10)}%`);
  if (d.armourPermille > 0) parts.push(`Armour ${Math.round(d.armourPermille / 10)}%${hullRes.length > 0 ? ` (+${hullRes.join(', ')})` : ''}`);
  else if (hullRes.length > 0) parts.push(`Hull resists ${hullRes.join(', ')}`);
  if (d.pointDefence !== null) parts.push('Point defence');
  return parts.join(' · ');
}

export type ContextAction =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'mine' | 'stop' | 'dock' | 'skip-dock' | 'talk' | 'claim' | 'manage' | 'attack' | 'cease' | 'jump' | 'salvage' | 'board' | 'abort-board' | 'deep-scan' | 'surrender' | 'recover' | 'lure' | 'power' | 'strike' | 'crush' | 'uncrush';
      readonly label: string;
      readonly enabled: boolean;
      readonly reason: string;
      /** How far an action that takes time has come (a focused scan, a boarding link), 0..1; absent otherwise (M5-HUD-01 progress ring). */
      readonly progress?: number;
    };

/** What a target is, for the flight HUD's target chip and info panel (M5-HUD-01): a kind icon, never colour alone. */
export type TargetKind = 'rock' | 'reef' | 'station' | 'ship' | 'creature' | 'person' | 'ally' | 'gate' | 'wreck' | 'landmark' | 'site' | 'nodule' | 'console';

/** What a target is doing, as status icons on its chip (each also said in words in the info panel). */
/**
 * A hostile's line in its last 0.4 s of charge, the clean-dodge window (M7-COMBAT-FEEL, src/domain/dodge.ts): it has
 * locked, and the dashed line the scene draws is the line to cross.
 */
export const LOCKED_ON_YOU = 'Locked on you: cross its line';

export type TargetStatus = 'resting' | 'roused' | 'fleeing' | 'disabled' | 'charging' | 'firing' | 'patrol' | 'ringing' | 'lit';

export interface TargetView {
  readonly id: string;
  readonly kind: TargetKind;
  readonly name: string;
  readonly detail: string;
  /** Its picture in the sprite atlas (for the info panel), or null when it has none of its own (a nodule). */
  readonly sprite: string | null;
  /** Status icons for the chip, from the same state the detail line words. */
  readonly status: readonly TargetStatus[];
  /** Who answers a contact's call (its dialogue's first speaker), for a portrait in the info panel. */
  readonly speaker?: string;
  /** Hull and shields now and at most (ships, creatures, freighters), for the chip's bar. */
  readonly bars?: { readonly hull: number; readonly hullMax: number; readonly shield: number; readonly shieldMax: number };
  readonly distance: number;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly action: ContextAction;
  /** A second button beside the main one: boarding, when a boarding pod is fitted. */
  readonly secondary?: ContextAction;
  /** A third: terms for a beaten crew (with BOARD beside it when a pod is fitted), or towing a wreck home. */
  readonly tertiary?: ContextAction;
  readonly hostile?: boolean;
  /** An allied ship (a convoy freighter): drawn in the ally colour, never fired on. */
  readonly ally?: boolean;
  /**
   * A boss: its title, the phase it is in (1-based) of how many, the telegraph while it charges, and otherwise a
   * standing note on its phase mechanic (a shield wall's generator, escorts out), both for the boss intent line.
   */
  readonly boss?: { readonly title: string; readonly phase: number; readonly phases: number; readonly phaseName: string; readonly warning: string | null; readonly note: string | null; readonly banner: string | null; readonly noteShort: string | null };
  /** A hostile's shields, armour and point defence at a glance (e.g. "Shields resist NRG 40% · Armour 12% · Point defence"). */
  readonly defence?: string;
  /**
   * What a scanner says it is (masterplan v1.1 §10, sentient species vs creatures; content/species.json): a contact's
   * people, a creature's species, or the living growth a rock is cut from. Absent for plain rock and crewed ships.
   */
  readonly reading?: SpeciesReading;
  /** A rock's look read out (M6-WORLD-01): its size class, whether it is rich, how hard it cuts. */
  readonly look?: readonly string[];
  /** Flying a hull with jaws (M7-WORLDBREAKER-03): whether this rock fits them, its units and a found core, or why not. */
  readonly cradle?: string;
  /** A port in dock reach, or docking at it (M7-STATION-PILOT): the berth the station clears you for, shown on the chip. */
  readonly berthLine?: string;
  /** A Quor bell's scanner readout (M7-ALIEN-01, src/application/chord-views.ts): its beat, its pitch, the standing node. */
  readonly chord?: readonly string[];
  /**
   * A charted wreck's own story (M7-WORLD-02): its landmark description, kept for the info panel when the detail line
   * is busy with salvage or the tow, and still there after it is stripped. Absent where the detail already says it.
   */
  readonly about?: string;
  /** A vault console's glyph word and its vault (M6-ART-WORLD: drawn in the vault's relic glyphs beside the word). */
  readonly glyph?: { readonly word: string; readonly vault: string };
  /**
   * A hostile in your guns' weaker long-range band, or past every gun's reach (M7-COMBAT-POLISH,
   * src/application/falloff-views.ts): one short line for the chip. Absent while every gun hits for full damage.
   */
  readonly falloff?: FalloffView;
}

/** What each size class means for a pilot (the info panel's line; docs/design/world-edges-and-rocks.md). */
const SIZE_WORDS: Readonly<Record<SizeClass, string>> = {
  boulder: 'the most ore, and it does not move',
  rock: 'an ordinary load, and it stays put',
  meteoroid: 'a small load; a bump knocks it loose and it drifts home again',
};

/** A deep scan's time in the words the buttons use: "2 s", "1 s", "1.5 s". */
export function scanSeconds(ticks: number): string {
  const s = ticks / SIM_HZ;
  return `${Number.isInteger(s) ? s : s.toFixed(1)} s`;
}

/** The DEEP SCAN button for a landmark or rock, or SCANNING with progress while one runs. */
function deepScanAction(content: Content, state: GameState, known: boolean): { secondary?: ContextAction } {
  const deep = state.scanner.deep;
  // The hull's own rule may make it quicker (M7-ROSTER-02-BELL): the same `deepScanTicks` the scan itself counts to.
  const need = deepScanTicks(content, state);
  if (deep !== null && deep.target === state.target) return { secondary: { kind: 'deep-scan', label: `SCANNING ${Math.floor((deep.ticks * 100) / need)}%`, enabled: false, reason: 'Hold steady: deep scan in progress', progress: Math.min(1, deep.ticks / need) } };
  if (known) return {};
  const blocker = deepScanBlocker(content, state, state.target);
  if (blocker === 'nothing-to-learn' || blocker === 'docked' || blocker === 'no-target') return {};
  return { secondary: { kind: 'deep-scan', label: 'DEEP SCAN', enabled: blocker === null, reason: blocker === null ? `${scanSeconds(need)} · reveals contents or yield` : 'Get within 1,500 to deep scan' } };
}

/** A contact's card line: "Person · Klykk · signalling", or "Persons · Eidu · ..." for a pair or crew. */
function contactDetail(content: Content, state: GameState, contact: ContactDef): string {
  const people = contactReadings(content, contact);
  const names = [...new Set(people.map((r) => r.name))].join(' and ');
  const talked = state.flags[`dialogue.done.${contact.dialogue}`] === true;
  return `${people.length > 1 ? 'Persons' : 'Person'} · ${names} · ${talked ? 'spoken to' : 'signalling'}`;
}

function speakerOf(content: Content, dialogue: string): { speaker?: string } {
  const d = content.dialogues.get(dialogue);
  const speaker = d?.nodes[d.start]?.speaker;
  return speaker === undefined ? {} : { speaker };
}

function contactReading(content: Content, contact: ContactDef): { reading?: SpeciesReading } {
  const first = contactReadings(content, contact)[0];
  return first ? { reading: first } : {};
}

/**
 * A station's target card. In range the DOCK button's line names the berth the station gives this hull (M7-STATION-PILOT:
 * the same choice the Dock command makes, src/domain/docking.ts `berthFor`).
 */
function stationCard(content: Content, state: GameState, station: StationDef): TargetView {
  const d = Math.hypot(state.ship.x - station.x, state.ship.y - station.y);
  const inRange = d <= station.dockRadius;
  const berth = inRange ? berthFor(content, state, station) : null;
  const named = berth?.id ? station.berths.find((b) => b.id === berth.id)?.name : undefined;
  const reason = !inRange ? 'Fly closer' : berth === null ? 'No berth here takes your hull' : named !== undefined ? `Cleared for ${named}` : 'In range';
  return {
    id: station.id, kind: 'station', name: station.name, detail: station.sanctum ? `Sigil sanctum · ${station.sanctum.keeper}, ${station.sanctum.role}` : 'Station · trade and workshop', sprite: station.sprite, status: [], distance: Math.max(0, Math.round(d - station.dockRadius)), x: station.x, y: station.y, radius: hullReach(station),
    action: { kind: 'dock', label: 'DOCK', enabled: inRange && berth !== null, reason },
    ...(named !== undefined ? { berthLine: reason } : {}),
  };
}

/** The SKIP button's line while a sequence runs: where the ship is going in, or coming out of. */
export function dockingWords(station: StationDef | null, berthId: string | null, kind: 'dock' | 'undock'): string {
  const named = (berthId === null ? undefined : station?.berths.find((b) => b.id === berthId)?.name) ?? station?.name ?? 'the station';
  return kind === 'dock' ? `Docking at ${named}` : `Leaving ${named}`;
}

export function selectTarget(content: Content, state: GameState): TargetView | null {
  if (state.dockedAt !== null) return null;
  const sector = sectorOf(content, state);
  // While the autopilot docks or undocks the ship (M7-STATION-PILOT), the card is the station's and its button skips.
  if (state.docking !== null) {
    const seq = state.docking;
    const st = sector.stations.find((s) => s.id === seq.station);
    const progress = Math.max(0, Math.min(1, (state.tick - seq.startTick) / Math.max(1, seq.lockEnd)));
    const words = dockingWords(st ?? null, seq.berth.id, seq.kind);
    if (st) return { ...stationCard(content, state, st), action: { kind: 'skip-dock', label: 'SKIP', enabled: true, reason: words, progress }, ...(seq.berth.id !== null ? { berthLine: words } : {}) };
  }
  if (state.target === null) return null;
  const stats = shipStats(content, state);

  const asteroid = state.asteroids.find((a) => a.id === state.target);
  if (asteroid) {
    const resource = content.resources.get(asteroid.resource)!;
    const surface = distanceToAsteroidSurface(state, asteroid.id)!;
    const distance = Math.max(0, Math.round(surface));
    // Yield is readable up close, or from afar with a survey scanner.
    const known = surface <= sector.miningRange || surface <= stats.scanRange || state.scanner.knownRocks.includes(asteroid.id);
    // Cut from a living thing (reef growth, a shed shell): the card says what, so a pilot knows it is not a person.
    const organism = organismReading(content, resource);
    const what = organism ? `${resource.name} (${organism.name.toLowerCase()})` : resource.name;
    const detail = known ? `${what} · ${asteroid.remaining} left` : `${what} · yield unknown`;
    let action: ContextAction;
    // A hull with jaws (M7-WORLDBREAKER-03): while a rock is held the mining button crushes it (CRUSH / STOP).
    const jaws = content.hulls.get(state.hullId)?.grip == null ? null : selectCradle(content, state);
    const crush = jaws === null ? null : (cradleHud(content, state, jaws)?.crush ?? null);
    if (crush !== null) action = crush;
    else if (state.mining.active) action = { kind: 'stop', label: 'STOP', enabled: true, reason: 'Mining' };
    else {
      const blocker = miningBlocker(content, state);
      action = { kind: 'mine', label: 'MINE', enabled: blocker === null, reason: blocker === null ? 'In range' : miningBlockerText(blocker) };
    }
    const reef = organism?.label === 'Living growth';
    // What its look says (src/domain/rock-looks.ts): size class, richness and, for a meteoroid, that it drifts.
    const look = rockLook(content, state.sectorId, asteroid);
    const size = look.sizeClass.charAt(0).toUpperCase() + look.sizeClass.slice(1);
    // The false moon is charted as a small moon until it wakes (src/domain/falserocks.ts).
    // The seam under a Quor standing node is named for what it is (M7-ALIEN-01).
    const name = moonName(asteroid) ?? (asteroid.id === seamId(state.sectorId) ? CHORD_WORDS.seamName : reef ? 'Living reef' : look.rich ? `Rich ${look.sizeClass}` : size);
    const bio = bioLine(content, state, asteroid);
    const lookLines = [
      ...(bio !== null ? [bio] : []),
      `${size}${reef ? ' of reef' : ''}: ${SIZE_WORDS[look.sizeClass]}`,
      ...(look.rich ? ['Bright lode: rich, half again the usual yield for its size here'] : []),
      `${hardnessWords(resource.hardnessPermille).charAt(0).toUpperCase()}${hardnessWords(resource.hardnessPermille).slice(1)}`,
    ];
    const cradle = jaws === null ? null : cradleCardLine(content, state, jaws, known);
    return { id: asteroid.id, kind: reef ? 'reef' : 'rock', name, detail, sprite: look.sprite, look: lookLines, status: [], distance, x: asteroid.x, y: asteroid.y, radius: asteroid.radius, action, ...deepScanAction(content, state, known), ...(organism ? { reading: organism } : {}), ...(cradle !== null ? { cradle } : {}) };
  }

  const station = sector.stations.find((s) => s.id === state.target);
  if (station) return stationCard(content, state, station);

  const enemy = hostileById(state, state.target);
  // What a hostile's guns are on: you, or (a wing raider) a freighter or the zone it was sent at.
  const victim = (aim: string | null): string => (aim === null ? 'you' : aim.startsWith('ally.') ? 'a freighter' : 'the zone');
  if (enemy) {
    const def = content.enemies.get(enemy.def)!;
    const d = Math.hypot(state.ship.x - enemy.x, state.ship.y - enemy.y);
    const weapon = stats.weapon;
    const wing = enemy.group !== null;
    const disabled = isDisabled(enemy, state.tick);
    const now = enemyIntent(enemy, def, state.tick);
    const phase = bossPhase(def, enemy);
    // A patrol that is not after you is not a hostile contact (masterplan §9: Helix security checks papers first).
    const patrolling = passing(def, enemy, state);
    const intent = disabled
      ? `ENGINES DOWN ${Math.ceil((enemy.disabledUntilTick - state.tick) / SIM_HZ)}s`
      : now === 'regrouping'
        ? `Regrouping ${Math.ceil((enemy.regroupUntilTick - state.tick) / SIM_HZ)}s`
        : now === 'charging' && phase !== null
          ? 'CHARGING'
          : now === 'charging' && enemy.aim === null && lockedOn(def, enemy, enemyRhythm(def, enemy))
            ? LOCKED_ON_YOU
            : patrolling
            ? now === 'fleeing' ? 'Patrol: moving on' : hailOf(def, state)?.warning === true ? 'Patrol: closing to warn you' : 'Patrol: closing to check your transponder'
            : { closing: 'Closing in', charging: 'Charging guns', firing: `Shooting at ${victim(enemy.aim)}`, repositioning: 'Repositioning', fleeing: enemy.encounter !== null ? 'Returning to its post' : def.wildlife !== null ? 'Going home' : 'Fleeing', regrouping: 'Regrouping', resting: def.wildlife !== null ? 'At rest' : 'Holding still' }[now];
    // A boss with limbs or a calm route (the Glassmother) keeps both in view on its note line, and its chime cues the nodules.
    const lines = wing ? null : bossLines(content, state, def, enemy);
    const telegraph = lines?.warning ?? null;
    const boss = def.boss === null || phase === null || lines === null ? undefined : { title: def.boss.title, phase: enemy.phase + 1, phases: def.boss.phases.length, phaseName: phase.name, warning: telegraph, note: lines.note, banner: lines.banner, noteShort: lines.noteShort };
    const meter = !disabled && enemy.disable > 0 ? ` · Disable ${Math.floor((enemy.disable * 100) / (def.hull * 1000))}%` : '';
    // A knocked-out subsystem is telegraphed with its countdown (masterplan "damage cues indicate subsystem consequences").
    const outage = SUBSYSTEMS.filter((x) => subsystemDown(enemy.subsystems, x, state.tick)).map((x) => ` · ${SUBSYSTEM_WORDS[x]} ${Math.ceil((enemy.subsystems[x] - state.tick) / SIM_HZ)}s`).join('');
    // A wing ship says what it is after: you, a freighter, a structure, or its flagship's flank.
    const role = !wing ? '' : enemy.group!.startsWith('escort:') ? 'Escort · ' : enemy.aim?.startsWith('ally.') ? 'Raiding the convoy · ' : enemy.aim?.startsWith('structure.') ? 'Attacking the zone · ' : enemy.group!.startsWith('run:') ? 'Interceptor · ' : '';
    // A creature says so first (masterplan v1.1 §10): an animal, not a person, whatever it looks like.
    const reading = def.creature ? enemyReading(content, def) : null;
    // Chapter 6: a wild creature's mood, a limb or a beacon of a boss, a vault sentry (src/application/chapter6-views.ts).
    const nacre = wing ? (faunaLine(content, state, enemy) ?? falserockLine(content, state, enemy) ?? partLine(content, state, enemy)) : null;
    // A creature's mood line already says what it is doing; a shieldless body does not list an empty shield.
    const shieldText = def.shield > 0 ? ` · Arcshell ${Math.ceil(enemy.shield / 1000)}/${def.shield}` : '';
    const doing = nacre !== null && def.wildlife !== null && !disabled ? '' : ` · ${intent}`;
    const detail = `${reading ? `${reading.label} · ` : ''}${role}${nacre !== null ? `${nacre} · ` : ''}${boss ? `${boss.phaseName} (${boss.phase}/${boss.phases}) · ` : ''}Hull ${Math.ceil(enemy.hull / 1000)}/${def.hull}${def.creature || def.construct ? shieldText : ` · Arcshell ${Math.ceil(enemy.shield / 1000)}/${def.shield}`}${meter}${outage}${doing}`;
    // Every fitted gun fires on its own range and inside its mount's arc (M6-COMBAT-01): say how many reach it, and
    // when the ones in reach cannot bear, why (the pilot turns the ship; turning is fully manual, M6-COMBAT-01b).
    const reaching = weaponsInRange(stats, d).length;
    const bearing = playerGunsOn(content, state, stats, enemy).length;
    const inRange = reaching > 0;
    const guns = stats.weapons.length;
    const reach = reaching > 0 && bearing === 0 ? OUT_OF_ARC : guns > 1 && reaching > 0 && bearing < reaching ? `${bearing} of ${guns} guns bear · ${reaching - bearing} out of arc` : guns > 1 && reaching > 0 && reaching < guns ? `${reaching} of ${guns} guns in range` : null;
    const action: ContextAction = weapon === null
      ? { kind: 'attack', label: 'FIRE', enabled: false, reason: 'No weapon fitted' }
      : state.combat.firing
        ? { kind: 'cease', label: 'CEASE FIRE', enabled: true, reason: state.systems.overheatedTick !== null ? 'Guns locked: the crystal is cooling' : subsystemDown(state.systems.subsystems, 'weapons', state.tick) ? GUNS_OFFLINE : inRange ? (reach ?? (guns > 1 ? `All ${guns} guns firing` : 'Your guns are firing')) : 'Out of range: close in' }
        : patrolling
          ? { kind: 'attack', label: 'FIRE', enabled: true, reason: `Not hostile: firing on it costs ${-(def.patrol?.provokedReputation ?? 0)} ${factionName(content, def.faction)} standing` }
          : { kind: 'attack', label: 'FIRE', enabled: true, reason: guardedReason(state, def, enemy) ?? (inRange ? (reach ?? 'In range') : 'Auto-fires once in range') };
    let secondary: ContextAction | undefined;
    const lure = def.creature ? lureAction(content, state) : null;
    // A creature with a catalogue entry can be read by a focused scan (masterplan 6.1 "scan three organisms").
    const organism = def.creature ? organismAction(content, state, enemy) : null;
    if (wing) {
      // Wing ships are fought, never boarded or bought off; a creature among them can be scanned.
      if (organism !== null) secondary = organism as ContextAction;
    } else if (lure !== null) {
      // A creature is not boarded; a lure turns it away instead (masterplan 5.2 "optional fight or decoy").
      secondary = { kind: 'lure', label: 'LURE', enabled: lure.enabled, reason: lure.reason };
    } else if (organism !== null) {
      secondary = organism as ContextAction;
    } else if (state.boarding !== null) {
      secondary = { kind: 'abort-board', label: 'ABORT', enabled: true, reason: `Boarding team aboard · ${Math.floor((state.boarding.ticks * 100) / LINK_TICKS)}%`, progress: Math.min(1, state.boarding.ticks / LINK_TICKS) };
    } else if (stats.boarding > 0) {
      const c = contest(content, state, enemy);
      const blocker = boardingBlocker(content, state);
      const odds = `odds ${Math.floor(c.oddsPermille / 10)}%`;
      const label = c.outcome === 'needs-charge' ? 'BOARD +CHARGE' : 'BOARD';
      const reason = blocker !== null ? `${boardingBlockerText(blocker)} · ${odds}` : c.outcome === 'certain' ? `Board: crew outmatched (${odds})` : `Board with a charge (${odds})`;
      secondary = { kind: 'board', label, enabled: blocker === null, reason };
    }
    // Terms for a beaten crew (masterplan 3.2): offered only once it is beaten, with the price on the button.
    const price = surrenderTerms(content, enemy);
    let terms: ContextAction | undefined;
    if (!wing && state.boarding === null && price !== null && isBeaten(def, enemy, state.tick)) {
      const blocker = surrenderBlocker(content, state);
      const where = homeStationName(content, state);
      terms = { kind: 'surrender', label: `TERMS · ${price.toLocaleString('en-US')} Cr`, enabled: blocker === null, reason: blocker === null ? `Pay ${price.toLocaleString('en-US')} Cr: the crew abandons ship and the hull goes to ${where}` : surrenderBlockerText(content, state, blocker) };
    }
    // While boarding, the link is the thing to watch.
    const shown = state.boarding !== null ? secondary! : action;
    // Without a pod, the terms sit beside FIRE; with one, they come third.
    const second = state.boarding === null ? (secondary ?? terms) : undefined;
    const third = state.boarding === null && secondary !== undefined ? terms : undefined;
    const status: TargetStatus[] = disabled
      ? ['disabled']
      : [
          ...(patrolling ? (['patrol'] as const) : []),
          ...(telegraph !== null || (now === 'charging' && phase !== null) ? (['charging'] as const) : []),
          ...(def.wildlife !== null ? ([enemy.mode === 'idle' ? 'resting' : enemy.mode === 'flee' ? 'fleeing' : 'roused'] as const) : now === 'fleeing' ? (['fleeing'] as const) : now === 'resting' ? (['resting'] as const) : []),
          ...(now === 'firing' && enemy.aim === null && !patrolling ? (['firing'] as const) : []),
        ];
    const bars = { hull: Math.ceil(enemy.hull / 1000), hullMax: def.hull, shield: Math.ceil(enemy.shield / 1000), shieldMax: def.shield };
    // How much of your guns' damage lands at this distance (M7-COMBAT-PROJECTILES falloff), on the distance they fire on.
    const falloff = falloffView(content.combat, stats.weapons, d);
    return { id: enemy.id, kind: def.creature ? 'creature' : 'ship', name: def.name, detail, sprite: def.sprite, status, bars, distance: Math.max(0, Math.round(d - stats.weaponRange)), x: enemy.x, y: enemy.y, radius: def.collisionRadius, action: shown, ...(second ? { secondary: second } : {}), ...(third ? { tertiary: third } : {}), hostile: !patrolling && !(def.wildlife !== null && (enemy.mode === 'idle' || enemy.mode === 'flee')), ...(boss ? { boss } : {}), defence: defenceLine(content, def), ...(reading ? { reading } : {}), ...(falloff !== null ? { falloff } : {}) };
  }

  const ally = convoyOfAlly(state, state.target);
  if (ally) {
    const def = content.scenarios.convoys.get(ally.convoy.id)!;
    const ship = allyDef(def, ally.ship.id)!;
    const d = Math.hypot(state.ship.x - ally.ship.x, state.ship.y - ally.ship.y);
    const status = ally.ship.arrived ? 'arrived' : convoyHolding(content, state, ally.convoy) ? 'holding for its escort' : 'under way';
    return {
      id: ally.ship.id, kind: 'ally', name: ship.name, sprite: ship.sprite, status: [], bars: { hull: Math.ceil(ally.ship.hull / 1000), hullMax: ship.hull, shield: Math.ceil(ally.ship.shield / 1000), shieldMax: ship.shield }, detail: `${def.name} · allied freighter · Hull ${Math.ceil(ally.ship.hull / 1000)}/${ship.hull} · Shield ${Math.ceil(ally.ship.shield / 1000)}/${ship.shield} · ${status}`,
      distance: Math.max(0, Math.round(d)), x: ally.ship.x, y: ally.ship.y, radius: ship.collisionRadius, action: { kind: 'none' }, hostile: false, ally: true,
    };
  }

  const gate = sector.gates.find((g) => g.id === state.target);
  if (gate) {
    const d = Math.hypot(state.ship.x - gate.x, state.ship.y - gate.y);
    const dest = content.sectors.get(gate.to.sector)!;
    const inRange = d <= JUMP_RANGE;
    const fuel = state.cargo[FUEL_CELL] ?? 0;
    // A lane's fuel, or none while a travel perk stands (the Jump command's rule, M8-ENGINE).
    const burn = laneFuel(content, state, gate);
    const lane = gate.fuel > 0;
    const system = content.systems.get(dest.system)!.name;
    const cost = burn > 0 ? `${burn} fuel cell (you carry ${fuel})` : 'free while a gate relay stands';
    const detail = lane ? `Lane to ${system}: ${dest.name}${isVisited(content, state, dest.id) ? '' : ' · uncharted'} · ${cost}` : `Jump gate to ${dest.name}${isVisited(content, state, dest.id) ? '' : ' · uncharted'}`;
    const locked = gate.requires !== null && !state.flags[gate.requires.flag];
    const reason = locked ? gate.requires!.lockedText : lane && fuel < burn ? `Needs ${burn} fuel cell: buy at a station` : inRange ? 'In the ring' : 'Fly into the ring';
    return {
      id: gate.id, kind: 'gate', name: gate.name, detail: locked ? `${detail} · closed` : detail, sprite: 'station.union.jump-gate', status: [], distance: Math.max(0, Math.round(d - JUMP_RANGE)), x: gate.x, y: gate.y, radius: 24,
      action: { kind: 'jump', label: burn > 0 ? `JUMP · ${burn} FUEL` : 'JUMP', enabled: !locked && inRange && fuel >= burn, reason },
    };
  }

  const landmark = presentLandmarks(sector, state).find((l) => l.id === state.target);
  if (landmark) {
    const d = Math.hypot(state.ship.x - landmark.x, state.ship.y - landmark.y);
    const reach = SALVAGE_RANGE + landmark.collisionRadius;
    const stripped = state.flags[`salvaged.${landmark.id}`] === true;
    const loot = landmark.salvage;
    const what = loot ? [loot.credits > 0 ? `${loot.credits} Cr` : '', ...Object.entries(loot.cargo).map(([r, n]) => `${n} ${content.resources.get(r)!.name.toLowerCase()}`)].filter(Boolean).join(', ') : '';
    // Contents are known from a deep scan, or by looking in from salvage range.
    const scanned = state.flags[`scanned.${landmark.id}`] === true || d <= reach;
    const tow = landmark.recover;
    const towable = tow !== null && !stripped;
    const hullName = tow === null ? '' : content.hulls.get(tow.hull)!.name;
    // A whole hull aboard is the bigger news: say it first once you can see it.
    const intact = towable && scanned ? `Intact ${hullName} hull, ${Math.round(tow.conditionPermille / 10)}% · ` : '';
    const detail = stripped ? 'Already stripped' : loot ? `${intact}${scanned ? `Salvage: ${what}` : 'Salvage aboard: deep scan to see what'}` : towable ? (scanned ? `Intact ${hullName} hull, ${Math.round(tow.conditionPermille / 10)}% condition` : 'A hull signature: deep scan to see what') : landmark.description;
    const action: ContextAction = !loot || stripped ? { kind: 'none' } : { kind: 'salvage', label: 'SALVAGE', enabled: d <= reach, reason: d <= reach ? (towable ? 'Strip it for parts, or tow it home whole: not both' : 'In range') : 'Fly closer' };
    let towAction: ContextAction | undefined;
    if (towable) {
      const blocker = recoverBlocker(content, state, landmark);
      const where = stationName(content, tow.station);
      const fee = towFee(content, state, landmark);
      towAction = { kind: 'recover', label: fee > 0 ? `TOW · ${fee.toLocaleString('en-US')} Cr` : 'TOW HOME', enabled: blocker === null, reason: blocker ?? `Tow the ${hullName} to ${where}${fee > 0 ? ` for ${fee.toLocaleString('en-US')} Cr` : ''}` };
    }
    const charted = state.flags[`seen.${landmark.id}`] === true;
    const about = charted && detail !== landmark.description ? { about: landmark.description } : {};
    const scan = deepScanAction(content, state, scanned && charted);
    // A Quor bell (M7-ALIEN-01): STRIKE comes first while it is not struck this visit; salvage and the scan move along.
    const strike = strikeAction(content, state, landmark.id);
    const readout = bellReadout(content, state, landmark.id);
    if (strike !== null || readout !== null) {
      const rest = [action, scan.secondary].filter((a): a is ContextAction => a !== undefined && a.kind !== 'none');
      const [main, second, third] = strike !== null ? [strike, ...rest] : [...rest];
      return { id: landmark.id, kind: loot !== null ? 'wreck' : 'landmark', name: charted ? landmark.name : `Unknown ${landmark.kind} signal`, detail, sprite: landmark.sprite, status: [], distance: Math.max(0, Math.round(d - reach)), x: landmark.x, y: landmark.y, radius: Math.max(14, landmark.collisionRadius), action: main ?? { kind: 'none' }, ...(second ? { secondary: second } : {}), ...(third ? { tertiary: third } : {}), ...(readout !== null && charted ? { chord: readout } : {}), ...about };
    }
    // The tow is the main action when there is nothing to strip; otherwise it sits beside SALVAGE.
    const main = action.kind === 'none' && towAction ? towAction : action;
    const extra = main === towAction ? {} : towAction ? (scan.secondary ? { secondary: scan.secondary, tertiary: towAction } : { secondary: towAction }) : scan;
    return { id: landmark.id, kind: loot !== null || tow !== null ? 'wreck' : 'landmark', name: charted ? landmark.name : `Unknown ${landmark.kind} signal`, detail, sprite: landmark.sprite, status: [], distance: Math.max(0, Math.round(d - reach)), x: landmark.x, y: landmark.y, radius: Math.max(14, landmark.collisionRadius), action: main, ...(main === towAction ? scan : extra), ...about };
  }

  const site = sector.claimSites.find((s) => s.id === state.target);
  if (site) {
    const d = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
    const inRange = d <= site.manageRadius;
    const colony = colonyAt(state, site.id);
    const claims = `Claims ${state.colonies.length}/${state.claimSlots}`;
    if (colony !== null) {
      const index = state.colonies.indexOf(colony) + 1;
      return {
        id: site.id, kind: 'site', name: site.claimedName, sprite: site.sprite, status: [], detail: `Your claim${state.colonies.length > 1 ? ` ${index} of ${state.colonies.length}` : ''} · ${colony.buildings.length}/${site.sockets.length} sockets built`,
        distance: Math.max(0, Math.round(d - site.manageRadius)), x: site.x, y: site.y, radius: site.collisionRadius,
        action: { kind: 'manage', label: 'MANAGE', enabled: inRange, reason: inRange ? 'In range' : 'Fly closer' },
      };
    }
    // The Claim command's own rule: the deed for this rock first, then the licence count ("Claims 1/1").
    const blocked = claimBlocker(state, site);
    return {
      id: site.id, kind: 'site', name: site.name, sprite: site.sprite, status: [], detail: `Unclaimed · ${site.sockets.length} building sockets · ${claims}`,
      distance: Math.max(0, Math.round(d - site.manageRadius)), x: site.x, y: site.y, radius: site.collisionRadius,
      action: { kind: 'claim', label: 'CLAIM', enabled: inRange && blocked === null, reason: blocked?.text ?? (inRange ? 'In range' : 'Fly closer') },
    };
  }

  // Chapter 6: a resonant nodule on a boss, a vault console (src/application/chapter6-views.ts).
  const nodule = noduleTargetView(content, state, state.target);
  if (nodule) {
    const { scan, ringing, ...rest } = nodule;
    return { ...rest, kind: 'nodule', sprite: null, status: ringing ? ['ringing'] : [], action: scan === null ? { kind: 'none' } : (scan as ContextAction) };
  }
  const console = consoleTargetView(content, state, state.target);
  if (console) {
    const { scan, power, lit, ...rest } = console;
    const main = power.kind === 'none' ? (scan ?? { kind: 'none' as const }) : power;
    return { ...rest, kind: 'console', sprite: 'station.meridian.vault-console', status: lit ? ['lit'] : [], action: main as ContextAction, ...(power.kind !== 'none' && scan !== null ? { secondary: scan as ContextAction } : {}) };
  }

  const contact = visibleContacts(sector, state).find((c) => c.id === state.target);
  if (contact) {
    const d = Math.hypot(state.ship.x - contact.x, state.ship.y - contact.y);
    const inRange = d <= contact.talkRadius;
    return {
      // Who is aboard, from content/species.json: always people (a contact is someone you talk to).
      id: contact.id, kind: 'person', name: contact.name, detail: contactDetail(content, state, contact), sprite: contact.sprite, status: [], ...speakerOf(content, contact.dialogue), ...contactReading(content, contact), distance: Math.max(0, Math.round(d - contact.talkRadius)), x: contact.x, y: contact.y, radius: contact.collisionRadius,
      action: { kind: 'talk', label: 'TALK', enabled: inRange, reason: inRange ? 'In range' : 'Fly closer' },
    };
  }
  return null;
}

export interface TradeRow {
  readonly resource: string;
  readonly name: string;
  readonly held: number;
  readonly stock: number;
  /** One unit here, the brokerage included. */
  readonly unitSell: number;
  readonly unitBuy: number;
  /** Exact credits for selling everything held of this resource. */
  readonly sellAllTotal: number;
  readonly buyUnits: number;
  readonly buyTotal: number;
  readonly buyBlocked: string | null;
  /** Fill the free hold (as far as stock and credits allow): units and exact total; 0 units when nothing can be bought. */
  readonly fillUnits: number;
  readonly fillTotal: number;
  /** The best price you remember for it elsewhere (masterplan 3.1: learn spreads), or null when you know none. */
  readonly known: { readonly station: string; readonly unitSell: number; readonly unitBuy: number; readonly seen: string; readonly lanes: number } | null;
  /** One full hold of this ship bought here and sold where it pays most, at the prices you saw: what it makes. */
  readonly run: { readonly units: number; readonly cost: number; readonly sale: number; readonly profit: number; readonly station: string; readonly seen: string; readonly lanes: number } | null;
}

export interface TradeView {
  readonly station: string;
  readonly quoteVersion: number;
  readonly rows: readonly TradeRow[];
  readonly sellEverythingUnits: number;
  readonly sellEverythingTotal: number;
  readonly credits: number;
  /** This ship's hold and what is free in it: the "cargo limit" a run is sized by. */
  readonly cargoCapacity: number;
  readonly cargoFree: number;
  /** The fee here, when there is one, and how to lower it. */
  readonly brokerage: { readonly percent: string; readonly note: string } | null;
  /** The most profitable full-hold run from here you know of, or null. */
  readonly bestRun: { readonly resource: string; readonly text: string; readonly profit: number } | null;
  /** How many other stations you remember prices from. */
  readonly stationsKnown: number;
}

export const BUY_BATCH = 5;

/** "just now", "4 min ago", "2 h ago": active play time since you saw it. */
export function seenAgo(ticks: number): string {
  const minutes = Math.floor(ticks / (60 * SIM_HZ));
  if (minutes < 1) return 'just now';
  if (minutes < 120) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
}

/** Lane jumps (fuel cells) between two sectors: the cost a run carries beyond the goods. */
function lanesBetween(content: Content, state: GameState, from: string, to: string): number {
  const route = gateRoute(content, from, to, state.flags) ?? [];
  let at = from;
  let lanes = 0;
  for (const g of route) {
    const gate = content.sectors.get(at)!.gates.find((x) => x.id === g)!;
    lanes += laneFuel(content, state, gate);
    at = gate.to.sector;
  }
  return lanes;
}

const percentText = (permille: number): string => `${(permille / 10).toLocaleString('en-US', { maximumFractionDigits: 1 })}%`;

/** The most units of `resource` you can buy here now: free hold, station stock and credits, with the exact total. */
function fillQuote(content: Content, state: GameState, station: StationDef, resource: string, space: number): { units: number; total: number } {
  let lo = 0;
  let hi = Math.min(space, state.markets[station.id]?.stock[resource] ?? 0);
  // The total only grows with units, so the most you can afford is found by halving.
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (tradeBuyQuote(content, state, station, resource, mid).total <= state.credits) lo = mid;
    else hi = mid - 1;
  }
  return { units: lo, total: lo === 0 ? 0 : tradeBuyQuote(content, state, station, resource, lo).total };
}

export function selectTrade(content: Content, state: GameState): TradeView | null {
  const station = sectorOf(content, state).stations.find((s) => s.id === state.dockedAt);
  if (!station) return null;
  const market = state.markets[station.id]!;
  const stats = shipStats(content, state);
  const space = Math.max(0, stats.cargoCapacity - cargoUsed(state.cargo));
  let allUnits = 0;
  let allTotal = 0;
  let best: { resource: string; profit: number; text: string } | null = null;
  const rows = Object.keys(station.market).map((id): TradeRow => {
    const def = content.resources.get(id)!;
    const held = state.cargo[id] ?? 0;
    const sellAll = tradeSellQuote(content, state, station, id, held).total;
    if (!def.protected) {
      allUnits += held;
      allTotal += sellAll;
    }
    const buy = tradeBuyQuote(content, state, station, id, BUY_BATCH);
    const buyBlocked = restrictedBlocker(content, state, station, id) ?? (buy.units < BUY_BATCH ? 'Out of stock' : buy.total > state.credits ? 'Not enough credits' : space < BUY_BATCH ? 'No cargo space' : null);
    const fill = fillQuote(content, state, station, id, space);
    const elsewhere = knownPrices(content, state, id, station.id)[0];
    const known = elsewhere === undefined ? null : { station: elsewhere.station.name, unitSell: elsewhere.unitSell, unitBuy: elsewhere.unitBuy, seen: seenAgo(elsewhere.ageTicks), lanes: lanesBetween(content, state, state.sectorId, elsewhere.sector) };
    const hold = bestHoldRun(content, state, station, id, stats.cargoCapacity);
    const run = hold === null ? null : { units: hold.units, cost: hold.cost, sale: hold.sale, profit: hold.profit, station: hold.to.station.name, seen: seenAgo(hold.to.ageTicks), lanes: lanesBetween(content, state, state.sectorId, hold.to.sector) };
    if (run !== null && run.profit > 0 && (best === null || run.profit > best.profit)) {
      const fuel = run.lanes > 0 ? `, plus ${run.lanes} fuel cell${run.lanes === 1 ? '' : 's'}` : '';
      best = { resource: id, profit: run.profit, text: `${run.units} ${def.name.toLowerCase()} to ${run.station}: +${run.profit.toLocaleString('en-US')} Cr a hold${fuel} (prices seen ${run.seen})` };
    }
    return { resource: id, name: def.name, held, stock: market.stock[id] ?? 0, unitSell: tradeSellQuote(content, state, station, id, 1).total, unitBuy: tradeBuyQuote(content, state, station, id, 1).total, sellAllTotal: sellAll, buyUnits: BUY_BATCH, buyTotal: buy.total, buyBlocked, fillUnits: fill.units, fillTotal: fill.total, known, run };
  });
  const fee = brokerage(content, state, station);
  const cheaper = station.brokerage.reductions.filter((r) => r.permille < fee.permille && state.flags[r.flag] !== true);
  const brokerageView =
    fee.permille === 0 && station.brokerage.permille === 0
      ? null
      : {
          percent: percentText(fee.permille),
          note: fee.reduction !== null ? `${fee.reduction}: brokerage ${percentText(fee.permille)} on every trade here` : cheaper.length > 0 ? `Brokerage ${percentText(fee.permille)} on every trade here · ${cheaper.map((r) => `${r.label}: ${percentText(r.permille)}`).join(' · ')}` : `Brokerage ${percentText(fee.permille)} on every trade here`,
        };
  const stationsKnown = Object.keys(state.marketMemory).filter((id) => id !== station.id).length;
  const bestRun = best as { resource: string; profit: number; text: string } | null;
  return { station: station.name, credits: state.credits, quoteVersion: market.version, rows, sellEverythingUnits: allUnits, sellEverythingTotal: allTotal, cargoCapacity: stats.cargoCapacity, cargoFree: space, brokerage: brokerageView, bestRun: bestRun === null ? null : { resource: bestRun.resource, text: bestRun.text, profit: bestRun.profit }, stationsKnown };
}

export interface ModuleOffer {
  readonly module: ModuleDef;
  /** One plain line on what it does differently (the edition's trade-off first). */
  readonly line: string;
  /** Owned instance ready to fit, or null when it must be bought first. */
  readonly instance: string | null;
  readonly effects: string;
  /** Stat changes versus the current fit, as signed text (never colour alone). */
  readonly delta: string;
  /**
   * The same changes without the six large stats (hull, shield, damage, speed, cargo, power), which `basic` shows as
   * "before → after" (M6-UI-MOBILE-03): armour, mining, scan, sustained damage and cooling. Empty when none change.
   */
  readonly deltaRest: string;
  /** The six large stats with this module fitted (the dry run's ShipStats), each changed one carrying its old value. */
  readonly basic: readonly StatCell[];
  /** What it costs here today (after the owner's standing), for modules still to buy. */
  readonly price: number;
  readonly blocked: string | null;
  /** What is short when `blocked`, for the loud refusal (M6-UI-STATION): credits, power, room in the hold, or a rule. */
  readonly short: { readonly kind: 'credits' | 'power' | 'hold' | 'rule'; readonly by: number } | null;
}

export interface SlotView {
  readonly slot: string;
  readonly type: string;
  /** An opened extra spot (M6-HARDPOINTS-02): where it is, as the locked socket said ("Port side"); null for a built-in slot. */
  readonly spot: string | null;
  readonly fitted: ModuleDef | null;
  readonly removeBlocked: string | null;
  readonly offers: readonly ModuleOffer[];
  /**
   * The fitted gun's fire mode (M7-COMBAT-FIREMODES, src/domain/fire-modes.ts), for its toggle: the mode now and its
   * mount's default. Null for a slot that holds no gun.
   */
  readonly fireMode: { readonly mode: FireMode; readonly fallback: FireMode } | null;
}

/** One of the six large stats (masterplan §06.2 basic view). */
export interface StatCell {
  readonly label: string;
  readonly value: string;
  /** A short second line (what heat lets the guns keep up). */
  readonly note?: string;
  /** In an offer's preview (M6-UI-MOBILE-03): the value now, when fitting the module changes it. */
  readonly was?: string;
  /** Whether that change is more (up) or less (down); none for power, whose draw is neither good nor bad by itself. */
  readonly trend?: 'up' | 'down';
}

/** A row of the advanced view (heat, power, range, tracking, shield recovery, resistances, sustained output). */
export interface AdvancedRow {
  readonly label: string;
  readonly value: string;
}

export interface WorkshopView {
  readonly fitVersion: number;
  /** Six large stats, and the advanced view, both from the same ShipStats the commands use. */
  readonly basic: readonly StatCell[];
  readonly advanced: readonly AdvancedRow[];
  readonly repair: { readonly hull: number; readonly hullMax: number; readonly cost: number; readonly affordableHull: number } | null;
  readonly stats: ShipStats;
  readonly credits: number;
  readonly slots: readonly SlotView[];
  /**
   * The ship's extra spots not opened yet (M6-HARDPOINTS-02): locked sockets with the yard fee here and why they cannot
   * be opened now (the OpenExtraSpot command's own rule). Opened ones are ordinary `slots`.
   */
  readonly lockedSpots: readonly LockedSpotView[];
  /** e.g. "Belt Union: Trusted · prices -5%"; null at neutral. */
  readonly priceNote: string | null;
  /**
   * M7-SANCTUM-01: true at a sigil sanctum, where only the sigil sockets are shown (the Install command refuses the
   * others there) and there is no repair, sim or yard.
   */
  readonly sanctum: boolean;
  /** Where sigils went, at a Workshop that no longer sells them (content/sigils.json `pointers`), or null. */
  readonly sigilPointer: { readonly speaker: string; readonly line: string } | null;
}

/** An extra spot that a shipyard can open (M6-HARDPOINTS-02). */
export interface LockedSpotView {
  readonly spot: string;
  /** Where it sits and how it fires: "Port side", "Nose", "Turret on top". */
  readonly place: string;
  /** What it will take once open, in words. */
  readonly takes: string;
  /** The fee here now, or null where no yard opens spots. */
  readonly price: number | null;
  readonly blocked: string | null;
  /** The ship it is on and the fit version and fee the command is made against. */
  readonly ship: string;
  readonly fitVersion: number;
}

const SPOT_PLACE: Readonly<Record<string, string>> = { fixed: 'Nose', port: 'Port side', starboard: 'Starboard side', turret: 'Turret on top' };

/** What an opened spot takes, from the yard rules and the spot's size (M6-HARDPOINTS-02). */
export function spotTakes(content: Content, mount: string, size: string): string {
  const guns = size === 'S' ? 'small guns' : size === 'M' ? 'small and medium guns' : 'guns of any size';
  const also = (content.shipyard.extraSpots?.alsoTakes ?? []).filter((t) => (t.mounts as readonly string[]).includes(mount)).flatMap((t) => t.families);
  const word = (f: string): string => {
    const m = content.modules.get(f);
    return m?.slotType === 'mining' ? 'a cutting laser' : m?.effects.pointDefence ? 'point defence' : (m?.name.toLowerCase() ?? f);
  };
  const names = [...new Set(also.map(word))];
  const items = [guns, ...names];
  return items.length === 1 ? guns : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]!}`;
}

function typeName(content: Content, t: DamageType): string {
  return content.combat.damageTypes.find((x) => x.id === t)?.name.toLowerCase() ?? t;
}

function describeEffects(content: Content, m: ModuleDef): string {
  const e = m.effects;
  const parts: string[] = [];
  if (m.size !== 'S') parts.push(`size ${m.size}`);
  if (e.miningRateMilli) parts.push(`mines ${(e.miningRateMilli / 1000).toFixed(1)}/s${e.heatPerSecond ? `, heat ${e.heatPerSecond}/s` : ''}`);
  if (e.cargo) parts.push(`${e.cargo > 0 ? '+' : ''}${e.cargo} cargo`);
  if (e.scanRange) parts.push(`scan ${e.scanRange}`);
  if (e.weapon) {
    const w = e.weapon;
    parts.push(`${typeName(content, w.type)} ${w.dps} dps, range ${w.range}, vs hull ×${w.hullPermille / 1000}, vs arcshells ×${w.shieldPermille / 1000}, heat ${w.heatPerSecond}/s`);
    if (w.cadenceTicks > 1) parts.push(w.missile ? `salvo every ${(w.cadenceTicks / SIM_HZ).toFixed(1)} s` : `a slug every ${(w.cadenceTicks / SIM_HZ).toFixed(1)} s`);
    // M6-COMBAT-04: every gun but a missile rack has an accuracy; a slow gun misses small, quick ships more often.
    if (w.missile === null) parts.push(`accuracy ${Math.round(w.accuracyPermille / 10)}%`);
    if (w.trackingPermille < 1000) parts.push('slow to track small, quick ships');
  }
  if (e.shield) parts.push(`+${e.shield.capacity} arcshell${e.shield.rechargeBonusPermille > 0 ? `, recharge +${Math.round(e.shield.rechargeBonusPermille / 10)}%` : ''}`);
  if (e.armour) {
    const res = DAMAGE_TYPES.filter((x) => e.armour!.resist[x] > 0).map((x) => `${typeName(content, x)} ${Math.round(e.armour!.resist[x] / 10)}%`);
    parts.push(`+${e.armour.hull} hull, armour ${Math.round(e.armour.armourPermille / 10)}%${res.length > 0 ? `, resists ${res.join(', ')}` : ''}`);
  }
  if (e.adaptive) parts.push(`adapts up to ${Math.round(e.adaptive.maxPermille / 10)}% to the damage taken`);
  if (e.pointDefence) parts.push(`shoots down a missile every ${(e.pointDefence.everyTicks / SIM_HZ).toFixed(1)} s within ${e.pointDefence.range}`);
  if (e.cooling) parts.push(`cooling +${e.cooling}/s`);
  if (e.phase) parts.push(`${e.phase.seconds} s evasion, ${e.phase.cooldownSeconds} s recharge, +${e.phase.heat} heat`);
  if (e.speedPercent) parts.push(`${e.speedPercent > 0 ? '+' : ''}${e.speedPercent}% speed`);
  if (e.sigil) return sigilEffects(e.sigil);
  parts.push(`power ${m.power}`);
  return parts.join(' · ');
}

/**
 * The stat changes as signed text: all of them (`delta`), and those the six large stats do not show (`rest`,
 * M6-UI-MOBILE-03), in the same words and order.
 */
function describeDelta(before: ShipStats, after: ShipStats): { delta: string; rest: string } {
  const sign = (n: number): string => (n > 0 ? `+${n}` : String(n));
  const parts: { text: string; basic: boolean }[] = [];
  const add = (text: string, basic: boolean): void => {
    parts.push({ text, basic });
  };
  if (after.hullMax !== before.hullMax) add(`hull ${sign(after.hullMax - before.hullMax)}`, true);
  if (after.shieldMax !== before.shieldMax) add(`arcshell ${sign(after.shieldMax - before.shieldMax)}`, true);
  if (after.defences.armourPermille !== before.defences.armourPermille) add(`armour ${sign(Math.round((after.defences.armourPermille - before.defences.armourPermille) / 10))}%`, false);
  if (after.cargoCapacity !== before.cargoCapacity) add(`cargo ${sign(after.cargoCapacity - before.cargoCapacity)}`, true);
  if (after.miningRateMilli !== before.miningRateMilli) add(`mining ${sign((after.miningRateMilli - before.miningRateMilli) / 1000)}/s`, false);
  if (after.speedPercent !== before.speedPercent) add(`speed ${sign(after.speedPercent - before.speedPercent)}%`, true);
  if (after.scanRange !== before.scanRange) add(`scan ${sign(after.scanRange - before.scanRange)}`, false);
  // Every fitted gun fires, so the change is to the whole battery's damage, and what heat lets it keep up.
  if (after.weaponDps !== before.weaponDps) add(`damage ${sign(after.weaponDps - before.weaponDps)} dps`, true);
  if (after.sustainedDps !== before.sustainedDps) add(`sustained ${sign(Math.round((after.sustainedDps - before.sustainedDps) * 10) / 10)} dps`, false);
  if (after.heat.coolingActive !== before.heat.coolingActive) add(`cooling ${sign(after.heat.coolingActive - before.heat.coolingActive)}/s`, false);
  add(`power ${after.powerUsed}/${after.powerBudget}`, true);
  return { delta: parts.map((p) => p.text).join(' · '), rest: parts.filter((p) => !p.basic).map((p) => p.text).join(' · ') };
}

/** The six large stats (masterplan §06.2): hull, shield, damage, speed, cargo, power. */
export function basicStats(stats: ShipStats, hull: number): StatCell[] {
  return [
    { label: 'Hull', value: `${hull}/${stats.hullMax}` },
    { label: 'Arcshell', value: String(stats.shieldMax) },
    { label: 'Damage', value: `${stats.weaponDps}/s`, ...(stats.weaponDps === stats.sustainedDps ? {} : { note: `${Math.round(stats.sustainedDps)}/s held` }) },
    { label: 'Speed', value: `${stats.speedPercent}%` },
    { label: 'Cargo', value: String(stats.cargoCapacity) },
    { label: 'Power', value: `${stats.powerUsed}/${stats.powerBudget}` },
  ];
}

/**
 * The six large stats with a module fitted (M6-UI-MOBILE-03): `basicStats` of the dry run's ShipStats, the hull kept
 * at most the new maximum as the Install command's clampToFit does. Each stat it changes carries the value now and
 * whether it goes up or down (power: neither).
 */
export function basicStatsAfter(before: ShipStats, after: ShipStats, hullMilli: number): StatCell[] {
  const now = basicStats(before, Math.ceil(hullMilli / 1000));
  const then = basicStats(after, Math.ceil(Math.min(hullMilli, after.hullMax * 1000) / 1000));
  const change = [after.hullMax - before.hullMax, after.shieldMax - before.shieldMax, after.weaponDps - before.weaponDps, after.speedPercent - before.speedPercent, after.cargoCapacity - before.cargoCapacity, 0];
  return then.map((c, i) => {
    const was = now[i]!.value;
    if (was === c.value) return c;
    const d = change[i]!;
    return { ...c, was, ...(d > 0 ? { trend: 'up' as const } : d < 0 ? { trend: 'down' as const } : {}) };
  });
}

/**
 * The hull's own rule in words (M7-ROSTER-02-BELL; owner 2026-12-11: each own rule "shown in the Workshop"), from the
 * same `deepScanTicks` the scan itself counts to, or null for a hull without one. Words: narrative/passes/
 * 2026-12-11-bell-words.md.
 */
export function ownRuleWords(content: Content, hullId: string): { readonly label: string; readonly value: string; readonly short: string } | null {
  const rule = content.hulls.get(hullId)?.ownRule ?? null;
  if (rule === null) return null;
  const quick = deepScanTicks(content, { hullId });
  const usual = DEEP_SCAN_TICKS;
  return { label: 'Resonance scanner', value: `Deep scans take ${scanSeconds(quick)} (usually ${scanSeconds(usual)})`, short: `Deep scans in ${scanSeconds(quick)}` };
}

/** The advanced view, every number from the fit's ShipStats and the content heat rules (no rule re-derived here). */
export function advancedStats(content: Content, stats: ShipStats, hullId?: string): AdvancedRow[] {
  const heat: CombatRulesDef['heat'] = content.combat.heat;
  const rows: AdvancedRow[] = [];
  const h = stats.heat;
  rows.push({ label: 'Heat', value: `guns ${h.weapons}/s, cutters ${h.mining}/s · cooling ${h.coolingActive}/s in use, ${h.coolingIdle}/s idle` });
  const net = h.weapons - h.coolingActive;
  rows.push({ label: 'Heat lock', value: stats.weapons.length === 0 ? 'No guns fitted' : net <= 0 ? 'All guns together never lock' : `All guns firing: ${heat.softAt} heat (guns at ${Math.round(heat.softOutputPermille / 10)}%) in ${(heat.softAt / net).toFixed(1)} s, locked ${heat.lockSeconds} s at ${heat.max}` });
  const share = sustainedShare(h.weapons, h.coolingActive, h.coolingIdle, heat);
  rows.push({ label: 'Sustained damage', value: stats.weapons.length === 0 ? '—' : `${stats.sustainedDps}/s of ${stats.weaponDps}/s nominal (${Math.round(share / 10)}%)` });
  if (stats.weapons.length > 0) {
    rows.push({ label: 'Effective range', value: stats.weaponMinRange === stats.weaponRange ? String(stats.weaponRange) : `${stats.weaponMinRange} to ${stats.weaponRange} (each gun its own)` });
    const byType = DAMAGE_TYPES.map((x) => [x, stats.weapons.filter((w) => w.def.type === x).reduce((n, w) => n + w.def.dps, 0)] as const).filter(([, n]) => n > 0);
    rows.push({ label: 'Damage types', value: byType.map(([x, n]) => `${typeName(content, x)} ${n}/s`).join(', ') });
    // M6-COMBAT-04: each gun's share of shots on a target holding course; crossing, small and far targets slip more.
    const aimed = stats.weapons.filter((w) => w.def.missile === null);
    if (aimed.length > 0) rows.push({ label: 'Accuracy', value: `${aimed.map((w) => `${content.modules.get(w.module)?.name ?? w.module} ${Math.round(w.def.accuracyPermille / 10)}%`).join(', ')}; less on small, quick ships crossing your fire` });
    const slow = stats.weapons.filter((w) => w.def.trackingPermille < 1000);
    rows.push({ label: 'Tracking', value: slow.length === 0 ? 'Every gun keeps up with small, quick ships' : `${slow.map((w) => content.modules.get(w.module)?.name ?? w.module).join(', ')}: slow to track, misses small, quick ships more` });
  }
  rows.push({ label: 'Arcshell recovery', value: stats.shieldMax === 0 ? 'No arcshell' : `${((stats.shieldMax * stats.shieldRechargePermille) / 1000).toFixed(1)}/s after ${(stats.shieldDelayTicks / SIM_HZ).toFixed(1)} s without a hit` });
  const res = DAMAGE_TYPES.filter((x) => stats.defences.hullResist[x] > 0).map((x) => `${typeName(content, x)} ${Math.round(stats.defences.hullResist[x] / 10)}%`);
  rows.push({ label: 'Armour', value: stats.defences.armourPermille === 0 && res.length === 0 ? 'None: every hull hit lands in full' : `${Math.round(stats.defences.armourPermille / 10)}% of every hull hit${res.length > 0 ? `; resists ${res.join(', ')}` : ''}` });
  if (stats.adaptive) rows.push({ label: 'Adaptive plating', value: `up to ${Math.round(stats.adaptive.maxPermille / 10)}% against the type you are taking, ${Math.round(stats.adaptive.perSecondPermille / 10)}% a second` });
  if (stats.pointDefence.length > 0) rows.push({ label: 'Point defence', value: stats.pointDefence.map((pd) => `one missile every ${(pd.everyTicks / SIM_HZ).toFixed(1)} s within ${pd.range}`).join('; ') });
  if (stats.phase) rows.push({ label: 'Phase screen', value: `${stats.phase.seconds} s of evasion, ${stats.phase.cooldownSeconds} s recharge, +${stats.phase.heat} heat` });
  rows.push(...sigilRows(content, stats));
  rows.push({ label: 'Mining', value: stats.miningRateMilli === 0 ? 'No cutter' : `${(stats.miningRateMilli / 1000).toFixed(1)}/s on ordinary ore` });
  const own = hullId === undefined ? null : ownRuleWords(content, hullId);
  if (own !== null) rows.push({ label: own.label, value: own.value });
  rows.push({ label: 'Power', value: `${stats.powerUsed} of ${stats.powerBudget} (static draw)` });
  return rows;
}

export function selectWorkshop(content: Content, state: GameState): WorkshopView | null {
  const station = sectorOf(content, state).stations.find((s) => s.id === state.dockedAt);
  if (!station) return null;
  // The ship's hull with the extra spots a yard opened on it (M6-HARDPOINTS-02): each is an ordinary socket here.
  const hull = shipHull(content, state);
  const stats = shipStats(content, state);
  const fittedInstances = new Set([...Object.values(state.fit), ...state.hangar.flatMap((sh) => Object.values(sh.fit))]);
  const spare = Object.entries(state.modules).filter(([instance]) => !fittedInstances.has(instance));

  const sanctum = isSanctum(station);
  const slots = hull.slots.filter((slot) => sanctumRefitBlocker(station, slot.type) === null).map((slot): SlotView => {
    const current = state.fit[slot.id];
    const fitted = current === undefined ? null : content.modules.get(state.modules[current]!)!;
    const without = Object.fromEntries(Object.entries(state.fit).filter(([s]) => s !== slot.id));
    const removeCheck = fitted ? checkFit(content, state, without) : null;
    const offers: ModuleOffer[] = [];
    const seen = new Set<string>();
    const consider = (module: ModuleDef, instance: string | null): void => {
      if (!slotTakes(slot, module) || seen.has(module.id) || module.id === fitted?.id) return;
      seen.add(module.id);
      // Dry run with the same evaluator and validation the real command uses.
      const trialIds = [...Object.values(without).map((i) => state.modules[i]!), module.id];
      const after = evaluateFit(content, state.hullId, trialIds, [...Object.keys(without), slot.id], state.openedSpots);
      // Size and one-per-ship first: the same rule the Install command applies (masterplan "explain the reason").
      let blocked: string | null = slotBlocker(content, state.hullId, slot.id, module.id, Object.fromEntries(Object.entries(without).map(([s, i]) => [s, state.modules[i]!])), state.openedSpots);
      let short: ModuleOffer['short'] = blocked === null ? null : { kind: 'rule', by: 0 };
      if (blocked !== null) {
        // the reason stands
      } else if (after.powerUsed > after.powerBudget) {
        blocked = `Power deficit: needs ${after.powerUsed}/${after.powerBudget}`;
        short = { kind: 'power', by: after.powerUsed - after.powerBudget };
      } else if (cargoUsed(state.cargo) > after.cargoCapacity) {
        blocked = 'Hold would overflow';
        short = { kind: 'hold', by: cargoUsed(state.cargo) - after.cargoCapacity };
      }
      const price = priceAt(state, station, module.price);
      if (blocked === null && instance === null) {
        blocked = restrictedBlocker(content, state, station, module.id);
        if (blocked !== null) short = { kind: 'rule', by: 0 };
      }
      if (blocked === null && instance === null && price > state.credits) {
        blocked = `Needs ${price} Cr`;
        short = { kind: 'credits', by: price - state.credits };
      }
      const { delta, rest } = describeDelta(stats, after);
      offers.push({ module, instance, line: module.description, effects: describeEffects(content, module), delta, deltaRest: rest, basic: basicStatsAfter(stats, after, state.combat.hull), price, blocked, short });
    };
    for (const [instance, defId] of spare) consider(content.modules.get(defId)!, instance);
    for (const id of station.moduleShop) consider(content.modules.get(id)!, null);
    const spot = hull.extraMounts.find((e) => e.id === slot.id);
    const gun = stats.weapons.find((w) => w.slot === slot.id);
    const mainArmed = mainGunFitted(stats.weapons);
    const fireMode = gun === undefined ? null : { mode: gunFireMode(state.fireModes, gun, mainArmed), fallback: defaultFireMode(gun.mount, gun.def.missile !== null, mainArmed) };
    return { slot: slot.id, type: slot.type, spot: spot ? SPOT_PLACE[spot.mount]! : null, fitted, removeBlocked: removeCheck && !removeCheck.ok ? removeCheck.detail : null, offers, fireMode };
  });
  const lockedSpots = sanctum ? [] : spotQuotes(content, state, state.activeShipId).filter((q) => !q.opened).map((q): LockedSpotView => ({ spot: q.spot.id, place: SPOT_PLACE[q.spot.mount]!, takes: spotTakes(content, q.spot.mount, q.spot.size), price: q.price, blocked: q.blocker?.text ?? null, ship: state.activeShipId, fitVersion: state.fitVersion }));
  const missing = Math.ceil((stats.hullMax * 1000 - state.combat.hull) / 1000);
  const price = repairPrice(content, state, station);
  const repair = missing > 0 && !sanctum ? { hull: Math.ceil(state.combat.hull / 1000), hullMax: stats.hullMax, cost: missing * price, affordableHull: price === 0 ? missing : Math.min(missing, Math.floor(state.credits / price)) } : null;
  return { fitVersion: state.fitVersion, basic: basicStats(stats, Math.ceil(state.combat.hull / 1000)), advanced: advancedStats(content, stats, state.hullId), repair, stats, credits: state.credits, slots, lockedSpots, priceNote: priceNote(content, state, station), sanctum, sigilPointer: content.sigils.pointers.find((p) => p.station === station.id) ?? null };
}

export interface DialogueView {
  readonly dialogue: string;
  readonly node: string;
  readonly speaker: string;
  /** Portrait expression for this line (null: neutral). */
  readonly expression: string | null;
  /** The line as written, markup and all (M6-TEXT-02); `pages` is how the box lays it out. */
  readonly text: string;
  /** The line laid out (M6-TEXT-02): one page per blank-line break; the player taps to continue between pages. */
  readonly pages: readonly TextPage[];
  /** The voice clip of the line's first page (M5-VOICE-01), or null. */
  readonly voice: string | null;
  /** One voice clip (or null) per page, in page order (M5-VOICE-03): turning a page plays that page's clip. */
  readonly pageVoices: readonly (string | null)[];
  /** Warm-up frames shown before `text` settles (M5-VOICE-01); empty for a line that arrives clean. */
  readonly glitchFrames: readonly string[];
  readonly fx: 'smack' | null;
  /**
   * The clips worth decoding ahead (M5-VOICE-03): this line's pages, then the first page of each line a reply leads
   * to. Bounded, so a long conversation never holds all its audio decoded at once.
   */
  readonly voices: readonly string[];
  /** `locked` is why a choice cannot be picked yet (shown on the disabled button), or null. */
  readonly choices: readonly { readonly id: string; readonly text: string; readonly locked: string | null }[];
}

type VoicedNode = DialogueDef['nodes'][string];

/** A line's clips, one per page (null where a page has none). */
export function nodePageVoices(node: VoicedNode): readonly (string | null)[] {
  const pages = layoutText(node.text).length;
  const clips: readonly string[] = node.voice === null ? [] : typeof node.voice === 'string' ? [node.voice] : node.voice;
  return Array.from({ length: pages }, (_, i) => clips[i] ?? null);
}

/** The voice clips a conversation can play, in node and page order. */
export function dialogueVoices(d: DialogueDef): readonly string[] {
  return Object.values(d.nodes).flatMap((n) => nodePageVoices(n).filter((v): v is string => v !== null));
}

/** What to decode ahead at a line: its own pages' clips, then the first clip of every line its replies lead to. */
export function nearVoices(d: DialogueDef, nodeId: string): readonly string[] {
  const node = d.nodes[nodeId]!;
  const next = node.choices.flatMap((c) => (c.next === null || !d.nodes[c.next] ? [] : [nodePageVoices(d.nodes[c.next]!)[0] ?? null]));
  return [...new Set([...nodePageVoices(node), ...next].filter((v): v is string => v !== null))];
}

export function selectDialogue(content: Content, state: GameState): DialogueView | null {
  if (state.dialogue === null) return null;
  const dialogue = content.dialogues.get(state.dialogue.id)!;
  const node = dialogue.nodes[state.dialogue.node]!;
  const pageVoices = nodePageVoices(node);
  return { dialogue: state.dialogue.id, node: state.dialogue.node, speaker: node.speaker, expression: node.expression, text: node.text, pages: layoutText(node.text), voice: pageVoices[0] ?? null, pageVoices, glitchFrames: node.glitch?.frames ?? [], fx: node.fx, voices: nearVoices(dialogue, state.dialogue.node), choices: node.choices.map((c) => ({ id: c.id, text: c.text, locked: choiceBlocker(content, state, c.requires) })) };
}

/** Entity under a world-space tap, preferring the closest. */
export function pickEntity(content: Content, state: GameState, x: number, y: number, slop: number): string | null {
  const sector = sectorOf(content, state);
  const candidates = [
    ...state.asteroids.filter((a) => a.remaining > 0).map((a) => ({ id: a.id, x: a.x, y: a.y, r: a.radius })),
    // A port's arms and piers are part of it (M7-STATION-PILOT): a tap on any circle of its hull picks it.
    ...sector.stations.flatMap((s) => stationCircles(s).map((c) => ({ id: s.id, x: c.x, y: c.y, r: c.radius }))),
    ...visibleContacts(sector, state).map((c) => ({ id: c.id, x: c.x, y: c.y, r: c.collisionRadius })),
    ...sector.claimSites.map((c) => ({ id: c.id, x: c.x, y: c.y, r: c.collisionRadius })),
    ...sector.gates.map((g) => ({ id: g.id, x: g.x, y: g.y, r: 24 })),
    ...presentLandmarks(sector, state).map((l) => ({ id: l.id, x: l.x, y: l.y, r: Math.max(14, l.collisionRadius) })),
    ...hostiles(state).map((e) => ({ id: e.id, x: e.x, y: e.y, r: content.enemies.get(e.def)!.collisionRadius + 6 })),
    ...alliesHere(content, state).map((a) => ({ id: a.ship.id, x: a.ship.x, y: a.ship.y, r: a.radius + 4 })),
    // Chapter 6: nodules on a boss (small, so a generous ring) and vault consoles.
    ...nodulesHere(content, state).map((n) => ({ id: n.id, x: n.x, y: n.y, r: 10 })),
    ...nacreMarks(content, state).consoles.map((c) => ({ id: c.id, x: c.x, y: c.y, r: 18 })),
  ];
  let best: string | null = null;
  let bestD = Infinity;
  for (const c of candidates) {
    const d = Math.hypot(c.x - x, c.y - y) - c.r;
    if (d <= slop && d < bestD) {
      bestD = d;
      best = c.id;
    }
  }
  return best;
}

export interface ColonyBuildingView {
  readonly id: string;
  readonly name: string;
  readonly socket: number;
  readonly isMachine: boolean;
  readonly recipe: string | null;
  /** One readable line: what it is doing or exactly why it is not. */
  readonly status: string;
  readonly working: boolean;
  readonly progressPercent: number;
  /** Recipes this machine knows; `locked` is the licence sentence for one it may not run yet (shown, never hidden). */
  readonly recipes: readonly { readonly id: string; readonly label: string; readonly locked: string | null }[];
  /** A trade dock: the orders it can take (checked with SetRoute's own rule), and its current one in words. */
  readonly routes: readonly RouteOption[];
  readonly route: string | null;
  /** Why the order cannot change right now (the shuttle is out), or null. */
  readonly routeNote: string | null;
  /** A shipyard: its queue, its plans with their exact bills, and the ships it could restore (M4-15b); null otherwise. */
  readonly yard: YardView | null;
}

export interface RouteOption {
  readonly label: string;
  /** null: stop the route. */
  readonly order: TradeOrder | null;
  readonly active: boolean;
  readonly blocked: string | null;
}

export interface BuildOption {
  readonly def: string;
  readonly name: string;
  readonly description: string;
  readonly costText: string;
  readonly blocked: string | null;
  /** Needs a licence the player does not hold (`blocked` says which). */
  readonly locked: boolean;
}

export interface ColonyStorageRow {
  readonly resource: string;
  readonly name: string;
  readonly inColony: number;
  readonly onShip: number;
  /** Largest transfers currently possible in each direction. */
  readonly canUnload: number;
  readonly canLoad: number;
}

export interface DroneView {
  readonly id: string;
  readonly name: string;
  readonly role: 'miner' | 'hauler';
  /** One readable line: what it is doing or exactly why it is not. */
  readonly status: string;
  readonly working: boolean;
  readonly carrying: string;
  /** Jobs this drone can take, with the current one marked. */
  readonly jobs: readonly { readonly label: string; readonly task: DroneTask | null; readonly active: boolean }[];
}

export interface DroneOffer {
  readonly def: string;
  readonly name: string;
  readonly description: string;
  readonly price: number;
  readonly blocked: string | null;
}

export interface ColonyView {
  readonly site: string;
  readonly colonyId: string;
  readonly sectorName: string;
  /** "Claim 2 of 2 · licence 2/2". */
  readonly claims: string;
  readonly name: string;
  readonly powerSupply: number;
  readonly powerDemand: number;
  readonly storageUsed: number;
  readonly storageCapacity: number;
  readonly buildings: readonly ColonyBuildingView[];
  readonly freeSockets: readonly number[];
  readonly buildOptions: readonly BuildOption[];
  readonly storage: readonly ColonyStorageRow[];
  readonly unloadAllUnits: number;
  /** The single most useful thing to fix next, or null when everything runs (the same line as advice.text). */
  readonly bottleneck: string | null;
  /** The bottleneck with its fix and where that fix lives in the sheet; never acts on its own. */
  readonly advice: ColonyAdvice | null;
  /** Per-resource flow over the next minute, storage and power, for the optional detail. */
  readonly flow: ColonyFlowView;
  readonly inReach: boolean;
  readonly drones: readonly DroneView[];
  readonly droneCapacity: number;
  readonly droneOffers: readonly DroneOffer[];
}

/** A row of the colony sheet the advice points at. */
export type AdviceTarget =
  | { readonly kind: 'build'; readonly def: string }
  | { readonly kind: 'building'; readonly id: string }
  | { readonly kind: 'storage'; readonly resource: string }
  | { readonly kind: 'drone'; readonly id: string }
  | { readonly kind: 'drone-offer'; readonly def: string };

export type AdviceCode = 'starter-kit' | 'nothing-built' | 'no-recipe' | 'power-deficit' | 'out-of-fuel' | 'low-fuel' | 'no-route' | 'missing-input' | 'short-input' | 'storage-full' | 'drone-no-rock' | 'drone-no-job';

export interface BuildRecommendation {
  readonly def: string;
  readonly name: string;
  /** The socket the Build row would use (the first free one), or null when every socket is taken. */
  readonly socket: number | null;
  readonly costText: string;
  /** Same text the Build row shows when it is disabled; null when the player can build it now. */
  readonly blocked: string | null;
}

export interface ColonyAdvice {
  readonly code: AdviceCode;
  /** The blocker and its fix, in one line. */
  readonly text: string;
  /** Where the fix lives; the sheet scrolls there and the player confirms with that row's own button. */
  readonly target: AdviceTarget | null;
  /** Label for the "take me there" button, or null when there is nowhere to go. */
  readonly targetLabel: string | null;
  /** A compatible building that fixes it, previewed with the Build command's own cost and socket rules. */
  readonly build: BuildRecommendation | null;
}

export interface ColonyFlowRow {
  readonly resource: string;
  readonly name: string;
  readonly inPerMinute: number;
  readonly outPerMinute: number;
  readonly netPerMinute: number;
  readonly stored: number;
  /** "In +34/min from 2 mining drones · out −20/min to Refinery · net +14/min" */
  readonly text: string;
  /** "Runs out in about 2 min", or null. */
  readonly note: string | null;
}

export interface ColonyFlowView {
  readonly rows: readonly ColonyFlowRow[];
  /** "Power: 15 in use of 20 (5 spare)" or "Power deficit: 30 needed, 20 supplied". */
  readonly power: string;
  /** "Storage: 40/100 used · filling +14/min, full in about 5 min". */
  readonly storage: string;
  readonly storageNetPerMinute: number;
  /** Whole minutes until storage is full at this rate, or null if it is not filling. */
  readonly minutesToFull: number | null;
}

function bagText(content: Content, bag: Readonly<Record<string, number>>): string {
  return Object.entries(bag).map(([id, n]) => `${n} ${content.resources.get(id)!.name.toLowerCase()}`).join(' + ');
}

/**
 * The colony sheet. For the colony on `site` if named; otherwise the colony in reach, else the first claim.
 * `inReach` says whether this colony is the one the ship can give orders to now.
 */
export function selectColony(content: Content, state: GameState, siteId?: string): ColonyView | null {
  const reach = colonyInReach(content, state);
  const colony = siteId !== undefined ? colonyAt(state, siteId) : (reach?.colony ?? firstColony(state));
  if (colony === null) return null;
  const site = siteOf(content, colony);
  const power = powerReport(content, colony);
  const capacity = storageCapacity(content, colony);
  const used = storageUsed(colony);
  const enemy = state.encounter.enemy;
  const firing = new Set(turretShots(content, state, enemy).map((s) => s.building));

  const buildings = colony.buildings.map((b): ColonyBuildingView => {
    const def = content.buildings.get(b.def)!;
    const recipes = [...content.recipes.values()].filter((r) => r.machine === def.machine).map((r) => ({ id: r.id, label: `${r.name}: ${bagText(content, r.inputs)} → ${bagText(content, r.outputs)} in ${r.seconds}s`, locked: licenceBlocker(state, r) }));
    const base = { id: b.id, name: def.name, socket: b.socket, recipes, routes: [] as RouteOption[], route: null as string | null, routeNote: null as string | null, yard: def.shipyard !== null ? yardView(content, state, colony, b) : null };
    if (def.machine === null) {
      const powered = power.powered.has(b.id);
      const unpowered = `Unpowered: needs ${-def.power} (colony: ${power.demand} asked, ${power.supply} supplied)`;
      let status: string;
      let working = true;
      let routes: RouteOption[] = [];
      let route: string | null = null;
      let routeNote: string | null = null;
      if (def.fuel !== null) {
        const fuelName = lower(content, def.fuel.resource);
        const stocked = colony.storage[def.fuel.resource] ?? 0;
        if (power.lit.has(b.id)) {
          const left = b.reserved === null ? burnTicks(def) : burnTicks(def) - b.progress;
          status = `Burning ${fuelName}s · +${def.power} power · this load ${Math.max(1, Math.ceil(left / (60 * SIM_HZ)))} min · ${stocked} in storage`;
        } else if (power.demand === 0) status = `Idle: nothing needs power (${stocked} ${fuelName}s ready)`;
        else {
          status = `Dark: no ${fuelName}s in storage (${def.fuel.units} per ${Math.round(def.fuel.seconds / 60)} min)`;
          working = false;
        }
      } else if (def.turret !== null) {
        working = powered;
        status = !powered ? unpowered : firing.has(b.id) ? `Firing on a raider · ${def.turret.dps} dps` : `On guard · ${def.turret.dps} dps within ${def.turret.range}`;
      } else if (def.shield !== null) {
        working = powered;
        status = powered ? `Field up · raiders do ${def.shield.reductionPermille / 10}% less damage within ${def.shield.radius}` : unpowered;
      } else if (def.trade !== null) {
        status = dockStatus(content, state, colony, b);
        working = b.route !== null && powered;
        routes = routeOptions(content, colony, b);
        if (b.route !== null && b.route.phase !== 'home') routeNote = 'The shuttle is out: its order can change when it is home';
        route = b.route === null ? null : routeTitle(content, b.route.order);
      } else if (def.shipyard !== null) {
        const jobs = b.yard?.jobs ?? [];
        const yard = base.yard!;
        working = jobs.length === 0 || powered || yard.jobs[0]!.percent >= 100;
        status = jobs.length === 0 ? `Idle: queue a hull (${def.shipyard.queue} jobs at most) · delivers to ${yard.station}` : `${yard.jobs[0]!.label} · ${yard.jobs[0]!.status}${jobs.length > 1 ? ` · ${jobs.length - 1} queued` : ''}`;
      } else status = def.power > 0 ? `Supplying ${def.power} power` : def.storage > 0 ? `+${def.storage} storage` : def.drones > 0 ? `${def.drones} drone cradles` : 'Standing by';
      return { ...base, isMachine: false, recipe: null, status, working, progressPercent: 0, routes, route, routeNote };
    }
    const status = machineStatus(content, colony, b, power);
    const recipe = b.recipe === null ? null : content.recipes.get(b.recipe)!;
    let text: string;
    let percent = 0;
    switch (status) {
      case 'no-recipe':
        text = 'Idle: no recipe set';
        break;
      case 'unpowered':
        text = `Unpowered: needs ${-def.power} (colony: ${power.demand} asked, ${power.supply} supplied)`;
        break;
      case 'waiting-inputs':
        text = `Waiting for ${bagText(content, recipe!.inputs)}`;
        break;
      case 'output-blocked':
        text = 'Finished batch waiting: storage full';
        percent = 100;
        break;
      case 'running':
        percent = Math.floor((b.progress * 100) / batchTicks(content, b.recipe!));
        text = `Making ${recipe!.name.toLowerCase()} · ${percent}%`;
        break;
    }
    return { ...base, isMachine: true, recipe: b.recipe, status: text, working: status === 'running', progressPercent: percent };
  });

  const freeSockets = freeSocketsOf(site, colony);
  const buildOptions = [...content.buildings.values()].map((def): BuildOption => {
    const preview = previewBuild(content, state, colony, def.id);
    return { def: def.id, name: def.name, description: def.description, costText: preview.costText, blocked: preview.blocked, locked: licenceBlocker(state, def) !== null };
  });

  const shipSpace = shipStats(content, state).cargoCapacity - cargoUsed(state.cargo);
  let room = capacity - used;
  let unloadAll = 0;
  for (const units of Object.values(state.cargo)) {
    const n = Math.min(units, room - unloadAll);
    if (n > 0) unloadAll += n;
  }
  room = capacity - used;
  const ids = new Set([...Object.keys(colony.storage), ...Object.keys(state.cargo)]);
  const storage = [...ids].sort().map((id): ColonyStorageRow => {
    const inColony = colony.storage[id] ?? 0;
    const onShip = state.cargo[id] ?? 0;
    return { resource: id, name: content.resources.get(id)!.name, inColony, onShip, canUnload: Math.max(0, Math.min(onShip, room)), canLoad: Math.max(0, Math.min(inColony, shipSpace)) };
  });

  // Drones work their own colony's sector: its rocks and its station.
  const sector = content.sectors.get(sectorOfSite(content, colony.site))!;
  const station = sector.stations[0];
  const minable = [...new Set(rocksIn(content, state, sector.id).filter((a) => a.remaining > 0).map((a) => a.resource))].sort();
  const capacityDrones = droneCapacity(content, colony);
  const drones = colony.drones.map((d): DroneView => {
    const def = content.drones.get(d.def)!;
    const name = (id: string): string => content.resources.get(id)!.name.toLowerCase();
    const task = d.task;
    const what = task === null ? '' : name(task.resource);
    const stationName = station?.name ?? 'the station';
    let status: string;
    switch (d.status) {
      case 'idle': status = task === null ? 'Idle: give it a job' : 'Getting ready'; break;
      case 'outbound': status = task?.kind === 'sell' ? `Flying ${what} to ${stationName}` : `Flying to a ${what} rock`; break;
      case 'mining': status = `Mining ${what}`; break;
      case 'returning': status = 'Returning home'; break;
      case 'selling': status = `Selling at ${stationName}`; break;
      case 'waiting-storage': status = 'Waiting: colony storage is full'; break;
      case 'waiting-goods': status = `Waiting for ${minimumLoad(def)}+ ${what} in storage`; break;
      case 'no-rock': status = `Stopped: no ${what} rock left in the sector`; break;
    }
    const carried = Object.entries(d.cargo);
    const jobs: DroneView['jobs'] =
      def.role === 'miner'
        ? minable.map((r) => ({ label: `Mine ${name(r)}`, task: { kind: 'mine' as const, resource: r }, active: task?.kind === 'mine' && task.resource === r }))
        : station === undefined
          ? []
          : Object.keys(station.market).filter((r) => (colony.storage[r] ?? 0) > 0 || (task?.kind === 'sell' && task.resource === r) || content.resources.get(r)!.referencePrice >= 16).map((r) => ({ label: `Sell ${name(r)}`, task: { kind: 'sell' as const, resource: r, station: station.id }, active: task?.kind === 'sell' && task.resource === r }));
    const working = d.status === 'mining' || d.status === 'outbound' || d.status === 'returning' || d.status === 'selling';
    return { id: d.id, name: droneName(content, d.id, d.def), role: def.role, status, working, carrying: carried.length === 0 ? 'Empty' : carried.map(([r, n]) => `${n} ${name(r)}`).join(', '), jobs: [...jobs, { label: 'Stand down', task: null, active: task === null }] };
  });
  const droneOffers = [...content.drones.values()].map((def): DroneOffer => ({
    def: def.id, name: def.name, description: def.description, price: def.price,
    blocked: droneOfferBlocked(content, state, colony, def.id),
  }));

  const flow = colonyFlow(content, state, colony);
  const advice = colonyAdvice(content, state, colony, flow, storage);
  const index = state.colonies.findIndex((c) => c.id === colony.id);
  return {
    site: colony.site, colonyId: colony.id, sectorName: sector.name, claims: `Claim ${index + 1} of ${state.colonies.length} · licence ${state.colonies.length}/${state.claimSlots}`,
    drones, droneCapacity: capacityDrones, droneOffers, name: site.claimedName, powerSupply: power.supply, powerDemand: power.demand, storageUsed: used, storageCapacity: capacity, buildings, freeSockets, buildOptions, storage, unloadAllUnits: unloadAll, bottleneck: advice?.text ?? null, advice, flow: flowView(content, colony, flow), inReach: reach?.colony.id === colony.id,
  };
}

/** "Sell alloy plates at Freeport Exchange" / "Buy fuel cells at Dock Nine (keep 12)". */
function routeTitle(content: Content, order: TradeOrder): string {
  const station = [...content.sectors.values()].flatMap((x) => x.stations).find((x) => x.id === order.station)?.name ?? 'a station';
  const name = goodsName(content, order.resource);
  return order.kind === 'sell' ? `Sell ${name} at ${station}${order.keep > 0 ? ` (keep ${order.keep})` : ''}` : `Buy ${name} at ${station} (keep ${order.keep})`;
}

/** How many of a good a buy route keeps in storage: a dozen fuel cells (two hours of fusion), otherwise one shuttle load. */
function buyKeep(dockCargo: number, resource: string): number {
  return resource === FUEL_CELL ? 12 : dockCargo;
}

/**
 * The orders a trade dock can take here, each checked with the SetRoute command's own rule: sell what
 * the colony holds or makes, at each station in the system that buys it; buy fuel for its reactors and
 * inputs for its machines where they are sold (goods the colony consumes are not offered for sale). The
 * current order is listed first; "Stop" clears it. While the shuttle is out only the current order shows
 * (the command refuses a change until it is home; the dock's row says so once).
 */
function routeOptions(content: Content, colony: ColonyState, building: BuildingState): RouteOption[] {
  const def = content.buildings.get(building.def)!;
  const current = building.route?.order ?? null;
  if (building.route !== null && building.route.phase !== 'home') return [{ label: routeTitle(content, building.route.order), order: building.route.order, active: true, blocked: null }];
  const made = colony.buildings.flatMap((b) => (b.recipe === null ? [] : Object.keys(content.recipes.get(b.recipe)!.outputs)));
  const wanted = [
    ...colony.buildings.flatMap((b) => (b.recipe === null ? [] : Object.keys(content.recipes.get(b.recipe)!.inputs))),
    ...colony.buildings.flatMap((b) => { const f = content.buildings.get(b.def)!.fuel; return f === null ? [] : [f.resource]; }),
  ];
  const sellable = [...new Set([...Object.keys(colony.storage), ...made])].filter((r) => !wanted.includes(r)).sort();
  const buyable = [...new Set(wanted)].sort();
  const options: RouteOption[] = [];
  const add = (order: TradeOrder): void => {
    const active = current !== null && JSON.stringify(current) === JSON.stringify(order);
    if (options.some((o) => JSON.stringify(o.order) === JSON.stringify(order))) return;
    const blocked = routeBlocker(content, colony, building, order);
    options.push({ label: routeTitle(content, order), order, active, blocked });
  };
  if (current !== null) add(current);
  for (const { station } of dockStations(content, colony)) {
    for (const r of sellable) if (station.market[r]) add({ kind: 'sell', resource: r, station: station.id, keep: 0 });
    for (const r of buyable) if (station.market[r]) add({ kind: 'buy', resource: r, station: station.id, keep: buyKeep(def.trade!.cargo, r) });
  }
  if (current !== null) options.push({ label: 'Stop the route', order: null, active: false, blocked: null });
  return options;
}

/** Every claim, for the journal's Colonies page and the maps: where it is and how it is doing, in claim order. */
export interface ColonySummary {
  readonly site: string;
  readonly name: string;
  readonly sector: string;
  readonly sectorName: string;
  readonly here: boolean;
  readonly inReach: boolean;
  /** "Power 30/80 · storage 120/300 · 6 buildings · 2 drones". */
  readonly status: string;
  /** The colony's bottleneck line, or "Everything is running". */
  readonly advice: string;
  readonly ok: boolean;
}

export interface ColoniesView {
  /** "Claims 1/2": colonies held of the licence. */
  readonly claims: string;
  readonly colonies: readonly ColonySummary[];
  /** What raises the licence, when nothing is free. */
  readonly note: string | null;
}

export function selectColonies(content: Content, state: GameState): ColoniesView {
  const reach = colonyInReach(content, state);
  const colonies = state.colonies.map((c): ColonySummary => {
    const view = selectColony(content, state, c.site)!;
    const sector = sectorOfSite(content, c.site);
    return {
      site: c.site, name: view.name, sector, sectorName: content.sectors.get(sector)!.name, here: sector === state.sectorId, inReach: reach?.colony.id === c.id,
      status: `Power ${view.powerDemand}/${view.powerSupply} · storage ${view.storageUsed}/${view.storageCapacity} · ${view.buildings.length} building${view.buildings.length === 1 ? '' : 's'} · ${c.drones.length} drone${c.drones.length === 1 ? '' : 's'}`,
      advice: view.advice?.text ?? 'Everything is running.', ok: view.advice === null,
    };
  });
  const full = state.colonies.length >= state.claimSlots;
  return { claims: `Claims ${state.colonies.length}/${state.claimSlots}`, colonies, note: full ? (state.claimSlots === 1 ? 'Your claim licence covers one rock; a wider licence comes later in the campaign.' : `Your claim licence covers ${state.claimSlots} rocks.`) : null };
}

function droneName(content: Content, id: string, def: string): string {
  return `${content.drones.get(def)!.name} ${id.split('.').at(-1)}`;
}

/** The Build row's cost line and blocker for `defId`, from the Build command's own rule (buildBlocker) on the socket it would use. */
function previewBuild(content: Content, state: GameState, colony: ColonyState, defId: string): BuildRecommendation {
  const def = content.buildings.get(defId)!;
  const site = siteOf(content, colony);
  const socket = freeSocketsOf(site, colony)[0] ?? null;
  const cost = buildingCost(def, colony);
  const costText = cost.free ? 'Free (starter kit)' : [`${cost.credits} Cr`, ...(Object.keys(cost.materials).length ? [bagText(content, cost.materials)] : [])].join(' + ');
  const blocker = socket === null ? 'socket-occupied' : buildBlocker(site, colony, state.credits, def, socket);
  const licence = licenceBlocker(state, def);
  const blocked = licence !== null ? licence : blocker === null ? null : blocker === 'insufficient-credits' ? `Needs ${cost.credits} Cr` : blocker === 'insufficient-materials' ? `Needs ${bagText(content, cost.materials)} in storage` : 'No free socket';
  return { def: def.id, name: def.name, socket, costText, blocked };
}

function droneOfferBlocked(content: Content, state: GameState, colony: ColonyState, defId: string): string | null {
  const def = content.drones.get(defId)!;
  const blocker = droneBuyBlocker(content, state, colony, def);
  if (blocker === 'no-bay') return droneCapacity(content, colony) === 0 ? 'Build a drone bay first' : 'Every cradle is full: build another bay';
  if (blocker === 'insufficient-credits') return `Needs ${def.price} Cr`;
  return null;
}

/** "34", "8.6": per-minute rates for display. */
function rate(n: number): string {
  const r = Math.round(Math.abs(n) * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

const lower = (content: Content, resource: string): string => content.resources.get(resource)!.name.toLowerCase();
const article = (word: string): string => (/^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`);

/**
 * The colony's real current bottleneck and its fix. Order: the starter kit,
 * full storage that something is waiting on, then machines in build order (no
 * recipe, power, inputs), then drones. A recommended building is previewed with the Build command's rules
 * and is never bought here: the player confirms on its Build row.
 */
function colonyAdvice(content: Content, state: GameState, colony: ColonyState, flow: ColonyFlow, storageRows: readonly ColonyStorageRow[]): ColonyAdvice | null {
  const power = powerReport(content, colony);
  const capacity = storageCapacity(content, colony);
  const used = storageUsed(colony);
  const where = sectorOfSite(content, colony.site);
  const site = siteOf(content, colony);
  const rocks = rocksIn(content, state, where);
  const defs = [...content.buildings.values()];

  const recommend = (defId: string, why: string): { suffix: string; build: BuildRecommendation } => {
    const build = previewBuild(content, state, colony, defId);
    return { build, suffix: `${why}${build.blocked === null ? '' : ` — ${build.blocked.charAt(0).toLowerCase()}${build.blocked.slice(1)}`}` };
  };
  const buildAdvice = (code: AdviceCode, problem: string, defId: string, why: string, tail = ''): ColonyAdvice => {
    const r = recommend(defId, why);
    return { code, text: `${problem}: ${r.suffix}${tail}.`, target: { kind: 'build', def: defId }, targetLabel: `Show ${r.build.name.toLowerCase()}`, build: r.build };
  };

  const storageFull = (): ColonyAdvice => {
    const depot = defs.filter((d) => d.storage > 0).sort((a, b) => a.cost.credits - b.cost.credits || a.id.localeCompare(b.id))[0];
    const problem = `Storage is full (${used}/${capacity})`;
    if (!depot) return { code: 'storage-full', text: `${problem}: haul goods out or load them onto your ship.`, target: null, targetLabel: null, build: null };
    const cost = previewBuild(content, state, colony, depot.id).costText;
    return buildAdvice('storage-full', problem, depot.id, `build ${article(depot.name.toLowerCase())} (+${depot.storage} storage, ${cost})`, ' or haul goods out');
  };

  /** How to get `resource` into storage, best option first. */
  const supply = (code: AdviceCode, problem: string, resource: string): ColonyAdvice => {
    const name = lower(content, resource);
    const row = storageRows.find((r) => r.resource === resource);
    if (used >= capacity) return storageFull();
    if (row && row.onShip > 0) {
      return { code, text: `${problem}: unload ${row.canUnload} ${name} from your ship.`, target: { kind: 'storage', resource }, targetLabel: `Show ${name}`, build: null };
    }
    const minable = content.resources.get(resource)!.kind === 'raw' && nearestRock({ asteroids: rocks }, resource, site.x, site.y) !== null;
    if (!minable) return { code, text: `${problem}: bring ${name} here and unload it.`, target: null, targetLabel: null, build: null };
    // A miner on no job first, then one mining something else (AssignDrone needs the ore in the current sector).
    const spareMiners = colony.drones.filter((d) => content.drones.get(d.def)!.role === 'miner' && !(d.task?.kind === 'mine' && d.task.resource === resource) && rocks.some((a) => a.resource === resource && a.remaining > 0));
    const idleMiner = spareMiners.find((d) => d.task === null) ?? spareMiners[0];
    if (idleMiner) return { code, text: `${problem}: set ${droneName(content, idleMiner.id, idleMiner.def)} to mine ${name}.`, target: { kind: 'drone', id: idleMiner.id }, targetLabel: `Show ${droneName(content, idleMiner.id, idleMiner.def).toLowerCase()}`, build: null };
    const miner = [...content.drones.values()].find((d) => d.role === 'miner');
    if (miner && droneBuyBlocker(content, state, colony, miner) !== 'no-bay') {
      const blocked = droneOfferBlocked(content, state, colony, miner.id);
      const each = rate(minerRatePerMinute(content, state, miner.id, resource, null, colony));
      return { code, text: `${problem}: buy ${article(miner.name.toLowerCase())} (${miner.price.toLocaleString('en-US')} Cr, about ${each} ${name}/min)${blocked ? ` — ${blocked.charAt(0).toLowerCase()}${blocked.slice(1)},` : ''} or mine ${name} yourself and unload it.`, target: { kind: 'drone-offer', def: miner.id }, targetLabel: `Show ${miner.name.toLowerCase()}`, build: null };
    }
    const bay = defs.filter((d) => d.drones > 0).sort((a, b) => a.cost.credits - b.cost.credits || a.id.localeCompare(b.id))[0];
    if (miner && bay) return buildAdvice(code, problem, bay.id, `build ${article(bay.name.toLowerCase())} (${previewBuild(content, state, colony, bay.id).costText}) for ${article(miner.name.toLowerCase())}`, `, or mine ${name} yourself and unload it`);
    return { code, text: `${problem}: mine ${name} yourself and unload it here.`, target: null, targetLabel: null, build: null };
  };

  /** How to get fuel into storage for a reactor: unload it, let a buy route bring it, set a dock to buy it, or bring it. */
  const fuelAdvice = (code: AdviceCode, problem: string, fuel: string, fallback: AdviceTarget, fallbackLabel: string): ColonyAdvice => {
    const name = lower(content, fuel);
    const row = storageRows.find((r) => r.resource === fuel);
    if (row && row.canUnload > 0) return { code, text: `${problem}: unload ${row.canUnload} ${name}s from your ship.`, target: { kind: 'storage', resource: fuel }, targetLabel: `Show ${name}s`, build: null };
    const docks = colony.buildings.filter((b) => content.buildings.get(b.def)!.trade !== null);
    const buying = docks.find((b) => b.route?.order.kind === 'buy' && b.route.order.resource === fuel);
    if (buying) return { code, text: `${problem}: your trade dock is bringing ${name}s (${dockStatus(content, state, colony, buying).toLowerCase()}).`, target: { kind: 'building', id: buying.id }, targetLabel: 'Show trade dock', build: null };
    const idle = docks.find((b) => b.route === null || b.route.phase === 'home');
    if (idle) return { code, text: `${problem}: set the trade dock to buy ${name}s, or bring some and unload them.`, target: { kind: 'building', id: idle.id }, targetLabel: 'Show trade dock', build: null };
    const seller = dockStations(content, colony).find((x) => x.station.market[fuel])?.station ?? [...content.sectors.values()].flatMap((x) => x.stations).find((st) => st.market[fuel]);
    return { code, text: `${problem}: bring ${name}s here and unload them${seller ? ` (${seller.name} sells them)` : ''}.`, target: fallback, targetLabel: fallbackLabel, build: null };
  };

  /** A power deficit: a dark reactor is named first (its fuel is the fix), else the cheapest source that covers it. */
  const powerAdvice = (target: AdviceTarget, label: string): ColonyAdvice => {
    const problem = `Power deficit: ${power.demand} needed, ${power.supply} supplied`;
    const dark = colony.buildings.find((b) => content.buildings.get(b.def)!.fuel !== null && !power.lit.has(b.id));
    if (dark) {
      const def = content.buildings.get(dark.def)!;
      return fuelAdvice('out-of-fuel', `${problem}: the ${def.name.toLowerCase()} is dark, out of ${lower(content, def.fuel!.resource)}s`, def.fuel!.resource, { kind: 'building', id: dark.id }, `Show ${def.name.toLowerCase()}`);
    }
    const deficit = power.demand - power.supply;
    const sources = defs.filter((d) => d.power > 0 && licenceBlocker(state, d) === null);
    const source = sources.filter((d) => d.power >= deficit).sort((a, z) => a.cost.credits - z.cost.credits || a.id.localeCompare(z.id))[0] ?? sources.sort((a, z) => z.power - a.power)[0];
    if (!source) return { code: 'power-deficit', text: `${problem}: stop a machine's recipe to free power.`, target, targetLabel: label, build: null };
    return buildAdvice('power-deficit', problem, source.id, `build ${article(source.name.toLowerCase())} (+${source.power} power, ${previewBuild(content, state, colony, source.id).costText})`);
  };

  // 1. Unplaced starter kit, or nothing at all.
  const granted = Object.keys(colony.grants)[0];
  if (granted !== undefined) {
    const build = previewBuild(content, state, colony, granted);
    return { code: 'starter-kit', text: `Your starter kit still holds ${article(build.name.toLowerCase())}: place it on a free socket.`, target: { kind: 'build', def: granted }, targetLabel: `Show ${build.name.toLowerCase()}`, build };
  }
  if (colony.buildings.length === 0) {
    const machine = defs.filter((d) => d.machine !== null).sort((a, b) => a.cost.credits - b.cost.credits || a.id.localeCompare(b.id))[0];
    if (!machine) return { code: 'nothing-built', text: 'Nothing is built yet: place a building on a free socket.', target: null, targetLabel: null, build: null };
    return buildAdvice('nothing-built', 'Nothing is built yet', machine.id, `build ${article(machine.name.toLowerCase())} (${previewBuild(content, state, colony, machine.id).costText}) to make something`);
  }

  // 2. Full storage stops everything that puts goods into it, so it comes before any one machine.
  const waitingOnRoom = colony.drones.some((d) => d.status === 'waiting-storage' || (d.task?.kind === 'mine' && content.drones.get(d.def)!.role === 'miner')) || flow.machines.some((m) => m.status === 'output-blocked');
  if (used >= capacity && waitingOnRoom) return storageFull();

  // 3. Machines, in build order.
  for (const m of flow.machines) {
    const b = colony.buildings.find((x) => x.id === m.building)!;
    const def = content.buildings.get(b.def)!;
    const target: AdviceTarget = { kind: 'building', id: b.id };
    const label = `Show ${def.name.toLowerCase()}`;
    switch (m.status) {
      case 'no-recipe': {
        // Suggest the recipe whose inputs are most on hand (colony plus ship).
        const have = (r: string): number => (colony.storage[r] ?? 0) + (state.cargo[r] ?? 0);
        const options = [...content.recipes.values()].filter((r) => r.machine === def.machine);
        const best = options.map((r) => ({ r, cover: Math.min(...Object.entries(r.inputs).map(([id, n]) => have(id) / n)) })).sort((a, z) => z.cover - a.cover)[0];
        return { code: 'no-recipe', text: `${def.name} has no recipe: ${best ? `set it to make ${best.r.name.toLowerCase()}` : 'pick what it should make'}.`, target, targetLabel: label, build: null };
      }
      case 'unpowered':
        return powerAdvice(target, label);
      case 'waiting-inputs': {
        const recipe = content.recipes.get(b.recipe!)!;
        const resource = m.limitedBy;
        if (resource === null) break; // Inputs arrive as fast as it uses them: it is only between deliveries.
        const name = lower(content, resource);
        if (m.pace === 0) return supply('missing-input', `${def.name} is out of ${name}`, resource);
        const need = recipe.inputs[resource]! * m.batchesPerMinute;
        return supply('short-input', `${def.name} runs at ${Math.round(m.pace * 100)}%: ${name} arrives at ${rate(need * m.pace)}/min, it can use ${rate(need)}/min`, resource);
      }
      case 'output-blocked':
        return storageFull();
      case 'running':
        break;
    }
  }

  // 3b. Guns, shield projectors and docks that ask for power and get none; docks with no order.
  for (const b of colony.buildings) {
    const def = content.buildings.get(b.def)!;
    if (def.machine !== null) continue;
    const target: AdviceTarget = { kind: 'building', id: b.id };
    const label = `Show ${def.name.toLowerCase()}`;
    if (wantsPower(def, b, content) && !power.powered.has(b.id)) return powerAdvice(target, label);
  }
  for (const b of colony.buildings) {
    const def = content.buildings.get(b.def)!;
    const target: AdviceTarget = { kind: 'building', id: b.id };
    const label = `Show ${def.name.toLowerCase()}`;
    if (def.trade !== null && b.route === null) return { code: 'no-route', text: `${def.name} has no route: give it something to sell or buy.`, target, targetLabel: label, build: null };
  }

  // 4. Drones that cannot work.
  for (const d of colony.drones) {
    const def = content.drones.get(d.def)!;
    const name = droneName(content, d.id, d.def);
    const target: AdviceTarget = { kind: 'drone', id: d.id };
    const label = `Show ${name.toLowerCase()}`;
    if (d.task !== null && d.status === 'waiting-storage') return storageFull();
    const minable = [...new Set(rocks.map((a) => a.resource))].sort().filter((r) => nearestRock({ asteroids: rocks }, r, site.x, site.y) !== null);
    const wanted = colony.buildings.flatMap((b) => (b.recipe === null ? [] : Object.keys(content.recipes.get(b.recipe)!.inputs)));
    const pickOre = (exclude: string | null): string | undefined => minable.filter((r) => r !== exclude).sort((a, z) => Number(wanted.includes(z)) - Number(wanted.includes(a)))[0];
    if (d.task?.kind === 'mine' && d.status === 'no-rock') {
      const other = pickOre(d.task.resource);
      return { code: 'drone-no-rock', text: `${name} has no ${lower(content, d.task.resource)} rock left in the sector: ${other ? `set it to mine ${lower(content, other)}` : 'stand it down'}.`, target, targetLabel: label, build: null };
    }
    if (d.task === null) {
      if (def.role === 'miner') {
        const ore = pickOre(null);
        return { code: 'drone-no-job', text: `${name} has no job: ${ore ? `set it to mine ${lower(content, ore)}` : 'no rock to mine in this sector'}.`, target, targetLabel: label, build: null };
      }
      const station = content.sectors.get(where)!.stations[0];
      const goods = station ? Object.keys(station.market).filter((r) => (colony.storage[r] ?? 0) > 0).sort((a, z) => (colony.storage[z] ?? 0) - (colony.storage[a] ?? 0) || a.localeCompare(z))[0] : undefined;
      return { code: 'drone-no-job', text: `${name} has no job: ${goods ? `set it to sell ${lower(content, goods)}` : 'give it goods to sell'}.`, target, targetLabel: label, build: null };
    }
  }

  // 5. A reactor on its last load with none in storage: warn before it goes dark.
  for (const b of colony.buildings) {
    const def = content.buildings.get(b.def)!;
    if (def.fuel === null || !power.lit.has(b.id) || b.reserved === null || (colony.storage[def.fuel.resource] ?? 0) >= def.fuel.units) continue;
    const minutes = Math.max(1, Math.ceil((burnTicks(def) - b.progress) / (60 * SIM_HZ)));
    return fuelAdvice('low-fuel', `${def.name}: its last ${lower(content, def.fuel.resource)} burns out in about ${minutes} min and storage has none`, def.fuel.resource, { kind: 'building', id: b.id }, `Show ${def.name.toLowerCase()}`);
  }
  return null;
}

function flowView(content: Content, colony: ColonyState, flow: ColonyFlow): ColonyFlowView {
  const power = powerReport(content, colony);
  const capacity = storageCapacity(content, colony);
  const used = storageUsed(colony);
  const sourceName = (e: ColonyFlow['entries'][number]): string => {
    if (e.source.kind === 'building') return content.buildings.get(colony.buildings.find((b) => b.id === e.source.id)!.def)!.name;
    const d = colony.drones.find((x) => x.id === e.source.id)!;
    return content.drones.get(d.def)!.name.toLowerCase();
  };
  const group = (list: ColonyFlow['entries']): string => {
    const counts = new Map<string, number>();
    for (const e of list) counts.set(sourceName(e), (counts.get(sourceName(e)) ?? 0) + 1);
    return [...counts].map(([n, c]) => (c === 1 ? n : `${c} ${n}s`)).join(', ');
  };
  const ids = new Set([...Object.keys(colony.storage), ...flow.entries.map((e) => e.resource)]);
  const rows = [...ids].sort().map((id): ColonyFlowRow => {
    const ins = flow.entries.filter((e) => e.resource === id && e.perMinute > 0);
    const outs = flow.entries.filter((e) => e.resource === id && e.perMinute < 0);
    const inPerMinute = ins.reduce((n, e) => n + e.perMinute, 0);
    const outPerMinute = outs.reduce((n, e) => n - e.perMinute, 0);
    const netPerMinute = inPerMinute - outPerMinute;
    const stored = colony.storage[id] ?? 0;
    const parts: string[] = [];
    if (ins.length > 0) parts.push(`In +${rate(inPerMinute)}/min from ${group(ins)}`);
    if (outs.length > 0) parts.push(`out −${rate(outPerMinute)}/min to ${group(outs)}`);
    const text = parts.length === 0 ? 'No flow' : `${parts.join(' · ').replace(/^out/, 'Out')} · net ${netPerMinute >= 0.05 ? '+' : netPerMinute <= -0.05 ? '−' : '±'}${rate(netPerMinute)}/min`;
    const note = netPerMinute <= -0.05 && stored > 0 ? `Runs out in about ${Math.max(1, Math.ceil(stored / -netPerMinute))} min` : null;
    return { resource: id, name: content.resources.get(id)!.name, inPerMinute, outPerMinute, netPerMinute, stored, text, note };
  });
  const net = flow.storageNetPerMinute;
  const minutesToFull = net >= 0.05 && used < capacity ? Math.max(1, Math.ceil((capacity - used) / net)) : null;
  const trend = used >= capacity ? 'full' : minutesToFull !== null ? `filling +${rate(net)}/min, full in about ${minutesToFull} min` : net <= -0.05 ? `emptying −${rate(net)}/min` : 'steady';
  const powerText = power.demand > power.supply ? `Power deficit: ${power.demand} needed, ${power.supply} supplied` : `Power: ${power.demand} in use of ${power.supply} (${power.supply - power.demand} spare)`;
  return { rows, power: powerText, storage: `Storage: ${used}/${capacity} used · ${trend}`, storageNetPerMinute: net, minutesToFull };
}

export interface OwnedShipView {
  readonly id: string;
  readonly name: string;
  readonly hull: string;
  readonly hullName: string;
  readonly manufacturer: string;
  readonly active: boolean;
  readonly summary: string;
  readonly condition: string;
  /** Why it cannot be flown right now, or null. */
  readonly blocked: string | null;
  /** What the station's broker pays for it (hull and spot refund, `saleOffer`), or null if it cannot be sold here. */
  readonly brokerOffer: number | null;
  /** The part of that offer refunding its extra spots' yard fees, or null when it has none or cannot be sold here (M6-HARDPOINTS-03). */
  readonly spotRefund: { readonly credits: number; readonly spots: number; readonly line: string } | null;
  /** Fleet: null for the ship you fly. */
  readonly fleet: FleetShipView | null;
}

export interface JobOption {
  readonly order: FleetOrder;
  readonly title: string;
  /** Rate, trip time and expected take. */
  readonly details: string;
  readonly risk: string;
  readonly creditsPerMinute: number;
  readonly blocked: string | null;
}

export interface FleetShipView {
  readonly captain: boolean;
  readonly captainFee: number;
  readonly commandCost: number;
  /** "Mining ferrite ore in Shale Belt · returning 40%", or null when idle. */
  readonly status: string | null;
  readonly recalled: boolean;
  readonly options: readonly JobOption[];
}

export interface HullOffer {
  readonly hull: string;
  readonly role: HullRole;
  readonly className: string;
  readonly name: string;
  readonly manufacturer: string;
  readonly description: string;
  readonly summary: string;
  readonly price: number;
  readonly blocked: string | null;
}

export interface HangarView {
  readonly owned: readonly OwnedShipView[];
  readonly forSale: readonly HullOffer[];
  readonly priceNote: string | null;
  readonly commandPoints: { readonly used: number; readonly total: number };
}

const CLASS_NAMES = { S: 'Small', M: 'Medium', H: 'Heavy', C: 'Capital' } as const;

/**
 * The Hangar's sale line for a ship with opened extra spots (M6-HARDPOINTS-03; words in
 * narrative/passes/2026-12-05-hardpoint-counts.md): "Includes half the yard fee for 1 extra spot (850 Cr)".
 */
export function spotRefundLine(refund: { readonly credits: number; readonly spots: number }, resalePermille: number): string {
  const share = resalePermille === 500 ? 'half' : resalePermille === 1000 ? 'all' : `${resalePermille / 10}% of`;
  const what = refund.spots === 1 ? 'the yard fee for 1 extra spot' : `the yard fees for ${refund.spots} extra spots`;
  return `Includes ${share} ${what} (${refund.credits.toLocaleString('en-US')}\u00a0Cr)`;
}

function hullSummary(content: Content, hullId: string): string {
  const h = content.hulls.get(hullId)!;
  const count = (t: string): number => h.slots.filter((s) => s.type === t).length;
  const own = ownRuleWords(content, hullId);
  return `Hull ${h.base.hull} · Arcshell ${h.base.shield} · Speed ${h.base.speed} · Cargo ${h.base.cargo} · Power ${h.base.power} · Slots: ${count('mining')} mining, ${count('weapon')} weapon, ${count('utility')} utility${h.strafe === null ? '' : ' · Side thrusters (STRAFE)'}${own === null ? '' : ` · ${own.short}`}`;
}

export function selectHangar(content: Content, state: GameState): HangarView | null {
  const station = sectorOf(content, state).stations.find((s) => s.id === state.dockedAt);
  if (!station) return null;
  const used = cargoUsed(state.cargo);
  const activeStats = shipStats(content, state);
  const owned: OwnedShipView[] = [
    {
      id: state.activeShipId, name: state.shipName, hull: state.hullId, hullName: content.hulls.get(state.hullId)!.name, manufacturer: content.hulls.get(state.hullId)!.manufacturer, active: true,
      summary: hullSummary(content, state.hullId), condition: `Hull ${Math.ceil(state.combat.hull / 1000)}/${activeStats.hullMax}`, blocked: null, brokerOffer: null, spotRefund: null, fleet: null,
    },
    ...state.hangar.map((sh): OwnedShipView => {
      const st = evaluateFit(content, sh.hullId, Object.values(sh.fit).map((i) => state.modules[i]!), Object.keys(sh.fit), sh.openedSpots);
      const h = content.hulls.get(sh.hullId)!;
      const blocked = sh.station !== station.id ? 'Parked at another station' : sh.job !== null ? 'Out on a job: recall it to fly it' : used > st.cargoCapacity ? `Hold too small for your cargo (${st.cargoCapacity})` : null;
      const fitted = Object.values(sh.fit).map((i) => content.modules.get(state.modules[i]!)!.name);
      // The broker's offer is the SellShip command's own (`saleOffer`): the hull plus half its spot fees back.
      const sale = sh.station === station.id && sh.job === null ? saleOffer(content, station.brokerPercent, sh) : null;
      return { id: sh.id, name: sh.name, hull: sh.hullId, hullName: h.name, manufacturer: h.manufacturer, active: false, summary: hullSummary(content, sh.hullId), condition: `Hull ${Math.ceil(sh.hull / 1000)}/${st.hullMax} · ${fitted.length ? fitted.join(', ') : 'nothing fitted'}`, blocked, brokerOffer: sale?.credits ?? null, spotRefund: sale !== null && sale.spots.spots > 0 ? { ...sale.spots, line: spotRefundLine(sale.spots, content.shipyard.extraSpots?.resalePermille ?? 0) } : null, fleet: fleetView(content, state, sh) };
    }),
  ];
  const order = { common: 0, industrial: 1, raider: 2, military: 3 } as const;
  // Within a role: buyable ships by price, then locked ones.
  const locked = (id: string): number => (content.hulls.get(id)!.acquisition.kind === 'shop' ? 0 : 1);
  const forSale = [...station.hangar].sort((a, b) => order[content.hulls.get(a)!.role] - order[content.hulls.get(b)!.role] || locked(a) - locked(b) || content.hulls.get(a)!.price - content.hulls.get(b)!.price).map((id): HullOffer => {
    const h = content.hulls.get(id)!;
    const price = hullPrice(content, state, station, id);
    const blocked = h.acquisition.kind === 'capture' ? `Capture only: ${h.acquisition.how}` : h.acquisition.kind !== 'shop' ? `Not for sale: ${h.acquisition.how}` : restrictedBlocker(content, state, station, id) ?? (state.hangar.length + 1 >= 6 ? 'Your hangar is full' : price > state.credits ? `Needs ${price.toLocaleString('en-US')} Cr` : null);
    return { hull: id, role: h.role, className: CLASS_NAMES[h.class], name: h.name, manufacturer: h.manufacturer, description: h.description, summary: hullSummary(content, id), price, blocked };
  });
  return { owned, forSale, priceNote: priceNote(content, state, station), commandPoints: { used: commandUsed(content, state), total: commandPoints(content, state) } };
}

export function factionName(content: Content, id: string): string {
  return content.factions.get(id)?.name ?? id;
}

/** The price line shown in station tabs when standing moves prices; null at neutral. */
function priceNote(content: Content, state: GameState, station: StationDef): string | null {
  const change = priceChangePercent(state, station);
  if (change === 0) return null;
  return `${factionName(content, station.faction)}: ${BAND_NAMES[bandOf(state.reputation[station.faction] ?? 0)]} · prices ${change > 0 ? '+' : ''}${change}%`;
}

function stationName(content: Content, id: string): string {
  return [...content.sectors.values()].flatMap((x) => x.stations).find((x) => x.id === id)?.name ?? 'the station';
}

/** Where a prize taken here is parked (the same rule as capture and surrender). */
function homeStationName(content: Content, state: GameState): string {
  return homeStation(content, sectorOf(content, state)).station.name;
}

export interface ContractView {
  readonly id: string;
  readonly title: string;
  readonly brief: string;
  readonly reward: number;
  readonly rewardText: string;
  /** Where it stands, e.g. "12/40 copper ore in the hold". */
  readonly progress: string;
  /** Why it cannot be handed in now; null when it can. Offers: why it cannot be accepted. */
  readonly blocked: string | null;
  /** The slip on the board (M6-UI-STATION): what sort of work, where, the job in a few words, and the good it wants. */
  readonly kind: 'deliver' | 'bounty' | 'survey';
  readonly place: string;
  readonly headline: string;
  readonly resource: string | null;
  /** How far along, 0..1. */
  readonly share: number;
  /** Whose board it came from (the stamp's house words). */
  readonly faction: string;
}

export interface ContractsView {
  readonly station: string;
  readonly faction: string;
  readonly standing: number;
  readonly band: string;
  /** The owners hail you in their language: tokens, and the translation your fluency allows. */
  readonly hail: Translation | null;
  /** Favour clauses on these jobs: what they add at your fluency, in words. */
  readonly clause: string | null;
  /** A phrasebook for sale here. */
  readonly phrasebook: { readonly name: string; readonly price: number; readonly teaches: string; readonly blocked: string | null } | null;
  /** Why the owners will not hire you, or null. */
  readonly refusal: string | null;
  /** Restitution to bring standing back to neutral, when it is restricted or hostile. */
  readonly amends: number | null;
  readonly offers: readonly ContractView[];
  readonly accepted: readonly ContractView[];
}

function clauseNote(content: Content, state: GameState, station: StationDef): string | null {
  if (station.language === null) return null;
  const lang = content.languages.get(station.language)!;
  const bonus = clauseBonusPermille(content, state, station);
  return bonus > 0 ? `Favour clause in ${lang.name}: +${bonus / 10}% on every job here (${fluencyName(content, fluencyOf(content, state, station.language))})` : `These jobs carry a favour clause in ${lang.name} you cannot read yet: learn ${content.fluency[1]!.phrases} phrases`;
}

function contractView(content: Content, state: GameState, c: ContractState, offer: boolean): ContractView {
  const template = content.contractTemplates.get(c.template)!;
  const t = c.terms;
  const sector = t.kind === 'deliver' ? '' : content.sectors.get(t.sector)!.name;
  const landmark = t.kind === 'survey' ? (content.sectors.get(t.sector)!.landmarks.find((l) => l.id === t.landmark)?.name ?? '') : '';
  const resource = t.kind === 'deliver' ? content.resources.get(t.resource)!.name.toLowerCase() : '';
  const brief = template.brief
    .replaceAll('{resource}', resource)
    .replaceAll('{units}', t.kind === 'deliver' ? String(t.units) : '')
    .replaceAll('{count}', t.kind === 'bounty' ? String(t.count) : '')
    .replaceAll('{station}', stationName(content, c.station))
    .replaceAll('{sector}', sector)
    .replaceAll('{landmark}', landmark);
  const progress =
    t.kind === 'deliver' ? `${Math.min(t.units, state.cargo[t.resource] ?? 0)}/${t.units} ${resource} in the hold`
    : t.kind === 'bounty' ? `${c.progress}/${t.count} raiders in ${sector}`
    : state.flags[`seen.${t.landmark}`] ? `${landmark} charted` : `${landmark} not charted yet`;
  const station = [...content.sectors.values()].flatMap((x) => x.stations).find((x) => x.id === c.station)!;
  const blocked = offer ? (contractRefusal(content, state, station) ?? (state.contracts.accepted.length >= MAX_ACCEPTED ? `You hold ${MAX_ACCEPTED} contracts already` : null)) : completionBlocker(content, state, c);
  const bonus = Math.floor((c.reward * clauseBonusPermille(content, state, station)) / 1000);
  const pay = bonus > 0 ? `${(c.reward + bonus).toLocaleString('en-US')} Cr (incl. +${bonus} clause)` : `${c.reward.toLocaleString('en-US')} Cr`;
  const headline = t.kind === 'deliver' ? `${t.units} ${resource}` : t.kind === 'bounty' ? `${template.name}: ${t.count} ${t.count === 1 ? 'ship' : 'ships'}` : `Chart ${landmark}`;
  const share = t.kind === 'deliver' ? Math.min(1, (state.cargo[t.resource] ?? 0) / t.units) : t.kind === 'bounty' ? Math.min(1, c.progress / t.count) : state.flags[`seen.${t.landmark}`] ? 1 : 0;
  return { id: c.id, title: template.name, brief, reward: c.reward + bonus, rewardText: `${pay} · +${c.reputation} ${factionName(content, stationFaction(content, c.station))}`, progress, blocked, kind: t.kind, place: t.kind === 'deliver' ? stationName(content, c.station) : sector, headline, resource: t.kind === 'deliver' ? t.resource : null, share, faction: stationFaction(content, c.station) };
}

function stationFaction(content: Content, id: string): string {
  return [...content.sectors.values()].flatMap((x) => x.stations).find((x) => x.id === id)?.faction ?? 'faction.unknown';
}

export function selectContracts(content: Content, state: GameState): ContractsView | null {
  const station = dockedBoardStation(content, state);
  if (!station) return null;
  const board = state.contracts.boards[station.id];
  return {
    station: station.name,
    faction: factionName(content, station.faction),
    standing: state.reputation[station.faction] ?? 0,
    band: BAND_NAMES[bandOf(state.reputation[station.faction] ?? 0)],
    hail: station.hail ? translate(content, state, station.hail) : null,
    clause: clauseNote(content, state, station),
    phrasebook: station.phrasebook
      ? (() => {
          const book = station.phrasebook;
          const lang = content.languages.get(book.language)!;
          const known = knownPhrases(state, book.language);
          const fresh = book.phrases.filter((p) => !known.includes(p));
          const teaches = `${lang.name}: ${book.phrases.map((p) => lang.phrases.find((x) => x.id === p)!.category).join(', ')}`;
          return { name: book.name, price: book.price, teaches, blocked: fresh.length === 0 ? 'You know all of it' : book.price > state.credits ? `Needs ${book.price} Cr` : null };
        })()
      : null,
    refusal: contractRefusal(content, state, station),
    amends: restitutionCost(state, station),
    offers: (board?.offers ?? []).map((c) => contractView(content, state, c, true)),
    accepted: state.contracts.accepted.map((c) => contractView(content, state, c, false)),
  };
}

/** The HUD line for the first accepted contract, or '' with none. */
export function contractObjective(content: Content, state: GameState): string {
  const c = state.contracts.accepted[0];
  if (!c) return '';
  const v = contractView(content, state, c, false);
  return v.blocked === null || v.blocked === 'Hand in at the station that issued it' ? `${v.title}: done · hand in at ${stationName(content, c.station)}` : `${v.title}: ${v.progress}`;
}

export interface StandingView {
  readonly faction: string;
  readonly name: string;
  readonly standing: number;
  readonly band: Band;
  readonly bandName: string;
  readonly agenda: string;
  /** What this standing does right now, in plain words. */
  readonly effects: readonly string[];
  /** The next threshold and what happens there, e.g. "At +25: Trusted, prices -5%". */
  readonly next: string | null;
}

const STATION_EFFECTS: Readonly<Record<Band, string>> = {
  hostile: 'Prices +25% at their stations; they offer you no work',
  restricted: 'Prices +10% at their stations',
  neutral: 'Standard prices at their stations',
  trusted: 'Prices -5% at their stations; one more job on their boards',
  allied: 'Prices -10% at their stations; one more job on their boards',
};

/**
 * Factions the player has dealt with, or that run stations or raid in the
 * current system: their standing, band and what it does. Minor crews are
 * listed after the ten.
 */
export function selectStandings(content: Content, state: GameState): StandingView[] {
  const system = sectorOf(content, state).system;
  const local = content.systems.get(system)?.sectors.map((x) => content.sectors.get(x.sector)!) ?? [sectorOf(content, state)];
  const owners = new Set([...content.sectors.values()].flatMap((s) => s.stations.map((st) => st.faction)));
  const raiders = new Set([...content.sectors.values()].flatMap((s) => (s.threat?.enemies ?? []).map((e) => content.enemies.get(e)!.faction)));
  const present = new Set([...local.flatMap((s) => s.stations.map((st) => st.faction)), ...local.flatMap((s) => (s.threat?.enemies ?? []).map((e) => content.enemies.get(e)!.faction))]);
  const known = [...content.factions.values()].filter((f) => present.has(f.id) || (state.reputation[f.id] ?? 0) !== 0);
  known.sort((a, b) => Number(a.minor) - Number(b.minor) || a.name.localeCompare(b.name));
  return known.map((f) => {
    const standing = state.reputation[f.id] ?? 0;
    const band = bandOf(standing);
    const effects: string[] = [];
    if (owners.has(f.id)) effects.push(STATION_EFFECTS[band]);
    if (raiders.has(f.id)) effects.push(band === 'hostile' ? 'Their raiders hunt you: raids come a quarter sooner' : 'Raids at the usual rate');
    if (effects.length === 0) effects.push('No dealings in reach yet');
    let next: string | null = null;
    if (owners.has(f.id) && band === 'neutral') next = 'At +25: Trusted, prices -5%. At -25: Restricted, prices +10%';
    else if (raiders.has(f.id) && (band === 'neutral' || band === 'restricted')) next = 'At -60: Hostile, their raiders hunt you';
    else if (owners.has(f.id) && band === 'restricted') next = 'At -60: Hostile, no work offered. Make amends at their station';
    return { faction: f.id, name: f.name, standing, band, bandName: BAND_NAMES[band], agenda: f.agenda, effects, next };
  });
}

const minutes = (ticks: number): string => {
  const sec = Math.round(ticks / SIM_HZ);
  return sec >= 60 ? `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, '0')}s` : `${sec}s`;
};

function orderTitle(content: Content, state: GameState, order: FleetOrder): string {
  const res = content.resources.get(order.resource)!.name.toLowerCase();
  if (order.kind === 'mine') return `Mine ${res} in ${content.sectors.get(order.sector)!.name}`;
  if (order.kind === 'trade') return `Trade ${res} to ${stationOf(content, order.to)?.station.name ?? 'another station'}`;
  const site = [...content.sectors.values()].flatMap((x) => x.claimSites).find((c) => c.id === order.site);
  // With one claim it is simply "your colony"; with several, the rock is named.
  return `Haul ${res} from ${state.colonies.length > 1 && site ? site.claimedName : 'your colony'}`;
}

/** Remote jobs a parked ship could take, with the same plan the command checks. */
function fleetView(content: Content, state: GameState, ship: StoredShip): FleetShipView {
  const captain = hasCaptain(state, ship.id);
  let status: string | null = null;
  if (ship.job) {
    const plan = planJob(content, state, ship, ship.job.order);
    const total = { outbound: plan.outTicks, working: plan.workTicks, returning: plan.backTicks, unloading: plan.unloadTicks }[ship.job.phase];
    const pct = total > 0 ? Math.min(99, Math.floor((ship.job.ticks * 100) / total)) : 0;
    // A trade loop names its legs; a captain waiting at home for a margin says why.
    const tradeLeg = ship.job.order.kind === 'trade' ? { working: plan.blocked !== null ? `waiting at home: ${plan.blocked.charAt(0).toLowerCase()}${plan.blocked.slice(1)}` : 'buying', outbound: 'hauling out', unloading: 'selling', returning: 'flying home' }[ship.job.phase] : null;
    status = `${orderTitle(content, state, ship.job.order)} · ${tradeLeg ?? ship.job.phase}${tradeLeg !== null && ship.job.phase === 'working' && plan.blocked !== null ? '' : ` ${pct}%`}${ship.job.recalled ? ' · recalled: last trip' : ''}`;
  }
  const options: JobOption[] = [];
  if (captain && ship.job === null) {
    const { station, sector: home } = [...content.sectors.values()].flatMap((sector) => sector.stations.map((st) => ({ station: st, sector }))).find((x) => x.station.id === ship.station)!;
    const system = content.systems.get(home.system)?.sectors.map((x) => content.sectors.get(x.sector)!) ?? [home];
    const orders: FleetOrder[] = [];
    for (const sector of system) for (const r of mineableIn(sector)) if (station.market[r]) orders.push({ kind: 'mine', sector: sector.id, resource: r });
    // Haul from any colony in this ship's system, in claim order.
    for (const c of state.colonies) if (content.sectors.get(sectorOfSite(content, c.site))!.system === home.system) for (const r of Object.keys(c.storage)) if (station.market[r]) orders.push({ kind: 'haul', resource: r, site: c.site });
    // Trade routes: goods sold here to every other station in the system (no lane) that buys them, best margin shown first.
    for (const r of Object.keys(station.market)) {
      for (const sector of system) {
        if (laneFreeRoute(content, home.id, sector.id) === null) continue;
        for (const far of sector.stations) if (far.id !== station.id && far.market[r]) orders.push({ kind: 'trade', resource: r, to: far.id });
      }
    }
    for (const order of orders) {
      const plan = planJob(content, state, ship, order);
      const trip = plan.outTicks + plan.workTicks + plan.backTicks + plan.unloadTicks;
      // A trade route earns its margin, not its takings.
      const earned = plan.creditsPerTrip - plan.costPerTrip;
      const perMin = trip > 0 ? Math.round((earned * 60 * SIM_HZ) / trip) : 0;
      const name = content.resources.get(order.resource)!.name.toLowerCase();
      const details = plan.unitsPerTrip <= 0 || trip <= 0
        ? (order.kind === 'trade' ? (plan.blocked ?? 'Nothing to buy') : 'Nothing to carry')
        : order.kind === 'trade'
          ? `Buy ${plan.unitsPerTrip} ${name} here for ${plan.costPerTrip.toLocaleString('en-US')} Cr · sell for ${plan.creditsPerTrip.toLocaleString('en-US')} Cr · ${earned >= 0 ? '+' : ''}${earned.toLocaleString('en-US')} Cr a trip of ${minutes(trip)} (~${perMin.toLocaleString('en-US')} Cr/min, prices move as it trades)`
          : `${plan.unitsPerTrip} per trip · ${minutes(trip)} a trip · ~${plan.creditsPerTrip.toLocaleString('en-US')} Cr a trip (~${perMin.toLocaleString('en-US')} Cr/min)`;
      const risk = plan.wearPermille > 0 ? `Raiders: ${plan.wearPermille / 10}% hull wear per trip; home below ${content.fleet.returnBelowPermille / 10}%` : 'Safe';
      options.push({ order, title: orderTitle(content, state, order), details, risk, creditsPerMinute: perMin, blocked: assignBlocker(content, state, ship, order) });
    }
    // Workable jobs first, best paying first.
    options.sort((a, b) => Number(a.blocked !== null) - Number(b.blocked !== null) || b.creditsPerMinute - a.creditsPerMinute);
  }
  return { captain, captainFee: captainFee(content, ship.hullId), commandCost: commandCost(content, ship.hullId), status, recalled: ship.job?.recalled ?? false, options };
}

export interface CodexLanguage {
  readonly id: string;
  readonly name: string;
  readonly speakers: string;
  readonly style: string;
  readonly known: boolean;
  readonly rank: string;
  readonly learned: number;
  readonly total: number;
  /** "4 more phrases to Fluent", or null at the top. */
  readonly next: string | null;
  readonly phrases: readonly { readonly id: string; readonly category: string; readonly glyphs: string | null; readonly meaning: string | null; readonly hint: string | null }[];
}

/** The codex (masterplan: phrase history and where to look next), learnable languages first. */
export function selectCodex(content: Content, state: GameState): CodexLanguage[] {
  return [...content.languages.values()]
    .sort((a, b) => Number(a.known) - Number(b.known))
    .map((lang) => {
      const known = knownPhrases(state, lang.id);
      const rank = fluencyOf(content, state, lang.id);
      const nextRank = content.fluency.find((r) => r.phrases > known.length);
      return {
        id: lang.id,
        name: lang.name,
        speakers: lang.speakers,
        style: lang.style,
        known: lang.known,
        rank: lang.known ? 'Native' : fluencyName(content, rank),
        learned: known.length,
        total: lang.phrases.length,
        next: lang.known || !nextRank ? null : `${nextRank.phrases - known.length} more phrase${nextRank.phrases - known.length === 1 ? '' : 's'} to ${nextRank.name}`,
        phrases: lang.phrases.map((p) => (known.includes(p.id) ? { id: p.id, category: p.category, glyphs: p.glyphs, meaning: p.meaning, hint: null } : { id: p.id, category: p.category, glyphs: null, meaning: null, hint: p.hint })),
      };
    });
}

// ---------- Missions: HUD line, journal, comms and markers ----------

function objectiveLine(content: Content, state: GameState, mission: string, o: ObjectiveDef): string {
  const st = objectiveStatus(content, state, state.missions.active[mission]!, o);
  if (o.kind === 'trade' && st.need !== null) return `${o.text} (${(st.have ?? 0).toLocaleString('en-US')}/${st.need.toLocaleString('en-US')} Cr)`;
  return st.need !== null && st.need > 1 ? `${o.text} (${st.have}/${st.need})` : o.text;
}

/** The pinned mission's next action, for the HUD strip. Empty when nothing is pinned. */
export function missionObjective(content: Content, state: GameState): string {
  const id = state.missions.pinned;
  if (id === null || !state.missions.active[id]) return '';
  const o = nextObjective(content, state, id);
  if (!o) return '';
  const def = content.missions.get(id)!;
  const progress = state.missions.active[id]!;
  const stage = def.stages[progress.stage]!;
  // Alternative routes, none of them started: name them all rather than nudging toward the first.
  if (o.route !== null && !stage.objectives.some((x) => x.route !== null && objectiveStatus(content, state, progress, x).done)) {
    return `${def.title}: ${stage.routes.map((r, i) => (i === 0 ? r.text : r.text.charAt(0).toLowerCase() + r.text.slice(1))).join(', or ')}`;
  }
  return `${def.title}: ${objectiveLine(content, state, id, o)}`;
}

export interface JournalObjectiveView {
  readonly id: string;
  readonly text: string;
  readonly done: boolean;
  readonly optional: boolean;
  /** The alternative route this objective belongs to ("Route: deliver copper"), or null when every route needs it. */
  readonly route: string | null;
}

export interface JournalMissionView {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly giver: string;
  readonly summary: string;
  readonly stage: string;
  /** "Part 2 of 4". */
  readonly part: string;
  readonly objectives: readonly JournalObjectiveView[];
  readonly reward: string;
  readonly minutes: string;
  readonly pinned: boolean;
}

export interface JournalView {
  readonly active: readonly JournalMissionView[];
  readonly completed: readonly { readonly code: string; readonly title: string; readonly reward: string }[];
  readonly comms: number;
}

/** The journal (masterplan §06.1: pin the next objective; past decisions; hints). Pinned first, then campaign order. */
export function selectJournal(content: Content, state: GameState): JournalView {
  const order = [...content.missions.keys()];
  const active = Object.keys(state.missions.active)
    .sort((a, b) => Number(b === state.missions.pinned) - Number(a === state.missions.pinned) || order.indexOf(a) - order.indexOf(b))
    .map((id) => {
      const def = content.missions.get(id)!;
      const progress = state.missions.active[id]!;
      const stage = def.stages[progress.stage]!;
      return {
        id,
        code: def.code,
        title: def.title,
        giver: def.giver,
        summary: def.summary,
        stage: stage.text,
        part: `Part ${progress.stage + 1} of ${def.stages.length}`,
        // Shared objectives first, then each route's, in the order the routes are listed.
        objectives: [...stage.objectives]
          .sort((a, b) => routeOrder(stage.routes, a.route) - routeOrder(stage.routes, b.route))
          .map((o) => ({ id: o.id, text: objectiveLine(content, state, id, o), done: objectiveStatus(content, state, progress, o).done, optional: o.optional, route: o.route === null ? null : stage.routes.find((r) => r.id === o.route)!.text })),
        reward: def.rewardText,
        minutes: `${def.minutes[0]}–${def.minutes[1]} min`,
        pinned: state.missions.pinned === id,
      };
    });
  const completed = state.missions.completed.map((id) => content.missions.get(id)!).map((d) => ({ code: d.code, title: d.title, reward: d.rewardText }));
  return { active, completed, comms: state.comms.length };
}

const routeOrder = (routes: readonly { readonly id: string }[], route: string | null): number => (route === null ? -1 : routes.findIndex((r) => r.id === route));

/** The comms button: how many transmissions wait, and who is calling first. */
export function selectComms(content: Content, state: GameState): { readonly count: number; readonly from: string } | null {
  const id = state.comms[0];
  if (id === undefined) return null;
  const d = content.dialogues.get(id)!;
  return { count: state.comms.length, from: d.nodes[d.start]!.speaker };
}

/** Every conversation that can arrive over comms, in campaign order (mission start, stages, rewards, then dialogue choices). */
function transmissionIds(content: Content): string[] {
  const ids: string[] = [];
  const collect = (effects: readonly Effect[]): void => {
    for (const e of effects) if (e.type === 'transmission' && !ids.includes(e.dialogue)) ids.push(e.dialogue);
  };
  for (const m of content.missions.values()) {
    collect(m.startEffects);
    for (const s of m.stages) collect(s.effects);
    collect(m.rewards);
  }
  for (const d of content.dialogues.values()) for (const n of Object.values(d.nodes)) for (const c of n.choices) collect(c.effects);
  return ids;
}

function firstLine(raw: string, max = 90): string {
  const text = plainText(raw);
  const sentence = text.split(/(?<=[.!?])\s/)[0] ?? text;
  return sentence.length <= max ? sentence : `${sentence.slice(0, max - 1).trimEnd()}…`;
}

export interface TransmissionLogEntry {
  readonly id: string;
  readonly speaker: string;
  readonly firstLine: string;
}

/**
 * Transmissions already heard, for the journal (masterplan §06.1 Dialogue: history, replay). Derived from
 * the `dialogue.done.<id>` flag set when a conversation ends, so it needs no state of its own.
 */
/**
 * The node a heard transmission actually opened at: a flag-chosen entry (as `openingNode` picks them) or the
 * start, whichever the player answered. Flags set later must not rewrite what was heard.
 */
function heardOpening(d: DialogueDef, state: GameState): string {
  const candidates = [...d.entries.filter((e) => state.flags[e.flag]).map((e) => e.node), d.start];
  return candidates.find((n) => state.resolvedChoices[`${d.id}/${n}`] !== undefined) ?? d.start;
}

export function selectTransmissionLog(content: Content, state: GameState): TransmissionLogEntry[] {
  return transmissionIds(content)
    .filter((id) => state.flags[`dialogue.done.${id}`] === true && content.dialogues.has(id))
    .map((id) => {
      const d = content.dialogues.get(id)!;
      const start = d.nodes[heardOpening(d, state)]!;
      return { id, speaker: start.speaker, firstLine: firstLine(start.text) };
    });
}

type DialogueNode = DialogueDef['nodes'][string];

export interface TransmissionReplayLine {
  readonly speaker: string;
  /** Portrait expression for the line (null: neutral). */
  readonly expression: string | null;
  readonly text: string;
  /** What the player answered at this point, or null where the record ends. */
  readonly reply: string | null;
}

/**
 * A heard transmission as the player went through it: each line and the answer given, following
 * `resolvedChoices` from the node comms opens at. Read-only: a replay is text, never a conversation,
 * so nothing is paid or changed. Null for a transmission not heard yet.
 */
export function selectTransmissionReplay(content: Content, state: GameState, id: string): { readonly id: string; readonly speaker: string; readonly lines: readonly TransmissionReplayLine[] } | null {
  if (!selectTransmissionLog(content, state).some((t) => t.id === id)) return null;
  const d = content.dialogues.get(id)!;
  const lines: TransmissionReplayLine[] = [];
  const seen = new Set<string>();
  let nodeId: string | null = heardOpening(d, state);
  while (nodeId !== null && !seen.has(nodeId)) {
    seen.add(nodeId);
    const node: DialogueNode | undefined = d.nodes[nodeId];
    if (!node) break;
    const answered: string | undefined = state.resolvedChoices[`${id}/${nodeId}`];
    const choice: DialogueNode['choices'][number] | undefined = node.choices.find((c) => c.id === answered);
    lines.push({ speaker: node.speaker, expression: node.expression, text: node.text, reply: choice?.text ?? null });
    nodeId = choice?.next ?? null;
  }
  return { id, speaker: lines[0]?.speaker ?? d.nodes[d.start]!.speaker, lines };
}


/** Ship-locker consumables for the menu: how many, what they do, and why one cannot be used right now. */
export function selectSupplies(content: Content, state: GameState): { readonly id: string; readonly name: string; readonly count: number; readonly repair: number; readonly reason: string | null }[] {
  const max = shipStats(content, state).hullMax * 1000;
  return Object.entries(state.supplies).map(([id, count]) => {
    const def = content.supplies.get(id)!;
    const reason = state.dockedAt !== null ? 'docked: the workshop repairs' : state.combat.hull >= max ? 'hull is sound' : null;
    return { id, name: def.name, count, repair: def.repairHull, reason };
  });
}

// ---------- Bosses, allies and set pieces ----------

/** The boss intent line between telegraphs: its phase mechanic as it stands, in full and as a few banner words (null when there is nothing to say). */
function bossNote(state: GameState, def: EnemyDefLike, enemy: EnemyStateLike): { readonly full: string; readonly short: string } | null {
  const phase = bossPhase(def, enemy);
  if (phase === null) return null;
  const secs = Math.ceil((enemy.generatorDownUntilTick - state.tick) / SIM_HZ);
  if (phase.shieldWall !== null) {
    const pct = Math.floor((enemy.generator * 100) / (phase.shieldWall.strength * 1000));
    if (wallUp(def, enemy, state.tick)) return { full: `ARCWALL: hits feed its generator (ion best) · ${pct}%`, short: `ARCWALL ${pct}% · ION BEST` };
    return { full: `GENERATOR DOWN ${secs}s: its hull is open`, short: `WALL DOWN ${secs}s · HULL OPEN` };
  }
  if (phase.plates !== null) {
    // Ice plates (the Comet Maw): kinetic and explosive fire cracks them; a sweeping band regrows them.
    const pct = Math.floor((enemy.generator * 100) / (phase.plates.strength * 1000));
    if (state.tick >= enemy.generatorDownUntilTick) return { full: `ICE PLATES: kinetic and explosive fire cracks them (bands regrow them) · ${pct}%`, short: `ICE PLATES ${pct}%` };
    return { full: `PLATES SHATTERED ${secs}s: its hull is open`, short: `PLATES DOWN ${secs}s · HULL OPEN` };
  }
  const escorts = state.encounter.wing.filter((e) => e.group === `escort:${enemy.id}`).length;
  if (escorts > 0) return { full: `${escorts} escort${escorts === 1 ? '' : 's'} out: they fly at you, it keeps its distance`, short: `${escorts} ESCORT${escorts === 1 ? '' : 'S'} OUT` };
  if (phase.ram !== null) return { full: 'Rams between broadsides: watch the charge line and sidestep it', short: 'RAMS · SIDESTEP THE LINE' };
  return null;
}

/** Banner words joined, keeping only as many parts as fit the banner (the info panel has them all). */
function bannerJoin(parts: readonly (string | null)[]): string | null {
  let out = '';
  for (const p of parts) {
    if (p === null) continue;
    const next = out === '' ? p : `${out} · ${p}`;
    if (out !== '' && next.length > BANNER_WORDS) break;
    out = next;
  }
  return out === '' ? null : out;
}

/** The longest a boss note banner grows before parts are left to the info panel. */
const BANNER_WORDS = 32;

/** A telegraph's banner words: its own (content), or the line's opening words (content without one). */
export function telegraphBanner(phase: { readonly telegraph: string; readonly banner: string | null }): string {
  return phase.banner ?? (phase.telegraph.split(':')[0] ?? phase.telegraph).trim().toUpperCase();
}

/**
 * A boss's lines for the HUD (shared by its target view and the boss bar): the telegraph while it charges (in full,
 * and as the flashing banner's few words), and between telegraphs its phase mechanic and limbs or calm route.
 */
export function bossLines(content: Content, state: GameState, def: EnemyDef, enemy: EnemyStateLike & Parameters<typeof partsNote>[3]): { readonly warning: string | null; readonly banner: string | null; readonly note: string | null; readonly noteShort: string | null; readonly ringing: boolean } {
  const phase = bossPhase(def, enemy);
  const parts = partsNote(content, state, def, enemy);
  const disabled = isDisabled(enemy, state.tick);
  const now = enemyIntent(enemy, def, state.tick);
  const charging = !disabled && now === 'charging' && phase !== null;
  const warning = charging ? (parts !== null ? partsTelegraph(content, state, phase.telegraph, enemy) : phase.telegraph) : null;
  const note = bossNote(state, def, enemy);
  const partsShort = partsNoteShort(content, state, def, enemy);
  return {
    warning,
    banner: charging ? telegraphBanner(phase) : null,
    note: [note?.full ?? null, parts].filter((x) => x !== null).join(' · ') || null,
    noteShort: bannerJoin([note?.short ?? null, partsShort]),
    // The calm route's cue: a nodule still to read rings while it charges.
    ringing: charging && warning !== phase.telegraph,
  };
}

export interface BossBarView {
  readonly id: string;
  readonly name: string;
  readonly title: string;
  readonly hull: number;
  readonly hullMax: number;
  readonly shield: number;
  readonly shieldMax: number;
  /** 1-based phase, of how many, and its name. */
  readonly phase: number;
  readonly phases: number;
  readonly phaseName: string;
  readonly warning: string | null;
  readonly banner: string | null;
  readonly note: string | null;
  readonly noteShort: string | null;
  /** Its nodules ring now (the calm route's scan window). */
  readonly ringing: boolean;
  readonly targeted: boolean;
}

/** The boss bar (M5-HUD-01): the boss out in this fight, whether or not it is the target; null with none. */
export function selectBossBar(content: Content, state: GameState): BossBarView | null {
  const enemy = state.encounter.enemy;
  if (enemy === null || state.dockedAt !== null) return null;
  const def = content.enemies.get(enemy.def);
  const phase = def ? bossPhase(def, enemy) : null;
  if (!def || def.boss === null || phase === null) return null;
  const lines = bossLines(content, state, def, enemy);
  return {
    id: enemy.id,
    name: def.name,
    title: def.boss.title,
    hull: Math.ceil(enemy.hull / 1000),
    hullMax: def.hull,
    shield: Math.ceil(enemy.shield / 1000),
    shieldMax: def.shield,
    phase: enemy.phase + 1,
    phases: def.boss.phases.length,
    phaseName: phase.name,
    ...lines,
    targeted: state.target === enemy.id,
  };
}
type EnemyDefLike = Parameters<typeof bossPhase>[0];
type EnemyStateLike = Parameters<typeof bossPhase>[1];

/** Allied freighters in the player's sector, with their size. */
export function alliesHere(content: Content, state: GameState): { readonly convoy: string; readonly ship: GameState['scenarios']['convoys'][number]['ships'][number]; readonly name: string; readonly sprite: string; readonly radius: number; readonly hullMax: number; readonly shieldMax: number }[] {
  const out: ReturnType<typeof alliesHere>[number][] = [];
  for (const c of state.scenarios.convoys) {
    const def = content.scenarios.convoys.get(c.id)!;
    if (def.sector !== state.sectorId) continue;
    for (const ship of c.ships) {
      const sh = allyDef(def, ship.id)!;
      out.push({ convoy: c.id, ship, name: sh.name, sprite: sh.sprite, radius: sh.collisionRadius, hullMax: sh.hull, shieldMax: sh.shield });
    }
  }
  return out;
}

/** True while a convoy waits for its escort (you are not close enough to its lead freighter, or not in its sector). */
export function convoyHolding(content: Content, state: GameState, convoy: GameState['scenarios']['convoys'][number]): boolean {
  const def = content.scenarios.convoys.get(convoy.id)!;
  if (def.sector !== state.sectorId || state.dockedAt !== null) return true;
  const lead = convoy.ships.find((x) => !x.arrived) ?? convoy.ships[0];
  return lead === undefined || Math.hypot(state.ship.x - lead.x, state.ship.y - lead.y) > def.escortRadius;
}

/** A convoy that has left its start: a freighter moved off its formation point, or an ambush has been sprung. */
export function convoyUnderway(def: ConvoyDef, convoy: GameState['scenarios']['convoys'][number]): boolean {
  if (convoy.ambush > 0 || convoy.wave !== null || convoy.lost > 0) return true;
  const formed = formConvoy(def, convoy.startedTick).ships;
  return convoy.ships.some((x) => {
    const f = formed.find((y) => y.id === x.id);
    return f === undefined || x.leg !== f.leg || x.x !== f.x || x.y !== f.y;
  });
}

const pct = (have: number, max: number): number => (max <= 0 ? 0 : Math.ceil((have * 100) / max));

/**
 * The objective strip while a set piece is under way here (it replaces the mission line until it ends): the
 * convoy's freighters, hull and next waypoint, or why it holds; the zone's wave and integrity; the run's next
 * waypoint, distance and lock. Null when nothing is under way.
 */
export function scenarioLine(content: Content, state: GameState): string | null {
  for (const r of state.scenarios.runs) {
    const def = content.scenarios.runs.get(r.id)!;
    if (r.status !== 'running' || def.sector !== state.sectorId) continue;
    const wp = def.waypoints[r.waypoint]!;
    const d = Math.max(0, Math.round(Math.hypot(wp.x - state.ship.x, wp.y - state.ship.y) - wp.radius));
    return `RUN ${def.name}: ${wp.name} (${r.waypoint + 1}/${def.waypoints.length}) · ${d} away · LOCK ${Math.floor((r.lock * 100) / RUN_LOCK_FULL)}%`;
  }
  for (const d of state.scenarios.defences) {
    const def = content.scenarios.defences.get(d.id)!;
    if (d.status !== 'active' || def.sector !== state.sectorId) continue;
    const raiders = state.encounter.wing.filter((e) => e.group === `defence:${d.id}`).length;
    const wave = d.nextWaveTick !== null ? `wave ${d.wave + 1}/${def.waves.length} in ${Math.max(0, Math.ceil((d.nextWaveTick - state.tick) / SIM_HZ))}s` : `wave ${d.wave + 1}/${def.waves.length} · ${raiders} raider${raiders === 1 ? '' : 's'}`;
    return `HOLD ${def.name}: ${wave} · ${def.structure.name} ${pct(d.integrity, def.structure.integrity * 1000)}%`;
  }
  for (const c of state.scenarios.convoys) {
    const def = content.scenarios.convoys.get(c.id)!;
    const afloat = `${c.ships.length}/${def.ships.length} freighters`;
    if (def.sector !== state.sectorId) {
      // From another sector, only a convoy you have already set moving takes the strip; one still waiting at its
      // start is an offer (4.2 lets you supply Crown Watch another way), and the pinned objective says so.
      if (!convoyUnderway(def, c)) continue;
      return `ESCORT ${def.name}: holding in ${content.sectors.get(def.sector)!.name} until you join it · ${afloat}`;
    }
    const hull = c.ships.reduce((n, x) => n + x.hull, 0);
    // Of the whole convoy as it set out: a lost freighter counts as nothing left.
    const hullMax = def.ships.reduce((n, x) => n + x.hull * 1000, 0);
    const lead = c.ships.find((x) => !x.arrived) ?? c.ships[0]!;
    const leg = `waypoint ${Math.min(lead.leg, def.path.length - 1)}/${def.path.length - 1}`;
    const raiders = state.encounter.wing.filter((e) => e.group === `convoy:${c.id}`).length;
    const holding = convoyHolding(content, state, c) ? ` · holding: stay within ${def.escortRadius} of the lead` : '';
    return `ESCORT ${def.name}: ${afloat} · hull ${pct(hull, hullMax)}% · ${leg}${raiders > 0 ? ` · ${raiders} raider${raiders === 1 ? '' : 's'}` : ''}${holding}`;
  }
  return null;
}

export interface ScenarioMarker {
  readonly kind: 'zone' | 'zone-armed' | 'run-start' | 'run-waypoint' | 'run-next' | 'convoy-path';
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly label: string;
}

/** Rings and paths the flight scene draws for set pieces in this sector (read-only, from state and content). */
export function scenarioMarkers(content: Content, state: GameState): ScenarioMarker[] {
  const out: ScenarioMarker[] = [];
  for (const d of state.scenarios.defences) {
    const def = content.scenarios.defences.get(d.id)!;
    if (def.sector !== state.sectorId) continue;
    const c = defenceCentre(content, def);
    out.push({ kind: d.status === 'active' ? 'zone' : 'zone-armed', x: c.x, y: c.y, radius: def.radius, label: def.name });
  }
  for (const r of state.scenarios.runs) {
    const def = content.scenarios.runs.get(r.id)!;
    if (def.sector !== state.sectorId) continue;
    if (r.status === 'armed') {
      out.push({ kind: 'run-start', x: def.start.x, y: def.start.y, radius: def.start.radius, label: runStartBlocker(def, state) ?? def.name });
      continue;
    }
    def.waypoints.forEach((wp, i) => {
      if (i >= r.waypoint) out.push({ kind: i === r.waypoint ? 'run-next' : 'run-waypoint', x: wp.x, y: wp.y, radius: wp.radius, label: wp.name });
    });
  }
  for (const c of state.scenarios.convoys) {
    const def = content.scenarios.convoys.get(c.id)!;
    if (def.sector !== state.sectorId) continue;
    const lead = c.ships.find((x) => !x.arrived) ?? c.ships[0];
    if (!lead) continue;
    def.path.forEach((p, i) => {
      if (i >= lead.leg) out.push({ kind: 'convoy-path', x: p.x, y: p.y, radius: i === def.path.length - 1 ? def.arriveRadius : 10, label: def.name });
    });
  }
  return out;
}

/** Whether a set piece has ever reached this outcome (journal, tests). */
export function scenarioOutcome(state: GameState, outcome: Parameters<typeof scenarioFlag>[0], id: string): boolean {
  return state.flags[scenarioFlag(outcome, id)] === true;
}

// ---------- The ship menu (M5-UI-02): Ship and Fleet pages ----------

export interface ShipSocketView {
  readonly slot: string;
  readonly type: string;
  readonly module: string | null;
  readonly moduleId: string | null;
  readonly effects: string | null;
}

export interface ShipStatusView {
  readonly name: string;
  readonly hullName: string;
  readonly hullId: string;
  /** "Small common · Union Works". */
  readonly kind: string;
  readonly fitted: readonly string[];
  readonly hull: { readonly value: number; readonly max: number };
  readonly shield: { readonly value: number; readonly max: number };
  readonly heat: HudView['heat'];
  readonly cargo: { readonly used: number; readonly capacity: number };
  readonly basic: readonly StatCell[];
  readonly advanced: readonly AdvancedRow[];
  readonly sockets: readonly ShipSocketView[];
  readonly supplies: ReturnType<typeof selectSupplies>;
}

/** The Ship page (read-only in flight; fitting happens at a Workshop): status bars, the fit by socket, the six stats. */
export function selectShipStatus(content: Content, state: GameState): ShipStatusView {
  const stats = shipStats(content, state);
  const h = content.hulls.get(state.hullId)!;
  const maker = h.manufacturer.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const hull = Math.ceil(state.combat.hull / 1000);
  return {
    name: state.shipName,
    hullName: h.name,
    hullId: h.id,
    kind: `${CLASS_NAMES[h.class]} ${h.role} · ${maker}`,
    fitted: Object.values(state.fit).map((i) => state.modules[i]!),
    hull: { value: hull, max: stats.hullMax },
    shield: { value: Math.ceil(state.combat.shield / 1000), max: stats.shieldMax },
    heat: heatView(content, state),
    cargo: { used: cargoUsed(state.cargo), capacity: stats.cargoCapacity },
    basic: basicStats(stats, hull),
    advanced: advancedStats(content, stats, state.hullId),
    sockets: shipHull(content, state).slots.map((slot) => {
      const instance = state.fit[slot.id];
      const def = instance === undefined ? null : content.modules.get(state.modules[instance]!)!;
      return { slot: slot.id, type: slot.type, module: def?.name ?? null, moduleId: def?.id ?? null, effects: def ? describeEffects(content, def) : null };
    }),
    supplies: selectSupplies(content, state),
  };
}

export interface FleetShipRow {
  readonly id: string;
  readonly name: string;
  readonly hullName: string;
  readonly hullId: string;
  /** Where it is parked. */
  readonly station: string;
  readonly condition: string;
  readonly fleet: FleetShipView;
  /** Why a captain cannot be hired from here (the HireCaptain command's own rule), or null. */
  readonly hireBlocked: string | null;
}

/**
 * The Fleet page (masterplan §06.2 "tap a fleet ship, job, target: a three-tap workflow"): every parked ship with its
 * captain, job and job options, from anywhere (AssignJob and RecallShip are remote orders; a captain is hired at the
 * ship's station).
 */
export function selectFleetShips(content: Content, state: GameState): { readonly ships: readonly FleetShipRow[]; readonly commandPoints: { readonly used: number; readonly total: number } } {
  const ships = state.hangar.map((sh): FleetShipRow => {
    const h = content.hulls.get(sh.hullId)!;
    const st = evaluateFit(content, sh.hullId, Object.values(sh.fit).map((i) => state.modules[i]!), Object.keys(sh.fit), sh.openedSpots);
    const fleet = fleetView(content, state, sh);
    const hireBlocked = fleet.captain ? null : state.dockedAt !== sh.station ? `Dock at ${stationName(content, sh.station)} to hire a captain` : fleet.captainFee > state.credits ? `Needs ${fleet.captainFee.toLocaleString('en-US')} Cr` : null;
    return { id: sh.id, name: sh.name, hullName: h.name, hullId: h.id, station: stationName(content, sh.station), condition: `Hull ${Math.ceil(sh.hull / 1000)}/${st.hullMax}`, fleet, hireBlocked };
  });
  return { ships, commandPoints: { used: commandUsed(content, state), total: commandPoints(content, state) } };
}

/** The keeper's page at a sigil sanctum (M7-SANCTUM-01): who keeps it, their words, and what it sells. */
export interface SanctumView {
  readonly station: string;
  readonly keeper: string;
  readonly role: string;
  /** The keeper's species, e.g. "Quor". */
  readonly species: string;
  readonly hail: string;
  readonly bench: string;
  readonly about: string;
  /** The sigils for sale here, by name. */
  readonly stock: readonly string[];
}

/** Docked at a sigil sanctum: its keeper's page; null anywhere else. */
export function selectSanctum(content: Content, state: GameState): SanctumView | null {
  const station = sectorOf(content, state).stations.find((s) => s.id === state.dockedAt);
  if (!station || !station.sanctum) return null;
  const k = station.sanctum;
  return {
    station: station.name,
    keeper: k.keeper,
    role: k.role,
    species: content.species.get(k.species)?.name ?? '',
    hail: k.hail,
    bench: k.bench,
    about: k.about,
    stock: station.moduleShop.map((m) => content.modules.get(m)?.name ?? m),
  };
}
