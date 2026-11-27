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

## 2026-11-27 — ship design languages per species

Owner instruction: "Exquisite design behind ships. Make great variety and design languages depending on races and species."

| Topic | Decision | Status |
|---|---|---|
| Design authority for ship looks | `art/style/design-languages.md`: one written language per engineering tradition (idea, silhouette grammar, materials, signature details, engines, "never" list) | provisional, owner review |
| Six traditions beyond the masterplan's ten manufacturers | Added Varkuun yards, Ool drift-craft, Nimbri wing-yards, Morrow quiet-hulls, Pelagi tide-works, Eidu pair-craft so every species has its own language. This extends §08.3; it does not add hull families — every hull used is already in the masterplan roster | owner-directed; names are proposals |
| First hull per tradition | Kestrel, Needle, Wasp, Jackal, Vow, Osprey (assigned to Tessel Assembly), Bell, Bloom, Jellyjar, Sporelight, Rookery, Murmur, Cuttle, Palisade, Thread, Reliquary | all candidate |
| Content IDs | `hull.<maker>.<family>` (e.g. `hull.klykk.vow`). Still changeable while candidate; immutable once approved | proposal |
| Palette | v2 adds 15 provisional per-culture ramps. Known cross-tradition borrowing to clean up: Helix/Nimbri/Vow lamps use `klykk-brass` or `exhaust`; Morrow plume uses `quor-violet`; Vela plume and Bell core use Meridian ramps | follow-up in NEXT |
| Authoring method | Workers drafted some pixel grids with throwaway local drawing scripts, then hand-edited. Only the JSON grids are tracked; no external generator or reference image was used | recorded in provenance |
| In-game "Next hull" button | An art-review control, labelled as such, so hulls can be judged in motion at phone scale. Not a gameplay feature; ship ownership arrives with M2-07 | temporary |

## 2026-11-27 — M1 five-minute loop

Owner instruction: "Keep building the whole game." Taken as approval to proceed past the M0 gate into M1 with the M0 blockers (device tests, native spike, portrait, art approval) still open. Work continues milestone by milestone; no later milestone was started.

| Topic | Default taken | Revisit when |
|---|---|---|
| Starting state | 900 Cr, Kestrel, Mk I laser, 50 cargo, per masterplan | — |
| World scale | Mining range 70 world units (the masterplan's 260 assumed a larger world scale); Kestrel top speed 110 u/s | handling/scale pass with a human player |
| Mining | 2 units/s with the Mk I on ordinary ore; ore goes straight to the hold (collector assumed built in); no heat, weak points or overflow bundles yet | M2 mining depth |
| Market | Masterplan formula, priced unit by unit; station stock does not yet drift back to target over time | M2 economy |
| Modules | Five: Mk I and Mk II lasers, cargo rack, thruster tuning, survey scanner. Spare modules live in a ship locker and take no cargo space; modules cannot be sold back yet | M2 |
| Visible fitting | Only the cargo rack changes the ship sprite | per-tradition kits (M0-06d) |
| Brrk's reward | 100–250 Cr depending on the answer, plus Klykk Mutual reputation; "leads" at the end are advice and a flag, not missions | M2 quests |
| Tutorial | Eight steps driven by real state; skip available from the menu with no penalty | after novice playtest |
| Saves | Schema 1, IndexedDB, two rotating slots, FNV-1a checksum, autosave on transactions / 30 s / backgrounding | native storage adapter with Capacitor |
| Art-review hull switcher | Moved behind `?review=1`; not part of the game | remove when a real hangar exists (M2-07) |
| State probe for the play-through | `?e2e=1` exposes a read-only state getter; it cannot issue commands | keep read-only |
| Runtime validation | zod now ships in the game bundle (content and save validation) | — |
