import type { RegistrySprite } from './asset-registry.ts';

/**
 * Where each fitted gun's tracer leaves the hull (art rules: "beam and exhaust origins come from anchors,
 * never the sprite centre"). Ship recipes name weapon mounts after the hull's slots (`weapon-1` ...); a gun
 * fires from the anchor of its own slot. A hull whose art has no anchor for that slot (the Kestrel's
 * autocannon rides the tool rail) fires from the nose, spread a few pixels apart per gun so several guns
 * never draw one line. Pure; positions are pixel offsets from the pivot with the ship facing north.
 */
export interface Mount {
  readonly slot: string;
  readonly x: number;
  readonly y: number;
  /** True when the art had an anchor for this slot. */
  readonly anchored: boolean;
}

export function weaponMounts(meta: Pick<RegistrySprite, 'anchors' | 'pivot'>, slots: readonly string[]): Mount[] {
  let spare = 0;
  return slots.map((slot) => {
    const a = meta.anchors.find((x) => x.id === slot);
    if (a) return { slot, x: a.x, y: a.y, anchored: true };
    // Nose fallback: 0, then +3, -3, +6, -6 ... pixels across, two pixels in from the tip.
    const k = spare++;
    const side = k === 0 ? 0 : (k % 2 === 1 ? 1 : -1) * 3 * Math.ceil(k / 2);
    return { slot, x: side, y: -meta.pivot[1] + 2, anchored: false };
  });
}

/** How a gun's fire looks: palette colours, a bolt length and how many ticks between bolts (its cadence on screen). */
export interface TracerStyle {
  readonly colour: number;
  readonly core: number;
  readonly length: number;
  readonly width: number;
  /** Draw a bolt every this many ticks (30 per second). */
  readonly every: number;
  /** Continuous beam (lasers) instead of travelling bolts. */
  readonly beam: boolean;
}

const STYLES: Readonly<Record<string, TracerStyle>> = {
  // Autocannon: quick amber slugs.
  'module.weapon.autocannon-mk1': { colour: 0xe2ad58, core: 0xffe1a0, length: 6, width: 1, every: 3, beam: false },
  // Pulse laser: a short-lived pale beam, pulsing.
  'module.weapon.pulse-laser-mk1': { colour: 0x74c5b3, core: 0xc2f1da, length: 0, width: 1, every: 6, beam: true },
  // Ion cannon: slow violet bolts that crackle.
  'module.weapon.ion-cannon-mk1': { colour: 0x8770c1, core: 0xf1d9ff, length: 9, width: 2, every: 8, beam: false },
};

export function tracerStyle(module: string): TracerStyle {
  return STYLES[module] ?? { colour: 0xffe1a0, core: 0xffffff, length: 6, width: 1, every: 3, beam: false };
}
