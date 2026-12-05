# M6-HARDPOINTS-02: extra spots bought at a shipyard

Status: **built, candidate.** Merged into `claude/optimistic-newton-c2ems9` (merge 91a88ad of branch commits d884e52 and c256a3d). The words and art are candidate until the owner reviews them. The lead wrote this report from the build agent's hand-off.

## The owner's decision
"We should be able to upgrade it. With fists." The lead reads "fists" as "fees" (still to be confirmed with the owner). The owner asked the lead to work out the rules. These are the rules the lead gave the owner:
- **Fee:** 12% of the hull's list price, with class floors S 500, M 1,500, H 4,000 and C 10,000. Each further spot on the same ship costs ×1.5, rounded to 50.
- **Where:** the Workshop at any station that sells hulls.
- **Permanent:** an opened spot stays with the ship.
- **What fits:** guns up to the spot's size, or point defence; a cutting laser on fixed-mount spots.

## What changed
- **Content:** `content/shipyard.json` `extraSpots` holds the price rule and `alsoTakes`. The loader checks it.
- **Domain:** `src/domain/extra-spots.ts` has the price function (standing applied through `priceAt`), `openSpotQuote`, `shipHull`, `slotTakes`, `hasShipyard` and `sortedSpots`.
- **Command `OpenExtraSpot {ship, spot, expectedFitVersion, quotedPrice}`:**
  - Works for the flown ship or a hangar ship parked at this station.
  - Refused for every invalid case: not docked, no yard, can't afford, unknown ship or spot, already open, ship elsewhere or busy, stale fit or quote.
  - Idempotent on command id.
  - Emits `ExtraSpotOpened` and sets `did.open-spot`.
- **Save schema 28:** `openedSpots` is kept on the flown ship and on each hangar ship. The v27→v28 migration opens none.
  - Fixture: `tests/fixtures/save-v27-jackal-docked-at-dock-nine-kestrel-needle-hangar.json`.
  - Forged spot lists are refused, and so are fits on unopened spots.
- **Workshop:**
  - Padlock sockets at the `extra-N` anchors.
  - A card shows the place, what fits, the fee and an Open button, with a two-tap confirm ("Pay … Cr?").
  - `spreadSockets` (`src/ui/hub.ts`) keeps socket centres at least 34 CSS px apart. It fixes the Jackal's overlapping spot padlocks and its overlapping mining sockets.
- **Flight:** a fitted spot draws its weapon at `extra-N`, fires and launches missiles from there, and a cutter would get its own beam.
- **Feedback:** a toast, the `ui.snap` cue, and a PIP lesson `lesson.extra-spots` with a coach target. The words are in `narrative/passes/2026-12-05-extra-spots.md`, unvoiced.
- **Tests:**
  - New: `tests/unit/extra-spot-price.test.ts` (9) and `tests/integration/extra-spots.test.ts` (13).
  - The boss-window tests now buy the spot through the real command (`boughtSpot` helper; `openSpot` in `ttk.ts`). No bound changed.

## Prices (list; standing changes the fee paid)
| Hull | Spots | 1st | 2nd | 3rd |
|---|---:|---:|---:|---:|
| Kestrel / Pipit | 2 | 500 | 750 | — |
| Needle | 4 | 650 | 1,000 | 1,500 |
| Mole / Sifter | 2 | 1,500 | 2,250 | — |
| Lantern | 1 | 1,500 | — | — |
| Jackal | 2 | 1,700 | 2,500 | — |
| Mule | 4 | 2,150 | 3,250 | 4,850 |
| Wasp | 4 | 2,900 | 4,300 | 6,500 |
| Shade | 2 | 3,000 | 4,500 | — |
| Tern | 2 | 3,600 | 5,400 | — |
| Dredger | 4 | 4,000 | 6,000 | 9,000 |
| Atlas | 2 | 4,550 | 6,850 | — |
| Osprey | 2 | 5,050 | 7,550 | — |
| Specter | 1 | 5,400 | — | — |
| Hammerhead | 4 | 6,700 | 10,100 | 15,100 |
| Hearth | 2 | 7,800 | 11,700 | — |
| Manta | 2 | 8,150 | 12,250 | — |
| Bastion | 2 | 8,650 | 12,950 | — |
| Chimera | 2 | 12,000 | 18,000 | — |
| Reliquary | 2 | 13,200 | 19,800 | — |
| Leviathan | 4 | 26,400 | 39,600 | 59,400 |
| Forge Ark | 4 | 29,400 | 44,100 | 66,150 |
| Mothership | 4 | 33,600 | 50,400 | 75,600 |
| Worldbreaker | 2 | 39,000 | 58,500 | — |
| Dominion | 4 | 43,200 | 64,800 | 97,200 |

Gnat, Burro, Nomad, Titan and Meridian One have no extra spots.

## Balance
- **ttk:** every number is identical before and after; the "+spot" rows are now real bought spots. Boss rows:
  - ch5 Jackal AC+RAIL + spot ION vs Comet Maw: 6.1 min.
  - ch6 vs Glassmother: 5.4 min (pacify route 3.2).
  - ch4 armoured Jackal vs Crownbreaker: 3.0 min.
- **Economy** (20 seeds × 90 min):
  - Miner, contractor and colonist are unchanged.
  - The hunter opens the Kestrel's first spot for its spare autocannon in 9 of 20 runs, at a median of 5.2 min. Its skirmisher kills go from 29 to 39 and runner kills from 8 to 22; median worth is unchanged.
  - The miner can afford the Mole's first spot at about 14.6 min and the Dredger's at about 38 min.
  - No agent flies the Jackal through the campaign. At about 31,000 Cr an hour, its 1,700 fee is a few minutes of mining.

## Evidence (`docs/testing/evidence/m6-hardpoints-02/`, `tools/qa/extra-spots-capture.ts`, production build, real taps)
Files starting `phone-` are 844×390 at DPR 2; files starting `pc-` are 1280×720.
- **Workshop steps:** `{phone,pc}-workshop-{1..6}-*.png` and `-sheet.png` (locked spots, fee, confirm, opened, autocannon offer, fitted).
- **Can't afford:** `{phone,pc}-blocked.png`.
- **PIP lesson:** `{phone,pc}-lesson*.png`.
- **Flight:** `{phone,pc}-flight-{port,starboard}*.png`. In the port-bow shot only the spot turret reaches the raider; the simulation confirms the raider takes damage only with it.
- **Balance:** `ttk-{before,after}.md`, `economy-{before,after}.md`.
- **Console:** `capture-log.txt`, no console errors.

## Lead's verification on the merged branch
- `npm run art:compile`: exit 0.
- `npm run check`: exit 0 (1,254 tests).
- `npm run build`: exit 0.
- The lead looked at the phone Workshop sheet and the spot card.

## Open for the owner
1. No extra spot is a fixed nose mount, so no spot can hold a cutting laser yet. Should some hulls get a fixed nose spot?
2. Resale ignores opened spots, and the fee is not refunded.
3. Standing changes the fee, as with other yard prices.
4. Confirm that "fists" means fees.
5. The starter Kestrel has two 500 Cr spots, so PIP's lesson comes early, at Dock Nine.
6. The words are candidate.

## Not verified
- Not played by a person or on a device; `qa:capture` not run.
- The toast was not captured.
- The economy run used 20 seeds, not the committed report's 100.
- The Workshop UI offers opening only on the flown ship. Hangar ships work through the command and are tested.
- Possible: a utility kit's free-anchor pick could land on an unfitted `extra-N` anchor. Not seen in the captures.
