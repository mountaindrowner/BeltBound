import { describe, expect, it } from 'vitest';
import { panelEffect } from '../../src/application/panel-events.ts';
import type { GameEvent } from '../../src/domain/state.ts';

const sold: GameEvent = { type: 'FleetSold', ship: 'ship.instance.2', station: 'station.anchor.dock-nine', site: null, resource: 'resource.ferrite-ore', units: 30, credits: 600 };
const bought: GameEvent = { type: 'FleetBought', ship: 'ship.instance.2', station: 'station.drift.freeport', resource: 'resource.carbon-ore', units: 30, credits: 500 };
const ended: GameEvent = { type: 'FleetJobEnded', ship: 'ship.instance.2', reason: 'damaged' };
const docked: GameEvent = { type: 'Docked', station: 'station.anchor.dock-nine' };
const undocked: GameEvent = { type: 'Undocked', station: 'station.anchor.dock-nine' };

describe('panel effects of game events', () => {
  it('a fleet trip refreshes the panel but never drops the player\'s touch (the stick held in flight)', () => {
    expect(panelEffect([sold])).toBe('refresh');
    expect(panelEffect([ended])).toBe('refresh');
    expect(panelEffect([sold, ended])).toBe('refresh');
    expect(panelEffect([bought])).toBe('refresh');
  });

  it('docking, undocking and conversations reopen the panel and drop the touch, whatever else happened', () => {
    expect(panelEffect([docked])).toBe('reopen');
    expect(panelEffect([undocked])).toBe('reopen');
    expect(panelEffect([sold, docked])).toBe('reopen');
    expect(panelEffect([{ type: 'DialogueClosed', dialogue: 'dialogue.brrk.first-contact' }, sold])).toBe('reopen');
  });

  it('other events leave the panels alone', () => {
    expect(panelEffect([])).toBe('none');
    expect(panelEffect([{ type: 'Sold', station: 'station.anchor.dock-nine', resource: 'resource.ferrite-ore', units: 3, credits: 30, fee: 0 }])).toBe('none');
  });
});
