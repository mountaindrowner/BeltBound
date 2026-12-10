import { carryProfile, coreFound, crushBlocker, grabBlocker, gripOf, heldKind, rockSaleQuote, sellRockBlocker, type GrabBlocker, type RockSaleQuote, type SellRockBlocker } from '../domain/cradle.ts';
import type { Content, RockKind } from '../domain/content-types.ts';
import { flightProfile, shipStats } from '../domain/stats.ts';
import type { GameState } from '../domain/state.ts';

/**
 * Read models for rock capture (M7-WORLDBREAKER-02, src/domain/cradle.ts): facts only, no words, for the art and ship
 * life ticket (the jaw, clamp, carry, crush and chip cues) and the UI ticket (the GRAB / LET GO button, the target
 * card's line, CRUSH on the mining button, the dock's sell-whole quote). Every answer comes from the same functions the
 * commands use (`grabBlocker`, `crushBlocker`, `sellRockBlocker`, `rockSaleQuote`, `carryProfile`); nothing here
 * re-derives a rule. Refusal codes are ids for the words ticket to word (docs/production/NEXT.md).
 */

/** The jaws open toward a selected rock that fits once it is this close to the jaws (world units). Presentation only. */
export const JAWS_OPEN_RANGE = 160;

/** What the jaws hold now, for the cues and the HUD. */
export interface HeldRockView {
  readonly rock: string;
  readonly resource: string;
  /** The size as caught and the size it shows now (it steps down as it is crushed or chipped). */
  readonly caughtKind: RockKind;
  readonly kind: RockKind;
  readonly radius: number;
  readonly units: number;
  readonly captured: number;
  /** Mass now against mass when caught, permille (the ship life's carried weight). */
  readonly massPermille: number;
  /** Units knocked off against what breaks it, permille: 0 sound, 1000 splits. */
  readonly crackPermille: number;
  readonly crushing: boolean;
  /** A sealed core is aboard it. */
  readonly core: boolean;
  /** Ticks since the jaws closed (the clamp and lock cue). */
  readonly heldTicks: number;
  /** Top speed and turn rate while holding it, permille of the same ship's without it. */
  readonly speedPermille: number;
  readonly turnPermille: number;
}

export interface CradleView {
  /** The flown hull has jaws. */
  readonly grip: boolean;
  readonly held: HeldRockView | null;
  /** The jaws spread toward a selected rock that fits and is near (the honest "yes, this one fits"), and how wide. */
  readonly jaws: { readonly open: boolean; readonly width: number };
  /** The selected rock: whether GrabRock would take it now and, if not, why. Null when nothing rock-like is selected or no grip. */
  readonly grab: { readonly rock: string; readonly blocker: GrabBlocker | null; readonly units: number; readonly coreFound: boolean } | null;
  /** Why CrushRock(on) would be refused now, or null. */
  readonly crushBlocker: ReturnType<typeof crushBlocker>;
  /** Docked with a rock: the sell-whole quote and why SellRock would be refused, with the market version to send. */
  readonly sale: { readonly quote: RockSaleQuote | null; readonly blocker: SellRockBlocker | null; readonly quoteVersion: number } | null;
}

/** Everything about the jaws the render and UI read. */
export function selectCradle(content: Content, state: GameState): CradleView {
  const grip = gripOf(content, state);
  const held = state.systems.cradle;
  const stats = shipStats(content, state);
  let heldView: HeldRockView | null = null;
  if (held !== null && grip !== null) {
    const base = flightProfile(stats);
    const carried = carryProfile(base, grip, held);
    heldView = {
      rock: held.rock,
      resource: held.resource,
      caughtKind: held.kind,
      kind: heldKind(held),
      radius: held.radius,
      units: held.units,
      captured: held.captured,
      massPermille: Math.floor((held.units * 1000) / held.captured),
      crackPermille: Math.min(1000, Math.floor((held.chipped * 1000 * 1000) / (held.captured * grip.breakPermille))),
      crushing: held.crushing,
      core: held.core !== null,
      heldTicks: Math.max(0, state.tick - held.grabbedTick),
      speedPermille: Math.round((carried.maxSpeed * 1000) / base.maxSpeed),
      turnPermille: Math.round((carried.turnRate * 1000) / base.turnRate),
    };
  }
  const rock = grip === null || state.target === null ? undefined : state.asteroids.find((a) => a.id === state.target);
  const grab = rock === undefined ? null : { rock: rock.id, blocker: grabBlocker(content, state, rock.id), units: rock.remaining, coreFound: coreFound(content, state, rock.id) !== null };
  let jaws = { open: false, width: 0 };
  if (rock !== undefined && grab !== null && (grab.blocker === null || grab.blocker === 'too-fast' || grab.blocker === 'out-of-reach' || grab.blocker === 'not-ahead')) {
    const hull = content.hulls.get(state.hullId)!;
    const gap = Math.hypot(rock.x - state.ship.x, rock.y - state.ship.y) - rock.radius - hull.collisionRadius;
    // Jaws wider than what they close on: the rock's width plus 2.
    if (gap <= JAWS_OPEN_RANGE) jaws = { open: true, width: Math.ceil(rock.radius * 2) + 2 };
  }
  const market = state.dockedAt === null ? undefined : state.markets[state.dockedAt];
  const sale = held === null || state.dockedAt === null ? null : { quote: rockSaleQuote(content, state), blocker: sellRockBlocker(content, state, stats.cargoCapacity), quoteVersion: market?.version ?? 0 };
  return { grip: grip !== null, held: heldView, jaws, grab, crushBlocker: held === null ? null : crushBlocker(state, stats), sale };
}
