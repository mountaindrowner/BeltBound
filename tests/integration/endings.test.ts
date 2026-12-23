import { describe, expect, it } from 'vitest';
import { finaleOpensOn, finaleReplayAvailable, finaleView, retrospectiveLines } from '../../src/application/finale.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { bundledFinale } from '../../src/content/finale.ts';
import { bandsIn } from '../../src/domain/bands.ts';
import { applyCommand, FUEL_CELL } from '../../src/domain/commands.ts';
import { buyMarkupPermille, contractPayPermille, encounterWeightPermille, endingOf, raidIntervalPermille } from '../../src/domain/endings.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { tradeBuyQuote } from '../../src/domain/trade.ts';
import { enterSector, gateOpen, gateRoute, visibleContacts } from '../../src/domain/world.ts';
import { assertInvariants, cmd, flyTo, must, openWorld, steps } from './helpers.ts';

/**
 * The endings (docs/design/campaign-ch7-8-2026-12.md §2.6 and §4.2; M8-CAMPAIGN T6b), played through 8.3 with real
 * commands: the council heard (Zekk sends it from his chair at the Charter Ring; here the transmission is applied as
 * his choice's effect, and whole-story.test.ts talks to him), the decision taken with Archivist-7 at the Heart under each pledge, home to Dock Nine,
 * the finale. Each ending sets exactly one `ending.*` flag; none closes a gate, station, plan or mission; the Heart
 * Chamber stays reachable; the modifiers (src/domain/endings.ts, tested rule by rule in tests/unit/endings.test.ts)
 * apply to the played save; the finale opens with the words pass's sentence for that ending.
 */

const content = bundledContent();
const finale = bundledFinale(content);
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const SECOND = 30;
const FUTURE_M = 'mission.ch8.future-of-the-reach';
const HEART = 'sector.terminus.heart-chamber';
const BROKEN = 'sector.terminus.broken-gate';
const DOCK_NINE = 'sector.anchor.dock-nine';
const ENDINGS = ['open', 'license', 'seal'] as const;
type Ending = (typeof ENDINGS)[number];
const PLEDGES = ['union', 'helix', 'red-wake', 'charter'] as const;
const PLEDGE_FACTION: Record<(typeof PLEDGES)[number], string> = { union: 'faction.belt-union', helix: 'faction.helix-consortium', 'red-wake': 'faction.red-wake', charter: 'faction.freeport-compact' };

const sector = (id: string) => content.sectors.get(id)!;
const contactIn = (sec: string, id: string) => sector(sec).contacts.find((c) => c.id === id)!;
const archivist = contactIn(HEART, 'contact.archivist-7-heart');

const calm = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, nextSpawnTick: null } });
function at(s: GameState, x: number, y: number): GameState {
  return steps(content, calm({ ...s, ship: { ...s.ship, x, y, vx: 0, vy: 0, throttle: 0 } }), HOLD, 1);
}
function leave(s: GameState): GameState {
  return s.dockedAt === null ? s : must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
}
function through(s: GameState, gateId: string): GameState {
  const g = sector(s.sectorId).gates.find((x) => x.id === gateId)!;
  return calm(must(content, at(leave(s), g.x, g.y), { type: 'Jump', gate: g.id }));
}
function go(s: GameState, to: string): GameState {
  let t = s;
  for (const g of gateRoute(content, t.sectorId, to)!) t = through(t, g);
  return t;
}
function say(s: GameState, choice: string): GameState {
  return must(content, s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice });
}
function talk(s: GameState, contact: { id: string; x: number; y: number; talkRadius: number }, answers: readonly string[]): GameState {
  let t = leave(s);
  if (Math.hypot(t.ship.x - contact.x, t.ship.y - contact.y) > 600) t = at(t, contact.x - 250, contact.y + 60);
  t = flyTo(content, calm(t), contact.x, contact.y, contact.talkRadius - 30);
  t = must(content, t, { type: 'Talk', contact: contact.id });
  for (const a of answers) t = say(t, a);
  return t;
}
function readComms(state: GameState): GameState {
  let s = state;
  while (s.comms.length > 0) {
    s = must(content, s, { type: 'OpenComms' });
    while (s.dialogue !== null) s = say(s, content.dialogues.get(s.dialogue.id)!.nodes[s.dialogue.node]!.choices[0]!.id);
  }
  return s;
}
const stageOf = (s: GameState): string | undefined => content.missions.get(FUTURE_M)!.stages[s.missions.active[FUTURE_M]?.stage ?? -1]?.id;

/**
 * A pilot who has just closed 8.2: everything before it complete with its rewards' flags and plans, every flag its
 * stages set (the hunt route, 7.3's truce and the given pledge), at rest in the Heart Chamber by its gate, 8.3 begun.
 */
function heartDone(pledge: (typeof PLEDGES)[number] = 'union'): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const home = sector(DOCK_NINE).claimSites[0]!;
  s = flyTo(content, s, home.x, home.y, home.manageRadius - 25);
  s = must(content, s, { type: 'Claim', site: home.id });
  const before = [...content.missions.values()].filter((m) => m.chapter <= 7 || m.id === 'mission.ch8.broken-gate' || m.id === 'mission.ch8.heart-chamber').map((m) => m.id);
  const flags: Record<string, true> = {};
  for (const id of before) {
    const m = content.missions.get(id)!;
    // Chapter 7's routes are the manual flags below (the given pledge, 7.3's truce); chapter 8's the first (the rent, the hunt).
    const effects = [...m.rewards, ...m.stages.flatMap((st) => [...st.effects, ...(m.chapter === 8 ? (st.routes[0]?.effects ?? []) : [])])];
    for (const e of effects) {
      if (e.type === 'flag') flags[e.key] = true;
      if (e.type === 'blueprint') flags[`blueprint.${e.plan}`] = true;
    }
  }
  for (const f of ['unlock.terminus', `pledge.${pledge}`, 'siege.by-truce', 'affinity.opened', 'archive.authenticated', 'relay.rented', 'gate.beacons-lit']) flags[f] = true;
  s = { ...s, credits: 40_000, flags: { ...s.flags, ...flags }, missions: { active: {}, completed: before, pinned: null } };
  const gate = sector(HEART).gates[0]!;
  s = enterSector(content, { ...s, cargo: { [FUEL_CELL]: 10 } }, HEART, gate.x + 200, gate.y, Math.PI / 2, []);
  return calm(steps(content, calm(s), HOLD, 2));
}

/** The council heard (its transmission as Zekk sends it from his council node; whole-story.test.ts talks to him), then the decision at the Heart. */
function decided(ending: Ending, pledge: (typeof PLEDGES)[number] = 'union', events: GameEvent[] = []): GameState {
  let s = applyEffects(content, heartDone(pledge), [{ type: 'transmission', dialogue: 'dialogue.reach.council' }], events);
  s = readComms(s);
  s = steps(content, calm(s), HOLD, 2);
  s = talk(s, archivist, ['pip', ending]);
  const r = applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice: 'ok' }));
  if (!r.ok) throw new Error(r.detail);
  events.push(...r.value.events);
  return steps(content, calm(r.value.state), HOLD, 2, events);
}

/** Home: Dock Nine docked, 8.3 complete, the finale's events. */
function home(s0: GameState, events: GameEvent[]): GameState {
  let s = readComms(go(s0, DOCK_NINE));
  const st = sector(DOCK_NINE).stations[0]!;
  s = flyTo(content, at(leave(s), st.x, st.y + st.collisionRadius + 120), st.x, st.y, st.dockRadius - 40);
  const r = applyCommand(content, s, cmd({ type: 'Dock', station: st.id }));
  if (!r.ok) throw new Error(r.detail);
  events.push(...r.value.events);
  const skip = applyCommand(content, r.value.state, cmd({ type: 'SkipDocking' }));
  if (!skip.ok) throw new Error(skip.detail);
  events.push(...skip.value.events);
  return steps(content, calm(skip.value.state), HOLD, 2, events);
}

const endingFlags = (s: GameState): string[] => Object.keys(s.flags).filter((k) => k.startsWith('ending.') && s.flags[k] === true);

describe('8.3 The Future of the Reach: the decision', () => {
  it('the council comes first: before it, the Heart offers no ending; after it, all three', () => {
    let s = heartDone();
    expect(stageOf(s)).toBe('council');
    s = talk(s, archivist, ['pip']);
    expect(s.dialogue!.node).toBe('choose-union');
    for (const e of ENDINGS) expect(applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: s.dialogue!.id, node: 'choose-union', choice: e })).ok, e).toBe(false);
    // "Not yet" is always there.
    expect(content.dialogues.get('dialogue.pip.heart-decision')!.nodes['choose-union']!.choices.map((c) => c.id)).toEqual([...ENDINGS, 'wait']);
  });

  it('each ending sets exactly one ending flag, takes its route, sends its own PIP note; pledges change only whose standing the license raises', { timeout: 60_000 }, () => {
    for (const ending of ENDINGS) {
      const events: GameEvent[] = [];
      const s = decided(ending, 'union', events);
      expect(endingFlags(s), ending).toEqual([`ending.${ending}`]);
      expect(endingOf(s)).toBe(ending);
      expect(s.flags['reach.decided']).toBe(true);
      expect(events).toContainEqual({ type: 'MissionRouteTaken', mission: FUTURE_M, stage: 'decide', route: ending });
      expect(s.comms).toContain(`dialogue.pip.ending-${ending}`);
      expect(stageOf(s)).toBe('return');
      // Back at the Heart, it is decided: one node, nothing to choose again.
      const again = talk(s, archivist, []);
      expect(again.dialogue!.node).toBe('decided');
    }
    for (const pledge of PLEDGES) {
      const s = decided('license', pledge);
      expect(s.dialogue).toBeNull();
      expect(s.reputation[PLEDGE_FACTION[pledge]] ?? 0, pledge).toBe(10);
      for (const other of PLEDGES) if (other !== pledge) expect(s.reputation[PLEDGE_FACTION[other]] ?? 0, `${pledge} / ${other}`).toBe(0);
      expect(endingFlags(decided('open', pledge))).toEqual(['ending.open']);
    }
  });

  it('home to Dock Nine: Mara waits, 8.3 completes, the same rewards in every ending, the finale opens with that ending\'s words', { timeout: 90_000 }, () => {
    for (const ending of ENDINGS) {
      const decidedState = decided(ending);
      expect(visibleContacts(sector(DOCK_NINE), decidedState).map((c) => c.id)).toContain('contact.mara-homecoming');
      const events: GameEvent[] = [];
      const credits = decidedState.credits;
      const s = home(decidedState, events);
      expect(events).toContainEqual({ type: 'MissionCompleted', mission: FUTURE_M });
      expect(finaleOpensOn(events)).toBe(true);
      expect(finaleReplayAvailable(s)).toBe(true);
      for (const f of ['blueprint.plan.hull.union.worldbreaker', 'blueprint.plan.hull.meridian.meridian-one', 'charter.endgame']) expect(s.flags[f], `${ending} ${f}`).toBe(true);
      expect(s.credits).toBeGreaterThanOrEqual(credits + 20_000 - 1000);
      const view = finaleView(content, finale, s);
      expect(view.ending).toBe(finale.endings[ending]);
      expect(view.title).toBe(content.missions.get(FUTURE_M)!.title);
      // The retrospective hears the ending's own line, the Heart's route, the war's end and the affinity.
      const lines = retrospectiveLines(finale, s).map((l) => l.slot);
      for (const slot of ['opening', 'war', 'war-end', 'heart', 'affinity', 'ending', 'closing']) expect(lines, `${ending} ${slot}`).toContain(slot);
      const endingLine = retrospectiveLines(finale, s).find((l) => l.slot === 'ending')!;
      expect(finale.retrospective.find((l) => l.id === endingLine.id)!.requires).toContain(`ending.${ending}`);
      const back = decodeSave(encodeSave(s, 9, 1_800_000_000_000), content);
      if (!back.ok) throw new Error(back.detail);
      expect(back.value.state).toEqual(s);
      assertInvariants(content, s);
    }
  });
});

describe('after the ending: nothing closes, the Heart stays open, the Reach changes', () => {
  const before = heartDone();
  const after = Object.fromEntries(ENDINGS.map((e) => [e, decided(e)])) as Record<Ending, GameState>;

  it('no flag is taken away and no gate closes; every contact stays (none leaves with an ending); no mission requires the lack of one', () => {
    for (const e of ENDINGS) {
      const s = after[e];
      for (const [k, v] of Object.entries(before.flags)) if (v === true) expect(s.flags[k], `${e}: ${k}`).toBe(true);
      for (const sec of content.sectors.values()) for (const g of sec.gates) if (gateOpen(g, before.flags)) expect(gateOpen(g, s.flags), `${e}: ${g.id}`).toBe(true);
    }
    for (const sec of content.sectors.values()) for (const c of sec.contacts) expect(c.leavesWith?.startsWith('ending.') ?? false, c.id).toBe(false);
    for (const m of content.missions.values()) expect(JSON.stringify(m.requires), m.id).not.toMatch(/ending\./);
  });

  it('the Heart Chamber stays reachable in every ending: the ring\'s gate opens, the jump works, the core is still there', { timeout: 60_000 }, () => {
    for (const e of ENDINGS) {
      let s = go(after[e], BROKEN);
      s = through(s, 'gate.broken.heart');
      expect(s.sectorId, e).toBe(HEART);
      expect(sector(HEART).landmarks.map((l) => l.id)).toContain('landmark.heart.core');
    }
  });

  it('the modifiers apply to the played save: open prices, licensed contracts and checkpoints, sealed arcs and quieter raids', () => {
    const dock = sector(DOCK_NINE).stations[0]!;
    // The dearest good Dock Nine has ten of, so a 40-permille difference shows in whole credits.
    const stocked = Object.keys(before.markets[dock.id]!.stock).filter((r) => (before.markets[dock.id]!.stock[r] ?? 0) >= 10);
    const quote = (s: GameState, r: string): number => tradeBuyQuote(content, s, dock, r, 10).total;
    const resource: string = stocked.sort((a, b) => quote(before, b) - quote(before, a))[0]!;
    const price = (s: GameState): number => quote(s, resource);
    expect(price(after.open)).toBeLessThan(price(before));
    expect(price(after.license)).toBe(price(before));
    expect(price(after.seal)).toBe(price(before));
    expect(buyMarkupPermille(after.open)).toBe(1080);
    expect(contractPayPermille(after.license)).toBe(1150);
    expect(contractPayPermille(after.open)).toBe(1000);
    // The checkpoint entry is there only in a licensed Reach.
    const checkpoint = content.randomEncounters.encounters.get('encounter.random.coalition-checkpoint')!;
    for (const e of ENDINGS) expect(checkpoint.requires === null || after[e].flags[checkpoint.requires] === true, e).toBe(e === 'license');
    const machine = content.randomEncounters.encounters.get('encounter.random.terminus-machine')!;
    expect(encounterWeightPermille(after.seal, machine)).toBe(500);
    expect(encounterWeightPermille(after.open, machine)).toBe(1000);
    // The Heart's arcs stop once it is sealed; they sweep on otherwise.
    expect(bandsIn(content, HEART, before.flags)).toHaveLength(3);
    expect(bandsIn(content, HEART, after.open.flags)).toHaveLength(3);
    expect(bandsIn(content, HEART, after.license.flags)).toHaveLength(3);
    expect(bandsIn(content, HEART, after.seal.flags)).toHaveLength(0);
    expect(raidIntervalPermille(after.seal, 'system.terminus')).toBe(1500);
    expect(raidIntervalPermille(after.open, 'system.terminus')).toBe(1000);
    // Gatewatch's quiet reading and Farwatch's revised survey are offered only after the seal.
    for (const id of ['contract.template.gatewatch-research', 'contract.template.farwatch-heart-survey']) expect(content.contractTemplates.get(id)?.requires ?? null, id).toBe('ending.seal');
  });

  it('the decision stays where it was made: a second ending flag cannot be set by talking again', { timeout: 30_000 }, () => {
    const s = talk(after.seal, archivist, ['bye']);
    expect(endingFlags(s)).toEqual(['ending.seal']);
    expect(steps(content, calm(s), HOLD, 5 * SECOND).missions.active[FUTURE_M]).toBeDefined();
  });
});
