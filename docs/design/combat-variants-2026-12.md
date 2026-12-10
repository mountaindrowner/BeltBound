# Combat styles to try: research and six variants

Status: **A, B, F and E built as candidates** (2026-12-09, ticket M7-COMBAT-STYLES, branch `m7-combat-styles`): pick one in the combat tester's setup or in Settings > Controls; A stays the default. The lead took the three questions' suggested answers below; the owner may overrule. C and D are still paper. Balance check below. First written as paper for owner review (2026-12-09, ticket M7-COMBAT-VARIANTS). Every name is a working name; the built words went through a narrative pass (`narrative/passes/2026-12-09-combat-style-words.md`).

## What the owner asked

"give me some different variants of what active combat would look like. Look into how other similar games do active combat, right? When whether it's the player pressing buttons or whether it's the button being held, or if it's especially with like touch or PC, and then let's try different variants in this one." (2026-12-09)

Earlier: combat "is just not exciting", and the player should "feel active". On PC you like the mouse as the reticle, with left and right guns on separate buttons.

## Where we are today

- **Phone:** hold FIRE. Your guns aim themselves at the target. Turrets join in once you fire. MISSILE, STRAFE, the phase screen and spells are buttons with refill rings.
- **PC:** the mouse is the reticle. Left click fires the left guns, right click the right guns, F the missiles. A gun fires only if the mark is inside its arc.
- **Already built:** the dodge through the raider's 0.7 s glow, hit and kill juice, per-gun Auto or Manual, turning from the stern, the combat tester.

## What other games teach us

We looked at 22 games. Seven lessons stand out.

1. **One button, two uses, is the phone standard.** Brawl Stars, Diablo Immortal and Wild Rift all do it. A tap fires at the nearest or chosen target. A drag lets you aim, and you let go to fire. New players tap. Good players drag.
2. **Too automatic feels passive.** EVE Echoes reviewers said combat "feels automated" and is not engaging. Players argue that Brawl Stars auto-aim shrinks the gap between good and new players. This is the same complaint you made.
3. **Moving can be the whole skill.** Archero fires only when you stand still. Vampire Survivors fires on its own. Both still feel busy, because each second is a choice: dodge or shoot. Both work with one thumb.
4. **Free aim on a phone is hard in a busy fight.** Critics found Diablo Immortal's free-aim skills annoying on touch, and Genshin's bow aim tiring on a phone. Aim help must be generous, and a drag needs a way to cancel.
5. **In ship games, steering is the aim.** In Pirates!, Sunless Sea and Cosmoteer you turn the ship to bring guns to bear. But steering in a fight is also the most common complaint (Assassin's Creed IV, Pirates! on mobile). It needs clear arcs and quick payoff.
6. **Hold is for steady fire. Press is for big moments.** A timed release (the Hades bow, the Gears of War reload) makes one press feel skilled. A tiny risk for a miss makes it matter.
7. **Weapon groups with their own auto-fire switch** (Starsector) are close to what we already have (Auto or Manual per gun). Starsector's heat ("flux") from firing is what players praise most.

## The games we looked at

Each row: what you press or hold, what is automatic, how you aim, what makes you feel active, what people praised or disliked, and one source. "Not found" means our sources did not say.

| Game (family) | You press or hold | Automatic | Aim: touch / mouse / pad | Feels active because | Praised / disliked | Source |
|---|---|---|---|---|---|---|
| Brawl Stars (twin-stick, phone) | Left stick moves. Right attack stick: tap or drag, release to fire. Same for the Super | Tap fires at the nearest target | Touch: tap = auto, drag = aimed. No PC | You pick tap or drag in each moment | Guides: good players switch. Critics: auto-aim narrows the skill gap; the developer says it carries you, then you hit a wall | https://www.pocketgamer.com/brawl-stars/brawl-stars-tips-and-tricks-a-guide-for-the-beginner-brawler/ |
| Nova Drift (twin-stick, PC and phone) | Thrust and fire. The ship turns toward the mouse | A little aim help and smoothing | Mouse: ship faces cursor. Pad: left stick steers, triggers thrust and fire | Momentum: you swing the ship round | Builds praised. Controls called awkward; some wanted a true twin-stick option | https://rogueliker.com/nova-drift-review/ |
| Enter the Gungeon (twin-stick, PC and console) | Move, aim, shoot, dodge roll (right mouse with a move key) | Pad aim help, which you can scale | Mouse aims freely. Pad has strong aim help | The roll through bullets | Pad aim help called excellent. Some say full aim help makes it too easy; on mouse the roll went toward the aim | https://www.avclub.com/enter-the-gungeon-review |
| Geometry Wars: Retro Evolved (twin-stick) | Left stick moves. Right stick fires the way you push it | Firing, while the right stick is pushed | Pad only in the classic form | Dancing through swarms | Praised as pure and intense. Not found | https://www.gamespot.com/geometry-wars-retro-evolved/reviews/geometry-wars-retro-evolved-review-6167104/ |
| Diablo Immortal (action RPG, phone and PC) | Attack button. Skill buttons with cooldowns. Hold a skill to aim, let go to cast | Skills aim at the nearest enemy on a tap | Touch: drag a skill to aim a shape. Pad and mouse also work | Cooldown rhythm, aimed skills | Called among the best touch controls. Free-aim skills mid-fight called annoying on touch | https://www.gameinformer.com/review/diablo-immortal/the-price-of-playing-with-the-devil |
| Genshin Impact (action RPG, phone) | Attack, skill (tap, or hold for stronger), burst, dash, swap | Not found | Touch buttons. Bow has an aim mode | Skill and burst timing, swaps | Works on touch once learned. Bow aim on phone tiring; no HUD layout choice; small phones hard | https://www.androidcentral.com/genshin-impact-review |
| Hades (action RPG, Switch handheld) | Attack, special, cast, dash. The bow: hold attack, let go at the flash for a Power Shot | Not found | Pad stick sets direction. Mouse on PC | Dash rhythm. The bow's timed release | Called responsive. Default Switch layout awkward (remappable); hard to follow in handheld | https://kotaku.com/hades-is-a-little-easier-if-you-swap-the-switch-s-butto-1845107792 |
| Wild Rift (skill buttons, phone) | Attack button. Skill buttons: drag out to aim, let go to cast; drag to an X to cancel | Not found | Touch: drag sets distance and direction, with an arrow preview | Aimed skills with a cancel | Plays well on a phone. Long drags are a reach; a setting helps | https://www.pcgamer.com/au/league-of-legends-wild-rift-is-a-kinder-gentler-league-of-legends/ |
| Archero (stop to shoot, phone) | One stick to move. Nothing else | Aim and fire, but only while you stand still | Touch only | Every moment: dodge or shoot | Constant small choices praised. Later levels leave little room to dodge | https://www.deconstructoroffun.com/blog/2019/8/9/why-archero-banked-25m-but-leaves-25m-hanging-hlx9n |
| Vampire Survivors (auto-fire) | Move only | All weapons fire on their own | Touch, mouse or pad, movement only | Positioning and build choices | "Shouldn't be good, but it is". Some players want manual attacks; standing still can be best | https://videogames.si.com/features/vampire-survivors-satisfying-good |
| Starsector (space, weapon groups, PC) | Left click fires the selected group. A key per group. Shift and a number turns auto-fire on for a group | Groups set to auto-fire pick their own targets | Mouse only | Juggling groups against heat ("flux") and shields | Flux called the best part of combat. Too many auto groups burn flux fast | https://docs.google.com/document/d/1Tn8lAEi8hZAHDDgOSZ_HJx_0bgQMQ_Tt2TNx2kXbQVc/pub |
| Everspace 2 (space, PC and pad) | Left mouse main guns (they need to cool), right mouse secondary (ammo). Hold middle to lock | More aim help on a pad | Mouse aims the nose. Pad triggers fire | Cooldown and energy management while flying | Fluid on a pad. Awkward at first | https://www.gameskinny.com/reviews/everspace-2-review-reaching-for-the-stars/ |
| Galaxy on Fire 2 (space, phone) | Fly by touch or tilt, fire button | In the first game, a double tap on fire turned on auto-fire | Touch or tilt | Flying the ship yourself | Tilt praised by one reviewer. Others found neither touch nor tilt comfortable | https://www.148apps.com/reviews/galaxy-fire-2-review/ |
| Galaxy on Fire 3 (space, phone) | Fly; flick the stick to roll | Optional auto-aim and auto-fire once the target is in the reticle; can be turned off | Touch | Keeping the target in the reticle | Default turning too fast; takes a few stages to learn | https://gamegrin.com/previews/galaxy-on-fire-3-manticore-gamescom-preview |
| EVE Echoes (space, lock and modules, phone) | Tap a target, press Lock (or lock many at once). Tap module buttons. Set an orbit | Orbit, and much of the weapon fire | Touch lists and buttons | Managing power between guns, shields and repairs | Deep, scored 9/10. Combat called automated and not engaging | https://www.pockettactics.com/eve-echoes/review |
| Space Pirates and Zombies (space, PC) | WASD moves relative to the reticle. Mouse aims and fires | Not found | Mouse | Which side's guns can fire depends on your facing | Called intense by some. Mouse aim called clunky; mixed scores | https://www.pcgamer.com/review/space-pirates-and-zombies-review/ |
| Cosmoteer (space, PC) | Take the helm (WASD, strafe keys). Right click enemy parts to aim at them | "Fire at will" by default | Mouse | Turning the ship to line guns up on a chosen part | Players love choosing which part to shoot | https://cosmoteer.wiki.gg/wiki/Guides_Hub/Ship_Control |
| FTL (space, pause and target, PC) | Pause any time. Click a weapon, click a room | Weapons charge on their own | Mouse | Timing volleys so they land together | Still frantic though you can pause; clear to read | https://www.gamespot.com/reviews/ftl-faster-than-light-review/1900-6396645/ |
| Sid Meier's Pirates! (broadside) | Turn left and right; fire the broadside | Sailing speed from the wind | Keys | Turning to bring your side to bear and staying out of theirs | Simple and deep. Fight steering criticised on mobile and Wii | https://www.gamespot.com/reviews/sid-meiers-pirates-review/1900-6114066/ |
| Assassin's Creed IV (broadside, console and PC) | Steer. Aim and fire a side volley; other shot kinds | Not found | Pad, like aiming a gun | Big side volleys | Naval combat called the highlight. Steering in combat called frustrating | https://gameinformer.com/games/assassins_creed_iv_black_flag/b/playstation4/archive/2013/10/28/assassins-creed-iv-black-flag-review-game-informer |
| Sunless Sea (broadside, PC) | Steer. Fire a gun once ready | A "firing solution" builds while the enemy stays in that gun's arc; a light on it speeds it | Keys and mouse | Holding the enemy in your arc | Lining up angles praised. Also called tedious and easy to run from | https://www.failbettergames.com/news/hot-steel |
| Gears of War (timed press) | One tap during the reload bar's sweet spot | The reload itself | Pad | A small risk on a routine action | Praised as a simple risk and reward. Said to fit slower games better | https://www.gfinityesports.com/article/more-games-should-build-on-gears-of-wars-active-reload-mechanic |

## Six combat styles for BELTBORN

Every style keeps the left thumb on the stick, target taps, the dodge, the hit juice and the rules in `src/domain`. They differ in what your right thumb (or mouse) does, and in what the game does for you.

Phone sketches are a landscape phone. `( )` is a thumb area. `[ ]` is a button.

### A. Hold to fire (today, the baseline)

**Idea:** hold FIRE and your guns shoot at the target.

- **Touch:** left thumb steers. Right thumb holds FIRE. Lift it and hop to MISSILE, STRAFE or a spell.
- **PC:** mouse reticle. Left click left guns, right click right guns, F missiles, Shift strafe.
- **Automatic:** aim on the phone, the target pick if none is chosen, turrets once you fire.
- **Uses:** arcs (a gun fires only where it can turn), groups, turrets that follow your shots, missile racks, strafe and the dodge, heat, spells, part aim on PC.
- **Why active:** you decide when to shoot, and you dodge.
- **Risks:** on the phone your only choice is when to hold. A good pilot and a new one get much the same result. This is the "not exciting" build.
- **Borrows:** Diablo Immortal's attack button, Starsector's groups.
- **Cost:** none. It stays as the control to compare against.

```
+------------------------------------------------------+
| ward/hull/heat          mission            minimap   |
|                                                      |
|                  ship >     raider                   |
|                                                      |
|                            [Brake][Scan][Strafe]     |
|  ( stick )                 [Fold][Missile] ( FIRE )  |
+------------------------------------------------------+
  left thumb: steer           right thumb: hold FIRE
```

### B. Aim stick (twin stick)

**Idea:** FIRE becomes a second stick. Tap it for a quick burst at your target. Drag it to aim your guns where you point.

- **Touch:** left thumb steers. Right thumb on the aim stick, where FIRE is now. A tap fires a short burst at the target, auto-aimed, as today. A drag shows an aim line from the ship. Guns that can bear fire that way; the rest hold. Keep dragging to keep firing. Let go to stop. A drag that passes close to a hostile snaps onto it. Slide back to the centre to cancel.
- **PC:** no change. The mouse already is the aim stick. A pad (later): right stick aims, trigger fires.
- **Automatic:** the target on a tap, a small snap onto hostiles while dragging, turrets following your shots.
- **Uses:** arcs (the aim line turns grey on a side that cannot bear, as the PC reticle already does), groups (all held), turrets, missile racks (button unchanged), heat (unchanged), part aim (drag onto a limb and you hit the limb). The dodge still works by stick: a hard push across the raider's line already counts.
- **Why active:** you choose where every shot goes, without losing the easy tap.
- **Risks:** it needs two thumbs. One-thumb players keep the tap, which is today's game. While the right thumb aims it cannot press STRAFE, so dodges come from the stick. Aiming from a ship that turns from the stern with weight may feel loose; it needs the snap. The aim stick must start on the FIRE button only, so taps on the right half still pick targets.
- **Borrows:** Brawl Stars (tap or drag on one stick), Geometry Wars (push to fire that way), Diablo Immortal and Wild Rift (drag to aim, with a cancel).
- **Cost:** small to medium, about one ticket. No new rules and no save change: the stick feeds the same `SetAim` and `FireGroups` commands the PC mouse uses. Work: a stick on the FIRE button in the touch router, the aim line, a small pure snap rule in `src/domain/aim.ts`, tests and a phone capture.

```
+------------------------------------------------------+
| ward/hull/heat          mission            minimap   |
|                                                      |
|                  ship ...... raider   (aim line)     |
|                                                      |
|                            [Brake][Scan][Strafe]     |
|  ( stick )                 [Fold][Missile] ( AIM  )  |
+------------------------------------------------------+
  left thumb: steer           right thumb: tap = burst,
                              drag = aim and fire
```

### C. Gun buttons (a button per side)

**Idea:** each side of your ship is a button. Tap it and that side fires one volley at your target. Then it refills, shown by a ring.

- **Touch:** left thumb steers. Right thumb has LEFT, NOSE and RIGHT gun buttons in a small arc, only the ones your ship has, plus MISSILE. A tap fires that side's volley (every gun on it at once) if it can bear. A side that cannot bear shows grey. Drag a button to aim its volley; let go to fire; drag back onto the button to cancel.
- **PC:** the mouse stays the reticle. Left click fires the left volley, right click the right volley, a key the nose. Holding a button fires each volley as soon as it refills.
- **Automatic:** aim on a tap, turrets, the refill.
- **Uses:** groups are the buttons, arcs grey them out, heat comes in chunks per volley (so you choose which side to spend it on), missile racks already work like this (this makes guns work like missiles), spells already are buttons with rings (same look), part aim by drag.
- **Why active:** every shot is a press and a choice. Fights get a rhythm: tap, watch the ring, tap. This is the closest to "pressing buttons".
- **Risks:** more buttons. Three gun buttons plus MISSILE, STRAFE and two spells is over the masterplan's six combat buttons, so spells or Brake would have to fold away. Hard with one thumb. Small rings are hard to read at a glance. Mashing everything as it refills may become the whole skill.
- **Borrows:** Diablo Immortal (skill buttons with cooldowns, auto-aim on tap, hold to aim), Wild Rift (drag to aim, cancel spot), Starsector (weapon groups), FTL (weapons fill, you fire them together).
- **Cost:** medium, about two tickets. A new rules piece, the **volley**: one command, a refill time per side kept in the save (a save schema bump with a migration). The buttons reuse the missile button's ring. Drag-to-aim shares B's work. A balance harness run, since bursts change damage over time.

```
+------------------------------------------------------+
| ward/hull/heat          mission            minimap   |
|                                                      |
|                  ship >     raider                   |
|                                                      |
|                      [Strafe][Fold]     [NOSE]       |
|  ( stick )                   [LEFT] (thumb) [RIGHT]  |
|                                      [Missile]       |
+------------------------------------------------------+
  left thumb: steer           right thumb: tap a side,
                              drag a side to aim
```

### D. Broadside (bring your guns to bear)

**Idea:** your guns build up while the target stays inside their arc. Steer to keep it there. When a side is ready, press VOLLEY for a big salvo. Flying is fighting.

- **Touch:** left thumb steers, and this is now the main skill. Right thumb has one big VOLLEY button that fires every ready side. Arc wedges on the ship fill while the target sits inside them, and three small marks on VOLLEY (left, nose, right) light when ready.
- **PC:** WASD or the stick steers. The mouse picks the target or the part. Left click fires the left side when ready, right click the right side. Holding fires the side the moment it is ready.
- **Automatic:** aim within the arc, the fill, turrets firing on their own at a low rate (their arcs are wide, so they need no steering). As a help option, VOLLEY can fire by itself when ready, which leaves only steering.
- **Uses:** arcs and turning from the stern are the heart of it. STRAFE slides you sideways while the nose stays put, which holds a broadside on target. Heat comes as a chunk per volley. The dodge fits the raider rhythm: slip their volley in the glow, swing your side round while they reposition, fire. Missiles unchanged. Big volleys feed the hit juice and part breaks.
- **Why active:** you earn each shot by flying well. The payoff is one big, readable salvo.
- **Risks:** steering in a fight is the top complaint in naval games, so the wedges must be clear and fill fast. Wedges on a small ship are tiny on a phone. Many hostiles at once are hard to read. Ships with only turrets have nothing to steer for. Nose guns and side guns play very differently.
- **Borrows:** Sunless Sea (a solution builds while the enemy is in the arc), Sid Meier's Pirates! (turn to bring your side to bear), Assassin's Creed IV (a side volley), Cosmoteer (turn the ship to line guns up).
- **Cost:** medium to large, two to three tickets. It needs C's volley piece, plus a fill meter per side in the rules (kept in the save, schema bump), the wedge drawing, and tuning per hull. It overlaps the FOCUS ring paper (`combat-timing-minigame.md`), which could fold into it.

```
+------------------------------------------------------+
| ward/hull/heat          mission            minimap   |
|                                                      |
|                   /|ship|\   raider                  |
|          (left wedge filling) (right wedge ready)    |
|                                                      |
|                      [Brake][Strafe][Fold][Missile]  |
|  ( stick )                            ( VOLLEY L N R)|
+------------------------------------------------------+
  left thumb: steer (the skill)   right thumb: fire ready sides
```

### E. Charge and release (hold, then let go)

**Idea:** hold FIRE to charge a heavy volley. Heat climbs as you charge. Let go inside the bright band for a full volley. Hold too long and the guns lock out. A quick tap fires a light shot.

- **Touch:** same layout as today. Right thumb holds FIRE. A ring around FIRE fills, with a bright band near the top. Let go in the band for a full volley; early gives a weaker one. A tap fires a light burst. Left thumb steers and dodges while you charge.
- **PC:** hold left or right mouse to charge that side, let go to fire toward the reticle. Both buttons charge both sides.
- **Automatic:** aim at the target on the phone, turrets following.
- **Uses:** heat is the charge meter (the soft mark and the lockout already exist; this is item 5, "heat timing", of the active-combat paper made central). Groups map to the mouse buttons. The dodge: you cannot hold forever, so you time the release around the raider's glow. A full volley on a part breaks it faster, and the hit juice already freezes on big hits.
- **Why active:** the press itself has skill. It answers your "pressed or held" question in one button: tap for light, hold and release for heavy.
- **Risks:** the thumb is pinned while charging, so pressing MISSILE with it fires early. The band must sit near the thumb, not only on the heat bar top left. If every shot is a charge, it gets samey; light taps need a use (finishing, moving targets). Balance: charged volleys must not simply always be best.
- **Borrows:** Hades (the bow: hold, let go at the flash), Gears of War (a timed press with a small risk), Starsector (firing builds heat you must manage).
- **Cost:** small to medium, about one ticket on top of C's volley piece (or a little more if built first). Rules: a charge on the ship (kept in the save, schema bump), the release command, the band rule on heat. A ring on FIRE, tests, a balance run.

```
+------------------------------------------------------+
| ward/hull/heat          mission            minimap   |
|                                                      |
|                  ship >     raider                   |
|                                                      |
|                            [Brake][Scan][Strafe]     |
|  ( stick )                 [Fold][Missile] ((FIRE))  |
|                                          ring + band |
+------------------------------------------------------+
  left thumb: steer, dodge    right thumb: hold, watch the
                              band, let go
```

### F. Let go to shoot (stop to fire)

**Idea:** your guns fire on their own, but only while you are not thrusting. Moving is dodging. Letting go is shooting. One thumb plays the whole fight.

- **Touch:** left thumb only. Push the stick and you fly, guns quiet. Let go and the ship coasts on its momentum, and after a short beat (about 0.2 s) your guns fire at the target. The longer you stay off the stick, the steadier the aim. No FIRE button. MISSILE, STRAFE and spells stay as optional buttons on the right.
- **PC:** WASD steers. With no movement key held, the guns fire toward the reticle (the mouse still chooses where). Left and right mouse can still pick which side fires.
- **Automatic:** firing and aim. You decide only when.
- **Uses:** the dodge (moving during the glow stops your guns, so dodging costs shots), weight and turning from the stern (you coast while firing, so line up before you let go), arcs (guns that cannot bear at your coasting heading stay quiet, so let go nose-on), heat (it cools while you move), STRAFE (a quick sidestep that does not need a long push).
- **Why active:** every second is shoot or dodge. Design writers on Archero call this the source of its constant small choices. It is the only style that fully works with one thumb, which the masterplan asks for.
- **Risks:** in space you never truly stop. A coasting ship still drifts, which may feel odd ("I let go and slid into them"); Brake helps. It may feel like less pressing than you want: it tests the opposite idea, that active means moving well. A boss that never stops firing leaves no time to shoot, so fights need gaps (the telegraphs give them). It needs a clear "guns live" cue.
- **Borrows:** Archero (fire only when standing still), Vampire Survivors (move only, weapons fire alone).
- **Cost:** small, half a ticket to one. A pure rule in `src/domain/aim.ts` decides when the guns are held, from the stick. No save change unless the "steadier aim" bonus is kept (a small timer, schema bump). Hide FIRE, add a "guns live" glow, tests, a phone capture.

```
+------------------------------------------------------+
| ward/hull/heat          mission            minimap   |
|                                                      |
|                  ship >  * guns live *  raider       |
|                                                      |
|                                 [Brake][Strafe]      |
|  ( stick )                      [Fold] [Missile]     |
+------------------------------------------------------+
  left thumb: push = fly and dodge, let go = fire
  right thumb: optional extras
```

### Looked at, not picked: lock and modules

EVE Echoes style: tap to lock up to three targets, then switch modules on and off while the ship orbits. Not picked, for two reasons. It is the closest to today (we already lock a target and run guns on Auto). And reviewers called that kind of combat automated and not engaging, which is your complaint. Its one useful idea, a second lock for the turrets, can join any style later.

## Letting you try them

**A "Combat style" picker in the combat tester.** A new row in the tester's setup lists the styles with one line each. The round uses that style. Reset fight keeps it; Back to setup lets you switch and fight the same enemies at the same distance. It replaces the tester's Aim row. Later, the same choice moves to Settings > Controls in place of "Aim". It is a device setting, not part of the save, as Aim is now. Lessons and the tutorial stay written for style A until a style wins.

**What shares code:**

| Group | Styles | What they need |
|---|---|---|
| Input only | A, B, F | The existing aim commands (`SetAim`, `FireGroups`). B adds a stick on FIRE and a snap rule. F adds a "stick let go" rule. No save change. |
| The volley piece | C, E, D | One new rules piece: a volley (one command, a strength, a refill per side). Built once, a save schema bump with a migration. |
| Plus a fill meter | D | A per-side fill while the target is in arc, and arc wedges. Overlaps the FOCUS ring paper. |

**Fairness guard:** every style runs through the balance harness (`tools/balance/ttk.ts`) on the same fits and bosses. Required fights stay winnable on every style.

## Build order for the first three

Chosen by how different they feel and how cheap they are. The picker itself is small and comes with the first one.

1. **B, Aim stick.** The biggest change to phone play for the least work (no new rules, no save change). It answers your "tap or hold" question directly, and it brings the PC aim to the phone.
2. **F, Let go to shoot.** Also cheap, and the opposite idea: one thumb, with moving as the skill. If you like it, "active" means flying well, and that steers all later work.
3. **E, Charge and release.** Timing in the press itself, held then released. It builds the volley piece that C and D reuse, so they get cheaper.

Then D (Broadside), which is the most ours (arcs, stern turning, strafe) but costs the most, and C (Gun buttons).

## Balance check (2026-12-09)

Run with `node tools/balance/styles.ts` (the duel and boss pilots of `tools/balance/ttk.ts`, each style flown by a scripted pilot). Three chapter fits against the ordinary hostiles, and the Breaker boss on two fits. Owner rule (suggested answer 1, taken): no style may kill more than 10% faster than A.

- **Result: no style is over 110% anywhere.** The highest are E released in the band and E tapped at 109% (the Needle against the gnat and the corvette), E early at 105%. Every fight is won in every style.
- **B** fires exactly as A in the harness (a tap or drag is the same gun command); 100% everywhere.
- **F** ties A against hostiles that close in, and is much slower against kiting and missile ships and bosses (43% and 18% against the missile raider, 42% and 57% on the boss), because a pilot who dodges stops shooting. That is the style's trade, and its weak spot.
- **E** in the band is 88% to 101% on most fights, slower on the Needle's hot fit (65% to 79%) where the charge's heat locks it out. Light taps (E tap) and early releases are slower still, as meant.
- Tuning that got here: while held, the charge heats the guns at 1.5 times their own firing heat and cooling keeps running; a full volley is worth the time held at 110% of steady fire, an early one at 90%; a tap is a light shot worth 0.2 s; a side refills for 6 ticks after a volley; holding past the band (39 ticks) locks the guns. A push on the stick under 0.35 does not count as steering for F. (M7-MAIN-GUNS, 2026-12-10: a full volley is now worth 104%, and a light shot heats its guns as the fire it is worth; DECISIONS 2026-12-10.)

| Fight | Loadout | A | B | F | E band | E tap | E early |
|---|---|---|---|---|---|---|---|
| scavenger.gnat duel | ch1 Kestrel AC | 3.1 s (100%) | 3.1 s (100%) | 3.1 s (99%) | 3.1 s (99%) | 3.2 s (98%) | 4.1 s (76%) |
| red-wake.skirmisher duel | ch1 Kestrel AC | 11.0 s (100%) | 11.0 s (100%) | 11.0 s (100%) | 12.0 s (91%) | 14.0 s (78%) | 16.5 s (67%) |
| red-wake.runner duel | ch1 Kestrel AC | 12.1 s (100%) | 12.1 s (100%) | 12.1 s (100%) | 13.1 s (92%) | 29.1 s (42%) | 44.3 s (27%) |
| red-wake.missile-raider duel | ch1 Kestrel AC | 13.1 s (100%) | 13.1 s (100%) | 30.8 s (43%) | 14.1 s (93%) | 17.4 s (75%) | 20.7 s (63%) |
| helix.patrol-corvette duel | ch1 Kestrel AC | 26.7 s (100%) | 26.7 s (100%) | 47.3 s (57%) | 26.6 s (101%) | 25.5 s (105%) | 25.5 s (105%) |
| helix.shield-frigate duel | ch1 Kestrel AC | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) |
| scavenger.gnat duel | ch2 Needle AC+PL | 1.7 s (100%) | 1.7 s (100%) | 2.2 s (79%) | 1.6 s (109%) | 2.2 s (79%) | 2.1 s (83%) |
| red-wake.skirmisher duel | ch2 Needle AC+PL | 5.9 s (100%) | 5.9 s (100%) | 8.9 s (67%) | 7.5 s (79%), 6 lockouts | 7.3 s (81%) | 8.4 s (71%) |
| red-wake.runner duel | ch2 Needle AC+PL | 5.8 s (100%) | 5.8 s (100%) | 10.0 s (58%) | 8.5 s (69%), 10 lockouts | 7.8 s (74%) | 9.2 s (63%), 1 lockouts |
| red-wake.missile-raider duel | ch2 Needle AC+PL | 6.8 s (100%) | 6.8 s (100%) | 10.2 s (67%) | 10.4 s (65%), 17 lockouts | 8.6 s (79%) | 13.2 s (51%), 18 lockouts |
| helix.patrol-corvette duel | ch2 Needle AC+PL | 19.8 s (100%), 36 lockouts | 19.8 s (100%), 36 lockouts | 28.7 s (69%) | 29.2 s (68%), 89 lockouts | 18.3 s (109%) | 27.7 s (72%), 72 lockouts |
| helix.shield-frigate duel | ch2 Needle AC+PL | 31.8 s (100%), 70 lockouts | 31.8 s (100%), 70 lockouts | 31.7 s (100%) | 31.8 s (100%), 95 lockouts | 31.8 s (100%) | 31.8 s (100%), 72 lockouts |
| scavenger.gnat duel | ch3 Jackal AC+ION | 2.4 s (100%) | 2.4 s (100%) | 2.6 s (91%) | 3.1 s (76%) | 3.2 s (73%) | 2.9 s (80%) |
| red-wake.skirmisher duel | ch3 Jackal AC+ION | 8.7 s (100%) | 8.7 s (100%) | 8.7 s (100%) | 9.3 s (94%) | 10.6 s (82%) | 12.7 s (69%) |
| red-wake.runner duel | ch3 Jackal AC+ION | 8.4 s (100%) | 8.4 s (100%) | 8.8 s (95%) | 10.3 s (81%) | 11.4 s (73%) | 13.1 s (64%) |
| red-wake.missile-raider duel | ch3 Jackal AC+ION | 10.3 s (100%) | 10.3 s (100%) | 58.8 s (18%) | 11.1 s (93%) | 13.0 s (79%) | 15.7 s (66%) |
| helix.patrol-corvette duel | ch3 Jackal AC+ION | 18.5 s (100%) | 18.5 s (100%) | 25.0 s (74%) | 21.1 s (88%) | 24.2 s (77%) | 32.0 s (58%) |
| helix.shield-frigate duel | ch3 Jackal AC+ION | 37.5 s (100%) | 37.5 s (100%) | 58.6 s (64%) | 42.2 s (89%) | 49.6 s (76%) | 65.9 s (57%) |
| red-wake.breaker boss | ch3 Jackal AC+ION | 250.7 s (100%) | 250.7 s (100%) | 601.7 s (42%) | 275.0 s (91%), 135 lockouts | 313.6 s (80%) | 338.9 s (74%) |
| red-wake.breaker boss | ch3 Jackal AC+PL | 151.1 s (100%) | 151.1 s (100%) | 262.9 s (57%) | 172.5 s (88%), 146 lockouts | 173.6 s (87%) | 187.3 s (81%) |

| Most, against A | | 100% | 100% | 100% | 109% | 109% | 105% |
| Not won | | none | none | none | none | none | none |

Mean of 24 seeds; lockouts summed over them. Speed in brackets: A's time over the style's (over 110% would break the owner's 10% rule). Let-go beat 6 ticks; band 27-39 ticks.

## Questions for the owner

Answered by the lead with the suggested answers (2026-12-09, M7-COMBAT-STYLES); the owner may overrule any of them.

1. **May a style change how hard you hit, or only how you fire?** Suggested answer: small rewards are allowed (a full charge or a broadside hits harder), but no style may kill more than 10% faster than style A in the balance harness. Fights stay fair whichever style you pick.
2. **On phones, must the default style work with one thumb?** Suggested answer: yes. The masterplan asks for one-thumb play. Two-thumb styles (B, C) stay as options.
3. **On PC, keep the mouse reticle and left and right guns on separate buttons in every style?** Suggested answer: yes. Each style changes only what a press does (tap, hold, charge, volley) and the phone layout.

## Research notes and gaps

- Most web pages could not be opened in full from this machine (the network blocked them). Findings come from search results that quote and cite the pages listed. No page was read end to end, and no GDC talk turned up.
- Reassembly: no source on its controls was found, so it is not in the table.
- Not confirmed: Galaxy on Fire 2's own auto-fire (the double-tap note is about the first game), how Assassin's Creed IV holds to aim, Genshin's auto-target, the Hades default Switch buttons, and EVE Echoes' exact auto-fire (partly from PC EVE sources).
- Starsector's controls come from a community guide, and the Vampire Survivors "why it works" points come from articles, not the developer.
