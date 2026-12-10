import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cradleCardLine, cradleHud, cradleRefusal, cradleRefusalShort, cradleToast, CRADLE_LESSON, CRADLE_REFUSAL_CODES, CRADLE_REFUSALS, CRADLE_WORDS, rockSaleView } from '../../src/application/cradle-hud.ts';
import { selectCradle, type CradleView } from '../../src/application/cradle-views.ts';
import { EventNews } from '../../src/application/event-news.ts';
import { actionBar, targetInfo } from '../../src/application/hud-views.ts';
import { selectHud, selectTarget, type TargetView } from '../../src/application/selectors.ts';
import { draftSetup, foeRowMin, setupDraft } from '../../src/application/tester-views.ts';
import { cueForEvent, extraCuesForEvent, MIN_GAP_MS, ROCK_SALE_CUE } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { MOON_ROCK } from '../../src/domain/falserocks.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { SIM_COMMANDS, SIM_START } from '../../src/domain/sim.ts';
import type { AsteroidState, GameEvent, GameState } from '../../src/domain/state.ts';
import { fieldRocks, NO_CHEATS, standardFit, startTester, stepTester, testerBlocker, testerCommand, TESTER_COMMANDS, TESTER_FIELD, TESTER_MINING_TOOL, withMiningTools, type TesterRound, type TesterSetup } from '../../src/domain/tester.ts';
import { enterSector } from '../../src/domain/world.ts';
import { cmd, must, openWorld } from './helpers.ts';

/**
 * M7-WORLDBREAKER-03, ticket 3 of rock capture: the controls and words on top of the rules (src/application/cradle-hud.ts):
 * the GRAB / LET GO button and CRUSH, the target card's line, the toasts and refusals, the Market's sell-whole row, the
 * sounds, and the combat tester's rock field (grab commands allowed there, deterministic). Every yes or no the controls
 * show is the command's own answer.
 */
const content = bundledContent();
const WB = 'hull.union.worldbreaker';
const CROWN = 'sector.kepler.ore-crown';
const CUTTER = 'module.mining.laser-mk2';
const AC = 'module.weapon.autocannon-mk1';
const R = content.hulls.get(WB)!.collisionRadius;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const EM_DASH = /[—–]/;
const hash = (s: unknown): string => createHash('sha256').update(JSON.stringify(s)).digest('hex');

/** A Worldbreaker with four Mk II cutters and an autocannon, past the tutorial, in the Ore Crown, no raids due. */
function worldbreaker(tools = true): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = enterSector(content, s, CROWN, 0, 0, 0, []);
  const hull = content.hulls.get(WB)!;
  const modules: Record<string, string> = { 'module-instance.605': AC };
  const fit: Record<string, string> = { 'weapon-1': 'module-instance.605' };
  if (tools) for (let i = 1; i <= 4; i++) { modules[`module-instance.60${i}`] = CUTTER; fit[`mining-${i}`] = `module-instance.60${i}`; }
  return {
    ...s,
    hullId: WB,
    shipName: hull.name,
    credits: 1000,
    cargo: {},
    modules,
    fit,
    fitVersion: s.fitVersion + 1,
    nextInstance: 606,
    openedSpots: [],
    spotFees: {},
    fireModes: {},
    combat: { ...s.combat, hull: hull.base.hull * 1000, shield: hull.base.shield * 1000 },
    encounter: { ...s.encounter, nextSpawnTick: null },
  };
}

const traded = (s: GameState) => (a: AsteroidState): boolean => content.sectors.get(s.sectorId)!.stations[0]!.market[a.resource] !== undefined;

/** Whole rocks of `kind` with open space round them, by id. */
function lonely(s: GameState, kind: AsteroidState['kind'], pred: (a: AsteroidState) => boolean = () => true): AsteroidState[] {
  const sector = content.sectors.get(s.sectorId)!;
  return [...s.asteroids]
    .filter((a) => a.kind === kind && a.remaining === a.initialYield && a.id !== MOON_ROCK && pred(a))
    .filter((a) => sector.stations.every((st) => Math.hypot(st.x - a.x, st.y - a.y) > 1500) && Math.hypot(a.x - sector.start.x, a.y - sector.start.y) > 900)
    .filter((a) => s.asteroids.every((b) => b.id === a.id || Math.hypot(b.x - a.x, b.y - a.y) > a.radius + b.radius + 2 * R + 250))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** Stopped `gap` units from the rock's surface, nose (north) on it, the rock selected. */
function noseOn(s: GameState, rock: AsteroidState, gap = 10): GameState {
  return { ...s, ship: { x: rock.x, y: rock.y + rock.radius + R + gap, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 }, target: rock.id };
}

const attempt = (s: GameState, body: Parameters<typeof cmd>[0]): ReturnType<typeof applyCommand> => applyCommand(content, s, cmd(body));

function after(s: GameState, body: Parameters<typeof cmd>[0], events: GameEvent[] = []): GameState {
  const r = attempt(s, body);
  if (!r.ok) throw new Error(`${body.type}: ${r.code}`);
  events.push(...r.value.events);
  return r.value.state;
}

function docked(s: GameState): GameState {
  const st = content.sectors.get(s.sectorId)!.stations[0]!;
  return must(content, must(content, { ...s, ship: { ...s.ship, x: st.x, y: st.y, vx: 0, vy: 0 } }, { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
}

describe('words', () => {
  it('words every refusal code the cradle commands can send, in full and in a toast\'s few words, with no em dashes', () => {
    // The codes, read from the domain: the blocker types in src/domain/cradle.ts and the literal ids in commands.ts.
    const cradle = readFileSync(new URL('../../src/domain/cradle.ts', import.meta.url), 'utf8');
    const commands = readFileSync(new URL('../../src/domain/commands.ts', import.meta.url), 'utf8');
    const sent = new Set<string>();
    for (const m of cradle.matchAll(/export type \w+Blocker = ([^;]+);/g)) for (const c of m[1]!.matchAll(/'([a-z-]+)'/g)) sent.add(c[1]!);
    for (const m of commands.matchAll(/'cradle\.([a-z-]+)'/g)) sent.add(m[1]!);
    expect(sent.size).toBeGreaterThanOrEqual(15);
    for (const code of sent) expect(CRADLE_REFUSAL_CODES).toContain(code);
    expect(CRADLE_REFUSAL_CODES).toHaveLength(18);
    for (const code of CRADLE_REFUSAL_CODES) {
      const w = CRADLE_REFUSALS[code];
      expect(w.text.length, code).toBeGreaterThan(3);
      expect(w.short.split(/\s+/).length, code).toBeLessThanOrEqual(8);
      expect(EM_DASH.test(w.text) || EM_DASH.test(w.short), code).toBe(false);
      expect(cradleRefusal(`cradle.${code}`)).toBe(w.text);
      expect(cradleRefusalShort(`cradle.${code}`)).toBe(w.short);
    }
  });

  it('passes any other message through as it came', () => {
    expect(cradleRefusal('Not enough credits')).toBe('Not enough credits');
    expect(cradleRefusal('cradle.unheard-of')).toBe('cradle.unheard-of');
    expect(cradleRefusalShort('Not enough credits')).toBeUndefined();
    expect(cradleRefusalShort('cradle.')).toBeUndefined();
  });

  it('the buttons, lines and the parked lesson: no em dashes, the lesson\'s references closed and within budget', () => {
    for (const w of Object.values(CRADLE_WORDS)) expect(EM_DASH.test(w), w).toBe(false);
    for (const w of Object.values(CRADLE_LESSON)) {
      expect(EM_DASH.test(w)).toBe(false);
      expect(w.split('[[').length).toBe(w.split(']]').length);
    }
    expect(CRADLE_LESSON.text.split(/\s+/).length).toBeLessThanOrEqual(14);
    expect(CRADLE_LESSON.detail.split(/\s+/).length).toBeLessThanOrEqual(30);
  });
});

describe('the GRAB / LET GO button and CRUSH', () => {
  it('shows nothing on a hull without jaws, with nothing selected, or docked', () => {
    const plain = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    expect(selectHud(content, plain).cradle).toBeNull();
    const s = worldbreaker();
    expect(cradleHud(content, { ...s, target: null })).toBeNull();
    const rock = lonely(s, 'large', traded(s))[0]!;
    const held = after(noseOn(s, rock), { type: 'GrabRock', rock: rock.id });
    expect(cradleHud(content, docked(held))).toBeNull();
  });

  it('GRAB is the command\'s own answer: enabled exactly when GrabRock goes through, greyed with its refusal when not', () => {
    const s = worldbreaker();
    const rock = lonely(s, 'medium')[0]!;
    const cases: [GameState, string | null][] = [
      [noseOn(s, rock), null],
      [{ ...noseOn(s, rock), ship: { ...noseOn(s, rock).ship, vx: 40 } }, 'too-fast'],
      [noseOn(s, rock, 400), 'out-of-reach'],
      [{ ...noseOn(s, rock), ship: { ...noseOn(s, rock).ship, heading: Math.PI } }, 'not-ahead'],
      [{ ...noseOn(s, rock), asteroids: s.asteroids.map((a) => (a.id === rock.id ? { ...a, remaining: a.remaining - 1 } : a)) }, 'cut'],
    ];
    for (const [state, code] of cases) {
      const g = cradleHud(content, state)!.grip!;
      expect(g.kind).toBe('grab');
      expect(g.label).toBe('GRAB');
      expect(g.blocker).toBe(code);
      expect(g.enabled).toBe(code === null);
      const r = attempt(state, { type: 'GrabRock', rock: rock.id });
      expect(r.ok).toBe(code === null);
      if (!r.ok) {
        expect(r.code).toBe(code);
        expect(g.reason).toBe(cradleRefusal(r.detail));
      }
    }
  });

  it('holding a rock: LET GO (held to confirm) and CRUSH, then STOP while crushing; CRUSH greyed with no cutters', () => {
    const s = worldbreaker();
    const rock = lonely(s, 'medium')[0]!;
    const held = after(noseOn(s, rock), { type: 'GrabRock', rock: rock.id });
    const hud = cradleHud(content, held)!;
    expect(hud.grip).toMatchObject({ kind: 'let-go', label: 'LET GO', enabled: true, hold: true });
    expect(hud.crush).toMatchObject({ kind: 'crush', label: 'CRUSH', enabled: true });
    const crushing = after(held, { type: 'CrushRock', on: true });
    expect(cradleHud(content, crushing)!.crush).toMatchObject({ kind: 'uncrush', label: 'STOP', enabled: true });
    const bare = worldbreaker(false);
    const heldBare = after(noseOn(bare, rock), { type: 'GrabRock', rock: rock.id });
    const crush = cradleHud(content, heldBare)!.crush!;
    const r = attempt(heldBare, { type: 'CrushRock', on: true });
    expect(r).toMatchObject({ ok: false, code: 'no-tool' });
    if (!r.ok) expect(crush).toMatchObject({ kind: 'crush', enabled: false, reason: cradleRefusal(r.detail) });
  });

  it('CRUSH takes the mining button: with the rock target, with nothing selected, and a free slot beside anything else', () => {
    const s = worldbreaker();
    const rock = lonely(s, 'medium')[0]!;
    const other = lonely(s, 'small')[0]!;
    const held = after(noseOn(s, rock), { type: 'GrabRock', rock: rock.id });
    const crush = cradleHud(content, held)!.crush!;
    // Nothing selected (the caught rock left the field and the selection with it).
    expect(held.target).toBeNull();
    expect(actionBar(selectTarget(content, held), crush).primary!.action.kind).toBe('crush');
    // Another rock selected: CRUSH replaces MINE (the tools are on the rock in the jaws).
    const onRock = selectTarget(content, { ...held, target: other.id })!;
    expect(onRock.action.kind).toBe('crush');
    expect(actionBar(onRock, crush).primary!.action.kind).toBe('crush');
    expect(actionBar(onRock, crush).extras.filter((x) => x.action.kind === 'crush')).toHaveLength(0);
    // Something else selected: CRUSH keeps a free slot so the cutters can always be stopped.
    const dock: { -readonly [K in keyof TargetView]: TargetView[K] } = { ...onRock, action: { kind: 'dock', label: 'DOCK', enabled: true, reason: '' } };
    delete dock.secondary;
    delete dock.tertiary;
    const bar = actionBar(dock, crush);
    expect(bar.primary!.action.kind).toBe('dock');
    expect(bar.extras.map((x) => x.action.kind)).toEqual(['crush']);
    // Without a rock held nothing changes.
    expect(actionBar(dock, null).extras).toHaveLength(0);
  });
});

describe('the target card line', () => {
  it('says the rock fits, its units and ore; or why not; units only when the card may show them', () => {
    const s = worldbreaker();
    const rock = lonely(s, 'medium')[0]!;
    const ore = content.resources.get(rock.resource)!.name.toLowerCase().replace(/ ore$/, '');
    const near = noseOn(s, rock);
    const view = selectCradle(content, near);
    expect(cradleCardLine(content, near, view, true)).toBe(`Fits the jaws · ${rock.initialYield} ${ore}`);
    // In the jaws' reach the units read even past the card's own range; out of reach, only when the card may show them.
    expect(cradleCardLine(content, near, view, false)).toBe(`Fits the jaws · ${rock.initialYield} ${ore}`);
    const farOff = noseOn(s, rock, 400);
    expect(cradleCardLine(content, farOff, selectCradle(content, farOff), false)).toBe('Fits the jaws');
    // Still fits when the pilot has only to fly closer, slower or nose on.
    const far = noseOn(s, rock, 400);
    expect(cradleCardLine(content, far, selectCradle(content, far), true)).toBe(`Fits the jaws · ${rock.initialYield} ${ore}`);
    // Why not: cut, jaws full.
    const cut = { ...near, asteroids: s.asteroids.map((a) => (a.id === rock.id ? { ...a, remaining: a.remaining - 1 } : a)) };
    expect(cradleCardLine(content, cut, selectCradle(content, cut), true)).toBe('Already cut');
    const other = lonely(s, 'small')[0]!;
    const held = { ...after(near, { type: 'GrabRock', rock: rock.id }), target: other.id };
    expect(cradleCardLine(content, held, selectCradle(content, held), true)).toBe('Jaws full');
    // On the card, through the selector, with the tow icon.
    const info = targetInfo(selectTarget(content, near)!);
    expect(JSON.stringify(info)).toContain('Fits the jaws');
  });

  it('says "core found" when a deep scan found a sealed core', () => {
    const s = worldbreaker();
    const rock = lonely(s, 'large')[0]!;
    const near = noseOn(s, rock);
    const view: CradleView = { ...selectCradle(content, near), grab: { rock: rock.id, blocker: null, units: 48, coreFound: true } };
    expect(cradleCardLine(content, near, view, true)).toMatch(/^Fits the jaws · 48 [a-z]+( [a-z]+)? · core found$/);
  });

  it('nothing on a hull without jaws', () => {
    const plain = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    const rock = plain.asteroids.find((a) => a.remaining === a.initialYield && a.id !== MOON_ROCK)!;
    expect(selectTarget(content, { ...plain, target: rock.id })!.cradle).toBeUndefined();
  });
});

describe('toasts', () => {
  const rock = 'asteroid.1';
  const res = 'resource.ferrite-ore';
  const events: GameEvent[] = [
    { type: 'RockGrabbed', rock, resource: res, kind: 'large', units: 120, core: true },
    { type: 'RockChipped', rock, units: 4, left: 116 },
    { type: 'RockCracked', rock, resource: res, units: 50 },
    { type: 'RockReleased', rock, resource: res, units: 80, reason: 'let-go' },
    { type: 'RockReleased', rock, resource: res, units: 80, reason: 'towed' },
    { type: 'CrushStarted', rock },
    { type: 'CrushStopped', rock, reason: 'cargo-full' },
    { type: 'CrushStopped', rock, reason: 'no-tool' },
    { type: 'RockCrushed', rock, resource: res, coreLost: true },
    { type: 'RockDelivered', station: 'station.x', rock, resource: res, units: 120, credits: 4321, core: { resource: res, units: 6 } },
  ];

  it('one for each cradle event, short and without em dashes', () => {
    for (const e of events) {
      const t = cradleToast(content, e, true)!;
      expect(t, e.type).not.toBeNull();
      expect(EM_DASH.test(t.text) || EM_DASH.test(t.short)).toBe(false);
      expect(t.short.split(/\s+/).length).toBeLessThanOrEqual(8);
    }
    expect(cradleToast(content, events[0]!, true)!.text).toContain('A sealed core came with it.');
    expect(cradleToast(content, events[9]!, true)!.short).toBe('Sold whole · +4,321 Cr');
  });

  it('in the game\'s news: a rock sold whole is told once (not also as a plain sale), and only the first chip off a rock', () => {
    const s0 = worldbreaker();
    const big = lonely(s0, 'large', traded(s0))[0]!;
    const d = docked(after(noseOn(s0, big), { type: 'GrabRock', rock: big.id }));
    const sold: GameEvent[] = [];
    const s1 = after(d, { type: 'SellRock', quoteVersion: d.markets[d.dockedAt!]!.version }, sold);
    const news = new EventNews(content);
    const told = news.read(s1, sold, false).map((n) => n.text);
    expect(told.filter((t) => t.startsWith('Sold whole:'))).toHaveLength(1);
    expect(told.filter((t) => t.startsWith('Sold ') && !t.startsWith('Sold whole'))).toHaveLength(0);
    const chips = news.read(s1, [events[1]!, { ...events[1]!, units: 2, left: 114 } as GameEvent], false).map((n) => n.text);
    expect(chips.filter((t) => t.startsWith('The rock took the hit'))).toHaveLength(1);
    expect(news.read(s1, [events[1]!], false).filter((n) => n.text.startsWith('The rock took the hit'))).toHaveLength(0);
  });

  it('quiet for a crush stopped by hand or by docking, and for every chip after the first', () => {
    expect(cradleToast(content, { type: 'CrushStopped', rock, reason: 'manual' }, true)).toBeNull();
    expect(cradleToast(content, { type: 'CrushStopped', rock, reason: 'docked' }, true)).toBeNull();
    expect(cradleToast(content, events[1]!, false)).toBeNull();
  });
});

describe('the Market\'s sell-whole row', () => {
  it('quotes the SellRock answer; the button\'s version sells, a stale one is refused', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'large', traded(s0))[0]!;
    const d = docked(after(noseOn(s0, rock), { type: 'GrabRock', rock: rock.id }));
    const v = rockSaleView(content, d)!;
    const quote = selectCradle(content, d).sale!.quote!;
    expect(v.enabled).toBe(true);
    expect(v.blocked).toBeNull();
    expect(v.label).toBe(`Sell whole · +${quote.total.toLocaleString('en-US')} Cr`);
    expect(v.line).toContain(`${rock.initialYield}`);
    expect(v.line).not.toContain('Cr');
    // With a brokerage fee the line says what the market keeps.
    const fee = { ...selectCradle(content, d), sale: { ...selectCradle(content, d).sale!, quote: { ...quote, fee: 12, total: quote.gross - 12 } } };
    expect(rockSaleView(content, d, fee)!.line).toContain('less 12 brokerage');
    expect(rockSaleView(content, d, fee)!.label).toBe(`Sell whole · +${(quote.gross - 12).toLocaleString('en-US')} Cr`);
    expect(v.quoteVersion).toBe(d.markets[d.dockedAt!]!.version);
    const events: GameEvent[] = [];
    const sold = after(d, { type: 'SellRock', quoteVersion: v.quoteVersion }, events);
    expect(sold.credits).toBe(d.credits + quote.total);
    expect(events.map((e) => e.type)).toContain('RockDelivered');
    expect(rockSaleView(content, sold)).toBeNull();
    // A quote made before the market moved is refused, and nothing changes.
    const moved = { ...d, markets: { ...d.markets, [d.dockedAt!]: { ...d.markets[d.dockedAt!]!, version: v.quoteVersion + 1 } } };
    const r = attempt(moved, { type: 'SellRock', quoteVersion: v.quoteVersion });
    expect(r).toMatchObject({ ok: false, code: 'stale-quote' });
  });

  it('greyed with its reason where the ore is not bought; nothing in flight', () => {
    const s0 = worldbreaker();
    const rock = lonely(s0, 'large', traded(s0))[0]!;
    const held = after(noseOn(s0, rock), { type: 'GrabRock', rock: rock.id });
    expect(rockSaleView(content, held)).toBeNull();
    const d = docked(held);
    const foreign = { ...d, systems: { ...d.systems, cradle: { ...d.systems.cradle!, resource: 'resource.xenon-gas' } } };
    const v = rockSaleView(content, foreign)!;
    expect(v.enabled).toBe(false);
    expect(v.blocked).toBe(CRADLE_REFUSALS['not-traded'].text);
    expect(v.label).toBe('Sell whole');
  });
});

describe('sounds', () => {
  const cues = new Set((JSON.parse(readFileSync(new URL('../../content/audio.json', import.meta.url), 'utf8')) as { cues: { id: string }[] }).cues.map((c) => c.id));
  it('the clamp, cutters, release, hand-over and sale, chips and cracks each have a cue that exists', () => {
    const rock = 'asteroid.1';
    const res = 'resource.ferrite-ore';
    const want: [GameEvent, string | null][] = [
      [{ type: 'RockGrabbed', rock, resource: res, kind: 'medium', units: 40, core: false }, 'mining.jaws-clamp'],
      [{ type: 'RockChipped', rock, units: 2, left: 38 }, 'mining.rock-chip'],
      [{ type: 'RockCracked', rock, resource: res, units: 20 }, 'mining.rock-crack'],
      [{ type: 'RockReleased', rock, resource: res, units: 40, reason: 'let-go' }, 'mining.jaws-release'],
      [{ type: 'CrushStarted', rock }, 'mining.rock-crush'],
      [{ type: 'CrushStopped', rock, reason: 'manual' }, null],
      [{ type: 'RockCrushed', rock, resource: res, coreLost: false }, null],
      [{ type: 'RockDelivered', station: 'station.x', rock, resource: res, units: 40, credits: 100, core: null }, 'mining.rock-handover'],
    ];
    for (const [e, cue] of want) {
      expect(cueForEvent(e), e.type).toBe(cue);
      if (cue !== null) expect(cues.has(cue), cue).toBe(true);
    }
    expect(extraCuesForEvent(want[7]![0])).toEqual([ROCK_SALE_CUE]);
    expect(cues.has(ROCK_SALE_CUE)).toBe(true);
    expect(MIN_GAP_MS['mining.rock-chip']).toBeGreaterThan(0);
  });
});

describe('the combat tester\'s rock field', () => {
  const setup = (over: Partial<TesterSetup> = {}): TesterSetup => ({ hull: WB, fit: standardFit(content, WB), enemies: [], distance: 500, cheats: NO_CHEATS, rockField: true, ...over });
  const start = (over: Partial<TesterSetup> = {}): TesterRound => {
    const r = startTester(content, setup(over), 0);
    if (!r.ok) throw new Error(r.detail);
    return r.value;
  };

  it('allows no enemies only with the field on, and refuses a bad option', () => {
    expect(testerBlocker(content, setup())).toBeNull();
    expect(testerBlocker(content, setup({ rockField: false }))).toBe('Pick at least one enemy');
    expect(testerBlocker(content, setup({ rockField: undefined }))).toBe('Pick at least one enemy');
    expect(testerBlocker(content, setup({ rockField: 'yes' as unknown as boolean }))).toBe('Bad options');
    expect(testerBlocker(content, setup({ rockField: 1 as unknown as boolean }))).toBe('Bad options');
    expect(startTester(content, setup({ rockField: 'yes' as unknown as boolean }), 0)).toMatchObject({ ok: false, code: 'tester-bad-setup' });
  });

  it('lays whole rocks of the arena\'s own ahead of the nose: three meteoroids, three rocks and a boulder, none alive', () => {
    const t = start();
    const s = t.state;
    expect(testerBlocker(content, t.setup)).toBeNull();
    expect(s.encounter.enemy).toBeNull();
    for (const place of TESTER_FIELD) {
      const rock = s.asteroids.find((a) => a.x === SIM_START.x + place.dx && a.y === SIM_START.y + place.dy)!;
      expect(rock, `${place.dx},${place.dy}`).toBeDefined();
      expect(rock.kind).toBe(place.kind);
      expect(rock.remaining).toBe(rock.initialYield);
      const blocker = selectCradle(content, { ...s, target: rock.id }).grab!.blocker;
      expect(['alive', 'cut', 'too-big', 'no-rock']).not.toContain(blocker);
    }
    // Ids are unique, and no cover rock sits on a field rock.
    expect(new Set(s.asteroids.map((a) => a.id)).size).toBe(s.asteroids.length);
    const field = fieldRocks(content, new Set());
    expect(field).toHaveLength(TESTER_FIELD.length);
    // The first meteoroid is in the jaws' reach from the start.
    const first = s.asteroids.find((a) => a.x === SIM_START.x + TESTER_FIELD[0]!.dx && a.y === SIM_START.y)!;
    expect(selectCradle(content, { ...s, target: first.id }).grab!.blocker).toBeNull();
  });

  it('fills empty mining slots with mining tools while power lasts; a hull without mining slots keeps its fit', () => {
    const t = start();
    const tools = Object.entries(t.state.fit).filter(([slot]) => slot.startsWith('mining-')).map(([, inst]) => t.state.modules[inst]);
    expect(tools.length).toBeGreaterThan(0);
    for (const m of tools) expect(m).toBe(TESTER_MINING_TOOL);
    const wasp = 'hull.helix.wasp';
    expect(withMiningTools(content, wasp, standardFit(content, wasp))).toEqual(standardFit(content, wasp));
    // Without the field the fit is exactly the setup's.
    const plain = start({ rockField: false, enemies: ['enemy.scavenger.gnat'] });
    expect(Object.keys(plain.state.fit).filter((slot) => slot.startsWith('mining-'))).toHaveLength(0);
  });

  it('takes the grab commands and still refuses the rest', () => {
    expect(TESTER_COMMANDS.has('GrabRock') && TESTER_COMMANDS.has('ReleaseRock') && TESTER_COMMANDS.has('CrushRock')).toBe(true);
    for (const type of SIM_COMMANDS) expect(TESTER_COMMANDS.has(type)).toBe(true);
    const t = start();
    for (const body of [{ type: 'SellRock', quoteVersion: 0 }, { type: 'Dock', station: 'station.x' }, { type: 'SkipTutorial' }] as const) {
      expect(testerCommand(content, t, cmd(body as Parameters<typeof cmd>[0]))).toMatchObject({ ok: false, code: 'tester-open' });
    }
  });

  it('grab, crush into the hold (kept in the field, credits still pinned), let go; deterministic replay', () => {
    const script = (): { hashes: string[]; events: string[]; final: TesterRound } => {
      let t = start();
      const first = t.state.asteroids.find((a) => a.x === SIM_START.x + TESTER_FIELD[0]!.dx && a.y === SIM_START.y)!;
      const hashes: string[] = [];
      const events: string[] = [];
      const command = (c: Command): void => {
        const r = testerCommand(content, t, c);
        if (!r.ok) throw new Error(`${c.type}: ${r.code}`);
        t = r.value.round;
        events.push(...r.value.events.map((e) => e.type));
        hashes.push(hash(t.state));
      };
      const step = (n: number, input: FlightInput = HOLD): void => {
        for (let i = 0; i < n; i++) {
          const r = stepTester(content, t, input);
          t = r.round;
          events.push(...r.events.map((e) => e.type));
        }
        hashes.push(hash(t.state));
      };
      command({ type: 'GrabRock', rock: first.id, id: 'tester-cmd.1' } as Command);
      step(15);
      command({ type: 'CrushRock', on: true, id: 'tester-cmd.2' } as Command);
      step(60);
      command({ type: 'CrushRock', on: false, id: 'tester-cmd.3' } as Command);
      step(15, { thrust: { x: 1, y: 0 }, brake: false });
      command({ type: 'ReleaseRock', id: 'tester-cmd.4' } as Command);
      step(10);
      return { hashes, events, final: t };
    };
    const a = script();
    const b = script();
    expect(a.hashes).toEqual(b.hashes);
    expect(a.events).toEqual(b.events);
    expect(a.events).toEqual(expect.arrayContaining(['RockGrabbed', 'CrushStarted', 'CrushStopped', 'RockReleased']));
    const s = a.final.state;
    expect(s.systems.cradle).toBeNull();
    const ore = Object.values(s.cargo).reduce((n, u) => n + u, 0);
    expect(ore).toBeGreaterThan(0);
    expect(s.credits).toBe(start().state.credits);
  });

  it('the setup draft carries the option both ways, and the enemy rows may go to none only with it', () => {
    const t = start();
    const draft = setupDraft(t.setup);
    expect(draft.rockField).toBe(true);
    expect(draftSetup(draft).rockField).toBe(true);
    expect(draft.groups).toEqual([]);
    expect(draftSetup(draft).enemies).toEqual([]);
    const one = setupDraft(setup({ enemies: ['enemy.scavenger.gnat'] }));
    expect(foeRowMin(one)).toBe(0);
    expect(draftSetup({ ...one, groups: [{ def: 'enemy.scavenger.gnat', count: 0 }] }).enemies).toEqual([]);
    expect(foeRowMin({ ...one, rockField: false })).toBe(1);
    expect(foeRowMin({ ...one, groups: [...one.groups, { def: 'enemy.scavenger.gnat', count: 1 }] })).toBe(1);
  });
});
