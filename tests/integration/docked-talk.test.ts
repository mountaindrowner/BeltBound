import { describe, expect, it } from 'vitest';
import { counterView, DOCK_WORDS, selectPeople } from '../../src/application/dock-view.ts';
import { selectContracts } from '../../src/application/selectors.ts';
import { stampWordsOf } from '../../src/application/stamp-words.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { ContactDef, DialogueEffect, SectorDef, StationDef } from '../../src/domain/content-types.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { cargoUsed } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { atTheDock, DOCK_TALK_RANGE, enterSector, visibleContacts } from '../../src/domain/world.ts';
import { slipOrder } from '../../src/ui/jobs.ts';
import { assertInvariants, cmd, must, steps } from './helpers.ts';

/**
 * M6-UI-STATION, second half: talking to people from your berth (owner, 2026-12-24), and what the Market's counter, the
 * Jobs board and the People page say. Every price and refusal shown is checked against the command that acts on it.
 */
const content = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;

/** Docked at a station, with these flags set. */
function docked(sector: SectorDef, station: StationDef, flags: GameState['flags'] = {}, over: Partial<GameState> = {}): GameState {
  let s = must(content, createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, flags: { ...s.flags, ...flags } };
  const y = station.y + station.dockRadius - 20;
  if (s.sectorId !== sector.id) s = enterSector(content, s, sector.id, station.x, y, 0, []);
  s = { ...s, ship: { ...s.ship, x: station.x, y, vx: 0, vy: 0 }, encounter: { ...s.encounter, nextSpawnTick: null } };
  s = must(content, must(content, s, { type: 'Dock', station: station.id }), { type: 'SkipDocking' });
  return { ...s, ...over };
}
const about = (c: ContactDef): GameState['flags'] => (c.appearsWith === null ? {} : { [c.appearsWith]: true });
/** Every contact in a sector with a station, with the station closest to them. */
const people = [...content.sectors.values()].flatMap((sector) => {
  if (sector.stations.length === 0) return [];
  return sector.contacts.map((c) => {
    const far = (s: StationDef): number => Math.hypot(s.x - c.x, s.y - c.y);
    const station = [...sector.stations].sort((a, b) => far(a) - far(b))[0]!;
    return { sector, c, station, distance: far(station) };
  });
});
const near = people.filter((p) => p.distance <= DOCK_TALK_RANGE);
const away = people.filter((p) => p.distance > DOCK_TALK_RANGE);

describe('talking from your berth', () => {
  it('there is a clear gap between those at a dock and those a story sends you out to find', () => {
    expect(near.length).toBeGreaterThan(40);
    expect(away.length).toBeGreaterThan(0);
    for (const p of away) expect(p.distance, p.c.id).toBeGreaterThan(DOCK_TALK_RANGE * 2);
  });

  it('everyone at the dock answers there, and you are still docked at the end of it', () => {
    for (const { sector, c, station } of near) {
      let s = docked(sector, station, about(c));
      expect(atTheDock(station, c), c.id).toBe(true);
      s = must(content, s, { type: 'Talk', contact: c.id });
      // Say whatever can be said until they are done (the last open reply leads out of most rooms).
      for (let i = 0; i < 60 && s.dialogue !== null; i++) {
        const open = content.dialogues.get(s.dialogue.id)!.nodes[s.dialogue.node]!.choices;
        const said = [...open].reverse().map((ch) => applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice: ch.id }))).find((r) => r.ok);
        expect(said, `${c.id} at ${s.dialogue.node}: nothing can be said`).toBeDefined();
        s = said!.ok ? said!.value.state : s;
      }
      expect(s.dialogue, c.id).toBeNull();
      expect(s.dockedAt, c.id).toBe(station.id);
      s = steps(content, s, HOLD, 30);
      expect(s.dockedAt, c.id).toBe(station.id);
      assertInvariants(content, s);
    }
  });

  it('someone out in the sector does not, and the refusal says what to do', () => {
    for (const { sector, c, station } of away) {
      expect(applyCommand(content, docked(sector, station, about(c)), cmd({ type: 'Talk', contact: c.id })), c.id).toMatchObject({ ok: false, code: 'out-of-range', detail: 'They are not at this dock. Undock and fly to them.' });
    }
  });

  it('in flight you still have to come alongside', () => {
    const { sector, c, station } = near.find((p) => p.distance > p.c.talkRadius + 200)!;
    let s = docked(sector, station, about(c));
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    expect(applyCommand(content, s, cmd({ type: 'Talk', contact: c.id }))).toMatchObject({ ok: false, code: 'out-of-range', detail: 'fly closer to talk' });
  });

  it('whoever has left cannot be called to the dock', () => {
    const { sector, c, station } = near.find((p) => p.c.leavesWith !== null)!;
    expect(applyCommand(content, docked(sector, station, { ...about(c), [c.leavesWith!]: true }), cmd({ type: 'Talk', contact: c.id }))).toMatchObject({ ok: false, code: 'unknown-contact' });
  });

  it('a fight, a run or a siege agreed at the desk waits for you to undock', () => {
    const arms = (e: DialogueEffect): boolean => e.type === 'encounter' || ((e.type === 'evasion' || e.type === 'defence') && e.action === 'arm');
    const armers = near.flatMap((p) => Object.entries(content.dialogues.get(p.c.dialogue)!.nodes).flatMap(([node, n]) => n.choices.filter((ch) => ch.effects.some(arms)).map((ch) => ({ ...p, node, choice: ch.id, needs: Object.fromEntries(ch.requires.flatMap((r) => (r.type === 'flag' ? [[r.key, true as const]] : []))) }))));
    expect(armers.map((a) => a.c.id).sort()).toEqual(['contact.achterberg-convoy', 'contact.inspector-varga', 'contact.oriel-banda']);
    for (const { sector, c, station, node, choice, needs } of armers) {
      let s = must(content, docked(sector, station, { ...about(c), ...needs }, { credits: 20_000 }), { type: 'Talk', contact: c.id });
      // Straight to the reply that arms it (each story's own tests walk the whole conversation).
      s = must(content, { ...s, dialogue: { ...s.dialogue!, node } }, { type: 'ResolveChoice', dialogue: c.dialogue, node, choice });
      const armed = (t: GameState): number => t.encounter.scripted.length + t.scenarios.runs.filter((r) => r.status === 'armed').length + t.scenarios.defences.filter((d) => d.status === 'armed').length;
      expect(armed(s), c.id).toBe(1);
      const events: GameEvent[] = [];
      const waited = steps(content, { ...s, dialogue: null }, HOLD, 600, events);
      expect(waited.dockedAt, c.id).toBe(station.id);
      expect(armed(waited), c.id).toBe(1);
      expect([waited.combat.hull, waited.combat.shield], c.id).toEqual([s.combat.hull, s.combat.shield]);
      expect(events.filter((e) => e.type === 'ScenarioStarted' || e.type === 'WaveLaunched' || e.type === 'ShipDisabled'), c.id).toEqual([]);
      const out = must(content, must(content, waited, { type: 'Undock' }), { type: 'SkipDocking' });
      expect(armed(out), c.id).toBe(1);
      assertInvariants(content, out);
    }
  });
});

describe('the People page', () => {
  it('lists everyone the sector shows, those at the dock first, and only they can be talked to', () => {
    for (const sector of content.sectors.values()) {
      for (const station of sector.stations) {
        const s = docked(sector, station, Object.assign({}, ...sector.contacts.map(about)) as GameState['flags']);
        const view = selectPeople(content, s);
        expect(view.map((p) => p.id).sort()).toEqual(visibleContacts(sector, s).map((c) => c.id).sort());
        const firstAway = view.findIndex((p) => !p.here);
        if (firstAway >= 0) expect(view.slice(firstAway).every((p) => !p.here), station.id).toBe(true);
        for (const p of view) {
          expect(applyCommand(content, s, cmd({ type: 'Talk', contact: p.id })).ok, p.id).toBe(p.here);
          expect(p.name.length, p.id).toBeGreaterThan(0);
          expect(p.name, p.id).not.toContain('·');
        }
      }
    }
  });

  it('puts the person a job wants at the head, with the job’s own words, until it is done', () => {
    const nine = content.sectors.get('sector.anchor.dock-nine')!;
    const s = docked(nine, nine.stations[0]!, about(nine.contacts.find((c) => c.id === 'contact.mara-last-shift')!));
    const head = selectPeople(content, s)[0]!;
    const [mission, progress] = Object.entries(s.missions.active)[0]!;
    const wanted = content.missions.get(mission)!.stages[progress.stage]!.objectives.find((o) => o.kind === 'flag' && o.key === `dialogue.done.${nine.contacts.find((c) => c.id === head.id)!.dialogue}`)!;
    expect(head).toMatchObject({ id: 'contact.brrk-of-seven', here: true, spoken: false, job: wanted.short });
    const done = selectPeople(content, { ...s, flags: { ...s.flags, [`dialogue.done.${content.sectors.get(nine.id)!.contacts.find((c) => c.id === head.id)!.dialogue}`]: true } });
    const after = done.find((p) => p.id === head.id)!;
    expect(after).toMatchObject({ spoken: true, job: null });
    expect(done.indexOf(after)).toBeGreaterThan(0);
  });
});

describe('the Market’s counter', () => {
  const nine = content.sectors.get('sector.anchor.dock-nine')!;
  const dock = nine.stations[0]!;
  const FERRITE = 'resource.ferrite-ore';
  const base = docked(nine, dock, {}, { credits: 900, cargo: { [FERRITE]: 23 } });

  it('the total on the button is what the sale pays and the purchase costs, at every number', () => {
    for (let n = 1; n <= 23; n++) {
      const v = counterView(content, base, 'sell', FERRITE, n)!;
      const after = must(content, base, { type: 'Sell', resource: FERRITE, units: v.units, quoteVersion: base.markets[dock.id]!.version });
      expect(after.credits - base.credits, `sell ${n}`).toBe(v.total);
    }
    const most = counterView(content, base, 'buy', FERRITE, 9999)!;
    for (const n of [1, 5, most.max]) {
      const v = counterView(content, base, 'buy', FERRITE, n)!;
      const after = must(content, base, { type: 'Buy', resource: FERRITE, units: v.units, quoteVersion: base.markets[dock.id]!.version });
      expect(base.credits - after.credits, `buy ${n}`).toBe(v.total);
    }
  });

  it('Fill is the most you can buy: one more is refused, whether it is the hold, the stock or the money that ends it', () => {
    const room = shipStats(content, base).cargoCapacity - cargoUsed(base.cargo);
    const tight: readonly [string, GameState][] = [
      ['the hold', { ...base, credits: 1_000_000 }],
      ['the money', { ...base, credits: 70 }],
      ['the stock', { ...base, credits: 1_000_000, markets: { ...base.markets, [dock.id]: { ...base.markets[dock.id]!, stock: { ...base.markets[dock.id]!.stock, [FERRITE]: 3 } } } }],
    ];
    const tops = tight.map(([why, s]) => {
      const v = counterView(content, s, 'buy', FERRITE, 9999)!;
      expect(v.units, why).toBe(v.max);
      const version = s.markets[dock.id]!.version;
      expect(applyCommand(content, s, cmd({ type: 'Buy', resource: FERRITE, units: v.max, quoteVersion: version })).ok, why).toBe(true);
      expect(applyCommand(content, s, cmd({ type: 'Buy', resource: FERRITE, units: v.max + 1, quoteVersion: version })).ok, why).toBe(false);
      return v.max;
    });
    expect(tops[0]).toBe(room);
    expect(tops[1]).toBeLessThan(room);
    expect(tops[2]).toBe(3);
  });

  it('starts at everything held when you sell and five when you buy, and never leaves 1 to the most', () => {
    expect(counterView(content, base, 'sell', FERRITE, null)).toMatchObject({ units: 23, max: 23, refusal: null });
    expect(counterView(content, base, 'buy', FERRITE, null)).toMatchObject({ units: 5, refusal: null });
    expect(counterView(content, base, 'sell', FERRITE, 0)!.units).toBe(1);
    expect(counterView(content, base, 'sell', FERRITE, 24)!.units).toBe(23);
    expect(counterView(content, { ...base, dockedAt: null }, 'sell', FERRITE, 1)).toBeNull();
  });

  it('says why nothing can be bought, and marks money apart from the rest', () => {
    const full = { ...base, cargo: { [FERRITE]: shipStats(content, base).cargoCapacity } };
    expect(counterView(content, full, 'buy', FERRITE, null)!.refusal).toMatchObject({ label: DOCK_WORDS.holdFull, money: false });
    expect(counterView(content, { ...base, credits: 0 }, 'buy', FERRITE, null)!.refusal).toMatchObject({ label: DOCK_WORDS.noCredits, money: true });
    const out = { ...base, markets: { ...base.markets, [dock.id]: { ...base.markets[dock.id]!, stock: { ...base.markets[dock.id]!.stock, [FERRITE]: 0 } } } };
    expect(counterView(content, out, 'buy', FERRITE, null)!.refusal).toMatchObject({ label: DOCK_WORDS.soldOut, money: false });
    expect(counterView(content, { ...base, cargo: {} }, 'sell', FERRITE, null)!.refusal).not.toBeNull();
  });
});

describe('the Jobs board', () => {
  it('slips keep their place, and a new one hangs where the old one was', () => {
    expect(slipOrder([], ['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
    // Taking c moves it to the head of the domain's list; on the board it stays put.
    expect(slipOrder(['a', 'b', 'c'], ['c', 'a', 'b'])).toEqual(['a', 'b', 'c']);
    expect(slipOrder(['a', 'b', 'c'], ['a', 'c', 'd'])).toEqual(['a', 'd', 'c']);
    expect(slipOrder(['a', 'b', 'c'], ['a', 'c'])).toEqual(['a', 'c']);
    expect(slipOrder(['a'], ['a', 'x', 'y'])).toEqual(['a', 'x', 'y']);
  });

  it('every slip says what sort of work, where and how much, and fills up as you go', () => {
    const kinds = new Set<string>();
    for (const sector of content.sectors.values()) {
      const station = sector.stations[0];
      if (station === undefined) continue;
      const s = docked(sector, station);
      const view = selectContracts(content, s);
      for (const o of view?.offers ?? []) {
        kinds.add(o.kind);
        expect(o.headline.length, o.id).toBeGreaterThan(3);
        expect(o.headline.length, o.id).toBeLessThanOrEqual(44);
        expect(o.place.length, o.id).toBeGreaterThan(0);
        expect(o.resource !== null, o.id).toBe(o.kind === 'deliver');
        expect(o.share, o.id).toBeGreaterThanOrEqual(0);
        expect(o.share, o.id).toBeLessThanOrEqual(1);
        expect(stampWordsOf(o.faction).accept.length, o.id).toBeGreaterThan(0);
      }
    }
    expect([...kinds].sort()).toEqual(['bounty', 'deliver', 'survey']);
    const nine = content.sectors.get('sector.anchor.dock-nine')!;
    const s = docked(nine, nine.stations[0]!);
    const job = selectContracts(content, s)!.offers.find((o) => o.kind === 'deliver')!;
    const units = Number(job.headline.split(' ')[0]);
    const half = selectContracts(content, must(content, { ...s, cargo: { [job.resource!]: units / 2 } }, { type: 'AcceptContract', contract: job.id }))!.accepted[0]!;
    expect(half).toMatchObject({ id: job.id, share: 0.5 });
    expect(half.blocked).not.toBeNull();
  });
});
