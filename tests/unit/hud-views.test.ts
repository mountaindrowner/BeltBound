import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { actionBar, chipHint, distanceText, HUD_ICONS, KIND_ICON, STATUS_ICON, STATUS_WORDS, targetInfo, TOAST_MAX, toastIcon, toastShort, vitalsView, wayTo, type ContextAction, type TargetView } from '../../src/application/selectors.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { iconFrameIds } from '../../src/ui/icons.ts';

/** The flight HUD's views (M5-HUD-01): which icon, which word, which button, from the selectors' views. */
const content = bundledContent();

const act = (kind: Exclude<ContextAction, { kind: 'none' }>['kind'], label: string, enabled = true, reason = 'In range', progress?: number): ContextAction => ({ kind, label, enabled, reason, ...(progress === undefined ? {} : { progress }) });
const target = (over: Partial<TargetView>): TargetView => ({ id: 't', kind: 'rock', name: 'Asteroid', detail: 'Ferrite · 40 left', sprite: 'asteroid.belt.large', status: [], distance: 0, x: 0, y: 0, radius: 20, action: act('mine', 'MINE'), ...over });

describe('the context button and the icon buttons (M5-HUD-01)', () => {
  it('nothing selected, nothing to act on: no context button', () => {
    expect(actionBar(null)).toEqual({ primary: null, extras: [] });
    expect(actionBar(target({ action: { kind: 'none' } }))).toEqual({ primary: null, extras: [] });
  });

  it('the main action is the big button, an icon and one word; the others are icons', () => {
    const bar = actionBar(target({ kind: 'ship', action: act('cease', 'CEASE FIRE', true, 'All 3 guns firing'), secondary: act('board', 'BOARD +CHARGE', false, 'Shields up'), tertiary: act('surrender', 'TERMS · 1,500 Cr') }));
    expect(bar.primary).toMatchObject({ slot: 'main', word: 'FIRING', icon: 'attack' });
    expect(bar.extras.map((s) => [s.slot, s.word, s.icon])).toEqual([
      ['second', 'BOARD', 'board'],
      ['third', 'TERMS', 'credits'],
    ]);
    // The full label stays with the action (the QA contract and screen readers use it).
    expect(bar.primary!.action.kind === 'cease' && bar.primary!.action.label).toBe('CEASE FIRE');
  });

  it('a calm creature with something new to read offers SCAN first and keeps ATTACK one tap away; a roused one, ATTACK', () => {
    const calm = target({ kind: 'creature', hostile: false, action: act('attack', 'ATTACK', true, 'Auto-fires once in range'), secondary: act('deep-scan', 'SCAN · NEW', true, '2 s · read it for the Farwatch catalogue') });
    const bar = actionBar(calm);
    expect(bar.primary).toMatchObject({ slot: 'second', word: 'SCAN', icon: 'scan', fresh: true });
    expect(bar.extras.map((s) => s.slot)).toEqual(['main']);
    const roused = actionBar({ ...calm, hostile: true });
    expect(roused.primary).toMatchObject({ slot: 'main', word: 'ATTACK' });
    expect(roused.extras[0]).toMatchObject({ slot: 'second', fresh: true });
    // Read before: no dot, and ATTACK stays first.
    expect(actionBar({ ...calm, secondary: act('deep-scan', 'SCAN', true) }).primary!.slot).toBe('main');
  });

  it('every action kind has a word and an icon that exists', () => {
    for (const kind of ['mine', 'stop', 'dock', 'talk', 'claim', 'manage', 'attack', 'cease', 'jump', 'salvage', 'board', 'abort-board', 'deep-scan', 'surrender', 'recover', 'lure', 'power'] as const) {
      const s = actionBar(target({ action: act(kind, kind.toUpperCase()) })).primary!;
      expect(s.word).toMatch(/^[A-Z]+$/);
      expect(HUD_ICONS).toContain(s.icon);
    }
  });

  it('the chip says why the action waits, and how far', () => {
    expect(chipHint(target({ distance: 340, action: act('mine', 'MINE', false, 'Fly closer') }), actionBar(target({ action: act('mine', 'MINE', false, 'Fly closer') })).primary)).toBe('Fly closer · 340');
    expect(chipHint(target({}), actionBar(target({})).primary)).toBeNull();
    const scanning = target({ action: act('deep-scan', 'SCANNING 40%', false, 'Hold steady', 0.4) });
    expect(actionBar(scanning).primary!.action).toMatchObject({ progress: 0.4 });
  });
});

describe('the target chip and the info panel (M5-HUD-01)', () => {
  it('every kind and status has an icon, and every status its words', () => {
    for (const icon of [...Object.values(KIND_ICON), ...Object.values(STATUS_ICON)]) expect(HUD_ICONS).toContain(icon);
    for (const s of Object.keys(STATUS_ICON)) expect(STATUS_WORDS[s as keyof typeof STATUS_WORDS]).toMatch(/^[A-Z]/);
  });

  it('every icon is drawn in the pipeline at the sizes the HUD uses', () => {
    const hashes = JSON.parse(readFileSync('art/recipes/expected-hashes.json', 'utf8')) as Record<string, unknown>;
    const ids = Object.keys((hashes['sprites'] ?? hashes) as Record<string, unknown>);
    for (const icon of HUD_ICONS) expect(ids.some((id) => id === `icon.hud.${icon}.16` || id === `icon.hud.${icon}.24`), icon).toBe(true);
  });

  it('an info line draws its icon even when the icon exists only at 24 px, like BOARD\'s (M6-FIX-01)', () => {
    const hashes = JSON.parse(readFileSync('art/recipes/expected-hashes.json', 'utf8')) as Record<string, unknown>;
    const ids = new Set(Object.keys((hashes['sprites'] ?? hashes) as Record<string, unknown>));
    const drawn = (icon: string, size: 16 | 24): string | undefined => iconFrameIds(icon, size).find((id) => ids.has(id));
    // The info panel's lines are 16 px; every HUD icon finds a frame there and in a 24 box.
    for (const icon of HUD_ICONS) {
      expect(drawn(icon, 16), icon).toBeDefined();
      expect(drawn(icon, 24), icon).toBeDefined();
    }
    expect(ids.has('icon.hud.board.16')).toBe(false);
    expect(drawn('board', 16)).toBe('icon.hud.board.24');
    expect(drawn('mine', 16)).toBe('icon.hud.mine.16');
    expect(drawn('comms', 24)).toBe('icon.hud.comms.16');
    expect(iconFrameIds('res:resource.ferrite-ore', 24)).toEqual(['icon.res.resource.ferrite-ore.16']);
    // The BOARD line of a hostile ship's panel carries the board icon.
    const info = targetInfo(target({ kind: 'ship', hostile: true, detail: 'Raider · Hull 40/90', action: act('attack', 'ATTACK', true, 'In range'), secondary: act('board', 'BOARD', false, 'Shields still up') }));
    expect(info.lines.find((l) => l.text.startsWith('BOARD'))).toEqual({ icon: 'board', text: 'BOARD: Shields still up' });
  });

  it('a hostile ship shooting at you says so once (M6-FIX-01)', () => {
    const info = targetInfo(target({ kind: 'ship', hostile: true, detail: 'Hull 40/90 · Shield 0/30 · Shooting at you', status: ['firing'], action: act('attack', 'ATTACK', true, 'In range') }));
    const texts = info.lines.map((l) => l.text);
    expect(texts.join(' | ').match(/Shooting at you/g)).toHaveLength(1);
    expect(texts).toEqual(['Hull 40/90 · Shield 0/30 · Shooting at you', 'ATTACK: In range']);
    // When the detail does not say it, the status line still does.
    expect(targetInfo(target({ kind: 'ship', hostile: true, detail: 'Hull 40/90', status: ['firing'] })).lines).toContainEqual({ icon: 'attack', text: 'Shooting at you' });
  });

  it('the info panel lays out every fact the old card had: what it is and is doing, defences, the telegraph, each action', () => {
    const ship = target({
      kind: 'ship',
      name: 'Breaker',
      detail: 'Broadside (1/3) · Hull 900/900 · CHARGING',
      status: ['charging'],
      defence: 'Shields resist NRG 15% · Armour 15%',
      hostile: true,
      action: act('attack', 'ATTACK', true, 'In range'),
      secondary: act('board', 'BOARD', false, 'Shields still up'),
      boss: { title: "Captain Kade's flagship", phase: 1, phases: 3, phaseName: 'Broadside', warning: 'Broadside charging: it fires in a moment', note: null, banner: 'BROADSIDE · BRACE', noteShort: null },
    });
    const info = targetInfo(ship);
    expect(info.title).toBe("Captain Kade's flagship");
    expect(info.kindLabel).toBe('Hostile ship');
    expect(info.lines.map((l) => l.text)).toEqual(['Broadside (1/3) · Hull 900/900 · CHARGING', 'Charging', 'Shields resist NRG 15% · Armour 15%', 'Broadside charging: it fires in a moment', 'ATTACK: In range', 'BOARD: Shields still up']);
    const creature = targetInfo(target({ kind: 'creature', reading: { species: 'species.shardling', name: 'Shardling', sentient: false, label: 'Creature', text: 'Creature: a shardling. An animal, not a person.' } }));
    expect(creature.kindLabel).toBe('Shardling · creature, not a person');
    expect(creature.lines.at(-1)).toEqual({ icon: 'scan', text: 'Creature: a shardling. An animal, not a person.' });
  });

  it('the chip\'s hint line is in the info panel, near the top with the main action\'s icon, and said once (M5-HUD-02)', () => {
    const far = targetInfo(target({ distance: 340, action: act('mine', 'MINE', false, 'Fly closer') }));
    expect(far.hint).toEqual({ icon: 'mine', text: 'Fly closer · 340' });
    expect(far.lines.map((l) => l.text)).toEqual(['Ferrite · 40 left']);
    const firing = targetInfo(target({ kind: 'ship', hostile: true, detail: 'Raider · Hull 40/90', action: act('cease', 'CEASE FIRE', true, 'All 3 guns firing'), secondary: act('board', 'BOARD', false, 'Shields still up') }));
    expect(firing.hint).toEqual({ icon: 'attack', text: 'All 3 guns firing' });
    expect(firing.lines.map((l) => l.text)).toEqual(['Raider · Hull 40/90', 'BOARD: Shields still up']);
    // A calm creature offering SCAN first: the hint is the scan's, with its icon.
    const scanning = targetInfo(target({ kind: 'creature', hostile: false, action: act('attack', 'ATTACK', true, 'Auto-fires once in range'), secondary: act('deep-scan', 'SCANNING 40% · NEW', false, 'Hold steady', 0.4) }));
    expect(scanning.hint).toEqual({ icon: 'scan', text: 'Hold steady' });
    // Nothing waiting: no hint, and every action keeps its line.
    const ready = targetInfo(target({}));
    expect(ready.hint).toBeNull();
    expect(ready.lines.map((l) => l.text)).toEqual(['Ferrite · 40 left', 'MINE: In range']);
  });
});

describe('vitals, ways and toasts (M5-HUD-01)', () => {
  it('the hold shows its count only from 80% full', () => {
    const base = { hull: 100, hullMax: 280, shield: 0, shieldMax: 150, cargoUsed: 47, cargoCapacity: 60 };
    expect(vitalsView(base)).toMatchObject({ holdCount: null, holdFull: false, hullLow: false });
    expect(vitalsView({ ...base, cargoUsed: 48 })).toMatchObject({ holdCount: '48/60', holdFull: false });
    expect(vitalsView({ ...base, cargoUsed: 60 })).toMatchObject({ holdCount: '60/60', holdFull: true });
    expect(vitalsView({ ...base, hull: 90 }).hullLow).toBe(true);
    expect(vitalsView({ ...base, cargoCapacity: 0 }).holdShare).toBe(0);
  });

  it('a way is one of eight arrows and a distance', () => {
    const s = createNewGame(content);
    const at = (dx: number, dy: number) => wayTo(s, s.ship.x + dx, s.ship.y + dy).arrow;
    expect([at(100, 0), at(100, 100), at(0, 100), at(-100, 100), at(-100, 0), at(-100, -100), at(0, -100), at(100, -100)]).toEqual(['→', '↘', '↓', '↙', '←', '↖', '↑', '↗']);
    expect(wayTo(s, s.ship.x + 300, s.ship.y + 400).distance).toBe(500);
    expect([distanceText(340), distanceText(1234), distanceText(20_000)]).toEqual(['340', '1.2k', '20k']);
  });

  it('a toast is a few words: its own when short, else its first clause, else its first words', () => {
    expect(toastShort('Rock mined out')).toBe('Rock mined out');
    expect(toastShort('Pirate destroyed. Bounty +400 Cr')).toBe('Pirate destroyed. Bounty +400 Cr');
    expect(toastShort('Lane transit to Kepler… (1 fuel cell burned) and some more words here')).toBe('Lane transit to Kepler…');
    expect(toastShort('Shield generator down: its hull is open for 8 s!')).toBe('Shield generator down');
    const long = toastShort('Every cradle is full, so the cargo drone came as 400 Cr instead and nobody minds at all');
    expect(long.length).toBeLessThanOrEqual(TOAST_MAX + 1);
    expect(long.endsWith('…')).toBe(true);
    expect(toastIcon('Sold 12 for 1,070 Cr')).toBe('credits');
    expect(toastIcon('Incoming transmission: Mara Venn. Tap COMMS.')).toBe('talk');
    expect(toastIcon('Pulse: 3 signals within 1,500.')).toBe('scan');
    expect(toastIcon('Wrong console: the vault surges.')).toBe('warn');
    expect(toastIcon('Something else entirely')).toBe('objective');
  });
});
