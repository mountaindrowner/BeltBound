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

/**
 * How a gun's fire looks: palette colours and a bolt length. Shots leave on the gun's own cadence (the combat rule,
 * `firesOn`); bolts fly at `speed` px/s; beams pulse for a few ticks per shot (a continuous lance burns while it fires).
 * Whose shot it is (ours or theirs) is drawn on top by src/render/weapon-fx.ts.
 */
export interface TracerStyle {
  readonly colour: number;
  readonly core: number;
  readonly length: number;
  readonly width: number;
  /** Bolt speed on screen, px per second. */
  readonly speed: number;
  /** Continuous beam (lasers) instead of travelling bolts. */
  readonly beam: boolean;
  /** Drawn some other way: a rail's streak on each slug, missiles as their own sprites. */
  readonly kind?: 'rail' | 'missile' | 'lance';
}

const STYLES: Readonly<Record<string, TracerStyle>> = {
  // Autocannon: heavy amber rounds, two a second (M6-COMBAT-01: bigger, slower shots read better than a stream).
  'module.weapon.autocannon-mk1': { colour: 0xe2ad58, core: 0xffe1a0, length: 7, width: 1, speed: 480, beam: false },
  // Pulse laser: a pale pulse the whole way, three every two seconds.
  'module.weapon.pulse-laser-mk1': { colour: 0x74c5b3, core: 0xc2f1da, length: 0, width: 1, speed: 0, beam: true },
  // Ion cannon: slow violet bolts that crackle.
  'module.weapon.ion-cannon-mk1': { colour: 0x8770c1, core: 0xf1d9ff, length: 9, width: 2, speed: 330, beam: false },
  // Railgun: a white-violet streak the whole way on each slug, fading over a few frames.
  'module.weapon.railgun-mk1': { colour: 0xbba5e5, core: 0xffffff, length: 0, width: 1, speed: 0, beam: false, kind: 'rail' },
  // Missile rack: the missiles are drawn as themselves (src/domain missiles in flight).
  'module.weapon.missile-rack-mk1': { colour: 0xef8269, core: 0xffd6a8, length: 0, width: 1, speed: 0, beam: false, kind: 'missile' },
  // Plasma lance: a thick orange beam with a white-hot core that flickers, burning while it fires (the late, fast gun).
  'module.weapon.plasma-lance-mk1': { colour: 0xf08a3c, core: 0xfff6d8, length: 0, width: 2, speed: 0, beam: true, kind: 'lance' },
};

/** A gun's look: its own, or its standard edition's (editions share the gun's art and fire). */
export function tracerStyle(module: string): TracerStyle {
  return STYLES[module] ?? STYLES[module.replace(/\.(efficient|heavy|precision)$/, '')] ?? { colour: 0xffe1a0, core: 0xffffff, length: 6, width: 1, speed: 450, beam: false };
}

/** A snap-on kit placed on a hull: which kit, at which pixel offset from the pivot (ship facing north). */
export interface KitPlacement {
  readonly kit: string;
  /** The slot it serves (a gun's kit turns on a tracking mount: src/render/flight-scene.ts). */
  readonly slot: string;
  readonly x: number;
  readonly y: number;
}

/**
 * Where fitted modules' kits snap on (masterplan §08 "installed pods attach to anchor transforms"): a slot's kit
 * goes on the art anchor named after the slot (`weapon-2`, `utility-1`); otherwise on the next free utility-type
 * anchor whose name is not another slot's. Anchors a composite sprite already shows (the Kestrel's cargo rack)
 * are taken first. A slot with no free anchor stays internal: it still works, it just is not drawn. Pure.
 */
export function kitPlacements(meta: Pick<RegistrySprite, 'anchors'>, fitted: readonly { readonly slot: string; readonly kit: string | null; readonly composite: boolean }[]): KitPlacement[] {
  const slotIds = new Set(fitted.map((f) => f.slot));
  const used = new Set<string>();
  const free = (): RegistrySprite['anchors'][number] | undefined => meta.anchors.find((a) => a.type === 'utility' && !used.has(a.id) && !slotIds.has(a.id) && !/^weapon-\d+$/.test(a.id) && !/^utility-\d+$/.test(a.id));
  // A composite already draws its module: it holds the first free utility anchor.
  for (const f of fitted) if (f.composite) {
    const a = meta.anchors.find((x) => x.id === f.slot) ?? free();
    if (a) used.add(a.id);
  }
  const out: KitPlacement[] = [];
  for (const f of fitted) {
    if (f.composite || f.kit === null) continue;
    const named = meta.anchors.find((x) => x.id === f.slot && !used.has(x.id));
    const a = named ?? free();
    if (!a) continue;
    used.add(a.id);
    out.push({ kit: f.kit, slot: f.slot, x: a.x, y: a.y });
  }
  return out;
}
