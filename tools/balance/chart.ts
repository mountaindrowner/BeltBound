import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Median net worth over time per agent, as a static SVG for the balance
 * report (masterplan §13.2: balance charts). One axis, thin lines, direct
 * labels at the line ends plus a legend (the colours are validated, but three
 * fall under 3:1 contrast on white, so labels and the report's table carry
 * identity and values). Reads docs/balance/worth-series.json.
 */

const ROOT = resolve(import.meta.dirname, '../..');
const data = JSON.parse(readFileSync(join(ROOT, 'docs/balance/worth-series.json'), 'utf8')) as { commit: string; contentHash: string; stepMinutes: number; series: Record<string, { p50: number[] }> };
const COLOURS = ['#257de0', '#f47230', '#00b894', '#f2a600'];
const W = 760;
const H = 380;
const pad = { l: 64, r: 120, t: 64, b: 46 };
const agents = Object.keys(data.series);
const n = Math.max(...agents.map((a) => data.series[a]!.p50.length));
const maxMin = (n - 1) * data.stepMinutes;
const top = Math.max(...agents.flatMap((a) => data.series[a]!.p50));
const yMax = Math.ceil(top / 10000) * 10000;
const x = (min: number): number => pad.l + (min / maxMin) * (W - pad.l - pad.r);
const y = (v: number): number => H - pad.b - (v / yMax) * (H - pad.t - pad.b);
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const parts: string[] = [];
parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="ui-sans-serif, system-ui, sans-serif" role="img" aria-labelledby="t d">`);
parts.push(`<title id="t">Median net worth over the first ${maxMin} minutes, by agent</title>`);
parts.push(`<desc id="d">Lines for ${agents.join(', ')}; values are in the table in report.md and every run in runs.csv.</desc>`);
parts.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
parts.push(`<text x="${pad.l}" y="26" font-size="15" font-weight="600" fill="#191919">Median net worth (credits) by agent</text>`);
parts.push(`<text x="${pad.l}" y="44" font-size="11.5" fill="#666666">Scripted pilots at full attention, ${esc(data.commit)}; an upper bound on earning, not human pacing</text>`);
// Legend row.
agents.forEach((a, i) => {
  const lx = W - pad.r - 300 + i * 78;
  parts.push(`<rect x="${lx}" y="18" width="10" height="10" rx="2" fill="${COLOURS[i]}"/><text x="${lx + 14}" y="27" font-size="11.5" fill="#191919">${esc(a)}</text>`);
});
// Grid and axes (recessive).
for (let v = 0; v <= yMax; v += yMax / 4) {
  parts.push(`<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#e6e6e6" stroke-width="1"/>`);
  parts.push(`<text x="${pad.l - 8}" y="${(y(v) + 4).toFixed(1)}" font-size="11" fill="#666666" text-anchor="end">${(v / 1000).toLocaleString('en-US')}k</text>`);
}
for (let m = 0; m <= maxMin; m += 15) parts.push(`<text x="${x(m).toFixed(1)}" y="${H - pad.b + 18}" font-size="11" fill="#666666" text-anchor="middle">${m}</text>`);
parts.push(`<text x="${(pad.l + W - pad.r) / 2}" y="${H - 8}" font-size="11" fill="#666666" text-anchor="middle">minutes of game time</text>`);
// Lines, then direct labels at the ends, nudged apart so they never collide.
const ends: { a: string; i: number; yy: number; v: number }[] = [];
agents.forEach((a, i) => {
  const p = data.series[a]!.p50;
  const d = p.map((v, k) => `${k === 0 ? 'M' : 'L'}${x(k * data.stepMinutes).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  parts.push(`<path d="${d}" fill="none" stroke="${COLOURS[i]}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`);
  ends.push({ a, i, yy: y(p.at(-1)!), v: p.at(-1)! });
});
ends.sort((a, b) => a.yy - b.yy);
for (let k = 1; k < ends.length; k++) if (ends[k]!.yy - ends[k - 1]!.yy < 15) ends[k]!.yy = ends[k - 1]!.yy + 15;
for (const e of ends) {
  parts.push(`<circle cx="${x(maxMin).toFixed(1)}" cy="${y(e.v).toFixed(1)}" r="4" fill="${COLOURS[e.i]}" stroke="#ffffff" stroke-width="2"/>`);
  parts.push(`<text x="${x(maxMin) + 10}" y="${(e.yy + 4).toFixed(1)}" font-size="11.5" fill="#191919">${esc(e.a)} ${(e.v / 1000).toFixed(1)}k</text>`);
}
parts.push('</svg>');
writeFileSync(join(ROOT, 'docs/balance/net-worth.svg'), `${parts.join('\n')}\n`);
console.log('wrote docs/balance/net-worth.svg');
