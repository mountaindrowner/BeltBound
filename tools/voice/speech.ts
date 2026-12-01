/**
 * From a dialogue page to what is said aloud (M5-VOICE-03). Pure: no files, no engines. Used by tools/voice/lines.ts
 * (which writes the generated recipes) and by tests/unit/voice.test.ts (which checks every clip says only words its
 * page shows).
 *
 * - The page's plain text (`pagePlainText`: references in capitals, no brackets, line breaks as spaces) is the source.
 * - Stage directions in parentheses ("(Sung, on every Choir beacon.)") are not said; a page that opens with
 *   "(Sung" is sung.
 * - A bracketed `[TRANSLATOR: ...]` or `[LANGUAGE: ...]` part is said by the translator in its own voice.
 * - Klykk mandible words ("Klik!", "Klik-klik!") become clicks when a Klykk says them.
 * - Reading aids that do not change a word on screen: "1,000" is read as 1000, "Cr" after a number as credits, "%" as
 *   percent, "Mk II" as Mark Two; names the dictionaries do not know get their phonemes inline (`[Brrk](/bˈɜɹk/)`,
 *   Kokoro's own convention), from the casting sheet's `pronounce` table.
 */
import { layoutText, pagePlainText } from '../../src/application/text-layout.ts';

export type SpeechPart =
  | { readonly kind: 'say'; readonly who: 'speaker' | 'translator'; readonly text: string; readonly sung: boolean }
  | { readonly kind: 'clicks'; readonly count: number };

const TRANSLATOR = /\[(?:TRANSLATOR|LANGUAGE)\b:?\s*([^\]]*)\]/g;
const CLICK_WORD = /^klik(?:-klik)*$/i;

/** The reading aids: the same text a reader sees, with numbers, units and abbreviations spelled as said. */
export function readAloud(text: string): string {
  return text
    .replace(/…/g, '...')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/(\d)\s*Cr\b/g, '$1 credits')
    .replace(/(\d)\s*%/g, '$1 percent')
    .replace(/\bM[Kk] II\b/g, 'Mark Two')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Upper-case translator text in sentence case (the engine reads it the same; the listening notes read better). */
function sentenceCase(text: string): string {
  return text.toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
}

/** A page's spoken parts, in order. `clicks`: the speaker clicks (a Klykk) rather than saying "Klik". */
export function speechParts(pageText: string, clicks: boolean): SpeechPart[] {
  let text = pageText;
  const sung = /^\s*\(Sung\b/i.test(text);
  text = text.replace(/\([^)]*\)/g, ' ');
  const parts: SpeechPart[] = [];
  const say = (who: 'speaker' | 'translator', raw: string): void => {
    const t = readAloud(raw);
    if (!/[A-Za-z0-9]/.test(t)) return;
    const last = parts.at(-1);
    if (last?.kind === 'say' && last.who === who) parts[parts.length - 1] = { ...last, text: `${last.text} ${t}` };
    else parts.push({ kind: 'say', who, text: t, sung: sung && who === 'speaker' });
  };
  const speaker = (raw: string): void => {
    if (!clicks) return say('speaker', raw);
    // A Klykk's "Klik!" is a click, not a word: split the speech around each click word.
    let buf = '';
    for (const token of raw.split(/(\s+)/)) {
      const bare = token.replace(/[!?.,;:]+$/, '');
      if (CLICK_WORD.test(bare)) {
        say('speaker', buf);
        buf = '';
        const count = bare.split('-').length;
        const last = parts.at(-1);
        if (last?.kind === 'clicks') parts[parts.length - 1] = { kind: 'clicks', count: Math.min(8, last.count + count) };
        else parts.push({ kind: 'clicks', count });
      } else buf += token;
    }
    say('speaker', buf);
  };
  let at = 0;
  for (const m of text.matchAll(TRANSLATOR)) {
    speaker(text.slice(at, m.index));
    say('translator', sentenceCase(m[1]!));
    at = m.index + m[0].length;
  }
  speaker(text.slice(at));
  return parts;
}

/** Each page of a node's text as plain text (what the box shows, one page at a time). */
export function pageTexts(text: string): string[] {
  return layoutText(text).map(pagePlainText);
}

/** Inline phonemes for names the dictionaries do not know (whole words, possessives too). */
export function withPronunciations(text: string, table: Readonly<Record<string, string>>): string {
  let out = text;
  for (const [word, phon] of Object.entries(table).sort(([a], [b]) => b.length - a.length)) {
    const esc = word.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
    out = out.replace(new RegExp(`(?<![\\w\\[-])(${esc})('s)?(?![\\w-])`, 'gi'), (_, w: string, poss: string | undefined) => `[${w}${poss ?? ''}](/${phon}${poss ? (/[ptkfθ]$/.test(phon) ? 's' : 'z') : ''}/)`);
  }
  return out;
}
