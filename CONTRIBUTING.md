# Contributing

The workflow follows the masterplan §04.4–§04.5.

1. **One ticket, one branch.** Use a roadmap ticket ID (masterplan §15.1). Branch names: `feat/m1-04-market-sell`, `fix/m2-07-save-recovery`, `art/m3-02-klykk-portraits`, `docs/m0-01-repo-contract`. No long-lived `develop` branch.
2. **Order of work:** domain contract and tests → data or adapter → presentation → integration → visual/device check.
3. **Before committing** run `npm run check` and `npm run build`. For anything visible, run `npm run qa:capture` (or `npm run art:review` for art) and actually look at the result.
4. **Commits** are conventional and reference the ticket: `feat(economy): add atomic cargo sale (M1-04)`. Keep them small and reviewable; do not mix unrelated formatting, art and migrations.
5. **Pull requests** use `.github/pull_request_template.md`. Mark boxes that do not apply as not applicable with a reason; never tick a check that was not run. Squash-merge with the ticket reference.
6. **Update the ledger:** `docs/production/STATUS.md`, `NEXT.md`, and `DECISIONS.md` for anything a future session needs. Add an ADR in `docs/adr/` for technical decisions with alternatives.
7. **Art changes** must be promoted explicitly (`npm run art:compile -- --update-hashes`) and stay `candidate` until the owner approves them in `docs/production/ART_REVIEW.md`.
8. **Dependencies** are pinned exactly, added only when the current ticket needs them, and recorded in `THIRD_PARTY_NOTICES.md`.

Needs owner approval: scope or price changes, title/branding, visual reference and golden sheet, any paid or external asset generation, soundtrack source, licences, native app identifiers, store actions, repository settings and anything irreversible.
