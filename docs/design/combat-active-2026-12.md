# Why combat isn't exciting yet, and what to add

Status: **paper design, for owner review** (2026-12-08, ticket M7-COMBAT-ACTIVE). Only the PC aim (Part 1 below) is built. Nothing else here is.

## What the owner said

"I'm also still not in love with the combat. I feel like it's missing something. ... I want the players to feel like active in it. ... Right now, combat's just not exciting." (2026-12-08)

## What is missing

A fight today goes like this. You pick a hostile. You press FIRE. Your guns aim themselves. You watch two health bars until one of them empties. Four things are missing.

1. **No skill in aim or timing.** The guns aim, choose and fire for you. A good pilot and a new one get the same result from the same ship.
2. **No dodge you can time.** A raider glows for 0.7 s before it fires (the charge telegraph). You can see it coming, but nothing you do in that moment pays off much. Hostile shots can miss you since M6-COMBAT-04, and STRAFE (Shift) helps, but only as a slow average. There is no "I saw it and I got out of the way" moment.
3. **Weak hit and kill feedback.** A hit is a small spark and a bar going down. A kill is a short shake, a burst and a wreck. There is no pause on a big hit, no debris worth watching, and nothing that says "that was your shot".
4. **Few decisions.** Once FIRE is on there is little to choose. Which part to shoot, when to stop to cool down, and when to cast a spell rarely change the result.

## What to add, best fun for the effort first

**Built now (Part 1): the PC manual aim.** On PC, Settings > Controls > Aim: Manual. The mouse is the reticle. Left click fires the left guns, right click the right guns, middle click or X fires them all, F fires the missiles. A gun fires only if it can turn toward the mouse. The reticle shows which groups can reach the mark. Point at a limb and the hits go to that limb. Auto stays the default.
This gives aim skill on PC (item 1 above). It also gives the commands that items 3 and 4 below need.

1. **Dodge through the telegraph.** *Player:* when a raider glows, STRAFE or boost across its line in the last moment, and the whole volley misses with a whoosh and a short flash. *Cost:* small. The charge cycle, STRAFE and the per-shot hit rolls exist. It needs a "clean dodge" window in the domain, one render cue, one sound, and tests. No save change. (Part 1: no.)
2. **Hit and kill juice.** *Player:* feels each hit. A big hit freezes the frame for two or three frames. A kill throws debris, kicks harder and plays a heavier boom. Your last shot gets a bright mark. *Cost:* small to medium, render and audio only, no rules change. It must follow Screen effects and Reduce motion. (Part 1: no.)
3. **Part targeting that pays.** *Player:* chooses what to break. Shoot the engines and it slows. Shoot a gun and that side goes quiet. Shoot the shield generator and the shield drops. *Cost:* medium. Parts exist on the Glassmother and in the subsystem rules. Each hostile kind needs two or three parts in content, art for a broken part, and tests. (Part 1: aiming at a part is built; the rewards are not.)
4. **Phone Assist.** *Player:* stays on Auto, but taps a part of the hostile to focus fire there, or drags from FIRE to sweep the aim for a moment. *Cost:* medium. It reuses Part 1's SetAim and FireGroups commands. The work is the touch gesture and a clear on-screen hint. (Part 1: the commands, yes; the touch side, no.)
5. **Heat timing.** *Player:* holds fire to the edge of the heat bar, then lets go. Stopping inside the top band vents fast and gives the next volley a small boost. Overrunning it locks the guns out. *Cost:* small. Heat, its soft mark and the lockout exist. It is one domain rule, a band on the heat bar, and tests. The FOCUS ring paper (`combat-timing-minigame.md`) is a bigger version of the same idea. (Part 1: no. On PC, holding a button is now the trigger, so this fits well there.)
6. **Spells as big moments.** *Player:* fills a charge with hits and clean dodges, then casts a spell that stops the fight for half a second and changes it. *Cost:* medium. Spells exist (M7-SIGILS). The work is the charge, the cast moment and its tuning. It must not touch the shield or spell effects being worked on elsewhere. (Part 1: no.)

## Notes for whoever builds these

- Items 1 and 2 together are the biggest change in feel for the least work. They fit in one ticket.
- If FOCUS (the timing ring) is ever built, it needs a key other than F, which now fires the missiles.
- Every rule stays in `src/domain` and is reached through commands, as Part 1 does.

## Questions for the owner

1. **Next combat ticket: the dodge (item 1) and the juice (item 2) together?** Suggested answer: yes, one ticket, then a play-test.
2. **Should Manual aim become the PC default when a mouse is found?** Suggested answer: not yet. Keep Auto until you have played Manual for a session. Then switch PC to Manual and keep the tutorial on Auto.
3. **Phone: build Assist (item 4), or keep phones fully automatic?** Suggested answer: build Assist as an option. Auto stays the phone default.
