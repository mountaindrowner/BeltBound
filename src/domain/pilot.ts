import type { PilotDef } from './content-types.ts';
import { fail, ok, type Result } from './state.ts';

/**
 * The player's pilot (M6-PILOT-01): a face and a name, nothing else (no pronouns, no background; owner 2026-11-30).
 * Characters keep calling the player by the ship's name, so the pilot changes no line of dialogue; it shows on the
 * title's Continue, in dialogue History, the Journal's comms replay and the Ship tab's Pilot card.
 */

export const PILOT_NAME_MAX = 16;

/** Letters (accented too, with their combining marks), digits, space, apostrophe, hyphen and full stop. */
const ALLOWED = /^[\p{L}\p{M}0-9 '\-.]+$/u;
const HAS_LETTER_OR_DIGIT = /[\p{L}0-9]/u;

export type PilotNameProblem = 'empty' | 'too-long' | 'characters' | 'no-letters';

/**
 * A name as typed, made canonical: Unicode NFC, trimmed, runs of spaces collapsed to one, a typographic apostrophe
 * read as a plain one. Then checked: 1–16 characters (code points), only the allowed characters, at least one letter
 * or digit, and not starting with a combining mark. Pure and deterministic; the command, the save codec and the
 * name field all use this one rule.
 */
export function checkPilotName(raw: unknown): Result<string> {
  if (typeof raw !== 'string') return fail('characters', 'the name must be text');
  const name = raw.normalize('NFC').replace(/[‘’]/g, "'").replace(/\s+/gu, ' ').trim();
  const length = [...name].length;
  if (length === 0) return fail('empty', 'type a name');
  if (length > PILOT_NAME_MAX) return fail('too-long', `use ${PILOT_NAME_MAX} characters or fewer`);
  if (!ALLOWED.test(name) || /^\p{M}/u.test(name)) return fail('characters', "use letters, digits, spaces and ' - . only");
  if (!HAS_LETTER_OR_DIGIT.test(name)) return fail('no-letters', 'use at least one letter or digit');
  return ok(name);
}

/** True when `name` is already canonical and valid (what a save or the state may hold). */
export function isPilotName(name: unknown): boolean {
  const r = checkPilotName(name);
  return r.ok && r.value === name;
}

/** The pilot a new game starts with, and a save from before schema 23 gets. */
export function defaultPilot(def: PilotDef): { readonly name: string; readonly portrait: string; readonly title: null; readonly decal: null } {
  return { name: def.defaultName, portrait: def.defaultPortrait, title: null, decal: null };
}

/** `{name}` in one of PIP's boot lines, filled in. */
export function withPilotName(text: string, name: string): string {
  return text.split('{name}').join(name);
}
