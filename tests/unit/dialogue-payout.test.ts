import { describe, expect, it } from 'vitest';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { enterSector } from '../../src/domain/world.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { cmd, must, openWorld, rawContent } from '../integration/helpers.ts';

/**
 * M8-CAMPAIGN-CH7: how a dialogue node pays out (src/domain/commands.ts ResolveChoice), the `repeatable` choice and the
 * `spendVoucher` effect, with their loader checks.
 *
 * A node pays once: the first choice taken there that has effects. A choice without effects (asking more, goodbye) is
 * recorded but keeps the node open, so Ivo's promise can still land 30 sections on a later visit after a first "not
 * yet". A repeatable choice (a pledge contact's muster) pays each time; it may only set flags, call a wing, start a
 * convoy or send a transmission (the merge: Zekk's council heard again). `spendVoucher` hands a voucher in (Ivo's capital promise, spent when the capital is landed or bought).
 */

type Raw = RawContent & { dialogues: Record<string, unknown>[] };
const VOUCHER = 'voucher.capital-promise';
const DIALOGUE = 'dialogue.test.payout';
/** Test-local: a node with a paying choice, a question and a goodbye; a repeatable muster; a voucher handed in. */
const dialogue = {
  id: DIALOGUE,
  start: 'offer',
  entries: [{ flag: 'test.muster', node: 'muster' }],
  nodes: {
    offer: {
      speaker: 'Ivo Serrat', expression: 'neutral', text: 'The sections, when you have them.',
      choices: [
        { id: 'land', text: 'Here they are.', next: null, effects: [{ type: 'credits', amount: 500 }, { type: 'spendVoucher', voucher: VOUCHER }], requires: [] },
        { id: 'ask', text: 'How many?', next: 'offer', effects: [] },
        { id: 'bye', text: 'Not yet.', next: null, effects: [] },
      ],
    },
    muster: {
      speaker: 'Ivo Serrat', expression: 'neutral', text: 'The claim guard is ready.',
      choices: [
        { id: 'send', text: 'Send them.', next: null, effects: [{ type: 'flag', key: 'test.mustered' }, { type: 'wing', wing: 'wing.union.claim-guard', action: 'join' }], repeatable: true },
        { id: 'bye', text: 'Later.', next: null, effects: [] },
      ],
    },
  },
};

function variant(edit: (raw: Raw) => void = () => {}): Content {
  const raw = rawContent() as Raw;
  raw.dialogues.push(structuredClone(dialogue));
  edit(raw);
  return loadContent(raw);
}
const content = variant();
const bundled = bundledContent();

/** A new game moved to the Siege Line (an allied wing only flies in its own system), holding Ivo's voucher. */
function start(): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = enterSector(content, s, 'sector.red-meridian.siege-line', 0, 2400, 0, []);
  return applyEffects(content, s, [{ type: 'voucher', id: VOUCHER, hull: null, hullClass: 'C', partsPermille: 600, assemblyPermille: 1000, text: 'Long Slip capital promise' }], []);
}
const at = (s: GameState, node: string): GameState => ({ ...s, dialogue: { id: DIALOGUE, node } });
function say(s: GameState, node: string, choice: string, events: GameEvent[] = []): GameState {
  const r = applyCommand(content, at(s, node), cmd({ type: 'ResolveChoice', dialogue: DIALOGUE, node, choice }));
  if (!r.ok) throw new Error(`${r.code} ${r.detail}`);
  events.push(...r.value.events);
  return r.value.state;
}

describe('a dialogue node pays once: the first choice with effects', () => {
  it('pays the first time; the same node again (a replay or a repeat visit) changes nothing', () => {
    const s0 = start();
    const s1 = say(s0, 'offer', 'land');
    expect(s1.credits).toBe(s0.credits + 500);
    expect(s1.industry.vouchers).toEqual([]);
    expect(s1.resolvedChoices[`${DIALOGUE}/offer`]).toBe('land');
    const s2 = say(s1, 'offer', 'land');
    expect(s2.credits).toBe(s1.credits);
  });

  it('a goodbye or a question first keeps the node open: the paying choice still pays on a later visit, once', () => {
    let s = say(start(), 'offer', 'bye');
    expect(s.resolvedChoices[`${DIALOGUE}/offer`]).toBe('bye');
    s = say(s, 'offer', 'ask');
    const before = s.credits;
    const events: GameEvent[] = [];
    s = say(s, 'offer', 'land', events);
    expect(s.credits).toBe(before + 500);
    expect(s.resolvedChoices[`${DIALOGUE}/offer`]).toBe('land');
    // Paid now: neither the goodbye nor the paying choice changes anything again.
    expect(say(say(s, 'offer', 'bye'), 'offer', 'land').credits).toBe(s.credits);
  });

  it('a repeatable choice pays each time (a lost wing mustered again); joining the wing already flying changes nothing', () => {
    const events: GameEvent[] = [];
    let s = say(start(), 'muster', 'send', events);
    expect(s.alliedWing?.wing).toBe('wing.union.claim-guard');
    s = say(s, 'muster', 'send', events);
    expect(events.filter((e) => e.type === 'WingJoined')).toHaveLength(1);
    s = { ...s, alliedWing: null };
    s = say(s, 'muster', 'send', events);
    expect(s.alliedWing?.ships).toHaveLength(4);
    expect(events.filter((e) => e.type === 'WingJoined')).toHaveLength(2);
  });

  it('a repeatable transmission (Zekk\'s council heard again, M8-CAMPAIGN merge) queues the conversation each time, never twice at once', () => {
    const council = 'dialogue.reach.council';
    const withCall = variant((raw) => {
      const d = (raw.dialogues as Record<string, unknown>[]).find((x) => x['id'] === DIALOGUE) as typeof dialogue;
      (d.nodes.muster.choices[0] as { effects: unknown[] }).effects = [{ type: 'transmission', dialogue: council }];
    });
    const send = (s: GameState): GameState => must(withCall, at(s, 'muster'), { type: 'ResolveChoice', dialogue: DIALOGUE, node: 'muster', choice: 'send' });
    let s = send(start());
    expect(s.comms).toEqual([council]);
    // Asked again before it was heard: still one waiting.
    s = send(s);
    expect(s.comms).toEqual([council]);
    // Heard (opened), then asked again: queued again.
    s = must(withCall, s, { type: 'OpenComms' });
    expect(s.comms).toEqual([]);
    expect(s.dialogue?.id).toBe(council);
    s = send({ ...s, dialogue: null });
    expect(s.comms).toEqual([council]);
    // The shipped choice is the same shape: Zekk's `council-done` / `again` sends the council and is repeatable.
    const zekk = bundled.dialogues.get('dialogue.zekk.charter-ring')!;
    expect(zekk.nodes['council-done']!.choices.find((c) => c.id === 'again')).toMatchObject({ repeatable: true, effects: [{ type: 'transmission', dialogue: council }] });
    expect(zekk.nodes['council']!.choices.find((c) => c.id === 'hear')!.effects).toEqual([{ type: 'transmission', dialogue: council }]);
  });

  it('a refused choice leaves the state untouched; an unknown choice or a stale node is refused', () => {
    const s = start();
    const locked = variant((raw) => {
      const d = (raw.dialogues as Record<string, unknown>[]).find((x) => x['id'] === DIALOGUE) as typeof dialogue;
      (d.nodes.offer.choices[0] as { requires: unknown[] }).requires = [{ type: 'credits', amount: 1_000_000 }];
    });
    const r = applyCommand(locked, at(s, 'offer'), cmd({ type: 'ResolveChoice', dialogue: DIALOGUE, node: 'offer', choice: 'land' }));
    expect(r.ok).toBe(false);
    expect(applyCommand(content, at(s, 'offer'), cmd({ type: 'ResolveChoice', dialogue: DIALOGUE, node: 'offer', choice: 'nope' })).ok).toBe(false);
    expect(applyCommand(content, at(s, 'muster'), cmd({ type: 'ResolveChoice', dialogue: DIALOGUE, node: 'offer', choice: 'land' })).ok).toBe(false);
  });
});

describe('spendVoucher', () => {
  it('hands the voucher in; one not held changes nothing', () => {
    const s = start();
    const spent = applyEffects(content, s, [{ type: 'spendVoucher', voucher: VOUCHER }], []);
    expect(spent.industry.vouchers).toEqual([]);
    expect(applyEffects(content, spent, [{ type: 'spendVoucher', voucher: VOUCHER }], [])).toEqual(spent);
  });
});

describe('the loader', () => {
  const refuses = (edit: (raw: Raw) => void, message: RegExp): void => {
    expect(() => variant(edit)).toThrow(message);
  };
  const choice = (raw: Raw, node: 'offer' | 'muster', i: number): Record<string, unknown> => ((raw.dialogues as Record<string, unknown>[]).find((x) => x['id'] === DIALOGUE) as typeof dialogue).nodes[node].choices[i] as Record<string, unknown>;

  it('refuses a repeatable choice that pays, charges or hands goods over, or does nothing; and repeatable: false', () => {
    refuses((raw) => Object.assign(choice(raw, 'offer', 0), { repeatable: true }), /repeatable choice "land" may only/);
    refuses((raw) => Object.assign(choice(raw, 'offer', 2), { repeatable: true }), /repeatable choice "bye" may only/);
    refuses((raw) => Object.assign(choice(raw, 'muster', 0), { repeatable: false }), /repeatable/);
    // A transmission is allowed beside flags, but not beside a payout.
    expect(() => variant((raw) => Object.assign(choice(raw, 'muster', 0), { effects: [{ type: 'flag', key: 'test.mustered' }, { type: 'transmission', dialogue: 'dialogue.reach.council' }] }))).not.toThrow();
    refuses((raw) => Object.assign(choice(raw, 'muster', 0), { effects: [{ type: 'transmission', dialogue: 'dialogue.reach.council' }, { type: 'credits', amount: 10 }] }), /repeatable choice "send" may only/);
  });

  it('refuses spending a voucher no effect grants, or an unknown voucher id shape', () => {
    refuses((raw) => Object.assign(choice(raw, 'offer', 0), { effects: [{ type: 'spendVoucher', voucher: 'voucher.test.nobody' }] }), /spends voucher\.test\.nobody, which no effect grants/);
    refuses((raw) => Object.assign(choice(raw, 'offer', 0), { effects: [{ type: 'spendVoucher', voucher: 'capital-promise' }] }), /voucher/);
  });

  it('lets one scripted encounter be armed with a different enemy elsewhere (the standoff by pledge), nothing else different', () => {
    const arm = (enemy: string, x = 3800) => ({ type: 'encounter', id: 'encounter.siege-flagship', enemy, sector: 'sector.red-meridian.siege-line', x, y: 800, radius: 1400, hullPermille: 1000 });
    expect(() => variant((raw) => Object.assign(choice(raw, 'muster', 1), { effects: [arm('enemy.helix.aegis')] }))).not.toThrow();
    refuses((raw) => Object.assign(choice(raw, 'muster', 1), { effects: [arm('enemy.helix.aegis', 3700)] }), /encounter\.siege-flagship is armed differently elsewhere/);
  });
});
