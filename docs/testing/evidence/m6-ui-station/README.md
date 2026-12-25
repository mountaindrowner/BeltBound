# M6-UI-STATION: the station menus

## First half: the Workshop and Hangar (2026-12-24)

Pictures of the real game (production build, headless Chromium), taken while a script tapped or clicked through both
screens. Colours are reduced to 256 to keep the files small. All candidate until the owner has played it.

**How:** `npm run build`, then `node tools/qa/station-menus-capture.ts [phone] [pc] [small] [largest] [mirrored] [desktop]`
(`QA_PORT`, `QA_OUT`). At every still it measures: the six numbers, the part's name and the buy button wholly on
screen; every target 44 px or more; no marker off the ship's bay, over another marker or under a panel; the ship wholly
in view; no console error.

| View | Size | Result |
|---|---|---|
| phone | 844×390 | every step passes |
| small | 667×375 | every step passes |
| largest | 844×390, Largest text | every step passes |
| mirrored | 844×390, controls mirrored | every step passes |
| pc | 1280×720 | every step passes |
| desktop | 1920×1080 | every step passes |

The steps: Workshop, a spot's tray, a part chosen, the part in the air, FITTED, undo, an inside bay, an extra spot, the
practice fight's list, the Hangar, a parked ship, its More, ships for sale, the Needle, a hull too dear, bought (PIP's
offer), flying it, its empty Workshop, a part too dear.

Also looked at with throwaway scripts, not kept in the repository: PIP's first fitting lesson (tray open and shut), the
second ship's offer, a damaged ship with and without money, the Workshop at all 12 stations, the Ninth's Sigils tab, the
dock's moving lights and drone over four seconds, and every hull at phone, small phone and PC size (no marker over
another, none off the bay).

**Not verified:** a real phone, the new clunk and buzz (nobody has listened or felt it), any human play. On hulls with
small side mounts (the Jackal's is about six pixels) a new gun is a small change on the ship; the flight, the light and
the stamp carry it.

## Second half: Market, Jobs and People (2026-12-25)

**How:** `npm run build`, then `node tools/qa/station-menus-capture.ts <views> counter` (`bays` for the first half's
screens; neither word runs both). The script plays six visits by touch or mouse: Dock Nine's Market (the slider by drag
and by its buttons, sell some, sell all, buy, an empty hold), its Jobs (take a slip, turn one down, hand one back) and
its People (talk from the berth and come back to the page); a first dock with a job ready to hand in; the Freeport's best
run and a purchase refused for money; the Charter Ring; the Foundry Exchange with bad standing (work refused, amends,
the phrasebook); the Ninth's keeper. At every still it measures that the parts named for that page are wholly on screen,
covered by nothing and 44 px or more, and that the console is clean.

Pictures `20` to `28` are the Market, `30` to `37` Jobs, `40` to `45` People, each prefixed with its view.

**Not verified:** a real phone, any human play. Crates of the seven goods without a picture show a small icon.
