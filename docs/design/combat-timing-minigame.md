# Combat timing mini-game: the firing solution (design, for owner review)

Status: **paper design, not built** (2026-12-03, roadmap phase D). Ticket M6-COMBAT-02 from the owner's PC playtest ("Combat feels passive. Add a timing mini-game while pursuing: tap at the right moment for a better shot or precision", `owner-feedback-2026-11-30.md`). Every number is a starting value for tuning. Example UI words are **placeholders** for the narrative pass.

## Player fantasy

You are a pilot, not a passenger. Keeping your guns on a moving target builds a firing solution; the moment it locks, you squeeze for a clean, aimed volley that finds the engines instead of spraying the hull. Flying well and timing well are the same skill.

## The loop (phone and PC)

1. You fire as today: select a hostile, tap ATTACK (`SetFiring`); every gun in range and in arc fires (src/domain/arcs.ts).
2. A **solution ring** closes around the target reticle while at least one gun bears. It closes faster when the target sits near a gun's arc centre and inside half its range, slower when the hostile is `repositioning` or `fleeing` (it is jinking), and it pauses while no gun bears. So turning the hull and closing distance (the pursuit) is what fills it.
3. When the ring closes, a **window** opens: about 0.6 s of "good", with a 0.2 s "perfect" centre. One tap of **FOCUS** grades it.
4. Grade:
   - **Perfect**: a focused volley for 3 s.
   - **Good**: the same for 2 s.
   - **Early/late or no tap**: the ring re-opens from half; an early tap also adds a small heat cost (5 heat), so mashing does not pay.
5. Cooldown 4 s, then the ring starts again. One ordinary fight (30–75 s, masterplan §9) gives roughly five to eight chances.

**What a focused volley does** (precision, not raw power, because combat is already too easy: `docs/balance/FINDINGS.md` items 3–4):
- Slow-tracking guns hit small ships fully (`hitPermille` treated as 1000), so a railgun on a skiff becomes worth it.
- Hull damage counts double toward the hostile's next subsystem outage (`subsystems.everyHullPermille`), so engines go down sooner. This feeds capture and boarding, which already reward disabling (`OfferSurrender`, `StartBoarding`).
- Perfect only: +10% damage on the volley.

**Phone**: FOCUS appears in the secondary action slot next to ATTACK only while firing, keeping the masterplan's limit of six persistent combat controls. It is a large button and needs no aim: the ring is a cue, not a target to touch. **PC**: the same button, plus a key (proposed F; E and Enter are already the context action, and keys are not required on phones).

## How it plugs in (domain pure, UI by command)

- **State**: `systems.focus = { lock, windowTick, untilTick, readyTick, grade }`, the same shape as the phase screen's `{ untilTick, readyTick }`. `lock` advances in `stepCombat` from the arcs and range already computed by `gunBearings`; no randomness.
- **Command**: `Focus { assisted: boolean }`. The domain grades it against `state.tick` and the stored window; the UI never decides the grade. It is refused (with a reason) when not firing, guns are locked out by heat or the weapons subsystem is down, or it is on cooldown. Replays and tests stay exact because commands are applied at a tick.
- **Effects**: `playerVolley` reads `focusActive(state)` for the tracking waiver and the damage bonus; `takeHullLoss` takes the outage weighting. No new damage path.
- **Hostiles**: unchanged. Their telegraphs (`charging`) stay the warning to dodge; reading a hostile's charge as a "counter" window is an owner question, not in this design.
- **Escorts and the wing**: focus applies to the selected target only.

## Optional, auto-resolve and accessibility

- **Setting: Combat timing** (device setting, like Reduce motion): **On** (default), **Assist**, **Off**.
  - **Off**: no ring, no button; combat is exactly today's.
  - **Assist**: the UI sends `Focus { assisted: true }` at the window's centre by itself; the domain caps an assisted grade at Good. One-thumb play keeps most of the benefit with no timing.
- **Relaxed timing** (sub-option): window 1.0 s good and 0.4 s perfect; the ring closes 30% slower.
- **Reduce motion**: the ring becomes four pips that fill in steps (no sweep, no pulse); the window is a steady highlight.
- **Colourblind**: the grade shows as a shape and short word (placeholder "PERFECT" / "GOOD" / "EARLY"), not colour; the ring has an outline in both palettes.
- **Not sound-only**: a tick sound and an optional haptic pulse mark the window, but the visual ring is always enough.
- **Pause and interruption**: dialogue, docking, app pause, blur or tow clear the window and cooldown; nothing runs while the world is paused.

## Rewards and balance guardrails

- No credits, cargo or loot come from the mini-game; it changes only how a fight goes. The no-easy-profit checks are untouched.
- **Ceiling**: perfect play may cut time-to-kill by at most 10% and time-to-disable by at most 25% against the M4 roster. `tools/balance/ttk.ts` gains a "perfect focus" column, and a test fails if the ceiling is passed.
- Off and Assist never fail a fight that On would win: required missions and bosses are tuned with Off.
- Bosses: focus works on the current phase's exposed part only (shield-wall generators, limbs and shells keep their own rules).
- This should wait for, or be tuned together with, the owner's decision on the combat retune (FINDINGS: raids that grow, real cargo risk); otherwise it makes an easy fight easier.

## Save impact

Schema bump **25 → 26** (or the next free number if another phase-D change lands first): `systems.focus` with a quiet default; the migration adds it. The device setting is not in the save. A fixture and a round-trip test as usual.

## Art and audio (owner-approved PixelLab budget needed)

- Ring, pips and grade glyphs: small UI shapes we can draw in code to match the HUD icons; **0 generations** if drawn by hand. A focused-volley tracer variant comes from the existing weapon effects (render only).
- Sounds: ring tick, window open, perfect, good, early: 5 cues × 2 takes ≈ **10–12 PixelLab generations**. Until approved, synthesised prototype cues (the current sound system already makes these).
- Total ask: about **12 generations**, in a batch with a manifest, like M6-ART-EXP.

## Scope

About **3 tickets**: (1) domain focus state, command, schema 26, tests (determinism, grading edges, refusals, ceiling check in ttk); (2) HUD ring, FOCUS button, settings (On/Assist/Off, Relaxed), Reduce motion and keyboard, browser evidence; (3) a one-card coach lesson (words through the narrative-writing skill) and the sound batch, if approved.

## Owner questions

1. Is precision (engines down sooner, slow guns hit small ships) the right reward, or do you want a bigger damage burst?
2. Default On, or Off until the player finds it in Settings or a lesson?
3. Should a later tier add **counter-timing** on a hostile's charge telegraph (brace or spoil their volley)?
4. Wait for the combat retune decision first, or build now with the 10% ceiling?
5. Sound budget: about 12 PixelLab generations, or keep synthesised cues?
