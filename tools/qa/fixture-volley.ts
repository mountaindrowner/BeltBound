import { writeFileSync } from 'node:fs';
import { encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { CHARGE } from '../../src/domain/volley.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

/**
 * Writes tests/fixtures/save-v33-wasp-volley-let-go-right-side-refilling.json (M7-COMBAT-STYLES): a save with the
 * volley (schema 33, src/domain/volley.ts) off its defaults. A Wasp in the Shale Belt with an autocannon on each of
 * its fixed, port and starboard mounts, a skirmisher 140 ahead: a full volley from the starboard side has fired (that
 * side still refilling), and a light shot from the port side has just been let go and waits for the next tick.
 * A charge in progress (its start tick and sides) is covered by the round trip in tests/integration/save-v33.test.ts:
 * a charge and a pending volley never stand at once.
 *
 * Deterministic: fixed clock, fixed command ids, fixed inputs. Usage: node tools/qa/fixture-volley.ts
 */
const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const WASP = 'hull.helix.wasp';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const AC = 'module.weapon.autocannon-mk1';
let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `fixture-volley.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}
const STILL: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const fly = (s: GameState, ticks: number): GameState => {
  let t = s;
  for (let i = 0; i < ticks; i++) t = stepWorld(content, t, STILL).state;
  return t;
};

let s = must(createNewGame(content), { type: 'SkipTutorial' });
s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
s = {
  ...s,
  hullId: WASP,
  shipName: 'Wasp',
  modules: { ...s.modules, 'module-instance.400': AC, 'module-instance.401': AC, 'module-instance.402': AC },
  fit: { 'weapon-1': 'module-instance.400', 'weapon-2': 'module-instance.401', 'weapon-3': 'module-instance.402' },
  fitVersion: s.fitVersion + 1,
  fireModes: {},
  tick: s.tick + 3000,
  asteroids: [],
  encounter: { ...s.encounter, nextSpawnTick: null },
};
const stats = shipStats(content, s);
s = { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
const def = content.enemies.get(SKIRMISHER)!;
s = { ...s, encounter: { ...s.encounter, enemy: { ...freshEnemy(def, 'enemy.instance.1', s.ship.x, s.ship.y - 140, Math.PI, null, null, null), mode: 'attack' }, nextEnemy: 2 } };
s = must(s, { type: 'SelectTarget', target: 'enemy.instance.1' });
// Starboard: charged into the bright band and let go at the skirmisher; it fires on the next tick and refills.
s = must(s, { type: 'StartCharge', sides: ['right'] });
s = fly(s, CHARGE.bandFrom + 2);
s = must(s, { type: 'ReleaseCharge', point: null });
s = fly(s, 1);
// Port: a quick tap, let go toward the skirmisher, waiting for the next tick.
s = must(s, { type: 'StartCharge', sides: ['left'] });
s = fly(s, 2);
s = must(s, { type: 'ReleaseCharge', point: { x: s.encounter.enemy!.x, y: s.encounter.enemy!.y } });
const v = s.systems.volley;
if (v.pending === null || v.pending.kind !== 'light' || (v.ready.right ?? 0) <= s.tick) throw new Error(`the volley is not off its defaults: ${JSON.stringify(v)}`);

const file = `tests/fixtures/save-v${SAVE_SCHEMA_VERSION}-wasp-volley-let-go-right-side-refilling.json`;
writeFileSync(file, `${encodeSave(s, 7, 1796700000000, content)}\n`);
console.log(`${file}: tick ${s.tick}, volley ${JSON.stringify(v)}, heat ${s.systems.heat}`);
