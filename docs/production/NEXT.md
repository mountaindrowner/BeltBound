# Next

Bounded tasks in priority order.

## Owner input that unblocks gates (none of this stops engineering)

1. **Play it.** `npm run dev`, or the built `dist/` on a phone browser in landscape. The M1 gate needs real people: ideally five newcomers, no coaching, timing first move → first ore → first sale → first fitting → first choice (masterplan §06.3). Nobody has played this build; only a script has.
2. **Art review:** `art/review/fleet-candidates.png`, `art/style/design-languages.md`, `docs/production/ART_REVIEW.md`.
3. **Portraits:** approve or decline a small PixelLab pilot (proposed: Brrk neutral 96×112 plus up to 3 variants). The dialogue shows a marked placeholder frame until then.
4. **Native spike (M0-08):** app identifier, device floor, macOS/Xcode host, Android tooling.
5. **Repository governance:** licence, CODEOWNERS, branch protection, and whether to open a pull request so CI runs (it has never run).

## M2 — first home vertical slice (next engineering milestone)

| ID | Task | Acceptance |
|---|---|---|
| M2-01 | Claim and asteroid sockets | one valid home rock, claim deed from a first job, no duplicate claim, persists |
| M2-02 | Power and building construction | cost reserved atomically; nothing produces unpowered |
| M2-03 | Refinery and recipe jobs | ferrite → plates with reserved inputs, full-output and cancel cases, save/reload mid-job |
| M2-04 | Miner and hauler drones | bounded orders, real stock movement, no double extraction |
| M2-05 | Bottleneck panel | names the actual blocker and a compatible fix |
| M2-06 | First pirate encounter | retreat, fail and recovery; pause works in combat |
| M2-07 | Ship ownership and second ship | hangar, switching, saved fits (replaces the art-review switcher) |
| M2-08 | Vertical slice end to end | 1–2 hours playable; first save migration with a fixture |

## Carried M1 follow-ups (small)

- Station stock drifting back toward target over active time; selling modules back.
- Mining depth from the masterplan: heat, weak-point bonus, overflow bundles.
- Tap-to-move / one-thumb mode, pinch zoom, text-size setting, hints toggle.
- Three flyable hulls (the M1 gate lists three; one exists in gameplay).
- Asteroid erosion art instead of tint stages; cached 32-heading rotation benchmark (M0-04b).
- Per-tradition snap-on kits and palette clean-up (M0-06d); revise weakest hulls after feedback (M0-06c).
- Split `m0-verification` into the §04.5.4 job names after the first green CI run.
