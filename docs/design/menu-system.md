# Menu system (M5-UI-02, draft for owner review)

Owner direction (2026-11-29): carry the flight HUD redesign (icon-first, fewer words, less scattering) through the **whole** menu system, so every menu, option and inventory connects in one schematic. Crew members are a later project, but the structure leaves a place for them.

Masterplan anchors: §06.1 (each screen's primary task, and what never shows by default), §06.2 (44 px targets, list + focused detail instead of tables, back closes one level, no hidden input locks), Part II line ~1996 ("Flight HUD is the home screen. Bottom nav appears at dock … in flight, pause menu provides safe access to read-only information and remote orders. Max two navigation levels to common actions.").

## Principles

1. **Flight is home.** Every screen is one or two taps from flight, and Back returns there, to the same camera position.
2. **Two levels at most** to any common action: a hub with a tab, and a list item with its detail.
3. **One frame for every sheet:** a header (Back, icon and title, credits chip) and icon tabs with a short label. The body is a **list on the left and the focused detail on the right**; on a narrow screen the detail replaces the list.
4. **Icons lead, words confirm.** Each tab, row and button carries a pipeline icon. Labels are one or two words; full sentences live only in detail panes, the journal and dialogue.
5. **Numbers on demand.** Lists show a bar, a badge or one number; the detail pane shows the rest. Comparisons use +/− with words, not colour alone.
6. **Pausing is honest.** The ship menu and the target info panel pause the game. Dock and colony screens are safe, because the ship is docked. Remote orders from the ship menu are allowed while paused.
7. **The same item looks the same everywhere:** a resource, module, ship, person or creature has one icon or sprite, one name and one detail layout, wherever it appears (cargo, market, codex, info panel).

## Schematic

```
Title ─ Continue / New game / Settings / Story / Credits
  │
  ▼
FLIGHT (home HUD)
  ├─ pause icon ─────────► SHIP MENU (paused hub; icon rail)
  │                          ├─ Journal    missions (active, done) · lessons · comms log
  │                          ├─ Map        sector · system · the Reach (also: tap the minimap)
  │                          ├─ Ship       status · current fit (read-only) · systems
  │                          ├─ Cargo      hold contents · protected items · jettison
  │                          ├─ Fleet      ships → one job → one target (three taps)
  │                          ├─ Claims     each colony → output, needs, remote orders
  │                          ├─ Codex      creatures · peoples · languages · ships · factions
  │                          ├─ [Crew]     later project (recruit, assign)
  │                          └─ Settings   sound · text size · mirror · motion · hints · save · title
  ├─ objective chip ─────► Journal (that mission)
  ├─ minimap ────────────► Map (sector)
  ├─ target info button ─► INFO PANEL (paused) → "Codex entry" link
  ├─ toast / comms ──────► Journal → comms log
  ├─ TALK ───────────────► DIALOGUE (portrait, choices, translate, history)
  ├─ DOCK ───────────────► STATION (bottom nav, safe)
  │                          ├─ Market     buy · sell · cargo side by side
  │                          ├─ Workshop   sockets → module list → +/− preview → fit
  │                          ├─ Hangar     your ships here · buy · sell · switch
  │                          ├─ Jobs       contracts board
  │                          ├─ Expedition (where offered) manifest → launch
  │                          ├─ People     contacts at this station → DIALOGUE
  │                          └─ Undock     back to FLIGHT
  └─ at a claim ─────────► COLONY (bottom nav, safe)
                             ├─ Overview   output · needs · the bottleneck, with one suggestion
                             ├─ Build      place a building on a valid tile (no drag)
                             ├─ Drones     assign
                             ├─ Yard       assembler and shipyard queues
                             └─ Storage    colony stock ↔ ship hold
```

## Screens

| Screen | Primary task | Icons and short words | Moves out of view |
|---|---|---|---|
| Ship menu | read and give remote orders while paused | rail: journal, map, ship, cargo, fleet, claims, codex, settings (crew later) | the old list of worded buttons |
| Journal | pin the next objective | mission rows: type icon, short title, count; detail: the full text and route | multi-page narrative by default |
| Map | choose where to go | tabs: sector, system, Reach; places as icons; a Go button in the detail | every label at once (labels never overlap; the list stays complete) |
| Ship | see status and fit | hull, shield and heat bars; fit as a silhouette with sockets | raw calculation sheets |
| Cargo | see and manage the hold | grid of resource icons with counts; detail: value, where it sells, protect | the trade screen as the only place to see cargo |
| Fleet | job and target in three taps | ship rows with a role icon and job state | per-ship micromanagement |
| Claims | check colonies remotely | colony rows with a bottleneck badge; detail: output and needs | the full colony sheet in flight |
| Codex | learn what is known | tabs: creatures, peoples, languages, ships, factions; one detail layout each | undiscovered spoilers |
| Settings | adjust | rows with an icon and a control | — |
| Station | trade, fit, take work | bottom nav: market, workshop, hangar, jobs, expedition, people, undock | popups for several unrelated rewards |
| Colony | see output and fix the bottleneck | bottom nav: overview, build, drones, yard, storage | hundreds of routed belts |
| Dialogue | read and choose | portrait, line, choices; translate and history as icons | decorative glyphs as the only information |
| Info panel | understand a target | large picture, kind, what it is doing, defences, what a scan gives | — |

## Icons needed beyond the 12 HUD icons (pipeline)

The navigation icons: journal, map, ship, fleet, claims, codex, settings, crew, market, workshop, hangar, jobs, expedition, people, undock, back, close, info, pause.

The content icons: lesson, comms, person, creature, station, gate, wreck, rock, building, drone, yard, storage, power, faction, language, sound, text size, mirror, motion, save, protect.

## Order of work

1. **M5-HUD-01** (in progress): the flight HUD, with the info panel.
2. **M5-UI-02a:** the shared sheet frame (header, icon tabs, list and detail), the ship menu hub, and the extra pipeline icons.
3. **M5-UI-02b:** Journal, Map, Ship, Cargo, Fleet, Claims, Codex and Settings moved into the hub. The new Cargo and Ship pages are views over existing state, with no new rules.
4. **M5-UI-02c:** station and colony screens on the bottom-nav frame. Dialogue restyled.
5. Later, a project of its own: **crew** (recruit, assign, found across the Reach), using the hub's reserved Crew place.
