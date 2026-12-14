/**
 * node tools/qa/m7-ai-flight-capture.ts <label>     (dev server running: `npm run dev`, or QA_BASE=<url>)
 * node tools/qa/m7-ai-flight-capture.ts --plot      (draws the trail plot from the labels already captured)
 *
 * Hostile flight evidence (M7-AI-FLIGHT; owner 2026-12-13: "ai ships shouldnt be able to strafe unless they have special
 * equipment to do so, they should fly like a player would") in headless Chromium. Combat tester: a bare Kestrel (no guns,
 * Can't die) holding still; one hostile at 500; 16 s of the fight sampled ten times a second through the ?e2e=1 tester
 * probe, with three stills per hostile. Run once against a build from before the change (label `before`) and once
 * after (label `after`), then `--plot` draws each hostile's path round the ship, before beside after, its position
 * every 0.1 s, dots fading from start to end. Everything goes to docs/testing/evidence/m7-ai-flight/.
 * Imports nothing from src (one copy of this tool drives either build). Reads the game through the probes only. Browser emulation is not device verification (masterplan §16.1).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = join(ROOT, 'docs/testing/evidence/m7-ai-flight');
const BASE = process.env['QA_BASE'] ?? 'http://127.0.0.1:5173/';
const FOES = ['enemy.red-wake.skirmisher', 'enemy.scavenger.gnat', 'enemy.red-wake.runner', 'enemy.red-wake.missile-raider'] as const;
const SECONDS = 16;
const SAMPLE_MS = 100;
mkdirSync(OUT, { recursive: true });

interface Sample { t: number; ship: { x: number; y: number }; foe: { x: number; y: number } | null }
interface Track { def: string; samples: Sample[] }

interface TesterProbe { open: boolean; tick?: number; ship?: { x: number; y: number }; foes?: { def: string; x: number; y: number }[] }
const tester = (page: Page): Promise<TesterProbe> => page.evaluate(() => (window as unknown as { beltbornTester: () => TesterProbe }).beltbornTester());
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

async function capture(label: string): Promise<void> {
  const log: string[] = [`M7-AI-FLIGHT capture, label ${label}, ${BASE}`];
  const errors: string[] = [];
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}?e2e=1&intro=1`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 60_000 });
  await page.waitForSelector('#title-press:not([hidden])', { timeout: 30_000 });
  await page.click('#title-press');
  await page.waitForSelector('#title-tester', { timeout: 10_000 });
  await page.click('#title-tester');
  await page.waitForSelector('#tester-start', { timeout: 10_000 });
  await page.selectOption('#tester-hull', 'hull.union.kestrel');
  const keep = page.locator('#tester-keep-hull');
  if ((await keep.getAttribute('aria-checked')) !== 'true') await keep.click();
  const tracks: Track[] = [];
  for (const def of FOES) {
    // No guns on the Kestrel, so the hostile lives the whole run; it holds still.
    for (const id of await page.locator('select[id^="tester-slot-"]').evaluateAll((els) => els.map((e) => e.id))) await page.selectOption(`#${id}`, '');
    await page.selectOption('#tester-foe-0', def);
    await page.click('#tester-distance-500');
    await page.click('#tester-start');
    await page.waitForSelector('#tester-bar:not([hidden])', { timeout: 10_000 });
    const samples: Sample[] = [];
    const start = Date.now();
    const short = def.split('.').pop()!;
    const stills = new Set([4, 9, 14]);
    for (let k = 0; k < (SECONDS * 1000) / SAMPLE_MS; k++) {
      const p = await tester(page);
      const f = p.foes?.find((x) => x.def === def) ?? null;
      if (p.ship) samples.push({ t: p.tick ?? 0, ship: { x: p.ship.x, y: p.ship.y }, foe: f === null ? null : { x: f.x, y: f.y } });
      const second = Math.floor((Date.now() - start) / 1000);
      if (stills.has(second)) {
        stills.delete(second);
        await page.screenshot({ path: join(OUT, `${label}-${short}-${second}s.png`) });
      }
      await wait(SAMPLE_MS);
    }
    tracks.push({ def, samples });
    const ds = samples.filter((s) => s.foe !== null).map((s) => Math.hypot(s.foe!.x - s.ship.x, s.foe!.y - s.ship.y));
    log.push(`${def}: ${samples.length} samples over ticks ${samples[0]?.t}..${samples.at(-1)?.t}; distance min ${Math.round(Math.min(...ds))}, max ${Math.round(Math.max(...ds))}`);
    await page.click('#tester-setup');
    await page.waitForSelector('#tester-start', { timeout: 10_000 });
  }
  await browser.close();
  log.push(`page errors: ${errors.length === 0 ? 'none' : errors.join(' | ')}`);
  writeFileSync(join(OUT, `${label}-tracks.json`), `${JSON.stringify(tracks)}\n`);
  writeFileSync(join(OUT, `${label}-log.txt`), `${log.join('\n')}\n`);
  console.log(log.join('\n'));
}

/** Each hostile's path round the ship (ship-relative, 1 px = 1 unit, north up), before beside after, as a PNG. */
async function plot(): Promise<void> {
  const labels = ['before', 'after'].filter((l) => existsSync(join(OUT, `${l}-tracks.json`)));
  if (labels.length === 0) throw new Error('nothing captured yet');
  const data = Object.fromEntries(labels.map((l) => [l, JSON.parse(readFileSync(join(OUT, `${l}-tracks.json`), 'utf8')) as Track[]]));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 40 + labels.length * 380, height: 60 + FOES.length * 380 } });
  await page.setContent('<!doctype html><body style="margin:0;background:#0b0e14"><canvas id="c"></canvas></body>');
  await page.evaluate(
    ({ data, labels, foes }) => {
      const c = document.getElementById('c') as HTMLCanvasElement;
      c.width = 40 + labels.length * 380;
      c.height = 60 + foes.length * 380;
      const g = c.getContext('2d')!;
      g.fillStyle = '#0b0e14';
      g.fillRect(0, 0, c.width, c.height);
      g.font = '14px monospace';
      labels.forEach((l, col) => {
        g.fillStyle = '#e8e8e8';
        g.fillText(l === 'before' ? 'BEFORE (slides on any vector)' : 'AFTER (flies by heading and thrust)', 30 + col * 380, 30);
      });
      foes.forEach((def, row) => {
        labels.forEach((l, col) => {
          const ox = 20 + col * 380;
          const oy = 50 + row * 380;
          const cx = ox + 180;
          const cy = oy + 180;
          g.strokeStyle = '#2a3140';
          g.strokeRect(ox, oy, 360, 360);
          for (const r of [100, 200]) {
            g.beginPath();
            g.arc(cx, cy, r * 0.75, 0, Math.PI * 2);
            g.stroke();
          }
          const track = (data[l] as { def: string; samples: { ship: { x: number; y: number }; foe: { x: number; y: number } | null }[] }[]).find((t) => t.def === def);
          g.fillStyle = '#9aa4b8';
          g.fillText(`${def.split('.').pop()} (rings 100, 200)`, ox + 8, oy + 18);
          g.fillStyle = '#5ad1ff';
          g.fillRect(cx - 3, cy - 3, 6, 6);
          if (!track) return;
          const pts = track.samples.filter((s) => s.foe !== null);
          pts.forEach((s, i) => {
            const x = cx + (s.foe!.x - s.ship.x) * 0.75;
            const y = cy + (s.foe!.y - s.ship.y) * 0.75;
            if (x < ox || x > ox + 360 || y < oy || y > oy + 360) return;
            const k = i / Math.max(1, pts.length - 1);
            g.fillStyle = `rgb(${Math.round(255 - 60 * k)}, ${Math.round(90 + 150 * k)}, ${Math.round(60 + 40 * k)})`;
            g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
            if (i > 0) {
              const p = pts[i - 1]!;
              g.strokeStyle = 'rgba(255,255,255,0.18)';
              g.beginPath();
              g.moveTo(cx + (p.foe!.x - p.ship.x) * 0.75, cy + (p.foe!.y - p.ship.y) * 0.75);
              g.lineTo(x, y);
              g.stroke();
            }
          });
        });
      });
    },
    { data, labels, foes: [...FOES] },
  );
  await page.locator('#c').screenshot({ path: join(OUT, 'trails-before-after.png') });
  await browser.close();
  console.log(`wrote ${join(OUT, 'trails-before-after.png')}`);
}

const arg = process.argv[2] ?? 'after';
(arg === '--plot' ? plot() : capture(arg)).catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
