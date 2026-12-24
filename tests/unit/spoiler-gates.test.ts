import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARCHIVE_CLUE, ARMADA_CLUE, CINDER_CLUE, FIRST_SHIP_KEPT, GUARDIAN_NEWS, HEART_CLUE, HOLLOW_CLUE, NACRE_CLUE, PALE_CLUE, RELAY_CLUE } from '../../src/application/event-news.ts';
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
 * Reveal points (M8-CAMPAIGN, docs/design/campaign-ch7-8-2026-12.md §1.5) make it finer inside a chapter: a point is a
 * flag a mission's stage sets, read as a fractional chapter (M7 = 7.5, M8 = 8.5). Text at or after it reads at the
 * point: the mission's later stages, its reveal stage's own effects (and its routes') and its rewards; a mission that
 * starts only after it (it requires the flag, or a mission that holds the point, at any remove: 8.3 after 8.2's M8); a
 * dialogue first named there, or opened by a contact that appears only with the flag; an ambient entry whose gate holds
 * the flag. Everything before it (7.1, 7.2, 7.3's muster and relay stage text; 8.1, 8.2 up to the `stabilize` stage's
 * own words) reads at the chapter. What shows from a mission's start (title, summary, reward text) reads at its chapter.
 * The mission and ambience readers take raw content, so a test can plant a line and watch the gate catch it.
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
}

interface RevealPoint {
  readonly name: string;
  /** The flag the reveal stage sets on every route. */
  readonly flag: string;
  readonly mission: string;
  readonly stage: string;
  /** The fractional chapter text at or after the point reads at. */
  readonly chapter: number;
}

/**
 * Reveal points (plan §1.5). M7: the line relay's log is read (7.3's relay stage, every route). M8: the Heart's record
 * (8.2's `stabilize` stage, M8-CAMPAIGN T6b; Earth and the ancestry are chapter 8 words, but only from here on).
 */
const REVEAL_POINTS: readonly RevealPoint[] = [
  { name: 'M7', flag: 'relay.read', mission: 'mission.ch7.siege-line', stage: 'relay', chapter: 7.5 },
  { name: 'M8', flag: 'heart.provenance', mission: 'mission.ch8.heart-chamber', stage: 'stabilize', chapter: 8.5 },
];
const M7 = REVEAL_POINTS.find((r) => r.name === 'M7')!.chapter;
const M8_POINT = REVEAL_POINTS.find((r) => r.name === 'M8')!;
const M8 = M8_POINT.chapter;

const SPOILER_TERMS: readonly Term[] = [
  // The opening world is not Earth; Meridian was ancient humanity (Ch8 only, and only from reveal point M8).
  { name: 'Earth', pattern: /\bearth(?:s|'s|ling|lings|ly|bound|born|side|-like)?\b/i, chapter: M8 },
  { name: 'ancestry', pattern: /\bancest(?:or|ors|ral|ry|ries)\b/i, chapter: M8 },
  { name: 'second humanity', pattern: /\bsecond\s+human(?:s|ity)?\b/i, chapter: M8 },
  { name: 'the original homeworld', pattern: /\b(?:second|original|first|true|real|lost|old|human|humanity's)\s+home\s?worlds?\b/i, chapter: M8 },
  { name: 'Meridian were human', pattern: /\bMeridian\b[^.!?\n]{0,60}\bhuman(?:s|ity)?\b|\bhuman(?:s|ity)?\b[^.!?\n]{0,60}\bMeridian\b/i, chapter: M8 },
  // An ancient human text matches Meridian things (Ch3, a partial match only).
  { name: 'ancient humans', pattern: /\bancient\s+human(?:s|ity|kind)?\b/i, chapter: 3 },
  // The digitised manuscript (M7-WORLD-04): from chapter 3, and then only in the Armada clue M3 (checked below).
  { name: 'manuscript', pattern: /\bmanuscripts?\b/i, chapter: 3 },
  // Meridian seeded settlements (Ch6).
  { name: 'seeded worlds', pattern: /\bseed(?:ed|ing|s)?\s+(?:\w+\s+){0,2}(?:worlds?|settlements?|planets?|colon(?:y|ies)|peoples?|humans?|humanity)\b|\b(?:worlds?|settlements?|planets?|colon(?:y|ies))\s+(?:\w+\s+){0,2}seeded\b/i, chapter: 6 },
  // The cause of the collapse (Ch7, from reveal point M7): total control; the Hydra principle is never stated as a rule.
  { name: 'total control', pattern: /\btotal\s+control\b|\bcontrol(?:led|ling)?\s+magic\s+completely\b/i, chapter: M7 },
  { name: 'the Hydra principle', pattern: /\bhydra\b/i, chapter: M7 },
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
}

const content = bundledContent();
/** PIP lines that ride on a later moment (clue M3, the Ninth Hour's handshake stage; M7; chapter 8's three); every other PIP line is chapter 1. */
const PIP_CHAPTER: Readonly<Record<string, number>> = {
  'pipnews.armada-clue': content.missions.get(ARMADA_CLUE.mission)!.chapter,
  'pipnews.relay-log': M7,
  // Chapter 8's three (M8-CAMPAIGN T6b): the Archive's register in 8.1, the Guardian in 8.2 (both before the point), and
  // clue M8, which follows the Heart's record that 8.2's `stabilize` stage sends.
  'pipnews.archive-register': content.missions.get(ARCHIVE_CLUE.mission)!.chapter,
  'pipnews.heart-guardian': content.missions.get(GUARDIAN_NEWS.mission)!.chapter,
  'pipnews.heart-record': M8,
};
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

interface RawRoute { readonly effects?: unknown; readonly [k: string]: unknown }
interface RawStage { readonly id: string; readonly effects?: unknown; readonly routes?: readonly RawRoute[] | null; readonly [k: string]: unknown }
interface RawMission { readonly id: string; readonly chapter: number; readonly requires?: { readonly missions?: readonly string[]; readonly flags?: readonly string[] }; readonly stages: readonly RawStage[]; readonly [k: string]: unknown }
type RawContact = { readonly dialogue: string; readonly appearsWith?: string | null };
type RawEntry = { readonly id: string; readonly gate?: { readonly minChapter?: number; readonly flags?: readonly string[] } };

/**
 * The reveal points a mission starts after: it requires the point's flag, or a mission that holds the point or starts
 * after it (at any remove). 8.3 starts after M8 (it requires 8.2); 8.1 after M7 (it requires 7.3).
 */
function startsAfter(missions: readonly RawMission[]): Map<string, readonly RevealPoint[]> {
  const byId = new Map(missions.map((m) => [m.id, m]));
  const memo = new Map<string, readonly RevealPoint[]>();
  const after = (id: string, seen: ReadonlySet<string>): readonly RevealPoint[] => {
    if (memo.has(id)) return memo.get(id)!;
    const m = byId.get(id);
    if (!m || seen.has(id)) return [];
    const next = new Set([...seen, id]);
    const points = REVEAL_POINTS.filter((r) => (m.requires?.flags ?? []).includes(r.flag) || (m.requires?.missions ?? []).some((req) => req === r.mission || after(req, next).includes(r)));
    memo.set(id, points);
    return points;
  };
  return new Map(missions.map((m) => [m.id, after(m.id, new Set())]));
}

/**
 * A mission in parts, each with the chapter it reads at: split at its own reveal point, if it holds one, and no
 * earlier than any reveal point it starts after. What shows from the start (title, summary, reward text, start effects)
 * reads at the mission's chapter; stage i's words while it is open; its effects and its routes' effects when it closes.
 */
function missionParts(m: RawMission, after: readonly RevealPoint[] = []): { readonly part: string; readonly value: unknown; readonly chapter: number }[] {
  const floor = Math.max(m.chapter, ...after.map((r) => r.chapter));
  const point = REVEAL_POINTS.find((r) => r.mission === m.id);
  if (!point) return [{ part: '', value: m, chapter: floor }];
  const at = m.stages.findIndex((st) => st.id === point.stage);
  const late = Math.max(floor, point.chapter);
  const { stages, rewards, ...head } = m;
  const out: { part: string; value: unknown; chapter: number }[] = [{ part: '', value: head, chapter: floor }];
  stages.forEach((st, i) => {
    const { effects, routes, ...rest } = st;
    const shownRoutes = (routes ?? []).map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'effects')));
    out.push({ part: `.stages[${i}]`, value: { ...rest, routes: shownRoutes }, chapter: i <= at ? floor : late });
    out.push({ part: `.stages[${i}].effects`, value: [effects ?? [], (routes ?? []).map((r) => r.effects ?? [])], chapter: i < at ? floor : late });
  });
  out.push({ part: '.rewards', value: rewards, chapter: late });
  return out;
}

const rawMissions = (): RawMission[] => (read('missions.json') as { missions: RawMission[] }).missions;
const rawContacts = (): RawContact[] => (read('sectors.json') as { sectors: { contacts: RawContact[] }[] }).sectors.flatMap((s) => s.contacts);

/** Every mission string, at the chapter its part reads at. */
function missionTexts(missions: readonly RawMission[]): Text[] {
  const out: Text[] = [];
  const after = startsAfter(missions);
  for (const m of missions) for (const p of missionParts(m, after.get(m.id))) strings(p.value, `missions.json ${m.id}${p.part}`, p.chapter, out);
  return out;
}

/**
 * The earliest chapter a dialogue can be heard in: the first mission (part) that names it, else chapter 1. A dialogue
 * no mission names but a contact opens that appears only with a reveal point's flag reads at that point.
 */
/**
 * A flag set only by missions' start effects (a side job's lead flag, M8-ENDGAME B1): the earliest chapter one of those
 * missions can start at (its chapter, and no earlier than any reveal point it starts after). A contact that appears with
 * it reads there, not at chapter 1: Ghost in the Gate's givers read at chapter 8, after M7 and before M8.
 */
function leadChapters(missions: readonly RawMission[], after: ReadonlyMap<string, readonly RevealPoint[]>): Map<string, number> {
  const out = new Map<string, number>();
  const elsewhere = new Set<string>();
  const flagsIn = (v: unknown, found: string[] = []): string[] => {
    if (Array.isArray(v)) for (const x of v) flagsIn(x, found);
    else if (v !== null && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      if (o['type'] === 'flag' && typeof o['key'] === 'string') found.push(o['key']);
      for (const x of Object.values(o)) flagsIn(x, found);
    }
    return found;
  };
  for (const m of missions) {
    const { startEffects, ...rest } = m;
    for (const f of flagsIn(rest)) elsewhere.add(f);
    const floor = Math.max(m.chapter, ...(after.get(m.id) ?? []).map((r) => r.chapter));
    for (const f of flagsIn(startEffects)) out.set(f, Math.min(out.get(f) ?? Infinity, floor));
  }
  for (const d of readdirSync('content/dialogues').filter((x) => x.endsWith('.json'))) for (const f of flagsIn(JSON.parse(readFileSync(`content/dialogues/${d}`, 'utf8')))) elsewhere.add(f);
  for (const f of elsewhere) out.delete(f);
  return out;
}

function dialogueChapters(missions: readonly RawMission[] = rawMissions(), contacts: readonly RawContact[] = rawContacts()): Map<string, number> {
  const out = new Map<string, number>();
  const after = startsAfter(missions);
  for (const m of missions) {
    for (const p of missionParts(m, after.get(m.id))) {
      const named = JSON.stringify(p.value).match(/dialogue\.[a-z0-9.-]+/g) ?? [];
      for (const d of named) out.set(d, Math.min(out.get(d) ?? Infinity, p.chapter));
    }
  }
  const byContact = new Map<string, number>();
  const leads = leadChapters(missions, after);
  for (const c of contacts) {
    const point = REVEAL_POINTS.find((r) => r.flag === c.appearsWith);
    const chapter = point ? point.chapter : (c.appearsWith ? leads.get(c.appearsWith) : undefined) ?? 1;
    byContact.set(c.dialogue, Math.min(byContact.get(c.dialogue) ?? Infinity, chapter));
  }
  for (const [d, chapter] of byContact) if (!out.has(d) && chapter > 1) out.set(d, chapter);
  return out;
}

/** An ambient entry's chapter: its minChapter, or a reveal point its gate's flags hold, whichever is later. */
function ambienceChapter(gate: RawEntry['gate']): number {
  return Math.max(gate?.minChapter ?? 1, ...REVEAL_POINTS.filter((r) => gate?.flags?.includes(r.flag)).map((r) => r.chapter));
}

/** Every ambient entry's words, at its chapter. */
function ambienceTexts(entries: readonly RawEntry[]): Text[] {
  const out: Text[] = [];
  for (const e of entries) strings(e, `ambience.json ${e.id}`, ambienceChapter(e.gate), out);
  return out;
}

/** A term's earliest chapter in words: a reveal point by name. */
const chapterName = (chapter: number): string => {
  const point = REVEAL_POINTS.find((r) => r.chapter === chapter);
  return point ? `reveal point ${point.name} (${point.flag})` : `chapter ${chapter === OPEN ? 'OPEN' : chapter}`;
};

/** What the gate finds: each text naming a term before its chapter (less the reviewed exceptions). */
function findings(texts: readonly Text[]): string[] {
  const found: string[] = [];
  for (const t of texts) {
    for (const term of SPOILER_TERMS) {
      if (t.chapter >= term.chapter || !term.pattern.test(t.text)) continue;
      if (ALLOWED.some((a) => a.where === t.where && a.term === term.name)) continue;
      found.push(`${t.where} (chapter ${t.chapter}): "${term.name}" before ${chapterName(term.chapter)}`);
    }
  }
  return found;
}

function playerTexts(): Text[] {
  const out: Text[] = [];
  const dialogueChapter = dialogueChapters();
  for (const f of readdirSync('content').filter((x) => x.endsWith('.json')).sort()) {
    const data = read(f) as Record<string, unknown>;
    if (f === 'missions.json') out.push(...missionTexts((data as { missions: RawMission[] }).missions));
    else if (f === 'ambience.json') out.push(...ambienceTexts((data as { entries: RawEntry[] }).entries));
    else strings(data, f, 1, out);
  }
  for (const f of readdirSync('content/dialogues').filter((x) => x.endsWith('.json')).sort()) {
    const d = JSON.parse(readFileSync(`content/dialogues/${f}`, 'utf8')) as { id: string };
    strings(d, `dialogues/${f}`, dialogueChapter.get(d.id) ?? 1, out);
  }
  for (const l of pipLines(content)) out.push({ where: `PIP ${l.id}`, text: l.text, chapter: PIP_CHAPTER[l.id] ?? 1 });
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

  it('reveal point M7 is real: 7.3\'s relay stage sets relay.read on every route, and text before it reads at chapter 7', () => {
    const siege = content.missions.get('mission.ch7.siege-line')!;
    const relay = siege.stages.find((st) => st.id === 'relay')!;
    expect(relay.effects).toContainEqual({ type: 'flag', key: 'relay.read' });
    expect(relay.routes.map((r) => r.id)).toEqual(['strike', 'sabotage', 'log']);
    const chapterOf = new Map(playerTexts().map((t) => [t.where, t.chapter]));
    const at = (where: string): number | undefined => [...chapterOf.entries()].find(([w]) => w.startsWith(where))?.[1];
    // 7.1, 7.2, 7.3's muster and the relay stage's own words read at 7; the relay's effects, later stages and rewards at M7.
    expect(at('missions.json mission.ch7.vote-of-captains.')).toBe(7);
    expect(at('missions.json mission.ch7.shipwrights-promise.')).toBe(7);
    expect(at('missions.json mission.ch7.siege-line.stages[0].text')).toBe(7);
    expect(at('missions.json mission.ch7.siege-line.stages[1].text')).toBe(7);
    expect(at('missions.json mission.ch7.siege-line.stages[2].text')).toBe(M7);
    expect(at('missions.json mission.ch7.siege-line.rewards')).toBe(M7);
    // Dialogues: the siege call (7.3's start) at 7; the relay log and every transmission after it at M7.
    const dialogue = dialogueChapters();
    expect(dialogue.get('dialogue.zekk.siege-call')).toBe(7);
    expect(dialogue.get('dialogue.pip.relay-log')).toBe(M7);
    expect(dialogue.get('dialogue.war.standoff-brief')).toBe(M7);
    expect(dialogue.get('dialogue.pip.chapter-seven')).toBe(M7);
    // Ambience: gated on relay.read reads at M7; minChapter 7 alone at 7.
    expect(at('ambience.json ambience.charter-ring.log-read.')).toBe(M7);
    expect(at('ambience.json ambience.charter-ring.counting.')).toBe(7);
    // A planted "total control" before the point would fail; at it, it passes.
    const term = SPOILER_TERMS.find((t) => t.name === 'total control')!;
    expect(7 >= term.chapter).toBe(false);
    expect(M7 >= term.chapter).toBe(true);
  });

  it('the relay clue (M7) is the log, told at reveal point M7: no history term, no Earth, seeding, magic or mechanism named', () => {
    expect([RELAY_CLUE.mission, RELAY_CLUE.stage]).toEqual(['mission.ch7.siege-line', 'relay']);
    expect(PIP_CHAPTER['pipnews.relay-log']).toBe(M7);
    // Held even to chapter 1's rule (strictest): the log shows the pattern; nobody names it.
    for (const term of SPOILER_TERMS) expect(term.pattern.test(RELAY_CLUE.text), term.name).toBe(false);
    expect(RELAY_CLUE.text).not.toMatch(/\bearth|\bancest|\bseed|\bprophe|\bhuman|home\s?world|\bmagic|\bhydra|\bMeridian|\bcontrol/i);
    expect(RELAY_CLUE.text).toMatch(/They tightened it every time\. Every time, more of the outside moved\./);
    expect(RELAY_CLUE.text.split(/\s+/).length).toBeLessThanOrEqual(50);
  });

  it('reveal point M8 is real: 8.2\'s stabilize stage sets heart.provenance on every route, and text before it reads at chapter 8', () => {
    const heart = content.missions.get(M8_POINT.mission)!;
    const stabilize = heart.stages.find((st) => st.id === M8_POINT.stage)!;
    expect(stabilize.effects).toContainEqual({ type: 'flag', key: M8_POINT.flag });
    expect(stabilize.routes).toEqual([]);
    // Every way through 8.2 passes the stage (no route skips it), and 8.3 starts only after 8.2: past the point.
    const missions = rawMissions();
    const after = startsAfter(missions);
    expect([...after].filter(([, points]) => points.includes(M8_POINT)).map(([id]) => id)).toEqual(['mission.ch8.future-of-the-reach', 'mission.ch8.homecoming']);
    // 8.1 starts after 7.3 (M7), so it reads at 8, never earlier.
    expect(after.get('mission.ch8.broken-gate')!.map((r) => r.name)).toEqual(['M7']);
    const chapterOf = new Map(playerTexts().map((x) => [x.where, x.chapter]));
    const at = (where: string): number | undefined => [...chapterOf.entries()].find(([w]) => w.startsWith(where))?.[1];
    const i = heart.stages.findIndex((st) => st.id === M8_POINT.stage);
    expect(at('missions.json mission.ch8.broken-gate.')).toBe(8);
    expect(at('missions.json mission.ch8.heart-chamber.title')).toBe(8);
    expect(at(`missions.json mission.ch8.heart-chamber.stages[${i}].text`)).toBe(8);
    expect(at(`missions.json mission.ch8.heart-chamber.stages[${i}].effects`)).toBe(M8);
    expect(at('missions.json mission.ch8.heart-chamber.rewards')).toBe(M8);
    expect(at('missions.json mission.ch8.future-of-the-reach.')).toBe(M8);
    // Dialogues: the record the stage sends and everything after it read at M8; 8.1's and 8.2's calls at 8.
    const dialogue = dialogueChapters();
    for (const d of ['dialogue.archivist.heart-record', 'dialogue.pip.chapter-eight-two', 'dialogue.pip.ending-open', 'dialogue.pip.ending-license', 'dialogue.pip.ending-seal', 'dialogue.pip.heart-decision']) expect(dialogue.get(d), d).toBe(M8);
    for (const d of ['dialogue.auntie-ool.gatewatch-call', 'dialogue.pip.ring-alive', 'dialogue.pip.chapter-eight-one', 'dialogue.prism-under-rain.heart-call']) expect(dialogue.get(d), d).toBe(8);
    // Ghost in the Gate (8.4, between 8.1 and 8.2): its givers appear with its lead flag, set only by its start effects,
    // so they read at its point (chapter 8, after M7 and before M8), as do the transmissions its stages send.
    for (const d of ['dialogue.rill.ghost-watch', 'dialogue.archivist.missing-entry', 'dialogue.pip.ghost-answer', 'dialogue.archivist.ghost-log']) expect(dialogue.get(d), d).toBe(8);
    // The shipped words use the reveal: the record and clue M8 name Earth, and nothing before the point does.
    const earth = SPOILER_TERMS.find((term) => term.name === 'Earth')!;
    const naming = playerTexts().filter((x) => earth.pattern.test(x.text));
    expect(naming.length).toBeGreaterThan(2);
    for (const x of naming) expect(x.chapter, x.where).toBeGreaterThanOrEqual(M8);
    expect(naming.map((x) => x.where)).toContain('PIP pipnews.heart-record');
    expect(naming.some((x) => x.where.startsWith('dialogues/archivist-heart-record.json'))).toBe(true);
    expect(PIP_CHAPTER['pipnews.heart-record']).toBe(M8);
    expect(HEART_CLUE.dialogue).toBe('dialogue.archivist.heart-record');
    expect(earth.pattern.test(HEART_CLUE.text)).toBe(true);
    // The Archive's register (8.1) says the seeding in plain words, and no M8 word; the Guardian's line no history at all.
    expect([ARCHIVE_CLUE.mission, GUARDIAN_NEWS.mission]).toEqual(['mission.ch8.broken-gate', 'mission.ch8.heart-chamber']);
    for (const term of SPOILER_TERMS) if (term.chapter === M8) expect(term.pattern.test(ARCHIVE_CLUE.text), term.name).toBe(false);
    for (const term of SPOILER_TERMS) expect(term.pattern.test(GUARDIAN_NEWS.text), term.name).toBe(false);
  });

  it('a planted Earth line fails the gate in 8.1, in 8.2 before the record, and in ambience gated only by chapter 8', () => {
    const plant = (where: (m: RawMission[]) => void): string[] => {
      const missions = structuredClone(rawMissions());
      where(missions);
      return findings(missionTexts(missions));
    };
    const stage = (m: RawMission, id: string): Record<string, unknown> => m.stages.find((st) => st.id === id) as unknown as Record<string, unknown>;
    const byId = (ms: RawMission[], id: string): Record<string, unknown> => ms.find((m) => m.id === id)! as unknown as Record<string, unknown>;
    // The real missions pass.
    expect(findings(missionTexts(rawMissions()))).toEqual([]);
    // 8.1, anywhere: its summary, a stage, its reward.
    expect(plant((ms) => void (byId(ms, 'mission.ch8.broken-gate')['summary'] = 'The gate was built by people from Earth.')).join()).toMatch(/mission\.ch8\.broken-gate.*"Earth" before reveal point M8 \(heart\.provenance\)/);
    expect(plant((ms) => void (stage(byId(ms, 'mission.ch8.broken-gate') as unknown as RawMission, 'archive')['text'] = 'Ask about Earth')).join()).toMatch(/broken-gate\.stages\[2\]/);
    expect(plant((ms) => void (byId(ms, 'mission.ch8.broken-gate')['rewardText'] = '25,000 Cr and a map to Earth')).length).toBe(1);
    // 8.2 before the record: the power stage, the stabilise stage's own text, and its reward text (shown from the start).
    expect(plant((ms) => void (stage(byId(ms, 'mission.ch8.heart-chamber') as unknown as RawMission, 'power')['text'] = 'Power the Earth consoles')).length).toBe(1);
    expect(plant((ms) => void (stage(byId(ms, 'mission.ch8.heart-chamber') as unknown as RawMission, 'stabilize')['text'] = 'Stabilise the ancestral Heart')).length).toBe(1);
    expect(plant((ms) => void (byId(ms, 'mission.ch8.heart-chamber')['rewardText'] = 'The truth about Earth')).length).toBe(1);
    // At and after the point the same words pass: 8.2's rewards and 8.3 anywhere.
    expect(plant((ms) => void (byId(ms, 'mission.ch8.heart-chamber')['rewards'] = [{ type: 'transmission', dialogue: 'dialogue.pip.chapter-eight-two', text: 'from Earth' }]))).toEqual([]);
    expect(plant((ms) => void (byId(ms, 'mission.ch8.future-of-the-reach')['summary'] = 'Earth is far away.'))).toEqual([]);
    // Ambience: minChapter 8 alone is not enough; the gate must hold heart.provenance (a gate holding the flag reads at M8
    // whatever its minChapter, since only 8.2's stage sets it).
    const entry = (gate: Record<string, unknown>): RawEntry[] => [{ id: 'ambience.test.earth', gate, lines: [{ role: 'dock worker', text: 'They came from Earth.' }] } as RawEntry];
    expect(findings(ambienceTexts(entry({ minChapter: 8 }))).join()).toMatch(/ambience\.test\.earth.*reveal point M8 \(heart\.provenance\)/);
    expect(findings(ambienceTexts(entry({ minChapter: 8, flags: [M8_POINT.flag] })))).toEqual([]);
    expect(findings(ambienceTexts(entry({ minChapter: 7, flags: [M8_POINT.flag] })))).toEqual([]);
    expect(findings(ambienceTexts(entry({ minChapter: 8, flags: ['relay.read'] }))).length).toBe(1);
  });
});
