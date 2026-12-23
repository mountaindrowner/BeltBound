# M8-WORLD-TERMINUS evidence (2026-12-23)

Made by `node tools/qa/m8-world-terminus-capture.ts` (after `npm run build`), which serves `dist` with `vite preview` and opens Chromium at 844x390 (phone, touch, 2x) and 1280x720 (PC). Each shot loads a dev save written by the script: a new game with every lesson done and `unlock.terminus` and `unlock.heart-chamber` set, placed where the shot needs it. `QA_ONLY=phone|pc` and `QA_STEP=sectors|port|guardian|portrait` narrow a run.

- `sector-*`: each sector's map (`-map`), its places close up, an exotic-matter rock in the Heart Chamber, and the wide view from a capital (`-wide`).
- `port-{S,M,H,C}-*`: a Kestrel, a Mule, a Titan and a Dominion flying the docking sequence at Gatewatch (approach, berthing, docked). The log names the berth and phases each went through.
- `guardian-{warden,ward,unbound}[-later]-*`: the Heart Guardian posted at the core, its hull set to each phase and the domain's own phase change applied; two shots each, 1.5 and 3.5 seconds in.
- `portrait-archivist-7-{1x,4x}-*`: Archivist-7's six compiled images (neutral, answering, two talk frames each), read from `dist`.
- `capture-log.txt`: the full run (every step passed; every class docked).

Looked at: every shot. Notes are in `docs/production/ART_REVIEW.md` (Terminus world). The objective chip in every shot ("Sell ore at Dock Nine") is the dev save's chapter 1 objective, not a Terminus mission.
