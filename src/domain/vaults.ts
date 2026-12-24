import type { Content, VaultDef } from './content-types.ts';
import { applyBlow } from './damage.ts';
import { freshEnemy, MAX_WING, withdrawGroup } from './hostiles.ts';
import type { EnemyState, GameEvent, GameState, VaultState } from './state.ts';
import { shipStats } from './stats.ts';
import { playerDefences } from './systems.ts';

/**
 * Ancient vaults navigated by ship (M4-17b; masterplan 6.3 Silent Vault: "ship-based navigation (no walkable
 * interior); route power among three consoles, use scanner to reveal sequence, survive or disable sentries"). Content
 * in content/vaults.json, armed by the `vault` effect; another vault (chapter 8) is only more content.
 *
 * The puzzle is deterministic and never timed. The seal opens once every console has been powered in the vault's
 * sequence: fly within reach of a console and ROUTE POWER to it (`RouteVaultPower`). A deep scan of a console reveals
 * its place in the sequence (`revealed.<vault>.<console>`), so a careful pilot never guesses. The wrong console
 * surges: every console goes dark, every sentry reboots and the ship takes a jolt; the attempt starts again at once.
 * Nothing is lost and nothing locks: failure is always recoverable.
 *
 * Sentries are Meridian constructs that hold their slots inside the vault (group `vault:<vault>:<slot>`) and fire on
 * a ship within range. Knocked out (an EMP fills their disable meter, or they are destroyed) they stay down until a
 * surge reboots them. They leave the wing when you leave the vault and come back (those not down) when you return.
 */

export const vaultGroup = (vault: string, slot: number): string => `vault:${vault}:${slot}`;
export function sentryOf(group: string | null): { readonly vault: string; readonly slot: number } | null {
  if (group === null || !group.startsWith('vault:')) return null;
  const rest = group.slice('vault:'.length);
  const at = rest.lastIndexOf(':');
  const slot = Number(rest.slice(at + 1));
  return at < 0 || !Number.isSafeInteger(slot) ? null : { vault: rest.slice(0, at), slot };
}

export const consoleTarget = (vault: string, console: string): string => `${vault}.console.${console}`;
export const revealedFlag = (vault: string, console: string): string => `revealed.${vault}.${console}`;
export const openedFlag = (vault: string): string => `opened.${vault}`;

export function vaultOf(state: GameState, id: string): VaultState | null {
  return state.vaults.find((v) => v.id === id) ?? null;
}

/** Armed or opened vaults in this sector, with their definitions. */
export function vaultsIn(content: Content, state: GameState, sectorId = state.sectorId): { def: VaultDef; vault: VaultState }[] {
  return state.vaults.flatMap((v) => {
    const def = content.vaults.get(v.id);
    return def && def.sector === sectorId ? [{ def, vault: v }] : [];
  });
}

/** Seals still shut in a sector: obstacles for ships (world-step, hostiles). */
export function sealedDoors(content: Content, state: GameState, sectorId = state.sectorId): { x: number; y: number; radius: number }[] {
  return vaultsIn(content, state, sectorId).filter((x) => x.vault.status !== 'open').map((x) => ({ x: x.def.door.x, y: x.def.door.y, radius: x.def.door.radius }));
}

/** A console target in this sector: its vault, its definition, whether it is lit and whether its place is known. */
export function consoleAt(content: Content, state: GameState, target: string | null): { def: VaultDef; vault: VaultState; console: VaultDef['consoles'][number]; lit: boolean; place: number; known: boolean } | null {
  if (target === null) return null;
  for (const { def, vault } of vaultsIn(content, state)) {
    if (!target.startsWith(`${def.id}.console.`)) continue;
    const c = def.consoles.find((x) => consoleTarget(def.id, x.id) === target);
    if (!c) return null;
    return { def, vault, console: c, lit: vault.lit.includes(c.id), place: def.sequence.indexOf(c.id) + 1, known: state.flags[revealedFlag(def.id, c.id)] === true };
  }
  return null;
}

export function armVault(content: Content, state: GameState, id: string, events: GameEvent[]): GameState {
  if (!content.vaults.has(id) || vaultOf(state, id) !== null) return state;
  events.push({ type: 'VaultArmed', vault: id });
  return { ...state, vaults: [...state.vaults, { id, status: 'armed', lit: [], surges: 0, down: [] }] };
}

/** Stand a vault down: an armed one goes quiet (its record goes, sentries leave); an opened one stays open. */
export function stopVault(state: GameState, id: string, events: GameEvent[]): GameState {
  const v = vaultOf(state, id);
  if (v === null || v.status === 'open') return state;
  events.push({ type: 'VaultStood', vault: id });
  const s = withdrawGroup(state, (g) => sentryOf(g)?.vault === id, events);
  return { ...s, vaults: s.vaults.filter((x) => x.id !== id) };
}

/** Why power cannot be routed to this console now (the words for it), or null. Shared by the command and the HUD. */
export function powerBlocker(content: Content, state: GameState, vaultId: string, consoleId: string): string | null {
  const def = content.vaults.get(vaultId);
  const v = vaultOf(state, vaultId);
  if (!def || v === null) return 'No vault answers here';
  if (state.dockedAt !== null) return 'Undock first';
  if (state.sectorId !== def.sector) return `The ${def.name} is in another sector`;
  if (v.status === 'open') return `The ${def.name} is already open`;
  const c = def.consoles.find((x) => x.id === consoleId);
  if (!c) return 'No such console';
  if (v.lit.includes(c.id)) return `The ${c.name} is already lit`;
  const d = Math.hypot(state.ship.x - c.x, state.ship.y - c.y);
  if (d > def.reach) return `Fly within ${def.reach} of the ${c.name}`;
  return null;
}

/**
 * Route power to a console (the command, after `powerBlocker`): the next in the sequence lights (the last opens the
 * seal: its sentries stand down); any other surges (all dark, sentries rebooted, the ship jolted).
 */
export function routePower(content: Content, state: GameState, vaultId: string, consoleId: string, events: GameEvent[]): GameState {
  const def = content.vaults.get(vaultId)!;
  const v = vaultOf(state, vaultId)!;
  const withVault = (s: GameState, next: VaultState): GameState => ({ ...s, vaults: s.vaults.map((x) => (x.id === vaultId ? next : x)) });
  if (def.sequence[v.lit.length] === consoleId) {
    const lit = [...v.lit, consoleId];
    events.push({ type: 'VaultConsolePowered', vault: vaultId, console: consoleId, lit: lit.length, of: def.consoles.length });
    if (lit.length < def.consoles.length) return withVault(state, { ...v, lit });
    events.push({ type: 'VaultOpened', vault: vaultId });
    const opened = withVault({ ...state, flags: { ...state.flags, [openedFlag(vaultId)]: true } }, { ...v, lit, status: 'open' });
    return withdrawGroup(opened, (g) => sentryOf(g)?.vault === vaultId, events);
  }
  const surges = v.surges + 1;
  events.push({ type: 'VaultSurge', vault: vaultId, console: consoleId, surges });
  let s = withVault(state, { ...v, lit: [], surges, down: [] });
  if (def.surgeDamage > 0) {
    const stats = shipStats(content, s);
    const blow = applyBlow(def.surgeDamage, s.combat, playerDefences(content, stats, s.systems));
    s = { ...s, combat: { ...s.combat, shield: blow.shield, hull: Math.max(1000, blow.hull), lastHitTick: s.tick } };
    events.push({ type: 'ShipHit', shield: blow.toShield, hull: blow.toHull });
  }
  return s;
}

/** A sentry slot knocked out for good (until a surge). */
export function sentryDown(state: GameState, enemy: EnemyState, how: 'emp' | 'destroyed', content: Content, events: GameEvent[]): GameState {
  const at = sentryOf(enemy.group);
  const v = at === null ? null : vaultOf(state, at.vault);
  if (at === null || v === null || v.down.includes(at.slot)) return state;
  const down = [...v.down, at.slot].sort((a, b) => a - b);
  events.push({ type: 'SentryDown', vault: at.vault, slot: at.slot, down: down.length, of: content.vaults.get(at.vault)?.sentries.length ?? down.length, how });
  return { ...state, vaults: state.vaults.map((x) => (x.id === at.vault ? { ...x, down } : x)) };
}

/**
 * Per tick, before combat: an armed vault's sentries stand at their slots while the ship is inside it (those not down),
 * and leave when it goes (docked, out of the vault) or the vault opens. A vault that wakes on a surge (`wake: 'surge'`)
 * keeps them asleep until a wrong console has surged.
 */
export function stepVaults(content: Content, state: GameState, events: GameEvent[]): GameState {
  let s = state;
  for (const { def, vault } of vaultsIn(content, state)) {
    // A vault that wakes on a surge keeps its sentries asleep until the first wrong console (M8-ENDGAME B1).
    const awake = def.wake === 'enter' || vault.surges > 0;
    const inside = s.dockedAt === null && vault.status === 'armed' && awake && Math.hypot(s.ship.x - def.x, s.ship.y - def.y) <= def.radius;
    const group = (g: string | null): boolean => sentryOf(g)?.vault === def.id;
    if (!inside) {
      if (s.encounter.wing.some((e) => group(e.group))) s = withdrawGroup(s, group, events);
      continue;
    }
    def.sentries.forEach((slot, i) => {
      const key = vaultGroup(def.id, i);
      const now = vaultOf(s, def.id)!;
      if (now.down.includes(i) || s.encounter.wing.some((e) => e.group === key) || s.encounter.wing.length >= MAX_WING) return;
      const sentry = content.enemies.get(slot.enemy)!;
      const heading = Math.atan2(s.ship.x - slot.x, -(s.ship.y - slot.y)) + 0;
      const e: EnemyState = { ...freshEnemy(sentry, `enemy.instance.${s.encounter.nextEnemy}`, slot.x, slot.y, heading, null, key, null), mode: 'idle' };
      events.push({ type: 'EnemySpawned', enemy: e.id, def: sentry.id });
      s = { ...s, encounter: { ...s.encounter, wing: [...s.encounter.wing, e], nextEnemy: s.encounter.nextEnemy + 1 } };
    });
  }
  return s;
}

/** A console's place read by a deep scan. */
export function revealGlyph(content: Content, state: GameState, vaultId: string, consoleId: string, events: GameEvent[]): GameState {
  const flag = revealedFlag(vaultId, consoleId);
  if (state.flags[flag]) return state;
  events.push({ type: 'GlyphRevealed', vault: vaultId, console: consoleId, place: (content.vaults.get(vaultId)?.sequence.indexOf(consoleId) ?? -1) + 1 });
  return { ...state, flags: { ...state.flags, [flag]: true } };
}
