import type { RawContent } from '../../src/content/load.ts';

/**
 * Test content for the endgame's Journal views (M8-ENDGAME U1): content/mastery.json, specialists.json and
 * cosmetics.json ship empty until B2, and no side job is wired until B1, C1 and C2, so the filled states are shown with
 * this. Ids are the plan's (docs/design/endgame-side-quests-2026-12.md §4.4, §4.5, §9); names, summaries and stage texts
 * are the words passes' (narrative/passes/2026-12-24-endgame-late-words.md, -side-quests-1-words.md), so a capture
 * looks as the real thing will. Thresholds are the plan's. The six side jobs here are stand-ins with only their lead
 * stage and one more (they are not B1's or C1's missions), given by contacts that exist today. Shared by
 * tests/unit/charter-views.test.ts and tools/qa/m8-endgame-ui-journal-capture.ts.
 */

const part = (id: string, kind: string, params: Record<string, unknown> = {}) => ({ id, kind, params });

export const MASTERY_RAW = {
  note: 'U1 test content (plan §4.4).',
  goals: [
    { id: 'mastery.industrial', name: 'Industrial', parts: [part('throughput', 'throughput'), part('capital', 'capitalBuilt'), part('chain', 'supplyChain')] },
    { id: 'mastery.collector', name: 'Collector', parts: [part('known', 'hullsKnown'), part('half', 'hullsOwned', { permille: 500 }), part('all', 'hullsOwned', { permille: 1000 })] },
    { id: 'mastery.fleet', name: 'Fleet', parts: [part('tier-five', 'tierWin'), part('capital-recovered', 'capitalRecovered'), part('two-fronts', 'electiveWon', { elective: 'elective.anchor.two-fronts' })] },
    { id: 'mastery.explorer', name: 'Explorer', parts: [part('systems', 'sectorsSurveyed'), part('relic-sites', 'landmarksScanned'), part('catalogue', 'catalogue')] },
    { id: 'mastery.commerce', name: 'Commerce', parts: [part('bulk', 'highVolumeContract'), part('routes', 'profitableRoutes'), part('turnover', 'turnover')] },
  ],
  relicSites: ['landmark.ninth-hour', 'landmark.toll-pylon', 'landmark.ice-tender', 'landmark.toppled-pylon', 'landmark.archive.reading-room', 'landmark.heart.first-console'],
  specimens: ['codex.shardling', 'codex.spore-ray', 'codex.armored-crawler', 'codex.lurker', 'codex.pebble-mite', 'codex.false-moon'],
};

const fx = (kind: string, permille: number, hullClass: string | null = null) => ({ kind, permille, hullClass });

export const SPECIALISTS_RAW = {
  note: 'U1 test content (plan §4.5).',
  specialists: [
    { id: 'specialist.last-shift-foreman', name: 'Agnes Tull, mining foreman', unlockedBy: 'side.last-shift.done', effects: [fx('fleetMining', 1150)], description: 'Retired for most of an afternoon. Your fleet\'s mining orders bring 15% more, and every captain hears how.' },
    { id: 'specialist.registry-tow-desk', name: 'Freeport registry tow desk', unlockedBy: 'side.name-on-hull.done', effects: [fx('towFee', 500, 'S')], description: 'Sorrel Vane keeps your name in the column for captains who return ships. Compact tow fees are half price.' },
    { id: 'specialist.vigil-yard-crew', name: "Vess's yard crew", unlockedBy: 'side.fleet-of-one.done', effects: [fx('towFee', 500, 'H'), fx('restoreParts', 750, 'H'), fx('restoreTime', 750, 'H')], description: "Vess Nine's heavy-recovery crew. Heavy hulls tow for half the fee and restore with 25% fewer parts, in 25% less time." },
    { id: 'specialist.industrial-yard', name: 'Yard foreman', unlockedBy: 'mastery.industrial', effects: [fx('assembly', 900)], description: 'Runs your yards like a pour line. Ship assembly costs 10% less.' },
    { id: 'specialist.collector-broker', name: 'Hull broker', unlockedBy: 'mastery.collector', effects: [fx('hullPrice', 950)], description: "Knows every hangar's back room. Hulls cost 5% less at every hangar." },
    { id: 'specialist.fleet-repair', name: 'Fleet repair crew', unlockedBy: 'mastery.fleet', effects: [fx('repair', 850)], description: 'Patches anything that comes home. Repairs cost 15% less.' },
    { id: 'specialist.explorer-fuel', name: 'Lane quartermaster', unlockedBy: 'mastery.explorer', effects: [fx('fuelPrice', 800)], description: 'Keeps a fuel cell wherever you will need one. Fuel cells cost 20% less.' },
    { id: 'specialist.commerce-broker', name: 'Klykk broker', unlockedBy: 'mastery.commerce', effects: [fx('brokerage', 500)], description: 'Files every trade of yours in the good column. Brokerage fees are halved.' },
  ],
};

export const COSMETICS_RAW = {
  note: 'U1 test content (plan §4.5).',
  liveries: [
    { id: 'livery.standard', name: 'Yard colours', unlockedBy: null, swaps: {} },
    { id: 'livery.founder', name: "Founder's colours", unlockedBy: 'side.homecoming.done', swaps: {} },
    { id: 'livery.ragline', name: 'Ragline black', unlockedBy: 'side.broken-oath.done', swaps: {} },
    { id: 'livery.registry', name: 'Odd Pair', unlockedBy: 'side.name-on-hull.done', swaps: {} },
  ],
  titles: [
    { id: 'title.industrial', name: 'Master of Works', unlockedBy: 'mastery.industrial' },
    { id: 'title.collector', name: 'Keeper of Hulls', unlockedBy: 'mastery.collector' },
    { id: 'title.fleet', name: 'Admiral of the Reach', unlockedBy: 'mastery.fleet' },
    { id: 'title.explorer', name: 'Chartmaker', unlockedBy: 'mastery.explorer' },
    { id: 'title.commerce', name: 'Honest Broker', unlockedBy: 'mastery.commerce' },
    { id: 'title.founder', name: 'Founder', unlockedBy: 'side.homecoming.done' },
  ],
  decals: [
    { id: 'decal.industrial', name: 'Crucible', sprite: 'decal.industrial', unlockedBy: 'mastery.industrial' },
    { id: 'decal.collector', name: 'Plinth', sprite: 'decal.collector', unlockedBy: 'mastery.collector' },
    { id: 'decal.fleet', name: 'Ensign', sprite: 'decal.fleet', unlockedBy: 'mastery.fleet' },
    { id: 'decal.explorer', name: 'Chart star', sprite: 'decal.explorer', unlockedBy: 'mastery.explorer' },
    { id: 'decal.commerce', name: 'Ledger bell', sprite: 'decal.commerce', unlockedBy: 'mastery.commerce' },
  ],
  monuments: [
    { id: 'monument.industrial', name: 'Crucible tower', sprite: 'monument.industrial', unlockedBy: 'mastery.industrial', slot: 0 },
    { id: 'monument.collector', name: 'Hull plinth', sprite: 'monument.collector', unlockedBy: 'mastery.collector', slot: 1 },
    { id: 'monument.fleet', name: 'Ensign mast', sprite: 'monument.fleet', unlockedBy: 'mastery.fleet', slot: 2 },
    { id: 'monument.explorer', name: 'Chart beacon', sprite: 'monument.explorer', unlockedBy: 'mastery.explorer', slot: 3 },
    { id: 'monument.commerce', name: 'Ledger bell', sprite: 'monument.commerce', unlockedBy: 'mastery.commerce', slot: 4 },
    { id: 'monument.founder-trophy', name: "Founder's trophy", sprite: 'monument.founder-trophy', unlockedBy: 'side.homecoming.done', slot: 5 },
  ],
};

interface LeadDef {
  readonly key: string;
  readonly id: string;
  readonly chapter: number;
  readonly code: string;
  readonly title: string;
  readonly giver: string;
  readonly summary: string;
  readonly requires: string;
  readonly offer: string;
  readonly objective: string;
  readonly short: string;
  readonly at: string;
}

/** Stand-ins for six side jobs (lead stage words from the passes), listed out of chapter order on purpose. */
export const TEST_LEADS: readonly LeadDef[] = [
  { key: 'broken-oath', id: 'mission.ch7.broken-oath', chapter: 7, code: '7.4', title: 'Broken Oath', giver: 'Dory Kask', summary: "At the vote Kade swore that no Red Wake crew would touch Lantern Row. Then his prize crew, the Fair Share, took Dory Kask's water hauler. Kade won't shoot his own crew in his own house. Settle it for him: close his ledger, or take their Shade.", requires: 'mission.ch7.vote-of-captains', offer: 'Hear Dory out', objective: 'Hear Dory Kask out at the Lantern Row desk (Siege Line, by the Charter Ring)', short: 'Hear Dory out', at: 'contact.dory-lantern' },
  { key: 'last-shift', id: 'mission.ch1.last-shift', chapter: 1, code: '1.4', title: 'Last Shift', giver: 'Mara Venn', summary: 'Agnes Tull, a Dock Nine miner, flew her last shift before retiring, and her beacon went quiet in the Shale Belt. Mara Venn wants her found. Find the pod, bring her home, and decide what becomes of the seam in her logs.', requires: 'mission.ch1.broken-contract', offer: 'Hear Mara out', objective: 'Talk to Mara Venn at Dock Nine about Agnes Tull', short: 'Talk to Mara', at: 'contact.mara-venn' },
  { key: 'ghost-gate', id: 'mission.ch8.ghost-in-the-gate', chapter: 8, code: '8.4', title: 'Ghost in the Gate', giver: 'Rill', summary: "Since the ring lit, Rill's beacon chain has caught a handshake from its dead side every few minutes: a gate asking for a ship. Archivist-7 says the Broken Gate's record is missing one entry, its last cycle. Answer the ghost, find the pieces and rebuild the entry.", requires: 'mission.ch8.broken-gate', offer: 'Hear Rill out', objective: 'Talk to Rill by the beacon chain (Broken Gate)', short: 'Talk to Rill', at: 'contact.rill-gate' },
  { key: 'tiny-fortune', id: 'mission.ch1.tiny-fortune', chapter: 1, code: '1.5', title: 'Tiny Fortune', giver: 'Brrk-of-Seven', summary: 'Brrk-of-Seven has opened a fortunes desk. A Klykk fortune is a debt the universe owes you, payable in ferrite. Buy one, follow its signal through three survey nodes in the Shale Belt, and collect.', requires: 'mission.ch1.broken-contract', offer: "Hear Brrk's offer", objective: 'Buy a fortune from Brrk-of-Seven at Dock Nine (200 Cr)', short: 'Buy a fortune', at: 'contact.brrk-of-seven' },
  { key: 'fleet-of-one', id: 'mission.ch7.fleet-of-one', chapter: 7, code: '7.5', title: 'Fleet of One', giver: 'Vess Nine', summary: 'The range hulk in the Forge Graveyard is the Iron Vigil, the Titan that held the Siege Line alone in the first rush. A Union clerk wrote it off as a target. Ivo wants it home. Vess wants the commission. The Red Wake\'s breakers want its armour.', requires: 'mission.ch7.vote-of-captains', offer: 'Hear Vess out', objective: 'Talk to Vess Nine beside the old Union range (Forge Graveyard)', short: 'Talk to Vess', at: 'contact.vess-graveyard' },
  { key: 'name-on-hull', id: 'mission.ch3.name-on-hull', chapter: 3, code: '3.4', title: 'A Name on the Hull', giver: 'Sorrel Vane', summary: 'On the Freeport\'s Impound Row, one freighter carries a name painted over three times. Sorrel Vane cannot release or sell it until someone proves whose it is. Read the names, then find its owners or pay its fees.', requires: 'mission.ch3.freeport-passage', offer: 'Hear Sorrel out', objective: 'Talk to Sorrel Vane at the Freeport registry', short: 'Talk to Sorrel', at: 'contact.sorrel-vane' },
];

const leadMission = (l: LeadDef) => ({
  id: l.id,
  chapter: l.chapter,
  code: l.code,
  title: l.title,
  giver: l.giver,
  summary: l.summary,
  primary: false,
  start: 'auto',
  requires: { missions: [l.requires], flags: [] },
  minutes: [20, 40],
  startEffects: [{ type: 'flag', key: `side.${l.key}.lead` }],
  stages: [
    { id: 'offer', text: l.offer, lead: true, objectives: [{ id: 'accept', kind: 'flag', key: `side.${l.key}.accepted`, at: l.at, text: l.objective, short: l.short }] },
    { id: 'go', text: 'Test stage', objectives: [{ id: 'go', kind: 'flag', key: `side.${l.key}.test`, at: null, text: 'A test step', short: 'A test step' }] },
  ],
  rewards: [{ type: 'flag', key: `side.${l.key}.done` }],
  rewardText: 'Test reward',
});

/** A stand-in for Homecoming (8.5): its lead stage, then "Come home to Dock Nine" (the pass's words), completed by docking. */
export const TEST_HOMECOMING = {
  id: 'mission.ch8.homecoming',
  chapter: 8,
  code: '8.5',
  title: 'Homecoming',
  giver: 'Mara Venn',
  summary: "Dock Nine wants to throw you a party. Mara told them you'd hate it. They're doing it anyway. Go back to Hollow-17, put something you built on the founder's board, then come home to Dock Nine for Mara's toast.",
  primary: false,
  start: 'auto',
  requires: { missions: ['mission.ch8.future-of-the-reach'], flags: [] },
  minutes: [20, 40],
  startEffects: [{ type: 'flag', key: 'side.homecoming.lead' }],
  stages: [
    { id: 'offer', text: 'Hear Mara out', lead: true, objectives: [{ id: 'accept', kind: 'flag', key: 'side.homecoming.accepted', at: 'contact.mara-homecoming', text: 'Talk to Mara Venn at Dock Nine', short: 'Talk to Mara' }] },
    { id: 'party', text: 'Come home to Dock Nine', objectives: [{ id: 'dock', kind: 'dock', station: 'station.anchor.dock-nine', text: 'Dock at Dock Nine', short: 'Dock at Dock Nine' }] },
  ],
  rewards: [{ type: 'credits', amount: 10000 }, { type: 'flag', key: 'side.homecoming.done' }],
  rewardText: "The founder's livery, a title and a trophy at your first claim",
};

type Raw = RawContent & { missions: { missions: unknown[] } };

/** The raw content with the endgame test files and (with `missions`) the stand-in side jobs appended. */
export function withEndgameTest(raw: RawContent, missions = true): RawContent {
  const r = structuredClone(raw) as Raw;
  if (missions) {
    // Stand-ins only for side jobs the shipped content does not have yet (C1, C2 and B1 replace them as they land).
    const have = new Set((r.missions.missions as { id: string }[]).map((m) => m.id));
    r.missions.missions.push(...[...TEST_LEADS.map(leadMission), TEST_HOMECOMING].filter((m) => !have.has(m.id)));
  }
  return { ...r, mastery: MASTERY_RAW, specialists: SPECIALISTS_RAW, cosmetics: COSMETICS_RAW };
}
