# Decisions and assumptions

Owner-approved decisions and recorded reversible defaults. Technical detail lives in `docs/adr/`.

## 2026-11-27 — M0 bootstrap

Owner instruction: "Execute" the delivered masterplan v2.1. Interpreted as the §17.1 bootstrap prompt: **M0 only**.

Reversible defaults taken without asking (masterplan §18 allows safe small decisions):

| Topic | Default taken | Revisit when |
|---|---|---|
| Toolchain versions | See ADR 0001 | before bulk content production |
| Art compiler in Node/pngjs rather than Python/Pillow | ADR 0001 | never, unless a needed capability is missing |
| Palette | Masterplan §07.3 ramps + two additions (`belt-rock`, `exhaust`), status `provisional` | owner approves a golden board |
| Kestrel design | Original Union Works split-nose miner, 40×43 px hull, candidate | owner art review |
| Content ID for the hull | `hull.union.kestrel` (manufacturer-namespaced, per §04.5.1 example) | fixed once approved; IDs are immutable after that |
| Kestrel handling numbers | Provisional feel values in `src/domain/simulation.ts`, not derived from the v1.0 stat table | M1-02 |
| Asteroids collide but are not mineable | Circle push-out only | M1-01 / M1-03 |
| Development branch | `claude/optimistic-newton-c2ems9` (assigned by the session) instead of a `docs/m0-…` ticket branch | owner chooses the branch model |
| Mirror-controls preference stored in `localStorage` | A convenience setting only; not game state | settings move into the save in M1-06 |

Deliberately **not** done (needs owner approval):

- No PixelLab or other paid/external generation, although PixelLab credentials are available to this session. The M0 portrait is therefore outstanding.
- No pull request, issues, labels, tags, branch rules or repository settings changes.
- No `LICENSE`, no `CODEOWNERS`, no app identifier, no Capacitor/native project.
- No third-party art; the OpenGameArt reference mentioned in the masterplan was not supplied.
