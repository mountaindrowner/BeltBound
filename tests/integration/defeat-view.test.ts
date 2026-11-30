import { describe, expect, it } from 'vitest';
import { defeatCause, defeatView } from '../../src/application/defeat-view.ts';
import { EventNews, newsDrafts } from '../../src/application/event-news.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { CYCLE } from '../../src/domain/combat.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { flyTo, must, openWorld, steps } from './helpers.ts';

/**
 * "Hull breached" (M6-FEEL-01; owner: "You beat me, and it immediately took me to Dock 9 without telling me a reason
 * why"): the card and the log line say what did it, where you were towed, the fee and the losses, from the domain's own
 * ShipDisabled event. The view changes nothing.
 */
const content = bundledContent();
const sector = content.sectors.get('sector.anchor.dock-nine')!;
const dock = sector.stations[0]!;
const pirate = content.enemies.get('enemy.red-wake.skirmisher')!;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };

function withPirate(): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const home = content.sectors.get(s.sectorId)!.claimSites[0]!;
  s = must(content, flyTo(content, s, home.x, home.y, home.manageRadius - 25), { type: 'Claim', site: home.id });
  s = flyTo(content, s, 520, 260, 20);
  s = { ...s, encounter: { ...s.encounter, nextSpawnTick: s.tick + 1 } };
  const events: GameEvent[] = [];
  s = steps(content, s, HOLD, 2, events);
  expect(events.some((e) => e.type === 'EnemySpawned')).toBe(true);
  return s;
}

/** Fly batch by batch, as the game does, reading the news after each step; stop at the tow. */
function beaten(start: GameState, news: EventNews): { before: GameState; after: GameState; event: Extract<GameEvent, { type: 'ShipDisabled' }>; told: ReturnType<EventNews['read']> } {
  let s = start;
  for (let i = 0; i < 300; i++) {
    const before = s;
    const out = stepWorld(content, s, HOLD);
    s = out.state;
    const told = news.read(s, out.events, false);
    const event = out.events.find((e) => e.type === 'ShipDisabled');
    if (event && event.type === 'ShipDisabled') return { before, after: s, event, told };
  }
  throw new Error('never towed');
}

describe('defeat explained (M6-FEEL-01)', () => {
  it('a pirate breaches the hull: the card names it, the dock, the fee and the cargo lost; the log keeps the same line', () => {
    let s = withPirate();
    s = { ...s, credits: 5000, cargo: { 'resource.ferrite-ore': 25, 'resource.ferrite-plates': 9 }, combat: { ...s.combat, hull: 200, shield: 0 } };
    s = { ...s, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, mode: 'attack', cycle: CYCLE.charge, x: s.ship.x + 60, y: s.ship.y } } };
    const news = new EventNews(content);
    news.read(s, [], false);
    const { after, event, told } = beaten(s, news);
    expect(event).toEqual({ type: 'ShipDisabled', station: dock.id, fee: 300, lost: { 'resource.ferrite-ore': 2 } });
    const item = told.find((n) => n.defeat !== undefined);
    expect(item).toBeDefined();
    const card = item!.defeat!;
    expect(card).toMatchObject({ title: 'Hull breached', cause: `Beaten by ${pirate.name}`, causeKind: 'foe', station: dock.name, fee: 300, feeLine: 'Tow fee 300 Cr', lostLine: 'Lost 2 ferrite ore' });
    expect(card.lost).toEqual([{ resource: 'resource.ferrite-ore', name: 'ferrite ore', units: 2 }]);
    // One line in the log, in the combat category, with every fact in it.
    expect(item!.category).toBe('combat');
    expect(item!.text).toBe(card.log);
    for (const part of ['Hull breached', pirate.name, dock.name, 'Tow fee 300 Cr', 'Lost 2 ferrite ore', 'Workshop']) expect(card.log).toContain(part);
    const drafts = newsDrafts(told);
    expect(drafts).toContainEqual({ category: 'combat', text: card.log });
    // The numbers are the event's: the domain charged exactly that.
    expect(after.credits).toBe(5000 - 300);
  });

  it('broke: no fee, and it says why; nothing raw aboard: nothing lost', () => {
    let s = withPirate();
    s = { ...s, credits: 0, cargo: { 'resource.ferrite-plates': 3 }, combat: { ...s.combat, hull: 100, shield: 0 } };
    s = { ...s, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, mode: 'attack', cycle: CYCLE.charge, x: s.ship.x + 60, y: s.ship.y } } };
    const news = new EventNews(content);
    news.read(s, [], false);
    const { told } = beaten(s, news);
    const card = told.find((n) => n.defeat)!.defeat!;
    expect(card.fee).toBe(0);
    expect(card.feeLine).toMatch(/^No tow fee/);
    expect(card.lostLine).toBe('Cargo kept: nothing lost');
  });

  it('the cause comes from just before the blow: a vent, or nothing known; never a guess from after the tow', () => {
    const base = openWorld(createNewGame(content));
    const withVent = [...content.sectors.values()].find((x) => x.hazards.length > 0)!;
    const vent = withVent.hazards[0]!;
    const inVent: GameState = { ...base, sectorId: withVent.id, ship: { ...base.ship, x: vent.x, y: vent.y }, encounter: { ...base.encounter, enemy: null, wing: [] } };
    expect(defeatCause(content, inVent)).toEqual({ kind: 'vent', name: vent.name });
    const open: GameState = { ...inVent, ship: { ...inVent.ship, x: vent.x + vent.radius * 4, y: vent.y } };
    expect(defeatCause(content, open).kind).not.toBe('vent');
    expect(defeatCause(content, null)).toEqual({ kind: 'unknown' });
    const view = defeatView(content, null, base, { type: 'ShipDisabled', station: dock.id, fee: 12, lost: {} });
    expect(view).toMatchObject({ cause: 'Your hull gave out', causeKind: 'unknown', station: dock.name, feeLine: 'Tow fee 12 Cr' });
    // An unknown station still reads.
    expect(defeatView(content, null, base, { type: 'ShipDisabled', station: 'station.nowhere', fee: 0, lost: {} }).station).toBe('the nearest station');
  });
});
