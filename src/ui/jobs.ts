import { DOCK_WORDS } from '../application/dock-view.ts';
import { selectContracts, type ContractsView, type ContractView } from '../application/selectors.ts';
import { stampWordsOf } from '../application/stamp-words.ts';
import { glyphText } from './art-pictures.ts';
import { h } from './dom.ts';
import { goodPicture } from './market.ts';
import type { PanelHost } from './panels.ts';
import { btn, confirmBtn, ico, meter, type IconName } from './sheet.ts';
import { refuse } from './ship-stage.ts';
import { acceptStamp, contractRow } from './stamp-book.ts';

/**
 * The Jobs board (M6-UI-STATION, docs/design/station-menus/mockup.html): a cork board of paper slips. Each says the job
 * in a few words, where it is, and what it pays; "Take it" thumps the port's own stamp on it (M7-PHYS-03-STAMP) and the
 * slip stays pinned where it was. What you have taken shows how far along it is, and hands in here.
 */

const W = DOCK_WORDS;
const fmt = (n: number): string => n.toLocaleString('en-US');

/** The order the slips hang in while you stand at this board, so taking one does not shuffle the rest. */
const ORDER = 'jb.order';

export function leaveJobs(mem: Map<string, string>): void {
  mem.delete(ORDER);
}

/** Yours first when you walk up; after that every slip keeps its place, and a new one goes where the old one hung. */
export function slipOrder(kept: readonly string[], now: readonly string[]): string[] {
  const fresh = now.filter((id) => !kept.includes(id));
  const out = kept.flatMap((id) => (now.includes(id) ? [id] : fresh.length > 0 ? [fresh.shift()!] : []));
  return [...out, ...fresh];
}

export function jobsPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectContracts(game.content, game.state)!;
  const taken = new Map(view.accepted.map((c) => [c.id, c]));
  const slips = new Map([...view.accepted, ...view.offers].map((c) => [c.id, c]));
  const before = host.mem.get(ORDER)?.split('|') ?? null;
  const order = slipOrder(before ?? [], [...slips.keys()]);
  host.mem.set(ORDER, order.join('|'));
  const board = h('div', { class: 'jb-board', 'data-scroll': 'jobs', role: 'list', 'aria-label': `${view.station} board` });
  for (const id of order) {
    const c = slips.get(id)!;
    const el = taken.has(id) ? takenSlip(host, c) : offerSlip(host, c, view);
    if (before !== null && !before.includes(id)) el.classList.add('pinned');
    board.append(el);
  }
  if (view.phrasebook) board.append(phrasebookSlip(host, view.phrasebook));
  if (view.offers.length === 0) board.append(h('p', { class: 'jb-bare' }, W.bare));
  board.style.setProperty('--n', String(board.querySelectorAll('.slip').length));
  return h('div', { class: 'dock-page jb' }, sign(host, view), board);
}

/** The painted sign over the board: whose it is, what they think of you, and what is said here before the jobs. */
function sign(host: PanelHost, view: ContractsView): HTMLElement {
  const { game } = host;
  const t = view.hail;
  const standing = `${view.band} (${view.standing > 0 ? '+' : ''}${view.standing})`;
  return h(
    'div',
    { class: 'jb-sign' },
    h('b', {}, view.faction),
    h('span', { class: view.standing < 0 ? 'jb-standing bad' : 'jb-standing' }, standing),
    view.amends === null ? null : btn(W.amends(view.amends), 'faction', () => host.run(game.dispatch({ type: 'MakeAmends' })), { id: 'btn-amends', class: 'ws-alt', disabled: game.state.credits < view.amends }),
    t === null
      ? null
      : h(
          'span',
          { class: 'jb-hail', id: 'hail', title: `${t.language.name} · translated at your level: ${t.rank}` },
          h('span', { class: 'hail-tokens' }, ...t.tokens.map((tok) => Object.assign(glyphText(host.art.languageFont(t.language.id), tok.glyphs, `[${tok.glyphs}]`, tok.known ? 'known' : ''), { title: tok.meaning ?? 'unknown phrase' }))),
          h('span', {}, `“${t.text}”`),
        ),
    view.clause === null ? null : h('span', { class: `jb-clause${view.clause.startsWith('Favour clause') ? ' good' : ''}` }, view.clause),
    view.refusal === null ? null : h('span', { class: 'jb-clause warn' }, view.refusal),
  );
}

const KIND_ICON: Readonly<Record<ContractView['kind'], IconName>> = { deliver: 'cargo', bounty: 'attack', survey: 'scan' };

function slip(host: PanelHost, c: ContractView, attrs: Record<string, string>, ...foot: (HTMLElement | null)[]): HTMLElement {
  return h(
    'article',
    { class: 'slip', role: 'listitem', 'data-row': `job:${c.id}`, 'data-kind': c.kind, ...attrs },
    h('div', { class: 'slip-top' }, c.resource === null ? h('span', { class: 'mk-pic none' }, ico(KIND_ICON[c.kind], 24)) : goodPicture(host, c.resource), h('span', {}, h('b', {}, W.kinds[c.kind]), h('span', {}, c.place))),
    h('h3', {}, c.headline),
    h('p', { class: 'slip-text' }, c.brief),
    h('div', { class: 'slip-foot' }, ...foot),
  );
}

const pay = (c: ContractView, standing = true): HTMLElement => h('div', { class: 'slip-pay' }, h('b', {}, `${fmt(c.reward)} Cr`), standing ? h('small', {}, c.rewardText.split(' · ').slice(1).join(' · ')) : null);

function offerSlip(host: PanelHost, c: ContractView, view: ContractsView): HTMLElement {
  const { game } = host;
  const full = c.blocked !== null && c.blocked !== view.refusal;
  const take = btn(
    c.blocked === null ? W.take : full ? W.handsFull : W.notYou,
    null,
    // Taking a job stamps it (M7-PHYS-03-STAMP): the same command; the ink stays with the slip.
    () => (c.blocked === null ? host.stamp(acceptStamp(c.id)) : refuse(host, take, { text: full ? W.tooMany : c.blocked, money: false })),
    { 'data-accept': c.id, class: `slip-go${c.blocked === null ? '' : ' no'}`, ...(c.blocked === null ? {} : { 'aria-disabled': 'true' }) },
  );
  const tear = btn('', 'close', () => host.run(game.dispatch({ type: 'DeclineContract', contract: c.id })), { 'data-decline': c.id, class: 'slip-tear', 'aria-label': W.tear, title: W.tear });
  return slip(host, c, { 'data-offer-contract': c.id }, pay(c), h('div', { class: 'slip-acts' }, take, tear));
}

function takenSlip(host: PanelHost, c: ContractView): HTMLElement {
  const { game } = host;
  const ready = c.blocked === null;
  const progress = h('div', { class: 'slip-progress' }, meter(c.share, ready ? 'good' : 'warn', true), h('small', {}, c.progress));
  const go = ready ? btn(W.handIn(c.reward), 'credits', () => host.run(game.dispatch({ type: 'CompleteContract', contract: c.id })), { 'data-complete': c.id, class: 'slip-go' }) : null;
  // Nobody hands back a job that is done.
  const back = ready ? null : confirmBtn(W.handBack, W.handBackSure, { 'data-abandon': c.id, class: 'slip-back' }, () => host.run(game.dispatch({ type: 'AbandonContract', contract: c.id })));
  const el = slip(host, c, { 'data-contract': c.id, 'data-ready': String(ready) }, ready ? null : pay(c, false), progress, h('div', { class: 'slip-acts' }, go, back));
  el.classList.add('taken');
  // The stamp falling now, or the same ink dry from before.
  const key = contractRow(c.id);
  if (host.stamps.on(key).length === 0) el.append(h('span', { class: 'ink-layer', 'aria-hidden': 'true' }, h('span', { class: 'ink' }, h('b', {}, stampWordsOf(c.faction).accept))));
  return host.ink(el, key);
}

function phrasebookSlip(host: PanelHost, b: NonNullable<ContractsView['phrasebook']>): HTMLElement {
  const { game } = host;
  return h(
    'article',
    { class: 'slip note-slip', role: 'listitem' },
    h('div', { class: 'slip-top' }, h('span', { class: 'mk-pic none' }, ico('language', 24)), h('span', {}, h('b', {}, W.forSale))),
    h('h3', {}, b.name),
    h('p', { class: 'slip-text' }, `Teaches ${b.teaches}`),
    h('div', { class: 'slip-foot' }, b.blocked === null ? null : h('small', {}, b.blocked), h('div', { class: 'slip-acts' }, btn(`Buy · −${fmt(b.price)}`, 'credits', () => host.run(game.dispatch({ type: 'BuyPhrasebook' })), { id: 'btn-phrasebook', class: 'slip-go', disabled: b.blocked !== null }))),
  );
}
