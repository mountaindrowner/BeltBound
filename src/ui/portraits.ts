import type { PortraitDef } from '../domain/content-types.ts';
import type { RegistryImage } from '../render/asset-registry.ts';
import { h } from './dom.ts';

/**
 * Dialogue portraits (ticket M5-ART-01): who wears which face, from content/portraits.json, resolved
 * against the compiled art registry. Presentation only. Portraits are drawn at whole CSS pixels per art
 * pixel (image-rendering: pixelated) so they stay crisp at any whole device-pixel ratio; small avatars
 * are a 1:1 crop around the face rather than a downscale.
 */

export interface PortraitArt {
  /** Registry id actually shown (`<base>.<expression>`; neutral when the asked-for expression is missing). */
  readonly id: string;
  readonly src: string;
  readonly width: number;
  readonly height: number;
  /** Face centre in art pixels, for small crops. */
  readonly face: readonly [number, number];
  readonly expression: string;
  /**
   * The shown expression's speaking frames (M7-WORLD-SPEAK-01), in cycle order: talk1 (half open) first. Only frames
   * the build has; empty keeps the face still while its speaker talks.
   */
  readonly talk: readonly { readonly id: string; readonly src: string }[];
}

/** Side of the square head crop used in lists and on the coach card, in CSS (= art) pixels. */
export const SMALL_PORTRAIT = 48;

export class PortraitBook {
  private readonly defs: ReadonlyMap<string, PortraitDef>;
  private readonly images: Readonly<Record<string, RegistryImage>>;
  private readonly base: string;

  constructor(defs: ReadonlyMap<string, PortraitDef>, images: Readonly<Record<string, RegistryImage>> | undefined, base = 'assets/') {
    this.defs = defs;
    this.images = images ?? {};
    this.base = base;
  }

  /** The portrait for a speaker and expression, falling back to their neutral face; null when they have none (or the art is missing). */
  art(speaker: string, expression: string | null = null): PortraitArt | null {
    const def = this.defs.get(speaker);
    if (!def || def.portrait === null || def.face === null) return null;
    for (const e of [expression ?? 'neutral', 'neutral']) {
      if (!def.expressions.includes(e)) continue;
      const id = `${def.portrait}.${e}`;
      const img = this.images[id];
      if (!img || !isAssetPath(img.file)) continue;
      const talk = (def.talk[e] ?? []).flatMap((frame) => {
        const t = this.images[`${id}.${frame}`];
        // A frame of another size would jump the bust; it is left out like a missing one.
        return t && isAssetPath(t.file) && t.width === img.width && t.height === img.height ? [{ id: `${id}.${frame}`, src: this.base + t.file }] : [];
      });
      return { id, src: this.base + img.file, width: img.width, height: img.height, face: def.face, expression: e, talk };
    }
    return null;
  }

  /**
   * A portrait by its base id rather than a speaker (the pilot's faces, M6-PILOT-01): `<base>.neutral`, or the bare
   * id; null while the art is missing (the picker then shows a placeholder frame).
   */
  byId(base: string): { readonly id: string; readonly src: string; readonly width: number; readonly height: number } | null {
    for (const id of [`${base}.neutral`, base]) {
      const img = this.images[id];
      if (img && isAssetPath(img.file)) return { id, src: this.base + img.file, width: img.width, height: img.height };
    }
    return null;
  }

  /** A speaker's portrait base id (`portrait.<people>.<name>`), or null: says which people they belong to. */
  portraitOf(speaker: string): string | null {
    return this.defs.get(speaker)?.portrait ?? null;
  }

  /** Why a speaker shows no face (an intentional "no portrait" entry), or null. */
  reason(speaker: string): string | null {
    return this.defs.get(speaker)?.reason ?? null;
  }
}

/** A registry file path the runtime may load: relative, inside the asset directory. */
function isAssetPath(file: string): boolean {
  return file.length > 0 && !/^[a-z][a-z0-9+.-]*:/i.test(file) && !file.startsWith('/') && !file.split('/').includes('..');
}

/** Top-left of the SMALL_PORTRAIT square around the face, kept inside the image. */
export function faceCrop(art: Pick<PortraitArt, 'width' | 'height' | 'face'>, size = SMALL_PORTRAIT): { x: number; y: number } {
  const clamp = (v: number, max: number): number => Math.max(0, Math.min(max, v));
  return { x: clamp(art.face[0] - size / 2, art.width - size), y: clamp(art.face[1] - size / 2, art.height - size) };
}

const initials = (speaker: string): string =>
  speaker
    .split(/[\s-]+/)
    .filter((w) => /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('') || speaker.slice(0, 1).toUpperCase();

/** The frame shown where a portrait would be: the speaker's initials on a dark plate. */
function fallback(speaker: string, small: boolean): HTMLElement {
  return h('span', { class: `portrait-frame missing${small ? ' small' : ''}`, 'aria-hidden': 'true', 'data-portrait': 'none' }, h('span', { class: 'portrait-initials' }, initials(speaker)));
}

/** The dialogue panel's portrait: the whole 96×112 bust (2x on large screens, by CSS), or the fallback frame. */
export function portraitFull(book: PortraitBook, speaker: string, expression: string | null): HTMLElement {
  const art = book.art(speaker, expression);
  if (!art) return fallback(speaker, false);
  const frame = h('span', { class: 'portrait-frame', 'data-portrait': art.id });
  const img = h('img', { class: 'portrait-img', src: art.src, alt: speaker, width: String(art.width), height: String(art.height), decoding: 'async', draggable: 'false' });
  img.addEventListener('error', () => frame.replaceWith(fallback(speaker, false)), { once: true });
  frame.append(img);
  return frame;
}

/** A small head crop (48×48 at one CSS pixel per art pixel) for lists and the coach card, or the fallback frame. */
export function portraitSmall(book: PortraitBook, speaker: string, expression: string | null = null, alt = speaker): HTMLElement {
  const art = book.art(speaker, expression);
  if (!art) return fallback(speaker, true);
  const { x, y } = faceCrop(art);
  const frame = h('span', { class: 'portrait-frame small', 'data-portrait': art.id });
  const img = h('img', { class: 'portrait-crop', src: art.src, alt, width: String(SMALL_PORTRAIT), height: String(SMALL_PORTRAIT), decoding: 'async', draggable: 'false' });
  img.style.objectPosition = `${-x}px ${-y}px`;
  img.addEventListener('error', () => frame.replaceWith(fallback(speaker, true)), { once: true });
  frame.append(img);
  return frame;
}
