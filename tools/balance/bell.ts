/**
 * node tools/balance/bell.ts   (M7-ROSTER-02-BELL)
 *
 * The Bell against the small and medium miners it competes with (the Lantern, the Mole) and the Jackal, each with the
 * same fit (an autocannon, two mk2 mining lasers, a shield booster): price, power, mining rate, hold, seconds to fill
 * the hold from a rock, deep scan time (the Bell's own rule), hull, Arcshell and speed from the game's own
 * `shipStats` and `deepScanTicks`; then the TTK harness's holding duel (`tools/balance/ttk.ts`) against the six
 * ordinary hostiles. Game time only; prints Markdown tables. Read-only.
 */
import { bundledContent } from '../../src/content/bundled.ts';
import { deepScanTicks } from '../../src/domain/scanner.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import type { GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { duel, ORDINARY, pilot } from './ttk.ts';

const content = bundledContent();
const MK2 = 'module.mining.laser-mk2';
const AC = 'module.weapon.autocannon-mk1';
const SH = 'module.defence.shield-booster';
const fits: { id: string; hull: string; fit: Record<string, string> }[] = [
  { id: 'Bell', hull: 'hull.quor.bell', fit: { 'main-1': AC, 'mining-1': MK2, 'mining-2': MK2, 'utility-1': SH } },
  { id: 'Lantern', hull: 'hull.vela.lantern', fit: { 'weapon-1': AC, 'mining-1': MK2, 'mining-2': MK2, 'utility-1': SH } },
  { id: 'Mole', hull: 'hull.union.mole', fit: { 'main-1': AC, 'mining-1': MK2, 'mining-2': MK2, 'utility-1': SH } },
  { id: 'Jackal', hull: 'hull.ragline.jackal', fit: { 'weapon-1': AC, 'mining-1': MK2, 'mining-2': MK2, 'utility-1': SH } },
];
console.log('| Ship | Price | Power used/budget | Mining /s | Hold | Fill hold at full rate (s) | Deep scan (s) | Hull | Shield | Speed |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
const pilots = new Map<string, GameState>();
for (const f of fits) {
  const h = content.hulls.get(f.hull)!;
  const p = pilot(content, { id: f.id, chapter: 3, hull: f.hull, fit: f.fit });
  if (p === null) { console.log(`| ${f.id} | over power budget |`); continue; }
  pilots.set(f.id, p);
  const st = shipStats(content, p);
  const rate = st.miningRateMilli / 1000;
  console.log(`| ${f.id} | ${h.price} | ${st.powerUsed}/${st.powerBudget} | ${rate} | ${st.cargoCapacity} | ${(st.cargoCapacity / rate).toFixed(0)} | ${deepScanTicks(content, p) / SIM_HZ} | ${st.hullMax} | ${st.shieldMax} | ${h.base.speed} |`);
}
console.log('');
const enemies = ORDINARY.filter((e) => content.enemies.has(e));
console.log(`| Fit (AC + 2 mk2 + shield booster) | ${enemies.map((e) => e.replace('enemy.', '')).join(' | ')} |`);
console.log(`|---|${enemies.map(() => '---').join('|')}|`);
for (const [id, p] of pilots) {
  const cells = enemies.map((e) => { const d = duel(content, p, e); return d.outcome === 'killed' ? `${d.seconds!.toFixed(1)}s -${d.damagePercent}%` : `${d.outcome} ${d.seconds?.toFixed(0) ?? ''} -${d.damagePercent}%`; });
  console.log(`| ${id} | ${cells.join(' | ')} |`);
}
