# Owner feedback, 2026-11-30: playing on PC

The owner played the 0.27.0 build on PC: "we're definitely doing great … lots of room to explore." This page sorts every idea from that session into areas, gives each a ticket and a wave, and records what still needs a decision.

The owner's framing: "a lot of this is cool ideas for us to do as we progress the game. I don't expect you to do it right now … we can sort through it all and organize everything." Some items are marked to start "right off the bat".

Waves: **1** = started now; **2** = next, after wave 1 merges (the same code areas); **3** = after that; **Later** = recorded and not scheduled; **Decision** = needs the owner first.

## Bugs and quick fixes found while playing

| Item | Ticket | Wave |
|---|---|---|
| Losing a fight sent the ship to Dock 9 with no reason shown. Defeat must say what happened: hull breached, towed to the nearest neutral dock, and the fee. | M6-FEEL-01 | 1 |
| Firing is too fast for a starter ship. Make base fire rates slower, so faster fire later feels earned. Retune TTKs with the balance harness. | M6-COMBAT-01 | 2 |
| Shield hits need feedback: a shield pulse on the ship and a hit sound. The same goes for hull hits. | M6-FEEL-01 | 1 |

## Audio

| Item | Ticket | Wave |
|---|---|---|
| Music is "too classical, symphonic, orchestra". The owner wants **neo/neon cyber folk**. Restyle the regional themes, keeping the calm, tension and combat structure. | M6-MUSIC-01 | Decision (needs a PixelLab budget) |
| Typing or keyboard clatter when the menu opens: it's the ship's own terminal. | M6-UI-CRT-01 | 1 |

## Flight feel and camera

| Item | Ticket | Wave |
|---|---|---|
| A speed gauge on the HUD, relative to the ship's top speed. | M6-FEEL-01 | 1 |
| As speed rises, the camera leads the ship (it "rips away from the centre") and zooms out a little at top speed, then settles back as you slow. | M6-FEEL-01 | 1 |
| A sense of motion when there's nothing near: space dust and streaks that move with speed, plus a slight warble or push when you hit the gas. | M6-FEEL-01 | 1 |
| The background is a little blurred (depth of field), so focus sits on the ship. | M6-FEEL-01 | 1 |
| Braking is less jarring: a short deceleration with retro-burners or side vents opening, depending on the ship. Keep flight snappy. | M6-SHIP-FX-01 | 2 |

## Ships: effects, animation, damage

| Item | Ticket | Wave |
|---|---|---|
| Thruster exhaust is "one static fire". Make it unique per ship: colour, shape, nozzle count, flicker, boost. | M6-SHIP-FX-01 | 2 |
| A boost or acceleration effect that feels cool. | M6-SHIP-FX-01 | 2 |
| Each ship animates by its own character, for example the Kestrel's thruster arms pushing back under thrust and returning after. Animations for flying, docking and taking damage. Built from the tracked recipes, so they apply to every ship. | M6-SHIP-ANIM-01 | 3 |
| Damage changes the look: scorch, sparks, smoke, venting at hull thresholds. | M6-SHIP-FX-01 | 2 |
| High-definition renderings of each ship with the rooms laid out inside (a cutaway). | M6-SHIP-HD | Later |

## Combat

| Item | Ticket | Wave |
|---|---|---|
| Your shots and enemy shots look different: a side colour or outline. | M6-COMBAT-01 | 2 |
| Guns fire from visible hardpoints, not a central point. They have firing arcs: a right-side gun can't fire through the hull to the left, a top turret can swivel. Turrets visibly track. | M6-COMBAT-01 | 2 |
| Combat feels passive. Add a timing mini-game while pursuing (tap at the right moment for a better shot or precision). | M6-COMBAT-02 | Later (design first) |
| Random encounters now and then, matched to the area and the player's strength. | M6-WORLD-02 | 3 |
| Not only ships: space anomalies, "space ghosts", space-native species that haunt regions and must be fought off. | M6-WORLD-03 | Later |

## World

| Item | Ticket | Wave |
|---|---|---|
| Sector edges: instead of a hard line, a fading boundary zone. A caution hologram warns you're leaving comms range into "the wilds", and at the limit the ship's AI or the translator politely disengages ("Disengaging. Not a good idea."), in the lore's voice. Later, breakable wild zones for certain missions. | M6-WORLD-01 | 1 |
| More asteroid variety: several looks per resource kind, with a rule for what each look means. Name sizes correctly (boulder, rock, pebble/meteoroid). | M6-WORLD-01 | 1 |
| Small rocks react to a bump: a little physics, they drift, then settle back into their orbit. | M6-WORLD-01 | 1 |
| Stations larger. More life around them: traffic, drones and ships that drift a little rather than being locked in place. | M6-WORLD-02 | 2 |
| Station art with more definition and an almost-3D feel. | M6-ART-LIGHT-01 | 3 |
| Sectors about **double** their size (top to bottom took about 23 seconds), with content to fill them. | M6-WORLD-SCALE | Decision |

## Visuals

| Item | Ticket | Wave |
|---|---|---|
| Lighting: light sources (stars, engines, station lamps, weapon fire) lighting the sprites. Ship designs stay as they are. | M6-ART-LIGHT-01 | 3 |
| Background planets with more texture and an almost-3D, layered depth, less obviously pixelated. Blurred along with the rest of the background. | M6-ART-LIGHT-01 | 3 |

## Menus, tutorials, PIP

| Item | Ticket | Wave |
|---|---|---|
| The menu is the ship's own monitor: CRT-style edges, scanlines and curvature on the first ship. The style changes with the ship, from old and hand-stitched-cheap to new and expensive-professional, and opens with keyboard clatter. | M6-UI-CRT-01 | 1 |
| More tutorials for asteroid management and industry, worded better. | M6-TUTORIAL-01 | 3 |
| PIP is "not super interesting" and his tutorials are wordy. Give him more personality and make his lessons shorter. | M6-TUTORIAL-01 | 3 |
| Mini-games per activity (mining, combat and others), as recorded earlier. | `future-specialty-minigames-and-cargo.md` | Later |

## Decisions asked of the owner

1. **Music (decided):** a pilot first, Anchor of Home and the title theme, up to 100 PixelLab generations; each region to get its own unique, indie, quirky vibe.
2. **Sector size (decided):** double every sector now, after wave 1 merges.
