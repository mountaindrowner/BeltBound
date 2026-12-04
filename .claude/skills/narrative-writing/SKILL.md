---
name: narrative-writing
description: BELTBORN's writing doctrine for any player-facing words - dialogue, PIP lines, tutorials and lessons, toasts, mission and journal text, codex and item copy, alien speech and translator lines. Use before drafting, revising or reviewing any of it, and for story or character design. Condensed from the owner's narrative bible (narrative/doctrine/MASTER_GAME_NARRATIVE_AND_DIALOGUE_BIBLE_V4.md).
---

# Narrative writing (BELTBORN)

The owner's bible is the authority: `narrative/doctrine/MASTER_GAME_NARRATIVE_AND_DIALOGUE_BIBLE_V4.md`. This skill is the working version. When they disagree, the bible wins; when the bible and the masterplan's canon disagree, ask the owner. Find bible sections with `rg -n '^#' narrative/doctrine/*.md`; read only what you need.

**Central rule:** a line must be worth the player's attention at the moment it appears. BELTBORN is a flying-and-building game on a phone. Words interrupt play, so each one earns its place or goes.

## Before writing: load the context

1. `narrative/style/house-voice.md`: tone, punctuation, the game's words.
2. `narrative/style/character-voices.md`: the card for every speaker in the scene. No card, no lines: write the card first (template in the bible §V.6) and show it to the owner.
3. The whole scene file and its neighbours (missions, sectors, expeditions, the UI that shows the text). **Verify every number, distance, direction, price and UI claim against the data or code** (the sectors doubled in M6-WORLD-SCALE; old distances in text may be stale). The content file and its neighbours tell you so you know what the player has just seen and done (bible III.3, scene packet): who speaks, what each wants now, what they know, what the player can do next, and the state that must change.

## The passes (keep them separate; bible III.4, V.7)

1. **Architecture.** What is this scene for? Purpose, the player's state, the single required fact, what changes. Mandatory vs optional information (layers A-E, Part II §5): A = the player must know to proceed; B = helps; C = character; D = lore; E = deep lore, only on request.
2. **Draft** in the speaker's voice, within budget.
3. **Diagnosis.** First list every joke in the scene (owner: the comedy must survive). Then read it back against the watchlist and budgets below. Name each failure with its code (T01-T36, A01-A60). Don't fix yet.
4. **Surgical revision.** Fix the diagnosed lines only. Keep good lines word for word. Every listed joke survives, or is replaced with a better one in the same character's humour mode; report jokes kept, added and cut. Never rewrite everything by default (quick-start 9).
5. **Release check.** Speaker ids, `{tokens}`, choice ids, `next` links and effects untouched; text fits the box; the rubric.

## Budgets (bible §7; count one path's visible words)

| Surface | Budget |
|---|---|
| Combat bark, toast, chip | 1-8 words |
| Tutorial step `text` | one instruction, 6-14 words |
| Tutorial `detail` | 8-30 words, one idea |
| Ambient NPC, hail | 4-25 words |
| Routine exchange | 10-40 words |
| Quest introduction | 40-120 words, one clear task and a reason |
| Turn-in | 20-80 words, show the outcome |
| Dialogue box | 1-2 sentences, 8-30 words per advance |

**Not terse (owner).** Budgets limit a box, not a passage: a passage is as long as its job needs. Long text is laid out instead of cut: a new line for each change of thought (list items, exhibits, a punchline after its setup), a new page when the subject changes. See house-voice, "Length and layout".

More than three forced conversations without play in between: review the sequence.

## The ten (bible V.0, kept in mind on every line)

1. Smallest complete dramatic unit, in the house voice.
2. Each speaker has a present goal, a knowledge limit, a relationship, a way of thinking. Let them disagree.
3. Information once, when it matters. Leave the inferable unsaid.
4. Ordinary punctuation, varied syntax. **No em dashes** in new player-facing text unless the owner approves a voice-specific use; don't swap them mechanically for commas or colons, rebuild the sentence.
4a. **Tension from pauses (owner, 2026-12-04, from the voice review of Rook; applies to most of the cast and to writing generally).** Build emotion and tension with rhythm and grammar, not with labels or contrasts: tactical pauses, an ellipsis (`…`) where a speaker hesitates, trails off or lets a threat sit, a short sentence after a long one, a fragment, a question left unanswered. Pauses are voiced: the voice renderer reads `…` as a pause; listen to the clip to check the space is heard. Use them where the moment earns it, not on every line; comic and brisk speakers (Klykk patter, Nimbri jingles) still move fast. The owner flagged the opposite as AI-sounding: "not X, but Y" contrasts (T04) and mirrored cadence (T06) on Varga and Quill.
5. Cut stock emphasis, interchangeable metaphor, emotion labels, filler reactions, generic wisdom, recaps.
6. The scene changes something concrete; control returns to the player as soon as its job is done.
7. Ideas come from the Reach's rules, the player's verbs, resources and character motives, not genre tropes.
8. Major concepts: generate distinct alternatives, say why the chosen one works.
9. Draft, diagnose, revise and check as separate passes. Preserve approved lines and canon.
10. Judge across a batch; the owner and playtesters decide.

## Watchlist (diagnosis; codes from bible V.2)

- **Punctuation and rhythm:** em dash bolted onto a complete sentence (T01); comma-and-dash chains (T02); one-line paragraphs everywhere (T03); "not X, but Y" (T04); triplets by reflex (T05); mirrored cadence (T06).
- **Prose tics:** stage directions that explain their emotion (T07); abstract personification (T08); weight, threads, echoes, tapestry (T10); "something shifted" (T11); noticed/felt/seemed (T12); emotion taxonomies (T13); jaw-and-breath shorthand (T14); atmosphere without information (T16); fake aphorisms (T17).
- **Dialogue:** corporate register in ordinary mouths (T18); therapy talk (T19); echoing the last speaker (T20); everyone takes a turn (T21); every question fully answered (T22); **everyone sarcastic in the same way (T23)**; instant reconciliation (T24); instant self-insight (T25); characters knowing what only the author knows (T26); lore dump on a simple question (T27); scenes ending on a moral (T28); recaps (T29).
- **Design:** inflated stakes (T30); conflict dissolved by one reveal (T31); renamed fetch quests (T32); proper nouns as fake worldbuilding (T33); same-template names (T34); feature soup (T35); untested "innovative" ideas (T36).
- **Soft-flag words:** tapestry, testament, palpable, profound, intricate, relentless, unwavering, visceral, quietly, deliberate, a beat, a moment, hung in the air, the weight of, the kind of, couldn't help but, not merely, not just, in that moment. Diagnose what the sentence is doing; don't swap in a synonym.

## BELTBORN specifics

- **The tutorial and lesson cards are PIP's** (src/ui/coach.ts: his face and name on every card, an End button, the `detail` behind "Why?"). The instruction (`text`) stays plain and exact, verb first, button names as `[[REFERENCES]]`. PIP's personality lives in the optional `detail`, and only where it adds something. Not every line needs a joke (T23).
- **In-game references** (buttons, screens, items, resources, the hold) are written `[[LIKE THIS]]`: caps and an accent colour on screen (owner rule).
- **The translator** is a character with its own bracketed, all-caps voice. It is not Brrk and not PIP.
- **Aliens** are different in what they value and how they reason, not only in spelling. Show a custom affecting something ordinary (a debt, a sandwich, a meeting) rather than naming it (T33). Use the species card (bible IV.3).
- **Choices** are short, in the player's voice, and express different intentions. No em dashes; the player is the straight character when the alien is the comedy (Part II §9.4).
- **Data rules (A40):** keep ids, speaker ids, `{tokens}`, `next` links and effects exactly. Text changes go through content JSON with the owner's approval; propose before applying.
- **Voices are on hold** until the owner signs off the text (ROADMAP phase B). A changed line means a re-render later.

## Scoring (bible §15)

Score a scene 0-4 on: attention fit, momentum, voice, human truth, economy, interactivity, clarity, continuity, delivery, distinctiveness. One sentence of evidence each; N/A where it does not apply. Target: mean 3.0 or more, nothing under 2. Hard failures override the score: essential information missing, a broken quest path, contradictory state, the wrong speaker, a spoiler, truncated text.

## Pass checklist (end every pass with it)

Report each as done, skipped (with why), or not possible yet: load cards (new cards go to the owner before lines are written in that voice); scene packet and context verified; purpose and layer A per scene; jokes listed; diagnosis with codes; surgical revision with kept lines; automated release check (tokens, em dashes, `[[` closed, pages of 50 words or fewer, watchlist); ids and links untouched; per-scene rubric with evidence; fit in the real box; owner review. Never present a quick pass as a full one.

## Output when proposing changes

For each line: before, after, the codes it fixes, and anything kept on purpose. Show the owner before changing content; record approved style decisions in `narrative/style/` and DECISIONS.md.
