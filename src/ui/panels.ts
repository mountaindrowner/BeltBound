import type { Game } from '../application/game.ts';
import type { CoachContext } from '../application/coach.ts';
import { selectColony, selectContracts, selectDialogue, selectExpeditions, selectHud, selectSanctum, selectTrade } from '../application/selectors.ts';
import { refusalText } from '../application/elective-views.ts';
import type { CodexTab } from '../application/menu-views.ts';
import type { Course } from '../application/navigation.ts';
import type { RegistrySprite } from '../render/asset-registry.ts';
import { colonyBody, COLONY_TABS, type ColonyTab } from './colony-sheet.ts';
import { pagePlainText, plainText } from '../application/text-layout.ts';
import { el, h } from './dom.ts';
import { hubBody, HUB_TABS, hubTabs, type HubTab } from './hub.ts';
import { monitorFor, MonitorScreen } from './monitor.ts';
import { dockBackdrop, dockScene, fitDockBackdrop } from './dock-backdrop.ts';
import { leaveHangar } from './hangar.ts';
import { leaveJobs } from './jobs.ts';
import { leaveMarket } from './market.ts';
import { closeWorkshopTray } from './workshop.ts';
import { IllustrationBook, speakerSpecies } from './illustrations.ts';
import { portraitFull, type PortraitBook } from './portraits.ts';
import { deliveryWindowMs, type VoiceState } from './speaking.ts';
import { SpeakingPortrait } from './speaking-portrait.ts';
import { pageNode, richText } from './rich-text.ts';
import { frame, ico, twoPane, type TabItem } from './sheet.ts';
import { stationBody, type StationTab } from './station.ts';
import { charterTabShown } from './electives.ts';
import type { PortBoardView } from '../application/ambience.ts';
import type { ChatterSettings } from './settings.ts';
import { stampWords } from '../application/stamp-words.ts';
import { cueForControl } from '../audio/routing.ts';
import { leverPose, UNDOCK_COMMAND } from './lever-pull.ts';
import { fitLever, inkOn } from './monitor-controls.ts';
import { stampCommand, stampCueDelay, StampBook, type StampedCommand } from './stamp-book.ts';

/** A command's result as the panels read it. */
export interface CommandResultLike {
  readonly ok: boolean;
  /** The refusal's code, when known: W1's words for it replace the command's sentence (`refusalText`). */
  readonly code?: string;
  readonly detail?: string;
}

export interface NavActions {
  readonly course: () => Course | null;
  readonly setCourse: (course: Course | null) => void;
}

export interface SoundSettings {
  readonly music: number;
  readonly effects: number;
  readonly ambience: number;
  readonly dialogue: number;
  /** Voices (M5-VOICE-01; every line since M5-VOICE-03): their volume, and on or off. */
  readonly voice: number;
  readonly voices: boolean;
  readonly muted: boolean;
}

export interface MenuActions {
  readonly sound: () => SoundSettings;
  readonly setSound: (s: SoundSettings) => void;
  readonly textSize: () => string;
  readonly nextTextSize: () => void;
  readonly reducedMotion: () => boolean;
  readonly toggleReducedMotion: () => void;
  readonly isMirrored: () => boolean;
  readonly toggleMirror: () => void;
  /** Screen effects (M6-UI-CRT-01): the monitor's scanlines, curvature, flicker and glow; off keeps a flat screen. */
  readonly screenEffects: () => boolean;
  readonly toggleScreenEffects: () => void;
  /** A monitor theme's opening clatter (a UI cue id from content/monitors.json). Presentation only. */
  readonly monitorCue: (cue: string) => void;
  /** Hints (a device setting): PIP's coaching and lessons; off keeps the plain objective strip. */
  readonly hints: () => boolean;
  readonly toggleHints: () => void;
  readonly newGame: () => void;
  /** Back to the title screen (saves first); null where there is no title (automated runs). */
  readonly toTitle: (() => void) | null;
  readonly saveStatus: () => string;
  readonly onClose: () => void;
  /**
   * Say a voice clip (its id), or stop (null); `ahead` are the clips worth decoding now (this line's pages and the next
   * lines' first pages, M5-VOICE-03). Presentation only.
   */
  readonly speak: (voice: string | null, ahead: readonly string[]) => void;
  /**
   * What the voice channel is doing with a clip id (M7-WORLD-SPEAK-01): playing, still loading, or none (not asked,
   * ended, dropped, voices off). The speaking portrait reads it; nothing else changes. Presentation only.
   */
  readonly voiceState: (voice: string) => VoiceState;
  /** The translator being smacked into life: its clunk (presentation only; the panel shakes itself). */
  readonly smack: () => void;
  /** The station terminal's hand controls (M7-PHYS-03-STAMP): play a control's cue (`ui.stamp`, `ui.lever`). Presentation only. */
  readonly controlCue: (cue: string) => void;
  /** This visit's port board (M7-WORLD-02, src/application/ambience.ts): chosen on docking, kept while docked; null when none. */
  readonly portBoard?: () => PortBoardView | null;
  /** Ambient chatter (M7-WORLD-02): a device setting; off hides overheard talk and radio, never anything required. */
  readonly chatter?: ChatterSettings;
}

/** What the game's dispatch takes (a command without its id). */
type CommandBody = Parameters<Game['dispatch']>[0];

/** Where the menu system is (M5-UI-02): the ship menu hub, a station's or colony's bottom-nav screens, or a conversation. */
export type Open =
  | { readonly kind: 'none' }
  | { readonly kind: 'menu'; readonly tab: HubTab; readonly sub: string }
  | { readonly kind: 'station'; readonly tab: StationTab }
  | { readonly kind: 'colony'; readonly tab: ColonyTab }
  | { readonly kind: 'dialogue' };

/** What a page of the menu system may use: the game (read and dispatch), its focus and memory, navigation. */
export interface PanelHost {
  readonly game: Game;
  readonly menu: MenuActions;
  readonly nav: NavActions;
  readonly portraits: PortraitBook;
  /** Bespoke illustrations (M6-ART-WORLD): dock backdrops, item art, species plates and glyph fonts. */
  readonly art: IllustrationBook;
  readonly open: Open;
  /** The focused row's key on this page (null: the page picks its first row). */
  readonly focus: string | null;
  /** Single-pane layouts: the detail is showing instead of the list. */
  readonly showDetail: boolean;
  /** Page memory that outlives a re-render (a quantity, a job kind, a socket, the map's sector). */
  readonly mem: Map<string, string>;
  notify(text: string): void;
  /** Report a command's result (its reason when refused) and redraw from fresh state. */
  run(result: CommandResultLike): void;
  rerender(): void;
  select(key: string): void;
  /** Move the focus without opening the detail (a default, or after a command). */
  setFocus(key: string | null): void;
  toList(): void;
  /** The focus if it is one of `keys`, else the first key. */
  pick(keys: readonly string[]): string | null;
  /** Work that needs the page laid out (map canvases, sprite pictures). */
  after(fn: () => void): void;
  go(open: Open, focus?: string | null): void;
  /** Close the menu system back to flight (Close, Resume). */
  closeAll(): void;
  sprite(id: string): RegistrySprite | null;
  /** The Workshop's last fit, for its Undo (cleared on leaving the Workshop). */
  lastFit: { readonly slot: string; readonly previous: string | null; readonly fitted: string } | null;
  /** The rubber stamp's ink on this page (M7-PHYS-03-STAMP), wiped when the page changes. */
  readonly stamps: StampBook;
  /**
   * A stamped button (M7-PHYS-03-STAMP): send its command, exactly as the plain button did; `then` sees the result (as
   * the old code did between dispatch and report); the row is inked and the stamp thunks only if it went through; then
   * the result is reported and the page redrawn like `run`.
   */
  stamp<C extends CommandBody>(s: StampedCommand<C>, then?: (result: CommandResultLike) => void): void;
  /** Draw a row's ink (if it has any) on `el`, returned. */
  ink<T extends HTMLElement>(el: T, key: string): T;
}

/** How long each warm-up frame of a glitching translator line shows before the next (M5-VOICE-01). */
const GLITCH_FRAME_MS = 1300;
/** The smack's shake (matches the translator-jolt animation in menus.css). */
const JOLT_MS = 450;

const STATION_TABS: readonly { readonly tab: StationTab; readonly id: string; readonly icon: TabItem['icon']; readonly label: string }[] = [
  { tab: 'trade', id: 'tab-trade', icon: 'market', label: 'Market' },
  { tab: 'workshop', id: 'tab-workshop', icon: 'workshop', label: 'Workshop' },
  { tab: 'hangar', id: 'tab-hangar', icon: 'hangar', label: 'Hangar' },
  { tab: 'contracts', id: 'tab-contracts', icon: 'jobs', label: 'Jobs' },
  { tab: 'expedition', id: 'tab-expedition', icon: 'expedition', label: 'Expedition' },
  // The elective board (M8-ENDGAME U2; W1's tab word), where the charter is signed and electives are listed.
  { tab: 'charter', id: 'tab-charter', icon: 'faction', label: 'Charter' },
  { tab: 'people', id: 'tab-people', icon: 'people', label: 'People' },
];

/**
 * A sigil sanctum's screen (M7-SANCTUM-01): three tabs instead of the station's six. Sigils is the Workshop showing the
 * sigil sockets only; Keeper is the keeper's page; Undock is the usual button. No Market, Hangar, Jobs or repairs.
 */
const SANCTUM_TABS: readonly { readonly tab: StationTab; readonly id: string; readonly icon: TabItem['icon']; readonly label: string }[] = [
  { tab: 'workshop', id: 'tab-sigils', icon: 'workshop', label: 'Sigils' },
  { tab: 'people', id: 'tab-keeper', icon: 'people', label: 'Keeper' },
];

/** The tabs a docked screen offers: a sanctum's three, else the station's (Jobs, Expedition and Charter where offered). */
export function stationTabs(sanctum: boolean, contracts: boolean, expeditions: boolean, charter = false): readonly { readonly tab: StationTab; readonly id: string; readonly icon: TabItem['icon']; readonly label: string }[] {
  if (sanctum) return SANCTUM_TABS;
  return STATION_TABS.filter((t) => (t.tab !== 'contracts' || contracts) && (t.tab !== 'expedition' || expeditions) && (t.tab !== 'charter' || charter));
}

/**
 * The menu system (M5-UI-02, docs/design/menu-system.md): one sheet frame for the ship menu hub (paused), the
 * station and colony screens (bottom nav, safe because docked) and the conversation. Every button dispatches a
 * real command through the Game controller and then re-renders from fresh selectors; the panel keeps no copy of
 * prices, stock or stats. Back/Escape closes one level: a detail shown instead of its list, then the hub.
 */
export class Panels implements PanelHost {
  private readonly root = el('panel');
  readonly game: Game;
  readonly menu: MenuActions;
  readonly nav: NavActions;
  readonly portraits: PortraitBook;
  readonly art: IllustrationBook;
  private readonly notifyFn: (text: string) => void;
  private readonly spriteMeta: (id: string) => RegistrySprite | null;
  open: Open = { kind: 'none' };
  focus: string | null = null;
  showDetail = false;
  readonly mem = new Map<string, string>();
  lastFit: PanelHost['lastFit'] = null;
  /** The station page a conversation was opened from, to come back to (M6-UI-STATION). */
  private talkedFrom: StationTab | null = null;
  readonly stamps = new StampBook();
  /** The system's Reduce motion, asked once (M7-PHYS-03-STAMP). */
  private reduceQuery: MediaQueryList | null = null;
  /** The dock round the station's monitor (`dockLayer`), and what it was made for. */
  private dock: { readonly key: string; readonly el: HTMLElement } | null = null;
  private pressing = false;
  private afterRender: (() => void)[] = [];
  /** The hub's last tab (masterplan §06.2: restore position when returning). */
  private hubTab: HubTab = 'journal';
  private hubSub = new Map<HubTab, string>();
  /** The conversation so far, this session (History): speaker, line and the reply chosen. */
  private history: { readonly dialogue: string; readonly lines: { speaker: string; text: string; reply: string | null }[] } | null = null;
  private dialogueShow: 'none' | 'history' | 'translate' = 'none';
  /**
   * The line on screen (`dialogue/node`), so its voice, flourish and warm-up run once when it appears, not on every
   * redraw. `frame` counts through the line's glitch frames (M5-VOICE-01); at the end the real text is showing.
   * `page` is the page of the line on screen (M6-TEXT-02): a blank line in the text starts a new page, and the player
   * taps the text or Continue to turn it; the choices come with the last page. Each page has its own clip (M5-VOICE-03):
   * turning the page stops the one playing and says the new page's.
   */
  private line: { readonly key: string; frame: number; timer: number | null; page: number } | null = null;
  /** Until when (performance.now) the panel shakes from a smack; kept on the panel root, which survives redraws. */
  private joltUntil = 0;
  /** The ship's (or, docked, the station's) monitor around the sheet (M6-UI-CRT-01). */
  private readonly screen: MonitorScreen;
  /** The speaker's face talking while their line is delivered (M7-WORLD-SPEAK-01): one shared timer for the panel. */
  private readonly speech: SpeakingPortrait;

  constructor(game: Game, menu: MenuActions, notify: (text: string) => void, nav: NavActions, portraits: PortraitBook, sprite: (id: string) => RegistrySprite | null = () => null, art: IllustrationBook = new IllustrationBook(undefined, undefined)) {
    this.nav = nav;
    this.art = art;
    this.portraits = portraits;
    this.game = game;
    this.menu = menu;
    this.notifyFn = notify;
    this.spriteMeta = sprite;
    this.screen = new MonitorScreen(this.root);
    this.speech = new SpeakingPortrait({
      now: () => performance.now(),
      voiceState: (clip) => this.menu.voiceState(clip),
      reducedMotion: () => this.menu.reducedMotion(),
      open: () => this.open.kind === 'dialogue' && !this.root.hidden,
      visible: () => !document.hidden,
    });
    // Backgrounded, the face stops at once; back in front it picks up only if the line is still being said.
    document.addEventListener('visibilitychange', () => this.speech.refresh());
    this.root.addEventListener('pointerdown', () => {
      this.pressing = true;
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) {
      this.root.addEventListener(type, () => {
        this.pressing = false;
      });
    }
  }

  get isOpen(): boolean {
    return this.open.kind !== 'none';
  }

  /** What is open, as main.ts reads it: the hub's Map tab counts as the map (it pauses the music's flight layer). */
  get kind(): 'none' | 'menu' | 'map' | 'station' | 'colony' | 'dialogue' {
    return this.open.kind === 'menu' && this.open.tab === 'map' ? 'map' : this.open.kind;
  }

  /** What is on screen, for PIP's coaching: which panel, which station tab, which menu page. */
  get coachContext(): Pick<CoachContext, 'panel' | 'stationTab' | 'menuPage'> {
    const o = this.open;
    if (o.kind === 'station') return { panel: 'station', stationTab: o.tab === 'people' || o.tab === 'charter' ? null : o.tab, menuPage: null };
    if (o.kind === 'menu') return { panel: o.tab === 'map' ? 'map' : 'menu', stationTab: null, menuPage: o.tab === 'journal' && o.sub === 'missions' ? 'journal' : o.tab === 'codex' && o.sub === 'factions' ? 'standing' : 'main' };
    return { panel: o.kind, stationTab: null, menuPage: null };
  }

  sprite(id: string): RegistrySprite | null {
    return this.spriteMeta(id);
  }

  notify(text: string): void {
    this.notifyFn(text);
  }

  /** Make the visible panel match game state (docked -> station, talking -> dialogue). */
  sync(): void {
    const state = this.game.state;
    // A battle sim round is flying (M6-SIM-01): the station sheet steps aside for the arena and comes back after.
    if (this.game.simOpen || this.game.testerOpen) {
      if (this.open.kind === 'station' || this.open.kind === 'colony') this.open = { kind: 'none' };
      this.render();
      return;
    }
    if (state.dialogue !== null) {
      if (this.open.kind !== 'dialogue') this.dialogueShow = 'none';
      if (this.open.kind === 'station') this.talkedFrom = this.open.tab;
      this.open = { kind: 'dialogue' };
    } else if (this.open.kind === 'dialogue') {
      this.open = { kind: 'none' };
      this.endLine();
      this.menu.speak(null, []);
    }
    if (this.open.kind === 'colony' && selectColony(this.game.content, state)?.inReach !== true) this.open = { kind: 'none' };
    if (this.open.kind !== 'menu' && this.open.kind !== 'dialogue' && this.open.kind !== 'colony') {
      if (state.dockedAt !== null) {
        // A conversation held from your berth ends where it began, on the People page (M6-UI-STATION).
        if (this.open.kind !== 'station') this.goto({ kind: 'station', tab: this.dockedSanctum() ? 'workshop' : (this.talkedFrom ?? 'trade') });
        else if (this.dockedSanctum() && !SANCTUM_TABS.some((t) => t.tab === (this.open as { tab: StationTab }).tab)) this.goto({ kind: 'station', tab: 'workshop' });
      } else if (this.open.kind === 'station') {
        // Cast off: what the pages were in the middle of is not kept for the next dock.
        this.open = { kind: 'none' };
        this.lastFit = null;
        leaveHangar(this.mem);
        leaveMarket(this.mem);
        leaveJobs(this.mem);
      }
      this.talkedFrom = null;
    }
    if (this.open.kind === 'station' && this.open.tab === 'expedition' && selectExpeditions(this.game.content, state).length === 0) this.goto({ kind: 'station', tab: 'trade' });
    if (this.open.kind === 'station' && this.open.tab === 'charter' && !charterTabShown(this)) this.goto({ kind: 'station', tab: 'trade' });
    this.render();
  }

  /** Back from a battle sim round (M6-SIM-01): the Workshop's sim list, the round's card open. */
  showSimCard(): void {
    if (this.game.simOpen || this.game.state.dockedAt === null) {
      this.sync();
      return;
    }
    this.mem.set('ws.mode', 'sim');
    this.goto({ kind: 'station', tab: 'workshop' }, 'sim:card');
    this.showDetail = true;
    this.render();
  }

  /** The hub on a tab (the minimap opens its Map; the objective chip its Journal). */
  openHub(tab: HubTab = this.hubTab, sub?: string, focus: string | null = null): void {
    this.goto({ kind: 'menu', tab, sub: sub ?? this.hubSub.get(tab) ?? HUB_TABS.find((t) => t.tab === tab)!.sub }, focus);
    this.render();
  }

  openMap(tab: 'sector' | 'system' | 'reach' = 'sector'): void {
    this.mem.set('map.sector', this.game.state.sectorId);
    this.mem.delete('map.selected');
    this.openHub('map', tab);
  }

  openColony(): void {
    this.goto({ kind: 'colony', tab: 'overview' });
    this.render();
  }

  openMenu(): void {
    this.openHub();
  }

  /** The journal straight from the flight HUD's objective chip (the whole objective, every route; M5-HUD-01). */
  openJournal(): void {
    this.openHub('journal', 'missions');
  }

  /** The Codex from the target info panel's "Codex entry" link (M5-UI-02). */
  openCodex(tab: CodexTab, id: string | null): void {
    this.openHub('codex', tab, id);
    if (id !== null) this.showDetail = true;
    this.render();
  }

  /** Live panels (colony progress) are redrawn periodically while open. */
  refreshLive(): void {
    // Never swap buttons out from under a finger that is already down; the hub pauses the game, so it never needs it.
    if (this.open.kind === 'colony' && !this.pressing) this.render();
  }

  /** Back behaviour: close one level. Returns true if something closed. */
  back(): boolean {
    const o = this.open;
    if (o.kind === 'none' || o.kind === 'dialogue') return false;
    if (o.kind === 'station' && o.tab === 'workshop' && closeWorkshopTray(this.mem)) {
      this.setFocus(null);
      this.render();
      return true;
    }
    if (this.showDetail && !twoPane()) {
      this.toList();
      return true;
    }
    if (o.kind === 'menu') {
      this.closeAll();
      return true;
    }
    if (o.kind === 'colony') {
      this.open = { kind: 'none' };
      this.sync();
      return true;
    }
    return false;
  }

  closeAll(): void {
    const wasMenu = this.open.kind === 'menu';
    this.open = { kind: 'none' };
    if (wasMenu) this.menu.onClose();
    this.sync();
  }

  go(open: Open, focus: string | null = null): void {
    this.goto(open, focus);
    this.render();
  }

  private goto(open: Open, focus: string | null = null): void {
    const prev = this.open;
    const shop = (x: Open): boolean => x.kind === 'station' && x.tab === 'workshop';
    if (shop(prev) && !shop(open)) this.lastFit = null;
    // Each visit starts on the ship (M6-UI-STATION): the tray and the showroom's own state are not kept, except the
    // practice fight's card, which opens its tray itself (`showSimCard`).
    if (shop(open) && !shop(prev)) {
      if (focus !== 'sim:card') closeWorkshopTray(this.mem);
      this.mem.delete('ws.shown');
    }
    const left = (tab: StationTab): boolean => prev.kind === 'station' && prev.tab === tab && !(open.kind === 'station' && open.tab === tab);
    if (left('hangar')) leaveHangar(this.mem);
    if (left('trade')) leaveMarket(this.mem);
    if (left('contracts')) leaveJobs(this.mem);
    if (open.kind === 'menu') {
      this.hubTab = open.tab;
      this.hubSub.set(open.tab, open.sub);
    }
    const samePage = JSON.stringify(prev) === JSON.stringify(open);
    this.open = open;
    if (!samePage) {
      this.focus = focus;
      this.showDetail = false;
    } else if (focus !== null) this.focus = focus;
  }

  run(result: CommandResultLike): void {
    if (!result.ok && result.detail) this.notify(result.code === undefined ? result.detail : refusalText(result.code, result.detail));
    this.sync();
  }

  stamp<C extends CommandBody>(s: StampedCommand<C>, then?: (result: CommandResultLike) => void): void {
    const still = this.still();
    const { result, mark } = stampCommand(this.stamps, s, (c) => this.game.dispatch(c), (kind) => stampWords(this.game.content, this.game.state, kind), performance.now());
    then?.(result);
    if (mark !== null) {
      const cue = cueForControl('stamp');
      const delay = stampCueDelay(still);
      if (delay === 0) this.menu.controlCue(cue);
      else window.setTimeout(() => this.menu.controlCue(cue), delay);
    }
    this.run(result);
  }

  ink<T extends HTMLElement>(el: T, key: string): T {
    const marks = this.stamps.on(key);
    return marks.length === 0 ? el : inkOn(el, marks, performance.now(), this.still());
  }

  /** Reduce motion: the game's setting or the system's. */
  private still(): boolean {
    this.reduceQuery ??= window.matchMedia('(prefers-reduced-motion: reduce)');
    return this.menu.reducedMotion() || this.reduceQuery.matches;
  }

  /**
   * The Undock lever caught (M7-PHYS-03-STAMP): it clunks, the next close draws it down where it was and flickers the
   * screen, and the same Undock as the plain button is sent. A refusal leaves the lever up and says why, as before.
   */
  private pullLever(button: HTMLElement): void {
    const art = button.querySelector<HTMLElement>('.lever');
    const box = art?.getBoundingClientRect();
    const pose = leverPose(this.still() || document.body.classList.contains('screen-fx-off'));
    if (box && box.width > 0) this.screen.leverCaught(box, Math.max(1, Math.round(box.width / 24)), pose.flicker, button.dataset['lever'] !== 'down' && !this.still());
    this.menu.controlCue(cueForControl('lever'));
    const result = this.game.dispatch(UNDOCK_COMMAND);
    this.run(result);
    this.screen.clearLever();
  }

  rerender(): void {
    this.render();
  }

  select(key: string): void {
    this.focus = key;
    this.showDetail = true;
    this.render();
  }

  setFocus(key: string | null): void {
    this.focus = key;
  }

  toList(): void {
    this.showDetail = false;
    this.render();
  }

  pick(keys: readonly string[]): string | null {
    return this.focus !== null && keys.includes(this.focus) ? this.focus : (keys[0] ?? null);
  }

  after(fn: () => void): void {
    this.afterRender.push(fn);
  }

  /**
   * Where the element a coach card points at would appear (M5-UI-02): the tab or row that reveals it, when it is
   * not on screen. Presentation only (src/ui/coach.ts asks; nothing is clicked).
   */
  reveal(selector: string): string | null {
    const o = this.open;
    if (o.kind === 'colony') {
      if (selector.includes('data-build')) return '#colony-tab-build';
      if (selector.includes('btn-unload-all')) return '#colony-tab-storage';
      if (selector.includes('colony-drones') || selector.includes('data-job')) return '#colony-tab-drones';
      if (selector.includes('btn-yard-plans') || selector.includes('data-yard')) return '#colony-tab-yard';
      if (selector.includes('data-recipe')) return '#colony-tab-overview';
    }
    if (o.kind === 'station') {
      const module = /data-module="([^"]+)"\]\[data-slot="([^"]+)"/.exec(selector);
      if (module) return o.tab === 'workshop' ? `[data-offer="${module[1]}"][data-offer-slot="${module[2]}"], [data-socket="${module[2]}"]` : '#tab-workshop';
      if (selector.includes('data-accept')) return '[data-offer-contract]';
      if (selector.includes('data-hire') || selector.includes('data-fly')) return '[data-row^="own:"]:not([data-active])';
    }
    if (o.kind === 'menu' && selector === '#btn-standing') return '#btn-codex';
    return null;
  }

  private render(): void {
    // The stamp's ink lasts while this page is on screen (M7-PHYS-03-STAMP).
    this.stamps.enter(JSON.stringify(this.open));
    const scrolls = [...this.root.querySelectorAll('.ld-list, .ld-detail, .scroll')].map((n) => n.scrollTop);
    // Parts that name their own place (`data-scroll`, M6-UI-STATION) keep it by name, both ways; a new name starts at 0.
    const named = new Map([...this.root.querySelectorAll<HTMLElement>('[data-scroll]')].map((n) => [n.dataset['scroll']!, { left: n.scrollLeft, top: n.scrollTop }]));
    this.screen.beforeRender(this.open.kind !== 'none');
    // Everything but the monitor's glass layer and the dock behind it, which stay put so their animations run on
    // through redraws.
    const dock = this.open.kind === 'station' ? this.dockLayer() : null;
    for (const n of [...this.root.childNodes]) if (n !== this.screen.fx && n !== dock) n.remove();
    if (dock !== null && !dock.isConnected) this.root.prepend(dock);
    const put = (node: HTMLElement): void => {
      this.root.insertBefore(node, this.screen.fx);
    };
    this.root.className = `panel ${this.open.kind}${this.open.kind === 'none' ? '' : ' framed'}${this.open.kind === 'dialogue' && performance.now() < this.joltUntil ? ' jolt' : ''}`;
    this.root.hidden = this.open.kind === 'none';
    document.body.dataset['panel'] = this.kind;
    const o = this.open;
    if (o.kind === 'station') put(this.station(o.tab));
    else if (o.kind === 'dialogue') put(this.dialogue());
    else if (o.kind === 'menu') put(this.hub(o));
    else if (o.kind === 'colony') {
      const view = selectColony(this.game.content, this.game.state);
      if (view) put(this.colony(o.tab));
    }
    // The screen in use boots when it appears; a conversation's own sounds stand in for the clatter.
    this.screen.afterRender(o.kind === 'none' ? null : monitorFor(this.game.content, this.game.state), o.kind === 'dialogue' ? null : this.menu.monitorCue);
    // Keep the lists where they were when the same page redraws (a command, a live refresh).
    [...this.root.querySelectorAll('.ld-list, .ld-detail, .scroll')].forEach((n, i) => {
      if (scrolls[i] !== undefined) n.scrollTop = scrolls[i]!;
    });
    for (const n of this.root.querySelectorAll<HTMLElement>('[data-scroll]')) {
      const at = named.get(n.dataset['scroll']!);
      n.scrollLeft = at?.left ?? 0;
      n.scrollTop = at?.top ?? 0;
    }
    const work = this.afterRender;
    this.afterRender = [];
    for (const fn of work) fn();
  }

  private hub(o: Extract<Open, { kind: 'menu' }>): HTMLElement {
    const hud = selectHud(this.game.content, this.game.state);
    const missions = Object.keys(this.game.state.missions.active).length;
    const rail: TabItem[] = HUB_TABS.map((t) => ({
      id: t.id,
      icon: t.icon,
      label: t.label,
      aria: t.tab === 'journal' && missions > 0 ? `Journal (${missions})` : t.label,
      selected: o.tab === t.tab,
      onClick: () => this.openHub(t.tab),
    }));
    // Crew is a later project: its place is kept, disabled and marked (the owner, 2026-11-29).
    rail.push({ id: 'btn-crew', icon: 'crew', label: 'Crew', aria: 'Crew (coming later)', title: 'Crew: coming later', selected: false, disabled: true, onClick: () => undefined, badge: 'later' });
    const page = hubBody(this, o);
    return frame({
      label: 'Ship menu (paused)',
      lead: { id: 'btn-resume', icon: 'close', label: 'Close and resume', onClick: () => this.closeAll() },
      title: { icon: HUB_TABS.find((t) => t.tab === o.tab)!.icon, text: HUB_TABS.find((t) => t.tab === o.tab)!.label, sub: 'Paused' },
      tabs: hubTabs(this, o),
      chips: page.chips,
      credits: hud.credits,
      rail,
      body: page.body,
      className: `hub hub-${o.tab}`,
    });
  }

  /** The dock round a PC's station monitor (M6-UI-STATION, src/ui/dock-backdrop.ts), kept while you stay docked here. */
  private dockLayer(): HTMLElement {
    const art = this.art.backdrop(this.game.state.dockedAt);
    const key = `${art?.id ?? ''}|${this.still()}`;
    if (this.dock?.key !== key) {
      const el = dockScene(art, this.still());
      this.dock = { key, el };
      if (art !== null) this.after(() => fitDockBackdrop(el, art));
    } else if (!this.dock.el.isConnected && art !== null) {
      const { el } = this.dock;
      this.after(() => fitDockBackdrop(el, art));
    }
    return this.dock.el;
  }

  private station(tab: StationTab): HTMLElement {
    const { game } = this;
    const trade = selectTrade(game.content, game.state);
    const contracts = selectContracts(game.content, game.state) !== null;
    const expeditions = selectExpeditions(game.content, game.state).length > 0;
    const sanctum = this.dockedSanctum();
    const bottom: TabItem[] = stationTabs(sanctum, contracts, expeditions, charterTabShown(this)).map((t) => ({ id: t.id, icon: t.icon, label: t.label, selected: tab === t.tab, onClick: () => this.go({ kind: 'station', tab: t.tab }) }));
    // Undock is a lever (M7-PHYS-03-STAMP): the same button, tap or keyboard as before; it can also be dragged down.
    bottom.push({ id: 'btn-undock', icon: 'undock', label: 'Undock', selected: false, onClick: () => this.pullLever(sheet.querySelector<HTMLElement>('#btn-undock')!) });
    const page = stationBody(this, tab);
    const sheet = frame({
      label: sanctum ? 'Sigil sanctum' : 'Station',
      lead: null,
      title: { icon: 'station', text: trade?.station ?? 'Station', sub: page.sub ?? null },
      chips: page.chips,
      credits: game.state.credits,
      bottom,
      body: page.body,
      className: `station-frame st-${tab}`,
    });
    const undock = sheet.querySelector<HTMLButtonElement>('#btn-undock');
    if (undock) fitLever(undock, () => this.pullLever(undock));
    // The station's own interior behind the screen's body (M6-ART-WORLD), under a scrim; none when the art is missing,
    // nor behind the pages that fill the body with a place of their own (M6-UI-STATION).
    const backdrop = tab === 'expedition' || tab === 'charter' ? this.art.backdrop(game.state.dockedAt) : null;
    const body = sheet.querySelector<HTMLElement>('.fr-body');
    if (backdrop && body) {
      const layer = dockBackdrop(backdrop, this.menu.reducedMotion());
      body.classList.add('with-backdrop');
      body.prepend(layer);
      this.after(() => fitDockBackdrop(layer, backdrop));
    }
    return sheet;
  }

  /** Docked at a sigil sanctum (M7-SANCTUM-01). */
  private dockedSanctum(): boolean {
    return selectSanctum(this.game.content, this.game.state) !== null;
  }

  private colony(tab: ColonyTab): HTMLElement {
    const view = selectColony(this.game.content, this.game.state)!;
    const yards = view.buildings.some((b) => b.yard !== null);
    const bottom: TabItem[] = COLONY_TABS.map((t) => ({ id: t.id, icon: t.icon, label: t.label, selected: tab === t.tab, disabled: t.tab === 'yard' && !yards, title: t.tab === 'yard' && !yards ? 'No shipyard or assembler here yet' : t.label, onClick: () => this.go({ kind: 'colony', tab: t.tab }) }));
    bottom.push({ id: 'btn-colony-close', icon: 'undock', label: 'Leave', selected: false, onClick: () => this.back() });
    const page = colonyBody(this, tab);
    return frame({
      label: 'Colony',
      lead: null,
      title: { icon: 'claims', text: view.name, sub: `${view.sectorName} · ${view.claims}` },
      chips: page.chips,
      credits: this.game.state.credits,
      bottom,
      body: page.body,
      className: `colony-frame co-${tab}`,
    });
  }

  private endLine(): void {
    if (this.line?.timer != null) window.clearTimeout(this.line.timer);
    this.line = null;
    this.speech.end();
  }

  /** A page of the line on screen starts being said (M7-WORLD-SPEAK-01): its speaker, its clip, its silent window. */
  private deliver(view: NonNullable<ReturnType<typeof selectDialogue>>, page: number): void {
    const shown = view.pages[Math.min(page, view.pages.length - 1)]!;
    this.speech.begin({ key: `${view.dialogue}/${view.node}#${page}`, speaker: view.speaker, clip: view.pageVoices[page] ?? null, windowMs: deliveryWindowMs(pagePlainText(shown).length) });
  }

  /**
   * A line appearing for the first time (M5-VOICE-01): the translator speaks its clip (or stops the last one), a
   * smack plays its clunk and shakes the panel once, and a warming-up translator steps through its glitch frames
   * before the real line settles. Reduced motion skips the shake and the frames; the text is never held back.
   */
  private startLine(view: NonNullable<ReturnType<typeof selectDialogue>>): void {
    const key = `${view.dialogue}/${view.node}`;
    if (this.line?.key === key) return;
    this.endLine();
    const still = this.menu.reducedMotion();
    this.line = { key, frame: still ? view.glitchFrames.length : 0, timer: null, page: 0 };
    if (view.fx === 'smack' && !still) {
      this.joltUntil = performance.now() + JOLT_MS;
      window.setTimeout(() => this.root.classList.remove('jolt'), JOLT_MS);
    }
    this.menu.speak(view.pageVoices[0] ?? null, view.voices);
    this.deliver(view, 0);
    if (view.fx === 'smack') this.menu.smack();
    const step = (): void => {
      const line = this.line;
      if (!line || line.key !== key || line.frame >= view.glitchFrames.length) return;
      line.timer = window.setTimeout(() => {
        if (this.line !== line) return;
        line.frame++;
        line.timer = null;
        const speech = this.root.querySelector<HTMLElement>('.dialogue-frame .speech');
        if (speech) this.showSpeech(speech, view, line.frame, line.page);
        // The real words are up: a line with no clip gets its silent window from here.
        if (line.frame >= view.glitchFrames.length) this.speech.restartWindow();
        step();
      }, GLITCH_FRAME_MS);
    };
    step();
  }

  /**
   * The visible page: a glitch frame while the translator warms up (first page only), else the page's lines and
   * references (M6-TEXT-02). Screen readers always get the real page's words.
   */
  private showSpeech(speech: HTMLElement, view: NonNullable<ReturnType<typeof selectDialogue>>, frame: number, page: number): void {
    const frames = view.glitchFrames;
    const shown = view.pages[Math.min(page, view.pages.length - 1)]!;
    const glitching = page === 0 && frame < frames.length;
    speech.classList.toggle('glitching', glitching);
    if (!glitching) {
      speech.replaceChildren(pageNode(shown));
      return;
    }
    // A garbled translator line (M6-ART-WORLD): the raw alien signal in the speaker's glyph font, the translator's
    // garbled attempt under it as the readable subtitle; screen readers get the real page.
    const font = this.art.speechFont(speakerSpecies(this.portraits.portraitOf(view.speaker)));
    const raw = font ? plainText(frames[frame]!).replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim() : '';
    speech.replaceChildren(
      raw ? h('span', { class: 'glyph-line', 'aria-hidden': 'true', 'data-glyph-font': font!.id, style: `font-family: '${font!.family}', monospace` }, raw) : '',
      h('span', { class: raw ? 'glyph-sub' : '', 'aria-hidden': 'true' }, richText(frames[frame]!)),
      h('span', { class: 'sr-only' }, pagePlainText(shown)),
    );
  }

  /** Turn to the line's next page (M6-TEXT-02): the warm-up stops, that page's clip replaces the last (M5-VOICE-03), nothing in the game changes. */
  private nextPage(view: NonNullable<ReturnType<typeof selectDialogue>>): void {
    const line = this.line;
    if (!line || line.page >= view.pages.length - 1) return;
    const keyboard = document.activeElement?.id === 'btn-continue';
    if (line.timer !== null) window.clearTimeout(line.timer);
    line.timer = null;
    line.frame = view.glitchFrames.length;
    line.page++;
    this.menu.speak(view.pageVoices[line.page] ?? null, view.voices);
    this.deliver(view, line.page);
    this.render();
    // Keep the keyboard where the reader was: on Continue while pages remain, else on the first reply.
    if (keyboard) this.root.querySelector<HTMLElement>('#btn-continue, .dialogue-frame [data-choice]:not([disabled])')?.focus();
  }

  /** The conversation (M5-UI-02): portrait, the line, large choices; Translate and History as icons in the header. */
  private dialogue(): HTMLElement {
    const { game } = this;
    const view = selectDialogue(game.content, game.state)!;
    this.startLine(view);
    const line = this.line!;
    // History: this session's lines of this conversation (presentation memory; nothing in the save changes).
    if (this.history === null || this.history.dialogue !== view.dialogue) this.history = { dialogue: view.dialogue, lines: [] };
    const lines = this.history.lines;
    if (lines.at(-1)?.text !== view.text) lines.push({ speaker: view.speaker, text: view.text, reply: null });
    const lastPage = line.page >= view.pages.length - 1;
    const choices = h('div', { class: 'choices' });
    // Pages before the last: Continue instead of the replies (a one-page line shows its replies at once, as before).
    if (!lastPage) {
      choices.append(
        h(
          'button',
          { type: 'button', class: 'dlg-continue', id: 'btn-continue', 'data-continue': '', 'aria-label': `Continue (page ${line.page + 1} of ${view.pages.length})`, click: () => this.nextPage(view) },
          h('span', { class: 'grow' }, 'Continue'),
          h('span', { class: 'dlg-page', 'aria-hidden': 'true' }, `${line.page + 1}/${view.pages.length}`),
          h('span', { class: 'dlg-next', 'aria-hidden': 'true' }, '▸'),
        ),
      );
    }
    for (const choice of lastPage ? view.choices : []) {
      // A choice that needs something first stays visible, disabled, with the reason under it (masterplan §06.2: no silent rejection).
      choices.append(
        h(
          'button',
          { type: 'button', 'data-choice': choice.id, disabled: choice.locked !== null, click: () => {
            lines.at(-1)!.reply = choice.text;
            this.run(game.dispatch({ type: 'ResolveChoice', dialogue: view.dialogue, node: view.node, choice: choice.id }));
          } },
          ico('talk'),
          h('span', { class: 'grow' }, richText(choice.text), choice.locked ? h('span', { class: 'sub warn locked-reason' }, choice.locked) : null),
        ),
      );
    }
    // Pressing or keying a reply ends the line for the speaking face (M7-WORLD-SPEAK-01); the reply itself works as before.
    const choosing = (e: Event): void => {
      if ((e.target as Element | null)?.closest?.('[data-choice]:not([disabled])')) this.speech.choose();
    };
    choices.addEventListener('pointerdown', choosing);
    choices.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') choosing(e);
    });
    const speech = h('p', { class: lastPage ? 'speech' : 'speech more', 'aria-live': 'polite', 'data-page': String(line.page + 1), 'data-pages': String(view.pages.length) });
    // Tapping the text turns the page too (a big target; the Continue button is the visible one).
    if (!lastPage) speech.addEventListener('click', () => this.nextPage(view));
    this.showSpeech(speech, view, line.frame, line.page);
    const toggle = (what: 'history' | 'translate'): void => {
      this.dialogueShow = this.dialogueShow === what ? 'none' : what;
      this.render();
    };
    let aside: HTMLElement | null = null;
    if (this.dialogueShow === 'history') {
      const earlier = lines.slice(0, -1);
      aside = h('div', { class: 'dlg-aside scroll', id: 'dialogue-history', 'aria-label': 'Earlier in this conversation' }, earlier.length === 0 ? h('p', { class: 'note' }, 'This is the first line. Heard calls can be read again in the Journal’s Comms.') : null, ...earlier.flatMap((l) => [h('p', { class: 'hist-line' }, h('b', {}, `${l.speaker}: `), richText(l.text)), l.reply ? h('p', { class: 'hist-reply' }, `${this.game.state.pilot.name}: ${plainText(l.reply)}`) : null].filter((n): n is HTMLParagraphElement => n !== null)));
    } else if (this.dialogueShow === 'translate') {
      aside = h('div', { class: 'dlg-aside scroll', id: 'dialogue-translate' }, h('p', { class: 'note' }, 'Lines are shown as your translator renders them, and it reads alien lines aloud in its own voice (Settings: Voiced lines). Alien phrases you have learned, and where to find more, are in the Codex under Languages (ship menu).'));
    }
    // Reduce motion's speaking marker beside the name (M7-WORLD-SPEAK-01): static, shown while the line is said.
    const marker = h('span', { class: 'dlg-speaking', 'aria-hidden': 'true', title: 'Speaking', hidden: true }, h('span', { class: 'dlg-speaking-bars' }));
    const head = h(
      'header',
      { class: 'fr-head' },
      h('div', { class: 'fr-title' }, ico('talk'), h('h2', {}, view.speaker), marker),
      h('div', { class: 'fr-space' }),
      h('button', { type: 'button', class: 'fr-icon', id: 'btn-translate', 'aria-pressed': String(this.dialogueShow === 'translate'), 'aria-label': 'Translate', title: 'Translate', click: () => toggle('translate') }, ico('language', 24)),
      h('button', { type: 'button', class: 'fr-icon', id: 'btn-history', 'aria-pressed': String(this.dialogueShow === 'history'), 'aria-label': 'History of this conversation', title: 'History', click: () => toggle('history') }, ico('comms', 24)),
    );
    const art = this.portraits.art(view.speaker, view.expression);
    const pic = portraitFull(this.portraits, view.speaker, view.expression);
    const sheet = h(
      'section',
      { class: 'frame dialogue-frame', 'aria-label': `Conversation with ${view.speaker}`, 'data-line': view.node },
      head,
      h('div', { class: 'fr-body' }, h('div', { class: 'speaker' }, h('div', { class: 'dlg-pic' }, pic), h('div', { class: 'lines scroll' }, aside, speech, choices))),
    );
    this.speech.attach(art ? pic : null, art, view.speaker, marker);
    return sheet;
  }
}

