# Writing pass: PIP's random encounter lines, 2026-12-01 (M6-WORLD-02)

New lines, nothing existing changed. Seven lines in `content/random-encounters.json` (`announce`, `done`), shown as a toast and kept in the message log; validated by `src/content/random-encounters.ts` (no em dashes, only their kind's tokens) and linted with every shipped line by `tests/unit/narrative-content.test.ts`. The HUD's few words (`Raiders closing`, `Distress call`, `Cargo pod marked`, `Something alive, closing`, `Cleared · +N Cr`, `Cargo pod aboard`) are plain UI in `src/application/event-news.ts`.

## Context loaded

- **Cards:** PIP only (`narrative/style/character-voices.md`): wants the Kestrel in one piece; everything is a measurement; humour = a reading where a feeling would go; never pep talks or emotion words about himself; not a joke on every line. No new speaker: the trader never speaks (PIP relays the call), so no new card.
- **House voice:** dry, practical; no em dashes; digits in UI text; colons not the default joint.
- **Scene packet:** the toast appears mid-flight, often as ships close: the player needs what is happening and what to do (layer A), nothing more. The raiders' lead is already selected, so ATTACK is one tap away (no need to say it). A find is marked (ring and edge diamond) and taken by flying into it, so that is said. Rewards are real numbers filled in (`{credits}`, `{items}`).
- **Facts checked:** "Marked" (the ring and edge marker, `flight-scene.ts`); "Fly into it" (pickup radius 70, `random-encounters.json`); "before it drifts off" (150 s, `findSeconds`); the reward is paid on top of the lead's bounty (hence "extra"); a creature has no reward line (its spoils toast says what it left).

## Lines

| Entry | Line | Purpose (layer) |
|---|---|---|
| raiders, announce | PIP: Contacts closing with transponders off. My log lists every ship that did that. None came to trade. | A: hostiles coming; C: PIP's log |
| raiders, done | PIP: Contacts gone. The bounty board pays {credits} Cr extra for the set. Hull still attached. I've logged both. | A: the reward; C: his want (the hull) |
| distress, announce | PIP: Distress call. A hauler has raiders on it and wants help from anyone nearby. We are anyone nearby. | A: who needs help and why |
| distress, done | PIP: The hauler's away safe. It sent {credits} Cr and a thank-you. I've filed the thank-you too. | A: outcome, reward |
| salvage, announce | PIP: A loose cargo pod on the scanner. Marked. Fly into it to take it aboard before it drifts off. | A: what, where, how, time limit |
| salvage, done | PIP: Pod aboard. Contents: {items}. Finders' rights. I checked. | A: what was in it |
| creature, announce | PIP: No engine signature, but it's keeping pace with us. So it's alive. And interested. | A: a creature, closing |

## Jokes listed

1. "My log lists every ship that did that. None came to trade." (a record where a warning would go)
2. "Hull still attached. I've logged both." (his want, as a log entry)
3. "We are anyone nearby." (literal reading of the call)
4. "I've filed the thank-you too." (a feeling filed as a record)
5. "Finders' rights. I checked." (procedure where a grin would go)
6. "So it's alive. And interested." (deduction from a reading)

Six of seven lines carry a joke; the salvage announce is plain on purpose (it has the most to say). Kept 6, added 0, cut 0.

## Diagnosis

- No em dashes, no `[[` references needed (nothing on screen is named), budgets: hails 4-25 words (all 10-19).
- T23 (everyone sarcastic): one speaker, dry not sarcastic; the jokes are readings, not jabs at the player.
- T05 (triplets): "So it's alive. And interested." is two beats, not three. Fine.
- T17 (fake aphorism): none.
- "None came to trade" is a mild "not X" construction (T04) but carries the joke; kept.

## Release check

Tokens: `{credits}` in the two hostile `done` lines, `{items}` in the salvage `done`, none in announces (the loader refuses any other). Lines fit the toast (the HUD shows the short form; the log keeps the whole line, under the log's text limit).

Not done: owner review of the lines; scoring with playtesters.
