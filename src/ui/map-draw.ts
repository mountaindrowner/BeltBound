import type { Place, ReachMapView, SectorMapView, SystemMapView } from '../application/navigation.ts';
import { layoutLabels, sectorLabels } from './map-labels.ts';

/**
 * Map drawing on a 2D canvas, in the game's palette, with hard pixels
 * (integer coordinates, no smoothing). Shapes, not colour alone, tell kinds
 * apart: square station, ring gate, diamond contact, cross wreck, triangle ship.
 */
const C = {
  space: '#080D19',
  grid: '#152137',
  edge: '#253651',
  dim: '#435A73',
  text: '#A7BBC4',
  bright: '#D7E0DE',
  ochre: '#E2AD58',
  teal: '#74C5B3',
  mint: '#C2F1DA',
  red: '#EF8269',
  violet: '#BBA5E5',
  ice: '#6BA3B8',
} as const;

/** Rock colours on the charts; the map panel prints a legend so ore is never told by colour alone. */
export const ROCK_COLOUR: Record<string, string> = {
  'resource.ferrite-ore': '#BA7B38',
  'resource.copper-ore': '#C35454',
  'resource.silicate': '#A0A8B0',
  'resource.water-ice': '#6BA3B8',
  'resource.carbon-ore': '#6C73A6',
  'resource.quartz-crystal': '#E0CBE2',
  'resource.nickel-ore': '#3DB89B',
  'resource.volatile-ice': '#74C5B3',
  'resource.xenon-gas': '#7FB4FF',
  // Nacre: reef growth green, shed chitin salmon, relic stone gold.
  'resource.biomass': '#A8C56A',
  'resource.chitin': '#EE8E94',
  'resource.relic-fragment': '#FFE66B',
};

export function prepare(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; w: number; h: number; k: number } {
  const k = Math.max(1, Math.round(window.devicePixelRatio || 1));
  const w = Math.max(1, Math.floor(canvas.clientWidth));
  const h = Math.max(1, Math.floor(canvas.clientHeight));
  if (canvas.width !== w * k || canvas.height !== h * k) {
    canvas.width = w * k;
    canvas.height = h * k;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.imageSmoothingEnabled = false;
  return { ctx, w, h, k };
}

function placeIcon(ctx: CanvasRenderingContext2D, p: Place, x: number, y: number, size: number): void {
  const s = Math.max(2, Math.round(size));
  ctx.lineWidth = 1;
  switch (p.kind) {
    case 'station':
      ctx.strokeStyle = C.bright;
      ctx.strokeRect(x - s + 0.5, y - s + 0.5, s * 2, s * 2);
      break;
    case 'colony':
    case 'claim':
      ctx.strokeStyle = C.ochre;
      ctx.strokeRect(x - s + 0.5, y - s + 0.5, s * 2, s * 2);
      if (p.kind === 'colony') {
        ctx.fillStyle = C.ochre;
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
      break;
    case 'gate':
      ctx.strokeStyle = C.teal;
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'contact':
      ctx.strokeStyle = C.ochre;
      ctx.beginPath();
      ctx.moveTo(x, y - s);
      ctx.lineTo(x + s, y);
      ctx.lineTo(x, y + s);
      ctx.lineTo(x - s, y);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'wreck':
    case 'ruin':
      ctx.strokeStyle = p.note.startsWith('Stripped') ? C.dim : C.violet;
      ctx.beginPath();
      ctx.moveTo(x - s, y - s);
      ctx.lineTo(x + s, y + s);
      ctx.moveTo(x + s, y - s);
      ctx.lineTo(x - s, y + s);
      ctx.stroke();
      break;
    case 'hazard':
      break;
    case 'signal':
      // An unidentified pulse return: a dashed violet ring with a dot.
      ctx.strokeStyle = C.violet;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(x, y, s + 1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.violet;
      ctx.fillRect(x - 1, y - 1, 2, 2);
      break;
    case 'field':
      break;
    case 'mission':
      // The pinned job: a small gold flag on a pole.
      ctx.fillStyle = C.ochre;
      ctx.fillRect(x, y - s - 1, 1, s * 2 + 1);
      ctx.fillRect(x + 1, y - s - 1, s + 1, Math.max(2, s));
      break;
  }
}

/** Sector chart: rocks, places, ship, course. Used by the minimap (compact) and the map panel. */
export function drawSector(canvas: HTMLCanvasElement, view: SectorMapView, opts: { compact: boolean; waypoint: { x: number; y: number } | null; selected: string | null }): (px: number, py: number) => { x: number; y: number } {
  const { ctx, w, h } = prepare(canvas);
  const pad = opts.compact ? 3 : 10;
  const scale = Math.min((w - pad * 2) / (view.halfWidth * 2), (h - pad * 2) / (view.halfHeight * 2));
  const ox = w / 2;
  const oy = h / 2;
  const tx = (x: number): number => Math.round(ox + x * scale);
  const ty = (y: number): number => Math.round(oy + y * scale);
  ctx.fillStyle = C.space;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = C.edge;
  ctx.lineWidth = 1;
  ctx.strokeRect(tx(-view.halfWidth) + 0.5, ty(-view.halfHeight) + 0.5, Math.round(view.halfWidth * 2 * scale) - 1, Math.round(view.halfHeight * 2 * scale) - 1);
  if (!opts.compact) {
    ctx.strokeStyle = C.grid;
    for (let gx = -view.halfWidth + 500; gx < view.halfWidth; gx += 500) {
      ctx.beginPath();
      ctx.moveTo(tx(gx) + 0.5, ty(-view.halfHeight));
      ctx.lineTo(tx(gx) + 0.5, ty(view.halfHeight));
      ctx.stroke();
    }
    for (let gy = -view.halfHeight + 500; gy < view.halfHeight; gy += 500) {
      ctx.beginPath();
      ctx.moveTo(tx(-view.halfWidth), ty(gy) + 0.5);
      ctx.lineTo(tx(view.halfWidth), ty(gy) + 0.5);
      ctx.stroke();
    }
  }
  for (const p of view.places) {
    if (p.kind === 'hazard') {
      // Heat vents at their true size, on the minimap too: they matter when steering.
      ctx.strokeStyle = C.red;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(tx(p.x), ty(p.y), Math.max(2, p.radius * scale), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      continue;
    }
    if (p.kind !== 'field' || opts.compact) continue;
    ctx.strokeStyle = C.edge;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.arc(tx(p.x), ty(p.y), Math.max(4, p.radius * scale), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Moving hazard bands (M4-15b): the strip where it is now, its safe lanes as dotted corridors (shape, not colour alone).
  for (const band of view.bands) {
    if (band.phase === 'idle') continue;
    ctx.strokeStyle = C.teal;
    ctx.setLineDash([2, 3]);
    for (const lane of band.lanes) {
      for (const side of [lane.a, lane.b]) {
        ctx.beginPath();
        ctx.moveTo(tx(side[0].x), ty(side[0].y));
        ctx.lineTo(tx(side[1].x), ty(side[1].y));
        ctx.stroke();
      }
    }
    ctx.setLineDash(band.phase === 'incoming' ? [3, 2] : []);
    for (const p of band.pieces) {
      ctx.beginPath();
      ctx.moveTo(tx(p[0]!.x), ty(p[0]!.y));
      for (const q of p.slice(1)) ctx.lineTo(tx(q.x), ty(q.y));
      ctx.closePath();
      if (band.phase === 'sweeping') {
        ctx.fillStyle = band.kind === 'ice' ? C.ice : C.dim;
        ctx.globalAlpha = 0.45;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = band.phase === 'incoming' ? C.red : (band.kind === 'ice' ? C.ice : C.dim);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  for (const r of view.rocks) {
    ctx.fillStyle = r.empty ? C.grid : (ROCK_COLOUR[r.resource] ?? C.dim);
    const s = opts.compact ? 1 : Math.max(1, Math.round(r.r * scale * 0.9));
    ctx.fillRect(tx(r.x) - (s >> 1), ty(r.y) - (s >> 1), s, s);
  }
  const iconSize = opts.compact ? 2 : 4;
  for (const p of view.places) {
    if (p.kind === 'field' || p.kind === 'hazard') continue;
    placeIcon(ctx, p, tx(p.x), ty(p.y), iconSize);
    if (p.id === opts.selected) {
      ctx.strokeStyle = C.mint;
      ctx.strokeRect(tx(p.x) - iconSize - 3.5, ty(p.y) - iconSize - 3.5, iconSize * 2 + 7, iconSize * 2 + 7);
    }
  }
  if (!opts.compact) {
    ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
    ctx.textBaseline = 'middle';
    // Labels never print over each other or over a mark (M4-21): placed in priority order beside, above or below
    // their mark, long lines shortened, and a label with no free spot left off (the list beside the chart names
    // every place in full).
    const { requests, marks, dim } = sectorLabels(view, { tx, ty, scale, iconSize, selected: opts.selected });
    for (const l of layoutLabels(requests, (t) => ctx.measureText(t).width, 12, w, h, marks)) {
      ctx.fillStyle = dim.has(l.id) ? C.dim : C.text;
      ctx.fillText(l.text, l.x, l.y);
    }
  }
  if (view.enemy) {
    ctx.fillStyle = C.red;
    ctx.fillRect(tx(view.enemy.x) - 2, ty(view.enemy.y) - 2, 4, 4);
  }
  if (opts.waypoint) {
    ctx.strokeStyle = C.mint;
    const wx = tx(opts.waypoint.x);
    const wy = ty(opts.waypoint.y);
    ctx.beginPath();
    ctx.arc(wx, wy, opts.compact ? 3 : 6, 0, Math.PI * 2);
    ctx.stroke();
    if (view.ship) {
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(tx(view.ship.x), ty(view.ship.y));
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  if (view.ship) {
    const sx = tx(view.ship.x);
    const sy = ty(view.ship.y);
    const a = view.ship.heading;
    const len = opts.compact ? 4 : 7;
    ctx.fillStyle = C.mint;
    ctx.beginPath();
    ctx.moveTo(sx + Math.sin(a) * len, sy - Math.cos(a) * len);
    ctx.lineTo(sx + Math.sin(a + 2.5) * len * 0.7, sy - Math.cos(a + 2.5) * len * 0.7);
    ctx.lineTo(sx + Math.sin(a - 2.5) * len * 0.7, sy - Math.cos(a - 2.5) * len * 0.7);
    ctx.closePath();
    ctx.fill();
  }
  // Inverse transform for taps on the chart.
  return (px, py) => ({ x: (px - ox) / scale, y: (py - oy) / scale });
}

const STAR: Record<string, string> = {
  'industrial-ochre': '#FFE1A0',
  'hazard-red': '#EF8269',
  'quor-violet': '#BBA5E5',
  'vela-alloy': '#DCE5EA',
  'coolant-teal': '#C2F1DA',
  'organic-green': '#A8C56A',
  'meridian-seam': '#7FB4FF',
};

/** System chart: star, orbits, sectors on their orbits, gate lanes. Returns hit areas for sectors. */
/**
 * The body each sector's sky is built around (art/recipes/backgrounds), echoed
 * as a small pixel glyph on the system chart: palette colours for the lit and
 * shaded side, an optional ring, or a sun. Presentation only.
 */
interface BodyGlyph {
  readonly lit: string;
  readonly shade: string;
  readonly ring?: string;
  readonly sun?: boolean;
}
const SECTOR_BODY: Record<string, BodyGlyph> = {
  'sector.anchor.dock-nine': { lit: '#E2AD58', shade: '#81502E', ring: '#BA7B38' },
  'sector.anchor.shale-belt': { lit: '#74C5B3', shade: '#235F67' },
  'sector.anchor.hollow-17': { lit: '#A9D6E0', shade: '#3A6A82' },
  'sector.cinder.foundry-exchange': { lit: '#D4AE4C', shade: '#6B4A22', ring: '#A27A2E' },
  'sector.cinder.ember-ring': { lit: '#FFD6A8', shade: '#EF8269', sun: true },
  'sector.cinder.slag-fields': { lit: '#C96F3F', shade: '#6B2F27' },
  'sector.drift.freeport': { lit: '#BBA5E5', shade: '#352B54' },
  'sector.drift.broken-armada': { lit: '#B29CC4', shade: '#4A3F66', ring: '#454A75' },
  'sector.drift.glass-shoal': { lit: '#A9D6E0', shade: '#3A6A82', ring: '#6BA3B8' },
  // Kepler: Ledger, the beige ring giant, near and far; Ore Crown's green moon under the shipping nebula.
  'sector.kepler.helix-gate': { lit: '#C7B99C', shade: '#6F6355', ring: '#998A74' },
  'sector.kepler.narrow-crossing': { lit: '#998A74', shade: '#4A413A', ring: '#C7B99C' },
  'sector.kepler.ore-crown': { lit: '#96E6A8', shade: '#1F7A7A' },
  // Pale: the Procession's head and tail; the black nucleus with its pale coma at the Deep Core.
  'sector.pale.comet-approach': { lit: '#A9D6E0', shade: '#3A6A82' },
  'sector.pale.tail-field': { lit: '#E0CBE2', shade: '#7C6B98', ring: '#A9D6E0' },
  'sector.pale.deep-core': { lit: '#737C89', shade: '#1B1E24', ring: '#BFC5CC' },
  // Nacre: the pearly gas shell over Farwatch, the violet reef of the Nursery, the black Meridian vault.
  'sector.nacre.farwatch': { lit: '#E0CBE2', shade: '#7C6B98', ring: '#96E6A8' },
  'sector.nacre.nursery': { lit: '#BBA5E5', shade: '#59458A', ring: '#A8C56A' },
  'sector.nacre.silent-vault': { lit: '#4A515D', shade: '#1B1E24', ring: '#7FB4FF' },
};

const SUN_RAYS: readonly (readonly [number, number])[] = [[0, -7], [0, -6], [0, 6], [0, 7], [-7, 0], [-6, 0], [6, 0], [7, 0]];

/** A 9-pixel planet with its terminator (lit from the upper-left), a ring line or a sun's rays, in hard pixels. */
function drawBodyGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, body: BodyGlyph): void {
  const r = 4;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r + 1) continue;
      ctx.fillStyle = body.sun || dx + dy < 2 ? body.lit : body.shade;
      ctx.fillRect(x + dx, y + dy, 1, 1);
    }
  }
  if (body.ring) {
    ctx.fillStyle = body.ring;
    for (let dx = -7; dx <= 7; dx++) {
      const dy = Math.round(dx * -0.25);
      // The ring passes behind the disc above its middle and in front below it.
      if (Math.abs(dx) <= r && dy < 0) continue;
      ctx.fillRect(x + dx, y + dy, 1, 1);
    }
  }
  if (body.sun) {
    ctx.fillStyle = body.shade;
    for (const [dx, dy] of SUN_RAYS) ctx.fillRect(x + dx, y + dy, 1, 1);
  }
}

export function drawSystem(canvas: HTMLCanvasElement, view: SystemMapView, selected: string | null): { id: string; x: number; y: number; r: number }[] {
  const { ctx, w, h } = prepare(canvas);
  ctx.fillStyle = C.space;
  ctx.fillRect(0, 0, w, h);
  const cx = Math.round(w / 2);
  const cy = Math.round(h / 2);
  // At least 0: a map laid out at no size (behind the rotate hint on a portrait phone) threw on a negative radius.
  const R = Math.max(0, Math.min(w, h) / 2 - 18);
  // Star with a dithered corona.
  const star = STAR[view.star] ?? C.bright;
  for (let y = -16; y <= 16; y++) {
    for (let x = -16; x <= 16; x++) {
      const d = Math.hypot(x, y);
      if (d <= 5) ctx.fillStyle = star;
      else if (d <= 16 && (x + y) % 2 === 0 && d < 5 + 11 * (((x * 7 + y * 13) & 7) / 8)) ctx.fillStyle = C.ochre;
      else continue;
      ctx.fillRect(cx + x, cy + y, 1, 1);
    }
  }
  const pos = new Map<string, { x: number; y: number }>();
  for (const s of view.sectors) {
    ctx.strokeStyle = C.grid;
    ctx.beginPath();
    ctx.arc(cx, cy, s.orbit * R, 0, Math.PI * 2);
    ctx.stroke();
    pos.set(s.id, { x: Math.round(cx + Math.cos(s.angle) * s.orbit * R), y: Math.round(cy + Math.sin(s.angle) * s.orbit * R) });
  }
  ctx.strokeStyle = C.teal;
  ctx.setLineDash([3, 3]);
  for (const [a, b] of view.lanes) {
    const pa = pos.get(a)!;
    const pb = pos.get(b)!;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.textBaseline = 'middle';
  const hits: { id: string; x: number; y: number; r: number }[] = [];
  for (const s of view.sectors) {
    const p = pos.get(s.id)!;
    ctx.fillStyle = s.visited ? '#253651' : C.space;
    ctx.strokeStyle = s.id === selected ? C.mint : s.visited ? C.text : C.dim;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Charted sectors show the body their sky is built around.
    const body = SECTOR_BODY[s.id];
    if (body && s.visited) drawBodyGlyph(ctx, p.x, p.y, body);
    if (s.colony) {
      // A dark frame keeps the colony mark readable over the sector's planet glyph.
      ctx.fillStyle = C.space;
      ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
      ctx.fillStyle = C.ochre;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    if (s.here) {
      ctx.fillStyle = C.mint;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 20);
      ctx.lineTo(p.x + 5, p.y - 27);
      ctx.lineTo(p.x - 5, p.y - 27);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = s.visited ? C.bright : C.text;
    const label = s.visited ? s.name : `${s.name} (uncharted)`;
    const tw = ctx.measureText(label).width;
    // Label on the side away from the star, so it never crosses it.
    const ux = Math.cos(s.angle);
    const uy = Math.sin(s.angle);
    const lx = ux >= 0 ? p.x + 18 : p.x - 18 - tw;
    const ly = p.y + uy * 22;
    ctx.fillText(label, Math.min(w - tw - 4, Math.max(4, lx)), Math.min(h - 8, Math.max(8, ly)));
    hits.push({ id: s.id, x: p.x, y: p.y, r: 22 });
  }
  return hits;
}

/** The Reach: eight systems and their lanes; only built systems are open. */
export function drawReach(canvas: HTMLCanvasElement, view: ReachMapView, selected: string | null): { id: string; x: number; y: number; r: number }[] {
  const { ctx, w, h } = prepare(canvas);
  ctx.fillStyle = C.space;
  ctx.fillRect(0, 0, w, h);
  const px = (x: number): number => Math.round(24 + x * (w - 48));
  const py = (y: number): number => Math.round(18 + y * (h - 40));
  const at = new Map(view.systems.map((s) => [s.id, s]));
  for (const [a, b] of view.links) {
    const sa = at.get(a)!;
    const sb = at.get(b)!;
    ctx.strokeStyle = sa.open && sb.open ? C.teal : C.edge;
    ctx.setLineDash(sa.open && sb.open ? [] : [3, 3]);
    ctx.beginPath();
    ctx.moveTo(px(sa.x), py(sa.y));
    ctx.lineTo(px(sb.x), py(sb.y));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.textBaseline = 'middle';
  const hits: { id: string; x: number; y: number; r: number }[] = [];
  for (const s of view.systems) {
    const x = px(s.x);
    const y = py(s.y);
    ctx.fillStyle = s.open ? (STAR[s.star] ?? C.bright) : C.dim;
    ctx.beginPath();
    ctx.arc(x, y, s.open ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (s.id === selected) {
      ctx.strokeStyle = C.mint;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (s.here) {
      ctx.fillStyle = C.mint;
      ctx.beginPath();
      ctx.moveTo(x, y - 12);
      ctx.lineTo(x + 5, y - 19);
      ctx.lineTo(x - 5, y - 19);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = s.open ? C.bright : C.dim;
    const label = s.open ? s.name : `${s.name} · ch ${s.chapter}`;
    const tw = ctx.measureText(label).width;
    ctx.fillText(label, Math.min(w - tw - 4, Math.max(4, x - tw / 2)), y + 16);
    hits.push({ id: s.id, x, y, r: 18 });
  }
  return hits;
}
