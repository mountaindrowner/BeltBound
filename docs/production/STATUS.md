# Status

**Phase:** M4 well under way: chapters 1–5 of the campaign and six systems (Anchor, Cinder, the Drift, Kepler, Pale, Nacre) are built, with chapter 6's mechanics (fauna, the Glassmother, the Silent Vault) ready for its missions, with several claims, chapter 4's set pieces and combat depth (damage types, shields, armour, heat, subsystems, missiles, a 42-module catalogue) (M4-01, M4-02, M4-06…M4-09, M4-13); chapters 1–3 are played by touch in the e2e (M4-05, M4-10). M5 presentation done (title and story intro, PixelLab portraits for every speaker and the title key art, PixelLab music and sound effects with the synthesis as fallback, PIP's coached tutorial, living planets). M3 complete in engineering; quality passes under way (sound, game feel and a balance harness done; balance tuning awaits an owner decision). Every M3 engineering item on the masterplan list is built (two systems, salvage, boarding and capture, contracts, faction standing, active scanning, fleet orders, the language prototype). The M3 gate (masterplan: capture and recover, multiple career paths, saves at boundaries, two systems tested) needs human play, which has not happened. **All M2 engineering tickets are done**; the M2 gate (a 1–2 hour slice played by real people on real devices) is **not passed** because **no human has played any build**. The M0/M1 gates that need people and devices also remain open.

## 2026-12-25 — Lead: M6-UI-STATION, the new Market, Jobs and People are in the game (candidate)

Owner: "keep building, do Market, Jobs and People". Built to the approved mock-up; choices in DECISIONS "M6-UI-STATION,
second half". On the Play page and itch as play92. All five station screens now have their new insides. No save change, no new art, same prices.

- **Market:** your hold and the station's goods as two shelves of crates, one counter with a slider and the exact sum,
  a Best run button, refusals that say why.
- **Jobs:** a board of paper slips that keep their places; a taken one keeps the port's stamp and shows progress.
- **People:** faces first, whoever a job wants at the head. **Rule change, approved with the mock-up:** you can talk to
  anyone at the station from your berth; the six who are out in the sector still need flying to.
- **Old saves:** the fix for ships shut inside a rebuilt station (`b5ddf0d`) goes out with this build.
- **Checks:** typecheck, lint, repo check: clean. Unit and integration, run in four parts: 2,896 pass in 225 files, none timed out. The
  menus' own browser check: all five screens, six sizes, no problems (one PC measurement caught a tray mid-slide on the busy machine
  and passed when run again). Browser play-through (`tools/qa/capture.ts`): all thirteen prepared scenarios
  pass in one go; chapter 3 passes from start to finish, for the first time since the stations were rebuilt.
  Chapters 1 to 3 then passed in one unbroken run (4,047 s with the first
  mission of chapter 4). Chapter 4 stopped there on two assumptions of the script, both now corrected: it read the
  second page of PIP's plan for a word on the first, and it hung a laser beside the ion cannon, which the ship has no
  power for (the Workshop refuses, rightly). Chapter 4 is running again from that run's save: unverified until it ends.
- **Not verified:** a real phone, any human play. Seven goods have no picture and show a small icon.

The older per-ticket capture tools (`m7-phys-stamp-capture.ts`, `m7-world-0x-capture.ts`) had their selectors updated for
the new pages and were not re-run. They are not part of CI.

## 2026-12-24 — Lead: M6-UI-STATION, the new Workshop and Hangar are in the game (candidate)

Owner: "Yes to both, build the Workshop and Hangar first". Built to the approved mock-up; choices in DECISIONS
"M6-UI-STATION, first half". Presentation only: same commands and prices, no save change, no new art, one synthesised cue.

- **Frame:** on a PC a centred monitor with the station's dock lit and moving a little round it; on a phone the monitor
  fills the screen with the tabs down the side. Market, Jobs and People have the frame, their insides are unchanged.
- **Workshop:** the ship big, with its guns and cutters on it for the first time; tap a spot, a tray of parts slides in;
  the chosen part shows on the ship and in the six numbers before you buy; one Buy & fit button; the part flies on with a
  heavy clunk, a buzz and a FITTED stamp. Refusals say why on the button and in a red message.
- **Hangar:** a showroom: what each ship is for, guns, cutters and cargo at a glance, bars against the ship you fly;
  after buying, PIP offers "Fly it now".
- **Found on the way and fixed:** the new style sheet's `.stage` also caught the Journal's stage line and covered the menu
  (renamed); PIP could speak twice at once in the Hangar (one waits now).
- **Also fixed:** hiring a captain no longer jumps the Hangar back to the top; tapping MANAGE counts as learning PIP's
  MANAGE lesson again; five background ticks too quiet to measure are a little louder; a ship saved in flight where a
  station's wall now stands (saves from before 2026-12-10) loads in the nearest open space instead of shut in.
- **Checks:** typecheck, lint, repo and content checks, art compile: clean. Unit and integration: 2,880 tests; 2,879 passed
  in the full run and the last (`magitech-r2`, a slow file comparison) hit its 60 s limit on a busy machine and passed
  when run again. The menus' own browser check passes at six sizes; every hull was checked at three. The browser play-through
  (`tools/qa/capture.ts`) had gone stale and was brought up to date: title, story and audio pass, and so do all thirteen
  prepared scenarios (each in its latest run, not all in one go). Campaign part: running when this was committed; result in the next entry.
- **Not verified:** a real phone, the clunk and buzz by ear and hand, any human play. On hulls with tiny side mounts a new
  gun is only a few pixels of change (the Jackal's side gun is about six pixels).

Older per-ticket capture tools that press the old Workshop's controls (`tools/qa/mobile-layout-capture.ts`,
`tools/qa/m7-sanctum-01-capture.ts` and others) were not updated; they are not part of CI.

## 2026-12-24 — Lead: M6-UI-STATION mock-up for the owner (nothing in the game changed)

Owner picked station menus and the Workshop next. `docs/design/station-menus/mockup.html` is one self-contained page: the
five docked screens at phone (844×390) and computer (1280×720) size, built from the game's own sprites, gun seats
(`seatedKit`), prices and jobs at Dock Nine. Finding behind it: the Workshop draws the bare hull only, so a new gun never
showed there. Chosen for now, owner may overrule: a centred monitor with the dock lit around it on a computer; on a phone a
full-screen monitor with the tabs down the left edge; the ship as the Workshop's screen, spots tapped on the ship itself;
one Buy & fit button; refusals on the button plus a shake, a buzz and a red message; Hangar showroom, Market counter,
Jobs board, People faces; **talking while docked, which would change a rule**. Its sums are simplified (no heat, no price
slide). Checked with a throwaway browser script at both sizes: no page errors, no clipped buttons, no sideways scroll.
Not verified: no real phone, no listening. Build starts after the owner's reaction.

## 2026-12-24 — Lead: M8-ENDGAME-POLISH-01 merged; Last Shift's Mara steps clear of the party; Play v90 and itch 0.27.0-play90 (candidate)

POLISH-01 merged clean (all nine items). Full `npm run check` on the merged tip: 222 files, 2827 tests, all pass, no
timeouts (chapter 5's "the wager lost" now about 13 s alone). Owner answers taken (suggested): "Ragline black" stays
near-black with its slight indigo tint, no new palette ramp; the second Mara (`contact.mara-last-shift`, open on saves
that never did Last Shift) steps clear of the party like Brrk's desk: moved from (309, 290) to (620, 300), the mirror of
the desk, 163 units off the nearest rock, no rock moved; a new test in `tests/integration/endgame-polish.test.ts`
keeps both givers over 400 units from every guest and off every rock. Polish capture re-run, ALL PASS at both sizes.
Build passes; Play page and itch updated. Not verified: no human play, no device, no listening.

## 2026-12-24 — M8-ENDGAME-POLISH-01: Z1's endgame leftovers fixed (candidate)

Branch `m8-endgame-polish-01` from the session branch at bee7429. All nine items of the NEXT row; details and the
choices made in DECISIONS "M8-ENDGAME-POLISH-01". Everything here is candidate until the owner plays it.

- **Procession Haul:** the board's Recommended fit now starts "Needs a mining hull that can cut ice" (new optional
  elective `fitNote`; words only, no rule change).
- **Ragline black:** new swaps in `content/cosmetics.json` (and A1's table): near-black gunmetal hulls, a gunmetal hull
  like the Bastion goes to morrow dusk, charcoal trim. Tested darker on every hull. It has a slight indigo cast.
- **Ship page and Workshop** draw the flown ship in its livery (the Hangar's repaint pass).
- **Party on a phone:** the gathering box now fits the widest view, every guest's sprite inside it, and the view keeps
  the ship in frame. Kade and Mara are whole at 844x390 and 1280x720.
- **Brrk's fortunes desk** stands clear west of the party (−620, 300), off the bays, exits and rocks.
- **Mara** leaves the party with the guests after the toast and is back at her own spot (`contact.mara-home`, her
  existing after-party line).
- **Continue** on a finale or post-Homecoming save says "Charter work", or the elective run in hand.
- **Run still frame:** the spawns were already clear; the balance pilot sat on the convoy. It now keeps station clear of
  every freighter (tested at tier 1 on every escort elective). The Licensed Lane's fourth waypoint moved 100 north: an
  escorted convoy could wedge on a loose rock there. `docs/balance/endgame.md` regenerated.
- **Chapter 5 "the wager lost":** the tick is cheaper with the same answers (mastery lookups cached, two hot loops). The
  test takes about 13 s alone instead of 26 s, and has a 60 s budget. Assertions unchanged.
- **New words (CANDIDATE, narrative quick pass, no speaker):** "Needs a mining hull that can cut ice", "Charter work",
  "{name}, tier {tier}". No em dashes; the claim checked against content (goods bought during a run do not count).
- **Checks:** `npm run check` (222 files, 2827 tests, all pass, no timeouts) and `npm run build` pass. Capture with
  `tools/qa/m8-endgame-polish-01-capture.ts` (phone 844x390 and PC 1280x720, all checks pass), pictures in
  `docs/testing/evidence/m8-endgame-polish-01/`, each looked at.
- **Found, not changed:** a second Mara (`contact.mara-last-shift`, Last Shift's lead open on the v38 save) stands
  south-east of the party.
- **Not verified:** no human play, no device, no listening.

## 2026-12-24 — Lead: Z1 merged (endgame integration); M8-ENDGAME ticket set complete; Play v89 and itch 0.27.0-play89 (candidate)

Z1 M8-ENDGAME-INTEGRATION merged after B2; only the STATUS entry conflicted (kept both). Full `npm run check` on the
merged tip: 221 files, 2816 of 2817 tests pass; the one failure is chapter 5's "the wager lost" over its 30 s limit
(35 s under the full run, 26 s alone, already that slow before Z1); it passes alone. Build passes. Play page updated
(version 1798109666-a9e1; only the game script changed; smoke 0 errors, 0 bad requests); itch `0.27.0-play89` pushed.
Every M8-ENDGAME ticket (E1a, W1, W2a, W2b, A1, E1b, U1, U2, B1, B2, C1, C2, Z1) is merged. Owner answers taken
(suggested): the Procession Haul's recommended fit names a mining hull, no rule change; "Ragline black" gets truly
black swaps. Both go into M8-ENDGAME-POLISH-01 with Z1's other visible leftovers. Not verified: no human play of the
endgame, no device, no listening.

## 2026-12-24 — Lead: B2 merged (endgame content); full check green; Play v88 and itch 0.27.0-play88 (candidate)

B2 M8-ENDGAME-CONTENT (ten electives, 5 mastery goals, 8 specialists, 4 liveries, 6 titles, 5 decals, 6 monuments,
4 legacy modules and the Reliquary plan, 2 contract templates, 15 voice clips; Brrk leaves his post for the party)
merged after B1; only doc conflicts. Full `npm run check` on the merged tip: 221 files, 2809 tests, all pass, no
timeouts. Build passes. Play page updated (version 1798101100-a2cb; 440 files; smoke 0 errors, 0 bad requests); itch
`0.27.0-play88` pushed. Owner answers taken (suggested): keep elective pay as tuned and lengthen pieces after a human
playtest; units bought during a run do not count toward a haul (Z1 adds the rule). Z1 running. Not verified: no human
play of any elective, no listening, no device; bot times are a perfect pilot's.
## 2026-12-24 — M8-ENDGAME Z1: the endgame integrated, the whole story plays on past Homecoming (candidate)

Ticket Z1 M8-ENDGAME-INTEGRATION of `docs/design/endgame-side-quests-2026-12.md` (§10 Z1). Branch `m8-endgame-integration`
from the session branch at 3ace77b. Code, tests, one content move, a balance scenario and a capture; no new words,
voice or art. Details in DECISIONS "M8-ENDGAME Z1".

- **Whole story:** `tests/integration/whole-story.test.ts` now plays on past Homecoming by commands. The founder's title
  and livery are worn. The Licensed Lane is won at tier 1 and Slag Blockade at tier 2 in the save's own Jackal. The first
  blueprint is restored at the Archive and its resonance cutter built at the first claim's yard. Then the Charter is
  read. No softlock.
- **Owner answers taken:** goods bought during an elective run never count toward its haul (`haulCounts`, tested on the
  Procession Haul). Elective pay stays as tuned; the pieces get lengthened after a human playtest.
- **Leftovers:**
  - the pilot's title on the save summary (Continue) and first in the finale's numbers;
  - the exhibition board paints each ship in its livery;
  - the Homecoming party's guests stand in a horseshoe below Dock Nine's bays, and a gathering view holds the party
    lights and every guest in one view while the party is on (render only, no new art).
- **Balance:** `npm run balance` ends with the endgame scenario (`tools/balance/endgame.ts`, `docs/balance/endgame.md`).
  It flies the v38 save's own Bastion at tiers 1 and 2. At tier 1, six of eight electives are won, the best routes in 2.9
  to 10.6 minutes, 2,115 Cr a minute. The Procession Haul needs a miner, and Two Fronts a second claim.
- **Tests changed (not weakened):** `simulation.test.ts`'s random flight now counts only the contacts that are out (the
  party's guests stand near the new-game start, but not in a new game). `pilot.test.ts`'s summary now has `title: null`.
- **Checks:** tsc, eslint, validate:repo, validate:content, art:compile, both voice checks and `npm run build` pass. Full Vitest
  (`--maxWorkers=2`): the first run had two real failures, fixed above. The last run passes 2,816 of 2,817; the one
  left is chapter 5's "the wager lost", which ran over its 30 s limit (34 s). Rerun alone it passes in 19 to 26 s, and
  the base commit takes the same (25 s), so it is slow from before, not broken. `npm run balance` runs end to end, and
  the campaign sweep is unchanged apart from the commit and hash.
- **Evidence:** `docs/testing/evidence/m8-endgame-integration/` (phone 844x390 and PC 1280x720, 16 shots a view and four
  close-ups, `capture-log.txt`). Browser emulation, not a device.
- **Not verified:** no human play of the endgame, no device, no listening. The balance minutes are a perfect pilot's.
  Findings left alone: the Ship page draws the hull in yard colours whatever its livery; "Ragline black" reads rust
  red; Brrk's Tiny Fortune giver stands just outside the party while that lead is open.

## 2026-12-24 — Lead: B1 merged (the four late quests); Play v87 and itch 0.27.0-play87 (candidate)

B1 M8-SIDE-LATE (Broken Oath, Fleet of One, Ghost in the Gate, Homecoming; 112 voice clips) merged after C1 and C2;
its two pinned-test fixes (elective-views, illustrations) taken over the lead's. Targeted tests (side-quests-late,
side-late-engine, whole-story, charter-views, endgame-art, spoiler-gates, stage-rules, elective-views, illustrations):
96 of 96. Build passes. Play page updated (version 1798098696-1ec3; 440 files; smoke 0 errors, 0 bad requests); itch
`0.27.0-play87` pushed. Owner answers taken (suggested): Brrk leaves his usual post for the party (B2 adds the
`leavesWith`); the capture route keeps +10 Red Wake. For Z1: the party reads as ships around the port in the capture;
frame it so the guests and the lights read as a party. Not verified: no human play, no listening, no device.
## 2026-12-24 — M8-ENDGAME B2: the endgame content, electives balanced at tiers 1 and 5 (candidate)

Ticket B2 M8-ENDGAME-CONTENT of `docs/design/endgame-side-quests-2026-12.md` (§4.2 to §4.5, §9, §11). Branch
`m8-endgame-content`, with the session branch merged in after C1 and C2 (dd680ad), at cd255ab and after B1 (c4b71c7).
Content, W1's words used as written, 15 voice clips, a balance tool and tests. All art is A1's code-drawn art (no PixelLab).

- **What ships:** ten electives (seven shared, one per ending in slot 8), each with its own convoys, defences, runs, a
  vault, a wing and the Broken Gate's survey pods (no rock moved). The five mastery goals, with six relic sites and six
  specimens. Eight specialists. Four liveries with A1's swaps (checked by `liveryProblems`), six titles, five decals and
  six monuments; B1's and C1's ids are kept as they defined them. Four legacy modules with their yard plans, the
  condenser recipe, the Reliquary plan and the Archive's five restores (`legacy.restore-1` to `-5`). Two high-volume
  contract templates. PIP's six news lines and the Charter Ring's elective notice. Brrk now stands once at the
  Homecoming party (B1 follow-up).
- **Balance:** `tools/balance/electives.ts` flies every elective, route and option at tier 1 (chapter 8's Specter) and
  tier 5 (Leviathan, with miners for the haul and a restored Specter for the runs). Every run is won. Changes it led to:
  - the tier table at tiers 4 and 5 (1750/1350 and 2000/1500 hull/damage);
  - the convoy speeds;
  - the sample sled's ambushes and hull;
  - the Procession Haul's units;
  - each window's low end.

  Electives clear faster and pay more per minute than the plan's §7 targets. That is left open for a human playtest
  (DECISIONS "M8-ENDGAME B2").
- **Checks:** `npm run check` passes with vitest at `--maxWorkers=2`: 221 files, 2809 tests, none failed or timed out. Also:
  - `npm run build` passes;
  - the voice checks pass;
  - whisper WER on the 15 clips: median 11.5%, max 23.1%; longest clip 17.6 s.
- **Evidence:** `tools/qa/m8-endgame-content-capture.ts` → `docs/testing/evidence/m8-endgame-content/` (board, slot 8,
  a run, a result, a restore, a module job; phone and PC), all pictures looked at.
- **Not verified:** nobody has played an elective in the browser beyond the capture, nobody has listened to the clips,
  no device. The bot pilot's minutes are a perfect pilot's.

## 2026-12-24 — Lead: wave C merged (C1, C2: the twelve earlier side quests); Play v86 and itch 0.27.0-play86 (candidate)

C1 (1.4 to 3.5) and C2 (4.4 to 6.6) merged into the session branch with their 89 and 82 voice clips. Lead fixes at
the merges: A1's miner-pod and bell-crate icons kept over C1's; `livery.registry` ("Odd Pair") carries A1's full swaps;
monuments fall back to A1's table per list; C2's missions appended structurally after C1's (three-way checked by id;
one glued module entry split); shared tests count both batches (charter-views leads 16, first-loop goods and modules,
stage-rules lead and landmark rules, illustrations, elective-views' shipped livery). Full vitest at `--maxWorkers=2`:
17 failures, 3 real (fixed: illustrations order, two livery-picker expectations), the rest timeouts that pass alone
(chapter 5 wager and magitech-r2 pass alone, as before). Build passes. Play page updated (version 1798095333-c025;
420 files; smoke test 0 errors, 0 bad requests, portraits as blob URLs); itch `0.27.0-play86` pushed. Not verified:
no human play, nobody has listened to the clips, no device.
## 2026-12-24 — M8-ENDGAME B1 (M8-SIDE-LATE): the four late side jobs playable on every route, voiced (candidate)

Ticket B1 of `docs/design/endgame-side-quests-2026-12.md` (§2, §6, §8.2). Branch `m8-side-late` from the session
branch, with C1 and C2 merged in (dd680ad); not merged into the session branch, not pushed. Words verbatim from W1
(`narrative/passes/2026-12-24-endgame-late-words.md`), its plan changes adopted.

- **What exists now:** Broken Oath (7.4, Dory Kask at the Siege Line: Kade's ledger, 60 coolant sold at the Charter
  Ring and no shot fired, or the track to the Fair Share's anchorage and the Shade captured or taken on terms; a wreck
  does not settle it), Fleet of One (7.5, Vess Nine at the range: patch the Iron Vigil, then tow it with cover through
  two ambushes, pay the Den's 8,000 Cr salvage writ for a quiet tow, or call in Kade's debt after Broken Oath; restore
  it at any shipyard; the Vigil yard crew joins), Ghost in the Gate (8.4, Rill's ghost watch after the ring lights:
  the three mast consoles in handshake order with no sentry woken, three pieces read for Archivist-7, the ghost log
  heard; it says only that the keeper held the gate open past safety for one late ship that never arrived) and
  Homecoming (8.5, Mara after the finale: Hollow-17, one showcase by works, fleet, trade or home, the party at Dock
  Nine with seven guests, the toast; the exhibition opens on completion; 10,000 Cr, the founder's livery, title and
  trophy). New engine pieces: the encounter outcome `taken` and a vault that wakes on a surge. Twenty dialogues and
  four new pages of Mara's offer, 112 voice clips (local Kokoro, cast voices, longest 18.7 s; Whisper base.en word
  error, numbers matched, median 5.5%, mean 6.7%, none over 30% after re-seeding seven), 17 ambience lines. Choices
  and deviations in DECISIONS 2026-12-24 (M8-ENDGAME B1).
- **Verified:** `tests/integration/side-quests-late.test.ts` (12 tests) plays every route by commands from the v38
  save, including the no-combat ones, the defeat at the escort (the encounter stays armed, the save round-trips) and
  a lost tow forming again, checks the endings change only lines and checks every B1 sector's rocks against the
  content without B1's places; `tests/unit/side-late-engine.test.ts` (5) the new outcome and wake, with the loader's
  refusals. `whole-story.test.ts` plays Ghost in the Gate between 8.1 and 8.2 and Homecoming after the finale on the
  licence route. The spoiler gate reads a contact that appears with a mission's start flag at that mission's point,
  and failed on a planted Earth line in Rill's offer before the plant was removed. The v39 migration test sees the
  Homecoming lead on load. Full suite (`vitest run --maxWorkers=2`, 220 files): 2,786 of 2,787 passed; the one failure, the shipped cosmetics unlock check, caught the five mastery monuments B1 had copied in (nothing unlocks them yet); they were taken out and that file, `endgame-art` and the other cosmetics tests then passed (71 tests). Typecheck, lint, `validate:content`, both voice line checks and `npm run build` pass. Focused captures `docs/testing/evidence/m8-side-late/{phone-844x390,pc-1280x720}/`
  (`node tools/qa/m8-side-late-capture.ts`, 12 shots a view), each looked at: Dory's desk, Kade's ledger with the
  coolant, the Fair Share targeted at its anchorage, Vess's three ways with Kade's word locked, the Iron Vigil under
  tow beside the ship, Rill's watch, the East mast console with POWER, Archivist-7's three pieces, Mara's offer, Dock
  Nine with the party on, the toast and Dock Nine's board after DRINK.
- **Not verified:** nobody has played these jobs in the browser by hand or listened to the clips; the guests at the
  party are checked in the domain, and in the capture they read as ships round the port, not as people; no chapter 7
  save exists, so Broken Oath and Fleet of One leads are checked on the v38 save and in the whole story; the
  specialist, liveries, title and trophy sit in B1 blocks until B2; the five mastery monuments are not shipped
  (no mastery goals yet), so the founder's trophy stands alone at the first claim.

## 2026-12-24 — Lead: wave A2 merged (E1b, U1, U2 after A1); Play v85 and itch 0.27.0-play85 (candidate)

A1 (art), E1b (electives runtime), U1 (Journal, Charter, exhibition) and U2 (elective board, run box, hangar
liveries, price history, module plans) are merged into the session branch. One lead fix at the A1 x E1a seam: an
all-empty `content/cosmetics.json` counts as not filled, so A1's default tables stand in until B2 (`contentCosmetics`
in `src/render/livery.ts`). Targeted tests after each merge pass (63 to 91 per batch); full `npm run check` under
load average about 23 failed only by timeouts, and every failed file passed on a gentler rerun except the known
`magitech-r2` 60 s timeout. Play page updated (version 1798091831-a8d5; 404 files; smoke test 0 errors, 0 bad
requests, portraits load as blob URLs) and itch `0.27.0-play85` pushed. Shipped content has no electives, mastery
goals, specialists or liveries yet (B2), so the new screens show their empty states in the game today. Not verified:
no human play, no device. Wave B (B1 late quests, B2 endgame content) and wave C (C1, C2) running.

## 2026-12-24 — M8-ENDGAME U2: the elective board, the run's HUD, liveries, price history and module plans (candidate)

Owner, via the lead: "Yeah, let's go to the next portion that you think." Ticket U2 M8-ENDGAME-UI-BOARD of
`docs/design/endgame-side-quests-2026-12.md` (§4.2, §4.3, §4.5, §3.7, §9, §10, wave A2). Branch `m8-endgame-ui-board`
from the session branch (6b3f686), then the session branch merged in (E1b, A1, U1; fcbf6c1) and U2 bound to E1b. UI
and read-only selectors only: no domain, content or save change.

- **What is built:** Station > **Charter** (a new tab, shown only where a board lists electives: Dock Nine lists them
  all, each other station its own; needs `charter.endgame`): the list, then the detail with a tier picker 1-5, the
  option, the five conditions (the ones the elective does not offer greyed with W1's refusal), the facts
  Place · Time · Danger · Pay · Recommended fit, the first-clear line and Start (with the pay it was priced at). A
  running elective shows its conditions kept or broken and Abandon with W1's confirmation. Start sends `StartElective`
and Abandon `AbandonElective` (E1b's commands; refusals in W1's words). **In flight**, a box under
  the objective (`#elective-run`): tier, name, the open objective, the conditions (Low cost shows the spend against
  the limit), Abandon with a confirm step; a broken condition is said once as a toast. **Hangar**: a livery picker on
  each owned ship (locked ones with their lock; a ship parked elsewhere says so), sending `SetLivery`; each livery
  shows a body-and-trim swatch, and the ship's picture is painted in the livery it wears (A1's `liverySwaps`,
  `liveryTable` and `repaint` over the drawn sprite; content's swaps when it has them, else A1's defaults). **Market > Price
  history** once The Empty Convoy's reward flag `tool.market-history` is set: every good you have seen, then each
  station's paid, asked, stock and when. **Yard**: "Module plans" with each plan's bill and Queue (`QueueModule`), and
  module jobs in their own row, "Building {module}" (they read "Restore: <module id>" before).
- **E1b binding:** `src/application/elective-views.ts` now calls E1b's functions and keeps no rule of its own: the
  listing (`boardElectives`), the conditions offered (`conditionsOffered`), the quote and its refusal (`electiveQuote`)
  and the run's box (`electiveRunView`), on the typed `content.electives` and `content.electiveRules`. U2's earlier
  mirror of E1b (and its 37,632-choice cross-check) is deleted; what is left only puts E1b's refusals in W1's words.
  The test electives are E1b's `ElectiveDef` with W1's two extra lines (`board`, `lockedText`, still a proposal for B2).
- **Z1's two leftovers:** a finished module plan says "{module} built. It's in your locker." (W1's toast, in
  `src/application/event-news.ts`); a fit-locked or guns-locked refusal reads W1's words in the Workshop (every panel
  command through `host.run`) and on the flight controls (fire, charge, missiles, strafe, spells). The phone's cut-off
  "broken" toast is fixed: the toast shows its first sentence ("Low cost broken") like every toast, the whole line in
  its title and label.
- **Empty content:** shipped electives, liveries and module plans are all empty, so no Charter tab, no livery picker
  and no module plans show today (captured). The filled states use test content (`tests/unit/elective-fixtures.ts`,
  W1's words).
- **Words:** W1's verbatim where it has them; the rest written for U2 and listed in DECISIONS (M8-ENDGAME U2) as
  candidate, for the owner.
- **End to end:** `tests/unit/elective-board-flow.test.ts`: the board's choice started by `StartElective`, the run's
  box, Low cost broken by a real purchase (thirty fuel cells) and its line once, a second Start refused, Abandon with
  nothing paid and the record counting the run; then a won run that pays exactly the board's Pay line and goods, the
  first clear once. Plus the fixed-loadout refit refusal in W1's words and the module toast.
- **Evidence:** `docs/testing/evidence/m8-endgame-ui-board/{phone-844x390,pc-1280x720}/` (eleven shots each and
  `capture-log.txt`, from `tools/qa/m8-endgame-ui-board-capture.ts`: the v38 finale save at Dock Nine with the test
  content patched into the dev server's `bundled.ts` in the browser only). Recaptured after the binding: Start is
  enabled and tapped (05-board-started), Abandon tapped twice (05b-board-abandoned), the flight box from a run started
  by the command with Low cost broken by a purchase (04-run-hud), the Hangar ship painted Ragline black with the
  swatches (06). Every picture was looked at; the checks in the log pass (pay 53,130 Cr shown and carried by Start,
  tier 5 forced by Maximum threat, SetLivery worn and painted, the module job's own row, no page errors). Browser
  emulation, not a device.
- **Checks (after the merge and binding):** every `npm run check` stage passes (validate:repo, typecheck, lint,
  validate:content, art:compile, then the tests with `--maxWorkers=2` on the loaded machine: 216 files, 2,727 tests,
  no timeouts); `npm run build` passes (the usual chunk-size warning). The capture's first rerun had two phone shots
  time out waiting for the page to load (120 s, machine load); the next full run passed every check, and that is the
  log kept.
- **Unverified:** a tier-scaled stage's objective in the box with real electives (B2's content); the shipped
  electives' real numbers (B2); the livery picture on a hull whose ramps A1's defaults do not cover (all 34 are named,
  not each looked at); a device.

## 2026-12-24 — M8-ENDGAME E1b: the elective runtime (candidate, code only)

Owner, via the lead: "Yeah, let's go to the next portion that you think." Ticket E1b of
`docs/design/endgame-side-quests-2026-12.md` (§4.3, §9, §10, wave A2). Branch `m8-endgame-electives` from the session
branch (6b3f686); not merged, not pushed. Code and an empty-but-valid `content/electives.json` only: no shipped
elective exists until B2, so nothing a player sees changes. Choices and every file touched outside the ticket's list:
DECISIONS 2026-12-24 (M8-ENDGAME E1b); U2's commands and selectors and B2's schema in the plan's §9 "as built (E1b)".

- **What is real:** `src/domain/electives.ts`. `StartElective` (tier 1-5, option, conditions; docked at its board or
  Dock Nine) resets only the elective's own pieces and flags and arms it; `AbandonElective` ends it anywhere; a tow ends
  it as defeated; the last stage pays the tier's credits × pay permille × kept condition bonuses × first clear (once
  per tier) × the ending's share, plus goods. Stages are judged by the mission machinery (split out of `missions.ts`
  into `countStage`, `judgeStage`, `completeStage`) against the run's own progress, with haul targets × the tier.
  Tier scaling touches only the run's own hostiles (its encounters and their escorts, its convoy ambushes, defence
  waves, run interceptors, and raids in its sectors): tougher hulls, harder hits, extra escorts and raiders.
  Conditions: fixed loadout (`fit-locked`), escort-only (`guns-locked`, its wing joins in its sectors), pacifist and
  low-cost (break once, drop the bonus), max threat (tier 5). The loader refuses an elective that could touch the
  story (a story piece, a flag outside its namespace, a paying effect, an unlisted piece).
- **Verified:** `tsc`, `eslint .`, `validate:repo`, `validate:content` and `npm run build` pass. New tests
  `tests/unit/electives.test.ts` (29) and `electives-content.test.ts` (7) pass: start, abandon, defeat and complete on
  test electives of each kind (battle, haul, convoy, defence, run), scaling only on the run's hostiles (a story
  encounter in the same sector unscaled; a tier 5 hostile takes less from the same fire), each condition kept and
  broken, the reset keeping every story flag of the finale fixture, first clear once per tier, replayed ids, a save
  mid-run round-trip and resume, the same seed and commands giving the same state, no change with no run, the quote
  equal to the pay. `npm run check` ran on a machine at load 20-28 on 4 cores (other sessions): 44 of 2,674 tests
  failed, 42 by timeout and 2 because the run read files mid-edit (both pass now). Every failing file was rerun alone:
  all pass except one timeout each in `hangar`, `ship-life`, `magitech-r2` and `chapter2` (timeouts only; `hangar`'s
  test passes alone by name and runs as fast as on the base commit, 3.4-3.6 s against 3.1-3.5 s, measured side by side).
- **Not verified:** nothing is played or seen: there is no board or run HUD until U2 and no elective until B2; the
  tier numbers are the plan's drafts, not balanced against the harness's recommended fits.
## 2026-12-24 — M8-ENDGAME U1: the endgame's Journal, Fleet, Pilot and Codex screens and the ship exhibition (candidate)

Owner, via the lead: "Yeah, let's go to the next portion that you think." Ticket U1 M8-ENDGAME-UI-JOURNAL of
`docs/design/endgame-side-quests-2026-12.md` (§2, §4.4, §4.5, §9, §10). Branch `m8-endgame-ui-journal` from the session
branch (6b3f686); not merged, not pushed. UI and read-only views only: no domain rule, content file or save change.

- **Built:** Journal > Missions gains **Leads** (side jobs waiting on their lead stage: three shown, earliest chapter
  first, "Show all leads (n)"; never pinned by themselves). Journal > **Charter** (shown once `charter.endgame` is set):
  the five mastery goals with true numbers per part, a meter, done marks and their rewards; legacy plans; elective
  records. Journal > Story gains **The homecoming** with Watch again. The **ship exhibition** ("Dock Nine's board": every
  owned ship at one scale, its livery named) opens once, on `mission.ch8.homecoming`'s completion, and pauses the game.
  The Pilot card shows the **title** and has title and decal pickers (locked ones say why; picking sends `SetTitle` or
  `SetDecal`). Fleet > **Specialists** (who works for you, their effects in numbers, how many are still to earn). Codex >
  Ships: owned hulls stay listed after a sale, duplicates grouped (×N), first source and liveries worn. Mastery toasts
  (part, goal, the one-off summary). Views in `src/application/charter-views.ts`, pages in `src/ui/charter.ts` and
  `src/ui/exhibition.ts`.
- **Empty today:** the shipped mastery, specialists and cosmetics files are empty (B2, A1) and no side job is wired (B1,
  C1), so the shipped game shows the Charter's three "nothing yet" notes and no Leads block. The filled screens were
  checked with test content (`tests/unit/charter-test-content.ts`) served to the browser.
- **Verified:** `tests/unit/charter-views.test.ts` (17: views from fixture states, Leads cap and order, a state hash
  unchanged by every view, the exhibition opening on Homecoming's completion only, a source scan that the UI sends only
  `SetTitle`/`SetDecal`); `tools/qa/m8-endgame-ui-journal-capture.ts` at 844x390 (touch, 3x) and 1280x720: all checks
  pass (52 checks), no page errors; all 28 pictures looked at (`docs/testing/evidence/m8-endgame-ui-journal/`). Typecheck, lint and
  `validate:content` clean; `npm run build` passes; `npm run check`: every step passes; in the full test run 59 tests timed
  out under machine load (no assertion failed), and all 32 of those files pass when run alone (DECISIONS "M8-ENDGAME U1").
- **Not verified:** real devices; the real Homecoming (B1), real mastery and cosmetics content (B2, A1); liveries and
  decals are named in text, not drawn (A1). Labels the passes did not give are candidate (listed in DECISIONS).

## 2026-12-24 — M8-SIDE-EARLY-1 (C1): six side quests, Anchor to the Drift, wired and voiced (candidate)

Owner, via the lead: "Yeah, let's go to the next portion that you think." Ticket C1 of
`docs/design/endgame-side-quests-2026-12.md` (§3.1 to §3.6, wave C). Branch `m8-side-early-1` from the session branch
(593addf); not merged, not pushed. Words verbatim from W2a's `narrative/passes/2026-12-24-side-quests-1-words.md`.

- **What exists now:** Last Shift (1.4), Tiny Fortune (1.5), A Better Beam (2.4), Debt of Steel (2.5), A Name on the
  Hull (3.4) and A Quiet Crossing (3.5), offered as Leads in the Journal from their chapter, on every route: logs to
  the Union or coordinates to Brrk; a survey trail to a ferrite cluster; the cool vent or the great vent; wire made at
  your claim or bought at Dock Nine; the sister ship found in the Armada or the 9,000 Cr fees (the Mule parked at the
  Freeport); smuggled through four Helix corvettes or the 3,000 Cr duty. Rewards: three modules (Cargo rack Mk II,
  Foundry beam, Quiet drive), two specialists, a livery, a refinery build grant, Ivo's thanks, two notices. Eight
  dialogues, 89 voice clips (local Kokoro), two quest goods with icons, copper wire at Dock Nine and the Foundry
  Exchange, bell crates sellable at Crown Watch. Old saves gain the leads on load; nothing moved a rock.
- **Choices (DECISIONS 2026-12-24, M8-ENDGAME C1):** placements and the direction words checked against the map; the
  run's waypoints (the start ring for "Drift Lane mouth", no "Pylon gap"); a non-patrol copy of the Helix corvette for
  the run; Varga's idle line after a smuggle; the refinery as a build grant; the Mule on Sorrel's buy choices; the
  livery colours a placeholder for A1; hand-typed icons.
- **Verified:** `npm run check` (validate:repo, typecheck, lint, validate:content, art:compile, 211 test files, 2,661 tests) and
  `npm run build` pass; `node tools/voice/lines.ts --check` and `node tools/voice/pip-lines.ts --check` up to date.
  `tests/integration/side-quests-early-1.test.ts` (16 tests) plays every route by commands from the chapter 1 and
  chapter 6 saves, checks old saves gain the leads unpinned, and that no rock moved in the five sectors touched.
  Whisper heard all 89 clips: six first takes re-seeded, final raw word error mean 12.5%, median 12.5%, none over 30%,
  longest clip 22.78 s (`audio/provenance/voice.m5-voice-03.md`). `node tools/qa/m8-side-early-1-capture.ts`: all
  checks pass, 10 pictures at phone and PC sizes in `docs/testing/evidence/m8-side-early-1/`, each looked at (leads in
  the Journal, the lifepod, Mara's two endings, Brrk's fortune, the great vent, Tikk's verdict and debt, Sorrel's
  locked sister choice, the run with a corvette on it, Varga's duty). Sixteen older test files and two test helpers were
  updated for the new content, each kept to its purpose (DECISIONS).
- **Not verified:** nobody has played the quests through in the browser or listened to the clips (Whisper only);
  the captures are staged from commands. The two new icons were looked at on a sheet at 1x and 4x, not in the game.
  Owner review of the clips, icons and choices pending; all of it candidate.
## 2026-12-24 — M8-ENDGAME C2 (M8-SIDE-EARLY-2): side quests 4.4 to 6.6 playable on every route, voiced (candidate)

Owner, via the lead: "Yeah, let's go to the next portion that you think." Ticket C2 of
`docs/design/endgame-side-quests-2026-12.md` (§3.7 to §3.12). Branch `m8-side-early-2` from the session branch
(593addf); not merged, not pushed. Words verbatim from W2b (`narrative/passes/2026-12-24-side-quests-2-words.md`).

- **What exists now:** The Empty Convoy (4.4: the ledger route by a Helix Gate purchase and Pell's stamp, or the chase
  after Clean Receipt's crew), One Rock, Two Flags (4.5: measure the third filing, then mediate or stake), Cold Storage
  (5.4: a ten-minute expedition clock in the Tail Field, three pods brought in on time or Auntie's late page; never
  fails), The Long Tail (5.5: three fragments deep scanned, sung in at the Watch), Song of the Nursery (6.5: read three
  shardlings and the new spore ray and find the reef with no kill; a kill starts the count over with a toast) and The
  Collector's Eye (6.6: three specimen cases by the toppled pylon or Farwatch Lab's shelf; the Collector's eye charts
  ruins out to 1,200). Each opens as a Lead once its chapter's mission is done (all six on the chapter 6 save). Eight
  dialogues, 82 voice clips (local Kokoro, cast voices, longest 20.3 s; Whisper base.en word error, numbers matched, median 10.5%, mean 12.6%, after re-seeding the ten worst), six
  givers and ten landmarks placed with no rock moved. Choices and deviations in DECISIONS 2026-12-24 (M8-ENDGAME C2).
- **Verified:** `tests/integration/side-quests-early-2.test.ts` (22 tests) plays every route by commands from the v37
  save, including the no-combat ones, Cold Storage late, the Nursery reset and a re-ask that re-arms nothing, and checks
  every C2 sector's rocks against the content without C2's places. `npm run check` on this branch: 2,663 of 2,665
  tests pass; the chapter 5 wager test timed out under load and passes alone; `menu-views` "every resource has its goods
  icon" needs A1's icons for winter stock and relic specimens, which are on the session branch, not this branch's base.
  A trial merge of the session branch (86617de, not kept) passed that test; it also needs U1's two Leads pins in
  `tests/unit/charter-views.test.ts` moved to C2's six shipped leads (DECISIONS). `npm run build` passes. Chapters 4,
  5 and 6, the v29 and v37 save checks and the stage-rule pins were updated to the leads C2 adds. Focused captures
  `docs/testing/evidence/m8-side-early-2/{phone-844x390,pc-1280x720}/` (`node tools/qa/m8-side-early-2-capture.ts`),
  each looked at: Pell's offer, the hauler Paid in Full beside the ship, the buyers' skiff engaged behind the Toll
  Scree (it shows as a stock "Scavenger swarm skiff"; Clean Receipt is named only in the words), Zekk's count with
  MEDIATE and STAKE, the Winter Stock clock line "0/3 brought in · 0:04 out" with a pod targeted, Auntie's late page,
  The Cold Bit targeted, the new spore ray on the grazing floor (roused inside its guard: spores burning, scanner
  fouled, which is why the reads are taken from 650 out), a specimen case, and Prism with GIVE.
- **Not verified:** nobody has played these quests in the browser by hand or listened to the clips; no chapter 4 or 5
  save exists, so the leads are tested only on the chapter 6 and finale saves; the StageReset toast is checked in the
  rules, not captured; U2 (board UI) owns the Market history screen that 4.4's reward flag unlocks.

## 2026-12-24 — M8-SIDE-WORDS-1 (W2a): the words for six side quests, Anchor to the Drift (candidate, not wired)

Owner, via the lead: "Yeah, let's go to the next portion that you think." Ticket W2a of
`docs/design/endgame-side-quests-2026-12.md` (§3.1 to §3.6, wave A). Branch `m8-side-words-1` from the session branch
(aa28f60). Writing only: no code, content, voice or save change. Words: `narrative/passes/2026-12-24-side-quests-1-words.md`.

- **What the words are:** every line for Last Shift (Mara, a Dock Nine miner missing on her last shift), Tiny Fortune
  (Brrk's fortunes desk and the translator), A Better Beam and Debt of Steel (Tikk), A Name on the Hull (Sorrel's
  freighter with three names) and A Quiet Crossing (Vess and Varga): 8 dialogues (one an Ivo transmission), 56 nodes,
  89 pages and 89 voice ids, 97 choices; all mission, stage, objective, route and reward texts; landmark, item, module,
  specialist, livery and run words; the two notices plan §5.3 lists. 46 jokes listed and kept.
- **Departures (DECISIONS 2026-12-24, M8-SIDE-WORDS-1):** Debt of Steel uses 24 copper wire, because circuits cannot be
  made or bought in chapter 2; A Quiet Crossing delivers at Crown Watch, because smuggling past Helix to sell at the
  Helix customs post contradicts itself; seven new per-quest dialogue flags. PROPOSED canon in `CANON_LEDGER.md` §7.
- **Verified:** a one-off script (outside the repository) ran every line through the game's own text lint and word
  count and checked pages against voice ids, speakers and expressions against `content/portraits.json`, links, loader
  limits, HUD short rules, dashes and the spoiler test's term list: no failures; a planted negative copy failed on every
  fault. `npm run -s validate:repo` passes. Not run: `npm run check` and `npm run build` (words only, no file the build
  or tests read changed; this worktree has no `node_modules`, and the disk had no room to install them).
- **Not verified:** nothing is wired, rendered or seen in the game; fit in the real box waits for C1. Owner review of the
  lines and the departures pending.
## 2026-12-24 — M8-SIDE-WORDS-2 (W2b): words for side quests 4.4 to 6.6 (candidate, words only)

Owner, via the lead: "Yeah, let's go to the next portion that you think." Ticket W2b of
`docs/design/endgame-side-quests-2026-12.md` (§3.7 to §3.12). Branch `m8-side-words-2` from the session branch
(aa28f60); not merged, not pushed. Words only: no code, no content JSON, no voice render, no save change.

- **What exists now:** `narrative/passes/2026-12-24-side-quests-2-words.md`, every text slot for The Empty Convoy (4.4),
  One Rock, Two Flags (4.5), Cold Storage (5.4), The Long Tail (5.5), Song of the Nursery (6.5) and The Collector's Eye
  (6.6): 8 dialogues (six givers, Rook's transmission, Auntie Ool's in-time thanks), 51 nodes, 82 pages and 82 voice
  ids; mission titles, summaries, stages, objectives and routes with HUD shorts, reward texts, contact labels, ten
  landmark names and descriptions, two resource names, the relic scanner's name and description, the expedition's
  texts and a proposed stage-reset toast. Ambience: none (plan §5.3 lists none for these quests). Six PROPOSED rows in
  `docs/design/living-world/CANON_LEDGER.md` §5. Choices in DECISIONS 2026-12-24 (M8-SIDE-WORDS-2).
- **For the wiring ticket (C2):** the ledger route of 4.4 needs Helix's permit, which most players get only from 4.3's
  rewards; the Nursery has no spore ray today (6.5 scans one); placements follow the direction words; guards against
  flags set before acceptance. All in the pass's "For C2" list.
- **Verified:** a one-off script (outside the repository) ran every node through the game's own `lintNarrativeText`
  and `wordCount`, and checked voice ids, speakers and expressions against `content/portraits.json`, links, loader and
  HUD limits, and the spoiler term list on all 312 player strings: no failure; a negative run with six planted faults
  caught all. `npm run -s validate:repo` passes.
- **Not verified:** `npm run check` and `npm run build` not run (no code or content changed; no `node_modules` in this
  worktree). Nothing is wired, so nothing was seen on screen. Every line is candidate until the owner reads it. This
  worktree uses a sparse checkout without `audio/` and the evidence images, because the disk was full when the branch
  was made; no file was removed from the branch.
## 2026-12-24 — W1 M8-ENDGAME-WORDS: the words for the four late side quests and the endgame (candidate, to the owner; nothing wired)

Owner, via the lead: "Yeah, let's go to the next portion that you think." Branch `m8-endgame-words` from the session branch (aa28f60). Writing only: no code, content JSON or voice render. Pass: `narrative/passes/2026-12-24-endgame-late-words.md`. Choices in DECISIONS 2026-12-24 (W1).

- **Late quests:** every line for Broken Oath (7.4), Fleet of One (7.5), Ghost in the Gate (8.4) and Homecoming (8.5): 22 dialogues and transmissions (seven party guests among them), 101 nodes, 121 pages, one voice id a page; mission, stage, objective, route, reward and requirement texts; the Fair Share, the two Vigil tows, the ring-echo vault, contact names; ending lines; the radio montage and the late places' ambience (18 entries).
- **Ghost in the Gate** tells the Broken Gate's last cycle (owner question 2, suggested answer): the keeper held the gate open past tolerance for one late ship; the ship did not come; the gate failed while holding. Nothing about the keeper, the ship's origin, dates, Earth or why only one settlement lived. New PROPOSED row in `docs/design/living-world/CANON_LEDGER.md` §3.
- **Endgame:** the Archive's five restores (and an "all restored" node), PIP's six news lines, ten electives' names, summaries, board lines and stage texts, elective pieces, tiers, conditions, refusals, mastery names and progress lines, titles, decals, monuments, eight specialists (two as suggestions to W2a), liveries, legacy module and plan copy, two contract templates, Charter, exhibition and Leads labels.
- **New ids proposed for the lead:** `contact.mara-party` and `dialogue.mara.homecoming-party` (the toast by ending), `dialogue.dory.broken-oath-home` (Dory's ending line), flags `legacy.restore-1` to `-5`, one extra Forge Graveyard radio line; Kade suggested at the party always.
- **Open for B1:** the Charter Ring market has no coolant today, which 7.4's ledger route sells there; the `hollow` stage visits the Hollow-17 habitat while clue M1 happened at the first claim (PIP's line is worded for both).
- **Verified:** a one-off check over the pass (portraits, voice ids, box limits, no em dashes, `[[ ]]` balanced, pages of 50 words or fewer, the spoiler term list at each gate): failures none; a planted copy (em dash, "Earth", open `[[`, long page, long title) failed on all five. `npm run -s validate:repo` passes. Not run: `npm run check` and `npm run build` (words-only change; this worktree has no `node_modules`). Not seen on screen or heard: nothing is wired yet.
## 2026-12-24 — M8-ENDGAME E1a: endgame state and save schema 39 (candidate)

Ticket E1a of `docs/design/endgame-side-quests-2026-12.md`. Branch `m8-endgame-state` from the session branch (aa28f60); not merged, not pushed. Code, save schema and empty content files only: nothing a player sees changes yet, and the shipped content uses none of it. Choices and every file touched outside the ticket's list: DECISIONS 2026-12-24 (M8-ENDGAME E1a); "as built" note under the plan's §9 code contracts.

- **Save schema 39:** `legacy` (turnover, the throughput minute and streak, each hull ever owned and how it came), `electives` (the run and the record; E1b fills them), the pilot's `title` and `decal`, `livery` on the flown and every parked ship, `profit` on fleet jobs, yard jobs of kind `module`. Migration v38 → v39 fills them as §8.3; new fixture `tests/fixtures/save-v38-finale-done-at-dock-nine.json` (the whole-story licence route, written by `tools/qa/fixture-finale-done-v38.ts` on the schema 38 build; two runs gave identical bytes).
- **New domain modules:** `src/domain/mastery.ts` (the record and the five goals' parts, latching, one summary after the charter; called after every command and world tick), `src/domain/specialists.ts` (standing discounts read at nine sites, the quote always the charge), `src/domain/cosmetics.ts` (liveries, titles, decals, monuments).
- **Commands:** `QueueModule` (module plans at a claim's yard; the module joins the locker), `SetLivery`, `SetTitle`, `SetDecal`.
- **Rule changes (§8.2):** lead stages (loader rules; never pinned by themselves), pacifist stages (`StageReset`), `giveHull.conditionPermille`, landmark `showWith`/`hideWith`, `HullManufactured.voucher`, contract `volume`, module `powerBonus`, `FleetJob.profit`, `electiveRewardPermille`.
- **Content:** `content/mastery.json`, `content/specialists.json`, `content/cosmetics.json`, empty and valid, with loader schemas.
- **Verified:** new tests `save-migration-v39` (6), `mastery` (14), `specialists` (11), `module-yard` (6), `cosmetics` (6), `stage-rules` (11). `npm run check`: repo, types, lint, content and art clean; tests 208 of 209 files (2,636 of 2,638) passed, the two failures being `ship-life.test.ts` timing out at 5 s under load (known flaky; the file passes alone). `npm run build` passes.
- **Not verified:** no browser capture (nothing visible changed); Homecoming's lead on load waits for B1's mission.
## 2026-12-24 — M8-ENDGAME A1: liveries, decals, home monuments, quest icons and party lights (candidate)

Ticket A1 of `docs/design/endgame-side-quests-2026-12.md`, art and render only. Branch `m8-endgame-art` from the session branch (aa28f60); not merged, not pushed, no Play build. No `src/domain` change; save schema stays 38. All art is code- or recipe-built by `npm run art:compile` (no PixelLab); all of it is candidate. Choices in DECISIONS 2026-12-24 (M8-ENDGAME A1); what other tickets rely on is in the plan's §9 "A1 as built".

- **Liveries (3 plus standard):** founder (pale and gold), ragline (rust and gunmetal), registry (sea-green and pale), as ramp swaps the renderer applies to the flown ship's look and its ship-life parts, with the light data moved along so the star lights them properly. Outlines, glass, lamps, engines and magic are never repainted. The standard livery with no decal is the look itself.
- **Decals (5, each in 9, 7 and 5 px cuts):** industrial cog, collector gem, fleet ensign, explorer compass star, commerce bell. A seat per hull for all 34 hulls (`art/recipes/decals/seats.json`, computed by `node tools/art/decal-seats.ts`): on flat plating, off kit anchors, lamps, gems and glow, the same on every module variant. The decal turns, poses and takes the light with the hull.
- **Home monuments (6):** industrial crucible tower, collector plinth, fleet mast and ensign, explorer chart beacon, commerce bell, founder's trophy; on an arc below the home rock, the Collector on a pad east of it carrying your rarest owned hull at 1x. Each shows once its unlock flag is set.
- **Quest icons (4):** miner pod, bell crate, winter stock, relic specimen.
- **Party lights:** while Homecoming's party is on, Dock Nine's lamps, every other guide-chase lamp and a garland along the bays' lip burn in six festive colours; held lit under Reduce motion.
- **Waits on others:** nothing is choosable in game until E1a (state and commands) and B2 (`content/cosmetics.json`) land; until then the renderer reads missing fields as "standard, no decal" and uses its own default tables. Captures use a render-only QA preview (`?e2e=1&livery=&decal=`).
- **Verified:** typecheck, lint, `npm run -s validate:content`, `art:compile` (hashes promoted; only atlas page 1 changed, page 0 is byte-identical), `node tools/art/decal-seats.ts --check`, `tests/unit/endgame-art.test.ts` (12 tests: livery coverage and palette for every hull, variant and ship-life frame; every livery changes every hull; seats inside the mask and off kits for all 34; style gate, page and provenance for every new sprite; monuments clear of the rock and each other; party lights; render-only state hash). `npm run art:review` sheet `art/review/endgame-candidates.png` looked at at 1x, 2x and 4x. Full `npm run check`: repo, types, lint, content and art pass; tests 2594 of 2596 on the last run, the two failures 5 s timeouts on a loaded machine (`chapter2.test.ts`, `hangar.test.ts`) that pass alone; the run before also had `magitech-r5-world.test.ts` fail for real (monuments need the R5 World humstone layer; fixed, each plinth now has a pair). `npm run build` passes.
- **Evidence:** `tools/qa/m8-endgame-art-capture.ts` (not `qa:capture`) to `docs/testing/evidence/m8-endgame-art/` at 844x390 touch and 1280x720: a Kestrel standard, Ragline with the fleet decal and registry with the explorer decal, a Specter in founder with the industrial decal, the monuments below the home rock, the Collector carrying a Specter, Dock Nine with and without the party; each with a crop round the subject. Every picture looked at.
- **Not verified:** no one has picked a livery or decal through the game's own commands (they do not exist yet); no device run; the party lights are small at 1x (subtle by design, owner to judge); the explorer decal on the registry livery is teal on sea-green and reads faintly.

## 2026-12-24 — M8-ENDGAME-PLAN: the build plan for the side quests and the endgame (paper only)

Owner, via the lead: "Yeah, let's go to the next portion that you think." Branch `m8-endgame-plan` from the session branch (120361d). Paper only: no game code, content, art or save change (the save schema stays 38). Plan: `docs/design/endgame-side-quests-2026-12.md`. Decisions E1 to E16 in DECISIONS 2026-12-24.

- **Side quests:** all sixteen of the masterplan's, one or two per system, offered as Leads in the Journal and never pinned by themselves. The four late ones at full depth: Broken Oath (settle a Red Wake crew's seizure of Dory's hauler by Kade's ledger or by capture), Fleet of One (tow and restore the Iron Vigil, the Titan on the old gun range), Ghost in the Gate (rebuild the Broken Gate's last log; legacy core plan) and Homecoming (Hollow-17, a showcase, the party at Dock Nine with guests who remember your choices, the radio montage and the ship exhibition). The twelve earlier ones at card depth. No new speakers.
- **Endgame on `charter.endgame`:** eight elective events a save (tiers 1-5 picked before entry, challenge conditions for extra pay, one elective per ending); six legacy blueprints built as often as you like at your yard; the five mastery goals on a Journal > Charter page, paying titles, decals, standing discounts and home monuments, never combat power. Nothing is locked or missable.
- **Tickets:** wave A E1a (save schema 39), W1/W2a/W2b (words), A1 (code-drawn art); A2 E1b (electives), U1/U2 (UI); B B1 (late quests), B2 (endgame content); C C1/C2 (earlier quests); D Z1 (integration). One shared id table in §9.
- **Quota:** no PixelLab needed (at most eight optional painted images listed for the owner); about 330 local voice clips.
- **Verified:** every id the paper says already exists was checked against `content/` by script; new ids are marked as new; formats checked by hand against `src/content/load.ts`. `npm run -s validate:repo` passes. Not run: `npm run check` (docs-only change; no test reads these docs, and this worktree has no `node_modules`).
- **Owner:** three questions in the paper's §12; the suggested answers are used meanwhile.
## 2026-12-24 — M8-POLISH-01: the Guardian for a medium hull, Ivo's war chest, clearer chapter 7 and 8 takes, a writing check and the handoff on screen (candidate)

Polish after the chapter 7 and 8 merge. Branch `m8-polish-01` from the session branch (120361d); not merged, not pushed, no Play build. Save schema stays 38 (content and tools only). Choices in DECISIONS 2026-12-24 (M8-POLISH-01).

- **The Heart Guardian (8.2) retuned for a medium hull.** Before, the chapter six Jackal never left the first phase in 16 minutes, by either route; the fight was tuned for a Specter. Content only (`content/enemies.json`): hull 18,000 → 10,000, shield 1,000 → 800, arc lance 3/4/6 → 2/3/5 dps per phase, agitation 600 → 300 per emitter, the ward's wall 400 for 15 s at 20% → 250 for 20 s at 30%, one sentry escort instead of two, vanes 1,400 → 1,000, emitters 6,200 → 3,600. Measured in the real Heart Chamber (core heat, three arcs, the real post) by the new `tests/integration/guardian-balance.test.ts` (minutes to win; hunt / calm):
  - the save's own Jackal with its spare ion cannon on the main mount: fails / fails → 7.6 (one retreat) / 6.3; the Helix Tern: fails / 12.0 → 5.3 / 6.0; the Wasp hunt: fails → 6.7;
  - the Specter: 6.5 / 7.3 → 3.3 / 4.9; the Mothership: 5.8 / 5.8 → 3.3 / 4.2;
  - the Vela Needle wins neither inside 9 minutes (driven off again and again), so it stays a fight.
  - A careless pilot who sits in the core's heat still loses the Jackal's hunt (the heat, 4 per second within 260, is unchanged). `whole-story.test.ts` now flies the save's Jackal to the calm instead of buying a Helix Bastion.
- **Ivo's war chest (7.1, Union pledge).** His page sent the player to Crown Watch for 40 alloy plates; Crown Watch stocks 20. The words now say to buy them at the Charter Ring (stock 60) and why the chest goes to Crown Watch; the stock is unchanged, so no buy-and-sell at one counter. Clip re-rendered (15.3 s).
- **Clearer takes:** the 18 chapter 7 and 8 clips Whisper heard worst (three of them looping) re-rendered with local Kokoro on new seeds (`cast.json` `reseed`), words unchanged. Number-matched word error, median 31.0% → 14.6%; the loops gone (Leviathan shares 272% → 14%, Sorrel's "pledged elsewhere" 343% → 17%, Vess's wreck names 168% → 5%). Raw mean 72.6% → 19.4%. Zekk's `filed` was tried too and kept its old take (no seed was better). Table in `audio/provenance/voice.m5-voice-03.md`.
- **Writing check** (`narrative/passes/2026-12-24-polish-01-words.md`, narrative-writing skill, candidate): Gatewatch's Tie-ups 2 to 4 shared Tie-up 1's line word for word; each now says which rope it is, from the west, with its own wrong proverb from Ool (the lantern joke stays on Tie-up 1); the Charter Ring's war-supply brief, the relic brief, the checkpoint's PIP line (re-rendered, 8.8 s), the Heart arcs' description (three seconds' warning, two fixed gaps), the command center's name and locked text, and the chapter 8 shipyard and Meridian One texts now say which chapter's reward they are. No canon moved.
- **On screen, after the merge:** `tools/qa/m8-campaign-ch8-capture.ts` now checks the 7.3 → 8.1 handoff in the game rules (the debrief sets `siege.debrief` and opens the coordinates page, 7.3 completes, `unlock.terminus` is given, 8.1 starts, Auntie Ool's call is queued) and shoots it, and flies the Jackal at the retuned Guardian for four simulated minutes (phase 1, hull 5,654). 21 shots at phone 844x390 (touch) and pc 1280x720 in `docs/testing/evidence/m8-polish-01/`, every one looked at: Zekk's Terminus page, the HUD saying "Dock at Gatewatch" with two calls waiting, PIP's "The Siege Line: logged", Ool's Gatewatch call, the chapter 8 shots as before, the Jackal at the Guardian with two limbs broken and the wall down. ALL PASS, no page errors.
- **Verified:** typecheck, lint, `npm run validate:content`, `node tools/voice/pip-lines.ts --check` (237), `lines.ts --check`, `finale-lines.ts --check` (24) and `render.ts --list-stale` (empty); voice, cast, PIP, finale and narrative tests 63 of 63; chapter8, m8-engine-rules, red-meridian-world, terminus-world 61 of 61; full `npm run check` and `npm run build` (results below).
- **Not verified:** nobody has listened to the 20 new clips or played the Guardian by hand; no real phone; the handoff is shown from saved states one step apart, not as one live run through the toast; the capture's pilot is a simple script. The owner has not read the changed words. Noted, not changed: the Den stocks 30 plates, under the Red Wake chest's 40. Why Mara's two takes sound alike on every new seed but unlike the T6b take is not known.

## 2026-12-23 — M8-CAMPAIGN merge: chapters 7 and 8 together, the whole story end to end (candidate)

The merge of `m8-campaign-ch8` (T6b) into the session branch, which already held T6a. Both halves are kept in full; every shared list keeps chapter 7's block, then chapter 8's; counts in tests are the true merged values. Choices in DECISIONS 2026-12-23 (M8-CAMPAIGN merge); the plan's §5.1 has "What the T6a and T6b merge did". Not pushed, no Play build; save schema stays 38.

- **Wired at the merge (T6b's C1, C2, C21):** 8.1 now needs 7.3 (`mission.ch7.siege-line`) and the Terminus lane; 8.3's council objective points at Zekk; Zekk's `hear` and `again` choices send the council conversation (`again` repeatable; the loader's rule for repeatable choices now allows a transmission). The spoiler test uses one reveal-point table (M7 at 7.5, M8 `heart.provenance` at 8.5) with the Earth and ancestry terms on M8 and `pipnews.heart-record` at 8.5. The five held Charter Ring and Den ambient lines are in once each. `tests/integration/campaign-helpers.ts` holds the end-to-end drivers of chapters 7 and 8; the chapter 8 capture tool starts from chapter 7 done.
- **Whole story test:** `tests/integration/whole-story.test.ts` plays the v37 chapter six save (schema 38 on load) through 7.1, 7.2, 7.3, 8.1, 8.2 and 8.3 to the licence and home to the finale by commands and fixed ticks, then the open Reach from the same decision: every mission's pay arrives when it completes, invariants hold, the save round-trips at four points. About 4 s alone. Route: the charter route through chapter 7 without a shot; a Helix Bastion bought at the Charter Ring for the Guardian (the save's Jackal cannot calm it, see DECISIONS); the relay rented; the Guardian calmed; the council heard.
- **Verified:** typecheck, lint and `npm run validate:content` clean; `node tools/voice/pip-lines.ts --check` up to date (237); every merged JSON list equals both sides' items with no duplicate id. Full `npm run check` passed (repo, types, lint, content, art, 203 test files, 2584 tests; the first run found `red-meridian-world`'s "no rock moved" test loading content without chapter 7, fixed, then the whole check rerun clean, no timeouts). `npm run build` passed (the bundle-size warning as before).
- **Play v83 and itch:** Play page updated from the merged tree (the bundle, chapter 7 and 8 voice packs, Red Meridian and Terminus backgrounds, the talk frames). The talk frames took the page past its 511-file limit (665), so on the Play page only, all 261 portrait PNGs now travel in one packed file and a small page shim hands them to the game's images as blob URLs, like the voice and sound packs; the game build is unchanged. 404 files. Smoke-tested in headless Chromium: no console errors, no failed requests, packed portraits load through `img.src`, `setAttribute` and `fetch`. itch: `0.27.0-play83` pushed to the `html` channel.
- **Not verified:** no browser capture after the merge (`npm run qa:capture` and the chapter 8 capture tool not run); nobody has played chapter 7 into chapter 8 in the browser. For the balance pass: a medium hull reaching 8.2 cannot calm the Guardian in 16 minutes.

## 2026-12-23 — M8-CAMPAIGN-CH7 (T6a): chapter 7, the war of claims, playable with every route and voiced (candidate)

Owner, 2026-12-23: "keep going, finish it" (ticket T6a of `docs/design/campaign-ch7-8-2026-12.md`). Branch `m8-campaign-ch7` from the session branch (958505d); not merged, not pushed, no Play build. Save schema stays 38 (no new state field). Where it differs from the plan's §5.1, and the smaller choices: DECISIONS 2026-12-23 (M8-CAMPAIGN-CH7).

- **What the player gets:** after 6.3, Zekk calls from the Charter Ring and 7.1 starts.
  - **7.1 The vote of captains** (`mission.ch7.vote-of-captains`): hear the vote, meet the four sides (Ivo for the Union, Rook for Helix, Kade for the Red Wake, Sorrel for the charter), pledge to one, file it with Zekk, land the war chest at that side's port.
  - **7.2 The shipwright's promise** (`mission.ch7.shipwrights-promise`): pick a capital (Forge Ark, Leviathan, Mothership, or the Worldbreaker through the derelict), and get it by building it with the voucher, buying the 30 sections, buying Brrk's 12 shares, or restoring a wreck from the Forge Graveyard. Then give any ship a fleet order.
  - **7.3 The siege line** (`mission.ch7.siege-line`): call your side's wing; take the relay (strike it or sabotage it by routing vault power); get Lantern Row's people out (evacuate or escort Dory's convoy); then the standoff. Win against your side's enemy flagship (the Aegis or the Siege Ark), or, on the charter route, end it with no shot at all: 6 power cores for Lantern Row and the relay's log filed with Varga. Completion is exactly §5.1's: 30,000 credits, `unlock.terminus`, `unlock.late-manufacturers`, PIP's `dialogue.pip.chapter-seven`.
  - Seventeen dialogues and transmissions, word for word from `narrative/passes/2026-12-23-campaign-ch7-8-words.md`; four wings that rejoin from the same contact if lost; two contract templates for the Ring's and the Den's boards; random encounters; 41 ambience lines; the command centre gives 6 command points; clue M7 (the relay's log) as a toast, a voiced PIP line and a saved message.
- **Engine changes (small, tested):** a new effect `spendVoucher`; a dialogue node now pays once, on the first choice that has effects (an effectless "not yet" no longer closes it); `repeatable` choices for the musters; one encounter id may be armed with different enemies.
- **Voices:** 135 new clips with the local Kokoro engine (no paid or online service): every page of the 17 dialogues plus PIP's news line. Longest 19.27 s. Whisper heard them with a median word error of 8%; it looped on three (Sorrel's "pledged elsewhere", Brrk's Leviathan shares, Vess's wreck names), and checked in parts the words are there. Provenance in `audio/provenance/voice.m5-voice-03.md`.
- **Verified:**
  - `tests/integration/chapter7.test.ts` (7 tests): an old save starts 7.1; each pledge played end to end with a different capital route and 7.3 route (Union: build a Leviathan, strike, convoy, fight the Aegis; Helix: sections for a Forge Ark, sabotage, evacuate, lose the first fight, get towed, lose the wing by leaving, re-muster from Rook, win; Red Wake: restore the Worldbreaker, mining order, sabotage after a failed array run, convoy, fight; charter: Brrk's shares, evacuate, the truce with no combat event from the vote to the debrief); each flagship falls in 5 to 8 minutes with the wing in; every page voiced in its speaker's cast voice, 30 s at most. `tests/unit/dialogue-payout.test.ts` (8 tests) for the engine changes, with refusals.
  - Browser evidence with `tools/qa/m8-campaign-ch7-capture.ts` at 844x390 (touch) and 1280x720 in `docs/testing/evidence/m8-campaign-ch7/` (every picture looked at): arrival, the vote, a pledge, filing it, Ivo after the pledge, Brrk's shares, the hangar, the relay, clue M7 (toast and Journal > Messages, logged once), the convoy, the standoff with the Aegis and the claim guard, Rook's muster, Varga's truce, Zekk's debrief. 88 checks, all pass, no page errors (`capture-log.txt`).
  - `npm run check`: repo, types, lint, content and art clean; tests 197 of 199 files passed. The two failures: a T1 listing test still said no shipped template needs a flag and no building has command points (now the true values: the two Red Meridian templates, the command centre's 6; passes), and `magitech-r2`'s 60 s timeout under load (passes alone). `npm run build` passed (bundle-size warning as before).
- **Not verified:** nobody has played it or listened to the clips; no real phone; the three looping clips and the Klykk translator lines (Whisper's worst) need a human ear. The two contract briefs and the command centre's text are mine, not the pass's. Five ambience lines wait for chapter 8's flags (T6b). A Leviathan owner parked at the Ring must order another ship to finish 7.2 (the Leviathan has no mining slot and the Ring has no trade margin); recorded for a playtest.

## 2026-12-23 — M8-CAMPAIGN T6b: chapter 8, the three endings and the finale's words (candidate)

Owner, 2026-12-23: "keep going, finish it" (ticket T6 of `docs/design/campaign-ch7-8-2026-12.md`, the chapter 8 half; T6a built chapter 7 alongside). Branch `m8-campaign-ch8` from the session branch (958505d); not merged, not pushed, no Play build. No save change (schema 38). Choices in DECISIONS 2026-12-23 (M8-CAMPAIGN T6b), C1-C21.

- **Missions:** 8.1 The Broken Gate (dock at Gatewatch, scan three masts and relight the beacons with Rill, the Archive's register with Archivist-7, the relay's parts, then build a gate relay on a claim or rent the Choir's for 12,000 Cr, then fly into the ring; 25,000 Cr and the exotic cutter); 8.2 The Heart Chamber (power three consoles in glyph order, which wakes the Guardian; hunt it, four limbs, or calm it, emitters and nodules; carry two phase matrices to the core; the Heart's record, the reveal; 35,000 Cr); 8.3 The Future of the Reach (the council, the decision at the Heart, home to Dock Nine; 20,000 Cr, the Worldbreaker and Meridian One plans, `charter.endgame`, three claim slots, whichever ending). Words from the pass, word for word; 17 conversations; the contacts, Gatewatch's board and berth hails.
- **Endings:** open, licence, seal; one `ending.*` flag each, set once; nothing in the Reach closes and the Heart stays reachable; the modifiers come from `src/domain/endings.ts` (prices, contract pay, encounter weights, raids, the Heart's arcs quiet with the seal, the Coalition checkpoint with the licence, two seal-only contracts). The finale reads `endingOf`; its words (PIP's line, three sentences, Mara's ten-slot retrospective) are in `content/finale.json`.
- **World:** the relay's travel perk (no lane fuel while one stands), the Heart's three arcs, two random encounters, Gatewatch and Archive ambience with their own sounds, a 12-line epilogue across the Reach after the Heart's record, the five chapter 7 lines T6a held for chapter 8's flags; clues `ARCHIVE_CLUE`, `GUARDIAN_NEWS`, `HEART_CLUE` with PIP's voiced news.
- **Voices:** 119 new clips (Archivist-7 32, PIP 26, Mara 24, Auntie Ool 10, Prism 10, Quill 8, Rill 4, Zekk 2, Ivo 2, Rook 1), rendered here with local Kokoro, no online service; longest 18.1 s; provenance `audio/provenance/voice.m5-voice-03.md`; Whisper transcripts `docs/testing/evidence/m8-campaign-ch8/asr.md` (median word error 5.6%, 36 exact; worst Auntie Ool's Gatewatch meeting and opinions pages, about 47%, which a person should hear). Archivist-7 is cast and auditioned (candidate: the voice card is with the owner).
- **Verified:** `tests/integration/chapter8.test.ts` (every route: rent and build, hunt and calm, defeats in each phase of 8.2 tow to Gatewatch and keep their checkpoint, save round-trips; content), `tests/integration/endings.test.ts` (one flag each, nothing closes, the modifiers, the finale opens on docking with the real words), `tests/unit/finale-voice.test.ts`, the reveal point M8 in `tests/unit/spoiler-gates.test.ts` (fails on a planted Earth line in 8.1). Full `npm run check`: 2,563 of 2,565 pass; the two that failed timed out under load (`chapter5.test.ts` wager, `magitech-r2.test.ts` hull layer) and pass alone (as did `chapter2`, `chapter5` and `ship-life` in the first run). `npm run build` passes. Browser: `docs/testing/evidence/m8-campaign-ch8/` (17 shots per view at 844x390 and 1280x720, 22 checks pass, no page errors, every shot looked at).
- **Not verified:** nobody has listened to the clips or played chapter 8 through in the browser; 8.1 starts from the Silent Vault until the merge swaps in 7.3, and 8.3's council needs Zekk's contact from T6a (DECISIONS C1, C2, C21); the chapter 7 place prefixes in `tests/integration/world-08-life.test.ts` were guessed. Balance: the Guardian fights over the core's heat (C19).
## 2026-12-23 — M8-WORLD merge: Terminus (T3) merged after Red Meridian (T2), and the lane between them (candidate)

The merge of `m8-world-terminus` into the session branch (after `m8-world-red`). Every shared list keeps Red Meridian's block, then Terminus's; counts and lists in tests are the true merged values; the atlas hashes and review sheets were regenerated by the repo's tools. Choices in DECISIONS 2026-12-23 (M8-WORLD merge); the plan's §5.1 has "What the T2 and T3 merge did". Not pushed, no Play build; save schema stays 38.

- **Wired at the merge:** the lane both ways (`gate.siege.terminus-lane` at 6000, -300, fuel 1, sealed until `unlock.terminus`; `gate.broken.meridian-lane` at -5600, -1200, fuel 1); the Siege Line's half is 100 north of the plan's spot so no rock moves. `encounter.random.salvage` covers both systems. Meridian One's extras are now exotic matter 12, a phase matrix and relic cores 3 (6,710 of the 6,854 cap). The dormant-band test uses a made-up unbuilt system.
- **Verified:** typecheck and `npm run validate:content` clean; a structural three-way merge of every shared JSON file matches the resolved files; every sprite hash equals its branch's (only atlas pages repacked); both lane directions fly (locked, then open, a fuel cell each way) and no rock moved in the Siege Line or the Broken Gate (`tests/integration/terminus-world.test.ts`). Full `npm run check` passed (repo, types, lint, content, art, 197 test files, 2542 tests; the first run found the two Nacre route tests the lane changed, fixed, then the whole check rerun clean, no timeouts). `npm run build` passed (the bundle-size warning as before).
- **Not verified:** no browser capture of the lane or the merged sectors (`npm run qa:capture` not run); nobody has played across the lane; the regenerated review sheets were not looked at by a person.
## 2026-12-23 — M8-FINALE-UI (T5): the final scene, built and waiting for its words (candidate)

Owner, 2026-12-23: "keep going, finish it" (ticket T5 of `docs/design/campaign-ch7-8-2026-12.md`, §4.3). Branch `m8-finale-ui` from the session branch (a60475c); not merged, no Play build. No save change (the schema stays 37), no economy, mission or world change. Decisions in DECISIONS 2026-12-23 (M8-FINALE-UI).

- **What it does:** when mission 8.3 (`mission.ch8.future-of-the-reach`) completes, a full-screen scene opens over the game, which waits under it. Three cards, each moving on by itself after 8 s or on Next:
  - the first rock, drawn from its own sprite with the claim beacon and the player's buildings on their sockets, under Dock Nine's sky (the tile layers drift a pixel at a time, the rock bobs), with PIP's line when the words exist;
  - the fleet, the flown ship first, then capitals, then the rest, at their true sizes to each other with names;
  - the numbers from the save (credits, ships and capitals, claims and how many are built on, buildings, missions, places charted, codex entries) and the ending in a sentence when the words exist, with Hear Mara and Back to the Reach (default focus).
  - Hear Mara plays her retrospective one line at a time with her portrait; a line moves on when its clip ends, or after a reading time when no clip plays. Skip is always there (to the numbers, or out of Mara); Escape does the same, then closes.
  - Back to the Reach closes onto the game as it was (docked at Dock Nine). Journal > Story (a tab that appears only after 8.3) has Watch again.
  - Reduce motion: every card a still; the steps and timings are the same.
- **Content:** `content/finale.json`, loaded by `src/content/finale.ts`: PIP's line over the rock, a sentence per ending, Mara's lines (id, slot, `requires`/`unless` flags drawn only from that slot's flags in the plan's table, text, voice exactly `finale.mara-<id>`; first match per slot, in slot order). Shipped empty but valid: T4 writes the words, T6 wires them and renders the clips. Until then the scene shows the rock, the fleet and the numbers, without PIP's line, the ending sentence or Hear Mara.
- **Code:** `src/application/finale.ts` (the selectors `finaleStats(content, state)`, `retrospectiveLines(finale, state)`, `finaleView`, and the pure player), `src/ui/finale.ts` and `finale.css` (the overlay), one hook in `src/ui/hub.ts` (the Story tab), one in `src/app/main.ts` (open on the event, pause under it).
- **Verified:**
  - `tests/unit/finale.test.ts` (18 tests): stats from a fixture state; the retrospective per slot for four flag sets; the loader's refusals; the state hash unchanged through the whole scene on a frozen state; skip; Reduce motion stills; the replay entry only after 8.3.
  - Browser evidence with `tools/qa/m8-finale-ui-capture.ts` at 844x390 (touch, DPR 3) and 1280x720 in `docs/testing/evidence/m8-finale-ui/` (looked at). A stand-in 8.3 and test words were swapped in by the browser only: DOCK beside Dock Nine completed 8.3 and the scene opened from the event; the state JSON was the same before and after every tap inside the scene; Back to the Reach closed it with the clock running again; the Story tab absent before 8.3, present after; nothing animated under Reduce motion; every card inside the screen; no page errors. 64 checks, all pass (`capture-log.txt`).
  - `npm run check` passed in full (188 test files, 2432 tests, no timeouts this run); `npm run build` passed (the bundle-size warning as before).
- **Not verified:** the real 8.3 (T6) and the real words (T4); voice playback (no clips exist, and headless Chromium never unlocked audio); a real phone; human viewing. The ending is read from the `ending.*` flags directly until T1's `endingOf` merges.
## 2026-12-23 — M8-ENGINE (T1): the rules chapters 7 and 8 need, and save schema 38 (code only, no content yet)

Owner, 2026-12-23: "keep going, finish it". T1 of `docs/design/campaign-ch7-8-2026-12.md`. Branch `m8-engine` from the session branch; not merged, no Play build. Code and save schema only: no content JSON changed, so nothing new appears in the game until T6 writes the content. Where the built shapes differ from the paper's §5.1 is in DECISIONS 2026-12-23 and marked "as built" in §5.1.

- **Allied wing:** a mission effect brings a named wing that flies with you like hired escorts do. It holds formation (a wider arrowhead behind any escort), fires inside its guns' arcs, takes a share of fire meant for you (one 600 permille cap with any escort) and has no escrow. It leaves on a leave effect, when its mission completes, or on the first step outside its system. A ship lost is told (`WingShipLost`); when the last one goes, so does the wing. It is drawn with the escorts. Events `WingJoined`, `WingLeft`, `WingShipLost`.
- **Save schema 38:** `alliedWing` (or null). A v37 save gains `alliedWing: null` and nothing else. New fixture `tests/fixtures/save-v37-chapter-six-done-at-farwatch.json`, written on the schema 37 build by playing chapter 6 with real commands (`tools/qa/fixture-chapter-six-done-v37.ts`).
- **Endings module** `src/domain/endings.ts`, wired where each rule lives. Open: buying at a 1,080 markup instead of 1,120, distress x2, salvage x1.5. License: new contract offers pay x1.15. Seal: creature and machine encounters halved, raids 1.5 times slower in Nacre and Terminus. With no ending flag every number is the old one.
- **Smaller pieces:** band kind `arc` (a crackling line in flight; same sweep rules) and `quietWith` on any band; random encounter kinds `machine` (constructs only) and `checkpoint` (a hail, nothing hostile) and `requires` on entries; `requires` on contract templates; building `commandPoints` (raise the command point cap) and `travelPerk` (lane jumps free, the gate card says so).
- **Verified:** full `npm run check` passed (191 files, 2454 tests, including the new `tests/unit/{allied-wing,endings,save-migration-v38,m8-engine-rules}.test.ts`). `npm run build` passed. A determinism baseline taken before any change and rerun after gave identical hashes: prices everywhere, every contract board, 3,582 encounter picks (199 windows in each of 18 sectors), command points, a 12,000-tick run from the v37 fixture with its event stream, and a 9,000-tick fresh game. So a save with no ending flag, wing or new building plays exactly as before. The existing determinism test passed unchanged. Lint (domain purity) clean.
- **Changed tests:** the save tests that pinned schema 37 now say 38. Tests that seal a payload as an older schema also drop `alliedWing`, as they already dropped the other later fields. No assertion was loosened.
- **Not verified:** no browser look at the arc band's drawing or the wing in flight (no content uses either yet; `npm run qa:capture` not run, as asked). Balance of the ending numbers and the wing is untested in play. The gate card's "free while a gate relay stands" is candidate wording. Nobody has played it.
## 2026-12-23 — M8-WORDS (T4): the words for chapters 7 and 8, the endings and the finale (candidate, to the owner; nothing wired)

Owner, 2026-12-23: "keep going, finish it". Ticket T4 of `docs/design/campaign-ch7-8-2026-12.md`. Branch `m8-words` from the session branch (a60475c). Writing only: no game code, no content JSON, no art or audio; the save schema stays 37.

- **Pass:** `narrative/passes/2026-12-23-campaign-ch7-8-words.md`, laid out for T6 to copy by id: all 34 dialogues of the plan's §5.1 (17 contacts, 17 transmissions; 153 nodes, 217 pages, 245 voice ids, entries in order), the mission texts of all six missions (titles, summaries, stages, objectives and routes with their shorts, rewards, lock and requirement texts), the clue lines RELAY_CLUE (M7), ARCHIVE_CLUE (the seeding) and HEART_CLUE (M8, four sources) plus a proposed GUARDIAN_NEWS, the boss words (Siege Ark, Aegis, Line Relay Ninety, the Guardian), the finale's words and Mara's retrospective (23 lines), and 74 ambience entries with sound pools and radio pace.
- **Archivist-7:** voice card added to `narrative/style/character-voices.md`, marked **to the owner**; its lines are drafted so the card can be judged against them, and nothing in its voice is wired before the owner keeps it.
- **Places:** eight planned cards in `docs/design/living-world/places/` (charter-ring, siege-line, den, forge-graveyard, gatewatch, broken-gate, archive, heart-chamber). Canon: M7, the seeding and M8 rows PROPOSED in `docs/design/living-world/CANON_LEDGER.md` §3; the places in §5.
- **Departures from the plan (DECISIONS):** two new flags (`war.pledged`, `siege.standoff-over`) so the dialogues fit 8 entries; Mara's retrospective has 10 slots; one proposed news line and one finale clip; "arc coils" (the on-screen name); the council and the decision name no history term (the spoiler test reads them as chapter 1).
- **Verified:** a one-off script check over the pass (the game's own `lintNarrativeText` and `wordCount`, pages against clip ids, the loader's text limits, ambience format rules, the spoiler test's patterns at each line's gate): no failures; two review hits read (the plan's "took root"; a distance). A negative run caught each planted fault. The skill's pass checklist is in the pass.
- **Not verified:** the loader and tests were not run on these words (nothing is in `content/`); no clip rendered; nobody has read the words; directions are the plan's coordinates and need checking against the built sectors (T6).
## 2026-12-23 — M8-WORLD-RED (T2): Red Meridian's three sectors, the Charter Ring and the Den as ports, its bosses and set pieces (candidate)

Owner, 2026-12-23: "keep going, finish it". Branch `m8-world-red` from the session branch (a60475c); not merged, no Play build. Ticket T2 of `docs/design/campaign-ch7-8-2026-12.md`. No missions, contacts, dialogue or ambience (T4 and T6). Save schema unchanged (37).

- **The lane:** `gate.crown.meridian-lane` in Ore Crown (5300, -1500), one fuel cell, sealed until `unlock.red-meridian` (chapter 6 sets it). The Siege Line's way back is `gate.siege.kepler-lane`. `gate.siege.terminus-lane` waits for Terminus (T3).
- **The Siege Line:** the Charter Ring (a Klykk Mutual hall ring, four pier berths, the Muster Bay, Ivo's Long Slip; market, module shop, a hangar of seven and capital hulls behind `unlock.late-manufacturers`), the slag ring and lantern ice, the flare shoal, the relay ground and Line Relay Ninety's vault (armed later by T6), Lantern Row's three lifepods, the picket wreck and the old claim post.
- **The Red Wake Den:** the Red Wake's hollowed rock port (four harbour berths, the Lookout, the Jaws across the harbour mouth; tungsten, boarding charges and a want for circuits, cores and coils), the prize row, the Crownbreaker's plate, hammer scree and the scrap burn.
- **The Forge Graveyard:** no station; four capital derelicts to recover to the Charter Ring, the range hulk, the tungsten shelf and its claim site (`site.red-meridian.forge-shelf`, needs `deed.forge-shelf`), the reactor bloom.
- **Economy:** tungsten ore, armour tiles (`recipe.armour-tile`, smelter), capital sections (Helix Gate now sells them), the Lantern Row lifepod; the command centre building (no command points yet, T1); the C class bill (armour tiles in it) and five capital plans.
- **Enemies and set pieces:** the Siege Ark, the Aegis and the line relay (three, three and two phases); the Lantern Row convoy, the array run past the standoff (needs `relay.read`), the relay vault.
- **Music:** `music.red-meridian`, a sequencer theme (war drums, a minor pad).
- **Art (all candidate, recipe- or code-drawn, no PixelLab):** both ports and the Den's jaw, the relay, its drive, the lifepod, the command centre, three backgrounds with the Meridian sun, the tungsten rock family and the shelf's claim rock, four goods icons. No dock backdrops or item art (owner-budget items; the planned fallbacks show).
- **Ids changed from the plan:** listed in its §5.1 ("What T2 changed") and DECISIONS 2026-12-23 M8-WORLD-RED: no Terminus lane yet, Meridian One's plan takes relic cores, the bosses' phases fitted to the loader's rules, ten filler clusters, the vault `look` field, the salvage encounter now covers Red Meridian.
- **Verified:** `tests/integration/red-meridian-world.test.ts` (17), `charter-ring-port.test.ts` (13), `den-port.test.ts` (13); no rock moved in any existing sector; full `npm run check`: repo, types, lint, content, art and 2460 of 2461 tests passed, the one failure a 5 s timeout in `tests/unit/ship-life.test.ts` under load, which passed alone (38 of 38); `npm run build` passed. In the production build in headless Chromium (`tools/qa/m8-world-red-capture.ts`, a save with `unlock.red-meridian`): every sector and both ports at 844x390 and 1280x720, and the autopilot docked a Kestrel, a Mule, a Titan and a Dominion at the planned berth of each port on both screens (enter and lock frames taken), no console errors. Evidence: `docs/testing/evidence/m8-world-red/`. Every capture looked at.
- **Not verified:** human play; a real phone; balance (prices, boss hull and speeds, plan costs are drafts); the relay vault, the convoy, the run and the bosses in a real fight (nothing starts them until T6 writes the missions); the owner has not seen the art.
## 2026-12-23 — M8-WORLD-TERMINUS: the Terminus world, its port, the Guardian and Archivist-7's face (candidate)

Ticket T3 of `docs/design/campaign-ch7-8-2026-12.md`. Branch `m8-world-terminus` from the session branch (a60475c); not merged, nothing pushed. World, port, fight, vault, items and art only: no missions, contacts, dialogue, ambience lines or voice (T4 and T6). The save schema stays 37. Choices and the ids changed from the plan in DECISIONS 2026-12-23 (M8-WORLD-TERMINUS).

- **Places:** system Terminus with three sectors. The **Broken Gate** (the dead Meridian ring, three dark masts, a camp an earlier expedition left, four Choir buoys on the way in, the Scorch); the **Archive** (the stacks, two sealed caches with relic cores and a phase matrix, the reading room's twelve numbered plates); the **Heart Chamber** (the hot core under its seal, its heat hazard, the first console). Lanes: the Silent Vault's Terminus Lane (behind `unlock.terminus`), Nacre Lane, the Archive, the Heart (behind `unlock.heart-chamber`). The Meridian Lane to Red Meridian waits for T2 (its place is kept clear).
- **Gatewatch:** the Choir of Routes' camp as a port, drawn by code: a truss with four tie-ups (S, M), the east tether (H) and the north mooring (C). Market, repair, the exotic cutter for sale once the ring is lit.
- **The Heart Guardian:** three phases (warden, ward, unbound), four vanes, three emitters; hunted or calmed. On a chapter 8 Specter the hunt takes 6.7 minutes and the calm 7.4 in the real simulation.
- **Also:** the Heart's vault (three stabilisers woken in glyph order), exotic matter and the exotic cutter (twice the Mk I rate), the phase matrix (lab), the gate relay (no travel perk yet, T1), the theme `music.terminus`, 18 exotic rock looks.
- **Archivist-7's portrait:** drawn by code (`tools/art/lib/machine-portrait.ts`), 96x112, 13 colours, neutral and answering, two talk frames each. Not yet used by any scene.
- **Verified:** `tests/integration/terminus-world.test.ts` (21) and `tests/unit/heart-guardian-fight.test.ts` (hunt and calm) pass; every class docks at Gatewatch and every berth leaves. The full `npm run check` ran twice: the first run found 25 failures (tests that list content, four art rules, one balance rule), all fixed (DECISIONS 2026-12-23); the second left one (an old-save test that lists stations), fixed and its file rerun alone (20 passed), with typecheck and lint clean. `npm run build` passed. Screenshots at 844x390 and 1280x720 from a dev save: `docs/testing/evidence/m8-world-terminus/`; I looked at each.
- **Not verified:** no human has played it; not on a real phone; no one has heard the theme; the art is all candidate (ART_REVIEW); the merge with T2 (the Meridian Lane, the stations count, the salvage encounter's systems) is not done.

## 2026-12-23 — M8-CAMPAIGN-PAPER: the build plan for chapters 7 and 8 and the three endings (paper only)

Owner, 2026-12-23: "keep going, finish it". Branch `m8-campaign-paper` from the session branch (cc91b80). Paper only: no game code, content, art or save change (the save schema stays 37). Plan: `docs/design/campaign-ch7-8-2026-12.md`. Decisions D1 to D23 in DECISIONS 2026-12-23.

- **Story:** chapter 7 brings the four sides (Union, Helix, Red Wake, the Freeport charter) to the Siege Line in Red Meridian. 7.1 is a pledge with equal rewards; 7.2 is a capital (Forge Ark, Leviathan, Mothership or Worldbreaker), got four ways; 7.3 is relay, civilians and flagship, each with combat and non-combat routes. The relay's control-revision log is clue M7 (the collapse came from trying to control everything), told on every route. Chapter 8 opens Terminus: 8.1 repairs the Broken Gate and Archivist-7 authenticates the settlement programme. In 8.2 the Guardian is hunted or calmed on the Glassmother's system, and the Heart's four sources prove the ancestry (clue M8), with Earth's fate left open. 8.3 is open, license or seal, then the final scene and Mara's retrospective. The player returns to the world.
- **World:** six sectors (`sector.red-meridian.*`, `sector.terminus.*`), 14 gates, three ports (Charter Ring, the Den, Gatewatch). Art is recipe- and code-built; optional owner-budget items (at most 18 generations) each have a working fallback.
- **Tickets:**
  - wave A in parallel: T1 rules and schema (allied wing, save schema 38, arc bands, endings module), T2 Red Meridian world and art, T3 Terminus world and art (with a code-drawn Archivist-7 portrait), T4 words, T5 the finale screen;
  - wave B: T6 wires the six missions;
  - later: T7 side quests and the endgame.
  
  One shared id table in §5.1.
- **Verified:** every id and limit in the plan checked by hand against the loader's formats in `src/content/load.ts` and `src/content/wilds.ts` (id patterns, objective and effect kinds, stage and route limits, vault, sector and landmark fields).
- **Not verified:** the loader was not run on any of it (no content written); balance numbers are drafts; nobody has read the plan; the owner's three questions are open (the build uses the suggested answers meanwhile).
## 2026-12-23 — M7-WORLD-SPEAK-03: speaking portraits for everyone else with a voice (candidate)

Owner: "keep going, finish it" (2026-12-23). Branch `m7-world-speak-03` from the session branch (cc91b80). It is not merged and there is no Play build. Art and portrait wiring only: no game rule, dialogue, voice or save change (the save schema stays 37). Decisions are in DECISIONS 2026-12-23.

- **What you see.** The fourteen other speakers who have voice clips now move their faces while their line plays, as the first eight already do: Dory Kask, Vess Nine, Director Sable Rook, Inspector Ilse Varga, Oriel Banda, Pell Achterberg, Zekk-of-Nine, Auntie Ool, Rill, Nim, Tave, Tuesday, Ink-in-a-Cup and Prism-Under-Rain. The face goes still when the clip ends, when you press a reply, or when you only read. With Reduce motion it stays still and the marker shows beside the name. Every speaker who is heard in the game now speaks with a moving face.
- **Skipped, and why.** Held-Chord and the Freeport broker are heard as text only (the Ninth's Keeper tab and the sigil pointer; no voice clips). The Chantry priest and Mox have no lines yet. They keep still faces until they get voices.
- **The frames.** Two per expression, 86 in all: Rook 8, every other speaker 6. Each is a hand edit of the speaker's own candidate portrait, written down in `art/pixellab/talk-frames.json` and applied by `node tools/art/talk-frames.ts`. No PixelLab, no generator, no quota. Only colours already in each portrait; 4 to 76 pixels changed per frame (the limit is still 80).
- **What speaks, for each.**
  - Dory, Rook, Varga, Banda, Achterberg (human): the lower lip and jaw drop a pixel, then two (rounder in the middle for Banda and Achterberg). Faces drawn open (Banda worried, Achterberg eager) close a pixel, then open one.
  - Vess (Varkuun): the long jaw parts at the snout, a wedge that narrows toward the hinge.
  - Zekk (Klykk): the gold mandible tips drop and spread apart; no human mouth.
  - Rill (Nimbri): the lower half of the beak drops along the mouth line, more at the front. Her singing face opens wider on both frames.
  - Auntie Ool, Nim and Tave: their drawn mouths open (for the Eidu pair, the ribbon partner talks, not the small host).
  - Tuesday (Thrum, two faces): on cooking lines the cook's mouth moves, on sleuthing lines the detective's, and on neutral lines ("we") both.
  - Ink-in-a-Cup (Pelagi): no visible mouth, it is under the arms. Pelagi speak in colour, so the web over the mouth flushes into a crease between the arm roots.
  - Prism-Under-Rain (Quor, who talk by resonance): the light in the crystal mouth swells and the slit opens.
- **Tool.** The frame list's limit went from 64 to 192 (`MAX_TALK_FRAMES`); it only caps the list's length. The 80-pixel limit per frame and the other checks are unchanged. `node tools/qa/m7-world-speak-capture.ts --cast speak03` runs the in-game capture for seven of the fourteen, one of each kind.
- **Wiring.** `talk` for every expression of the fourteen in `content/portraits.json`; nothing else changed in the game.
- **Art state.** Candidate, listed in `docs/production/ART_REVIEW.md` (M7-WORLD-SPEAK-03). Things to look at: Ink-in-a-Cup's tell is subtle at 1x and 2x; a few half-open frames are small at 1x (Dory wry, Nim wistful, Tave, Auntie Ool); Zekk's solemn mandibles move little.

### Verified
- Looked at every frame at 1x, 2x, 4x and 8x to 14x beside its still face while drawing, and redid the ones that read badly: Dory's orange lip highlight floated two rows down on her open frame (now gone on that frame); Vess's open jaw was a straight slot with a long red line (now a wedge); Banda's open mouth was a rectangle (now rounder); Rill's first beak edits moved a rectangle and cut a straight dark line across the upper beak (now only the lower mandible's pixels move); Auntie Ool's first half-open frames did not show at 1x (darker now); Ink-in-a-Cup's first two tries, a flush blob and rings, read as a smudge and as a drawn-on target (now the web's crease).
- Evidence in `docs/testing/evidence/m7-world-speak-03/`: `contact-sheet@1x.png` and `@4x.png` (rows by speaker and expression; columns still, talk1, talk2), `<who>-mouth@8x.png`, `<who>-talking.gif` (the game's talk cycle at 1x and 2x; all 688 GIF frames checked pixel-exact against the frames).
- In the production build (headless Chromium, phone 844x390 and PC 1280x720, `capture-log.txt`), one voiced line each for Rook (wry), Vess (fond), Zekk (pleased), Rill (singing), Tuesday (sleuthing), Ink-in-a-Cup and Prism-Under-Rain (neutral): the face cycles still/talk1/talk2 while the clip plays and returns to the still face after it; under Reduce motion no frame moves and the marker shows while the clip plays and is gone after. Checks all passed, no console errors; the screenshots were looked at.
- `node tools/art/talk-frames.ts --check`: 146 frames match their edits. `npm run art:compile -- --update-hashes` added the 86 hashes and changed none; the compiler's talk-frame gate passed.
- Tests: `tests/unit/talk-frames.test.ts` (146 frames, two per expression for 22 speakers, each face's edits kept to its own mouth area, the list cap refuses one past it) and `tests/unit/portraits.test.ts` (22 talking speakers, the four still faces named, 255 portraits in the registry).
- `npm run check` passed in full: 187 files, 2414/2414 tests (no timeouts this run).
- `npm run build` passed.

### Not verified
- The faces in motion on a real phone; human play of these conversations; the owner's art review. Browser emulation is not device verification.
- Seven of the fourteen were checked in the build; the other seven (Dory, Varga, Banda, Achterberg, Auntie Ool, Nim, Tave) use the same wiring and were checked as images and by the tests only.
- The GIFs and 8x sheets were made with a one-off script (Python with Pillow), not kept in the repo; the contact sheets come from the repo's tool.

## 2026-12-23 — Living world phase D across the six built systems, clues M4 to M6, five more talking portraits merged; Play build v82, on itch

- Merged on the session branch: M7-WORLD-SPEAK-02 (talk frames for Kade, Ivo, Sorrel, Tikk, Quill), M7-WORLD-05 (Shale Belt, Ember Ring, Slag Fields, the Freeport, Glass Shoal and the Ninth), M7-WORLD-06 (Kepler, clue M4), M7-WORLD-07 (Pale, clue M5, the first built ship kept) and M7-WORLD-08 (Nacre, clue M6). Each place batch appended one block to `content/ambience.json` and `content/audio.json`; the merges kept every block whole and in merge order. PIP's voice lines were checked against the generator (`node tools/voice/pip-lines.ts --check`: up to date, 230).
- One test changed after the merges: `world-08-life.test.ts` asserted Nacre's block followed the Glass Shoal's last entry; with Kepler and Pale merged before it, it now asserts the block is whole and closes the list (still after the Glass Shoal).
- **Verified:** full `npm run check` on the merged tree: everything passed except that test (2413 of 2414); after the fix it passes (16 of 16). `npm run build` passed. Play v82 updated (the bundle, 36 talk frames, the PIP voice pack; nine unused old music files and the old bundle removed, 495 files) and the served folder smoke-tested in headless Chromium: no console errors, no failed requests. itch: `0.27.0-play82` pushed to the `html` channel.
- **Not verified:** human play, reading or listening; a real phone.

## 2026-12-23 — M7-WORLD-06 (Kepler batch): Narrow Crossing, Helix Gate and Ore Crown come alive; clue M4 (candidate)

Owner approved "living world phase D, the rest of the Reach in batches, plus the chapter 4 to 6 clues" (2026-12-23). This is the Kepler and chapter 4 batch. Branch `m7-world-06` from the session branch (75861c0); not merged, no Play build. Additive only: no mission, objective, reward, economy, route, encounter or save change (the save schema stays 37). Decisions in DECISIONS 2026-12-23.

- **Three places, on the pilots' system** (cards in `docs/design/living-world/places/`, words in `narrative/passes/2026-12-23-world-06-words.md`). All lines are chapter 4 and on, public, text only:
  - **Crossing Customs and Narrow Crossing:** 4 notices, 8 overheard exchanges, 5 radio lines. Heirloom sigils filed as household enchantment, the old form on a bigger screen, a toll pylon still billing a convoy of nine. The radio is paced quieter than a hub. Variants: the ceasefire route's amendment, the convoy stamp during the supply contract, the pickets gone after the Crown.
  - **Helix Gate:** the drafted berth board hails wired as text on all twelve berths (the M7-STATION-04 draft's words, with a "Berth board: " label), plus 4 notices, 5 exchanges and 5 radio lines. Variants: the Gate of Record "dark, and writing" after the Armada; questions about the Leviathan and scheduled Crown traffic after the Crown.
  - **Crown Watch and Ore Crown:** 7 notices, 10 exchanges, 5 radio lines that follow the chapter: layered claim stamps and empty shelves during the dispute, settled stamps and "so who is hiring?" after registration, full shelves after the supply line, Kade's toll on the commons, then "He keeps his word. Even the expensive ones." on every route. No scene was changed.
  - **Sound:** a pool per sector, nine new synthesized cues (Customs sparse, Helix Gate the busiest, Ore Crown the sparest: the Crown's three-note ring and a beacon pip).
  - **No new landmarks** (Kepler charts 18 already).
- **Clue M4** (`CROWN_CLUE`, PROPOSED in the canon ledger). PIP reads the old survey camp's work log: three plans for the same Meridian ring (the Union's public works, Helix's licensed network, a defunct company's salvage), "One ring. Three plans. None carried out." Then Helix asks for the Ninth Hour handshake log's timestamps.
  - **Where:** salvaging the camp while 4.1 is under way (optional on three routes, part of the arbiter's).
  - **Fallback:** if the camp was not salvaged, registering the deed (every route passes it once) reads it from the copy in Banda's file.
  - **Once a save,** worked out from the state alone. In the message log (Discovery).
  - **Voiced:** offline with the repo's local Kokoro pipeline, as M1 to M3. Two clips, 27.0 and 27.5 s; Whisper word error 11.1% and 7.3%.
- **Evidence:** `docs/testing/evidence/m7-world-06/` (`node tools/qa/m7-world-06-capture.ts`, phone 844x390 and PC 1280x720). The Helix Gate hail toast while docking at Slot S5 and the board docked, an Ore Crown radio caption, the M4 toast and the clue in Journal > Messages; the nine cues as WAVs. Every capture check passed, with no page errors; the screenshots were looked at.

### Verified
- New `tests/integration/kepler-life.test.ts` (11): one contiguous block, counts per place, gates per variant, boards that only show their own station over many visits and states, radio per sector and the Crossing's quieter pace, the pools, every Helix Gate hail once a visit. For M4: the camp reading, the fallback, once a save across save and load, nothing for other landmarks, stages or missions, and the clips present. `tests/integration/chapter4.test.ts` now checks M4 on every 4.1 route (fallback on work, buy and standing; the camp on the arbiter's).
- Tests changed, none weakened. `tests/unit/ambience.test.ts`: the "no board without ambience" check now runs on Crown Watch with its entries taken out. `tests/integration/helix-gate-port.test.ts`: `hail: null` became the exact wired hail per berth. `tests/unit/pip-voice.test.ts`: the news count gains the two M4 lines. The spoiler test is unchanged and passes.
- `npm run build` passed.
- `npm run check`: repo, typecheck, lint, content and art compile passed. Tests: 2354 of 2368 passed under heavy machine load (load average about 15 on 4 cores, other agents running). One failure was real (the Helix Gate port test's `hail: null`), fixed and passing (14 of 14). The other 13 were timeouts in 11 files: chapter 2's recon route, chapter 5 (2), docking, hangar, random encounters, rock saves, art pipeline, magitech r2, rock break, ship fx and ship life (2). Those 11 files rerun alone, one at a time: 223 of 223 passed.

### Not verified
- No human play, listening or phone. Nobody has listened to the M4 clips or the nine cues.
- All words are candidate until the owner reads them; the Helix Gate hails were wired before his sign-off, as the task put existing drafts first.
- Edge: an old save that salvaged the camp on an earlier build and has not yet registered the deed never hears M4 (like M2's old-save edge).
## 2026-12-23 — M7-WORLD-07: Pale's living world, Rill's hails, clue M5 and the kept first ship (candidate)

The owner approved living world phase D (2026-12-23). This batch is Pale and the chapter 5 clue. Branch `m7-world-07` from the session branch (17a4c9d). It is not merged and there is no Play build. Words, sound and news only: no mission objective, reward, route, encounter, price or save change (the save schema stays 37). Decisions are in DECISIONS 2026-12-23 (M7-WORLD-07).

- **Procession Watch (Comet Approach).** Rill's drafted sung hails are now in the game as text on all nine berths (toast "Rill (sung): Nose to the tip.", the whole song and "That one's free. The catchy ones cost." in the log, once a visit). The People tab has a port board: 6 notices and 10 overheard exchanges, about crews coming home for the passage, loading slots, shared bunks and marks painted over marks. Most of it is only during the Procession; after A Thousand Tons the talk goes quiet and the board says the slots are closed. Comet Approach has 8 radio lines and its own sound (a tender passing, the beacon's song, ice ticking). New landmark: the Choir tender Third Verse, painted by every passage's crews (no salvage).
- **Tail Field and Deep Core** are kept quiet: 3 radio lines each, no board or talk, two in three (Tail) and three in four (Core) radio chances silent, and their own sparse, low sounds.
- **Clue M5.** On chapter 5.1's core stage. PIP says the core rings a second before each jet, and here there is a reason (pressure), which the home rock, Tikk's gauge and the Ninth Hour never had. The Choir hears singing where his instruments read strain; neither is wrong. He moves the old text from the Armada "out of mythology. Into unexplained." He says it when you salvage the First Haul's bins (the stage's optional objective) or, if you never do, when the tag goes in. Once a save, from saved state alone (no new flag or save field), in Journal > Messages, voiced.
- **The first made ship kept.** On 5.3's keep route PIP says he has kept the Kestrel's maintenance history, oldest entry "hit it on the left, by the dent", and opened a page for the new ship. Voiced. Selling the hull has Ivo's line only, as before.
- **Counts:** 30 ambient entries in one block (Procession Watch 6 notices and 10 overheard; radio: Comet Approach 8, Tail Field 3, Deep Core 3), 3 sound pools with 7 new synthesized cues, 9 berth hails, 1 landmark, 3 PIP lines. Location cards in `docs/design/living-world/places/` (`comet-approach.md`, `tail-field.md`, `deep-core.md`); words and diagnosis in `narrative/passes/2026-12-23-world-07-words.md`.
- **One limit raised:** a berth hail may be 160 characters (was 120), because Rill's songs with her after line run to 144. The Foundry port test now checks 161 is refused and 160 loads.

### Verified
- `tests/integration/world-07-life.test.ts` (12 tests): the Pale entries and their gates before, during and after the Procession; the Tail and Core radio paces; an hour of Deep Core radio is mostly silence; every berth hails once a visit; the sound pools; Third Verse changes no rock and has no salvage; M5 at the bins, the fallback at the tag, the bins salvaged before or after the core stage, never twice, through a save and a load; the Kestrel line on keep only, once. Also `procession-watch-port.test.ts` (the hails), `spoiler-gates.test.ts` (a new M5 test: no "manuscript", quotation, Meridian or magic), `pip-voice.test.ts`, `chapter5.test.ts`: all pass.
- Voice: three PIP clips rendered offline with the local Kokoro pipeline (no network, nothing paid): `pipnews.pale-clue-bins` 28.8 s, `pipnews.pale-clue-tag` 27.9 s, `pipnews.first-ship-kept` 16.3 s; Whisper word error 4.9%, 3.7% and 0%. The first M5 draft rendered at 34.6 s, over the 30 s clip limit, so the words were cut and rendered again. Provenance in `audio/provenance/voice.m5-voice-03.md`.
- `npm run check` in full: validate, typecheck, lint, content and art passed; tests 2356 of 2370 passed. 13 of the 14 failures were timeouts under load (other sessions were running tests on the same 4 cores): chapter 2's recon route and Second Seat, chapter 5.2, docking, hangar, random encounters, rock saves, save v32, art pipeline, magitech R2, ship-fx, ship-life. The fourteenth was real: `foundry-port.test.ts` checked that a 121-character hail is refused; updated for the new limit (above). All 12 files pass when run alone (229 of 229).
- `npm run build` passed.
- Browser evidence (`node tools/qa/m7-world-07-capture.ts`, production build, headless Chromium, phone 844x390 and PC 1280x720), all checks passed, no page errors, in `docs/testing/evidence/m7-world-07/`: the Procession Watch board, Rill's hail toast as the docking starts (and the full song in the saved log once), a Comet Approach and a Deep Core radio caption, M5's toast after SALVAGE at the First Haul and the clue in full in Journal > Messages, and the seven cues as WAVs (1.6 to 2.05 s). I looked at the captures.

### Not verified
- By ear (nobody has listened to the cues or the clips; Whisper only checks the words), on a real phone, or with players. The M5 fallback (the tag) and the Kestrel line are tested in code, not captured in the browser.
- The hails are text only; Rill is not voiced.
## 2026-12-23 — M7-WORLD-08: Farwatch, the Nursery and the Silent Vault come alive; chapter 6's clue M6 (candidate)

The owner approved living world phase D in batches and the chapter 4 to 6 clues (2026-12-23). This batch is Nacre and chapter 6. Branch `m7-world-08` from the session branch (b19feb5). It is not merged and there is no Play build. Content, the clue's news lines, tests and docs only: no mission objective, reward, price, route, encounter or save change (the save schema stays 37). Ambient lines and hails are text; PIP's two clue lines are voiced with the local Kokoro pipeline; every sound is synthesized (no recordings, no PixelLab, no paid call). All of it is candidate. Decisions are in DECISIONS 2026-12-23.

- **Farwatch.** Quill's hails, drafted on 2026-12-10, are now on all six berths: as the docking starts the toast says "Quill: Engines to idle, please." (the cradles), "Quill: Padded for the samples." or "Quill: Capitals are loud.", and the log has the whole line with the berth's name. Two drafts were too long for the hail box and were cut a few words, jokes kept. The port board has 7 notices and 9 overheard exchanges (two notices and one exchange a visit): lab life, a Glubbi archivist who remembers the struck-out entries, a Pelagi liaison, and the Lab's rule that a revised entry goes up beside the old one. The sector has 5 radio entries and its own soft sound (a hydrophone sweep, buoy blips, a cradle's sigh, a far call). A new landmark north-west of the Lab: the first reef chart, the shardlings drawn as rocks and the corrected chart painted beside it. Six board lines and one radio line change with chapter 6: the Nursery ringing, then quiet (one line for the calm route, one for the hunt), the probe home, the vault's chart, the clearance, the false moon, the lost cache.
- **The Nursery.** 6 radio entries, two chances in three silent; the Cradle ringing until the Glassmother's stage is over, then the same "quiet" line on either route. Its own sound (spores on the hull, the reef's groan, a shoal) with nothing glassy in it.
- **The Silent Vault.** 3 radio entries, four chances in five silent, the quietest place in the game, and the lowest, sparsest sound (a deep hum, a tick, black glass settling; 50 to 150 s apart). One line changes once the vault has opened.
- **Clue M6** (CANON_LEDGER: PROPOSED). Three parts on chapter 6 stages every player completes once:
  - PIP, as the Glassmother's stage closes, the same words on the hunt and the calm route: she went still as the ship crossed into her nest, then rang one note at the core's humstone pitch, a note that is nowhere on the probe's recording. Voiced.
  - PIP, as the ship reaches the Heart: under the star chart, a register of settlement projects, every line filled in but one, "candidate world… and stops. No name. No coordinates." Voiced.
  - Dr. Quill, as her research clearance closes Silent Vault: she revises her theory that the ringing was pain, from her own buoys' log of the same second, and keeps the old line struck through beside the new one, "unknown". Text.
  - The fallback: Quill's part restates the Glassmother evidence, so a player who missed PIP's first part (or loaded past 6.2) still gets it. Nothing rides an optional scene or 6.4. All three go into Journal > Messages once a save. Nothing names Earth, ancestry, seeding or prophecy, and nothing refers to chapters 4 and 5.
- Location cards: `docs/design/living-world/places/farwatch.md`, `nursery.md`, `silent-vault.md`. Words, jokes and diagnosis: `narrative/passes/2026-12-23-world-08-words.md`.
- **A side effect to know about:** the first reef chart can be picked as a survey contract target, like every other landmark (the pay formula is unchanged).

### Verified
- New test `tests/integration/world-08-life.test.ts` (16): ids, places and spoiler tier of every entry; the counts per place; the block appended after the last entry with nothing reordered; every state variant only in its state, the two routes never both; the Farwatch board over 200 visits shows only the Lab's own lines and nothing early; an hour of radio per sector plays only its own lines, the Vault less than the Nursery and the Nursery less than Farwatch; the pools share no cue, every cue is 2 s at most, the Vault's pool is the quietest and sparsest; the chart leaves the rock field identical, has no salvage, stands clear of the station, gates, hazards and other landmarks, and reads on the target card; the clue's stages are required ones, the Heart's part fires once on reaching it and never again, voiced, kept in the log through a save and load, no part fires on any other stage.
- `tests/integration/chapter6.test.ts`: the Glassmother part on both the hunt and the calm route and Quill's part at the clearance, once each, in the real chapter runs (added asserts). `tests/integration/station-hails.test.ts` and `tests/integration/farwatch-lab-port.test.ts` check Quill's hail on every berth (the latter used to assert no hail, because the line was a draft). `tests/unit/spoiler-gates.test.ts` scans Quill's part as well and has a new M6 test (no history term, the same words on both routes, the candidate world unnamed); nothing in it weakened. `tests/integration/nacre.test.ts`'s "Nacre removed" fixture now removes Nacre's ambience with it, as it already removed chapter 6; same assertions.
- Voice: `pipnews.nacre-glass` (19.5 s) and `pipnews.nacre-heart` (18.7 s) rendered offline with Kokoro, as M1 to M3; Whisper heard 6.2% and 9.6% word error. Provenance in `audio/provenance/voice.m5-voice-03.md`.
- Focused capture (`node tools/qa/m7-world-08-capture.ts`, phone 844x390 and PC 1280x720; evidence in `docs/testing/evidence/m7-world-08/`): every check passed. The Farwatch board shows two Lab notices and one exchange inside the screen; DOCK at the Lab shows Quill's toast and puts the whole hail in the log once (Cradle 1); a Farwatch and a Nursery caption show their own lines clear of the HUD; at the Heart PIP's toast shows, the clue is in the saved log once and Journal > Messages shows it in full. I looked at the screenshots. The ten cues render (0.29 to 2.00 s); the first render had the Vault's hum louder than Farwatch's loudest cue and three click cues nearly silent, so the gains were changed: now the Vault's loudest peaks at -35.1 dB under Farwatch's -29.7 dB, and the Nursery's quietest at -35.0 dB.
- `npm run check` (final run, this branch): repo, typecheck, lint, content and art compile passed. Tests: 2388 of 2390 passed. The 2 failures were 5-second timeouts under load (load average about 5.7 on 4 cores): chapter 2's recon route and ship life's "rest pose pixel-identical"; both files pass alone, 59 of 59. The run before it also timed out in chapter 5, docking, the hangar, Magitech R2 and ship FX (all pass alone) and found the Nacre fixture failure, fixed above.
- `npm run build` passed.

### Not verified
- Nobody has listened to the ten cues or PIP's two clips, played it on a phone, or played it at all. In the capture the radio's wait was skipped with the `?e2e=1` probe, and the Heart was reached from a made-up save placed at its door.
- The Glassmother and Quill parts of the clue, the Vault's captions and the board's state variants were not captured in the browser (same toast, log and chip as those that were); they are checked by the tests.
- Owner review of every line and sound, and of M6.

## 2026-12-23 — Combat cleanup merged (M7-COMBAT-FIXES and M7-COMBAT-POLISH); Play build v81, on itch

- Merged both cleanup branches on the session branch (fixes fast-forwarded; `m7-combat-polish-2` merged, doc conflicts kept both sides).
- **Verified:** `npm run check` on the merge: 2355 of 2357 tests passed; the two failures were load timeouts (chapter 2's recon route and the ship-life rest pose) that pass when their files run alone (59 of 59). `npm run build` passed. Play v81 updated (only the game bundle changed) and the served folder smoke-tested in headless Chromium: no console errors, no failed requests. itch: `0.27.0-play81` pushed to the `html` channel.
- **Not verified:** human play or listening; a real phone.
## 2026-12-23 — M7-WORLD-SPEAK-02: speaking portraits for Kade, Ivo, Sorrel, Tikk and Quill (candidate)

The owner approved the next five speaking portraits (2026-12-23, living world phase C). Branch `m7-world-speak-02` from the session branch (b2ecd92). It is not merged and there is no Play build. Art and portrait wiring only: no game rule, dialogue, voice or save change (the save schema stays 37). Decisions are in DECISIONS 2026-12-23.

- **What you see.** While Captain Kade, Ivo Serrat, Sorrel Vane, Tikk-of-Two or Dr. Lian Quill speaks a line, their face moves, as Mara's, Brrk's and PIP's already do. It goes still when the voice clip ends, when you press a reply, or when you only read. With Reduce motion the face stays still and the small marker shows beside the name, as before.
- **The frames.** Two per expression, 36 in all: Kade 8, Ivo 8, Quill 8, Sorrel 6, Tikk 6. Each is a hand edit of the speaker's own candidate portrait, written down pixel by pixel in `art/pixellab/talk-frames.json` and applied by `node tools/art/talk-frames.ts`. No PixelLab, no generator, no quota. Only colours already in each portrait; 10 to 72 pixels changed per frame (the limit is 80).
- **How each mouth works.**
  - Kade and Quill (human): the lip line darkens, then the lower lip drops one pixel and two rows of mouth show.
  - Ivo (human): his mouth opens under the brown upper-lip band, so it never merges with his black moustache. Talk1 is a one-row sliver, small at 1x.
  - Quill's fascinated and alarmed faces, and Sorrel's excited face, are drawn with the mouth already open: talk1 closes it a pixel, talk2 opens it a pixel.
  - Sorrel (Nimbri, a beak): the front of the lower mandible drops and a dark gape opens; on talk2 the mandible drops more at the front than at the hinge and the warm mouth colour shows. The upper beak does not move.
  - Tikk (Klykk): no human mouth. The right mandible hook swings out (talk2 further at the tip) and the mouth plate's lower edge lifts over the maw, like Brrk. The left mandible and the feelers stay still.
- **Wiring.** `talk` for every expression of the five in `content/portraits.json`; nothing else changed in the game. All five have voice clips, so all five animate now.
- **Tools.** `node tools/art/talk-frames.ts --sheet <dir> --only <bases>` makes a review sheet of some speakers only. `node tools/qa/m7-world-speak-capture.ts --cast speak02` runs the in-game capture for the five (it now finds Vite the way Node finds packages, so it runs in a worktree).
- **Art state.** Candidate, listed in `docs/production/ART_REVIEW.md` (M7-WORLD-SPEAK-02) with what to look for: at 8x Sorrel's mandible and Tikk's hook show a one-pixel step where the moved part starts.

### Verified
- Looked at every frame at 1x, 2x, 4x and 8x to 14x beside its still face while drawing, and redid the ones that read badly: Ivo's first open mouth merged with his moustache, Sorrel's first excited frame left brown pixels under the hook, and Tikk's first tries went past the pixel limit or did not show at 1x.
- Evidence in `docs/testing/evidence/m7-world-speak-02/`: `contact-sheet@1x.png` and `@4x.png` (rows Kade, Ivo, Quill, Sorrel, Tikk by expression; columns still, talk1, talk2), `<who>-mouth@8x.png`, `<who>-talking.gif` (the game's own talk cycle, 1x and 2x; checked pixel-exact against the frames).
- In the production build (headless Chromium, phone 844x390 and PC 1280x720, `capture-log.txt`), one voiced line each (Quill on a fascinated line): the face cycles still/talk1/talk2 while the clip plays and returns to the still face after it; under Reduce motion no frame moves and the marker shows while the clip plays and is gone after. Checks all passed, no console errors.
- `node tools/art/talk-frames.ts --check`: 60 frames match their edits. `npm run art:compile -- --update-hashes` added the 36 hashes; the compiler's talk-frame gate passed.
- Tests: `tests/unit/talk-frames.test.ts` and `tests/unit/portraits.test.ts` now cover the five (60 frames, two per expression, each face's edits kept to its own mouth area, candidate provenance per frame, 169 portraits in the registry).
- `npm run check` passed in full: 181 files, 2332/2332 tests (no timeouts this run).
- `npm run build` passed.

### Not verified
- The faces judged in motion on a real phone; human play of the five conversations; the owner's art review. Browser emulation is not device verification.
- The GIFs and 8x sheets were made with a one-off script (ImageMagick `convert` for the GIF), not kept in the repo; the contact sheets come from the repo's tool.
## 2026-12-23 — M7-WORLD-05: the Shale Belt, Ember Ring, Slag Fields, Freeport and Glass Shoal come alive (candidate)

The owner approved "phase D" (2026-12-23), the rest of the Reach in batches. This is batch 1: the places of Anchor, Cinder and the Drift that the pilots did not cover. Branch `m7-world-05` from the session branch (b2ecd92). It is not merged and there is no Play build. Content, tests and docs only: no code, mission, reward, price, route, encounter or save change (the save schema stays 37). Every line is text (no voice), every sound is synthesized (no recordings, no PixelLab, no paid call). All of it is candidate. Decisions are in DECISIONS 2026-12-23.

- **The Freeport.** Sorrel's harbour hail, drafted on 2026-12-10, is now on all 16 berths: as the docking starts the toast says "Sorrel: Mind the Klykk pod." and the log has the whole line with the berth's name. The port board has 6 notices and 11 overheard exchanges (two notices and one exchange a visit), the sector has 5 radio entries and its own sound (chains, a mooring line, the ring works' welder, a lamp relay). Five board entries and one radio entry wait for their moment in the story: Vess's arrival, papers or Vess's column, the Armada handshake caught and then the lane filed, a Red Wake Jackal brought in as a prize.
- **The Shale Belt.** 6 radio entries (two change with the story: the Cinder Lane opening, the Kettle emptied), a new landmark (the lane tally buoy, where waiting pilots scratch strokes in fives and threes) and its own sound (grit, a rock knock, a far grind).
- **The Ember Ring.** 5 new radio entries beside the pilot's one (the Klykk warning beacon, a Klykk prospector who pays the star with paint, the kiln until its last batch is taken, Dory's outcome either way), a new landmark (the mirror crucible) and its own sound (vent breath, heat ticks, the beacon's click). Nothing of the Foundry's rhythm.
- **The Slag Fields.** 4 new radio entries beside the pilot's one (heap nine, the chimney, the Last Pour's rating plate, the Drift Lane), a new landmark (the heap marker, numbers painted over numbers) and its own sound (crackle, slide, settle).
- **The Glass Shoal.** 5 radio entries, three chances in four silent like the Armada, and the quietest sound in the game: humstone humming at 432 Hz (the Ninth's pitch), a chime, static. **The Ninth** is left as it is: Held-Chord's hail is still its only line.
- Location cards: `docs/design/living-world/places/` (one per place). Words, jokes and diagnosis: `narrative/passes/2026-12-23-world-05-words.md`.
- **A side effect to know about:** the three new landmarks can be picked as survey contract targets, like every other landmark. The pay formula is unchanged. The Shale Belt map now has 6 uncharted places, not 5 (`tests/integration/world.test.ts` updated to count the buoy).

### Verified
- New test `tests/integration/world-05-life.test.ts` (14): ids, places and spoiler tier of every entry, no Meridian, magic or affinity word, the counts per place; the three pilots unchanged; every state variant appears only in its state; an hour of radio in each sector plays only that sector's lines; the Glass Shoal is the quietest by pace and by sound level; no cue shared between pools; each landmark leaves the rock field identical, has no salvage, stands clear of gates, hazards and other landmarks, and reads on the target card.
- `tests/integration/station-hails.test.ts` and `tests/integration/freeport-port.test.ts` check Sorrel's hail on every berth by name. `tests/unit/ambience.test.ts` now builds its own silent sector (the Shale Belt had been that sector); same assertions. `tests/unit/spoiler-gates.test.ts` passes unchanged.
- Focused capture (`node tools/qa/m7-world-05-capture.ts`, phone 844x390 and PC 1280x720; evidence in `docs/testing/evidence/m7-world-05/`): every check passed. The Freeport board shows two Freeport notices and one exchange inside the screen; DOCK at the Freeport shows Sorrel's toast and puts the whole hail in the log once (Spar 11); a Shale Belt and a Glass Shoal caption each show that sector's own line, clear of the HUD. I looked at the screenshots. The sixteen cues render (0.53 to 2.00 s) as `sound/*.wav`; the Shoal's loudest is quieter than the Freeport's.
- `npm run check` (final run, this branch with these docs): repo, typecheck, lint, content and art compile passed. Tests: 2344 of 2347 passed. The 3 failures were 5-second timeouts under load (load average about 4.7 on 4 cores): ship FX plume pixels and ship life's two known slow tests ("rest pose pixel-identical" and the mode-pose test). Both files pass alone, 61 of 61. The run before it passed everything but `tests/integration/world.test.ts`, which counted the Shale Belt's uncharted places (5, now 6 with the buoy; updated). `npm run build` passed.

### Not verified
- Nobody has listened to the sixteen cues, played it on a phone, or played it at all. In the capture the radio's wait was skipped with the `?e2e=1` probe.
- The Ember Ring and Slag Fields captions were not captured (same caption chip, same limits as the two that were). The Glass Shoal's "flat wrecks" line was reworded after the capture (two bell-ships lie by the west edge); it is checked by the loader and the tests, not by a screenshot.
- Owner review of every line and sound.

## 2026-12-23 — M7-COMBAT-FIXES: a boss brought back inside its leash fights again; the strafing test pilot brakes

The owner approved "combat cleanup" (2026-12-23). Branch `m7-combat-fixes` from the session branch (1ae645a). It is not merged and there is no Play build. Game rules and tools only: no render, UI, sound or save change (the save schema stays 37). Decisions are in DECISIONS 2026-12-23.

- **The boss bug.** If you led a scripted boss past its leash and came back inside its post before it had gone, it stayed in flee mode and never fired again while you shot it.
  - Cause: in `stepCombat` (`src/domain/combat.ts`), only patrols were allowed to go from flee back to attack.
  - Now any hostile that broke off only because of where you were comes back once that clears: you were docked, in the station's safe zone, or past a scripted post's leash.
  - One that ran for low hull keeps running.
  - A patrol still comes back only once you have fired on it.
  - Ordinary raiders follow the same rule: one that broke off at Dock Nine's safe zone comes back if you fly out before it has gone. Escorts and other wing ships already worked this way.
  - Nothing new is saved: low hull never mends, so the reason can be worked out from the state.
- **The strafing test pilot** (`tools/balance/ttk.ts`, `brakingChase`) now holds anywhere inside its guns' full-damage range. Outside it, it brakes in time to stop just inside instead of flooring the throttle. It strafes whenever it is in range.
  - Against the missile raider (Sifter) it is now within a second of the holding pilot: Needle AC+AC 8.8 → 7.4 s, holding pilot 7.3 s.
  - The loss to the Sifter that M7-AI-FLIGHT reported was measured on that branch alone. On the merged branch it already won.
  - `node tools/balance/ttk.ts --strafe` prints only this table (2 s).
- **Why the shield frigate missed the strafer (found; fixed in the pilot).** The frigate circles at 147 units. The old pilot's hold ring was 145 for an autocannon fit, so after every kick it chased round the frigate at full speed, about 140 units a second across the frigate's line of fire. That speed took the frigate's 75% accuracy down near its 25% floor.
  - With the new pilot the frigate lands 68–71% on the strafer, as before M7-AI-FLIGHT.
  - Both Needle fits now lose to the frigate, as the holding pilot always did. They won before only because the old pilot zig-zagged at full speed by accident.
  - Full table and numbers: `docs/balance/FINDINGS.md` (2026-12-23).
- **`npm run balance`** (100 seeds × 90 minutes, about 50 minutes on the shared machine), before and after: the same except the colonist's raider kill counts (about 1%). The report files are the new run, replacing the 2026-11-28 report.

### Verified
- New tests:
  - `tests/integration/flee-return.test.ts` (6). The Breaker led past its leash and brought back inside its post comes back, a save then loads unchanged, and it opens fire again within 30 s without leaving. A raider comes back after the safe zone and after you undock. One on low hull keeps running. An unprovoked patrol stays gone, a provoked one comes back. The leash return is deterministic.
  - The boss, safe-zone and undock tests failed before the fix and pass after it.
  - `tests/unit/ttk-strafe-pilot.test.ts` (4): holds inside its range, closes at full throttle when far, brakes before the ring (taking the target's motion into account), and wins the Sifter duel within 1 s of the holding pilot, the same both times.
- The 25 test files that touch fleeing, breaking off, leashes, the Breaker test pilots or patrols pass, 443 of 443. They include the Breaker's phases and its leash retreat (`chapter3-encounters`), the chapter 3 to 5 story fights, Kepler's convoys and patrols, and hostile flight. The Comet Maw and Glassmother fights (`chapter5-mechanics`, `chapter6`) ran in the full check below.
- The full `tools/balance/ttk.ts` before and after: every table outside the strafing table, including all boss fights and the sigil table, is identical.
- `npm run check` (on 0821b75 plus these docs): repo, typecheck, lint, content and art compile passed. Tests: 2327 of 2332 passed. The 5 failures were all timeouts while another agent's full check was running at the same time (load average about 10 on 4 cores): ship life (the known "rest pose pixel-identical" flake and the mode-pose test), chapter 2's recon route, chapter 5's lost wager, and the docking line-up. All 4 of those files pass alone, 116 of 116, with their normal timeouts (a diagnosis only; nothing was changed). `npm run build` passed.

### Not verified
- No human play and no phone. Nobody has seen a boss come back in the browser (`qa:capture` was not run, as asked).
- The strafing pilot is a test pilot. How a strafe feels and how much it should dodge are not measured.
- Why the current balance report differs so much from the 2026-11-28 one (miner second ship in 78 of 100 runs; hunter kills twice as fast) was not looked into. It was already like that before this ticket.
## 2026-12-23 — M7-COMBAT-POLISH: combat cleanup (falloff on the target card, ion and plasma shots apart, hostile gun voices, volley release voices) (candidate)

Owner approved "combat cleanup" (2026-12-23). Branch `m7-combat-polish-2` from 1ae645a (the old `m7-combat-polish` branch name was taken by the 2026-12-08 ticket); not merged, no Play build. Presentation only: no domain rule, content number or balance tool changed. Decisions in DECISIONS 2026-12-23.

- **Falloff on the target card.** When the selected hostile sits past your guns' full-damage range but inside their reach, the card gets one line, "Long range · 70% damage" (ochre, a dotted rule); past every gun's reach, "Out of range · close in" (grey, a solid rule). The share is your guns' damage that lands at that distance, each gun counted by its damage per second, read with the domain's own `gunReach` and `falloffPermille` on the same ship-to-target distance the guns fire on (`src/application/falloff-views.ts`), rounded to 5%. Missile racks are left out (they do not fall off). The info panel repeats the line; past the reach the panel and the screen-reader label say "out of range" once, not twice. Boss targets show the boss bar instead of the card, so a boss's falloff is only in the info panel.
- **Ion and plasma shots apart.** The plasma lance's blob is now a deep-violet teardrop with an orange molten heart that throbs, a heavy wake and molten drops left behind that cool from yellow to red (staying where they fell). The ion cannon's orb is now a small pale four-point spark on a jagged lightning trail that flickers each frame. Both inside the palette and the magic colour rules (the ion takes the magic-violet ramp, the colours of its own impact); Reduce motion holds the first frame. Impacts unchanged (they already matched: molten for the lance, the ion ring for the ion).
- **Hostile guns sound like their guns.** A hostile gun crew's shot now plays a gun-family fire voice as it leaves the gun (by the shot's damage type: kinetic and explosive as autocannon, energy as pulse laser, ion as ion cannon; heavier ships and bosses take the Heavy-Duty voice, the Helix patrol corvette the Precision one, the scavenger skiff the Efficient one). About 11 dB under yours (level 0.28), a little softer with distance, at most three hostile voices at once, two a frame and one per voice every 250 ms. Creatures, the Meridian beacon, missiles and rams keep the old shared cue as they land.
- **Charged volley release.** A full (or early) charged volley now plays the lead gun's own recorded shot and a new release voice per gun family: its fire voice at Heavy-Duty weight with a longer, lower tail (a sub drop and a rumble after the shot's peak; a ring for the autocannon, railgun and missile rack). A second gun family in the volley adds its own, softer. A tap (never charged) plays the gun's ordinary fire voice. Before, every volley played the railgun's shot and every tap the autocannon's.
- **Listen:** `docs/testing/evidence/m7-combat-polish/cleanup-2026-12-23/listen.html` (38 clips, before and after: each hostile voice, four hostiles firing at you through the game's own AudioDirector, the volley release and a tap per gun, and the near miss rendered offline for the first time; `node tools/audio/polish-clips.ts`).
- **Captures:** `docs/testing/evidence/m7-combat-polish/cleanup-2026-12-23/` (`node tools/qa/m7-combat-polish-2-capture.ts`, run on the build before the change and after, phone 844x390 and PC 1280x720): `compare-pc-shots.png` and `compare-phone-shots.png` (before above after: the lance and the ion in flight), `compare-pc-card.png` and the `*-band-card.png` / `*-beyond-card.png` crops, the full screens and the logs.
- **Verified:** unit tests for the falloff line (`tests/unit/falloff-views.test.ts`), the two shot looks (`tests/unit/projectiles-render.test.ts`) and the sound (`tests/unit/combat-polish-audio.test.ts`: the hostile mapping, every cue exists, fresh shots only and nearest first, the pool and gaps through the director, your guns at least 3 dB over a hostile voice with its hit and 6 dB over the voice alone, the release voices longer and heavier than the fire voices); in the browser captures the card's percentage matched the domain's falloff at the distance read in the same frame (65% at 195.6, 70% at 191.3), no page errors. `npm run check` on the final tree: 2347 of 2347 tests, exit 0 (two earlier runs under heavy machine load timed out on 4 to 9 slow tests that also time out on the base commit under that load and pass alone); `npm run build` passed.
- **Not verified:** nobody has heard the new voices (rendered offline only; the near miss is a port of the browser synth, close but not the browser's own render); no real phone; the on-screen card still sits over your ship when the target is close to your left, as before this change.

## 2026-12-14 — Combat: sounds, hit feel, projectiles and AI flight merged; Play build v80, on itch

Owner asks (2026-12-13): "combat needs more oomph… more meaningful with each hit, and each weapon to have unique appropriate sound effects"; "projectiles should have longer more obvious framerates and not fly to fast, they should all travel far and lose damage the farther it is near the edges"; "ai ships shouldnt be able to strafe unless they have special equipment to do so, they should fly like a player would". Four branches merged (their own entries below): `m7-combat-oomph-audio`, `m7-combat-oomph-hits`, `m7-ai-flight` (save schema 36), `m7-combat-projectiles` (save schema 37). Owner listening page for the sounds published privately (claude.ai artifact CZA7tigbD3DRgN1ccPqRis).

- **Verified:** `npm run check` on the merged branch (ddd0f2a): 2322 of 2322 tests, exit 0; `npm run build` passed; the Play page's packed build served locally loads with no console errors and fetches its sounds, voices and art. Pushed to itch (`mountaindrowner/beltbound:html`, version `0.27.0-play80`).
- **Not verified:** nobody has played or listened; no real phone. One deviation from the owner's words, recorded in DECISIONS: hostiles open fire only inside their range (their shots still fly on and weaken), because firing to 1.4x range made three boss telegraphs wrong and two bosses unbeatable. Known older bug found: a scripted boss left in flee after a leash return never fires again (NEXT).

## 2026-12-13 — M7-COMBAT-PROJECTILES: slower, visible shots that fly far and weaken at the edges (candidate)

Owner, 2026-12-13: "projectiles should have longer more obvious framerates and not fly to fast, thy should all travel far and lose damage the farther it is near the edges". Branch `m7-combat-projectiles` from 463f782, with the session branch (M7-COMBAT-OOMPH audio and hits, M7-AI-FLIGHT, 42ca648) merged in; not merged back, no Play build. Decisions and the lead's reading in DECISIONS 2026-12-13. No human has played it.

- **Shots in the air.** Every gun shot is a projectile in the simulation (`src/domain/shots.ts`, `systems.shots`): rolled and given its damage when fired, aimed where the target will be, landed on arrival (`ShotLanded` then `HostileHit`/`ShipHit` that tick; `ShotMissed` as a miss goes by). A miss, or a hit whose target is gone, flies on to its gun's reach. Missiles, wing fire at freighters and structures, and escort turrets are unchanged.
- **Numbers** (content; all candidate):

| Weapon | Speed (u/s) | Full-damage range | Reach | Damage at reach |
|---|---|---|---|---|
| Autocannon | 240 | 160 | 224 | 40% |
| Pulse laser | 300 | 190 | 266 | 40% |
| Ion cannon | 200 | 175 | 245 | 40% |
| Railgun | 380 | 280 | 392 | 40% |
| Plasma lance (one blob every 9 ticks) | 180 | 150 | 210 | 40% |
| Hostile guns (opens fire inside its range) | 200 | e.g. 150 | e.g. 210 | 40% |

- **Your guns open fire to their reach; hostiles only inside their range** (their shots still fly to their reach and weaken if you break away), so "get beyond 150" and the other boss telegraphs stay true.
- **Save schema 37** (on top of M7-AI-FLIGHT's 36) with a v36 migration (nothing in the air) and fixture `tests/fixtures/save-v36-jackal-trading-fire-with-skirmisher.json` written by the schema 36 build (the older v35 one loads through both migrations); invalid shots refused on load; jumps and docking clear the air.
- **Drawn from the simulation** every frame (`src/render/projectiles.ts`, `drawShots` in `src/render/flight-scene.ts`): each gun its own animated look and trail, your shots a little bigger; Reduce motion holds the first frame. The old fire-time bolts are gone.
- **Balance** (`tools/balance/ttk.ts`, the merged session branch 42ca648 → this branch): duels within about ±0.5 s (ch1 Kestrel AC vs skirmisher 10.5 → 10.8 s; ch3 Jackal AC+PL vs shield frigate 28.4 → 28.6 s; AC+ION 37.4 → 37.9 s). Bosses quicker: Breaker ch3 Jackal AC 5.9 → 4.8 min, AC+ION 5.1 → 3.8, AC+PL 3.1 → 2.4; Crownbreaker ch4 Jackal AC+PL not beaten → 5.4, Shade AC+PL+ION sink+shield+armour not beaten → 11.3 (the others as before); Comet Maw ch4 Jackal AC+PL 10.7 → 8.6, ch5 AC+AC 10.0 → 7.4, Shade PL+PL+PL not beaten → 12.2; Glassmother the same or up to 2 minutes quicker. The Breaker test pilot (`fightFlagship`, AC+ION) wins in 5.4 minutes (5.9 before), inside its 5 to 8. With hostiles firing to their reach (the first try, before the merge) the Breaker and the Comet Maw were mostly not beaten; that is why hostiles open fire inside their range. `npm run balance` was run once before the merge (commit ec53b3a): hunter kill times skirmisher 11.4 → 8.9 s, gnat 3.6 → 2.0 s, runner 11.5 → 10.1 s against the committed report, which is many tickets old (57fe8be), so its other changes are not this ticket's alone; the outputs were not committed (copy in the session scratchpad).

### Verified
- On the merged result: `npm run check` passed (validate:repo, typecheck, lint, content, art compile, 179 test files, 2322 of 2322 tests, no timeouts this run); `npm run build` passed. Before the merge a full run had 7 timeouts on a loaded machine (chapter 5, docking, hangar, Magitech R2, ship life), all passing alone with a longer timeout as a diagnosis.
- New tests: `tests/unit/shots.test.ts` (12: reach, falloff, speeds, beats, flight time, lead, `ledDistance`, hit and miss aims, drawing points, serials and the cap), `tests/integration/projectiles.test.ts` (13: arrival timing and event order, a miss flying on to the reach, a gone target, determinism, falloff at 200 for the autocannon (62.5%), nothing fired past the reach, hostile `ShipHit` on arrival, hostiles open fire only inside their range and weaken on a pilot breaking away, the lance's 9-tick beat, a save mid-flight round-trips and plays on the same, the v36 and v35 fixtures load with nothing in the air, bad shots refused, jumps and docking clear the air), `tests/unit/projectiles-render.test.ts` (9: looks, frames, Reduce motion, the drawn head eased off the muzzle and onto a turning target).
- Capture `tools/qa/m7-combat-projectiles-capture.ts` against the built game at 844x390 (touch, 2 device px per CSS px) and 1280x720: a four-gun battery (autocannon, pulse laser, ion, rail) at 150, the lance with an autocannon at 140, a long rail shot, a live skirmisher trading fire at 130; 12 frames 90 ms apart each with a shot log, and a miss still. Evidence `docs/testing/evidence/m7-combat-projectiles/` (`playtest-log.txt`, `weapons.md`); best frames `phone-battery-4.png` (pulse in flight, a miss passing under), `phone-hostile-3.png` (a hostile diamond coming in, an autocannon slug going out, a damage number), `pc-battery-miss.png` (an ion orb flying on through the wreck of the pirate it was fired at). No page errors.

### Not verified
- A real phone and human play. Not listened to: hit sounds follow `HostileHit`, `ShipHit` and `ShotLanded`, which now come on arrival (the audio code is unchanged; a gun's fire sound still plays as it fires).
- The target card and reticle do not show the falloff share. Moved test bounds are listed in DECISIONS 2026-12-13.
- Known looks: the lance blob and ion orb read alike; a miss beside the Jackal-shaped skirmisher can graze its claws; the long rail shot can pass under the target card on a phone.

## 2026-12-13 — M7-COMBAT-OOMPH audio: a sound of its own for every gun, and every hit heard (candidate)

Owner, 2026-12-13: "lets work on the combat oomph factor, i want it to feel more meaningful with each hit, and each weapon to have unique appropriate sound effects". Sound side, branch `m7-combat-oomph-audio` from 463f782; not merged, no Play build. Presentation only: no game rule, content other than `content/audio.json`, or save change. All sounds are synthesised in code (no PixelLab, no paid call, no new package) and are candidates; **no person has heard them yet**.

- **A fire voice per gun** (`src/audio/weapon-voice.ts`, pure and seeded, rendered into buffers like the cannon body and the humstone shimmer; cues `combat.fire-<family>[-<edition>]`). Autocannon: a hard mechanical chug with a bolt clack and a brass casing tick. Pulse laser: a short clipped zap that drops in pitch, cut off sharply. Ion: a brief charge-up whine, then a crackling electric snap. Railgun: a rising capacitor whine, a supersonic crack and a long heavy tail. Missile rack: a launch thump, then a rocket hiss that trails off. Plasma lance: a searing hiss with a saturated roar under it. These replace the old shared cannon "body" on the shot cues (it now lives inside each fire voice as its low end, so there is still one low end per shot); the recorded PixelLab shot samples still play on top. The humstone shimmer on conjured shots is unchanged.
- **Editions are heard** (same instrument, different tone and level, `EDITION_TONE` and `EDITION_LEVEL`): Heavy lower, longer and fuller, played louder (×1.22); Precision higher, tighter and brighter at the standard level; Efficient lighter, softer and duller, quieter (×0.72). A missile launch takes its rack's edition.
- **Every hit on a hostile is heard** (`combatLayers` in `src/audio/routing.ts`, played by `src/app/audio-director.ts`): the gun's impact (`combat.impact-<family>`, or the `-light` form for a tick) plus the surface — shield resist, armour deflect, or a hull clank on bare hull (a clean hull hit used to be silent). The size follows the hit's share of the hostile's full shield and hull: a tick under 3%, solid, heavy from the crit share in `src/render/hit-juice.ts` (12.5%); railgun and missile hits are never ticks; a heavy hull hit adds a metal crunch. A hostile crossing 25% hull groans once. Creatures (organic hulls) get no metal sounds; the Maw keeps its own cue. The gun is the one that did the most of the hit's damage (from `guns`), a spell's by its damage type, a missile's own hit the rack's.
- **Hits on you** (`incomingLayers`): the biggest hit in a frame adds a layer by what struck you (kinetic, energy, blast), at three sizes; a big hit adds a deep heavy thud; shield-only hits are quieter. Louder than before on hull hits (about +12 dB on a big one).
- **Mix:** per-cue gaps (shield resist 650 → 300 ms, deflect 450 → 250 ms so repeated hits are heard; new cues 120 to 600 ms), per-cue voice limits (two impacts at once, one crunch, groan or heavy thud), at most two impact layers a frame (the biggest first, the second softer), a seeded ±8% level variation and the rendered variants' pitch, length and tone jitter. The mixer groups and the music and dialogue ducking are unchanged; the player's shot stays at least 3 dB over a hostile's shot and hit (the M6-COMBAT-03 rule, now checked with the fire voices and every edition except Efficient, which is quieter on purpose).
- **Listening page:** `docs/testing/evidence/m7-combat-oomph-audio/listen.html` with 99 mono MP3 clips (2.5 MB) rendered offline from the same recipes and rules by `node tools/audio/oomph-clips.ts`: fire before/after for each gun and edition, impacts per gun on shield, armour, small and big hull, the groan, six hits you take, and a 4 s fight burst per gun (before: old rules; after: the real `AudioDirector`).
- **Engine:** `src/platform/audio/web-audio-engine.ts` now plays any rendered voice in a cue's `body` (not only the cannon families), warms them after the first touch, and walks four variants for weapon voices (six for the cannon).
- **Verified:** `tests/unit/combat-oomph-audio.test.ts` (17 tests: every gun and edition's fire cue and level, the frame loop and missile launch, render properties, six distinct voices, edition tone, every hit kind's layers, tiers and floors, thinning, the groan once, incoming kinds and sizes, gaps and voice limits, the director under a burst, the 3 dB rule). Old expectations updated: a clean hull hit was silent and is now `combat.hull-clank` (`tests/unit/audio-samples.test.ts`); shot cues no longer carry the cannon body, the fire voices do (`tests/unit/cannon-body.test.ts`); the frame loop's fire now names its fire voice (`tests/integration/firing-arcs.test.ts`). `npm run check`: repo, types, lint, content and art passed; tests 2201 of 2223 under heavy machine load (other agents' balance runs and browsers, load average about 20 on 4 cores), all 22 failures time-outs in domain, docking, save and art tests this ticket does not touch; rerun on their own 260 of 264 passed, the last four (three in `chapter5.test.ts`, the hull-arcs file check in `magitech-r2.test.ts`) still timing out at their own 30 and 60 s limits under the same load (`validate:content`, which checks the hull-arcs file, passed). `npm run build` passed. Rendered levels (in the listening page): standard fire within 1 dB of before; a big hull hit near shot level, a tick about 10 dB under it.
- **Not verified:** no person has listened; not heard on a phone speaker; not tried in the browser (`qa:capture` not run for this ticket). `combat.near-miss` is recipe-only and left out of the burst clips. A charged volley's release still plays the gun's generic shot cue; hostile gun fire is still one cue for all hostiles. Written against today's hit events; the slower real projectiles (another agent) keep the event shapes, so the impacts move to the moment a shot lands without change here.

## 2026-12-13 — M7-COMBAT-OOMPH hits: every hit lands with a flash, a push, its own impact and a number (candidate)

Owner: "lets work on the combat oomph factor, i want it to feel more meaningful with each hit, and each weapon to have unique appropriate sound effects". This is the visual half (branch `m7-combat-oomph-hits`); the sound half is a separate ticket. Render only: built from the hit events the game already sends, no rule, content or save change; the impacts are keyed to the hit, not the shot, so they hold when shots become travelling projectiles (M7-COMBAT-PROJECTILES). A hit's size is its share of the target's shield plus hull (that pool capped at 400 points), in tiers; everything scales off it. Design choices in DECISIONS 2026-12-13.

- **On the hostile:** a pale silhouette flash on a hull hit (white and two frames on a big one; at most three a second), a 1 to 3 px stagger along the shot (heavy guns a pixel more; drawn only), and the gun's own impact from a white-hot contact pop: autocannon sparks thrown back and a tumbling chip; pulse laser a cross flare burning down to a scorch mark; ion an arc that crawls over the hull and forks; railgun streaks sprayed out of the far side; plasma a molten splash and a glow that cools; missile a blast ring and debris; armour a ricochet streak. Shield hits mark the bubble, never the hull.
- **Hurt hulls:** the existing smoke under 60%, sparks under 35%, small flickering fires under 15%, from each hull's ember and leak points.
- **Damage numbers:** small pixel numbers; quick hits on one target merge into a running tally; shield teal, hull pale, deflected grey, a crit gold and twice the size. Settings > Damage numbers (device setting, on by default).
- **Bars:** the target card gains a shield line; card and wing bars drop at once and leave a pale chip that drains a moment later.
- **Hits on you:** a coral (hull) or violet (shield) band on the screen edge toward the shooter, shake 1 to 4 px by share inside the Screen effects and Reduce motion rules; your ship's own hit reflex kept.
- **Hitstop by share:** none for small hits, up to 4 frames for a huge one, inside the old limits; a 1 px view kick on big hits. Off under Reduce motion and with Screen effects off.
- **Budget:** one pool of 260 particles (reused, dropped when full), 8 numbers, 2 edge bands.
- **Verified:** `tests/unit/hit-feel.test.ts` (17 tests: shares and tiers, each gun's impact distinct, palette-only whole-pixel drawing for every gun, flash and stagger limits, numbers merge and cap, chip, shake and edge band, hit sources, scaled hitstop, pool caps, Reduce motion and the numbers switch). Headless Chromium (production build, combat tester, keyboard and mouse) at 844x390@2 and 1280x720: each gun on two Red Wake skirmishers, a worn corvette, hits on you, no console errors; evidence `docs/testing/evidence/m7-combat-oomph-hits/` (`tools/qa/m7-combat-oomph-hits-capture.ts`; best to look at: `sheet-phone.png` one row per gun, `hits-pc-railgun-3x.png` the white flash and a gold crit, `full-phone-plasma.png` the target card's chip, `hurt-pc-3x.png` a burning corvette). Frame cost in a busy fight (five guns on four skirmishers): our hit-feel drawing averaged 0.08 ms a frame at 844x390@2 and 0.07 ms at 1280x720 (single-frame peaks 5.3 and 6.6 ms, cause not pinned: a garbage-collection pause or the loaded machine), particles peaked at 125 of 260 with none dropped, numbers at 3; the whole scene update was p50 3.8 / p95 13.2 / p99 17.7 ms (phone size) and 3.8 / 10.0 / 14.5 ms (PC) in headless Chromium on a shared, loaded machine (frame interval p50 23 ms, so not a 60 Hz measure, and no same-fight run without the hit feel to compare). `npm run check`: typecheck, lint, content, art and 2197 of 2223 tests passed in the full run on a heavily loaded machine (load average 13 to 17); the 26 failures were all timeouts in 9 files untouched by this ticket (chapter 2 and 5, docking, the Ninth, random encounters, Magitech R2, ship FX, ship life, sprite light), and all 188 tests in those files pass when rerun alone. `npm run build` passed.
- **Not verified:** no human has played it; not on a phone or by touch; the frame cost on a phone (headless numbers on a loaded machine only); no GIF (no encoder in the project; frame strips instead). All candidate.

## 2026-12-13 — M7-AI-FLIGHT: hostile ships fly like a player; side thrusters only with the equipment (candidate)

Owner: "Also ai ships shouldnt be able to strafe unless they have special equipment to do so, they should fly like a player would". Branch `m7-ai-flight`. **Candidate: no human has played it.**

- **The flight.** Every hostile that flies a hull now moves with your own flight step and that hull's handling (turn rate and ramp, thrust and brake along the nose, momentum), at its own top speed. It only drifts sideways. Code: `src/domain/hostile-flight.ts`; rules in DECISIONS 2026-12-13.
  - Fixed guns (skirmisher, gnat, runner, patrol corvette) make attack runs: nose on to fire, break off past you, come about. Sit on one's tail and it turns to fight.
  - Turrets and broadsides (missile raider, shield frigate, Breaker, Crownbreaker) circle with the nose leading.
  - The Breaker's ram lines up, then drives down its nose.
- **Side thrusters only with the equipment.** Only the Red Wake runner (Shade hull) can kick sideways: your kick and cooldown, only when your charged volley is about to go, your nose is on it, or it breaks off a run. An enemy can be given its own `strafe` in `content/enemies.json`; none is.
- **Exempt:** creatures and fauna, the Glassmother and its limbs, Meridian beacons and sentries keep their own movement. Colony turrets and scripted structures do not move.
- **Save schema 36:** each hostile's velocity, spin, throttle and thruster cooldown. Older saves load with every hostile at rest (fixture `save-v35-…-mid-fight.json`).
- **Look:** thrust shows when it accelerates, turn puffs when it turns, side puffs only on a real kick (`src/render/hostile-life.ts`, `hostileEngines` in `src/render/flight-scene.ts`).

### Verified
- New tests: `tests/unit/hostile-flight.test.ts` (19), `tests/integration/hostile-flight.test.ts` (24: each of the 8 flown enemies reaches and engages a still and a circling Kestrel and never fires off its arc; fixed guns make 3 or more passes; no sideways growth without thrusters; the runner kicks at most once per cooldown; the rocks; determinism; exemptions; content validation), `tests/integration/save-v36.test.ts` (5: the v35 fixture and every older fixture load at rest; bad flight fields refused).
- `npm run check`: everything before the tests passes (repo, typecheck, lint, content, art compile). The tests ran 2250 of 2254. Four timed out on a loaded machine (load average 8–10 on 4 cores): the docking line-up, the R2 hull layer and two ship-life tests, all in files this change does not touch. Run alone with a longer timeout, as a diagnosis only (the check was not changed), those three files pass 84 of 84.
- `npm run build` passes.
- Boss and scripted fights: all seven targeted tests pass (Breaker phases, Kade's fight, Crownbreaker shield wall, losing is never final, the toll fight). The scripted Breaker fight takes 5.8 min (5.5 before; the test's bounds are 5 to 8).
- Boss time to kill, minutes, before → after (`tools/balance/ttk.ts`, `docs/testing/evidence/m7-ai-flight/ttk-{before,after}.md`):
  - **Breaker:** ch3 Jackal AC 5.7 → 5.9; AC+ION 3.7 → 5.1; AC+PL 2.4 → 3.1; AC+PL+spot PL 2.1 → 2.3; Shade AC+PL+PL 2.3 → 3.0; with sink and shield 2.4 → 3.1, 1.6 → 1.9, 1.8 → 2.2.
  - **Crownbreaker:** RAIL+PL 2.7 → 3.4 (now 1 retreat); +spot MSL 2.4 → 2.8 (1 retreat); Shade 3.0 → 2.9. The autocannon fits are not beaten, as before.
  - The comet-maw and the Glassmother (exempt) are unchanged.
- Duels (pilot holds): kill times are within half a second in nearly every cell. You take less damage from fixed-gun ships, which now make passes. For example, ch1 Kestrel AC: runner −36% → −27%, patrol corvette −94% → −74%. The ch2 Kestrel AC+shield beats the corvette in 41.5 s (28.0 before).
- 24 seeds × 90 min (`node tools/balance/run.ts 24 90`; `balance-24x90-{before,after}.md`): the economy is the same to within 0.1%. The hunter kills faster (skirmisher 9.5 → 6 s, runner 9.5 → 6.1 s, gnat 2.1 → 2.4 s); the colonist's kill times are unchanged.
- `tests/integration/dodge.test.ts` passes (one setup tick moved; DECISIONS).
- Browser (`tools/qa/m7-ai-flight-capture.ts`, combat tester, unarmed Kestrel, 16 s per foe): the old builds' foes slide in perfect circles. The new ones fly attack runs, and the Sifter circles nose-first. Closest passes: skirmisher 53, gnat 42, runner 64, Sifter 109. No page errors. Evidence `docs/testing/evidence/m7-ai-flight/`; best: `trails-before-after.png`, `after-runner-4s.png`.

### Not verified
- No human play, no phone. The bosses, the patrol corvette and the shield frigate were not captured in the browser, only in the sim tests and the tables.
- The full `npm run balance` (100 seeds) was not rerun.
- The balance harness's strafing pilot now loses to the Sifter (Needle AC+AC). It chases at full throttle without braking, and the two circle just outside its gun range. The holding pilot still wins in 6.8 s.
- Why the shield frigate lands fewer shots on a strafing pilot (about 70% before, 17–39% now) is not found.
- Why the hunter agent kills faster is not looked into.
- Not merged with `m7-combat-projectiles`, which may also take save schema 36.

## 2026-12-13 — Play build v79 uploaded to the owner's itch.io page

Owner: "give me the itch" then "cant you upload?". The v79 build (the Play page's packed copy: voices and sound effects bundled, 459 files, 91.6 MiB, `beltborn.html` renamed `index.html`) was pushed with butler v15.32.0 (official itch.io download) to `mountaindrowner/beltbound`, channel `html`, version `0.27.0-play79`: upload #21402659, build #2703833, state completed, listed first. The owner's earlier upload (`beltborn-0.27.0-p1-itch.zip`, 2026-12-05) is untouched.

- **Verified:** the staged folder served from a subfolder as `index.html` in headless Chromium: no console errors, sound packs, voices, talk frames and intro art fetched. itch's API reports the build completed and the upload as type html.
- **Not verified:** the itch page itself (this environment cannot open mountaindrowner.itch.io), so whether the page plays the new upload in the browser or still the old one. If the old one still plays: Edit game, Uploads, tick "played in the browser" on `beltbound-html.zip` and remove the old zip.

## 2026-12-13 — Intro text as one-caption subtitles in a fixed box; Play build v79

Owner, after v78: "How can we improve this / Maybe limited size text boxes with less text?" The intro plate now shows one caption at a time, like subtitles, in a box of one size for the whole intro (the tallest caption's height, two lines). A caption is one line of a beat; a line over 16 words is split at its sentence ends or colon (`captionsOf`, `src/render/intro-script.ts`). The words are unchanged: no beat's text was edited (the approved-text test still holds them byte for byte). Each caption types, then holds for its reading time (700 ms + 260 ms a word, at least 2.4 s and 0.9 s after typing); a tap finishes the caption, the next tap shows the next one, a tap on the last moves on. The scene moments are now timed to the words they show (`phraseTypedMs`): the gates fail 0.9 s after "Then the gates failed", the stamp lands on "The contract is void.", the three transit call-outs appear as "Kestrel survey-miner", "claim transponder" and "called PIP" type. The film band is the plate's measured height, so picture and box sit centred together (`filmFit` `bandMin`). Untouched run: 99.3 s (was 92.8 s).

- **Verified:** `tests/unit/intro.test.ts` (captions rejoin into each beat's text, none over 115 characters, tap and timing rules, words-synced moments) and `film-fit.test.ts`; headless Chromium at 760x318@3 (largest and default text), 844x390@3 (largest) and 1280x720: one plate height through every caption checked, plate below the picture, no console errors. `npm run check`: 2205 of 2206, the one failure the known ship-life timeout under load (passes alone); `npm run build` passed.
- **Not verified:** the owner's iPhone.

## 2026-12-13 — Intro plate never covers the picture, even with large text; iPhone text inflation off; Play build v78

Owner's iPhone screenshot after v77 (inside the Claude app, landscape): the plate's type was far larger than designed and the plate was lifted over the picture. Two causes, both fixed: (1) iOS enlarges page text in landscape unless `text-size-adjust` is set; `html, body` now set `-webkit-text-size-adjust: 100%` (`src/ui/hud.css`), so the game's own text-size setting decides sizes on iPhone (this affects all in-game text in landscape on iPhone, to the designed size); (2) when the text did not fit the band at the smallest allowed type, the plate was lifted over the picture. Now `filmFit` takes the band the plate needs and the picture shrinks above it (`src/render/film-fit.ts` `bandMin`, `PixelCanvas.setFilmBand`, `FrontEnd.fitPlate`).

- **Verified:** headless Chromium as a touch phone at 760x318@3 (the owner's view) and 844x390@3, with the largest text size and the default: the plate starts below the picture on h1, h4 and slide 01; no console errors. `npm run check`: 2203 of 2204, the one failure the known ship-life timeout under load (passes alone); `npm run build` passed.
- **Not verified:** the owner's iPhone itself (WebKit's text inflation cannot be reproduced in Chromium).

## 2026-12-13 — Intro text below the picture on real phones; Play build v77

Owner, on a phone after v76: "It's still happening during the mobile game. It's still covering the whole image." Cause: the film frame (M7-INTRO-LAYOUT) needed at least 330 CSS px of height at one CSS pixel per art pixel; a real phone in landscape loses height to the browser bars or the app frame (often 230 to 320 px), so it fell back to the old overlay. `src/render/film-fit.ts` now lets the picture shrink below one CSS pixel per art pixel (a whole number of device pixels when that gives at least 3/4 of the ideal size, otherwise the ideal), so the plate never covers it; portrait lifts picture and plate towards the middle. Tests in `tests/unit/film-fit.test.ts` cover 11 phone views (browser bars, short and small screens).

- **Verified:** headless Chromium as touch phones at 844x300@3, 800x290@2.625, 844x230@3 and 667x260@2: the plate starts below the picture on h1, h4 and slide 01, no console errors (scratch screenshots, not committed). `npm run check`: 2203 of 2204, the one failure the known ship-life timeout under load (38/38 alone); `npm run build` passed.
- **Not verified:** the owner's own phone and browser; a portrait phone (the game shows its own screen there before the intro).

## 2026-12-12 — M7-INTRO-LAYOUT: the story pictures whole, the text in a band below (candidate)

Owner, 2026-12-12: "Text box totally covers the story frames". Branch `m7-intro-layout` from 3b51a8d; not merged, no Play build. Render and UI only: no game rules, content or save change.

- **Film frame.** While a beat shows a painting (h1 to h4 and slides 01 to 05, when the art is loaded) the intro canvas switches from the cover fit to `filmFit` (`src/render/film-fit.ts`, pure): the whole 480x270 painting, uncropped, at the largest whole number of device pixels per art pixel that leaves at least 90 CSS px below it (60 px at the smallest scale), centred across, a small top margin (at most 16 px, only from band height beyond 90), the plate in the band underneath. The sides and band are the scene's own dark field or starfield; the picture's edges dither into it as before. Chosen at the test sizes: 844x390 scale 1 (picture 480x270 at y 10, band 110 px); 740x360 scale 1 (picture at y 0, band 90 px); 1280x720 scale 2 (960x540 at y 16, band 164 px); 1920x1080 scale 3 (1440x810 at y 15, band 255 px). With a fractional device pixel ratio the scale is whole in device pixels (at least the ratio rounded), so pixels stay crisp; the CSS scale is then not a whole number.
- **The plate** fills the band (the screen less the side pads, at least the picture's width, at most 1100 px) and sits 4 px under the picture. `front-end.ts` fits its type once per screen so the longest painted beat fits the band: from the player's text size down to three quarters of it in half-pixel steps, line height 1.45 down to 1.25. 844x390: 12.5 px (h4 in four lines, plate 98 px of 110); 740x360: 10.5 px (h4 in four lines, 79 px of 80); PC keeps the full size (16.1 px at 1280x720, 20.3 px at 1920x1080). The progress dashes move onto the plate's kicker row, right end (they sat on the picture's top-left corner). Typing, tap to finish, Skip and the fades are unchanged.
- **Largest text size:** at 844x390 h4 still fits (plate 101 px, 3 px under the picture). At 740x360 the type cannot shrink below 13.9 px, so the long beats (h4, 01) lift the plate 34 px over the bottom of the picture instead of running off the screen; shorter beats still sit below it. No scrolling.
- **Too short (under 330 CSS px tall) or portrait:** no film fit; the old cover fit with the plate over the picture (640x320 captured). The PIP hand-off (beat 06), the pilot record, the title and the live-drawn fallback scenes keep the cover fit unchanged.
- **Overlays.** `drawBeat` takes the frame's picture position; the moving parts, the gate failure over slide 02, the transit brackets and the HTML call-outs over slide 04 follow the painting (call-out labels measured on its anchors to 0.0 px at all four sizes). h1 to h3 are placed by the same fit, so the dissolves still meet to the pixel. The transit painting is no longer lifted 36 px in the film frame (nothing to clear). Sparks and smoke in the montage stop at the painting's top edge (they used to be clipped by the screen edge; with a margin they would have risen into the dark above).
- **Verified:** `tests/unit/film-fit.test.ts` (8 tests: the example sizes; one CSS px per art pixel on a phone at device pixel ratios 1, 2, 3; the floor band and the fallback below 330 px and in portrait; whole picture on screen, centred, canvas covering the screen and no larger scale possible at ten sizes; every painted beat drawn whole at the fit at any clock; everything drawn after a painting stays on its pixels, the compiled moving-part layers included; the gate disc and the transit call-outs at the painting's offset, the same relative to the painting as in the cover fit; beat 06 still fills the view). `npm run check` passed (171 files, 2203 of 2203 tests, no timeouts this run); `npm run build` passed. Capture `tools/qa/m7-intro-layout-capture.ts`, evidence `docs/testing/evidence/m7-intro-layout/` at 844x390 and 740x360 (touch, 2 device px per CSS px), 1280x720 and 1920x1080: each painted beat with its line typed (gap under the picture 4.0 px everywhere, no text cut, nothing off screen), slide 04 with all three call-outs, the h1 to h2 dissolve mid-way, beat 06 (cover fit), the largest text size on both phones, a 640x320 screen (fallback); SKIP; no console errors.
- **Not verified:** a real phone; notched phones (the plate keeps the side safe-area pads; the picture is centred and does not avoid a notch). Known looks: slide 05's "Contract void" stamp still lies over the cockpit's upper left (as designed, a stamp across the scene); at scale 1 the "PIP · navigation assistant" call-out runs past the picture's right edge onto the starfield; at 740x360 the type is 10.5 px, small but crisp; on 1920x1080 the plate (1100 px) is narrower than the picture (1440 px) to keep lines readable.

## 2026-12-12 — M7-INTRO-MONTAGE-2: the montage paintings in the intro, with moving parts (candidate)

Owner, 2026-12-12: the right-hand alternates for all four montage scenes, and "parts that were moving almost like in static, like things were frozen but still moving somewhat". Branch `m7-intro-montage` (merged with 24e9a8d first); not merged back, no Play build.

- **Wired like M7-ART-01.** Each `art/pixellab/clean/intro-history/scene.intro.h*.alt.png` copied byte for byte to `art/pixellab/clean/scene.intro.h*.png` (the live ids); provenance records say the alternate is in the game; `npm run art:compile -- --update-hashes`; ART_REVIEW: "owner: alternates into the game as candidates, 2026-12-12", the picks kept as alternatives, unused. Nothing marked approved. The script-drawn scenes stay as the fallback when a painting is missing.
- **Framing.** The four paintings are held still with their top edge at the top of the view (no drift, no tilt), so the tower's roof point and the chimneys stay in view on a phone and h1, h2 and h3 meet to the pixel in the dissolves. Plain dark beside them on wide screens. The h3 camera tilt was for the stand-in and is gone with the painting.
- **Moving parts (cinemagraphs).** The painting holds; a few parts keep moving, slowly, in whole pixels and dither, on the beat's clock (so both layers keep moving through the dissolves). h1: stars twinkle, the town's windows flicker, the river's light runs downstream, the tower window breathes and sparks drift up and fade, the dragon hangs a pixel up, down and along. h2: smoke leaves the three tower chimneys and the tallest city chimney, the airship idles up to two pixels on the wind with its propellers glinting, the humstone lamps and the window breathe, sparks. h3: stars and city lights twinkle, the alien ship's running lights chase, a pulse runs round the gate's eight segments, pulses run down the rocket's fire, shade crawls over the cloud's lit tops. h4: the three lanterns flicker, the stone in her hand and the engine's crystal glow in turn, the book's sigils breathe, the three screens scroll, dust motes turn in the window light. Reduce motion: nothing moves.
- **How.** Layers are cut from each painting's own pixels by `src/render/painted-motion.ts` (`deriveMotionLayer`, run by `art:compile`, deterministic, hashed with the paintings): `cut` layers (the dragon, the airship, the screens' traces; the painting filled in behind them) and `tint` layers (one palette colour on the pixels a colour test picks: stars, lights, violet, flame). `src/render/intro-painted.ts` draws them through a 4x4 ordered dither mask, plus a few palette pixels for sparks, smoke and motes.
- **Frame cost.** Microbenchmark of the drawing alone (headless Chromium, 200 frames): 0.02 to 0.20 ms a frame with motion at phone and PC sizes. In the capture, frame pacing on h1 and h4 is a steady 16.5 to 16.7 ms mean, worst 17.6 ms (headless; not a phone).
- **Verified:** `tests/unit/painted-motion.test.ts` (14 tests: the alternates byte for byte under the live ids as candidates; h1 to h3 line up; every layer compiled, deterministic, palette tints; the patch behind a cut keeps the painting; the dragon and airship whole against their sky; the tower window, chimney tops, the gate's eight segments, the screens, the lanterns, crystal, stone and book checked against the compiled pixels; held still top edge up; Reduce motion draws nothing; whole pixels and palette colours; no layers, no throw). `npm run check` passed (170 files, 2195 of 2195 tests; `validate:content` now counts a motion layer as covered by its painting's provenance record); `npm run build` passed. Capture `tools/qa/m7-intro-montage-2-capture.ts`, evidence `docs/testing/evidence/m7-intro-montage-2/` at 844x390 and 1280x720: each painted scene full and as two canvases 500 ms apart (153 to 1,631 pixels change), a six-frame strip each, the h1 to h2 dissolve mid-way, Reduce motion canvases identical, SKIP, no console errors.
- **Not verified:** a real phone (frame cost there; how subtle the motion reads in daylight); owner's view of the motion. Known looks: on a phone the long h4 line's plate covers the book and the lower screen; on PC the right edge of h4 (the amber readout) is cropped; the h3 alien ship is small (the owner's chosen alternate); the rocket holds its place (its fire moves, it does not climb).

## 2026-12-12 — M7-INTRO-MONTAGE: the homeworld's history before slide 01 (stand-in art, candidate)

Canon ledger C4, phase C. Four beats now play before `scene.intro.01-reach`; the six approved slides are unchanged word for word, and every existing timing constant is the same. Branch `m7-intro-montage`; not merged, no Play build.

- **The changing of things.** h1 to h3 are one composition: the same hill, the same tower on its shoulder, the same single moon. h1 *The homeworld*: dusk, a wizard's stone tower with a violet humstone window, a walled town with a keep, forest, a winged creature crossing the moon. h2 *The workshops*: the tower has grown a brass annex, two chimneys, pipes and a gauge; a city of spires and workshops with smoke, humstone lamps on the wall, a sigil on the engine house wheel, an airship. h3 *First contact*: night, a launch gantry where the town was; a small ship lifts on violet fire and the camera tilts up into the stars, to an older, larger crystal ship (Quor build) waiting by an ancient gate ring (echoing slide 02's ring, not named). h4 *The neighbours*: a shared workshop, a human wizard-engineer with an open sigil book and a floating humstone beside a Quor engineer with a brass tuning fork and a readout, one engine between them, a sigil and two gauges.
- **Morph.** h1 to h2 and h2 to h3 dissolve in place: the old scene is drawn at its end pose and the new one is laid over it through a 4x4 Bayer dither mask rising from 0 to 1 over 1.1 s (`MORPH_MS`), with no fade to black; the camera pan carries across the cut. h3 to h4 and h4 to 01 use the normal fade. Reduce motion: hard cuts, no camera moves, the ship shown already up. The pure timeline gained a `morph` flag per beat and `IntroView.morph`; tap and SKIP work as before, including mid-morph. Because the dissolve goes through `drawBeat`, it works unchanged once paintings replace the stand-ins.
- **Art is stand-in.** `src/render/intro-history.ts` draws the four scenes in script from the palette (pixel rules: whole pixels, palette colours, dither only). They are candidates until owner-approved paintings arrive; a painting (and its `.fg`) dropped into the bespoke path replaces a scene automatically.
- **Sound.** Three new synth cues in `content/audio.json`: `intro.chime` (h1), `intro.clank` (h2), `intro.launch` (h3 lift-off). h4 has no cue.
- **Length.** Intro timeline untouched: 55.2 s before, 92.8 s after (h1 8.6, h2 8.7, h3 9.7, h4 10.9 s; measured untouched in the browser: 92.5 s). The montage beats hold their read pause at most 4 s (`readMaxMs`) to stay under 95 s.
- **Capture scripts that counted beats from slide 01** now find it by id: `npm run qa:capture` (`tools/qa/capture.ts`) expects all ten beats in order, and `tools/qa/m7-words-02-capture.ts`, `m7-words-03-capture.ts` and `magitech-r2b-intro-capture.ts` skip past the montage. Typechecked and linted, not re-run (owner rule: no `qa:capture` this ticket).
- **Verified:** `tests/unit/intro.test.ts` (approved words, order, bounds, morph chain, Reduce motion cuts, tap and SKIP mid-morph, fair-play words, no em dashes) and `tests/unit/intro-history.test.ts` (palette, routing, the shared composition, determinism, the dissolve); `npm run check` passed except two `ship-life.test.ts` cases that timed out at 5 s under load (another agent's check ran at the same time); rerun alone, 38/38 pass (169 files, 2179 of 2181 in the full run). `npm run build` passed. Capture `tools/qa/m7-intro-montage-capture.ts`, evidence `docs/testing/evidence/m7-intro-montage/` at 844x390 and 1280x720 (each scene, both dissolves mid-way, the hand-over to slide 01, Reduce motion, SKIP; no console errors).
- **Not verified:** a real phone; listening to the three cues; human judgement of pacing; owner approval of the words' placement and the stand-in art. Known looks: the figures in h4 are small and simple; on a phone the text plate covers the lower third, so the scenes sit high.

## 2026-12-12 — PixelLab batch M7-ART-02: the intro's public-history montage, four scenes (candidate, not wired)

Owner-approved, cap 350 (DECISIONS 2026-12-12). Spent 275 in 11 calls, 25 generations each. Balance 4044.1 before, 3769.1 after. The stop line of 3694.1 was never near.

- **What the four scenes show.** A pick and an alternate each, in `art/pixellab/clean/intro-history/`:
  - **h1 homeworld:** a stone wizard's tower with a violet window on a hill, a walled town, fields and forest at dusk, one moon with a small dragon across it.
  - **h2 workshops:** the same hill and tower grown chimneys, pipes and gantries above a city of spires and factories, with violet lamps, sigils on an engine, an airship and smoke.
  - **h3 contact:** the same hill as a launch site: a rocket on violet fire where the tower stood, a city of lights, and a long alien ship beside a segmented ring gate.
  - **h4 neighbours:** a human wizard-engineer with a sigil book and a humstone beside a Klykk engineer at one engine, warm light.
- **How h2 and h3 were made.** Both used the h1 pick as style image and composition reference. Against h1, the global shift is 0,0 and the median drift is 0 px on the traced hill and ridge. The h3 rocket rises inside the old tower's footprint.
- **Rerolls (3, each committed to the manifest before its call):**
  - an aligned h1 alternate, because take 2 came back letterboxed;
  - a stronger h2 city;
  - an h3 that drops the medieval town and puts the ship beside the gate.
- **Records:** manifest committed before the first call. Ledger `docs/testing/evidence/m7-art-02/ledger.jsonl`. Provenance per asset and `art/provenance/pixellab-m7-art-02.md`. ART_REVIEW rows: candidate, pending.

### Verified
- Balance read before and after every call. The ledger sums to the receipts (275).
- Picks are byte-identical to their raw takes: 480×270, opaque, 64 colours.
- Every take checked for the fair-play rule: one moon, no lettering, flags or real places noticed. The Klykk is on model.
- `npm run validate:repo` passes. `npm run build` passes.
- `npm run check`: everything before the tests passes (typecheck, lint, content validation, art compile). The tests ran 2165 of 2168. Three timed out on a loaded machine (load average 8 on 4 cores): docking line-up, ship-life rest pose and the R2 hull layer.
  - The same three files pass, 84 of 84, when given a longer timeout as a diagnosis only. The check itself was not changed.
  - This batch touches no `src/`, `content/`, test or recipe file.
- Evidence: `review-sheet.png` (2×), `alignment.png`, `notes.md` in `docs/testing/evidence/m7-art-02/`.

### Not verified
- Not in the game: wiring and the code side are other tickets, and nothing was seen in the running intro or the dissolve.
- PixelLab terms are still not recorded.
- Weak points:
  - h1's spire tip and h2's chimneys touch the top edge, so a phone clips them;
  - the h3 gate is about the moon's size beside it;
  - the h3 alt's alien ship is small.

## 2026-12-12 — M7-WORLD-01: the Living World Bible 2.0, first three pilots; Play build v74 (candidate)

Owner, 2026-12-12: integrate the five-document Living World package additively, piloting Dock Nine, Cinder and the Broken Armada first. The package is kept verbatim in `docs/design/living-world/package-2026-12/`; what is canon, proposed and open is in `docs/design/living-world/CANON_LEDGER.md` (conflicts C1 to C8 with the choice made); the hidden timeline and reveal gates are in `AUTHOR_ONLY.md`; the chapter map on the real missions is `CAMPAIGN_MAP.md`; DECISIONS 2026-12-12 records the direction. No new gameplay system, no rule or save change (schema still 35).

- **Shared ambience (M7-WORLD-02, merge 8fd266d).** One data file, `content/ambience.json` (overheard pairs, notices, radio lines; each with place, gates, spoiler tier, cooldown), and one pure picker, `src/application/ambience.ts`. Docked: a port board on the People tab (two notices and one overheard exchange). Flying: radio captions 45 to 120 s apart, quiet picks allowed, per-sector pace. Per-sector ambient sound pools. A Chatter setting (Off, Fewer, Normal). Wreck descriptions now show on salvage landmarks. Spoiler gates tested (`tests/unit/spoiler-gates.test.ts`): no line names Earth, ancestry, seeding or prophecy, and "manuscript" only from chapter 3.
- **Dock Nine pilot.** 10 overheard, 5 notices, 5 radio lines; four berth hails (Bay One, Bay Two, The Long Arm, Breakwater Pier); the old cargo cradle landmark; three sounds (latch, cargo motor, vent sigh). Clue M1 at Hollow-17: PIP notes the humstone went sharp a second before the beacon, voiced. Card `docs/design/living-world/pilots/dock-nine.md`; evidence `docs/testing/evidence/m7-world-dock-nine/`.
- **Cinder pilot (M7-WORLD-03).** 23 lines across the Foundry Exchange, Ember Ring and Slag Fields (a Quor tuner, a Klykk pair); two landmarks (the old grade board, the assay mast); four sounds (motor rhythm, conveyor, valve, furnace roar). Clue M2: Tikk-of-Two's count of three early gauge readings with your ship in his lane, after his Ember Run farewell, then PIP (voiced). Tikk's own line is text until his next voice batch. Evidence `docs/testing/evidence/m7-world-cinder/`.
- **Broken Armada pilot (M7-WORLD-04).** 5 sparse radio lines (slower pace), three named evidence wrecks (Recurring Decimal, Carry the One, Partial Sum), three sounds (hull creak, hull tick, sensor ping). Clue M3 at the handshake stage of every Kade route: PIP finds a partial textual match in a digitised manuscript filed under mythology; the manuscript's words stay open. Evidence `docs/testing/evidence/m7-world-armada/`.
- **Speaking portraits (M7-WORLD-SPEAK, 6705230).** Mara (mouth), Brrk (mandibles) and PIP (grille waveform) get two talk frames per expression, 24 hand-edited candidate PNGs from tracked edits (`art/pixellab/talk-frames.json`, `node tools/art/talk-frames.ts`), animated only while a voice clip plays. Reduce motion shows level bars and a teal edge instead. Evidence `docs/testing/evidence/m7-world-speak/`.
- **Play v74:** the artifact holds at most 512 files, so the Play page now also packs the 91 small sound effects into one file served by the same shim as the voice packs (Play page only; the game build is unchanged).
- **Verified:** `npm run check` passed after the speak and core merges (166 files, 2147 tests) and in the agents' worktrees after Cinder (167, 2156) and Armada (168, 2168, build ok); the Cinder and Armada merges were fast-forwards of exactly what was checked. `npm run build` passed. Headless smoke test of the served v74 page: no console errors, no failed requests, a packed sound, a voice clip and a talk frame each load.
- **Not verified:** human play of any pilot; listening to the ten new ambient sounds; the talk frames judged in motion on a phone; old saves already past the home claim do not get M1 (M2 and M3 still arrive).

## 2026-12-12 — Interactive physicality, first three built; Play build v73 (candidate)

Owner, 2026-12-12, approved the paper's first three ("Yes! You totally understood the assignment"). Paper: `docs/design/interactive-physicality-2026-12.md`. Three agents built them; the lead merged them (haptics 363373b, rocks 185e634, stamp 5968083; the stamp merge's routing, ART_REVIEW and map conflicts resolved keeping both sides). None changes game rules or saves (schema still 35).

- **Rocks crack and break (render-only, candidate).** `src/render/rock-break.ts`: two or three seams per rock from the sector seed and rock id; cracks grow along them from the beam's side as the rock empties, a chip flies at each step; at the last unit the rock splits into 2 to 4 pieces that drift, turn and crumble in about 1.1 s. Reduce motion: cracks stay, the end is a two-step crumble in place. Pools capped (3 breaks, 12 pieces, 12 chips). Never on Falserocks, Lurkers, the Worldbreaker's held rock or claim rocks. Cracking rocks no longer darken in tint steps (chosen without asking). Cues `mining.seam-crack`, `mining.rock-break`. Evidence `docs/testing/evidence/m7-phys-rocks/`.
- **Haptics (platform, presentation only).** `src/platform/haptics/` (web Vibration API adapter, no-op where unsupported, a marked seam for a future native adapter; no dependency). Taps only when the matching sound plays, with their own rate limits: clamps lock and Worldbreaker jaws (medium), a hull hit (heavy, at most every 1.2 s), menu selections and HUD tap buttons (selection), seam crack (light), rock break, stamp (medium), lever (heavy). A Haptics switch in Settings, on by default where supported, a device setting (`beltborn.settings.haptics`); iPhone browsers show "Not on this device". Evidence `docs/testing/evidence/m7-phys-haptics/`.
- **Stamp and lever (UI only, candidate).** Selling and accepting a contract drop a pixel rubber stamp (lands at 80 ms, gone by 260 ms) that leaves an ink mark with the ship's clock until you leave the page; words SOLD/SIGNED, Union ports SOLD/FILED, Klykk Mutual SETTLED/OWED (`narrative/passes/2026-12-12-stamp-words.md`). The command fires first; a refused command leaves no ink. Undock is a lever: tap, keyboard or drag past a detent; it slams down and the monitor flickers. Same commands as before; plain buttons kept for keyboard and screen readers; Reduce motion shows the mark and snaps the lever with no travel. Fast selling: about 0.8 ms more per click, no slowdown in tap rate. Cues `ui.stamp`, `ui.lever` (played through the audio director, so the haptics tap on them; checked by the lead). Evidence `docs/testing/evidence/m7-phys-stamp/`.
- **Verified (lead, after the last merge):** `npm run check` passed (161 files, 2098/2098 tests); `npm run build` passed; Play v73 published; headless smoke test of the served page: no console errors, no failed requests.
- **Not verified:** a real Android phone (tap strength; 8 ms may be too short), iPhone (no browser vibration), listening to the four new sounds, phone frame time with cracking rocks, human play. Known looks: the beam marker covers the first crack pixels; on contract rows the ink covers part of the progress line; at 1920x1080 the ink reads small; the lever is icon-sized in the bottom bar.

## 2026-12-12 — M7-ROSTER-03: Murmur, Bell and Vow redrawn; Play build v72 (candidate)

Owner, 2026-12-11, rejected the v71 drawings as "too minimal, too basic ... not symmetrical", and asked for styling after Paul Chadeisson (principles only, nothing of his copied; DECISIONS 2026-12-11). Three agents redrew the hulls; the lead merged them (Bell d12b1cd, Murmur afe1d1b, Vow c044f03).

- **Murmur** 46x31 to 58x42: deeper crescent, ribbed gunmetal spine, sensor dish between the eye-lights, ribbed horns curving in, stepped wing plates with hatches, vents and tiny ports, slatted intakes, engine housings under the rear lip. Horns about twice the size; scan and near-miss moves now 3 px. Evidence `docs/testing/evidence/m7-roster-03/murmur/`.
- **Bell** 36x46 to 48x48 (the class S length cap): a heavy dark-steel octagon frame with violet kept to the crystals (tines in riveted clamps, six cradled ring crystals, heart crystal in a well, rear prism), two mining turrets, crew pod, lit spine, engines. Evidence `docs/testing/evidence/m7-roster-03/bell/`.
- **Vow** 68x78 (unchanged size): framed core with lit amber ports, deep seams, tally lamps, inboard bays and vents; trident on a palm slab between pistons; hydraulic rams and cables on the arms; pods with grilles, heat fins and running lights. The arm swing is three notches; cracks at most 2 px (were 4). Evidence `docs/testing/evidence/m7-roster-03/vow/`.
- **Symmetry:** `tools/art/symmetry-check.ts` (one tool, merged from the three agents; `tests/unit/symmetry-check.test.ts`). All three pass: mask an exact mirror, no failing pairs; the only near-pairs are the ward crystal, which the game lights from the upper left. The old drawings failed (Murmur 24, Bell 48, Vow 183 pairs).
- **Lighting exception:** all three are lit from straight above; a one-step upper-left version read lopsided at 1x. Owner may overrule.
- **Kept:** ids, stats, prices, where sold, the Bell's 1 s deep scan, every ship-life move, collision radii (Murmur 12, Bell 14; contacts flying the Vow unchanged).
- **Verified (lead):** `npm run check` passed (158 files, 2046/2046 tests); `npm run build` passed; symmetry check passes on all three; Play v72 published (14 changed files); headless smoke test of the served page: no console errors, no failed requests. Line-up: `docs/testing/evidence/m7-roster-03/roster-three-redrawn-4x.png`.
- **Not verified:** a real phone in daylight (the dark Murmur), human play, the Glass Shoal Bell wrecks and the Klykk contacts captured one by one, whether the Chadeisson direction becomes the house style for all hulls (owner's call).

## 2026-12-11 — Play build v71 (Murmur, Bell and Vow merged)

All three roster ships are merged on the session branch (Murmur 85820cd, Bell 899f477 after the Bell agent merged the Murmur in, Vow 08a6130 after the Vow agent merged both). One folder holds the drafted gun marks of new hulls (`docs/design/hardpoints/new-hulls/`); the owner's marks file is unchanged (31 hulls; the plan has 34). Ship life gained three cues: the Murmur's side-aware near miss (`flinch`), the Bell's answer to a struck bell (`bell`) and the Vow's `aim`; every other manifest moves as before.

- **Verified (lead, after the last merge):** `npm run check` passed (validate:repo, typecheck, lint, content, art:compile; 157 files, 2035/2035 tests); `npm run build` passed. Play page v71 published (14 changed files); a headless Chromium smoke test of the served page showed no console errors and no failed requests.
- **Sold:** Murmur and Bell at the Freeport only, the Vow at the Foundry Exchange only. Dock Nine no longer sells every hull.
- **Not verified:** human play, phone, sound; the horn flick (2 px) and arm swing read at 1x on a phone; prices (all drafts; the Murmur and Bell agents both suggest the price may be high against the Lantern).

## 2026-12-11 — M7-ROSTER-02-VOW: the Vow, redrawn and flown (candidate)

Branch `m7-roster-vow` (from the session branch at 95184f8). Paper: `docs/design/roster-early-mid-2026-12.md` §2. Owner answers 2026-12-11: Murmur, Bell and Vow first; the Vow at the Foundry Exchange only; no own rule; hand drawn. No save schema change, no new state, `src/domain` untouched. Decisions: DECISIONS 2026-12-11 (the Vow). Evidence: `docs/testing/evidence/m7-roster-vow/`.

- **Drawing, candidate.** `hull.klykk.vow` redrawn by hand at 68x78 (was 52x58): a three-plate hex core, a trident on a ribbed neck, two thick ribbed engine arms with knuckles, banded engine pods with cowls and flared bells (the weak spots "rear arms thin; engine pods plain" fixed). Same id, so Brrk, Tikk, Zekk and the Klykk escort fly it too. Atlas page 0 still fits.
- **Guns and tools.** Drafted marks in `docs/design/hardpoints/new-hulls/vow.json` (the folder the Murmur's merge made the one place for marks of new hulls); seats from `hardpoint-plan.ts`, the main gun from `main-mounts.ts` (no ward cover), arcs and turn point regenerated.
- **Ship life, candidate** (`art/recipes/ship-life/vow.json`, 10 parts, Klykk ratchet). It steers with its arms: a turn swings both engine arms to the outside of the turn a notch at a time, port arm first. On a hard brake both arms ratchet forward. In a fight the trident lifts and points at the threat (a new render-only cue, `aim`). Mining, the tines open and close; idle, they tick in threes.
- **Content.** Medium military, 31,000 Cr, hull 300, shield 210, power 115, speed 128, hold 110; 1 tool, 4 guns, 4 utility; Foundry Exchange hangar; shipyard plan (4 alloy plates, 2 circuits). Name and line kept from the paper after a words pass (`narrative/passes/2026-12-11-vow-words.md`).
- **Balance** (TTK harness, same fit AC+PL+ION with sink, shield, armour; Vow / Tern / Atlas): skirmisher 5.3 / 5.0 / 4.9 s, missile raider 5.9 / 6.2 / 6.2 s, patrol corvette 11.3 / 11.0 / 11.3 s, shield frigate 22.7 / 23.0 / 23.5 s (hull and shield lost 30 / 28 / 26%), the raider pack 14.7 / 15.5 / 15.5 s. Every gun filled with autocannons (Vow 4, Tern 5, Atlas 4): shield frigate 13.8 / 14.5 / 14.3 s. The Vow is the Tern's peer that also mines, for 1,000 Cr more. The economy harness does not buy it (its agents trade at Dock Nine).
- **Tests.** New `tests/unit/ship-life-vow.test.ts` (steering notches, brake, aim either side and from the nose, Reduce motion, idle count, mining). Hull counts are 34 with the Murmur and the Bell; the hangar test names the Vow as sold at the Foundry Exchange only and buys every hull where it is sold (DECISIONS).
- **Checks:** see the commit; in-game capture with `node tools/qa/m7-roster-vow-capture.ts` (production build, frozen page clock), no console errors.

Not verified: no human play, no device. Known: small cracks (at most 4 px) where a pod slides against its arm in a held turn and the warp pose; the main gun covers the lower ward socket in game; the contacts' collision radii were left as they were.

## 2026-12-11 — M7-ROSTER-02-BELL: the Bell, the first roster ship (branch m7-roster-bell, candidate)

The Quor precision miner from the roster paper (`docs/design/roster-early-mid-2026-12.md` §2), built to the owner's decisions of 2026-12-11 (DECISIONS). All art candidate; nothing published.

- **Drawing:** `hull.quor.bell` redrawn by hand (36x46): two crystal tines like a tuning fork standing free above a ring of six separate crystals on steel spokes round a faceted heart, a glowing rear prism; Quor violet ramps only; exactly symmetric. The id is kept, so the Glass Shoal bell wrecks (the Tuning Fork, the Overtone) use the new sprite (seen in game).
- **Anchors and guns:** two mining tools side by side between the tines (hardpoint marks for new hulls, `docs/design/hardpoints/new-hulls/bell.json`), the main gun on the heart (`main-mounts.ts`), exhaust on the prism, three utility, hold 45, no side thrusters.
- **Ship life:** `art/recipes/ship-life/bell.json`, 10 parts, Quor feel (exact steps, no springs). The tuning fork: on the beam the tines spread and shiver on a 0.4 s beat while the ring steps round one crystal at a time; before a warp the tines close to one point and the ring draws tight; a Quor bell struck within 1,500 makes the tines shiver once (`BellStruck` now reaches ship life as `bell`). New in the engine: a part's `bell` move, and optional `phase`/`duty` on mode pulses (other manifests unchanged).
- **Own rule:** deep scans take half as long (1 s), as data on the hull (`ownRule` in `content/hulls.json`, validated in `src/content/load.ts`, counted by `deepScanTicks` in `src/domain/scanner.ts`), shown in the Workshop's advanced stats ("Resonance scanner: Deep scans take 1 s (usually 2 s)"), the hangar summary and the DEEP SCAN button from the same function. No save schema change.
- **Content:** 11,500 Cr, hull 85, Arcshell 130, power 70, speed 140; sold at the Freeport only; shipyard plan `plan.hull.quor.bell` (light bill + 6 humstone, shipyard licence). Words: `narrative/passes/2026-12-11-bell-words.md`.
- **Balance:** `node tools/balance/bell.ts` (`docs/testing/evidence/m7-roster-bell/balance.md`): same mining rate as the Lantern and Mole with the same tools, scans in 1 s (2 s), hold 45 (55, 90), 16 power spare (6, 1); duels as long as the Lantern's, a little more damage taken. `ttk.ts` and `run.ts` were run; neither flies the Bell (fixed loadouts; the agents stay at Dock Nine).

### Verified

- `npm run check`: validate:repo, typecheck, lint, validate:content and art:compile ok; its parallel test run hit only timeouts (7 tests, a different set each run, files untouched by this change among them) with the machine at load 10 to 12 on 4 cores from other sessions; `npx vitest run --no-file-parallelism`: 156 files, 2022/2022 passed. `npm run build` ok. The generated files regenerate byte for byte (STATUS commands below).
- Regenerate after merging: `npm run art:compile`, `node tools/art/hardpoint-plan.ts --apply`, `node tools/art/main-mounts.ts --apply`, `npm run art:compile -- --update-hashes`, `node tools/art/hull-arcs.ts`, `node tools/art/hull-turning.ts`, then `node tools/art/hardpoint-plan.ts --check` and `node tools/art/main-mounts.ts --check`; `npm run art:review` for the review sheets.
- Offline: strips at 1x and 4x, the tuning-fork strip over time, the tour GIF; rest pose identical to the sprite, palette only, Reduce motion within bounds (`bell-moves.txt`). `art:review` sheets looked at 1x and in crops.
- In game (`node tools/qa/m7-roster-bell-capture.ts`, 1280x720 headless): mining, a 1 s deep scan, STRIKE at Glass Shoal and the tines' answer (per-frame trace), no console errors.

### Merged with the Murmur (session branch at 85820cd)

- Both ships kept; 33 hulls. Marks for new hulls in one folder, `docs/design/hardpoints/new-hulls/` (`bell.json` beside `murmur.json`). Ship life keeps the Murmur's `flinch` and the Bell's `bell` move and pulse `phase`/`duty` (signals 23 and 24). The Bell joins the Murmur in carrying its yard's own magic with no R2b signature piece (its stern prism seam is removed). Generated files regenerated with the tools, not hand-merged. Details in DECISIONS.

### Not verified

- **Warp in play:** a lane arrival never shows the tucked pose on any ship (found here, predates this ticket; likely ship life resetting an "off screen" ship on the first frame after a sector change). Offline only.
- Phone layout of the Workshop row and hangar card; device play. Owner review of the art, words and price.

## 2026-12-11 — M7-ROSTER-02: the Murmur, a flown Morrow scout (candidate)

Owner, 2026-12-11: build the Murmur, Bell and Vow first; the Murmur is sold at the Freeport only; no rule of its own; hand drawn. Branch `m7-roster-murmur` (from the session branch at 95184f8). Bell and Vow are on their own branches. No save schema change (still 35).

- **Art, candidate.** `art/recipes/hulls/murmur.json` redrawn by hand to today's rules (46x31): a low dark crescent with lit upper facets and a pale top edge so it reads on the dark sky at 1x, two listening horns on dark hinge roots (cut as moving parts), three baffled intakes a wing with lids that close, two eye-lights at a blunt snout, engines under the rear lip, one violet ward stone. Id kept. Exhaust anchors, gun seats from the planners: one fixed gun at the nose (an agent mark in the new `docs/design/hardpoints/new-hulls/murmur.json`, read after the owner's marks by `readMarks()`), the main gun on the spine (`tools/art/main-mounts.ts`), arcs and the centre-of-mass turn point from their tools.
- **Ship life, candidate.** `art/recipes/ship-life/murmur.json`, Morrow feel (no bounce, nothing else moves, one-pixel surge, one-pixel strafe puffs). **The listening horns:** on a scan pulse they rise and spread, then turn toward each other and back; at cruise they fold flat; a near miss flicks the horn on that side flat; parked, the intake lids close fore to aft and the horns lie down. The near-miss flick is a new optional move (`flinch`) in `src/render/ship-life.ts`: the side the shot passed picks the parts; one pixel for a moment under Reduce motion.
- **Content.** `content/hulls.json`: small, 10,500 Cr, hull 100, Arcshell 90, power 48, speed 170, hold 30, side thrusters, no mining, guns weapon-1 (fixed, nose) and main-1, 3 utility. Sold only in the Freeport hangar (`content/sectors.json`); a build plan in `content/shipyard.json` (2 circuits, 2 glass, the shipyard licence). Words from the roster paper, pass in `narrative/passes/2026-12-11-murmur-words.md`; the line fits the real hangar box.
- **Balance** (`docs/testing/evidence/m7-roster-02/murmur-ttk.md`, the real TTK duel, same fits on each hull): it kills about as fast as the Lantern and Jackal (the guns set the pace; the bare AC+PL Murmur is slower on the patrol corvette, 17.3 s against 12.7) and takes about the Lantern's damage, nearly twice the Jackal's. AC+PL holding: skirmisher -11% hull and shield (Lantern -11%, Jackal -7%), patrol corvette -57% (-39%, -25%); the shield frigate beats a bare Murmur and Lantern but not a Jackal; with sink and shield it beats the frigate at -78% (Lantern -67%, Jackal -45%), -69% strafing. Raiders hit it 70 to 73% of the time (74 to 82% on the Lantern), 56 to 65% when it strafes. It costs 2,500 more than the Lantern for half the hold and no mining; its gains are speed 170 and the strafe. Economy (`node tools/balance/run.ts 10 90`, a 10-seed sweep; the 100-seed sweep no longer finishes in half an hour on this shared machine and was stopped; `docs/balance/` left as committed, the report kept as `docs/testing/evidence/m7-roster-02/balance-report-10-seeds.md`): the miner earns about 20,300 Cr an hour and the contractor 28,100 in the first hour, so the Murmur is about 31 minutes of mining (Lantern 24, Jackal 41). No agent buys it: they trade at Dock Nine and it is sold at the Freeport only, so the sweep is the game without it. Suggested: keep 10,500 as drafted (speed and the strafe are what it sells, and it comes a chapter later than the Lantern); lower to about 9,000 if play shows it is bought only to look at.
- **Tests.** Five tests counted 31 hulls (now 32); the hangar test buys each shop hull where it is sold; the strafe test lists the Murmur; the R2b test names the Murmur as a hull whose magic is its yard's own (no signature piece; DECISIONS); new `ship life on the Murmur` tests (parts, scan, cruise, park, near-miss side and Reduce motion, quiet).
- **Evidence:** `docs/testing/evidence/m7-roster-02/` (README): review sheets at 1x and 4x beside the small ships, the Lantern and the Jackal; the labelled horn timeline; strips, tour and moves; in-game crops of scan, cruise, near miss and parked, and the Freeport hangar row (headless Chromium, no console errors).
- **Verified:** `npm run check`: validate:repo (10,830 files), typecheck, lint, validate:content and art:compile pass; the full suite (154 files, 2014 tests) passes with `npx vitest run --maxWorkers=2`. With the default workers, while the Bell and Vow agents ran their own suites on the same 4-core machine (load 12), two tests ran past the 5 s default timeout (rock-saves v23 load, ship-life rest pose; 3.8 s and 3.0 s alone); nothing failed on an assertion. `npm run build` passes. `node tools/balance/ttk.ts --main-first` runs (24 s). The planners, `art:compile -- --update-hashes`, hull-arcs and hull-turning re-run byte-identical.
- **Regenerate** (shared generated files; on a merge with the Bell and Vow branches, regenerate rather than hand-merge): `node tools/art/hardpoint-plan.ts --apply`, `node tools/art/main-mounts.ts --apply`, `npm run art:compile -- --update-hashes`, `node tools/art/hull-arcs.ts`, `node tools/art/hull-turning.ts`; evidence as in its README.
- **Not verified:** no human play, no device, no sound; motion judged from frames and the life probe. The near miss in game was seen against one skirmisher. Browser emulation is not device verification.

## 2026-12-11 — Play build v70 (ships turn about their centre of mass)

Session branch 71db6f9 (0ae1a74 the pivot change, merge of `m7-turn-centre-tests` c5d17f3) published as Play v70 (artifact 99SGKqtmknEJKorZkW9kMq, version 70). Owner: turning from the back is "really wonky and wobbly"; ships turn about the centre of mass (DECISIONS 2026-12-11). Lead verification: `npm run check` 154 files 2009/2009, validate:repo ok, build ok. Three boss tests failed on the pivot change alone; each was a scripted pilot leaning on the old free stern swing, fixed pilot-side with every bound kept (entry below). Open for the owner: the TTK harness's two-gun Jackal no longer beats the Crownbreaker (its ram dodge from nose-on gets hit; the test pilot still takes 2 ram hits either way); judge the ram in play before any retune. Not verified: no human play or device.

## 2026-12-11 — Boss tests after centre-of-mass turning (branch m7-turn-centre-tests)

The centre-of-mass pivot (DECISIONS 2026-12-11) broke three boss tests; all three were test or harness pilots that leaned on the stern pivot's free shift on a turn. `fightBoss` and the TTK `bossFight` now hold out of reach until a heavy shot is spent instead of turning straight back in; the Crownbreaker sidestep brakes while it swings off the line. No content, bound or assertion changed. TTK boss table rerun: Breaker up to 1.2 min faster; every Maw fit beaten with the stern pivot is beaten again (four had become "not beaten"). Found, not changed: the TTK Crownbreaker rows for the two-gun Jackal AC+PL and AC+PL+spot ION are "not beaten" since the pivot change (its ram dodge, 73 ram hits; DECISIONS). Not verified: no play, no device, no browser capture.

## 2026-12-11 — Play build v69 (all nine stations are ports; Banda and Varga hail you)

Session branch 8b40fa7 (batch 5 merge e69a0f2, hails cb35f1e) published as Play v69 (artifact 99SGKqtmknEJKorZkW9kMq, version 69). With batch 5 (Procession Watch and Farwatch Lab, a second atlas page, a per-port docking view aim used at the Ninth's landing) every station in the paper is a port. Banda's and Varga's docking hails are wired as text, candidate (the owner said "keep going, finish it"; the lead went with the suggested answer; DECISIONS 2026-12-11; `tests/integration/station-hails.test.ts`).

Lead verification on the session branch: `npm run art:compile -- --update-hashes` (no drift), `npm run check` 154 files 2009/2009, validate:repo 10799 files ok, build ok. The built Play page was loaded in headless Chromium from a local server: no console errors, the second atlas page (`sprites-1`) loads. Overview: `docs/design/stations/all-nine-ports.png`.

Not verified: no human play, no device, no sound; motion in frames only. Known: on the Ninth's landing the target card sits over the tower (the view now keeps the tower on screen); a Farwatch courier's route passes near its prompt point (drawn traffic, no collision). Open: Rill's and Quill's hails (batch 5) and the Freeport and Helix Gate board hails are drafts, not wired; voices wait for sign-off.

## 2026-12-10 — M7-STATION-05: Procession Watch and Farwatch Lab as ports, a second atlas page (station batch 5)

The last batch of the paper (`docs/design/stations/station-looks-2026-12.md` §4.8, §4.9) on the Dock Nine system (`docs/design/stations/README.md`). Branch `m7-station-05` (from the session branch at 2706362). No save schema change (still 35), no state added, `src/domain` untouched. Evidence: `docs/testing/evidence/m7-station-05/README.md`. Choices: DECISIONS 2026-12-10 "station batch 5".

- **Procession Watch as a Choir of Routes port, candidate.** `station.choir.procession-watch-port` is 406x539 at scale 1 (the paper's 480 is its long size): a pale lantern hall with teal windows and a violet humstone heart, hung on a steel ring between four Ool sacs on harness struts; six numbered piers, three a side (S, M); First in Line and Second in Line down the procession pier (H); the Long Line, a tether from the north-east sac's crown (C); the singing mast north and the comet telescope. A Glubbi hearth lies at Second in Line. Drawn by `tools/art/procession-watch-port.ts`.
- **Farwatch Lab as a quiet research port, candidate.** `station.farwatch.lab-port` is 375x483: a greenhouse dome over a living garden, a white habitat ring with warm windows, five specimen tanks (the north one violet), a telescope boom, two hydrophone posts; the docking arm south with QUIET APPROACH, four soft cradles (S, M), the Padded Bay on the ring (H) with a Vela Nomad moored, and the Standoff past the buoy (C), a capital broadside on the tether with its engines away from the hydrophones. Drawn by `tools/art/farwatch-lab-port.ts`.
- **Both stay where they were and lift no rock:** every rock id and place is unchanged, Auntie Ool, Rill and Quill keep their places (379, 404 and 641 from the hulls).
- **Moving parts, render only, all still under Reduce motion** (new optional kit parts in `src/render/station-life.ts`, drawn by `src/render/station-rig.ts`): the sacs breathe a pixel out and back; ribbon vanes ripple from the lower sacs and fronds in the garden; the mast's feather fan opens while its cyan lamp sings and folds between songs; Nimbri walk the hall's windows; the telescopes track the comet and the living light; the hydrophones turn to your ship within 700; the Lab's cradles close soft green pads. The Choir's sigil lights on the pier in use. Work craft: a procession of three Choir craft up the south and round to the west piers, an Eidu thread north; a drone round the Lab's tanks and a Pipit courier. Every lamp sits on drawn structure (tested).
- **A second atlas page.** The main atlas was full (2025 of 2048 rows). A recipe may set `atlasPage`; both ports' six sprites are on page 1 (`sprites-1.png`, 1024x1024, with its own light data and hashes). Page 0 is byte-identical (`atlas.sprites` unchanged). The game joins the pages into the one 'sprites' texture (`src/render/atlas-pages.ts`); lighting, the DOM icons and the front end's canvas are page-aware. The browser capture checks that every registry sprite has a frame.
- **A per-berth docking view aim** (`dockCamera` in a kit): the Ninth's Inner Landing aims 120 up, so the tower stays in view while you land.
- **Words:** berth names in content (Pier 1 to 6, First in Line, Second in Line, The Long Line; Cradle 1 to 4, Padded Bay, The Standoff), candidate. Rill's sung hails and Quill's hails are drafts, not wired (`narrative/passes/2026-12-10-station-batch-5-words.md`).
- **Tests:** `tests/integration/procession-watch-port.test.ts` (15) and `tests/integration/farwatch-lab-port.test.ts` (15), with shared helpers in `tests/integration/port-checks.ts`; `tests/unit/station-parts-05.test.ts` (10); atlas paging in `tests/unit/art-pipeline.test.ts` (2 new); the R5 test lists both ports. Every class S, M, H and C docks and undocks at both ports without touching the hull. Shared tests widened (DECISIONS): `docking.test.ts` accepts door-less piers and tethers; `chapter5.test.ts`'s test pilot flies round a station in its way; `pale.test.ts` and `nacre.test.ts` expect the port sprites.
- **Verified:** `npm run art:compile -- --update-hashes` (767 atlas sprites, 6 of them on page 1; the seven older port generators regenerate byte-identical), `npm run art:review` (the portrait sheet restored after), `npm run check` 153 files 2007/2007 tests, `npm run validate:repo` 10798 files ok, `npm run build` ok (dist has the four page 1 files). Browser capture with `tools/qa/m7-station-05-capture.ts` on the production build (not `npm run qa:capture`): both ports dock and undock on phone and PC (autopilot, SKIP both ways, Titan, Dominion, hand dock), the atlas check finds 2 sources (761 + 6 frames) and no sprite without a frame, no console errors. Every still and sheet looked at (`docs/testing/evidence/m7-station-05/README.md`).
- **Not verified:** no human play, no device, no sound; motion judged only from captured frames. The hails are not wired. Browser emulation is not device verification.

## 2026-12-10 — Play build v68 (the Freeport, the Ninth and Helix Gate as ports)

Session branch 461273d (batch 4 merge 16eb808, batch 3 merge 461273d) published as Play v68 (artifact 99SGKqtmknEJKorZkW9kMq, version 68). Lead verification on the session branch: `npm run art:compile -- --update-hashes` (no drift), `npm run check` 150 files 1965/1965, validate:repo 10674 files ok, build ok; after batch 4 alone 147 files 1936/1936. Lead looked at the old-vs-new sheets of all three and the Freeport Spar 8 lock.

Lead choices, the owner can overrule: Helix Gate lifts `asteroid.160` as well as the paper's two rocks (a capital needs the room; DECISIONS); the docking camera at the Ninth's Inner Landing frames the gate (a per-port camera offset is a small follow-up). Not verified: no human play, device or sound; motion seen in frames only; batch 3's evidence was taken before the batch 4 merge (PC dock and undock re-run after, unchanged). Known: the main atlas uses 2025 of 2048 rows, so batch 5 needs a second atlas page; the Ninth's tower is grown 1.5x and reads small inside its bubble.

## 2026-12-10 — M7-STATION-03: the Freeport and the Ninth as ports

Third batch on the Dock Nine system (`docs/design/stations/README.md`), from the paper (`docs/design/stations/station-looks-2026-12.md` §4.3, §4.4). Branch `m7-station-03` (from 60e09e1). No save schema change (still 35), no state added, docking never saved. Evidence: `docs/testing/evidence/m7-station-03/README.md`. Choices: DECISIONS 2026-12-10 "station batch 3: the Freeport and the Ninth as ports".

- **The Freeport redrawn as a Free Compact port, candidate.** `station.compact.freeport-port` is 522x539 at scale 1; with the Yoke and the Stern Bollards (separate, always shown) the port is about 640 px long. It has:
  - a patchwork ring whose sections borrow other peoples' building looks (Helix, Vela, ochre, rust, steel, coral, Klykk, plain plate), with a scaffold gap;
  - twelve numbered mooring spars pointing every way (S, M);
  - the old ore carrier through the middle, with the Port and Starboard Holds (H), a market hold with awnings and lamp strings, humstone cells, a pod and a tank;
  - the Yoke at the bow and the Stern Bollards (C);
  - a jib crane on Spar 4's bracket.

  Drawn by `tools/art/freeport-port.ts` through the shared painter. The old `station.compact.freeport` is kept but no longer placed. The sigil shop, the broker and every contact stay where they were; one rock under the new hull (`asteroid.139`) is lifted.
- **The Ninth is a port and still a sanctum.** Moved to (-700, -2000). Its tower is regrown 1.5 times (`station.sanctum.ninth-body`) in a 176 bubble, with the fixture `station.sanctum.ninth-port`: a ward gate over the Inner Landing (S, M), two beams with Outer Face West (H) and Outer Face East (C). Drawn by `tools/art/ninth-port.ts` from the sanctum's own shapes. Held-Chord, the hail, the four sigils, the PIP lines and the Codex are unchanged (`tests/integration/sanctum.test.ts` updated for the place and size only). No saved world position changes: station places are content, undock re-places from the berth, and the rock layout ignores sanctums.
- **Moving parts, render only (optional kit parts in `src/render/station-life.ts`, drawn by `src/render/station-rig.ts`):**
  - Mooring lines from spar tips, slack as the ship comes, taut in the lock.
  - The harbour office lights the spar it will give you (`offered`); spar lamps are dark otherwise unless a ship is moored there.
  - The jib crane swings a ring section to the scaffold, where a welder throws sparks.
  - A dish turns toward the sector's gates; tank bubbles rise.
  - The Ninth's hex ward opens a hole just wider than the ship (its width plus 6, up to the gate), ripples as it passes and closes behind it, with a width readout. Traffic coming in opens it fully.
  - The sanctum's bubble, ring and orbiters drawn at the port's size (`SanctumGeom` in `src/render/sanctum-fx.ts`; other sanctums unchanged).

  All of these are still under Reduce motion. Work craft and moored hulls come from each kit; traffic goes round both hulls.
- **Words:** sixteen and three berth names in content (candidate). The Freeport harbour-office hail is a draft, not wired (`narrative/passes/2026-12-10-station-batch-3-words.md`).
- **Tests:** `tests/integration/freeport-port.test.ts` (12), `tests/integration/ninth-port.test.ts` (10), `tests/unit/station-parts-03.test.ts` (7); every class S, M, H and C docks and undocks at both ports without touching the hull; rocks, contacts and lanes checked. The R5 test lists both new ports.
- **Verified:** `npm run art:compile -- --update-hashes`; `npm run check` (148 files, 1948/1948); `validate:repo`; `build`; `node tools/qa/m7-station-03-capture.ts` (not `qa:capture`), phone and PC, no console errors, every image looked at; `npm run art:review` (portrait sheet restored).
- **Not verified:** no human play, no device, no sound; motion judged only from captured frames. The atlas is near full: on its own batch 3 filled 1908 of 2048 rows; with batch 4 merged, batch 4's skyline fallback packs both into 2025 of 2048 rows, so batch 5 will need a second atlas page.

## 2026-12-10 — M7-STATION-04: Helix Gate as a port (station batch 4)

Batch 4 of the station looks paper (`docs/design/stations/station-looks-2026-12.md` §4.6) on the Dock Nine system (`docs/design/stations/README.md`). Branch `m7-station-04` (from the session branch at 60e09e1). No save schema change (35): no state field was added. Evidence: `docs/testing/evidence/m7-station-04/README.md`. Choices: DECISIONS 2026-12-10 "Helix Gate as a port".

- **Helix Gate redrawn as a Helix port, candidate.** `station.helix.gate-port` is 602x610 at scale 1, the paper's black cross with two white panels:
  - a stepped gunmetal pyramid (four chamfered octagonal tiers) with the violet seam ring, its gauge, amber listing boards and turrets on the diagonals;
  - an armoured spine north and south; six slot doorways on the south pier; four heavy bays on the north pier;
  - a T-head with two gantry rails for the capital slips; trusses out to two big white mirror arrays.

  It is drawn by the tracked generator `tools/art/helix-gate-port.ts` through the shared port painter. The east half is drawn and mirrored, so it is exactly symmetric (tested). The old `station.helix.gate` is kept but no longer placed.
- **Size:** the station recipe ceiling is now **640** (stations only; everything else stays at 288). The atlas packer falls back to a skyline packer on the same 2048 page when shelves do not fit; atlases that fit keep their layout.
- **Berths:** twelve, as content: Slot S1 to S6 (`hangar`, S and M), Bay N1 to N4 (`bay`, H), Slip A and Slip B (`clamp`, C).
- **Moving parts, render only:** slot doors that slide into their pockets and a boarding collar to your nose; two clamps a bay and three a slip; one amber status strip per berth up the pier or along the gantry; the seam ring's measured pulse; red beacons; glints on the mirror arrays; welding arcs on the Leviathan for sale in Slip A (a new `weld` lamp option, dark while you use that slip and under Reduce motion). Work craft: a hauler, a miner and a Helix Wasp on their runs. Everything is still under Reduce motion.
- **Rocks:** the station stays at (300, 0) with its old field (`fieldLayout` r 52). Its dock reach is 530, so three rocks are lifted: `asteroid.154` and `asteroid.066` (the paper's) and `asteroid.160` (the paper's "66 off"). Every other rock keeps its id and place. Rook stays at (-520, 380), more than 600 from the hull.
- **Verified:**
  - `npm run art:compile -- --update-hashes`; `art:review` ran, and the portrait sheet was restored.
  - `npm run check`: 147 files, 1936/1936 tests (chapter 4, the Kepler missions, the stations and docking tests included; those five files were also run alone, 137/137). `validate:repo` ok (10557 files). `build` ok.
  - `tests/integration/helix-gate-port.test.ts` (14 tests): every class docks from points round the station and leaves from each of the twelve berths without its drawn hull touching the station, SKIP ends the same, hand docks and their negatives, rocks, Rook, the kit, the traffic, the loader's refusals. `tests/unit/helix-gate-life.test.ts` (2): the welding arcs. A skyline packer test in `tests/unit/art-pipeline.test.ts`.
  - In the browser (headless Chromium, phone and PC, the production build), with no console errors: "Cleared for Slot S5", the autopilot (3.1 to 3.3 s), the slot door and collar, UNDOCK (out backwards, then round), SKIP both ways, a Titan into Bay N3, a Dominion into Slip B beside the Leviathan, and a Kestrel docked by hand into Slot S3.
- **Not verified:**
  - Nobody has played it, and there has been no device run. No sound has been heard (no new cues).
  - `qa:capture` was not run (the ticket's own capture tool was).
  - The berth board's hails are drafts the owner has not read; they are not in the game.
  - The paper's turning mirror arrays and turrets that track flagged ships are not built (glints only; turrets still).
  - Motion was seen only in captured frames.

## 2026-12-10 — Play build v67 (Crown Watch, Crossing Customs and the Foundry Exchange as ports)

Session branch 4ac1e34 (batch 1 merge 5e9f1da, batch 2 merge 4ac1e34) published as Play v67 (artifact 99SGKqtmknEJKorZkW9kMq, version 67). Lead verification on the session branch: `npm run art:compile -- --update-hashes` (no hash drift), `npm run check` 145 files 1919/1919, validate:repo 10492 files ok, build ok. After batch 1 alone: 143 files 1896/1896. Evidence images from both batches were looked at by the lead (old-vs-new sheets, the lane lock, Crown Watch Bay Two, the Foundry tugs).

Not verified: no human play, no device, no sound; motion seen only in captured frames. Known: on the PC capture the target card covers Crown Watch's name plate during docking; the Crossing Customs old-vs-new sheet's two headers overlap (sheet only). The Foundry's two translator hails show in the game as candidate words; batch 1's Banda and Varga hails are drafts, not in the game.

## 2026-12-10 — Station batches 1 and 2 merged (Crown Watch, Crossing Customs, the Foundry Exchange)

Merge 2c8af76 on `m7-station-02`: the session branch with batch 1 (5e9f1da, M7-STATION-01) into batch 2 (962524d, M7-STATION-02). Both entries below still hold; what the merge changed:

- **One port painter.** Batch 1's functions stay in `tools/art/lib/port-paint.ts`. A `Painter` object over them serves the Foundry's generator, and the recipe gains an optional `species`. Every port regenerates byte for byte: Dock Nine as at e736852, Crown Watch and Crossing Customs as at 0d5b040, the Foundry as at 962524d.
- **The Foundry's geometry and kit moved** to `src/render/ports/foundry-exchange.ts`, beside batch 1's ports. Its work craft and moored Atlas now use the kit's `work` and `moored` fields (batch 1's), and the `PORT_WORK` table is gone. The plan is unchanged.
- **Kit and cues joined:**
  - Lamps keep counts (Foundry), patterns and marks (batch 1) together.
  - The cues carry claw needs, the held rock and hull sizes.
  - The tugs read the ship position batch 1 added to the player cue.
- **Tests adjusted:**
  - Batch 1's lane hand dock now starts just outside the mouth's zone, because of the hand-dock entry rule.
  - Its kit check accepts a Klykk claw as the part that answers a berth.
  - The R5 test lists all four ports.
- **Verified:**
  - `npm run art:compile -- --update-hashes`.
  - `npm run check`: 145 files, 1919/1919 tests, chapters 1 to 6 included.
  - `validate:repo` (10492 files) and `build`.
  - Both capture tools re-run into a scratch folder on all three ports, phone and PC. There were no console errors, and the logs match the committed evidence apart from timing. The evidence images were not replaced, since no port's look changed.
- **Not verified:** the same as in the two entries below.

## 2026-12-10 — M7-STATION-02: the Foundry Exchange as a port

Second port on the Dock Nine system (`docs/design/stations/README.md`), from the paper (`docs/design/stations/station-looks-2026-12.md` §4.2). Branch `m7-station-02` (from e736852). No save schema change. Evidence: `docs/testing/evidence/m7-station-02/README.md`. Choices: DECISIONS 2026-12-10 "the Foundry Exchange as a port".

- **The Foundry redrawn as a Klykk port, candidate.** `station.klykk.foundry-port` is 510x453 at scale 1. It has:
  - a hex core under a glass dome, with the crucible glowing in it;
  - three ribbed arms with brass collars and humstones, and brass braces between them;
  - nine hex pods in threes for S and M ships;
  - three cradles for H ships;
  - the Third Arm's claw for C ships;
  - the crusher with the Hopper at the east tip, a conveyor, a tally board, tug pads and ingot racks.

  It is drawn by the tracked generator `tools/art/foundry-port.ts` through the shared port painter (`tools/art/lib/port-paint.ts`). The old `station.klykk.foundry-exchange` is kept but no longer placed.
- **Berths:** fourteen, as content (Pod 2-1 to 2-9, Cradle One to Three, The Third Arm, The Hopper).
  - **The Hopper takes rocks.** It is a rock berth (`takesRock`), given only to a ship holding a rock, and never to any other ship.
  - **Hails.** A berth may carry a translator hail with its own short form for the toast. The words are a draft: `narrative/passes/2026-12-10-foundry-port-words.md`.
  - A station may now list up to 16 berths.
  - A docked ship leaves from the berth it sits at.
- **Moving parts, render only:**
  - Klykk tugs push S, M and H ships into their berths.
  - Three-fingered claws on every pod and on the Third Arm close on the hull.
  - Brass cradle clamps.
  - Lamps blink in threes.
  - The crucible pours and sparks.
  - The tally board counts in threes.
  - Belt chunks run down the east arm.
  - **At the Hopper**, the scene hands the sold rock (`RockDelivered`) to the claw. Once the Worldbreaker backs out, the claw draws the rock into the crusher, and the crucible pours.

  All of these are still under Reduce motion.
- **Traffic:** lane legs that would cross the hull go round it on a ring. The kit lists its work craft (three drones) and the Klykk Atlas moored at Cradle One. Every other sector's traffic is unchanged.
- **Moved without loss:** the Foundry keeps its place and its rock field (`fieldLayout`). Only `asteroid.209` is lifted. Tikk-of-Two, the gates and the missions are unchanged.
- **Found by the campaign tests and fixed:**
  - **Hand docks:** a ship that had just undocked from a pod was caught again by the same mouth when it turned to fly east. A hand dock now needs the ship to come into a mouth's zone from outside it (`handCapture`).
  - **Chapter 2's flight to Tikk:** the test now goes round the pods (one waypoint), with every assertion unchanged.
- **Verified:**
  - `npm run art:compile -- --update-hashes`, `npm run check`, `npm run validate:repo` and `npm run build` pass.
  - `npm run check`: 144 files, 1895/1895 tests. `validate:repo`: 10385 files. `art:review` ran, and the portrait sheet was restored.
  - `tests/integration/foundry-port.test.ts` (15 tests) checks that every class docks and leaves without touching the hull, the Hopper hand-over, the hand dock rules, the loader's refusals and the hails. `tests/unit/foundry-life.test.ts` (8) checks the cues.
  - In the browser (headless Chromium, phone and PC, the production build), with no console errors:
    - the prompt "Cleared for Pod 2-7", the autopilot with tugs (2.9 to 3.0 s), SKIP both ways and the undock;
    - a Titan at Cradle Three and a Dominion at the Third Arm;
    - a Kestrel docked by hand;
    - a Worldbreaker selling a whole boulder at the Hopper, the claw taking it and the crucible pouring;
    - the toasts reading whole.
  - The old-against-new and scale sheets were looked at.
- **Not verified:**
  - Nobody has played it, and there has been no device run.
  - No sound has been heard (no new cues).
  - `qa:capture` was not run.
  - The hails are draft words that the owner has not read.
  - The belt chunks and the tally tick are too small to judge in stills.
  - The browser evidence was captured before the hand-dock rule changed. The hand dock there starts outside the mouth, and it was run again on the phone after the change: same result. The other steps were not re-run.
  - The Mule (radius 32) is wider than a pod's hex (26). It docks clear of the hull, but it overhangs the pod.

## 2026-12-10 — M7-STATION-01: Crown Watch and Crossing Customs as ports (station batch 1)

Batch 1 of the station looks paper (`docs/design/stations/station-looks-2026-12.md` §4.7, §4.5) on the Dock Nine system (`docs/design/stations/README.md`). Branch `m7-station-01` (from e736852). No save schema change (35): no state field was added. Evidence: `docs/testing/evidence/m7-station-01/README.md`. Choices: DECISIONS 2026-12-10 "station batch 1".

- **Crown Watch, its own port, candidate.** `station.union.crown-watch-port`, 427x398 at scale 1, Union claims office: a blockhouse office painted UNION CLAIMS and CROWN WATCH with Banda's window, bolted to a stake rock of Crown nickel (quarried benches, survey stakes, drill holes); a lattice mast taller than the office with the filing beacon and its K-114 plate; cage shelves east with a hoist and the cradle; a fuel tank farm west under the far clamp's gantry; a two-bay hangar south. Berths: Bay One and Bay Two (S, M), the Shelf Berth (H), the Far Clamp (C). Moving parts: doors, chases and clamps as at Dock Nine; the shelves fill and the hoist works once mission 4.2 is done; the beacon keeps its filing rhythm until 4.1 is done, then blinks plainly; fuel hoses swing to a capital at the far clamp; Banda's window lights while you dock; a hauler and a miner drone and a tug work it, a dredger is moored at the Shelf Berth.
- **Crossing Customs, a lane you fly through, candidate.** `station.helix.crossing-customs-port`, 389x288 at scale 1, Helix: two long gunmetal walls (LANE, HOLD FOR SCAN, a length scale, point-defence domes), the customs block with Varga's window, a humstone bar and CUSTOMS, ward emitters at the east mouth, two holding marks west, and an inspection boom outside the south wall. S, M and H dock in the Inspection Lane and leave forward through its exit; C docks at the Inspection Boom. Moving parts: scanner slits light beside the hull, a scan bar sweeps it nose to tail and the bracket reads out its length, the violet ward curtain parts to let you out, the boom's carriage runs along a capital, Varga's coffee machine's fault lamp blinks, two Wasps hold off the lane's ends. No shipyard; services unchanged.
- **A new berth kind, `lane`, with an `exit`** (content, loader, `src/domain/docking.ts`): undock goes forward through the exit, no turn. The loader refuses a lane without an exit, an exit on another kind, an exit short of the berth, out of reach or in the hull.
- **Shared code extended:** the port painter is `tools/art/lib/port-paint.ts` (Dock Nine's generator uses it; its recipes regenerate byte-identical); each new port keeps its geometry and kit in `src/render/ports/`; `StationKit` gains optional parts (shows, slits, scans, curtains, booms, hoses, lamp patterns and marks, cranes by mark, its own work craft and moored hull); lane ports get their own traffic (out through the lane from the queue; in to the queue). Marks are read from the state (`markHolds`), never written.
- **Moved:** nothing. Both stations keep their place and old field (`fieldLayout`); no rock is lifted (tested).
- **Words:** berth names (Bay One, Bay Two, Shelf Berth, Far Clamp, Inspection Lane, Inspection Boom) and the painted words are in, candidate. Banda's and Varga's docking hails are drafts only, not in the game (`narrative/passes/2026-12-10-station-batch-1-words.md`): spoken lines need the owner's sign-off and a voice render.
- **Tools:** `tools/art/crown-watch-port.ts`, `tools/art/crossing-customs-port.ts`, `tools/qa/m7-station-01-capture.ts` (free port, phone and PC, both stations).

### Verified
- `npm run art:compile -- --update-hashes`; `npm run check` (validate:repo, typecheck, lint, validate:content, art:compile, tests): 143 files, 1895 of 1896 tests; the one failure was `tests/unit/ship-life.test.ts` "composes the rest pose ..." timing out at 5.9 s against its 5 s limit under the full run's load (it does not touch stations; run alone, the file passes 33/33). An earlier full run had the same kind of timeout there and in the Dock Nine line-up test while a capture ran beside it; both pass alone. `npm run validate:repo`; `npm run build` (the usual chunk-size warning).
- `tests/integration/docking.test.ts` adds, for each new port: every class (S Kestrel, M Mule, H Titan, C Dominion) docks from points all round into the right kind of berth in 3 to 5 s, never through the hull in the line-up, docked at the berth pose; every class undocks clear of the hull within 3 s and SKIP ends in the same place; the rock field is unchanged with none lifted. Also: the lane's undock goes only east and ends past the exit, nose unchanged; a hand dock into the lane (and not backwards or sideways); the loader's five lane refusals; every kit's parts name berths that exist and its art compiles. The Worldbreaker test now docks at the Far Clamp with its rock still held; `worldbreaker-cradle.test.ts` (dock at Crown Watch, sell whole) passes unchanged.
- `tests/unit/station-parts.test.ts` (9): marks, shows and cranes by mark, the beacon's pattern before and after 4.1, slits, the scan bar and bracket, the curtain, the boom, the hoses, each still under Reduce motion. `tests/integration/stations.test.ts`: lane-port traffic (queue, mouth, berth, exit, clear of the hull), a kit's own work craft and moored hull.
- The campaign tests for chapters 1 to 6 pass unchanged.
- In the running game, phone and PC, both stations: approach, prompt, autopilot frames, docked, undock, SKIP both ways, a Titan, a Dominion at its external berth, a hand dock, and Crown Watch with its marks; no console errors. Docking GIFs (phone). Old against new at 1x and 2x, and scale sheets with S, H and C hulls. The stills were looked at and three faults fixed from them (the lane's mouth frames read as walls, the prompt view, a loud roof).
- `npm run art:review` run; `art/review/portrait-candidates.png` restored.

### Not verified
- Nobody has played it; no device; no sound heard (headless). `npm run qa:capture` not run (per brief).
- Motion judged in frames only; the hoses on a moored capital and the boom's run happen while the station screen is open, so they are tested but not pictured.
- The docking hails are not in the game. The lane's traffic only queues and leaves (no ship is shown being scanned).
- The owner has not approved the art.

## 2026-12-10 — Play build v66 (Dock Nine as a big port; the docking sequence; the station looks paper)

- Merged `m7-station-paper` (2140581, paper and sketches) and `m7-station-pilot` (65b32dc, 8876e94) onto the session branch; NEXT's two station sections joined into one, with the paper's batch order. The owner's two paper questions answered with the suggested answers (hubs may be bigger than a phone screen; backdrops kept and animated in code, any repaint a later capped batch).
- **Verified:** `npm run check` 142 files, 1872/1872 tests; `validate:repo`; `build`; the pilot's capture evidence looked at by the lead (approach, autopilot into Bay Two, a Dominion at the Breakwater Pier clamps, scale sheet).
- **Published Play v66** (artifact 99SGKqtmknEJKorZkW9kMq).
- **Not verified:** nobody has played it; no device run; no sound heard; `qa:capture` not run; door, chase-light and crane motion seen only in frames.

## 2026-12-10 — M7-STATION-PILOT: Dock Nine as a big port, docking as a sequence

Owner, 2026-12-10: "We do need to make stations much larger and nuanced and detailed like I had asked you to do a while ago. Complete with docking sequences, etc." Branch `m7-station-pilot` (from c980633). No save schema change: a sequence is never saved. System: `docs/design/stations/README.md`. Evidence: `docs/testing/evidence/m7-station-pilot/README.md`. Choices: DECISIONS 2026-12-10 "stations as ports".

- **Dock Nine redrawn huge, candidate.** `station.union.dock-nine-port` is 526x484 at scale 1, Union industrial. It has a habitat ring and hub with humstone cells, a hangar block with two roller-door bays and a roof, the Long Arm for heavies, the Breakwater Pier for capitals, a tank farm, a container yard with a crane, a mast and a radar. Seven moving-part layers (roof, door, clamp, crane, trolley, box, radar) come from the tracked generator `tools/art/dock-nine-port.ts`. Crown Watch keeps the old `station.union.dock-nine` unchanged.
- **Berths per class as content:** Bay One and Bay Two (S, M, hangar), The Long Arm (H, bay) and Breakwater Pier (C, external clamp). The loader validates them (`berthProblems`). The hull is now several circles; collision, picking, rocks, the apron, the map, lanes and the dock reach use them.
- **Docking as a sequence (`src/domain/docking.ts`, `GameState.docking`):**
  - The DOCK prompt names the berth: "Cleared for Bay Two".
  - The autopilot runs line-up, enter and lock in 3 to 5 s through `stepWorld`.
  - Docking by hand: flying slowly, nose on and inward, through a mouth's capture zone.
  - SKIP gives the same end state as waiting. Undocking (release, out, turn) can be skipped too.
  - The stick is ignored while a sequence runs; other commands are refused except an allowlist.
  - A save made mid-sequence settles first.
  - A tow ends a sequence, and a held rock stays in the jaws. Stations without berths dock at the apron the same way.
- **Moving parts, render only (`src/render/station-life.ts`, `station-rig.ts`):**
  - Doors roll up for the player or traffic near a bay.
  - Chase lights run toward the cleared berth, and clamps reach the hull in the lock.
  - The crane, the radar and the beacons keep working on their own.
  - Two drones and a tug work the port, and a dredger is moored at the arm (it makes way for the player).
  - Lane ships leave from inside the hangars.
  - All of these are still under Reduce motion.
- **Camera and depth:** the view pulls toward the berth and widens for a capital (`dockViewTarget`). Far lane traffic is darker in whole steps, has parallax, and is drawn under the stations past half depth. Nothing is scaled.
- **Sounds and words:** four synthesized cues (`dock.cleared`, `dock.door`, `dock.clamp`, `dock.release`). The words are a pass, `narrative/passes/2026-12-10-station-pilot-words.md`, all UI voice and not voiced.
- **Moved without loss:** Dock Nine sits at (0, −300). `fieldLayout` keeps the old field, and only 4 of 437 rocks under the new hull are lifted; every other rock id is unchanged (tested). Old saves drop untouched lifted rocks and keep worked ones.
- **Fixed while capturing:**
  - The ship was drawn over the hangar roof.
  - Lane ships came out of the bay the player was using.
  - The target card was pushed onto the mission pill by a target bigger than the screen.
- **Tools:** `tools/qa/m7-station-pilot-capture.ts` (free port, phone and PC), `tools/qa/station-pilot-gif.py`, and the generator `tools/art/dock-nine-port.ts`. The recipe size limit is now 544 for stations only.

### Verified
- `npm run art:compile -- --update-hashes`. `npm run check` (validate:repo, typecheck, lint, validate:content, art:compile, tests): 142 files, 1872/1872 tests. `npm run validate:repo`; `npm run build` (the usual chunk-size warning).
- `tests/integration/docking.test.ts` (24 tests):
  - each class docks from points all round in 3 to 5 s, into the right kind of berth
  - the line-up never crosses the hull
  - SKIP equals waiting
  - the stick is ignored, and the run is deterministic
  - refusals (docking, out of reach, no berth, nothing to skip), with the harmless commands allowed
  - the hand capture and its negative cases
  - undock for S, H and C
  - saves mid-dock and mid-undock
  - a tow ends a sequence
  - the Worldbreaker keeps its rock through a dock
  - the loader's refusals
  - rock ids stable
  - the kit matches the berths and its art compiles
  - the prompt and SKIP selectors
- `tests/unit/station-life.test.ts` (9) covers the moving parts' cues, including still under Reduce motion. `tests/integration/stations.test.ts` checks the circles on the sprite, the dock reach, rocks clear of the hull, lanes clear of the hull, bays named on lane ships, and depth.
- The campaign tests for chapters 1 to 6 pass, as do the save migrations (the v22 fixture now expects the lifted rocks gone).
- In the running game, on phone and PC: the approach, the prompt, autopilot frames, docked, undock, SKIP both ways, a Titan at the arm, a Dominion at the pier's clamps and a hand dock. There were no console errors. The stills were looked at, and three render faults were fixed from them.
- `npm run art:review` was run and its sheets looked at; `art/review/portrait-candidates.png` was restored.

### Not verified
- Nobody has played it, and it has not been seen on a device. No sound was heard (headless). `npm run qa:capture` was not run (per brief).
- The doors, chase lights, crane and radar were seen in single frames, not judged in motion. The GIFs are choppy (screenshot speed).
- Drones and the fleet during a sequence have no test of their own.
- Only Dock Nine is a port. Every other station keeps its old sprite and docks at the apron (now as a short sequence too).
- The owner has not approved the art.

## 2026-12-10 — Play build v65 (Worldbreaker: grab, crush, let go, sell whole; back to its old field-holder look)

- Merged `m7-worldbreaker-controls` (15aaaef, ticket 3) and `m7-worldbreaker-look` (b940f60). The owner disliked the resize's closed crescent claws ("too edgy"); the hull is now the 89c8b7c design scaled up to 269 px with open field-holder arms and a render-only stasis field to the held rock.
- Merge work: docs kept on both sides; the repository map's rock-capture line joined from both branches; NEXT's stale ticket 2/3 lines removed; hashes and review sheets regenerated.
- **Verified:** `npm run check` 140 files, 1838/1838 tests; `validate:repo`; `build`. The ticket 3 capture (`tools/qa/m7-worldbreaker-controls-capture.ts`, run into the scratchpad on the merged build) went through refuse, card line, grab, held in flight with the field, crush, let go and sell whole on phone and PC with no console errors; still `docs/testing/evidence/m7-worldbreaker-look/ingame-held-field-2x.png`.
- **Published Play v65** (artifact 99SGKqtmknEJKorZkW9kMq). Try it: combat tester, Worldbreaker, Rock field.
- **Not verified:** nobody has played it; no device run; no sound heard; `qa:capture` not run.

## 2026-12-10 — M7-WORLDBREAKER-03: rock capture's controls, words, sounds and the tester's rock field

Ticket 3 of rock capture (paper `docs/design/worldbreaker-rock-capture-2026-12.md`). Branch `m7-worldbreaker-controls` (from `claude/optimistic-newton-c2ems9`, 7a37692). No save schema change (the tester's option lives on its setup, never in a save). Evidence: `docs/testing/evidence/m7-worldbreaker-controls/README.md`. Choices in DECISIONS 2026-12-10 "rock capture's controls".

- **Controls:** GRAB / LET GO (`#btn-grip`) on a hull with jaws, driven by `selectCradle`: GRAB greyed with the command's own refusal (still pressable: the toast says why); LET GO held 0.8 s with a filling ring, a quick lift says to hold it; G on a keyboard. CRUSH / STOP on the mining button while a rock is held (`CrushRock`). Presses are latched a frame so a quick tap is never lost.
- **Card and dock:** the target card's line ("Fits the jaws · 22 copper · core found", or why not); the Market's IN THE JAWS row with SELL WHOLE and the price, sending `SellRock` with the quote version.
- **Words** for all 18 refusal ids, the buttons, the card, the toasts for the eight cradle events (in the news in the game, directly in the tester) and the tester option (`src/application/cradle-hud.ts`; pass `narrative/passes/2026-12-10-worldbreaker-controls-words.md`). PIP's first-grab lesson drafted, not wired (needs a voice render; the coach does not show in the tester).
- **Sounds:** seven synthesized cues (`mining.jaws-clamp`, `rock-crush`, `jaws-release`, `rock-handover`, `rock-sale`, `rock-chip`, `rock-crack`) routed from the cradle events, through the mixer like every cue.
- **Tester:** a Rock field option: seven whole rocks of the arena ahead (three meteoroids, the first in reach, three rocks, a boulder), mining lasers in empty mining slots, enemies may go to none; `GrabRock`, `ReleaseRock`, `CrushRock` allowed in the round, everything else still refused; the hold keeps crushed ore, credits pinned. The arena has no station, so no selling whole there.
- **Fixed on the way (older bug):** on a phone, a touch tap on DOCK undocked at once (the browser's click after the touch landed on the station's Undock under the finger); `src/ui/press.ts` now cancels that click.
- **Tools:** `tools/qa/m7-worldbreaker-controls-capture.ts` (focused phone and PC capture, port 4237).

### Verified
- `npm run check` (validate:repo, typecheck, lint, validate:content, art:compile, tests): 140 files, 1835/1835 tests, no timeouts; the controls test file then gained a 22nd test (the news), which passes when run alone. `npm run validate:repo`; `npm run build` (the usual chunk-size warning). No art touched, so no hash update.
- `tests/integration/worldbreaker-controls.test.ts` (22): every refusal id the domain can send is worded (read from the domain's source), no em dashes; GRAB enabled exactly when `GrabRock` goes through and greyed with its refusal when not; LET GO, CRUSH, STOP and CRUSH greyed with no cutters; CRUSH's place on the action bar; the card line; the toasts and their quiet cases; the news tells a whole-rock sale once; the sell-whole row and a stale quote refused; the cues routed and present; the tester field (layout, whole and not alive, the first meteoroid in reach, tools fitted, bad options refused, other commands still refused) and a grab, crush, stop, let-go round replayed twice to identical states and events.
- In the running game (production build, headless Chromium, 844x390 touch and 1280x720 mouse and keys): the refusal, card line, grab, held rock in flight, crush into the hold, early lift, held LET GO with its ring, let go, and DOCK then SELL WHOLE (credits +5,355, jaws empty); no console errors. Stills looked at; the card line's cut-off and an off-screen boulder fixed.

### Not verified
- Nobody has played it; not on a device; no sound heard (headless). `npm run qa:capture` not run (per brief).
- Not seen in a running game: the alive, too big, cargo full, credit cap and not traded refusals; sealed cores; a held rock chipped or cracked in a fight.
- Not done: chips and cracks drawn on the held rock (optional); collision grown forward with a rock held; PIP's lesson wired; G rebindable.
## 2026-12-10 — M7-WORLDBREAKER-LOOK: the old Worldbreaker design back at 269 px, with a stasis field

Owner, 2026-12-10: "The World Breaker actually had better grips with the other one, like the large mandibles that were really just like status fields holders. Like those were great. The design for that was great too. The new change looks too, I don't know, edgy maybe." Branch `m7-worldbreaker-look` (from `claude/optimistic-newton-c2ems9`, 7a37692). Nothing in `src/domain`, no save schema change. Evidence: `docs/testing/evidence/m7-worldbreaker-look/README.md`. Choices in DECISIONS 2026-12-10 "the Worldbreaker's old design back".

- **Redrawn, candidate:** `hull.union.worldbreaker` is a faithful scale-up of the 89c8b7c design (173 px) to drawn length 269, on a 176x276 canvas. It is redrawn, not stretched, with the same silhouette and calm detail. The arms are two open, slim, segmented arcs on carriages, with emitter nodes on their inner faces (a tip lens, the grip-line lock pin and a lower node). No rock is baked in. The bridge canopy carries the violet glass, the humstone ward sits on the stern, and the engines, lights and seams are placed again.
- **Stasis field (new, render only):** `src/render/stasis-field.ts` draws beams from the six emitters to a broken-then-whole shell round a held rock, in four magitech violets and a pale cyan glint. Whole pixels only, with a shimmer that travels; under Reduce motion it is one still frame. It is drawn under the hull in `src/render/flight-scene.ts`.
- **The cradle rig follows the design (`src/render/cradle-rig.ts`):** the ring at rest is wider than any rock. To take a rock the arms spread a little (`openJaw`: 3, 5 or 7 px). Holding, they come in round it, but never onto it (`holdJaw`: 12 px for a meteoroid or rock, 10 for a boulder, keeping a field gap of at least 4 px). Then the pins run in and the field builds up (`pose.field` 1 to 3). The rock still settles on braking, lags in turns, is pushed out at a dock (the field fades) and drifts off on release. The grip point moved from 100 to 81 px ahead of the pivot (the middle of the ring). `CRADLE_RIG.bite` is gone.
- **What follows the hull:** the hardpoint plan, main mounts, arcs and hashes are regenerated, and only the Worldbreaker's entries changed. Every slot id, count and kind is as before. Collision stays 58, and grip reach stays 30. The ship life is re-cut (`art/recipes/ship-life/worldbreaker.json`) with the same parts, moves and signature moves.
- **Fix on the way:** after a sector restart, the flight scene no longer keeps a destroyed held-rock or drift-rock sprite (`resetSectorObjects`).
- **Tools:** `tools/qa/m7-worldbreaker-look-sheet.ts` (new: old, first resize and now; the jaws strip; the field). `tools/qa/m7-ship-scale-capital-sheet.ts` now uses the new rig API (it still writes only where it is told).

### Verified
- `npm run art:compile -- --update-hashes`. `npm run check`: validate:repo, typecheck, lint, validate:content and art:compile pass. Tests: 1815/1816; one 5 s timeout under load (`tests/unit/ship-life.test.ts`, rest pose identical), which passed 33/33 when re-run alone. `npm run validate:repo`; `npm run build` (the usual chunk-size warning).
- Ship-life sheet: the rest pose is identical to the atlas sprite. Cracks: 0 in moments and tour. No holes, and nothing comes away. `tests/unit/cradle-rig.test.ts` has 13 tests, measured against the hull's real pixels.
- The pictures were looked at: old against new at 4x, the jaws strip at 3x and the field steps.
- `npm run art:review` run; the review sheets were restored (unrelated churn).

### Not verified
- Nobody has played it; it has not been seen on a device. `npm run qa:capture` was not run (per brief). The held rock and the field have not been seen in a running game, because nothing can grab a rock until rock-capture ticket 3. The field is drawn only from the offline sheet, through the same functions.

## 2026-12-10 — Play build v64 (all 26 resized hulls; the big ships detailed; Worldbreaker jaws)

- Merged `m7-ship-scale-medium` (35cd653), `m7-ship-scale-capital` (59982c0) and `m7-ship-scale-heavy` (3fc105f) onto the session branch. Every one of the 31 flown hulls is now at its target length (small 26–48, medium 62–84, heavy 104–146, capital 210–280), candidate art; line-up `docs/design/ship-scale/resized-lineup-by-class.png`.
- Merge work: kept both sides of the docs, `RESIZED_MARKS` holds all 26; the hardpoint plan, main mounts, arcs and turning regenerated with no drift; hashes and the fleet, M0 and catalogue review sheets regenerated; the repository map's five copies of the ship-life line joined into one.
- Real failure found only with the batches together, fixed in the test: chapter 4's Crownbreaker fight now ends with the Lantern carrying a load it bought and has not sold (the bigger docks moved its trade timing), and the next five seconds sell it. The bounty check allows only that in-hold load; the no-double-pay check now requires credits to move by exactly the fleet's buys and sells (`tests/integration/chapter4.test.ts`). Game rules unchanged.
- **Verified:** `npm run check` 139 files, 1813/1813 tests (after the merges, machine quiet); `npm run validate:repo`; `npm run build`. Earlier timeouts under load (chapters 2 and 5, ship-fx, ship-life) each passed when re-run alone.
- **Published Play v64** (artifact 99SGKqtmknEJKorZkW9kMq).
- **Not verified:** nobody has played it; no device run; `qa:capture` not run; a held rock has not been seen in a running game (no grab button until Worldbreaker ticket 3); Titan and Dominion docking checked only by the content rules and tests.

## 2026-12-10 — M7-SHIP-SCALE-MEDIUM: the nine other medium hulls redrawn bigger

Owner, 2026-12-10: "Yes keep going." Branch `m7-ship-scale-medium` (from `claude/optimistic-newton-c2ems9`, 89c8b7c), the pilot's method. Nothing in `src/domain`, no save schema change. Evidence: `docs/testing/evidence/m7-ship-scale-medium/README.md`.

- **Redrawn, candidate** (drawn length, nose up): Lantern 53 → 65, Jackal 53 → 65, Wasp 55 → 67, Shade 57 → 70, Tern 58 → 71, Sifter 59 → 72, Osprey 59 → 72, Manta 60 → 74, Mule 68 → 84 (`art/recipes/hulls/*.json`); same outline, parts and colours, the new pixels spent on structure; nothing stretched. The Mule's canvas is 72x88 to stay on the Union 4-px grid.
- **What follows the hull:** the nine in `RESIZED_MARKS` (`tools/art/hardpoint-plan.ts`); hardpoint plan, main mounts, arcs and turning regenerated, only these nine entries changed; every slot id, count and mount kind as before (the Lantern needed three small shape choices to keep its side guns and its main mount). Collision radii up about 23% (Lantern 20, Jackal 25, Wasp 22, Shade 22, Tern 24, Sifter 24, Osprey 29, Manta 27, Mule 32), and the hostiles and scenario ships on these hulls with them (`content/enemies.json`, `content/scenarios.json`). No dock radius needed to change.
- **Ship life re-cut** on the new pixels (`art/recipes/ship-life/*.json`): same parts, moves and signatures.
- **Tools:** `tools/qa/m7-ship-scale-medium-capture.ts` (new: combat tester, the player in the Mule, the starter against the Red Wake skirmisher).

### Verified
- `npm run art:compile -- --update-hashes`; `npm run check` (validate:repo, typecheck, lint, validate:content, art:compile pass; tests: two 5 s timeouts, `tests/integration/chapter2.test.ts` "claim Dory ore" and `tests/integration/hangar.test.ts` "every hull can be bought", both files pass when re-run alone, 36/36; every other test passed); `npm run validate:repo`; `npm run build` (the usual chunk-size warning). Updated tests: sigils (the Jackal's fold), hardpoints-escort-arcs (Jackal and Sifter gun spots), combat-style-stick (one target moved off the aim line).
- `node tools/qa/ship-life-sheet.ts` on the nine: rest pose identical to the atlas sprite on all nine. Lantern, Mule, Sifter and Shade 0 cracks; Tern and Wasp as at HEAD (tour flickers only).
- In game (production build, headless Chromium, 1280x720, combat tester): the Mule and the skirmisher fight at 640x270; no console errors.
- `npm run art:review` run; `art/review/portrait-candidates.png` restored (unrelated churn).

### Not verified
- Nobody has played it; not on a device. `npm run qa:capture` not run (per brief). Cracks are not 0 on the Jackal (28 moments, at most 8 px), Manta (28, at most 6 px) and Osprey (402, at most 51 px, its designed Tessel seams); HEAD had the same kinds (19, 34 and 324). Only the Mule and the Jackal seen in the running game.
## 2026-12-10 — M7-SHIP-SCALE-CAPITAL: the five capitals redrawn bigger, the Leviathan detailed, the Worldbreaker's jaws (rock capture ticket 2)

Owner, 2026-12-10: "Yes keep going. The largest ships also need a bit more detailing so they're not too blocky and plain." Branch `m7-ship-scale-capital` (from `claude/optimistic-newton-c2ems9`, 89c8b7c). Nothing in `src/domain`, no save schema change. Evidence: `docs/testing/evidence/m7-ship-scale-capital/README.md`. Choices in DECISIONS 2026-12-10 "the five capitals redrawn bigger".

- **Redrawn, candidate** (drawn length with the outline, nose up): Mothership 153 → 227, Meridian One 162 → 246, Forge Ark 165 → 252, Worldbreaker 173 → 269, Dominion 178 → 280 (`art/recipes/hulls/*.json`), each with a detailing pass (seams, hatches, grilles, lit bays and ports, pipes, radiators, turret domes, worn edges); never stretched, the same silhouette and parts. The Leviathan (210) gets the same detailing by recolour only (alpha unchanged).
- **What follows the hull:** `RESIZED_MARKS` for the five, the Meridian One's two owner seats moved onto the same faces of the new spire; plans, main mounts, arcs and turning regenerated; every slot keeps its id, count and kind. Collision: Dominion 72 → 113; the four capitals with cutters 58 (mining starts within 70 of the ship's centre, so a bigger circle would stop them mining; a new test guards it). Every station dock grows 27–35 to fit the Dominion (the Freeport still widest), Pale's narrower band lanes 270, three hull wrecks with their hulls. Exhaust anchors on the bells' last row; stage 1 scorch grows with the area past 30 burns (`tools/art/lib/engine-profile.ts`, only hulls over about 13,500 px change).
- **Ship life re-cut** on the new pixels (`art/recipes/ship-life/{mothership,meridian-one,forge-ark,worldbreaker,dominion}.json`): the same moves and signature moves.
- **Worldbreaker, rock capture ticket 2:** the rock is out of the hull picture; the held rock is its own rock sprite at its size, drawn under the hull on the grip line; the jaws open to `selectCradle(...).jaws.width`, close a pixel into the rock and lock with two pins; the rock settles forward on braking, lags in turns, is pushed out at a dock and drifts off on `RockReleased`/`RockDelivered`. Render only: `src/render/cradle-rig.ts` (new, pure), a rig channel in ship life (`setLifeRig`, `src/render/ship-life.ts`), driven from the flight scene.
- **Big-ship view:** zoom floor 0.75 → 0.65; the Dominion fills 68% of the view's height (was 78% under the HUD).
- **Tools:** `tools/qa/m7-ship-scale-capital-sheet.ts` (old against new, line-up, jaws) and `tools/qa/m7-ship-scale-capital-capture.ts` (combat tester: the Crownbreaker, the Dominion, the Worldbreaker).

### Verified
- `npm run art:compile -- --update-hashes`; `npm run validate:repo`; `npm run build` (the usual chunk-size warning). `npm run check`: validate:repo, typecheck, lint, validate:content and art:compile pass; tests 1806/1813 under heavy load (load 11 on 4 cores, other agents' runs), the 7 failures all timeouts (chapter 2, chapter 5, art-pipeline packer, magitech-r2, ship-fx plumes, two ship-life tests); each file passed re-run alone (chapter 2, art-pipeline, ship-fx 64/64; chapter 5 and magitech-r2 25/25; ship-life 33/33 with a 30 s limit). New tests: `tests/unit/cradle-rig.test.ts` (10), the Worldbreaker's jaws in `tests/unit/ship-life.test.ts`, the mining-range guard in `tests/integration/world-scale.test.ts`, the Dominion's margin in `tests/unit/flight-feel.test.ts`.
- Mount ids, counts and kinds unchanged on all six (plan and `content/hulls.json`).
- `node tools/qa/ship-life-sheet.ts` on the six: rest pose identical to the atlas sprite, no holes, nothing comes away, 0 cracks in moments and tours except the Worldbreaker's grip line opening when its mandibles part (36 px, mining pulse and dock), which is the move.
- In game (production build, headless Chromium, 1280x720, combat tester): the Crownbreaker fight widens to 801x338; the Dominion 981x414; the Worldbreaker in a fight with its jaws shut and empty; no console errors.
- `npm run art:review` run; `art/review/portrait-candidates.png` restored (unrelated churn).

### Not verified
- Nobody has played it; not on a device. `npm run qa:capture` not run (per brief). A held rock has not been seen in a running game: nothing can grab one until ticket 3 (UI and tester); the jaws are shown composed through the same rig in `worldbreaker-jaws-*.png` and unit-tested. Docking the Dominion only checked by the content rules and tests. Still open from ticket 2: chips and cracks on the held rock, cradle sounds, collision grown forward with a rock held (domain).
## 2026-12-10 — M7-SHIP-SCALE-HEAVY: the other nine heavy hulls redrawn bigger, more detail on all ten

Owner, 2026-12-10: "Yes keep going. The largest ships also need a bit more detailing so they're not too blocky and plain." Branch `m7-ship-scale-heavy` (from `claude/optimistic-newton-c2ems9`, 89c8b7c). Nothing in `src/`, no save schema change. Evidence: `docs/testing/evidence/m7-ship-scale-heavy/README.md`.

- **Redrawn, candidate:** Dredger 81 → 115 px, Bastion 84 → 118, Reliquary 86 → 121, Hearth 88 → 123, Chimera 90 → 126, Hammerhead 94 → 130, Nomad 96 → 133, Atlas 97 → 134, Titan 107 → 146. Each is a new recipe at the same pixel size, keeps its silhouette and parts, and has a detailing pass (seams, plate layers, hatches, vents and louvres, lit ports, pipes, armour edges, docking points; checker fills replaced by structure; no noise or dither). The Specter keeps its pilot length (104) and gets the same detailing pass.
- **What follows the hull:** gun marks are scaled (`RESIZED_MARKS`), then plans, main mounts, arcs and turning are regenerated, for these nine hulls' entries only. Same slot ids, counts and mount kinds. The Hammerhead's owner rack seats move to the new end walls; the Reliquary's extras are now port and starboard guns by the plain rules (same kinds as before). Collision grows with the length (47/45/39/45/48/53/42/47/58). The Breaker goes 30 → 42, the arcshell frigate 32 → 45, Kade's contact 34 → 48. Docks are unchanged (the widest hull is still 78).
- **Ship life re-cut** on the new pixels for the nine (`art/recipes/ship-life/<hull>.json`), with the same parts, moves and signatures. The Specter's manifest is unchanged.
- **Tools:** `tools/qa/m7-ship-scale-heavy-capture.ts` (new: in the combat tester, the starter ship against the Breaker and against the arcshell frigate, and the player in the Titan).

### Verified
- `npm run art:compile -- --update-hashes` (280 images, 731 atlas sprites). `npm run check`: validate:repo, typecheck, lint, validate:content and art:compile pass. Tests: 1798/1803 under load (load about 8 on 4 cores, other batches running). The 5 failures were all timeouts (4 at 5 s, 1 at 30 s) in `chapter2`, `chapter5` and `ship-life`. Each passed when rerun alone: ship-life 33/33; chapter 2 and 5 39/39 with a 60 s limit. `npm run validate:repo`, and `npm run build` (the usual chunk-size warning).
- Updated tests: `hardpoint-seat` (the Hammerhead's rack seam rows 46..50; the Reliquary's extras are no longer "converted", and their port/starboard kinds are asserted directly).
- `node tools/qa/ship-life-sheet.ts` on all ten: rest pose identical to the atlas sprite, 0 cracks (moments and tour), no part comes away, no holes.
- In game (production build, headless Chromium, 1280x720, combat tester): the Breaker, the arcshell frigate and the Titan are drawn at their new size, the canvas stays 640x270, and there are no console errors.
- `npm run art:review` was run. Its sheets (fleet, M0, catalogue) show the new hulls but were put back and are not committed, so the three parallel batches do not conflict on binary files. The lead can regenerate them after merging. `art/review/portrait-candidates.png` was restored.

### Not verified
- Nobody has played it, and it has not run on a device. `npm run qa:capture` was not run, per the brief. The new art has only been judged by the agent at 1x and 4x. Stations stay their old size, so the heavies are now longer than Dock Nine's sprite (the separate station-scale question). Docking with a 146 px Titan was not seen in the game; only the content dock rule passed.

## 2026-12-10 — merged M7-WORLDBREAKER-02 ticket 1 (rock capture rules, save schema 35)
- Merged `m7-worldbreaker-rules` (d605296) on top of the resize pilot; STATUS and DECISIONS conflicts kept both sides; `content/hulls.json` merged cleanly (the Worldbreaker's grip beside the pilot's new collision sizes). `npm run check` 1803/1803 on an idle machine, `validate:repo`, `art:compile` and `npm run build` pass. Pushed. Save schema is 35.
- No Play build: nothing in it can be seen or played until tickets 2 (art and ship life) and 3 (controls, words and tester).

## 2026-12-10 — Play build v63 (resize pilot: Mole, Specter, Leviathan redrawn bigger; big-ship view)
- Merged `m7-ship-scale-pilot` (b678e5f) cleanly. `validate:repo`, `art:compile` and `npm run build` pass. Tests: the full run under heavy load (two balance runs from the parallel Worldbreaker ticket, load 11 on 4 cores) gave 13 then 3 timeouts and no wrong results; every timed-out file passed when re-run (chapter 2, 4 and 5 with a longer limit, 58/58; `magitech-r2` and chapter 5 alone, 25/25). 1763 others passed. Pushed.
- Published Play v63 (artifact 99SGKqtmknEJKorZkW9kMq).
- Not verified: nobody has played it; not on a device; the Leviathan docking at a station not seen in the game.

## 2026-12-10 — M7-SHIP-SCALE-PILOT: Mole, Specter and Leviathan redrawn bigger

Owner, 2026-12-10: ships "aren't really bigger" class to class; capitals "should be a bit bigger"; yes to a pilot of three. Branch `m7-ship-scale-pilot` (from `claude/optimistic-newton-c2ems9`, 63c7ac7). Nothing in `src/domain`, no save schema change. Evidence: `docs/testing/evidence/m7-ship-scale-pilot/README.md`.

- **Redrawn, candidate:** Mole 51 → 62 px (M), Specter 72 → 104 (H), Leviathan 145 → 210 (C), each a new recipe at the same pixel size with more structure in its maker's palette and grammar (`art/recipes/hulls/{mole,specter,leviathan}.json`); nothing stretched.
- **What follows the hull:** gun spots from the owner's marks scaled to the new length (`RESIZED_MARKS` in `tools/art/hardpoint-plan.ts`), then main mounts, arcs and turning regenerated (`content/hardpoint-plan.json`, `hulls.json`, `main-mounts.json`, `hull-arcs.json`, `hull-turning.json`); same slot ids, counts and mount kinds. Collision 21/24/54 → 26/35/78, the Crownbreaker 50 → 72. Engines, lights, utility seats, ward stone, gems, signature seam re-placed. Three dock radii up (Dock Nine 172, Foundry Exchange 168, the Ninth 168). Recipe size ceiling 192 → 288.
- **Ship life re-cut** on the new pixels (`art/recipes/ship-life/{mole,specter,leviathan}.json`): same moves; Specter plates slide 2 px, Leviathan signature ram 3, flats 2 and 3.
- **Big-ship view:** `BIG_SHIP_VIEW` in `src/render/flight-camera.ts` (render only, on): flying a capital-length hull (180 px or more), or with one locked within 600 px, the view widens in whole steps (270 → 338 rest height for the Leviathan); eased, instant under Reduce motion. Speed effects stay off.
- **Tools:** `tools/qa/m7-ship-scale-pilot-capture.ts` (new: combat tester, player in the Mole and in the Leviathan, the starter against the Crownbreaker).

### Verified
- `npm run art:compile -- --update-hashes`; `npm run check` (validate:repo, typecheck, lint, validate:content, art:compile pass; tests 1764/1766, the two failures were 5 s timeouts under machine load in `tests/integration/chapter2.test.ts` and the ship-life "every mode pose" test, both pass when rerun: 54/54); `npm run validate:repo`; `npm run build` (the usual chunk-size warning). New test: the big-ship view in `tests/unit/flight-feel.test.ts`. Updated tests: ship-life (Leviathan ram 3), hangar size bands, world-scale dock radius, art-pipeline size ceiling.
- `node tools/qa/ship-life-sheet.ts` on the three: rest pose identical to the atlas sprite, 0 cracks, no part comes away, no holes.
- In game (production build, headless Chromium, 1280x720, combat tester): Mole at 640x270; Leviathan and the Crownbreaker fight widen to 801x338; no console errors.
- `npm run art:review` run; `art/review/portrait-candidates.png` restored (unrelated churn); the fleet, M0 and catalogue sheets show the new hulls.

### Not verified
- Nobody has played it; not on a device. `npm run qa:capture` not run (per brief). The other 23 medium, heavy and capital hulls are unchanged, so for now the Mole and Specter sit at the top of their classes. Docking with the Leviathan at a station only checked by the content rule and the stations test, not seen in the game.
## 2026-12-10 — M7-WORLDBREAKER-02: rock capture, the game rules (ticket 1 of 3)

Branch `m7-worldbreaker-rules` (from `claude/optimistic-newton-c2ems9`, 63c7ac7). Domain, content, save and read model only: no UI, art, sound or player words. Paper: `docs/design/worldbreaker-rock-capture-2026-12.md`; every choice and number in DECISIONS 2026-12-10 "rock capture, the game rules".

- **Grip in content:** `HullDef.grip` (`content/hulls.json`, validated in `src/content/load.ts`), set only on the Worldbreaker (largest a boulder, reach 30, grab at 15 u/s or slower, 40° either side of the nose, clamp heat 8/s, 2 damage per unit chipped, cracks at half its caught units, carry speed/turn 90/85% meteoroid, 75/65% rock, 55/45% boulder). A smaller grip on the Ox or Sifter later needs content only.
- **Rules:** `src/domain/cradle.ts` (new, pure). Commands `GrabRock`, `ReleaseRock`, `CrushRock {on}`, `SellRock {quoteVersion}` in `src/domain/commands.ts`; carry weight and the crush step in `src/domain/world-step.ts`; hits from ahead chip the rock and a tow drops it in `src/domain/combat.ts`. A caught rock leaves its field as a mined-out one does (same regrow); crushing runs at the tools' mining rate; selling whole pays exactly the Sell quote for its units. StartMining refused while holding (`jaws-busy`), SwitchShip refused (`rock-held`).
- **Sealed cores:** `SystemDef.core` (`content/systems.json`); about 1 in 50 rocks and boulders (1 in 15 rich), found only by a deep scan, come out as existing goods when the rock is sold whole, once per rock (flag `core.<sector>.<rock>`).
- **Read model:** `src/application/cradle-views.ts` `selectCradle` (held rock, jaws open and width, grab and crush blockers, sale quote with its quote version). Not wired to any scene yet.
- **Save schema 35:** `systems.cradle` (`HeldRockState`), migration v34 to v35 (empty jaws), checks on load (known rock, resource, sector, core goods; a hull whose grip fits; units and chips within what was caught). Fixture `tests/fixtures/save-v34-worldbreaker-ore-crown-beside-whole-boulder.json` (from `tools/qa/fixture-worldbreaker-v34.ts`).
- **Placeholder ids** (words ticket): refusals `cradle.<code>` (no-grip, docked, jaws-full, no-rock, alive, cut, too-big, too-fast, out-of-reach, not-ahead, no-tool, cargo-full, not-docked, not-traded, credit-cap, jaws-busy, rock-held). The eight new events (`RockGrabbed`, `RockChipped`, `RockCracked`, `RockReleased`, `CrushStarted`, `CrushStopped`, `RockCrushed`, `RockDelivered`) are silent in `src/audio/routing.ts`; four of them trigger an autosave.

### Verified
- `tests/integration/worldbreaker-cradle.test.ts` (new, 37 tests): every grab refusal, command id replay, no copying and the same regrow as mining, ore conserved, weight steps and the in-flight speed, exact heat, tools busy, a skirmisher's shots from ahead chip the rock before any hull hit and from behind reach the hull, cracking, the tow, let go, crush rate equal to mining, crush stops and refusals, sell whole equal to the Sell quote, no money loop (catch-and-sell equals mine-and-sell for boulder, rock and meteoroid, a chipped rock pays less), cores (rarity, determinism, scan needed, once only, lost on crush and let go), the read model, the v34 fixture loading, a save round trip mid-crush with chips, broken saves refused, determinism.
- `tests/integration/helpers.ts` invariants check a held rock. Older save tests strip the new field.
- `npm run check`: 138 files, 1802/1802. `npm run validate:repo` ok. `npm run build` passes (the usual chunk-size warning).
- `npm run balance` run once (100 seeds x 4 agents x 90 min, 2,417 s): every one of the 400 runs is the same, column for column, as the same command on the base commit 63c7ac7 (run from a scratch copy; only the content hash differs), so existing play does not move. Medians: miner 33,877 credits an hour, contractor 33,968, colonist 39,897, hunter 2,086. The generated `docs/balance/` files were put back (not committed). The harness never flies the Worldbreaker (its pilots buy up to the Titan) and never grabs, so it says nothing about rock capture.

### Not verified
- Nobody can grab in the game yet: no button, tester or art (tickets 2 and 3; the combat sim refuses the four commands, they are not in `SIM_COMMANDS`). `npm run qa:capture` not run (per brief); no browser or device run. All numbers are drafts awaiting a balance pass that reaches the Worldbreaker.
- Hooks left, not built: mooring at the claim, whole-rock contracts, the Lurker in disguise (refused as `alive` for now).

## 2026-12-10 — Play build v62 (all 32 sprites move: the capitals; hostile cues, leaning attachments, fewer holes)
- Merged `m7-ship-life-polish` (3765a41), the Worldbreaker papers (`m7-worldbreaker-02`, 63f2251; ideas from `m7-worldbreaker-01` added by hand, that branch not merged) and `m7-ship-life-05` (25ef0d5). Doc conflicts kept both sides; art hashes regenerated; NEXT's ship life list tidied (the capitals are done).
- `npm run check` 1765/1765, `validate:repo`, `art:compile` and `npm run build` pass. Pushed.
- Published Play v62 (artifact 99SGKqtmknEJKorZkW9kMq). Every sprite moves (31 flown hulls plus the Taproot concept).
- Not verified: nobody has played it; not on a device; no browser smoke test of the published page; the Worldbreaker's capture and release moves are not wired (no game cue yet).

## 2026-12-10 — M7-WORLDBREAKER-01: catching and delivering whole rocks (paper)

Owner, 2026-12-10: "the one with the meteor in the mandibles should have special features to capture and deliver qualifiable meteoroids etc". Branch `m7-worldbreaker-02` (from `claude/optimistic-newton-c2ems9`, c1bcd4c; a first attempt was lost to a restart). Paper only: no code, content, art or save change.

- **The paper:** `docs/design/worldbreaker-rock-capture-2026-12.md`. The Worldbreaker clamps a whole, uncut rock (up to a boulder, the size its picture holds) and carries it: sell it whole at a station (same market quote and price drop as its ore), crush it into the hold on the move with its four jaw cutters, or later fill a whole-rock contract or park it at the home rock as a drone-mined node. Costs: one at a time, slower and wider turns by weight, a steady clamp heat draw, the tools busy, the rock takes hits from ahead and cracks. No new money: a rock is worth only its units. Motion: jaws open to the rock's width, clamp to its outline and lock, the rock settles forward when braking and lags in turns, the cutters grind it down, and the dock hand-over is one slow push across the apron.
- **Effort:** first version 3 build tickets (domain with save schema 35, art and ship life with the rock taken out of the hull picture, UI and tester); the full idea 4 more. No hour figures (DECISIONS 2026-12-10).
- **Owner questions:** three in its section 6 (what "qualifiable" means, meteoroids only or up to a boulder, the Worldbreaker as a chapter 7 capital choice).

### Verified
- Every fact read from `content/hulls.json`, `content/sectors.json`, `content/resources.json`, `content/contracts.json`, `art/recipes/hulls/worldbreaker.json` and the domain code (`rocks.ts`, `rock-looks.ts`, `new-game.ts`, `contracts.ts`, `drones.ts`, `colony.ts`, `commands.ts` `RecoverWreck`, `save-codec.ts` schema 34) and the masterplan (v1.0 §5, §6, §8, §11, 7.2, 8.3).

### Not verified
- No balance run; all numbers are drafts. `npm run validate:repo` ok. `npm run check`, `npm run build` and `npm run qa:capture` not run (docs only, no game change; no `node_modules` in this checkout).

## 2026-12-10 — M7-SHIP-LIFE-POLISH: hostile cues, leaning attachments, one-pixel holes

Branch `m7-ship-life-polish` (from `claude/optimistic-newton-c2ems9`, a8fd9f6). Render only: nothing in `src/domain`, no save schema change, no manifest or art change (art hashes unchanged). Evidence and before/after tables: `docs/testing/evidence/m7-ship-life-polish/README.md`.

- **Hostile cues:** `src/render/hostile-life.ts` (new, pure) turns a hostile's state into its ship-life cues; `src/render/flight-scene.ts` feeds it. Gun recoil on each hostile bolt tick, missile `launch` from `MissileLaunched` events, the Arcshell refill (`wardCharging`) while its shield climbs below full, and a shell break (`wardBroke`) when it hits zero. Heat and cargo stay neutral: hostiles have neither. The launch is wired but no hostile with a launch move fires missiles today (the Breaker's Chimera has guns only).
- **Attachments lean:** plumes and retro puffs turn with their part's lean (`lifeTilt` in `src/render/ship-life.ts`, half heading steps, from the memoised seat pixel); the R2b signature piece rides its seat pixel (`src/render/ship-fx-layer.ts`, `src/render/ship-magic-layer.ts`). Lamps already did; none sits on a leaning part.
- **One-pixel holes:** `composeLife` fills a 1 to 2 px gap where a leaning or sweeping part pulls from its neighbour, and a pinhole inside the hull; the rest pose is unchanged and plain slides still open (Osprey seams). Holes on the listed hulls: Shade 5 to 1, Sifter 2 to 0, Burro 1 to 0, Gnat 3 to 0, Jackal 6 to 1, Lantern 1 to 1, Mule 1 to 0, Wasp 7 to 0, Osprey 17 to 12; the ones left are notches the hull has at rest moving with their part, and the Osprey's seams. Also to 0: Bastion, Chimera, Hammerhead, Hearth, Nomad, Reliquary.
- **Tools:** `tools/qa/ship-life-lean-sheet.ts` (new, before/after lean pictures), `tools/qa/m7-ship-life-polish-capture.ts` (new, combat tester against the arcshell frigate and the skirmisher), `tools/qa/ship-life-sheet.ts` (holes beside a rest notch counted apart; recoil and missile windows 300 to 700 ms so a lagging part is caught). E2e probe `window.beltbornHostileLife`.

### Verified
- `npm run check`: 137 files, 1760/1760 tests (`tests/unit/ship-life-polish.test.ts` new, 10 tests: cue mapping, Bastion ward and Chimera reel through `stepLife`, rest pose unchanged on every living sprite, lean joints stay joined, Osprey brake seam still opens, no enclosed pinholes, plume tilt, crystal seat). `npm run validate:repo` ok. `npm run art:compile -- --update-hashes` (no hash change). `npm run build` passes (the usual chunk-size warning).
- Sheet tear check re-run on all 26 living sprites (table in the evidence README); hole crops before and after at 8x; lean pictures at 4x.
- In game (production build, headless Chromium): the arcshell frigate's refill reported 4.5 s after the player stopped firing and shown in its pose; the skirmisher's recoil count rising while it fires. No console errors.

### Not verified
- Nobody has played it; not on a device. `npm run qa:capture` not run (per brief). The hostile missile launch cue has no hostile to show it. The Tern's recoil (player and hostile) never reaches a whole pixel (stiff spring), unchanged. Kestrel, Manta and Taproot keep holes from plain part slides (manifest work, not done here).
## 2026-12-10 — M7-SHIP-LIFE-05: the six capital hulls move, one signature move each

Owner, 2026-12-10: ships must feel like "dynamic, practical, logical things ... not JPEGs that just are dragged"; capitals are enormous, with many crews at work and big structures doing real jobs. Branch `m7-ship-life-05` (from `claude/optimistic-newton-c2ems9`, a8fd9f6). Render and art data only: nothing in `src/domain`, no save change, no runtime change; all art candidate.

- **Six manifests** (`art/recipes/ship-life/{leviathan,forge-ark,mothership,worldbreaker,dominion,meridian-one}.json`), in the order hostiles fly them (only the Crownbreaker flies a capital, a Leviathan), then by price. Parts, feel, modes, vents and one signature move each, written in README §4e so they carry over to the bigger redraw the owner wants later: Leviathan ram runs out and the armour flats fold back behind it (combat); Forge Ark drill mast drives out and the two tool arms rake ore into the forge in turn (mining); Mothership launch doors slide back bay by bay, fore to aft, over and over (combat); Worldbreaker mandibles open and clamp, the carried meteoroid settles forward on a brake and back on a burn, and is handed over at the dock (owner direction relayed by the lead, mid-ticket); Dominion twin battle hulls run out on telescoping braces, a pixel at a time (combat); Meridian One's ring of slabs turns clockwise slab by slab while the inner arcs turn back, winding the Arcshell (the ward cue). 32 of 32 sprites move.
- **Tears:** the sheet tool's crack count is 0 on five hulls. The Worldbreaker's (up to 39 px at the hand-over) is the rock leaving its seat or a mandible opening: the move itself, not a tear. Five cuts were changed to get there (the Leviathan flats cut as full columns, the Mothership doors made to slide only inward, the Worldbreaker crown left still, the Dominion shoulder pixel, the Meridian spire stretching); two 1 px outer-edge notches remain (Mothership aft door), listed in the evidence README.
- **Tools and tests:** the six added to `tools/qa/ship-life-sheet.ts`; `tests/unit/ship-life.test.ts` gets a capital block (staging of each signature, the Worldbreaker's carried mass and hand-over, the Arcshell winding) and the shared "reaches every mode" test now waits each hull's own shift plus its latest lag (capitals shift in up to 1.6 s, past the old 1.3 s window); `tools/qa/m7-ship-life-05-capture.ts` flies the combat tester against the Crownbreaker.

### Verified
- `npm run art:compile -- --update-hashes` (six ship life manifests compiled, hashes updated); `npm run check`: validate:repo, typecheck, lint, content, art:compile, 136 files, 1755/1755 tests. `npm run validate:repo` ok. `npm run build` passes (the usual chunk-size warning).
- Sheet tool on all six (`docs/testing/evidence/m7-ship-life-05/`): the rest pose is the atlas sprite on every hull; cracks 0 on the Leviathan, Forge Ark, Mothership, Dominion and Meridian One; the Worldbreaker's seams (14 on a brake or burn, 7 in the mining pulse, 39 at the dock) are the rock and mandibles moving. Strips, tours and move lists viewed.
- In game: the combat tester against the Crownbreaker's Leviathan (`tools/qa/m7-ship-life-05-capture.ts`), 12 crops, no console errors. `npm run art:review` rewrote `art/review/portrait-candidates.png`; restored.

### Not verified
- Nobody has played it; not on a device. Owner review of every move pending (all candidate).
- The Worldbreaker's capture and release, and the Crownbreaker's heat fins, wait on cues the game does not send yet (NEXT). `main` (polish: fillJoints, fillPinholes, hostile cues) is not merged into this branch; the lead merges.

## 2026-12-10 — Play build v61 (ship life 04: the ten heavy hulls; 26 sprites move)
- Merged `m7-ship-life-04` (fe380e3) on top of `m7-ship-life-03`. Conflicts: the hull list in `tools/qa/ship-life-sheet.ts` and the new tests in `tests/unit/ship-life.test.ts` (kept both; the merge had dropped one block's closing braces, restored), the art hash file (regenerated with `art:compile -- --update-hashes`), and the docs (kept both). Both branches wrote a README §4c: the heavies are now §4d, and the references in STATUS, NEXT, DECISIONS and the evidence README follow. NEXT's ship life list is tidied: only the 6 capitals remain.
- `npm run check` 1750/1750, `validate:repo`, `art:compile` and `npm run build` pass. The sheet tool's crack check reads 0 on the last hull run; per-hull results are in the two evidence folders.
- Published Play v61 (artifact 99SGKqtmknEJKorZkW9kMq). 26 of 32 sprites move (25 flown hulls plus the Taproot concept); 6 capitals remain (about 27 h).
- Not verified: nobody has played it; not on a device; no browser smoke test of the published page. Hostile heavies do not yet get the recoil, launch, heat, ward and cargo cues (NEXT, about 2 h).

## 2026-12-10 — Play build v60 (ship life 03: 16 hulls move, one signature move each)
- Merged `m7-roster-01` (b09bd25, paper only) and `m7-ship-life-03` (edc061d); STATUS and DECISIONS conflicts kept both sides. `npm run check` 1748/1748, `validate:repo`, `art:compile` and `npm run build` pass. Pushed.
- Published Play v60 (artifact 99SGKqtmknEJKorZkW9kMq). 16 hulls move (15 flown plus the Taproot concept); the heavy batch (M7-SHIP-LIFE-04) is still in progress.
- Not verified: nobody has played it; not on a device; no browser smoke test of the published page.

## 2026-12-10 — M7-ROSTER-01: early and mid-tier roster paper

Owner, 2026-12-10: "we need some more early to mid-tier ships. More variations, more options. But we want the unique ships to have unique animations just like you have on the Jackal." Branch `m7-roster-01` (from `claude/optimistic-newton-c2ems9`, 0f11f8a). Paper only: no content, art recipe, code or save change.

- **The paper:** `docs/design/roster-early-mid-2026-12.md`. Where the roster is thin (every ship under 38,000 Cr is human-built; no tug, cheap scout, precision miner or support ship early; small ships stop at 5,500; nothing between 8,000 and 14,000; Dock Nine sells every hull from chapter 1). Seven proposals from the masterplan's planned families, one per maker, each with a signature move and its reason: Ox (Union tug, push plate), Murmur (Morrow scout, listening horns), Bell (Quor miner, ringing tines), Claw (Varkuun brawler, slab shield wall), Bloom (Glubbi hot-work ship, sloshing crew and swelling tanks), Vow (Klykk escort, steers with its engine arms), Rookery (Nimbri missile ship, missile vanes). Cost about 155 working hours plus review; suggested first batch Murmur, Bell and Vow (already drawn). Three owner questions.
- **Picture:** `docs/design/roster-early-mid/lineup-{1x,3x}.png` by the new design tool `tools/art/roster-sketches.ts` (the five existing candidate recipes drawn unchanged, the Ox and Claw as flat sketches).

### Verified
- Every table fact read from `content/hulls.json`, `content/sectors.json`, `content/systems.json`, `art/recipes/hulls/`, `art/recipes/ship-life/` and the masterplan (v1.0 §8, v1.1 §6). The line-up viewed at 3x.
- `npm run check`: validate:repo, typecheck, lint (with the new tool), content, art:compile (no hash change), 136 files, 1744/1744 tests. `npm run build` passes (the usual chunk-size warning).

### Not verified
- No balance run with the proposed ships; all numbers and hours are drafts. The Ox and Claw sketches are flat shapes, not art. `npm run qa:capture` not run (no game change).
## 2026-12-10 — M7-SHIP-LIFE-03: v2 finished on the second eight, four medium hulls, one signature move each

Owner, 2026-12-10: ships must feel like "dynamic, practical, logical things ... I don't want them to feel like JPEGs that just are dragged", and unique ships get unique motion. Branch `m7-ship-life-03` (from `claude/optimistic-newton-c2ems9`, 0f11f8a). Render and art pipeline only, nothing in `src/domain`, no save change; all art candidate (ART_REVIEW "Ship life v2 finished on the second eight, four medium hulls").

- **The second eight finished** (Burro, Gnat, Pipit, Jackal, Lantern, Mule, Wasp, Osprey): side jets and a retro port on the pixels of their own parts (6 vents each), the rest of their §4b mode ideas, and one signature move each with its reason (`docs/design/ship-life/README.md` §4c): Burro forklift at the dock, Gnat plate hackle on a target lock, Pipit centre mouth breathing for warp, Jackal claw lunge and jaw clamp while boarding, Lantern dish leading into the turn, Mule dock wave down the spine, Wasp flats in two heat detents (its blades 1 px bigger, they were hard to see at 1x), Osprey scan ripple.
- **Four medium hulls live** (`art/recipes/ship-life/{mole,sifter,shade,tern}.json`, v2 from the start): Mole alternating cutters mining; Sifter crane clamp hauling ore while its torch cuts; Shade folding only its original Vela nacelle at cruise (the welded pylon cannot); Tern gun heads converging on a target lock. 16 of 32 sprites live.
- **Two new cues** (`src/render/flight-scene.ts`, read only): a target lock (the selected target is a hostile) and a boarding link running; two optional per-part moves `lock` and `board` (`tools/art/lib/ship-life.ts`, `src/render/ship-life.ts`). Held information (shown under Reduce motion), and busy (no idle breath or parking). Drone launch is not wired: drones are deployed at claim sites, not launched from the ship.
- **1x tear check:** `tools/qa/ship-life-sheet.ts` now reports, per moment, pieces that come away from the hull and holes opened in it. It found the Shade nacelle's fin and tail and the Sifter engine's flange left behind on the core (fixed). The sheet also has `target lock` and `boarding` moments and a boarding segment in the tour.
- **QA:** `tools/qa/m7-ship-life-03-capture.ts` (production build: Gnat and Tern with a target lock, the Jackal boarding, the Shade at cruise).

### Verified
- `npm run check`: 136 files, 1748/1748 tests. `npm run build` passes (the usual chunk-size warning). `npm run validate:repo` ok. `npm run art:compile -- --update-hashes` (new life frames for the four mediums and the Gnat). `npm run art:review` run; `art/review/portrait-candidates.png` restored (it changes on every run).
- `tests/unit/ship-life.test.ts` (26 tests, 4 new): the mediums compile as candidates; all twelve have a side jet and a retro port on a part; lock and boarding moves hold (Reduce motion too) and let go, and a hull without them stays at rest; the Mole's cutters alternate and bite 2 px; the Wasp's flats reach 2 px at full heat; the Lantern's dish leads both turns; the Shade's nacelle folds at cruise while the pylon stays; the Mule's first rack docks before its last; the Burro's prongs fork; the Sifter's clamp hauls. The existing mode, reach, mount and determinism tests cover the four new hulls.
- Sheets (`docs/testing/evidence/m7-ship-life-03/`): every move of the twelve labelled at 1x and 4x, moves logs (rest pose identical to the atlas, palette only, hard alpha, Reduce motion checks, tear check), a tour GIF per hull, a 1x contact sheet. Viewed at 1x and zoomed.
- In-game (production build, headless Chromium, 1280x720): Gnat plate held forward and out on a lock, Tern guns converged, Jackal claw and jaws on a running boarding link, Shade in mode `cruise` with only the nacelle moved; no console errors (`ingame-*.png`, `ingame-log.txt`). One run failed to reach the preview server (connection refused) and passed on a rerun.

### Not verified
- No phone, no human play; whether the moves read at 1x is the owner's call. The Tern's moves are 1 px. Puffs are 1–4 px.
- Single-pixel notches remain in some leaning moves (listed in the evidence README; most predate this ticket). The Osprey comes apart by a seam on a stop and when parked, by design.
- Mining, scan, dock and warp signatures (Burro, Pipit, Mule, Osprey, Mole, Sifter) are verified offline and by unit test, not in the running game; the in-game hulls flew with no fit, so no guns were drawn.
- Hostile ships do not get the lock or boarding cues. Plumes, lamps and the signature pieces still shift with their part but do not lean with it (left for a follow-up).
## 2026-12-10 — M7-SHIP-LIFE-04: ship life on the ten heavy hulls

Owner, 2026-12-10: ships are "dynamic, practical, logical things", not "JPEGs that just are dragged"; unique ships get unique motion. Branch `m7-ship-life-04` (from `claude/optimistic-newton-c2ems9`, 0f11f8a). Art data, tests, QA tools and docs only: nothing in `src/domain` or `src/render`, no save schema change. All art candidate.

- **Ten manifests** (`art/recipes/ship-life/{chimera,bastion,dredger,atlas,specter,hammerhead,hearth,nomad,reliquary,titan}.json`), in the order hostiles fly them (the Breaker's Chimera, the Helix arcshell frigate's Bastion) then by price; v2 vocabulary from the start: parts cut from each hull, the maker's feel (slow springs, long lags, big parts answering one after another), modes, 3–7 vents each, and one signature move each with its reason (`docs/design/ship-life/README.md` §4d): Chimera harpoons run out and cock in turn; Bastion shield wall locks bow to stern; Dredger cutters roll like pistons; Atlas arms ratchet the stacks to the cranes; Specter plates slide in to run silent; Hammerhead head hammers; Hearth vessels breathe with the furnace; Nomad masts open like a caliper; Reliquary slabs part and the monolith opens its seam; Titan hoppers kick aft like a bucket line. 22 hulls now move (21 flown hulls plus the Taproot concept); 10 flown hulls remain.
- **No tears:** outward moves stretch, tucks keep a hard edge, and short stretching riders hold the joints (booms, braces, clamp jaws, pod rails, a chute lip). `tools/qa/ship-life-sheet.ts` now counts cracks (hull pixels that open with hull on both sides) per moment and per tour frame, and lists the heavy hulls.
- **In game:** `tools/qa/m7-ship-life-04-capture.ts` flies the combat tester against the Breaker and the arcshell frigate (production build).

### Verified
- `npm run check`: 136 files, 1746/1746 tests. `npm run validate:repo` ok. `npm run build` passes (the usual chunk-size warning). `npm run art:compile -- --update-hashes` run (hashes committed); `npm run art:review` run and `art/review/portrait-candidates.png` restored.
- `tests/unit/ship-life.test.ts` (24 tests, 2 new): the ten compile as candidates with vents and move in their signature mode; the Bastion's tiers lock bow to stern and the Titan's hoppers kick in turn. The generic tests cover every living sprite (rest pose, ownership, budget, mains on the core, guns follow their part through every mode, every mode reached with and without Reduce motion, ward extents).
- Sheets (`docs/testing/evidence/m7-ship-life-04/`, README there): strips at 1x and 4x, moves logs, tour GIFs and a 1x contact sheet for all ten; rest pose identical to the atlas sprite, palette only, Reduce motion checks pass. Cracks: none on seven hulls; Chimera 1 px in 12 tour frames, Hammerhead 3 px in the vectoring moment, Reliquary up to 8 px that is the gap between its floating slabs widening. Viewed at 1x and 6x crack maps.
- In game (production build, headless Chromium, 1280x720): the Breaker and the arcshell frigate attacking in their combat poses (harpoons out; armour tiers stepped out); no console errors.

### Not verified
- No phone, no human play; size, speed and character of the moves are the owner's call.
- In the in-game bursts the player's guns did not fire, so hostile hit reflexes are seen only in the offline strips.
- Hostiles get only speed, turn, hit, damage, cruise and combat cues: the Chimera reel's missile jerk, the Bastion's Arcshell-refill arc and heat tier, and cargo moves do not play on hostiles (listed in NEXT).
- `npm run qa:capture` not run (lead's instruction).

## 2026-12-10 — M7-SHIP-LIFE-V2: why a ship shifts (modes, reflexes, thruster puffs)

Owner, 2026-12-10: "think about the feasible reasons why we would need movement … turning or accelerating, decelerating, changing shifts or like shifting to sides or propelling itself … Make it interesting." Branch `m7-ship-life-v2` (from `claude/optimistic-newton-c2ems9`, with M7-SHIP-LIFE-02 merged in at 17a0077). Render and art pipeline only, nothing in `src/domain`; all art candidate (ART_REVIEW "Ship life v2").

- **The vocabulary** (`docs/design/ship-life/motion-vocabulary.md`, in plain words for the owner): continuous responses (surge, brake, turn, thrust vectoring, strafe roll, heat, cargo, low hull, Arcshell refill), modes the ship shifts into (warp/Fold, docking, mining, scanning, combat, cruise, parked), one-shot reflexes (recoil, missile launch, hit, near-miss flinch, rock shudder, spell cast, dodge, boost and STRAFE kick, Arcshell break) and thruster puffs (side RCS, turn, retro, heat venting, side thrusters ready).
- **Runtime** (`src/render/ship-life.ts`): modes eased from where each part is, arriving at 65% of the shift and, on makers that bounce, going a fraction of a pixel past and back (deterministic from the render clock); a mode can hold a slow pulse (the Kestrel's clamp chatter, the Manta's tail sway). Seven new channels and five reflexes; a 16-puff pool fed by vents placed on parts. Cues come from the scene's existing state, sim view and events (`src/render/flight-scene.ts`: lane transit, Fold, dock, mining beam, scan pulse, firing or attacked, speed share, heat bar, hold fill, Arcshell refill and break, rock bumps, near misses, missiles, spells, dodges, STRAFE). Hostiles shift into combat when attacking.
- **Manifests:** the Kestrel (mining clamps on the forks with a chatter, pods sag with cargo, a combat spread with the shoulder plates up, vent caps lift with heat, nozzle mouth flares on its last 2 rows), Needle (cruise tuck, spike telescopes to scan, crisp side puffs), Manta (wings furl for warp and spread for combat, the tail curls and sways while scanning, the slowest settle), Taproot (prongs open to cast, crystals rise while the Arcshell refills, the laser chatters mining, no bounce). The eight M7-SHIP-LIFE-02 hulls got 1–3 first moves each from their README mode ideas (no vents yet).
- **Format:** backward compatible; every new field is optional per part. The v1 `dock` move is now the dock mode. A vent must sit on its part's pixel (checked at compile time).
- **Fixes:** hit, bump and near-miss directions read the scene's atan2 angle (v1 was a quarter turn off). After the merge, guns, plumes and puffs share one memoised seat pixel (`mountPixel` from M7-SHIP-LIFE-02), moved exactly as its part.
- **Reduce motion:** modes, heat, cargo and the Arcshell still show, without spring, settle or pulse; reflexes are one pixel for 5 steps; sway holds still; puffs are kept.
- **Performance** (desktop container, under load from a parallel test run; not a phone): `stepLife` about 5 µs per ship per frame with every cue changing, allocation free; a new pose about 0.1 ms to compose and then cached per pose key; puffs are at most 16 live, 1–4 single-pixel rects each.
- **QA:** `window.beltbornLife()` under `?e2e=1` (read only: mode, live puffs, pose key); `tools/qa/m7-ship-life-v2-capture.ts` (Kestrel mining, sideways slide and retro bursts); `tools/qa/ship-life-sheet.ts` now draws four labelled rows per ship (continuous, modes, reflexes, puffs) and a tour.

### Verified
- `npm run check`: 136 files, 1744/1744 tests (no timeouts). `npm run build` passes (the usual chunk-size warning). `npm run art:review` and `npm run art:compile -- --update-hashes` run (no hash changes: v2 adds no pixels, only data). `validate:repo` and `validate:content` re-run after the last doc edits.
- `tests/unit/ship-life.test.ts` (22 tests, 10 new): every living hull reaches every mode pose (its pulse allowed) with and without Reduce motion, and under Reduce motion never passes its mark; the Kestrel settles past the mark and back; cruise, park, Fold and a lane arrival shift and unfold; every channel, reflex, mode and puff is deterministic on all 15 living sprites; Reduce motion keeps reflexes to 1 px and keeps puffs; vents lie on their part and a STRAFE puffs from the far side; tool and gun seats move with their part through every mode and stay on drawn pixels; hit angles follow atan2; every mode and pulse is within the ward pad; a v1 manifest (with `dock`) still compiles and animates.
- Sheets (`docs/testing/evidence/m7-ship-life-v2/`): every move of the four ships labelled at 1x and 4x, moves logs (rest pose identical to the atlas sprite, palette only, hard alpha, Reduce motion checks), tour GIFs (rest, cruise, combat with shots, strafe, dodge and turn, mining, scan, dock, warp and Fold, rest); `batch-02/` strips and logs for the eight. Viewed at 1x (2x zoom) and 4x.
- In-game (production build, headless Chromium, 1280x720): the Kestrel mining (mode `mining`, the forks clamp and chatter), a hard turn at speed (turn puffs, cruise drops out and back) and braking (retro puffs); no console errors. `ingame-*.png`, `ingame-log.txt`.

### Not verified
- No phone, no human play; whether the moves are the right size, speed and character is the owner's call. Puffs are 1–4 px and easy to miss at 1x; the Taproot's 1 px prong modes and the Needle's moves are subtle at 1x.
- The Kestrel has no STRAFE, so the in-game capture shows a slide and a turn instead; the Needle's STRAFE puffs are verified only offline. Combat, scan, dock and warp are verified offline and by unit test, not in the running game.
- The eight batch-02 hulls have no vents (no puffs) and only first modes; some of their README ideas need cues the scene does not give (target lock, boarding, drone launch).
- Puff colours follow the engine plume ramp; not checked against every magic ship's fire ramp in game. Hostile ships only get speed and combat cues.
- `npm run qa:capture` not run (lead's instruction).

## 2026-12-10 — M7-SHIP-LIFE-02: ship life for eight more hulls, guns ride their part

Owner, 2026-12-07/09: hand-crafted motion on every ship, the ship's own parts, no add-ons; parts push forward when the ship speeds up and back when it slows. Branch `m7-ship-life-02` (from `claude/optimistic-newton-c2ems9`, a1883f2). Render and art pipeline only; all art candidate (ART_REVIEW "Ship life, the second eight").

- **Eight hulls live** (`art/recipes/ship-life/{burro,gnat,pipit,jackal,lantern,mule,wasp,osprey}.json`, current motion set; personalities and 2–3 mode ideas each for the v2 modes in `docs/design/ship-life/README.md` §4b): Burro's cargo tiers settle one after another; Gnat's boom snaps and wobbles; Pipit's nacelles tuck and spread; Jackal's claw swings 3 px and its jaws open on the brake; Lantern's dish cups and billows and its fins sweep; Mule's ten racks settle in a front-to-back wave; Wasp is stiff and quick with little overshoot; Osprey's Tessel modules ripple outward and open hairline seams. Moves 1–2 px, 3 px only on the Jackal's claw. 12 of 32 sprites now live.
- **Guns ride their part:** `lifeMountShift` (`src/render/ship-life.ts`) seats a gun on the part that owns its anchor pixel (nearest within 3 px for an edge mount) and moves it exactly as that pixel moves; `ShipFx.mountShift` uses it for the player and hostiles. Every main mount on all 12 living sprites sits on the still core.
- **Ward fit:** kits are added to the hull mask at their seat and at ±the hull's largest part move (`src/render/flight-scene.ts`), so a moving gun stays inside the ward. Fits on the Kestrel, Needle and Manta grow slightly.
- **Kestrel flare:** the gap fill left the last pixel of a flare open, so the bell read as two lobes; it now fills the whole gap (up to 4 px). One solid bell 2 px wider; flare and stretch frames of all living hulls change, rest poses do not.
- **Tools:** `tools/qa/ship-life-sheet.ts` takes a ship list and `-` to skip tour frames and writes a contact sheet of the ships it ran; `tools/qa/m7-ship-life-capture.ts` takes a hull id (the starting fit moved onto it).

### Verified
- `npm run check`: 136 files, 1734/1734 tests (no timeouts). `npm run build` passes (the usual chunk-size warning). `npm run art:review` and `npm run art:compile -- --update-hashes` run.
- `tests/unit/ship-life.test.ts` (12 tests): the eight compile; under thrust every surge part moves forward or holds and on the brake some part moves back; every kit anchor lies on a part; every main mount sits on the core; at six poses each gun's shift equals its owning pixel's shift and that pixel lands where the gun is drawn; in flight the Jackal's weapon-1, the Lantern's utility-1/2 and the Osprey's weapon-1 move while the main guns hold; a flared row grows by exactly 2 and is solid.
- Sheet run on all 12 sprites: rest pose identical to the atlas sprite, Reduce motion holds the rest pose, palette colours and hard alpha only. Strips (1x, 4x), moves logs and tour GIFs for the eight, the Kestrel strips after the flare fix, and `contact-sheet-1x.png` of all 12 in `docs/testing/evidence/m7-ship-life-02/`; viewed at 1x and 4x.
- In-game (production build, headless Chromium, 1280x720): the Jackal with the starting autocannon on its main mount and the mining laser on the claw, idle, accelerating, braking, turning; the turret stays on the core, the claw, pod and jaws move. No console errors. `jackal-ingame-*.png` and `jackal-ingame-log.txt`.

### Not verified
- No phone, no human play; whether the moves have the right size and feel is the owner's call. The Wasp's moves are hard to see at 1x on dark gunmetal.
- Plumes, lamps and magic pieces still follow part boxes, not owned pixels (a lean is not followed). The ShipFx wiring is covered by the in-game stills, not a unit test.
- Mode-specific moves (combat, mining, cruise, docking, scanning, warp) are ideas in the README only; the parallel ship life v2 work wires modes. Its branch may also touch the gap fill lines in `composeLife`.
- `npm run qa:capture` not run (lead's instruction).

## 2026-12-10 — Play build v59 (ship life v2 and the second eight hulls)
- Merged `m7-ship-life-v2` (6253645) after `m7-ship-life-02`. `npm run check` 1744/1744, `validate:repo`, `art:compile` and `npm run build` pass. Pushed.
- Published Play v59 (artifact 99SGKqtmknEJKorZkW9kMq): modes (warp, dock, mining, scan, combat, cruise, park), reflexes, heat vents and thruster puffs on the 4 starter hulls; modes and leans on the 8 batch-02 hulls. 12 hulls move; 20 remain.
- Recorded the owner's rule for ship motion ("dynamic, practical, logical things", never "JPEGs that just are dragged") and the later wish for more early and mid-tier ships with their own moves (DECISIONS, NEXT, ROADMAP).
- Not verified: nobody has played it; not on a device; no browser smoke test of the published page.

## 2026-12-10 — Play build v58 (main guns on top, all round)
- Merged `m7-main-guns` (aacd6ef) cleanly. `npm run check` 1728/1728, `npm run build` and `validate:repo` pass. Save schema is 34.
- Published Play v58 (artifact 99SGKqtmknEJKorZkW9kMq).
- Not verified: nobody has played it; not on a device; no browser smoke test of the published page.

## 2026-12-10 — M7-MAIN-GUNS: a main gun on top of every ship, save schema 34

Owner, 2026-12-09: "main guns should always be mounted on top so that they can shoot from every direction, and auto guns can go on the sides or other portions on top. But every ship should have like a middle section that is for main gun or main guns. Let's keep the different variants of combat and just change this so I can have a more consistent firing experience." Branch `m7-main-guns` (from `claude/optimistic-newton-c2ems9`, 2758ae2). All placement and art changes are candidate (ART_REVIEW).

- **Main mounts:** a new mount kind `main`, a turret ring on the hull's spine in its middle section, all round (360°, tracking). One on small and medium hulls, two on heavy and capital hulls (fore-middle and aft-middle). Placed by `tools/art/main-mounts.ts` on the compiled art (clear of the cockpit glass, the signature magic piece and the other guns; it steps down to a wider section, an inlay, an edge overhang or "anywhere" only when nothing clean fits), written to `content/main-mounts.json`, `content/hulls.json` and `main-N` recipe anchors; `--check` runs in `validate:content`. Ten owner turret marks on the spine became the main mount in place: Kestrel, Lantern, Sifter, Osprey and Jackal (extra spots), Leviathan extra-2, Specter extra-1, Chimera extra-1, Reliquary weapon-1 (a hull gun on the nose), Nomad weapon-4 (a hull gun). Sheet: `docs/testing/evidence/m7-main-guns/main-mounts-sheet.png`.
- **Fire modes:** a main gun is yours (Manual) by default; turrets, the nose and the side mounts are Auto and join in once you fire (the 4 s follow from M7-COMBAT-HANDSON); missile racks stay Manual. A ship with no gun on a main mount keeps the old defaults (edge guns Manual), so an old save that was never refitted fires as before. A choice the pilot made in the Workshop is kept either way.
- **Styles and bindings:** every style (A, B, F, E) fires the main guns as "your guns"; E's volley is the main guns'. PC: left click the main gun (on a two-main hull the fore one), right click the main gun (the aft one on a two-main hull), middle click or X every main gun, F missiles. The reticle has a main arm and a small Auto square. Words: `narrative/passes/2026-12-09-main-gun-words.md` (FIRE and Workshop lines, Settings labels "Main gun", "Second main gun", "All main guns", "Missiles").
- **Loadouts:** the new game's Kestrel starts with its autocannon on the main mount (extra-2, all round). The tester's "Standard guns" arms the main mounts first, then the rest, within power. Hostiles are unchanged (their guns and arcs ignore main mounts; enemy tuning lives in `content/enemies.json`).
- **Save schema 34:** no new field. The v33 to v34 migration takes the promoted spots out of `openedSpots` (they are hull slots now) and refunds what the pilot paid for them (the recorded fee, or for a v28 save without one, the listed price); guns are never moved and fire mode choices are kept. Fixture `tests/fixtures/save-v33-kestrel-turret-spot-opened-lantern-parked.json` written by the v33 build (`tools/qa/fixture-spots-v33.ts`).
- **Balance** (`docs/testing/evidence/m7-main-guns/balance.md`): with the guns where they were, `ttk.ts` is byte-identical to before. With the first gun moved to the main (`--main-first`), short duels on the Jackal, Shade and Needle are faster (median 2%, 76 of 387 cells over 10%, up to 58%); the Breaker on the Jackal AC+ION 10.2% faster. Not tuned (DECISIONS 2026-12-10). Styles: E broke the 10% rule on main-first fits (113%, 120%); a light shot now heats its guns as the fire it is worth and a full volley is worth 104% (was 110%). Final: most against A 109% as written, 108% main first; every fight won in every style.

### Verified
- `npm run check`: validate:repo, typecheck, lint, content (with the main-mount check), art:compile, 136 files, 1728/1728 tests. `npm run build` passes (the usual chunk-size warning). `art:compile -- --update-hashes` run after the recipe changes.
- New tests: `tests/unit/main-mounts.test.ts` (placement rule on block masks, content invariants, groups, load refusals), `tests/integration/save-v34.test.ts` (migration, refund cap, refusal, every fixture v1 to v33 loads); fire-mode, volley and light-shot heat cases in `fire-modes` and `combat-style-charge`; 37 existing test files updated for the new slot and defaults.
- Headless Chromium play-test in the combat tester (a Wasp with an autocannon on the main and on each side, one skirmisher), styles A and B, phone 844x390 (touch through CDP) and PC 1280x720 (mouse): the side guns silent until the pilot fires; then the main gun hits the skirmisher beside (2) and behind (5) the ship and the side guns fire (14 shots); a control run with nothing held fires nothing. 18 of 18 checks, no page errors. Log and four stills in `docs/testing/evidence/m7-main-guns/`.

### Not verified
- No real phone or human play; whether the main gun makes firing feel more consistent is the owner's call.
- The four held runs give the same counts (the simulation is deterministic and the skirmisher flies the same path); E and F were not play-tested in the browser, only on the harness.
- Workshop, Settings > Controls and the reticle's new arms were not screenshotted. `npm run art:review` not run; the placement sheet was viewed.
- Hull descriptions still count only the edge mounts (proposal for the owner in the narrative pass). The tutorial and lessons do not mention the main gun.
- Under F the Auto guns keep following for 4 s while you steer.
- `npm run qa:capture` not run (lead's instruction).

**Owner questions** (suggested answers taken; say if not):
1. With a gun moved onto the main mount, short fights get faster (up to about half the time on some Jackal, Shade and Needle duels), because the gun now fires in every direction. Should that stay? Suggested: yes, keep it; it is what the main gun is for, and old fits are unchanged.
2. Five hull descriptions count gun mounts and leave out the new main guns. Should they be reworded as proposed in `narrative/passes/2026-12-09-main-gun-words.md`? Suggested: yes.

## 2026-12-09 — Play build v57 (combat styles A, B, F, E)
- Merged `m7-combat-styles` (0e4df0c) cleanly. `npm run check` 1707/1707, `npm run build` and `validate:repo` pass. Save schema is 33.
- Published Play v57 (artifact 99SGKqtmknEJKorZkW9kMq).
- Lead note: during the ticket an agent ran `npx stylelint`, which fetched that package into the npx cache; nothing was added to the project. Flagged to the owner (security rule: no unverified packages).
- Not verified: nobody has played the styles; not on a device; no browser smoke test of the published page.

## 2026-12-09 — M7-COMBAT-STYLES: four combat styles to try (A, B, F, E), save schema 33

Owner: "give me some different variants of what active combat would look like ... and then let's try different variants in this one". Branch `m7-combat-styles` (from `claude/optimistic-newton-c2ems9`), building the paper `docs/design/combat-variants-2026-12.md`. The lead took the paper's three suggested answers (no style kills more than 10% faster than A; phone defaults one-thumb; PC keeps the mouse reticle and split buttons in every style); the owner may overrule. No new dependency, nothing paid.

- **Picker:** "Combat style" in the combat tester's setup (in place of the Aim row; the tester always flies Hands-on) and in Settings > Controls (a device setting, never in the save). A, Hold to fire, stays the default. A change applies at once. `src/application/combat-styles.ts`.
- **B, Aim stick:** on a touch screen FIRE is a second stick: a tap fires a short burst at the target, a drag aims the guns where you point (with the move stick held at the same time), sliding back to the middle cancels. PC as A. Input only, on the existing `SetAim`/`FireGroups`.
- **F, Let go to shoot:** the guns fire on their own while you are not steering; a push on the stick (0.35 or more, `STEER_PUSH` in `src/domain/aim.ts`) holds them. FIRE becomes a small HOLD switch. On PC, any steering key held holds the guns. Input only.
- **E, Charge and release:** hold FIRE (on PC, a gun button for its side) to charge; let go in the bright band (0.9 to 1.3 s) for a full volley, earlier for a weaker one, a tap for a light shot; held past the band, the guns lock out. Charging heats the guns. A band on the heat bar and a charge ring on FIRE show it; each volley draws a tracer from every gun that fired, and a full one is brighter, shakes the screen a little and reuses the railgun sound. Rules in the new pure `src/domain/volley.ts` (the piece C and D will reuse) and `stepVolley`/`stepCharge` in `src/domain/combat.ts`; commands `StartCharge`, `ReleaseCharge`.
- **Save schema 33:** `systems.volley` (the charge, each side's refill, a volley waiting for its tick) is required; the v32 to v33 migration is the only filler (`NO_VOLLEY`). Fixture `tests/fixtures/save-v33-wasp-volley-let-go-right-side-refilling.json` from `tools/qa/fixture-volley.ts`; `tests/integration/save-v33.test.ts` (fixture plays on, v32 migrates, round trip, broken volley refused, every fixture v1 to v33 loads, deterministic).
- **Balance:** `node tools/balance/styles.ts` (24 seeds, 3 chapter fits against 6 hostiles, the Breaker boss on 2 fits). Highest against A: B 100%, F 100%, E band 109%, E tap 109%, E early 105%; every fight won in every style. F is far slower against kiting and missile ships and bosses (18% to 57% of A). Table in the paper and DECISIONS.
- **Words:** candidate narrative pass `narrative/passes/2026-12-09-combat-style-words.md`.

### Verified
- `npm run check`: validate:repo, typecheck, lint, content, 134 files, 1707/1707 tests. `npm run build` passes (the usual chunk-size warning).
- New tests: `combat-style-letgo`, `combat-style-charge` (12), `save-v33` (6), `combat-style-stick`, `tests/unit/combat-styles.test.ts`.
- Headless Chromium play-test, `tools/qa/m7-combat-styles-capture.ts`: phone 844x390 with two-finger touch through CDP, PC 1280x720 with the mouse. 11 of 11 checks, no page errors. Log and 7 screenshots in `docs/testing/evidence/m7-combat-styles/`.

### Not verified
- No real phone or human play; feel, fairness and the words are untested with the owner.
- Settings > Controls' picker was not screenshotted or clicked in a browser. A has no new screenshots (it is unchanged).
- The heat-bar band is narrow on light fits (7% of the bar on the tester ship in the play-test); E's ring and band at 1:1 on a phone not checked; the volley sounds are reused gun cues, not listened to.
- `npm run qa:capture` not run (lead's instruction).
- `npx stylelint` was tried once during the work and downloaded the package into the npx cache (not added to the project).

## 2026-12-09 — M7-COMBAT-VARIANTS: research and six combat styles to try (paper, nothing built)

Owner: "give me some different variants of what active combat would look like. Look into how other similar games do active combat ... pressing buttons or ... the button being held ... touch or PC, and then let's try different variants". Branch `m7-combat-variants-research`. Docs only: no game code, no dependency, nothing paid, no save change.

- **Paper:** `docs/design/combat-variants-2026-12.md`. A table of 22 games (twin-stick, phone action RPGs with skill buttons, stop-to-shoot and auto-fire, space games with weapon groups, lock-and-modules, pause-and-target, broadside games, timed presses), each with what you press or hold, what is automatic, how aiming works, what makes it feel active, praise and complaints, and one source.
- **Six styles**, each with touch and PC controls, what stays automatic, how it uses arcs, groups, turrets, racks, strafe and the dodge, heat, spells and part aim, risks, a phone sketch and a rough cost: A Hold to fire (today, the baseline), B Aim stick (tap for a burst, drag to aim), C Gun buttons (a volley button per side with a refill ring), D Broadside (steer to fill a side, then VOLLEY), E Charge and release (hold, let go in the heat band), F Let go to shoot (guns fire only off the stick; one thumb). Lock-and-modules was looked at and not picked.
- **Trying them:** a "Combat style" row in the combat tester setup, later in Settings > Controls (a device setting, not saved). A, B and F are input only on the existing aim commands; C, D and E share one new "volley" rules piece (a save schema bump).
- **Suggested first three:** B, then F, then E. Three owner questions with suggested answers (damage cap per style, one-thumb default on phones, PC reticle kept in every style).

### Not verified
- No style is built or played. Costs are estimates from reading the code (`src/domain/aim.ts`, `src/app/main.ts` hands-on path, `src/platform/input/touch-controls.ts`, the tester).
- The web research ran on search results: most pages could not be opened in full from this session (network blocked), so every claim rests on the quoted search summaries of the cited pages. Reassembly's controls were not found; a few details are marked unconfirmed in the paper.

## 2026-12-09 — Play build v56 (save schema 32)
- Merged `m7-save-v32` (4c2b9dd, fast-forward). `npm run check` 1667/1667, `npm run build` and `validate:repo` pass.
- Published Play v56 (artifact 99SGKqtmknEJKorZkW9kMq); browser saves from v55 load through the v31 to v32 migration.
- Not verified: no browser smoke test of the published page; no device test.

## 2026-12-09 — M7-SAVE-V32: save schema 32, the five in-31 fields made required

Lead's ticket: the domain rule says a new state field bumps the save schema with a migration and a fixture; M7-COMBAT-FEEL, M7-COMBAT-FIREMODES, M7-FLIGHT-TURN and M7-COMBAT-HANDSON added five fields inside schema 31 as optional fields instead. Branch `m7-save-v32`. No gameplay change, no new dependency, nothing paid, no render or UI change.

- **Schema 32** (`SAVE_SCHEMA_VERSION`, `src/application/save-codec.ts`) requires a hostile's `lockTick`, the flown ship's `spin`, `fireModes` on the flown ship and on every parked ship, `systems.racks` and `systems.pilotFire`. A v32 save missing any of them is refused as malformed.
- **One migration, v31 to v32** (`migrateV31toV32`), is the only filler: lockTick 0, spin 0, fireModes {}, racks `RESTOCKED` (every rack full and loaded), pilotFire `NO_PILOT_FIRE` (the turrets waiting), through `withLockTicks`, `withSpin`, `withFireModes` and `withRacks`. A v31 save that has a field keeps it. The fill-on-load paths are gone from the reader; dropping fire modes and racks for slots a ship lost stays on every load (`withKeptSlots`), since content changes without a schema change.
- **Types:** `lockTick`, `fireModes` (flown and parked), `racks` and `pilotFire` are required in the state types. A parked ship now always carries its `fireModes` (`{}` when nothing is chosen; it used to omit an empty map): `BuyHull`, `SwitchShip` and captured prizes write it. `spin` stays optional on the shared `ShipState` (hostiles, allies and rock pushes are built without it); the flown ship is the new `FlownShipState` with `spin` required, so `GameState.ship` always has it (new game, jumps and the Workshop sim start at 0; `stepShip`, `sideKick`, `resolveCollisions` and `stepMeteoroids` keep the type).
- **Fixtures:** `tools/qa/fixture-every-field.ts` writes one game with all five fields set off their defaults (a Wasp turning at 4.2 rad/s under a skirmisher and its escort, both locked on, a missile out, its starboard gun on Auto, a Needle parked at Dock Nine with its port gun on Auto). Run on the build before the bump (ef3725f, from a `git archive` copy) it wrote `tests/fixtures/save-v31-wasp-missiles-out-turning-under-lock.json`; run on this build it wrote the v32 one. The two payloads are identical apart from the schema number.
- DECISIONS 2026-12-09 records that the in-31 optional pattern is retired.

### Verified
- `npm run check` exits 0: validate:repo, typecheck, lint, validate:content, art:compile, 1667 tests in 129 files (1661 before, plus the 6 new). `npm run build` exits 0 (the usual chunk-size warning).
- New `tests/integration/save-v32.test.ts` (6): the v31 every-field fixture migrates keeping each value and equals the v32 fixture field for field; the same save with all five fields stripped migrates to each default with nothing else changed, and with each field stripped alone; the v31 save written before the fields (`save-v31-freeport-sigils-bought.json`) migrates to the defaults; a v32 save missing any one field is refused; every fixture v1 to v32 loads at 32 with all five fields, re-saves writing them, reads back equal and flies a second keeping every invariant; migration is deterministic.
- Existing tests: version assertions 31 → 32 (13 files). The four "schema 31, no bump" save tests (dodge, fire modes, flight turn, hands-on) now seal their field-less save as schema 31 (it migrates to the default as before) and also check that a v32 save without the field is refused. Migration tests that compare an old fixture field by field expect the ship's new `spin: 0` and parked ships' `fireModes: {}`; the hangar tests expect `fireModes: {}` on a bought or parked ship; state literals in tests gained `spin: 0` or `fireModes: {}` for the types. No assertion was dropped.
- In the production build in headless Chromium at 1280x720 (`node tools/qa/m7-save-v32-capture.ts`, not `qa:capture`): the v31 every-field save loads at schema 32 with both fire mode maps, the rack (MISSILE shows 11), the turrets' cue and both lock notes as written, and the spin carried over (0.94 rad/s two ticks after load, easing from the saved 4.2 with the stick let go); left alone, the ship was beaten and towed, and the game's own autosave 30 s later was a schema 32 save writing all five fields. The v31 save from before the fields loads with each default. No page errors. Log and screenshots in `docs/testing/evidence/m7-save-v32/`.

### Not verified
- `npm run qa:capture` (the full touch play-through) was not run; only the focused capture above.
- Not on a phone; no real player's save from a released v31 build was tried (only the fixtures written for the purpose and the earlier ones).

## 2026-12-09 — Play build v55 (hands-on firing, stern turning, ship life)
- Merged `m7-ship-life` (8958250), `m7-flight-turn` (ad1dc6e) and `m7-combat-handson` (7604e7d); conflicts in the production docs (kept both sides), `src/application/save-codec.ts` (both schema-31 additions kept) and `src/domain/commands.ts` (docking resets `spin` and restocks racks). `npm run check` 1661/1661, `npm run build` and `validate:repo` pass.
- Published Play v55 (artifact 99SGKqtmknEJKorZkW9kMq).
- Lead note: the five in-31 optional state fields break the domain rule ("adding a state field means bumping the save schema"); schema 32 consolidation is running as its own ticket (`m7-save-v32`).
- Not verified: nobody has played this build; not on an iPhone; no browser smoke test of the published page.

## 2026-12-09 — M7-SHIP-LIFE: the ship itself moves as it flies (candidate)

Owner: "did we already do the pass where every ship has different animations as it moves? Like Kestrel, when it slows, it pushes back. If it speeds up, it pushes forward. Having each part of the ship kind of adjusting a little bit." Branch `m7-ship-life`. Render and art pipeline only: nothing in `src/domain`, the HUD, input, `combat.ts` or `flight.ts` changed. No new dependency, nothing paid, no PixelLab, no save change.

- **Framework.** A hull with a part manifest in `art/recipes/ship-life/<hull>.json` is cut at compile time (`tools/art/lib/ship-life.ts`, run by `npm run art:compile`) into part layers: the `life` and `life-light` atlases, and a `life` block on the sprite in the registry (parts, pivots, reach, how each part answers each motion). Cutting adds no pixels: every opaque sprite pixel belongs to exactly one part, and the parts at rest are the sprite. The manifest is checked (rects inside the sprite, every part non-empty, at most 16 parts, offsets 1 to 3 px) and the hull's loadouts get the same parts.
- **Runtime.** `src/render/ship-life.ts` (pure) reads only what the scene already passes the engines (throttle, brake, velocity, smooth heading, dock, damage stage, hits, the player's cannon rounds, boost starts) and steps damped springs per part at a fixed 60 Hz with per-part lag, mirror delay, held frames ("on twos") and hysteresis, so every offset is a whole pixel: shifts, a row lean, a wing sweep and a nozzle flare, with gaps filled by the part's own pixels. Under Reduce motion, off screen or hidden, the ship holds its rest pose and draws the plain atlas sprite. `ShipFx` (`src/render/ship-fx-layer.ts`) composes a pose into a small texture with its own light data (cached, at most 160 kept, dropped when not shown) so the ship stays one lit image; plumes, ports, lamps, guns and magic pieces ride the moved parts through the existing pose shifts. The flight scene loads the atlases, lights the composed poses and adds each ship's reach to its Arcshell and Ripple ward extents.
- **Direction, in the owner's words:** speeding up, the loose parts push forward (Kestrel pods and caps 2 px forward, nozzles flare); slowing down, they push back. The first cut had it the other way round (inertia, from the brief); the lead flipped it to the owner's wording (DECISIONS 2026-12-09). It is one sign per part in each manifest.
- **The four showcase ships** (all candidate): **Kestrel** (13 parts: twin pods with struts, nozzles and caps; forks; plates) heavy and springy, pods swing out in turns and breathe out of step; **Needle** (10: nacelles with fins, pylons and nozzles; nose spike) stiff and quick, 1 px moves; **Manta** (8: wings sweep 2 px forward under thrust and back on the brake, the tail bends 2 px into turns, barbs and siphons) slow and fluid; **Taproot** (9: two prongs leaning into turns, three crystals, plate, laser, engine) drawn on fours, deliberate. The Taproot is the Chantry concept as a new concept hull recipe `hull.chantry.taproot` (not flown in the game); its native root trail and the Manta's tendrils are not in this pass.
- Damaged ships (below 30% hull) let one part hang a pixel, and the stage-2 scorch moves with the part it sits on. Hits jolt parts away from the hit.

### Verified
- `npm run art:review`, `npm run art:compile -- --update-hashes` (new `life.*` and Taproot hashes; no existing sprite's own hash changed, the packed atlases moved because the Taproot joined them), `npm run typecheck`, `npm run lint`, `validate:content` and `npm run build` pass. `npm run check` passes (1628 tests in 125 files) after the direction flip; an earlier run on a loaded machine (load average 14) had 11 tests time out at 5 s, all of which passed when their files were re-run on their own.
- New `tests/unit/ship-life.test.ts` (6): the rest pose composed from the parts is the hull sprite pixel for pixel for every living sprite, nothing drawn in the padding, every opaque pixel in exactly one part; the budget (16 parts, 3 px); determinism; Reduce motion and calm flight hold the rest pose; the Kestrel pods push forward speeding up and back slowing down, both sides alike; the Manta tail bends both ways evenly. `art-pipeline.test.ts` counts 17 makers (the Chantry concept).
- Sheets (`node tools/qa/ship-life-sheet.ts`, `python3 -I tools/qa/ship-life-gif.py`): per ship a strip at 1x and 4x (rest, accelerating, braking, turning left and right, hit, idle breath, damaged), a looping tour GIF and a moves log, in `docs/testing/evidence/m7-ship-life/`. Each log checks the rest frame against the atlas (identical, all four), palette-only colours with hard alpha, and that Reduce motion holds the rest pose. Looked at by the author at 1x and 4x.
- In the production build in headless Chromium at 1280x720 (`tools/qa/m7-ship-life-capture.ts`, not `qa:capture`): the Kestrel idle, accelerating (pods forward, plumes on the moved nozzles), braking and turning, lit by the sector's star, no console errors (`ingame-*.png`, crops at 1x and 3x).
- Cost on this machine: composing a new pose 0.04–0.11 ms, a life step 1–4 µs per ship; a composed pose is 14–39 KB of textures (colour and light).

### Not verified
- Not played by a human; not on a phone (the frame cost there is estimated, not measured). No hostile or station traffic was captured in the browser (the Needle shuttles and any Manta use the same path as the player).
- The art is candidate; the owner has not seen it moving. The Kestrel nozzle flare reads as two splayed lobes at 4x.
- The other 28 flown hulls have no manifest yet and draw exactly as before. Trails (Taproot roots, Manta tendrils) are not built.

## 2026-12-09 — M7-FLIGHT-TURN: ships turn from the stern, and the turn builds and eases (candidate)

Owner: "I also think turning is too much on a dime. Like the whole ship turns from the center axis, but really it should be turning from the back." Branch `m7-flight-turn`. No new dependency, nothing paid, no PixelLab, no save schema bump, no render change.

- **Turning from the stern.** Each tick the ship's centre is shifted so a point `pivotAft` behind it stays put while the nose swings round it (`stepShip`, `turnPivot` in `src/domain/flight.ts`). The pivot is 40% of the hull's length behind the middle of its art, measured from the compiled sprites (base and composites) by `tools/art/hull-turning.ts` into `content/hull-turning.json` (checked against the art by `validate:content`, loaded as `HullDef.turning`). Kestrel 48 px long, pivot 16 px behind its centre (its tail tip is 21 px back); Dominion 178 px, pivot 70 px. Collisions, hitboxes, the camera, docking, guns and everything else still use the centre.
- **Not on a dime.** The nose has a turn rate (`spin`, rad/s) that builds at the hull's turn acceleration and eases out onto the stick's heading without overshooting (a fixed-step stopping rule). Let go mid-turn, the spin dies away twice as fast as it builds (a Kestrel runs on about 6°, a Dominion about 24°). Every hull keeps the same top rate as before (4.2 rad/s); a longer hull takes longer to reach it: ramp 0.04 s plus 0.0024 s per pixel of length, held to 0.12 to 0.5 s (`TURN_RAMP`, `turnRampSeconds`). Speed does not change how fast the nose comes round.
- **Forward carry was already there:** thrust only pushes along the nose and momentum is kept through a turn, so a hard 180 at cruise carries on and swings out (Kestrel 41 units to the side, was 40). Turning about the stern pulls the centre back two pivot lengths over a 180, so the centre's forward carry is shorter (Kestrel 73 units, was 98) while the stern carries on further than the old centre did (105). No extra carry term was added.
- **Who flies this model:** the player and the wilds-edge autopilot (both through `stepShip`). Hostiles, allies, escorts and station traffic never used the flight step (they have their own kinematic motion in `src/domain/combat.ts` and the renderer) and are unchanged; combat.ts is outside this ticket.
- **Saves:** `spin` is optional on the ship in schema 31 (no bump) and absent means 0. Unlike `lockTick` it is not filled in on load, because `spin` is optional on `ShipState` itself; old saves load exactly as written and start turning from rest. Docking and opening a dialogue set it to 0; a jump starts a fresh ship without it. A non-number is refused.

| Hull | Length / pivot (px) | Ramp (s) | To 90° before → after (s) | To 180° before → after (s) |
|---|---|---|---|---|
| Gnat | 26 / 10 | 0.12 | 0.40 → 0.47 | 0.77 → 0.83 |
| Kestrel | 48 / 16 | 0.16 | 0.40 → 0.50 | 0.77 → 0.87 |
| Jackal | 53 / 21 | 0.17 | 0.40 → 0.50 | 0.77 → 0.87 |
| Mule | 68 / 25 | 0.20 | 0.40 → 0.53 | 0.77 → 0.90 |
| Titan | 107 / 42 | 0.30 | 0.40 → 0.63 | 0.77 → 1.00 |
| Dominion | 178 / 70 | 0.47 | 0.40 → 0.77 | 0.77 → 1.17 |

Times are the same from rest and at cruise (full stick, until the nose is within 1°); the full table with the Needle, carry and let-go numbers is `docs/testing/evidence/m7-flight-turn/turn-numbers.json`.

### Verified
- `npm run check` (1636 tests in 125 files) and `npm run build` exit 0. New `tests/integration/flight-turn.test.ts` (14): every hull's pivot from the art and in its profile; in a pure turn the pivot stays within 1e-6 of where it was and the centre ends two pivot lengths astern; not turning, the step is the old one exactly; the spin ramps by at most the turn acceleration a tick, caps at the top rate, lands on the heading (under 0.25° past) and ends at 0; let-go easing; Kestrel 15 ticks to 90° and 26 to 180°, the Dominion slower, speed not mattering; the carry at cruise; with an instant ramp and the pivot at the centre the step matches the pre-change step on 600 random sticks; bad spins and inputs; 30 Hz determinism and a save mid-turn flying on the same; docking stops the spin; a v31 save from before (and a v30) loads without spin and turns from rest; a spin round-trips and a non-number is refused; the loader's hull-turning checks (missing, unknown, pivot past half, not whole pixels, no file).
- Existing tests changed: the firing-arcs test's first tick (now a fraction of the old full-rate tick); the Gnat chase in `hangar.test.ts` keeps the nose on the skiff with a light touch and the brake inside 80 units (it let go of the stick there before, which no longer turns the nose); `simulation.test.ts` expects `spin: 0` in a stepped state; a bad-content test in `first-loop.test.ts` names a hull-turning entry. Every other test, including docking, the edge autopilot, the dodge (a Kestrel's full stick across from the glow still dodges), the boss and AI fights, is unchanged and passes.
- Balance agents (`play` from `tools/balance/agents.ts`, 4 plans x 5 seeds x 90 min, before vs after, from a scratch script; `npm run balance` not run, it rewrites `docs/balance/`): every run reaches the same milestones; mining income up 2 to 6%, purchases 25 → 26 (miner and contractor), tows 5 → 3 (colonist). The Glassmother hunt bot (`bossFight`) takes 5.70 min, was 5.36 (masterplan window 5-8).
- Offline trace from the domain sim (`node tools/qa/m7-flight-turn-trace.ts`): `docs/testing/evidence/m7-flight-turn/turn-trace.png` (Kestrel and Dominion, 180° from rest and at cruise, before and after, centre path and tail tip). In the dev server in headless Chromium by keyboard (`tools/qa/m7-flight-turn-capture.ts`, not `qa:capture`): a Kestrel holding S with the brake turned 180° in about 0.9 s with its stern pivot fixed (moved 0.0 units); at cruise, holding S, it carried on about 100 units while coming round; crop strips `in-game-rest-180.png`, `in-game-cruise-180.png`, log `in-game-log.txt`; no page errors.

### Not verified
- Not played by a human; not on a phone or with the touch stick (only the keyboard in headless Chromium); the feel is unjudged. The ramp numbers are a first tune held back by the dodge test (a longer Kestrel ramp, 0.19 s, made a full stick from the glow too late to dodge).
- A capital turning in place now swings its centre a long way (a Dominion's centre moves 140 units over a 180); near rocks and stations the collision push-out handles it, but how it feels beside a dock was not checked.
- Every hull still shares the 4.2 rad/s top rate (there never was a per-hull turn stat); ships differ by ramp and pivot. A per-hull top rate would be a balance change for the owner.
- Hostiles still turn instantly toward their motion (their own model, not changed).

## 2026-12-09 — M7-COMBAT-HANDSON: you fire the guns; MISSILE and STRAFE buttons; two fingers at once (candidate)

Owner: "the game is too much auto fire ... if I'm moving, it doesn't let me really press on that other section to fire ... if I have missiles, there's a missile button ... main guns should be able to be fired, so I'm the one firing them". Branch `m7-combat-handson`. No new dependency, nothing paid, no PixelLab, no new art, no save schema bump.

- **Hands-on is the default on every device** (Aim "Hands-on", was "Per gun"; "All automatic" stays as an assist in Settings > Controls, now shown on phones too). A stored pick is kept. Phone: FIRE is held (not a toggle); while it is down your Manual guns fire at the selected hostile (else the nearest one fighting you within 700), aim-assisted inside their arcs. PC: the gun buttons toward the reticle, as before.
- **Turrets join in once you fire.** Auto guns stay silent until the pilot fires on a hostile with a main gun or a missile, then follow that target until it dies, the target changes, or 4 s pass with no shot from the pilot. A hostile shooting at you does not wake them. A turret-only hull fires when you hold FIRE on a hostile.
- **MISSILE button** (phone, by FIRE; PC key F, now a press): one missile from each loaded rack that reaches and bears, at the target; the command `LaunchMissiles`, refusals as toasts. 12 missiles a rack; reload = the rack's cadence (1.5 s on the Mk I); in flight one rebuilt every 2 s; docking (and a tow home, a tester respawn) refills every rack. The button shows the count, a reload ring and the seconds.
- **STRAFE and the phase screen** have ability buttons with a cooldown ring (PC key hints Shift and V; V is new). Fold and the other spells keep their spell buttons. No BOOST: the game has no boost action. The combat button budget is 7 (was 6).
- **Two fingers at once:** every HUD action button answers its own pointer events by pointer id (`src/platform/input/press-router.ts`, `src/ui/press.ts`) instead of `click`, with pointer capture and `touch-action: none`.
- **Who is firing:** the FIRE button carries the reticle's auto square (grey waiting, teal while the turrets follow) and the count of main guns firing.
- **Saves:** `systems.racks` and `systems.pilotFire` are optional in schema 31 and filled on load (racks full, no cue), the `lockTick`/`fireModes` pattern.
- **The voiced raider lesson** ("Your guns fire on their own in range.") is now wrong under Hands-on. Not changed (voiced); a replacement line is drafted for the owner. The lesson completes on a hands-on shot or a missile.

### Verified
- `npm run check` (1641 tests in 126 files) and `npm run build` exit 0. New `tests/integration/combat-handson.test.ts` (15): turrets silent under fire, joining the pilot's shot and stopping 4 s after it; a turret-only Burro firing on a held trigger; a target change ending the follow; the hold-fire rules; the hands-on pick; determinism; `LaunchMissiles` (launch, spend, reload, heat, cue, a hit), the rebuild arithmetic, an empty rack's refusal and rebuild, docking refill, every refusal leaving the state untouched, All automatic drawing on the same magazine; the button view (count, ring, reload, refusal); the touch FIRE view and gunnery; the raider lesson under Hands-on; saves (round trip, an old save loading full and waiting, stray racks dropped, ten bad racks and four bad cues refused). New `tests/unit/press-router.test.ts` (4): the stick and FIRE held at once with a third finger on MISSILE, holds, taps, cancels. Existing tests updated where they encoded auto turrets, the missile sound or the old button budget.
- **The iPhone bug reproduced and fixed in headless Chromium** (CDP `Input.dispatchTouchEvent`, two touch points, 844x390): on the base build a second finger on FIRE while the stick is held does nothing (tap or hold; a lone tap works); with the fix the tap fires 2 shots and the hold 4 more while the stick keeps steering. `docs/testing/evidence/m7-combat-handson/two-finger-base-vs-fix.txt`.
- **Phone play-test** (`tools/qa/m7-combat-handson-capture.ts`, combat tester, Helix Wasp with port, starboard and turret autocannons, a missile rack and Fold, one skirmisher): nothing held for 3 s under fire, no shots; stick dragged and FIRE held with a second finger, the ship sped up and the port gun and turret fired; a 1 s burst then lifted, the turret kept firing until 3.7 s after the lift and stopped (the FIRE square teal meanwhile); MISSILE with a third finger while steering, 12 to 11, ring and "2" shown, back to 12 after the rebuild; STRAFE with a fourth finger, kicked and greyed with its ring; the row read Brake, Scan, Strafe, Fold, Missile 12, FIRE. PC at 1280x720: key hints Shift, Q and F shown, F launched (12 to 11). No page errors. Five stills and the log in `docs/testing/evidence/m7-combat-handson/`.
- **Balance harness** (`tools/balance/ttk.ts`, before and after, `ttk-before-after.diff` in the evidence folder): duels on missile fits slightly faster (the first launch is immediate); every boss still beaten on every fit; the slowest change ch5 Shade AC+AC+MSL against the comet maw, 6.9 to 10.9 minutes. A hard 12 a rack without the rebuild left that fight unbeaten in 14 minutes, so the rebuild was added.

### Not verified
- Not played by a human; **not on an iPhone or any phone** (Chromium touch emulation only; iOS Safari's own gesture handling was not exercised); no sound heard.
- An earlier full-suite run, with the balance harness and a browser running alongside, timed out two long chapter 5.2 tests at 30 s; alone they take 37 s here and 36 s on the base, and the final `npm run check` passed them.
- The magazine is soft: with the 2 s rebuild a rack firing on every reload lasts about 72 s before it slows to one missile per 2 s. The owner may want it harsher.
- The raider lesson's line waits for the owner and a voice re-render; the words are a candidate pass (`narrative/passes/2026-12-09-hands-on-words.md`).
- The FIRE badge and turret square were not checked at 1:1 on a phone; the reticle on PC is unchanged and was only seen in the PC still.

## 2026-12-08 — Play build v54 (per-gun fire modes)
- Merged `m7-combat-firemodes` (e1ab248) cleanly. `npm run check` 1622/1622, `npm run build` and `validate:repo` pass.
- Published Play v54 (artifact 99SGKqtmknEJKorZkW9kMq).
- Not verified: nobody has played per-gun mode by hand; no browser smoke test of the published page; no device test.

## 2026-12-08 — M7-COMBAT-FIREMODES: each gun fires Auto or Manual (candidate)

Owner: "Yea we need a separation of automatic firing weapons and manually fired weapons". Branch `m7-combat-firemodes`. No new dependency, nothing paid, no PixelLab, no save schema bump.

- **Each fitted gun has a fire mode, Auto or Manual.** Defaults by mount kind: turret Auto; fixed (nose), port and starboard Manual; missile racks always default to Manual (on F). The player can flip any gun; the choice belongs to the slot and stays when the module is swapped.
- **The Aim setting (Settings > Controls) now reads "All automatic" (was Auto) or "Per gun" (was Manual).** All automatic is unchanged: every gun auto-fires with FIRE, whatever the modes (the phone default). Per gun: Manual guns fire at the mouse on their button, as manual aim did; Auto guns fire on their own, with no button and without FIRE, at the selected hostile or the hostile the auto-target rule picks (M6-COMBAT-03), in range and in arc, ignoring the reticle and the group buttons. They hold on a disabled prize, a patrol that is not engaging, a guarded core, and when docked or in dialogue.
- **The reticle and group buttons count Manual guns only.** Auto guns get a small square at the reticle's lower right (teal while they fire, grey while they hold). The target card reads "Auto guns fire on their own. Click to fire the rest." when any gun is on Auto. The lock brackets pulse with the auto fire.
- **The switch:** a "Fires: Auto / Manual" row under each weapon slot in the Workshop, and an Auto/Manual button on each gun row of the combat tester's loadout. Changing it is the validated command `SetGunFireMode` (docked or in flight; a control choice with no stats, power or price effect). Its own pure module `src/domain/fire-modes.ts`.
- **Saves:** `fireModes` on the state (and on each hangar ship) is optional in schema 31 and filled on load as `{}` (every gun on its default), the same pattern as `lockTick`. Keys for slots the ship does not have are dropped on load; a value other than auto or manual is refused.
- Also fixed: the combat tester's Back to setup reset the tester's Aim pick to the Settings value (round 2 flew with the wrong Aim).

### Verified
- `npm run check` (1622 tests in 124 files) and `npm run build` exit 0. New `tests/integration/fire-modes.test.ts` (15): the defaults by mount kind (and every hull mount kind has one); a Wasp's real fit; Auto turrets firing and heating with no button held under Per gun, and holding with nothing selected, on a disabled prize and when docked; Manual guns not firing without their button even with FIRE on; a mixed Wasp, a flipped fit, and the render and audio views agreeing with the sim; All automatic giving the same events whatever the modes; determinism; the reticle's auto mark; the target card words; `SetGunFireMode` (bad mode, unknown slot, mining slot, unopened and opened extra spots, dialogue, duplicate id); a parked ship keeping its modes; old v30 and v31 saves loading with the defaults, a round trip with a hangar ship, stray slots dropped, bad values refused; the tester loadout switch through setup, start and a stepped fight. `tests/integration/manual-aim.test.ts` now sets its guns to Manual (turrets default to Auto).
- Play-tested in headless Chromium against the dev server (`tools/qa/m7-combat-firemodes-capture.ts`, not `qa:capture`) with a seeded real save: combat tester, Helix Wasp with autocannons on port, starboard and one turret, a Red Wake skirmisher, Aim "Per gun". With no button and the reticle in open space only the turret fired (6 shots); a left click on the hostile added the port gun (3 and 3); a right click with the hostile to port fired the turret alone (the starboard gun cannot bear). Flipped in setup (port Auto, turret Manual): with no button only the port gun fired (7). In the Workshop, a fixed nose gun's switch changed the state from `{}` to `{"weapon-1":"auto"}` and its line. The Settings Aim labels and notes fit their row. No page errors. Stills and log: `docs/testing/evidence/m7-combat-firemodes/`.

### Not verified
- Not played by a human; not on a phone; no sound heard. The reticle's auto square was not inspected closely at 1:1.
- The Workshop switch shows on phones too, where every gun auto-fires and it does nothing (its line says so).
- The tester cannot flip a mode in the middle of a round (set it in setup; `SetGunFireMode` is not a fight command there).
- The words are a candidate pass (`narrative/passes/2026-12-08-fire-mode-words.md`), not owner-reviewed.

## 2026-12-08 — Play build v53 (combat tester)
- Merged `m7-combat-tester` (e9cb286) cleanly. `npm run check` 1607/1607, `npm run build` and `validate:repo` pass.
- Published Play v53 (artifact 99SGKqtmknEJKorZkW9kMq); the title menu shows "Combat tester" (build flag `COMBAT_TESTER`, on for candidates).
- Not verified: nobody has used the tester by hand; no browser smoke test of the published page; no device test.

## 2026-12-08 — M7-COMBAT-TESTER: a combat tester off the title menu (candidate)

Owner: "Could you build a combat tester off the main menu that has options to select all the ships so I can test things?" Branch `m7-combat-tester`. No new dependency, nothing paid, no PixelLab, no save schema change.

- **Title menu row "Combat tester"** (CRT menu style), behind the build flag `COMBAT_TESTER` (on by default; `BELTBORN_COMBAT_TESTER=0` hides it). Opens a setup sheet that works with mouse and touch.
- **Setup:** any of the 31 hulls with its sprite; per slot, any gun, utility module (the Arcshell ward and the rest) or sigil (Ripple ward, Arc chain, Sunseed, Fold) the slot takes, checked by the domain's own fit rules, with power shown and a "Standard guns" reset (an autocannon Mk I on each mount the power allows; hulls have no stock guns in the content). Enemies: any of the 15 hostiles the battle sim can field, 1 to 5 in total, mixed kinds, bosses alone; start distance 200, 260, 500 or 800. Options: Aim Auto/Manual (mouse only, this session only), Can't die (hull stops at 1), Endless Arcshell, No heat.
- **Fight:** a fresh new-game state in the battle sim's empty arena with up to 8 rocks for cover, flown by the normal combat code (`stepWorld`, the same commands). A bar with Respawn enemies, Reset fight, Back to setup, Exit to title, and a six-line readout of the latest hits, misses, dodges and kills from the event stream. PIP's barks, the objective, the minimap and waypoints are quiet. Without Can't die a lost fight stops (no tow) until Reset.
- **Save safety:** `Game.savesHeld` while the tester is open; every save path goes through `saveUnlessHeld`. The cheats live on the tester round, never in a game state; a save carrying them is refused on load.
- Not built: allies (no standalone allied ship), game speed (no deterministic slow factor), mining modules. Excluded hostiles: Glassmother limb, Meridian beacon and sentry, pebble mite (parts, vault constructs, a rock latcher).

### Verified
- `npm run check` (1607 tests in 123 files) and `npm run build` exit 0. New `tests/integration/combat-tester.test.ts` (15): lists and counts, a valid Standard fit for every hull, 18 refused setups (NaN distance, bad options, boss with company, power deficit and more), a fresh deterministic state with no cheat fields, a real fight to two kills, Can't die against the Crownbreaker (hull holds at 1) and the lost round without it (no tow, no commands), Endless Arcshell and No heat, respawn (boss included), non-fight commands refused; through `Game`: the real state is the same object afterwards, real listeners hear nothing, `saveUnlessHeld` writes nothing to a `MemorySaveStore` during 360 ticks, respawn and reset, and saves again once closed; four tampered saves with tester fields refused; the readout's merging and cap; no em dashes. The flag-off build compiles.
- Play-tested in headless Chromium against the dev server (`tools/qa/m7-combat-tester-capture.ts`, not `qa:capture`) with a seeded real save: title to tester, Helix Wasp with a railgun on gun 1 and a precision pulse laser on gun 3, two Helix patrol corvettes, Manual aim, Can't die; 3.2 s of all guns at the reticle took the corvettes from 840000 to 702091 shield and hull; respawn posted two new corvettes; reset, back to setup (picks kept), start again, exit to title (Continue shown). Saves and settings byte-identical before and after; aim setting unchanged; no page errors. Phone pass at 844x390 by touch (Shade): no sideways scroll, readout and bar clear. Stills and log: `docs/testing/evidence/m7-combat-tester/`.

### Not verified
- Not played by a human; not on a phone (headless Chromium only); no sound heard. The flag-off build was not opened in a browser (the row is hidden by code, tested only by compile). Bosses were fought only in tests, not in the browser. The words are a candidate pass (`narrative/passes/2026-12-08-combat-tester-words.md`), not owner-reviewed.
- Weak spots: Reset fight restarts the flight scene (a short blink); the readout names hostiles by kind, so two corvettes read the same.

## 2026-12-08 — Play build v52 (dodge through the telegraph, hit and kill juice)
- Merged `m7-combat-feel` (9f147a8; the dodge lock has its own optional `lockTick`, no schema bump); one import conflict in `src/render/flight-scene.ts` resolved by keeping both. `npm run check` 1592/1592, `npm run build` and `validate:repo` pass.
- Published Play v52 (artifact 99SGKqtmknEJKorZkW9kMq).
- Not verified: nobody has played the dodge or heard the dodge and kill sounds; no browser smoke test of the published page; no device test.

## 2026-12-08 — Play build v51 (manual aim, smaller magic, ward fits the ship)
- Merged `m7-combat-active` (c0258db) and `m7-combat-polish` (5c8e252); one conflict in `src/render/flight-scene.ts` imports resolved by keeping both. `npm run check` 1567/1567, `npm run build` and `validate:repo` pass.
- Published Play v51 (artifact 99SGKqtmknEJKorZkW9kMq) and the re-rendered listening page (artifact WkkUAj4oyjM22rp2YZ9oD1, version 2).
- Not verified: nobody has played manual aim or heard the quieter shimmer; no browser smoke test of the published page; no device test.

## 2026-12-08 — M7-COMBAT-FEEL: dodge through the telegraph, hit and kill juice (candidate)

Items 1 and 2 of `docs/design/combat-active-2026-12.md`, chosen by the lead as the paper suggested (the owner may overrule). Branch `m7-combat-feel`. No new dependency, nothing paid, no save schema bump (one optional field, below); `src/render/magic-shapes.ts`, `src/render/shield-fx.ts`, `src/audio/shimmer.ts` and the Kestrel art untouched.

- **Clean dodge** (`src/domain/dodge.ts`, pure, 30 Hz, no randomness). A raider's charge is 0.7 s; the last 0.4 s (12 ticks) is the lock: the ring goes steady and a dashed line runs from it to you. If at the first shot you are crossing that line at 35 u/s or more, and 30 u/s more that way than you were at the lock, with a STRAFE fired from the lock until 0.1 s before the volley, or the stick at 80% thrust or more, every shot of that volley misses (`VolleyDodged`). Measured: a STRAFE hull's STRAFE works from 0.4 s to 0.1 s before the volley (a 0.3 s window); a Kestrel pushing sideways works if the push starts in the first 0.3 s of the glow (nose on) or 0.45 s (side on). Holding a push from before the glow does not count (you were already moving). Bosses and missiles are not dodged. **Save note:** each hostile has its own `lockTick` (the lock note), optional on disk in schema 31: saves written before it load with 0 (no note, so that charge is not dodged) and the version stays 31; a `lockTick` past the save's tick is refused. Boss rams' `rammedTick` is untouched.
- **Dodge cue:** a 0.3 s violet whoosh of three streaks and a ring flash behind the ship, and `combat.dodge` (a synthesised rising whoosh with a glassy chirp). The target card reads "Locked on you: cross its line" in the lock.
- **Juice** (`src/render/hit-juice.ts`, render and audio only). Railgun, plasma (after 0.5 s quiet), a crit (12.5% or more of the hostile's full shield and hull in one hit) and a part break hold the drawing 2 or 3 frames, 0.35 s apart at most; the sim never pauses. A kill throws 14 pixel chunks (7 under Reduce motion, 48 at most on screen) that drift and fade over 2.2 to 3.4 s, kicks the camera up to 3 px plus a 4 px shake, and plays `combat.kill-boom` (a sub drop and brown-noise rumble). Your killing shot gets a 0.32 s gold glint and a bright line. Screen effects off and Reduce motion turn off the hold, kick and ring; chunks stay but do not tumble.
- **Manual-aim follow-ups:** the big HUD FIRE button reads AIM under Manual (as the target card does); the lock brackets' notches hide when the reticle sits on them; the reticle is larger (gap 5, arms 8 logical px).
- **PIP hint not wired:** every PIP bark needs a rendered voice clip, which this machine cannot make. Drafts for the owner are in `narrative/passes/2026-12-08-dodge-words.md`.

### Verified
- `npm run check` (1584 tests in 121 files) and `npm run build` exit 0. New `tests/integration/dodge.test.ts` (14): the window, the crossing sign, the rule's truth table, the note codes, bosses excluded; in a fight, the control volley lands, a STRAFE at lock+2 makes every shot miss and the next volley is not dodged, a STRAFE before the lock does not count, a Kestrel push from the glow dodges and from 0.4 s in does not, a refused STRAFE gives nothing, a save mid-charge replays the same events, a save without `lockTick` loads with 0 and a bad one is refused, the existing v1 to v31 fixtures still load (four older-save tests in combat-depth, sigils, strafe and world-scale now also expect `lockTick: 0` on loaded hostiles), the card line, the sound routing. New `tests/unit/hit-juice.test.ts` (11).
- Play-tested in headless Chromium at 1280x720 against the dev server (scratch script, not `qa:capture`), Helix Wasp against a Red Wake skirmisher: volley A with no input, 6 of 8 shots landed; volley B, D held and Shift pressed at cycle 10, `VolleyDodged` and 8 of 8 missed, shield unchanged; volley C with no input, 7 of 9 landed. A kill under Manual aim: 14 chunks, gone 4 s later, one kill mark. Railgun hits: 3 holds, 9 frozen frames. No page errors. Stills and log: `docs/testing/evidence/m7-combat-feel/`.

### Not verified
- No human has played it: whether the window feels fair on purpose, and the telegraph's readability, are untested by a player. Headless Chromium is not a phone; frame cost of the chunks on a phone not measured. Sound was not heard (headless); the two new cues are synthesised by recipe and not listened to. The kill-mark glint and the hitstop are not visible in the stills (too short for the screenshot latency); their counters are in the log. The target card's lock line was not seen on screen (no target selected in the dodge run).
- Weak spots: the dodge does not tell you why a try failed; a hostile that moves sideways during the lock changes the line under you.

## 2026-12-08 — M7-COMBAT-ACTIVE: manual aim on PC, and a paper on what combat still needs (candidate)

Owner: "I want the players to feel like active in it ... the mouse becomes the targeting reticle ... Right now, combat's just not exciting." Branch `m7-combat-active`. No new dependency, nothing paid; `src/render/magic-shapes.ts`, `src/render/shield-fx.ts` and `src/audio/shimmer.ts` untouched.

- **Aim: Auto or Manual** (Settings > Controls, shown only with a mouse). Auto, the default everywhere, is unchanged. Manual: the mouse is a pixel-art reticle in the flight scene; each held weapon group fires toward it, each gun only if the mark is inside its mount's arc. Guns that cannot turn that way hold fire, and the reticle shows it: one arm per group (left, right, nose on top, missiles below), violet when a gun can bear, slate when none can, coral when held and blocked, pale and longer while firing; the centre is coral on a hostile. Guns and their kits turn toward the reticle.
- **Rules stay in the domain.** `src/domain/aim.ts`: the aim input (point and held groups), validation, groups by mount (port left, starboard right, fixed centre, turrets by side, racks missiles), the hostile under the reticle (else the first one on the line from the ship), which guns bear and fire. `stepCombat` fires the chosen guns through the same `playerVolley` as Auto (hit chance, misses, evasion, guarded cores): a reticle on a Glassmother limb hits that limb. Shots into open space go nowhere and heat the guns. Missile racks need a hostile under the reticle. Aim is per-tick input like the stick, set only through `Game.aim` commands `SetAim` and `FireGroups`, validated by the domain: no save schema change, deterministic.
- **Bindings** (two slots each, rebindable: click a slot, press a key or button; Backspace clears; Reset): left click left guns, right click right guns, both together both; middle click or X all guns (Space is the brake); F missiles. Flight keys cannot be bound ("Space already flies the ship. Pick another."). Saved in the settings store. No browser menu on right click over the game. Spells keep their keys.
- Under Manual, a click on a rock, station or gate selects it; the target card's FIRE reads "AIM" with "Point at it and click to fire".
- **Paper:** `docs/design/combat-active-2026-12.md` (why combat isn't exciting yet; six additions ranked by fun per effort, top three: dodge through the charge telegraph, hit and kill juice, part targeting that pays; three owner questions).

### Verified
- `npm run check` 1559 of 1559 (119 files) and `npm run build` exit 0. New `tests/integration/manual-aim.test.ts` (13): bad input refused (NaN, huge, unknown groups), groups by mount, the hostile under the reticle, arc blocking (only bearing guns fire; a held side that cannot bear fires nothing and makes no heat), independent groups, open-space heat, the same hits, misses, damage and heat as Auto on the same shots, missiles need a hostile, determinism, Auto unchanged (no aim or a bad aim gives the plain step), audio follows the firing guns, limbs vs the guarded core, the `Game.aim` refusals and no revision churn, the target card under Manual. New `tests/unit/fire-bindings.test.ts` (9): defaults, save round trip, fallbacks for bad data, rebind and reserved keys, groups from held actions, labels, reticle colours and whole-pixel geometry.
- Play-tested in headless Chromium at 1280x720 with a mouse against the dev server (`tools/qa/m7-combat-active-capture.ts`, a scratch run, not `qa:capture`), a Helix Wasp (nose gun, one gun each side, a missile rack, a pulse turret) beside a Red Wake skirmisher off its right side: left button on it, held left and centre, the left gun held fire and only the nose gun hit (shield 40000 to 20236, hull untouched); F, held missiles, one missile flew and hit (shield 20236 to 0, hull 140000 to 132026); right button, right and centre held, the right gun, the turret and the nose gun hit (hull 132026 to 83071); both buttons with the reticle in open space ahead, the guns that bear fired into space, heat rose (7665 to 17417), the hostile untouched; no browser menu appeared; in Settings the Controls list shows; missiles slot 2 rebound to G and saved; Space refused with the line above; no page errors. Log and stills: `docs/testing/evidence/m7-combat-active/` (`playtest-log.txt`, `pc-left-guns-blocked.png`, `pc-right-guns-on-hostile.png`, `pc-both-into-open-space.png`, `pc-settings-controls.png`).

### Not verified
- No human has played it; feel, reticle readability and the default bindings are untested by a player. Headless Chromium is not a device. No real mouse with a middle button or side buttons was used (Playwright sends the button bits). The title-screen Settings copy of Controls was not opened in the browser.
- Weak spots seen: the reticle is small at 1280x720 and sits over the lock-on brackets on a selected hostile; the HUD's big FIRE button still says FIRE under Manual (Manual ignores it); the tutorial and the QA scripts assume Auto, which is one reason Auto stays the default. The paper's additions are not built.
## 2026-12-08 — M7 combat polish: smaller magic sounds and muzzle shapes, a ward that covers the ship, Kestrel stone removed (candidate)

The owner's feedback on v50: the magic sounds are too big; the shapes in front of the guns are too big (the guns are hidden); the ward should be about 10% bigger than the ship on every side and cover all of it; and the Kestrel's crystal between the prongs is too big ("just remove it for now"). Render and audio only: `src/domain`, combat mechanics, input and aiming untouched; no new dependency; no PixelLab.

- **Sound smaller** (`src/audio/shimmer.ts`, `content/audio.json`). Every shimmer gain about 5 dB down, the Ripple ward and the Arcshell-back chime 8 dB down; ring tails about a third shorter. The Arcshell power-down is 0.56 s (was 1.1 s) and 5 dB quieter, still a falling, out-of-tune crack and drain. Ripple ward: 3 notes over 340 ms (was 5 notes over 650 ms). Arcshell back: tail 380 ms (was 650 ms). Clips re-rendered: `docs/testing/evidence/m7-sound-r6/listen.html` (before = no shimmer, after = the new levels). Shimmer-alone RMS, for example autocannon -37.3 → -43.8 dB, power-down -30.9 → -38.0 dB (clip peak -12.6 → -16.2 dBFS), Arcshell back -37.3 → -47.3 dB.
- **Old levels, to undo:** gains in `content/audio.json` `shimmer.gain` were autocannon 0.22, pulse laser 0.16, ion 0.18, shield-hit 0.13, railgun 0.22, plasma 0.15, spell.cast 0.25, spell.fold 0.16, spell.arc 0.22, spell.sunseed 0.28, spell.ripple 0.11, arcshell-down 0.32, arcshell-up 0.16, engine loop 0.06, beam loop 0.04 (now 0.124, 0.09, 0.101, 0.073, 0.124, 0.084, 0.141, 0.09, 0.124, 0.157, 0.044, 0.18, 0.064, 0.034, 0.022). Tails in `SHIMMER_RECIPES` were autocannon 360, pulse 400, ion 400, railgun 900, plasma 450, ward 480, cast 950, arc 450, sunseed 1300, fold 750 ms (now 240, 260, 260, 560, 300, 320, 620, 260, 850, 480); `MAX_SHIMMER_MS` 1300 (now 900); `SHIMMER_MAX_GAIN` 0.35 (now 0.2). The previous recipe is in git at the R6 merge (0059f0d).
- **Muzzle shapes smaller** (`src/render/magic-shapes.ts`, `flight-scene.ts` `drawConjures`). `CONJURE` size 3.5 → 1.6 (hostile 3 → 1.4), pulse 0.5 → 0.2: about 7 px across at most (was about 15). Each is seated by `conjureSeat` one pixel past the muzzle tip plus its own reach, so it never covers the gun; player and hostile guns use the same rule.
- **Ward covers the ship** (new `src/render/ship-extents.ts`). A ship's extents are read from its real opaque pixels: the hull sprite, the kit's guns and parts (each gun swept through every angle its arcs allow, plus its rest angle) and its magic piece. They are read once from the atlas and cached per hull and kit. The Arcshell bubble is an ellipse on the extents' box, grown by 10% (at least 2 px) past the farthest pixel, so the whole ship and its guns sit inside. The Ripple ward hex is sized to clear the ship at every heading and spin (its tilt eased 0.95 → 0.45 so it is not taller than needed). Hostiles and allies use the same fit; the boss wall is unchanged. Bubble old → new (rx×ry px): Kestrel 22×26 → 30×36, Burro 22×24 → 22×28, Needle 18×25 → 28×30, Pipit 16×20 → 25×22, Manta 32×36 → 43×34, Jackal 27×29 → 43×42. Ripple ward radius old → new: Kestrel 29 → 41, Burro 27 → 34, Needle 27.5 → 38, Manta 39 → 55 (`node tools/qa/ward-fit-table.ts` prints every hull).
- **Kestrel stone removed** (`art/recipes/hulls/kestrel.json`: the R2b `signature` is gone; the canopy, ward stone and fork-tip gems stay). ART_REVIEW: "owner: removed for now, 2026-12-08". A smaller replacement is on NEXT.
- Evidence: `docs/testing/evidence/m7-combat-polish/`. Kestrel, Needle, Burro and Manta firing with the Arcshell up and with the Ripple ward, a hostile up close, and the Kestrel at rest. Each at 1x and 3x before and after, with `compare-*.png` side by side. Taken by `tools/qa/m7-combat-polish-capture.ts` (before from the base commit built in scratch), with no console errors in either run.

### Verified
- `npm run check` 1545 of 1545 (118 files) and `npm run build` exit 0; `art:compile --update-hashes` and `art:review` run after the Kestrel change. New `tests/unit/ward-extents.test.ts` (7): for the five starter hulls (Kestrel, Burro, Needle, Pipit, Manta) with guns and magic, every opaque pixel lies inside the bubble with 10% to spare and the rim clears the hull at nose-up and nose-down; the bubble is not oversized; the ward hex clears 1.1 times the ship's reach at every spin; the conjured shape is at most half its old size, at most 7 px across and wholly ahead of the muzzle. `audio-shimmer.test.ts` updated: the power-down is 0.5 to 0.6 s, gun tails at most 300 ms (the railgun excepted), the ripple and Arcshell-back limits, and every gain at least 4.9 dB under v50 (7.9 dB for ripple and Arcshell back). `magitech-r2b` and `intro-magic` tests now expect the Kestrel to have no signature piece.
- The lead looked at the compare sheets at 3x and the crops at 1x. After: the bubble encloses every hull with its outriggers and side guns, which the old bubble cut through. The muzzle shapes are small points that sit clear of the guns. The Kestrel's prongs are empty.

### Not verified
- Nobody has listened: the new levels are measured (about 5 dB and 8 dB down), not judged by ear; not heard on a phone. Not played on a device.
- The 10% margin is honoured at the ship's farthest pixels; an ellipse round a boxy hull leaves more room at its sides than at its corners. Hulls whose turrets sweep wide get larger bubbles, because the bubble holds every angle the gun can take.
- The Ripple ward is noticeably bigger (about 1.45 times the ship's reach) because the hex must clear the ship at every spin; judge it in play. In the evidence the ward is put straight onto hulls without a sigil socket, for the pictures only.
- Hostile and ally fits are checked in the unit test's maths and in the one hostile close-up, whose crop is too tight to show its whole bubble; other hostiles and the allies were not looked at.

## 2026-12-08 — Play build v50 (R6 sound: humstone shimmer, Arcshell power-down)
- Merged `m7-sound-r6` (0059f0d); `npm run check` 1537/1537, `npm run build` and `validate:repo` pass.
- Published Play v50 (artifact 99SGKqtmknEJKorZkW9kMq) and the before/after listening page (artifact WkkUAj4oyjM22rp2YZ9oD1) for the owner.
- Not verified: nobody has listened in the running game or on a phone; no browser smoke test of the published page.

## 2026-12-08 — Magitech R6 Sound: the humstone shimmer and the Arcshell power-down (candidate)

The owner said "go" to R6. Audio only: no mechanics, `src/domain` untouched, no new dependency, nothing downloaded or paid; every new sound is synthesised in `src/audio/shimmer.ts` (pure, seeded, renders the same in the game and offline). Style: measured magic, "cool and mystical but simple": a light glassy layer under the existing sounds.

- **One tuning.** The humstone scale is five pure fifths folded into an octave (1, 9/8, 81/64, 3/2, 27/16) on A = 880 Hz: the Quor's crystal tuning. Every shimmer note sits on it. Each note is a small glass voice (the note, its octave and the fifth above, each a pair of sines a few hertz apart, so it shimmers).
- **Guns** (`combat.autocannon`, `pulse-laser`, `ion`, `railgun`, `plasma`, the player's only): one short glass ping per conjured shot, a note per gun (autocannon the root, pulse laser the fifth, ion a quick two-note flick, railgun a lower, longer ring, plasma a softer, rounder ping); most guns alternate two notes shot by shot; rapid fire thins it (silent closer than 100 ms, full from 200 ms). About 11 to 13 dB under each shot.
- **Arcshell hit** (`combat.shield-hit`): a bright glass tink on the octave and its fifth, about 6 dB under the hit. **Ripple ward** (`WardRippled`, silent before): new `spell.ripple`, a quick run up the scale over the hit (at most every 0.3 s).
- **Spells** now have their own cues, each keeping the recorded sound it borrowed: `spell.cast` (the glass chime; Arc chain and Sunseed casts) with root, fifth, octave rising; `spell.arc` (the ion shot and its low end) with quick high notes skipping like the arc; `spell.sunseed` (the explosion) with a warm bloom of root, fifth and ninth; `spell.fold` (the phase screen) with a fast fall through the scale and one high note where the ship comes out. About 9 to 10 dB under.
- **Engine and beam**: two seamless 4 s shimmer loops. The engine's (root and fifth breathing slowly) is silent below a fifth of top speed and full from four fifths, so it rises as you open up and boost; it stays in tune whatever the engine pitch does. The mining beam's (octave and fifth with a quick flutter) plays while the beam cuts. About 12 and 8 dB under their loops.
- **Arcshell power-down** (new `combat.arcshell-down`, owner's ask): a crack, the scale falling and sagging out of tune, a hollow low fourth and a power-drain sweep, about a second. Plays once each time the bar reaches zero, from any cause (a hit, spores, a spell's cost). **Arcshell back** (new `combat.arcshell-up`, cheap): root, fifth, octave, small, as the bar starts to recharge. Both are state edges read by the audio director (`arcshellCues` in `src/audio/routing.ts`, like the subsystem and phase-screen edges): no new event, nothing written to state; silent across a dock, a hull or fitting change, and on a hull with no Arcshell.
- **Enemy magic: no shimmer** (chosen; the owner can overrule). The shimmer is the sound of your own humstone, so it marks what is yours (the owner asked for the player's fire to be bigger and clearer than the enemy's, M6-COMBAT-03). The hit sound you hear from a hostile shot (`ShipHit`) does not say who fired, so a Red Wake or scavenger version would need a `src/domain` event change, which the retrofit rules forbid. Their red and green magic stays visual; every other hostile sounds as before.
- **Phones and settings.** Each voice and loop is rendered once per audio context, a little at a time after the first touch (one every 30 ms), then plays as one buffer source; two looping buffers for engine and beam. The shimmer goes through the cue's own group (effects, or ambience for the engine), so the sliders and mute apply. The game has no reduced-audio setting (Reduce motion is visual only), so no new setting and no new words.
- **Listening clips:** `docs/testing/evidence/m7-sound-r6/listen.html` (before and after buttons per cue; 27 MP3s, about 0.8 MB), rendered offline by `node tools/audio/shimmer-clips.ts` from the shipped samples (ffmpeg decode) and the same shimmer and gun-body functions the game plays.

### Verified
- `npm run check` 1537 of 1537 (117 files) and `npm run build` exit 0. New `tests/unit/audio-shimmer.test.ts` (15): the tuning, voices (finite, normalised, faded, deterministic, inside their length), the power-down falls and is short, the rapid-fire gate, seamless loops, the exact list of shimmered cues (player magic only; hostile cues none), spell and ripple routing, gain bounds (under 0.35, under the sample it sits on, loops at 0.1 or less, schema refusals), the engine shimmer by speed, the power-down once per emptying and the return once, silent edges, and the director playing it once per emptying from frames with a fake engine while the state is unchanged. `tests/unit/audio.test.ts` now counts `spell.*` cues as played; `cannon-body.test.ts` lists `spell.arc`'s kept ion body.
- The live mix path rendered offline in headless Chromium (the game's own `renderAll` audio check through group, master and limiter, from a scratch script, not `qa:capture`): every new row renders, nothing peaks over -1 dBFS, nothing silent, no page errors. `listen.html` opened in Chromium at 390 px: all 27 clips load, no sideways scroll.
- Render cost measured in Node on this machine: all voices about 40 ms warm (about 130 ms cold), the power-down about 8 ms warm, both loops about 20 ms.

### Not verified
- Nobody has listened: the levels were set by measurement (shimmer about 6 to 13 dB under its sound), not by ear. Not heard in the running game, on a phone speaker or on headphones; the live engine's play path (first-touch pre-render, gates, loop levels) is type-checked and unit-tested through the director but was not driven in a browser. No device timing for the pre-render.
- The clips leave out the per-play pitch variation of samples, the limiter, and sounds that play in the same moment (a hostile's shot with the hit that empties the Arcshell); the Sunseed clip's one-second gap between cast and burst is illustrative. `docs/testing/evidence/audio-levels.md` was not regenerated (`qa:capture` not run).
- Judgement calls the owner may overrule: the ripple shimmer plays on every warded hit (may be busy in a long fight); a spell whose cost empties the bar plays the power-down too; the missile rack has no shimmer (its launch cue is shared with hostiles and missiles are not conjured); the Glassmother's and the Quor's glass chime keep their sound (only spells got their own cue).

## 2026-12-08 — Play build v49 (world magic, stronger pass)
- Merged `m7-world-r5` (78f12a4) into the session branch; `npm run check` 1522/1522, `npm run build` and `validate:repo` pass.
- Published Play v49 (artifact 99SGKqtmknEJKorZkW9kMq): 4 changed files (sprite atlases and registry).
- Not verified: no browser smoke test of the published page, no device test, not played.

## 2026-12-08 — Magitech R5 World, stronger pass: one clear humstone feature per station (candidate)

The owner found the first pass too quiet (many 1–2 px touches vanish at game size) and said "Let's do it" to a stronger pass. Art only, recipe pipeline and palette, no mechanics, no PixelLab; rocks unchanged. **New piece:** a glowing seam `ring` in `tools/art/lib/magitech.ts` (seen face-on, lit from the upper-left, clamps in the maker's metal, one glint), and the Choir's flight sigil as a square stood on its point (`turned`). **Stations:** Freeport a bank of three clamped cells across the spine and a big gauge; Helix gate a two-pixel seam ring round the core with four gunmetal clamps (spine seams kept); Helix checkpoint its bright panel a clamped humstone bar; jump gate a one-pixel seam all round the ring in four steel clamps (replacing the four small cells); Procession Watch a big 8 px core stone and open-diamond sigils (no longer read as windows); Farwatch probe a larger lens. Dock Nine, Foundry Exchange, Farwatch lab and buoy already read and are unchanged; Meridian and the Ninth untouched. **Buildings:** one touch each at about twice the size (6–12 violet pixels; the assembler's 11-pixel seam the ceiling, kept with the shield-array pylons). **Drones:** a 2×2 lens (hauler) and a five-pixel diamond (miner). Sheets regenerated: before = the original pre-R5 art, after = this pass (`docs/testing/evidence/m7-world-r5/`).

### Verified
- `npm run check` 1522 of 1522 (116 files) and `npm run build` exit 0; `npm run art:review` and `npm run art:compile -- --update-hashes` run. The R5 test keeps its limits (violet under a fifth of each object; the jump gate's ring was cut to one pixel to stay under it rather than raise the ceiling) and now also refuses a ring that leaves the object.
- Sheets looked at 1x: the Freeport bank, the Helix ring, the jump-gate ring, the Choir core and the checkpoint bar read at game size.
- In the production build (`tools/qa/m7-world-r5-capture.ts`, 844×390 touch and 1280×720, not `qa:capture`): the ship now parks beside the subject and the crops are wider, so each station shows whole (Freeport no longer cut off); the home rock's buildings show their violet at game zoom. No console errors.

### Not verified
- No device; nobody has played it; all candidate. Still small at 1x: the Choir's pier sigils and the Klykk joint stones. Buildings show violet as points at the home rock's zoom, not as shapes. Humstone near xenon in hue (unchanged). PixelLab normal maps for Dock Nine and the Foundry Exchange predate R5 (`?normals=1` only).

## 2026-12-07 — Magitech R5 World, first pass: measured magic on rocks, stations, buildings and drones (candidate)

Art only, through the recipe pipeline and the palette; no mechanics, economy or save change, no PixelLab. **Rocks:** the humstone (quartz) rocks use the magic-violet fleck ramp and one or two thin violet seams (the asteroid generator's new `seams`, drawn from its own seeded stream so no other rock moves); violet appears on no other ore. **Stations:** the recipe `magitech` layer now also reaches stations, buildings and drones, with three new pieces (a humstone cell in clamps with a tick gauge, a round gauge, a small sigil panel). Dock Nine: violet hub glass and a gauge. Foundry Exchange: a violet core and three joint stones. Freeport: a clamped cell and a gauge. Helix gate and checkpoint: thin violet seams. Jump gate: four ring cells. Procession Watch: a core stone and a mirrored pair of sigil panels. Farwatch lab, buoy and probe: violet lenses and a mast gauge. Only Union works glint with the prism; other peoples' stations do not. The Meridian stations and the Ninth are unchanged on purpose. **Buildings:** one touch each on all 14 (a cell, gem, seam or crystal window). **Drones:** a one- or two-pixel crystal window. Alpha and outline of every sprite unchanged. 47 hashes updated (18 rocks, 10 stations, 14 buildings, 2 drones, 3 atlases). Before/after sheets: `docs/testing/evidence/m7-world-r5/`; review rows in `docs/production/ART_REVIEW.md`.

### Verified
- `npm run check` 1522 of 1522 (116 files) and `npm run build` exit 0; `npm run art:review` and `npm run art:compile -- --update-hashes` run. New `tests/unit/magitech-r5-world.test.ts`: every touched sprite keeps its alpha, the violet share stays under a fifth of the object, only allowed colours, glint only on ours, violet only on the 18 humstone rocks, and the validator's refusals.
- Sheets looked at 1x and 4x (buildings and drones larger) and two weak reads fixed (the Klykk joint stones got a violet core and bigger stones; the Procession Watch core became a diamond). The ore sheet: every ore still reads as its own at 1x.
- In the production build (`tools/qa/m7-world-r5-capture.ts`, headless Chromium at 844×390 touch and 1280×720; not `qa:capture`): near Dock Nine, at Freeport, in a humstone field and at the home rock with eight buildings placed through the real Build command. No console errors. `docs/testing/evidence/m7-world-r5/game/`.

### Not verified
- No device; nobody has played it. All candidate until the owner decides. Subtle at 1x: the Klykk joint stones, the Helix seams, the jump-gate cells, gauges and the miner drone's pixel. The Choir's square sigil may read as a window. Humstone sits near xenon in hue (told apart by shape). The buildings are very small at the home rock's game zoom. Freeport's capture shows the station cut off at the top. The PixelLab normal maps for Dock Nine and the Foundry Exchange were made from the old colours (used only with `?normals=1`). PixelLab art (dock scenes, backgrounds, item art) is not retrofitted; it needs a paid batch.

## 2026-12-07 — M7-ART-01 wired: the magic intro paintings and the new portraits are in the game (candidate)

Owner, shown both review sheets with the lead's picks: "yes lets do it". **Intro:** the five picks (not the `.alt`s) copied byte for byte over `art/pixellab/clean/scene.intro.0N-*.png` (same ids; `intro-script.ts` and the slide text unchanged); each `art/provenance/scene.intro.0N-*.md` now describes the new picture and keeps the old painting's record (old files in git history). Overlays re-measured on the new paintings (`src/render/intro-scenes.ts`): slide 02's gate-failure darkening re-centred on the new ring, (288,104) r70 to (288,108) r74 so it covers the frame and the tick dial (`GATE_ART`); slide 04's call-outs re-pinned (`TRANSIT_ART`: hull brackets 190,130 133×104 so they hold the whole painted hull fork tips to nozzles and leave the Arcshell and fire outside; PIP's dot on the dome at 236,162; the transponder unchanged on the core). The transit Kestrel's shard stays at the same place between the forks: the new painting draws violet fire and the Arcshell but no crystal, so the shard is the only piece laid over it and nothing duplicates what the painting shows. Slides 01, 03 and 05 draw nothing over their paintings (05's "Contract void" stamp sits top-left, clear of both gauges). The title Kestrel stays bare (owner rule). **Portraits:** the 26 files moved from `clean/unwired/` into `clean/` (folder gone), mapped in `content/portraits.json`: Held-Chord, Freeport broker, Chantry priest and Mox (working names) with four expressions each, faces set by eye; the ten extras added to their speakers and set on 20 existing lines (expression field only, no words changed). The Ninth's Keeper tab shows Held-Chord's face (list crop and full portrait, as on the People tab). Hashes updated (`art:compile -- --update-hashes`: 26 new, 5 scenes changed). ART_REVIEW: owner decision "owner: into the game, 2026-12-07" (alts "kept as alternative, not used"); nothing marked approved.

Expressions set: Nim wistful (tail-field `nim-dead`); Tave relieved (`maw-dead`, `tave-after`); Achterberg sheepish (`nickel`, `rock`); Banda pleased (crown-watch `after`, `registered`, `supplied`); Dory wry (`claim`, `later`); Varga wry (`duty`, `again`); Tikk exasperated (`charge-1`, `nephew`); Zekk solemn (arbiter `swear`, `witness`); Sorrel disapproving (harbourmaster `unpapered`, `again`); Vess fond (`garden`, `garden-papered`).

### Verified
- `npm run check` 1517 of 1517 (115 files) and `npm run build` exit 0. New tests: `tests/unit/intro-magic.test.ts` checks the overlays against the compiled paintings' pixels (gate lamps centred on `GATE_ART` and inside its radius; PIP's dot on teal, the transponder on the hull, every ochre hull pixel inside the brackets); `tests/unit/portraits.test.ts` counts 109 portraits and requires every mapped speaker to be heard (dialogue, sanctum keeper or sigil pointer) except an explicit ready-for-upcoming-content list (Chantry priest, Mox), so a new unheard speaker still fails.
- Looked at in the production build (scratch Playwright script, headless Chromium, 844×390 touch and 1280×720; not `qa:capture`): all five intro beats (02 before and after the failure, 04 with all call-outs), one conversation per new expression (the panel shows `portrait.<id>.<expression>`), the Ninth's Keeper tab. No console errors. Screenshots not committed.

### Not verified
- No device; nobody has played it. Not seen in the game: the second tagged line of each character, Held-Chord's other three faces, the broker, priest and Mox (no line or screen uses them yet; the broker's pointer is a text note). Slide 01 on a landscape phone: the text plate covers the lower half of the crystal while the long line shows. Reduce motion not re-checked on the new paintings (the overlays are the same code). PixelLab terms still not recorded.

## 2026-12-07 — PixelLab batch M7-ART-01: magic intro backgrounds and new portraits (candidate, not wired)

Owner-approved, cap 800; spent 695 (A 375 of 420, B 320 of 380); balance 4739.1 to 4044.1. **A:** the five intro backgrounds redone for the magic story, a pick and an alt each, in `art/pixellab/clean/intro-magic/` (the spellbook beside a gauged humstone rig; the gate ring of humstone segments in scaffolds, cracking; the rim with veined rocks, violet fire and a far sanctum; the Kestrel with violet fire, geometric wake and a faint Arcshell, no shard; the cockpit with a humstone gauge and a dead Arcshell gauge). **B:** Held-Chord, the Freeport broker, a Chantry priest and Mox the Morrow auctioneer (four expressions each), plus one extra expression for ten of the cast, in `art/pixellab/clean/unwired/`. Review sheets `docs/testing/evidence/m7-art-01/`; ledgers, manifests and provenance per batch rules.

### Verified
- Each sub-batch: `npm run check` 1515 of 1515 and `npm run build` pass; manifests committed before the first call; balance read before every call; ledgers sum to the receipts. `validate:repo` ok after both merges.

### Not verified
- Not in the game (owner picks first). PixelLab terms still not recorded. Weak: Mox reads cute, Held-Chord's subtle faces, the 04 pick's small wake, the 05 pick's half-hidden Arcshell gauge.

## 2026-12-07 — Play build v48: the magic intro and the new portraits

Play page v48 (same link) adds the five new intro paintings and the 26 new portraits wired in (owner: "yes lets do it"). `npm run check` 1517 of 1517 and `npm run build` on the wiring branch; `npm run build` again after the merge; 33 files changed and one removed in the upload. Not played by anyone; no device.

## 2026-12-07 — Play build v47: the magic build (roadmap step 1)

Play page v47 (same private link as before) carries everything since v46: R1 effects, R3 HUD, the gun re-seat, R2/R2b hull magic, words styling D, Arcshell and the new opening, the four sigils (schema 31), the Ninth sanctum and the Quor chord field.

### Verified
- `npm run check` 1515 of 1515 (115 files) and `npm run build` exit 0 on c7921f0, before packing. Only changed files were uploaded (25 changed or new, 2 removed).

### Not verified
- No browser run of the packed page this time (a local capture was not allowed by the session's permissions; `qa:capture` needs owner approval). Nobody has played it. No device.

## 2026-12-07 — ship life v2: the ship itself moves (P9 ships, showcase only, candidate)

The owner rejected v1's added tassels and ribbons. v2 replaces it on the same page: nothing is added to a hull. `extract.py` cuts each hull's compiled sprite into its own parts (one layer per real piece of its drawing, rects from the recipe's `anim` parts and rows), and `ship-life.js` moves those parts per interaction with hand-timed motion (anticipation, overshoot, settle, lag between parts, held frames; whole pixels, gap fill by repeating a row or column, bank as a one-pixel shading slide). Four ships only for a quick yes or no: Kestrel (Union, clunky with overshoot: pods push back and tilt, nozzle bells flare, vent caps open, forks telescope, plates rattle), Needle (Vela, snaps with a one-frame overshoot: nacelles slide and gimbal, fin tips open, spike telescopes to scan), Manta (Pelagi, boneless: wings ripple and jet, barbels reach, tail bends; its own tendrils kept) and the Taproot concept (Chantry, creaking on fours: prongs, geode crystals, plate, laser, engine; its own roots kept; its floating shard, floating lump, cloth, leaves and sigil ring dropped). README rewritten (build plan now a cut-parts `anim` block; about 130 h). GIFs, contact sheet (1x and 2x per moment) and phone/PC shots regenerated; v1's other ships' GIFs and sprites deleted.

### Verified
- `previews.mjs`: every frame of the four 10 s tours is palette-only; Reduce motion holds the rest pose (identical frames, every part at rest while thrusting, turning, firing and hit); phone (844x390 @3) and PC layouts have no horizontal scroll, 44 px buttons, no console errors. Every sprite pixel lands in exactly one part layer and the layers recompose the rest sprite exactly. The contact sheet and zoomed frames of every interaction were inspected before commit.

### Not verified
- The owner has not seen v2. Bank shading is subtle at 1x; the Taproot's prong swing and the Needle's dock are small at 1x. Not wired into the game.

## 2026-12-07 — ship life: hand-crafted motion on every ship (P9 ships, showcase only, candidate)

The owner asked for hand-made motion on every ship as a core strength: each thing you do makes a different movement, with the Chantry roots trailing behind as the model. Showcase only, nothing in the game changed. `docs/design/ship-life/README.md` has the motion language: 16 interactions, character for each maker, small touches, an audit (4 of 31 hulls have pose parts, none have secondary motion) and a build plan of about 140 h, starter ships first. It works through a `life` block in recipes and a pure `src/render/ship-life.ts`, with a budget for each ship. The live page `docs/design/ship-life/index.html` (+ `ship-life.js`, `ships-data.js`, `sprites/`) shows eight real ships at 1x and enlarged: Kestrel, Burro, Needle, Tern, Manta, Jackal, Meridian One and the Taproot concept. It has buttons for thrust, turns, brake, fire, hit, mine, dock and damaged, a Reduce motion switch and an auto demo. Published as a private claude.ai page for the owner. GIFs and a contact sheet are in `previews/`; shots are in `shots/`.

### Verified
- Page captured with Playwright on phone and PC, no console errors; the lead looked at the contact sheet (8 ships x 8 moments) and the phone shot. Whole pixels and palette colours only; Reduce motion holds still. `validate:repo` ok after the merge.

### Not verified
- Not in the game; no `npm run check` needed (no source change). Subtle at 1x: Meridian breathing, Tern strips, Burro crate bounce, the Jackal rag. Kestrel's tag can whip sideways for a moment after a brake or hit. Phone landscape stacks the two views. Signature pieces and guns not drawn on the page; Arcshell hit, heat lock, spell cast and wreck are described only. Needle and Tern show a scan for Mine. All art candidate.

## 2026-12-07 — the Ninth sanctum (M7-SANCTUM-01) and the Quor chord field (M7-ALIEN-01), P9 world, candidate

**The Ninth**, the first sigil sanctum, in the Glass Shoal at (-700,-2200): `kind: "sanctum"` station (`src/domain/sanctum.ts`; never a port, skipped for tows, captures, deliveries and raider spawns; sigil sockets only, no repair), keeper Held-Chord (a Quor tuner; text hail to toast, comms log and Keeper tab, not voiced), a minor keepers faction. The four sigils are sold only here now; the Freeport Workshop has a broker line pointing to it. Mission 3.2 marks it found (also on load for saves past 3.2). Docked tabs Sigils / Keeper / Undock. Render `src/render/sanctum-fx.ts`: tower on its rock turning flat every 61 s in 64 steps (relit so light stays upper-left), split gimbal ring, bubble shell, collar, motes, still under Reduce motion. Art (candidate, script-drawn, no PixelLab): `station.sanctum.ninth`, the Freeport sky glimpse `bg.freeport.ninth`, the tuning room `scene.dock.ninth` (new script-scene compile path). Dock radius 164 (validator needs bubble plus widest hull). No save bump; a v31 fixture with sigils bought at the Freeport loads.

**The Quor chord field**, the first alien magic that plays: shared pure helper `src/domain/alien-field.ts`; `src/domain/chord.ts` (the Tuning Fork and the Overtone sweep rings; where rings cross a node holds 2 s with Arcshell recharge x3 and Heat bleed; a lone ring holds the recharge); `src/domain/chord-bells.ts` (`StrikeBell` on the existing action button; both bells struck give a standing node with a humstone seam to deep-scan and mine, once per visit). No save change (flags cleared on leaving). Render `src/render/chord-fx.ts` in Quor lilac with far halves behind, fading with distance; HUD tag RECHARGE x3 / ON HOLD / NODE 1.5S; scanner readout BEAT 2:1, PITCH: OFF SCALE. Two PIP lines voiced with Kokoro (candidate). The Tuning Fork moved beside the Overtone so their rings cross.

### Verified
- Tests: `tests/integration/sanctum.test.ts` (10), `tests/unit/sanctum-fx.test.ts` (5), `tests/integration/chord.test.ts` (27), `tests/unit/chord-fx.test.ts` (7). Scripted playtest (`docs/testing/evidence/m7-alien-01/playtest.md`, 8 starts each, deterministic): riding nodes roughly halves hull lost (Kestrel vs 2 raiders lowest hull 29% to 68%; Jackal vs 3, 41% to 74%); the seam run mines a full hold of humstone.
- Captures `docs/testing/evidence/m7-sanctum-01/` (owner sheet) and `docs/testing/evidence/m7-alien-01/`, phone and PC, no console errors; looked at by the builders and the lead.
- After merging both (conflicts in routing, commands, world-step, provenance and the map were additive and kept both): `npm run art:compile`, `npm run build` exit 0; `npm run check` 1514 of 1515 with one chapter 5.2 timeout under load, and `tests/integration/chapter5.test.ts` alone passes 18 of 18. This also clears the full run owed from words round 3.

### Not verified
- No device; nobody has played either by hand. Chord field is strong with cast builds (Jackal with casts 69% to 93%) and the scripted rider is ideal; Heat bleed never exercised; no bolt drawn on a strike; Whisper hears "Quor" and "chord" as "core". Sanctum keeper lines unvoiced; Held-Chord's voice card awaits the owner; no docking ripple or codex page; only the upright and quarter-turn poses were looked at.

## 2026-12-07 — words round 3: passing lines in Arcshell, slide 01 scoffs again, Chain bolt, alien canon (M7-WORDS-03, P4 words)

- Seven passing lines re-recorded offline with Kokoro (Mara x4, Kade, Rook, Ivo: arcshell/arcwall); Tikk keeps "strip your shields" as slang; `Arcshells` and `Arcwall` pronunciations added.
- Slide 01 has four lines (intro test allows 240 characters for 01 only, citing the owner): "The manuscripts say the Weave of all magic is older than the stars, wiser than kings, and… it goes on like that. Nine hundred pages. / Then someone really smart measured it, gauged it, attached screens. / Magic is engineering now."
- The Arc chain spell is **Chain bolt** on screen (id unchanged). The seven alien canon lines are in the bible addendum §7b. The first-arcshell-hit bark no longer repeats after loading a save that already has the raider lesson.

### Verified
- Whisper check on the seven clips (3 to 22% word error; Mara's "Arcshell first" heard as "Arxell"). Capture `docs/testing/evidence/m7-words-03/` (slide 01 on phone fits four lines, Chain bolt button and Workshop), no console errors. `npm run build` exit 0 after merging.

### Not verified
- **Full test run owed.** `npm run check` after merging hit 19 test timeouts while three other builders loaded the machine (load average 14 on 4 cores); re-run with a long CLI timeout, all passed except four tests with their own fixed timeouts (chapter 5.2 x3, the R2 byte-identity test), which timed out again. No assertion failed. A clean run on a quiet machine is due before the next merge. Nobody has listened to the clips.

## 2026-12-07 — Arcshell on screen and the new opening (M7-WORDS-02, P4 words)

Owner chose **Arcshell** and the "Nine hundred pages" first slide with "somebody really smart measured it, gauged it and attached screens". **Built, candidate.** Words and tutorial beats; no id, save field or number change.

- 75 player-facing strings now say Arcshell (34 in `content/`, 41 in `src/` and `index.html`, including the approved word-only messages in `src/domain`): bar `Arcshell 60/60`, Arcshell booster, Arc coil, Arcshell array, Arcwall, Helix arcshell frigate, target cards, boss banner, sigil text and screen-reader lines. "Arc chain" unchanged (owner question).
- Opening: slide 01 "The Weave of all magic: nine hundred pages of ancient manuscript. / Then someone really smart measured it, gauged it, attached screens. / Magic is engineering now."; slide 02 rewritten (gates on humstone, "Nobody has a table for that"), both cut to the existing 160-character slide limit; gate-failure cue moved to 3.8 s with a timing test. After-intro beats: PIP self-check "Core: humming. Tuning: in range.", a first-humstone lesson (new `carrying-humstone` tutorial condition in `src/domain/tutorial.ts`), a calibration line after the third buoy, two first-arcshell-hit barks; "Arcshell down, hull next." replaces PIP's shield-down bark.
- 17 clips rendered offline with the repo's Kokoro voices (12 re-rendered, 5 new), `Arcshell` pronunciation in `audio/voice/cast.json`, provenance updated. Eight recorded lines that say "shields" or "shield wall" in passing are held for the owner. Addendum records Arcshell and the Chantry's ceremony-only poetry. Record: `narrative/passes/2026-12-07-magitech-voice/arcshell-applied.md`.

### Verified
- Whisper check (gear pages 0 to 18% word error; worst: one two-second bark at 75%, "hull" heard as "whole" as before). Capture `tools/qa/m7-words-02-capture.ts`, phone and PC (`docs/testing/evidence/m7-words-02/`): HUD, target card, Ship page, Workshop, spell refusal toast, slides 01 and 02; no console errors; the lead looked at slide 01.
- After merging: `npm run art:compile`, `npm run check` (111 files, 1465 tests) and `npm run build` exit 0.

### Not verified
- Nobody has listened to the new clips. No device; `qa:capture` not run. Held lines now mismatch the screen (Mara's "Knock its shields down" beside "Knock its arcshell down first"; "shield wall" beside ARCWALL). The first-arcshell-hit bark repeats after each load. Slide 02 wraps to four lines on a phone. Shortening slide 01 dropped the dismissive "it goes on like that".

## 2026-12-07 — sigil sanctums: design proposal (P9 world, design only)

Owner: sigils sold at rare bubbled meteoroids laced with tech, with old wizard houses or a castle on them, spinning in space. **Proposal, candidate; nothing in the game changed.**

- `docs/design/magitech/sanctums/` (README, offline `sanctums.py`, three looks: tower, castle, crooked house, each a still plus spin frames at 1x and enlarged, a scale sheet with the Kestrel, a docking mock and a shop mock). A small rock spinning about once a minute inside a violet Arcshell bubble four Kestrels wide, with a fixed steel gimbal ring and a dock collar.
- Suggested framing: reference rocks the old poets chose by accident that hold a dead-steady pitch; sigils can only be tuned beside one, and none can be made. Keepers: a Quor at the Ninth, Union and Helix on shifts at the Keep, an Ool at the Leaner, the Chantry at Seventh Bell, nobody at the First House.
- Five working sanctums, at most one per system (Glass Shoal first, met in mission 3.2; Ore Crown; Tail Field; Nursery; Terminus Archive) plus a wreck in Red Meridian. Built as a station entry with `kind: "sanctum"` and the existing `shops` list: no new command, no save bump. First build: the Ninth alone, selling the four existing sigils.

### Verified
- `npm run check` (1461 tests) and `npm run build` in the builder's worktree; `validate:repo` after merging; the lead looked at the tower sheet and the docking mock.

### Not verified
- Not through the style gate or `art:review`; not in the game. Weak: a side-on house is new in a top-down world, one-pixel windows flicker at fine angles, the bubble is busy at 1x, later sanctums have nothing to sell until more sigils exist, keepers have no voice cards.

## 2026-12-07 — alien magic v2: high strangeness that plays (P9 ships, design only)

Owner: not humstone for everyone, a mix of slightly eldritch and completely out of left field, research for ideas, and alien magic that does something in play. **Proposal, candidate; nothing in the game changed.**

- `docs/design/magitech/alien-magic/v2/`: `research.md` (23 searches; fiction, games and science sources with URLs, principles only), README with each people's source, kind and one play rule with a rough cost, a ranked first slice, canon-change table and seven draft canon lines (not written into the addendum), concept sheets for the changed peoples, a spread sheet and two gameplay-moment mocks (Quor chord field, Morrow between looks).
- Five eldritch, humstone worked impossibly (Quor struck once and never stops; Glubbi remembers ahead; Thrum eat it; Eidu pairs that disagree; Ool is cold, not humstone) and six left field (Morrow not being watched, Klykk debt, Pelagi truth, Nimbri the reply, Tessel place, Varkuun humstone grown in wounds).
- First slice: Quor chord field (Arcshell recharges 3x and Heat bleeds where two bell rings cross), with a shared alien-field helper; then the Morrow; then the Pelagi true clouds.

### Verified
- `validate:repo` passes after merging; palette-only and hard-alpha checked by script; deterministic script; the lead looked at the Quor moment and the spread.

### Not verified
- Mock-ups only; costs are estimates without a spike. Weak: Morrow hardest to read at 1x (by design), the chord field is busy in a fight, the Glubbi echo uses the HUD teal, Varkuun, Nimbri, Thrum and Tessel not redrawn.

## 2026-12-07 — signature magic pieces in the opening scenes (P9 ships, candidate)

Owner said yes to the opening scenes showing the R2b pieces. **Built, candidate.** Presentation only.

- `src/render/intro-magic.ts` draws the existing R2b frames on the intro canvas (back half under the hull, front half over it; still frame under Reduce motion; darkens with the hull). `src/render/intro-scenes.ts`: the shared ship helper draws the piece; `PAINTED_PIECES` places one on painted ships.
- Shipped paintings: only the transit beat's painted Kestrel gets its shard (small at full screen). The title Kestrel is too small for the shard (owner question); the rim, Meridian and void paintings have no identifiable hull. Every ship in the live-drawn fallback scenes wears its piece (Kestrel, Meridian One, Reliquary, Burro, Mule, Red Wake Jackal).

### Verified
- `tests/unit/intro-magic.test.ts` (5). Capture `tools/qa/magitech-r2b-intro-capture.ts` (phone and PC, painted and fallback passes, Reduce motion) in `docs/testing/evidence/magitech-r2b-intro/`, no console errors; the lead looked at the transit zoom. After merging: `npm run check` (111 files, 1461 tests) and `npm run build` exit 0.

### Not verified
- No device; `qa:capture` not run. The painted piece's position is fixed in image pixels and must be re-checked if the transit painting is regenerated.

## 2026-12-07 — alien magic proposal: eleven peoples, "charted strangeness" (P9 ships, design only)

Owner: "alien magic is very different. Very strange. Maybe slightly eldritch, or just totally out of left field. Completely irregular to what humans do." **Proposal, candidate; nothing in the game changed.**

- `docs/design/magitech/alien-magic/` (README, offline deterministic `alien_magic.py`, per-people sheets with a still, four frames and a human-instrument reading, a human-vs-alien sheet, a 1x sheet and a yards sheet). Humans cut humstone into closed symmetric shapes; each alien people works it its own way (Klykk ledger, Glubbi tank memory, Varkuun scar record, Ool held breath, Nimbri unfinished song, Thrum vote, Quor chord, Tessel swap, Morrow burrow, Pelagi said thing, Eidu two answers). Human instruments misread alien magic the same way every time ("charted strangeness"); only the deepest things go off the charts.
- Recommends that the alien-built hulls humans fly (Atlas, Hearth, Manta, Osprey, Mothership) keep the violet shield stone but swap their human-style R2/R2b pieces for their yard's own magic.
- Canon flags for the owner (README table): alien colours are not bad tuning; charted strangeness widens `depth-and-shapes.md` §7; human tuning is a simplified Quor method; Varkuun scars carry humstone.

### Verified
- Palette-only, hard-alpha check by script; the builder looked at every row and redrew seven; the lead looked at the comparison and one people sheet. `npm run validate:repo` passes after merging.

### Not verified
- Script mock-ups only: not in `src/render` or recipes, not through `art:review`, not seen in the game or on a phone. Weak at 1x: Morrow burrow, Pelagi cloud, Klykk owed beads, Ool slow field (can read as rain).

## 2026-12-07 — sigils in the game: sockets, two spell buttons and the first four sigils (M7-SIGILS-01, P9 ships; save schema 31)

Owner: runes or internal upgrades that give a ship abilities, space versions of chain lightning and fireball, and a rippling shield aura. **Built, candidate.**

- Sigil sockets by hull class (small 1, medium 2, heavy 3, capital 4), added as `sigil-N` slots at content load. Sigils are modules (power 0, one of each per ship, at most two spell sigils, one per button). Content `content/sigils.json`; rules `src/domain/sigils.ts`; `CastSpell` command.
- **Ripple ward** (aura, 2,600 Cr): the next hit within 2 s of a Shield hit lands 25% lighter; Heat +1/s. **Arc chain** (2,400 Cr, 20% of the Shield, 7 s): 40 ion, up to 3 jumps, 30% weaker each. **Sunseed** (3,200 Cr, 25%, 12 s): thrown along the nose, pulls hostiles in, bursts for 45 and destroys missiles. **Fold** (2,000 Cr, 4%, 4 s): a 2-ship-length jump; shots in flight miss for 0.6 s. Every cast pauses Shield recharge briefly; spells skip patrols that are not after you and resting wildlife.
- Two spell buttons (Q and R on PC) show in a fight only and take places first within the six-control cap; a greyed button still explains its refusal in a toast. Workshop, Ship page (crystal icon sockets) and the battle sim know sigils. Spell and aura visuals in `src/render/spell-fx.ts` follow `art/style/depth-and-shapes.md`.
- All four are sold at the **Drift Freeport** Workshop (no Quor vendor exists in content; the Drift is where Quor humstones are found). One line in `content/sigils.json` moves the shop.
- Save schema 31 with a v30 to v31 migration (empty sigil state) and load-time consistency checks; new fixture `tests/fixtures/save-v30-jackal-shale-missile-raider-in-flight.json`.

### Verified
- `tests/integration/sigils.test.ts` (23), `tests/unit/spell-fx.test.ts`, `tests/unit/spell-views.test.ts`; old-save tests moved to 31 with no bound loosened. Domain stays pure (no render, DOM, clock or random imports).
- Time to kill (`node tools/balance/ttk.ts --sigils`, table in `docs/design/magitech/sigils-01-notes.md`): one damage spell takes about 8 to 25% off a fight, two take 20 to 47% off pack fights; Ripple ward cuts damage taken by up to about a fifth.
- Capture `tools/qa/m7-sigils-capture.ts` (phone and PC, `docs/testing/evidence/m7-sigils-01/`, owner sheet), no console errors; looked at by the builder and the lead.
- After merging with R2b and the words: `npm run art:compile`, `npm run check` (1456 tests) and `npm run build` exit 0; no hash change from the recompile.

### Not verified
- No device; `qa:capture` not run. Fold's balance unproven (needs a playtest); enemies do not use sigils yet; no tutorial or PIP hint for spells (would need voiced lines); the Arc chain bolt reads thin on a phone; Sunseed thrown straight up a landscape phone bursts near the top edge; spell damage not shown on the sim result card.

## 2026-12-07 — words round 2: shield word options, opening redrafted with poetry held in disdain (P4 words)

- The two `src/domain` player messages now read "Locked: wait for the crystal to cool" and "the core supplies" (words only; no test read them).
- Six shield-word options drafted for the owner (`narrative/passes/2026-12-07-magitech-voice/shield-word-options.md`); suggested Hexshield. Not applied.
- Opening redrafted (`opening-proposal.md`): the "gates that once sang" slide is gone; two first-slide versions in the owner's "poetic nonsense gave way to hard understanding" voice. Bible addendum §2b "Poetry held in disdain". Not applied.

### Verified
- `npm run check` and `npm run build` exit 0 after merging (107 files, 1421 tests).

### Not verified
- Nothing applied to the game beyond the two messages; the drafts wait for the owner.

## 2026-12-07 — Magitech R2b: one signature magic piece per hull (P9 ships, candidate)

Owner asked for the hull magic "a little stronger". **Built, candidate.** Presentation only: no sprite pixel, domain, content id, number or save change (`expected-hashes.json`, `hull-arcs.json`, `hardpoint-plan.json` and `hulls.json` unchanged).

- A `signature` in each hull recipe's `magitech` block, drawn at render time as two pooled images per ship on the hull's pivot (turns, poses and knock-back with it; nothing allocated per frame; 48-frame 4.8 s loop plus a still frame for Reduce motion).
- By shipyard: Union floating shard on a cradle (9 hulls), Klykk joint stones (Atlas), Helix hex seam (6), Vela prism line with a travelling head (4), Tessel tilted bead ring (Osprey, Mothership), Meridian lens ring round the core (Reliquary, Meridian One), Red Wake cracked sputtering red stone (4), scavenger chipped green stone (Gnat), Glubbi round stone (Hearth), Pelagi spots lit in a wave (Manta).
- Draw order: hull, utility kits, floating stone or ring, guns. Ship page, Workshop and shipyard pictures show the still piece (`spritePicture` in `src/ui/station.ts`).

### Verified
- `tests/unit/magitech-r2b.test.ts`: a piece per hull and tradition, validator refusals, palette per look, Reduce motion still frame, no per-frame allocation, pieces clear gun kits and never cover the ward stone or cockpit, no hull pixel drift.
- Sheets `docs/design/magitech/r2b/` (before/after per class, motion strips, 1x) and flight capture `docs/testing/evidence/magitech-r2b/` (Kestrel, Tern, Jackal, Meridian One; no console errors; Reduce motion frames identical) looked at by the builder and the lead.
- After merging: `npm run art:compile` (no hash change), `npm run check` (107 files, 1421 tests) and `npm run build` exit 0.

### Not verified
- Menu pictures not opened in a browser; no device; `qa:capture` not run. Not covered: intro scenes, ships docked at stations, the 10 alien landmark hulls. Weak spots listed in the R2b README (Manta and Reliquary read least at 1x; some stones float over a fitted utility kit; the Burro beam passes through its stone).

## 2026-12-07 — words styling D, "Shields that sing", applied (M7-WORDS-01, P4 words)

Owner chose styling D: a sci-fi feel with magic in it. **Built, candidate.** Words only: no id, number, rule or save change; nothing in `src/domain` changed.

- 27 player-facing strings in 13 files (`content/` sectors, modules, buildings, resources, species, expeditions, missions, tutorial, two dialogues; `src/application/` selectors, set-piece toasts, save codec). Quartz crystal is shown as **Humstone** (id unchanged); the ship's reactor is its **core**; `OVERHEATED` reads **LOCKED** and "Overheat" reads "Heat lock"; Thermal sink is the **Crystal damper**; light humstone flair in seven item descriptions and the Quor codex line. Shield words, Heat, target lock, guns and the Power core/Solar array/Fusion reactor names are kept.
- Three voiced lines re-rendered offline with the repo's own Kokoro pipeline (no network, nothing installed): `sorrel-harbourmaster.trade`, `mara-drift-lane.bring.p2`, `pipcard.lesson-extra-spots-why`; one pronunciation (`Humstone`) added to `audio/voice/cast.json`; provenance in `audio/provenance/voice.m5-voice-03.md`.
- Bible addendum rewritten for D and measured magic (`narrative/passes/2026-12-06-magitech-words/bible-addendum.md`); seven proposed amendments to the owner's bible are listed there, not written. Held-back edits (Ward names, two `src/domain` messages) are ready in `narrative/passes/2026-12-07-magitech-voice/words-d-applied.md`.

### Verified
- Whisper check on the three clips (word error: Mara 10%, Sorrel 17%, was 26%; PIP 7%); `lines.ts --check` and `pip-lines.ts --check` clean, no stale clips.
- Capture `tools/qa/m7-words-capture.ts`, phone and PC (`docs/testing/evidence/m7-words-01/`): Ship page `LOCKED 3s`, Workshop damper and booster text, Market and hold say Humstone; no console errors.
- After merging: `npm run check` (106 files, 1412 tests; two combat-depth expectations and the `capture.ts` heat check read the new words, no bound changed) and `npm run build` exit 0.

### Not verified
- No device; `qa:capture` not run. On the flight HUD the lock shows as a padlock and hatched bar; the word is for screen readers only (owner question).

## 2026-12-07 — Magitech R2: the hull layer on all 31 hulls (P9 ships, candidate)

Owner: "a little stronger" after seeing the sheets, so this is merged as the base and R2b adds one signature piece per shipyard. **Built, candidate.** Presentation only (no domain, content id, number or save change).

- A data-driven `magitech` block in each hull recipe (`art/recipes/hulls/*.json`) drawn by `tools/art/lib/magitech.ts` at compile time: humstone glass, gems in clasps, bands, and exactly one hexagon **ward stone** per hull (the owner's "see the shield on the ship"). Per maker (Union chunky clasps and one big stone, Vela prism strips, Helix hex-stone grids and a violet light slit, Klykk stones on the joints, Glubbi stones in the tanks, Pelagi violet spots, Meridian ancient crystal); Red Wake red and cracked, the scavenger Gnat green and chipped, Helix hostiles without glint.
- The layer only recolours hull pixels; silhouettes, pose frames, pivots, anchors and engine profiles are unchanged, and `content/hull-arcs.json`, `hardpoint-plan.json` and `hulls.json` are byte-identical.
- Owner answers: the Crownbreaker keeps the Helix Leviathan look (a red variant is its own ticket); the Bastion's violet crystal plate kept; the ten showcase hulls get the layer when they enter the game.

### Verified
- `tests/unit/magitech-r2.test.ts` (7): one ward per hull, hull cells only, alpha unchanged with and without the layer (every pose frame too), palette and faction rules, the arc/plan/hull files match the art, the validator's refusals.
- Sheets `docs/design/magitech/r2/` (before/after per class, a 1x/2x strip, `magitech-r2-1x.png`) looked at by the builder and the lead and shown to the owner; flight capture of four ships (`docs/testing/evidence/magitech-r2/`, no console errors).
- After merging: `npm run art:compile` (no further hash change), `npm run check` (106 files, 1412 tests) and `npm run build` exit 0.

### Not verified
- No device; `qa:capture` not run. At 1x the layer is subtle (owner asked for stronger: R2b).

## 2026-12-07 — the rippling ward (Magitech R1b) and sandbox v2 with sigils and spells

Owner: "And I think auras are the next thing. And the shield auras, almost like a ripple." **Built, candidate.** The ward ripple is render only (no domain, content, number or save change). The sandbox is a concept toy beside the game.

- **Ripple ward (game):** `src/render/ward-ripple.ts` models the ward as a 3D shell. Each hit opens a ring from the struck point (a 1 px light front with mid and dark trails, gone in 420 ms); on the far face it is darker, broken and under the hull (new `wardBack` layer), on the near face solid over it. Ours violet with a prism pixel; Red Wake red and scavengers green with gaps and no glint; others their own ramp. At most 12 ripples (4 per ward), oldest replaced. A break runs a bigger ripple round the shell, then six hexagon facets tumble off (24 at most). A faint shimmer sweeps the lattice every 4.2 s in a fight. Reduce motion: one 140 ms flash ring; Screen effects off: no ripples. Hits come from the existing `ShieldFx.impact()` path.
- **Sandbox v2** (`docs/design/magitech/sandbox/`, published to the owner's existing sandbox page): sigil sockets (drag or tap), spells Arc chain, Sunseed, Fold, Stillfield (and Grip), auras Ripple ward, Swift, Lode, Ember, Mend, enemies that fire back (Red Wake with missiles, green scavengers), and a "Spells spend: Ward | Magic bar" switch for the owner's choice. Design paper `docs/design/magitech/runes-and-spells.md`.

### Verified
- `tests/unit/ward-ripple.test.ts` (18): front timing, trail and far tones, near/far split, no pixel past the rim, pool caps, Reduce motion, palette-only and glint only on ours, broken enemy rings, Screen effects off, break and facets, overlap. One `shield-look` test adjusted for the rim shards' new 280 ms timing (bounds unchanged).
- Production build in Playwright at 844×390 (DPR 2) and 1280×720 (`node tools/qa/magitech-ripple-capture.ts`; offline frames by `tools/qa/ward-ripple-board.ts`; `docs/testing/evidence/magitech-ripple/`, summary `owner-sheet.png`): our ward hit, overlaps, the break, the Red Wake ward rippling red, Reduce motion. No console errors. Looked at by the builder and the lead.
- Sandbox v2 in Playwright at 1280×800 and a 390×844 touch phone: every spell and aura on all nine ships, the socket panel by drag and tap, the cost switch, touch flight; no console errors, no sideways scroll; ESLint clean.
- After merging: `npm run check` (105 files, 1405 tests) and `npm run build` exit 0.

### Not verified
- No device; `qa:capture` not run; nobody has flown either by hand. Ripple frame cost not profiled on a phone.
- A clean single ripple was only captured offline (the skirmisher's bursts overlap them in the browser). The idle shimmer is barely visible on the Kestrel; break facets read as small gems at phone scale.
- Sandbox numbers are first guesses; its words have not been through the narrative pass.

## 2026-12-07 — guns re-seated on all 31 hulls to the owner's rules (M6-HARDPOINTS-05, P9 ships)

Owner rules confirmed 2026-12-06 ("Every side bound attachment should have the widest edge touching the edge of the ship, and the gun on the other side centered with the mount"; side guns rest forward; racks built in; 12 px turret rings) and the owner's answers of 2026-12-07 (DECISIONS). Branch `m6-hardpoints-05` merged. **Built, candidate.** Before-and-after sheets in `docs/design/hardpoints/reseat/` (shown to the owner), with `README.md` listing every slot before and after.

- Every edge gun sits on a flat, outline-free plate whose long edge lies along a straight hull face (5×2, a short 3×2 where a face is short, a 2×2 tip plate for a centred nose gun); side bases are the front base turned sideways; barrels hinge on the outer edge and rest forward.
- Missile racks are built into the hull at the seat. Turret rings are inside the hull, apart, never under an edge gun (12 px on even-width hulls, 11 px on the Mothership). Mirrored pairs are exact pixel mirrors. No compromise seats remain.
- The owner's examples matched exactly (Kestrel nose prongs and one centred turret; Hammerhead racks in the rear bar ends).
- Ten spots changed mount kind, ids and counts kept (no save change): Kestrel extra-1, Hammerhead extra-3/4 (racks), Needle and Reliquary extra pairs (side guns: no room for two rings; owner kept the spots), Lantern extra-1 (centred turret; owner question open), Meridian One weapon-1/2 (the nose's side faces, owner request 2026-12-07, an `OWNER_SEATS` override).
- TTK: only fights flown on the Shade changed (largest: Glassmother ch6 8.0 to 9.0 min, ch5 10.0 to 8.0 min); no fight changed between beaten and not beaten.

### Verified
- `tests/unit/hardpoint-seat.test.ts` (36): flush bases matching their footprint, racks inside and mirrored, rings inside and apart, exact mirrors, outline-free side parts, the owner's two examples, the mount conversions, the Meridian One override. Seven older tests that pinned positions updated with no bound loosened (Kestrel weapon-1 arc now 54° to port instead of 61°).
- Sheets and the Lantern explainer looked at by the builder and the lead.
- After merging with R3 and the words drafts: `npm run art:compile -- --update-hashes` (only the atlases and R3's icons), typecheck, `vitest` (104 files, 1387 tests), `validate:content`, ESLint on `src`, `tests`, `tools`, and `npm run build` exit 0.

### Not verified
- The new seats were not seen in the running game (sheets, zoomed renders and tests only); no device; `qa:capture` not run.
- `tools/art/shipbuilder-mockup.ts` may still show the old seats (not checked).

## 2026-12-06 — Magitech R3: ward bar, ringing heat, menu marks, R1 leftovers; R4 words draft (P2 HUD, P4 words)

Owner answers of 2026-12-06 (DECISIONS): the shield bar becomes the violet ward bar; heat reads as the crystal ringing. **Built, candidate.** Presentation only: no domain, content, id, number or save change; no words changed (R4 is a draft awaiting the owner).

- **HUD (phone and PC):** the shield bar is the violet ward bar (pale top line, cyan glint, new hexagon icon; flashes pale violet on a hit). The heat bar rings: violet to pale to warm to red, a comb texture, a crystal icon, a two-step ring animation when warm and hot; the hot, warn and lock-out looks keep their rule. Our lock notches, pips, firing marks, in-reach brackets and ally markers are violet; hostile brackets stay coral. New icons `icon.hud.ward.*` and `icon.hud.crystal.*` (candidate art, `art/recipes/icons/`).
- **Menus:** a violet line under sheet headers; job-shape marks on primary buttons (`src/ui/sigils.ts`: square flight, triangle weapons, hexagon wards, split circle mining); ward and crystal looks on the ship page's bars; a small violet gem on the monitor bezel (hidden on the holo bezel).
- **R1 leftovers:** allies and escorts burn our violet fire with their maker's wake; lane traffic and the distress trader burn violet with a plain wake, no glint; the cannon muzzle blast is violet for ours, red or green for the Red Wake and scavengers. A load crash found by the capture (lane traffic engines made before the effects layer) is fixed.
- **Left on purpose:** navigation markers (gates, waypoints, dock rings, autopilot, scan pulse) stay teal; hostile wing bars, colony lamps, chapter 6 console rings, creature codex icons, toasts and the title menu unchanged; orbiting charge gems later.
- **R4 words, part 1 (draft only):** `narrative/passes/2026-12-06-magitech-words/` holds a canon addendum, an inventory of 158 rows (97 must change, 28 should, 33 leave; 25 voiced clips if every must and should is re-voiced) and 16 questions put to the owner. Nothing applied.

### Verified
- `tests/unit/magic-r3.test.ts` (17): palette and CSS colours, the ward bar CSS, heat ramp stops and gating, icons and the outage mapping, colour-blind separations (hull vs ward: normal 112.8, protan 84.2, deutan 80.8, tritan 39.3, all above the old blue's), violet marks, which ships burn which fire (civilians never glint), blast tones, sigil shapes and mappings, menu and monitor CSS.
- Production build in Playwright at 844×390 (DPR 2) and 1280×720 (`node tools/qa/magitech-r3-capture.ts`; 92 files in `docs/testing/evidence/magitech-r3/`, summary `owner-sheet.png`): ward full and hit, heat warm (two ring frames) and hot, target lock, our and the Red Wake's blast, convoy freighters and a lane shuttle, the ship page on the patched CRT with the bezel gem, the Workshop's Buy & fit with its marks. No console errors. The builder and the lead looked at the images.
- After merging with the words draft: `npm run check` (104 files, 1376 tests) and `npm run build` exit 0; `npm run art:compile` exit 0 with the intended icon hashes promoted.

### Not verified
- Not on a device; browser emulation only. `qa:capture` not run. Nobody has played it by hand.
- The Red Wake muzzle blast barely shows apart from its red pyramid in the captures (tests prove its pixels).

## 2026-12-06 — Magitech retrofit R1: magic effects in flight (P9 ships, presentation only)

The owner: "Let's begin retrofitting the entire game to fit this new direction. I still want all the same mechanics but fitted to this type of world direction." ADR 0003 and `docs/design/magitech/RETROFIT_PLAN.md`; this is phase R1 (effects). **Built, candidate.** Render code, palette and tests only: no domain, content id, balance or save change (save schema stays 30).

- **Engine fire and wakes.** Our engines burn the violet magic ramp (same plume shapes, flicker, boost and brake). Each ship sheds a geometric wake behind its plumes while thrusting, shaped by its maker: Union triangles and diamonds, Vela chevrons with a prism glint, Helix crosses, others rings. Red Wake ships burn red with broken triangles; scavengers burn green with sputtering squares; other hostiles keep their own fire and a plain wake in their own tones. The wake is a pool of 96 facets made once (`src/render/magic-wake.ts`, `ship-fx-layer.ts`).
- **Conjured shapes.** Every player gun except missile pods conjures a small wireframe tetrahedron just past its barrel tip while firing: it turns in 3D, breathes, flashes on each shot and shrinks out after the burst; bolts leave through it. Red Wake and scavenger guns conjure theirs in red and green with an edge missing (`src/render/magic-shapes.ts`, `flight-scene.ts`). Our tracers are violet-edged.
- **Wards.** The player's shield lattice is violet (hex); Red Wake wards red and scavengers green, the lattice still by maker (`shield-look.ts`, `shield-fx.ts`).
- **Mining.** The beam is violet with a pale core and a cyan flicker running along it; where it touches rock the split-circle sigil turns and motes drift off the cut. Drone beams match.
- **Palette.** Four new ramps in `art/style/palette.json` (`magic-violet`, `magic-prism`, `magic-red`, `magic-green`); `atlas.ramps` hash promoted.
- **Reduce motion**: no spin or breathing on shapes, a still sigil, no flicker or motes, fewer wake facets.

### Verified
- `tests/unit/magic-r1.test.ts` (new): the four ramps mirror the palette and every tone is on it; hostile magic by faction (Red Wake red, scavengers green, others none); enemy shot shape kept; wake kind by maker and faction, each a different geometry, colours, determinism, drift, sputter; the tetrahedron's projection, growth and shrink, whole and broken drawing; pixel lines, the sigil and motes; Reduce motion for each. `tests/unit/shield-look.test.ts` updated for the violet, red and green wards.
- Production build in Playwright at 844×390 (DPR 2) and 1280×720 (`node tools/qa/magitech-r1-capture.ts`; 48 images and log in `docs/testing/evidence/magitech-r1/`, a summary sheet in `owner-sheet.png`): thrust wake (and late, and Reduce motion), firing with the conjure, a Red Wake skirmisher firing red, the ward taking hits, mining with the sigil, a scavenger skiff firing green. No console errors. The zooms were looked at.
- `npm run art:compile`, `npm run check` (103 files, 1359 tests) and `npm run build` exit 0. The concept pages under `docs/design/` are now linted as browser scripts (`eslint.config.js`), with three real lint errors in them fixed.

### Not verified
- Not on a device; browser emulation only. `qa:capture` not run. Nobody has flown it by hand.
- Frame cost of the wake and conjures was not profiled on a phone (per-pixel fills; the pool caps facets at 96).
- Left for later phases: allies and traffic ships have no magic plumes; the cannon muzzle blast is still ochre; the lock reticle is still teal and the HUD shield bar still blue (R3); hulls unchanged (R2); no words or sounds changed (R4, R6).

## 2026-12-05 — the battle sim in the Workshop (M6-SIM-01, P9 ships; save schema 30)

The owner: "I would love it if we can build within the workshop … a battle sim where your ship can fight in a simulated arena against different enemies, basic, harder, and then harder, just so that we can try the weapons and stuff." Built to `docs/design/ship-builder.md` §10. Branch `m6-sim-01`. **Built, candidate.** Decisions in DECISIONS (2026-12-05, M6-SIM-01); words in `narrative/passes/2026-12-05-battle-sim.md`.

- **SIM in the Workshop** at every station that sells hulls, under the ship; disabled with "Opens after your first fight" until the player has traded fire with something. It swaps the module list for the three tiers.
- **Opponents from PIP's log** (save schema 30, `hostileLog`: the kinds of hostile you have traded fire with, newest last). Basic: the weakest ordinary hostile fought. Harder: the strongest, or a pair when it is under 4× Basic's threat. Hardest: the most recent boss met at its real stats, else three of the strongest kind. Limits 3:00 (Hardest 8:00). A v29 save's log starts with the scripted fights it shows were met.
- **A round** flies a sandbox copy of the game through the same simulation and fight commands, in open Shale space (its usual background, no rocks, no raids, no finds), at full hull and shield. Nothing is rewarded, charged, logged or saved; the real world pauses; every other command is refused ("Leave the sim first"). The HUD shows a SIM tag with the clock and End. A lost round ends on the hit, before any tow.
- **Trial fit**: "Try in sim" on any Workshop offer (a module sold here or owned) flies it unbought in that socket. The result card gives the time to kill or "Not beaten in 3:00", shield and hull damage taken, DPS, accuracy, damage per gun (missiles per rack), peak heat, lock-out seconds, power and the change since the last round against that opponent (this session), and ends with the ordinary **Buy & fit** at the Workshop's quote for a trial.
- **PIP**: a lesson card pointing at SIM and three lines (trial, round over, first Hardest round), the §10 candidates, voiced (5 clips, 22.1 s).
- `tools/balance/ttk.ts` now sets up its fights with the sim's `postDuel`/`postBoss`; its output is byte-identical to before.

### Verified
- `tests/unit/hostile-log.test.ts` (18): what counts as a fight (shots, misses, missiles and rams either way, the player's volley; not a turret's or ally's hit, a hail, or a missile's own hit), the order and the bound, which kinds the sim fields, the threat, the three tiers and the pair rule, the unlock rule.
- `tests/integration/sim.test.ts` (20): a real fight logs its kind through `stepWorld`; every refusal (away from a yard, before the first fight, empty tier, bad round number, impossible trial); the arena's setup; **the real state is byte-identical (SHA-256) after a round of every tier, a boss included**; determinism; no raids, finds, tow or reward in a whole round run to the limit; a lost round ends before the tow; the Breaker posted at full hull; only the fight's commands are taken; the trial check (slot, size, sold here or owned, power, not price); a trial flown in the copy only, then Buy & fit charges exactly the Workshop's offer price through the real commands; missile damage counted to its rack; through the application (`Game`): real commands refused with `sim-open` and the state unchanged, firing in the arena, the real tick paused, no real events, the card and its comparison with the previous round, the arena held 1.5 s after a win; the Workshop's words (button only at a yard, locked note, tiers, trial, line-up, clock, change since last round, accuracy without rolled shots, toast fit); the lesson's due rule and its pointer; the v29 fixture (written by the b73f407 build) migrates with `['enemy.creature.comet-maw', 'enemy.red-wake.breaker']` and nothing else changed; forged logs refused.
- Old-save comparisons in ten existing tests updated for schema 30 (`hostileLog` added to the expected field list); no bound loosened. The PIP voice tests pass with the five new clips listed in `audio/provenance/voice.m5-voice-03.md`.
- Production build in Playwright at 844×390 (DPR 2) and 1280×720 (`node tools/qa/sim-capture.ts`; evidence and log in `docs/testing/evidence/m6-sim-01/`): the Workshop with SIM; the ion cannon's Try in sim; the tier list with the trial line; Basic; the round flying with the SIM tag and FIRING (no rocks); "Sim over" toast; the card with the trial note and Buy & fit (1,400 Cr); after Buy & fit 1,400 Cr paid and the ion cannon fitted; Hardest (the Breaker with its boss bar and PIP's Hardest toast) ended with the SIM tag and its card; SIM locked before any fight; PIP's lesson card and its "Why?". The real state read before Start and after the card differs only in `tick` (the docked ticks before Start and after the card; the real tick stood still for the whole 233-tick round). No console errors. Every image was looked at.
- `npm run art:compile`, `npm run check` (102 files, 1342 tests) and `npm run build` exit 0.

### Not verified
- Not on a device; browser emulation only. `qa:capture` not run (as the brief asked).
- Nobody has played a round by hand or listened to PIP's five clips. Whisper heard "SIM" as "some" and "sim rig" as "simmering" (WER 18.2% and 20.8%; mean 9.6%); not re-rolled.
- Balance: the tiers are as strong as the content says; headless rounds with a simple pilot beat the gnat (1.5 s), the corvette (13 s) and the Breaker (125 s) with the test Jackal, and lost to three corvettes, the Crownbreaker, the Comet Maw and the Glassmother. Whether the tiers feel right needs play.
- A boss beaten in the browser was not captured (the Hardest capture is stopped after 3 s); the boss rounds are covered headless.
- On the phone the opened lesson card ("Why?") runs off the right edge of the Workshop; the existing extra-spots lesson does the same in this build, so it is the coach's placement, not this ticket (reported in the hand-back).

## 2026-12-05 — ship builder mock-up page: the Kestrel with snap-on parts (D-SHIPBUILDER-03, P9 ships)

Step (a) of `docs/design/ship-builder.md` §12: an interactive page to try the builder's rules before any game code. Branch `d-shipbuilder-03`. **Built, candidate, awaiting the owner; nothing in the game (`src/`, `content/`, saves) changed.** The lead publishes the page.

- **The page** `docs/design/shipbuilder/mockup.html` (self-contained, images inlined): the Kestrel core on a dark slipway at whole-pixel scale inside its dashed 50×60 build box, open connectors marked. Tap a part, then a lit connector; or tap a connector first and the tray greys out what does not fit, each with its reason. Refusals name the rule in plain words (R1 wrong connector or taken, R3 midsection only on the core, R6 build box, R7 caps, R8 frame load, R9 power, R10 one nose and one core; R2 couplers are added for you and said so; R4 boosters move to a new stern; R5 mirror notes). Mirror, Undo, Redo, Remove (an in-page confirm naming what comes off), Stock, and three examples (Hauler, Interceptor, Artillery). Stat chips show stock→now for Power, Mass, Speed, Turn, Cargo, Hull, Shield and Guns, with a load bar and a line for prices, drive ratio, cooling, mining slots and size. Guns and mining tools are fitted per mount from the selected part.
- **Feedback**: like / change / drop and a note per part, named builds (save, load, delete) and a general note, saved through the artifact `db` capability (`marks/<part id, dots to _>`, `builds/<name slug>`, `drafts/current`, `notes/page`); with no db the page says so and keeps them in this browser only.
- **11 candidate parts**, Union Works Small, hand-authored in `art/recipes/parts/union/` (coupler, midsection, cargo bay, cargo pod pair, booster pair, gun wing pair, turret ring, cutter fork, armour skirt pair, shield mast, radiator pair), plus a hot core and the extra spot with no art. They stay out of the game build without any compiler change: `buildArt()` reads only its own recipe folders. `node tools/art/shipbuilder-mockup.ts` runs their style gate and writes the page data.
- Numbers are the paper's §5 Small column. A grown Kestrel tops out at 50×60, longer than a stock Mole (48×56): this contradicts the paper's "a grown Small stays smaller than a stock Medium" and is a question for the owner.

### Verified
- `node tools/art/shipbuilder-mockup.ts --check`: every part passes schema, palette, hard alpha, navy outline and the id and candidate rules; starboard pieces are exact mirrors of the port pieces; all 20 part-on-connector placements dock flush (shared outline line, no gap, no body on the parent, never past a face's end, deck parts on solid deck, no two neighbours overlapping); every gun kit is seated through the game's own `seatedKit`; a provenance record covers every part; the page data is current.
- `node tools/qa/shipbuilder-capture.ts` (Playwright, the page from file, fonts blocked): stock numbers (20 t, 4/8 pips, speed 110, cargo 50, 40×48); pods on the side pair (cargo 50→70); a booster refused on the nose (R1) with nothing changed; a cargo bay on the spine with its coupler (R2, cargo 100); a third cargo part refused (R7); both extra spots opened with Mirror on, closed by Undo, one opened with Mirror off, back with Redo; a pulse laser fitted (power 7/8); a railgun refused (size M); a Mk II mining laser refused (R9); the bay taken off through the confirm; R3 and R6 refusals; connector-first greys 11 parts. Examples: Hauler 28/30 t, 5/8 pips, speed 110, cargo 80, 40×60; Interceptor 23 t, 6/8, speed 132, turn 110%; Artillery 24 t, 10/10 pips, speed 92, turn 83%, 3 guns, 50×43. Saves through a stand-in db write exactly the four keys and a saved build loads back; with no db, local only. No sideways scroll at 1280×720, 844×390 and 390×844; a touch tap on a connector fits a part at 844×390. Every evidence image in `docs/testing/evidence/d-shipbuilder-03/` was looked at.
- `npm run art:compile`, `npm run check` (1304 tests) and `npm run build` exit 0; `content/` hashes unchanged.

### Not verified
- The page has not run inside the claude.ai artifact viewer: the real `db` capability was tested only through a stand-in with the same calls. Phones are browser emulation (no device; no viewport meta locally, since the host adds it on publish); Google Fonts were blocked in the test, so the screenshots show fallback fonts.
- The owner has not seen the parts or tried the rules. Joints share one dark outline line, which against dark space can read as a thin gap (coupler, boosters); open extra-spot turret rings overlap each other (unchanged from M6-HARDPOINTS-01); the turret ring part draws its gun without the standard ring.
- Not wired into `npm run check`: `node tools/art/shipbuilder-mockup.ts --check` is run by hand.

## 2026-12-05 — guns dock on the hull: base and barrel, flush and symmetrical (M6-HARDPOINTS-04, P9 ships)

The owner: "the base should sit aligned to the nearest edge … The base should be aligned and touching to the right side of that little nub … pivoted at the edge", and "imagining these parts magnetically docking with parts of the ship … balanced, intentional, flush, and symmetrical". Branch `m6-hardpoints-04`. **Built, candidate.** A standing art rule now (DECISIONS; `art/style/design-languages.md`; `.claude/rules/art.md`).

- **The Kestrel first.** Its autocannon's base now docks beside the starboard nub on the open side, its left outline on the nub's right outline, level with the nub's tip; the barrel is hinged at the base's hull-side corner and turns there while the base stays put (`docs/testing/evidence/m6-hardpoints-04/closeups/kestrel-8x-{before,after,after-aimed}.png`, in the game `capture/phone-kestrel-*-zoom.png`).
- **Kits are base and barrel.** 23 new hand-authored recipes (a barrel, a side base and a fore base per gun; the phase emitter is a base only) on shared footprints; mirrored, edge-pivoted and even-width parts generated by `tools/art/lib/kit-parts.ts`. The missile pod's turret kit redrawn 7 px wide so it can centre on an axis.
- **Seating is computed** (`tools/art/lib/hardpoint-seat.ts`, run by `node tools/art/hardpoint-plan.ts --apply`): each edge mount's base docks flush on the nearest straight face (seam on the face's outline, body on no hull pixel, never past the face's end), aligned to the face's tip, end, exact centre or (long flanks) the marked height; mirrored pairs are seated together and mirror exactly; turrets keep their ring (even-width on an integer axis, the starboard partner's pivot mirrored). `content/hulls.json` slots and extra spots carry `seat`; `at` is the barrel's hinge.
- **In the game.** Your kits and hostiles' are drawn as base plus barrel (`seatedKit`); aiming turns the barrel about the hinge; muzzles, tracers and arc ticks start at the barrel tip (`muzzleOffset` lateral).
- **84 edge mounts seated** (tip 49, end 14, held 14, centre 2, touch 5), 19 with a recorded compromise; 93 turret mounts. 150 of 177 mounts are in mirrored pairs, all pixel-identical.
- **Moved more than 2 px** (base seam from the M6-HARDPOINTS-01 point): Hearth weapon-1/2 9.2 (nested); Leviathan weapon-3/4 7.1; Tern weapon-3/4 7.1, weapon-1/2 4.5; Titan weapon-1/2 6.4; Bastion weapon-2/3 6; Wasp weapon-1 5.5 (touch); Forge Ark weapon-1/2 5.1 (touch); Gnat weapon-2, Shade weapon-2, Pipit extra-1/2 4.5; Osprey weapon-1/2 and Hammerhead weapon-1/2 4.3; Meridian One weapon-3/4/5/6 3.8, weapon-7/8 2.6; Lantern extra-1 3.8, weapon-1/2 3.5; Jackal weapon-2, Mule weapon-1/2, Worldbreaker weapon-1/2 2.9; Atlas weapon-1/2, Hammerhead extra-1/2, Shade extra-2 2.6; Reliquary weapon-2/3, Mule extra-1/2, Kestrel weapon-1 2.1.
- **Review set for the owner**: `docs/testing/evidence/m6-hardpoints-04/review/`, every hull before and after at 6x (faces docked to marked, axis dashed, 256-colour PNGs, 0.5 MB) and `index.json` (per mount: side, feature, alignment, partner and pixel-identical, distance from the tap, a note, flags), by `node tools/qa/hardpoint-review.ts`.

### Verified
- `tests/unit/hardpoint-seat.test.ts` (15 tests): on all 31 hulls every edge mount (built-in and extra) is seated, its seam on the hull (touching for the 5 touch seats), its body on no hull pixel, rim and barrel at rest clear unless the plan records a compromise, and the drawn base of each of the 8 gun kits is exactly that footprint; every edge base is at its face's tip, end, exact centre, the axis, or a held place at least 3 px from each end and the centre; mirrored pairs (and local pairs on asymmetric hulls) draw pixel-mirror kits (base and barrel at rest) for all 8 guns; lone centre guns are their own mirror; every gun part's muzzle is on its drawn tip row within half a pixel of its middle, for every seat and hand; the Kestrel's seat; `seatedKit` pure cases.
- `tests/unit/hardpoint-plan.test.ts`: the re-plan with seating equals the tracked plan, `content/hulls.json` (with `seat`) and the recipe anchors; `node tools/art/hardpoint-plan.ts --check` agrees. Turret extra spots stay on solid hull.
- Content-derived expectations updated, no bound loosened: the Kestrel's fixed gun now clears 61° to port (was 46°) in `combat-clarity`, `firing-arcs`, `hull-arcs`; the Jackal's aft hardpoint (22,16) and the Sifter's (26,-29) in `hardpoints-escort-arcs`; an opened spot carries its `seat` in `hardpoints-v27`.
- `tools/balance/ttk.ts` before (base content) and after (`balance/ttk-{before,after}.md` in the evidence folder): duels unchanged; boss rows moved only on Shade fits: Crownbreaker ch4 RAIL+PL+MSL 2.9 → 3.2 min, Glassmother ch6 AC+RAIL+ION 8.8 → 8.0, ch5 AC+AC+MSL 5.5 → 5.4, **Comet Maw ch5 AC+RAIL+ION 12.7 min → not beaten** (already outside the 5-8 window; five other Shade/Jackal rows were already not beaten). The asserted windows hold (chapter integration tests pass).
- Production build, Playwright at phone 844×390 (DPR 2): `node tools/qa/hardpoint-capture.ts m6-hardpoints-04`: Kestrel at rest, aimed to starboard and to port (barrel turned on its hinge, base fixed), and a Red Wake skirmisher flying the Jackal with its gun docked on the tank's flank; no console errors.
- Every evidence image was looked at. `npm run art:compile` (hashes promoted), `npm run check` and `npm run build` exit 0 (counts in the hand-back).

### Not verified
- Not on a device; browser emulation only. `qa:capture` not run (as the brief asked).
- The owner has not seen the seats. Compromise seats (Hearth's bow pair nested at the intake corners, the Wasp's nose gun and the Manta's and Forge Ark's bow pairs touching rounded edges, barrels at rest crossing the hull on the Meridian One, Forge Ark, Hearth and Lantern) are the author's best reading and are flagged for review.
- Turret rings that overlap each other (Burro, Needle, Kestrel and other close turret pairs) are unchanged from M6-HARDPOINTS-01 and not addressed here.
- The hostile capture shows one hull (the Jackal) in motion; other hostiles' docked kits are checked by the unit tests and the sheets, not in the game.

## 2026-12-05 — ship builder deep dive, paper only (D-SHIPBUILDER-02, P9 ships)

The owner reopened the ship builder the same day it was parked: modular ships with logic and light complexity, Armored Core trade-offs, Starfield's coupler logic, ships you can't build with their own advantages, building inside the Workshop and a battle sim. Branch `d-shipbuilder-02`. **Design paper only: no code, content, art or save changed. Everything in it is a proposal awaiting the owner; building starts after M6-HARDPOINTS-04.**

- `docs/design/ship-builder.md` v2: 13 buildable frames and 18 signature ships (all 31 hulls sorted with reasons); part families; connector types and rules R1–R10 with three diagrams; power in whole pips, mass and a drive ratio for speed and turn, the frame's load as a hard limit, class caps; seven worked archetypes (artillery barge, interceptor, brawler, boarder, deep-core miner, freighter, salvager); fit with extra spots, the Hardpoint Grid counts, arcs, saves and hostile variants; the art pipeline; Build mode in the Workshop on the 844×390 phone; the battle sim; prices and unlock pacing; a phased plan; risks; 8 owner questions.
- `docs/design/ship-builder-research.md`: Starfield and Armored Core VI in depth, eleven other games, a comparison table, 76 cited source URLs.
- `docs/design/owner-feedback-2026-12-05.md`: the owner's words, sorted into ideas.

### Verified
- Hull, module, combat, shipyard, boarding and emergency-tow numbers quoted in the paper were read from `content/*.json` and `src/domain/{stats,boarding,combat}.ts` at d75233b; the archetype arithmetic was checked by hand.
- Hardpoint counts: 109 built-in guns, 68 extra spots, 46 mining slots (the owner's 45 marks plus the Mule's kept slot).

### Not verified
- Web pages could not be opened in this session (the hosts are outside its network); every external fact comes from search summaries of the cited pages. Specific game numbers (Starfield's size limit, lander thrust, weapon-group limits; Armored Core stats) are as reported by community sources, which sometimes disagree; Armored Core titles before VI were not checked.
- M6-HARDPOINTS-04 had no commits on its branch, so its gun-seat rule was not read; the paper assumes guns sit on a mount plate on solid hull.
- No archetype was run in the harness; the part numbers are untested proposals. `npm run check` and `npm run build` were not run: no code or content changed.

## 2026-12-05 — the owner's answers on PIP's voice; "hull" tried, not fixed (M6-VOICE-PIP-02, P4 dialogue)

The owner answered M6-VOICE-PIP-01's questions. Branch `m6-voice-pip-02`. **Partly done: the answers are recorded and acted on; the clearer "hull" was tried and not applied (no candidate passed).** No on-screen words, game rules or saves changed.

- **Answers.**
  - PIP's voice is accepted: option B "talkbox robot", `review` approved in `cast.json` and `profiles.json`. His clips stay candidate.
  - Values shown but not said: fine.
  - The two outcome lines without their middle sentence: later.
  - PIP talks when his card is folded to the chip: it already did; now under test.
  - "That was the basics. The rest is in the JOURNAL lessons." is his: told as his and voiced (`pipnews.tutorial-replay-done`); the words are unchanged.
  - About 5 MB more voice: OK.
  - Rules are in DECISIONS.
- **"Hull."**
  - Owner: yes, make him say it more clearly.
  - A speaker can now carry their own pronunciations, for their words only (`pronounce` on a `cast.json` speaker, `speakerPronounce` in `tools/voice/cast.ts`, used by `lines.ts` and `pip-lines.ts`).
  - 35 phoneme candidates for PIP's "hull" were rendered through the unchanged pipeline and checked with Whisper base.en: crisp, long, open and central vowels, clear and palatal l, aspiration, a stronger onset, glides, stress, a small pause.
  - None made Whisper hear "hull" in any of his 90 hull-low barks ("Hull 1 percent, and I live here." is heard as "Whole", "Hole", "Hold", "Hall" or "Hell").
  - On all 108 clips the best, a small pause (`hˈʌl,`), moves "hull" from 6 to 8 of 109 and mean WER from 24.3% to 21.8%.
  - A bare "Hull" opening a line fails even without his effects: Kokoro raw gave "Hole 1%"; eSpeak dropped the word.
  - So nothing was applied, and no existing clip changed.
  - Ear test (current, small pause, long vowel; five clips) for the owner: `docs/testing/evidence/m6-voice-pip-02/listening/`.
- **Other speakers.** 44 non-PIP clips say "hull" (Mara 15, Ivo 10, Brrk 4, Vess 3, eight others 1–2). Whisper hears it in 21 of 47 uses (humans 11/32, aliens 10/15). The same mechanism could give them their own reading; owner decision. None were changed.

### Verified
- `render.ts --list-stale` listed only `pipnews.tutorial-replay-done` before the render, nothing after.
- Every file under `audio/voice/` against 4bdb869: 1,229 of 1,233 byte-identical. Changed: PIP's recipes (one line added), the index (one PIP entry added, none changed), and the two review notes. Added: the one clip (23 KB). Evidence: `docs/testing/evidence/m6-voice-pip-02/changed-clips.txt`.
- Whisper: the new clip WER 0%. Every "hull" trial (rounds 1–5, before and candidates per clip) and the other speakers' clips are in `asr.json`. Trial renders were restored; unchanged recipes re-render byte-identical.
- Unit tests:
  - `pip-voice.test.ts`: a card folded to the chip is voiced like a docked card (said at once, not repeated on open or close, "Why?" plays its detail, stopped over a conversation; `Coach.spoken` never reads the fold); the replay line is told as PIP's with unchanged words, found by them, and has a rendered, recorded, shipped clip.
  - `voice-cast.test.ts`: a speaker's own pronunciations apply only to their own words; PIP's voice is approved.
- `npm run check` (96 files, 1,273 tests) and `npm run build` exit 0; the new clip is in `dist/assets/audio/voice/`.
- `node tools/qa/pip-voice-check.ts` (production build, headless Chromium 1280×720): all rows ok, no console errors (`docs/testing/evidence/m6-voice-pip-02/headless.json`; the M6-VOICE-PIP-01 screenshots were left as they were).

### Not verified
- Nobody has listened to the new clip, the trials or the ear-test set. Whisper base.en stands in for a listener and may be harsher on a line-opening "Hull" than a person.
- Not on a device. The replay clip and the chip's voice are checked by unit tests, not in a browser. `qa:capture` not run.
- "Hull" is not fixed. Owner choice is in NEXT.

## 2026-12-05 — the owner's answers on hardpoints: counts in the text, half the spot fees back (M6-HARDPOINTS-03, P9 ships)

The owner's answers to M6-HARDPOINTS-01/02: "with fists" meant fees (confirmed); fix the ship descriptions and re-record Mara's line (yes); selling an upgraded ship gives back half the extra-spot fees; custom ship building "Not yet. Later. Maybe. Eventually." (parked). Branch `m6-hardpoints-03`. **Save schema 29.** **Built, candidate: the words and Mara's clip wait for the owner.** Rules in DECISIONS; evidence `docs/testing/evidence/m6-hardpoints-03/` (`notes.txt`).

- **Hull text.** Every gun, turret and cutter count checked against `content/hulls.json` and fixed with the voice and jokes kept (`narrative/passes/2026-12-05-hardpoint-counts.md`): Jackal "Tough, two gun mounts to starboard, two cutting lasers at the port bow, room for cargo." (was "three weapon mounts … no mining gear"); Wasp three → five gun mounts; Dredger three → two cutters; Titan Five → Four excavation tools; Lantern "a light mining tool" → "two light mining tools"; Leviathan "eight turrets" → "eight gun mounts". Found in the sweep: the Gnat hull "a welded-on gun" → "three welded-on guns"; the Crownbreaker (a Leviathan) "its eight turrets kept" → "its eight gun mounts kept".
- **Mara.** `mara-prize.report`: "Ragline hull, three gun mounts" → "two gun mounts", re-rendered in her cast voice through the same chain. No other voiced line states a count.
- **Resale.** Each ship keeps what was actually paid for each opened spot (`spotFees`, standing included); selling it adds half their sum to the broker's bare-hull price (`saleOffer`; `resalePermille` 500 in `content/shipyard.json`). The Hangar shows "Includes half the yard fee for 1 extra spot (850 Cr)" beside Sell, and Sell's price includes it. Jackal at Dock Nine: 3,500 bare, 4,350 with one spot opened at 1,700 (850 more).
- **Save schema 29.** `spotFees` on the flown ship and each hangar ship. v28 saves: each opened spot is credited the list fee with no standing, in the hull's order.
- **PIP's extra-spots lesson** unchanged: resale is said where the price is, the detail is at 27 of 30 words, and the lesson is voiced.
- **Ship builder** paper marked parked by the owner (`docs/design/ship-builder.md`).

### Verified
- `tests/integration/spot-resale.test.ts` (11 tests): v28 fixture `save-v28-jackal-one-spot-kestrel-two-spots-dock-nine.json` (written by the 4bdb869 build with the real OpenExtraSpot) migrates to Jackal `{extra-1: 1700}`, Kestrel `{extra-1: 500, extra-2: 750}`, Needle `{}` and round-trips; forged fee records refused; fees recorded on flown and hangar ships at escalating prices (1,700 then 2,500) and with standing (2,375 at trusted), carried by SwitchShip; refund rounding and the content share; the Jackal's 850 in the command, the Hangar view and the `ShipSold` event; two spots with standing (2,037); a migrated Kestrel (625); no line for a ship without spots; opening then selling always loses half the fee.
- `tests/unit/hull-description-counts.test.ts` (3 tests): every count a hull description states (guns, gun mounts, batteries, turrets, cutters, cutting lasers, mining and excavation tools, utility mounts, "no mining gear", "to port/starboard") matches the slots; the old stale texts are read and fail; Mara's report matches the Jackal.
- Voice: `render.ts --list-stale` listed only `mara-prize.report`; of 1,233 files under `audio/voice/`, 3 changed (the clip, its `clean/index.json` entry, its recipe) and 1,230 are byte-identical (`changed-clips.txt`); no PIP entry touched. Whisper base.en WER 10.3%, the same as the old clip, "two gun mounts" heard exactly (`asr.json`).
- `node tools/qa/spot-resale-capture.ts` on the production build, phone 844×390 DPR 2 and PC 1280×720: the refund line and "Sell · +4,350" on the parked Jackal, Sell and Confirm by taps, credits +4,350 (3,500 + 850); no console errors.
- Economy, `node tools/balance/run.ts 20 90` before (4bdb869) and after (`economy-{before,after}.md`): credits identical in all 80 runs (no scripted pilot sells a ship with an opened spot); the 9 hunter runs that open the Kestrel's 500 Cr spot gain +250 net worth from then on; every median unchanged; the hunter's 90th-percentile credits/hour 1,446 → 1,696.
- `npm run art:compile`, `npm run check` (98 files, 1,285 tests) and `npm run build` exit 0. (A first `check` timed out two slow tests while two balance runs held the CPU; rerun alone, all passed.)

### Not verified
- Not played by a person or on a device; `qa:capture` not run (brief). Nobody has listened to Mara's new clip.
- The changed hull descriptions were not captured in the game; only the resale line was. On the phone it wraps before "Cr)"; on PC it sits in the right column, away from Sell.
- No scripted pilot sells an upgraded ship, so the refund's effect on real play is not measured; 20 seeds.
- Saves migrated from v28 credit the list fee, which can differ by a few percent from what standing made the player pay.

## 2026-12-05 — the key stats always on screen; the header's small print folds for PIP (M6-UI-MOBILE-03, P2 HUD/UI clarity)

The owner's answers to M6-UI-MOBILE-02: "They just need to be appropriate. Let's make sure we keep that in mind" (the Workshop stats below the fold on the 844×390 phone), and yes to shortening the colony header while PIP talks. Branch `m6-ui-mobile-03`. **Built, candidate.** No words, saves, game state or economy changed; the UI only reads and writes only through the existing commands. Rules in DECISIONS, including the new standing rule: the key stats are always appropriately visible.

- **Stats strip** (`statsStrip` and `workshopPage` in `src/ui/station.ts`, `.ws-strip` and `.stats6.strip` in `src/ui/menus.css`). With the list beside the ship (every screen 700 px wide and up, phones, tablets and PCs, any text size) the six stats are a strip of chips across the top of the list and the detail, three to a row in two rows (44 px tall on an 844×390 phone, 48 on 1280×720), each the existing label and value on one line. The ship keeps its column (46% of the width; half at the Largest text size on phones) and its drawn size on every view: columns and ship sizes are identical before and after in every capture. The padlock note and Advanced stay where M6-UI-MOBILE-02 put them. Single panes (narrower than 700 px) keep the stats below the ship.
- **The module's effect on the chips.** With a module chosen: "Cargo 50→70", "Speed 100%→95%", "Power 24/72→42/72" (old value, arrow, new value; the new one teal when more, red when less, power neither). From the selector (`ModuleOffer.basic` via `basicStatsAfter` in `src/application/selectors.ts`: the same dry-run ShipStats as the delta, the hull cut to a lower maximum as the Install command does). Beside the strip the detail lists only the changes the chips do not show (`ModuleOffer.deltaRest`: armour, mining, scan, sustained damage, cooling) in the same words, so the name and Buy & fit keep their room.
- **The header's small print folds for PIP's strip** (`placeOnStrip`, `fitStrip`, `unfoldHeads` in `src/ui/coach.ts`, placement only; `.fr-head.pip-strip` in `src/ui/menus.css`). When the card does not fit in a header's strip and the header shows small print, the small print folds away and the strip is tried again; it comes back when the card leaves the strip or goes. Title and chips stay. Generic: any sheet header with a sub line (the colony's "Dock Nine · Claim 1 of 1 · licence 1/1", the hub pages' "Paused").
- **Grid areas.** The Workshop's columns are placed by area so the mirrored layout and the Largest text size swap areas. Mirrored at the Largest text size on phones is now two columns like the unmirrored one (before: one stacked column, the ship under the list).
- **QA** (`tools/qa/mobile-layout-capture.ts`, default ticket now `m6-ui-mobile-03`): new LAYOUT check that all six stats, the detail's name and its button are wholly on screen without scrolling (inside the window and their scrolling column, not under PIP's card or chip); which stats the chosen module changes; the header's small print (shown or folded) and, after Got it, that it is back. The strip is not counted as a column.

| View (Workshop) | Stats wholly on screen, Kestrel before → after | Jackal before → after |
|---|---|---|
| 844×390, DPR 3 | 0 of 6 (0%, detail column below the fold) → 6 of 6 (100%) | 0 of 6 (25%) → 6 of 6 |
| 932×430, DPR 3 | 3 of 6 (87%) → 6 of 6 | 6 of 6 → 6 of 6 |
| 844 / 932 Largest, DPR 2 | 0 of 6 (0%, below six offers in the list) → 6 of 6 | 6 of 6 → 6 of 6 |
| 1280×720 (normal / Largest) | 3 of 6 (72%) / 0 of 6 (24%) → 6 of 6 | 3 (72%) / 0 (24%) → 6 of 6 |
| 1920×1080 (normal / Largest) | 6 of 6 → 6 of 6 | 6 of 6 → 6 of 6 |

The module's name and Buy & fit stay wholly on screen wherever the detail shows (844 and 932 phones, 1280, 1920). Ship drawn, unchanged on every view: Kestrel 200×240 (844), 240×288 (932), 360×432 (1280), 480×576 (1920); Jackal 208×230, 256×283, 384×424, 576×636.

Where PIP's card lands on the colony screens (recipe picker and Build tab): on phones, before in free space over the sheet (844: 320×68 by the recipes, 520×68 over the Build detail), after in the header strip between "Home rock" and the power, storage and credits chips (844: 387×55 at 129,8; 932: 475×44), with the small print folded; on PC in the strip as before, the small print still showing (it fits there).

### Verified
- `node tools/qa/mobile-layout-capture.ts before|after` (`QA_TICKET=m6-ui-mobile-03 QA_SCENES=market-sell,workshop-kestrel,workshop-jackal,workshop-kestrel-largest,workshop-jackal-largest,colony-recipe,colony-build QA_PHONE_DPR=2`; `before` with `QA_DIST` on a clean build of 4bdb869 in a temporary worktree, removed afterwards), headless Chromium at 844×390 and 932×430 (touch; DPR 3 for the Workshop Kestrel and Jackal pair, DPR 2 otherwise), 1280×720 and 1920×1080, the new tool on both builds. Problems: **before 9** (all key stats not wholly on screen: 844 Kestrel and Jackal, 932 Kestrel, 844 and 932 Kestrel at Largest, 1280 Kestrel and Jackal normal and Largest), **after 0**; on the four phone colony captures the small print folded with the card in the strip and came back after Got it; no console errors. Every after image looked at.
- An ad-hoc check (not evidence) on the after build: 844×390 mirrored, 844 Largest mirrored, 1280 mirrored: all six stats on screen, areas in mirror order; 844 Largest with the detail open (an offer tapped): stats 6 of 6, name on screen.
- `tests/integration/workshop-strip.test.ts` (2 tests): every unblocked offer at Dock Nine, at full and at damaged hull, previews exactly the six stats the real BuyModule and Install commands then give, with the right old values and no trend on power; `deltaRest` is the delta without the six; a lower hull maximum cuts the hull shown.
- `npm run check` (97 files, 1,273 tests) and `npm run build` exit 0. A first `check` run timed out one chapter 5 simulation test at 30 s on the shared machine (load average 7–9); that file passed alone and the full rerun passed.

### Not verified
- Not on a device or by a person; headless emulation only. `qa:capture` not run (brief); its `#ship-stats` text check ("Cargo 70") still matches the strip's words by reading.
- At the Largest text size on an 844 phone with the detail open (one pane), Buy & fit is a few pixels below the fold, as it was before (further off before; the stats were not shown there at all before).
- Single pane (narrower than 700 px): stats below the ship, unchanged and below the fold there.
- Not captured as evidence: the mirrored layout, 1600×900, other sheets with small print (the hub's "Paused" pages) folding for the strip, "Why?" opened on a strip card, a fit whose hull or damage changes on the chips (covered by the test only).
- Evidence PNGs other than the DPR 3 Workshop pair are reduced to 256 colours (no dithering); the set is 17 MB.

## 2026-12-05 — PIP voiced everywhere (M6-VOICE-PIP-01, P4 dialogue)

The owner: "That access strip on the top is much better. Especially if we include voice for those lines. Basically anything he says, it would be good." Merged (cc1f8ca). **Built, candidate audio (nobody has listened).** No words, game state or saves changed; rules in DECISIONS.

- **What.** Every line PIP says outside a conversation now has a clip in his cast voice (option B "talkbox robot", intercom preset), 207 in all: onboarding steps 17 (cards, docked line, "Why?"; "left" and "right" versions), lessons 60 (30 cards and 30 "Why?"), combat barks 113 (the 17 lines with no reading, plus the three hull-low lines for every reading 1-30% and the restart countdown for 1-6 s), news 11 (beacon-net edge warning and recalls, random encounters' announce and outcome), story end and boot sequence 6. Listed by `pipLines` (`src/application/pip-voice.ts`), recipes `audio/voice/pip/lines.json` (`node tools/voice/pip-lines.ts`), rendered by `node tools/voice/render.ts --stale` with the same Kokoro toolchain, chain, speech rules and `…` pauses as his dialogue; nothing installed, downloaded or paid for.
- **Lines with a value.** No speech engine ships. Few possible readings: one clip per reading. A value that can be anything (credits, a cargo list, the pilot's name; four lines): that sentence is shown but not said.
- **Playback** (`stepPipVoice`, pure): on the voice channel, so Voice volume and the Voices setting apply; one PIP line at a time (cards, "Why?" and news cut in; a bark only into silence); never over a conversation or a boss telegraph (a card line waits, barks and news are dropped, only his own clip is ever stopped); a new card stops the old clip, a dismissed card stops its clip after 300 ms, "Why?" plays the detail clip and "Less" stops it, a card line at most once a minute; a card waits for the first touch. Clips are found by the words on screen, so no content file changed. `src/ui/coach.ts` gained one read-only getter (`spoken`).
- **Size.** 5,445,360 bytes (5.2 MiB, 14.8 min) added to the build; the 96 reading clips are 1.79 MB of it.

### Verified
- `render.ts --list-stale` listed exactly the 207 PIP ids before (no dialogue) and none after. Every file under `audio/voice/` against e44d141: 1,024 of 1,025 byte-identical; `clean/index.json` gained 207 PIP entries, no existing entry changed (`docs/testing/evidence/m6-voice-pip-01/changed-clips.txt`).
- Whisper base.en on all 207 (`asr.json`): median WER 14.3% (cards 6.7-7.7%, news 5.6%, boot 5.5%, barks 20.0%); worst `pipbark.hull-low-1-1` 71% ("Hull" heard as "whole"), `pipbark.kill-1` 67% ("fewer" as "for your"), `pipbark.shields-down-1` 60%.
- `tests/unit/pip-voice.test.ts` (17 tests): the playback rules (12), and every static PIP line has a clip that is rendered, current, recorded in the batch provenance, shipped and 0.8-30 s long; the recipe file is current; spoken words are the shown words; every card, bark (every reading), news line and partial line is found by its words.
- `node tools/qa/pip-voice-check.ts` on the production build, headless Chromium 1280×720: at the Dock Nine Market step no voice before the first gesture, then `pipcard.step-sell` within 81 ms of a key press, "Why?" its detail clip, "Less" silence, selling brings the next card in the top strip with `pipcard.step-fit`; no console errors (`headless.json`, `headless/`).
- `npm run check` (96 files, 1,271 tests) and `npm run build` exit 0; all 207 clips in `dist/assets/audio/voice/`.

### Not verified
- Nobody has listened; candidate audio. Not on a device or by a person; headless Chromium has no speaker.
- In a browser: only one card, its "Why?"/"Less" and the next card. Barks, news, the boot sequence, the conversation and telegraph rules, the Voices setting and the chip on a phone are covered by unit tests of the rules only. `qa:capture` not run (brief).
- Not voiced: the player's own boot words, the game's own toasts, and "That was the basics. The rest is in the JOURNAL lessons." (no speaker; owner question).

## 2026-12-05 — the header strip, stats beside the ship, the Ship page figure (M6-UI-MOBILE-02, P2 HUD/UI clarity)

The owner's answers to M6-UI-MOBILE-01: "That access strip on the top is much better"; "Stats go to the right hand column"; PC proportions stay; "Yes" to the Workshop's ship on the hub's Ship page. Merged into `claude/optimistic-newton-c2ems9`. **Built, candidate.** No words, saves or game state changed; the UI only reads, and writes only through the existing commands. Rules in DECISIONS.

- **PIP's card on a sheet: the header strip first** (`placeOnStrip` in `src/ui/coach.ts`). The gap in the header between the title (and its tabs) and the chips, the header's own height, at least 240 px (at the type's scale): the card goes there at the gap's width (up to 760 px), as near its target's x as the gap allows, first in its usual docked look, then with the speaker and buttons in a column at its right so the line takes one or two lines (`.coach-card.docked.strip`, the middle 28 px of PIP's crop). It must cover nothing blocked (title, sub line, chips, the target and its 10 px margin). Otherwise the M6-UI-MOBILE-01 free-space search, then the chip, as before. Opening "Why?" makes the card taller than a header, so it moves to free space.
- **Workshop stats beside the ship on phones and tablets** (`src/ui/station.ts`). The stats, the padlock note and Advanced go to the column right of the ship: under the detail and its Buy & fit button; at the Largest text size (two columns, the detail replacing the list) under the list. The ship's column then holds only the ship (and a price or repair note when there is one). PC screens (1280×720 and up) and single-pane screens keep them below the ship.
- **Hub Ship page:** the Workshop's `shipCallout` figure (sockets beside the hull with leader lines, whole device-pixel scale) in a column of about 53% (`.split-fig`), read-only as before (a tap shows what is fitted); the old `shipFigure` and `spreadSockets` are gone.
- **Leftovers from 01:** a list's sub line wraps between words, up to three lines (no ellipsis cutting a word; job rows and expedition lines still unclamped). A coach highlight is cut to its sheet's screen, and its pulse rings inward there (the colony Overview tab reached onto the bezel). The highlight no longer scrolls a target that is already wholly in view (a taller Workshop detail was scrolled to centre Buy & fit, hiding the module's name).

| View | Workshop Kestrel drawn, before → after | Jackal | Stats in view beside the whole ship (Kestrel / Jackal), before → after |
|---|---|---|---|
| 844×390, DPR 3 | 200×240 (15) → same | 208×230 (13) → same | 0 / 0% (below the ship) → 0 / 25% (detail column, scrolls on its own; the ship stays) |
| 932×430, DPR 3 | 227×272 (17) → 240×288 (18) | 240×265 (15) → 256×283 (16) | 0 / 0% → 87 / 100% |
| 844 / 932 Largest, DPR 2 | 200×240 (10) / 220×264 (11) → same | 192×212 (8) → 216×239 (9) / 240×265 (10) → same | 0% → Kestrel 0% (six offers fill the list), Jackal 100% |
| 1280×720, 1920×1080 | unchanged (360×432, 480×576) | unchanged (384×424, 576×636) | unchanged (below the ship; 72% / 100%) |

Workshop columns unchanged (ship 46%). Hub Ship page, ship / detail columns and the Jackal drawn, before → after: 844 300/470 px, 144×159 → 412/358, 240×265 (DPR 2; 256×283 at DPR 3); 932 300/558 → 459/399, 288×318; 1280 401/777, 192×212 → 630/548, 384×424; 1920 610/1184, 192×212 → 960/834, 576×636. Its sockets: before 34–35 px apart, 4 over the hull; after ≥46 px apart (66 at 1920), ≥44 px (64), none over the hull.

Where PIP's card landed (after): the header strip on the Market, both Workshops and both Workshops at Largest, on all four views (before: Market and the phone Kestrel in the header by chance, the Kestrel at Largest folded to the chip on phones, the rest in free space); the colony recipe picker and Build tab on PC in the strip, **on phones still in free space**: the colony header's gap (after "Home rock · Dock Nine · Claim 1 of 1 · licence 1/1" and before the power, storage and credits chips) is about 160–180 px, under the 240 px minimum.

### Verified
- `node tools/qa/mobile-layout-capture.ts before|after` (`QA_SCENES=market-sell,workshop-kestrel,workshop-jackal,workshop-kestrel-largest,workshop-jackal-largest,colony-recipe,colony-build,hub-ship QA_PHONE_DPR=2`; `before` with `QA_DIST` on a clean build of e44d141 in a temporary worktree, removed afterwards), headless Chromium at 844×390 and 932×430 (touch; DPR 3 for the Workshop Kestrel and Jackal pair, DPR 2 otherwise), 1280×720 and 1920×1080. Problems found: **before 33** (29 sub lines cut short, 4 highlights past the sheet's screen), **after 0**; no console errors. New checks: where the card docked, a card covering the header's title, sub line or chips, sub lines cut short, a highlight past the sheet's screen, the stats' column and share on screen, the Ship page's columns, hull and sockets; text under the card is now clipped to its scrolling column first, as `qa:capture` does. Every after image looked at.
- `npm run check` (95 files, 1254 tests) and `npm run build` exit 0.

### Not verified
- Not on a device or by a person; headless emulation only. `qa:capture` not run (needs the owner's approval); its coach checks are unchanged and treat a strip card as a docked card (`data-place="sheet"`), so it checks the strip by the same content rule.
- The stats' place is chosen when the Workshop is drawn; resizing a window across 1280×720 (or turning a tablet) moves them at the next redraw, not at once.
- Not captured: the mirrored (left-handed) layout, 1600×900, other sheets' strips (Hangar, Jobs, People, hub pages, the colony's other tabs on phones), "Why?" opened on a strip card.
- Evidence PNGs other than the DPR 3 Workshop pair are reduced to 256 colours (no dithering) to keep the set at 17 MB.

## 2026-12-05 — room on phones: the ship and PIP's card (M6-UI-MOBILE-01, P2 HUD/UI clarity)

From the owner's phone screenshots (`docs/testing/evidence/m6-ui-mobile-01/owner/`): on a landscape phone the sheets shrank to make room for PIP's card, the Workshop ship was small with sockets over the hull, and names broke mid-word. Merged into `claude/optimistic-newton-c2ems9` (merge 2efdbda). **Built, candidate.** No words, saves or game state changed; the UI only reads. Rules in DECISIONS.

- **PIP's card on a sheet.** The sheet keeps the full screen. The card docks in the sheet's own free space (`placeOnSheet` in `src/ui/coach.ts`): a 6 px grid over the frame's screen area, with every name, price, button, picture, stat box and the tab bar blocked, and the target kept 10 px clear. The widest card that fits nearest its target wins (four widths, a slim docked look with a 32 px face crop). With no room it folds to a 44 px PIP chip in a clear corner; tapping the chip (or Why?) opens the card where it covers least, never on the chip.
- **PIP's card in flight.** It keeps clear of its target, the line from the player's ship to it, the ship itself, the HUD bars, minimap, pause and action buttons, and prefers the side away from the target.
- **Workshop.** Ship column about 46% of the sheet (list 24–26%, detail 28–30%) on phones and PCs; mirrored layouts reversed. The hull is drawn by `shipCallout` (`src/ui/hub.ts`) at a whole number of device pixels per sprite pixel (DPR-aware, `drawSpriteScaled` in `src/ui/icons.ts`), with the sockets in lanes beside it and leader lines to their anchors; each socket ≥44 CSS px (64 on large PC windows). The hub's Ship page keeps the old figure.
- **Names.** List names wrap only between words (up to three lines), the button keeps its size first and the sub line takes the ellipsis; job rows' buttons shrink before their names.
- **QA.** `tools/qa/mobile-layout-capture.ts` (new, focused). `tools/qa/capture.ts`'s coach check now says the card may sit on a sheet but not on its tab bar (the old "covers the open panel" rule was the layout this ticket replaces). The lead added a content rule so the check is not weaker: a card docked on a sheet covers no button, row, price chip or ship picture (rows scrolled out of view excluded). Its other coach checks are unchanged.

| View | Workshop columns ship / list / detail, before → after (CSS px) | Kestrel drawn, before → after | Jackal drawn, before → after |
|---|---|---|---|
| 844×390, DPR 3 | 170 / 190 / 188 → 383 / 216 / 233 (46 / 26 / 28%) | 120×144 → 200×240 (15 device px per sprite px) | 96×106 → 208×230 (13) |
| 932×430, DPR 3 | 170 / 190 / 276 → 423 / 239 / 258 | 120×144 → 227×272 (17) | 96×106 → 240×265 (15) |
| 1280×720, DPR 1 | 170 / 190 / 561 → 572 / 299 / 373 (46 / 24 / 30%) | 160×192 → 360×432 (9) | 192×212 → 384×424 (8) |
| 1920×1080, DPR 1 | 170 / 190 / 1123 → 867 / 452 / 565 | 160×192 → 480×576 (12) | 192×212 → 576×636 (12) |

Sockets: before, closest centres 34–35 px and 3–9 drawn over the hull; after, closest 46 px (66 on 1920), smallest 44 (64), none over the hull. At the Largest text size the phone Workshop shows two columns, as before.

### Verified
- `node tools/qa/mobile-layout-capture.ts before|after` on the production build, headless Chromium, 844×390 and 932×430 (touch, DPR 3), 1280×720 and 1920×1080: Market (sell step, also at Largest text), Workshop (Kestrel; Jackal with PIP's extra-spots lesson, also at Largest; a forced chip, tapped open and shut), colony recipe picker, Build, Drones and Storage, Hangar, Jobs, People, flight with the caller on screen and off screen (edge arrow). After: 0 problems (card or chip on its target, the tab bar, a name, price or button, the ship or the line to the target, the HUD; names clipped, clamped or split), no console errors. Before (base 7def8a5): 24 problems, all names clamped or split mid-word. Every after image looked at.
- `npm run check` (95 files, 1254 tests) and `npm run build` exit 0; again by the lead on the merged branch, with `npm run art:compile` exit 0.

### Not verified
- Not on a device or by a person; headless browser emulation only. `qa:capture` not run (brief), so its changed coach check has only been type-checked.
- Not captured: the mirrored (left-handed) layout, 1600×900, the colony Yard tab (disabled without a yard), Expedition.
- Left as they were: a list sub line's ellipsis can cut mid-word ("hot work i…"; names are whole); on phones the Workshop stats sit below the ship (scroll); the coach highlight on the colony Overview tab reaches past the sheet's edge (it did before). All three addressed in M6-UI-MOBILE-02.

## 2026-12-05 — extra spots bought at a shipyard (M6-HARDPOINTS-02, P9 ships)

The owner: extra hardpoints are bought at a shipyard for a fee. Branch `m6-hardpoints-02`. **Save schema 28.** **Built, candidate: the fee rule, the words (unvoiced) and the cutter rule wait for the owner.** Rules in DECISIONS.

- **Fee.** max(class floor, 12% of list) × 1.5 per spot already opened on that ship, to the nearest 50 Cr; floors S 500, M 1,500, H 4,000, C 10,000 (`content/shipyard.json` `extraSpots`). Jackal 1,700 then 2,500; Kestrel 500 then 750. Standing applies, as for other yard services.
- **Where and how.** The Workshop at any station that sells hulls (all but Crossing Customs). Locked spots are padlock sockets at their anchors; tapping one shows the place, what it takes and the fee; Open asks "Pay … Cr?" first. The `OpenExtraSpot` command validates everything (stale fit or quote, credits, a hangar ship parked elsewhere, on a job or in a yard). Close sockets on the ship picture are now spread apart so each can be tapped (the Jackal's two spots overlapped).
- **Permanent, per ship.** `openedSpots` on the flown ship and each hangar ship; SwitchShip carries it. Resale unchanged (the fee is not refunded).
- **What fits.** A gun of the spot's size and mount; point defence on any spot; a cutting laser on a fixed spot only, and no extra spot is fixed today. Power applies.
- **Flight.** A fitted spot draws its weapon kit at its `extra-N` anchor and fires from it.
- **Words.** Padlock note, spot card, Open/confirm, refusals, toast and one PIP lesson (`narrative/passes/2026-12-05-extra-spots.md`), candidate and unvoiced.
- **Balance tools.** Boss-window tests and `tools/balance/ttk.ts` open the spot with the real command; the balance hunter opens the Kestrel's first spot for its spare autocannon; `tools/balance/run.ts` reports when each pilot can first afford a spot per hull.

### Verified
- `tests/unit/extra-spot-price.test.ts` (9 tests): the content numbers, the Jackal and Kestrel examples, floors, list price 0, rounding, bad counts, which stations are yards, `slotTakes`, spot order.
- `tests/integration/extra-spots.test.ts` (13 tests): the v27 fixture's migration and round trip, forged saves refused, opening and the second price, every refusal, replay, a hangar ship carried through SwitchShip, standing, a gun in a spot (mount, arcs, power, size), simulation damage from the spot alone, point defence and the cutter rule, the Workshop view, the lesson.
- The Crownbreaker, Comet Maw and Glassmother window tests open the spot through `OpenExtraSpot`; no bound changed.
- `node tools/balance/ttk.ts` before and after: every number identical (`docs/testing/evidence/m6-hardpoints-02/ttk-{before,after}.md`); the "+spot" rows are now bought spots.
- Economy, 20 seeds × 90 min (`economy-{before,after}.md`): miner, contractor and colonist identical. The hunter opens a spot in 9 of 20 runs (median minute 5.2); skirmisher kills 29 → 39 and their time to kill 24.5 → 10.3 s; runner kills 8 → 22; its median net worth is unchanged. Every pilot can pay for the Kestrel's first spot from the start; the miner can pay for the Mole's first at 14.6 min and the Dredger's at 38.1.
- `node tools/qa/extra-spots-capture.ts` on the production build, phone 844×390 DPR 2 and PC 1280×720: padlocks with prices, the fee card, the confirm, opened, fitted (all by taps), the disabled Open with "Needs 1,700 Cr", PIP's lesson card, and the Jackal in flight firing from the turret on `extra-1` at a raider off the port bow, where its built-in starboard guns cannot bear (checked in the simulation: without the spot gun the raider is untouched over the same 80 ticks; in the browser its shield falls from 40,000 to 472 in under 3 s), and off the starboard bow with all three guns. PIP's lesson card and its "Why?". Contact sheets per view; no console errors.
- `npm run check` and `npm run build` exit 0 (see the ticket hand-off for counts).

### Not verified
- Not seen on a device or by a person; `qa:capture` not run. The toast was not captured.
- No scripted agent flies the Jackal or plays the campaign, so "when can a chapter 4 pilot afford one" is not measured; the miner earns about 31,000 Cr an hour, so 1,700 is a few minutes of mining.
- The cutting-laser rule applies to no real spot (none is fixed).
- The economy run is 20 seeds, not the 100 of the committed report.

## 2026-12-05 — the owner's hardpoints (M6-HARDPOINTS-01, P9 ships)

The owner marked guns, extra spots and mining emitters on all 31 hulls (Hardpoint Grid, `docs/design/hardpoints/owner-marks-2026-12-05.json`). They then explained the intent: symmetry where the ship is symmetric, and guns on top of the ship that fire in any direction. Branch `m6-hardpoints-01`. **Save schema 27.** **Built, candidate: placements, mount kinds, the Maw retune and the extra spots wait for the owner.** The rules and numbers are in DECISIONS.

- **Hardpoints from the marks.** `node tools/art/hardpoint-plan.ts` reads the taps and applies the notes' shifts. It mirrors pairs exactly about each symmetric hull's axis, puts centre marks on the axis, and keeps the five asymmetric hulls (Jackal, Sifter, Gnat, Chimera, Shade) as placed. It moves points onto solid hull, then picks the mount: a gun on top is a **turret** (now 360°); an edge gun is **port**, **starboard** or **fixed** at the nose. The plan (`content/hardpoint-plan.json`, every move as a remark) is applied to `content/hulls.json` and to the hull recipes' anchors. Arcs are recast and art recompiled (no pixel hash changed).
- **Mining: one emitter per slot.** Each mining slot has its own emitter and cast arcs; each fitted laser draws its own head and beam. The mining rate rule is unchanged. Slot counts moved with the marks: Burro 1 → 2, Jackal 0 → 2, Dredger 3 → 2, Titan 5 → 4, Worldbreaker 6 → 4, Mothership 0 → 2, and others (table in `docs/testing/evidence/m6-hardpoints-01/mining-economy.md`). The Mule had no mining marks and keeps its one slot (owner question).
- **Extra spots, planned only.** 68 spots across the hulls, each `{id, mount, at, size}`, sized to the class's largest (S, M, L, L). The loader validates them and their arcs are cast. `withOpenedSpots` makes an opened spot an ordinary weapon slot. Nothing in the game opens one yet: buying them is M6-HARDPOINTS-02.
- **The Jackal has 2 guns** (both starboard) where it had 3, kept by the owner's decision ("We should be able to upgrade it. With fists.", read as fees). Boss-window tests fly the intended chapter 4–6 pilot: a Jackal with one bought spot holding the old third gun.
- **Save schema 27.** A v26 save's module fitted to a slot its hull lost (Jackal weapon-3, Chimera weapons 3–6, Worldbreaker weapons 3–4 and lasers 5–6…) is unfitted and kept, on the flown ship and in the hangar.
- **Comet Maw hull 8,800 → 13,000.** With the owner's placement the intended fit's fight fell from 5.9 to 3.7 min: the railgun now bears 94% of the time, against 55%. The retune brings it back to 6.1 (window 5–8 unchanged).

### Verified
- `tests/unit/hardpoint-plan.test.ts` (10 tests). It covers note shifts, the mirror axis, solidity and snapping, mount kinds, and pairs, centres, spreads, shifts and asymmetric hulls on synthetic masks. It also holds the tracked plan, `content/hulls.json` and the recipes equal to a recompute, puts every mining emitter and extra spot on its hull and on its art anchors, and checks the spot sizes.
- `tests/integration/hardpoints-v27.test.ts` (7 tests). It covers the v26 fixture's migration (written by the dc08e61 build), its round trip, `fitOnHull`, a refused ghost fit, extra spots that cannot be fitted, `withOpenedSpots` (fit, power, firing), and loader refusals.
- Chapter and combat tests re-piloted (DECISIONS). No bound loosened. `assertInvariants` now also refuses a fitted slot the hull lacks.
- `npm run check` exit 0 (93 files, 1,232 tests; 17 new); `npm run build` exit 0 (the usual chunk-size warning). `node tools/art/hardpoint-plan.ts --check` passes; `art:compile -- --update-hashes` changed no hash.
- `node tools/balance/ttk.ts` before and after (`docs/testing/evidence/m6-hardpoints-01/ttk-{before,after}.md`). Every old Jackal fit is shown three ways (Jackal now, Jackal with a spot, Shade). Duels against every non-Jackal pilot are unchanged.
- Economy harness, 8 seeds × 90 min (`mining-economy.md`): the miner's and contractor's mining income falls 3% and 11%, because the Dredger has 2 cutters. They buy the same ships in the same order.
- Review sheets from the compiled art (`tools/qa/hardpoint-sheet.ts`, 4x): `contact-sheet-after.png` (31 hulls with the owner's taps), `before/contact-sheet-before.png`, `before-after-pairs.png` (8 hulls), and `extras-filled.png` (6 hulls, every spot filled, presentation only).
- Phone-size capture of the production build (`node tools/qa/hardpoint-capture.ts`, 844×390, DPR 2, `capture/`): the Hammerhead and Titan cutting with four beams from four emitters, the Hammerhead with two of four fitted, the Jackal's two starboard guns, and the Bastion's turret firing astern. Ore accrues, raider shields fall, no console errors.

### Not verified
- Not seen on a device or in motion by a person (headless stills only). `qa:capture` not run.
- The hull descriptions and Mara's voiced line still state the old counts. Corrections are proposed for the owner and not applied.
- The reading "fists" = fees is unconfirmed.
- The ch4 unarmoured Jackal AC+PL with the ION in a spot no longer beats the Maw (34 overheats). No test flies that fit.
- The bare 2-gun Jackal takes 8.46 min on the Crownbreaker with the test pilot. That is over its 3–8 window, so the window test flies the one-spot Jackal.
- The economy run is short (8 seeds) and never reaches the Titan or Worldbreaker.
- The evidence `report.md` could not be written as a file in this run; its content is in the ticket hand-off.

## 2026-12-05 — shields that look like shields (M6-SHIELD-01, playtest phase P1)

The owner: "…and also the way that shields look, because right now they don't look like much." Branch `m6-shield-01`. Render only: no domain rule, content or save schema change. **Built, candidate: the look waits for the owner.**

- **A bubble fitted to every shielded hull** (`src/render/shield-look.ts` pure helpers, `src/render/shield-fx.ts` the pooled drawer): a pixel ellipse round the sprite that turns with it, hard 1 px fills in palette ramp tones only. Ours (you and shielded allies) coolant teal honeycomb; theirs hazard red to coral in a pattern per maker (net, slits, arcs). Teal is now only ours: a boss's wall, hostile shield hits and the regroup ring moved off it.
- **Quiet at rest, loud at zero:** in a fight, a sparse dotted crescent on the star's side and a 2 px glint (nothing at zero, nothing out of a fight). A hit lights the pattern's cells round where it lands (bigger hits, bigger patch), shows the whole rim dotted for a moment and sends a ripple along it, stepped every 70 ms with one dither blend; bolts now stop on the bubble. Under 30% the rim breaks into segments, the weakest blinking; at zero it shatters into shards; from zero it knits back from the star's side. Armour without a shield glints and throws ochre sparks instead.
- **Limits and settings:** top-tone flashes at most one per 340 ms across all ships, no full-screen flash; patches, shards and sparks capped and pooled. Reduce motion: no ripple travel, steady patches, still shards, no blink. Screen effects off: short plain patches, no shards, no glint, no knitting sweep. Impacts and collapses add local sprite lights.

### Verified
- `tests/unit/shield-look.test.ts` (23 tests): palette tones equal `art/palette.json`, patterns distinct, bubble shape and segments, charge to look, blink rate and Reduce motion, impact sizes and stepping, ripple and settings, flash limit (≤3 a second), caps and rate limits, collapse pieces (none minimal, still under Reduce motion), knitting, pruning, plating colours, nothing drawn at zero or out of a fight.
- `npm run check` exit 0 (85 files, 1,153 tests; 23 new). An earlier run, made while the browser capture ran alongside, timed out two chapter integration tests at 5 s; both pass alone and in the full rerun; `npm run build` exit 0.
- Boards from the real atlas (`node tools/qa/shield-board.ts`: impacts, charge, wall, settings, 6x zoom) and in-game captures with `tools/qa/combat-clarity-capture.ts` (`QA_TICKET=m6-shield-01 QA_LABEL=after QA_ONLY='shield-*'`; new `shield-*` scenarios with timed strips round the ship or enemy): rest, ours hit, theirs hit, low, collapse (ours and theirs), recharge, plating, boss wall, Reduce motion, Screen effects off, at phone 844x390 and PC 1600x900, with the same scenarios on the base build in `before/` (`docs/testing/evidence/m6-shield-01/`). Scene update median 1.1–2.6 ms headless.

### Not verified
- Not seen on a real phone or in motion by a person (stills and strips only). The plating glance is small at 1x; a boss wall collapse and shielded allies were seen on the board only. `qa:capture` not run (as asked). The evidence `report.md` could not be written as a file in this run; its content is in the ticket hand-off. Owner questions: honeycomb for every player hull or per maker; rest look only in fights; crescent strength; per-maker hostile patterns; collapse loudness; bolts stopping on the bubble; the hostile bar's shield line is still teal.

## 2026-12-05 — misses, accuracy and the strafe boost (M6-COMBAT-04, playtest phase P1)

Built from the owner's answers of 2026-12-05 to the design note's seven questions (verbatim in DECISIONS). Branch `m6-combat-04-build` (the `m6-combat-04` branch holds the design note in another worktree). **Save schema 26.** **Built, candidate: numbers, words and the hull list wait for the owner.**

- **Every gun has an accuracy** (`src/domain/accuracy.ts`): autocannon 80%, pulse laser 88%, ion 85%, railgun 92%, lance 90%; hostiles 75%, bosses 80%; missile racks home and never roll. The target's evasion lowers it (its size, its own speed across the line of fire, the range, the gun's tracking), held between 25% and 95%. Rolls are deterministic and stateless, evened so misses do not come in runs. A hit carries the shot over the gun's reference accuracy, so DPS holds: hostiles against a ship holding course, yours against a hostile flying its attack circle (`playerReferencePermille` 140). Beams take the chance as a damage share. Continuous hostile guns now fire one rolled shot per beat (9 ticks), so each bolt drawn is a hit or a miss. The old tracking damage cut (`hitPermille`) is replaced by tracking in the evasion.
- **Misses drawn passing by** (`missLine`, `missLift` in `src/render/weapon-fx.ts`): left or right of the hull, over (lifted, with a shadow) or under (beneath the sprite), carried on past; a near-miss whoosh (`combat.near-miss`); no MISS text. Reduce motion stops the bolt just past.
- **STRAFE on some hulls** (Needle, Pipit, Shade, Wasp, Manta; `content/hulls.json` `strafe`): a sideways kick of 100-120 u/s across the nose without turning, cooldown 2.5 s (Manta 3 s). A button beside SCAN in fights, Shift on PC; the side follows the stick, else the drift, else alternates. Saved as `systems.strafe` (v25 saves migrate). The ship page and module cards show accuracy and tracking; the hangar says "Side thrusters (STRAFE)". Words: `narrative/passes/2026-12-05-strafe-and-accuracy.md` (candidate).

### Verified
- `tests/unit/accuracy.test.ts` (32 tests: content and loader refusals, evasion and chance, evened rolls, pass sides, per-gun hit rates against a raider within 1%, DPS held per beat, the miss drawing helpers) and `tests/integration/strafe.test.ts` (12 tests: the hull list, kick, cooldown, sides, refusals, replay, a strafe lowering a raider's hit rate, the button, the v25 fixture migration and round trip, a forged save refused). Fixed-damage gun tests now count landed and missed shot events; the Silent Vault sentry test repairs the ship first (a path-dependent hull from the run before; noted in the test). No test bound changed.
- `npm run check` exit 0 (86 files, 1,174 tests; was 83 and 1,122); `npm run build` exit 0.
- `node tools/balance/ttk.ts` (`docs/testing/evidence/m6-combat-04/ttk-{before,after}.md`): Breaker AC+ION 6.3 → 5.1 min, Crownbreaker 6.2 → 6.3, Maw ch5 6.5 → 5.9, Glassmother ch6 6.7 → 6.5; Kestrel AC against a skirmisher 12.0 s, −31% hull → 10.5 s, −25%. Hit rates measured in play: about 75-87% yours, 75-82% theirs. The asserted boss windows hold (Crownbreaker 7.35-7.77 min across seeds against 8, base 7.79).
- Captures (`QA_TICKET=m6-combat-04 QA_LABEL=after`, phone 844×390 and PC 1600×900): `docs/testing/evidence/m6-combat-04/after/`: misses at you, while crossing, your own misses, the button, the kick (velocity 0 → 107-108 u/s) and Reduce motion. The cluster probe found no overlap between brake, scan, STRAFE and FIRE on any still.

### Not verified
- On a device or by a person in motion; the whoosh by ear (no left/right panning); small bolts are easy to lose at phone scale; a beam miss has no graze flicker; no hit chance on the target card. One unasserted fit (Glassmother, ch4 AC+PL+ION armoured) went 8.8 → 13.6 min with a second retreat (a retreat cliff). `qa:capture` not run (as asked). The evidence `report.md` could not be written as a file in this run; its content is in the ticket hand-off. Masterplan §13.3 wording is proposed in DECISIONS, not applied.

## 2026-12-05 — cannon feel and wide gun arcs (M6-COMBAT-05, playtest phase P1)

The owner after M6-COMBAT-03: the shots are not deep enough, the ship does not seem to blast, and guns (and the mining laser) should swivel wherever they do not cross the ship. Branch `m6-combat-05`. No save schema change. **Built, candidate: arcs, sound and blast wait for the owner.**

- **Gun arcs from the hull.** `node tools/art/hull-arcs.ts` casts each gun hardpoint's and mining emitter's clear bearings from the compiled hull art into `content/hull-arcs.json` (checked by `validate:content`). A gun reaches its mount's base arcs plus every bearing inside its cap (fixed 180° forward, side mounts 300°, turrets 300° as before) its line of fire clears the hull. The Kestrel's fixed autocannon now swings from 46° to port round to dead abeam to starboard (was ±20°). Hostiles follow the same rule. Drawn guns turn the long way round rather than sweep across the hull; the arc-edge tick marks where the hull stops them.
- **The mining emitter swivels** toward its rock inside the arcs its beam clears the hull; a rock behind parks it and the beam leaves the hull's edge, no longer drawn across the ship. Presentation only: mining itself is unchanged.
- **Deep cannon shots.** A synthesised low end per weapon family under each of your shots (sub thump, body, crack; ≤ 300 ms, seeded, thinned in rapid fire). Low band 40–120 Hz up 9 dB (autocannon), 19 (pulse), 7 (ion), 10 (railgun), 12 (plasma); still well over a hostile shot.
- **Blast.** Muzzle flash cone, expanding ring and smoke, sparks and a casing for cannon rounds; heavier slugs; the hull shoves a pixel; heavy guns kick the view a pixel (off under Reduce motion and with Screen effects off).

### Verified
- New tests: `tests/unit/arc-set.test.ts` (4), `tests/integration/hull-arcs.test.ts` (4: the caster on synthetic hulls, caps and base arcs kept, the cutter, nine content refusals), `tests/unit/cannon-body.test.ts` (4), `tests/unit/muzzle-blast.test.ts` (5); updated `firing-arcs`, `combat-clarity`, `audio` and `hardpoints` tests to the new rule (same intent: abeam across the hull still holds). `npm run check` exit 0 (88 files, 1,148 tests); `npm run build` exit 0.
- Balance: `node tools/balance/ttk.ts` before and after are **identical** (every ordinary fight, boss and pacify row); the asserted boss windows pass.
- Audio measured offline (`tools/audio/cannon-report.ts`, `docs/testing/evidence/m6-combat-05/after/cannon-report.md`) and in the browser render (`after/audio.json`).
- Captures with `tools/qa/combat-clarity-capture.ts` (`QA_TICKET=m6-combat-05`, before from the base commit's build): phone 844×390 and PC 1600×900 stills and burst strips in `docs/testing/evidence/m6-combat-05/{before,after}/`. The evidence `report.md` could not be written as a file in this run; its content is in the ticket hand-off.

### Not verified
- Nobody has heard the low end on a phone speaker or seen the blast at play speed; levels by ear wait for the owner. The emitter's head is three pixels and hard to see at phone scale. The cast arcs of hulls other than the Kestrel and Jackal were checked only as data (`content/hull-arcs.json`), not in captures. `qa:capture` not run (as asked).

## 2026-12-04 — PIP's combat barks (M6-COMBAT-03c, playtest phase P1)

The owner, asked whether PIP should say short lines in fights: "Minor lines or phrases". Merged from branch `m6-combat-03c`. No save schema change. **Built, candidate, unvoiced: the words wait for the owner, then voicing.**

- **Seven moments, three lines each** (`src/application/combat-barks.ts`, pass `narrative/passes/2026-12-04-pip-combat-barks.md`): the fight starting (beside the "UNDER ATTACK" banner, never its words), shields at zero, hull at or under 30% (with the reading: "Hull 25%, and I live here."), a system knocked out (with its countdown), a hostile destroyed, the fight over, and guns firing with none able to bear for 4 s. One sentence, six words or fewer each.
- **Sparse by rule:** one at a time, 8 s of game time apart and after any other PIP line in flight; each moment once per engagement except kills; never in a conversation, docked, behind a screen, paused, during PIP's tutorial coaching or a boss's telegraph banner. Variants rotate deterministically. Presentation memory only (`src/app/main.ts`), never saved; not written to the message log.
- **On screen** (`src/ui/pip-bark.ts`): "PIP" and the line in a small card like his lesson cards in flight, 2.8 s, no taps, under the vitals, under his lesson card or under the minimap, whichever is clear of the outage row, the alert banner, the boss bar, the target chip, the buttons and the toast.

### Verified
- `tests/unit/combat-barks.test.ts` (16 tests): each moment's trigger and readings, priority, the 8 s gap (states said after it, events dropped), a PIP news line restarting the gap, once per engagement and kills repeating, rotation, quiet rules, a tick running backwards, the alert hand-off, and the lines' budget (six words, one sentence, no em dashes, unique ids).
- `npm run check` exit 0 (83 files, 1,122 tests); `npm run build` exit 0.
- Captures with `tools/qa/combat-clarity-capture.ts` (`QA_TICKET=m6-combat-03c QA_LABEL=barks QA_ONLY=start,hull,outage`; new scenario `hull`): the fight-start, hull-low and system-out barks at phone 844×390 and PC 1600×900, clear of the banner, the outage row and the big button, beside or under PIP's lesson card (`docs/testing/evidence/m6-combat-03c/barks/`).

### Not verified
- Nobody has read the lines in play; the gap and the moments' choice need a playtest. Shields-down, kill, fight-over and no-arc barks were not captured (unit tests only). Unvoiced by design. `qa:capture` not run (as asked). The evidence `report.md` could not be written as a file in this run; its content is in the ticket hand-off. Found, not fixed (predates this ticket): at 844×390 the "UNDER ATTACK" banner covers the outage row for its 2.6 s when both show (`phone-outage-2.png`).

## 2026-12-04 — the FIRE button (M6-COMBAT-03b, playtest phase P1)

The owner's answer to "should ATTACK open fire, or should guns fire on their own?": "Clicking on the target and then a big red glowing Fire Button". Branch `m6-combat-03b`. No save schema change; no domain rule changed. **Built, candidate: the look and the word wait for the owner.**

- **ATTACK is now FIRE** wherever the player sees it: the big button, its label and accessible name, the info panel ("FIRE: In range"), the raider toast ("Tap FIRE, or run for …"), PIP's raider lesson and the house-voice list of on-screen names (narrative pass `narrative/passes/2026-12-04-fire-button.md`). While firing it still says FIRING (tap again to cease), NO ARC or OFFLINE.
- **Big, red and glowing** at a selected hostile: 1.25x the other context buttons (130x90 px on a phone, scaled by the HUD's PC sizes), solid hazard red with light words, and a soft red glow that swells and settles in three held frames, one pulse every 2 s; steady with Reduce motion or Screen effects off. **Firing**: brighter and steady, dark words, with the dashed ring. **Blocked** (out of arc, out of range while firing, guns knocked out or locked by heat, even before FIRE is pressed, and no gun fitted): dimmed and dashed, no glow. A calm creature or a patrol checking papers keeps the plain red-outlined FIRE (no glow). The rule is `fireLook` in `src/application/combat-clarity.ts`; the hazard-red ramp is now CSS tokens `--red-0..4`.

### Verified
- `tests/unit/fire-button.test.ts` (8 tests): the word, glow at a hostile, lit while firing, every blocked state, calm creature and patrol plain, the toast icon, the lesson text, the tokens equal the palette ramp, the size, and the stepped pulse only under motion and screen effects on. `fireView` now reports knocked-out and overheated before FIRE is pressed (existing test still passes).
- `npm run check` exit 0 (83 files, 1,114 tests; was 82 and 1,106); `npm run build` exit 0.
- Captures with `tools/qa/combat-clarity-capture.ts` (new `fire-*` scenarios; phone 844x390, laptop 1280x720, PC 1600x900): `docs/testing/evidence/m6-combat-03b/after/`. A probe in the tool measured the big button and its glow against every visible HUD part and the coach card: no overlap in any of the 34 stills. Two things fixed from the stills: the first glow was too faint to read (strengthened), and the glow strip's crop ran past the screen edge.

### Not verified
- On a real phone, and the pulse in motion by a person (the strip shows the frames); the glow under the coach's own pointer ring is partly hidden while PIP's raider lesson points at the button. Screen effects off was not captured (same CSS rule as Reduce motion, tested). `qa:capture` not run (needs owner approval); its `FIRE` checks are updated but unrun.

## 2026-12-04 — combat clarity (M6-COMBAT-03, playtest phase P1)

From the brother playtest ("there should definitely be a warning that there's combat beginning", "the enemy firing is louder", "your guns are offline … I don't even know what that was") and the owner's asks. Branch `m6-combat-03`. No save schema change. **Built, candidate: art, words and levels wait for the owner.**

- **Combat-start alert**, once per engagement (`src/application/combat-clarity.ts`): a banner below the ship ("UNDER ATTACK", who and whether charging or firing), a 4 px coral edge frame (two pulses in 1.2 s, then a fade; steady with Reduce motion or Screen effects off; never a fill) and a synth sting. Every screen open in flight either pauses, stops the fight, or shows the banner with one tap out: the colony sheet (which does not pause) gets "Back to flight"; the rotate hint now pauses the game.
- **Your fire bigger and louder**: rimmed, larger flashes and bolts, stronger muzzle light, a 1–2 px recoil; player gun samples mixed hotter and the hostile shot cue spaced out, so every player shot is at least 3 dB over a hostile shot with its hit sound (autocannon -29.2 → -23.5 dB against -27.2 dB; held by a test).
- **Guns show what they can reach**: every gun aims inside its arc (fixed mounts gimbal in 64 steps, turrets and side mounts swivel in 32), parks at its limit outside it, darker, with an ochre arc-edge tick. The rule is in `art/style/design-languages.md`.
- **Visible targeting**: a lock-on reticle that beats with your shots, the guns' state on the big button (firing, NO ARC, OFFLINE, a "2/3" badge), and a hostile that shoots at you with nothing selected is selected through the domain step (`autoTarget`). ATTACK still opens fire (owner question).
- **Knocked-out systems**: a row with icon, countdown, bar and one reason line, for guns, engines and shields.

### Verified
- `tests/unit/combat-clarity.test.ts` (21 tests) for the alert rule, auto-target, gun poses and clamping, recoil, the tick's palette colours, the reticle, shot scale, per-side audio levels, outages and fire state; existing arc and combat-depth tests updated.
- `npm run check` exit 0 (82 files, 1,106 tests; was 81 and 1,085); `npm run build` exit 0.
- Captures with `tools/qa/combat-clarity-capture.ts` (prepared saves, production build, headless Chromium, phone 844×390 and PC 1600×900, before = base commit d812849): `docs/testing/evidence/m6-combat-03/{before,after}/`. Four things that read badly were fixed from them: the arc-edge tick lost over a pale moon (now opaque on a navy rim), the banner covering PIP's card (moved below the ship), the outage row's layout, and FIRING on the button while the guns were knocked out (now OFFLINE).

### Not verified
- Feel in motion and frame time on a phone; the levels and the sting by ear; the colony sheet's Back to flight, the rotate pause and Screen effects off were not captured; the target chip can still sit over your ship or under the banner at close range (chip placement predates this). `qa:capture` not run. The evidence `report.md` could not be written as a file in this run; its content is in the ticket hand-off.

## 2026-12-04 — misses and dodging designed (M6-COMBAT-04, docs only)

Owner: "yes, misses and dodges. The enemy ships should not be just completely 100% accurate all the time." Branch `m6-combat-04`. A paper design for the owner's approval, `docs/design/combat-misses-and-dodging.md`: a hit chance per shot decided in the simulation when it is fired (shooter's aim minus the target's evasion from its speed across the line of fire, signature, range and gun tracking), stateless deterministic rolls (no schema change), hostile guns firing one shot per drawn bolt at the same DPS, misses drawn as bolts flying past with a near-miss whoosh and no text, player fire control at 115% so your guns rarely miss; a DODGE sidestep as step 2 (one schema bump) because fixed nose guns cannot dodge by flying. Beams take the chance as a damage share; missiles, rams and the phase screen unchanged. Seven owner questions. No game code or content changed.

### Verified
- Baseline `node tools/balance/ttk.ts` at `d812849`: Breaker 6.3, Crownbreaker 6.2, Maw 6.5, Glassmother 6.7 min (as recorded).
- The model was measured in a scratch copy of the code outside the repository with the harness's own pilots plus sidestep and orbit pilots (method in the note's appendix): the three asserted boss windows hold (Breaker 6.3, Maw 6.5, Glassmother 7.0 min at boss aim 95%); a sidestepping Kestrel takes a quarter to a half less damage at about the same time to kill; holding still costs about what it does today; time to kill rises 0-22% (at most 2 s) in early fights. Two unasserted boss fits drop under 5 min because they no longer need a retreat (owner question).
- `npm run check` exit 0 (81 files, 1,085 tests); `npm run build` exit 0.

### Not verified
- Nothing is built; the numbers come from a scratch patch with plain hashed rolls (not the proposed evened rolls) and idealised pilots, not from people. The placeholder words (DODGE, Signature, a PIP lesson card) are a draft pass, not reviewed. `qa:capture` not run (docs only).

## 2026-12-04 — the brother playtest sorted into phases; a history audit (docs only)

Owner: a playtest transcript (two parts) of their brother playing 0.27.0; "add it to our current build list in phases"; then answers to six decisions and "look into all our history … make sure we're backing this up on the Git". Recorded: the transcript and an extraction checked against the code (`docs/design/owner-feedback-2026-12-04.md`), the owner's answers (DECISIONS), phases P1–P10 in NEXT. The history audit (`docs/production/HISTORY_AUDIT_2026-12-04.md`) found three things stored only outside the repository (the visuals discussion, the playtest guide, the voice page's database), now committed, and that most of the masterplan's home-base upgrades (socket upgrades 8 → 16 → 24, conduits, base planner, power priority, deconstruct, six buildings) were never built; they go into the P5 design paper. No code changed. `npm run check` exit 0 (81 files, 1,085 tests); `npm run build` exit 0.

## 2026-12-04 — `…` heard as a pause in voiced dialogue (M6-TEXT-05b)

Follows M6-TEXT-05's measurement that a `…` inside a sentence added only 0-80 ms in the Kokoro render (rule 4a: "the voice renderer reads `…` as a pause"). Branch `m6-text-05b`. A speaker's text is now cut at each `…` (`renderSegments` in `tools/voice/recipes.ts`): the pieces are synthesised apart, Kokoro's padding is trimmed at the cut, and they are joined with an ellipsis pause before the chain (so a radio's static fills it like any pause). Lengths are one tracked setting for every speaker (`audio/voice/recipes.json` `ellipsis`): 0.45 s inside a sentence, 0.6 s after a sentence end or before a new sentence, none at a clip's very start or end. The piece before a cut keeps the `…` token: of comma, none, `…` and full stop, it measured the least pitch fall (median -2.33 st against -3.15 st for a full stop; differences within the tracker's noise). The translator's phrasing, the owner's voice options and the profile samples are untouched. No wording changed. **Candidate, nobody has listened.**

### Verified
- `render.ts --list-stale` listed exactly the 57 clips whose segments the cut changes (Ool 19, Kade 7, Quill 7, Rook 6, Brrk 3, Mara 3, Prism 3, Varga 3, Ivo 2, Nim 2, Banda 1, Ink 1). After `--stale` and `--auditions`, SHA-256 over `audio/voice/`: 71 of 1,025 files changed, 954 byte-identical (`docs/testing/evidence/m6-text-05b/changed-clips.txt`). The changed files are the 57 clips, `clean/index.json` (exactly those entries), the 6 Ool audition clips, 6 character copies and the auditions index. Two of those copies (`character.rill.2`, `character.vess-nine.1`) were stale since M6-TEXT-05. `auditions/options/` is identical. Three unaffected clips re-rendered byte-identical.
- Pauses (`pauses.json`, M6-TEXT-05's method, its 14 clips plus 10 others): `…` inside a sentence went from a median of 30 ms to 440 ms (range 410-540 ms on clips whose old cut position could be placed); after a sentence end, from 525 ms to 580 ms. Ool's pauses run to 0.9 s (her stretch glitches act on the silence). The booting line's pause measures 80 ms because its preset's chirps and crackle fill it.
- Whisper base.en on the 57 clips (`asr.json`): median 10.0% → 11.1%, mean 12.8% → 13.6%, 13 better / 30 same / 14 worse. Largest rise `zekk-comet-claims.ool` 8% → 32%.
- Unit tests for the cut (inside vs sentence, edges, no change without `…`, translator unaffected, same words for every line). `npm run check` exit 0 (81 files, 1,085 tests). `npm run build` exit 0. `qa:capture` not run (as asked).

### Not verified
- Nobody has listened: the pause lengths, the restart of the pitch after a cut, Ool's long pauses and the booting line need the owner's ear. The before-gaps for Ool and the booting line come from time warping across glitches. The evidence `report.md` could not be written as a file in this run; its content is in the ticket hand-off.

## 2026-12-04 — the cadence and pauses pass over all dialogue (M6-TEXT-05)

The owner's voice review flagged AI-sounding writing: Varga's "not X but Y" contrasts, Quill's "None of… All of…" cadence, and (on Rook, applying generally) asked for tactical pauses and `…` to build tension (house-voice rule 4a). Branch `m6-text-05`. The narrative-writing skill was run over all 89 dialogue files, the tutorial and PIP's boot lines (`narrative/passes/2026-12-04-cadence.md`, Varga and Quill first): 58 of 508 dialogue nodes and one tutorial detail reworded surgically (T06 mirrored cadence 25, T04 contrasts 21, T17 aphorism endings 5, T05 triplets 2, T12 1), 31 `…` pauses added where the moment earns it, comic voices (Brrk, Tikk, Zekk, Rill's jingles, Tuesday, PIP) left fast. Ids, speakers, choices, links, effects and page counts untouched; jokes 39 kept, 2 cut, 4 added. 73 three-dot ellipses in node text became `…` (no wording or voice change). **Candidate, pending owner review.**

### Verified
- `render.ts --list-stale` named exactly the 59 reworded pages; after `--stale`, SHA-256: those 59 clips and `clean/index.json` changed, 876 other voice files byte-identical (`docs/testing/evidence/m6-text-05/changed-clips.txt`); `--list-stale` then 0, `lines.ts --check` up to date.
- Whisper base.en on the 59 clips before and after (`asr.json`): median 3.7% → 4.0%, mean 5.3% → 6.7%; Varga 1% → 1%, Quill 5.4% → 4.1%. Largest rise `rook-permit.note.p3` 0% → 43% (a 7-word page whose opening "Larger ships" is misheard).
- Pause measurement (`pauses.json`, 14 clips where only a pause was added): a `…` inside a sentence adds 0-80 ms of silence, under what a listener hears as a pause; after a full stop it lengthens the gap by about 0.1-0.2 s. The audible pauses come from the new full stops and fragments. A renderer change (voice `…` as explicit silence) is proposed, not made.
- `npm run validate:content` ok; `npm run check` exit 0 (81 files, 1080 tests; a first run timed out once in chapter5.test.ts while the recogniser shared the CPU, re-run clean); `npm run build` exit 0.

### Not verified
- Nobody has listened to the 59 clips or judged whether the pauses land; the text was not seen in the dialogue box (no `qa:capture`). The evidence report could not be written as a file in this run; its content is in the ticket hand-off.

## 2026-12-04 — the owner's round-3 voice picks cast (M5-VOICE-07)

The owner's picks from the options page (`docs/testing/evidence/m5-voice-07/owner-picks-round3.json`; no notes; report `docs/testing/evidence/m5-voice-07/report.md`). Branch `m5-voice-07`, merged. **PIP** is option B "talkbox robot" (am_puck/am_michael, +4 st held near 220 Hz, 60% through a saw-carrier vocoder, a lighter intercom crush) and **the translator** option C "bored mainframe" (bf_emma/bm_lewis, British, flat 145 Hz, long falls, drawl, a pause at every comma and full stop, heavier crush), copied into `profiles.json` and the `intercom`/`system` presets; the translator's phrasing now applies wherever it speaks, including its parts of Brrk's garble lines. **Accents, people-wide** (`cast.json` `generic[people].accent`, added when a voice is heard: templates, every generic NPC, named characters with their own settings kept): Klykk jm_kumo, Varkuun pm_alex, Ool, Morrow and Eidu hm_omega, Nimbri im_nicola, Quor ff_siwis, Pelagi zm_yunjian (each 45% of the blend), Glubbi Caribbean, Thrum West Midlands, Tessel Lancashire (eSpeak phonemes). Ink-in-a-Cup and Vess Nine left out (`peopleAccent.off`) until their re-review. **Humans (lead decision, the owner can overturn it):** Scottish for about a third of generic human NPCs (seeded), templates and named humans unchanged. Tave 0.8 st lower so Nim and Tave stay apart. The options not picked carry their old crush, comb and stretch as explicit overlays so every option still resolves to the sound of its clips. `render.ts --list-stale` added. No wording changed; no new dependency.

### Verified
- `--list-stale` named exactly the 297 affected clips; after rendering, SHA-256: 297 dialogue clips and 91 auditions changed (`changed-clips.txt`), 457 dialogue clips, 26 auditions and all 59 option files byte-identical (all of Ink's, Vess's and every human's clips). A second audition render was byte-identical apart from Tave.
- Whisper base.en (`asr.json`): changed dialogue median 13.0% → 13.5%, mean 16.1% → 16.3%; PIP 6.8% → 8.5% mean; no named character up more than 9.2 points (Tuesday, West Midlands). Changed auditions median 12.5% → 21.4%: Glubbi's Caribbean template B and NPCs lose "communal" (69-92%; template A, the one heard in the option, 8%).
- Distinctness: 41 same-people pairs, 0 too close (Nim / Tave only by pitch range, 2.04 st against 2.0). PIP and translator 7.1 st apart.
- `npm run check` exit 0 (81 files, 1080 tests; new: picks cast exactly as their options, accents on NPCs and named characters, Ink and Vess untouched, a third of human NPCs Scottish) and `npm run build` exit 0.

### Not verified
- Nobody has listened: PIP and the translator in context, whether each accent reads as its name on voices other than template A, whether Klykk stay androgynous with a man's colour voice at 45%. The human pool choice is the lead's. Whisper locks onto the opening of `zekk-shares.closed` ("*BEEP*", 100%; trimmed, it hears the words). No `qa:capture`.

## 2026-12-04 — voice review round 2: options for PIP, the translator and accents; Prism, Quor, Pelagi, Tessel fixes (M5-VOICE-06)

The owner's second round (`docs/testing/evidence/m5-voice-06/owner-verdicts-round2.json`, notes verbatim). Branch `m5-voice-06`. **Options, not cast** (`audio/voice/options.json`, rendered by `node tools/voice/render.ts --options` into `audio/voice/auditions/options/` with `index.json`; never shipped): four PIP voices (A boyish robot, B talkbox robot, C chiptune bot, D tin-can servo: men's voices only, 3.5-6 st up, formants at or below 1.0, since af_sky and ×1.12 formants likely made M5-VOICE-05 sound feminine), three translator voices (A deadpan clerk, B vocoded monotone, C bored mainframe: half-and-half blends on a 144-155 Hz monotone with pauses at commas, falling phrase ends and drawl), and accent candidates for all 12 peoples with templates (the 13th, the ship intelligence, is PIP): eSpeak NG regional English phonemes (Scottish, Caribbean, New York, Lancashire, West Midlands) and non-English Kokoro voices mixed in as colour, chosen from 156 tries. **Applied:** Prism-Under-Rain and the Quor ring less and chime about half as often; Quor generic NPCs 60% lean to a woman's voice; Pelagi's 2.8 kHz muffle replaced by a 1.5-4 kHz dip with the top kept, and half the generic NPCs lean to a man's voice; Tessel beeps -6 dB, data chirps halved, NPCs vary like Klykk plus three machine notes. Ink-in-a-Cup and Vess Nine (not re-reviewed) kept byte-identical (Ink through a `deep-water` effect). Reviews: Ool, Auntie Ool, Glubbi, Klykk, Varkuun, Quor, Prism, Pelagi, Tessel approved; PIP and the translator candidate, pointing at the options. Tools: `tools/voice/options.ts`, regional accents in `kokoro.py`, motion `fall`, body dips, colour `chirps`, variation `lean`. No wording changed; no new dependency; nine Kokoro voices already on disk newly recorded in `recipes.json`.

### Verified
- 31 files re-rendered (Prism's 11 dialogue clips; 20 auditions of Prism, Pelagi, Quor, Tessel); SHA-256: every other clip and audition byte-identical. 58 option clips; a second render gave byte-identical files.
- Whisper base.en: changed clips median WER 12.5% → 9.4% (Pelagi auditions 27.8% → 9.4%, Tessel 12.5% → 0%, Prism dialogue 12.5% → 11.8%). PIP options 4.6-9.1% (4.6% is the floor: the name "Brrk's"), translator options 0-7.7%, accent candidates 0-20% (each within one word of its people's own reference).
- Distinctness: 41 same-people pairs, 0 too close; PIP and translator options all distinct from each other.
- `npm run check` exit 0 (81 files, 1079 tests; new: the round-2 cast checks, the options, dips, falls and chirps) and `npm run build` exit 0. Report: `docs/testing/evidence/m5-voice-06/report.md`.

### Not verified
- Nobody has listened. Whether the PIP options sound young and male, whether the translator sounds sarcastic, and whether each accent sounds like its name, are for the owner's ear. The style-vector "colour" accents leave the phonemes English and probably read as a different voice, not an accent. No `qa:capture`.

## 2026-12-04 — voices re-cast from the owner's review (M5-VOICE-05)

The owner's verdicts from the Voice Casting page (`docs/testing/evidence/m5-voice-05/owner-verdicts.json`, notes verbatim) are recorded in `audio/voice/cast.json` and `profiles.json`: the 18 approved voices and five approved with notes that need no sound change (Thrum; Rook, Quill and Varga, whose notes are about the writing; Brrk, whose note is about generic Klykk variety) set to **approved**; every re-cast voice is **candidate** with a note pointing here. Branch `m5-voice-05`. **Redone:** PIP (no longer British: a small, eager, buzzy robot, am_puck/af_sky, +6 st with small-head formants, semitone-stepped pitch with playful lifts, a saw-carrier vocoder, intercom bit-crush, servo whirrs and bleeps between phrases); the translator (gender-neutral am_echo/af_nicole blend held to a flat 165 Hz monotone, slow and dry, ring and comb); Ool and Auntie Ool (breaths replaced by bubbles and glugs, the voice and its stims inside a jar: muffle, cavity peaks, a tuned body and glass reflections, a slow liquid sway); Pelagi and Ink-in-a-Cup (more muffled: a 2.8 kHz low-pass and a boomy lift); Quor and Prism-under-Rain (three semitones lower, about 10% slower, vocal-fry gravel, a higher comb and a shimmering crystal shine). **Adjusted:** Glubbi higher, bouncier and wet with splashes; Tessel more robotic (stronger monotone, square-carrier vocoder, beeps kept); Varkuun and Vess Nine a bass rumble rebuilt under the voice, with their own growl and plate sounds instead of clicks; generic Klykk NPCs vary much more (their own wider ranges and extra voices, still androgynous; Brrk, Tikk and Zekk unchanged). New `tools/voice/timbre.ts` (vocoder, fry, wet, body, sub, shine) and six procedural stims; a profile's note or verdict no longer changes a clip's recipe hash. No wording changed; no new dependency.

### Verified
- 133 dialogue clips re-rendered (PIP 55, Auntie Ool 32, Vess Nine 19, Ink-in-a-Cup 13, Prism-under-Rain 11, Brrk's three garble lines with the translator) and 50 auditions; SHA-256 before and after: every other clip (621 dialogue, 67 auditions) byte-identical, including every approved voice. List in `docs/testing/evidence/m5-voice-05/changed-clips.txt`.
- Whisper base.en on all 133 re-rendered clips: median WER 10.0% → 9.7%, mean 16.5% → 13.3% (PIP 4.3% → 4.7% median, Auntie Ool 25.3% → 20.4%, Vess 11.1% → 10.3%, Ink 4.7% → 10.0%, Prism 10.0% → 13.8%); on the re-cast peoples' 42 generic auditions 12.5% → 14.0% median (Pelagi's and Varkuun's short generic line worse, 28% and 30%). Two heavier first tries (Pelagi at 1.7-2.6 kHz, a denser Ool jar) cost too many words and were eased back.
- Distinctness: 41 same-people pairs, 0 too close; PIP, the translator and Tessel distinct from each other (5.96, 9.42 and 3.47 st apart in median pitch).
- `npm run check` exit 0 (81 files, 1076 tests; new: the timbre stages, Klykk's wider and still androgynous NPC variation) and `npm run build` exit 0. Report: `docs/testing/evidence/m5-voice-05/report.md`.

### Not verified
- Nobody has listened; the author cannot hear, so every choice is by measurement and a speech recogniser. No `qa:capture`; the clips were not played in the game.

## 2026-12-03 — phase D paper designs: combat timing, mining mini-games, visual cargo hold

Designs only, no code (roadmap phase D: design, show the owner, then build). `docs/design/combat-timing-minigame.md` (M6-COMBAT-02: a firing-solution ring and a FOCUS tap for a short precision volley; On/Assist/Off; schema bump when built), `docs/design/mining-minigames.md` (crystal extraction on quartz geodes as the first prototype, turn-based, MINE always available; schema bump when built), `docs/design/visual-cargo-hold.md` (step 1: a visual-only Hold view of today's cargo; no rules or save change). Each lists its PixelLab estimate (about 12, 15–35 and 15–60 generations; none spent or approved), ticket count and owner questions; NEXT has a "Phase D designs (owner review)" list.

### Verified
- `npm run validate:repo` passes. The designs were checked against the current code (arcs, heat, `playerVolley`, subsystem outages, the phase-screen state shape, mining in `world-step.ts`, Falserock placement, `selectCargo`, resources and hulls content).

### Not verified
- Docs only: `npm run check` and `npm run build` not run (no code changed; no `node_modules` in this worktree). Nothing played; all numbers are untested starting values.
## 2026-12-03 — missiles from their racks, escorts obey arcs (M6-FIX-02)
The two combat follow-ups M6-COMBAT-01 left open. **Missiles**: the simulation now launches each missile from its rack's hardpoint, not the ship's centre. Every hull weapon slot carries its hardpoint (`at` in `content/hulls.json`, world units from the pivot), copied from the art's slot anchors and held equal to them, on every base and composite sprite, by a test; the domain reads only content. A player missile leaves its slot's hardpoint turned with the hull; a hostile flying a hull (the Sifter missile raider, the Crownbreaker's Leviathan) leaves from the gun the renderer draws firing on that beat (a broadside from the flank facing you, rippling every 9 ticks, now one shared constant); creatures still launch from their centre. The renderer eases only the few pixels from the kit's barrel tip to the hardpoint. **Escorts**: offers gain a mount (Union pickets fixed at 160°/s, Klykk contract escorts turret at 80°/s); an escort ship fires only with its quarry inside its arcs at its own heading, and turns in its formation slot to bring its guns to bear (the hostiles' facing rule), back to the formation heading with nothing to fight; docked it sits at the formation heading. No save schema change: missile positions are transient and the escort heading was already saved. No player-facing words changed.
- `npm run check` exit 0 (81 files, 1074 tests) and `npm run build` exit 0. New `tests/unit/hardpoints.test.ts` (98 weapon slots on their art anchors on every sprite; hostile hardpoints equal the renderer's gun anchors on every bearing and beat; the turn matches `rotateAnchor`) and `tests/integration/hardpoints-escort-arcs.test.ts` (launch points at three headings, a hostile turret and a broadside, a creature from its centre; pickets holding fire off-nose, turning at their rate, then firing; a turret's blind arc; quarry rules; determinism and save round-trips; content refusals). The M6-FIX-01 muzzle test in `combat-depth.test.ts` builds the whole art set and timed out at the default 5 s once the new art test ran beside it; it now has the 30 s budget the other art-building tests have (no assertion changed).
- Boss lengths: the TTK table (`node tools/balance/ttk.ts`) is unchanged by the fix: Breaker 6.3, Maw 6.5, Glassmother 6.7 min (Crownbreaker 6.2), every fit's time the same to a tenth of a minute (one ordinary-duel cell, 1.4 s → 1.3 s). `npm run balance` (400 runs, 90 min) ran; the scripted agents fit no missiles and hire no escorts, and 16 of their runs (4 agents × 4 seeds × 90 min) gave byte-identical results before and after the fix. The sweep's report differs a lot from the committed one (last refreshed at `57fe8be`: miner 20.9k → 33.3k Cr/h, hunter 2.1k → -1.1k Cr/h, far fewer kills), but that drift is from earlier tickets, not this one; the fresh report is kept as `docs/testing/evidence/m6-fix-02/balance-report.md` and `docs/balance/` is left as it was (a refresh with its own commit is an owner call).
- Built game in headless Chromium (prepared saves, not `qa:capture`): every missile seen on its launch tick sat exactly on its rack's hardpoint (player 12.2 and 18.4 units off centre, the raider's 14.6); pickets turning onto a raider at 5.3° a tick; Klykk escorts turning to face a skirmisher astern; no page errors. Evidence `docs/testing/evidence/m6-fix-02/`.
- No phone, real GPU or `qa:capture` run; nobody but the author has looked at the frames. The barrel-tip hand-off is too small to judge by eye. Escort shots are still not drawn (they never were). The escort mounts and turn rates are the author's picks (owner review).
## 2026-12-03 — menus and HUD at PC sizes (M6-UI-PC; no schema change)
Owner playtest on PC (2026-11-30): "detail panes leave large empty areas at 1600×900; scale type and use the space". Built on branch `m6-ui-pc`, **candidate**. PC breakpoints in one place (`src/ui/hud.css` `--ui-k`/`--ui-px`, `src/ui/sheet.ts` `PC_LARGE`/`PC_XL`): type ×1.15 from 1280×720, ×1.3 from 1600×900, ×1.45 from 1920×1080; pixel pictures and the big icons at a whole 2x from 1600×900 (rail, bottom bar, Close/Back, HUD icons, portraits, PIP's face), item art 3x, plates 3x, sprite pictures in larger boxes at whole scales. Lists take 30% (at least 17em); a detail pane wider than 46em puts its words and buttons on the left and its body (objectives, facts, standing, phrases) on the right. Market keeps three columns (the detail keeps the larger share beside PIP's card; a narrow detail puts its picture above the words); the Workshop's ship column fits its larger figure; the Ship page's figure is larger and its Advanced stats are unfolded on PC; Cargo goods at 3x; the Largest text size keeps list and detail side by side on PC; the title wordmark and sheets grow. Flight HUD: bars, buttons, context button, minimap, chips, toast and info sheet ×1.15 / ×1.3, still a smaller share of the screen than on a landscape phone. Coach cards grow with the type. **Fixed:** the menu header's tab labels overlapping when PIP's card sits beside the menu (tabs no longer shrink, the row scrolls, and below 640 px of header the tabs are icon-only); the system map's negative-radius error when laid out at no size (portrait phone, behind the rotate hint). No game state, no wording, no new dependency.
- `npm run check`: validate, typecheck, lint, content and art:compile pass; `npm run check` exit 0 (79 files, 1061 tests; an earlier run under heavy container load timed out two untouched simulation tests at 5 s, both passed alone and in the rerun). `npm run build` exit 0.
- Built game in headless Chromium (Playwright on a local static server, fixture saves put into IndexedDB as `tools/qa/capture.ts` does; not `qa:capture`): 115 shots before and after at 1280×720, 1600×900, 1920×1080, 844×390 and 390×844 (flight HUD, all hub pages, the station's six screens, Largest text, coach cards docked and in flight, the title), plus mirrored + Largest, mirrored Workshop, Reduce motion and Largest at 1920 with a plate. A layout lint (header items overlapping, clipped tab labels, panel off screen, coach card over a tab) finds nothing after; no page errors. Phones unchanged by pixel diff (portrait 0% everywhere; landscape 0% on 14 of 23 shots, the rest the header fix and animation phase). Evidence and report `docs/testing/evidence/m6-ui-pc/`.
- No real phone, tablet or monitor; Chromium only (no Safari or Firefox; CSS `zoom` and container queries need Safari 16+ / Firefox 126+); dpr 1 PCs only. No `qa:capture` run. Not shot at PC sizes: the conversation, the colony sheet's pages, Expedition, shipyard, target info panel, a boss fight; the other four monitor themes. Nobody but the author has looked at it.

## 2026-12-02 — the Falserocks: creatures that pass for rocks (M6-FAUNA-MIMIC)

Owner request: organic creatures that look like asteroids and wake when you come close; all three approved, PixelLab cap 150, from chapter 2 on. Built as animals following food, under the working family name Falserocks. **Glintback** (working name Lurker; name proposed): a large ferrite rock drawn with a bright lode (our own procedural rock, so it matches the field exactly); wakes when the mining beam touches it, when a ship lingers within 80 of it for 3 s (it stirs first), or when a colony drone works it; holds still 1.2 s while its crust cracks (the unfurl clip), then goes for engines above 35 heat; calm, it goes home and is a rock again; killed, its crust is real ferrite (half the rock) and its gut 2 **lure ore** (new resource; only Farwatch Lab trades it so far). **Pebble mites**: gravel beds of our procedural pebbles beside small rocks; fly through and four mites unfold, chase (one hit breaks one), latch on, drink heat and cost 12.5% of speed and thrust each for 8 s; a dock scrapes them off. **False moon**: one moonlet in the Ore Crown; wakes on its second separate cut or drones, rolls over, swats within 420, rolls back into a moon when calm. Tells: a deep scan reads faint life ("Faint bio reading" on the rock's card); sleepers drift a pixel against the field and their glint breathes (render only, off under Reduce motion). Placement by a hash of each sector's seed over its generated layout (no rock moved): one Lurker and one bed in the Shale Belt and Hollow-17, up to four Lurkers and three beds in the Ore Crown, beds only in Pale and Nacre. Codex: three Farwatch catalogue entries (animals, not persons). PIP's three first-meeting transmissions and Dr. Lian Quill's side contract 6.4 "The Moon That Moves" (after chapter 6; deep scan it, wake it gently, read it awake, let it settle), all through the writing skill and voiced (13 clips). Save schema 25 (fixture `save-v24-ore-crown-whole-before-falserocks.json`).

PixelLab batch M6-FAUNA-MIMIC: manifest committed before the first call; **49 of 150 generations** by receipt (awakened creatures 35, eight pixminimax clips 8, the lure ore item 1, four sound effects 5); balance 5035.1 → 4986.1 across the batch (4854.1 at the end of the ticket: other sessions' spend). Two clips had off-palette in-between pixels mapped to their end sprites' colours; everything else as generated.

### Verified
- `npm run check` exit 0 (79 files, 1061 tests) and `npm run build` exit 0; `tests/integration/falserocks.test.ts` (placement, the chapter gate and onboarding, each trigger, a Lurker staying a rock, the fixed hold-still, kill spoils, mites latching, slowing, dropping off and scraped at a dock, the moon's two cuts and drones, bio readings, determinism, schema 25 round-trips, refusals and the v24 migration, content refusals) and `tests/unit/falserock-draw.test.ts`.
- `npm run art:compile -- --update-hashes`: 84 new ids and the three repacked atlases; no other hash changed.
- Built game in headless Chromium (prepared saves made through the game's commands and ticks; not `qa:capture`): a glintback among rocks, its deep-scan bio line, the unfurl and lunge (and the still sprite under Reduce motion), four mites on the hull with the HUD alert, a dormant mite bed, the false moon before and as it rolls over, the Codex entries; no page errors. Evidence `docs/testing/evidence/m6-fauna-mimic/`.

### Not verified
- Nobody has looked at the art or listened to the four sounds and 13 voice clips but the author (and the author cannot hear). No phone, no real GPU, no `qa:capture` run. Encounter feel and numbers are unplayed by a person. The transmissions were not opened on screen in the browser run. The Codex screenshot shows the known overlap of a coach card beside the menu at phone width. PixelLab terms still read second-hand.

## 2026-12-01 — world art: dock backdrops, item art, species plates, glyph fonts (M6-ART-WORLD)

Owner-approved PixelLab batch (cap 560 generations; **402 used** by the receipts: backdrops 200, fonts 45, items 37, plates 120). Eight station interiors behind the docked screens (scrim in the monitor's colour, whole-pixel cover scale, a slow drift that Reduce motion stops); 31 item illustrations in the Market, Cargo and Codex Rocks details; 12 field-guide plates in the Codex's Peoples pages; Klykk Clicktrade glyphs for Brrk's garbled translator warm-up, hail tokens and Codex phrases, and the Silent Vault's relic glyphs on a console's info panel, each with readable words beside it and the real line for screen readers. Mapping in the new `content/illustrations.json`; new registry kinds `items`, `plates`, `fonts`. All candidate (ART_REVIEW section "World art").

### Verified
- `npm run check` (76 files, 1026 tests) and `npm run build` pass; `art:compile` gates every new asset (size, hard alpha, colours, provenance); hashes updated for the 53 new ids only.
- Browser (Playwright on the built game, scratch saves; not `qa:capture`, which needs an owner-approved run): all 8 backdrops load and cover the body (960×540 CSS px at 844×390 @2x), no page errors; Reduce motion stops the drift; the Clicktrade and vault fonts load from the bundle; item art in Market and Cargo, plates for Klykk, Quor and Eidu, Clicktrade phrases in the Codex. Screenshots and contact sheet in `docs/testing/evidence/m6-art-world/`.

### Not verified
- No phone run. Nobody but the author has looked at the art. Glubbi, Tessel and Morrow plates are compiled but no contact of those peoples exists yet, so the Codex never lists them. PixelLab's terms for generated fonts and images are still not recorded (the API and the TTFs carry none).
## 2026-12-02 — PixelLab experiments: creature animation, sound effects, normal maps (M6-ART-EXP)
Owner-approved batch M6-ART-EXP (cap 80 generations): three small experiments to judge whether each deserves a bigger batch. **20.6 generations used** by receipt (creature 4, sound 13, normal maps 3.6); manifest committed before the first call; batch record `art/provenance/pixellab-m6-art-exp.md`.
- **Shardling animation (in the game, candidate):** our own sprite imported and animated by PixelLab's pixminimax engine (idle loop, attack); every frame keeps the sprite's 12 palette colours, hard alpha and size, so it passes the style gate (the v3 engine's takes did not). Compiled from `art/pixellab/anim/` into the atlas and played by the flight scene (render only; still under Reduce motion or while disabled).
- **Twelve sound effects (cleaned, not wired):** PixelLab's terms read second-hand (pixellab.ai is blocked here): ownership and commercial use of creations, no training on outputs, no clause naming audio. No take was clearly better than the sample its cue already plays; five fill cues the game does not have yet.
- **Normal maps (behind `?normals=1` only):** six sprites mapped; a second light-data atlas feeds the existing shader. Rounder station rings, but speckle on panels and rocks and the Kestrel's rim lost: default look unchanged.
- `npm run check` exit 0 (76 files, 1020 tests) and `npm run build` exit 0; `npm run art:compile -- --update-hashes` added only the new clip frames, the normal-map light atlas and the repacked atlas hashes.
- Built game in headless Chromium (prepared saves): the shardling school idles and flares in attack at the Farwatch shoal; Dock Nine with and without `?normals=1`; no browser errors. Evidence `docs/testing/evidence/m6-art-exp/`.
- Nobody has looked at or listened to the new art and audio but the author; no phone or real GPU; no `qa:capture` run; the PixelLab terms page was not read first-hand (snapshot owed).

## 2026-12-01 — human voices over a distant radio link (M5-VOICE-04)

Owner asked for radio fuzz, interference and flattened radio EQ so human voices sound less personal and more distant. New optional `radio` stage in `tools/voice/chain.ts` (after the comms band): mid presence lift, hard compression (threshold 0.1, ratio 12), soft-clip saturation, slow fading, a static bed that rises in the pauses, a faint wandering whine, squelch bursts and clicks on key-up and key-down. The `comms` preset now uses a 300 Hz to 3.2 kHz handset band, 10-bit grain and more crackle; the `wide-radio` effect is now 260 Hz to 3.8 kHz (was 140 Hz to 5.6 kHz) and `narrow-radio` 450 Hz to 2.7 kHz. Aliens, PIP and the translator are unchanged.

### Verified
- 420 human clips re-rendered (`--stale`); every alien, PIP and translator clip and audition is byte-identical.
- Whisper on 60 random human clips: median WER 4.9%, mean 6.7% (`docs/testing/evidence/m5-voice-03/asr-radio.json`); only one line over 25% (Mara's prize-court line, names).
- Distinctness report re-run: 41 same-people pairs, 0 too close.
- Test lines: dynamics (95th/50th percentile level) from about 20 dB to 9-13 dB; the floor in the pauses from about -38 dB to -27 dB; nothing left below 300 Hz or above 3.5 kHz.
- `npm run check` (1015 tests) and `npm run build` pass.

### Not verified
- Nobody has listened yet. The strength is one setting chosen by measurement; the owner's ear decides.

## 2026-12-01 — every dialogue line voiced; casting review page (M5-VOICE-03)

Owner asked for all voice lines, a way to approve voices per race and per character, and unique voices for named characters within each race. 741 clips (one per page of 500 dialogue nodes, 84 conversations), mono 48 kbps, -18 LUFS, 42.4 MB in the build. Casting sheet `audio/voice/cast.json` with a review status per character, race profile and generic template. Brrk's pending chapter-1 rewrites applied and re-voiced (`leads` left as is: owner's call). Tutorial coach card and PIP's boot panel stay unvoiced.

### Verified
- `npm run check` (75 files, 1015 tests) and `npm run build` pass on the merged branch.
- `tests/unit/voice-cast.test.ts`: every speaker cast; no two named characters of one people (or any two humans) share a main voice within 1.5 st / 3% formant / 5% speed unless their effects differ; 60 seeded generic NPC voices per people all distinct and in range.
- Acoustic distinctness on the finished clips (`docs/testing/evidence/m5-voice-03/distinctness.md`): 41 same-people pairs, 0 flagged after re-casting Rook and Zekk.
- Whisper intelligibility check on 72 clips covering all 22 speakers (median WER 6.7%; `docs/testing/evidence/m5-voice-03/asr.md`).
- Agent browser run: 12 of 12 page turns played the matching clip, no errors.
- Owner review page (Voice Casting artifact) built from `audio/voice/auditions/index.json` (117 clips): Approve / Redo and a note per race and per character, stored in the page's database collection `verdicts` (docs `race-<people>`, `char-<speaker>`). Store read back empty after publish.
- Play page v29: voices packed per conversation for the hosted page only (artifact file limit); a fetched packed clip decoded at the right length.

### Not verified
- No person has listened to any clip; every voice is `candidate` until the owner's verdicts come back.
- PIP's intercom and the human radio colour were chosen blind.
- The first page of a conversation stays silent if it opens before the first tap (browser autoplay rule).

## 2026-12-01 — writing pass finished; phase C wave (M6-TEXT-04, M6-SHIP-ANIM-01, M6-ART-LIGHT-01, M6-WORLD-02, M6-FIX-01)

Owner: "lets keep building". Mission, journal, codex, item and toast text through the writing skill (records in `narrative/passes/2026-12-01-*.md`); per-ship animation from recipes (generic set per maker, bespoke Kestrel, Needle, Manta, Lantern; pose atlas); sprite lighting from each sector's star plus local lights, textured layered planets with clouds (palette-ramp shader, pose atlas lit too); stations drawn at 2x with traffic, drones and moored ships; seeded random encounters (raiders, a trader in trouble, salvage pods, Nacre creatures) by area and strength; small fixes (icons, a doubled status line, missiles from muzzles on screen, the standing lesson pointer) and compact saves (schema 24: only changed rocks are stored).

### Verified
- `npm run check` exit 0 (1,008 tests) and `npm run build` exit 0 after all merges; the built game shows the lit, animated Kestrel at the larger Dock Nine with traffic and no browser errors.

### Not verified
- No approved `capture.ts` run; no phone or real GPU (lighting cost measured in software WebGL); new art is candidate; voice cards, encounter tuning, station scale and lighting strength await owner review.

## 2026-11-30 — twenty pilots, 10 men and 10 women (M6-ART-PILOT addendum B)

Owner: the pilot set is to be exactly 10 men and 10 women, 8 more within the remaining 80 of the 200 cap. The twelve read as 6 men (01, 04, 05, 07, 08, 10) and 6 women (02, 03, 06, 09, 11, 12); manifest notes for 04, 08 and 12 now say so. Addendum B (manifest `addendumB`, committed before any call): men 13-16, women 17-20, same settings as 01-12, one call each, no rerolls: **80 generations, batch total 200 of 200** (balance 5966.7 → 5886.7). Picks 13/2, 14/1, 15/2, 16/2, 17/2, 18/3, 19/1, 20/4; none needs a redo. Registered in `content/portraits.json` `pilots` and `content/pilot.json` (default face unchanged); the SetPilot test's unknown face moved from 13 to 21.

### Verified
- `npm run art:compile -- --update-hashes` (8 additions only), `npm run check` exit 0 (937 tests), `npm run build` exit 0; the registry lists 83 portraits; the built game's picker shows 20 faces with no browser errors (`docs/testing/evidence/m6-art-pilot/pilots-20-picker.png`); sheets `pilots-20-chosen.png`, `pilots-b-candidates.png`.

### Not verified
- No `qa:capture` run; `face` points estimated by eye; 16's hearing aid and 18's chin scar are faint; PixelLab terms snapshot still owed. All candidate.

## 2026-11-30 — PIP's boot and the pilot (M6-PILOT-01, M6-ART-PILOT)

Owner: keep the name PIP with a reason; a short intro for it; character selection (look and name). On a new game PIP boots, runs a self-check, finds the pilot record gone with Calloway and asks who is flying: pick one of 12 portraits, type or roll a name, and optionally ask what PIP stands for. Skippable; the Ship tab's Pilot card renames later; the title's Continue and reply labels show the pilot. Save schema 23 (migration from 22 with a default pilot). Portraits: PixelLab batch M6-ART-PILOT, 120 of the approved 200 generations, candidate art.

### Verified
- `npm run check` exit 0 (937 tests), `npm run build` exit 0; the built game reaches the picker with the 12 real portraits and no browser errors (`docs/testing/evidence/m6-pilot-01/`).

### Not verified
- No approved `capture.ts` run; the soft keyboard on a real phone was only simulated; portraits and PIP's new lines await owner review.

## 2026-11-30 — twelve player pilot portraits (M6-ART-PILOT)

Owner: PixelLab batch M6-ART-PILOT, 12 portraits, cap 200 generations (DECISIONS, "PIP's name and the pilot"). Manifest with all 12 prompts committed before the first call; one `generate-image-v2` call per pilot with Mara's neutral as the style image, as for the M5 cast; **120 generations used** (balance 6086.7 → 5966.7), no rerolls. Picks cleaned to `art/pixellab/clean/portrait.pilot.<NN>.neutral.png` (pixels as generated), one provenance record each and `art/provenance/pixellab-m6-art-pilot.md`; listed in `content/portraits.json` `pilots` (not speakers) and served by `npm run art:compile`.

### Verified
- `npm run art:compile` (hashes updated: 12 additions only), `npm run check` exit 0 (913 tests) and `npm run build` exit 0; the registry lists 75 portraits; contact sheets `docs/testing/evidence/m6-art-pilot/`.

### Not verified
- Not seen in the running game: nothing shows the pilots until the pilot-selection screen (built separately) lands; `qa:capture` not run for this batch. The `face` points are estimated by eye. PixelLab terms snapshot still owed. All candidate.

## 2026-11-30 — the writing pass on all dialogue (M6-TEXT-01/02/03)

Owner: the narrative bible as a skill, tried on samples (approved: "writing better", "not too concise, formatted so the eye sees changing thoughts", "keep the comedy", references in caps and a brighter colour), then "run these rules and this skill through all our dialogue so far and apply it to future dialogue".

Built: the skill (`.claude/skills/narrative-writing/`), the bible (`narrative/doctrine/`), house voice, voice and species cards (`narrative/style/`), a path-scoped rule (`.claude/rules/narrative.md`) so future writing follows it. **M6-TEXT-02:** line breaks, tap-to-continue pages and highlighted references in the text boxes. **M6-TEXT-01:** every dialogue file and the tutorial rewritten in five groups with the full skill (records in `narrative/passes/`): 415 changes, 539 jokes kept, 12 added, 2 replaced, 37 continuity bugs fixed. **M6-TEXT-03:** positions the sector doubling missed (Ool's routes, Mara's distance, two Kade fight sites).

### Verified
- `npm run check` exit 0 (912 tests, including the new shipped-text lint) and `npm run build` exit 0 after all merges; the built game shows PIP's card with highlighted references and no browser errors.

### Not verified
- No approved `capture.ts` run: the page-turning driver and most scenes have not been seen in the real box. Brrk's voiced lines keep their old wording until re-voicing. All new cards are pending owner review.

## 2026-11-30 — translator voices, chapter 1 (M5-VOICE-01)

Owner: "start implementing the translator voice … find safe, well-made ways to make voiceovers … add digital warble … introduce it to the player" (bang the translator until it half works), chapter 1 first. Research before choosing (2026 licence-checked roundups, the official model card, community comments; Reddit is filtered out of the search tool): **Kokoro-82M** (Apache-2.0), loaded only from its official ONNX export with onnxruntime in a scratch venv (no PyTorch pickles), file SHA-256s checked against the Hub; eSpeak NG (Ubuntu package, GPL tool at authoring time only) for the dead-translator garble and the French burst. The owner approved Hugging Face and its download host on the personal environment.

Built (`tools/voice/{render.ts,chain.ts,kokoro.py}`, `audio/voice/recipes.json`, `audio/voice/clean/`, dialogue `voice`/`glitch`/`fx` fields with validation, a Voices volume group with music ducking, a Translator voices switch): Brrk's first contact now opens with a dead translator ("NO LANGUAGE DETECTED"), PIP's advice (the manual says run a diagnostic; the previous owner's note says hit it where the dent is), the smack (a shake unless Reduce motion, a clunk), a glitching boot ("CONTRAPTION!", a burst of French, "SANDWICH… correction: DISTRESS call!") and "Mostly working". 11 clips (892 KB, −18 LUFS, true peak ≤ −2.1 dBTP), voice `bf_emma`, medium warble; a 54-clip variation set (6 voices × 3 strengths × 3 lines) and raw-versus-processed pairs on the listening page https://claude.ai/artifact/FBsnJnSR1Gyu2hLzDZsF7u. Credits and THIRD_PARTY_NOTICES carry Kokoro-82M and its CC BY training data (Koniwa, SIWIS). The play page carries this build.

### Verified
- `npm run check` exit 0 (805 tests) and `npm run build` exit 0 after merging onto the HUD follow-ups; the built game loads in a browser with no errors or missing files.

### Not verified
- **Nobody has listened.** The clips were measured and machine-transcribed (Whisper base.en: working lines lose ≤ 17% of words, mostly digits and Clicktrade words) but not heard. `capture.ts` walks the introduction (unverified; no approved run).

## 2026-11-29 — the flight screen and menu system redesign (M5-HUD-01, M5-UI-02) and two fixes (M4-21b)

Owner: the gameplay screen was "way too full… too much text, too much data, too much scattering"; icons first, better organised. A clickable mockup (https://claude.ai/artifact/CWd1ZkKyhrMcP8rtjDnRyr) was reviewed first; the owner approved it, chose the pipeline icon set over PixelLab's (batch M5-ART-05, 82 of 120 generations, comparison in `docs/testing/evidence/m5-art-05/`), and asked for an info button that pauses instead of a hold sheet.

**M5-HUD-01** (0.27.0; `src/application/hud-views.ts`, `src/ui/{icons,target-info}.ts`, `src/ui/flight-hud.css`, `tests/unit/hud-text.test.ts`): vitals as segmented bars with icons (heat only while hot, striped and locked at 100; the hold's number only from 80% full; a credits pop instead of a credits line); one objective chip with short text, a count and an 8-way arrow with distance (tap = journal; route choices side by side); the minimap and one pause button (the pause menu shows credits, cargo and hull and gains Map and Messages, the session's full toast log); one context button (icon + word, progress ring) with icon buttons for brake, attack and scan; a target chip placed clear of the target and HUD with an info button that pauses the game (no command, no state change) and opens a panel with a large picture and everything known, for every target kind; a boss bar with phase diamonds and one short telegraph banner (flashing only while it charges; steady with Reduce motion; moved to the bottom edge when the boss is high on screen); one toast at a time; the sector name on arrival; smaller PIP lesson cards that take taps only on their buttons. Optional `short` texts on objectives (≤24), routes (≤12), tutorial steps (≤24) and `banner` on boss phases (≤28), all written (137, 33, 8, 13) and checked by the loader. 20 more candidate pipeline icons. `tools/qa/capture.ts` follows the new controls (labels moved to `data-label`/`data-full`; Map via the minimap). 44 screenshots in `docs/testing/evidence/m5-hud-01/`.

**M4-21b**: `gateRoute` never uses a shut gate when given the player's flags and no longer depends on list order (fewest jumps, then lane fuel, then gate id); the map says which lock blocks a route; sector chart labels are placed without overlaps (`src/ui/map-labels.ts`), long ones cut with an ellipsis, the side list complete.

**M5-UI-02, the menu system** (plan `docs/design/menu-system.md`, sketch https://claude.ai/artifact/U2WmT6ZPYdw2S15kVwNrZh; `src/application/menu-views.ts`, `src/ui/{sheet,hub,station,colony-sheet,settings}.ts`, `tests/integration/menu-views.test.ts`): one sheet frame everywhere (header with Close/Back and credits, icon tabs, list and detail; one pane at Largest text or under 700 px; mirrored layout). The pause button opens the ship menu hub (pauses; reopens on the last tab): Journal (missions with Go and Pin, lessons, comms and session messages), Map (route locks and label layout kept), Ship (bars, fit silhouette with sockets, stats, repair kits), **Cargo** (new: icon grid, value, best remembered price, what it makes, protected goods), Fleet (ship → job kind → target with the existing commands), Claims (bottleneck badge, suggestion, course), Codex (creatures, peoples, languages, ships, factions; standing moved here), Settings (shared with the title screen), Crew (reserved, disabled). Station on a bottom bar: Market (hold and goods side by side, one quote and action with a quantity, the selectors' exact totals), Workshop (socket → module → +/− preview from the fit check → Fit, Remove, Undo), Hangar, Jobs, Expedition, People, Undock. Colony on a bottom bar: Overview (bottleneck and the button that leads to its fix), Build, Drones, Yard, Storage. Dialogue restyled with Translate and History icons. The info panel links to the Codex entry and no longer repeats a creature's kind and state. 87 more candidate pipeline icons, including 31 goods icons. `capture.ts` taps tabs, rows and sockets first (contract changes listed in the merge; unverified). 60 screenshots in `docs/testing/evidence/m5-ui-02/`.

**M5-HUD-02** (owner answers 2026-11-30; schema **20**, v19 fixture written by the 6a41e04 build; `src/domain/message-log.ts`, `src/application/{event-news,message-views}.ts`, `tests/integration/message-log.test.ts`): secondary HUD buttons are icons only (labels kept as accessible names and `data-label`); the target chip's hint moved to the info panel; messages are saved in a bounded, validated history (200 newest; missions, trade, combat, discovery, comms, system; time and place) shown in Journal → Messages with category filters. 22 screenshots in `docs/testing/evidence/m5-hud-02/`. `npm run check` 0 (788 tests), `npm run build` 0.

### Verified
- `npm run check` exit 0 (760 tests) and `npm run build` exit 0 on the merged tree; the coordinator looked at the targeted creature, the Glassmother banner, the creature info panel and mining screenshots.
- After M5-UI-02: `npm run check` exit 0 (773 tests) and `npm run build` exit 0; the coordinator looked at Cargo, Market, Workshop and the icon sheet.

### Not verified
- No play-through run (owner rule): every `capture.ts` change is unverified. No real touch device, iOS safe areas or screen reader. Not yet seen in a screenshot: the ship alert banner, the expedition line, the boarding ring, an allied freighter chip, the Messages page.
- Chapter 7 (M4-23) is paused: both agents stopped at a worker restart; their unfinished work is saved as unverified WIP commits on local branches (`worktree-agent-a043437651f745932`, `m4-23b-chapter7-mechanics`).

## 2026-11-29 — agent batch 6: Nacre, chapter 6, PixelLab batch 4, chapter 4 by touch (in progress)

Owner: "Next" (chapter 6, Nacre) and PixelLab batch 4 ("Yes, new batch, cap 700"). Wave 1 ran in parallel and stopped at a usage limit; it was resumed after the reset. Wave 2 ran on the merged result: the chapter 6 missions (M4-17c) and batch 4 part 2 (the rest of the chapter 6 cast's portraits).

**M4-17a Nacre** (`tests/integration/nacre.test.ts`, 24 tests; content only, schema unchanged; a pre-Nacre save loads): the sixth system, three sectors in a chain (Farwatch → Nursery → Silent Vault) reached by a one-cell lane from Pale's Comet Approach (in the Procession roadstead), locked by `unlock.nacre` (5.3's reward). Farwatch Lab (`station.nacre.farwatch-lab`, run by `faction.farwatch`; sells the ion cannon, no killing guns), its jobs board, three survey buoys and the Shallows. The Nursery's Cradle (the Glassmother's arena, nothing solid in it), Tuesday's garden and the Accord buffer. The Silent Vault's Nave: the sealed Heart, 18 solid pylons with three doorways, three console alcoves, a causeway of clearings, the vault sigil (6 relic fragments) and a Reliquary wreck. Biomass (45 Cr, cut at 0.7 of the ore rate from the living reef), chitin (80, at 0.55 from shed crawler shells), relic fragments (110, Vault rock only) and bio-gel (85, made at the chemical plant from biomass and coolant with 5.1's plan). **People vs creatures:** `content/species.json` (19 species, each `sentient`, a `form` and a scan line); the loader refuses a contact without a species, a creature that is a person, a crew that is not people and any cargo cut from a person; the target card now reads "Person · Thrum · signalling" or "Creature · …" (this also fixes every contact reading "Klykk escort"). Hidden contacts Dr. Lian Quill, Tuesday, Ink-in-a-Cup and Prism-Under-Rain. A `leviathan` living-sky body (ADR 0002 addendum), three skies, the Lab, buoy, Heart and pylon sprites, reef/husk/relic rocks and the synthesised Nacre Gardens theme; all candidate. The art build is about 25% faster (memoised palette colours; pixels and hashes unchanged).

**M4-17b chapter 6 mechanics** (schema **19**, v18 fixture written by the e4a81f6 build; `tests/integration/chapter6-mechanics.test.ts`, 34 tests; `content/{fauna,vaults}.json`, `src/domain/{fauna,parts,vaults,rescue}.ts`, `src/content/wilds.ts`, `src/application/chapter6-views.ts`): wild fauna at nests (resting until woken: shardlings by heat 40+ within 650, spore rays by closeness, crawlers only when shot; calm a few seconds after the last hit; leashed; kills drop biomass or chitin, overflow paid at reference price; one creature regrows at a time; only a crawler kill costs Farwatch standing); the crawler's shell faces the threat and is cracked by kinetic fire; spore bursts are missiles point defence can shoot down (3 hull/shield a second for 6 s, scanner fouled 8 s, washed off by docking). The Glassmother: limbs take the core's fire while any stands; chorus, lunge and shatter phases; each standing Meridian beacon adds 10% damage; the calm route reads three nodules (only while they ring during a telegraph, 10 s of scan) and knocks out three beacons (destroyed or EMP'd) and ends `pacified`; the hunt pays 20 chitin, the calm route 10 research samples (1,600 Cr each; the loader refuses a gap of more than a third). The Silent Vault: a deep scan reveals a console's place in the sequence; the wrong console surges (all dark, sentries reboot, a 40-point jolt that can never disable the ship; retry at once; nothing timed); an EMP'd sentry stays down until the next surge; the seal is an obstacle until it opens. Organism scans and a five-entry Farwatch catalogue (all not sentient); probe rescue; the advanced lab (9,000 Cr, 20 alloy, 4 coils, −30 power) with adaptive plates and relic cores. New objective kinds, effects, a requirement and the `RouteVaultPower` command for the missions. Glassmother hunt 5.9 min with the chapter 6 baseline fit (asserted 5–8), 3.8–10.9 across other fits; calm route 3.2–4.3 min; the balance tables are unchanged.

**M5-ART-04 PixelLab batch 4, part 1** (owner-approved, cap 700): the Nacre Gardens recorded theme (calm, tension and combat, F# minor, seamless loops), 12 chapter 6 effects (glass chime, shatter and calm; shardling, spore burst, crawler shell; organism scan; vault console, power route, sentry and opening; lab process) with synthesised fallbacks, the Glassmother (192×192, with telegraph, damaged and pacified states), the shardling, spore ray and armoured crawler, and Dr. Lian Quill's portrait (neutral, fascinated, alarmed, grave). **43 calls, 196 subscription generations** (6,727.7 → 6,531.7); 504 of the cap remain. The music service refused one calm take as matching a recording in its catalogue; it is used nowhere. Raw results with sidecars; 11 unpicked music takes kept out of git; one provenance record per asset, `art/provenance/pixellab-m5-art-04.md`. The palette has no saturated emerald, so the Glassmother's glow came out paler than drawn (owner's call). **Nobody has listened to it.**

Integration (coordinator): Nacre fast-forwarded; the art batch merged onto it (Nacre's synthesised theme kept as the fallback, the batch's samples added; Quill's compiled portrait; hash file three-way merged; the owed-portrait test now expects Quill's face and keeps the other three owed). The mechanics merged on top: Nacre's four resources kept with their organisms and the mechanics' four new ones added (31); one bio-gel recipe, not two; the five chapter 6 creatures name their species, as Nacre's loader requires; the batch's 12 cues kept with their samples and the awaiting-route list emptied; the spawning reef nest moved to the Reef Fringe (its wake reached Farwatch Lab); the Silent Vault moved onto the Nave Nacre built (centred on the Heart, consoles in the three alcoves, sequence south-east → north → south-west, the seal on the Heart, sentries in the Nave), with the "dormant until Nacre" test rewritten to check the vault and nests against the real geometry.

**M4-17c chapter 6, Things in the Dark** (`tests/integration/chapter6.test.ts`, 17 tests; 8 new conversations, the four Nacre contacts' conversations now follow the story): 6.1 Distress at Farwatch (starts from 5.3's `unlock.nacre`; Quill's call; focused scans of three different creatures and the rescue of probe FW-7 at (1950, 1600), 750 from the spawning reef; 12,000 Cr, 4 adaptive plates to the first claim, the advanced lab plan), 6.2 The Glassmother (meet Ink-in-a-Cup, Tuesday's clue optional; the encounter at the Cradle hunted or calmed, both close the mission with the same rewards and no standing change; 15,000 Cr and the Manta plan, now a real shipyard plan: the medium bill plus 4 adaptive plates), 6.3 Silent Vault (Prism-Under-Rain; open the vault, the sentries optional; the open Heart's coordinates and the Reliquary claim as flags; Quill's research clearance; 18,000 Cr, the relic core plan, `unlock.red-meridian` and `unlock.capital-projects` as flags for chapter 7). Hunt 5.8 min and calm 4.1 min with the chapter 6 Jackal. Found in the built game and fixed: a save made mid-survey was refused on load; the calmed Glassmother vanished after a reload; a rescued probe stayed in space reading "Already stripped"; research samples had no buyer (Farwatch Lab now buys them); chapter 6 events had no toasts (the calmed Glassmother was announced as "The pirate broke off."); the vault's objective line and console card text. The seal and the Heart do not clash (shut, the seal covers the Heart; open, its ring frames the core). 46 screenshots in `docs/testing/evidence/m4-ch6/`.

**M5-ART-04 part 2**: portraits for Tuesday (neutral, cooking, sleuthing), Ink-in-a-Cup (neutral, polite, alarmed) and Prism-Under-Rain (neutral, listening, resonant); **9 calls, 90 generations** (6,531.7 → 6,441.7), no rerolls. The batch stands at 286 of 700; 414 remain unspent. Every chapter 6 speaker's expressions are tagged in the conversations.

**M4-14 chapter 4 by touch** (harness merged; **not verified in a full run**): the capture plays 4.1 by work, 4.2 by convoy escort and 4.3 by ceasefire, plus the Crownbreaker and one defended-zone wave on their own pages from a prepared Jackal (`QA_FROM=chapter4`, `QA_FROM=chapter4.3`). Results gathered before the owner stopped the runs: `QA_FROM=chapter3` ok in 813 s; one `QA_FROM=chapter4` run played 4.1, the convoy (3 of 3 arrived, 0 lost), the Ore Crown Gate jump (the earlier full run's failure), the hand sale (exactly 1,070 Cr), Banda's 8,000 Cr, the whole 4.3 ceasefire route (Ivo's exact 10,000 Cr) and the hold page, failing only on a CEASE FIRE tap race on the Crownbreaker page; one `QA_FROM=chapter4.3` run passed every Crownbreaker check (224 samples, the card never over the boss while targeted; every telegraph read) and failed on a tow during the manifest salvage. The one full run (2,991 s, heavy load) had failed at the gate jump. Then flight easing, a guard against tapping world points under HUD controls (a tap meant for the Ore Crown rock opened the sector chart and stalled a run 14 minutes), and fixes for those races went in: **none of them has run**. Overheat lock is now reported when it happens, not required. Owner direction (2026-11-29): play-through runs only rarely and usually after owner approval; the run in progress was ended.

### Verified
- `npm run check` exit 0 (709 tests) and `npm run build` exit 0 on the merged tree (75d3e44).
- `npm run check` exit 0 (725 tests) and `npm run build` exit 0 after chapter 6 merged (42d1ba5). The coordinator looked at the chapter 6 screenshots of the Glassmother's lunge, the vault opening and Ink-in-a-Cup's polite portrait.

### Not verified
- No human has played Nacre or chapter 6; the boss fights in the screenshots start from saves made by the test pilot, not flown by touch. During the Glassmother fight the target card and objective box cover about half the view over her (as in the Maw fight).
- Chapter 6 by touch; the full `qa:capture` has not been rerun since 0.24.0.
- Nobody has listened to the batch 4 audio; phone performance of the leviathan sky; Reduce motion with the new layers.
- PixelLab's terms are still not recorded.

## 2026-11-28 — agent batch 5: Pale and chapter 5, The Great Haul

Owner: "Make it happen" (M4-14, M4-15), and a PixelLab batch for chapter 5 ("Yes, full batch, cap 600"). Wave 1 in parallel (Pale, chapter 5 mechanics, the chapter 4 e2e, PixelLab part 1), then the Pale portraits and chapter 5's missions on the merged result.

**M4-15a Pale** (`tests/integration/pale.test.ts`, 21 tests; content only, schema unchanged): the fifth system, three sectors in a chain (Comet Approach → Tail Field → Deep Core) reached by one-cell lanes from the Freeport and the Helix Gate, locked by `unlock.pale` (4.3's reward). Procession Watch (`station.pale.procession-watch`), run by the Choir of Routes (no brokerage: the masterplan sets the Choir against route tolls). Xenon gas (new, 55 Cr; frozen pockets the beam frees at 0.7 of the ore rate, as no gas scoop exists) and Pale as volatile ice's source; comet goods cheap at the Watch, dear at the Helix Gate and the Freeport. Tail Field's "Sweep" (an open channel for hazard bands) and the Deep Core's "Hollow" (the Comet Maw's arena, the core marker). A `comet` living-sky body (nucleus, coma, jets, dust and ion tails), three skies, the Watch's sprite, xenon and volatile rocks; the synthesised Pale Procession theme; hidden contacts Auntie Ool (Ool navigator), Rill (Nimbri beacon keeper) and Nim and Tave (an Eidu explorer and insurer). All candidate, no PixelLab.

**M4-15b chapter 5 mechanics** (schema **18**, v17 fixture written by the 2e2a777 build; `tests/integration/{chapter5-mechanics,industry}.test.ts`, 33 tests; `content/{expeditions,shipyard}.json`, `src/domain/{bands,expeditions,shipyard}.ts`): moving hazard bands (pure functions of the tick: telegraph, sweep, idle; burn and drag inside; fixed safe lanes; drawn as hatched strips with chevrons and dotted lanes, on the map and minimap; Reduce motion freezes them); expeditions with a pre-launch manifest (no clock until launch; the clock runs only while launched, undocked and in the expedition's sectors; timed events); the great haul (800 units or 36,000 Cr of reference value, checkpoints at 200/400/600, counted from the hold, trade docks and fleet; never lost); contract escorts with escrow (paid on arrival, refunded per ship lost, refunded in full on dismissal, tow or recall); the Comet Maw (11,000 hull; ice plates that let 25% through until kinetic and explosive fire shatter them for 14 s and shed comet specimens; a gulp ram; an inhale; a lure of 30 volatile ice decoys it in any phase; a creature: no boarding, no standing change); the assembler and the masterplan's intermediate goods (copper wire, carbon composite, optical lattice, circuits, power cores, drone chassis, shield coils); the shipyard (8,000 Cr, 36 alloy, 4 cores): 15 hull plans from size-scaled bills, a three-job queue in active minutes (offline while powered), restoration at 40% of the bill in half the time, vouchers spent by the next matching build. New UI: the station's Expedition tab, the colony sheet's assembler and shipyard queues.

**M4-15c chapter 5, The Great Haul** (`tests/integration/chapter5.test.ts`, 18 tests; 20 new conversations, the four Pale placeholders rewritten): 5.1 Tail of the Giant (Auntie Ool: patience pays; the manifest; launch at Procession Watch; cut 30 volatile ice and 20 xenon; cross the bands; deep-scan and tag the core marker; the First Haul wreck as an optional cache; 10,000 Cr), 5.2 A Thousand Tons (Zekk convenes Banda, Rook, Brrk and Ool: sign the Procession compact or haul alone; deliver by escort, by fleet, by trips or with comet specimens; the Maw fought or decoyed, never required; timed events (Ool's true route, Kade by how 4.3 ended, a skimmer raid, Rill's broadcast, Mara's wager) and checkpoint calls (Mara, Rook's comet patent, Brrk's favour ledger); 18,000 Cr, the Hammerhead voucher, a free shipyard), 5.3 From Rock to Ship (Ivo's starter medium grant or not; build, restore or contract Brrk's Mutual berth at Dock Nine; keep or sell the first hull; 12,000 Cr, the shipyard licence, `unlock.heavy-hulls`, `unlock.nacre`). Engine: a `contractHull` effect and `contract` requirement (an allied yard builds from the hold), `manufacture` via contract, encounter outcome `ended`, `made.<ship>` flags; four coach lessons (expedition, escrow, bands, shipyard). Mapped: "chemical plans" is a bio-gel blueprint flag (biomass doesn't exist yet), the parts kit a free shipyard, the drone fabricator plan a blueprint flag (no building yet), Nacre a flag (PIP: the lane is not yet charted).

**M5-ART-03 PixelLab batch 3** (owner-approved, cap 600): part 1, the Pale Procession recorded theme (calm, tension and combat restyles of one E dorian song, seamless loops), 11 chapter 5 effects and a xenon mining loop with synthesised fallbacks, and the Comet Maw (`creature.comet-maw` with `.telegraph` and `.damaged` states, 160×160, placed into the atlas by a new compiler step that keeps a placeholder's anchors); part 2, 10 portraits for the Pale cast (Auntie Ool ×3, Rill ×3, Nim ×2, Tave ×2: the first Eidu). **44 calls, 221 subscription generations** (6,948.7 → 6,727.7; two rerolls paid and unused); raw results with sidecars, one provenance record per asset, `art/provenance/pixellab-m5-art-03.md`. 379 of the cap remain.

Integration (coordinator): Pale's synthesised theme and the batch's recorded samples merged by id in `content/audio.json` (the batch's 11 cues added, the xenon loop's sample put on Pale's entry); the art hash file merged three-way (only `atlas.sprites` changed on both sides); the batch's temporary "awaiting a route" list emptied as the mechanics routed each cue; three art-building tests given their own 30 s timeout (they compile the whole art set inside the test and ran past 5 s while agents loaded the machine; no assertion changed); countable goods now take a plural in player text ("4 comet specimens"), found in a screenshot.

### Verified
- `npm run check` exit 0 (650 tests) and `npm run build` exit 0 on the merged tree.

### Not verified
- No human has played Pale or chapter 5; chapter 5 by touch (M4-18) is not built; the full `qa:capture` was not rerun with Pale and chapter 5.
- Nobody has listened to the batch 3 audio.

## 2026-11-28 — agent batch 4: Kepler, chapter 4, Kepler portraits, combat depth, recorded audio, chapter 3 by touch

Owner: "work on the next phase of our plan"; PixelLab batch 2 "and the title key art"; combat depth ("energy shields or shield plating, keeping to our modular stylings and catalogs … how field guns work … good retuning"). Agents in worktrees, merged in order by the coordinator.

**M4-09a Kepler** (`tests/integration/kepler.test.ts`): the fourth system, three sectors joined to Cinder and the Drift by lanes locked by `unlock.kepler` (3.3's reward). Helix Gate (the Consortium hub, premium workshop, Helix Forge hangar, a restricted list: alloy, the ion cannon and heavy Helix hulls need a Helix trade permit or Trusted standing), Narrow Crossing (the patrol corridor, Crossing Customs with 8% duty), Ore Crown (the disputed rock, the Reach's richest nickel, Crown Watch). Helix patrols hail and move on unless your standing is hostile; firing on a passing patrol costs standing once. Nickel ore; the smelter chain works end to end. Three living-sky backgrounds, Helix Gate and checkpoint station sprites, the "Kepler's Ledger" theme; all candidate, no PixelLab.

**M4-09b several claims** (schema **15**, v14 fixture, `colonies.test.ts`): colonies are a list under a claim licence (`claimSlots`, raised by an effect); every colony steps, offline too; drones, advice, flow, map places, lessons and objectives per colony. Fusion reactor (burns fuel cells over active minutes), trade dock (a standing sell/buy shuttle), turret (fires on raiders in range) and shield array (reduces raider damage in its field), as tracked Union Works recipes (candidate sprites).

**M4-09c chapter 4 mechanics** (schema **16**, v15 fixture): every fitted weapon fires on its own profile from its art anchor; a wing of escorts and set-piece raiders; the Crownbreaker (Helix Leviathan hull: picket screen, a shield wall broken through its generator, a telegraphed ram, a last broadside) built from reusable phase hooks; `content/scenarios.json` with convoys, defended zones and evasion runs (objectives `convoy`, `defend`, `evade`; retries never fail); a fleet trade route order.

**M4-09d chapter 4, The Price of Ownership** (`chapter4.test.ts`, 19 tests; 6 conversations rewritten, 14 new): 4.1 Ore Crown Dispute (hear Banda and Rook; win the deed by work (40 nickel), purchase (4,500 Cr, with a Helix permit), standing (Trusted with either side) or Zekk's arbitration; register it; 6,000 Cr, `deed.ore-crown`, two claim slots), 4.2 Supply Line (land 100 alloy or ferrite plates at Crown Watch by trade dock, fleet trade route or convoy escort; 8,000 Cr, a free trade dock, the shield array plan), 4.3 Crownbreaker (fight Kade's Crownbreaker, hold three waves at Ore Crown, or seal the manifests as evidence and run the Crown corridor to a hearing: the lost convoy was sent onto the rocks by a customs directive, not raiders; 10,000 Cr, `shipyard.authorization`, `unlock.pale`, the Helix permit). Engine fixes: a lost convoy re-forms while a mission needs it; `grantBuilding` falls back to the first claim; `sell` objectives may name substitutes. Content tuning: the manifest run moved to Narrow Crossing and slowed so a starter Kestrel with a cargo rack can fly it; Crown Watch's alloy and plate demand raised (a fleet route stalled because station stock never recovers). Reward mappings: no shipyard exists (the authorization is a flag), Pale is not built (the lane's beacons are dark), "larger ship plans" is the Helix permit.

**M5-ART-02 PixelLab batch 2** (owner-approved, cap 400): 12 portraits for the Kepler cast (Rook ×4, Varga ×2, Banda ×2, Achterberg ×2, Zekk ×2 expressions) and the title key art (`scene.title.keyart`: the Kestrel against the ringed giant over Dock Nine, the menu side left clear); **16 calls, 181 subscription generations** (7,447.7 → 7,266.7); raw results with sidecars, one provenance record per asset, `art/provenance/pixellab-m5-art-02.md`. Expression tags for the new speakers (Rook's re-tagged onto chapter 4's rewritten conversation at the merge). **PixelLab terms still not recorded.**

**M4-13 combat depth** (schema **17**, v16 fixture written by the 686bcf9 build, `combat-depth.test.ts`, 33 tests; `content/combat.json`, `src/domain/systems.ts`, `src/content/editions.ts`, `tools/balance/ttk.ts`): damage types (kinetic, energy, ion, explosive) against shield and hull resistances and armour, capped per the masterplan (type 50%, armour 60%, total 75%, at least one point); shield capacity, recharge and delay from modules; heat 0–100 shared by guns and mining tools (80% output from 80, locked at 100 for 3 s, resume below 70; cooling by hull class); subsystems knocked out by every 30% of hull lost (engines, weapons, shield generator; 5–6 s, never permanent); missiles flown as simulation objects and point defence that shoots them down; the phase screen (`ActivatePhase`, PHASE on the HUD). Nine new modules (railgun, missile rack, plasma lance, shield booster, armour tile, adaptive plating, point defence, thermal sink, phase screen) and generated Efficient / Heavy-Duty / Precision editions (42 modules in all; no edition is a pure upgrade; slot sizes by hull class), sold chapter by chapter. A missile raider; enemy defences and kits. The Breaker and the Crownbreaker retuned to boss length (Breaker 5–8 min with the chapter 3 fit, Crownbreaker 3–6 min). Workshop: six headline stats and a folding advanced view; HUD heat bar, alerts and PHASE; a defence line on the target card. Nine procedural candidate module kits that snap onto anchors; shimmer, sparks, trails, tracers, vents and phasing effects (Reduce motion respected). Saves made mid-fight before the retune have hostiles capped to the new maximum on load.

**M5-AUDIO-01 PixelLab music and sound effects** (owner-approved, cap 800; `audio/pixellab/`, `audio/provenance/`, `tools/audio/{clean,build}.ts`, `src/audio/{samples,sample-voice}.ts`, `src/platform/audio/sample-bank.ts`, `tests/unit/audio-samples.test.ts`): four regional themes (Anchor of Home, Cinderlight, Driftwood Stars, Kepler's Ledger), each a calm take with tension and combat restyles of the same melody made into seamless loops (mood changes crossfade at the same point of the loop), the title theme (calm and tension) and the story theme; 55 one-shot effects (42 replacements of the most-heard synthesised cues and 13 for combat depth: missiles, point defence, railgun, plasma lance, shield resistance, armour deflection, overheat and cool-down, subsystems, the phase screen) and 8 loops (mining beam by ore, engine, heat vent, deep scan). **116 calls, 318 subscription generations** (7,266.7 → 6,948.7). Offline cleaning with ffmpeg (trims, fades, one linear gain; music at −16 LUFS; loop seams measured), raw takes unmodified with request sidecars (about 100 MB in git; 49 unpicked music takes kept out of git), one provenance record per file. The engine loads effects after the first touch and a region's calm take on arrival (tension and combat when danger first asks); the synthesised recipe plays whenever a sample is missing, slow or undecodable. Kept synthesised: the title sting and start, the intro beats and the Klykk language phrase. The audio session stopped at a usage limit after generating the combat cues; the coordinator cleaned, recorded and wired them with the session's own tools and method (one tool change: an optional per-recipe peak target, because one MP3 overshot the ceiling). **Nobody has listened to any of it; PixelLab's terms for audio are not recorded.**

**M4-10, M4-12, M5-F1, M5-F2 (e2e and HUD)**: the capture plays chapter 3 by touch after chapter 2 (3.1 by registration with a trade run read off the Trade tab, 3.2 by surrender with the ion cannon, 3.3 by negotiation with a save and reload by touch in the middle, and the Breaker's telegraph and leash on their own page), with planned flights through the dense sectors and deadlines in game time. Edge markers slide along the screen edge to stay clear of every HUD box the HUD measures; the target card moves off its target and shrinks when every place is covered (`src/ui/hud-layout.ts`). PIP's talk line follows undocking; station names stay on one line beside the coach card. The earlier hit before the Ember vent rim is an ordinary raider from the raid schedule (a hit log now names every drop in shield or hull). Found and fixed on the way: a fleet ship's sale anywhere dropped the player's held stick in flight (`src/application/panel-events.ts`).

Integration (coordinator): Rook's conversation conflict (chapter 4's text kept, batch 2 expressions re-tagged); the chapter 4 content test now expects the Kepler portraits and validates every chapter 4 expression tag; combat merged clean on top of chapter 4; the two QA hooks in `main.ts` (HUD boxes, music source) kept side by side; both agents stopped at a usage limit, so the coordinator finished the audio addendum and committed the e2e evidence from the agent's passing run (ok in 1,672 s on the e2e branch with chapter 4 and combat merged).

Verified: `npm run check` (**575 tests**), `npm run build`, and `npm run qa:capture` ok in 1,641 s on the fully merged code (title and intro, chapters 1–3 by touch, every scenario; 78 recorded samples rendered in Chromium with continuous loop seams, loudest peak −1.7 dBFS); before that, the e2e branch passed in 1,672 s with chapter 4 and combat merged. Earlier, each agent looked at screenshots from the built game (`docs/testing/evidence/m4-09a`, `m4-09c`, `m4-09d`, `m4-13`, `m5-art-02`).

Not verified: chapter 4 played by touch (the capture does not cover it yet, M4-14); anyone playing it or listening to the music and effects; whether missiles and kits read at phone size; balance on devices; PixelLab terms for images and audio.

---

## 2026-11-28 — agent batch 3 (M5): intro, portraits, tutorial, living planets

Owner: "satellites should be much more massive … colour dynamics … conceptualise interactions with planets … a really cool intro sequence, start menu, introduction to the game … portraits using PixelLab … a full-fleshed tutorial … large budget". Four agents in worktrees; a container restart stopped the art agent after generation, so a fifth agent integrated its files without new generations.

**M5-SKY-01 living sky** (`src/render/sky-body.ts`, ADR 0002, `tests/unit/sky-body.test.ts`): every sector's giants, moons and suns rebuilt at native size (radius 88–300 px against a 270 px view; were 5–56) and animated by one pure model: band drift, storms, ring particles, palette-cycled aurora/limb/corona, a slowly moving terminator. Frame 0 is compiled and hashed; later frames render within a 5,000-pixel-per-frame budget, uploaded from typed arrays; Reduce motion stops sky time. Scene update per frame rose from ~0.16 to ~0.4 ms mean (headless; phone unmeasured). Concept paper `docs/design/planet-interactions.md` (owner decisions listed there).

**M5-INTRO-01 title and story intro** (`src/app/front-end.ts`, `src/render/{cinematic,intro-scenes,intro-script,wordmark,cover-fit}.ts`, `src/ui/{title.ts,front-end.css}`, `src/application/save-summary.ts`): boot beat, animated title with a palette pixel wordmark, start menu (Continue summary, New game with confirmation, Settings, Story, Credits, version), a six-beat skippable and replayable intro on its own Canvas 2D (the game loop sleeps behind it), handing to the unchanged new game with PIP's line; title theme and story theme; `?e2e=1&intro=1` exercises it. Side fix: the pause menu's New game now rebuilds the scene when the save was in another sector.

**M5-TUT-01 tutorial** (`src/application/coach.ts`, `src/ui/coach.{ts,css}`, `tests/integration/tutorial.test.ts`, schema **14** with two v13 fixtures): the onboarding as PIP's coach card with exact highlights (drag hint, rock brackets, MINE, DOCK, Trade/Sell all, Workshop/module/slot, Undock/Brrk/TALK), success beats, never blocking input; 22 just-in-time lessons, triggered by state, learned by doing or dismissing, never repeated; a Hints device setting; a coaching-only replay; a Lessons page in the journal.

**M5-ART-01 PixelLab art** (owner-approved batch; `art/pixellab/`, 33 provenance records, `content/portraits.json`, `src/ui/portraits.ts`, `tests/unit/portraits.test.ts`): 28 portraits (9 characters, 2–4 expressions each, identity kept across expressions) and 5 intro scenes; 34 API calls, **406 subscription generations** (of ~7,879 remaining before the batch); raw results kept unmodified with request sidecars; compile gates on size, hard alpha, colour budget and a provenance record. Portraits appear in dialogue (expression per line, 31 tags), the journal transmission list and replay, and PIP's coach card; the five scenes replace procedural beats 1–5 (procedural fallback kept). No title key art was generated (the title stays procedural). **PixelLab terms/licence snapshot not yet recorded** (masterplan §09.1).

Integration (coordinator): settings conflict in `main.ts` (the intro moved settings into `panelsSettings`; the tutorial's Hints toggle added there); accepted one e2e measurement change (the Ember vent-rim burn is now measured from the frame the ship enters the heat, because a shield still recharging from an earlier hit could out-climb a short burn; the source of that earlier hit is not identified).

Verified: `npm run check` (**406 tests**), `npm run build`, `npm run qa:capture` ok in 842 s on the merged code (title → New game → all six beats → PIP; Continue; chapters 1–2 by touch with the coach card and portraits). Screenshots: `docs/testing/evidence/m5-art/`, `docs/testing/evidence/m1/80–91, 70–71`.

Not verified: anyone hearing the new themes; a person playing the coached onboarding (the five-minute novice test still needs real people); real devices (sky cost on a phone); PixelLab commercial terms.

---

## 2026-11-28 — agent batch 2: the Drift, chapter 3 mechanics, chapter 3, chapter 2 by touch

Owner: "deploy the next level of agents … producing a completely integrated game for the next portion". Two phases: three agents in parallel (world, mechanics, e2e), then one agent wrote chapter 3 on the merged result; the coordinator merged, integrated and verified.

**M4-06 the Drift** (`tests/integration/drift.test.ts`): `system.drift` with `sector.drift.freeport` (Freeport Compact station `station.drift.freeport`: widest dock ring, best broker, cheap carbon/quartz/salvage/boarding charges, pays dear for water ice, copper and coolant), `sector.drift.broken-armada` (nine named derelicts, four solid; a boss clearing `clearing.graveyard-core`) and `sector.drift.glass-shoal` (quartz and carbon fields). Lane Slag Fields ↔ Freeport (1 fuel cell) locked by `unlock.drift`, set by 2.3's reward; saves that already finished 2.3 get it on load (flag rewards of completed missions are filled in, flags only). New: carbon ore (25) and quartz crystal (40) with candidate rock sprites, three Drift backgrounds (new `static` and `derelicts` generators), a candidate Freeport station sprite, the "Driftwood Stars" theme (peaks measured, not listened to), field `clearings`, ore legend entries. Fixed on the way: pirate toasts named Dock Nine everywhere; rocks generated at −0 did not round-trip.

**M4-07 chapter 3 mechanics** (`src/domain/trade.ts`, `src/domain/encounters.ts`, schema **13**, fixture `save-v12-shale-raider-after-trading.json` written by the 0.21.0 build; `chapter3-trade.test.ts`, `chapter3-encounters.test.ts`): remembered prices per station (`marketMemory`), a Trade tab with the best known run and full-hold profit, station brokerage reduced by flags (raised by bad standing); objective kinds `trade`, `buy`, `dock`, `acquire`, `encounter`, `sell` by station; surrender (`OfferSurrender`, TERMS on the HUD; −4 standing instead of capture's −10); vacant wreck recovery (`RecoverWreck`, TOW); scripted encounters sharing the one enemy slot, with leash retreat and phase checkpoints; the Breaker (Kade's flagship: broadside, ram-cannon with a telegraph and danger ring, last stand); licences on buildings and recipes; a smelter and chemical plant with alloy plates, nickel and volatile ice (no sources yet: Kepler and Pale); `pay` and `grantHull` effects.

**M4-08 chapter 3** (`chapter3.test.ts`, 13 conversations): 3.1 Freeport Passage (Sorrel Vane; 600 Cr cross-hub profit; register for 300 Cr, brokerage 6% → 2%, or Vess Nine's terms: an Armada manifest, two boarding charges and a cheaper Kade deal; 4,000 Cr and four fuel cells; the trade rules), 3.2 A Ship Without a Captain (Mara; ion cannon; a damaged Jackal in the Shoal: board it, take its surrender for 1,500 Cr, or tow the vacant Dazzle; 3,000 Cr and a boarding pod), 3.3 Broken Armada (three seals; Kade's share: fight the Breaker, pay 40 carbon or credits, or the dark-lane bypass and a deep scan; the Ninth Hour's credentials; 5,000 Cr, smelter and chemical licences, `unlock.kepler`, a Sifter or two pulse lasers). New choice requirement `standing`, contact-pointing flag objectives, markers for every new kind that follow the chosen route. Fixed: a save made mid-trade-objective was refused on load (the game would have started fresh).

**M4-05 e2e**: the capture script finishes 1.3 and plays all of chapter 2 by touch (bay, two Union drones, the Cinder lane, Tikk, Dory's rescue, the recon route through the vents, a leased Burro fitted and crewed, the first fleet load), checking every reward to the credit; harness flakes fixed (coasting arrivals, distance-based flight deadlines, raiders on the way); prepared-save scenarios run alongside the campaign; `QA_PORT` (browsers block 4190).

Integration (coordinator): three-way merge of the art hash file (every sprite hash kept; only the packed atlas re-promoted); a v12 save loaded while docked missed goods the Drift newly listed at that station (fixed narrowly: listed goods join the docked station's memory, so saves still round-trip exactly); `.gitignore` now ignores `node_modules` symlinks; the e2e expects chapter 3 to start after chapter 2.

Verified: `npm run check` (**351 tests**), `npm run build`. `npm run qa:capture` on the final build: ok in 778 s and again in 767 s (chapters 1 and 2 by touch, chapter 3 starting after them, every earlier scenario). One earlier run on the pre-chapter-3 build timed out waiting for Ivo's call: the script mined "16 units of cargo" before claiming, and leftover silicate could leave the refinery short of the sixteen ferrite ore its twelve plates need (a harness flake; the script now mines sixteen ferrite ore and says why if the call never comes). Agents looked at Freeport, the Armada, the Shoal, maps, the Trade tab, TERMS/TOW, the Breaker's telegraph, Sorrel's and Kade's conversations and the journal routes in screenshots.

Not verified: chapter 3 by touch (unit and integration tests only); anyone playing chapters 1–3; the music (measured, not heard); real devices. **Balance notes for the owner** (nothing retuned): station stock never recovers, so repeated hauls collapse (a third carbon hold lost 497 Cr); goods carried *into* the Freeport lose money; 3.1 asks 600 Cr profit and pays 4,000 Cr; 3.3's fight route also pays the Breaker's 2,500 Cr bounty; boarders may buy a pod and then receive one; the Breaker fight lasts about 2 minutes (masterplan 5–8) because only the first fitted weapon fires.

---

## 2026-11-28 — parallel batch: M4-02 chapter 2, M2-05b bottleneck panel, touch and transmission replay

Owner: "deploy agents to keep going". Three agents worked in separate worktrees; the coordinator merged, integrated and verified.

**M4-02 chapter 2, Let the Machines Work** (`content/missions.json`, seven new conversations, `tests/integration/chapter2.test.ts`): 2.1 More Than One Pair of Hands (Ivo; granted drone bay; two Union drones arrive with the bay, or their price when the cradles are full; deploy a miner and a hauler; one drone delivery; 1,200 Cr), 2.2 The Ember Run (Brrk's call opens by how you paid him in chapter 1; Tikk-of-Two at the Foundry Exchange; Dory Kask stranded by a vent: rescue with 10 coolant for Belt Union standing or take her 30-copper pod; then deliver 80 copper in two loads or the recon route: the scorched hauler's beacon and two vent rims inside the heat; 2,000 Cr, +5 Klykk Mutual, survey scanner or Mk II laser), 2.3 Second Seat (Mara; any second hull by broker, capture or a one-time 1,500 Cr Burro lease; a captain; a mining job; one load sold; 2,500 Cr). Engine: alternative **routes** within a stage; objective kinds `drones`, `ships`, `captains`, `fleetJob`, `delivery`; effects `grantBuilding`, `giveDrone`, `giveCargo`, `giveHull` (the last two dialogue-only, validated against the check the player sees); choice requirements `credits`, `space`, `berth`; contacts can leave by flag; transmissions open at flag-chosen nodes; **command points follow the campaign chapter** (masterplan table). Save schema unchanged (12).

**M2-05b bottleneck panel** (`src/domain/colony-flow.ts`, `tests/integration/colony-advice.test.ts`): the colony sheet names the real blocker and a specific fix (power deficit → solar array; full storage → depot; missing input → unload, assign or buy a miner, or build a bay), previewed with the Build/BuyDrone commands' own blocker functions (now shared helpers `buildBlocker`, `freeSockets`, `droneBuyBlocker`) and never bought for you; a Show button scrolls to and outlines the row. A collapsed Flow view: per-resource in/out/net per minute, storage trend, power. The forecast is checked against simulated ticks (the refinery exactly over 60 s; drone round trips exactly one forecast apart).

**Touch and replay**: a quick touch starting on the stick side never clears the target but still selects an object it lands on (pure `resolveTap`, mirrored too); the first tutorial hint names the stick's side; the journal lists heard transmissions with a read-only replay of the answers given (no command, no state).

Integration: one import conflict; one cross-branch bug found and fixed by the coordinator: the replay started at a dialogue's default opening, but chapter 2's transmissions open at flag-chosen nodes, so Brrk's Ember Run call replayed a line the player never heard (fixed: replay from the opening actually answered; tested). Agent worktrees are ignored by ESLint (they live under `.claude/worktrees/`).

Verified: `npm run check` (**286 tests**), `npm run build`. `npm run qa:capture` (ok in 378 s on the merged build: chapter 1 by touch, the colony steps with the new bottleneck panel, and every earlier scenario). Agents looked at the bottleneck panel, Flow view, mirrored hint and transmission replay in screenshots.

Not verified: chapter 2 in a browser by touch (the e2e stops in chapter 1.3), anyone playing either chapter, balance of the two Ember Run routes, real-device touch.

---

## 2026-11-28 — ticket M4-01: missions and chapter 1 (A Ship and a Claim)

Goal (masterplan §15 M4, §12.4 mission grammar, v1.0 §10 chapter 1, Part I §06.3 onboarding): the campaign starts. A data-driven mission system and the three chapter 1 missions, written in full.

Changes:
- **Engine** (`src/domain/missions.ts`): missions are stages of reusable objective nodes (flag, sell, mine, reach, carry, claim, build, produce, salvage, destroy), optional objectives, stage effects, rewards applied once by mission id, auto-start on prerequisites. One effect whitelist (`applyEffects`) now serves dialogue choices too, with new effects (start/pin mission, transmission, take cargo, give storage/module/supply, raid). Dialogue choices can require goods or a flag and say why when they cannot be picked; dialogues can open at a node chosen by flags.
- **Content** (`content/missions.json`, five new conversations): 1.1 Broken Contract (PIP; the five-minute onboarding's actions, optional calibration buoys; 300 Cr and a repair kit; PIP then offers the first free choice), 1.2 The Empty Rock (Mara Venn arrives in her tug; the survey skiff Tallow; a raider comes; 15 silicate; the claim deed and a choice of laser; 450 Cr), 1.3 Hollow-17 (Ivo Serrat; survey three socket sites, claim, solar, refinery, depot, 12 plates; 900 Cr, 20 plates, the Cinder lane opens).
- **Locks as data**: the first claim needs the deed; the Cinder lane needs the Hollow-17 registration; Mara appears with her job. Each lock carries the sentence the player sees.
- **UI**: the HUD strip follows the pinned mission after onboarding (with counts); a Journal in the menu (pin/unpin, objectives, reward, what is done); a COMMS button lights up with waiting transmissions; mission waypoints blink in space with edge chevrons and a flag on the sector chart; locked dialogue choices show their reason; the repair kit is used from the menu. New cues: comms incoming, comms open, PIP chirp, objective done, mission complete.
- **Onboarding**: the tutorial now ends after Brrk (Part I §06.3); claim, build and refine are taught by mission 1.3.
- **Saves**: schema 12 (`missions`, `comms`, `supplies`), migration 11 → 12 with a v11 fixture written by the previous build; content validation refuses prerequisite cycles, unknown references, unstartable missions, all-optional stages and deliveries that take goods without requiring them.
- Raids keep coming only once there is a claim (as before); a mission can call a single raid earlier.

Verified: `npm run check` (**244 tests**, 18 new in `missions.test.ts`: the whole chapter through commands and ticks, rewards once, the carry rule, locks, comms, supplies, save round trip, the v11 migration paying the opening once, validation), `npm run build`; screenshots of the comms button, PIP's transmission, the journal, a waypoint chevron, a locked choice and the chart flag looked at. `npm run qa:capture` (ok in 384 s): chapter 1.2 played by touch (COMMS from PIP and Mara, Mara at her tug, the raider at the Tallow fought with the autocannon, salvage, 15 silicate, hand-over, +450 Cr, deed, Mk II laser) and 1.3 through the survey, the claim, three buildings and the first plates counted. Found and fixed on the way: an arriving raider did not take the selection from a contact, so the toast said ATTACK while the button showed a disabled TALK (raiders now take the selection unless you are mining or deep-scanning); the e2e autopilot could tap the stick and clear its own target (a player-facing version is recorded in NEXT).

Not verified: anyone playing the chapter, its pacing (masterplan: 0–1.5 h) or whether the jokes land; portraits (placeholder frames); the writing has had no narrative-editor pass.

---

## 2026-11-28 — quality pass 4: accessibility and performance

Goal (masterplan §12 accessibility, §14.1 performance budgets): readable text for more players, information that never depends on colour alone, and a measured frame-time baseline in the busiest scenes.

Changes: a **Text size** setting (Normal, Large ×1.15, Largest ×1.3) that scales the HUD, panels and dialogue through one CSS variable, stored on the device; the objective line is positioned in text units so it follows the status plate; an **ore legend** on the sector chart (colour swatch plus name); light per-frame instrumentation in the flight scene (simulation steps, scene update, frame interval, ring buffer of 900 frames, read only by the e2e probe `beltbornTiming`); a performance scenario in `npm run qa:capture` that flies through The Shale (the densest field) and the Ember Ring vents and writes `docs/testing/evidence/performance.md`.

Results (`docs/testing/evidence/performance.md`, about 500 frames per scene, two runs compared): frame interval p95 16.7 ms in both scenes at the browser's 60 Hz pacing; one run had no dropped frames at all, the other dropped about 1% of frames to 25 ms in The Shale while every timed part of our own work stayed under 1.3 ms in those frames, which points at the shared container rather than the game; simulation p99 0.2 ms (budget 4); scene update p99 0.4 ms, worst single frame 4.6 ms in Ember Ring (budget 3 for UI-side work, so one frame over); Phaser draw p99 0.5–0.8 ms CPU side (budget 9, GPU time not measured); JS heap 21–25 MB (budget 350 MB for the whole app); cold load 0.6 s from a local server with the save on the device (budget 8 s). On this machine there is roughly a tenfold margin; a midrange phone is several times slower, so the margin is expected to shrink, and only a device run can say by how much.

Verified: `npm run check`, `npm run build`, `npm run qa:capture` (ok in 308 s; two earlier runs failed on the harness bug below, not on the game); Text size at Largest looked at in a screenshot (no overlapping plates); the ore legend looked at on the Shale Belt chart. Found and fixed in the harness: the autopilot helper could brake short of a target with a fast hull, which pushed one later tap to the top edge (now closes the gap from rest); the off-screen guard now names its caller.

Not verified: any real phone or tablet (the budgets in §14.1 are device budgets; headless software WebGL on a shared container is only a regression baseline), screen readers, Dynamic Type or OS font scaling in a native wrapper, colour-vision review of the in-flight rock colours by a person.

---

## 2026-11-28 — quality pass 3: balance harness and findings

Goal (masterplan §13.2): measure the economy with seeded scripted agents before anyone tunes it.

Changes: `tools/balance/` (agents that play the real game through commands and fixed ticks: miner, contractor, colonist, hunter; seeds vary reaction time, favourite ore and risk; a stuck-aware autopilot; a ship ladder up to the Titan), `npm run balance` (100 seeds × 4 agents × 90 minutes in about 90 s on 4 threads), `docs/balance/runs.csv` (every run, with commit and content hash), `report.md`, `net-worth.svg` (validated palette, direct labels), and `FINDINGS.md`.

Findings (details and proposals in `docs/balance/FINDINGS.md`): an attentive pilot progresses about ten times faster than the masterplan's campaign pacing (second ship at 5–6 minutes against hours 4–5; 21–25k Cr/hour early against 1.5–3k); a colony with drones is the strongest path (~38k/hour); a pirate hunter earns ~2k/hour, so combat is not yet a career; 0 tows in 400 runs, so combat is not yet dangerous; contracts add about a fifth; the Dock Nine field runs out after 40–50 minutes by design. **No numbers were changed**: the fixes alter values the masterplan states and need the owner's decision.

Verified: the harness runs clean on all 400 runs; the agents were debugged against traces (a ship wedged between rocks, contracts sold before hand-in, identical draws for neighbouring seeds) before the sweep was trusted. Not verified: any human pacing; the bots never leave Dock Nine, so numbers after ~50 minutes understate what is possible.

---

## 2026-11-28 — quality pass 2: game feel

Goal: hits, kills, docking and earnings that feel like something happened, without ever changing the simulation, and with a way to turn the motion off.

Changes (render and HUD only): camera shake scaled to the event (a hull hit 1.5 px, a kill 2.5 px, being towed 4 px, docking and boarding 1 px), in whole pixels from a fixed pattern so the pixel grid stays crisp; your ship flashes on a hull hit and a pirate flashes when your shots reach its hull; a pirate now breaks up in a stepped palette fireball with two late secondary blasts, flying hull plates and embers, then smoke that thins out over about 1.5 s; a ring pulses from the station when you dock; credits pulse green up and red down, and cargo pulses as ore comes in. A **Reduce motion** setting in the menu (defaulting to the device's reduced-motion preference) removes the shake and flashes and turns the pulses into a colour change only.

Verified: `npm run check` (225/225), `npm run build`; a scripted frame sequence of a pirate being destroyed at phone scale, looked at frame by frame (the first version read weakly at 1x: a 70 ms flash nobody would see, tiny debris and navy smoke on a navy sky; reworked); `npm run test:e2e` (ok in 287 s; the Reduce motion toggle applies at once and is remembered). Found and fixed in the harness: a prepared save could be overwritten by the throwaway page's own autosave as it closed (an intermittent e2e failure); prepared saves now go into both slots.

Not verified: how it feels in the hand on a phone; whether the shake is too much or too little is a human call.

---

## 2026-11-28 — quality pass 1: sound (owner: "go with triple A standards")

Goal (masterplan §9 and §11 for sound): the game was silent. A full audio layer with prototype synthesis, mixed and measured, following the masterplan's audio rules.

Changes: `content/audio.json`, an audio manifest with 44 cues, 7 loops and 2 regional themes ("Anchor of Home", "Cinderlight" with Klykk counting clicks), each with its volume group and licence (original prototype synthesis); `src/audio/` (manifest validation; `routing.ts`, which decides from game events and state alone, with an exhaustive switch so a new event type does not compile until it has a sound decision; loops for engine, four mining textures by ore, heat vents and deep scan; weapon cadence per weapon; music mood calm/explore/tension/combat with debounce; a tracker-style sequencer); `src/platform/audio/web-audio-engine.ts` (context created on the first touch, suspended in the background, music/effects/ambience/dialogue groups plus mute into a hard limiter; music layers crossfade 1–4 s and never restart; offline renderer and WAV export for QA); a Sound page in the menu with four sliders and mute, remembered on the device; quiet navigation sounds; an "invalid" sound for refused commands.

Mix: the first render had the music as loud as the explosions; music now sits about 5 dB under the loudest effects, and the quiet sounds (autocannon, ferrite mining, Klykk chatter, salvage) came up. Levels for every cue are in `docs/testing/evidence/audio-levels.md`; loudest peak about -1.7 dBFS (masterplan: below -1).

Verified: `npm run check` (**225/225 tests pass**), `npm run build`, `npm run test:e2e` (ok in 289 s): in Chromium, 49 cues, loops and music layers rendered through the game's mix chain, loudest peak -1.7 dBFS, none silent; audio stayed off until the first touch, then started; the Sound page's mute was remembered. New tests: every cue the code asks for exists and every cue is used; UI cues are shorter and quieter than combat; every open system has a theme; bars are deterministic, stay inside the bar, and every melodic note is in key; the progression loops seamlessly; moods change only after holding and a flicker resets the wait; loops follow state (silent docked or paused, texture by ore, vent inside a vent); the weapon sounds only while really firing in range; the mood reads the situation.

Not verified: **nobody has listened to it.** The levels are measured; whether it sounds good is a human judgement (masterplan: listening pass on phone speakers and headphones). No phone was tested either. This is prototype synthesis: the masterplan's 35-track score and final effects need an owner-approved source.

---

## 2026-11-28 — M3 language prototype: Clicktrade

Goal (masterplan v1.1 §4 and §12.2): translation as an exploration mechanic: twelve phrase groups, four fluency ranks, varied sources that cannot be farmed, glyph tokens with an immediate translation, a codex, and fluency that adds favours without ever gating what you need.

Changes: `content/languages.json` (Trade Basic, known; Clicktrade, the Klykk language, with twelve phrase groups, one per masterplan category, each with glyphs, meaning and a hint; three utterances with a translation authored for every rank); `src/domain/language.ts` (knowledge as a set of phrase ids per language, idempotent learning, ranks at 3/7/12, `translate`, favour-clause bonus); sources for all twelve: Brrk's friendly exchange (greeting) and two lesson nodes (intent, apology, idiom), the Clicktrade primer at the Foundry Exchange (number, resource, bargain; 400 Cr), radio chatter picked up by a pulse near the exchange (location), a maintenance log on the cold crucible (technical, on salvage or deep scan), a warning beacon on the scorched hauler (warning), and the first and third Foundry jobs (honorific, formal pact); favour clauses on Klykk jobs pay +5/+10/+15% at conversational/fluent/specialist; save schema 11 with v10→v11 migration (fixture `save-v10-docked-in-cinder.json`; a save that already met Brrk keeps the greeting). UI: the exchange hails you on its Jobs board in glyphs, known ones lit, with the translation your rank allows; the clause line says what it pays or that you cannot read it yet; a Codex in the menu with every phrase learned and a hint for each one still missing; toasts for new phrases, new ranks and radio chatter.

Verified: `npm run check` (**215/215 tests pass**), `npm run build`, `npm run test:e2e` (ok in 277 s): from the v10 fixture the Foundry Exchange hailed in glyphs with "Clicks in pairs. A greeting, probably."; the 400 Cr primer made the pilot conversational, the hail then read "Hello. This is the exchange. We have offers." and the job showed its +23 Cr clause; the Codex listed four phrases with hints for the rest. New tests: every one of the twelve phrases has a source in content; learning is idempotent and ranks change at 3, 7 and 12 with events; each rank shows its own authored translation; Brrk teaches four phrases, once ever; the primer teaches three once and is refused after; chatter is heard once; the crucible log teaches on salvage; jobs teach on the first and third completion; clause pay is exactly the shown bonus; the codex shows hints; knowledge round-trips, bad knowledge is refused, and v10 migrates.

Not verified: human play, devices, CI. Not built: the other eight learnable languages; Ancient Meridian codes (a separate research track); clarification requests in dialogue; an auto-translate toggle.

---

## 2026-11-28 — ticket M3-07: the second system, Cinder

Goal (masterplan §3 map table and NEXT): Cinder with three sectors, a lane from Anchor and fuel cells.

Changes: Cinder opens on the Reach map with Foundry Exchange (hub), Ember Ring and Slag Fields, each with its own field, rich clusters, landmarks, raiders and a new candidate background (red star, red and ochre dust, a rust giant, a brass ringed giant; deterministic generators, no paid art). The Foundry Exchange is a Klykk Mutual station with its own candidate sprite (three-fold: hex core, three jointed arms, brass joints, amber lamps, per the Klykk design language), market, workshop, hangar, broker and contract board. The Cinder Lane in Shale Belt joins the two systems; lanes cost one fuel cell each way (sold at both stations; gates inside a system stay free, as the masterplan asks), and a lane jump plays a longer transit. Heat vents (`hazards` in sector content): inside one the ship burns at the vent's rate, shields first, with no recharge; losing the hull there is an ordinary tow to the Foundry Exchange. Vents are drawn in flight, at true size on both maps, and pinged by the scanner. Content checks: lanes must cost fuel both ways, local gates never; vents may not sit on stations, gates or sector starts. Old saves gain the new station's market and newly listed goods on load (content growth, no schema change).

Found and fixed: adding a station broke **every existing save** ("market data is missing"), now handled by filling content defaults on load; the system map drew the inter-system lane as a line to a sector not on the map; the e2e script read the HUD course line one frame too early.

Verified: `npm run check` (game data: 9 resources, 6 sectors in 8 systems; **205/205 tests pass**), `npm run build`, `npm run test:e2e` (ok in 278 s): by touch, JUMP · 1 FUEL at the Cinder Lane burned one cell after the long transit; flew to the Foundry Exchange; the system map showed Cinder; flying into an Ember Ring vent burned the shield from 60 to 47. Looked at: the Foundry Exchange, the vent, the Cinder map. New tests: Cinder open with three sectors; lane fuel both ways and no fuel inside systems; courses route across the lane; no fuel, no jump (and the button says why); exactly one cell burned with a LaneJumped event; the Foundry Exchange is Klykk Mutual, sells fuel and offers Cinder work; vents report entry once, burn at exactly their rate from the shield, then the hull with no recharge, and appear on the map and to the scanner; a hull burned out in a vent is towed to the Foundry Exchange; a pre-Cinder save loads with the new markets and round-trips.

Not verified: human play, devices, CI; the Cinder economy (copper prices, contract pay) against Anchor; whether vents are readable at phone size. Not built: Cinder's story missions, its own enemy types (the masterplan wants "weak raiders": it reuses the Anchor ones), heat as a ship stat.

---

## 2026-11-28 — ticket M3-05: fleet orders

Goal (masterplan v1.0 §7 "Fleet automation"): send owned ships on remote jobs with rate, risk, cargo and expected outcome shown before you commit, persisting without repeated input.

Changes: `content/fleet.json` (command points by chapter, command cost and captain fee by hull class, trip timings, raid wear); `src/domain/fleet.ts`: command points (1 in chapter one: one light hull at a time), captains (500 Cr light … 5,000 capital), `planJob` shared by the command and the Hangar, remote mining of a sector's regional pool at the ship's laser rate, hauling colony goods to the home station, trips of out → work → back → unload with sales that move the station market like the player's, 2% hull wear per trip where raiders operate and an automatic return below 30%; commands `HireCaptain`, `AssignJob`, `RecallShip` (outbound ships turn round, others finish the trip); ships on a job cannot be flown or sold; nothing runs offline (masterplan: no remote trade while closed); `gateRoute` moved into the domain; save schema 10 with v9→v10 migration (fixture `save-v9-fleet-and-colony.json`). UI: command points and, under each parked ship in the Hangar, Hire captain → Jobs… → Assign (three taps), each job with units per trip, trip time, expected credits per trip and per minute, and its risk; status and Recall while working; toasts for sales and returns.

Verified: `npm run check` (**199/199 tests pass**), `npm run build`, `npm run test:e2e` (ok in 250 s): from the migrated v9 fixture, by touch, Hire captain cost exactly 500 Cr, the Jobs list put hauling the colony's plates first, Assign showed "Haul ferrite plates from your colony · outbound" with Recall, and the first trip sold 30 plates for +721 Cr about a minute later. Looked at: the job list opened below the fold, so it now scrolls into view. New tests: one chapter-one command point, so a medium hull cannot be assigned; captain fee, once only, refused when broke or away from the ship; a haul's exact trip timings, every unit accounted for between colony, hold and market, wear applied, next trip started; a parked Kestrel mines at its laser rate; a hauler cannot mine; recall turns an outbound ship round with nothing sold; a worn ship comes home and is refused until repaired; no progress offline; the Hangar shows command points, fee, job details, risk and status from the same functions; a job round-trips through a save; a job without a captain is refused; the v9 fixture migrates.

Not verified: human play, devices, CI; whether remote income competes with flying yourself (a hauler earns about 720 Cr per 52-second trip from 30 plates, limited by what the colony makes). Not built: wingmen and combat orders (follow, protect, engage), salvage and trade-route jobs, crew specialists, insurance, repairs for parked ships, chapters (command points stay at one).

---

## 2026-11-28 — ticket M3-02: active scanner pulse and deep scan

Goal (masterplan v1.0 §3 "Scanning and exploration"): an active pulse that reveals signal classes at 1,500 units on an 8-second cooldown, and a 2-second deep scan of a selected signal that reveals yields or wreck contents, with directional pings rather than pixel hunting.

Changes: `src/domain/scanner.ts` (pulse signals: wrecks, ruins, rich fields, hostiles; deep-scan rules shared by the command and the HUD; a per-tick deep scan that breaks on target change, range, docking or a jump); commands `ScanPulse` and `StartDeepScan`; uncharted wrecks and ruins a pulse finds become persistent `signal.<id>` places: "Unknown wreck signal" on the maps and the target card, with a violet edge marker; a deep scan charts a landmark and reveals its salvage (contents are now hidden until scanned or seen from salvage range), or reveals a rock's exact yield for the rest of the visit; save schema 9 with v8→v9 migration (fixture `save-v8-trusted-with-contracts.json`). UI: a Scan button with a recharge countdown, a sweep ring and four seconds of colour-coded pings, DEEP SCAN / SCANNING n% beside the main action, and a Target button on the sector map so off-screen signals can be selected.

Verified: `npm run check` (**191/191 tests pass**), `npm run build`, `npm run test:e2e` (ok in 190 s): by touch, Scan found the Patience 1,000 units out as an unknown wreck signal, the sector chart (from the minimap) offered Target, DEEP SCAN charted it in two seconds and the card read "Salvage: 150 Cr, 12 ferrite plates". The first attempt failed because the script opened the system map instead of the sector chart; the script was wrong, not the game. New tests: a pulse finds what is within 1,500 and marks only new uncharted landmarks; signals on the map and target card stay unnamed; cooldown, countdown label and docked refusal; a deep scan completes in exactly 60 ticks, charts the wreck (with a Discovered event) and shows its contents; it breaks on target change and range, and is refused from too far or when there is nothing to learn; a scanned rock's yield stays known until a jump; a deep scan in progress round-trips; bad scanner state is refused; the v8 fixture migrates with its contracts and board intact.

Not verified: human play, devices, CI; the masterplan's discovery log (first sightings, best finds, coordinates) and advanced scanners that expose concealed deposits are not built.

---

## 2026-11-28 — ticket M3-06: faction reputation with consequences

Goal (masterplan v1.0 "Factions and consequences", Part II §5): standing that changes what the world does, with warnings and a way back.

Changes: `content/factions.json` (the ten masterplan factions plus the scavenger crews), validated wherever content names a faction; `src/domain/reputation.ts`: the masterplan bands (hostile ≤ −60, restricted to −25, neutral, trusted from +25, allied from +60); every standing change goes through one function that emits `ReputationChanged` and, on crossing a band, `ReputationBandChanged`; a station's owner sets prices for modules, hulls and repairs (allied −10%, trusted −5%, restricted +10%, hostile +25%); trusted and allied pilots get an extra job on the board; a hostile owner offers no work; `MakeAmends` at the station pays 40 Cr per point to bring a restricted or hostile standing back to −24; destroying a pirate costs 2 standing with its faction (captures 10); hostile with a raiding faction brings its raids a quarter sooner. Docking, the commodity market and repairs are always available. UI: price note in Workshop and Hangar, band and Make amends on the Jobs board, a Standing sheet in the menu (local powers and anyone you have standing with, what the band does, the next threshold), and a warning toast whenever a band changes. No save-schema change: standing was already saved; saves naming unknown factions are now refused.

Verified: `npm run check` (game data adds 11 factions; **184/184 tests pass**), `npm run build`, `npm run test:e2e` (ok in 188 s): from a save with a hostile Union, the Workshop read "Belt Union: Hostile · prices +25%", every Accept was disabled, Make amends cost exactly 1,840 Cr and re-opened the board, and the Standing sheet listed the Union, Klykk Mutual, Red Wake and the scavengers. New tests: band thresholds and clamping; events only on real changes; module, hull and repair prices at five standings, identical between Workshop/Hangar and the charge; a hostile Union refuses work but still lets you decline; restitution price, result and refusal when not needed or unaffordable; five jobs when trusted; jobs, kills, captures and dialogue choices all change standing through the same events; hostile Red Wake shortens the raid timer by exactly a quarter, with the band warning; the standing sheet's rows and effect lines; unknown factions in a save are refused.

Not verified: human play, devices, CI; whether −2 per kill makes Red Wake hostile too fast or too slow over a campaign (about 30 kills); the masterplan's witnesses and jurisdiction, Freeport reconciliation (three jobs), pinning three factions and faction quests are not built.

---

## 2026-11-27 — ticket M3-04: contracts at Dock Nine

Goal (masterplan v1.0 "Repeatable contract system"): a contract board with real jobs and fair pay.

Changes: `content/contracts.json` with four templates (ore order, refined goods, raider bounty, survey charting); Dock Nine's board (four offers, Belt Union); `src/domain/contracts.ts`: deterministic offers (offer *n* at a station always has the same terms, so re-docking cannot reroll), no duplicate jobs on a board, surveys only of uncharted places, bounties only in sectors with raiders; holes refill after two offers are taken or declined; the whole board refreshes on return after 10 active minutes away; up to three accepted, never expiring; commands `AcceptContract`, `DeclineContract`, `CompleteContract` (hand in at the issuer: deliveries come out of the hold, bounties count raiders destroyed or captured in their sector, surveys need the place charted) and `AbandonContract` (−2 standing); Belt Union reputation +3 to +5 per job; save schema 8 with v7→v8 migration (fixture `save-v7-mid-boarding.json`); the decoder now walks one migration step at a time; a **Jobs** tab at the station; the first accepted contract is the HUD objective once onboarding is over.

Pay: deliveries 1.4–1.7× reference value for raw ore (masterplan: 60 copper, 1,080 reference, pays 1,500–1,800) and 1.5–1.8× for refined goods; bounties 320–460 per raider on top of the normal bounty; surveys 260–420, +120 outside Dock Nine.

Verified: `npm run check` (repo ok, 81 required paths; game data adds 4 contract templates; **173/173 tests pass**), `npm run build`, `npm run test:e2e` (ok in 205 s, every scenario including capture → broker and Jobs board → hand-in → HUD objective). New tests: the board is identical in every game; 30 boards' worth of offers stay inside their template ranges; a quick re-dock keeps the board, ten minutes away refreshes it; refill after two; the three-contract cap; deliveries take the goods and pay once (command replay is a no-op); bounties count only their sector and do not overshoot; surveys complete once charted; abandoning costs two standing; contracts round-trip through saves and tampered ones are refused; the v7 fixture loads mid-boarding, the capture completes after migration, and the board appears on the next dock.

Found and fixed (HUD): the objective strip overlapped the status box on a phone-width screen since M1 (visible in the first screenshot all along); it now sits in its own row under the status box. In the left-handed layout the status box was moved on top of the minimap; it now stays top-left. The toast no longer covers BRAKE now that a second action button exists.

Not verified: human play, devices, CI; whether a four-offer board is enough variety; contract pay against the drone economy over hours (no balance harness yet).

---

## 2026-11-27 — ticket M3-03: boarding and capture

Goal (masterplan Part IV §9.4): take ships instead of only destroying them.

Changes: ion cannon (strips shields, fills a disable meter at 2× its damage) and boarding pod at Dock Nine; boarding charges in its market; a disable meter on every pirate (engines and guns down for 20 s when it fills; a disabled ship cannot move, fire, recharge or flee); `src/domain/boarding.ts` with a deterministic contest (crew security by hull size + pod vs. the target's security × hull left × 0.5 if disabled + size penalty): at even odds certain, from 75% with a charge, below that impossible; a five-second link within 60 units, broken by range, shields returning, docking or jumping; commands `StartBoarding`, `CancelBoarding`, `SellShip` (ship broker, 25% of price × condition, at least half); captured ships go to the system's first station, damaged and empty, with −10 reputation with the owner's faction and no bounty; the Gnat as a capture-only hull; save schema 7 with v6→v7 migration (fixture `save-v6-shale-with-pirate.json`); BOARD / BOARD +CHARGE button beside ATTACK with its odds, ABORT while linked, "ENGINES DOWN" on the target card, a tether and progress ring, a darkened hull with ion sparks; Sell with a confirm tap in the Hangar.

Found and fixed: saves made outside Dock Nine with a ship parked at Dock Nine, or with the colony there, were **rejected on load** (the decoder looked only at the current sector's stations and claim sites). The new v6 fixture is exactly that case.

Verified: `npm run check` (163 tests at the time), `npm run build`, `npm run test:e2e` (ok in 206 s): by touch, the ion cannon disabled a skirmisher, BOARD held for five seconds, a Jackal at hull 200/250 went to the hangar with −10 Red Wake, then the broker paid exactly the quoted 2,796 Cr after a confirm tap. New tests: an ion cannon disables a skirmisher with most of its hull left, and a disabled ship holds still, holds fire and recovers after 20 s; an autocannon kills before it disables; boarding refused without a pod, with shields up, out of range or docked; a capture after exactly 150 ticks lands a damaged, empty Jackal at Dock Nine with −10 Red Wake and no bounty, and round-trips through a save; range, returning shields, cancel and docking break the link; marginal odds spend one charge; an untouched runner is too strong; same fight, same result; broker price and refusals; a sold ship's modules stay in the locker; the v6 fixture loads in Shale Belt with its parked Pipit and colony; HUD shows BOARD, odds, ENGINES DOWN and ABORT from the same functions as the command.

Not verified: human play, real devices, CI; whether captures (a Jackal sells for ~2,800 Cr vs a 350 Cr bounty) unbalance the early economy; the masterplan's "faction response" is only reputation so far (no consequences yet: M3-06).

---

## 2026-11-27 — the Anchor system: large sectors, gates, maps (owner request)

Goal: a whole solar system that is large and explorable, with a map to know what you are doing.

Changes: `content/systems.json` (eight systems and their lanes, Anchor open); three Anchor sectors with clusters, gates, landmarks and their own backgrounds (two new background compositions, a jump-gate sprite, planet/dust/sun generator options); `src/domain/world.ts` (parked sectors, generation on first visit, refresh, travel); commands `Jump`, `Salvage`; passive-scanner discovery; drones working their own sector while the player is away; pirates and towing in sectors without a station; save schema 6 with v5→v6 migration (fixture `save-v5-fleet-in-flight.json`); `src/application/navigation.ts` (maps, gate routing, course waypoints); minimap, Map button, map panel (Sector / System / The Reach), course HUD line and markers; the map pauses the game.

Verified: `npm run check` (repo ok; art 102 recipes / 128 hashes; game data 30 hulls, 3 sectors in 8 systems; **150/150 tests pass**), `npm run build`, `npm run test:e2e` (ok in ~171 s). New tests: three sectors at least the old Dock Nine's size with two-way gates; deterministic generation with clusters and clear space around gates; jump range and arrival; cargo, credits and fit carried across; parked rocks kept and regrown after 15 minutes; pirates do not follow through a gate; scanner charts a landmark once; salvage once, with range and space checks; Hollow-17 is solid; drones mine the home sector while the player is elsewhere, conserving every unit; a ship lost in Shale Belt is towed to Dock Nine; parked sectors round-trip through saves and bad parking is rejected; a v5 save migrates and can travel; gate routing and course waypoints; maps show only charted things. Play-through addition: Map → System → set a course to Shale Belt → HUD reads "Shale Belt via Shale Gate" → fly, tap the gate, JUMP → arrive under the blue giant → fly to the burned-out skiff (scanner charts it) → SALVAGE: exactly +220 Cr and 8 copper ore → open the sector chart from the minimap.

Found and fixed: the open map was rebuilt every 20 frames and flickered (caught by a blank screenshot); system labels crossed the star; the starting sector showed as uncharted.

Looked at: the system chart, the Reach, the sector chart after salvage, and arriving in Shale Belt. Not verified: human play, real devices, CI; whether the sectors feel too big or too empty; frame rate on a phone with 100+ rocks.

---

## 2026-11-27 — full roster: remaining heavy and capital hulls (owner: "keep going")

Changes: 10 new candidate hulls (Manta, Bastion, Nomad, Chimera, Leviathan, Dominion, Forge Ark, Worldbreaker, Mothership, Meridian One) plus the existing Reliquary in the catalogue: 30 hulls, matching the masterplan's original roster; Tern and Titan redesigned; capital size class; story-only ships listed locked; locked ships sorted last.

Verified: `npm run check` (repo ok; art 101 recipes / 119 hashes; game data 30 hulls; **135/135 tests pass**), `npm run build`, `npm run test:e2e` (ok in 135 s; art review flew 40 hull sprites). Looked at: the full catalogue sheet and the Dominion flying at phone scale. Not verified: human play, real device, CI; capital ships are unbalanced against everything (a 360k dreadnought vs a 140-hull pirate).

---

## 2026-11-27 — standardized ship catalogue (owner request)

Goal: many more ship types (common, raider, industrial) on one standard.

Changes: "Reach Standard Frame" rules in the design guide; `role` and `class` on every hull; 15 new candidate hull recipes (five parallel authoring batches, each with its own look-and-revise passes); 16 new catalogue entries from the masterplan roster (19 hulls for sale); filterable Hangar grouped by role; three rotating pirate types; a catalogue review sheet.

Verified: `npm run check` (repo ok; art 91 recipes / 109 hashes; game data 19 hulls; **133/133 tests pass**), `npm run build`, `npm run test:e2e` (ok in 123 s; art review flew 33 hull sprites). New tests: standard-frame hulls on the 4-px grid; every hull has a role, class and valid slots; industrial hulls slower and roomier than common ones on average; a five-tool Titan mines at 15 units/s with five Mk II lasers; every one of the 19 hulls can be bought, flown out and docked again; pirate types rotate in order; a scavenger skiff never flees and dies to the starter autocannon.

Looked at: `art/review/ship-catalogue.png` (whole set), the Titan flying at phone scale, the filtered Hangar. Not verified: human play, real device, CI; no balance testing of 19 hulls against the economy or pirates.

---

## 2026-11-27 — ticket M2-07: ship ownership and a second ship

Goal: own more than one ship, buy a second, switch between them, and keep each one's fit and damage.

Changes: hull catalogue fields (maker, price, description, speed, module-dependent sprites); Needle and Jackal in content and Dock Nine's hangar; fleet state (`activeShipId`, `shipName`, `hangar`, `nextShip`); commands `BuyHull`, `SwitchShip`; fleet-wide "fitted once" rule; hull-driven speed and sprites; save schema 5 with v4→v5 migration (fixture `save-v4-docked-damaged.json`); Hangar tab; ship name on the HUD.

### Verified

| Command | Result |
|---|---|
| `npm run check` | repo ok (67 required paths); typecheck; lint; art ok; game data ok (7 resources, 7 modules, 3 hulls, 4 buildings, 3 recipes, 2 drones, 11 tutorial steps); **127/127 tests pass** |
| `npm run build` | ok |
| `npm run test:e2e` | ok in 112 s |

New tests cover: buying at the listed price with an empty fit and numbered repeat names; the six-ship cap; switching both ways keeping each ship's fit and hull damage, with full shields after the hangar; a module fitted to one ship refused on another until removed; switching refused when cargo would not fit; stale fit versions refused across a switch; the new hull's speed cap, missing mining slot and collisions; hangar view blockers; a parked fleet round-tripping through a save; duplicate-fit, duplicate-id and wrecked-ship saves rejected; all five old save versions migrating (v4 keeps its damage and spare module).

Play-through addition: from a prepared docked save, by touch: Hangar → buy Needle → Fly this ship → Workshop: buy and fit a pulse laser (exactly 6,350 Cr in total) → undock and fly → HUD reads "Needle: hull 115/115" → reload: the fleet is intact.

Screenshots looked at: `docs/testing/evidence/m1/21-hangar.png`, `22-flying-the-needle.png`.

### Not verified

No human play, no real device, CI never run, no clean-clone run for this commit. The Needle and Jackal use candidate art and are untuned against the pirate and economy.

---

## 2026-11-27 — ticket M2-06: first pirate encounter

Goal: a first fight that can be won, fled from or lost without losing the game.

Changes: hull/shield on hulls; weapon modules (autocannon, pulse laser) with damage multipliers; `content/enemies.json` and a sector threat; `src/domain/combat.ts`; commands `SetFiring`, `Repair`; firing stops on retarget or docking; save schema 4 with v3→v4 migration (fixture `save-v3-drones-out.json`); HUD hull/shield line, ATTACK / CEASE FIRE, hostile target card with intent, repair row, pirate sprite, tracers, shield ring, explosion, red edge marker.

### Verified

| Command | Result |
|---|---|
| `npm run check` | repo ok; typecheck; lint; art and game data ok; **118/118 tests pass** |
| `npm run build` | ok |
| `npm run test:e2e` | ok in 103 s |

New tests cover: shield-then-hull damage split with multipliers in integer maths; the charge/fire/reposition rhythm; spawning only after a claim, after onboarding and outside the safe zone; arrival from away from the station with auto-selection and intent shown; a full fight to destruction for the exact bounty with return fire; fleeing at low hull; breaking off on entering the safe zone or docking, with no damage to a docked ship; firing needing a hostile, a weapon and open space; shield recharge timing; tow-to-dock recovery with the exact fee cap, cargo loss on raw goods only and 30% hull; full and partial repairs; a broke player still recovers; a fight in progress surviving save/reload and continuing identically; impossible combat states rejected; v1, v2 and v3 fixtures migrating to v4 (older Kestrels receive the autocannon).

Play-through addition: a prepared save put the Kestrel in open space with a pirate due; it arrived and was auto-selected with ATTACK offered; the script tapped ATTACK and chased with the stick until the pirate was destroyed; credits rose by exactly 350.

Screenshot looked at: `docs/testing/evidence/m1/19-dogfight.png`.

### Not verified / known gaps

- The scripted fight ended with the Kestrel at full hull and 12 shield: the first pirate is probably too easy. Not tuned; needs human play.
- No heat, no aim cone, no attacks on drones or the colony, no capture or salvage.
- Same standing gaps: no human play, no real device, CI never run, no clean-clone run for this commit.

---

## 2026-11-27 — tickets M2-04 (drones) and M2-09 (offline production)

Goal: a colony that runs itself — drones bring ore in and take goods to market — and that keeps working, within limits, while the game is closed.

Changes: `content/drones.json`, drone bay building; `src/domain/drones.ts` (state machine), `src/domain/offline.ts`; commands `BuyDrone`, `AssignDrone`; save schema 3 with v1 → v2 → v3 migration and a new v2 fixture; drone section in the colony panel; drone sprites, flight and beams in the scene; offline credit on load and on return from the background; objective strip hidden after onboarding.

### Verified

| Command | Result |
|---|---|
| `npm run check` | repo ok (61 required paths); typecheck; lint; art ok (76 recipes, 94 hashed outputs); game data ok (7 resources, 5 modules, 4 buildings, 3 recipes, 2 drones, 11 tutorial steps); **104/104 tests pass** |
| `npm run build` | ok |
| `npm run test:e2e` | ok in 86 s |

New tests cover: buying needs a free cradle, credits and presence; jobs must suit the drone; miners conserve every unit and deliver to storage; a miner keeps a refinery fed with no hauling by the player; it moves to the next rock and reports when none is left; player and drone sharing a rock take exactly what it held; a miner waits rather than dropping ore when storage is full; cargo drones sell at the live price, move the market and invalidate the player's stale quotes; reassigning mid-trip brings cargo home; a drone mid-flight survives save/reload and continues identically; overloaded or excess drones in a save are rejected; offline credit at the normal rate, limited by inputs, capped at 30 minutes, zero for clocks moving backwards, NaN or never-recorded clocks, never touching drones, ship or markets; reloading one save twice credits the same time once; v1 and v2 fixtures migrate with all data and continue.

Play-through additions: a save prepared with real commands was written 10 minutes in the past into IndexedDB; on load the game reported the absence and the refinery had turned exactly its 60 ore into 45 plates; then by touch: tapped the rock, MANAGE, built a drone bay, bought both drones (exactly 2,650 Cr), set jobs, left; the mining drone reached a rock and began mining and the cargo drone sold plates at Dock Nine (+721 Cr).

Screenshots looked at: `docs/testing/evidence/m1/16-drones-panel.png`, `17-drones-at-work.png`.

### Found and fixed

- Offline ticks were computed with floating-point division and lost one tick in 3,600.
- Ship and drone velocities could be `-0`, which JSON saves as `0`: state now round-trips exactly.
- Test commands reused ids already present in the v1 fixture, which replay protection correctly ignored; tests now use their own prefix.
- Drone rows squeezed their text on phone width; the finished-tutorial strip covered the top of the screen.

### Not verified

No human play, no real device, CI never run, no clean-clone run for this commit. Drones are small at 1x and hard to follow; colony and drone balance is unmeasured.

---

## 2026-11-27 — tickets M2-01, M2-02, M2-03 (+ part of M2-05)

Goal: an end-to-end colony loop — claim a rock, build, power a refinery, turn ore into plates while away, haul and sell.

Changes: `content/buildings.json`, `content/recipes.json`, claim site and processed goods in content; `src/domain/colony.ts`; commands `Claim`, `Build`, `SetRecipe`, `Transfer`; colony tick in `stepWorld`; three new tutorial steps; colony selectors with a single named bottleneck; colony panel; home-rock, building and lamp rendering; save schema 2 with v1 migration and fixture.

### Verified

Environment as before (Linux container, Node v22.23.5, headless Chromium). Working tree at the commit that adds this entry.

| Command | Result |
|---|---|
| `npm run check` | repo ok (55 required paths); typecheck ok; lint ok; art ok (73 sprite recipes, 3 loadouts, 91 hashed outputs); game data ok (7 resources, 5 modules, 1 hull, 1 sector, 1 dialogue, 3 buildings, 3 recipes, 11 tutorial steps); **86/86 tests pass in 9 files** |
| `npm run build` | ok |
| `npm run test:e2e` | ok in 77 s |

New tests cover: claim range, once-only binding and starter kit; free-then-paid building with credit and material costs; socket validation; 4 ore → 3 plates per 12 s with inputs reserved at batch start; no work and no reservation without power, exact resume when powered; build-order power allocation; storage limits with reserved inputs counted; cancel/switch returns exactly the reserved inputs and 20 start/cancel cycles mint nothing; production continues while docked or away and is identical after save/reload mid-batch; orders refused out of reach; hauling limits; plates out-earn the raw ore; tutorial claim → build → refine with the named bottleneck at each stage; a real schema-1 save loads, migrates, plays and re-saves as schema 2; v1 payloads mislabelled as v2 and future versions are rejected.

Play-through additions (touch only): after first contact the script mined 16 more ore, tapped and flew to the big rock, CLAIM → MANAGE; the panel pointed at the starter kit; placed the refinery for 0 Cr and a solar array for exactly 300 Cr; unloaded; set plates; waited for the first real batch (3 plates); loaded them; left; reloaded the page and found the same two buildings, credits and progress.

Screenshots looked at: `docs/testing/evidence/m1/11-colony-working.png`, `12-home-rock.png` (plus `03-mining.png`, `08-first-contact.png` from the same run).

### Not verified / known gaps

- No human play, no real device, CI never run, no clean-clone run for this commit (same blockers as below).
- Buildings are hard to read against the rock at 1x, and the objective strip can cover them; the home rock sits in front of the ring giant.
- Earning rates were not measured. On the masterplan numbers the gain from refining is modest: 4 ore (about 50 Cr) become 3 plates (about 60–75 Cr at Dock Nine's starting stock).
- No offline production; no drones, so every unit is hauled by hand.

### Handoff

Branch `claude/optimistic-newton-c2ems9`, clean after commit; nothing opened or changed on the remote besides the branch push. Next tasks: `docs/production/NEXT.md`.

---

# Earlier entries

## 2026-11-27 — tickets M1-01 … M1-08

Goal: a real flight → mine → sell → fit → first-contact loop a newcomer can finish in five minutes, with saves.

### What exists and works

| Ticket | Result |
|---|---|
| M1-01 sector and entity state | Content-driven sector: Dock Nine, Brrk's ship, one guaranteed ferrite rock, 30 seeded rocks of three ores; deterministic; solid obstacles; bounds |
| M1-02 motion / select | Thumbstick flight, held BRAKE, tap-to-select with brackets and off-screen markers. Tap-to-move is not done |
| M1-03 mining and inventory | Integer accumulator, whole units only, stops with a stated reason (hold full, out of range, mined out); ore conserved exactly |
| M1-04 market | Masterplan pricing, unit-by-unit price impact, quote versions, buy and sell, positive spread at every stock level |
| M1-05 fitting | Buy and snap-on, slot types, reactor power gate, hold-overflow gate, swap to locker, stat deltas from the real evaluator |
| M1-06 saves | Two rotating verified slots (IndexedDB), checksum + schema + rule validation on load, autosave policy |
| M1-07 first dialogue | Brrk-of-Seven graph with three answers, once-only effects, world paused while talking, repeat visit |
| M1-08 tutorial | Eight steps that follow real state, skippable. **Not tested with a person** |

### Verified (actual commands and results)

Environment: Linux x86-64 container, Node v22.23.5, headless Chromium (Playwright 1.63.0). Working tree at the commit that adds this entry.

| Command | Result |
|---|---|
| `npm run check` | `validate:repo` ok (50 required paths); typecheck ok; lint ok; art validation ok (69 sprite recipes, 3 loadouts, 86 hashed outputs); game data ok (4 resources, 5 modules, 1 hull, 1 sector, 1 dialogue, 8 tutorial steps); **72/72 tests pass in 8 files** |
| `npm run build` | ok; JS bundle 1.36 MB (368 kB gzip) |
| `npm run test:e2e` | ok in 42 s — see below |

What the tests cover: exact ore conservation; no ore from stop/start cycling; sale paid once under replay, stale quote and bad quantities; buy limits; no profitable buy/sell cycle at any stock level for all four resources; fitting gates and rollback; dialogue pays once and survives replays; the whole loop with tutorial order; four seeded streams of 700 random legal and illegal commands with invariants checked after each; save round-trip, corruption, forged-but-checksummed saves, slot fallback, failed write, kill-after-purchase, overlapping saves.

Scripted touch play-through of the production build (844×390, DPR 3, touch events only): new game at 900 Cr → tap rock (MINE disabled out of range) → fly → MINE → 14 units hauled, rock + hold conserved → tap and dock at Dock Nine → sell-all button quoted 174 Cr and the ledger rose by exactly 174 → workshop: buy and fit cargo rack for exactly 450 Cr, cargo 50 → 70 → undock (rack visible on the ship) → tap Brrk, fly, TALK, world frozen during the conversation, answer, +150 Cr → tutorial finished → page closed and reopened: credits, fit, flags and asteroid yields identical → menu does not move the ship → no console errors. Then art-review mode flew 18 hull sprites.

Screenshots looked at: `docs/testing/evidence/m1/03-mining.png`, `05-workshop.png`, `08-first-contact.png` (others in the same folder were generated but not individually inspected).

### Found and fixed during this work

- Station and dialogue sheets did not scroll on a 390-px-tall phone, hiding the cargo rack offer (caught by the play-through).
- Test autopilot could stall just outside its goal; fixed in the test helper.

### Not verified / blocked

| Item | Why | Needs |
|---|---|---|
| Five-minute novice test (the actual M1 gate) | Requires people; the scripted pilot's time is not evidence of learnability or fun | Owner / testers |
| Real iOS/Android: touch comfort, frame pacing, safe areas, suspend/kill, IndexedDB persistence in a WebView | No devices; no native wrapper | Devices, M0-08 |
| OS kill immediately after a purchase | Simulated at the save-service level and by closing the page, not by killing a real app process | Device test |
| CI | Both jobs are defined; neither has ever run (no pull request, no push to `main`) | Owner decision |
| Clean-clone run for this commit | Last done for M0 commit `003be1f`; not repeated | Next session or CI |
| M1 gate item "3 hulls" | One hull is playable; 16 exist as art | M2-07 |
| Balance | Prices and yields follow the masterplan tables but earning rate was not measured against the 1.5–3k Cr/h target | Balance pass with play data |

### Risks

- Onboarding is unproven; the objective strip may overlap scenery on small screens and the stick/tap split may confuse first-time players.
- Floating-point ship kinematics are in the save; cross-engine determinism is not guaranteed (owned quantities are integers and unaffected).
- Runtime ship rotation still roughens sprites at diagonal headings.
- The whole state is rewritten on each save (a few kB now); revisit when colonies grow it.

### Handoff

- Branch `claude/optimistic-newton-c2ems9`; working tree clean after commit; no pull request, tag or remote setting created.
- Next: `docs/production/NEXT.md` (M2). Defaults taken: `docs/production/DECISIONS.md`.

---

Note: the M0 screenshots referenced below (`docs/testing/evidence/m0/`) were removed when the M1 set replaced them; they remain in Git history.

## 2026-11-27 — tickets M0-01 … M0-07

Goal: establish the repository contract and a reproducible, playable pixel-art flight scene on a fixed-step deterministic simulation.

### What exists and works

| Ticket | Result |
|---|---|
| M0-01 repo audit | Repository held only a one-line `README.md` (commit `a827913`); nothing was deleted. Masterplan imported at `docs/BELTBORN_MASTERPLAN.md`. Version matrix in ADR 0001. |
| M0-02 toolchain | Node 22.23.5, phaser 3.90.0, typescript 5.9.3, vite 8.4.0, vitest 5.1.2, eslint 10.15.0 — all pinned exactly, lockfile committed. |
| M0-03 clock + RNG | 30 Hz fixed-step accumulator, sfc32 seeded RNG with save/restore, deterministic flight + collision simulation. |
| M0-04 pixel renderer | Logical 480–640 × 270 canvas at an integer device-pixel scale, nearest-neighbour, parallax background, 32-step heading snap, interpolated rendering. |
| M0-05 palette + first ship | Provisional palette; original Kestrel hull recipe (40×43) with validated anchors; contact sheet. |
| M0-06 module compiler | Four Union Works kits, two compiled loadouts (standard, bore), atlas packer, registry, reproducible pixel hashes with a drift gate. |
| M0-07 input adapter | Floating thumbstick + brake zone, independent multitouch, pointercancel/blur/visibility clearing, mirrored layout, HUD buttons isolated from steering, keyboard for desktop. |

### Verified (actual commands and results)

Environment: Linux x86-64 container, Node v22.23.5, npm 10.9.9, headless Chromium from Playwright 1.63.0.

Clean-checkout proof — fresh `git clone` of commit `003be1f` into an empty directory, no secrets, no network assets:

| Command | Result |
|---|---|
| `npm ci` | ok, 0 vulnerabilities reported |
| `npm run check` | `validate:repo` ok (40 required paths, 84 files); typecheck ok; lint ok; `validate:content` ok (8 sprite recipes, 2 loadouts, 18 hashed outputs); `art:compile` wrote 5 images + 2 manifests, hashes match; **46/46 unit tests pass in 6 files** |
| `npm run build` | ok; `dist/` contains the app plus `assets/{sprites.png, sprites.json, registry.json, bg/}` |

Browser run of the production build (`npm run qa:capture`, working tree at the same commit):

- 844×390 viewport, DPR 3, touch: canvas is 633×270 logical at exactly 4 device pixels per logical pixel.
- Touch drag on the left accelerates the ship; a second finger on the right brakes it to 0 while the first is held; `touchcancel` mid-thrust hides the stick and the ship coasts to 0; tapping **Pause** shows the pause panel and does not move the ship.
- 1280×720 desktop: keyboard thrust reaches max speed (HUD `SPD 110`), Space brakes to 0, a window `blur` while thrusting clears the held key.
- No page errors or console errors in either run.
- Screenshots (looked at, not just generated): `docs/testing/evidence/m0/phone-844x390-idle.png`, `phone-844x390-thrust.png`, `phone-844x390-paused.png`, `desktop-1280x720-flight.png`. Art sheet: `art/review/m0-candidates.png`.

### Not verified / blocked

| Item | Why | Needs |
|---|---|---|
| Real iOS/Android behaviour (touch comfort, frame pacing, safe areas, suspend/resume) | No devices; headless Chromium touch emulation is not device evidence | Owner devices or testers |
| M0-08 native spike (Capacitor) | Needs an approved app identifier, a macOS/Xcode host and Android tooling | Owner decisions and hosts |
| GitHub Actions run | Workflow is written and its action SHAs were verified with `git ls-remote`, but it has **never run**: it triggers on pull requests, pushes to `main` and manual dispatch, and no PR was opened | Owner asks for a PR, or runs it manually |
| Branch rules, labels, CODEOWNERS, licence, LFS policy | Remote settings and legal choices are owner decisions; nothing was changed | Owner |
| Alien portrait (M0 art gate) | Bespoke portraits need PixelLab or another approved source; no paid/external generation was called | Owner approval of a pilot batch |
| Three gold hulls | One of three exists (Kestrel) | Ticket M0-06b |
| Art quality | All art is candidate; automated gates pass but no human has scored it | Owner review in `ART_REVIEW.md` |
| Frame-rate / memory budgets | Not measured anywhere | Device profiling |
| Fun / handling feel | Handling numbers are provisional and judged only from automated runs and screenshots | Human play |

### Risks

- Runtime rotation roughens the ship at non-cardinal headings; compare a cached heading atlas before approving hull art.
- Flight state uses floats: deterministic for the same build and engine, not guaranteed bit-identical across JS engines.
- The 256 px star tiles may repeat visibly on the widest view.
- The production JS bundle is 1.21 MB (324 kB gzip), almost all Phaser; acceptable for a packaged app, not yet trimmed.

### Handoff

- Branch: `claude/optimistic-newton-c2ems9`. Verified commit: `003be1f` (this status file is added in the following commit).
- Working tree: clean after commit. No pull request, tag or remote setting was created.
- Next tasks and owner decisions: `docs/production/NEXT.md`. Defaults taken: `docs/production/DECISIONS.md`.

## 2026-11-27 — ticket M0-06b: ship design languages

Goal: a distinct, defensible design language for every species' engineering tradition, with one candidate hull each.

Changes: `art/style/design-languages.md` (16 traditions); palette v2 (15 new provisional ramps); rasteriser dome shading and tinted selective outlines; 15 new hull recipes and 15 three-frame plume sets; loadouts split per maker; `tools/art/preview.ts`; fleet line-up sheet; registry carries maker/species/plume per hull; in-game **Next hull** art-review control; collision radius follows the flown hull.

Verified (working tree, same environment as above):

| Command | Result |
|---|---|
| `npm run check` | `validate:repo` ok (42 required paths); typecheck ok; lint ok; `validate:content` ok (68 sprite recipes, 2 loadouts, 78 hashed outputs); **50/50 unit tests pass** (new: one hull per maker, all 13 species tags present, nozzle-backed exhausts, complete plume sets, size limits) |
| `npm run build` | ok |
| `npm run qa:capture` | ok; in addition to the earlier flow, it flew all 17 flyable sprites (16 hulls, Kestrel in two loadouts) with touch input and captured each to `artifacts/qa/hulls/` (ignored) with no page errors |

Looked at: the fleet sheet at 1x/3x and in-game captures of the Rookery and Jellyjar. Not every hull was inspected in motion.

Not verified: clean-clone run for this commit was not repeated; no real device; no human art scoring. Hulls were authored in parallel batches and each author's own weaknesses list is recorded in `ART_REVIEW.md` rather than fixed.
