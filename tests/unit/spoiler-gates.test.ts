import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARMADA_CLUE, CINDER_CLUE, FIRST_SHIP_KEPT, HOLLOW_CLUE, NACRE_CLUE, PALE_CLUE, RELAY_CLUE } from '../../src/application/event-news.ts';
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
 * flag a mission's stage sets, read as a fractional chapter (M7 = 7.5). Text at or after it reads at the point: the
 * mission's later stages, its reveal stage's own effects and its rewards; a dialogue first named there; an ambient
 * entry whose gate holds the flag. Everything before it (7.1, 7.2, 7.3's muster and relay stage text) reads at 7.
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

/** Reveal points (plan §1.5). M7: the line relay's log is read (7.3's relay stage, every route). */
const REVEAL_POINTS: readonly RevealPoint[] = [{ name: 'M7', flag: 'relay.read', mission: 'mission.ch7.siege-line', stage: 'relay', chapter: 7.5 }];
const M7 = REVEAL_POINTS.find((r) => r.name === 'M7')!.chapter;

const SPOILER_TERMS: readonly Term[] = [
  // The opening world is not Earth; Meridian was ancient humanity (Ch8 only).
  { name: 'Earth', pattern: /\bearth(?:s|'s|ling|lings|ly|bound|born|side|-like)?\b/i, chapter: 8 },
  { name: 'ancestry', pattern: /\bancest(?:or|ors|ral|ry|ries)\b/i, chapter: 8 },
  { name: 'second humanity', pattern: /\bsecond\s+human(?:s|ity)?\b/i, chapter: 8 },
  { name: 'the original homeworld', pattern: /\b(?:second|original|first|true|real|lost|old|human|humanity's)\s+home\s?worlds?\b/i, chapter: 8 },
  { name: 'Meridian were human', pattern: /\bMeridian\b[^.!?\n]{0,60}\bhuman(?:s|ity)?\b|\bhuman(?:s|ity)?\b[^.!?\n]{0,60}\bMeridian\b/i, chapter: 8 },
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
/** The one PIP line that rides on a chapter 3 moment (clue M3, the Ninth Hour's handshake stage); every other PIP line is chapter 1. */
const PIP_CHAPTER: Readonly<Record<string, number>> = { 'pipnews.armada-clue': content.missions.get(ARMADA_CLUE.mission)!.chapter, 'pipnews.relay-log': M7 };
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

type RawMission = { readonly id: string; readonly chapter: number; readonly stages: readonly { readonly id: string; readonly effects?: unknown }[]; readonly [k: string]: unknown };

/** A mission in parts, each with the chapter it reads at: split at its reveal point, if it has one. */
function missionParts(m: RawMission): { readonly part: string; readonly value: unknown; readonly chapter: number }[] {
  const point = REVEAL_POINTS.find((r) => r.mission === m.id);
  if (!point) return [{ part: '', value: m, chapter: m.chapter }];
  const at = m.stages.findIndex((st) => st.id === point.stage);
  const { stages, rewards, rewardText, ...head } = m;
  const out: { part: string; value: unknown; chapter: number }[] = [{ part: '', value: head, chapter: m.chapter }];
  stages.forEach((st, i) => {
    const { effects, ...rest } = st;
    out.push({ part: `.stages[${i}]`, value: rest, chapter: i <= at ? m.chapter : point.chapter });
    out.push({ part: `.stages[${i}].effects`, value: effects ?? [], chapter: i < at ? m.chapter : point.chapter });
  });
  out.push({ part: '.rewards', value: [rewards, rewardText], chapter: point.chapter });
  return out;
}

const rawMissions = (): RawMission[] => (read('missions.json') as { missions: RawMission[] }).missions;

/** The earliest chapter a dialogue can be heard in: the first mission (part) that names it, else chapter 1. */
function dialogueChapters(): Map<string, number> {
  const out = new Map<string, number>();
  for (const m of rawMissions()) {
    for (const p of missionParts(m)) {
      const named = JSON.stringify(p.value).match(/dialogue\.[a-z0-9.-]+/g) ?? [];
      for (const d of named) out.set(d, Math.min(out.get(d) ?? Infinity, p.chapter));
    }
  }
  return out;
}

/** An ambient entry's chapter: its minChapter, or a reveal point its gate's flags hold, whichever is later. */
function ambienceChapter(gate: { minChapter?: number; flags?: readonly string[] } | undefined): number {
  return Math.max(gate?.minChapter ?? 1, ...REVEAL_POINTS.filter((r) => gate?.flags?.includes(r.flag)).map((r) => r.chapter));
}

function playerTexts(): Text[] {
  const out: Text[] = [];
  const dialogueChapter = dialogueChapters();
  for (const f of readdirSync('content').filter((x) => x.endsWith('.json')).sort()) {
    const data = read(f) as Record<string, unknown>;
    if (f === 'missions.json') for (const m of (data as { missions: RawMission[] }).missions) for (const p of missionParts(m)) strings(p.value, `missions.json ${m.id}${p.part}`, p.chapter, out);
    else if (f === 'ambience.json') for (const e of (data as { entries: { id: string; gate?: { minChapter?: number; flags?: string[] } }[] }).entries) strings(e, `ambience.json ${e.id}`, ambienceChapter(e.gate), out);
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
    const found: string[] = [];
    for (const t of texts) {
      for (const term of SPOILER_TERMS) {
        if (t.chapter >= term.chapter || !term.pattern.test(t.text)) continue;
        if (ALLOWED.some((a) => a.where === t.where && a.term === term.name)) continue;
        found.push(`${t.where} (chapter ${t.chapter}): "${term.name}" before chapter ${term.chapter === OPEN ? 'OPEN' : term.chapter}`);
      }
    }
    expect(found).toEqual([]);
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
});
