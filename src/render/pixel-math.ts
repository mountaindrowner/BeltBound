/** Presentation-only helpers. Simulation values stay continuous. */
export const HEADING_STEPS = 32;

/** Snap a continuous heading to one of `steps` evenly spaced visual headings. */
export function quantizeHeading(heading: number, steps = HEADING_STEPS): number {
  const step = (Math.PI * 2) / steps;
  return Math.round(heading / step) * step;
}

/**
 * World offset of a ship-local anchor (x right, y down, ship facing north)
 * after rotating the ship by `heading` (clockwise) about its pivot.
 */
export function rotateAnchor(ax: number, ay: number, heading: number): { x: number; y: number } {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  return { x: ax * c - ay * s, y: ax * s + ay * c };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Interpolate angles along the shortest arc. */
export function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export interface ViewFit {
  /** Logical canvas size in game pixels. */
  readonly width: number;
  readonly height: number;
  /** Whole device pixels per logical pixel. */
  readonly scale: number;
  /** Canvas size in CSS pixels. */
  readonly cssWidth: number;
  readonly cssHeight: number;
}

export const LOGICAL_HEIGHT = 270;
export const MIN_LOGICAL_WIDTH = 480;
export const MAX_LOGICAL_WIDTH = 640;

/**
 * Largest integer device-pixel scale that fits a 480x270 minimum view, with
 * the logical width widened on wide phones (up to 640) instead of stretching.
 */
export function fitView(cssWidth: number, cssHeight: number, dpr: number): ViewFit {
  const devW = Math.max(1, Math.floor(cssWidth * dpr));
  const devH = Math.max(1, Math.floor(cssHeight * dpr));
  const scale = Math.max(1, Math.min(Math.floor(devH / LOGICAL_HEIGHT), Math.floor(devW / MIN_LOGICAL_WIDTH)));
  const width = Math.max(MIN_LOGICAL_WIDTH, Math.min(MAX_LOGICAL_WIDTH, Math.floor(devW / scale)));
  return { width, height: LOGICAL_HEIGHT, scale, cssWidth: (width * scale) / dpr, cssHeight: (LOGICAL_HEIGHT * scale) / dpr };
}
