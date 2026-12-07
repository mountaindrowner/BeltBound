import type { Content } from '../domain/content-types.ts';
import { SIM_CAP_SECONDS, simBlocker, simOpponents, SIM_TIERS, type SimOpponent, type SimTier } from '../domain/hostile-log.ts';
import { trialBlocker, type SimResult, type TrialFit } from '../domain/sim.ts';
import type { GameState } from '../domain/state.ts';
import { hasShipyard } from '../domain/extra-spots.ts';
import { sectorOf } from '../domain/commands.ts';
import { selectWorkshop, type ModuleOffer } from './selectors.ts';

/**
 * The Workshop's battle sim as the player sees it (M6-SIM-01): its button, the three tiers, the trial fit and the
 * card at the end of a round. Every number comes from src/domain/hostile-log.ts and src/domain/sim.ts; this file only
 * words them. All words are candidate (narrative/passes/2026-12-05-battle-sim.md); PIP's lines are voiced
 * (src/application/pip-voice.ts lists them).
 */

/** PIP's lines in the sim (docs/design/ship-builder.md §10 candidates). Each is voiced. */
export const SIM_PIP = {
  trial: 'Trial fit. Not bought. I will remember the price for you.',
  over: 'Sim over. The damage was imaginary.',
  hardest: 'Hardest: the worst thing in my log. I kept it accurate.',
} as const;

/**
 * The toast's short words for PIP's Hardest line (34 characters, src/application/hud-views.ts TOAST_MAX): the
 * ordinary cut stops at the colon and leaves "Hardest". The whole line is voiced and kept as the toast's label.
 */
export const SIM_HARDEST_TOAST = 'Hardest: the worst thing in my log';

/** The sim's other words (candidate). */
export const SIM_WORDS = {
  button: 'SIM',
  head: 'BATTLE SIM',
  tier: { basic: 'Basic', harder: 'Harder', hardest: 'Hardest' } as Readonly<Record<SimTier, string>>,
  empty: 'Not in the log yet',
  emptyText: 'Fight one first. The sim only knows ships you have met.',
  rules: 'No rewards and no costs. Nothing from a round is saved.',
  asFitted: 'Your ship flies as fitted.',
  withTrial: (name: string, slot: string): string => `Your ship flies with the ${name} in ${slot.toUpperCase()}, not bought.`,
  start: 'Start round',
  tryIt: 'Try in sim',
  dropTrial: 'Fly as fitted',
  again: 'Again',
  done: 'Done',
  limit: (cap: string): string => `${cap} limit`,
  end: 'End',
  lastRound: 'Last round',
  since: 'Since last round:',
  trialFlown: (name: string, slot: string): string => `Flown with the ${name} in ${slot.toUpperCase()} on trial. Buy & fit pays this yard's price.`,
} as const;

const NAME = (content: Content, id: string): string => content.enemies.get(id)?.name ?? id;

/** m:ss */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Who a line-up is, in a few words: "Gnat", "Corvette ×2", "Corvette and Skirmisher", "Breaker". */
export function lineup(content: Content, enemies: readonly string[]): string {
  const names = enemies.map((id) => NAME(content, id));
  if (names.length === 1) return names[0]!;
  if (names.every((n) => n === names[0])) return `${names[0]} ×${names.length}`;
  return names.join(' and ');
}

/** What a tier's opponent is, in one plain line. */
function tierText(o: SimOpponent): string {
  if (o.tier === 'basic') return 'The weakest hostile you have fought.';
  if (o.tier === 'harder') return o.enemies.length === 1 ? 'The strongest hostile you have fought.' : o.enemies[0] === o.enemies[1] ? 'Two of the strongest kind you have fought.' : 'The two strongest hostiles you have fought, together.';
  return o.boss ? 'The last boss you met, at its real strength.' : 'Three of the strongest kind you have fought. No boss in the log yet.';
}

export interface SimTierView {
  readonly tier: SimTier;
  readonly label: string;
  /** The line-up, or "Not in the log yet". */
  readonly sub: string;
  readonly opponent: SimOpponent | null;
  readonly text: string;
  readonly limit: string;
}

export interface SimTrialView {
  readonly slot: string;
  readonly module: string;
  readonly name: string;
  /** Why it cannot be flown now, or null. */
  readonly blocked: string | null;
  readonly line: string;
}

export interface SimPanelView {
  /** The SIM button shows only at a station that sells hulls (§10). */
  readonly here: boolean;
  /** Why it cannot open now (before the first fight), or null. */
  readonly blocked: string | null;
  readonly tiers: readonly SimTierView[];
  readonly trial: SimTrialView | null;
}

/** The Workshop's sim view for the real state, with a trial fit if one was picked (`slot` and `module`). */
export function selectSim(content: Content, state: GameState, trial: TrialFit): SimPanelView {
  const station = sectorOf(content, state).stations.find((s) => s.id === state.dockedAt);
  const here = station !== undefined && hasShipyard(station);
  const opponents = simOpponents(content, state);
  const tiers = SIM_TIERS.map((tier): SimTierView => {
    const o = opponents[tier];
    return { tier, label: SIM_WORDS.tier[tier], sub: o === null ? SIM_WORDS.empty : lineup(content, o.enemies), opponent: o, text: o === null ? SIM_WORDS.emptyText : tierText(o), limit: SIM_WORDS.limit(clock(SIM_CAP_SECONDS[tier])) };
  });
  const entry = Object.entries(trial)[0];
  const trialView = entry === undefined ? null : { slot: entry[0], module: entry[1], name: content.modules.get(entry[1])?.name ?? entry[1], blocked: trialBlocker(content, state, trial), line: SIM_WORDS.withTrial(content.modules.get(entry[1])?.name ?? entry[1], entry[0]) };
  return { here, blocked: here ? simBlocker(content, state) : null, tiers, trial: trialView };
}

/** The end-of-round card, worded. */
export interface SimCardView {
  readonly title: string;
  readonly kind: string;
  readonly facts: readonly { readonly label: string; readonly value: string }[];
  /** The change since the last round against this opponent (this session), or null on the first. */
  readonly since: string | null;
  /** A trial fit flown: the Workshop offer to buy and fit it (the normal quote), or null. */
  readonly offer: { readonly slot: string; readonly offer: ModuleOffer } | null;
}

const OUTCOME: Readonly<Record<SimResult['outcome'], (t: string, cap: string) => string>> = {
  beaten: (t) => `Beaten in ${t}`,
  'driven-off': (t) => `Driven off in ${t}`,
  lost: (t) => `Ship disabled at ${t}`,
  timeout: (_t, cap) => `Not beaten in ${cap}`,
  stopped: (t) => `Stopped at ${t}`,
};

/** "12 s faster · 30 less damage taken · DPS +4": what changed since the last round against the same opponent. */
export function sinceLast(now: SimResult, before: SimResult | null): string | null {
  if (before === null) return null;
  const parts: string[] = [];
  const timed = (r: SimResult): boolean => r.outcome === 'beaten' || r.outcome === 'driven-off';
  if (timed(now) && timed(before)) {
    const d = Math.round(now.seconds - before.seconds);
    parts.push(d === 0 ? 'same time' : d < 0 ? `${-d} s faster` : `${d} s slower`);
  } else if (timed(now) !== timed(before)) parts.push(timed(now) ? 'beaten this time' : 'not beaten this time');
  const taken = (r: SimResult): number => r.shieldTaken + r.hullTaken;
  const dt = taken(now) - taken(before);
  parts.push(dt === 0 ? 'same damage taken' : dt < 0 ? `${-dt} less damage taken` : `${dt} more damage taken`);
  const dd = now.dps - before.dps;
  parts.push(`DPS ${dd >= 0 ? '+' : '−'}${Math.abs(dd)}`);
  return parts.join(' · ');
}

/**
 * Accuracy with no rolled shots: a gun that fires shots (src/domain/combat.ts: cadence over one tick, not a missile)
 * never fired, or every gun is a beam or a missile rack, which land without a roll.
 */
function noShots(content: Content, result: SimResult): string {
  const weapons = result.guns.map((g) => content.modules.get(g.module)?.effects.weapon);
  if (weapons.some((w) => w !== undefined && w.missile === null && w.cadenceTicks > 1)) return 'No shots fired';
  return weapons.some((w) => w?.missile != null) ? 'Beams and missiles: no shots to miss' : 'Beams only: no shots to miss';
}

/** The card for a finished round, with Buy & fit for a trial module when the Workshop offers it here. */
export function selectSimCard(content: Content, state: GameState, result: SimResult, previous: SimResult | null): SimCardView {
  const t = clock(result.seconds);
  const facts = [
    { label: 'Arcshell damage taken', value: `${result.shieldTaken}/${result.shieldMax}` },
    { label: 'Hull damage taken', value: `${result.hullTaken}/${result.hullMax}` },
    { label: 'Damage per second', value: String(result.dps) },
    { label: 'Accuracy', value: result.accuracy === null ? noShots(content, result) : `${result.accuracy}%` },
    ...result.guns.map((g) => ({ label: `${g.slot.toUpperCase()} ${content.modules.get(g.module)?.name ?? g.module}`, value: `${g.damage} damage` })),
    { label: 'Peak heat', value: `${result.peakHeatPercent}%` },
    { label: 'Heat lock-out', value: `${result.lockedSeconds} s` },
    { label: 'Power', value: `${result.powerUsed}/${result.powerBudget}` },
  ];
  let offer: SimCardView['offer'] = null;
  const entry = Object.entries(result.trial)[0];
  if (entry !== undefined) {
    const slot = selectWorkshop(content, state)?.slots.find((s) => s.slot === entry[0]);
    const found = slot?.offers.find((o) => o.module.id === entry[1]);
    if (slot && found) offer = { slot: slot.slot, offer: found };
  }
  return { title: OUTCOME[result.outcome](t, clock(result.capSeconds)), kind: `${SIM_WORDS.tier[result.opponent.tier]} · ${lineup(content, result.opponent.enemies)}`, facts, since: sinceLast(result, previous), offer };
}

