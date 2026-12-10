import { writeFileSync } from 'node:fs';
import { encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { CYCLE } from '../../src/domain/combat.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { dodgeWindow } from '../../src/domain/dodge.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { freshEnemy } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';

/**
 * Writes tests/fixtures/save-v<schema>-wasp-missiles-out-turning-under-lock.json (M7-SAVE-V32): a save with every field
 * that schema 31 gained without a bump set to something other than its default. A Wasp in the Shale Belt, its starboard
 * gun set to Auto, one missile fired from its rack at a skirmisher (the rack short and reloading, the turrets cued),
 * turning hard (the nose spinning), the skirmisher and its escort locked on (each with a clean-dodge note); a Needle
 * parked at Dock Nine with its port gun set to Auto.
 *
 * Run on the build before the schema 32 bump (ef3725f) it wrote the v31 fixture; run on the schema 32 build it writes
 * the v32 one. The two are the same game (the bump changed no rule), which the migration test checks. Deterministic:
 * fixed clock, fixed command ids, fixed inputs.
 *
 * Usage: node tools/qa/fixture-every-field.ts
 */
const content = bundledContent();
const DOCK_NINE = 'sector.anchor.dock-nine';
const SHALE = 'sector.anchor.shale-belt';
const WASP = 'hull.helix.wasp';
const NEEDLE = 'hull.vela.needle';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `fixture-every-field.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

let s = must(createNewGame(content), { type: 'SkipTutorial' });
// Docked at Dock Nine: a Needle bought and parked there, its port gun set to Auto (a parked ship keeps its own modes).
const dock = content.sectors.get(DOCK_NINE)!.stations[0]!;
s = enterSector(content, s, DOCK_NINE, dock.x, dock.y + dock.collisionRadius + 40, 0, []);
s = { ...s, dockedAt: dock.id, credits: 20_000, ship: { ...s.ship, vx: 0, vy: 0 } };
s = must(s, { type: 'BuyHull', hull: NEEDLE });
s = { ...s, hangar: s.hangar.map((sh) => ({ ...sh, fireModes: { 'weapon-1': 'auto' } })) };
// The flown ship becomes a Wasp with an autocannon on its starboard mount and a missile rack on a turret.
s = {
  ...s,
  hullId: WASP,
  shipName: 'Wasp',
  modules: { ...s.modules, 'module-instance.400': 'module.weapon.autocannon-mk1', 'module-instance.401': 'module.weapon.missile-rack-mk1' },
  fit: { 'weapon-3': 'module-instance.400', 'weapon-5': 'module-instance.401' },
  fitVersion: s.fitVersion + 1,
};
const stats = shipStats(content, s);
s = { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
s = must(s, { type: 'SetGunFireMode', slot: 'weapon-3', mode: 'auto' });
s = must(must(s, { type: 'Undock' }), { type: 'SkipDocking' });
// Out in the Shale Belt a while into the game (a lock note sits up to 32 ticks under its lock tick), nose north.
s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
s = { ...s, tick: s.tick + 3000, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null } };
// A skirmisher 140 north and its escort to its east, both on the attack and about to start their charge.
const def = content.enemies.get(SKIRMISHER)!;
const lead = freshEnemy(def, 'enemy.instance.1', s.ship.x, s.ship.y - 140, Math.PI, null, null, null);
const wing = freshEnemy(def, 'enemy.instance.2', s.ship.x + 60, s.ship.y - 150, Math.PI, null, 'escort:enemy.instance.1', null);
s = { ...s, encounter: { ...s.encounter, enemy: { ...lead, mode: 'attack', cycle: CYCLE.total - 1 }, wing: [{ ...wing, mode: 'attack', cycle: CYCLE.total - 1 }], nextEnemy: 3 } };
s = must(s, { type: 'SelectTarget', target: 'enemy.instance.1' });
s = must(s, { type: 'LaunchMissiles' });
// Full stick east: the nose swings right, its turn rate building, until both raiders are locked on.
const EAST: FlightInput = { thrust: { x: 1, y: 0 }, brake: false };
const W = dodgeWindow(CYCLE)!;
for (let i = 0; i < 400 && (s.encounter.enemy === null || s.encounter.enemy.cycle !== W.lock + 1); i++) s = stepWorld(content, s, EAST).state;
const e = s.encounter.enemy;
if (e === null || e.lockTick <= 0 || s.encounter.wing[0]?.lockTick === undefined || s.encounter.wing[0].lockTick <= 0) throw new Error('the raiders never locked on');
if (s.ship.spin === undefined || s.ship.spin === 0) throw new Error('the ship is not turning');
if (Object.keys(s.systems.racks).length === 0 || s.systems.pilotFire.enemy === null) throw new Error('no missile left the rack');

const file = `tests/fixtures/save-v${SAVE_SCHEMA_VERSION}-wasp-missiles-out-turning-under-lock.json`;
writeFileSync(file, `${encodeSave(s, 7, 1796700000000, content)}\n`);
console.log(`${file}: tick ${s.tick}, spin ${s.ship.spin}, fireModes ${JSON.stringify(s.fireModes)}, parked ${JSON.stringify(s.hangar.map((sh) => sh.fireModes))}, racks ${JSON.stringify(s.systems.racks)}, pilotFire ${JSON.stringify(s.systems.pilotFire)}, lockTick ${e.lockTick}/${s.encounter.wing[0].lockTick}`);
