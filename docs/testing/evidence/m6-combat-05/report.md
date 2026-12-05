# M6-COMBAT-05 — cannon feel and wide gun arcs: evidence

Owner, 2026-12-05: "not a deep enough shot sound. It doesn't feel like it's firing cannons in space… The ship doesn't seem to be blasting. Also, the gun parabola doesn't seem to swivel enough. It should swivel at least in every area as far as it doesn't cross over the main ship. Or the mining laser."

Branch `m6-combat-05` (from `da22ba5`). No save schema change. Browser emulation is not device verification (masterplan §16.1). All art and levels are candidate. Written by the lead from the agent's hand-off (the agent's write was refused).

## How it was captured
- `npm run build` in the branch and in an export of the base commit (`da22ba5`), then `tools/qa/combat-clarity-capture.ts` with `QA_TICKET=m6-combat-05`, `QA_LABEL=before` (base build via `QA_ROOT`) and `QA_LABEL=after`, `QA_ONLY=firing,behind,jackal,wide-starboard,wide-port,jackal-astern,rail,ion,rail-reduce-motion,mining-side,mining-astern`. Phone 844×390 (touch, 2x) and PC 1600×900. Scenarios in the tool's `combat05()`.
- Each scenario: two stills and a burst strip; `log.txt` has the probe per still (tick, FIRE state, each gun's drawn angle, parked or not). The mining scenarios were re-run with the rock inside mining range; the Jackal scenarios after the turret cap went back to 300°. The later lines in `after/log.txt` are the final ones.
- Audio: `node tools/audio/cannon-report.ts --json after/cannon-report.json` (table in `after/cannon-report.md`), and the game's own offline render (`after/audio.json`; ids ending `.body` are the new low end alone).

## What was built
- **Arcs from the hull** (`tools/art/hull-arcs.ts`, `tools/art/lib/hull-arcs.ts` → `content/hull-arcs.json`, 31 hulls; checked by `tools/content/validate.ts`): rays a bullet wide from each hardpoint over the compiled sprites, allowing for the gun's deck plate plus a 4 px lip; a gun set deep, and every turret, counts as raised and is blocked only by its own engine plumes. Final arcs = the mount's base arcs ∪ (cap ∩ clear): guns only gain bearings (cap ∩ clear alone removed bearings and broke boss fights). Caps (`content/combat.json`): fixed 180° forward, port/starboard 300°, turret 300°. Kestrel fixed gun `{0, 40}` → `{22, 136}` (46° port round to 90° starboard); Jackal port `{-90, 220}`, starboard `{89, 222}`, turret `{0, 300}`; Kestrel cutter `{-16.5, 261}`; skirmisher `{0, 180}`. Hostiles follow the same rule, and their fire leaves from a gun whose line clears the hull. Drawn guns turn the long way round rather than across the hull (`easeWithin`).
- **Turret stern held at 300°**: cast clear, the Jackal's turret saw dead astern between its engines; allowing that shortened every harness boss (Breaker AC+ION 6.3 → 4.2 min). Owner question.
- **Mining laser (drawn only)**: the emitter head swivels inside its cast arcs; with the rock behind, it parks and the beam leaves the hull's edge instead of crossing the ship. A version where mining waits until the pilot turns was built and removed (it changes the mining loop and broke 10 mining and chapter tests).
- **Deep cannon shots** (`src/audio/cannon-body.ts`, cue `body` in `content/audio.json`): a synthesised sub thump (40–90 Hz, pitch drop), body and crack per weapon family under each of your shots; tails 210–300 ms; 6 seeded variants per family, never repeating back to back; in rapid fire the low end is silent under 120 ms apart and ramps to full by 240 ms. Gains: autocannon 0.55, pulse 0.3, ion 0.4, railgun 0.5, plasma 0.35.
- **Blast** (`src/render/muzzle-blast.ts`): cannon rounds (autocannon, ion, railgun) draw a one-frame flash cone, then an expanding ring and smoke, sparks and a casing, in palette colours with hard edges; rounds get a square hot head; the hull shoves 1 px back on firing; heavy guns (ion, railgun) kick the view 1 px for one frame. Reduce motion: a small first flash only. Screen effects off: no view kick.

## Captures

| Scenario | Before (base) | After |
|---|---|---|
| `wide-starboard` (Kestrel, raider ~70° to starboard) | fixed gun parked at +20°, NO ARC | gun swung to ~62°, FIRING |
| `behind` (raider astern) | parked at +20° | parked at +90° (its starboard limit) with the tick; NO ARC |
| `wide-port` (off the port bow, across the hull) | parked at −20° | parked at −45°, the hull's edge; NO ARC |
| `firing` / `ion` / `rail` | small muzzle cross | flash cone, ring and smoke, sparks, casing; slug head; 1 px hull shove; ion and railgun view kick |
| `rail-reduce-motion` | — | small first-frame flash only |
| `jackal`, `jackal-astern` | turret blind astern | turret unchanged (300°), parks at 146° with a raider astern; side guns reach wider flanks |
| `mining-side` | beam from the emitter | beam from the emitter head turned toward the rock |
| `mining-astern` | beam drawn across the hull | emitter parks; the beam leaves the hull's edge |

## Audio (player shots, first 300 ms, effects × master gain, before the limiter)

| Gun | RMS dB | Low band 40–120 Hz dB | Peak dBFS |
|---|---|---|---|
| autocannon | -28.8 → -21.1 | -33.0 → -24.0 | -14.5 → -8.5 |
| pulse | -27.1 → -23.0 | -46.6 → -27.4 | -13.2 → -9.2 |
| ion | -24.5 → -20.6 | -30.9 → -24.2 | -13.7 → -9.5 |
| railgun | -23.4 → -19.9 | -35.3 → -25.3 | -10.6 → -9.1 |
| plasma | -26.7 → -20.3 | -35.5 → -23.6 | -12.2 → -8.9 |

A hostile shot: RMS -36.9, low band -40.5 (with its hull hit: -28.9, -38.3). The 3 dB rule still holds.

## Balance
`node tools/balance/ttk.ts` before and after on the branch are byte-identical; the asserted windows pass. The lead re-measures after merging with M6-COMBAT-04 (STATUS).

## Checks (agent's branch)
`npm run check` exit 0 (88 files, 1,148 tests); `npm run build` exit 0; `npm run qa:capture` not run. Tests adjusted with the same intent (no bound weakened): the Kestrel "abeam" cases moved to the port beam (starboard is now legitimately in arc), with a wide-starboard and an astern case added; gun-pose tests pass arcs instead of a mount kind; the hostile hardpoint parity test passes each gun's cast arcs to both simulation and drawing.

## Not verified
Phone speakers and headphones by ear; blast and kick at play speed by a person; Screen effects off not captured (unit-tested); hulls other than the Kestrel and the Jackal in captures. Seen, not fixed: the 3 px emitter head is hard to see on a phone; the Kestrel's mining beam crosses its own gun kit (kits are not in the cast silhouette); in `jackal-1` the port gun parks pointing astern for a raider on the starboard quarter.

## Owner questions
1. Is the wider gimbal right (the Kestrel's gun reaches round to 90° starboard)?
2. Should turrets fire astern over the hull between the engines? The data is ready, but it shortens every boss.
3. Should mining hold when the rock is behind the cutter? It would change the mining loop.
4. Are the low-end gains and the blast size right, by ear and by eye?

## After merging with M6-COMBAT-04 and M6-SHIELD-01 (lead, 2026-12-05)

`npm run check` exit 0 (91 files, 1,215 tests); `npm run build` exit 0. `node tools/balance/ttk.ts` on the merged branch: `ttk-merged.md`, the same numbers as M6-COMBAT-04 after (the wide arcs change no harness fight).
