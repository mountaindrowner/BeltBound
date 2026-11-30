import { consoleAt } from '../domain/vaults.ts';
import Phaser from 'phaser';
import { Game } from '../application/game.ts';
import { SaveService } from '../application/save-service.ts';
import { courseWaypoint, selectSectorMap, type Course } from '../application/navigation.ts';
import { factionName, objectiveChip, pickEntity, selectBossBar, selectHud, selectTarget, targetInfo, withControlSide } from '../application/selectors.ts';
import { setPieceToast } from '../application/set-piece-toasts.ts';
import { chapter6Toast, creatureEndToast } from '../application/chapter6-views.ts';
import { translate } from '../domain/language.ts';
import { drawSector } from '../ui/map-draw.ts';
import { bundledContent } from '../content/bundled.ts';
import { LINK_TICKS } from '../domain/boarding.ts';
import { homeStation } from '../domain/combat.ts';
import { hailOf, passing } from '../domain/patrols.ts';
import { SIM_HZ } from '../domain/clock.ts';
import { NO_INPUT } from '../domain/flight.ts';
import { createNewGame } from '../domain/new-game.ts';
import { sectorOfSite } from '../domain/world.ts';
import type { GameEvent } from '../domain/state.ts';
import { DomInput } from '../platform/input/dom-input.ts';
import { resolveTap } from '../platform/input/touch-controls.ts';
import { IndexedDbSaveStore } from '../platform/save/indexeddb-store.ts';
import type { AssetRegistry } from '../render/asset-registry.ts';
import { FlightScene } from '../render/flight-scene.ts';
import { toViewRects, type Rect } from '../render/edge-markers.ts';
import { fitView } from '../render/pixel-math.ts';
import { el } from '../ui/dom.ts';
import { Hud } from '../ui/hud.ts';
import { setIconAtlas } from '../ui/icons.ts';
import { TargetInfo } from '../ui/target-info.ts';
import { Coach, coachPortrait } from '../ui/coach.ts';
import { PortraitBook } from '../ui/portraits.ts';
import { selectCoach, type CoachCard } from '../application/coach.ts';
import { Panels, type SoundSettings } from '../ui/panels.ts';
import type { TitleSettings } from '../ui/title.ts';
import { AudioDirector } from './audio-director.ts';
import { FrontEnd } from './front-end.ts';
import { selectSaveSummary } from '../application/save-summary.ts';
import { panelEffect } from '../application/panel-events.ts';
import pkg from '../../package.json' with { type: 'json' };
import { audioManifest } from '../audio/manifest.ts';
import { voiceFile } from '../audio/voices.ts';
import { renderAll, WebAudioEngine } from '../platform/audio/web-audio-engine.ts';

const MIRROR_KEY = 'beltborn.settings.mirror-controls';
const SOUND_KEY = 'beltborn.settings.sound';
const MOTION_KEY = 'beltborn.settings.reduce-motion';
const TEXT_KEY = 'beltborn.settings.text-size';
const HINTS_KEY = 'beltborn.settings.hints';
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
const SAVE_ON: ReadonlySet<GameEvent['type']> = new Set(['SectorChanged', 'LaneJumped', 'Salvaged', 'Discovered', 'HullBought', 'ShipSwitched', 'ShipCaptured', 'ShipSold', 'ContractAccepted', 'ContractDeclined', 'ContractCompleted', 'ContractAbandoned', 'AmendsMade', 'ScanPulsed', 'DeepScanned', 'CaptainHired', 'JobAssigned', 'PhraseLearned', 'PhrasebookBought', 'JobRecalled', 'FleetJobEnded', 'EnemyDestroyed', 'ShipDisabled', 'Repaired', 'Claimed', 'Built', 'RecipeSet', 'Transferred', 'DroneBought', 'DroneAssigned', 'Docked', 'Undocked', 'Sold', 'Bought', 'ModuleBought', 'ModuleInstalled', 'ModuleRemoved', 'ChoiceResolved', 'DialogueClosed', 'MissionCompleted', 'MissionStageCompleted', 'MissionPinned', 'SupplyUsed', 'HullGiven', 'DroneGiven', 'HullGranted', 'CreditsPaid', 'EnemySurrendered', 'WreckRecovered', 'EncounterArmed', 'EncounterResolved', 'EncounterWithdrew', 'BossPhaseChanged', 'RouteSet', 'DockTraded', 'ClaimSlotsRaised', 'ScenarioArmed', 'ScenarioStarted', 'ScenarioPaused', 'ScenarioEnded', 'AllyLost', 'RunWaypoint', 'FleetBought']);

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
  const reviewMode = new URLSearchParams(location.search).get('review') === '1';
  let mirrored = loadMirrorSetting();
  let sound = loadSoundSettings();
  let reducedMotion = loadReducedMotion();
  let textSize = loadTextSize();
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
  let menuPaused = false;
  /** The target info panel is open: the game waits, like under the menu (M5-HUD-01). */
  let infoPaused = false;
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
  const audio = new AudioDirector(content, audioEngine, () => performance.now());
  const unlockAudio = (): void => audioEngine.unlock();
  for (const type of ['pointerdown', 'touchstart', 'keydown'] as const) document.addEventListener(type, unlockAudio, { capture: true, passive: true });
  // Quiet feedback for navigation (tabs, menus, maps); commands make their own sounds through events.
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target instanceof Element ? e.target.closest('button') : null;
      if (!target || target.disabled) return;
      if (target.matches('[id$="-back"], #btn-resume, #btn-undock')) audio.cue('ui.back');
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
  setIconAtlas(`assets/${registry.atlas.image}`, registry.atlas.size[0], registry.atlas.size[1], ((await atlasData.json()) as { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> }).frames);
  const hulls = reviewHulls(registry);
  const portraits = new PortraitBook(content.portraits, registry.portraits);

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
    if (reviewMode) return;
    saving = true;
    game.recordWallClock(Date.now());
    lastSavedTick = game.state.tick;
    void saves.save(game.state).then((okay) => {
      saving = false;
      saveNote = okay ? `Saved at ${new Date().toLocaleTimeString()}.` : 'Could not save: storage is unavailable or full. Progress is kept while the game stays open.';
      if (okay) savedAtUtcMs = Date.now();
      document.body.dataset['saved'] = okay ? String(game.state.revision) : 'failed';
      if (!okay) hud.showToast('Could not save');
    });
  };

  const stationName = (id: string): string => [...content.sectors.values()].flatMap((x) => x.stations).find((x) => x.id === id)?.name ?? 'the station';
  const input = new DomInput(el('surface'), el('btn-brake'), mirrored);
  const doAction = (which: 'main' | 'second' | 'third' = 'main'): void => {
    const target = selectTarget(content, game.state);
    const action = which === 'second' ? target?.secondary : which === 'third' ? target?.tertiary : target?.action;
    if (!target || !action || action.kind === 'none') return;
    const result =
      action.kind === 'mine' ? game.dispatch({ type: 'StartMining' })
      : action.kind === 'stop' ? game.dispatch({ type: 'StopMining' })
      : action.kind === 'dock' ? game.dispatch({ type: 'Dock', station: target.id })
      : action.kind === 'claim' ? game.dispatch({ type: 'Claim', site: target.id })
      : action.kind === 'talk' ? game.dispatch({ type: 'Talk', contact: target.id })
      : action.kind === 'attack' ? game.dispatch({ type: 'SetFiring', firing: true })
      : action.kind === 'cease' ? game.dispatch({ type: 'SetFiring', firing: false })
      : action.kind === 'jump' ? game.dispatch({ type: 'Jump', gate: target.id })
      : action.kind === 'salvage' ? game.dispatch({ type: 'Salvage', landmark: target.id })
      : action.kind === 'board' ? game.dispatch({ type: 'StartBoarding' })
      : action.kind === 'abort-board' ? game.dispatch({ type: 'CancelBoarding' })
      : action.kind === 'deep-scan' ? game.dispatch({ type: 'StartDeepScan' })
      : action.kind === 'surrender' ? game.dispatch({ type: 'OfferSurrender', enemy: target.id })
      : action.kind === 'recover' ? game.dispatch({ type: 'RecoverWreck', landmark: target.id })
      : action.kind === 'lure' ? game.dispatch({ type: 'ReleaseLure', encounter: game.state.encounter.enemy?.encounter ?? '' })
      : action.kind === 'power' ? game.dispatch({ type: 'RouteVaultPower', vault: consoleAt(content, game.state, target.id)?.def.id ?? '', console: consoleAt(content, game.state, target.id)?.console.id ?? '' })
      : null;
    if (result === null) {
      input.cancelAll();
      panels.openColony();
      return;
    }
    if (!result.ok) hud.showToast(result.detail);
  };
  const speakerOf = (dialogue: string): string => {
    const d = content.dialogues.get(dialogue)!;
    return d.nodes[d.start]!.speaker;
  };
  const hud = new Hud(
    {
      onComms: () => {
        input.cancelAll();
        const r = game.dispatch({ type: 'OpenComms' });
        if (!r.ok) hud.showToast(r.detail);
      },
      onAction: (slot) => doAction(slot),
      onScan: () => {
        const r = game.dispatch({ type: 'ScanPulse' });
        if (!r.ok) hud.showToast(r.detail);
      },
      onPhase: () => {
        const r = game.dispatch({ type: 'ActivatePhase' });
        if (!r.ok) hud.showToast(r.detail);
      },
      onMenu: () => {
        closeInfo();
        menuPaused = true;
        input.cancelAll();
        panels.openMenu();
      },
      onObjective: () => {
        closeInfo();
        menuPaused = true;
        input.cancelAll();
        panels.openJournal();
      },
      onInfo: () => {
        const t = selectTarget(content, game.state);
        if (t === null) return;
        infoPaused = true;
        input.cancelAll();
        info.open(targetInfo(t), t.speaker ?? null);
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
  const info = new TargetInfo(portraits, () => closeInfo(), (tab, id) => {
    // The info panel's "Codex entry" link (M5-UI-02): the ship menu's Codex on that entry; still paused.
    closeInfo();
    menuPaused = true;
    input.cancelAll();
    panels.openCodex(tab, id);
  });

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
      messages: () => hud.messages(),
      onClose: () => {
        menuPaused = false;
      },
      // Translator voices (M5-VOICE-01): the conversation's clips decode ahead; each line says its own, or stops the last.
      speak: (voice, conversation) => {
        audioEngine.preloadVoices(conversation.map(voiceFile));
        audioEngine.speak(voice === null ? null : voiceFile(voice));
      },
      smack: () => audio.cue('comms.translator-smack'),
    },
    (text) => hud.showToast(text),
    {
      course: () => course,
      setCourse: (c) => {
        course = c;
      },
    },
    portraits,
    (id) => registry.sprites[id] ?? null,
  );
  const minimap = el<HTMLCanvasElement>('minimap');
  minimap.addEventListener('click', () => {
    menuPaused = true;
    input.cancelAll();
    panels.openMap('sector');
  });

  const reasons: Record<string, string> = { 'cargo-full': 'Cargo full: sell at a station', 'out-of-range': 'Out of range — mining stopped', depleted: 'Rock mined out', 'no-tool': 'No mining tool fitted' };
  const shortReasons: Record<string, string> = { 'cargo-full': 'Hold full', 'out-of-range': 'Out of range', depleted: 'Rock mined out', 'no-tool': 'No mining tool' };
  game.subscribe((events, state) => audio.onEvents(events, state));
  game.subscribe((events) => {
    coach.onEvents(events, performance.now());
    for (const e of events) if (e.type === 'TutorialReplayed' && e.finished) hud.showToast('That is the basics again. Lessons in the journal have the rest.', 3500);
  });
  game.onRejected(() => audio.onRejected());
  // Patrols that hailed and moved on, so their leaving is not called a pirate breaking off (presentation only).
  const hailedPatrols = new Set<string>();
  // Wing ships (escorts, set-piece raiders, interceptors): their own coming and going is told by the set piece's toasts.
  const wingShips = new Set<string>();
  // What each spawned enemy was, so a creature's or a construct's end is not told as a pirate's (presentation only).
  const spawnedDefs = new Map<string, string>();
  game.subscribe((events) => {
    // A panel opening or closing drops the touch in progress; a fleet trip only refreshes what the Hangar shows.
    const panelChange = panelEffect(events);
    let mustSave = false;
    for (const e of events) {
      if (SAVE_ON.has(e.type)) mustSave = true;
      if (e.type === 'MiningStopped' && reasons[e.reason]) hud.showToast(reasons[e.reason]!, 2200, shortReasons[e.reason], e.reason === 'cargo-full' ? 'cargo' : 'mine');
      if (e.type === 'Sold') hud.showToast(`Sold ${e.units} for ${e.credits.toLocaleString('en-US')} Cr${e.fee > 0 ? ` (brokerage ${e.fee.toLocaleString('en-US')})` : ''}`, 2200, `Sold ${e.units}`, 'cargo');
      if (e.type === 'ModuleInstalled') hud.showToast(`${content.modules.get(e.module)!.name} fitted`);
      if (e.type === 'Claimed') hud.showToast(game.state.colonies.length > 1 ? `Claim registered: claim ${game.state.colonies.length} of ${game.state.claimSlots}. This rock is yours too.` : 'Claim registered. This rock is yours.');
      if (e.type === 'LaneJumped') hud.showToast(`Lane transit to ${content.systems.get(e.system)!.name}… (${e.fuel} fuel cell burned)`, 2600, `Lane transit · ${e.fuel} fuel`, 'gate');
      // Arriving, the sector's name shows and fades (M5-HUD-01); the message log keeps the line.
      if (e.type === 'SectorChanged') hud.note(events.some((x) => x.type === 'LaneJumped') ? `Entered ${content.systems.get(content.sectors.get(e.to)!.system)!.name}: ${content.sectors.get(e.to)!.name}` : `Entered ${content.sectors.get(e.to)!.name}`);
      if (e.type === 'HazardEntered') {
        const hz = [...content.sectors.values()].flatMap((x) => x.hazards).find((x) => x.id === e.hazard);
        hud.showToast(`${hz?.name ?? 'Heat vent'}: your shields are burning. Get clear.`, 3000);
      }
      if (e.type === 'Discovered') {
        const l = content.sectors.get(game.state.sectorId)!.landmarks.find((x) => x.id === e.landmark);
        if (l) hud.showToast(`Scanner: ${l.name} charted`);
      }
      if (e.type === 'Salvaged') hud.showToast(`Salvaged ${[e.credits > 0 ? `${e.credits} Cr` : '', ...Object.entries(e.cargo).map(([r, n]) => `${n} ${content.resources.get(r)!.name.toLowerCase()}`)].filter(Boolean).join(', ')}`);
      if (e.type === 'TutorialAdvanced' && e.step === content.tutorialSteps.length - 1 && !game.state.tutorial.skipped && !events.some((x) => x.type === 'MissionCompleted')) hud.showToast(withControlSide(content.tutorialSteps[e.step]!.text, mirrored));
      const piece = setPieceToast(content, game.state, e);
      if (piece) hud.showToast(piece.text, piece.ms, piece.short);
      const nacre = chapter6Toast(content, game.state, e);
      if (nacre) hud.showToast(nacre.text, nacre.ms, nacre.short);
      if (e.type === 'EnemySpawned') spawnedDefs.set(e.enemy, e.def);
      const wild = e.type === 'EnemyDestroyed' || e.type === 'EnemyLeft' ? content.enemies.get(spawnedDefs.get(e.enemy) ?? '') : undefined;
      if (e.type === 'EnemySpawned' && game.state.encounter.wing.some((w) => w.id === e.enemy)) wingShips.add(e.enemy);
      if ((e.type === 'EnemySpawned' || e.type === 'EnemyDestroyed' || e.type === 'EnemyLeft') && wingShips.has(e.enemy)) {
        if (e.type !== 'EnemySpawned') wingShips.delete(e.enemy);
        if (e.type === 'EnemyDestroyed') hud.showToast(wild && (wild.creature || wild.construct) ? `${wild.name} down.` : 'Raider down.', 1600);
        continue;
      }
      // A scripted creature's end (the Glassmother felled or calmed, the Comet Maw lured off) in its own words.
      if ((e.type === 'EnemyDestroyed' || e.type === 'EnemyLeft') && wild?.creature) {
        const how = events.find((x) => x.type === 'EncounterResolved');
        const text = creatureEndToast(content, wild.id, how?.type === 'EncounterResolved' ? how.outcome : e.type === 'EnemyDestroyed' ? 'destroyed' : 'stood-down');
        if (text) hud.showToast(text, 4000);
        continue;
      }
      if (e.type === 'EnemySpawned') {
        const def = content.enemies.get(e.def)!;
        const refuge = homeStation(content, content.sectors.get(game.state.sectorId)!).station.name;
        const enemy = game.state.encounter.enemy;
        const checking = enemy !== null && enemy.id === e.enemy && passing(def, enemy, game.state);
        hud.showToast(def.boss ? `${def.name}, ${def.boss.title}, comes about. Read its telegraphs; break off past its post to retreat.` : checking ? `${def.name} on scope: it is coming to check your transponder. Hold your fire.` : `${def.name} closing in! Tap ATTACK, or run for ${refuge}.`, def.boss ? 5000 : checking ? 3200 : 2200, def.boss ? `${def.name} comes about` : checking ? `${def.name} · hold fire` : `${def.name} closing in`, def.boss || !checking ? 'warn' : 'shield');
      }
      if (e.type === 'PatrolHailed') {
        hailedPatrols.add(e.enemy);
        const def = content.enemies.get(e.def)!;
        hud.showToast(`${def.name}: “${hailOf(def, game.state)?.text ?? ''}”`, e.warning ? 6000 : 4500);
      }
      if (e.type === 'PatrolProvoked') hud.showToast(`You fired on ${factionName(content, e.faction)} security. They will remember this, and they are shooting back.`, 4500);
      if (e.type === 'EnemyDestroyed') hud.showToast(e.bounty > 0 ? `Pirate destroyed. Bounty +${e.bounty.toLocaleString('en-US')} Cr` : 'Ship destroyed. Nobody pays a bounty on this one.', 2200, e.bounty > 0 ? 'Pirate destroyed' : 'Ship destroyed', 'attack');
      if (e.type === 'EnemyLeft') hud.showToast(hailedPatrols.has(e.enemy) ? 'The patrol moved on.' : e.reason === 'fled' ? 'The pirate limped away.' : 'The pirate broke off.');
      if (e.type === 'ShipDisabled') {
        const lost = Object.entries(e.lost).map(([id, n]) => `${n} ${content.resources.get(id)!.name.toLowerCase()}`).join(', ');
        hud.showToast(`${game.state.shipName} disabled and towed to ${stationName(e.station)}. Tow fee ${e.fee} Cr${lost ? `, lost ${lost}` : ''}. Repair in the Workshop.`, 6000);
      }
      if (e.type === 'EnemyDisabled') {
        const t = selectTarget(content, game.state);
        const kinds = [t?.secondary?.kind, t?.tertiary?.kind];
        const board = kinds.includes('board');
        const terms = kinds.includes('surrender');
        hud.showToast(board && terms ? 'Engines and guns down! BOARD it, offer its crew TERMS, or finish it.' : board ? 'Engines and guns down! Close in and BOARD, or finish it.' : terms ? 'Engines and guns down! Offer its crew TERMS, or finish it.' : 'Engines and guns down! Fit a boarding pod to take ships like this.', 4000, board ? 'Disabled · BOARD it' : terms ? 'Disabled · offer TERMS' : 'Engines and guns down', 'disabled');
      }
      if (e.type === 'BoardingStarted') hud.showToast(`Pod attached. Hold position for ${LINK_TICKS / SIM_HZ} seconds.`);
      if (e.type === 'BoardingBroken' && e.reason !== 'cancelled') hud.showToast({ range: 'Boarding link broken: you drifted out of range.', shields: 'Boarding link broken: its shields came back.', docked: 'Boarding team recalled.', gone: 'Boarding team recalled.' }[e.reason]);
      if (e.type === 'BoardingRepelled') hud.showToast('Boarders repelled: its crew held the bridge.', 4000);
      if (e.type === 'ShipCaptured') hud.showToast(`Captured a ${content.hulls.get(e.hull)!.name}! It is parked at ${stationName(e.station)}.${e.chargeUsed ? ' One boarding charge used.' : ''} Its owners will remember this.`, 6000);
      if (e.type === 'ShipSold') hud.showToast(`Broker paid ${e.credits.toLocaleString('en-US')} Cr.${e.modulesReturned > 0 ? ` ${e.modulesReturned} module(s) moved to your locker.` : ''}`);
      if (e.type === 'ContractCompleted') hud.showToast(`Contract complete: +${e.credits.toLocaleString('en-US')} Cr, +${e.reputation} ${factionName(content, e.faction)} standing.`, 4000, 'Contract complete', 'objective');
      if (e.type === 'ContractAbandoned') hud.showToast(`Contract abandoned. ${factionName(content, e.faction)} standing ${e.reputation}.`);
      if (e.type === 'ReputationBandChanged') {
        const name = factionName(content, e.faction);
        const worse = ['allied', 'trusted', 'neutral', 'restricted', 'hostile'].indexOf(e.to) > ['allied', 'trusted', 'neutral', 'restricted', 'hostile'].indexOf(e.from);
        const owns = [...content.sectors.values()].some((s) => s.stations.some((st) => st.faction === e.faction));
        const what = { hostile: owns ? 'prices +25% and no work at their stations' : 'their raiders will hunt you', restricted: owns ? 'prices +10% at their stations' : 'one step from open war', neutral: 'standard terms again', trusted: 'prices -5% and an extra job at their stations', allied: 'prices -10% and an extra job at their stations' }[e.to];
        hud.showToast(`${worse ? 'Warning: ' : ''}${name} now ${e.to}: ${what}.`, 6000);
      }
      if (e.type === 'AmendsMade') hud.showToast(`Restitution paid: ${e.credits.toLocaleString('en-US')} Cr. ${factionName(content, e.faction)} will deal with you again.`);
      if (e.type === 'ScanPulsed') hud.showToast(e.signals === 0 ? 'Pulse: nothing within 1,500.' : `Pulse: ${e.signals} signal${e.signals === 1 ? '' : 's'} within 1,500${e.newSignals.length > 0 ? ` · ${e.newSignals.length} new` : ''}.`, 2200, e.signals === 0 ? 'Nothing near' : `${e.signals} signal${e.signals === 1 ? '' : 's'}${e.newSignals.length > 0 ? ` · ${e.newSignals.length} new` : ''}`, 'scan');
      if (e.type === 'DeepScanned') {
        const view = selectTarget(content, game.state);
        hud.showToast(view ? `Deep scan: ${view.name} · ${view.detail}` : 'Deep scan complete.', 4000);
      }
      if (e.type === 'DeepScanBroken' && e.reason === 'range') hud.showToast('Deep scan lost: out of range.');
      if (e.type === 'FleetSold') {
        const ship = game.state.hangar.find((x) => x.id === e.ship);
        hud.showToast(`${ship?.name ?? 'Your ship'} sold ${e.units} ${content.resources.get(e.resource)!.name.toLowerCase()} for ${e.credits.toLocaleString('en-US')} Cr`);
      }
      if (e.type === 'FleetJobEnded') {
        const ship = game.state.hangar.find((x) => x.id === e.ship);
        hud.showToast(e.reason === 'damaged' ? `${ship?.name ?? 'Your ship'} came home damaged: fly it and repair it before its next job.` : `${ship?.name ?? 'Your ship'} is back and standing by.`, 4000);
      }
      if (e.type === 'PhraseLearned') {
        const lang = content.languages.get(e.language)!;
        const p = lang.phrases.find((x) => x.id === e.phrase)!;
        hud.showToast(`${lang.name} phrase learned: [${p.glyphs}] “${p.meaning}” (${e.known}/${lang.phrases.length})`, 4500, `Phrase learned · ${e.known}/${lang.phrases.length}`, 'talk');
      }
      if (e.type === 'FluencyReached') {
        const lang = content.languages.get(e.language)!;
        window.setTimeout(() => hud.showToast(`${lang.name}: you are now ${content.fluency.find((r) => r.id === e.rank)!.name}. Klykk favour clauses pay more; translations say more.`, 5000), 4600);
      }
      if (e.type === 'ChatterHeard') {
        const t = translate(content, game.state, e.utterance);
        window.setTimeout(() => hud.showToast(`Radio (${t.language.name}): ${t.tokens.map((x) => `[${x.glyphs}]`).join(' ')} “${t.text}”`, 5000), 2300);
      }
      if (e.type === 'HullBought') hud.showToast(`${content.hulls.get(e.hull)!.name} bought. It waits in the Hangar.`);
      if (e.type === 'ShipSwitched') hud.showToast(`Now flying your ${game.state.shipName}.`);
      if (e.type === 'Repaired') hud.showToast(`Repaired ${e.hull} hull for ${e.credits} Cr`);
      if (e.type === 'DroneSold') hud.showToast(`Cargo drone sold ${e.units} ${content.resources.get(e.resource)!.name.toLowerCase()} for ${e.credits} Cr`);
      if (e.type === 'DockTraded') {
        const name = content.resources.get(e.resource)!.name.toLowerCase();
        hud.showToast(e.kind === 'sell' ? `Trade dock sold ${e.units} ${name} for ${e.credits.toLocaleString('en-US')} Cr` : `Trade dock bought ${e.units} ${name} for ${e.credits.toLocaleString('en-US')} Cr`);
      }
      if (e.type === 'FuelRanOut') {
        const rock = content.sectors.get(sectorOfSite(content, e.site))!.claimSites.find((s) => s.id === e.site)!.claimedName;
        const def = game.state.colonies.find((c) => c.site === e.site)?.buildings.find((b) => b.id === e.building)?.def;
        const building = def === undefined ? undefined : content.buildings.get(def);
        const fuel = building?.fuel ? content.resources.get(building.fuel.resource)!.name.toLowerCase() : 'fuel';
        hud.showToast(`${rock}: the ${building?.name.toLowerCase() ?? 'reactor'} is out of ${fuel}s and has gone dark.`, 4500);
      }
      if (e.type === 'ClaimSlotsRaised') hud.showToast(`Claim licence widened: you may hold ${e.slots} claims.`, 4500);
      if (e.type === 'SupplyUsed') hud.showToast(`${content.supplies.get(e.supply)!.name} used: +${e.hull} hull`);
      if (e.type === 'ModuleGiven') hud.showToast(`${content.modules.get(e.module)!.name} added to your spare modules: fit it at a workshop.`, 4000);
      if (e.type === 'BuildingGranted') hud.showToast(`Parts for a ${content.buildings.get(e.building)!.name.toLowerCase()} are waiting at your rock: the next one you build is free.`, 4000);
      if (e.type === 'DroneGiven') {
        const name = content.drones.get(e.def)!.name;
        hud.showToast(e.drone !== null ? `${name} delivered to your drone bay: give it a job (MANAGE at your rock).` : `Every cradle is full, so the ${name.toLowerCase()} came as ${e.credits} Cr instead.`, 4000);
      }
      if (e.type === 'HullGranted') hud.showToast(e.ship !== null ? `${content.hulls.get(e.hull)!.name} parked at ${stationName(e.station)}: it is yours.` : `You already fly a ${content.hulls.get(e.hull)!.name} (or have no free berth), so it came as ${e.credits.toLocaleString('en-US')} Cr instead.`, 4500);
      if (e.type === 'CreditsPaid') hud.showToast(`Paid ${e.credits.toLocaleString('en-US')} Cr`);
      if (e.type === 'EnemySurrendered') hud.showToast(`Terms accepted: the crew took ${e.credits.toLocaleString('en-US')} Cr and abandoned ship. Your ${content.hulls.get(e.hull)!.name} is parked at ${stationName(e.station)}.`, 6000);
      if (e.type === 'WreckRecovered') hud.showToast(`Tow attached. The ${content.hulls.get(e.hull)!.name} will wait in the hangar at ${stationName(e.station)}${e.credits > 0 ? ` (tow ${e.credits.toLocaleString('en-US')} Cr)` : ''}.`, 5000);
      if (e.type === 'BossPhaseChanged') {
        const phase = content.enemies.get(e.def)!.boss!.phases[e.phase]!;
        hud.showToast(`${content.enemies.get(e.def)!.name} regroups: ${phase.name}. Watch for the telegraph.`, 4000);
      }
      if (e.type === 'EncounterWithdrew') hud.showToast('It pulls back to its post. Repair and come back when you are ready: it will be waiting.', 4500);
      if (e.type === 'HullGiven') hud.showToast(`${content.hulls.get(e.hull)!.name} parked in your hangar${e.credits > 0 ? ` for ${e.credits.toLocaleString('en-US')} Cr` : ''}.`, 4000);
      if (e.type === 'GoodsGiven' && e.toStorage === 0 && e.toHold > 0) hud.showToast(`+${e.toHold} ${content.resources.get(e.resource)!.name.toLowerCase()} in the hold`);
    }
    // Mission news last, one message per batch, most important first: a completion, then a call, then an objective.
    const missionDone = events.find((e) => e.type === 'MissionCompleted');
    const call = events.find((e) => e.type === 'TransmissionQueued');
    // A required objective is the news when one finishes with an optional one (the vault opening, not its sentries).
    const objectiveDef = (e: GameEvent) => (e.type === 'ObjectiveCompleted' ? content.missions.get(e.mission)?.stages.flatMap((x) => x.objectives).find((x) => x.id === e.objective) : undefined);
    const finished = [...events].reverse().filter((e) => e.type === 'ObjectiveCompleted');
    const objective = finished.find((e) => objectiveDef(e)?.optional === false) ?? finished[0];
    if (missionDone && missionDone.type === 'MissionCompleted') {
      const def = content.missions.get(missionDone.mission)!;
      hud.showToast(`Mission complete: ${def.title}. ${def.rewardText}.`, 4500, 'Mission complete', 'objective');
      if (call && call.type === 'TransmissionQueued') window.setTimeout(() => hud.showToast(`Incoming transmission: ${speakerOf(call.dialogue)}. Tap COMMS.`, 3500, `Call from ${speakerOf(call.dialogue)}`, 'talk'), 4600);
    } else if (call && call.type === 'TransmissionQueued') {
      hud.showToast(`Incoming transmission: ${speakerOf(call.dialogue)}. Tap COMMS.`, 3500, `Call from ${speakerOf(call.dialogue)}`, 'talk');
    } else if (objective && objective.type === 'ObjectiveCompleted') {
      const o = content.missions.get(objective.mission)!.stages.flatMap((x) => x.objectives).find((x) => x.id === objective.objective);
      if (o) hud.showToast(`Done: ${o.text}`, 2200, `Done · ${o.short ?? 'objective'}`, 'objective');
    }
    if (panelChange === 'reopen') input.cancelAll();
    if (panelChange !== 'none') panels.sync();
    if (mustSave) save();
  });

  // Read-only state probe for the browser play-through script. Off unless asked for; it cannot change anything.
  if (new URLSearchParams(location.search).get('e2e') === '1') {
    (window as unknown as { beltbornState: () => unknown }).beltbornState = () => game.state;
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
    // QA: frame timing ring (simulation, scene update, draw submission, frame interval in ms), oldest first; `since` is a frame count from an earlier read.
    (window as unknown as { beltbornTiming: (since?: number) => unknown }).beltbornTiming = (since = 0) => {
      const t = scene.timing;
      const from = Math.max(since, t.n - 900);
      const pick = (xs: Float32Array): number[] => Array.from({ length: t.n - from }, (_, k) => xs[(from + k) % 900]!);
      return { n: t.n, sim: pick(t.sim), update: pick(t.update), render: pick(t.render), interval: pick(t.interval), heap: (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null };
    };
  }

  const startNewGame = (): void => {
    game.reset(createNewGame(content));
    game.recordWallClock(Date.now());
    scene.resync();
    // Rebuild the world for the new game's sector (the old game may have been somewhere else).
    if (scene.sys.isActive()) scene.scene.restart();
    hasGame = true;
    save();
  };

  const view = fitView(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  const isPaused = (): boolean => menuPaused || infoPaused || document.hidden || (front?.blocking ?? false);
  // Things to say when the game first appears (a skipped save, colony output while away): after the title, if there is one.
  let greeting: (() => void) | null = null;
  const waypoint = (): { x: number; y: number; label: string; distance: number; viaGate: boolean } | null => (course ? courseWaypoint(content, game.state, course) : null);
  // The HUD's boxes in view pixels, for the edge markers (re-converted whenever the HUD re-measures them).
  let hudCss: readonly Rect[] | null = null;
  let hudView: readonly Rect[] = [];
  const hudBoxes = (): readonly Rect[] => {
    const boxes = hud.boxes();
    if (boxes !== hudCss) {
      hudCss = boxes;
      const c = phaser.canvas.getBoundingClientRect();
      hudView = toViewRects(boxes, { left: c.left, top: c.top, right: c.right, bottom: c.bottom }, phaser.canvas.width);
    }
    return hudView;
  };
  const scene = new FlightScene({
    game,
    registry,
    readInput: () => (panels.isOpen ? NO_INPUT : input.read()),
    isPaused,
    reviewSprite: () => (reviewIndex >= 0 ? hulls[reviewIndex]! : null),
    waypoint: () => waypoint(),
    reducedMotion: () => reducedMotion,
    hudBoxes,
    onFrame: () => {
      if (!front?.blocking) audio.onFrame(game.state, isPaused() || panels.kind === 'map');
      if (!panels.isOpen) {
        for (const tap of input.takeTaps()) {
          const world = scene.screenToWorld(tap.x, tap.y);
          // A brush of the stick never clears the target; a tap on an object anywhere selects it.
          const target = resolveTap(tap, pickEntity(content, game.state, world.x, world.y, 14), game.state.target);
          if (target !== undefined) game.dispatch({ type: 'SelectTarget', target });
        }
        if (input.takeActionRequest()) doAction();
      } else {
        input.takeTaps();
        input.takeActionRequest();
      }
      // The menu system's sheets cover the screen (M5-UI-02): the flight HUD hides under any of them.
      hud.setFlightVisible(panels.kind === 'none');
      // The info panel describes the target as it was when opened: a target gone (or a panel over it) closes it.
      if (info.isOpen && (panels.isOpen || game.state.target === null)) closeInfo();
      if (++liveCounter % 20 === 0) panels.refreshLive();
      // Course: arrive, or show where to go next.
      const wp = waypoint();
      if (course && wp && !wp.viaGate && wp.distance < 90) {
        hud.showToast(`Arrived: ${course.label}`);
        course = null;
      }
      const courseText = course && wp ? `${wp.label} · ${wp.distance.toLocaleString('en-US')}` : course ? `${course.label} · no route` : '';
      const courseEl = el('course');
      if (courseEl.textContent !== courseText) courseEl.textContent = courseText;
      // The sector's name on arrival (and when the game first shows), fading after a few seconds.
      if (announcedSector !== game.state.sectorId && !panels.isOpen && !(front?.blocking ?? false)) {
        const here = content.sectors.get(game.state.sectorId)!;
        hud.arrive(here.name, content.systems.get(here.system)?.name ?? null);
        announcedSector = game.state.sectorId;
      }
      document.body.dataset['sector'] = game.state.sectorId;
      if (liveCounter % 6 === 0 && !panels.isOpen) drawSector(minimap, selectSectorMap(content, game.state), { compact: true, waypoint: wp, selected: game.state.target });
      const targetView = selectTarget(content, game.state);
      const hudView = selectHud(content, game.state);
      const bossView = selectBossBar(content, game.state);
      // Where the target and a boss are on screen, so the target chip and the boss bar never sit on them (M4-12, M5-HUD-01).
      const onScreen = targetView ? scene.worldToScreen(targetView.x, targetView.y) : null;
      const bossEnemy = bossView ? game.state.encounter.enemy : null;
      const bossAt = bossEnemy ? scene.worldToScreen(bossEnemy.x, bossEnemy.y) : null;
      const bossRadius = bossEnemy ? (content.enemies.get(bossEnemy.def)?.collisionRadius ?? 24) : 0;
      hud.update(hudView, objectiveChip(content, game.state, hudView), targetView, bossView, input.stick, input.braking, targetView && onScreen ? { x: onScreen.x, y: onScreen.y, r: Math.max(8, targetView.radius) * onScreen.scale } : null, bossAt ? { x: bossAt.x, y: bossAt.y, r: Math.max(8, bossRadius) * bossAt.scale } : null);
      // PIP's coaching: which cards could show is re-read a few times a second; the highlight follows every frame.
      if (liveCounter % 3 === 0 || coachRevision !== game.state.revision) {
        coachRevision = game.state.revision;
        coachCards = selectCoach(content, game.state, { ...panels.coachContext, mirrored, hints });
      }
      coach.update(coachCards, panels.isOpen, performance.now());
      document.body.dataset['tutorial'] = content.tutorialSteps[game.state.tutorial.step]!.id;
      if (!saving && game.state.tick - lastSavedTick >= AUTOSAVE_TICKS) save();
    },
    onReady: () => {
      panels.sync();
      greeting = () => {
        if (loadProblems.length > 0) hud.showToast(loaded ? 'A damaged save was skipped; older save loaded' : 'Saved game could not be read; starting fresh');
        else if (offlineNote) hud.showToast(offlineNote);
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

  const applyFit = (): void => {
    const fit = fitView(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
    phaser.scale.resize(fit.width, fit.height);
    phaser.canvas.style.width = `${fit.cssWidth}px`;
    phaser.canvas.style.height = `${fit.cssHeight}px`;
    hud.relayout();
  };
  applyFit();
  window.addEventListener('resize', applyFit);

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
      newGame: () => startNewGame(),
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
    if (front?.blocking) {
      if (document.hidden) audioEngine.suspend();
      else audioEngine.resume();
      return;
    }
    if (!document.hidden) {
      // Back from the background: the colony gets credit for the time away, once.
      if (hiddenAt > 0 && Date.now() - hiddenAt > 2000 && !reviewMode) {
        offlineNote = null;
        creditAway();
        if (offlineNote) hud.showToast(offlineNote);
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
