import type { RawContent } from '../../src/content/load.ts';
import { rawContent } from '../integration/helpers.ts';

/** Test electives (M8-ENDGAME E1b): tests/unit/electives*.test.ts load these, independent of the shipped ten (tests/integration/endgame.test.ts plays those). */
type Raw = RawContent & {
  electives: Record<string, unknown> & { electives: Record<string, unknown>[] };
  scenarios: { convoys: Record<string, unknown>[]; defences: Record<string, unknown>[]; runs: Record<string, unknown>[] };
  expeditions: { wings: Record<string, unknown>[] };
};
export const SECTOR = 'sector.anchor.dock-nine';
export const STATION = 'station.anchor.dock-nine';
export const KEPLER = 'sector.kepler.narrow-crossing';
export const DUEL = 'elective.test.duel';
export const ENC = 'encounter.elective.test-duel';
export const HAUL = 'elective.test.haul';
export const CONVOY = 'elective.test.convoy';
export const CONVOY_ID = 'convoy.elective.test-convoy';
export const DEFENCE = 'elective.test.defence';
export const DEFENCE_ID = 'defence.elective.test-hold';
export const RUN = 'elective.test.run';
export const RUN_ID = 'run.elective.test-run';
export const WING = 'wing.elective.test-guard';
export const LANDMARK = 'landmark.patience';

const common = (id: string, extra: Record<string, unknown>) => ({ id, name: 'Test elective', summary: 'A test run.', board: 'A test run.', boards: [STATION], sectors: [SECTOR], tags: ['battle'], requires: { flags: ['charter.endgame'], claims: 0 }, minutes: [5, 10], payPermille: 1000, recommended: Array.from({ length: 5 }, () => ({ hullClass: 'M', dps: 20 })), ...extra });
export const TEST_ELECTIVES: Record<string, unknown>[] = [
  common(DUEL, {
    tags: ['battle', 'pacifist-ok'],
    options: [{ id: 'near', label: 'Near', effects: { fight: [{ type: 'flag', key: `${DUEL}.near` }] } }, { id: 'far', label: 'Far', requires: { site: 'site.kepler.ore-crown' } }],
    wing: WING,
    startEffects: [{ type: 'encounter', id: ENC, enemy: 'enemy.red-wake.skirmisher', sector: SECTOR, x: 2000, y: 1200, radius: 400 }],
    pieces: { encounters: [ENC], landmarks: [LANDMARK] },
    stages: [{ id: 'fight', text: 'Beat it or slip past', objectives: [{ id: 'won', kind: 'encounter', encounter: ENC, outcome: 'won', route: 'fight', text: 'Win' }, { id: 'slip', kind: 'flag', key: `${DUEL}.slipped`, route: 'slip', text: 'Slip past' }], routes: [{ id: 'fight', text: 'Fight' }, { id: 'slip', text: 'Slip past' }] }],
  }),
  common(HAUL, {
    tags: ['haul', 'pacifist-ok'],
    options: [{ id: 'one', label: 'One', effects: { report: [{ type: 'flag', key: `${HAUL}.one` }] } }, { id: 'two', label: 'Two', effects: { report: [{ type: 'flag', key: `${HAUL}.two` }] } }],
    pieces: {},
    stages: [
      { id: 'sell', text: 'Sell the ice', objectives: [{ id: 'ice', kind: 'sell', resource: 'resource.water-ice', units: 10, station: STATION, text: 'Sell ice' }] },
      { id: 'report', text: 'Report in', objectives: [{ id: 'told', kind: 'flag', key: `${HAUL}.told`, text: 'Report' }] },
    ],
  }),
  common(CONVOY, { tags: ['escort'], sectors: [KEPLER], startEffects: [{ type: 'convoy', convoy: CONVOY_ID, action: 'start' }], pieces: { convoys: [CONVOY_ID] }, stages: [{ id: 'escort', text: 'Bring them in', objectives: [{ id: 'in', kind: 'convoy', convoy: CONVOY_ID, outcome: 'arrived', text: 'Escort' }] }] }),
  common(DEFENCE, { tags: ['defence'], sectors: ['sector.kepler.ore-crown'], startEffects: [{ type: 'defence', defence: DEFENCE_ID, action: 'arm' }], pieces: { defences: [DEFENCE_ID] }, stages: [{ id: 'hold', text: 'Hold', objectives: [{ id: 'held', kind: 'defend', defence: DEFENCE_ID, outcome: 'held', text: 'Hold' }] }] }),
  common(RUN, { tags: ['run', 'pacifist-ok'], sectors: [KEPLER], startEffects: [{ type: 'evasion', run: RUN_ID, action: 'arm' }], pieces: { runs: [RUN_ID] }, stages: [{ id: 'run', text: 'Run', objectives: [{ id: 'out', kind: 'evade', run: RUN_ID, outcome: 'escaped', text: 'Escape' }] }] }),
];

/** Raw content with the test electives, their set pieces (copies of chapter 4's under the electives' own ids) and a test wing. */
export function testRaw(electives: Record<string, unknown>[] = TEST_ELECTIVES): Raw {
  const r = rawContent() as Raw;
  const sc = r.scenarios;
  sc.convoys.push({ ...sc.convoys.find((c) => c['id'] === 'convoy.kepler.crown-supply')!, id: CONVOY_ID });
  sc.defences.push({ ...sc.defences.find((d) => d['id'] === 'defence.kepler.crown-claim')!, id: DEFENCE_ID });
  sc.runs.push({ ...sc.runs.find((x) => x['id'] === 'run.kepler.manifest-run')!, id: RUN_ID, requires: null });
  r.expeditions.wings.push({ ...r.expeditions.wings[0]!, id: WING, system: 'system.anchor', mission: null });
  r.electives.electives = electives;
  return r;
}
