import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EVENT_CATEGORY, EventNews, newsDrafts } from '../../src/application/event-news.ts';
import { Game } from '../../src/application/game.ts';
import { selectMessageHistory, formatGameTime } from '../../src/application/message-views.ts';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { appendMessages, clipMessage, MESSAGE_BATCH_MAX, MESSAGE_CATEGORIES, MESSAGE_LOG_SIZE, MESSAGE_TEXT_MAX, messageTextProblem, type MessageDraft, type MessageEntry } from '../../src/domain/message-log.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { assertInvariants, flyTo, must, steps, withoutNewListings } from './helpers.ts';

/** The saved message log (M5-HUD-02): the domain's bounds and checks, the save schema 20, and the news written from events. */
const content = bundledContent();
const DOCK_NINE = 'sector.anchor.dock-nine';
const dock = content.sectors.get(DOCK_NINE)!.stations[0]!;
const HOLD = { thrust: { x: 0, y: 0 }, brake: true };

const logged = (s: GameState, drafts: readonly MessageDraft[]): GameState => {
  const r = appendMessages(s, drafts);
  if (!r.ok) throw new Error(r.detail);
  return r.value;
};

const roundTrip = (s: GameState): GameState => {
  const d = decodeSave(encodeSave(s, 5, 1), content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
};

/** A save of `s` with its payload changed after encoding (still correctly checksummed), at a given schema. */
const forge = (s: GameState, mutate: (raw: Record<string, unknown>) => void, schemaVersion = SAVE_SCHEMA_VERSION): string => {
  const raw = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
  // A save never holds a docking sequence (M7-STATION-PILOT): the state's `docking` is not in the save format.
  delete raw['docking'];
  mutate(raw);
  const payload = JSON.stringify(raw);
  return JSON.stringify({ schemaVersion, contentVersion: s.contentVersion, revision: 2, savedAtUtcMs: 0, checksum: checksum(payload), payload });
};

/** A pilot who has flown a little, docked at Dock Nine, with news in every category. */
function withHistory(): GameState {
  let s = createNewGame(content);
  s = steps(content, s, HOLD, 90);
  s = logged(s, [{ category: 'system', text: 'Rock mined out' }, { category: 'discovery', text: 'Scanner: Tallow charted' }]);
  s = flyTo(content, s, dock.x, dock.y, dock.dockRadius - 20);
  s = must(content, must(content, s, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
  return logged(s, [{ category: 'trade', text: 'Sold 12 for 180 Cr' }, { category: 'missions', text: 'Mission complete: The Broken Contract. 150 Cr.' }, { category: 'comms', text: 'Incoming transmission: PIP. Tap COMMS.' }, { category: 'combat', text: 'Raider down.' }]);
}

describe('the message log in the domain (src/domain/message-log.ts)', () => {
  it('stamps each message with the game time and the place, oldest first, and leaves the old state untouched', () => {
    const s0 = steps(content, createNewGame(content), HOLD, 45);
    const s1 = logged(s0, [{ category: 'trade', text: 'Sold 3 for 45 Cr' }, { category: 'system', text: 'Hold full' }]);
    expect(s0.messageLog).toEqual([]);
    expect(s1.messageLog).toEqual([
      { tick: 45, category: 'trade', text: 'Sold 3 for 45 Cr', sector: DOCK_NINE, station: null },
      { tick: 45, category: 'system', text: 'Hold full', sector: DOCK_NINE, station: null },
    ]);
    // Docked, the station is the place too. Nothing else in the state changes.
    const docked = withHistory();
    expect(docked.messageLog.at(-1)).toMatchObject({ station: dock.id, sector: DOCK_NINE });
    expect({ ...s1, messageLog: [] }).toEqual(s0);
    // An empty batch is a no-op.
    expect(appendMessages(s1, [])).toEqual({ ok: true, value: s1 });
  });

  it(`keeps only the newest ${MESSAGE_LOG_SIZE}`, () => {
    let s = createNewGame(content);
    for (let i = 0; i < 25; i++) {
      s = steps(content, s, HOLD, 1);
      s = logged(s, Array.from({ length: 10 }, (_, k) => ({ category: MESSAGE_CATEGORIES[(i + k) % MESSAGE_CATEGORIES.length]!, text: `News ${i * 10 + k}` })));
    }
    expect(s.messageLog.length).toBe(MESSAGE_LOG_SIZE);
    expect(s.messageLog[0]!.text).toBe(`News ${250 - MESSAGE_LOG_SIZE}`);
    expect(s.messageLog.at(-1)!.text).toBe('News 249');
    // Still in order after dropping the oldest.
    expect(s.messageLog.every((m, i, all) => i === 0 || all[i - 1]!.tick <= m.tick)).toBe(true);
    expect(roundTrip(s).messageLog).toEqual(s.messageLog);
  });

  it('refuses a batch with any bad message and changes nothing', () => {
    const s = createNewGame(content);
    const good = { category: 'trade' as const, text: 'Sold 3 for 45 Cr' };
    const bad = (drafts: unknown): ReturnType<typeof appendMessages> => appendMessages(s, drafts as MessageDraft[]);
    expect(bad([good, { category: 'gossip', text: 'x' }])).toMatchObject({ ok: false, code: 'invalid' });
    expect(bad([{ category: 'trade', text: '' }])).toMatchObject({ ok: false, detail: 'message text is empty or padded' });
    expect(bad([{ category: 'trade', text: ' padded ' }])).toMatchObject({ ok: false, detail: 'message text is empty or padded' });
    expect(bad([{ category: 'trade', text: 'two\nlines' }])).toMatchObject({ ok: false, detail: 'message text is not one plain line' });
    expect(bad([{ category: 'trade', text: 'x'.repeat(MESSAGE_TEXT_MAX + 1) }])).toMatchObject({ ok: false, detail: 'message text is too long' });
    expect(bad([{ category: 'trade', text: 7 }])).toMatchObject({ ok: false, detail: 'message text is not text' });
    expect(bad([null])).toMatchObject({ ok: false });
    expect(bad(Array.from({ length: MESSAGE_BATCH_MAX + 1 }, () => good))).toMatchObject({ ok: false });
    expect(bad('Sold')).toMatchObject({ ok: false });
    expect(s.messageLog).toEqual([]);
    expect(bad([good, ...Array.from({ length: MESSAGE_BATCH_MAX - 1 }, () => good)]).ok).toBe(true);
  });

  it('clips any text to one plain line the log accepts', () => {
    expect(clipMessage('  Radio:\n  [klik]   “hello”  ')).toBe('Radio: [klik] “hello”');
    const long = clipMessage(`${'word '.repeat(200)}end`);
    expect(long.length).toBe(MESSAGE_TEXT_MAX);
    expect(long.endsWith('…')).toBe(true);
    for (const t of ['a b', '\u0007bell', 'tab\there', 'x'.repeat(MESSAGE_TEXT_MAX + 50)]) expect(messageTextProblem(clipMessage(t))).toBeNull();
  });

  it('is deterministic: the same state and the same news give the same log', () => {
    // The helper names its setup commands uniquely per run (helpers.ts cmd); everything else must match exactly.
    const one = withHistory();
    const two = withHistory();
    expect({ ...one, processedCommands: [] }).toEqual({ ...two, processedCommands: [] });
    expect(one.messageLog.length).toBe(6);
  });
});

describe('save schema 20: the message log', () => {
  it('a v19 save written by the 6a41e04 build (the onboarding done, Mara\'s job pinned, two calls waiting) loads with an empty log and plays on', () => {
    const text = readFileSync('tests/fixtures/save-v19-onboarding-done-brrk-answered.json', 'utf8').trim();
    const raw = JSON.parse(JSON.parse(text).payload) as Record<string, unknown>;
    expect(raw['schemaVersion']).toBe(19);
    expect(raw['messageLog']).toBeUndefined();
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(d.detail);
    const s = d.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(SAVE_SCHEMA_VERSION).toBe(39);
    expect(s.edgeRecall).toBeNull();
    expect(s.messageLog).toEqual([]);
    // v22 doubled Dock Nine (M6-WORLD-SCALE): the ship is at the same place in it; its rocks are the doubled field.
    // (v32 gives it a turn rate of 0, at rest: a v19 save never held one.)
    const ship = raw['ship'] as GameState['ship'];
    expect(s.ship).toEqual({ ...ship, x: ship.x * 2, y: ship.y * 2, spin: 0 });
    expect(s.asteroids).toEqual(generateSectorRocks(content, s.sectorId));
    // Everything else is the v19 save as written (schema 38 adds no allied wing: `alliedWing` null).
    expect(s.alliedWing).toBeNull();
    expect({ ...s, docking: undefined, schemaVersion: 19, messageLog: undefined, edgeRecall: undefined, pilot: undefined, alliedWing: undefined, legacy: undefined, electives: undefined, livery: undefined, ship, asteroids: raw['asteroids'], fauna: raw['fauna'], systems: { ...s.systems, strafe: undefined, sigils: undefined, racks: undefined, pilotFire: undefined, volley: undefined, cradle: undefined, shots: undefined, nextShot: undefined }, openedSpots: undefined, spotFees: undefined, hostileLog: undefined, fireModes: undefined, hangar: s.hangar.map((sh) => ({ ...sh, openedSpots: undefined, spotFees: undefined, fireModes: undefined, livery: undefined })), markets: withoutNewListings(s.markets) }).toEqual({ ...raw, messageLog: undefined });
    expect(s.missions.pinned).toBe('mission.ch1.empty-rock');
    expect(s.comms.length).toBe(2);
    // It plays on, and news joins the log and is saved with it.
    const game = new Game(content, s, 'fixture');
    const news = new EventNews(content);
    game.subscribe((events) => game.logMessages(newsDrafts(news.read(game.state, events, false))));
    expect(game.dispatch({ type: 'OpenComms' }).ok).toBe(true);
    for (let i = 0; i < 60; i++) game.step(HOLD);
    assertInvariants(content, game.state);
    const back = roundTrip(game.state);
    expect(back).toEqual(game.state);
  });

  it('a save with a full history round-trips exactly and plays on identically', () => {
    const s = withHistory();
    expect(s.messageLog.length).toBe(6);
    const back = roundTrip(s);
    expect(back).toEqual(s);
    expect(steps(content, back, HOLD, 30)).toEqual(steps(content, s, HOLD, 30));
  });

  it('refuses saved logs that do not add up', () => {
    const s = withHistory();
    const entry = (over: Partial<MessageEntry>): MessageEntry => ({ ...s.messageLog[0]!, ...over });
    const withLog = (log: unknown): string => forge(s, (raw) => (raw['messageLog'] = log));
    expect(decodeSave(withLog([entry({ category: 'gossip' as never })]), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(withLog([{ ...entry({}), extra: 1 }]), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(withLog([entry({ text: '' })]), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(withLog([entry({ tick: -1 })]), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(withLog([entry({ tick: 1.5 })]), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(withLog(Array.from({ length: MESSAGE_LOG_SIZE + 1 }, () => entry({}))), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(withLog('Sold 3'), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(forge(s, (raw) => delete raw['messageLog']), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(withLog([entry({ text: 'two\nlines' })]), content)).toMatchObject({ ok: false, code: 'invalid', detail: 'a logged message is malformed' });
    expect(decodeSave(withLog([entry({ text: ' padded' })]), content)).toMatchObject({ ok: false, code: 'invalid', detail: 'a logged message is malformed' });
    expect(decodeSave(withLog([entry({ tick: 50 }), entry({ tick: 40 })]), content)).toMatchObject({ ok: false, code: 'invalid', detail: 'the message log is out of order' });
    expect(decodeSave(withLog([entry({ tick: s.tick + 1 })]), content)).toMatchObject({ ok: false, code: 'invalid', detail: 'the message log is out of order' });
    expect(decodeSave(withLog([entry({ sector: 'sector.nowhere' })]), content)).toMatchObject({ ok: false, code: 'unknown-content' });
    expect(decodeSave(withLog([entry({ station: 'station.nowhere' })]), content)).toMatchObject({ ok: false, code: 'unknown-content' });
    // A station of another sector is not a place in this one.
    const elsewhere = [...content.sectors.values()].find((x) => x.id !== DOCK_NINE && x.stations.length > 0)!;
    expect(decodeSave(withLog([entry({ station: elsewhere.stations[0]!.id })]), content)).toMatchObject({ ok: false, code: 'unknown-content' });
    // A v19 save never had a log: one that claims one is malformed.
    const v19 = JSON.parse(JSON.parse(readFileSync('tests/fixtures/save-v19-onboarding-done-brrk-answered.json', 'utf8').trim()).payload) as Record<string, unknown>;
    const payload = JSON.stringify({ ...v19, messageLog: [] });
    expect(decodeSave(JSON.stringify({ schemaVersion: 19, contentVersion: s.contentVersion, revision: 2, savedAtUtcMs: 0, checksum: checksum(payload), payload }), content)).toMatchObject({ ok: false, code: 'corrupt' });
    // The well-formed log loads.
    expect(decodeSave(withLog(s.messageLog), content).ok).toBe(true);
  });
});

describe('news from events (src/application/event-news.ts)', () => {
  it('every event that says something has a category the log takes', () => {
    for (const [type, category] of Object.entries(EVENT_CATEGORY)) expect(MESSAGE_CATEGORIES, type).toContain(category);
  });

  it('real commands through the Game: what the HUD tells is what the log keeps, with its category, and it survives a save', () => {
    const game = new Game(content, createNewGame(content), 'news');
    const news = new EventNews(content);
    const told: string[] = [];
    game.subscribe((events) => {
      const items = news.read(game.state, events, false);
      told.push(...items.map((n) => n.text));
      game.logMessages(newsDrafts(items));
    });
    const rock = game.state.asteroids.find((a) => a.resource === 'resource.ferrite-ore')!;
    game.dispatch({ type: 'SelectTarget', target: rock.id });
    game.reset(flyTo(content, game.state, rock.x, rock.y, rock.radius + 40));
    expect(game.dispatch({ type: 'StartMining' }).ok).toBe(true);
    for (let i = 0; i < 30 * 8; i++) game.step(HOLD);
    game.reset(flyTo(content, game.state, dock.x, dock.y, dock.dockRadius - 20));
    expect(game.dispatch({ type: 'Dock', station: dock.id }).ok).toBe(true);
    expect(game.dispatch({ type: 'SkipDocking' }).ok).toBe(true);
    expect(game.dispatch({ type: 'SellAll', quoteVersion: game.state.markets[dock.id]!.version }).ok).toBe(true);
    const log = game.state.messageLog;
    expect(log.map((m) => m.text)).toEqual(told);
    const sold = log.find((m) => m.text.startsWith('Sold '))!;
    expect(sold).toMatchObject({ category: 'trade', station: dock.id, sector: DOCK_NINE });
    expect(sold.text).toMatch(/^Sold \d+ for [\d,]+ Cr/);
    // The berth hails first as the docking starts (M7-WORLD-02: Dock Nine traffic). Selling finishes the opening's
    // first objective: its news is a mission's, told after the sale.
    expect(log.map((m) => m.category)).toEqual(['system', 'trade', 'missions']);
    expect(log[0]!.text).toMatch(/^Dock Nine traffic: /);
    expect(log[2]!.text).toMatch(/^Done: /);
    expect(roundTrip(game.state).messageLog).toEqual(log);
    assertInvariants(content, game.state);
  });

  it('tells each kind of news in its category, the sector name in the log only, a rank and a second call a moment later', () => {
    const s = createNewGame(content);
    const news = new EventNews(content);
    const read = (events: GameEvent[]) => news.read(s, events, false);
    const shale = [...content.sectors.values()].find((x) => x.id !== DOCK_NINE && x.system === content.sectors.get(DOCK_NINE)!.system)!;
    expect(read([{ type: 'SectorChanged', from: DOCK_NINE, to: shale.id } as GameEvent])).toEqual([{ text: `Entered ${shale.name}`, category: 'discovery', toast: false }]);
    const lang = [...content.languages.values()][0]!;
    const rank = content.fluency[1]!;
    const fluent = read([{ type: 'FluencyReached', language: lang.id, rank: rank.id }]);
    expect(fluent).toMatchObject([{ category: 'discovery', delayMs: 4600, toast: true }]);
    expect(fluent[0]!.text).toContain(` now ${rank.name}.`);
    const opening = [...content.missions.values()][0]!;
    const call = [...content.dialogues.keys()][0]!;
    const done = read([{ type: 'MissionCompleted', mission: opening.id } as GameEvent, { type: 'TransmissionQueued', dialogue: call }]);
    expect(done.map((n) => [n.category, n.delayMs ?? 0])).toEqual([['missions', 0], ['comms', 4600]]);
    expect(done[0]!.text).toBe(`Mission complete: ${opening.title}. ${opening.rewardText}.`);
    // A patrol that hailed and moved on is not a pirate breaking off (the reader remembers who hailed).
    const patrol = [...content.enemies.values()][0]!;
    const hail = read([{ type: 'PatrolHailed', enemy: 'enemy.instance.7', def: patrol.id, warning: false }]);
    expect(hail).toMatchObject([{ category: 'comms' }]);
    expect(hail[0]!.text.startsWith(`${patrol.name}: “`)).toBe(true);
    expect(read([{ type: 'EnemyLeft', enemy: 'enemy.instance.7', reason: 'broke-off' } as GameEvent])).toMatchObject([{ text: 'The patrol moved on.', category: 'combat' }]);
    expect(read([{ type: 'EnemyLeft', enemy: 'enemy.instance.8', reason: 'fled' } as GameEvent])).toMatchObject([{ text: 'The pirate limped away.', category: 'combat' }]);
    expect(read([{ type: 'MiningStopped', reason: 'cargo-full' }])).toEqual([{ text: 'Hold full: sell at a station', category: 'system', toast: true, ms: 2200, short: 'Hold full', icon: 'cargo' }]);
    // Quiet events say nothing.
    expect(read([{ type: 'MiningStopped', reason: 'manual' }, { type: 'Undocked', station: dock.id } as GameEvent])).toEqual([]);
  });

  it('the drafts fit the log, whatever the words', () => {
    const drafts = newsDrafts([{ text: `Radio: ${'[klik] '.repeat(150)}`, category: 'comms', toast: true }, { text: '   ', category: 'system', toast: true }]);
    expect(drafts.length).toBe(1);
    expect(appendMessages(createNewGame(content), drafts).ok).toBe(true);
  });
});

describe('the message history (src/application/message-views.ts)', () => {
  it('newest first, filtered by category with counts, each with the game time and the place', () => {
    const s = withHistory();
    const all = selectMessageHistory(content, s, 'all');
    expect(all.rows.map((r) => r.text)).toEqual([...s.messageLog].reverse().map((m) => m.text));
    expect(all.counts).toEqual({ all: 6, missions: 1, trade: 1, combat: 1, discovery: 1, comms: 1, system: 1 });
    expect(all.rows[0]).toMatchObject({ category: 'combat', icon: 'attack', place: dock.name, placeFull: `Docked at Dock Nine · ${content.systems.get(content.sectors.get(DOCK_NINE)!.system)!.name}`, time: formatGameTime(s.tick) });
    expect(all.rows.at(-1)).toMatchObject({ category: 'system', place: content.sectors.get(DOCK_NINE)!.name, time: '0:00:03' });
    const trade = selectMessageHistory(content, s, 'trade');
    expect(trade.rows.map((r) => r.text)).toEqual(['Sold 12 for 180 Cr']);
    expect(trade.counts).toEqual(all.counts);
    expect(new Set(all.rows.map((r) => r.key)).size).toBe(6);
    // A station named apart from its sector: both are said.
    const other = [...content.sectors.values()].find((x) => x.stations.some((st) => st.name !== x.name))!;
    const st = other.stations.find((x) => x.name !== other.name)!;
    const away = logged({ ...createNewGame(content), sectorId: other.id, dockedAt: st.id }, [{ category: 'trade', text: 'Sold 1 for 5 Cr' }]);
    expect(selectMessageHistory(content, away, 'all').rows[0]).toMatchObject({ place: st.name, placeFull: `Docked at ${st.name}, ${other.name} · ${content.systems.get(other.system)!.name}` });
  });

  it('formats game time as a clock', () => {
    expect(formatGameTime(0)).toBe('0:00:00');
    expect(formatGameTime(30 * 249)).toBe('0:04:09');
    expect(formatGameTime(30 * (12 * 3600 + 30 * 60))).toBe('12:30:00');
    expect(formatGameTime(-5)).toBe('0:00:00');
  });
});
