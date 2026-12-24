import type { HudIcon } from '../application/selectors.ts';
import { magicLook, magicSheet, SIGNATURE, type MagicSheet, type RegistryMagic } from '../render/ship-magic.ts';
import type { ShipPicture } from '../render/ship-picture.ts';

/**
 * HUD icons (M5-HUD-01): the pipeline icon sprites (`icon.hud.<name>.16|24`, art/recipes/icons) drawn straight out of
 * the compiled atlas as CSS backgrounds, one CSS pixel per art pixel (crisp at any whole device-pixel ratio), plus the
 * atlas picture of any sprite for the target info panel. Presentation only.
 */

export interface AtlasFrame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** One atlas page (M7-STATION-05: the sprite atlas has a second page for the later ports). */
interface Page {
  readonly url: string;
  readonly width: number;
  readonly height: number;
  readonly image: HTMLImageElement;
}

/** A frame and the page it is on. */
interface PagedFrame extends AtlasFrame {
  readonly page: Page;
}

interface Atlas {
  readonly frames: Map<string, PagedFrame>;
}

let atlas: Atlas | null = null;

function page(url: string, width: number, height: number): Page {
  const image = new Image();
  image.src = url;
  return { url, width, height, image };
}

/** Set once the atlas is known (main.ts, after loading the registry and its frame table): its first page. */
export function setIconAtlas(url: string, width: number, height: number, frames: Readonly<Record<string, { readonly frame: AtlasFrame }>>): void {
  const p = page(url, width, height);
  atlas = { frames: new Map(Object.entries(frames).map(([id, f]) => [id, { ...f.frame, page: p }])) };
  for (const node of document.querySelectorAll<HTMLElement>('[data-icon]')) paint(node);
}

/** A later page of the atlas (M7-STATION-05, registry `atlas.pages`): its sprites draw from its own image. */
export function addIconAtlasPage(url: string, width: number, height: number, frames: Readonly<Record<string, { readonly frame: AtlasFrame }>>): void {
  if (atlas === null) return;
  const p = page(url, width, height);
  for (const [id, f] of Object.entries(frames)) atlas.frames.set(id, { ...f.frame, page: p });
}

export type IconSize = 16 | 24;

/**
 * The atlas frames that can draw an icon at a size, best first. Goods icons (`res:<resource>`, M5-UI-02) exist at 16
 * only; a 24 box shows the 16 art centred, never scaled. A HUD icon falls back to its other size: a 24 box shows the
 * 16 art centred, and an icon drawn only at 24 for the buttons (BOARD, LURE, TOW, pause) shows its 24 art in a 16 line
 * rather than nothing (M6-FIX-01).
 */
export function iconFrameIds(name: string, size: IconSize): readonly string[] {
  if (!name) return [];
  if (name.startsWith('res:')) return [`icon.res.${name.slice(4)}.16`];
  return [`icon.hud.${name}.${size}`, `icon.hud.${name}.${size === 16 ? 24 : 16}`];
}

function paint(node: HTMLElement): void {
  const name = node.dataset['icon'];
  const size: IconSize = node.dataset['size'] === '24' ? 24 : 16;
  const ids = iconFrameIds(name ?? '', size);
  let f: PagedFrame | undefined;
  for (const id of ids) {
    f = atlas?.frames.get(id);
    if (f) break;
  }
  node.style.width = `${size}px`;
  node.style.height = `${size}px`;
  if (!atlas || !f) {
    node.style.backgroundImage = '';
    return;
  }
  // A smaller frame keeps the box's footprint with a margin (the atlas round it must not show).
  const inset = Math.max(0, Math.floor((size - f.w) / 2));
  node.style.width = `${f.w}px`;
  node.style.height = `${f.h}px`;
  node.style.margin = inset > 0 ? `${inset}px` : '';
  node.style.backgroundImage = `url("${f.page.url}")`;
  node.style.backgroundSize = `${f.page.width}px ${f.page.height}px`;
  node.style.backgroundPosition = `-${f.x}px -${f.y}px`;
}

/** An icon element (decorative: the words or label that go with it carry the meaning). */
export function icon(name: HudIcon | `res:${string}`, size: IconSize = 16, extra = ''): HTMLElement {
  const node = document.createElement('i');
  node.className = `ico${extra ? ` ${extra}` : ''}`;
  node.setAttribute('aria-hidden', 'true');
  setIcon(node, name, size);
  return node;
}

/** Point an icon element at another icon (no work when it already shows it); `sigil-*` are the spell sigils' icons (content/sigils.json). */
export function setIcon(node: HTMLElement, name: HudIcon | `res:${string}` | `sigil-${string}`, size: IconSize = 16): void {
  if (node.dataset['icon'] === name && node.dataset['size'] === String(size) && node.style.backgroundImage !== '') return;
  node.dataset['icon'] = name;
  node.dataset['size'] = String(size);
  paint(node);
}

/** Hull signature magic by sprite (Magitech R2b): drawn still round a ship picture, its far half behind the hull. */
let magic: ReadonlyMap<string, { readonly pivot: readonly [number, number]; readonly magic: RegistryMagic }> = new Map();
const stills = new Map<string, MagicSheet>();

/** Set once the registry is known (main.ts). */
export function setIconMagic(sprites: Readonly<Record<string, { readonly pivot: readonly [number, number]; readonly magic?: RegistryMagic }>>): void {
  magic = new Map(Object.entries(sprites).flatMap(([id, s]) => (s.magic ? [[id, { pivot: s.pivot, magic: s.magic }] as const] : [])));
  stills.clear();
}

/** Whose colours a picture's magic shows: the hull's own (shipyard, codex, a target) or ours (your own ship). */
export type PictureMagic = 'own' | 'ours';

/**
 * Draw a sprite's signature piece in its still (Reduce motion) pose: `layer` far before the hull, near after it. (ox,
 * oy) is the sprite's top-left in canvas pixels and `k` canvas pixels per sprite pixel.
 */
function drawMagic(ctx: CanvasRenderingContext2D, id: string, who: PictureMagic, layer: 'far' | 'near', ox: number, oy: number, k: number): void {
  const m = magic.get(id);
  if (!m) return;
  const key = `${id}|${who}`;
  let sheet = stills.get(key);
  if (!sheet) {
    sheet = magicSheet(m.magic, magicLook(m.magic, who === 'ours' ? 'ours' : undefined, true));
    stills.set(key, sheet);
  }
  const cells = (layer === 'far' ? sheet.far : sheet.near)[SIGNATURE.still]!;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i]!;
    if (c === 0) continue;
    const x = m.pivot[0] + sheet.x + (i % sheet.w);
    const y = m.pivot[1] + sheet.y + Math.floor(i / sheet.w);
    ctx.fillStyle = `#${(c & 0xffffff).toString(16).padStart(6, '0')}`;
    ctx.fillRect(ox + x * k, oy + y * k, k, k);
  }
}

/** Whether the atlas has a sprite (the info panel falls back to the kind icon). */
export function hasSprite(id: string): boolean {
  return atlas?.frames.has(id) === true;
}

/**
 * Draw a sprite from the atlas into a canvas `box` CSS pixels square, at the largest whole scale that fits, at most 4x (never
 * smoothed; a sprite larger than the box is drawn at 1x and cropped round its middle). Returns false when there is no
 * such sprite.
 */
export function drawSprite(canvas: HTMLCanvasElement, id: string, box: number, who: PictureMagic = 'own', after?: (ctx: CanvasRenderingContext2D) => void): boolean {
  const f = atlas?.frames.get(id);
  const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
  canvas.width = box * dpr;
  canvas.height = box * dpr;
  canvas.style.width = `${box}px`;
  canvas.style.height = `${box}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx || !atlas || !f) return false;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // Whole pixels only, and no larger than 4x (a small beacon blown up to a dozen times its size reads as noise).
  const k = Math.max(1, Math.min(4, Math.floor((box - 16) / Math.max(f.w, f.h))));
  const draw = (): void => {
    const w = f.w * k * dpr;
    const h = f.h * k * dpr;
    const ox = Math.round((canvas.width - w) / 2);
    const oy = Math.round((canvas.height - h) / 2);
    drawMagic(ctx, id, who, 'far', ox, oy, k * dpr);
    ctx.drawImage(f.page.image, f.x, f.y, f.w, f.h, ox, oy, w, h);
    drawMagic(ctx, id, who, 'near', ox, oy, k * dpr);
    // A last pass over the drawn pixels (the Hangar's livery repaint, M8-ENDGAME U2), once the sprite is on the canvas.
    after?.(ctx);
  };
  if (f.page.image.complete) draw();
  else f.page.image.addEventListener('load', draw, { once: true });
  return true;
}

/**
 * Draw a sprite into a canvas `w`x`h` CSS pixels at exactly `scale` device pixels per sprite pixel (a whole number, so
 * every pixel stays square and sharp at any device pixel ratio), centred (M6-UI-MOBILE-01: the Workshop's ship). `dpr`
 * is the whole device pixel ratio the canvas is sized for. A hull's signature magic (Magitech R2b) is drawn round it,
 * still, in `who`'s colours; `after` is a last pass over the drawn pixels (a livery's repaint). Returns false when there
 * is no such sprite.
 */
export function drawSpriteScaled(canvas: HTMLCanvasElement, id: string, w: number, h: number, scale: number, dpr: number, who: PictureMagic = 'own', after?: (ctx: CanvasRenderingContext2D) => void): boolean {
  const f = atlas?.frames.get(id);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx || !atlas || !f) return false;
  ctx.imageSmoothingEnabled = false;
  const draw = (): void => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const ox = Math.round((canvas.width - f.w * scale) / 2);
    const oy = Math.round((canvas.height - f.h * scale) / 2);
    drawMagic(ctx, id, who, 'far', ox, oy, scale);
    ctx.drawImage(f.page.image, f.x, f.y, f.w, f.h, ox, oy, f.w * scale, f.h * scale);
    drawMagic(ctx, id, who, 'near', ox, oy, scale);
    // A last pass over the drawn pixels (the exhibition's livery repaint, M8-ENDGAME Z1), as drawSprite's.
    after?.(ctx);
  };
  if (f.page.image.complete) draw();
  else f.page.image.addEventListener('load', draw, { once: true });
  return true;
}

/** What `drawShipParts` draws of a ship: everything, everything but one slot's part, or that part alone. */
export type ShipShow = { readonly kind: 'all' } | { readonly kind: 'without'; readonly slot: string } | { readonly kind: 'only'; readonly slot: string };

/**
 * A ship with what is fitted on it (M6-UI-STATION, src/render/ship-picture.ts), drawn into a canvas at exactly `scale`
 * device pixels per sprite pixel: `pad` sprite pixels round the hull leave room for guns that overhang it. In flight's
 * order: the magic piece's far half, the hull (then `after`, a livery's repaint, on the hull alone: guns keep their own
 * paint, as in flight), deck kits, the magic's near half, cutters and guns. Returns false when the atlas lacks the hull.
 */
export function drawShipParts(canvas: HTMLCanvasElement, ship: ShipPicture, scale: number, dpr: number, pad: number, show: ShipShow = { kind: 'all' }, who: PictureMagic = 'ours', after?: (ctx: CanvasRenderingContext2D) => void): boolean {
  const hull = atlas?.frames.get(ship.hull);
  canvas.width = (ship.size[0] + 2 * pad) * scale;
  canvas.height = (ship.size[1] + 2 * pad) * scale;
  canvas.style.width = `${canvas.width / dpr}px`;
  canvas.style.height = `${canvas.height / dpr}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx || !atlas || !hull) return false;
  ctx.imageSmoothingEnabled = false;
  const parts = ship.parts.filter((p) => (show.kind === 'all' ? true : show.kind === 'only' ? p.slot === show.slot : p.slot !== show.slot)).flatMap((p) => {
    const f = atlas!.frames.get(p.sprite);
    return f ? [{ p, f }] : [];
  });
  const ox = pad * scale;
  const oy = pad * scale;
  const draw = (): void => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const part = ({ p, f }: (typeof parts)[number]): void => {
      ctx.drawImage(f.page.image, f.x, f.y, f.w, f.h, ox + (ship.pivot[0] + p.x) * scale, oy + (ship.pivot[1] + p.y) * scale, f.w * scale, f.h * scale);
    };
    if (show.kind !== 'only') {
      drawMagic(ctx, ship.hull, who, 'far', ox, oy, scale);
      ctx.drawImage(hull.page.image, hull.x, hull.y, hull.w, hull.h, ox, oy, hull.w * scale, hull.h * scale);
      after?.(ctx);
    }
    for (const q of parts) if (q.p.layer === 'deck') part(q);
    if (show.kind !== 'only') drawMagic(ctx, ship.hull, who, 'near', ox, oy, scale);
    for (const q of parts) if (q.p.layer === 'gun') part(q);
  };
  // The atlas has several pages (M7-STATION-05): wait for every page this ship is on.
  const waiting = [...new Set([hull.page.image, ...parts.map((q) => q.f.page.image)])].filter((i) => !i.complete);
  if (waiting.length === 0) draw();
  else {
    let left = waiting.length;
    for (const image of waiting) image.addEventListener('load', () => { if (--left === 0) draw(); }, { once: true });
  }
  return true;
}

/** Draw one sprite alone into a canvas its own size, `scale` device pixels per sprite pixel (a part's picture, a part in the air). */
export function drawPart(canvas: HTMLCanvasElement, id: string, scale: number, dpr: number): boolean {
  const f = atlas?.frames.get(id);
  if (!f) return false;
  return drawSpriteScaled(canvas, id, (f.w * scale) / dpr, (f.h * scale) / dpr, scale, dpr, 'ours');
}

/** A sprite's size in the atlas (sprite pixels), or null when it has none. */
export function spriteSize(id: string): readonly [number, number] | null {
  const f = atlas?.frames.get(id);
  return f ? [f.w, f.h] : null;
}
