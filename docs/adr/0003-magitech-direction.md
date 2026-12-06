# ADR 0003: Magitech: the whole Reach in science-fantasy dress, same mechanics

- Status: accepted by the owner as a direction (2026-12-06); every phase's art and words stay candidate until the owner approves them in ART_REVIEW
- Date: 2026-12-06

## Context

The owner explored a "Magitech" look over 2026-12-05 and 06 (concept pages, sketches and a flight sandbox in `docs/design/magitech/`), first as an alternative option on hold. On 2026-12-06, after flying the concept ships in the sandbox:

> Amazing. Let's begin retrofitting the entire game to fit this new direction. I still want all the same mechanics but fitted to this type of world direction.

This is the heaviest of the three ways in that NEXT recorded on 2026-12-05 for "a spacefaring magic society": the whole Reach reframed as science-fantasy. It touches art, effects, UI, words and the story's setting, but not the rules.

## Decision

1. **Same mechanics.** No change to rules, numbers, ids, saves or balance as part of the retrofit. Every mechanic keeps its function and gets a Magitech reading (`docs/design/magitech/RETROFIT_PLAN.md` §2). New magic abilities seen in the sandbox (grip, a cast ward, orbiting-gem readouts) are not part of the retrofit; each would be its own owner-approved ticket.
2. **Render and words only.** The retrofit changes `src/render`, `src/ui`, `art/`, `content/` names and descriptions, narrative text and audio cues. `src/domain` is untouched. Content ids are immutable; only display names change, so no save migration is needed.
3. **Visual language** (owner decisions, 2026-12-06): blue-violet belongs to magic; drifting motes; geometric circles and shapes, never occult symbols; a prismatic glint as an accent; crystals and gems held in metal. Shapes mean jobs (square flight, triangle weapons, hexagon wards, a circle split by a line for mining, the last still a lead proposal). Engines burn purple and shed a geometric wake that differs by maker. Guns conjure a small rotating shape on the muzzle and fire through it. Enemy magic is red (Red Wake) and green (scavengers), drawn broken and without the prism.
4. **Phased, each phase shippable.** Phases in the plan; the playable build stays working after each. Every phase ends with `npm run art:compile`, `npm run check`, `npm run build` and a browser capture that is looked at.
5. **Canon.** The narrative bible is the owner's. The setting change (what humstone is, where magic came from, how each culture uses it) is proposed to the owner as a bible addendum before any dialogue or codex text changes.
6. **Special ships.** The Chantry ships and the taken-over relics (Taproot, Oldspire) are reserved for special characters or purchases (owner, 2026-12-06); they are new content and outside the retrofit.

## Consequences

- One new palette ramp family (magic violet, the prism accents, enemy red and green magic) in `art/style/palette.json`, still provisional.
- Render code that hard-codes colours (`flight-scene.ts` has over a hundred hex literals) is moved onto named constants where the retrofit touches it.
- Tests that pin colours or looks are updated to the new look; no bound is loosened.
- Reversal: each phase is a separate commit set; reverting a phase restores the previous look with no save impact.
