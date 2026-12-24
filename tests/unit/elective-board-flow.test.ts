import { describe, expect, it } from 'vitest';
import { abandonElectiveCommand, electiveBoard, electiveHud, electivePreview, refusalText, startElectiveCommand } from '../../src/application/elective-views.ts';
import { EventNews } from '../../src/application/event-news.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { cmd } from '../integration/helpers.ts';
import { finale } from './endgame-helpers.ts';
import { withU2TestContent } from './elective-fixtures.ts';

/**
 * U2 end to end (M8-ENDGAME-UI-BOARD on E1b's runtime): what the Charter board offers is what StartElective starts,
 * the run's HUD box follows the run, a condition broken by a real purchase shows as broken (and its line once), Abandon
 * ends it with nothing paid, and a second run that is won pays exactly the board's Pay line. The v38 finale fixture
 * (licence ending, charter signed, docked at Dock Nine) with U2's test content (tests/unit/elective-fixtures.ts).
 */
const content = withU2TestContent(bundledContent());
const SLAG = 'elective.cinder.slag-blockade';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true };

function run(s: GameState, body: Parameters<typeof cmd>[0]): { s: GameState; events: readonly GameEvent[] } {
  const r = applyCommand(content, s, cmd(body));
  if (!r.ok) throw new Error(`${r.code}: ${r.detail}`);
  return { s: r.value.state, events: r.value.events };
}

describe('the Charter board to a run and back (U2 on E1b)', () => {
  it('starts what the board shows, breaks Low cost on a purchase, abandons with nothing paid', () => {
    let s = finale(content);
    const board = electiveBoard(content, s)!;
    expect(board.rows.map((r) => r.id)).toContain(SLAG);
    const p = electivePreview(content, s, { elective: SLAG, tier: 1, option: null, conditions: ['low-cost'] })!;
    expect(p.blocked).toBeNull();
    expect(p.facts.find((f) => f.label === 'Pay')!.text.startsWith(`${p.quote.credits.toLocaleString('en-US')} Cr`)).toBe(true);
    const credits = s.credits;

    // Start: the board's choice as StartElective.
    let out = run(s, startElectiveCommand(p.choice));
    s = out.s;
    expect(out.events).toContainEqual(expect.objectContaining({ type: 'ElectiveStarted' }));
    expect(s.electives.active).toMatchObject({ id: SLAG, tier: 1, conditions: ['low-cost'], broken: [] });
    expect(electiveBoard(content, s)!.rows.find((r) => r.id === SLAG)!.running).toBe(true);
    // A second start is refused in W1's words.
    const again = applyCommand(content, s, cmd(startElectiveCommand(p.choice)));
    expect(again.ok).toBe(false);
    if (!again.ok) expect(refusalText(again.code, again.detail)).toBe('Another elective is running. Finish it or abandon it first.');

    // The run's box.
    let hud = electiveHud(content, s)!;
    expect(hud).toMatchObject({ name: 'Slag Blockade', tierShort: 'T1', objective: 'Break the toll line', brokenLines: [] });
    expect(hud.conditions).toEqual([{ id: 'low-cost', name: 'Low cost', kept: true, note: '0 / 1,000 Cr' }]);

    // Thirty fuel cells cost more than the tier 1 limit of 1,000 Cr: Low cost breaks, once.
    out = run(s, { type: 'Buy', resource: 'resource.fuel-cell', units: 30, quoteVersion: s.markets[s.dockedAt!]!.version });
    s = out.s;
    expect(out.events).toContainEqual({ type: 'ElectiveConditionBroken', elective: SLAG, condition: 'low-cost' });
    hud = electiveHud(content, s)!;
    expect(hud.conditions[0]).toMatchObject({ id: 'low-cost', kept: false });
    expect(hud.brokenLines).toEqual([{ key: `${SLAG}@${s.electives.active!.startedTick}:low-cost`, text: 'Low cost broken. Its bonus is gone; the run goes on.' }]);
    expect(electivePreview(content, s, p.choice)!.blocked).toBe('Another elective is running. Finish it or abandon it first.');

    // Abandon: the run ends, nothing is paid, the box goes, the record counts the run and no win.
    const before = s.credits;
    out = run(s, abandonElectiveCommand());
    s = out.s;
    expect(out.events).toContainEqual(expect.objectContaining({ type: 'ElectiveEnded', reason: 'abandoned' }));
    expect(s.electives.active).toBeNull();
    expect(s.credits).toBe(before);
    expect(credits - s.credits).toBeGreaterThan(1000);
    expect(electiveHud(content, s)).toBeNull();
    expect(s.electives.record[SLAG]).toMatchObject({ runs: 1, wins: 0 });
    expect(electivePreview(content, s, p.choice)!.record).toBe('Your record: 1 run, 0 won · best tier none');
    // Abandon with no run is refused (E1b's elective-none), in the command's own words.
    const none = applyCommand(content, s, cmd(abandonElectiveCommand()));
    expect(none.ok ? null : none.code).toBe('elective-none');
  });

  it('a won run pays exactly the board’s Pay line and its goods, and the first clear only once', () => {
    let s = finale(content);
    const p = electivePreview(content, s, { elective: SLAG, tier: 2, option: null, conditions: ['fixed-loadout'] })!;
    expect(p.firstClear).not.toBeNull();
    s = run(s, startElectiveCommand(p.choice)).s;
    const credits = s.credits;
    // The toll line is broken (the objective's flag, as its set piece would set it); one world step settles it.
    let events: readonly GameEvent[] = [];
    s = { ...s, flags: { ...s.flags, 'test.break': true } };
    for (let i = 0; i < 3 && s.electives.active !== null; i++) {
      const r = stepWorld(content, s, HOLD);
      s = r.state;
      events = [...events, ...r.events];
    }
    expect(s.electives.active).toBeNull();
    const done = events.find((e) => e.type === 'ElectiveCompleted');
    expect(done).toMatchObject({ elective: SLAG, tier: 2, credits: p.quote.credits, goods: p.quote.goods, firstClear: true });
    expect(s.credits - credits).toBe(p.quote.credits);
    expect(electiveHud(content, s)).toBeNull();
    // The board now says the record and no first clear at tier 2.
    const next = electivePreview(content, s, p.choice)!;
    expect(next.record).toBe('Your record: 1 run, 1 won · best tier 2');
    expect(next.firstClear).toBeNull();
    expect(next.quote.credits).toBeLessThan(p.quote.credits);
  });

  it('every command the board and the box send is one the game accepts', () => {
    const s = finale(content);
    const start: Command = cmd(startElectiveCommand({ elective: SLAG, tier: 1, option: null, conditions: [] }));
    expect(applyCommand(content, s, start).ok).toBe(true);
  });

  it('a fixed-loadout run refuses a refit in W1’s words; a finished module plan says where the module went', () => {
    let s = finale(content);
    s = run(s, startElectiveCommand({ elective: SLAG, tier: 1, option: null, conditions: ['fixed-loadout'] })).s;
    const slot = Object.keys(s.fit)[0]!;
    const r = applyCommand(content, s, cmd({ type: 'Uninstall', slot, expectedFitVersion: s.fitVersion }));
    expect(r.ok ? null : r.code).toBe('fit-locked');
    if (!r.ok) expect(refusalText(r.code, r.detail)).toBe('Fixed loadout: fitting is locked until the run ends.');
    const news = new EventNews(content).read(s, [{ type: 'ModuleManufactured', site: 'site.x', job: 'job.1', module: 'module.utility.survey-scanner', instance: 'module.instance.9' }], false);
    expect(news).toContainEqual(expect.objectContaining({ text: `${content.modules.get('module.utility.survey-scanner')!.name} built. It's in your locker.`, category: 'trade', toast: true }));
  });
});

describe('the same flow on the shipped electives (M8-ENDGAME B2)', () => {
  const shipped = bundledContent();
  const go = (s: GameState, body: Parameters<typeof cmd>[0]) => {
    const r = applyCommand(shipped, s, cmd(body));
    if (!r.ok) throw new Error(`${r.code}: ${r.detail}`);
    return { s: r.value.state, events: r.value.events };
  };

  it('the licence board lists its eight; each preview starts the run it shows, and the box names its first objective', () => {
    const s = finale(shipped);
    const board = electiveBoard(shipped, s)!;
    expect(board.rows.length).toBe(8);
    for (const row of board.rows) {
      const def = shipped.electives.get(row.id)!;
      if (def.requires.claims > s.colonies.length) continue;
      const choice = { elective: row.id, tier: 1, option: def.options[0]?.id ?? null, conditions: [] };
      const p = electivePreview(shipped, s, choice)!;
      expect(p.blocked, row.id).toBeNull();
      const out = go(s, startElectiveCommand(p.choice));
      expect(out.s.electives.active, row.id).toMatchObject({ id: row.id, tier: 1 });
      const hud = electiveHud(shipped, out.s)!;
      expect(hud.name, row.id).toBe(def.name);
      expect(def.stages[0]!.objectives.map((o) => o.short)).toContain(hud.objective);
      // Abandoned at once: nothing paid.
      const ended = go(out.s, abandonElectiveCommand());
      expect(ended.s.credits, row.id).toBe(out.s.credits);
    }
  });

  it('a Slag Blockade run won by its set piece pays the board’s Pay line', () => {
    let s = finale(shipped);
    const p = electivePreview(shipped, s, { elective: SLAG, tier: 2, option: null, conditions: [] })!;
    s = go(s, startElectiveCommand(p.choice)).s;
    const credits = s.credits;
    // The toll line's encounter resolved as won (the flag its set piece sets when the breaker falls).
    s = { ...s, flags: { ...s.flags, 'won.encounter.elective.slag-toll': true } };
    let events: readonly GameEvent[] = [];
    for (let i = 0; i < 3 && s.electives.active !== null; i++) {
      const r = stepWorld(shipped, s, HOLD);
      s = r.state;
      events = [...events, ...r.events];
    }
    expect(events.find((e) => e.type === 'ElectiveCompleted')).toMatchObject({ elective: SLAG, tier: 2, credits: p.quote.credits, goods: p.quote.goods, firstClear: true });
    expect(s.credits - credits).toBe(p.quote.credits);
  });
});
