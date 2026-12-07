import { writeFileSync } from 'node:fs';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';

/**
 * Writes tests/fixtures/save-v31-freeport-sigils-bought.json (M7-SANCTUM-01): a schema 31 save made while the Drift
 * Freeport still sold the four sigils. Docked at the Freeport on a Jackal, Arc chain bought and socketed, Fold bought
 * and kept in the locker. Run once, on the build before the sigils moved to the Ninth (afbdf3c); the file is the
 * evidence that such saves still load after the move. Deterministic: fixed clock, fixed command ids.
 *
 * Usage: node tools/qa/fixture-v31-freeport-sigils.ts
 */
const content = bundledContent();
let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `fixture-v31.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

let s = createNewGame(content);
s = { ...s, flags: { ...s.flags, 'deed.first-claim': true, 'unlock.cinder': true } };
s = must(s, { type: 'SkipTutorial' });
const sector = [...content.sectors.values()].find((x) => x.stations.some((st) => st.id === 'station.drift.freeport'))!;
const st = sector.stations.find((x) => x.id === 'station.drift.freeport')!;
s = enterSector(content, s, sector.id, st.x, st.y + st.collisionRadius + 40, 0, []);
s = { ...s, hullId: 'hull.ragline.jackal', fit: {}, modules: {}, fitVersion: s.fitVersion + 1, dockedAt: st.id, credits: 12_000, ship: { ...s.ship, vx: 0, vy: 0 } };
s = must(s, { type: 'BuyModule', module: 'module.sigil.arc-chain' });
const arc = Object.entries(s.modules).find(([, m]) => m === 'module.sigil.arc-chain')![0];
s = must(s, { type: 'Install', instance: arc, slot: 'sigil-1', expectedFitVersion: s.fitVersion });
s = must(s, { type: 'BuyModule', module: 'module.sigil.fold' });
writeFileSync('tests/fixtures/save-v31-freeport-sigils-bought.json', `${encodeSave(s, 4, 1796600000000, content)}\n`);
console.log(`credits ${s.credits}, fit ${JSON.stringify(s.fit)}, modules ${JSON.stringify(s.modules)}`);
