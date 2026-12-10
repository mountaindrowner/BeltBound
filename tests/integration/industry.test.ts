import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { storageCapacity, storageUsed } from '../../src/domain/colony.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { parkHull } from '../../src/domain/encounters.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { applyOffline } from '../../src/domain/offline.ts';
import { buildQuote, inYard, jobTicks, planBill, restoreQuote, yardStation } from '../../src/domain/shipyard.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, flyTo, must, openWorld, rawContent, steps } from './helpers.ts';

/**
 * M4-15b, the industry chain for ship fabrication (masterplan v1.0 §6 production table, §7 buildings, §8
 * manufacturing; 5.3 From Rock to Ship): copper wire and carbon composite at the refinery; the assembler's optical
 * lattice, circuits, power cores, drone chassis and shield coils; the shipyard (8,000 Cr, 36 alloy, 4 cores) behind
 * the chapter 4 authorization; build plans from the class bills with each model's extras, vouchers (the 5.2
 * Hammerhead voucher, the 5.3 starter medium grant), restoration of a damaged ship, a queue worked in active minutes
 * and in the closed-game allowance, and the finished hull parked in the hangar of the colony's station.
 */

const content = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;
const SITE = 'site.anchor.first-claim';
const STATION = 'station.anchor.dock-nine';
const YARD = 'building.industry.shipyard';
const R = (id: string): string => `resource.${id}`;

type Raw = RawContent & { missions: { missions: unknown[] } };
/** A test mission whose objectives read the yard. */
const withMission = (): Content => {
  const raw = rawContent() as Raw;
  raw.missions.missions.push({
    id: 'mission.test.yard', chapter: 5, code: '5.9', title: 'Yard (test)', giver: 'Test', summary: 'A hull from the yard.', primary: false, start: 'auto',
    requires: { missions: [], flags: ['test.yard'] }, minutes: [1, 2],
    startEffects: [{ type: 'voucher', id: 'voucher.test.medium', hull: null, hullClass: 'M', partsPermille: 400, assemblyPermille: 1000, text: 'A starter medium build support grant' }],
    stages: [{ id: 'build', text: 'Build', objectives: [{ id: 'built', kind: 'manufacture', hull: null, hullClass: 'M', via: 'build', count: 1, text: 'Build a medium hull' }, { id: 'restored', kind: 'manufacture', hull: null, hullClass: null, via: 'restore', count: 1, text: 'Restore a hull', optional: true }] }],
    rewards: [{ type: 'flag', key: 'licence.shipyard' }], rewardText: 'The shipyard licence',
  });
  return loadContent(raw);
};

/** At the home claim with the chapter 4-5 licences, a colony of refinery, smelter, assembler, two solars and two depots. */
function colony(c: Content = content, credits = 60_000): GameState {
  const site = c.sectors.get('sector.anchor.dock-nine')!.claimSites[0]!;
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  s = { ...s, credits, flags: { ...s.flags, 'licence.smelter': true, 'licence.assembler': true, 'shipyard.authorization': true } };
  s = flyTo(c, s, site.x, site.y, site.manageRadius - 25);
  s = must(c, s, { type: 'Claim', site: SITE });
  // No raids: these tests are about the yard (raids and towing are tested elsewhere).
  s = { ...s, encounter: { ...s.encounter, nextSpawnTick: null } };
  s = give(c, s, { [R('ferrite-plates')]: 28, [R('glass')]: 10 });
  for (const [def, socket] of [['building.industry.refinery', 0], ['building.power.solar-array', 1], ['building.power.solar-array', 2], ['building.storage.depot', 3], ['building.storage.depot', 4], ['building.industry.smelter', 5], ['building.industry.assembler', 6]] as const) s = must(c, s, { type: 'Build', def, socket });
  return s;
}

/** Goods into colony storage (the giveStorage effect; mining and hauling stand in for it here). */
function give(c: Content, s: GameState, goods: Record<string, number>): GameState {
  let out = s;
  for (const [resource, units] of Object.entries(goods)) out = applyEffects(c, out, [{ type: 'giveStorage', resource, units, site: SITE }], []);
  return out;
}

const building = (s: GameState, def: string): string => s.colonies[0]!.buildings.find((b) => b.def === def)!.id;
const stock = (s: GameState, r: string): number => s.colonies[0]!.storage[R(r)] ?? 0;

/** Run one machine on a recipe until storage holds `want` of `out`, feeding raw ores from outside as storage allows. */
function make(c: Content, start: GameState, def: string, recipe: string, out: string, want: number, raw: Record<string, number> = {}): GameState {
  let s = must(c, start, { type: 'SetRecipe', building: building(start, def), recipe });
  for (let guard = 0; stock(s, out) < want; guard++) {
    if (guard > 4000) throw new Error(`${recipe} stalled at ${stock(s, out)}/${want}`);
    const col = s.colonies[0]!;
    const free = storageCapacity(c, col) - storageUsed(col);
    const feed: Record<string, number> = {};
    for (const [r, n] of Object.entries(raw)) if (stock(s, r) < n && free > n) feed[R(r)] = n;
    if (Object.keys(feed).length > 0) s = give(c, s, feed);
    s = steps(c, s, HOLD, SECOND);
  }
  return must(c, s, { type: 'SetRecipe', building: building(s, def), recipe: null });
}

describe('the production chain (masterplan recipes, times and prices)', () => {
  it('has the masterplan numbers: wire and composite at the refinery, lattice, circuits, cores, chassis and coils at the assembler', () => {
    const r = (id: string) => content.recipes.get(id)!;
    expect(r('recipe.copper-wire')).toMatchObject({ machine: 'refinery', seconds: 15, inputs: { [R('copper-ore')]: 3 }, outputs: { [R('copper-wire')]: 3 } });
    expect(r('recipe.carbon-composite')).toMatchObject({ machine: 'refinery', seconds: 20, inputs: { [R('carbon-ore')]: 3, [R('ferrite-plates')]: 1 }, outputs: { [R('carbon-composite')]: 2 } });
    expect(r('recipe.optical-lattice')).toMatchObject({ machine: 'assembler', seconds: 20, inputs: { [R('quartz-crystal')]: 2, [R('glass')]: 1 }, outputs: { [R('optical-lattice')]: 2 } });
    expect(r('recipe.circuits')).toMatchObject({ machine: 'assembler', seconds: 20, inputs: { [R('copper-wire')]: 2, [R('glass')]: 1 }, outputs: { [R('circuit')]: 2 } });
    expect(r('recipe.power-core')).toMatchObject({ machine: 'assembler', seconds: 40, inputs: { [R('circuit')]: 2, [R('alloy-plates')]: 2, [R('xenon-gas')]: 1 }, outputs: { [R('power-core')]: 1 } });
    expect(r('recipe.drone-chassis')).toMatchObject({ machine: 'assembler', seconds: 30, inputs: { [R('ferrite-plates')]: 4, [R('copper-wire')]: 2, [R('circuit')]: 1 } });
    expect(r('recipe.shield-coil')).toMatchObject({ machine: 'assembler', seconds: 30, inputs: { [R('xenon-gas')]: 2, [R('optical-lattice')]: 1, [R('copper-wire')]: 2 } });
    const price = (id: string): number => content.resources.get(R(id))!.referencePrice;
    expect(['copper-wire', 'carbon-composite', 'optical-lattice', 'circuit', 'power-core', 'drone-chassis', 'shield-coil', 'xenon-gas'].map(price)).toEqual([23, 58, 65, 47, 290, 220, 260, 55]);
    expect(content.buildings.get(YARD)).toMatchObject({ cost: { credits: 8000, materials: { [R('alloy-plates')]: 36, [R('power-core')]: 4 } }, requires: { flag: 'shipyard.authorization' }, shipyard: { queue: 3 } });
    expect(content.shipyard.classes.S).toMatchObject({ credits: 700, seconds: 60 });
    expect(content.shipyard.classes.M).toEqual({ materials: { [R('alloy-plates')]: 45, [R('carbon-composite')]: 20, [R('circuit')]: 12, [R('power-core')]: 4, [R('shield-coil')]: 3 }, credits: 3500, seconds: 120 });
  });

  it('licenses the assembler and keeps recipes on their own machine', () => {
    const unlicensed = { ...colony(), flags: { ...colony().flags, 'licence.assembler': undefined as never } };
    const flags = Object.fromEntries(Object.entries(unlicensed.flags).filter(([k]) => k !== 'licence.assembler')) as GameState['flags'];
    const s0 = { ...unlicensed, flags, colonies: [{ ...unlicensed.colonies[0]!, buildings: unlicensed.colonies[0]!.buildings.filter((b) => b.def !== 'building.industry.assembler') }] };
    expect(applyCommand(content, give(content, s0, { [R('ferrite-plates')]: 12, [R('glass')]: 4 }), cmd({ type: 'Build', def: 'building.industry.assembler', socket: 6 }))).toMatchObject({ ok: false, code: 'licence-locked', detail: 'Needs an assembler licence' });
    const s = colony();
    expect(applyCommand(content, s, cmd({ type: 'SetRecipe', building: building(s, 'building.industry.refinery'), recipe: 'recipe.circuits' }))).toMatchObject({ ok: false, code: 'wrong-recipe' });
  });
});

describe('from raw ore to a flyable hull in the hangar', () => {
  // Simulates many game minutes over doubled sectors (M6-WORLD-SCALE): its own time budget; the assertions are unchanged.
  it('refines, smelts and assembles the whole bill, builds the shipyard, manufactures a Mole on the starter grant and flies it; or sells it', { timeout: 30_000 }, () => {
    const c = withMission();
    let s = colony(c);
    s = { ...s, flags: { ...s.flags, 'test.yard': true } };
    s = must(c, s, { type: 'SelectTarget', target: null });
    expect(s.industry.vouchers.map((v) => v.id)).toEqual(['voucher.test.medium']);
    const REF = 'building.industry.refinery';
    // Refinery: plates, glass, wire, composite. Raw ore stands in for what the ship and drones mine.
    s = make(c, s, REF, 'recipe.ferrite-plates', 'ferrite-plates', 70, { 'ferrite-ore': 40 });
    s = make(c, s, REF, 'recipe.glass', 'glass', 22, { silicate: 30 });
    s = make(c, s, REF, 'recipe.copper-wire', 'copper-wire', 22, { 'copper-ore': 30 });
    s = make(c, s, REF, 'recipe.carbon-composite', 'carbon-composite', 14, { 'carbon-ore': 30 });
    // Smelter: alloy for the yard, the cores and the hull.
    s = make(c, s, 'building.industry.smelter', 'recipe.alloy-plates', 'alloy-plates', 75, { 'nickel-ore': 30 });
    // Assembler: circuits, a lattice, cores and a coil (xenon arrives with Pale; given here).
    const ASM = 'building.industry.assembler';
    s = make(c, s, ASM, 'recipe.circuits', 'circuit', 19);
    s = make(c, s, ASM, 'recipe.optical-lattice', 'optical-lattice', 1, { 'quartz-crystal': 4 });
    s = give(c, s, { [R('xenon-gas')]: 8 });
    s = make(c, s, ASM, 'recipe.power-core', 'power-core', 6);
    s = make(c, s, ASM, 'recipe.shield-coil', 'shield-coil', 1);
    assertInvariants(c, s);
    // The shipyard itself: 8,000 Cr, 36 alloy, 4 cores, on the last socket.
    const credits = s.credits;
    s = must(c, s, { type: 'Build', def: YARD, socket: 7 });
    expect(s.credits).toBe(credits - 8000);
    expect(yardStation(c, s.colonies[0]!)).toBe(STATION);
    // The Mole's plan, on the starter medium grant: 40% of every material and the whole assembly fee paid.
    const yard = building(s, YARD);
    const quote = buildQuote(c, s, s.colonies[0]!, yard, 'plan.hull.union.mole')!;
    expect(quote.voucher?.id).toBe('voucher.test.medium');
    expect(quote.credits).toBe(0);
    expect(quote.lines.map((l) => [l.resource, l.need, l.missing])).toEqual([
      [R('alloy-plates'), 27, 0], [R('carbon-composite'), 14, 0], [R('circuit'), 7, 0], [R('power-core'), 2, 0], [R('shield-coil'), 1, 0],
    ]);
    expect(quote.blocker).toBeNull();
    s = must(c, s, { type: 'QueueHull', building: yard, plan: 'plan.hull.union.mole' });
    expect(s.industry.vouchers).toEqual([]);
    // Two active minutes of powered work, then the Mole is parked at Dock Nine.
    const events: GameEvent[] = [];
    s = steps(c, s, HOLD, 2 * 60 * SECOND + 2, events);
    const made = events.find((e) => e.type === 'HullManufactured');
    expect(made).toMatchObject({ type: 'HullManufactured', kind: 'build', hull: 'hull.union.mole', station: STATION });
    const mole = s.hangar.find((sh) => sh.hullId === 'hull.union.mole')!;
    expect(mole).toMatchObject({ station: STATION, hull: c.hulls.get('hull.union.mole')!.base.hull * 1000, job: null });
    expect(s.industry.built).toBe(1);
    expect(s.missions.completed).toContain('mission.test.yard');
    expect(s.flags['licence.shipyard']).toBe(true);
    assertInvariants(c, s);
    // Keep it: fly to Dock Nine, take the Mole out and fly it.
    s = flyTo(c, s, 0, -40, 40);
    s = must(c, must(c, s, { type: 'Dock', station: STATION }), { type: 'SkipDocking' });
    const sold = applyCommand(c, s, cmd({ type: 'SellShip', ship: mole.id }));
    expect(sold.ok && sold.value.state.credits > s.credits).toBe(true);
    s = must(c, s, { type: 'SwitchShip', ship: mole.id });
    expect(s.hullId).toBe('hull.union.mole');
    s = must(c, must(c, s, { type: 'Undock' }), { type: 'SkipDocking' });
    const flown = steps(c, s, { thrust: { x: 1, y: 0 }, brake: false }, 60);
    expect(flown.ship.x).toBeGreaterThan(s.ship.x + 40);
    expect(shipStats(c, flown).hullMax).toBe(c.hulls.get('hull.union.mole')!.base.hull);
  });
});

describe('the shipyard queue', () => {
  /** A colony with a shipyard on socket 7 and a well-stocked store. */
  function yardColony(c: Content = content): GameState {
    let s = give(c, colony(c), { [R('alloy-plates')]: 36, [R('power-core')]: 4 });
    s = must(c, s, { type: 'Build', def: YARD, socket: 7 });
    return give(c, s, { [R('alloy-plates')]: 160, [R('carbon-composite')]: 80, [R('circuit')]: 40, [R('power-core')]: 12, [R('shield-coil')]: 8 });
  }

  it('shows the exact bill and what storage is short of, the licence a plan needs, and refuses what it shows', () => {
    const s = give(content, colony(), { [R('alloy-plates')]: 36, [R('power-core')]: 4 });
    const built = must(content, s, { type: 'Build', def: YARD, socket: 7 });
    const yard = building(built, YARD);
    const short = buildQuote(content, built, built.colonies[0]!, yard, 'plan.hull.ragline.jackal')!;
    expect(short.blocker).toBe('Storage is short: 45 alloy plates, 20 carbon composite, 16 circuit, 4 power core, 3 arc coil');
    expect(short.lines.find((l) => l.resource === R('circuit'))).toEqual({ resource: R('circuit'), need: 16, have: 0, missing: 16 });
    expect(applyCommand(content, built, cmd({ type: 'QueueHull', building: yard, plan: 'plan.hull.ragline.jackal' }))).toMatchObject({ ok: false, code: 'yard-blocked', detail: short.blocker });
    const stocked = yardColony();
    const y = building(stocked, YARD);
    expect(buildQuote(content, stocked, stocked.colonies[0]!, y, 'plan.hull.union.kestrel')!.blocker).toBe('Light hull plans need the shipyard licence');
    expect(buildQuote(content, stocked, stocked.colonies[0]!, y, 'plan.hull.helix.tern')!.blocker).toBe('Helix plans need a Helix trade permit');
    expect(buildQuote(content, stocked, stocked.colonies[0]!, y, 'plan.hull.union.hammerhead')!.blocker).toBe('Heavy hull plans open at the end of chapter 5');
    expect(buildQuote(content, { ...stocked, credits: 100 }, stocked.colonies[0]!, y, 'plan.hull.union.mole')!.blocker).toBe('Needs 3,500 Cr for assembly');
    expect(applyCommand(content, stocked, cmd({ type: 'QueueHull', building: y, plan: 'plan.none' }))).toMatchObject({ ok: false, code: 'unknown-plan' });
    expect(applyCommand(content, stocked, cmd({ type: 'QueueHull', building: building(stocked, 'building.industry.refinery'), plan: 'plan.hull.union.mole' }))).toMatchObject({ ok: false, detail: 'Only a shipyard builds hulls' });
    expect(applyCommand(content, stocked, { id: 'bad.yard', type: 'QueueHull', building: y, plan: 4 } as never)).toMatchObject({ ok: false, code: 'bad-command' });
    const away = flyTo(content, stocked, 0, 95, 20);
    expect(applyCommand(content, away, cmd({ type: 'QueueHull', building: y, plan: 'plan.hull.union.mole' }))).toMatchObject({ ok: false, code: 'out-of-range' });
    // The shipyard itself needs the chapter 4 authorization.
    const noAuth = Object.fromEntries(Object.entries(s.flags).filter(([k]) => k !== 'shipyard.authorization')) as GameState['flags'];
    expect(applyCommand(content, { ...s, flags: noAuth }, cmd({ type: 'Build', def: YARD, socket: 7 }))).toMatchObject({ ok: false, code: 'licence-locked' });
    // Plans: class bill plus extras, every one within 20% of its bill.
    expect(planBill(content, content.shipyard.plans.get('plan.hull.ragline.jackal')!).materials[R('circuit')]).toBe(16);
  });

  it('takes the bill at queue time, holds it against storage, returns all of it (fee and voucher too) on a cancel; replays are no-ops', () => {
    let s = yardColony();
    s = applyEffects(content, s, [{ type: 'voucher', id: 'voucher.test.hammer', hull: 'hull.union.mole', hullClass: null, partsPermille: 300, assemblyPermille: 0, text: 'x' }], []);
    s = applyEffects(content, s, [{ type: 'voucher', id: 'voucher.test.hammer', hull: 'hull.union.mole', hullClass: null, partsPermille: 300, assemblyPermille: 0, text: 'x' }], []);
    expect(s.industry.vouchers).toHaveLength(1);
    const before = s;
    const yard = building(s, YARD);
    const queue = cmd({ type: 'QueueHull', building: yard, plan: 'plan.hull.union.mole' });
    const r = applyCommand(content, s, queue);
    if (!r.ok) throw new Error(r.detail);
    s = r.value.state;
    expect(applyCommand(content, s, queue)).toMatchObject({ ok: true, value: { duplicate: true } });
    const job = s.colonies[0]!.buildings.find((b) => b.id === yard)!.yard!.jobs[0]!;
    // 30% of the parts paid by the voucher (rounded in your favour): 45 alloy -> 31, 24 composite -> 16.
    expect(job.reserved).toMatchObject({ [R('alloy-plates')]: 31, [R('carbon-composite')]: 16 });
    expect(s.credits).toBe(before.credits - 3500);
    expect(storageUsed(s.colonies[0]!)).toBe(storageUsed(before.colonies[0]!));
    const back = must(content, s, { type: 'CancelYardJob', building: yard, job: job.id });
    expect(back.credits).toBe(before.credits);
    expect(back.colonies[0]!.storage).toEqual(before.colonies[0]!.storage);
    expect(back.industry.vouchers).toEqual(before.industry.vouchers);
    expect(applyCommand(content, back, cmd({ type: 'CancelYardJob', building: yard, job: job.id }))).toMatchObject({ ok: false, code: 'unknown-job' });
    // Three jobs fill the queue.
    let full = back;
    for (let i = 0; i < 3; i++) full = must(content, full, { type: 'QueueHull', building: yard, plan: 'plan.hull.union.mole' });
    expect(buildQuote(content, full, full.colonies[0]!, yard, 'plan.hull.union.mole')!.blocker).toBe('The queue is full (3 jobs)');
  });

  it('works only while powered, in active time and in the closed-game allowance, and survives a save mid-build', () => {
    let s = must(content, yardColony(), { type: 'QueueHull', building: building(yardColony(), YARD), plan: 'plan.hull.union.mole' });
    const yard = building(s, YARD);
    s = steps(content, s, HOLD, 30 * SECOND);
    const job = (x: GameState) => x.colonies[0]!.buildings.find((b) => b.id === yard)!.yard!.jobs[0];
    expect(job(s)!.progress).toBe(30 * SECOND);
    // A save mid-build comes back exactly.
    const d = decodeSave(encodeSave(s, 3, 1_000_000), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state).toEqual(s);
    // Closed for 10 minutes: the yard finishes its two minutes offline (solar power works offline); delivery waits for active play.
    const off = applyOffline(content, { ...s, wallClockMs: 1_000_000 }, 1_000_000 + 10 * 60_000).state;
    expect(job(off)!.progress).toBe(jobTicks(content, job(off)!));
    expect(off.hangar.some((sh) => sh.hullId === 'hull.union.mole')).toBe(false);
    const events: GameEvent[] = [];
    const on = steps(content, off, HOLD, 1, events);
    expect(events.some((e) => e.type === 'HullManufactured')).toBe(true);
    expect(on.hangar.some((sh) => sh.hullId === 'hull.union.mole')).toBe(true);
    // Unpowered (solar arrays gone): no progress.
    const dark = { ...s, colonies: [{ ...s.colonies[0]!, buildings: s.colonies[0]!.buildings.filter((b) => b.def !== 'building.power.solar-array') }] };
    expect(job(steps(content, dark, HOLD, 60))!.progress).toBe(job(dark)!.progress);
  });

  it('holds a finished hull while every berth is full and parks it as soon as one is free: never lost', () => {
    let s = must(content, yardColony(), { type: 'QueueHull', building: building(yardColony(), YARD), plan: 'plan.hull.union.mole' });
    for (let i = 0; i < 5; i++) s = parkHull(content, s, 'hull.union.burro', 170_000, STATION).state;
    s = steps(content, s, HOLD, 2 * 60 * SECOND + 30);
    expect(s.hangar.some((sh) => sh.hullId === 'hull.union.mole')).toBe(false);
    expect(s.colonies[0]!.buildings.find((b) => b.def === YARD)!.yard!.jobs).toHaveLength(1);
    s = { ...s, hangar: s.hangar.slice(1) };
    s = steps(content, s, HOLD, 1);
    expect(s.hangar.some((sh) => sh.hullId === 'hull.union.mole')).toBe(true);
  });

  it("restores a damaged ship parked at the yard's station at 40% of its class bill (60% for a rare hull), in half the time; it stays put meanwhile", () => {
    let s = yardColony();
    s = parkHull(content, s, 'hull.ragline.jackal', 80_000, STATION).state;
    s = parkHull(content, s, 'hull.union.mule', 60_000, STATION).state;
    const jackal = s.hangar.find((sh) => sh.hullId === 'hull.ragline.jackal')!;
    const mule = s.hangar.find((sh) => sh.hullId === 'hull.union.mule')!;
    const yard = building(s, YARD);
    const common = restoreQuote(content, s, s.colonies[0]!, yard, mule.id)!;
    const rare = restoreQuote(content, s, s.colonies[0]!, yard, jackal.id)!;
    expect(common.lines.find((l) => l.resource === R('alloy-plates'))!.need).toBe(18);
    expect(rare.lines.find((l) => l.resource === R('alloy-plates'))!.need).toBe(27);
    expect(common).toMatchObject({ credits: 1400, seconds: 60, blocker: null });
    const sound = parkHull(content, s, 'hull.union.mole', 190_000, STATION);
    expect(restoreQuote(content, sound.state, s.colonies[0]!, yard, sound.ship)!.blocker).toMatch(/is sound/);
    s = must(content, s, { type: 'QueueRestore', building: yard, ship: mule.id });
    expect(inYard(s, mule.id)).toBe(true);
    const docked = must(content, must(content, { ...s, ship: { ...s.ship, x: 0, y: -40, vx: 0, vy: 0 } }, { type: 'Dock', station: STATION }), { type: 'SkipDocking' });
    expect(inYard(docked, mule.id)).toBe(true);
    expect(applyCommand(content, docked, cmd({ type: 'SwitchShip', ship: mule.id }))).toMatchObject({ ok: false, code: 'in-yard' });
    expect(applyCommand(content, docked, cmd({ type: 'SellShip', ship: mule.id }))).toMatchObject({ ok: false, code: 'in-yard' });
    expect(applyCommand(content, s, cmd({ type: 'QueueRestore', building: yard, ship: mule.id }))).toMatchObject({ ok: false, detail: 'Your Mule is already in the yard' });
    const events: GameEvent[] = [];
    s = steps(content, s, HOLD, 60 * SECOND + 1, events);
    expect(events).toContainEqual(expect.objectContaining({ type: 'HullManufactured', kind: 'restore', ship: mule.id }));
    expect(s.hangar.find((sh) => sh.id === mule.id)!.hull).toBe(content.hulls.get('hull.union.mule')!.base.hull * 1000);
    expect(s.flags[`restored.${mule.id}`]).toBe(true);
    expect(s.industry.restored).toBe(1);
  });

  it('refuses saves whose yard does not add up', () => {
    const s = must(content, yardColony(), { type: 'QueueHull', building: building(yardColony(), YARD), plan: 'plan.hull.union.mole' });
    const bad = (patch: (x: GameState) => GameState): ReturnType<typeof decodeSave> => decodeSave(encodeSave(patch(s), 3, 1), content);
    const jobOf = (x: GameState) => x.colonies[0]!.buildings.find((b) => b.def === YARD)!.yard!.jobs[0]!;
    const withJob = (x: GameState, j: ReturnType<typeof jobOf>): GameState => ({ ...x, colonies: [{ ...x.colonies[0]!, buildings: x.colonies[0]!.buildings.map((b) => (b.def === YARD ? { ...b, yard: { jobs: [j] } } : b)) }] });
    expect(bad((x) => withJob(x, { ...jobOf(x), plan: 'plan.hull.ragline.jackal' }))).toMatchObject({ ok: false, detail: 'a build job names the wrong plan' });
    expect(bad((x) => withJob(x, { ...jobOf(x), progress: 999_999 }))).toMatchObject({ ok: false, detail: 'a shipyard job is past done' });
    expect(bad((x) => ({ ...x, industry: { ...x.industry, nextJob: 1 } }))).toMatchObject({ ok: false, detail: 'shipyard job ids are inconsistent' });
  });
});

describe('save schema 18', () => {
  it('a v17 save written by the 2e2a777 build (chapter 4 done, refinery mid-batch, a Burro parked) loads with no expeditions, no yard work, every building without a queue, and plays on', () => {
    const text = readFileSync('tests/fixtures/save-v17-chapter4-done-colony-mid-batch.json', 'utf8').trim();
    const raw = JSON.parse(JSON.parse(text).payload) as { schemaVersion: number; colonies: { buildings: Record<string, unknown>[] }[] };
    expect(raw.schemaVersion).toBe(17);
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(d.detail);
    const s = d.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(s.expeditions).toEqual([]);
    expect(s.industry).toEqual({ nextJob: 1, vouchers: [], vouchersSeen: [], built: 0, restored: 0 });
    expect(s.colonies[0]!.buildings).toEqual(raw.colonies[0]!.buildings.map((b) => ({ ...b, yard: null })));
    expect(s.flags['shipyard.authorization']).toBe(true);
    expect(s.hangar.map((sh) => sh.hullId)).toEqual(['hull.union.burro']);
    // The refinery finishes its batch and the game goes on.
    const events: GameEvent[] = [];
    let t = s;
    for (let i = 0; i < 60; i++) {
      const out = stepWorld(content, t, HOLD);
      t = out.state;
      events.push(...out.events);
    }
    expect(events.some((e) => e.type === 'BatchFinished')).toBe(true);
    assertInvariants(content, t);
  });
});
