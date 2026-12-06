import type Phaser from 'phaser';
import { SIDE_LOOKS, type ShotSide, type SideLook } from './weapon-fx.ts';

/**
 * Drawing the side-coded shots (src/render/weapon-fx.ts has the rules): bolts, beams, muzzle flashes and missiles,
 * in hard pixels and palette colours. Presentation only; reads nothing from the simulation.
 */

type G = Phaser.GameObjects.Graphics;

/**
 * One bolt `progress` (0..1) of the way from (x0, y0) to (x1, y1): ours a long dash, outlined violet, with a solid trail;
 * theirs a diamond head, outlined coral, with a broken trail. `core` is the weapon's own colour; `length` its dash.
 * `rimmed` (the player's own guns, M6-COMBAT-03): a dark rim under the outline and a longer, brighter trail. `look`:
 * the side's look, or a faction's magic look (weapon-fx.ts MAGIC_SHOT_LOOKS).
 */
export function drawBolt(g: G, side: ShotSide, x0: number, y0: number, x1: number, y1: number, progress: number, core: number, length: number, rimmed = false, slug = false, look: SideLook = SIDE_LOOKS[side]): void {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1;
  const ux = (x1 - x0) / d;
  const uy = (y1 - y0) / d;
  const hx = Math.round(x0 + ux * d * progress);
  const hy = Math.round(y0 + uy * d * progress);
  // The trail: a solid fading line (ours) or dots with gaps (theirs), behind the head.
  const trail = Math.min(d * progress, side === 'ours' ? (rimmed ? 16 : 10) : 12);
  if (look.trailStyle === 'solid') {
    if (trail > 1) g.lineStyle(rimmed ? 2 : 1, look.trail, rimmed ? 0.7 : 0.55).lineBetween(hx, hy, Math.round(hx - ux * trail), Math.round(hy - uy * trail));
  } else {
    for (let k = 4; k <= trail; k += 4) g.fillStyle(look.trail, 1 - k / 16).fillRect(Math.round(hx - ux * k), Math.round(hy - uy * k), 1, 1);
  }
  if (look.head === 'dash') {
    const len = Math.max(3, length);
    const tx = Math.round(hx - ux * len);
    const ty = Math.round(hy - uy * len);
    // The player's own: a dark rim first (5 px wide), so the dash stands off any sky.
    if (rimmed) g.lineStyle(5, look.rim, 1).lineBetween(tx, ty, hx, hy);
    // Outline first (3 px wide), the core on top (1 px): a pale dash in a teal border.
    g.lineStyle(3, look.outline, 1).lineBetween(tx, ty, hx, hy);
    g.lineStyle(1, core, 1).lineBetween(tx, ty, hx, hy);
    // A cannon's slug (M6-COMBAT-05): a hot 3-pixel head in the outline colour round a core square, so it reads heavy.
    if (slug) {
      if (rimmed) g.fillStyle(look.rim, 1).fillRect(hx - 2, hy - 2, 5, 5);
      g.fillStyle(look.outline, 1).fillRect(hx - 1, hy - 1, 3, 3);
      g.fillStyle(core, 1).fillRect(hx, hy, 1, 1);
    }
  } else {
    // A diamond: a coral border round a hot core pixel.
    g.fillStyle(look.rim, 1).fillRect(hx - 1, hy - 2, 3, 5).fillRect(hx - 2, hy - 1, 5, 3);
    g.fillStyle(look.outline, 1).fillRect(hx, hy - 2, 1, 5).fillRect(hx - 2, hy, 5, 1).fillRect(hx - 1, hy - 1, 3, 3);
    g.fillStyle(core, 1).fillRect(hx, hy, 1, 1);
  }
}

/**
 * A beam from (x0, y0) to (x1, y1): its own colour and core in the middle; edged on both sides by the side's outline,
 * solid for ours and broken (dashed) for theirs. `width` is the beam's own body. `rimmed` (the player's own guns): a
 * dark rim outside the outline on both sides.
 */
export function drawBeam(g: G, side: ShotSide, x0: number, y0: number, x1: number, y1: number, colour: number, core: number, width: number, alpha = 1, rimmed = false): void {
  const look = SIDE_LOOKS[side];
  const d = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / d;
  const ny = (x1 - x0) / d;
  const off = Math.max(1, Math.ceil(width / 2) + 1);
  for (const s of [-1, 1]) {
    const ox = Math.round(nx * off * s);
    const oy = Math.round(ny * off * s);
    if (rimmed) g.lineStyle(1, look.rim, alpha).lineBetween(x0 + Math.round(nx * (off + 1) * s), y0 + Math.round(ny * (off + 1) * s), x1 + Math.round(nx * (off + 1) * s), y1 + Math.round(ny * (off + 1) * s));
    if (look.trailStyle === 'solid') g.lineStyle(1, look.outline, alpha).lineBetween(x0 + ox, y0 + oy, x1 + ox, y1 + oy);
    else {
      const ux = (x1 - x0) / d;
      const uy = (y1 - y0) / d;
      for (let k = 0; k < d; k += 6) g.lineStyle(1, look.outline, alpha).lineBetween(Math.round(x0 + ox + ux * k), Math.round(y0 + oy + uy * k), Math.round(x0 + ox + ux * Math.min(d, k + 3)), Math.round(y0 + oy + uy * Math.min(d, k + 3)));
    }
  }
  g.lineStyle(width, colour, alpha).lineBetween(x0, y0, x1, y1);
  g.lineStyle(1, core, alpha).lineBetween(x0, y0, x1, y1);
}

/**
 * A muzzle flash at the gun: a pale cross (ours) or a coral star (theirs), `size` 1 (small) to 3 (the player's heavy
 * gun). `rimmed` (the player's own guns, M6-COMBAT-03): a dark-rimmed 5-pixel core and diagonal sparks, so your own
 * fire reads bigger than anything shot at you.
 */
export function drawFlash(g: G, side: ShotSide, x: number, y: number, size = 1, rimmed = false, look: SideLook = SIDE_LOOKS[side]): void {
  const r = 1 + size;
  if (rimmed) {
    g.fillStyle(look.rim, 1).fillRect(x - 3, y - 2, 7, 5).fillRect(x - 2, y - 3, 5, 7);
    g.fillStyle(look.outline, 1).fillRect(x - 2, y - 2, 5, 5);
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) g.fillRect(x + dx * (r - 1), y + dy * (r - 1), 1, 1);
  }
  g.fillStyle(look.flash, 1).fillRect(x - 1, y - 1, 3, 3);
  if (look.flashShape === 'cross') {
    g.fillStyle(look.outline, 1).fillRect(x - r - 1, y, 2, 1).fillRect(x + r, y, 2, 1).fillRect(x, y - r - 1, 1, 2).fillRect(x, y + r, 1, 2);
  } else {
    g.fillStyle(look.outline, 1);
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) g.fillRect(x + dx * r, y + dy * r, 1, 1);
  }
}

/**
 * A missile at (mx, my) flying `heading`: a fire trail behind it, solid (ours) or dotted (theirs); a dark rim, then the
 * side's outline round the head; a white head for ours, a hot one for theirs. A spore burst is a green clump instead.
 */
export function drawMissile(g: G, side: ShotSide, mx: number, my: number, heading: number, trail: number, spores: boolean): void {
  const look = SIDE_LOOKS[side];
  const hx = Math.sin(heading);
  const hy = -Math.cos(heading);
  for (let k = trail; k >= 1; k--) {
    if (look.trailStyle === 'broken' && k % 2 === 0) continue;
    g.fillStyle(spores ? (k % 2 ? 0x6d9257 : 0x41634a) : k % 2 ? 0xf08a3c : 0xffd27a, 1 - k / (trail + 2)).fillRect(Math.round(mx - hx * k * 2.5) - 1, Math.round(my - hy * k * 2.5) - 1, 2, 2);
  }
  g.fillStyle(0x080d19, 1).fillRect(mx - 3, my - 3, 7, 7);
  g.fillStyle(spores ? 0x6d9257 : look.outline, 1).fillRect(mx - 2, my - 2, 5, 5);
  g.fillStyle(spores ? 0xa8c56a : side === 'ours' ? 0xffffff : 0xffd6a8, 1).fillRect(mx - 1, my - 1, 3, 3);
}

/**
 * A bolt's shadow on the hull below it (a shot passing over, M6-COMBAT-04): a short dark dash `drop` pixels down the
 * screen from the bolt's head at `progress`, so the lifted bolt reads as above the ship.
 */
export function drawBoltShadow(g: G, x0: number, y0: number, x1: number, y1: number, progress: number, drop: number): void {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1;
  const ux = (x1 - x0) / d;
  const uy = (y1 - y0) / d;
  const hx = Math.round(x0 + ux * d * progress);
  const hy = Math.round(y0 + uy * d * progress) + drop;
  g.lineStyle(2, 0x080d19, 0.5).lineBetween(hx, hy, Math.round(hx - ux * 5), Math.round(hy - uy * 5));
}
