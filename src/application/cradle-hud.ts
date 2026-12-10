import type { Content } from '../domain/content-types.ts';
import { SIZE_CLASS, type SizeClass } from '../domain/rock-looks.ts';
import type { GameEvent, GameState } from '../domain/state.ts';
import { selectCradle, type CradleView } from './cradle-views.ts';
import type { HudIcon } from './hud-views.ts';
import type { ContextAction } from './selectors.ts';

/**
 * Rock capture on the HUD and at the dock (M7-WORLDBREAKER-03; docs/design/worldbreaker-rock-capture-2026-12.md): the
 * words for every refusal id the domain sends (`cradle.<code>`, src/domain/commands.ts), the GRAB / LET GO button, CRUSH
 * on the mining button, the target card's one line, the toasts for the cradle events and the Market's sell-whole row.
 * Every yes or no here is the read model's (src/application/cradle-views.ts `selectCradle`, which calls the same
 * blocker functions the commands use); this module only words it. Candidate words, written with the narrative skill:
 * narrative/passes/2026-12-10-worldbreaker-controls-words.md.
 */

/** Every refusal code the cradle commands send (the domain's message is `cradle.<code>`). */
export const CRADLE_REFUSAL_CODES = ['no-grip', 'docked', 'jaws-full', 'no-rock', 'alive', 'cut', 'too-big', 'too-fast', 'out-of-reach', 'not-ahead', 'no-tool', 'cargo-full', 'not-docked', 'not-traded', 'credit-cap', 'jaws-busy', 'rock-held', 'bad-command'] as const;
export type CradleRefusal = (typeof CRADLE_REFUSAL_CODES)[number];

/** A refusal in full (the toast's accessible name, the log, the button's reason) and in a few words (the toast). */
export const CRADLE_REFUSALS: Readonly<Record<CradleRefusal, { readonly text: string; readonly short: string }>> = {
  'no-grip': { text: 'This ship has no jaws.', short: 'No jaws on this ship' },
  docked: { text: 'Not while docked. Sell the rock whole in the Market, or undock first.', short: 'Not while docked' },
  'jaws-full': { text: 'The jaws are full. Sell or let go of this rock first.', short: 'Jaws full' },
  'no-rock': { text: 'No rock there.', short: 'No rock there' },
  alive: { text: 'The jaws will not close on it. Something in it is alive.', short: 'Something in it is alive' },
  cut: { text: 'Already cut. It would crack in the jaws.', short: 'Already cut' },
  'too-big': { text: 'Too big for the jaws.', short: 'Too big for the jaws' },
  'too-fast': { text: 'Too fast. Slow right down to grab.', short: 'Too fast to grab' },
  'out-of-reach': { text: 'Out of reach. Bring the jaws closer.', short: 'Out of reach' },
  'not-ahead': { text: 'Turn the nose onto it to grab.', short: 'Turn the nose onto it' },
  'no-tool': { text: 'No mining tool fitted. The jaws can hold, but not crush.', short: 'No mining tool' },
  'cargo-full': { text: 'Hold full. Make room first.', short: 'Hold full' },
  'not-docked': { text: 'Dock at a station to sell it whole.', short: 'Dock to sell it' },
  'not-traded': { text: 'This station does not buy that ore.', short: 'Not bought here' },
  'credit-cap': { text: 'Your account is at its limit.', short: 'Account at its limit' },
  'jaws-busy': { text: 'The cutters are on the rock in the jaws. CRUSH it, or let go.', short: 'Jaws busy' },
  'rock-held': { text: 'Sell the rock in the jaws first.', short: 'Sell the rock first' },
  'bad-command': { text: 'The jaws did not take that order.', short: 'Jaws refused' },
};

const isRefusal = (code: string): code is CradleRefusal => (CRADLE_REFUSAL_CODES as readonly string[]).includes(code);

/** The words for a refused command's message: a `cradle.<code>` id worded, anything else as it came. */
export function cradleRefusal(detail: string): string {
  const code = detail.startsWith('cradle.') ? detail.slice('cradle.'.length) : '';
  return isRefusal(code) ? CRADLE_REFUSALS[code].text : detail;
}

/** A refusal's few words for the toast, or undefined when the message is not a cradle id. */
export function cradleRefusalShort(detail: string): string | undefined {
  const code = detail.startsWith('cradle.') ? detail.slice('cradle.'.length) : '';
  return isRefusal(code) ? CRADLE_REFUSALS[code].short : undefined;
}

/** Buttons, the card line's pieces, the Market row and the tester's option. */
export const CRADLE_WORDS = {
  grab: 'GRAB',
  letGo: 'LET GO',
  crush: 'CRUSH',
  stop: 'STOP',
  grabReason: 'Close the jaws on it',
  letGoReason: 'Hold to let go. The rock is lost.',
  /** LET GO lifted before the hold filled. */
  holdHint: 'Hold LET GO to open the jaws.',
  holdHintShort: 'Hold to let go',
  crushReason: 'Grind it into the hold',
  crushing: 'Crushing into the hold',
  fits: 'Fits the jaws',
  coreFound: 'core found',
  jawsHead: 'IN THE JAWS',
  sellWhole: 'Sell whole',
  rockField: 'Rock field',
  rockFieldLine: 'Meteoroids, rocks and a boulder ahead, and mining tools in empty mining slots. No station here, so no selling whole.',
  noEnemies: 'No enemies',
} as const;

/**
 * PIP's lesson for the first grab: drafted, not wired. A lesson card is voiced (every static PIP line needs a rendered
 * clip, tests/unit/pip-voice.test.ts) and no voice could be rendered here; and no player can fly a Worldbreaker in the
 * campaign yet, while the combat tester shows no coaching. Wire it (content/tutorial.json, a `grip-near` trigger and a
 * `grabbed` done condition, a GRAB coach target) with its clip when the campaign hands the Worldbreaker over.
 */
export const CRADLE_LESSON = {
  text: 'Nose onto a rock that fits, slow right down, then [[GRAB]].',
  detail: 'Sell it whole at a station, or [[CRUSH]] it into the hold as you fly.\nLet go and it is gone. I have logged that in advance.',
} as const;

const fmt = (n: number): string => n.toLocaleString('en-US');
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const oreName = (content: Content, resource: string): string => content.resources.get(resource)?.name.toLowerCase() ?? 'ore';

/** The GRAB / LET GO button: GRAB with a rock selected (greyed with its refusal), LET GO while holding (hold to confirm). */
export interface GripButtonView {
  readonly kind: 'grab' | 'let-go';
  readonly label: string;
  readonly enabled: boolean;
  readonly reason: string;
  /** The refusal code when GRAB is greyed (the button's data attribute; QA reads it). */
  readonly blocker: string | null;
  /** LET GO: held down to confirm (src/app/main.ts, `LET_GO_HOLD_MS`). */
  readonly hold: boolean;
}

export interface CradleHudView {
  readonly grip: GripButtonView | null;
  /** CRUSH or STOP on the mining button while a rock is held. */
  readonly crush: ContextAction | null;
}

/** How long LET GO is held before the jaws open (real milliseconds; a presentation guard, never a game rule). */
export const LET_GO_HOLD_MS = 800;

/** The jaws' buttons in flight, or null on a hull without jaws, at a dock, or with nothing to show. */
export function cradleHud(content: Content, state: GameState, view: CradleView = selectCradle(content, state)): CradleHudView | null {
  if (!view.grip || state.dockedAt !== null) return null;
  let grip: GripButtonView | null = null;
  if (view.held !== null) grip = { kind: 'let-go', label: CRADLE_WORDS.letGo, enabled: true, reason: CRADLE_WORDS.letGoReason, blocker: null, hold: true };
  else if (view.grab !== null) {
    const b = view.grab.blocker;
    grip = { kind: 'grab', label: CRADLE_WORDS.grab, enabled: b === null, reason: b === null ? CRADLE_WORDS.grabReason : CRADLE_REFUSALS[b].text, blocker: b, hold: false };
  }
  let crush: ContextAction | null = null;
  if (view.held !== null) {
    if (view.held.crushing) crush = { kind: 'uncrush', label: CRADLE_WORDS.stop, enabled: true, reason: CRADLE_WORDS.crushing };
    else crush = { kind: 'crush', label: CRADLE_WORDS.crush, enabled: view.crushBlocker === null, reason: view.crushBlocker === null ? CRADLE_WORDS.crushReason : CRADLE_REFUSALS[view.crushBlocker].text };
  }
  return grip === null && crush === null ? null : { grip, crush };
}

/** Blockers that leave a rock fitting the jaws: the pilot has only to fly (slower, closer, nose on). */
const STILL_FITS: ReadonlySet<string> = new Set(['too-fast', 'out-of-reach', 'not-ahead']);

/**
 * The target card's line for a rock while flying a hull with jaws (from `selectCradle(...).grab`): "Fits the jaws ·
 * 48 ferrite · core found", or why not ("Too big for the jaws"). Units only when the card may show the yield
 * (`known`: in range, in scanner reach or deep-scanned, as the card's own detail), or when the rock is in the jaws'
 * reach (nothing stops the grab, or only the nose: a capital's centre sits far behind its jaws, past mining range).
 * Null when there is nothing to say.
 */
export function cradleCardLine(content: Content, state: GameState, view: CradleView, known: boolean): string | null {
  const g = view.grab;
  if (g === null) return null;
  if (g.blocker === null || STILL_FITS.has(g.blocker)) {
    const rock = state.asteroids.find((a) => a.id === g.rock);
    const readable = known || g.blocker === null || g.blocker === 'not-ahead';
    // "22 copper", not "22 copper ore": the line is short on a phone, and the card already says it is a rock.
    const units = readable && rock !== undefined ? ` · ${g.units} ${oreName(content, rock.resource).replace(/ ore$/, '')}` : '';
    return `${CRADLE_WORDS.fits}${units}${g.coreFound ? ` · ${CRADLE_WORDS.coreFound}` : ''}`;
  }
  if (g.blocker === 'jaws-full' || g.blocker === 'cut' || g.blocker === 'too-big' || g.blocker === 'alive') return CRADLE_REFUSALS[g.blocker].short;
  return null;
}

/** A toast for a cradle event. */
export interface CradleToast {
  readonly text: string;
  readonly short: string;
  readonly icon: HudIcon;
  readonly ms: number;
}

/**
 * The toast for a cradle event, or null for one that stays quiet (a crush stopped by hand or by docking: the button
 * already says it; a chip after the first on the same rock: the chips fly and the sound plays). `firstChip`: this is
 * the first chip off the rock now held (the caller keeps that memory).
 */
export function cradleToast(content: Content, e: GameEvent, firstChip: boolean): CradleToast | null {
  switch (e.type) {
    case 'RockGrabbed': {
      const size: SizeClass = SIZE_CLASS[e.kind];
      return { text: `${cap(size)} locked in the jaws. ${e.units} ${oreName(content, e.resource)}.${e.core ? ' A sealed core came with it.' : ''}`, short: `${cap(size)} locked · ${e.units} ore`, icon: 'tow', ms: 2600 };
    }
    case 'RockChipped':
      return firstChip ? { text: `The rock took the hit for you. ${e.units} ore knocked off.`, short: 'The rock took the hit', icon: 'shield', ms: 2400 } : null;
    case 'RockCracked':
      return { text: `The rock split under fire. ${e.units} ${oreName(content, e.resource)} lost.`, short: 'The rock split', icon: 'warn', ms: 3200 };
    case 'RockReleased':
      return e.reason === 'towed'
        ? { text: 'The tow opened the jaws. The rock is lost.', short: 'Rock lost in the tow', icon: 'warn', ms: 3200 }
        : { text: `Let go. ${e.units} ${oreName(content, e.resource)} drifts off for good.`, short: 'Rock let go', icon: 'tow', ms: 2600 };
    case 'CrushStarted':
      return { text: 'Crushing. Ore runs aft to the hold.', short: 'Crushing', icon: 'mine', ms: 1800 };
    case 'CrushStopped':
      if (e.reason === 'cargo-full') return { text: 'Hold full. The cutters stop.', short: 'Hold full', icon: 'cargo', ms: 2200 };
      if (e.reason === 'no-tool') return { text: 'No mining tool. The cutters stop.', short: 'No mining tool', icon: 'mine', ms: 2200 };
      return null;
    case 'RockCrushed':
      return { text: `Rock crushed to the last unit.${e.coreLost ? ' The sealed core went with it.' : ''}`, short: 'Rock crushed', icon: 'mine', ms: 2600 };
    case 'RockDelivered':
      return { text: `Sold whole: ${e.units} ${oreName(content, e.resource)} for ${fmt(e.credits)} Cr.${e.core !== null ? ` Core: ${e.core.units} ${oreName(content, e.core.resource)} in the hold.` : ''}`, short: `Sold whole · +${fmt(e.credits)} Cr`, icon: 'credits', ms: 3200 };
    default:
      return null;
  }
}

/** The Market's sell-whole row while docked with a rock in the jaws (from `selectCradle(...).sale`). */
export interface RockSaleView {
  /** The button: "Sell whole · +1,234 Cr", or the refusal. */
  readonly label: string;
  readonly enabled: boolean;
  /** What is in the jaws and what the quote is made of. */
  readonly line: string;
  /** The sealed core's goods coming with the sale, or null. */
  readonly core: string | null;
  /** Why it cannot be sold here, or null. */
  readonly blocked: string | null;
  /** The market version the quote was made against (SellRock carries it; a stale one is refused). */
  readonly quoteVersion: number;
}

export function rockSaleView(content: Content, state: GameState, view: CradleView = selectCradle(content, state)): RockSaleView | null {
  const sale = view.sale;
  const held = view.held;
  if (sale === null || held === null) return null;
  const ore = oreName(content, held.resource);
  const size = cap(SIZE_CLASS[held.kind]);
  const q = sale.quote;
  const blocked = sale.blocker === null ? null : CRADLE_REFUSALS[sale.blocker].text;
  // The button carries the price; the line says what is sold, and the brokerage when the market takes one.
  const line = q === null ? `${size} of ${held.units} ${ore}` : `${size} of ${q.units} ${ore}${q.fee > 0 ? ` · ${fmt(q.gross)} Cr less ${fmt(q.fee)} brokerage` : ''}`;
  const core = q?.core ? `Sealed core: ${q.core.units} ${oreName(content, q.core.resource)} to the hold` : null;
  return { label: q === null || blocked !== null ? CRADLE_WORDS.sellWhole : `${CRADLE_WORDS.sellWhole} · +${fmt(q.total)} Cr`, enabled: blocked === null && q !== null, line, core, blocked, quoteVersion: sale.quoteVersion };
}
