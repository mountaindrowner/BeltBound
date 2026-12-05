# D-SHIPBUILDER-03: Kestrel ship builder mock-up page

Status: **built, candidate, waiting on the owner.** Merged into `claude/optimistic-newton-c2ems9` (merge 938f439 of branch commit 284bdc4). The lead wrote this report from the build agent's hand-off, read the page's code before publishing it, and looked at the PC page and the Hauler 8x picture.

Published for the owner: https://claude.ai/artifact/HSokGd9kzARVnNn9rAfnQB (private, `db` capability).

## What it is
Step (a) of `docs/design/ship-builder.md` §12: an interactive page where the owner grows the Kestrel with candidate Union Works Small parts under the proposed rules.
- **Parts:** 11 hand-authored candidate parts in `art/recipes/parts/union/`.
  - Coupler, midsection, cargo bay, cargo pod pair, booster pair, gun wing pair, turret ring, cutter fork, armour skirt pair, shield mast and radiator pair.
  - Two more items have no art: a hot core and an extra spot.
  - For pairs, only the port piece is hand-drawn; the starboard piece is mirrored and gated as an exact mirror.
- **Rules:** R1–R10 from the paper, each with a plain-words refusal. Examples: a booster on the nose; a build longer than its 50×60 box; too heavy for the frame; not enough power.
- **Live stat chips** show old→new: Power, Mass, Speed, Turn, Cargo, Hull, Shield and Guns.
- **Tools:** Mirror, Undo/Redo, Remove (with a confirm), Stock, and three examples (Hauler, Interceptor, Artillery).
- **Feedback** (`db` collections):
  - `marks/<part>`: like, change or drop, with a note.
  - `builds/<name>`
  - `drafts/current`
  - `notes/page`
  - Without a db it falls back to this browser only.
- **Kept out of the game:** `buildArt()` reads only its own recipe folders, so `art/recipes/parts/` never reaches the atlas. Game art hashes are unchanged, and nothing in `src/`, `content/` or saves changed.
- **Tools:**
  - `tools/art/shipbuilder-mockup.ts` runs the style and flush-joint gates and writes the page data. `--check` fails if the data is stale; `--sheets` writes the part sheets.
  - `tools/qa/shipbuilder-capture.ts` is the Playwright run.

## Evidence (`docs/testing/evidence/d-shipbuilder-03/`)
- **PC 1280×720:** `page-pc*.png`, covering the Hauler, a refusal, the build box, power, extra spots, remove, connector-first, armed, stock, the light theme, and the db and local feedback.
- **Phones:** landscape 844×390 in `page-phone-landscape*.png`; portrait 390×844 in `page-phone-portrait*.png`.
- **Sheets:** `build-{hauler,interceptor,artillery}-8x.png`, `parts-8x.png`, `combinations-4x.png`.
- **Log:** `capture-log.txt`. Every check passed.

## Lead's verification on the merged branch
- `npm run art:compile`: exit 0. `npm run check`: exit 0 (100 files, 1,304 tests). `npm run build`: exit 0.
- `node tools/art/shipbuilder-mockup.ts --check`: 11 part recipes, 20 placements flush, page data current.
- **The lead's look:** the Hauler picture shows the cargo bay and boosters sitting below the ship with a visible dark gap at the coupler. Under the owner's docking rule ("flush, magnetically docked") that reads as detached, not joined. Raised with the owner (question 5).

## Not verified
- Not opened in the claude.ai viewer by the build agent. The db was tested through a stand-in with the same calls.
- Phones were browser emulation only. Google Fonts were blocked in the test.
- `--check` is not part of `npm run check`.
- The owner has not seen the parts or tried the rules. All art is candidate.

## Open for the owner (agent's questions with suggestions)
1. **Build box:** a grown Kestrel can reach 50×60 px, longer than a stock Mole. Keep the box and change the paper's "a grown Small stays smaller than a stock Medium"? Suggested: yes.
2. **Bay trade-off:** a cargo bay takes either cargo pods or boosters, not both. Acceptable? Suggested: yes.
3. **Side part size:** side parts are about 4×8 px. Big enough on a phone? Suggested: keep for Small, larger for Medium and Large.
4. **Mirror and extra spots:** Mirror opens both extra spots and charges both fees. Should Mirror copy guns only? Suggested: guns only.
5. **Joints:** joints share one dark outline, which can look like a gap. Suggested: add a lighter collar or bolt pixel at each joint. The lead adds that the coupler gap is clearly visible on the Hauler.
6. **Overlapping turret rings:** the Kestrel's two extra-spot rings overlap. Move them 2 px apart? Suggested: yes.
7. **Mark the parts:** mark each part like, change or drop.
