# Magitech retrofit plan

Owner, 2026-12-06: "Let's begin retrofitting the entire game to fit this new direction. I still want all the same mechanics but fitted to this type of world direction." Direction record: `docs/adr/0003-magitech-direction.md`.

Status: **R1 built (candidate).** Owner answered the questions below on 2026-12-06 (all as suggested). Everything is candidate art until the owner approves it.

## 1. Rules for every phase

- Mechanics, numbers, ids and saves stay as they are. `src/domain` is not touched.
- The playable build works after every phase; `npm run art:compile`, `npm run check` and `npm run build` pass; the change is captured in the browser and looked at.
- Player-facing words go through the narrative-writing skill and are proposed to the owner before content JSON changes.
- No PixelLab spend without an owner-approved batch and budget.

## 2. Every mechanic, read as Magitech

| Mechanic today | Stays | Magitech reading (proposal) |
|---|---|---|
| Shields (recharge after a delay) | yes | **Wards**: a hexagon skin of light from the ship's crystal. The shield bar becomes the violet **ward** bar, the "magic bar that recharges" the owner asked for, with no new rule. |
| Heat (soft at 80, lockout) | yes | The crystal **rings** as you fire; push it and it locks up until it settles. The heat bar keeps its rule. |
| Power (fitting budget) | yes | The ship's **humstone core**: how much it can drive. |
| Engines, boost, brake | yes | Thrusters push; the fire burns purple and sheds a geometric wake by maker. |
| Damage types: kinetic, energy, ion, explosive | yes | Kinetic stays steel; energy becomes light; ion becomes arc (already violet); explosive stays. |
| Guns (autocannon, pulse laser, ion, railgun, missiles, plasma lance) | yes | Each conjures the weapon triangle as a small 3D pyramid on the muzzle while firing; shots leave through it. |
| Mining lasers | yes | The beam sings a seam: a split circle turns where it touches rock. |
| Resources (32) | yes | Quartz crystal is proposed as **humstone**, the ore magic runs on (id unchanged). Others keep their names unless the words pass finds a better fit. |
| Subsystems, armour, point defence, phase screen | yes | Read in the words pass. The phase screen is already violet. |
| Factions and makers | yes | Each maker's ships carry magic its own way (the wake, where the crystals sit). Red Wake magic is red, scavenger magic green. The Quor (silicon crystalline beings with violet resonance, masterplan) are the natural teachers of crystal tuning. |
| Story, codex, dialogue | yes | The setting gains humstone and its history; the plot is unchanged. Bible addendum first. |

## 3. Phases

| Phase | What changes | Owner input |
|---|---|---|
| **R1 Effects** (now) | A magic palette; player engine fire purple with a geometric wake by maker; enemy fire and wakes red (Red Wake) or green (scavengers); guns conjure a pulsing pyramid on the muzzle while firing; player wards violet hexagons; mining beam violet with the split circle; motes on hits. Render only. | Look at the capture |
| **R2 Ships** | The Magitech layer on all 31 hulls through the recipe pipeline (crystal glass, crystal bands, gems in clasps, one maker look each), style-gated, before-and-after sheets. | Approve the sheets |
| **R3 HUD and menus** | Ward bar violet, ring bar, a magic accent in the menu themes, small sigil marks on buttons. | Look at the capture |
| **R4 Words** | Names and descriptions (wards, humstone, ring), codex and lesson text, PIP's lines where they name tech, through the narrative skill. | Approve the bible addendum, then the text |
| **R5 World** | Stations and colony buildings with crystals, asteroids with humstone veins, sky sigils, drones. First pass built 2026-12-07 and a stronger pass 2026-12-08 (owner: the first was too quiet), candidate (rocks, stations, buildings, drones; sheets in `docs/testing/evidence/m7-world-r5/`); sky sigils not yet. | Approve the sheets |
| **R6 Sound** | A shimmer layer on guns, wards and engines in the synth cues. Built 2026-12-08, candidate: a glassy shimmer tuned to the humstone scale (five pure fifths on A 880) under the player's gun shots, Arcshell hits, the ripple ward, spells, the engine at speed and the mining beam, plus the Arcshell power-down and return (`src/audio/shimmer.ts`); enemy magic has none. Clips and `listen.html` in `docs/testing/evidence/m7-sound-r6/`. | Listen |
| **R7 Portraits and scenes** | Crystal and sigil details on PixelLab portraits and dock scenes. Paid; needs an approved batch and budget. | Budget |

## 4. Questions for the owner (answered 2026-12-06: yes to every suggestion; DECISIONS)

1. Does the shield bar become the magic (ward) bar, with no new rule? Suggested: yes.
2. Is quartz crystal renamed humstone? Suggested: yes, so mining feeds the magic.
3. Did the Quor teach the Reach crystal tuning? Suggested: yes, it fits their violet resonance and gives magic a history in the setting.
4. Enemy magic red for the Red Wake and green for scavengers, and the rest of the hostiles? Suggested: other hostiles keep their own colour without the prism.
5. Is the mining shape a circle split by a line? Suggested: yes.
