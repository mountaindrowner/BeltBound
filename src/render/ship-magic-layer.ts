import Phaser from 'phaser';
import type { RegistryPose } from './asset-registry.ts';
import { magicFrame, magicSheet, SIGNATURE_FRAMES, type MagicLook, type MagicSheet, type RegistryMagic, lookKey } from './ship-magic.ts';

/**
 * The Phaser side of a hull's signature magic (Magitech R2b, rules in src/render/ship-magic.ts). Per ship two images
 * that share the hull's pivot and heading: the far half (a ring's back) just below the hull sprite, the near half just
 * above it, so a ring visibly passes behind the hull. Their frames are built once per hull and look into one RGBA
 * sheet each (`fx.magic.<sprite>.<look>.far|near`), which outlives scene restarts; each frame only picks a frame and
 * moves two images, so a long flight allocates nothing. Render memory only: it never touches game state.
 */

/** Frame names "0".."48", made once. */
const FRAME_NAMES: readonly string[] = Array.from({ length: SIGNATURE_FRAMES }, (_, i) => String(i));
const COLS = 7;

/** The sheet texture for one layer of a built piece (made on first use). */
function sheetTexture(scene: Phaser.Scene, key: string, sheet: MagicSheet, layer: 'far' | 'near'): boolean {
  if (scene.textures.exists(key)) return true;
  const frames = layer === 'far' ? sheet.far : sheet.near;
  if (!frames.some((f) => f.some((c) => c !== 0))) return false;
  const rows = Math.ceil(SIGNATURE_FRAMES / COLS);
  const W = sheet.w * COLS;
  const H = sheet.h * rows;
  const bytes = new Uint8Array(W * H * 4);
  frames.forEach((f, n) => {
    const ox = (n % COLS) * sheet.w;
    const oy = Math.floor(n / COLS) * sheet.h;
    for (let i = 0; i < f.length; i++) {
      const c = f[i]!;
      if (c === 0) continue;
      const x = ox + (i % sheet.w);
      const y = oy + Math.floor(i / sheet.w);
      const j = (y * W + x) * 4;
      bytes[j] = (c >> 16) & 255;
      bytes[j + 1] = (c >> 8) & 255;
      bytes[j + 2] = c & 255;
      bytes[j + 3] = 255;
    }
  });
  const texture = scene.textures.addUint8Array(key, bytes, W, H);
  if (!texture) return false;
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  for (let n = 0; n < SIGNATURE_FRAMES; n++) texture.add(FRAME_NAMES[n]!, 0, (n % COLS) * sheet.w, Math.floor(n / COLS) * sheet.h, sheet.w, sheet.h);
  return true;
}

/** Built sheets by sprite and look, shared by every ship of one hull. */
const SHEETS = new Map<string, MagicSheet>();

function place(img: Phaser.GameObjects.Image | null, frame: string, x: number, y: number, heading: number, alpha: number): void {
  if (!img) return;
  if (img.frame.name !== frame) img.setFrame(frame);
  img.setPosition(x, y).setRotation(heading).setAlpha(alpha).setVisible(true);
}

/** One ship's signature piece in flight (or on a review page). */
export class ShipMagicPieces {
  private readonly far: Phaser.GameObjects.Image | null;
  private readonly near: Phaser.GameObjects.Image | null;
  /** The pivot-relative point the pose shift is read at (the piece's middle). */
  private readonly ax: number;
  private readonly ay: number;
  get anchorX(): number {
    return this.ax;
  }
  get anchorY(): number {
    return this.ay;
  }
  private readonly seed: number;
  private readonly scene: Phaser.Scene;
  private readonly hull: Phaser.GameObjects.GameObject;
  /** A stone or a ring stands off the hull (over deck kits); a seam or spots are set into it (under them). */
  private readonly floats: boolean;

  constructor(scene: Phaser.Scene, spriteId: string, magic: RegistryMagic, look: MagicLook, hull: Phaser.GameObjects.GameObject, seed: number) {
    const key = `fx.magic.${spriteId}.${lookKey(look)}`;
    let sheet = SHEETS.get(key);
    if (!sheet) {
      sheet = magicSheet(magic, look);
      SHEETS.set(key, sheet);
    }
    this.ax = sheet.x + sheet.w / 2;
    this.ay = sheet.y + sheet.h / 2;
    this.seed = seed;
    this.scene = scene;
    this.hull = hull;
    this.floats = magic.piece.kind === 'stone' || magic.piece.kind === 'ring';
    // The image's origin is the hull's pivot, so it turns with the hull about the same point.
    const make = (layer: 'far' | 'near'): Phaser.GameObjects.Image | null => {
      const k = `${key}.${layer}`;
      if (!sheetTexture(scene, k, sheet, layer)) return null;
      const img = scene.add.image(0, 0, k, FRAME_NAMES[0]).setOrigin(-sheet.x / sheet.w, -sheet.y / sheet.h).setVisible(false);
      if (layer === 'far') scene.children.moveBelow(img as Phaser.GameObjects.GameObject, hull);
      else scene.children.moveAbove(img as Phaser.GameObjects.GameObject, hull);
      return img;
    };
    this.far = make('far');
    this.near = make('near');
  }

  /**
   * Place the piece for this frame: the hull's drawn position (with its knock-back) and quantised heading, the pose
   * (a piece on a moving part rides it), alpha, and whether it shows. Reduce motion holds the still pose. `moved`
   * (M7-SHIP-LIFE-POLISH, a living hull): how the hull pixel under the piece's middle moves, lean included, used in
   * place of the part boxes in `pose`.
   */
  update(x: number, y: number, heading: number, pose: RegistryPose | undefined, alpha: number, shown: boolean, nowMs: number, still: boolean, moved: { readonly dx: number; readonly dy: number } | null = null): void {
    if (!shown) {
      this.far?.setVisible(false);
      this.near?.setVisible(false);
      return;
    }
    let dx = moved?.dx ?? 0;
    let dy = moved?.dy ?? 0;
    if (pose && moved === null) {
      for (let i = 0; i < pose.shifts.length; i++) {
        const r = pose.shifts[i]!;
        if (this.ax >= r[0] && this.ax <= r[0] + r[2] && this.ay >= r[1] && this.ay <= r[1] + r[3]) {
          dx = r[4];
          dy = r[5];
          break;
        }
      }
    }
    const c = Math.cos(heading);
    const s = Math.sin(heading);
    const px = Math.round(x + dx * c - dy * s);
    const py = Math.round(y + dx * s + dy * c);
    const frame = FRAME_NAMES[magicFrame(nowMs, this.seed, still)]!;
    place(this.far, frame, px, py, heading, alpha);
    place(this.near, frame, px, py, heading, alpha);
  }

  /**
   * Put the halves back round the hull after the scene has re-stacked it: the far half under, the near half over it.
   * With `top` a floating piece (stone, ring) goes over everything raised so far (the deck kits); an inlaid one (seam,
   * spots) stays on the hull, under them.
   */
  raise(top = false): void {
    if (this.far) this.scene.children.moveBelow(this.far as Phaser.GameObjects.GameObject, this.hull);
    if (!this.near) return;
    if (top && this.floats) this.scene.children.bringToTop(this.near);
    else this.scene.children.moveAbove(this.near as Phaser.GameObjects.GameObject, this.hull);
  }

  destroy(): void {
    this.far?.destroy();
    this.near?.destroy();
  }
}
