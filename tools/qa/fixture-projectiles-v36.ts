import { writeFileSync } from 'node:fs';
import { encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

/**
 * Writes tests/fixtures/save-v36-jackal-trading-fire-with-skirmisher.json (M7-COMBAT-PROJECTILES): the input of the
 * v36 to v37 migration, written by the schema 36 build (before shots flew in the simulation). A Jackal with an
 * autocannon and a pulse laser in the Shale Belt, a Red Wake skirmisher 150 ahead in its firing rhythm, FIRE on, both
 * sides mid-exchange. A v36 save has no shots in flight; the migration gives it none.
 *
 * Deterministic: fixed clock, fixed command ids, fixed inputs. Usage (on a schema 36 build): node tools/qa/fixture-projectiles-v36.ts
 */
const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const JACKAL = 'hull.ragline.jackal';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const AC = 'module.weapon.autocannon-mk1';
const PL = 'module.weapon.pulse-laser-mk1';
let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `fixture-projectiles.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}
const STILL: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };

if ((SAVE_SCHEMA_VERSION as number) !== 36) throw new Error(`run on the schema 36 build (this one writes ${SAVE_SCHEMA_VERSION})`);
let s = must(createNewGame(content), { type: 'SkipTutorial' });
s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
const hull = content.hulls.get(JACKAL);
if (hull === undefined) throw new Error(`no hull ${JACKAL}`);
const guns = hull.slots.filter((x) => x.type === 'weapon').map((x) => x.id);
s = {
  ...s,
  hullId: JACKAL,
  shipName: 'Jackal',
  modules: { ...s.modules, 'module-instance.500': AC, 'module-instance.501': PL },
  fit: { [guns[0]!]: 'module-instance.500', [guns[1]!]: 'module-instance.501' },
  fitVersion: s.fitVersion + 1,
  fireModes: {},
  tick: s.tick + 3000,
  asteroids: [],
  encounter: { ...s.encounter, nextSpawnTick: null },
};
const stats = shipStats(content, s);
s = { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
const def = content.enemies.get(SKIRMISHER)!;
s = { ...s, encounter: { ...s.encounter, enemy: { ...freshEnemy(def, 'enemy.instance.1', s.ship.x, s.ship.y - 150, Math.PI, null, null, null), mode: 'attack' }, nextEnemy: 2 } };
s = must(s, { type: 'SelectTarget', target: 'enemy.instance.1' });
s = must(s, { type: 'SetFiring', firing: true });
let landed = 0;
for (let i = 0; i < 70; i++) {
  const r = stepWorld(content, s, STILL);
  s = r.state;
  landed += r.events.filter((e) => e.type === 'ShipHit' || e.type === 'HostileHit').length;
}
if (s.encounter.enemy === null || landed === 0) throw new Error('the exchange did not happen');

const file = `tests/fixtures/save-v${SAVE_SCHEMA_VERSION}-jackal-trading-fire-with-skirmisher.json`;
writeFileSync(file, `${encodeSave(s, 7, 1796800000000, content)}\n`);
console.log(`${file}: tick ${s.tick}, hits ${landed}, hull ${s.combat.hull}, enemy hull ${s.encounter.enemy.hull}`);
