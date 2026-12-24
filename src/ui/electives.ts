import {
  abandonElectiveCommand,
  BOARD_WORDS,
  electiveBoard,
  electivePreview,
  HISTORY_WORDS,
  liveryPicker,
  modulePlans,
  priceHistory,
  REFUSAL_WORDS,
  refusalText,
  startElectiveCommand,
  YARD_MODULE_WORDS,
  type ElectiveChoice,
  type ElectiveHudView,
} from '../application/elective-views.ts';
import { STANDARD_LIVERY, type ElectiveCondition } from '../domain/state.ts';
import { liverySwaps, liveryTable, PALETTE_RAMPS, repaint, type LiveryTable } from '../render/livery.ts';
import { resourceIcon } from '../application/menu-views.ts';
import { h } from './dom.ts';
import { spritePicture } from './hub.ts';
import { drawSprite, hasSprite } from './icons.ts';
import type { PanelHost } from './panels.ts';
import { btn, confirmBtn, detailPane, facts, ico, listDetail, listHead, listRow, note, segmented, type Fact, type IconName } from './sheet.ts';
import './electives.css';

/**
 * Ticket U2's screens (M8-ENDGAME-UI-BOARD; docs/design/endgame-side-quests-2026-12.md §4.2, §4.3, §4.5, §3.7): the
 * Station > Charter board, the run's HUD box, the Hangar's livery picker, the Market's price history and the yard's
 * module plans. Every number is a view's from src/application/elective-views.ts; every button sends a command through
 * the game (StartElective, AbandonElective, SetLivery, QueueModule): refusals come back in W1's words.
 */

const fmt = (n: number): string => n.toLocaleString('en-US');

/** A command's result with its refusal in the words table's wording. */
function worded(r: ReturnType<PanelHost['game']['dispatch']>): { ok: boolean; detail?: string } {
  return r.ok ? { ok: true } : { ok: false, detail: refusalText(r.code, r.detail) };
}

// ---------- Station > Charter ----------

/** Whether the docked station shows a Charter tab (the charter signed, electives listed here). */
export const charterTabShown = (host: Pick<PanelHost, 'game'>): boolean => electiveBoard(host.game.content, host.game.state) !== null;

/** The choice remembered for an elective on this page (tier, option, conditions), normalised by the preview. */
function choiceOf(host: PanelHost, id: string): ElectiveChoice {
  const conds = host.mem.get(`el.cond.${id}`);
  return { elective: id, tier: Number(host.mem.get(`el.tier.${id}`) ?? 1), option: host.mem.get(`el.option.${id}`) ?? null, conditions: conds ? (conds.split(',') as ElectiveCondition[]) : [] };
}

export function electiveBoardPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const board = electiveBoard(game.content, game.state);
  if (board === null) return note('');
  const focus = host.pick(board.rows.map((r) => `el:${r.id}`));
  const list: HTMLElement[] = [listHead(BOARD_WORDS.heading.toUpperCase())];
  const elsewhere = board.active !== null && !board.rows.some((r) => r.running);
  if (elsewhere) list.push(note(BOARD_WORDS.runningElsewhere.replace('{name}', board.active!.name).replace('{tier}', String(board.active!.tier)), 'warn', 'elective-elsewhere'));
  for (const r of board.rows) {
    list.push(listRow({ key: `el:${r.id}`, icon: r.locked !== null ? 'lock' : 'objective', label: r.name, sub: r.board, badge: r.running ? BOARD_WORDS.running : r.bestTier > 0 ? `T${r.bestTier}` : null, badgeTone: r.running ? 'gold' : r.bestTier > 0 ? 'good' : null, dim: r.locked !== null, attrs: { 'data-elective': r.id } }, focus === `el:${r.id}`, (k) => host.select(k)));
  }
  const row = board.rows.find((r) => `el:${r.id}` === focus);
  const detail = row ? electiveDetail(host, row.id, row.running) : note('');
  return listDetail(list, detail, host.showDetail, () => host.toList(), 'charter');
}

function electiveDetail(host: PanelHost, id: string, running: boolean): HTMLElement {
  const { game } = host;
  const p = electivePreview(game.content, game.state, choiceOf(host, id))!;
  const run = game.state.electives.active;
  if (running && run !== null) {
    // The run under way: its tier, its conditions kept or broken, and Abandon (nothing earned is lost).
    return detailPane({
      icon: 'objective',
      title: p.name,
      kind: `${BOARD_WORDS.running} · ${BOARD_WORDS.tiers[run.tier - 1] ?? ''}`,
      text: p.summary,
      body: [
        facts(run.conditions.map((c): Fact => ({ icon: run.broken.includes(c) ? 'warn' : 'objective', text: run.broken.includes(c) ? BOARD_WORDS.broken.replace('{condition}', p.conditions.find((x) => x.id === c)!.name) : p.conditions.find((x) => x.id === c)!.name, tone: run.broken.includes(c) ? 'warn' : 'good' }))),
        note(BOARD_WORDS.abandonConfirm),
      ],
      actions: [confirmBtn(BOARD_WORDS.abandon, BOARD_WORDS.abandon, { id: 'btn-elective-abandon' }, () => host.run(worded(game.dispatch(abandonElectiveCommand()))), 'close')],
      id: 'elective-detail',
    });
  }
  const c = p.choice;
  const remember = (next: ElectiveChoice): void => {
    host.mem.set(`el.tier.${id}`, String(next.tier));
    if (next.option !== null) host.mem.set(`el.option.${id}`, next.option);
    host.mem.set(`el.cond.${id}`, next.conditions.join(','));
    host.rerender();
  };
  const tierPick = segmented(BOARD_WORDS.tierLabel, p.tiers.map((t) => ({ key: String(t.tier), text: String(t.tier), attrs: { 'data-tier': String(t.tier), 'aria-label': t.label } })), String(c.tier), (k) => {
    const tier = Number(k);
    remember({ ...c, tier, conditions: tier === 5 ? c.conditions : c.conditions.filter((x) => x !== 'max-threat') });
  });
  const optionPick = p.options.length === 0 ? null : segmented(BOARD_WORDS.optionLabel, p.options.map((o) => ({ key: o.id, text: o.label, disabled: o.blocked !== null, attrs: { 'data-option': o.id, title: o.blocked ?? o.label } })), c.option ?? '', (k) => remember({ ...c, option: k }));
  const conds = h(
    'div',
    { class: 'el-conds', role: 'group', 'aria-label': 'Conditions' },
    ...p.conditions.map((x) =>
      h(
        'div',
        { class: `el-cond${x.offered ? '' : ' off'}`, 'data-condition': x.id },
        h('button', { type: 'button', 'aria-pressed': String(x.on), disabled: !x.offered, title: x.offered ? x.rule : REFUSAL_WORDS['elective-condition']!, click: () => {
          const on = !x.on;
          const conditions = on ? [...c.conditions, x.id] : c.conditions.filter((k) => k !== x.id);
          remember({ ...c, conditions, tier: x.id === 'max-threat' && on ? 5 : c.tier });
        } }, x.name),
        h('span', { class: 'el-rule' }, x.offered ? x.rule : REFUSAL_WORDS['elective-condition']!),
      ),
    ),
  );
  const start = startElectiveCommand(c);
  const blocked = p.blocked;
  return detailPane({
    icon: 'objective',
    title: p.name,
    kind: `${BOARD_WORDS.tiers[c.tier - 1]} · ${p.record}`,
    text: p.summary,
    body: [
      h('div', { class: 'el-pick' }, h('span', { class: 'el-pick-label' }, BOARD_WORDS.tierLabel), tierPick),
      optionPick === null ? null : h('div', { class: 'el-pick' }, h('span', { class: 'el-pick-label' }, BOARD_WORDS.optionLabel), optionPick),
      listHead(BOARD_WORDS.conditionsHead),
      conds,
      h('dl', { class: 'el-facts', id: 'elective-facts' }, ...p.facts.flatMap((f) => [h('dt', {}, f.label), h('dd', { class: f.tone ?? '', 'data-fact': f.label }, f.text)])),
      p.firstClear !== null ? note(p.firstClear, 'good', 'elective-first-clear') : null,
      blocked !== null ? note(blocked, 'warn', 'elective-blocked') : null,
    ],
    actions: [btn(BOARD_WORDS.start, 'objective', () => host.run(worded(game.dispatch(start))), { id: 'btn-elective-start', 'data-start': id, 'data-pay': String(p.quote.credits), disabled: blocked !== null }, true)],
    id: 'elective-detail',
  });
}

// ---------- The run's HUD box ----------

/**
 * The run's box under the objective chip (Hud.setElective draws it): tier, the elective, its objective, each condition
 * kept or broken, and Abandon (asked twice; the second ask says what is lost).
 */
export function runBox(view: ElectiveHudView, armed: boolean, onAbandon: () => void, onArm: (armed: boolean) => void): HTMLElement[] {
  const line = h(
    'div',
    { class: 'el-run-line' },
    h('b', { class: 'el-run-tier', 'aria-label': view.tierLabel }, view.tierShort),
    h('span', { class: 'el-run-name' }, view.name),
    view.objective ? h('span', { class: 'el-run-obj' }, view.objective) : null,
    h('button', { type: 'button', class: 'el-run-abandon', id: 'btn-run-abandon', 'aria-expanded': String(armed), click: () => onArm(!armed) }, BOARD_WORDS.abandon),
  );
  const out: HTMLElement[] = [line];
  if (view.conditions.length > 0) {
    out.push(h('div', { class: 'el-run-conds' }, ...view.conditions.map((c) => h('span', { class: c.kept ? 'kept' : 'broken', 'data-run-condition': c.id, 'aria-label': `${c.name}: ${c.kept ? 'kept' : 'broken'}` }, ico(c.kept ? 'objective' : 'warn'), h('span', {}, c.note ? `${c.name} ${c.note}` : c.name)))));
  }
  if (armed) out.push(h('div', { class: 'el-run-confirm', role: 'alertdialog', 'aria-label': BOARD_WORDS.abandonConfirm }, h('span', {}, BOARD_WORDS.abandonConfirm), h('button', { type: 'button', id: 'btn-run-abandon-yes', class: 'warn', click: onAbandon }, BOARD_WORDS.abandon), h('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Keep the run', click: () => onArm(false) }, ico('close'))));
  return out;
}

// ---------- Hangar: the livery picker ----------

/** The picker under a ship's detail in the Hangar (null when there is nothing to pick). */
export function liveryBlock(host: PanelHost, ship: string): HTMLElement | null {
  const { game } = host;
  const v = liveryPicker(game.content, game.state, ship);
  if (v === null) return null;
  return h(
    'div',
    { class: 'el-livery', 'data-livery-ship': ship },
    listHead(v.heading.toUpperCase()),
    h('div', { class: 'chips', role: 'group', 'aria-label': v.heading }, ...v.options.map((o) => h('button', { type: 'button', 'aria-pressed': String(o.on), 'data-livery': o.id, disabled: o.blocked !== null && !o.on, title: o.blocked ?? o.name, click: () => { if (!o.on) host.run(worded(game.dispatch({ type: 'SetLivery', ship, livery: o.id }))); } }, o.blocked !== null && !o.on ? ico('lock') : null, swatch(game.content, o.id), o.name))),
    v.note !== null ? note(v.note, 'warn') : null,
  );
}

/** The body and trim ramps a swatch shows (a hull's main plate and its accent; A1 sends them to different ramps). */
const SWATCH_RAMPS = ['steel', 'industrial-ochre'] as const;

/** A livery's two colours, body and trim (the middle tone of each ramp it paints them with): seen before it is worn. */
function swatch(content: unknown, livery: string): HTMLElement {
  const swaps = liverySwaps(content, livery);
  const tone = (ramp: string): string => {
    const r = PALETTE_RAMPS[swaps[ramp] ?? ramp] ?? PALETTE_RAMPS[ramp] ?? [];
    return r[Math.floor(r.length / 2)] ?? 'transparent';
  };
  return h('span', { class: 'el-swatch', 'aria-hidden': 'true' }, ...SWATCH_RAMPS.map((r) => h('span', { style: `background:${tone(r)}` })));
}

/** A livery's colour lookups, made once each (A1's `liveryTable`). */
const TABLES = new Map<string, LiveryTable>();

/**
 * The Hangar's picture of one of your ships in the livery it wears (A1's repaint over the drawn sprite, src/render/livery.ts):
 * the standard paint, or a ship this build cannot draw, is the plain picture.
 */
export function liveryPicture(host: PanelHost, ship: string, sprite: string, box: number): HTMLElement {
  const { game } = host;
  const livery = liveryPicker(game.content, game.state, ship)?.current ?? STANDARD_LIVERY;
  const pass = liveryPass(game.content, livery);
  if (pass === null || !hasSprite(sprite)) return spritePicture(sprite, box, 'ship', 'ours');
  const canvas = h('canvas', { class: 'sprite-pic', 'aria-hidden': 'true', 'data-livery-picture': livery });
  drawSprite(canvas, sprite, box, 'ours', pass);
  return canvas;
}

/**
 * The flown ship's livery and its repaint pass, read as the Hangar reads it (`liveryPicker`'s current): the Ship page's
 * and the Workshop's figure (M8-ENDGAME-POLISH-01). The pass is null for the standard paint. Render only.
 */
export function flownLivery(host: Pick<PanelHost, 'game'>): { readonly livery: string; readonly pass: ((ctx: CanvasRenderingContext2D) => void) | null } {
  const { game } = host;
  const livery = liveryPicker(game.content, game.state, game.state.activeShipId)?.current ?? STANDARD_LIVERY;
  return { livery, pass: liveryPass(game.content, livery) };
}

/**
 * A livery's repaint as a last pass over a drawn picture (A1's `liveryTable` and `repaint`, src/render/livery.ts): the
 * Hangar's ship and Dock Nine's exhibition board (M8-ENDGAME Z1). Null for the standard paint or a livery with no swaps.
 */
export function liveryPass(content: unknown, livery: string): ((ctx: CanvasRenderingContext2D) => void) | null {
  const swaps = livery === STANDARD_LIVERY ? {} : liverySwaps(content, livery);
  if (Object.keys(swaps).length === 0) return null;
  const key = `${livery}|${JSON.stringify(swaps)}`;
  const table = TABLES.get(key) ?? liveryTable(swaps);
  TABLES.set(key, table);
  return (ctx) => {
    const img = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
    img.data.set(repaint(img.data, null, table).colour);
    ctx.putImageData(img, 0, 0);
  };
}

// ---------- Market: price history ----------

/** Whether the Market offers its price history (4.4's reward). */
export const historyShown = (host: Pick<PanelHost, 'game'>): boolean => priceHistory(host.game.content, host.game.state) !== null;

/** The button that opens the history, under the goods for sale. */
export function historyButton(host: PanelHost): HTMLElement {
  return btn(HISTORY_WORDS.open, 'journal', () => { host.mem.set('market.view', 'history'); host.setFocus(null); host.rerender(); }, { id: 'btn-price-history', class: 'wide' });
}

/** The price history page: goods on the left, every remembered station's last prices on the right. */
export function historyPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const v = priceHistory(game.content, game.state)!;
  const focus = host.pick(v.goods.map((g) => `ph:${g.resource}`));
  const back = btn(HISTORY_WORDS.close, 'back', () => { host.mem.delete('market.view'); host.setFocus(null); host.rerender(); }, { id: 'btn-price-history-close', class: 'wide' });
  const list: HTMLElement[] = [back, listHead(HISTORY_WORDS.head)];
  if (v.goods.length === 0) list.push(note(HISTORY_WORDS.empty));
  for (const g of v.goods) list.push(listRow({ key: `ph:${g.resource}`, icon: resourceIcon(g.resource) as IconName, label: g.name, sub: g.stations === 1 ? HISTORY_WORDS.kindOne : HISTORY_WORDS.kind.replace('{n}', String(g.stations)), badge: `${fmt(g.best)} Cr`, attrs: { 'data-history': g.resource } }, focus === `ph:${g.resource}`, (k) => host.select(k)));
  const good = v.goods.find((g) => `ph:${g.resource}` === focus);
  const detail = good
    ? detailPane({
        icon: resourceIcon(good.resource) as IconName,
        title: good.name,
        kind: good.stations === 1 ? HISTORY_WORDS.kindOne : HISTORY_WORDS.kind.replace('{n}', String(good.stations)),
        body: [
          h('table', { class: 'el-history', id: 'price-history' }, h('thead', {}, h('tr', {}, h('th', {}, 'Station'), h('th', {}, 'Paid'), h('th', {}, 'Asked'), h('th', {}, 'Stock'), h('th', {}, 'Seen'))), h('tbody', {}, ...v.rows[good.resource]!.map((r) => h('tr', { class: r.here ? 'here' : '' }, h('td', {}, h('span', {}, r.station), r.system ? h('span', { class: 'sys' }, r.system) : null), h('td', {}, fmt(r.unitSell)), h('td', {}, fmt(r.unitBuy)), h('td', {}, fmt(r.stock)), h('td', {}, r.seen))))),
          note(HISTORY_WORDS.note),
        ],
      })
    : detailPane({ icon: 'market', title: HISTORY_WORDS.open, text: v.goods.length === 0 ? HISTORY_WORDS.empty : HISTORY_WORDS.pick });
  return listDetail(list, detail, host.showDetail, () => host.toList(), 'price-history');
}

// ---------- Yard: module plans ----------

/** The yard's module plans (W1's "Module plans"), each with its bill and Queue (QueueModule); nothing when content has none. */
export function moduleRows(host: PanelHost, building: string): HTMLElement[] {
  const { game } = host;
  const colony = game.state.colonies.find((c) => c.buildings.some((b) => b.id === building));
  if (colony === undefined) return [];
  const plans = modulePlans(game.content, game.state, colony, building);
  if (plans.length === 0) return [];
  const open = host.mem.get(`yard.modules.${building}`) === 'open';
  const ready = plans.filter((p) => p.blocked === null).length;
  const out: HTMLElement[] = [
    // CANDIDATE words (U2): the count line, as the hull plans' "Build plans: {n} ready of {m}".
    h('div', { class: 'job-row' }, ico('workshop'), h('span', { class: 'grow li-sub' }, `${YARD_MODULE_WORDS.head}: ${ready} ready of ${plans.length} · to your locker`), btn(open ? 'Hide plans' : 'Show plans', null, () => { host.mem.set(`yard.modules.${building}`, open ? 'shut' : 'open'); host.rerender(); }, { id: 'btn-yard-modules', 'aria-expanded': String(open) })),
  ];
  for (const p of open ? plans : []) {
    const bill = `${p.lines.map((l) => `${l.need} ${l.name.toLowerCase()}${l.missing > 0 ? ` (short ${l.missing})` : ''}`).join(', ')} + ${fmt(p.credits)} Cr · ${p.minutes} active min`;
    out.push(h('div', { class: 'job-row', 'data-module-plan': p.plan }, ico('workshop'), h('span', { class: 'grow' }, h('span', { class: 'li-label' }, `${p.name} (${p.kind})`), h('span', { class: 'li-sub' }, bill), p.blocked ? h('span', { class: 'li-sub warn' }, p.blocked) : null), btn('Queue', null, () => host.run(worded(game.dispatch({ type: 'QueueModule', building, plan: p.plan }))), { 'data-queue-module': p.plan, disabled: p.blocked !== null }, true)));
  }
  return out;
}

