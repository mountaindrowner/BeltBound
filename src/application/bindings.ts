import type { WeaponGroup } from '../domain/aim.ts';

/**
 * Aim mode and the fire bindings (M7-COMBAT-ACTIVE). Device settings, like Reduce motion: kept in the browser's
 * settings store (localStorage, by src/app/main.ts), never in the save. Pure: parse, serialise, and turn the controls
 * held down into the weapon groups held (src/domain/aim.ts).
 *
 * Codes are the browser's `KeyboardEvent.code` (`KeyF`, `KeyX`, `Digit1`, ...) or `Mouse0`, `Mouse1`, `Mouse2` (left,
 * middle and right button; `Mouse3`, `Mouse4` for side buttons).
 */

export type AimMode = 'auto' | 'manual';
export const AIM_MODES: readonly AimMode[] = ['auto', 'manual'];

/** What a binding does. */
export type FireAction = 'fire-left' | 'fire-right' | 'fire-all' | 'fire-missiles';
export const FIRE_ACTIONS: readonly FireAction[] = ['fire-left', 'fire-right', 'fire-all', 'fire-missiles'];

/** Two slots per action (a mouse button and a key, say); null is an empty slot. */
export type FireBindings = Readonly<Record<FireAction, readonly [string | null, string | null]>>;

/**
 * The defaults (owner, 2026-12-08: left click the left guns, right click the right guns, both for both; middle click or
 * a key for all; a key for missiles). Space is the brake, so "all guns" takes X; F fires missiles. From M7-MAIN-GUNS
 * (the lead's bindings, DECISIONS 2026-12-10) the buttons fire the main guns on top (`weaponGroup` in
 * src/domain/aim.ts): left click the main gun (a two-main hull's fore one), right click a two-main hull's aft one, or
 * the one main gun again; middle click or X every main gun. Guns the pilot set to Manual fire with their side as before.
 */
export const DEFAULT_BINDINGS: FireBindings = Object.freeze({
  'fire-left': ['Mouse0', null],
  'fire-right': ['Mouse2', null],
  'fire-all': ['Mouse1', 'KeyX'],
  'fire-missiles': ['KeyF', null],
});

/** The phase screen's key (M7-COMBAT-HANDSON: every piece of combat tech has a key on PC). */
export const PHASE_KEY = 'KeyV';

/** GRAB / LET GO on a hull with jaws (M7-WORLDBREAKER-03): G, held for LET GO. Fixed for now, like V. */
export const GRIP_KEY = 'KeyG';

/**
 * Keys the flight already uses (steering, brake, strafe, the context action, spells, the phase screen, the jaws, the menu): a fire binding may not
 * take one, or one press would do two things.
 */
export const RESERVED_CODES: ReadonlySet<string> = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyE', 'Enter', 'NumpadEnter', 'KeyQ', 'KeyR', PHASE_KEY, GRIP_KEY, 'Escape', 'Tab']);

const CODE = /^(Mouse[0-4]|Key[A-Z]|Digit[0-9]|Numpad[0-9]|F([1-9]|1[0-2])|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|CapsLock|ControlLeft|ControlRight|AltLeft|AltRight|Backspace|Insert|Delete|Home|End|PageUp|PageDown|NumpadAdd|NumpadSubtract|NumpadMultiply|NumpadDivide|NumpadDecimal)$/;

/** Can a fire action take this code? A known key or button the flight does not already use. */
export function bindable(code: string): boolean {
  return CODE.test(code) && !RESERVED_CODES.has(code);
}

/**
 * The aim mode from the stored text. `manual` is Hands-on (M7-COMBAT-HANDSON): you fire your main guns (the mouse and
 * its buttons on PC, a held FIRE on a phone) and the turrets join in. `auto` is the All automatic assist. Since
 * 2026-12-09 Hands-on is the default on every device (owner: "the game is too much auto fire"): a stored `auto` was
 * only ever written when the player picked it, so it is kept; nothing stored (or anything unreadable) is Hands-on.
 */
export function parseAimMode(raw: string | null | undefined): AimMode {
  return raw === 'auto' ? 'auto' : 'manual';
}

/**
 * The bindings from the stored JSON. Anything unreadable falls back to the defaults, action by action: an unknown or
 * reserved code empties its slot, and a code bound twice keeps only its first place (in action order).
 */
export function parseBindings(raw: string | null | undefined): FireBindings {
  let data: unknown;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) return DEFAULT_BINDINGS;
  const seen = new Set<string>();
  const out = {} as Record<FireAction, readonly [string | null, string | null]>;
  for (const action of FIRE_ACTIONS) {
    const slots = (data as Record<string, unknown>)[action];
    if (!Array.isArray(slots) || slots.length !== 2) {
      out[action] = DEFAULT_BINDINGS[action];
      for (const c of DEFAULT_BINDINGS[action]) if (c !== null) seen.add(c);
      continue;
    }
    const take = (v: unknown): string | null => {
      if (typeof v !== 'string' || !bindable(v) || seen.has(v)) return null;
      seen.add(v);
      return v;
    };
    out[action] = [take(slots[0]), take(slots[1])];
  }
  return out;
}

export function serializeBindings(b: FireBindings): string {
  return JSON.stringify(Object.fromEntries(FIRE_ACTIONS.map((a) => [a, b[a]])));
}

/**
 * Bind `code` to one slot of an action. The code leaves any other place it held (one press, one action). Refused
 * (returns null) for a code the flight already uses or does not know.
 */
export function rebind(b: FireBindings, action: FireAction, slot: 0 | 1, code: string): FireBindings | null {
  if (!bindable(code)) return null;
  const out = {} as Record<FireAction, readonly [string | null, string | null]>;
  for (const a of FIRE_ACTIONS) {
    const [x, y] = b[a];
    out[a] = [x === code ? null : x, y === code ? null : y];
  }
  const slots = [...out[action]] as [string | null, string | null];
  slots[slot] = code;
  out[action] = slots;
  return out;
}

/** Empty one slot. */
export function unbind(b: FireBindings, action: FireAction, slot: 0 | 1): FireBindings {
  const slots = [...b[action]] as [string | null, string | null];
  slots[slot] = null;
  return { ...b, [action]: slots };
}

/** The actions whose bound controls are down now. */
export function actionsHeld(b: FireBindings, down: ReadonlySet<string>): FireAction[] {
  return FIRE_ACTIONS.filter((a) => b[a].some((c) => c !== null && down.has(c)));
}

/**
 * The weapon groups held for these actions. The centre group (nose guns and turrets on the keel) fires with either
 * side, so a ship whose only gun sits on the centre line answers both clicks; "all" is every gun group, not the
 * missiles, which have their own control.
 */
export function groupsFor(actions: readonly FireAction[]): WeaponGroup[] {
  const held = new Set<WeaponGroup>();
  for (const a of actions) {
    if (a === 'fire-left') held.add('left').add('centre');
    if (a === 'fire-right') held.add('right').add('centre');
    if (a === 'fire-all') held.add('left').add('right').add('centre');
    // MISSILE is a press, not a hold (M7-COMBAT-HANDSON): its binding sends `LaunchMissiles` (src/app/main.ts).
  }
  return (['left', 'right', 'centre', 'missiles'] as const).filter((g) => held.has(g));
}

/** A short name for a code, as shown in the controls list. */
export function codeLabel(code: string | null): string {
  if (code === null) return '';
  const mouse: Record<string, string> = { Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Mouse back', Mouse4: 'Mouse forward' };
  if (mouse[code]) return mouse[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return code.replace(/(Left|Right)$/, ' $1');
}
