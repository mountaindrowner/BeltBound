/**
 * node tools/qa/m7-save-v32-capture.ts   (requires a prior `npm run build`; QA_PORT picks the preview port, 4199)
 *
 * Save schema 32 in the production build (M7-SAVE-V32): two schema 31 saves are put in the game's save slots, the
 * page is opened, and the game is watched through the read-only ?e2e=1 probe:
 * - every-field: tests/fixtures/save-v31-wasp-missiles-out-turning-under-lock.json (a Wasp turning under two locked
 *   raiders, a missile out, fire modes set on it and on a parked Needle) must load at schema 32 keeping each value;
 * - before-fields: tests/fixtures/save-v31-freeport-sigils-bought.json (written before any of the five fields) must load
 *   at schema 32 with each default.
 * Then the game is left to run until it saves on its own (every 30 s of play), and the newest slot is read back: it
 * must be a schema 32 save that writes all five fields. Screenshots and a log go to docs/testing/evidence/m7-save-v32/.
 * Browser emulation is not device verification (masterplan §16.1).
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m7-save-v32');
const PORT = Number(process.env['QA_PORT'] ?? 4199);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`QA_PORT must be a port number from 1024 to 65535, got ${process.env['QA_PORT']}`);
const BASE = `http://127.0.0.1:${PORT}/`;
const log: string[] = [];
const say = (line: string): void => {
  log.push(line);
  console.log(line);
};

interface Probe {
  readonly schemaVersion: number;
  readonly tick: number;
  readonly ship: { readonly spin?: number };
  readonly fireModes?: Readonly<Record<string, string>>;
  readonly hangar: readonly { readonly fireModes?: Readonly<Record<string, string>> }[];
  readonly systems: { readonly racks?: unknown; readonly pilotFire?: unknown };
  readonly encounter: { readonly enemy: { readonly lockTick?: number } | null; readonly wing: readonly { readonly lockTick?: number }[] };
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

async function readSlots(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((done, fail) => {
        const req = indexedDB.open('beltborn', 1);
        req.onsuccess = () => {
          const store = req.result.transaction('saves', 'readonly').objectStore('saves');
          const a = store.get('save.slot-a');
          const b = store.get('save.slot-b');
          a.transaction!.oncomplete = () => done([a.result, b.result].filter((x): x is string => typeof x === 'string'));
        };
        req.onerror = () => fail(req.error);
      }),
  );
}

async function openWith(context: BrowserContext, text: string, errors: string[]): Promise<Page> {
  // The page clock is held so the probe sees the state as loaded, before a tick runs (a let-go spin eases to 0 in a
  // few ticks); `resume` lets it play.
  const first = await context.newPage();
  await first.goto(`${BASE}?e2e=1`);
  await first.waitForSelector('body[data-ready="true"]', { timeout: 30_000 });
  await injectSave(first, text);
  await first.close();
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.clock.install();
  await page.goto(`${BASE}?e2e=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 30_000 });
  return page;
}

const probe = (page: Page): Promise<Probe> => page.evaluate(() => (window as unknown as { beltbornState: () => Probe }).beltbornState());
const fields = (s: Probe): string =>
  JSON.stringify({ schema: s.schemaVersion, tick: s.tick, spin: s.ship.spin, fireModes: s.fireModes, parked: s.hangar.map((h) => h.fireModes), racks: s.systems.racks, pilotFire: s.systems.pilotFire, lockTicks: [s.encounter.enemy?.lockTick, ...s.encounter.wing.map((e) => e.lockTick)] });
function expect(ok: boolean, what: string): void {
  say(`${ok ? 'PASS' : 'FAIL'} ${what}`);
  if (!ok) process.exitCode = 1;
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const server = spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  try {
    for (let i = 0; i < 100; i++) {
      if (await fetch(BASE).then((r) => r.ok).catch(() => false)) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    const browser = await chromium.launch();
    try {
      // every-field: the values are kept as written.
      {
        const errors: string[] = [];
        const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
        const page = await openWith(context, readFileSync(join(ROOT, 'tests/fixtures/save-v31-wasp-missiles-out-turning-under-lock.json'), 'utf8').trim(), errors);
        const s = await probe(page);
        say(`every-field loaded: ${fields(s)}`);
        writeFileSync(join(OUT, 'every-field-loaded.png'), await page.screenshot());
        expect(s.schemaVersion === 32, 'every-field: loads at schema 32');
        // The save was written at tick 3011 with the nose at 4.2 rad/s; with the stick let go it eases out within a few
        // ticks, and the page may run one or two before the clock is held, so a kept spin is still above 0 here.
        expect(typeof s.ship.spin === 'number' && (s.tick - 3011 > 3 || s.ship.spin > 0), `every-field: the spin carried over (${s.ship.spin} at tick ${s.tick}, saved 4.2 at 3011)`);
        expect(JSON.stringify(s.hangar.map((h) => h.fireModes)) === JSON.stringify([{ 'weapon-1': 'auto' }]), "every-field: the parked Needle's fire mode is kept");
        expect(s.fireModes?.['weapon-3'] === 'auto', "every-field: the Wasp's fire mode is kept");
        // Let it fly until the game saves on its own (every 30 s of play), then read the newest slot back.
        await page.clock.resume();
        await page.waitForTimeout(34_000);
        const slots = await readSlots(page);
        const newest = slots.map((t) => JSON.parse(t) as { schemaVersion: number; revision: number; payload: string }).sort((a, b) => b.revision - a.revision)[0]!;
        const payload = JSON.parse(newest.payload) as Probe;
        say(`every-field autosaved: revision ${newest.revision}, ${fields(payload)}`);
        writeFileSync(join(OUT, 'every-field-after-autosave.png'), await page.screenshot());
        expect(newest.schemaVersion === 32 && payload.schemaVersion === 32, 'every-field: the game saved at schema 32');
        expect(typeof payload.ship.spin === 'number' && payload.fireModes !== undefined && payload.hangar.every((h) => h.fireModes !== undefined) && payload.systems.racks !== undefined && payload.systems.pilotFire !== undefined, 'every-field: the save writes spin, fireModes (flown and parked), racks and pilotFire');
        expect([payload.encounter.enemy, ...payload.encounter.wing].every((e) => e === null || typeof e.lockTick === 'number'), 'every-field: every hostile in the save has a lockTick');
        expect(errors.length === 0, `every-field: no page errors${errors.length > 0 ? ` (${errors.join(' | ')})` : ''}`);
        await context.close();
      }
      // before-fields: each default.
      {
        const errors: string[] = [];
        const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
        const page = await openWith(context, readFileSync(join(ROOT, 'tests/fixtures/save-v31-freeport-sigils-bought.json'), 'utf8').trim(), errors);
        const s = await probe(page);
        await page.clock.resume();
        say(`before-fields loaded: ${fields(s)}`);
        writeFileSync(join(OUT, 'before-fields-loaded.png'), await page.screenshot());
        expect(s.schemaVersion === 32, 'before-fields: loads at schema 32');
        expect(s.ship.spin === 0 && JSON.stringify(s.fireModes) === '{}' && JSON.stringify(s.systems.racks) === '{}' && JSON.stringify(s.systems.pilotFire) === JSON.stringify({ enemy: null, tick: 0 }), 'before-fields: spin 0, no fire mode, racks full, turrets waiting');
        expect(errors.length === 0, `before-fields: no page errors${errors.length > 0 ? ` (${errors.join(' | ')})` : ''}`);
        await context.close();
      }
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
  }
  writeFileSync(join(OUT, 'log.txt'), `${log.join('\n')}\n`);
}

main().catch((e: unknown) => {
  console.error(e);
  process.exitCode = 1;
});
