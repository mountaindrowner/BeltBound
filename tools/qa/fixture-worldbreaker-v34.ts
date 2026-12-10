import { writeFileSync } from 'node:fs';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';

/**
 * Writes tests/fixtures/save-v34-worldbreaker-ore-crown-beside-whole-boulder.json (M7-WORLDBREAKER-02): a schema 34 save,
 * written before the cradle existed, that the v34 to v35 migration gives an empty cradle. A Worldbreaker in the Ore
 * Crown with four Mk II cutters and an autocannon, nose on a whole (never cut) boulder 20 units off its jaws, that
 * boulder selected; one other rock in the field half mined and its ore in the hold.
 *
 * It must be run against the schema 34 build (commit 63c7ac7, before M7-WORLDBREAKER-02): later builds write schema 35.
 * Kept as the record of how the fixture was made. Deterministic: fixed state, fixed clock.
 * Usage (in a checkout of 63c7ac7): node tools/qa/fixture-worldbreaker-v34.ts
 */
const content = bundledContent();
const ORE_CROWN = 'sector.kepler.ore-crown';
const WORLDBREAKER = 'hull.union.worldbreaker';
const CUTTER = 'module.mining.laser-mk2';
const AC = 'module.weapon.autocannon-mk1';
if ((SAVE_SCHEMA_VERSION as number) !== 34) throw new Error(`run this against the schema 34 build, not ${SAVE_SCHEMA_VERSION}`);
let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `fixture-worldbreaker.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

let s = must(createNewGame(content), { type: 'SkipTutorial' });
s = enterSector(content, s, ORE_CROWN, 0, 0, 0, []);
const sector = content.sectors.get(ORE_CROWN)!;
const clear = (x: number, y: number): boolean => sector.stations.every((st) => Math.hypot(st.x - x, st.y - y) > 1500) && Math.hypot(x - sector.start.x, y - sector.start.y) > 900;
// The first whole boulder (by id) in open space with nothing else within 200 units of it.
const boulder = [...s.asteroids]
  .filter((a) => a.kind === 'large' && a.remaining === a.initialYield && clear(a.x, a.y))
  .sort((a, b) => (a.id < b.id ? -1 : 1))
  .find((a) => s.asteroids.every((b) => b.id === a.id || Math.hypot(b.x - a.x, b.y - a.y) > a.radius + b.radius + 200))!;
const mined = [...s.asteroids].filter((a) => a.kind === 'medium' && a.id !== boulder.id).sort((a, b) => (a.id < b.id ? -1 : 1))[0]!;
const half = Math.floor(mined.remaining / 2);
const hull = content.hulls.get(WORLDBREAKER)!;
s = {
  ...s,
  hullId: WORLDBREAKER,
  shipName: hull.name,
  credits: 40000,
  modules: { 'module-instance.601': CUTTER, 'module-instance.602': CUTTER, 'module-instance.603': CUTTER, 'module-instance.604': CUTTER, 'module-instance.605': AC },
  fit: { 'mining-1': 'module-instance.601', 'mining-2': 'module-instance.602', 'mining-3': 'module-instance.603', 'mining-4': 'module-instance.604', 'weapon-1': 'module-instance.605' },
  fitVersion: s.fitVersion + 1,
  nextInstance: 606,
  openedSpots: [],
  spotFees: {},
  fireModes: {},
  combat: { ...s.combat, hull: hull.base.hull * 1000, shield: hull.base.shield * 1000 },
  // Nose (north) on the boulder: the ship's centre is its collision radius plus 20 units below the rock's edge.
  ship: { x: boulder.x, y: boulder.y + boulder.radius + hull.collisionRadius + 20, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 },
  asteroids: s.asteroids.map((a) => (a.id === mined.id ? { ...a, remaining: mined.remaining - half } : a)),
  cargo: { [mined.resource]: half },
  target: boulder.id,
};

const text = encodeSave(s, 11, 1796900000000, content);
const back = decodeSave(text, content);
if (!back.ok) throw new Error(`the fixture does not load: ${back.code} ${back.detail}`);
const file = `tests/fixtures/save-v${SAVE_SCHEMA_VERSION}-worldbreaker-ore-crown-beside-whole-boulder.json`;
writeFileSync(file, `${text}\n`);
console.log(`${file}: boulder ${boulder.id} (${boulder.resource}, ${boulder.remaining} units, radius ${boulder.radius}); ${mined.id} half mined (${half} ${mined.resource} aboard)`);
