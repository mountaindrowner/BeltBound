import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { steps } from './helpers.ts';
import { calm, HOLD, hunt, load, MINUTE, powered, soothe, stageOf, V37 } from './campaign-helpers.ts';

/**
 * M8-POLISH-01: the Heart Guardian's balance (chapter 8.2, `mission.ch8.heart-chamber`, the guardian stage) measured in
 * the real Heart Chamber: the core's heat, the three sweeping arcs and the real encounter post, flown by the same
 * pilots as chapter8.test.ts and whole-story.test.ts (campaign-helpers.ts `hunt` and `soothe`: careful of the core's
 * heat, breaking from heavy telegraphs, retreating below 30% hull and coming back repaired, which a retreat costs the
 * Guardian's phase progress back to its checkpoint).
 *
 * The owner's goal (2026-12-24): a reasonably fitted medium hull of the kind a player has at the end of chapter 7 hunts
 * and calms it in roughly 5-9 minutes, a heavy or capital ship faster, and it is still a real fight (a small ship does
 * not win it inside 9 minutes). The ships:
 * - **the player's own Jackal** from the v37 chapter six save (tests/fixtures/save-v37-chapter-six-done-at-farwatch.json),
 *   with nothing bought: its own guns (autocannon, railgun) plus the spare ion cannon from its locker on the empty main
 *   mount, the same fit for both routes;
 * - **a medium warship**, the Helix Tern (four guns), on a hunting fit and a calm fit;
 * - **a capital**, the Tessel Mothership (7.2's shares route), on a hunting fit and an all-ion calm fit;
 * - **a small ship**, the Vela Needle, which must not win either route inside 9 minutes.
 * tests/unit/heart-guardian-fight.test.ts measures a heavy (the Helix Specter) the same way in open space.
 *
 * The start: the save loaded (schema 38), chapters 1-7 and 8.1 marked complete with their reward flags (whole-story.test.ts
 * plays that road for real), 8.2 started by its own rule in the Heart Chamber, the consoles powered in glyph order, so the
 * Guardian is armed exactly as the mission arms it. Each ship then flies in from the third console at full hull.
 */

const content = bundledContent();
const HEART = 'sector.terminus.heart-chamber';
const HEART_M = 'mission.ch8.heart-chamber';
const GUARDIAN = 'encounter.heart-guardian';
const W = (m: string): string => `module.weapon.${m}`;
const D = (m: string): string => `module.defence.${m}`;

/** The v37 save at the guardian stage of 8.2, in the Heart Chamber, the Guardian armed (see the file comment). */
function atTheGuardian(): GameState {
  let s = load(readFileSync(V37, 'utf8').trim());
  const done = [...content.missions.values()].filter((m) => m.chapter <= 7 || m.id === 'mission.ch8.broken-gate').map((m) => m.id);
  const flags: Record<string, true> = { ...s.flags };
  for (const m of done) for (const e of content.missions.get(m)!.rewards) if (e.type === 'flag') flags[e.key] = true;
  s = { ...s, dockedAt: null, flags, missions: { active: {}, completed: done, pinned: null }, comms: [] };
  s = steps(content, calm(enterSector(content, s, HEART, -1500, 0, 0, [])), HOLD, 2);
  expect(stageOf(s, HEART_M)).toBe('power');
  s = powered({ ...s, comms: [] });
  expect(stageOf(s, HEART_M)).toBe('guardian');
  expect(s.encounter.scripted.some((e) => e.id === GUARDIAN)).toBe(true);
  return s;
}

/** The flown ship as `hull` on `fit` (slot to module; null keeps the save's own modules), at full hull and shield. */
function flying(s0: GameState, hull: string, fit: Readonly<Record<string, string>> | null): GameState {
  let s = s0;
  if (fit !== null) {
    const modules: Record<string, string> = {};
    const fitted: Record<string, string> = {};
    Object.entries(fit).forEach(([slot, m], i) => {
      modules[`module-instance.${900 + i}`] = m;
      fitted[slot] = `module-instance.${900 + i}`;
    });
    s = { ...s, hullId: hull, modules, fit: fitted, fitVersion: s.fitVersion + 1 };
  }
  const stats = shipStats(content, s);
  expect(stats.powerUsed, `${hull} power`).toBeLessThanOrEqual(stats.powerBudget);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000 } };
}

/** The save's own Jackal with its locker's spare ion cannon on the main mount (`extra-2`), nothing bought. */
function ownJackal(s: GameState): GameState {
  expect(s.hullId).toBe('hull.ragline.jackal');
  const spare = Object.entries(s.modules).find(([i, m]) => m === W('ion-cannon-mk1') && !Object.values(s.fit).includes(i))![0];
  expect(s.fit['extra-2']).toBeUndefined();
  return flying({ ...s, fit: { ...s.fit, 'extra-2': spare }, fitVersion: s.fitVersion + 1 }, s.hullId, null);
}

interface Fight {
  readonly minutes: number | null;
  readonly outcome: string | null;
  readonly retreats: number;
}

/** One route flown to its end (or `cap` minutes): the minutes, how it ended and how many times the pilot broke off. */
function fight(start: GameState, route: 'hunt' | 'calm', cap = 16): Fight {
  const events: GameEvent[] = [];
  const end = (route === 'hunt' ? hunt : soothe)(start, events, cap * MINUTE);
  const resolved = events.find((e) => e.type === 'EncounterResolved');
  return {
    minutes: resolved ? (end.tick - start.tick) / MINUTE : null,
    outcome: resolved && resolved.type === 'EncounterResolved' ? resolved.outcome : null,
    retreats: events.filter((e) => e.type === 'EncounterWithdrew').length,
  };
}

const TERN_HUNT = { 'weapon-1': W('autocannon-mk1'), 'weapon-2': W('autocannon-mk1'), 'weapon-3': W('railgun-mk1'), 'weapon-4': W('railgun-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile') };
const TERN_CALM = { 'weapon-1': W('ion-cannon-mk1'), 'weapon-2': W('ion-cannon-mk1'), 'weapon-3': W('autocannon-mk1'), 'weapon-4': W('autocannon-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile') };
const MOTHERSHIP_HUNT = { 'weapon-1': W('railgun-mk1'), 'weapon-2': W('railgun-mk1'), 'weapon-3': W('autocannon-mk1'), 'weapon-4': W('autocannon-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile'), 'utility-4': D('thermal-sink') };
const MOTHERSHIP_CALM = { 'weapon-1': W('ion-cannon-mk1'), 'weapon-2': W('ion-cannon-mk1'), 'weapon-3': W('ion-cannon-mk1'), 'weapon-4': W('ion-cannon-mk1'), 'utility-1': D('thermal-sink'), 'utility-2': D('shield-booster'), 'utility-3': D('armour-tile'), 'utility-4': D('shield-booster') };
const NEEDLE_HUNT = { 'weapon-1': W('autocannon-mk1'), 'weapon-2': W('autocannon-mk1'), 'main-1': W('autocannon-mk1'), 'utility-1': D('shield-booster'), 'utility-2': D('armour-tile') };
const NEEDLE_CALM = { 'weapon-1': W('ion-cannon-mk1'), 'weapon-2': W('ion-cannon-mk1'), 'utility-1': D('shield-booster'), 'utility-2': D('armour-tile') };

describe('the Heart Guardian in the Heart Chamber: time to kill and time to calm by ship (M8-POLISH-01)', () => {
  let base: GameState;
  beforeAll(() => {
    base = atTheGuardian();
  }, 60_000);
  const medium: Record<string, Fight> = {};

  it("the player's own chapter six Jackal (its guns and the spare ion cannon on the main mount): hunts and calms it in 5-9 minutes, breaking off at most twice", { timeout: 120_000 }, () => {
    for (const route of ['hunt', 'calm'] as const) {
      const r = fight(ownJackal(base), route);
      medium[`jackal ${route}`] = r;
      expect(r.outcome, route).toBe(route === 'hunt' ? 'destroyed' : 'pacified');
      expect(r.minutes!, route).toBeGreaterThanOrEqual(5);
      expect(r.minutes!, route).toBeLessThanOrEqual(9);
      expect(r.retreats, route).toBeLessThanOrEqual(2);
    }
    // A real fight for it: the hunt costs at least one retreat to repair.
    expect(medium['jackal hunt']!.retreats).toBeGreaterThanOrEqual(1);
  });

  it('a medium warship (Helix Tern, four guns): hunts and calms it in 5-9 minutes', { timeout: 120_000 }, () => {
    for (const [route, fit] of [['hunt', TERN_HUNT], ['calm', TERN_CALM]] as const) {
      const r = fight(flying(base, 'hull.helix.tern', fit), route);
      medium[`tern ${route}`] = r;
      expect(r.outcome, route).toBe(route === 'hunt' ? 'destroyed' : 'pacified');
      expect(r.minutes!, route).toBeGreaterThanOrEqual(5);
      expect(r.minutes!, route).toBeLessThanOrEqual(9);
    }
  });

  it('a capital (Tessel Mothership): both routes faster than either medium, and not in a moment (at least 3 minutes)', { timeout: 120_000 }, () => {
    for (const [route, fit] of [['hunt', MOTHERSHIP_HUNT], ['calm', MOTHERSHIP_CALM]] as const) {
      const r = fight(flying(base, 'hull.tessel.mothership', fit), route);
      expect(r.outcome, route).toBe(route === 'hunt' ? 'destroyed' : 'pacified');
      expect(r.minutes!, route).toBeGreaterThanOrEqual(3);
      expect(r.retreats, route).toBe(0);
      for (const ship of ['jackal', 'tern']) {
        const m = medium[`${ship} ${route}`] ?? fight(ship === 'jackal' ? ownJackal(base) : flying(base, 'hull.helix.tern', route === 'hunt' ? TERN_HUNT : TERN_CALM), route);
        expect(r.minutes!, `${route}: faster than the ${ship}`).toBeLessThan(m.minutes!);
      }
    }
  });

  it('a small ship (Vela Needle) wins neither route inside 9 minutes, and is driven off again and again', { timeout: 120_000 }, () => {
    for (const [route, fit] of [['hunt', NEEDLE_HUNT], ['calm', NEEDLE_CALM]] as const) {
      const r = fight(flying(base, 'hull.vela.needle', fit), route, 9);
      expect(r.outcome, route).toBeNull();
      expect(r.retreats, route).toBeGreaterThanOrEqual(2);
    }
  });
});
