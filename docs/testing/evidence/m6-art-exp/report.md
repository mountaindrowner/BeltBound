# M6-ART-EXP: three PixelLab experiments

Batch record `art/provenance/pixellab-m6-art-exp.md`; manifest `art/pixellab/manifest-m6-art-exp.json`; every call in `ledger.json`. All output is candidate. Written by the batch agent's report (saved by the coordinator).

**Spent: 20.6 of 80 generations** by receipt: creature animation 4 of 30, sound effects 13 of 40, normal maps 3.6 of 10. M6-ART-WORLD ran on the same account at the same time; only this batch's receipts count.

## 1. Creature animation (shardling): 4 generations. Recommendation: scale up.
- Our sprite imported (free), animated with an idle loop and an attack, 8 frames each, in `v3` and `pixminimax` (1 generation per take).
- pixminimax: every frame uses only the sprite's own 12 palette colours, hard alpha, same 40x40 size, outline and density; eye kept. Idle loops seamlessly; the attack draws back, flares to a wide arrowhead and settles on the rest pose (a flare more than a lunge). Passes the style gate.
- v3: 6-13 off-palette colours per frame, stray pixels, the eye goes dark. Fails the palette gate.
- Wired: pixminimax clips in the shardling render (idle at 10 fps with a per-creature offset; attack while attacking; still sprite under Reduce motion or when disabled).
- Evidence: `creature-frames.png`, `shardling-idle.gif`, `shardling-attack.gif`, `ingame-*.png/gif`.
- Scale: idle, attack and hit for about 10 other creature sprites and states, about 30 generations (about 45 with rerolls).

## 2. Sound effects: 13 generations. Recommendation: adjust, then scale only for cues the game lacks.
- Licence read second-hand only (pixellab.ai is blocked from the session): the terms grant ownership and commercial use of outputs, forbid training other models on them, apply Open RAIL-M use restrictions; no clause names audio. A first-hand snapshot from the owner's browser is still owed.
- 12 clips cleaned by `tools/audio/clean.ts` (trim, 30 Hz high-pass, mono, -1.5 dBFS peak, MP3 96 kbps); the dock bed is a 2.4 s seamless loop. Spectrograms in `audio/review/` and `sfx-spectrograms.png`.
- Match the request (judged from levels and spectrograms only): Ool hum, Nimbri chirp, Thrum rustle, cargo clank, dock bed, scanner ping, comms static, vault hum.
- Miss: the alarm is one steady tone, not two beeps; the chime is one held note; the airlock has no separate clunk; the Klykk clicks are thin (99% of energy above 4 kHz).
- Wired: none. Every matching cue already plays an M5-AUDIO-01 sample, and the good alien, cargo and dock clips have no cue yet.
- Next: a small code ticket for missing cues (species chatter, docked ambience per station culture, cargo, market sale) with prompts that spell out timing. About 25 cues at two takes, 55-65 generations, after the owner listens to these twelve.

## 3. Normal maps: 3.6 generations. Recommendation: drop for now, or one cheap adjusted retry.
- Dock Nine, Foundry Exchange, ferrite and ice large rocks, the Kestrel base, the shardling; lite (0.1) and pro (0.5) barely differ.
- The palette-ramp shader is already directional and needed no change; a second light-data atlas is used only with `?normals=1`.
- Better: Dock Nine's ring and hub read as tubes; rock facets follow their planes. Worse: single-pixel speckle on panels and rock faces; the Kestrel loses its clean one-pixel rim. Net: not clearly better than today's free lighting. Left off.
- Evidence: `normal-lighting.png`, `normals-off-dock-nine.png`, `normals-on-dock-nine.png`, `normals-off-on-crop.png`.
- Scale: lite for all 521 atlas sprites about 52 generations (not recommended); an optional retry on about 20 stations and rocks with softer settings, 2-4 generations.

## Checks
- `npm run check` (1020 tests on the branch) and `npm run build` passed; Playwright on the built game with prepared saves; no browser errors. `qa:capture` not run.
- Not verified: no human review or listening; no phone or real GPU; Reduce motion covered by the unit test only.
