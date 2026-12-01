/**
 * Sprite lighting, the pure half (M6-ART-LIGHT-01; owner: "light sources (stars, engines, station lamps, weapon fire)
 * lighting the sprites. Ship designs stay as they are"). The sector's star gives one direction for every ship,
 * station and rock; engines, shots, explosions and station lamps add short-lived local lights. The shader
 * (src/render/sprite-light-pipeline.ts) turns them into whole palette-ramp steps using the light data the art compiler
 * lays out beside the atlas (tools/art/lib/sprite-light.ts). Render memory only: nothing here touches game state.
 */

/** A point light in world units. `strength` 0..1 is how far it can push a facing surface up its ramp. */
export interface LocalLight {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly strength: number;
}

/** At most this many local lights reach the shader in a frame (the brightest on screen win). */
export const MAX_LOCAL_LIGHTS = 8;

/** Lighting quality: `full` = star and local lights; `star` = the star only; `off` = sprites as drawn. */
export type LightQuality = 'full' | 'star' | 'off';

/** Screen direction toward the star (y down), scaled by its strength. */
export function sunVector(light: { readonly azimuth: number; readonly strength: number }): readonly [number, number] {
  const a = (light.azimuth * Math.PI) / 180;
  const s = Math.max(0, Math.min(1, light.strength));
  return [Math.cos(a) * s, Math.sin(a) * s];
}

/**
 * The local lights worth sending this frame: those whose reach overlaps the view (x, y, w, h in world units),
 * strongest reach first, at most `max`. Pure and stable (ties keep their input order).
 */
export function pickLights(lights: readonly LocalLight[], view: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }, max = MAX_LOCAL_LIGHTS): LocalLight[] {
  const seen = lights
    .map((l, i) => ({ l, i }))
    .filter(({ l }) => l.radius > 0 && l.strength > 0 && l.x + l.radius >= view.x && l.x - l.radius <= view.x + view.w && l.y + l.radius >= view.y && l.y - l.radius <= view.y + view.h);
  seen.sort((a, b) => b.l.strength * b.l.radius - a.l.strength * a.l.radius || a.i - b.i);
  return seen.slice(0, Math.max(0, max)).map(({ l }) => l);
}

/** Lamps of a station or building at its place and heading (lamp points are relative to the sprite pivot). */
export function lampLights(x: number, y: number, rotation: number, lamps: readonly (readonly [number, number])[], radius: number, strength: number): LocalLight[] {
  const c = Math.cos(rotation);
  const s = Math.sin(rotation);
  return lamps.map(([lx, ly]) => ({ x: x + lx * c - ly * s, y: y + lx * s + ly * c, radius, strength }));
}

/**
 * Flicker for engine and lamp lights, 0.85..1 (a fixed 1 with Reduce motion: no flicker). `phase` keeps two lights
 * from pulsing together. Frame-count based, so it never reads a clock.
 */
export function flicker(frame: number, phase: number, still: boolean): number {
  if (still) return 1;
  const k = (frame + phase * 7) % 12;
  return k < 4 ? 1 : k < 8 ? 0.92 : 0.85;
}
