import type { Content, RandomEncounterKind } from '../domain/content-types.ts';
import { LINK_TICKS } from '../domain/boarding.ts';
import { SIM_HZ } from '../domain/clock.ts';
import { homeStation } from '../domain/combat.ts';
import { translate } from '../domain/language.ts';
import { stageSectors } from '../domain/missions.ts';
import { clipMessage, type MessageCategory, type MessageDraft } from '../domain/message-log.ts';
import { hailOf, passing } from '../domain/patrols.ts';
import type { GameEvent, GameState } from '../domain/state.ts';
import { sectorOfSite } from '../domain/world.ts';
import { chapter6Toast, creatureEndToast } from './chapter6-views.ts';
import { masteryNews } from './charter-views.ts';
import { cradleToast } from './cradle-hud.ts';
import { defeatView, type DefeatView } from './defeat-view.ts';
import type { HudIcon } from './hud-views.ts';
import { factionName, selectTarget, withControlSide } from './selectors.ts';
import { setPieceToast } from './set-piece-toasts.ts';
import { plainText } from './text-layout.ts';

/**
 * What the game tells the player when things happen (M5-HUD-02): each batch of events becomes news, one item per
 * message, in the order the flight HUD shows them, each with its category for the saved message log
 * (src/domain/message-log.ts). Moved here from src/app/main.ts so the HUD's toasts and the log are the same words,
 * written by the application layer from events, and testable. Pure apart from a little presentation memory (which
 * hostiles hailed, flew in a wing or were what kind of thing), never game state: it reads the state after the
 * events and changes nothing.
 */
export interface News {
  readonly text: string;
  readonly category: MessageCategory;
  /** How long the toast shows (the HUD clamps it). */
  readonly ms?: number;
  /** The HUD's few words and icon, when the caller chose them (else the HUD picks from the text). */
  readonly short?: string;
  readonly icon?: HudIcon;
  /** Show the toast this long after the batch (a rank after the phrase that earned it); logged at once all the same. */
  readonly delayMs?: number;
  /** False: told another way on the HUD (the sector name on arrival), so it goes into the log only. */
  readonly toast: boolean;
  /** Your ship was beaten and towed (M6-FEEL-01): the card that explains it (the text is its log line). */
  readonly defeat?: DefeatView;
  /** A line PIP says (M6-VOICE-PIP-01): voiced in his voice when it is told (src/application/pip-voice.ts). */
  readonly pip?: true;
}

/** The category of each event's news, where the event says something (the set pieces' and chapter 6's included). */
export const EVENT_CATEGORY: Readonly<Partial<Record<GameEvent['type'], MessageCategory>>> = {
  // Missions, contracts, set pieces and expeditions.
  MissionCompleted: 'missions', ObjectiveCompleted: 'missions', ContractCompleted: 'missions', ContractAbandoned: 'missions',
  ScenarioArmed: 'missions', ScenarioStarted: 'missions', ScenarioPaused: 'missions', ScenarioEnded: 'missions', RunWaypoint: 'missions',
  ExpeditionLaunched: 'missions', ExpeditionEvent: 'missions', HaulCheckpoint: 'missions', ExpeditionCompleted: 'missions', Rescued: 'missions', StageReset: 'missions',
  // Mastery (M8-ENDGAME U1, src/application/charter-views.ts `masteryNews`).
  MasteryPartDone: 'missions', MasteryGoalDone: 'missions', MasterySummary: 'missions',
  // Trade, credits and things given or bought.
  Sold: 'trade', ShipSold: 'trade', FleetSold: 'trade', DroneSold: 'trade', DockTraded: 'trade', CreditsPaid: 'trade', HullBought: 'trade',
  Repaired: 'trade', AmendsMade: 'trade', Salvaged: 'trade', RandomFindTaken: 'trade', HullGiven: 'trade', GoodsGiven: 'trade', ModuleGiven: 'trade', BuildingGranted: 'trade',
  DroneGiven: 'trade', HullGranted: 'trade', EscrowSettled: 'trade', HullManufactured: 'trade', ModuleManufactured: 'trade', HullContracted: 'trade', FleetBought: 'trade', ModuleInstalled: 'trade', ExtraSpotOpened: 'trade',
  // Combat: hostiles, boarding, bosses and their mechanics.
  EnemySpawned: 'combat', EnemyDestroyed: 'combat', EnemyLeft: 'combat', EnemyDisabled: 'combat', ShipDisabled: 'combat', PatrolProvoked: 'combat',
  BoardingStarted: 'combat', BoardingBroken: 'combat', BoardingRepelled: 'combat', ShipCaptured: 'combat', EnemySurrendered: 'combat', WreckRecovered: 'combat',
  BossPhaseChanged: 'combat', EncounterWithdrew: 'combat', WaveLaunched: 'combat', AllyLost: 'combat', EscortsLaunched: 'combat', GeneratorDown: 'combat',
  GeneratorRestored: 'combat', RamHit: 'combat', PlatesBroken: 'combat', PlatesRegrown: 'combat', LureReleased: 'combat', CoolantVented: 'combat',
  EscortLost: 'combat', LimbBroken: 'combat', BeaconDown: 'combat', SentryDown: 'combat', RandomEncounter: 'combat', RandomEncounterCleared: 'combat',
  // Discovery: places, scans, languages, claims and vaults.
  SectorChanged: 'discovery', LaneJumped: 'discovery', Discovered: 'discovery', ScanPulsed: 'discovery', DeepScanned: 'discovery', DeepScanBroken: 'discovery',
  PhraseLearned: 'discovery', FluencyReached: 'discovery', Claimed: 'discovery', ClaimSlotsRaised: 'discovery', OrganismScanned: 'discovery',
  NoduleScanned: 'discovery', GlyphRevealed: 'discovery', VaultConsolePowered: 'discovery', VaultSurge: 'discovery', VaultOpened: 'discovery',
  BellStruck: 'discovery', SeamShown: 'discovery',
  // Rock capture (M7-WORLDBREAKER-03): the sale is trade; the jaws' other news is the ship's.
  RockDelivered: 'trade', RockGrabbed: 'system', RockChipped: 'combat', RockCracked: 'combat', RockReleased: 'system', CrushStarted: 'system', CrushStopped: 'system', RockCrushed: 'system',
  // Comms: calls, hails, radio chatter and standing with the factions.
  TransmissionQueued: 'comms', PatrolHailed: 'comms', SanctumHailed: 'comms', ChatterHeard: 'comms', ReputationBandChanged: 'comms',
  // System: the ship, the hold, hazards, the fleet and the claims at work, the tutorial.
  MiningStopped: 'system', EdgeEntered: 'system', EdgeRecall: 'system', HazardEntered: 'system', BandWarning: 'system', BandEntered: 'system', FleetJobEnded: 'system', FuelRanOut: 'system',
  SupplyUsed: 'system', ShipSwitched: 'system', TutorialAdvanced: 'system', TutorialReplayed: 'system', ChordNodeEntered: 'system',
};

const REASONS: Readonly<Record<string, string>> = { 'cargo-full': 'Hold full: sell at a station', 'out-of-range': 'Mining stopped: the rock is out of range', depleted: 'Rock mined out', 'no-tool': 'No mining tool fitted' };
const SHORT_REASONS: Readonly<Record<string, string>> = { 'cargo-full': 'Hold full', 'out-of-range': 'Out of range', depleted: 'Rock mined out', 'no-tool': 'No mining tool' };
/** PIP at the edge of the beacon net (docs/design/world-edges-and-rocks.md): short, dry, on the pilot's side. */
export const EDGE_WARNING = "PIP: That's the end of the beacon net. Past it: no comms, no charts, no tow. The wilds. I'd turn round.";
export const EDGE_RECALL: readonly string[] = [
  "PIP: Disengaging. Beacon net ends here. I have the helm until we're back inside.",
  "PIP: Disengaging. That's the wilds, and we don't have the paperwork. Turning us round.",
  "PIP: Disengaging. Past the beacons a distress call reaches nobody. I'm being sensible for both of us.",
];
/**
 * PIP at the end of a tutorial replay. The owner, 2026-12-05 (M6-VOICE-PIP-02): "Is 'That was the basics…' PIP's line?" "Yes."
 * Told as his (voiced in his voice); the words are unchanged.
 */
export const TUTORIAL_REPLAY_DONE = 'That was the basics. The rest is in the [[JOURNAL]] lessons.';
/**
 * PIP when the last of Dock Nine's three calibration buoys is flown through (M7-WORDS-02, the opening's after-intro
 * beat: magic, measured). The buoys are optional objectives of the first mission, in any order; the line is for the
 * third, whichever it is.
 */
export const CALIBRATION = {
  mission: 'mission.ch1.broken-contract',
  buoys: ['buoy-1', 'buoy-2', 'buoy-3'],
  text: 'Calibration: done.\nCore tuned to local space. Pitch: steady.\nIt was a semitone flat in transit. I did not mention it at the time.',
} as const;
/**
 * PIP after the home claim's beacon comes on (M7-WORLD-02, clue M1; narrative/passes/2026-12-12-dock-nine-living-words.md).
 * Once a save by construction: the first claim site is claimed once. A reading a second early, put down to the
 * calibration he finished at the buoys; nothing else follows from it here (no flag, no reward, no mechanic).
 */
export const HOLLOW_CLUE = {
  site: 'site.anchor.first-claim',
  text: "Beacon is up.\nOne thing: the core's [[HUMSTONE]] went a semitone sharp about a second before the beacon came on. Readings usually wait for what they read.\nCalibration still settling, probably… Logged.",
  short: 'PIP: an early reading · logged',
  delayMs: 3200,
} as const;
/**
 * PIP after the Ninth Hour wakes (M7-WORLD-04, clue M3; narrative/passes/2026-12-12-armada-living-words.md): the tender
 * answered before it was asked, and his archive holds a partial match in a digitised manuscript filed as mythology. The
 * manuscript's words, author and age stay open: nothing of it is quoted. Rides on the `handshake` stage of the Broken
 * Armada completing, which every one of Kade's three routes passes through exactly once (no flag, no reward, no
 * mechanic). Told after the mission's own news (Sorrel's call), so it comes last in the log and on screen.
 */
export const ARMADA_CLUE = {
  mission: 'mission.ch3.broken-armada',
  stage: 'handshake',
  text: "Handshake logged. The Ninth Hour is awake.\nOne thing. Its answer is stamped before our scan reached it. Before it had read a single seal. The answer first, then the question… like our core at the home rock.\nI compared its signal with my archive. I have found a partial textual match. I would prefer a better explanation.\nA digitised manuscript, filed under mythology. Older than the archive's dates for spaceflight.\nThe part that matches is accurate. I dislike the implications of that sentence.",
  short: 'PIP: the tender answered first · logged',
  delayMs: 4200,
} as const;
/**
 * Clue M5 (M7-WORLD-07; narrative/passes/2026-12-23-world-07-words.md, CANON_LEDGER §3): the Procession's natural
 * rhythm. The core rings a second before each jet, and here there is a reason (pressure); the earlier readings (the home
 * rock, Tikk's gauge, the Ninth Hour) had none. The Choir's reading and PIP's instruments describe the same second
 * differently, and PIP moves the Armada's text out of mythology (the word "manuscript" stays M3's alone).
 * Placed on chapter 5.1's core stage, once a save, worked out from saved state alone (no flag, no save field):
 * - the optional First Haul bins (`cache`): told as they are salvaged, if the core stage has not been completed yet;
 * - the fallback, the core stage completing (the tag planted, every route): told only if the bins were not salvaged by
 *   then. Missing the optional bins never loses the clue, and the bins salvaged later say nothing.
 * Told after the stage's own news (Nim's call), so it comes last in the log and on screen. Voiced
 * (`pipnews.pale-clue-bins`, `pipnews.pale-clue-tag`).
 */
const PALE_BODY = "The core vents on a beat. The ice rings a second before every jet.\nHere that has a reason: pressure.\nOur core at the home rock. Tikk's gauge. The Ninth Hour. Each answered first… and nothing was pushing.\nThe Choir hears the core sing before it breathes. My instruments read strain. Neither is wrong.\nI have moved the old text from the Armada out of mythology. Into unexplained. A smaller drawer.";
export const PALE_CLUE = {
  mission: 'mission.ch5.tail-of-the-giant',
  stage: 'core',
  objective: 'cache',
  landmark: 'landmark.first-haul',
  bins: `Bins aboard. Her cutter logged the same beat, forty years ago.\n${PALE_BODY}`,
  tag: `Tag planted. I read the core as it went in.\n${PALE_BODY}`,
  short: 'PIP: the core keeps time · logged',
  binsDelayMs: 2600,
  tagDelayMs: 4200,
} as const;
/**
 * The first ship the player made, kept (M7-WORLD-07; World Bible 2.0 PR-07, adapted): PIP, as 5.3's keep route is
 * taken (the made hull flown out of the hangar; the registry calls it yours), keeps the Kestrel's maintenance history.
 * Once a save (the route is taken once). The sell route has Ivo's own line and no news. Told after the chapter's
 * own news (mission complete, Ivo's call). Voiced (`pipnews.first-ship-kept`).
 */
export const FIRST_SHIP_KEPT = {
  mission: 'mission.ch5.rock-to-ship',
  stage: 'fate',
  route: 'keep',
  text: "Registration complete. The registry calls it yours.\nI have retained the Kestrel's maintenance history. For comparative purposes.\nOldest entry, taped inside the manual: hit it on the left, by the dent.\nThis one has no entries yet. I have opened a page.",
  short: 'PIP: a new page · the old log kept',
  delayMs: 8600,
} as const;
/**
 * Clue M2 (M7-WORLD-03; narrative/passes/2026-12-12-cinder-living-words.md, CANON_LEDGER §3): the Foundry's own gauges,
 * calibrated by Klykk hands, logged the same early humstone reading as Hollow-17's, and only with the player's ship in
 * the lane. Tikk-of-Two files it as the Ember Run closes, after his farewell (`bye`, reached once a save: after
 * `ember.paid` his conversation opens on `after`), and PIP ties it to Hollow-17 in words that stand alone for a save
 * that never heard M1. Nothing follows from it (no flag, no reward, no mechanic); both lines go into the saved log.
 * Tikk's line is text, like the berth hails (CANON_LEDGER C8); PIP's is voiced (`pipnews.cinder-clue`).
 */
export const CINDER_CLUE = {
  dialogue: 'dialogue.tikk.ember-run',
  node: 'bye',
  speaker: 'Tikk-of-Two',
  tikk: "One more count.\nThree pours this cycle, my crucible's [[HUMSTONE]] gauge read a second before the metal moved. All three times, your ship was in my lane. The other pours: on time.\nI have filed it under favours. The stone owes me an explanation.",
  tikkShort: 'Tikk: the gauge read early · filed',
  tikkDelayMs: 1200,
  pip: "Hollow-17 did that too. Our core's [[HUMSTONE]] went sharp a second before the claim beacon came on. I called it calibration.\nTikk's gauge is Klykk, calibrated by hand. Nothing to do with ours… and it saw the same second. Near us.\nNothing is broken. I checked. Second entry, logged.",
  pipShort: 'PIP: second entry · logged',
  pipDelayMs: 5600,
} as const;
/**
 * Clue M4 (M7-WORLD-06; narrative/passes/2026-12-23-world-06-words.md, CANON_LEDGER §3, PROPOSED): recovered records show
 * three plans for Meridian works (the Union's public works, Helix's licensed network, a defunct company's salvage), the
 * same three on one ring, planting the ending; and one faction takes notice of the captain's way with Meridian devices
 * (Helix asks for the Ninth Hour's timestamps), once and sparingly. PIP reads the old survey camp's work log, the only
 * real record anyone made on the Crown (Pell Achterberg, Zekk-of-Nine).
 *
 * Once a save, from the state alone (no flag, no save field): the log is told where the player recovers it, if they
 * salvage the camp while 4.1 is under way (optional on three routes, required by the arbiter's); otherwise, as the
 * fallback, when the deed is registered (the `register` stage, which every route passes once), from the copy in the
 * Crown's file that Banda sends with it. The two exclude each other by `salvaged.landmark.surveyors-camp`: set before
 * registration means the camp line was told, unset at registration means it was not (and it can no longer be: 4.1 is
 * over). Nothing follows from it (no reward, no mechanic); told after the batch's own news, into the saved log.
 */
export const CROWN_CLUE = {
  mission: 'mission.ch4.ore-crown-dispute',
  stage: 'register',
  landmark: 'landmark.surveyors-camp',
  camp: "The camp's work log is aboard. Forty hours, mostly about the ringing.\nIn the back, three sets of survey orders. All three cover the Gate of Record, the Meridian ring at Helix Gate.\nUnion: public works. Any pilot may pass.\nHelix: a licensed network. Tolls to the holder.\nThe surveyor's own company, long gone: salvage. By the ton.\nOne ring. Three plans. None carried out.\nSeparately… Helix has asked for our Ninth Hour handshake log. Only the page with the timestamps.",
  campDelayMs: 3400,
  file: "Banda's deed file holds a copy of the old survey camp's work log.\nIn the back, three sets of survey orders. All three cover the Gate of Record, the Meridian ring at Helix Gate.\nUnion: public works. Any pilot may pass.\nHelix: a licensed network. Tolls to the holder.\nThe surveyor's own company, long gone: salvage. By the ton.\nOne ring. Three plans. None carried out.\nSeparately… Helix has asked for our Ninth Hour handshake log. Only the page with the timestamps.",
  fileDelayMs: 5400,
  short: 'PIP: three plans for one ring · logged',
} as const;
/**
 * Clue M6 (M7-WORLD-08; narrative/passes/2026-12-23-world-08-words.md, CANON_LEDGER §3): chapter 6, in three parts, each
 * riding a stage every route of its mission completes exactly once, so it is told once a save and no optional scene
 * (Tuesday, the sled, the sigil, the sentries, the Reliquary scan, 6.4) carries any of it.
 * - `glass`: PIP, as the Glassmother's stage closes on the hunt or the calm route, the same words on both: she stopped
 *   when the ship crossed into her nest and rang one note at the core's pitch. What she recognised stays open.
 * - `heart`: PIP, as the Heart is reached: under the chart, a register of settlement projects and one candidate world,
 *   unnamed and without coordinates.
 * - `quill`: Dr. Quill, as her research clearance closes Silent Vault: she revises her own theory (the ringing was pain
 *   and nothing else) on Farwatch's buoys, the old line kept beside the new. It repeats the Glassmother's evidence from
 *   the Lab's own instruments, so a save that never heard `glass` (loaded past 6.2) still has it: the fallback.
 * PIP's two lines are voiced (`pipnews.nacre-glass`, `pipnews.nacre-heart`); Quill's is text, like Tikk's in M2
 * (CANON_LEDGER C8). Nothing follows from any of it: no flag, no reward, no mechanic; all three go into the saved log.
 */
export const NACRE_CLUE = {
  glass: {
    mission: 'mission.ch6.glassmother',
    stage: 'glassmother',
    text: "The Cradle is quiet. Logged.\nOne thing. When we crossed into her nest, she stopped ringing. One second. Every limb still.\nThen one note, at our core's [[HUMSTONE]] pitch. Ours exactly.\nI have been through the probe's recording. She never pauses on it. That note is nowhere on it.\nI logged it as a greeting. Then I deleted that, and logged it as a note.",
    short: 'PIP: one note, ours · logged',
    delayMs: 8600,
  },
  heart: {
    mission: 'mission.ch6.silent-vault',
    stage: 'heart',
    text: 'Still copying the Heart. Under the chart, there is a register.\nSettlement projects. A long list, numbered, every line filled in.\nExcept one. It says candidate world… and stops. No name. No coordinates.\nRoom left after it for the answer.\nI have copied the room as well. It seemed rude not to.',
    short: 'PIP: a candidate world · logged',
    delayMs: 4200,
  },
  quill: {
    mission: 'mission.ch6.silent-vault',
    stage: 'clearance',
    speaker: 'Quill',
    text: "One more entry, captain, before you go.\nI catalogued her ringing as pain. The beacons, and nothing else. Our buoys in the Nursery disagree.\nWhen your ship crossed into the Cradle, she stopped. Then one note, at your core's pitch. PIP's log has the same second.\nPain does not pause to answer. So: revised. The old line stays in the catalogue, struck through, beside the new one.\nThe new one says: unknown.",
    short: 'Quill: a theory revised · logged',
    delayMs: 9000,
  },
} as const;
/**
 * Clue M7 (M8-CAMPAIGN-CH7; narrative/passes/2026-12-23-campaign-ch7-8-words.md, plan §1.5 reveal point M7): PIP reads
 * the line relay's log as the Siege Line's relay stage closes, on every route (strike, sabotage, log), so it is told once
 * a save. The transmission `dialogue.pip.relay-log` is where the log opens; this is the log itself, so its toast and
 * voice wait longer than that conversation takes to read (about 40 s). Logged at once; no flag, no reward. Voiced
 * (`pipnews.relay-log`).
 */
export const RELAY_CLUE = {
  mission: 'mission.ch7.siege-line',
  stage: 'relay',
  text: "The relay's log, as it opened:\nConstraint. Deviation. Constraint. Wider deviation. Four constraints at once.\nThen: gate failure. Gate failure. Gate failure.\nEvery entry signed. Every signer certain.\nThey tightened it every time. Every time, more of the outside moved.",
  short: 'PIP: tightened, every time · logged',
  delayMs: 40_000,
} as const;
/**
 * Chapter 8 (M8-CAMPAIGN T6b; narrative/passes/2026-12-23-campaign-ch7-8-words.md, plan §1.4 and §1.5): PIP's three
 * lines on the way to the Heart, each on an act every route passes exactly once, so each is told once a save. Nothing
 * follows from any of them (no flag, no reward, no mechanic); all three go into the saved log, voiced.
 * - `archive` (`pipnews.archive-register`): as 8.1's `archive` stage closes (Archivist-7 authenticates the register).
 *   The seeding in plain words, and no ancestry word: the reveal point is 8.2's (`heart.provenance`).
 * - `guardian` (`pipnews.heart-guardian`, M8-WORDS' GUARDIAN_NEWS): as 8.2's `guardian` stage closes, the same words on
 *   the hunt and the calm route. Not a clue; it says only what happened.
 * - `heart` (`pipnews.heart-record`, clue M8): after `dialogue.archivist.heart-record` closes for the first time (the
 *   transmission 8.2's `stabilize` stage sends), so the clue follows the record it sums up. That conversation closes
 *   once a save: once heard it replays as text from the log, never as a conversation.
 */
export const HEART_CLUES = {
  archive: {
    mission: 'mission.ch8.broken-gate',
    stage: 'archive',
    text: "Archive: register authenticated. Index plate four.\nThe Meridian ran a settlement programme. Numbered lines, each one a world they seeded and established.\nOne line still stops at candidate world…\nThe Archivist would not guess. I am not guessing either. I am, however, wondering.",
    short: 'PIP: a settlement programme · logged',
    delayMs: 4200,
  },
  guardian: {
    mission: 'mission.ch8.heart-chamber',
    stage: 'guardian',
    text: "Guardian: quiet. Logged.\nOne thing. When we came into the chamber, it stopped. Every vane. One second, as the Glassmother did.\nI have the second on record. I do not have a reason.",
    short: 'PIP: it stopped for us · logged',
    delayMs: 8600,
  },
  heart: {
    dialogue: 'dialogue.archivist.heart-record',
    text: "Heart: stable. Records: open.\nFour sources, one account. The Meridian were human. Our home world was settled from outside; the origin is entered as Earth.\nThe records are consistent. Our previous chronology is not.\nI have kept the old chronology. Beside the new.",
    short: 'PIP: four sources, one account · logged',
    delayMs: 1200,
  },
} as const;
/**
 * The endgame (M8-ENDGAME B2; narrative/passes/2026-12-24-endgame-late-words.md "PIP's six news lines", plan §4.1 and
 * §4.4): PIP's line when the charter opens, told with the one mastery summary (`MasterySummary`, sent once a save the
 * first step `charter.endgame` is set, also on a save loaded past the charter), and one line per mastery goal, told
 * with the goal's toast (`MasteryGoalDone`, once a goal). The rewards they name are content/specialists.json's and
 * content/cosmetics.json's (tests/integration/endgame.test.ts keeps the numbers in step). Voiced (`pipnews.charter-open`,
 * `pipnews.mastery-<goal>`).
 */
export const PIPNEWS_CHARTER_OPEN = {
  text: 'The charter is open. Archivist-7 will restore damaged Meridian plans, for relic material. The [[CHARTER]] tab at the bigger ports lists elective work, in five tiers. The Journal now counts five kinds of mastery.\nI have already counted some of yours. I could not help it.',
  short: 'PIP: the charter is open · logged',
  delayMs: 4000,
} as const;
export const PIPNEWS_MASTERY = {
  'mastery.industrial': {
    text: 'Industrial mastery. Five straight minutes of a hundred finished goods a minute, a capital built with no voucher, and three systems hauling at once.\nYour yards assemble for ten percent less now. There is a crucible tower by the home rock. It is mostly for looking at.',
    short: 'PIP: industrial mastery · logged',
  },
  'mastery.collector': {
    text: 'Collector mastery. Every hull in the catalogue, owned at least once.\nThe brokers know your name: five percent off hulls at every hangar. There is a plinth by the home rock with your rarest hull on it.\nI dusted it. It does not need dusting. I dusted it.',
    short: 'PIP: collector mastery · logged',
  },
  'mastery.fleet': {
    text: 'Fleet mastery. A tier five battle won, a capital wreck brought home, and Two Fronts held.\nRepairs cost fifteen percent less. The crews say they like you.\nThere is a mast by the home rock with your ensign on it. It does not flap. There is no wind. I checked.',
    short: 'PIP: fleet mastery · logged',
  },
  'mastery.explorer': {
    text: 'Explorer mastery. A deep scan in every sector of all eight systems, six relic sites read, and six specimens in Farwatch\'s catalogue.\nFuel cells cost twenty percent less. There is a chart beacon by the home rock. It points at everywhere we have been.\nThat is all of it.',
    short: 'PIP: explorer mastery · logged',
  },
  'mastery.commerce': {
    text: 'Commerce mastery. A high-volume contract, three trade routes in profit at once, and a million credits of turnover.\nBrokerage fees are halved. The Klykk sent a ledger bell for the home rock.\nBrrk says it is not from him. His name is engraved on the base.',
    short: 'PIP: commerce mastery · logged',
  },
} as const satisfies Record<string, { readonly text: string; readonly short: string }>;
/** A mastery line follows its goal's toast by this long. */
export const PIPNEWS_MASTERY_DELAY_MS = 2500;
/** The plan's names for the three (§5.1): ARCHIVE_CLUE, GUARDIAN_NEWS and HEART_CLUE. */
export const ARCHIVE_CLUE = HEART_CLUES.archive;
export const GUARDIAN_NEWS = HEART_CLUES.guardian;
export const HEART_CLUE = HEART_CLUES.heart;
/**
 * The Quor chord field (M7-ALIEN-01; narrative/passes/2026-12-07-quor-chord/words.md). PIP the first time the ship sits
 * in a node: the reading, then the reading again where a Quor would put a word. A bell struck is the instruments'
 * plain toast; the seam under the standing node is PIP's.
 */
export const CHORD_NEWS = {
  firstNode: 'PIP: Node. Arcshell recharge 300%, heat bleeding off. Nodes hold about two seconds.\nThe Quor call this a chord. I log it as 300%.',
  firstNodeShort: 'RECHARGE x3 in the node',
  struck: 'Bell struck. It answers at half the beat.',
  struckShort: 'Bell struck',
  seam: 'PIP: Both bells answering. Their rings cross on one fixed point, and there is a [[HUMSTONE]] seam on it.\nIt was not on the chart a minute ago. I have updated the chart.',
  seamShort: 'Humstone seam at the standing node',
} as const;
/** The HUD's few words for a random encounter starting. */
const RANDOM_SHORT: Readonly<Record<RandomEncounterKind, string>> = { raiders: 'Raiders closing', distress: 'Distress call', salvage: 'Cargo pod marked', creature: 'Something alive, closing', machine: 'Old machine waking', checkpoint: 'Coalition checkpoint' };
const RANDOM_ICON: Readonly<Record<RandomEncounterKind, HudIcon>> = { raiders: 'warn', distress: 'comms', salvage: 'salvage', creature: 'creature', machine: 'warn', checkpoint: 'comms' };
const BANDS = ['allied', 'trusted', 'neutral', 'restricted', 'hostile'];
const fmt = (n: number): string => n.toLocaleString('en-US');

/**
 * Which telling of clue M5 a batch earns, if any (pure, from the state after the batch and its events; a new reader
 * after a load decides the same way). The bins: salvaged while the core stage was still open. The tag: the core stage
 * completing with the bins not salvaged. Each act happens once a save, and the two exclude each other.
 */
export function paleClue(content: Content, state: GameState, events: readonly GameEvent[]): { readonly text: string; readonly delayMs: number } | null {
  const def = content.missions.get(PALE_CLUE.mission);
  if (def === undefined) return null;
  const coreAt = def.stages.findIndex((st) => st.id === PALE_CLUE.stage);
  const coreNow = events.some((e) => e.type === 'MissionStageCompleted' && e.mission === PALE_CLUE.mission && e.stage === PALE_CLUE.stage);
  const progress = state.missions.active[PALE_CLUE.mission];
  const corePassed = !coreNow && (state.missions.completed.includes(PALE_CLUE.mission) || (progress !== undefined && progress.stage > coreAt));
  if (!corePassed && events.some((e) => e.type === 'Salvaged' && e.landmark === PALE_CLUE.landmark)) return { text: PALE_CLUE.bins, delayMs: PALE_CLUE.binsDelayMs };
  if (coreNow && state.flags[`salvaged.${PALE_CLUE.landmark}`] !== true) return { text: PALE_CLUE.tag, delayMs: PALE_CLUE.tagDelayMs };
  return null;
}

/** The drafts the saved log takes from a batch of news (text fitted to the log's rules). */
export function newsDrafts(news: readonly News[]): MessageDraft[] {
  return news.map((n) => ({ category: n.category, text: clipMessage(n.text) })).filter((d) => d.text.length > 0);
}

export class EventNews {
  private readonly content: Content;
  /** Patrols that hailed and moved on, so their leaving is not called a pirate breaking off. */
  private readonly hailed = new Set<string>();
  /** Wing ships (escorts, set-piece raiders, interceptors): their coming and going is told by the set piece's news. */
  private readonly wing = new Set<string>();
  /** What each spawned enemy was, so a creature's or a construct's end is not told as a pirate's. */
  private readonly spawned = new Map<string, string>();
  /** The held rock whose first chip was told (M7-WORLDBREAKER-03): later chips off the same rock make no toast. */
  private chipped: string | null = null;
  /** Berth hails told this visit (M7-STATION-02): each once a visit, told again after the next arrival. */
  private readonly berthHails = new Set<string>();
  /** The state after the last batch read: what the world was like just before the next one (what beat you, M6-FEEL-01). */
  private before: GameState | null = null;

  constructor(content: Content) {
    this.content = content;
  }

  /** The news in one batch of events, given the state after them; `mirrored` names the stick's side in tutorial lines. */
  read(state: GameState, events: readonly GameEvent[], mirrored: boolean): News[] {
    const content = this.content;
    const out: News[] = [];
    const say = (e: GameEvent, text: string, ms?: number, short?: string, icon?: HudIcon, delayMs?: number): void => {
      // Toasts and the log are one line: layout markup (M6-TEXT-02) is stripped, references kept in capitals.
      out.push({ text: plainText(text), category: EVENT_CATEGORY[e.type] ?? 'system', toast: true, ...(ms === undefined ? {} : { ms }), ...(short === undefined ? {} : { short: plainText(short) }), ...(icon === undefined ? {} : { icon }), ...(delayMs === undefined ? {} : { delayMs }) });
    };
    /** The same, for a line PIP says (M6-VOICE-PIP-01: voiced as it is told). */
    const pipSays = (e: GameEvent, text: string, ms?: number, short?: string, icon?: HudIcon, delayMs?: number): void => {
      say(e, text, ms, short, icon, delayMs);
      out[out.length - 1] = { ...out[out.length - 1]!, pip: true };
    };
    const stationName = (id: string): string => [...content.sectors.values()].flatMap((x) => x.stations).find((x) => x.id === id)?.name ?? 'the station';
    const speakerOf = (dialogue: string): string => {
      const d = content.dialogues.get(dialogue)!;
      return d.nodes[d.start]!.speaker;
    };
    for (const e of events) {
      if (e.type === 'TutorialReplayed' && e.finished) pipSays(e, TUTORIAL_REPLAY_DONE, 3500);
    }
    // The third calibration buoy: buoys done before this batch (or still latched) and in it, all three.
    const buoy = events.find((e) => e.type === 'ObjectiveCompleted' && e.mission === CALIBRATION.mission && (CALIBRATION.buoys as readonly string[]).includes(e.objective));
    if (buoy) {
      const done = new Set([...(this.before?.missions.active[CALIBRATION.mission]?.done ?? []), ...(state.missions.active[CALIBRATION.mission]?.done ?? [])]);
      for (const e of events) if (e.type === 'ObjectiveCompleted' && e.mission === CALIBRATION.mission) done.add(e.objective);
      if (CALIBRATION.buoys.every((b) => done.has(b))) pipSays(buoy, CALIBRATION.text, 6000, 'Calibration done · core tuned', 'objective');
    }
    for (const e of events) {
      if (e.type === 'MiningStopped' && REASONS[e.reason]) say(e, REASONS[e.reason]!, 2200, SHORT_REASONS[e.reason], e.reason === 'cargo-full' ? 'cargo' : 'mine');
      // A rock sold whole says so itself (RockDelivered, below), once.
      if (e.type === 'Sold' && !events.some((x) => x.type === 'RockDelivered')) say(e, `Sold ${e.units} for ${fmt(e.credits)} Cr${e.fee > 0 ? ` (brokerage ${fmt(e.fee)})` : ''}`, 2200, `Sold ${e.units}`, 'cargo');
      // Rock capture (M7-WORLDBREAKER-03, src/application/cradle-hud.ts).
      const first = e.type === 'RockChipped' && this.chipped !== e.rock;
      if (e.type === 'RockChipped') this.chipped = e.rock;
      const jaws = cradleToast(content, e, first);
      if (jaws !== null) say(e, jaws.text, jaws.ms, jaws.short, jaws.icon);
      if (e.type === 'ModuleInstalled') say(e, `${content.modules.get(e.module)!.name} fitted`);
      // A module plan finished at a yard (M8-ENDGAME U2; W1's toast, narrative/passes/2026-12-24-endgame-late-words.md).
      if (e.type === 'ModuleManufactured') say(e, `${content.modules.get(e.module)?.name ?? 'Module'} built. It's in your locker.`, 2600, undefined, 'workshop');
      // Mastery (M8-ENDGAME U1, plan §4.4): a part, a goal, or the one summary when the charter opens. PIP's voiced line is B2's.
      const mastery = masteryNews(content, state, e);
      if (mastery !== null) say(e, mastery.text, 3600, mastery.short, 'objective');
      // PIP's endgame lines (M8-ENDGAME B2): the charter, once, with the summary; each goal, with its toast.
      if (e.type === 'MasterySummary') pipSays(e, PIPNEWS_CHARTER_OPEN.text, 8000, PIPNEWS_CHARTER_OPEN.short, 'scan', PIPNEWS_CHARTER_OPEN.delayMs);
      const goalLine = e.type === 'MasteryGoalDone' ? (PIPNEWS_MASTERY as Readonly<Record<string, { readonly text: string; readonly short: string }>>)[e.goal] : undefined;
      if (goalLine !== undefined) pipSays(e, goalLine.text, 8000, goalLine.short, 'objective', PIPNEWS_MASTERY_DELAY_MS);
      // M6-HARDPOINTS-02 (narrative/passes/2026-12-05-extra-spots.md): the ship it was opened on, and the fee.
      if (e.type === 'ExtraSpotOpened') say(e, `Extra spot open on your ${e.ship === state.activeShipId ? state.shipName : (state.hangar.find((sh) => sh.id === e.ship)?.name ?? 'ship')} (${fmt(e.credits)} Cr)`, 2600, 'Extra spot open', 'workshop');
      if (e.type === 'Claimed') say(e, state.colonies.length > 1 ? `Claim registered: claim ${state.colonies.length} of ${state.claimSlots}. This rock is yours too.` : 'Claim registered. This rock is yours.');
      // Clue M1 (M7-WORLD-02): after the claim toast has had its moment.
      if (e.type === 'Claimed' && e.site === HOLLOW_CLUE.site) pipSays(e, HOLLOW_CLUE.text, 7000, HOLLOW_CLUE.short, 'scan', HOLLOW_CLUE.delayMs);
      // Clue M2 (M7-WORLD-03): as Tikk's farewell closes the Ember Run, the first time only (the node pays out once).
      if (e.type === 'ChoiceResolved' && e.dialogue === CINDER_CLUE.dialogue && e.node === CINDER_CLUE.node && this.before?.resolvedChoices[`${e.dialogue}/${e.node}`] === undefined) {
        say(e, `${CINDER_CLUE.speaker}: “${CINDER_CLUE.tikk}”`, 6000, CINDER_CLUE.tikkShort, 'talk', CINDER_CLUE.tikkDelayMs);
        pipSays(e, CINDER_CLUE.pip, 7000, CINDER_CLUE.pipShort, 'scan', CINDER_CLUE.pipDelayMs);
        for (let i = out.length - 2; i < out.length; i++) out[i] = { ...out[i]!, category: 'discovery' };
      }
      if (e.type === 'LaneJumped') say(e, `Lane transit to ${content.systems.get(e.system)!.name}… (${e.fuel} fuel cell${e.fuel === 1 ? '' : 's'} burned)`, 2600, `Lane transit · ${e.fuel} fuel`, 'gate');
      // Arriving, the sector's name shows and fades (M5-HUD-01); the message log keeps the line.
      // A berth's hail (M7-STATION-02: the Foundry's translator lines), once a visit, as the docking starts.
      if (e.type === 'SectorChanged') this.berthHails.clear();
      if (e.type === 'DockingStarted' && e.berth !== null) {
        const hail = content.sectors.get(state.sectorId)?.stations.find((x) => x.id === e.station)?.berths.find((b) => b.id === e.berth)?.hail ?? null;
        if (hail !== null && !this.berthHails.has(hail.text)) {
          this.berthHails.add(hail.text);
          say(e, hail.text, 4200, hail.short, 'talk');
        }
      }
      if (e.type === 'SectorChanged') {
        const to = content.sectors.get(e.to)!;
        out.push({ text: events.some((x) => x.type === 'LaneJumped') ? `Entered ${content.systems.get(to.system)!.name}: ${to.name}` : `Entered ${to.name}`, category: 'discovery', toast: false });
      }
      // The wilds (M6-WORLD-01): PIP warns once per sector, and says so each time he takes the helm at the limit.
      if (e.type === 'EdgeEntered' && e.first) pipSays(e, EDGE_WARNING, 5000, 'PIP: comms end here. The wilds.', 'warn');
      if (e.type === 'ChordNodeEntered' && e.first) pipSays(e, CHORD_NEWS.firstNode, 6000, CHORD_NEWS.firstNodeShort, 'shield');
      if (e.type === 'BellStruck') say(e, CHORD_NEWS.struck, 2600, CHORD_NEWS.struckShort, 'ring');
      if (e.type === 'SeamShown') pipSays(e, CHORD_NEWS.seam, 6000, CHORD_NEWS.seamShort, 'rock');
      if (e.type === 'EdgeRecall') pipSays(e, EDGE_RECALL[state.tick % EDGE_RECALL.length]!, 4000, 'Disengaging. Beacon net ends here.', 'warn');
      if (e.type === 'HazardEntered') {
        const hz = [...content.sectors.values()].flatMap((x) => x.hazards).find((x) => x.id === e.hazard);
        say(e, `Arcshell burning. Get clear of the ${(hz?.name ?? 'heat vent').toLowerCase()}.`, 3000);
      }
      if (e.type === 'Discovered') {
        const here = content.sectors.get(state.sectorId)!;
        const l = here.landmarks.find((x) => x.id === e.landmark) ?? here.stations.find((x) => x.id === e.landmark);
        if (l) say(e, `${l.name} charted`);
      }
      // A sigil sanctum's keeper greets you at the dock (M7-SANCTUM-01).
      if (e.type === 'SanctumHailed') {
        const st = content.sectors.get(state.sectorId)!.stations.find((x) => x.id === e.station);
        if (st?.sanctum) say(e, `${st.sanctum.keeper}: “${st.sanctum.hail}”`, 5000, `${st.sanctum.keeper} hails you`, 'talk');
      }
      if (e.type === 'Salvaged') say(e, `Salvaged ${[e.credits > 0 ? `${e.credits} Cr` : '', ...Object.entries(e.cargo).map(([r, n]) => `${n} ${content.resources.get(r)!.name.toLowerCase()}`)].filter(Boolean).join(', ')}`);
      // Random encounters (M6-WORLD-02): PIP's lines from content/random-encounters.json.
      if (e.type === 'RandomEncounter') {
        const def = content.randomEncounters.encounters.get(e.encounter);
        if (def) pipSays(e, def.announce, 5000, RANDOM_SHORT[e.kind], RANDOM_ICON[e.kind]);
      }
      if (e.type === 'RandomEncounterCleared') {
        const def = content.randomEncounters.encounters.get(e.encounter);
        if (def?.done) pipSays(e, def.done.replaceAll('{credits}', fmt(e.credits)), 4000, `Cleared · +${fmt(e.credits)} Cr`, 'attack');
      }
      if (e.type === 'RandomFindTaken') {
        const def = content.randomEncounters.encounters.get(e.encounter);
        const items = [e.credits > 0 ? `${fmt(e.credits)} Cr` : '', ...Object.entries(e.cargo).map(([r, n]) => `${n} ${content.resources.get(r)!.name.toLowerCase()}`)].filter(Boolean).join(', ') || 'nothing';
        if (def?.done) pipSays(e, def.done.replaceAll('{items}', items), 4000, 'Cargo pod aboard', 'salvage');
        else say(e, `Cargo pod aboard: ${items}`, 4000, 'Cargo pod aboard', 'salvage');
      }
      if (e.type === 'TutorialAdvanced' && e.step === content.tutorialSteps.length - 1 && !state.tutorial.skipped && !events.some((x) => x.type === 'MissionCompleted')) pipSays(e, withControlSide(content.tutorialSteps[e.step]!.text, mirrored));
      const piece = setPieceToast(content, state, e);
      if (piece) say(e, piece.text, piece.ms, piece.short);
      const nacre = chapter6Toast(content, state, e);
      if (nacre) say(e, nacre.text, nacre.ms, nacre.short);
      // A pacifist stage started over (M8-ENDGAME C2; words: the side quests pass of 2026-12-24).
      if (e.type === 'StageReset') {
        const stage = content.missions.get(e.mission)?.stages.find((x) => x.id === e.stage);
        const where = stage ? content.sectors.get(stageSectors(stage, content.sectors)[0] ?? '')?.name : undefined;
        if (where) say(e, `A kill in the ${where}: count restarts`, 3500);
      }
      if (e.type === 'EnemySpawned') this.spawned.set(e.enemy, e.def);
      const wild = e.type === 'EnemyDestroyed' || e.type === 'EnemyLeft' ? content.enemies.get(this.spawned.get(e.enemy) ?? '') : undefined;
      if (e.type === 'EnemySpawned' && state.encounter.wing.some((w) => w.id === e.enemy)) this.wing.add(e.enemy);
      if ((e.type === 'EnemySpawned' || e.type === 'EnemyDestroyed' || e.type === 'EnemyLeft') && this.wing.has(e.enemy)) {
        if (e.type !== 'EnemySpawned') this.wing.delete(e.enemy);
        if (e.type === 'EnemyDestroyed') say(e, wild && (wild.creature || wild.construct) ? `${wild.name} down.` : 'Raider down.', 1600);
        continue;
      }
      // A scripted creature's end (the Glassmother felled or calmed, the Comet Maw lured off) in its own words.
      if ((e.type === 'EnemyDestroyed' || e.type === 'EnemyLeft') && wild?.creature) {
        const how = events.find((x) => x.type === 'EncounterResolved');
        const text = creatureEndToast(content, wild.id, how?.type === 'EncounterResolved' ? how.outcome : e.type === 'EnemyDestroyed' ? 'destroyed' : 'stood-down');
        if (text) say(e, text, 4000);
        continue;
      }
      if (e.type === 'EnemySpawned') {
        const def = content.enemies.get(e.def)!;
        const refuge = homeStation(content, content.sectors.get(state.sectorId)!).station.name;
        const enemy = state.encounter.enemy;
        const checking = enemy !== null && enemy.id === e.enemy && passing(def, enemy, state);
        say(e, def.boss ? `${def.name}, ${def.boss.title}, comes about. Read its telegraphs; break off past its post to retreat.` : checking ? `${def.name} on scope: it is coming to check your transponder. Hold your fire.` : `${def.name} closing in! Tap FIRE, or run for ${refuge}.`, def.boss ? 5000 : checking ? 3200 : 2200, def.boss ? `${def.name} comes about` : checking ? `${def.name} · hold fire` : `${def.name} closing in`, def.boss || !checking ? 'warn' : 'shield');
      }
      if (e.type === 'PatrolHailed') {
        this.hailed.add(e.enemy);
        const def = content.enemies.get(e.def)!;
        say(e, `${def.name}: “${hailOf(def, state)?.text ?? ''}”`, e.warning ? 6000 : 4500);
      }
      if (e.type === 'PatrolProvoked') say(e, `Fired on ${factionName(content, e.faction)}. Their security is shooting back, and they will remember.`, 4500, undefined, 'warn');
      if (e.type === 'EnemyDestroyed') say(e, e.bounty > 0 ? `Pirate destroyed. Bounty +${fmt(e.bounty)} Cr` : 'Ship destroyed. Nobody pays a bounty on this one.', 2200, e.bounty > 0 ? 'Pirate destroyed' : 'Ship destroyed', 'attack');
      if (e.type === 'EnemyLeft') say(e, this.hailed.has(e.enemy) ? 'The patrol moved on.' : e.reason === 'fled' ? 'The pirate limped away.' : 'The pirate broke off.');
      if (e.type === 'ShipDisabled') {
        // Hull breached and towed: the card says why (M6-FEEL-01); the toast and the log carry the same story.
        const defeat = defeatView(content, this.before, state, e);
        out.push({ text: defeat.log, category: 'combat', toast: true, ms: 4000, short: `Hull breached · towed to ${defeat.station}`, icon: 'dock', defeat });
      }
      if (e.type === 'EnemyDisabled') {
        const t = selectTarget(content, state);
        const kinds = [t?.secondary?.kind, t?.tertiary?.kind];
        const board = kinds.includes('board');
        const terms = kinds.includes('surrender');
        say(e, board && terms ? 'Engines and guns down. BOARD it, offer its crew TERMS, or finish it.' : board ? 'Engines and guns down. Close in and BOARD, or finish it.' : terms ? 'Engines and guns down. Offer its crew TERMS, or finish it.' : 'Engines and guns down. Fit a [[BOARDING POD]] to take ships like this.', 4000, board ? 'Disabled · BOARD it' : terms ? 'Disabled · offer TERMS' : 'Engines and guns down', 'disabled');
      }
      if (e.type === 'BoardingStarted') say(e, `Pod attached. Hold position for ${LINK_TICKS / SIM_HZ} seconds.`);
      if (e.type === 'BoardingBroken' && e.reason !== 'cancelled') say(e, { range: 'Boarding link broken: you drifted out of range.', shields: 'Boarding link broken: its arcshell came back.', docked: 'Boarding team recalled.', gone: 'Boarding team recalled.' }[e.reason]);
      if (e.type === 'BoardingRepelled') say(e, 'Boarders repelled: its crew held the bridge.', 4000);
      if (e.type === 'ShipCaptured') say(e, `Captured a ${content.hulls.get(e.hull)!.name}. It is parked at ${stationName(e.station)}.${e.chargeUsed ? ' One [[BOARDING CHARGE]] used.' : ''} Its owners will remember.`, 6000);
      if (e.type === 'ShipSold') say(e, `Broker paid ${fmt(e.credits)} Cr.${e.modulesReturned > 0 ? ` Its ${e.modulesReturned === 1 ? 'module is' : `${e.modulesReturned} modules are`} yours to refit.` : ''}`);
      if (e.type === 'ContractCompleted') say(e, `Contract complete: +${fmt(e.credits)} Cr, +${e.reputation} ${factionName(content, e.faction)} standing.`, 4000, 'Contract complete', 'objective');
      if (e.type === 'ContractAbandoned') say(e, `Contract abandoned. ${factionName(content, e.faction)} standing ${e.reputation}.`);
      if (e.type === 'ReputationBandChanged') {
        const name = factionName(content, e.faction);
        const worse = BANDS.indexOf(e.to) > BANDS.indexOf(e.from);
        const owns = [...content.sectors.values()].some((s) => s.stations.some((st) => st.faction === e.faction));
        const what = { hostile: owns ? 'prices +25% and no work at their stations' : 'their raiders will hunt you', restricted: owns ? 'prices +10% at their stations' : 'one step from open war', neutral: 'standard terms again', trusted: 'prices -5% and an extra job at their stations', allied: 'prices -10% and an extra job at their stations' }[e.to];
        say(e, `${worse ? 'Warning: ' : ''}${name} now ${e.to}. ${what.charAt(0).toUpperCase()}${what.slice(1)}.`, 6000, `${name} now ${e.to}`, worse ? 'warn' : 'faction');
      }
      if (e.type === 'AmendsMade') say(e, `Restitution paid: ${fmt(e.credits)} Cr. ${factionName(content, e.faction)} will deal with you again.`);
      if (e.type === 'ScanPulsed') say(e, e.signals === 0 ? 'Pulse: nothing within 1,500.' : `Pulse: ${e.signals} signal${e.signals === 1 ? '' : 's'} within 1,500${e.newSignals.length > 0 ? ` · ${e.newSignals.length} new` : ''}.`, 2200, e.signals === 0 ? 'Nothing near' : `${e.signals} signal${e.signals === 1 ? '' : 's'}${e.newSignals.length > 0 ? ` · ${e.newSignals.length} new` : ''}`, 'scan');
      if (e.type === 'DeepScanned') {
        const view = selectTarget(content, state);
        say(e, view ? `Deep scan: ${view.name} · ${view.detail}` : 'Deep scan complete.', 4000);
      }
      if (e.type === 'DeepScanBroken' && e.reason === 'range') say(e, 'Deep scan lost: out of range.');
      if (e.type === 'FleetSold') {
        const ship = state.hangar.find((x) => x.id === e.ship);
        say(e, `${ship?.name ?? 'Your ship'} sold ${e.units} ${content.resources.get(e.resource)!.name.toLowerCase()} for ${fmt(e.credits)} Cr`);
      }
      if (e.type === 'FleetJobEnded') {
        const ship = state.hangar.find((x) => x.id === e.ship);
        say(e, e.reason === 'damaged' ? `${ship?.name ?? 'Your ship'} came home damaged: fly it and repair it before its next job.` : `${ship?.name ?? 'Your ship'} is back and standing by.`, 4000);
      }
      if (e.type === 'PhraseLearned') {
        const lang = content.languages.get(e.language)!;
        const p = lang.phrases.find((x) => x.id === e.phrase)!;
        say(e, `${lang.name} phrase learned: [${p.glyphs}] “${p.meaning}” (${e.known}/${lang.phrases.length})`, 4500, `Phrase learned · ${e.known}/${lang.phrases.length}`, 'talk');
      }
      if (e.type === 'FluencyReached') {
        const lang = content.languages.get(e.language)!;
        say(e, `${lang.name} now ${content.fluency.find((r) => r.id === e.rank)!.name}. Klykk favour clauses pay more; translations say more.`, 5000, undefined, 'talk', 4600);
      }
      if (e.type === 'ChatterHeard') {
        const t = translate(content, state, e.utterance);
        say(e, `${t.language.name} on the radio: ${t.tokens.map((x) => `[${x.glyphs}]`).join(' ')} “${t.text}”`, 5000, undefined, 'talk', 2300);
      }
      if (e.type === 'HullBought') say(e, `${content.hulls.get(e.hull)!.name} bought. It waits in the Hangar.`);
      if (e.type === 'ShipSwitched') say(e, `Now flying your ${state.shipName}.`);
      if (e.type === 'Repaired') say(e, `Repaired ${e.hull} hull for ${e.credits} Cr`);
      if (e.type === 'DroneSold') say(e, `Cargo drone sold ${e.units} ${content.resources.get(e.resource)!.name.toLowerCase()} for ${e.credits} Cr`);
      if (e.type === 'DockTraded') {
        const name = content.resources.get(e.resource)!.name.toLowerCase();
        say(e, e.kind === 'sell' ? `Trade dock sold ${e.units} ${name} for ${fmt(e.credits)} Cr` : `Trade dock bought ${e.units} ${name} for ${fmt(e.credits)} Cr`);
      }
      if (e.type === 'FuelRanOut') {
        const rock = content.sectors.get(sectorOfSite(content, e.site))!.claimSites.find((s) => s.id === e.site)!.claimedName;
        const def = state.colonies.find((c) => c.site === e.site)?.buildings.find((b) => b.id === e.building)?.def;
        const building = def === undefined ? undefined : content.buildings.get(def);
        const fuel = building?.fuel ? content.resources.get(building.fuel.resource)!.name.toLowerCase() : 'fuel';
        say(e, `${building?.name ?? 'Reactor'} dark at ${rock}: out of ${fuel}s.`, 4500, undefined, 'warn');
      }
      if (e.type === 'ClaimSlotsRaised') say(e, `Claim licence widened: you may hold ${e.slots} claims.`, 4500);
      if (e.type === 'SupplyUsed') say(e, `${content.supplies.get(e.supply)!.name} used: +${e.hull} hull`);
      if (e.type === 'ModuleGiven') say(e, `${content.modules.get(e.module)!.name} is yours. Fit it in the [[WORKSHOP]].`, 4000);
      if (e.type === 'BuildingGranted') say(e, `${content.buildings.get(e.building)!.name} parts at your rock: the next one you build is free.`, 4000);
      if (e.type === 'DroneGiven') {
        const name = content.drones.get(e.def)!.name;
        say(e, e.drone !== null ? `${name} delivered. Give it a job: [[MANAGE]] at your rock.` : `Drone bay full: the ${name.toLowerCase()} came as ${fmt(e.credits)} Cr instead.`, 4000);
      }
      if (e.type === 'HullGranted') say(e, e.ship !== null ? `${content.hulls.get(e.hull)!.name} parked at ${stationName(e.station)}: it is yours.` : `${content.hulls.get(e.hull)!.name} paid out as ${fmt(e.credits)} Cr: you fly one already, or have no free berth.`, 4500);
      if (e.type === 'CreditsPaid') say(e, `Paid ${fmt(e.credits)} Cr`);
      if (e.type === 'EnemySurrendered') say(e, `Terms accepted: the crew took ${fmt(e.credits)} Cr and abandoned ship. Your ${content.hulls.get(e.hull)!.name} is parked at ${stationName(e.station)}.`, 6000);
      if (e.type === 'WreckRecovered') say(e, `Tow attached. The ${content.hulls.get(e.hull)!.name} will wait in the hangar at ${stationName(e.station)}${e.credits > 0 ? ` (tow ${fmt(e.credits)} Cr)` : ''}.`, 5000);
      if (e.type === 'BossPhaseChanged') {
        const phase = content.enemies.get(e.def)!.boss!.phases[e.phase]!;
        say(e, `${content.enemies.get(e.def)!.name} regroups: ${phase.name}. Watch for the telegraph.`, 4000);
      }
      if (e.type === 'EncounterWithdrew') say(e, 'It pulls back to its post. Repair, then come back: it will be waiting.', 4500);
      if (e.type === 'HullGiven') say(e, `${content.hulls.get(e.hull)!.name} parked in your hangar${e.credits > 0 ? ` for ${fmt(e.credits)} Cr` : ''}.`, 4000);
      if (e.type === 'GoodsGiven' && e.toStorage === 0 && e.toHold > 0) say(e, `+${e.toHold} ${content.resources.get(e.resource)!.name.toLowerCase()} in the hold`);
    }
    // Mission news last, one message per batch, most important first: a completion, then a call, then an objective.
    const missionDone = events.find((e) => e.type === 'MissionCompleted');
    const call = events.find((e) => e.type === 'TransmissionQueued');
    // A required objective is the news when one finishes with an optional one (the vault opening, not its sentries).
    // An elective's objectives say the mission event with the elective's id (M8-ENDGAME E1b).
    const stagesOf = (id: string) => content.missions.get(id)?.stages ?? content.electives.get(id)?.stages ?? [];
    const objectiveDef = (e: GameEvent) => (e.type === 'ObjectiveCompleted' ? stagesOf(e.mission).flatMap((x) => x.objectives).find((x) => x.id === e.objective) : undefined);
    const finished = [...events].reverse().filter((e) => e.type === 'ObjectiveCompleted');
    const objective = finished.find((e) => objectiveDef(e)?.optional === false) ?? finished[0];
    if (missionDone && missionDone.type === 'MissionCompleted') {
      const def = content.missions.get(missionDone.mission)!;
      say(missionDone, `Mission complete: ${def.title}. ${def.rewardText}.`, 4500, 'Mission complete', 'objective');
      if (call && call.type === 'TransmissionQueued') say(call, `Incoming transmission: ${speakerOf(call.dialogue)}. Tap COMMS.`, 3500, `Call from ${speakerOf(call.dialogue)}`, 'talk', 4600);
    } else if (call && call.type === 'TransmissionQueued') {
      say(call, `Incoming transmission: ${speakerOf(call.dialogue)}. Tap COMMS.`, 3500, `Call from ${speakerOf(call.dialogue)}`, 'talk');
    } else if (objective && objective.type === 'ObjectiveCompleted') {
      const o = stagesOf(objective.mission).flatMap((x) => x.objectives).find((x) => x.id === objective.objective);
      if (o) say(objective, `Done: ${o.text}`, 2200, `Done · ${o.short ?? 'objective'}`, 'objective');
    }
    // Clue M3 (M7-WORLD-04): after Sorrel's call is announced, once a save (the stage completes once on any route).
    if (events.some((e) => e.type === 'MissionStageCompleted' && e.mission === ARMADA_CLUE.mission && e.stage === ARMADA_CLUE.stage)) {
      out.push({ text: plainText(ARMADA_CLUE.text), category: 'discovery', toast: true, ms: 8000, short: ARMADA_CLUE.short, icon: 'scan', delayMs: ARMADA_CLUE.delayMs, pip: true });
    }
    // Clue M4 (M7-WORLD-06), once a save: at the camp while 4.1 is under way, else at registration (the fallback).
    const camp = events.some((e) => e.type === 'Salvaged' && e.landmark === CROWN_CLUE.landmark) && state.missions.active[CROWN_CLUE.mission] !== undefined;
    const registered = events.some((e) => e.type === 'MissionStageCompleted' && e.mission === CROWN_CLUE.mission && e.stage === CROWN_CLUE.stage) && state.flags[`salvaged.${CROWN_CLUE.landmark}`] !== true;
    if (camp || registered) {
      out.push({ text: plainText(camp ? CROWN_CLUE.camp : CROWN_CLUE.file), category: 'discovery', toast: true, ms: 8000, short: CROWN_CLUE.short, icon: 'scan', delayMs: camp ? CROWN_CLUE.campDelayMs : CROWN_CLUE.fileDelayMs, pip: true });
    }
    // Clue M5 (M7-WORLD-07): at the First Haul's bins while the core stage is open, else when the core stage completes.
    const pale = paleClue(content, state, events);
    if (pale !== null) out.push({ text: plainText(pale.text), category: 'discovery', toast: true, ms: 8000, short: PALE_CLUE.short, icon: 'scan', delayMs: pale.delayMs, pip: true });
    // The first made ship kept (M7-WORLD-07): after the chapter's own news.
    if (events.some((e) => e.type === 'MissionRouteTaken' && e.mission === FIRST_SHIP_KEPT.mission && e.stage === FIRST_SHIP_KEPT.stage && e.route === FIRST_SHIP_KEPT.route)) {
      out.push({ text: plainText(FIRST_SHIP_KEPT.text), category: 'discovery', toast: true, ms: 7000, short: FIRST_SHIP_KEPT.short, icon: 'scan', delayMs: FIRST_SHIP_KEPT.delayMs, pip: true });
    }
    // Clue M6 (M7-WORLD-08): after the mission's own news and calls, once a save (each stage completes once on any route).
    const stageDone = (p: { readonly mission: string; readonly stage: string }): boolean => events.some((e) => e.type === 'MissionStageCompleted' && e.mission === p.mission && e.stage === p.stage);
    for (const p of [NACRE_CLUE.glass, NACRE_CLUE.heart]) {
      if (stageDone(p)) out.push({ text: plainText(p.text), category: 'discovery', toast: true, ms: 8000, short: p.short, icon: 'scan', delayMs: p.delayMs, pip: true });
    }
    if (stageDone(NACRE_CLUE.quill)) {
      out.push({ text: plainText(`${NACRE_CLUE.quill.speaker}: “${NACRE_CLUE.quill.text}”`), category: 'discovery', toast: true, ms: 8000, short: NACRE_CLUE.quill.short, icon: 'talk', delayMs: NACRE_CLUE.quill.delayMs });
    }
    if (stageDone(RELAY_CLUE)) out.push({ text: plainText(RELAY_CLUE.text), category: 'discovery', toast: true, ms: 8000, short: RELAY_CLUE.short, icon: 'scan', delayMs: RELAY_CLUE.delayMs, pip: true });
    // Chapter 8 (M8-CAMPAIGN T6b): the Archive's register and the Guardian on their stages; the Heart's record after it closes.
    for (const p of [ARCHIVE_CLUE, GUARDIAN_NEWS]) {
      if (stageDone(p)) out.push({ text: plainText(p.text), category: 'discovery', toast: true, ms: 8000, short: p.short, icon: 'scan', delayMs: p.delayMs, pip: true });
    }
    if (events.some((e) => e.type === 'DialogueClosed' && e.dialogue === HEART_CLUE.dialogue) && this.before?.flags[`dialogue.done.${HEART_CLUE.dialogue}`] !== true) {
      out.push({ text: plainText(HEART_CLUE.text), category: 'discovery', toast: true, ms: 8000, short: HEART_CLUE.short, icon: 'scan', delayMs: HEART_CLUE.delayMs, pip: true });
    }
    this.before = state;
    return out;
  }
}
