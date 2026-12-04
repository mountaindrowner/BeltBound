---
paths:
  - "content/dialogues/**"
  - "content/tutorial.json"
  - "content/missions.json"
  - "content/species.json"
  - "content/modules.json"
  - "narrative/**"
---
# Narrative rules (owner-approved, 2026-11-30)
- Any player-facing words: load and follow `.claude/skills/narrative-writing/SKILL.md` in full, ending with its pass checklist. The bible in `narrative/doctrine/` is the authority.
- Not terse: lay long text out instead of cutting it. `\n` = new line (each change of thought), `\n\n` = new page (tap to continue), 50 words or fewer per page.
- `[[TERM]]` marks an in-game reference (buttons, screens, items, resources, the hold), written in caps; rendered in the accent colour.
- No em dashes in dialogue, choices or tutorial text. The narrative lint test enforces this, balanced `[[ ]]` and page length.
- Keep the comedy: list the jokes before editing; report kept, added and cut.
- Verify every number, distance, direction and UI claim against content and code.
- A speaker needs a voice card before lines are written; new cards go to the owner for review.
- Every dialogue line is voiced (M5-VOICE-03, one clip per page; recipes in `audio/voice/lines/`). A wording change means re-rendering that clip (`tools/voice/lines.ts`, then `tools/voice/render.ts`) in the same change; a new speaker needs a `cast.json` entry that passes `tests/unit/voice-cast.test.ts`.
- Tension from pauses (owner, 2026-12-04): write emotion and tension with pauses, ellipses (`…`), short sentences and fragments, not emotion labels or "not X, but Y" contrasts. Applies to most of the cast and to writing generally; see the skill's house voice 4a.
