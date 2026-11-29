import type { Place, SectorMapView } from '../application/navigation.ts';

/**
 * Sector chart labels laid out without overlap (M4-21). Pure geometry in canvas CSS pixels: the chart says what it
 * wants labelled and where, this decides where each label goes, shortens long ones, and leaves off a label that has
 * no free spot (the list beside the chart names every place, so nothing is lost).
 */

export interface LabelBox {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface LabelRequest {
  readonly id: string;
  readonly text: string;
  /** The place's point on the chart. */
  readonly x: number;
  readonly y: number;
  /** Lower is placed first and keeps the best spot; ties keep the order given. */
  readonly priority: number;
  /** Half the size of the place's own mark: labels sit beside it, never on it. 0 for a mark-less place. */
  readonly half: number;
  /** A field's name sits centred this far above its point (its ring) instead of beside a mark. */
  readonly above?: number;
}

export interface PlacedLabel {
  readonly id: string;
  readonly text: string;
  /** Left edge and the middle of the line (the chart draws with textBaseline "middle"). */
  readonly x: number;
  readonly y: number;
  readonly box: LabelBox;
}

/** Labels longer than this are cut at a word and end in an ellipsis; the list beside the chart has the whole line. */
export const LABEL_MAX_CHARS = 26;

export function shortLabel(text: string, max = LABEL_MAX_CHARS): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  // Cut at a word unless that throws away most of the line; drop trailing punctuation before the ellipsis.
  const head = (space >= max / 2 ? cut.slice(0, space) : cut).replace(/[\s,.:;·(—-]+$/, '');
  return `${head}…`;
}

export const boxesOverlap = (a: LabelBox, b: LabelBox): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/**
 * Lay labels out in priority order. Each tries, in turn: right of its mark, left of it, a line above and a line below
 * on each side, then centred above and below the mark (a field: above its ring, a line higher, then below). The first
 * spot inside the chart that touches no label already placed and no mark (`marks`: every drawn place, the label's
 * own included) wins. A label with no free spot is left off.
 */
export function layoutLabels(requests: readonly LabelRequest[], measure: (text: string) => number, lineHeight: number, width: number, height: number, marks: readonly LabelBox[] = [], gap = 3): PlacedLabel[] {
  const order = requests.map((r, i) => ({ r, i })).sort((a, b) => a.r.priority - b.r.priority || a.i - b.i);
  const placed: PlacedLabel[] = [];
  const half = lineHeight / 2;
  for (const { r } of order) {
    const text = shortLabel(r.text);
    const w = Math.ceil(measure(text));
    const right = r.x + r.half + gap;
    const left = r.x - r.half - gap - w;
    const centred = r.x - w / 2;
    const spots: readonly (readonly [number, number])[] =
      r.above !== undefined
        ? [[centred, r.y - r.above], [centred, r.y - r.above - lineHeight], [centred, r.y + r.above]]
        : [
            [right, r.y],
            [left, r.y],
            [right, r.y - lineHeight],
            [right, r.y + lineHeight],
            [left, r.y - lineHeight],
            [left, r.y + lineHeight],
            [centred, r.y - r.half - gap - half],
            [centred, r.y + r.half + gap + half],
          ];
    for (const [sx, sy] of spots) {
      const x = Math.round(sx);
      const y = Math.round(sy);
      const box: LabelBox = { left: x - 1, top: y - half, right: x + w + 1, bottom: y + half };
      if (box.left < 0 || box.top < 0 || box.right > width || box.bottom > height) continue;
      if (placed.some((p) => boxesOverlap(p.box, box)) || marks.some((m) => boxesOverlap(m, box))) continue;
      placed.push({ id: r.id, text, x, y, box });
      break;
    }
  }
  return placed;
}

/** Places the full sector chart names beside their mark (others are named in the list beside it). */
const LABELLED: ReadonlySet<Place['kind']> = new Set(['field', 'gate', 'station', 'colony', 'claim', 'mission']);
/** Which chart labels win a crowded spot: the selected place, stations, the pinned job, gates, claims, then fields. */
const LABEL_PRIORITY: Partial<Record<Place['kind'], number>> = { station: 1, mission: 2, gate: 3, colony: 4, claim: 4, field: 6 };

/**
 * What the full sector chart asks to label, and the marks labels keep off, in chart pixels: `tx`/`ty` map world
 * points to the chart, `scale` world units to pixels, `iconSize` is half a place mark. `dim` names the labels drawn
 * in the dim colour (fields).
 */
export function sectorLabels(view: SectorMapView, chart: { readonly tx: (x: number) => number; readonly ty: (y: number) => number; readonly scale: number; readonly iconSize: number; readonly selected: string | null }): { requests: LabelRequest[]; marks: LabelBox[]; dim: ReadonlySet<string> } {
  const { tx, ty, scale, iconSize, selected } = chart;
  const requests: LabelRequest[] = view.places
    .filter((p) => LABELLED.has(p.kind) || p.id === selected)
    .map((p) => ({
      id: p.id,
      text: p.name,
      x: tx(p.x),
      y: ty(p.y),
      priority: p.id === selected ? 0 : (LABEL_PRIORITY[p.kind] ?? 5),
      half: p.kind === 'field' ? 0 : iconSize + 1,
      ...(p.kind === 'field' ? { above: Math.max(6, p.radius * scale) } : {}),
    }));
  const mark = (x: number, y: number, r: number): LabelBox => ({ left: x - r, top: y - r, right: x + r, bottom: y + r });
  const marks = view.places.filter((p) => p.kind !== 'field' && p.kind !== 'hazard').map((p) => mark(tx(p.x), ty(p.y), iconSize + 2));
  if (view.ship) marks.push(mark(tx(view.ship.x), ty(view.ship.y), 6));
  return { requests, marks, dim: new Set(view.places.filter((p) => p.kind === 'field').map((p) => p.id)) };
}
