import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lintNarrativeText } from '../../src/application/text-layout.ts';

// The owner-approved writing rules (narrative/style/house-voice.md, .claude/rules/narrative.md) that a machine can check,
// run over every shipped line: no em dashes, balanced [[REFERENCES]] in capitals, no empty pages or lines,
// and no page over 50 words. Craft (voice, comedy, facts) is reviewed by the narrative-writing skill, not here.

interface Choice { readonly text?: string }
interface Node { readonly text: string; readonly choices?: readonly Choice[] }
interface Step { readonly id: string; readonly text?: string; readonly detail?: string | null; readonly dockedText?: string; readonly short?: string }

const root = new URL('../../content/', import.meta.url);
const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, root), 'utf8')) as T;

function shippedLines(): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [];
  for (const file of readdirSync(new URL('dialogues/', root)).filter((f) => f.endsWith('.json')).sort()) {
    const d = read<{ nodes: Record<string, Node> }>(`dialogues/${file}`);
    for (const [id, node] of Object.entries(d.nodes)) {
      out.push({ where: `${file} ${id}`, text: node.text });
      (node.choices ?? []).forEach((c, i) => { if (c.text) out.push({ where: `${file} ${id} choice ${i}`, text: c.text }); });
    }
  }
  const t = read<{ steps: Step[]; lessons: Step[] }>('tutorial.json');
  for (const s of [...t.steps, ...t.lessons]) for (const key of ['text', 'detail', 'dockedText'] as const) { const v = s[key]; if (v) out.push({ where: `tutorial ${s.id}.${key}`, text: v }); }
  // PIP's boot sequence and the pilot record (M6-PILOT-01).
  for (const [key, text] of Object.entries(read<{ lines: Record<string, string> }>('pilot.json').lines)) out.push({ where: `pilot ${key}`, text });
  // PIP's random encounter lines (M6-WORLD-02).
  for (const e of read<{ encounters: { id: string; announce: string; done: string | null }[] }>('random-encounters.json').encounters) for (const text of [e.announce, e.done]) if (text !== null) out.push({ where: e.id, text });
  return out;
}

describe('shipped narrative text follows the writing rules (M6-TEXT-01)', () => {
  const lines = shippedLines();

  it('reads every dialogue line and tutorial card', () => {
    expect(lines.length).toBeGreaterThan(900);
  });

  it('has no em dashes, broken references, empty pages or pages over 50 words', () => {
    const problems = lines.flatMap((l) => lintNarrativeText(l.text).map((p) => `${l.where}: ${p.code} (${p.message})`));
    expect(problems).toEqual([]);
  });

  it('keeps short chips plain: no markup in a tutorial chip', () => {
    const t = read<{ steps: Step[]; lessons: Step[] }>('tutorial.json');
    const marked = [...t.steps, ...t.lessons].filter((s) => s.short && /\[\[|\]\]|\n/.test(s.short)).map((s) => s.id);
    expect(marked).toEqual([]);
  });

  it('keeps em dashes out of every other player-facing content text (codex, items, missions, places)', () => {
    const keys = new Set(['description', 'scan', 'summary', 'text', 'name', 'detail', 'rewardText', 'brief']);
    const skip = new Set(['tutorial.json', 'pilot.json', 'audio.json', 'monitors.json', 'portraits.json']);
    const found: string[] = [];
    const walk = (o: unknown, where: string): void => {
      if (Array.isArray(o)) { o.forEach((v, i) => walk(v, `${where}[${i}]`)); return; }
      if (o === null || typeof o !== 'object') return;
      for (const [k, v] of Object.entries(o)) {
        if (keys.has(k) && typeof v === 'string' && v.includes('\u2014')) found.push(`${where}.${k}`);
        walk(v, `${where}.${k}`);
      }
    };
    for (const file of readdirSync(root).filter((f) => f.endsWith('.json') && !skip.has(f)).sort()) walk(read<unknown>(file), file);
    expect(found).toEqual([]);
  });
});
