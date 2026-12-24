# Writing pass: the Workshop and Hangar's words, 2026-12-24 (candidate, to the owner)

Ticket M6-UI-STATION. Owner: "Yes to both, build the Workshop and Hangar first". Screen words only: no dialogue, no
mission text, no content JSON, no voice render. They live in `src/application/workshop-view.ts` (`STATION_WORDS`,
`HULL_JOB`) and are candidate until the owner has read them.

**What they are for.** Buttons, labels and short messages (layer A: what the player must know to buy, fit, fly).
Budget: 1 to 8 words on a button, chip or red message; one short sentence elsewhere. No jokes were in the old labels, so
none was kept or cut.

## The Workshop

| Where | Before | After |
|---|---|---|
| Buy button | Buy & fit · −850 | Buy & fit · 850 |
| A part you own | Fit (owned) | Fit it (its row says YOURS) |
| Remove | Remove | Take it off |
| Too dear | a grey button, the reason in its tooltip | 420 Cr short; pressed: "Not enough credits: 420 Cr short" |
| Too little power | the same | Needs 6 more power; pressed: "Not enough power: needs 6 more" |
| Hold would overflow | the same | Hold too full; pressed: "Sell some cargo first. It would not fit." |
| Fitted | a toast | the stamp FITTED (gun or cutter, seen on the hull) or INSTALLED (inside) |
| Nothing chosen | | Pick a part to see it on your ship. |
| Nothing sold | | This yard has nothing else for this spot. |
| The six numbers, long form | Advanced | All numbers |
| Battle sim | SIM | SIM, with "Practice fight" under it |

## The Hangar

| Where | Before | After |
|---|---|---|
| Lists | one list, yours over the yard's | two: Yours 2, For sale |
| Every ship, one line | class and maker | what it is for, with "Can't mine" where true: "Light fighter · Can't mine" |
| Three tiles | | 0 of 3 guns, None can't mine, 25 cargo |
| Comparison | | Gold mark: your Kestrel |
| Fly | Fly this ship | unchanged; afterwards "You're flying the Needle" |
| Buy | Buy · −5,500 | Buy · 5,500 |
| Second ship | a lesson card later | PIP at once, his own lesson line word for word: "Your second ship waits in the [[HANGAR]]. Fly it, or hire a captain to send it on jobs." with Fly it now and Later |
| A third or later ship | | "Your Burro waits in the Hangar. Fly it?" |
| Hold too big for the new ship | a grey button | "Sell cargo first: the Needle holds 25" |

**What each hull is for** (`HULL_JOB`, 34 hulls, two or three words each, taken from the hulls' own descriptions):
Survey miner (Kestrel), Light fighter (Needle), Salvage raider (Jackal), Courier (Pipit), Cargo skiff (Burro),
Prospector (Mole), Survey ship (Lantern), Freighter (Mule), Salvager (Sifter), Deep miner (Dredger), Heavy hauler
(Atlas), Drone tender (Osprey), Industrial cutter (Hammerhead), Mobile refinery (Hearth), Bulk excavator (Titan),
Blockade runner (Shade), Interceptor (Wasp), Escort corvette (Tern), Contract escort (Vow), Stealth frigate (Specter),
Scout (Manta), Defence frigate (Bastion), Expedition cruiser (Nomad), Monster hunter (Chimera), Science ship
(Reliquary), Battlecruiser (Leviathan), Mobile factory (Forge-Ark), Drone carrier (Mothership), Dreadnought (Dominion),
Excavation capital (Worldbreaker), Flagship (Meridian One), Swarm skiff (Gnat), Quiet scout (Murmur), Resonance miner
(Bell).

## Moved, not changed

The Freeport broker's line about sigils now shows when you open a sigil socket there, instead of on the bay at all
times. Part, hull and price-note texts are the content's own.

## Pass checklist

- Voice cards: only PIP speaks, with his existing line (candidate, unchanged). Done.
- Numbers: every price, shortfall and count is filled in from the same selectors the commands use
  (`tests/integration/station-views.test.ts`). Done.
- Watchlist and em dashes: none found. Done.
- Fit in the real boxes: measured at 844×390, 667×375, 1280×720, 1920×1080, Largest text and mirrored
  (`tools/qa/station-menus-capture.ts`). Done.
- Per-scene rubric: skipped, there is no scene.
- Owner review: not yet.
