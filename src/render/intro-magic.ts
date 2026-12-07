import type { Painter } from './cinematic.ts';
import { lookKey, magicFrame, magicLook, magicSheet, SIGNATURE_FRAMES, type MagicSheet, type RegistryMagic } from './ship-magic.ts';

/**
 * The hull signature piece (Magitech R2b, src/render/ship-magic.ts) on the ships of the title screen and the story
 * intro (owner, 2026-12-07: "the opening scenes should" show the pieces). The intro is Canvas 2D (src/render/cinematic.ts),
 * so this is the canvas twin of src/render/ship-magic-layer.ts: the same built frames (`magicSheet`, 48 loop frames and
 * the still), the same clock (`magicFrame`), drawn on the hull's pivot by the same quarter turn as the hull sprite, the
 * far half before the hull and the near half after it. Under Reduce motion the still frame holds.
 *
 * Each layer is put once into an offscreen strip (frames side by side) per hull, look and shade; a frame then costs one
 * drawImage. Presentation only: nothing here reads or changes game state, and no sprite pixel changes.
 */

/** Whose magic an intro ship wears: ours (your Kestrel: the prism glint), a civilian's (violet, no glint), the Red Wake's. */
export type IntroFlier = 'ours' | 'civilian' | 'red';

/** The look a ship wears by who flies it, as in flight (src/render/magic-palette.ts `flierMagic`). */
export function introLook(meta: RegistryMagic, who: IntroFlier): ReturnType<typeof magicLook> {
  return who === 'red' ? magicLook(meta, 'red', false) : magicLook(meta, 'ours', who === 'ours');
}

/** Which frame shows `t` seconds into a scene (`seed` puts ships of one hull out of step); the still under Reduce motion. */
export function introFrame(t: number, seed: number, reduced: boolean): number {
  return magicFrame(t * 1000, seed, reduced);
}

/**
 * One layer of a built sheet as RGBA rows, its frames side by side (frame n starts at x = n * sheet.w), hard alpha only.
 * Null when the layer is empty in every frame (a stone has no far half).
 */
export function pieceStrip(sheet: MagicSheet, layer: 'far' | 'near'): Uint8ClampedArray<ArrayBuffer> | null {
  const frames = layer === 'far' ? sheet.far : sheet.near;
  if (!frames.some((f) => f.some((c) => c !== 0))) return null;
  const W = sheet.w * SIGNATURE_FRAMES;
  const out = new Uint8ClampedArray(W * sheet.h * 4);
  frames.forEach((f, n) => {
    for (let i = 0; i < f.length; i++) {
      const c = f[i]!;
      if (c === 0) continue;
      const j = ((Math.floor(i / sheet.w) * W) + n * sheet.w + (i % sheet.w)) * 4;
      out[j] = (c >> 16) & 255;
      out[j + 1] = (c >> 8) & 255;
      out[j + 2] = c & 255;
      out[j + 3] = 255;
    }
  });
  return out;
}

/** Built sheets and their strips (null: nothing to draw), shared by every intro ship of one hull and look. */
const SHEETS = new Map<string, MagicSheet>();
const STRIPS = new Map<string, HTMLCanvasElement | null>();

function strip(key: string, sheet: MagicSheet, layer: 'far' | 'near', step: number): HTMLCanvasElement | null {
  const k = `${key}|${layer}|${step}`;
  const known = STRIPS.get(k);
  if (known !== undefined) return known;
  const rgba = pieceStrip(sheet, layer);
  let canvas: HTMLCanvasElement | null = null;
  if (rgba) {
    canvas = document.createElement('canvas');
    canvas.width = sheet.w * SIGNATURE_FRAMES;
    canvas.height = sheet.h;
    const g = canvas.getContext('2d')!;
    g.putImageData(new ImageData(rgba, canvas.width, canvas.height), 0, 0);
    // Lights out or far away: the same flat navy the Painter lays over a shaded hull, on the piece's own pixels only.
    if (step > 0) {
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = step / 10;
      g.fillStyle = '#080D19';
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
  }
  STRIPS.set(k, canvas);
  return canvas;
}

/**
 * Draw one layer of a hull's piece with its pivot at (x, y), turned clockwise by `quarter` quarter turns like the hull
 * sprite (src/render/cinematic.ts `spriteAt`). `shade` darkens it with the hull. Nothing when the sprite has no piece.
 */
export function drawPiece(p: Painter, id: string, layer: 'far' | 'near', x: number, y: number, quarter: number, t: number, reduced: boolean, who: IntroFlier, seed = 0, shade = 0): void {
  const meta = p.assets.registry.sprites[id]?.magic;
  if (!meta) return;
  const look = introLook(meta, who);
  const key = `${id}|${lookKey(look)}`;
  let sheet = SHEETS.get(key);
  if (!sheet) {
    sheet = magicSheet(meta, look);
    SHEETS.set(key, sheet);
  }
  const step = shade > 0 ? Math.max(1, Math.min(8, Math.round(shade * 8))) : 0;
  const img = strip(key, sheet, layer, step);
  if (!img) return;
  const frame = introFrame(t, seed, reduced);
  const ctx = p.ctx;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  const q = ((quarter % 4) + 4) % 4;
  if (q !== 0) ctx.rotate((q * Math.PI) / 2);
  ctx.drawImage(img, frame * sheet.w, 0, sheet.w, sheet.h, sheet.x, sheet.y, sheet.w, sheet.h);
  ctx.restore();
}
