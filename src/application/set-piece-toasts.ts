import type { Content } from '../domain/content-types.ts';
import { goodsName } from '../domain/trade-dock.ts';
import { DEFENCE_REGROUP_SECONDS, allyDef } from '../domain/scenarios.ts';
import type { GameEvent, GameState } from '../domain/state.ts';

/**
 * Toasts for chapter 4's mechanics: set pieces (convoys, defended zones, evasion runs), a flagship's phase
 * mechanics (escorts, the shield wall, the ram) and fleet trade routes. Pure: the text from the event and the
 * state after it. Null for an event that says nothing here (or is said by the HUD strip instead).
 */
export interface Toast {
  readonly text: string;
  readonly ms: number;
}

export function setPieceToast(content: Content, state: GameState, e: GameEvent): Toast | null {
  const sc = content.scenarios;
  switch (e.type) {
    case 'ScenarioArmed': {
      if (e.kind === 'defence') {
        const def = sc.defences.get(e.id)!;
        return { text: `Defend ${def.name}: enter the zone when you are ready. Turrets and a shield array there fight with you.`, ms: 5000 };
      }
      if (e.kind === 'run') {
        const def = sc.runs.get(e.id)!;
        return { text: `${cap(def.name)}: enter the start ring${def.requires ? ` with the ${def.requires.label}` : ''}, then reach ${def.waypoints.at(-1)!.name}.`, ms: 5000 };
      }
      return null;
    }
    case 'ScenarioStarted': {
      if (e.kind === 'convoy') {
        const def = sc.convoys.get(e.id)!;
        return { text: `${def.name} forming up: stay within ${def.escortRadius} of the lead freighter and it moves. Raiders go for the cargo; hit them and they turn on you.`, ms: 6000 };
      }
      if (e.kind === 'defence') {
        const def = sc.defences.get(e.id)!;
        return { text: `Hold ${def.name}: ${def.waves.length} wave${def.waves.length === 1 ? '' : 's'}. The ${def.structure.name.toLowerCase()} has to stand.`, ms: 4500 };
      }
      const def = sc.runs.get(e.id)!;
      return { text: `Run! Make for ${def.waypoints[0]!.name}. Interceptors are launching: keep them out of ${def.lock.range}, or their lock turns you back.`, ms: 5000 };
    }
    case 'ScenarioPaused': {
      if (e.kind === 'convoy') return { text: `${sc.convoys.get(e.id)!.name} holding: its raiders broke off. It waits where it is until you come back.`, ms: 4500 };
      if (e.kind === 'defence') {
        const d = state.scenarios.defences.find((x) => x.id === e.id);
        return { text: `You left ${sc.defences.get(e.id)!.name}: the attack pulls back. It resumes from wave ${(d?.wave ?? 0) + 1} when you return.`, ms: 4500 };
      }
      return { text: `${cap(sc.runs.get(e.id)!.name)} abandoned: go back to the start ring to try again.`, ms: 4500 };
    }
    case 'ScenarioEnded': {
      if (e.outcome === 'stopped') return null;
      if (e.kind === 'convoy') {
        const def = sc.convoys.get(e.id)!;
        return e.outcome === 'arrived'
          ? { text: `${def.name} arrived: ${e.survivors} of ${def.ships.length} freighter${def.ships.length === 1 ? '' : 's'} made it.`, ms: 5000 }
          : { text: `${def.name} lost: every freighter is gone. ${state.scenarios.convoys.some((c) => c.id === e.id) ? 'Another is forming up at the start of its run.' : 'It can be sent again.'}`, ms: 5000 };
      }
      if (e.kind === 'defence') {
        const def = sc.defences.get(e.id)!;
        const d = state.scenarios.defences.find((x) => x.id === e.id);
        return e.outcome === 'held'
          ? { text: `${cap(def.name)} held: the last wave is beaten.`, ms: 5000 }
          : { text: `The ${def.structure.name.toLowerCase()} has fallen. The raiders regroup: they come again from wave ${(d?.wave ?? 0) + 1} in ${DEFENCE_REGROUP_SECONDS} s, or whenever you come back.`, ms: 6000 };
      }
      const def = sc.runs.get(e.id)!;
      return e.outcome === 'escaped'
        ? { text: `Clear! ${def.waypoints.at(-1)!.name} reached${def.requires ? ` with the ${def.requires.label}` : ''}. The interceptors break off.`, ms: 5000 }
        : { text: 'Caught: the pickets locked you down and turned you back. Nothing was taken: try the run again from the start ring.', ms: 6000 };
    }
    case 'WaveLaunched': {
      if (e.kind === 'convoy') return { text: `Ambush! ${e.raiders} raider${e.raiders === 1 ? '' : 's'} going for the freighters.`, ms: 3500 };
      if (e.kind === 'defence') return { text: `Wave ${e.wave + 1} of ${sc.defences.get(e.id)!.waves.length}: ${e.raiders} raider${e.raiders === 1 ? '' : 's'} inbound.`, ms: 3500 };
      return e.wave === 0 ? { text: 'Interceptor launched. More will follow.', ms: 2500 } : null;
    }
    case 'AllyLost': {
      const def = sc.convoys.get(e.convoy);
      const name = def ? allyDef(def, e.ship)?.name : undefined;
      return { text: `${name ?? 'A freighter'} is lost!`, ms: 3500 };
    }
    case 'RunWaypoint': {
      if (e.waypoint >= e.of) return null;
      const def = sc.runs.get(e.run)!;
      return { text: `${def.waypoints[e.waypoint - 1]!.name} (${e.waypoint}/${e.of}). Next: ${def.waypoints[e.waypoint]!.name}.`, ms: 2500 };
    }
    case 'EscortsLaunched':
      return { text: `${content.enemies.get(e.def)!.name} launches ${e.count} escort${e.count === 1 ? '' : 's'}.`, ms: 3000 };
    case 'GeneratorDown':
      return { text: `Shield generator down: its hull is open for ${Math.max(1, Math.round((e.untilTick - state.tick) / 30))} s!`, ms: 3500 };
    case 'GeneratorRestored':
      return { text: 'Its shield wall is back up: hits feed the generator again.', ms: 3000 };
    case 'RamHit':
      return { text: 'Rammed! Watch the charge line and get off it.', ms: 3000 };
    case 'FleetBought': {
      const ship = state.hangar.find((sh) => sh.id === e.ship);
      return { text: `${ship?.name ?? 'Your ship'} bought ${e.units} ${goodsName(content, e.resource)} for ${e.credits.toLocaleString('en-US')} Cr`, ms: 3000 };
    }
    default:
      return null;
  }
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
