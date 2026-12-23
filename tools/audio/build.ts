/**
 * The offline audio step of `npm run art:compile` (M5-AUDIO-01): checks the cleaned sample files that
 * content/audio.json names against audio/pixellab/clean/index.json (present, hash unchanged, loop points
 * matching, a provenance record each) and lists them for copying into public/assets/audio/. Deterministic;
 * it never calls PixelLab or any other service, and needs no ffmpeg.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseManifest } from '../../src/audio/manifest.ts';
import { themeTakes } from '../../src/audio/samples.ts';
import type { CleanEntry } from './clean.ts';

export const AUDIO_ROOT = resolve(import.meta.dirname, '../../audio');
const CONTENT = resolve(import.meta.dirname, '../../content/audio.json');
const DIALOGUES = resolve(import.meta.dirname, '../../content/dialogues');
/** One batch record covers the voice clips (M5-VOICE-03: every line; M5-VOICE-01 and -02 are kept as history): it names every clip id it covers. */
export const VOICE_PROVENANCE = 'voice.m5-voice-03.md';

/** An entry of audio/voice/clean/index.json (written by tools/voice/render.ts). */
export interface VoiceIndexEntry {
  readonly id: string;
  readonly file: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly seconds: number;
  readonly lufs: number | null;
  readonly truePeakDb: number;
}

export function readVoiceIndex(): readonly VoiceIndexEntry[] {
  const path = join(AUDIO_ROOT, 'voice/clean/index.json');
  if (!existsSync(path)) return [];
  return (JSON.parse(readFileSync(path, 'utf8')) as { entries: VoiceIndexEntry[] }).entries;
}

/** Every voice id a dialogue node names, with where (read from the content files, not the bundle). */
export function contentVoices(): ReadonlyMap<string, string> {
  const out = new Map<string, string>();
  for (const f of readdirSync(DIALOGUES).filter((x) => x.endsWith('.json')).sort()) {
    const d = JSON.parse(readFileSync(join(DIALOGUES, f), 'utf8')) as { id: string; nodes: Record<string, { voice?: string | string[] | null }> };
    for (const [node, n] of Object.entries(d.nodes)) {
      // One clip, or one per page (M5-VOICE-03).
      const clips = typeof n.voice === 'string' ? [n.voice] : Array.isArray(n.voice) ? n.voice : [];
      clips.forEach((clip, i) => out.set(clip, clips.length > 1 ? `${d.id}/${node} page ${i + 1}` : `${d.id}/${node}`));
    }
  }
  return out;
}

/**
 * Every clip of PIP's lines outside conversations (M6-VOICE-PIP-01), with where the words come from: read from
 * audio/voice/pip/lines.json (written by tools/voice/pip-lines.ts from src/application/pip-voice.ts; a unit test keeps
 * the two equal). The game finds these clips by the line's words, so no content file names them.
 */
export function pipVoices(): ReadonlyMap<string, string> {
  const path = join(AUDIO_ROOT, 'voice/pip/lines.json');
  if (!existsSync(path)) return new Map();
  const file = JSON.parse(readFileSync(path, 'utf8')) as { lines: { id: string; source: string }[] };
  return new Map(file.lines.map((l) => [l.id, `PIP: ${l.source}`]));
}

/**
 * Every clip of the final scene (M8-CAMPAIGN T6b: Mara's retrospective, PIP over the first rock), with where the words
 * come from: read from audio/voice/finale/lines.json (written by tools/voice/finale-lines.ts from content/finale.json; a
 * unit test keeps the two equal). The scene plays them by the ids content/finale.json names.
 */
export function finaleVoices(): ReadonlyMap<string, string> {
  const path = join(AUDIO_ROOT, 'voice/finale/lines.json');
  if (!existsSync(path)) return new Map();
  const file = JSON.parse(readFileSync(path, 'utf8')) as { lines: { id: string; source: string }[] };
  return new Map(file.lines.map((l) => [l.id, `finale: ${l.source}`]));
}

export interface AudioBuild {
  /** Published path under public/assets/ → source file. */
  readonly files: ReadonlyMap<string, string>;
  /** public/assets/audio/index.json: what shipped, with hashes and approval state. */
  readonly index: { readonly note: string; readonly files: readonly { readonly file: string; readonly id: string; readonly bytes: number; readonly sha256: string; readonly seconds: number; readonly approval: string }[] };
  readonly errors: readonly string[];
}

export function readCleanIndex(): readonly CleanEntry[] {
  const path = join(AUDIO_ROOT, 'pixellab/clean/index.json');
  if (!existsSync(path)) return [];
  return (JSON.parse(readFileSync(path, 'utf8')) as { entries: CleanEntry[] }).entries;
}

/** The approval line of an audio asset's provenance record (audio/provenance/<id>.md), or null when there is none. */
export function audioProvenance(id: string): { approval: string; tool: string } | null {
  const path = join(AUDIO_ROOT, 'provenance', `${id}.md`);
  if (!existsSync(path)) return null;
  const text = readFileSync(path, 'utf8');
  const approval = /^- Approval: (candidate|approved)\b/m.exec(text)?.[1];
  const tool = /^- Tool: (.+)$/m.exec(text)?.[1];
  return approval && tool ? { approval, tool } : null;
}

export function buildAudio(): AudioBuild {
  const errors: string[] = [];
  const manifest = parseManifest(JSON.parse(readFileSync(CONTENT, 'utf8')));
  const index = new Map(readCleanIndex().map((e) => [e.file, e]));
  const wanted = new Map<string, { loopStart?: number; loopEnd?: number; where: string }>();
  for (const c of manifest.cues) if (c.sample) wanted.set(c.sample.file, { where: c.id });
  for (const l of manifest.loops) if (l.sample) wanted.set(l.sample.file, { ...l.sample, where: l.id });
  for (const t of manifest.music) for (const [take, s] of themeTakes(t)) wanted.set(s.file, { ...s, where: `${t.id} ${take}` });
  const files = new Map<string, string>();
  const shipped: AudioBuild['index']['files'][number][] = [];
  for (const [file, use] of [...wanted].sort(([a], [b]) => a.localeCompare(b))) {
    const entry = index.get(file);
    if (!entry) {
      errors.push(`${use.where}: sample ${file} is not in audio/pixellab/clean/index.json (run node tools/audio/clean.ts)`);
      continue;
    }
    const source = join(AUDIO_ROOT, 'pixellab/clean', file);
    if (!existsSync(source)) {
      errors.push(`${use.where}: audio/pixellab/clean/${file} is missing`);
      continue;
    }
    const sha = createHash('sha256').update(readFileSync(source)).digest('hex');
    if (sha !== entry.sha256) errors.push(`audio/pixellab/clean/${file}: hash differs from its index entry (re-run node tools/audio/clean.ts and review it)`);
    if (use.loopStart !== undefined && (entry.loopStart === undefined || Math.abs(entry.loopStart - use.loopStart) > 0.001 || Math.abs((entry.loopEnd ?? 0) - (use.loopEnd ?? 0)) > 0.001)) {
      errors.push(`${use.where}: loop points ${use.loopStart}..${use.loopEnd} do not match the cleaned file's ${entry.loopStart}..${entry.loopEnd}`);
    }
    const provenance = audioProvenance(entry.id);
    if (!provenance) errors.push(`${entry.id}: no provenance record audio/provenance/${entry.id}.md with "- Tool:" and "- Approval:" lines`);
    files.set(`audio/${file}`, source);
    shipped.push({ file, id: entry.id, bytes: entry.bytes, sha256: entry.sha256, seconds: entry.seconds, approval: provenance?.approval ?? 'candidate' });
  }
  // Translator voices: every clip a dialogue line names, rendered offline (tools/voice/render.ts), checked and copied;
  // PIP's lines outside conversations (M6-VOICE-PIP-01); and the final scene's lines (M8-CAMPAIGN T6b).
  const voices = new Map(readVoiceIndex().map((e) => [e.id, e]));
  const batch = join(AUDIO_ROOT, 'provenance', VOICE_PROVENANCE);
  const batchText = existsSync(batch) ? readFileSync(batch, 'utf8') : '';
  const batchApproval = /^- Approval: (candidate|approved)\b/m.exec(batchText)?.[1] ?? 'candidate';
  for (const [voice, where] of [...contentVoices(), ...pipVoices(), ...finaleVoices()].sort(([a], [b]) => a.localeCompare(b))) {
    const entry = voices.get(voice);
    if (!entry) {
      errors.push(`${where}: voice ${voice} is not in audio/voice/clean/index.json (render it with node tools/voice/render.ts)`);
      continue;
    }
    const source = join(AUDIO_ROOT, 'voice/clean', entry.file);
    if (!existsSync(source)) {
      errors.push(`${where}: audio/voice/clean/${entry.file} is missing`);
      continue;
    }
    const sha = createHash('sha256').update(readFileSync(source)).digest('hex');
    if (sha !== entry.sha256) errors.push(`audio/voice/clean/${entry.file}: hash differs from its index entry (re-render it and listen again)`);
    if (!batchText.includes(`\`${voice}\``)) errors.push(`${voice}: not covered by audio/provenance/${VOICE_PROVENANCE}`);
    files.set(`audio/voice/${entry.file}`, source);
    shipped.push({ file: `voice/${entry.file}`, id: voice, bytes: entry.bytes, sha256: entry.sha256, seconds: entry.seconds, approval: batchApproval });
  }
  return { files, index: { note: 'Generated by npm run art:compile from audio/pixellab/clean (PixelLab batch M5-AUDIO-01) and audio/voice/clean (translator voices, M5-VOICE-02: Kokoro-82M voice blends and eSpeak NG with the species voice chain, synthetic). Candidate audio unless approved in docs/production/ART_REVIEW.md.', files: shipped }, errors };
}
