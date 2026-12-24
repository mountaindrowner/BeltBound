import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { selectWorkshop, type ModuleOffer } from '../../src/application/selectors.ts';
import { suggestedFit } from '../../src/application/coach.ts';
import { HULL_JOB, offerRefusal, partLine, showroomShip, spotNames, statBars, STATION_WORDS, versus } from '../../src/application/workshop-view.ts';
import { cueForControl, FIT_CUE, MIN_GAP_MS } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { hullOf } from '../../src/domain/extra-spots.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { must } from './helpers.ts';

/**
 * M6-UI-STATION: what the Workshop's bay and the Hangar's showroom say. The names, bars, one-line changes and refusals
 * are read off the same selectors and commands the game uses, so a glance is never wrong.
 */
const content = bundledContent();
const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;

function docked(credits: number): GameState {
  let s = must(content, createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, credits, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  return must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
}
const offers = (s: GameState): { slot: string; o: ModuleOffer }[] => selectWorkshop(content, s)!.slots.flatMap((x) => x.offers.map((o) => ({ slot: x.slot, o })));

describe('plain names for the spots', () => {
  it('names every spot on every hull once, in words a phone’s tray heading holds', () => {
    for (const h of content.hulls.values()) {
      const hull = hullOf(content, h.id, h.extraMounts.map((e) => e.id));
      const names = spotNames(hull);
      expect([...names.keys()].sort()).toEqual(hull.slots.map((s) => s.id).sort());
      expect(new Set(names.values()).size, h.id).toBe(hull.slots.length);
      for (const n of names.values()) expect(n.length).toBeLessThanOrEqual(24);
    }
  });

  it('says how a pair lies', () => {
    const names = spotNames(hullOf(content, 'hull.ragline.jackal', []));
    expect(names.get('weapon-1')).toBe('Right gun, front');
    expect(names.get('weapon-2')).toBe('Right gun, back');
    expect(names.get('utility-2')).toBe('Inside bay 2');
  });
});

describe('the numbers', () => {
  it('bars run 0 to 1 for every hull and every part on sale, and a change prints what it was and what it becomes', () => {
    const s = docked(50_000);
    const view = selectWorkshop(content, s)!;
    for (const cells of [view.basic, ...offers(s).map((x) => x.o.basic)]) {
      const bars = statBars(content, s.hullId, cells);
      expect(bars.map((b) => b.label)).toEqual(['Hull', 'Arcshell', 'Damage', 'Speed', 'Cargo', 'Power']);
      for (const b of bars) {
        expect(b.from).toBeGreaterThanOrEqual(0);
        expect(b.to).toBeLessThanOrEqual(1);
        // Both numbers on one line of a phone's column.
        expect(`${b.was ?? ''}→${b.now}`.length).toBeLessThanOrEqual(12);
      }
    }
    const rack = offers(s).find((x) => x.o.module.id === 'module.utility.cargo-rack')!.o;
    expect(statBars(content, s.hullId, rack.basic).find((b) => b.label === 'Cargo')).toMatchObject({ was: '50', now: '70', trend: 'up' });
    expect(statBars(content, s.hullId, view.basic).every((b) => b.was === null && b.from === b.to)).toBe(true);
  });

  it('a row says the first changes that matter, and never the power or sustained figures', () => {
    expect(partLine('damage +12 · sustained +9 · speed -5% · power 14/40')).toEqual({ text: '+12 damage, −5% speed', down: false });
    expect(partLine('damage -7 · sustained -7 · power 9/40')).toEqual({ text: '−7 damage', down: true });
    expect(partLine('power 9/40')).toEqual({ text: '', down: false });
  });
});

describe('a refusal says what is short', () => {
  it('money: how much is missing, on the button and in the message, exactly the credits the command wants', () => {
    const s = docked(100);
    const dear = offers(s).filter((x) => x.o.blocked !== null && x.o.price > 100 && x.o.short?.kind === 'credits');
    expect(dear.length).toBeGreaterThan(3);
    for (const { o } of dear) {
      const r = offerRefusal(o)!;
      expect(r.money).toBe(true);
      expect(r.label).toBe(STATION_WORDS.shortBy(o.price - 100));
      expect(r.text).toContain((o.price - 100).toLocaleString('en-US'));
      // With exactly that much more, it is not money that stops it.
      const again = offers({ ...s, credits: o.price }).find((x) => x.o.module.id === o.module.id)!.o;
      expect(again.short?.kind).not.toBe('credits');
    }
  });

  it('power: how much more it needs; and every blocked offer has a short label and the rule’s own words', () => {
    const seen = new Set<string>();
    for (const hull of content.hulls.keys()) {
      const s = { ...docked(9_000_000), hullId: hull, fit: {}, modules: {} } as GameState;
      for (const { o } of offers(s)) {
        const r = offerRefusal(o);
        expect(r === null).toBe(o.blocked === null);
        if (r === null) continue;
        seen.add(o.short!.kind);
        expect(r.label.length).toBeLessThanOrEqual(24);
        expect(r.text.length).toBeGreaterThan(8);
      }
    }
    const tight = docked(9_000_000);
    const used = shipStats(content, tight);
    const over = offers(tight).find((x) => x.o.short?.kind === 'power')?.o;
    if (over !== undefined) expect(over.short!.by).toBeGreaterThan(0);
    expect(used.powerUsed).toBeLessThanOrEqual(used.powerBudget);
  });
});

describe('the showroom', () => {
  it('has a role for every hull and no others', () => {
    expect(Object.keys(HULL_JOB).sort()).toEqual([...content.hulls.keys()].sort());
    for (const job of Object.values(HULL_JOB)) expect(job.split(' ').length).toBeLessThanOrEqual(3);
  });

  it('answers "is it a mining ship, does it have a gun": spots on the shelf, what is fitted on yours', () => {
    const needle = showroomShip(content, 'hull.vela.needle');
    expect(needle.cutters.spots).toBe(0);
    expect(needle.guns).toEqual({ fitted: 0, spots: content.hulls.get('hull.vela.needle')!.slots.filter((x) => x.type === 'weapon').length });
    const s = docked(1000);
    const fit = Object.fromEntries(Object.entries(s.fit).map(([slot, i]) => [slot, s.modules[i]!]));
    const mine = showroomShip(content, s.hullId, fit, s.openedSpots);
    const stats = shipStats(content, s);
    expect(mine).toMatchObject({ cargo: stats.cargoCapacity, hull: stats.hullMax, shield: stats.shieldMax, power: stats.powerBudget });
    expect(mine.guns.fitted).toBeGreaterThan(0);
    expect(mine.cutters.fitted).toBeGreaterThan(0);
  });

  it('compares with the ship you fly: the difference, and both on one bar', () => {
    const a = showroomShip(content, 'hull.vela.needle');
    const b = showroomShip(content, 'hull.union.kestrel');
    for (const r of versus(a, b, false)) {
      expect(r.diff).toBe(a[r.key] - b[r.key]);
      expect(Math.max(r.share, r.tick)).toBeLessThanOrEqual(1);
      expect(r.share > r.tick).toBe(r.diff! > 0);
    }
    expect(versus(b, b, true).every((r) => r.diff === null)).toBe(true);
  });

  it('PIP’s words about a second ship are his voiced lesson, word for word', () => {
    expect(content.lessons.find((l) => l.id === 'lesson.hangar')!.text.replace(/\[\[HANGAR\]\]/, 'Hangar')).toBe(STATION_WORDS.secondShip);
  });
});

describe('the first lesson and the clunk', () => {
  it('suggests a part the Workshop can fit now', () => {
    const s = docked(50_000);
    const pick = suggestedFit(content, s)!;
    const offer = offers(s).find((x) => x.slot === pick.slot && x.o.module.id === pick.module)!.o;
    expect(offer.blocked).toBeNull();
    expect(offer.module.effects.cargo ?? 0).toBeGreaterThan(0);
    expect(suggestedFit(content, docked(0))).toBeNull();
  });

  it('a part going on has its own heavy cue', () => {
    expect(cueForControl('fit')).toBe(FIT_CUE);
    expect(MIN_GAP_MS[FIT_CUE]).toBeGreaterThan(0);
    const cues = (JSON.parse(readFileSync('content/audio.json', 'utf8')) as { cues: { id: string }[] }).cues;
    expect(cues.some((x) => x.id === FIT_CUE)).toBe(true);
  });

  it('keeps em dashes out of the new words', () => {
    const words = Object.values(STATION_WORDS).map((w) => (typeof w === 'function' ? (w as (...a: unknown[]) => string)(2, 3) : w));
    for (const w of words) expect(String(w)).not.toMatch(/—/);
  });
});
