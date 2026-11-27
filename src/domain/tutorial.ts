import type { Content } from './content-types.ts';
import { cargoUsed, type GameEvent, type GameState } from './state.ts';

export function lastTutorialStep(content: Content): number {
  return content.tutorialSteps.length - 1;
}

function stepSatisfied(content: Content, state: GameState, id: string): boolean {
  switch (id) {
    case 'move': {
      const start = content.sectors.get(state.sectorId)!.start;
      return Math.hypot(state.ship.x - start.x, state.ship.y - start.y) > 25;
    }
    case 'select':
      return state.asteroids.some((a) => a.id === state.target) || cargoUsed(state.cargo) > 0 || state.flags['did.sell'] === true;
    case 'mine':
      return cargoUsed(state.cargo) >= 10 || state.flags['did.sell'] === true;
    case 'dock':
      return state.flags['did.dock'] === true;
    case 'sell':
      return state.flags['did.sell'] === true;
    case 'fit':
      return state.flags['did.fit'] === true;
    case 'talk':
      return state.flags['did.talk'] === true;
    case 'claim':
      return state.colony !== null;
    case 'build': {
      if (state.colony === null) return false;
      const defs = state.colony.buildings.map((b) => content.buildings.get(b.def)!);
      return defs.some((d) => d.machine !== null) && defs.some((d) => d.power > 0);
    }
    case 'refine':
      return state.flags['did.refine'] === true;
    default:
      return false;
  }
}

/** Move the onboarding pointer forward past every step whose goal is already met. */
export function advanceTutorial(content: Content, state: GameState, events: GameEvent[]): GameState {
  const last = lastTutorialStep(content);
  let step = state.tutorial.step;
  while (step < last && stepSatisfied(content, state, content.tutorialSteps[step]!.id)) step++;
  if (step === state.tutorial.step) return state;
  events.push({ type: 'TutorialAdvanced', step });
  return { ...state, tutorial: { ...state.tutorial, step } };
}
