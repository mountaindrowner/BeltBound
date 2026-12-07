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

// One tour for every ship, so the GIFs and the contact sheet compare like with like (milliseconds).
// holds: [from, to, key]; taps: [at, action] where action is fire, hit, dock1, dock0, dmg1 or dmg0.
const TOUR = {
  ms: 10000,
  holds: [[500, 2400, 'thrust'], [1300, 2000, 'right'], [2000, 2700, 'left'], [2700, 3300, 'brake'], [5000, 6400, 'mine'],
    [8000, 8900, 'thrust'], [8400, 9000, 'right']],
  taps: [[3500, 'fire'], [3750, 'fire'], [4000, 'fire'], [4500, 'hit'], [6600, 'dock1'], [7800, 'dock0'], [7950, 'dmg1'], [9300, 'hit'], [9950, 'dmg0']],
};
const SHIPS = ['kestrel', 'needle', 'manta', 'taproot'];
const SIG = Object.fromEntries(SHIPS.map((s) => [s, TOUR]));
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
      L.setReduced(false); L.setDamaged(false); L.dock(false);
      await L.select(ship);
      for (const k of ['thrust', 'left', 'right', 'brake', 'mine']) L.hold(k, false);
      L.step(90); // settle
      const out = [];
      const steps = Math.round(sig.ms / (1000 / 60));
      for (let s = 0; s < steps; s++) {
        const t = s * (1000 / 60);
        for (const k of ['thrust', 'left', 'right', 'brake', 'mine']) L.hold(k, sig.holds.some(([a, b, key]) => key === k && t >= a && t < b));
        for (const [at, act] of sig.taps) {
          if (!(t >= at && t - 1000 / 60 < at)) continue;
          if (act === 'dock1' || act === 'dock0') L.dock(act === 'dock1');
          else if (act === 'dmg1' || act === 'dmg0') L.setDamaged(act === 'dmg1');
          else L.press(act);
        }
        L.step(1);
        if (s % every === 0) out.push(L.grab());
        if (L.palette().length) throw new Error(ship + ': off-palette pixels ' + L.palette().join(','));
      }
      return out;
    }, { ship, sig, every: EVERY });
    const dir = join(OUT, 'frames', ship);
    await mkdir(dir, { recursive: true });
    for (let i = 0; i < frames.length; i++) await writeFile(join(dir, String(i).padStart(3, '0') + '.png'), Buffer.from(frames[i].split(',')[1], 'base64'));
    console.log(ship, frames.length, 'frames');
  }
  // Reduce motion must show the rest pose: two frames a second apart are identical, even while turning.
  report.reducedStill = await page.evaluate(async () => {
    const L = window.shipLife;
    const res = {};
    for (const ship of L.ships) {
      await L.select(ship);
      L.setReduced(true);
      L.step(30);
      const a = L.grab();
      L.step(60);
      const still = a === L.grab();
      // While thrusting, turning and firing, every part stays in its rest place (the sky still turns).
      L.hold('right', true); L.hold('thrust', true); L.press('fire'); L.press('hit');
      L.step(40);
      const rest = L.parts().every((p) => !p.dx && !p.dy && !p.shx && !p.shy && !p.spread && !p.st && !p.bank);
      L.hold('right', false); L.hold('thrust', false);
      res[ship] = still && rest;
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
    const ships = SHIPS;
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
      if (process.env.ALL_SHOTS) {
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
