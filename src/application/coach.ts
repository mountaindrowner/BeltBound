import type { CoachTarget, Content } from '../domain/content-types.ts';
import type { GameState } from '../domain/state.ts';
import { colonyAt, firstColony } from '../domain/colony.ts';
import { lessonsDue, onboardingActive } from '../domain/tutorial.ts';
import { visibleContacts } from '../domain/world.ts';
import { selectColony, selectTarget, selectWorkshop, stepLine, withControlSide, type ContextAction, type TargetView } from './selectors.ts';

/**
 * PIP's coaching (masterplan §06.3): what the coach card says and exactly what it points at, given the
 * state and what is on screen. Read-only: the card and its highlight never act for the player; the
 * only command the coach sends is putting a lesson away (DismissLesson).
 */

/** Where the highlight goes. Element selectors are tried in order; the first one on screen wins. */
export type CoachPoint =
  | { readonly kind: 'none' }
  | { readonly kind: 'stick'; readonly side: 'left' | 'right' }
  | { readonly kind: 'world'; readonly id: string; readonly x: number; readonly y: number; readonly radius: number; readonly label: string }
  /** `lit`: also glow the element's slot (the "lit socket" of a fitting). `ack`: tapping it puts the lesson away. */
  | { readonly kind: 'element'; readonly selectors: readonly string[]; readonly lit: boolean; readonly ack: boolean };

/** What is open on screen, which the state alone does not say (a panel's tab, a menu page). */
export interface CoachContext {
  readonly panel: 'none' | 'station' | 'colony' | 'menu' | 'map' | 'dialogue';
  readonly stationTab: 'trade' | 'workshop' | 'hangar' | 'contracts' | 'expedition' | null;
  readonly menuPage: 'main' | 'journal' | 'standing' | 'other' | null;
  readonly mirrored: boolean;
  /** The player's Hints setting: off hides the onboarding coaching and every lesson (a replay asked for still shows). */
  readonly hints: boolean;
}

export interface CoachCard {
  /** The step id ("move"), the lesson id, or "replay.<step>". */
  readonly id: string;
  readonly kind: 'step' | 'lesson' | 'replay';
  readonly speaker: string;
  readonly text: string;
  readonly detail: string | null;
  readonly point: CoachPoint;
  /** Lessons can be put away ("Got it"); onboarding steps are skipped from the menu instead. */
  readonly dismissable: boolean;
  /** Onboarding: which step of how many. */
  readonly progress: { readonly step: number; readonly of: number } | null;
}

export const COACH_SPEAKER = 'PIP';

const el = (selectors: string | readonly string[], ack = false, lit = false): CoachPoint => ({ kind: 'element', selectors: typeof selectors === 'string' ? [selectors] : selectors, lit, ack });
const world = (id: string, x: number, y: number, radius: number, label: string): CoachPoint => ({ kind: 'world', id, x, y, radius, label });

/** The HUD button showing an action of this kind for the selected target, if any. */
function actionButton(view: TargetView | null, kinds: readonly ContextAction['kind'][]): string | null {
  if (!view) return null;
  if (kinds.includes(view.action.kind)) return '#btn-action';
  if (view.secondary && kinds.includes(view.secondary.kind)) return '#btn-action2';
  if (view.tertiary && kinds.includes(view.tertiary.kind)) return '#btn-action3';
  return null;
}

/** The selected target's main action, when it is this kind and can be pressed now. */
const ready = (view: TargetView | null, id: string, kind: ContextAction['kind']): boolean => view !== null && view.id === id && view.action.kind === kind && view.action.kind !== 'none' && view.action.enabled;

/** The fits the Workshop could make now for an empty spot, best first: a bigger hold, then the cheapest. */
function suggestions(content: Content, state: GameState): { readonly slot: string; readonly module: string }[] {
  const view = selectWorkshop(content, state);
  if (!view) return [];
  const offers = view.slots.filter((s) => s.fitted === null).flatMap((s) => s.offers.filter((o) => o.blocked === null).map((o) => ({ slot: s.slot, o })));
  offers.sort((a, b) => (b.o.module.effects.cargo ?? 0) - (a.o.module.effects.cargo ?? 0) || a.o.price - b.o.price);
  return offers.map(({ slot, o }) => ({ slot, module: o.module.id }));
}

/** The one the Workshop opens on while the first lesson asks for a fit (M6-UI-STATION, src/ui/workshop.ts). */
export function suggestedFit(content: Content, state: GameState): { readonly slot: string; readonly module: string } | null {
  return suggestions(content, state)[0] ?? null;
}

/** Its button, else (with that spot's tray shut) the spot's own button. */
function suggestedModule(content: Content, state: GameState): string[] {
  const all = suggestions(content, state);
  return [...all.map((s) => `button[data-module="${s.module}"][data-slot="${s.slot}"]:not([disabled])`), ...all.slice(0, 1).map((s) => `button[data-socket="${s.slot}"]`)];
}

/** Resolve a content target name against the state and the screen; null when it cannot be shown here. */
export function coachPoint(content: Content, state: GameState, ctx: CoachContext, target: CoachTarget): CoachPoint | null {
  const sector = content.sectors.get(state.sectorId)!;
  const docked = state.dockedAt !== null;
  const flight = ctx.panel === 'none' && !docked;
  const station = ctx.panel === 'station' && docked;
  const view = flight ? selectTarget(content, state) : null;
  const tab = (want: NonNullable<CoachContext['stationTab']>, then: CoachPoint): CoachPoint | null => (!station ? null : ctx.stationTab === want ? then : el(`#tab-${want}`));
  // The first claim (the one the lessons teach) when it is in this sector, else any of the player's rocks here.
  const home = sector.claimSites.find((s) => s.id === firstColony(state)?.site) ?? sector.claimSites.find((s) => colonyAt(state, s.id) !== null);
  /** Colony targets live in the colony sheet; in flight the way there is MANAGE at the rock. */
  const viaManage = (inside: CoachPoint | null): CoachPoint | null => {
    if (ctx.panel === 'colony') return inside;
    if (!flight || !home) return null;
    return ready(view, home.id, 'manage') ? el('#btn-action') : world(home.id, home.x, home.y, home.collisionRadius, home.claimedName);
  };
  /** The station to dock at: the nearest in this sector. */
  const dockPoint = (): CoachPoint | null => {
    if (!flight) return null;
    const st = [...sector.stations].sort((a, b) => Math.hypot(a.x - state.ship.x, a.y - state.ship.y) - Math.hypot(b.x - state.ship.x, b.y - state.ship.y))[0];
    if (!st) return null;
    return ready(view, st.id, 'dock') ? el('#btn-action') : world(st.id, st.x, st.y, st.collisionRadius, st.name);
  };
  const enemy = state.encounter.enemy;

  switch (target) {
    case 'none':
      return { kind: 'none' };
    case 'stick':
      return flight ? { kind: 'stick', side: ctx.mirrored ? 'right' : 'left' } : station ? el('#btn-undock') : null;
    case 'asteroid':
    case 'mine': {
      if (station) return el('#btn-undock');
      if (!flight) return null;
      const selected = state.asteroids.find((a) => a.id === state.target && a.remaining > 0);
      if (target === 'mine' && selected && view) {
        if (view.action.kind === 'stop') return el('#cargo');
        if (view.action.kind === 'mine' && view.action.enabled) return el('#btn-action');
      }
      const rock = selected ?? [...state.asteroids].filter((a) => a.remaining > 0).sort((a, b) => Math.hypot(a.x - state.ship.x, a.y - state.ship.y) - Math.hypot(b.x - state.ship.x, b.y - state.ship.y))[0];
      return rock ? world(rock.id, rock.x, rock.y, rock.radius, 'Asteroid') : null;
    }
    case 'dock':
      return dockPoint();
    case 'sell':
      return station ? (ctx.stationTab === 'trade' ? el('#btn-sell-all:not([disabled])') : el('#tab-trade')) : dockPoint();
    case 'fit': {
      if (!station) return dockPoint();
      if (ctx.stationTab !== 'workshop') return el('#tab-workshop');
      const offers = suggestedModule(content, state);
      return offers.length > 0 ? el(offers, false, true) : null;
    }
    case 'talk': {
      if (station) return el('#btn-undock');
      if (!flight) return null;
      const contact = visibleContacts(sector, state).find((c) => state.flags[`dialogue.done.${c.dialogue}`] !== true);
      if (!contact) return null;
      return ready(view, contact.id, 'talk') ? el('#btn-action') : world(contact.id, contact.x, contact.y, contact.collisionRadius, contact.name);
    }
    case 'claim': {
      if (!flight) return null;
      const site = sector.claimSites.find((s) => s.requires === null || state.flags[s.requires.flag] === true);
      if (!site) return null;
      return ready(view, site.id, 'claim') ? el('#btn-action') : world(site.id, site.x, site.y, site.collisionRadius, site.name);
    }
    case 'manage':
      if (!flight || !home) return null;
      return ready(view, home.id, 'manage') ? el('#btn-action', true) : world(home.id, home.x, home.y, home.collisionRadius, home.claimedName);
    case 'build': {
      const power = [...content.buildings.values()].filter((b) => b.power > 0).map((b) => `button[data-build="${b.id}"]:not([disabled])`);
      return viaManage(el([...power, 'button[data-build]:not([disabled])']));
    }
    case 'recipe':
      return viaManage(el('button[data-recipe]:not([disabled])'));
    case 'unload':
      return viaManage(el('#btn-unload-all:not([disabled])'));
    case 'drones':
      return viaManage(el('#colony-drones button[data-job]:not([disabled])', false, true));
    case 'advice':
      return ctx.panel === 'colony' && selectColony(content, state)?.advice?.target != null ? el('#btn-colony-advice', true) : null;
    case 'attack': {
      if (!flight || enemy === null) return null;
      if (view?.id === enemy.id) {
        const button = actionButton(view, ['attack']);
        return button ? el(button) : null;
      }
      return world(enemy.id, enemy.x, enemy.y, content.enemies.get(enemy.def)!.collisionRadius, content.enemies.get(enemy.def)!.name);
    }
    case 'boss':
      if (!flight || enemy === null) return null;
      // M5-HUD-01: a boss's chip is the boss bar (its banner when it telegraphs).
      return view?.id === enemy.id ? el(['#target-warning:not([hidden])', '#boss-bar', '#target-card']) : world(enemy.id, enemy.x, enemy.y, content.enemies.get(enemy.def)!.collisionRadius, content.enemies.get(enemy.def)!.name);
    case 'terms': {
      const button = flight ? actionButton(view, ['surrender', 'board']) : null;
      // Terms first when both are offered: the peaceful way out.
      const terms = flight ? actionButton(view, ['surrender']) : null;
      return terms ? el(terms) : button ? el(button) : null;
    }
    case 'tow': {
      const button = flight ? actionButton(view, ['recover']) : null;
      return button ? el(button) : null;
    }
    case 'scan':
      return flight ? el('#btn-scan') : null;
    case 'deep-scan': {
      const button = flight ? actionButton(view, ['deep-scan']) : null;
      return button ? el(button) : null;
    }
    case 'map':
      // M5-HUD-01: no worded Map button; the minimap opens the map.
      return flight ? el('#minimap', true) : null;
    case 'jump': {
      if (!flight) return null;
      const gate = sector.gates.find((g) => g.id === state.target);
      if (!gate) return null;
      return ready(view, gate.id, 'jump') ? el('#btn-action') : world(gate.id, gate.x, gate.y, 24, gate.name);
    }
    case 'journal': {
      if (flight) return el('#btn-pause');
      if (ctx.panel === 'menu' && ctx.menuPage === 'main') return el('#btn-journal', true);
      return null;
    }
    case 'standing':
      // The Factions tab is on the Codex page (#btn-standing); the menu opens on the Journal. On any menu page (the map
      // included) the coach points at it, and the UI points at the Codex rail button that reveals it until it is on
      // screen (src/ui/panels.ts `reveal`; M6-FIX-01).
      if (flight) return el('#btn-pause');
      return ctx.panel === 'menu' || ctx.panel === 'map' ? el('#btn-standing', true) : null;
    case 'comms':
      return flight ? el('#btn-comms') : null;
    case 'contracts':
      return tab('contracts', el('button[data-accept]:not([disabled])'));
    case 'hangar':
      return tab('hangar', el(['button[data-hire]:not([disabled])', 'button[data-fly]:not([disabled])']));
    case 'best-run':
      return tab('trade', el('#trade-best-run'));
    // Chapter 5: the manifest and LAUNCH, the escrow card, a band's telegraph on the HUD, and the yard in the colony sheet.
    case 'expedition':
      return tab('expedition', el(['#btn-launch', '#expedition-body']));
    case 'escrow':
      return tab('expedition', el('#escrow'));
    case 'band':
      return flight ? el('#ship-alert') : null;
    case 'yard':
      return viaManage(el(['#btn-yard-plans', '[data-yard]']));
    // M6-HARDPOINTS-02: the Workshop's locked spots (or the Open button once one is picked).
    case 'extra-spot':
      return tab('workshop', el(['button[data-open-spot]:not([disabled])', 'button[data-extra-spot]'], false, true));
    // M6-SIM-01: the Workshop's SIM button.
    case 'sim':
      return tab('workshop', el('#btn-sim:not([disabled])'));
  }
}

/**
 * Coach cards that could be shown now, in order: the onboarding step (or the replay's), else the lessons
 * that are due. The UI shows the first one whose highlight it can find on screen. Nothing during a
 * conversation; with hints off, only a replay the player asked for.
 */
export function selectCoach(content: Content, state: GameState, ctx: CoachContext): readonly CoachCard[] {
  if (state.dialogue !== null || ctx.panel === 'dialogue') return [];
  const last = content.tutorialSteps.length - 1;
  const line = (text: string): string => withControlSide(text, ctx.mirrored);
  if (state.tutorial.replay !== null) {
    const step = content.tutorialSteps[state.tutorial.replay]!;
    const point = coachPoint(content, state, ctx, step.target);
    return point ? [{ id: `replay.${step.id}`, kind: 'replay', speaker: COACH_SPEAKER, text: line(stepLine(step, state)), detail: step.detail === null ? null : line(step.detail), point, dismissable: false, progress: null }] : [];
  }
  if (!ctx.hints) return [];
  if (onboardingActive(content, state)) {
    const step = content.tutorialSteps[state.tutorial.step]!;
    const point = coachPoint(content, state, ctx, step.target);
    return point ? [{ id: step.id, kind: 'step', speaker: COACH_SPEAKER, text: line(stepLine(step, state)), detail: step.detail === null ? null : line(step.detail), point, dismissable: false, progress: { step: state.tutorial.step + 1, of: last } }] : [];
  }
  const cards: CoachCard[] = [];
  for (const lesson of lessonsDue(content, state)) {
    const point = coachPoint(content, state, ctx, lesson.target);
    if (point) cards.push({ id: lesson.id, kind: 'lesson', speaker: COACH_SPEAKER, text: line(lesson.text), detail: lesson.detail === null ? null : line(lesson.detail), point, dismissable: true, progress: null });
  }
  return cards;
}

export interface LessonLogView {
  /** The onboarding's lines, always readable. */
  readonly basics: readonly { readonly id: string; readonly text: string; readonly detail: string | null }[];
  /** Lessons learned so far (done or put away), in the order the game teaches them. */
  readonly learned: readonly { readonly id: string; readonly text: string; readonly detail: string | null }[];
  /** How many lessons are still to come up in play. */
  readonly ahead: number;
  readonly onboardingDone: boolean;
  readonly replaying: boolean;
}

/** The journal's Lessons page: every lesson learned can be read again (masterplan §06.1 Journal: hints). */
export function selectLessonLog(content: Content, state: GameState, mirrored: boolean): LessonLogView {
  const line = (text: string | null): string | null => (text === null ? null : withControlSide(text, mirrored));
  const learned = content.lessons.filter((l) => state.tutorial.lessons.includes(l.id));
  return {
    basics: content.tutorialSteps.filter((s) => s.target !== 'none').map((s) => ({ id: s.id, text: line(s.text)!, detail: line(s.detail) })),
    learned: learned.map((l) => ({ id: l.id, text: line(l.text)!, detail: line(l.detail) })),
    ahead: content.lessons.length - learned.length,
    onboardingDone: !onboardingActive(content, state),
    replaying: state.tutorial.replay !== null,
  };
}
