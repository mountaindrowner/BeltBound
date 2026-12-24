/**
 * The flight camera's feel (M6-FEEL-01): it leads the ship in its direction of travel, scaled by speed, so at speed
 * the ship drifts back from the centre ("rips away from the centre"); it widens the view a little near top speed and
 * settles back as the ship slows; and it gives a short push when thrust starts. Pure and render-only: it reads the
 * ship's velocity and the frame's real time, never changes the simulation, and is frame-rate independent
 * (exponential easing on real milliseconds). Reduce motion turns all three off.
 *
 * Crisp pixels: the camera itself never zooms (Phaser stops snapping to whole pixels at a fractional zoom and drops
 * texels). The view widens by resizing the logical canvas in whole steps of `zoomStepPx` while its CSS box stays
 * the same (src/app/main.ts `zoomView`): every world pixel is still drawn once, 1:1, on whole pixels, and only the
 * final nearest-neighbour upscale to device pixels becomes slightly uneven while widened.
 */

export interface CameraTuning {
  /** Lead at top speed, as a share of the half-view in that direction (an ellipse, so a wide view leads further sideways). */
  readonly leadShare: number;
  /** Below this share of top speed there is no lead; it grows smoothly to full at top speed. */
  readonly leadFrom: number;
  /** How fast the lead follows its target (per second; 1/rate is the time constant). */
  readonly leadRate: number;
  /** How far the lead may move per second at most (view pixels), so a hard turn swings the view, not snaps it. */
  readonly leadMaxStep: number;
  /** The lead shown moves only when it is this far (view pixels) from the eased value, so it never flickers by a pixel. */
  readonly leadDeadband: number;
  /** The widest view at top speed, as a zoom factor (0.9 = the view 1/0.9 as wide). */
  readonly zoomMin: number;
  /** Below this share of top speed there is no widening; full at `zoomFull`. */
  readonly zoomFrom: number;
  readonly zoomFull: number;
  /** Widening out and settling back rates (per second). */
  readonly zoomOutRate: number;
  readonly zoomInRate: number;
  /** The logical view height changes in steps of this many pixels (each step one canvas resize). */
  readonly zoomStepPx: number;
  /** The push when thrust starts: the view lags the ship by up to this many view pixels, then catches up. */
  readonly pushPx: number;
  readonly pushMs: number;
  /** Thrust counts as started from below `pushIdle` to above `pushOn` throttle, after at least `pushRestMs` idle. */
  readonly pushIdle: number;
  readonly pushOn: number;
  readonly pushRestMs: number;
}

/**
 * The speed effects (camera lead, zoom-out, thrust push, motion dust and streaks) are switched off: the owner found them
 * jarring (2026-11-30, "remove them for now"). The tuning and its tests stay so they can return in a gentler form.
 */
export const SPEED_EFFECTS_ENABLED = false;

export const CAMERA_TUNING: CameraTuning = {
  leadShare: 0.34,
  leadFrom: 0.12,
  leadRate: 2.4,
  leadMaxStep: 160,
  leadDeadband: 0.75,
  zoomMin: 0.88,
  zoomFrom: 0.62,
  zoomFull: 0.97,
  zoomOutRate: 1.1,
  zoomInRate: 1.8,
  zoomStepPx: 4,
  pushPx: 4,
  pushMs: 320,
  pushIdle: 0.05,
  pushOn: 0.3,
  pushRestMs: 350,
};

/**
 * The big-ship view (M7-SHIP-SCALE-PILOT; owner, 2026-12-10: capitals 210 to 280 px long on a view 270 px tall). Not a
 * speed effect, and on while those stay off: while the player flies a ship at least `minLengthPx` long, or a hostile that
 * long is the locked target within `nearPx`, the view widens by the same whole canvas steps as the speed widening
 * (`zoomStepPx`) until that ship fills at most `fillShare` of the view's height, never wider than `zoomMin`. It eases in
 * and out at `rate` per second (at once under Reduce motion). Render only. `enabled: false` turns it off.
 * M7-SHIP-SCALE-CAPITAL: the floor went from 0.75 to 0.65 so the longest capitals keep their margin: at 0.75 the 280 px
 * Dominion filled 78% of the view's height (40 px above and below, under the HUD); at 0.65 it fills 67% and the 269 px
 * Worldbreaker 65%; every hull up to 257 px (the Forge Ark and shorter) gets its full `fillShare` (270 px rest height).
 */
export const BIG_SHIP_VIEW = { enabled: true, minLengthPx: 180, fillShare: 0.62, zoomMin: 0.65, nearPx: 600, rate: 2.5 } as const;

/** The zoom the big-ship view asks for a ship `lengthPx` long on a view `restHeight` tall (1 when it asks none). */
export function bigShipZoom(lengthPx: number, restHeight: number, view: { readonly enabled: boolean; readonly minLengthPx: number; readonly fillShare: number; readonly zoomMin: number } = BIG_SHIP_VIEW): number {
  if (!view.enabled || !Number.isFinite(lengthPx) || lengthPx < view.minLengthPx || !(restHeight > 0)) return 1;
  return Math.max(view.zoomMin, Math.min(1, (view.fillShare * restHeight) / lengthPx));
}

/**
 * The docking view (M7-STATION-PILOT: "the camera frames the berth"). While a docking or undocking sequence runs at a
 * port, the view's centre moves `share` of the way from the ship to its berth and widens (by the same whole canvas
 * steps, never wider than `zoomMin`) until the ship, the berth and `margin` around them fit in `fill` of the view's
 * height. Moored at a port it holds the berth a little wide. Eased at `rate` a second; at once under Reduce motion.
 */
export const DOCK_VIEW = { share: 0.5, fill: 0.8, margin: 90, zoomMin: 0.65, mooredZoom: 0.8, rate: 2.2 } as const;

/** The docking view's target: where between ship and berth the view centres (0..1) and the zoom it asks. */
export function dockViewTarget(ship: { readonly x: number; readonly y: number }, berth: { readonly x: number; readonly y: number } | null, moored: boolean, shipLengthPx: number, restHeight: number): { share: number; zoom: number } {
  if (berth === null || !(restHeight > 0)) return { share: 0, zoom: 1 };
  if (moored) return { share: 0, zoom: DOCK_VIEW.mooredZoom };
  const span = Math.hypot(berth.x - ship.x, berth.y - ship.y) * DOCK_VIEW.share * 2 + shipLengthPx + DOCK_VIEW.margin;
  return { share: DOCK_VIEW.share, zoom: Math.max(DOCK_VIEW.zoomMin, Math.min(1, (DOCK_VIEW.fill * restHeight) / span)) };
}

/**
 * The gathering view (M8-ENDGAME Z1, Dock Nine's Homecoming party): while the ship is within `near` of a station kit's
 * gathering box (world units) and no docking runs, the view centres `share` of the way from the ship to the box's
 * centre and widens (whole canvas steps, never wider than `zoomMin`) until the box and the ship fit in `fill` of the
 * view. When even the widest view cannot hold both, the share drops so the ship stays `shipMargin` inside the view
 * (M8-ENDGAME-POLISH-01): the ship is never framed out. Eased at DOCK_VIEW's rate; at once under Reduce motion.
 */
export const GATHERING_VIEW = { share: 0.9, fill: 0.96, zoomMin: 0.65, shipMargin: 40 } as const;

/** The gathering view's target: the point it aims at, the share of the way there and the zoom, or null when away. */
export function gatheringViewTarget(ship: { readonly x: number; readonly y: number }, box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number; readonly near: number } | null, restWidth: number, restHeight: number): { at: { x: number; y: number }; share: number; zoom: number } | null {
  if (box === null || !(restHeight > 0) || !(restWidth > 0) || !Number.isFinite(ship.x) || !Number.isFinite(ship.y)) return null;
  const dx = Math.max(box.x0 - ship.x, 0, ship.x - box.x1);
  const dy = Math.max(box.y0 - ship.y, 0, ship.y - box.y1);
  if (Math.hypot(dx, dy) > box.near) return null;
  const at = { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 };
  // The view's centre and what it must hold: the box, and the ship where the view leaves it.
  const cx = ship.x + (at.x - ship.x) * GATHERING_VIEW.share;
  const cy = ship.y + (at.y - ship.y) * GATHERING_VIEW.share;
  const halfW = Math.max(box.x1 - cx, cx - box.x0, Math.abs(ship.x - cx) + 40);
  const halfH = Math.max(box.y1 - cy, cy - box.y0, Math.abs(ship.y - cy) + 40);
  const zoom = Math.max(GATHERING_VIEW.zoomMin, Math.min(1, (GATHERING_VIEW.fill * restWidth) / (2 * halfW), (GATHERING_VIEW.fill * restHeight) / (2 * halfH)));
  // The ship stays in view: at this zoom the view's half sizes, less the margin, bound how far the centre may lead it.
  const roomX = restWidth / zoom / 2 - GATHERING_VIEW.shipMargin;
  const roomY = restHeight / zoom / 2 - GATHERING_VIEW.shipMargin;
  const gapX = Math.abs(at.x - ship.x);
  const gapY = Math.abs(at.y - ship.y);
  const share = Math.max(0, Math.min(GATHERING_VIEW.share, gapX > 0 ? roomX / gapX : GATHERING_VIEW.share, gapY > 0 ? roomY / gapY : GATHERING_VIEW.share));
  return { at, share, zoom };
}

/** What the canvas resize allows: the speed widening's steps, as wide as either the speed or the big-ship view asks. */
export const VIEW_TUNING: CameraTuning = { ...CAMERA_TUNING, zoomMin: Math.min(CAMERA_TUNING.zoomMin, BIG_SHIP_VIEW.enabled ? BIG_SHIP_VIEW.zoomMin : 1) };

export interface CameraRig {
  /** The eased lead (view pixels from the ship to the view's centre). */
  readonly leadX: number;
  readonly leadY: number;
  /** The lead actually drawn: whole pixels, moved only past the deadband. */
  readonly shownX: number;
  readonly shownY: number;
  /** The eased zoom (1 = rest). */
  readonly zoom: number;
  /** Time since the thrust push started (ms), or null; and how long the throttle has been idle. */
  readonly pushAge: number | null;
  readonly pushDirX: number;
  readonly pushDirY: number;
  readonly idleMs: number;
}

export const REST_RIG: CameraRig = { leadX: 0, leadY: 0, shownX: 0, shownY: 0, zoom: 1, pushAge: null, pushDirX: 0, pushDirY: 0, idleMs: 1000 };

export interface CameraInput {
  /** World velocity (units per second; one unit is one logical pixel). */
  readonly vx: number;
  readonly vy: number;
  /** Speed as a share of the ship's top speed (0..1). */
  readonly share: number;
  /** Throttle applied this step (0..1) and the ship's heading (0 = north, clockwise). */
  readonly throttle: number;
  readonly heading: number;
  /** Real milliseconds since the last frame (clamped here). */
  readonly dtMs: number;
  /** Half the view (logical pixels at rest). */
  readonly halfW: number;
  readonly halfH: number;
  readonly reducedMotion: boolean;
  /** Paused, docked or in transit: everything settles back to rest. */
  readonly still: boolean;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Exponential easing toward `target` at `rate` per second over `dt` seconds (frame-rate independent, no overshoot). */
export function ease(value: number, target: number, rate: number, dt: number): number {
  return target + (value - target) * Math.exp(-rate * dt);
}

/** Where the lead wants to be: along the velocity, `leadShare` of the half-view ellipse at top speed. */
export function leadTarget(input: Pick<CameraInput, 'vx' | 'vy' | 'share' | 'halfW' | 'halfH'>, tuning: CameraTuning = CAMERA_TUNING): { x: number; y: number } {
  const speed = Math.hypot(input.vx, input.vy);
  const share = Number.isFinite(input.share) ? Math.max(0, Math.min(1, input.share)) : 0;
  if (!(speed > 0) || share <= 0) return { x: 0, y: 0 };
  const ux = input.vx / speed;
  const uy = input.vy / speed;
  const a = tuning.leadShare * input.halfW;
  const b = tuning.leadShare * input.halfH;
  // The ellipse's radius along (ux, uy).
  const r = (a * b) / Math.hypot(b * ux, a * uy);
  const k = smoothstep(tuning.leadFrom, 1, share);
  return { x: ux * r * k, y: uy * r * k };
}

/** How wide the view wants to be at this share of top speed. */
export function zoomTarget(share: number, tuning: CameraTuning = CAMERA_TUNING): number {
  const s = Number.isFinite(share) ? share : 0;
  return 1 - (1 - tuning.zoomMin) * smoothstep(tuning.zoomFrom, tuning.zoomFull, s);
}

/**
 * The logical view height for a zoom, in whole steps of `stepPx` from the rest height (and never wider than
 * `zoomMin` allows): what the canvas is resized to. Rest is exactly the rest height.
 */
export function zoomedHeight(restHeight: number, zoom: number, tuning: CameraTuning = CAMERA_TUNING): number {
  const step = Math.max(1, Math.round(tuning.zoomStepPx));
  const z = Math.max(tuning.zoomMin, Math.min(1, Number.isFinite(zoom) ? zoom : 1));
  const max = Math.floor((restHeight / tuning.zoomMin - restHeight) / step) * step;
  return restHeight + Math.min(max, Math.round((restHeight / z - restHeight) / step) * step);
}

/** One frame of the camera. */
export function stepCamera(rig: CameraRig, input: CameraInput, tuning: CameraTuning = CAMERA_TUNING): CameraRig {
  const dtMs = Math.max(0, Math.min(100, Number.isFinite(input.dtMs) ? input.dtMs : 0));
  const dt = dtMs / 1000;
  if (input.reducedMotion) return { ...REST_RIG, idleMs: rig.idleMs };
  const still = input.still;
  // Lead: eased toward its target, with a cap on how fast it may swing.
  const target = still ? { x: 0, y: 0 } : leadTarget(input, tuning);
  let lx = ease(rig.leadX, target.x, tuning.leadRate, dt);
  let ly = ease(rig.leadY, target.y, tuning.leadRate, dt);
  const mx = lx - rig.leadX;
  const my = ly - rig.leadY;
  const moved = Math.hypot(mx, my);
  const cap = tuning.leadMaxStep * dt;
  if (moved > cap && moved > 0) {
    lx = rig.leadX + (mx / moved) * cap;
    ly = rig.leadY + (my / moved) * cap;
  }
  // Shown in whole pixels; it moves only once the eased value is past the deadband (no one-pixel flicker).
  const shownX = Math.abs(lx - rig.shownX) > tuning.leadDeadband ? Math.round(lx) : rig.shownX;
  const shownY = Math.abs(ly - rig.shownY) > tuning.leadDeadband ? Math.round(ly) : rig.shownY;
  // Zoom: out slowly, back a little faster; exactly 1 once close.
  const zt = still ? 1 : zoomTarget(input.share, tuning);
  let zoom = ease(rig.zoom, zt, zt < rig.zoom ? tuning.zoomOutRate : tuning.zoomInRate, dt);
  if (Math.abs(zoom - 1) < 0.002 && zt === 1) zoom = 1;
  // Push: thrust starting after a rest.
  const idle = input.throttle <= tuning.pushIdle;
  let pushAge = rig.pushAge === null ? null : rig.pushAge + dtMs;
  if (pushAge !== null && pushAge >= tuning.pushMs) pushAge = null;
  let pushDirX = rig.pushDirX;
  let pushDirY = rig.pushDirY;
  if (!still && input.throttle >= tuning.pushOn && rig.idleMs >= tuning.pushRestMs && pushAge === null) {
    pushAge = 0;
    pushDirX = Math.sin(input.heading);
    pushDirY = -Math.cos(input.heading);
  }
  const idleMs = idle ? Math.min(10_000, rig.idleMs + dtMs) : input.throttle >= tuning.pushOn ? 0 : rig.idleMs;
  return { leadX: lx, leadY: ly, shownX, shownY, zoom, pushAge, pushDirX, pushDirY, idleMs };
}

/**
 * The push's offset of the view from the ship this frame (whole view pixels): the view lags behind the ship as it
 * surges forward (so the ship jumps ahead on screen) and then catches up, a quick rise and a slower fall.
 */
export function pushOffset(rig: CameraRig, tuning: CameraTuning = CAMERA_TUNING): { x: number; y: number } {
  if (rig.pushAge === null) return { x: 0, y: 0 };
  const t = rig.pushAge / tuning.pushMs;
  const k = t < 0.25 ? t / 0.25 : 1 - smoothstep(0.25, 1, t);
  return { x: Math.round(-rig.pushDirX * tuning.pushPx * k), y: Math.round(-rig.pushDirY * tuning.pushPx * k) };
}
