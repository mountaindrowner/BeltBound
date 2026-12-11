# Writing pass: the Murmur's name and hangar line, 2026-12-11 (candidate)

Ticket M7-ROSTER-02, branch `m7-roster-murmur`. The words are the ship's name and its one-line hangar description in `content/hulls.json` (`hull.morrow.murmur`). They are the roster paper's drafts (`docs/design/roster-early-mid-2026-12.md`, appendix "Words"), now in content. Not dialogue: no speaker, no voice clip.

## Architecture

- **Purpose:** name and sell a ship in one line, in the hangar's detail box beside its stats.
- **Layer A:** none. The stats line beside it (hull, Arcshell, speed, cargo, power, slots, side thrusters) carries every number. The line says what you see and what it is like, the shape every hull description in `content/hulls.json` uses: maker and type, a colon, what you see, then what it is like.
- **Cards:** no speaker, so no voice card. The Morrow design language (`art/style/design-languages.md`: fewest lights, two eye-lights) and the Morrow magic note (`docs/design/magitech/alien-magic/v2/README.md`: "between looks") were read so the line does not claim magic the ship does not have.

## Lines

| Field | Text |
| --- | --- |
| name | Murmur |
| description | Morrow quiet-hull scout: a dark crescent that listens with its horns. Small, quick and hard to hit. Carries almost nothing. |

Kept word for word from the paper. "Quiet-hull" names the yard (`morrow-quiet-hulls`, shown as "Morrow Quiet Hulls" on the maker line above it).

## Jokes

None, on purpose (the paper's call, kept): the Morrow are the quiet ones, and not every line jokes (T23). "Carries almost nothing" is the dry closer the hulls use for their drawback (the Burro's "holds more than its size suggests" in reverse).

## Diagnosis

- No em dashes, no "not X, but Y" (T04), no emotion labels, no soft-flag words.
- One triplet ("Small, quick and hard to hit", T05): checked, three real facts, kept.
- "listens with its horns" (T08 personification?): the horns are listening arrays in the fiction and in the ship life (they rise on a scan pulse); a fact about the ship, kept.

## Facts checked against content and code

- Small: class S.
- Quick: speed 170, the fastest small hull (Needle 165, Pipit 153, Gnat 150, Kestrel 110, Burro 87).
- Hard to hit: the accuracy rule uses the target's size and crossing speed (`src/domain/accuracy.ts`); radius 12, against 20 for the Lantern and 25 for the Jackal. In the TTK runs (STATUS 2026-12-11) raiders hit it 70 to 73% of the time holding still against 74 to 82% on the Lantern, and 56 to 65% when it strafes. The Needle and Pipit (11) and Gnat (9) are a little smaller; the line compares with ships in general, not those three.
- Carries almost nothing: hold 30 (Needle 25, Pipit 35, Lantern 55, Jackal 60), and no mining mount.
- Listens with its horns: the scan pulse raises and turns them (`art/recipes/ship-life/murmur.json`).

## Release check

- `[[ ]]`: none used (a hull description names no button).
- Length: 123 characters, one box; the Jackal's line is 142.
- Fit in the real box: seen in the running game, Freeport Hangar tab, 1280x720 (`docs/testing/evidence/m7-roster-02/ingame-hangar.png`): three lines, nothing cut.
- Ids untouched: `hull.morrow.murmur`, sprite id unchanged.

## Rubric (0 to 4)

Attention fit 4 (one line, read while choosing); momentum N/A; voice 3 (house hangar register, dry); human truth N/A; economy 4; interactivity N/A; clarity 4 (shape and drawback both said); continuity 4 (matches the other hulls' shape and the stats beside it); delivery 4 (fits the box); distinctiveness 3 (the horns are its own). Mean 3.7, nothing under 3.

## Checklist

Cards loaded: done (none needed, design notes read). Context verified: done. Purpose and layer A: done. Jokes listed: done (none, on purpose). Diagnosis with codes: done. Surgical revision: none needed. Automated release check: done (no em dash, no `[[`, one page). Ids and links untouched: done. Rubric: done. Fit in the real box: done (headless Chromium, not a device). Owner review: pending.
