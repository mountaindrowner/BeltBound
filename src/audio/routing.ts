import { enemyIntent, gunsLive, isDisabled, playerGunsOn } from '../domain/combat.ts';
import { SIM_HZ } from '../domain/clock.ts';
import type { Content } from '../domain/content-types.ts';
import { hazardAt } from '../domain/hazards.ts';
import type { GameEvent, GameState } from '../domain/state.ts';
import { shipStats } from '../domain/stats.ts';
import { hostileById, hostiles } from '../domain/hostiles.ts';
import { pilotGuns, type AimInput } from '../domain/aim.ts';
import { rockBreakEvents } from '../render/rock-break.ts';
import { HITSTOP } from '../render/hit-juice.ts';
import type { DamageType } from '../domain/content-types.ts';
import { volleyVoice, type Edition, type WeaponFamily } from './weapon-voice.ts';

/**
 * What the game should sound like, decided from events and state only. Pure:
 * no audio API here, so every rule is testable. The engine (platform) plays
 * what this module asks for.
 */

/**
 * The cue for one game event, or null when the event is deliberately silent.
 * The switch is exhaustive: a new event type does not compile until someone
 * decides how it sounds.
 */
export function cueForEvent(e: GameEvent): string | null {
  switch (e.type) {
    // A xenon pocket captured has its own sound (M5-ART-03 batch); every other ore the pickup.
    case 'OreExtracted': return e.resource === 'resource.xenon-gas' ? 'mining.xenon' : 'mining.pickup';
    case 'MiningStarted': return null; // the mining loop starts instead
    case 'MiningStopped': return e.reason === 'cargo-full' ? 'mining.full' : null;
    case 'Docked': return 'ship.dock';
    case 'Undocked': return 'ship.undock';
    // The docking sequence (M7-STATION-PILOT, synthesised prototype cues): traffic control's two-note clear on the
    // autopilot taking the helm, the berth door's motor as the ship goes in, the clamps closing before the dock's own
    // lock thunk (`Docked`); leaving, the engines spool (`Undocked`) and the clamps let go as the ship starts to move. A
    // skip, a hand dock's start (the door follows at once), the swing round and the berth left behind are quiet.
    case 'DockingStarted': return e.mode === 'auto' ? 'dock.cleared' : null;
    case 'DockingPhase': return e.phase === 'enter' ? 'dock.door' : e.phase === 'lock' ? 'dock.clamp' : e.phase === 'out' ? 'dock.release' : null;
    case 'DockingSkipped': return null;
    case 'BerthCleared': return null;
    case 'Sold': return 'ui.confirm';
    case 'Bought': return 'ui.confirm';
    case 'ModuleBought': return 'ui.confirm';
    case 'ModuleInstalled': return 'ui.snap';
    case 'ExtraSpotOpened': return 'ui.snap';
    case 'ModuleRemoved': return 'ui.snap';
    // Dialogue ids are namespaced by speaker: Klykk click, PIP chirps, people come in over a radio hiss.
    case 'DialogueOpened': return e.dialogue.startsWith('dialogue.brrk.') ? 'alien.klykk' : e.dialogue.startsWith('dialogue.pip.') ? 'comms.pip' : 'comms.open';
    case 'ChoiceResolved': return 'ui.select';
    case 'DialogueClosed': return null;
    // PIP chirps when a coached step is done; a lesson put away by hand is silent (the button already clicked).
    case 'TutorialAdvanced': return 'comms.pip';
    case 'LessonLearned': return e.dismissed ? null : 'comms.pip';
    case 'TutorialReplayed': return e.step === null && !e.finished ? null : 'comms.pip';
    case 'TargetChanged': return e.target === null ? null : 'ui.select';
    case 'Claimed': return 'industry.claim';
    case 'Built': return 'industry.built';
    case 'RecipeSet': return 'ui.select';
    case 'Transferred': return 'ui.confirm';
    // An assembler step (circuits, lattice, cores, chassis, coils) sounds like the assembler; other machines the batch.
    case 'BatchFinished': return ASSEMBLER_RECIPES.has(e.recipe) ? 'industry.assembler' : LAB_RECIPES.has(e.recipe) ? 'lab.process' : 'industry.batch';
    case 'DroneBought': return 'ui.confirm';
    case 'DroneAssigned': return 'ui.select';
    case 'DroneMined': return null; // drones work far away; the colony is not a soundtrack
    case 'DroneSold': return 'industry.drone';
    // Wild creatures, a boss's limbs (the Glassmother's, the Heart Guardian's vanes) and Meridian beacons and emitters come out quietly (they are not raiders); a vault sentry wakes with its own sound.
    case 'EnemySpawned': return e.def.startsWith('enemy.fauna.') || e.def === 'enemy.creature.glassmother-limb' || e.def === 'enemy.meridian.beacon' || e.def === 'enemy.meridian.guardian-vane' || e.def === 'enemy.meridian.emitter' ? null : e.def === 'enemy.meridian.sentry' ? 'vault.sentry' : 'combat.alarm';
    case 'EnemyDestroyed': return 'combat.explosion';
    case 'EnemyLeft': return null;
    // A patrol's hail comes in over the radio; firing on one sounds the alarm a raider would.
    case 'PatrolHailed': return 'comms.open';
    case 'PatrolProvoked': return 'combat.alarm';
    case 'EnemyDisabled': return 'combat.disabled';
    case 'ShipHit': return e.hull > 0 ? 'combat.hull-hit' : 'combat.shield-hit';
    case 'ShipDisabled': return 'ship.towed';
    case 'FiringChanged': return null; // the weapon cadence speaks for itself
    case 'BoardingStarted': return 'combat.boarding';
    case 'BoardingBroken': return e.reason === 'cancelled' ? 'ui.back' : 'ui.invalid';
    case 'BoardingRepelled': return 'ui.invalid';
    case 'ShipCaptured': return 'combat.captured';
    case 'ShipSold': return 'ui.reward';
    case 'HullBought': return 'ui.reward';
    case 'ShipSwitched': return 'ui.snap';
    case 'Repaired': return 'ui.confirm';
    case 'SectorChanged': return null; // the jump or lane cue plays on the way out
    case 'LaneJumped': return 'ship.lane';
    case 'Discovered': return 'explore.discovery';
    case 'Salvaged': return 'explore.salvage';
    // Random encounters (M6-WORLD-02): a hostile one sounds through its ships' EnemySpawned; the call and a find get the comms cue.
    case 'RandomEncounter': return e.kind === 'distress' || e.kind === 'salvage' || e.kind === 'checkpoint' ? 'comms.open' : null;
    case 'RandomEncounterCleared': return e.credits > 0 ? 'ui.reward' : null;
    case 'RandomFindTaken': return 'explore.salvage';
    case 'ContractAccepted': return 'ui.confirm';
    case 'ContractDeclined': return 'ui.back';
    case 'ContractCompleted': return 'ui.reward';
    case 'ContractAbandoned': return 'ui.back';
    case 'ReputationChanged': return null; // band changes get the cue
    case 'ReputationBandChanged': return rank(e.to) > rank(e.from) ? 'faction.better' : 'faction.worse';
    case 'AmendsMade': return 'ui.confirm';
    case 'ScanPulsed': return 'explore.scan';
    case 'DeepScanStarted': return null; // the deep-scan loop runs instead
    case 'DeepScanned': return 'explore.discovery';
    case 'DeepScanBroken': return e.reason === 'range' ? 'ui.invalid' : null;
    case 'CaptainHired': return 'ui.confirm';
    case 'JobAssigned': return 'ui.confirm';
    case 'JobRecalled': return 'ui.back';
    case 'FleetSold': return 'industry.drone';
    case 'FleetJobEnded': return e.reason === 'damaged' ? 'ui.invalid' : 'ui.select';
    case 'HazardEntered': return 'explore.heat';
    case 'PhraseLearned': return 'alien.phrase';
    case 'FluencyReached': return 'ui.reward';
    case 'ChatterHeard': return 'alien.klykk';
    case 'PhrasebookBought': return 'ui.confirm';
    case 'MissionStarted': return null; // the transmission that comes with it has the cue
    case 'ObjectiveCompleted': return 'mission.objective';
    case 'MissionStageCompleted': return null;
    case 'MissionCompleted': return 'mission.complete';
    case 'MissionPinned': return null;
    case 'TransmissionQueued': return 'comms.incoming';
    case 'SupplyGiven': return null;
    case 'SupplyUsed': return 'ui.confirm';
    case 'ModuleGiven': return null;
    case 'GoodsGiven': return null;
    case 'CargoHandedOver': return 'ui.confirm';
    case 'MissionRouteTaken': return null; // the stage's objective cue already plays
    case 'BuildingGranted': return null; // arrives with the mission's transmission
    case 'DroneGiven': return 'ui.reward';
    case 'HullGiven': return 'ui.reward';
    case 'HullGranted': return 'ui.reward';
    case 'CreditsPaid': return 'ui.confirm';
    case 'EnemySurrendered': return 'combat.captured';
    case 'WreckRecovered': return 'explore.salvage';
    case 'EncounterArmed': return null; // the transmission that arms it has the cue
    case 'EncounterEngaged': return null; // EnemySpawned sounds the alarm
    case 'EncounterWithdrew': return 'ui.back';
    case 'EncounterResolved': return e.outcome === 'stood-down' ? null : e.outcome === 'pacified' ? 'creature.glass-calm' : 'mission.objective';
    case 'BossPhaseChanged': return 'combat.boss-phase';
    case 'ClaimSlotsRaised': return null; // arrives with the mission reward's cue
    case 'FuelLoaded': return null; // a reactor taking its next cell is routine
    case 'FuelRanOut': return 'ui.invalid';
    case 'RouteSet': return 'ui.select';
    case 'DockTraded': return 'industry.drone';
    case 'FleetBought': return 'industry.drone';
    // A boss's escorts come out with an alarm; its shield wall failing and coming back are the subsystem's two beats.
    case 'EscortsLaunched': return 'combat.alarm';
    case 'GeneratorDown': return 'combat.disabled';
    case 'GeneratorRestored': return 'combat.telegraph';
    case 'RamHit': return 'combat.explosion';
    case 'ScenarioArmed': return null; // the transmission that arms it has the cue
    case 'ScenarioStarted': return e.kind === 'convoy' ? 'comms.open' : 'combat.alarm';
    case 'ScenarioPaused': return 'ui.back';
    case 'ScenarioEnded': return e.outcome === 'stopped' ? null : e.outcome === 'arrived' || e.outcome === 'held' || e.outcome === 'escaped' ? 'mission.objective' : 'faction.worse';
    case 'WaveLaunched': return null; // each raider's EnemySpawned sounds the alarm
    case 'AllyHit': return null; // drawn, not heard: your own hits keep the hit sounds
    case 'AllyLost': return 'combat.explosion';
    case 'StructureHit': return null; // the integrity bar and the zone ring show it
    case 'RunWaypoint': return 'ui.confirm';
    // M4-13: heat, subsystems, missiles, the phase screen. Hits keep the hit sounds; the HUD carries the rest.
    // M5-AUDIO-01 gave these their own sounds (restored subsystems and the phase screen dropping are state edges: see systemCues).
    case 'Overheated': return 'combat.overheat';
    // Charge and release (M7-COMBAT-STYLES): the overhold's lockout sounds through its Overheated event, and a charge
    // starting or dropped is silent. Since M7-COMBAT-POLISH the release is the guns' own (`volleyLayers`, in
    // `combatLayers`): it was the railgun's crack for a full volley and the autocannon's shot for a lighter one.
    case 'ChargeStarted': return null;
    case 'ChargeLost': return null;
    case 'VolleyFired': return null;
    case 'HeatRecovered': return 'combat.cooldown';
    case 'SubsystemDown': return 'combat.subsystem-down';
    case 'MissileLaunched': return 'combat.missile-launch'; // M7-COMBAT-HANDSON: your racks launch on a press, so each launch sounds
    case 'MissileIntercepted': return 'combat.point-defence';
    case 'MissileHit': return e.target === 'player' ? null : 'combat.missile-hit'; // a hit on you is a ShipHit
    // Hits on a hostile, the surface they land on: its shield shimmering (it resists), armour turning the shot, or since
    // M7-COMBAT-OOMPH the bare hull's clank (it was drawn, not heard). The gun's own impact is layered on by `combatLayers`.
    case 'HostileHit': return e.shield > 0 ? 'combat.shield-resist' : e.deflected > 0 ? 'combat.deflect' : 'combat.hull-clank';
    case 'PhaseActivated': return 'combat.phase-on';
    case 'PhaseEvaded': return null;
    // M4-15b chapter 5 mechanics, with the M5-ART-03 batch's cues: a band's telegraph and its ice hitting you; the Maw
    // cracking (plates breaking), swallowing a lure; the expedition departing; the shipyard's stages.
    case 'BandWarning': return 'hazard.band-warning';
    case 'BandEntered': return 'hazard.band-hit';
    case 'BandCleared': return null; // the HUD line clears
    // M6-WORLD-01: PIP speaks up at the edge of the beacon net (the first time in a sector) and when he takes the helm.
    case 'EdgeEntered': return e.first ? 'comms.pip' : null;
    case 'EdgeRecall': return 'comms.pip';
    case 'EdgeReleased': return null; // the HUD line clears
    case 'RockBumped': return e.speed >= 30 ? 'ui.snap' : null;
    case 'PlatesBroken': return 'creature.maw-crack';
    case 'PlatesRegrown': return 'combat.telegraph';
    case 'LureReleased': return 'creature.maw-swallow';
    case 'ExpeditionOffered': return null; // arrives with its transmission
    case 'ExpeditionLaunched': return 'expedition.launch';
    case 'ExpeditionEvent': return 'comms.open';
    case 'ExpeditionCompleted': return 'mission.objective';
    case 'ExpeditionRecalled': return 'ui.back';
    case 'HaulDelivered': return null; // the sale's own cue plays
    case 'HaulCheckpoint': return 'mission.objective';
    case 'CoolantVented': return 'combat.cooldown';
    case 'EscortHired': return 'ui.confirm';
    case 'EscortLost': return 'combat.explosion';
    // The allied wing (M8-ENGINE): a ship lost sounds like an escort's; joining and leaving are told in words.
    case 'WingShipLost': return 'combat.explosion';
    case 'WingJoined': return null;
    case 'WingLeft': return null;
    case 'EscortHit': return null; // drawn, not heard
    case 'EscortCovered': return null;
    case 'EscrowSettled': return e.reason === 'delivered' ? 'ui.reward' : e.reason === 'wiped-out' ? 'faction.worse' : 'ui.confirm';
    case 'YardQueued': return 'industry.shipyard';
    case 'YardCancelled': return 'ui.back';
    case 'HullManufactured': return 'industry.hull-complete';
    case 'HullContracted': return 'industry.hull-complete';
    case 'VoucherGranted': return null; // arrives with the mission reward's cue
    case 'BlueprintLearned': return null;
    // M4-17b chapter 6 mechanics, with the M5-ART-04 batch's cue ids (synthesised fallbacks in content/audio.json).
    case 'OrganismScanned': return 'scan.organism';
    case 'Catalogued': return null; // the scan's own cue plays
    case 'FaunaRoused': return e.def === 'enemy.fauna.shardling' ? 'fauna.shardling' : e.def === 'enemy.fauna.armored-crawler' ? 'fauna.crawler-shell' : e.def === 'enemy.fauna.lurker' ? 'fauna.tendril-hiss' : 'combat.telegraph';
    case 'FaunaCalmed': return null;
    case 'ShellCracked': return 'fauna.crawler-shell';
    case 'ShellClosed': return null;
    case 'SporesHit': return 'fauna.spore-burst';
    case 'SporesCleared': return null; // the HUD line clears
    case 'SpoilsTaken': return e.units > 0 ? 'mining.pickup' : e.credits > 0 ? 'ui.reward' : null;
    case 'LimbBroken': return 'creature.glass-shatter';
    case 'NoduleScanned': return 'scan.organism';
    case 'BeaconDown': return 'combat.disabled';
    case 'Rescued': return 'mission.objective';
    case 'VaultArmed': return null;
    case 'VaultConsolePowered': return 'vault.power-route';
    case 'VaultSurge': return 'vault.sentry';
    case 'VaultOpened': return 'vault.open';
    case 'VaultStood': return null;
    case 'SentryDown': return 'combat.disabled';
    case 'GlyphRevealed': return 'vault.console';
    // Falserocks (M6-FAUNA-MIMIC): the crust cracks, the moon rolls, mites skitter onto the hull.
    case 'FalserockWoke': return e.kind === 'moon' ? 'fauna.moon-roll' : e.kind === 'mites' ? 'fauna.mite-skitter' : 'fauna.crust-crack';
    case 'FalserockStirred': return 'fauna.stir';
    case 'FalserockDisturbed': return 'fauna.stir';
    case 'FalserockSettled': return null;
    case 'BioReading': return 'scan.organism';
    case 'MiteLatched': return 'fauna.mite-skitter';
    case 'MitesDropped': return null;
    case 'PilotSet': return null;
    case 'FireModeSet': return null;
    // M6-COMBAT-04: a hostile shot going past you whooshes (at most one in 0.4 s); your own misses stay silent, so your
    // fire still sounds as big as it looks (M6-COMBAT-03). Side thrusters cough.
    case 'ShotMissed': return e.target === 'player' ? 'combat.near-miss' : null;
    case 'Strafed': return 'ship.strafe';
    // M7-COMBAT-FEEL: a clean dodge through a charge telegraph whooshes once over the near-miss whooshes of its volley.
    case 'VolleyDodged': return 'combat.dodge';
    case 'ShotLanded': return null; // ShipHit and HostileHit carry the hit sounds
    // M7-SIGILS-01 spells, with the humstone shimmer since R6 (src/audio/shimmer.ts): each keeps the recorded sound it
    // borrowed (the glass chime, the phase screen, the ion shot, the explosion) as its own cue with a tuned layer on top.
    case 'SpellCast': return e.spell === 'fold' ? 'spell.fold' : 'spell.cast';
    case 'ArcChained': return e.links.length > 0 ? 'spell.arc' : null;
    case 'SeedCollapsed': return null; // the burst carries the sound
    case 'SeedBurst': return 'spell.sunseed';
    case 'Folded': return null; // the cast's cue plays
    // The shield's hit sound plays as well; the ripple runs up the humstone scale over it.
    case 'WardRippled': return 'spell.ripple';
    // M7-SANCTUM-01: a sanctum's keeper greets you with the glass chime (a Quor speaks in pitch).
    case 'SanctumHailed': return 'creature.glass-chime';
    // M7-ALIEN-01, the Quor chord field: existing cues until it gets its own (a struck bell rings like the glass chime).
    case 'ChordNodeEntered': return e.first ? 'comms.pip' : null;
    case 'BellStruck': return 'creature.glass-chime';
    case 'StandingNode': return null; // the seam's discovery cue plays
    case 'SeamShown': return 'explore.discovery';
    // Rock capture (M7-WORLDBREAKER-03, synthesised prototype cues): the jaws close and lock, the cutters bite, the
    // pins pull and the rams hiss open, the cradle ram's slow push at the dock (its sale's coins layered on, below), a
    // dry crack when a hit chips the held rock and a deep one when it splits. Crushed ore sounds through `OreExtracted`;
    // a crush stopping and the rock ground away are told by the HUD (the cutters falling silent is the sound).
    case 'RockGrabbed': return 'mining.jaws-clamp';
    case 'RockChipped': return 'mining.rock-chip';
    case 'RockCracked': return 'mining.rock-crack';
    case 'RockReleased': return 'mining.jaws-release';
    case 'CrushStarted': return 'mining.rock-crush';
    case 'CrushStopped':
    case 'RockCrushed':
      return null;
    case 'RockDelivered': return 'mining.rock-handover';
    // M8-ENDGAME E1a: silent for now; the endgame's tickets (U1, U2, B2) give these their cues, toasts and PIP lines.
    case 'StageReset':
    case 'MasteryPartDone':
    case 'MasteryGoalDone':
    case 'MasterySummary':
    case 'ModuleManufactured':
    case 'LiverySet':
    case 'TitleSet':
    case 'DecalSet':
    case 'ElectiveStarted':
    case 'ElectiveConditionBroken':
    case 'ElectiveCompleted':
    case 'ElectiveEnded':
      return null;
    default: {
      const unhandled: never = e;
      return unhandled;
    }
  }
}

const rank = (band: 'hostile' | 'restricted' | 'neutral' | 'trusted' | 'allied'): number => ['hostile', 'restricted', 'neutral', 'trusted', 'allied'].indexOf(band);

/** A Gate jump plays its cue; a lane jump has its own (LaneJumped), so it is skipped here. */
/** Assembler recipes (content/recipes.json, machine "assembler"): their batches have the assembler's own sound. */
const ASSEMBLER_RECIPES: ReadonlySet<string> = new Set(['recipe.optical-lattice', 'recipe.circuits', 'recipe.power-core', 'recipe.drone-chassis', 'recipe.shield-coil']);
/** Advanced lab recipes (machine "lab", M4-17b): their batches have the lab's sound. */
const LAB_RECIPES: ReadonlySet<string> = new Set(['recipe.adaptive-plate', 'recipe.relic-core', 'recipe.phase-matrix']);

/**
 * Cues that depend on what an event is about, not only its kind (M4-15b): a creature boss's phase change cracks
 * rather than sounding the raider's phase cue, and hits on a creature have its own hit sound (rate-limited by
 * MIN_GAP_MS). Everything else is `cueForEvent`. The director calls this one.
 */
export function cueForEventIn(content: Content, state: GameState, e: GameEvent): string | null {
  // The Glassmother chimes into each stage of its telegraph pattern; the Maw cracks.
  if (e.type === 'BossPhaseChanged' && content.enemies.get(e.def)?.creature) return GLASS.has(e.def) ? 'creature.glass-chime' : 'creature.maw-crack';
  if (e.type === 'HostileHit') {
    const enemy = hostileById(state, e.enemy);
    // The Maw's hit sound is its own; glass and fauna use the ordinary shimmer and ricochet, but no plate clank (they
    // are not metal: the gun's impact alone is heard on them).
    if (enemy !== null && enemy.def === 'enemy.creature.comet-maw') return 'creature.maw-hit';
    if (e.shield === 0 && e.deflected === 0 && organic(content, enemy?.def ?? null)) return null;
  }
  return cueForEvent(e);
}

/**
 * Cues layered on an event's own cue (M7-COMBAT-FEEL): a kill plays the recorded explosion and, under it, a heavier
 * synthesised boom (a sub drop, a long rumble and a rattle of debris), so a kill lands harder than a hit.
 */
export function extraCuesForEvent(e: GameEvent): readonly string[] {
  if (e.type === 'RockDelivered') return [ROCK_SALE_CUE];
  return e.type === 'EnemyDestroyed' ? [KILL_BOOM_CUE] : [];
}

/** A rock sold whole (M7-WORLDBREAKER-03): the register's coins after the hand-over's push (the cue starts late). */
export const ROCK_SALE_CUE = 'mining.rock-sale';

export const KILL_BOOM_CUE = 'combat.kill-boom';

/** M7-PHYS-01-ROCKS: a soft crack at each crack step of a rock you mine, a deeper break when it splits at the end. */
export const SEAM_CRACK_CUE = 'mining.seam-crack';
export const ROCK_BREAK_CUE = 'mining.rock-break';

/**
 * The rock sounds of one batch of events (M7-PHYS-01-ROCKS): the same crack steps and breaks the flight scene draws
 * (`rockBreakEvents` in src/render/rock-break.ts), so the sound lands on the frame the crack grows. Your beam only:
 * drones work silently (the colony is not a soundtrack); the Worldbreaker's held rock keeps its own chip and crack
 * (`mining.rock-chip`, `mining.rock-crack`); a Falserock never cracks like ore. A break sounds once, without the crack
 * step that reached it. Spaced by MIN_GAP_MS.
 */
export function rockCues(content: Content, state: GameState, events: readonly GameEvent[]): readonly string[] {
  let crack = false;
  let broke = false;
  for (const r of rockBreakEvents(content, state, events)) {
    if (r.by !== 'ship') continue;
    if (r.kind === 'break') broke = true;
    else crack = true;
  }
  return broke ? [ROCK_BREAK_CUE] : crack ? [SEAM_CRACK_CUE] : [];
}

/**
 * The station terminal's hand controls (M7-PHYS-03-STAMP, docs/design/interactive-physicality-2026-12.md §5 proposal 3):
 * the rubber stamp's thunk as it lands on a sold good or a taken contract, and the Undock lever's heavy clunk as it
 * catches. The panel plays them itself (src/ui/panels.ts), not from an event: a stamp lands only when its command went
 * through, and the lever clunks on the pull. The ids are fixed: the haptics router keys on them. The event's own cue
 * (`Sold`, `ContractAccepted`: the confirm; `Undocked`: the engines) still plays with them.
 */
export const STAMP_CUE = 'ui.stamp';
export const LEVER_CUE = 'ui.lever';
/** A part slamming onto the ship in the Workshop (M6-UI-STATION; owner: "there should be an obvious sound effect"). */
export const FIT_CUE = 'ui.fit';

/** A physical control on the monitor. */
export type MonitorControl = 'stamp' | 'lever' | 'fit';

/** The cue a monitor control plays. */
export function cueForControl(control: MonitorControl): string {
  return control === 'stamp' ? STAMP_CUE : control === 'fit' ? FIT_CUE : LEVER_CUE;
}

export function jumpCue(events: readonly GameEvent[]): string | null {
  if (!events.some((e) => e.type === 'SectorChanged')) return null;
  return events.some((e) => e.type === 'LaneJumped') ? null : 'ship.jump';
}

/** Shortest gap between two plays of the same cue, so per-tick events cannot machine-gun. */
export const MIN_GAP_MS: Readonly<Record<string, number>> = {
  'mining.pickup': 110,
  // A wave launches several raiders in one tick: one alarm.
  'combat.alarm': 400,
  'combat.explosion': 120,
  // A hostile's continuous fire lands every tick: its shot sound and your hit sounds are spaced so your own guns (two a
  // second on the starter cannon) are not buried under them (M6-COMBAT-03, docs/testing/evidence/m6-combat-03/report.md).
  'combat.shield-hit': 220,
  'combat.hull-hit': 220,
  'combat.enemy-fire': 250,
  // A near miss whooshes past at most every 0.4 s, under the hit sounds (M6-COMBAT-04).
  'combat.near-miss': 400,
  // M7-COMBAT-FEEL: two raiders dodged in one tick make one whoosh; two kills in one tick one heavy boom.
  'combat.dodge': 300,
  'combat.kill-boom': 250,
  // Once per engagement anyway (src/application/combat-clarity.ts); the gap only guards a double call.
  'combat.engaged': 2000,
  'industry.drone': 400,
  'ui.select': 60,
  // A burst of fast sales stamps as fast as the finger: one thunk per landing, never two on one frame.
  'ui.stamp': 50,
  'ui.lever': 200,
  'ui.fit': 200,
  // Hostile hits arrive every tick a gun connects: the surface they land on, spaced so a plasma lance's burn is a
  // run of hits, not a buzz (M7-COMBAT-OOMPH: every hit heard; was 650 and 450 ms when only some hits sounded).
  'combat.shield-resist': 300,
  'combat.deflect': 250,
  'combat.hull-clank': 130,
  // M7-COMBAT-OOMPH impacts: a gun's own hit, at most about seven a second each (a plasma lance's beat); the heavy forms
  // and the crunch a little further apart; the groan only guards a double call (it plays once per hostile anyway).
  'combat.impact-autocannon': 140,
  'combat.impact-autocannon-light': 120,
  'combat.impact-pulse': 140,
  'combat.impact-pulse-light': 120,
  'combat.impact-ion': 140,
  'combat.impact-ion-light': 120,
  'combat.impact-railgun': 200,
  'combat.impact-railgun-light': 140,
  'combat.impact-missile': 160,
  'combat.impact-missile-light': 140,
  'combat.impact-plasma': 150,
  'combat.impact-plasma-light': 130,
  'combat.impact-crunch': 220,
  'combat.hull-groan': 600,
  // Hits you take: the type layer at the pace of the hit sounds it sits on; the heavy one a little further apart.
  'combat.incoming-kinetic': 220,
  'combat.incoming-energy': 220,
  'combat.incoming-blast': 220,
  'combat.incoming-heavy': 350,
  'combat.point-defence': 200,
  // M7-COMBAT-POLISH: a charged volley's release, at most one a beat per gun family (the overhold lockout spaces them anyway).
  'combat.volley-autocannon': 300,
  'combat.volley-pulse': 300,
  'combat.volley-ion': 300,
  'combat.volley-railgun': 300,
  'combat.volley-missile': 300,
  'combat.volley-plasma': 300,
  'combat.missile-hit': 150,
  'combat.subsystem-down': 400,
  // Chapter 5: a creature under fire is hit every tick a gun connects; band ice while you sit in it.
  'creature.maw-hit': 350,
  'hazard.band-hit': 900,
  'industry.assembler': 400,
  // Chapter 6: a swarm rouses several at once; spores land every burst.
  'fauna.shardling': 500,
  'fauna.spore-burst': 300,
  'fauna.crawler-shell': 300,
  'lab.process': 400,
  // R6: the ripple ward turns part of every hit while it is up; the Arcshell's edges only guard a double call.
  'spell.ripple': 300,
  'combat.arcshell-down': 1500,
  'combat.arcshell-up': 1500,
  // M7-WORLDBREAKER-03: a hit on the held rock every tick a gun connects: one crack now and then, not a rattle.
  'mining.rock-chip': 250,
  // M7-PHYS-01-ROCKS: a fast cutter can step a small rock's crack on consecutive ticks: one soft crack now and then.
  'mining.seam-crack': 220,
  'mining.rock-break': 300,
};

/**
 * Voices of one cue allowed to overlap (M7-COMBAT-OOMPH mix discipline): rapid fire with several guns must not stack a
 * cue into mush. A play over the limit is dropped (the newest never cuts an older one short). Cues not listed have no
 * limit beyond their gap. `VOICE_LIFE_MS` is how long a play counts as sounding.
 */
export const MAX_VOICES: Readonly<Record<string, number>> = {
  'combat.shield-resist': 2,
  'combat.deflect': 2,
  'combat.hull-clank': 2,
  'combat.impact-autocannon': 2,
  'combat.impact-autocannon-light': 2,
  'combat.impact-pulse': 2,
  'combat.impact-pulse-light': 2,
  'combat.impact-ion': 2,
  'combat.impact-ion-light': 2,
  'combat.impact-railgun': 2,
  'combat.impact-railgun-light': 2,
  'combat.impact-missile': 2,
  'combat.impact-missile-light': 2,
  'combat.impact-plasma': 2,
  'combat.impact-plasma-light': 2,
  'combat.impact-crunch': 1,
  'combat.hull-groan': 1,
  'combat.incoming-kinetic': 2,
  'combat.incoming-energy': 2,
  'combat.incoming-blast': 2,
  'combat.incoming-heavy': 1,
  'combat.volley-autocannon': 1,
  'combat.volley-pulse': 1,
  'combat.volley-ion': 1,
  'combat.volley-railgun': 1,
  'combat.volley-missile': 1,
  'combat.volley-plasma': 1,
};
export const VOICE_LIFE_MS = 300;

/**
 * Whether a play of a cue may start now, given when its earlier plays started (ms): fewer than `max` still sounding
 * (started within `lifeMs`). Pure; returns the start times to keep, with this one added when it plays.
 */
export function admitVoice(starts: readonly number[], now: number, max: number | undefined, lifeMs = VOICE_LIFE_MS): { readonly admit: boolean; readonly starts: readonly number[] } {
  const live = starts.filter((t) => now - t < lifeMs && now >= t);
  if (max !== undefined && live.length >= max) return { admit: false, starts: live };
  return { admit: true, starts: [...live, now] };
}

/** A little level variation per play (M7-COMBAT-OOMPH): ±8% from a uniform draw in 0..1, so repeats do not machine-gun. */
export function levelJitter(draw: number): number {
  return Number.isFinite(draw) ? 0.92 + 0.16 * Math.max(0, Math.min(1, draw)) : 1;
}

/** The Arcshell's power-down (Magitech R6; owner: "a power-down sound when the shield is gone") and its return. */
export const ARCSHELL_DOWN_CUE = 'combat.arcshell-down';
export const ARCSHELL_UP_CUE = 'combat.arcshell-up';

/** What the Arcshell edge needs from a frame: the bar (milli-points), its capacity, and whether the ship is docked. */
export interface ArcshellReading {
  readonly shield: number;
  readonly max: number;
  readonly docked: boolean;
}

export function arcshellReading(content: Content, state: GameState): ArcshellReading {
  return { shield: state.combat.shield, max: shipStats(content, state).shieldMax, docked: state.dockedAt !== null };
}

/**
 * The Arcshell's state edges (no event of their own; read like systemCues): the power-down once as the bar reaches
 * zero, from any cause (a hit, spores, a spell's cost), and the return once as it starts to recharge. Silent across a
 * dock (the hangar refills it), a hull or fitting change (the capacity moved), or a hull with no Arcshell. Pure: the
 * caller keeps the previous frame's reading.
 */
export function arcshellCues(before: ArcshellReading | null, now: ArcshellReading): readonly string[] {
  if (!before || before.docked || now.docked || now.max <= 0 || before.max !== now.max) return [];
  if (before.shield > 0 && now.shield <= 0) return [ARCSHELL_DOWN_CUE];
  if (before.shield <= 0 && now.shield > 0) return [ARCSHELL_UP_CUE];
  return [];
}

/**
 * Sounds for state edges that have no event of their own (M4-13): a knocked-out subsystem of yours coming
 * back, and your phase screen dropping. Pure: the caller keeps the previous frame's flags.
 */
export function systemCues(before: { readonly down: number; readonly phase: boolean } | null, now: { readonly down: number; readonly phase: boolean }): readonly string[] {
  if (!before) return [];
  const out: string[] = [];
  if (now.down < before.down) out.push('combat.subsystem-up');
  if (before.phase && !now.phase) out.push('combat.phase-off');
  return out;
}

export interface LoopLevels {
  /** 0..1 engine level and a pitch multiplier from thrust. */
  readonly engine: number;
  readonly enginePitch: number;
  /** The mining loop for the ore being worked, or null. */
  readonly mining: string | null;
  readonly vent: boolean;
  readonly deepScan: boolean;
  /**
   * The humstone shimmer loops (Magitech R6), 0..1: the core at speed (silent below a fifth of top speed, full from
   * four fifths: it rises as you open up and boost), and the mining beam while it cuts.
   */
  readonly shimmer: { readonly engine: number; readonly beam: number };
}

/** No continuous sound (docked, paused, the front end). */
export const QUIET_LOOPS: LoopLevels = { engine: 0, enginePitch: 1, mining: null, vent: false, deepScan: false, shimmer: { engine: 0, beam: 0 } };

/** The engine shimmer's level by the share of top speed. */
export function engineShimmer(speedShare: number): number {
  return Math.max(0, Math.min(1, (speedShare - 0.2) / 0.6));
}

const MINING_LOOP: Readonly<Record<string, string>> = {
  'resource.ferrite-ore': 'loop.mining.ferrite',
  'resource.silicate': 'loop.mining.silicate',
  'resource.water-ice': 'loop.mining.ice',
  'resource.copper-ore': 'loop.mining.copper',
  'resource.nickel-ore': 'loop.mining.nickel',
  // Volatile ice cuts like ice; xenon hisses out of its pockets with a glassy ring.
  'resource.volatile-ice': 'loop.mining.ice',
  'resource.xenon-gas': 'loop.mining.xenon',
  // Nacre (M4-17a): reef growth cuts wet and soft; a shed chitin shell cracks like nickel; relic stone rings.
  'resource.biomass': 'loop.mining.biomass',
  'resource.chitin': 'loop.mining.nickel',
  'resource.relic-fragment': 'loop.mining.relic',
};

/** Continuous sounds for this frame. Paused or docked ships are quiet. */
export function loopLevels(content: Content, state: GameState, thrust: number, paused: boolean): LoopLevels {
  if (paused || state.dockedAt !== null) return QUIET_LOOPS;
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  const top = shipStats(content, state).maxSpeed || 1;
  const engine = Math.min(1, 0.25 + 0.75 * Math.max(Math.min(1, thrust), speed / top));
  const rock = state.mining.active ? state.asteroids.find((a) => a.id === state.target) : undefined;
  const share = speed / top;
  return {
    engine,
    enginePitch: 0.85 + 0.5 * Math.min(1, speed / top),
    mining: rock ? (MINING_LOOP[rock.resource] ?? 'loop.mining.ferrite') : null,
    vent: hazardAt(content, state, state.ship.x, state.ship.y) !== null,
    deepScan: state.scanner.deep !== null,
    shimmer: { engine: Number.isFinite(share) ? engineShimmer(share) : 0, beam: rock ? 1 : 0 },
  };
}

export interface WeaponFire {
  readonly cue: string;
  /** Shots per second the sound plays at: a gun that fires shots, its own cadence (M6-COMBAT-01); a beam, its hum's beat. */
  readonly perSecond: number;
}

/**
 * Your fire louder than theirs (M6-COMBAT-03; owner: "what the player shoots should be a little bigger, louder, more
 * obvious and flashier than what the enemy does"; the playtester: "the enemy firing is louder"). The player's gun cues
 * are mixed hot in content/audio.json (their own cues, nobody else plays them); a cue both sides play (a missile launch)
 * is scaled here by who fired it. Measured per side in docs/testing/evidence/m6-combat-03/report.md and held by
 * tests/unit/combat-clarity.test.ts: every player shot sits at least 3 dB over a hostile shot with its hit sound.
 */
export const SHOT_LEVEL: Readonly<Record<'player' | 'hostile', Readonly<Record<string, number>>>> = {
  player: { 'combat.missile-launch': 1.8 },
  hostile: { 'combat.missile-launch': 0.6 },
};

/** The level a cue plays at for one side (1 unless SHOT_LEVEL scales it). */
export function shotLevel(side: 'player' | 'hostile', cue: string): number {
  return SHOT_LEVEL[side][cue] ?? 1;
}

/** The level an event's cue plays at: a hostile's missile launch is theirs; everything else plays as mixed. */
export function levelForEvent(e: GameEvent): number {
  return e.type === 'MissileLaunched' ? shotLevel(e.from === 'player' ? 'player' : 'hostile', 'combat.missile-launch') : 1;
}

/** The sting as a fight starts (once per engagement, src/application/combat-clarity.ts `stepEngagement`). */
export const ENGAGED_CUE = 'combat.engaged';

const WEAPON_CUE: Readonly<Record<string, WeaponFire>> = {
  // M6-COMBAT-01: the starter guns fire slower, bigger shots (content/modules.json cadences).
  'module.weapon.autocannon-mk1': { cue: 'combat.autocannon', perSecond: 2 },
  'module.weapon.pulse-laser-mk1': { cue: 'combat.pulse-laser', perSecond: 1.5 },
  'module.weapon.ion-cannon-mk1': { cue: 'combat.ion', perSecond: 1.25 },
  'module.weapon.railgun-mk1': { cue: 'combat.railgun', perSecond: 0.5 },
  'module.weapon.missile-rack-mk1': { cue: 'combat.missile-launch', perSecond: 0.67 },
  'module.weapon.plasma-lance-mk1': { cue: 'combat.plasma', perSecond: 6 },
};

/** Each gun's audible cadence: its module's own, or a default for a gun without one. */
export function weaponCue(module: string): WeaponFire {
  // An edition plays its standard gun's recorded shot (and its own fire voice: `fireVoiceCue`).
  return WEAPON_CUE[module] ?? WEAPON_CUE[baseModule(module)] ?? { cue: 'combat.autocannon', perSecond: 6 };
}

const EDITION_RE = /\.(efficient|heavy|precision)$/;
const baseModule = (module: string): string => module.replace(EDITION_RE, '');

/** A gun module's edition (M7-COMBAT-OOMPH): the suffix content/modules.json editions carry, else standard. */
export function editionOf(module: string): Edition {
  const m = EDITION_RE.exec(module);
  return m ? (m[1] as Edition) : 'standard';
}

/** The weapon family of a gun module (its editions included), or null for a module that is not one of the six guns. */
export function weaponFamily(module: string): WeaponFamily | null {
  return WEAPON_FAMILY[baseModule(module)] ?? null;
}

const WEAPON_FAMILY: Readonly<Record<string, WeaponFamily>> = {
  'module.weapon.autocannon-mk1': 'autocannon',
  'module.weapon.pulse-laser-mk1': 'pulse',
  'module.weapon.ion-cannon-mk1': 'ion',
  'module.weapon.railgun-mk1': 'railgun',
  'module.weapon.missile-rack-mk1': 'missile',
  'module.weapon.plasma-lance-mk1': 'plasma',
};

/**
 * Each gun's own fire voice by edition (M7-COMBAT-OOMPH, src/audio/weapon-voice.ts), played with its recorded shot: the
 * character that tells the guns apart by ear. Editions are the same gun played differently (Heavy-Duty deeper with more
 * body, Precision tighter and brighter, Efficient lighter and softer); `EDITION_LEVEL` sets how loud each plays.
 */
const FIRE_VOICE: Readonly<Record<WeaponFamily, Readonly<Record<Edition, string>>>> = {
  autocannon: { standard: 'combat.fire-autocannon', heavy: 'combat.fire-autocannon-heavy', precision: 'combat.fire-autocannon-precision', efficient: 'combat.fire-autocannon-efficient' },
  pulse: { standard: 'combat.fire-pulse', heavy: 'combat.fire-pulse-heavy', precision: 'combat.fire-pulse-precision', efficient: 'combat.fire-pulse-efficient' },
  ion: { standard: 'combat.fire-ion', heavy: 'combat.fire-ion-heavy', precision: 'combat.fire-ion-precision', efficient: 'combat.fire-ion-efficient' },
  railgun: { standard: 'combat.fire-railgun', heavy: 'combat.fire-railgun-heavy', precision: 'combat.fire-railgun-precision', efficient: 'combat.fire-railgun-efficient' },
  missile: { standard: 'combat.fire-missile', heavy: 'combat.fire-missile-heavy', precision: 'combat.fire-missile-precision', efficient: 'combat.fire-missile-efficient' },
  plasma: { standard: 'combat.fire-plasma', heavy: 'combat.fire-plasma-heavy', precision: 'combat.fire-plasma-precision', efficient: 'combat.fire-plasma-efficient' },
};

/**
 * How loud an edition plays its gun (the whole shot: recorded take, fire voice and shimmer): Heavy-Duty +1.7 dB,
 * Precision as loud as the standard (its difference is in the tone), Efficient -2.9 dB.
 */
export const EDITION_LEVEL: Readonly<Record<Edition, number>> = { standard: 1, heavy: 1.22, precision: 1, efficient: 0.72 };

/** The fire voice cue of a gun module, or null for a module that is not one of the six guns. */
export function fireVoiceCue(module: string): string | null {
  const family = weaponFamily(module);
  return family === null ? null : FIRE_VOICE[family][editionOf(module)];
}

/**
 * Every gun actually firing at the selected hostile this frame (each fitted weapon in its own range and inside its
 * mount's arc: the combat rule), by slot, with its cue and cadence: a gun that fires shots sounds at its own cadence
 * (a Precision edition faster), a beam at its cue's beat. The director keeps one cadence clock per slot.
 */
export function playerFires(content: Content, state: GameState, aim: AimInput | null = null): readonly (WeaponFire & { readonly slot: string; readonly level: number; readonly voice: string | null })[] {
  // Manual aim (src/domain/aim.ts): every gun firing toward the reticle sounds, on a hostile or into open space, and
  // every Auto gun firing on its own (M7-COMBAT-FIREMODES).
  const enemy = hostileById(state, state.target);
  const firing = aim !== null
    ? pilotGuns(content, state, shipStats(content, state), aim, gunsLive(state)).filter((g) => g.firing).map((g) => g.weapon)
    : !state.combat.firing || !enemy || state.dockedAt !== null || !gunsLive(state) ? [] : playerGunsOn(content, state, shipStats(content, state), enemy);
  // A rack sounds with its launch (`MissileLaunched`), not on a cadence clock (M7-COMBAT-HANDSON).
  return firing.filter((w) => w.def.missile === null).map((w) => {
    const cue = weaponCue(w.module);
    // M7-COMBAT-OOMPH: with its fire voice, at its edition's level.
    return { cue: cue.cue, perSecond: w.def.cadenceTicks > 1 ? Math.round((SIM_HZ * 100) / w.def.cadenceTicks) / 100 : cue.perSecond, slot: w.slot, level: shotLevel('player', cue.cue) * EDITION_LEVEL[editionOf(w.module)], voice: fireVoiceCue(w.module) };
  });
}

/** The player's first gun firing (the one cue tests and simple callers need), or null. */
export function playerFire(content: Content, state: GameState): WeaponFire | null {
  const first = playerFires(content, state)[0];
  return first ? { cue: first.cue, perSecond: first.perSecond } : null;
}

/**
 * M7-COMBAT-OOMPH (owner 2026-12-13: "i want it to feel more meaningful with each hit, and each weapon to have unique
 * appropriate sound effects"): the layers this frame's events add over their own cues. Sound only: decided from events
 * and state, never written back.
 *
 * - **Your hits on a hostile** are all heard: the surface the event's own cue plays (`cueForEvent`: shield, armour or
 *   the bare hull's clank) and the gun's own impact (`IMPACT_CUE`), light for a small hit and full for a solid one; a
 *   big hit (`HIT_TIER.heavyPermille` of the hostile's full shield and hull in one go: hit-juice's crit) adds the crunch;
 *   a hit that takes a ship under a quarter of its hull adds its groan, once.
 * - **Hits on you** add a layer by what fired it (a round, a beam, a warhead), louder and lower as they grow, and a
 *   heavy layer for a big one.
 * - **Your missile racks** add their fire voice to the launch.
 *
 * Mix discipline: at most two gun impacts per frame (the biggest; the second softer), one crunch, one groan; each cue
 * spaced by MIN_GAP_MS and capped by MAX_VOICES in the director, which also varies each play's level a little.
 */
export interface Layer {
  readonly cue: string;
  readonly level: number;
}

const IMPACT_CUE: Readonly<Record<WeaponFamily, { readonly full: string; readonly light: string }>> = {
  autocannon: { full: 'combat.impact-autocannon', light: 'combat.impact-autocannon-light' },
  pulse: { full: 'combat.impact-pulse', light: 'combat.impact-pulse-light' },
  ion: { full: 'combat.impact-ion', light: 'combat.impact-ion-light' },
  railgun: { full: 'combat.impact-railgun', light: 'combat.impact-railgun-light' },
  missile: { full: 'combat.impact-missile', light: 'combat.impact-missile-light' },
  plasma: { full: 'combat.impact-plasma', light: 'combat.impact-plasma-light' },
};

export const IMPACT_CRUNCH_CUE = 'combat.impact-crunch';
export const HULL_CLANK_CUE = 'combat.hull-clank';
export const HULL_GROAN_CUE = 'combat.hull-groan';

/** What hit you, by sound: a round, a beam (ion included) or a warhead. */
export type IncomingKind = 'kinetic' | 'energy' | 'blast';
const INCOMING_CUE: Readonly<Record<IncomingKind, string>> = { kinetic: 'combat.incoming-kinetic', energy: 'combat.incoming-energy', blast: 'combat.incoming-blast' };
export const INCOMING_HEAVY_CUE = 'combat.incoming-heavy';
const INCOMING_OF: Readonly<Record<DamageType, IncomingKind>> = { kinetic: 'kinetic', energy: 'energy', ion: 'energy', explosive: 'blast' };

/** How big a hit is, by its share (permille) of the target's full shield and hull. */
export type HitTier = 'tick' | 'solid' | 'heavy';
export const HIT_TIER = {
  /** Your hit on a hostile: under this a tick (the light impact), from it a solid hit. */
  solidPermille: 30,
  /** From this a big hit (the crunch): the share src/render/hit-juice.ts draws as a crit. */
  heavyPermille: HITSTOP.critShare,
  /** A ship taken under this share of its hull groans, once. */
  lowHullPermille: 250,
  /** A hit on you: from these shares of your full Arcshell and hull a solid and a big hit. */
  incomingSolidPermille: 40,
  incomingHeavyPermille: 100,
} as const;
export const TIER_LEVEL: Readonly<Record<HitTier, number>> = { tick: 0.7, solid: 0.85, heavy: 1 };
/** A slug or a warhead is never a tick, even on a boss: they land as solid hits at least. */
const TIER_FLOOR: Partial<Record<WeaponFamily, HitTier>> = { railgun: 'solid', missile: 'solid' };
/** A spell's hit sounds like the gun of its damage type. */
const SPELL_FAMILY: Readonly<Record<DamageType, WeaponFamily>> = { kinetic: 'autocannon', energy: 'pulse', ion: 'ion', explosive: 'missile' };

/** The tier of a hit dealing `dealt` of a target's `full` (milli-points); an unknown target (gone, or no def) is solid. */
export function hitTier(dealt: number, full: number, family: WeaponFamily | null = null, heavyPermille: number = HIT_TIER.heavyPermille, solidPermille: number = HIT_TIER.solidPermille): HitTier {
  const share = Number.isFinite(dealt) && Number.isFinite(full) && full > 0 ? (Math.max(0, dealt) * 1000) / full : null;
  const tier: HitTier = share === null ? 'solid' : share >= heavyPermille ? 'heavy' : share >= solidPermille ? 'solid' : 'tick';
  const floor = family === null ? undefined : TIER_FLOOR[family];
  return floor === 'solid' && tier === 'tick' ? 'solid' : tier;
}

/** A creature or fauna (not plate): no clank, no groan. */
function organic(content: Content, def: string | null): boolean {
  if (def === null) return false;
  return Boolean(content.enemies.get(def)?.creature) || def.startsWith('enemy.fauna.') || def.startsWith('enemy.creature.');
}

type HostileHitEvent = Extract<GameEvent, { type: 'HostileHit' }>;

/**
 * The guns behind one hit, biggest share first: by what each fitted gun put in (the event's `guns`, by fitting index,
 * as src/render/hit-juice.ts reads it); a hit that did no shield or hull damage (armour turned it) by the guns that
 * landed a shot on it this frame; a spell by its damage type; a hit with no guns (a missile's own) the rack's.
 */
export function hitFamilies(e: HostileHitEvent, modules: readonly string[], landed: readonly number[] = []): readonly { readonly family: WeaponFamily; readonly dealt: number }[] {
  if (e.spell) return [{ family: SPELL_FAMILY[e.damageType], dealt: e.shield + e.hull }];
  if (e.guns === undefined) return [{ family: 'missile', dealt: e.shield + e.hull }];
  const by = new Map<WeaponFamily, number>();
  e.guns.forEach((dealt, i) => {
    const family = weaponFamily(modules[i] ?? '');
    if (family !== null && dealt > 0) by.set(family, (by.get(family) ?? 0) + dealt);
  });
  if (by.size === 0) {
    for (const i of landed) {
      const family = weaponFamily(modules[i] ?? '');
      if (family !== null) by.set(family, by.get(family) ?? 0);
    }
  }
  if (by.size === 0) return [{ family: SPELL_FAMILY[e.damageType], dealt: e.shield + e.hull }];
  return [...by].map(([family, dealt]) => ({ family, dealt })).sort((a, b) => b.dealt - a.dealt);
}

/** At most this many gun impacts in one frame; the second plays at `SECOND_IMPACT` of its level. */
export const MAX_IMPACTS_PER_FRAME = 2;
export const SECOND_IMPACT = 0.75;

/** The layers this frame's events add (see above). Pure. */
export function combatLayers(content: Content, state: GameState, events: readonly GameEvent[]): readonly Layer[] {
  const out: Layer[] = [];
  const hits = events.filter((e): e is HostileHitEvent => e.type === 'HostileHit');
  if (hits.length > 0) out.push(...hostileHitLayers(content, state, events, hits));
  out.push(...incomingLayers(content, state, events));
  for (const e of events) if (e.type === 'VolleyFired') out.push(...volleyLayers(content, state, e));
  for (const e of events) {
    if (e.type !== 'MissileLaunched' || e.from !== 'player') continue;
    const module = e.gun === undefined ? null : (shipStats(content, state).weapons[e.gun]?.module ?? null);
    const voice = fireVoiceCue(module ?? 'module.weapon.missile-rack-mk1') ?? 'combat.fire-missile';
    out.push({ cue: voice, level: EDITION_LEVEL[module === null ? 'standard' : editionOf(module)] });
  }
  return out;
}

function hostileHitLayers(content: Content, state: GameState, events: readonly GameEvent[], hits: readonly HostileHitEvent[]): readonly Layer[] {
  const modules = shipStats(content, state).weapons.map((w) => w.module);
  const landed = new Map<string, number[]>();
  for (const e of events) if (e.type === 'ShotLanded' && e.shooter === 'player') landed.set(e.target, [...(landed.get(e.target) ?? []), e.gun]);
  const hullTaken = new Map<string, number>();
  for (const e of hits) hullTaken.set(e.enemy, (hullTaken.get(e.enemy) ?? 0) + e.hull);
  const impacts: { cue: string; level: number; dealt: number }[] = [];
  let crunch = false;
  let clank = false;
  let groan = false;
  for (const e of hits) {
    const enemy = hostileById(state, e.enemy);
    const def = enemy === null ? undefined : content.enemies.get(enemy.def);
    const metal = !organic(content, enemy?.def ?? null);
    const full = def === undefined ? 0 : (def.hull + def.shield) * 1000;
    const families = hitFamilies(e, modules, landed.get(e.enemy));
    // Armour that turned the whole shot: a light impact under the ricochet. A shield that caught it: softer.
    const turned = e.shield === 0 && e.hull === 0;
    const tier: HitTier = turned ? 'tick' : hitTier(e.shield + e.hull, full, families[0]!.family);
    const surface = e.hull > 0 ? 1 : e.shield > 0 ? 0.7 : 0.8;
    families.slice(0, MAX_IMPACTS_PER_FRAME).forEach((f, k) => {
      impacts.push({ cue: IMPACT_CUE[f.family][tier === 'tick' ? 'light' : 'full'], level: TIER_LEVEL[tier] * surface * (k === 0 ? 1 : SECOND_IMPACT), dealt: f.dealt });
    });
    if (tier === 'heavy' && e.hull > 0) crunch = true;
    // Through the shield or past the armour onto plate: the clank as well as the event's own surface.
    if (metal && e.hull > 0 && (e.shield > 0 || e.deflected > 0)) clank = true;
    if (metal && enemy !== null && def !== undefined && enemy.hull > 0) {
      const max = def.hull * 1000;
      const before = enemy.hull + (hullTaken.get(e.enemy) ?? 0);
      if (before * 1000 >= max * HIT_TIER.lowHullPermille && enemy.hull * 1000 < max * HIT_TIER.lowHullPermille) groan = true;
    }
  }
  // The biggest impacts first; one play per cue (the louder); then the frame's cap.
  const byCue = new Map<string, { cue: string; level: number; dealt: number }>();
  for (const i of impacts.sort((a, b) => b.dealt - a.dealt || b.level - a.level)) if (!byCue.has(i.cue)) byCue.set(i.cue, i);
  const out: Layer[] = [...byCue.values()].slice(0, MAX_IMPACTS_PER_FRAME).map((i, k) => ({ cue: i.cue, level: k === 0 ? i.level : Math.min(i.level, TIER_LEVEL.solid * SECOND_IMPACT) }));
  if (crunch) out.push({ cue: IMPACT_CRUNCH_CUE, level: 1 });
  if (clank) out.push({ cue: HULL_CLANK_CUE, level: 0.8 });
  if (groan) out.push({ cue: HULL_GROAN_CUE, level: 1 });
  return out;
}

/** What fired the hit you took this frame, by sound, or null (a hazard, spores, band ice: their own cues tell it). */
export function incomingKind(content: Content, state: GameState, events: readonly GameEvent[]): IncomingKind | null {
  for (const e of events) {
    if (e.type === 'MissileHit' && e.target === 'player') return 'blast';
    if (e.type === 'RamHit') return 'kinetic';
  }
  for (const e of events) {
    if (e.type !== 'ShotLanded' || e.target !== 'player') continue;
    const enemy = hostileById(state, e.shooter);
    const def = enemy === null ? undefined : content.enemies.get(enemy.def);
    if (def) return INCOMING_OF[def.weapon.type];
  }
  return null;
}

/**
 * Hits on you (M7-COMBAT-OOMPH): the biggest this frame adds a layer by what fired it, scaled by its share of your full
 * Arcshell and hull (softer when the Arcshell took it all), and a big one the heavy layer, louder on the hull.
 */
function incomingLayers(content: Content, state: GameState, events: readonly GameEvent[]): readonly Layer[] {
  let biggest: Extract<GameEvent, { type: 'ShipHit' }> | null = null;
  for (const e of events) if (e.type === 'ShipHit' && (biggest === null || e.shield + e.hull > biggest.shield + biggest.hull)) biggest = e;
  if (biggest === null) return [];
  const stats = shipStats(content, state);
  const tier = hitTier(biggest.shield + biggest.hull, (stats.shieldMax + stats.hullMax) * 1000, null, HIT_TIER.incomingHeavyPermille, HIT_TIER.incomingSolidPermille);
  const level = { tick: 0.55, solid: 0.8, heavy: 1 }[tier];
  const out: Layer[] = [];
  const kind = incomingKind(content, state, events);
  if (kind !== null) out.push({ cue: INCOMING_CUE[kind], level: level * (biggest.hull > 0 ? 1 : 0.45) });
  if (tier === 'heavy') out.push({ cue: INCOMING_HEAVY_CUE, level: biggest.hull > 0 ? 1 : 0.6 });
  return out;
}

/**
 * A boss's charge is its telegraph (masterplan §9): the HUD says it and the ring flashes; this is the
 * sound for it. True while a boss is charging its weapon; the director plays the cue as it starts.
 */
export function bossCharging(content: Content, state: GameState): boolean {
  const enemy = state.encounter.enemy;
  if (enemy === null || state.dockedAt !== null) return false;
  const def = content.enemies.get(enemy.def);
  return def?.boss != null && !isDisabled(enemy, state.tick) && enemyIntent(enemy, def, state.tick) === 'charging';
}

export const TELEGRAPH_CUE = 'combat.telegraph';

/** The telegraph cue for the boss charging now: a creature roars before it lunges or inhales; a ship's guns charge. */
export function telegraphCue(content: Content, state: GameState): string {
  const enemy = state.encounter.enemy;
  if (enemy !== null && GLASS.has(enemy.def)) return 'creature.glass-chime';
  return enemy !== null && content.enemies.get(enemy.def)?.creature ? 'creature.maw-roar' : TELEGRAPH_CUE;
}

/** Glass creatures (the Glassmother): they chime where the Maw roars. */
const GLASS: ReadonlySet<string> = new Set(['enemy.creature.glassmother']);

export type Mood = 'calm' | 'explore' | 'tension' | 'combat';

/** What the music should be doing, before debouncing. */
export function wantedMood(content: Content, state: GameState, ticksSinceHit: number): Mood {
  if (state.dockedAt !== null || state.dialogue !== null) return 'calm';
  const all = hostiles(state);
  if (all.length > 0) {
    const close = all.some((enemy) => enemy.mode === 'attack' && Math.hypot(enemy.x - state.ship.x, enemy.y - state.ship.y) < 420);
    if (close || state.combat.firing || ticksSinceHit < 5 * 30) return 'combat';
    return 'tension';
  }
  const hullLow = state.combat.hull * 100 < shipStats(content, state).hullMax * 1000 * 35;
  if (hullLow || hazardAt(content, state, state.ship.x, state.ship.y) !== null) return 'tension';
  return 'explore';
}

/** How long a new mood must hold before the music follows (masterplan: debounce, never restart on every alert). */
export const MOOD_HOLD_MS: Readonly<Record<Mood, number>> = { combat: 250, tension: 1200, explore: 4000, calm: 1500 };

/** Debounced mood: a tiny state machine driven by wall time. Pure, so the timing rules are testable. */
export function nextMood(current: { mood: Mood; pending: Mood | null; since: number }, wanted: Mood, nowMs: number): { mood: Mood; pending: Mood | null; since: number } {
  if (wanted === current.mood) return { mood: current.mood, pending: null, since: nowMs };
  if (current.pending !== wanted) return { mood: current.mood, pending: wanted, since: nowMs };
  return nowMs - current.since >= MOOD_HOLD_MS[wanted] ? { mood: wanted, pending: null, since: nowMs } : current;
}

/** Layer gains for a mood: the base always plays, tension and combat layer on top (masterplan §11). */
export function layerGains(mood: Mood): { base: number; tension: number; combat: number } {
  switch (mood) {
    case 'calm': return { base: 0.55, tension: 0, combat: 0 };
    case 'explore': return { base: 1, tension: 0, combat: 0 };
    case 'tension': return { base: 0.85, tension: 1, combat: 0 };
    case 'combat': return { base: 0.7, tension: 0.9, combat: 1 };
  }
}

/** Seconds a crossfade into this mood takes (masterplan: 1–4 s). */
export const FADE_SECONDS: Readonly<Record<Mood, number>> = { combat: 1, tension: 2, explore: 4, calm: 2.5 };

// ---------- M7-COMBAT-POLISH: the volley's release and hostile gun voices ----------

/** The heaviest gun first: whose voice leads a volley fired from several families. */
const FAMILY_WEIGHT: readonly WeaponFamily[] = ['railgun', 'plasma', 'missile', 'autocannon', 'ion', 'pulse'];

/** A full volley's release plays at full level, an early one (let go before the bright band) a little under it. */
export const VOLLEY_LEVEL: Readonly<Record<'full' | 'early', number>> = { full: 1, early: 0.85 };

/** The release cue of a family's charged volley (content/audio.json, body `volley-<family>`). */
export function volleyCue(family: WeaponFamily): string {
  return `combat.${volleyVoice(family)}`;
}

/**
 * A charged volley's release (M7-COMBAT-POLISH; it was the railgun's shot for a full volley and the autocannon's for a
 * lighter one, whatever was fitted). The lead gun (the heaviest family in the volley) plays its own recorded shot at its
 * edition's level, and each of at most two families its release voice: the fire voice with a bigger, heavier tail,
 * the second softer (`SECOND_IMPACT`). A tap (a light volley, never charged) plays the lead gun's ordinary fire voice
 * instead of the tail. A volley that no gun could fire is silent. Pure.
 */
export function volleyLayers(content: Content, state: GameState, e: Extract<GameEvent, { type: 'VolleyFired' }>): readonly Layer[] {
  const weapons = shipStats(content, state).weapons;
  const fired = e.guns.map((i) => weapons[i]?.module).filter((m): m is string => m !== undefined && weaponFamily(m) !== null);
  if (fired.length === 0) return [];
  const rank = (m: string): number => FAMILY_WEIGHT.indexOf(weaponFamily(m)!);
  const lead = [...fired].sort((a, b) => rank(a) - rank(b))[0]!;
  const edition = EDITION_LEVEL[editionOf(lead)];
  const shot = weaponCue(lead).cue;
  const out: Layer[] = [{ cue: shot, level: shotLevel('player', shot) * edition }];
  if (e.kind === 'light') {
    out.push({ cue: fireVoiceCue(lead)!, level: edition });
    return out;
  }
  const families = [...new Set([...fired].sort((a, b) => rank(a) - rank(b)).map((m) => weaponFamily(m)!))].slice(0, 2);
  families.forEach((family, i) => out.push({ cue: volleyCue(family), level: VOLLEY_LEVEL[e.kind === 'full' ? 'full' : 'early'] * edition * (i === 0 ? 1 : SECOND_IMPACT) }));
  return out;
}

/**
 * Hostile gun voices (M7-COMBAT-POLISH; every hostile gun used to sound the one shared `combat.enemy-fire` as its shot
 * arrived). A hostile's gun now sounds as its shot leaves, with the player's fire voice for its family and edition,
 * played well under yours (`HOSTILE_FIRE_LEVEL`) from cues of its own (`combat.hostile-<family>[-<edition>]`), so its plays
 * never gate or thin your own gun's voice in the engine.
 *
 * Content gives a hostile gun only its damage type, so the family is read from the type of the shot (kinetic rounds
 * the autocannon, energy bolts the pulse laser, ion the ion cannon; a non-missile blast the autocannon), with a few
 * ships set by hand where their story says otherwise (`HOSTILE_VOICE`). The edition is the ship's weight: bosses
 * Heavy-Duty, the scrappy scavenger gnat Efficient, the Helix patrol corvette (trained security) Precision.
 * Creatures and the Meridian beacon are not gun crews: they keep the shared cue on arrival (`enemyFireOnArrival`).
 */
export const HOSTILE_FIRE_LEVEL = 0.28;

/**
 * A hostile edition's level: tone only for Heavy-Duty and Precision (a boss sounds deeper and longer, not louder), the
 * Efficient one softer as yours is. Held by tests/unit/combat-polish-audio.test.ts: every one of your guns in every
 * edition stays at least 3 dB over a hostile gun's voice with its hit on your hull, and 6 dB over its voice alone.
 */
export const HOSTILE_EDITION_LEVEL: Readonly<Record<Edition, number>> = { standard: 1, heavy: 1, precision: 1, efficient: EDITION_LEVEL.efficient };

/** Families a hostile gun may sound as, and the editions it may play in (each has its cue). */
export const HOSTILE_FAMILIES: readonly (keyof typeof HOSTILE_CUE)[] = ['autocannon', 'pulse', 'ion'];

/** A hostile gun's cue by family and edition: your fire voices under their own ids, so they never gate yours. */
const HOSTILE_CUE: Readonly<Record<'autocannon' | 'pulse' | 'ion', Readonly<Record<Edition, string>>>> = {
  autocannon: { standard: 'combat.hostile-autocannon', heavy: 'combat.hostile-autocannon-heavy', precision: 'combat.hostile-autocannon-precision', efficient: 'combat.hostile-autocannon-efficient' },
  pulse: { standard: 'combat.hostile-pulse', heavy: 'combat.hostile-pulse-heavy', precision: 'combat.hostile-pulse-precision', efficient: 'combat.hostile-pulse-efficient' },
  ion: { standard: 'combat.hostile-ion', heavy: 'combat.hostile-ion-heavy', precision: 'combat.hostile-ion-precision', efficient: 'combat.hostile-ion-efficient' },
};

const HOSTILE_FAMILY_OF: Readonly<Record<DamageType, keyof typeof HOSTILE_CUE>> = { kinetic: 'autocannon', energy: 'pulse', ion: 'ion', explosive: 'autocannon' };

/** Ships whose guns sound as something their damage type alone would not say (owner may overrule each). */
export const HOSTILE_VOICE: Readonly<Record<string, { readonly family?: keyof typeof HOSTILE_CUE; readonly edition?: Edition }>> = {
  // A scavenger's patched-up popgun: the light, soft autocannon.
  'enemy.scavenger.gnat': { edition: 'efficient' },
  // Helix security, trained and well kept: the tight, bright pulse laser.
  'enemy.helix.patrol-corvette': { edition: 'precision' },
  // A shield frigate's heavier battery.
  'enemy.helix.shield-frigate': { edition: 'heavy' },
  // Meridian's old automated sentries: an electric snap (their bolts are energy, but they are machines of the old works).
  'enemy.meridian.sentry': { family: 'ion' },
};

/** The cue a hostile's gun fires with, or null for one that is not a gun crew (a creature, the Meridian beacon). */
export function hostileFireCue(content: Content, defId: string, type: DamageType): string | null {
  const def = content.enemies.get(defId);
  if (def === undefined || organic(content, defId) || defId === 'enemy.meridian.beacon') return null;
  const set = HOSTILE_VOICE[defId];
  const family = set?.family ?? HOSTILE_FAMILY_OF[type];
  const edition: Edition = set?.edition ?? (def.boss != null ? 'heavy' : 'standard');
  return HOSTILE_CUE[family][edition];
}

/** The level a hostile gun cue plays at, at close range (its edition's `HOSTILE_EDITION_LEVEL` under yours). */
export function hostileFireLevel(cue: string): number {
  const m = /-(heavy|precision|efficient)$/.exec(cue);
  return HOSTILE_FIRE_LEVEL * HOSTILE_EDITION_LEVEL[m ? (m[1] as Edition) : 'standard'];
}

/** Hostile fire voices at once, all hostiles together (the director's shared pool): a big fight stays clear. */
export const HOSTILE_FIRE_VOICES = 3;
/** Hostile fire voices started in one frame at most, the nearest shooters first. */
export const HOSTILE_FIRE_PER_FRAME = 2;
/** A hostile cue's gap (ms): one shooter's beat (0.3 s) is heard, a crowd on the same voice is thinned. */
export const HOSTILE_FIRE_GAP_MS = 250;

/**
 * The hostile gun shots that left their guns after tick `since` up to now (shots in the air, fired at you), as cues and
 * levels: nearest shooter first, at most `HOSTILE_FIRE_PER_FRAME`, a farther shooter a little softer (full inside 150,
 * falling to half at 450 and beyond). Read only. The director spaces each cue and caps the pool.
 */
export function hostileFires(content: Content, state: GameState, since: number): readonly Layer[] {
  if (state.dockedAt !== null) return [];
  const fresh = state.systems.shots.filter((s) => s.from !== 'player' && s.firedTick > since && s.firedTick <= state.tick);
  const out: { cue: string; level: number; d: number }[] = [];
  const seen = new Set<string>();
  for (const shot of fresh) {
    if (seen.has(shot.from)) continue;
    seen.add(shot.from);
    const enemy = hostileById(state, shot.from);
    const defId = enemy?.def ?? shot.weapon;
    const cue = hostileFireCue(content, defId, shot.type);
    if (cue === null) continue;
    const d = Math.hypot(shot.x - state.ship.x, shot.y - state.ship.y);
    const near = Math.max(0.5, Math.min(1, 1 - (d - 150) / 600));
    out.push({ cue, level: hostileFireLevel(cue) * near, d });
  }
  return out.sort((a, b) => a.d - b.d).slice(0, HOSTILE_FIRE_PER_FRAME).map(({ cue, level }) => ({ cue, level }));
}

/**
 * The shared hostile shot cue on arrival (`combat.enemy-fire`, M6-COMBAT-04): still for what is not a gun crew's shot
 * (a creature's, a missile or a ram on you), no longer for a hostile gun's, whose voice sounded as it fired. True when
 * this frame hits or passes you with at least one such shot.
 */
export function enemyFireOnArrival(content: Content, state: GameState, events: readonly GameEvent[]): boolean {
  const voiced = (shooter: string): boolean => {
    const enemy = hostileById(state, shooter);
    const def = enemy === null ? undefined : content.enemies.get(enemy.def);
    return def !== undefined && hostileFireCue(content, def.id, def.weapon.type) !== null;
  };
  const landed = events.filter((e): e is Extract<GameEvent, { type: 'ShotLanded' }> => e.type === 'ShotLanded' && e.target === 'player');
  for (const e of events) {
    if (e.type === 'ShotMissed' && e.target === 'player' && !voiced(e.shooter)) return true;
    if (e.type === 'ShipHit' && (landed.length === 0 || landed.some((l) => !voiced(l.shooter)))) return true;
  }
  return false;
}
