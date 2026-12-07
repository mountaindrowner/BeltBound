# Sigils, first four (M7-SIGILS-01): build notes

Owner-approved scope (2026-12-07): internal sigil sockets by hull class, two spell buttons, spells paid from the Shield, the first four sigils, sold by a vendor, enemies later. The design paper is `runes-and-spells.md`; this page records what was built and the choices made on the way. All of it is candidate until the owner plays it.

## What is in

- **Sockets.** Every hull gets internal `sigil-N` sockets after its own slots: small 1, medium 2, heavy 3, capital 4 (`content/sigils.json` `sockets`). They are added to the hull's slots when content loads (`withSockets` in `src/content/sigils.ts`), so the Workshop, the ship page, fit checks, trial fits in the battle sim and save checks all see them with no special case. Only sigils go in them, and sigils go nowhere else.
- **Sigils are modules** (slot type `sigil`, power 0, one of each per ship). They belong to the ship and are fitted at a Workshop with the ordinary Buy & fit and Install commands. At most two spell sigils fit (one per spell button; `slotBlocker` says so). Passive sigils (auras) have no limit beyond the sockets.
- **The four.**

  | Sigil | Kind | Price | Shield cost | Cooldown | What it does |
  |---|---|---|---|---|---|
  | Ripple ward | aura | 2,600 Cr | none | none | a hit on the Shield sets it ringing for 2 s; the next hit inside the window lands 25% lighter. +1 Heat a second, always. Not on rams. |
  | Arc chain | spell | 2,400 Cr | 20% | 7 s | ion bolt (40) at the lock, or the nearest fair hostile in a 70° cone within 260; then up to 3 jumps within 150 to hostile ships or hostile missiles, 70% each jump (40, 28, 19.6, 13.7). Ion profile: hull 0.4, shield 1.3, disable 2.0. |
  | Sunseed | spell | 3,200 Cr | 25% | 12 s | thrown along the nose at 170/s; after 1 s, or on touching a hostile, collapses for 0.5 s pulling hostiles within 130 in at 70/s (not bosses, parts or sentries), then bursts for 45 explosive within 70 and takes hostile missiles inside with it. |
  | Fold | spell | 2,000 Cr | 4% | 4 s | the ship jumps 2 of its lengths (at least 64) the way the stick points, nose kept; shots in flight miss for 0.6 s (the phase-screen rule). Falls short of rocks; refused with no room. |

  Every spell also holds the Shield's recharge for a moment (1.5 s; Fold 0.3 s). A cast never costs more than the Shield holds: with too little it is refused and the button says how much it needs.
- **Fair targets only.** Spells strike hostiles on the attack, the lock, or wildlife you have provoked; a patrol that is not after you and resting wildlife are left alone, so a spell never starts a fight by accident.
- **Commands and events.** `CastSpell {button, direction}` (validated: button 1 or 2, direction finite or null; replaying an id does nothing). Resolution is in the domain (`src/domain/sigils.ts`, stepped in `stepCombat` after missiles). Events for the renderer and sound: `SpellCast`, `ArcChained`, `SeedCollapsed`, `SeedBurst`, `Folded`, `WardRippled`, and `HostileHit` with `spell: true`.
- **Save schema 31** (`systems.sigils`: cooldowns per socket, the hold, fold and ward windows, casts in flight). A v30 save loads with empty sockets; fixture `tests/fixtures/save-v30-jackal-shale-missile-raider-in-flight.json` was written by build 7b9b87b. Old-save tests only gained `sigils: undefined` beside the existing `strafe: undefined`; no bound was loosened.

## The vendor: the Drift Freeport, for now

No Quor vendor exists yet (no Quor station or trader is in the content), so all four are sold at the **Drift Freeport Workshop** (`station.drift.freeport`). Reason: the Drift system is where the Quor's humstones are found, so a Freeport stall reselling Quor sigils fits the fiction, and the Freeport is reached around chapters 2 and 3, when a first sigil should arrive. Alternative if the owner prefers: Dock Nine (earlier, the home port). Moving the shop is one line in `content/sigils.json` (`shop`). When the Quor get a station, the shop moves there.

## The flight HUD: two spell buttons, six controls

- Two spell buttons beside the context button (`#btn-spell-1`, `#btn-spell-2`), shown **in a fight only** (like STRAFE): the sigil's icon, the Shield cost top left, the countdown bottom right, a violet ring filling while it recharges, and Q or R top right where there is a keyboard. Q and R work whenever undocked; they do nothing on a ship without that spell (no toast for a stray key).
- **Greyed with a reason.** A button that cannot cast is greyed (`aria-disabled`), its cost and border turn red when the Shield is too low, and tapping it still sends the command so the refusal shows as a toast ("Shield too low: needs 22", "Recharging 4s", "No hostile in reach", "No room to fold", "Engines knocked out"). The reason is also the tooltip and the accessible name.
- **At most six persistent combat controls** (masterplan §4). In a fight the stick, the context button (FIRE) and BRAKE are always there, which leaves three. Spells take their places first; the phase screen, then STRAFE, then SCAN fill what is left and the rest are hidden until the fight is over (their commands stay on the keyboard). With no spell sigils nothing changes from before. `kitHidden` in `src/application/spell-views.ts`, tested in `tests/unit/spell-views.test.ts` and in the sigils integration test. The context button's small extras (for example SURRENDER) are situational, not persistent, and are not counted.
- Fold aims with the stick (any push past a third); centred, it goes along the nose. Arc chain aims at the lock, else ahead; Sunseed along the nose.
- With spell buttons the cluster reaches the middle of a phone, so the toast moves beside the cluster instead of sitting centred under it.

## The look (art/style/depth-and-shapes.md)

`src/render/spell-fx.ts`: shapes by job (tetrahedra for the weapon spells, a cube for Fold, a hexagonal prism for the ward), 3D turned and projected with slight perspective, whole-pixel lines, far edges darker and broken and drawn first, the ward's far half in the `wardBack` layer under the hull, the violet ramp with one prism glint. Arc chain: jagged bolts landing one after another, a flaring tetrahedron at each strike. Sunseed: a growing, turning tetrahedron with two orbiting motes; collapsing, a shell of two tilted great circles closing in with motes drawn after it; then the burst, the shell opening. Fold: a cube left where the ship was, a cube opening where it lands, a measured dotted line between. Ripple ward: faint and broken out of a fight, solid in a fight, white with a glint while it rings. Reduce motion: one still pose for every shape, nothing grows, travels or turns; burst, collapse and fold are one short ring or pose. Pools are fixed (4 arcs of 4 links, 4 bursts, 2 folds, 6 seeds); nothing is allocated per frame.

Icons `icon.hud.sigil-{ripple-ward,arc-chain,sunseed,fold}.24` (`art/recipes/icons/`, provenance `icon.hud.sigil-` in `art/provenance/m0-local-generation.json`) use the job shapes again: hexagon, triangle with a bolt, triangle with a seed, cube with an arrow. The ship page draws sigil sockets with the crystal icon, their leaders running to the hull's heart. Sound reuses existing cues (Fold the phase cue, other casts the glass chime, the Arc's strike the ion cue, the burst an explosion).

## Numbers: time to kill with and without sigils

`node tools/balance/ttk.ts --sigils`. The pilot policy casts Arc chain whenever it reaches, Sunseed with the nose on at seed range (120 to 300), Fold across a missile or a hostile starting to fire, and keeps a quarter of the Shield back for the damage spells. Each cell: time to kill, then hull plus Shield lost. The battle sim counts spell damage and casts (`spellDamage`, `casts` in its result).

| Fit | Sigils | Skirmisher | Missile raider | Patrol corvette | Shield frigate | 3 skirmishers | Raider + 2 runners |
|---|---|---|---|---|---|---|---|
| ch3 Jackal AC+ION | none | 8.5s (-12%) | 10.0s (-10%) | 18.5s (-32%) | 38.2s (-56%) | 23.5s (-58%) | 27.5s (-81%) |
| ch3 Jackal AC+ION | Ripple ward | 8.5s (-9%) | 10.0s (-10%) | 18.5s (-25%) | 38.2s (-48%) | 23.5s (-45%) | 27.5s (-64%) |
| ch3 Jackal AC+ION | Arc chain | 7.0s (-13%) | 7.5s (-20%) | 17.0s (-37%) | 34.5s (-60%) | 22.5s (-57%) | 24.5s (-70%) |
| ch3 Jackal AC+ION | Sunseed | 7.0s (-17%) | 8.6s (-19%) | 17.0s (-38%) | 36.0s (-61%) | 27.5s (-52%) | 24.0s (-78%) |
| ch3 Jackal AC+ION | Fold | 8.5s (-12%) | 10.0s (-13%) | 20.5s (-31%) | 39.5s (-59%) | 25.4s (-65%) | LOST at 31s |
| ch3 Jackal AC+ION | Arc + Sunseed | 5.5s (-20%) | 6.5s (-22%) | 15.0s (-40%) | 35.0s (-66%) | 19.0s (-51%) | 17.0s (-60%) |
| ch4 Jackal AC+PL+armour | none | 6.5s (-6%) | 7.5s (-9%) | 13.8s (-22%) | 28.4s (-45%) | 19.8s (-37%) | 17.8s (-40%) |
| ch4 Jackal AC+PL+armour | Arc chain | 5.1s (-12%) | 5.8s (-11%) | 12.0s (-27%) | 25.5s (-49%) | 15.0s (-37%) | 16.4s (-43%) |
| ch4 Jackal AC+PL+armour | Sunseed | 5.1s (-14%) | 6.0s (-13%) | 12.4s (-28%) | 27.5s (-48%) | 14.5s (-38%) | 15.0s (-45%) |
| ch4 Jackal AC+PL+armour | Fold | 6.5s (-7%) | 7.5s (-12%) | 13.8s (-21%) | 28.4s (-43%) | 20.5s (-38%) | 18.4s (-49%) |
| ch4 Jackal AC+PL+armour | Arc + Sunseed | 3.8s (-18%) | 4.5s (-20%) | 10.5s (-30%) | 25.8s (-50%) | 10.4s (-35%) | 11.1s (-45%) |

Reading it: one damage spell takes about 8 to 25% off a fight and costs a little more damage taken (the Shield it spends). Two take 20 to 47% off pack fights, which is about the most a pair of buttons should do. Ripple ward takes no time off but cuts damage taken by up to a fifth in long and pack fights. The ch2 Kestrel loses every pack fight with or without sigils (sigils do not rescue an underbuilt ship; full table from the command above).

**Fold is about break-even in the harness.** Its value is positioning (out of a missile's line, behind a gunship's arc) that this simple pilot does not exploit; at zero cost it already cut damage (corvette -32% to -24%), so the price looks right but the policy is naive. It lost the raider pack once, at 31 s, when a fold put it among the runners. It needs a playtest before more tuning.

## Choices made without the owner (all reversible)

1. Freeport, not a Quor vendor (none exists); one line to move.
2. Sigils as modules from their own content file, not a new system: the Workshop, the locker, resale and the sim's trial fits all work unchanged.
3. Spell buttons only in a fight; Q and R always. Out of a fight the HUD is as before.
4. The kit gives way to spells (phase, then strafe, then scan stay) rather than shrinking buttons or adding a seventh control.
5. Fair targets only, so a spell cannot start a fight with a patrol or wake resting wildlife.
6. Ripple ward does not soften rams.
7. No PIP lesson card for sigils (a card needs voiced lines); the Workshop description and the button reasons do the teaching. Lines that would want voicing: none were written (no dialogue, PIP or bark lines in this ticket).
8. Existing sounds reused; no new audio.

## Not done, or weak

- Enemies with sigils (owner: later).
- No PIP lesson or tutorial for spells; a first-sigil hint would help.
- Fold's balance is unproven (above). Sunseed thrown straight up a landscape phone collapses near the top edge; thrown across the screen it stays in view.
- The four icons and every spell effect are candidate art, seen only in browser emulation, not on a device.
- Spell damage is not shown on the battle sim's result card (the numbers are in its result).
