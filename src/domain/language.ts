import type { Content, FluencyRank, LanguageDef, Lesson, StationDef } from './content-types.ts';
import type { GameEvent, GameState } from './state.ts';

/**
 * Learnable languages (masterplan v1.1 §4, v2 §12.2). Knowledge is a set of
 * phrase-group ids per language; learning is idempotent, so no source can be
 * farmed. Fluency comes from how many groups you know (0 unfamiliar, 3
 * conversational, 7 fluent, 12 specialist). Every line in a learnable language
 * carries a separately authored translation for each rank, shown immediately:
 * nobody has to reread gibberish. Fluency only adds: favour clauses on the
 * owners' jobs, and better translations. Nothing required is ever gated.
 */

export type LearnSource = 'dialogue' | 'phrasebook' | 'chatter' | 'salvage' | 'deep-scan' | 'contract';

export function knownPhrases(state: GameState, language: string): readonly string[] {
  return state.lexicon[language] ?? [];
}

export function fluencyOf(content: Content, state: GameState, language: string): FluencyRank {
  const lang = content.languages.get(language);
  if (!lang || lang.known) return 'specialist';
  const n = knownPhrases(state, language).length;
  let rank: FluencyRank = 'unfamiliar';
  for (const r of content.fluency) if (n >= r.phrases) rank = r.id;
  return rank;
}

export function fluencyName(content: Content, rank: FluencyRank): string {
  return content.fluency.find((r) => r.id === rank)!.name;
}

/** Learn a phrase group; a no-op if already known. Emits PhraseLearned and, on reaching a new rank, FluencyReached. */
export function learnPhrase(content: Content, state: GameState, lesson: Lesson, source: LearnSource, events: GameEvent[]): GameState {
  const lang = content.languages.get(lesson.language);
  if (!lang || !lang.phrases.some((p) => p.id === lesson.phrase)) return state;
  const known = knownPhrases(state, lesson.language);
  if (known.includes(lesson.phrase)) return state;
  const before = fluencyOf(content, state, lesson.language);
  const next: GameState = { ...state, lexicon: { ...state.lexicon, [lesson.language]: [...known, lesson.phrase] } };
  events.push({ type: 'PhraseLearned', language: lesson.language, phrase: lesson.phrase, source, known: known.length + 1 });
  const after = fluencyOf(content, next, lesson.language);
  if (after !== before) events.push({ type: 'FluencyReached', language: lesson.language, rank: after });
  return next;
}

export interface Translation {
  readonly language: LanguageDef;
  readonly tokens: readonly { readonly glyphs: string; readonly known: boolean; readonly meaning: string | null }[];
  readonly rank: FluencyRank;
  readonly text: string;
}

/** The glyph tokens of an utterance, which of them you know, and the translation your rank allows. */
export function translate(content: Content, state: GameState, utteranceId: string): Translation {
  const u = content.utterances.get(utteranceId)!;
  const language = content.languages.get(u.language)!;
  const known = new Set(knownPhrases(state, u.language));
  const rank = fluencyOf(content, state, u.language);
  const tokens = u.tokens.map((glyphs) => {
    const p = language.phrases.find((x) => x.glyphs === glyphs)!;
    return { glyphs, known: known.has(p.id), meaning: known.has(p.id) ? p.meaning : null };
  });
  return { language, tokens, rank, text: u.text[rank] };
}

/** Favour clauses on a station's jobs, readable only in its owners' language: extra pay in permille. */
export function clauseBonusPermille(content: Content, state: GameState, station: StationDef): number {
  if (station.language === null) return 0;
  return { unfamiliar: 0, conversational: 50, fluent: 100, specialist: 150 }[fluencyOf(content, state, station.language)];
}
