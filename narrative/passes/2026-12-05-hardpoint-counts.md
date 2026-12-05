# Writing pass: hardpoint counts and the resale line, 2026-12-05 (candidate)

Ticket M6-HARDPOINTS-03, branch `m6-hardpoints-03`. The owner's answer to the M6-HARDPOINTS-01 report: "Fix the ship descriptions and re-record Mara's line: yes." Keep each line's voice and joke and fix only the facts. Also the words for the owner's resale rule ("Selling an upgraded ship: get half the extra-spot fees back"). **Candidate, pending owner review.**

## Architecture

- **Hull descriptions** (`content/hulls.json` `description`; the Hangar's for-sale detail and the codex). Purpose: what kind of ship this is, in one or two lines. Layer B (the slot counts the player acts on are in the summary line under it, generated from the slots). A count in the description that disagrees with that summary is a contradiction on the same screen, so every count must match `content/hulls.json`.
- **The Crownbreaker's description** (`content/enemies.json`; the target panel and codex). It names the Leviathan hull it flies, so it follows the Leviathan fix.
- **Mara's prize report** (`content/dialogues/mara-prize.json`, node `report`, page 1; voiced). Purpose: the prize Jackal is in the Freeport hangar and the court pays 3,000. Layer A: the money. Layer C: her eye for a hull. The count is a detail she would get right.
- **The resale line** (Hangar detail of a parked ship that has opened extra spots, beside Sell; `spotRefundLine` in `src/application/selectors.ts`). Purpose: say why the sale price is higher than the bare hull. Layer A at the moment of sale.
- **PIP's extra-spots lesson** (`lesson.extra-spots`). Considered for a resale note; left alone (below).

## Checked against the data

Counts from `content/hulls.json` slots (`type`, `mount`) and `extraMounts`. A "gun mount" is a built-in weapon slot; extra spots are not counted (they come locked, and the Workshop shows them as padlocks).

| Hull | Guns (mounts) | Mining | Utility | Description claims before | After |
|---|---|---|---|---|---|
| Jackal | 2 (both starboard, at x +20) | 2 (port bow, x −21 and −16, y −21 and −20) | 3 | three weapon mounts; no mining gear | two gun mounts to starboard; two cutting lasers at the port bow |
| Wasp | 5 (fixed, port, starboard, 2 turret) | 0 | 3 | three gun mounts | five gun mounts |
| Dredger | 4 | 2 (forward, y −32) | 3 | three cutters on a forward rig | two cutters |
| Titan | 6 | 4 (forward, y −49/−50) | 5 | Five excavation tools | Four |
| Lantern | 2 | 2 | 4 | four utility mounts, a light mining tool | four utility mounts (kept), two light mining tools |
| Leviathan | 8 (6 turret, port, starboard) | 0 | 5 | eight turrets | eight gun mounts |
| Gnat | 3 (2 starboard, port) | 0 | 1 | a welded-on gun | three welded-on guns |
| Mara's Jackal | 2 | | | three gun mounts | two gun mounts |

Counts already right and kept: Needle "two weapon mounts, no mining gear"; Mole "two cutting tools"; Hammerhead "four tools"; Bastion "five gun batteries"; Nomad "two mining tools"; Dominion "ten gun mounts". `tests/unit/hull-description-counts.test.ts` now reads every such count and checks it against the slots.

## Lines

| Where | Before | After | Words |
|---|---|---|---|
| Jackal (`content/hulls.json`) | Ragline salvage raider, the hull Red Wake pirates fly. Tough, three weapon mounts, room for cargo, no mining gear. | Ragline salvage raider, the hull Red Wake pirates fly. Tough, two gun mounts to starboard, two cutting lasers at the port bow, room for cargo. | 24 |
| Wasp | Helix Forge interceptor: a black stepped wedge with three gun mounts and very little else. | Helix Forge interceptor: a black stepped wedge with five gun mounts and very little else. | 15 |
| Dredger | Union Works deep miner: three cutters on a forward rig and bunkers for what they bring up. | Union Works deep miner: two cutters on a forward rig and bunkers for what they bring up. | 17 |
| Titan | Union Works bulk excavator. Five excavation tools and a hold the size of a small station. | Union Works bulk excavator. Four excavation tools and a hold the size of a small station. | 16 |
| Lantern | Vela Dynamics survey ship: sensor mast forward, four utility mounts, a light mining tool. | Vela Dynamics survey ship: sensor mast forward, four utility mounts, two light mining tools. | 14 |
| Leviathan | Helix Forge battlecruiser: eight turrets on stepped decks along an armoured spine. | Helix Forge battlecruiser: eight gun mounts on stepped decks along an armoured spine. | 13 |
| Gnat | Scavenger swarm skiff: a stolen cockpit pod, one thruster and a welded-on gun. Nobody sells these; you take one. | Scavenger swarm skiff: a stolen cockpit pod, one thruster and three welded-on guns. Nobody sells these; you take one. | 20 |
| Crownbreaker (`content/enemies.json`) | … a Helix Leviathan taken off the Crown corridor, its eight turrets kept and its colours burned off. … | … its eight gun mounts kept and its colours burned off. … | (one word) |
| Mara, `mara-prize.report` p1 (voiced) | Saw your prize come into the Freeport hangar with a boarding collar still on its flank. Ragline hull, three gun mounts, room for cargo, and Kade's paint on it. | Saw your prize come into the Freeport hangar with a boarding collar still on its flank. Ragline hull, two gun mounts, room for cargo, and Kade's paint on it. | 30 |
| Hangar sale line (new) | (none) | Includes half the yard fee for 1 extra spot (850 Cr) · plural: Includes half the yard fees for 2 extra spots (2,037 Cr) | 10 |

Not changed on purpose:
- **The hostile Gnat** (`enemy.scavenger.gnat`, "one thruster and a welded-on gun"): a hostile flies its own one-weapon list (`weapon`), not the hull's slots, so for the ship you fight the count is true. The capturable hull's description now says three.
- **Wrecks**: the Dredger Grindstone ("Her cutter is worn smooth") and First Haul ("her cutter drum") use "cutter" for the rig, not a count.
- **Tern** ("Guns forward"): a placement, not a count. Its four guns sit on the flanks (2 port, 2 starboard) but their side arcs reach forward. Owner question below.
- **Art recipe** `art/recipes/hulls/leviathan.json` says "eight turrets" in its art brief. Not player-facing; left for the art pipeline.

## Jokes (listed before any fix)

- Wasp: "and very little else". Kept word for word. With five guns it lands harder.
- Titan: "a hold the size of a small station". Kept.
- Gnat: "Nobody sells these; you take one." Kept. "one thruster and three welded-on guns" puts more guns than engines on a scrap skiff: the fact fix sharpens the image; no joke added or cut.
- Crownbreaker: "its colours burned off" and "rams what will not move". Kept.
- Mara: "and Kade's paint on it" (her dry detail). Kept. Her line keeps her brief radio register: a list of what she saw, no feelings.
- Jackal, Dredger, Lantern, Leviathan: no joke in the line before or after.
- Resale line: plain UI, no joke (T23: not every line jokes).

## Diagnosis

- Jackal: the owner-approved proposal kept as written. "no mining gear" was false (two mining slots) and is cut, replaced by where the cutters are. Four-item list: it is a spec sheet in a salesman's voice, the same shape as before (T05 not triggered; the items are not a reflex triplet). "two … two …": mirrored cadence risk (T06) checked; the two halves differ in length and end differently ("to starboard" / "at the port bow"), kept.
- "turrets" → "gun mounts" (Leviathan, Crownbreaker): six of the eight are turrets now, two are side guns; "gun mounts" is the game's word for both (Needle, Wasp, Dominion).
- Mara: a fact fix only. She saw the hull in the hangar; she would count right (T26 not triggered).
- Resale line: verb first; "yard fee" is the Workshop's own word ("Locked · yard fee 1,700 Cr"); "extra spot" is the established name; digits for the count and the price, as in UI text; the amount in brackets like the spot toast ("Extra spot open on your Jackal (1,700 Cr)"). The share comes from content (`resalePermille`), so the word "half" changes if the share does.
- Em dashes: none added. `[[ ]]`: none involved.

## PIP's extra-spots lesson: left alone

The brief allowed a resale note in PIP's lesson only if it fits. It does not, for three reasons:
- **Information once, when it matters** (rule 3). The lesson fires at the Workshop, when the player is about to open a spot. Resale matters at the broker, and the Hangar now says it there, next to the price.
- **Budget.** The detail is 27 words of a 30-word budget ("An opened spot stays with this ship. Each new one costs half as much again as the last.\nAnything fitted there draws power. The reactor has been informed."). A resale sentence would push it over, or cut PIP's joke.
- **Voice.** The lesson is voiced (`pipcard.lesson-extra-spots-why`). A change means a re-render of a PIP clip while another branch re-renders PIP's clips.

## Voice

- `mara-prize.report` re-rendered with `tools/voice/render.ts --stale` (her cast voice, `comms` preset, the same chain and seed). It was the only stale clip (`--list-stale`). Every other file under `audio/voice/` is byte-identical; `audio/voice/clean/index.json` changed only in Mara's entry.
- Whisper base.en (`tools/voice/asr-check.py`): WER 10.3%, the same as the old clip. Heard: "Raglan Hall, two gun mounts, room for cargo and caves paint on it": the names (Ragline, Kade's) as before, the changed words exact.

## Pass checklist

- Load cards: done (Mara Venn; PIP for the lesson decision; no new speaker).
- Scene packet and context verified: done (counts and positions from `content/hulls.json`; the prize is always a Jackal: `mara-prize.json` entries and the Dazzle's tow line; the resale numbers from `saleOffer`).
- Purpose and layer A per surface: done (above).
- Jokes listed: done (all kept, none added, none cut).
- Diagnosis with codes: done (T05, T06, T23, T26 checked; no fix needed beyond the facts).
- Surgical revision with kept lines: done (only the count words changed; every other word kept).
- Automated release check: `tests/unit/hull-description-counts.test.ts` (every count against the slots, plus Mara's line against the Jackal), `tests/integration/spot-resale.test.ts` (the resale line's wording, singular and plural), the existing narrative lint in `npm run check`.
- Ids and links untouched: done (`voice` ids, node ids, choices unchanged; `lines.ts` changed only the recipe text).
- Rubric: N/A (descriptions, one UI line, one fact in one dialogue page).
- Fit in the real box: the resale line on the Hangar detail at 844x390 and 1280x720 (`docs/testing/evidence/m6-hardpoints-03/`). On the phone it wraps before "Cr)". The hull descriptions were not captured (lengths change by at most four words; the Jackal's grows from 19 to 24 words).
- Owner review: not yet. Questions: the Tern's "Guns forward"; whether the hostile Gnat should also show three guns.
