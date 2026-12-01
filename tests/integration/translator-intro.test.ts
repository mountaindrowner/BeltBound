import { describe, expect, it } from 'vitest';
import { selectDialogue } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { assertInvariants, cmd, flyTo, must, pastTranslator } from './helpers.ts';

/**
 * M5-VOICE-01: Brrk-of-Seven's first contact opens on a translator that does not work yet. The player asks PIP,
 * smacks it, it boots up glitchy and settles; then the conversation is the one it always was.
 */
const content = bundledContent();
const brrk = content.sectors.get('sector.anchor.dock-nine')!.contacts.find((c) => c.id === 'contact.brrk-of-seven')!;
const D = brrk.dialogue;

function talking(): GameState {
  const s = must(content, createNewGame(content), { type: 'SelectTarget', target: brrk.id });
  return must(content, flyTo(content, s, brrk.x, brrk.y, brrk.talkRadius - 15), { type: 'Talk', contact: brrk.id });
}
const say = (s: GameState, choice: string): GameState => must(content, s, { type: 'ResolveChoice', dialogue: s.dialogue!.id, node: s.dialogue!.node, choice });

describe('the translator introduction', () => {
  it('opens on garble with a voice, gives the panel everything it needs, and nothing pays before the translator works', () => {
    const s = talking();
    const view = selectDialogue(content, s)!;
    expect(view.node).toBe('static');
    expect(view.text).toMatch(/^\[TRANSLATOR: NO LANGUAGE DETECTED\]/);
    expect(view.voice).toBe('brrk-first-contact.static');
    expect(view.glitchFrames).toEqual([]);
    expect(view.fx).toBeNull();
    expect(view.pageVoices).toEqual(['brrk-first-contact.static']);
    // The clips decoded ahead (M5-VOICE-03): this line and the first page of each line a reply leads to, not the
    // whole conversation (every line is voiced now, so a conversation's clips would pile up decoded).
    expect(view.voices).toEqual(['brrk-first-contact.static', 'brrk-first-contact.pip-fix', 'brrk-first-contact.static-wave']);
    expect(view.choices.map((c) => c.id)).toEqual(['ask-pip', 'wave']);
    // The paid replies are not offered yet.
    expect(applyCommand(content, s, cmd({ type: 'ResolveChoice', dialogue: D, node: 'hail', choice: 'help-free' }))).toMatchObject({ ok: false, code: 'stale-choice' });
  });

  it('the smack: a jolt, glitch frames that settle into the real line, and the translator stays fixed', () => {
    let s = say(say(talking(), 'ask-pip'), 'smack');
    expect(s.flags['translator.fixed']).toBe(true);
    const view = selectDialogue(content, s)!;
    expect(view.node).toBe('booting');
    expect(view.fx).toBe('smack');
    expect(view.glitchFrames[0]).toMatch(/REBOOTING/);
    expect(view.glitchFrames.join(' ')).toMatch(/SANDWICH call/);
    // The settled line carries the meaning: it is a distress call.
    expect(view.text).toMatch(/correction: DISTRESS call/);
    s = say(s, 'working');
    expect(selectDialogue(content, s)!.text).toMatch(/^Translation at 81%\./);
    expect(selectDialogue(content, s)!.voice).toBe('brrk-first-contact.mostly'); // PIP has his own voice (M5-VOICE-03)
    s = say(s, 'go-on');
    expect(s.dialogue).toEqual({ id: D, node: 'hail' });
    expect(selectDialogue(content, s)!.voice).toBe('brrk-first-contact.hail');
    expect(s.credits).toBe(createNewGame(content).credits);
    assertInvariants(content, s);
  });

  it('waving and the four-hour diagnostic are comic detours that end at the same smack', () => {
    let s = say(talking(), 'wave');
    expect(selectDialogue(content, s)!.text).toMatch(/WAVING IS NOT A LANGUAGE/);
    s = say(s, 'ask-pip');
    s = say(s, 'diagnostic');
    expect(s.flags['translator.fixed']).toBeUndefined();
    const diag = selectDialogue(content, s)!;
    expect(diag.speaker).toBe('PIP');
    expect(diag.voice).toBe('brrk-first-contact.diagnostic');
    // Two pages, two clips: the translator's line, then PIP's reading (M5-VOICE-03).
    expect(diag.pages).toHaveLength(2);
    expect(diag.pageVoices).toEqual(['brrk-first-contact.diagnostic', 'brrk-first-contact.diagnostic.p2']);
    expect(diag.choices.map((c) => c.id)).toEqual(['smack']);
    s = say(s, 'smack');
    expect(s.flags['translator.fixed']).toBe(true);
    expect(s.dialogue!.node).toBe('booting');
  });

  it('is heard once: talking again opens at the repeat line, voiced in the working translator', () => {
    let s = pastTranslator(content, talking());
    s = say(say(say(s, 'help-paid'), 'next'), 'lead-mining');
    expect(s.dialogue).toBeNull();
    s = must(content, s, { type: 'Talk', contact: brrk.id });
    expect(s.dialogue!.node).toBe('leads');
    expect(selectDialogue(content, s)!.voice).toBe('brrk-first-contact.leads');
    expect(selectDialogue(content, s)!.pageVoices).toEqual(['brrk-first-contact.leads', 'brrk-first-contact.leads.p2']);
  });
});
