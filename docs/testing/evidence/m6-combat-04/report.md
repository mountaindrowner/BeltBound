# M6-COMBAT-04 misses, accuracy and the strafe boost: evidence

Built from the owner's answers of 2026-12-05 (verbatim in DECISIONS) to the questions in `docs/design/combat-misses-and-dodging.md`. Branch `m6-combat-04-build` (from `da22ba5`). Save schema 26. Everything here is **candidate**. Written by the lead from the agent's hand-off (the agent's write was refused).

## What was built
- **Accuracy per gun** (`src/domain/accuracy.ts`, constants in `content/combat.json` `accuracy`): chance = clamp(accuracy × (1000 − evasion)/1000, 25%, 95%). Evasion = the target's size (240‰ small to 80‰ large, between tracking radii 10 and 40) × its speed across the line of fire (full at 160 u/s) × range (0.8 close, 1.2 at the gun's reach) × the gun's tracking factor. Deterministic stateless rolls (FNV-1a seed plus a golden-ratio Weyl step per shot, so misses don't come in runs). Pass side: left 3/8, right 3/8, over 1/8, under 1/8.
- **Per-weapon accuracies**: autocannon 80%, pulse laser 88%, ion 85%, railgun 92% (tracking 550), lance 90% (tracking 650); missiles home and never roll.
- **Hostile aim**: every hostile gun 75%; the Breaker, Crownbreaker, Comet Maw and Glassmother guns 80%.
- **Danger kept (Q7)**: hostile hits do nominal × 1000/accuracy, so a ship holding course takes the same DPS as before; player hits do nominal × 1000/(accuracy × 0.86) (reference evasion 140‰, what hostiles show flying their attack circle). Beams take chance/reference of each tick instead of rolling. Missiles, rams, turret escorts and scripted hits are not rolled.
- **Other rule changes**: continuous hostile guns fire one rolled shot per `HOSTILE_GUN_BEAT` (9 ticks) at the same DPS; the phase screen gives chance 0 (`PhaseEvaded` + `ShotMissed`); a hostile becomes your auto-target from its first shot, hit or miss; the M4-13 tracking damage cut (`hitPermille`) is removed (tracking now feeds evasion).
- **How a miss looks**: the bolt flies past the hull edge + 6 px on the left or right, over (lifted, shadow on the hull) or under (drawn below the sprite); new cue `combat.near-miss`; no MISS text. Reduce motion: the bolt stops just past the hull.
- **STRAFE**: Needle 110 u/s, Pipit 100, Shade 110, Wasp 120 (cooldown 2.5 s), Manta 100 (3 s). The `Strafe` command kicks the ship across its nose without turning, held to its top speed; side from the stick's push across the nose, else the current drift (≥ 20 u/s), else opposite the last kick. Refused docked, during an edge recall, with engines knocked out, or recharging (`strafeBlocker`, shared by command and button). Button `#btn-strafe` beside SCAN, before FIRE, only on a strafe hull with a hostile selected or one attacking within 700 units ("Strafe" / "Strafe 2s"); PC key Shift. Hangar summary "Side thrusters (STRAFE)"; ship page and module cards show accuracy and tracking.
- Save schema 26: `systems.strafe {readyTick, side}`; v25 migrates to `{0, null}` (fixture `tests/fixtures/save-v25-shale-needle-under-raider-fire.json`).

## Checks (agent's branch)
- `npm run check`: exit 0 (86 files, 1,174 tests; was 83 and 1,122). New: `tests/unit/accuracy.test.ts` (32), `tests/integration/strafe.test.ts` (12). Changed with the same intent, no bound weakened: fixed-damage gun tests count landed and missed shots; the Silent Vault sentry test repairs the ship first (the soothe run before it leaves a path-dependent hull); the combat-depth tracking test rewritten for evasion; the colonies test uses `hitDamage`; schema literals 25 → 26.
- `npm run build`: exit 0. `npm run qa:capture`: not run.

## Time to kill (`node tools/balance/ttk.ts`; `ttk-before.md`, `ttk-after.md`; hit rates yours/its)

| Fight | Before | After |
|---|---|---|
| Breaker, Jackal AC+ION | 6.3 min | 5.1 min (76%/80%) |
| Crownbreaker, AC+PL+ION | 6.2 min, 2 retreats | 6.3 min, 2 retreats (81%/81%) |
| Crownbreaker, sink+shield+armour | 5.4 min | 4.5 min |
| Comet Maw ch5, AC+RAIL+ION | 6.5 min | 5.9 min (81%/78%) |
| Glassmother ch6, AC+RAIL+ION | 6.7 min | 6.5 min (83%/78%) |
| Glassmother ch4, AC+PL+ION armoured (not asserted) | 8.8 min, 1 retreat | 13.6 min, 2 retreats |
| Kestrel AC vs skirmisher | 12.0 s, −31% hull | 10.5 s, −25% |
| Kestrel AC vs patrol corvette | 29.0 s, −97% | 27.5 s, −99% (now a win) |
| Kestrel AC vs shield frigate | lost | lost |

Hit rates measured about 67–87% (yours) and 67–83% (theirs). The asserted boss windows hold (Crownbreaker 7.35–7.77 min across seeds against the bound of 8; Maw about 5.8). Strafing pilot, Needle AC+PL against a patrol corvette: 22.5 → 17.8 s; the raider's hit rate 73% → 64%.

## Captures (`after/`, with `log.txt`)
`QA_TICKET=m6-combat-04 QA_LABEL=after QA_AUDIO=0 node tools/qa/combat-clarity-capture.ts`: phone 844×390 and PC 1600×900; strips centred on the ship, a frame every 0.1 s, labelled with misses in flight and the button state.
- `{phone,pc}-miss-incoming-strip.png`: a raider firing at a Needle holding course; hits land, misses pass left and right.
- `{phone,pc}-miss-incoming-pass-strip.png`: the Needle crossing the raider's fire.
- `{phone,pc}-miss-own-strip.png`: your own misses (left, right, over with a shadow, under).
- `{phone,pc}-strafe-button-{1,2}.png`: the button in the action row (no overlap between brake, scan, STRAFE and FIRE in any still).
- `{phone,pc}-strafe-kick-strip.png`: the kick (velocity 0,0 → −107,0 by tap, −108,0 by Shift), puff and countdown.
- `phone-miss-reduce-motion-strip.png`.

Seen: misses read as passing beside the hull; over and under passes are subtle at 1x; the camera follows the ship, so the kick reads as the scene sliding.

## Not verified
On a device or by a person in motion; the whoosh by ear (not panned by side); single misses are easy to lose at phone scale; a beam miss has no graze flicker; the target card shows no hit chance; tooltip rows not captured.

## Merged with M6-SHIELD-01 (lead)
Hits that land stop on the shield bubble; misses fly past the hull from the target's centre (`flight-scene.ts`: `shotLands` only for hits). The capture tool keeps both strip kinds (`strip` for shields, `missStrip` for misses).

## Owner questions
1. The Kestrel and Jackal have no strafe; should the starter ship?
2. Is STRAFE the right word; a PIP lesson the first time a strafe hull meets a raider?
3. A kick takes a raider's hit rate from about 75% to 70%; stronger?
4. Most boss fights run a little faster (Breaker 6.3 → 5.1 min); tune back up?
5. One unasserted Glassmother fit went 8.8 → 13.6 min (an extra retreat); acceptable?
6. Approve the masterplan §13.3 wording proposed in DECISIONS?
