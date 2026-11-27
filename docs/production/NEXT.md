# Next

Bounded tasks in priority order. M1 does not start until the owner accepts M0 (masterplan §04.5.7).

## Owner decisions that unblock work

1. **Review the candidate art** (`art/review/m0-candidates.png`, screenshots in `docs/testing/evidence/m0/`) and record approve / change requests in `docs/production/ART_REVIEW.md`. Supply the OpenGameArt style reference if you still want it used.
2. **Portrait batch:** approve (or decline) a small PixelLab pilot — proposed cap: 1 Klykk portrait (Brrk, neutral, 96×112) plus up to 3 variants — or name another portrait source.
3. **Native spike (M0-08):** choose the app identifier and target device floor; provide access to a macOS/Xcode host and an Android device or toolchain. Without these the native gate stays blocked.
4. **Repository governance:** project licence, CODEOWNERS account(s), whether `main` should be protected with required check `m0-verification`, and whether to open a pull request for this branch (none has been opened).

## Next three engineering tasks (no owner input needed)

| ID | Task | Acceptance |
|---|---|---|
| M0-06b | Two more gold hulls (Vela fast scout, heavy freighter) with kits, per masterplan §17.2 | distinct manufacturer grammar at 1x; recipes validate; contact sheet updated; all candidate |
| M0-04b | Benchmark cached 32-heading rotation atlas against runtime rotation | side-by-side screenshots at 1x and phone scale for 8 headings; decision recorded in an ADR update |
| M0-09 | Split CI into `source-checks`, `domain-tests`, `content-assets`, `web-build` once the first CI run is green | each job runs the real script; names recorded in STATUS |

## Then M1 (after M0 acceptance), in dependency order

M1-01 sector and entity state → M1-02 Kestrel motion/camera (tap-to-move, tuned handling) → M1-03 mining and inventory → M1-04 market → M1-05 fitting → M1-06 dual-slot saves → M1-07 first dialogue → M1-08 five-minute onboarding. Add Playwright E2E (`browser-e2e`) with M1-01.
