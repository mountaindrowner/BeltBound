# Interactions with distant planets and solar-system bodies — concept paper

**Status:** proposal for the owner to decide (ticket M5-SKY-01). Nothing here is built. No gameplay, content or save change ships with this paper; the only planet work in the build is visual (the living sky: bigger giants, moons and suns with slow band drift, storms, a moving terminator, ring shimmer, rim and aurora palette cycling, corona flicker).

**Owner prompt:** "I would also like to theorize or start conceptualizing some kind of interactions with planets in the distance or in the solar system."

**Grounding** (masterplan sections this must respect):

- **Four verbs** (v1.1 §2): *move, select, act, snap*. Tap an object, the context button adapts (MINE, DOCK, TALK, SCAN, SALVAGE, ATTACK…). Any planet interaction must be one more context action on a tappable thing, not a new control scheme.
- **Mobile UX limits** (Part I §06.1–06.2): flight shows "fly, tap target, context action"; no drag; ≥ 44 CSS px targets; tap on empty space clears the target or sets navigation; one clear reason when something is refused; no surprise purchases.
- **Map** (v1.0 §3): bounded local sectors, an authored graph of eight systems, three zones each, lanes of 1 fuel cell and 5–12 s; not seamless astronomical distances. Planets are scenery behind a sector, not places you land on.
- **Resources** (v1.0 §5): "Gas uses a scoop module"; volatile ice (38 Cr) and xenon (55 Cr) belong to Pale (chapter 5); Cinder is heat; Drift is salvage and crystals.
- **Economy** (v1.0 §6), **colonies** (§7: eight fixed claimable asteroids, up to three developed, solar arrays and power), **threats** (§9: telegraphs, raids only in active play, heat hazards), **campaign** (§10: ch 5 the comet haul with moving hazard bands and the Comet Maw; ch 6 creatures that respond to heat and emissions, the Silent Vault; ch 7 the war of claims; ch 8 the Meridian Heart and gate relays).
- **Performance and readability** (Part I §07.1, §10.1, §14.1): low-contrast action zone, brightest values reserved for the ship, pickups and signals; render budgets; Reduce motion.

A constraint that shapes everything: **the planets are parallax backgrounds**. They move at 2–2.5 % of the ship's motion and are not in world space. Anything the player taps or flies into must be a world-space object (a zone, a landmark, a station) that *stands for* the body, placed on the side of the sector where the body hangs. The background then sells the fiction. Tapping the background itself would collide with "tap empty space clears the target" and is ruled out.

---

## The concepts

Each entry: what the player sees and does · how it fits the verbs and touch · what it needs (state, commands, content) · cost · risks · chapter.

### 1. Atmosphere skimming — scoop a giant's upper air for gas, at a heat price

- **Player:** at the edge of a sector nearest its giant there is an *upper-atmosphere band*, a world-space zone drawn as a haze of the giant's palette on the near layer. Select it: the button reads **SKIM**. Fly along the band with a gas scoop fitted; units trickle into the hold while a heat bar climbs; dive deeper for a richer yield and faster heat; pull out before the shield starts to cook. The band's density follows the giant's storm (the visible storm spot passing the near limb marks a rich, hot window).
- **Verbs/touch:** move + select + act. One context action, one bar. No new gesture. The heat bar reuses the hazard language players learn at Cinder's vents.
- **Needs:** content `sectors[].skimBands[]` (see data shapes below); a `module.utility.gas-scoop` kit (snap); a scoop resource per band (an owner choice: a low-grade gas for early giants, volatile ice/xenon only at Pale); state `ship.skim` (active band, depth, heat, fractional yield); commands `StartSkim`/`StopSkim` (or skim while selected and inside, like mining); world tick yields whole units at fixed intervals and applies heat; events for yield, overheat, cooled. Save schema bump with a migration. Renderer: a world-space haze band and particles; the background giant is already in place.
- **Cost:** medium. One domain module similar to `hazards.ts` + mining, one kit, content per giant sector, HUD bar, tests, art for the band and the scoop kit. Roughly a mechanics ticket of the size of M4-07's smaller parts.
- **Risks:** *scope*: volatile ice and xenon are Pale's resources; offering them in Anchor would shift the economy (owner decision: new low-value gas, or skim only from chapter 5). *Readability*: the band must not hide rocks; keep it at the sector edge. *Performance*: one more zone and a few particles; negligible.
- **Chapter:** introduce on the Anchor/Cinder giants in chapter 2–3 as an optional side income (low-value gas); the real payoff in chapter 5 (Pale: "pilot through moving hazard bands, extract volatile ice and xenon").

### 2. Orbital drop orders — the planet below has people, and they order goods to orbit

- **Player:** a giant's moon or a habitable world sends contracts: "40 copper to the Kessel elevator drop." The drop point is a world-space beacon (a cargo tether or elevator head) at the edge of the sector under the body. Fly there, select it: **DELIVER**. The planet becomes a customer with its own wants, prices and standing, not just scenery.
- **Verbs/touch:** select + act; uses the Jobs board and the delivery objective the player already knows.
- **Needs:** almost entirely existing systems: `contracts` with a new `destination` kind (a drop landmark rather than a station), a drop-point landmark per body, a faction/standing entry per inhabited body if wanted. State: nothing new beyond contract records (contract schema gains a destination variant; save bump only if the contract shape changes).
- **Cost:** low. Content and one destination kind; reuses carry/deliver/standing.
- **Risks:** *scope*: inhabited planets add factions or towns the masterplan does not list (keep them as named customers of existing factions, e.g. a Belt Union agri-dome on Dock Nine's giant moon). *Design*: risk of being "another station"; give drop orders a twist (time-of-orbit windows, fragile cargo, no selling back).
- **Chapter:** from chapter 2 (the economy is open), strongest in chapter 4 (Kepler's corporate markets).

### 3. Sky survey — scan a distant body for what it hides (Meridian signals)

- **Player:** a survey buoy or an old relay (a landmark) at a vantage point points at the giant. Select it: **SURVEY**. A deep scan of the body (the existing 2 s deep scan) charts its moons, finds a rich ring patch (concept 4), or picks up a faint repeating Meridian signal from inside the storm. Results land in the journal and sector chart; some open later missions.
- **Verbs/touch:** select + act; the scanner and pulse already exist (M3).
- **Needs:** a `survey` landmark kind with a result table (flags set, discovery log entry, optional mission prerequisite); the scanner's deep scan reused; journal/codex text. No new per-tick state.
- **Cost:** low. Content, a landmark kind, writing.
- **Risks:** *pixel hunting*: the vantage point must show on the pulse like other signals. *Spoilers*: Meridian hints must match chapter 6/8 writing.
- **Chapter:** seeds from chapter 1–3 (Anchor and Drift bodies carry faint signals), pays off in chapter 6 (Silent Vault coordinates) and 8 (gate relays).

### 4. Ring fields — fly into a giant's ring for fine, rich rock

- **Player:** a sector edge that cuts through a ring: a dense band of small fragments (ice in the Glass Shoal giant, ochre dust-rock in Dock Nine's ring), fast to mine, low yield each, with debris that drifts and occasionally knocks shields. The background ring and the in-world band line up in direction.
- **Verbs/touch:** move, select, MINE: nothing new.
- **Needs:** content only, with an existing `field` cluster shaped as a band (the field generator would need a "band" cluster shape) and a resource mix; optional drifting-debris hazard reusing `hazards`.
- **Cost:** low (a cluster shape and content); low-medium with drifting debris.
- **Risks:** *readability*: many small rocks near bright ring art; keep the band away from the background ring's brightest pixels. *Performance*: rock counts stay within the field caps already tuned.
- **Chapter:** any; a good chapter 2–3 variety beat.

### 5. Eclipses and insolation — the sky affects solar power

- **Player:** each sector has an insolation level (bright near the red star in Cinder, dim at Hollow-17's far sun); a moon's eclipse crosses the sun on a known cycle and the colony's solar arrays drop for a while. The colony sheet's Flow view shows the next eclipse and the deficit; batteries or a reactor become meaningful choices.
- **Verbs/touch:** no flight interaction; colony planning (snap a building), the existing bottleneck panel explains it.
- **Needs:** content `sectors[].insolation` and an optional `eclipse: { periodTicks, durationTicks, depth }`; a pure function `solarFactor(sector, tick)` used by `powerReport` and by offline simulation (deterministic in ticks, so offline credit stays exact); bottleneck advice text. The background's moon could visibly pass the sun at the same times (render reads the same function).
- **Cost:** medium. Touches colony power, offline credit and balance; needs careful tests.
- **Risks:** *economy*: changes colony throughput and the balance harness; *clarity*: hidden periodic penalties feel unfair unless forecast. Masterplan lists "heat affects generators" for the Cinder Forge claim, so there is precedent for environment-modified buildings.
- **Chapter:** chapter 2 (colonies) at the earliest; better as a chapter 4+ depth layer.

### 6. Planetary storms — the giant's weather reaches the sector

- **Player:** sometimes the giant's storm flares: a telegraphed event ("Magnetosphere storm in 60 s") during which scanner range shrinks, shields bleed slowly in the open, and charged ice or rare gas briefly appears near the sector edge. Shelter by a station or ride it for the bonus.
- **Verbs/touch:** move and act; telegraph plus one clear rule.
- **Needs:** a sector event schedule (seeded, active play only, like raids), effects on scanner and shields, a spawn of special nodes, HUD warning, audio cue; the background's storm spot can brighten in step (render reads the event state).
- **Cost:** medium. A new event type and its interactions with scanning, combat and mining.
- **Risks:** *frustration* if it collides with combat or a mission; must pause during scripted encounters. *Performance*: a few particles; fine.
- **Chapter:** chapter 3+ (Drift's static fits "radio storms"), core in chapter 5's comet approach (moving hazard bands).

### 7. Orbital stations and moon outposts — infrastructure around the bodies

- **Player:** stations that live *at* a body: a gas refinery on the giant's moon that buys scooped gas (pairs with 1), a moon relay you can rent for a sector-wide scanner bonus, or a single-socket moon outpost tied to your colony.
- **Verbs/touch:** dock/select/act; building placement through the existing colony sheet.
- **Needs:** for stations, content only (stations already exist). For outposts, a second claim tier: new claim kind, sockets, logistics, raids, offline credit, saves.
- **Cost:** stations low; outposts high.
- **Risks:** *scope*: the masterplan fixes eight claimable asteroids with a cap of three developed; moon outposts would quietly expand the colony system and need an explicit owner decision.
- **Chapter:** stations any time; outposts no earlier than chapter 7 (third claim entitlement), if at all.

### 8. Gravity wells and slingshot lanes — the bodies bend travel

- **Player:** on the system map, some lanes pass a giant; a slingshot option costs no fuel but takes longer, or a well near the giant pulls the ship slightly when flying close to that sector edge.
- **Verbs/touch:** galaxy map choice (select a route); in flight, a gentle drift the player counters with the stick.
- **Needs:** lane variants with time/fuel, map UI to show the option; for in-sector wells, a force field in flight physics (domain flight step) with tests.
- **Cost:** medium (lanes) to high (physics wells and their effect on autopilot, drones and fleet travel).
- **Risks:** *control*: drift forces on a phone with a thumbstick feel bad; fleets and offline routes must agree. Lane time is "5–12 s of animation", so gains are small.
- **Chapter:** chapter 4+ (route planning matters with fleets).

### 9. Orbital seasons — the system turns

- **Player:** the system map's bodies move on an orbital calendar; lane times and prices shift a little with the season; some windows open (a moon close enough to reach a relic).
- **Needs:** a calendar from ticks, effects on lanes and markets, map rendering; offline simulation must follow it.
- **Cost:** medium-high; risk of invisible, confusing modifiers.
- **Chapter:** postgame or never.

---

## Ranking

| Rank | Concept | Player value | Cost | Risk | Fit |
|---:|---|---|---|---|---|
| 1 | Atmosphere skimming | high: a new fantasy, a reason to look at the giant | medium | economy placement of gas | ch 2–3 optional, ch 5 core |
| 2 | Orbital drop orders | medium-high: planets become customers | low | "another station" | ch 2+, ch 4 |
| 3 | Sky survey | medium: discovery, Meridian thread | low | pixel hunting, spoilers | ch 1–3 seeds, ch 6/8 payoff |
| 4 | Ring fields | medium: variety | low | readability near ring art | ch 2–3 |
| 5 | Planetary storms | medium-high | medium | frustration, combat overlap | ch 3, ch 5 |
| 6 | Eclipses and insolation | medium (depth for builders) | medium | balance, hidden penalties | ch 4+ |
| 7 | Orbital stations / moon outposts | stations low value-add; outposts high | low / high | outposts expand scope | outposts ch 7 at most |
| 8 | Gravity wells and slingshots | low-medium | medium-high | touch feel, fleet sim | ch 4+ |
| 9 | Orbital seasons | low | medium-high | invisible modifiers | postgame |

## Recommendation

Prototype **three**, in this order, each as its own ticket:

1. **Atmosphere skimming** on one giant (Dock Nine's ring giant or the Slag Fields giant) with a new low-value gas, so the economy for volatile ice and xenon stays with Pale; decide later whether Pale's comet reuses the same system for the real resources (it should).
2. **Sky survey** at one vantage landmark per Anchor body, writing one faint Meridian signal into the existing scanner flow. Cheap, and it makes the bigger sky meaningful immediately.
3. **Orbital drop orders** as a contract destination variant, one customer per system to start.

Everything else waits for play feedback. Owner decisions needed before any code: whether skimming may introduce a new early gas resource; whether inhabited bodies may be named customers; and whether anything may approach a second claim tier (recommendation: no).

## Data shapes for the top pick: atmosphere skimming

Content (`content/sectors.json`, validated in `src/content/load.ts`):

```jsonc
"skimBands": [
  {
    "id": "skim.dock-nine.upper-air",          // immutable namespaced id
    "name": "Upper air of the ring giant",
    "body": "bg.anchor.ring-giant",            // the background layer it stands for (presentation link only)
    "x": 1650, "y": -600,                      // world-space centre, at the sector edge nearest the body
    "length": 1400, "width": 260, "angle": -0.25, // a band the ship flies along
    "resource": "resource.giant-gas",          // owner decision: new low-value gas (Pale keeps xenon/volatiles)
    "unitsPerSecond": { "shallow": 0.5, "deep": 1.5 },   // whole units are granted on fixed tick intervals
    "heatPerSecond": { "shallow": 4, "deep": 12 },        // heat 0..100; above 100 the shield, then hull, burn
    "coolPerSecond": 10,
    "requires": "module.utility.gas-scoop"
  }
]
```

Module (`content/modules.json`): `module.utility.gas-scoop` with `scoopRatePermille` (multiplies units) and `heatShieldPermille` (slows heat), snapped to a utility socket like the boarding pod.

State (`src/domain/state.ts`, save schema +1 with a migration that sets `null`):

```ts
interface SkimState {
  readonly band: string;          // skimBands[].id
  readonly heat: number;          // safe integer 0..150, in tenths
  readonly progressTicks: number; // ticks toward the next whole unit (no fractional cargo)
}
// GameState.skim: SkimState | null
```

Commands and ticks (`src/domain/skim.ts`, reached only through `applyCommand` / `stepWorld`):

- `StartSkim { id, band }`: refused with one reason if no scoop is fitted, the ship is outside the band, the hold is full or the ship is docked; otherwise sets `skim`.
- `StopSkim { id }`: clears `skim` (also cleared automatically when leaving the band, docking, or jumping).
- `stepWorld`: while skimming, depth = distance from the band's edge to its centre line (shallow/deep thresholds); add heat, count ticks, grant whole units into cargo; when heat exceeds 100, apply the existing hazard damage rules (shield first, then hull); out of the band, heat cools. Events: `SkimUnit { resource, units }`, `SkimOverheating`, `SkimCooled`.
- Selectors: `selectSkim` for the HUD (heat bar, units per minute at this depth, the refusal reason), using the same functions as the command.

Tests (deterministic): yield per minute at each depth; heat to overheat time; damage order; refusals leave state untouched; replaying a command id is a no-op; save round trip and the migration fixture; offline credit ignores skimming (active play only).

Renderer: a world-space haze band in the giant's palette with sparse moving pixels (pooled, within the particle cap), heat tint on the ship only as a palette flash (off under Reduce motion), and the background giant already in place. No domain state is read from the background, and the background never decides yield.
