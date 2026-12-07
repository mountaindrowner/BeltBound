import type { Palette } from './palette.ts';
import { Raster } from './raster.ts';

/**
 * A far glimpse of a sigil sanctum in another sector's sky (M7-SANCTUM-01; the Ninth seen from Drift Freeport):
 * a speck of rock with a one-pixel tower, the gimbal ring as a thin tilted ellipse, and the bubble's rim, lit at the
 * upper left and broken and dim at the lower right. Far, so everything sits low on its ramps. Deterministic shape
 * rules (the seed only turns the ring a little), palette ramps only, hard alpha. The same reading as the flight view
 * (src/render/sanctum-fx.ts), at about a sixth of the size.
 */
export function generateSanctumGlimpse(seed: number, radius: number, palette: Palette, ramp: string, rock: string): Raster {
  const size = radius * 2 + 5;
  const c = Math.floor(size / 2);
  const out = new Raster(size, size);
  const put = (x: number, y: number, r: string, t: number): void => out.set(c + Math.round(x), c + Math.round(y), palette.colour(r, t));
  const ul = Math.atan2(-1, -1);
  // The far half of the gimbal ring, behind the rock.
  const turn = ((-28 + (seed % 7) - 3) * Math.PI) / 180;
  const ring = radius - 2;
  const tilt = Math.cos((72 * Math.PI) / 180);
  const ringPoint = (t: number): [number, number, number] => {
    const x = Math.cos(t) * ring;
    const y = Math.sin(t) * ring * tilt;
    return [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn), Math.sin(t)];
  };
  for (let i = 0; i < 160; i++) {
    const [x, y, z] = ringPoint((i / 160) * Math.PI * 2);
    if (z <= 0 && i % 2 === 0) put(x, y, 'steel', 0);
  }
  // The rock and the tower on it.
  const r = Math.max(2, Math.round(radius / 5));
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r + 0.5) continue;
      put(x, y + 1, rock, x + y < -r / 2 ? 2 : x + y > r / 2 ? 0 : 1);
    }
  }
  for (let k = 1; k <= Math.max(2, r); k++) put(0, -r + 1 - k, 'belt-rock', 1);
  put(0, -r - Math.max(2, r), 'steel', 1);
  // The near half of the ring, over the rock.
  for (let i = 0; i < 160; i++) {
    const [x, y, z] = ringPoint((i / 160) * Math.PI * 2);
    if (z > 0) put(x, y, 'steel', 1);
  }
  // The bubble's rim: lit at the upper left, plain at the sides, dim and broken at the lower right.
  const steps = Math.ceil(radius * 8);
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const d = Math.abs(((a - ul + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (d < (50 * Math.PI) / 180) put(Math.cos(a) * radius, Math.sin(a) * radius, ramp, 3);
    else if (d > (128 * Math.PI) / 180) {
      if (i % 3 !== 0) put(Math.cos(a) * radius, Math.sin(a) * radius, ramp, 1);
    } else put(Math.cos(a) * radius, Math.sin(a) * radius, ramp, 2);
  }
  return out;
}
