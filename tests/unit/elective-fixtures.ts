import type { Content, ElectiveDef, ElectiveRulesDef, MissionStageDef, ModulePlanDef } from '../../src/domain/content-types.ts';
import { LIVERIES } from '../../src/render/livery.ts';

/**
 * Test content for ticket U2 (M8-ENDGAME-UI-BOARD): the shipped electives, cosmetics and module plans are empty until
 * B2, so the board, the livery picker and the yard's module rows are tested and captured with these. Names and lines are
 * W1's (narrative/passes/2026-12-24-endgame-late-words.md); the numbers are §4.3's draft tiers (the same as
 * content/electives.json's draft today, kept here so B2's tuning does not move these tests). The electives are E1b's
 * `ElectiveDef` with W1's two extra lines (`board`, `lockedText`, proposed for B2); their stages are flag objectives
 * (`test.<objective>`) so a test can finish one. The liveries are A1's (src/render/livery.ts `LIVERIES`) with W1's
 * names. Used by tests/unit/elective-views.test.ts, tests/unit/elective-board-flow.test.ts and
 * tools/qa/m8-endgame-ui-board-capture.ts.
 */

const stage = (id: string, text: string, objectives: readonly { id: string; text: string; short: string; route?: string }[], routes: readonly { id: string; text: string }[] = []): MissionStageDef =>
  ({
    id,
    text,
    objectives: objectives.map((o) => ({ id: o.id, text: o.text, short: o.short, optional: false, route: o.route ?? null, kind: 'flag', key: `test.${o.id}`, at: null })),
    routes: routes.map((r) => ({ ...r, short: r.text, effects: [] })),
    effects: [],
    lead: false,
    pacifist: false,
  }) as unknown as MissionStageDef;

type TestElective = ElectiveDef;
const NO_PIECES: ElectiveDef['pieces'] = { encounters: [], convoys: [], defences: [], runs: [], vaults: [], landmarks: [] };

const RECOMMENDED: ElectiveDef['recommended'] = [
  { hullClass: 'M', dps: 40 },
  { hullClass: 'M', dps: 60 },
  { hullClass: 'H', dps: 90 },
  { hullClass: 'H', dps: 130 },
  { hullClass: 'C', dps: 180 },
];

/** A test elective as written below: E1b's fields these runs do not use are added after. */
type Written = Omit<TestElective, 'escort' | 'startEffects' | 'pieces' | 'options' | 'lockedText'> & { readonly lockedText?: string | null; readonly options: readonly { readonly id: string; readonly label: string; readonly requires: { readonly site: string | null } }[] };

const ELECTIVES: readonly Written[] = [
  {
    id: 'elective.cinder.slag-blockade',
    name: 'Slag Blockade',
    summary: "The Red Wake have put a toll line across the Slag Fields, right where the Foundry's crucible shipment has to pass. Break the line, or bring the shipment through on the slag-hugging path where their guns cannot follow.",
    board: "A toll line on the Foundry's road. Break it or slip it.",
    boards: ['station.cinder.foundry-exchange'],
    sectors: ['sector.cinder.slag-fields'],
    tags: ['battle', 'escort', 'pacifist-ok'],
    requires: { flags: ['charter.endgame'], claims: 0 },
    minutes: [12, 20],
    payPermille: 1000,
    recommended: RECOMMENDED,
    options: [],
    wing: null,
    stages: [
      stage('blockade', 'Get the crucible shipment past the toll line', [
        { id: 'break', text: 'Break the Red Wake toll line in the Slag Fields', short: 'Break the toll line', route: 'break' },
        { id: 'slip', text: 'Bring the crucible run through on the slag-hugging path', short: 'Slip the blockade', route: 'slip' },
      ], [{ id: 'break', text: 'Break the toll line' }, { id: 'slip', text: 'Slip past on the slag-hugging path' }]),
    ],
  },
  {
    id: 'elective.anchor.two-fronts',
    name: 'Two Fronts',
    summary: 'Raiders hit your first claim, then your second, one after the other. Hold both beacons. You choose which claim is the second front: the Ore Crown or the Forge Shelf. Needs two claims.',
    board: 'Your first claim, then your second. Hold both.',
    lockedText: 'Needs two claims: your first, and the Ore Crown or the Forge Shelf',
    boards: ['station.anchor.dock-nine'],
    sectors: ['sector.anchor.dock-nine', 'sector.kepler.ore-crown', 'sector.red-meridian.forge-graveyard'],
    tags: ['battle', 'defence'],
    requires: { flags: ['charter.endgame'], claims: 2 },
    minutes: [15, 25],
    payPermille: 1100,
    recommended: RECOMMENDED,
    options: [
      { id: 'crown', label: 'Second front: the Ore Crown', requires: { site: 'site.kepler.ore-crown' } },
      { id: 'shelf', label: 'Second front: the Forge Shelf', requires: { site: 'site.red-meridian.forge-shelf' } },
    ],
    wing: null,
    stages: [stage('first', 'Hold your first claim', [{ id: 'held', text: "Hold your first claim's beacon through every wave (Dock Nine)", short: 'Hold your first claim' }])],
  },
  {
    id: 'elective.red-meridian.range-trial',
    name: 'Range Trial',
    summary: 'The old Union range runs live-fire trials now, against a real flagship: the Siege Ark or the Aegis, rebuilt for practice and not told it is practice. The Charter range crew fly with you, if you want them.',
    board: 'Live fire. The targets shoot back.',
    boards: ['station.red-meridian.charter-ring'],
    sectors: ['sector.red-meridian.forge-graveyard'],
    tags: ['battle'],
    requires: { flags: ['charter.endgame'], claims: 0 },
    minutes: [10, 18],
    payPermille: 900,
    recommended: RECOMMENDED,
    options: [
      { id: 'ark', label: 'Against the Siege Ark', requires: { site: null } },
      { id: 'aegis', label: 'Against the Aegis', requires: { site: null } },
    ],
    wing: 'wing.charter.range-crew',
    stages: [stage('trial', 'Face the flagship on the old Union range', [{ id: 'won', text: 'Beat the flagship on the old Union range (Forge Graveyard)', short: 'Beat the flagship' }])],
  },
  {
    id: 'elective.terminus.licensed-lane',
    name: 'The Licensed Lane',
    summary: 'The coalition runs a licensed lane from the Broken Gate to the Archive, and the old machines do not recognise the licence. Escort its convoy through. The paperwork is in order. The ambush is not.',
    board: 'A coalition convoy, a valid licence, an ambush.',
    boards: ['station.terminus.gatewatch'],
    sectors: ['sector.terminus.broken-gate', 'sector.terminus.archive'],
    tags: ['escort'],
    requires: { flags: ['charter.endgame', 'ending.license'], claims: 0 },
    minutes: [14, 22],
    payPermille: 1000,
    recommended: RECOMMENDED,
    options: [],
    wing: null,
    stages: [stage('convoy', 'Escort the licensed convoy', [{ id: 'arrived', text: 'Escort the coalition convoy from the Broken Gate to the Archive', short: 'Escort the convoy' }])],
  },
  {
    id: 'elective.terminus.survey-rescue',
    name: 'Survey Rescue',
    summary: 'The open record brought survey crews to the Broken Gate by the dozen, and three of them went where the arcs scorched the field. Old machines are waking around their pods. Get all three out.',
    board: 'Three survey pods in the scorched field. The machines noticed.',
    boards: ['station.terminus.gatewatch'],
    sectors: ['sector.terminus.broken-gate'],
    tags: ['rescue', 'pacifist-ok'],
    requires: { flags: ['charter.endgame', 'ending.open'], claims: 0 },
    minutes: [14, 22],
    payPermille: 1000,
    recommended: RECOMMENDED,
    options: [],
    wing: null,
    stages: [stage('pods', 'Get the survey crews out', [{ id: 'a', text: 'Bring out the survey pod Fair Copy', short: 'Rescue the Fair Copy' }])],
  },
];

/** The five, with the fields E1b reads and these test runs do not use: no escort, no start effects, no set pieces. */
export const TEST_ELECTIVES: readonly TestElective[] = ELECTIVES.map((d) => ({ ...d, lockedText: d.lockedText ?? null, escort: null, startEffects: [], pieces: NO_PIECES, options: d.options.map((o) => ({ ...o, effects: {} })) }));

/** §4.3's draft tiers, first clear 1500, condition bonuses. */
export const TEST_RULES: ElectiveRulesDef = {
  tiers: [
    { hullPermille: 1000, damagePermille: 1000, escorts: 0, haulPermille: 1000, credits: 8000, goods: { 'resource.exotic-matter': 2, 'resource.relic-core': 1 } },
    { hullPermille: 1250, damagePermille: 1100, escorts: 1, haulPermille: 1500, credits: 14000, goods: { 'resource.exotic-matter': 4, 'resource.relic-core': 2 } },
    { hullPermille: 1500, damagePermille: 1250, escorts: 1, haulPermille: 2000, credits: 22000, goods: { 'resource.exotic-matter': 6, 'resource.relic-core': 3, 'resource.phase-matrix': 1 } },
    { hullPermille: 2000, damagePermille: 1500, escorts: 2, haulPermille: 2500, credits: 32000, goods: { 'resource.exotic-matter': 9, 'resource.relic-core': 4, 'resource.phase-matrix': 1 } },
    { hullPermille: 2500, damagePermille: 1800, escorts: 3, haulPermille: 3000, credits: 45000, goods: { 'resource.exotic-matter': 12, 'resource.relic-core': 6, 'resource.phase-matrix': 2 } },
  ],
  firstClearPermille: 1500,
  conditions: { 'max-threat': 0, 'fixed-loadout': 150, 'escort-only': 200, pacifist: 250, 'low-cost': 150 },
  lowCostPerTier: 1000,
};

export const TEST_PLANS: readonly ModulePlanDef[] = [
  { id: 'plan.module.test-scanner', module: 'module.utility.survey-scanner', materials: { 'resource.ferrite-plates': 4, 'resource.glass': 2 }, credits: 1500, seconds: 120, requires: null },
  { id: 'plan.module.test-thrusters', module: 'module.utility.thruster-tune', materials: { 'resource.ferrite-plates': 40 }, credits: 6000, seconds: 150, requires: { flag: 'blueprint.test-thrusters', lockedText: 'Restore this plan with Archivist-7 at the Archive (first damaged copy)' } },
];

/** W1's livery names. */
const LIVERY_NAMES: Readonly<Record<string, string>> = { 'livery.founder': "Founder's colours", 'livery.ragline': 'Ragline black', 'livery.registry': "First owner's colours" };

/** The base content with the test electives, tiers, A1's three liveries and two module plans. */
export function withU2TestContent(base: Content): Content {
  const liveries = new Map(base.cosmetics.liveries);
  for (const l of LIVERIES) if (l.id !== 'livery.standard') liveries.set(l.id, { id: l.id, name: LIVERY_NAMES[l.id]!, unlockedBy: l.unlockedBy, swaps: l.swaps });
  return {
    ...base,
    cosmetics: { ...base.cosmetics, liveries },
    shipyard: { ...base.shipyard, modules: new Map(TEST_PLANS.map((p) => [p.id, p])) },
    electives: new Map(TEST_ELECTIVES.map((d) => [d.id, d])),
    electiveRules: TEST_RULES,
  } as Content;
}
