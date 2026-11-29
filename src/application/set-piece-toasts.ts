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
  /** The HUD's few words for it (M5-HUD-01: one toast, icon and few words; the whole text goes to the message log). */
  readonly short?: string;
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
      if (e.kind === 'convoy') return { text: `Ambush! ${e.raiders} raider${e.raiders === 1 ? '' : 's'} going for the freighters.`, ms: 3500, short: `Ambush · ${e.raiders} raider${e.raiders === 1 ? '' : 's'}` };
      if (e.kind === 'defence') return { text: `Wave ${e.wave + 1} of ${sc.defences.get(e.id)!.waves.length}: ${e.raiders} raider${e.raiders === 1 ? '' : 's'} inbound.`, ms: 3500, short: `Wave ${e.wave + 1}/${sc.defences.get(e.id)!.waves.length} inbound` };
      return e.wave === 0 ? { text: 'Interceptor launched. More will follow.', ms: 2500, short: 'Interceptor launched' } : null;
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
      return { text: `${content.enemies.get(e.def)!.name} launches ${e.count} escort${e.count === 1 ? '' : 's'}.`, ms: 3000, short: `${e.count} escort${e.count === 1 ? '' : 's'} launched` };
    case 'GeneratorDown':
      return { text: `Shield generator down: its hull is open for ${Math.max(1, Math.round((e.untilTick - state.tick) / 30))} s!`, ms: 3500, short: 'Generator down · hull open' };
    case 'GeneratorRestored':
      return { text: 'Its shield wall is back up: hits feed the generator again.', ms: 3000, short: 'Shield wall back up' };
    case 'RamHit':
      return { text: 'Rammed! Watch the charge line and get off it.', ms: 3000, short: 'Rammed' };
    // Chapter 5 (M4-15b): band telegraphs, the Maw, the expedition, escorts and escrow, the shipyard.
    case 'BandWarning': {
      const band = content.bands.get(e.band);
      return { text: `${band?.name ?? 'A hazard band'} sweeps in from ${e.from} in ${e.seconds} s. The safe lanes are marked: dotted corridors.`, ms: 4000, short: `Band in ${e.seconds} s · find a lane` };
    }
    case 'BandEntered':
      return { text: 'In the band: it burns shields and drags at thrust. Steer for a lane or out of its path.', ms: 3000, short: 'In the band · get to a lane' };
    case 'PlatesBroken':
      return { text: `Ice plates shattered: its hull is open for ${Math.max(1, Math.round((e.untilTick - state.tick) / 30))} s!${e.units > 0 && e.shed ? ` You scoop ${e.units} ${goodsName(content, e.shed)}.` : ''}`, ms: 3500 };
    case 'PlatesRegrown':
      return e.band === '' ? { text: 'Its plates have frozen back over: crack them again (kinetic and explosive fire work best).', ms: 3000 } : { text: 'It feeds in the band: its plates grow back whole. Fight it between bands.', ms: 3500 };
    case 'LureReleased':
      return { text: `${e.units} ${goodsName(content, e.resource)} released: it turns after the scent and leaves you be.`, ms: 4000 };
    case 'ExpeditionLaunched':
      return { text: `${content.expeditions.get(e.expedition)?.name ?? 'The expedition'} is under way: its clock runs while you are out in its sectors.`, ms: 4000 };
    case 'ExpeditionEvent':
      return { text: e.text, ms: 4000 };
    case 'HaulCheckpoint':
      return { text: `Checkpoint ${e.checkpoint}: ${e.text}.`, ms: 4000 };
    case 'ExpeditionCompleted':
      return { text: `${content.expeditions.get(e.expedition)?.name ?? 'The expedition'}: the haul is complete.`, ms: 5000 };
    case 'CoolantVented':
      return { text: 'Coolant vented: the overheat is gone.', ms: 2500 };
    case 'EscortLost':
      return { text: `An escort ship is down. Its share of the escrow, ${e.refund.toLocaleString('en-US')} Cr, comes back to you.`, ms: 4000 };
    case 'EscrowSettled':
      return e.reason === 'delivered' ? { text: `Delivered: ${e.paid.toLocaleString('en-US')} Cr of escrow paid to your escort.`, ms: 4000 } : e.reason === 'wiped-out' ? { text: 'Your escort is lost. Every share of the escrow came back to you.', ms: 4000 } : { text: `Escort released: ${e.refunded.toLocaleString('en-US')} Cr of escrow refunded.`, ms: 3500 };
    case 'HullManufactured': {
      const hull = content.hulls.get(e.hull)?.name ?? 'A hull';
      return { text: e.kind === 'build' ? `${hull} finished: it waits in the hangar at your station.` : `${hull} restored: whole again in the hangar.`, ms: 5000 };
    }
    case 'HullContracted': {
      const hull = content.hulls.get(e.hull)?.name ?? 'A hull';
      const station = [...content.sectors.values()].flatMap((x) => x.stations).find((x) => x.id === e.station)?.name ?? 'the station';
      return { text: `${hull} built under contract: it waits in the hangar at ${station}.`, ms: 5000 };
    }
    case 'FleetBought': {
      const ship = state.hangar.find((sh) => sh.id === e.ship);
      return { text: `${ship?.name ?? 'Your ship'} bought ${e.units} ${goodsName(content, e.resource)} for ${e.credits.toLocaleString('en-US')} Cr`, ms: 3000 };
    }
    default:
      return null;
  }
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
