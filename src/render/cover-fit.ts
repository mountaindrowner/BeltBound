/**
 * Integer pixel scale for full-screen front-end canvases (title and story
 * intro): about 270 logical rows (at least 480 columns' worth of width), one
 * whole number of device pixels per logical pixel, and the view grown to
 * cover the screen edge to edge instead of letterboxing. Pure.
 */
export interface CoverFit {
  readonly width: number;
  readonly height: number;
  /** Device pixels per logical pixel. */
  readonly scale: number;
  readonly cssWidth: number;
  readonly cssHeight: number;
}

export function coverFit(cssWidth: number, cssHeight: number, dpr: number): CoverFit {
  const devW = Math.max(1, Math.floor(cssWidth * dpr));
  const devH = Math.max(1, Math.floor(cssHeight * dpr));
  const scale = Math.max(1, Math.round(Math.min(devH / 270, devW / 480)));
  const width = Math.ceil(devW / scale);
  const height = Math.ceil(devH / scale);
  return { width, height, scale, cssWidth: (width * scale) / dpr, cssHeight: (height * scale) / dpr };
}
