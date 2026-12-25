import { CRADLE_WORDS, rockSaleView } from '../application/cradle-hud.ts';
import { counterView, DOCK_WORDS, type CounterView, type Side } from '../application/dock-view.ts';
import { resourceIcon, selectCargo } from '../application/menu-views.ts';
import { selectTrade, type TradeRow } from '../application/selectors.ts';
import { h } from './dom.ts';
import { historyButton, historyPage, historyShown } from './electives.ts';
import type { PanelHost } from './panels.ts';
import { btn, facts, ico, note, type Fact, type IconName } from './sheet.ts';
import { refuse, say } from './ship-stage.ts';
import { SELL_ALL_ROW, sellAllStamp, sellRow, sellStamp } from './stamp-book.ts';

/**
 * The Market (M6-UI-STATION, docs/design/station-menus/mockup.html): a counter with your hold on one side and the
 * station's goods on the other, every good a crate with its picture. Tap a crate and it is on the counter: a slider says
 * how many, one button does it, with the exact total. Selling thumps a stamp on the crate (M7-PHYS-03-STAMP). What you
 * remember of other markets, and what a full hold of a good would earn, are on the counter with it.
 */

const W = DOCK_WORDS;
const fmt = (n: number): string => n.toLocaleString('en-US');

/** How many of a good are on the counter, by crate; the crate just loaded, for its nudge. Forgotten on leaving. */
const QTY = 'mk.qty:';
const JUST = 'mk.just';

export function leaveMarket(mem: Map<string, string>): void {
  for (const k of [...mem.keys()]) if (k.startsWith('mk.')) mem.delete(k);
}

/** A good's picture at one screen pixel to one of its own, its empty edges cut away; its icon where it has none. */
export function goodPicture(host: PanelHost, resource: string): HTMLElement {
  const art = host.art.item(resource);
  if (art === null) return h('span', { class: 'mk-pic none' }, ico(resourceIcon(resource) as IconName, 24));
  const img = h('img', { src: art.src, alt: '', width: String(art.width), height: String(art.height), decoding: 'async', draggable: 'false' });
  const pic = h('span', { class: 'mk-pic' }, img);
  img.addEventListener('error', () => { pic.classList.add('none'); pic.replaceChildren(ico(resourceIcon(resource) as IconName, 24)); }, { once: true });
  return pic;
}

export function marketPage(host: PanelHost): HTMLElement {
  const { game } = host;
  // The price history (4.4's reward, M8-ENDGAME U2): the last prices seen at every station, in place of the goods.
  if (host.mem.get('market.view') === 'history' && historyShown(host)) return historyPage(host);
  const view = selectTrade(game.content, game.state)!;
  const cargo = selectCargo(game.content, game.state);
  const rowOf = (r: string): TradeRow | undefined => view.rows.find((x) => x.resource === r);
  const keys = [...cargo.items.filter((i) => rowOf(i.resource) !== undefined), ...cargo.items.filter((i) => rowOf(i.resource) === undefined)].map((i) => `sell:${i.resource}`).concat(view.rows.map((r) => `buy:${r.resource}`));
  const focus = host.pick(keys);
  const look = (key: string): void => {
    host.menu.controlCue('ui.select');
    host.setFocus(key);
    host.rerender();
  };

  // ---- your hold ----
  const sellAll = btn(view.sellEverythingUnits === 0 ? W.noOre : W.sellOre, 'credits', () => host.stamp(sellAllStamp(view.quoteVersion)), { id: 'btn-sell-all', class: 'ws-go mk-all', disabled: view.sellEverythingUnits === 0, title: `${view.sellEverythingUnits} for ${fmt(view.sellEverythingTotal)} Cr` });
  if (view.sellEverythingUnits > 0) twoLines(sellAll, W.sellOre, W.gain(view.sellEverythingTotal));
  const mine = h('div', { class: 'mk-crates', 'data-scroll': 'market:hold', role: 'group', 'aria-label': W.hold });
  const rock = rockSaleView(game.content, game.state);
  if (rock !== null) {
    // A rock in the jaws (M7-WORLDBREAKER-03): sold whole at this market's own Sell quote, its core's goods to the hold.
    mine.append(
      h(
        'div',
        { class: 'mk-rock' },
        h('b', {}, CRADLE_WORDS.jawsHead),
        h('p', { class: 'note', id: 'rock-sale-line' }, rock.line),
        rock.core !== null ? note(rock.core, 'good', 'rock-sale-core') : null,
        btn(rock.label, 'credits', () => host.run(game.dispatch({ type: 'SellRock', quoteVersion: rock.quoteVersion })), { id: 'btn-sell-rock', class: 'ws-go', disabled: !rock.enabled, title: rock.blocked ?? '', 'data-rock-sale': String(rock.quoteVersion) }),
        rock.blocked !== null ? note(rock.blocked, 'warn', 'rock-sale-blocked') : null,
      ),
    );
  }
  const just = host.mem.get(JUST);
  host.mem.delete(JUST);
  for (const key of keys.filter((k) => k.startsWith('sell:'))) {
    const item = cargo.items.find((i) => `sell:${i.resource}` === key)!;
    const r = rowOf(item.resource);
    mine.append(
      host.ink(
        h(
          'button',
          { type: 'button', class: `mk-crate${focus === key ? ' on' : ''}${r === undefined ? ' dim' : ''}${just === item.resource ? ' just' : ''}`, 'data-row': key, 'data-hold': item.resource, 'aria-pressed': String(focus === key), 'aria-label': `${item.name}, ${item.units} in the hold${r === undefined ? `, ${W.noBuyer}` : `, ${fmt(r.unitSell)} Cr each`}`, click: () => look(key) },
          goodPicture(host, item.resource),
          h('span', { class: 'mk-n' }, item.protected ? ico('lock') : null, fmt(item.units)),
          h('span', { class: 'mk-name' }, item.name),
          h('em', {}, r === undefined ? W.noBuyer : W.each(r.unitSell)),
        ),
        sellRow(item.resource),
      ),
    );
  }
  if (cargo.items.length === 0) mine.append(h('p', { class: 'mk-empty' }, W.empty));
  // A good sold to the last unit leaves its stamped crate until the page changes (decoration only: nothing to tap, and
  // hidden from screen readers; the credits and the hold say what changed).
  for (const key of host.stamps.keys()) {
    const resource = key.startsWith('sell:') ? key.slice('sell:'.length) : null;
    if (resource === null || cargo.items.some((i) => i.resource === resource)) continue;
    mine.append(host.ink(h('div', { class: 'mk-crate mk-gone', 'aria-hidden': 'true', 'data-receipt': resource }, goodPicture(host, resource), h('span', { class: 'mk-name' }, game.content.resources.get(resource)?.name ?? resource)), key));
  }

  // ---- the station's goods ----
  const goods = h('div', { class: 'mk-crates', 'data-scroll': 'market:sale', role: 'group', 'aria-label': W.sale });
  for (const r of view.rows) {
    const key = `buy:${r.resource}`;
    const best = view.bestRun?.resource === r.resource;
    goods.append(
      h(
        'button',
        { type: 'button', class: `mk-crate${focus === key ? ' on' : ''}${r.stock === 0 ? ' dim' : ''}`, 'data-row': key, 'data-goods': r.resource, 'aria-pressed': String(focus === key), 'aria-label': `${r.name}, ${fmt(r.unitBuy)} Cr each, ${W.inStock(r.stock)}${best ? ', best run you know' : ''}`, click: () => look(key) },
        goodPicture(host, r.resource),
        h('span', { class: 'mk-n stock' }, fmt(r.stock)),
        best ? h('span', { class: 'mk-best' }, ico('objective')) : null,
        h('span', { class: 'mk-name' }, r.name),
        h('em', {}, W.each(r.unitBuy)),
      ),
    );
  }
  // What you have learned about other markets (masterplan 3.1: learn spreads and cargo limits), and the fee here.
  goods.append(
    h(
      'div',
      { class: 'mk-notes' },
      view.brokerage ? note(view.brokerage.note, '', 'trade-brokerage') : null,
      h('p', { class: view.bestRun ? 'note good' : 'note', id: 'trade-best-run' }, view.bestRun ? `Best run you know from here: ${view.bestRun.text}.` : view.stationsKnown === 0 ? 'Dock at other stations to learn their prices: each one you visit is remembered here.' : `No profitable run from here at the prices you remember (${view.stationsKnown} other station${view.stationsKnown === 1 ? '' : 's'} known).`),
      historyShown(host) ? historyButton(host) : null,
    ),
  );
  const run = view.bestRun;
  const best =
    run === null
      ? null
      : btn(W.bestRun, 'objective', () => {
          // The run's good on the counter, as many as you can take, and its crate in sight.
          host.mem.set(QTY + `buy:${run.resource}`, 'max');
          host.after(() => document.querySelector('.mk-crate.on')?.scrollIntoView({ block: 'nearest' }));
          look(`buy:${run.resource}`);
        }, { id: 'btn-best-run', class: 'ws-alt mk-run', title: run.text });

  if (best !== null && run !== null) twoLines(best, W.bestRun, W.gain(run.profit));

  return h(
    'div',
    { class: 'dock-page market' },
    shelf('hold', W.hold, W.used(cargo.used, cargo.capacity), host.ink(sellAll, SELL_ALL_ROW), mine),
    shelf('sale', W.sale, view.brokerage === null ? null : `Brokerage ${view.brokerage.percent}`, best, goods),
    counter(host, focus, view.quoteVersion, focus === null ? undefined : rowOf(focus.slice(focus.indexOf(':') + 1))),
  );
}

/** A button's words over its money, so it stays narrow. */
function twoLines(button: HTMLElement, words: string, money: string): void {
  const label = button.lastElementChild!;
  label.classList.add('two');
  label.replaceChildren(h('b', {}, words), h('small', {}, money));
}

function shelf(key: string, title: string, sub: string | null, act: HTMLElement | null, crates: HTMLElement): HTMLElement {
  return h('section', { class: `mk-shelf ${key}`, 'aria-label': title }, h('header', {}, h('div', {}, h('b', {}, title), sub === null ? null : h('small', {}, sub)), act), crates);
}

// ---------- The counter ----------

function counter(host: PanelHost, focus: string | null, quoteVersion: number, row: TradeRow | undefined): HTMLElement {
  const { game } = host;
  if (focus === null) return h('div', { class: 'mk-counter' });
  const [side, resource] = [focus.slice(0, focus.indexOf(':')) as Side, focus.slice(focus.indexOf(':') + 1)];
  const def = game.content.resources.get(resource)!;
  const kept = host.mem.get(QTY + focus);
  const at = (wanted: number | null): CounterView => counterView(game.content, game.state, side, resource, wanted)!;
  let v = at(kept === undefined ? null : kept === 'max' ? Number.MAX_SAFE_INTEGER : Number(kept));

  const line = h('span', { class: 'mk-line', 'aria-live': 'polite' });
  const range = h('input', { type: 'range', class: 'mk-range', min: '1', max: String(Math.max(1, v.max)), step: '1', value: String(v.units), 'aria-label': W.howMany, 'data-range': focus, disabled: v.max <= 1 }) as HTMLInputElement;
  const go: HTMLButtonElement = btn('', side === 'sell' ? 'credits' : 'cargo', () => act(), { class: `ws-go mk-go${v.refusal === null ? '' : ' no'}`, [side === 'sell' ? 'data-sell' : 'data-buy']: resource, ...(v.refusal === null ? {} : { 'aria-disabled': 'true' }) });
  const less = btn('−', null, () => step(-1), { class: 'ws-alt mk-step', 'data-step': 'less', 'aria-label': W.less });
  const more = btn('+', null, () => step(1), { class: 'ws-alt mk-step', 'data-step': 'more', 'aria-label': W.more });
  const top = btn(side === 'sell' ? W.all : W.fill, null, () => set(v.max), { class: 'ws-alt mk-top', 'data-qty': side === 'sell' ? 'all' : 'fill' });

  // Moving the slider changes these words and nothing else: no redraw, so the finger keeps its hold.
  const show = (): void => {
    line.textContent = v.refusal === null ? W.many(v.units, v.max, v.each, v.moves) : v.refusal.text;
    line.classList.toggle('warn', v.refusal !== null && side === 'buy');
    if (v.refusal === null) twoLines(go, side === 'sell' ? W.goSell(v.units) : W.goBuy(v.units), side === 'sell' ? W.gain(v.total) : W.pay(v.total));
    else go.lastElementChild!.replaceChildren(h('b', {}, v.refusal.label));
    go.dataset['units'] = String(v.units);
    range.value = String(v.units);
    range.style.setProperty('--at', `${v.max <= 1 ? 100 : ((v.units - 1) / (v.max - 1)) * 100}%`);
    less.disabled = v.units <= 1;
    more.disabled = v.units >= v.max;
    top.disabled = v.max <= 1 || v.units >= v.max;
  };
  const set = (n: number): void => {
    v = at(n);
    host.mem.set(QTY + focus, v.units >= v.max ? 'max' : String(v.units));
    show();
  };
  const step = (by: number): void => {
    host.menu.controlCue('ui.select');
    set(v.units + by);
  };
  range.addEventListener('input', () => set(Number(range.value)));
  const act = (): void => {
    if (v.refusal !== null) {
      refuse(host, go, { text: v.refusal.text, money: v.refusal.money });
      return;
    }
    if (side === 'sell') {
      host.stamp(sellStamp(resource, v.units, quoteVersion));
      return;
    }
    const { units } = v;
    const r = game.dispatch({ type: 'Buy', resource, units, quoteVersion });
    if (r.ok) {
      host.mem.set(JUST, resource);
      host.after(() => say(document, W.aboard(units)));
    }
    host.run(r);
  };
  show();

  const known: Fact[] = row?.known ? [{ icon: 'station', text: `${row.known.station}: paid ${row.known.unitSell}, asked ${row.known.unitBuy} · seen ${row.known.seen}${row.known.lanes > 0 ? `, ${row.known.lanes} lane${row.known.lanes === 1 ? '' : 's'} away` : ''}`, attrs: { 'data-known': resource } }] : [];
  const run: Fact[] = side === 'buy' && row?.run && row.run.profit > 0 ? [{ icon: 'objective', text: `Full hold of ${row.run.units}: −${fmt(row.run.cost)} here, +${fmt(row.run.sale)} at ${row.run.station}: +${fmt(row.run.profit)} Cr`, tone: 'good', attrs: { 'data-run': resource } }] : [];
  const kept2: Fact[] = side === 'sell' && def.protected ? [{ icon: 'lock', text: W.protectedNote }] : [];
  return h(
    'div',
    { class: 'mk-counter', 'data-counter': focus },
    goodPicture(host, resource),
    h('div', { class: 'mk-deal' }, h('div', { class: 'mk-what' }, h('h3', {}, side === 'sell' ? W.sell(def.name) : W.buy(def.name)), line), h('div', { class: 'mk-slide' }, less, range, more, top), facts([...kept2, ...run, ...known])),
    go,
  );
}
