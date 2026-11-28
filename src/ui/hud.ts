import { withControlSide, type HudView, type TargetView } from '../application/selectors.ts';
import type { StickView } from '../platform/input/touch-controls.ts';
import type { Rect } from '../render/edge-markers.ts';
import { el } from './dom.ts';
import { cardCandidates, placeTargetCard, type Circle } from './hud-layout.ts';

/** The HUD boxes edge markers must not sit under (M4-12). */
const BOX_IDS = ['status', 'objective', 'top-buttons', 'minimap', 'course', 'target-card', 'action-cluster', 'sector-name', 'coach'] as const;
/** HUD geometry is re-measured this often (frames), and at once after a layout change. */
const MEASURE_EVERY = 10;

export interface HudCallbacks {
  readonly onAction: () => void;
  readonly onSecondary: () => void;
  readonly onTertiary: () => void;
  readonly onMenu: () => void;
  readonly onScan: () => void;
  readonly onPhase: () => void;
  readonly onComms: () => void;
  readonly onNextHull: () => void;
}

/** Flight HUD. Shows views it is given; holds no game state. */
export class Hud {
  private readonly stage = el('stage');
  private readonly stickBase = el('stick-base');
  private readonly stickKnob = el('stick-knob');
  private readonly brake = el('btn-brake');
  private readonly credits = el('credits');
  private readonly cargo = el('cargo');
  private readonly hullbar = el('hullbar');
  private readonly heatbar = el('heatbar');
  private readonly heatFill = el('heat-fill');
  private readonly heatLabel = el('heat-label');
  private readonly shipAlert = el('ship-alert');
  private readonly phase = el<HTMLButtonElement>('btn-phase');
  private readonly targetDefence = el('target-defence');
  private readonly objective = el('objective');
  private readonly targetCard = el('target-card');
  private readonly targetName = el('target-name');
  private readonly targetDetail = el('target-detail');
  private readonly targetRange = el('target-range');
  private readonly action = el<HTMLButtonElement>('btn-action');
  private readonly secondary = el<HTMLButtonElement>('btn-action2');
  private readonly tertiary = el<HTMLButtonElement>('btn-action3');
  private readonly cluster = el('action-cluster');
  private readonly targetWarning = el('target-warning');
  private readonly scan = el<HTMLButtonElement>('btn-scan');
  private readonly comms = el<HTMLButtonElement>('btn-comms');
  private readonly toast = el('toast');
  private readonly hud = el('hud');
  private toastTimer = 0;
  private cache = '';
  private lastCredits: number | null = null;
  private lastCargo: number | null = null;
  private mirrored = false;
  private frame = 0;
  private boxCache: Rect[] = [];
  private boxesAt = -MEASURE_EVERY;
  /** Target card: which candidate place it is in (0 = home), whether it is shrunk, and its home geometry. */
  private cardPlace = 0;
  private cardCompact = false;
  private cardHome: { bottom: number; w: number; h: number } | null = null;
  private lastTarget: string | undefined = undefined;
  private cardFrame: { at: number; left: number; right: number; rightTop: number; leftTop: number } | null = null;

  private pulse(node: HTMLElement, dir: 'up' | 'down'): void {
    node.classList.remove('pulse-up', 'pulse-down');
    // Restart the animation on the next frame.
    void node.offsetWidth;
    node.classList.add(dir === 'up' ? 'pulse-up' : 'pulse-down');
  }

  constructor(callbacks: HudCallbacks, reviewMode: boolean) {
    this.action.addEventListener('click', () => callbacks.onAction());
    this.secondary.addEventListener('click', () => callbacks.onSecondary());
    this.tertiary.addEventListener('click', () => callbacks.onTertiary());
    el('btn-pause').addEventListener('click', () => callbacks.onMenu());
    this.scan.addEventListener('click', () => callbacks.onScan());
    this.phase.addEventListener('click', () => callbacks.onPhase());
    this.comms.addEventListener('click', () => callbacks.onComms());
    const hull = el('btn-hull');
    hull.hidden = !reviewMode;
    hull.addEventListener('click', () => callbacks.onNextHull());
  }

  setMirrored(mirrored: boolean): void {
    this.stage.classList.toggle('mirrored', mirrored);
    this.mirrored = mirrored;
    this.cache = ''; // the tutorial line names the stick's side
    this.relayout();
  }

  /** Text size, mirroring or the window changed: measure the HUD again on the next frame. */
  relayout(): void {
    this.boxesAt = -MEASURE_EVERY;
    this.cardHome = null;
    this.cardFrame = null;
    this.setCardPlace(0, false);
  }

  /** The visible HUD boxes in CSS pixels (cached; measured every few frames). */
  boxes(): readonly Rect[] {
    if (this.frame - this.boxesAt >= MEASURE_EVERY) {
      this.boxesAt = this.frame;
      this.boxCache = [];
      if (!this.hud.hidden)
        for (const id of BOX_IDS) {
          const node = document.getElementById(id);
          if (!node || node.hidden || node.closest('[hidden]')) continue;
          const b = node.getBoundingClientRect();
          if (b.width > 0 && b.height > 0) this.boxCache.push({ left: b.left, top: b.top, right: b.right, bottom: b.bottom });
        }
    }
    return this.boxCache;
  }

  private setCardPlace(index: number, compact: boolean, at?: Rect): void {
    this.cardPlace = index;
    this.cardCompact = compact;
    const st = this.targetCard.style;
    if (index === 0 || !at) {
      st.left = st.top = st.right = st.bottom = '';
    } else {
      st.left = `${Math.round(at.left)}px`;
      st.top = `${Math.round(at.top)}px`;
      st.right = 'auto';
      st.bottom = 'auto';
    }
    this.targetCard.classList.toggle('compact', compact);
    this.targetCard.dataset['place'] = compact ? 'compact' : String(index);
    this.boxesAt = -MEASURE_EVERY;
  }

  /** Keep the target card off the thing it describes (M4-12): another place when the target is under it, else shrink. */
  private placeCard(target: Circle | null): void {
    if (this.targetCard.hidden || target === null) {
      if (this.cardPlace !== 0 || this.cardCompact) this.setCardPlace(0, false);
      return;
    }
    if (this.cardHome === null || (this.cardPlace === 0 && !this.cardCompact && this.frame % MEASURE_EVERY === 0)) {
      if (this.cardPlace !== 0 || this.cardCompact) this.setCardPlace(0, false);
      const b = this.targetCard.getBoundingClientRect();
      this.cardHome = { bottom: b.bottom, w: b.width, h: b.height };
    }
    const home = this.cardHome;
    if (this.cardFrame === null || this.frame - this.cardFrame.at >= MEASURE_EVERY) {
      const rect = (id: string): DOMRect | null => {
        const n = document.getElementById(id);
        if (!n || n.hidden) return null;
        const b = n.getBoundingClientRect();
        return b.width > 0 && b.height > 0 ? b : null;
      };
      const below = (...ids: string[]): number => Math.max(0, ...ids.map((id) => rect(id)?.bottom ?? 0)) + 8;
      this.cardFrame = { at: this.frame, left: rect('status')?.left ?? 12, right: rect('top-buttons')?.right ?? window.innerWidth - 12, rightTop: below('top-buttons', 'minimap', 'course'), leftTop: below('status', 'objective') };
    }
    const f = this.cardFrame;
    const candidates = cardCandidates(home.w, home.h, { left: f.left, right: f.right }, home.bottom, this.mirrored ? { home: f.leftTop, other: f.rightTop } : { home: f.rightTop, other: f.leftTop }, this.mirrored);
    const pick = placeTargetCard(candidates, target, this.cardCompact ? -1 : this.cardPlace);
    if (pick.index !== this.cardPlace || pick.compact !== this.cardCompact) this.setCardPlace(pick.index, pick.compact, candidates[pick.index]);
  }

  setFlightVisible(visible: boolean): void {
    this.hud.hidden = !visible;
  }

  showToast(text: string, ms = 2200): void {
    this.toast.textContent = text;
    this.toast.hidden = false;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toast.hidden = true;
    }, ms);
  }

  /** Called once per rendered frame; touches the DOM only when something changed. */
  update(view: HudView, target: TargetView | null, stick: StickView, braking: boolean, targetOnScreen: Circle | null = null): void {
    this.frame++;
    this.stickBase.hidden = !stick.active;
    if (stick.active) {
      this.stickBase.style.left = `${stick.originX}px`;
      this.stickBase.style.top = `${stick.originY}px`;
      this.stickKnob.style.transform = `translate(${stick.knobX - stick.originX}px, ${stick.knobY - stick.originY}px)`;
    }
    this.brake.classList.toggle('active', braking);

    const action = target?.action;
    const key = JSON.stringify([view.shipName, view.credits, view.hull, view.shield, view.cargoUsed, view.cargoCapacity, view.objective, target?.id, target?.detail, target?.defence, target?.distance, action, target?.secondary, target?.tertiary, target?.boss, view.scan, view.comms, view.heat, view.alert, view.phase, view.expedition]);
    if (key === this.cache) {
      this.placeCard(targetOnScreen);
      return;
    }
    const newTarget = target?.id !== this.lastTarget;
    this.lastTarget = target?.id;
    this.cache = key;

    // Comms: a lit button while transmissions wait (the incoming chirp is the sound; the button is the visible cue).
    this.comms.hidden = view.comms === null;
    if (view.comms) {
      this.comms.textContent = view.comms.count > 1 ? `Comms ${view.comms.count}` : 'Comms';
      this.comms.setAttribute('aria-label', `Incoming transmission from ${view.comms.from}${view.comms.count > 1 ? `, ${view.comms.count} waiting` : ''}`);
      this.comms.title = view.comms.from;
    }
    // Heat: a stepped bar, its level as data for colour, and the words (never colour alone).
    this.heatbar.dataset['level'] = view.heat.level;
    this.heatFill.style.width = `${view.heat.percent}%`;
    this.heatLabel.textContent = view.heat.label;
    this.shipAlert.textContent = view.alert ? `· ${view.alert}` : '';
    this.heatbar.setAttribute('aria-label', view.alert ? `${view.heat.label}. ${view.alert}` : view.heat.label);
    this.phase.hidden = view.phase === null;
    if (view.phase) {
      this.phase.textContent = view.phase.label;
      this.phase.disabled = !view.phase.enabled;
      this.phase.title = view.phase.reason;
      this.phase.setAttribute('aria-label', view.phase.enabled ? `Phase screen: ${view.phase.reason}` : `Phase screen unavailable: ${view.phase.reason}`);
    }
    this.scan.textContent = view.scan.label;
    this.scan.disabled = !view.scan.ready;
    this.scan.setAttribute('aria-label', view.scan.ready ? 'Active scan pulse' : `Scanner recharging: ${view.scan.label}`);
    // Feedback when money or cargo changes: a short pulse, green up, red down (colour plus motion, and the number itself).
    if (this.lastCredits !== null && view.credits !== this.lastCredits) this.pulse(this.credits, view.credits > this.lastCredits ? 'up' : 'down');
    if (this.lastCargo !== null && view.cargoUsed > this.lastCargo) this.pulse(this.cargo, 'up');
    this.lastCredits = view.credits;
    this.lastCargo = view.cargoUsed;
    this.credits.textContent = `${view.credits.toLocaleString('en-US')} Cr`;
    this.cargo.textContent = `Cargo ${view.cargoUsed}/${view.cargoCapacity}${view.cargoUsed >= view.cargoCapacity ? ' FULL' : ''}`;
    this.cargo.classList.toggle('full', view.cargoUsed >= view.cargoCapacity);
    const low = view.hull * 100 < view.hullMax * 35;
    this.hullbar.textContent = `${view.shipName}: hull ${view.hull}/${view.hullMax}${low ? ' LOW' : ''} · shield ${view.shield}/${view.shieldMax}`;
    this.hullbar.classList.toggle('low', low);
    document.body.dataset['hull'] = String(view.hull);
    // A launched expedition's books ride under the objective as their own line (M4-15b).
    if (view.expedition === null) this.objective.textContent = withControlSide(view.objective, this.mirrored);
    else {
      const line = document.createElement('span');
      line.className = 'expedition-line';
      line.textContent = view.expedition;
      this.objective.replaceChildren(...(view.objective ? [document.createTextNode(withControlSide(view.objective, this.mirrored)), document.createElement('br')] : []), line);
    }
    document.body.dataset['cargo'] = String(view.cargoUsed);
    document.body.dataset['credits'] = String(view.credits);

    this.targetCard.hidden = target === null;
    this.targetCard.classList.toggle('hostile', target?.hostile === true);
    // A boss's telegraph is a line of its own (text and a blink, never colour alone or sound alone).
    // Between telegraphs the same line keeps the phase mechanic in view (a shield wall's generator, escorts out), without the blink.
    const telegraph = target?.boss?.warning ?? null;
    const warning = telegraph ?? target?.boss?.note ?? null;
    this.targetWarning.hidden = warning === null;
    this.targetWarning.textContent = warning ?? '';
    this.targetWarning.classList.toggle('blink', telegraph !== null);
    if (target) {
      this.targetName.textContent = target.boss ? `${target.name} · ${target.boss.title}` : target.name;
      this.targetDetail.textContent = target.detail;
      this.targetDefence.textContent = target.defence ?? '';
      this.targetRange.textContent = action && action.kind !== 'none' ? (action.enabled ? action.reason : `${action.reason} · ${target.distance} away`) : '';
    }
    if (!action || action.kind === 'none') {
      this.action.hidden = true;
    } else {
      this.action.hidden = false;
      this.action.textContent = action.label;
      this.action.disabled = !action.enabled;
      this.action.dataset['kind'] = action.kind;
      this.action.setAttribute('aria-label', action.enabled ? action.label : `${action.label} unavailable: ${action.reason}`);
    }
    const second = target?.secondary;
    this.secondary.hidden = !second || second.kind === 'none';
    if (second && second.kind !== 'none') {
      this.secondary.textContent = second.label;
      this.secondary.disabled = !second.enabled;
      this.secondary.dataset['kind'] = second.kind;
      this.secondary.title = second.reason;
      this.secondary.setAttribute('aria-label', second.enabled ? `${second.label}: ${second.reason}` : `${second.label} unavailable: ${second.reason}`);
      // The reason line under the target shows whichever matters more: boarding once it is possible.
      if (second.enabled) this.targetRange.textContent = second.reason;
    }
    const third = target?.tertiary;
    this.tertiary.hidden = !third || third.kind === 'none';
    if (third && third.kind !== 'none') {
      this.tertiary.textContent = third.label;
      this.tertiary.disabled = !third.enabled;
      this.tertiary.dataset['kind'] = third.kind;
      this.tertiary.title = third.reason;
      this.tertiary.setAttribute('aria-label', third.enabled ? `${third.label}: ${third.reason}` : `${third.label} unavailable: ${third.reason}`);
      // Without a usable second choice, the third one's reason is the useful line (the price, or why not yet).
      if (!second || second.kind === 'none' || !second.enabled) this.targetRange.textContent = third.reason;
    }
    // Toasts keep clear of however many action buttons are showing.
    document.documentElement.style.setProperty('--actions-w', `${this.cluster.offsetWidth + 16}px`);
    // A new target (or none) re-measures the card at home: its size follows its text.
    if (newTarget) this.cardHome = null;
    this.placeCard(targetOnScreen);
  }

  showFatal(message: string): void {
    const fatal = el('fatal');
    fatal.textContent = message;
    fatal.hidden = false;
  }
}
