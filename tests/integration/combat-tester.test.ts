import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Game } from '../../src/application/game.ts';
import { checksum, decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { SaveService, saveUnlessHeld } from '../../src/application/save-service.ts';
import { draftSetup, noteNames, pushTesterLog, setupDraft, testerSetupView, TESTER_LOG_LINES, TESTER_WORDS, withHull, withModule } from '../../src/application/tester-views.ts';
import { COMBAT_TESTER } from '../../src/app/build-flags.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import type { Command } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { simFields } from '../../src/domain/hostile-log.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { holdingInput, SIM_SECTOR, SIM_START } from '../../src/domain/sim.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import {
  defaultSetup,
  NO_CHEATS,
  respawnTester,
  standardFit,
  startTester,
  stepTester,
  testerBlocker,
  testerBossEncounter,
  testerChoices,
  testerCommand,
  testerFoes,
  testerFoesLeft,
  testerHulls,
  TESTER_MAX_FOES,
  TESTER_ROCK_COUNT,
  TESTER_ROCK_RADIUS,
  type TesterRound,
  type TesterSetup,
} from '../../src/domain/tester.ts';
import { GAME_RULES } from '../../src/domain/world-step.ts';
import { MemorySaveStore } from '../../src/platform/save/save-store.ts';
import { must } from './helpers.ts';

/**
 * The combat tester (owner, 2026-12-08: "Could you build a combat tester off the main menu that has options to select
 * all the ships so I can test things?"). It flies its own throwaway state built from a new game; the player's state is
 * never read or written, nothing is saved while it is open, and its cheats live on the round, never in a save.
 */

const content = bundledContent();
const WASP = 'hull.helix.wasp';
const KESTREL = 'hull.union.kestrel';
const GNAT = 'enemy.scavenger.gnat';
const CORVETTE = 'enemy.helix.patrol-corvette';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const CROWNBREAKER = 'enemy.red-wake.crownbreaker';
const GLASSMOTHER = 'enemy.creature.glassmother';
const AC = 'module.weapon.autocannon-mk1';
const RAIL = 'module.weapon.railgun-mk1';
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const hash = (s: GameState): string => createHash('sha256').update(JSON.stringify(s)).digest('hex');

function setup(over: Partial<TesterSetup> = {}): TesterSetup {
  const hull = over.hull ?? WASP;
  return { hull, fit: standardFit(content, hull), enemies: [SKIRMISHER], distance: 260, cheats: NO_CHEATS, ...over };
}

function start(s: TesterSetup, round = 0): TesterRound {
  const r = startTester(content, s, round);
  if (!r.ok) throw new Error(r.detail);
  return r.value;
}

function say(t: TesterRound, body: Omit<Command, 'id'>): TesterRound {
  // Ids from the round's own clock, so two flights of the same setup send the same command stream.
  const r = testerCommand(content, t, { ...body, id: `tester-test.${t.state.tick}.${body.type}` } as Command);
  return r.ok ? r.value.round : t;
}

/** Fly the round with the holding pilot (nearest hostile targeted, firing), collecting events. */
function fight(t0: TesterRound, ticks: number, events: GameEvent[] = [], each: (t: TesterRound) => void = () => undefined): TesterRound {
  let t = t0;
  for (let i = 0; i < ticks && !t.lost; i++) {
    const near = testerFoesLeft(t)[0];
    if (near && t.state.target !== near.id) t = say(t, { type: 'SelectTarget', target: near.id } as Omit<Command, 'id'>);
    if (near && !t.state.combat.firing) t = say(t, { type: 'SetFiring', firing: true } as Omit<Command, 'id'>);
    const post = t.state.encounter.scripted[0];
    const out = stepTester(content, t, near ? holdingInput(content, t.state, near) : post ? holdingInput(content, t.state, post) : HOLD);
    t = out.round;
    events.push(...out.events);
    each(t);
  }
  return t;
}

describe('combat tester: what can be picked', () => {
  it('offers every hull, every hostile the battle sim can field, and every gun a mount takes', () => {
    expect(testerHulls(content).map((h) => h.id)).toEqual([...content.hulls.keys()]);
    const foes = testerFoes(content).map((d) => d.id);
    expect(foes).toEqual([...content.enemies.values()].filter((d) => simFields(content, d)).map((d) => d.id));
    // Bosses that stand alone are in; a boss's limbs, vault constructs and pebble mites are not.
    expect(foes).toEqual(expect.arrayContaining([CROWNBREAKER, GLASSMOTHER, 'enemy.creature.comet-maw', 'enemy.red-wake.breaker', 'enemy.fauna.shardling']));
    for (const no of ['enemy.creature.glassmother-limb', 'enemy.meridian.beacon', 'enemy.meridian.sentry', 'enemy.fauna.pebble-mite']) expect(foes).not.toContain(no);
    const guns = [...content.modules.values()].filter((m) => m.slotType === 'weapon').map((m) => m.id);
    // A medium hull takes every S and M gun in every edition; a small one not the railgun or the plasma lance.
    expect(testerChoices(content, WASP, 'weapon-1').map((m) => m.id)).toEqual(guns.filter((id) => !id.includes('plasma-lance')));
    expect(testerChoices(content, KESTREL, 'weapon-1').map((m) => m.id)).toEqual(guns.filter((id) => !id.includes('plasma-lance') && !id.includes('railgun')));
    expect(testerChoices(content, 'hull.helix.leviathan', 'weapon-1').map((m) => m.id)).toEqual(guns);
    // Utility slots take the ward (Arcshell booster) and the rest; sockets take the four sigils.
    expect(testerChoices(content, WASP, 'utility-1').map((m) => m.id)).toContain('module.defence.shield-booster');
    expect(testerChoices(content, WASP, 'sigil-1').map((m) => m.id).sort()).toEqual(['module.sigil.arc-chain', 'module.sigil.fold', 'module.sigil.ripple-ward', 'module.sigil.sunseed']);
    expect(testerChoices(content, WASP, 'mining-1')).toEqual([]);
    expect(testerChoices(content, WASP, 'no-such-slot')).toEqual([]);
  });

  it("gives every hull a Standard fit it can fly: an autocannon on each mount, within the hull's power", () => {
    for (const hull of testerHulls(content)) {
      const fit = standardFit(content, hull.id);
      expect(Object.keys(fit).length).toBeGreaterThan(0);
      expect(testerBlocker(content, setup({ hull: hull.id, fit }))).toBeNull();
      for (const slot of Object.keys(fit)) expect(hull.slots.find((s) => s.id === slot)?.type).toBe('weapon');
      // The main mounts are armed first (M7-MAIN-GUNS): every hull's main guns are in its Standard fit.
      for (const main of hull.slots.filter((s) => s.mount === 'main')) expect(fit[main.id], `${hull.id} ${main.id}`).toBeDefined();
    }
    // The Gnat's reactor feeds two of its four mounts: the main gun first, then the first side mount.
    expect(standardFit(content, 'hull.ragline.gnat')).toEqual({ 'main-1': AC, 'weapon-1': AC });
    expect(standardFit(content, WASP)).toEqual({ 'main-1': AC, 'weapon-1': AC, 'weapon-2': AC, 'weapon-3': AC, 'weapon-4': AC, 'weapon-5': AC });
    expect(testerBlocker(content, defaultSetup(content))).toBeNull();
    expect(defaultSetup(content).hull).toBe(content.newGame.hull);
    expect(defaultSetup(content).enemies).toEqual([GNAT]);
  });

  it('refuses setups that cannot be flown, with the reason, and starts nothing', () => {
    const cases: [Partial<TesterSetup>, RegExp][] = [
      [{ hull: 'hull.nope' }, /Unknown ship/],
      [{ fit: { 'weapon-9': AC } }, /No slot weapon-9/],
      [{ fit: { 'weapon-1': 'module.nope' } }, /Unknown module/],
      [{ fit: { 'weapon-1': 'module.defence.shield-booster' } }, /needs a utility slot/],
      [{ hull: KESTREL, fit: { 'weapon-1': RAIL } }, /Size M/],
      [{ fit: { 'utility-1': 'module.defence.phase-screen', 'utility-2': 'module.defence.phase-screen' } }, /Only one/],
      [{ hull: 'hull.ragline.gnat', fit: { 'weapon-1': AC, 'weapon-2': AC, 'weapon-3': AC } }, /Power deficit: needs 30\/24/],
      [{ fit: { 'sigil-1': 'module.sigil.fold', 'sigil-2': 'module.sigil.sunseed', 'weapon-1': AC } }, null as unknown as RegExp],
      [{ enemies: [] }, /at least one/],
      [{ enemies: Array.from({ length: TESTER_MAX_FOES + 1 }, () => GNAT) }, /5 enemies at most/],
      [{ enemies: ['enemy.meridian.sentry'] }, /Unknown enemy/],
      [{ enemies: ['enemy.nope'] }, /Unknown enemy/],
      [{ enemies: [CROWNBREAKER, GNAT] }, /A boss fights alone/],
      [{ enemies: [CROWNBREAKER, CROWNBREAKER] }, /A boss fights alone/],
      [{ distance: Number.NaN }, /Unknown distance/],
      [{ distance: 261 }, /Unknown distance/],
      [{ cheats: { keepHull: 1, endlessArcshell: false, noHeat: false } as never }, /Bad options/],
      [{ cheats: null as never }, /Bad options/],
    ];
    for (const [over, why] of cases) {
      const s = setup(over);
      if (why === null) {
        expect(testerBlocker(content, s)).toBeNull();
        continue;
      }
      expect(testerBlocker(content, s)).toMatch(why);
      expect(startTester(content, s, 0)).toMatchObject({ ok: false, code: 'tester-bad-setup' });
    }
    expect(startTester(content, setup(), -1)).toMatchObject({ ok: false, code: 'bad-command' });
    expect(startTester(content, setup(), Number.NaN)).toMatchObject({ ok: false, code: 'bad-command' });
  });
});

describe('combat tester: the round', () => {
  it('builds a fresh new game in the arena with the setup, never anyone\'s save', () => {
    const s = setup({ fit: { ...standardFit(content, WASP), 'weapon-1': RAIL, 'utility-1': 'module.defence.shield-booster', 'sigil-1': 'module.sigil.arc-chain' }, enemies: [CORVETTE, CORVETTE] });
    const t = start(s);
    const st = t.state;
    const fresh = createNewGame(content);
    expect(st.sectorId).toBe(SIM_SECTOR);
    expect(st.hullId).toBe(WASP);
    expect(st.shipName).toBe('Wasp');
    expect(Object.fromEntries(Object.entries(st.fit).map(([slot, i]) => [slot, st.modules[i]]))).toEqual(s.fit);
    expect(st.credits).toBe(fresh.credits);
    expect(st.pilot).toEqual(fresh.pilot);
    expect(st.hangar).toEqual([]);
    expect(st.colonies).toEqual([]);
    expect(st.tick).toBe(0);
    const stats = shipStats(content, st);
    expect(st.combat.hull).toBe(stats.hullMax * 1000);
    expect(st.combat.shield).toBe(stats.shieldMax * 1000);
    // Two corvettes ahead, the lead targeted, their faction hostile so the patrol fights.
    const foes = testerFoesLeft(t);
    expect(foes.map((f) => f.def)).toEqual([CORVETTE, CORVETTE]);
    expect(foes[0]!.x).toBe(SIM_START.x + 260);
    expect(st.target).toBe(foes[0]!.id);
    expect(st.reputation[content.enemies.get(CORVETTE)!.faction]).toBe(-100);
    // A few rocks for cover near the start, none on the ship or a hostile's post.
    expect(st.asteroids.length).toBeGreaterThan(0);
    expect(st.asteroids.length).toBeLessThanOrEqual(TESTER_ROCK_COUNT);
    for (const r of st.asteroids) {
      expect(Math.hypot(r.x - SIM_START.x, r.y - SIM_START.y)).toBeLessThanOrEqual(TESTER_ROCK_RADIUS);
      for (const p of [st.ship, ...foes]) expect(Math.hypot(r.x - p.x, r.y - p.y)).toBeGreaterThan(100);
    }
    // The cheats are not in the state at all.
    expect(JSON.stringify(st)).not.toMatch(/keepHull|endlessArcshell|noHeat|cheat/i);
    // Same setup and round number: the same state; another round number: another seed.
    expect(hash(start(s).state)).toBe(hash(st));
    expect(start(s, 1).state.rng).not.toEqual(st.rng);
  });

  it('is deterministic: the same setup and the same commands give the same fight', () => {
    const s = setup({ enemies: [SKIRMISHER, GNAT, GNAT] });
    const a = fight(start(s), 600);
    const b = fight(start(s), 600);
    expect(hash(a.state)).toBe(hash(b.state));
    expect(a.state.tick).toBe(600);
  });

  it('fights for real through the game\'s own rules: hits, misses and kills, no bounty in the arena', () => {
    const events: GameEvent[] = [];
    const t = fight(start(setup({ enemies: [GNAT, GNAT] })), 30 * 40, events);
    expect(events.some((e) => e.type === 'ShotLanded' && e.shooter === 'player')).toBe(true);
    expect(events.filter((e) => e.type === 'EnemyDestroyed')).toHaveLength(2);
    expect(testerFoesLeft(t)).toEqual([]);
    expect(t.state.credits).toBe(createNewGame(content).credits);
    expect(t.lost).toBe(false);
  });

  it("without Can't die, a broken ship ends the round before any tow; with it, the hull holds at 1", () => {
    const boss = setup({ hull: KESTREL, fit: standardFit(content, KESTREL), enemies: [CROWNBREAKER] });
    const events: GameEvent[] = [];
    const lost = fight(start(boss), 30 * 120, events);
    expect(lost.lost).toBe(true);
    expect(lost.state.sectorId).toBe(SIM_SECTOR);
    expect(lost.state.dockedAt).toBeNull();
    expect(events.some((e) => e.type === 'ShipDisabled' || e.type === 'Docked' || e.type === 'SectorChanged')).toBe(false);
    // A lost round stands still and takes no commands until it is reset.
    expect(stepTester(content, lost, HOLD).round).toBe(lost);
    expect(testerCommand(content, lost, { type: 'SetFiring', firing: false, id: 'x.lost' })).toMatchObject({ ok: false, code: 'tester-lost' });
    expect(respawnTester(content, lost)).toBe(lost);

    const keep = setup({ ...boss, cheats: { ...NO_CHEATS, keepHull: true } });
    const held: GameEvent[] = [];
    const t = fight(start(keep), 30 * 120, held);
    expect(t.lost).toBe(false);
    expect(t.state.combat.hull).toBe(1000);
    expect(held.some((e) => e.type === 'ShipHit' && e.hull > 0)).toBe(true);
    expect(held.some((e) => e.type === 'ShipDisabled')).toBe(false);
    // The game's own rules never keep the hull.
    expect(GAME_RULES.keepHull).toBe(false);
  });

  it('Endless Arcshell keeps the shield full and No heat keeps the crystal cold', () => {
    let low = Infinity;
    let hot = 0;
    const plain = fight(start(setup({ enemies: [CORVETTE, CORVETTE] })), 30 * 20, [], (t) => {
      low = Math.min(low, t.state.combat.shield);
      hot = Math.max(hot, t.state.systems.heat);
    });
    const max = shipStats(content, plain.state).shieldMax * 1000;
    expect(low).toBeLessThan(max);
    expect(hot).toBeGreaterThan(0);
    low = Infinity;
    hot = 0;
    const taken: GameEvent[] = [];
    fight(start(setup({ enemies: [CORVETTE, CORVETTE], cheats: { keepHull: false, endlessArcshell: true, noHeat: true } })), 30 * 20, taken, (t) => {
      low = Math.min(low, t.state.combat.shield);
      hot = Math.max(hot, t.state.systems.heat, t.state.systems.overheatedTick ?? 0);
    });
    expect(taken.some((e) => e.type === 'ShipHit')).toBe(true);
    expect(low).toBe(max);
    expect(hot).toBe(0);
  });

  it('Respawn posts fresh hostiles ahead of the ship where it is now; a boss gets a new encounter', () => {
    let t = fight(start(setup({ enemies: [SKIRMISHER, GNAT] })), 30 * 8);
    const before = testerFoesLeft(t).map((f) => f.id);
    t = respawnTester(content, t);
    const after = testerFoesLeft(t);
    expect(t.posts).toBe(2);
    expect(after.map((f) => f.def)).toEqual([SKIRMISHER, GNAT]);
    expect(after.some((f) => before.includes(f.id))).toBe(false);
    expect(after[0]!.x).toBe(t.state.ship.x + 260);
    expect(after[0]!.hull).toBe(content.enemies.get(SKIRMISHER)!.hull * 1000);
    expect(t.state.target).toBe(after[0]!.id);

    let b = start(setup({ enemies: [GLASSMOTHER] }));
    expect(b.state.encounter.scripted.map((e) => e.id)).toEqual([testerBossEncounter(1)]);
    b = fight(b, 90);
    b = respawnTester(content, b);
    expect(b.state.encounter.scripted.map((e) => e.id)).toEqual([testerBossEncounter(2)]);
    expect(b.state.encounter.enemy).toBeNull();
    expect(b.state.encounter.wing).toEqual([]);
  });

  it("takes only the fight's commands", () => {
    const t = start(setup());
    for (const body of [{ type: 'Dock', station: 'station.anchor.dock-nine' }, { type: 'StartMining' }, { type: 'Jump', gate: 'x' }, { type: 'BuyModule', module: AC }] as const) {
      expect(testerCommand(content, t, { ...body, id: `x.${body.type}` } as never)).toMatchObject({ ok: false, code: 'tester-open' });
    }
    expect(testerCommand(content, t, { type: 'SetFiring', firing: true, id: 'x.fire' }).ok).toBe(true);
  });
});

describe('combat tester: the player\'s game and save are never touched', () => {
  function realGame(): { state: GameState; text: string } {
    let s = must(content, createNewGame(content), { type: 'SkipTutorial' } as never);
    s = { ...s, credits: 4321, wallClockMs: 1_700_000_000_000 };
    return { state: s, text: encodeSave(s, 7, 1_700_000_000_000, content) };
  }

  it('flies its own state through Game: the real state and its listeners see nothing, and no save is written', async () => {
    const { text } = realGame();
    const store = new MemorySaveStore();
    await store.write('save.slot-a', text);
    let writes = 0;
    const counting = { read: (k: string) => store.read(k), write: (k: string, v: string) => { writes++; return store.write(k, v); }, remove: (k: string) => store.remove(k) };
    const saves = new SaveService(counting, content, () => 1_800_000_000_000);
    const loaded = (await saves.load()).save!;
    const game = new Game(content, loaded.state, 't');
    const real = game.state;
    const realHash = hash(real);
    const realEvents: GameEvent[] = [];
    const flown: GameEvent[] = [];
    const changes: string[] = [];
    game.subscribe((e) => realEvents.push(...e));
    game.flight.subscribe((e) => flown.push(...e));
    game.onTester((c) => changes.push(c.kind));

    expect(game.savesHeld).toBe(false);
    expect(game.openTester(setup({ enemies: [GNAT, SKIRMISHER], cheats: { keepHull: true, endlessArcshell: true, noHeat: true } })).ok).toBe(true);
    expect(game.testerOpen).toBe(true);
    expect(game.savesHeld).toBe(true);
    expect(game.flight.state.sectorId).toBe(SIM_SECTOR);
    expect(game.flight.state.hullId).toBe(WASP);
    // Every write path the app has, tried while the tester flies: none reaches the store.
    expect(saveUnlessHeld(saves, game)).toBeNull();
    expect(game.dispatch({ type: 'Dock', station: 'station.anchor.dock-nine' } as never)).toMatchObject({ ok: false, code: 'tester-open' });
    expect(game.openSim('basic')).toMatchObject({ ok: false, code: 'tester-open' });
    expect(game.dispatch({ type: 'SetFiring', firing: true }).ok).toBe(true);
    expect(game.aim({ type: 'SetAim', point: { x: SIM_START.x + 200, y: SIM_START.y } }).ok).toBe(true);
    expect(game.aim({ type: 'FireGroups', groups: ['right', 'centre'] }).ok).toBe(true);
    for (let i = 0; i < 300; i++) {
      game.step(HOLD);
      if (i % 50 === 0) expect(saveUnlessHeld(saves, game)).toBeNull();
    }
    game.respawnTester();
    game.openTester(game.testerRound!.setup);
    for (let i = 0; i < 60; i++) game.step(HOLD);
    expect(flown.length).toBeGreaterThan(0);
    game.closeTester();

    expect(changes).toEqual(['opened', 'respawned', 'opened', 'closed']);
    expect(writes).toBe(0);
    expect(await store.read('save.slot-a')).toBe(text);
    expect(await store.read('save.slot-b')).toBeNull();
    expect(game.state).toBe(real);
    expect(hash(game.state)).toBe(realHash);
    expect(realEvents).toEqual([]);
    expect(game.flight.state).toBe(real);
    expect(game.savesHeld).toBe(false);
    // Once it is closed the game saves as before.
    expect(await saveUnlessHeld(saves, game)).toBe(true);
    expect(writes).toBe(1);
  });

  it('a save carrying tester options is refused on load; a real save loads without them', () => {
    const { state, text } = realGame();
    expect(decodeSave(text, content).ok).toBe(true);
    const envelope = JSON.parse(text) as { payload: string; checksum: string };
    const payload = JSON.parse(envelope.payload) as Record<string, unknown>;
    const tampered = (extra: (p: Record<string, unknown>) => Record<string, unknown>): string => {
      const p = JSON.stringify(extra(structuredClone(payload)));
      return JSON.stringify({ ...envelope, payload: p, checksum: checksum(p) });
    };
    const cheats = { keepHull: true, endlessArcshell: true, noHeat: true };
    for (const bad of [
      tampered((p) => ({ ...p, cheats })),
      tampered((p) => ({ ...p, tester: { cheats } })),
      tampered((p) => ({ ...p, keepHull: true })),
      tampered((p) => ({ ...p, combat: { ...(p['combat'] as object), keepHull: true } })),
    ]) {
      expect(decodeSave(bad, content)).toMatchObject({ ok: false, code: 'corrupt' });
    }
    // The state a real save loads into has no tester fields, so a loaded game runs under the game's own rules.
    const loaded = decodeSave(text, content);
    expect(loaded.ok && JSON.stringify(loaded.value.state)).not.toMatch(/keepHull|endlessArcshell|noHeat|tester/i);
    expect(state.combat).not.toHaveProperty('keepHull');
  });
});

describe('combat tester: setup screen and readout views', () => {
  it('groups enemies by kind and back, swaps hulls with their Standard guns, and shows the domain\'s reasons', () => {
    const s = setup({ enemies: [GNAT, GNAT, SKIRMISHER] });
    const d = setupDraft(s);
    expect(d.groups).toEqual([{ def: GNAT, count: 2 }, { def: SKIRMISHER, count: 1 }]);
    expect(draftSetup(d)).toEqual(s);
    const kestrel = withHull(content, d, KESTREL);
    expect(kestrel.fit).toEqual(standardFit(content, KESTREL));
    expect(withHull(content, d, 'hull.nope')).toBe(d);
    expect(withModule(d, 'weapon-1', null).fit).not.toHaveProperty('weapon-1');
    expect(withModule(d, 'weapon-1', RAIL).fit['weapon-1']).toBe(RAIL);
    const v = testerSetupView(content, d);
    expect(v.hulls).toHaveLength(content.hulls.size);
    expect(v.foes).toHaveLength(testerFoes(content).length);
    expect(v.foes.find((f) => f.id === CROWNBREAKER)?.label).toBe('Crownbreaker (boss)');
    expect(v.slots.map((x) => x.label)).toEqual(['Gun 1 · nose', 'Gun 2 · left', 'Gun 3 · right', 'Gun 4 · turret', 'Gun 5 · turret', 'Gun 6 · main', 'Utility 1', 'Utility 2', 'Utility 3', 'Sigil 1', 'Sigil 2']);
    expect(v.foeCount).toBe(3);
    expect(v.blocker).toBeNull();
    expect(testerSetupView(content, withModule(withHull(content, d, KESTREL), 'weapon-1', RAIL)).blocker).toMatch(/Size M/);
    expect(testerSetupView(content, { ...d, groups: [{ def: CROWNBREAKER, count: 1 }, { def: GNAT, count: 1 }] }).blocker).toBe('A boss fights alone');
  });

  it('keeps the last few combat events in words, adding up hits on one hostile', () => {
    const t = start(setup({ enemies: [SKIRMISHER] }));
    const names = noteNames(content, t.state, new Map());
    const id = testerFoesLeft(t)[0]!.id;
    let log = pushTesterLog([], names, 10, [{ type: 'HostileHit', enemy: id, shield: 12000, hull: 0, deflected: 0, damageType: 'kinetic' }]);
    log = pushTesterLog(log, names, 12, [{ type: 'HostileHit', enemy: id, shield: 3000, hull: 4000, deflected: 0, damageType: 'kinetic' }]);
    expect(log.map((e) => e.text)).toEqual(['You hit Red Wake skirmisher: 15 Arcshell, 4 hull']);
    log = pushTesterLog(log, names, 13, [
      { type: 'ShotMissed', shooter: 'player', target: id, gun: 0, tick: 13, pass: 'left' },
      { type: 'ShotMissed', shooter: id, target: 'player', gun: 0, tick: 13, pass: 'over' },
      { type: 'VolleyDodged', enemy: id, side: 'left' },
      { type: 'ShipHit', shield: 5000, hull: 0 },
      { type: 'EnemyDestroyed', enemy: id, bounty: 0 },
    ]);
    expect(log.map((e) => e.text)).toEqual(['You hit Red Wake skirmisher: 15 Arcshell, 4 hull', 'You missed Red Wake skirmisher', 'Red Wake skirmisher missed you', "Dodged Red Wake skirmisher's volley", 'You took 5 Arcshell', 'Red Wake skirmisher destroyed']);
    // Hits a second apart start a new line; the readout keeps the newest few.
    log = pushTesterLog(log, names, 100, [{ type: 'HostileHit', enemy: id, shield: 1000, hull: 0, deflected: 0, damageType: 'kinetic' }]);
    expect(log).toHaveLength(TESTER_LOG_LINES);
    expect(log.at(-1)!.text).toBe('You hit Red Wake skirmisher: 1 Arcshell');
    expect(pushTesterLog(log, names, 101, [{ type: 'Strafed', side: 'left' } as never])).toEqual(log);
  });

  it('is on in this candidate build, with plain words and no em dashes', () => {
    expect(COMBAT_TESTER).toBe(true);
    for (const w of Object.values(TESTER_WORDS)) {
      expect(w).not.toMatch(/—/);
      expect(w.length).toBeLessThanOrEqual(60);
    }
  });
});
