import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { selectCodex, selectContracts } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { clauseBonusPermille, fluencyOf, learnPhrase, translate } from '../../src/domain/language.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { assertInvariants, cmd, must, pastTranslator, steps, openWorld } from './helpers.ts';

const content = bundledContent();
const CT = 'language.clicktrade';
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const clicktrade = content.languages.get(CT)!;
const foundrySector = content.sectors.get('sector.cinder.foundry-exchange')!;
const foundry = foundrySector.stations[0]!;

/** The v10 fixture: docked at the Foundry Exchange after Brrk's exchange, one Foundry job in hand. */
function atFoundry(): GameState {
  const d = decodeSave(readFileSync('tests/fixtures/save-v10-docked-in-cinder.json', 'utf8').trim(), content);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return { ...d.value.state, credits: 5000 };
}
const known = (s: GameState): readonly string[] => s.lexicon[CT] ?? [];

describe('Clicktrade content', () => {
  it('has twelve phrase groups, each with its own source somewhere in the game', () => {
    expect(clicktrade.phrases).toHaveLength(12);
    const sources = new Set<string>();
    for (const d of content.dialogues.values()) for (const n of Object.values(d.nodes)) for (const c of n.choices) for (const e of c.effects) if (e.type === 'learn') sources.add(e.phrase);
    for (const sector of content.sectors.values()) {
      if (sector.chatter) sources.add(sector.chatter.teaches.phrase);
      for (const l of sector.landmarks) if (l.teaches) sources.add(l.teaches.phrase);
      for (const st of sector.stations) {
        for (const p of st.phrasebook?.phrases ?? []) sources.add(p);
        for (const l of st.contractLessons) sources.add(l.phrase);
      }
    }
    expect([...sources].sort()).toEqual(clicktrade.phrases.map((p) => p.id).sort());
  });
});

describe('learning', () => {
  it('is idempotent and ranks follow the masterplan: 3 conversational, 7 fluent, 12 specialist', () => {
    let s = openWorld(createNewGame(content));
    expect(fluencyOf(content, s, CT)).toBe('unfamiliar');
    expect(fluencyOf(content, s, 'language.trade-basic')).toBe('specialist');
    const events: GameEvent[] = [];
    for (const p of clicktrade.phrases) {
      s = learnPhrase(content, s, { language: CT, phrase: p.id }, 'dialogue', events);
      s = learnPhrase(content, s, { language: CT, phrase: p.id }, 'dialogue', events);
    }
    expect(known(s)).toHaveLength(12);
    expect(events.filter((e) => e.type === 'PhraseLearned')).toHaveLength(12);
    expect(events.filter((e) => e.type === 'FluencyReached').map((e) => (e.type === 'FluencyReached' ? e.rank : ''))).toEqual(['conversational', 'fluent', 'specialist']);
    expect(learnPhrase(content, s, { language: CT, phrase: 'nonsense' }, 'dialogue', [])).toBe(s);
  });

  it('translations are authored per rank, and known tokens are marked', () => {
    let s = openWorld(createNewGame(content));
    expect(translate(content, s, 'utterance.klykk.radio-chatter').text).toBe('Something about ore, a number and a debt.');
    for (const p of ['resource', 'number', 'bargain']) s = learnPhrase(content, s, { language: CT, phrase: p }, 'phrasebook', []);
    const t = translate(content, s, 'utterance.klykk.radio-chatter');
    expect(t.rank).toBe('conversational');
    expect(t.text).toBe('They offer ore if someone settles a favour.');
    expect(t.tokens.every((x) => x.known)).toBe(true);
    expect(translate(content, s, 'utterance.klykk.exchange-hail').tokens.map((x) => x.known)).toEqual([false, false, false]);
  });
});

describe('where phrases come from', () => {
  it('Brrk teaches the greeting by helping, then three more on request, and never again', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    const brrk = content.sectors.get('sector.anchor.dock-nine')!.contacts[0]!;
    s = { ...s, ship: { ...s.ship, x: brrk.x, y: brrk.y + brrk.talkRadius - 10 } };
    const say = (choice: string): void => {
      s = must(content, s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice });
    };
    s = pastTranslator(content, must(content, s, { type: 'Talk', contact: brrk.id }));
    say('help-sandwich');
    expect(known(s)).toEqual(['greeting']);
    say('next');
    say('ask-clicktrade');
    say('learned');
    say('thanks');
    expect([...known(s)].sort()).toEqual(['apology', 'greeting', 'idiom', 'intent']);
    expect(fluencyOf(content, s, CT)).toBe('conversational');
    // Talking again: the lessons are there to reread, but teach nothing new.
    s = must(content, s, { type: 'Talk', contact: brrk.id });
    say('ask-clicktrade');
    say('learned');
    say('thanks');
    expect(known(s)).toHaveLength(4);
  });

  it('a primer at the Foundry Exchange teaches three phrases once', () => {
    const s = atFoundry();
    const r = applyCommand(content, s, cmd({ type: 'BuyPhrasebook' }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.state.credits).toBe(5000 - 400);
    expect([...known(r.value.state)].sort()).toEqual(['bargain', 'greeting', 'number', 'resource']);
    expect(applyCommand(content, r.value.state, cmd({ type: 'BuyPhrasebook' }))).toMatchObject({ ok: false, code: 'nothing-new' });
    expect(applyCommand(content, must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' }), cmd({ type: 'BuyPhrasebook' }))).toMatchObject({ ok: false, code: 'not-docked' });
  });

  it('radio chatter near the exchange is heard once and teaches "location"', () => {
    let s = must(content, must(content, atFoundry(), { type: 'Undock' }), { type: 'SkipDocking' });
    const r = applyCommand(content, s, cmd({ type: 'ScanPulse' }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.events).toContainEqual({ type: 'ChatterHeard', utterance: 'utterance.klykk.radio-chatter' });
    expect(known(r.value.state)).toContain('location');
    s = steps(content, r.value.state, HOLD, 8 * 30);
    const again = applyCommand(content, s, cmd({ type: 'ScanPulse' }));
    expect(again.ok && again.value.events.some((e) => e.type === 'ChatterHeard' || e.type === 'PhraseLearned')).toBe(false);
  });

  it('a maintenance log on the cold crucible teaches "technical" when salvaged', () => {
    const crucible = foundrySector.landmarks.find((l) => l.id === 'landmark.cold-crucible')!;
    let s = must(content, must(content, atFoundry(), { type: 'Undock' }), { type: 'SkipDocking' });
    s = { ...s, ship: { ...s.ship, x: crucible.x, y: crucible.y + 30, vx: 0, vy: 0 } };
    s = must(content, s, { type: 'Salvage', landmark: crucible.id });
    expect(known(s)).toContain('technical');
  });

  it('finished Foundry jobs teach "honorific" after the first and "formal pact" after the third, and clauses pay once you can read them', () => {
    let s = atFoundry();
    const finish = (x: GameState): GameState => {
      const offer = x.contracts.boards[foundry.id]!.offers.find((c) => c.terms.kind === 'deliver')!;
      if (offer.terms.kind !== 'deliver') throw new Error('expected a delivery');
      let t = must(content, x, { type: 'AcceptContract', contract: offer.id });
      t = { ...t, cargo: { ...t.cargo, [offer.terms.resource]: offer.terms.units } };
      const r = applyCommand(content, t, cmd({ type: 'CompleteContract', contract: offer.id }));
      if (!r.ok) throw new Error(r.detail);
      const paid = r.value.events.find((e) => e.type === 'ContractCompleted');
      expect(paid?.type === 'ContractCompleted' && paid.credits).toBe(offer.reward + Math.floor((offer.reward * clauseBonusPermille(content, t, foundry)) / 1000));
      return r.value.state;
    };
    // Abandon the fixture's survey so the board has room.
    s = must(content, s, { type: 'AbandonContract', contract: s.contracts.accepted[0]!.id });
    expect(clauseBonusPermille(content, s, foundry)).toBe(0);
    expect(selectContracts(content, s)!.clause).toBe('These jobs carry a favour clause in Clicktrade you cannot read yet: learn 3 phrases');
    s = finish(s);
    expect(known(s)).toEqual(['greeting', 'honorific']);
    s = must(content, s, { type: 'BuyPhrasebook' });
    expect(clauseBonusPermille(content, s, foundry)).toBe(50);
    expect(selectContracts(content, s)!.clause).toBe('Favour clause in Clicktrade: +5% on every job here (Conversational)');
    s = finish(s);
    s = finish(s);
    expect(s.contracts.completed[foundry.id]).toBe(3);
    expect(known(s)).toContain('formal-pact');
    // Greeting, honorific, the primer's three and the pact: six phrases, still conversational (fluent is seven).
    expect(known(s)).toHaveLength(6);
    expect(fluencyOf(content, s, CT)).toBe('conversational');
    assertInvariants(content, s);
  });
});

describe('codex and saves', () => {
  it('the codex lists Clicktrade first with hints for what is still unknown', () => {
    const s = learnPhrase(content, openWorld(createNewGame(content)), { language: CT, phrase: 'greeting' }, 'dialogue', []);
    const codex = selectCodex(content, s);
    expect(codex.map((l) => l.name)).toEqual(['Clicktrade', 'Trade Basic']);
    expect(codex[0]).toMatchObject({ rank: 'Unfamiliar', learned: 1, total: 12, next: '2 more phrases to Conversational' });
    expect(codex[0]!.phrases[0]).toMatchObject({ glyphs: 'klik-klik', meaning: 'Hello; my ledger is open to you.' });
    expect(codex[0]!.phrases[1]).toMatchObject({ glyphs: null, hint: 'Help a Klykk, then ask them for a lesson.' });
    expect(codex[1]).toMatchObject({ rank: 'Native', next: null });
  });

  it('knowledge round-trips; bad knowledge is refused; v10 migrates keeping what Brrk taught', () => {
    const s = atFoundry();
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(s.lexicon).toEqual({ [CT]: ['greeting'] });
    expect(s.contracts.completed).toEqual({});
    const d = decodeSave(encodeSave(s, 3, 0), content);
    expect(d.ok && d.value.state).toEqual(s);
    expect(decodeSave(encodeSave({ ...s, lexicon: { [CT]: ['greeting', 'greeting'] } }, 3, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(encodeSave({ ...s, lexicon: { 'language.nope': [] } }, 3, 0), content)).toMatchObject({ ok: false, code: 'unknown-content' });
  });
});
