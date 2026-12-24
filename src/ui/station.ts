import { resourceIcon } from '../application/menu-views.ts';
import { CRADLE_WORDS, rockSaleView } from '../application/cradle-hud.ts';
import { selectSectorMap } from '../application/navigation.ts';
import { selectCargo } from '../application/menu-views.ts';
import { selectContracts, selectExpeditions, selectHangar, selectSanctum, selectTrade, selectWorkshop, type ContractView, type LockedSpotView, type ModuleOffer, type SlotView, type StatCell, type TradeRow } from '../application/selectors.ts';
import { HULL_ROLES, type HullRole } from '../domain/content-types.ts';
import type { FireMode } from '../domain/fire-modes.ts';
import { FIRE_MODE_WORDS } from '../application/aim-views.ts';
import { contactReadings } from '../domain/species.ts';
import { h } from './dom.ts';
import { fleetBlock, shipCallout, spritePicture } from './hub.ts';
import { hullMonitorName } from './monitor.ts';
import type { PanelHost } from './panels.ts';
import { glyphText, itemPicture } from './art-pictures.ts';
import { selectSim, selectSimCard, SIM_PIP, SIM_WORDS, type SimPanelView } from '../application/sim-view.ts';
import { PORT_BOARD_WORDS, type ChatterLevel, type PortBoardView } from '../application/ambience.ts';
import { pipClipFor, pipLines, pipVoiceBook } from '../application/pip-voice.ts';
import type { SimResult, TrialFit } from '../domain/sim.ts';
import { portraitFull, portraitSmall } from './portraits.ts';
import { btn, confirmBtn, detailPane, facts, ico, listDetail, listHead, listRow, note, picBox, segmented, twoPane, type Fact, type IconName } from './sheet.ts';
import { markSigil, sigilForModule } from './sigils.ts';
import { acceptStamp, contractRow, SELL_ALL_ROW, sellAllStamp, sellRow, sellStamp } from './stamp-book.ts';
import { electiveBoardPage, flownLivery, historyButton, historyPage, historyShown, liveryBlock, liveryPicture } from './electives.ts';

/**
 * The station screens on the bottom-nav frame (M5-UI-02): Market, Workshop, Hangar, Jobs, Expedition (where
 * offered), Charter (the elective board once the charter is signed, M8-ENDGAME U2; src/ui/electives.ts) and People.
 * Every number is the selectors' (the same quote and fit functions the commands use); every button dispatches a
 * command. The ids and data attributes tools/qa/capture.ts drives are kept on the same actions.
 */

export type StationTab = 'trade' | 'workshop' | 'hangar' | 'contracts' | 'expedition' | 'charter' | 'people';

const fmt = (n: number): string => n.toLocaleString('en-US');

/**
 * Where the detail replaces the list (a narrow screen, or the Largest text size), the stamp lands on the detail's title
 * instead, so it is seen; side by side, the list row carries it alone (M7-PHYS-03-STAMP).
 */
function inkTitle(host: PanelHost, detail: HTMLElement, key: string): void {
  if (twoPane()) return;
  const head = detail.querySelector<HTMLElement>('.dt-head');
  if (head) host.ink(head, key);
}
/** 'union-works' -> 'Union Works' */
const maker = (id: string): string => id.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

export function stationBody(host: PanelHost, tab: StationTab): { body: HTMLElement; chips?: HTMLElement[]; sub?: string | null } {
  switch (tab) {
    case 'trade':
      return marketPage(host);
    case 'workshop': {
      // At a sigil sanctum (M7-SANCTUM-01) this is the Sigils tab: the same Workshop, sigil sockets only.
      const sanctum = selectSanctum(host.game.content, host.game.state);
      return { body: workshopPage(host), sub: sanctum ? `${sanctum.keeper}'s bench · sigils, tuned here` : null };
    }
    case 'hangar':
      return { body: hangarPage(host) };
    case 'contracts':
      return { body: jobsPage(host) };
    case 'expedition':
      return { body: expeditionPage(host) };
    case 'charter':
      return { body: electiveBoardPage(host) };
    case 'people':
      return { body: selectSanctum(host.game.content, host.game.state) ? keeperPage(host) : peoplePage(host) };
  }
}

// ---------- Market ----------

/**
 * Your hold and the station's goods side by side; the focused good's detail has one quote and one action with a
 * quantity (sell one or all; buy five or fill the hold), each the selector's exact total.
 */
function marketPage(host: PanelHost): { body: HTMLElement; chips?: HTMLElement[]; sub?: string | null } {
  const { game } = host;
  // The price history (4.4's reward, M8-ENDGAME U2): the last prices seen at every station, in place of the goods.
  if (host.mem.get('market.view') === 'history' && historyShown(host)) return { body: historyPage(host) };
  const view = selectTrade(game.content, game.state)!;
  const cargo = selectCargo(game.content, game.state);
  const rowOf = (r: string): TradeRow | undefined => view.rows.find((x) => x.resource === r);
  const keys = [...cargo.items.map((i) => `sell:${i.resource}`), ...view.rows.map((r) => `buy:${r.resource}`)];
  const focus = host.pick(keys);
  const hold: HTMLElement[] = [
    listHead(`YOUR HOLD ${cargo.used}/${cargo.capacity}`),
    // Selling stamps the manifest (M7-PHYS-03-STAMP): the same command, the ink only when it went through.
    host.ink(btn(view.sellEverythingUnits === 0 ? 'Nothing to sell' : `Sell all ore: ${view.sellEverythingUnits} for ${fmt(view.sellEverythingTotal)} Cr`, 'credits', () => host.stamp(sellAllStamp(view.quoteVersion)), { id: 'btn-sell-all', class: 'primary wide', disabled: view.sellEverythingUnits === 0 }), SELL_ALL_ROW),
  ];
  // A rock in the jaws (M7-WORLDBREAKER-03): sold whole at this market's own Sell quote, its core's goods to the hold.
  const rock = rockSaleView(game.content, game.state);
  if (rock !== null) {
    hold.unshift(
      listHead(CRADLE_WORDS.jawsHead),
      h('p', { class: 'note', id: 'rock-sale-line' }, rock.line),
      ...(rock.core !== null ? [note(rock.core, 'good', 'rock-sale-core')] : []),
      btn(rock.label, 'credits', () => host.run(game.dispatch({ type: 'SellRock', quoteVersion: rock.quoteVersion })), { id: 'btn-sell-rock', class: 'primary wide', disabled: !rock.enabled, title: rock.blocked ?? '', 'data-rock-sale': String(rock.quoteVersion) }),
      ...(rock.blocked !== null ? [note(rock.blocked, 'warn', 'rock-sale-blocked')] : []),
    );
  }
  if (cargo.items.length === 0) hold.push(note('The hold is empty.'));
  for (const i of cargo.items) {
    const r = rowOf(i.resource);
    hold.push(host.ink(listRow({ key: `sell:${i.resource}`, icon: i.icon as IconName, label: i.name, badge: String(i.units), lock: i.protected, dim: r === undefined, attrs: { 'data-hold': i.resource } }, focus === `sell:${i.resource}`, (k) => host.select(k)), sellRow(i.resource)));
  }
  // A good sold to the last unit leaves its stamped line on the manifest until the page changes (decoration only: not a
  // button, and hidden from screen readers, so the list reads exactly as before; the credits and hold say what changed).
  for (const key of host.stamps.keys()) {
    const resource = key.startsWith('sell:') ? key.slice('sell:'.length) : null;
    if (resource === null || cargo.items.some((i) => i.resource === resource)) continue;
    const name = game.content.resources.get(resource)?.name ?? resource;
    hold.push(host.ink(h('div', { class: 'li dim li-receipt', 'aria-hidden': 'true', 'data-receipt': resource }, ico(resourceIcon(resource) as IconName), h('span', { class: 'grow' }, h('span', { class: 'li-label' }, name))), key));
  }
  const goods: HTMLElement[] = [listHead('FOR SALE')];
  for (const r of view.rows) goods.push(listRow({ key: `buy:${r.resource}`, icon: resourceIcon(r.resource) as IconName, label: r.name, sub: `stock ${r.stock}`, badge: `${fmt(r.unitBuy)} Cr`, attrs: { 'data-goods': r.resource } }, focus === `buy:${r.resource}`, (k) => host.select(k)));
  // What you have learned about other markets (masterplan 3.1: learn spreads and cargo limits), and the fee here.
  if (view.brokerage) goods.push(note(view.brokerage.note, '', 'trade-brokerage'));
  if (historyShown(host)) goods.push(historyButton(host));
  goods.push(h('p', { class: view.bestRun ? 'note good' : 'note', id: 'trade-best-run' }, view.bestRun ? `Best run you know from here: ${view.bestRun.text}.` : view.stationsKnown === 0 ? 'Dock at other stations to learn their prices: each one you visit is remembered here.' : `No profitable run from here at the prices you remember (${view.stationsKnown} other station${view.stationsKnown === 1 ? '' : 's'} known).`));

  let detail: HTMLElement = detailPane({ icon: 'market', title: view.station, text: 'Tap a good in your hold to sell it, or one for sale to buy it.' });
  if (focus !== null) {
    const [side, resource] = focus.split(':') as ['sell' | 'buy', string];
    const r = rowOf(resource);
    const name = game.content.resources.get(resource)!.name;
    const held = game.state.cargo[resource] ?? 0;
    const known: Fact[] = r?.known ? [{ icon: 'station', text: `${r.known.station}: paid ${r.known.unitSell}, asked ${r.known.unitBuy} · seen ${r.known.seen}${r.known.lanes > 0 ? `, ${r.known.lanes} lane${r.known.lanes === 1 ? '' : 's'} away` : ''}`, attrs: { 'data-known': resource } }] : [];
    const run: Fact[] = r?.run ? [{ icon: 'objective', text: `Full hold of ${r.run.units}: −${fmt(r.run.cost)} here, +${fmt(r.run.sale)} at ${r.run.station}: ${r.run.profit >= 0 ? '+' : '−'}${fmt(Math.abs(r.run.profit))} Cr`, tone: r.run.profit > 0 ? 'good' : 'warn', attrs: { 'data-run': resource } }] : [];
    if (side === 'sell') {
      const qty = host.mem.get('market.sell') === 'one' ? 'one' : 'all';
      const body: HTMLElement[] = [];
      let action: HTMLElement | null = null;
      if (!r) body.push(note('Not bought here.', 'warn'));
      else {
        body.push(segmented('Quantity', [{ key: 'one', text: '1', disabled: held < 1, attrs: { 'data-qty': 'one' } }, { key: 'all', text: `All ${held}`, attrs: { 'data-qty': 'all' } }], qty, (k) => { host.mem.set('market.sell', k); host.rerender(); }));
        action =
          qty === 'one'
            ? btn(`Sell 1 · +${fmt(r.unitSell)}`, 'credits', () => host.stamp(sellStamp(resource, 1, view.quoteVersion)), { 'data-sell-one': resource, disabled: held === 0 }, true)
            : btn(held === 0 ? 'Sell' : `Sell ${held} · +${fmt(r.sellAllTotal)}`, 'credits', () => host.stamp(sellStamp(resource, held, view.quoteVersion)), { 'data-sell': resource, disabled: held === 0 }, true);
      }
      const protectedNote = game.content.resources.get(resource)!.protected ? [{ icon: 'lock' as const, text: 'Protected: Sell all never takes it' }] : [];
      detail = detailPane({
        icon: resourceIcon(resource) as IconName,
        picture: itemPicture(host.art, resource, name),
        title: name,
        kind: r ? `You have ${held} · they pay ${fmt(r.unitSell)} Cr each · stock ${r.stock}` : `You have ${held}`,
        body: [...body, facts([...protectedNote, ...known])],
        actions: [action],
      });
      inkTitle(host, detail, sellRow(resource));
    } else if (r) {
      const qty = host.mem.get('market.buy') === 'fill' ? 'fill' : 'batch';
      const action =
        qty === 'fill'
          ? btn(r.fillUnits <= r.buyUnits ? 'Fill hold' : `Fill ${r.fillUnits} · −${fmt(r.fillTotal)}`, 'cargo', () => host.run(game.dispatch({ type: 'Buy', resource, units: r.fillUnits, quoteVersion: view.quoteVersion })), { 'data-fill': resource, disabled: r.fillUnits <= r.buyUnits, title: 'Buy as many as the hold, the stock and your credits allow' }, true)
          : btn(r.buyBlocked ?? `Buy ${r.buyUnits} · −${fmt(r.buyTotal)}`, 'cargo', () => host.run(game.dispatch({ type: 'Buy', resource, units: r.buyUnits, quoteVersion: view.quoteVersion })), { 'data-buy': resource, disabled: r.buyBlocked !== null, title: r.buyBlocked ?? '' }, true);
      detail = detailPane({
        icon: resourceIcon(resource) as IconName,
        picture: itemPicture(host.art, resource, name),
        title: name,
        kind: `They ask ${fmt(r.unitBuy)} Cr each · stock ${r.stock} · you hold ${r.held}`,
        body: [segmented('Quantity', [{ key: 'batch', text: String(r.buyUnits), attrs: { 'data-qty': 'batch' } }, { key: 'fill', text: 'Fill', disabled: r.fillUnits <= r.buyUnits, attrs: { 'data-qty': 'fill' } }], qty, (k) => { host.mem.set('market.buy', k); host.rerender(); }), facts([...known, ...run])],
        actions: [action],
      });
    }
  }
  const body = h('div', { class: `ld market${host.showDetail ? ' show-detail' : ''}` }, h('div', { class: 'ld-list' }, ...hold), h('div', { class: 'ld-list goods' }, ...goods), h('div', { class: 'ld-detail' }, h('button', { type: 'button', class: 'ld-back', click: () => host.toList() }, ico('back'), h('span', {}, 'List')), detail));
  return { body };
}

// ---------- Workshop ----------

/**
 * The six large stats as a compact strip of chips, "Cargo 40", or with a module chosen "Cargo 40→60" (M6-UI-MOBILE-03):
 * the old value, an arrow and the new one, so the change reads in numbers and never by colour alone.
 */
function statsStrip(cells: readonly StatCell[]): HTMLElement {
  return h(
    'div',
    { class: 'stats6 strip', id: 'ship-stats' },
    ...cells.map((c) =>
      h(
        'span',
        { class: c.was === undefined ? '' : `changed${c.trend ? ` ${c.trend}` : ''}`, 'data-stat': c.label },
        h('small', {}, c.label),
        ' ',
        c.was === undefined ? h('b', {}, c.value) : h('b', {}, h('span', { class: 'was' }, c.was), h('i', {}, '→'), h('span', { class: 'now' }, c.value)),
        c.note ? h('small', { class: 'sub' }, ` ${c.note}`) : null,
      ),
    ),
  );
}

/** "hull +10 · speed -5% · power 12/40" as +/− lines with words (never colour alone). */
function deltaLines(delta: string): HTMLElement {
  return h(
    'div',
    { class: 'compare' },
    ...delta.split(' · ').map((part) => {
      const plus = /\+/.test(part);
      const minus = /\s-\d/.test(part);
      return h('div', { class: plus ? 'plus' : minus ? 'minus' : '' }, h('b', {}, plus ? '+' : minus ? '−' : '·'), h('span', {}, part.replace(/\s-(\d)/, ' −$1')));
    }),
  );
}

/**
 * Tap a socket, then a module, see its +/− preview (the selector's dry run with evaluateFit and slotBlocker), then
 * Fit. Undo puts the previous module back (or empties the socket) with the same Install/Uninstall commands; a module
 * bought stays in the locker.
 */
function workshopPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectWorkshop(game.content, game.state)!;
  const hull = game.content.hulls.get(game.state.hullId)!;
  const preferred = host.mem.get('ws.socket');
  const firstEmpty = view.slots.find((s) => s.fitted === null && s.offers.some((o) => o.blocked === null)) ?? view.slots.find((s) => s.fitted === null) ?? view.slots[0];
  // An extra spot not opened yet (M6-HARDPOINTS-02) is a locked socket: tapping it shows the yard fee and Open.
  const locked: LockedSpotView | undefined = view.lockedSpots.find((s) => s.spot === preferred);
  const slot: SlotView | undefined = locked ? undefined : (view.slots.find((s) => s.slot === preferred) ?? firstEmpty);
  const setSocket = (s: string): void => {
    host.mem.set('ws.socket', s);
    host.mem.delete('ws.mode');
    host.setFocus(null);
    host.rerender();
  };
  // The battle sim (M6-SIM-01): at a station that sells hulls, the SIM button swaps the list for the three tiers.
  const sim = selectSim(game.content, game.state, trialOf(host));
  const simMode = sim.here && host.mem.get('ws.mode') === 'sim';
  const sockets = [
    ...view.slots.map((s) => ({ slot: s.slot, type: s.type, label: s.fitted?.name ?? 'empty', selected: !simMode && s.slot === slot?.slot, filled: s.fitted !== null, onClick: () => setSocket(s.slot) })),
    ...view.lockedSpots.map((s) => ({ slot: s.spot, type: 'weapon', label: s.price === null ? SPOT_WORDS.socket : `${SPOT_WORDS.socket}, ${fmt(s.price)} Cr`, selected: !simMode && s.spot === locked?.spot, filled: false, locked: true, onClick: () => setSocket(s.spot) })),
  ];
  // M6-UI-MOBILE-01: the ship fills its column (the largest), its sockets beside it with leaders to their anchors.
  const fig = shipCallout(host, game.state.hullId, Object.values(game.state.fit).map((i) => game.state.modules[i]!), sockets, flownLivery(host));
  const left: (HTMLElement | null)[] = [];
  if (view.priceNote) left.push(note(view.priceNote, 'warn', 'price-note'));
  // A Workshop that no longer sells sigils says where they went (M7-SANCTUM-01: the Freeport's brokers point to the Ninth).
  if (view.sigilPointer) left.push(note(`${view.sigilPointer.speaker}: “${view.sigilPointer.line}”`, '', 'sigil-pointer'));
  if (view.repair) {
    const r = view.repair;
    const label = r.affordableHull === 0 ? 'Cannot afford repairs' : r.affordableHull < r.hullMax - r.hull ? `Repair ${r.affordableHull} of ${r.hullMax - r.hull} · −${r.affordableHull * (r.cost / (r.hullMax - r.hull))}` : `Repair hull · −${r.cost}`;
    left.push(h('div', { class: 'repair' }, h('span', { class: 'warn' }, `Hull ${r.hull}/${r.hullMax}`), btn(label, 'hull', () => host.run(game.dispatch({ type: 'Repair' })), { id: 'btn-repair', disabled: r.affordableHull === 0 }, true)));
  }
  left.push(fig);
  if (sim.here) {
    left.push(btn(SIM_WORDS.button, 'attack', () => openSimList(host), { id: 'btn-sim', class: simMode ? 'on' : '', 'aria-pressed': String(simMode), disabled: sim.blocked !== null, title: sim.blocked ?? 'Battle sim' }));
    if (sim.blocked !== null) left.push(note(sim.blocked, '', 'sim-locked'));
  }
  // The six large stats (masterplan §06.2 basic view). Owner, 2026-12-05: "They just need to be appropriate"; the
  // standing rule (DECISIONS, M6-UI-MOBILE-03): the key stats are on screen without scrolling while shopping, with the
  // chosen module's change on them. With the list beside the ship (every screen 700 px wide and up: phones, tablets and
  // PCs, any text size) they are a strip of six chips across the top of the shop side, over the list and the detail,
  // which the ship's column and the detail's name and button do not give up room for. On a single pane they follow
  // the ship as before. The padlock note and the advanced view (M6-UI-MOBILE-02) stay where they were on phones: the
  // detail, under its button (the list at the Largest text size, where the detail replaces the list).
  const beside = window.innerWidth >= 700;
  const statsAt: 'ship' | 'detail' | 'list' = !beside ? 'ship' : twoPane() ? 'detail' : 'list';
  const stats: HTMLElement[] = [];
  const spotsNote = view.lockedSpots.length > 0 ? note(SPOT_WORDS.figureNote, '', 'ws-spots-note') : null;
  if (spotsNote) stats.push(spotsNote);
  stats.push(h('details', { class: 'advanced', id: 'ship-advanced', open: host.mem.get('ws.advanced') === 'open', toggle: (e?: Event) => { host.mem.set('ws.advanced', (e?.currentTarget as HTMLDetailsElement | undefined)?.open ? 'open' : 'shut'); } }, h('summary', {}, 'Advanced'), h('dl', {}, ...view.advanced.flatMap((r) => [h('dt', {}, r.label), h('dd', {}, r.value)]))));

  const list: HTMLElement[] = [];
  // The offer in the detail, if any: the strip shows the stats with it fitted.
  let chosen: ModuleOffer | null = null;
  let detail: HTMLElement = note('This hull has no sockets.');
  if (simMode) {
    const page = simPage(host, sim);
    list.push(...page.list);
    detail = page.detail;
  } else if (locked) {
    list.push(listHead(`${locked.spot.toUpperCase()} · ${SPOT_WORDS.head}`));
    list.push(listRow({ key: 'open', icon: 'lock', label: locked.place, sub: locked.takes, badge: locked.price === null ? '—' : fmt(locked.price), badgeTone: locked.blocked ? 'warn' : 'gold', dim: locked.blocked !== null, attrs: { 'data-spot-row': locked.spot } }, true, (k) => host.select(k)));
    detail = spotDetail(host, locked);
  } else if (slot) {
    const keys = [...(slot.fitted ? ['fitted'] : []), ...slot.offers.map((o) => o.module.id)];
    const unblocked = slot.offers.find((o) => o.blocked === null);
    const focus = host.focus !== null && keys.includes(host.focus) ? host.focus : (unblocked?.module.id ?? keys[0] ?? null);
    list.push(listHead(`${slot.slot.toUpperCase()} · ${slot.type}${slot.spot ? ` · ${slot.spot}` : ''}`));
    if (slot.fireMode) list.push(fireModeRow(host, slot.slot, slot.fireMode.mode));
    if (slot.fitted) list.push(listRow({ key: 'fitted', icon: 'workshop', label: slot.fitted.name, badge: 'fitted', badgeTone: 'good' }, focus === 'fitted', (k) => host.select(k)));
    if (slot.offers.length === 0) list.push(note('Nothing else fits this socket here.'));
    for (const o of slot.offers) list.push(listRow({ key: o.module.id, icon: o.instance !== null ? 'cargo' : 'credits', label: o.module.name, badge: o.instance !== null ? 'owned' : fmt(o.price), badgeTone: o.blocked ? 'warn' : null, dim: o.blocked !== null, attrs: { 'data-offer': o.module.id, 'data-offer-slot': slot.slot } }, focus === o.module.id, (k) => host.select(k)));
    const undo = host.lastFit && host.lastFit.slot === slot.slot ? undoButton(host, view.fitVersion, host.lastFit) : null;
    const offer = slot.offers.find((o) => o.module.id === focus);
    if (focus === 'fitted' && slot.fitted) {
      detail = detailPane({
        icon: 'workshop',
        title: slot.fitted.name,
        kind: `${slot.slot} socket · fitted`,
        text: slot.fitted.description,
        body: [slot.removeBlocked ? note(slot.removeBlocked, 'warn') : null],
        actions: [btn(slot.removeBlocked ? 'Hold too full' : 'Remove', 'close', () => host.run(game.dispatch({ type: 'Uninstall', slot: slot.slot, expectedFitVersion: view.fitVersion })), { 'data-remove': slot.slot, disabled: slot.removeBlocked !== null, title: slot.removeBlocked ?? '' }), undo],
      });
    } else if (offer) {
      chosen = offer;
      // Beside the strip, the detail lists only the changes the strip does not show (the strip shows the rest).
      detail = offerDetail(host, slot, offer, view.fitVersion, undo, beside);
    } else if (undo) detail = detailPane({ icon: 'workshop', title: 'Fitted', actions: [undo] });
  }
  void hull;
  const strip = statsStrip(chosen?.basic ?? view.basic);
  if (!beside) {
    // Below the ship: the padlock note first (it is about the picture), then the stats and the advanced view.
    left.push(...stats.slice(0, -1), strip, ...stats.slice(-1));
    return h('div', { class: `ld workshop${host.showDetail ? ' show-detail' : ''}` }, h('div', { class: 'ld-list ws-ship' }, ...left), h('div', { class: 'ld-list' }, ...list), h('div', { class: 'ld-detail' }, h('button', { type: 'button', class: 'ld-back', click: () => host.toList() }, ico('back'), h('span', {}, 'List')), detail));
  }
  const rest = h('div', { class: 'ws-stats' }, ...stats);
  return h(
    'div',
    { class: `ld workshop stats-beside${host.showDetail ? ' show-detail' : ''}` },
    h('div', { class: 'ld-list ws-ship' }, ...left),
    h('div', { class: 'ws-strip' }, strip),
    h('div', { class: 'ld-list' }, ...list, statsAt === 'list' ? rest : null),
    h('div', { class: 'ld-detail' }, h('button', { type: 'button', class: 'ld-back', click: () => host.toList() }, ico('back'), h('span', {}, 'List')), detail, statsAt === 'detail' ? rest : null),
  );
}

/**
 * The gun's fire mode toggle (M7-COMBAT-FIREMODES): Auto fires on its own at the target, Manual at the mouse on its
 * button, under Aim per gun. One small two-way switch under the socket's heading, through the SetGunFireMode command.
 */
function fireModeRow(host: PanelHost, slot: string, mode: FireMode): HTMLElement {
  const W = FIRE_MODE_WORDS;
  const pick = (key: string): void => {
    if (key === mode) return;
    host.run(host.game.dispatch({ type: 'SetGunFireMode', slot, mode: key as FireMode }));
  };
  return h(
    'div',
    { class: 'fire-mode-row', 'data-fire-mode': slot },
    h('span', { class: 'fire-mode-name' }, W.label),
    segmented(`${W.label}: ${slot}`, [{ key: 'auto', text: W.auto, attrs: { id: `fire-mode-${slot}-auto` } }, { key: 'manual', text: W.manual, attrs: { id: `fire-mode-${slot}-manual` } }], mode, pick),
    h('p', { class: 'sub fire-mode-line' }, `${mode === 'auto' ? W.autoLine : W.manualLine} ${W.when}`),
  );
}

/**
 * Player-facing words for extra spots (M6-HARDPOINTS-02). Writing pass: narrative/passes/2026-12-05-extra-spots.md
 * (candidate, unvoiced). The fee and what the spot takes come from the selectors.
 */
const SPOT_WORDS = {
  socket: 'locked extra spot',
  head: 'LOCKED SPOT',
  figureNote: 'Padlocks are extra spots. A shipyard opens them for a fee.',
  title: (place: string): string => `Extra spot · ${place}`,
  kind: (price: number | null): string => (price === null ? 'Locked' : `Locked · yard fee ${fmt(price)} Cr`),
  text: (takes: string): string => `The yard cuts a new hardpoint here. It stays with this ship for good and takes ${takes}.`,
  power: 'Whatever you fit here draws power like any other module.',
  open: (price: number): string => `Open · −${fmt(price)}`,
  confirm: (price: number): string => `Pay ${fmt(price)} Cr?`,
} as const;

/** A locked extra spot: what it takes, the fee, and Open with a confirm step (the OpenExtraSpot command, M6-HARDPOINTS-02). */
function spotDetail(host: PanelHost, s: LockedSpotView): HTMLElement {
  const { game } = host;
  const open = (): void => {
    const r = game.dispatch({ type: 'OpenExtraSpot', ship: s.ship, spot: s.spot, expectedFitVersion: s.fitVersion, quotedPrice: s.price ?? -1 });
    host.run(r);
    // The spot is an ordinary socket now: stay on it, ready to fit.
    if (r.ok) host.setFocus(null);
    host.rerender();
  };
  const button = s.price === null ? null : confirmBtn(SPOT_WORDS.open(s.price), SPOT_WORDS.confirm(s.price), { 'data-open-spot': s.spot, title: s.blocked ?? '' }, open, 'workshop');
  if (button && s.blocked !== null) button.disabled = true;
  if (button) button.classList.add('primary');
  return detailPane({
    icon: 'lock',
    title: SPOT_WORDS.title(s.place),
    kind: SPOT_WORDS.kind(s.price),
    text: SPOT_WORDS.text(s.takes),
    body: [h('p', { class: 'dt-text sub' }, SPOT_WORDS.power), s.blocked ? note(s.blocked, 'warn') : null],
    actions: [button],
  });
}

function offerDetail(host: PanelHost, slot: SlotView, offer: ModuleOffer, fitVersion: number, undo: HTMLElement | null, besideStrip: boolean): HTMLElement {
  const owned = offer.instance !== null;
  const before = slot.fitted;
  const act = buyAndFit(host, slot.slot, offer, fitVersion);
  // M6-SIM-01: fly it in the battle sim first, not bought (only where the sim is open, and a fit the ship can fly).
  const sim = selectSim(host.game.content, host.game.state, { [slot.slot]: offer.module.id });
  const tryIt = sim.here && sim.blocked === null && sim.trial?.blocked === null ? btn(SIM_WORDS.tryIt, 'attack', () => pickTrial(host, slot.slot, offer.module.id), { 'data-try': offer.module.id, 'data-slot': slot.slot }) : null;
  return detailPane({
    icon: 'workshop',
    title: offer.module.name,
    kind: `${slot.slot} socket · ${before ? `replaces the ${before.name}` : 'empty now'}${owned ? ' · in your locker' : ` · ${fmt(offer.price)} Cr`}`,
    text: offer.line,
    body: [besideStrip ? (offer.deltaRest === '' ? null : deltaLines(offer.deltaRest)) : deltaLines(offer.delta), h('p', { class: 'dt-text sub' }, offer.effects), offer.blocked ? note(offer.blocked, 'warn') : null],
    actions: [fitButton(btn(owned ? 'Fit (owned)' : `Buy & fit · −${offer.price}`, 'workshop', act, { 'data-module': offer.module.id, 'data-slot': slot.slot, disabled: offer.blocked !== null, title: offer.blocked ?? '' }, true), offer.module), tryIt, undo],
  });
}

/** The Workshop's Buy & fit carries the sigil of the module's job (Magitech R3: a gun's triangle, a cutter's split circle, a ward's hexagon). */
function fitButton(button: HTMLButtonElement, module: ModuleOffer['module']): HTMLButtonElement {
  const sigil = module.effects.sigil;
  markSigil(button, sigilForModule(module.slotType, Object.entries(module.effects).filter(([, v]) => v !== undefined).map(([k]) => k), sigil === undefined ? null : sigil.kind === 'aura' ? 'aura' : sigil.spell.kind));
  return button;
}

/** Buy (unless owned), then snap onto the socket: the Workshop's one decision, two real commands. Shared by the sim's card. */
function buyAndFit(host: PanelHost, slotId: string, offer: ModuleOffer, fitVersion: number): () => void {
  const { game } = host;
  const slot = { slot: slotId };
  return (): void => {
    const previous = game.state.fit[slot.slot] ?? null;
    const remember = (): void => {
      const now = game.state.fit[slot.slot];
      if (now !== undefined && now !== previous) host.lastFit = { slot: slot.slot, previous, fitted: now };
    };
    if (offer.instance !== null) {
      host.run(game.dispatch({ type: 'Install', slot: slot.slot, instance: offer.instance, expectedFitVersion: fitVersion }));
      remember();
      host.rerender();
      return;
    }
    // Buy, then snap straight onto the chosen socket: one decision, two real commands.
    const bought = game.dispatch({ type: 'BuyModule', module: offer.module.id });
    if (!bought.ok) {
      host.run(bought);
      return;
    }
    const event = bought.value.find((e) => e.type === 'ModuleBought');
    if (event?.type === 'ModuleBought') host.run(game.dispatch({ type: 'Install', slot: slot.slot, instance: event.instance, expectedFitVersion: game.state.fitVersion }));
    remember();
    host.rerender();
  };
}

// ---------- Battle sim (M6-SIM-01) ----------

const TRIAL_KEY = 'sim.trial';

/** The trial fit picked in the Workshop (`slot=module`), or none. */
function trialOf(host: PanelHost): TrialFit {
  const raw = host.mem.get(TRIAL_KEY);
  const at = raw?.indexOf('=') ?? -1;
  return raw === undefined || at <= 0 ? {} : { [raw.slice(0, at)]: raw.slice(at + 1) };
}

/** PIP's clip for one of his sim lines (src/application/pip-voice.ts), cached per content. */
const pipBooks = new WeakMap<object, ReturnType<typeof pipVoiceBook>>();
function sayPip(host: PanelHost, text: string): void {
  let book = pipBooks.get(host.game.content);
  if (!book) pipBooks.set(host.game.content, (book = pipVoiceBook(pipLines(host.game.content))));
  const clip = pipClipFor(book, text);
  if (clip !== null) host.menu.speak(clip, []);
}

/** The SIM button: the three tiers in the list (the lesson pointing at it is learned). */
function openSimList(host: PanelHost): void {
  const { game } = host;
  if (!game.state.tutorial.lessons.includes('lesson.sim') && game.content.lessons.some((l) => l.id === 'lesson.sim')) game.dispatch({ type: 'DismissLesson', lesson: 'lesson.sim' });
  host.mem.set('ws.mode', 'sim');
  host.setFocus(null);
  // A new page: its detail starts at the top (a redraw keeps the old scroll, which "Try in sim" leaves far down).
  host.after(() => {
    for (const n of document.querySelectorAll('#panel .ld-detail')) n.scrollTop = 0;
  });
  host.rerender();
}

/** "Try in sim" on a module offer: the sim list with that module as the trial fit, and PIP's note about it. */
function pickTrial(host: PanelHost, slot: string, module: string): void {
  host.mem.set(TRIAL_KEY, `${slot}=${module}`);
  sayPip(host, SIM_PIP.trial);
  openSimList(host);
}

/** The sim's list (the last card, the three tiers) and the focused one's detail. */
function simPage(host: PanelHost, sim: SimPanelView): { list: HTMLElement[]; detail: HTMLElement } {
  const { game } = host;
  const report = game.simReport;
  const keys = [...(report ? ['sim:card'] : []), ...sim.tiers.map((t) => `sim:${t.tier}`)];
  const fallback = sim.tiers.find((t) => t.opponent !== null);
  const focus = host.focus !== null && keys.includes(host.focus) ? host.focus : report ? 'sim:card' : `sim:${fallback?.tier ?? 'basic'}`;
  const list: HTMLElement[] = [listHead(SIM_WORDS.head)];
  if (report) list.push(listRow({ key: 'sim:card', icon: 'journal', label: SIM_WORDS.lastRound, sub: selectSimCard(game.content, game.state, report.result, report.previous).title, attrs: { 'data-sim-card': '' } }, focus === 'sim:card', (k) => host.select(k)));
  for (const t of sim.tiers) list.push(listRow({ key: `sim:${t.tier}`, icon: 'attack', label: t.label, sub: t.sub, dim: t.opponent === null, attrs: { 'data-sim-tier': t.tier } }, focus === `sim:${t.tier}`, (k) => host.select(k)));
  if (focus === 'sim:card' && report) return { list, detail: simCardDetail(host, report.result, report.previous) };
  const tier = sim.tiers.find((t) => `sim:${t.tier}` === focus) ?? sim.tiers[0]!;
  const trial = sim.trial;
  const start = (): void => {
    const r = game.openSim(tier.tier, trialOf(host));
    if (!r.ok) host.notify(r.detail);
  };
  const blocked = sim.blocked ?? (tier.opponent === null ? SIM_WORDS.empty : null) ?? trial?.blocked ?? null;
  const pip = trial ? h('p', { class: 'dt-text sub pip-line' }, h('b', {}, 'PIP '), SIM_PIP.trial) : null;
  const drop = (): void => {
    host.mem.delete(TRIAL_KEY);
    host.rerender();
  };
  return {
    list,
    detail: detailPane({
      icon: 'attack',
      title: tier.opponent === null ? tier.label : `${tier.label}: ${tier.sub}`,
      kind: tier.limit,
      text: tier.text,
      body: [note(trial ? trial.line : SIM_WORDS.asFitted, trial?.blocked ? 'warn' : '', 'sim-fit'), pip, h('p', { class: 'dt-text sub' }, SIM_WORDS.rules), trial?.blocked ? note(trial.blocked, 'warn') : null],
      actions: [btn(SIM_WORDS.start, 'attack', start, { id: 'btn-sim-start', 'data-sim-start': tier.tier, disabled: blocked !== null, title: blocked ?? '' }, true), trial ? btn(SIM_WORDS.dropTrial, 'close', drop, { id: 'btn-sim-drop-trial' }) : null],
    }),
  };
}

/** The card at the end of a round (§10), with Buy & fit for a trial module (the normal quote), Again and Done. */
function simCardDetail(host: PanelHost, result: SimResult, previous: SimResult | null): HTMLElement {
  const { game } = host;
  const card = selectSimCard(game.content, game.state, result, previous);
  const again = (): void => {
    const r = game.openSim(result.opponent.tier, result.trial);
    if (!r.ok) host.notify(r.detail);
  };
  const offer = card.offer;
  const buy = offer ? buyAndFit(host, offer.slot, offer.offer, selectWorkshop(game.content, game.state)!.fitVersion) : null;
  const buyBtn =
    offer && buy
      ? btn(
          offer.offer.instance !== null ? 'Fit (owned)' : `Buy & fit · −${offer.offer.price}`,
          'workshop',
          () => {
            host.mem.delete(TRIAL_KEY);
            buy();
          },
          { id: 'btn-sim-buy', 'data-module': offer.offer.module.id, 'data-slot': offer.slot, disabled: offer.offer.blocked !== null, title: offer.offer.blocked ?? '' },
          true,
        )
      : null;
  const done = (): void => {
    host.mem.delete('ws.mode');
    host.setFocus(null);
    host.rerender();
  };
  return detailPane({
    icon: 'attack',
    title: card.title,
    kind: card.kind,
    body: [
      h('dl', { class: 'sim-card', id: 'sim-card' }, ...card.facts.flatMap((f) => [h('dt', {}, f.label), h('dd', {}, f.value)])),
      card.since ? note(`${SIM_WORDS.since} ${card.since}`, '', 'sim-since') : null,
      offer ? note(SIM_WORDS.trialFlown(offer.offer.module.name, offer.slot), '', 'sim-trial-note') : null,
      offer?.offer.blocked ? note(offer.offer.blocked, 'warn') : null,
    ],
    actions: [buyBtn, btn(SIM_WORDS.again, 'attack', again, { id: 'btn-sim-again' }, offer === null), btn(SIM_WORDS.done, 'back', done, { id: 'btn-sim-done' })],
  });
}

function undoButton(host: PanelHost, fitVersion: number, last: NonNullable<PanelHost['lastFit']>): HTMLElement {
  const { game } = host;
  const prevName = last.previous === null ? null : game.content.modules.get(game.state.modules[last.previous] ?? '')?.name ?? null;
  return btn(prevName ? `Undo · back to ${prevName}` : 'Undo · empty socket', 'back', () => {
    const r = last.previous !== null ? game.dispatch({ type: 'Install', slot: last.slot, instance: last.previous, expectedFitVersion: fitVersion }) : game.dispatch({ type: 'Uninstall', slot: last.slot, expectedFitVersion: fitVersion });
    if (r.ok) host.lastFit = null;
    host.run(r);
  }, { id: 'btn-undo-fit', title: 'Puts the previous fit back; a module you bought stays in your locker' });
}

// ---------- Hangar ----------

function hangarPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectHangar(game.content, game.state)!;
  const filter = (host.mem.get('hangar.filter') as HullRole | 'all' | undefined) ?? 'all';
  const forSale = view.forSale.filter((f) => filter === 'all' || f.role === filter);
  const keys = [...view.owned.map((o) => `own:${o.id}`), ...forSale.map((f) => `hull:${f.hull}`)];
  const focus = host.pick(keys);
  const list: HTMLElement[] = [];
  if (view.priceNote) list.push(note(view.priceNote, 'warn', 'price-note'));
  list.push(listHead(`YOUR SHIPS · COMMAND ${view.commandPoints.used}/${view.commandPoints.total}`));
  for (const o of view.owned) list.push(listRow({ key: `own:${o.id}`, icon: 'ship', label: o.name, sub: o.hullName, badge: o.active ? 'flying' : o.fleet?.status ? 'working' : null, badgeTone: o.active ? 'gold' : null, attrs: { 'data-ship': o.id, ...(o.active ? { 'data-active': 'yes' } : {}) } }, focus === `own:${o.id}`, (k) => host.select(k)));
  const ROLE_LABEL: Record<HullRole | 'all', string> = { all: 'All', common: 'Common', industrial: 'Industrial', raider: 'Raider', military: 'Military' };
  list.push(listHead('FOR SALE'));
  list.push(h('div', { class: 'chips', role: 'toolbar', 'aria-label': 'Filter hulls by role' }, ...(['all', ...HULL_ROLES] as const).map((r) => {
    const n = r === 'all' ? view.forSale.length : view.forSale.filter((f) => f.role === r).length;
    return h('button', { type: 'button', 'aria-pressed': String(filter === r), 'data-filter': r, disabled: n === 0, click: () => { host.mem.set('hangar.filter', r); host.rerender(); } }, `${ROLE_LABEL[r]} ${n}`);
  })));
  for (const f of forSale) list.push(listRow({ key: `hull:${f.hull}`, icon: f.blocked?.startsWith('Not for sale') || f.blocked?.startsWith('Capture only') ? 'lock' : 'credits', label: f.name, sub: `${f.className} ${f.role}`, badge: fmt(f.price), dim: f.blocked !== null }, focus === `hull:${f.hull}`, (k) => host.select(k)));
  let detail: HTMLElement = note('No ships.');
  const own = view.owned.find((o) => `own:${o.id}` === focus);
  const hull = view.forSale.find((f) => `hull:${f.hull}` === focus);
  // The cockpit monitor each hull comes with (M6-UI-CRT-01): its menus wear that screen.
  const monitorFact = (hullId: string): Fact[] => {
    const name = hullMonitorName(game.content, hullId);
    return name === null ? [] : [{ icon: 'settings', text: `Cockpit monitor: ${name}` }];
  };
  if (own) {
    const sale = own.brokerOffer;
    detail = detailPane({
      picture: liveryPicture(host, own.id, game.content.hulls.get(own.hull)!.sprite, picBox(96)),
      title: own.name === own.hullName ? own.name : `${own.name} (${own.hullName})`,
      kind: `${maker(own.manufacturer)} · ${own.condition}`,
      text: own.summary,
      body: [
        own.blocked ? note(own.blocked, 'warn') : null,
        own.fleet ? fleetBlock(host, own.id, own.name, own.fleet, null) : note('Each ship keeps its own fit and damage; modules come from one shared locker.'),
        // Its paint (M8-ENDGAME U2): the SetLivery command's own refusals; none when only the yard colours exist.
        liveryBlock(host, own.id),
        // Half the extra spots' yard fees come back on sale (M6-HARDPOINTS-03): said where the sale price is.
        facts([...(sale !== null && own.spotRefund !== null ? [{ icon: 'credits' as const, text: own.spotRefund.line, tone: 'good' as const, attrs: { 'data-spot-refund': String(own.spotRefund.credits) } }] : []), ...monitorFact(own.hull)]),
      ],
      actions: [
        own.active ? btn('Flying', 'ship', () => undefined, { disabled: true, 'aria-pressed': 'true' }) : btn('Fly this ship', 'ship', () => host.run(game.dispatch({ type: 'SwitchShip', ship: own.id })), { 'data-fly': own.id, disabled: own.blocked !== null }, true),
        sale === null ? null : confirmBtn(`Sell · +${fmt(sale)}`, `Confirm sale · +${fmt(sale)}`, { 'data-sell-ship': own.id }, () => host.run(game.dispatch({ type: 'SellShip', ship: own.id })), 'credits'),
      ],
    });
  } else if (hull) {
    const locked = hull.blocked?.startsWith('Not for sale') || hull.blocked?.startsWith('Capture only');
    detail = detailPane({
      picture: spritePicture(game.content.hulls.get(hull.hull)!.sprite, picBox(96), 'ship', 'ours'),
      title: hull.name,
      kind: `${maker(hull.manufacturer)} · ${hull.className} ${hull.role}`,
      text: hull.description,
      body: [facts([{ icon: 'hull', text: hull.summary }, { icon: 'credits', text: hull.blocked ?? `${fmt(hull.price)} Cr · comes empty: fit it from your locker or the Workshop`, tone: hull.blocked ? 'warn' : 'good' }, ...monitorFact(hull.hull)])],
      actions: [btn(locked ? 'Locked' : `Buy · −${fmt(hull.price)}`, 'credits', () => host.run(game.dispatch({ type: 'BuyHull', hull: hull.hull })), { 'data-buy-hull': hull.hull, disabled: hull.blocked !== null }, true)],
    });
  }
  return listDetail(list, detail, host.showDetail, () => host.toList());
}

// ---------- Jobs ----------

function jobsPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectContracts(game.content, game.state)!;
  const keys = [...view.accepted.map((c) => `c:${c.id}`), ...view.offers.map((c) => `o:${c.id}`)];
  const focus = host.pick(keys);
  const list: HTMLElement[] = [];
  if (view.hail) {
    const t = view.hail;
    const font = host.art.languageFont(t.language.id);
    list.push(h('div', { class: 'card', id: 'hail' }, h('div', { class: 'hail-tokens' }, ...t.tokens.map((tok) => Object.assign(glyphText(font, tok.glyphs, `[${tok.glyphs}]`, tok.known ? 'known' : ''), { title: tok.meaning ?? 'unknown phrase' }))), h('div', { class: 'sub' }, `“${t.text}”`), h('div', { class: 'sub' }, `${t.language.name} · translated at your level: ${t.rank}`)));
  }
  if (view.phrasebook) {
    const b = view.phrasebook;
    list.push(h('div', { class: 'card' }, h('div', {}, ico('language'), ` ${b.name}`), h('div', { class: 'sub' }, `Teaches ${b.teaches}`), b.blocked ? h('div', { class: 'sub warn' }, b.blocked) : null, btn(`Buy · −${fmt(b.price)}`, 'credits', () => host.run(game.dispatch({ type: 'BuyPhrasebook' })), { id: 'btn-phrasebook', disabled: b.blocked !== null })));
  }
  list.push(listHead(`YOURS ${view.accepted.length}`));
  if (view.accepted.length === 0) list.push(note('None yet. Take one from the board; they never expire.'));
  for (const c of view.accepted) list.push(host.ink(listRow({ key: `c:${c.id}`, icon: 'jobs', label: c.title, sub: c.progress, badge: c.blocked === null ? 'ready' : fmt(c.reward), badgeTone: c.blocked === null ? 'good' : null, attrs: { 'data-contract': c.id } }, focus === `c:${c.id}`, (k) => host.select(k)), contractRow(c.id)));
  list.push(h('div', { class: 'li-head' }, h('span', {}, `${view.station.toUpperCase()} BOARD · ${view.band} (${view.standing > 0 ? '+' : ''}${view.standing})`), view.amends === null ? null : btn(`Make amends · −${fmt(view.amends)}`, 'faction', () => host.run(game.dispatch({ type: 'MakeAmends' })), { id: 'btn-amends', disabled: view.amends > game.state.credits })));
  if (view.refusal) list.push(note(view.refusal, 'warn'));
  if (view.clause) list.push(note(view.clause, view.clause.startsWith('Favour clause') ? 'good' : ''));
  if (view.offers.length === 0) list.push(note('The board is empty for now. Come back later.'));
  for (const c of view.offers) list.push(listRow({ key: `o:${c.id}`, icon: 'jobs', label: c.title, badge: fmt(c.reward), dim: c.blocked !== null, attrs: { 'data-offer-contract': c.id } }, focus === `o:${c.id}`, (k) => host.select(k)));
  const yours = view.accepted.find((c) => `c:${c.id}` === focus);
  const offer = view.offers.find((c) => `o:${c.id}` === focus);
  const contract = (c: ContractView, progress: boolean, actions: (HTMLElement | null)[]): HTMLElement =>
    detailPane({ icon: 'jobs', title: c.title, kind: c.rewardText, text: c.brief, body: [progress ? facts([{ icon: 'objective', text: c.blocked === null ? `${c.progress} · ready to hand in` : `${c.progress} · ${c.blocked}`, tone: c.blocked === null ? 'good' : null }]) : c.blocked ? note(c.blocked, 'warn') : null], actions });
  let detail = detailPane({ icon: 'jobs', title: 'Jobs', text: `${view.faction}: ${view.band} (${view.standing > 0 ? '+' : ''}${view.standing}). New jobs come in as you take or decline them, and when you come back after a while. Abandoning costs 2 standing with the issuer.` });
  if (yours) {
    detail = contract(yours, true, [
      btn(`Hand in · +${fmt(yours.reward)}`, 'credits', () => host.run(game.dispatch({ type: 'CompleteContract', contract: yours.id })), { 'data-complete': yours.id, disabled: yours.blocked !== null }, true),
      confirmBtn('Abandon', 'Confirm abandon', { 'data-abandon': yours.id }, () => host.run(game.dispatch({ type: 'AbandonContract', contract: yours.id })), 'close'),
    ]);
    inkTitle(host, detail, contractRow(yours.id));
  } else if (offer) {
    detail = contract(offer, false, [
      // Taking a job stamps it (M7-PHYS-03-STAMP): the same command; the ink follows the job to YOURS.
      btn('Accept', 'objective', () => host.stamp(acceptStamp(offer.id), (r) => { if (r.ok) host.setFocus(`c:${offer.id}`); }), { 'data-accept': offer.id, disabled: offer.blocked !== null }, true),
      btn('Decline', 'close', () => host.run(game.dispatch({ type: 'DeclineContract', contract: offer.id })), { 'data-decline': offer.id }),
    ]);
  }
  return listDetail(list, detail, host.showDetail, () => host.toList());
}

// ---------- Expedition ----------

/**
 * The Expedition tab (M4-15b; masterplan 5.1 "prepare by inspecting manifest"; 5.2 escorts with escrow): the manifest
 * line by line in words, LAUNCH (refused with the command's own reason), the haul's books, and the escorts.
 */
function expeditionPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const all = selectExpeditions(game.content, game.state);
  const x = all.find((e) => e.id === host.mem.get('exp.id')) ?? all[0];
  const body = h('div', { class: 'expedition scroll', id: 'expedition-body' });
  if (!x) return body;
  const sections = h('div', { class: 'exp-cols' });
  const manifest = h('div', { class: 'exp-col', 'aria-label': 'Manifest' }, listHead('MANIFEST'));
  for (const l of x.manifest) manifest.append(h('div', { class: `exp-line ${l.ok ? 'good' : l.required ? 'warn' : ''}`, 'data-manifest': l.id }, ico(l.ok ? 'objective' : l.required ? 'warn' : 'info'), h('span', { class: 'grow' }, h('span', { class: 'li-label' }, `${l.ok ? 'READY' : l.required ? 'MISSING' : 'ADVISED'} · ${l.text}${l.required ? ' (required)' : ''}`), h('span', { class: 'li-sub' }, l.detail))));
  const hl = x.haul;
  const books = h('div', { class: 'exp-col', 'aria-label': 'Haul' }, listHead('THE HAUL'), h('p', { class: 'dt-text', id: 'haul-progress' }, hl.rescue ? `Brought in ${hl.units}/${hl.unitsTarget}` : `Delivered ${hl.units}/${hl.unitsTarget} units · reference value ${fmt(hl.value)}/${fmt(hl.valueTarget)} Cr (either completes it)`), note(hl.rescue ? `Goods: ${hl.goods}. Handed over from your hold when you dock at ${hl.to}.` : `Goods: ${hl.goods}. Sold at ${hl.to}, from your hold, a trade dock or a fleet ship. Units bought back at those stations do not count.`));
  for (const cp of hl.checkpoints) books.append(h('div', { class: `exp-line ${cp.reached ? 'good' : ''}` }, ico(cp.reached ? 'objective' : 'lock'), h('span', { class: 'grow' }, `${cp.reached ? 'BANKED' : 'AHEAD'} · ${cp.units} units: ${cp.text}`)));
  // Escorts: escrow paid in now, paid out on arrival, refunded if they are lost or you dismiss them.
  const escorts = h('div', { class: 'exp-col', 'aria-label': 'Escorts', id: 'escrow' }, listHead('ESCORTS AND ESCROW'));
  if (x.escort !== null) escorts.append(h('div', { class: 'card', 'data-escort': 'hired' }, h('div', {}, `${x.escort.name} · under contract`), h('div', { class: 'sub good' }, x.escort.line), btn('Dismiss · refund', 'back', () => host.run(game.dispatch({ type: 'DismissEscort', expedition: x.id })), { id: 'btn-dismiss-escort', disabled: x.escort.dismissBlocked !== null, title: x.escort.dismissBlocked ?? 'Every credit still in escrow comes back' })));
  for (const o of x.offers) escorts.append(h('div', { class: 'card', 'data-escort-offer': o.id }, h('div', {}, `${o.name} · ${o.ships} ships · ${o.faction}`), h('div', { class: 'sub' }, o.description), h('div', { class: o.blocked ? 'sub warn' : 'sub good' }, o.blocked ?? `Escrow ${fmt(o.escrow)} Cr (${fmt(o.perShip)} a ship): paid on arrival, a lost ship's share refunded at once`), btn(`Hire · escrow ${fmt(o.escrow)}`, 'shield', () => host.run(game.dispatch({ type: 'HireEscort', expedition: x.id, offer: o.id })), { 'data-hire': o.id, disabled: o.blocked !== null }, true)));
  if (x.escort === null && x.offers.length === 0) escorts.append(note('No escorts for hire.'));
  sections.append(manifest, books, escorts);
  body.append(
    h('div', { class: 'exp-head', 'data-expedition': x.id }, ico('expedition', 24), h('span', { class: 'grow' }, h('b', {}, x.name), h('span', { class: 'li-sub' }, x.description), h('span', { class: x.status === 'launched' ? 'li-sub good' : 'li-sub', 'data-expedition-status': x.id }, x.statusText)), x.status === 'offered' ? btn('Launch', 'expedition', () => host.run(game.dispatch({ type: 'LaunchExpedition', expedition: x.id })), { id: 'btn-launch', disabled: !x.canLaunch, title: x.launchBlocked ?? 'Start the clock' }, true) : null),
    ...(x.launchBlocked !== null && x.status === 'offered' ? [note(x.launchBlocked, 'warn', 'launch-blocked')] : []),
    sections,
  );
  if (all.length > 1) body.prepend(segmented('Expedition', all.map((e) => ({ key: e.id, text: e.name })), x.id, (k) => { host.mem.set('exp.id', k); host.rerender(); }));
  return body;
}

// ---------- People ----------

/**
 * A sigil sanctum's Keeper tab (M7-SANCTUM-01): the keeper, their greeting and word at the bench, what is for sale and
 * the place itself, with the keeper's portrait. Text only (the keeper has no voice yet); the Sigils tab does the selling with
 * the Workshop commands.
 */
function keeperPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectSanctum(game.content, game.state)!;
  const focus = host.pick(['keeper', 'place']);
  const face = host.portraits.art(view.keeper) !== null;
  const list: HTMLElement[] = [
    listHead('THE KEEPER'),
    // M7-ART-01b: the keeper's face (content/portraits.json) where one is mapped, as on the People tab.
    listRow({ key: 'keeper', icon: face ? portraitSmall(host.portraits, view.keeper, null, '') : 'person', label: view.keeper, sub: view.role, attrs: { 'data-keeper': view.keeper } }, focus === 'keeper', (k) => host.select(k)),
    listHead('THE PLACE'),
    listRow({ key: 'place', icon: 'station', label: view.station, sub: 'Sigil sanctum' }, focus === 'place', (k) => host.select(k)),
  ];
  const detail =
    focus === 'place'
      ? detailPane({ icon: 'station', title: view.station, kind: 'Sigil sanctum', text: view.about, body: [facts([{ icon: 'workshop', text: `Sells: ${view.stock.join(', ')}` }])] })
      : detailPane({
          picture: face ? portraitFull(host.portraits, view.keeper, null) : null,
          icon: face ? null : 'person',
          title: view.keeper,
          // "Quor tuner" already says who the keeper is; a role without the species gets it added.
          kind: view.species && !view.role.includes(view.species) ? `${view.role} · ${view.species}` : view.role,
          text: `“${view.bench}”`,
          body: [facts([{ icon: 'talk', text: `At the dock: “${view.hail}”` }, { icon: 'workshop', text: 'Sigils are bought and fitted on the Sigils tab.' }])],
          actions: [btn('Sigils', 'workshop', () => host.go({ kind: 'station', tab: 'workshop' }), { id: 'btn-keeper-sigils' }, true)],
        });
  return listDetail(list, detail, host.showDetail, () => host.toList());
}

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The port board (M7-WORLD-02, src/application/ambience.ts): this visit's notices and, unless Ambient chatter is off,
 * one exchange overheard on the dock, labelled as overheard. Cards in the list column, not rows: nothing to tap, nothing
 * that takes the focus, and the same words whether or not the player looks.
 */
function portBoardCards(board: PortBoardView, chatter: ChatterLevel): HTMLElement[] {
  const out: HTMLElement[] = [listHead(PORT_BOARD_WORDS.head)];
  if (board.notices.length === 0) out.push(note(PORT_BOARD_WORDS.empty));
  for (const n of board.notices) out.push(h('div', { class: 'card board-notice', 'data-notice': n.id }, h('div', { class: 'board-title' }, n.title), h('div', { class: 'board-text' }, n.text), h('div', { class: 'sub' }, capital(n.by))));
  if (board.overheard !== null && chatter !== 'off') {
    out.push(
      listHead(PORT_BOARD_WORDS.overheardHead),
      h('div', { class: 'card overheard', 'data-overheard': board.overheard.id, 'aria-label': `${PORT_BOARD_WORDS.overheardNote} ${board.overheard.lines.map((l) => `${capital(l.role)}: ${l.text}`).join(' ')}` }, ...board.overheard.lines.map((l) => h('p', {}, h('b', {}, `${capital(l.role)}: `), l.text)), h('div', { class: 'sub' }, PORT_BOARD_WORDS.overheardNote)),
    );
  }
  return out;
}

/**
 * The people of this sector (M5-UI-02 People tab): who they are and whether you have spoken. A conversation is
 * started in flight with TALK (the Talk command refuses while docked); Undock & go sets the course to them.
 */
function peoplePage(host: PanelHost): HTMLElement {
  const { game } = host;
  const sector = game.content.sectors.get(game.state.sectorId)!;
  const places = selectSectorMap(game.content, game.state).places.filter((p) => p.kind === 'contact');
  const contacts = places.map((p) => ({ place: p, def: sector.contacts.find((c) => c.id === p.id) })).filter((c) => c.def !== undefined);
  const focus = host.pick(contacts.map((c) => c.place.id));
  const speaker = (dialogue: string): string => {
    const d = game.content.dialogues.get(dialogue);
    return d ? d.nodes[d.start]!.speaker : '';
  };
  const list: HTMLElement[] = [listHead('IN THIS SECTOR')];
  if (contacts.length === 0) list.push(note('Nobody to talk to in this sector right now.'));
  for (const c of contacts) {
    const who = speaker(c.def!.dialogue);
    const heard = game.state.flags[`dialogue.done.${c.def!.dialogue}`] === true;
    list.push(listRow({ key: c.place.id, icon: portraitSmall(host.portraits, who, null, ''), label: c.place.name, sub: contactReadings(game.content, c.def!).map((r) => r.name).join(', '), badge: heard ? 'spoken' : 'new', badgeTone: heard ? null : 'gold', attrs: { 'data-person': c.place.id } }, focus === c.place.id, (k) => host.select(k)));
  }
  const board = host.menu.portBoard?.() ?? null;
  if (board !== null) list.push(...portBoardCards(board, host.menu.chatter?.level() ?? 'normal'));
  const c = contacts.find((x) => x.place.id === focus);
  let detail = detailPane({ icon: 'people', title: 'People', text: 'Contacts in this sector. Talk to them in flight: fly close and tap TALK.' });
  if (c) {
    const who = speaker(c.def!.dialogue);
    const readings = contactReadings(game.content, c.def!);
    detail = detailPane({
      picture: host.portraits.art(who) !== null ? portraitFull(host.portraits, who, null) : null,
      icon: host.portraits.art(who) !== null ? null : 'person',
      title: c.place.name,
      kind: readings.map((r) => `${r.label} · ${r.name}`).join(' · ') || 'Contact',
      text: c.place.note,
      body: [facts([...readings.map((r): Fact => ({ icon: 'scan', text: r.text })), { icon: 'talk', text: 'Undock, fly close and tap TALK to speak with them.' }])],
      actions: [btn('Undock & go', 'undock', () => {
        const r = game.dispatch({ type: 'Undock' });
        if (r.ok) {
          host.nav.setCourse({ sector: game.state.sectorId, x: c.place.x, y: c.place.y, label: c.place.name });
          host.notify(`Course set: ${c.place.name}`);
        }
        host.run(r);
      }, { 'data-person-go': c.place.id }, true)],
    });
  }
  return listDetail(list, detail, host.showDetail, () => host.toList());
}
