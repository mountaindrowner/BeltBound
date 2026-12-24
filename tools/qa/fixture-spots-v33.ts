import { writeFileSync } from 'node:fs';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';

/**
 * Writes tests/fixtures/save-v33-kestrel-turret-spot-opened-lantern-parked.json (M7-MAIN-GUNS): a schema 33 save with
 * extra spots opened that M7-MAIN-GUNS turns into main mounts. The flown Kestrel has both its extra spots opened (the
 * port spot extra-1, left empty, and the top turret spot extra-2, the owner's centred turret mark), its autocannon on
 * weapon-1 and a pulse laser on extra-2 (the reactor feeds no third gun), and fire modes chosen on both; a Lantern
 * is parked at Dock Nine with its top turret spot extra-1 opened and a gun in it. The fees are what the yard charged.
 *
 * It must be run against the schema 33 build (commit 2758ae2, before M7-MAIN-GUNS): on a later build the promoted
 * spots are no longer extra spots, and the save cannot be written. Kept as the record of how the fixture was made.
 * Deterministic: fixed state, fixed clock. Usage (in a checkout of 2758ae2): node tools/qa/fixture-spots-v33.ts
 */
const content = bundledContent();
const KESTREL = 'hull.union.kestrel';
const LANTERN = 'hull.vela.lantern';
const AC = 'module.weapon.autocannon-mk1';
const PULSE = 'module.weapon.pulse-laser-mk1';
if ((SAVE_SCHEMA_VERSION as number) !== 33) throw new Error(`run this against the schema 33 build, not ${SAVE_SCHEMA_VERSION}`);
let n = 0;
function must(s: GameState, body: Record<string, unknown>): GameState {
  const r = applyCommand(content, s, { ...body, id: `fixture-spots.${n++}` } as unknown as Command);
  if (!r.ok) throw new Error(`${String(body['type'])}: ${r.code} ${r.detail}`);
  return r.value.state;
}

let s = must(createNewGame(content), { type: 'SkipTutorial' });
const station = content.sectors.get(s.sectorId)!.stations[0]!.id;
const ac = (s.fit['weapon-1'] ?? null) as string | null;
if (ac === null) throw new Error('the new game has no gun on weapon-1');
s = {
  ...s,
  hullId: KESTREL,
  credits: 5000,
  modules: { ...s.modules, 'module-instance.501': PULSE, 'module-instance.502': AC },
  fit: { ...s.fit, 'extra-2': 'module-instance.501' },
  openedSpots: ['extra-1', 'extra-2'],
  spotFees: { 'extra-1': 1200, 'extra-2': 1800 },
  fireModes: { 'weapon-1': 'manual', 'extra-2': 'auto' },
  fitVersion: s.fitVersion + 3,
  hangar: [
    {
      id: 'ship.instance.2',
      hullId: LANTERN,
      name: 'Lantern',
      fit: { 'extra-1': 'module-instance.502' },
      fitVersion: 2,
      openedSpots: ['extra-1'],
      spotFees: { 'extra-1': 2400 },
      fireModes: {},
      livery: 'livery.standard',
      hull: content.hulls.get(LANTERN)!.base.hull * 1000,
      station,
      job: null,
    },
  ],
  nextShip: 3,
  nextInstance: 503,
};

const text = encodeSave(s, 9, 1796800000000, content);
const back = decodeSave(text, content);
if (!back.ok) throw new Error(`the fixture does not load: ${back.code} ${back.detail}`);
const file = `tests/fixtures/save-v${SAVE_SCHEMA_VERSION}-kestrel-turret-spot-opened-lantern-parked.json`;
writeFileSync(file, `${text}\n`);
console.log(`${file}: credits ${s.credits}, Kestrel spots ${s.openedSpots.join(',')}, Lantern spots ${s.hangar[0]!.openedSpots.join(',')}`);
