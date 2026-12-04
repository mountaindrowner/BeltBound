# History audit, 2026-12-04: is everything the owner asked for stored?

The owner asked: "look into all our history and see what other information we've talked about and floated around for building … make sure we're backing this up on the Git", for example "the upgrade of the space station".

**Method.**
- Read the full conversation log of this project (one session, 2026-11-27 to today): every owner message (84) and every answer given in a question dialog (2).
- Read the review pages' databases (Voice Casting, Line Review).
- Searched the repository for each idea.

The log covers only this session. Anything said in another chat or app is invisible here: paste it if you remember something that is missing below.

## What was missing from the repository, now stored

| What | Where it was | Now in |
|---|---|---|
| The visuals plan: three rounds on stunning pixel art and hopeful light, with open questions | Chat only | `docs/design/visual-direction-2026-12-04.md` |
| The step-by-step playtest guide (written 2026-11-30) | The lead's scratch folder and an artifact page only | `docs/testing/playtest-guide-2026-11-30.html` (may predate later changes) |
| The Voice Casting page's verdicts and picks | The page's database, and per round in evidence files | A full snapshot: `docs/testing/review-pages/voice-casting-2026-12-04.json`. Nothing newer than round 3 was unstored. |
| The 2026-12-04 playtest and the owner's answers to it | Chat | `docs/design/playtest-2026-12-04-transcript.md`, `docs/design/owner-feedback-2026-12-04.md` |

The Line Review page has no marks or answers yet.

## "The upgrade of the space station": what exists

No owner message in this log asks to upgrade a public station. The owner did ask for larger stations (done: drawn at 2x), more life around them (done: traffic, berthed ships), and stations at higher quality "with almost a 3D effect" (partly done: deeper shading in M6-ART-LIGHT-01).

**The masterplan does specify upgrading the home base**, and most of that was never built. This is probably what the owner remembers. From masterplan Part IV, "Claim system" and "Buildings":

| Masterplan home-base feature | Built? |
|---|---|
| Base upgrades: 8 starter sockets → 16 (2,500 Cr + 25 plates) → 24 (12,000 Cr + 50 alloy); "upgrading does not force relocation" | **No.** Today sockets rise only through story effects (`ClaimSlotsRaised` in missions). |
| "Connections are visual conduits automatically laid between compatible sockets"; "depth comes from machine ratios, power, storage reservations, regional specialisation and logistics" | **No conduits.** This is the owner's "see the power, what's connected" idea, already in the masterplan. |
| A base planner that previews power and storage before building | No |
| Power priority (essential / production / optional); buildings shut down from the lowest priority first | No |
| Deconstruct returns 75% of inputs | No (carried follow-up "demolish/refund") |
| Hub storage filters, reserve quantities and item caps; move inventory in bulk | Partly (reserved recipe inputs count in storage) |
| Claim licence: one claim in chapter 1, two in chapter 4, three in chapter 7 | Yes (claim licence count) |
| Buildings not yet in content: docking pad, sensor mast, drone fabricator, command centre, habitat module, gate relay | No (docking pad and drone fabricator are deferred campaign rewards, M4-03 / M4-19) |
| Golden screenshot 8: "original asteroid fully upgraded with capital vessel" | Not reachable until base upgrades exist |

**Building upgrades** (the owner's "upgrade what you already have", 2026-12-04) are not in the masterplan; they are new. The design paper the owner approved today covers both.

## Every owner request in the log, and where it lives

| Date | Request | Stored in | State |
|---|---|---|---|
| 11-27 | Execute masterplan v2.1 | `docs/BELTBORN_MASTERPLAN.md` | Ongoing |
| 11-27 | Exquisite ship design; variety and design languages by species | `art/style/design-languages.md` | Built (candidate) |
| 11-27 | Common, raider, industrial and standardised ship types | `content/hulls.json` (31 hulls) | Built |
| 11-27 | Every sector massive and explorable; a map to see it | Map, `docs/design/world-scale.md` | Built |
| 11-28 | "Triple A standards" quality passes | NEXT "Quality passes" | Done |
| 11-28 | Much more massive satellites, colour dynamics on distant planets, planet interactions | STATUS; `docs/design/planet-interactions.md` | Built / paper (3 owner decisions open) |
| 11-28 | Intro sequence, title, story, PixelLab portraits and scenes, a full tutorial | STATUS (M5 batch) | Built (art candidate) |
| 11-28 | Specialty mini-games in four tiers | NEXT owner ideas; `docs/design/mining-minigames.md` | Paper |
| 11-28 | Visual cargo hold | NEXT; `docs/design/visual-cargo-hold.md` | Paper |
| 11-28 | Translator voices with distortion | NEXT; voice pipeline | Built (candidate) |
| 11-28 | Energy shields and shield plating; deeper shields and guns | STATUS (M4-13) | Built |
| 11-29 | The flight screen is too busy; icons over words | M5-HUD-01; DECISIONS 2026-11-29 | Built |
| 11-29 | Scanned info behind a "more info" button that pauses | M5-UI-02 | Built |
| 11-29 | Crew members, recruitable and assignable | NEXT owner ideas | Later |
| 11-29 | Carry the redesign through the whole menu system, sketched as one schematic | `docs/design/menu-system.md` | Built |
| 11-29 | Dialog answers: mockup first; icons "try both" (pipeline and PixelLab); icon + one word on the context button; credits shown only when they change | DECISIONS 2026-11-29 | Done |
| 11-30 | A saved, organised message history | DECISIONS ("Message history") | Built (saved log) |
| 11-30 | Wait on chapter 7 | NEXT M4-23 | Waiting |
| 11-30 | Translator introduction (banging the translator), researched free voice tools | M5-VOICE-01; DECISIONS | Built |
| 11-30 | Neon cyber-folk music, then grittier mid-tempo folk; each region its own "indie trendy quirky" vibe | DECISIONS; M6-MUSIC-01 | Round 2 done |
| 11-30 | Lighting; unique exhaust per ship; speed gauge; camera lead and zoom; background blur; per-ship animation; damage looks; asteroid variety; 3D-feeling textured planets; wilds edge; CRT menus by ship | `docs/design/owner-feedback-2026-11-30.md`; NEXT M6 | Built; speed effects switched off by the owner |
| 11-30 | Combat mini-game; shots that look different by side; guns on visible mounts with arcs | M6-COMBAT-01/02 | Built / paper |
| 11-30 | More and better-worded industry tutorials; a more interesting, less wordy PIP | M6-TUTORIAL-01 | **Not started** |
| 11-30 | Larger stations, more active around them, higher quality "3D effect" | M6-WORLD-02, M6-ART-LIGHT-01 | Built / partly |
| 11-30 | Defeat says why; slower firing; shield and hull hit feedback; random battles matched to area | M6-FEEL-01, M6-COMBAT-01, M6-WORLD-02 | Built |
| 11-30 | Double every map; first areas bigger | M6-WORLD-SCALE | Built |
| 11-30 | HD ship renderings with rooms | NEXT Later (M6-SHIP-HD) | Later |
| 11-30 | Meteoroids knocked loose by bumps, returning to orbit; ships near stations bob | M6-WORLD-01/02 | Built |
| 11-30 | Less jarring braking (retro-burners, vents) | M6-SHIP-FX-01 | Built |
| 11-30 | Space anomalies, ghosts, space-native species | ROADMAP phase D; NEXT Later | Later |
| 11-30 | Voices: every species and character; humans too; generic NPC variation; don't voice until the text is reworked | Voice pipeline; DECISIONS | Built |
| 11-30 | Internalise the narrative bible as a skill; references in caps and colour; formatting; keep the comedy | `narrative/doctrine/`; narrative-writing skill; M6-TEXT-01/02 | Built |
| 11-30 | A step-by-step progression guide for testing | Now `docs/testing/playtest-guide-2026-11-30.html` | Stored today |
| 12-04 | Rook's notes (tension through pauses) apply to all writing | M6-TEXT-05/05b | Built |
| 12-04 | Stunning pixel art and hopeful light | Now `docs/design/visual-direction-2026-12-04.md` | Stored today; discussion |
| 12-04 | The brother playtest, both parts, and the owner's answers | `docs/design/owner-feedback-2026-12-04.md` | Stored; phases in NEXT |

## Still open from earlier, easy to lose

These are already in NEXT or DECISIONS, listed here so they stay visible:
- Owner listening and review: the PixelLab audio, the chapter 5 and 6 art, the Kepler portraits and title art, the voices (approve on the page; Ink and Vess), the Line Review page.
- Phase D design yeses: the combat mini-game, crystal extraction, the visual cargo hold.
- The balance retune (now joined by ship gating), planet interactions (3 decisions), chapter 7.
- Repository governance: licence, CODEOWNERS, branch protection; CI has never run because no pull request has been opened.
