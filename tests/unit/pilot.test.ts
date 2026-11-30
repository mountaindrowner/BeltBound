import { describe, expect, it } from 'vitest';
import { checkPilotName, isPilotName, PILOT_NAME_MAX, withPilotName } from '../../src/domain/pilot.ts';
import { afterStory, pickerMove, pilotNext, pilotPath } from '../../src/render/pilot-script.ts';

/** The pilot's name rule and PIP's boot sequence as a step machine (M6-PILOT-01). Pure; no DOM. */

describe('the pilot name rule', () => {
  const okName = (raw: unknown): string => {
    const r = checkPilotName(raw);
    if (!r.ok) throw new Error(`${String(raw)}: ${r.code}`);
    return r.value;
  };
  const code = (raw: unknown): string | null => {
    const r = checkPilotName(raw);
    return r.ok ? null : r.code;
  };

  it('accepts letters (accented too), digits, space, apostrophe, hyphen and full stop', () => {
    for (const n of ['Kit', 'Kit Marrow', "Bo O'Hare", 'Anne-Marie', 'J. R. Okafor', 'Zofia Král', 'Émile Tran', 'Søren', 'Ægir', 'Nguyễn Ánh', 'Ada 7', '42', 'Ψυχή', 'Олег', '李明']) expect(okName(n)).toBe(n);
  });

  it('trims, collapses runs of spaces, reads a typographic apostrophe as a plain one and composes accents (NFC)', () => {
    expect(okName('  Kit   Marrow  ')).toBe('Kit Marrow');
    expect(okName('Kit\tMarrow')).toBe('Kit Marrow');
    expect(okName('Bo O’Hare')).toBe("Bo O'Hare");
    // "e" + combining acute becomes one "é": the same name however it was typed.
    expect(okName('René')).toBe('René');
    expect(isPilotName('René')).toBe(true);
    expect(isPilotName('René')).toBe(false);
    expect(isPilotName(' Kit')).toBe(false);
  });

  it('counts characters, not code units: 1 to 16 after trimming', () => {
    expect(okName('A')).toBe('A');
    expect(okName('x'.repeat(PILOT_NAME_MAX))).toHaveLength(16);
    expect(code('x'.repeat(PILOT_NAME_MAX + 1))).toBe('too-long');
    expect(okName('Ééééééééééééééééé'.slice(0, 16))).toHaveLength(16);
    // Sixteen characters outside the basic plane are still sixteen.
    expect(okName('𠀀'.repeat(16))).toBe('𠀀'.repeat(16));
    expect(code('𠀀'.repeat(17))).toBe('too-long');
    // Spaces past the limit are trimmed before counting.
    expect(okName(`${'x'.repeat(16)}     `)).toHaveLength(16);
  });

  it('refuses empty names, other characters, names of punctuation only and a leading combining mark', () => {
    expect(code('')).toBe('empty');
    expect(code('    ')).toBe('empty');
    expect(code('\n\t')).toBe('empty');
    for (const bad of ['Kit!', 'Kit_Marrow', 'Kit@home', '<b>Kit</b>', 'Kit\u0000', 'Kit 🚀', 'Kit/Marrow', 'Kit"', '{name}', 'Kit​Marrow']) expect(code(bad), bad).toBe('characters');
    expect(code("...")).toBe('no-letters');
    expect(code("- ' .")).toBe('no-letters');
    expect(code('́Kit')).toBe('characters');
  });

  it('refuses what is not text', () => {
    for (const bad of [null, undefined, 42, {}, ['Kit'], true]) expect(code(bad)).toBe('characters');
  });

  it('fills the name into a line', () => {
    expect(withPilotName('{name}. Logged.', 'Kit')).toBe('Kit. Logged.');
    expect(withPilotName('no token', 'Kit')).toBe('no token');
  });
});

describe("PIP's boot sequence: new game against replay", () => {
  it('a new game goes from the story into the pilot record; a replay goes back to the title; Skip on a new game goes straight to the game', () => {
    expect(afterStory('new', false)).toBe('self-check');
    expect(afterStory('new', true)).toBe('game');
    expect(afterStory('replay', false)).toBe('title');
    expect(afterStory('replay', true)).toBe('title');
  });

  it('runs self-check, portrait, name, confirm, then the game, or the answer first when the player asks', () => {
    expect(pilotPath(['next', 'next', 'next', 'fly'])).toEqual(['self-check', 'portrait', 'name', 'confirm', 'game']);
    expect(pilotPath(['next', 'next', 'next', 'ask', 'fly'])).toEqual(['self-check', 'portrait', 'name', 'confirm', 'answer', 'game']);
  });

  it('Back returns to the face from the name and to the name from the confirmation; elsewhere it does nothing', () => {
    expect(pilotNext('name', 'back')).toBe('portrait');
    expect(pilotNext('confirm', 'back')).toBe('name');
    expect(pilotNext('portrait', 'back')).toBe('portrait');
    expect(pilotNext('self-check', 'back')).toBe('self-check');
    expect(pilotNext('answer', 'back')).toBe('answer');
  });

  it('Skip ends it from any step; actions that do not belong to a step change nothing', () => {
    for (const step of ['self-check', 'portrait', 'name', 'confirm', 'answer'] as const) expect(pilotNext(step, 'skip')).toBe('game');
    expect(pilotNext('self-check', 'fly')).toBe('self-check');
    expect(pilotNext('portrait', 'ask')).toBe('portrait');
    expect(pilotNext('confirm', 'next')).toBe('confirm');
    expect(pilotNext('answer', 'ask')).toBe('answer');
  });

  it('moves the picker focus through any number of faces: left and right wrap, up and down stop at the edges', () => {
    // 12 faces, 6 a row.
    expect(pickerMove(0, 'left', 12, 6)).toBe(11);
    expect(pickerMove(11, 'right', 12, 6)).toBe(0);
    expect(pickerMove(2, 'down', 12, 6)).toBe(8);
    expect(pickerMove(8, 'down', 12, 6)).toBe(8);
    expect(pickerMove(8, 'up', 12, 6)).toBe(2);
    expect(pickerMove(2, 'up', 12, 6)).toBe(2);
    expect(pickerMove(5, 'home', 12, 6)).toBe(0);
    expect(pickerMove(5, 'end', 12, 6)).toBe(11);
    // A ragged last row, one face, none.
    expect(pickerMove(3, 'down', 5, 4)).toBe(3);
    expect(pickerMove(0, 'down', 5, 4)).toBe(4);
    expect(pickerMove(0, 'right', 1, 6)).toBe(0);
    expect(pickerMove(0, 'left', 0, 6)).toBe(0);
  });
});
