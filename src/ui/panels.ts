import type { Game } from '../application/game.ts';
import { selectLessonLog, type CoachContext } from '../application/coach.ts';
import { replayBlocker } from '../domain/tutorial.ts';
import { selectExpeditions, type YardView } from '../application/selectors.ts';
import { selectCodex, selectColonies, selectColony, selectContracts, selectDialogue, selectHangar, selectHud, selectJournal, selectStandings, selectSupplies, selectTrade, selectTransmissionLog, selectTransmissionReplay, selectWorkshop, type AdviceTarget, type ColonyFlowView, type ContractView, type FleetShipView } from '../application/selectors.ts';
import { HULL_ROLES, type HullRole } from '../domain/content-types.ts';
import { courseBlocker, courseWaypoint, selectReachMap, selectSectorMap, selectSystemMap, type Course } from '../application/navigation.ts';
import { el, h } from './dom.ts';
import { drawReach, drawSector, drawSystem, ROCK_COLOUR } from './map-draw.ts';
import { portraitFull, portraitSmall, type PortraitBook } from './portraits.ts';

export interface NavActions {
  readonly course: () => Course | null;
  readonly setCourse: (course: Course | null) => void;
}

export interface SoundSettings {
  readonly music: number;
  readonly effects: number;
  readonly ambience: number;
  readonly dialogue: number;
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
  /** Hints (a device setting): PIP's coaching and lessons; off keeps the plain objective strip. */
  readonly hints: () => boolean;
  readonly toggleHints: () => void;
  readonly newGame: () => void;
  /** Back to the title screen (saves first); null where there is no title (automated runs). */
  readonly toTitle: (() => void) | null;
  readonly saveStatus: () => string;
  /** The flight HUD's message log, newest first: every toast in full (M5-HUD-01). */
  readonly messages: () => readonly { readonly text: string; readonly at: number }[];
  readonly onClose: () => void;
}

/** One key per colony row the bottleneck advice can point at. */
const focusKey = (t: AdviceTarget): string => `${t.kind}:${t.kind === 'build' || t.kind === 'drone-offer' ? t.def : t.kind === 'storage' ? t.resource : t.id}`;

/** 'union-works' -> 'Union Works' */
const maker = (id: string): string => id.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

type MapTab = 'sector' | 'system' | 'reach';
type StationTab = 'trade' | 'workshop' | 'hangar' | 'contracts' | 'expedition';
type Open = { kind: 'map'; tab: MapTab; sector: string; selected: string | null } | { kind: 'colony' } | { kind: 'none' } | { kind: 'station'; tab: StationTab } | { kind: 'dialogue' } | { kind: 'menu'; confirmNew: boolean; standing?: boolean; codex?: boolean; sound?: boolean; journal?: boolean; transmission?: string; lessons?: boolean; messages?: boolean };

/**
 * Modal DOM panels. Every button dispatches a real command through the Game
 * controller and then re-renders from fresh selectors; the panel keeps no
 * copy of prices, stock or stats.
 */
export class Panels {
  /** The parked ship whose job list is open in the Hangar. */
  private jobsFor: string | null = null;
  /** The colony row the bottleneck's "Show" button pointed at; highlighted until the next command. */
  private colonyFocus: string | null = null;
  /** The colony Flow detail is collapsed unless the player opens it. */
  private flowOpen = false;
  /** A shipyard's plan list is folded unless the player opens it. */
  private plansOpen = false;
  /** The Workshop's advanced view stays open across refits once opened. */
  private advancedOpen = false;
  private readonly root = el('panel');
  private readonly game: Game;
  private readonly menu: MenuActions;
  private readonly notify: (text: string) => void;
  private open: Open = { kind: 'none' };
  private pressing = false;
  private hangarFilter: HullRole | 'all' = 'all';
  /** Drawing that needs the panel laid out (map canvases); runs right after the panel is attached. */
  private afterRender: (() => void) | null = null;
  /** Where the journal was scrolled when a transmission was opened from it, to return there. */
  private journalScroll = 0;

  private readonly nav: NavActions;
  private readonly portraits: PortraitBook;

  constructor(game: Game, menu: MenuActions, notify: (text: string) => void, nav: NavActions, portraits: PortraitBook) {
    this.nav = nav;
    this.portraits = portraits;
    this.game = game;
    this.menu = menu;
    this.notify = notify;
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

  get kind(): Open['kind'] {
    return this.open.kind;
  }

  /** What is on screen, for PIP's coaching: which panel, which station tab, which menu page. */
  get coachContext(): Pick<CoachContext, 'panel' | 'stationTab' | 'menuPage'> {
    const o = this.open;
    if (o.kind === 'station') return { panel: 'station', stationTab: o.tab, menuPage: null };
    if (o.kind === 'menu') return { panel: 'menu', stationTab: null, menuPage: o.journal && !o.lessons && o.transmission === undefined ? 'journal' : o.standing ? 'standing' : o.journal || o.codex || o.sound || o.lessons || o.messages || o.confirmNew ? 'other' : 'main' };
    return { panel: o.kind, stationTab: null, menuPage: null };
  }

  /** Make the visible panel match game state (docked -> station, talking -> dialogue). */
  sync(): void {
    const state = this.game.state;
    if (state.dialogue !== null) this.open = { kind: 'dialogue' };
    else if (this.open.kind === 'dialogue') this.open = { kind: 'none' };
    if (this.open.kind === 'colony' && selectColony(this.game.content, state)?.inReach !== true) this.open = { kind: 'none' };
    if (this.open.kind !== 'menu' && this.open.kind !== 'dialogue' && this.open.kind !== 'colony' && this.open.kind !== 'map') {
      if (state.dockedAt !== null) {
        if (this.open.kind !== 'station') this.open = { kind: 'station', tab: 'trade' };
      } else if (this.open.kind === 'station') this.open = { kind: 'none' };
    }
    this.render();
  }

  openMap(tab: MapTab = 'sector'): void {
    this.open = { kind: 'map', tab, sector: this.game.state.sectorId, selected: null };
    this.render();
  }

  openColony(): void {
    this.open = { kind: 'colony' };
    this.colonyFocus = null;
    this.render();
  }

  /** Live panels (colony progress) are redrawn periodically while open. */
  refreshLive(): void {
    // Never swap buttons out from under a finger that is already down.
    // The map pauses the game, so it never needs a live refresh (rebuilding it would flicker).
    if (this.open.kind === 'colony' && !this.pressing) this.render();
  }

  openMenu(): void {
    this.open = { kind: 'menu', confirmNew: false };
    this.render();
  }

  /** The journal straight from the flight HUD's objective chip (the whole objective, every route; M5-HUD-01). */
  openJournal(): void {
    this.open = { kind: 'menu', confirmNew: false, journal: true };
    this.render();
  }

  /** Back behaviour: close the top-most thing. Returns true if something closed. */
  back(): boolean {
    if (this.open.kind === 'colony' || this.open.kind === 'map') {
      // The map pauses the game like the menu does; closing it resumes.
      if (this.open.kind === 'map') this.menu.onClose();
      this.open = { kind: 'none' };
      this.sync();
      return true;
    }
    if (this.open.kind === 'menu' && this.open.journal && this.open.lessons) {
      this.open = { kind: 'menu', confirmNew: false, journal: true };
      this.render();
      return true;
    }
    if (this.open.kind === 'menu' && this.open.journal && this.open.transmission !== undefined) {
      // A replayed transmission is a page of the journal: back returns to the journal.
      this.showTransmission(null);
      return true;
    }
    if (this.open.kind === 'menu') {
      this.open = { kind: 'none' };
      this.menu.onClose();
      this.sync();
      return true;
    }
    return false;
  }

  private run(result: { ok: boolean; detail?: string }): void {
    if (!result.ok && result.detail) this.notify(result.detail);
    this.colonyFocus = null;
    this.sync();
  }

  private render(): void {
    const scroll = this.root.querySelector('.body')?.scrollTop ?? 0;
    this.root.replaceChildren();
    this.root.className = `panel ${this.open.kind}`;
    this.root.hidden = this.open.kind === 'none';
    document.body.dataset['panel'] = this.open.kind;
    if (this.open.kind === 'station') this.root.append(this.station(this.open.tab));
    else if (this.open.kind === 'dialogue') this.root.append(this.dialogue());
    else if (this.open.kind === 'menu') this.root.append(this.open.journal ? (this.open.lessons ? this.lessonsSheet() : this.open.transmission !== undefined ? this.transmissionSheet(this.open.transmission) : this.journalSheet()) : this.open.standing ? this.standingSheet() : this.open.codex ? this.codexSheet() : this.open.sound ? this.soundSheet() : this.open.messages ? this.messagesSheet() : this.menuSheet(this.open.confirmNew));
    else if (this.open.kind === 'colony') this.root.append(this.colony());
    else if (this.open.kind === 'map') this.root.append(this.map(this.open));
    const body = this.root.querySelector('.body');
    if (body) body.scrollTop = scroll;
    const draw = this.afterRender;
    this.afterRender = null;
    draw?.();
  }

  private station(tab: StationTab): HTMLElement {
    const { game } = this;
    const trade = selectTrade(game.content, game.state);
    const contracts = selectContracts(game.content, game.state) !== null;
    const expeditions = selectExpeditions(game.content, game.state).length > 0;
    const setTab = (t: StationTab) => (): void => {
      this.open = { kind: 'station', tab: t };
      this.render();
    };
    const header = h(
      'header',
      {},
      h('h2', {}, trade?.station ?? 'Station'),
      // The tabs and Undock stay together: if the name leaves no room, they move under it as one row (M5-F1).
      h(
        'div',
        { class: 'header-controls' },
        h('div', { class: 'tabs', role: 'tablist' }, h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === 'trade'), id: 'tab-trade', click: setTab('trade') }, 'Trade'), h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === 'workshop'), id: 'tab-workshop', click: setTab('workshop') }, 'Workshop'), h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === 'hangar'), id: 'tab-hangar', click: setTab('hangar') }, 'Hangar'), contracts ? h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === 'contracts'), id: 'tab-contracts', click: setTab('contracts') }, 'Jobs') : null, expeditions ? h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === 'expedition'), id: 'tab-expedition', click: setTab('expedition') }, 'Expedition') : null),
        h('button', { type: 'button', id: 'btn-undock', class: 'primary', click: () => this.run(game.dispatch({ type: 'Undock' })) }, 'Undock'),
      ),
    );
    return h('section', { class: 'sheet', 'aria-label': 'Station' }, header, tab === 'trade' ? this.tradeBody() : tab === 'workshop' ? this.workshopBody() : tab === 'contracts' ? this.contractsBody() : tab === 'expedition' && expeditions ? this.expeditionBody() : this.hangarBody());
  }

  /**
   * The Expedition tab (M4-15b; masterplan 5.1 "prepare by inspecting manifest: fuel, cooling, cargo or allies";
   * 5.2 escorts with escrow): the manifest line by line in words, LAUNCH (refused with the command's own reason),
   * the haul's books and checkpoints, and the escort contracts with their escrow.
   */
  private expeditionBody(): HTMLElement {
    const { game } = this;
    const body = h('div', { class: 'body', id: 'expedition-body' });
    for (const x of selectExpeditions(game.content, game.state)) {
      const head = h(
        'div',
        { class: 'row' },
        h('div', { class: 'grow' }, h('div', {}, x.name.toUpperCase()), h('div', { class: 'sub' }, x.description), h('div', { class: x.status === 'launched' ? 'sub good' : 'sub', 'data-expedition-status': x.id }, x.statusText)),
        x.status === 'offered' ? h('button', { type: 'button', class: 'primary', id: 'btn-launch', disabled: !x.canLaunch, title: x.launchBlocked ?? 'Start the clock', click: () => this.run(game.dispatch({ type: 'LaunchExpedition', expedition: x.id })) }, 'Launch') : null,
      );
      const card = h('div', { class: 'slot', 'data-expedition': x.id }, head);
      if (x.launchBlocked !== null && x.status === 'offered') card.append(h('p', { class: 'note warn', id: 'launch-blocked' }, x.launchBlocked));
      // The manifest: a tick or a cross in words, required lines marked.
      const manifest = h('div', { class: 'offers manifest', 'aria-label': 'Manifest' });
      for (const l of x.manifest) {
        manifest.append(h('div', { class: 'row', 'data-manifest': l.id }, h('div', { class: 'grow' }, h('div', {}, `${l.ok ? 'READY' : l.required ? 'MISSING' : 'ADVISED'} · ${l.text}${l.required ? ' (required)' : ''}`), h('div', { class: l.ok ? 'sub good' : l.required ? 'sub warn' : 'sub' }, l.detail))));
      }
      card.append(h('div', { class: 'sub section' }, 'MANIFEST'), manifest);
      // The haul's books: units or value, and its checkpoints (progress is never lost).
      const hl = x.haul;
      const books = h('div', { class: 'offers', 'aria-label': 'Haul' });
      books.append(h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { id: 'haul-progress' }, `Delivered ${hl.units}/${hl.unitsTarget} units · reference value ${hl.value.toLocaleString('en-US')}/${hl.valueTarget.toLocaleString('en-US')} Cr (either completes it)`), h('div', { class: 'sub' }, `Goods: ${hl.goods}. Sold at ${hl.to}, from your hold, a trade dock or a fleet ship. Units bought back at those stations do not count.`))));
      for (const cp of hl.checkpoints) books.append(h('div', { class: 'row' }, h('div', { class: cp.reached ? 'grow sub good' : 'grow sub' }, `${cp.reached ? 'BANKED' : 'AHEAD'} · ${cp.units} units: ${cp.text}`)));
      card.append(h('div', { class: 'sub section' }, 'THE HAUL'), books);
      // Escorts: escrow paid in now, paid out on arrival, refunded if they are lost or you dismiss them.
      const escorts = h('div', { class: 'offers', 'aria-label': 'Escorts', id: 'escrow' });
      if (x.escort !== null) {
        escorts.append(
          h(
            'div',
            { class: 'row', 'data-escort': 'hired' },
            h('div', { class: 'grow' }, h('div', {}, `${x.escort.name} · under contract`), h('div', { class: 'sub good' }, x.escort.line)),
            h('button', { type: 'button', id: 'btn-dismiss-escort', disabled: x.escort.dismissBlocked !== null, title: x.escort.dismissBlocked ?? 'Every credit still in escrow comes back', click: () => this.run(game.dispatch({ type: 'DismissEscort', expedition: x.id })) }, 'Dismiss · refund'),
          ),
        );
      }
      for (const o of x.offers) {
        escorts.append(
          h(
            'div',
            { class: 'row', 'data-escort-offer': o.id },
            h('div', { class: 'grow' }, h('div', {}, `${o.name} · ${o.ships} ships · ${o.faction}`), h('div', { class: 'sub' }, o.description), h('div', { class: o.blocked ? 'sub warn' : 'sub good' }, o.blocked ?? `Escrow ${o.escrow.toLocaleString('en-US')} Cr (${o.perShip.toLocaleString('en-US')} a ship): paid on arrival, a lost ship's share refunded at once`)),
            h('button', { type: 'button', class: 'primary', disabled: o.blocked !== null, 'data-hire': o.id, click: () => this.run(game.dispatch({ type: 'HireEscort', expedition: x.id, offer: o.id })) }, `Hire · escrow ${o.escrow.toLocaleString('en-US')}`),
          ),
        );
      }
      if (x.escort === null && x.offers.length === 0) escorts.append(h('p', { class: 'note' }, 'No escorts for hire.'));
      card.append(h('div', { class: 'sub section' }, 'ESCORTS AND ESCROW'), escorts);
      body.append(card);
    }
    return body;
  }

  private tradeBody(): HTMLElement {
    const { game } = this;
    const view = selectTrade(game.content, game.state)!;
    const fmt = (n: number): string => n.toLocaleString('en-US');
    const body = h('div', { class: 'body' });
    body.append(
      h(
        'div',
        { class: 'summary' },
        h('span', {}, 'Credits ', h('b', {}, `${fmt(view.credits)} Cr`)),
        h('span', {}, 'Hold ', h('b', {}, `${view.cargoFree} free of ${view.cargoCapacity}`)),
        h('span', {}, 'Sellable cargo ', h('b', {}, `${view.sellEverythingUnits} units`)),
        view.brokerage ? h('span', {}, 'Brokerage ', h('b', {}, view.brokerage.percent)) : null,
      ),
    );
    if (view.brokerage) body.append(h('p', { class: 'note', id: 'trade-brokerage' }, view.brokerage.note));
    // What you have learned about other markets (masterplan 3.1: learn spreads and cargo limits).
    body.append(
      h(
        'p',
        { class: view.bestRun ? 'note good' : 'note', id: 'trade-best-run' },
        view.bestRun ? `Best run you know from here: ${view.bestRun.text}.` : view.stationsKnown === 0 ? 'Dock at other stations to learn their prices: each one you visit is remembered here.' : `No profitable run from here at the prices you remember (${view.stationsKnown} other station${view.stationsKnown === 1 ? '' : 's'} known).`,
      ),
      h(
        'button',
        { type: 'button', id: 'btn-sell-all', class: 'primary', disabled: view.sellEverythingUnits === 0, click: () => this.run(game.dispatch({ type: 'SellAll', quoteVersion: view.quoteVersion })) },
        view.sellEverythingUnits === 0 ? 'Nothing to sell' : `Sell all ore: ${view.sellEverythingUnits} units for ${fmt(view.sellEverythingTotal)} Cr`,
      ),
    );
    for (const row of view.rows) {
      const lines: (HTMLElement | null)[] = [h('div', {}, row.name), h('div', { class: 'sub' }, `Here: pays ${row.unitSell}, asks ${row.unitBuy} · stock ${row.stock} · you hold ${row.held}`)];
      if (row.known) {
        const lanes = row.known.lanes > 0 ? `, ${row.known.lanes} lane${row.known.lanes === 1 ? '' : 's'} away` : '';
        lines.push(h('div', { class: 'sub', 'data-known': row.resource }, `${row.known.station}: paid ${row.known.unitSell}, asked ${row.known.unitBuy} · seen ${row.known.seen}${lanes}`));
      }
      if (row.run) {
        const r = row.run;
        lines.push(h('div', { class: r.profit > 0 ? 'sub good' : 'sub warn', 'data-run': row.resource }, `Full hold of ${r.units}: −${fmt(r.cost)} here, +${fmt(r.sale)} at ${r.station}: ${r.profit >= 0 ? '+' : '−'}${fmt(Math.abs(r.profit))} Cr`));
      }
      body.append(
        h(
          'div',
          { class: 'row trade-row' },
          h('div', { class: 'grow' }, ...lines),
          h('div', { class: 'trade-actions' },
            h(
              'button',
              { type: 'button', disabled: row.held === 0, 'data-sell': row.resource, click: () => this.run(game.dispatch({ type: 'Sell', resource: row.resource, units: row.held, quoteVersion: view.quoteVersion })) },
              row.held === 0 ? 'Sell' : `Sell ${row.held} · +${fmt(row.sellAllTotal)}`,
            ),
            h(
              'button',
              { type: 'button', disabled: row.buyBlocked !== null, title: row.buyBlocked ?? undefined, 'data-buy': row.resource, click: () => this.run(game.dispatch({ type: 'Buy', resource: row.resource, units: row.buyUnits, quoteVersion: view.quoteVersion })) },
              row.buyBlocked ?? `Buy ${row.buyUnits} · −${fmt(row.buyTotal)}`,
            ),
            h(
              'button',
              { type: 'button', disabled: row.fillUnits <= row.buyUnits, 'data-fill': row.resource, title: 'Buy as many as the hold, the stock and your credits allow', click: () => this.run(game.dispatch({ type: 'Buy', resource: row.resource, units: row.fillUnits, quoteVersion: view.quoteVersion })) },
              row.fillUnits <= row.buyUnits ? 'Fill hold' : `Fill ${row.fillUnits} · −${fmt(row.fillTotal)}`,
            ),
          ),
        ),
      );
    }
    body.append(h('p', { class: 'note' }, 'Prices move as a station fills up or runs short; the prices you remember are the ones you saw, and other ships trade there too. Every button shows the exact total before you press it.'));
    return body;
  }

  private workshopBody(): HTMLElement {
    const { game } = this;
    const view = selectWorkshop(game.content, game.state)!;
    const body = h('div', { class: 'body' });
    if (view.priceNote) body.append(h('p', { class: 'note warn', id: 'price-note' }, view.priceNote));
    // Six large stats (masterplan §06.2 basic view), then the advanced view folded away, all from the fit's own stats.
    body.append(
      h('p', { class: 'note' }, 'Credits ', h('b', {}, `${view.credits.toLocaleString('en-US')} Cr`)),
      h('div', { class: 'summary stats6', id: 'ship-stats' }, ...view.basic.map((c) => h('span', {}, `${c.label} `, h('b', {}, c.value), c.note ? h('small', { class: 'sub' }, c.note) : null))),
      h('details', { class: 'advanced', id: 'ship-advanced', open: this.advancedOpen, toggle: (e?: Event) => { this.advancedOpen = (e?.currentTarget as HTMLDetailsElement | undefined)?.open ?? !this.advancedOpen; } }, h('summary', {}, 'Advanced: heat, range, tracking, shields, armour'), h('dl', {}, ...view.advanced.flatMap((r) => [h('dt', {}, r.label), h('dd', {}, r.value)]))),
    );
    if (view.repair) {
      const r = view.repair;
      const label = r.affordableHull === 0 ? 'Cannot afford repairs' : r.affordableHull < r.hullMax - r.hull ? `Repair ${r.affordableHull} of ${r.hullMax - r.hull} · −${r.affordableHull * (r.cost / (r.hullMax - r.hull))}` : `Repair hull · −${r.cost}`;
      body.append(h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 'warn' }, `Hull damaged: ${r.hull}/${r.hullMax}`), h('div', { class: 'sub' }, 'Shields recharge on their own; hull needs the yard.')), h('button', { type: 'button', class: 'primary', id: 'btn-repair', disabled: r.affordableHull === 0, click: () => this.run(game.dispatch({ type: 'Repair' })) }, label)));
    }
    for (const slot of view.slots) {
      const head = h(
        'div',
        { class: 'row' },
        h('div', { class: 'grow' }, h('div', {}, `${slot.type.toUpperCase()} SLOT`), h('div', { class: 'sub' }, slot.fitted ? slot.fitted.name : 'Empty')),
        slot.fitted
          ? h('button', { type: 'button', disabled: slot.removeBlocked !== null, title: slot.removeBlocked ?? undefined, click: () => this.run(game.dispatch({ type: 'Uninstall', slot: slot.slot, expectedFitVersion: view.fitVersion })) }, slot.removeBlocked ? 'Hold too full' : 'Remove')
          : null,
      );
      const offers = h('div', { class: 'offers' });
      if (slot.offers.length === 0) offers.append(h('p', { class: 'note' }, 'Nothing else fits this slot here.'));
      for (const offer of slot.offers) {
        const owned = offer.instance !== null;
        const act = (): void => {
          if (offer.instance !== null) {
            this.run(game.dispatch({ type: 'Install', slot: slot.slot, instance: offer.instance, expectedFitVersion: view.fitVersion }));
            return;
          }
          // Buy, then snap straight onto the chosen slot: one decision, two real commands.
          const bought = game.dispatch({ type: 'BuyModule', module: offer.module.id });
          if (!bought.ok) {
            this.run(bought);
            return;
          }
          const event = bought.value.find((e) => e.type === 'ModuleBought');
          if (event?.type === 'ModuleBought') this.run(game.dispatch({ type: 'Install', slot: slot.slot, instance: event.instance, expectedFitVersion: game.state.fitVersion }));
        };
        offers.append(
          h(
            'div',
            { class: 'row' },
            h('div', { class: 'grow' }, h('div', {}, offer.module.name), h('div', { class: 'sub' }, offer.line), h('div', { class: 'sub' }, offer.effects), h('div', { class: offer.blocked ? 'sub warn' : 'sub good' }, offer.blocked ?? `After fitting: ${offer.delta}`)),
            h('button', { type: 'button', class: 'primary', disabled: offer.blocked !== null, 'data-module': offer.module.id, 'data-slot': slot.slot, click: act }, owned ? 'Fit (owned)' : `Buy & fit · −${offer.price}`),
          ),
        );
      }
      body.append(h('div', { class: 'slot' }, head, offers));
    }
    return body;
  }

  private contractsBody(): HTMLElement {
    const { game } = this;
    const view = selectContracts(game.content, game.state)!;
    const body = h('div', { class: 'body' });
    const card = (c: ContractView, buttons: (HTMLElement | null)[], showProgress: boolean): HTMLElement =>
      h(
        'div',
        { class: 'row', 'data-contract': c.id },
        h(
          'div',
          { class: 'grow' },
          h('div', {}, `${c.title} · ${c.rewardText}`),
          h('div', { class: 'sub' }, c.brief),
          showProgress ? h('div', { class: c.blocked ? 'sub' : 'sub good' }, c.blocked === null ? `${c.progress} · ready to hand in` : `${c.progress} · ${c.blocked}`) : c.blocked ? h('div', { class: 'sub warn' }, c.blocked) : null,
        ),
        ...buttons,
      );
    const yours = h('div', { class: 'slot' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, 'YOUR CONTRACTS'), h('div', { class: 'sub' }, view.accepted.length === 0 ? 'None yet. Take one from the board below; they never expire.' : 'Hand in here when done. Abandoning costs 2 standing with the issuer.'))));
    const yourRows = h('div', { class: 'offers' });
    for (const c of view.accepted) {
      yourRows.append(
        card(c, [
          h('button', { type: 'button', class: 'primary', disabled: c.blocked !== null, 'data-complete': c.id, click: () => this.run(game.dispatch({ type: 'CompleteContract', contract: c.id })) }, `Hand in · +${c.reward.toLocaleString('en-US')}`),
          this.confirmButton('Abandon', 'Confirm abandon', { 'data-abandon': c.id }, () => this.run(game.dispatch({ type: 'AbandonContract', contract: c.id }))),
        ], true),
      );
    }
    yours.append(yourRows);
    const board = h(
      'div',
      { class: 'slot' },
      h(
        'div',
        { class: 'row' },
        h(
          'div',
          { class: 'grow' },
          h('div', {}, `${view.station.toUpperCase()} BOARD`),
          h('div', { class: 'sub' }, `${view.faction}: ${view.band} (${view.standing > 0 ? '+' : ''}${view.standing}). New jobs come in as you take or decline them, and when you come back after a while.`),
          view.refusal ? h('div', { class: 'sub warn' }, view.refusal) : null,
          view.clause ? h('div', { class: view.clause.startsWith('Favour clause') ? 'sub good' : 'sub' }, view.clause) : null,
        ),
        view.amends === null ? null : h('button', { type: 'button', id: 'btn-amends', disabled: view.amends > game.state.credits, click: () => this.run(game.dispatch({ type: 'MakeAmends' })) }, `Make amends · −${view.amends.toLocaleString('en-US')}`),
      ),
    );
    const offers = h('div', { class: 'offers' });
    if (view.offers.length === 0) offers.append(h('div', { class: 'row' }, h('div', { class: 'grow sub' }, 'The board is empty for now. Come back later.')));
    for (const c of view.offers) {
      offers.append(
        card(c, [
          h('button', { type: 'button', class: 'primary', disabled: c.blocked !== null, 'data-accept': c.id, click: () => this.run(game.dispatch({ type: 'AcceptContract', contract: c.id })) }, 'Accept'),
          h('button', { type: 'button', 'data-decline': c.id, click: () => this.run(game.dispatch({ type: 'DeclineContract', contract: c.id })) }, 'Decline'),
        ], false),
      );
    }
    board.append(offers);
    const top: HTMLElement[] = [];
    if (view.hail) {
      const t = view.hail;
      top.push(
        h(
          'div',
          { class: 'slot', id: 'hail' },
          h(
            'div',
            { class: 'row' },
            h(
              'div',
              { class: 'grow' },
              h('div', {}, ...t.tokens.map((tok) => h('span', { class: tok.known ? 'glyphs known' : 'glyphs', title: tok.meaning ?? 'unknown phrase' }, `[${tok.glyphs}] `))),
              h('div', { class: 'sub' }, `“${t.text}”`),
              h('div', { class: 'sub' }, `${t.language.name} · translated at your level: ${t.rank}`),
            ),
          ),
        ),
      );
    }
    if (view.phrasebook) {
      const b = view.phrasebook;
      top.push(h('div', { class: 'slot' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, b.name), h('div', { class: 'sub' }, `Teaches ${b.teaches}`), b.blocked ? h('div', { class: 'sub warn' }, b.blocked) : null), h('button', { type: 'button', id: 'btn-phrasebook', disabled: b.blocked !== null, click: () => this.run(game.dispatch({ type: 'BuyPhrasebook' })) }, `Buy · −${b.price.toLocaleString('en-US')}`))));
    }
    body.append(...top, yours, board);
    return body;
  }

  /** Remote jobs for a parked ship: hire a captain, pick a job (rate, risk and take shown first), or recall it. */
  private fleetRow(ship: string, name: string, f: FleetShipView): HTMLElement {
    const { game } = this;
    const row = h('div', { class: 'row fleet', 'data-fleet': ship });
    if (!f.captain) {
      row.append(h('div', { class: 'grow sub' }, `Hire a captain to send the ${name} on remote jobs (uses ${f.commandCost} command point${f.commandCost === 1 ? '' : 's'}).`), h('button', { type: 'button', 'data-hire': ship, disabled: f.captainFee > game.state.credits, click: () => this.run(game.dispatch({ type: 'HireCaptain', ship })) }, `Hire captain · −${f.captainFee.toLocaleString('en-US')}`));
      return row;
    }
    if (f.status) {
      row.append(h('div', { class: 'grow sub good' }, f.status));
      if (!f.recalled) row.append(h('button', { type: 'button', 'data-recall': ship, click: () => this.run(game.dispatch({ type: 'RecallShip', ship })) }, 'Recall'));
      return row;
    }
    const open = this.jobsFor === ship;
    row.append(h('div', { class: 'grow sub' }, `Captain aboard. ${f.options.filter((o) => o.blocked === null).length} job${f.options.filter((o) => o.blocked === null).length === 1 ? '' : 's'} available.`), h('button', { type: 'button', 'data-jobs': ship, 'aria-expanded': String(open), click: () => { this.jobsFor = open ? null : ship; if (!open) this.afterRender = () => this.root.querySelector('.jobs-list')?.scrollIntoView({ block: 'nearest' }); this.render(); } }, open ? 'Hide jobs' : 'Jobs…'));
    if (!open) return row;
    const list = h('div', { class: 'offers jobs-list' });
    for (const o of f.options.slice(0, 6)) {
      list.append(
        h(
          'div',
          { class: 'row' },
          h('div', { class: 'grow' }, h('div', {}, o.title), h('div', { class: 'sub' }, o.details), h('div', { class: o.risk === 'Safe' ? 'sub good' : 'sub warn' }, o.risk), o.blocked ? h('div', { class: 'sub warn' }, o.blocked) : null),
          h('button', { type: 'button', class: 'primary', disabled: o.blocked !== null, 'data-assign': `${ship}|${JSON.stringify(o.order)}`, click: () => { this.jobsFor = null; this.run(game.dispatch({ type: 'AssignJob', ship, order: o.order })); } }, 'Assign'),
        ),
      );
    }
    if (f.options.length > 6) list.append(h('p', { class: 'note' }, `${f.options.length - 6} more jobs pay less or are not possible yet.`));
    return h('div', {}, row, list);
  }

  /** A button that asks again before doing something that cannot be undone. */
  private confirmButton(label: string, confirm: string, attrs: Record<string, string>, act: () => void): HTMLElement {
    const button = h('button', { type: 'button', ...attrs }, label);
    button.addEventListener('click', () => {
      if (button.dataset['armed'] !== 'yes') {
        button.dataset['armed'] = 'yes';
        button.textContent = confirm;
        button.classList.add('warn');
        return;
      }
      act();
    });
    return button;
  }

  /** Selling a ship cannot be undone, so the broker asks twice. */
  private sellButton(ship: string, offer: number): HTMLElement {
    const price = offer.toLocaleString('en-US');
    return this.confirmButton(`Sell · +${price}`, `Confirm sale · +${price}`, { 'data-sell-ship': ship }, () => this.run(this.game.dispatch({ type: 'SellShip', ship })));
  }

  private hangarBody(): HTMLElement {
    const { game } = this;
    const view = selectHangar(game.content, game.state)!;
    const body = h('div', { class: 'body' });
    if (view.priceNote) body.append(h('p', { class: 'note warn', id: 'price-note' }, view.priceNote));
    const yours = h('div', { class: 'slot' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, 'YOUR SHIPS'), h('div', { class: 'sub' }, `Switch ships here. Each keeps its own fit and damage; modules come from one shared locker. The broker buys parked ships; their modules stay in your locker. Command points for remote jobs: ${view.commandPoints.used}/${view.commandPoints.total} in use.`))));
    const yourRows = h('div', { class: 'offers' });
    for (const o of view.owned) {
      yourRows.append(
        h(
          'div',
          { class: 'row' },
          h('div', { class: 'grow' }, h('div', {}, `${o.name}${o.name === o.hullName ? '' : ` (${o.hullName})`} · ${maker(o.manufacturer)}`), h('div', { class: 'sub' }, o.condition), h('div', { class: 'sub' }, o.summary), o.blocked ? h('div', { class: 'sub warn' }, o.blocked) : null),
          o.active ? h('button', { type: 'button', disabled: true, 'aria-pressed': 'true' }, 'Flying') : h('button', { type: 'button', class: 'primary', disabled: o.blocked !== null, 'data-fly': o.id, click: () => this.run(game.dispatch({ type: 'SwitchShip', ship: o.id })) }, 'Fly this ship'),
          o.brokerOffer === null ? null : this.sellButton(o.id, o.brokerOffer),
        ),
      );
      if (o.fleet) yourRows.append(this.fleetRow(o.id, o.name, o.fleet));
    }
    yours.append(yourRows);
    const sale = h('div', { class: 'slot' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, 'FOR SALE'), h('div', { class: 'sub' }, 'Hulls come empty: fit them from your locker or the Workshop.'))));
    const ROLE_LABEL: Record<HullRole | 'all', string> = { all: 'All', common: 'Common', industrial: 'Industrial', raider: 'Raider', military: 'Military' };
    const chips = h('div', { class: 'jobs', role: 'toolbar', 'aria-label': 'Filter hulls by role' });
    for (const r of ['all', ...HULL_ROLES] as const) {
      const n = r === 'all' ? view.forSale.length : view.forSale.filter((f) => f.role === r).length;
      chips.append(h('button', { type: 'button', 'aria-pressed': String(this.hangarFilter === r), 'data-filter': r, disabled: n === 0, click: () => { this.hangarFilter = r; this.render(); } }, `${ROLE_LABEL[r]} ${n}`));
    }
    sale.append(h('div', { class: 'row' }, chips));
    const saleRows = h('div', { class: 'offers' });
    let lastRole: HullRole | null = null;
    for (const f of view.forSale) {
      if (this.hangarFilter !== 'all' && f.role !== this.hangarFilter) continue;
      if (f.role !== lastRole) {
        saleRows.append(h('div', { class: 'row role-head' }, ROLE_LABEL[f.role].toUpperCase()));
        lastRole = f.role;
      }
      saleRows.append(
        h(
          'div',
          { class: 'row' },
          h('div', { class: 'grow' }, h('div', {}, `${f.name} · ${maker(f.manufacturer)} · ${f.className}`), h('div', { class: 'sub' }, f.description), h('div', { class: 'sub' }, f.summary), h('div', { class: f.blocked ? 'sub warn' : 'sub good' }, f.blocked ?? `${f.price.toLocaleString('en-US')} Cr`)),
          h('button', { type: 'button', class: 'primary', disabled: f.blocked !== null, 'data-buy-hull': f.hull, click: () => this.run(game.dispatch({ type: 'BuyHull', hull: f.hull })) }, f.blocked?.startsWith('Not for sale') || f.blocked?.startsWith('Capture only') ? 'Locked' : `Buy · −${f.price.toLocaleString('en-US')}`),
        ),
      );
    }
    sale.append(saleRows);
    body.append(yours, sale);
    return body;
  }

  private map(open: Extract<Open, { kind: 'map' }>): HTMLElement {
    const { game } = this;
    const state = game.state;
    const course = this.nav.course();
    const setTab = (tab: MapTab, sector = open.sector) => (): void => {
      this.open = { kind: 'map', tab, sector, selected: null };
      this.render();
    };
    const select = (id: string | null): void => {
      this.open = { ...open, selected: id };
      this.render();
    };
    const tabs = h(
      'div',
      { class: 'tabs', role: 'tablist' },
      h('button', { type: 'button', role: 'tab', id: 'map-tab-sector', 'aria-selected': String(open.tab === 'sector'), click: setTab('sector') }, 'Sector'),
      h('button', { type: 'button', role: 'tab', id: 'map-tab-system', 'aria-selected': String(open.tab === 'system'), click: setTab('system') }, 'System'),
      h('button', { type: 'button', role: 'tab', id: 'map-tab-reach', 'aria-selected': String(open.tab === 'reach'), click: setTab('reach') }, 'The Reach'),
    );
    const canvas = h('canvas', { class: 'map-canvas', id: 'map-canvas', 'aria-label': 'Map' });
    const side = h('div', { class: 'map-side' });
    const courseLine = course ? h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 'good' }, `Course: ${course.label}`), h('div', { class: 'sub' }, (() => {
      const wp = courseWaypoint(game.content, state, course);
      // A course no open gate route reaches says why (M4-21): the locked gate's own words.
      return wp ? `${wp.distance.toLocaleString('en-US')} to ${wp.viaGate ? 'the next gate' : 'go'}` : `No route: ${courseBlocker(game.content, state, course.sector) ?? 'no open gate leads there.'}`;
    })())), h('button', { type: 'button', id: 'btn-clear-course', click: () => { this.nav.setCourse(null); this.render(); } }, 'Clear')) : null;
    if (courseLine) side.append(courseLine);

    let title: string;
    if (open.tab === 'sector') {
      const view = selectSectorMap(game.content, state, open.sector);
      title = `${view.name}${view.here ? '' : ' (chart)'}`;
      const wp = course && course.sector === open.sector ? { x: course.x, y: course.y } : null;
      this.afterRender = () => {
        const toWorld = drawSector(canvas, view, { compact: false, waypoint: view.here && course ? (courseWaypoint(game.content, state, course) ?? wp) : wp, selected: open.selected });
        canvas.onclick = (e) => {
          const r = canvas.getBoundingClientRect();
          const p = toWorld(e.clientX - r.left, e.clientY - r.top);
          let best: string | null = null;
          let bestD = Infinity;
          for (const pl of view.places) {
            const d = Math.hypot(pl.x - p.x, pl.y - p.y) - (pl.kind === 'field' ? pl.radius : Math.max(pl.radius, 60));
            if (d < bestD) {
              bestD = d;
              best = pl.id;
            }
          }
          select(bestD < 200 ? best : null);
        };
      };
      // A chart of a sector no open gate route reaches: say why, and offer no course into it (M4-21).
      const blocked = courseBlocker(game.content, state, open.sector);
      if (blocked !== null) side.append(h('p', { class: 'note warn', id: 'course-blocked' }, `No route there: ${blocked}`));
      const places = [...view.places].sort((a, b) => (a.id === open.selected ? -1 : b.id === open.selected ? 1 : 0) || (view.ship ? Math.hypot(a.x - view.ship.x, a.y - view.ship.y) - Math.hypot(b.x - view.ship.x, b.y - view.ship.y) : 0));
      for (const pl of places) {
        const dist = view.ship ? ` · ${Math.round(Math.hypot(pl.x - view.ship.x, pl.y - view.ship.y)).toLocaleString('en-US')}` : '';
        side.append(
          h(
            'div',
            { class: pl.id === open.selected ? 'row selected' : 'row' },
            h('div', { class: 'grow', click: () => select(pl.id) }, h('div', {}, `${pl.name}`), h('div', { class: 'sub' }, `${pl.note}${dist}`)),
            // Far signals are off screen: target them from here to deep scan them.
            view.here && (pl.kind === 'signal' || pl.kind === 'wreck' || pl.kind === 'ruin') ? h('button', { type: 'button', 'data-target': pl.id, click: () => { this.run(game.dispatch({ type: 'SelectTarget', target: pl.id })); this.back(); } }, 'Target') : null,
            h('button', { type: 'button', 'data-course': pl.id, disabled: blocked !== null, click: () => { this.nav.setCourse({ sector: open.sector, x: pl.x, y: pl.y, label: pl.name }); this.notify(`Course set: ${pl.name}`); this.back(); } }, 'Go'),
          ),
        );
      }
      // Legend: which colour is which ore, in words (never colour alone).
      const ores = [...new Set(view.rocks.map((r) => r.resource))].filter((r) => ROCK_COLOUR[r]);
      if (ores.length > 0) side.append(h('p', { class: 'note legend' }, ...ores.flatMap((r) => [h('span', { class: 'swatch', style: `background:${ROCK_COLOUR[r]}` }), `${game.content.resources.get(r)!.name}  `])));
      side.append(h('p', { class: 'note' }, view.uncharted > 0 ? `${view.uncharted} signal${view.uncharted === 1 ? '' : 's'} not yet charted here. Scan to locate them within 1,500, or fly within 600.` : 'Everything here is charted.'));
    } else if (open.tab === 'system') {
      const view = selectSystemMap(game.content, state);
      title = `${view.name} system`;
      this.afterRender = () => {
        const hits = drawSystem(canvas, view, open.selected);
        canvas.onclick = (e) => {
          const r = canvas.getBoundingClientRect();
          const hit = hits.find((x) => Math.hypot(x.x - (e.clientX - r.left), x.y - (e.clientY - r.top)) <= x.r);
          select(hit?.id ?? null);
        };
      };
      const chosen = view.sectors.find((s) => s.id === open.selected) ?? view.sectors.find((s) => s.here)!;
      const blocked = chosen.here ? null : courseBlocker(game.content, state, chosen.id);
      side.append(
        h('p', { class: 'note' }, view.description),
        h('div', { class: 'row selected' }, h('div', { class: 'grow' }, h('div', {}, `${chosen.name}${chosen.here ? ' · you are here' : ''}${chosen.colony ? ' · your colony' : ''}`), h('div', { class: 'sub' }, chosen.description), h('div', { class: 'sub' }, `Resources: ${chosen.resourcesNote}`), h('div', { class: 'sub' }, `Threat: ${chosen.threatNote}`), h('div', { class: 'sub' }, `Landmarks charted: ${chosen.charted} of ${chosen.landmarks}`))),
        h(
          'div',
          { class: 'jobs' },
          h('button', { type: 'button', id: 'btn-view-sector', disabled: !chosen.visited, click: setTab('sector', chosen.id) }, chosen.visited ? 'Open chart' : 'Not charted yet'),
          chosen.here ? null : h('button', { type: 'button', class: 'primary', 'data-course-sector': chosen.id, disabled: blocked !== null, click: () => { const s = game.content.sectors.get(chosen.id)!; this.nav.setCourse({ sector: s.id, x: s.start.x, y: s.start.y, label: s.name }); this.notify(`Course set: ${s.name}`); this.back(); } }, 'Set course'),
        ),
      );
      if (blocked !== null) side.append(h('p', { class: 'note warn', id: 'course-blocked' }, `No route there: ${blocked}`));
      for (const s of view.sectors) {
        if (s.id === chosen.id) continue;
        side.append(h('div', { class: 'row', click: () => select(s.id) }, h('div', { class: 'grow' }, h('div', {}, `${s.name}${s.here ? ' · you are here' : ''}`), h('div', { class: 'sub' }, s.visited ? s.resourcesNote : 'Uncharted'))));
      }
    } else {
      const view = selectReachMap(game.content, state);
      title = 'The Reach';
      this.afterRender = () => {
        const hits = drawReach(canvas, view, open.selected);
        canvas.onclick = (e) => {
          const r = canvas.getBoundingClientRect();
          const hit = hits.find((x) => Math.hypot(x.x - (e.clientX - r.left), x.y - (e.clientY - r.top)) <= x.r);
          select(hit?.id ?? null);
        };
      };
      const chosen = view.systems.find((s) => s.id === open.selected) ?? view.systems.find((s) => s.here)!;
      side.append(
        h('div', { class: 'row selected' }, h('div', { class: 'grow' }, h('div', {}, `${chosen.name}${chosen.here ? ' · you are here' : ''}`), h('div', { class: 'sub' }, chosen.description), h('div', { class: 'sub' }, `Zones: ${chosen.zones.join(', ')}`), h('div', { class: chosen.open ? 'sub good' : 'sub warn' }, chosen.open ? 'Open' : `Opens in chapter ${chosen.chapter} (not in this build)`))),
        h('p', { class: 'note' }, 'Gate lanes between systems open with the campaign. Solid lines are open, dashed are not yet.'),
      );
    }
    return h(
      'section',
      { class: 'sheet map-sheet', 'aria-label': 'Map' },
      h('header', {}, h('h2', {}, title), tabs, h('button', { type: 'button', id: 'btn-map-close', class: 'primary', click: () => this.back() }, 'Close')),
      h('div', { class: 'body map-body' }, canvas, side),
    );
  }

  private colony(): HTMLElement {
    const { game } = this;
    const view = selectColony(game.content, game.state)!;
    const body = h('div', { class: 'body' });
    body.append(
      h(
        'div',
        { class: 'summary', id: 'colony-summary' },
        h('span', {}, 'Power ', h('b', {}, `${view.powerDemand}/${view.powerSupply}`)),
        h('span', {}, 'Storage ', h('b', {}, `${view.storageUsed}/${view.storageCapacity}`)),
        h('span', {}, 'Sockets ', h('b', {}, `${view.buildings.length}/${view.buildings.length + view.freeSockets.length}`)),
        h('span', {}, 'Credits ', h('b', {}, `${game.state.credits.toLocaleString('en-US')} Cr`)),
      ),
    );
    // The real bottleneck and its fix in one line. "Show" only scrolls to the row that fixes it;
    // nothing is bought or changed until the player presses that row's own button.
    const advice = view.advice;
    const target = advice?.target ?? null;
    body.append(
      h(
        'div',
        { class: 'row advice' },
        h('p', { class: advice ? 'note warn grow' : 'note good grow', id: 'colony-bottleneck' }, advice ? `Next: ${advice.text}` : 'Everything is running.'),
        target === null ? null : h('button', { type: 'button', id: 'btn-colony-advice', 'data-advice': focusKey(target), click: () => {
          this.colonyFocus = focusKey(target);
          this.afterRender = () => this.root.querySelector('.focus')?.scrollIntoView({ block: 'center' });
          this.render();
        } }, advice!.targetLabel ?? 'Show'),
      ),
    );
    body.append(this.colonyFlow(view.flow));
    const focus = (key: string): string => (this.colonyFocus === key ? ' focus' : '');

    for (const b of view.buildings) {
      const head = h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, b.name), h('div', { class: b.working ? 'sub good' : 'sub warn', 'data-status': b.id }, b.status)));
      const box = h('div', { class: `slot${focus(`building:${b.id}`)}` }, head);
      if (b.routes.length > 0) {
        // A trade dock: its one standing order, picked from what this colony holds, makes or needs.
        const offers = h('div', { class: 'offers', 'data-routes': b.id });
        if (b.routeNote !== null) offers.append(h('p', { class: 'note' }, b.routeNote));
        for (const r of b.routes) {
          offers.append(
            h(
              'div',
              { class: 'row' },
              h('div', { class: 'grow' }, h('div', { class: 'sub' }, r.label), r.blocked !== null && !r.active ? h('div', { class: 'sub warn' }, r.blocked) : null),
              h('button', { type: 'button', 'aria-pressed': String(r.active), 'data-route': r.order === null ? 'none' : `${r.order.kind}:${r.order.resource}:${r.order.station}`, disabled: r.active || r.blocked !== null, click: () => this.run(game.dispatch({ type: 'SetRoute', building: b.id, order: r.order })) }, r.active ? 'Running' : r.order === null ? 'Stop' : r.order.kind === 'sell' ? 'Sell' : 'Buy'),
            ),
          );
        }
        box.append(offers);
      }
      if (b.yard !== null) box.append(this.yardRows(b.id, b.yard));
      if (b.isMachine) {
        const offers = h('div', { class: 'offers' });
        for (const r of b.recipes) {
          const active = b.recipe === r.id;
          offers.append(
            h(
              'div',
              { class: 'row' },
              h('div', { class: 'grow' }, h('div', { class: 'sub' }, r.label), r.locked !== null && !active ? h('div', { class: 'sub warn', 'data-locked': r.id }, r.locked) : null),
              h('button', { type: 'button', 'aria-pressed': String(active), 'data-recipe': r.id, disabled: r.locked !== null && !active, click: () => this.run(game.dispatch({ type: 'SetRecipe', building: b.id, recipe: active ? null : r.id })) }, active ? 'Stop' : r.locked !== null ? 'Locked' : 'Make'),
            ),
          );
        }
        box.append(offers);
      }
      body.append(box);
    }

    const next = view.freeSockets[0];
    const build = h('div', { class: 'slot' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, 'BUILD'), h('div', { class: 'sub' }, next === undefined ? 'Every socket is in use' : `${view.freeSockets.length} free socket${view.freeSockets.length === 1 ? '' : 's'}`))));
    const options = h('div', { class: 'offers' });
    for (const o of view.buildOptions) {
      options.append(
        h(
          'div',
          { class: `row${focus(`build:${o.def}`)}` },
          h('div', { class: 'grow' }, h('div', {}, o.name), h('div', { class: 'sub' }, o.description), h('div', { class: o.blocked ? 'sub warn' : 'sub good' }, o.blocked ?? o.costText)),
          h('button', { type: 'button', class: 'primary', disabled: o.blocked !== null || next === undefined, 'data-build': o.def, click: () => this.run(game.dispatch({ type: 'Build', def: o.def, socket: next ?? 0 })) }, o.locked ? 'Locked' : o.costText.startsWith('Free') ? 'Place' : 'Build'),
        ),
      );
    }
    build.append(options);
    body.append(build);

    const fleet = h('div', { class: 'slot', id: 'colony-drones' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, 'DRONES'), h('div', { class: 'sub' }, view.droneCapacity === 0 ? 'Build a drone bay to launch drones' : `${view.drones.length}/${view.droneCapacity} cradles in use`))));
    const fleetRows = h('div', { class: 'offers' });
    for (const d of view.drones) {
      const jobs = h('div', { class: 'jobs' });
      for (const job of d.jobs) {
        jobs.append(h('button', { type: 'button', 'aria-pressed': String(job.active), 'data-drone': d.id, 'data-job': job.task === null ? 'none' : `${job.task.kind}:${job.task.resource}`, disabled: job.active, click: () => this.run(game.dispatch({ type: 'AssignDrone', drone: d.id, task: job.task })) }, job.label));
      }
      fleetRows.append(h('div', { class: `row wrap${focus(`drone:${d.id}`)}` }, h('div', { class: 'grow' }, h('div', {}, d.name), h('div', { class: d.working ? 'sub good' : 'sub warn', 'data-drone-status': d.id }, d.status), h('div', { class: 'sub' }, `Carrying: ${d.carrying}`)), jobs));
    }
    for (const o of view.droneOffers) {
      fleetRows.append(
        h(
          'div',
          { class: `row${focus(`drone-offer:${o.def}`)}` },
          h('div', { class: 'grow' }, h('div', {}, o.name), h('div', { class: 'sub' }, o.description), h('div', { class: o.blocked ? 'sub warn' : 'sub good' }, o.blocked ?? `${o.price.toLocaleString('en-US')} Cr`)),
          h('button', { type: 'button', class: 'primary', disabled: o.blocked !== null, 'data-buy-drone': o.def, click: () => this.run(game.dispatch({ type: 'BuyDrone', def: o.def })) }, `Buy · −${o.price.toLocaleString('en-US')}`),
        ),
      );
    }
    fleet.append(fleetRows);
    body.append(fleet);

    const store = h('div', { class: 'slot' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, 'STORAGE'), h('div', { class: 'sub' }, `${view.storageUsed}/${view.storageCapacity} used`)),
      h('button', { type: 'button', class: 'primary', id: 'btn-unload-all', disabled: view.unloadAllUnits === 0, click: () => {
        // One tap, one real transfer per resource, each validated.
        for (const row of selectColony(game.content, game.state)!.storage) {
          const fresh = selectColony(game.content, game.state)!.storage.find((r) => r.resource === row.resource)!;
          if (fresh.canUnload > 0) game.dispatch({ type: 'Transfer', resource: row.resource, units: fresh.canUnload, direction: 'to-colony' });
        }
        this.sync();
      } }, view.unloadAllUnits === 0 ? 'Nothing to unload' : `Unload ${view.unloadAllUnits} from ship`)));
    const rows = h('div', { class: 'offers' });
    if (view.storage.length === 0) rows.append(h('p', { class: 'note' }, 'Empty. Bring ore here to refine it.'));
    for (const row of view.storage) {
      rows.append(
        h(
          'div',
          { class: `row${focus(`storage:${row.resource}`)}` },
          h('div', { class: 'grow' }, h('div', {}, row.name), h('div', { class: 'sub' }, `Colony ${row.inColony} · ship ${row.onShip}`)),
          h('button', { type: 'button', disabled: row.canUnload === 0, 'data-unload': row.resource, click: () => this.run(game.dispatch({ type: 'Transfer', resource: row.resource, units: row.canUnload, direction: 'to-colony' })) }, row.canUnload === 0 ? 'Unload' : `Unload ${row.canUnload}`),
          h('button', { type: 'button', disabled: row.canLoad === 0, 'data-load': row.resource, click: () => this.run(game.dispatch({ type: 'Transfer', resource: row.resource, units: row.canLoad, direction: 'to-ship' })) }, row.canLoad === 0 ? 'Load' : `Load ${row.canLoad}`),
        ),
      );
    }
    store.append(rows);
    body.append(store);

    return h('section', { class: 'sheet', 'aria-label': 'Colony' }, h('header', {}, h('div', { class: 'grow' }, h('h2', {}, view.name), h('div', { class: 'sub', id: 'colony-which' }, `${view.sectorName} · ${view.claims}`)), h('button', { type: 'button', id: 'btn-colony-close', class: 'primary', click: () => this.back() }, 'Leave')), body);
  }

  /**
   * A shipyard's rows (M4-15b; masterplan §8 "shipyard displays exact list"): the queue with each job's state,
   * every build plan with its exact bill and what storage is short of, the damaged ships it could restore, and any
   * vouchers held. Buttons dispatch the commands; disabled ones say why (the command's own rule).
   */
  private yardRows(building: string, yard: YardView): HTMLElement {
    const { game } = this;
    const wrap = h('div', { class: 'offers yard', 'data-yard': building });
    for (const j of yard.jobs) {
      wrap.append(h('div', { class: 'row', 'data-yard-job': j.id }, h('div', { class: 'grow' }, h('div', {}, `${j.label} · ${j.percent}%`), h('div', { class: 'sub' }, j.status)), h('button', { type: 'button', 'data-cancel-job': j.id, click: () => this.run(game.dispatch({ type: 'CancelYardJob', building, job: j.id })) }, 'Cancel · refund')));
    }
    if (yard.vouchers.length > 0) wrap.append(h('p', { class: 'note good' }, `Vouchers held: ${yard.vouchers.join('; ')}. A matching build spends one by itself.`));
    const bill = (p: YardView['plans'][number]): string => `${p.lines.map((l) => `${l.need} ${l.name.toLowerCase()}${l.missing > 0 ? ` (short ${l.missing})` : ''}`).join(', ')} + ${p.credits.toLocaleString('en-US')} Cr · ${p.minutes} active min`;
    // The plan list folds away (the sheet redraws live, so the fold is the panel's own state, not a <details>).
    const ready = yard.plans.filter((p) => p.blocked === null).length;
    const details = h('div', { class: 'plans' }, h('div', { class: 'row' }, h('div', { class: 'grow sub' }, `Build plans: ${ready} ready of ${yard.plans.length} · delivers to ${yard.station}`), h('button', { type: 'button', id: 'btn-yard-plans', 'aria-expanded': String(this.plansOpen), click: () => {
      this.plansOpen = !this.plansOpen;
      this.render();
    } }, this.plansOpen ? 'Hide plans' : 'Show plans')));
    for (const p of this.plansOpen ? yard.plans : []) {
      details.append(
        h(
          'div',
          { class: 'row', 'data-plan': p.plan },
          h('div', { class: 'grow' }, h('div', {}, `${p.name} (${p.hullClass === 'S' ? 'light' : p.hullClass === 'M' ? 'medium' : p.hullClass === 'H' ? 'heavy' : 'capital'})`), h('div', { class: 'sub' }, bill(p)), p.voucher ? h('div', { class: 'sub good' }, `Voucher: ${p.voucher}`) : null, p.blocked ? h('div', { class: 'sub warn' }, p.blocked) : null),
          h('button', { type: 'button', class: 'primary', disabled: p.blocked !== null, 'data-queue-plan': p.plan, click: () => this.run(game.dispatch({ type: 'QueueHull', building, plan: p.plan })) }, 'Queue'),
        ),
      );
    }
    wrap.append(details);
    for (const r of yard.restores) {
      wrap.append(
        h(
          'div',
          { class: 'row', 'data-restore': r.ship },
          h('div', { class: 'grow' }, h('div', {}, `Restore ${r.name}`), h('div', { class: 'sub' }, bill(r)), r.blocked ? h('div', { class: 'sub warn' }, r.blocked) : null),
          h('button', { type: 'button', disabled: r.blocked !== null, 'data-queue-restore': r.ship, click: () => this.run(game.dispatch({ type: 'QueueRestore', building, ship: r.ship })) }, 'Restore'),
        ),
      );
    }
    return wrap;
  }

  /** Optional detail, collapsed by default: per-resource in/out per minute, storage and power, in words and signs. */
  private colonyFlow(flow: ColonyFlowView): HTMLElement {
    const box = h('div', { class: 'slot flow', id: 'colony-flow' });
    const toggle = h('button', { type: 'button', id: 'btn-colony-flow', 'aria-expanded': String(this.flowOpen), click: () => {
      this.flowOpen = !this.flowOpen;
      this.render();
    } }, this.flowOpen ? 'Hide flow' : 'Flow…');
    box.append(h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, 'FLOW PER MINUTE'), h('div', { class: 'sub' }, flow.storage)), toggle));
    if (!this.flowOpen) return box;
    const rows = h('div', { class: 'offers' });
    rows.append(h('div', { class: 'row' }, h('div', { class: 'grow sub' }, flow.power)));
    if (flow.rows.length === 0) rows.append(h('p', { class: 'note' }, 'Nothing moves yet.'));
    for (const r of flow.rows) {
      rows.append(
        h(
          'div',
          { class: 'row', 'data-flow': r.resource },
          h('div', { class: 'grow' }, h('div', {}, `${r.name} · ${r.stored} stored`), h('div', { class: 'sub' }, r.text), r.note ? h('div', { class: 'sub warn' }, r.note) : null),
        ),
      );
    }
    rows.append(h('p', { class: 'note' }, 'Forecast for the next minute from what is running now; drone trips assume the nearest rock.'));
    box.append(rows);
    return box;
  }

  private dialogue(): HTMLElement {
    const { game } = this;
    const view = selectDialogue(game.content, game.state)!;
    const choices = h('div', { class: 'choices' });
    for (const choice of view.choices) {
      // A choice that needs something first stays visible, disabled, with the reason under it (masterplan §06.2: no silent rejection).
      choices.append(
        h(
          'button',
          { type: 'button', 'data-choice': choice.id, disabled: choice.locked !== null, click: () => this.run(game.dispatch({ type: 'ResolveChoice', dialogue: view.dialogue, node: view.node, choice: choice.id })) },
          choice.text,
          choice.locked ? h('span', { class: 'sub warn locked-reason' }, choice.locked) : null,
        ),
      );
    }
    return h(
      'section',
      { class: 'sheet', 'aria-label': `Conversation with ${view.speaker}` },
      h('header', {}, h('h2', {}, view.speaker)),
      h('div', { class: 'body' }, h('div', { class: 'speaker' }, portraitFull(this.portraits, view.speaker, view.expression), h('div', { class: 'lines' }, h('p', { class: 'speech' }, view.text), choices))),
    );
  }

  private menuSheet(confirmNew: boolean): HTMLElement {
    const { game, menu } = this;
    const tutorialDone = game.state.tutorial.step >= game.content.tutorialSteps.length - 1;
    const body = h('div', { class: 'body' });
    // What the flight HUD keeps off the screen (M5-HUD-01): the credits, the hold and the hull in full.
    const hud = selectHud(game.content, game.state);
    body.append(
      h('div', { class: 'summary', id: 'menu-summary' }, h('span', {}, h('b', { class: 'credits' }, `${hud.credits.toLocaleString('en-US')} Cr`)), h('span', {}, 'Cargo ', h('b', {}, `${hud.cargoUsed}/${hud.cargoCapacity}`)), h('span', {}, `${hud.shipName} hull `, h('b', {}, `${hud.hull}/${hud.hullMax}`), ' · shield ', h('b', {}, `${hud.shield}/${hud.shieldMax}`))),
      h('button', { type: 'button', id: 'btn-resume', class: 'primary', click: () => this.back() }, 'Resume'),
      h('button', { type: 'button', id: 'btn-journal', click: () => { this.open = { kind: 'menu', confirmNew: false, journal: true }; this.render(); } }, `Journal${Object.keys(game.state.missions.active).length > 0 ? ` (${Object.keys(game.state.missions.active).length})` : ''}`),
      h('button', { type: 'button', id: 'btn-menu-map', click: () => this.openMap('system') }, 'Map'),
      h('button', { type: 'button', id: 'btn-messages', click: () => { this.open = { kind: 'menu', confirmNew: false, messages: true }; this.render(); } }, `Messages${menu.messages().length > 0 ? ` (${menu.messages().length})` : ''}`),
      h('button', { type: 'button', 'aria-pressed': String(menu.isMirrored()), click: () => { menu.toggleMirror(); this.render(); } }, `Controls: stick on the ${menu.isMirrored() ? 'right' : 'left'}`),
      tutorialDone ? this.replayButton() : h('button', { type: 'button', id: 'btn-skip-tutorial', click: () => { this.run(game.dispatch({ type: 'SkipTutorial' })); this.openMenu(); } }, 'Skip tutorial'),
      h('button', { type: 'button', id: 'btn-hints', 'aria-pressed': String(menu.hints()), click: () => { menu.toggleHints(); this.render(); } }, menu.hints() ? 'Hints: on (PIP points the way)' : 'Hints: off'),
    );
    if (confirmNew) {
      body.append(h('p', { class: 'note warn' }, 'Start over? Your current save will be replaced.'), h('button', { type: 'button', id: 'btn-new-game-confirm', click: () => { menu.newGame(); this.open = { kind: 'none' }; this.menu.onClose(); this.sync(); } }, 'Yes, start a new game'), h('button', { type: 'button', click: () => this.openMenu() }, 'Keep playing'));
    } else {
      body.append(h('button', { type: 'button', id: 'btn-new-game', click: () => { this.open = { kind: 'menu', confirmNew: true }; this.render(); } }, 'New game…'));
    }
    for (const supply of selectSupplies(game.content, game.state)) {
      body.append(h('button', { type: 'button', id: `btn-use-${supply.id.split('.').pop()}`, disabled: supply.reason !== null, title: supply.reason ?? '', click: () => { this.run(game.dispatch({ type: 'UseSupply', supply: supply.id })); this.render(); } }, `Use ${supply.name.toLowerCase()} (${supply.count} left)${supply.reason ? ` · ${supply.reason}` : ` · +${supply.repair} hull`}`));
    }
    body.append(h('button', { type: 'button', id: 'btn-text-size', click: () => { menu.nextTextSize(); this.render(); } }, `Text size: ${menu.textSize()}`));
    body.append(h('button', { type: 'button', id: 'btn-motion', 'aria-pressed': String(menu.reducedMotion()), click: () => { menu.toggleReducedMotion(); this.render(); } }, menu.reducedMotion() ? 'Reduce motion: on (no shake or flashes)' : 'Reduce motion: off'));
    body.append(h('button', { type: 'button', id: 'btn-sound', click: () => { this.open = { kind: 'menu', confirmNew: false, sound: true }; this.render(); } }, menu.sound().muted ? 'Sound: muted' : 'Sound'));
    body.append(h('button', { type: 'button', id: 'btn-codex', click: () => { this.open = { kind: 'menu', confirmNew: false, codex: true }; this.render(); } }, 'Codex: languages'));
    body.append(h('button', { type: 'button', id: 'btn-standing', click: () => { this.open = { kind: 'menu', confirmNew: false, standing: true }; this.render(); } }, 'Standing with factions'));
    if (menu.toTitle) body.append(h('button', { type: 'button', id: 'btn-title', click: () => { this.open = { kind: 'none' }; this.menu.onClose(); this.sync(); menu.toTitle?.(); } }, 'Title screen'));
    body.append(h('p', { class: 'note', id: 'save-status' }, menu.saveStatus()));
    return h('section', { class: 'sheet', 'aria-label': 'Menu' }, h('header', {}, h('h2', {}, 'Paused')), body);
  }

  /** Replay the onboarding's coaching (nothing is reset or granted), or end a replay in progress. */
  private replayButton(): HTMLElement {
    const { game } = this;
    if (game.state.tutorial.replay !== null) {
      return h('button', { type: 'button', id: 'btn-replay-tutorial', click: () => { this.run(game.dispatch({ type: 'EndTutorialReplay' })); this.render(); } }, 'End tutorial replay');
    }
    const blocker = replayBlocker(game.content, game.state);
    return h(
      'button',
      { type: 'button', id: 'btn-replay-tutorial', disabled: blocker !== null, title: blocker ?? '', click: () => {
        const r = game.dispatch({ type: 'ReplayTutorial' });
        if (!r.ok) {
          this.run(r);
          return;
        }
        // The replay happens in flight: close the menu.
        this.open = { kind: 'none' };
        this.menu.onClose();
        this.sync();
      } },
      blocker === null ? 'Replay tutorial (progress kept)' : `Replay tutorial · ${blocker}`,
    );
  }

  /** Every lesson learned so far, to read again, and the onboarding's basics (masterplan §06.1 Journal: hints). */
  private lessonsSheet(): HTMLElement {
    const { game, menu } = this;
    const view = selectLessonLog(game.content, game.state, menu.isMirrored());
    const item = (id: string, text: string, detail: string | null): HTMLElement =>
      detail === null
        ? h('div', { class: 'row lesson', 'data-lesson': id }, h('div', { class: 'grow' }, text))
        : h('details', { class: 'lesson', 'data-lesson': id }, h('summary', {}, text), h('p', { class: 'note' }, detail));
    const body = h('div', { class: 'body' });
    body.append(h('div', { class: 'role-head' }, 'THE BASICS'));
    const basics = h('div', { class: 'offers' });
    for (const b of view.basics) basics.append(item(`basics.${b.id}`, b.text, b.detail));
    body.append(basics);
    if (view.onboardingDone) body.append(h('div', { class: 'row' }, h('div', { class: 'grow sub' }, view.replaying ? 'A replay is running: PIP is coaching the basics again.' : 'PIP can coach the basics again; nothing you have is reset.'), this.replayButton()));
    body.append(h('div', { class: 'role-head' }, `LEARNED (${view.learned.length})`));
    const learned = h('div', { class: 'offers' });
    if (view.learned.length === 0) learned.append(h('p', { class: 'note' }, 'Nothing yet. PIP explains one new thing at a time, the first time it matters.'));
    for (const l of view.learned) learned.append(item(l.id, l.text, l.detail));
    body.append(learned);
    if (view.ahead > 0) body.append(h('p', { class: 'note' }, `${view.ahead} more come up as you play${menu.hints() ? '' : ' (hints are off: turn them on in the menu)'}.`));
    return h('section', { class: 'sheet', 'aria-label': 'Lessons' }, h('header', {}, h('h2', {}, 'Lessons'), h('button', { type: 'button', id: 'btn-lessons-back', click: () => this.back() }, 'Back')), body);
  }

  /** Every claim with its state and bottleneck (read-only; orders are given at the rock), and the licence count. */
  private coloniesList(): HTMLElement {
    const { game } = this;
    const view = selectColonies(game.content, game.state);
    const box = h('div', { id: 'journal-colonies' }, h('div', { class: 'role-head' }, `COLONIES · ${view.claims}`));
    if (view.colonies.length === 0) box.append(h('p', { class: 'note' }, 'No claim yet. A claim site on the map can be claimed with a deed.'));
    for (const c of view.colonies) {
      box.append(
        h(
          'div',
          { class: 'row', 'data-colony': c.site },
          h('div', { class: 'grow' }, h('div', {}, `${c.name} · ${c.sectorName}${c.inReach ? ' · in reach' : c.here ? ' · this sector' : ''}`), h('div', { class: 'sub' }, c.status), h('div', { class: c.ok ? 'sub good' : 'sub warn' }, c.advice)),
          h('button', { type: 'button', 'data-colony-map': c.site, click: () => { this.open = { kind: 'map', tab: 'sector', sector: c.sector, selected: c.site }; this.render(); } }, 'Map'),
        ),
      );
    }
    if (view.note !== null) box.append(h('p', { class: 'note' }, view.note));
    return box;
  }

  /** The journal (masterplan §06.1): pin the next objective; what each job pays; what is done. */
  private journalSheet(): HTMLElement {
    const { game } = this;
    const view = selectJournal(game.content, game.state);
    const body = h('div', { class: 'body' });
    if (view.comms > 0) body.append(h('p', { class: 'note good' }, `${view.comms} transmission${view.comms === 1 ? '' : 's'} waiting: tap COMMS on the flight screen.`));
    if (view.active.length === 0) body.append(h('p', { class: 'note' }, 'No jobs in the journal. Station boards always have work.'));
    for (const m of view.active) {
      const objectives = h('div', { class: 'offers' });
      let route: string | null = null;
      for (const o of m.objectives) {
        // Alternative routes get a heading each: any one of them completes this part of the job.
        if (o.route !== null && o.route !== route) objectives.append(h('div', { class: 'role-head', 'data-route': o.route }, route === null ? `EITHER · ${o.route}` : `OR · ${o.route}`));
        route = o.route;
        objectives.append(h('div', { class: `row objective${o.done ? ' done' : ''}`, 'data-objective': o.id }, h('span', { class: o.done ? 'good' : 'sub', 'aria-hidden': 'true' }, o.done ? '✓' : o.optional ? '○' : '•'), h('div', { class: 'grow' }, h('div', { class: o.done ? 'sub good' : '' }, o.text, o.done ? h('span', { class: 'sr-only' }, ' (done)') : null), o.optional ? h('div', { class: 'sub' }, 'Optional') : null)));
      }
      body.append(
        h(
          'div',
          { class: 'slot', 'data-mission': m.id },
          h(
            'div',
            { class: 'row' },
            h('div', { class: 'grow' }, h('div', {}, `${m.code} ${m.title}${m.pinned ? ' · pinned' : ''}`), h('div', { class: 'sub' }, `From ${m.giver} · ${m.part}: ${m.stage}`)),
            h('button', { type: 'button', 'data-pin': m.id, 'aria-pressed': String(m.pinned), click: () => { this.run(game.dispatch({ type: 'PinMission', mission: m.pinned ? null : m.id })); this.render(); } }, m.pinned ? 'Unpin' : 'Pin'),
          ),
          h('div', { class: 'row wrap' }, h('div', { class: 'grow sub' }, m.summary)),
          objectives,
          h('div', { class: 'row' }, h('div', { class: 'grow sub' }, `Reward: ${m.reward} · about ${m.minutes}`)),
        ),
      );
    }
    if (view.completed.length > 0) {
      const done = h('div', { class: 'offers' });
      for (const c of view.completed) done.append(h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 'good' }, `${c.code} ${c.title} · done`), h('div', { class: 'sub' }, c.reward))));
      body.append(h('div', { class: 'role-head' }, 'COMPLETED'), done);
    }
    const heard = selectTransmissionLog(game.content, game.state);
    if (heard.length > 0) {
      const log = h('div', { class: 'offers' });
      for (const t of heard) {
        log.append(
          h(
            'div',
            { class: 'row', 'data-transmission-log': t.id },
            portraitSmall(this.portraits, t.speaker, null, ''),
            h('div', { class: 'grow' }, h('div', {}, t.speaker), h('div', { class: 'sub' }, t.firstLine)),
            h('button', { type: 'button', 'data-replay': t.id, 'aria-label': `Read the transmission from ${t.speaker} again`, click: () => this.showTransmission(t.id) }, 'Read'),
          ),
        );
      }
      body.append(h('div', { class: 'role-head' }, 'TRANSMISSIONS'), log);
    }
    body.append(this.coloniesList());
    const learnedCount = game.state.tutorial.lessons.length;
    body.append(h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, 'LESSONS'), h('div', { class: 'sub' }, `PIP's tips, to read again${learnedCount > 0 ? ` (${learnedCount} learned)` : ''}.`)), h('button', { type: 'button', id: 'btn-lessons', click: () => { this.open = { kind: 'menu', confirmNew: false, journal: true, lessons: true }; this.render(); } }, 'Lessons…')));
    return h('section', { class: 'sheet', 'aria-label': 'Journal' }, h('header', {}, h('h2', {}, 'Journal'), h('button', { type: 'button', id: 'btn-journal-back', click: () => this.openMenu() }, 'Back')), body);
  }

  /** Open a heard transmission from the journal at its first line, or (null) return to the journal where it was left. */
  private showTransmission(id: string | null): void {
    const body = this.root.querySelector('.body');
    if (id !== null && body) this.journalScroll = body.scrollTop;
    this.open = id === null ? { kind: 'menu', confirmNew: false, journal: true } : { kind: 'menu', confirmNew: false, journal: true, transmission: id };
    this.render();
    const next = this.root.querySelector('.body');
    if (next) next.scrollTop = id === null ? this.journalScroll : 0;
  }

  /** A heard transmission, read again (masterplan §06.1 Dialogue: replay). Text only: no choices, so nothing is paid or changed. */
  private transmissionSheet(id: string): HTMLElement {
    const { game } = this;
    const view = selectTransmissionReplay(game.content, game.state, id);
    const backButton = h('button', { type: 'button', id: 'btn-transmission-back', click: () => this.showTransmission(null) }, 'Back');
    if (view === null) return h('section', { class: 'sheet', 'aria-label': 'Transmission' }, h('header', {}, h('h2', {}, 'Transmission'), backButton), h('div', { class: 'body' }, h('p', { class: 'note' }, 'Not heard yet.')));
    const body = h('div', { class: 'body' }, h('p', { class: 'note' }, 'Recorded transmission. Reading it again changes nothing.'));
    for (const line of view.lines) {
      body.append(h('div', { class: 'speaker replay-line' }, portraitSmall(this.portraits, line.speaker, line.expression, ''), h('p', { class: 'speech' }, h('span', { class: 'sub' }, `${line.speaker}: `), line.text)));
      if (line.reply !== null) body.append(h('p', { class: 'sub replay-reply' }, `You: ${line.reply}`));
    }
    return h('section', { class: 'sheet', 'aria-label': `Transmission from ${view.speaker}` }, h('header', {}, h('h2', {}, `Transmission: ${view.speaker}`), backButton), body);
  }

  /** Separate sliders for music, effects, ambience and dialogue chirps, and mute (masterplan §11). */
  private soundSheet(): HTMLElement {
    const { menu } = this;
    const s = menu.sound();
    const slider = (key: 'music' | 'effects' | 'ambience' | 'dialogue', label: string): HTMLElement => {
      const input = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(s[key] * 100)), id: `vol-${key}`, 'aria-label': `${label} volume` }) as HTMLInputElement;
      const value = h('span', { class: 'sub' }, `${Math.round(s[key] * 100)}%`);
      input.addEventListener('input', () => {
        menu.setSound({ ...menu.sound(), [key]: Number(input.value) / 100 });
        value.textContent = `${input.value}%`;
      });
      return h('div', { class: 'row volume' }, h('label', { class: 'grow', for: `vol-${key}` }, label), input, value);
    };
    const body = h(
      'div',
      { class: 'body' },
      h('button', { type: 'button', id: 'btn-mute', 'aria-pressed': String(s.muted), click: () => { menu.setSound({ ...menu.sound(), muted: !menu.sound().muted }); this.render(); } }, s.muted ? 'Sound is off: tap to turn on' : 'Mute all sound'),
      h('div', { class: 'slot' }, slider('music', 'Music'), slider('effects', 'Effects'), slider('ambience', 'Ambience'), slider('dialogue', 'Alien chatter')),
      h('p', { class: 'note' }, 'Prototype sound: synthesised in the game while the final score and effects are made. Sound starts after your first tap and pauses when the app is in the background.'),
    );
    return h('section', { class: 'sheet', 'aria-label': 'Sound' }, h('header', {}, h('h2', {}, 'Sound'), h('button', { type: 'button', id: 'btn-sound-back', click: () => this.openMenu() }, 'Back')), body);
  }

  /** Every message the flight HUD showed this session, in full (its toasts show a few words; M5-HUD-01). */
  private messagesSheet(): HTMLElement {
    const list = this.menu.messages();
    const body = h('div', { class: 'body' }, list.length === 0 ? h('p', { class: 'note' }, 'Nothing yet this session.') : null);
    for (const m of list) body.append(h('div', { class: 'row message' }, h('span', { class: 'sub' }, new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })), h('div', { class: 'grow' }, m.text)));
    return h('section', { class: 'sheet', 'aria-label': 'Messages' }, h('header', {}, h('h2', {}, 'Messages'), h('button', { type: 'button', id: 'btn-messages-back', click: () => this.openMenu() }, 'Back')), body);
  }

  private codexSheet(): HTMLElement {
    const { game } = this;
    const body = h('div', { class: 'body' }, h('p', { class: 'note' }, 'Phrases come from friendly speakers, primers, radio chatter, logs and recordings, and the jobs you finish. Each phrase is learned once; fluency adds meaning and favours, and nothing you need is ever locked behind a language.'));
    for (const lang of selectCodex(game.content, game.state)) {
      const rows = h('div', { class: 'offers' });
      if (!lang.known) {
        for (const p of lang.phrases) {
          rows.append(
            h(
              'div',
              { class: 'row', 'data-phrase': `${lang.id}/${p.id}` },
              h('div', { class: 'grow' }, p.glyphs ? h('div', {}, h('span', { class: 'glyphs' }, `[${p.glyphs}]`), ` · ${p.category}`) : h('div', { class: 'sub' }, `[ ? ] · ${p.category}`), p.meaning ? h('div', { class: 'sub good' }, p.meaning) : h('div', { class: 'sub' }, `Where to look: ${p.hint}`)),
            ),
          );
        }
      }
      body.append(
        h(
          'div',
          { class: 'slot', 'data-language': lang.id },
          h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, `${lang.name} · ${lang.rank}${lang.known ? '' : ` (${lang.learned}/${lang.total})`}`), h('div', { class: 'sub' }, `${lang.speakers}. ${lang.style}`), lang.next ? h('div', { class: 'sub' }, lang.next) : null)),
          lang.known ? null : rows,
        ),
      );
    }
    return h('section', { class: 'sheet', 'aria-label': 'Codex' }, h('header', {}, h('h2', {}, 'Codex'), h('button', { type: 'button', id: 'btn-codex-back', click: () => this.openMenu() }, 'Back')), body);
  }

  private standingSheet(): HTMLElement {
    const { game } = this;
    const rows = h('div', { class: 'offers' });
    for (const f of selectStandings(game.content, game.state)) {
      rows.append(
        h(
          'div',
          { class: 'row', 'data-faction': f.faction },
          h(
            'div',
            { class: 'grow' },
            h('div', {}, `${f.name} · ${f.bandName} (${f.standing > 0 ? '+' : ''}${f.standing})`),
            h('div', { class: 'sub' }, f.agenda),
            ...f.effects.map((e) => h('div', { class: f.band === 'hostile' || f.band === 'restricted' ? 'sub warn' : f.band === 'neutral' ? 'sub' : 'sub good' }, e)),
            f.next ? h('div', { class: 'sub' }, f.next) : null,
          ),
        ),
      );
    }
    const body = h('div', { class: 'body' }, h('p', { class: 'note' }, 'Standing runs from -100 to +100. Jobs raise it; raiding and taking ships lower it with their owners. A station always accepts restitution.'), h('div', { class: 'slot' }, rows));
    return h('section', { class: 'sheet', 'aria-label': 'Standing' }, h('header', {}, h('h2', {}, 'Standing'), h('button', { type: 'button', id: 'btn-standing-back', click: () => this.openMenu() }, 'Back')), body);
  }
}
