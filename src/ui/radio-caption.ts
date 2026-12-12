import { captionText, type RadioCaption } from '../application/ambience.ts';
import { el, h } from './dom.ts';
import { BARK_AVOID, placeChip } from './pip-bark.ts';
import './radio-caption.css';

/**
 * A radio caption in flight (M7-WORLD-02): the source label ("DOCK NINE TRAFFIC") and the exchange, one line per
 * speaker with its role, in a small chip like PIP's bark. Presentation only: it shows the caption it is given
 * (src/application/ambience.ts `stepRadio` chooses when and what), takes no taps and is never logged. It keeps clear of
 * everything PIP's bark keeps clear of, and of the bark itself.
 */

/** What the caption must never cover: the bark's list and the bark. */
export const CAPTION_AVOID: readonly string[] = [...BARK_AVOID.filter((id) => id !== 'radio-caption'), 'pip-bark'];
const PLACE_EVERY = 6;

export class RadioCaptionChip {
  private readonly node = el('radio-caption');
  private readonly source = el('radio-caption-source');
  private readonly text = el('radio-caption-text');
  private frames = 0;

  get shown(): boolean {
    return !this.node.hidden;
  }

  show(caption: RadioCaption): void {
    this.source.textContent = caption.source.toUpperCase();
    this.text.replaceChildren(...caption.lines.map((l) => h('span', { class: 'rc-line' }, h('i', {}, `${l.role.charAt(0).toUpperCase()}${l.role.slice(1)}: `), l.text)));
    // Read as it shows: the source, then each role and line (the live region reads the text itself).
    this.node.title = captionText(caption);
    this.node.dataset['line'] = caption.id;
    this.node.classList.remove('show');
    this.node.hidden = false;
    void this.node.offsetWidth;
    this.node.classList.add('show');
    this.frames = 0;
    this.node.dataset['place'] = String(placeChip(this.node, CAPTION_AVOID));
  }

  hide(): void {
    this.node.hidden = true;
  }

  /** Once per frame while shown: keep clear of what moved (the stepper decides when it goes). */
  update(): void {
    if (this.node.hidden) return;
    if (++this.frames % PLACE_EVERY === 0) this.node.dataset['place'] = String(placeChip(this.node, CAPTION_AVOID));
  }
}
