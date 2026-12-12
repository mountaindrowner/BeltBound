# Writing pass: the Haptics switch, 2026-12-12 (candidate)

Ticket M7-PHYS-02-HAPTICS, branch `m7-phys-haptics`. Two labels for the new Settings row (`HAPTICS_WORDS` in
`src/ui/settings.ts`). UI voice, nothing voiced, nothing to render.

## Architecture

- **Purpose:** the player can turn the phone's taps off, and an iPhone player sees why there is no switch. Layer A.
- **Voice:** house-voice UI register, like the rows beside it ("Reduce motion", "Screen effects"). No jokes: a settings
  row is read in under a second (T23 does not apply).
- **Context checked in code:** the row sits in `settingsBody` (ship menu Settings and the title's Settings) after
  "Screen effects"; the switch shows "On" or "Off" like every other toggle; the unavailable words take the place of the
  switch, as "Not in this run" does for the Title screen row in `src/ui/hub.ts`. Seen at 844x390 in
  `docs/testing/evidence/m7-phys-haptics/`.

## Lines

| Surface | Line | Words |
| --- | --- | --- |
| Row name | Haptics | 1 |
| Switch | On / Off (the shared toggle words) | 1 |
| In place of the switch, no Vibration API | Not on this device | 4 |

"Haptics" is the paper's and the masterplan's word (Part IV §4, §13: "haptic toggles") and what phone settings call it.
"Not on this device" says what is true without blaming the phone or promising a date; "device" covers a desktop browser
too, where the row shows the same way.

## Diagnosis

- Jokes: none, on purpose.
- No em dashes, no soft-flag words, no recap. Sentence case as the neighbouring rows.

## Checklist

- Cards: not needed (UI register, no speaker). Done.
- Context verified in code and in the browser capture. Done.
- Purpose and layer A. Done.
- Jokes listed (none). Done.
- Diagnosis with codes: nothing found. Done.
- Surgical revision: nothing to revise. Done.
- Release check: no em dashes, no tokens, no `[[ ]]`, fits the row at 844x390 (screenshot). Done.
- Ids untouched (`btn-haptics`, `title-haptics` are new). Done.
- Rubric: N/A for a two-label settings row.
- Owner review: pending, with the rest of M7-PHYS-02-HAPTICS.
