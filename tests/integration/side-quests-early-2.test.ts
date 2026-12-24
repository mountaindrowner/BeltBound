import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { expeditionLine, rescueHaul, selectExpeditions } from '../../src/application/chapter5-views.ts';
import { EventNews } from '../../src/application/event-news.ts';
import { encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { expeditionOf } from '../../src/domain/expeditions.ts';
import { generateSectorRocks } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { presentLandmarks, visibleContacts } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { act, at, buy, calm, contact, dock, dockAt, go, HOLD, landmark, leave, load, MINUTE, PLATES, readComms, repaired, run, scanLandmark, SECOND, stageOf, talk, toward, V37 } from './campaign-helpers.ts';
import { assertInvariants, must, steps } from './helpers.ts';

/**
 * M8-ENDGAME C2: the six side quests of chapters 4 to 6 (plan docs/design/endgame-side-quests-2026-12.md §3.7-3.12;
 * words narrative/passes/2026-12-24-side-quests-2-words.md), each played by real commands and fixed ticks on every
 * route from the save that closed chapter 6 (v37), where every lead is waiting. Conventions as campaign-helpers.ts.
 */

const content = bundledContent();
const CONVOY = 'mission.ch4.empty-convoy';
const FLAGS = 'mission.ch4.two-flags';
const COLD = 'mission.ch5.cold-storage';
const TAIL = 'mission.ch5.long-tail';
const SONG = 'mission.ch6.nursery-song';
const EYE = 'mission.ch6.collectors-eye';
const ALL = [CONVOY, FLAGS, COLD, TAIL, SONG, EYE];
const CROSSING = 'sector.kepler.narrow-crossing';
const CROWN = 'sector.kepler.ore-crown';
const APPROACH = 'sector.pale.comet-approach';
const TAIL_FIELD = 'sector.pale.tail-field';
const NURSERY = 'sector.nacre.nursery';
const VAULT = 'sector.nacre.silent-vault';
const WATCH = 'station.pale.procession-watch';
const BUYERS = 'encounter.empty-convoy-buyers';
const COLD_X = 'expedition.pale.cold-storage';
const SPECIMEN = 'resource.relic-specimen';
const WINTER = 'resource.winter-stock';
const PODS = ['landmark.tail.cold-pod-a', 'landmark.tail.cold-pod-b', 'landmark.tail.cold-pod-c'];
const FRAGMENTS = ['landmark.tail.fragment-a', 'landmark.tail.fragment-b', 'landmark.tail.fragment-c'];
const CASES = ['landmark.vault.specimen-case-a', 'landmark.vault.specimen-case-b', 'landmark.vault.specimen-case-c'];
const SHARD = 'enemy.fauna.shardling';
const RAY = 'enemy.fauna.spore-ray';

/** The v37 save (chapter 6 closed, at Farwatch Lab), one tick on, its waiting transmissions read. */
function start(): GameState {
  return readComms(steps(content, calm(load(readFileSync(V37, 'utf8').trim())), HOLD, 1));
}
const rep = (s: GameState, faction: string): number => s.reputation[faction] ?? 0;
const gaveModule = (before: GameState, after: GameState, module: string): number => Object.values(after.modules).filter((m) => m === module).length - Object.values(before.modules).filter((m) => m === module).length;
const storage = (s: GameState, resource: string): number => s.colonies[0]!.storage[resource] ?? 0;
const sees = (s: GameState, id: string): boolean => visibleContacts(content.sectors.get(s.sectorId)!, s).some((c) => c.id === id);
const shown = (s: GameState, sectorId: string, id: string): boolean => presentLandmarks(content.sectors.get(sectorId)!, s).some((l) => l.id === id);
function salvage(s0: GameState, id: string, events: GameEvent[] = []): GameState {
  const l = landmark(s0.sectorId, id);
  const r = act(at(leave(s0), l.x, l.y + 60), { type: 'Salvage', landmark: id });
  events.push(...r.events);
  return r.state;
}
function finished(s: GameState, mission: string): void {
  expect(s.missions.completed).toContain(mission);
  expect(s.missions.active[mission]).toBeUndefined();
}

/** Close in on an armed encounter and shoot it down (raiders held off; a retreat below 30% hull comes back repaired). */
function beat(start: GameState, id: string, events: GameEvent[]): GameState {
  const post = start.encounter.scripted.find((e) => e.id === id)!;
  let s = at(start, post.x + post.radius - 60, post.y);
  for (let t = 0; t < 4 * MINUTE; t++) {
    const enemy = s.encounter.enemy;
    let input = toward(s, post.x, post.y);
    if (enemy !== null) {
      if (s.target !== enemy.id) s = must(content, s, { type: 'SelectTarget', target: enemy.id });
      if (!s.combat.firing) s = must(content, s, { type: 'SetFiring', firing: true });
      const d = Math.hypot(enemy.x - s.ship.x, enemy.y - s.ship.y);
      input = d > shipStats(content, s).weaponMinRange - 12 ? toward(s, enemy.x, enemy.y) : HOLD;
    }
    const out = stepWorld(content, calm(repaired(s)), input);
    s = out.state;
    events.push(...out.events);
    if (out.events.some((e) => e.type === 'EncounterResolved' && e.encounter === id)) return s;
  }
  throw new Error(`${id} not beaten`);
}

describe('M8-ENDGAME C2: the leads wait on the save that closed chapter 6', () => {
  it('v37 and v38 load with all six leads open at their offer stage and their givers out; earlier saves have none', () => {
    for (const file of [V37, 'tests/fixtures/save-v38-finale-done-at-dock-nine.json']) {
      const s = steps(content, calm(load(readFileSync(file, 'utf8').trim())), HOLD, 1);
      for (const m of ALL) {
        expect(stageOf(s, m), `${file} ${m}`).toBe('offer');
        const key = m.split('.')[2]!;
        expect(s.flags[`side.${key}.lead`], key).toBe(true);
      }
      assertInvariants(content, s);
    }
    // Saves from before chapter 4 (the v17 and v18 fixtures have no campaign mission done) show none of them.
    for (const file of ['tests/fixtures/save-v17-chapter4-done-colony-mid-batch.json', 'tests/fixtures/save-v18-chapter5-done-missile-raider-in-flight.json']) {
      const s = steps(content, calm(load(readFileSync(file, 'utf8').trim())), HOLD, 1);
      for (const m of ALL) expect(s.missions.active[m], `${file} ${m}`).toBeUndefined();
    }
    const s = start();
    const givers: [string, string][] = [['contact.achterberg-convoy', CROSSING], ['contact.zekk-two-flags', CROWN], ['contact.auntie-ool-cold', APPROACH], ['contact.rill-long-tail', APPROACH], ['contact.ink-nursery-song', NURSERY], ['contact.prism-collector', VAULT]];
    for (const [c, sec] of givers) expect(visibleContacts(content.sectors.get(sec)!, s).some((x) => x.id === c), c).toBe(true);
    // Every quest landmark waits on its lead (the pods on the clock itself).
    const visible = (sec: string, id: string, flags: Record<string, true>): boolean => presentLandmarks(content.sectors.get(sec)!, { ...s, flags }).some((l) => l.id === id);
    expect(visible(CROSSING, 'landmark.crossing.empty-convoy', {})).toBe(false);
    expect(visible(CROSSING, 'landmark.crossing.empty-convoy', s.flags)).toBe(true);
    for (const f of FRAGMENTS) expect(visible(TAIL_FIELD, f, s.flags)).toBe(true);
    for (const c of CASES) expect(visible(VAULT, c, s.flags)).toBe(true);
    for (const p of PODS) expect(visible(TAIL_FIELD, p, s.flags)).toBe(false);
  });
});

describe('4.4 The Empty Convoy', () => {
  function inspected(events: GameEvent[]): GameState {
    let s = talk(start(), 'contact.achterberg-convoy', ['accept', 'bye'], events);
    expect(stageOf(s, CONVOY)).toBe('inspect');
    s = salvage(s, 'landmark.crossing.empty-convoy', events);
    s = steps(content, s, HOLD, 1, events);
    expect(stageOf(s, CONVOY)).toBe('records');
    expect(s.comms).toContain('dialogue.rook.empty-convoy-records');
    return readComms(s, { 'dialogue.rook.empty-convoy-records': ['code', 'permit', 'ok'] });
  }

  it('ledgers: ten plates bought at Helix Gate, the stamp read; the buyers stand down unfought; 7,000 Cr, Helix +5 and Market history', () => {
    const events: GameEvent[] = [];
    const s0 = inspected(events);
    const credits0 = s0.credits;
    const helix0 = rep(s0, 'faction.helix-consortium');
    let s = dockAt(s0, 'station.kepler.helix-gate');
    s = buy(s, PLATES, 10);
    const paid = credits0 - s.credits;
    s = talk(s, 'contact.achterberg-convoy', ['stamp', 'file', 'thanks'], events);
    s = steps(content, s, HOLD, 1, events);
    finished(s, CONVOY);
    expect(s.flags['side.empty-convoy.by-ledgers']).toBe(true);
    expect(s.flags[`stood-down.${BUYERS}`] ?? s.flags[`ended.${BUYERS}`] ?? events.some((e) => e.type === 'EncounterResolved' && e.encounter === BUYERS)).toBeTruthy();
    expect(s.flags[`won.${BUYERS}`]).toBeUndefined();
    expect(s.credits).toBe(credits0 - paid + 7000);
    expect(rep(s, 'faction.helix-consortium')).toBe(helix0 + 5);
    expect(s.flags['tool.market-history']).toBe(true);
    expect(sees(s, 'contact.achterberg-convoy')).toBe(false);
    expect(load(encodeSave(s, 1, 0, content))).toEqual(s);
    assertInvariants(content, s);
  });

  it('ledgers: plates bought anywhere else do not count; only a Helix Gate lot names the seller', () => {
    let s = inspected([]);
    s = dockAt(s, 'station.kepler.crown-watch');
    s = buy(s, PLATES, 10);
    s = talk(s, 'contact.achterberg-convoy', ['stamp', 'file', 'thanks']);
    s = steps(content, s, HOLD, 1);
    expect(stageOf(s, CONVOY)).toBe('records');
    s = buy(dockAt(s, 'station.kepler.helix-gate'), PLATES, 10);
    s = steps(content, s, HOLD, 1);
    finished(s, CONVOY);
  });

  it('chase: Clean Receipt beaten behind the Toll Scree; asking Pell again re-arms nothing; 7,000 Cr', () => {
    const events: GameEvent[] = [];
    let s = inspected(events);
    const credits0 = s.credits;
    s = talk(s, 'contact.achterberg-convoy', ['chase', 'go'], events);
    expect(s.encounter.scripted.filter((e) => e.id === BUYERS)).toHaveLength(1);
    expect(events.filter((e) => e.type === 'EncounterArmed' && e.encounter === BUYERS)).toHaveLength(1);
    // Achterberg's chase offer again, while the crew waits: the record stands as it was, armed once.
    const again: GameEvent[] = [];
    s = talk(s, 'contact.achterberg-convoy', ['again', 'go'], again);
    expect(again.some((e) => e.type === 'EncounterArmed')).toBe(false);
    expect(s.encounter.scripted.filter((e) => e.id === BUYERS)).toHaveLength(1);
    s = beat(s, BUYERS, events);
    s = steps(content, s, HOLD, 1, events);
    expect(s.flags[`won.${BUYERS}`]).toBe(true);
    expect(stageOf(s, CONVOY)).toBe('report');
    const won = s.credits;
    s = talk(s, 'contact.achterberg-convoy', ['thanks'], events);
    s = steps(content, s, HOLD, 1, events);
    finished(s, CONVOY);
    expect(s.flags['side.empty-convoy.by-chase']).toBe(true);
    // The crew's bounty is the sector's own; the job pays 7,000 at the report.
    expect(won).toBeGreaterThanOrEqual(credits0);
    expect(s.credits).toBe(won + 7000);
    assertInvariants(content, s);
  });
});

describe('4.5 One Rock, Two Flags', () => {
  function measured(): GameState {
    let s = talk(start(), 'contact.zekk-two-flags', ['walk', 'go']);
    s = steps(content, s, HOLD, 1);
    if (s.flags['scanned.landmark.third-filing'] !== true) s = scanLandmark(go(s, CROWN), 'landmark.third-filing');
    s = steps(content, s, HOLD, 1);
    expect(stageOf(s, FLAGS)).toBe('settle');
    return s;
  }
  it('mediate: a joint filing; Union and Helix +5 each; 40 plates, 20 circuits, 4 arc coils to the first claim', () => {
    const s0 = measured();
    let s = talk(s0, 'contact.zekk-two-flags', ['count', 'mediate', 'bye']);
    s = steps(content, s, HOLD, 1);
    finished(s, FLAGS);
    expect(rep(s, 'faction.belt-union')).toBe(rep(s0, 'faction.belt-union') + 5);
    expect(rep(s, 'faction.helix-consortium')).toBe(rep(s0, 'faction.helix-consortium') + 5);
    expect(storage(s, PLATES) - storage(s0, PLATES)).toBe(40);
    expect(storage(s, 'resource.circuit') - storage(s0, 'resource.circuit')).toBe(20);
    expect(storage(s, 'resource.shield-coil') - storage(s0, 'resource.shield-coil')).toBe(4);
    expect(sees(s, 'contact.zekk-two-flags')).toBe(false);
    assertInvariants(content, s);
  });
  it('stake: both filings bought for 12,000 Cr; no standing; the same goods', () => {
    const s0 = measured();
    let s = talk(s0, 'contact.zekk-two-flags', ['count', 'stake', 'pay', 'bye']);
    s = steps(content, s, HOLD, 1);
    finished(s, FLAGS);
    expect(s.credits).toBe(s0.credits - 12000);
    expect(rep(s, 'faction.belt-union')).toBe(rep(s0, 'faction.belt-union'));
    expect(storage(s, PLATES) - storage(s0, PLATES)).toBe(40);
    expect(s.flags['side.two-flags.by-stake']).toBe(true);
  });
});

describe('5.4 Cold Storage', () => {
  /** Accepted, launched from Procession Watch, and out in the Tail Field until the pods are put out. */
  function launched(events: GameEvent[]): GameState {
    let s = talk(start(), 'contact.auntie-ool-cold', ['go', 'bye'], events);
    expect(stageOf(s, COLD)).toBe('pods');
    expect(expeditionOf(s, COLD_X)?.status).toBe('offered');
    s = dockAt(s, WATCH);
    s = must(content, s, { type: 'LaunchExpedition', expedition: COLD_X });
    s = go(s, TAIL_FIELD, events);
    for (const p of PODS) expect(shown(s, TAIL_FIELD, p)).toBe(false);
    s = run(s, 2 * SECOND, () => HOLD, (x) => x.flags['side.cold-storage.out'] === true, events);
    for (const p of PODS) expect(shown(s, TAIL_FIELD, p), p).toBe(true);
    return s;
  }

  it('in time: three pods handed over at the Watch; the clock stops; 8,000 Cr, the crystal damper, the Choir +5, Auntie on the comms', () => {
    const events: GameEvent[] = [];
    let s = launched(events);
    const choir0 = rep(s, 'faction.choir-of-routes');
    const credits0 = s.credits;
    const before = s;
    // The HUD and the Expedition tab count pods brought in, not units sold; the Great Haul still counts sales.
    expect(expeditionLine(content, s)).toMatch(/^Winter Stock: 0\/3 brought in · /);
    expect(rescueHaul(content, content.expeditions.get('expedition.great-haul')!.haul.goods)).toBe(false);
    expect(rescueHaul(content, [])).toBe(false);
    for (const p of PODS) s = salvage(s, p, events);
    expect(s.cargo[WINTER]).toBe(3);
    s = dock(go(s, APPROACH, events), WATCH, events);
    s = steps(content, s, HOLD, 1, events);
    expect(selectExpeditions(content, s).find((x) => x.id === COLD_X)!.haul).toMatchObject({ rescue: true, units: 3, unitsTarget: 3 });
    expect(events.filter((e) => e.type === 'Rescued' && e.item === WINTER)).toHaveLength(3);
    expect(events.filter((e) => e.type === 'HaulDelivered' && e.expedition === COLD_X)).toHaveLength(3);
    expect(expeditionOf(s, COLD_X)!.status).toBe('complete');
    expect(expeditionOf(s, COLD_X)!.elapsed).toBeLessThan(600 * SECOND);
    finished(s, COLD);
    expect(s.flags['side.cold-storage.by-in-time']).toBe(true);
    expect(s.flags['side.cold-storage.late']).toBeUndefined();
    expect(s.credits).toBe(credits0 + 8000);
    expect(gaveModule(before, s, 'module.defence.thermal-sink')).toBe(1);
    expect(rep(s, 'faction.choir-of-routes')).toBe(choir0 + 5);
    expect(s.comms).toContain('dialogue.auntie-ool.cold-storage-home');
    expect(s.cargo[WINTER] ?? 0).toBe(0);
    expect(sees(s, 'contact.auntie-ool-cold')).toBe(false);
    expect(load(encodeSave(s, 1, 0, content))).toEqual(s);
    assertInvariants(content, s);
  });

  it('late: ten minutes in the field (the clock paused while docked), the tail turns, the pods go; never failed; Auntie pays 3,000', () => {
    const events: GameEvent[] = [];
    let s = launched(events);
    s = salvage(s, PODS[0]!, events);
    // Docked, the clock waits.
    const docked = dockAt(s, WATCH);
    const paused = expeditionOf(docked, COLD_X)!.elapsed;
    expect(expeditionOf(steps(content, docked, HOLD, 5 * SECOND), COLD_X)!.elapsed).toBe(paused);
    s = go(docked, TAIL_FIELD, events);
    // Out in the field (in the Sweep, the crosswind band's lane), the 480 s warning, then the turn at 600.
    s = at(s, -300, -100);
    s = run(s, 11 * MINUTE, () => HOLD, (x) => x.flags['side.cold-storage.late'] === true, events);
    expect(s.flags['side.cold-storage.warned']).toBe(true);
    expect(s.flags['side.cold-storage.late']).toBe(true);
    expect(events.some((e) => e.type === 'ExpeditionEvent' && e.expedition === COLD_X && e.text === 'Two minutes before the tail turns')).toBe(true);
    for (const p of PODS) expect(shown(s, TAIL_FIELD, p), p).toBe(false);
    expect(stageOf(s, COLD)).toBe('pods');
    const credits0 = s.credits;
    const before = s;
    s = talk(s, 'contact.auntie-ool-cold', ['thanks'], events);
    s = steps(content, s, HOLD, 1, events);
    finished(s, COLD);
    expect(s.flags['side.cold-storage.by-late']).toBe(true);
    expect(s.credits).toBe(credits0 + 3000);
    expect(gaveModule(before, s, 'module.defence.thermal-sink')).toBe(1);
    expect(expeditionOf(s, COLD_X)!.status).toBe('complete');
    // The pod still aboard goes to the Watch at the next dock (it is the Choir's), and pays nothing more.
    const home = steps(content, dock(go(s, APPROACH), WATCH), HOLD, 1);
    expect(home.cargo[WINTER] ?? 0).toBe(0);
    expect(home.credits).toBe(s.credits);
    assertInvariants(content, home);
  }, 120_000);
});

describe('5.5 The Long Tail', () => {
  it('three fragments deep scanned in the Tail Field, sung in at the Watch: 2,000 Cr, 30 xenon to the first claim, the Choir +5', () => {
    let s = talk(start(), 'contact.rill-long-tail', ['tag', 'bye']);
    expect(stageOf(s, TAIL)).toBe('tag');
    const s0 = s;
    s = go(s, TAIL_FIELD);
    for (const f of FRAGMENTS) s = scanLandmark(s, f);
    s = steps(content, s, HOLD, 1);
    expect(stageOf(s, TAIL)).toBe('sing');
    s = talk(s, 'contact.rill-long-tail', ['done', 'thanks']);
    s = steps(content, s, HOLD, 1);
    finished(s, TAIL);
    expect(s.credits).toBe(s0.credits + 2000);
    expect(storage(s, 'resource.xenon-gas') - storage(s0, 'resource.xenon-gas')).toBe(30);
    expect(rep(s, 'faction.choir-of-routes')).toBe(rep(s0, 'faction.choir-of-routes') + 5);
    assertInvariants(content, s);
  });
});

describe('6.5 Song of the Nursery (a pacifist stage)', () => {
  const GRAZING = content.fauna.nests.get('nest.nacre.nursery-grazing')!;
  const RAY_NEST = content.fauna.nests.get('nest.nacre.nursery-ray')!;
  /** Out at the grazing floor's edge, the creatures put out (resting), the ship cool. */
  function atFloor(s0: GameState): GameState {
    const s = s0.sectorId === NURSERY ? s0 : go(s0, NURSERY);
    return steps(content, at(s, GRAZING.x - 900, GRAZING.y), HOLD, 2);
  }
  /** Read one creature of a kind from outside the ray's guard, close enough for the focused scan. */
  function read(s0: GameState, def: string, events: GameEvent[]): GameState {
    const nest = def === RAY ? RAY_NEST : GRAZING;
    const c = s0.encounter.wing.find((e) => e.def === def && !s0.scanner.organisms.includes(e.id))!;
    expect(c, `an unread ${def}`).toBeDefined();
    const dx = c.x - nest.x;
    const dy = c.y - nest.y;
    const d = Math.hypot(dx, dy) || 1;
    let s = at(s0, c.x + (dx / d) * 560, c.y + (dy / d) * 560);
    s = must(content, s, { type: 'SelectTarget', target: c.id });
    s = must(content, s, { type: 'StartDeepScan' });
    return run(s, 5 * SECOND, () => HOLD, (_x, e) => e.some((y) => y.type === 'OrganismScanned'), events);
  }
  const REEF = content.missions.get(SONG)!.stages[1]!.objectives.find((o) => o.id === 'reef')! as { x: number; y: number };

  it('three shardlings and the spore ray read, the reef found, nothing killed: 5,000 Cr, adaptive plating, the Accord +10', () => {
    const events: GameEvent[] = [];
    let s = talk(start(), 'contact.ink-nursery-song', ['go', 'bye'], events);
    expect(stageOf(s, SONG)).toBe('follow');
    const s0 = s;
    s = atFloor(s);
    for (let i = 0; i < 3; i++) s = read(s, SHARD, events);
    s = read(s, RAY, events);
    s = at(s, REEF.x, REEF.y);
    s = steps(content, s, HOLD, 1, events);
    expect(events.some((e) => e.type === 'StageReset')).toBe(false);
    expect(events.some((e) => e.type === 'EnemyDestroyed')).toBe(false);
    expect(stageOf(s, SONG)).toBe('report');
    expect(s.flags['side.nursery-song.followed']).toBe(true);
    s = talk(s, 'contact.ink-nursery-song', ['thanks'], events);
    s = steps(content, s, HOLD, 1, events);
    finished(s, SONG);
    expect(s.credits).toBe(s0.credits + 5000);
    expect(gaveModule(s0, s, 'module.defence.adaptive-plating')).toBe(1);
    expect(rep(s, 'faction.verdant-accord')).toBe(rep(s0, 'faction.verdant-accord') + 10);
    assertInvariants(content, s);
  });

  it('a kill in the Nursery starts the follow over (counts and done list cleared, a toast says so); the stage still completes after', () => {
    const events: GameEvent[] = [];
    let s = talk(start(), 'contact.ink-nursery-song', ['go', 'bye'], events);
    s = atFloor(s);
    s = read(s, SHARD, events);
    s = read(s, RAY, events);
    expect(s.missions.active[SONG]!.counts).not.toEqual({});
    // Shoot one of the school.
    const victim = s.encounter.wing.find((e) => e.def === SHARD)!;
    s = at(s, victim.x + 200, victim.y);
    s = must(content, s, { type: 'SelectTarget', target: victim.id });
    s = must(content, s, { type: 'SetFiring', firing: true });
    const shot: GameEvent[] = [];
    s = run(s, 30 * SECOND, (x) => (x.encounter.wing.some((e) => e.id === victim.id) ? toward(x, x.encounter.wing.find((e) => e.id === victim.id)!.x, x.encounter.wing.find((e) => e.id === victim.id)!.y) : HOLD), (_x, e) => e.some((y) => y.type === 'StageReset'), shot);
    s = must(content, s, { type: 'SetFiring', firing: false });
    expect(shot.some((e) => e.type === 'EnemyDestroyed')).toBe(true);
    expect(shot).toContainEqual({ type: 'StageReset', mission: SONG, stage: 'follow' });
    expect(s.missions.active[SONG]!.counts).toEqual({});
    expect(s.missions.active[SONG]!.done).toEqual([]);
    expect(stageOf(s, SONG)).toBe('follow');
    const news = new EventNews(content).read(s, shot.filter((e) => e.type === 'StageReset'), false);
    expect(news.map((n) => n.text)).toContain('A kill in the Nursery: count restarts');
    // A fresh visit (the scanner's reads are per visit) once the school has regrown: read again, find the reef, done.
    s = go(go(repaired(s), 'sector.nacre.farwatch'), NURSERY);
    s = run(s, 125 * SECOND, () => HOLD);
    s = atFloor(s);
    for (let i = 0; i < 3; i++) s = read(s, SHARD, events);
    s = read(s, RAY, events);
    s = at(s, REEF.x, REEF.y);
    s = steps(content, s, HOLD, 1, events);
    expect(stageOf(s, SONG)).toBe('report');
    assertInvariants(content, s);
  }, 60_000);
});

describe("6.6 The Collector's Eye", () => {
  it("the hunters' three cases salvaged by the toppled pylon; the stones given: 6,000 Cr and the Collector's eye", () => {
    let s = talk(start(), 'contact.prism-collector', ['help', 'pylon', 'bye']);
    expect(stageOf(s, EYE)).toBe('specimens');
    const s0 = s;
    for (const c of CASES) s = salvage(s, c);
    s = steps(content, s, HOLD, 1);
    expect(s.cargo[SPECIMEN]).toBe(3);
    expect(stageOf(s, EYE)).toBe('catalogue');
    s = talk(s, 'contact.prism-collector', ['give', 'bye']);
    s = steps(content, s, HOLD, 1);
    finished(s, EYE);
    expect(s.cargo[SPECIMEN] ?? 0).toBe(0);
    expect(s.credits).toBe(s0.credits + 6000);
    expect(gaveModule(s0, s, 'module.utility.relic-scanner')).toBe(1);
    expect(sees(s, 'contact.prism-collector')).toBe(false);
    assertInvariants(content, s);
  });

  it('the no-fight way: three specimens bought off Farwatch Lab\'s shelf, at a premium', () => {
    let s = talk(start(), 'contact.prism-collector', ['help', 'bye']);
    s = dockAt(s, 'station.nacre.farwatch-lab');
    const before = s.credits;
    s = buy(s, SPECIMEN, 3);
    expect(before - s.credits).toBeGreaterThan(3 * content.resources.get(SPECIMEN)!.referencePrice);
    s = steps(content, s, HOLD, 1);
    expect(stageOf(s, EYE)).toBe('catalogue');
    s = talk(s, 'contact.prism-collector', ['give', 'bye']);
    s = steps(content, s, HOLD, 1);
    finished(s, EYE);
  });

  it("the Collector's eye charts ruins out to its own range; a wreck still needs the passive 600", () => {
    const eye = content.modules.get('module.utility.relic-scanner')!;
    expect(eye.unique).toBe(true);
    const base = start();
    const slot = content.hulls.get(base.hullId)!.slots.find((x) => x.type === 'utility')!;
    const fitted: GameState = { ...base, modules: { ...base.modules, 'module-instance.test-eye': eye.id }, fit: { ...base.fit, [slot.id]: 'module-instance.test-eye' } };
    expect(shipStats(content, fitted).scanRange).toBe(1200);
    const vault = content.sectors.get(VAULT)!;
    const pylon = vault.landmarks.find((l) => l.id === 'landmark.toppled-pylon')!;
    const clear = (s: GameState): GameState => ({ ...s, flags: Object.fromEntries(Object.entries(s.flags).filter(([k]) => !k.startsWith('seen.landmark.toppled-pylon'))) as GameState['flags'] });
    const away = (s: GameState): GameState => clear(at(go(s, VAULT), pylon.x + 1000, pylon.y));
    expect(steps(content, away(fitted), HOLD, 1).flags['seen.landmark.toppled-pylon']).toBe(true);
    expect(steps(content, away(base), HOLD, 1).flags['seen.landmark.toppled-pylon']).toBeUndefined();
  });
});

describe('the places moved no rock', () => {
  /** The content as it was before C2: its contacts and landmarks in these sectors taken out. */
  function without(c: Content): Content {
    const ids = new Set(['contact.achterberg-convoy', 'contact.zekk-two-flags', 'contact.auntie-ool-cold', 'contact.rill-long-tail', 'contact.ink-nursery-song', 'contact.prism-collector', 'landmark.crossing.empty-convoy', ...PODS, ...FRAGMENTS, ...CASES]);
    const sectors = new Map([...c.sectors].map(([id, sec]) => [id, { ...sec, contacts: sec.contacts.filter((x) => !ids.has(x.id)), landmarks: sec.landmarks.filter((x) => !ids.has(x.id)) }]));
    return { ...c, sectors };
  }
  const before = without(content);
  for (const id of [CROSSING, CROWN, APPROACH, TAIL_FIELD, NURSERY, VAULT]) {
    it(`${id}: every rock where it was`, () => {
      expect(before.sectors.get(id)!.contacts.length + before.sectors.get(id)!.landmarks.length).toBeLessThan(content.sectors.get(id)!.contacts.length + content.sectors.get(id)!.landmarks.length);
      expect(generateSectorRocks(content, id)).toEqual(generateSectorRocks(before, id));
    });
  }
  it('every new contact and landmark sits in clear water, off every rock', () => {
    for (const id of [CROSSING, CROWN, APPROACH, TAIL_FIELD, NURSERY, VAULT]) {
      const rocks = generateSectorRocks(content, id);
      const sec = content.sectors.get(id)!;
      const placed = [...sec.contacts.filter((c) => !before.sectors.get(id)!.contacts.some((x) => x.id === c.id)), ...sec.landmarks.filter((l) => !before.sectors.get(id)!.landmarks.some((x) => x.id === l.id))];
      for (const p of placed) for (const a of rocks) expect(Math.hypot(a.x - p.x, a.y - p.y), `${p.id} by ${a.id}`).toBeGreaterThan(60);
    }
  });
  it('the givers stand near their own selves, never on them', () => {
    for (const [mine, theirs] of [['contact.zekk-two-flags', 'contact.arbiter-zekk'], ['contact.auntie-ool-cold', 'contact.auntie-ool'], ['contact.rill-long-tail', 'contact.rill'], ['contact.ink-nursery-song', 'contact.ink-in-a-cup'], ['contact.prism-collector', 'contact.prism-under-rain']] as const) {
      const a = contact(mine);
      const b = contact(theirs);
      expect(a.sector).toBe(b.sector);
      expect(Math.hypot(a.x - b.x, a.y - b.y), mine).toBeGreaterThan(a.talkRadius + b.talkRadius);
    }
  });
});
