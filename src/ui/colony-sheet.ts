import { resourceIcon } from '../application/menu-views.ts';
import { selectColony, type AdviceTarget, type ColonyBuildingView, type YardView } from '../application/selectors.ts';
import { h } from './dom.ts';
import type { PanelHost } from './panels.ts';
import { moduleRows } from './electives.ts';
import { btn, detailPane, facts, gaugeChip, ico, listDetail, listHead, listRow, meter, note, type Fact, type IconName, type TabItem } from './sheet.ts';

/**
 * The colony screens on the bottom-nav frame (M5-UI-02): Overview (the bottleneck and its one suggestion, then each
 * building), Build, Drones, Yard and Storage. The same selectors and commands as the old sheet: the suggestion's
 * button only takes you to the row that fixes it; nothing is bought until that row's own button is pressed.
 */

export type ColonyTab = 'overview' | 'build' | 'drones' | 'yard' | 'storage';

export const COLONY_TABS: readonly { readonly tab: ColonyTab; readonly id: string; readonly icon: TabItem['icon']; readonly label: string }[] = [
  { tab: 'overview', id: 'colony-tab-overview', icon: 'building', label: 'Overview' },
  { tab: 'build', id: 'colony-tab-build', icon: 'claims', label: 'Build' },
  { tab: 'drones', id: 'colony-tab-drones', icon: 'drone', label: 'Drones' },
  { tab: 'yard', id: 'colony-tab-yard', icon: 'yard', label: 'Yard' },
  { tab: 'storage', id: 'colony-tab-storage', icon: 'storage', label: 'Storage' },
];

const fmt = (n: number): string => n.toLocaleString('en-US');

/** Where the advice's fix lives: its tab and row. */
function adviceRoute(t: AdviceTarget): { tab: ColonyTab; key: string } {
  switch (t.kind) {
    case 'build':
      return { tab: 'build', key: `build:${t.def}` };
    case 'building':
      return { tab: 'overview', key: `b:${t.id}` };
    case 'storage':
      return { tab: 'storage', key: `s:${t.resource}` };
    case 'drone':
      return { tab: 'drones', key: `d:${t.id}` };
    case 'drone-offer':
      return { tab: 'drones', key: `offer:${t.def}` };
  }
}

export function colonyBody(host: PanelHost, tab: ColonyTab): { body: HTMLElement; chips?: HTMLElement[] } {
  const view = selectColony(host.game.content, host.game.state)!;
  const chips = [
    h('div', { class: `fr-chip${view.powerDemand > view.powerSupply ? ' warn' : ''}`, id: 'colony-summary', 'aria-label': `Power ${view.powerDemand} of ${view.powerSupply}` }, ico('power'), h('span', {}, `${view.powerDemand}/${view.powerSupply}`)),
    gaugeChip('storage', view.storageUsed, view.storageCapacity, 'Storage', 'colony-storage-chip'),
  ];
  switch (tab) {
    case 'overview':
      return { body: overviewPage(host), chips };
    case 'build':
      return { body: buildPage(host), chips };
    case 'drones':
      return { body: dronesPage(host), chips };
    case 'yard':
      return { body: yardPage(host), chips };
    case 'storage':
      return { body: storagePage(host), chips };
  }
}

function overviewPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectColony(game.content, game.state)!;
  const keys = ['flow', ...view.buildings.map((b) => `b:${b.id}`)];
  const focus = host.pick(keys.length > 1 ? [...keys.slice(1), 'flow'] : keys);
  const advice = view.advice;
  const target = advice?.target ?? null;
  const list: HTMLElement[] = [
    h(
      'div',
      { class: `advice-box${advice ? '' : ' good'}` },
      ico(advice ? 'warn' : 'objective'),
      h('p', { class: advice ? 'warn grow' : 'good grow', id: 'colony-bottleneck' }, advice ? `Next: ${advice.text}` : 'Everything is running.'),
      target === null ? null : btn(advice!.targetLabel ?? 'Show', 'objective', () => { const r = adviceRoute(target); host.go({ kind: 'colony', tab: r.tab }, r.key); }, { id: 'btn-colony-advice', 'data-advice': adviceRoute(target).key }, true),
    ),
    listHead(`BUILDINGS ${view.buildings.length}/${view.buildings.length + view.freeSockets.length}`),
  ];
  if (view.buildings.length === 0) list.push(note('Nothing built yet: see Build.'));
  for (const b of view.buildings) list.push(listRow({ key: `b:${b.id}`, icon: 'building', label: b.name, sub: b.status, badge: b.isMachine ? `${b.progressPercent}%` : null, badgeTone: b.working ? 'good' : 'warn', bar: b.isMachine ? meter(b.progressPercent / 100, b.working ? 'good' : 'warn') : null, attrs: { 'data-building': b.id } }, focus === `b:${b.id}`, (k) => host.select(k)));
  list.push(listRow({ key: 'flow', icon: 'storage', label: 'Flow per minute', sub: view.flow.storage, attrs: { id: 'btn-colony-flow' } }, focus === 'flow', (k) => host.select(k)));
  const b = view.buildings.find((x) => `b:${x.id}` === focus);
  let detail: HTMLElement;
  if (b) detail = buildingDetail(host, b);
  else {
    // Optional detail: per-resource in/out per minute, storage and power, in words and signs.
    const rows: Fact[] = view.flow.rows.map((r) => ({ icon: resourceIcon(r.resource) as IconName, text: `${r.name} · ${r.stored} stored · ${r.text}${r.note ? ` · ${r.note}` : ''}`, tone: r.note ? 'warn' : null, attrs: { 'data-flow': r.resource } }));
    detail = detailPane({ id: 'colony-flow', icon: 'storage', title: 'Flow per minute', kind: view.flow.power, text: view.flow.storage, body: [rows.length === 0 ? note('Nothing moves yet.') : facts(rows), note('Forecast for the next minute from what is running now; drone trips assume the nearest rock.')] });
  }
  return listDetail(list, detail, host.showDetail, () => host.toList());
}

function buildingDetail(host: PanelHost, b: ColonyBuildingView): HTMLElement {
  const { game } = host;
  const body: (HTMLElement | null)[] = [h('p', { class: b.working ? 'dt-text good' : 'dt-text warn', 'data-status': b.id }, b.status)];
  if (b.isMachine) {
    body.push(listHead('RECIPES'));
    for (const r of b.recipes) {
      const active = b.recipe === r.id;
      body.push(h('div', { class: 'job-row' }, ico('building'), h('span', { class: 'grow' }, h('span', { class: 'li-label' }, r.label), r.locked !== null && !active ? h('span', { class: 'li-sub warn', 'data-locked': r.id }, r.locked) : null), btn(active ? 'Stop' : r.locked !== null ? 'Locked' : 'Make', null, () => host.run(game.dispatch({ type: 'SetRecipe', building: b.id, recipe: active ? null : r.id })), { 'aria-pressed': String(active), 'data-recipe': r.id, disabled: r.locked !== null && !active }, !active)));
    }
  }
  if (b.routes.length > 0) {
    // A trade dock: its one standing order, picked from what this colony holds, makes or needs.
    body.push(listHead('STANDING ORDER'));
    if (b.routeNote !== null) body.push(note(b.routeNote));
    const routes = h('div', { 'data-routes': b.id });
    for (const r of b.routes) {
      routes.append(h('div', { class: 'job-row' }, ico('credits'), h('span', { class: 'grow' }, h('span', { class: 'li-label' }, r.label), r.blocked !== null && !r.active ? h('span', { class: 'li-sub warn' }, r.blocked) : null), btn(r.active ? 'Running' : r.order === null ? 'Stop' : r.order.kind === 'sell' ? 'Sell' : 'Buy', null, () => host.run(game.dispatch({ type: 'SetRoute', building: b.id, order: r.order })), { 'aria-pressed': String(r.active), 'data-route': r.order === null ? 'none' : `${r.order.kind}:${r.order.resource}:${r.order.station}`, disabled: r.active || r.blocked !== null })));
    }
    body.push(routes);
  }
  if (b.yard !== null) body.push(btn('Open the yard', 'yard', () => host.go({ kind: 'colony', tab: 'yard' }), { 'data-open-yard': b.id }));
  return detailPane({ icon: 'building', title: b.name, kind: `Socket ${b.socket + 1}${b.isMachine ? ` · ${b.progressPercent}%` : ''}`, body });
}

function buildPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectColony(game.content, game.state)!;
  const next = view.freeSockets[0];
  const focus = host.pick(view.buildOptions.map((o) => `build:${o.def}`));
  const list: HTMLElement[] = [listHead(next === undefined ? 'EVERY SOCKET IS IN USE' : `${view.freeSockets.length} FREE SOCKET${view.freeSockets.length === 1 ? '' : 'S'}`)];
  for (const o of view.buildOptions) list.push(listRow({ key: `build:${o.def}`, icon: o.locked ? 'lock' : 'building', label: o.name, sub: o.blocked ?? o.costText, dim: o.blocked !== null, attrs: { 'data-build-row': o.def } }, focus === `build:${o.def}`, (k) => host.select(k)));
  const o = view.buildOptions.find((x) => `build:${x.def}` === focus);
  const detail = o
    ? detailPane({
        icon: 'building',
        title: o.name,
        kind: o.costText,
        text: o.description,
        body: [o.blocked ? note(o.blocked, 'warn') : next === undefined ? note('Every socket is in use.', 'warn') : note(`Goes in socket ${next + 1}, the next free one.`)],
        actions: [btn(o.locked ? 'Locked' : o.costText.startsWith('Free') ? 'Place' : 'Build', 'building', () => host.run(game.dispatch({ type: 'Build', def: o.def, socket: next ?? 0 })), { 'data-build': o.def, disabled: o.blocked !== null || next === undefined }, true)],
      })
    : detailPane({ icon: 'building', title: 'Build', text: 'Nothing to build here.' });
  // The button's own words are the label ("Place" for a granted building); the icon is decoration.
  const button = detail.querySelector<HTMLElement>('button[data-build]');
  if (button) button.querySelector('.ico')?.remove();
  return listDetail(list, detail, host.showDetail, () => host.toList());
}

function dronesPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectColony(game.content, game.state)!;
  const keys = [...view.drones.map((d) => `d:${d.id}`), ...view.droneOffers.map((o) => `offer:${o.def}`)];
  const focus = host.pick(keys);
  const list: HTMLElement[] = [listHead(view.droneCapacity === 0 ? 'BUILD A DRONE BAY TO LAUNCH DRONES' : `CRADLES ${view.drones.length}/${view.droneCapacity}`)];
  for (const d of view.drones) list.push(listRow({ key: `d:${d.id}`, icon: 'drone', label: d.name, sub: d.status, badge: d.working ? 'busy' : 'idle', badgeTone: d.working ? 'good' : 'warn', attrs: { 'data-drone-row': d.id } }, focus === `d:${d.id}`, (k) => host.select(k)));
  if (view.droneOffers.length > 0) list.push(listHead('FOR SALE'));
  for (const o of view.droneOffers) list.push(listRow({ key: `offer:${o.def}`, icon: 'credits', label: o.name, badge: fmt(o.price), dim: o.blocked !== null }, focus === `offer:${o.def}`, (k) => host.select(k)));
  const d = view.drones.find((x) => `d:${x.id}` === focus);
  const o = view.droneOffers.find((x) => `offer:${x.def}` === focus);
  let detail = detailPane({ icon: 'drone', title: 'Drones', text: 'Drones mine the rocks around the claim and carry goods; give each one job.' });
  if (d) {
    const jobs = h('div', { class: 'chips' }, ...d.jobs.map((job) => h('button', { type: 'button', 'aria-pressed': String(job.active), 'data-drone': d.id, 'data-job': job.task === null ? 'none' : `${job.task.kind}:${job.task.resource}`, disabled: job.active, click: () => host.run(game.dispatch({ type: 'AssignDrone', drone: d.id, task: job.task })) }, job.label)));
    detail = detailPane({ icon: 'drone', title: d.name, kind: d.role === 'miner' ? 'Mining drone' : 'Cargo drone', body: [h('p', { class: d.working ? 'dt-text good' : 'dt-text warn', 'data-drone-status': d.id }, d.status), facts([{ icon: 'cargo', text: `Carrying: ${d.carrying}` }]), listHead('JOB'), jobs] });
  } else if (o) {
    detail = detailPane({ icon: 'drone', title: o.name, kind: `${fmt(o.price)} Cr`, text: o.description, body: [o.blocked ? note(o.blocked, 'warn') : null], actions: [btn(`Buy · −${fmt(o.price)}`, 'credits', () => host.run(game.dispatch({ type: 'BuyDrone', def: o.def })), { 'data-buy-drone': o.def, disabled: o.blocked !== null }, true)] });
  }
  const page = listDetail(list, detail, host.showDetail, () => host.toList());
  page.id = 'colony-drones';
  return page;
}

/**
 * A shipyard's rows (M4-15b; masterplan §8 "shipyard displays exact list"): the queue with each job's state, every
 * build plan with its exact bill and what storage is short of, the ships it could restore, and vouchers held.
 */
function yardPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectColony(game.content, game.state)!;
  const yards = view.buildings.filter((b) => b.yard !== null);
  const body = h('div', { class: 'yard-page scroll' });
  if (yards.length === 0) body.append(note('No assembler or shipyard here yet: see Build.'));
  for (const b of yards) body.append(h('div', { class: 'yard-head' }, ico('yard', 24), h('b', {}, b.name), h('span', { class: 'li-sub' }, b.status)), yardRows(host, b.id, b.yard!));
  return body;
}

function yardRows(host: PanelHost, building: string, yard: YardView): HTMLElement {
  const { game } = host;
  const wrap = h('div', { class: 'yard', 'data-yard': building });
  for (const j of yard.jobs) wrap.append(h('div', { class: 'job-row', 'data-yard-job': j.id }, ico('ship'), h('span', { class: 'grow' }, h('span', { class: 'li-label' }, `${j.label} · ${j.percent}%`), h('span', { class: 'li-sub' }, j.status)), meter(j.percent / 100, 'good'), btn('Cancel · refund', 'close', () => host.run(game.dispatch({ type: 'CancelYardJob', building, job: j.id })), { 'data-cancel-job': j.id })));
  if (yard.vouchers.length > 0) wrap.append(note(`Vouchers held: ${yard.vouchers.join('; ')}. A matching build spends one by itself.`, 'good'));
  const bill = (p: YardView['plans'][number]): string => `${p.lines.map((l) => `${l.need} ${l.name.toLowerCase()}${l.missing > 0 ? ` (short ${l.missing})` : ''}`).join(', ')} + ${fmt(p.credits)} Cr · ${p.minutes} active min`;
  const open = host.mem.get(`yard.plans.${building}`) === 'open';
  const ready = yard.plans.filter((p) => p.blocked === null).length;
  wrap.append(h('div', { class: 'job-row' }, ico('journal'), h('span', { class: 'grow li-sub' }, `Build plans: ${ready} ready of ${yard.plans.length} · delivers to ${yard.station}`), btn(open ? 'Hide plans' : 'Show plans', null, () => { host.mem.set(`yard.plans.${building}`, open ? 'shut' : 'open'); host.rerender(); }, { id: 'btn-yard-plans', 'aria-expanded': String(open) })));
  for (const p of open ? yard.plans : []) {
    wrap.append(h('div', { class: 'job-row', 'data-plan': p.plan }, ico('ship'), h('span', { class: 'grow' }, h('span', { class: 'li-label' }, `${p.name} (${p.hullClass === 'S' ? 'light' : p.hullClass === 'M' ? 'medium' : p.hullClass === 'H' ? 'heavy' : 'capital'})`), h('span', { class: 'li-sub' }, bill(p)), p.voucher ? h('span', { class: 'li-sub good' }, `Voucher: ${p.voucher}`) : null, p.blocked ? h('span', { class: 'li-sub warn' }, p.blocked) : null), btn('Queue', null, () => host.run(game.dispatch({ type: 'QueueHull', building, plan: p.plan })), { 'data-queue-plan': p.plan, disabled: p.blocked !== null }, true)));
  }
  // Module plans (M8-ENDGAME U2, QueueModule): their own rows and count line; nothing while content lists none.
  wrap.append(...moduleRows(host, building));
  for (const r of yard.restores) {
    wrap.append(h('div', { class: 'job-row', 'data-restore': r.ship }, ico('wreck'), h('span', { class: 'grow' }, h('span', { class: 'li-label' }, `Restore ${r.name}`), h('span', { class: 'li-sub' }, bill(r)), r.blocked ? h('span', { class: 'li-sub warn' }, r.blocked) : null), btn('Restore', null, () => host.run(game.dispatch({ type: 'QueueRestore', building, ship: r.ship })), { 'data-queue-restore': r.ship, disabled: r.blocked !== null })));
  }
  return wrap;
}

function storagePage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectColony(game.content, game.state)!;
  const focus = host.pick(view.storage.map((r) => `s:${r.resource}`));
  const list: HTMLElement[] = [
    listHead(`STORAGE ${view.storageUsed}/${view.storageCapacity}`),
    btn(view.unloadAllUnits === 0 ? 'Nothing to unload' : `Unload ${view.unloadAllUnits} from ship`, 'storage', () => {
      // One tap, one real transfer per resource, each validated.
      for (const row of selectColony(game.content, game.state)!.storage) {
        const fresh = selectColony(game.content, game.state)!.storage.find((r) => r.resource === row.resource)!;
        if (fresh.canUnload > 0) game.dispatch({ type: 'Transfer', resource: row.resource, units: fresh.canUnload, direction: 'to-colony' });
      }
      host.run({ ok: true });
    }, { id: 'btn-unload-all', class: 'primary wide', disabled: view.unloadAllUnits === 0 }),
  ];
  if (view.storage.length === 0) list.push(note('Empty. Bring ore here to refine it.'));
  for (const r of view.storage) list.push(listRow({ key: `s:${r.resource}`, icon: resourceIcon(r.resource) as IconName, label: r.name, sub: `colony ${r.inColony} · ship ${r.onShip}`, badge: String(r.inColony), attrs: { 'data-storage': r.resource } }, focus === `s:${r.resource}`, (k) => host.select(k)));
  const r = view.storage.find((x) => `s:${x.resource}` === focus);
  const detail = r
    ? detailPane({
        icon: resourceIcon(r.resource) as IconName,
        title: r.name,
        kind: `Colony ${r.inColony} · ship ${r.onShip}`,
        actions: [
          btn(r.canUnload === 0 ? 'Unload' : `Unload ${r.canUnload}`, 'storage', () => host.run(game.dispatch({ type: 'Transfer', resource: r.resource, units: r.canUnload, direction: 'to-colony' })), { 'data-unload': r.resource, disabled: r.canUnload === 0 }, true),
          btn(r.canLoad === 0 ? 'Load' : `Load ${r.canLoad}`, 'cargo', () => host.run(game.dispatch({ type: 'Transfer', resource: r.resource, units: r.canLoad, direction: 'to-ship' })), { 'data-load': r.resource, disabled: r.canLoad === 0 }),
        ],
      })
    : detailPane({ icon: 'storage', title: 'Storage', text: 'Colony stock and your hold, side by side. Unload ore to refine it; load goods to sell them.' });
  return listDetail(list, detail, host.showDetail, () => host.toList());
}
