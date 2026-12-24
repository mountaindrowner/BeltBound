import { RETRO_SLOTS, type EndingKey, type FinaleContent, type RetroSlot } from '../content/finale.ts';
import type { Content } from '../domain/content-types.ts';
import { endingOf } from '../domain/endings.ts';
import type { GameEvent, GameState } from '../domain/state.ts';
import { selectCodexBook, shipSprite } from './menu-views.ts';
import { pilotTitleName } from './save-summary.ts';

/**
 * The final scene (M8-FINALE-UI, docs/design/campaign-ch7-8-2026-12.md §4.3), the pure half: what it shows, read from
 * the state through selectors (the first rock, the fleet, the numbers, Mara's lines), and the player that steps it
 * (cards, skip, Mara's retrospective, Back to the Reach). Presentation only: nothing here takes or returns a command,
 * and the player's memory is never saved. src/ui/finale.ts draws it.
 */

/** The mission whose completion plays the scene (§5.1). */
export const FINALE_MISSION = 'mission.ch8.future-of-the-reach';

/** The scene opens when 8.3 completes. */
export function finaleOpensOn(events: readonly GameEvent[]): boolean {
  return events.some((e) => e.type === 'MissionCompleted' && e.mission === FINALE_MISSION);
}

/** Journal > Story's replay entry exists only once 8.3 is complete. */
export function finaleReplayAvailable(state: GameState): boolean {
  return state.missions.completed.includes(FINALE_MISSION);
}

/**
 * The ending chosen: T1's `endingOf` (src/domain/endings.ts), the one rule the market, contracts, encounters and raids
 * read (M8-FINALE-UI F9, switched by M8-CAMPAIGN T6b). Kept as a named export for the scene's callers.
 */
export function finaleEnding(state: GameState): EndingKey | null {
  return endingOf(state);
}

export interface FinaleStats {
  readonly credits: number;
  /** Every ship owned: the flown one and the hangar. */
  readonly ships: number;
  /** Of those, class C. */
  readonly capitals: number;
  /** Claims staked (each claimed rock). */
  readonly claims: number;
  /** Claims with at least one building standing. */
  readonly colonies: number;
  readonly buildings: number;
  readonly missions: number;
  /** Places charted: `seen.*` flags (landmarks, derelicts, sanctums found by the scanner). */
  readonly charted: number;
  /** Codex entries found: creatures scanned, peoples met, rocks read and ships known (languages and factions are always listed, so not counted). */
  readonly codex: number;
  readonly ending: EndingKey | null;
}

/** The numbers (§4.3): all derived from state that already exists; nothing new is saved (D17). */
export function finaleStats(content: Content, state: GameState): FinaleStats {
  const owned = [state.hullId, ...state.hangar.map((s) => s.hullId)];
  const book = selectCodexBook(content, state);
  const count = (tab: string): number => book.find((t) => t.tab === tab)?.entries.filter((e) => e.id !== 'rocks.reading').length ?? 0;
  return {
    credits: state.credits,
    ships: owned.length,
    capitals: owned.filter((id) => content.hulls.get(id)?.class === 'C').length,
    claims: state.colonies.length,
    colonies: state.colonies.filter((c) => c.buildings.length > 0).length,
    buildings: state.colonies.reduce((n, c) => n + c.buildings.length, 0),
    missions: state.missions.completed.length,
    charted: Object.keys(state.flags).filter((f) => f.startsWith('seen.')).length,
    codex: count('creatures') + count('peoples') + count('rocks') + count('ships'),
    ending: finaleEnding(state),
  };
}

export interface RetroLine {
  readonly id: string;
  readonly slot: RetroSlot;
  readonly text: string;
  /** `finale.mara-<id>`. */
  readonly voice: string;
}

/** Mara's retrospective for this save: in slot order, the first line per slot (in file order) whose flags hold. */
export function retrospectiveLines(finale: FinaleContent, state: GameState): readonly RetroLine[] {
  const set = (f: string): boolean => state.flags[f] === true;
  const out: RetroLine[] = [];
  for (const slot of RETRO_SLOTS) {
    const line = finale.retrospective.find((l) => l.slot === slot && l.requires.every(set) && !l.unless.some(set));
    if (line) out.push({ id: line.id, slot, text: line.text, voice: line.voice });
  }
  return out;
}

/** A sprite placed by its centre, in art pixels from the rock's centre (as the flight scene places them). */
export interface PlacedSprite {
  readonly sprite: string;
  readonly x: number;
  readonly y: number;
}

export interface FinaleRockCard {
  readonly name: string;
  /** The sector's sky (a registry background id). */
  readonly background: string;
  /** The rock first, then the claim beacon, then the buildings on their sockets (drawing order). */
  readonly parts: readonly PlacedSprite[];
  readonly pip: { readonly text: string; readonly voice: string | null } | null;
}

export interface FinaleShip {
  readonly id: string;
  readonly name: string;
  readonly hull: string;
  readonly sprite: string;
  readonly capital: boolean;
  readonly flown: boolean;
}

export interface FinaleStatRow {
  readonly key: string;
  readonly label: string;
  readonly value: string;
}

export interface FinaleView {
  readonly title: string;
  readonly rock: FinaleRockCard | null;
  readonly fleet: readonly FinaleShip[];
  readonly stats: FinaleStats;
  readonly rows: readonly FinaleStatRow[];
  /** The ending chosen, in a sentence (content/finale.json `endings`), or null. */
  readonly ending: string | null;
  readonly retrospective: readonly RetroLine[];
}

const fmt = (n: number): string => n.toLocaleString('en-US');

/** The fleet row (§4.3): the flown ship first, then capitals, then the rest in hangar order, with names. */
export function finaleFleet(content: Content, state: GameState): readonly FinaleShip[] {
  const flownHull = content.hulls.get(state.hullId);
  const flown: FinaleShip = {
    id: state.activeShipId,
    name: state.shipName,
    hull: flownHull?.name ?? state.hullId,
    sprite: shipSprite(content, state.hullId, Object.values(state.fit).map((i) => state.modules[i]!)),
    capital: flownHull?.class === 'C',
    flown: true,
  };
  const parked = state.hangar.map((sh): FinaleShip => {
    const h = content.hulls.get(sh.hullId);
    return { id: sh.id, name: sh.name, hull: h?.name ?? sh.hullId, sprite: shipSprite(content, sh.hullId, Object.values(sh.fit).map((i) => state.modules[i]!)), capital: h?.class === 'C', flown: false };
  });
  return [flown, ...parked.filter((s) => s.capital), ...parked.filter((s) => !s.capital)];
}

/** The first rock (§4.3 step 1): the claim site's own sprite with the player's buildings round it, under its sector's sky. */
function rockCard(content: Content, finale: FinaleContent, state: GameState): FinaleRockCard | null {
  for (const sector of content.sectors.values()) {
    const site = sector.claimSites.find((c) => c.id === finale.firstRock.site);
    if (!site) continue;
    const colony = state.colonies.find((c) => c.site === site.id);
    const parts: PlacedSprite[] = [{ sprite: site.sprite, x: 0, y: 0 }];
    if (colony) {
      parts.push({ sprite: 'building.union.claim-beacon', x: 0, y: 0 });
      for (const b of colony.buildings) {
        const socket = site.sockets[b.socket];
        const def = content.buildings.get(b.def);
        if (socket && def) parts.push({ sprite: def.sprite, x: socket.x, y: socket.y });
      }
    }
    return { name: colony ? site.claimedName : site.name, background: sector.background, parts, pip: finale.firstRock.pip };
  }
  return null;
}

/** Everything the scene shows, for this state. */
export function finaleView(content: Content, finale: FinaleContent, state: GameState): FinaleView {
  const stats = finaleStats(content, state);
  // The pilot's title first, when one is worn (M8-ENDGAME, plan §4.4; a finale watched again after Homecoming).
  const title = pilotTitleName(content, state);
  const rows: FinaleStatRow[] = [
    ...(title === null ? [] : [{ key: 'title', label: 'Title', value: title }]),
    { key: 'credits', label: 'Credits', value: `${fmt(stats.credits)} Cr` },
    { key: 'ships', label: 'Ships', value: stats.capitals > 0 ? `${fmt(stats.ships)} (${fmt(stats.capitals)} capital${stats.capitals === 1 ? '' : 's'})` : fmt(stats.ships) },
    { key: 'claims', label: 'Claims', value: `${fmt(stats.claims)} (${fmt(stats.colonies)} built on)` },
    { key: 'buildings', label: 'Buildings', value: fmt(stats.buildings) },
    { key: 'missions', label: 'Missions', value: fmt(stats.missions) },
    { key: 'charted', label: 'Places charted', value: fmt(stats.charted) },
    { key: 'codex', label: 'Codex entries', value: fmt(stats.codex) },
  ];
  return {
    title: content.missions.get(FINALE_MISSION)?.title ?? 'The Future of the Reach',
    rock: rockCard(content, finale, state),
    fleet: finaleFleet(content, state),
    stats,
    rows,
    ending: stats.ending === null ? null : finale.endings[stats.ending],
    retrospective: retrospectiveLines(finale, state),
  };
}

// ---------- The player ----------

/** The scene's cards in order: the first rock, the fleet, the numbers (where Hear Mara and Back to the Reach wait). */
export const FINALE_CARDS = ['rock', 'fleet', 'numbers'] as const;
export type FinaleCard = (typeof FINALE_CARDS)[number];
const LAST = FINALE_CARDS.length - 1;

/** Timings (ms). A card moves on by itself after `cardMs`; a line of Mara's after its clip ends, or after a reading time when no clip plays. */
export const FINALE_TIMING = Object.freeze({ cardMs: 8000, lineMinMs: 3000, perWordMs: 330, afterClipMs: 900, clipWaitMs: 1500 });

export type FinaleVoice = 'none' | 'loading' | 'playing';

export interface FinalePlayer {
  readonly card: number;
  readonly cardMs: number;
  /** Reduce motion: every card a still (no drift, no slide, no fade); the timings are the same. */
  readonly reduced: boolean;
  /** Mara's retrospective while it plays: the line, time on it, and whether its clip was heard playing. */
  readonly retro: { readonly line: number; readonly lineMs: number; readonly heard: boolean; readonly endedMs: number | null } | null;
  readonly closed: boolean;
}

export function startFinale(reduced: boolean): FinalePlayer {
  return { card: 0, cardMs: 0, reduced, retro: null, closed: false };
}

/** Next: the next card, or Mara's next line (after her last, back to the numbers). */
export function finaleNext(p: FinalePlayer, lines: number): FinalePlayer {
  if (p.closed) return p;
  if (p.retro) return p.retro.line + 1 >= lines ? { ...p, retro: null } : { ...p, retro: { line: p.retro.line + 1, lineMs: 0, heard: false, endedMs: null } };
  return p.card >= LAST ? p : { ...p, card: p.card + 1, cardMs: 0 };
}

/** Skip, always there: out of Mara's retrospective, or straight to the numbers and Back to the Reach. */
export function finaleSkip(p: FinalePlayer): FinalePlayer {
  if (p.closed) return p;
  if (p.retro) return { ...p, retro: null };
  return { ...p, card: LAST, cardMs: 0 };
}

/** Hear Mara: her retrospective from the first line (only on the numbers card, and only when she has lines). */
export function hearMara(p: FinalePlayer, lines: number): FinalePlayer {
  if (p.closed || lines === 0) return p;
  return { ...p, card: LAST, retro: { line: 0, lineMs: 0, heard: false, endedMs: null } };
}

/** Back to the Reach: the scene closes onto the game. */
export function finaleClose(p: FinalePlayer): FinalePlayer {
  return p.closed ? p : { ...p, retro: null, closed: true };
}

/** How long a line stays when no clip plays: a reading time by its words. */
export function lineReadMs(text: string): number {
  return Math.max(FINALE_TIMING.lineMinMs, text.split(/\s+/).filter(Boolean).length * FINALE_TIMING.perWordMs);
}

/**
 * Time passes (real milliseconds, only while the scene shows). The first cards move on by themselves; the numbers
 * wait for the player. A line of Mara's moves on once its clip has played and ended, or, when no clip plays (voices
 * off, not rendered yet), after its reading time.
 */
export function finaleTick(p: FinalePlayer, dtMs: number, lines: readonly RetroLine[], voice: FinaleVoice): FinalePlayer {
  if (p.closed || !Number.isFinite(dtMs) || dtMs <= 0) return p;
  const dt = Math.min(dtMs, 1000);
  if (p.retro) {
    const line = lines[p.retro.line];
    if (!line) return { ...p, retro: null };
    const lineMs = p.retro.lineMs + dt;
    const heard = p.retro.heard || voice === 'playing';
    const endedMs = heard && voice === 'none' ? (p.retro.endedMs ?? lineMs) : null;
    const done = heard ? endedMs !== null && lineMs - endedMs >= FINALE_TIMING.afterClipMs : voice === 'none' ? lineMs >= Math.max(lineReadMs(line.text), FINALE_TIMING.clipWaitMs) : false;
    const next = { ...p, retro: { line: p.retro.line, lineMs, heard, endedMs } };
    return done ? finaleNext(next, lines.length) : next;
  }
  if (p.card >= LAST) return { ...p, cardMs: p.cardMs + dt };
  const cardMs = p.cardMs + dt;
  return cardMs >= FINALE_TIMING.cardMs ? { ...p, card: p.card + 1, cardMs: 0 } : { ...p, cardMs };
}

export interface FinaleFrame {
  readonly card: FinaleCard;
  /** Reduce motion: draw stills. */
  readonly still: boolean;
  /** Mara's line on screen, with its place ("2 of 7"), or null. */
  readonly line: { readonly line: RetroLine; readonly index: number; readonly of: number } | null;
  /** Skip shows until the numbers wait with Back to the Reach (and again while Mara speaks). */
  readonly skip: boolean;
  /** Hear Mara is offered (the numbers card, she has lines, she is not speaking now). */
  readonly hearMara: boolean;
  /** The button with the default focus. */
  readonly focus: 'next' | 'back' | 'skip';
  /** The clip to have playing now (PIP's over the rock, Mara's line), or null. */
  readonly speak: string | null;
}

/** What the scene shows now. */
export function finaleFrame(p: FinalePlayer, view: FinaleView): FinaleFrame {
  const card = FINALE_CARDS[p.card]!;
  const retro = p.retro;
  const line = retro ? view.retrospective[retro.line] : undefined;
  if (retro && line) return { card, still: p.reduced, line: { line, index: retro.line, of: view.retrospective.length }, skip: true, hearMara: false, focus: 'next', speak: line.voice };
  const last = p.card >= LAST;
  return {
    card,
    still: p.reduced,
    line: null,
    skip: !last,
    hearMara: last && view.retrospective.length > 0,
    focus: last ? 'back' : 'next',
    speak: card === 'rock' ? (view.rock?.pip?.voice ?? null) : null,
  };
}
