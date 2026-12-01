import { describe, expect, it } from 'vitest';
import { selectSectorMap } from '../../src/application/navigation.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { boxesOverlap, LABEL_MAX_CHARS, layoutLabels, sectorLabels, shortLabel, type LabelBox, type LabelRequest } from '../../src/ui/map-labels.ts';

/** The chart's monospace face at 10 px: 6 px a character; 12 px a line. */
const measure = (t: string): number => t.length * 6;
const LINE = 12;
const req = (id: string, text: string, x: number, y: number, priority: number): LabelRequest => ({ id, text, x, y, priority, half: 5 });
const mark = (x: number, y: number): LabelBox => ({ left: x - 6, top: y - 6, right: x + 6, bottom: y + 6 });

function expectApart(placed: readonly { id: string; box: LabelBox }[]): void {
  for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) expect(boxesOverlap(placed[i]!.box, placed[j]!.box), `${placed[i]!.id} over ${placed[j]!.id}`).toBe(false);
}

describe('sector chart labels (M4-21)', () => {
  it('shortens long lines at a word, with an ellipsis; short ones stay whole', () => {
    expect(shortLabel('Crown Watch')).toBe('Crown Watch');
    expect(shortLabel('  Crown   Watch ')).toBe('Crown Watch');
    expect(shortLabel('Deliver 40 nickel to Oriel Banda: the first work logged on the Crown')).toBe('Deliver 40 nickel to…');
    expect(shortLabel("Recover the old survey camp's work log, west of the rock")).toBe('Recover the old survey…');
    expect(shortLabel('Trusted (25+) with the Union or Helix: ask Banda or Rook to sign over')).toBe('Trusted (25+) with the…');
    expect(shortLabel('x'.repeat(40))).toBe(`${'x'.repeat(LABEL_MAX_CHARS - 1)}…`);
    for (const t of ['a b c d e f g h i j k l m n o p q r s t u v w x y z', 'Bring the count to Zekk-of-Nine and swear to the ruling']) expect(shortLabel(t).length).toBeLessThanOrEqual(LABEL_MAX_CHARS);
  });

  it('labels on one point or one row never overlap each other or any mark, and stay inside the chart', () => {
    // Two objective lines on one contact, a third at the same height just left of it, a station just above.
    const requests = [req('a', 'Deliver 40 nickel to Oriel Banda: the first work', 220, 150, 2), req('b', 'Trusted (25+) with the Union or Helix', 220, 150, 2), req('c', 'Recover the old survey camp', 180, 150, 2), req('st', 'Crown Watch', 210, 138, 1), req('g', 'Helix Gate', 445, 150, 3)];
    const marks = requests.map((r) => mark(r.x, r.y));
    const placed = layoutLabels(requests, measure, LINE, 456, 284, marks);
    expect(placed.map((p) => p.id).sort()).toEqual(['a', 'b', 'c', 'g', 'st']);
    expectApart(placed);
    for (const p of placed) {
      for (const m of marks) expect(boxesOverlap(p.box, m), `${p.id} on a mark`).toBe(false);
      expect(p.box.left).toBeGreaterThanOrEqual(0);
      expect(p.box.right).toBeLessThanOrEqual(456);
    }
    // The gate at the right edge turns its label to the left of its mark instead of clamping it over the others.
    expect(placed.find((p) => p.id === 'g')!.box.right).toBeLessThanOrEqual(445 - 6);
    // The station comes first and keeps the spot right of its mark.
    expect(placed.find((p) => p.id === 'st')).toMatchObject({ x: 210 + 5 + 3, y: 138 });
  });

  it('a label with no free spot is left off, lowest priority first; ties keep the order given', () => {
    // Eight labels on one point in a chart with room for six (three lines, either side).
    const requests = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => req(`p${i}`, `Place ${i}`, 60, 18, i < 4 ? 2 : 1));
    const placed = layoutLabels(requests, measure, LINE, 120, 36);
    expect(placed.map((p) => p.id)).toEqual(['p4', 'p5', 'p6', 'p7', 'p0', 'p1']);
    expectApart(placed);
    // Same input, same layout.
    expect(layoutLabels(requests, measure, LINE, 120, 36)).toEqual(placed);
  });

  it('a field name sits centred above its ring, a line higher when that is taken', () => {
    const field = { id: 'f', text: 'Union Cut', x: 200, y: 100, priority: 6, half: 0, above: 30 };
    expect(layoutLabels([field], measure, LINE, 456, 284)).toEqual([{ id: 'f', text: 'Union Cut', x: 173, y: 70, box: { left: 172, top: 64, right: 228, bottom: 76 } }]);
    const [first, second] = layoutLabels([req('gate', 'Gate', 170, 70, 1), field], measure, LINE, 456, 284);
    expect(first!.id).toBe('gate');
    expect(second).toMatchObject({ id: 'f', y: 58 });
  });

  it('Ore Crown in 4.1: the pinned job\'s lines at Zekk and at Banda no longer print over each other', () => {
    // The deed stage of 4.1 pinned, both claims heard, every route still open (as the chapter 4 play-through saw it).
    const content = bundledContent();
    const M = 'mission.ch4.ore-crown-dispute';
    const skipped = applyCommand(content, createNewGame(content), { type: 'SkipTutorial', id: 'labels.0' });
    if (!skipped.ok) throw new Error(skipped.detail);
    let s: GameState = skipped.value.state;
    const flags = { ...s.flags, 'unlock.kepler': true as const, 'crown.union-heard': true as const, 'crown.helix-heard': true as const, 'crown.routes': true as const, 'kepler.arbiter': true as const, 'kepler.claims-officer': true as const, 'kepler.surveyor': true as const };
    s = { ...s, flags, missions: { ...s.missions, active: { [M]: { stage: 1, counts: {}, done: [], missed: [], startedTick: s.tick } }, pinned: M } };
    s = enterSector(content, s, 'sector.kepler.ore-crown', 0, 600, 0, []);
    const view = selectSectorMap(content, s);
    // The map panel's chart at 844×390 is 455×284 CSS px; drawSector's transform (10 px pad, 4 px marks).
    const [w, h] = [455, 284];
    const scale = Math.min((w - 20) / (view.halfWidth * 2), (h - 20) / (view.halfHeight * 2));
    const tx = (x: number): number => Math.round(w / 2 + x * scale);
    const ty = (y: number): number => Math.round(h / 2 + y * scale);
    const { requests, marks } = sectorLabels(view, { tx, ty, scale, iconSize: 4, selected: null });
    const zekk = requests.find((r) => r.text.startsWith('Bring the three counts to Zekk'))!;
    const camp = requests.find((r) => r.text.startsWith('Recover the old survey camp'))!;
    const banda = requests.filter((r) => r.text.startsWith('Deliver 40 nickel') || r.text.startsWith('Ask Banda or Rook'));
    expect(zekk.y).toBe(camp.y);
    expect(banda).toHaveLength(2);
    expect(banda[0]!.y).toBe(banda[1]!.y);
    // The old chart printed every label at its point + 8 px, clamped to the right edge: these overlapped.
    const old = requests.filter((r) => r.above === undefined).map((r) => {
      const width = measure(r.text);
      const x = Math.min(w - width - 2, Math.max(2, r.x + 8));
      return { id: r.id, box: { left: x, top: r.y - LINE / 2, right: x + width, bottom: r.y + LINE / 2 } };
    });
    const oldOf = (id: string) => old.find((o) => o.id === id)!.box;
    expect(boxesOverlap(oldOf(zekk.id), oldOf(camp.id))).toBe(true);
    expect(boxesOverlap(oldOf(banda[0]!.id), oldOf(banda[1]!.id))).toBe(true);
    // Now: every objective line, the station, the claim and both gates are on the chart, apart and off every mark.
    const placed = layoutLabels(requests, measure, LINE, w, h, marks);
    expectApart(placed);
    for (const p of placed) {
      for (const m of marks) expect(boxesOverlap(p.box, m), `${p.id} on a mark`).toBe(false);
      expect(p.box.left).toBeGreaterThanOrEqual(0);
      expect(p.box.right).toBeLessThanOrEqual(w);
      expect(p.text.length).toBeLessThanOrEqual(LABEL_MAX_CHARS);
    }
    const ids = placed.map((p) => p.id);
    for (const r of requests.filter((x) => x.above === undefined)) expect(ids, r.text).toContain(r.id);
    // The list beside the chart keeps every place, whole.
    expect(view.places.map((p) => p.name)).toEqual(expect.arrayContaining([zekk.text, camp.text, banda[0]!.text, banda[1]!.text]));
  });
});
