import { selectExpeditions, selectSanctum } from '../application/selectors.ts';
import { h } from './dom.ts';
import { electiveBoardPage } from './electives.ts';
import { hangarPage } from './hangar.ts';
import { jobsPage } from './jobs.ts';
import { marketPage } from './market.ts';
import type { PanelHost } from './panels.ts';
import { keeperPage, peoplePage } from './people.ts';
import { btn, ico, listHead, note, segmented } from './sheet.ts';
import { workshopPage } from './workshop.ts';

/**
 * The station screens on the bottom-nav frame (M5-UI-02): Market, Workshop, Hangar, Jobs, Expedition (where
 * offered), Charter (the elective board once the charter is signed, M8-ENDGAME U2; src/ui/electives.ts) and People.
 * Every number is the selectors' (the same quote and fit functions the commands use); every button dispatches a
 * command. The ids and data attributes tools/qa/capture.ts drives are kept on the same actions.
 */

export type StationTab = 'trade' | 'workshop' | 'hangar' | 'contracts' | 'expedition' | 'charter' | 'people';

const fmt = (n: number): string => n.toLocaleString('en-US');

export function stationBody(host: PanelHost, tab: StationTab): { body: HTMLElement; chips?: HTMLElement[]; sub?: string | null } {
  switch (tab) {
    case 'trade':
      return { body: marketPage(host) };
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
