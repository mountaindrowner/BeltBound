import { actionBar, alertIcon, chipHint, distanceText, heatIcon, KIND_ICON, STATUS_ICON, STATUS_WORDS, toastIcon, toastShort, vitalsView, withControlSide, type ActionSlot, type BossBarView, type HudIcon, type HudView, type ObjectiveChip, type SpeedGauge, type TargetView } from '../application/selectors.ts';
import { fireLook, type CombatAlert } from '../application/combat-clarity.ts';
import type { ChargeView, GunneryView } from '../application/aim-views.ts';
import { PressButtons } from './press.ts';
import { AimStick, type AimStickView } from '../platform/input/aim-stick.ts';
import type { CombatStyle } from '../application/combat-styles.ts';
import type { StickView } from '../platform/input/touch-controls.ts';
import type { Rect } from '../render/edge-markers.ts';
import { el } from './dom.ts';
import { chipCandidates, placeChip, placeTargetCard, type Circle } from './hud-layout.ts';
import { icon, setIcon } from './icons.ts';
import { NO_CHIP, stepChip, type ChipBar } from '../render/hit-feel.ts';
import './flight-hud.css';
import type { ElectiveHudView } from '../application/elective-views.ts';
import { runBox } from './electives.ts';

/**
 * The flight HUD (M5-HUD-01, the owner's icon-first redesign): vitals as bars, one objective chip, a small minimap
 * and one pause button, one context button with secondary icon buttons, a chip beside the selected target with an
 * info button, a boss bar with a short warning banner, credits only when they change, one toast at a time. It shows
 * the views it is given (src/application/hud-views.ts) and holds no game state; every button calls back into main.ts,
 * which dispatches the command.
 */

/** The HUD boxes edge markers must not sit under (M4-12). */
const BOX_IDS = ['status', 'sim-tag', 'tester-bar', 'objective', 'expedition', 'elective-run', 'boss-bar', 'banners', 'top-buttons', 'minimap', 'course', 'target-card', 'action-cluster', 'sector-name', 'coach', 'combat-alert', 'pip-bark'] as const;
/** The boxes the target chip keeps off. */
const CHIP_AVOID = ['status', 'objective', 'expedition', 'elective-run', 'boss-bar', 'banners', 'top-buttons', 'minimap', 'course', 'action-cluster', 'toast'] as const;
/** HUD geometry is re-measured this often (frames), and at once after a layout change. */
const MEASURE_EVERY = 10;
/** How long a credits change shows ("+1,070 Cr"), and the sector name after arriving. */
const CREDIT_MS = 1800;
const ARRIVE_MS = 4000;
/** Where the boss bar and its banners sit when moved down: on the bottom edge, between the thumbs (flight-hud.css). */
const BOSS_LOW_GAP = 12;
/** How long a vitals bar rings after a hit on your ship (M6-FEEL-01). */
const HIT_RING_MS = 260;

export type ActionSlotId = ActionSlot['slot'];

export interface HudCallbacks {
  readonly onAction: (slot: ActionSlotId) => void;
  readonly onMenu: () => void;
  readonly onScan: () => void;
  readonly onPhase: () => void;
  /** STRAFE (M6-COMBAT-04): a sideways kick, on hulls with side thrusters. */
  readonly onStrafe: () => void;
  /** A spell button (M7-SIGILS-01), 1 or 2. A greyed one is still tapped through, so the refusal can say why. */
  readonly onSpell: (button: number) => void;
  /** MISSILE (M7-COMBAT-HANDSON): a salvo at the target. A greyed one is still pressed through, so the refusal can say why. */
  readonly onMissile: () => void;
  /** Hands-on FIRE (M7-COMBAT-HANDSON): a finger came down on FIRE (true) or the last one lifted (false). */
  readonly onFireHold: (down: boolean) => void;
  /** GRAB / LET GO (M7-WORLDBREAKER-03): a finger came down on it (true) or the last one lifted (false). */
  readonly onGripHold: (down: boolean) => void;
  readonly onComms: () => void;
  readonly onNextHull: () => void;
  /** The objective chip: the journal, with the whole objective. */
  readonly onObjective: () => void;
  /** The info button on the target chip or the boss bar. */
  readonly onInfo: () => void;
  /** The combat alert's "Back to flight" (shown only over a sheet that does not pause the game): close that sheet. */
  readonly onBackToFlight: () => void;
  /** The battle sim's tag (M6-SIM-01): end the round now. */
  readonly onEndSim: () => void;
  /** The elective run's box (M8-ENDGAME U2): Abandon, confirmed. */
  readonly onAbandonElective?: () => void;
}

/** How long the combat-start banner shows (ms), and longer when it sits over a sheet so there is time to tap it. */
export const COMBAT_ALERT_MS = 2600;
export const COMBAT_ALERT_OVER_SHEET_MS = 6000;

const rectOf = (node: Element | null): Rect | null => {
  if (!node || (node instanceof HTMLElement && node.hidden) || node.closest('[hidden]')) return null;
  const b = node.getBoundingClientRect();
  return b.width > 0 && b.height > 0 ? { left: b.left, top: b.top, right: b.right, bottom: b.bottom } : null;
};

const setText = (node: HTMLElement, text: string): void => {
  if (node.textContent !== text) node.textContent = text;
};

/** Pause button, minimap and the rest: everything shown, measured and placed here. */
export class Hud {
  private readonly stage = el('stage');
  private readonly hud = el('hud');
  private readonly stickBase = el('stick-base');
  private readonly stickKnob = el('stick-knob');
  private readonly brake = el('btn-brake');
  private readonly hullFill = el('hull-fill');
  private readonly shieldFill = el('shield-fill');
  private readonly hullText = el('hull-text');
  private readonly hullbar = el('hullbar');
  private readonly shieldbar = el('shieldbar');
  /** The Quor chord field's tag beside the Arcshell bar (M7-ALIEN-01): RECHARGE x3, RECHARGE ON HOLD, or the next node. */
  private readonly chordTag = el('chord-tag');
  private readonly heatbar = el('heatbar');
  private readonly heatIcon = el('heat-icon');
  private readonly heatFill = el('heat-fill');
  private readonly heatLabel = el('heat-label');
  private readonly cargo = el('cargo');
  private readonly speedbar = el('speedbar');
  private readonly speedFill = el('speed-fill');
  private speedShown = '';
  private readonly hitTimers: Record<'hull' | 'shield', number> = { hull: 0, shield: 0 };
  private readonly holdFill = el('hold-fill');
  private readonly holdCount = el('hold-count');
  private readonly cargoText = el('cargo-text');
  private readonly creditPop = el('credit-pop');
  private readonly objective = el<HTMLButtonElement>('objective');
  private readonly simTag = el<HTMLButtonElement>('sim-tag');
  private readonly simClock = el('sim-clock');
  private readonly objectiveIcon = el('objective-icon');
  private readonly objectiveText = el('objective-text');
  private readonly objectiveCount = el('objective-count');
  private readonly objectiveWay = el('objective-way');
  private readonly expedition = el('expedition');
  /** The elective run's box under the objective chip (M8-ENDGAME U2; drawn by src/ui/electives.ts `runBox`). */
  private readonly electiveBox = Object.assign(document.createElement('div'), { id: 'elective-run', hidden: true });
  private electiveKey = '';
  private electiveArmed = false;
  /** Broken conditions already said (W1: the HUD says so once). */
  private readonly electiveSaid = new Set<string>();
  private onAbandonElective: (() => void) | null = null;
  private readonly bossBar = el('boss-bar');
  private readonly bossIcon = el('boss-icon');
  private readonly bossName = el('boss-name');
  private readonly bossRing = el('boss-ring');
  private readonly bossPips = el('boss-pips');
  private readonly bossFill = el('boss-fill');
  private readonly bossInfo = el('boss-info');
  private readonly banners = el('banners');
  private readonly warning = el('target-warning');
  private readonly warningText = el('warning-text');
  private readonly shipAlert = el('ship-alert');
  private readonly alertIconEl = el('alert-icon');
  private readonly alertText = el('alert-text');
  private readonly outages = el('outages');
  private readonly combatAlertEl = el('combat-alert');
  private readonly combatEdge = el('combat-edge');
  private readonly combatTitle = el('combat-alert-title');
  private readonly combatLine = el('combat-alert-line');
  private readonly combatBack = el<HTMLButtonElement>('combat-alert-back');
  private combatTimer = 0;
  private readonly sectorName = el('sector-name');
  private readonly comms = el<HTMLButtonElement>('btn-comms');
  private readonly commsCount = el('comms-count');
  private readonly card = el('target-card');
  private readonly cardIcon = el('target-icon');
  private readonly cardName = el('target-name');
  private readonly cardBar = el('target-bar');
  private readonly cardFill = el('target-fill');
  /**
   * Each hit's size on the target chip (M7-COMBAT-OOMPH): the hull bar and a thin shield line drop at once and a pale
   * chip drains from where they stood a moment later (src/render/hit-feel.ts `stepChip`). Built here, not in the page.
   */
  private readonly cardChip = Object.assign(document.createElement('i'), { className: 'chip' });
  private readonly cardShieldBar = Object.assign(document.createElement('span'), { className: 'bar', id: 'target-shield-bar' });
  private readonly cardShieldChip = Object.assign(document.createElement('i'), { className: 'chip' });
  private readonly cardShieldFill = Object.assign(document.createElement('i'), { id: 'target-shield-fill' });
  private cardChips: { hull: ChipBar; shield: ChipBar } = { hull: NO_CHIP, shield: NO_CHIP };
  private readonly cardStatus = el('target-status');
  private readonly cardRange = el('target-range');
  private readonly targetDetail = el('target-detail');
  private readonly targetDefence = el('target-defence');
  private readonly cluster = el('action-cluster');
  private readonly scan = el<HTMLButtonElement>('btn-scan');
  private readonly scanWait = this.scan.querySelector<HTMLElement>('.wait')!;
  private readonly phase = el<HTMLButtonElement>('btn-phase');
  private readonly strafe = el<HTMLButtonElement>('btn-strafe');
  private readonly spells = [el<HTMLButtonElement>('btn-spell-1'), el<HTMLButtonElement>('btn-spell-2')] as const;
  private readonly missile = el<HTMLButtonElement>('btn-missile');
  /** GRAB / LET GO (M7-WORLDBREAKER-03), only on a hull with jaws, with a rock selected or held. */
  private readonly grip = el<HTMLButtonElement>('btn-grip');
  /** The target chip's jaws line (M7-WORLDBREAKER-03). */
  private readonly cardCradle = el('target-cradle');
  /** The target chip's falloff line (M7-COMBAT-POLISH): long-range band or out of range. */
  private readonly cardFalloff = el('target-falloff');
  /** The combat buttons answer their own pointers (M7-COMBAT-HANDSON, src/ui/press.ts): a second finger works. */
  private readonly press = new PressButtons();
  /** FIRE is held, not toggled (Hands-on on a touch screen); set by the app each frame. */
  private fireHold = false;
  /** The combat style flown (M7-COMBAT-STYLES): under `stick` FIRE is also the aim stick; set by the app each frame. */
  private fireStyle: CombatStyle = 'hold';
  /** B. Aim stick: the finger on FIRE, tracked by its pointer id (src/platform/input/aim-stick.ts). */
  private readonly aimStick = new AimStick();
  private gunnery: GunneryView | null = null;
  /** E. Charge and release: the charge shown on FIRE (a ring with its bright band) and on the heat bar; null: not flown. */
  private charge: ChargeView | null = null;
  private readonly acts: Readonly<Record<ActionSlotId, HTMLButtonElement>> = { main: el('btn-action'), second: el('btn-action2'), third: el('btn-action3') };
  private readonly toast = el('toast');
  private readonly toastIconEl = el('toast-icon');
  private readonly toastText = el('toast-text');
  private toastTimer = 0;
  private creditTimer = 0;
  private arriveTimer = 0;
  private cache = '';
  private lastCredits: number | null = null;
  private mirrored = false;
  private frame = 0;
  private boxCache: Rect[] = [];
  private boxesAt = -MEASURE_EVERY;
  /** The target chip: its place (candidate index), its size, and the HUD boxes it keeps off (re-measured every few frames). */
  private chipPlace = 0;
  private chipSize: { w: number; h: number } | null = null;
  private chipAvoid: { at: number; boxes: Rect[] } | null = null;
  /** The boss bar and its banners: at the top (home) or at the bottom when the boss is under them. */
  private bossLow = false;
  private bossAt = -MEASURE_EVERY;

  constructor(callbacks: HudCallbacks, reviewMode: boolean) {
    this.expedition.after(this.electiveBox);
    this.electiveBox.setAttribute('role', 'group');
    this.onAbandonElective = callbacks.onAbandonElective ?? null;
    this.cardBar.insertBefore(this.cardChip, this.cardFill);
    this.cardShieldBar.setAttribute('aria-hidden', 'true');
    this.cardShieldBar.append(this.cardShieldChip, this.cardShieldFill);
    this.cardBar.before(this.cardShieldBar);
    // The context buttons: a tap (down and up on it, by its own pointer), or a hold while hands-on FIRE is on it.
    for (const [slot, button] of Object.entries(this.acts) as [ActionSlotId, HTMLButtonElement][])
      this.press.bind(button, `act-${slot}`, () => (this.isFire(button) && this.fireStyle !== 'letgo' ? 'hold' : 'tap'), { tap: () => callbacks.onAction(slot), holdStart: () => callbacks.onFireHold(true), holdEnd: () => callbacks.onFireHold(false) });
    // B. Aim stick (M7-COMBAT-STYLES): the finger that lands on FIRE also drives the aim stick. The press router has
    // already captured its pointer, so its moves come here wherever it slides; other fingers never reach it.
    for (const button of Object.values(this.acts)) {
      button.addEventListener('pointerdown', (e) => {
        if (this.fireStyle === 'stick' && this.isFire(button)) this.aimStick.down(e.pointerId, e.clientX, e.clientY, e.timeStamp);
        this.drawStick(button);
      });
      button.addEventListener('pointermove', (e) => {
        this.aimStick.move(e.pointerId, e.clientX, e.clientY);
        this.drawStick(button);
      });
      button.addEventListener('pointerup', (e) => {
        this.aimStick.up(e.pointerId, e.timeStamp);
        this.drawStick(button);
      });
      const cancel = (e: PointerEvent): void => {
        this.aimStick.cancel(e.pointerId);
        this.drawStick(button);
      };
      button.addEventListener('pointercancel', cancel);
      button.addEventListener('lostpointercapture', cancel);
    }
    el('btn-pause').addEventListener('click', () => callbacks.onMenu());
    // Combat tech acts as the finger lands, whatever other fingers are doing.
    this.press.bind(this.scan, 'scan', () => 'press', { press: () => callbacks.onScan() });
    this.press.bind(this.phase, 'phase', () => 'press', { press: () => callbacks.onPhase() });
    this.press.bind(this.strafe, 'strafe', () => 'press', { press: () => callbacks.onStrafe() });
    this.press.bind(this.missile, 'missile', () => 'press', { press: () => callbacks.onMissile() });
    // GRAB acts as the finger lands; LET GO must be held (the app times it), so the press is a hold either way.
    this.press.bind(this.grip, 'grip', () => 'hold', { holdStart: () => callbacks.onGripHold(true), holdEnd: () => callbacks.onGripHold(false) });
    this.spells.forEach((b, i) => this.press.bind(b, `spell-${i + 1}`, () => 'press', { press: () => callbacks.onSpell(i + 1) }));
    this.comms.addEventListener('click', () => callbacks.onComms());
    this.objective.addEventListener('click', () => callbacks.onObjective());
    this.simTag.addEventListener('click', () => callbacks.onEndSim());
    el('btn-info').addEventListener('click', () => callbacks.onInfo());
    el('boss-info').addEventListener('click', () => callbacks.onInfo());
    this.combatBack.addEventListener('click', () => {
      this.hideCombatAlert();
      callbacks.onBackToFlight();
    });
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
    this.bossAt = -MEASURE_EVERY;
    this.chipSize = null;
    this.chipAvoid = null;
  }

  /** The visible HUD boxes in CSS pixels (cached; measured every few frames). */
  boxes(): readonly Rect[] {
    if (this.frame - this.boxesAt >= MEASURE_EVERY) {
      this.boxesAt = this.frame;
      this.boxCache = [];
      if (!this.hud.hidden)
        for (const id of BOX_IDS) {
          const r = rectOf(document.getElementById(id));
          if (r) this.boxCache.push(r);
          // The toast sits beside the action cluster while spell buttons widen it (flight-hud.css).
          if (r && id === 'action-cluster') this.cluster.parentElement?.style.setProperty('--cluster-w', `${Math.round(r.right - r.left)}px`);
        }
    }
    return this.boxCache;
  }

  setFlightVisible(visible: boolean): void {
    if (!visible && !this.hud.hidden) this.cancelPresses();
    this.hud.hidden = !visible;
  }

  /** Hands-on on a touch screen (M7-COMBAT-HANDSON): FIRE is held while a finger is on it. */
  setFireHold(on: boolean): void {
    if (on === this.fireHold) return;
    this.fireHold = on;
    for (const slot of Object.keys(this.acts)) this.press.release(`act-${slot}`);
    this.stopStick();
  }

  /** The combat style flown (M7-COMBAT-STYLES): what a finger on FIRE does. A change drops a drag in progress. */
  setFireStyle(style: CombatStyle): void {
    if (style === this.fireStyle) return;
    this.fireStyle = style;
    this.stopStick();
    this.stage.dataset['fireStyle'] = style;
  }

  /** B. Aim stick: where the finger on FIRE is (idle when none, or under another style). */
  get stick(): AimStickView {
    return this.aimStick.view;
  }

  /** B. Aim stick: quick taps on FIRE since the last call (each fires a short burst). */
  takeStickTaps(): number {
    return this.aimStick.takeTaps();
  }

  private stopStick(): void {
    this.aimStick.cancelAll();
    for (const b of Object.values(this.acts)) this.drawStick(b);
  }

  /** The aim stick's knob on FIRE: offset by the drag while aiming, gone otherwise. */
  private drawStick(button: HTMLButtonElement): void {
    const v = this.aimStick.view;
    const on = this.fireStyle === 'stick' && this.isFire(button) && v.phase !== 'idle';
    const phase = on ? v.phase : '';
    if ((button.dataset['stick'] ?? '') !== phase) button.dataset['stick'] = phase;
    let knob = button.querySelector<HTMLElement>('.stick-knob');
    if (on && knob === null) {
      knob = Object.assign(document.createElement('i'), { className: 'stick-knob' });
      knob.setAttribute('aria-hidden', 'true');
      button.append(knob);
    }
    if (knob === null) return;
    knob.hidden = !on;
    knob.style.setProperty('--sx', `${Math.round(v.dx)}px`);
    knob.style.setProperty('--sy', `${Math.round(v.dy)}px`);
  }

  /**
   * E. Charge and release (M7-COMBAT-STYLES): the charge on FIRE (a ring that fills, with the bright band near its end)
   * and the band on the heat bar (where the heat will be while a release fires a full volley). Null hides both. While
   * shown, the heat bar stays up even when cool, so the band is always where the eye expects it.
   */
  setCharge(view: ChargeView | null): void {
    this.charge = view;
    const bar = this.heatbar.querySelector<HTMLElement>('.bar')!;
    let band = bar.querySelector<HTMLElement>('.heat-band');
    if (view?.heatBand && band === null) {
      band = Object.assign(document.createElement('i'), { className: 'heat-band' });
      bar.append(band);
    }
    if (band !== null) {
      band.hidden = !view?.heatBand;
      if (view?.heatBand) {
        band.style.left = `${view.heatBand.from.toFixed(1)}%`;
        band.style.width = `${Math.max(1, view.heatBand.to - view.heatBand.from).toFixed(1)}%`;
      }
    }
    const state = view === null ? '' : view.inBand ? 'band' : view.held !== null ? 'charging' : 'ready';
    if ((this.heatbar.dataset['charge'] ?? '') !== state) this.heatbar.dataset['charge'] = state;
    if (view !== null) this.heatbar.hidden = false;
    for (const b of Object.values(this.acts)) this.drawCharge(b);
  }

  /** The charge ring on FIRE: the fill to the time held, the bright band from where a full volley starts. */
  private drawCharge(button: HTMLButtonElement): void {
    const v = this.charge;
    const on = v !== null && this.isFire(button);
    const state = !on ? '' : v.inBand ? 'band' : v.held !== null ? 'charging' : 'ready';
    if ((button.dataset['charge'] ?? '') !== state) button.dataset['charge'] = state;
    let ring = button.querySelector<HTMLElement>('.charge-ring');
    if (on && ring === null) {
      ring = Object.assign(document.createElement('i'), { className: 'charge-ring' });
      ring.setAttribute('aria-hidden', 'true');
      button.append(ring);
    }
    if (ring === null) return;
    ring.hidden = !on;
    if (!on) return;
    ring.style.setProperty('--charge', `${(v.progress * 100).toFixed(1)}%`);
    ring.style.setProperty('--band', `${(v.bandFrom * 100).toFixed(1)}%`);
  }

  /** Who is firing under Hands-on (main guns, turrets), shown on FIRE; null under All automatic. */
  setGunnery(view: GunneryView | null): void {
    this.gunnery = view;
  }

  /**
   * LET GO is being held (M7-WORLDBREAKER-03): its ring fills with the hold, 0..1 (null: not held, the ring empty). The
   * same ring the ability cooldowns use, so it reads the same under Reduce motion (it fills, it does not move).
   */
  setGripArming(progress: number | null): void {
    const p = progress === null ? '0.00' : Math.max(0, Math.min(1, progress)).toFixed(2);
    const ring = this.grip.querySelector<HTMLElement>('.ring')!;
    if (ring.style.getPropertyValue('--p') !== p) ring.style.setProperty('--p', p);
    const arming = String(progress !== null);
    if (this.grip.dataset['arming'] !== arming) this.grip.dataset['arming'] = arming;
  }

  /** The key the MISSILE binding has on a keyboard (its hint on the button). */
  setMissileKey(label: string): void {
    setText(this.missile.querySelector<HTMLElement>('.key')!, label);
  }

  /** Drop every finger on the HUD's buttons (a panel opened, the window lost focus): a held FIRE lets go. */
  cancelPresses(): void {
    this.press.cancelAll();
    this.stopStick();
  }

  /** A context button that is FIRE and held under Hands-on. */
  private isFire(b: HTMLButtonElement): boolean {
    return this.fireHold && !b.hidden && !b.disabled && (b.dataset['kind'] === 'attack' || b.dataset['kind'] === 'cease');
  }

  /**
   * The elective run's box (M8-ENDGAME U2): tier, name, objective, conditions kept or broken, and Abandon asked twice.
   * Redrawn only when it changes; a newly broken condition is also said once as a toast: its first sentence ("Pacifist
   * broken") as every toast's few words, the whole line in the toast's title and label, so a phone never cuts it short.
   */
  setElective(view: ElectiveHudView | null): void {
    if (view === null) this.electiveArmed = false;
    for (const b of view?.brokenLines ?? []) {
      if (this.electiveSaid.has(b.key)) continue;
      this.electiveSaid.add(b.key);
      this.showToast(b.text, 3200, undefined, 'warn');
    }
    const key = view === null ? '' : `${JSON.stringify(view)}|${this.electiveArmed}`;
    if (key === this.electiveKey) return;
    this.electiveKey = key;
    this.electiveBox.hidden = view === null;
    if (view === null) {
      this.electiveBox.replaceChildren();
      return;
    }
    this.electiveBox.setAttribute('aria-label', `${view.tierLabel}: ${view.name}`);
    const arm = (on: boolean): void => {
      this.electiveArmed = on;
      this.setElective(view);
    };
    this.electiveBox.replaceChildren(...runBox(view, this.electiveArmed, () => { arm(false); this.onAbandonElective?.(); }, arm));
    this.relayout();
  }

  /**
   * The battle sim's tag over the arena (M6-SIM-01): "SIM", the round's clock against its limit, and End. Null hides
   * it. The objective chip steps aside while it shows (the arena has no objective).
   */
  setSim(clock: string | null): void {
    const show = clock !== null;
    if (this.simTag.hidden === show) {
      this.simTag.hidden = !show;
      document.body.classList.toggle('sim', show);
      this.boxesAt = -MEASURE_EVERY;
    }
    if (show && this.simClock.textContent !== clock) this.simClock.textContent = clock;
  }

  /**
   * One toast at a time, in one place: an icon and a few words (the whole message is the toast's accessible name; the
   * saved message log keeps it, src/application/event-news.ts). `short` and `iconName` are the caller's own words and
   * icon; without them the first clause and a matching icon are used.
   */
  showToast(text: string, ms = 2200, short?: string, iconName?: HudIcon): void {
    const words = short ?? toastShort(text);
    setText(this.toastText, words);
    setIcon(this.toastIconEl, iconName ?? toastIcon(text));
    this.toast.dataset['full'] = text;
    this.toast.setAttribute('aria-label', text);
    this.toast.title = text;
    this.toast.hidden = false;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toast.hidden = true;
    }, Math.max(1600, Math.min(ms, 4000)));
  }

  /**
   * A fight has started (M6-COMBAT-03): the "UNDER ATTACK" banner with who started it, over everything (the menu sheets
   * included), and a coral frame round the screen's edge that pulses twice (once, steady, with Reduce motion or Screen
   * effects off; never a full-screen flash). `overSheet`: a sheet that does not pause the game covers the flight HUD, so
   * the banner offers "Back to flight". Once per engagement: the caller decides when (src/application/combat-clarity.ts).
   */
  combatAlert(alert: CombatAlert, overSheet: boolean): void {
    setText(this.combatTitle, alert.title);
    setText(this.combatLine, alert.line);
    this.combatAlertEl.classList.toggle('boss', alert.boss);
    this.combatAlertEl.setAttribute('aria-label', `${alert.title}: ${alert.line}`);
    this.combatBack.hidden = !overSheet;
    for (const node of [this.combatAlertEl, this.combatEdge]) {
      node.classList.remove('show');
      node.hidden = false;
      void node.offsetWidth;
      node.classList.add('show');
    }
    window.clearTimeout(this.combatTimer);
    this.combatTimer = window.setTimeout(() => this.hideCombatAlert(), overSheet ? COMBAT_ALERT_OVER_SHEET_MS : COMBAT_ALERT_MS);
  }

  hideCombatAlert(): void {
    window.clearTimeout(this.combatTimer);
    this.combatAlertEl.hidden = true;
    this.combatEdge.hidden = true;
  }

  /** A toast is on screen (M7-WORLD-02: a radio caption waits for it). */
  get toastShown(): boolean {
    return !this.toast.hidden;
  }

  get combatAlertShown(): boolean {
    return !this.combatAlertEl.hidden;
  }

  /** The sector's name, shown on arrival and fading after a few seconds. */
  arrive(name: string, system: string | null = null): void {
    this.sectorName.replaceChildren(document.createTextNode(name.toUpperCase()), ...(system ? [Object.assign(document.createElement('small'), { textContent: system.toUpperCase() })] : []));
    this.sectorName.classList.remove('fade');
    this.sectorName.hidden = false;
    void this.sectorName.offsetWidth;
    this.sectorName.classList.add('fade');
    window.clearTimeout(this.arriveTimer);
    this.arriveTimer = window.setTimeout(() => {
      this.sectorName.hidden = true;
    }, ARRIVE_MS);
    this.boxesAt = -MEASURE_EVERY;
  }

  private creditsChanged(delta: number): void {
    const sign = delta > 0 ? '+' : '−';
    setText(this.creditPop, `${sign}${Math.abs(delta).toLocaleString('en-US')} Cr`);
    this.creditPop.classList.toggle('down', delta < 0);
    this.creditPop.classList.remove('show');
    this.creditPop.hidden = false;
    void this.creditPop.offsetWidth;
    this.creditPop.classList.add('show');
    window.clearTimeout(this.creditTimer);
    this.creditTimer = window.setTimeout(() => {
      this.creditPop.hidden = true;
    }, CREDIT_MS);
  }

  /**
   * The speed gauge (M6-FEEL-01): speed against the ship's top speed, kept apart from `update`'s change check so
   * the rest of the HUD is not redrawn every frame while the ship speeds up. Touches the DOM only on a whole-percent change.
   */
  setSpeed(gauge: SpeedGauge): void {
    const key = gauge.hidden ? 'hidden' : `${gauge.percent}|${gauge.fast}`;
    if (key === this.speedShown) return;
    const was = this.speedShown;
    this.speedShown = key;
    this.speedbar.hidden = gauge.hidden;
    if (gauge.hidden) return;
    this.speedFill.style.width = `${gauge.percent}%`;
    this.speedbar.classList.toggle('fast', gauge.fast);
    if (was === 'hidden' || was === '') this.boxesAt = -MEASURE_EVERY;
  }

  /** A hit on your ship (M6-FEEL-01): the shield or hull bar rings for a moment (render-side feedback, rate-limited by the caller). */
  hit(kind: 'hull' | 'shield'): void {
    const row = kind === 'hull' ? this.hullbar : this.shieldbar;
    row.classList.remove('hit');
    void row.offsetWidth;
    row.classList.add('hit');
    window.clearTimeout(this.hitTimers[kind]);
    this.hitTimers[kind] = window.setTimeout(() => row.classList.remove('hit'), HIT_RING_MS);
  }

  /** Called once per rendered frame; touches the DOM only when something changed. */
  update(view: HudView, chip: ObjectiveChip | null, target: TargetView | null, boss: BossBarView | null, stick: StickView, braking: boolean, targetOnScreen: Circle | null = null, bossOnScreen: Circle | null = null): void {
    this.frame++;
    this.stickBase.hidden = !stick.active;
    if (stick.active) {
      this.stickBase.style.left = `${stick.originX}px`;
      this.stickBase.style.top = `${stick.originY}px`;
      this.stickKnob.style.transform = `translate(${stick.knobX - stick.originX}px, ${stick.knobY - stick.originY}px)`;
    }
    this.brake.classList.toggle('active', braking);
    const bossTargeted = boss !== null && boss.targeted;
    const key = JSON.stringify([view, chip, target, boss, this.mirrored]);
    if (key !== this.cache) {
      this.cache = key;
      this.render(view, chip, target, boss);
    }
    this.placeBoss(boss, bossOnScreen);
    this.placeChip(bossTargeted ? null : target, targetOnScreen);
  }

  private render(view: HudView, chip: ObjectiveChip | null, target: TargetView | null, boss: BossBarView | null): void {
    // ---- Vitals: hull and shield bars, heat while there is any, the hold (its count only once it is 80% full).
    const v = vitalsView(view);
    this.hullFill.style.width = `${Math.round(v.hullShare * 100)}%`;
    this.shieldFill.style.width = `${Math.round(v.shieldShare * 100)}%`;
    // The ward's prism pixel sits on its leading edge; an empty ward has none (Magitech R3).
    this.shieldbar.classList.toggle('empty', Math.round(v.shieldShare * 100) === 0);
    this.hullbar.classList.toggle('low', v.hullLow);
    setText(this.hullText, `${view.shipName}: hull ${view.hull}/${view.hullMax}${v.hullLow ? ' LOW' : ''} · arcshell ${view.shield}/${view.shieldMax}${view.chord?.kind === 'node' ? ` · ${view.chord.text}` : ''}`);
    this.chordTag.hidden = view.chord === null;
    this.chordTag.dataset['kind'] = view.chord?.kind ?? '';
    setText(this.chordTag, view.chord?.text ?? '');
    this.heatbar.hidden = this.charge === null && view.heat.percent <= 0 && view.heat.level === 'cool';
    this.heatbar.dataset['level'] = view.heat.level;
    this.heatFill.style.width = `${view.heat.percent}%`;
    setIcon(this.heatIcon, heatIcon(view.heat.level));
    setText(this.heatLabel, view.heat.label);
    this.holdFill.style.width = `${Math.round(v.holdShare * 100)}%`;
    setText(this.holdCount, v.holdCount ?? '');
    this.cargo.classList.toggle('full', v.holdFull);
    this.cargo.classList.toggle('nearly', v.holdCount !== null);
    setText(this.cargoText, `Cargo ${view.cargoUsed}/${view.cargoCapacity}${v.holdFull ? ' FULL' : ''}`);
    document.body.dataset['hull'] = String(view.hull);
    document.body.dataset['cargo'] = String(view.cargoUsed);
    document.body.dataset['credits'] = String(view.credits);
    // ---- Credits: only when they change.
    if (this.lastCredits !== null && view.credits !== this.lastCredits) this.creditsChanged(view.credits - this.lastCredits);
    this.lastCredits = view.credits;

    // ---- Objective chip (the boss bar takes its place in a boss fight).
    const full = chip ? withControlSide(chip.full, this.mirrored) : '';
    this.objective.hidden = chip === null || boss !== null;
    this.objective.dataset['text'] = full;
    if (chip) {
      setIcon(this.objectiveIcon, chip.icon);
      setText(this.objectiveText, chip.text);
      setText(this.objectiveCount, chip.count ?? '');
      setText(this.objectiveWay, chip.way ? `${chip.way.arrow} ${distanceText(chip.way.distance)}` : '');
      this.objective.setAttribute('aria-label', `Objective: ${full}${chip.way ? `, ${chip.way.distance} away` : ''}. Opens the journal.`);
      this.objective.title = full;
    }
    this.expedition.hidden = view.expedition === null || boss !== null;
    setText(this.expedition, view.expedition ?? '');
    this.expedition.title = view.expedition ?? '';

    // ---- Comms: a lit icon while transmissions wait (the chirp is the sound; the button is the visible cue).
    this.comms.hidden = view.comms === null;
    if (view.comms) {
      setText(this.commsCount, view.comms.count > 1 ? String(view.comms.count) : '');
      this.comms.setAttribute('aria-label', `Incoming transmission from ${view.comms.from}${view.comms.count > 1 ? `, ${view.comms.count} waiting` : ''}`);
      this.comms.title = view.comms.from;
    }

    // ---- Boss bar, and its banner: the telegraph's few words (flashing) or its phase mechanic (steady).
    this.bossBar.hidden = boss === null;
    if (boss) {
      setIcon(this.bossIcon, 'attack');
      setText(this.bossName, boss.name);
      this.bossBar.dataset['label'] = `${boss.name} · ${boss.title}`;
      this.bossBar.setAttribute('aria-label', `${boss.name}, ${boss.title}: phase ${boss.phase} of ${boss.phases}, ${boss.phaseName}; hull ${boss.hull} of ${boss.hullMax}`);
      this.bossFill.style.width = `${Math.round((boss.hull * 100) / Math.max(1, boss.hullMax))}%`;
      this.bossRing.hidden = !boss.ringing;
      this.bossInfo.hidden = !boss.targeted;
      if (this.bossPips.childElementCount !== boss.phases || this.bossPips.dataset['on'] !== String(boss.phase)) {
        this.bossPips.replaceChildren(...Array.from({ length: boss.phases }, (_, i) => Object.assign(document.createElement('i'), { className: i < boss.phase ? 'on' : '' })));
        this.bossPips.dataset['on'] = String(boss.phase);
      }
    }
    const banner = boss?.banner ?? boss?.noteShort ?? null;
    const bannerFull = boss?.warning ?? boss?.note ?? null;
    this.warning.hidden = banner === null;
    this.warning.classList.toggle('blink', boss?.banner != null);
    this.warning.classList.toggle('note', boss?.banner == null);
    setText(this.warningText, banner ?? '');
    this.warning.dataset['full'] = bannerFull ?? '';
    this.warning.setAttribute('aria-label', bannerFull ?? '');
    // Your own ship's alerts (a subsystem down, missiles, spores, a band): the same banner place, under the boss's.
    this.shipAlert.hidden = view.alert === null;
    if (view.alert) {
      setText(this.alertText, view.alert);
      setIcon(this.alertIconEl, alertIcon(view.alert));
      this.shipAlert.setAttribute('aria-label', view.alert);
    }
    // Your knocked-out systems (M6-COMBAT-03): an icon, the countdown, a bar running down, and why.
    this.outages.hidden = view.outages.length === 0;
    const outageKey = view.outages.map((o) => `${o.system}:${o.seconds}:${Math.round(o.left * 20)}`).join('|');
    if (this.outages.dataset['key'] !== outageKey) {
      this.outages.dataset['key'] = outageKey;
      this.outages.replaceChildren(
        ...view.outages.map((o) => {
          const row = document.createElement('div');
          row.className = 'outage';
          row.dataset['system'] = o.system;
          const bar = Object.assign(document.createElement('span'), { className: 'bar' });
          const fill = document.createElement('i');
          fill.style.width = `${Math.round(o.left * 100)}%`;
          bar.append(fill);
          bar.setAttribute('aria-hidden', 'true');
          row.append(icon(o.icon, 24), Object.assign(document.createElement('b'), { textContent: o.label }), bar, Object.assign(document.createElement('small'), { textContent: o.reason }));
          row.setAttribute('aria-label', `${o.label}. ${o.reason}`);
          return row;
        }),
      );
    }

    // ---- Scan pulse, phase screen.
    const bar = actionBar(target, view.cradle?.crush ?? null);
    const targetScan = [bar.primary, ...bar.extras].some((s) => s?.action.kind === 'deep-scan');
    this.scan.hidden = targetScan;
    this.scan.disabled = !view.scan.ready;
    this.scan.dataset['label'] = view.scan.label;
    setText(this.scanWait, view.scan.ready ? '' : view.scan.label.replace(/^\D+/, '').replace(/s$/, ''));
    this.scan.setAttribute('aria-label', view.scan.ready ? 'Active scan pulse' : `Scanner recharging: ${view.scan.label}`);
    this.phase.hidden = view.phase === null;
    if (view.phase) {
      this.ring(this.phase, view.phase.charged);
      this.phase.dataset['label'] = view.phase.label;
      this.phase.disabled = !view.phase.enabled;
      this.phase.title = view.phase.reason;
      this.phase.setAttribute('aria-label', view.phase.enabled ? `Phase screen: ${view.phase.reason}` : `${view.phase.label}: ${view.phase.reason}`);
    }
    // STRAFE (M6-COMBAT-04): only on a hull with side thrusters, only in a fight; greyed with its countdown.
    this.strafe.hidden = view.strafe === null;
    if (view.strafe) {
      this.ring(this.strafe, view.strafe.charged);
      this.strafe.dataset['label'] = view.strafe.label;
      this.strafe.disabled = !view.strafe.enabled;
      this.strafe.title = view.strafe.reason;
      this.strafe.setAttribute('aria-label', view.strafe.enabled ? `Strafe: ${view.strafe.reason}` : `${view.strafe.label}: ${view.strafe.reason}`);
    }
    // The persistent-controls budget (M7-SIGILS-01): in a fight with spells, kit buttons past six controls give way.
    this.renderMissile(view);
    this.renderGrip(view);
    for (const k of view.kitHidden) (k === 'phase' ? this.phase : k === 'strafe' ? this.strafe : k === 'missile' ? this.missile : this.scan).hidden = true;
    this.renderSpells(view);

    // ---- Context button and the icon buttons beside it.
    const shown = new Set<ActionSlotId>();
    if (bar.primary) {
      this.renderAct(bar.primary, true, 10);
      shown.add(bar.primary.slot);
    }
    // Your guns' state on the big button (M6-COMBAT-03): lit while they fire, with how many bear.
    const fireButton = bar.primary !== null && (bar.primary.action.kind === 'cease' || bar.primary.action.kind === 'attack') ? this.acts[bar.primary.slot] : null;
    for (const b of Object.values(this.acts)) if (b !== fireButton) {
      delete b.dataset['fire'];
      delete b.dataset['look'];
    }
    // A held FIRE whose button became something else (the target died, a prize to board) lets go.
    for (const [slot, b] of Object.entries(this.acts) as [ActionSlotId, HTMLButtonElement][])
      if (b !== fireButton || b.hidden) {
        this.press.release(`act-${slot}`);
        if (b.dataset['stick']) this.stopStick();
      }
    if (fireButton) {
      // Hands-on (M7-COMBAT-HANDSON): who is firing, on the button: your main guns while you hold, the turrets after.
      const g = this.gunnery;
      fireButton.dataset['turrets'] = g?.turrets ?? '';
      fireButton.dataset['main'] = g === null ? '' : g.main > 0 ? 'firing' : 'idle';
      let turret = fireButton.querySelector<HTMLElement>('.turrets');
      if (g !== null && g.turrets !== 'none' && turret === null) {
        turret = Object.assign(document.createElement('i'), { className: 'turrets' });
        turret.setAttribute('aria-hidden', 'true');
        fireButton.append(turret);
      }
      if (turret) turret.hidden = g === null || g.turrets === 'none';
      fireButton.dataset['fire'] = view.fire?.mode ?? '';
      // M6-COMBAT-03b: big, red and glowing when FIRE is offered at a hostile; lit while firing; dimmed when blocked.
      fireButton.dataset['look'] = fireLook(bar.primary, target?.hostile === true, view.fire) ?? '';
      let badge = fireButton.querySelector<HTMLElement>('.guns');
      const count = this.gunnery !== null ? (this.gunnery.main > 0 && this.gunnery.mainTotal > 1 ? `${this.gunnery.main}/${this.gunnery.mainTotal}` : '') : view.fire !== null && view.fire.mode === 'firing' && view.fire.total > 1 ? `${view.fire.bearing}/${view.fire.total}` : '';
      if (count !== '' && badge === null) {
        badge = Object.assign(document.createElement('b'), { className: 'guns' });
        badge.setAttribute('aria-hidden', 'true');
        fireButton.append(badge);
      }
      if (badge) {
        badge.hidden = count === '';
        setText(badge, count);
      }
    }
    bar.extras.forEach((s, i) => {
      this.renderAct(s, false, 6 - i);
      shown.add(s.slot);
    });
    for (const [slot, button] of Object.entries(this.acts) as [ActionSlotId, HTMLButtonElement][]) if (!shown.has(slot)) button.hidden = true;
    this.cluster.dataset['primary'] = bar.primary?.slot ?? '';

    // ---- Target chip (not for a boss: the boss bar is its chip).
    const bossTargeted = boss !== null && boss.targeted;
    const was = this.card.dataset['target'] ?? '';
    this.card.hidden = target === null || bossTargeted;
    this.card.dataset['target'] = target?.id ?? '';
    if (was !== (target?.id ?? '')) {
      this.chipSize = null;
      this.cardChips = { hull: NO_CHIP, shield: NO_CHIP };
    }
    if (target) {
      setIcon(this.cardIcon, KIND_ICON[target.kind]);
      setText(this.cardName, target.name);
      this.card.classList.toggle('hostile', target.hostile === true);
      this.card.classList.toggle('ally', target.ally === true);
      this.cardBar.hidden = target.bars === undefined;
      this.cardShieldBar.hidden = target.bars === undefined || target.bars.shieldMax <= 0;
      if (target.bars) {
        const now = performance.now();
        const still = document.body.classList.contains('reduce-motion');
        this.cardChips.hull = stepChip(this.cardChips.hull, target.bars.hull / Math.max(1, target.bars.hullMax), now, still);
        chipBar(this.cardFill, this.cardChip, this.cardChips.hull);
        if (target.bars.shieldMax > 0) {
          this.cardChips.shield = stepChip(this.cardChips.shield, target.bars.shield / target.bars.shieldMax, now, still);
          chipBar(this.cardShieldFill, this.cardShieldChip, this.cardChips.shield);
        }
      }
      const statusKey = target.status.join(',');
      if (this.cardStatus.dataset['key'] !== statusKey) {
        this.cardStatus.dataset['key'] = statusKey;
        this.cardStatus.replaceChildren(...target.status.map((s) => Object.assign(icon(STATUS_ICON[s]), { title: STATUS_WORDS[s] })));
        this.chipSize = null;
      }
      this.cardStatus.hidden = target.status.length === 0;
      // The hint line ("Fly closer · 340") is shown in the info panel only (M5-HUD-02, the owner's answer); the chip
      // keeps it as screen-reader text and `data-hint`, so its text and accessible name still say it.
      const hint = chipHint(target, bar.primary);
      setText(this.cardRange, hint ?? '');
      this.card.dataset['hint'] = hint ?? '';
      this.card.setAttribute('aria-label', `${target.name}: ${target.detail}${target.status.length > 0 ? `. ${target.status.map((s) => STATUS_WORDS[s]).join(', ')}` : ''}${hint ? `. ${hint}` : ''}${target.falloff && !(target.falloff.band === 'beyond' && hint?.startsWith('Out of range')) ? `. ${target.falloff.line}` : ''}`);
      // Whether this rock fits the jaws (M7-WORLDBREAKER-03): one short line, only on a hull with jaws. At a port in
      // reach the same line names the berth it clears you for (M7-STATION-PILOT).
      const line = target.cradle ?? target.berthLine;
      if ((this.cardCradle.textContent ?? '') !== (line ?? '')) this.chipSize = null;
      this.cardCradle.hidden = line === undefined;
      setText(this.cardCradle, line ?? '');
      // Damage falloff (M7-COMBAT-POLISH, src/application/falloff-views.ts): in the long-range band or past every reach.
      const falloff = target.falloff;
      if ((this.cardFalloff.textContent ?? '') !== (falloff?.line ?? '') || this.cardFalloff.hidden !== (falloff === undefined)) this.chipSize = null;
      this.cardFalloff.hidden = falloff === undefined;
      if (falloff === undefined) delete this.cardFalloff.dataset['band'];
      else this.cardFalloff.dataset['band'] = falloff.band;
      setText(this.cardFalloff, falloff?.line ?? '');
      // The facts the info panel and the QA script read (kept current while the panel is closed).
      setText(this.targetDetail, target.detail);
      setText(this.targetDefence, target.defence ?? '');
    }
    this.boxesAt = Math.min(this.boxesAt, this.frame - MEASURE_EVERY + 2);
  }

  /**
   * The spell buttons (M7-SIGILS-01): the sigil's icon, its Shield cost, its key on a keyboard, the seconds left and a
   * ring filling while it recharges. A button that cannot cast is greyed (aria-disabled, not disabled, so a tap still
   * reaches the command and its refusal is shown as a toast); its reason is its tooltip and accessible name.
   */
  private renderSpells(view: HudView): void {
    this.cluster.dataset['spells'] = String(view.spells.length);
    this.spells.forEach((b, i) => {
      const s = view.spells[i];
      b.hidden = s === undefined;
      if (s === undefined) return;
      setIcon(b.querySelector<HTMLElement>('.ico')!, s.icon, 24);
      setText(b.querySelector<HTMLElement>('.cost')!, String(s.cost));
      setText(b.querySelector<HTMLElement>('.key')!, s.key);
      setText(b.querySelector<HTMLElement>('.wait')!, s.wait > 0 ? String(s.wait) : '');
      const ring = b.querySelector<HTMLElement>('.ring')!;
      ring.hidden = s.charged >= 1;
      ring.style.setProperty('--p', s.charged.toFixed(2));
      b.dataset['blocked'] = s.blockedBy ?? '';
      b.dataset['label'] = s.name;
      b.title = `${s.name} (${s.key}): ${s.reason}`;
      b.setAttribute('aria-disabled', String(!s.enabled));
      b.setAttribute('aria-label', `${s.name}: ${s.reason}`);
    });
  }

  /** A cooldown ring round an ability button (M7-COMBAT-HANDSON): hidden when ready, else filling as it recharges. */
  private ring(b: HTMLElement, charged: number): void {
    const ring = b.querySelector<HTMLElement>('.ring');
    if (ring === null) return;
    ring.hidden = charged >= 1;
    ring.style.setProperty('--p', charged.toFixed(2));
  }

  /**
   * MISSILE (M7-COMBAT-HANDSON): the missiles left in every rack (top left), its key on a keyboard, the seconds to the
   * next reload and its ring. A rack that cannot launch is greyed (aria-disabled, so a press still reaches the command
   * and its refusal shows as a toast); an empty magazine reds the count.
   */
  private renderMissile(view: HudView): void {
    const m = view.missile;
    this.missile.hidden = m === null;
    if (m === null) return;
    setText(this.missile.querySelector<HTMLElement>('.count')!, String(m.left));
    setText(this.missile.querySelector<HTMLElement>('.wait')!, m.blockedBy === 'reloading' && m.wait > 0 ? String(m.wait) : '');
    this.ring(this.missile, m.left === 0 ? 1 : m.charged);
    this.missile.dataset['blocked'] = m.blockedBy ?? '';
    this.missile.dataset['label'] = 'Missile';
    this.missile.title = `Missile: ${m.reason}`;
    this.missile.setAttribute('aria-disabled', String(!m.enabled));
    this.missile.setAttribute('aria-label', `Missile: ${m.reason}`);
  }

  /**
   * GRAB / LET GO (M7-WORLDBREAKER-03): its icon and word, G on a keyboard. GRAB that cannot close is greyed with
   * aria-disabled (not disabled), so a press still reaches the command and the toast says why; its reason is the
   * tooltip and accessible name. LET GO's ring fills while it is held (`setGripArming`).
   */
  private renderGrip(view: HudView): void {
    const g = view.cradle?.grip ?? null;
    const was = this.grip.hidden;
    this.grip.hidden = g === null;
    if (was !== this.grip.hidden) this.boxesAt = -MEASURE_EVERY;
    if (g === null) {
      this.press.release('grip');
      return;
    }
    if (this.grip.dataset['kind'] !== g.kind) {
      // The button changed under the finger (GRAB closed the jaws): that press ends; LET GO needs a new one.
      this.press.release('grip');
      this.grip.dataset['kind'] = g.kind;
    }
    setText(this.grip.querySelector<HTMLElement>('.word')!, g.label);
    this.grip.dataset['label'] = g.label;
    this.grip.dataset['blocked'] = g.blocker ?? '';
    this.grip.title = `${g.label} (G): ${g.reason}`;
    this.grip.setAttribute('aria-disabled', String(!g.enabled));
    this.grip.setAttribute('aria-label', `${g.label}: ${g.reason}`);
  }

  private renderAct(slot: ActionSlot, big: boolean, order: number): void {
    const b = this.acts[slot.slot];
    const a = slot.action;
    b.hidden = false;
    b.className = big ? 'act ctx' : 'act iconbtn';
    b.style.order = String(order);
    b.dataset['kind'] = a.kind;
    b.dataset['label'] = a.label;
    b.disabled = !a.enabled;
    b.title = big ? a.reason : `${a.label}: ${a.reason}`;
    b.setAttribute('aria-label', a.enabled ? `${a.label}: ${a.reason}` : `${a.label} unavailable: ${a.reason}`);
    const key = `${big}|${slot.icon}|${slot.word}|${slot.fresh}|${a.progress === undefined ? '' : Math.round(a.progress * 100)}`;
    if (b.dataset['key'] === key) return;
    b.dataset['key'] = key;
    const parts: Node[] = [];
    if (a.progress !== undefined) {
      const ring = document.createElement('span');
      ring.className = 'ring';
      ring.style.setProperty('--p', String(a.progress));
      parts.push(ring);
    }
    parts.push(icon(slot.icon, 24));
    // The big button says its one word; the small ones are icon only (M5-HUD-02, the owner's answer): their full label
    // is the accessible name, the tooltip and `data-label`.
    if (big) parts.push(Object.assign(document.createElement('span'), { className: 'word', textContent: slot.word }));
    if (slot.fresh) parts.push(Object.assign(document.createElement('span'), { className: 'dot' }));
    b.replaceChildren(...parts);
  }

  /** The boss bar and its banners go to the bottom while the boss is under them at the top (and back). */
  private placeBoss(boss: BossBarView | null, at: Circle | null): void {
    if (boss === null || at === null) {
      if (this.bossLow) this.setBossLow(false);
      this.hud.classList.remove('boss-over');
      return;
    }
    if (this.frame === this.bossAt) return;
    this.bossAt = this.frame;
    const group = [rectOf(this.bossBar), rectOf(this.banners)].filter((r): r is Rect => r !== null);
    if (group.length === 0) return;
    // The group as it stands, and the same box at the other end of the screen (the CSS puts it there).
    const now: Rect = { left: Math.min(...group.map((r) => r.left)), top: Math.min(...group.map((r) => r.top)), right: Math.max(...group.map((r) => r.right)), bottom: Math.max(...group.map((r) => r.bottom)) };
    const h = now.bottom - now.top;
    const topAt = 8;
    const lowAt = window.innerHeight - BOSS_LOW_GAP - h;
    const top: Rect = { ...now, top: topAt, bottom: topAt + h };
    const low: Rect = { ...now, top: lowAt, bottom: lowAt + h };
    const pick = placeTargetCard([top, low], at, this.bossLow ? 1 : 0);
    if ((pick.index === 1) !== this.bossLow) this.setBossLow(pick.index === 1);
    // Over the boss wherever it goes (a boss filling the screen): see-through, never in the way of a tap.
    this.hud.classList.toggle('boss-over', pick.compact);
  }

  private setBossLow(low: boolean): void {
    this.bossLow = low;
    this.hud.classList.toggle('boss-low', low);
    this.boxesAt = -MEASURE_EVERY;
    this.chipAvoid = null;
  }

  /** The target chip sits beside its target, clear of it and of the other HUD boxes (src/ui/hud-layout.ts). */
  private placeChip(target: TargetView | null, circle: Circle | null): void {
    if (target === null || circle === null || this.card.hidden) return;
    // A target that fills much of the screen (Dock Nine as a port, M7-STATION-PILOT) has no "beside" in view: the chip
    // sits over its art, still clear of the HUD boxes, instead of being pushed onto them.
    const at = circle.r > Math.min(window.innerWidth, window.innerHeight) * 0.3 ? { ...circle, r: 0 } : circle;
    if (this.chipSize === null) {
      const b = this.card.getBoundingClientRect();
      if (b.width <= 0) return;
      this.chipSize = { w: Math.ceil(b.width), h: Math.ceil(b.height) };
    }
    if (this.chipAvoid === null || this.frame - this.chipAvoid.at >= MEASURE_EVERY) {
      this.chipAvoid = { at: this.frame, boxes: CHIP_AVOID.map((id) => rectOf(document.getElementById(id))).filter((r): r is Rect => r !== null) };
    }
    const pad = 8;
    const screen: Rect = { left: pad, top: pad, right: window.innerWidth - pad, bottom: window.innerHeight - pad };
    // A target off the screen: the chip waits at the edge on its side (its edge marker shows the way), or, when the
    // HUD's corner boxes fill that edge, a little way in from it towards the middle.
    const inset = 36;
    const off = at.x < screen.left + inset || at.x > screen.right - inset || at.y < screen.top + inset || at.y > screen.bottom - inset;
    const edge = off ? { x: Math.max(screen.left + inset, Math.min(screen.right - inset, at.x)), y: Math.max(screen.top + inset, Math.min(screen.bottom - inset, at.y)), r: 0 } : at;
    const inward = { x: edge.x + (window.innerWidth / 2 - edge.x) * 0.4, y: edge.y + (window.innerHeight / 2 - edge.y) * 0.4, r: 0 };
    const candidates = [...chipCandidates(edge, this.chipSize.w, this.chipSize.h, screen), ...(off ? chipCandidates(inward, this.chipSize.w, this.chipSize.h, screen) : [])];
    // Mirrored, the action buttons are on the left: the chip prefers the left of its target, away from the thumb.
    const order = candidates.map((_, i) => (this.mirrored && i % 4 < 2 ? i ^ 1 : i));
    const ordered = order.map((i) => candidates[i]!);
    const pick = placeChip(ordered, at, this.chipAvoid.boxes, order.indexOf(this.chipPlace));
    const place = order[pick.index]!;
    const r = candidates[place]!;
    this.chipPlace = place;
    this.card.style.left = `${r.left}px`;
    this.card.style.top = `${r.top}px`;
    this.card.dataset['place'] = pick.covered ? 'covered' : String(place);
  }

  showFatal(message: string): void {
    const fatal = el('fatal');
    fatal.textContent = message;
    fatal.hidden = false;
  }
}

/** A bar's fill and its chip (M7-COMBAT-OOMPH): the fill to the value, the chip from there up to where it stood. */
function chipBar(fill: HTMLElement, chip: HTMLElement, bar: ChipBar): void {
  const v = Math.round(bar.value * 100);
  const c = Math.max(v, Math.round(bar.chip * 100));
  const width = `${v}%`;
  if (fill.style.width !== width) fill.style.width = width;
  const left = `${v}%`;
  const span = `${c - v}%`;
  if (chip.style.left !== left) chip.style.left = left;
  if (chip.style.width !== span) chip.style.width = span;
}
