# Sector edges and rocks (M6-WORLD-01)

Owner feedback, 2026-11-30 (`docs/design/owner-feedback-2026-11-30.md`, World): the hard line at a sector's edge becomes a fading caution zone into "the wilds", with the ship's AI turning you back at the limit; rocks get more looks, with a rule for what each look means and proper size names; small rocks react to a bump and drift back into orbit.

## 1. The wilds band

**Geometry.** A sector's `halfWidth` x `halfHeight` is the Reach's **beacon net**: charted, in comms range, and the only place content may sit. Outside it lies the **wilds band**, `edge.depth` units deep (400 in every sector, `content/sectors.json`). Its far side is the **limit**; a solid wall stands `EDGE_WALL` (140) further out as a safety net the autopilot never reaches in practice.

The band lies *outside* the old edge, not inside it. Gates sit 120–150 units from the old edge and every route, mission point and placement was authored against `halfWidth`, so an inside band would have moved half the content. Outside, nothing moves, every existing check ("outside the sector") already keeps content in the net, and the QA harness's routes (planned inside `halfWidth - 60`) never reach the band. Sectors gain no content and are not bigger in any way that matters; doubling sector size (M6-WORLD-SCALE) was a separate owner decision, since made: every sector doubled and the band kept its 400 depth (`docs/design/world-scale.md`).

**Rule** (`src/domain/edge.ts`, run by `stepWorld` after the ship moves; deterministic, no randomness):

| Where | What happens |
|---|---|
| Inside the net | Nothing new. The hologram fades in over the last 600 units. |
| Crossing out into the band | `EdgeEntered`. The first time in each sector (`edge.warned.<sector>` flag), PIP warns: a toast and a message-log entry (category *system*). The HUD alert reads IN THE WILDS: NO BEACONS, NO COMMS while you are out there. |
| At the limit | `EdgeRecall`: the autopilot takes the helm (`state.edgeRecall` = the tick). The pilot's stick is ignored; the autopilot brakes while still moving outward, turns the ship toward the net and flies it back at 70% throttle. A toast and log line every time; the HUD alert reads IN THE WILDS: AUTOPILOT HAS THE HELM; a dashed teal ring turns round the ship. |
| Back halfway into the band | `EdgeReleased`: the helm is the pilot's again. A ceiling of 20 s means the autopilot can never hold on for ever; a jump, a tow or any sector change hands it back at once. |

Hostiles move within the same hard bounds as the player, so the band is no hiding place from a raider's guns; they still spawn inside the net. Allies and convoys keep to their authored routes inside the net.

**Content check.** The loader (`netProblems` in `src/content/load.ts`) refuses any station, contact, claim site, gate, landmark, hazard, fixed rock or cluster centre that reaches past the net, and the sector start; fauna, vaults, scenario points, encounter posts and waypoints were already checked against the net. Nothing in the shipped content offended.

**Lines.** PIP's voice: short, dry, on your side.

- First time past the net in a sector (toast "PIP: comms end here. The wilds."): *"PIP: That's the end of the beacon net. Past it: no comms, no charts, no tow. The wilds. I'd turn round."*
- At the limit (toast "Disengaging. Beacon net ends here."), one of: *"PIP: Disengaging. Beacon net ends here. I have the helm until we're back inside."* / *"PIP: Disengaging. That's the wilds, and we don't have the paperwork. Turning us round."* / *"PIP: Disengaging. No beacons, no comms, no rescue. I'm being sensible for both of us."*

**Look** (`drawEdge` in `src/render/flight-scene.ts`, render only, palette colours): the old one-pixel border is gone. Over the last 600 units before the edge a caution hologram fades in: four stepped amber strips across the band (the last hazard red), hologram scanlines rolling a row at a time, a sparse amber dot grid fixed to the world, a dashed amber rule along the net's edge (with a flicker), chevrons at mid-band pointing back inside and creeping inward, and a red dashed rule at the limit with hazard ticks beyond it. Reduce motion stills the flicker, the scanline roll, the chevrons and the autopilot ring.

**Later: breakable wild zones (designed, not built).** `edge.opensWith` (a flag key, `null` everywhere now) is reserved for a mission to open one sector's edge. The intended rule: while the pilot holds that flag the limit does not recall them in that sector, the band stops being empty, and content tagged for the wild zone may sit beyond the net (the loader would then check it against the opened bounds instead). Building it needs: a wild-zone extent per sector, its own threat table, what "no comms" means in play (no calls, no tow, no scanner charting?) and a way back. Until then the loader refuses a non-null `opensWith`, so nobody can half-open an edge by accident.

## 2. The rock look rule

What a rock looks like tells the pilot what it is. Only some of the look means something, and the rule says which (`src/domain/rock-looks.ts`):

| Part of the look | Means | How it is drawn |
|---|---|---|
| Colour ramp + signature mark | **The resource.** One family per resource, never shared (copper had ferrite's look; it now has its own). | Flecks, veins, prisms, gas pockets, vents, fronds, carapace plates, inlays (below). |
| Size | **The size class**: **boulder** (large), **rock** (medium), **meteoroid** (small). How much it holds (1.6x, 1x, 0.6x of the usual), and whether a hull can knock it about (only meteoroids drift). | Sprite 62, 38, 22 px; bigger rocks carry more detail, never a blown-up small one (masterplan §10.2). |
| A bright exposed lode | **Rich**: at least 1.5x the usual yield for its size in this sector (the field's middle yield x the size factor). Rich clusters and authored rich rocks read rich; ordinary field rocks rarely do. | Long bright seams in the mark colour's two top tones with glints, plus more of the family's own mark. |
| Form | **Nothing.** Variety only, so a field never repeats one rock. | Three per family (a, b, c): the round chunk, a **slab** (drawn out, one crack), **fractured** (three cracks with lit lips), **rubble** (a lump and two fragments) or **capped** (a frost cap). |
| Darkening as it is worked | How much is left (unchanged: three tint stages). | Render tint. |

Hardness belongs to the resource, so it reads from the resource's look and is said in words on the info panel and in the Codex ("tough: cuts at 80%", "hard: cuts at 55%").

**Names.** The masterplan speaks of small, medium and large nodes; in play they are boulder, rock and meteoroid, used on the target card ("Rich boulder", "Meteoroid"), the info panel (a line per meaning) and the Codex's new **Rocks** page ("Reading a rock", then each resource whose rocks lie in a sector you have flown). "Pebble" is not used: it is a hull's name in the ship catalogue (masterplan v1.1 §6).

**Families and forms** (`art/recipes/asteroids.json`, `looks`):

| Family | Body / mark | Forms b, c |
|---|---|---|
| ferrite | brown stone, ochre flecks | slab, rubble |
| silicate | pale grey, silver glints | fractured, rubble |
| ice | blue-white ice | fractured, rubble |
| copper (new) | graphite stone, rust-red veins | slab, rubble |
| carbon | gunmetal, steel glints | fractured, capped |
| quartz | indigo, violet prisms | slab, fractured |
| nickel | slate, green veins | slab, rubble |
| volatile | pale crust, dark vents | fractured, rubble |
| xenon | graphite, blue gas pockets | slab, capped |
| reef | violet, coral fronds | slab, rubble |
| husk | brass carapace | slab, rubble |
| relic | gunmetal, gold inlays | fractured, rubble |

Every family has 3 sizes x 3 forms x plain/rich = 18 sprites, ids `asteroid.<family>.<size>[-b|-c][-rich]`; the base ids are the old sprites, pixel for pixel. The form is picked per rock from a hash of the sector seed and the rock id (`rockForm`), which leaves the sector's random stream, and so every rock's place, resource and yield, exactly as before. `npm run validate:content` checks every look the rule can pick exists for every resource. All of it is **candidate** art (`docs/production/ART_REVIEW.md`).

## 3. Meteoroids knock loose

`src/domain/rocks.ts`, inside `stepWorld` (fixed 30 Hz, no randomness):

- A ship **driving into** a meteoroid (at least 4 units/s toward it) knocks it: the closing speed along the line between them, times (1 + 0.6 restitution), goes 88% to the meteoroid and 12% back off the ship (the ship is far heavier and keeps most of its speed). The meteoroid is put just clear of the hull. A `RockBumped` event fires at 6 units/s or more (a soft click at 30+).
- Loose, it drifts on a damped spring home (natural frequency 0.6 rad/s, damping 0.8/s, a little under critical): it floats out ahead of the ship, eases back and settles with at most a small overshoot, usually within 10–15 s, then snaps the last pixel home and stops being loose. Speed is capped at 140 units/s and distance from home at 200; at the end of its tether it holds like a boulder.
- It slides off anything solid (boulders, rocks, stations, contacts, claims, landmarks, a shut vault seal). A hull that is not driving into it lets it pass beneath, so a ship parked between a meteoroid and its home never traps it. Docked, loose meteoroids still drift home; leaving the sector puts every one home at once.
- Boulders and rocks are walls as before. Hostiles still treat every rock as an obstacle.

**Why domain and saved.** Where a rock is decides mining range (`distanceToAsteroidSurface`), targeting (the target card's position), drones' cutting beams and collisions, so a render-only wobble would have drawn a rock where the game does not think it is. The drift is therefore domain state and saved: **save schema 21** adds `edgeRecall` (number or null) and, on a meteoroid away from home only, `loose: { hx, hy, vx, vy }` (its home and drift velocity; `x`/`y` stay where it is now, so every existing reader of rock positions is right without change). A v20 save migrates with the helm free and every rock at home, exactly as written (`tests/fixtures/save-v20-shale-west-edge-coasting.json`, written by the d5b5b8b build). The decoder refuses a loose boulder or rock, a drift beyond its tether or faster than its cap, an unknown field, and an autopilot that took the helm in the future. A small visual tumble (whole rotation steps proportional to its distance from home) is render only.

## Verification

`tests/integration/edge-and-rocks.test.ts` (17 tests): content placement and the loader's refusals; the warning once per sector; the recall at the limit with the stick held; the stick ignored during a recall; release halfway in; determinism and a save in the middle of a recall; the v20 fixture; bumps, drift, settling home exactly, boulders unchanged, the tether, a parked ship not trapping a meteoroid, refused saves; mining range following a drifting meteoroid; the look rule (forms from the seed, the rich threshold, rich clusters reading rich), the Codex page and the info panel lines. Evidence screenshots: `docs/testing/evidence/m6-world-01/`.
