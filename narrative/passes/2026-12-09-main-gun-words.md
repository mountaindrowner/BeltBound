# Writing pass: main gun words, 2026-12-09 (candidate)

Ticket M7-MAIN-GUNS, branch `m7-main-guns`. Owner: "main guns should always be mounted on top so that they can shoot from every direction, and auto guns can go on the sides or other portions on top ... so I can have a more consistent firing experience." The words are UI labels and one-line notes: the Aim notes in Settings, FIRE's reason on the target card, the fire binding rows in Settings > Controls, and the combat tester's gun labels. No speaker, no PIP, no lore. They live in `FIRE_MODE_WORDS` (`src/application/aim-views.ts`), `FIRE_ACTION_LABELS` (`src/ui/settings.ts`) and `MOUNT_WORDS` (`src/application/tester-views.ts`). The mount's name, "Main gun", is in `content/combat.json` (`mounts.main.name`).

## Architecture

- **Purpose:** the pilot knows that their buttons fire the main guns on top, and that every other gun now follows their shot (not only the turrets). Layer A only.
- **Voice:** the game's UI voice (house-voice: plain, sentence case). No character, so no card.
- **Context checked:** the new defaults in `src/domain/fire-modes.ts` (main Manual; turret, nose and side guns Auto; racks Manual); the bindings in `src/application/bindings.ts` and the groups in `src/domain/aim.ts` (a one-main hull's main is in both the left and right groups; a two-main hull's fore main is left, its aft main right). The style lines in `src/application/combat-styles.ts` say "your guns" and stay as they are: under every style, "your guns" are now the main guns.
- **The single required fact per surface:** Settings note, what you fire and what follows; target card, the same in one line; binding rows, which main gun each control fires.

## Lines

| Where | Before | After | Words |
|---|---|---|---|
| Settings note, Hands-on, PC | Hold a gun button to fire at the mouse. Turrets join in once you fire. | Hold a gun button to fire your main guns at the mouse. The rest join in once you fire. | 17 |
| Settings note, Hands-on, touch | Hold FIRE to shoot your target. Turrets join in once you fire. | Hold FIRE and your main guns shoot your target. The rest join in once you fire. | 15 |
| Target card, PC, with Auto guns | Click to fire. Turrets join in once you do. | Click to fire. Your other guns join in once you do. | 10 |
| Target card, touch, with Auto guns | Hold to fire. Turrets join in once you do. | Hold to fire. Your other guns join in once you do. | 10 |
| Binding row 1 | Left guns | Main gun | 2 |
| Binding row 2 | Right guns | Second main gun | 3 |
| Binding row 3 | All guns | All main guns | 3 |
| Binding row 4 (kept) | Missiles | Missiles | 1 |
| Tester gun label | (none) | Gun 3 · main | 3 |
| Workshop mount name (content) | (none) | Main gun | 2 |

Kept word for word: the Workshop's Auto and Manual lines ("Joins in on your target once you fire." / "Fires while you hold FIRE, or its button on PC."), the All automatic note, every combat style line.

## Diagnosis

- Jokes: none, on purpose (controls at speed; T23 avoided).
- "Turrets join in" became false: with the new defaults the nose and side guns are Auto too. "The rest" and "Your other guns" say it without naming mount kinds the player may not know.
- "Second main gun" on a ship with one main gun still fires that gun (both rows fire it). Not said on screen: the player finds it by clicking, and a note for it would be layer B on a busy settings page. Owner may overrule.
- Em dashes: none. No flagged words, no "not X, but Y" (T04), no recap (T29).

## Pass checklist

- Load cards: skipped, no speaker.
- Scene packet and context verified: done (the surfaces above, read in code).
- Purpose and layer A: done.
- Jokes listed: done (none, on purpose).
- Diagnosis with codes: done.
- Surgical revision with kept lines: done (kept lines above).
- Automated release check: no em dashes (checked by tests); no tokens or `[[` references on these surfaces.
- Ids and links untouched: done.
- Per-scene rubric: N/A (UI labels, not a scene).
- Fit in the real box: the tester's gun rows ("Gun 6 · main", Auto and Manual) and the FIRE labels were read in headless Chromium at 844x390 and 1280x720 (`docs/testing/evidence/m7-main-guns/play-test.log`, four stills); the Settings rows and the Workshop were not screenshotted.
- Owner review: pending.

## Proposal for the owner: hull descriptions (not applied)

Five hull descriptions count gun mounts, and none counts the new main guns (the test `hull-description-counts` now leaves main mounts out, so it still passes). Content text goes to the owner first, so these are proposals only. Suggested answer: apply them.

| Hull | Now | Proposed |
|---|---|---|
| Needle | Fast and sharp, two weapon mounts, no mining gear and a small hold. | Fast and sharp, two weapon mounts and a main gun on top, no mining gear and a small hold. |
| Jackal | Tough, two gun mounts to starboard, two cutting lasers at the port bow, room for cargo. | Tough, a main gun on top, two gun mounts to starboard, two cutting lasers at the port bow, room for cargo. |
| Wasp | a black stepped wedge with five gun mounts and very little else. | a black stepped wedge with five gun mounts, a main gun on top and very little else. |
| Leviathan | eight gun mounts on stepped decks along an armoured spine. | eight gun mounts on stepped decks and two main guns along an armoured spine. |
| Dominion | twin armoured hulls around a central citadel, ten gun mounts. | twin armoured hulls around a central citadel, ten gun mounts and two main guns. |

Codes: none fixed; these are fact updates (layer A for the Workshop buyer). No em dashes; no flagged words.
