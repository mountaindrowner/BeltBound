import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectContracts, selectHangar, selectStandings, selectWorkshop } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { bandOf, changeReputation, KILL_REPUTATION, RESTITUTION_PER_POINT } from '../../src/domain/reputation.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { assertInvariants, cmd, flyTo, must, pastTranslator, steps, openWorld } from './helpers.ts';

const content = bundledContent();
const sector = content.sectors.get('sector.anchor.dock-nine')!;
const dock = sector.stations[0]!;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const UNION = 'faction.belt-union';
const RED = 'faction.red-wake';
const POD = 'module.utility.boarding-pod';

function docked(standing = 0, credits = 30_000): GameState {
  const s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const at = flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20);
  return must(content, must(content, { ...at, credits, reputation: standing === 0 ? {} : { [UNION]: standing } }, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
}

describe('standing bands', () => {
  it('follow the masterplan thresholds and clamp at +-100', () => {
    expect([-100, -60, -59, -25, -24, 0, 24, 25, 59, 60, 100].map(bandOf)).toEqual(['hostile', 'hostile', 'restricted', 'restricted', 'neutral', 'neutral', 'neutral', 'trusted', 'trusted', 'allied', 'allied']);
    const events: GameEvent[] = [];
    let s = openWorld(createNewGame(content));
    s = changeReputation(s, UNION, 20, events);
    expect(events).toEqual([{ type: 'ReputationChanged', faction: UNION, delta: 20, standing: 20 }]);
    s = changeReputation(s, UNION, 200, events);
    expect(s.reputation[UNION]).toBe(100);
    expect(events.at(-1)).toEqual({ type: 'ReputationBandChanged', faction: UNION, from: 'neutral', to: 'allied' });
    expect(events.at(-2)).toEqual({ type: 'ReputationChanged', faction: UNION, delta: 80, standing: 100 });
    const quiet: GameEvent[] = [];
    expect(changeReputation(s, UNION, 5, quiet)).toBe(s);
    expect(quiet).toEqual([]);
  });
});

describe('prices follow the owner of the station', () => {
  it('trusted pays 5% less, restricted 10% more, hostile 25% more: the command charges what the Workshop and Hangar show', () => {
    for (const [standing, permille] of [[0, 1000], [30, 950], [70, 900], [-30, 1100], [-70, 1250]] as const) {
      const s = docked(standing);
      const shown = selectWorkshop(content, s)!.slots.find((x) => x.slot === 'utility-1')!.offers.find((o) => o.module.id === POD)!.price;
      expect(shown).toBe(Math.ceil((1200 * permille) / 1000));
      const r = applyCommand(content, s, cmd({ type: 'BuyModule', module: POD }));
      if (!r.ok) throw new Error(r.detail);
      expect(r.value.state.credits).toBe(s.credits - shown);
      const pipit = selectHangar(content, s)!.forSale.find((f) => f.hull === 'hull.vela.pipit')!;
      const bought = must(content, s, { type: 'BuyHull', hull: 'hull.vela.pipit' });
      expect(bought.credits).toBe(s.credits - pipit.price);
      expect(pipit.price).toBe(Math.ceil((content.hulls.get('hull.vela.pipit')!.price * permille) / 1000));
      expect(selectWorkshop(content, s)!.priceNote === null).toBe(permille === 1000);
    }
  });

  it('repairs are priced the same way, and are always available', () => {
    const base = docked(0);
    const hurt = (s: GameState): GameState => ({ ...s, combat: { ...s.combat, hull: s.combat.hull - 20_000 } });
    const neutral = must(content, hurt(base), { type: 'Repair' });
    const hostile = must(content, hurt(docked(-80)), { type: 'Repair' });
    const perHull = dock.repairPricePerHull;
    expect(base.credits - neutral.credits).toBe(20 * perHull);
    expect(base.credits - hostile.credits).toBe(20 * Math.ceil((perHull * 1250) / 1000));
  });
});

describe('work and amends', () => {
  it('a hostile Union offers no work; restitution brings it back to neutral, priced per point', () => {
    const s = docked(-70, 5000);
    const view = selectContracts(content, s)!;
    expect(view.refusal).toMatch(/will not hire you/);
    expect(view.amends).toBe(46 * RESTITUTION_PER_POINT);
    expect(view.offers.every((o) => o.blocked === view.refusal)).toBe(true);
    expect(applyCommand(content, s, cmd({ type: 'AcceptContract', contract: view.offers[0]!.id }))).toMatchObject({ ok: false, code: 'refused' });
    // Declining still works: the board is not locked.
    expect(applyCommand(content, s, cmd({ type: 'DeclineContract', contract: view.offers[0]!.id })).ok).toBe(true);
    const r = applyCommand(content, s, cmd({ type: 'MakeAmends' }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.state.reputation[UNION]).toBe(-24);
    expect(r.value.state.credits).toBe(5000 - 46 * RESTITUTION_PER_POINT);
    expect(r.value.events).toContainEqual({ type: 'ReputationBandChanged', faction: UNION, from: 'hostile', to: 'neutral' });
    expect(must(content, r.value.state, { type: 'AcceptContract', contract: view.offers[0]!.id }).contracts.accepted).toHaveLength(1);
    expect(applyCommand(content, r.value.state, cmd({ type: 'MakeAmends' }))).toMatchObject({ ok: false, code: 'no-grievance' });
    expect(applyCommand(content, docked(-70, 100), cmd({ type: 'MakeAmends' }))).toMatchObject({ ok: false, code: 'insufficient-credits' });
  });

  it('a trusted pilot sees five jobs on the board instead of four', () => {
    expect(docked(0).contracts.boards[dock.id]!.offers).toHaveLength(4);
    expect(docked(30).contracts.boards[dock.id]!.offers).toHaveLength(5);
  });

  it('jobs raise Union standing through the same events', () => {
    let s = docked(0);
    const offer = s.contracts.boards[dock.id]!.offers.find((c) => c.terms.kind === 'deliver')!;
    if (offer.terms.kind !== 'deliver') throw new Error('expected a delivery');
    s = must(content, s, { type: 'AcceptContract', contract: offer.id });
    s = { ...s, cargo: { [offer.terms.resource]: offer.terms.units } };
    const r = applyCommand(content, s, cmd({ type: 'CompleteContract', contract: offer.id }));
    expect(r.ok && r.value.events).toContainEqual({ type: 'ReputationChanged', faction: UNION, delta: offer.reputation, standing: offer.reputation });
  });
});

describe('raiders remember', () => {
  function pirateDue(reputation: Record<string, number> = {}): GameState {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    // Raids keep coming only once there is a claim to raid, so the pilot claims the rock first.
    const home = content.sectors.get(s.sectorId)!.claimSites[0]!;
    s = must(content, flyTo(content, s, home.x, home.y, home.manageRadius - 25), { type: 'Claim', site: home.id });
    s = flyTo(content, s, 520, 260, 20);
    return { ...s, reputation, encounter: { ...s.encounter, nextSpawnTick: s.tick + 1 } };
  }
  function killIt(s0: GameState): { s: GameState; events: GameEvent[] } {
    let s = steps(content, s0, HOLD, 2);
    const e = s.encounter.enemy!;
    // Nose on it (the Kestrel's gun is a fixed forward mount) and autocannon cycles to fire (M6-COMBAT-01).
    s = { ...s, ship: { ...s.ship, heading: Math.PI / 2 }, target: e.id, combat: { ...s.combat, firing: true }, encounter: { ...s.encounter, enemy: { ...e, x: s.ship.x + 60, y: s.ship.y, hull: 1, shield: 0 } } };
    const events: GameEvent[] = [];
    // Until a shot lands: a shot can miss (the hit roll), so allow a few cycles; the kill is what this is about.
    for (let i = 0; i < 90 && !events.some((x) => x.type === 'EnemyDestroyed'); i++) s = steps(content, s, HOLD, 1, events);
    expect(events.some((x) => x.type === 'EnemyDestroyed')).toBe(true);
    s = steps(content, s, HOLD, 1, events);
    return { s, events };
  }

  it('destroying a pirate costs standing with its faction', () => {
    const { s, events } = killIt(pirateDue());
    expect(s.reputation[RED]).toBe(KILL_REPUTATION);
    expect(events).toContainEqual({ type: 'ReputationChanged', faction: RED, delta: KILL_REPUTATION, standing: KILL_REPUTATION });
  });

  it('hostile with Red Wake: raids come a quarter sooner, with a warning when it happens', () => {
    const threat = sector.threat!;
    const calm = killIt(pirateDue());
    // The kill is scheduled from the tick it happened; the clock has moved on one since.
    expect(calm.s.encounter.nextSpawnTick! - calm.s.tick + 1).toBe(threat.intervalSeconds * 30);
    const hunted = killIt(pirateDue({ [RED]: -59 }));
    expect(hunted.events).toContainEqual({ type: 'ReputationBandChanged', faction: RED, from: 'restricted', to: 'hostile' });
    expect(hunted.s.encounter.nextSpawnTick! - hunted.s.tick + 1).toBe(Math.floor((threat.intervalSeconds * 30 * 3) / 4));
    assertInvariants(content, hunted.s);
  });

  it('the standing sheet lists the local powers and says what each standing does', () => {
    const s = { ...docked(30), reputation: { [UNION]: 30, [RED]: -70, 'faction.klykk-mutual': 5 } };
    const rows = selectStandings(content, s);
    expect(rows.map((r) => r.name)).toEqual(['Belt Union', 'Klykk Mutual', 'Red Wake', 'Scavenger crews']);
    expect(rows[0]).toMatchObject({ bandName: 'Trusted', effects: ['Prices -5% at their stations; one more job on their boards'] });
    // The Red Wake keep the Den in Red Meridian (M8-WORLD-RED), so their prices show too.
    expect(rows[2]!.effects).toEqual(['Prices +25% at their stations; they offer you no work', 'Their raiders hunt you: raids come a quarter sooner']);
    // Klykk Mutual runs the Foundry Exchange in Cinder.
    expect(rows[1]!.effects).toEqual(['Standard prices at their stations']);
  });
});

describe('dialogue and saves', () => {
  it('a dialogue choice changes standing through the same events, once', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    const brrk = sector.contacts[0]!;
    s = flyTo(content, s, brrk.x, brrk.y, brrk.talkRadius - 10);
    s = pastTranslator(content, must(content, s, { type: 'Talk', contact: brrk.id }));
    const r = applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice: 'help-free' }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.state.reputation['faction.klykk-mutual']).toBe(5);
    expect(r.value.events).toContainEqual({ type: 'ReputationChanged', faction: 'faction.klykk-mutual', delta: 5, standing: 5 });
  });

  it('a save naming an unknown faction is refused', () => {
    const s = docked(10);
    expect(decodeSave(encodeSave({ ...s, reputation: { 'faction.nobody': 5 } }, 3, 0), content)).toMatchObject({ ok: false, code: 'unknown-content' });
    const ok = decodeSave(encodeSave(s, 3, 0), content);
    expect(ok.ok && ok.value.state).toEqual(s);
  });
});
