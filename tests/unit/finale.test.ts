import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FINALE_CARDS, FINALE_MISSION, FINALE_TIMING, finaleClose, finaleFleet, finaleFrame, finaleNext, finaleOpensOn, finaleReplayAvailable, finaleSkip, finaleStats, finaleTick, finaleView, hearMara, lineReadMs, retrospectiveLines, startFinale, type FinalePlayer, type FinaleView } from '../../src/application/finale.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadFinale, RETRO_SLOTS, SLOT_FLAGS, type FinaleContent } from '../../src/content/finale.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { BuildingState, ColonyState, GameEvent, GameState, StoredShip } from '../../src/domain/state.ts';

/**
 * M8-FINALE-UI (docs/design/campaign-ch7-8-2026-12.md §4.3, §5.3 T5): the final scene's numbers, Mara's retrospective
 * by flags, the finale file's checks, and the player (cards, skip, Reduce motion, the replay entry), with the state
 * untouched throughout. The retrospective words here are test content written for these checks; the game's own words
 * arrive with T4 and T6.
 */

const content = bundledContent();

const building = (id: string, def: string, socket: number): BuildingState => ({ id, def, socket, recipe: null, reserved: null, progress: 0, route: null, yard: null });
const stored = (id: string, hullId: string, name: string): StoredShip => ({ id, hullId, name, fit: {}, fitVersion: 0, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 100_000, station: 'station.anchor.dock-nine', job: null });

/** A late save: 8.3 done, three claims (two built on), three ships parked (one a capital), some places charted and the open ending. */
function lateState(): GameState {
  const s = createNewGame(content);
  const colony = (id: string, site: string, buildings: readonly BuildingState[]): ColonyState => ({ id, site, buildings, storage: {}, grants: {}, nextBuilding: buildings.length + 1, drones: [], nextDrone: 1 });
  const otherSites = [...content.sectors.values()].flatMap((x) => x.claimSites.map((c) => c.id)).filter((id) => id !== 'site.anchor.first-claim');
  return {
    ...s,
    credits: 123_456,
    hangar: [stored('ship.2', 'hull.union.mule', 'Old Faithful'), stored('ship.3', 'hull.union.forge-ark', 'Long Promise'), stored('ship.4', 'hull.vela.needle', 'Pin')],
    colonies: [
      colony('colony.1', 'site.anchor.first-claim', [building('b.1', 'building.industry.refinery', 0), building('b.2', 'building.power.solar-array', 1), building('b.3', 'building.storage.depot', 3)]),
      colony('colony.2', otherSites[0]!, [building('b.1', 'building.industry.refinery', 0)]),
      colony('colony.3', otherSites[1]!, []),
    ],
    flags: { ...s.flags, 'deed.first-claim': true, 'seen.landmark.a': true, 'seen.landmark.b': true, 'seen.station.c': true, 'salvaged.landmark.a': true, 'ending.open': true, 'crown.by-hold': true, 'yard.first-kept': true },
    missions: { active: {}, completed: ['mission.ch1.broken-contract', 'mission.ch1.empty-rock', FINALE_MISSION], pinned: null },
  };
}

/** Test words for each slot, written for these checks (not the game's). */
const FIXTURE = {
  firstRock: { site: 'site.anchor.first-claim', pip: { text: 'Test line over the rock.', voice: 'finale.pip-first-rock' } },
  endings: { open: 'Test sentence for the open ending.', license: 'Test sentence for the licence.', seal: 'Test sentence for the seal.' },
  retrospective: [
    { id: 'opening', slot: 'opening', text: 'Opening test line.', voice: 'finale.mara-opening' },
    { id: 'crown-fight', slot: 'crown', requires: ['crown.by-fight'], text: 'Crown by fight.', voice: 'finale.mara-crown-fight' },
    { id: 'crown-hold', slot: 'crown', requires: ['crown.by-hold'], text: 'Crown by hold.', voice: 'finale.mara-crown-hold' },
    { id: 'crown-ceasefire', slot: 'crown', requires: ['crown.by-ceasefire'], text: 'Crown by ceasefire.', voice: 'finale.mara-crown-ceasefire' },
    { id: 'ship-kept-sold', slot: 'first-ship', requires: ['yard.first-kept', 'yard.first-sold'], text: 'First ship kept, another sold.', voice: 'finale.mara-ship-kept-sold' },
    { id: 'ship-kept', slot: 'first-ship', requires: ['yard.first-kept'], text: 'First ship kept.', voice: 'finale.mara-ship-kept' },
    { id: 'ship-sold', slot: 'first-ship', requires: ['yard.first-sold'], text: 'First ship sold.', voice: 'finale.mara-ship-sold' },
    { id: 'glass-calmed', slot: 'glassmother', requires: ['glass.calmed'], text: 'Glassmother calmed.', voice: 'finale.mara-glass-calmed' },
    { id: 'glass-hunted', slot: 'glassmother', requires: ['glass.hunted'], text: 'Glassmother hunted.', voice: 'finale.mara-glass-hunted' },
    { id: 'war-union', slot: 'war', requires: ['pledge.union'], text: 'Union, any way.', voice: 'finale.mara-war-union' },
    { id: 'war-other', slot: 'war', unless: ['pledge.union'], text: 'Another side.', voice: 'finale.mara-war-other' },
    { id: 'end-truce', slot: 'war-end', requires: ['siege.by-truce'], text: 'The line ended by truce.', voice: 'finale.mara-end-truce' },
    { id: 'heart-calmed', slot: 'heart', requires: ['guardian.calmed'], text: 'Calmed.', voice: 'finale.mara-heart-calmed' },
    { id: 'heart-hunted', slot: 'heart', requires: ['guardian.hunted'], text: 'Hunted.', voice: 'finale.mara-heart-hunted' },
    { id: 'affinity-opened', slot: 'affinity', requires: ['affinity.opened'], text: 'The relay read the ship.', voice: 'finale.mara-affinity-opened' },
    { id: 'ending-open', slot: 'ending', requires: ['ending.open'], text: 'Open ending.', voice: 'finale.mara-ending-open' },
    { id: 'ending-license', slot: 'ending', requires: ['ending.license'], text: 'Licence ending.', voice: 'finale.mara-ending-license' },
    { id: 'ending-seal', slot: 'ending', requires: ['ending.seal'], text: 'Seal ending.', voice: 'finale.mara-ending-seal' },
    { id: 'closing', slot: 'closing', text: 'Closing test line.', voice: 'finale.mara-closing' },
  ],
};
const finale: FinaleContent = loadFinale(FIXTURE, content);

const withFlags = (s: GameState, flags: readonly string[]): GameState => ({ ...s, flags: Object.fromEntries(flags.map((f) => [f, true as const])) });
const ids = (s: GameState): string[] => retrospectiveLines(finale, s).map((l) => l.id);

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as Record<string, unknown>)) deepFreeze(v);
  }
  return o;
}
const hash = (s: GameState): string => createHash('sha256').update(JSON.stringify(s)).digest('hex');

describe('finaleStats', () => {
  it('derives every number from a fixture state', () => {
    const stats = finaleStats(content, lateState());
    expect(stats).toMatchObject({ credits: 123_456, ships: 4, capitals: 1, claims: 3, colonies: 2, buildings: 4, missions: 3, charted: 3, ending: 'open' });
    expect(stats.codex).toBeGreaterThanOrEqual(0);
  });

  it('counts codex entries found, not the reading rule, languages or factions', () => {
    const fresh = finaleStats(content, createNewGame(content));
    const s = lateState();
    const creature = [...content.fauna.catalogue.values()][0]!;
    const more = finaleStats(content, { ...s, flags: { ...s.flags, [creature.id]: true } });
    expect(more.codex).toBe(finaleStats(content, s).codex + 1);
    expect(fresh.ending).toBeNull();
    expect(fresh.missions).toBe(0);
  });

  it('puts the flown ship first, then capitals, then the rest in hangar order', () => {
    const fleet = finaleFleet(content, lateState());
    expect(fleet.map((f) => f.name)).toEqual([createNewGame(content).shipName, 'Long Promise', 'Old Faithful', 'Pin']);
    expect(fleet[0]!.flown).toBe(true);
    expect(fleet[1]!.capital).toBe(true);
    for (const f of fleet) expect(f.sprite).toMatch(/\S/);
  });

  it('draws the first rock from its own sprite with the buildings on their sockets, under its sector sky', () => {
    const view = finaleView(content, finale, lateState());
    const site = content.sectors.get('sector.anchor.dock-nine')!.claimSites.find((c) => c.id === 'site.anchor.first-claim')!;
    expect(view.rock!.background).toBe(content.sectors.get('sector.anchor.dock-nine')!.background);
    expect(view.rock!.name).toBe(site.claimedName);
    expect(view.rock!.parts[0]).toEqual({ sprite: site.sprite, x: 0, y: 0 });
    expect(view.rock!.parts.slice(2)).toEqual([
      { sprite: content.buildings.get('building.industry.refinery')!.sprite, x: site.sockets[0]!.x, y: site.sockets[0]!.y },
      { sprite: content.buildings.get('building.power.solar-array')!.sprite, x: site.sockets[1]!.x, y: site.sockets[1]!.y },
      { sprite: content.buildings.get('building.storage.depot')!.sprite, x: site.sockets[3]!.x, y: site.sockets[3]!.y },
    ]);
    expect(view.ending).toBe('Test sentence for the open ending.');
    expect(view.rows.map((r) => r.key)).toEqual(['credits', 'ships', 'claims', 'buildings', 'missions', 'charted', 'codex']);
    expect(view.rows[0]!.value).toBe('123,456 Cr');
  });

  it("leads the numbers with the pilot's title when one is worn (M8-ENDGAME, plan §4.4: a finale watched again after Homecoming)", () => {
    const late = lateState();
    const view = finaleView(content, finale, { ...late, pilot: { ...late.pilot, title: 'title.founder' } });
    expect(view.rows.map((r) => r.key)).toEqual(['title', 'credits', 'ships', 'claims', 'buildings', 'missions', 'charted', 'codex']);
    expect(view.rows[0]).toEqual({ key: 'title', label: 'Title', value: 'Founder' });
  });
});

describe('retrospectiveLines', () => {
  it('picks the first matching line per slot, in slot order, for several flag sets', () => {
    const s = createNewGame(content);
    expect(ids(withFlags(s, []))).toEqual(['opening', 'war-other', 'closing']);
    expect(ids(withFlags(s, ['crown.by-fight', 'yard.first-sold', 'glass.hunted', 'pledge.helix', 'siege.by-fight', 'guardian.hunted', 'ending.seal']))).toEqual(['opening', 'crown-fight', 'ship-sold', 'glass-hunted', 'war-other', 'heart-hunted', 'ending-seal', 'closing']);
    expect(ids(withFlags(s, ['crown.by-ceasefire', 'pledge.union', 'siege.by-truce', 'guardian.calmed', 'affinity.opened', 'ending.license']))).toEqual(['opening', 'crown-ceasefire', 'war-union', 'end-truce', 'heart-calmed', 'affinity-opened', 'ending-license', 'closing']);
    expect(ids(withFlags(s, ['pledge.union', 'siege.by-sabotage', 'guardian.calmed', 'affinity.withheld', 'yard.first-kept']))).toEqual(['opening', 'ship-kept', 'war-union', 'heart-calmed', 'closing']);
    // The more specific line comes first in the file and wins; without its second flag, the general one plays.
    expect(ids(withFlags(s, ['yard.first-kept', 'yard.first-sold']))).toEqual(['opening', 'ship-kept-sold', 'war-other', 'closing']);
  });

  it('gives each line its clip, finale.mara-<line id>', () => {
    for (const l of retrospectiveLines(finale, lateState())) expect(l.voice).toBe(`finale.mara-${l.id}`);
  });

  it('ships the words pass\'s finale (M8-CAMPAIGN T6b): PIP over the rock, a sentence per ending, Mara\'s ten slots', () => {
    const shipped = loadFinale(JSON.parse(readFileSync('content/finale.json', 'utf8')), content);
    expect(shipped.firstRock.pip).toEqual({ text: 'This is where you started. It is still yours.', voice: 'finale.pip-first-asteroid' });
    expect(shipped.endings).toEqual({ open: "You opened the Reach. Everyone reads the Heart's record.", license: 'You put the Heart under a coalition charter.', seal: "You sealed the Heart's control layer and kept every gate open." });
    // 23 lines: one opening and closing, and one line for each flag of every other slot.
    expect(shipped.retrospective).toHaveLength(23);
    for (const slot of RETRO_SLOTS) {
      const lines = shipped.retrospective.filter((l) => l.slot === slot);
      if (slot === 'opening' || slot === 'closing') expect(lines.map((l) => l.requires), slot).toEqual([[]]);
      else expect(lines.map((l) => l.requires).sort(), slot).toEqual(SLOT_FLAGS[slot].map((f) => [f]).sort());
    }
    // A full save hears all ten slots; a save that set none of the flags hears the opening and closing only.
    const full = ['crown.by-hold', 'yard.first-kept', 'glass.calmed', 'pledge.charter', 'siege.by-truce', 'guardian.calmed', 'affinity.opened', 'ending.license'];
    expect(retrospectiveLines(shipped, withFlags(createNewGame(content), full)).map((l) => l.slot)).toEqual([...RETRO_SLOTS]);
    expect(retrospectiveLines(shipped, withFlags(createNewGame(content), [])).map((l) => l.id)).toEqual(['opening', 'closing']);
    const view = finaleView(content, shipped, lateState());
    expect(view.ending).toBe("You opened the Reach. Everyone reads the Heart's record.");
    expect(finaleFrame(startFinale(false), view).card).toBe('rock');
    expect(finaleFrame(finaleSkip(startFinale(false)), view).hearMara).toBe(true);
  });
});

describe('content/finale.json loader', () => {
  const bad = (patch: (f: typeof FIXTURE) => unknown, message: RegExp): void => {
    const copy = structuredClone(FIXTURE);
    expect(() => loadFinale(patch(copy) ?? copy, content)).toThrow(message);
  };

  it('keeps the slots and flags of the plan table, each combined slot split in two (M8-WORDS)', () => {
    expect(RETRO_SLOTS).toEqual(['opening', 'crown', 'first-ship', 'glassmother', 'war', 'war-end', 'heart', 'affinity', 'ending', 'closing']);
    expect(SLOT_FLAGS.war).toEqual(['pledge.union', 'pledge.helix', 'pledge.red-wake', 'pledge.charter']);
    expect(SLOT_FLAGS['war-end']).toEqual(['siege.by-fight', 'siege.by-sabotage', 'siege.by-truce']);
    expect(SLOT_FLAGS.heart).toEqual(['guardian.calmed', 'guardian.hunted']);
    expect(SLOT_FLAGS.affinity).toEqual(['affinity.opened', 'affinity.withheld']);
  });

  it('refuses bad lines', () => {
    bad((f) => void (f.retrospective[1]!.voice = 'finale.mara-other'), /voice must be finale\.mara-crown-fight/);
    bad((f) => void (f.retrospective[1]!.requires = ['glass.calmed']), /crown slot does not read glass\.calmed/);
    bad((f) => void (f.retrospective[1]!.requires = ['crown.by-flight']), /does not read crown\.by-flight/);
    bad((f) => void ((f.retrospective[0] as { requires?: string[] }).requires = ['ending.open']), /opening always plays/);
    bad((f) => void (f.retrospective = f.retrospective.filter((l) => l.slot !== 'closing')), /no closing line/);
    bad((f) => void f.retrospective.push({ ...f.retrospective[0]! }), /line opening twice/);
    bad((f) => void (f.retrospective[0]!.text = 'A dash \u2014 here.'), /no em or en dashes/);
    bad((f) => void (f.retrospective[0]!.text = Array.from({ length: 51 }, () => 'word').join(' ')), /50 words or fewer/);
    bad((f) => void (f.retrospective[0]!.slot = 'epilogue'), /slot/);
    bad((f) => void (f.firstRock.site = 'site.anchor.nowhere'), /unknown claim site/);
    bad((f) => void (f.retrospective[10] = { ...f.retrospective[10]!, requires: ['pledge.union'], unless: ['pledge.union'] } as never), /both required and excluded/);
  });

  it('accepts the shipped file', () => {
    expect(() => loadFinale(JSON.parse(readFileSync('content/finale.json', 'utf8')), content)).not.toThrow();
  });
});

describe('the player', () => {
  const view: FinaleView = finaleView(content, finale, lateState());
  const n = view.retrospective.length;
  const run = (p: FinalePlayer, ms: number, voice: 'none' | 'loading' | 'playing' = 'none', step = 50): FinalePlayer => {
    for (let t = 0; t < ms; t += step) p = finaleTick(p, step, view.retrospective, voice);
    return p;
  };

  it('opens when 8.3 completes, not for any other mission', () => {
    const done = (mission: string): GameEvent => ({ type: 'MissionCompleted', mission });
    expect(finaleOpensOn([done(FINALE_MISSION)])).toBe(true);
    expect(finaleOpensOn([done('mission.ch8.heart-chamber')])).toBe(false);
    expect(finaleOpensOn([])).toBe(false);
  });

  it('plays the cards in order, the first two moving on by themselves, the numbers waiting with Back to the Reach', () => {
    let p = startFinale(false);
    expect(finaleFrame(p, view)).toMatchObject({ card: 'rock', skip: true, focus: 'next', speak: 'finale.pip-first-rock' });
    p = run(p, FINALE_TIMING.cardMs);
    expect(finaleFrame(p, view).card).toBe('fleet');
    p = run(p, FINALE_TIMING.cardMs);
    expect(finaleFrame(p, view)).toMatchObject({ card: 'numbers', skip: false, hearMara: true, focus: 'back', speak: null });
    p = run(p, 60_000);
    expect(finaleFrame(p, view).card).toBe('numbers');
    expect(FINALE_CARDS).toEqual(['rock', 'fleet', 'numbers']);
  });

  it('skips: from any card to the numbers, and out of Mara', () => {
    expect(finaleFrame(finaleSkip(startFinale(false)), view).card).toBe('numbers');
    expect(finaleFrame(finaleSkip(finaleNext(startFinale(false), n)), view).card).toBe('numbers');
    let p = hearMara(finaleSkip(startFinale(false)), n);
    p = finaleNext(p, n);
    expect(finaleFrame(p, view).line?.index).toBe(1);
    expect(finaleFrame(p, view).skip).toBe(true);
    p = finaleSkip(p);
    expect(finaleFrame(p, view)).toMatchObject({ card: 'numbers', line: null, hearMara: true, focus: 'back' });
    expect(finaleClose(p).closed).toBe(true);
    expect(finaleNext(finaleClose(p), n).closed).toBe(true);
  });

  it("plays Mara's lines with their clips: on when a clip ends, or after a reading time with no clip", () => {
    let p = hearMara(startFinale(false), n);
    expect(finaleFrame(p, view).speak).toBe(view.retrospective[0]!.voice);
    // Her clip plays for 4 s, then ends: the next line follows a short moment later.
    p = run(p, 4000, 'playing');
    expect(p.retro!.line).toBe(0);
    p = run(p, FINALE_TIMING.afterClipMs + 100, 'none');
    expect(p.retro!.line).toBe(1);
    // Still decoding: the line waits.
    p = run(p, 10_000, 'loading');
    expect(p.retro!.line).toBe(1);
    // The clip never came (a missing file): its reading time is long past, so the line moves on.
    p = run(p, 50, 'none');
    expect(p.retro!.line).toBe(2);
    // No clip (voices off, not rendered yet): its reading time.
    const read = lineReadMs(view.retrospective[2]!.text);
    p = run(p, read - 200, 'none');
    expect(p.retro!.line).toBe(2);
    p = run(p, 300, 'none');
    expect(p.retro!.line).toBe(3);
    for (let i = 3; i < n; i++) p = finaleNext(p, n);
    expect(p.retro).toBeNull();
    expect(finaleFrame(p, view).card).toBe('numbers');
    // No lines: Hear Mara does nothing.
    expect(hearMara(startFinale(false), 0).retro).toBeNull();
  });

  it('shows stills under Reduce motion, on every card and line, with the same steps', () => {
    let p = startFinale(true);
    const frames = [finaleFrame(p, view)];
    p = run(p, FINALE_TIMING.cardMs);
    frames.push(finaleFrame(p, view));
    p = finaleSkip(p);
    frames.push(finaleFrame(p, view));
    p = hearMara(p, n);
    frames.push(finaleFrame(p, view));
    expect(frames.map((f) => f.card)).toEqual(['rock', 'fleet', 'numbers', 'numbers']);
    for (const f of frames) expect(f.still).toBe(true);
    expect(finaleFrame(startFinale(false), view).still).toBe(false);
  });

  it('ignores bad time steps', () => {
    const p = startFinale(false);
    expect(finaleTick(p, Number.NaN, view.retrospective, 'none')).toBe(p);
    expect(finaleTick(p, -5, view.retrospective, 'none')).toBe(p);
    // A long stall (a backgrounded tab) moves at most one card.
    expect(finaleTick(p, 60_000, view.retrospective, 'none').card).toBe(0);
  });
});

describe('no state change', () => {
  it('leaves the state hash unchanged through the whole scene', () => {
    const s = deepFreeze(lateState());
    const before = hash(s);
    const v = finaleView(content, finale, s);
    let p = startFinale(false);
    for (let t = 0; t < 20_000; t += 100) p = finaleTick(p, 100, v.retrospective, 'none');
    p = hearMara(p, v.retrospective.length);
    for (let t = 0; t < 60_000; t += 100) p = finaleTick(p, 100, v.retrospective, t % 3000 < 2000 ? 'playing' : 'none');
    p = finaleClose(finaleSkip(p));
    finaleStats(content, s);
    retrospectiveLines(finale, s);
    finaleReplayAvailable(s);
    expect(p.closed).toBe(true);
    expect(hash(s)).toBe(before);
  });
});

describe('Journal > Story', () => {
  it('offers the replay only after 8.3', () => {
    const s = lateState();
    expect(finaleReplayAvailable(s)).toBe(true);
    expect(finaleReplayAvailable({ ...s, missions: { ...s.missions, completed: s.missions.completed.filter((m) => m !== FINALE_MISSION) } })).toBe(false);
    expect(finaleReplayAvailable({ ...s, missions: { active: { [FINALE_MISSION]: { stage: 2, counts: {}, done: [], missed: [], startedTick: 0 } }, completed: [], pinned: null } })).toBe(false);
    expect(finaleReplayAvailable(createNewGame(content))).toBe(false);
  });
});
