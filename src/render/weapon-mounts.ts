import type { RegistrySprite } from './asset-registry.ts';
import { barrelLength } from './weapon-fx.ts';
import { MAGIC_VIOLET } from './magic-palette.ts';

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
 * How a gun's shot is drawn in flight (M7-COMBAT-PROJECTILES, src/render/projectiles.ts): an autocannon's hot `slug`, a
 * pulse laser's travelling `pulse`, an ion cannon's crackling `orb`, a railgun's `rail` slug and streak, a plasma lance's
 * glowing `blob`. How fast it flies is the simulation's (content/modules.json `shotSpeed`), not the look's.
 */
export type ProjectileKind = 'slug' | 'pulse' | 'orb' | 'rail' | 'blob';

/**
 * How a gun's fire looks: palette colours, its projectile and the trail it drags. Shots leave on the gun's own cadence
 * (the combat rule, src/domain/shots.ts `shotOn`; a lance on its beat) and are drawn from the simulation's shots in
 * flight. Whose shot it is (ours or theirs) is drawn on top by src/render/weapon-fx.ts.
 */
export interface TracerStyle {
  readonly colour: number;
  readonly core: number;
  /** Its projectile in flight. */
  readonly shot: ProjectileKind;
  /** Its trail, px (the player's own draw it a few px longer, `shotScale`). */
  readonly trail: number;
  /** An energy gun (pulse laser, lance): no cannon blast at the muzzle (src/render/muzzle-blast.ts). */
  readonly beam: boolean;
  /** Drawn some other way: missiles as their own sprites; a rail and a lance keep their names for the muzzle effects. */
  readonly kind?: 'rail' | 'missile' | 'lance';
}

const STYLES: Readonly<Record<string, TracerStyle>> = {
  // Autocannon: heavy rounds, two a second (M6-COMBAT-01: bigger, slower shots read better than a stream); violet-white
  // tracers since the Magitech retrofit R1 (amber before). In flight a hot slug with a long trail and a flickering tip.
  'module.weapon.autocannon-mk1': { colour: MAGIC_VIOLET[4], core: MAGIC_VIOLET[5], shot: 'slug', trail: 18, beam: false },
  // Pulse laser: three pulses every two seconds; violet with a white core (Magitech R1; pale teal before). Since
  // M7-COMBAT-PROJECTILES a travelling pulse, no longer a beam the whole way.
  'module.weapon.pulse-laser-mk1': { colour: MAGIC_VIOLET[2], core: MAGIC_VIOLET[5], shot: 'pulse', trail: 22, beam: true },
  // Ion cannon: a small pale electric spark that crackles, with a jagged lightning tail (M7-COMBAT-POLISH: magic-violet 4
  // and 5, the pale tones its arc on the hull crawls in, src/render/hit-feel.ts RAMPS.ion; quor-violet before).
  'module.weapon.ion-cannon-mk1': { colour: MAGIC_VIOLET[4], core: MAGIC_VIOLET[5], shot: 'orb', trail: 14, beam: false },
  // Railgun: the fastest shot, a small white slug dragging a long white-violet streak.
  'module.weapon.railgun-mk1': { colour: 0xbba5e5, core: 0xffffff, shot: 'rail', trail: 40, beam: false, kind: 'rail' },
  // Missile rack: the missiles are drawn as themselves (src/domain missiles in flight).
  'module.weapon.missile-rack-mk1': { colour: 0xef8269, core: 0xffd6a8, shot: 'slug', trail: 0, beam: false, kind: 'missile' },
  // Plasma lance: deep violet with a white-hot core (Magitech R1; orange before), the heaviest energy gun. Since
  // M7-COMBAT-PROJECTILES it throws glowing blobs on a beat instead of burning a continuous beam; since M7-COMBAT-POLISH a
  // heavy teardrop with a molten heart that drips (src/render/projectiles.ts `MOLTEN`), like its splash on the hull.
  'module.weapon.plasma-lance-mk1': { colour: MAGIC_VIOLET[1], core: MAGIC_VIOLET[5], shot: 'blob', trail: 16, beam: true, kind: 'lance' },
};

/** A gun's look: its own, or its standard edition's (editions share the gun's art and fire). */
export function tracerStyle(module: string): TracerStyle {
  return STYLES[module] ?? STYLES[module.replace(/\.(efficient|heavy|precision)$/, '')] ?? { colour: 0xffe1a0, core: 0xffffff, shot: 'slug', trail: 14, beam: false };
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

/** A kit part as drawn: its sprite and the pivot it turns about (mirrored for a right-hand kit). */
export interface KitPart {
  readonly sprite: string;
  readonly pivot: readonly [number, number];
  readonly size: readonly [number, number];
}

/**
 * A gun kit as drawn on its seat (M6-HARDPOINTS-04; the rule is in tools/art/lib/hardpoint-seat.ts). `base` is fixed to
 * the hull (an edge mount's base, a turret's ring) and turns only with the hull; `gun` is the part that aims (an edge
 * mount's barrel, hinged on the base's hull-side corner; a turret's gun, swivelling on its ring's centre), null for a
 * kit that is all base. The muzzle is `barrel` px along the gun from its pivot and `lateral` px across it (a twin
 * barrel's centre line beside its edge hinge). Both parts are drawn with their pivot on the slot's hardpoint.
 */
export interface SeatedKit {
  readonly base: KitPart | null;
  readonly gun: KitPart | null;
  readonly barrel: number;
  readonly lateral: number;
}

/** How content/hulls.json says a slot's kit is drawn (M6-HARDPOINTS-04, `HullSlotDef.seat`). */
export interface KitSeat {
  readonly on: 'port' | 'starboard' | 'fore' | 'top';
  readonly hand?: 'right' | 'centre' | undefined;
  readonly plate?: 'short' | 'tip' | undefined;
}

export const TURRET_RING = 'kit.mount.turret-ring';

/**
 * The parts to draw for `kit` on a slot with `seat` and `mount`. Side seats: that side's base and its edge-pivoted
 * barrel. Fore seats: the fore base and the barrel (even-width for the centre hand). A `short` or `tip` plate draws
 * that variant of the base (and of a rack), falling back to the long one if a kit has none. Turrets (`top`): the ring and the
 * whole kit (even-width for the centre hand). A right hand mirrors each part's pivot, so a mirrored pair are exact pixel
 * mirrors; side seats need no hand (the port base is mirrored art, each barrel pivoted on its hull side). A kit with a
 * rack for its seat (the missile rack, M6-HARDPOINTS-05) is that rack alone, set into the hull: no ring, nothing turns,
 * the muzzle on the hardpoint. A kit without
 * the parts its seat needs (a utility kit) or a slot without a seat is drawn whole on its own pivot, on a ring if its
 * mount is a turret, as before. Pure.
 */
export function seatedKit(sprites: Readonly<Record<string, Pick<RegistrySprite, 'size' | 'pivot' | 'anchors'> | undefined>>, kit: string, seat: KitSeat | undefined, mount: string | null): SeatedKit {
  const right = seat?.hand === 'right';
  const centre = seat?.hand === 'centre';
  const part = (id: string | null, mirror: boolean): KitPart | null => {
    const m = id === null ? undefined : sprites[id];
    if (id === null || !m) return null;
    return { sprite: id, size: m.size, pivot: mirror ? [m.size[0] - m.pivot[0], m.pivot[1]] : m.pivot };
  };
  const muzzle = (p: KitPart | null, mirror: boolean): { barrel: number; lateral: number } => {
    const a = p === null ? undefined : sprites[p.sprite]?.anchors.find((x) => x.id === 'muzzle');
    if (a) return { barrel: -a.y, lateral: mirror ? -a.x : a.x };
    return { barrel: barrelLength(p === null ? undefined : { pivot: p.pivot }), lateral: 0 };
  };
  const whole = (): SeatedKit => {
    const gun = part(kit, false);
    return { base: mount === 'turret' || mount === 'main' ? part(TURRET_RING, false) : null, gun, ...muzzle(gun, false) };
  };
  if (seat === undefined || !sprites[kit]) return whole();
  // A missile rack is built into the hull (M6-HARDPOINTS-05, the owner: "built into the hull … not snap-on turret
  // rings"): on any seat it is its rack set into the hull there, with no ring and nothing that turns; missiles leave from
  // the hardpoint.
  const short = seat.on !== 'top' && seat.plate !== undefined ? `.${seat.plate}` : '';
  const rackId = seat.on === 'top' || seat.on === 'fore' ? `${kit}.rack.${seat.on}${centre ? '.wide' : ''}${short}` : `${kit}.rack.${seat.on}${short}`;
  if (sprites[rackId]) return { base: part(rackId, right && seat.on !== 'port' && seat.on !== 'starboard'), gun: null, barrel: 0, lateral: 0 };
  if (seat.on === 'top') {
    const gun = part(centre && sprites[`${kit}.wide`] ? `${kit}.wide` : kit, right);
    const ring = part(centre && sprites[`${TURRET_RING}.wide`] ? `${TURRET_RING}.wide` : TURRET_RING, right);
    return { base: ring, gun, ...muzzle(gun, right) };
  }
  const longId = seat.on === 'fore' ? `${kit}.base.fore${centre ? '.wide' : ''}` : `${kit}.base.${seat.on}`;
  if (!sprites[longId]) return whole();
  const baseId = seat.plate !== undefined && sprites[`${longId}.${seat.plate}`] ? `${longId}.${seat.plate}` : longId;
  const barrelId = seat.on === 'fore' ? `${kit}.barrel${centre ? '.wide' : ''}` : `${kit}.barrel.${seat.on}`;
  const mirror = seat.on === 'fore' && right;
  const gun = part(sprites[barrelId] ? barrelId : null, mirror);
  return { base: part(baseId, mirror), gun, ...muzzle(gun, mirror) };
}
