/**
 * PIP's boot sequence after the story intro (ticket M6-PILOT-01), as a pure step machine: no DOM, no clock, no game
 * state, so the order is unit-tested. A new game runs the story, then PIP's terminal boot and first line (the intro's
 * last beat), then these steps; the story replayed from the title runs the story only and goes back to the title;
 * Continue runs none of it. Skip anywhere ends the whole sequence with the default pilot.
 *
 *   self-check → portrait → name → confirm ─┬─ "What does PIP stand for?" → answer → game
 *                                            └─ "Let's fly." ─────────────────────────→ game
 *
 * The words live in content/pilot.json (lines), like the rest of the game's text; the story beats stay in
 * intro-script.ts. The chosen pilot reaches the game only through the SetPilot command at the hand-off.
 */

export type FrontPurpose = 'new' | 'replay';
export type PilotStep = 'self-check' | 'portrait' | 'name' | 'confirm' | 'answer';
/** Where the front end goes once the story's last beat ends. */
export type AfterStory = 'title' | 'game' | PilotStep;

export function afterStory(purpose: FrontPurpose, skipped: boolean): AfterStory {
  if (purpose === 'replay') return 'title';
  return skipped ? 'game' : 'self-check';
}

export type PilotAction = 'next' | 'back' | 'ask' | 'fly' | 'skip';

/** The next step for an action, `game` when the sequence hands over, or the same step when the action does nothing there. */
export function pilotNext(step: PilotStep, action: PilotAction): PilotStep | 'game' {
  if (action === 'skip') return 'game';
  switch (step) {
    case 'self-check':
      return action === 'next' ? 'portrait' : step;
    case 'portrait':
      return action === 'next' ? 'name' : step;
    case 'name':
      return action === 'next' ? 'confirm' : action === 'back' ? 'portrait' : step;
    case 'confirm':
      return action === 'ask' ? 'answer' : action === 'fly' ? 'game' : action === 'back' ? 'name' : step;
    case 'answer':
      return action === 'fly' || action === 'next' ? 'game' : step;
  }
}

/** The steps a player passes through for a list of actions from the self-check (for tests and the capture script). */
export function pilotPath(actions: readonly PilotAction[]): (PilotStep | 'game')[] {
  const out: (PilotStep | 'game')[] = ['self-check'];
  let at: PilotStep | 'game' = 'self-check';
  for (const a of actions) {
    if (at === 'game') break;
    at = pilotNext(at, a);
    out.push(at);
  }
  return out;
}

/**
 * The picker's focus after an arrow key, in a grid of `count` faces `columns` wide (left and right wrap at the ends;
 * up and down stop at the edges). The mirrored layout moves the picker's buttons, not the order of the faces.
 */
export function pickerMove(index: number, key: 'left' | 'right' | 'up' | 'down' | 'home' | 'end', count: number, columns: number): number {
  if (count <= 0) return 0;
  const cols = Math.max(1, Math.min(columns, count));
  switch (key) {
    case 'left':
      return (index - 1 + count) % count;
    case 'right':
      return (index + 1) % count;
    case 'up':
      return index - cols >= 0 ? index - cols : index;
    case 'down':
      return index + cols < count ? index + cols : index;
    case 'home':
      return 0;
    case 'end':
      return count - 1;
  }
}
