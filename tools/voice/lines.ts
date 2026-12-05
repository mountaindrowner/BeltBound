/**
 * node tools/voice/lines.ts [--check]
 *
 * Voices every dialogue line (M5-VOICE-03): for each node of each conversation in content/dialogues, one clip per page,
 * spoken by the node's speaker as cast in audio/voice/cast.json. Writes
 * - audio/voice/lines/<conversation>.json: the recipe of every clip (validated by tools/voice/recipes.ts like the
 *   hand-written lines in audio/voice/recipes.json, which win: a clip id written there is never generated);
 * - each node's `voice` field in content/dialogues/*.json: its clip id, or one id per page (`.p2`, `.p3`...), edited in
 *   place so the files keep their layout.
 * Then render the clips with node tools/voice/render.ts. `--check` writes nothing and fails if anything would change.
 * An authoring tool: it reads and writes files only, starts no engine, and never runs in the checks or the build.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readCast, speakerPronounce, type Cast } from './cast.ts';
import { LINES_DIR, readProfiles, readRecipes, type Profiles, type Segment, type VoiceLine } from './recipes.ts';
import { pageTexts, speechParts, withPronunciations } from './speech.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const DIALOGUES = join(ROOT, 'content/dialogues');

interface RawNode {
  speaker: string;
  text: string;
  voice?: string | string[] | null;
}
interface RawDialogue {
  id: string;
  nodes: Record<string, RawNode>;
}

/** `dialogue.brrk.first-contact` → `brrk-first-contact` (the clip id's first part). */
export function conversationSlug(dialogueId: string): string {
  return dialogueId.replace(/^dialogue\./, '').replace(/\./g, '-');
}

/** A node's clip ids: one for a one-page line, else one per page. */
export function clipIds(slug: string, node: string, pages: number): string[] {
  return Array.from({ length: pages }, (_, i) => (i === 0 ? `${slug}.${node}` : `${slug}.${node}.p${i + 1}`));
}

/** The segments of one page as the speaker says it (translator parts in the translator's own voice). */
export function pageSegments(pageText: string, speaker: Cast['speakers'][string], cast: Cast, profiles: Profiles): Segment[] {
  const clicks = profiles.profiles[speaker.profile]!.clicks !== null;
  return speechParts(pageText, clicks).map((p): Segment => {
    if (p.kind === 'clicks') return { clicks: p.count };
    // The translator's parts in the sheet-wide pronunciations; the speaker's own words with theirs too (M6-VOICE-PIP-02).
    if (p.who === 'translator') return { engine: 'kokoro', say: withPronunciations(p.text, cast.pronounce), profile: 'translator', preset: 'system' };
    const say = withPronunciations(p.text, speakerPronounce(cast, speaker));
    return p.sung ? { engine: 'kokoro', say, sung: true } : { engine: 'kokoro', say };
  });
}

/** Write `voice` into one node of a dialogue file's text, keeping the file's own layout. */
export function setVoice(text: string, nodeId: string, value: string | string[]): string {
  const nodesAt = text.indexOf('"nodes"');
  const key = new RegExp(`"${nodeId.replace(/-/g, '\\-')}"\\s*:\\s*\\{`, 'g');
  key.lastIndex = nodesAt;
  const m = key.exec(text);
  if (!m) throw new Error(`node ${nodeId} not found`);
  const start = m.index + m[0].length;
  // The node's own span: up to its matching brace.
  let depth = 1;
  let end = start;
  let inString = false;
  for (; end < text.length && depth > 0; end++) {
    const c = text[end]!;
    if (inString) {
      if (c === '\\') end++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') depth--;
  }
  const body = text.slice(start, end);
  const json = Array.isArray(value) ? `[${value.map((v) => JSON.stringify(v)).join(', ')}]` : JSON.stringify(value);
  const existing = /"voice"\s*:\s*(null|"[^"]*"|\[[^\]]*\])/.exec(body);
  if (existing) return text.slice(0, start) + body.replace(existing[0], `"voice": ${json}`) + text.slice(end);
  const speakerAt = body.indexOf('"speaker"');
  if (speakerAt < 0) throw new Error(`node ${nodeId} has no speaker`);
  const lineStart = body.lastIndexOf('\n', speakerAt) + 1;
  const indent = body.slice(lineStart, speakerAt);
  const insert = /^\s*$/.test(indent) ? `"voice": ${json},\n${indent}` : `"voice": ${json}, `;
  return text.slice(0, start) + body.slice(0, speakerAt) + insert + body.slice(speakerAt) + text.slice(end);
}

{
  const check = process.argv.includes('--check');
  const profiles = readProfiles();
  const own = readRecipes(undefined, profiles, null);
  const cast = readCast(profiles, own);
  const handWritten = new Map(own.lines.map((l) => [l.id, l]));
  if (!check) mkdirSync(LINES_DIR, { recursive: true });
  const changed: string[] = [];
  const wanted = new Set<string>();
  const slugs = new Map<string, string>();
  for (const f of readdirSync(DIALOGUES).filter((x) => x.endsWith('.json')).sort()) {
    const path = join(DIALOGUES, f);
    const before = readFileSync(path, 'utf8');
    const d = JSON.parse(before) as RawDialogue;
    const slug = conversationSlug(d.id);
    if (slugs.has(slug)) throw new Error(`${d.id} and ${slugs.get(slug)} share the clip prefix ${slug}`);
    slugs.set(slug, d.id);
    const lines: VoiceLine[] = [];
    let text = before;
    for (const [nodeId, node] of Object.entries(d.nodes)) {
      const speaker = cast.speakers[node.speaker];
      if (!speaker) throw new Error(`${d.id}/${nodeId}: speaker "${node.speaker}" is not cast in audio/voice/cast.json`);
      const pages = pageTexts(node.text);
      const ids = clipIds(slug, nodeId, pages.length);
      pages.forEach((page, i) => {
        const id = ids[i]!;
        if (handWritten.has(id)) return;
        const segments = pageSegments(page, speaker, cast, profiles);
        if (segments.length === 0) throw new Error(`${id}: nothing to say on page ${i + 1}`);
        if (segments.length > 10) throw new Error(`${id}: ${segments.length} segments (at most 10)`);
        lines.push({ id, dialogue: d.id, node: nodeId, ...(pages.length > 1 ? { page: i + 1 } : {}), speaker: speaker.id, preset: speaker.preset, species: speaker.profile, subtitle: 'exact', ...(cast.reseed[id] ? { seed: cast.reseed[id] } : {}), segments });
      });
      text = setVoice(text, nodeId, ids.length === 1 ? ids[0]! : ids);
    }
    // The edit must change nothing but the voice fields.
    const after = JSON.parse(text) as RawDialogue;
    for (const [nodeId, node] of Object.entries(after.nodes)) {
      const strip = (n: RawNode): string => JSON.stringify({ ...n, voice: undefined });
      if (strip(node) !== strip(d.nodes[nodeId]!)) throw new Error(`${f}/${nodeId}: the voice edit touched something else`);
    }
    if (text !== before) {
      changed.push(`content/dialogues/${f}`);
      if (!check) writeFileSync(path, text);
    }
    const out = join(LINES_DIR, `${slug}.json`);
    wanted.add(`${slug}.json`);
    const note = `Generated by node tools/voice/lines.ts from content/dialogues/${f} and audio/voice/cast.json (M5-VOICE-03): one clip per page, in the speaker's cast voice. Do not edit by hand; edit the content or the cast and run it again.`;
    const json = `{\n  "note": ${JSON.stringify(note)},\n  "dialogue": ${JSON.stringify(d.id)},\n  "lines": [${lines.map((l) => `\n    ${JSON.stringify(l)}`).join(',')}\n  ]\n}\n`;
    if (!existsSync(out) || readFileSync(out, 'utf8') !== json) {
      changed.push(`audio/voice/lines/${slug}.json`);
      if (!check) writeFileSync(out, json);
    }
  }
  if (existsSync(LINES_DIR)) for (const f of readdirSync(LINES_DIR)) if (!wanted.has(f)) changed.push(`audio/voice/lines/${f} (stale: no such conversation)`);
  // Everything still reads back (ids unique, speakers cast, presets and profiles known).
  if (!check) readRecipes(undefined, profiles, LINES_DIR, new Set(Object.values(cast.speakers).map((s) => s.id)));
  console.log(changed.length === 0 ? 'voice lines: up to date' : `${check ? 'would change' : 'changed'}:\n  ${changed.join('\n  ')}`);
  if (check && changed.length > 0) process.exitCode = 1;
}
