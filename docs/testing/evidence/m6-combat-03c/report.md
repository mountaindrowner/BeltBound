# M6-COMBAT-03c PIP's combat barks: evidence

Branch `m6-combat-03c` (from `claude/optimistic-newton-c2ems9` at `5f395c2`). Source: the owner's answer of 2026-12-04, "Minor lines or phrases", to "Should PIP (the ship AI) say short lines in fights? Those would need recording too". Everything here is **candidate**; the lines are **unvoiced** (text only). Save schema unchanged. Written by the lead from the agent's hand-off (the agent's write was refused).

## What was built
1. **The rule** (`src/application/combat-barks.ts`, pure): `stepBarks(memory, content, state, events, { started, engaged, quiet })` once a frame, fed by combat-clarity's `stepEngagement` and the game events since the last frame. Seven moments: fight starts (the alert frame), shields at zero (ship with shields), hull at or under 30%, a system of yours knocked out, a hostile destroyed while the fight goes on, the fight over (no hostile left; not by docking or a lull), guns firing with none able to bear for 4 s. Priority when they meet: hull low, system out, fight start, fight over, shields, kill, no arc.
2. **Sparse:** one bark at a time; 8 s of game time (`BARK_GAP_TICKS`) between barks and after any PIP news line (beacon edge, random encounters); each moment once per engagement except kills; an event met in the gap is dropped, a state still true after it is said then. `barkQuiet`: a conversation, docked, a screen or menu open, paused, PIP coaching a tutorial step (`Coach.coaching`), or a boss telegraph banner. Variants rotate per moment from an index first set by the tick (deterministic, no `Math.random`). Memory lives in `src/app/main.ts`, never saved; barks are not written to the message log.
3. **On screen** (`src/ui/pip-bark.ts`, `src/ui/pip-bark.css`, `#pip-bark` in `index.html`): "PIP" and the line, like his lesson cards in flight, 2.8 s, pointer-transparent. Placed at the first of three spots that covers none of `#outages`, `#combat-alert`, `#banners`, `#boss-bar`, `#objective`, `#target-card`, `#action-cluster`, `#toast`, `#stick-base`, `#top-buttons`, the minimap, the status box and PIP's lesson card: under the vitals, under the lesson card, under the minimap; re-checked every 6 frames while shown. Added to the edge markers' keep-clear boxes (`BOX_IDS` in `src/ui/hud.ts`). No portrait (48 px would make it as big as a lesson card; shrinking breaks whole-pixel art).
4. **Lines:** 21 (7 × 3), in `PIP_BARKS` with ids `bark.<moment>.<n>`; the pass is `narrative/passes/2026-12-04-pip-combat-barks.md`.

## Tests
`tests/unit/combat-barks.test.ts`, 16 tests: each moment's trigger, priority, the 8 s gap (a state said after it, an event dropped), a PIP news event restarting the gap, once per engagement with kills repeating and a new engagement resetting, rotating variants, determinism, every quiet rule, a tick running backwards, the hand-off from `stepEngagement`, and the lines' budget (six words or fewer with readings filled, one sentence, no em dashes or `[[ ]]`, only `{hull}`/`{left}`, unique ids, 2–4 per moment).

## Checks (agent, on its branch)
- `npm run check`: exit 0 (83 test files, 1,122 tests).
- `npm run build`: exit 0 (the usual chunk-size warning).
- `npm run qa:capture`: not run (needs owner approval).

## Captures
`QA_TICKET=m6-combat-03c QA_LABEL=barks QA_ONLY=start,hull,outage QA_PORT=4291 node tools/qa/combat-clarity-capture.ts` against the production build (phone 844×390 touch at 2x, PC 1600×900). The script gained `QA_TICKET`, a `hull` scenario (hull at 25% as a raider starts its charge), and bark logging.

| File | Bark | Where |
|---|---|---|
| `barks/phone-start-bark.png`, `barks/pc-start-bark.png` | bark.fight-start.2 "Recording, in case of a tow." | under PIP's lesson card, above the "UNDER ATTACK" banner (phone still catches the fade-in) |
| `barks/*-hull-1.png`, `barks/*-hull-2.png` | bark.hull-low.1 "Hull 25%, and I live here." | under the lesson card; on the phone, under it on the right when the card moves |
| `barks/phone-outage-2.png`, `barks/pc-outage-2.png` | bark.system-out.1 "That hit tripped a breaker." | phone: under the minimap; PC: under the lesson card |

The agent looked at every still: no overlap with the outage row, alert banner, context button, target chip, boss bar or toast.

## Found, not fixed (predates this ticket)
- At 844×390 the "UNDER ATTACK" banner covers the outage row for up to 2.6 s when both show (`barks/phone-outage-2.png`; also `../m6-combat-03/after-fix/phone-outage-2.png`).
- On the phone the coach's lesson card moves right when the target chip edges into its spot; the bark follows it.

## Not verified
Nobody has read the lines in play; the 8 s gap, the moments and 2.8 s on screen need a playtest. Shields-down, kill, fight-over and no-arc barks were not captured (unit tests only), nor a boss telegraph, a conversation or a screen suppressing one. Unvoiced by design: no clip or audio cue was made; no paid or external service was used.
