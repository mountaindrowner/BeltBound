import type { IllustrationsDef } from '../domain/content-types.ts';
import type { AssetRegistry, RegistryFont, RegistryImage } from '../render/asset-registry.ts';

/**
 * Bespoke illustrations (M6-ART-WORLD): dock backdrops behind the docked screens, item illustrations in item details,
 * the peoples' field-guide plates in the Codex and two glyph fonts (Klykk Clicktrade for translator garble, the Silent
 * Vault's relic glyphs). Resolved from content/illustrations.json against the compiled art registry. Presentation only:
 * nothing here reads or changes game state. A missing image or font resolves to null, and the screen keeps its plain look.
 */

export interface IllustrationArt {
  readonly id: string;
  readonly src: string;
  readonly width: number;
  readonly height: number;
}

export interface GlyphFont {
  readonly id: string;
  readonly family: string;
  readonly src: string;
}

type ArtImages = Pick<AssetRegistry, 'scenes'> & Partial<Pick<AssetRegistry, 'items' | 'plates' | 'fonts'>>;

/** A registry file path the runtime may load: relative, inside the asset directory. */
function isAssetPath(file: string): boolean {
  return file.length > 0 && !/^[a-z][a-z0-9+.-]*:/i.test(file) && !file.startsWith('/') && !file.split('/').includes('..');
}

export class IllustrationBook {
  private readonly defs: IllustrationsDef;
  private readonly reg: ArtImages;
  private readonly base: string;

  constructor(defs: IllustrationsDef | undefined, registry: ArtImages | undefined, base = 'assets/') {
    this.defs = defs ?? { dockBackdrops: new Map(), items: new Map(), plates: new Map(), fonts: [] };
    this.reg = registry ?? { scenes: {} };
    this.base = base;
  }

  private image(set: Readonly<Record<string, RegistryImage>> | undefined, id: string | undefined): IllustrationArt | null {
    if (id === undefined) return null;
    const img = set?.[id];
    if (!img || !isAssetPath(img.file)) return null;
    return { id, src: this.base + img.file, width: img.width, height: img.height };
  }

  /** The station's dock backdrop (480x270, opaque), or null. */
  backdrop(station: string | null): IllustrationArt | null {
    return station === null ? null : this.image(this.reg.scenes, this.defs.dockBackdrops.get(station));
  }

  /** A resource's item illustration (64x64), or null (its small icon stays). */
  item(resource: string): IllustrationArt | null {
    return this.image(this.reg.items, this.defs.items.get(resource));
  }

  /** A people's field-guide plate (128x128), or null. */
  plate(species: string): IllustrationArt | null {
    return this.image(this.reg.plates, this.defs.plates.get(species));
  }

  private font(match: (f: IllustrationsDef['fonts'][number]) => boolean): GlyphFont | null {
    const def = this.defs.fonts.find(match);
    if (!def) return null;
    const file: RegistryFont | undefined = this.reg.fonts?.[def.font];
    if (!file || !isAssetPath(file.file)) return null;
    return { id: def.font, family: def.family, src: this.base + file.file };
  }

  /** The glyph font a people's translator garble is drawn in (Klykk: Clicktrade), or null. */
  speechFont(species: string | null): GlyphFont | null {
    return species === null ? null : this.font((f) => f.species.includes(species));
  }

  /** The glyph font of a language (the phrase glyphs in the Codex and on a hail), or null. */
  languageFont(language: string): GlyphFont | null {
    return this.font((f) => f.language === language);
  }

  /** The relic glyphs of a vault, or null. */
  vaultFont(vault: string): GlyphFont | null {
    return this.font((f) => f.vault === vault);
  }

  /** Every glyph font that has a compiled file, for registering with the page once at boot. */
  fonts(): readonly GlyphFont[] {
    return this.defs.fonts.map((d) => this.font((f) => f.font === d.font)).filter((f): f is GlyphFont => f !== null);
  }
}

/** The people a dialogue speaker belongs to, from their portrait id (`portrait.<people>.<name>`), as a species id. */
export function speakerSpecies(portrait: string | null): string | null {
  const m = portrait === null ? null : /^portrait\.([a-z0-9-]+)\./.exec(portrait);
  return m ? `species.${m[1]}` : null;
}

/**
 * Register the bundled glyph fonts with the page (offline: the files ship in the asset directory). Failures only
 * leave the fallback font in place; readable text is always beside glyph text.
 */
export function registerGlyphFonts(book: IllustrationBook): void {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined') return;
  for (const f of book.fonts()) {
    const face = new FontFace(f.family, `url(${f.src})`, { display: 'block' });
    document.fonts.add(face);
    void face.load().catch(() => undefined);
  }
}
