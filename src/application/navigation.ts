import { stationCharted } from '../domain/sanctum.ts';
import { catalogueEntryOf, nestsIn } from '../domain/fauna.ts';
import { hostiles } from '../domain/hostiles.ts';
import { nodulesHere, partOf } from '../domain/parts.ts';
import { revealedFlag, sentryOf, vaultOf } from '../domain/vaults.ts';
import type { Content, ObjectiveDef, SectorDef } from '../domain/content-types.ts';
import { bandShapes, type BandShape } from './chapter5-views.ts';
import { claimBlocker, colonyAt } from '../domain/colony.ts';
import type { GameState } from '../domain/state.ts';
import { gateRoute, presentLandmarks, rocksIn, routeLockText, sectorOfSite, visibleContacts } from '../domain/world.ts';
import { leadingRoute, objectiveStatus } from '../domain/missions.ts';
import { defenceCentre } from '../domain/scenarios.ts';
import { hullReach } from '../domain/docking.ts';

export { gateRoute };

/** The starting sector counts as visited from the first moment; others once the ship has been there. */
export function isVisited(content: Content, state: GameState, sectorId: string): boolean {
  return sectorId === state.sectorId || sectorId === content.newGame.sector || state.flags[`visited.${sectorId}`] === true;
}

/**
 * Maps and courses. Read-only views over game state and content; a course is
 * a player intent kept by the app (not game state), so it never needs saving.
 */

export interface Course {
  readonly sector: string;
  readonly x: number;
  readonly y: number;
  readonly label: string;
}

/**
 * Why no course to `sectorId` can be flown from here (M4-21): the words of the locked gate in the way, or null when
 * an open route exists. The map shows this instead of offering a course the planner cannot fly.
 */
export function courseBlocker(content: Content, state: GameState, sectorId: string): string | null {
  return routeLockText(content, state.sectorId, sectorId, state.flags);
}

/** Where to fly right now to follow a course: the target itself, or the next gate on an open route (never a locked one). */
export function courseWaypoint(content: Content, state: GameState, course: Course): { x: number; y: number; label: string; distance: number; viaGate: boolean } | null {
  const here = content.sectors.get(state.sectorId)!;
  let x = course.x;
  let y = course.y;
  let label = course.label;
  let viaGate = false;
  if (course.sector !== state.sectorId) {
    const route = gateRoute(content, state.sectorId, course.sector, state.flags);
    if (!route || route.length === 0) return null;
    const gate = here.gates.find((g) => g.id === route[0])!;
    x = gate.x;
    y = gate.y;
    label = `${course.label} via ${gate.name}`;
    viaGate = true;
  }
  return { x, y, label, distance: Math.round(Math.hypot(state.ship.x - x, state.ship.y - y)), viaGate };
}

export type PlaceKind = 'station' | 'colony' | 'claim' | 'gate' | 'wreck' | 'ruin' | 'contact' | 'field' | 'signal' | 'hazard' | 'mission';

export interface Place {
  readonly id: string;
  readonly kind: PlaceKind;
  readonly name: string;
  readonly note: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface SectorMapView {
  readonly id: string;
  readonly name: string;
  readonly halfWidth: number;
  readonly halfHeight: number;
  readonly here: boolean;
  readonly ship: { readonly x: number; readonly y: number; readonly heading: number } | null;
  readonly rocks: readonly { readonly x: number; readonly y: number; readonly r: number; readonly resource: string; readonly empty: boolean }[];
  readonly places: readonly Place[];
  readonly uncharted: number;
  readonly enemy: { readonly x: number; readonly y: number } | null;
  /** Moving hazard bands where they are now, with their safe lanes (M4-15b), once the sector has been visited. */
  readonly bands: readonly BandShape[];
}

/** Everything known about a sector, for the minimap and the full map. */
export function selectSectorMap(content: Content, state: GameState, sectorId = state.sectorId): SectorMapView {
  const sector: SectorDef = content.sectors.get(sectorId)!;
  const visited = isVisited(content, state, sectorId);
  const places: Place[] = [];
  const claims = `Claims ${state.colonies.length}/${state.claimSlots}`;
  // A sigil sanctum (M7-SANCTUM-01) shows once charted: by the passive scanner, or by mission 3.2.
  for (const s of sector.stations) if (stationCharted(state, s)) places.push({ id: s.id, kind: 'station', name: s.name, note: s.sanctum ? `Sigil sanctum: ${s.sanctum.keeper} tunes and sells sigils` : 'Trade, workshop, hangar, repairs', x: s.x, y: s.y, radius: hullReach(s) });
  for (const c of sector.claimSites) {
    const mine = colonyAt(state, c.id);
    const blocked = mine === null ? claimBlocker(state, c) : null;
    const note = mine !== null
      ? `Your colony${state.colonies.length > 1 ? ` (claim ${state.colonies.indexOf(mine) + 1} of ${state.colonies.length})` : ''} · ${mine.buildings.length} buildings, ${mine.drones.length} drones`
      : blocked?.code === 'claim-locked' ? 'Unclaimed: needs a claim deed' : blocked?.code === 'no-claim-slot' ? `Unclaimed · ${claims}: your licence is full` : `Unclaimed: you can claim it · ${claims}`;
    places.push({ id: c.id, kind: mine ? 'colony' : 'claim', name: mine ? c.claimedName : c.name, note, x: c.x, y: c.y, radius: c.collisionRadius });
  }
  for (const g of sector.gates) {
    const dest = content.sectors.get(g.to.sector)!;
    const lane = g.fuel > 0 ? ` in ${content.systems.get(dest.system)!.name} · ${g.fuel} fuel cell` : '';
    places.push({ id: g.id, kind: 'gate', name: g.name, note: `To ${dest.name}${lane}${isVisited(content, state, dest.id) ? '' : ' (uncharted)'}`, x: g.x, y: g.y, radius: 24 });
  }
  for (const c of visibleContacts(sector, state)) places.push({ id: c.id, kind: 'contact', name: c.name, note: state.flags[`dialogue.done.${c.dialogue}`] ? 'Met' : 'Signalling', x: c.x, y: c.y, radius: c.collisionRadius });
  if (visited) for (const f of sector.field.clusters) places.push({ id: f.id, kind: 'field', name: f.name, note: `Rich field: ${[...new Set(f.resources.map((r) => content.resources.get(r.resource)!.name.toLowerCase()))].join(', ')}`, x: f.x, y: f.y, radius: f.radius });
  if (visited) for (const hz of sector.hazards) places.push({ id: hz.id, kind: 'hazard', name: hz.name, note: `Burns ${hz.damagePerSecond} arcshell or hull a second inside`, x: hz.x, y: hz.y, radius: hz.radius });
  let uncharted = 0;
  for (const l of presentLandmarks(sector, state)) {
    if (!state.flags[`seen.${l.id}`]) {
      uncharted++;
      // A pulse found it: its place is known, not what it is.
      if (state.flags[`signal.${l.id}`]) places.push({ id: l.id, kind: 'signal', name: `Unknown ${l.kind} signal`, note: 'Fly within 600 or deep scan it to chart it', x: l.x, y: l.y, radius: 14 });
      continue;
    }
    const stripped = state.flags[`salvaged.${l.id}`] === true;
    places.push({ id: l.id, kind: l.kind, name: l.name, note: stripped ? `Stripped · ${l.description}` : l.salvage ? 'Salvage aboard' : l.description, x: l.x, y: l.y, radius: Math.max(14, l.collisionRadius) });
  }
  // The pinned job's places (waypoints, the wreck to salvage, the rock to work), listed first so they are easy to find.
  missionMarkers(content, state, sectorId).forEach((m, i) => places.unshift({ id: `mission-marker.${i}`, kind: 'mission', name: m.label, note: `${content.missions.get(state.missions.pinned!)!.title} (pinned job)`, x: m.x, y: m.y, radius: 10 }));
  const rocks = visited ? rocksIn(content, state, sectorId).map((a) => ({ x: a.x, y: a.y, r: a.radius, resource: a.resource, empty: a.remaining <= 0 })) : [];
  const here = sectorId === state.sectorId;
  const enemy = here && state.encounter.enemy ? { x: state.encounter.enemy.x, y: state.encounter.enemy.y } : null;
  const bands = visited ? bandShapes(content, state, sectorId) : [];
  return { id: sectorId, name: sector.name, halfWidth: sector.halfWidth, halfHeight: sector.halfHeight, here, ship: here ? { x: state.ship.x, y: state.ship.y, heading: state.ship.heading } : null, rocks, places, uncharted, enemy, bands };
}

export interface SystemMapView {
  readonly id: string;
  readonly name: string;
  readonly star: string;
  readonly description: string;
  readonly sectors: readonly {
    readonly id: string;
    readonly name: string;
    readonly orbit: number;
    readonly angle: number;
    readonly here: boolean;
    readonly visited: boolean;
    readonly colony: boolean;
    readonly description: string;
    readonly resourcesNote: string;
    readonly threatNote: string;
    readonly charted: number;
    readonly landmarks: number;
  }[];
  readonly lanes: readonly (readonly [string, string])[];
}

export function selectSystemMap(content: Content, state: GameState): SystemMapView {
  const here = content.sectors.get(state.sectorId)!;
  const system = content.systems.get(here.system)!;
  const colonySectors = new Set(state.colonies.map((c) => sectorOfSite(content, c.site)));
  const sectors = system.sectors.map((p) => {
    const s = content.sectors.get(p.sector)!;
    return {
      id: s.id, name: s.name, orbit: p.orbit, angle: p.angle, here: s.id === state.sectorId, visited: isVisited(content, state, s.id), colony: colonySectors.has(s.id),
      description: s.description, resourcesNote: s.resourcesNote, threatNote: s.threatNote,
      charted: s.landmarks.filter((l) => state.flags[`seen.${l.id}`]).length, landmarks: s.landmarks.length,
    };
  });
  const lanes: (readonly [string, string])[] = [];
  // Gates inside the system only; lanes to other systems belong on the Reach map.
  for (const p of system.sectors) for (const g of content.sectors.get(p.sector)!.gates) if (p.sector < g.to.sector && g.fuel === 0) lanes.push([p.sector, g.to.sector]);
  return { id: system.id, name: system.name, star: system.star, description: system.description, sectors, lanes };
}

export interface ReachMapView {
  readonly systems: readonly { readonly id: string; readonly name: string; readonly star: string; readonly x: number; readonly y: number; readonly chapter: number; readonly here: boolean; readonly open: boolean; readonly zones: readonly string[]; readonly description: string }[];
  readonly links: readonly (readonly [string, string])[];
}

export function selectReachMap(content: Content, state: GameState): ReachMapView {
  const current = content.sectors.get(state.sectorId)!.system;
  return {
    systems: [...content.systems.values()].map((s) => ({ id: s.id, name: s.name, star: s.star, x: s.map.x, y: s.map.y, chapter: s.chapter, here: s.id === current, open: s.sectors.length > 0, zones: s.zones, description: s.description })),
    links: content.systemLinks,
  };
}

export interface MissionMarker {
  readonly x: number;
  readonly y: number;
  readonly label: string;
  /** Waypoints are flown through; a site is a thing to act on. */
  readonly kind: 'waypoint' | 'site';
}

/** Where the pinned mission wants the ship in this sector: unfinished waypoints, the landmark to salvage, the rock to work. */
export function missionMarkers(content: Content, state: GameState, sectorId = state.sectorId): MissionMarker[] {
  const id = state.missions.pinned;
  if (id === null || !state.missions.active[id]) return [];
  const def = content.missions.get(id)!;
  const progress = state.missions.active[id]!;
  const sector = content.sectors.get(sectorId)!;
  const out: MissionMarker[] = [];
  // Colony work happens at a rock: the one an objective names (if in this sector); else the player's own rocks here,
  // or, for a claim, the claimable rocks here (the first one while nothing is claimed yet).
  const sitesFor = (o: ObjectiveDef): readonly { x: number; y: number }[] => {
    const named = 'site' in o ? o.site : null;
    if (named !== null && named !== undefined) return sector.claimSites.filter((c) => c.id === named);
    const mine = sector.claimSites.filter((c) => colonyAt(state, c.id) !== null);
    if (o.kind !== 'claim') return mine;
    if (state.colonies.length === 0) return sector.claimSites.slice(0, 1);
    return [];
  };
  const stationsHere = (ids: readonly string[]) => sector.stations.filter((st) => ids.includes(st.id));
  const stage = def.stages[progress.stage]!;
  // Once a route is under way, only its objectives (and the shared ones) are marked; before that, every route's are.
  const started = stage.objectives.some((o) => o.route !== null && objectiveStatus(content, state, progress, o).done);
  const lead = started ? leadingRoute(content, state, progress, stage) : null;
  for (const o of stage.objectives) {
    if (objectiveStatus(content, state, progress, o).done) continue;
    if (lead !== null && o.route !== null && o.route !== lead.id) continue;
    if (o.kind === 'reach' && o.sector === sectorId) out.push({ x: o.x, y: o.y, label: o.text, kind: 'waypoint' });
    if (o.kind === 'salvage') {
      const l = sector.landmarks.find((x) => x.id === o.landmark);
      if (l) out.push({ x: l.x, y: l.y, label: o.text, kind: 'site' });
    }
    // Colony work (claim, build, produce, drones and their deliveries) happens at the rock.
    if (o.kind === 'claim' || o.kind === 'build' || o.kind === 'produce' || o.kind === 'drones' || (o.kind === 'delivery' && (o.by === 'drone' || o.by === 'dock'))) for (const site of sitesFor(o)) out.push({ x: site.x, y: site.y, label: o.text, kind: 'site' });
    // A second ship comes from a hangar: mark the stations here that have one.
    if (o.kind === 'ships') for (const st of sector.stations.filter((x) => x.hangar.length > 0)) out.push({ x: st.x, y: st.y, label: o.text, kind: 'site' });
    // Captains and jobs are given where the parked ships are.
    if (o.kind === 'captains' || o.kind === 'fleetJob' || (o.kind === 'delivery' && o.by === 'fleet')) for (const st of stationsHere(state.hangar.map((sh) => sh.station))) out.push({ x: st.x, y: st.y, label: o.text, kind: 'site' });
    // A conversation: the contact who settles it. A flag named for a landmark (scanned, recovered, salvaged): that landmark.
    if (o.kind === 'flag') {
      const contact = o.at === null ? undefined : visibleContacts(sector, state).find((c) => c.id === o.at);
      if (contact) out.push({ x: contact.x, y: contact.y, label: o.text, kind: 'site' });
      const named = /^(scanned|recovered|salvaged)\.(.+)$/.exec(o.key);
      const l = named ? presentLandmarks(sector, state).find((x) => x.id === named[2]) : undefined;
      if (l) out.push({ x: l.x, y: l.y, label: o.text, kind: 'site' });
    }
    // Market work: the station named, or for a trade the station to buy at, then (with goods bought) the others that take them.
    if ((o.kind === 'dock' || o.kind === 'buy' || o.kind === 'sell') && o.station !== null) for (const st of stationsHere([o.station])) out.push({ x: st.x, y: st.y, label: o.text, kind: 'site' });
    if (o.kind === 'trade') {
      const held = Object.keys(progress.counts).filter((k) => k.startsWith(`${o.id}.units.`) && (progress.counts[k] ?? 0) > 0).map((k) => k.slice(`${o.id}.units.`.length));
      const stations = held.length === 0 ? sector.stations.filter((st) => o.from === null || st.id === o.from) : sector.stations.filter((st) => st.id !== o.from && (o.to === null || st.id === o.to) && held.some((r) => st.market[r]));
      for (const st of stations) out.push({ x: st.x, y: st.y, label: o.text, kind: 'site' });
    }
    // A scripted fight: its post. A hull to take: the posts of armed ships that would yield it, and wrecks that can be towed whole.
    if (o.kind === 'encounter') for (const post of state.encounter.scripted.filter((e) => e.id === o.encounter && e.sector === sectorId)) out.push({ x: post.x, y: post.y, label: o.text, kind: 'site' });
    // Set pieces: the convoy's lead freighter, the zone to hold, the run's start ring and then its next waypoint.
    if (o.kind === 'convoy') {
      const c = state.scenarios.convoys.find((x) => x.id === o.convoy);
      const ship = c?.ships.find((x) => !x.arrived) ?? c?.ships[0];
      if (ship && content.scenarios.convoys.get(o.convoy)!.sector === sectorId) out.push({ x: ship.x, y: ship.y, label: o.text, kind: 'site' });
    }
    if (o.kind === 'defend' && state.scenarios.defences.some((x) => x.id === o.defence)) {
      const def = content.scenarios.defences.get(o.defence)!;
      if (def.sector === sectorId) out.push({ ...defenceCentre(content, def), label: o.text, kind: 'site' });
    }
    if (o.kind === 'evade') {
      const r = state.scenarios.runs.find((x) => x.id === o.run);
      const def = content.scenarios.runs.get(o.run)!;
      if (r && def.sector === sectorId) {
        const at = r.status === 'armed' ? def.start : def.waypoints[r.waypoint]!;
        out.push({ x: at.x, y: at.y, label: o.text, kind: 'waypoint' });
      }
    }
    // Chapter 6 (M4-17b): creatures to read (the nearest unread one here, else a nest), the stranded thing (and then
    // its station), the boss for its limbs, its unread nodules or standing beacons, the vault's next console or seal.
    if (o.kind === 'scanOrganism' || o.kind === 'catalogue') {
      const unread = hostiles(state).filter((e) => state.scanner.organisms.includes(e.id) === false && catalogueEntryOf(content, e.def) !== null && (o.kind !== 'scanOrganism' || o.enemy === null || e.def === o.enemy) && (o.kind !== 'catalogue' || state.flags[catalogueEntryOf(content, e.def)!.id] !== true));
      const near = unread.sort((a, b) => Math.hypot(a.x - state.ship.x, a.y - state.ship.y) - Math.hypot(b.x - state.ship.x, b.y - state.ship.y))[0];
      if (near) out.push({ x: near.x, y: near.y, label: o.text, kind: 'site' });
      else for (const n of nestsIn(content, sectorId)) out.push({ x: n.x, y: n.y, label: o.text, kind: 'site' });
    }
    if (o.kind === 'rescue') {
      const l = presentLandmarks(sector, state).find((x) => x.id === o.landmark);
      const carried = l?.rescue ? (state.cargo[l.rescue.item] ?? 0) > 0 : [...content.sectors.values()].some((x) => x.landmarks.some((y) => y.id === o.landmark && y.rescue !== null && (state.cargo[y.rescue.item] ?? 0) > 0));
      const due = [...content.sectors.values()].flatMap((x) => x.landmarks).find((y) => y.id === o.landmark)?.rescue?.station;
      if (carried && due) for (const st of stationsHere([due])) out.push({ x: st.x, y: st.y, label: o.text, kind: 'site' });
      else if (l && !state.flags[`salvaged.${l.id}`]) out.push({ x: l.x, y: l.y, label: o.text, kind: 'site' });
    }
    if (o.kind === 'limbs' || o.kind === 'nodules' || o.kind === 'beacons') {
      const boss = state.encounter.enemy?.encounter === o.encounter ? state.encounter.enemy : null;
      if (boss === null) for (const post of state.encounter.scripted.filter((e) => e.id === o.encounter && e.sector === sectorId)) out.push({ x: post.x, y: post.y, label: o.text, kind: 'site' });
      else if (o.kind === 'limbs') out.push({ x: boss.x, y: boss.y, label: o.text, kind: 'site' });
      else if (o.kind === 'nodules') for (const n of nodulesHere(content, state).filter((x) => !x.known)) out.push({ x: n.x, y: n.y, label: o.text, kind: 'site' });
      else for (const b of state.encounter.wing.filter((e) => partOf(e.group)?.kind === 'beacon' && partOf(e.group)?.boss === boss.id)) out.push({ x: b.x, y: b.y, label: o.text, kind: 'site' });
    }
    if (o.kind === 'vault' || o.kind === 'sentries') {
      const v = vaultOf(state, o.vault);
      const def = content.vaults.get(o.vault);
      if (v !== null && def !== undefined && def.sector === sectorId) {
        if (o.kind === 'sentries') for (const e of state.encounter.wing.filter((x) => sentryOf(x.group)?.vault === o.vault)) out.push({ x: e.x, y: e.y, label: o.text, kind: 'site' });
        else {
          // The next console in the sequence once its glyph is read; until then every dark console (scan them).
          const next = def.consoles.find((c) => c.id === def.sequence[v.lit.length]);
          const known = next !== undefined && state.flags[revealedFlag(o.vault, next.id)] === true;
          const marks = v.status === 'open' ? [def.door] : known ? [next] : def.consoles.filter((c) => !v.lit.includes(c.id));
          for (const m of marks) out.push({ x: m.x, y: m.y, label: o.text, kind: 'site' });
        }
      }
    }
    if (o.kind === 'acquire') {
      if (o.via !== 'recover') for (const post of state.encounter.scripted.filter((e) => e.sector === sectorId && (o.hull === null || content.enemies.get(e.enemy)?.captureHull === o.hull))) out.push({ x: post.x, y: post.y, label: o.text, kind: 'site' });
      if (o.via === null || o.via === 'recover') for (const l of presentLandmarks(sector, state).filter((x) => x.recover !== null && (o.hull === null || x.recover.hull === o.hull) && !state.flags[`salvaged.${x.id}`])) out.push({ x: l.x, y: l.y, label: o.text, kind: 'site' });
    }
  }
  return out;
}
