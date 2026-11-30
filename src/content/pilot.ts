import { z } from 'zod';
import type { PilotDef } from '../domain/content-types.ts';
import { isPilotName } from '../domain/pilot.ts';

/**
 * content/pilot.json (M6-PILOT-01): the pilot picker's faces, the default pilot, the Random names and PIP's boot
 * lines. Every face id is a namespaced portrait id and appears once; the default face is one of them; the default
 * name and every Random name pass the same name rule the command uses, already in canonical form, with no repeats;
 * the lines are non-empty, without em dashes, and only the confirmation carries the `{name}` token.
 */

const portraitId = z.string().regex(/^portrait\.pilot\.[a-z0-9]+([.-][a-z0-9]+)*$/);
const line = z.string().min(1).max(400);

const pilotSchema = z.strictObject({
  note: z.string().optional(),
  portraits: z.array(portraitId).min(1).max(48),
  defaultPortrait: portraitId,
  defaultName: z.string(),
  randomNames: z.array(z.string()).min(4).max(64),
  lines: z.strictObject({ selfCheck: line, record: line, nameAsk: line, confirm: line, askName: z.string().min(1).max(40), fly: z.string().min(1).max(40), answer: line }),
});

export function loadPilot(raw: unknown, errors: string[]): PilotDef {
  const parsed = pilotSchema.safeParse(raw);
  if (!parsed.success) {
    errors.push(`pilot.json: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
    return { portraits: [], defaultPortrait: '', defaultName: '', randomNames: [], lines: { selfCheck: '', record: '', nameAsk: '', confirm: '', askName: '', fly: '', answer: '' } };
  }
  const p = parsed.data;
  if (new Set(p.portraits).size !== p.portraits.length) errors.push('pilot.json: a portrait is listed twice');
  if (!p.portraits.includes(p.defaultPortrait)) errors.push(`pilot.json: the default portrait ${p.defaultPortrait} is not in the list`);
  if (!isPilotName(p.defaultName)) errors.push(`pilot.json: the default name "${p.defaultName}" breaks the name rule`);
  for (const n of p.randomNames) if (!isPilotName(n)) errors.push(`pilot.json: the random name "${n}" breaks the name rule`);
  if (new Set(p.randomNames).size !== p.randomNames.length) errors.push('pilot.json: a random name is listed twice');
  for (const [key, text] of Object.entries(p.lines)) {
    if (text.includes('—')) errors.push(`pilot.json: lines.${key} has an em dash`);
    if (key !== 'confirm' && text.includes('{')) errors.push(`pilot.json: lines.${key} has a token; only the confirmation names the pilot`);
  }
  if (!p.lines.confirm.includes('{name}')) errors.push('pilot.json: lines.confirm must name the pilot ({name})');
  if (/\{(?!name\})/.test(p.lines.confirm)) errors.push('pilot.json: lines.confirm has an unknown token');
  return { portraits: p.portraits, defaultPortrait: p.defaultPortrait, defaultName: p.defaultName, randomNames: p.randomNames, lines: p.lines };
}
