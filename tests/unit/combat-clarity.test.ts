import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALERT_TITLE, alertLine, ENGAGEMENT_CALM_TICKS, engagersNow, fireView, NO_ENGAGEMENT, OUTAGE_REASON, outageViews, stepEngagement, type EngagementMemory } from '../../src/application/combat-clarity.ts';
import { actionBar } from '../../src/application/hud-views.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { audioManifest } from '../../src/audio/manifest.ts';
import { levelForEvent, shotLevel, weaponCue } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { bearingInArc } from '../../src/domain/arcs.ts';
import { autoTarget } from '../../src/domain/combat.ts';
import { enemyRhythm } from '../../src/domain/encounters.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { aimSteps, easeWithin, EDGE_TICK_BRIGHT, EDGE_TICK_BRIGHT_MS, EDGE_TICK_COLOUR, EDGE_TICK_RIM, edgeTickColour, GIMBAL_STEPS, GUN_PARKED_TINT, gunPose, quantizeAim, recoilPixels } from '../../src/render/gun-pose.ts';
import { arcsContain } from '../../src/domain/arc-set.ts';
import { brackets, firingMarks, lockNotches, SHOT_SNAP, snapFor } from '../../src/render/lock-reticle.ts';
import { HEADING_STEPS } from '../../src/render/pixel-math.ts';
import { shotScale } from '../../src/render/weapon-fx.ts';
import { must, onNoseGun, openWorld } from '../integration/helpers.ts';

/**
 * M6-COMBAT-03 combat clarity: the once-per-engagement alert, auto-targeting a hostile that shoots at you, a gun's pose
 * inside its arc (gimbal and swivel steps, parking at the limit), the lock-on reticle, your fire bigger and louder than
 * theirs, and knocked-out systems with a countdown and a reason.
 */

const content = bundledContent();
const rules = content.combat;
const DEG = Math.PI / 180;
const SECOND = 30;
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const BREAKER = 'enemy.red-wake.breaker';
const SHARDLING = 'enemy.fauna.shardling';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;

/** The starter ship (the Kestrel: one fixed autocannon) past onboarding in open Shale space, heading north. */
function pilot(): GameState {
  // The nose gun (its arc limited, so out of arc can show), not the main gun (M7-MAIN-GUNS).
  let s = must(content, openWorld(onNoseGun(createNewGame(content))), { type: 'SkipTutorial' });
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  return { ...s, asteroids: [], target: null, encounter: { ...s.encounter, nextSpawnTick: null } };
}

type Stage = 'charging' | 'firing' | 'repositioning';

/** A hostile `dx`,`dy` from the ship (north is -y), facing it, at a stage of its attack rhythm. */
function hostile(s: GameState, def: string, id: string, dx: number, dy: number, stage: Stage, patch: Partial<EnemyState> = {}): EnemyState {
  const d = content.enemies.get(def)!;
  const base: EnemyState = { id, def, x: s.ship.x + dx, y: s.ship.y + dy, heading: Math.atan2(-dx, dy), hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...patch };
  const r = enemyRhythm(d, base);
  return { ...base, cycle: stage === 'charging' ? 0 : stage === 'firing' ? r.charge : r.charge + r.fire };
}

function withLead(s: GameState, enemy: EnemyState, wing: EnemyState[] = []): GameState {
  return { ...s, encounter: { ...s.encounter, enemy, wing, nextEnemy: 60 } };
}

describe('combat-start alert: once per engagement', () => {
  it('nothing engaging: no fight, no alert', () => {
    const s = withLead(pilot(), hostile(pilot(), SKIRMISHER, 'enemy.instance.50', 0, -150, 'repositioning'));
    const out = stepEngagement(NO_ENGAGEMENT, content, s);
    expect(out.alert).toBeNull();
    expect(out.memory.active).toBe(false);
    expect(engagersNow(content, s)).toEqual([]);
    // Closing in, not yet attacking.
    const closing = withLead(pilot(), hostile(pilot(), SKIRMISHER, 'enemy.instance.50', 0, -150, 'charging', { mode: 'approach' }));
    expect(stepEngagement(NO_ENGAGEMENT, content, closing).alert).toBeNull();
  });

  it('the first charge alerts once; the rest of the fight (fire, reposition, charge again) does not', () => {
    const start = pilot();
    const charging = withLead(start, hostile(start, SKIRMISHER, 'enemy.instance.50', 0, -150, 'charging'));
    const first = stepEngagement(NO_ENGAGEMENT, content, charging);
    const name = content.enemies.get(SKIRMISHER)!.name;
    expect(first.alert).toEqual({ enemy: 'enemy.instance.50', title: ALERT_TITLE, line: `${name} is charging its guns`, boss: false });
    let memory: EngagementMemory = first.memory;
    // A whole rhythm and more: firing, repositioning (nothing engaging for a moment), charging again.
    for (const [stage, dt] of [['firing', 30], ['repositioning', 60], ['repositioning', 30 + ENGAGEMENT_CALM_TICKS - 1], ['charging', 30 + ENGAGEMENT_CALM_TICKS - 1]] as const) {
      const s = { ...withLead(start, hostile(start, SKIRMISHER, 'enemy.instance.50', 0, -150, stage)), tick: start.tick + dt };
      const out = stepEngagement(memory, content, s);
      expect(out.alert, `${stage} at +${dt}`).toBeNull();
      memory = out.memory;
    }
    expect(memory.active).toBe(true);
  });

  it('after a calm longer than the calm period, or once no hostile is left, the next attack is a new fight', () => {
    const start = pilot();
    const engaged = stepEngagement(NO_ENGAGEMENT, content, withLead(start, hostile(start, SKIRMISHER, 'enemy.instance.50', 0, -150, 'firing'))).memory;
    // Calm: nothing engages for the whole calm period.
    const calmAt = start.tick + ENGAGEMENT_CALM_TICKS;
    const calm = stepEngagement(engaged, content, { ...withLead(start, hostile(start, SKIRMISHER, 'enemy.instance.50', 0, -150, 'repositioning')), tick: calmAt });
    expect(calm.memory.active).toBe(false);
    expect(stepEngagement(calm.memory, content, { ...withLead(start, hostile(start, SKIRMISHER, 'enemy.instance.50', 0, -150, 'firing')), tick: calmAt + 1 }).alert).not.toBeNull();
    // Destroyed or gone: the fight ends at once.
    const gone = stepEngagement(engaged, content, { ...start, tick: start.tick + 5 });
    expect(gone.memory.active).toBe(false);
    expect(stepEngagement(gone.memory, content, { ...withLead(start, hostile(start, SKIRMISHER, 'enemy.instance.51', 0, -150, 'charging')), tick: start.tick + 6 }).alert).not.toBeNull();
  });

  it('docked or in a conversation: nobody engages you and nothing alerts', () => {
    const start = pilot();
    const fight = withLead(start, hostile(start, SKIRMISHER, 'enemy.instance.50', 0, -150, 'firing'));
    expect(stepEngagement(NO_ENGAGEMENT, content, { ...fight, dockedAt: 'station.anchor.port' }).alert).toBeNull();
    expect(engagersNow(content, { ...fight, dockedAt: 'station.anchor.port' })).toEqual([]);
  });

  it('a load or new game (the tick runs backwards) starts the memory over', () => {
    const start = pilot();
    const fight = withLead(start, hostile(start, SKIRMISHER, 'enemy.instance.50', 0, -150, 'firing'));
    const memory: EngagementMemory = { active: true, lastTick: start.tick + 10_000 };
    expect(stepEngagement(memory, content, fight).alert).not.toBeNull();
  });

  it('a disabled hostile does not count; a boss leads the alert, then whoever is already firing', () => {
    const start = pilot();
    const disabled = withLead(start, hostile(start, SKIRMISHER, 'enemy.instance.50', 0, -150, 'firing', { disabledUntilTick: start.tick + 90 }));
    expect(engagersNow(content, disabled)).toEqual([]);
    const lead = hostile(start, SKIRMISHER, 'enemy.instance.50', 0, -150, 'charging');
    const wing = hostile(start, SKIRMISHER, 'enemy.instance.51', 60, -150, 'firing');
    const two = stepEngagement(NO_ENGAGEMENT, content, withLead(start, lead, [wing]));
    const name = content.enemies.get(SKIRMISHER)!.name;
    expect(two.alert).toMatchObject({ enemy: 'enemy.instance.51', line: `${name} and 1 more are firing on you`, boss: false });
    const boss = stepEngagement(NO_ENGAGEMENT, content, withLead(start, hostile(start, BREAKER, 'enemy.instance.52', 0, -200, 'charging'), [wing]));
    expect(boss.alert).toMatchObject({ enemy: 'enemy.instance.52', boss: true });
  });

  it('the line reads plainly for one or many, guns or teeth', () => {
    const one = { id: 'x', name: 'Red Wake Skirmisher', intent: 'firing', creature: false, boss: false } as const;
    expect(alertLine(one, 0)).toBe('Red Wake Skirmisher is firing on you');
    expect(alertLine({ ...one, intent: 'charging' }, 2)).toBe('Red Wake Skirmisher and 2 more are charging their guns');
    const creature = { ...one, name: content.enemies.get(SHARDLING)!.name, creature: true };
    expect(alertLine(creature, 0)).toBe(`${creature.name} is attacking`);
    expect(alertLine(creature, 1)).toBe(`${creature.name} and 1 more are attacking`);
    for (const line of [alertLine(one, 3), ALERT_TITLE]) {
      expect(line).not.toMatch(/—/);
      expect(line.split(/\s+/).length).toBeLessThanOrEqual(10);
    }
  });
});

describe('auto-target: a hostile that shoots at you with nothing selected', () => {
  it('becomes your target through the domain step (a TargetChanged event), and opening fire stays your choice', () => {
    const start = pilot();
    let s = withLead(start, hostile(start, SKIRMISHER, 'enemy.instance.50', 0, -140, 'firing'));
    expect(s.target).toBeNull();
    const events: GameEvent[] = [];
    for (let i = 0; i < 3 * SECOND && s.target === null; i++) {
      const out = stepWorld(content, s, HOLD);
      s = out.state;
      events.push(...out.events);
    }
    // From its first shot, as it leaves the gun (M6-COMBAT-04: a hostile's gun fires on its beat; M7-COMBAT-PROJECTILES:
    // the shot is in the air, landing or flying past when it gets there).
    expect(s.systems.shots.some((x) => x.from === 'enemy.instance.50' && x.target === 'player')).toBe(true);
    expect(s.target).toBe('enemy.instance.50');
    expect(events).toContainEqual({ type: 'TargetChanged', target: 'enemy.instance.50' });
    expect(s.combat.firing).toBe(false);
  });

  it('never takes a selection you made, and never while docked', () => {
    const events: GameEvent[] = [];
    const chosen = { ...pilot(), target: 'asteroid.1' };
    expect(autoTarget(chosen, 'enemy.instance.50', events)).toBe(chosen);
    const docked = { ...pilot(), dockedAt: 'station.anchor.port' };
    expect(autoTarget(docked, 'enemy.instance.50', events)).toBe(docked);
    expect(events).toEqual([]);
    const free = pilot();
    expect(autoTarget(free, 'enemy.instance.50', events).target).toBe('enemy.instance.50');
    expect(events).toEqual([{ type: 'TargetChanged', target: 'enemy.instance.50' }]);
  });
});

describe('a gun shows what it can reach', () => {
  const sweep = Array.from({ length: 721 }, (_, i) => (i - 360) * 0.5 * DEG);

  it('a fixed gun gimbals inside its 40-degree cone in seven whole poses and never points past it', () => {
    const step = (Math.PI * 2) / GIMBAL_STEPS;
    const poses = new Set<number>();
    for (const a of sweep) {
      const q = quantizeAim(rules.mounts.fixed.arcs, a, aimSteps(false));
      expect(Math.abs(q)).toBeLessThanOrEqual(20 * DEG + 1e-9);
      expect(Math.abs(q / step - Math.round(q / step))).toBeLessThan(1e-9);
      poses.add(Math.round(q / step));
    }
    expect([...poses].sort((a, b) => a - b)).toEqual([-3, -2, -1, 0, 1, 2, 3]);
  });

  it('a turret swivels in the hull headings and parks at its limit for a target behind it', () => {
    const step = (Math.PI * 2) / HEADING_STEPS;
    for (const a of sweep) {
      const q = quantizeAim(rules.mounts.turret.arcs, a, aimSteps(true));
      expect(bearingInArc(rules, 'turret', q)).toBe(true);
      expect(Math.abs(q / step - Math.round(q / step))).toBeLessThan(1e-9);
    }
    // M6-HARDPOINTS-01 (owner: guns on top "are meant to be able to shoot in any direction"): a turret bears all round.
    expect(gunPose(rules.mounts.turret.arcs, 179 * DEG)).toEqual({ aim: 179 * DEG, bears: true });
    // A gimbal blind astern (the turret's 300° before M6-HARDPOINTS-01) parks at its limit for a target behind it.
    const blindAstern = [{ centre: 0, width: 300 }];
    const behind = gunPose(blindAstern, 179 * DEG);
    expect(behind.bears).toBe(false);
    expect(behind.aim).toBeCloseTo(150 * DEG, 6);
    expect(quantizeAim(blindAstern, behind.aim, HEADING_STEPS)).toBeCloseTo(146.25 * DEG, 6);
    expect(gunPose(blindAstern, 90 * DEG)).toEqual({ aim: 90 * DEG, bears: true });
  });

  it('a side mount covers its own flank only; across the hull it parks on an edge of its arc', () => {
    const across = gunPose(rules.mounts.starboard.arcs, -90 * DEG);
    expect(across.bears).toBe(false);
    expect(bearingInArc(rules, 'starboard', across.aim)).toBe(true);
    for (const a of sweep) expect(bearingInArc(rules, 'port', quantizeAim(rules.mounts.port.arcs, a, aimSteps(true)))).toBe(true);
  });

  it('at rest a fixed gun points along its mount, the rest forward', () => {
    expect(gunPose(rules.mounts.fixed.arcs, null)).toEqual({ aim: 0, bears: true });
    expect(gunPose(rules.mounts.turret.arcs, null)).toEqual({ aim: 0, bears: true });
    expect(gunPose(rules.mounts.fixed.arcs, 30 * DEG)).toEqual({ aim: 20 * DEG, bears: false });
    // A side gun whose arcs leave out the nose rests at the nearest it gets to forward.
    expect(gunPose([{ centre: 90, width: 120 }], null).aim).toBeCloseTo(30 * DEG, 9);
  });

  it('a wide gun on its hull (M6-COMBAT-05) swings round by the nose, never across the hull, and parks where the hull blocks it', () => {
    // The Kestrel's fixed gun: its hardpoint (seated flush on the starboard nose prong's outer wall, M6-HARDPOINTS-05) clears 54° to port round to dead abeam to starboard.
    const kestrel = content.hulls.get('hull.union.kestrel')!.slots.find((s) => s.id === 'weapon-1')!.arcs!;
    expect(gunPose(kestrel, 80 * DEG)).toEqual({ aim: 80 * DEG, bears: true });
    const astern = gunPose(kestrel, 170 * DEG);
    expect(astern.bears).toBe(false);
    expect(astern.aim).toBeCloseTo(90 * DEG, 6);
    expect(gunPose(kestrel, -120 * DEG).aim).toBeCloseTo(-54 * DEG, 6);
    for (const a of sweep) expect(arcsContain(kestrel, quantizeAim(kestrel, a, aimSteps(false)))).toBe(true);
    // A gun blind astern (a 300° gimbal) swinging from one quarter to the other goes the long way, by the nose, a step at a time.
    const turret = [{ centre: 0, width: 300 }];
    let angle = 140 * DEG;
    const path: number[] = [];
    for (let i = 0; i < 200 && Math.abs(angle - -140 * DEG) > 1e-9; i++) {
      angle = easeWithin(turret, angle, -140 * DEG, 5 * DEG);
      path.push(angle);
      expect(arcsContain(turret, angle)).toBe(true);
    }
    expect(angle).toBeCloseTo(-140 * DEG, 9);
    expect(path.some((a) => Math.abs(a) < 3 * DEG)).toBe(true);
    // All round, the short way (across the stern).
    expect(easeWithin([{ centre: 0, width: 360 }], 170 * DEG, -170 * DEG, 5 * DEG)).toBeCloseTo(175 * DEG, 9);
  });

  it('recoil: one or two pixels for a tick or two, none under Reduce motion', () => {
    expect([0, 1, 2].map((t) => recoilPixels(t, false, false))).toEqual([1, 1, 0]);
    expect([0, 1, 2].map((t) => recoilPixels(t, true, false))).toEqual([2, 1, 0]);
    expect(recoilPixels(0, true, true)).toBe(0);
    expect(recoilPixels(null, true, false)).toBe(0);
  });

  it('the arc-edge tick: one bright beat, then steady while parked; it never blinks', () => {
    expect(edgeTickColour(null)).toBeNull();
    expect(edgeTickColour(0)).toBe(EDGE_TICK_BRIGHT);
    const after = [EDGE_TICK_BRIGHT_MS, 2000, 10_000].map(edgeTickColour);
    expect(new Set(after)).toEqual(new Set([EDGE_TICK_COLOUR]));
    // Palette colours only: industrial ochre 4 and 3 on a space navy 0 rim.
    const palette = JSON.parse(readFileSync('art/style/palette.json', 'utf8')) as { ramps?: Record<string, string[]> } & Record<string, unknown>;
    const ramps = (palette.ramps ?? palette) as Record<string, string[]>;
    const hex = (c: number): string => `#${c.toString(16).padStart(6, '0').toUpperCase()}`;
    expect(ramps['industrial-ochre']).toEqual(expect.arrayContaining([hex(EDGE_TICK_BRIGHT), hex(EDGE_TICK_COLOUR)]));
    expect(ramps['space-navy']).toContain(hex(EDGE_TICK_RIM));
    expect(ramps['steel']).toContain(hex(GUN_PARKED_TINT));
  });
});

describe('lock-on reticle', () => {
  it('brackets close in on each shot (not under Reduce motion), in whole pixels', () => {
    expect(snapFor(0, false)).toBe(SHOT_SNAP);
    expect(snapFor(1, false)).toBe(SHOT_SNAP);
    expect(snapFor(2, false)).toBe(0);
    expect(snapFor(0, true)).toBe(0);
    expect(snapFor(null, false)).toBe(0);
    const open = brackets(20);
    const shut = brackets(20, SHOT_SNAP);
    expect(open).toHaveLength(8);
    expect(Math.max(...shut.map((g) => Math.abs(g.x0)))).toBe(Math.max(...open.map((g) => Math.abs(g.x0))) - SHOT_SNAP);
    for (const g of [...open, ...shut, ...lockNotches(13), ...firingMarks(13)]) for (const v of [g.x0, g.y0, g.x1, g.y1]) expect(Number.isInteger(v)).toBe(true);
  });

  it('the lock notches sit outside the brackets, the Reduce motion firing marks inside them', () => {
    for (const r of [6, 14, 30]) {
      const edge = Math.max(4, r);
      expect(Math.min(...lockNotches(r).map((g) => Math.max(Math.abs(g.x0), Math.abs(g.y0))))).toBeGreaterThan(edge);
      expect(Math.max(...firingMarks(r).map((g) => Math.max(Math.abs(g.x0), Math.abs(g.y0))))).toBeLessThan(edge);
    }
  });
});

describe('your fire bigger and louder than theirs', () => {
  it('your muzzle flash and light are bigger than a hostile\'s; a boss is still under yours', () => {
    for (const heavy of [false, true]) {
      const you = shotScale('player', heavy);
      const them = shotScale('hostile', heavy);
      const boss = shotScale('hostile', heavy, true);
      expect(you.flash).toBeGreaterThan(them.flash);
      expect(you.light).toBeGreaterThan(them.light);
      expect(you.flash).toBeGreaterThanOrEqual(boss.flash);
      expect(you.light).toBeGreaterThan(boss.light);
      expect(you.rimmed).toBe(true);
      expect(them.rimmed).toBe(false);
      expect(them.flash).toBeGreaterThan(0);
    }
  });

  it('every player shot cue sits at least 3 dB over a hostile shot with its hit sound (measured sample levels)', () => {
    interface Entry { file: string; rmsDb: number }
    const index = new Map(((JSON.parse(readFileSync('audio/pixellab/clean/index.json', 'utf8')) as { entries: Entry[] }).entries).map((e) => [e.file, e]));
    const level = (cue: string, scale = 1): number => {
      const def = audioManifest().cues.find((c) => c.id === cue);
      if (!def?.sample) throw new Error(`${cue} has no sample`);
      return index.get(def.sample.file)!.rmsDb + 20 * Math.log10(def.sample.gain * scale);
    };
    const sum = (...db: number[]): number => 10 * Math.log10(db.reduce((a, d) => a + 10 ** (d / 10), 0));
    const hostileShot = level('combat.enemy-fire');
    const hostileWithHit = Math.max(sum(hostileShot, level('combat.hull-hit')), sum(hostileShot, level('combat.shield-hit')));
    const hostileMissile = level('combat.missile-launch', shotLevel('hostile', 'combat.missile-launch'));
    const guns = ['module.weapon.autocannon-mk1', 'module.weapon.pulse-laser-mk1', 'module.weapon.ion-cannon-mk1', 'module.weapon.railgun-mk1', 'module.weapon.missile-rack-mk1', 'module.weapon.plasma-lance-mk1'];
    for (const gun of guns) {
      const cue = weaponCue(gun).cue;
      const yours = level(cue, shotLevel('player', cue));
      expect(yours - hostileWithHit, gun).toBeGreaterThanOrEqual(3);
      expect(yours - hostileShot, gun).toBeGreaterThanOrEqual(9);
      expect(yours - hostileMissile, gun).toBeGreaterThanOrEqual(6);
    }
    // A hostile's missile launch plays at the hostile level; yours as mixed (the frame loop plays yours).
    expect(levelForEvent({ type: 'MissileLaunched', from: 'enemy.instance.50' } as GameEvent)).toBe(shotLevel('hostile', 'combat.missile-launch'));
  });
});

describe('knocked-out systems: icon, countdown, reason', () => {
  it('each outage shows its icon, words with whole seconds, a countdown share and one plain reason', () => {
    const s = pilot();
    const at = (n: number): GameState => ({ ...s, systems: { ...s.systems, subsystems: { engines: s.tick + n * SECOND, weapons: s.tick + 6 * SECOND, shields: 0 } } });
    const views = outageViews(content, at(2.5));
    expect(views.map((v) => [v.system, v.icon, v.label, v.seconds])).toEqual([
      ['engines', 'speed', 'ENGINES HIT 3s', 3],
      ['weapons', 'attack', 'GUNS OFFLINE 6s', 6],
    ]);
    expect(views[1]!.left).toBe(1);
    expect(views[0]!.left).toBeCloseTo(2.5 / content.combat.subsystems.playerSeconds, 6);
    expect(outageViews(content, s)).toEqual([]);
    for (const reason of Object.values(OUTAGE_REASON)) {
      expect(reason).not.toMatch(/—/);
      expect(reason.split(/\s+/).length).toBeLessThanOrEqual(14);
    }
  });
});

describe('your guns on the HUD', () => {
  it('ready, firing (and how many bear), out of arc, out of range, knocked out', () => {
    const start = pilot();
    const ahead = { ...withLead(start, hostile(start, SKIRMISHER, 'enemy.instance.50', 0, -120, 'repositioning')), target: 'enemy.instance.50' };
    expect(fireView(content, { ...start, target: null })).toBeNull();
    expect(fireView(content, ahead)).toMatchObject({ mode: 'ready', total: 1 });
    const firing = { ...ahead, combat: { ...ahead.combat, firing: true } };
    expect(fireView(content, firing)).toEqual({ mode: 'firing', bearing: 1, total: 1 });
    const behind = { ...firing, encounter: { ...firing.encounter, enemy: hostile(start, SKIRMISHER, 'enemy.instance.50', 0, 120, 'repositioning') } };
    expect(fireView(content, behind)).toMatchObject({ mode: 'no-arc', bearing: 0 });
    const far = { ...firing, encounter: { ...firing.encounter, enemy: hostile(start, SKIRMISHER, 'enemy.instance.50', 0, -5000, 'repositioning') } };
    expect(fireView(content, far)).toMatchObject({ mode: 'out-of-range' });
    const jammed = { ...firing, systems: { ...firing.systems, subsystems: { engines: 0, weapons: firing.tick + 60, shields: 0 } } };
    expect(fireView(content, jammed)).toMatchObject({ mode: 'guns-down' });
    // The big button says so: OFFLINE, not FIRING, while the guns are knocked out.
    expect(actionBar(selectTarget(content, jammed)).primary).toMatchObject({ word: 'OFFLINE', icon: 'warn' });
    expect(actionBar(selectTarget(content, firing)).primary).toMatchObject({ word: 'FIRING' });
  });
});
