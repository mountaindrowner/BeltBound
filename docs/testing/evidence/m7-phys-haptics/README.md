# M7-PHYS-02-HAPTICS: phone haptics tied to the sounds, with a Haptics switch

Spec: `docs/design/interactive-physicality-2026-12.md` §5 proposal 2 (owner approved 2026-12-12). Platform and
presentation only: no game state, no save change.

Haptics cannot be felt in headless Chromium. This evidence shows the router asking for taps through a stubbed
`navigator.vibrate`. **Not verified on a device:** a real Android phone is needed to feel the taps and judge their
strength. iPhone browsers have no Vibration API, so an iPhone feels nothing until there is a native app.

## Which moments tap

| Moment | Sound cue | Tap | Pattern (ms) | Least time between taps |
| --- | --- | --- | --- | --- |
| Docking clamps lock | `dock.clamp` (and `ship.dock`, the lock thunk 0.5 s later, sharing the limit) | medium | 24 | 1.5 s |
| Worldbreaker jaws close and the pins lock on a rock | `mining.jaws-clamp` (`RockGrabbed`) | medium | 24 | 0.8 s |
| A shot gets through to your hull | `combat.hull-hit` (`ShipHit` with hull damage) | heavy | 45 | 1.2 s |
| Menu selections (tabs, rail, a target picked, a choice) | `ui.select` | selection | 8 | 80 ms |
| A HUD tap button (the context button: MINE, DOCK...) | none (`src/ui/press.ts`, `tap` events) | selection | 8 | 80 ms, shared with `ui.select` |
| A rock's crack step (other ticket) | `mining.seam-crack` | light | 12 | 0.6 s |
| A rock breaks (other ticket) | `mining.rock-break` | medium | 24 | 0.4 s |
| The stamp comes down (other ticket) | `ui.stamp` | medium | 24 | 0.3 s |
| The lever is pulled (other ticket) | `ui.lever` | heavy | 45 | 0.4 s |
| Turning the Haptics switch on | none | medium | 24 | once per turn-on |

Never: a gunshot (the weapon cadence plays straight to the engine, not through a cue), an ore unit, a shield hit, a
near miss, a missile, a HUD `press` (MISSILE, STRAFE, spells) or hold (FIRE, BRAKE). `success` (16, 60, 24) and
`warning` (32, 70, 32) exist in the adapter and are not used yet.

A tap fires only when its sound actually plays (after the sound's own rate limit), so it is never more often than the
sound. The one exception is the HUD's tap tick, whose button has no sound. A target picked automatically when a raider
opens fire also plays `ui.select`, so it ticks once too.

## Files

| File | What it shows |
| --- | --- |
| `router-trace.txt` | `node tools/qa/m7-phys-haptics-trace.ts`: the real audio and haptics directors on a scripted clock with a stubbed `navigator.vibrate`. An autopilot dock at Dock Nine (the real domain sequence: one tick when DOCK selects the station, one medium tap on the clamps, none on the lock thunk), 2 s of mining (12 ore sounds, no tap), a fight (gunfire and shield hits, no tap; hull hits every tick for 3 s: 13 hit sounds, 3 heavy taps 1.4 s apart), menu taps (6 ticks; a double tap inside the sound's limit gives one), the HUD (MINE tapped ticks; FIRE held and MISSILE pressed do not), the other tickets' four cues by id (three crack steps 0.25 s apart give one light tap) and an unknown id (nothing), then the switch off and the dock again (no taps). 71 sounds, 16 vibrate calls, game state unchanged. |
| `capture-log.txt` | `node tools/qa/m7-phys-haptics-capture.ts` after `npm run build` (not `qa:capture`): the production build, headless Chromium at 844x390, touch, 2x pixels, `navigator.vibrate` replaced by a recorder. All 10 checks pass, no page errors. |
| `phone-settings-haptics-on.png`, `-crop.png` | Pause, Settings on a new game: the Haptics row after Screen effects, on by default. |
| `phone-settings-haptics-off.png` | The switch turned off. No vibrate call on the way off; turned back on, one 24 ms call. |
| `phone-settings-haptics-unavailable.png`, `-crop.png` | A browser with no usable `navigator.vibrate` (as every iPhone browser): the row says "Not on this device" and has no switch. |

In the browser run, three menu tabs tapped gave `[8, 8, 8]`; after switching off and reloading, the switch was still
off (`beltborn.settings.haptics` = `"0"` in the browser's settings store, not the save) and the same taps gave `[]`.
Reduce motion stayed off throughout; it does not touch haptics.

## Tests

`tests/unit/haptics.test.ts` (19): adapter selection (function or not, `this` kept), each cue's pattern, the router's
map and the events behind it, the quiet list, HUD press kinds, unknown ids (including `constructor`, `__proto__`),
every tap gap at least its sound's gap, sustained hull hits, the shared dock limit, crack steps, menu plus HUD tick,
taps never outnumbering sounds, the switch off (no calls), an unsupported device (no calls), the setting kept apart
from Reduce motion and the save, the scripted run's taps in order, state frozen and unchanged, and no domain or
application imports in the haptics code.

## Not verified

- How the taps feel, and whether 8 ms is felt at all on every Android phone (some motors need about 10 ms). A real
  Android phone is needed; the strengths are a first guess to tune there.
- Chrome refuses `navigator.vibrate` before the first touch on the page; the first taps in a session come after a
  touch anyway, so this should not show, but it is untested on a device.
- The four cues from the parallel tickets were asked for by id only; their real timing in play is unchecked until
  those branches merge.
- The title screen's Settings shows the same row (same `settingsBody`) and was not screenshotted.
