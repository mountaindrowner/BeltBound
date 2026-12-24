import { consoleAt } from '../domain/vaults.ts';
import Phaser from 'phaser';
import { Game } from '../application/game.ts';
import { SaveService } from '../application/save-service.ts';
import { courseWaypoint, selectSectorMap, type Course } from '../application/navigation.ts';
import { actionBar, hasSpell, objectiveChip, pickEntity, selectBossBar, selectHud, selectTarget, speedGauge, strafeButton, targetInfo } from '../application/selectors.ts';
import { cradleHud, cradleRefusal, cradleRefusalShort, cradleToast, CRADLE_WORDS, LET_GO_HOLD_MS } from '../application/cradle-hud.ts';
import { EventNews, newsDrafts } from '../application/event-news.ts';
import type { MessageCategory } from '../domain/message-log.ts';
import { drawSector } from '../ui/map-draw.ts';
import { bundledContent } from '../content/bundled.ts';
import { abandonElectiveCommand, electiveHud, refusalText } from '../application/elective-views.ts';
import { NO_INPUT, strafeSideFor } from '../domain/flight.ts';
import { createNewGame } from '../domain/new-game.ts';
import { sectorOfSite } from '../domain/world.ts';
import type { GameEvent, VolleySide } from '../domain/state.ts';
import { DomInput } from '../platform/input/dom-input.ts';
import { resolveTap } from '../platform/input/touch-controls.ts';
import { IndexedDbSaveStore } from '../platform/save/indexeddb-store.ts';
import type { AssetRegistry } from '../render/asset-registry.ts';
import { FlightScene } from '../render/flight-scene.ts';
import { toViewRects, type Rect } from '../render/edge-markers.ts';
import { fitView } from '../render/pixel-math.ts';
import { VIEW_TUNING, zoomedHeight } from '../render/flight-camera.ts';
import { DefeatCard } from '../ui/defeat-card.ts';
import { installFinale } from '../ui/finale.ts';
import { installExhibition } from '../ui/exhibition.ts';
import { el } from '../ui/dom.ts';
import { Hud } from '../ui/hud.ts';
import { addIconAtlasPage, setIconAtlas, setIconMagic } from '../ui/icons.ts';
import { installSigils } from '../ui/sigils.ts';
import { TargetInfo } from '../ui/target-info.ts';
import { Coach, coachPortrait } from '../ui/coach.ts';
import { IllustrationBook, registerGlyphFonts } from '../ui/illustrations.ts';
import { PortraitBook } from '../ui/portraits.ts';
import { selectCoach, type CoachCard } from '../application/coach.ts';
import { Panels, type SoundSettings } from '../ui/panels.ts';
import type { TitleSettings } from '../ui/title.ts';
import { AudioDirector } from './audio-director.ts';
import { HapticsDirector } from './haptics-director.ts';
import { selectHaptics } from '../platform/haptics/haptics.ts';
import { setPressFeedback } from '../ui/press.ts';
import { FrontEnd } from './front-end.ts';
import { selectSaveSummary } from '../application/save-summary.ts';
import { panelEffect } from '../application/panel-events.ts';
import { NO_ENGAGEMENT, stepEngagement, type EngagementMemory } from '../application/combat-clarity.ts';
import { barkQuiet, NO_BARKS, stepBarks, type BarkMemory } from '../application/combat-barks.ts';
import { NO_PIP_VOICE, pipClipFor, pipLines, pipVoiceBook, stepPipVoice, type PipVoiceMemory } from '../application/pip-voice.ts';
import { PipBark } from '../ui/pip-bark.ts';
import { RadioCaptionChip } from '../ui/radio-caption.ts';
import { NO_AMBIENCE, NO_RADIO, parseChatter, selectPortBoard, stepRadio, type AmbienceMemory, type ChatterLevel, type PortBoardView, type RadioMemory } from '../application/ambience.ts';
import { SeededRandom } from '../domain/random.ts';
import { clock, SIM_HARDEST_TOAST, SIM_PIP } from '../application/sim-view.ts';
import pkg from '../../package.json' with { type: 'json' };
import { audioManifest } from '../audio/manifest.ts';
import { voiceFile } from '../audio/voices.ts';
import { renderAll, WebAudioEngine } from '../platform/audio/web-audio-engine.ts';
import { startShipFxReview } from '../render/ship-fx-review.ts';
import { actionsHeld, codeLabel, GRIP_KEY, groupsFor, parseAimMode, parseBindings, serializeBindings, type AimMode, type FireBindings } from '../application/bindings.ts';
import { autoGunCount, chargeView, gunneryView, withHandsOnFire, withLetGoFire, withManualAim } from '../application/aim-views.ts';
import { VOLLEY_SIDES } from '../domain/volley.ts';
import { HANDS_ON_GROUPS, handsOnHostile, letGoFires, letGoHostile, steering, STICK_BURST_TICKS, stickAim, stickReach } from '../domain/aim.ts';
import { parseCombatStyle, STYLE_WORDS, type CombatStyle } from '../application/combat-styles.ts';
import type { TargetView } from '../application/selectors.ts';
import { hostileById } from '../domain/hostiles.ts';
import { COMBAT_TESTER } from './build-flags.ts';
import { saveUnlessHeld } from '../application/save-service.ts';
import { noteNames, pushTesterLog, setupDraft, draftSetup, type TesterDraft, type TesterLogEntry } from '../application/tester-views.ts';
import { defaultSetup } from '../domain/tester.ts';
import { shipStats } from '../domain/stats.ts';
import { missileRacks } from '../domain/missile-racks.ts';
import { TesterBar } from '../ui/tester.ts';

const MIRROR_KEY = 'beltborn.settings.mirror-controls';
const SOUND_KEY = 'beltborn.settings.sound';
const MOTION_KEY = 'beltborn.settings.reduce-motion';
const TEXT_KEY = 'beltborn.settings.text-size';
const HINTS_KEY = 'beltborn.settings.hints';
const SCREEN_FX_KEY = 'beltborn.settings.screen-effects';
/** Aim mode and fire bindings (M7-COMBAT-ACTIVE, src/application/bindings.ts): device settings, never in the save. */
const AIM_KEY = 'beltborn.settings.aim-mode';
const BINDINGS_KEY = 'beltborn.settings.fire-bindings';
/** The combat style (M7-COMBAT-STYLES, src/application/combat-styles.ts): a device setting, never in the save. */
const STYLE_KEY = 'beltborn.settings.combat-style';
/** The Haptics switch (M7-PHYS-02-HAPTICS): a device setting, never in the save; on unless turned off on this device. */
const HAPTICS_KEY = 'beltborn.settings.haptics';
/** Ambient chatter (M7-WORLD-02, src/application/ambience.ts): Off, Fewer or Normal; a device setting, never in the save. */
const CHATTER_KEY = 'beltborn.settings.chatter';
/** Damage numbers over hits (M7-COMBAT-OOMPH): a device setting, never in the save; on unless turned off on this device. */
const DAMAGE_NUMBERS_KEY = 'beltborn.settings.damage-numbers';

/** A device setting from the browser's store, or null (private mode, storage off). */
function readSetting(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSetting(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // session only
  }
}

/** A mouse (or trackpad) to aim with: manual aim is offered only then, so phones keep Auto as it is. */
function hasMouse(): boolean {
  return window.matchMedia?.('(any-pointer: fine)').matches ?? false;
}
const TEXT_SIZES = [
  { id: 'normal', label: 'Normal', scale: 1 },
  { id: 'large', label: 'Large', scale: 1.15 },
  { id: 'largest', label: 'Largest', scale: 1.3 },
] as const;

function loadTextSize(): number {
  try {
    const i = TEXT_SIZES.findIndex((t) => t.id === localStorage.getItem(TEXT_KEY));
    return i < 0 ? 0 : i;
  } catch {
    return 0;
  }
}

/** Reduced motion: the stored choice, or else the device setting. */
function loadReducedMotion(): boolean {
  try {
    const v = localStorage.getItem(MOTION_KEY);
    if (v !== null) return v === '1';
  } catch {
    // fall through to the device preference
  }
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
/** Screen effects (M6-UI-CRT-01): the stored choice, else on unless the device asks for more contrast. */
function loadScreenEffects(): boolean {
  try {
    const v = localStorage.getItem(SCREEN_FX_KEY);
    if (v !== null) return v === '1';
  } catch {
    // fall through to the device preference
  }
  return !(window.matchMedia?.('(prefers-contrast: more)').matches ?? false);
}
const DEFAULT_SOUND: SoundSettings = { music: 0.8, effects: 0.9, ambience: 0.8, dialogue: 0.9, voice: 0.9, voices: true, muted: false };

function loadSoundSettings(): SoundSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(SOUND_KEY) ?? 'null') as Partial<SoundSettings> | null;
    if (!raw) return DEFAULT_SOUND;
    const clamp = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
    // Settings saved before translator voices (M5-VOICE-01) have no voice keys: they get the defaults, everything else is kept.
    return { music: clamp(raw.music, DEFAULT_SOUND.music), effects: clamp(raw.effects, DEFAULT_SOUND.effects), ambience: clamp(raw.ambience, DEFAULT_SOUND.ambience), dialogue: clamp(raw.dialogue, DEFAULT_SOUND.dialogue), voice: clamp(raw.voice, DEFAULT_SOUND.voice), voices: raw.voices !== false, muted: raw.muted === true };
  } catch {
    return DEFAULT_SOUND;
  }
}

function saveSoundSettings(s: SoundSettings): void {
  try {
    localStorage.setItem(SOUND_KEY, JSON.stringify(s));
  } catch {
    // Private mode or storage disabled: the setting lasts for this session.
  }
}
const AUTOSAVE_TICKS = 30 * 30;
/** Transactions that must be durable before anything else happens (masterplan §05.4). */
const SAVE_ON: ReadonlySet<GameEvent['type']> = new Set(['SectorChanged', 'LaneJumped', 'Salvaged', 'Discovered', 'HullBought', 'ShipSwitched', 'ShipCaptured', 'ShipSold', 'ContractAccepted', 'ContractDeclined', 'ContractCompleted', 'ContractAbandoned', 'AmendsMade', 'ScanPulsed', 'DeepScanned', 'CaptainHired', 'JobAssigned', 'PhraseLearned', 'PhrasebookBought', 'JobRecalled', 'FleetJobEnded', 'EnemyDestroyed', 'ShipDisabled', 'Repaired', 'Claimed', 'Built', 'RecipeSet', 'Transferred', 'DroneBought', 'DroneAssigned', 'Docked', 'Undocked', 'Sold', 'Bought', 'ModuleBought', 'ModuleInstalled', 'ModuleRemoved', 'ChoiceResolved', 'DialogueClosed', 'MissionCompleted', 'MissionStageCompleted', 'MissionPinned', 'SupplyUsed', 'HullGiven', 'DroneGiven', 'HullGranted', 'CreditsPaid', 'EnemySurrendered', 'WreckRecovered', 'EncounterArmed', 'EncounterResolved', 'EncounterWithdrew', 'BossPhaseChanged', 'RouteSet', 'DockTraded', 'ClaimSlotsRaised', 'ScenarioArmed', 'ScenarioStarted', 'ScenarioPaused', 'ScenarioEnded', 'AllyLost', 'RunWaypoint', 'FleetBought', 'RockGrabbed', 'RockReleased', 'RockCracked', 'RockCrushed']);

function loadMirrorSetting(): boolean {
  try {
    return localStorage.getItem(MIRROR_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMirrorSetting(mirrored: boolean): void {
  try {
    localStorage.setItem(MIRROR_KEY, mirrored ? '1' : '0');
  } catch {
    // A convenience preference only; the game works without storage.
  }
}

function webglAvailable(): boolean {
  const canvas = document.createElement('canvas');
  return canvas.getContext('webgl2') !== null || canvas.getContext('webgl') !== null;
}

/** Art-review mode (?review=1): cycle through every candidate hull sprite. */
function reviewHulls(registry: AssetRegistry): string[] {
  const entries = Object.entries(registry.sprites);
  const withLoadout = new Set(entries.filter(([id]) => id.startsWith('ship.')).map(([, s]) => s.hull));
  return entries.filter(([id, s]) => s.hull !== undefined && (id.startsWith('ship.') || !withLoadout.has(id))).map(([id]) => id).sort();
}

async function boot(): Promise<void> {
  // Ship effects review sheet (?review=fx, M6-SHIP-FX-01): hulls side by side with their engine and damage looks; no game.
  if (new URLSearchParams(location.search).get('review') === 'fx') {
    await startShipFxReview();
    return;
  }
  const reviewMode = new URLSearchParams(location.search).get('review') === '1';
  let mirrored = loadMirrorSetting();
  let sound = loadSoundSettings();
  let reducedMotion = loadReducedMotion();
  let textSize = loadTextSize();
  let screenEffects = loadScreenEffects();
  // Hints are on unless the player turned them off on this device.
  let hints = ((): boolean => {
    try {
      return localStorage.getItem(HINTS_KEY) !== '0';
    } catch {
      return true;
    }
  })();
  const applyTextSize = (): void => {
    document.documentElement.style.setProperty('--text-scale', String(TEXT_SIZES[textSize]!.scale));
    // The menu system's frame shows the detail instead of the list at the largest size (M5-UI-02).
    document.documentElement.dataset['textSize'] = TEXT_SIZES[textSize]!.id;
  };
  applyTextSize();
  document.body.classList.toggle('reduce-motion', reducedMotion);
  document.body.classList.toggle('screen-fx-off', !screenEffects);
  let menuPaused = false;
  /** The target info panel is open: the game waits, like under the menu (M5-HUD-01). */
  let infoPaused = false;
  /** "Hull breached" is showing (M6-FEEL-01): the game waits until the player has read it. */
  let defeatPaused = false;
  let saveNote = 'Not saved yet.';
  let reviewIndex = -1;
  let liveCounter = 0;
  let course: Course | null = null;
  /** The sector whose name was last shown on arrival (M5-HUD-01). */
  let announcedSector: string | null = null;

  if (!webglAvailable()) {
    el('fatal').textContent = 'BELTBORN needs WebGL, which this browser or device does not provide.';
    el('fatal').hidden = false;
    return;
  }
  // Boot beat, title and story intro (M5-INTRO-01). Automated runs (?e2e=1) go straight to the game unless they ask for it (&intro=1).
  const query = new URLSearchParams(location.search);
  const front = !reviewMode && (query.get('e2e') !== '1' || query.get('intro') === '1') ? new FrontEnd(el('stage')) : null;
  front?.showBoot();

  const content = bundledContent();
  // Audio: created on the first touch (browsers require a gesture), suspended in the background.
  const audioEngine = new WebAudioEngine(audioManifest(), sound);
  // Haptics (M7-PHYS-02-HAPTICS): the Vibration API where the browser has it (Android), else nothing (iPhone browsers).
  // A few of the sounds also tap, on the same frame and never more often (src/app/haptics-director.ts); so do the HUD's
  // tap buttons. Its own switch: Reduce motion does not turn it off.
  let hapticsOn = readSetting(HAPTICS_KEY) !== '0';
  let damageNumbers = readSetting(DAMAGE_NUMBERS_KEY) !== '0';
  const haptics = selectHaptics(navigator);
  const hapticsDirector = new HapticsDirector(haptics, () => performance.now(), () => hapticsOn);
  const audio = new AudioDirector(content, audioEngine, () => performance.now(), (id) => hapticsDirector.onSound(id));
  setPressFeedback((e) => hapticsDirector.onPress(e));
  const unlockAudio = (): void => audioEngine.unlock();
  for (const type of ['pointerdown', 'touchstart', 'keydown'] as const) document.addEventListener(type, unlockAudio, { capture: true, passive: true });
  // Quiet feedback for navigation (tabs, menus, maps); commands make their own sounds through events.
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target instanceof Element ? e.target.closest('button') : null;
      if (!target || target.disabled) return;
      // Undock is a lever with its own clunk (M7-PHYS-03-STAMP, played by the panel).
      if (target.id === 'btn-undock') return;
      if (target.matches('[id$="-back"], #btn-resume')) audio.cue('ui.back');
      else if (target.matches('[role="tab"], #top-buttons button, #btn-standing, #btn-codex, #btn-sound, #btn-mute, [data-jobs], [data-target], [data-course], #btn-new-game')) audio.cue('ui.select');
    },
    { capture: true },
  );
  const response = await fetch('assets/registry.json');
  if (!response.ok) throw new Error(`could not load asset registry (${response.status})`);
  const registry = (await response.json()) as AssetRegistry;
  if (registry.registryVersion !== 1) throw new Error('unsupported asset registry version');
  // The HUD's icons come straight out of the sprite atlas (M5-HUD-01).
  const atlasData = await fetch(`assets/${registry.atlas.data}`);
  if (!atlasData.ok) throw new Error(`could not load the sprite atlas (${atlasData.status})`);
  setIconMagic(registry.sprites);
  setIconAtlas(`assets/${registry.atlas.image}`, registry.atlas.size[0], registry.atlas.size[1], ((await atlasData.json()) as { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> }).frames);
  // The atlas's later pages (M7-STATION-05): the later ports' sprites, drawn in the target panel like any other.
  for (const p of registry.atlas.pages ?? []) {
    const pageData = await fetch(`assets/${p.data}`);
    if (!pageData.ok) throw new Error(`could not load sprite atlas page ${p.image} (${pageData.status})`);
    addIconAtlasPage(`assets/${p.image}`, p.size[0], p.size[1], ((await pageData.json()) as { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> }).frames);
  }
  // Magitech R3: the job sigils menu buttons carry, as CSS masks (src/ui/sigils.ts).
  installSigils(document.documentElement);
  const hulls = reviewHulls(registry);
  const portraits = new PortraitBook(content.portraits, registry.portraits);
  // Dock backdrops, item art, species plates and the glyph fonts (M6-ART-WORLD), bundled offline.
  const art = new IllustrationBook(content.illustrations, registry);
  registerGlyphFonts(art);

  const saves = new SaveService(new IndexedDbSaveStore(), content, () => Date.now());
  let loadProblems: readonly string[] = [];
  let loaded = null;
  try {
    const report = await saves.load();
    loaded = report.save;
    loadProblems = report.problems;
  } catch (error) {
    loadProblems = [`saves unavailable: ${String(error)}`];
  }
  const game = new Game(content, loaded?.state, `s${Date.now().toString(36)}`);
  if (loaded) saveNote = 'Continued from your last save.';
  /** The title offers Continue once there is a game on this device (a save loaded, or one started since). */
  let hasGame = loaded !== null;
  let savedAtUtcMs: number | null = loaded?.savedAtUtcMs ?? null;
  let offlineNote: string | null = null;
  const creditAway = (): void => {
    const before = new Map(game.state.colonies.map((c) => [c.id, c.storage] as const));
    const result = game.creditOffline(Date.now());
    if (result.batches === 0) return;
    // One line per colony that made something; the rock is named when there are several.
    const several = game.state.colonies.length > 1;
    const lines = game.state.colonies.flatMap((c) => {
      const was = before.get(c.id) ?? {};
      const gained = Object.entries(c.storage)
        .map(([id, n]) => [id, n - (was[id] ?? 0)] as const)
        .filter(([, n]) => n > 0)
        .map(([id, n]) => `${n} ${content.resources.get(id)!.name.toLowerCase()}`);
      if (gained.length === 0) return [];
      const name = content.sectors.get(sectorOfSite(content, c.site))!.claimSites.find((s) => s.id === c.site)!.claimedName;
      return [several ? `${name}: ${gained.join(', ')}` : gained.join(', ')];
    });
    offlineNote = `While you were away (${Math.max(1, Math.round(result.appliedMs / 60000))} min): ${lines.join('; ') || `${result.batches} batches`}`;
  };
  if (loaded) creditAway();
  else game.recordWallClock(Date.now());
  let hiddenAt = 0;

  let saving = false;
  let lastSavedTick = game.state.tick;
  const save = (): void => {
    // The combat tester never saves (owner, 2026-12-08): while it is open nothing is written, not even the clock.
    if (reviewMode || game.savesHeld) return;
    saving = true;
    game.recordWallClock(Date.now());
    lastSavedTick = game.state.tick;
    const written = saveUnlessHeld(saves, game);
    if (written === null) {
      saving = false;
      return;
    }
    void written.then((okay) => {
      saving = false;
      saveNote = okay ? `Saved at ${new Date().toLocaleTimeString()}.` : 'Could not save: storage is unavailable or full. Progress is kept while the game stays open.';
      if (okay) savedAtUtcMs = Date.now();
      document.body.dataset['saved'] = okay ? String(game.state.revision) : 'failed';
      if (!okay) tell('system', 'Could not save');
    });
  };

  /** A toast that is not an event's news (saving, arriving on a course, the greeting), kept in the message log too. */
  const tell = (category: MessageCategory, text: string): void => {
    hud.showToast(text);
    game.logMessages(newsDrafts([{ text, category, toast: true }]));
  };
  /** A refused command's toast: rock capture's ids worded (src/application/cradle-hud.ts), anything else as it came. */
  const refused = (detail: string): void => hud.showToast(cradleRefusal(detail), undefined, cradleRefusalShort(detail));
  const input = new DomInput(el('surface'), el('btn-brake'), mirrored);
  // Hands-on (M7-COMBAT-HANDSON; was Manual aim, M7-COMBAT-ACTIVE): the default on every device. You fire your main
  // guns yourself: with a mouse, the mouse is the reticle and the bindings fire the weapon groups (src/domain/aim.ts);
  // on a touch screen, FIRE is held and the guns fire at your target while it is. Your other guns (Auto) join in once you fire.
  // All automatic (`auto`) stays as an assist in Settings.
  let aimMode: AimMode = parseAimMode(readSetting(AIM_KEY));
  let fireBindings: FireBindings = parseBindings(readSetting(BINDINGS_KEY));
  /** The combat style (M7-COMBAT-STYLES): what FIRE, a drag and letting go of the stick do under Hands-on. */
  let combatStyle: CombatStyle = parseCombatStyle(readSetting(STYLE_KEY));
  /**
   * The combat tester's own style (its setup sheet starts it from the setting; never written back to the store). It
   * replaced the tester's Aim row: a tester fight always flies Hands-on, in this style.
   */
  let testerStyle: CombatStyle | null = null;
  /** The style flown now: the tester's pick in a tester fight, else the setting. Read every frame, so a change is live. */
  const style = (): CombatStyle => (game.testerOpen && testerStyle !== null ? testerStyle : combatStyle);
  /** Hands-on is on (any device; always in the combat tester). */
  const handsOn = (): boolean => game.testerOpen || aimMode === 'manual';
  /** Hands-on with a mouse: the mouse is the reticle. */
  const manualAim = (): boolean => handsOn() && hasMouse();
  /** Hands-on FIRE held down by a finger (src/ui/hud.ts, by pointer id: works while another finger steers). */
  let fireHeld = false;
  /** F. Let go to shoot: the guns held on purpose (FIRE's switch), and the tick the pilot last steered (null: not yet). */
  let letGoHold = false;
  let lastSteerTick: number | null = null;
  /** F: is the pilot steering now (the stick past its dead zone, or a steering key)? Notes the tick when they are. */
  const noteSteer = (tick: number): boolean => {
    const now = steering(input.read().thrust);
    if (lastSteerTick !== null && lastSteerTick > tick) lastSteerTick = null;
    if (now) lastSteerTick = tick;
    return now;
  };
  /** B. Aim stick: a tap's burst runs until this tick (-1: none). */
  let burstUntilTick = -1;
  /**
   * E. Charge and release: the sides held now (FIRE is every side; on PC, a gun button its side and the centre), the
   * sides already asked for, and whether a press may still start a charge (false after a refusal such as the lockout,
   * until everything is let go, so a held button does not retry into a wall of toasts).
   */
  let chargeWanted: readonly VolleySide[] = [];
  let chargeAsked: readonly VolleySide[] = [];
  let chargeArmed = true;
  /** E: start (or widen) the charge for the sides held; a side still refilling is asked again on the next tick. */
  const chargeStep = (): void => {
    if (chargeWanted.length === 0) {
      chargeAsked = [];
      chargeArmed = true;
      return;
    }
    if (!chargeArmed) return;
    const charging = game.flight.state.systems.volley.chargeTick !== null;
    const added = chargeWanted.filter((s) => !chargeAsked.includes(s));
    if (charging && added.length === 0) return;
    const ask = charging ? added : chargeWanted;
    const r = game.dispatch({ type: 'StartCharge', sides: ask });
    chargeAsked = chargeWanted;
    if (r.ok) return;
    if (r.code === 'refilling') chargeAsked = chargeAsked.filter((s) => !ask.includes(s));
    else if (!charging) {
      chargeArmed = false;
      hud.showToast(refusalText(r.code, r.detail));
    }
  };
  /** E: the sides held changed. Everything let go releases the charge toward `point` (null: the target). */
  const holdCharge = (sides: readonly VolleySide[], point: { readonly x: number; readonly y: number } | null): void => {
    const was = chargeWanted.length;
    chargeWanted = sides;
    if (sides.length === 0 && was > 0 && game.flight.state.systems.volley.chargeTick !== null) {
      const r = game.dispatch({ type: 'ReleaseCharge', point });
      if (!r.ok) hud.showToast(refusalText(r.code, r.detail));
    }
    chargeStep();
  };
  /** The missile binding was down last frame (MISSILE fires once per press). */
  let missileKeyDown = false;
  input.setManualMouse(manualAim());
  /** Mouse buttons whose press selected a thing (a rock, a station, a gate): they do not fire until released. */
  const selectingButtons = new Set<string>();
  // STRAFE (M6-COMBAT-04): toward the side the stick pushes across the nose, else the other side from last time.
  const strafe = (): void => {
    const r = game.dispatch({ type: 'Strafe', side: strafeSideFor(input.read().thrust, game.flight.state.ship.heading) });
    if (!r.ok) hud.showToast(refusalText(r.code, r.detail));
  };
  // The spell buttons (M7-SIGILS-01): Fold goes the way the stick points (along the nose when it is centred); the
  // other spells aim themselves. A refused cast says why in a toast, so a greyed button tapped on a phone explains itself.
  const castSpell = (button: number): void => {
    const t = input.read().thrust;
    const direction = Math.hypot(t.x, t.y) >= 0.33 ? Math.atan2(t.x, -t.y) : null;
    const r = game.dispatch({ type: 'CastSpell', button, direction });
    if (!r.ok) hud.showToast(refusalText(r.code, r.detail));
  };
  // MISSILE (M7-COMBAT-HANDSON): a salvo at the target; a refusal says why (reloading, empty, out of range).
  const launchMissiles = (): void => {
    const r = game.dispatch({ type: 'LaunchMissiles' });
    if (!r.ok) hud.showToast(refusalText(r.code, r.detail));
  };
  /** The target card as the aim mode shows it: AIM with a mouse, a held FIRE on a touch screen, else as is. */
  const targetFor = (flown: typeof game.flight.state): TargetView | null => {
    const view = selectTarget(content, flown);
    if (manualAim()) return withManualAim(view, autoGunCount(content, flown));
    if (handsOn() && style() === 'letgo' && !manualAim()) return withLetGoFire(view, letGoHold);
    // E: a finger on FIRE charges, it does not fire; the button keeps its FIRE look and the ring shows the charge.
    if (handsOn()) return withHandsOnFire(view, autoGunCount(content, flown), fireHeld && style() !== 'charge', style() === 'stick' ? STYLE_WORDS.stickReason : style() === 'charge' ? STYLE_WORDS.chargeReason : null);
    return view;
  };
  const doAction = (which: 'main' | 'second' | 'third' = 'main'): void => {
    // The flown game (M6-SIM-01: the battle sim's arena while a round runs); the commands go through dispatch either way.
    const flown = game.flight.state;
    const target = targetFor(flown);
    // The same bar the HUD draws: CRUSH / STOP (M7-WORLDBREAKER-03) can sit in a slot of its own while a rock is held.
    const bar = actionBar(target, cradleHud(content, flown)?.crush ?? null);
    const action = [bar.primary, ...bar.extras].find((x) => x?.slot === which)?.action;
    if (!action) return;
    // F. Let go to shoot: FIRE is a switch that holds the guns (or lets them fire again), not a command.
    if (handsOn() && style() === 'letgo' && which === 'main' && (action.kind === 'attack' || action.kind === 'cease')) {
      letGoHold = !letGoHold;
      return;
    }
    if (action.kind === 'crush' || action.kind === 'uncrush') {
      const r = game.dispatch({ type: 'CrushRock', on: action.kind === 'crush' });
      if (!r.ok) refused(refusalText(r.code, r.detail));
      return;
    }
    if (!target) return;
    const result =
      action.kind === 'mine' ? game.dispatch({ type: 'StartMining' })
      : action.kind === 'stop' ? game.dispatch({ type: 'StopMining' })
      : action.kind === 'dock' ? game.dispatch({ type: 'Dock', station: target.id })
      : action.kind === 'skip-dock' ? game.dispatch({ type: 'SkipDocking' })
      : action.kind === 'claim' ? game.dispatch({ type: 'Claim', site: target.id })
      : action.kind === 'talk' ? game.dispatch({ type: 'Talk', contact: target.id })
      : action.kind === 'attack' ? game.dispatch({ type: 'SetFiring', firing: true })
      : action.kind === 'strike' ? game.dispatch({ type: 'StrikeBell', landmark: target.id })
      : action.kind === 'cease' ? game.dispatch({ type: 'SetFiring', firing: false })
      : action.kind === 'jump' ? game.dispatch({ type: 'Jump', gate: target.id })
      : action.kind === 'salvage' ? game.dispatch({ type: 'Salvage', landmark: target.id })
      : action.kind === 'board' ? game.dispatch({ type: 'StartBoarding' })
      : action.kind === 'abort-board' ? game.dispatch({ type: 'CancelBoarding' })
      : action.kind === 'deep-scan' ? game.dispatch({ type: 'StartDeepScan' })
      : action.kind === 'surrender' ? game.dispatch({ type: 'OfferSurrender', enemy: target.id })
      : action.kind === 'recover' ? game.dispatch({ type: 'RecoverWreck', landmark: target.id })
      : action.kind === 'lure' ? game.dispatch({ type: 'ReleaseLure', encounter: flown.encounter.enemy?.encounter ?? '' })
      : action.kind === 'power' ? game.dispatch({ type: 'RouteVaultPower', vault: consoleAt(content, flown, target.id)?.def.id ?? '', console: consoleAt(content, flown, target.id)?.console.id ?? '' })
      : null;
    if (result === null) {
      if (game.simOpen || game.testerOpen) return;
      input.cancelAll();
      panels.openColony();
      return;
    }
    if (!result.ok) refused(refusalText(result.code, result.detail));
  };
  /**
   * GRAB / LET GO (M7-WORLDBREAKER-03): the button (a finger on it) or G. GRAB acts the moment it is pressed; LET GO only
   * after it is held `LET_GO_HOLD_MS` (it loses the rock), and a press lifted early says to hold it. A press counts for
   * the button it began on: the GRAB that closes the jaws never runs on into a LET GO.
   */
  let gripButtonDown = false;
  /** The button went down since the last frame (a quick tap can go down and up between two frames). */
  let gripButtonTapped = false;
  let gripWasDown = false;
  let gripPress: { readonly kind: 'grab' | 'let-go'; readonly at: number; done: boolean } | null = null;
  const stepGrip = (flown: typeof game.flight.state, keyDown: boolean, keyTapped: boolean): void => {
    const view = cradleHud(content, flown)?.grip ?? null;
    const began = (gripButtonTapped || keyTapped) && view !== null;
    gripButtonTapped = false;
    const down = (gripButtonDown || keyDown) && view !== null;
    const now = performance.now();
    if (view !== null && (began || (down && !gripWasDown))) {
      gripPress = { kind: view.kind, at: now, done: false };
      if (view.kind === 'grab') {
        gripPress.done = true;
        const rock = flown.target;
        const r = rock === null ? null : game.dispatch({ type: 'GrabRock', rock });
        if (r !== null && !r.ok) refused(refusalText(r.code, r.detail));
      }
    }
    if (down && gripPress !== null && gripPress.kind === 'let-go' && !gripPress.done && view.kind === 'let-go' && now - gripPress.at >= LET_GO_HOLD_MS) {
      gripPress.done = true;
      const r = game.dispatch({ type: 'ReleaseRock' });
      if (!r.ok) refused(refusalText(r.code, r.detail));
    }
    if (!down && gripPress !== null && gripPress.kind === 'let-go' && !gripPress.done) hud.showToast(CRADLE_WORDS.holdHint, 2000, CRADLE_WORDS.holdHintShort, 'tow');
    if (!down) gripPress = null;
    gripWasDown = down;
    const arming = down && gripPress !== null && gripPress.kind === 'let-go' && !gripPress.done && view?.kind === 'let-go';
    hud.setGripArming(arming ? (now - gripPress!.at) / LET_GO_HOLD_MS : null);
  };
  const hud = new Hud(
    {
      onComms: () => {
        input.cancelAll();
        const r = game.dispatch({ type: 'OpenComms' });
        if (!r.ok) hud.showToast(refusalText(r.code, r.detail));
      },
      onAction: (slot) => doAction(slot),
      onScan: () => {
        const r = game.dispatch({ type: 'ScanPulse' });
        if (!r.ok) hud.showToast(refusalText(r.code, r.detail));
      },
      onPhase: () => {
        const r = game.dispatch({ type: 'ActivatePhase' });
        if (!r.ok) hud.showToast(refusalText(r.code, r.detail));
      },
      onStrafe: () => strafe(),
      onSpell: (button) => castSpell(button),
      onMissile: () => launchMissiles(),
      onGripHold: (down) => {
        gripButtonDown = down;
        if (down) gripButtonTapped = true;
      },
      onFireHold: (down) => {
        fireHeld = down;
        // E. Charge and release: the press starts the charge and the lift lets it go, on the spot (a tap is a light shot).
        if (handsOn() && !manualAim() && style() === 'charge') holdCharge(down ? VOLLEY_SIDES : [], null);
      },
      onMenu: () => {
        if (game.testerOpen) {
          testerToSetup();
          return;
        }
        closeInfo();
        menuPaused = true;
        input.cancelAll();
        panels.openMenu();
      },
      onObjective: () => {
        if (game.testerOpen) return;
        closeInfo();
        menuPaused = true;
        input.cancelAll();
        panels.openJournal();
      },
      onInfo: () => {
        const t = selectTarget(content, game.flight.state);
        if (t === null) return;
        infoPaused = true;
        input.cancelAll();
        info.open(targetInfo(t), t.speaker ?? null);
      },
      // The combat alert over a sheet that does not pause the game (the colony sheet): one tap back to flight (M6-COMBAT-03).
      onBackToFlight: () => {
        if (panels.kind === 'colony') panels.back();
        input.cancelAll();
      },
      // The battle sim's tag (M6-SIM-01): end the round; its card waits in the Workshop.
      onEndSim: () => {
        input.cancelAll();
        game.stopSim();
      },
      // The elective run's box (M8-ENDGAME U2): Abandon, after its confirmation. Nothing earned is lost.
      onAbandonElective: () => {
        const r = game.dispatch(abandonElectiveCommand());
        if (!r.ok) hud.showToast(refusalText(r.code, r.detail));
      },
      onNextHull: () => {
        reviewIndex = (reviewIndex + 1) % hulls.length;
        hud.showToast(hulls[reviewIndex]!);
      },
    },
    reviewMode,
  );
  hud.setMirrored(mirrored);
  const closeInfo = (): void => {
    if (!info.isOpen) return;
    info.close();
    infoPaused = false;
    input.cancelAll();
  };
  const defeat = new DefeatCard();
  // The final scene (M8-FINALE-UI, src/ui/finale.ts): over everything when 8.3 completes and from Journal > Story; it
  // reads the state and changes nothing, and the game waits under it.
  const finale = installFinale({
    game,
    content,
    backgrounds: registry.backgrounds,
    spriteSize: (id) => registry.sprites[id]?.size ?? null,
    portraits,
    reducedMotion: () => reducedMotion,
    speak: (clip) => audioEngine.speak(clip === null ? null : voiceFile(clip)),
    voiceState: (clip) => (audioEngine.speaking === voiceFile(clip) ? 'playing' : audioEngine.voiceOn === voiceFile(clip) ? 'loading' : 'none'),
    onChange: () => input.cancelAll(),
  });
  // The ship exhibition (M8-ENDGAME U1, src/ui/exhibition.ts): Dock Nine's board when Homecoming completes and from
  // Journal > Story; it reads the state and changes nothing, and the game waits under it.
  const exhibition = installExhibition({
    game,
    content,
    spriteSize: (id) => registry.sprites[id]?.size ?? null,
    reducedMotion: () => reducedMotion,
    onChange: () => input.cancelAll(),
  });
  /** When the shield and hull bars last rang for a hit (real ms; M6-FEEL-01). */
  const hitRungAt = { hull: -Infinity, shield: -Infinity };
  const info = new TargetInfo(portraits, () => closeInfo(), (tab, id) => {
    // The info panel's "Codex entry" link (M5-UI-02): the ship menu's Codex on that entry; still paused.
    closeInfo();
    menuPaused = true;
    input.cancelAll();
    panels.openCodex(tab, id);
  }, art);

  // Ambient life (M7-WORLD-02, src/application/ambience.ts): presentation memory for this session, never saved. The port
  // board is chosen once per dock (the first time a screen asks for it) and kept while the ship stays docked.
  let chatter: ChatterLevel = parseChatter(readSetting(CHATTER_KEY));
  let boardMemory: AmbienceMemory = NO_AMBIENCE;
  let board: { readonly key: string; readonly view: PortBoardView | null } | null = null;
  let dockVisit = 0;
  const portBoard = (): PortBoardView | null => {
    const st = game.state;
    if (st.dockedAt === null) return null;
    const key = `${st.dockedAt}#${dockVisit}`;
    if (board?.key !== key) {
      const picked = selectPortBoard(content, st, boardMemory, new SeededRandom(st.tick * 4 + dockVisit), chatter);
      boardMemory = picked.memory;
      board = { key, view: picked.board };
    }
    return board.view;
  };
  let radio: RadioMemory = NO_RADIO;
  const radioRng = new SeededRandom(20261212);
  const radioChip = new RadioCaptionChip();

  // Settings shared by the pause menu and the title screen.
  const panelsSettings: TitleSettings = {
    sound: () => sound,
    setSound: (s) => {
      sound = s;
      audioEngine.setSettings(s);
      saveSoundSettings(s);
    },
    textSize: () => TEXT_SIZES[textSize]!.label,
    nextTextSize: () => {
      textSize = (textSize + 1) % TEXT_SIZES.length;
      applyTextSize();
      hud.relayout();
      try {
        localStorage.setItem(TEXT_KEY, TEXT_SIZES[textSize]!.id);
      } catch {
        // session only
      }
    },
    reducedMotion: () => reducedMotion,
    toggleReducedMotion: () => {
      reducedMotion = !reducedMotion;
      document.body.classList.toggle('reduce-motion', reducedMotion);
      try {
        localStorage.setItem(MOTION_KEY, reducedMotion ? '1' : '0');
      } catch {
        // session only
      }
    },
    isMirrored: () => mirrored,
    toggleMirror: () => {
      mirrored = !mirrored;
      input.setMirrored(mirrored);
      hud.setMirrored(mirrored);
      saveMirrorSetting(mirrored);
    },
    controls: {
      available: () => true,
      mouse: hasMouse,
      aimMode: () => aimMode,
      toggleAimMode: () => {
        aimMode = aimMode === 'manual' ? 'auto' : 'manual';
        writeSetting(AIM_KEY, aimMode);
        input.setManualMouse(manualAim());
        selectingButtons.clear();
      },
      style: () => combatStyle,
      setStyle: (next) => {
        combatStyle = next;
        writeSetting(STYLE_KEY, next);
      },
      bindings: () => fireBindings,
      setBindings: (b) => {
        fireBindings = b;
        writeSetting(BINDINGS_KEY, serializeBindings(b));
      },
    },
    screenEffects: () => screenEffects,
    toggleScreenEffects: () => {
      screenEffects = !screenEffects;
      document.body.classList.toggle('screen-fx-off', !screenEffects);
      try {
        localStorage.setItem(SCREEN_FX_KEY, screenEffects ? '1' : '0');
      } catch {
        // session only
      }
    },
    chatter: {
      level: () => chatter,
      set: (level) => {
        chatter = level;
        writeSetting(CHATTER_KEY, level);
        if (level === 'off') radioChip.hide();
      },
    },
    damageNumbers: {
      on: () => damageNumbers,
      toggle: () => {
        damageNumbers = !damageNumbers;
        writeSetting(DAMAGE_NUMBERS_KEY, damageNumbers ? '1' : '0');
      },
    },
    haptics: {
      available: () => haptics.supported,
      on: () => hapticsOn,
      toggle: () => {
        hapticsOn = !hapticsOn;
        writeSetting(HAPTICS_KEY, hapticsOn ? '1' : '0');
        // Turned on: one tap, so the player feels what the switch does (nothing when turned off).
        hapticsDirector.preview('medium');
      },
    },
  };
  const panels = new Panels(
    game,
    {
      ...panelsSettings,
      hints: () => hints,
      toggleHints: () => {
        hints = !hints;
        try {
          localStorage.setItem(HINTS_KEY, hints ? '1' : '0');
        } catch {
          // session only
        }
      },
      newGame: () => startNewGame(),
      toTitle: front
        ? () => {
            save();
            input.cancelAll();
            phaser.loop.sleep();
            front.showTitle();
          }
        : null,
      saveStatus: () => (reviewMode ? 'Art review mode: saving is off.' : saveNote),
      onClose: () => {
        menuPaused = false;
      },
      // Voices (M5-VOICE-01, per page since M5-VOICE-03): the clips near this line decode ahead; each page says its own, or stops the last.
      speak: (voice, ahead) => {
        audioEngine.preloadVoices(ahead.map(voiceFile));
        audioEngine.speak(voice === null ? null : voiceFile(voice));
      },
      // The speaking portrait (M7-WORLD-SPEAK-01) asks whether a line's clip is playing, still loading, or done.
      voiceState: (voice) => {
        const file = voiceFile(voice);
        return audioEngine.speaking === file ? 'playing' : audioEngine.voiceOn === file ? 'loading' : 'none';
      },
      smack: () => audio.cue('comms.translator-smack'),
      // The monitor's opening clatter (M6-UI-CRT-01): the theme names a UI cue (content/monitors.json).
      monitorCue: (cue) => audio.cue(cue),
      // The station terminal's stamp and Undock lever (M7-PHYS-03-STAMP): `ui.stamp`, `ui.lever` (src/audio/routing.ts).
      controlCue: (cue) => audio.cue(cue),
      portBoard,
    },
    (text) => refused(text),
    {
      course: () => course,
      setCourse: (c) => {
        course = c;
      },
    },
    portraits,
    (id) => registry.sprites[id] ?? null,
    art,
  );
  const minimap = el<HTMLCanvasElement>('minimap');
  minimap.addEventListener('click', () => {
    // The map is the real game's: not over a tester fight.
    if (game.testerOpen) return;
    menuPaused = true;
    input.cancelAll();
    panels.openMap('sector');
  });

  /** PIP's combat barks (M6-COMBAT-03c): their memory (presentation only, never saved) and the events since the last frame. */
  let barks: BarkMemory = NO_BARKS;
  let barkEvents: GameEvent[] = [];
  /**
   * PIP's voice outside conversations (M6-VOICE-PIP-01): his clips are found by their words; when one plays is
   * src/application/pip-voice.ts's call (presentation memory, never saved), and the engine only plays or stops it.
   */
  const pipBook = pipVoiceBook(pipLines(content));
  let pipVoice: PipVoiceMemory = NO_PIP_VOICE;
  let pipNewsClip: string | null = null;
  let pipBarkClip: string | null = null;
  const pipFile = (text: string | null): string | null => {
    const clip = pipClipFor(pipBook, text);
    return clip === null ? null : voiceFile(clip);
  };
  // Sound, hit rings and PIP's barks follow the game as flown (M6-SIM-01: the arena while a round runs); coaching,
  // news and saves below follow the real game only, so nothing a sim round does is told, logged or saved.
  game.flight.subscribe((events, state) => audio.onEvents(events, state));
  game.subscribe((events) => coach.onEvents(events, performance.now()));
  game.flight.subscribe((events) => {
    // PIP's combat barks read them once a frame (bounded: a frame without the flight running never reads them).
    if (barkEvents.length < 512) barkEvents.push(...events);
    // Hits on your ship ring the vitals bar that took them (M6-FEEL-01; the scene draws the pulse and sparks).
    const now = performance.now();
    for (const e of events) {
      if (e.type !== 'ShipHit') continue;
      for (const kind of ['shield', 'hull'] as const) {
        if (e[kind] > 0 && now - hitRungAt[kind] >= 200) {
          hitRungAt[kind] = now;
          hud.hit(kind);
        }
      }
    }
  });
  game.onRejected(() => audio.onRejected());
  // What happens is told as news (src/application/event-news.ts): each item a toast (some a moment later, the sector
  // name on arrival only in the log) and every item kept in the saved message log (M5-HUD-02).
  const news = new EventNews(content);
  game.subscribe((events) => {
    // A panel opening or closing drops the touch in progress; a fleet trip only refreshes what the Hangar shows.
    const panelChange = panelEffect(events);
    const mustSave = events.some((e) => SAVE_ON.has(e.type));
    const told = news.read(game.state, events, mirrored);
    // Each dock is a new visit for the port board (M7-WORLD-02).
    if (events.some((e) => e.type === 'Docked' || e.type === 'Undocked')) dockVisit++;
    for (const n of told) {
      // Beaten and towed (M6-FEEL-01): the card says what happened, over the station sheet; the game waits for it.
      if (n.defeat) {
        closeInfo();
        defeatPaused = true;
        input.cancelAll();
        defeat.open(n.defeat, () => {
          defeatPaused = false;
          input.cancelAll();
        });
        continue;
      }
      // A delayed PIP line (the Hollow-17 clue) is voiced when its toast shows, not before.
      if (n.pip && n.delayMs === undefined) pipNewsClip = pipClipFor(pipBook, n.text) ?? pipNewsClip;
      else if (n.pip) window.setTimeout(() => (pipNewsClip = pipClipFor(pipBook, n.text) ?? pipNewsClip), n.delayMs);
      if (!n.toast) continue;
      if (n.delayMs === undefined) hud.showToast(n.text, n.ms, n.short, n.icon);
      else window.setTimeout(() => hud.showToast(n.text, n.ms, n.short, n.icon), n.delayMs);
    }
    game.logMessages(newsDrafts(told));
    finale.onEvents(events);
    exhibition.onEvents(events);
    if (panelChange === 'reopen') input.cancelAll();
    if (panelChange !== 'none') panels.sync();
    if (mustSave) save();
  });

  // Read-only state probe for the browser play-through script. Off unless asked for; it cannot change anything.
  if (new URLSearchParams(location.search).get('e2e') === '1') {
    (window as unknown as { beltbornState: () => unknown }).beltbornState = () => game.state;
    // QA (M7-WORLD-02): the ambient state as shown (radio memory, caption chip, this dock's board), and the radio's next
    // opportunity brought to now so a capture need not wait a minute of play (the pick itself may still be quiet).
    (window as unknown as { beltbornAmbience: () => unknown }).beltbornAmbience = () => ({ radio, chip: radioChip.shown, board: board?.view ?? null, chatter });
    (window as unknown as { beltbornRadioNow: () => void }).beltbornRadioNow = () => {
      if (radio.sector === game.state.sectorId && radio.nextTick !== null) radio = { ...radio, nextTick: game.state.tick };
    };
    // QA (M6-SIM-01): the battle sim as the player sees it: whether a round is flying, its arena and tally, and the last card.
    (window as unknown as { beltbornSim: () => unknown }).beltbornSim = () => ({ open: game.simOpen, round: game.simRound === null ? null : { opponent: game.simRound.opponent, outcome: game.simRound.outcome, ticks: game.simRound.tally.ticks, sector: game.simRound.state.sectorId, hull: game.simRound.state.combat.hull, foes: game.simRound.foes }, report: game.simReport });
    // QA (combat tester): whether a tester fight is flying, its setup, the ship and the hostiles in its own state.
    (window as unknown as { beltbornTester: () => unknown }).beltbornTester = () => {
      const t = game.testerRound;
      if (t === null) return { open: false };
      const s = t.state;
      const foes = [...(s.encounter.enemy === null ? [] : [s.encounter.enemy]), ...s.encounter.wing].map((e) => ({ id: e.id, def: e.def, x: e.x, y: e.y, hull: e.hull, shield: e.shield }));
      return { open: true, lost: t.lost, posts: t.posts, setup: t.setup, tick: s.tick, sector: s.sectorId, hullId: s.hullId, fit: Object.fromEntries(Object.entries(s.fit).map(([slot, i]) => [slot, s.modules[i]])), ship: s.ship, combat: s.combat, heat: s.systems.heat, foes, rocks: s.asteroids.length, log: testerLog.map((e) => e.text), target: s.target, fireModes: s.fireModes, guns: shipStats(content, s).weapons.map((w) => w.slot), shots: { ...testerShots }, racks: s.systems.racks, pilotFire: s.systems.pilotFire, missiles: s.systems.missiles.length, volley: s.systems.volley, cargo: s.cargo, cradle: s.systems.cradle, asteroids: s.asteroids.map((a) => ({ id: a.id, kind: a.kind, x: a.x, y: a.y, radius: a.radius, remaining: a.remaining, initialYield: a.initialYield, resource: a.resource })) };
    };
    // QA: sprite lighting quality for A/B frame timing (M6-ART-LIGHT-01); render only, no game state.
    (window as unknown as { beltbornLighting: (q: 'full' | 'star' | 'off') => void }).beltbornLighting = (q) => scene.setLightQuality(q);
    // QA: render every cue and music layer offline and report peaks (no sound is played).
    (window as unknown as { beltbornAudioCheck: (wav: boolean) => Promise<unknown> }).beltbornAudioCheck = (wav) => renderAll(audioManifest(), wav);
    (window as unknown as { beltbornAudioRunning: () => boolean }).beltbornAudioRunning = () => audioEngine.running;
    // QA: the translator clip playing now (a file under assets/audio/), or null.
    (window as unknown as { beltbornVoice: () => string | null }).beltbornVoice = () => audioEngine.speaking;
    // QA: the edge markers drawn last frame and the HUD boxes they keep clear of, both in CSS pixels (M4-12).
    (window as unknown as { beltbornHud: () => unknown }).beltbornHud = () => {
      const c = phaser.canvas.getBoundingClientRect();
      const k = c.width / phaser.canvas.width;
      return { marks: scene.edgeMarks.map((m) => ({ x: c.left + m.x * k, y: c.top + m.y * k })), half: 7 * k, boxes: hud.boxes(), card: el('target-card').dataset['place'] ?? '0', bossLow: el('hud').classList.contains('boss-low'), info: info.isOpen };
    };
    (window as unknown as { beltbornAudioMusic: () => string | null }).beltbornAudioMusic = () => audioEngine.musicSource;
    // QA: where a world point is on screen in CSS pixels, and CSS pixels per world unit, as last drawn (the camera leads
    // the ship and widens at speed since M6-FEEL-01, so the ship is no longer always in the middle).
    (window as unknown as { beltbornWorldToScreen: (x: number, y: number) => unknown }).beltbornWorldToScreen = (x, y) => scene.worldToScreen(x, y);
    // QA (M7-STATION-05): the sprite atlas as loaded, every page joined: sources, frames per source, sprites with no frame.
    (window as unknown as { beltbornSprites: () => unknown }).beltbornSprites = () => scene.spriteFrames;
    // QA (M7-SHIP-LIFE-V2): the player ship's life as drawn (mode, live puffs, pose key); render only, read only.
    (window as unknown as { beltbornLife: () => unknown }).beltbornLife = () => scene.playerLife;
    // QA (M7-SHIP-LIFE-POLISH): each hostile's ship life as drawn and the cues it took (recoils, launches, refilling).
    (window as unknown as { beltbornHostileLife: () => unknown }).beltbornHostileLife = () => scene.hostileLives;
    // QA: the manual aim the ticks get (M7-COMBAT-ACTIVE): the reticle's world point and the groups held, or null under Auto.
    (window as unknown as { beltbornAim: () => unknown }).beltbornAim = () => game.flight.aim;
    // QA: your guns' drawn poses (M6-COMBAT-03): angle to the hull and whether each is parked at its arc's limit.
    (window as unknown as { beltbornGuns: () => unknown }).beltbornGuns = () => scene.gunPoses;
    // QA: the shots drawn as misses now (M6-COMBAT-04): shooter:gun@tick=pass, newest last.
    (window as unknown as { beltbornMisses: () => string[] }).beltbornMisses = () => scene.missesInFlight;
    // QA (M7-COMBAT-FEEL): the hit and kill juice counters (hitstops, frozen frames, kills, kill marks, dodge cues, chunks).
    (window as unknown as { beltbornJuice: () => unknown }).beltbornJuice = () => scene.juice;
    // QA (M7-COMBAT-FEEL): the last combat events the flown game raised (dodges, shots at you, hits, kills), with their tick.
    const combatLog: { tick: number; event: GameEvent }[] = [];
    const logged: ReadonlySet<GameEvent['type']> = new Set(['VolleyDodged', 'ShotMissed', 'ShotLanded', 'ShipHit', 'HostileHit', 'EnemyDestroyed', 'Strafed', 'LimbBroken', 'SubsystemDown', 'VolleyFired', 'ChargeLost']);
    game.flight.subscribe((events, state) => {
      for (const e of events) if (logged.has(e.type)) combatLog.push({ tick: state.tick, event: e });
      if (combatLog.length > 600) combatLog.splice(0, combatLog.length - 600);
    });
    (window as unknown as { beltbornCombatLog: () => unknown }).beltbornCombatLog = () => combatLog.slice();
    // QA: the flight camera's state (lead in view pixels, zoom, logical canvas size) and whether "Hull breached" is showing.
    (window as unknown as { beltbornCamera: () => unknown }).beltbornCamera = () => ({ ...scene.cameraState(), canvas: { width: phaser.canvas.width, height: phaser.canvas.height }, defeat: defeat.isOpen });
    // QA: frame timing ring (simulation, scene update, draw submission, frame interval in ms), oldest first; `since` is a frame count from an earlier read.
    (window as unknown as { beltbornTiming: (since?: number) => unknown }).beltbornTiming = (since = 0) => {
      const t = scene.timing;
      const from = Math.max(since, t.n - 900);
      const pick = (xs: Float32Array): number[] => Array.from({ length: t.n - from }, (_, k) => xs[(from + k) % 900]!);
      return { n: t.n, sim: pick(t.sim), update: pick(t.update), render: pick(t.render), interval: pick(t.interval), heap: (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null };
    };
  }

  const startNewGame = (pilot?: { readonly name: string; readonly portrait: string }): void => {
    game.reset(createNewGame(content));
    // The pilot chosen in PIP's boot sequence (M6-PILOT-01), through the command like any other change. A refusal
    // (it cannot happen with the picker's own choices) leaves the default pilot.
    if (pilot) game.dispatch({ type: 'SetPilot', name: pilot.name, portrait: pilot.portrait });
    game.recordWallClock(Date.now());
    scene.resync();
    // Rebuild the world for the new game's sector (the old game may have been somewhere else).
    if (scene.sys.isActive()) scene.scene.restart();
    hasGame = true;
    save();
  };

  const view = fitView(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  /** The fit at rest, and the logical height the flight camera has widened the view to (M6-FEEL-01). */
  let fitNow = view;
  let viewHeight = view.height;
  // A phone held upright shows "Rotate your device" over the game (index.html #rotate-hint): the game waits under it
  // rather than flying on unseen (M6-COMBAT-03: no screen leaves you being shot unaware).
  const rotateHint = window.matchMedia('(orientation: portrait) and (max-width: 600px)');
  const isPaused = (): boolean => menuPaused || infoPaused || defeatPaused || finale.overlay.isOpen || exhibition.overlay.isOpen || document.hidden || rotateHint.matches || (front?.blocking ?? false);
  /** Once per engagement: the combat-start alert's memory (presentation only, never saved; M6-COMBAT-03). */
  let engagement: EngagementMemory = NO_ENGAGEMENT;
  const pipBark = new PipBark();
  // Things to say when the game first appears (a skipped save, colony output while away): after the title, if there is one.
  let greeting: (() => void) | null = null;
  const waypoint = (): { x: number; y: number; label: string; distance: number; viaGate: boolean } | null => (course ? courseWaypoint(content, game.state, course) : null);
  // The HUD's boxes in view pixels, for the edge markers (re-converted whenever the HUD re-measures them).
  let hudCss: readonly Rect[] | null = null;
  let hudView: readonly Rect[] = [];
  let hudViewWidth = 0;
  const hudBoxes = (): readonly Rect[] => {
    const boxes = hud.boxes();
    // The logical canvas widens at speed (M6-FEEL-01): its new width changes the conversion too.
    if (boxes !== hudCss || phaser.canvas.width !== hudViewWidth) {
      hudCss = boxes;
      hudViewWidth = phaser.canvas.width;
      const c = phaser.canvas.getBoundingClientRect();
      hudView = toViewRects(boxes, { left: c.left, top: c.top, right: c.right, bottom: c.bottom }, phaser.canvas.width);
    }
    return hudView;
  };
  /**
   * Manual aim, each tick before the input is read: the reticle where the mouse is in the world, and the groups whose
   * bindings are held, through the application's aim commands (`Game.aim`). A press on a thing that is not a hostile
   * (a rock, a station, a gate) selects it instead of firing, so the mouse still picks where to mine and dock. Under
   * Auto, with a screen open, or with no mouse, nothing is held and the aim goes back to Auto.
   */
  const syncAim = (): void => {
    const now = game.flight.aim;
    // E: a charge held when the style changes (or Hands-on goes off) is let go, not left to lock the guns out.
    if ((!handsOn() || style() !== 'charge') && (chargeWanted.length > 0 || game.flight.state.systems.volley.chargeTick !== null)) {
      chargeWanted = [];
      if (game.flight.state.systems.volley.chargeTick !== null) game.dispatch({ type: 'ReleaseCharge', point: null });
      chargeStep();
    }
    if (!handsOn()) {
      fireHeld = false;
      if (now !== null) game.aim({ type: 'SetAim', point: null });
      return;
    }
    const flown = game.flight.state;
    if (!manualAim()) {
      // Hands-on on a touch screen (M7-COMBAT-HANDSON): the aim sits on your target (else the hostile fighting you
      // nearest, else ahead of the nose) and FIRE held is every gun group. Each gun still fires only in its own range
      // and arcs: the domain's auto-aim within arcs, as before.
      const foe = handsOnHostile(content, flown);
      const ship = flown.ship;
      let point = foe !== null ? { x: foe.x, y: foe.y } : { x: ship.x + Math.sin(ship.heading) * 120, y: ship.y - Math.cos(ship.heading) * 120 };
      let firing = fireHeld;
      if (style() === 'stick') {
        // B. Aim stick (M7-COMBAT-STYLES): a press fires at the target as in Hold to fire; a quick tap keeps a short
        // burst going after the lift; a drag aims every gun that way (snapping onto a hostile near the line); sliding
        // back to the middle holds fire until the finger lifts.
        if (hud.takeStickTaps() > 0) burstUntilTick = flown.tick + STICK_BURST_TICKS;
        if (burstUntilTick - flown.tick > STICK_BURST_TICKS) burstUntilTick = -1;
        const stick = hud.stick;
        const aimed = stick.phase === 'aiming' ? stickAim(content, flown, stickReach(shipStats(content, flown)), stick.dx, stick.dy) : null;
        if (aimed !== null) point = { x: aimed.x, y: aimed.y };
        firing = stick.phase === 'aiming' ? aimed !== null : stick.phase === 'cancelled' ? false : fireHeld || flown.tick < burstUntilTick;
      } else burstUntilTick = -1;
      if (style() === 'letgo') {
        // F. Let go to shoot (M7-COMBAT-STYLES): the guns fire at the target while the stick is let go, a beat after
        // the last push; steering holds them. FIRE is a small switch that holds them on purpose.
        const target = letGoHostile(content, flown);
        if (target !== null) point = { x: target.x, y: target.y };
        firing = !letGoHold && target !== null && letGoFires(noteSteer(flown.tick), lastSteerTick, flown.tick);
      }
      if (style() === 'charge') {
        // E. Charge and release (M7-COMBAT-STYLES): FIRE charges instead of firing (src/domain/volley.ts); the press and
        // the lift are commands sent from the button itself, and a side still refilling is asked again here.
        chargeStep();
        firing = false;
      }
      game.aim({ type: 'SetAim', point });
      const groups = firing && !panels.isOpen && !isPaused() ? [...HANDS_ON_GROUPS] : [];
      const held = game.flight.aim?.held ?? [];
      if (groups.length !== held.length || groups.some((g, i) => g !== held[i])) game.aim({ type: 'FireGroups', groups });
      return;
    }
    for (const press of input.takeMousePresses()) {
      if (panels.isOpen) continue;
      const world = scene.screenToWorld(press.x, press.y);
      const picked = pickEntity(content, flown, world.x, world.y, 14);
      if (picked !== null && hostileById(flown, picked) === null) {
        selectingButtons.add(press.code);
        if (picked !== flown.target) game.dispatch({ type: 'SelectTarget', target: picked });
      }
    }
    const down = input.heldCodes();
    for (const code of [...selectingButtons]) if (!down.has(code)) selectingButtons.delete(code);
    for (const code of selectingButtons) down.delete(code);
    const mouse = input.mouseClient;
    const ship = flown.ship;
    const point = mouse !== null ? scene.screenToWorld(mouse.x, mouse.y) : { x: ship.x + Math.sin(ship.heading) * 100, y: ship.y - Math.cos(ship.heading) * 100 };
    game.aim({ type: 'SetAim', point });
    // A touch screen with a mouse too: a finger on FIRE holds every gun group as well.
    let fromKeys = groupsFor([...actionsHeld(fireBindings, down), ...(fireHeld ? (['fire-all'] as const) : [])]);
    if (style() === 'letgo') {
      // F on PC: with no steering key held (a beat after the last), every gun fires toward the reticle while a hostile
      // is fighting you; a gun button held picks which side fires instead.
      const live = !letGoHold && letGoHostile(content, flown) !== null && letGoFires(noteSteer(flown.tick), lastSteerTick, flown.tick);
      if (!live) fromKeys = fromKeys.filter((g) => g === 'missiles');
      else if (fromKeys.every((g) => g === 'missiles')) fromKeys = [...HANDS_ON_GROUPS, ...fromKeys];
    }
    if (style() === 'charge') {
      // E on PC: a gun button held charges its side (and the centre guns); both buttons charge every side. Let go of
      // them all and the volley flies toward the reticle. Only MISSILE's binding still fires as it is.
      const sides = panels.isOpen || isPaused() ? [] : VOLLEY_SIDES.filter((s) => fromKeys.includes(s));
      holdCharge(sides, point);
      fromKeys = fromKeys.filter((g) => g === 'missiles');
    }
    const groups = panels.isOpen || isPaused() ? [] : fromKeys;
    const held = game.flight.aim?.held ?? [];
    if (groups.length !== held.length || groups.some((g, i) => g !== held[i])) game.aim({ type: 'FireGroups', groups });
  };
  const scene = new FlightScene({
    game: game.flight,
    registry,
    readInput: () => {
      syncAim();
      return panels.isOpen ? NO_INPUT : input.read();
    },
    isPaused,
    reviewSprite: () => (reviewIndex >= 0 ? hulls[reviewIndex]! : null),
    waypoint: () => waypoint(),
    reducedMotion: () => reducedMotion,
    screenEffects: () => screenEffects,
    damageNumbers: () => damageNumbers,
    hudBoxes,
    // Experiment (M6-ART-EXP): normal-mapped sprite lighting, only with ?normals=1; the default look is unchanged.
    normalMaps: new URLSearchParams(location.search).get('normals') === '1',
    aimLine: () => handsOn() && !manualAim() && style() === 'stick' && hud.stick.phase === 'aiming',
    zoomView: (zoom) => {
      // Speed widening (off) and the big-ship view (M7-SHIP-SCALE-PILOT) share the canvas steps.
      const height = zoomedHeight(fitNow.height, zoom, VIEW_TUNING);
      if (height !== viewHeight) {
        viewHeight = height;
        applyFit();
      }
    },
    onFrame: () => {
      // What is flown and drawn: the arena while a battle sim round runs (M6-SIM-01), else the real game.
      const flown = game.flight.state;
      const sim = game.simRound;
      // A sandbox flies (the battle sim's arena or the combat tester): the real game's course, arrival and coaching wait.
      const sandbox = sim !== null || game.testerOpen;
      hud.setSim(sim === null ? null : `${clock(sim.tally.ticks / 30)} / ${clock(sim.opponent.capSeconds)}`);
      const testing = game.testerRound;
      testerBar.show(testing !== null);
      if (testing !== null) testerBar.update(testerLog, testing.lost);
      if (!front?.blocking) audio.onFrame(flown, isPaused() || panels.kind === 'map', game.flight.aim);
      if (!panels.isOpen) {
        for (const tap of input.takeTaps()) {
          const world = scene.screenToWorld(tap.x, tap.y);
          // A brush of the stick never clears the target; a tap on an object anywhere selects it.
          const target = resolveTap(tap, pickEntity(content, flown, world.x, world.y, 14), flown.target);
          if (target !== undefined) game.dispatch({ type: 'SelectTarget', target });
        }
        if (input.takeActionRequest()) doAction();
        if (input.takeStrafeRequest() && strafeButton(content, flown) !== null) strafe();
        // The phase screen's key (V) and MISSILE's binding (F), on a press (M7-COMBAT-HANDSON); silent on a ship without one.
        if (input.takePhaseRequest() && shipStats(content, flown).phase !== null) {
          const r = game.dispatch({ type: 'ActivatePhase' });
          if (!r.ok) hud.showToast(refusalText(r.code, r.detail));
        }
        const missileDown = actionsHeld(fireBindings, input.heldCodes()).includes('fire-missiles');
        if (missileDown && !missileKeyDown && missileRacks(shipStats(content, flown)).length > 0) launchMissiles();
        missileKeyDown = missileDown;
        // GRAB / LET GO (M7-WORLDBREAKER-03): the button or G, every frame (LET GO is timed while held).
        stepGrip(flown, input.heldCodes().has(GRIP_KEY), input.takeGripRequest());
        const spell = input.takeSpellRequest();
        // Q and R do nothing on a ship without that many spell sigils (no toast for a stray key).
        if (spell !== 0 && hasSpell(content, flown, spell)) castSpell(spell);
      } else {
        // A panel is up: no press reaches the jaws (one begun before it opened ends here).
        input.takeGripRequest();
        gripButtonTapped = false;
        gripButtonDown = false;
        stepGrip(flown, false, false);
        input.takeTaps();
        input.takeActionRequest();
        input.takeStrafeRequest();
        input.takeSpellRequest();
        input.takePhaseRequest();
      }
      // The menu system's sheets cover the screen (M5-UI-02): the flight HUD hides under any of them.
      hud.setFlightVisible(panels.kind === 'none');
      // The info panel describes the target as it was when opened: a target gone (or a panel over it) closes it.
      if (info.isOpen && (panels.isOpen || flown.target === null)) closeInfo();
      if (++liveCounter % 20 === 0) panels.refreshLive();
      // Course: arrive, or show where to go next.
      const wp = !sandbox ? waypoint() : null;
      if (course && wp && !wp.viaGate && wp.distance < 90) {
        tell('system', `Arrived: ${course.label}`);
        course = null;
      }
      const courseText = sandbox ? '' : course && wp ? `${wp.label} · ${wp.distance.toLocaleString('en-US')}` : course ? `${course.label} · no route` : '';
      const courseEl = el('course');
      if (courseEl.textContent !== courseText) courseEl.textContent = courseText;
      // The sector's name on arrival (and when the game first shows), fading after a few seconds.
      if (!sandbox && announcedSector !== game.state.sectorId && !panels.isOpen && !(front?.blocking ?? false)) {
        const here = content.sectors.get(game.state.sectorId)!;
        hud.arrive(here.name, content.systems.get(here.system)?.name ?? null);
        announcedSector = game.state.sectorId;
      }
      document.body.dataset['sector'] = game.state.sectorId;
      if (liveCounter % 6 === 0 && !panels.isOpen) drawSector(minimap, selectSectorMap(content, flown), { compact: true, waypoint: wp, selected: flown.target });
      const targetView = targetFor(flown);
      const hudView = selectHud(content, flown);
      // The combat style flown (M7-COMBAT-STYLES), for the HUD's look and the QA scripts.
      const styleNow = handsOn() ? style() : 'auto';
      if (document.body.dataset['combatStyle'] !== styleNow) document.body.dataset['combatStyle'] = styleNow;
      // Hands-on (M7-COMBAT-HANDSON): FIRE is held on a touch screen; the button shows who is firing.
      hud.setFireHold(handsOn() && !manualAim());
      hud.setFireStyle(handsOn() && !manualAim() ? style() : 'hold');
      // E: the charge ring on FIRE and the band on the heat bar, out in flight with a fight on or a charge held.
      const charge = handsOn() && style() === 'charge' && flown.dockedAt === null ? chargeView(content, flown) : null;
      hud.setCharge(charge !== null && (charge.held !== null || handsOnHostile(content, flown) !== null) ? charge : null);
      const aimNow = game.flight.aim;
      hud.setGunnery(handsOn() && aimNow !== null && flown.dockedAt === null ? gunneryView(content, flown, aimNow) : null);
      hud.setMissileKey(codeLabel(fireBindings['fire-missiles'][0] ?? fireBindings['fire-missiles'][1]));
      hud.setSpeed(speedGauge(content, flown));
      const bossView = selectBossBar(content, flown);
      // Where the target and a boss are on screen, so the target chip and the boss bar never sit on them (M4-12, M5-HUD-01).
      const onScreen = targetView ? scene.worldToScreen(targetView.x, targetView.y) : null;
      const bossEnemy = bossView ? flown.encounter.enemy : null;
      const bossAt = bossEnemy ? scene.worldToScreen(bossEnemy.x, bossEnemy.y) : null;
      const bossRadius = bossEnemy ? (content.enemies.get(bossEnemy.def)?.collisionRadius ?? 24) : 0;
      hud.setElective(electiveHud(content, flown));
      hud.update(hudView, objectiveChip(content, flown, hudView), targetView, bossView, input.stick, input.braking, targetView && onScreen ? { x: onScreen.x, y: onScreen.y, r: Math.max(8, targetView.radius) * onScreen.scale } : null, bossAt ? { x: bossAt.x, y: bossAt.y, r: Math.max(8, bossRadius) * bossAt.scale } : null);
      // A fight starting (M6-COMBAT-03): the banner, the edge cue and the sting, once per engagement. Every screen that can
      // be open in flight either pauses the game (menu, journal, map, codex, info panel, "Hull breached", the rotate
      // hint, the app in the background) or stops the fight (a conversation); the colony sheet does neither, so the
      // banner shows over it with "Back to flight".
      if (!(front?.blocking ?? false)) {
        const fight = stepEngagement(engagement, content, flown);
        engagement = fight.memory;
        if (fight.alert !== null) {
          hud.combatAlert(fight.alert, panels.isOpen && !isPaused());
          audio.engaged();
        }
        // PIP's few words in a fight (M6-COMBAT-03c): never over a screen, a conversation, his own coaching or a boss's telegraph.
        // PIP stays quiet over a tester fight: his barks sit where its bar is, and the arena is not his fight.
        const quiet = game.testerOpen || barkQuiet(flown, { screenOpen: panels.isOpen || isPaused() || info.isOpen, coaching: coach.coaching, telegraph: bossView?.banner != null });
        const said = stepBarks(barks, content, flown, barkEvents, { started: fight.alert !== null, engaged: engagement.active, quiet });
        barks = said.memory;
        if (said.bark !== null) {
          pipBark.show(said.bark, performance.now());
          pipBarkClip = pipClipFor(pipBook, said.bark.text);
        }
        else if (quiet) pipBark.hide();
      }
      barkEvents = [];
      pipBark.update(performance.now());
      // Radio traffic (M7-WORLD-02): a captioned exchange now and then in a sector that has some, never over a fight, a
      // conversation, the dock, a screen, PIP's coaching or bark, a toast or a telegraph; stale lines go with the sector.
      if (!(front?.blocking ?? false) && !sandbox && !game.testerOpen) {
        const busy = engagement.active || pipBark.shown || hud.toastShown || barkQuiet(game.state, { screenOpen: panels.isOpen || isPaused() || info.isOpen, coaching: coach.coaching, telegraph: bossView?.banner != null });
        const heard = stepRadio(radio, content, game.state, radioRng, { quiet: busy, chatter });
        radio = heard.memory;
        if (heard.hide) radioChip.hide();
        if (heard.show !== null) radioChip.show(heard.show);
        radioChip.update();
      } else radioChip.hide();
      // PIP's coaching: which cards could show is re-read a few times a second; the highlight follows every frame.
      if (liveCounter % 3 === 0 || coachRevision !== game.state.revision) {
        coachRevision = game.state.revision;
        // No coaching over a sim round: the arena is not the real game, and its lessons would point at the wrong ship.
        coachCards = sandbox ? [] : selectCoach(content, game.state, { ...panels.coachContext, mirrored, hints });
      }
      coach.update(coachCards, panels.isOpen, performance.now());
      // PIP's voice (M6-VOICE-PIP-01): his card's line (or its "Why?"), a bark or a news line, by the rules in pip-voice.ts.
      if (!(front?.blocking ?? false)) {
        const spoken = coach.spoken;
        const said = stepPipVoice(pipVoice, {
          now: performance.now(),
          voices: sound.voices,
          audible: audioEngine.running,
          card: spoken ? { id: spoken.card.id, clip: pipClipFor(pipBook, spoken.card.text), detail: pipClipFor(pipBook, spoken.card.detail), detailOpen: spoken.detail } : null,
          bark: pipBarkClip,
          news: pipNewsClip,
          conversation: game.state.dialogue !== null || panels.kind === 'dialogue',
          telegraph: bossView?.banner != null,
          playing: (clip) => audioEngine.voiceOn === voiceFile(clip),
        });
        pipVoice = said.memory;
        if (said.action.kind === 'say') audioEngine.speak(voiceFile(said.action.clip));
        else if (said.action.kind === 'stop') audioEngine.hush(voiceFile(said.action.clip));
      }
      pipBarkClip = null;
      pipNewsClip = null;
      document.body.dataset['tutorial'] = content.tutorialSteps[game.state.tutorial.step]!.id;
      if (!saving && game.state.tick - lastSavedTick >= AUTOSAVE_TICKS) save();
    },
    onReady: () => {
      panels.sync();
      greeting = () => {
        if (loadProblems.length > 0) tell('system', loaded ? 'A damaged save was skipped; older save loaded' : 'Saved game could not be read; starting fresh');
        else if (offlineNote) tell('system', offlineNote);
      };
      // Under the title the world sleeps: no simulation, no frames, until the player continues or starts.
      if (front?.blocking) phaser.loop.sleep();
      else {
        greeting();
        greeting = null;
      }
      document.body.dataset['ready'] = 'true';
    },
  });

  const coach = new Coach(el('stage'), el('rotate-hint'), {
    portrait: coachPortrait(portraits),
    worldToScreen: (x, y) => scene.worldToScreen(x, y),
    ship: () => scene.worldToScreen(game.state.ship.x, game.state.ship.y),
    stickActive: () => input.stick.active,
    onDismiss: (lesson) => {
      game.dispatch({ type: 'DismissLesson', lesson });
    },
    reveal: (selector) => panels.reveal(selector),
    onEndReplay: () => {
      game.dispatch({ type: 'EndTutorialReplay' });
    },
  });
  let coachCards: readonly CoachCard[] = [];
  let coachRevision = -1;

  // The Workshop's battle sim (M6-SIM-01): a round takes the screen from the station sheet and gives it back with its card.
  let saidHardest = false;
  game.onSim((change) => {
    input.cancelAll();
    closeInfo();
    engagement = NO_ENGAGEMENT;
    barks = NO_BARKS;
    barkEvents = [];
    coachRevision = -1;
    if (change.kind === 'opened') {
      panels.sync();
      scene.scene.restart();
      // The first Hardest round this session: PIP's line about his log.
      if (change.round.opponent.tier === 'hardest' && !saidHardest) {
        saidHardest = true;
        hud.showToast(SIM_PIP.hardest, 3600, SIM_HARDEST_TOAST);
        pipNewsClip = pipClipFor(pipBook, SIM_PIP.hardest) ?? pipNewsClip;
      }
    } else if (change.kind === 'ended') {
      hud.showToast(SIM_PIP.over, 3000);
      pipNewsClip = pipClipFor(pipBook, SIM_PIP.over) ?? pipNewsClip;
    } else {
      pipBark.hide();
      hud.setSim(null);
      scene.scene.restart();
      panels.showSimCard();
    }
  });

  // The combat tester (owner, 2026-12-08; src/domain/tester.ts): its setup lives on the title, its fight in flight
  // with a small bar of its own. It flies its own throwaway state; the real game waits and is never saved meanwhile.
  let testerDraft: TesterDraft = setupDraft(defaultSetup(content));
  let testerLog: readonly TesterLogEntry[] = [];
  let testerShots: Record<number, number> = {};
  let testerNames: ReadonlyMap<string, string> = new Map();
  // `keepStyle`: Back to setup keeps the tester's style pick for the next start (M7-COMBAT-FIREMODES found the old Aim
  // pick reset to the Controls setting); leaving for the title forgets it.
  const leaveTester = (keepStyle = false): void => {
    game.closeTester();
    if (!keepStyle) testerStyle = null;
    input.setManualMouse(manualAim());
    input.cancelAll();
    phaser.loop.sleep();
  };
  const testerToSetup = (): void => {
    leaveTester(true);
    front?.showTester();
  };
  const testerBar = new TesterBar(el('tester-bar'), el('tester-log'), {
    respawn: () => {
      input.cancelAll();
      game.respawnTester();
    },
    reset: () => {
      const round = game.testerRound;
      if (round === null) return;
      input.cancelAll();
      game.openTester(round.setup);
    },
    setup: () => testerToSetup(),
    exit: () => {
      leaveTester();
      front?.showTitle();
    },
  });
  /** The rock held when its first chip was told (M7-WORLDBREAKER-03): later chips off it make no toast. */
  let testerChipped: string | null = null;
  game.flight.subscribe((events, state) => {
    if (!game.testerOpen) return;
    // Rock capture's toasts in a tester fight (the real game's come through its news, src/application/event-news.ts).
    for (const e of events) {
      const first = e.type === 'RockChipped' && testerChipped !== e.rock;
      if (e.type === 'RockChipped') testerChipped = e.rock;
      const t = cradleToast(content, e, first);
      if (t !== null) hud.showToast(t.text, t.ms, t.short, t.icon);
    }
    testerNames = noteNames(content, state, testerNames);
    testerLog = pushTesterLog(testerLog, testerNames, state.tick, events);
    // QA: shots each of your guns put out at hostiles (by fitting index), for the e2e probe (M7-COMBAT-FIREMODES).
    for (const e of events) if ((e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.shooter === 'player') testerShots[e.gun] = (testerShots[e.gun] ?? 0) + 1;
  });
  game.onTester((change) => {
    input.cancelAll();
    closeInfo();
    engagement = NO_ENGAGEMENT;
    barks = NO_BARKS;
    barkEvents = [];
    coachRevision = -1;
    pipBark.hide();
    input.setManualMouse(manualAim());
    if (change.kind === 'opened') {
      testerLog = [];
      testerShots = {};
      testerNames = noteNames(content, change.round.state, new Map());
    } else if (change.kind === 'respawned') {
      testerNames = noteNames(content, change.round.state, testerNames);
    }
    panels.sync();
    // The world is rebuilt for the state now flown (the tester's arena, or the real game again).
    if (change.kind !== 'respawned') scene.scene.restart();
  });

  const phaser = new Phaser.Game({
    type: Phaser.WEBGL,
    parent: 'game',
    width: view.width,
    height: view.height,
    backgroundColor: '#080D19',
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false },
    scale: { mode: Phaser.Scale.NONE, autoRound: true },
    scene,
  });

  /**
   * The canvas: the largest whole device-pixel scale (fitView). At speed the flight camera widens the view (M6-FEEL-01):
   * the logical canvas grows to `viewHeight` in whole steps with the same shape while its CSS box stays put, so every
   * world pixel is still drawn once on whole pixels and only the final upscale to device pixels is slightly uneven.
   */
  const applyFit = (): void => {
    const fit = fitView(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
    if (fit.height !== fitNow.height || fit.width !== fitNow.width) viewHeight = fit.height;
    fitNow = fit;
    const height = Math.max(fit.height, viewHeight);
    const width = Math.round((fit.width * height) / fit.height);
    if (phaser.canvas.width !== width || phaser.canvas.height !== height) phaser.scale.resize(width, height);
    phaser.canvas.style.width = `${fit.cssWidth}px`;
    phaser.canvas.style.height = `${fit.cssHeight}px`;
    hud.relayout();
  };
  applyFit();
  window.addEventListener('resize', applyFit);

  let frontPipFile: string | null = null;
  if (front) {
    void front.ready({
      content,
      registry,
      audio,
      audioRunning: () => audioEngine.running,
      settings: panelsSettings,
      summary: () => (hasGame ? selectSaveSummary(content, game.state, savedAtUtcMs, Date.now()) : null),
      notice: () => (loadProblems.length === 0 ? null : loaded ? 'A damaged save slot was skipped; your older save is loaded.' : 'The saved game could not be read, so a new one starts.'),
      version: pkg.version,
      newGame: (pilot) => startNewGame(pilot),
      faces: portraits,
      // PIP's lines in the story's last beat and his boot sequence (M6-VOICE-PIP-01): each says its clip, cutting his last.
      pipSay: (text) => {
        const file = pipFile(text);
        if (file !== null) audioEngine.speak(file);
        else if (frontPipFile !== null) audioEngine.hush(frontPipFile);
        frontPipFile = file;
      },
      tester: COMBAT_TESTER
        ? {
            draft: () => testerDraft,
            setDraft: (d) => {
              testerDraft = d;
            },
            // Starts from the Controls setting; a change here lasts for this session's tester only (never stored).
            style: () => testerStyle ?? combatStyle,
            setStyle: (s) => {
              testerStyle = s;
            },
            mouse: hasMouse,
            start: () => {
              if (testerStyle === null) testerStyle = combatStyle;
              const r = game.openTester(draftSetup(testerDraft));
              return r.ok ? null : r.detail;
            },
            enterTester: () => {
              menuPaused = false;
              input.cancelAll();
              input.setManualMouse(manualAim());
              phaser.loop.wake();
              panels.sync();
            },
          }
        : undefined,
      enterGame: () => {
        menuPaused = false;
        hasGame = true;
        input.cancelAll();
        phaser.loop.wake();
        panels.sync();
        greeting?.();
        greeting = null;
      },
    });
  }

  // Backgrounding saves and pauses; the player resumes from the menu deliberately.
  document.addEventListener('visibilitychange', () => {
    // On the title or in the intro there is no game running to save or pause: only the sound follows the app.
    if (front?.blocking || game.testerOpen) {
      // On the title, in the intro or in the combat tester there is nothing to save: only the sound follows the app
      // (the tester's fight waits while the app is hidden, like any flight).
      if (document.hidden) audioEngine.suspend();
      else audioEngine.resume();
      return;
    }
    if (!document.hidden) {
      // Back from the background: the colony gets credit for the time away, once.
      if (hiddenAt > 0 && Date.now() - hiddenAt > 2000 && !reviewMode) {
        offlineNote = null;
        creditAway();
        if (offlineNote) tell('system', offlineNote);
        save();
      }
      hiddenAt = 0;
      audioEngine.resume();
      return;
    }
    hiddenAt = Date.now();
    audioEngine.suspend();
    closeInfo();
    input.cancelAll();
    save();
    if (!panels.isOpen) {
      menuPaused = true;
      panels.openMenu();
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape') return;
    if (front?.back()) return;
    // In the combat tester, Escape goes back to its setup (the ship menu is the real game's).
    if (game.testerOpen) {
      testerToSetup();
      return;
    }
    if (defeat.isOpen) {
      defeat.close();
      return;
    }
    if (info.isOpen) {
      closeInfo();
      return;
    }
    if (panels.back()) return;
    if (!panels.isOpen) {
      menuPaused = true;
      input.cancelAll();
      panels.openMenu();
    }
  });
}

boot().catch((error: unknown) => {
  console.error(error);
  const fatal = document.getElementById('fatal');
  if (fatal) {
    fatal.textContent = `BELTBORN could not start: ${error instanceof Error ? error.message : String(error)}`;
    fatal.hidden = false;
  }
});
