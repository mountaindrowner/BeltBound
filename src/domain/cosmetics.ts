import type { Content } from './content-types.ts';
import { fail, ok, STANDARD_LIVERY, type GameEvent, type GameState, type Result } from './state.ts';

/**
 * Cosmetics (M8-ENDGAME E1a; docs/design/endgame-side-quests-2026-12.md §4.5, §8.1): liveries (a palette swap a ship
 * wears and keeps when parked), pilot titles, hull decals and monuments, from content/cosmetics.json, each unlocked by
 * a flag. Look only: nothing here changes stats, prices or fit. `livery.standard` is every ship's own paint, always
 * unlocked even when the file does not list it. The commands (SetLivery, SetTitle, SetDecal) and the Pilot card and
 * Hangar (src/application/selectors.ts) share these checks.
 */

export type CosmeticRefusal = 'unknown-livery' | 'livery-locked' | 'unknown-title' | 'title-locked' | 'unknown-decal' | 'decal-locked';

/** Is this livery known (listed, or the standard paint)? */
export const liveryKnown = (content: Content, livery: string): boolean => livery === STANDARD_LIVERY || content.cosmetics.liveries.has(livery);

/** Why this livery cannot be worn now, or null. */
export function liveryBlocker(content: Content, state: GameState, livery: unknown): { readonly code: CosmeticRefusal; readonly text: string } | null {
  if (typeof livery !== 'string' || !liveryKnown(content, livery)) return { code: 'unknown-livery', text: `no livery ${String(livery)}` };
  const def = content.cosmetics.liveries.get(livery);
  if (def !== undefined && def.unlockedBy !== null && state.flags[def.unlockedBy] !== true) return { code: 'livery-locked', text: `${def.name} is not unlocked yet` };
  return null;
}

/** Why this title cannot be shown now, or null (null clears the title). */
export function titleBlocker(content: Content, state: GameState, title: unknown): { readonly code: CosmeticRefusal; readonly text: string } | null {
  if (title === null) return null;
  const def = typeof title === 'string' ? content.cosmetics.titles.get(title) : undefined;
  if (def === undefined) return { code: 'unknown-title', text: `no title ${String(title)}` };
  if (state.flags[def.unlockedBy] !== true) return { code: 'title-locked', text: `${def.name} is not earned yet` };
  return null;
}

/** Why this decal cannot be worn now, or null (null clears the decal). */
export function decalBlocker(content: Content, state: GameState, decal: unknown): { readonly code: CosmeticRefusal; readonly text: string } | null {
  if (decal === null) return null;
  const def = typeof decal === 'string' ? content.cosmetics.decals.get(decal) : undefined;
  if (def === undefined) return { code: 'unknown-decal', text: `no decal ${String(decal)}` };
  if (state.flags[def.unlockedBy] !== true) return { code: 'decal-locked', text: `${def.name} is not unlocked yet` };
  return null;
}

/**
 * Paint a ship (SetLivery): docked, the flown ship or one parked at this station. Wearing the paint it already wears
 * changes nothing and says nothing.
 */
export function setLivery(content: Content, state: GameState, ship: unknown, livery: unknown): Result<{ state: GameState; events: GameEvent[] }> {
  if (state.dockedAt === null) return fail('not-docked', 'dock to repaint a ship');
  if (typeof ship !== 'string') return fail('unknown-ship', 'which ship?');
  const flown = ship === state.activeShipId;
  const parked = state.hangar.find((sh) => sh.id === ship);
  if (!flown && parked === undefined) return fail('unknown-ship', `no ship ${ship}`);
  if (!flown && parked!.station !== state.dockedAt) return fail('elsewhere', `your ${parked!.name} is parked at another station`);
  const blocked = liveryBlocker(content, state, livery);
  if (blocked !== null) return fail(blocked.code, blocked.text);
  const paint = livery as string;
  if ((flown ? state.livery : parked!.livery) === paint) return ok({ state, events: [] });
  const next = flown ? { ...state, livery: paint } : { ...state, hangar: state.hangar.map((sh) => (sh.id === ship ? { ...sh, livery: paint } : sh)) };
  return ok({ state: next, events: [{ type: 'LiverySet', ship, livery: paint }] });
}

/** Show a title by the pilot's name (SetTitle), or none. Anywhere: it is a look. */
export function setTitle(content: Content, state: GameState, title: unknown): Result<{ state: GameState; events: GameEvent[] }> {
  const blocked = titleBlocker(content, state, title);
  if (blocked !== null) return fail(blocked.code, blocked.text);
  const t = title as string | null;
  if (state.pilot.title === t) return ok({ state, events: [] });
  return ok({ state: { ...state, pilot: { ...state.pilot, title: t } }, events: [{ type: 'TitleSet', title: t }] });
}

/** Wear a hull decal (SetDecal), or none. Anywhere: it is a look. */
export function setDecal(content: Content, state: GameState, decal: unknown): Result<{ state: GameState; events: GameEvent[] }> {
  const blocked = decalBlocker(content, state, decal);
  if (blocked !== null) return fail(blocked.code, blocked.text);
  const d = decal as string | null;
  if (state.pilot.decal === d) return ok({ state, events: [] });
  return ok({ state: { ...state, pilot: { ...state.pilot, decal: d } }, events: [{ type: 'DecalSet', decal: d }] });
}

/** The monuments standing by the first claim's rock, in slot order (render reads it; A1 draws them). */
export function standingMonuments(content: Content, state: GameState): readonly string[] {
  return [...content.cosmetics.monuments.values()].filter((m) => state.flags[m.unlockedBy] === true).sort((a, b) => a.slot - b.slot).map((m) => m.id);
}

/** A loaded save's look, kept to what this content knows: an unknown livery becomes the standard paint, an unknown title or decal none. */
export function withKnownCosmetics(content: Content, state: GameState): GameState {
  const livery = liveryKnown(content, state.livery) ? state.livery : STANDARD_LIVERY;
  const title = state.pilot.title !== null && !content.cosmetics.titles.has(state.pilot.title) ? null : state.pilot.title;
  const decal = state.pilot.decal !== null && !content.cosmetics.decals.has(state.pilot.decal) ? null : state.pilot.decal;
  const hangarOk = state.hangar.every((sh) => liveryKnown(content, sh.livery));
  if (livery === state.livery && title === state.pilot.title && decal === state.pilot.decal && hangarOk) return state;
  return {
    ...state,
    livery,
    pilot: { ...state.pilot, title, decal },
    hangar: hangarOk ? state.hangar : state.hangar.map((sh) => (liveryKnown(content, sh.livery) ? sh : { ...sh, livery: STANDARD_LIVERY })),
  };
}
