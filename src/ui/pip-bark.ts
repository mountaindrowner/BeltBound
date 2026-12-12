import type { Bark } from '../application/combat-barks.ts';
import { el } from './dom.ts';
import './pip-bark.css';

/**
 * PIP's combat bark on screen (M6-COMBAT-03c): his name and one short line in a small card like his lesson cards in
 * flight, for a few seconds. Presentation only: it shows the bark it is given (src/application/combat-barks.ts chooses
 * when and what) and takes no taps. It sits under the vitals (or under PIP's lesson card when one is there) or under the
 * minimap, whichever covers none of what a fight needs: the outage row, the combat-start banner, the boss bar and its
 * banners, the target chip, the action buttons and the toast.
 */

type Rect = { left: number; top: number; right: number; bottom: number };

/** What the bark must never cover, by element id. */
export const BARK_AVOID = ['outages', 'combat-alert', 'banners', 'boss-bar', 'objective', 'target-card', 'action-cluster', 'toast', 'stick-base', 'top-buttons', 'minimap', 'course', 'status', 'coach', 'radio-caption'] as const;
/** The bark re-checks its place this often (frames) while shown: the target chip and PIP's lesson card move. */
const PLACE_EVERY = 6;

const rectOf = (node: Element | null): Rect | null => {
  if (!node || (node instanceof HTMLElement && node.hidden) || node.closest('[hidden]')) return null;
  const b = node.getBoundingClientRect();
  return b.width > 0 && b.height > 0 ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom } : null;
};

/**
 * Put a small flight chip (PIP's bark, a radio caption) where it covers none of `avoid` (element ids): under the
 * vitals, under PIP's lesson card when one is there, or under the minimap; the first clear spot, else the least
 * covered. Returns the spot's index (for the QA scripts). Shared by src/ui/radio-caption.ts (M7-WORLD-02).
 */
export function placeChip(node: HTMLElement, avoidIds: readonly string[]): number {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const w = node.offsetWidth;
  const hgt = node.offsetHeight;
  const byId = (id: string): Rect | null => rectOf(document.getElementById(id));
  const status = byId('status');
  const coach = byId('coach');
  const minimap = byId('minimap');
  const course = byId('course');
  const avoid = avoidIds.map(byId).filter((r): r is Rect => r !== null);
  const left = status?.left ?? 12;
  const spots: { x: number; y: number }[] = [
    // Under the vitals, where PIP's lesson cards sit; under the lesson card when one is there; under the minimap.
    { x: left, y: (status?.bottom ?? 92) + 8 },
    ...(coach ? [{ x: Math.max(left, coach.left), y: coach.bottom + 8 }] : []),
    { x: W - 12 - w, y: Math.max(minimap?.bottom ?? 0, course?.bottom ?? 0) + 8 },
  ];
  const area = (a: Rect, b: Rect): number => Math.max(0, Math.min(a.right, b.right + 4) - Math.max(a.left, b.left - 4)) * Math.max(0, Math.min(a.bottom, b.bottom + 4) - Math.max(a.top, b.top - 4));
  const score = (s: { x: number; y: number }): number => {
    const r = { left: s.x, top: s.y, right: s.x + w, bottom: s.y + hgt };
    const outside = r.left < 0 || r.top < 0 || r.right > W || r.bottom > H ? 1e9 : 0;
    return outside + avoid.reduce((n, k) => n + area(r, k), 0);
  };
  const best = spots.find((s) => score(s) === 0) ?? spots.reduce((a, b) => (score(b) < score(a) ? b : a));
  node.style.left = `${Math.round(best.x)}px`;
  node.style.top = `${Math.round(best.y)}px`;
  return spots.indexOf(best);
}

export class PipBark {
  private readonly node = el('pip-bark');
  private readonly text = el('pip-bark-text');
  private until = 0;
  private frames = 0;

  get shown(): boolean {
    return !this.node.hidden;
  }

  show(bark: Bark, now: number): void {
    if (this.text.textContent !== bark.text) this.text.textContent = bark.text;
    this.node.setAttribute('aria-label', `${bark.speaker}: ${bark.text}`);
    this.node.dataset['moment'] = bark.moment;
    this.node.dataset['line'] = bark.id;
    this.node.classList.remove('show');
    this.node.hidden = false;
    void this.node.offsetWidth;
    this.node.classList.add('show');
    this.until = now + bark.ms;
    this.frames = 0;
    this.place();
  }

  hide(): void {
    this.node.hidden = true;
  }

  /** Once per frame: hide when its time is up, else keep clear of what moved. */
  update(now: number): void {
    if (this.node.hidden) return;
    if (now >= this.until) {
      this.hide();
      return;
    }
    if (++this.frames % PLACE_EVERY === 0) this.place();
  }

  private place(): void {
    this.node.dataset['place'] = String(placeChip(this.node, BARK_AVOID));
  }
}
