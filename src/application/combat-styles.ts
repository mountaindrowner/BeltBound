/**
 * Combat styles (M7-COMBAT-STYLES; owner, 2026-12-09: "give me some different variants of what active combat would look
 * like ... and then let's try different variants in this one"; paper docs/design/combat-variants-2026-12.md). What a
 * press of FIRE, a drag, or letting go of the stick does under Hands-on. A device setting, like Aim: kept in the
 * browser's settings store by src/app/main.ts, never in the save. The combat tester has its own pick for its session.
 *
 * - `hold` (A, the baseline): hold FIRE and your guns shoot your target.
 * - `stick` (B): FIRE is a second stick. A tap fires a short burst at the target; a drag aims the guns that way.
 * - `letgo` (F): the guns fire on their own while you are not steering; steering holds them.
 * - `charge` (E): hold FIRE to charge, let go inside the bright band for a full volley (src/domain/volley.ts).
 *
 * Every style keeps the PC mouse reticle and the split left and right gun buttons (the lead took the paper's suggested
 * answer, DECISIONS 2026-12-09). Words: candidate pass narrative/passes/2026-12-09-combat-style-words.md. Pure.
 */
export type CombatStyle = 'hold' | 'stick' | 'letgo' | 'charge';

/** In the order the picker shows them (the paper's build order after the baseline). */
export const COMBAT_STYLES: readonly CombatStyle[] = ['hold', 'stick', 'letgo', 'charge'];

/** The default on every device: today's game. */
export const DEFAULT_COMBAT_STYLE: CombatStyle = 'hold';

/** The style from the stored text; anything unknown or missing is the default. */
export function parseCombatStyle(raw: string | null | undefined): CombatStyle {
  return COMBAT_STYLES.includes(raw as CombatStyle) ? (raw as CombatStyle) : DEFAULT_COMBAT_STYLE;
}

export interface CombatStyleWords {
  /** The paper's letter, kept so the owner can match a style to its section. */
  readonly letter: string;
  readonly label: string;
  /** One line on a touch screen. */
  readonly touch: string;
  /** One line with a mouse. */
  readonly mouse: string;
}

/** The picker's words (candidate; plain UI, no speaker, no em dashes). */
export const COMBAT_STYLE_WORDS: Readonly<Record<CombatStyle, CombatStyleWords>> = {
  hold: { letter: 'A', label: 'Hold to fire', touch: 'Hold FIRE and your guns shoot your target.', mouse: 'Hold a gun button to fire at the mouse.' },
  stick: { letter: 'B', label: 'Aim stick', touch: 'Tap FIRE for a quick burst. Drag it to aim your guns.', mouse: 'The mouse aims, as in Hold to fire.' },
  letgo: { letter: 'F', label: 'Let go to shoot', touch: 'Ease off the stick and your guns fire. Push it to dodge.', mouse: 'Your guns fire while no steering key is held.' },
  charge: { letter: 'E', label: 'Charge and release', touch: 'Hold FIRE to charge. Let go in the bright band for a full volley.', mouse: 'Hold a gun button to charge. Let go in the bright band.' },
};

/** The other words of the styles: the picker's row, its note, and the FIRE button's reasons. */
export const STYLE_WORDS = {
  row: 'Combat style',
  /** Settings, under the picker, while Aim is All automatic. */
  needsHandsOn: 'Styles apply with Aim set to Hands-on.',
  // F: the FIRE button becomes a small switch that holds the guns.
  holdLabel: 'HOLD',
  holdReason: 'Guns fire when you let go of the stick. Tap to hold them.',
  heldLabel: 'FIRE',
  heldReason: 'Guns are holding. Tap to let them fire.',
  // E: FIRE charges.
  chargeReason: 'Hold to charge. Let go in the bright band.',
  // B: FIRE is a stick.
  stickReason: 'Tap for a burst. Drag to aim.',
} as const;

/** "A. Hold to fire": the picker's option text. */
export function styleOption(style: CombatStyle): string {
  const w = COMBAT_STYLE_WORDS[style];
  return `${w.letter}. ${w.label}`;
}

/** The style's one line for this device. */
export function styleLine(style: CombatStyle, mouse: boolean): string {
  const w = COMBAT_STYLE_WORDS[style];
  return mouse ? w.mouse : w.touch;
}
