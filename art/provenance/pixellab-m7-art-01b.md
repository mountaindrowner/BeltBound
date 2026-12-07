# PixelLab batch M7-ART-01, sub-batch B (four new characters and extra expressions)

Batch-level record. Each cleaned asset has its own record, `art/provenance/<asset-id>.md`; this page only sums them up. Sub-batch A (the intro scenes) is a separate session with its own records.

- Manifest: `art/pixellab/manifest-m7-art-01b.json`, written and committed before the first call (commit `6e1dbc3`). It records the owner's approval of batch M7-ART-01 on 2026-12-07 (`docs/production/DECISIONS.md`, "PixelLab batch M7-ART-01"): 800 subscription generations for the whole batch, of which this sub-batch may use 380; the whole batch stops before the balance would fall below 3939.1.
- Balance: 4739.1 subscription generations before the first call (`GET /v2/balance`), 4119.1 after the last. The drop (620) includes sub-batch A, which ran at the same time on the same account. **This sub-batch used 320 of its 380**, counted from each response's own `billing_usage` (10 generations for every call; the ledger sums to 320). The balance was read before every call and the script refused to call if its own spend plus 15 would pass 380 or the balance minus 15 would fall below 3939.1; neither stop was reached.
- Calls: 32, one at a time, from a throwaway scratch script outside the repository (never from repo scripts or CI); ledger `docs/testing/evidence/m7-art-01/ledger-b.jsonl` (one line per call: job id, generations, balance before and after, files).
  - Bases: 6 calls to `POST /v2/generate-image-v2` (96×112, transparent, 32-colour cap, 4 candidates per call), Mara's cleaned neutral as style image for all four characters, as for the existing cast. Held-Chord also had Prism-Under-Rain's neutral and the Quor plate as species references, Mox the Morrow plate. The Chantry priest and Mox were generated twice (first call: a greenish skin tone; a cute cartoon rabbit).
  - Expressions: 26 calls to `POST /v2/edit-images-v2` (`edit_with_text` on the cleaned neutral, 4 copies for candidate variety): 12 for the new characters (one redone: Held-Chord approving), 10 extras for characters who had two expressions (three redone: Tave relieved and Zekk solemn were too close to neutral, Sorrel disapproving was reframed).
- Raw results: `art/pixellab/raw/<asset-id>/<n>.png` with request sidecars `<n>.json`, unmodified (128 images). Each edit job returned its results twice (`images` and `quantized_images`, byte-identical); stored once, and the sidecars say so.
- Cleaned picks: `art/pixellab/clean/unwired/<asset-id>.png`, 26 portraits (96×112, transparent, hard alpha, at most 32 colours). Neutrals are the raw pixels as generated. Expressions are a per-colour remap onto their neutral's colours in CIELAB (no pixel moved, no resampling).
- Not in the game: no change to `src/`, `content/portraits.json`, `art/recipes/expected-hashes.json` or any existing portrait file. The picks sit in `art/pixellab/clean/unwired/`, not in `art/pixellab/clean/`, because `npm run art:compile` serves every portrait there and `tests/unit/portraits.test.ts` requires each to be mapped to a speaker ("no orphan faces"); a subfolder is skipped by both, as `clean/icons/` is. Promotion, once the owner approves: move the files up into `art/pixellab/clean/`, map them in `content/portraits.json` (the new characters also need speakers and lines), update the portrait count in that test, and run `npm run art:compile -- --update-hashes`. The edit sidecars of the new characters name their neutral at `art/pixellab/clean/<id>.neutral.png`, where it sat during generation; it moved to `unwired/` afterwards, unchanged.

## The new characters (working names; art choices for the owner to confirm)

| Asset | Expressions | Look and why |
|---|---|---|
| `portrait.quor.held-chord` | neutral, listening, approving, displeased | Quor tuner, keeper of the Ninth. Same violet crystal and pale cyan eye facets as Prism-Under-Rain (species consistency), but older and heavier: a broad low crown of blunt prisms, a charcoal canvas tuner's apron with tool loops and a steel loupe with a teal light over one eye facet: the tuners' teal-and-steel refit from the sanctum design, on a Quor. Its expressions are mostly in the eye facets and the light: a lilac ring over the crown when listening, a brighter chest band when approving, a dulled one when displeased. |
| `portrait.human.freeport-broker` | neutral, grinning, sceptical, rueful | Human (the Freeport's people are humans, Vess the Varkuun and Sorrel the Nimbri; a second Varkuun broker would be confused with Vess). A woman in her late fifties in a jacket patched together from mismatched ship upholstery, rivets and big stitches (a port built from borrowed hulls), paper cargo tags, a stylus behind the ear, a hex-bolt earring, a slate. Rueful fits her one line ("We only ever sold the boxes"). |
| `portrait.human.chantry-priest` | neutral (serene), reverent, disapproving, kindly | The Chantry are an order of many peoples, mostly human, so a human: an older shaven-headed man with a white beard, a plum robe under a high mantle of silver old wood with violet sigils carved in the grain, a violet crystal in a brass clasp, cyan circuitry inlaid along the temple to a brass-ringed lens. Wood and crystal first, brass and circuits second: the 70/30 rule. Reverent has the eyes closed, as in ceremony. |
| `portrait.morrow.mox` | neutral, hushed, showman, dark | The masterplan's recurring Morrow, Mox the auctioneer (a canon name, so no name was invented; no Mox content exists yet). Dusky violet-grey fur, long ears through a dark hood, big eyes, warranty tags on strings, a brass gavel. The neutral is closer to cute than unsettling, like the species plate; `dark` (face gone black, only eyeshine left: running dark) and `hushed` carry the uncanny side; `showman` is the loud auction. |

## Extra expressions (one each)

Picked from each character's lines in `content/dialogues/` and voice cards: Nim **wistful** ("It was the only one... And it was beautiful."), Tave **relieved** ("Professionally, I am relieved."), Achterberg **sheepish** ("I'm not supposed to tell you that either."), Banda **pleased** ("It is wonderful."), Dory **wry** ("Thirty copper, lightly toasted."), Varga **wry** ("the Gate has a marketing department"), Tikk **exasperated** (the nephew), Zekk **solemn** (rulings "on three arms"), Sorrel **disapproving** ("a column for people who are not in it"), Vess **fond** (the seed trays).

## Weak spots

- Held-Chord's face keeps a humanoid layout (nose ridge and mouth seam), like Prism-Under-Rain; the tuning fork asked for did not appear. Listening and approving are subtle at panel size.
- Mox's neutral is cute rather than unsettling (the species plate pulls that way); two calls did not change it much.
- Zekk solemn has the eyes closed and can read as dozing.
- Nim wistful and Varga wry are quiet changes from their neutrals.
- Three priest edit candidates and one Achterberg candidate came back with a stray white bar along the bottom row; none of them was picked.
- The broker's hair came out slicked back, not close-cropped as asked.

- Approval: everything is **candidate** until the owner decides in `docs/production/ART_REVIEW.md`.
- Terms: this session did not read PixelLab's terms of service or licence; the terms snapshot or link that masterplan §09.1 asks for is still owed. Do not assume exclusive rights.
- Evidence: `docs/testing/evidence/m7-art-01/portraits-sheet.png` (3× nearest-neighbour, labelled: each new character's expressions in a row, then each extra beside the character's existing two) and `ledger-b.jsonl`.
