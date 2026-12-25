import { PORT_BOARD_WORDS, type ChatterLevel, type PortBoardView } from '../application/ambience.ts';
import { DOCK_WORDS, selectPeople, type PersonView } from '../application/dock-view.ts';
import { selectSanctum } from '../application/selectors.ts';
import { h } from './dom.ts';
import type { PanelHost } from './panels.ts';
import { portraitFull } from './portraits.ts';
import { btn, facts, ico } from './sheet.ts';

/**
 * The People page (M6-UI-STATION, docs/design/station-menus/mockup.html): a card for everyone here, face first. Whoever
 * is at this dock talks to you at your berth (owner, 2026-12-24); the ones out in the sector say so, and their button
 * sets you flying. The port board's notices and the talk overheard on the dock (M7-WORLD-02) are paper along the foot.
 */

const W = DOCK_WORDS;
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export function peoplePage(host: PanelHost): HTMLElement {
  const { game } = host;
  const people = selectPeople(game.content, game.state);
  const here = people.filter((p) => p.here);
  const away = people.filter((p) => !p.here);
  const board = host.menu.portBoard?.() ?? null;
  return h(
    'div',
    { class: 'dock-page pp', 'data-scroll': 'people' },
    h('div', { class: 'pp-cards', role: 'list', 'aria-label': W.atDock }, ...(here.length === 0 ? [h('p', { class: 'pp-none' }, W.nobody)] : here.map((p) => card(host, p)))),
    board === null ? null : papers(board, host.menu.chatter?.level() ?? 'normal'),
    away.length === 0 ? null : h('h3', { class: 'pp-head' }, W.further),
    away.length === 0 ? null : h('div', { class: 'pp-cards', role: 'list', 'aria-label': W.further }, ...away.map((p) => card(host, p))),
  );
}

function card(host: PanelHost, p: PersonView): HTMLElement {
  const { game } = host;
  const act = p.here
    ? btn(W.talk, 'talk', () => host.run(game.dispatch({ type: 'Talk', contact: p.id })), { 'data-talk': p.id, class: p.spoken && p.job === null ? 'ws-alt wide' : 'ws-go' })
    : btn(
        W.flyOver,
        'undock',
        () => {
          const r = game.dispatch({ type: 'Undock' });
          if (r.ok) {
            host.nav.setCourse({ sector: game.state.sectorId, x: p.x, y: p.y, label: p.name });
            host.notify(`Course set: ${p.name}`);
          }
          host.run(r);
        },
        { 'data-person-go': p.id, class: 'ws-alt wide' },
      );
  return h(
    'article',
    { class: `pp-card${p.job !== null ? ' wanted' : ''}${p.here ? '' : ' away'}`, role: 'listitem', 'data-person': p.id, 'data-row': p.id },
    portraitFull(host.portraits, p.speaker, null),
    h(
      'div',
      { class: 'pp-words' },
      h('h3', {}, p.name),
      h('p', { class: 'pp-who', title: p.readings.map((r) => r.text).join(' ') }, [p.readings.map((r) => r.name).join(', '), p.at === null ? '' : capital(p.at)].filter((x) => x !== '').join(' · ')),
      p.job !== null ? h('p', { class: 'pp-job' }, ico('objective'), h('span', {}, p.job)) : p.spoken ? h('p', { class: 'pp-spoken' }, W.spoken) : h('b', { class: 'pp-new' }, W.fresh),
      act,
    ),
  );
}

/** This visit's notices and one exchange overheard: paper on the wall, nothing to tap, the same words whoever looks. */
function papers(board: PortBoardView, chatter: ChatterLevel): HTMLElement | null {
  const out: HTMLElement[] = board.notices.map((n) => h('div', { class: 'pp-paper', 'data-notice': n.id }, h('p', {}, h('b', {}, `${n.title}. `), n.text), h('small', {}, capital(n.by))));
  const o = board.overheard;
  if (o !== null && chatter !== 'off') {
    out.push(
      h(
        'div',
        { class: 'pp-paper overheard', 'data-overheard': o.id, 'aria-label': `${PORT_BOARD_WORDS.overheardNote} ${o.lines.map((l) => `${capital(l.role)}: ${l.text}`).join(' ')}` },
        ...o.lines.map((l) => h('p', {}, h('b', {}, `${capital(l.role)}: `), l.text)),
        h('small', {}, W.overheard),
      ),
    );
  }
  return out.length === 0 ? null : h('div', { class: 'pp-papers', 'aria-label': 'Port board' }, ...out);
}

/**
 * A sigil sanctum's Keeper tab (M7-SANCTUM-01): the keeper's own card with their greeting and word at the bench, and one
 * for the place. Text only (the keeper has no voice yet); the Sigils tab does the selling with the Workshop commands.
 */
export function keeperPage(host: PanelHost): HTMLElement {
  const view = selectSanctum(host.game.content, host.game.state)!;
  // "Quor tuner" already says who the keeper is; a role without the species gets it added.
  const role = view.species && !view.role.includes(view.species) ? `${view.role} · ${view.species}` : view.role;
  return h(
    'div',
    { class: 'dock-page pp keeper', 'data-scroll': 'keeper' },
    h(
      'article',
      { class: 'pp-card', 'data-keeper': view.keeper },
      portraitFull(host.portraits, view.keeper, null),
      h(
        'div',
        { class: 'pp-words' },
        h('h3', {}, view.keeper),
        h('p', { class: 'pp-who' }, role),
        h('p', { class: 'pp-says' }, `“${view.hail}”`),
        h('p', { class: 'pp-says' }, `“${view.bench}”`),
        btn('Sigils', 'workshop', () => host.go({ kind: 'station', tab: 'workshop' }), { id: 'btn-keeper-sigils', class: 'ws-go' }),
      ),
    ),
    h('article', { class: 'pp-card place' }, h('div', { class: 'pp-words' }, h('h3', {}, view.station), h('p', { class: 'pp-who' }, 'Sigil sanctum'), h('p', {}, view.about), facts([{ icon: 'workshop', text: `Sells: ${view.stock.join(', ')}` }]))),
  );
}
