import { SIM_HZ } from '../domain/clock.ts';
import type { Content, EnemyDef } from '../domain/content-types.ts';
import { falserockToast } from './falserock-views.ts';
import { catalogueCount, catalogueEntryOf, nestOfGroup, sensorsFouled, shellUp, sporesBurning, wildTrigger } from '../domain/fauna.ts';
import { hostileById } from '../domain/hostiles.ts';
import { agitationPermille, coreGuarded, guardingLimb, limbsBroken, limbsOut, noduleAt, noduleResonance, nodulesHere, pacifyProgress, partOf } from '../domain/parts.ts';
import { deepScanBlocker, deepScanRange, deepScanTicks } from '../domain/scanner.ts';
import type { EnemyState, GameEvent, GameState } from '../domain/state.ts';
import { consoleAt, powerBlocker, sentryOf, vaultsIn } from '../domain/vaults.ts';

/**
 * Read-only views of chapter 6's mechanics for the HUD, the target card and the renderer (M4-17b). Every rule comes
 * from the domain function the command uses (deepScanBlocker, powerBlocker, wildTrigger, coreGuarded, guardingLimb,
 * noduleResonance, pacifyProgress); nothing is re-derived here. Words, never colour alone. Re-exported by
 * src/application/selectors.ts.
 */

const ordinal = (n: number): string => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

/** A button the target card shows (structurally the selectors' ContextAction). */
export interface Chapter6Action {
  readonly kind: 'deep-scan' | 'power' | 'none';
  readonly label: string;
  readonly enabled: boolean;
  readonly reason: string;
  /** How far a focused scan has come, 0..1 (the HUD's progress ring). */
  readonly progress?: number;
}

/** The focused-scan button for a creature, a nodule or a console: SCAN, or SCANNING with its progress (and why it holds). */
export function focusScanAction(content: Content, state: GameState, target: string, label: string): Chapter6Action | null {
  const deep = state.scanner.deep;
  if (deep !== null && deep.target === target) {
    const resonance = noduleResonance(content, state, target);
    const need = resonance?.ticks ?? deepScanTicks(content, state);
    const pct = Math.floor((deep.ticks * 100) / need);
    const progress = Math.min(1, deep.ticks / need);
    if (resonance !== null && !resonance.ringing) return { kind: 'deep-scan', label: `SCAN ${pct}% · WAIT`, enabled: false, reason: 'It rings only while it chimes: hold close, the scan resumes at the next chime', progress };
    return { kind: 'deep-scan', label: `SCANNING ${pct}%`, enabled: false, reason: resonance !== null ? 'Ringing: hold steady' : 'Hold steady: focused scan in progress', progress };
  }
  const blocker = deepScanBlocker(content, state, target);
  if (blocker === 'nothing-to-learn' || blocker === 'docked' || blocker === 'no-target') return null;
  if (blocker === 'fouled') return { kind: 'deep-scan', label, enabled: false, reason: `Scanner fouled by spores: ${Math.ceil((state.systems.spores.sensorsUntilTick - state.tick) / SIM_HZ)}s` };
  if (blocker === 'out-of-range') return { kind: 'deep-scan', label, enabled: false, reason: `Get within ${deepScanRange(content, state, target)} to scan` };
  // The hull's own rule may make it quicker (M7-ROSTER-02-BELL): the time the scan itself counts to.
  const ticks = deepScanTicks(content, state) / SIM_HZ;
  const secs = `${Number.isInteger(ticks) ? ticks : ticks.toFixed(1)} s`;
  const reason = noduleAt(content, state, target) !== null ? 'Reads only while it chimes (its telegraph)' : consoleAt(content, state, target) !== null ? `${secs} · reads where its glyph falls in the sequence` : `${secs} · read it for the Farwatch catalogue`;
  return { kind: 'deep-scan', label, enabled: true, reason };
}

/** A wild creature's state in words: what it is doing and why (resting, roused by heat, guarding its nest, going home). */
export function faunaLine(content: Content, state: GameState, enemy: EnemyState): string | null {
  const def = content.enemies.get(enemy.def)!;
  const nestId = nestOfGroup(enemy.group);
  const nest = nestId === null ? undefined : content.fauna.nests.get(nestId);
  if (def.wildlife === null || !nest) return null;
  const w = def.wildlife;
  const temper = w.temper === 'swarm' ? `drawn to heat over ${w.heat!.atHeat}` : w.temper === 'territorial' ? 'guards its reef' : 'harmless unless shot';
  const why = wildTrigger(state, def, enemy, nest);
  const mood =
    enemy.mode === 'idle' ? 'resting'
    : enemy.mode === 'flee' ? 'calming, going home'
    : why === 'heat' ? 'ROUSED by your heat: cool down or leave'
    : why === 'nest' ? 'ROUSED: you are at its nest; back off'
    : why === 'provoked' ? 'ROUSED: you shot it'
    : 'roused';
  const shell = w.shell === null ? '' : shellUp(def, enemy, state.tick) ? ' · Shell faces you: flank it, or crack it with kinetic fire' : ` · SHELL CRACKED ${Math.ceil((enemy.generatorDownUntilTick - state.tick) / SIM_HZ)}s`;
  const spores = w.spores === null ? '' : ' · Spore bursts burn and foul scanners';
  return `Wild · ${temper} · ${mood}${shell}${spores}`;
}

/** The Glassmother's standing note: limbs between the guns and its core, and how far the calm route has come. */
export function partsNote(content: Content, state: GameState, def: EnemyDef, boss: EnemyState): string | null {
  if (boss.encounter === null || (def.parts === null && def.pacify === null)) return null;
  const parts: string[] = [];
  if (def.parts !== null) {
    const { broken, of } = limbsBroken(content, state, boss.encounter);
    parts.push(broken < of ? `LIMBS ${of - broken}/${of} STANDING: guns on the core strike the nearest limb` : 'LIMBS BROKEN: the core is open');
  }
  const p = pacifyProgress(content, state, boss);
  if (p !== null) parts.push(`CALM IT: nodules read ${p.nodules}/${p.nodulesOf}, beacons dark ${p.beacons}/${p.beaconsOf}`);
  return parts.join(' · ');
}

/** The same standing note in banner words: "LIMBS 3/4", "CORE OPEN", "CALM 1/3 · 0/3" (nodules read, beacons dark). */
export function partsNoteShort(content: Content, state: GameState, def: EnemyDef, boss: EnemyState): string | null {
  if (boss.encounter === null || (def.parts === null && def.pacify === null)) return null;
  const parts: string[] = [];
  if (def.parts !== null) {
    const { broken, of } = limbsBroken(content, state, boss.encounter);
    parts.push(broken < of ? `LIMBS ${of - broken}/${of}` : 'CORE OPEN');
  }
  const p = pacifyProgress(content, state, boss);
  if (p !== null) parts.push(`CALM ${p.nodules}/${p.nodulesOf} · ${p.beacons}/${p.beaconsOf}`);
  return parts.join(' · ');
}

/** The telegraph line while it chimes, with the calm route's cue when a nodule is still unread. */
export function partsTelegraph(content: Content, state: GameState, telegraph: string, boss: EnemyState): string {
  const p = pacifyProgress(content, state, boss);
  return p !== null && p.nodules < p.nodulesOf ? `${telegraph} · NODULES RINGING` : telegraph;
}

/** What a limb, a beacon or a vault sentry is, for the target card. */
export function partLine(content: Content, state: GameState, enemy: EnemyState): string | null {
  const p = partOf(enemy.group);
  const boss = p === null ? null : hostileById(state, p.boss);
  if (p !== null && boss !== null) {
    const def = content.enemies.get(boss.def)!;
    if (p.kind === 'limb') {
      const limb = def.parts?.limbs.find((l) => l.id === p.part);
      const guarding = guardingLimb(state, boss.id)?.id === enemy.id ? ' · YOUR GUNS ARE ON THIS LIMB' : '';
      return `${limb?.name ?? 'Limb'} of the ${def.name} · breaking every limb opens its core${guarding}`;
    }
    const b = def.pacify?.beacons.find((x) => x.id === p.part);
    const agitation = Math.round((def.pacify?.agitationPermille ?? 0) / 10);
    return `${b?.name ?? 'Beacon'} · drives the ${def.name} (+${agitation}% each) · an EMP (ion) knocks it out for good`;
  }
  const sentry = sentryOf(enemy.group);
  if (sentry !== null) return 'Vault sentry · holds its post · an EMP (ion) knocks it out for good; a surge reboots it';
  return null;
}

/** The nodule target card. */
export function noduleTargetView(content: Content, state: GameState, target: string): { id: string; name: string; detail: string; distance: number; x: number; y: number; radius: number; ringing: boolean; scan: Chapter6Action | null } | null {
  const n = noduleAt(content, state, target);
  if (n === null) return null;
  const resonance = noduleResonance(content, state, target)!;
  const d = Math.hypot(state.ship.x - n.x, state.ship.y - n.y);
  const detail = n.known ? 'Resonant nodule · read' : `Resonant nodule · ${resonance.ringing ? 'RINGING NOW' : 'silent: it rings while the creature chimes'} · ${Math.round(resonance.ticks / SIM_HZ)} s of ringing to read`;
  return { id: target, name: n.name, detail, distance: Math.max(0, Math.round(d - deepScanRange(content, state, target))), x: n.x, y: n.y, radius: 8, ringing: !n.known && resonance.ringing, scan: focusScanAction(content, state, target, 'SCAN NODULE') };
}

/** The console target card: its glyph, its place if scanned, lit or dark, and the ROUTE POWER button (the command's rule). */
export function consoleTargetView(content: Content, state: GameState, target: string): { id: string; name: string; detail: string; distance: number; x: number; y: number; radius: number; lit: boolean; glyph: { word: string; vault: string }; power: Chapter6Action; scan: Chapter6Action | null } | null {
  const c = consoleAt(content, state, target);
  if (c === null) return null;
  const d = Math.hypot(state.ship.x - c.console.x, state.ship.y - c.console.y);
  const place = c.known ? `${ordinal(c.place)} in the sequence` : 'place unknown: deep scan its glyph';
  const lit = c.vault.status === 'open' ? 'the seal is open' : c.lit ? 'LIT' : 'dark';
  const blocked = c.vault.status === 'open' || c.lit ? null : powerBlocker(content, state, c.def.id, c.console.id);
  const power: Chapter6Action = c.vault.status === 'open' || c.lit ? { kind: 'none', label: '', enabled: false, reason: '' } : { kind: 'power', label: 'ROUTE POWER', enabled: blocked === null, reason: blocked ?? (c.known ? `Power the ${ordinal(c.place)} console` : 'Unknown place: a wrong console surges and resets the others') };
  return { id: target, name: c.console.name, lit: c.lit, detail: `${c.def.name} · glyph ${c.console.glyph} · ${place} · ${lit} · ${c.vault.lit.length}/${c.def.consoles.length} lit`, distance: Math.max(0, Math.round(d - c.def.reach)), x: c.console.x, y: c.console.y, radius: 16, glyph: { word: c.console.glyph, vault: c.def.id }, power, scan: focusScanAction(content, state, target, 'SCAN GLYPH') };
}

/** The vault's status for the HUD objective strip while you are inside it and it is shut: lit consoles and the known order, in words and marks. */
export function vaultLine(content: Content, state: GameState): string | null {
  if (state.dockedAt !== null) return null;
  for (const { def, vault } of vaultsIn(content, state)) {
    if (Math.hypot(state.ship.x - def.x, state.ship.y - def.y) > def.radius) continue;
    // Open, the puzzle is done: the strip goes back to the mission (chapter 6.3 next sends you into the Heart).
    if (vault.status === 'open') continue;
    const order = def.sequence.map((id, i) => {
      const known = state.flags[`revealed.${def.id}.${id}`] === true;
      const c = def.consoles.find((x) => x.id === id)!;
      return known ? `${i + 1} ${c.glyph}${vault.lit.includes(id) ? ' lit' : ''}` : `${i + 1} ?`;
    });
    const down = vault.down.length > 0 ? ` · sentries down ${vault.down.length}/${def.sentries.length}` : '';
    return `${def.name} · ${vault.lit.length}/${def.consoles.length} lit · order: ${order.join(', ')}${vault.surges > 0 ? ` · surges ${vault.surges}` : ''}${down}`;
  }
  return null;
}

/** The spores alert for the HUD (words and a countdown). */
export function sporesAlert(state: GameState): string | null {
  const parts: string[] = [];
  if (sporesBurning(state)) parts.push(`SPORES BURNING ${Math.ceil((state.systems.spores.untilTick - state.tick) / SIM_HZ)}s`);
  if (sensorsFouled(state)) parts.push(`SCANNER FOULED ${Math.ceil((state.systems.spores.sensorsUntilTick - state.tick) / SIM_HZ)}s`);
  return parts.length === 0 ? null : parts.join(' · ');
}

/** The FIRE button's reason at a core its limbs guard. */
export function guardedReason(state: GameState, def: EnemyDef, boss: EnemyState): string | null {
  if (!coreGuarded(def, state, boss)) return null;
  return `Guns strike the nearest limb (${limbsOut(state, boss.id).length} standing)`;
}

/** A creature's catalogue scan button (SCAN · catalogue), when it has an entry and has not been read this visit. */
export function organismAction(content: Content, state: GameState, enemy: EnemyState): Chapter6Action | null {
  if (catalogueEntryOf(content, enemy.def) === null) return null;
  return focusScanAction(content, state, enemy.id, state.flags[catalogueEntryOf(content, enemy.def)!.id] === true ? 'SCAN' : 'SCAN · NEW');
}

// ---------- For the renderer ----------

export interface NacreMarks {
  /** Nodules on the boss fighting now: where, read or not, ringing now. */
  readonly nodules: readonly { readonly id: string; readonly x: number; readonly y: number; readonly known: boolean; readonly ringing: boolean }[];
  /** Vault consoles here: their sprite, lit, their place if known (0 = unknown), within reach. */
  readonly consoles: readonly { readonly id: string; readonly sprite: string; readonly x: number; readonly y: number; readonly lit: boolean; readonly place: number; readonly reach: number; readonly inReach: boolean }[];
  /** Vault seals here: the sprite it shows now, shut (solid) or open. */
  readonly seals: readonly { readonly vault: string; readonly sprite: string; readonly x: number; readonly y: number; readonly radius: number; readonly open: boolean }[];
  /** Beacons knocked out in the arena of the boss fighting now (drawn dark at their places). */
  readonly darkBeacons: readonly { readonly x: number; readonly y: number }[];
  /** Agitation from standing beacons, permille over 1000 (0 = none), for a shimmer on the boss. */
  readonly agitation: number;
  /** Creatures calmed for good in this sector (the pacify route), resting at their posts in their pacified art. */
  readonly resting: readonly { readonly encounter: string; readonly x: number; readonly y: number; readonly sprite: string }[];
}

export function nacreMarks(content: Content, state: GameState): NacreMarks {
  const boss = state.encounter.enemy;
  const def = boss === null ? null : content.enemies.get(boss.def)!;
  const nodules = boss === null ? [] : nodulesHere(content, state).map((n) => ({ ...n, ringing: noduleResonance(content, state, n.id)?.ringing === true }));
  const consoles = vaultsIn(content, state).flatMap(({ def: v, vault }) =>
    v.consoles.map((c) => ({ id: `${v.id}.console.${c.id}`, sprite: v.look.console, x: c.x, y: c.y, lit: vault.lit.includes(c.id), place: state.flags[`revealed.${v.id}.${c.id}`] === true ? v.sequence.indexOf(c.id) + 1 : 0, reach: v.reach, inReach: Math.hypot(state.ship.x - c.x, state.ship.y - c.y) <= v.reach })),
  );
  const seals = vaultsIn(content, state).map(({ def: v, vault }) => ({ vault: v.id, sprite: vault.status === 'open' ? v.look.sealOpen : v.look.seal, x: v.door.x, y: v.door.y, radius: v.door.radius, open: vault.status === 'open' }));
  const darkBeacons: { x: number; y: number }[] = [];
  if (boss !== null && def?.pacify && boss.encounter !== null) {
    const post = state.encounter.scripted.find((e) => e.id === boss.encounter);
    if (post) for (const b of def.pacify.beacons) if (state.flags[`beacon.${boss.encounter}.${b.id}`]) darkBeacons.push({ x: post.x + b.x, y: post.y + b.y });
  }
  const agitation = boss === null || def === null ? 0 : agitationPermille(content, state, def, boss) - 1000;
  // A calmed creature is not an enemy any more (it leaves the state); it rests where content posted it.
  const resting = [...content.missions.values()]
    .flatMap((m) => [...m.startEffects, ...m.stages.flatMap((st) => [...st.effects, ...st.routes.flatMap((r) => r.effects)]), ...m.rewards])
    .flatMap((e) => (e.type === 'encounter' && e.sector === state.sectorId && state.flags[`pacified.${e.id}`] === true && content.enemies.get(e.enemy)?.pacify ? [{ encounter: e.id, x: e.x, y: e.y, sprite: `${content.enemies.get(e.enemy)!.sprite}.pacified` }] : []));
  return { nodules, consoles, seals, darkBeacons, agitation, resting };
}

/** A limb sprite turns outward from the body: the extra rotation for a limb (0 for anything else). */
export function limbTurn(content: Content, state: GameState, enemy: EnemyState): number {
  const p = partOf(enemy.group);
  if (p === null || p.kind !== 'limb') return 0;
  const boss = hostileById(state, p.boss);
  const limb = boss === null ? undefined : content.enemies.get(boss.def)?.parts?.limbs.find((l) => l.id === p.part);
  return limb ? Math.atan2(limb.x, -limb.y) : 0;
}

/** Which art state the Glassmother shows: telegraph, damaged (two limbs broken or under half its core) or base. */
export function glassFrame(content: Content, state: GameState, boss: EnemyState): 'base' | 'telegraph' | 'damaged' | null {
  const def = content.enemies.get(boss.def)!;
  if (def.parts === null || boss.encounter === null) return null;
  const phase = def.boss?.phases[Math.min(boss.phase, def.boss.phases.length - 1)];
  if (phase && boss.mode === 'attack' && boss.cycle < phase.rhythm.charge && state.tick >= boss.regroupUntilTick) return 'telegraph';
  const { broken } = limbsBroken(content, state, boss.encounter);
  return broken >= 2 || boss.hull * 2 < def.hull * 1000 ? 'damaged' : 'base';
}

/**
 * Toasts for chapter 6's mechanics (M4-17c): what a focused scan taught (the Farwatch catalogue's heat and defences
 * lines), a probe handed over, a limb broken, a nodule read, a beacon dark, a console's glyph read or lit, a surge, the
 * seal opening and a sentry down. Pure: the words from the event and the state after it; null for an event that says
 * nothing here.
 */
export function chapter6Toast(content: Content, state: GameState, e: GameEvent): { readonly text: string; readonly ms: number; readonly short?: string } | null {
  switch (e.type) {
    case 'OrganismScanned': {
      const entry = content.fauna.catalogue.get(e.entry);
      if (!entry) return null;
      if (!e.first) return { text: `Read: ${entry.name}, already in the Farwatch catalogue.`, ms: 2200 };
      return { text: `Farwatch catalogue: ${entry.name} (${catalogueCount(content, state)}/${content.fauna.catalogue.size}). ${entry.heat} ${entry.defences}`, ms: 7000, short: `Catalogued · ${entry.name}` };
    }
    case 'Rescued': {
      const where = [...content.sectors.values()].flatMap((s) => s.stations).find((s) => s.id === e.station)?.name ?? 'the station';
      const what = [...content.sectors.values()].flatMap((s) => s.landmarks).find((l) => l.id === e.landmark)?.name ?? 'The rescue';
      return { text: `${what} handed over at ${where}.`, ms: 3500 };
    }
    case 'LimbBroken':
      return { text: e.broken < e.of ? `Limb broken: ${e.broken} of ${e.of}. Her core is guarded while one stands.` : `All ${e.of} limbs broken: her core is open.`, ms: 3000, short: e.broken < e.of ? `Limb broken · ${e.broken}/${e.of}` : 'Limbs broken · core open' };
    case 'NoduleScanned':
      return { text: e.scanned < e.of ? `Nodule read: ${e.scanned} of ${e.of}. The next rings at her next chime.` : `All ${e.of} nodules read.`, ms: 3000, short: `Nodule read · ${e.scanned}/${e.of}` };
    case 'BeaconDown':
      return { text: `Meridian beacon dark: ${e.down} of ${e.of}.`, ms: 3000, short: `Beacon dark · ${e.down}/${e.of}` };
    case 'GlyphRevealed': {
      const c = content.vaults.get(e.vault)?.consoles.find((x) => x.id === e.console);
      return c ? { text: `Glyph read: ${c.glyph}, the ${c.name.toLowerCase()}, is ${ordinal(e.place)} in the sequence.`, ms: 3500 } : null;
    }
    case 'VaultConsolePowered': {
      if (e.lit >= e.of) return null;
      const c = content.vaults.get(e.vault)?.consoles.find((x) => x.id === e.console);
      return { text: `${c?.name ?? 'Console'} lit: ${e.lit} of ${e.of}.`, ms: 2500 };
    }
    case 'VaultSurge':
      return { text: 'Wrong console: the vault surges. Every console is dark and the sentries wake. Nothing is lost: begin again.', ms: 5000, short: 'Surge · consoles reset' };
    case 'VaultOpened':
      return { text: `The ${content.vaults.get(e.vault)?.name ?? 'vault'} opens: the seal parts and its sentries stand down.`, ms: 4500 };
    case 'SentryDown':
      return { text: `Sentry ${e.how === 'emp' ? 'knocked dark' : 'destroyed'}: ${e.down} of ${e.of}.`, ms: 2500, short: `Sentry down · ${e.down}/${e.of}` };
    default:
      // The Falserocks (M6-FAUNA-MIMIC) speak through the same channel.
      return falserockToast(content, state, e);
  }
}

/** A creature's scripted ending in words (the Glassmother, the Comet Maw), or null for anything that is not a creature. */
export function creatureEndToast(content: Content, def: string, outcome: 'destroyed' | 'captured' | 'surrendered' | 'stood-down' | 'decoyed' | 'pacified'): string | null {
  const d = content.enemies.get(def);
  if (!d?.creature) return null;
  if (outcome === 'pacified') return `The ${d.name} quiets, and rests.`;
  if (outcome === 'decoyed') return `The ${d.name} turns for the lure and leaves you be.`;
  if (outcome === 'destroyed') return `The ${d.name} is down.`;
  return `The ${d.name} withdraws.`;
}

