import { liveryPicker } from '../application/elective-views.ts';
import { selectHangar, type HangarView, type HullOffer, type OwnedShipView } from '../application/selectors.ts';
import { showroomShip, STATION_WORDS, versus, type ShowroomShip } from '../application/workshop-view.ts';
import { HULL_ROLES, type HullRole } from '../domain/content-types.ts';
import { hullOf } from '../domain/extra-spots.ts';
import { shipPicture, type ShipPicture } from '../render/ship-picture.ts';
import { h } from './dom.ts';
import { liveryBlock, liveryPass } from './electives.ts';
import { fleetBlock } from './hub.ts';
import { drawShipParts } from './icons.ts';
import { hullMonitorName } from './monitor.ts';
import type { PanelHost } from './panels.ts';
import { portraitSmall } from './portraits.ts';
import { btn, confirmBtn, facts, ico, note, type Fact, type IconName } from './sheet.ts';
import { refuse, say, shipStage } from './ship-stage.ts';
import { fittedModules, sayPip, spriteLookup } from './workshop.ts';

/**
 * The Hangar (M6-UI-STATION, docs/design/station-menus/mockup.html): a showroom. One ship at a time stands in the bay as
 * large as it fits, wearing its own guns and paint; beside it, at a glance, what it is for, whether it has guns, whether
 * it can mine and how much it carries (owner: "is not a mining ship. But does it have a gun?"), and its hull, Arcshell,
 * speed and power against the ship you fly now. Your ships and the yard's run along the bottom. Captains, paint, selling
 * and the rest of a ship's facts are under the glance. Every button is a command, every number the simulation's.
 */

const W = STATION_WORDS;
const fmt = (n: number): string => n.toLocaleString('en-US');
/** 'union-works' -> 'Union Works' */
const maker = (id: string): string => id.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

/** Which list the strip shows, the role filter, and the ship just bought (PIP offers it). */
const MEM = { list: 'hangar.list', filter: 'hangar.filter', bought: 'hangar.new' } as const;

const ROLE_LABEL: Record<HullRole | 'all', string> = { all: 'All', common: 'Common', industrial: 'Industrial', raider: 'Raider', military: 'Military' };

/** Forget the page's own state (leaving the Hangar): it opens on your ships again. */
export function leaveHangar(mem: Map<string, string>): void {
  mem.delete(MEM.list);
  mem.delete(MEM.bought);
}

interface Shown {
  readonly key: string;
  readonly hullId: string;
  readonly name: string;
  readonly fit: Readonly<Record<string, string>>;
  readonly spots: readonly string[];
  readonly livery: string;
  readonly own: OwnedShipView | null;
  readonly sale: HullOffer | null;
}

export function hangarPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const { content, state } = game;
  const view = selectHangar(content, state)!;
  const filter = (host.mem.get(MEM.filter) as HullRole | 'all' | undefined) ?? 'all';
  const selling = view.forSale.length > 0 && (host.mem.get(MEM.list) === 'sale' || (host.focus?.startsWith('hull:') ?? false));
  // The yard's by price, so the ones you can nearly afford stand together; the ones money cannot buy last.
  const locked = (f: HullOffer): boolean => notSold(f);
  const forSale = view.forSale.filter((f) => filter === 'all' || f.role === filter).sort((a, b) => Number(locked(a)) - Number(locked(b)) || a.price - b.price);
  const ships: Shown[] = selling ? forSale.map((f) => ({ key: `hull:${f.hull}`, hullId: f.hull, name: f.name, fit: {}, spots: [], livery: 'standard', own: null, sale: f })) : view.owned.map((o) => ownedShip(host, o));
  const shown = ships.find((s) => s.key === host.focus) ?? ships[0] ?? null;
  const flown = showroomShip(content, state.hullId, fittedModules(state), state.openedSpots);

  const switchTo = (list: 'mine' | 'sale') => (): void => {
    if ((list === 'sale') === selling) return;
    host.menu.controlCue('ui.select');
    host.mem.set(MEM.list, list);
    host.mem.delete(MEM.bought);
    host.setFocus(null);
    host.rerender();
  };
  const look = (key: string): void => {
    host.menu.controlCue('ui.select');
    host.setFocus(key);
    host.rerender();
  };

  // ---- the ship in the bay ----
  const tools = h('div', { class: 'hg-tools', 'data-bar': '' });
  if (selling) {
    tools.append(h('div', { class: 'hg-filters', role: 'toolbar', 'aria-label': W.filter }, ...(['all', ...HULL_ROLES] as const).map((r) => {
      const n = r === 'all' ? view.forSale.length : view.forSale.filter((f) => f.role === r).length;
      return h('button', { type: 'button', 'aria-pressed': String(filter === r), 'data-filter': r, disabled: n === 0, click: () => { host.menu.controlCue('ui.select'); host.mem.set(MEM.filter, r); host.mem.set(MEM.list, 'sale'); host.setFocus(null); host.rerender(); } }, `${ROLE_LABEL[r]} ${n}`);
    })));
  } else tools.append(h('p', { class: 'hg-command' }, W.command(view.commandPoints.used, view.commandPoints.total)));
  if (view.priceNote) tools.append(note(view.priceNote, 'warn', 'price-note'));
  const big = h('div', { class: 'bay hg-big' });
  if (shown !== null) {
    const stage = shipStage({ hull: shown.hullId, picture: pictureOf(host, shown), paint: { livery: shown.livery, pass: liveryPass(content, shown.livery) }, marks: [], preview: null, around: () => [tools] });
    big.append(stage.el);
  }
  big.append(tools);

  // ---- along the bottom: your ships or the yard's, or PIP with the one you just bought ----
  const cars = h('div', { class: 'hg-cars', 'data-scroll': `cars:${selling ? 'sale' : 'mine'}`, role: 'group', 'aria-label': selling ? W.shipSale : W.shipMine }, ...ships.map((s) => shipCard(host, s, s === shown, () => look(s.key))));
  const seg = h('div', { class: 'hg-seg', role: 'group', 'aria-label': W.list }, h('button', { type: 'button', 'data-list': 'mine', 'aria-pressed': String(!selling), click: switchTo('mine') }, W.mine(view.owned.length)), h('button', { type: 'button', 'data-list': 'sale', 'aria-pressed': String(selling), disabled: view.forSale.length === 0, click: switchTo('sale') }, W.sale));
  const bought = view.owned.find((o) => o.id === host.mem.get(MEM.bought) && !o.active) ?? null;
  const strip = bought === null ? h('div', { class: 'hg-strip' }, seg, cars) : pipOffer(host, view, bought);

  const page = h('div', { class: 'hangar' }, big, shown === null ? h('div', { class: 'hg-info' }, note('No ships.')) : infoColumn(host, shown, flown), strip);
  host.after(() => cars.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  return page;
}

function ownedShip(host: PanelHost, o: OwnedShipView): Shown {
  const { state, content } = host.game;
  const parked = state.hangar.find((s) => s.id === o.id);
  return {
    key: `own:${o.id}`,
    hullId: o.hull,
    name: o.name,
    fit: fittedModules(state, parked?.fit ?? state.fit),
    spots: parked === undefined ? state.openedSpots : parked.openedSpots,
    livery: liveryPicker(content, state, o.id)?.current ?? 'standard',
    own: o,
    sale: null,
  };
}

const notSold = (f: HullOffer): boolean => (f.blocked?.startsWith('Not for sale') ?? false) || (f.blocked?.startsWith('Capture only') ?? false);

function pictureOf(host: PanelHost, s: Shown): ShipPicture {
  return shipPicture(host.game.content, spriteLookup(host), hullOf(host.game.content, s.hullId, s.spots), s.fit);
}

/** One ship in the strip: its picture at the largest whole scale that fits, its name, and its price or that you fly it. */
function shipCard(host: PanelHost, s: Shown, on: boolean, onClick: () => void): HTMLElement {
  const pc = window.matchMedia('(min-width: 1200px) and (min-height: 700px)').matches;
  const [w, hgt] = pc ? [110, 66] : [76, 40];
  const canvas = h('canvas', { class: 'sprite-pic', 'aria-hidden': 'true' }) as HTMLCanvasElement;
  const picture = pictureOf(host, s);
  const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
  const drawn = drawShipParts(canvas, picture, Math.max(1, Math.floor(Math.min((w * dpr) / picture.size[0], (hgt * dpr) / picture.size[1]))), dpr, 0, { kind: 'all' }, 'ours', liveryPass(host.game.content, s.livery) ?? undefined);
  const tag = s.own?.active ? h('i', { class: 'fly' }, W.flying) : s.own?.fleet?.status ? h('i', {}, W.working) : null;
  const price = s.sale === null ? null : h('em', { class: s.sale.blocked === null ? '' : 'dear' }, notSold(s.sale) ? ico('lock') : null, notSold(s.sale) ? W.noSale : fmt(s.sale.price));
  return h(
    'button',
    { type: 'button', class: `hg-car${on ? ' on' : ''}`, 'data-row': s.key, 'aria-pressed': String(on), 'aria-label': s.sale === null ? s.name : `${s.name}, ${fmt(s.sale.price)} Cr`, ...(s.own === null ? {} : { 'data-ship': s.own.id, ...(s.own.active ? { 'data-active': 'yes' } : {}) }), click: onClick },
    h('span', { class: 'hg-thumb' }, drawn ? canvas : ico('ship', 24)),
    h('span', { class: 'hg-tag' }, h('b', {}, s.name), price),
    tag,
  );
}

// ---------- The glance ----------

function tile(icon: IconName, value: string, label: string, none: boolean, key: string): HTMLElement {
  return h('div', { class: `hg-tile${none ? ' none' : ''}`, 'data-tile': key }, ico(icon, 16), h('b', {}, value), h('span', {}, label));
}

function infoColumn(host: PanelHost, s: Shown, flown: ShowroomShip): HTMLElement {
  const { game } = host;
  const { content, state } = game;
  const def = content.hulls.get(s.hullId)!;
  const ship = showroomShip(content, s.hullId, s.fit, s.spots);
  const owned = s.own !== null;
  const spots = (what: { fitted: number; spots: number }): string => (what.spots === 0 ? W.none : owned ? W.of(what.fitted, what.spots) : String(what.spots));
  const active = s.own?.active ?? false;
  const rows = versus(ship, flown, active);
  const glance = [
    h('h3', {}, s.name),
    h('p', { class: 'hg-role' }, [s.name === def.name ? null : def.name, ship.job, ship.cutters.spots === 0 ? W.noCutter : null].filter(Boolean).join(' · ')),
    h('div', { class: 'hg-tiles' }, tile('attack', spots(ship.guns), ship.guns.spots === 0 ? W.gunNone : W.guns(ship.guns.spots, owned), ship.guns.spots === 0, 'guns'), tile('mine', spots(ship.cutters), ship.cutters.spots === 0 ? W.cutterNone : W.cutters(ship.cutters.spots, owned), ship.cutters.spots === 0, 'cutters'), tile('cargo', fmt(ship.cargo), W.cargo, false, 'cargo')),
    h(
      'div',
      { class: 'hg-vs' },
      ...rows.map((r) =>
        h('div', { 'data-versus': r.key }, h('span', {}, r.label), h('u', { 'aria-hidden': 'true' }, h('i', { style: `width:${Math.round(r.share * 1000) / 10}%` }), r.diff === null ? null : h('em', { style: `left:${Math.round(r.tick * 1000) / 10}%` })), h('b', { class: r.diff === null || r.diff === 0 ? '' : r.diff > 0 ? 'good' : 'bad' }, fmt(r.value), r.diff === null || r.diff === 0 ? null : h('small', {}, ` ${r.diff > 0 ? '+' : '−'}${fmt(Math.abs(r.diff))}`))),
      ),
      active ? null : h('p', { class: 'hg-key' }, W.versus(state.shipName)),
    ),
  ];
  const more = s.own !== null ? ownedMore(host, s.own) : s.sale !== null ? saleMore(host, s.sale) : [];
  const act = s.own !== null ? ownedAction(host, s.own) : s.sale !== null ? saleAction(host, s.sale) : null;
  const rest = h('div', { class: 'hg-more' }, ...more);
  const facts = h('div', { class: 'hg-facts ld-detail', 'data-scroll': `facts:${s.key}` }, ...glance, rest);
  const moreBtn = btn(owned ? W.crewShort : W.aboutShort, null, () => {
    host.menu.controlCue('ui.select');
    // Down to the rest, or back up to the glance.
    const down = facts.scrollTop < rest.offsetTop - facts.offsetTop - 12 && facts.scrollTop + facts.clientHeight < facts.scrollHeight - 4;
    facts.scrollTop = down ? rest.offsetTop - facts.offsetTop - 4 : 0;
  }, { class: 'ws-alt hg-morebtn', 'data-more': s.key, title: owned ? W.crew : W.about });
  return h('div', { class: 'hg-info', 'data-ship': s.key }, facts, h('div', { class: 'ws-row hg-act' }, act, moreBtn));
}

/** The cockpit monitor each hull comes with (M6-UI-CRT-01): its menus wear that screen. */
function monitorFact(host: PanelHost, hullId: string): Fact[] {
  const name = hullMonitorName(host.game.content, hullId);
  return name === null ? [] : [{ icon: 'settings', text: `Cockpit monitor: ${name}` }];
}

function ownedAction(host: PanelHost, o: OwnedShipView): HTMLElement {
  if (o.active) return btn(W.openWorkshop, 'workshop', () => host.go({ kind: 'station', tab: 'workshop' }), { class: 'ws-go', 'data-open-workshop': o.id });
  const no = flyRefusal(host, o);
  const fly: HTMLButtonElement = btn(no?.label ?? W.fly, 'ship', () => {
    if (no !== null) refuse(host, fly, { text: no.text, money: false });
    else flyIt(host, o);
  }, { 'data-fly': o.id, class: `ws-go${no === null ? '' : ' no'}`, ...(no === null ? {} : { 'aria-disabled': 'true' }) });
  return fly;
}

function flyRefusal(host: PanelHost, o: OwnedShipView): { readonly label: string; readonly text: string } | null {
  if (o.blocked === null) return null;
  if (!o.blocked.startsWith('Hold too small')) return { label: W.cantFly, text: o.blocked };
  const parked = host.game.state.hangar.find((s) => s.id === o.id)!;
  return { label: W.sellFirst, text: W.smallHold(o.name, showroomShip(host.game.content, o.hull, fittedModules(host.game.state, parked.fit), parked.openedSpots).cargo) };
}

function flyIt(host: PanelHost, o: OwnedShipView): void {
  const r = host.game.dispatch({ type: 'SwitchShip', ship: o.id });
  if (r.ok) {
    host.mem.delete(MEM.bought);
    host.mem.set(MEM.list, 'mine');
    host.setFocus(null);
    host.menu.controlCue('ui.lever');
    host.after(() => say(document, W.nowFlying(o.name)));
  }
  host.run(r);
}

/** Under the glance on a ship of yours: its condition, its captain, its paint, and selling it. */
function ownedMore(host: PanelHost, o: OwnedShipView): (HTMLElement | null)[] {
  const { game } = host;
  const sale = o.brokerOffer;
  return [
    o.blocked ? note(o.blocked, 'warn') : null,
    h('p', { class: 'hg-cond' }, o.condition),
    o.fleet ? fleetBlock(host, o.id, o.name, o.fleet, null) : note(W.ownFit),
    // Its paint (M8-ENDGAME U2): the SetLivery command's own refusals; none when only the yard colours exist.
    liveryBlock(host, o.id),
    // Half the extra spots' yard fees come back on sale (M6-HARDPOINTS-03): said where the sale price is.
    facts([{ icon: 'hull', text: `${maker(o.manufacturer)}. ${o.summary}` }, ...monitorFact(host, o.hull), ...(sale !== null && o.spotRefund !== null ? [{ icon: 'credits' as const, text: o.spotRefund.line, tone: 'good' as const, attrs: { 'data-spot-refund': String(o.spotRefund.credits) } }] : [])]),
    sale === null ? null : confirmBtn(`Sell · +${fmt(sale)}`, `Confirm sale · +${fmt(sale)}`, { 'data-sell-ship': o.id }, () => host.run(game.dispatch({ type: 'SellShip', ship: o.id })), 'credits'),
  ];
}

/** Under the glance on a hull for sale: what the yard says about it, and what it comes with. */
function saleMore(host: PanelHost, f: HullOffer): (HTMLElement | null)[] {
  return [
    f.blocked !== null && !f.blocked.startsWith('Needs ') ? note(f.blocked, 'warn') : null,
    h('p', { class: 'hg-cond' }, `${maker(f.manufacturer)} · ${f.className} ${f.role}`),
    h('p', { class: 'dt-text' }, f.description),
    facts([{ icon: 'hull', text: f.summary }, ...(notSold(f) ? [] : [{ icon: 'credits' as const, text: W.comesEmpty }]), ...monitorFact(host, f.hull)]),
  ];
}

function saleAction(host: PanelHost, f: HullOffer): HTMLElement {
  const { game } = host;
  const short = f.price - game.state.credits;
  const money = f.blocked?.startsWith('Needs ') ?? false;
  const label = f.blocked === null ? W.buy(f.price) : money ? W.shortBy(short) : notSold(f) ? W.notSold : W.cantBuy;
  const buy: HTMLButtonElement = btn(label, 'credits', () => {
    if (f.blocked !== null) {
      refuse(host, buy, { text: money ? W.noMoney(short) : f.blocked, money });
      return;
    }
    const before = new Set(game.state.hangar.map((s) => s.id));
    const r = game.dispatch({ type: 'BuyHull', hull: f.hull });
    if (r.ok) {
      const made = game.state.hangar.find((s) => !before.has(s.id));
      host.menu.controlCue('ui.fit');
      host.mem.set(MEM.list, 'mine');
      if (made !== undefined) {
        host.setFocus(`own:${made.id}`);
        host.mem.set(MEM.bought, made.id);
        // PIP says it here, so his card for a second ship (content/tutorial.json) does not say it again.
        const lesson = lessonHangar(host);
        if (lesson !== null && !game.state.tutorial.lessons.includes(lesson.id)) {
          game.dispatch({ type: 'DismissLesson', lesson: lesson.id });
          sayPip(host, lesson.text);
        }
      }
    }
    host.run(r);
    host.rerender();
  }, { 'data-buy-hull': f.hull, class: `ws-go${f.blocked === null ? '' : ' no'}`, ...(f.blocked === null ? {} : { 'aria-disabled': 'true' }) });
  return buy;
}

const lessonHangar = (host: PanelHost): { readonly id: string; readonly text: string } | null => host.game.content.lessons.find((l) => l.id === 'lesson.hangar') ?? null;

/** PIP, right after a purchase (owner: "your second ship waits in the Hangar; fly it"). */
function pipOffer(host: PanelHost, view: HangarView, o: OwnedShipView): HTMLElement {
  const second = view.owned.length === 2;
  const later = (): void => {
    host.menu.controlCue('ui.back');
    host.mem.delete(MEM.bought);
    host.rerender();
  };
  const fly: HTMLButtonElement = btn(W.flyNow, 'ship', () => {
    const no = flyRefusal(host, o);
    if (no !== null) refuse(host, fly, { text: no.text, money: false });
    else flyIt(host, o);
  }, { class: 'ws-go', 'data-fly-new': o.id });
  return h('div', { class: 'hg-strip hg-pip', role: 'status' }, host.portraits.art('PIP') ? portraitSmall(host.portraits, 'PIP', null, '') : null, h('p', {}, second ? W.secondShip : W.newShip(o.name)), btn(W.later, null, later, { class: 'ws-alt', 'data-later': o.id }), fly);
}
