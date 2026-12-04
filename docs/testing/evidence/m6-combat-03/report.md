# M6-COMBAT-03 combat clarity: evidence

Branch `m6-combat-03` (from `claude/optimistic-newton-c2ems9`), merged. Source: the 2026-12-04 playtest (`docs/design/owner-feedback-2026-12-04.md`, phase P1). Everything here is **candidate**. Save schema unchanged.

## What was built
1. **Your fire louder and bigger.** Player flash 2 (3 heavy), rimmed; light 42 (50). Hostile flash 1 (boss 2), light 28 (boss 40) (`shotScale`). Bolts have a rim and a longer solid trail; beams have an outer rim. A gun kicks back 1 px (2 px heavy) for one or two ticks. Hostile shots keep their coral diamond, dotted trail and star flash. Player gun samples are mixed hotter, the hostile shot cue is spaced out, and missile launch is scaled per side.
2. **Guns show what they can reach.** `mountAim` now covers fixed mounts too. Swivels use 32 steps and gimbals 64 (seven poses in 40°). Outside its arc a gun parks at its limit in a steel-2 tint with an ochre tick on a navy rim (ochre 4 for 450 ms, then ochre 3; it never blinks). The rule is in `art/style/design-languages.md` and `src/render/gun-pose.ts`.
3. **Visible targeting.** Lock reticle: coral brackets that snap in 2 px per shot, teal notches (white on a shot), a pip, and firing marks (the only firing mark under Reduce motion). The button carries `data-fire`; a "2/3" badge shows when some guns bear; it says OFFLINE while the guns are knocked out. Auto-target: `autoTarget` in the domain step (emits TargetChanged), never over your selection and never while docked. ATTACK still opens fire.
4. **Combat-start alert.** Once per engagement (`stepEngagement`, `src/application/combat-clarity.ts`): a banner (UNDER ATTACK, who, charging or firing), a 4 px coral frame (two pulses in 1.2 s, then a fade over 2.6 s; never a fill) and a sting (`combat.engaged`, -19.9 dB RMS, peak -9.2). It ends when no hostile is left, when you dock, or after 12 s of calm. Reduce motion or Screen effects off: steady.
5. **Outages.** A row with icon, countdown ("GUNS OFFLINE 4s"), bar and one reason line for guns, engines and shields; the existing down/up sounds still play.

## Every screen in flight

| Screen | Behaviour |
|---|---|
| Menu, journal, map, codex, settings, pilot card | paused (`menuPaused`) |
| Target details | paused (`infoPaused`) |
| Defeat card | paused (`defeatPaused`) |
| Dialogue / comms | the world does not step |
| Station sheet | docked; hostiles don't fire at a docked ship |
| Title / intro | loop not running |
| App in background | paused |
| Coach cards, toasts | non-modal; the alert shows above them |
| Colony sheet | does not pause; the banner shows over it for 6 s with "Back to flight" (one tap) |
| Rotate hint | now pauses (did not before) |

## Audio per side
Mix level = sample RMS + 20·log10(gain × side level), dB.

| Cue | Before | After | How |
|---|---|---|---|
| Autocannon (yours) | -29.2 | -23.5 | gain 0.169 → 0.327 |
| Pulse laser (yours) | -27.8 | -23.5 | gain 0.229 → 0.378 |
| Plasma (yours) | -29.6 | -23.0 | gain 0.202 → 0.43 |
| Ion (yours) | -22.4 | -22.4 | unchanged |
| Railgun (yours) | -23.5 | -23.5 | unchanged |
| Missile launch, yours | -28.5 | -23.4 | side level 1.8 |
| Missile launch, theirs | -28.5 | -32.9 | side level 0.6 |
| Hostile shot cue | -33.6 | -33.6 | at most 4 per second (gap 140 → 250 ms) |
| Hostile shot + hull hit | -27.2 | -27.2 | hit-cue gaps 170 → 220 ms |

Every player shot is at least 3 dB over a hostile shot with its hit, at least 9 dB over the shot cue alone and at least 6 dB over a hostile missile launch (held by a unit test). Synth fallbacks rendered offline: autocannon -28.7 → -24.9, pulse laser -27.3 → -23.0, plasma -40.8 → -35.7; the synth railgun (-31.1) and plasma stay below the synth hostile shot with a hit (-26.6).

## Captures
`tools/qa/combat-clarity-capture.ts` (QA_LABEL, QA_ROOT, QA_PORT, QA_ONLY): prepared saves, production build, headless Chromium, read-only probe `beltbornGuns` (only with `?e2e=1`). Phone 844×390 (touch, 2x) and PC 1600×900. `before/` is the base d812849; `after/` is this branch.

| Scenario | Files | After | Before |
|---|---|---|---|
| Start | `*-start-strip.png`, `*-start-alert.png`, `*-start-last.png` | banner and frame at 2.2 s, auto-select at 2.8 s | no alert, nothing selected |
| Firing | `*-firing-*` | gimbal, reticle, rimmed flash and bolt; parks at 1.5 s as the raider circles out | — |
| Behind | `*-behind-*` | parked at +17° with the tick; NO ARC | — |
| Jackal | `*-jackal-*` | turret and starboard gun on target; port gun parked at its 160° edge, then 11° | — |
| Outage | `*-outage-*` | outage row; OFFLINE on the button | — |
| Reduce motion (phone) | `phone-reduce-motion-*` | static banner and frame | — |

Fixed after reviewing the captures: the tick lost over a pale moon (now opaque palette pixels on a navy rim), the banner covering PIP's card (moved to 63% height, below the ship), the outage row layout, FIRING shown while the guns were offline.

## Checks
`tests/unit/combat-clarity.test.ts` (21 tests); `firing-arcs.test.ts` and `combat-depth.test.ts` updated. On the merged branch: `npm run check` exit 0 (82 files, 1,106 tests); `npm run build` exit 0. `validate:repo` ok. `qa:capture` not run.

## Owner questions
1. ATTACK still opens fire; or should guns fire on their own once a hostile is auto-targeted?
2. Keep the fixed-gun gimbal (64 steps, ±20°) and the parked look (steel-2 tint plus ochre tick)?
3. The levels and the sting need listening by ear.
4. Banner words ("UNDER ATTACK") and outage reasons; should the reason state the 30%-of-hull rule?
5. PIP barks when a fight starts or a system drops? None written (they would need voicing).

## Not verified
Feel in motion and frame time on a phone; audio by ear; the colony sheet's Back to flight, the rotate pause and Screen effects off (not captured); the target chip can still sit over the ship or under the banner at close range (placement predates this ticket).

## Fix after merge (lead)
On the phone capture the outage row (then in the top banner band) ran under PIP's lesson card, cutting off its reason line, and covered the sector name. `#outages` now sits low in the middle above the toast line (`index.html`, `src/ui/flight-hud.css`, max width 46vw), and PIP's card placement treats it as something it must not cover (`src/ui/coach.ts`). Re-captured: `after-fix/` (outage and start scenarios, phone and PC): the row, the reason line and PIP's card are all readable. Still open: the lock reticle can sit over the sector-name label when the target is near the top (placement predates this ticket).
