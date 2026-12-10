/**
 * node tools/qa/mobile-layout-capture.ts <before|after>   (requires a prior `npm run build`)
 *
 * Options (environment): QA_TICKET picks the evidence folder (default m6-ui-mobile-03; m6-ui-mobile-01 and -02 for the
 * earlier sets); QA_DIST previews another build's dist folder (a clean build of the base commit, for `before`); QA_SCENES is a
 * comma list of scene names (default: every scene); QA_PHONE_DPR is the phones' device pixel ratio for every scene but
 * the measuring Workshop pair (default 3; workshop-kestrel and workshop-jackal are always captured at 3).
 *
 * M6-UI-MOBILE-03 adds (standing rule: the key stats are on screen without scrolling while shopping): in the Workshop,
 * each of the six stat boxes wholly on screen as the page opens (inside the window and its scrolling column, not under
 * PIP's card or chip), else a LAYOUT problem; the same for the detail's name and its button; which stats the chosen
 * module changes; the sheet header's small print (shown, or folded while PIP's card sits in the strip) and, where it
 * was folded and the card has Got it, that it comes back when the card goes.
 *
 * M6-UI-MOBILE-02 adds: workshop-kestrel-largest; hub-ship (the hub's Ship page, the Jackal, undocked); where PIP's card
 * docked on a sheet (the header strip, free space or the chip); where the Workshop's stats are and how much of them
 * shows beside the whole ship without scrolling; the Ship page's columns and hull; list sub lines cut short; a coach
 * highlight reaching past its sheet's screen; and a card covering the header's title or a chip.
 *
 * M6-UI-MOBILE-01 evidence, focused (not `npm run qa:capture`): the production build in headless Chromium at two
 * landscape phones (844x390 and 932x430, touch, 3 device pixels per CSS pixel) and two PC windows (1280x720 and
 * 1920x1080). To docs/testing/evidence/m6-ui-mobile-01/<label>/, one still per view and scene:
 * - market-sell: the onboarding's "sell" step (5 of 7) docked at Dock Nine with 50 ferrite ore, the Market open.
 * - workshop-kestrel: the "fit" step (6 of 7), the Kestrel in the Workshop.
 * - workshop-jackal: a Jackal (two guns, padlocked extra spots) in the Workshop with PIP's extra-spots lesson up.
 * - workshop-kestrel-chip: the Kestrel scene with the card's words forced three times larger, so it folds to PIP's chip;
 *   the chip is tapped open and shut (any scene that shows the chip gets the same taps).
 * - market-sell-largest and workshop-jackal-largest: the same at the Largest text size.
 * - colony-recipe: a claimed rock with a refinery and a solar array, no recipe set, PIP's recipe lesson up, the
 *   refinery's recipe picker open on the colony Overview; colony-build, -drones and -storage: its other tabs (the
 *   lesson then points at the Overview tab).
 * - flight-talk: just undocked from Dock Nine with the "Someone is signalling to the south-west" step (7 of 7);
 *   flight-talk-far: the same further north-east, so the caller is off screen and PIP points with an edge arrow.
 * - hangar, jobs and people: the Jackal docked with the Kestrel in the hangar; the Hangar (PIP's hangar lesson), Jobs
 *   (PIP's jobs lesson) and People tabs.
 * Checks, written to capture-log.txt and measurements.json: the coach card's rectangle against its target (the
 * highlighted element, world bracket or edge arrow), the tab bar, and in flight the player's ship and the line from it
 * to the target; every list name for horizontal clipping, a word split across lines, or a clamped (cut) name; the
 * Workshop's column widths, the hull's drawn size and scale, and its sockets' sizes, spacing and overlap with the hull.
 * Read-only: saves go into the game's IndexedDB and the page is only watched (?e2e=1 probe). Browser emulation is not
 * device verification (masterplan §16.1). QA_PORT picks the preview port (4187).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const LABEL = process.argv[2] ?? 'after';
if (!/^[a-z0-9-]+$/.test(LABEL)) throw new Error(`label must be a plain word, got ${LABEL}`);
const TICKET = process.env['QA_TICKET'] ?? 'm6-ui-mobile-03';
if (!/^[a-z0-9-]+$/.test(TICKET)) throw new Error(`QA_TICKET must be a plain word, got ${TICKET}`);
const OUT = join(ROOT, 'docs/testing/evidence', TICKET, LABEL);
const DIST = resolve(process.env['QA_DIST'] ?? join(ROOT, 'dist'));
const ONLY = process.env['QA_SCENES'] ? new Set(process.env['QA_SCENES'].split(',').map((x) => x.trim())) : null;
const PHONE_DPR = Number(process.env['QA_PHONE_DPR'] ?? 3);
if (![1, 2, 3].includes(PHONE_DPR)) throw new Error(`QA_PHONE_DPR must be 1, 2 or 3, got ${process.env['QA_PHONE_DPR']}`);
const PORT = Number(process.env['QA_PORT'] ?? 4187);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const FERRITE = 'resource.ferrite-ore';

if (!existsSync(join(DIST, 'index.html'))) throw new Error(`${DIST} has no build; run \`npm run build\` first`);
mkdirSync(OUT, { recursive: true });

const content = bundledContent();
const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
const site = content.sectors.get('sector.anchor.dock-nine')!.claimSites[0]!;
const stepIndex = (id: string): number => content.tutorialSteps.findIndex((s) => s.id === id);
let cmdId = 0;
type Body = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;
function must(s: GameState, body: Body): GameState {
  const r = applyCommand(content, s, { ...body, id: `qa.mobile.${cmdId++}` } as Command);
  if (!r.ok) throw new Error(`${body.type}: ${r.code} ${r.detail}`);
  return r.value.state;
}
const allLessonsBut = (s: GameState, except: string | null): GameState => ({ ...s, tutorial: { ...s.tutorial, lessons: content.lessons.map((l) => l.id).filter((id) => id !== except) } });

function docked(s0: GameState): GameState {
  const s = { ...s0, ship: { ...s0.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  return must(must(s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
}

/** The onboarding at step `id` (the steps before it done by flags where the step checks them), docked at Dock Nine. */
function onboarding(id: string, cargo: Record<string, number>): GameState {
  const s = createNewGame(content);
  return docked({ ...s, cargo, tutorial: { ...s.tutorial, step: stepIndex(id) } });
}

/** Just undocked at the "talk" step; `far` moves the ship north-east so the caller is off screen (an edge arrow). */
function talkStep(far: boolean): GameState {
  let s = createNewGame(content);
  s = docked({ ...s, tutorial: { ...s.tutorial, step: stepIndex('talk') } });
  s = must(must(s, { type: 'Undock' }), { type: 'SkipDocking' });
  return far ? { ...s, ship: { ...s.ship, x: dock.x + 420, y: dock.y - 160, vx: 0, vy: 0 } } : s;
}

/** A Jackal bought and flown at Dock Nine (AC and PL fitted), the Kestrel left in the hangar. */
function jackal(except: string | null): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = docked({ ...s, credits: 60_000 });
  s = must(s, { type: 'BuyHull', hull: 'hull.ragline.jackal' });
  s = must(s, { type: 'SwitchShip', ship: s.hangar.find((h) => h.hullId === 'hull.ragline.jackal')!.id });
  for (const [slot, module] of [['weapon-1', 'module.weapon.autocannon-mk1'], ['weapon-2', 'module.weapon.pulse-laser-mk1']] as const) {
    s = must(s, { type: 'BuyModule', module });
    s = must(s, { type: 'Install', slot, instance: `module-instance.${s.nextInstance - 1}`, expectedFitVersion: s.fitVersion });
  }
  return allLessonsBut({ ...s, credits: 20_000 }, except);
}

/** The Jackal (as above) just undocked, for the hub's Ship page. */
function jackalFlying(): GameState {
  return must(must(jackal(null), { type: 'Undock' }), { type: 'SkipDocking' });
}

function colony(): GameState {
  let s = must(createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true }, credits: 4000, ship: { ...s.ship, x: site.x - 20, y: site.y + site.manageRadius - 30, vx: 0, vy: 0 } };
  s = must(s, { type: 'Claim', site: site.id });
  s = must(s, { type: 'Build', def: 'building.industry.refinery', socket: 0 });
  s = must(s, { type: 'Build', def: 'building.power.solar-array', socket: 1 });
  s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { [FERRITE]: 40 } }] };
  return allLessonsBut({ ...s, target: site.id }, 'lesson.recipe');
}

async function waitForServer(server: ReturnType<typeof spawn>): Promise<void> {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error(`vite preview exited (code ${server.exitCode}); is port ${PORT} in use?`);
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`vite preview did not start on ${BASE}`);
}

async function injectSave(page: Page, text: string): Promise<void> {
  await page.evaluate(
    (value) =>
      new Promise<void>((done, fail) => {
        const req = indexedDB.open('beltborn', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('saves');
        req.onsuccess = () => {
          const tx = req.result.transaction('saves', 'readwrite');
          tx.objectStore('saves').put(value, 'save.slot-a');
          tx.objectStore('saves').put(value, 'save.slot-b');
          tx.oncomplete = () => done();
          tx.onerror = () => fail(tx.error);
        };
        req.onerror = () => fail(req.error);
      }),
    text,
  );
}

async function openWith(context: BrowserContext, state: GameState, errors: string[], textSize: string | null = null): Promise<Page> {
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
  await injectSave(first, encodeSave(state, 1000, Date.now(), content));
  if (textSize) await first.evaluate((t) => localStorage.setItem('beltborn.settings.text-size', t), textSize);
  await first.close();
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 20_000 });
  return page;
}

type R = { left: number; top: number; right: number; bottom: number };
interface Measure {
  coach: { id: string; target: string; place: string; dock: string; card: R | null; chip: R | null; targetRect: R | null; tabBar: R | null; problems: string[] };
  names: { checked: number; subs: number; problems: string[] };
  workshop: null | { page: string; columns: number[]; columnShare: number[]; hull: { w: number; h: number } | null; scale: string | null; dpr: string | null; sockets: number; minSocket: number; minGap: number; overHull: number; hullShown: number; stats: null | { column: string; shown: number; chips: number; total: number; changed: string[] }; detail: null | { name: boolean; action: boolean } };
  /** The sheet header's small print (`.fr-sub`): none, shown, or folded away while PIP's card sits in the strip. */
  header: { sub: 'none' | 'shown' | 'folded' | 'hidden'; text: string };
  /** Layout problems (M6-UI-MOBILE-03): key stats, or the detail's name or button, not on screen without scrolling. */
  layout: string[];
}

/** Everything measured in the page: the coach card against what it must not cover, list names, and the Workshop. */
async function measure(page: Page, flight: boolean): Promise<Measure> {
  const ship = flight
    ? await page.evaluate(() => {
        const w = window as unknown as { beltbornState: () => { ship: { x: number; y: number } }; beltbornWorldToScreen: (x: number, y: number) => { x: number; y: number; scale: number } };
        const s = w.beltbornState().ship;
        return w.beltbornWorldToScreen(s.x, s.y);
      })
    : null;
  return page.evaluate((shipAt) => {
    const rect = (el: Element | null): R | null => {
      if (!el || (el as HTMLElement).hidden || el.closest('[hidden]')) return null;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null;
    };
    const overlap = (a: R, b: R): number => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const card = rect(document.getElementById('coach'));
    const chip = rect(document.getElementById('coach-chip'));
    const shown = card ?? chip;
    const targetRect = rect(document.getElementById('coach-spot')) ?? rect(document.getElementById('coach-bracket')) ?? rect(document.getElementById('coach-edge'));
    const tabBar = rect(document.querySelector('#panel .fr-bottom'));
    const problems: string[] = [];
    if (shown && targetRect && overlap(shown, targetRect) > 0) problems.push(`card covers its target (${Math.round(overlap(shown, targetRect))} px²)`);
    if (shown && tabBar && overlap(shown, tabBar) > 0) problems.push(`card covers the tab bar (${Math.round(overlap(shown, tabBar))} px²)`);
    // 'coach-side' is the old build's beside-the-sheet layout (the "before" captures); it never sat on the sheet.
    if (shown && rect(document.querySelector('#panel .frame')) && !document.body.classList.contains('coach-side') && document.getElementById('coach')?.dataset['place'] !== 'chip-open') {
      // On a sheet: the card must not cover a list name, a price or a button.
      const range = document.createRange();
      const textRect = (el: Element): R | null => {
        if (!rect(el)) return null;
        range.selectNodeContents(el);
        const b = range.getBoundingClientRect();
        return b.width > 0 ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom } : null;
      };
      // Buttons, prices and the ship by their boxes; names, titles and kinds by their words.
      for (const el of Array.from(document.querySelectorAll('#panel .li-label, #panel .li-badge, #panel button, #panel .dt-head h3, #panel .dt-kind, #panel .ship-fig, #panel .fr-title h2, #panel .fr-sub, #panel .fr-chip'))) {
        const whole = el.matches('button, .ship-fig, .fr-chip') ? rect(el) : textRect(el);
        // Clipped to its scrolling column first (M6-UI-MOBILE-02), as qa:capture does: words scrolled out of view are
        // not under the card.
        const c = rect(el.closest('.ld-list, .ld-detail, .scroll, .fr-body'));
        const r = whole && c ? { left: Math.max(whole.left, c.left), top: Math.max(whole.top, c.top), right: Math.min(whole.right, c.right), bottom: Math.min(whole.bottom, c.bottom) } : whole;
        if (r && r.right > r.left && r.bottom > r.top && overlap(shown, r) > 4) problems.push(`card covers ${el.className || el.tagName}: "${(el.textContent ?? '').trim().slice(0, 30)}"`);
      }
    }
    // The highlight stays on its sheet's screen (inside the bezel).
    const frameEl = document.querySelector<HTMLElement>('#panel .frame');
    const spotEl = document.getElementById('coach-spot');
    if (frameEl && rect(frameEl) && spotEl && rect(spotEl)) {
      const f = frameEl.getBoundingClientRect();
      const screen = { left: f.left + frameEl.clientLeft, top: f.top + frameEl.clientTop, right: f.left + frameEl.clientLeft + frameEl.clientWidth, bottom: f.top + frameEl.clientTop + frameEl.clientHeight };
      const sp = rect(spotEl)!;
      const past = Math.max(screen.left - sp.left, screen.top - sp.top, sp.right - screen.right, sp.bottom - screen.bottom);
      if (past > 0.5) problems.push(`highlight reaches ${Math.round(past)} px past the sheet's screen`);
    }
    if (shipAt && shown) {
      const s = { left: shipAt.x - 24, top: shipAt.y - 24, right: shipAt.x + 24, bottom: shipAt.y + 24 };
      if (overlap(shown, s) > 0) problems.push('card covers the player ship');
      if (targetRect) {
        // The line from the ship to the target (or its edge arrow), sampled.
        const tx = (targetRect.left + targetRect.right) / 2;
        const ty = (targetRect.top + targetRect.bottom) / 2;
        let hit = 0;
        for (let i = 0; i <= 40; i++) {
          const x = shipAt.x + ((tx - shipAt.x) * i) / 40;
          const y = shipAt.y + ((ty - shipAt.y) * i) / 40;
          if (x >= shown.left && x <= shown.right && y >= shown.top && y <= shown.bottom) hit++;
        }
        if (hit > 0) problems.push(`card sits on the line from the ship to its target (${hit}/41 samples)`);
      }
      for (const id of ['status', 'minimap', 'btn-pause', 'action-cluster', 'top-buttons']) {
        const r = rect(document.getElementById(id));
        if (r && overlap(shown, r) > 0) problems.push(`card covers #${id}`);
      }
    }
    // List names: whole words, not clipped, not cut short.
    const names: string[] = [];
    let checked = 0;
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('#panel .li-label'))) {
      if (!rect(el)) continue;
      checked++;
      const text = el.textContent ?? '';
      if (el.scrollWidth > el.clientWidth + 1) names.push(`clipped sideways: "${text}"`);
      if (el.scrollHeight > el.clientHeight + 1) names.push(`cut short (clamped): "${text}"`);
      const node = el.firstChild;
      if (node && node.nodeType === Node.TEXT_NODE) {
        let at = 0;
        for (const word of text.split(/\s+/)) {
          const i = text.indexOf(word, at);
          if (word.length > 1 && i >= 0) {
            const range = document.createRange();
            range.setStart(node, i);
            range.setEnd(node, i + word.length);
            const lines = new Set(Array.from(range.getClientRects()).filter((r) => r.width > 0).map((r) => Math.round(r.top)));
            if (lines.size > 1) names.push(`word split across lines: "${word}" in "${text}"`);
          }
          at = i + word.length;
        }
      }
    }
    // Sub lines under names: never cut short (M6-UI-MOBILE-02; before, one line with an ellipsis that could cut a word).
    let subs = 0;
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('#panel .li-sub'))) {
      if (!rect(el)) continue;
      subs++;
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) names.push(`sub line cut short: "${(el.textContent ?? '').trim()}"`);
    }
    // The Workshop or the hub's Ship page: columns, the hull's drawn size (the canvas's opaque pixels), sockets, and
    // how much of the hull and of the stats show at once (each clipped to its scrolling column).
    let workshop: Measure['workshop'] = null;
    const layout: string[] = [];
    const ws = document.querySelector('#panel .ld.workshop') ?? document.querySelector('#panel .split-fig');
    if (ws) {
      const shownShare = (el: Element | null): number => {
        if (!el || !rect(el)) return 0;
        const r = el.getBoundingClientRect();
        const c = el.parentElement?.closest('.ld-list, .ld-detail, .scroll, .fig-col')?.getBoundingClientRect() ?? r;
        const vis = Math.max(0, Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top)) * Math.max(0, Math.min(r.right, c.right) - Math.max(r.left, c.left));
        return Math.round((vis / Math.max(1, r.width * r.height)) * 100);
      };
      // The columns (M6-UI-MOBILE-03: the stats strip across the shop side is not a column).
      const cols = Array.from(ws.children).filter((c) => !c.classList.contains('ws-strip')).map((c) => (c as HTMLElement).getBoundingClientRect().width);
      const total = ws.getBoundingClientRect().width;
      const canvas = ws.querySelector<HTMLCanvasElement>('.ship-fig canvas');
      let hull: { w: number; h: number } | null = null;
      let hullRect: R | null = null;
      if (canvas) {
        const g = canvas.getContext('2d')!;
        const d = g.getImageData(0, 0, canvas.width, canvas.height).data;
        let x0 = canvas.width, y0 = canvas.height, x1 = -1, y1 = -1;
        for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) if (d[(y * canvas.width + x) * 4 + 3]! > 0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
        const cr = canvas.getBoundingClientRect();
        const k = cr.width / canvas.width;
        if (x1 >= 0) {
          hull = { w: Math.round((x1 - x0 + 1) * k), h: Math.round((y1 - y0 + 1) * k) };
          hullRect = { left: cr.left + x0 * k, top: cr.top + y0 * k, right: cr.left + (x1 + 1) * k, bottom: cr.top + (y1 + 1) * k };
        }
      }
      const sockets = Array.from(ws.querySelectorAll<HTMLElement>('.ship-fig [data-socket]')).map((s) => s.getBoundingClientRect());
      let minGap = Infinity;
      for (let i = 0; i < sockets.length; i++) for (let j = i + 1; j < sockets.length; j++) {
        const a = sockets[i]!, b = sockets[j]!;
        minGap = Math.min(minGap, Math.hypot(a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2));
      }
      // Sockets drawn over the hull: their visible plate (the middle 26 px) inside the hull's box.
      const overHull = hullRect ? sockets.filter((s) => overlap({ left: s.left + 9, top: s.top + 9, right: s.right - 9, bottom: s.bottom - 9 }, hullRect!) > 0).length : 0;
      const statsEl = ws.querySelector('#ship-stats, #ship-status-stats');
      const statsCol = statsEl?.closest('.ws-strip') ? 'strip' : statsEl?.closest('.ws-ship') ? 'ship' : statsEl?.closest('.ld-detail') ? 'detail' : statsEl?.closest('.ld-list') ? 'list' : statsEl ? 'other' : 'none';
      // M6-UI-MOBILE-03 (standing rule: the key stats are on screen without scrolling while shopping): each of the six
      // stat boxes wholly on screen as the page opens: inside the window and its scrolling column, not under PIP's
      // card or chip. And the detail's name and its action button (Buy & fit, Remove or Open) wholly on screen too.
      const coachBox = card ?? chip;
      const wholly = (el: Element): boolean => {
        const r = rect(el);
        if (!r) return false;
        const c = el.closest('.ld-list, .ld-detail, .scroll, .fr-body')?.getBoundingClientRect();
        const inWindow = r.left >= -0.5 && r.top >= -0.5 && r.right <= window.innerWidth + 0.5 && r.bottom <= window.innerHeight + 0.5;
        const inColumn = !c || (r.left >= c.left - 0.5 && r.top >= c.top - 0.5 && r.right <= c.right + 0.5 && r.bottom <= c.bottom + 0.5);
        return inWindow && inColumn && !(coachBox && overlap(coachBox, r) > 0);
      };
      const chipEls = statsEl ? Array.from(statsEl.children) : [];
      const changed = chipEls.filter((c) => c.classList.contains('changed')).map((c) => (c.textContent ?? '').replace(/\s+/g, ' ').trim());
      const dt = ws.matches('.ld.workshop') ? ws.querySelector('.ld-detail .dt') : null;
      const detail = dt && rect(dt) ? { name: (() => { const n = dt.querySelector('.dt-head h3'); return n !== null && wholly(n); })(), action: (() => { const b = dt.querySelector('.btns button'); return b === null || wholly(b); })() } : null;
      // The hull's share on screen: its opaque box against its column's visible area.
      const col = canvas?.closest('.ld-list, .fig-col')?.getBoundingClientRect() ?? null;
      const hullShown = hullRect && col ? Math.round((Math.max(0, Math.min(hullRect.bottom, col.bottom) - Math.max(hullRect.top, col.top)) * Math.max(0, Math.min(hullRect.right, col.right) - Math.max(hullRect.left, col.left)) * 100) / Math.max(1, (hullRect.right - hullRect.left) * (hullRect.bottom - hullRect.top))) : 0;
      workshop = { page: ws.matches('.split-fig') ? 'ship' : 'workshop', columns: cols.map(Math.round), columnShare: cols.map((c) => Math.round((c / total) * 100)), hull, scale: canvas?.dataset['scale'] ?? null, dpr: canvas?.dataset['dpr'] ?? null, sockets: sockets.length, minSocket: sockets.length ? Math.round(Math.min(...sockets.map((s) => Math.min(s.width, s.height)))) : 0, minGap: Number.isFinite(minGap) ? Math.round(minGap) : 0, overHull, hullShown, stats: statsEl ? { column: statsCol, shown: shownShare(statsEl), chips: chipEls.filter(wholly).length, total: chipEls.length, changed } : null, detail };
      if (workshop.page === 'workshop') {
        const st = workshop.stats;
        if (!st || st.chips < st.total) layout.push(`only ${st?.chips ?? 0} of ${st?.total ?? 6} key stats on screen without scrolling`);
        if (detail && !detail.name) layout.push("the detail's name is not wholly on screen");
        if (detail && !detail.action) layout.push("the detail's button is not wholly on screen");
      }
    }
    const subEl = document.querySelector<HTMLElement>('#panel .frame > .fr-head .fr-sub');
    const header: Measure['header'] = { sub: !subEl ? 'none' : rect(subEl) ? 'shown' : subEl.closest('.fr-head')?.classList.contains('pip-strip') ? 'folded' : 'hidden', text: subEl?.textContent ?? '' };
    return {
      coach: { id: document.body.dataset['coach'] ?? '', target: document.body.dataset['coachTarget'] ?? '', place: document.getElementById('coach')?.dataset['place'] ?? '', dock: card ? (document.getElementById('coach')?.dataset['dock'] ?? '') : chip ? 'chip' : '', card, chip, targetRect, tabBar, problems },
      names: { checked, subs, problems: names },
      workshop,
      header,
      layout,
    };
  }, ship);
}

interface Scene {
  readonly name: string;
  /** Captured at 3 device pixels per CSS pixel on the phones whatever QA_PHONE_DPR says (the pixel-scale measurement). */
  readonly measuring?: boolean;
  readonly state: () => GameState;
  readonly prepare: (page: Page) => Promise<void>;
  readonly flight?: boolean;
  /** A text size from Settings (the largest text leaves least room, so PIP folds to his chip). */
  readonly textSize?: string;
}

const tapIf = async (page: Page, selector: string): Promise<void> => {
  const l = page.locator(selector);
  if ((await l.count()) > 0 && (await l.first().isVisible())) await l.first().tap();
};

const SCENES: readonly Scene[] = [
  { name: 'market-sell', state: () => onboarding('sell', { [FERRITE]: 50 }), prepare: async (p) => tapIf(p, '#tab-trade') },
  { name: 'market-sell-largest', state: () => onboarding('sell', { [FERRITE]: 50 }), prepare: async (p) => tapIf(p, '#tab-trade'), textSize: 'largest' },
  { name: 'workshop-kestrel', state: () => ({ ...onboarding('fit', {}), credits: 2_500 }), prepare: async (p) => tapIf(p, '#tab-workshop'), measuring: true },
  { name: 'workshop-jackal', state: () => jackal('lesson.extra-spots'), prepare: async (p) => tapIf(p, '#tab-workshop'), measuring: true },
  // The fold to PIP's chip, forced: the card's words drawn three times larger leave it no free space on the sheet.
  {
    name: 'workshop-kestrel-chip',
    state: () => ({ ...onboarding('fit', {}), credits: 2_500 }),
    prepare: async (p) => {
      await p.addStyleTag({ content: '.coach-card.docked .coach-line { font-size: 3em; }' });
      await tapIf(p, '#tab-workshop');
    },
  },
  { name: 'workshop-jackal-largest', state: () => jackal('lesson.extra-spots'), prepare: async (p) => tapIf(p, '#tab-workshop'), textSize: 'largest' },
  { name: 'workshop-kestrel-largest', state: () => ({ ...onboarding('fit', {}), credits: 2_500 }), prepare: async (p) => tapIf(p, '#tab-workshop'), textSize: 'largest' },
  {
    name: 'hub-ship',
    state: jackalFlying,
    prepare: async (p) => {
      await p.locator('#btn-pause').tap();
      await p.locator('#btn-ship').tap();
    },
  },
  {
    name: 'colony-recipe',
    state: colony,
    prepare: async (p) => {
      await p.waitForSelector('#btn-action[data-label="MANAGE"]', { timeout: 10_000 });
      await p.locator('#btn-action').tap();
      await p.waitForSelector('#colony-bottleneck');
      await tapIf(p, '#panel [data-building]');
    },
  },
  ...(['build', 'drones', 'storage'] as const).map((tab) => ({
    name: `colony-${tab}`,
    state: colony,
    prepare: async (p: Page) => {
      await p.waitForSelector('#btn-action[data-label="MANAGE"]', { timeout: 10_000 });
      await p.locator('#btn-action').tap();
      await p.waitForSelector('#colony-bottleneck');
      await p.locator(`#colony-tab-${tab}`).tap();
    },
  })),
  { name: 'flight-talk', state: () => talkStep(false), prepare: async (p) => { await p.waitForTimeout(1500); }, flight: true },
  { name: 'flight-talk-far', state: () => talkStep(true), prepare: async (p) => { await p.waitForTimeout(1500); }, flight: true },
  { name: 'hangar', state: () => jackal('lesson.hangar'), prepare: async (p) => tapIf(p, '#tab-hangar') },
  { name: 'jobs', state: () => jackal('lesson.contracts'), prepare: async (p) => tapIf(p, '#tab-contracts') },
  { name: 'people', state: () => jackal(null), prepare: async (p) => tapIf(p, '#tab-people') },
];

async function main(): Promise<void> {
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', DIST, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const log: string[] = [];
  const errors: string[] = [];
  const all: Record<string, Measure> = {};
  let failures = 0;
  try {
    await waitForServer(server);
    const browser = await chromium.launch();
    const views = [
      { name: 'phone-844', options: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true } },
      { name: 'phone-932', options: { viewport: { width: 932, height: 430 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true } },
      { name: 'pc-1280', options: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: true } },
      { name: 'pc-1920', options: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, hasTouch: true } },
    ];
    for (const view of views) {
      for (const scene of SCENES) {
        if (ONLY && !ONLY.has(scene.name)) continue;
        const phone = 'isMobile' in view.options && view.options.isMobile === true;
        const context = await browser.newContext(phone ? { ...view.options, deviceScaleFactor: scene.measuring ? 3 : PHONE_DPR } : view.options);
        const page = await openWith(context, scene.state(), errors, scene.textSize ?? null);
        await scene.prepare(page);
        await page.waitForTimeout(900);
        const file = `${view.name}-${scene.name}.png`;
        writeFileSync(join(OUT, file), await page.screenshot());
        const m = await measure(page, scene.flight === true);
        all[`${view.name}/${scene.name}`] = m;
        const c = m.coach;
        const rr = (r: R | null): string => (r ? `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.right - r.left)}x${Math.round(r.bottom - r.top)}` : 'none');
        log.push(`${file}: coach ${c.id || 'none'} -> ${c.target || 'none'} (${c.place || (c.chip ? 'chip' : '-')}${c.dock ? `, ${c.dock}` : ''}), card ${rr(c.card)}${c.chip ? `, chip ${rr(c.chip)}` : ''}, target ${rr(c.targetRect)}`);
        for (const p of c.problems) log.push(`  COACH: ${p}`);
        log.push(`  names checked ${m.names.checked}, sub lines ${m.names.subs}${m.names.problems.length === 0 ? ', all whole' : ''}`);
        for (const p of m.names.problems) log.push(`  NAME: ${p}`);
        if (m.workshop) {
          const w = m.workshop;
          log.push(`  ${w.page} columns ${w.columns.join(' | ')} px (${w.columnShare.join(' / ')} %), hull drawn ${w.hull ? `${w.hull.w}x${w.hull.h}` : '?'} CSS px (${w.hullShown}% on screen), scale ${w.scale ?? 'n/a'} at DPR ${w.dpr ?? '?'}, ${w.sockets} sockets, smallest ${w.minSocket} px, closest centres ${w.minGap} px, ${w.overHull} drawn over the hull${w.stats ? `; stats in the ${w.stats.column} column, ${w.stats.shown}% on screen, ${w.stats.chips} of ${w.stats.total} wholly${w.stats.changed.length > 0 ? ` (changing: ${w.stats.changed.join('; ')})` : ''}` : ''}${w.detail ? `; detail name ${w.detail.name ? 'on screen' : 'OFF screen'}, button ${w.detail.action ? 'on screen' : 'OFF screen'}` : ''}`);
        }
        if (m.header.sub !== 'none') log.push(`  header small print "${m.header.text}": ${m.header.sub}`);
        for (const p of m.layout) log.push(`  LAYOUT: ${p}`);
        failures += c.problems.length + m.names.problems.length + m.layout.length;
        // M6-UI-MOBILE-03: the header's small print comes back when PIP's card goes (Got it, where the card has one).
        if (m.header.sub === 'folded' && c.card && (await page.locator('#coach-ok').isVisible())) {
          await page.locator('#coach-ok').tap();
          await page.waitForTimeout(1400);
          const back = await page.evaluate(() => {
            const sub = document.querySelector<HTMLElement>('#panel .frame > .fr-head .fr-sub');
            const r = sub?.getBoundingClientRect();
            return { shown: r !== undefined && r.width > 0 && r.height > 0, card: !document.getElementById('coach')!.hidden };
          });
          log.push(`  Got it tapped: card ${back.card ? 'still up (the next card)' : 'gone'}, small print ${back.shown ? 'back' : 'NOT back'}`);
          writeFileSync(join(OUT, `${view.name}-${scene.name}-got-it.png`), await page.screenshot());
          if (!back.card && !back.shown) failures++;
        }
        if (c.chip) {
          await page.locator('#coach-chip').tap();
          await page.waitForTimeout(400);
          writeFileSync(join(OUT, `${view.name}-${scene.name}-chip-open.png`), await page.screenshot());
          const open = await page.evaluate(() => ({ card: !document.getElementById('coach')!.hidden, place: document.getElementById('coach')!.dataset['place'] }));
          log.push(`  chip tapped: card ${open.card ? 'open' : 'NOT open'} (${open.place})`);
          if (!open.card) failures++;
          await page.locator('#coach-chip').tap();
          await page.waitForTimeout(400);
          const shut = await page.evaluate(() => document.getElementById('coach')!.hidden);
          log.push(`  chip tapped again: card ${shut ? 'folded' : 'NOT folded'}`);
          if (!shut) failures++;
        }
        await context.close();
      }
    }
    await browser.close();
  } finally {
    server.kill();
  }
  log.push(errors.length === 0 ? 'console errors: none' : `console errors: ${errors.join(' | ')}`);
  log.push(`problems found: ${failures}`);
  writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
  writeFileSync(join(OUT, 'measurements.json'), JSON.stringify(all, null, 1) + '\n');
  console.log(log.join('\n'));
}

await main();
