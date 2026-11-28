# Next

Bounded tasks in priority order.

## Quality passes ("triple A standards", owner 2026-11-28)

Done: sound (synthesised prototype cues, music layers, mixer, measured levels); game feel (shake, flashes, explosions, HUD pulses, Reduce motion). Done: balance harness and findings (`docs/balance/FINDINGS.md`); accessibility (text size, ore legend) and a frame-time baseline in the busiest scenes (`docs/testing/evidence/performance.md`). Next once the owner decides the retune: apply it and rerun `npm run balance`; then device performance runs (needs phones).

## Owner ideas recorded for later (not scheduled)

- **Specialty mini-games** (owner, 2026-11-28): optional, module-gated mini-games with four tiers each (precision extraction around explosive pockets and brittle crystal, derelict intrusion/hacking, salvage cutting, linguistics, gas skimming, biological sampling, boarding breach, signature scrambling). Design notes, masterplan guardrails (optional, never required, fair fallbacks) and a suggested first prototype: `docs/design/future-specialty-minigames-and-cargo.md`.
- **Visual cargo hold** (owner, 2026-11-28): the hold as containers by cargo class (bulk, tanks, padded racks, pallets, crates, berths for passengers/refugees), sized by hull and modules. Same document; suggested first step is a visual-only view of today's hold.
- **Translator voices** (owner, 2026-11-28): aliens speak through the ship's translator: synthesised species voices with distortion and digital fuzz that follow translator quality (fluency, translator module, hazards, range), text that glitches and resolves into the authored translation, authored comic mistranslations, and a "clean translator" accessibility setting. Owner follow-up: the translator may speak lines in a deliberately synthetic (AI-sounding) voice; the distortion needs pre-rendered clips from an owner-approved TTS provider (licence and budget first). `docs/design/future-translator-voices.md`.
- **Planet interactions** (owner, 2026-11-28): concept paper `docs/design/planet-interactions.md` (being written in the M5 batch).

## Owner input that unblocks gates (none of this stops engineering)

0. **Review the PixelLab art and record the terms.** 28 portraits (`art/review/portrait-candidates.png`) and 5 intro scenes (`docs/testing/evidence/m5-art/`) are candidates; approve or reject per asset in ART_REVIEW. Record PixelLab's current terms of use (commercial use) for this batch (masterplan §09.1). Optional: a title key-art image (not generated).
0. **Planet interactions**: three decisions in `docs/design/planet-interactions.md` (a new early gas resource; inhabited bodies as named customers; no second claim tier).
0. **Decide the balance retune.** `docs/balance/FINDINGS.md`: progression is about ten times faster than the masterplan's pacing for an attentive pilot; the proposed fixes change numbers the masterplan states (Kestrel mining rate, hull and drone prices, market recovery, combat rewards).
0. **Listen to it.** WAVs of every sound are written to `artifacts/audio-review/` by `npm run qa:capture`; or play with sound on. The masterplan wants a listening pass on a phone speaker and headphones.
1. **Play it.** `npm run dev`, or the built `dist/` on a phone browser in landscape. The M1 gate needs real people: ideally five newcomers, no coaching, timing first move → first ore → first sale → first fitting → first choice (masterplan §06.3). Nobody has played this build; only a script has.
2. **Art review:** `art/review/fleet-candidates.png`, `art/style/design-languages.md`, `docs/production/ART_REVIEW.md`.
3. **Portraits:** approve or decline a small PixelLab pilot (proposed: Brrk neutral 96×112 plus up to 3 variants). The dialogue shows a marked placeholder frame until then.
4. **Native spike (M0-08):** app identifier, device floor, macOS/Xcode host, Android tooling.
5. **Repository governance:** licence, CODEOWNERS, branch protection, and whether to open a pull request so CI runs (it has never run).

## M4 — chapters 1–4 (started)

Done: M4-06 the Drift; M4-07 chapter 3 mechanics (trade memory and brokerage, surrender, wreck recovery, scripted bosses, licences); M4-08 chapter 3; M4-05 chapter 2 by touch in the e2e. Before that: M4-01 the mission engine and chapter 1 (Broken Contract, The Empty Rock, Hollow-17), journal, comms, waypoints; M4-02 chapter 2 (More Than One Pair of Hands, The Ember Run, Second Seat) with stage routes and automation objectives.

| ID | Task | Acceptance |
|---|---|---|
| M4-03 | Deferred campaign rewards: starter docking pad (colony docking), first three mastery nodes (mastery system), circuit recipe and assembler blueprint (assembler), storage reserves, captain voucher (vouchers), an advanced scanner and upgraded beam (new modules, owner art/approval) | masterplan rewards complete |
| M4-09 | Kepler (fourth system) and chapter 4 (Ore Crown Dispute, Supply Line, Crownbreaker) | Union and Helix, a second claim, trade routes, the Crownbreaker boss |
| M4-10 | E2E: chapter 3 by touch (one route each), and a mid-chapter save/reload by touch | capture passes through Broken Armada |
| M4-11 | Economy follow-ups from chapter 3: station stock drifting back toward target over active time; fire every fitted weapon (boss length); nickel and volatile-ice sources come with Kepler and Pale | owner balance decision first |
| M4-12 | HUD: edge markers can sit under the minimap; the large target card covers a boss during its fight | phone screenshots |
| M5-F1 | Tutorial follow-ups: the talk step still says "Undock." after undocking; the narrowed sheet beside the coach card wraps station names; judge lesson pacing with people | novice test |
| M5-F2 | E2E: identify the earlier hit before the Ember vent rim (suspected raider timing) | capture log |
| M4-04 | Drift (third system) and chapter 3 | Freeport Compact, trade spreads, the capture tutorial 3.2 |

## M3 — core sandbox systems (done in engineering)

Done: Anchor as a three-sector system with gates, persistence, discovery, salvage, minimap and full map with courses; M3-03 boarding and capture with a ship broker; M3-04 contracts at Dock Nine (delivery, bounty, survey); M3-06 faction standing with price, work and raid consequences; M3-02 active scanner pulse and deep scan; M3-05 fleet orders (captains, remote mining and hauling); M3-07 Cinder, the second system (lane, fuel cells, Foundry Exchange, heat vents); the language prototype (Clicktrade, codex, favour clauses).

| ID | Task | Acceptance |
|---|---|---|

## M2 — first home vertical slice (engineering done; M2-05b done 2026-11-28)

Done: M2-01 claim and sockets, M2-02 power and construction, M2-03 refinery and recipe jobs, M2-04 mining and cargo drones, M2-09 capped offline production, M2-06 first pirate encounter, M2-07 ship ownership and a second ship, and the single-blocker part of M2-05.

| ID | Task | Acceptance |
|---|---|---|
| M2-08 | Vertical slice end to end | 1–2 hours playable with story context; human playtest |

## Carried follow-ups (small)

- Building art reads poorly against the rock (low contrast); manual socket placement; demolish/refund.

- Boarding: Red Wake response to captures (bounty hunters, closed docks) belongs to M3-06; capture tutorial mission 3.2 with the campaign; the masterplan capture loop's scan step (M3-02) and a surrender choice for badly damaged crews; towing the prize home instead of an instant transfer.
- Contracts: the other four masterplan templates (convoy escort, trade arbitrage shipment, creature research, colony emergency supply) need escorts, a second market and creatures; delivering from colony storage; a journal list in the menu.
- Factions: witnesses and sector jurisdiction; Freeport reconciliation (restitution plus three jobs) once Freeport exists; pinning three factions; faction episodes; ways to raise Red Wake standing (their own jobs and routes).
- Scanning: the discovery log (first sightings, best finds, coordinates); advanced scanners exposing concealed deposits; hazards for deep scan to reveal.
- Fleet: wingmen and combat orders (follow, protect, engage, retreat); salvage and trade-route jobs; specialists; insurance; repairing parked ships; recall from anywhere (a fleet page outside the Hangar); chapters raising command points.
- Cinder: its own weak raiders and story missions; heat as a ship stat (heat sinks, vents that cool).
- Languages: the other eight learnable languages; clarification requests in dialogue; an auto-translate toggle; Meridian codes as a research track.
- Station stock drifting back toward target over active time; selling modules back.
- Mining depth from the masterplan: heat, weak-point bonus, overflow bundles.
- Tap-to-move / one-thumb mode, pinch zoom, text-size setting, hints toggle.
- Three flyable hulls (the M1 gate lists three; one exists in gameplay).
- Asteroid erosion art instead of tint stages; cached 32-heading rotation benchmark (M0-04b).
- Per-tradition snap-on kits and palette clean-up (M0-06d); revise weakest hulls after feedback (M0-06c).
- Split `m0-verification` into the §04.5.4 job names after the first green CI run.
