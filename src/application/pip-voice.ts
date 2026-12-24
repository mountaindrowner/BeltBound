import type { Content } from '../domain/content-types.ts';
import { INTRO_BEATS } from '../render/intro-script.ts';
import { fillBark, PIP_BARKS, type BarkMoment } from './combat-barks.ts';
import { ARCHIVE_CLUE, ARMADA_CLUE, CALIBRATION, CHORD_NEWS, CINDER_CLUE, CROWN_CLUE, EDGE_RECALL, EDGE_WARNING, FIRST_SHIP_KEPT, GUARDIAN_NEWS, HEART_CLUE, HOLLOW_CLUE, NACRE_CLUE, PALE_CLUE, PIPNEWS_CHARTER_OPEN, PIPNEWS_MASTERY, RELAY_CLUE, TUTORIAL_REPLAY_DONE } from './event-news.ts';
import { SIM_PIP } from './sim-view.ts';
import { withControlSide, CONTROL_SIDE_PLACEHOLDER } from './selectors.ts';
import { plainText } from './text-layout.ts';

/**
 * PIP's voice outside conversations (M6-VOICE-PIP-01; owner, 2026-12-05: "Basically anything he says, it would be
 * good"). His dialogue pages were voiced already (M5-VOICE-03); this covers every other line said in his name: the
 * tutorial and lesson cards and their "Why?" details, his combat barks, his news lines (the edge of the beacon net,
 * random encounters, the tutorial's last line) and his boot sequence after the story.
 *
 * Two parts, both pure:
 * - `pipLines`: every PIP line with the clip that voices it. One list for the authoring tool (tools/voice/pip-lines.ts
 *   writes the recipes from it), the tests (every line has a clip) and the game (`pipVoiceBook` finds a line's clip by
 *   its words, so no content file names a clip).
 * - `stepPipVoice`: when a clip plays or stops (the playback rules below). Presentation memory only, never saved.
 *
 * Lines with a reading in them (DECISIONS 2026-12-05, M6-VOICE-PIP-01): the game ships no speech engine, so a value
 * that can take only a few values is rendered once per value (hull 1-30% in the hull-low barks, the 1-6 second restart
 * countdown); a value that can be anything (credits, a cargo list, the pilot's name) is left out of the voice: those
 * clips say the line's other sentences and the screen keeps the whole line.
 */

export type PipLineKind = 'tutorial' | 'lesson' | 'bark' | 'news' | 'boot';

export interface PipLine {
  /** The clip id (`pipcard.…`, `pipbark.…`, `pipnews.…`, `pipboot.…`; never a dialogue clip's `<conversation>.<node>`). */
  readonly id: string;
  readonly kind: PipLineKind;
  /** Where the words come from, for the listening list and the tools. */
  readonly source: string;
  /** The line as the game shows it (markup kept). A partial line keeps its placeholder (`{credits}`, `{items}`, `{name}`). */
  readonly text: string;
  /** What the clip says: the shown line without "PIP:" in front, and for a partial line without the sentence holding the value. */
  readonly say: string;
  /** True: a sentence with a value the game cannot know in advance is left unsaid (it stays on screen). */
  readonly partial: boolean;
}

/** Placeholders that can be anything: their sentence is shown but not voiced. */
const OPEN_VALUES = /\{(credits|items|name)\}/;
const SPEAKER_TAG = /^PIP:\s*/;

/** A line's words as compared: plain text (no layout or reference marks), no "PIP:" tag in front, single spaces. */
export function pipKey(text: string): string {
  return plainText(text).replace(SPEAKER_TAG, '').replace(/\s+/g, ' ').trim();
}

/** The shown line minus the sentences holding an open value (and the "PIP:" tag): what a partial clip says. */
export function fixedPart(text: string): string {
  const plain = pipKey(text);
  return plain
    .split(/(?<=[.!?])\s+/)
    .filter((s) => !OPEN_VALUES.test(s))
    .join(' ')
    .trim();
}

/** The hull readings a hull-low bark can show: 1 to 30 (combat-barks.ts: at or under 30%, never 0%). */
export const HULL_LOW_READINGS: readonly number[] = Array.from({ length: 30 }, (_, i) => i + 1);

/** The restart countdowns a system-out bark can show: 1 to the player's outage length in seconds. */
export function countdownReadings(content: Content): readonly number[] {
  return Array.from({ length: content.combat.subsystems.playerSeconds }, (_, i) => i + 1);
}

const slug = (id: string): string => id.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();

/** Every line PIP says outside a conversation, each with its clip id, in a stable order. Identical words share one clip. */
export function pipLines(content: Content): readonly PipLine[] {
  const out: PipLine[] = [];
  const keys = new Set<string>();
  const add = (id: string, kind: PipLineKind, source: string, text: string): void => {
    const key = pipKey(text);
    if (keys.has(key)) return;
    keys.add(key);
    const partial = OPEN_VALUES.test(text);
    out.push({ id, kind, source, text, say: partial ? fixedPart(text) : key, partial });
  };
  /** A coach line: with `{stick}` it is shown as "left" or "right" (the mirrored setting), so both are voiced. */
  const coach = (id: string, kind: PipLineKind, source: string, text: string): void => {
    if (!text.includes(CONTROL_SIDE_PLACEHOLDER)) add(id, kind, source, text);
    else for (const [side, mirrored] of [['left', false], ['right', true]] as const) add(`${id}-${side}`, kind, `${source} (${side})`, withControlSide(text, mirrored));
  };
  // The onboarding steps (coach cards, replays, and the last step's toast).
  for (const s of content.tutorialSteps) {
    const at = `content/tutorial.json steps ${s.id}`;
    coach(`pipcard.step-${slug(s.id)}`, 'tutorial', `${at} text`, s.text);
    if (s.dockedText !== null) coach(`pipcard.step-${slug(s.id)}-docked`, 'tutorial', `${at} dockedText`, s.dockedText);
    if (s.detail !== null) coach(`pipcard.step-${slug(s.id)}-why`, 'tutorial', `${at} detail`, s.detail);
  }
  // The lessons and their "Why?".
  for (const l of content.lessons) {
    const at = `content/tutorial.json lessons ${l.id}`;
    const base = `pipcard.lesson-${slug(l.id.replace(/^lesson\./, ''))}`;
    coach(base, 'lesson', `${at} text`, l.text);
    if (l.detail !== null) coach(`${base}-why`, 'lesson', `${at} detail`, l.detail);
  }
  // The combat barks: a reading with few values is voiced once per value.
  for (const [moment, lines] of Object.entries(PIP_BARKS) as [BarkMoment, (typeof PIP_BARKS)[BarkMoment]][]) {
    lines.forEach((line, i) => {
      const base = `pipbark.${moment}-${i + 1}`;
      const at = `src/application/combat-barks.ts ${line.id}`;
      if (line.text.includes('{hull}')) for (const hull of HULL_LOW_READINGS) add(`${base}-${hull}`, 'bark', `${at} (hull ${hull}%)`, fillBark(line.text, { hull, left: 1 }));
      else if (line.text.includes('{left}')) for (const left of countdownReadings(content)) add(`${base}-${left}`, 'bark', `${at} (${left} s)`, fillBark(line.text, { hull: 1, left }));
      else add(base, 'bark', at, line.text);
    });
  }
  // His news lines (src/application/event-news.ts): the edge of the beacon net and the random encounters.
  add('pipnews.edge-warning', 'news', 'src/application/event-news.ts EDGE_WARNING', EDGE_WARNING);
  EDGE_RECALL.forEach((text, i) => add(`pipnews.edge-recall-${i + 1}`, 'news', `src/application/event-news.ts EDGE_RECALL[${i}]`, text));
  for (const e of content.randomEncounters.encounters.values()) {
    const name = slug(e.id.replace(/^encounter\.random\./, ''));
    add(`pipnews.${name}-announce`, 'news', `content/random-encounters.json ${e.id} announce`, e.announce);
    if (e.done !== null) add(`pipnews.${name}-done`, 'news', `content/random-encounters.json ${e.id} done`, e.done);
  }
  // The end of a tutorial replay (M6-VOICE-PIP-02: the owner confirmed it is his line).
  add('pipnews.tutorial-replay-done', 'news', 'src/application/event-news.ts TUTORIAL_REPLAY_DONE', TUTORIAL_REPLAY_DONE);
  // The third calibration buoy (M7-WORDS-02).
  add('pipnews.calibration-done', 'news', 'src/application/event-news.ts CALIBRATION.text', CALIBRATION.text);
  add('pipnews.hollow-clue', 'news', 'src/application/event-news.ts HOLLOW_CLUE.text', HOLLOW_CLUE.text);
  // Clue M2 at the Foundry (M7-WORLD-03), after Tikk-of-Two's own line.
  add('pipnews.cinder-clue', 'news', 'src/application/event-news.ts CINDER_CLUE.pip', CINDER_CLUE.pip);
  // Clue M3 at the Ninth Hour (M7-WORLD-04).
  add('pipnews.armada-clue', 'news', 'src/application/event-news.ts ARMADA_CLUE.text', ARMADA_CLUE.text);
  // Clue M4 at Ore Crown (M7-WORLD-06): read at the survey camp, or from Banda's copy as the deed is registered.
  add('pipnews.crown-clue', 'news', 'src/application/event-news.ts CROWN_CLUE.camp', CROWN_CLUE.camp);
  add('pipnews.crown-clue-file', 'news', 'src/application/event-news.ts CROWN_CLUE.file', CROWN_CLUE.file);
  // Clue M5 in Pale (M7-WORLD-07): at the First Haul's bins, or (the fallback) as the core tag goes in; and the first made ship kept.
  add('pipnews.pale-clue-bins', 'news', 'src/application/event-news.ts PALE_CLUE.bins', PALE_CLUE.bins);
  add('pipnews.pale-clue-tag', 'news', 'src/application/event-news.ts PALE_CLUE.tag', PALE_CLUE.tag);
  add('pipnews.first-ship-kept', 'news', 'src/application/event-news.ts FIRST_SHIP_KEPT.text', FIRST_SHIP_KEPT.text);
  // Clue M6 in Nacre (M7-WORLD-08): the Glassmother's note (either route) and the Heart's register. Quill's part is text.
  add('pipnews.nacre-glass', 'news', 'src/application/event-news.ts NACRE_CLUE.glass.text', NACRE_CLUE.glass.text);
  add('pipnews.nacre-heart', 'news', 'src/application/event-news.ts NACRE_CLUE.heart.text', NACRE_CLUE.heart.text);
  add('pipnews.relay-log', 'news', 'src/application/event-news.ts RELAY_CLUE.text', RELAY_CLUE.text);
  // Chapter 8 (M8-CAMPAIGN T6b): the Archive's register, the Guardian's second (either route) and clue M8, the Heart's record.
  add('pipnews.archive-register', 'news', 'src/application/event-news.ts ARCHIVE_CLUE.text', ARCHIVE_CLUE.text);
  add('pipnews.heart-guardian', 'news', 'src/application/event-news.ts GUARDIAN_NEWS.text', GUARDIAN_NEWS.text);
  add('pipnews.heart-record', 'news', 'src/application/event-news.ts HEART_CLUE.text', HEART_CLUE.text);
  // The Quor chord field (M7-ALIEN-01): the first node, and the seam under the standing node.
  add('pipnews.chord-first-node', 'news', 'src/application/event-news.ts CHORD_NEWS.firstNode', CHORD_NEWS.firstNode);
  add('pipnews.chord-seam', 'news', 'src/application/event-news.ts CHORD_NEWS.seam', CHORD_NEWS.seam);
  // The endgame (M8-ENDGAME B2): the charter opening and the five mastery goals.
  add('pipnews.charter-open', 'news', 'src/application/event-news.ts PIPNEWS_CHARTER_OPEN.text', PIPNEWS_CHARTER_OPEN.text);
  for (const [goal, line] of Object.entries(PIPNEWS_MASTERY)) add(`pipnews.${goal.replace('.', '-')}`, 'news', `src/application/event-news.ts PIPNEWS_MASTERY['${goal}'].text`, line.text);
  // The Workshop's battle sim (M6-SIM-01): the trial fit, a round's end, the first Hardest round.
  for (const [key, text] of Object.entries(SIM_PIP)) add(`pipnews.sim-${key}`, 'news', `src/application/sim-view.ts SIM_PIP.${key}`, text);
  // The story's last beat and his boot sequence (content/pilot.json; the two choices are the player's words, not his).
  for (const beat of INTRO_BEATS) if (beat.speaker === 'PIP') add('pipboot.hello', 'boot', `src/render/intro-script.ts ${beat.id}`, beat.text);
  const boot = content.pilot.lines;
  add('pipboot.self-check', 'boot', 'content/pilot.json lines.selfCheck', boot.selfCheck);
  add('pipboot.record', 'boot', 'content/pilot.json lines.record', boot.record);
  add('pipboot.name-ask', 'boot', 'content/pilot.json lines.nameAsk', boot.nameAsk);
  add('pipboot.confirm', 'boot', 'content/pilot.json lines.confirm', boot.confirm);
  add('pipboot.answer', 'boot', 'content/pilot.json lines.answer', boot.answer);
  return out;
}

/** Finding a line's clip by its words: exact lines by their words, partial lines by their pattern. */
export interface PipVoiceBook {
  readonly byKey: ReadonlyMap<string, string>;
  readonly patterns: readonly { readonly match: RegExp; readonly id: string }[];
}

export function pipVoiceBook(lines: readonly PipLine[]): PipVoiceBook {
  const byKey = new Map<string, string>();
  const patterns: { match: RegExp; id: string }[] = [];
  for (const l of lines) {
    if (!l.partial) byKey.set(pipKey(l.text), l.id);
    else {
      const parts = pipKey(l.text).split(/\{(?:credits|items|name)\}/g).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      patterns.push({ match: new RegExp(`^${parts.join('.+?')}$`), id: l.id });
    }
  }
  return { byKey, patterns };
}

/** The clip that voices a line PIP says (as shown), or null when it has none. */
export function pipClipFor(book: PipVoiceBook, text: string | null): string | null {
  if (text === null) return null;
  const key = pipKey(text);
  return book.byKey.get(key) ?? book.patterns.find((p) => p.match.test(key))?.id ?? null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Playback rules.

/** A card that has gone stays voiced this long, in case it was only a re-layout (ms). */
export const CARD_GONE_MS = 300;
/** A card line is not said again this soon after it was last started, however often its card comes back (ms). */
export const CARD_REPEAT_MS = 60_000;

export interface PipVoiceMemory {
  /** The clip this controller last asked for, or null. */
  readonly saying: string | null;
  /** What that clip voices: the card on screen (its line or its "Why?"), a bark or a news line. */
  readonly from: 'card' | 'bark' | 'news' | null;
  /** The card line last handled (its card id and clip), or null. */
  readonly card: string | null;
  /** When the shown card disappeared (it may come back within CARD_GONE_MS), or null. */
  readonly cardGoneAt: number | null;
  /** The shown card's "Why?" was open last frame. */
  readonly detailOpen: boolean;
  /** When each card line was last started (ms). */
  readonly said: Readonly<Record<string, number>>;
}

export const NO_PIP_VOICE: PipVoiceMemory = { saying: null, from: null, card: null, cardGoneAt: null, detailOpen: false, said: {} };

/** One frame as the caller sees it. Clip ids, not files; null where the line has no clip. */
export interface PipVoiceFrame {
  readonly now: number;
  /** The player's Voices setting (off: PIP says nothing aloud; the words show as ever). */
  readonly voices: boolean;
  /** Sound can play now (browsers start it on the first touch; it stops in the background). Until then a card line waits. */
  readonly audible: boolean;
  /** PIP's card on screen (or folded to his chip): its id, its line's clip and its "Why?" clip, and whether "Why?" is open. */
  readonly card: { readonly id: string; readonly clip: string | null; readonly detail: string | null; readonly detailOpen: boolean } | null;
  /** A combat bark shown this frame. */
  readonly bark: string | null;
  /** One of PIP's news lines told since the last frame. */
  readonly news: string | null;
  /** A conversation is open: PIP never talks over it. */
  readonly conversation: boolean;
  /** A boss's telegraph banner is up: PIP never talks over it. */
  readonly telegraph: boolean;
  /** Whether the voice channel is still on this clip (asked for or playing). */
  readonly playing: (clip: string) => boolean;
}

export type PipVoiceAction = { readonly kind: 'none' } | { readonly kind: 'say'; readonly clip: string } | { readonly kind: 'stop'; readonly clip: string };

const NONE: PipVoiceAction = { kind: 'none' };

/**
 * One frame of PIP's voice. The rules:
 * - one voice at a time: a new card line, a "Why?" opened or a news line cuts PIP's previous line (the engine has one
 *   voice channel, so starting a clip stops the last), and a new card stops the old card's clip even when its own line
 *   is not said (unvoiced, or said in the last CARD_REPEAT_MS);
 * - a bark never cuts another PIP line: it is said only when PIP is silent, else only shown;
 * - never over a conversation or a boss's telegraph: nothing starts, and PIP's own line stops when one begins (a card
 *   line waits and is said when it ends, if its card is still up; barks and news are moments, dropped);
 * - a card's clip stops when the card goes (put away, done, or nothing to point at) for CARD_GONE_MS, and "Less"
 *   stops the "Why?" clip; a card line is said at most once per CARD_REPEAT_MS however often its card comes back;
 * - with Voices off nothing is asked for; only ever PIP's own clip is stopped (never a conversation's);
 * - before sound can play (no touch yet, the app in the background) a card line waits, like over a conversation.
 */
export function stepPipVoice(memory: PipVoiceMemory, f: PipVoiceFrame): { readonly memory: PipVoiceMemory; readonly action: PipVoiceAction } {
  const ours = memory.saying !== null && f.playing(memory.saying);
  let m: PipVoiceMemory = ours ? memory : { ...memory, saying: null, from: null };
  const stop = (): { memory: PipVoiceMemory; action: PipVoiceAction } => ({ memory: { ...m, saying: null, from: null }, action: m.saying === null ? NONE : { kind: 'stop', clip: m.saying } });
  const cardKey = f.card ? `${f.card.id}|${f.card.clip}` : null;
  if (!f.voices) {
    // Everything on screen now counts as handled, so turning Voices on later does not replay it.
    m = { ...m, card: cardKey, cardGoneAt: null, detailOpen: f.card?.detailOpen ?? false };
    return stop();
  }
  if (f.conversation || f.telegraph || !f.audible) {
    // The card line waits (its card stays unhandled); a "Why?" opened meanwhile counts as seen.
    m = { ...m, cardGoneAt: null, detailOpen: f.card?.detailOpen ?? false };
    return stop();
  }
  let want: { clip: string; from: 'card' | 'bark' | 'news' } | null = null;
  let stopCard = false;
  if (f.card === null) {
    if (m.card !== null) {
      const gone = m.cardGoneAt ?? f.now;
      if (f.now - gone >= CARD_GONE_MS) {
        m = { ...m, card: null, cardGoneAt: null, detailOpen: false };
        stopCard = true;
      } else m = { ...m, cardGoneAt: gone };
    }
  } else if (cardKey !== m.card) {
    // A new card (or its line changed): its line, unless said a moment ago; the old card's clip stops either way.
    m = { ...m, card: cardKey, cardGoneAt: null, detailOpen: f.card.detailOpen };
    const clip = f.card.clip;
    const last = clip === null ? undefined : m.said[clip];
    if (clip !== null && (last === undefined || f.now - last >= CARD_REPEAT_MS)) want = { clip, from: 'card' };
    else stopCard = true;
  } else {
    m = { ...m, cardGoneAt: null };
    if (f.card.detailOpen && !m.detailOpen && f.card.detail !== null) want = { clip: f.card.detail, from: 'card' };
    else if (!f.card.detailOpen && m.detailOpen && m.saying !== null && m.saying === f.card.detail) stopCard = true;
    m = { ...m, detailOpen: f.card.detailOpen };
  }
  // A news line is the newest thing PIP says; a bark only fills a silence.
  if (f.news !== null) want = { clip: f.news, from: 'news' };
  if (want === null && f.bark !== null && m.saying === null) want = { clip: f.bark, from: 'bark' };
  if (want !== null) {
    const said = want.from === 'card' && want.clip === f.card?.clip ? { ...m.said, [want.clip]: f.now } : m.said;
    return { memory: { ...m, saying: want.clip, from: want.from, said }, action: { kind: 'say', clip: want.clip } };
  }
  if (stopCard && m.from === 'card') return stop();
  return { memory: m, action: NONE };
}
