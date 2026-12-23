import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARCHIVE_CLUE, ARMADA_CLUE, CINDER_CLUE, FIRST_SHIP_KEPT, GUARDIAN_NEWS, HEART_CLUE, HOLLOW_CLUE, NACRE_CLUE, PALE_CLUE } from '../../src/application/event-news.ts';
import { PORT_BOARD_WORDS } from '../../src/application/ambience.ts';
import { pipLines } from '../../src/application/pip-voice.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { INTRO_BEATS } from '../../src/render/intro-script.ts';

/**
 * The spoiler gate (M7-WORLD-02; docs/design/living-world/AUTHOR_ONLY.md and CANON_LEDGER.md): the hidden history must
 * not reach the player before the chapter that reveals it. This scans every shipped text the player can read (all
 * content JSON strings, PIP's lines, the intro, the ambient words) for the author-only terms below, each with the
 * earliest chapter it may appear in, and fails on any text that names one earlier.
 *
 * A text's chapter: a mission's own chapter; an ambient entry's gate (minChapter); a dialogue the earliest chapter of a
 * mission that names it; everything else chapter 1 (the strictest, since a sector or codex line can be read at once).
 *
 * The term list is documented in docs/design/living-world/AMBIENCE_FORMAT.md ("Spoiler terms"). The patterns are built
 * to miss ordinary words: "hearth" and "earthen" are not Earth, an alien people's own homeworld is not "the original
 * homeworld", and seed trays and seed capsules are not seeded worlds. A real false positive goes into ALLOWED below
 * with the reason; never weaken a pattern to get green.
 */

/** Never: the owner has not settled it (AUTHOR_ONLY "Still open"). */
const OPEN = 99;

interface Term {
  readonly name: string;
  readonly pattern: RegExp;
  /** The earliest chapter the term may appear in. */
  readonly chapter: number;
  /** And only at or after this reveal point, a flag the story sets (plan §1.5; see "Reveal points" below). */
  readonly reveal?: string;
}

/** Reveal point M8 (plan §1.5): the Heart's record, 8.2's `stabilize` stage. */
const M8 = 'heart.provenance';

const SPOILER_TERMS: readonly Term[] = [
  // The opening world is not Earth; Meridian was ancient humanity (Ch8 only, and only from reveal point M8).
  { name: 'Earth', pattern: /\bearth(?:s|'s|ling|lings|ly|bound|born|side|-like)?\b/i, chapter: 8, reveal: M8 },
  { name: 'ancestry', pattern: /\bancest(?:or|ors|ral|ry|ries)\b/i, chapter: 8, reveal: M8 },
  { name: 'second humanity', pattern: /\bsecond\s+human(?:s|ity)?\b/i, chapter: 8, reveal: M8 },
  { name: 'the original homeworld', pattern: /\b(?:second|original|first|true|real|lost|old|human|humanity's)\s+home\s?worlds?\b/i, chapter: 8, reveal: M8 },
  { name: 'Meridian were human', pattern: /\bMeridian\b[^.!?\n]{0,60}\bhuman(?:s|ity)?\b|\bhuman(?:s|ity)?\b[^.!?\n]{0,60}\bMeridian\b/i, chapter: 8, reveal: M8 },
  // An ancient human text matches Meridian things (Ch3, a partial match only).
  { name: 'ancient humans', pattern: /\bancient\s+human(?:s|ity|kind)?\b/i, chapter: 3 },
  // The digitised manuscript (M7-WORLD-04): from chapter 3, and then only in the Armada clue M3 (checked below).
  { name: 'manuscript', pattern: /\bmanuscripts?\b/i, chapter: 3 },
  // Meridian seeded settlements (Ch6).
  { name: 'seeded worlds', pattern: /\bseed(?:ed|ing|s)?\s+(?:\w+\s+){0,2}(?:worlds?|settlements?|planets?|colon(?:y|ies)|peoples?|humans?|humanity)\b|\b(?:worlds?|settlements?|planets?|colon(?:y|ies))\s+(?:\w+\s+){0,2}seeded\b/i, chapter: 6 },
  // The cause of the collapse (Ch7): total control; the Hydra principle is never stated as a rule.
  { name: 'total control', pattern: /\btotal\s+control\b|\bcontrol(?:led|ling)?\s+magic\s+completely\b/i, chapter: 7 },
  { name: 'the Hydra principle', pattern: /\bhydra\b/i, chapter: 7 },
  // The prophecy's words and nature are still open.
  { name: 'prophecy', pattern: /\bprophe(?:cy|cies|t|ts|tic|sied|sy|sying)\b/i, chapter: OPEN },
];

/** Known, reviewed false positives: `where` (exact) and the term, with why it is not the hidden history. */
const ALLOWED: readonly { readonly where: string; readonly term: string; readonly why: string }[] = [
  {
    where: 'intro scene.intro.01-reach',
    term: 'manuscript',
    why: "The owner's intro (DECISIONS 2026-12-07): the old poetic texts about magic in general, held in disdain. It names no match with anything Meridian; it is why the archive files M3's manuscript as mythology.",
  },
];

interface Text {
  readonly where: string;
  readonly text: string;
  readonly chapter: number;
  /** The reveal points (flags) already passed wherever the text can be read (none: before them all). */
  readonly revealed?: ReadonlySet<string>;
}

const content = bundledContent();
/** The one PIP line that rides on a chapter 3 moment (clue M3, the Ninth Hour's handshake stage); every other PIP line is chapter 1. */
const PIP_CHAPTER: Readonly<Record<string, number>> = {
  'pipnews.armada-clue': content.missions.get(ARMADA_CLUE.mission)!.chapter,
  // Chapter 8's three (M8-CAMPAIGN T6b): the Archive's register in 8.1, the Guardian and the Heart's record in 8.2.
  'pipnews.archive-register': content.missions.get(ARCHIVE_CLUE.mission)!.chapter,
  'pipnews.heart-guardian': content.missions.get(GUARDIAN_NEWS.mission)!.chapter,
  'pipnews.heart-record': 8,
};
/** PIP lines told at or after a reveal point: clue M8 follows the Heart's record, which 8.2's `stabilize` stage sends. */
const PIP_REVEALED: Readonly<Record<string, readonly string[]>> = { 'pipnews.heart-record': [M8] };
const read = (f: string): unknown => JSON.parse(readFileSync(`content/${f}`, 'utf8'));
/** Keys that hold author notes or machine data, never shown. */
const SKIP_KEYS = new Set(['note', 'notes', 'license', 'id', 'sprite', 'file', 'cue', 'speaker', 'portrait', 'next', 'key', 'flag']);

function strings(o: unknown, where: string, chapter: number, out: Text[]): void {
  if (typeof o === 'string') {
    out.push({ where, text: o, chapter });
    return;
  }
  if (Array.isArray(o)) {
    o.forEach((v, i) => strings(v, `${where}[${i}]`, chapter, out));
    return;
  }
  if (o === null || typeof o !== 'object') return;
  for (const [k, v] of Object.entries(o)) if (!SKIP_KEYS.has(k)) strings(v, `${where}.${k}`, chapter, out);
}

/** The earliest chapter a dialogue can be heard in: the first mission that names it, else chapter 1. */
function dialogueChapters(): Map<string, number> {
  const out = new Map<string, number>();
  for (const m of content.missions.values()) {
    const named = JSON.stringify(m).match(/dialogue\.[a-z0-9.-]+/g) ?? [];
    for (const d of named) out.set(d, Math.min(out.get(d) ?? Infinity, m.chapter));
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Reveal points (M8-CAMPAIGN T6b; plan §1.5): a term with a `reveal` flag needs more than its chapter. Earth and the
// ancestry are chapter 8 words, but only from the Heart's record on: not in 8.1, not in 8.2 before `stabilize`, not in
// ambience gated only by `minChapter` 8. A text is past a reveal point when every way to it passes the effect that sets
// the flag. Read from the raw content so a test can plant a line and watch the gate catch it.

interface RawEffectHolder { readonly effects?: unknown; readonly text?: unknown; readonly short?: unknown }
interface RawStage { readonly objectives?: unknown; readonly effects?: unknown; readonly routes?: readonly RawEffectHolder[]; readonly [k: string]: unknown }
interface RawMission { readonly id: string; readonly chapter: number; readonly requires?: { readonly missions?: readonly string[]; readonly flags?: readonly string[] }; readonly startEffects?: unknown; readonly stages: readonly RawStage[]; readonly rewards?: unknown; readonly [k: string]: unknown }

/** True when some effect in `v` sets `flag`. */
function setsFlag(v: unknown, flag: string): boolean {
  if (Array.isArray(v)) return v.some((x) => setsFlag(x, flag));
  if (v === null || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  if (o['type'] === 'flag' && o['key'] === flag) return true;
  return Object.values(o).some((x) => setsFlag(x, flag));
}

/**
 * A mission as the player meets it, in order: what shows from its start (title, summary, reward text) and its start
 * effects at 0; stage i's text, objectives and route names at 2i + 1 (shown while it is open); its effects and route
 * effects at 2i + 2 (when it closes); the rewards last.
 */
function missionParts(m: RawMission): { readonly pos: number; readonly where: string; readonly value: unknown }[] {
  const out: { pos: number; where: string; value: unknown }[] = [];
  for (const [k, v] of Object.entries(m)) if (k !== 'stages' && k !== 'rewards') out.push({ pos: 0, where: `.${k}`, value: v });
  m.stages.forEach((st, i) => {
    for (const [k, v] of Object.entries(st)) {
      if (k === 'effects') out.push({ pos: 2 * i + 2, where: `.stages[${i}].effects`, value: v });
      else if (k === 'routes') (v as readonly RawEffectHolder[]).forEach((r, j) => {
        const { effects, ...shown } = r;
        out.push({ pos: 2 * i + 1, where: `.stages[${i}].routes[${j}]`, value: shown });
        out.push({ pos: 2 * i + 2, where: `.stages[${i}].routes[${j}].effects`, value: effects });
      });
      else out.push({ pos: 2 * i + 1, where: `.stages[${i}].${k}`, value: v });
    }
  });
  out.push({ pos: 2 * m.stages.length + 1, where: '.rewards', value: m.rewards });
  return out;
}

/** Where in a mission a reveal point falls: the first part whose effects set its flag (Infinity: none does). */
function revealAt(m: RawMission, flag: string): number {
  return Math.min(Infinity, ...missionParts(m).filter((p) => p.where.endsWith('effects') || p.where === '.rewards' || p.where === '.startEffects').filter((p) => setsFlag(p.value, flag)).map((p) => p.pos));
}

/** Missions that start only past a reveal point: they require its flag, or a mission (at any remove) that sets it. */
function pastReveal(missions: readonly RawMission[], flag: string): Set<string> {
  const byId = new Map(missions.map((m) => [m.id, m]));
  const memo = new Map<string, boolean>();
  const past = (id: string, seen: ReadonlySet<string>): boolean => {
    if (memo.has(id)) return memo.get(id)!;
    const m = byId.get(id);
    if (!m || seen.has(id)) return false;
    const next = new Set([...seen, id]);
    const r = (m.requires?.flags ?? []).includes(flag) || (m.requires?.missions ?? []).some((req) => revealAt(byId.get(req) ?? { id: req, chapter: 0, stages: [] }, flag) < Infinity || past(req, next));
    memo.set(id, r);
    return r;
  };
  return new Set(missions.filter((m) => past(m.id, new Set())).map((m) => m.id));
}

const REVEAL_FLAGS: readonly string[] = [...new Set(SPOILER_TERMS.flatMap((term) => (term.reveal ? [term.reveal] : [])))];

/** Every mission string, with its chapter and the reveal points it is past. */
function missionTexts(missions: readonly RawMission[]): Text[] {
  const out: Text[] = [];
  const past = new Map(REVEAL_FLAGS.map((f) => [f, pastReveal(missions, f)]));
  for (const m of missions) {
    for (const part of missionParts(m)) {
      const revealed = new Set(REVEAL_FLAGS.filter((f) => past.get(f)!.has(m.id) || part.pos >= revealAt(m, f)));
      const texts: Text[] = [];
      strings(part.value, `missions.json ${m.id}${part.where}`, m.chapter, texts);
      for (const x of texts) out.push({ ...x, revealed });
    }
  }
  return out;
}

/**
 * The reveal points each dialogue is past: every mission part that names it is past the point, or a contact that
 * appears only with the flag opens it. A dialogue nothing names is before them all.
 */
function dialogueReveals(missions: readonly RawMission[], contacts: readonly { readonly dialogue: string; readonly appearsWith?: string | null }[]): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const f of REVEAL_FLAGS) {
    const past = pastReveal(missions, f);
    const verdict = new Map<string, boolean>();
    const note = (d: string, after: boolean): void => void verdict.set(d, (verdict.get(d) ?? true) && after);
    for (const m of missions) {
      const at = revealAt(m, f);
      for (const part of missionParts(m)) for (const d of JSON.stringify(part.value ?? null).match(/dialogue\.[a-z0-9.-]+/g) ?? []) note(d, past.has(m.id) || part.pos >= at);
    }
    for (const c of contacts) note(c.dialogue, c.appearsWith === f);
    for (const [d, after] of verdict) if (after) out.set(d, new Set([...(out.get(d) ?? []), f]));
  }
  return out;
}

/** Every ambient entry's words, at its `minChapter`, past the reveal points its gate holds as flags. */
function ambienceTexts(entries: readonly { readonly id: string; readonly gate?: { readonly minChapter?: number; readonly flags?: readonly string[] } }[]): Text[] {
  const out: Text[] = [];
  for (const e of entries) {
    const texts: Text[] = [];
    strings(e, `ambience.json ${e.id}`, e.gate?.minChapter ?? 1, texts);
    const revealed = new Set(REVEAL_FLAGS.filter((f) => (e.gate?.flags ?? []).includes(f)));
    for (const x of texts) out.push({ ...x, revealed });
  }
  return out;
}

/** What the gate finds: each text naming a term before its chapter or its reveal point (less the reviewed exceptions). */
function findings(texts: readonly Text[]): string[] {
  const found: string[] = [];
  for (const t of texts) {
    for (const term of SPOILER_TERMS) {
      if (!term.pattern.test(t.text)) continue;
      const early = t.chapter < term.chapter;
      const unrevealed = term.reveal !== undefined && !(t.revealed?.has(term.reveal) ?? false);
      if (!early && !unrevealed) continue;
      if (ALLOWED.some((a) => a.where === t.where && a.term === term.name)) continue;
      found.push(`${t.where} (chapter ${t.chapter}): "${term.name}" before ${early ? `chapter ${term.chapter === OPEN ? 'OPEN' : term.chapter}` : `reveal point ${term.reveal}`}`);
    }
  }
  return found;
}

const rawMissions = (): RawMission[] => (read('missions.json') as { missions: RawMission[] }).missions;
const rawContacts = (): { dialogue: string; appearsWith?: string | null }[] => (read('sectors.json') as { sectors: { contacts: { dialogue: string; appearsWith?: string | null }[] }[] }).sectors.flatMap((s) => s.contacts);

function playerTexts(): Text[] {
  const out: Text[] = [];
  const dialogueChapter = dialogueChapters();
  const dialogueRevealed = dialogueReveals(rawMissions(), rawContacts());
  for (const f of readdirSync('content').filter((x) => x.endsWith('.json')).sort()) {
    const data = read(f) as Record<string, unknown>;
    if (f === 'missions.json') out.push(...missionTexts((data as unknown as { missions: RawMission[] }).missions));
    else if (f === 'ambience.json') out.push(...ambienceTexts((data as { entries: { id: string; gate?: { minChapter?: number; flags?: string[] } }[] }).entries));
    else strings(data, f, 1, out);
  }
  for (const f of readdirSync('content/dialogues').filter((x) => x.endsWith('.json')).sort()) {
    const d = JSON.parse(readFileSync(`content/dialogues/${f}`, 'utf8')) as { id: string };
    const texts: Text[] = [];
    strings(d, `dialogues/${f}`, dialogueChapter.get(d.id) ?? 1, texts);
    for (const x of texts) out.push({ ...x, revealed: dialogueRevealed.get(d.id) ?? new Set() });
  }
  for (const l of pipLines(content)) out.push({ where: `PIP ${l.id}`, text: l.text, chapter: PIP_CHAPTER[l.id] ?? 1, revealed: new Set(PIP_REVEALED[l.id] ?? []) });
  for (const b of INTRO_BEATS) out.push({ where: `intro ${b.id}`, text: `${b.kicker}\n${b.text}`, chapter: 1 });
  for (const [k, v] of Object.entries(PORT_BOARD_WORDS)) out.push({ where: `port board ${k}`, text: v, chapter: 1 });
  // Clue M2's Klykk half is a toast, not a PIP line (M7-WORLD-03); chapter 2 at the earliest, scanned as chapter 1.
  out.push({ where: 'Tikk CINDER_CLUE.tikk', text: CINDER_CLUE.tikk, chapter: 1 });
  // Clue M6's Quill half is a toast, not a PIP line (M7-WORLD-08); chapter 6 at the earliest, scanned as chapter 1.
  out.push({ where: 'Quill NACRE_CLUE.quill', text: NACRE_CLUE.quill.text, chapter: 1 });
  return out;
}

describe('spoiler gates', () => {
  it('the patterns catch the hidden history and miss ordinary words', () => {
    const hit = (s: string): string[] => SPOILER_TERMS.filter((t) => t.pattern.test(s)).map((t) => t.name);
    expect(hit('They came from Earth.')).toEqual(['Earth']);
    expect(hit("Earth's oceans")).toEqual(['Earth']);
    expect(hit('our ancestors built it')).toEqual(['ancestry']);
    expect(hit('Meridian seeded worlds across the Reach')).toEqual(['seeded worlds']);
    expect(hit('the settlement was seeded')).toEqual(['seeded worlds']);
    expect(hit('the second humanity')).toEqual(['second humanity']);
    expect(hit('not our original homeworld')).toEqual(['the original homeworld']);
    expect(hit('the Meridian were human all along')).toEqual(['Meridian were human']);
    expect(hit('an ancient human text')).toEqual(['ancient humans']);
    expect(hit('they wanted total control')).toEqual(['total control']);
    expect(hit('the prophecy says')).toEqual(['prophecy']);
    expect(hit('A digitised manuscript.')).toEqual(['manuscript']);
    // Ordinary words stay clear.
    for (const fine of ['A warm hearth in the galley.', 'Earthen jars of humstone dust.', 'The Klykk homeworld keeps its ledgers.', 'Seed trays. Eleven of them.', 'a seed capsule out there', 'seeds in a fruit', 'The Meridian Combine ran the gates.', 'You have control of the ship.', 'Heartwood panels', 'unearthed a pallet'])
      expect(hit(fine), fine).toEqual([]);
  });

  it('no player-facing text names author-only history before its chapter', () => {
    const texts = playerTexts();
    expect(texts.length).toBeGreaterThan(3000);
    expect(findings(texts)).toEqual([]);
  });

  it('"manuscript" from chapter 3 appears only in the Armada clue (M3); the prophecy stays unnamed', () => {
    const manuscript = SPOILER_TERMS.find((t) => t.name === 'manuscript')!;
    const naming = playerTexts().filter((t) => manuscript.pattern.test(t.text) && !ALLOWED.some((a) => a.where === t.where && a.term === manuscript.name));
    expect(naming.map((t) => t.where)).toEqual(['PIP pipnews.armada-clue']);
    expect(naming[0]!.chapter).toBe(3);
  });

  it('the Armada clue (M3) is a partial match, not a reveal: no quotation, author, age in years or ancestry', () => {
    for (const term of SPOILER_TERMS) if (term.name !== 'manuscript') expect(term.pattern.test(ARMADA_CLUE.text), term.name).toBe(false);
    expect(ARMADA_CLUE.text).toMatch(/partial textual match/);
    expect(ARMADA_CLUE.text).toMatch(/mythology/);
    // Its words are open (AUTHOR_ONLY "Still open"): nothing is quoted from it, nobody is named as writing it, no date.
    expect(ARMADA_CLUE.text).not.toMatch(/["“”]|\bwr(?:ote|itten|iter)\b|\bauthor\b|\b\d+\s*(?:years?|centur)|\bhuman|\bmagic|\bchosen\b|\bpoem|\bverse/i);
  });

  it('the Hollow-17 clue (M1) stays a calibration reading: no history in it', () => {
    for (const term of SPOILER_TERMS) expect(term.pattern.test(HOLLOW_CLUE.text), term.name).toBe(false);
    expect(HOLLOW_CLUE.text).toMatch(/Calibration/);
    expect(HOLLOW_CLUE.text).not.toMatch(/Meridian|magic|affinity|you did|captain/i);
  });

  it('the Pale clue (M5) is a natural rhythm and a refiling, not a reveal: no history, no quotation, no "manuscript"', () => {
    for (const text of [PALE_CLUE.bins, PALE_CLUE.tag]) {
      // Scanned at chapter 1 like every PIP line (strictest): not even the chapter 3 terms.
      for (const term of SPOILER_TERMS) expect(term.pattern.test(text), term.name).toBe(false);
      expect(text).not.toMatch(/Meridian|magic|affinity|human|chosen|danger|fail|["“”]|\bwr(?:ote|itten|iter)\b|\bauthor\b/i);
      // It echoes M1 to M3 by name, gives the comet's second a reason the earlier ones lacked, and keeps both readings.
      expect(text).toMatch(/home rock/);
      expect(text).toMatch(/Tikk's gauge/);
      expect(text).toMatch(/The Ninth Hour/);
      expect(text).toMatch(/pressure/);
      expect(text).toMatch(/The Choir hears/);
      expect(text).toMatch(/Neither is wrong/);
      // PIP takes the Armada's text seriously: out of mythology.
      expect(text).toMatch(/out of mythology/);
    }
    for (const term of SPOILER_TERMS) expect(term.pattern.test(FIRST_SHIP_KEPT.text), term.name).toBe(false);
  });

  it('the Foundry clue (M2) stays a reading near the ship: no history, no danger, no power in it', () => {
    for (const text of [CINDER_CLUE.tikk, CINDER_CLUE.pip]) {
      for (const term of SPOILER_TERMS) expect(term.pattern.test(text), term.name).toBe(false);
      expect(text).not.toMatch(/Meridian|magic|affinity|you did|captain|chosen|danger|fail/i);
    }
    // It stands alone for a save that never heard M1: PIP says what happened at Hollow-17.
    expect(CINDER_CLUE.pip).toMatch(/Hollow-17/);
    expect(CINDER_CLUE.pip).toMatch(/a second before the claim beacon/);
    expect(CINDER_CLUE.pip).toMatch(/Nothing is broken/);
  });

  it('the Nacre clue (M6) shows, and settles nothing: no history term, no Earth, ancestry, seeding or prophecy; the candidate world stays unidentified', () => {
    const parts = [NACRE_CLUE.glass.text, NACRE_CLUE.heart.text, NACRE_CLUE.quill.text];
    // Held even to chapter 1's rule (strictest), though every part is told in chapter 6.
    for (const text of parts) {
      for (const term of SPOILER_TERMS) expect(term.pattern.test(text), term.name).toBe(false);
      expect(text).not.toMatch(/\bearth|\bancest|\bseed|\bprophe|\bhuman|home\s?world|\bmagic|affinity|\bchosen|\bmanuscript|\bMeridian/i);
    }
    // The Glassmother's part is the same on the hunt and the calm route: no word that only one of them makes true.
    expect(`${NACRE_CLUE.glass.text} ${NACRE_CLUE.quill.text}`).not.toMatch(/\bhunt|\bcalm|\bkill|\bdead|\bdied|\bdown\b|\basleep|\bsleep|\bchitin|\bsample/i);
    // What she recognised stays open (AUTHOR_ONLY "Still open"): she pauses and rings one note; nobody says why.
    expect(NACRE_CLUE.glass.text).toMatch(/one note, at our core's \[\[HUMSTONE\]\] pitch/);
    expect(NACRE_CLUE.quill.text).toMatch(/The new one says: unknown\./);
    expect(`${NACRE_CLUE.glass.text} ${NACRE_CLUE.quill.text}`).not.toMatch(/\brecogni[sz]|\bknew\b|\bknows\b|\bremember/i);
    // The Vault: settlement projects and one candidate world, with no name, no coordinates and no place it might be.
    expect(NACRE_CLUE.heart.text).toMatch(/Settlement projects/);
    expect(NACRE_CLUE.heart.text).toMatch(/candidate world/);
    expect(NACRE_CLUE.heart.text).toMatch(/No name\. No coordinates\./);
    expect(NACRE_CLUE.heart.text).not.toMatch(/["“”]|\b\d|\bnamed\b|\bcalled\b|\bReach\b|\bnear\b|\bours\b|\bour world|\bwhere\b/i);
  });

  it('reveal point M8 (heart.provenance): Earth and the ancestry from the Heart\'s record on, and not a page before', () => {
    const missions = rawMissions();
    const at = (id: string): number => revealAt(missions.find((m) => m.id === id)!, M8);
    // The point is 8.2's `stabilize` stage closing: not 8.1, not 8.2's earlier stages; 8.3 starts past it.
    const heart = missions.find((m) => m.id === 'mission.ch8.heart-chamber')!;
    expect(at('mission.ch8.heart-chamber')).toBe(2 * heart.stages.findIndex((st) => (st as { id?: string }).id === 'stabilize') + 2);
    expect(at('mission.ch8.broken-gate')).toBe(Infinity);
    expect([...pastReveal(missions, M8)]).toEqual(['mission.ch8.future-of-the-reach']);
    // The record the stage sends and everything after it is past the point; 8.1's and 8.2's calls are not.
    const dialogues = dialogueReveals(missions, rawContacts());
    for (const d of ['dialogue.archivist.heart-record', 'dialogue.pip.chapter-eight-two', 'dialogue.pip.ending-open', 'dialogue.pip.ending-license', 'dialogue.pip.ending-seal', 'dialogue.pip.heart-decision']) expect(dialogues.get(d)?.has(M8), d).toBe(true);
    for (const d of ['dialogue.auntie-ool.gatewatch-call', 'dialogue.pip.ring-alive', 'dialogue.pip.chapter-eight-one', 'dialogue.prism-under-rain.heart-call', 'dialogue.archivist.archive', 'dialogue.reach.council']) expect(dialogues.get(d)?.has(M8) ?? false, d).toBe(false);
    // The shipped words use the reveal: the record and clue M8 name Earth, and nothing before the point does.
    const earth = SPOILER_TERMS.find((term) => term.name === 'Earth')!;
    const naming = playerTexts().filter((x) => earth.pattern.test(x.text));
    expect(naming.length).toBeGreaterThan(2);
    for (const x of naming) expect(x.revealed?.has(M8), x.where).toBe(true);
    expect(naming.map((x) => x.where)).toContain('PIP pipnews.heart-record');
    expect(naming.some((x) => x.where.startsWith('dialogues/archivist-heart-record.json'))).toBe(true);
    expect(earth.pattern.test(HEART_CLUE.text)).toBe(true);
    // The Archive's register (8.1) says the seeding in plain words, and no ancestry word; the Guardian's line no history at all.
    for (const term of SPOILER_TERMS) if (term.reveal !== undefined) expect(term.pattern.test(ARCHIVE_CLUE.text), term.name).toBe(false);
    for (const term of SPOILER_TERMS) expect(term.pattern.test(GUARDIAN_NEWS.text), term.name).toBe(false);
  });

  it('a planted Earth line fails the gate in 8.1, in 8.2 before the record, and in ambience gated only by chapter 8', () => {
    const plant = (where: (m: RawMission[]) => void): string[] => {
      const missions = structuredClone(rawMissions());
      where(missions);
      return findings(missionTexts(missions));
    };
    const stage = (m: RawMission, id: string): Record<string, unknown> => m.stages.find((st) => (st as { id?: string }).id === id) as Record<string, unknown>;
    const byId = (ms: RawMission[], id: string): RawMission => ms.find((m) => m.id === id)!;
    // The real missions pass.
    expect(findings(missionTexts(rawMissions()))).toEqual([]);
    // 8.1, anywhere: its summary, a stage, its reward.
    expect(plant((ms) => void ((byId(ms, 'mission.ch8.broken-gate') as Record<string, unknown>)['summary'] = 'The gate was built by people from Earth.')).join()).toMatch(/mission\.ch8\.broken-gate\.summary.*"Earth" before reveal point heart\.provenance/);
    expect(plant((ms) => void (stage(byId(ms, 'mission.ch8.broken-gate'), 'archive')['text'] = 'Ask about Earth')).join()).toMatch(/broken-gate\.stages\[2\]\.text/);
    // 8.2 before the record: the power stage, the Guardian, the stabilise stage's own text.
    expect(plant((ms) => void (stage(byId(ms, 'mission.ch8.heart-chamber'), 'power')['text'] = 'Power the Earth consoles')).length).toBe(1);
    expect(plant((ms) => void (stage(byId(ms, 'mission.ch8.heart-chamber'), 'stabilize')['text'] = 'Stabilise the ancestral Heart')).length).toBe(1);
    // At and after the point the same words pass: 8.2's reward and 8.3 anywhere.
    expect(plant((ms) => void ((byId(ms, 'mission.ch8.heart-chamber') as Record<string, unknown>)['rewards'] = [{ type: 'transmission', dialogue: 'dialogue.pip.chapter-eight-two', note: 'from Earth' }]))).toEqual([]);
    expect(plant((ms) => void ((byId(ms, 'mission.ch8.future-of-the-reach') as Record<string, unknown>)['summary'] = 'Earth is far away.'))).toEqual([]);
    // Ambience: minChapter 8 alone is not enough; the gate must hold heart.provenance.
    const entry = (gate: Record<string, unknown>) => [{ id: 'ambience.test.earth', gate, lines: [{ role: 'dock worker', text: 'They came from Earth.' }] }];
    expect(findings(ambienceTexts(entry({ minChapter: 8 }))).join()).toMatch(/ambience\.test\.earth.*reveal point heart\.provenance/);
    expect(findings(ambienceTexts(entry({ minChapter: 8, flags: [M8] })))).toEqual([]);
    expect(findings(ambienceTexts(entry({ minChapter: 7, flags: [M8] }))).join()).toMatch(/before chapter 8/);
  });
});
