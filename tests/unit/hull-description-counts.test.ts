import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import type { HullDef } from '../../src/domain/content-types.ts';

/**
 * M6-HARDPOINTS-03: a hull's description must not miscount its own hardpoints. The owner's marks (M6-HARDPOINTS-01)
 * changed gun and mining-laser counts on many hulls and left stale words behind ("three weapon mounts" on a two-gun
 * Jackal, "eight turrets" on a Leviathan with six). This reads every count a description states about guns, turrets,
 * cutters and utility mounts ("two gun mounts to starboard", "Four excavation tools", "a welded-on gun", "no mining
 * gear") and checks it against the hull's slots in content/hulls.json. Words it does not recognise are not counts
 * ("three jointed arms", "twin armoured hulls"), so a new kind of claim needs a new noun here.
 */

const content = bundledContent();

const NUMBERS: Readonly<Record<string, number>> = { a: 1, an: 1, one: 1, single: 1, two: 2, twin: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
type Kind = 'weapon' | 'turret' | 'mining' | 'utility';
/** The nouns that count something, longest first so "gun mounts" wins over "guns". */
const NOUNS: readonly (readonly [RegExp, Kind])[] = [
  [/^(gun|weapon) (mounts?|batteries|battery)$/, 'weapon'],
  [/^guns?$/, 'weapon'],
  [/^turrets?$/, 'turret'],
  [/^utility mounts?$/, 'utility'],
  [/^(cutters?|cutting (lasers?|tools?)|mining (lasers?|tools?)|excavation tools?|tools?)$/, 'mining'],
];

interface CountClaim {
  readonly words: string;
  readonly kind: Kind;
  readonly count: number;
  readonly side: 'port' | 'starboard' | null;
}

const nounKind = (words: string): Kind | null => NOUNS.find(([re]) => re.test(words))?.[1] ?? null;

/** Every count a description states, with what it counts. */
function countClaims(text: string): CountClaim[] {
  const claims: CountClaim[] = [];
  const words = text.toLowerCase().split(/[^a-z0-9-]+/).filter((w) => w !== '');
  words.forEach((w, i) => {
    const n = NUMBERS[w] ?? (/^\d+$/.test(w) ? Number(w) : undefined);
    if (n === undefined) return;
    // The noun follows the number, as one or two words, maybe after one adjective ("light mining tools", "welded-on guns").
    const tries: (readonly [number, number])[] = [[1, 2], [1, 1], [2, 2], [2, 1]];
    for (const [from, len] of tries) {
      const noun = words.slice(i + from, i + from + len).join(' ');
      const kind = noun.split(' ').length === len ? nounKind(noun) : null;
      if (kind === null) continue;
      const end = i + from + len;
      const side = words[end] === 'to' && (words[end + 1] === 'port' || words[end + 1] === 'starboard') ? words[end + 1] as 'port' | 'starboard' : null;
      claims.push({ words: [...words.slice(i, end), ...(side ? ['to', side] : [])].join(' '), kind, count: n, side });
      return;
    }
  });
  if (/\bno mining gear\b/i.test(text)) claims.push({ words: 'no mining gear', kind: 'mining', count: 0, side: null });
  if (/\b(no guns|no weapons|unarmed)\b/i.test(text)) claims.push({ words: 'no guns', kind: 'weapon', count: 0, side: null });
  return claims;
}

/**
 * What the hull has for a claim: weapon slots (on a side, when the claim names one), turret mounts, mining or utility
 * slots. Gun counts leave out the main mounts (M7-MAIN-GUNS): every hull has its one or two main guns on top besides
 * the mounts its description counts, and the Workshop lists them. Rewording the descriptions to name the main guns is
 * an owner question (narrative/passes/2026-12-09-main-gun-words.md); until then the counted mounts stay exact.
 */
function actual(hull: HullDef, c: CountClaim): number {
  if (c.kind === 'turret') return hull.slots.filter((s) => s.type === 'weapon' && s.mount === 'turret').length;
  return hull.slots.filter((s) => s.type === c.kind && s.mount !== 'main' && (c.side === null || s.mount === c.side)).length;
}

describe('hull descriptions count their own hardpoints', () => {
  it('reads the counts the stale texts stated, so a miscount cannot hide (the M6-HARDPOINTS-01 report’s list)', () => {
    expect(countClaims('Tough, three weapon mounts, room for cargo, no mining gear.').map((c) => [c.kind, c.count])).toEqual([['weapon', 3], ['mining', 0]]);
    expect(countClaims('a black stepped wedge with three gun mounts and very little else.').map((c) => [c.kind, c.count])).toEqual([['weapon', 3]]);
    expect(countClaims('three cutters on a forward rig').map((c) => [c.kind, c.count])).toEqual([['mining', 3]]);
    expect(countClaims('Five excavation tools and a hold').map((c) => [c.kind, c.count])).toEqual([['mining', 5]]);
    expect(countClaims('four utility mounts, a light mining tool.').map((c) => [c.kind, c.count])).toEqual([['utility', 4], ['mining', 1]]);
    expect(countClaims('eight turrets on stepped decks').map((c) => [c.kind, c.count])).toEqual([['turret', 8]]);
    expect(countClaims('one thruster and a welded-on gun.').map((c) => [c.kind, c.count])).toEqual([['weapon', 1]]);
    expect(countClaims('two gun mounts to starboard, two cutting lasers at the port bow')).toEqual([
      { words: 'two gun mounts to starboard', kind: 'weapon', count: 2, side: 'starboard' },
      { words: 'two cutting lasers', kind: 'mining', count: 2, side: null },
    ]);
    // Not counts of hardpoints.
    expect(countClaims('three jointed arms, each gripping a container stack; twin armoured hulls; a hold the size of a small station')).toEqual([]);
    // The old Jackal text against today's Jackal: both claims are wrong.
    const jackal = content.hulls.get('hull.ragline.jackal')!;
    expect(countClaims('Tough, three weapon mounts, room for cargo, no mining gear.').filter((c) => actual(jackal, c) !== c.count)).toHaveLength(2);
  });

  it('every count in every hull description matches content/hulls.json (guns, turrets, cutters, utility mounts)', () => {
    const wrong: string[] = [];
    let checked = 0;
    for (const hull of content.hulls.values()) {
      for (const c of countClaims(hull.description)) {
        checked++;
        const has = actual(hull, c);
        if (has !== c.count) wrong.push(`${hull.name}: "${c.words}" says ${c.count}, the hull has ${has}`);
      }
    }
    expect(wrong).toEqual([]);
    // The descriptions that state counts today: Needle, Jackal (3), Mole, Lantern (2), Dredger, Hammerhead, Titan,
    // Wasp, Bastion, Nomad, Leviathan, Dominion, Gnat.
    expect(checked).toBeGreaterThanOrEqual(16);
  });

  it('Mara’s prize report counts the Jackal’s gun mounts (content/dialogues/mara-prize.json; the prize is always a Jackal)', () => {
    const dialogue = JSON.parse(readFileSync('content/dialogues/mara-prize.json', 'utf8')) as { nodes: Record<string, { text: string }> };
    const claims = countClaims(dialogue.nodes['report']!.text).filter((c) => c.kind === 'weapon');
    expect(claims.map((c) => c.words)).toEqual(['two gun mounts']);
    expect(claims[0]!.count).toBe(content.hulls.get('hull.ragline.jackal')!.slots.filter((s) => s.type === 'weapon' && s.mount !== 'main').length);
  });
});
