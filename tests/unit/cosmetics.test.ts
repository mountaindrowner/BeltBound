import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content, CosmeticsDef } from '../../src/domain/content-types.ts';
import { standingMonuments } from '../../src/domain/cosmetics.ts';
import { STANDARD_LIVERY, type GameState } from '../../src/domain/state.ts';
import { cmd, rawContent } from '../integration/helpers.ts';
import { atYard, finale, reachableUnlocks, STATION } from './endgame-helpers.ts';

/**
 * Cosmetics (M8-ENDGAME E1a, src/domain/cosmetics.ts; plan §4.5): SetLivery, SetTitle and SetDecal refuse what is
 * locked or unknown; a livery moves with its ship when parked and flown; the standard paint is always there.
 */
const base = bundledContent();
const COSMETICS: CosmeticsDef = {
  liveries: new Map([['livery.ember', { id: 'livery.ember', name: 'Ember', unlockedBy: 'test.ember', swaps: { 'hull-blue': 'ember-red' } }], ['livery.free', { id: 'livery.free', name: 'Free', unlockedBy: null, swaps: {} }]]),
  titles: new Map([['title.industrial', { id: 'title.industrial', name: 'Industrialist', unlockedBy: 'mastery.industrial' }]]),
  decals: new Map([['decal.fleet', { id: 'decal.fleet', name: 'Ensign', sprite: 'decal.fleet', unlockedBy: 'mastery.fleet' }]]),
  monuments: new Map([
    ['monument.b', { id: 'monument.b', name: 'B', sprite: 'm.b', unlockedBy: 'mastery.fleet', slot: 3 }],
    ['monument.a', { id: 'monument.a', name: 'A', sprite: 'm.a', unlockedBy: 'mastery.industrial', slot: 1 }],
  ]),
};
const content: Content = { ...base, cosmetics: COSMETICS };
const exec = (s: GameState, body: Record<string, unknown>) => applyCommand(content, s, cmd(body as never));
/** The finale with its idle Jackal (parked at the Charter Ring) moved to Dock Nine, where the pilot is docked. */
const withJackalHere = (s: GameState): GameState => ({ ...s, hangar: s.hangar.map((sh) => (sh.job === null ? { ...sh, station: STATION } : sh)) });
const unlocked = (s: GameState, ...flags: string[]): GameState => ({ ...s, flags: { ...s.flags, ...Object.fromEntries(flags.map((f) => [f, true as const])) } });

describe('SetLivery', () => {
  it('refuses a locked or unknown livery, an unknown ship, a ship parked elsewhere, and while undocked', () => {
    const s = finale(content);
    const flown = s.activeShipId;
    expect(exec(s, { type: 'SetLivery', ship: flown, livery: 'livery.ember' })).toMatchObject({ ok: false, code: 'livery-locked' });
    expect(exec(s, { type: 'SetLivery', ship: flown, livery: 'livery.nothing' })).toMatchObject({ ok: false, code: 'unknown-livery' });
    expect(exec(s, { type: 'SetLivery', ship: flown, livery: 42 })).toMatchObject({ ok: false, code: 'unknown-livery' });
    expect(exec(s, { type: 'SetLivery', ship: 'ship.instance.99', livery: 'livery.free' })).toMatchObject({ ok: false, code: 'unknown-ship' });
    const away = { ...s, hangar: s.hangar.map((sh, i) => (i === 1 ? { ...sh, station: 'station.kepler.ore-crown' } : sh)) };
    expect(exec(away, { type: 'SetLivery', ship: s.hangar[1]!.id, livery: 'livery.free' })).toMatchObject({ ok: false, code: 'elsewhere' });
    expect(exec(atYard(content), { type: 'SetLivery', ship: flown, livery: 'livery.free' })).toMatchObject({ ok: false, code: 'not-docked' });
    // Nothing changed on any refusal.
    expect(s.livery).toBe(STANDARD_LIVERY);
  });

  it('paints the flown ship or one parked here; the same paint again says nothing; the standard paint needs no unlock', () => {
    const s = unlocked(withJackalHere(finale(content)), 'test.ember');
    const r = exec(s, { type: 'SetLivery', ship: s.activeShipId, livery: 'livery.ember' });
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.state.livery).toBe('livery.ember');
    expect(r.value.events).toContainEqual({ type: 'LiverySet', ship: s.activeShipId, livery: 'livery.ember' });
    const again = exec(r.value.state, { type: 'SetLivery', ship: s.activeShipId, livery: 'livery.ember' });
    if (!again.ok) throw new Error(again.detail);
    expect(again.value.events.some((e) => e.type === 'LiverySet')).toBe(false);
    const parked = s.hangar.find((sh) => sh.station === STATION)!;
    const p = exec(s, { type: 'SetLivery', ship: parked.id, livery: 'livery.free' });
    if (!p.ok) throw new Error(p.detail);
    expect(p.value.state.hangar.find((sh) => sh.id === parked.id)!.livery).toBe('livery.free');
    expect(p.value.state.livery).toBe(STANDARD_LIVERY);
    // With no cosmetics content at all, the standard paint is still valid.
    expect(applyCommand(base, s, cmd({ type: 'SetLivery', ship: s.activeShipId, livery: STANDARD_LIVERY } as never)).ok).toBe(true);
  });

  it('the livery moves with the ship: parked on a switch, worn again when flown', () => {
    const s0 = unlocked(withJackalHere(finale(content)), 'test.ember');
    const painted = exec(s0, { type: 'SetLivery', ship: s0.activeShipId, livery: 'livery.ember' });
    if (!painted.ok) throw new Error(painted.detail);
    const first = s0.activeShipId;
    const other = s0.hangar.find((sh) => sh.station === STATION && sh.job === null)!;
    const sw = exec(painted.value.state, { type: 'SwitchShip', ship: other.id });
    if (!sw.ok) throw new Error(sw.detail);
    expect(sw.value.state.livery).toBe(other.livery);
    expect(sw.value.state.hangar.find((sh) => sh.id === first)!.livery).toBe('livery.ember');
    const back = exec(sw.value.state, { type: 'SwitchShip', ship: first });
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state.livery).toBe('livery.ember');
  });
});

describe('SetTitle and SetDecal', () => {
  it('refuse what is locked or unknown, set what is earned, and clear with null', () => {
    const s = finale(content);
    expect(exec(s, { type: 'SetTitle', title: 'title.industrial' })).toMatchObject({ ok: false, code: 'title-locked' });
    expect(exec(s, { type: 'SetTitle', title: 'title.nothing' })).toMatchObject({ ok: false, code: 'unknown-title' });
    expect(exec(s, { type: 'SetTitle', title: 3 })).toMatchObject({ ok: false, code: 'unknown-title' });
    expect(exec(s, { type: 'SetDecal', decal: 'decal.fleet' })).toMatchObject({ ok: false, code: 'decal-locked' });
    expect(exec(s, { type: 'SetDecal', decal: 'decal.nothing' })).toMatchObject({ ok: false, code: 'unknown-decal' });
    const earned = unlocked(s, 'mastery.industrial', 'mastery.fleet');
    const t = exec(earned, { type: 'SetTitle', title: 'title.industrial' });
    if (!t.ok) throw new Error(t.detail);
    expect(t.value.state.pilot).toMatchObject({ name: s.pilot.name, title: 'title.industrial', decal: null });
    expect(t.value.events).toContainEqual({ type: 'TitleSet', title: 'title.industrial' });
    const d = exec(t.value.state, { type: 'SetDecal', decal: 'decal.fleet' });
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state.pilot.decal).toBe('decal.fleet');
    expect(d.value.events).toContainEqual({ type: 'DecalSet', decal: 'decal.fleet' });
    const cleared = exec(d.value.state, { type: 'SetTitle', title: null });
    if (!cleared.ok) throw new Error(cleared.detail);
    expect(cleared.value.state.pilot.title).toBeNull();
    // Renaming the pilot keeps the title and decal.
    const renamed = exec(d.value.state, { type: 'SetPilot', name: 'Rook', portrait: s.pilot.portrait });
    if (!renamed.ok) throw new Error(renamed.detail);
    expect(renamed.value.state.pilot).toMatchObject({ name: 'Rook', title: 'title.industrial', decal: 'decal.fleet' });
  });

  it('monuments stand by slot as their goals are met', () => {
    const s = finale(content);
    expect(standingMonuments(content, s)).toEqual([]);
    expect(standingMonuments(content, unlocked(s, 'mastery.fleet', 'mastery.industrial'))).toEqual(['monument.a', 'monument.b']);
  });
});

describe('content/cosmetics.json', () => {
  it('the shipped file is valid and every unlock in it is a flag a mission sets; bad entries are refused by the loader', () => {
    // Whatever ships must be reachable: a flag a mission sets, a mastery goal's own flag (src/domain/mastery.ts), or one
    // of ticket B1's three side quests' flags while B1's mission is not in content yet (it sets them when it lands).
    const set = reachableUnlocks(base);
    for (const group of [base.cosmetics.liveries, base.cosmetics.titles, base.cosmetics.decals, base.cosmetics.monuments]) for (const e of group.values()) if (e.unlockedBy !== null) expect(set.has(e.unlockedBy), e.id).toBe(true);
    const bad = (cosmetics: unknown): boolean => {
      try {
        loadContent({ ...rawContent(), cosmetics });
        return false;
      } catch {
        return true;
      }
    };
    const livery = { id: 'livery.ember', name: 'Ember', unlockedBy: 'mastery.fleet', swaps: { 'hull-blue': 'ember-red' } };
    const monument = { id: 'monument.a', name: 'A', sprite: 'm.a', unlockedBy: 'mastery.fleet', slot: 0 };
    expect(bad({ liveries: [livery], monuments: [monument] })).toBe(false);
    expect(bad({ liveries: [{ ...livery, id: 'ember' }] })).toBe(true);
    expect(bad({ liveries: [livery, livery] })).toBe(true);
    expect(bad({ liveries: [{ id: 'livery.standard', name: 'Standard', unlockedBy: 'x', swaps: {} }] })).toBe(true); // the standard paint has no lock
    expect(bad({ titles: [{ id: 'title.x', name: 'X', unlockedBy: null }] })).toBe(true);
    expect(bad({ monuments: [monument, { ...monument, id: 'monument.b' }] })).toBe(true); // two in one slot
    expect(bad({ monuments: [{ ...monument, slot: 6 }] })).toBe(true);
    expect(bad({ decals: [{ id: 'decal.x', name: 'X', unlockedBy: 'f' }] })).toBe(true); // no sprite
  });
});
