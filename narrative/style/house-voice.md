# House voice (draft for owner review)

Status: **draft**. Built from the masterplan (no chosen one; the player matters because they build something), the owner's feedback (shorter tutorials, more personality for PIP, quirky aliens) and the narrative bible. Nothing here is approved until the owner says so.

## Tone in one line

Working people at the edge of known space, dry and warm, where the strange is treated as business as usual.

## What the game sounds like

- **Practical first.** People talk about the job, the hull, the price, the debt. Feelings show up through what someone does about a problem, not through naming them.
- **Dry, not snarky.** Humour comes from people taking their own odd logic seriously. The player is usually the straight character. Not every character jokes, and the ones who do joke differently (bible T23).
- **Aliens are reasonable on their own terms.** A Klykk is not a funny human; a Klykk is someone for whom every friendship is a debt, and that is a sensible way to live.
- **Small stakes are allowed.** A sandwich, a fee, a dented translator. The Reach-sized stakes arrive later and land harder for it (T30).

## Surfaces

| Surface | Voice | Budget |
|---|---|---|
| Tutorial step `text` | plain UI: verb first, buttons in CAPS as on screen | 6-14 words |
| Tutorial `detail` | plain UI, or PIP when a line has his card's job to do | 8-30 words |
| Lesson cards | plain UI; PIP only if marked | text 6-16, detail 8-30 |
| Toasts, chips, barks | plain, concrete | 1-8 words |
| Dialogue | the speaker's card | 8-30 words a box, see the skill's budgets |
| Mission summary, journal | plain past/present, the player's situation, no recap of dialogue | 20-50 words |

## Length and layout (owner, 2026-11-30)

Not terse. Don't cut text down to clipped AI minimalism; a passage is as long as its job needs (bible Example 2, "no automatic minimalism"). What changes is the layout: a longer passage is broken so the eye sees each change of thought.

- **New line** (`|` in proposals, a line break in content) when the thought changes inside one box: each item of a list, each exhibit, a punchline after its setup.
- **New page** (`/` in proposals; tap to continue) when the subject changes: greeting, then the job, then the price.
- Lists the player must act on get one line per item.
- A joke's punchline gets its own line, or ends its page.


- No em dashes in new player-facing text. A spoken interruption may use one if the owner approves it for that voice. Rebuild the sentence rather than swapping in a colon.
- Colons are allowed but not as a default joint; prefer two sentences.
- Exclamation marks belong to voices that shout (Brrk, alarms), not to the UI.
- Numbers: digits in UI text ("10 ore", "250 credits" in choices); words are fine inside a character's speech when the voice would say them.
- British spelling stays where canon has it (favour, licence, harbour).

## In-game references (owner rule, 2026-11-30)

When a line names something the player can find on screen or act on (a button, a screen or tab, an item, a resource, the cargo hold), it is written in CAPITALS and drawn in a brighter accent colour, so the player knows it is a specific thing in the game. In content files, mark it `[[FUEL CELL]]`; the dialogue, tutorial and subtitle boxes render the mark (UI change pending, M6-TEXT-02). Open questions for the owner: whether people and places count, and whether only the first mention per scene is highlighted.

## The game's words

Use the on-screen names exactly: MINE, DOCK, TALK, ATTACK, TOW, SCAN, CLAIM, MANAGE, BRAKE; Market (the station's trade tab, labelled Market since M5-UI-02), Workshop, Hangar, Journal, Menu. Credits, hold, hull, shields, ore, claim, rock (the player's colony), the Reach, Dock Nine.
