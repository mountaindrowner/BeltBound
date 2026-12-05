/**
 * node tools/art/shipbuilder-mockup.ts [--check] [--sheets <dir>]
 *
 * D-SHIPBUILDER-03: the ship builder mock-up page's data and its art gate. Offline and deterministic.
 * - Reads the candidate part recipes in art/recipes/parts/union/ (sprite recipe format, kind `kit`; they live outside
 *   the directories `buildArt` reads, so nothing here enters the game's atlas or hashes) and the proposal numbers in
 *   docs/design/shipbuilder/parts.json (ship-builder.md v2 §3-§5, the Kestrel frame's connectors).
 * - Style gate on every part: recipe schema and `validateRecipe`, palette colours only, hard alpha, an outline, a
 *   `part.union.*-s` id, candidate approval. Pair parts are authored as the port piece; the starboard piece is generated
 *   by `mirrored` (tools/art/lib/kit-parts.ts, lit again from the upper left) and its silhouette must be the exact mirror.
 * - Joint gate (§8): every part on every slot of the Kestrel frame and of each section that accepts it docks flush:
 *   one shared outline line, no body pixel on its parent's body, no gap, and (edge parts) never past the end of the
 *   face; a deck part stands on solid deck; pairs land as exact mirrors about the axis; no two neighbouring parts' bodies
 *   overlap.
 * - Writes the page data (frame, parts with their pieces as PNG data URIs, gun kits seated as the game seats them via
 *   `seatedKit`, numbers, examples) into docs/design/shipbuilder/mockup.html between its data tags. `--check` writes
 *   nothing and fails if the page's data is stale. `--sheets <dir>` also writes parts-8x.png (every piece) and
 *   combinations-4x.png (every part on every slot it fits).
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { buildArt, REPO_ROOT, ART_ROOT } from './lib/build.ts';
import { composeLoadout } from './lib/composite.ts';
import { mirrored } from './lib/kit-parts.ts';
import { drawText, textWidth } from './lib/pixel-font.ts';
import { Raster, type Rgba } from './lib/raster.ts';
import { rasterizeRecipe, spriteRecipeSchema, validateRecipe, type SpriteRecipe } from './lib/sprite-recipe.ts';
import { seatedKit, type KitSeat } from '../../src/render/weapon-mounts.ts';

const PARTS_DIR = join(ART_ROOT, 'recipes/parts/union');
const DATA_PATH = join(REPO_ROOT, 'docs/design/shipbuilder/parts.json');
const PAGE_PATH = join(REPO_ROOT, 'docs/design/shipbuilder/mockup.html');
const OUTLINE = '#080D19';

type Pt = [number, number];
const pt = z.tuple([z.number().int(), z.number().int()]);
const face = z.enum(['up', 'down', 'left', 'right', 'deck', 'inside']);
const kinds = z.enum(['nose', 'side', 'rear', 'top', 'spine', 'section', 'core', 'spot']);
const gives = z.strictObject({ hull: z.number().int(), cargo: z.number().int(), shield: z.number().int(), thrust: z.number().int(), cooling: z.number().int(), armourPermille: z.number().int(), pipsMade: z.number().int(), coolingPermille: z.number().int() }).partial();
const partSlot = z.strictObject({ id: z.string(), label: z.string(), accepts: z.array(kinds), face, pair: z.boolean().optional(), anchors: z.array(z.string()).min(1).max(2) });
const dataSchema = z.strictObject({
  note: z.string(),
  frame: z.strictObject({
    hullId: z.string(), name: z.string(), class: z.literal('S'), classWord: z.string(), maker: z.string(), frameType: z.string(), sprite: z.string(),
    mass: z.number().int(), load: z.number().int(), pips: z.number().int(), speed: z.number().int(), turnPercent: z.number().int(), cargo: z.number().int(), hull: z.number().int(), shield: z.number().int(), coolingPerSecond: z.number().int(),
    boxPercent: z.number().int(),
    caps: z.strictObject({ sections: z.number().int(), bays: z.number().int(), gunMounts: z.number().int(), miningSlots: z.number().int(), utilityPods: z.number().int(), cargoAddedPercent: z.number().int(), speedRatioMax: z.number(), speedRatioMin: z.number(), turnRatioMax: z.number(), turnRatioMin: z.number() }),
    slots: z.array(z.strictObject({ id: z.string(), label: z.string(), accepts: z.array(kinds), face, pair: z.boolean().optional(), at: z.array(pt).min(1).max(2), group: z.string().optional(), spot: z.string().optional(), hand: z.literal('right').optional() })),
    mounts: z.array(z.strictObject({ id: z.string(), kind: z.enum(['gun', 'mining']), mount: z.string().optional(), seat: z.enum(['port', 'starboard']).optional(), at: pt.optional(), stock: z.string() })),
  }),
  parts: z.array(z.strictObject({
    id: z.string(), name: z.string(), type: kinds, section: z.enum(['midsection', 'bay']).optional(), pair: z.boolean().optional(), art: z.literal(false).optional(),
    mass: z.number().int(), pips: z.number().int(), price: z.number().int(), priceStepPermille: z.number().int().optional(), effect: z.string(),
    gives: gives.optional(), slots: z.array(partSlot).optional(),
    mounts: z.array(z.strictObject({ id: z.string(), anchor: z.string().optional(), kind: z.enum(['gun', 'mining']), mount: z.enum(['side', 'turret']).optional() })).optional(),
  })),
  guns: z.array(z.strictObject({ id: z.string(), module: z.string(), name: z.string(), kit: z.string(), size: z.enum(['S', 'M', 'L']), pips: z.number().int(), price: z.number().int(), dps: z.number() })),
  mining: z.array(z.strictObject({ id: z.string(), module: z.string(), name: z.string(), pips: z.number().int(), price: z.number().int(), rate: z.number() })),
  examples: z.array(z.strictObject({ name: z.string(), mirror: z.boolean().optional(), why: z.string(), steps: z.array(z.strictObject({ place: z.string().optional(), fit: z.string().nullable().optional(), on: z.string(), slot: z.string().optional(), mount: z.string().optional() })) })),
});
type Data = z.infer<typeof dataSchema>;
type PartDef = Data['parts'][number];

/** One drawable piece: its raster, body mask (opaque and not the outline colour) and named points in raster coordinates. */
interface Piece {
  readonly id: string;
  readonly raster: Raster;
  readonly body: Uint8Array;
  readonly points: Readonly<Record<string, Pt>>;
}

const errors: string[] = [];
const fail = (msg: string): void => {
  errors.push(msg);
};

function bodyMask(r: Raster): Uint8Array {
  const out = new Uint8Array(r.width * r.height);
  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      const c = r.get(x, y);
      if (c[3] === 0) continue;
      const hex = '#' + [c[0], c[1], c[2]].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
      if (hex !== OUTLINE) out[y * r.width + x] = 1;
    }
  }
  return out;
}

function pieceOf(recipe: SpriteRecipe, id: string, raster: Raster, rename: (n: string) => string = (n) => n): Piece {
  const points: Record<string, Pt> = { pivot: [recipe.pivot[0], recipe.pivot[1]] };
  for (const a of recipe.anchors) points[rename(a.id)] = [recipe.pivot[0] + a.x, recipe.pivot[1] + a.y];
  return { id, raster, body: bodyMask(raster), points };
}

const JOINT: Record<string, string> = { up: 'joint-bottom', down: 'joint-top', left: 'joint-right', right: 'joint-left', deck: 'joint-deck' };
const swapSide = (n: string): string => n.replace(/-right$/, '-RIGHT').replace(/-left$/, '-right').replace(/-RIGHT$/, '-left');

// ---------------------------------------------------------------- load
const data: Data = dataSchema.parse(JSON.parse(readFileSync(DATA_PATH, 'utf8')));
const art = buildArt();
if (art.errors.length > 0) throw new Error(`art build failed:\n${art.errors.join('\n')}`);
const palette = art.palette;
const allowed = palette.allColours();

const provenance = (JSON.parse(readFileSync(join(ART_ROOT, 'provenance/m0-local-generation.json'), 'utf8')) as { records: { match: string }[] }).records.map((r) => r.match);
const recipes = new Map<string, SpriteRecipe>();
for (const f of readdirSync(PARTS_DIR).filter((x) => x.endsWith('.json')).sort()) {
  const parsed = spriteRecipeSchema.safeParse(JSON.parse(readFileSync(join(PARTS_DIR, f), 'utf8')));
  if (!parsed.success) {
    fail(`${f}: ${parsed.error.message}`);
    continue;
  }
  const r = parsed.data;
  errors.push(...validateRecipe(r, palette));
  if (!/^part\.union\.[a-z0-9-]+-s$/.test(r.id)) fail(`${r.id}: a Union Small part is part.union.<name>-s`);
  if (`${r.id.split('.')[2]}.json` !== f) fail(`${f}: file name does not match ${r.id}`);
  if (r.kind !== 'kit' || r.approval !== 'candidate' || r.manufacturer !== 'union-works') fail(`${r.id}: parts are Union Works candidate kits`);
  if (!provenance.some((m) => r.id.startsWith(m))) fail(`${r.id}: no record in art/provenance/m0-local-generation.json covers it`);
  if (!r.outline || r.outline.ramp !== 'space-navy' || r.outline.tone !== 0) fail(`${r.id}: parts use the navy outline`);
  if (r.rows[0]!.replace(/\./g, '') !== '' || r.rows[r.rows.length - 1]!.replace(/\./g, '') !== '') fail(`${r.id}: keep a transparent top and bottom row for the outline`);
  recipes.set(r.id, r);
}

// ---------------------------------------------------------------- pieces and the style gate
const pieces = new Map<string, { port: Piece; star: Piece | null }>();
function gate(p: Piece): void {
  if (p.raster.hasPartialAlpha()) fail(`${p.id}: partial alpha`);
  for (const c of p.raster.colours()) if (!allowed.has(c)) fail(`${p.id}: colour ${c} is not in the palette`);
  if (!p.body.some((v) => v === 1)) fail(`${p.id}: no body pixels`);
}
for (const part of data.parts) {
  if (part.art === false) continue;
  const r = recipes.get(part.id);
  if (!r) {
    fail(`${part.id}: no recipe in art/recipes/parts/union`);
    continue;
  }
  const port = pieceOf(r, r.id, rasterizeRecipe(r, palette));
  gate(port);
  let star: Piece | null = null;
  if (part.pair) {
    if (r.mirror) fail(`${r.id}: a pair part is authored as its port piece (mirror: false)`);
    const m = mirrored(r, `${r.id}.starboard`);
    star = pieceOf(m, m.id, rasterizeRecipe(m, palette), swapSide);
    gate(star);
    const { width: w, height: h } = port.raster;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((port.raster.alpha(x, y) > 0) !== (star.raster.alpha(w - 1 - x, y) > 0)) fail(`${r.id}: starboard silhouette is not the exact mirror at ${x},${y}`);
  } else if (['side', 'rear'].includes(part.type)) fail(`${part.id}: side and rear parts come in pairs`);
  for (const s of part.slots ?? []) for (const a of s.anchors) if (!port.points[a]) fail(`${part.id}: slot ${s.id} names missing anchor ${a}`);
  for (const m of part.mounts ?? []) if (m.anchor && !port.points[m.anchor]) fail(`${part.id}: mount ${m.id} names missing anchor ${m.anchor}`);
  pieces.set(part.id, { port, star });
}
for (const id of recipes.keys()) if (!data.parts.some((p) => p.id === id)) fail(`${id}: recipe has no entry in parts.json`);

// ---------------------------------------------------------------- the frame (hull + its engines; the cutter is a module kit, drawn when fitted)
const hullRecipe = art.recipes.get(data.frame.hullId)!;
const core = composeLoadout({ id: 'ship.kestrel.core', hull: data.frame.hullId, description: 'mock-up core', mounts: [{ anchor: 'engine-left', kit: 'kit.union.thruster-s' }, { anchor: 'engine-right', kit: 'kit.union.thruster-s' }] }, art.recipes, palette);
const corePiece: Piece = { id: 'core', raster: core.raster, body: bodyMask(core.raster), points: { pivot: [core.pivot[0], core.pivot[1]] } };
const cutterKit = art.sprites.get('kit.union.cutter-laser')!;
const toolLeft = hullRecipe.anchors.find((a) => a.id === 'tool-left')!;
const stock = art.sprites.get(data.frame.sprite)!;

// ---------------------------------------------------------------- placement (core coordinates: origin at the frame pivot)
interface Placed {
  readonly key: string;
  readonly piece: Piece;
  readonly x0: number;
  readonly y0: number;
}
const coreAt: Placed = { key: 'core', piece: corePiece, x0: -core.pivot[0], y0: -core.pivot[1] };

function place(key: string, piece: Piece, joint: string, at: Pt): Placed | null {
  const j = piece.points[joint];
  if (!j) {
    fail(`${piece.id}: has no ${joint} for this slot`);
    return null;
  }
  return { key, piece, x0: at[0] - j[0], y0: at[1] - j[1] };
}
const pointOf = (p: Placed, name: string): Pt => [p.x0 + p.piece.points[name]![0], p.y0 + p.piece.points[name]![1]];
const isBody = (p: Placed, x: number, y: number): boolean => {
  const lx = x - p.x0;
  const ly = y - p.y0;
  return lx >= 0 && ly >= 0 && lx < p.piece.raster.width && ly < p.piece.raster.height && p.piece.body[ly * p.piece.raster.width + lx] === 1;
};

/** The §8 joint gate for one part piece on one connector point of its parent. Returns the problems (empty = flush). */
function jointProblems(child: Placed, parent: Placed, f: string, at: Pt, cover: 'child' | 'parent'): string[] {
  const out: string[] = [];
  const { width: w, height: h } = child.piece.raster;
  if (f !== 'deck') for (let y = child.y0; y < child.y0 + h; y++) for (let x = child.x0; x < child.x0 + w; x++) if (isBody(child, x, y) && isBody(parent, x, y)) out.push(`body on its parent at ${x},${y}`);
  if (f === 'deck') {
    for (let y = child.y0; y < child.y0 + h; y++) for (let x = child.x0; x < child.x0 + w; x++) if (child.piece.raster.alpha(x - child.x0, y - child.y0) > 0 && isBody(child, x, y) && !isBody(parent, x, y)) out.push(`off the deck at ${x},${y}`);
    return out;
  }
  // The shared outline line and the unit step from parent to child across it.
  const horiz = f === 'up' || f === 'down';
  const line = f === 'down' ? at[1] : f === 'up' ? at[1] - 1 : f === 'right' ? at[0] : at[0] - 1;
  const step = f === 'down' || f === 'right' ? 1 : -1;
  const lo = horiz ? Math.min(child.x0, parent.x0) : Math.min(child.y0, parent.y0);
  const hi = horiz ? Math.max(child.x0 + w, parent.x0 + parent.piece.raster.width) : Math.max(child.y0 + h, parent.y0 + parent.piece.raster.height);
  let contact = 0;
  for (let t = lo; t < hi; t++) {
    const xy = (d: number): Pt => (horiz ? [t, line + d] : [line + d, t]);
    const [cx, cy] = xy(step);
    const [px, py] = xy(-step);
    const [lx, ly] = xy(0);
    const c = isBody(child, cx, cy);
    const p = isBody(parent, px, py);
    if (c && p) {
      contact++;
      if (isBody(child, lx, ly) || isBody(parent, lx, ly)) out.push(`no shared outline at ${lx},${ly}`);
    }
    if (cover === 'child' && c && !p) out.push(`past the end of the face at ${cx},${cy}`);
    if (cover === 'parent' && p && !c) out.push(`leaves the face open at ${px},${py}`);
  }
  if (contact === 0) out.push('does not touch its parent (gap)');
  return out;
}

const sectionParts = data.parts.filter((p) => p.type === 'section');
const coupler = data.parts.find((p) => p.type === 'spine')!;

/** Every structure a part can hang on: the core, and each section on a coupler on the core's aft spine. */
interface Host {
  readonly name: string;
  readonly placed: Placed[];
  readonly parent: Placed;
  readonly slots: { id: string; label: string; accepts: string[]; face: string; points: Pt[]; group?: string | undefined }[];
}
const hosts: Host[] = [{ name: 'Kestrel', placed: [coreAt], parent: coreAt, slots: data.frame.slots.map((s) => ({ ...s, points: s.at as Pt[] })) }];
const spine = data.frame.slots.find((s) => s.id === 'spine')!;
const cp = place('coupler', pieces.get(coupler.id)!.port, 'joint-top', spine.at[0] as Pt)!;
for (const p of jointProblems(cp, coreAt, 'down', spine.at[0] as Pt, 'child')) fail(`${coupler.id} on the Kestrel aft spine: ${p}`);
hosts.push({ name: 'Kestrel + coupler', placed: [coreAt, cp], parent: cp, slots: coupler.slots!.map((s) => ({ ...s, points: s.anchors.map((a) => pointOf(cp, a)) })) });
for (const sec of sectionParts) {
  const socket = pointOf(cp, 'conn-socket');
  const sp = place(sec.id, pieces.get(sec.id)!.port, 'joint-top', socket)!;
  for (const p of jointProblems(sp, cp, 'down', socket, 'parent')) fail(`${sec.id} on the coupler: ${p}`);
  for (let y = sp.y0; y < sp.y0 + sp.piece.raster.height; y++) for (let x = sp.x0; x < sp.x0 + sp.piece.raster.width; x++) if (isBody(sp, x, y) && isBody(coreAt, x, y)) fail(`${sec.id}: overlaps the Kestrel at ${x},${y}`);
  hosts.push({ name: `Kestrel + ${sec.name}`, placed: [coreAt, cp, sp], parent: sp, slots: (sec.slots ?? []).map((s) => ({ ...s, points: s.anchors.map((a) => pointOf(sp, a)) })) });
}

/** Place a part on a slot of a host: one or two pieces. */
function placePart(part: PartDef, slot: Host['slots'][number]): Placed[] | null {
  const set = pieces.get(part.id);
  if (!set) return null;
  const out: Placed[] = [];
  if (slot.points.length === 2) {
    const [l, r] = slot.points as [Pt, Pt];
    if (l[0] !== -r[0] || l[1] !== r[1]) fail(`slot ${slot.id}: its two points are not mirrored about the axis`);
    const fl = slot.face === 'down' ? 'down' : 'left';
    const fr = slot.face === 'down' ? 'down' : 'right';
    const a = place(`${part.id}:l`, set.port, JOINT[fl]!, l);
    const b = set.star ? place(`${part.id}:r`, set.star, JOINT[fr]!, r) : null;
    if (!a || !b) return null;
    if (b.x0 !== -(a.x0 + a.piece.raster.width) || b.y0 !== a.y0) fail(`${part.id} on ${slot.id}: the pair does not land as a mirror about the axis`);
    out.push(a, b);
  } else {
    const a = place(part.id, set.port, JOINT[slot.face]!, slot.points[0]!);
    if (!a) return null;
    out.push(a);
  }
  return out;
}

// ---------------------------------------------------------------- the joint gate, every part on every slot that takes it
interface Combo {
  readonly host: Host;
  readonly slot: Host['slots'][number];
  readonly part: PartDef;
  readonly placed: Placed[];
}
const combos: Combo[] = [];
for (const host of hosts) {
  for (const slot of host.slots) {
    if (slot.face === 'inside') continue;
    for (const part of data.parts) {
      if (part.art === false || !slot.accepts.includes(part.type)) continue;
      if (part.type === 'section') continue; // a section always hangs on a coupler: checked above with cover 'parent'
      if (part.type === 'spine' && host.name !== 'Kestrel' && !host.name.includes('Midsection')) continue;
      const placed = placePart(part, slot);
      if (!placed) continue;
      for (const [i, pc] of placed.entries()) {
        const f = slot.points.length === 2 && slot.face !== 'down' ? (i === 0 ? 'left' : 'right') : slot.face;
        for (const p of jointProblems(pc, host.parent, f, slot.points[i]!, 'child')) fail(`${part.id} on ${host.name} ${slot.id}: ${p}`);
        for (const other of host.placed) if (other !== host.parent) for (let y = pc.y0; y < pc.y0 + pc.piece.raster.height; y++) for (let x = pc.x0; x < pc.x0 + pc.piece.raster.width; x++) if (isBody(pc, x, y) && isBody(other, x, y)) fail(`${part.id} on ${host.name} ${slot.id}: overlaps ${other.key} at ${x},${y}`);
      }
      combos.push({ host, slot, part, placed });
    }
  }
}
// Neighbours on different slots of one host must not overlap each other.
for (const a of combos) for (const b of combos) {
  if (a === b || a.host !== b.host || a.slot === b.slot || a.part.id > b.part.id) continue;
  if (a.slot.group !== undefined && a.slot.group === b.slot.group) continue; // one face, one part: the stern takes a coupler or a booster pair
  for (const pa of a.placed) for (const pb of b.placed) {
    for (let y = pa.y0; y < pa.y0 + pa.piece.raster.height; y++) for (let x = pa.x0; x < pa.x0 + pa.piece.raster.width; x++) {
      if (isBody(pa, x, y) && isBody(pb, x, y) && a.slot.face !== 'deck' && b.slot.face !== 'deck') fail(`${a.part.id} on ${a.slot.id} overlaps ${b.part.id} on ${b.slot.id} (${a.host.name}) at ${x},${y}`);
    }
  }
}

// ---------------------------------------------------------------- gun kits, seated as the game seats them
const registry: Record<string, { size: [number, number]; pivot: [number, number]; anchors: { id: string; type: string; x: number; y: number; layer: number }[] }> = {};
for (const [id, sp] of art.sprites) registry[id] = { size: [sp.raster.width, sp.raster.height], pivot: [sp.pivot[0], sp.pivot[1]], anchors: sp.anchors.map((a) => ({ ...a })) };
const usedSprites = new Set<string>();
interface Draw { sprite: string; pivot: Pt; flip: boolean }
function seated(kit: string, seat: KitSeat, mount: string): { base: Draw | null; gun: Draw | null } {
  const k = seatedKit(registry, `kit.module.${kit}`, seat, mount);
  const flip = seat.on === 'top' && seat.hand === 'right';
  const d = (p: typeof k.base): Draw | null => {
    if (!p) return null;
    usedSprites.add(p.sprite);
    return { sprite: p.sprite, pivot: [p.pivot[0], p.pivot[1]], flip };
  };
  return { base: d(k.base), gun: d(k.gun) };
}
const gunDraw: Record<string, Record<string, { base: Draw | null; gun: Draw | null }>> = {};
for (const g of data.guns) {
  if (!registry[`kit.module.${g.kit}`]) fail(`${g.id}: no kit kit.module.${g.kit}`);
  gunDraw[g.id] = {
    port: seated(g.kit, { on: 'port' }, 'port'),
    starboard: seated(g.kit, { on: 'starboard' }, 'starboard'),
    top: seated(g.kit, { on: 'top' }, 'turret'),
    'top-right': seated(g.kit, { on: 'top', hand: 'right' }, 'turret'),
    centre: seated(g.kit, { on: 'top', hand: 'centre' }, 'turret'),
  };
}
const ring = seated('autocannon', { on: 'top' }, 'turret').base!;
const ringRight = seated('autocannon', { on: 'top', hand: 'right' }, 'turret').base!;

const png = (r: Raster): string => 'data:image/png;base64,' + r.toPng().toString('base64');
const spriteData = (id: string): { png: string; w: number; h: number; pivot: Pt } => {
  const s = art.sprites.get(id);
  if (!s) throw new Error(`no sprite ${id}`);
  return { png: png(s.raster), w: s.raster.width, h: s.raster.height, pivot: [s.pivot[0], s.pivot[1]] };
};
const pieceData = (p: Piece): { png: string; w: number; h: number; points: Record<string, Pt> } => ({ png: png(p.raster), w: p.raster.width, h: p.raster.height, points: { ...p.points } });

const stockBox: [number, number] = [stock.raster.width, stock.raster.height];
const page = {
  generated: 'node tools/art/shipbuilder-mockup.ts',
  frame: {
    ...data.frame,
    core: { png: png(core.raster), w: core.raster.width, h: core.raster.height, pivot: [core.pivot[0], core.pivot[1]] as Pt },
    cutter: { ...spriteData('kit.union.cutter-laser'), at: [toolLeft.x, toolLeft.y] as Pt },
    stockBox,
    box: stockBox.map((v) => Math.round((v * (100 + data.frame.boxPercent)) / 100)) as Pt,
  },
  parts: data.parts.map((p) => {
    const set = pieces.get(p.id);
    return { ...p, pieces: set ? { port: pieceData(set.port), star: set.star ? pieceData(set.star) : null } : null };
  }),
  guns: data.guns,
  mining: data.mining,
  examples: data.examples,
  gunDraw,
  ring: { right: ringRight, left: ring },
  sprites: Object.fromEntries([...usedSprites].sort().map((id) => [id, spriteData(id)])),
};
if (cutterKit.raster.width === 0) fail('no cutter kit');

// ---------------------------------------------------------------- sheets
function scene(placed: Placed[], extra: (r: Raster, ox: number, oy: number) => void = () => undefined): Raster {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of placed) {
    minX = Math.min(minX, p.x0);
    minY = Math.min(minY, p.y0);
    maxX = Math.max(maxX, p.x0 + p.piece.raster.width);
    maxY = Math.max(maxY, p.y0 + p.piece.raster.height);
  }
  minY = Math.min(minY, -core.pivot[1] - 6);
  const r = new Raster(maxX - minX, maxY - minY);
  // Children under their parents (the shared outline is the parent's), deck parts over.
  const order = [...placed].sort((a, b) => depth(b) - depth(a));
  for (const p of order) r.blit(p.piece.raster, p.x0 - minX, p.y0 - minY);
  extra(r, -minX, -minY);
  return r;
}
function depth(p: Placed): number {
  if (p.key === 'core') return 0;
  if (/turret-ring|shield-mast/.test(p.key)) return -1;
  if (p.key === 'coupler') return 1;
  if (sectionParts.some((s) => s.id === p.key)) return 2;
  return 3;
}
const BG: Rgba = [8, 13, 25, 255];
const BG2: Rgba = [19, 33, 55, 255];
const INK: Rgba = [215, 224, 222, 255];
function sheetOf(cells: { label: string; r: Raster }[], scale: number, cols: number): Raster {
  const pad = 10;
  const cw = Math.max(...cells.map((c) => Math.max(c.r.width * scale, textWidth(c.label) * 2))) + pad * 2;
  const ch = Math.max(...cells.map((c) => c.r.height * scale)) + pad * 2 + 16;
  const rows = Math.ceil(cells.length / cols);
  const out = new Raster(cw * Math.min(cols, cells.length) + pad, ch * rows + pad);
  out.fill(BG);
  cells.forEach((c, i) => {
    const x = pad + (i % cols) * cw;
    const y = pad + Math.floor(i / cols) * ch;
    for (let yy = 0; yy < ch - pad; yy++) for (let xx = 0; xx < cw - pad; xx++) out.set(x + xx, y + yy, BG2);
    const label = new Raster(textWidth(c.label) + 1, 6);
    drawText(label, c.label, 0, 0, INK);
    out.blit(label.scaled(2), x + 4, y + 4);
    const big = c.r.scaled(scale);
    out.blit(big, x + Math.floor((cw - pad - big.width) / 2), y + 16 + Math.floor((ch - pad - 16 - big.height) / 2));
  });
  return out;
}

const sheetsArg = process.argv.indexOf('--sheets');
if (sheetsArg > 0) {
  const dir = process.argv[sheetsArg + 1]!;
  mkdirSync(dir, { recursive: true });
  const cells: { label: string; r: Raster }[] = [];
  for (const [id, set] of pieces) {
    const name = id.split('.')[2]!;
    cells.push({ label: set.star ? `${name} port` : name, r: set.port.raster });
    if (set.star) cells.push({ label: `${name} stbd`, r: set.star.raster });
  }
  writeFileSync(join(dir, 'parts-8x.png'), sheetOf(cells, 8, 6).toPng());
  const combo = combos.map((c) => ({
    label: `${c.part.id.split('.')[2]} / ${c.host.name.replace('Kestrel + ', '').replace('Kestrel', 'core')} ${c.slot.id}`,
    r: scene([...c.host.placed, ...c.placed], (r, ox, oy) => {
      const k = cutterKit;
      r.blit(k.raster, ox + toolLeft.x - k.pivot[0], oy + toolLeft.y - k.pivot[1]);
    }),
  }));
  writeFileSync(join(dir, 'combinations-4x.png'), sheetOf(combo, 4, 6).toPng());
  console.log(`wrote ${join(dir, 'parts-8x.png')} (${cells.length} pieces) and combinations-4x.png (${combo.length} placements)`);
}

if (errors.length > 0) {
  console.error(`shipbuilder mock-up failed:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}

// ---------------------------------------------------------------- the page's data block
const json = JSON.stringify(page).replace(/</g, '\\u003c');
const html = readFileSync(PAGE_PATH, 'utf8');
const open = '<script type="application/json" id="sb-data">';
const start = html.indexOf(open);
const end = html.indexOf('</script>', start);
if (start < 0 || end < 0) throw new Error(`${PAGE_PATH}: no data block (${open} … </script>)`);
const next = html.slice(0, start + open.length) + json + html.slice(end);
if (process.argv.includes('--check')) {
  if (next !== html) {
    console.error('docs/design/shipbuilder/mockup.html data is stale: run node tools/art/shipbuilder-mockup.ts');
    process.exit(1);
  }
  console.log(`shipbuilder mock-up ok: ${recipes.size} part recipes, ${combos.length} placements flush, page data current`);
} else {
  writeFileSync(PAGE_PATH, next);
  console.log(`shipbuilder mock-up ok: ${recipes.size} part recipes, ${combos.length} placements flush; page data ${Math.round(json.length / 1024)} KB written`);
}
