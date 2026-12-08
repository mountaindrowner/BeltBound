/**
 * node tools/qa/ward-fit-table.ts [hull ids...]
 *
 * Prints the wards fitted to each hull's real pixels (src/render/ship-extents.ts) beside the old box fit: the Arcshell
 * bubble's half-axes (old: the sprite's half-size plus 2 px) and the ripple ward's corner radius (old: half the sprite's
 * longer side plus 5 px), with the composed ship's reach. The hull is composed as the flight scene composes it: the hull
 * sprite, an autocannon kit on every weapon slot (each gun over its arcs) and the signature magic piece. Offline.
 */
import { bundledContent } from '../../src/content/bundled.ts';
import { arcsContain, gunArcs } from '../../src/domain/arc-set.ts';
import type { AssetRegistry } from '../../src/render/asset-registry.ts';
import { gunPose } from '../../src/render/gun-pose.ts';
import { bubbleAxes } from '../../src/render/shield-look.ts';
import { sheetPart, shipExtents, sweepAngles, wardEllipse, wardHex, type AlphaMask, type ExtentPart } from '../../src/render/ship-extents.ts';
import { magicLook, magicSheet } from '../../src/render/ship-magic.ts';
import { SPELL_FX } from '../../src/render/spell-fx.ts';
import { kitPlacements, seatedKit } from '../../src/render/weapon-mounts.ts';
import { buildArt } from '../art/lib/build.ts';

const art = buildArt();
const content = bundledContent();
const registry = art.json.get('registry.json') as AssetRegistry;
const maskOf = (id: string): AlphaMask => {
  const r = art.sprites.get(id)!.raster;
  const opaque = new Uint8Array(r.width * r.height);
  for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) opaque[y * r.width + x] = r.alpha(x, y) > 0 ? 1 : 0;
  return { w: r.width, h: r.height, opaque };
};
const kit = content.modules.get('module.weapon.autocannon-mk1')!.kit!;
const ids = process.argv.length > 2 ? process.argv.slice(2) : [...content.hulls.keys()];
console.log('| Hull | Sprite | Reach | Bubble old → new (rx × ry) | Ripple ward old → new (r) |');
console.log('|---|---|---|---|---|');
for (const id of ids) {
  const hull = content.hulls.get(id);
  if (!hull) throw new Error(`no hull ${id}`);
  const meta = registry.sprites[hull.sprite]!;
  const parts: ExtentPart[] = [{ mask: maskOf(hull.sprite), pivot: meta.pivot, x: 0, y: 0, angles: [0] }];
  if (meta.magic) for (const fire of [undefined, 'ours', 'red', 'green'] as const) parts.push(sheetPart(magicSheet(meta.magic, magicLook(meta.magic, fire, fire === 'ours'))));
  const weapons = hull.slots.filter((s) => s.type === 'weapon');
  for (const p of kitPlacements(meta, weapons.map((s) => ({ slot: s.id, kit, composite: false })))) {
    const slot = weapons.find((s) => s.id === p.slot)!;
    const seated = seatedKit(registry.sprites, p.kit, slot.seat, slot.mount ?? null);
    const arcs = slot.mount ? (slot.arcs ?? gunArcs(content.combat, slot.mount, slot.clear ?? content.combat.mounts[slot.mount].arcs)) : null;
    if (seated.base) parts.push({ mask: maskOf(seated.base.sprite), pivot: seated.base.pivot, x: p.x, y: p.y, angles: [0] });
    if (seated.gun) parts.push({ mask: maskOf(seated.gun.sprite), pivot: seated.gun.pivot, x: p.x, y: p.y, angles: arcs ? sweepAngles((a) => arcsContain(arcs, a), gunPose(arcs, null).aim) : [0] });
  }
  const ext = shipExtents(parts);
  const old = bubbleAxes(meta.size[0], meta.size[1], 2);
  const now = wardEllipse(ext);
  const oldHex = Math.max(meta.size[0], meta.size[1]) / 2 + SPELL_FX.wardGap;
  const hex = wardHex(ext, SPELL_FX.wardTilt, SPELL_FX.wardHeight);
  console.log(`| ${id} | ${meta.size[0]}×${meta.size[1]} | ${hex.reach.toFixed(1)} | ${old.rx}×${old.ry} → ${now.rx}×${now.ry} | ${oldHex} → ${hex.r} |`);
}
