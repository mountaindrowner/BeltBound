# M8-CAMPAIGN T6b evidence: chapter 8, the endings and the finale's words (2026-12-23)

Made by `node tools/qa/m8-campaign-ch8-capture.ts` (starts its own Vite dev server; needs `npm run art:compile`). Headless Chromium at 844x390 (phone, touch, 3x) and 1280x720 (PC). Every shot loads a dev save written by the script: chapters 1 to 6 done with their rewards, 7.3's outcome as flags (`unlock.terminus`, `pledge.union`, `siege.by-truce`, `affinity.opened`; chapter 7 is T6a's), a Helix Specter, every lesson done, and the chapter 8 mission at the stage the shot names. Conversations are opened by the game's own commands before the save is written. `QA_ONLY=phone|pc` narrows a run.

- `81-1-gatewatch` 8.1's first stage beside Gatewatch; `81-2-mast` the survey (north mast); `81-3-archivist` Archivist-7's first words; `81-4-rent` Auntie Ool's offer with the parts and the fee aboard (the rent choice open, 12,000 Cr); `81-5-ring` the gate stage.
- `82-1-power` the Heart Chamber's power stage with the arc warning ("HEART ARCS FROM SOUTH"); `82-2-guardian` the third console lit and the Guardian awake (it arms with the power stage now); `82-3-record` the Heart's record, its reveal page.
- `83-1-decision` PIP at the decision (three endings and Not yet); `83-2-ending-{open,license,seal}` PIP's note for each.
- `83-3-finale-{rock,fleet,numbers,mara}` home to Dock Nine with the open ending: DOCK completes 8.3 and the scene opens with the real words (PIP's line, the open sentence, Mara's opening; ten retrospective lines for this save).
- `capture-log.txt` the run: 22 checks, all pass, no page errors and no missing clips (every finale line has its clip).
- `asr.md` the Whisper transcripts of the 119 new clips.

Looked at: every shot. Notes: the dev save is bare (no claim, one ship), so the rock card reads "Unclaimed asteroid" and the numbers are small; that is the save, not the scene. In `82-2-guardian` on the phone the Guardian's sprite runs under the status bars at the top left. Browser emulation is not device verification (masterplan §16.1); nobody has played chapter 8 through in the browser, and no clip has been listened to by a person.
