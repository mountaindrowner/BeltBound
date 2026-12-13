import type { CoverFit } from './cover-fit.ts';

/**
 * The story intro's film frame (M7-INTRO-LAYOUT; owner, 2026-12-12: "Text box totally covers the story frames"): while
 * a beat shows a painting, the whole 480x270 picture is shown uncropped at a whole number of device pixels per art
 * pixel, near the top of the screen, with a band below it for the text plate (a film frame with subtitles underneath).
 * Sides and band are the scene's own dark field (the canvas still covers the screen; only its scale changes). Screens
 * too short for the picture and a usable band get `null`: the caller keeps the cover fit (`coverFit`), where the plate
 * lies over the bottom of the picture as before. Pure.
 */

/** The bespoke scene art's size in logical pixels. */
export const FILM_ART = { w: 480, h: 270 } as const;
/** CSS pixels the band must leave under the picture for a scale to be chosen (holds the longest line on a phone). */
export const FILM_BAND_MIN = 90;
/** The smallest band still worth framing at the smallest scale (about 330 CSS px of height); below it, `null`. */
export const FILM_BAND_FLOOR = 60;
/** The picture's top margin at most (CSS px), taken only from band height beyond `FILM_BAND_MIN`. */
export const FILM_MARGIN_MAX = 16;

export interface FilmFit extends CoverFit {
  /** The picture's top-left in logical pixels (the canvas's top-left is the screen's top-left in this fit). */
  readonly picture: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  /** The picture on screen, CSS px from the viewport's top-left. */
  readonly pictureCss: { readonly left: number; readonly top: number; readonly width: number; readonly height: number };
  /** The band below the picture, CSS px: from `top` to the bottom of the screen. */
  readonly band: { readonly top: number; readonly height: number };
  /** CSS px per art pixel (a whole number when the device pixel ratio is one). */
  readonly cssScale: number;
}

/**
 * The film fit for a screen of `cssWidth` x `cssHeight` CSS px at `dpr` device pixels per CSS pixel. The scale `k`
 * (device pixels per art pixel) is the largest whole number, at least the device pixel ratio rounded (about one CSS
 * pixel per art pixel), with 480k across the screen and 270k plus `FILM_BAND_MIN` CSS px down it; failing that, the
 * smallest such scale with `FILM_BAND_FLOOR`; below one CSS pixel per art pixel when the screen needs it (phones with
 * browser bars). With a whole-number ratio this is the largest
 * whole CSS scale s (k = s x dpr): 1280x720 gives s = 2 (picture 960x540), 844x390 and 740x360 give s = 1.
 */
export function filmFit(cssWidth: number, cssHeight: number, dpr: number, bandMin?: number): FilmFit | null {
  // `bandMin`: the band the text plate needs (CSS px), measured by the caller. A plate taller than the default band
  // makes the picture shrink instead of the plate covering it (owner, 2026-12-13, iPhone screenshot); a shorter one
  // (the one-caption plate, owner 2026-12-13: "limited size text boxes") lets the picture and plate sit centred together.
  const measured = bandMin !== undefined;
  const band = measured ? Math.max(40, bandMin) : FILM_BAND_MIN;
  const floor = Math.max(FILM_BAND_FLOOR, band);
  const devW = Math.max(1, Math.floor(cssWidth * dpr));
  const devH = Math.max(1, Math.floor(cssHeight * dpr));
  // Owner, 2026-12-13, on a real phone: "It's still covering the whole image." A phone's landscape view loses height to
  // the browser bars (often under 330 CSS px) and a portrait view is narrower than the picture, so the picture may now
  // shrink below one CSS pixel per art pixel rather than fall back to the plate covering it. The ideal scale fills the
  // width or the height above the band; a whole number of device pixels is used when it gives at least 3/4 of that
  // size (crisp), otherwise the ideal itself (nearest-neighbour, very slightly uneven pixels, but never covered).
  const ideal = Math.min(devW / FILM_ART.w, (devH - band * dpr) / FILM_ART.h);
  const floorBand = (devH - floor * dpr) / FILM_ART.h;
  let k: number;
  if (ideal > 0 && Math.floor(ideal) >= 1 && Math.floor(ideal) >= ideal * 0.75) k = Math.floor(ideal);
  else if (ideal >= 0.25) k = Math.floor(ideal * 100) / 100;
  else if (Math.min(devW / FILM_ART.w, floorBand) >= 0.25) k = Math.floor(Math.min(devW / FILM_ART.w, floorBand) * 100) / 100;
  else return null;
  const css = k / dpr;
  const width = Math.ceil(devW / k);
  const height = Math.ceil(devH / k);
  // The picture is centred across in whole logical pixels, and sits a small margin from the top (none on a tight band).
  const leftover = cssHeight - FILM_ART.h * css;
  // In portrait the spare height is large: lift the picture and plate together towards the middle instead.
  const marginCss =
    cssHeight > cssWidth
      ? Math.max(0, Math.min(leftover / 3, (leftover - 2 * band) / 2))
      : measured
        ? Math.max(0, (leftover - band) / 2)
        : Math.max(0, Math.min(FILM_MARGIN_MAX, (leftover - band) / 3));
  const x = Math.max(0, Math.floor((devW - FILM_ART.w * k) / (2 * k)));
  const y = Math.round(marginCss / css);
  const bandTop = (y + FILM_ART.h) * css;
  return {
    width,
    height,
    scale: k,
    cssWidth: width * css,
    cssHeight: height * css,
    picture: { x, y, w: FILM_ART.w, h: FILM_ART.h },
    pictureCss: { left: x * css, top: y * css, width: FILM_ART.w * css, height: FILM_ART.h * css },
    band: { top: bandTop, height: cssHeight - bandTop },
    cssScale: css,
  };
}
