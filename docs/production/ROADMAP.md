# Roadmap: stocktake and phases (2026-11-30)

The owner asked to stop and take account of the whole project (everything built, planned and wanted), think about scope, and set up phases. This page is that account. It sits above NEXT.md: NEXT holds tickets, this holds the order. It ties the masterplan's milestones (§15: M0–M8) to the owner's ideas.

## Where we are

**Built and playable** (0.27.0, play page https://claude.ai/artifact/99SGKqtmknEJKorZkW9kMq; 899 tests):

| Area | Built | Masterplan target |
|---|---|---|
| Campaign | Chapters 1–6, 18 missions; chapter 7's first work saved but paused | 8 chapters, 3 endings, about 25 h |
| World | 6 systems × 3 sectors (Anchor, Cinder, the Drift, Kepler, Pale, Nacre), doubled in size, wilds edges, 55 extra places | 8 systems (Red Meridian, Terminus to come) |
| Ships | 31 hulls (modular, recipe-built), per-ship engines and damage looks, hardpoints and arcs | 60 bases / 240 editions |
| Equipment | 18 modules (42 with editions) | 208 |
| Peoples | 12 species, 12 factions, 2 of 10 languages (Trade Basic, Clicktrade) | 12 species, 10 factions, 10 languages |
| Systems | Mining, trade, fitting, claims and colonies, drones, industry and shipyard, fleet orders, contracts, salvage, boarding and capture, combat depth, bosses, scanning, expeditions, fauna, vaults, saves (schema 22) | done in engineering through M5 |
| Presentation | Icon-first HUD, menus as the ship's monitor, speed gauge, background blur, hit feedback, portraits (PixelLab), music (gritty folk for home and title; the rest still orchestral), translator voices for chapter 1 | full score, approved art |

**Never yet:**
- a human newcomer test (the M1 gate);
- an approved full play-through run;
- a real phone or native build (M0-08);
- any approved art or audio: everything is candidate;
- a recorded copy of PixelLab's terms.

These are the real gates between "a lot built" and "a game ready to ship".

## Everything the owner has asked for, by home

| Idea | Home phase |
|---|---|
| Text: wording and voicing of all dialogue, tutorials and PIP; more personality for PIP; shorter tutorials; voices only after the text | **B** |
| Voice casting (47 voices now, 55–60 at the end; A/B race templates with per-NPC variation; humans voiced) | **B** (after the text) |
| Music: gritty folk direction; the title tension; the other six regions, each with its own vibe | **A** (verdict), **E** (the rest) |
| Ship animations (the Kestrel's arms push back under thrust), lighting, textured and layered planets, stations bigger with traffic and more depth, random encounters, PC menu layout | **C** |
| A gentler sense of speed (the switched-off effects) | **C**, optional |
| Combat mini-game, mining and specialty mini-games | **D** |
| Crew members: recruitable and assignable, found everywhere | **D** |
| Space anomalies, ghosts and native species; breakable wild zones | **D** |
| Visual cargo hold; planet interactions | **D** |
| HD ship cutaways with rooms | **D**, or later |
| Chapter 7 (Red Meridian), chapter 8 (Terminus), endings and endgame | **E** |
| Full catalogue (hulls, equipment, languages, factions, missions) | **F** |

## Phase order, reconsidered (2026-12-07, lead's proposal; owner may reorder)

Since the last Play build (v46) the game took on the Magitech direction: magic engines and wakes, Arcshell, the HUD, hull magic and signature pieces, the new words and opening, four sigils, the Ninth sanctum and the Quor chord field. All of it is candidate and nobody has played it. The order below puts playing it first, finishes the new direction before the story's last chapters are built, and keeps new systems behind a paper and an owner yes.

1. **Play the magic.** One Play build with everything since v46, the small known fixes, the owner plays 20 to 30 minutes, the lead fixes what breaks.
2. **Finish the Magitech retrofit.** R5 world (stations, colony buildings, asteroids with humstone veins, drones), R6 sound (shimmer layer, the Arcshell power-down), then the Morrow, the Pelagi and the Chantry people. R7 paid portraits waits for a budget.
3. **Ship life.** The framework and the starter ships, then every hull (about 130 h; showcase v2 `docs/design/ship-life/`). Runs beside 2 (different code).
4. **Words pass** for chapters 1 to 6 in the measured-magic voice (bible addendum). Voices stay off for now (owner, 2026-12-07).
5. **Menus and moments.** Station menus rework (P3), the dialogue box (P4), docking and jump sequences (P8), living stations (P7), defeat moments.
6. **Finish the story.** Red Meridian and chapter 7 (restart from the saved work), Terminus and chapter 8, the three endings, built with the magic from the start.
7. **Deeper systems, one at a time, paper first.** Ship builder, shield bumps, the home rock paper, the economy retune, mini-games, crew.
8. **Real people and real phones, then release.** Newcomer tests, long playthroughs, device performance, packaging, licences, owner sign-off. Phases G and H below.

**Progress, 2026-12-09 (lead):**
- **Step 1, playing the magic:** Play v47 to v56 are published, and the owner's feedback has driven the work since.
- **Step 2, the retrofit:** R5 world and R6 sound are built (candidate). Still to do: the Morrow, the Pelagi and the Chantry peoples; the R5 sky sigils; a smaller Kestrel piece. R7 waits for a budget.
- **Step 3, ship life:** the framework and 4 ships (Kestrel, Needle, Manta, Taproot) are built. The 28 other flown hulls (about 80 h) and the native trails remain.
  - 2026-12-10: v2 (modes, reflexes, vents and puffs) and 8 more hulls are built, so 12 move; 20 remain (about 67 h).
  - Owner, 2026-12-10, the rule for all ships: they move as "dynamic, practical, logical things", never "JPEGs that just are dragged". Every move has a job; unique ships get unique moves ("our secret sauce").
  - Later, owner: more early and mid-tier ships, each with its own motion (NEXT, "Later"). Needs a roster paper and an art batch first.
- **Inserted by the owner, active combat (built, candidate):**
  - manual aim and weapon groups;
  - dodge through the telegraph, and hit and kill juice;
  - the combat tester;
  - per-gun fire modes;
  - hands-on firing (hold FIRE, turrets follow the pilot);
  - missile racks and ability buttons;
  - the iPhone multi-touch fix;
  - turning from the stern;
  - save schema 32.

  Still open from `docs/design/combat-active-2026-12.md`: part-break rewards, heat timing, phone Assist, spells as big moments.
- **Steps 4 to 8:** not started.

The lettered phases below are the earlier plan (2026-11-30), kept for reference; their items fold into the steps above.

## Phases

The phases run in dependency order, not on a calendar. Each ends with a playable build, evidence, and the owner's look.

### A. Take stock and clear decisions (now, short)
- Owner reviews:
  - listen to the voices round 2 and music round 2 and give a verdict;
  - approve or reject art, so something becomes "approved";
  - answer the open questions (list below).
- Record PixelLab's terms; the owner opens the page.
- Fix the small known issues:
  - info panel icons;
  - "Shooting at you" shown twice;
  - save size (stop storing untouched rock fields);
  - missiles launching from the ship's centre.
- One owner-approved full play-through run, so `capture.ts` (changed by every recent ticket) is proven again.

### B. Writing pass, then voices
- **A style guide for words:** tone (warm, dry, quirky aliens, business logic), each speaker's voice and quirks, PIP's personality, the translator's comedy rules, and length limits for tutorials, toasts and chips.
- **Rewrite in order:**
  1. PIP and the tutorials (shorter, more character);
  2. chapter 1 dialogue;
  3. chapters 2–6;
  4. mission and journal text, item and codex text.
- **Owner reviews chapter by chapter.** Dialogue drafts can go into a shared doc so the owner can comment line by line.
- **Then voices (M5-VOICE-03):** cast the 47 voices on the final text, then render chapter by chapter. Rendering costs nothing; checking costs time.

### C. Feel and presentation (M6 wave 3)
- Per-ship animations from recipes: flying, docking, damage.
- Lighting on sprites.
- Layered, textured planets.
- Larger stations with traffic, and drifting life.
- Random encounters by area and strength.
- PC layout for menus.
- Optionally, a gentle speed sense.

This can run in parallel with B, because it touches different code.

### D. Depth systems
Each item below is designed first, then shown to the owner, then built:
- combat timing mini-game;
- mining mini-games, then the specialty ones (masterplan mini-game note);
- crew (recruit, assign, roles, found across the Reach);
- anomalies and space-native threats;
- breakable wild zones (the edge band already has the switch);
- visual cargo hold;
- planet interactions.

These change how the game plays, so each gets a paper design and an owner yes before building.

### E. Finish the campaign (masterplan M5)
- Red Meridian and chapter 7: restart from the saved WIP on the current code, since the world is now doubled and combat has arcs.
- Terminus and chapter 8, the three endings, and the endgame.
- Music for the remaining regions in the agreed direction.
- **Gate:** the whole story completes on the industrial, merchant and combat routes, with no softlocks.

### F. Content completion (masterplan M6)
- The catalogue toward its targets: hulls toward 60 bases and 240 editions (staged batches), equipment toward 208, 8 more languages, missions and contracts breadth, backgrounds.
- **Gate:** exact content counts, and the critical art approved.

The targets are large. The owner should confirm whether 240 editions and 208 items remain the goal, or a smaller, better-made set.

### G. Alpha polish (masterplan M7)
- Balance retune (`docs/balance/FINDINGS.md`: progression is about ten times faster than the masterplan's pacing).
- Accessibility, performance on real phones (the doubled sectors and 11,500 rocks need a device check), audio mix, art coherence.
- **Human tests:** five newcomers for the five-minute script, then 20–30-hour playthroughs.

### H. Beta and release (masterplan M8)
- Native packaging (the Capacitor spike, app identifier and devices: owner decisions).
- Save migration soak, crash recovery, exploit tests.
- Licence review (Kokoro attribution, PixelLab terms, third-party notices).
- Store materials.
- Owner sign-off before anything is published.

## Scope risks

1. **Ideas grow faster than they close.** Many ideas, each a project (crew, mini-games, anomalies, cutaways). Each needs a design and an owner yes before it is built, and the D list is chosen, not taken whole.
2. **Nothing is approved and nobody has played.** The work rests on screenshots and tests. Phase A's reviews and human tests matter more than more features.
3. **Catalogue scale (F) is the biggest single cost.** Confirm the targets before committing to them.
4. **Text before voice.** Every line rewritten later means re-rendering, so B comes before mass voicing.
5. **Performance on phones** is unmeasured since the world doubled.

## Open owner decisions (collected)

- **Voices and music:** verdicts on voices round 2 and music round 2; 6 more generations for the title tension.
- **Tow fee:** 5% up to 500 or 10% up to 300.
- **Wilds band:** minimap display, meteoroid settle time, rock names.
- **Monitor themes:** the per-ship mapping, the dock clatter, a manual theme choice.
- **Doubled sectors:** crossing time; growing the vault and stations; save size.
- **Combat:** Mk II guns; boss hull retunes.
- **Chapter questions** from 4–6 (in NEXT, "Owner input").
- **Catalogue targets** (phase F).
- **Native platform** (phase H).
