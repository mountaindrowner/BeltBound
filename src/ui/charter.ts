import { charterOpen, collectionView, cosmeticsView, electiveRecords, leadsView, legacyView, masteryView, specialistsView, type CollectionRow, type LeadsView, type MasteryGoalView, type RewardKind } from '../application/charter-views.ts';
import type { CodexFact } from '../application/menu-views.ts';
import { h } from './dom.ts';
import type { Open, PanelHost } from './panels.ts';
import { lookPicker } from './pilot.ts';
import './charter.css';
import { btn, detailPane, facts, listDetail, listHead, listRow, meter, note, type Fact, type IconName, type TabItem } from './sheet.ts';

/**
 * The endgame's menu pages (M8-ENDGAME U1; docs/design/endgame-side-quests-2026-12.md §2, §4.4, §4.5), the DOM half of
 * src/application/charter-views.ts: Journal > Charter, the Leads block of Journal > Missions, Fleet > Specialists,
 * the Pilot card's title and decal, and Codex > Ships' collection lines. Mobile first in the hub's own list-and-detail
 * layout. The only commands are the Pilot card's SetTitle and SetDecal, sent through the game like every hub button;
 * everything else is read.
 */

type HubOpen = Extract<Open, { kind: 'menu' }>;

// ---------- Journal > Charter ----------

/** Journal's Charter tab, once the charter is open (§4.1; none before). */
export function charterTab(host: PanelHost, o: HubOpen): TabItem | null {
  if (!charterOpen(host.game.state)) return null;
  return { id: 'journal-tab-charter', icon: 'stamp', label: 'Charter', selected: o.sub === 'charter', onClick: () => host.go({ kind: 'menu', tab: 'journal', sub: 'charter' }) };
}

const REWARD_ICON: Record<RewardKind, IconName> = { title: 'person', decal: 'faction', specialist: 'crew', monument: 'building' };

/** A reward's line under its card (U1 labels, candidate). */
function rewardText(kind: RewardKind, name: string): string {
  if (kind === 'title') return `Title: ${name}`;
  if (kind === 'decal') return `Decal: ${name}`;
  if (kind === 'specialist') return `Specialist: ${name}`;
  return `Monument at your first claim: ${name}`;
}

function goalDetail(g: MasteryGoalView): HTMLElement {
  const parts = h(
    'div',
    { class: 'objectives charter-parts' },
    ...g.parts.map((p) =>
      h(
        'div',
        { class: `obj charter-part${p.done ? ' done' : ''}`, 'data-part': `${g.id}/${p.id}` },
        h('span', { class: p.done ? 'good' : 'sub', 'aria-hidden': 'true' }, p.done ? '✓' : '•'),
        h('span', { class: 'grow' }, h('span', {}, p.text), p.done ? h('span', { class: 'sr-only' }, ' (done)') : null, p.need > 1 && !p.done ? meter(p.have / p.need, 'good', true) : null),
      ),
    ),
  );
  const rewards: Fact[] = g.rewards.map((r) => ({ icon: REWARD_ICON[r.kind], text: rewardText(r.kind, r.name), tone: g.done ? 'good' : null, attrs: { 'data-reward': r.id } }));
  return detailPane({
    id: 'charter-detail',
    icon: g.done ? 'objective' : 'stamp',
    title: g.name,
    // U1 labels, candidate.
    kind: g.done ? 'Done' : `${g.partsDone} of ${g.parts.length} done`,
    body: [parts, rewards.length > 0 ? facts(rewards) : null],
  });
}

/** Journal > Charter (§4.1, §4.4): the mastery goals with true numbers and rewards, the legacy plans, the elective records. */
export function charterPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const mastery = masteryView(game.content, game.state);
  const plans = legacyView(game.content, game.state);
  const records = electiveRecords(game.content, game.state);
  const keys = [...mastery.goals.map((g) => `goal:${g.id}`), ...plans.map((p) => `plan:${p.id}`), ...records.map((r) => `elective:${r.id}`)];
  const focus = host.pick(keys);
  const select = (k: string): void => host.select(k);
  const list: HTMLElement[] = [listHead(mastery.goals.length > 0 ? `MASTERY · ${mastery.goalsDone} OF ${mastery.goals.length}` : 'MASTERY')];
  // Empty sections (the content files ship empty until B2): U1 labels, candidate.
  if (mastery.goals.length === 0) list.push(note('No mastery goals in this build yet.'));
  for (const g of mastery.goals) {
    list.push(listRow({ key: `goal:${g.id}`, icon: g.done ? 'objective' : 'stamp', label: g.name, badge: g.done ? '✓' : `${g.partsDone}/${g.parts.length}`, badgeTone: g.done ? 'good' : null, bar: meter(g.partsDone / Math.max(1, g.parts.length), 'good'), attrs: { 'data-goal': g.id } }, focus === `goal:${g.id}`, select));
  }
  list.push(listHead('LEGACY PLANS'));
  if (plans.length === 0) list.push(note('No legacy plans in this build yet.'));
  for (const p of plans) list.push(listRow({ key: `plan:${p.id}`, icon: 'yard', label: p.name, lock: !p.restored, dim: !p.restored, badge: p.restored ? '✓' : null, badgeTone: 'good', attrs: { 'data-plan': p.id } }, focus === `plan:${p.id}`, select));
  list.push(listHead('ELECTIVE RECORDS'));
  if (records.length === 0) list.push(note('No elective runs yet.'));
  for (const r of records) list.push(listRow({ key: `elective:${r.id}`, icon: 'attack', label: r.name, sub: r.line, badge: r.bestTier > 0 ? `T${r.bestTier}` : null, badgeTone: 'gold', attrs: { 'data-elective': r.id } }, focus === `elective:${r.id}`, select));
  let detail: HTMLElement = detailPane({ id: 'charter-detail', icon: 'stamp', title: 'Charter', text: 'Mastery · Legacy plans · Elective records' });
  const goal = mastery.goals.find((g) => `goal:${g.id}` === focus);
  const plan = plans.find((p) => `plan:${p.id}` === focus);
  const record = records.find((r) => `elective:${r.id}` === focus);
  if (goal) detail = goalDetail(goal);
  else if (plan) {
    detail = detailPane({
      id: 'charter-detail',
      icon: 'yard',
      title: plan.name,
      // U1 labels, candidate.
      kind: plan.restored ? 'Restored' : 'Not restored yet',
      body: [facts([{ icon: 'building', text: plan.where }, ...(plan.how ? [{ icon: 'lock' as const, text: plan.how }] : [])])],
    });
  } else if (record) {
    detail = detailPane({ id: 'charter-detail', icon: 'attack', title: record.name, kind: 'Elective records', body: [facts([{ icon: 'objective', text: record.line }])] });
  }
  // The Journal's tab row scrolls on a phone: keep the Charter tab in view while its page shows.
  host.after(() => document.getElementById('journal-tab-charter')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  return listDetail(list, detail, host.showDetail, () => host.toList(), 'charter');
}

// ---------- Journal > Missions: Leads ----------

const LEADS_ALL = 'journal.leads-all';

/** The Leads for Journal > Missions (the first three, or all after "Show all"). */
export function journalLeads(host: PanelHost): LeadsView {
  return leadsView(host.game.content, host.game.state, host.mem.get(LEADS_ALL) === '1');
}

/** The Leads block's rows (after the jobs in hand, before DONE); nothing at all when the content offers no Leads. */
export function leadRows(host: PanelHost, view: LeadsView, focus: string | null): HTMLElement[] {
  if (!view.offered) return [];
  const rows: HTMLElement[] = [listHead(view.heading.toUpperCase())];
  if (view.total === 0) rows.push(note(view.empty, '', 'leads-empty'));
  for (const l of view.shown) {
    rows.push(listRow({ key: `m:${l.id}`, icon: 'talk', label: l.title, sub: l.pinned ? `Pinned · ${l.giver}` : `${l.code} · ${l.giver}`, badgeTone: l.pinned ? 'gold' : null, attrs: { 'data-lead': l.id, 'data-mission': l.id, 'data-text': `${l.code} ${l.title} · lead` } }, focus === `m:${l.id}`, (k) => host.select(k)));
  }
  if (view.showAll !== null) {
    rows.push(listRow({ key: 'leads:all', icon: 'journal', label: view.showAll, dim: true, attrs: { id: 'btn-leads-all' } }, false, () => {
      host.mem.set(LEADS_ALL, '1');
      host.rerender();
    }));
  }
  return rows;
}

// ---------- Fleet > Specialists ----------

/** Fleet's two tabs: the ships, and the specialists (§4.5). */
export function fleetTabs(host: PanelHost, o: HubOpen): TabItem[] {
  const go = (sub: string) => (): void => host.go({ kind: 'menu', tab: 'fleet', sub });
  const view = specialistsView(host.game.content, host.game.state);
  return [
    { id: 'fleet-tab-ships', icon: 'fleet', label: 'Ships', selected: o.sub !== 'specialists', onClick: go('ships') },
    { id: 'fleet-tab-specialists', icon: 'crew', label: view.heading, selected: o.sub === 'specialists', onClick: go('specialists'), aria: view.active.length > 0 ? `${view.heading} (${view.active.length})` : view.heading },
  ];
}

/** Fleet > Specialists: who works for you, what each does, with its true numbers; how many are still to earn. */
export function specialistsPage(host: PanelHost): HTMLElement {
  const { game } = host;
  const view = specialistsView(game.content, game.state);
  const focus = host.pick(view.active.map((s) => s.id));
  const list: HTMLElement[] = [listHead(view.heading.toUpperCase())];
  // U1 labels, candidate.
  if (view.active.length === 0) list.push(note('No specialists yet. Mastery goals and some side jobs bring them.'));
  for (const s of view.active) list.push(listRow({ key: s.id, icon: 'crew', label: s.name, sub: s.effects.join(' · '), attrs: { 'data-specialist': s.id } }, focus === s.id, (k) => host.select(k)));
  if (view.toEarn > 0) list.push(listRow({ key: 'specialists:more', icon: 'lock', label: `${view.toEarn} still to earn`, dim: true }, false, () => undefined));
  const s = view.active.find((x) => x.id === focus);
  const detail = s
    ? detailPane({ id: 'specialist-detail', icon: 'crew', title: s.name, kind: 'Working for you', text: s.description, body: [facts(s.effects.map((e) => ({ icon: 'credits' as const, text: e, tone: 'good' as const })))] })
    : detailPane({ id: 'specialist-detail', icon: 'crew', title: view.heading, text: 'They work for you everywhere, all the time. Nothing to switch on.' });
  return listDetail(list, detail, host.showDetail, () => host.toList());
}

// ---------- The Pilot card: title and decal ----------

const LOOK = 'ship.pilot-look';

/** The title beside the pilot's name, or null. */
export function pilotTitle(host: PanelHost): string | null {
  return cosmeticsView(host.game.content, host.game.state).titleName;
}

/**
 * Under the Pilot card: "Title: …" and "Decal: …", each opening its picker; a pick sends SetTitle or SetDecal and
 * the command's answer is reported as for every hub button. Left out for a kind the content does not list.
 */
export function pilotLooks(host: PanelHost): HTMLElement | null {
  const { game } = host;
  const view = cosmeticsView(game.content, game.state);
  if (view.title.empty && view.decal.empty) return null;
  const open = host.mem.get(LOOK);
  const done = (): void => {
    host.mem.delete(LOOK);
    host.rerender();
  };
  if (open === 'title' && !view.title.empty) return lookPicker('title', view.title.label, view.title.options, (title) => host.run(game.dispatch({ type: 'SetTitle', title })), done);
  // The decal is drawn on the ship you fly by A1's renderer; here it is named.
  if (open === 'decal' && !view.decal.empty) return lookPicker('decal', view.decal.label, view.decal.options, (decal) => host.run(game.dispatch({ type: 'SetDecal', decal })), done);
  const show = (kind: string) => (): void => {
    host.mem.set(LOOK, kind);
    host.rerender();
  };
  return h(
    'div',
    { class: 'pilot-look-btns' },
    view.title.empty ? null : btn(view.title.label, 'person', show('title'), { id: 'btn-pilot-title' }),
    view.decal.empty ? null : btn(view.decal.label, 'faction', show('decal'), { id: 'btn-pilot-decal' }),
  );
}

// ---------- Codex > Ships: the collection ----------

/** Each known hull's collection row by hull id (count owned, first source, liveries worn). */
export function collectionRows(host: PanelHost): ReadonlyMap<string, CollectionRow> {
  return new Map(collectionView(host.game.content, host.game.state).map((r) => [r.hull, r]));
}

/** A hull's collection lines for its Codex entry (first source; liveries of the ones you own). */
export function collectionFacts(row: CollectionRow | undefined): CodexFact[] {
  if (!row) return [];
  return [...(row.source ? [{ icon: 'ship' as const, text: row.source }] : []), ...(row.liveries ? [{ icon: 'hangar' as const, text: row.liveries }] : [])];
}
