# Visual direction: stunning pixel art and hopeful light (discussion, 2026-12-04)

**Status: discussion only.** Nothing is built or approved. Before this direction goes further, the owner answers the open questions at the end and approves an ADR that amends masterplan §07.1 ("limited additive effects"). Recovered from the conversation of 2026-12-04, so it lives in the repository and not only in chat.

## The owner's words

- "I think one advantage we have is we can produce stunning animations and graphics using your graphical consistency and mastery of this format … colors and hues and all kinds of wonderful effects for combat and sci fi aesthetics … instill a bit of hopeful futuristic whimsy."
- "Think about it again one more time and consider unturned stones."
- "I'm trying to evoke superb artsy pixel art, really beautiful or stunning work."

## The idea: light is the hopeful thread

The world is industrial, dusty and a bit broke. Light is where hope and whimsy show.

- **Our side** reads warm and cool together: amber engines, teal shields, dawn colours. Hostiles keep coral.
- **Each people has a light language:** Klykk brass sparks, Nimbri coloured ripples, Quor split rainbows, Pelagi meaning-pulses, Thrum spore glow, Glubbi soap-bubble shimmer.
- **Factions and ship makers** get light signatures too (engine colour, shield shape, muzzle shape), built on `art/style/design-languages.md`. A battle can be read by its light.
- **Spectacle is kept for earned moments:** a first jump, a boss phase, a rare find, a colony's first light.

## Where the art stands

First judged from M6-WORLD-01 captures, then rechecked against the later lighting pass (M6-ART-LIGHT-01, merged, candidate art: `docs/testing/evidence/m6-art-light-01/`). That pass already lights sprites from each sector's star in whole ramp steps (a one-pixel rim on ships), gives planets day and night sides, limb darkening and drifting cloud decks, and adds engine, gunfire, explosion and station-lamp light. What follows is what remains after it.

**What works:** the star flare, the ring giant's shape, the ship's silhouette, the clean HUD.

**What separates it from beautiful:**
1. **Flat near-black space.** Strong pixel skies are deep coloured bands, stepping from shade to shade.
2. **Only the star lights the scene.** Ships and rocks get the star's rim, but nothing picks up a nearby giant's colour: rocks beside the orange giant at Dock Nine stay cold.
3. **Planets without air:** no glowing atmosphere at the lit edge and no warm band at the terminator; rings and planet don't shadow each other.
4. **Dithering that reads as noise:** the maroon nebula and the planet checker fill. Good work uses dither sparingly, to blend two colours.
5. **No colour story per place.** Each needs a key: a dominant hue, a support hue, one accent.
6. **No focal point.** The ship doesn't pop, and the rocks come in mixed styles.

## Craft principles (techniques, never copying another game)

1. A colour key per place; ramps that shift hue (cool or violet shadows, warm highlights).
2. One key light per scene that tints everything, plus a fill in the colour of a nearby giant planet. The existing sprite-light pipeline can carry it.
3. Depth from 5–6 parallax layers that fade toward the sky colour; contrast kept for the foreground.
4. Hand-shaped clusters; outlines that take the colour of what they edge, not black; detail where the eye should land.
5. Gentle, constant motion: palette cycling (energy, water, signs), drifting clouds, blinking ship lights, small creatures.
6. One memorable vista per sector.

## Unturned stones (the second pass)

- **Doctrine.** Masterplan §07.1 says "limited additive effects"; §10.3 says "no constant flashing … not slot-machine glitter". Amend it by ADR to "light as the hopeful thread, inside a colour grammar and a brightness budget"; don't override it quietly. The owner already switched off speed effects as jarring, so every effect category gets an intensity setting.
- **§10.3 promises that aren't built come first:** mining-beam warm-up, a beam per tool, fragments drawn into the hold, a burst on the ore counter, shield ring segments, enemy telegraphs, a distinct look for each weapon.
- **Weight by screen time.** Mining, flying, docking and trading fill most of a 20–30 hour game. Effects seen thousands of times stay short and quiet, with 3–4 seeded variants; loud ones are for rare moments. Order: mining → flight → stations and docking → sky → combat → set pieces.
- **A colour meaning map before new colour.** Reserved hues: teal plus cross = ours, coral plus star = hostile, then ores, heat hazards, rarity, UI states. Light languages choose from what's left, and every meaning keeps a shape cue (no colour-only signals). The brightest pixels belong to threats and rewards.
- **Full-screen effects are cheap here.** The game draws at most 640×270 (about 173,000 pixels) and the browser scales it up, so a palette-lock pass (snap every pixel to the palette with ordered dither) is affordable on a phone. Default: build glows as palette-ramp sprites with hard edges; test the palette lock on the light board and measure it.
- **Phone risks:** battery and heat over long sessions (a 30 fps saver); lower-precision shader maths making snapped pixels shimmer (snap in game code, not the shader); a fallback without the shader for every shader effect; at least one real-device check.
- **Safety:** a flash rule tested from rendered frames (no more than 3 flashes per second, no large red flashes, no full-screen white); no screen-wide warping while Reduce motion is on; one effects setting, Full / Calm / Minimal; hit-stop only holds sprite frames and never pauses the simulation.
- **Effects as data:** JSON specs (palette references, timings, seeds) read by both the light board and the game; content checks for palette, flash rate and particle caps; fixed seeds so the §10.4 golden screenshots reproduce.
- **Review loop:** the lead can't watch motion in real time. The owner judges loops on a Light Board page (play, pause, speed, variants side by side, Keep or Tweak saved like the voice pages).
- **Smaller stones:** palette-cycled station signs and beacons; goods visibly moving between stations; colonies that light up as they grow; menus in the same palette with pixel borders and stepped animation; one trigger fires light, sound and haptics together; a photo mode for itch.io screenshots and a trailer. Build systems now and polish content later, since art is still candidate; effects stay procedural and palette-driven so they survive art changes. Effects need no PixelLab quota.

## Recommended first step: paint one sector to the standard

Take golden screenshot 1 (the Kestrel mining against the orange ring giant, the Dock Nine area) from where it is to stunning:
- a colour key and a stepped, coloured sky with parallax layers;
- the giant relit with rim light, edge glow and a shadow on its ring;
- the ship and rocks warmed by the giant's light;
- the nebula redone as light, not noise;
- one consistent set of rock styles;
- palette cycling and the mining beam.

Delivered as a before/after page with stills and loops. If it lands, it becomes the recipe for every sector and the owner-approved golden board the masterplan is waiting for (`art/style/palette.json` is provisional until then). Nothing changes in the game until the owner approves.

## Phases (proposal)

| Phase | Contents |
|---|---|
| VFX-0 | ADR, colour meaning map, Light Board page, effects as data; the Dock Nine pilot. No game changes. |
| VFX-1 | The mining loop as §10.3 specifies; the Full / Calm / Minimal setting; the flash-limit test |
| VFX-2 | Thrusters, station signs and traffic, docking |
| VFX-3 | The combat look: distinct weapons, shield segments, telegraphs, pooled explosions, frame-only hit-stop |
| VFX-4 | Sky, ring-giant light, colonies and industry |
| VFX-5 | Set pieces, photo mode |

## Open questions for the owner

1. Amend §07.1 as above?
2. Mining first (by screen time), or combat first?
3. Default effects setting: Calm (Full available), or Full?
4. Palette lock: test it on the Light Board, or rule it out?
5. Go on the Dock Nine pilot, or start with another place?
6. References for the feeling (images, games, artists) for technique, not copying. The masterplan mentions an OpenGameArt style reference of the owner's that was never found.
7. How bold: lush and painterly with saturated skies, or calmer and moodier with colour kept for key moments?
