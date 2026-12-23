import type { Content, ObjectiveDef, TutorialStepDef } from '../domain/content-types.ts';
import { nextObjective, objectiveStatus } from '../domain/missions.ts';
import { RUN_LOCK_FULL } from '../domain/scenarios.ts';
import { cargoUsed, type GameState } from '../domain/state.ts';
import { shipStats } from '../domain/stats.ts';
import { vaultsIn } from '../domain/vaults.ts';
import { missionMarkers } from './navigation.ts';
import type { ContextAction, HudView, TargetKind, TargetStatus, TargetView } from './selectors.ts';

/**
 * The flight HUD's views (M5-HUD-01, the owner's icon-first redesign): which icon and which few words each part of the
 * HUD shows. Read-only and pure, from the same views and domain rules the old worded HUD used (selectHud,
 * selectTarget, missionObjective, scenarioLine); nothing here decides a game rule. Re-exported by selectors.ts.
 */

/** Every HUD icon (compiled atlas sprites `icon.hud.<name>.16|24`, art/recipes/icons). */
export const HUD_ICONS = ['hull', 'shield', 'heat', 'cargo', 'credits', 'scan', 'mine', 'attack', 'dock', 'talk', 'brake', 'objective', 'pause', 'info', 'close', 'gate', 'salvage', 'board', 'lure', 'power', 'tow', 'warn', 'lock', 'rest', 'roused', 'flee', 'disabled', 'ring', 'creature',
  // The menu system (M5-UI-02): navigation and content icons.
  'journal', 'map', 'ship', 'fleet', 'claims', 'codex', 'settings', 'crew', 'market', 'workshop', 'hangar', 'jobs', 'expedition', 'people', 'undock', 'back', 'lesson', 'comms', 'person', 'station', 'wreck', 'rock', 'building', 'drone', 'yard', 'storage', 'faction', 'language', 'sound', 'textsize', 'mirror', 'motion', 'save', 'protect',
  // The speed gauge (M6-FEEL-01).
  'speed',
  // Magitech R3 (ADR 0003): the ward bar's hexagon (it is the shield bar, same rule) and the ringing crystal on the heat bar.
  'ward', 'crystal',
  // The station terminal's hand controls (M7-PHYS-03-STAMP): the rubber stamp, the Undock lever's housing and its handle.
  'stamp', 'lever', 'lever-handle'] as const;
export type HudIcon = (typeof HUD_ICONS)[number];

// ---------- Objective chip ----------

export interface ObjectiveChip {
  readonly icon: HudIcon;
  /** A few words ("Scan creatures"). */
  readonly text: string;
  /** Progress, when it counts ("0/3", "240/600 Cr"), else null. */
  readonly count: string | null;
  /** The whole objective as the journal says it (the HUD's old strip text): for the journal, screen readers and QA. */
  readonly full: string;
  /** Which way and how far, when the objective has a place in this sector. */
  readonly way: { readonly arrow: string; readonly distance: number } | null;
}

const ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'] as const;

/** The way from the ship to a point as one of eight arrows (screen directions: y grows downward) and the distance. */
export function wayTo(state: GameState, x: number, y: number): { readonly arrow: string; readonly distance: number } {
  const dx = x - state.ship.x;
  const dy = y - state.ship.y;
  const sector = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  return { arrow: ARROWS[((sector % 8) + 8) % 8]!, distance: Math.round(Math.hypot(dx, dy)) };
}

/** A distance for the chip: "340", "1.2k". */
export function distanceText(d: number): string {
  return d < 1000 ? String(Math.max(0, Math.round(d))) : `${(Math.round(d / 100) / 10).toLocaleString('en-US', { maximumFractionDigits: 1 })}k`;
}

/** The icon for an objective's kind. */
export function objectiveIcon(o: ObjectiveDef): HudIcon {
  switch (o.kind) {
    case 'scanOrganism':
    case 'catalogue':
    case 'nodules':
      return 'scan';
    case 'mine':
    case 'produce':
      return 'mine';
    case 'dock':
      return 'dock';
    case 'sell':
    case 'buy':
    case 'carry':
    case 'delivery':
    case 'haul':
      return 'cargo';
    case 'trade':
      return 'credits';
    case 'salvage':
    case 'rescue':
      return 'salvage';
    case 'destroy':
    case 'encounter':
    case 'limbs':
    case 'beacons':
    case 'sentries':
    case 'defend':
    case 'acquire':
      return 'attack';
    case 'vault':
      return 'power';
    case 'flag':
      if (o.at !== null || o.key.startsWith('dialogue.done.')) return 'talk';
      return o.key.startsWith('scanned.') ? 'scan' : 'objective';
    default:
      return 'objective';
  }
}

/** Words for an objective without content words of its own (new content): its kind, never a cut-down sentence. */
function kindWords(o: ObjectiveDef): string {
  const words: Partial<Record<ObjectiveDef['kind'], string>> = { mine: 'Mine ore', sell: 'Sell goods', buy: 'Buy goods', trade: 'Trade for profit', dock: 'Dock', carry: 'Carry cargo', claim: 'Claim a rock', build: 'Build', produce: 'Produce goods', salvage: 'Salvage', destroy: 'Fight', reach: 'Fly there', encounter: 'Face the fight', scanOrganism: 'Scan creatures', catalogue: 'Fill the catalogue', rescue: 'Rescue', limbs: 'Break its limbs', nodules: 'Scan nodules', beacons: 'Knock out beacons', vault: 'Open the vault', sentries: 'Stop the sentries', convoy: 'Escort the convoy', defend: 'Hold the zone', evade: 'Make the run' };
  return words[o.kind] ?? (o.kind === 'flag' && o.at !== null ? 'Talk' : 'Next step');
}

/** A tutorial step's icon. */
function stepIcon(step: TutorialStepDef): HudIcon {
  const icons: Readonly<Record<string, HudIcon>> = { select: 'mine', mine: 'mine', dock: 'dock', sell: 'credits', fit: 'hull', talk: 'talk', claim: 'objective', build: 'objective', refine: 'mine' };
  return icons[step.id] ?? 'objective';
}

/** "3/10", "240/600 Cr"; null for a yes/no objective or a count of one. */
function countText(o: ObjectiveDef, have: number | null, need: number | null): string | null {
  if (need === null) return null;
  if (o.kind === 'trade') return `${(have ?? 0).toLocaleString('en-US')}/${need.toLocaleString('en-US')} Cr`;
  return need > 1 ? `${have ?? 0}/${need}` : null;
}

/** The nearest place the pinned mission marks in this sector for this objective (or any, with `o` null). */
function wayFor(content: Content, state: GameState, o: ObjectiveDef | null): ObjectiveChip['way'] {
  const marks = missionMarkers(content, state).filter((m) => o === null || m.label === o.text);
  let best: ObjectiveChip['way'] = null;
  for (const m of marks) {
    const w = wayTo(state, m.x, m.y);
    if (best === null || w.distance < best.distance) best = w;
  }
  return best;
}

/**
 * The objective chip (top centre): the same objective the old strip named (`hud.objective`, the onboarding step, a set
 * piece, the vault, the pinned mission or a contract), as an icon, a few words, a count and the way.
 */
export function objectiveChip(content: Content, state: GameState, hud: Pick<HudView, 'objective' | 'tutorialDone'>): ObjectiveChip | null {
  if (hud.objective === '') return null;
  const full = hud.objective;
  if (!hud.tutorialDone) {
    const step = content.tutorialSteps[state.tutorial.step]!;
    return { icon: stepIcon(step), text: step.short ?? full, count: null, full, way: null };
  }
  const set = setPieceChip(content, state, full);
  if (set !== null) return set;
  const vault = vaultChip(content, state, full);
  if (vault !== null) return vault;
  const id = state.missions.pinned;
  const o = id === null || !state.missions.active[id] ? null : nextObjective(content, state, id);
  if (id !== null && o !== null) {
    const progress = state.missions.active[id]!;
    const stage = content.missions.get(id)!.stages[progress.stage]!;
    // Alternative routes, none started: their words side by side, else how many ways there are.
    if (o.route !== null && !stage.objectives.some((x) => x.route !== null && objectiveStatus(content, state, progress, x).done)) {
      const words = stage.routes.map((r) => r.short);
      const joined = words.every((w) => w !== null) ? words.join(' or ') : null;
      return { icon: 'objective', text: joined !== null && joined.length <= 26 ? joined : `Choose: ${stage.routes.length} ways`, count: null, full, way: wayFor(content, state, null) };
    }
    const st = objectiveStatus(content, state, progress, o);
    return { icon: objectiveIcon(o), text: o.short ?? kindWords(o), count: countText(o, st.have, st.need), full, way: wayFor(content, state, o) };
  }
  // A contract: its title; the progress and where to hand it in are in the full line.
  const c = state.contracts.accepted[0];
  const title = c ? full.slice(0, Math.max(0, full.indexOf(':'))) : '';
  return { icon: 'credits', text: title !== '' ? title : full, count: null, full, way: null };
}

/** A set piece under way here (a run, a defended zone, a convoy): the same state scenarioLine words in full. */
function setPieceChip(content: Content, state: GameState, full: string): ObjectiveChip | null {
  for (const r of state.scenarios.runs) {
    const def = content.scenarios.runs.get(r.id)!;
    if (r.status !== 'running' || def.sector !== state.sectorId) continue;
    const wp = def.waypoints[r.waypoint]!;
    return { icon: 'objective', text: `Run · lock ${Math.floor((r.lock * 100) / RUN_LOCK_FULL)}%`, count: `${r.waypoint + 1}/${def.waypoints.length}`, full, way: wayTo(state, wp.x, wp.y) };
  }
  for (const d of state.scenarios.defences) {
    const def = content.scenarios.defences.get(d.id)!;
    if (d.status !== 'active' || def.sector !== state.sectorId) continue;
    const integrity = def.structure.integrity <= 0 ? 0 : Math.ceil((d.integrity * 100) / (def.structure.integrity * 1000));
    return { icon: 'attack', text: `Hold · ${integrity}%`, count: `wave ${d.wave + 1}/${def.waves.length}`, full, way: null };
  }
  for (const c of state.scenarios.convoys) {
    const def = content.scenarios.convoys.get(c.id)!;
    if (!full.startsWith(`ESCORT ${def.name}:`)) continue;
    const lead = c.ships.find((x) => !x.arrived) ?? c.ships[0];
    const here = def.sector === state.sectorId && lead !== undefined;
    return { icon: 'shield', text: 'Escort the convoy', count: `${c.ships.length}/${def.ships.length}`, full, way: here ? wayTo(state, lead.x, lead.y) : null };
  }
  return null;
}

/** Inside a shut vault: consoles lit (the order is in the full line and on the consoles). */
function vaultChip(content: Content, state: GameState, full: string): ObjectiveChip | null {
  for (const { def, vault } of vaultsIn(content, state)) {
    if (vault.status === 'open' || !full.startsWith(def.name)) continue;
    if (Math.hypot(state.ship.x - def.x, state.ship.y - def.y) > def.radius) continue;
    return { icon: 'power', text: 'Power the consoles', count: `${vault.lit.length}/${def.consoles.length}`, full, way: null };
  }
  return null;
}

// ---------- Vitals ----------

export interface VitalsView {
  readonly hull: number;
  readonly hullMax: number;
  readonly shield: number;
  readonly shieldMax: number;
  /** 0..1 shares for the bars. */
  readonly hullShare: number;
  readonly shieldShare: number;
  /** The hold: its share, and the count once it is 80% full (else null). */
  readonly holdShare: number;
  readonly holdCount: string | null;
  readonly holdFull: boolean;
  readonly hullLow: boolean;
}

export const HOLD_COUNT_AT = 0.8;

export function vitalsView(hud: Pick<HudView, 'hull' | 'hullMax' | 'shield' | 'shieldMax' | 'cargoUsed' | 'cargoCapacity'>): VitalsView {
  const share = (a: number, b: number): number => (b <= 0 ? 0 : Math.max(0, Math.min(1, a / b)));
  const holdShare = share(hud.cargoUsed, hud.cargoCapacity);
  return {
    hull: hud.hull,
    hullMax: hud.hullMax,
    shield: hud.shield,
    shieldMax: hud.shieldMax,
    hullShare: share(hud.hull, hud.hullMax),
    shieldShare: share(hud.shield, hud.shieldMax),
    holdShare,
    holdCount: holdShare >= HOLD_COUNT_AT ? `${hud.cargoUsed}/${hud.cargoCapacity}` : null,
    holdFull: hud.cargoCapacity > 0 && hud.cargoUsed >= hud.cargoCapacity,
    hullLow: hud.hull * 100 < hud.hullMax * 35,
  };
}

// ---------- Speed gauge (M6-FEEL-01) ----------

/** The speed gauge: speed as a whole percent of the ship's top speed, and whether it is near the top. */
export interface SpeedGauge {
  readonly percent: number;
  readonly fast: boolean;
  /** Docked or in a conversation: the gauge is hidden. */
  readonly hidden: boolean;
}

/** From this share of top speed the gauge shows "near the top" (a brighter bar and a lit icon). */
export const SPEED_FAST_AT = 0.9;

/** Speed against the hull's top speed as fitted (src/domain/stats.ts `maxSpeed`, which is the flight profile's cap). */
export function speedGauge(content: Content, state: GameState, topSpeed = shipStats(content, state).maxSpeed): SpeedGauge {
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  const share = topSpeed > 0 && Number.isFinite(speed) ? Math.max(0, Math.min(1, speed / topSpeed)) : 0;
  return { percent: Math.round(share * 100), fast: share >= SPEED_FAST_AT, hidden: state.dockedAt !== null || state.dialogue !== null };
}

/** The hold now (for the pause menu): used and capacity. */
export function holdOf(content: Content, state: GameState): { readonly used: number; readonly capacity: number } {
  return { used: cargoUsed(state.cargo), capacity: shipStats(content, state).cargoCapacity };
}

/** Heat's icon: the ringing crystal (Magitech R3; was the flame), throttled guns (a warning), or the lockout (a lock). */
export function heatIcon(level: HudView['heat']['level']): HudIcon {
  return level === 'locked' ? 'lock' : level === 'hot' ? 'warn' : 'crystal';
}

// ---------- Context button and secondary actions ----------

type LiveAction = Exclude<ContextAction, { readonly kind: 'none' }>;

export interface ActionSlot {
  /** Which of the target's actions this is (the button ids follow it: btn-action, btn-action2, btn-action3). */
  readonly slot: 'main' | 'second' | 'third';
  readonly action: LiveAction;
  readonly icon: HudIcon;
  /** One word for the big button. */
  readonly word: string;
  /** Something new to read (a creature not yet in the catalogue): a dot on the icon. */
  readonly fresh: boolean;
}

export interface ActionBarView {
  /** The big context button (icon and word), or null when there is nothing to act on. */
  readonly primary: ActionSlot | null;
  /** The other actions, as icon buttons. */
  readonly extras: readonly ActionSlot[];
}

const WORDS: Readonly<Record<LiveAction['kind'], { readonly word: string; readonly icon: HudIcon }>> = {
  mine: { word: 'MINE', icon: 'mine' },
  stop: { word: 'STOP', icon: 'mine' },
  dock: { word: 'DOCK', icon: 'dock' },
  'skip-dock': { word: 'SKIP', icon: 'dock' },
  talk: { word: 'TALK', icon: 'talk' },
  claim: { word: 'CLAIM', icon: 'objective' },
  manage: { word: 'MANAGE', icon: 'dock' },
  attack: { word: 'FIRE', icon: 'attack' },
  cease: { word: 'FIRING', icon: 'attack' },
  jump: { word: 'JUMP', icon: 'gate' },
  salvage: { word: 'SALVAGE', icon: 'salvage' },
  board: { word: 'BOARD', icon: 'board' },
  'abort-board': { word: 'ABORT', icon: 'board' },
  'deep-scan': { word: 'SCAN', icon: 'scan' },
  surrender: { word: 'TERMS', icon: 'credits' },
  recover: { word: 'TOW', icon: 'tow' },
  lure: { word: 'LURE', icon: 'lure' },
  power: { word: 'POWER', icon: 'power' },
  strike: { word: 'STRIKE', icon: 'attack' },
  // Rock capture (M7-WORLDBREAKER-03): the mining button while a rock is held in the jaws.
  crush: { word: 'CRUSH', icon: 'mine' },
  uncrush: { word: 'STOP', icon: 'mine' },
};

export function actionWord(kind: LiveAction['kind']): { readonly word: string; readonly icon: HudIcon } {
  return WORDS[kind];
}

/**
 * Under manual aim (M7-COMBAT-ACTIVE) the mouse fires, so FIRE on the target card and on the big button reads AIM and
 * does nothing (src/application/aim-views.ts `withManualAim`; M7-COMBAT-FEEL made the big button match the card).
 */
export const MANUAL_AIM_WORD = 'AIM';

/** The target line when guns are in reach but none is inside its mount's arc (M6-COMBAT-01). */
export const OUT_OF_ARC = 'Out of arc: turn to bring guns to bear';

/** The target line while FIRE is on but your guns are knocked out by hull damage (M6-COMBAT-03). */
export const GUNS_OFFLINE = 'Guns offline: weapons subsystem hit';

/**
 * Firing with every gun out of its arc, the big button says so instead of FIRING (M6-COMBAT-01); with the guns knocked
 * out it says OFFLINE (M6-COMBAT-03: "your guns are offline … I don't even know what that was").
 */
const wordsFor = (action: LiveAction): { readonly word: string; readonly icon: HudIcon } =>
  action.kind === 'attack' && action.label === MANUAL_AIM_WORD ? { word: MANUAL_AIM_WORD, icon: 'attack' } : action.kind === 'cease' && action.reason === OUT_OF_ARC ? { word: 'NO ARC', icon: 'warn' } : action.kind === 'cease' && action.reason === GUNS_OFFLINE ? { word: 'OFFLINE', icon: 'warn' } : WORDS[action.kind];

const slotOf = (slot: ActionSlot['slot'], action: ContextAction | undefined): ActionSlot | null =>
  action === undefined || action.kind === 'none' ? null : { slot, action, ...wordsFor(action), fresh: action.kind === 'deep-scan' && action.label.includes('NEW') };

/**
 * The context button and the icon buttons beside it. The target's main action is the big button, except that a calm
 * creature with something new to read offers SCAN first and keeps FIRE one tap away (the owner's mockup).
 */
export function actionBar(target: TargetView | null, crush: ContextAction | null = null): ActionBarView {
  // Rock capture (M7-WORLDBREAKER-03): with nothing selected the mining button is CRUSH / STOP while a rock is held.
  if (target === null) return { primary: slotOf('main', crush ?? undefined), extras: [] };
  const main = slotOf('main', target.action);
  const second = slotOf('second', target.secondary);
  const third = slotOf('third', target.tertiary);
  const scanFirst = main !== null && main.action.kind === 'attack' && target.hostile !== true && second !== null && second.action.kind === 'deep-scan' && second.fresh;
  const order = scanFirst ? [second, main, third] : [main, second, third];
  // With something else selected (a hostile, a station) CRUSH / STOP keeps a free slot, so the cutters can always be stopped.
  const crushing = crush !== null && main?.action.kind !== 'crush' && main?.action.kind !== 'uncrush' ? (second === null ? slotOf('second', crush) : third === null ? slotOf('third', crush) : null) : null;
  const shown = [...order, crushing].filter((s): s is ActionSlot => s !== null);
  return { primary: shown[0] ?? null, extras: shown.slice(1) };
}

// ---------- Target chip and info panel ----------

export const KIND_ICON: Readonly<Record<TargetKind, HudIcon>> = { rock: 'mine', reef: 'mine', station: 'dock', ship: 'hull', creature: 'creature', person: 'talk', ally: 'shield', gate: 'gate', wreck: 'salvage', landmark: 'scan', site: 'objective', nodule: 'ring', console: 'power' };

export const STATUS_ICON: Readonly<Record<TargetStatus, HudIcon>> = { resting: 'rest', roused: 'roused', fleeing: 'flee', disabled: 'disabled', charging: 'warn', firing: 'attack', patrol: 'shield', ringing: 'ring', lit: 'power' };

/** The words for each status (the info panel and screen readers; the chip shows the icons). */
export const STATUS_WORDS: Readonly<Record<TargetStatus, string>> = { resting: 'Resting', roused: 'Roused', fleeing: 'Going away', disabled: 'Engines and guns down', charging: 'Charging', firing: 'Shooting at you', patrol: 'Patrol, not hostile', ringing: 'Ringing now', lit: 'Lit' };

/** What it is, in a few words: "Wild creature · not a person", "Person · Klykk", "Raider ship". */
export function kindLabel(target: TargetView): string {
  const reading = target.reading;
  switch (target.kind) {
    case 'creature':
      return `${reading ? reading.name : 'Creature'} · creature, not a person`;
    case 'person':
      return reading ? `Person · ${reading.name}` : 'Person';
    case 'ship':
      return target.status.includes('patrol') ? 'Patrol ship' : target.hostile ? 'Hostile ship' : 'Ship';
    case 'ally':
      return 'Allied freighter';
    case 'rock':
      return 'Asteroid';
    case 'reef':
      return reading ? `Living growth · ${reading.name}` : 'Living growth';
    case 'station':
      return 'Station';
    case 'gate':
      return 'Jump gate';
    case 'wreck':
      return 'Wreck';
    case 'landmark':
      return 'Signal';
    case 'site':
      return 'Claim site';
    case 'nodule':
      return 'Resonant nodule';
    case 'console':
      return 'Vault console';
  }
}

export interface InfoLine {
  readonly icon: HudIcon;
  readonly text: string;
}

export interface TargetInfoView {
  readonly name: string;
  readonly title: string | null;
  readonly kind: TargetKind;
  readonly kindIcon: HudIcon;
  readonly kindLabel: string;
  readonly sprite: string | null;
  /**
   * The chip's old hint line, near the top with the main action's icon (M5-HUD-02, the owner's answer: the hint moves
   * to the info panel): why the main action waits and how far ("Fly closer · 340"), or what it is doing ("All 3 guns
   * firing"); null when there is nothing to say.
   */
  readonly hint: InfoLine | null;
  /** Everything the old target card said, as lines: what it is and is doing, its defences, the boss's telegraph, and what each action gives. */
  readonly lines: readonly InfoLine[];
  /** The Codex entry for what it is (a creature or a people), for the panel's "Codex entry" link (M5-UI-02); null when none. */
  readonly codex: { readonly tab: 'creatures' | 'peoples'; readonly id: string } | null;
  /** A vault console's glyph (M6-ART-WORLD): its word, shown in the vault's relic glyphs with the word beneath; null for anything else. */
  readonly glyph: { readonly word: string; readonly vault: string } | null;
}

/** The info panel (the owner's "more info" button): every fact the old card had, laid out, plus the scanner's reading. */
export function targetInfo(target: TargetView): TargetInfoView {
  const lines: InfoLine[] = [];
  // The kind line already says what it is ("Shardling · creature, not a person"), and a wild creature's mood is in
  // its detail ("resting"): say each once (M5-UI-02; the coordinator saw "creature" and "resting" twice). The same
  // goes for a ship whose detail already ends "Shooting at you" (M6-FIX-01). A boss ship's "Charging" stays its own
  // line beside the detail's "CHARGING" (the telegraph the pilot must not miss).
  const reading = target.reading;
  const prefix = reading ? `${reading.label} · ` : null;
  const detail = prefix !== null && target.detail.startsWith(prefix) ? target.detail.slice(prefix.length) : target.detail;
  lines.push({ icon: KIND_ICON[target.kind], text: detail });
  const said = detail.toLowerCase();
  const saidAlready = (s: TargetStatus): boolean => (target.kind === 'creature' || s !== 'charging') && said.includes(STATUS_WORDS[s].toLowerCase());
  for (const s of target.status) if ((s !== 'patrol' || target.kind !== 'ship') && !saidAlready(s)) lines.push({ icon: STATUS_ICON[s], text: STATUS_WORDS[s] });
  if (target.defence) lines.push({ icon: 'shield', text: target.defence });
  const primary = actionBar(target).primary;
  const hintText = chipHint(target, primary);
  // In your guns' long-range band or past their reach (M7-COMBAT-POLISH): the chip's line, said again here. Past the
  // reach, once: not when the hint already says the guns are out of range.
  if (target.falloff && !(target.falloff.band === 'beyond' && hintText?.startsWith('Out of range'))) lines.push({ icon: 'attack', text: target.falloff.line });
  if (target.boss) {
    if (target.boss.warning) lines.push({ icon: 'warn', text: target.boss.warning });
    if (target.boss.note) lines.push({ icon: 'objective', text: target.boss.note });
  }
  const hint = primary !== null && hintText !== null ? { icon: primary.icon, text: hintText } : null;
  for (const a of [target.action, target.secondary, target.tertiary]) {
    if (a === undefined || a.kind === 'none') continue;
    // The hint says the main action's reason already (with the distance): once is enough.
    if (hint !== null && a === primary?.action) continue;
    lines.push({ icon: WORDS[a.kind].icon, text: `${a.label}: ${a.reason}` });
  }
  if (target.reading) lines.push({ icon: 'scan', text: target.reading.text });
  // A rock's look, read out (M6-WORLD-01): size class, a rich lode, how hard it cuts.
  for (const l of target.look ?? []) lines.push({ icon: 'mine', text: l });
  // Whether it fits the jaws (M7-WORLDBREAKER-03), on a hull with them.
  if (target.cradle !== undefined) lines.push({ icon: 'tow', text: target.cradle });
  // A Quor bell's scanner readout (M7-ALIEN-01): measured, and honest about what it cannot read.
  for (const l of target.chord ?? []) lines.push({ icon: 'scan', text: l });
  // A wreck's own story (M7-WORLD-02), last: the salvage and the tow stay on top where the buttons are.
  if (target.about !== undefined) lines.push({ icon: 'info', text: target.about });
  const codex = reading === undefined ? null : target.kind === 'creature' ? { tab: 'creatures' as const, id: reading.species } : target.kind === 'person' && reading.sentient ? { tab: 'peoples' as const, id: reading.species } : null;
  return { name: target.name, title: target.boss?.title ?? null, kind: target.kind, kindIcon: KIND_ICON[target.kind], kindLabel: kindLabel(target), sprite: target.sprite, hint, lines, codex, glyph: target.glyph ?? null };
}

/** The chip's hint line: why the main action waits (and how far), when it does. */
export function chipHint(target: TargetView, primary: ActionSlot | null): string | null {
  if (primary === null) return null;
  const a = primary.action;
  // DOCK names the berth it clears you for; SKIP says where the autopilot is taking you (M7-STATION-PILOT).
  if (a.enabled) return a.kind === 'cease' || a.kind === 'dock' || a.kind === 'skip-dock' || a.progress !== undefined ? a.reason : null;
  return target.distance > 0 && !a.reason.includes(String(target.distance)) ? `${a.reason} · ${distanceText(target.distance)}` : a.reason;
}

// ---------- Ship alerts ----------

/** The ship alert banner (subsystems hit, missiles, spores, a band, phased): its words are already short; seconds tick in them. */
export function alertIcon(alert: string): HudIcon {
  return /MISSILE|HIT|OFFLINE|DOWN|BURNING|FOULED|IN THE/.test(alert) ? 'warn' : 'shield';
}

// ---------- Toasts ----------

/** The longest toast the HUD shows; the whole message always goes to the message log. */
export const TOAST_MAX = 34;

/**
 * A toast's few words when its caller gave none: the message itself when short, else its first clause (up to a
 * sentence end, a colon, a dot separator or a bracket), else its first words with an ellipsis.
 */
export function toastShort(text: string): string {
  const t = text.trim().replace(/[.!]$/, '');
  if (t.length <= TOAST_MAX) return t;
  const cut = /(?:[.!?](?=\s)|:\s|\s·\s|\s\(|\s—\s)/.exec(t);
  if (cut !== null && cut.index >= 4 && cut.index <= TOAST_MAX) return t.slice(0, cut.index);
  const words = t.slice(0, TOAST_MAX).split(' ');
  if (words.length > 1) words.pop();
  return `${words.join(' ').replace(/[,;:]$/, '')}…`;
}

/** A toast's icon from what it is about (money, goods, a fight, a scan, a call, a warning). */
export function toastIcon(text: string): HudIcon {
  const rules: readonly (readonly [RegExp, HudIcon])[] = [
    [/^(Warning|Could not)|burning|surges?\b|is lost|lost:|Caught|fallen|towed/i, 'warn'],
    [/transmission|Radio|COMMS|phrase|hails?\b|“/i, 'talk'],
    [/\bscan|Pulse|catalogue|charted|Glyph read|Nodule read/i, 'scan'],
    [/Cr\b|Bounty|Restitution|escrow|Paid/i, 'credits'],
    [/Sold|bought|in the hold|Salvaged|haul|cargo|ore\b/i, 'cargo'],
    [/Raider|Pirate|destroyed|ATTACK|closing in|disabled|Engines and guns|Rammed|Wave|Ambush|Interceptor|escort|Limb|Sentry|down\b/i, 'attack'],
    // The FIRE button by name (M6-COMBAT-03b), in capitals only: "hold your fire" is not a fight.
    [/\bFIRE\b/, 'attack'],
    [/shield|arcshell|arcwall/i, 'shield'],
    [/Repaired|hull|Captured|hangar|flying your/i, 'hull'],
    [/Lane transit|gate/i, 'gate'],
    [/Mission|Done:|Contract|objective/i, 'objective'],
  ];
  return rules.find(([re]) => re.test(text))?.[1] ?? 'objective';
}
