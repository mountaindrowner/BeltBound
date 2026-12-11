/**
 * The sprite atlas's later pages (M7-STATION-05). The first page (`atlas.image`) was nearly full, so the art pipeline
 * puts newer large sprites on further pages (`atlas.pages`, `atlasPage` on each recipe). Each page loads as its own
 * Phaser atlas and is then joined into the 'sprites' texture as another source, so every sprite still draws as
 * `add.image(x, y, 'sprites', id)`. Lighting maps each page to its own light image (`pageLights`). Presentation only.
 */
import type Phaser from 'phaser';
import type { AssetRegistry } from './asset-registry.ts';

/** The texture key a later page loads under (page numbers count from 1, as `atlasPage` does). */
export function pageKey(page: number): string {
  return `sprites-page-${page}`;
}

/** The texture key of a later page's light data (its normal-mapped variant when `normal`). */
export function pageLightKey(page: number, normal: boolean): string {
  return `${pageKey(page)}-light${normal ? '-normal' : ''}`;
}

/** Queue every later page's atlas and light images (the loader's path must already be `assets/`). */
export function loadAtlasPages(load: Phaser.Loader.LoaderPlugin, textures: Phaser.Textures.TextureManager, registry: AssetRegistry, normalMaps: boolean): void {
  (registry.atlas.pages ?? []).forEach((p, i) => {
    const n = i + 1;
    if (!textures.exists(pageKey(n))) load.atlas(pageKey(n), p.image, p.data);
    if (!textures.exists(pageLightKey(n, false))) load.image(pageLightKey(n, false), p.light);
    if (normalMaps && p.lightNormal && !textures.exists(pageLightKey(n, true))) load.image(pageLightKey(n, true), p.lightNormal);
  });
}

/**
 * Join the loaded pages into the 'sprites' texture: each page's image becomes another source of it, and each of its
 * frames a frame of 'sprites' on that source. Safe to call again (a frame already there is left alone). Returns the
 * page numbers joined, in order.
 */
export function joinAtlasPages(textures: Phaser.Textures.TextureManager, registry: AssetRegistry): number[] {
  const joined: number[] = [];
  if (!textures.exists('sprites')) return joined;
  const sprites = textures.get('sprites');
  (registry.atlas.pages ?? []).forEach((_, i) => {
    const n = i + 1;
    if (!textures.exists(pageKey(n))) return;
    const page = textures.get(pageKey(n));
    const source = page.source[0]!;
    let index = sprites.source.indexOf(source);
    if (index < 0) {
      sprites.source.push(source);
      index = sprites.source.length - 1;
    }
    for (const name of page.getFrameNames()) {
      if (sprites.has(name)) continue;
      const f = page.get(name);
      sprites.add(name, index, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
    }
    joined.push(n);
  });
  return joined;
}

/** Each joined page's image with its light texture, for the sprite light pipeline. */
export function pageLights(textures: Phaser.Textures.TextureManager, registry: AssetRegistry, normal: boolean): { source: Phaser.Textures.TextureSource; light: Phaser.Textures.TextureSource }[] {
  const out: { source: Phaser.Textures.TextureSource; light: Phaser.Textures.TextureSource }[] = [];
  (registry.atlas.pages ?? []).forEach((_, i) => {
    const n = i + 1;
    if (!textures.exists(pageKey(n))) return;
    const lightKey = normal && textures.exists(pageLightKey(n, true)) ? pageLightKey(n, true) : pageLightKey(n, false);
    if (!textures.exists(lightKey)) return;
    out.push({ source: textures.get(pageKey(n)).source[0]!, light: textures.get(lightKey).source[0]! });
  });
  return out;
}
