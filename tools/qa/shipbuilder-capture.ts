/**
 * node tools/qa/shipbuilder-capture.ts
 *
 * D-SHIPBUILDER-03 evidence for the ship builder mock-up page (docs/design/shipbuilder/mockup.html), to
 * docs/testing/evidence/d-shipbuilder-03/. Loads the page from file in headless Chromium (Google Fonts requests are
 * refused so the run is offline and repeatable) and drives it the way a person would: tap a part, tap a connector.
 * - pc (1280x720): a cargo pod pair on the side pair, a refused booster on the nose (R1), a cargo bay on the spine
 *   (its coupler included, R2), the extra spots opened in a pair with Mirror on, Undo, Mirror off, one spot, Redo,
 *   take a part off through the in-page confirm; R3, R6 and R9 refusals; the chips read after every step.
 * - phone landscape (844x390) and phone portrait (390x844), touch, 2 device pixels per CSS pixel (not isMobile: the
 *   file has no viewport meta, which the artifact host adds when it publishes the page): an example build
 *   tapped together, a part armed, no sideways page scroll.
 * - The three example builds drawn 8x by the page's own renderer, and the feedback area saving through a stand-in
 *   for the artifact db (every write recorded) and, with no db, through this browser only.
 * Fails (exit 1) on any check that does not hold. Browser emulation is not device verification (masterplan §16.1).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/d-shipbuilder-03');
const URL = pathToFileURL(join(ROOT, 'docs/design/shipbuilder/mockup.html')).href;
mkdirSync(OUT, { recursive: true });

const failures: string[] = [];
const log: string[] = [];
function check(ok: boolean, what: string): void {
  log.push(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
}

interface Chips { [label: string]: string }
interface Sb {
  stats(): { mass: number; pipsUsed: number; pipsMade: number; speed: number; turn: number; cargo: number; hull: number; shield: number; gunMounts: number; size: [number, number] };
  state(): { nodes: { id: string; part: string; parent: string; slot: string }[]; guns: Record<string, string>; mining: Record<string, string> };
  slotScreen(owner: string, id: string, i?: number): { x: number; y: number } | null;
  nodeOf(part: string): string | null;
  example(name: string): boolean;
  picture(scale?: number): string;
}
declare global {
  interface Window { __sb: Sb; __writes: string[] }
}

async function open(browser: Browser, viewport: { width: number; height: number }, phone: boolean, fakeDb: boolean): Promise<Page> {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, colorScheme: 'dark' });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  if (fakeDb) await ctx.addInitScript(FAKE_DB);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => failures.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') log.push(`console: ${m.text()}`); });
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof (window as unknown as { __sb?: unknown }).__sb === 'object' && document.querySelectorAll('#tray .part').length > 0);
  await page.waitForTimeout(150);
  return page;
}

/** A stand-in for the artifact runtime's db: an in-memory store with snapshots; every write is recorded. */
const FAKE_DB = `(() => {
  const store = {}; const subs = {}; window.__writes = [];
  const snap = c => ({ docs: Object.entries(store[c] || {}).map(([id, v]) => ({ id, data: () => JSON.parse(JSON.stringify(v)) })) });
  const fire = c => (subs[c] || []).forEach(f => f(snap(c)));
  const db = { collection: c => ({
    doc: d => ({
      set: async v => { if (d.split('/').length !== 1) throw { code: 'invalid_argument' }; (store[c] = store[c] || {})[d] = v; window.__writes.push('set ' + c + '/' + d); fire(c); },
      delete: async () => { if (store[c]) delete store[c][d]; window.__writes.push('delete ' + c + '/' + d); fire(c); },
    }),
    onSnapshot: (f) => { (subs[c] = subs[c] || []).push(f); setTimeout(() => f(snap(c)), 30); return () => {}; },
  }) };
  window.claude = { use: async name => name === 'db' ? db : null };
})();`;

async function chips(page: Page): Promise<Chips> {
  return page.$$eval('#chips .chip', (els) => Object.fromEntries(els.map((e) => [e.querySelector('span')!.textContent!, e.querySelector('b')!.textContent!])));
}
async function msg(page: Page): Promise<string> {
  return (await page.textContent('#msg')) ?? '';
}
async function arm(page: Page, part: string): Promise<void> {
  await page.click(`#tray .part[data-part="${part}"]`);
}
async function tapSlot(page: Page, owner: string, id: string, i = 0, touch = false): Promise<void> {
  await page.locator('#cv').scrollIntoViewIfNeeded();
  const p = await page.evaluate(([o, s, k]) => window.__sb.slotScreen(o as string, s as string, k as number), [owner, id, i] as const);
  if (!p) throw new Error(`no open connector ${owner}:${id}[${i}]`);
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}
const nodeOf = (page: Page, part: string): Promise<string | null> => page.evaluate((p) => window.__sb.nodeOf(p), part);
const stats = (page: Page): ReturnType<Sb['stats']> extends infer T ? Promise<T> : never => page.evaluate(() => window.__sb.stats()) as never;
async function noSideScroll(page: Page, what: string): Promise<void> {
  const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  check(sw <= iw, `${what}: no sideways page scroll (${sw} <= ${iw})`);
}
async function savePng(name: string, dataUrl: string): Promise<void> {
  writeFileSync(join(OUT, name), Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
}

const browser = await chromium.launch();
try {
  // ------------------------------------------------------------ PC: the whole flow, one step at a time
  const pc = await open(browser, { width: 1280, height: 720 }, false, false);
  let s = await stats(pc);
  check(s.mass === 20 && s.pipsUsed === 4 && s.pipsMade === 8 && s.speed === 110 && s.cargo === 50 && s.hull === 130 && s.shield === 60 && s.gunMounts === 1, `stock Kestrel numbers (mass ${s.mass}, power ${s.pipsUsed}/${s.pipsMade}, speed ${s.speed}, cargo ${s.cargo})`);
  check(s.size[0] === 40 && s.size[1] === 48, `stock size 40x48 (${s.size.join('x')})`);
  await noSideScroll(pc, 'pc');
  await pc.screenshot({ path: join(OUT, 'page-pc-stock.png') });

  await arm(pc, 'part.union.cargo-pod-s');
  await pc.screenshot({ path: join(OUT, 'page-pc-armed.png') });
  await tapSlot(pc, 'core', 'side', 0);
  let c = await chips(pc);
  check(c['Cargo'] === '50→70' && c['Mass'] === '20→22 t', `cargo pods: chips Cargo ${c['Cargo']}, Mass ${c['Mass']}`);

  await arm(pc, 'part.union.booster-s');
  await tapSlot(pc, 'core', 'nose');
  const refused = await msg(pc);
  check(refused.includes('R1') && refused.includes('nose'), `booster on the nose refused: "${refused}"`);
  check((await stats(pc)).mass === 22, 'refusal changed nothing');
  await pc.screenshot({ path: join(OUT, 'page-pc-refused.png') });
  await pc.keyboard.press('Escape');

  await arm(pc, 'part.union.cargo-bay-s');
  await tapSlot(pc, 'core', 'spine');
  c = await chips(pc);
  const bayMsg = await msg(pc);
  check(c['Cargo'] === '50→100' && bayMsg.includes('R2') && bayMsg.includes('Coupler included'), `cargo bay with its coupler: Cargo ${c['Cargo']}; "${bayMsg}"`);

  await arm(pc, 'part.union.cargo-pod-s');
  const bay = (await nodeOf(pc, 'part.union.cargo-bay-s'))!;
  await tapSlot(pc, bay, 'flank', 0);
  const r7 = await msg(pc);
  check(r7.includes('R7') && r7.includes('+50'), `a third cargo part refused (hold at most doubles): "${r7}"`);
  await pc.keyboard.press('Escape');

  await arm(pc, 'spot.extra');
  await tapSlot(pc, 'core', 'spot-1');
  let st = await pc.evaluate(() => window.__sb.state());
  check(st.nodes.filter((n) => n.part === 'spot.extra').length === 2 && (await msg(pc)).includes('R5'), 'Mirror on: both extra spots opened');
  c = await chips(pc);
  check(c['Guns · 16 dps'] === '1→3', `Guns chip ${c['Guns · 16 dps']}`);
  await pc.screenshot({ path: join(OUT, 'page-pc-spots.png') });
  await pc.click('#undo');
  st = await pc.evaluate(() => window.__sb.state());
  check(st.nodes.filter((n) => n.part === 'spot.extra').length === 0, 'Undo closes both spots');
  await pc.click('#mirror');
  check((await pc.getAttribute('#mirror', 'aria-pressed')) === 'false', 'Mirror off');
  await arm(pc, 'spot.extra');
  await tapSlot(pc, 'core', 'spot-1');
  st = await pc.evaluate(() => window.__sb.state());
  check(st.nodes.filter((n) => n.part === 'spot.extra').length === 1, 'Mirror off: one spot');
  await pc.click('#undo');
  await pc.click('#redo');
  st = await pc.evaluate(() => window.__sb.state());
  check(st.nodes.filter((n) => n.part === 'spot.extra').length === 1, 'Redo brings the one spot back');
  // Fit a pulse laser on the new spot's turret through the selected-part panel.
  const spot = (await nodeOf(pc, 'spot.extra'))!;
  await pc.click(`#sel .tag:nth-of-type(${st.nodes.length + 1})`);
  await pc.selectOption(`#fit-${spot}_turret`, 'pulse-laser');
  c = await chips(pc);
  check(c['Power'] === '4→7/8' && c['Guns · 34 dps'] === '1→2', `pulse laser fitted: Power ${c['Power']}, Guns ${c['Guns · 34 dps']}`);
  await pc.selectOption(`#fit-${spot}_turret`, 'railgun');
  check((await msg(pc)).includes('Size M'), `railgun refused on a Small: "${await msg(pc)}"`);
  await pc.selectOption(`#fit-core_mining-1`, '').catch(() => undefined);
  await pc.click('#sel .tag:nth-of-type(1)');
  await pc.selectOption('#fit-core_mining-1', 'laser-mk2');
  const r9 = await msg(pc);
  check(r9.includes('R9'), `a Mk II mining laser over the power budget refused: "${r9}"`);
  await pc.screenshot({ path: join(OUT, 'page-pc-power.png') });

  // Remove the cargo bay: the in-page confirm lists the coupler-hung parts.
  const bayTag = await pc.$$eval('#sel .tag', (els) => els.findIndex((e) => e.textContent === 'Cargo bay S'));
  await pc.click(`#sel .tag:nth-of-type(${bayTag + 1})`);
  await pc.click('#remove');
  const conf = (await pc.textContent('#sel .confirm')) ?? '';
  check(conf.includes('Cargo bay S'), `remove asks first: "${conf.slice(0, 80)}"`);
  await pc.screenshot({ path: join(OUT, 'page-pc-remove.png') });
  await pc.click('#confirm-remove');
  c = await chips(pc);
  check(c['Cargo'] === '50→70', `cargo bay off: Cargo ${c['Cargo']}`);

  // R3 and R6.
  await pc.click('#reset');
  await arm(pc, 'part.union.midsection-s');
  await tapSlot(pc, 'core', 'spine');
  const mid = (await nodeOf(pc, 'part.union.midsection-s'))!;
  await arm(pc, 'part.union.midsection-s');
  await tapSlot(pc, mid, 'spine');
  const r3 = await msg(pc);
  check(r3.includes('R3'), `a midsection behind a midsection refused: "${r3}"`);
  await arm(pc, 'part.union.cargo-bay-s');
  await tapSlot(pc, mid, 'spine');
  const r6 = await msg(pc);
  check(r6.includes('R6') && r6.includes('build box'), `midsection + bay refused by the build box: "${r6}"`);
  await pc.screenshot({ path: join(OUT, 'page-pc-box.png') });
  await pc.keyboard.press('Escape');

  // Tap a connector first: the tray says what fits.
  await tapSlot(pc, mid, 'top');
  const greyed = await pc.$$eval('#tray .part.no', (els) => els.length);
  check(greyed >= 8, `connector first: ${greyed} parts greyed with a reason`);
  await pc.screenshot({ path: join(OUT, 'page-pc-connector.png') });

  // The examples, each the same commands; the page's own renderer at 8x.
  for (const [name, file] of [['Hauler', 'build-hauler-8x.png'], ['Interceptor', 'build-interceptor-8x.png'], ['Artillery', 'build-artillery-8x.png']] as const) {
    await pc.click(`#examples .btn:text-is("${name}")`);
    const m = await msg(pc);
    check(m.startsWith(name), `example ${name} builds: "${m.slice(0, 60)}"`);
    s = await stats(pc);
    log.push(`     ${name}: mass ${s.mass}/30, power ${s.pipsUsed}/${s.pipsMade}, speed ${s.speed}, turn ${s.turn}%, cargo ${s.cargo}, hull ${s.hull}, guns ${s.gunMounts}, size ${s.size.join('x')}`);
    await savePng(file, await pc.evaluate(() => window.__sb.picture(8)));
  }
  s = await stats(pc);
  check(s.pipsUsed === 10 && s.pipsMade === 10 && s.gunMounts === 3, `Artillery: power ${s.pipsUsed}/${s.pipsMade}, gun mounts ${s.gunMounts}`);
  await pc.click('#examples .btn:text-is("Hauler")');
  s = await stats(pc);
  check(s.cargo === 80 && s.size[1] === 60 && s.speed === 110, `Hauler: cargo ${s.cargo}, length ${s.size[1]}, speed ${s.speed}`);
  await pc.evaluate(() => window.scrollTo(0, 0));
  await pc.screenshot({ path: join(OUT, 'page-pc.png') });

  // Feedback with no db: kept in this browser only.
  await pc.click('#marks .mark:nth-child(4) .vote button[data-v="like"]');
  await pc.fill('#bname', 'Test hauler');
  await pc.click('#bsave');
  await pc.waitForTimeout(100);
  const status = (await pc.textContent('#status')) ?? '';
  check(status.includes('this browser only'), `no db: "${status}"`);
  check((await pc.$$eval('#builds .build', (e) => e.length)) === 1, 'build saved locally');
  await pc.locator('.fb').screenshot({ path: join(OUT, 'page-pc-feedback-local.png') });

  // ------------------------------------------------------------ the db path (a stand-in for the artifact runtime)
  const dbp = await open(browser, { width: 1280, height: 720 }, false, true);
  await dbp.waitForFunction(() => document.getElementById('status')!.textContent!.startsWith('Saved to this page'));
  await dbp.click('#marks .mark:nth-child(2) .vote button[data-v="change"]');
  await dbp.fill('#note-part_union_midsection-s', 'longer please');
  await dbp.click('#examples .btn:text-is("Interceptor")');
  await dbp.fill('#bname', 'Quick one');
  await dbp.click('#bsave');
  await dbp.fill('#note', 'Box feels tight.');
  await dbp.waitForTimeout(900);
  const writes = await dbp.evaluate(() => [...new Set(window.__writes)].sort());
  log.push(`     db writes: ${writes.join(', ')}`);
  check(['set builds/quick_one', 'set drafts/current', 'set marks/part_union_midsection-s', 'set notes/page'].every((w) => writes.includes(w)), 'db keys: marks/<part id>, builds/<name>, drafts/current, notes/page');
  await dbp.click('#examples .btn:text-is("Hauler")');
  await dbp.click('#builds .build .btn:text-is("Load")');
  st = await dbp.evaluate(() => window.__sb.state());
  check(st.nodes.some((n) => n.part === 'spot.extra') && st.guns[`${st.nodes.find((n) => n.part === 'spot.extra')!.id}:turret`] === 'pulse-laser', 'a saved build loads back');
  await dbp.waitForFunction(() => document.getElementById('status')!.textContent!.startsWith('Saved to this page'));
  await dbp.locator('.fb').screenshot({ path: join(OUT, 'page-pc-feedback-db.png') });

  // ------------------------------------------------------------ phones
  const land = await open(browser, { width: 844, height: 390 }, true, false);
  await land.tap('#examples .btn:text-is("Artillery")');
  await land.tap('#tray .part[data-part="part.union.shield-mast-s"]');
  await noSideScroll(land, 'phone landscape');
  await land.screenshot({ path: join(OUT, 'page-phone-landscape.png') });
  await land.tap('#reset');
  await land.tap('#tray .part[data-part="part.union.cargo-pod-s"]');
  await tapSlot(land, 'core', 'side', 1, true);
  c = await chips(land);
  check(c['Cargo'] === '50→70', `phone landscape: a tap on the starboard side connector fits the pods (Cargo ${c['Cargo']})`);
  await land.screenshot({ path: join(OUT, 'page-phone-landscape-tap.png') });

  const port = await open(browser, { width: 390, height: 844 }, true, false);
  await port.tap('#examples .btn:text-is("Hauler")');
  await noSideScroll(port, 'phone portrait');
  await port.screenshot({ path: join(OUT, 'page-phone-portrait.png') });
  await port.tap('#tray .part[data-part="part.union.turret-ring-s"]');
  await port.evaluate(() => window.scrollTo(0, 0));
  await port.screenshot({ path: join(OUT, 'page-phone-portrait-armed.png') });
  await port.screenshot({ path: join(OUT, 'page-phone-portrait-full.png'), fullPage: true });

  // Light theme on PC, for the token check.
  const light = await browser.newContext({ viewport: { width: 1280, height: 720 }, colorScheme: 'light' });
  await light.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const lp = await light.newPage();
  await lp.goto(URL, { waitUntil: 'domcontentloaded' });
  await lp.waitForFunction(() => document.querySelectorAll('#tray .part').length > 0);
  await lp.click('#examples .btn:text-is("Interceptor")');
  await lp.screenshot({ path: join(OUT, 'page-pc-light.png') });
} catch (e) {
  failures.push(`stopped: ${(e as Error).message.split('\n')[0]}`);
} finally {
  await browser.close();
}

writeFileSync(join(OUT, 'capture-log.txt'), log.join('\n') + '\n');
console.log(log.join('\n'));
if (failures.length > 0) {
  console.error(`\nshipbuilder capture: ${failures.length} failed:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`\nshipbuilder capture ok: ${OUT}`);
