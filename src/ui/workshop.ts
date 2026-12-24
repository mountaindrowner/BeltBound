import { FIRE_MODE_WORDS } from '../application/aim-views.ts';
import { suggestedFit } from '../application/coach.ts';
import { pipClipFor, pipLines, pipVoiceBook } from '../application/pip-voice.ts';
import { selectWorkshop, type LockedSpotView, type ModuleOffer, type SlotView, type StatCell, type WorkshopView } from '../application/selectors.ts';
import { selectSim, selectSimCard, SIM_PIP, SIM_WORDS, type SimPanelView } from '../application/sim-view.ts';
import { firstSentence, HULL_JOB, offerRefusal, partLine, SPOT_SIDE, spotNames, statBars, STATION_WORDS, type Refusal } from '../application/workshop-view.ts';
import type { HullDef, ModuleDef } from '../domain/content-types.ts';
import { shipHull } from '../domain/extra-spots.ts';
import type { FireMode } from '../domain/fire-modes.ts';
import type { SimResult, TrialFit } from '../domain/sim.ts';
import type { GameState } from '../domain/state.ts';
import { CUTTER_KIT, shipPicture, spotAt } from '../render/ship-picture.ts';
import { h } from './dom.ts';
import { flownLivery } from './electives.ts';
import type { PanelHost } from './panels.ts';
import { btn, confirmBtn, ico, note, segmented, type IconName } from './sheet.ts';
import { partPicture, playFit, refuse, say, shipStage, type StageMark } from './ship-stage.ts';
import { markSigil, sigilForModule } from './sigils.ts';

/**
 * The Workshop (M6-UI-STATION; the owner approved docs/design/station-menus/mockup.html on 2026-12-24): your ship fills
 * the bay with the guns it really carries. Tap a spot on it, or its button along the bottom, and that spot's parts slide
 * in beside it; the part you pick blinks on the ship while the bars show what changes; Buy & fit slams it on. At a sigil
 * sanctum (M7-SANCTUM-01) the same page tunes sigil sockets only. Every number is `selectWorkshop`'s (the functions the
 * commands use) and every button a command; the battle sim (M6-SIM-01), the extra spots (M6-HARDPOINTS-02), fire modes
 * and every other number live in the same tray.
 */

const fmt = (n: number): string => n.toLocaleString('en-US');
const W = STATION_WORDS;

/** What the tray shows: a spot's parts, a locked extra spot, the battle sim, or every number. */
type Tray = { readonly kind: 'slot'; readonly slot: SlotView } | { readonly kind: 'locked'; readonly spot: LockedSpotView } | { readonly kind: 'sim' } | { readonly kind: 'numbers' };

/** The open spot, the tray's other page, and the tray as last drawn (it slides in once, not on every redraw). */
const MEM = { slot: 'ws.socket', mode: 'ws.mode', shown: 'ws.shown', coached: 'ws.coached', details: 'ws.details' } as const;

/** Close the tray (a new visit, the X, a tap on the bay, Back). True when one was open. */
export function closeWorkshopTray(mem: Map<string, string>): boolean {
  const open = mem.has(MEM.slot) || mem.has(MEM.mode);
  mem.delete(MEM.slot);
  mem.delete(MEM.mode);
  return open;
}

/** What is fitted on the flown ship, slot id to module id. */
export function fittedModules(state: Pick<GameState, 'fit' | 'modules'>, fit: Readonly<Record<string, string>> = state.fit): Record<string, string> {
  return Object.fromEntries(Object.entries(fit).flatMap(([slot, instance]) => (state.modules[instance] === undefined ? [] : [[slot, state.modules[instance]!]])));
}

/** A part's picture: its kit, or for the few modules drawn by the hull itself, the sprite or icon that says what it is. */
const FAMILY_ART: readonly (readonly [test: RegExp, sprite: string])[] = [
  [/cargo-rack/, 'kit.union.cargo-rack'],
  [/thruster|quiet-drive/, 'kit.union.thruster-s'],
  [/scanner/, 'icon.hud.scan.24'],
  [/boarding/, 'icon.hud.people.24'],
];
export function partSprite(module: Pick<ModuleDef, 'id' | 'kit' | 'slotType'>): string {
  return module.kit ?? (module.slotType === 'mining' ? CUTTER_KIT : (FAMILY_ART.find(([t]) => t.test(module.id))?.[1] ?? 'icon.hud.workshop.24'));
}

/** Which tray is open, from the page's memory; nothing that no longer exists on this ship. */
function openTray(host: PanelHost, view: WorkshopView, sim: SimPanelView): Tray | null {
  const mode = host.mem.get(MEM.mode);
  if (mode === 'sim' && sim.here) return { kind: 'sim' };
  if (mode === 'numbers') return { kind: 'numbers' };
  // The first lesson's step opens on the part it asks for, once; closing the tray is the player's to do.
  const step = host.game.state.tutorial.replay === null ? host.game.content.tutorialSteps[host.game.state.tutorial.step] : undefined;
  if (step?.target === 'fit' && !host.mem.has(MEM.slot) && host.mem.get(MEM.coached) !== step.id) {
    const s = suggestedFit(host.game.content, host.game.state);
    host.mem.set(MEM.coached, step.id);
    if (s !== null) {
      host.mem.set(MEM.slot, s.slot);
      host.setFocus(s.module);
    }
  }
  const want = host.mem.get(MEM.slot);
  if (want === undefined) return null;
  const locked = view.lockedSpots.find((s) => s.spot === want);
  if (locked) return { kind: 'locked', spot: locked };
  const slot = view.slots.find((s) => s.slot === want);
  return slot ? { kind: 'slot', slot } : null;
}

export function workshopPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const { content, state } = game;
  const view = selectWorkshop(content, state)!;
  const hull = shipHull(content, state);
  const names = spotNames(hull);
  const fit = fittedModules(state);
  const sprites = spriteLookup(host);
  const picture = shipPicture(content, sprites, hull, fit);
  const sim = selectSim(content, state, trialOf(host));
  const tray = openTray(host, view, sim);
  const open = (slot: string): void => {
    host.menu.controlCue('ui.select');
    host.mem.delete(MEM.mode);
    host.mem.set(MEM.slot, slot);
    host.setFocus(null);
    host.rerender();
  };
  const shut = (): void => {
    if (!closeWorkshopTray(host.mem)) return;
    host.menu.controlCue('ui.back');
    host.setFocus(null);
    host.rerender();
  };

  // The part being looked at (not the one already on): it blinks on the ship and the bars show the ship with it.
  const keys = tray?.kind === 'slot' ? [...(tray.slot.fitted ? ['fitted'] : []), ...tray.slot.offers.map((o) => o.module.id)] : [];
  const focus = host.focus !== null && keys.includes(host.focus) ? host.focus : tray?.kind === 'slot' && tray.slot.fitted ? 'fitted' : null;
  const offer = tray?.kind === 'slot' ? (tray.slot.offers.find((o) => o.module.id === focus) ?? null) : null;
  const preview = offer !== null && tray?.kind === 'slot' ? { slot: tray.slot.slot, picture: shipPicture(content, sprites, hull, { ...fit, [tray.slot.slot]: offer.module.id }) } : null;

  const meta = host.sprite(picture.hull);
  const selected = tray?.kind === 'slot' ? tray.slot.slot : tray?.kind === 'locked' ? tray.spot.spot : null;
  const marks: StageMark[] = [];
  const mark = (slot: string, label: string, filled: boolean, locked: boolean): void => {
    const at = meta === null ? null : spotAt(hull, meta, slot);
    if (at !== null) marks.push({ slot, label, filled, locked, selected: slot === selected, at, onClick: () => open(slot) });
  };
  for (const s of view.slots) if (s.type !== 'utility' && s.type !== 'sigil') mark(s.slot, `${names.get(s.slot) ?? s.slot}: ${s.fitted?.name ?? 'empty'}`, s.fitted !== null, false);
  for (const s of view.lockedSpots) mark(s.spot, W.extraShort, false, true);

  const stats = statsColumn(host, view, offer?.basic ?? view.basic);
  const chips = chipBar(view, names, selected, open);
  const side = tray === null ? sideColumn(host, view, sim) : null;
  const panel = tray === null ? null : trayPanel(host, view, sim, tray, focus, offer, names, shut);
  const stage = shipStage({ hull: state.hullId, picture, paint: flownLivery(host), marks, preview, around: () => [stats, chips, side?.foot ?? null, panel] });
  const bay = h('div', { class: `bay ws${tray === null ? '' : ' traying'}` }, stage.el, stats, side?.top ?? null, side?.foot ?? null, chips, panel);
  // A tap on the bare floor of the bay puts the tray away.
  stage.el.addEventListener('click', (e) => {
    if ((e.target as Element).closest('button') === null) shut();
  });

  // It slides in when it opens, and stays put while it is used.
  const key = tray === null ? '' : tray.kind === 'slot' ? `slot:${tray.slot.slot}` : tray.kind === 'locked' ? `slot:${tray.spot.spot}` : tray.kind;
  const was = host.mem.get(MEM.shown) ?? '';
  if (panel !== null && was === '') panel.classList.add('slide');
  // The parts keep their place while the same spot is open.
  panel?.querySelector('.ws-parts')?.setAttribute('data-scroll', `parts:${key}`);
  host.mem.set(MEM.shown, key);
  host.after(() => {
    chips.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    panel?.querySelector('.ws-parts .on')?.scrollIntoView({ block: 'nearest' });
    chips.classList.toggle('more', chips.scrollWidth > chips.clientWidth + 2);
  });
  live = { stage, hull };
  return bay;
}

/** The page on screen, for the fit's animation after the redraw its command causes. */
let live: { readonly stage: ReturnType<typeof shipStage>; readonly hull: HullDef } | null = null;

/** The registry as src/render/ship-picture.ts reads it. */
export function spriteLookup(host: Pick<PanelHost, 'sprite'>): Readonly<Record<string, ReturnType<PanelHost['sprite']> & object | undefined>> {
  return new Proxy({}, { get: (_t, id) => (typeof id === 'string' ? (host.sprite(id) ?? undefined) : undefined) });
}

// ---------- The ship's numbers ----------

/**
 * Hull, Arcshell, Damage, Speed, Cargo and Power, always on screen (the standing rule, DECISIONS M6-UI-MOBILE-03), each
 * with a bar; with a part chosen, what it was, what it becomes, and the bar's change. Repairs sit under them.
 */
function statsColumn(host: PanelHost, view: WorkshopView, cells: readonly StatCell[]): HTMLElement {
  const { game } = host;
  const pct = (n: number): string => `${Math.round(n * 1000) / 10}%`;
  const bars = statBars(game.content, game.state.hullId, cells).map((b) => {
    const changed = b.was !== null;
    const less = b.to < b.from;
    return h(
      'div',
      { class: `st${b.trend === 'up' ? ' up' : b.trend === 'down' ? ' dn' : ''}${changed ? ' ch' : ''}`, 'data-stat': b.label.toLowerCase() },
      h('p', {}, h('span', {}, b.label), ' ', h('b', {}, changed ? h('s', {}, b.was!) : null, changed ? '→' : null, b.now)),
      h('u', { 'aria-hidden': 'true' }, h('em', { style: `width:${pct(Math.max(b.from, b.to))}` }), h('i', { style: `width:${pct(less ? b.to : b.from)}` })),
      b.note === null ? null : h('small', {}, b.note),
    );
  });
  const repair = view.repair;
  let fix: HTMLElement | null = null;
  if (repair) {
    const missing = repair.hullMax - repair.hull;
    const broke = repair.affordableHull === 0;
    const label = broke ? 'Cannot afford repairs' : repair.affordableHull < missing ? `Repair ${repair.affordableHull} of ${missing} · −${repair.affordableHull * (repair.cost / missing)}` : `Repair hull · −${repair.cost}`;
    fix = btn(label, null, () => {
      if (broke) refuse(host, fix!, { text: W.noMoney(repair.cost - game.state.credits), money: true });
      else host.run(game.dispatch({ type: 'Repair' }));
    }, { id: 'btn-repair', class: `ws-go ws-repair${broke ? ' no' : ''}`, ...(broke ? { 'aria-disabled': 'true' } : {}) });
  }
  const numbers = btn(W.numbers, null, () => {
    host.menu.controlCue('ui.select');
    host.mem.delete(MEM.slot);
    host.mem.set(MEM.mode, 'numbers');
    host.setFocus(null);
    host.rerender();
  }, { id: 'btn-numbers', class: 'ws-numbers' });
  return h('div', { class: 'ws-stats', id: 'ship-stats' }, ...bars, fix, numbers);
}

// ---------- The row of spots ----------

const KIND_ICON: Readonly<Record<string, IconName>> = { weapon: 'attack', mining: 'mine', utility: 'workshop', sigil: 'crystal' };

/** Every spot on the ship in one row, guns, cutters, then the bays inside: its part's picture, a plus, or a padlock. */
function chipBar(view: WorkshopView, names: ReadonlyMap<string, string>, selected: string | null, open: (slot: string) => void): HTMLElement {
  const groups: HTMLElement[][] = [];
  const small = window.matchMedia('(min-width: 1200px) and (min-height: 700px)').matches ? [46, 42] : [34, 34];
  const chip = (slot: string, cls: string, label: string, inside: HTMLElement | string, attrs: Record<string, string> = {}): HTMLElement =>
    h('button', { type: 'button', class: `ws-chip ${cls}${slot === selected ? ' on' : ''}`, 'data-socket': slot, 'aria-pressed': String(slot === selected), 'aria-label': label, title: label, ...attrs, click: () => open(slot) }, inside);
  for (const type of ['weapon', 'mining', 'utility', 'sigil']) {
    const row = view.slots.filter((s) => s.type === type).map((s) => {
      const label = `${names.get(s.slot) ?? s.slot}: ${s.fitted?.name ?? 'empty'}`;
      return s.fitted ? chip(s.slot, 'filled', label, s.fitted.slotType === 'sigil' ? sigilPicture(s.fitted) : partPicture(partSprite(s.fitted), small[0]!, small[1]!)) : chip(s.slot, 'empty', label, h('span', { class: 'plus' }, ico(KIND_ICON[type] ?? 'workshop')));
    });
    if (type === 'weapon') row.push(...view.lockedSpots.map((s) => chip(s.spot, 'locked', s.price === null ? W.extraShort : `${W.extraShort}, ${fmt(s.price)} Cr`, ico('lock'), { 'data-extra-spot': s.spot })));
    if (row.length > 0) groups.push(row);
  }
  return h('div', { class: 'ws-chips', 'data-scroll': 'chips', 'data-bar': '', role: 'group', 'aria-label': 'Spots on the ship' }, ...groups.flatMap((g, i) => (i === 0 ? g : [h('i', { class: 'sep', 'aria-hidden': 'true' }), ...g])));
}

/** A sigil has no kit: its job's shape stands for it (src/ui/sigils.ts). */
function sigilPicture(module: ModuleDef): HTMLElement {
  const el = h('span', { class: 'sigil-pic', 'aria-hidden': 'true' });
  const job = jobSigil(module);
  if (job !== null) el.style.setProperty('--sigil-mask', `var(--sigil-${job})`);
  return el;
}

const jobSigil = (module: ModuleDef): ReturnType<typeof sigilForModule> => {
  const sigil = module.effects.sigil;
  return sigilForModule(module.slotType, Object.entries(module.effects).filter(([, v]) => v !== undefined).map(([k]) => k), sigil === undefined ? null : sigil.kind === 'aura' ? 'aura' : sigil.spell.kind);
};

// ---------- With no tray open: the ship's name, notes, Undo and the practice fight ----------

function sideColumn(host: PanelHost, view: WorkshopView, sim: SimPanelView): { readonly top: HTMLElement; readonly foot: HTMLElement } {
  const { content, state } = host.game;
  const hullName = content.hulls.get(state.hullId)!.name;
  const job = HULL_JOB[state.hullId];
  const top = h(
    'div',
    { class: 'ws-name' },
    h('b', {}, state.shipName),
    h('span', {}, state.shipName === hullName ? (job ?? '') : [hullName, job].filter(Boolean).join(' · ')),
    ...pageNotes(view),
  );
  const foot = h('div', { class: 'ws-foot' });
  if (host.lastFit !== null) foot.append(undoButton(host, view.fitVersion, host.lastFit));
  if (sim.here) {
    const go = btn(SIM_WORDS.button, 'attack', () => openSimList(host), { id: 'btn-sim', class: 'ws-alt ws-sim', disabled: sim.blocked !== null, title: W.practice });
    go.append(sim.blocked === null ? h('small', {}, W.practice) : h('small', { id: 'sim-locked' }, sim.blocked));
    foot.append(go);
  }
  return { top, foot };
}

/** Why prices moved: on the bay, and at the top of the tray while shopping. */
function pageNotes(view: WorkshopView): HTMLElement[] {
  return view.priceNote ? [note(view.priceNote, 'warn', 'price-note')] : [];
}

function undoButton(host: PanelHost, fitVersion: number, last: NonNullable<PanelHost['lastFit']>): HTMLElement {
  const { game } = host;
  const back = last.previous === null ? null : (game.content.modules.get(game.state.modules[last.previous] ?? '')?.name ?? null);
  const off = game.content.modules.get(game.state.modules[last.fitted] ?? '')?.name ?? null;
  return btn(W.undo, 'back', () => {
    const r = last.previous !== null ? game.dispatch({ type: 'Install', slot: last.slot, instance: last.previous, expectedFitVersion: fitVersion }) : game.dispatch({ type: 'Uninstall', slot: last.slot, expectedFitVersion: fitVersion });
    if (r.ok) {
      host.lastFit = null;
      if (off !== null) host.after(() => say(document, W.locker(off)));
    }
    host.run(r);
  }, { id: 'btn-undo-fit', class: 'ws-alt', title: `${back === null ? 'Takes it off again' : `Puts the ${back} back`}; the part stays in your locker` });
}

// ---------- The tray ----------

function trayPanel(host: PanelHost, view: WorkshopView, sim: SimPanelView, tray: Tray, focus: string | null, offer: ModuleOffer | null, names: ReadonlyMap<string, string>, shut: () => void): HTMLElement {
  const made =
    tray.kind === 'slot' ? partsTray(host, view, tray.slot, focus, offer, names)
    : tray.kind === 'locked' ? lockedTray(host, tray.spot)
    : tray.kind === 'sim' ? simTray(host, sim)
    : { title: W.numbers, icon: 'journal' as IconName, list: [h('dl', { class: 'ws-all', id: 'ship-advanced' }, ...view.advanced.flatMap((r) => [h('dt', {}, r.label), h('dd', {}, r.value)]))], act: [] };
  return h(
    'section',
    { class: `ws-tray tray-${tray.kind}`, 'aria-label': made.title },
    h('header', {}, ico(made.icon), h('b', {}, made.title), h('button', { type: 'button', class: 'ws-x', id: 'btn-tray-close', 'aria-label': 'Close', title: 'Close', click: shut }, ico('close', 24))),
    h('div', { class: 'ws-parts scroll' }, ...made.list),
    made.act.length === 0 ? null : h('div', { class: 'ws-act' }, ...made.act),
  );
}

interface TrayPage {
  readonly title: string;
  readonly icon: IconName;
  readonly list: readonly (HTMLElement | null)[];
  readonly act: readonly (HTMLElement | null)[];
}

function partRow(o: { readonly key: string; readonly picture: HTMLElement; readonly name: string; readonly line: string; readonly down?: boolean; readonly tag: string; readonly tagClass: string; readonly on: boolean; readonly attrs?: Record<string, string>; readonly onClick: () => void }): HTMLElement {
  return h(
    'button',
    { type: 'button', class: `ws-part${o.on ? ' on' : ''}`, 'data-row': o.key, 'aria-pressed': String(o.on), ...(o.attrs ?? {}), click: o.onClick },
    h('span', { class: 'ws-pic' }, o.picture),
    h('span', { class: 'ws-words' }, h('b', {}, o.name), o.line === '' ? null : h('small', { class: o.down ? 'bad' : '' }, o.line)),
    h('em', { class: o.tagClass }, o.tag),
  );
}

/** What fits a spot: the part on it now, yours from the locker, then the yard's; the chosen one's facts open under it. */
function partsTray(host: PanelHost, view: WorkshopView, slot: SlotView, focus: string | null, offer: ModuleOffer | null, names: ReadonlyMap<string, string>): TrayPage {
  const { game } = host;
  const pick = (key: string) => (): void => {
    if (key === focus) return;
    host.menu.controlCue('ui.select');
    host.setFocus(key);
    host.rerender();
  };
  const art = (m: ModuleDef): HTMLElement => (m.slotType === 'sigil' ? sigilPicture(m) : partPicture(partSprite(m), 48, 44));
  const list: (HTMLElement | null)[] = [...pageNotes(view)];
  // Where sigils went (M7-SANCTUM-01), said where you look for one.
  if (view.sigilPointer && slot.type === 'sigil') list.push(note(`${view.sigilPointer.speaker}: “${view.sigilPointer.line}”`, '', 'sigil-pointer'));
  if (slot.fitted) {
    list.push(partRow({ key: 'fitted', picture: art(slot.fitted), name: slot.fitted.name, line: W.onShip, tag: W.fitted, tagClass: 'own', on: focus === 'fitted', onClick: pick('fitted') }));
    if (focus === 'fitted' && slot.fireMode) list.push(fireModeRow(host, slot.slot, slot.fireMode.mode));
  }
  for (const o of slot.offers) {
    const line = partLine(o.delta);
    const owned = o.instance !== null;
    list.push(partRow({ key: o.module.id, picture: art(o.module), name: o.module.name, line: line.text === '' ? firstSentence(o.module.description) : line.text, down: line.down, tag: owned ? W.yours : fmt(o.price), tagClass: owned ? 'own' : o.short?.kind === 'credits' ? 'dear' : '', on: focus === o.module.id, attrs: { 'data-offer': o.module.id, 'data-offer-slot': slot.slot }, onClick: pick(o.module.id) }));
    if (focus === o.module.id) list.push(details(host, o));
  }
  if (slot.offers.length === 0) list.push(note(W.nothing));
  const act: (HTMLElement | null)[] = [];
  if (offer !== null) {
    const refusal = offerRefusal(offer);
    act.push(h('p', {}, firstSentence(offer.line)));
    const go: HTMLButtonElement = btn(refusal?.label ?? (offer.instance !== null ? W.fit : W.buyFit(offer.price)), null, () => fitNow(host, go, slot.slot, offer, view.fitVersion, refusal), { 'data-module': offer.module.id, 'data-slot': slot.slot, class: `ws-go${refusal === null ? '' : ' no'}`, ...(refusal === null ? {} : { 'aria-disabled': 'true' }) });
    markSigil(go, jobSigil(offer.module));
    // M6-SIM-01: fly it in the battle sim first, not bought (only a part a fight can test, where the sim is open).
    const trial = fightPart(offer.module) ? selectSim(game.content, game.state, { [slot.slot]: offer.module.id }) : null;
    const tryIt = trial?.here && trial.blocked === null && trial.trial?.blocked === null ? btn(W.tryIt, 'attack', () => pickTrial(host, slot.slot, offer.module.id), { 'data-try': offer.module.id, 'data-slot': slot.slot, class: 'ws-alt', title: SIM_WORDS.tryIt }) : null;
    act.push(h('div', { class: 'ws-row' }, go, tryIt));
  } else if (focus === 'fitted' && slot.fitted) {
    const module = slot.fitted;
    act.push(h('p', {}, firstSentence(module.description)));
    const stuck = slot.removeBlocked;
    const off: HTMLButtonElement = btn(stuck === null ? W.takeOff : W.holdFull, null, () => {
      if (stuck !== null) {
        refuse(host, off, { text: stuck, money: false });
        return;
      }
      const r = game.dispatch({ type: 'Uninstall', slot: slot.slot, expectedFitVersion: view.fitVersion });
      if (r.ok) {
        host.lastFit = null;
        host.after(() => say(document, W.locker(module.name)));
      }
      host.run(r);
    }, { 'data-remove': slot.slot, class: `ws-alt wide${stuck === null ? '' : ' no'}`, ...(stuck === null ? {} : { 'aria-disabled': 'true' }) });
    act.push(h('div', { class: 'ws-row' }, off));
  } else act.push(h('p', {}, slot.offers.length === 0 ? '' : W.pick));
  return { title: names.get(slot.slot) ?? slot.slot, icon: KIND_ICON[slot.type] ?? 'workshop', list, act };
}

/** The part's full numbers, folded away until asked for (the bars and its row say what matters); stays as you leave it. */
function details(host: PanelHost, o: ModuleOffer): HTMLElement {
  const el = h('details', { class: 'ws-more', open: host.mem.get(MEM.details) === 'open' }, h('summary', {}, W.details), h('p', {}, o.effects), o.deltaRest === '' ? null : h('p', { class: 'chg' }, o.deltaRest)) as HTMLDetailsElement;
  el.addEventListener('toggle', () => host.mem.set(MEM.details, el.open ? 'open' : 'shut'));
  return el;
}

/** A part a practice fight can say something about: guns, spells, defences and drives. */
const fightPart = (m: ModuleDef): boolean => m.slotType !== 'mining' && m.effects.cargo === undefined && m.effects.scanRange === undefined;

/**
 * The gun's fire mode (M7-COMBAT-FIREMODES): Auto fires on its own at the target, Manual at the mouse on its button,
 * under Aim per gun. Shown with the fitted gun, through the SetGunFireMode command.
 */
function fireModeRow(host: PanelHost, slot: string, mode: FireMode): HTMLElement {
  const F = FIRE_MODE_WORDS;
  const pick = (key: string): void => {
    if (key === mode) return;
    host.run(host.game.dispatch({ type: 'SetGunFireMode', slot, mode: key as FireMode }));
  };
  return h(
    'div',
    { class: 'fire-mode-row', 'data-fire-mode': slot },
    h('span', { class: 'fire-mode-name' }, F.label),
    segmented(`${F.label}: ${slot}`, [{ key: 'auto', text: F.auto, attrs: { id: `fire-mode-${slot}-auto` } }, { key: 'manual', text: F.manual, attrs: { id: `fire-mode-${slot}-manual` } }], mode, pick),
    h('p', { class: 'sub fire-mode-line' }, `${mode === 'auto' ? F.autoLine : F.manualLine} ${F.when}`),
  );
}

/**
 * Player-facing words for extra spots (M6-HARDPOINTS-02). Writing pass: narrative/passes/2026-12-05-extra-spots.md
 * (candidate, unvoiced). The fee and what the spot takes come from the selectors.
 */
const SPOT_WORDS = {
  text: (takes: string): string => `The yard cuts a new hardpoint here. It stays with this ship for good and takes ${takes}.`,
  power: 'Whatever you fit here draws power like any other module.',
  open: (price: number): string => `Open · −${fmt(price)}`,
  confirm: (price: number): string => `Pay ${fmt(price)} Cr?`,
} as const;

/** A locked extra spot: what it takes, the fee, and Open with a confirm step (the OpenExtraSpot command). */
function lockedTray(host: PanelHost, s: LockedSpotView): TrayPage {
  const { game } = host;
  const open = (): void => {
    const r = game.dispatch({ type: 'OpenExtraSpot', ship: s.ship, spot: s.spot, expectedFitVersion: s.fitVersion, quotedPrice: s.price ?? -1 });
    // The spot is an ordinary one now: its parts take the tray's place.
    if (r.ok) {
      host.setFocus(null);
      host.menu.controlCue('ui.stamp');
    }
    host.run(r);
    host.rerender();
  };
  const mount = game.content.hulls.get(game.state.hullId)?.extraMounts.find((e) => e.id === s.spot)?.mount ?? 'fixed';
  const short = s.price !== null && s.price > game.state.credits ? s.price - game.state.credits : 0;
  let button: HTMLButtonElement | null = null;
  if (s.price !== null) {
    if (s.blocked === null) {
      button = confirmBtn(SPOT_WORDS.open(s.price), SPOT_WORDS.confirm(s.price), { 'data-open-spot': s.spot }, open, null);
      button.classList.add('ws-go');
    } else {
      const no = s.blocked;
      button = btn(short > 0 ? W.shortBy(short) : W.wontOpen, null, () => refuse(host, button!, { text: short > 0 ? W.noMoney(short) : no, money: short > 0 }), { 'data-open-spot': s.spot, class: 'ws-go no', 'aria-disabled': 'true' });
    }
  }
  return {
    title: W.extraSpot(SPOT_SIDE[mount] ?? 'nose'),
    icon: 'lock',
    list: [h('div', { class: 'ws-words-only', 'data-spot-row': s.spot }, h('p', {}, SPOT_WORDS.text(s.takes)), h('p', { class: 'dim' }, SPOT_WORDS.power), s.blocked ? note(s.blocked, 'warn') : null)],
    act: button === null ? [] : [h('div', { class: 'ws-row' }, button)],
  };
}

// ---------- Buying and fitting ----------

/**
 * Buy (unless owned), then onto the spot: one decision, two real commands. Shared with the sim's card. True when the part
 * is on.
 */
function buyAndFit(host: PanelHost, slotId: string, offer: ModuleOffer, fitVersion: number): boolean {
  const { game } = host;
  const previous = game.state.fit[slotId] ?? null;
  let instance = offer.instance;
  let version = fitVersion;
  if (instance === null) {
    const bought = game.dispatch({ type: 'BuyModule', module: offer.module.id });
    const event = bought.ok ? bought.value.find((e) => e.type === 'ModuleBought') : undefined;
    if (!bought.ok || event?.type !== 'ModuleBought') {
      host.run(bought);
      return false;
    }
    instance = event.instance;
    version = game.state.fitVersion;
  }
  const r = game.dispatch({ type: 'Install', slot: slotId, instance, expectedFitVersion: version });
  const now = game.state.fit[slotId];
  if (r.ok && now !== undefined && now !== previous) host.lastFit = { slot: slotId, previous, fitted: now };
  host.run(r);
  return r.ok;
}

function fitNow(host: PanelHost, button: HTMLElement, slotId: string, offer: ModuleOffer, fitVersion: number, refusal: Refusal | null): void {
  if (refusal !== null) {
    refuse(host, button, refusal);
    return;
  }
  const row = button.closest('.ws-tray')?.querySelector('.ws-part.on .ws-pic')?.getBoundingClientRect() ?? null;
  if (!buyAndFit(host, slotId, offer, fitVersion)) {
    host.rerender();
    return;
  }
  // The tray slides away and the part goes on: the ship is the thing to look at now.
  closeWorkshopTray(host.mem);
  host.setFocus(null);
  host.after(() => showFit(host, slotId, offer.module, row));
  host.rerender();
}

/** The fit's moment on the page as it is now (after the redraw). */
function showFit(host: PanelHost, slotId: string, module: ModuleDef, from: DOMRect | null): void {
  if (live === null || !live.stage.el.isConnected) return;
  const { stage, hull } = live;
  const meta = host.sprite(hull.sprite);
  const slot = hull.slots.find((s) => s.id === slotId);
  const inside = slot?.type === 'utility' || slot?.type === 'sigil';
  const at = inside || meta === null ? null : spotAt(hull, meta, slotId);
  const still = host.menu.reducedMotion() || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The ship is laid out by a ResizeObserver, a moment after this redraw.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!stage.el.isConnected) return;
    playFit(host, stage, { slot: slotId, sprite: module.slotType === 'sigil' ? 'icon.hud.crystal.24' : partSprite(module), at, from: from === null ? null : { left: from.left, top: from.top }, word: inside ? W.installed : W.fitted, still });
    stage.el.closest('.bay')?.querySelector(`.ws-chip[data-socket="${slotId}"]`)?.classList.add('just');
  }));
}

// ---------- Battle sim (M6-SIM-01) ----------

const TRIAL_KEY = 'sim.trial';

/** The trial fit picked in the Workshop (`slot=module`), or none. */
function trialOf(host: PanelHost): TrialFit {
  const raw = host.mem.get(TRIAL_KEY);
  const at = raw?.indexOf('=') ?? -1;
  return raw === undefined || at <= 0 ? {} : { [raw.slice(0, at)]: raw.slice(at + 1) };
}

/** PIP's clip for one of his lines (src/application/pip-voice.ts), cached per content. */
const pipBooks = new WeakMap<object, ReturnType<typeof pipVoiceBook>>();
export function sayPip(host: PanelHost, text: string): void {
  let book = pipBooks.get(host.game.content);
  if (!book) pipBooks.set(host.game.content, (book = pipVoiceBook(pipLines(host.game.content))));
  const clip = pipClipFor(book, text);
  if (clip !== null) host.menu.speak(clip, []);
}

/** The SIM button: the three tiers in the tray (the lesson pointing at it is learned). */
function openSimList(host: PanelHost): void {
  const { game } = host;
  if (!game.state.tutorial.lessons.includes('lesson.sim') && game.content.lessons.some((l) => l.id === 'lesson.sim')) game.dispatch({ type: 'DismissLesson', lesson: 'lesson.sim' });
  host.menu.controlCue('ui.select');
  host.mem.delete(MEM.slot);
  host.mem.set(MEM.mode, 'sim');
  host.setFocus(null);
  host.rerender();
}

/** "Try it" on a part: the sim with that part as the trial fit, and PIP's note about it. */
function pickTrial(host: PanelHost, slot: string, module: string): void {
  host.mem.set(TRIAL_KEY, `${slot}=${module}`);
  sayPip(host, SIM_PIP.trial);
  openSimList(host);
}

/** The sim: the last round's card and the three tiers, the chosen one's words under them, and its buttons. */
function simTray(host: PanelHost, sim: SimPanelView): TrayPage {
  const { game } = host;
  const report = game.simReport;
  const keys = [...(report ? ['sim:card'] : []), ...sim.tiers.map((t) => `sim:${t.tier}`)];
  const fallback = sim.tiers.find((t) => t.opponent !== null);
  const focus = host.focus !== null && keys.includes(host.focus) ? host.focus : report ? 'sim:card' : `sim:${fallback?.tier ?? 'basic'}`;
  const pick = (key: string) => (): void => {
    host.menu.controlCue('ui.select');
    host.setFocus(key);
    host.rerender();
  };
  const row = (key: string, icon: IconName, name: string, line: string, dim: boolean, attrs: Record<string, string>): HTMLElement => {
    const r = partRow({ key, picture: ico(icon, 24), name, line, tag: '', tagClass: '', on: focus === key, attrs, onClick: pick(key) });
    if (dim) r.classList.add('dim');
    return r;
  };
  const list: (HTMLElement | null)[] = [];
  if (report) list.push(row('sim:card', 'journal', SIM_WORDS.lastRound, selectSimCard(game.content, game.state, report.result, report.previous).title, false, { 'data-sim-card': '' }));
  for (const t of sim.tiers) list.push(row(`sim:${t.tier}`, 'attack', t.label, t.sub, t.opponent === null, { 'data-sim-tier': t.tier }));
  if (focus === 'sim:card' && report) {
    const card = simCard(host, report.result, report.previous);
    return { title: SIM_WORDS.head, icon: 'attack', list: [...list, ...card.list], act: card.act };
  }
  const tier = sim.tiers.find((t) => `sim:${t.tier}` === focus) ?? sim.tiers[0]!;
  const trial = sim.trial;
  const start = (): void => {
    const r = game.openSim(tier.tier, trialOf(host));
    if (!r.ok) host.notify(r.detail);
  };
  const blocked = sim.blocked ?? (tier.opponent === null ? SIM_WORDS.empty : null) ?? trial?.blocked ?? null;
  const drop = (): void => {
    host.mem.delete(TRIAL_KEY);
    host.rerender();
  };
  list.push(h('div', { class: 'ws-words-only' }, h('p', { class: 'dim' }, tier.limit), h('p', {}, tier.text), note(trial ? trial.line : SIM_WORDS.asFitted, trial?.blocked ? 'warn' : '', 'sim-fit'), trial ? h('p', { class: 'pip-line' }, h('b', {}, 'PIP '), SIM_PIP.trial) : null, h('p', { class: 'dim' }, SIM_WORDS.rules), trial?.blocked ? note(trial.blocked, 'warn') : null));
  return {
    title: SIM_WORDS.head,
    icon: 'attack',
    list,
    act: [h('div', { class: 'ws-row' }, btn(SIM_WORDS.start, 'attack', start, { id: 'btn-sim-start', class: 'ws-go', 'data-sim-start': tier.tier, disabled: blocked !== null, title: blocked ?? '' }), trial ? btn(SIM_WORDS.dropTrial, null, drop, { id: 'btn-sim-drop-trial', class: 'ws-alt' }) : null)],
  };
}

/** The card at the end of a round (§10), with Buy & fit for a trial part (the normal quote), Again and Done. */
function simCard(host: PanelHost, result: SimResult, previous: SimResult | null): Pick<TrayPage, 'list' | 'act'> {
  const { game } = host;
  const card = selectSimCard(game.content, game.state, result, previous);
  const again = (): void => {
    const r = game.openSim(result.opponent.tier, result.trial);
    if (!r.ok) host.notify(r.detail);
  };
  const offer = card.offer;
  let buy: HTMLButtonElement | null = null;
  if (offer) {
    const refusal = offerRefusal(offer.offer);
    buy = btn(refusal?.label ?? (offer.offer.instance !== null ? W.fit : W.buyFit(offer.offer.price)), null, () => {
      if (refusal !== null) {
        refuse(host, buy!, refusal);
        return;
      }
      host.mem.delete(TRIAL_KEY);
      fitNow(host, buy!, offer.slot, offer.offer, selectWorkshop(game.content, game.state)!.fitVersion, null);
    }, { id: 'btn-sim-buy', 'data-module': offer.offer.module.id, 'data-slot': offer.slot, class: `ws-go${refusal === null ? '' : ' no'}`, ...(refusal === null ? {} : { 'aria-disabled': 'true' }) });
  }
  const done = (): void => {
    closeWorkshopTray(host.mem);
    host.setFocus(null);
    host.rerender();
  };
  return {
    list: [
      h(
        'div',
        { class: 'ws-words-only' },
        h('p', { class: 'dim' }, card.kind),
        h('dl', { class: 'sim-card', id: 'sim-card' }, ...card.facts.flatMap((f) => [h('dt', {}, f.label), h('dd', {}, f.value)])),
        card.since ? note(`${SIM_WORDS.since} ${card.since}`, '', 'sim-since') : null,
        offer ? note(SIM_WORDS.trialFlown(offer.offer.module.name, offer.slot), '', 'sim-trial-note') : null,
        offer?.offer.blocked ? note(offer.offer.blocked, 'warn') : null,
      ),
    ],
    act: [...(buy === null ? [] : [h('div', { class: 'ws-row' }, buy)]), h('div', { class: 'ws-row' }, btn(SIM_WORDS.again, 'attack', again, { id: 'btn-sim-again', class: offer === null ? 'ws-go' : 'ws-alt' }), btn(SIM_WORDS.done, null, done, { id: 'btn-sim-done', class: 'ws-alt' }))],
  };
}
