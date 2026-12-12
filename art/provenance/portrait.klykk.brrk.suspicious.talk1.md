# portrait.klykk.brrk.suspicious.talk1

Provenance record for a hand-edited speaking frame (ticket M7-WORLD-SPEAK-01) derived from a PixelLab-assisted candidate. Nothing was generated for it.

- Asset: `portrait.klykk.brrk.suspicious.talk1` (npc-portrait speaking frame, 96×112, transparent background): Brrk-of-Seven (Klykk), frame 1 of the `suspicious` expression's talk cycle
- Approval: candidate
- Tool: hand edit of the PixelLab candidate `portrait.klykk.brrk.suspicious` (pixel edits written down in `art/pixellab/talk-frames.json`, applied by `node tools/art/talk-frames.ts`); no generator or paid API called, no PixelLab quota used
- Base: `art/pixellab/clean/portrait.klykk.brrk.suspicious.png`, whose own record is `art/provenance/portrait.klykk.brrk.suspicious.md`
- Edit: mandibles part: a dark gap shows under the mouth plate
- Pixels changed: 7 of 10752, all inside x 54-57, y 52-53; every colour is one the base image already uses (the compiler and `tests/unit/talk-frames.test.ts` check both)
- Cleaned: `art/pixellab/clean/portrait.klykk.brrk.suspicious.talk1.png` → served as `public/assets/portraits/portrait.klykk.brrk.suspicious.talk1.png` by `npm run art:compile` (generated output, not committed)
- Recorded by: M7-WORLD-SPEAK-01 session, 2026-12-12

## Review

- Looked at 1×, 4× and 6× beside the still frame (`docs/testing/evidence/m7-world-speak/talk-frames@4x.png`) and in the production build's dialogue panel (`docs/testing/evidence/m7-world-speak/`). Not a substitute for the owner's review.
- Owner decision: pending in `docs/production/ART_REVIEW.md`. Candidate until then.
- Terms: as for the base portrait (see its record).
