# Visual cargo hold (design, for owner review)

Status: **paper design, not built** (2026-12-03, roadmap phase D). It turns the owner's idea in `future-specialty-minigames-and-cargo.md` §2 into a first step that can be built: a **visual-only** view of today's hold, with **no rules change**. Cargo classes and passengers are later steps, sketched at the end for the owner's yes or no. Example UI words are **placeholders**.

## Player fantasy

The hold is a place, not a number. Open it and you see your ship's belly: ore heaped in a bulk hopper, coolant sloshing in a tank, crystals in a padded rack, plates on pallets, crates of circuits. A good run looks like a full hold. A cargo rack you bolted on shows up as a cage you can see filling.

## The first step: what the player sees

- **Where**: the Cargo page of the ship's monitor (`src/ui/hub.ts`, `cargoPage`) gets a **Hold / List** toggle. Today's list stays one tap away and remembers the player's choice on the device. Tapping the HUD cargo line (`Cargo 32/50`) opens Cargo on the hold view.
- **The picture**: a pixel cross-section of a hold frame, one frame per hull class (S, M, H, C, the classes `content/hulls.json` already has). Inside it, one **container** per cargo kind present, in a fixed order, each sized by its share of capacity:

| Container | Holds (by today's resources) |
|---|---|
| Bulk hopper | ferrite, silicate, water ice, copper, carbon, nickel, volatile ice |
| Tank | coolant, xenon gas |
| Padded rack | quartz crystal, optical lattice, relic fragment, relic core, power core, research sample |
| Pallet | ferrite plates, alloy plates, adaptive plates, carbon composite, copper wire, glass |
| Crate | circuit, drone chassis, shield coil, fuel cell, boarding charge, Farwatch probe |
| Specimen jar | biomass, chitin, bio-gel, comet specimen, lure ore |

- **Fill**: each container shows a fill level (heap height, tank level, stacked crates) in about eight steps. It has the item's icon and its count in plain numbers; the total `used / capacity` always shows above the picture. Empty space is drawn as an open, empty floor.
- **Cargo rack**: when a bolt-on cargo rack is fitted (`module.utility.cargo-rack`, +20), its share is drawn as a visible cage section of the frame. It is still one shared pool: the cage is only a picture.
- **Over capacity**: possible after some swaps, which commands already refuse with `cargo-over-capacity`. The excess is drawn as crates outside the frame with a text warning, never only a colour.
- **Tap a container**: selects that resource and shows the same detail pane as the list (value here, best known price, what it makes, protected). **No new actions**: selling stays in the Market. Jettison and Protect do not exist as commands yet (an open M5-UI-02 question), so the view does not invent them.

**Phone**: one picture at 844 × 390 beside the detail pane, with containers at least 48 px tall; tap only. **PC**: the same, with hover tooltips and the PC menu layout.

## How it plugs in

- **Domain untouched**: no new state and no commands. One new pure selector in the application layer, `selectHoldView(content, state)`, built from `state.cargo`, `cargoUsed` and `shipStats(...).cargoCapacity`. It returns containers (kind, resources, units, fill step) and the frame class. Unit tests cover it with no DOM.
- **Content**: a `hold` field on each resource (`bulk`, `tank`, `rack`, `pallet`, `crate`, `specimen`). `tools/content/validate.ts` refuses a resource without one, so future resources cannot fall through.
- **Render**: DOM and CSS sprites in the monitor, like the item art today; no Phaser scene. Fill changes animate only when the page is open.

## Accessibility

- The list view is always available, and the numbers are always on screen.
- Containers differ by **shape and icon**, not colour.
- Each container is a button with an aria label (placeholder "Bulk hopper: ferrite ore 24, silicate 6").
- **Reduce motion**: fill levels change instantly; no slosh or settle.
- **Text size**: the picture scales down before the text does.
- **One hand**: tap only, nothing to drag.

## Rewards, balance, save

- **No gameplay change**: capacity, prices and cargo loss on a tow are exactly as today. The economy and no-easy-profit checks are untouched, and the balance harness is unaffected.
- **No save change**: no schema bump. The Hold/List choice is a device setting.

## Art and audio (owner-approved PixelLab budget needed)

- Hold frames: 4 (S, M, H, C).
- Containers: 6 kinds × an empty sprite and a fill overlay with about 4 states.
- The cargo rack cage: 1.
- In all, about 35 small sprites. PixelLab estimate **40–60 generations** with rerolls, or fewer if fill levels are drawn in code over one container sprite each (**about 15–20**). Item icons already exist.
- Sound is optional: a cargo clunk when a container's fill step changes. The M6-ART-EXP review already listed a missing cargo cue: **2–4 generations**.
- All of it is candidate art through the style gate and `npm run art:compile`.

## Scope

About **3 tickets** for the first step:
1. Selector, the `hold` content field and validation, with tests.
2. The Hold view and toggle, the HUD link and accessibility, with browser evidence at phone and PC sizes.
3. Art candidates, if the budget is approved. Until then the view uses plain drawn placeholder shapes, marked candidate.

## Later steps (owner decision, not designed in detail)

- **Cargo classes as rules**: capacity per class, plus a general bay that takes anything at worse packing; a tank pod and a crate rack module. This gives haulers identity, but it changes balance, and the balance bots would have to learn packing. Early hulls would keep one general bay so the five-minute loop is unchanged. It needs a save bump and a migration that packs existing cargo into the general bay.
- **Per-hull holds** drawn from each ship's recipe, instead of four class frames.
- **Passengers and refugees** in berths, with the first mission that needs them (life support, explicit and fair time limits).

## Owner questions

1. Should the hold picture be the default Cargo view, or should the list stay default with the picture one tap away?
2. Are the six container kinds and the resource mapping right, for example lure ore in a specimen jar?
3. Four class frames for now, or wait for per-hull frames from the recipes?
4. After this step, do cargo classes become real rules (tanker versus bulk hauler), or does the hold stay visual?
5. Art budget: about 15–20 PixelLab generations (fill drawn in code), or 40–60 for fully drawn containers?
