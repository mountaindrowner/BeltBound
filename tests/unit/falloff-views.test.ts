import { describe, expect, it } from 'vitest';
import { FALLOFF_WORDS, falloffView } from '../../src/application/falloff-views.ts';
import { targetInfo } from '../../src/application/hud-views.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { falloffPermille, gunReach } from '../../src/domain/shots.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { must, onNoseGun, openWorld } from '../integration/helpers.ts';

/**
 * M7-COMBAT-POLISH: the target chip says when the selected hostile is in your guns' weaker long-range band (and about
 * how much damage lands) or past every gun's reach (src/application/falloff-views.ts), from the domain's own falloff
 * rule (src/domain/shots.ts: full damage to a gun's range, falling in a straight line to 40% at 1.4x it).
 */

const content = bundledContent();
const rules = content.combat;
const weapon = (id: string) => content.modules.get(id)!.effects.weapon!;
const gun = (id: string) => ({ def: weapon(id) });
const AC = gun('module.weapon.autocannon-mk1');
const RAIL = gun('module.weapon.railgun-mk1');
const LANCE = gun('module.weapon.plasma-lance-mk1');
const MISSILES = gun('module.weapon.missile-rack-mk1');

describe('falloffView: the long-range band and beyond reach', () => {
  it('says nothing while every gun hits for full damage, up to and at its range', () => {
    expect(falloffView(rules, [AC], 0)).toBeNull();
    expect(falloffView(rules, [AC], AC.def.range)).toBeNull();
    expect(falloffView(rules, [AC, RAIL], AC.def.range)).toBeNull();
  });

  it('in the band, the share that lands, as the domain computes it, rounded to 5%', () => {
    const reach = gunReach(rules, AC.def);
    // The autocannon at 200 lands 62.5% (tests/integration/projectiles.test.ts): rounded to 65%.
    expect(falloffPermille(rules, AC.def, 200)).toBe(625);
    expect(falloffView(rules, [AC], 200)).toEqual({ band: 'weak', percent: 65, line: 'Long range · 65% damage' });
    // At the reach the floor (40%), the last distance it fires at.
    expect(falloffView(rules, [AC], reach)).toMatchObject({ band: 'weak', percent: 40 });
    // Just past its range: never "100%" while some damage is lost.
    expect(falloffView(rules, [AC], AC.def.range + 1)).toMatchObject({ band: 'weak', percent: 95 });
  });

  it('past every gun\'s reach: out of range, nothing lands', () => {
    expect(falloffView(rules, [AC], gunReach(rules, AC.def) + 1)).toEqual({ band: 'beyond', percent: 0, line: FALLOFF_WORDS.beyond });
    expect(falloffView(rules, [AC, LANCE], 1000)).toMatchObject({ band: 'beyond' });
  });

  it('several guns count by their damage per second; one past its reach counts as nothing', () => {
    // At 200 the rail (range 280) hits for full and the autocannon for 62.5%.
    const d = 200;
    const share = (AC.def.dps * falloffPermille(rules, AC.def, d) + RAIL.def.dps * 1000) / ((AC.def.dps + RAIL.def.dps) * 1000);
    expect(falloffView(rules, [AC, RAIL], d)).toMatchObject({ band: 'weak', percent: Math.round(share * 20) * 5 });
    // At 250 the autocannon (reach 224) cannot reach: only the rail's share lands, and it still says long range.
    const rail = RAIL.def.dps / (AC.def.dps + RAIL.def.dps);
    expect(falloffView(rules, [AC, RAIL], 250)).toMatchObject({ band: 'weak', percent: Math.round(rail * 20) * 5 });
  });

  it('missile racks never fall off and are left out; a rack alone says nothing', () => {
    expect(falloffView(rules, [MISSILES], 400)).toBeNull();
    expect(falloffView(rules, [AC, MISSILES], 200)).toEqual(falloffView(rules, [AC], 200));
  });

  it('refuses nonsense: no guns, a distance that is not a number or below zero', () => {
    expect(falloffView(rules, [], 200)).toBeNull();
    for (const d of [Number.NaN, Number.POSITIVE_INFINITY, -1]) expect(falloffView(rules, [AC], d)).toBeNull();
  });

  it('the share moves only in 5% steps across the band and never rises as the target gets farther', () => {
    const reach = gunReach(rules, AC.def);
    let last = 100;
    for (let d = AC.def.range + 1; d <= reach; d++) {
      const v = falloffView(rules, [AC], d)!;
      expect(v.percent % 5).toBe(0);
      expect(v.percent).toBeLessThanOrEqual(last);
      last = v.percent;
    }
  });

  it('the words fit a chip: short, digits, no em dashes', () => {
    for (const line of [FALLOFF_WORDS.weak(65), FALLOFF_WORDS.beyond]) {
      expect(line).not.toMatch(/—/);
      expect(line.split(/\s+/).filter((w) => w !== '·').length).toBeLessThanOrEqual(8);
      expect(line.length).toBeLessThanOrEqual(26);
    }
  });
});

describe('the target chip and info panel carry it', () => {
  /** The starter Kestrel in open Shale space with a skirmisher `dy` north of it, selected. */
  function facing(dy: number): GameState {
    let s = must(content, openWorld(onNoseGun(createNewGame(content))), { type: 'SkipTutorial' });
    s = enterSector(content, s, 'sector.anchor.shale-belt', -1500, 1350, 0, []);
    const def = content.enemies.get('enemy.red-wake.skirmisher')!;
    const enemy: EnemyState = { id: 'enemy.instance.70', def: def.id, x: s.ship.x, y: s.ship.y - dy, heading: 0, hull: def.hull * 1000, shield: def.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS };
    return { ...s, asteroids: [], target: enemy.id, encounter: { ...s.encounter, enemy, wing: [], nextSpawnTick: null, nextEnemy: 60 } };
  }

  it('close: no line; in the band: the share; past the reach: out of range', () => {
    const near = facing(100);
    const guns = shipStats(content, near).weapons;
    expect(guns.length).toBeGreaterThan(0);
    expect(selectTarget(content, near)!.falloff).toBeUndefined();
    const range = Math.min(...guns.filter((g) => g.def.missile === null).map((g) => g.def.range));
    const reach = Math.max(...guns.map((g) => g.reach));
    const band = facing(Math.round((range + reach) / 2));
    const view = selectTarget(content, band)!;
    expect(view.falloff).toEqual(falloffView(rules, guns, Math.round((range + reach) / 2)));
    expect(view.falloff?.band).toBe('weak');
    expect(targetInfo(view).lines.map((l) => l.text)).toContain(view.falloff!.line);
    const far = selectTarget(content, facing(reach + 20))!;
    expect(far.falloff).toMatchObject({ band: 'beyond', line: FALLOFF_WORDS.beyond });
    // Past the reach the panel says "out of range" once: the fire button's hint or the falloff line, never both.
    const info = targetInfo(far);
    const said = [info.hint?.text ?? '', ...info.lines.map((l) => l.text)].filter((t) => t.startsWith('Out of range'));
    expect(said.length).toBe(1);
  });
});
