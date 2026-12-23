# Living world (M7-WORLD)

The owner's worldbuilding package of 2026-12-12 ("the Living World Bible 2.0 represents our expanded worldbuilding direction") and how it goes into the game. Additive only: every existing character, people, faction, location, ship, mission, mechanic, artwork and save is kept.

## Files

| File | What it is |
| --- | --- |
| `package-2026-12/` | The five documents exactly as the owner supplied them, plus their README (read order: Creative Directions 0.3, Narrative Revision 0.2, Living World Template 1.0, Worldbuilding Pass 1.1, World Bible Deep Pass 2.0). Design direction, not instructions to run. |
| `CANON_LEDGER.md` | Every fact sorted as **established** (in the game or owner-decided), **approved direction** (the owner approved the idea; details still open), **proposed** (our candidate, removable) or **open** (do not settle without the owner), with where each one shows in the game and when it may be revealed. Also the conflicts between the package and the game, with the reconciliation chosen. |
| `AUTHOR_ONLY.md` | The hidden history. Never shipped, never quoted in player-facing text before its reveal. The spoiler test (`tests/unit/spoiler-gates.test.ts`) holds the game's text to it. |
| `AMBIENCE_FORMAT.md` | The ambient content format every place shares (`content/ambience.json`): overheard talk, notices, radio, signature sound; validation, picking rules, the Ambient chatter setting and the spoiler term list. |
| `CAMPAIGN_MAP.md` | The plan laid on the real missions and sectors: clue placement per chapter, location cards still to write, order of work. |
| `pilots/` | The three environmental pilots (Dock Nine, Cinder, the Broken Armada): their location cards, lines and acceptance results. `dock-nine.md` (M7-WORLD-02, with clue M1), `cinder.md` (M7-WORLD-03, with clue M2) and `broken-armada.md` (M7-WORLD-04, with clue M3) are written. |
| `places/` | Phase D location cards, on the pilots' format, one file per place: `shale-belt.md`, `ember-ring.md`, `slag-fields.md`, `freeport.md` (with Sorrel's berth hail wired) and `glass-shoal.md` (with the Ninth, left quiet) are written (M7-WORLD-05, batch 1). Kepler (M7-WORLD-06): `narrow-crossing.md`, `helix-gate.md`, `ore-crown.md` (with clue M4). Pale (M7-WORLD-07): `comet-approach.md` (with Procession Watch and Rill's hails), `tail-field.md`, `deep-core.md` (with clue M5). Nacre (M7-WORLD-08): `farwatch.md` (with Quill's berth hail wired and clue M6's last part), `nursery.md`, `silent-vault.md`. |

## Order of work (World Bible 7.3)

1. **Phase A, inventory and canon review:** the ledger and the conflict table.
2. **Phase B, three pilots:** Dock Nine (warm populated hub), Cinder (industrial loop), the Broken Armada (quiet mystery). Existing systems first.
3. **Phase C, main narrative bridge:** core character conversations, the chapter bridges, the manuscript hook, speaking portraits.
4. **Phase D, the rest of the Reach:** the remaining location cards, civilian vignettes, faction texture, ending variants.
5. **Phase E, playtest and tune** (needs people; not claimed until done).
