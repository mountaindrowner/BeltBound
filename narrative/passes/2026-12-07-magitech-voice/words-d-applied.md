# Words styling D, applied (M7-WORDS-01)

The owner chose styling D, "Shields that sing", on 2026-12-07 ("let's do the Shields that sing. Like shield words."), and asked for magic to be measured like a science with limits that stay unknowable. Canon: `../2026-12-06-magitech-words/bible-addendum.md` (rewritten for D and measured magic). Owner: "Not everything has to be remade. Just make sure that relevant texts are changed." So only text that names a renamed thing, or describes tech that now runs on humstone, changed.

**Status: applied, candidate.** Ids, numbers, rules, `{tokens}`, choice ids and `next` links are untouched. Nothing in `src/domain` changed.

## What changed (27 strings in 13 files)

| File | Strings | Voiced |
|---|---|---|
| `content/resources.json` | 1 | |
| `content/sectors.json` | 7 | |
| `content/modules.json` | 4 | |
| `content/buildings.json` | 4 | |
| `content/species.json` | 1 | |
| `content/expeditions.json` | 1 | |
| `content/missions.json` | 1 | |
| `content/tutorial.json` | 1 | 1 (`pipcard.lesson-extra-spots-why`) |
| `content/dialogues/sorrel-harbourmaster.json` | 1 | 1 (`sorrel-harbourmaster.trade`) |
| `content/dialogues/mara-drift-lane.json` | 1 | 1 (`mara-drift-lane.bring.p2`) |
| `src/application/selectors.ts` | 3 | |
| `src/application/set-piece-toasts.ts` | 1 | |
| `src/application/save-codec.ts` | 1 | |

Also: `audio/voice/cast.json` gains one pronunciation (`Humstone`), the three clips are re-rendered (record: `audio/provenance/voice.m5-voice-03.md`, "Words styling D"), two test expectations follow the new words (`tests/integration/combat-depth.test.ts`: the `Heat lock` row and `LOCKED Ns`; no bound changed), and the full capture's heat check reads `LOCKED` (`tools/qa/capture.ts`).

### Names

| Where | Before | After |
|---|---|---|
| `resources.json` quartz-crystal name | Quartz crystal | Humstone |
| `modules.json` thermal-sink name | Thermal sink | Crystal damper |
| `selectors.ts` heat label while locked (HUD, Ship page) | `OVERHEATED 3s` | `LOCKED 3s` |
| `selectors.ts` advanced stats row label | Overheat | Heat lock |

### Humstone in the world

| Where | Before | After |
|---|---|---|
| Freeport resources note | Carbon, quartz and salvage plate sell cheap here | Carbon, humstone and salvage plate sell cheap here |
| Broken Armada, escort wreck | The targeting optics were quartz; | The targeting optics were humstone; |
| Glass Shoal description | Quartz grows out of the stone in clusters that catch the cold star; | Humstone grows out of the stone in clusters that catch the cold star and hum as you pass; |
| Glass Shoal resources note | Quartz crystal and carbon everywhere; the Shoal itself is rich in quartz, | Humstone and carbon everywhere; the Shoal itself is rich in humstone, |
| Glass Shoal, Union dredger wreck | A Union dredger that cut quartz until its own canopy frosted over with it. | A Union dredger that cut humstone until its own canopy frosted over with it. |
| Helix Gate resources note | Helix buys copper, carbon, quartz, glass and plate dear | Helix buys copper, carbon, humstone, glass and plate dear |
| Silent Vault resources note | silicate, carbon and crystal. | silicate, carbon and humstone. |
| Quor species (Codex) | Silicon crystalline people with shifting inner light. A Quor greets you … | Silicon crystalline people with shifting inner light, who first taught the Reach to tune humstone. A Quor greets you … |

### The core, and tech that now runs on humstone (light flair, readable first)

| Where | Before | After |
|---|---|---|
| Cutting laser Mk II | Hotter focus, half again the extraction rate, and a bigger bite of the reactor. | A hotter-tuned focus stone: half again the extraction rate, and a bigger bite of the core. |
| Shield booster | A second shield emitter: forty more points … | A second shield emitter with its own humstone: forty more points … |
| Crystal damper | Radiator fins and a coolant loop: sheds 8 more heat a second, … | Damping collars on the core's humstone and a coolant loop: sheds 8 more heat a second, … |
| Solar array | Twenty units of power. Everything that works needs some. | Mirror vanes tuned with humstone: twenty units of power. Everything that works needs some. |
| Shield array | Three projector vanes throw a field over the rock. … | Three humstone vanes throw a shield over the rock. … |
| Fusion reactor | Sixty units of power, three solar arrays' worth, … | A humstone spark lights the burn: sixty units of power, three solar arrays' worth, … |
| Assembler | … crystal into optical lattice, and those into drone chassis, power cores and shield coils. | … humstone into optical lattice, and those into drone chassis, shield coils and the power cores a ship's humstone sits in. |
| PIP lesson, extra spots (voiced) | … draws power. The reactor has been informed. | … draws power. The core has been informed. |
| Save import refusal | the fit of your {ship} exceeds its reactor | the fit of your {ship} exceeds its core |

### The lock

| Where | Before | After |
|---|---|---|
| FIRE reason while locked | Guns locked: overheated, cooling down | Guns locked: the crystal is cooling |
| Advanced stats, Heat lock row | All guns together never overheat | All guns together never lock |
| Coolant toast | Coolant vented: the overheat is gone. | Coolant vented: guns unlocked. |
| Great Haul manifest, coolant | Coolant: each unit vents an overheat in the tail | Coolant: each unit clears a heat lock in the tail |
| Tail of the Giant objective | (advised: each unit vents an overheat) | (advised: each unit clears a heat lock) |

### Voiced lines (Sorrel and Mara: actively wrong, they name a good the Market now calls Humstone)

| Clip | Before | After |
|---|---|---|
| `sorrel-harbourmaster.trade` | [[CARBON]], [[QUARTZ]] and [[FERRITE PLATES]] are cheap here; | [[CARBON]], [[HUMSTONE]] and [[FERRITE PLATES]] are cheap here; |
| `mara-drift-lane.bring.p2` | Drift carbon and quartz go for nothing over there | Drift carbon and humstone go for nothing over there |
| `pipcard.lesson-extra-spots-why` | The reactor has been informed. | The core has been informed. |

## Kept on purpose

- **Every Shield word** (owner: "Like shield words"): the bars, the shield booster, shield coils, the shield array, the shield wall, the Helix shield frigate, and all recorded lines that say shields.
- **Heat** on the HUD and in the world (vents, coolant, creatures that hunt warm ships), and the Falserocks' "cool down or leave".
- **Target lock, guns and damage types**: unchanged (owner: mechanical).
- **Power core, colony Solar array and Fusion reactor names**: kept (owner), flair only in descriptions.
- **Recorded lines that are not actively wrong**: PIP's expedition lesson ("[[COOLANT]] vents an overheat", `pipcard.lesson-expedition-why`) names no on-screen word, so it stays; Achterberg's rebuilt reactor (a big ship's plant); Ivo's "the big reactors" (colony fusion).

## Held back, ready to apply

**A. The shield word** (update, later on 2026-12-07: the owner wants neither plain Shield nor plain Ward, but a new word between the two; options in `shield-word-options.md`). Where that word goes, whichever it is, by row in `../2026-12-06-magitech-words/inventory.md`:
- Names: M1 and M2 (Shield coil, item and recipe), M3 and M4 (Shield array and its locked text), M6 (Shield booster), M15 (boss phase Shield wall), M16 (Helix shield frigate).
- Text naming them: M14 and M18 (Crownbreaker and Bastion descriptions), M20 (supply-line reward), M21 (Crown claim defence), M42 (boss bar `SHIELD WALL`), M49 and M51 (defence and wall toasts), S13 (colony building status), and the assembler description as changed here ("shield coils" would become "ward coils").
- Voiced, 7 clips to re-render if Ward is chosen: `banda-crown-watch.plan`, `banda-crown-watch.hold-warn`, `ivo-ore-crown.work`, `ivo-ore-crown.kade.p2`, `ivo-pale-call.licence`, `ivo-pale-call.else`, `pip-farwatch.note`. Three more say "shield wall" in passing and would be kept (Kade, Rook, Ivo's kade-options).

**B. Words inside `src/domain`** (applied later on 2026-12-07, words only; the owner read as yes):

| Where | Now | Proposed |
|---|---|---|
| `src/domain/systems.ts` line 130 (PHASE button reason) | Overheated: wait for the heat to fall | Locked: wait for the crystal to cool |
| `src/domain/commands.ts` line 1087 (fit refusal) | needs {n} power, reactor supplies {m} | needs {n} power, the core supplies {m} |

The shield refusals in `src/domain/boarding.ts` (lines 90 and 201) already match styling D and need no change.

## Pass checklist

- Cards loaded: PIP, Mara, Sorrel (cards), house voice. No new speaker.
- Context verified: every number restated (forty points of shield, 8 heat a second, twenty and sixty units of power, 40% less damage) is unchanged text; Dock Nine's market and the Freeport, Glass Shoal and Helix Gate notes checked against `content/sectors.json`; humstone does lie in the Silent Vault's rocks (inventory S25); coolant clears one lock per unit (`content/expeditions.json` `coolant.units` 1, `src/domain/expeditions.ts`).
- Purpose and layer A: names the player must find (Humstone in the Market, the Crystal damper in the Workshop, LOCKED on the heat bar) match the screen.
- Jokes: kept "the hopper did not" (dredger), "Everything that works needs some" (solar), "The core has been informed" (PIP, one word lighter); none cut; none added.
- Diagnosis: no em dashes (script), no "not X, but Y", no soft-flag words; T33 watched (no new proper nouns beyond Humstone and Crystal damper).
- Release check: `{tokens}` and `[[ ]]` balanced; ids untouched; `npm run check` and `npm run build` (see the commit).
- Fit: `LOCKED 3s` is shorter than `OVERHEATED 3s`. Seen in the capture `docs/testing/evidence/m7-words-01/` (phone and PC): on the flight HUD the lock shows as the padlock icon and a hatched bar, and the words are for screen readers (`#heat-label` reads `LOCKED 2s`); the Ship page's heat bar shows `LOCKED 3s` in full; the Workshop shows the Crystal damper and Shield booster descriptions whole; the Market and the hold say Humstone. No console errors.
- Voice: three clips re-rendered offline; Whisper heard "humstone" as one word in both.
- Owner review: pending (the clips are candidate until heard).

## Tone check against "poetry held in disdain" (later on 2026-12-07)

Every line applied above is plain and measured: materials, numbers and what a part does. None of them talks about magic poetically, so all of them fit. The nearest to lyrical is the Glass Shoal's humstone that "hum[s] as you pass", which is a literal sound a pilot would report, so it stays. Superseded elsewhere: `vocabulary-options.md` suggested "the Hum" as a folk word for mystical characters; under the new rule (addendum §2b) "the hum" is a workaday nickname, and only cranks say it with a capital letter.
