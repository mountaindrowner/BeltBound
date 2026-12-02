import type { TargetInfoView } from '../application/selectors.ts';
import { el, h } from './dom.ts';
import { drawSprite, hasSprite, icon, setIcon } from './icons.ts';
import { glyphText } from './art-pictures.ts';
import { IllustrationBook } from './illustrations.ts';
import { portraitFull, type PortraitBook } from './portraits.ts';

/**
 * The target info panel (M5-HUD-01; the owner: "another button… more info, and it pauses the game"): a large picture
 * of the target, what it is, what it is doing, its defences and what each action or a scan gives. Opening and
 * closing only report to main.ts, which pauses and resumes the game the way the menu does (no simulation steps while
 * it is open; nothing in the game state changes). Close, Back/Escape or a tap outside the sheet resumes.
 */
export class TargetInfo {
  private readonly root = el('target-info');
  private readonly canvas = el<HTMLCanvasElement>('info-canvas');
  private readonly fallback = el('info-fallback');
  private readonly name = el('info-name');
  private readonly kindIcon = el('info-kind-icon');
  private readonly kind = el('info-kind');
  private readonly lines = el('info-lines');
  private readonly hint = el('info-hint');
  private readonly hintIcon = el('info-hint-icon');
  private readonly hintText = el('info-hint-text');
  private readonly portraits: PortraitBook;
  private readonly art: IllustrationBook;
  private readonly codexLink = el('btn-info-codex');
  private codex: TargetInfoView['codex'] = null;
  private shown: string | null = null;

  constructor(portraits: PortraitBook, onClose: () => void, onCodex: (tab: 'creatures' | 'peoples', id: string) => void = () => undefined, art: IllustrationBook = new IllustrationBook(undefined, undefined)) {
    this.portraits = portraits;
    this.art = art;
    el('btn-info-close').addEventListener('click', () => onClose());
    // "Codex entry" (M5-UI-02): the full record in the ship menu's Codex.
    this.codexLink.addEventListener('click', () => {
      if (this.codex) onCodex(this.codex.tab, this.codex.id);
    });
    // A tap outside the sheet closes it (and resumes).
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) onClose();
    });
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Show a target's details (the caller has paused the game). */
  open(view: TargetInfoView, speaker: string | null): void {
    this.render(view, speaker);
    this.root.hidden = false;
    document.body.classList.add('info-open');
    el('btn-info-close').focus({ preventScroll: true });
  }

  close(): void {
    this.root.hidden = true;
    document.body.classList.remove('info-open');
    this.shown = null;
  }

  private render(view: TargetInfoView, speaker: string | null): void {
    this.name.textContent = view.title ? `${view.name} · ${view.title}` : view.name;
    setIcon(this.kindIcon, view.kindIcon);
    this.kind.textContent = view.kindLabel;
    // The hint the chip used to carry (M5-HUD-02), near the top with its icon.
    this.hint.hidden = view.hint === null;
    if (view.hint) {
      // At 24: every action icon is drawn at 24 for the buttons (some, like BOARD's, only at 24).
      setIcon(this.hintIcon, view.hint.icon, 24);
      this.hintText.textContent = view.hint.text;
    }
    this.lines.replaceChildren(...view.lines.map((l) => h('li', {}, icon(l.icon), h('span', {}, l.text))));
    // A vault console's glyph in the vault's relic glyphs (M6-ART-WORLD), its word beneath (the detail line says it too).
    if (view.glyph) this.lines.prepend(h('li', { class: 'vault-glyph', 'data-vault-glyph': view.glyph.word }, glyphText(this.art.vaultFont(view.glyph.vault), view.glyph.word, `Glyph: ${view.glyph.word}`, 'vault')));
    this.codex = view.codex;
    this.codexLink.hidden = view.codex === null;
    const picture = `${view.sprite ?? ''}|${speaker ?? ''}`;
    if (picture === this.shown) return;
    this.shown = picture;
    // A person's face when the art exists; else the sprite, as large as whole pixels allow; else the kind's icon.
    const frame = this.canvas.parentElement!;
    frame.querySelector('.portrait-frame')?.remove();
    const face = speaker !== null && this.portraits.art(speaker) !== null ? portraitFull(this.portraits, speaker, null) : null;
    if (face) {
      this.canvas.hidden = true;
      this.fallback.hidden = true;
      frame.prepend(face);
      return;
    }
    const drawn = view.sprite !== null && hasSprite(view.sprite) && drawSprite(this.canvas, view.sprite, 160);
    this.canvas.hidden = !drawn;
    this.fallback.hidden = drawn;
    if (!drawn) setIcon(this.fallback, view.kindIcon, 16);
  }
}
