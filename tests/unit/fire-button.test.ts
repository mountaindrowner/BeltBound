import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fireLook, fireView } from '../../src/application/combat-clarity.ts';
import { actionBar, toastIcon } from '../../src/application/hud-views.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { enemyRhythm } from '../../src/domain/encounters.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { must, onNoseGun, openWorld } from '../integration/helpers.ts';

/**
 * M6-COMBAT-03b, the FIRE button (owner, 2026-12-04: "Clicking on the target and then a big red glowing Fire Button"):
 * the word, when it glows, when it is lit, when it is blocked, and the CSS that draws it (palette tokens, a stepped
 * pulse at most once a second, steady under Reduce motion and Screen effects off).
 */

const content = bundledContent();
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const SHARDLING = 'enemy.fauna.shardling';
const ROOT = new URL('../../', import.meta.url);

function pilot(): GameState {
  // The nose gun (its arc limited, so out of arc can show), not the main gun (M7-MAIN-GUNS).
  let s = must(content, openWorld(onNoseGun(createNewGame(content))), { type: 'SkipTutorial' });
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  return { ...s, asteroids: [], target: null, encounter: { ...s.encounter, nextSpawnTick: null } };
}

/** A hostile `dx`,`dy` from the ship (north is -y), facing it, between volleys. */
function hostile(s: GameState, def: string, dx: number, dy: number, patch: Partial<EnemyState> = {}): EnemyState {
  const d = content.enemies.get(def)!;
  const base: EnemyState = { id: 'enemy.instance.50', def, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...patch };
  const r = enemyRhythm(d, base);
  return { ...base, cycle: r.charge + r.fire };
}

function selected(s: GameState, enemy: EnemyState, firing = false): GameState {
  return { ...s, target: enemy.id, combat: { ...s.combat, firing }, encounter: { ...s.encounter, enemy, wing: [], nextEnemy: 60 } };
}

/** What the HUD draws on the big button for this state. */
function look(s: GameState): { word: string | undefined; look: ReturnType<typeof fireLook> } {
  const target = selectTarget(content, s);
  const bar = actionBar(target);
  return { word: bar.primary?.word, look: fireLook(bar.primary, target?.hostile === true, fireView(content, s)) };
}

describe('the FIRE button', () => {
  it('says FIRE at a selected raider and glows; FIRING while the guns fire, lit', () => {
    const start = pilot();
    const ahead = selected(start, hostile(start, SKIRMISHER, 0, -120));
    expect(selectTarget(content, ahead)!.action).toMatchObject({ kind: 'attack', label: 'FIRE', enabled: true });
    expect(look(ahead)).toEqual({ word: 'FIRE', look: 'glow' });
    // Out of reach it still offers FIRE (the guns open up once in range) and glows: arming is the useful tap.
    const far = selected(start, hostile(start, SKIRMISHER, 0, -5000));
    expect(look(far)).toEqual({ word: 'FIRE', look: 'glow' });
    expect(look({ ...ahead, combat: { ...ahead.combat, firing: true } })).toEqual({ word: 'FIRING', look: 'lit' });
  });

  it('blocked states read dimmed, never glowing: out of arc, out of range, knocked out, locked by heat, no gun', () => {
    const start = pilot();
    const behind = selected(start, hostile(start, SKIRMISHER, 0, 120), true);
    expect(look(behind)).toEqual({ word: 'NO ARC', look: 'blocked' });
    const far = selected(start, hostile(start, SKIRMISHER, 0, -5000), true);
    expect(look(far)).toEqual({ word: 'FIRING', look: 'blocked' });
    const ahead = selected(start, hostile(start, SKIRMISHER, 0, -120));
    const jammed = { ...ahead, systems: { ...ahead.systems, subsystems: { engines: 0, weapons: ahead.tick + 60, shields: 0 } } };
    // Before FIRE is pressed too: knocked out or locked by heat, the button does not invite a tap.
    expect(fireView(content, jammed)).toMatchObject({ mode: 'guns-down' });
    expect(look(jammed)).toEqual({ word: 'FIRE', look: 'blocked' });
    expect(look({ ...jammed, combat: { ...jammed.combat, firing: true } })).toEqual({ word: 'OFFLINE', look: 'blocked' });
    const hot = { ...ahead, systems: { ...ahead.systems, heat: 100_000, overheatedTick: ahead.tick } };
    expect(fireView(content, hot)).toMatchObject({ mode: 'overheated' });
    expect(look(hot)).toEqual({ word: 'FIRE', look: 'blocked' });
    const unarmed = { ...ahead, fit: {}, fitVersion: ahead.fitVersion + 1 };
    expect(selectTarget(content, unarmed)!.action).toMatchObject({ kind: 'attack', label: 'FIRE', enabled: false, reason: 'No weapon fitted' });
    expect(look(unarmed)).toEqual({ word: 'FIRE', look: 'blocked' });
  });

  it('a calm creature keeps the plain FIRE button (no glow); roused, it glows', () => {
    const start = pilot();
    const calm = selected(start, hostile(start, SHARDLING, 0, -120, { mode: 'idle' }));
    const target = selectTarget(content, calm)!;
    expect(target.hostile).toBe(false);
    const main = actionBar(target);
    const fire = [main.primary, ...main.extras].find((s) => s?.action.kind === 'attack');
    expect(fire?.word).toBe('FIRE');
    if (main.primary?.action.kind === 'attack') expect(look(calm).look).toBe('plain');
    expect(fireLook(fire ?? null, target.hostile === true, fireView(content, calm))).toBe('plain');
    const roused = selected(start, hostile(start, SHARDLING, 0, -120, { mode: 'attack' }));
    expect(selectTarget(content, roused)!.hostile).toBe(true);
    expect(look(roused).look).toBe('glow');
  });

  it('only the FIRE button gets a look; a patrol (not hostile) gets the plain one, and firing on it lights it', () => {
    const fire = { slot: 'main', action: { kind: 'attack', label: 'FIRE', enabled: true, reason: 'Not hostile: firing on it costs 6 Helix Consortium standing' }, word: 'FIRE', icon: 'attack', fresh: false } as const;
    expect(fireLook(fire, false, { mode: 'ready', bearing: 0, total: 1 })).toBe('plain');
    expect(fireLook({ ...fire, action: { ...fire.action, kind: 'cease', label: 'CEASE FIRE' }, word: 'FIRING' }, false, { mode: 'firing', bearing: 1, total: 1 })).toBe('lit');
    expect(fireLook({ ...fire, action: { ...fire.action, kind: 'dock', label: 'DOCK' }, word: 'DOCK', icon: 'dock' }, true, null)).toBeNull();
    expect(fireLook(null, true, null)).toBeNull();
  });

  it('the toast names the button; the FIRE word picks the fight icon, "hold your fire" does not', () => {
    expect(toastIcon('Gnat closing in! Tap FIRE, or run for Dock Nine.')).toBe('attack');
    expect(toastIcon('Tap FIRE.')).toBe('attack');
    expect(toastIcon('Hold your fire.')).not.toBe('attack');
    const lesson = (JSON.parse(readFileSync(new URL('content/tutorial.json', ROOT), 'utf8')) as { lessons: { id: string; text: string }[] }).lessons.find((l) => l.id === 'lesson.raider')!;
    expect(lesson.text).toContain('[[FIRE]]');
    expect(lesson.text).not.toContain('ATTACK');
  });
});

describe('the FIRE button CSS', () => {
  const css = readFileSync(new URL('src/ui/flight-hud.css', ROOT), 'utf8');
  const root = readFileSync(new URL('src/ui/hud.css', ROOT), 'utf8');
  const palette = JSON.parse(readFileSync(new URL('art/style/palette.json', ROOT), 'utf8')) as { ramps: Record<string, string[]> };

  it('the red tokens are the palette hazard-red ramp, and the button uses tokens, not new hex colours', () => {
    const ramp = palette.ramps['hazard-red']!;
    ramp.forEach((hex, i) => expect(root).toContain(`--red-${i}: ${hex.toLowerCase()};`));
    const block = css.slice(css.indexOf('/* ---- The FIRE button'), css.indexOf('/* The fight starts'));
    expect(block.length).toBeGreaterThan(200);
    expect(block).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    // Any glow colour is hazard red 3 with alpha.
    for (const m of block.matchAll(/rgb\((\d+) (\d+) (\d+)/g)) expect([m[1], m[2], m[3]].join(' ')).toMatch(/^(239 130 105|8 13 25)$/);
  });

  it('bigger than the other context buttons, scaled with the HUD', () => {
    expect(css).toMatch(/\.act\.ctx\[data-look='blocked'\] \{\s*min-width: calc\(130px \* var\(--hk\)\);\s*min-height: calc\(90px \* var\(--hk\)\);/);
    expect(css).toMatch(/\.act\.ctx \{[^}]*min-width: calc\(104px \* var\(--hk\)\);[^}]*min-height: calc\(72px \* var\(--hk\)\);/);
  });

  it('the glow pulses in steps at most once a second, only with motion and screen effects on', () => {
    const uses = [...css.matchAll(/animation: fire-glow ([\d.]+)s (steps\([^)]*\)) infinite( alternate)?;/g)];
    expect(uses).toHaveLength(1);
    const [, seconds, timing, alternate] = uses[0]!;
    // One pulse is a swell and a settle: with alternate, 2 x the duration.
    expect(Number(seconds) * (alternate ? 2 : 1)).toBeGreaterThanOrEqual(1);
    expect(timing).toMatch(/^steps\(/);
    const at = css.indexOf('animation: fire-glow');
    const guard = css.lastIndexOf('@media (prefers-reduced-motion: no-preference)', at);
    expect(css.slice(guard, at)).toContain("body:not(.reduce-motion):not(.screen-fx-off) .act.ctx[data-look='glow']");
    // Lit and blocked never animate.
    expect(css).not.toMatch(/data-look='(lit|blocked)'\][^{]*\{[^}]*animation/);
  });
});
