import { z } from 'zod';

/**
 * Ship part animation data (M6-SHIP-ANIM-01). Schemas only (no imports from the rasteriser), so a hull recipe can
 * carry an `anim` block without an import cycle. The compiler (tools/art/lib/ship-anim.ts) turns these into
 * pre-rendered pose frames: every motion is a whole-pixel shift of a part of the recipe grid, never a rotation.
 */

/** A whole-pixel travel [dx, dy] in ship space (x right, y down toward the stern; the ship faces north). */
export const travelSchema = z.tuple([z.number().int().min(-3).max(3), z.number().int().min(-3).max(3)]);
export type Travel = z.infer<typeof travelSchema>;

export const LAMP_BLINKS = ['none', 'steady', 'beacon', 'double', 'pulse', 'breathe'] as const;
export type LampBlinkKind = (typeof LAMP_BLINKS)[number];

const channels = {
  /** Under thrust (stepped by throttle: one pose per pixel of the largest travel). */
  thrust: travelSchema.optional(),
  /** While the brake is held. */
  brake: travelSchema.optional(),
  /** Docking: clamps, struts, forks or fins folding as the ship comes into a dock and opening as it leaves. */
  dock: travelSchema.optional(),
  /** The jolt of a hull hit (a short pose with the recoil). */
  hit: travelSchema.optional(),
  /** Below 30% hull this part rattles loose now and then. On a mirrored part only the authored (left) side does. */
  loose: travelSchema.optional(),
  /** Idle life: a cycle of offsets stepped every `idleMs` (a dish sweeping, a mantle breathing). */
  idle: z.array(travelSchema).min(2).max(8).optional(),
};

/** One articulated part of a bespoke hull: a rectangle of the full recipe grid (after mirroring). */
export const animPartSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** [x, y, w, h] in grid pixels of the full (mirrored) recipe. */
  rect: z.tuple([z.number().int().min(0), z.number().int().min(0), z.number().int().positive(), z.number().int().positive()]),
  /** Also animate the mirror image of this rectangle (x travel reversed). */
  mirror: z.boolean().optional(),
  /** Slides under the rest of the hull instead of over it (retracting into the body). */
  under: z.boolean().optional(),
  /** Fill the cells the part leaves with its own edge, so it stretches instead of coming away. */
  stretch: z.boolean().optional(),
  ...channels,
});
export type AnimPart = z.infer<typeof animPartSchema>;

/** The optional `anim` block of a hull recipe: its bespoke parts and any change to its family's lamp or recoil. */
export const animOverrideSchema = z.strictObject({
  note: z.string().min(1),
  parts: z.array(animPartSchema).min(1).max(8),
  idleMs: z.number().int().min(200).max(4000).optional(),
  blink: z.enum(LAMP_BLINKS).optional(),
  blinkMs: z.number().int().min(300).max(4000).optional(),
});
export type AnimOverride = z.infer<typeof animOverrideSchema>;

/** A maker family's generic set (art/recipes/ship-anim.json): applied to the nozzles at every hull's exhaust anchors. */
export const animFamilySchema = z.strictObject({
  note: z.string().min(1),
  nozzle: z.strictObject({
    /** Rows above the exhaust anchor that make the nozzle. */
    depth: z.number().int().min(1).max(4),
    /** Half the nozzle's width in pixels, either side of the anchor. */
    halfWidth: z.number().int().min(1).max(4),
    stretch: z.boolean(),
    under: z.boolean(),
    ...channels,
  }),
  idleMs: z.number().int().min(200).max(4000),
  /** The running lamp at the hull's emission anchors. */
  lamp: z.tuple([z.string(), z.number().int().min(0).max(5)]),
  blink: z.enum(LAMP_BLINKS),
  blinkMs: z.number().int().min(300).max(4000),
  /** Whole pixels the hull is knocked back by a hull hit (0: none). */
  recoil: z.number().int().min(0).max(2),
});
export type AnimFamily = z.infer<typeof animFamilySchema>;

export const animFileSchema = z.strictObject({
  note: z.string(),
  approval: z.enum(['candidate', 'approved']),
  /** Manufacturer id to its family's generic set. */
  families: z.record(z.string(), animFamilySchema),
  fallback: z.string(),
});
export type AnimFile = z.infer<typeof animFileSchema>;
