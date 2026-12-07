import type { IconName } from './sheet.ts';

/**
 * Sigil marks on menu buttons (Magitech R3, ADR 0003). The owner's shapes mean jobs (2026-12-06): a square is flight, a
 * triangle weapons, a hexagon wards, a circle split by a line mining. A primary button whose job is one of those carries
 * its shape as a small mark in its corner; any other button carries none (a shape always means its job). Presentation
 * only: the mark is decoration (`aria-hidden` by being CSS), the button's words carry the meaning.
 *
 * The shapes are 9x9 pixel masks, drawn once into CSS custom properties (`installSigils`) and coloured by the theme
 * (src/ui/menus.css "Sigils"), so each stays whole pixels at any scale and takes each monitor's own colour.
 */

export type Sigil = 'flight' | 'weapons' | 'wards' | 'mining';
export const SIGILS: readonly Sigil[] = ['flight', 'weapons', 'wards', 'mining'];

/** The shapes, 9x9, `#` lit. */
export const SIGIL_PIXELS: Readonly<Record<Sigil, readonly string[]>> = {
  flight: ['.........', '.#######.', '.#.....#.', '.#.....#.', '.#.....#.', '.#.....#.', '.#.....#.', '.#######.', '.........'],
  weapons: ['....#....', '....#....', '...#.#...', '...#.#...', '..#...#..', '..#...#..', '.#.....#.', '.#######.', '.........'],
  wards: ['.........', '..#####..', '.#.....#.', '.#.....#.', '#.......#', '.#.....#.', '.#.....#.', '..#####..', '.........'],
  mining: ['..#####..', '.#.....#.', '#.......#', '#.......#', '#########', '#.......#', '#.......#', '.#.....#.', '..#####..'],
};

/** The job a button's icon names, if it is one of the four (HUD icons, src/application/hud-views.ts). */
export function sigilForIcon(icon: IconName | null): Sigil | null {
  switch (icon) {
    case 'undock':
    case 'speed':
    case 'gate':
      return 'flight';
    case 'attack':
      return 'weapons';
    case 'shield':
    case 'ward':
    case 'protect':
      return 'wards';
    case 'mine':
      return 'mining';
    default:
      return null;
  }
}

/**
 * The job a module does (content/modules.json: its socket type and its effects' keys): a gun is weapons, a cutter
 * mining, a shield booster wards, a module that only tunes speed flight. Anything else (cargo, scanners, armour, boarding,
 * cooling) has no sigil.
 */
export function sigilForModule(slotType: string, effects: readonly string[], sigilKind: string | null = null): Sigil | null {
  // A spell sigil (M7-SIGILS-01) by what it does: an aura wards, a fold flies, a thrown or chained spell is a weapon.
  if (sigilKind !== null) return sigilKind === 'aura' ? 'wards' : sigilKind === 'fold' ? 'flight' : 'weapons';
  if (slotType === 'weapon' || effects.includes('weapon')) return 'weapons';
  if (slotType === 'mining' || effects.includes('miningRateMilli')) return 'mining';
  if (effects.includes('shield')) return 'wards';
  if (effects.length > 0 && effects.every((k) => k === 'speedPercent')) return 'flight';
  return null;
}

/** A shape as an SVG (one 1x1 square per lit pixel, crisp at any scale), as a CSS `url()`. */
export function sigilMask(sigil: Sigil): string {
  const rects: string[] = [];
  SIGIL_PIXELS[sigil].forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '#') rects.push(`M${x} ${y}h1v1h-1z`);
  });
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='9' height='9' viewBox='0 0 9 9' shape-rendering='crispEdges'><path d='${rects.join('')}'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Put the four masks on the root as `--sigil-<job>` (once, at start; the CSS picks one per button). */
export function installSigils(root: HTMLElement): void {
  for (const s of SIGILS) root.style.setProperty(`--sigil-${s}`, sigilMask(s));
}

/** Mark a button with its job's sigil (no mark when it has none). */
export function markSigil(button: HTMLElement, sigil: Sigil | null): void {
  if (sigil === null) delete button.dataset['sigil'];
  else button.dataset['sigil'] = sigil;
}
