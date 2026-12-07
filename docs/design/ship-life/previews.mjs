// Ship Life: capture deterministic frames of each ship's signature motion, and check the page at phone and PC sizes.
// Usage (from the repository root, after extract.py):
//   node docs/design/ship-life/previews.mjs <out dir>
//   python3 -I docs/design/ship-life/previews.py <out dir> docs/design/ship-life/previews
// Writes <out dir>/frames/<ship>/NNN.png, <out dir>/shots/*.png and <out dir>/report.json. Offline: a local
// static server for this folder and the preinstalled Chromium.
/* global process, console, Buffer, URL, window, document */
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2];
if (!OUT) { console.error('usage: node previews.mjs <out dir>'); process.exit(2); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  const file = join(HERE, path || 'index.html');
  if (!file.startsWith(HERE)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

// Each ship's signature: a timeline in milliseconds. holds: [from, to, key]; taps: [at, action].
const SIG = {
  kestrel: { ms: 3200, holds: [[0, 1300, 'thrust'], [1100, 2000, 'right'], [2000, 2500, 'brake']], taps: [[2700, 'hit']] },
  burro: { ms: 3400, holds: [[0, 1700, 'mine'], [1800, 2500, 'thrust'], [2500, 3000, 'brake'], [2200, 2700, 'left']], taps: [] },
  needle: { ms: 3200, holds: [[0, 2000, 'thrust'], [700, 1900, 'left']], taps: [[2300, 'hit']] },
  tern: { ms: 3200, holds: [[0, 1300, 'thrust'], [900, 1600, 'right']], taps: [[1800, 'fire'], [2050, 'fire'], [2300, 'fire'], [2750, 'hit']] },
  manta: { ms: 3400, holds: [[500, 2400, 'thrust'], [1500, 2500, 'left']], taps: [] },
  jackal: { ms: 3200, holds: [[0, 1100, 'thrust'], [900, 1800, 'right']], taps: [[2000, 'fire'], [2350, 'fire'], [2750, 'hit']] },
  meridian: { ms: 3600, holds: [[0, 1300, 'thrust'], [1200, 2200, 'left']], taps: [[2500, 'hit']] },
  taproot: { ms: 3600, holds: [[0, 1100, 'thrust'], [900, 2000, 'right'], [2000, 2600, 'brake']], taps: [[2900, 'hit']] },
};
const EVERY = 3; // one GIF frame every 3 steps of 1/60 s = 50 ms

const browser = await chromium.launch();
const report = { errors: [], views: [] };
try {
  // 1. Frames.
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') report.errors.push(`capture: ${m.text()}`); });
  page.on('pageerror', (e) => report.errors.push(`capture: ${e.message}`));
  await page.goto(base + 'index.html?capture=1');
  await page.waitForSelector('body[data-ready="1"]');
  const only = process.env.SHIPS ? process.env.SHIPS.split(',') : null;
  for (const [ship, sig] of Object.entries(SIG)) {
    if (only && !only.includes(ship)) continue;
    const frames = await page.evaluate(async ({ ship, sig, every }) => {
      const L = window.shipLife;
      await L.select(ship);
      L.setReduced(false); L.setDamaged(false); L.dock(false);
      for (const k of ['thrust', 'left', 'right', 'brake', 'mine']) L.hold(k, false);
      L.step(90); // settle
      const out = [];
      const steps = Math.round(sig.ms / (1000 / 60));
      for (let s = 0; s < steps; s++) {
        const t = s * (1000 / 60);
        for (const k of ['thrust', 'left', 'right', 'brake', 'mine']) L.hold(k, sig.holds.some(([a, b, key]) => key === k && t >= a && t < b));
        for (const [at, act] of sig.taps) if (t >= at && t - 1000 / 60 < at) L.press(act);
        L.step(1);
        if (s % every === 0) out.push(L.grab());
      }
      return out;
    }, { ship, sig, every: EVERY });
    const dir = join(OUT, 'frames', ship);
    await mkdir(dir, { recursive: true });
    for (let i = 0; i < frames.length; i++) await writeFile(join(dir, String(i).padStart(3, '0') + '.png'), Buffer.from(frames[i].split(',')[1], 'base64'));
    console.log(ship, frames.length, 'frames');
  }
  // Reduce motion must hold the secondary motion still: two idle frames a second apart are identical.
  report.reducedStill = await page.evaluate(async () => {
    const L = window.shipLife;
    const res = {};
    for (const ship of L.ships) {
      await L.select(ship);
      L.setReduced(true);
      L.step(30);
      const a = L.grab();
      L.step(60);
      res[ship] = a === L.grab();
      L.setReduced(false);
    }
    return res;
  });
  await page.close();

  // 2. The page at phone and PC sizes, driven like a person.
  const sizes = process.env.FRAMES_ONLY ? [] : [
    { name: 'phone', viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    { name: 'pc', viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  ];
  await mkdir(join(OUT, 'shots'), { recursive: true });
  for (const size of sizes) {
    const ctx = await browser.newContext(size);
    const p = await ctx.newPage();
    p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') report.errors.push(`${size.name}: ${m.text()}`); });
    p.on('pageerror', (e) => report.errors.push(`${size.name}: ${e.message}`));
    await p.goto(base + 'index.html');
    await p.waitForSelector('body[data-ready="1"]');
    await p.waitForTimeout(1500);
    await p.screenshot({ path: join(OUT, 'shots', `${size.name}-auto.png`), fullPage: true });
    const click = async (sel, holdMs) => {
      const el = p.locator(sel);
      await el.scrollIntoViewIfNeeded();
      if (holdMs) {
        const box = await el.boundingBox();
        await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await p.mouse.down();
        await p.waitForTimeout(holdMs);
        await p.mouse.up();
      } else if (size.hasTouch) await el.tap(); else await el.click();
    };
    const ships = ['kestrel', 'burro', 'needle', 'tern', 'manta', 'jackal', 'meridian', 'taproot'];
    for (const ship of ships) {
      await click(`[data-ship="${ship}"]`);
      await p.waitForTimeout(150);
      await click('[data-act="thrust"]', 500);
      await click('[data-act="left"]', 350);
      await click('[data-act="right"]', 350);
      await click('[data-act="brake"]', 250);
      await click('[data-act="fire"]');
      await click('[data-act="hit"]');
      await click('[data-act="mine"]');
      await p.waitForTimeout(300);
      if (ship === 'taproot' || ship === 'kestrel' || ship === 'burro' || ship === 'meridian') {
        await p.locator('#stage').screenshot({ path: join(OUT, 'shots', `${size.name}-${ship}.png`) });
      }
    }
    await click('[data-tog="dock"]');
    await p.waitForTimeout(500);
    await click('[data-tog="dock"]');
    await click('[data-tog="damaged"]');
    await click('[data-act="thrust"]', 400);
    await p.locator('#stage').screenshot({ path: join(OUT, 'shots', `${size.name}-damaged.png`) });
    await click('[data-tog="damaged"]');
    await click('[data-tog="reduced"]');
    await p.waitForTimeout(300);
    await click('[data-tog="reduced"]');
    await click('[data-tog="auto"]');
    await p.waitForTimeout(400);
    const m = await p.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
      smallestButton: Math.min(...[...document.querySelectorAll('button')].map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))),
      pressed: [...document.querySelectorAll('[aria-pressed="true"]')].map((b) => b.textContent.trim()),
      state: window.shipLife.state(),
    }));
    report.views.push({ size: size.name, ...m, horizontalScroll: m.scrollW > m.innerW });
    await p.screenshot({ path: join(OUT, 'shots', `${size.name}-end.png`), fullPage: true });
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
await writeFile(join(OUT, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
