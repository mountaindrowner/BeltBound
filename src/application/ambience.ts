import { SIM_HZ } from '../domain/clock.ts';
import type { AmbienceEntryDef, AmbienceKind, AmbienceLineDef, Content } from '../domain/content-types.ts';
import { campaignChapter, missionDone } from '../domain/missions.ts';
import type { RandomSource } from '../domain/random.ts';
import type { GameState } from '../domain/state.ts';

/**
 * Ambient life (M7-WORLD-02; docs/design/living-world/AMBIENCE_FORMAT.md): which overheard exchange, notices and radio
 * line a place offers now, from content/ambience.json. Pure: the state is read, never written, and the memory is
 * presentation memory the caller keeps for the session (never saved, no save schema change). Randomness comes from the
 * caller's seeded source, so the same state, memory and seed give the same picks.
 *
 * The rules (World Bible 6.4, Worldbuilding Pass 1.1 10.4):
 * - an entry is eligible only when its gate holds (flags, finished missions, chapter) and, above the `public` tier,
 *   when its reveal holds too: a spoiler-gated line is never picked early, whatever the weights say;
 * - an entry heard within its cooldown, already heard this visit (when once-per-visit) or among the last few heard
 *   (`RECENT_SIZE`, a ring, at most half its place's pool of that kind) is left out; an entry with no cooldown (a notice that stays up) skips the ring;
 * - a pick may be quiet (nothing): `quietWeight` competes with the entries' weights, so silence is a real choice;
 * - one exchange is one pick: its lines are said together, in order, and never mixed with another's.
 */

/** The ambient chatter setting (device setting `beltborn.settings.chatter`): overheard talk and radio. Notices always show. */
export type ChatterLevel = 'off' | 'fewer' | 'normal';
export const CHATTER_LEVELS: readonly ChatterLevel[] = ['off', 'fewer', 'normal'];
export const CHATTER_WORDS: Readonly<Record<ChatterLevel, string>> = { off: 'Off', fewer: 'Fewer', normal: 'Normal' };
export function parseChatter(v: string | null): ChatterLevel {
  return v === 'off' || v === 'fewer' ? v : 'normal';
}

/** How many of the last heard ids are kept, and at most how many of a place's kind are left out of the next pick. */
export const RECENT_SIZE = 6;
/** How many heard ids the ring keeps in all, so one kind or place never pushes another's out early. */
const RECENT_KEPT = RECENT_SIZE * 4;

export interface AmbienceMemory {
  /** The tick each entry was last heard. */
  readonly heard: Readonly<Record<string, number>>;
  /** The last ids heard, newest last (a bounded ring). */
  readonly recent: readonly string[];
  /** The visit in progress: a dock at a station or a stay in a sector, as a key; null between visits. */
  readonly visit: string | null;
  /** Ids heard during this visit. */
  readonly visitHeard: readonly string[];
}

export const NO_AMBIENCE: AmbienceMemory = { heard: {}, recent: [], visit: null, visitHeard: [] };

/** Start a visit (a new key clears the once-per-visit list; the same key keeps it). */
export function enterVisit(memory: AmbienceMemory, key: string | null): AmbienceMemory {
  return memory.visit === key ? memory : { ...memory, visit: key, visitHeard: [] };
}

/**
 * Note an entry as heard now. `ring` false keeps it out of the recent ring: an entry with no cooldown (a notice that
 * stays posted) may come back on the next visit, and must not push talk out of the ring either.
 */
export function rememberHeard(memory: AmbienceMemory, id: string, tick: number, ring = true): AmbienceMemory {
  const recent = ring ? [...memory.recent.filter((x) => x !== id), id] : memory.recent;
  return { ...memory, heard: { ...memory.heard, [id]: tick }, recent: recent.slice(Math.max(0, recent.length - RECENT_KEPT)), visitHeard: memory.visitHeard.includes(id) ? memory.visitHeard : [...memory.visitHeard, id] };
}

/** The entry's gate and, for anything above `public`, its reveal: both must hold. */
export function ambienceGateOpen(content: Content, state: GameState, entry: AmbienceEntryDef): boolean {
  const g = entry.gate;
  const chapter = campaignChapter(content, state);
  if (chapter < g.minChapter || (g.maxChapter !== null && chapter > g.maxChapter)) return false;
  if (!g.flags.every((f) => state.flags[f] === true) || g.notFlags.some((f) => state.flags[f] === true)) return false;
  if (!g.missions.every((m) => missionDone(state, m)) || g.notMissions.some((m) => missionDone(state, m))) return false;
  if (entry.spoiler === 'public') return true;
  const r = entry.reveal;
  if (r === null) return false;
  return 'chapter' in r ? chapter >= r.chapter : 'mission' in r ? missionDone(state, r.mission) : state.flags[r.flag] === true;
}

/** Why an entry may not be picked now, or null when it may (for tests and the QA probe). */
export function ambienceBlocker(content: Content, state: GameState, entry: AmbienceEntryDef, memory: AmbienceMemory, tick: number): 'gate' | 'cooldown' | 'visit' | 'recent' | null {
  if (!ambienceGateOpen(content, state, entry)) return 'gate';
  if (entry.oncePerVisit && memory.visitHeard.includes(entry.id)) return 'visit';
  const last = memory.heard[entry.id];
  if (last !== undefined && tick - last < entry.cooldownSeconds * SIM_HZ) return 'cooldown';
  if (entry.cooldownSeconds > 0 && recentlyHeard(content, state, entry, memory)) return 'recent';
  return null;
}

/**
 * Among the last few heard of its place and kind: at most RECENT_SIZE, and at most half of that pool, so a small pool
 * (five radio lines) still rotates instead of ringing itself silent. The pool is what its gates let through now: a
 * line waiting for a later chapter (M8-CAMPAIGN's epilogue at Dock Nine) does not make today's lines rotate slower.
 */
function recentlyHeard(content: Content, state: GameState, entry: AmbienceEntryDef, memory: AmbienceMemory): boolean {
  const siblings = new Set((content.ambience.byLocation.get(entry.location) ?? []).filter((e) => e.kind === entry.kind && ambienceGateOpen(content, state, e)).map((e) => e.id));
  const limit = Math.min(RECENT_SIZE, Math.floor(siblings.size / 2));
  return limit > 0 && memory.recent.filter((id) => siblings.has(id)).slice(-limit).includes(entry.id);
}

/** Every entry of a kind at a place that may be picked now, in file order. */
export function eligibleAmbience(content: Content, state: GameState, location: string, kind: AmbienceKind, memory: AmbienceMemory, tick: number): AmbienceEntryDef[] {
  return (content.ambience.byLocation.get(location) ?? []).filter((e) => e.kind === kind && ambienceBlocker(content, state, e, memory, tick) === null);
}

/**
 * One weighted pick among the eligible entries, or quiet: `quietWeight` is silence's share against the entries'
 * weights (0: never quiet while something is eligible). Returns the entry (or null) and the memory with it heard.
 */
export function pickAmbience(content: Content, state: GameState, location: string, kind: AmbienceKind, memory: AmbienceMemory, tick: number, rng: RandomSource, quietWeight: number): { readonly entry: AmbienceEntryDef | null; readonly memory: AmbienceMemory } {
  const pool = eligibleAmbience(content, state, location, kind, memory, tick);
  const quiet = Math.max(0, Math.floor(quietWeight));
  const total = pool.reduce((n, e) => n + e.weight, 0) + quiet;
  if (pool.length === 0 || total <= 0) return { entry: null, memory };
  let roll = rng.nextInt(total);
  for (const e of pool) {
    if (roll < e.weight) return { entry: e, memory: rememberHeard(memory, e.id, tick, e.cooldownSeconds > 0) };
    roll -= e.weight;
  }
  return { entry: null, memory };
}

// ---------------------------------------------------------------------------------------------------------------------
// Docked: the port board.

export interface PortNoticeView {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  /** Who posted it (the line's role), for the small print. */
  readonly by: string;
}

export interface OverheardView {
  readonly id: string;
  readonly lines: readonly AmbienceLineDef[];
}

/** What a station's port board shows for one visit: at most two notices and at most one overheard exchange. */
export interface PortBoardView {
  readonly station: string;
  readonly notices: readonly PortNoticeView[];
  readonly overheard: OverheardView | null;
}

/** The most notices one visit shows. */
export const BOARD_NOTICES = 2;
/** Silence's share against the overheard exchanges' weights (summed), by setting: "Fewer" is quiet about half the time. */
const OVERHEARD_QUIET: Readonly<Record<ChatterLevel, number>> = { off: 0, fewer: 1, normal: 0 };

/** The board's words (narrative pass narrative/passes/2026-12-12-dock-nine-living-words.md). */
export const PORT_BOARD_WORDS = {
  head: 'PORT BOARD',
  overheardHead: 'OVERHEARD',
  overheardNote: 'Overheard on the dock. Nothing you need to act on.',
  empty: 'Nothing posted today.',
} as const;

/**
 * The board for this visit, chosen once when the ship docks and kept while it stays (the caller holds it): notices
 * by weight without repeats, and one overheard exchange unless chatter is off or the pick is quiet. Returns null away
 * from a station or at one with no ambient entries.
 */
export function selectPortBoard(content: Content, state: GameState, memory: AmbienceMemory, rng: RandomSource, chatter: ChatterLevel): { readonly board: PortBoardView | null; readonly memory: AmbienceMemory } {
  const station = state.dockedAt;
  if (station === null || !content.ambience.byLocation.has(station)) return { board: null, memory };
  let m = enterVisit(memory, `dock:${station}:${state.tick}`);
  const notices: PortNoticeView[] = [];
  for (let i = 0; i < BOARD_NOTICES; i++) {
    const picked = pickAmbience(content, state, station, 'notice', m, state.tick, rng, 0);
    if (picked.entry === null) break;
    m = picked.memory;
    notices.push({ id: picked.entry.id, title: picked.entry.title, text: picked.entry.lines[0]!.text, by: picked.entry.lines[0]!.role });
  }
  let overheard: OverheardView | null = null;
  if (chatter !== 'off') {
    const weights = eligibleAmbience(content, state, station, 'overheard', m, state.tick).reduce((n, e) => n + e.weight, 0);
    const picked = pickAmbience(content, state, station, 'overheard', m, state.tick, rng, OVERHEARD_QUIET[chatter] * weights);
    m = picked.memory;
    if (picked.entry !== null) overheard = { id: picked.entry.id, lines: picked.entry.lines };
  }
  return { board: { station, notices, overheard }, memory: m };
}

// ---------------------------------------------------------------------------------------------------------------------
// In flight: radio captions.

/** Game time between radio opportunities in a sector, by setting (seconds, [min, max]); "Off" never schedules one. */
export const RADIO_GAP_SECONDS: Readonly<Record<Exclude<ChatterLevel, 'off'>, readonly [number, number]>> = { normal: [45, 120], fewer: [90, 240] };
/** The first opportunity after arriving in a sector (seconds, [min, max]): never on the arrival itself. */
export const RADIO_FIRST_SECONDS: readonly [number, number] = [25, 60];
/** When an opportunity comes while something else has the player's attention, it waits this long and tries again. */
export const RADIO_RETRY_SECONDS = 12;
/** Silence's share at each opportunity, against the eligible lines' weights summed (1: quiet about half the time). */
export const RADIO_QUIET_SHARE = 1;
/** A sector's own share (content/ambience.json `radioPace`, M7-WORLD-04: the Broken Armada is mostly quiet), else the default. */
export function radioQuietShare(content: Content, sector: string): number {
  return content.ambience.radioQuiet.get(sector) ?? RADIO_QUIET_SHARE;
}

export interface RadioCaption {
  readonly id: string;
  readonly source: string;
  readonly lines: readonly AmbienceLineDef[];
  /** How long it shows (ms): long enough to read. */
  readonly ms: number;
}

export interface RadioMemory {
  /** The sector the schedule belongs to. */
  readonly sector: string | null;
  /** The tick of the next opportunity, or null when none is scheduled (chatter off, nothing here). */
  readonly nextTick: number | null;
  /** The caption on screen and the tick it goes, or null. */
  readonly showing: { readonly id: string; readonly until: number } | null;
  readonly ambience: AmbienceMemory;
  /** The last tick seen (a tick running backwards, a load or a new game, starts over). */
  readonly seenTick: number;
}

export const NO_RADIO: RadioMemory = { sector: null, nextTick: null, showing: null, ambience: NO_AMBIENCE, seenTick: -1 };

/** Reading time for a caption: about a second per four words, 5-9 s. */
export function captionMs(lines: readonly AmbienceLineDef[]): number {
  const words = lines.reduce((n, l) => n + l.text.split(/\s+/).filter(Boolean).length + 1, 0);
  return Math.max(5000, Math.min(9000, 2500 + words * 260));
}

const between = (rng: RandomSource, [lo, hi]: readonly [number, number]): number => (lo + rng.nextInt(hi - lo + 1)) * SIM_HZ;

export interface RadioContext {
  /** Something else has the player's attention: a fight, a conversation, the dock, a screen, PIP's coaching or bark, a toast, a telegraph. */
  readonly quiet: boolean;
  readonly chatter: ChatterLevel;
}

/**
 * One frame of the radio. Returns the new memory, the caption to show (when one starts this frame) and whether the
 * caption on screen must go now (its time is up, the sector changed, the player's attention went elsewhere, chatter
 * was turned off). One caption at a time; none in a sector with no radio entries.
 */
export function stepRadio(memory: RadioMemory, content: Content, state: GameState, rng: RandomSource, ctx: RadioContext): { readonly memory: RadioMemory; readonly show: RadioCaption | null; readonly hide: boolean } {
  const tick = state.tick;
  let m = tick < memory.seenTick ? NO_RADIO : memory;
  let hide = false;
  const here = state.sectorId;
  const hasRadio = (content.ambience.byLocation.get(here) ?? []).some((e) => e.kind === 'radio');
  // A new sector: the old caption is stale; a fresh schedule (and a fresh visit) starts.
  if (m.sector !== here) {
    hide = m.showing !== null;
    m = { ...m, sector: here, showing: null, nextTick: hasRadio && ctx.chatter !== 'off' ? tick + between(rng, RADIO_FIRST_SECONDS) : null, ambience: enterVisit(m.ambience, `sector:${here}:${tick}`) };
  }
  m = { ...m, seenTick: tick };
  // A caption ends on time, or as soon as something else needs the screen or chatter is turned off.
  if (m.showing !== null && (tick >= m.showing.until || ctx.quiet || ctx.chatter === 'off')) {
    hide = true;
    m = { ...m, showing: null };
  }
  if (ctx.chatter === 'off' || !hasRadio) return { memory: { ...m, nextTick: null }, show: null, hide };
  const gaps = RADIO_GAP_SECONDS[ctx.chatter];
  if (m.nextTick === null) m = { ...m, nextTick: tick + between(rng, gaps) };
  if (tick < m.nextTick! || m.showing !== null) return { memory: m, show: null, hide };
  if (ctx.quiet) return { memory: { ...m, nextTick: tick + RADIO_RETRY_SECONDS * SIM_HZ }, show: null, hide };
  const weights = eligibleAmbience(content, state, here, 'radio', m.ambience, tick).reduce((n, e) => n + e.weight, 0);
  const picked = pickAmbience(content, state, here, 'radio', m.ambience, tick, rng, radioQuietShare(content, here) * weights);
  m = { ...m, ambience: picked.memory, nextTick: tick + between(rng, gaps) };
  if (picked.entry === null) return { memory: m, show: null, hide };
  const caption: RadioCaption = { id: picked.entry.id, source: picked.entry.source, lines: picked.entry.lines, ms: captionMs(picked.entry.lines) };
  return { memory: { ...m, showing: { id: caption.id, until: tick + Math.ceil((caption.ms / 1000) * SIM_HZ) } }, show: caption, hide };
}

/** The caption as one line of text (its accessible name): "Dock Nine traffic. Traffic control: … Tug: …". */
export function captionText(c: RadioCaption): string {
  return `${c.source}. ${c.lines.map((l) => `${l.role.charAt(0).toUpperCase()}${l.role.slice(1)}: ${l.text}`).join(' ')}`;
}

// ---------------------------------------------------------------------------------------------------------------------
// In flight: a place's signature sound.

export interface LocationSoundMemory {
  readonly sector: string | null;
  readonly nextTick: number | null;
  readonly seenTick: number;
}

export const NO_LOCATION_SOUND: LocationSoundMemory = { sector: null, nextTick: null, seenTick: -1 };

/**
 * One frame of a sector's signature sound (content/ambience.json `sounds`): one cue from its pool at a time, a random
 * gap apart, only in flight and never while `quiet` (docked, paused, a fight). Returns the cue to play this frame (and
 * its level within the Ambience volume) or null. Data-driven: a sector with no pool is silent.
 */
export function stepLocationSound(memory: LocationSoundMemory, content: Content, state: GameState, rng: RandomSource, quiet: boolean): { readonly memory: LocationSoundMemory; readonly cue: { readonly id: string; readonly level: number } | null } {
  const tick = state.tick;
  let m = tick < memory.seenTick ? NO_LOCATION_SOUND : memory;
  const pool = content.ambience.sounds.get(state.sectorId);
  if (m.sector !== state.sectorId) m = { sector: state.sectorId, nextTick: pool ? tick + between(rng, [Math.min(8, pool.gapSeconds[0]), pool.gapSeconds[0]]) : null, seenTick: tick };
  m = { ...m, seenTick: tick };
  if (!pool || m.nextTick === null || tick < m.nextTick) return { memory: m, cue: null };
  const next = tick + between(rng, pool.gapSeconds);
  // Quiet: the turn is skipped, not queued (nothing piles up behind a fight).
  if (quiet) return { memory: { ...m, nextTick: next }, cue: null };
  const id = pool.cues[rng.nextInt(pool.cues.length)]!;
  return { memory: { ...m, nextTick: next }, cue: { id, level: pool.level } };
}
