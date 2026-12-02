import { SIM_HZ } from '../domain/clock.ts';
import type { Content } from '../domain/content-types.ts';
import { falserockGroup, falserockHome, latchedMites, mimicOf, mitesSlowPermille, MOON_ROCK, unfurling } from '../domain/falserocks.ts';
import { wildTrigger } from '../domain/fauna.ts';
import type { AsteroidState, EnemyState, GameEvent, GameState } from '../domain/state.ts';

/**
 * Words for the Falserocks (M6-FAUNA-MIMIC, src/domain/falserocks.ts): the HUD alert while mites ride the hull, a
 * woken creature's line on its target card, the deep scan's bio line on a rock's card, and the toasts. Pure: read
 * from the state and the event; the rules live in the domain.
 */

/** Mites on the hull: how many, what they cost, and when the last drops off. */
export function mitesAlert(content: Content, state: GameState): string | null {
  const n = latchedMites(state);
  if (n === 0) return null;
  const left = Math.max(...state.fauna.latched.filter((t) => t > state.tick)) - state.tick;
  return `MITES ABOARD ${n} · SPEED -${Math.round((1000 - mitesSlowPermille(content, state)) / 10)}% · ${Math.ceil(left / SIM_HZ)}s`;
}

/** A rock's card: the bio reading a deep scan found (only on a sleeper the scan has read). */
export function bioLine(content: Content, state: GameState, rock: AsteroidState): string | null {
  if (!state.scanner.knownRocks.includes(rock.id)) return null;
  const kind = mimicOf(content, state, rock);
  if (kind === 'lurker') return 'Faint bio reading: something warm inside, breathing slowly';
  if (kind === 'moon') return 'Bio reading: the whole moon is breathing';
  return null;
}

/** The false moon's card name (it is charted as a moon until it wakes). */
export const moonName = (rock: AsteroidState): string | null => (rock.id === MOON_ROCK ? 'Small moon' : null);

/** A woken Falserock's line on its target card: what it is doing and how to make it settle. */
export function falserockLine(content: Content, state: GameState, enemy: EnemyState): string | null {
  const g = falserockGroup(enemy.group);
  const def = content.enemies.get(enemy.def);
  const home = falserockHome(content, state, enemy);
  if (g === null || !def || def.wildlife === null || home === null) return null;
  if (unfurling(content, enemy, state.tick)) return g.kind === 'moon' ? 'Wild · ROLLING OVER' : g.kind === 'bed' ? 'Wild · UNFOLDING' : 'Wild · CRUST CRACKING';
  if (g.kind === 'bed') return enemy.mode === 'flee' ? 'Wild · giving up, back to its gravel' : 'Wild · coming to latch on · one hit breaks it';
  const why = wildTrigger(state, def, enemy, home);
  const mood =
    enemy.mode === 'idle' ? 'settling back into a rock'
    : enemy.mode === 'flee' ? 'calming, going back to its place'
    : why === 'heat' ? 'ROUSED by your heat: cool down or leave'
    : why === 'nest' ? 'ROUSED: you are too close to its place; back off'
    : 'ROUSED: you woke it';
  return `Wild · ${mood}`;
}

/** Toasts for the Falserocks' events, or null. */
export function falserockToast(content: Content, state: GameState, e: GameEvent): { readonly text: string; readonly ms: number; readonly short?: string } | null {
  switch (e.type) {
    case 'FalserockWoke':
      if (e.kind === 'lurker') return { text: 'That rock was a glintback, and it is awake.', ms: 3500, short: 'Glintback awake' };
      if (e.kind === 'mites') return { text: `The gravel woke up: ${e.count} pebble mites.`, ms: 3500, short: 'Pebble mites awake' };
      return { text: 'The moon rolls over. It is not a moon.', ms: 4500, short: 'False moon awake' };
    case 'FalserockStirred':
      return { text: 'The rock shifts beside your hull. Back off, or it wakes.', ms: 3000, short: 'Rock stirring' };
    case 'FalserockDisturbed':
      return e.hits < e.of ? { text: 'The moon shudders at the cut.', ms: 3000, short: `Moon shudders · ${e.hits}/${e.of}` } : null;
    case 'BioReading':
      return e.kind === 'moon' ? { text: 'Deep scan: the whole moon is breathing.', ms: 4000, short: 'Bio reading: alive' } : { text: 'Deep scan: a faint bio signal inside the rock. It is alive.', ms: 4000, short: 'Bio reading: alive' };
    case 'MiteLatched':
      return { text: `A pebble mite latched on: ${e.latched} aboard, speed down ${Math.round((1000 - mitesSlowPermille(content, state)) / 10)}%.`, ms: 2500, short: `Mites aboard · ${e.latched}` };
    case 'MitesDropped':
      return e.reason === 'docked' ? { text: 'The dock crew scrapes the mites off your hull.', ms: 3000, short: 'Mites scraped off' } : { text: e.count === 1 ? 'A mite drops off, full.' : `${e.count} mites drop off, full.`, ms: 2500, short: 'Mites dropped off' };
    case 'FalserockSettled':
      return e.kind === 'moon' ? { text: 'The false moon rolls back over and sleeps.', ms: 4000, short: 'False moon asleep' } : { text: 'The glintback settles back into a rock.', ms: 3000, short: 'Glintback settled' };
    default:
      return null;
  }
}
