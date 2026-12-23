/**
 * node tools/art/talk-frames.ts [--check] [--sheet <dir>] [--only <portrait base>,...]
 *
 * Speaking-portrait frames (M7-WORLD-SPEAK-01). Applies the hand edits in art/pixellab/talk-frames.json to each
 * frame's base portrait in art/pixellab/clean and writes `<base>.talkN.png` beside it. `--check` writes nothing and
 * exits 1 when a committed frame differs from its edits (or is missing). `--sheet <dir>` also writes review sheets
 * there (`talk-frames@1x.png`, `talk-frames@4x.png`): one row per expression, the still face then its talk frames, on
 * the dialogue panel's navy. `--only portrait.human.kade,portrait.klykk.tikk` limits the sheets to those speakers'
 * rows (M7-WORLD-SPEAK-02); every frame is still written or checked. Offline and deterministic; no generator.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ART_ROOT } from './lib/build.ts';
import { Raster } from './lib/raster.ts';
import { readTalkFrames, renderTalkFrame, talkFrameBase, talkFrameProblems } from './lib/talk-frames.ts';

const check = process.argv.includes('--check');
const sheetAt = process.argv.indexOf('--sheet');
const sheetDir = sheetAt >= 0 ? process.argv[sheetAt + 1] : undefined;
const onlyAt = process.argv.indexOf('--only');
const only = onlyAt >= 0 ? (process.argv[onlyAt + 1] ?? '').split(',').filter((b) => b !== '') : [];
const inSheet = (baseId: string): boolean => only.length === 0 || only.some((b) => baseId.startsWith(`${b}.`));
/** For the review sheet: each base and its frames, in file order. */
const rows = new Map<string, Raster[]>();
const clean = join(ART_ROOT, 'pixellab/clean');
const problems: string[] = [];
const seen = new Set<string>();
for (const def of readTalkFrames(ART_ROOT).frames) {
  if (seen.has(def.id)) problems.push(`${def.id}: listed twice`);
  seen.add(def.id);
  const baseId = talkFrameBase(def.id)!;
  const basePath = join(clean, `${baseId}.png`);
  if (!existsSync(basePath)) {
    problems.push(`${def.id}: no base portrait ${baseId}.png`);
    continue;
  }
  const base = Raster.fromPng(readFileSync(basePath));
  const frame = renderTalkFrame(base, def);
  problems.push(...talkFrameProblems(def.id, frame, base));
  if (inSheet(baseId)) {
    if (!rows.has(baseId)) rows.set(baseId, [base]);
    rows.get(baseId)!.push(frame);
  }
  const out = join(clean, `${def.id}.png`);
  if (check) {
    if (!existsSync(out)) problems.push(`${def.id}: ${def.id}.png is missing (run node tools/art/talk-frames.ts)`);
    else if (Raster.fromPng(readFileSync(out)).hash() !== frame.hash()) problems.push(`${def.id}: ${def.id}.png differs from its edits`);
  } else writeFileSync(out, frame.toPng());
}
if (sheetDir) {
  mkdirSync(sheetDir, { recursive: true });
  const cols = Math.max(...[...rows.values()].map((r) => r.length));
  for (const scale of [1, 4]) {
    const gap = 4 * scale;
    const w = 96 * scale;
    const hgt = 112 * scale;
    const sheet = new Raster(gap + cols * (w + gap), gap + rows.size * (hgt + gap));
    sheet.fill([10, 16, 32, 255]);
    let y = gap;
    for (const r of rows.values()) {
      r.forEach((img, i) => sheet.blit(scale === 1 ? img : img.scaled(scale), gap + i * (w + gap), y));
      y += hgt + gap;
    }
    writeFileSync(join(sheetDir, `talk-frames@${scale}x.png`), sheet.toPng());
  }
  console.log(`review sheets in ${sheetDir}: rows ${[...rows.keys()].join(', ')}; columns still, talk1, talk2`);
}
for (const p of problems) console.error(p);
console.log(`${seen.size} talk frames ${check ? 'checked' : 'written'}${problems.length ? `, ${problems.length} problem(s)` : ''}`);
process.exit(problems.length ? 1 : 0);
