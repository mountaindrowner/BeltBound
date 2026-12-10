# Writing pass: Foundry Exchange port words, 2026-12-10 (candidate)

Ticket M7-STATION-02, branch `m7-station-02`. These are the words the Foundry Exchange's new port adds: fourteen berth names and two translator hails. The hails are new content (a berth's `hail` field, `src/application/event-news.ts`). Nothing is voiced, so nothing needs a render. All of it is draft until the owner reads it.

## Architecture

- **Purpose:** the pilot knows which berth the station gave them (names, layer A), and the docking says one thing about the Klykk while it runs (hails, layer C). A hail never carries anything the player needs to act on.
- **Speaker:** the translator (Clicktrade module), from its card in `narrative/style/character-voices.md`: bracketed, all caps, form-letter register, one bracketed line at a time. The tug and intake crews are Klykk. They do not speak; the translator reports them.
- **Klykk truth shown, not named:** a debt is a relationship (house voice, "Aliens are reasonable on their own terms"), and everything comes in threes (station-looks paper §4.2). The tugs push you in as a favour, so a debt opens and the crew is pleased about it. The Hopper's crew weighs a rock once per arm, because each arm of the station is a separate party to the contract.
- **Context checked in code and content:**
  - The hail fires once per visit to a sector, when docking starts at a berth with a hail (`berthHails` in `event-news.ts`, cleared on `SectorChanged`). Pods and cradles share one hail, so a pilot who docks twice in one visit hears it once.
  - The Third Arm has no hail: capitals get no tugs (paper §4.2), so there is no favour to report.
  - The HUD toast shows `short` (34 characters at most, `TOAST_MAX` in `src/application/selectors.ts`); the whole line goes to the message log and the toast's accessible name. Without `short`, `toastShort` would cut at the first ": " and show only "[TRANSLATOR".
  - The berth names come from the paper: pods by arm and pod, cradles one to three, the Third Arm, the Hopper.
  - Checked in the running game: the Hopper's toast reads "[TRANSLATOR: WEIGHING IT THRICE.]" (`docs/testing/evidence/m7-station-02/`).

## Lines

| Surface | Line | Words |
| --- | --- | --- |
| Hail, pods and cradles (log) | [TRANSLATOR: TUG CREW HAS PUSHED YOU. A DEBT IS OPEN. THEY SEEM PLEASED.] | 12 |
| Hail, pods and cradles (toast) | [TRANSLATOR: A DEBT IS OPEN.] | 5 |
| Hail, the Hopper (log) | [TRANSLATOR: INTAKE CREW WILL WEIGH YOUR ROCK THREE TIMES. ONCE PER ARM.] | 12 |
| Hail, the Hopper (toast) | [TRANSLATOR: WEIGHING IT THRICE.] | 4 |
| Berth names (content) | Pod 2-1 to Pod 2-9, Cradle One, Cradle Two, Cradle Three, The Third Arm, The Hopper | |

The card line and the DOCK reason reuse the pilot's frames: "Cleared for Pod 2-7", "Docking at The Hopper", "Leaving The Hopper".

## Diagnosis

- **Jokes:** (1) the push opens a debt and the crew is pleased about it; (2) the rock is weighed three times, once per arm. Both kept. Both are Klykk logic delivered flat by a translator who does not find it odd.
- **"THEY SEEM PLEASED":** "seem" is on the soft-flag list (T12). Kept on purpose: the translator is "uncertain about everything else" by its card, and hedging on Klykk feelings is the joke's landing. Flagged for the owner.
- **Short forms:** they keep the joke's core word (debt, thrice) rather than the first clause.
- No em dashes (checked by `tests/integration/foundry-port.test.ts`). No `[[` references, no `{tokens}`. Not T23: the translator is the only one deadpan here, and Brrk is not in this scene.

## Checklist

- Cards: the translator's card exists. Done.
- Scene packet and context checked against code, content and the running game. Done.
- Purpose and layer: names A, hails C. Done.
- Jokes listed, both kept. Done.
- Release check: ids untouched; the loader refuses a hail over 120 characters or a short over 34 (tested); no em dash (tested). Done.
- Fit in the real box: the toast shows the short form whole on phone and PC (evidence screenshots). Done.
- Rubric: not scored; two lines are too few for the scene rubric to mean much. Skipped.
- Owner review: pending.
