import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { selectContracts, selectHud } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { LINK_TICKS } from '../../src/domain/boarding.ts';
import { BOARD_REFRESH_TICKS, MAX_ACCEPTED } from '../../src/domain/contracts.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { ContractTemplateDef } from '../../src/domain/content-types.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { ContractState, GameEvent, GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { aimAtTarget, assertInvariants, cmd, flyTo, must, steps, openWorld } from './helpers.ts';

const content = bundledContent();
const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const UNION = 'faction.belt-union';

function docked(): GameState {
  // Unpinned: with no pinned mission the HUD strip follows the first accepted contract.
  const s = must(content, must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' }), { type: 'PinMission', mission: null });
  return must(content, must(content, flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20), { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
}
const board = (s: GameState): readonly ContractState[] => s.contracts.boards[dock.id]!.offers;
const template = (c: ContractState): ContractTemplateDef => content.contractTemplates.get(c.template)!;
/** A state where the board holds an offer of this kind (boards are deterministic, so walk the serials until one appears). */
function withOffer(kind: ContractState['terms']['kind']): { s: GameState; offer: ContractState } {
  let s = docked();
  for (let i = 0; i < 20; i++) {
    const offer = board(s).find((c) => c.terms.kind === kind);
    if (offer) return { s, offer };
    s = must(content, s, { type: 'DeclineContract', contract: board(s)[0]!.id });
  }
  throw new Error(`no ${kind} offer appeared`);
}

describe('contract board', () => {
  it('appears on first dock with four offers that are the same in every game', () => {
    const a = docked();
    const b = docked();
    expect(board(a)).toHaveLength(4);
    expect(board(a)).toEqual(board(b));
    expect(new Set(board(a).map((c) => c.id)).size).toBe(4);
    assertInvariants(content, a);
  });

  it('every offer follows its template: pay tracks value, surveys only point at uncharted places, bounties at dangerous sectors', () => {
    let s = docked();
    const seen: ContractState[] = [];
    for (let i = 0; i < 30; i++) {
      seen.push(...board(s));
      s = must(content, s, { type: 'DeclineContract', contract: board(s)[0]!.id });
    }
    const kinds = new Set(seen.map((c) => c.terms.kind));
    expect(kinds).toEqual(new Set(['deliver', 'bounty', 'survey']));
    for (const c of seen) {
      const t = template(c);
      if (c.terms.kind === 'deliver' && t.kind === 'deliver') {
        expect(c.terms.units).toBeGreaterThanOrEqual(t.units[0]);
        expect(c.terms.units).toBeLessThanOrEqual(t.units[1]);
        const value = c.terms.units * content.resources.get(c.terms.resource)!.referencePrice;
        // Masterplan: 60 copper (1,080 reference) pays 1,500-1,800.
        expect(c.reward).toBeGreaterThanOrEqual(Math.floor((value * t.payPermille[0]) / 1000) - 10);
        expect(c.reward).toBeLessThanOrEqual(Math.ceil((value * t.payPermille[1]) / 1000) + 10);
      } else if (c.terms.kind === 'bounty') {
        expect(content.sectors.get(c.terms.sector)!.threat).not.toBeNull();
      } else if (c.terms.kind === 'survey') {
        const { sector, landmark } = c.terms;
        expect(content.sectors.get(sector)!.landmarks.some((l) => l.id === landmark)).toBe(true);
      }
    }
    // Never two of the same job on one board.
    const key = (c: ContractState): string => JSON.stringify({ ...c.terms, units: 0, count: 0 });
    expect(new Set(board(s).map(key)).size).toBe(board(s).length);
  });

  it('a quick undock and re-dock cannot reroll the board; ten active minutes away refreshes it', () => {
    const s = docked();
    const before = board(s);
    let t = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    t = steps(content, t, HOLD, 30);
    t = must(content, must(content, t, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    expect(board(t)).toEqual(before);
    let u = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    u = { ...u, tick: u.tick + BOARD_REFRESH_TICKS };
    u = must(content, must(content, u, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    expect(board(u).map((c) => c.id)).not.toEqual(before.map((c) => c.id));
    expect(board(u)).toHaveLength(4);
  });

  it('taking or declining two offers refills the board; at most three accepted', () => {
    let s = docked();
    const first = board(s);
    s = must(content, s, { type: 'AcceptContract', contract: first[0]!.id });
    expect(board(s)).toHaveLength(3);
    expect(s.contracts.accepted.map((c) => c.id)).toEqual([first[0]!.id]);
    s = must(content, s, { type: 'DeclineContract', contract: first[1]!.id });
    expect(board(s)).toHaveLength(4);
    s = must(content, s, { type: 'AcceptContract', contract: board(s)[0]!.id });
    s = must(content, s, { type: 'AcceptContract', contract: board(s)[0]!.id });
    expect(s.contracts.accepted).toHaveLength(MAX_ACCEPTED);
    expect(applyCommand(content, s, cmd({ type: 'AcceptContract', contract: board(s)[0]!.id }))).toMatchObject({ ok: false, code: 'too-many-contracts' });
    expect(selectContracts(content, s)!.offers[0]!.blocked).toBe(`You hold ${MAX_ACCEPTED} contracts already`);
    expect(applyCommand(content, must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' }), cmd({ type: 'AcceptContract', contract: board(s)[0]!.id }))).toMatchObject({ ok: false, code: 'not-docked' });
    expect(applyCommand(content, s, cmd({ type: 'AcceptContract', contract: 'contract.offer.9999' }))).toMatchObject({ ok: false, code: 'unknown-contract' });
    assertInvariants(content, s);
  });
});

describe('completing contracts', () => {
  it('a delivery takes the goods from the hold and pays once, with Union standing', () => {
    const { s: s0, offer } = withOffer('deliver');
    if (offer.terms.kind !== 'deliver') throw new Error('expected a delivery');
    let s = must(content, s0, { type: 'AcceptContract', contract: offer.id });
    const short = applyCommand(content, s, cmd({ type: 'CompleteContract', contract: offer.id }));
    expect(short).toMatchObject({ ok: false, code: 'not-complete' });
    expect(!short.ok && short.detail).toMatch(/^Bring \d+ more /);
    s = { ...s, cargo: { ...s.cargo, [offer.terms.resource]: offer.terms.units + 3 } };
    const credits = s.credits;
    const id = cmd({ type: 'CompleteContract', contract: offer.id });
    const r = applyCommand(content, s, id);
    if (!r.ok) throw new Error(r.detail);
    const done = r.value.state;
    expect(done.credits).toBe(credits + offer.reward);
    expect(done.cargo[offer.terms.resource]).toBe(3);
    expect(done.reputation[UNION]).toBe(template(offer).reputation);
    expect(done.contracts.accepted).toEqual([]);
    expect(r.value.events).toContainEqual({ type: 'ContractCompleted', contract: offer.id, credits: offer.reward, faction: UNION, reputation: template(offer).reputation });
    // Replaying the same command id is a no-op; a fresh one finds nothing to hand in.
    expect(applyCommand(content, done, id)).toMatchObject({ ok: true, value: { duplicate: true } });
    expect(applyCommand(content, done, cmd({ type: 'CompleteContract', contract: offer.id }))).toMatchObject({ ok: false, code: 'unknown-contract' });
    assertInvariants(content, done);
  });

  it('a bounty counts raiders destroyed in its sector only, then pays on hand-in', () => {
    const { s: s0, offer } = withOffer('bounty');
    if (offer.terms.kind !== 'bounty') throw new Error('expected a bounty');
    let s = must(content, s0, { type: 'AcceptContract', contract: offer.id });
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    // A kill somewhere else does not count.
    const elsewhere = { ...s, sectorId: offer.terms.sector === 'sector.anchor.dock-nine' ? 'sector.anchor.hollow-17' : 'sector.anchor.dock-nine' };
    const kill = (x: GameState): GameState => {
      const e = { id: 'enemy.instance.77', def: 'enemy.scavenger.gnat', x: x.ship.x + 100, y: x.ship.y, heading: 0, hull: 1, shield: 0, lastHitTick: 0, mode: 'attack' as const, cycle: 40, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
      // Nose on it and one autocannon cycle to fire (M6-COMBAT-01: a fixed forward gun on a cadence).
      let t: GameState = { ...x, ship: { ...x.ship, heading: Math.PI / 2 }, encounter: { ...x.encounter, enemy: e }, target: e.id, combat: { ...x.combat, firing: true } };
      const events: GameEvent[] = [];
      // The pilot keeps the nose on it as it moves (turning is fully manual, M6-COMBAT-01b).
      // (M7-COMBAT-PROJECTILES: and the time for the shot to get there.)
      for (let i = 0; i < 40 && !events.some((ev) => ev.type === 'EnemyDestroyed'); i++) t = steps(content, t, aimAtTarget(t), 1, events);
      expect(events.some((ev) => ev.type === 'EnemyDestroyed')).toBe(true);
      return t;
    };
    expect(kill(elsewhere).contracts.accepted[0]!.progress).toBe(0);
    let here: GameState = { ...s, sectorId: offer.terms.sector };
    if (offer.terms.sector !== s.sectorId) here = { ...here, asteroids: [] };
    for (let i = 0; i < offer.terms.count; i++) here = kill(here);
    expect(here.contracts.accepted[0]!.progress).toBe(offer.terms.count);
    // One more does not overshoot.
    expect(kill(here).contracts.accepted[0]!.progress).toBe(offer.terms.count);
    expect(selectHud(content, { ...here, sectorId: s.sectorId, asteroids: s.asteroids }).objective).toBe(`Raider bounty: done · hand in at ${dock.name}`);
    let back: GameState = { ...here, sectorId: s.sectorId, asteroids: s.asteroids, encounter: { ...here.encounter, enemy: null } };
    back = must(content, must(content, { ...back, ship: { ...back.ship, x: dock.x, y: dock.y + 40, vx: 0, vy: 0 } }, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    const credits = back.credits;
    back = must(content, back, { type: 'CompleteContract', contract: offer.id });
    expect(back.credits).toBe(credits + offer.reward);
  });

  it('a survey is done once the place is charted', () => {
    const { s: s0, offer } = withOffer('survey');
    if (offer.terms.kind !== 'survey') throw new Error('expected a survey');
    const s = must(content, s0, { type: 'AcceptContract', contract: offer.id });
    expect(applyCommand(content, s, cmd({ type: 'CompleteContract', contract: offer.id }))).toMatchObject({ ok: false, code: 'not-complete' });
    expect(selectHud(content, s).objective).toMatch(/^Survey charting: .* not charted yet$/);
    const charted = { ...s, flags: { ...s.flags, [`seen.${offer.terms.landmark}`]: true as const } };
    const done = must(content, charted, { type: 'CompleteContract', contract: offer.id });
    expect(done.credits).toBe(s.credits + offer.reward);
  });

  it('abandoning costs two standing and frees the slot', () => {
    let s = docked();
    const offer = board(s)[0]!;
    s = must(content, s, { type: 'AcceptContract', contract: offer.id });
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    s = must(content, s, { type: 'AbandonContract', contract: offer.id });
    expect(s.reputation[UNION]).toBe(-2);
    expect(s.contracts.accepted).toEqual([]);
    expect(selectHud(content, s).objective).toBe('');
  });
});

describe('contract saves', () => {
  it('boards and accepted contracts round-trip; tampered contracts are refused', () => {
    let s = docked();
    s = must(content, s, { type: 'AcceptContract', contract: board(s)[0]!.id });
    const d = decodeSave(encodeSave(s, 5, 0), content);
    expect(d.ok && d.value.state).toEqual(s);
    const bad = (mutate: (c: ContractState) => ContractState): GameState => ({ ...s, contracts: { ...s.contracts, accepted: s.contracts.accepted.map(mutate) } });
    expect(decodeSave(encodeSave(bad((c) => ({ ...c, template: 'contract.template.nope' })), 5, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(encodeSave(bad((c) => ({ ...c, terms: { kind: 'deliver', resource: 'resource.unobtainium', units: 5 } })), 5, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(encodeSave(bad((c) => ({ ...c, terms: { kind: 'bounty', sector: 'sector.anchor.dock-nine', count: 1 }, progress: 5 })), 5, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
    const dup = { ...s, contracts: { ...s.contracts, accepted: [...s.contracts.accepted, s.contracts.accepted[0]!] } };
    expect(decodeSave(encodeSave(dup, 5, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
  });

  it('v7 (mid-boarding a disabled skirmisher) migrates and the capture still completes', () => {
    const decoded = decodeSave(readFileSync('tests/fixtures/save-v7-mid-boarding.json', 'utf8').trim(), content);
    if (!decoded.ok) throw new Error(`${decoded.code}: ${decoded.detail}`);
    const s = decoded.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(s.contracts).toEqual({ boards: {}, accepted: [], nextSerial: 1, completed: {} });
    expect(s.boarding).toEqual({ enemy: 'enemy.instance.1', ticks: 60 });
    const events: GameEvent[] = [];
    let t = s;
    for (let i = 0; i < LINK_TICKS - 60; i++) {
      const out = stepWorld(content, t, HOLD);
      t = out.state;
      events.push(...out.events);
    }
    expect(events.find((e) => e.type === 'ShipCaptured')).toMatchObject({ hull: 'hull.ragline.jackal' });
    const home = must(content, must(content, { ...t, ship: { ...t.ship, x: dock.x, y: dock.y + 40, vx: 0, vy: 0 } }, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
    expect(board(home)).toHaveLength(4);
    assertInvariants(content, home);
  });
});
