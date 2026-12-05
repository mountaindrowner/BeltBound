import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { bundledContent } from '../../src/content/bundled.ts';
import { play, PLANS, type RunResult } from './agents.ts';

/**
 * Balance harness (masterplan §13.2): seeded scripted agents over many seeds,
 * reported against the masterplan's economy targets. Writes
 * docs/balance/runs.csv (one row per run, with commit and content hash) and
 * docs/balance/report.md. Usage: node tools/balance/run.ts [seeds] [minutes]
 */

const ROOT = resolve(import.meta.dirname, '../..');

interface Job {
  readonly agent: string;
  readonly seed: number;
  readonly minutes: number;
}

if (!isMainThread) {
  const content = bundledContent();
  const jobs = workerData as Job[];
  const results = jobs.map((j) => play(content, j.agent, j.seed, j.minutes));
  parentPort!.postMessage(results);
} else {
  const seeds = Number(process.argv[2] ?? 100);
  const minutes = Number(process.argv[3] ?? 90);
  const agents = Object.keys(PLANS);
  const jobs: Job[] = agents.flatMap((agent) => Array.from({ length: seeds }, (_, i) => ({ agent, seed: i + 1, minutes })));
  const workers = Math.max(1, Math.min(cpus().length, 8));
  const started = Date.now();
  const chunks: Job[][] = Array.from({ length: workers }, () => []);
  jobs.forEach((j, i) => chunks[i % workers]!.push(j));
  const results = (await Promise.all(chunks.map((chunk) => new Promise<RunResult[]>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: chunk });
    w.once('message', done);
    w.once('error', fail);
  })))).flat();
  const seconds = (Date.now() - started) / 1000;

  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT }).toString().trim();
  const hash = createHash('sha256');
  for (const f of readdirSync(join(ROOT, 'content')).filter((f) => f.endsWith('.json')).sort()) hash.update(readFileSync(join(ROOT, 'content', f)));
  const contentHash = hash.digest('hex').slice(0, 12);

  mkdirSync(join(ROOT, 'docs/balance'), { recursive: true });
  const csv = ['commit,content_hash,agent,seed,minutes,worth_30,worth_60,worth_90,mining,contracts,bounties,drones,first_sale,first_upgrade,second_ship,medium_hull,big_hull,first_drone,first_contract,first_kill,tows,longest_flat,spot_affordable,first_spot'];
  const at = (r: RunResult, min: number): number | '' => r.worth[Math.floor(min / 5)] ?? '';
  const m = (v: number | undefined): string => (v === undefined ? '' : v.toFixed(1));
  for (const r of results) {
    csv.push([commit, contentHash, r.agent, r.seed, r.minutes, at(r, 30), at(r, 60), at(r, 90), r.income.mining, r.income.contracts, r.income.bounties, r.income.drones, m(r.milestones.firstSale), m(r.milestones.firstUpgrade), m(r.milestones.secondShip), m(r.milestones.mediumHull), m(r.milestones.bigHull), m(r.milestones.firstDrone), m(r.milestones.firstContract), m(r.milestones.firstKill), r.losses.tows, r.longestFlat.toFixed(1), m(r.milestones.spotAffordable), m(r.milestones.firstSpot)].join(','));
  }
  writeFileSync(join(ROOT, 'docs/balance/runs.csv'), `${csv.join('\n')}\n`);

  // Summary statistics per agent.
  const pct = (xs: number[], p: number): number => {
    if (xs.length === 0) return NaN;
    const s = [...xs].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]!;
  };
  const fmt = (v: number, digits = 0): string => (Number.isNaN(v) ? '—' : v.toLocaleString('en-US', { maximumFractionDigits: digits }));
  const span = (xs: number[], digits = 0): string => (xs.length === 0 ? 'never' : `${fmt(pct(xs, 50), digits)} (${fmt(pct(xs, 10), digits)}–${fmt(pct(xs, 90), digits)})`);
  const lines: string[] = [];
  lines.push('# Balance report (seeded agents)');
  lines.push('');
  lines.push(`Commit \`${commit}\`, content hash \`${contentHash}\`. ${seeds} seeds × ${agents.length} agents, ${minutes} minutes of game time each (${results.length} runs, ${fmt(seconds, 0)} s of computer time). Produced by \`node tools/balance/run.ts ${seeds} ${minutes}\`; every run is in \`runs.csv\`.`);
  lines.push('');
  lines.push('**Read this first.** These are scripted pilots playing the real game through its commands at full attention: no dialogue, no exploring, no hesitation beyond a seeded reaction time. They measure what the systems allow, an upper bound on earning, not how a person paces. The masterplan says the same (§13.2): this finds balance problems, it does not prove pacing or fun.');
  lines.push('');
  lines.push('Agents: **miner** (mines and sells at Dock Nine, climbs a ladder of upgrades and hulls), **contractor** (the same, taking raw-ore delivery jobs), **colonist** (claims the rock, refines, buys a mining and a cargo drone), **hunter** (stakes the claim so raiders come, then fights them). Seeds vary reaction time, favourite ore and how much hull a pilot will risk.');
  lines.push('');
  lines.push('Values are median (10th–90th percentile) across seeds. Net worth is credits, the hold at reference price and every owned ship at the Dock Nine broker\'s price. Credits/hour is the gain in net worth over the first hour.');
  lines.push('');
  lines.push('"Spot affordable" is the first minute the pilot is docked at a yard with a locked extra spot on the ship it flies and the fee in hand (M6-HARDPOINTS-02); only the hunter\'s plan buys one (the Kestrel\'s first spot, for its spare autocannon).');
  lines.push('');
  lines.push('| Agent | Credits/hour, first 60 min | Net worth at 30 / 60 min | First sale (min) | First upgrade | Second ship | Medium hull | 18k+ hull | First drone | Spot affordable | First spot | Tows |');
  lines.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const agent of agents) {
    const rs = results.filter((r) => r.agent === agent);
    const perHour = rs.map((r) => (r.worth[12] ?? r.worth.at(-1)!) - r.worth[0]!);
    const ms = (k: keyof RunResult['milestones']): number[] => rs.map((r) => r.milestones[k]).filter((v): v is number => v !== undefined);
    const reached = (k: keyof RunResult['milestones']): string => `${span(ms(k), 1)}${ms(k).length < rs.length ? ` · ${ms(k).length}/${rs.length} runs` : ''}`;
    lines.push(`| ${agent} | ${span(perHour)} | ${fmt(pct(rs.map((r) => r.worth[6] ?? NaN), 50))} / ${fmt(pct(rs.map((r) => r.worth[12] ?? NaN), 50))} | ${reached('firstSale')} | ${reached('firstUpgrade')} | ${reached('secondShip')} | ${reached('mediumHull')} | ${reached('bigHull')} | ${reached('firstDrone')} | ${reached('spotAffordable')} | ${reached('firstSpot')} | ${span(rs.map((r) => r.losses.tows))} |`);
  }
  lines.push('');
  // M6-HARDPOINTS-02: when each hull's next extra spot was first affordable while docked at a yard.
  lines.push('## Extra spots: first affordable, by hull flown (minutes, median of the runs that flew it)');
  lines.push('');
  lines.push('| Agent | Hull | Runs | Minute |');
  lines.push('|---|---|---|---|');
  for (const agent of agents) {
    const byHull = new Map<string, number[]>();
    for (const r of results.filter((x) => x.agent === agent)) for (const [h, t] of Object.entries(r.spotAffordable)) byHull.set(h, [...(byHull.get(h) ?? []), t]);
    for (const [h, ts] of byHull) lines.push(`| ${agent} | ${h.replace('hull.', '')} | ${ts.length} | ${span(ts, 1)} |`);
  }
  lines.push('');
  // Combat: time to kill each pirate type with the starting autocannon (colonist) or a pulse laser (hunter).
  lines.push('## Combat');
  lines.push('');
  lines.push('| Agent | Enemy | Kills | Seconds to kill, median (10th–90th) |');
  lines.push('|---|---|---|---|');
  for (const agent of agents) {
    const byEnemy = new Map<string, number[]>();
    for (const r of results.filter((x) => x.agent === agent)) for (const [e, ts] of Object.entries(r.ttk)) byEnemy.set(e, [...(byEnemy.get(e) ?? []), ...ts]);
    for (const [e, ts] of byEnemy) lines.push(`| ${agent} | ${e.replace('enemy.', '')} | ${ts.length} | ${span(ts, 1)} |`);
  }
  lines.push('');
  // Income mix.
  lines.push('## Where the money comes from (total over the run, median)');
  lines.push('');
  lines.push('| Agent | Mining sales | Contracts | Bounties | Drone sales |');
  lines.push('|---|---|---|---|---|');
  for (const agent of agents) {
    const rs = results.filter((r) => r.agent === agent);
    lines.push(`| ${agent} | ${fmt(pct(rs.map((r) => r.income.mining), 50))} | ${fmt(pct(rs.map((r) => r.income.contracts), 50))} | ${fmt(pct(rs.map((r) => r.income.bounties), 50))} | ${fmt(pct(rs.map((r) => r.income.drones), 50))} |`);
  }
  lines.push('');
  writeFileSync(join(ROOT, 'docs/balance/report.md'), `${lines.join('\n')}\n`);
  console.log(lines.join('\n'));
  // Machine-readable summary for the chart.
  const series: Record<string, { p10: number[]; p50: number[]; p90: number[] }> = {};
  for (const agent of agents) {
    const rs = results.filter((r) => r.agent === agent);
    const n = Math.min(...rs.map((r) => r.worth.length));
    series[agent] = { p10: [], p50: [], p90: [] };
    for (let i = 0; i < n; i++) {
      const xs = rs.map((r) => r.worth[i]!);
      series[agent].p10.push(pct(xs, 10));
      series[agent].p50.push(pct(xs, 50));
      series[agent].p90.push(pct(xs, 90));
    }
  }
  writeFileSync(join(ROOT, 'docs/balance/worth-series.json'), `${JSON.stringify({ commit, contentHash, stepMinutes: 5, series })}\n`);
}
