import { describe, expect, it } from 'vitest';
import { Game } from '../../src/application/game.ts';
import { selectContracts, selectTrade } from '../../src/application/selectors.ts';
import { STAMP_WORDS, stampClock, stampWords } from '../../src/application/stamp-words.ts';
import { audioManifest, cueDuration } from '../../src/audio/manifest.ts';
import { cueForControl, LEVER_CUE, MIN_GAP_MS, STAMP_CUE } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { LEVER_CATCH, LEVER_DRAG_PX, LEVER_SLOP_PX, LEVER_TRAVEL_PX, LeverPull, leverOffset, leverPose, UNDOCK_COMMAND } from '../../src/ui/lever-pull.ts';
import { acceptStamp, contractRow, inkOffset, SELL_ALL_ROW, sellAllStamp, sellRow, sellStamp, STAMP_LAND_MS, STAMP_MARKS_PER_ROW, STAMP_MS, stampCommand, stampCueDelay, stampPose, StampBook } from '../../src/ui/stamp-book.ts';
import { must } from './helpers.ts';

/**
 * The station terminal's stamp and Undock lever (M7-PHYS-03-STAMP, docs/design/interactive-physicality-2026-12.md §5
 * proposal 3). UI only: the stamped buttons and the lever send exactly the commands the plain buttons sent; the ink is
 * feedback read from the command's result. The DOM half is checked in the browser (docs/testing/evidence/m7-phys-stamp/).
 */

const content = bundledContent();
const sector = content.sectors.get('sector.anchor.dock-nine')!;
const dock = sector.stations[0]!;
const FERRITE = 'resource.ferrite-ore';

/** Docked at Dock Nine, onboarding done, ferrite in the hold and the board up. */
function docked(): GameState {
  let s = must(content, createNewGame(content), { type: 'SkipTutorial' });
  s = { ...s, ship: { ...s.ship, x: dock.x, y: dock.y + dock.dockRadius - 20, vx: 0, vy: 0 } };
  s = must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  return { ...s, cargo: { ...s.cargo, [FERRITE]: 30 } };
}

const words = (game: Game) => (kind: 'sell' | 'accept') => stampWords(game.content, game.state, kind);

describe('the stamped buttons send the same commands as before', () => {
  it('Sell all, Sell one or all of a good, and Accept build exactly the old command objects', () => {
    expect(sellAllStamp(7).command).toEqual({ type: 'SellAll', quoteVersion: 7 });
    expect(sellStamp(FERRITE, 1, 7).command).toEqual({ type: 'Sell', resource: FERRITE, units: 1, quoteVersion: 7 });
    expect(sellStamp(FERRITE, 30, 7).command).toEqual({ type: 'Sell', resource: FERRITE, units: 30, quoteVersion: 7 });
    expect(acceptStamp('contract.x').command).toEqual({ type: 'AcceptContract', contract: 'contract.x' });
    expect(UNDOCK_COMMAND).toEqual({ type: 'Undock' });
    // And each ink goes on its own row: the Sell all bar, the good's line, the contract (wherever it is listed).
    expect([sellAllStamp(7).key, sellStamp(FERRITE, 1, 7).key, acceptStamp('contract.x').key]).toEqual([SELL_ALL_ROW, sellRow(FERRITE), contractRow('contract.x')]);
  });

  it('the command goes out once, first, and unchanged; the stamp only reads its result', () => {
    const book = new StampBook();
    const sent: unknown[] = [];
    const s = sellStamp(FERRITE, 1, 3);
    const { result, mark } = stampCommand(book, s, (c) => (sent.push(c), { ok: true }), () => ({ word: 'SOLD', line: '00:01' }), 1000);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toBe(s.command);
    expect(result).toEqual({ ok: true });
    expect(mark).toMatchObject({ kind: 'sell', word: 'SOLD', line: '00:01', at: 1000 });
  });

  it('through the real game: a stamped Sell, Sell all, Accept and Undock leave the same state as the plain buttons', () => {
    const start = docked();
    const plain = new Game(content, start);
    const stamped = new Game(content, start);
    const book = new StampBook();
    const trade = selectTrade(content, plain.state)!;
    expect(plain.dispatch({ type: 'Sell', resource: FERRITE, units: 1, quoteVersion: trade.quoteVersion }).ok).toBe(true);
    expect(stampCommand(book, sellStamp(FERRITE, 1, trade.quoteVersion), (c) => stamped.dispatch(c), words(stamped), 0).result.ok).toBe(true);
    expect(stamped.state).toEqual(plain.state);
    const again = selectTrade(content, plain.state)!;
    expect(plain.dispatch({ type: 'SellAll', quoteVersion: again.quoteVersion }).ok).toBe(true);
    expect(stampCommand(book, sellAllStamp(again.quoteVersion), (c) => stamped.dispatch(c), words(stamped), 0).result.ok).toBe(true);
    expect(stamped.state).toEqual(plain.state);
    const offer = selectContracts(content, plain.state)!.offers.find((o) => o.blocked === null)!;
    expect(offer).toBeDefined();
    expect(plain.dispatch({ type: 'AcceptContract', contract: offer.id }).ok).toBe(true);
    expect(stampCommand(book, acceptStamp(offer.id), (c) => stamped.dispatch(c), words(stamped), 0).result.ok).toBe(true);
    expect(stamped.state).toEqual(plain.state);
    expect(stamped.state.contracts.accepted.map((c) => c.id)).toContain(offer.id);
    expect(plain.dispatch({ type: 'Undock' }).ok).toBe(true);
    expect(stamped.dispatch(UNDOCK_COMMAND).ok).toBe(true);
    expect(stamped.state).toEqual(plain.state);
    expect(stamped.state.dockedAt).toBeNull();
    // Three rows inked: the good, the Sell all bar and the job.
    expect(book.keys()).toEqual([sellRow(FERRITE), SELL_ALL_ROW, contractRow(offer.id)]);
  });

  it('a burst of fast sales: every tap sells, as plain taps would, and a row keeps at most three marks', () => {
    const start = docked();
    const plain = new Game(content, start);
    const stamped = new Game(content, start);
    const book = new StampBook();
    for (let i = 0; i < 20; i++) {
      const v = selectTrade(content, stamped.state)!.quoteVersion;
      expect(plain.dispatch({ type: 'Sell', resource: FERRITE, units: 1, quoteVersion: selectTrade(content, plain.state)!.quoteVersion }).ok).toBe(true);
      expect(stampCommand(book, sellStamp(FERRITE, 1, v), (c) => stamped.dispatch(c), words(stamped), i * 50).result.ok).toBe(true);
    }
    expect(stamped.state).toEqual(plain.state);
    expect(stamped.state.cargo[FERRITE]).toBe(10);
    const marks = book.on(sellRow(FERRITE));
    expect(marks).toHaveLength(STAMP_MARKS_PER_ROW);
    expect(marks.map((m) => m.at)).toEqual([850, 900, 950]);
  });
});

describe('a refused command leaves no ink', () => {
  it('a stale quote, an unknown contract and a sale from an empty hold are refused and nothing is marked', () => {
    const game = new Game(content, docked());
    const book = new StampBook();
    const before = game.state;
    const stale = stampCommand(book, sellStamp(FERRITE, 1, selectTrade(content, game.state)!.quoteVersion - 1), (c) => game.dispatch(c), words(game), 0);
    expect(stale.result.ok).toBe(false);
    expect(stale.mark).toBeNull();
    const unknown = stampCommand(book, acceptStamp('contract.no-such-job'), (c) => game.dispatch(c), words(game), 0);
    expect(unknown.result.ok).toBe(false);
    expect(unknown.mark).toBeNull();
    const empty = new Game(content, { ...docked(), cargo: {} });
    const none = stampCommand(book, sellAllStamp(selectTrade(content, empty.state)!.quoteVersion), (c) => empty.dispatch(c), words(empty), 0);
    expect(none.result.ok).toBe(false);
    expect(book.size).toBe(0);
    expect(book.on(sellRow(FERRITE))).toEqual([]);
    expect(game.state).toBe(before);
    // The refusal still carries its reason for the panel to show, as the plain button's did.
    expect(stale.result.ok ? '' : stale.result.detail).not.toBe('');
  });
});

describe('the ink lasts until the page changes', () => {
  it('redraws of the same page keep it; another tab, screen or the screen closing wipes it', () => {
    const book = new StampBook();
    const market = JSON.stringify({ kind: 'station', tab: 'trade' });
    book.enter(market);
    book.stamp(sellRow(FERRITE), 'sell', { word: 'SOLD', line: '00:00' }, 0);
    book.stamp(SELL_ALL_ROW, 'sell', { word: 'SOLD', line: '00:00' }, 10);
    book.enter(market);
    expect(book.keys()).toEqual([sellRow(FERRITE), SELL_ALL_ROW]);
    book.enter(JSON.stringify({ kind: 'station', tab: 'contracts' }));
    expect(book.size).toBe(0);
    book.stamp(contractRow('c1'), 'accept', { word: 'FILED', line: '00:00' }, 20);
    book.enter(JSON.stringify({ kind: 'none' }));
    expect(book.size).toBe(0);
    // Coming back to the Market is a fresh page.
    book.enter(market);
    expect(book.on(sellRow(FERRITE))).toEqual([]);
  });
});

describe('the fall, and Reduce motion', () => {
  const mark = { kind: 'sell' as const, word: 'SOLD', line: '00:00', at: 1000, n: 0 };

  it('the head lands within a tenth of a second, presses, and is gone by the end; a redraw carries on with a negative delay', () => {
    expect(STAMP_LAND_MS).toBeLessThanOrEqual(100);
    expect(stampPose(mark, 1000, false)).toEqual({ head: true, delayMs: 0, inked: false, moving: true });
    expect(stampPose(mark, 1000 + STAMP_LAND_MS, false)).toEqual({ head: true, delayMs: -STAMP_LAND_MS, inked: true, moving: true });
    expect(stampPose(mark, 1000 + STAMP_MS - 1, false).head).toBe(true);
    expect(stampPose(mark, 1000 + STAMP_MS, false)).toEqual({ head: false, delayMs: 0, inked: true, moving: false });
    // A clock that reads earlier than the tap (never in a browser) is treated as the tap itself.
    expect(stampPose(mark, 900, false).delayMs).toBe(0);
    expect(stampCueDelay(false)).toBe(STAMP_LAND_MS);
  });

  it('Reduce motion: the ink is there at once, with no head and no travel; the thunk plays at once; the lever snaps without a flicker', () => {
    expect(stampPose(mark, 1000, true)).toEqual({ head: false, delayMs: 0, inked: true, moving: false });
    expect(stampCueDelay(true)).toBe(0);
    expect(leverPose(true)).toEqual({ flicker: false, travel: false });
    expect(leverPose(false)).toEqual({ flicker: true, travel: true });
  });

  it('a pile of marks on one row sits apart in whole pixels', () => {
    const offsets = [0, 1, 2].map(inkOffset);
    expect(new Set(offsets.map((o) => o.join(','))).size).toBe(3);
    for (const [x, y] of offsets) expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
  });
});

describe('the lever: tap, drag and keyboard', () => {
  it('the keyboard (a click with detail 0) always pulls it, as the plain button did', () => {
    const lever = new LeverPull();
    expect(lever.clickPulls(0)).toBe(true);
    // Even straight after a drag: Enter or Space is never swallowed.
    lever.down(1, 100);
    lever.move(1, 100 + LEVER_DRAG_PX);
    lever.up(1);
    expect(lever.clickPulls(0)).toBe(true);
  });

  it('a tap, with a small wobble, is a tap: its click pulls it', () => {
    const lever = new LeverPull();
    lever.down(1, 100);
    expect(lever.move(1, 100 + LEVER_SLOP_PX - 1)).toBe(false);
    expect(lever.offsetPx()).toBe(0);
    expect(lever.up(1)).toBe('tap');
    expect(lever.clickPulls(1)).toBe(true);
  });

  it('a drag down catches past the detent once, and the click after it does not pull a second time', () => {
    const lever = new LeverPull();
    lever.down(5, 200);
    expect(lever.move(5, 200 + LEVER_SLOP_PX)).toBe(false);
    expect(lever.offsetPx()).toBe(leverOffset(LEVER_SLOP_PX / LEVER_DRAG_PX));
    expect(lever.move(5, 200 + Math.ceil(LEVER_DRAG_PX * LEVER_CATCH))).toBe(true);
    expect(lever.offsetPx()).toBe(LEVER_TRAVEL_PX);
    expect(lever.move(5, 200 + LEVER_DRAG_PX * 2)).toBe(false);
    expect(lever.up(5)).toBe('caught');
    expect(lever.clickPulls(1)).toBe(false);
    // The next press starts fresh.
    lever.down(6, 200);
    expect(lever.up(6)).toBe('tap');
    expect(lever.clickPulls(1)).toBe(true);
  });

  it('a drag let go before the detent springs back and does nothing; another finger is ignored', () => {
    const lever = new LeverPull();
    lever.down(1, 100);
    expect(lever.move(2, 400)).toBe(false);
    expect(lever.move(1, 100 + LEVER_SLOP_PX + 2)).toBe(false);
    expect(lever.offsetPx()).toBeGreaterThan(0);
    expect(lever.up(2)).toBe('none');
    expect(lever.up(1)).toBe('spring');
    expect(lever.offsetPx()).toBe(0);
    expect(lever.clickPulls(1)).toBe(false);
  });

  it('the handle moves in whole art pixels, from the top of its slot to the bottom', () => {
    for (let i = 0; i <= 20; i++) expect(Number.isInteger(leverOffset(i / 20))).toBe(true);
    expect(leverOffset(0)).toBe(0);
    expect(leverOffset(1)).toBe(LEVER_TRAVEL_PX);
    expect(leverOffset(2)).toBe(LEVER_TRAVEL_PX);
  });
});

describe('the cues', () => {
  const manifest = audioManifest();

  it('the stamp thunks with ui.stamp and the lever clunks with ui.lever (the haptics router keys on these ids)', () => {
    expect(STAMP_CUE).toBe('ui.stamp');
    expect(LEVER_CUE).toBe('ui.lever');
    expect(cueForControl('stamp')).toBe('ui.stamp');
    expect(cueForControl('lever')).toBe('ui.lever');
  });

  it('both are synthesised UI cues, short and quieter than combat, and a burst of sales is never held back by the gap', () => {
    const combatMax = Math.max(...manifest.cues.filter((c) => c.id.startsWith('combat.')).map((c) => c.gain));
    for (const id of [STAMP_CUE, LEVER_CUE]) {
      const cue = manifest.cues.find((c) => c.id === id)!;
      expect(cue, id).toBeDefined();
      expect(cue.ui).toBe(true);
      expect(cue.sample).toBeUndefined();
      expect(cueDuration(cue)).toBeLessThanOrEqual(0.4);
      expect(cue.gain).toBeLessThan(combatMax);
    }
    // The stamp's own cue is shorter than a quick double tap (about 100 ms apart), so each sale thunks.
    expect(MIN_GAP_MS[STAMP_CUE]).toBeLessThan(100);
    expect(cueDuration(manifest.cues.find((c) => c.id === STAMP_CUE)!)).toBeLessThan(0.15);
  });
});

describe('the stamp words', () => {
  it('each port stamps in its house style, dated by the ship clock', () => {
    const s = docked();
    expect(stampWords(content, s, 'sell').word).toBe('SOLD');
    expect(stampWords(content, s, 'accept').word).toBe('FILED');
    const foundry = [...content.sectors.values()].flatMap((x) => x.stations.map((st) => ({ st, sector: x.id }))).find((x) => x.st.faction === 'faction.klykk-mutual')!;
    const atFoundry = { ...s, sectorId: foundry.sector, dockedAt: foundry.st.id };
    expect(stampWords(content, atFoundry, 'sell').word).toBe('SETTLED');
    expect(stampWords(content, atFoundry, 'accept').word).toBe('OWED');
    expect(stampWords(content, { ...s, dockedAt: null }, 'accept').word).toBe('SIGNED');
    expect(stampClock(0)).toBe('00:00');
    expect(stampClock(30 * 60 * (4 * 60 + 12))).toBe('04:12');
    expect(stampWords(content, { ...s, tick: 30 * 60 * 75 }, 'sell').line).toBe('01:15');
  });

  it('every word fits the ink box (7 letters at most), in capitals, with no dash', () => {
    for (const set of Object.values(STAMP_WORDS)) {
      for (const w of Object.values(set)) {
        expect(w).toMatch(/^[A-Z]{2,7}$/);
      }
    }
  });
});
