# Worldbreaker: catching and delivering whole rocks (2026-12-10, lead)

Owner, 2026-12-10: "the one with the meteor in the mandibles should have special features to capture and deliver
qualifiable meteoroids etc". That is the Worldbreaker (`hull.union.worldbreaker`), the Union excavation capital whose
picture holds a big rock in a ring of mandibles. The ship rule applies: "dynamic, practical, logical things ... not
JPEGs that just are dragged"; every part has a job.

Ticket M7-WORLDBREAKER-01 (paper). **Status, 2026-12-10: the first version's ticket 1, the game rules, is built**
(M7-WORLDBREAKER-02, branch `m7-worldbreaker-rules`: `src/domain/cradle.ts`, save schema 35); the owner said yes to
rocks up to a boulder. Ticket 2 (art and ship life) is built (M7-SHIP-SCALE-CAPITAL) and ticket 3 (controls, words,
sounds, the tester's rock field) is built (M7-WORLDBREAKER-03, branch `m7-worldbreaker-controls`): a rock can be grabbed
in the combat tester; the campaign does not hand out the Worldbreaker yet. As built: the grip numbers are in `content/hulls.json` (`grip`), sealed cores in
`content/systems.json` (`core`). Where the build chose between the paper's options: letting go loses the rock; a
sealed core goes with the grab only if a deep scan found it first, is taken for good at the grab and is lost if the
rock is crushed, cracks or is let go; a dormant Falserock is refused (`alive`) until the Lurker ticket. All numbers are
still drafts for a balance run.

## How I read "qualifiable"

**My reading:** *qualifying* rocks, the ones worth catching whole: a rock that fits the jaws, has never been cut, and is
worth the trip (a rich one, or one a buyer or your home rock wants).

**Another reading the code suggests:** *certified* rocks. The game already has a deep scan that reads a rock's insides,
and a "rich" look (a bright lode) for rocks holding at least half again the usual amount. A rock could count only once
a deep scan has graded it, like an assay. I fold a light version of this into the full idea (whole-rock contracts want a
scanned rock) and ask you which you meant (question 1).

## What is true today (checked in the code and content)

- **The Worldbreaker cannot be flown in the campaign.** It is story-only ("not in this build"); the masterplan hands its
  recovery plan over at the very end (8.3). It is 325,000 Cr, hold 1,800, speed 41, four mining tools at the jaw tips,
  collision radius 58. Its picture is 120 x 184 pixels and the rock (about 50 pixels across, a boulder's size) is drawn
  into the hull itself: the jaws can never be empty. It has no moving parts yet (one of the six capitals left for ship
  life) and is due to be redrawn bigger (173 to 269 pixels long, `docs/design/ship-scale/README.md`).
- **Rocks come in three sizes** (`src/domain/rock-looks.ts`, `src/domain/sector.ts`): meteoroid (18 px across, 0.6 of a
  rock's yield), rock (32 px) and boulder (54 px, 1.6 times). Only meteoroids drift when a hull bumps them
  (`src/domain/rocks.ts`). Rocks hold about 24 to 100 units, rich clusters up to 2.6 times that, so a rich Pale boulder
  can hold about 400 units of xenon (about 23,000 Cr at reference). An ordinary Anchor meteoroid holds about 15 to 40 units of
  ferrite (200 to 500 Cr): not worth a capital's trip, which is why "qualifying" matters.
- **Towing exists only for wrecks** (`RecoverWreck`: pay, and the hull appears in your hangar). Nothing carries a rock.
- **Contracts** come in three kinds: deliver, bounty, survey (`src/domain/contracts.ts`); delivery pays 1.4 to 1.7
  times reference, finite, never rerolled.
- **Home rock drones** mine the nearest rock of the resource they are told to fetch, in the claim's own sector
  (`src/domain/drones.ts`). A sector that has no xenon gives your drones no xenon.
- **Heat** is the one live budget (0 to 100, guns and tools share it); power is a fixed fitting budget, not a meter.

## 1. What the Worldbreaker does differently

Every other ship mines a rock where it floats. The Worldbreaker **takes the whole rock with it.**

**Which rocks qualify.** The jaws take a rock that:
- fits: any size up to a boulder (the size its picture already holds; question 2 asks whether meteoroids only);
- is whole: never cut. A cut rock has a cracked face and would come apart in the jaws;
- and beware: a sleeping Falserock is an animal, and grabbing one wakes it, as cutting one does today. A deep scan
  shows its faint life first, so the careful pilot is never caught out.

**How the player finds them.** No new map clutter. The rock look rule already tells size and richness at a glance (a
bright lode means rich). Select a rock and its card adds one line: "Fits the jaws: boulder, about 410 xenon" or the
reason it does not ("Cut already: it would crack", "Too big"). The jaws open as you close in on a rock that fits, so
the ship itself says yes before any text does.

**Capture, hold, fly, deliver.**
1. **Capture.** Fly the nose onto the rock, slow (under a walking pace for a ship), and press GRAB. The mandibles close
   and lock in about a second. The rock leaves the field exactly as a mined-out rock does; the field refills on the
   same rules as today, so nothing is copied.
2. **Hold and fly.** The rock rides in the jaws through travel, warp and docking. You can fight while carrying.
3. **Deliver**, one of:
   - **Sell it whole** at any station: the buyer pays what its ore would fetch there, through the same market quote, so
     the price drops as their stock fills.
   - **Crush it on the move:** the four cutters around the jaws grind the held rock into the hold at the tools' normal
     mining rate (the hull's own description: "two great arms close round an asteroid while six cutters split it; a
     crusher, a long ore conveyor"). This is the Worldbreaker's built-in refinery feed: mine while you fly.
   - **Whole-rock contract** (full version): "Whole rock wanted: rich nickel, rock size or bigger, scanned." Pays like a
     delivery contract.
   - **Park it at your home rock** (full version): push it into a berth beside the claim and it becomes a new node your
     drones mine. Xenon at an ice claim, nickel where there is none.

**Why it is fun.** It turns mining from standing still into a haul: spot the rich one across the field, line up,
clamp, and fly home with a trophy on your bow that everyone can see. It gives the endgame capital a job no small ship
can do, and it makes the home rock grow from your own choices (that boulder came from Deep Core).

**Costs and limits** (draft numbers):
- **One at a time.** One cradle.
- **Weight.** Top speed and turning drop while carrying: meteoroid by a tenth, rock by a quarter, boulder by close to
  half. Boulders make you a slow target.
- **Heat.** The clamps hold under load: a steady small heat draw while locked, so guns and crushing at once can
  overheat you.
- **The jaws are busy.** While holding, the four tools can only crush the held rock, not mine another.
- **It cracks under fire.** The rock sits in front of the ship and takes hits from ahead before the hull does. Each hit
  knocks units off it (you see chips fly), and past half its units lost it splits and is gone. A rock is a shield you
  pay for in ore.
- **Letting go in space loses it** (first version). No dropping and fetching later, so no duplicate.
- **Knocks:** ramming something with the rock held cracks it the same way.

## 2. Rewards, inside today's economy

- **No new money, only faster or better-placed money.** A whole rock is worth exactly its units at the market quote of
  the place you sell it, with the normal price drop. What you gain is time (one clamp instead of minutes of cutting) and
  reach (rich far rocks brought where they sell), paid for with slow flight and risk.
- **Contracts** follow the delivery band (1.4 to 1.7 times reference), are finite, stay on the board's refresh rules,
  and cannot be rerolled. The rock's units count once: delivered or sold, never both.
- **A parked rock** holds only the units it came with. It does not regrow. Up to three berths a claim (draft).
- **Scale check:** a rich late boulder is about 23,000 Cr at reference and a whole trip with one takes several minutes, in
  line with the masterplan's late game rate (12,000 to 25,000 Cr an hour). An ordinary meteoroid stays a few hundred.

## 3. How it fits today's systems

- **Domain stays pure.** All rules live in `src/domain` (a new `cradle` module), reached only through `applyCommand` and
  `stepWorld`. The render and UI read state; they never move a rock.
- **Content:** a `cradle` entry on the Worldbreaker in `content/hulls.json` (largest size, carry penalties, heat draw,
  crack threshold), validated in `src/content/load.ts`. Other hulls have none, so nothing else changes.
- **Commands** (each with an id, validate first, a failed one returns the old state): `GrabRock` (the target rock:
  fits, whole, in reach, slow enough, jaws empty), `ReleaseRock` (let go; lost in the first version), `CrushRock` (start
  or stop grinding into the hold; may reuse the mining toggle), `DeliverRock` (docked: sell whole; later contract or
  berth). The target card and button use the same blocker function as the command, as `recoverBlocker` does for wrecks.
- **State:** the ship gains a cradle record: resource, size, units now and at capture, rich or not, its look. It is a
  copy of the rock's facts, not a link to it, so it can travel between sectors. The source rock is set to mined out.
  **This is new saved state:** save schema 34 to 35, a migration that gives old saves an empty cradle, and a v34 fixture
  that loads. Berths (full version) are a second bump, on the colony.
- **Events** for sound and toasts: `RockGrabbed`, `RockChipped`, `RockCracked`, `RockReleased`, `RockDelivered`.
- **Ship life cues** (read only, like the target-lock and boarding cues): jaws opening (a rock that fits is selected and
  near), clamping, holding (with the rock's weight), crushing, chipped, release.
- **Buttons.** Phone: one button in the action row, shown only on the Worldbreaker. It reads GRAB near a rock that fits,
  then LET GO while holding (hold to confirm, since it loses the rock). Crushing uses the mining button, which reads
  CRUSH while you hold a rock. PC: one rebindable key (G suggested; it is free) plus the mining key.
- **Phone vs PC.** Same rules; on the phone the card line and the opening jaws carry the "fits" answer, since there is
  no hover. Under Reduce motion the held states show, the sways do not.
- **Combat:** hits arriving from ahead land on the held rock first. Its collision grows forward while held (the rock in
  the picture already sticks out past today's collision circle).

## 4. Motion, and why each move

The jaws are the ship. Each move answers a question the player would ask.

1. **Mandibles open** when a rock that fits is selected and close: they spread to the rock's width plus 2 pixels. *Why:*
   jaws must be wider than what they close on, and opening is the honest "yes, this one fits". Too big, they stay shut.
2. **Clamp and lock.** They close until they touch the rock's outline (a meteoroid sits deep, a boulder holds them wide),
   squeeze one more pixel, then the lock pins at the tips snap in and the gripping crystals light (the R2 magitech
   detail). The nose dips a pixel as the weight comes on. *Why:* stopping at contact shows it holds *this* rock; the pins
   are why it does not slip when you brake.
3. **Settle under braking and turning.** Braking, the rock slides 1 to 2 pixels forward against the jaw tips, then back
   into the cradle. Turning, it lags a pixel to the outside and that side's mandible flexes. Heavier rock, bigger lag.
   *Why:* inertia. It explains the slower turns better than a number.
4. **Crushing.** The cutters bite in turn, ore flecks run aft along the conveyor, and the rock steps down in look as it
   empties (boulder to rock to meteoroid). *Why:* the ore visibly goes where the counter says it goes.
5. **Under fire.** Chips fly off the rock's front and crack lines spread across it. *Why:* you see the value you are
   spending as armour.
6. **Hand-over at the dock.** The Worldbreaker stops at the station apron, the pins pull back, the jaws open 2 pixels
   and the cradle ram gives one slow push: the rock drifts across to the station's clamp and is taken in. At home it is
   pushed into a berth beside the claim and the colony's drones come out to it. *Why:* a station cannot fit a capital,
   so the rock crosses the gap on its own; the push is gentle because a cracked rock is worth less.

## 5. Small first version, then the full idea

**First version: 3 build tickets.** Playable in the combat tester (given a rock field), since the campaign does not hand
out the Worldbreaker yet.
1. **Domain:** the cradle in content, `GrabRock`, `ReleaseRock`, `CrushRock` and sell-whole at a dock; weight, heat,
   busy tools, chipping and cracking; the rock leaves the field as mined out; save schema 35 with migration and
   fixture; deterministic tests including refusals and the no-duplicate cases (sell after crush, reload, release).
2. **Art and ship life:** take the rock out of the Worldbreaker's picture (empty cradle, mandibles and lock pins as
   moving parts), draw the held rock from its own rock sprite, and the Worldbreaker's ship life with the moves above.
   Best done with its planned bigger redraw so it is drawn once. All candidate until you approve it.
3. **UI and testing:** the GRAB / LET GO button and key, the card line, CRUSH on the mining button, the dock's "sell
   whole" with its quote, a tester rock field, and browser evidence.

**Full idea: 4 more tickets.**
4. **Home berths:** park up to three rocks at a claim as drone-mined nodes (second save bump).
5. **Whole-rock contracts:** a new contract kind asking for a resource, a size and a scanned rock.
6. **Carry further:** a released rock stays where you let it go and can be picked up again; a cradle ping on the
   scanner for rocks that fit.
7. **Campaign:** when and how the player gets the Worldbreaker (question 3), PIP's lesson and any words, written with
   the narrative skill and voiced.

## 6. Questions for the owner

1. **By "qualifiable meteoroids", did you mean rocks worth catching whole (rich ones, or ones a buyer or your home rock
   wants), or rocks that must first be graded by a deep scan before they count?** Suggested answer: worth catching
   whole; the deep-scan grade only for whole-rock contracts.
2. **Should the Worldbreaker carry only meteoroids (the small rocks that already drift when bumped), or any whole rock
   up to a boulder, like the one in its picture?** Suggested answer: up to a boulder. Small ones are quick and light;
   boulders pay most and slow you most.
3. **Today the Worldbreaker is only handed over at the end of the campaign, so rock capture would be after-the-story
   play. Should it become a fourth choice in chapter 7's capital project (beside the Forge Ark, Leviathan and
   Mothership)?** Suggested answer: yes, so the feature is played in chapters 7 and 8 as well as after the ending.

## Ideas from a second draft (lead, 2026-12-10)

A first attempt at this paper, thought lost to a container restart, also finished (local branch `m7-worldbreaker-01`, commit 80743ee, not merged: same file). Ideas from it worth keeping for the build:
- **Sealed cores:** some rocks hide a core that only a deep scan finds; the core comes out as existing goods when the rock is sold whole, and each core can be taken once (about 15 a sector), so it cannot become a money loop.
- **A Lurker in disguise:** gripping a boulder can wake a rock-mimic Lurker (the M6 fauna), once boulders are allowed.
- **Mooring:** a moored rock is a deposit only in the first version (no extra building sockets past the claim's 8, 16 and 24).
- **Trying it early:** a Workshop test run in a real sector with a station and the claim, if the Worldbreaker stays a late reward.
