import { selectLessonLog } from '../application/coach.ts';
import { CODEX_TABS, selectCargo, selectCodexBook, shipSprite, type CodexEntry, type CodexTab } from '../application/menu-views.ts';
import { CATEGORY_ICON, CATEGORY_LABEL, CATEGORY_SHORT, isMessageFilter, MESSAGE_FILTERS, selectMessageHistory, type MessageFilter } from '../application/message-views.ts';
import { courseBlocker, courseWaypoint, missionMarkers, selectReachMap, selectSectorMap, selectSystemMap } from '../application/navigation.ts';
import { objectiveIcon, selectColonies, selectColony, selectFleetShips, selectJournal, selectShipStatus, selectTransmissionLog, selectTransmissionReplay, type AdviceCode, type FleetShipView, type HudIcon, type JobOption } from '../application/selectors.ts';
import { MESSAGE_LOG_SIZE } from '../domain/message-log.ts';
import { replayBlocker } from '../domain/tutorial.ts';
import { plainText } from '../application/text-layout.ts';
import { h } from './dom.ts';
import { drawSprite, drawSpriteScaled, hasSprite } from './icons.ts';
import { drawReach, drawSector, drawSystem, ROCK_COLOUR } from './map-draw.ts';
import type { Open, PanelHost } from './panels.ts';
import { pilotEditor, pilotFace } from './pilot.ts';
import { glyphText, itemPicture, platePicture } from './art-pictures.ts';
import { portraitFull, portraitSmall } from './portraits.ts';
import { richText } from './rich-text.ts';
import { settingsBody } from './settings.ts';
import { btn, detailPane, facts, gaugeChip, ico, listDetail, listHead, listRow, meter, note, pcSize, picBox, segmented, type Fact, type IconName, type TabItem } from './sheet.ts';

/**
 * The ship menu hub (M5-UI-02): it replaces the pause menu and pauses the game as before. An icon rail (Journal, Map,
 * Ship, Cargo, Fleet, Claims, Codex, Settings, and Crew kept for later); each page is a list with the focused item's
 * detail. Remote orders (fleet jobs, pinning, a course) go through the same commands as before; the Ship and Cargo
 * pages are read-only views.
 */

export type HubTab = 'journal' | 'map' | 'ship' | 'cargo' | 'fleet' | 'claims' | 'codex' | 'settings';

export const HUB_TABS: readonly { readonly tab: HubTab; readonly id: string; readonly icon: HudIcon; readonly label: string; readonly sub: string }[] = [
  { tab: 'journal', id: 'btn-journal', icon: 'journal', label: 'Journal', sub: 'missions' },
  { tab: 'map', id: 'btn-menu-map', icon: 'map', label: 'Map', sub: 'system' },
  { tab: 'ship', id: 'btn-ship', icon: 'ship', label: 'Ship', sub: 'status' },
  { tab: 'cargo', id: 'btn-cargo', icon: 'cargo', label: 'Cargo', sub: '' },
  { tab: 'fleet', id: 'btn-fleet', icon: 'fleet', label: 'Fleet', sub: '' },
  { tab: 'claims', id: 'btn-claims', icon: 'claims', label: 'Claims', sub: '' },
  { tab: 'codex', id: 'btn-codex', icon: 'codex', label: 'Codex', sub: 'creatures' },
  { tab: 'settings', id: 'btn-settings', icon: 'settings', label: 'Settings', sub: '' },
];

type HubOpen = Extract<Open, { kind: 'menu' }>;
const fmt = (n: number): string => n.toLocaleString('en-US');

/** The header's icon tabs for a hub page (Journal: missions, lessons, comms, messages; Map: sector, system, Reach; Codex: five). */
export function hubTabs(host: PanelHost, o: HubOpen): TabItem[] {
  const sub = (s: string) => (): void => host.go({ kind: 'menu', tab: o.tab, sub: s });
  if (o.tab === 'journal') {
    const comms = selectTransmissionLog(host.game.content, host.game.state).length;
    const messages = host.game.state.messageLog.length;
    return [
      { id: 'journal-tab-missions', icon: 'objective', label: 'Missions', selected: o.sub === 'missions', onClick: sub('missions') },
      { id: 'btn-lessons', icon: 'lesson', label: 'Lessons', selected: o.sub === 'lessons', onClick: sub('lessons') },
      { id: 'btn-messages', icon: 'comms', label: 'Comms', selected: o.sub === 'comms', onClick: sub('comms'), aria: comms > 0 ? `Comms (${comms})` : 'Comms' },
      { id: 'journal-tab-messages', icon: 'journal', label: 'Messages', selected: o.sub === 'messages', onClick: sub('messages'), aria: messages > 0 ? `Messages (${messages})` : 'Messages' },
    ];
  }
  if (o.tab === 'map') {
    const to = (s: string) => (): void => {
      host.mem.delete('map.selected');
      if (s === 'sector') host.mem.set('map.sector', host.game.state.sectorId);
      host.go({ kind: 'menu', tab: 'map', sub: s });
    };
    return [
      { id: 'map-tab-sector', icon: 'map', label: 'Sector', selected: o.sub === 'sector', onClick: to('sector') },
      { id: 'map-tab-system', icon: 'gate', label: 'System', selected: o.sub === 'system', onClick: to('system') },
      { id: 'map-tab-reach', icon: 'codex', label: 'Reach', selected: o.sub === 'reach', aria: 'The Reach', onClick: to('reach') },
    ];
  }
  if (o.tab === 'codex') {
    const ICON: Record<CodexTab, HudIcon> = { creatures: 'creature', peoples: 'people', rocks: 'rock', languages: 'language', ships: 'ship', factions: 'faction' };
    const LABEL: Record<CodexTab, string> = { creatures: 'Creatures', peoples: 'Peoples', rocks: 'Rocks', languages: 'Languages', ships: 'Ships', factions: 'Factions' };
    return CODEX_TABS.map((t) => ({ id: t === 'factions' ? 'btn-standing' : `codex-tab-${t}`, icon: ICON[t], label: LABEL[t], selected: o.sub === t, onClick: sub(t) }));
  }
  return [];
}

export function hubBody(host: PanelHost, o: HubOpen): { body: HTMLElement; chips?: HTMLElement[] } {
  switch (o.tab) {
    case 'journal':
      return { body: o.sub === 'lessons' ? lessonsPage(host) : o.sub === 'comms' ? commsPage(host) : o.sub === 'messages' ? messagesPage(host) : journalPage(host) };
    case 'map':
      return { body: mapPage(host, o.sub as 'sector' | 'system' | 'reach') };
    case 'ship':
      return { body: shipPage(host) };
    case 'cargo':
      return cargoPage(host);
    case 'fleet':
      return { body: fleetPage(host) };
    case 'claims':
      return { body: claimsPage(host) };
    case 'codex':
      return { body: codexPage(host, o.sub as CodexTab) };
    case 'settings':
      return { body: settingsPage(host) };
  }
}

// ---------- Pictures ----------

/** A sprite drawn as large as whole pixels allow in a `box` square, or a kind icon when the atlas has none. */
export function spritePicture(id: string | null, box: number, fallback: IconName): HTMLElement {
  if (id !== null && hasSprite(id)) {
    const canvas = h('canvas', { class: 'sprite-pic', 'aria-hidden': 'true' });
    drawSprite(canvas, id, box);
    return canvas;
  }
  return h('div', { class: 'pic-fallback', style: `width:${box}px;height:${box}px` }, ico(fallback, 24));
}

export interface SocketMark {
  readonly slot: string;
  readonly type: string;
  readonly label: string;
  readonly selected: boolean;
  readonly filled: boolean;
  /** An extra spot not opened yet (M6-HARDPOINTS-02): drawn as a capped socket with a lock. */
  readonly locked?: boolean;
  readonly onClick: () => void;
}

const SOCKET_ICON: Record<string, HudIcon> = { weapon: 'attack', mining: 'mine', utility: 'workshop' };

/** Closest two socket centres may sit (CSS px): more than half a 44 px socket, so a tap on either centre hits that one. */
const SOCKET_GAP = 34;

/**
 * Push sockets whose anchors sit closer than SOCKET_GAP apart (two extra spots side by side, two emitters at the nose)
 * away from each other until each centre is its own, inside the figure. Small moves; the order of `at` is kept.
 */
function spreadSockets(at: { x: number; y: number }[], box: number): void {
  const edge = 16;
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (let i = 0; i < at.length; i++) {
      for (let j = i + 1; j < at.length; j++) {
        const a = at[i]!;
        const b = at[j]!;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= SOCKET_GAP) continue;
        if (d < 0.5) [dx, dy, d] = [1, 0, 1];
        const push = (SOCKET_GAP - d) / 2 + 0.5;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
        moved = true;
      }
    }
    for (const p of at) {
      p.x = Math.max(edge, Math.min(box - edge, p.x));
      p.y = Math.max(edge, Math.min(box - edge, p.y));
    }
    if (!moved) return;
  }
}

/**
 * The ship as a silhouette with its sockets (the Ship page and the Workshop): the sprite at a whole scale, each socket
 * on the art anchor named after its slot when there is one, otherwise beside the hull. Tapping a socket only selects it.
 */
export function shipFigure(host: PanelHost, hullId: string, fitted: readonly string[], sockets: readonly SocketMark[], box: number): HTMLElement {
  const id = shipSprite(host.game.content, hullId, fitted);
  const meta = host.sprite(id);
  const wrap = h('div', { class: 'ship-fig', style: `width:${box}px;height:${box}px` }, spritePicture(id, box, 'ship'));
  const k = meta ? Math.max(1, Math.min(4, Math.floor((box - 16) / Math.max(meta.size[0], meta.size[1])))) : 1;
  const left = meta ? (box - meta.size[0] * k) / 2 : box / 2;
  const top = meta ? (box - meta.size[1] * k) / 2 : box / 2;
  let spare = 0;
  const loose = sockets.filter((s) => !meta?.anchors.some((a) => a.id === s.slot)).length;
  const at = sockets.map((s) => {
    const a = meta?.anchors.find((x) => x.id === s.slot);
    if (a && meta) return { x: left + (meta.pivot[0] + a.x) * k, y: top + (meta.pivot[1] + a.y) * k };
    // Beside the hull: alternate sides, spread down the height.
    const i = spare++;
    return { x: i % 2 === 0 ? 20 : box - 20, y: 24 + Math.floor(i / 2) * Math.min(48, (box - 48) / Math.max(1, Math.ceil(loose / 2) - 1 || 1)) };
  });
  spreadSockets(at, box);
  sockets.forEach((s, i) => {
    const { x, y } = at[i]!;
    wrap.append(
      h(
        'button',
        { type: 'button', class: `socket${s.selected ? ' on' : ''}${s.filled ? ' filled' : ''}${s.locked ? ' locked' : ''}`, 'data-socket': s.slot, ...(s.locked ? { 'data-extra-spot': s.slot } : {}), 'aria-pressed': String(s.selected), 'aria-label': `${s.slot}: ${s.label}`, title: `${s.slot}: ${s.label}`, style: `left:${Math.round(x)}px;top:${Math.round(y)}px`, click: s.onClick },
        ico(s.locked ? 'lock' : (SOCKET_ICON[s.type] ?? 'workshop')),
      ),
    );
  });
  return wrap;
}

/**
 * The Workshop's socket buttons beside the ship (M6-UI-MOBILE-01): rows 2 px and lanes 6 px further apart than a button
 * is wide (44 px on a phone, 64 px on a desktop monitor, from menus.css), 10 px clear of the hull, the hull at most
 * 12 CSS px per sprite pixel.
 */
const CALLOUT = { row: 2, lane: 6, gap: 10, maxScale: 12 } as const;
const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * The Workshop's ship (M6-UI-MOBILE-01, owner: "for the ship to be bigger"; the icons "all hard to see. It's all
 * covered"): the hull as large as its column allows at a whole number of device pixels per sprite pixel (never
 * smoothed), and its sockets in a column on each side of it, each joined to its anchor on the hull by a thin leader
 * line with a tick, so neither hides the other. A socket goes to the side of the hull its anchor is on (centre-line
 * anchors fill the shorter side), in the anchors' top-to-bottom order, pushed apart to 46 px rows; a side with more
 * sockets than rows uses a second, staggered lane. Laid out when the column is measured and again when it resizes.
 * Tapping a socket only selects it, as on shipFigure.
 */
export function shipCallout(host: PanelHost, hullId: string, fitted: readonly string[], sockets: readonly SocketMark[]): HTMLElement {
  const id = shipSprite(host.game.content, hullId, fitted);
  const meta = host.sprite(id);
  const canvas = h('canvas', { class: 'sprite-pic', 'aria-hidden': 'true' }) as HTMLCanvasElement;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'leaders');
  svg.setAttribute('aria-hidden', 'true');
  const buttons = sockets.map((s) =>
    h(
      'button',
      { type: 'button', class: `socket${s.selected ? ' on' : ''}${s.filled ? ' filled' : ''}${s.locked ? ' locked' : ''}`, 'data-socket': s.slot, ...(s.locked ? { 'data-extra-spot': s.slot } : {}), 'aria-pressed': String(s.selected), 'aria-label': `${s.slot}: ${s.label}`, title: `${s.slot}: ${s.label}`, click: s.onClick },
      ico(s.locked ? 'lock' : (SOCKET_ICON[s.type] ?? 'workshop')),
    ),
  );
  const fallback = hasSprite(id) ? null : h('div', { class: 'pic-fallback', style: 'position:absolute;inset:0' }, ico('ship', 24));
  const wrap = h('div', { class: 'ship-fig callout', 'data-hull': hullId }, fallback ?? canvas, svg, ...buttons);
  let done = '';
  const layout = (): void => {
    if (!wrap.isConnected) {
      observer.disconnect();
      return;
    }
    const W = Math.floor(wrap.clientWidth);
    const H = Math.floor(wrap.clientHeight);
    const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
    const key = `${W}x${H}@${dpr}`;
    if (W === 0 || H === 0 || key === done) return;
    done = key;
    const sw = meta?.size[0] ?? 32;
    const sh = meta?.size[1] ?? 32;
    const pivot = meta?.pivot ?? [sw / 2, sh / 2];
    const size = buttons[0]?.offsetWidth || 44;
    const rowH = size + CALLOUT.row;
    const laneW = size + CALLOUT.lane;
    // Which side each socket goes to, from where its anchor sits on the hull.
    let count = [0, 0];
    const marks = sockets.map((s, i) => {
      const a = meta?.anchors.find((x) => x.id === s.slot);
      const fx = a ? pivot[0] + a.x : null;
      const fy = a ? pivot[1] + a.y : sh / 2;
      const side = fx === null || Math.abs(fx - sw / 2) < 1 ? (count[0]! <= count[1]! ? 0 : 1) : fx < sw / 2 ? 0 : 1;
      count = side === 0 ? [count[0]! + 1, count[1]!] : [count[0]!, count[1]! + 1];
      return { i, side, fx, fy, x: 0, y: 0 };
    });
    const rows = Math.max(1, Math.floor((H - 4) / rowH));
    const lanes = sockets.length === 0 ? 0 : Math.max(1, Math.ceil(Math.max(count[0]!, count[1]!) / rows));
    const margin = lanes === 0 ? 8 : lanes * laneW + CALLOUT.gap;
    // The hull at the largest whole device scale that fits between the socket columns.
    const scale = Math.max(1, Math.min(CALLOUT.maxScale * dpr, Math.floor(Math.min(((W - 2 * margin) * dpr) / sw, ((H - 12) * dpr) / sh))));
    const k = scale / dpr;
    if (!fallback) drawSpriteScaled(canvas, id, W, H, scale, dpr);
    canvas.dataset['scale'] = `${scale}`;
    canvas.dataset['dpr'] = `${dpr}`;
    const ox = Math.round((W * dpr - sw * scale) / 2) / dpr;
    const oy = Math.round((H * dpr - sh * scale) / 2) / dpr;
    for (const m of marks) {
      m.x = m.fx === null ? (m.side === 0 ? ox : ox + sw * k) : ox + m.fx * k;
      m.y = oy + m.fy * k;
    }
    svg.replaceChildren();
    for (const side of [0, 1]) {
      const col = marks.filter((m) => m.side === side).sort((a, b) => a.y - b.y || a.i - b.i);
      const step = rowH / Math.max(1, lanes);
      const top = size / 2 + 2;
      const bottom = H - size / 2 - 2;
      const ys = col.map((m) => m.y);
      for (let j = 0; j < ys.length; j++) ys[j] = Math.max(ys[j]!, j === 0 ? top : ys[j - 1]! + step);
      for (let j = ys.length - 1; j >= 0; j--) ys[j] = Math.min(ys[j]!, j === ys.length - 1 ? bottom : ys[j + 1]! - step);
      for (let j = 0; j < ys.length; j++) ys[j] = Math.max(ys[j]!, j === 0 ? top : ys[j - 1]! + step);
      col.forEach((m, j) => {
        const lane = j % Math.max(1, lanes);
        const edge = side === 0 ? ox - CALLOUT.gap - size / 2 - lane * laneW : ox + sw * k + CALLOUT.gap + size / 2 + lane * laneW;
        const x = Math.max(size / 2, Math.min(W - size / 2, edge));
        const y = Math.round(ys[j]!);
        const button = buttons[m.i]!;
        button.style.left = `${Math.round(x)}px`;
        button.style.top = `${y}px`;
        // The leader: from the socket's plate to its anchor on the hull, ending in a small tick.
        const s = sockets[m.i]!;
        const g = document.createElementNS(SVG_NS, 'g');
        g.setAttribute('class', `${s.filled ? 'filled' : ''}${s.locked ? ' locked' : ''}${s.selected ? ' on' : ''}`.trim());
        const line = document.createElementNS(SVG_NS, 'line');
        // The visible plate is inset 9 px (menus.css .socket::before; 12 px for the larger PC socket).
        const plate = size / 2 - (size > 50 ? 12 : 9);
        const from = Math.round(x + (side === 0 ? plate : -plate));
        line.setAttribute('x1', String(from + 0.5));
        line.setAttribute('y1', String(y + 0.5));
        line.setAttribute('x2', String(Math.round(m.x) + 0.5));
        line.setAttribute('y2', String(Math.round(m.y) + 0.5));
        const tick = document.createElementNS(SVG_NS, 'rect');
        tick.setAttribute('x', String(Math.round(m.x) - 1));
        tick.setAttribute('y', String(Math.round(m.y) - 1));
        tick.setAttribute('width', '3');
        tick.setAttribute('height', '3');
        g.append(line, tick);
        svg.append(g);
      });
    }
  };
  const observer = new ResizeObserver(layout);
  observer.observe(wrap);
  return wrap;
}

// ---------- Journal ----------

function journalPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectJournal(game.content, game.state);
  const keys = [...view.active.map((m) => `m:${m.id}`), ...view.completed.map((c) => `done:${c.code}`)];
  const focus = host.pick(keys);
  const list: HTMLElement[] = [];
  if (view.comms > 0) list.push(note(`${view.comms} call${view.comms === 1 ? '' : 's'} waiting: tap COMMS on the flight screen.`, 'good'));
  if (view.active.length === 0) list.push(note('No jobs in the journal. Station boards always have work.'));
  for (const m of view.active) {
    const required = m.objectives.filter((x) => !x.optional);
    const next = m.objectives.find((x) => !x.done);
    const def = next ? game.content.missions.get(m.id)!.stages.flatMap((s) => s.objectives).find((x) => x.id === next.id) : undefined;
    list.push(listRow({ key: `m:${m.id}`, icon: def ? objectiveIcon(def) : 'objective', label: m.title, sub: m.pinned ? 'Pinned' : m.code, badge: `${required.filter((x) => x.done).length}/${required.length}`, badgeTone: m.pinned ? 'gold' : null, attrs: { 'data-mission': m.id, 'data-text': `${m.code} ${m.title}${m.pinned ? ' · pinned' : ''}` } }, focus === `m:${m.id}`, (k) => host.select(k)));
  }
  if (view.completed.length > 0) list.push(listHead('DONE'));
  for (const c of view.completed) list.push(listRow({ key: `done:${c.code}`, icon: 'objective', label: c.title, sub: c.code, badge: '✓', badgeTone: 'good', dim: true, attrs: { 'data-text': `${c.code} ${c.title} · done` } }, focus === `done:${c.code}`, (k) => host.select(k)));
  let detail: HTMLElement = note('Nothing to show.');
  const m = view.active.find((x) => `m:${x.id}` === focus);
  const done = view.completed.find((x) => `done:${x.code}` === focus);
  if (m) {
    const objectives = h('div', { class: 'objectives' });
    let route: string | null = null;
    for (const ob of m.objectives) {
      // Alternative routes get a heading each: any one of them completes this part of the job.
      if (ob.route !== null && ob.route !== route) objectives.append(h('div', { class: 'li-head', 'data-route': ob.route }, route === null ? `EITHER · ${ob.route}` : `OR · ${ob.route}`));
      route = ob.route;
      objectives.append(h('div', { class: `obj${ob.done ? ' done' : ''}`, 'data-objective': ob.id }, h('span', { class: ob.done ? 'good' : 'sub', 'aria-hidden': 'true' }, ob.done ? '✓' : ob.optional ? '○' : '•'), h('span', { class: 'grow' }, ob.text, ob.done ? h('span', { class: 'sr-only' }, ' (done)') : null, ob.optional ? h('span', { class: 'sub' }, ' · optional') : null)));
    }
    const go = (): void => {
      if (!m.pinned) {
        const r = game.dispatch({ type: 'PinMission', mission: m.id });
        if (!r.ok) {
          host.run(r);
          return;
        }
      }
      const marks = missionMarkers(game.content, game.state);
      if (marks.length > 0) {
        const at = marks[0]!;
        host.nav.setCourse({ sector: game.state.sectorId, x: at.x, y: at.y, label: at.label });
        host.notify(`Course set: ${at.label}`);
        host.closeAll();
        return;
      }
      // Nowhere to fly in this sector: the map, to choose.
      host.go({ kind: 'menu', tab: 'map', sub: 'system' });
    };
    detail = detailPane({
      icon: 'objective',
      title: `${m.code} ${m.title}`,
      kind: `From ${m.giver} · ${m.part}${m.pinned ? ' · pinned' : ''}`,
      text: m.summary,
      body: [h('p', { class: 'dt-text stage' }, m.stage), objectives, facts([{ icon: 'credits', text: `${m.reward} · about ${m.minutes}` }])],
      actions: [
        btn('Go', 'map', go, { id: 'btn-journal-go' }, true),
        btn(m.pinned ? 'Unpin' : 'Pin', 'objective', () => host.run(game.dispatch({ type: 'PinMission', mission: m.pinned ? null : m.id })), { 'data-pin': m.id, 'aria-pressed': String(m.pinned) }),
      ],
    });
  } else if (done) {
    detail = detailPane({ icon: 'objective', title: `${done.code} ${done.title}`, kind: 'Done', body: [facts([{ icon: 'credits', text: done.reward, tone: 'good' }])] });
  }
  return listDetail(list, detail, host.showDetail, () => host.toList());
}

function lessonsPage(host: PanelHost): HTMLElement {
  const { game, menu } = host;
  const view = selectLessonLog(game.content, game.state, menu.isMirrored());
  const all = [...view.basics.map((b) => ({ ...b, id: `basics.${b.id}`, basic: true })), ...view.learned.map((l) => ({ ...l, basic: false }))];
  const focus = host.pick(all.map((l) => l.id));
  const list: HTMLElement[] = [listHead('THE BASICS')];
  for (const l of all.filter((x) => x.basic)) list.push(listRow({ key: l.id, icon: 'lesson', label: plainText(l.text), attrs: { 'data-lesson': l.id } }, focus === l.id, (k) => host.select(k)));
  list.push(listHead(`LEARNED (${view.learned.length})`));
  if (view.learned.length === 0) list.push(note('Nothing yet. PIP explains one new thing at a time, the first time it matters.'));
  for (const l of all.filter((x) => !x.basic)) list.push(listRow({ key: l.id, icon: 'lesson', label: plainText(l.text), attrs: { 'data-lesson': l.id } }, focus === l.id, (k) => host.select(k)));
  if (view.ahead > 0) list.push(note(`${view.ahead} more come up as you play${menu.hints() ? '' : ' (hints are off: turn them on in Settings)'}.`));
  const l = all.find((x) => x.id === focus);
  const detail = detailPane({
    id: 'lesson-detail',
    icon: 'lesson',
    title: l ? plainText(l.text) : 'Lessons',
    kind: l?.basic ? 'The basics' : l ? 'Learned' : null,
    // The title is the line on one line; the detail is laid out as the coach card shows it (M6-TEXT-02).
    text: l ? null : 'PIP’s tips, to read again.',
    body: l?.detail ? [h('p', { class: 'dt-text' }, richText(l.detail))] : [],
    actions: view.onboardingDone ? [replayButton(host)] : [],
  });
  return listDetail(list, detail, host.showDetail, () => host.toList());
}

/** Replay the onboarding's coaching (nothing is reset or granted), or end a replay in progress. */
export function replayButton(host: PanelHost): HTMLElement {
  const { game } = host;
  if (game.state.tutorial.replay !== null) return btn('End tutorial replay', 'lesson', () => host.run(game.dispatch({ type: 'EndTutorialReplay' })), { id: 'btn-replay-tutorial' });
  const blocker = replayBlocker(game.content, game.state);
  return btn(blocker === null ? 'Replay tutorial' : `Replay tutorial · ${blocker}`, 'lesson', () => {
    const r = game.dispatch({ type: 'ReplayTutorial' });
    if (!r.ok) {
      host.run(r);
      return;
    }
    // The replay happens in flight: close the menu.
    host.closeAll();
  }, { id: 'btn-replay-tutorial', disabled: blocker !== null, title: blocker ?? 'Progress is kept' });
}

function commsPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const heard = selectTransmissionLog(game.content, game.state);
  const focus = host.pick(heard.map((t) => `t:${t.id}`));
  const list: HTMLElement[] = [listHead('CALLS')];
  if (heard.length === 0) list.push(note('No calls yet.'));
  for (const t of heard) list.push(listRow({ key: `t:${t.id}`, icon: portraitSmall(host.portraits, t.speaker, null, ''), label: t.speaker, sub: t.firstLine, attrs: { 'data-transmission-log': t.id } }, focus === `t:${t.id}`, (k) => host.select(k)));
  let detail: HTMLElement = note('Calls you have heard can be read again here; reading changes nothing.');
  if (focus?.startsWith('t:')) {
    const view = selectTransmissionReplay(game.content, game.state, focus.slice(2));
    if (view) {
      const lines = view.lines.flatMap((line) => [h('div', { class: 'speaker replay-line' }, portraitSmall(host.portraits, line.speaker, line.expression, ''), h('p', { class: 'speech' }, h('span', { class: 'sub' }, `${line.speaker}: `), richText(line.text))), line.reply === null ? null : h('p', { class: 'sub replay-reply' }, `${game.state.pilot.name}: ${plainText(line.reply)}`)].filter((n): n is HTMLDivElement | HTMLParagraphElement => n !== null));
      detail = detailPane({ icon: 'talk', title: `Call: ${view.speaker}`, kind: 'Recorded. Reading it again changes nothing.', body: lines });
    }
  }
  return listDetail(list, detail, host.showDetail, () => host.toList());
}

/**
 * The message history (M5-HUD-02; the owner: "an organized history", saved): every toast in full from the saved log,
 * newest first, with the game time and the place; icon filters by category, each with its count. Reading it changes
 * nothing; the filter is page memory only.
 */
function messagesPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const saved = host.mem.get('messages.filter');
  const filter: MessageFilter = isMessageFilter(saved) ? saved : 'all';
  const view = selectMessageHistory(game.content, game.state, filter);
  const focus = host.pick(view.rows.map((r) => r.key));
  const setFilter = (f: MessageFilter) => (): void => {
    host.mem.set('messages.filter', f);
    host.setFocus(null);
    host.rerender();
  };
  const filters = h(
    'div',
    { class: 'msg-filters', role: 'group', 'aria-label': 'Show messages' },
    ...MESSAGE_FILTERS.map((f) => h('button', { type: 'button', class: 'msg-filter', 'data-filter': f, 'aria-pressed': String(f === filter), 'aria-label': `${CATEGORY_LABEL[f]} (${view.counts[f]})`, title: CATEGORY_LABEL[f], click: setFilter(f) }, ico(CATEGORY_ICON[f]), h('span', { class: 'lbl', 'aria-hidden': 'true' }, CATEGORY_SHORT[f]), h('span', { class: 'n', 'aria-hidden': 'true' }, fmt(view.counts[f])))),
  );
  const list: HTMLElement[] = [listHead(`${CATEGORY_LABEL[filter].toUpperCase()} · NEWEST FIRST`)];
  if (view.rows.length === 0) list.push(note(view.counts.all === 0 ? 'Nothing yet. News is kept here, with your game.' : `Nothing under ${CATEGORY_LABEL[filter].toLowerCase()} yet.`));
  for (const r of view.rows) list.push(listRow({ key: r.key, icon: r.icon, label: r.text, sub: `${r.time} · ${r.place}`, attrs: { 'data-message': r.category } }, focus === r.key, (k) => host.select(k)));
  const row = view.rows.find((r) => r.key === focus);
  const detail = row
    ? detailPane({ icon: row.icon, title: row.categoryLabel, kind: `${row.time} game time · ${row.placeFull}`, text: row.text, id: 'message-detail' })
    : note(`Every message the flight screen shows is kept here in full, newest first, saved with your game (the latest ${MESSAGE_LOG_SIZE}).`);
  // The filters run across the whole page, one row, so the list keeps its height.
  return h('div', { class: 'msg-page' }, filters, listDetail(list, detail, host.showDetail, () => host.toList(), 'messages'));
}

// ---------- Map (M4-21b route locks and src/ui/map-labels.ts kept) ----------

function mapPage(host: PanelHost, tab: 'sector' | 'system' | 'reach'): HTMLElement {
  const { game } = host;
  const state = game.state;
  const course = host.nav.course();
  const sectorId = host.mem.get('map.sector') ?? state.sectorId;
  const selected = host.mem.get('map.selected') ?? null;
  const select = (id: string | null): void => {
    if (id === null) host.mem.delete('map.selected');
    else host.mem.set('map.selected', id);
    host.rerender();
  };
  const toSector = (id: string) => (): void => {
    host.mem.set('map.sector', id);
    host.mem.delete('map.selected');
    host.go({ kind: 'menu', tab: 'map', sub: 'sector' });
  };
  const canvas = h('canvas', { class: 'map-canvas', id: 'map-canvas', 'aria-label': 'Map' });
  const side = h('div', { class: 'map-side scroll' });
  if (course) {
    const wp = courseWaypoint(game.content, state, course);
    // A course no open gate route reaches says why (M4-21): the locked gate's own words.
    side.append(h('div', { class: 'map-course' }, ico('objective'), h('span', { class: 'grow' }, h('span', { class: 'good' }, course.label), h('span', { class: 'sub' }, wp ? ` · ${fmt(wp.distance)} to ${wp.viaGate ? 'the next gate' : 'go'}` : ` · No route: ${courseBlocker(game.content, state, course.sector) ?? 'no open gate leads there.'}`)), btn('Clear', 'close', () => { host.nav.setCourse(null); host.rerender(); }, { id: 'btn-clear-course' })));
  }
  if (tab === 'sector') {
    const view = selectSectorMap(game.content, state, sectorId);
    const wp = course && course.sector === sectorId ? { x: course.x, y: course.y } : null;
    host.after(() => {
      const toWorld = drawSector(canvas, view, { compact: false, waypoint: view.here && course ? (courseWaypoint(game.content, state, course) ?? wp) : wp, selected });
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
    });
    side.prepend(h('div', { class: 'map-title' }, ico('map'), h('b', {}, `${view.name}${view.here ? '' : ' (chart)'}`)));
    // A chart of a sector no open gate route reaches: say why, and offer no course into it (M4-21).
    const blocked = courseBlocker(game.content, state, sectorId);
    if (blocked !== null) side.append(note(`No route there: ${blocked}`, 'warn', 'course-blocked'));
    const PLACE_ICON: Record<string, HudIcon> = { station: 'station', colony: 'claims', claim: 'claims', gate: 'gate', wreck: 'wreck', ruin: 'wreck', contact: 'talk', field: 'rock', signal: 'scan', hazard: 'warn', mission: 'objective' };
    const places = [...view.places].sort((a, b) => (a.id === selected ? -1 : b.id === selected ? 1 : 0) || (view.ship ? Math.hypot(a.x - view.ship.x, a.y - view.ship.y) - Math.hypot(b.x - view.ship.x, b.y - view.ship.y) : 0));
    for (const pl of places) {
      const dist = view.ship ? Math.round(Math.hypot(pl.x - view.ship.x, pl.y - view.ship.y)) : null;
      side.append(
        h(
          'div',
          { class: `map-row${pl.id === selected ? ' on' : ''}` },
          h('button', { type: 'button', class: 'map-pick', click: () => select(pl.id) }, ico(PLACE_ICON[pl.kind] ?? 'objective'), h('span', { class: 'grow' }, h('span', { class: 'li-label' }, pl.name), h('span', { class: 'li-sub' }, `${pl.note}${dist !== null ? ` · ${fmt(dist)}` : ''}`))),
          // Far signals are off screen: target them from here to deep scan them.
          view.here && (pl.kind === 'signal' || pl.kind === 'wreck' || pl.kind === 'ruin') ? btn('Target', 'scan', () => { host.run(game.dispatch({ type: 'SelectTarget', target: pl.id })); host.closeAll(); }, { 'data-target': pl.id }) : null,
          btn('Go', null, () => { host.nav.setCourse({ sector: sectorId, x: pl.x, y: pl.y, label: pl.name }); host.notify(`Course set: ${pl.name}`); host.closeAll(); }, { 'data-course': pl.id, disabled: blocked !== null, class: 'primary' }),
        ),
      );
    }
    // Legend: which colour is which ore, in words (never colour alone).
    const ores = [...new Set(view.rocks.map((r) => r.resource))].filter((r) => ROCK_COLOUR[r]);
    if (ores.length > 0) side.append(h('p', { class: 'note legend' }, ...ores.flatMap((r) => [h('span', { class: 'swatch', style: `background:${ROCK_COLOUR[r]}` }), `${game.content.resources.get(r)!.name}  `])));
    side.append(note(view.uncharted > 0 ? `${view.uncharted} signal${view.uncharted === 1 ? '' : 's'} not yet charted here. Scan to locate them within 1,500, or fly within 600.` : 'Everything here is charted.'));
  } else if (tab === 'system') {
    const view = selectSystemMap(game.content, state);
    host.after(() => {
      const hits = drawSystem(canvas, view, selected);
      canvas.onclick = (e) => {
        const r = canvas.getBoundingClientRect();
        const hit = hits.find((x) => Math.hypot(x.x - (e.clientX - r.left), x.y - (e.clientY - r.top)) <= x.r);
        select(hit?.id ?? null);
      };
    });
    const chosen = view.sectors.find((s) => s.id === selected) ?? view.sectors.find((s) => s.here)!;
    const blocked = chosen.here ? null : courseBlocker(game.content, state, chosen.id);
    side.prepend(h('div', { class: 'map-title' }, ico('gate'), h('b', {}, `${view.name} system`)));
    side.append(
      h('p', { class: 'note' }, view.description),
      detailPane({
        icon: chosen.colony ? 'claims' : 'map',
        title: chosen.name,
        kind: `${chosen.here ? 'You are here' : chosen.visited ? 'Charted' : 'Uncharted'}${chosen.colony ? ' · your colony' : ''}`,
        text: chosen.description,
        body: [facts([{ icon: 'rock', text: `Resources: ${chosen.resourcesNote}` }, { icon: 'attack', text: `Threat: ${chosen.threatNote}` }, { icon: 'scan', text: `Landmarks charted: ${chosen.charted} of ${chosen.landmarks}` }])],
        actions: [
          btn(chosen.visited ? 'Open chart' : 'Not charted yet', 'map', toSector(chosen.id), { id: 'btn-view-sector', disabled: !chosen.visited }),
          chosen.here ? null : btn('Set course', 'objective', () => { const s = game.content.sectors.get(chosen.id)!; host.nav.setCourse({ sector: s.id, x: s.start.x, y: s.start.y, label: s.name }); host.notify(`Course set: ${s.name}`); host.closeAll(); }, { 'data-course-sector': chosen.id, disabled: blocked !== null }, true),
        ],
      }),
    );
    if (blocked !== null) side.append(note(`No route there: ${blocked}`, 'warn', 'course-blocked'));
    for (const s of view.sectors) {
      if (s.id === chosen.id) continue;
      side.append(listRow({ key: s.id, icon: s.here ? 'ship' : s.visited ? 'map' : 'lock', label: s.name, sub: s.visited ? s.resourcesNote : 'Uncharted', badge: s.here ? 'here' : null }, false, (id) => select(id)));
    }
  } else {
    const view = selectReachMap(game.content, state);
    host.after(() => {
      const hits = drawReach(canvas, view, selected);
      canvas.onclick = (e) => {
        const r = canvas.getBoundingClientRect();
        const hit = hits.find((x) => Math.hypot(x.x - (e.clientX - r.left), x.y - (e.clientY - r.top)) <= x.r);
        select(hit?.id ?? null);
      };
    });
    const chosen = view.systems.find((s) => s.id === selected) ?? view.systems.find((s) => s.here)!;
    side.prepend(h('div', { class: 'map-title' }, ico('codex'), h('b', {}, 'The Reach')));
    side.append(
      detailPane({ icon: 'gate', title: chosen.name, kind: chosen.here ? 'You are here' : chosen.open ? 'Open' : `Opens in chapter ${chosen.chapter} (not in this build)`, text: chosen.description, body: [facts([{ icon: 'map', text: `Zones: ${chosen.zones.join(', ')}`, tone: null }])] }),
      note('Gate lanes between systems open with the campaign. Solid lines are open, dashed are not yet.'),
    );
    for (const s of view.systems) if (s.id !== chosen.id) side.append(listRow({ key: s.id, icon: s.open ? 'gate' : 'lock', label: s.name, badge: s.here ? 'here' : s.open ? null : 'shut' }, false, (id) => select(id)));
  }
  return h('div', { class: 'map-body' }, canvas, side);
}

// ---------- Ship ----------

function shipPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectShipStatus(game.content, game.state);
  const focus = host.mem.get('ship.socket') ?? null;
  const socket = view.sockets.find((s) => s.slot === focus) ?? null;
  const fig = shipFigure(host, view.hullId, view.fitted, view.sockets.map((s) => ({ slot: s.slot, type: s.type, label: s.module ?? 'empty', selected: s.slot === focus, filled: s.module !== null, onClick: () => { host.mem.set('ship.socket', s.slot); host.rerender(); } })), picBox(220, 1.5));
  const bar = (iconName: IconName, share: number, tone: 'hull' | 'shield' | 'heat' | 'dim', text: string, id?: string): HTMLElement => h('div', { class: 'stat-bar', id }, ico(iconName), meter(share, tone, true), h('span', {}, text));
  const bars = h(
    'div',
    { class: 'stat-bars' },
    bar('hull', view.hull.max > 0 ? view.hull.value / view.hull.max : 0, 'hull', `Hull ${view.hull.value}/${view.hull.max}`),
    bar('shield', view.shield.max > 0 ? view.shield.value / view.shield.max : 0, 'shield', `Shield ${view.shield.value}/${view.shield.max}`),
    bar('heat', view.heat.percent / 100, 'heat', view.heat.label),
    bar('cargo', view.cargo.capacity > 0 ? view.cargo.used / view.cargo.capacity : 0, 'dim', `Hold ${view.cargo.used}/${view.cargo.capacity}`),
  );
  const stats = h('div', { class: 'stats6', id: 'ship-status-stats' }, ...view.basic.map((c) => h('span', {}, h('small', {}, c.label), ' ', h('b', {}, c.value))));
  const supplies = view.supplies.map((s) => btn(`Use ${s.name.toLowerCase()} (${s.count})${s.reason ? ` · ${s.reason}` : ` · +${s.repair} hull`}`, 'hull', () => host.run(game.dispatch({ type: 'UseSupply', supply: s.id })), { id: `btn-use-${s.id.split('.').pop()}`, disabled: s.reason !== null, title: s.reason ?? '' }));
  const socketFacts: Fact[] = socket ? [{ icon: SOCKET_ICON[socket.type] ?? 'workshop', text: `${socket.slot} (${socket.type}): ${socket.module ?? 'empty'}` }, ...(socket.effects ? [{ icon: 'info' as const, text: socket.effects }] : [])] : [{ icon: 'workshop', text: 'Tap a socket to see what is fitted. Fitting happens at a station’s Workshop.' }];
  const detail = detailPane({
    icon: 'ship',
    title: view.name === view.hullName ? view.name : `${view.name} · ${view.hullName}`,
    kind: view.kind,
    body: [pilotBlock(host), bars, facts(socketFacts), stats, h('details', { class: 'advanced', open: pcSize() }, h('summary', {}, 'Advanced'), h('dl', {}, ...view.advanced.flatMap((r) => [h('dt', {}, r.label), h('dd', {}, r.value)])))],
    actions: supplies,
  });
  return h('div', { class: 'split-fig' }, h('div', { class: 'fig-col' }, fig), h('div', { class: 'ld-detail scroll' }, detail));
}

/**
 * The Pilot card (M6-PILOT-01): the pilot's face and name, and Edit, which opens the same picker as PIP's boot
 * sequence. Save goes through the SetPilot command; Cancel changes nothing.
 */
function pilotBlock(host: PanelHost): HTMLElement {
  const { game } = host;
  const def = game.content.pilot;
  const pilot = game.state.pilot;
  if (host.mem.get('ship.pilot-edit') === '1') {
    const close = (): void => {
      host.mem.delete('ship.pilot-edit');
      host.rerender();
    };
    return pilotEditor(host.portraits, def, pilot, (name, portrait) => {
      host.mem.delete('ship.pilot-edit');
      host.run(game.dispatch({ type: 'SetPilot', name, portrait }));
    }, close);
  }
  return h(
    'div',
    { class: 'pilot-card', id: 'pilot-card' },
    pilotFace(host.portraits, pilot.portrait, def.portraits.indexOf(pilot.portrait), 'small'),
    h('div', { class: 'grow' }, h('small', {}, 'Pilot'), h('b', { id: 'pilot-card-name' }, pilot.name)),
    btn('Edit', 'person', () => {
      host.mem.set('ship.pilot-edit', '1');
      host.rerender();
    }, { id: 'btn-pilot-edit', 'aria-label': 'Edit the pilot’s face and name' }),
  );
}

// ---------- Cargo ----------

function cargoPage(host: PanelHost): { body: HTMLElement; chips: HTMLElement[] } {
  const { game } = host;
  const view = selectCargo(game.content, game.state);
  const focus = host.pick(view.items.map((i) => i.resource));
  const cells: HTMLElement[] = view.items.map((i) =>
    h(
      'button',
      { type: 'button', class: `cell${i.resource === focus ? ' on' : ''}`, 'data-row': i.resource, 'data-cargo': i.resource, 'aria-pressed': String(i.resource === focus), 'aria-label': `${i.name}, ${i.units}${i.protected ? ', protected' : ''}`, title: i.name, click: () => host.select(i.resource) },
      ico(i.icon as IconName),
      h('span', { class: 'q' }, String(i.units)),
      i.protected ? ico('lock', 16, 'lock') : null,
    ),
  );
  // Empty places up to a round row, so the hold reads as a hold.
  const shown = Math.max(10, Math.ceil(view.items.length / 5) * 5);
  for (let i = view.items.length; i < shown; i++) cells.push(h('div', { class: 'cell empty', 'aria-hidden': 'true' }));
  const item = view.items.find((i) => i.resource === focus);
  const detail = item
    ? detailPane({
        icon: item.icon as IconName,
        picture: itemPicture(host.art, item.resource, item.name),
        title: item.name,
        kind: `${item.kind === 'raw' ? 'Raw' : 'Made'}${item.from ? ` · from ${item.from.toLowerCase()}` : ''} · ${item.units} unit${item.units === 1 ? '' : 's'}`,
        body: [
          facts([
            { icon: 'credits', text: item.value.text },
            { icon: 'station', text: item.best ? `Best price you know: ${fmt(item.best.unitSell)} Cr each at ${item.best.station} (seen ${item.best.seen})` : 'No other prices known yet: dock at stations to learn them' },
            ...item.makes.map((m): Fact => ({ icon: 'building', text: `Makes ${m}` })),
            item.protected ? { icon: 'lock', text: 'Protected: Sell all never takes it', tone: 'good' } : { icon: 'protect', text: 'Protect your own goods from Sell all: coming later' },
            ...(item.kind === 'raw' ? [{ icon: 'warn' as const, text: 'Raw cargo can be lost if the ship is disabled' }] : []),
          ]),
        ],
      })
    : detailPane({ icon: 'cargo', title: 'The hold is empty', text: 'Mine, salvage or buy goods; they show here with their value and where they sell best.' });
  const grid = h('div', { class: 'cargo-grid scroll', role: 'list' }, ...cells);
  return { body: h('div', { class: `ld cargo${host.showDetail ? ' show-detail' : ''}` }, h('div', { class: 'ld-list' }, grid), h('div', { class: 'ld-detail' }, h('button', { type: 'button', class: 'ld-back', click: () => host.toList() }, ico('back'), h('span', {}, 'List')), detail)), chips: [gaugeChip('cargo', view.used, view.capacity, 'Hold', 'hold-chip')] };
}

// ---------- Fleet ----------

const KIND_LABEL: Record<JobOption['order']['kind'], string> = { mine: 'Mine', haul: 'Haul', trade: 'Trade' };
const KIND_ICON: Record<JobOption['order']['kind'], HudIcon> = { mine: 'mine', haul: 'cargo', trade: 'credits' };

/**
 * A parked ship's remote orders (masterplan §06.2: ship, job, target in three taps): hire a captain where it is parked,
 * pick a job kind, then Assign on a target (rate, risk and take shown first), or Recall it. Shared by Fleet and the Hangar.
 */
export function fleetBlock(host: PanelHost, ship: string, name: string, f: FleetShipView, hireBlocked: string | null): HTMLElement {
  const { game } = host;
  const box = h('div', { class: 'fleet-block' });
  if (!f.captain) {
    box.append(note(`Hire a captain to send the ${name} on remote jobs (uses ${f.commandCost} command point${f.commandCost === 1 ? '' : 's'}).`), h('div', { class: 'btns' }, btn(`Hire captain · −${fmt(f.captainFee)}`, 'person', () => host.run(game.dispatch({ type: 'HireCaptain', ship })), { 'data-hire': ship, disabled: hireBlocked !== null, title: hireBlocked ?? '' }, true)));
    if (hireBlocked) box.append(note(hireBlocked, 'warn'));
    return box;
  }
  if (f.status) {
    box.append(h('div', { class: 'fleet-status', 'data-fleet': ship }, h('span', { class: 'good' }, f.status), f.recalled ? null : btn('Recall', 'back', () => host.run(game.dispatch({ type: 'RecallShip', ship })), { 'data-recall': ship })));
    return box;
  }
  const kinds = [...new Set(f.options.map((o) => o.order.kind))];
  const best = f.options.find((o) => o.blocked === null) ?? f.options[0];
  const kind = (host.mem.get(`fleet.kind.${ship}`) as JobOption['order']['kind'] | undefined) ?? best?.order.kind ?? 'mine';
  box.append(h('div', { class: 'step' }, '1 · Choose a job'));
  if (kinds.length === 0) box.append(note('No jobs from its station yet.'));
  else box.append(segmented('Job', kinds.map((k) => ({ key: k, text: KIND_LABEL[k], attrs: { 'data-job-kind': k } })), kind, (k) => { host.mem.set(`fleet.kind.${ship}`, k); host.rerender(); }));
  box.append(h('div', { class: 'step' }, '2 · Choose where, and assign'));
  const rows = h('div', { class: 'jobs-list' });
  const shown = f.options.filter((o) => o.order.kind === kind);
  for (const o of shown.slice(0, 6)) {
    rows.append(
      h(
        'div',
        { class: 'job-row' },
        ico(KIND_ICON[o.order.kind]),
        h('span', { class: 'grow' }, h('span', { class: 'li-label' }, o.title), h('span', { class: 'li-sub' }, o.details), h('span', { class: o.risk === 'Safe' ? 'li-sub good' : 'li-sub warn' }, o.risk), o.blocked ? h('span', { class: 'li-sub warn' }, o.blocked) : null),
        btn('Assign', null, () => { host.mem.delete(`fleet.kind.${ship}`); host.run(game.dispatch({ type: 'AssignJob', ship, order: o.order })); }, { 'data-assign': `${ship}|${JSON.stringify(o.order)}`, disabled: o.blocked !== null }, true),
      ),
    );
  }
  if (shown.length > 6) rows.append(note(`${shown.length - 6} more ${KIND_LABEL[kind].toLowerCase()} jobs pay less or are not possible yet.`));
  box.append(rows);
  return box;
}

function fleetPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectFleetShips(game.content, game.state);
  const focus = host.pick(view.ships.map((s) => s.id));
  const list: HTMLElement[] = [listHead(`COMMAND ${view.commandPoints.used}/${view.commandPoints.total}`)];
  if (view.ships.length === 0) list.push(note('Only the ship you fly. Ships you buy or capture park in a hangar; with a captain they take jobs.'));
  for (const s of view.ships) {
    const state = s.fleet.status ? 'working' : s.fleet.captain ? 'idle' : 'no captain';
    list.push(listRow({ key: s.id, icon: 'ship', label: s.name, sub: `${s.hullName} · ${s.station}`, badge: state, badgeTone: s.fleet.status ? 'good' : null, attrs: { 'data-fleet-ship': s.id } }, focus === s.id, (k) => host.select(k)));
  }
  const s = view.ships.find((x) => x.id === focus);
  const detail = s
    ? detailPane({ icon: 'ship', title: s.name, kind: `${s.hullName} · parked at ${s.station} · ${s.condition}`, body: [fleetBlock(host, s.id, s.name, s.fleet, s.hireBlocked)] })
    : detailPane({ icon: 'fleet', title: 'Fleet', text: 'Tap a ship, a job, a target: three taps, and it works while you fly. Jobs are given at the station where the ship is parked; a ship out on a job can be recalled from anywhere, even paused.' });
  return listDetail(list, detail, host.showDetail, () => host.toList());
}

// ---------- Claims ----------

const ADVICE_WORD: Record<AdviceCode, string> = { 'starter-kit': 'build', 'nothing-built': 'build', 'no-recipe': 'idle', 'power-deficit': 'power', 'out-of-fuel': 'fuel', 'low-fuel': 'fuel', 'no-route': 'route', 'missing-input': 'input', 'short-input': 'input', 'storage-full': 'full', 'drone-no-rock': 'drones', 'drone-no-job': 'drones' };

function claimsPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = selectColonies(game.content, game.state);
  const focus = host.pick(view.colonies.map((c) => c.site));
  const list: HTMLElement[] = [listHead(view.claims.toUpperCase())];
  if (view.colonies.length === 0) list.push(note('No claim yet. A claim site on the map can be claimed with a deed.'));
  for (const c of view.colonies) {
    const full = selectColony(game.content, game.state, c.site);
    const word = full?.advice ? ADVICE_WORD[full.advice.code] : 'ok';
    list.push(listRow({ key: c.site, icon: 'claims', label: c.name, sub: c.sectorName, badge: word, badgeTone: c.ok ? 'good' : 'warn', attrs: { 'data-colony': c.site } }, focus === c.site, (k) => host.select(k)));
  }
  if (view.note !== null) list.push(note(view.note));
  const c = view.colonies.find((x) => x.site === focus);
  let detail = detailPane({ icon: 'claims', title: 'Claims', text: 'Your colonies, their output and needs, and the one thing holding each back.' });
  if (c) {
    const full = selectColony(game.content, game.state, c.site)!;
    const site = [...game.content.sectors.values()].flatMap((s) => s.claimSites).find((x) => x.id === c.site);
    const out = full.flow.rows.filter((r) => r.outPerMinute > 0 || r.inPerMinute > 0).slice(0, 4).map((r): Fact => ({ icon: 'building', text: `${r.name}: ${r.text}` }));
    detail = detailPane({
      icon: 'claims',
      title: c.name,
      kind: `${c.sectorName} · ${full.buildings.length} building${full.buildings.length === 1 ? '' : 's'} · ${full.drones.length} drone${full.drones.length === 1 ? '' : 's'}${c.inReach ? ' · in reach' : ''}`,
      body: [
        facts([{ icon: 'power', text: full.flow.power }, { icon: 'storage', text: full.flow.storage }, ...out]),
        h('div', { class: `advice-box${c.ok ? ' good' : ''}` }, ico(c.ok ? 'objective' : 'warn'), h('span', {}, c.ok ? 'Everything is running.' : `Suggestion: ${c.advice}`)),
        c.ok ? null : note('Orders are given at the rock: fly there and open the colony.'),
      ],
      actions: [
        c.inReach ? btn('Open colony', 'building', () => host.go({ kind: 'colony', tab: 'overview' }), { id: 'btn-claims-open' }, true) : site ? btn('Set course', 'objective', () => { const sector = game.content.sectors.get(c.sector)!; host.nav.setCourse({ sector: sector.id, x: site.x, y: site.y, label: c.name }); host.notify(`Course set: ${c.name}`); host.closeAll(); }, { 'data-colony-course': c.site }, true) : null,
        btn('Map', 'map', () => { host.mem.set('map.sector', c.sector); host.mem.set('map.selected', c.site); host.go({ kind: 'menu', tab: 'map', sub: 'sector' }); }, { 'data-colony-map': c.site }),
      ],
    });
  }
  return listDetail(list, detail, host.showDetail, () => host.toList());
}

// ---------- Codex ----------

function codexPage(host: PanelHost, tab: CodexTab): HTMLElement {
  const { game } = host;
  const book = selectCodexBook(game.content, game.state).find((t) => t.tab === tab)!;
  // From the info panel's link to something not recorded yet: say so, and how to record it (never another entry).
  const asked = host.focus !== null && !book.entries.some((x) => x.id === host.focus) ? game.content.species.get(host.focus) : undefined;
  const focus = asked ? null : host.pick(book.entries.map((e) => e.id));
  const attr = (e: CodexEntry): Record<string, string> => (tab === 'languages' ? { 'data-language': e.id } : tab === 'factions' ? { 'data-faction': e.id } : { 'data-codex': e.id });
  const list: HTMLElement[] = book.entries.map((e) => listRow({ key: e.id, icon: e.icon, label: e.name, badge: e.badge, badgeTone: e.standing !== undefined ? (e.standing < 0 ? 'warn' : e.standing > 0 ? 'good' : null) : null, attrs: attr(e) }, e.id === focus, (k) => host.select(k)));
  if (book.entries.length === 0) list.push(note(tab === 'creatures' ? 'No creature recorded yet. A focused scan of a creature records it.' : 'Nothing here yet.'));
  if (book.unknown > 0) list.push(listRow({ key: 'unknown', icon: 'lock', label: `${book.unknown} not yet found`, dim: true }, false, () => undefined));
  const e = book.entries.find((x) => x.id === focus);
  let detail = detailPane({ icon: 'codex', title: 'Codex', text: 'Everything you have met, in one place. What you have not found stays hidden.' });
  if (asked) {
    detail = detailPane({ icon: 'lock', title: asked.name, kind: 'Not in the Codex yet', text: tab === 'creatures' ? 'Give it a focused scan (SCAN on its chip) to record it in the Farwatch catalogue.' : 'Speak with one of them to add their people to the Codex.' });
    return listDetail(list, detail, host.showDetail, () => host.toList(), 'codex');
  }
  if (e) {
    // A people's field-guide plate, a good's illustration on the Rocks page (M6-ART-WORLD), else a face or the sprite.
    const bespoke = tab === 'peoples' ? platePicture(host.art, e.id, e.name) : tab === 'rocks' ? itemPicture(host.art, e.id, e.name) : null;
    const picture = bespoke ?? (e.speaker !== null && host.portraits.art(e.speaker) !== null ? portraitFull(host.portraits, e.speaker, null) : e.sprite !== null ? spritePicture(e.sprite, picBox(120), e.icon) : null);
    const body: (HTMLElement | null)[] = [facts(e.facts)];
    if (e.standing !== undefined) body.unshift(h('div', { class: 'standing' }, h('span', {}, '−100'), meter((e.standing + 100) / 200, e.standing < 0 ? 'warn' : 'good', true), h('span', {}, '+100')));
    if (e.phrases && e.phrases.length > 0) {
      body.push(
        h(
          'div',
          { class: 'phrases' },
          ...e.phrases.map((p) => h('div', { class: 'phrase', 'data-phrase': `${e.id}/${p.id}` }, p.glyphs ? glyphText(host.art.languageFont(e.id), p.glyphs, `[${p.glyphs}]`, 'known') : h('span', { class: 'glyphs' }, '[ ? ]'), h('span', { class: 'sub' }, ` ${p.category} · `), p.meaning ? h('span', { class: 'good' }, p.meaning) : h('span', { class: 'sub' }, `Where to look: ${p.hint}`))),
        ),
      );
    }
    detail = detailPane({ icon: picture ? null : e.icon, picture, title: e.name, kind: e.kind, text: e.summary, body });
  }
  return listDetail(list, detail, host.showDetail, () => host.toList(), 'codex');
}

// ---------- Settings ----------

function settingsPage(host: PanelHost): HTMLElement {
  const { game, menu } = host;
  const tutorialDone = game.state.tutorial.step >= game.content.tutorialSteps.length - 1;
  const confirming = host.mem.get('settings.confirm') === 'new';
  const extra: HTMLElement[] = [
    h('div', { class: 'set-row' }, h('span', { class: 'set-name' }, ico('lesson'), 'PIP’s hints'), h('button', { type: 'button', id: 'btn-hints', class: 'toggle', role: 'switch', 'aria-checked': String(menu.hints()), 'aria-pressed': String(menu.hints()), 'aria-label': 'Hints', click: () => { menu.toggleHints(); host.rerender(); } }, h('i', {}), h('span', {}, menu.hints() ? 'On' : 'Off'))),
    h('div', { class: 'set-row' }, h('span', { class: 'set-name' }, ico('lesson'), 'Tutorial'), tutorialDone ? replayButton(host) : btn('Skip tutorial', null, () => { host.run(game.dispatch({ type: 'SkipTutorial' })); }, { id: 'btn-skip-tutorial' })),
    h('div', { class: 'set-row wide' }, h('span', { class: 'set-name' }, ico('save'), h('span', { id: 'save-status' }, menu.saveStatus()))),
  ];
  const leave: HTMLElement[] = [];
  if (confirming) {
    leave.push(h('div', { class: 'set-row wide warn-box' }, h('span', { class: 'warn' }, 'Start over? Your current save will be replaced.'), btn('Yes, start a new game', null, () => { menu.newGame(); host.mem.delete('settings.confirm'); host.closeAll(); }, { id: 'btn-new-game-confirm' }), btn('Keep playing', null, () => { host.mem.delete('settings.confirm'); host.rerender(); })));
  } else {
    leave.push(h('div', { class: 'set-row' }, h('span', { class: 'set-name' }, ico('undock'), 'Title screen'), menu.toTitle ? btn('Exit', 'undock', () => { const to = menu.toTitle; host.closeAll(); to?.(); }, { id: 'btn-title' }) : h('span', { class: 'sub' }, 'Not in this run')));
    leave.push(h('div', { class: 'set-row' }, h('span', { class: 'set-name' }, ico('journal'), 'New game'), btn('New game…', null, () => { host.mem.set('settings.confirm', 'new'); host.rerender(); }, { id: 'btn-new-game' })));
  }
  return h('div', { class: 'settings scroll' }, settingsBody(menu, 'btn', () => host.rerender()), h('div', { class: 'set-grid' }, ...extra, ...leave));
}
