# Ship life: a motion language for every hull

Status: design proposal and showcase, candidate art. Nothing here is in the game yet.
Owner, 2026-12-07: ships with moving parts feel hand-made and lived-in; do it for every
ship; different interactions should make different movements; keep the roots and ribbons
that trail behind the Chantry ship.

The live showcase is `index.html` in this folder. Previews are in `previews/` (one GIF per
ship plus `contact-sheet.png`), and browser screenshots are in `shots/`.

## 1. Principles

1. **Hard pixels only.** Every offset is a whole pixel at 1x. No blur, smoothing, alpha
   ramps or gradients. Parts move in steps of one pixel, the way a pixel artist would
   redraw them.
2. **Palette only.** Lights, sap, sparks and soot use ramps from `art/style/palette.json`. A light
   "turning on" is a step up the ramp, never a glow.
3. **Upper-left light.** Shadow sides stay shadow sides. A swinging part must not flip
   its shading.
4. **Follow-through and overlap.** The hull moves first. Loose things arrive late,
   overshoot and settle. Two parts never stop on the same frame.
5. **Springs that settle.** Every motion decays to rest within about a second. Nothing
   wobbles forever, and nothing jitters while idle except one slow breath per ship.
6. **Still under Reduce motion.** Chains hang in their rest pose, springs hold, no
   particles, and poses snap. The ship still reads as itself.
7. **Small and readable at 1x on a phone.** If a touch cannot be seen at the game's own
   size, it gets bigger or it goes. A two-pixel flag that moves two pixels is enough.
8. **Never cover what matters.** Guns, cockpit glass and the ward stone (R2b signature)
   stay clear. Chains have keep-out boxes and are pushed out of them.
9. **Costs nothing per frame.** No allocation in the loop, pooled particles, fixed
   budgets per ship, and ships far from the camera freeze.

## 2. Interactions

The hull pose (from `art/recipes/ship-anim.json`) carries the big gesture. Ship life adds
the secondary layer on top.

| Interaction | Big gesture (exists) | Secondary life (new) |
|---|---|---|
| Idle | none | one slow breath: a lamp blink, a sway of 1 px, a sail that never quite stops |
| Thrust | nozzle travel, plume | trailing parts stream aft and lengthen with speed; a puff of dust at the first push |
| Turn or bank | none | chains swing to the outside of the turn and lag; stiff parts lean 1 px; vapour off wingtips (Vela) |
| Brake | brake-port puffs | trailing parts surge forward past the hull line, then fall back |
| Boost | longer plume | flags snap flat; loose plates rattle; lights run nose to tail |
| Firing recoil | 1 px recoil | barrels kick in turn; the nearest loose part jumps; brass slit flashes (Klykk, Helix) |
| Taking a hit | hit pose | every spring gets an impulse from the hit side; a lamp stutters; one chip or spark |
| Arcshell hit | (none yet) | the ward stone or seam flares one ramp step, then a ring of light steps outward over 3 frames |
| Low hull, damaged | scorch frames | a cable hangs loose, one part droops, smoke puffs, sparks at a seam, one root goes limp |
| Mining | none | forks or claws chatter; cargo grows (crates drop in with a bounce); ore dust |
| Scanning | none | a scanner light sweeps; dishes turn; antennae lean toward the target |
| Cargo filling | none | nets bulge, crate count grows, the hull sits 1 px lower at the tail |
| Docking, undocking | dock pose | trailing parts draw in and fold; lights go to "berth" colour; on undock they unroll |
| Heat lock | (none yet) | heat fins open, shimmer pixels rise, the warning strip goes red |
| Spell cast | (none yet) | sigil ring halves step apart; sap or light pulses run to the tips of trailing parts |
| Wreck | wreck sprite | parts break off on their own springs and drift; the last light blinks out |

## 3. Per-maker character

- **Union Works:** clunky and sturdy. Heavy springs with low overshoot; tags, chains and
  hanging cables; work lights; forks and crates that chatter and bounce. Things clank.
- **Vela Dynamics:** light and graceful. Fast, soft springs with long settles; thin
  whips and nose antennae; vapour trails off wingtips; trim lights that run under thrust.
- **Helix Forge:** rigid and precise. No dangling parts. Motion is mechanical and
  stepped: gimballed bells, alternating barrel recoil, light strips that chase on a
  fixed beat, heat fins that open in exact steps.
- **Klykk Foundries:** brass and clockwork. Ticking dials and ratchets that move one
  notch at a time, slit lamps that blink in sequence, little pistons.
- **Glubbi Fluidworks:** soft and wet. Bulges that swell and relax, bubbles that rise,
  jelly sacs that lag and wobble a beat after the hull.
- **Pelagi Tide Works:** swimming creatures. Jet contraction on thrust, arms trailing like
  a squid, a tail that follows the pose, skin spots that ripple colour.
- **Tessel Assembly:** modular and orderly. Panels that shift in a rippling sequence,
  rings that rotate one step at a time, parts that re-slot after a hit.
- **Meridian Legacy:** ancient and assembled. Pieces float a pixel apart and breathe in
  a slow wave, pull in when docking, and drift loose when damaged.
- **Red Wake (Ragline):** ragged. Rags and streamers, a bent antenna, a hose that flops,
  plates that rattle, soot backfires from a rough engine.
- **Scavengers:** rattly. Odd parts bolted on that move a beat late and at their own
  pace, as if held on by wire.
- **Chantry:** wood and roots. Long trailing roots and ribbons that swim through space,
  sap light that pulses toward the tips, leaves that shed under hard turns.

## 4. Palette of small touches

Each touch is a reusable part type. Tags say which ships it suits first.

| Touch | Part type | Suits |
|---|---|---|
| Hanging tag or tool on a short chain | chain | Kestrel, Mule, Mole, Dredger, Titan |
| Loose cable that only shows when damaged | chain (damaged) | every Union hull |
| Fork or claw chatter while mining | lift with spring | Kestrel, Mole, Dredger, Jackal, Sifter |
| Crates that bounce in as cargo fills | lift cells | Burro, Mule, Hearth, Forge Ark |
| Cargo net bulge | bend | Burro, Mule, Atlas |
| Tow chain or hose | chain | Burro, Jackal, Sifter, Dredger |
| Nose whip antenna | whip | Needle, Pipit, Nomad |
| Wingtip vapour in turns | emitter | Needle, Pipit, Lantern, Nomad |
| Trim light run under thrust | light group | Needle, Pipit, Lantern, Nomad |
| Turning dish | existing pose plus light | Lantern, Osprey |
| Chasing light strip | light group | Tern, Wasp, Specter, Bastion, Leviathan, Dominion |
| Gimballed engine bells | lift | Tern, Wasp, Bastion |
| Alternating barrel recoil | lift | Tern, Wasp, Specter, Atlas |
| Heat fins and shimmer | lift plus emitter | Tern, Specter, Bastion, Leviathan |
| Ratchet dial, slit lamp sequence | light group | Atlas, other Klykk |
| Jelly sac wobble, rising bubbles | bend plus emitter | Hearth, Glubbi |
| Squid arms, jet pulse, spot ripple | chain plus light | Manta |
| Panel ripple, stepped ring | piece springs | Osprey, Mothership |
| Floating pieces that breathe | piece springs | Meridian One, Reliquary |
| Rag streamer on a bent antenna | chain plus bend | Jackal, Shade, Chimera, Gnat |
| Plate rattle and soot backfire | lift plus emitter | Jackal, Sifter, Chimera, Gnat |
| Trailing roots with sap pulses, ribbon cloth, leaves | chain plus emitter | Chantry ships |

## 5. Audit: what each hull has today

Today every hull gets its family's generic nozzle travel, lamp blink and 1 px recoil from
`art/recipes/ship-anim.json`, the plume, brake ports and scorch from `ship-fx.ts`, and an
R2b signature piece from `ship-magic.ts`. Only four hulls have bespoke pose parts.

| Hull | Maker | Size | Bespoke pose parts | Signature |
|---|---|---|---|---|
| Kestrel | Union | S | arm (thrust, brake, dock, hit, loose), fork (dock, hit) | stone |
| Needle | Vela | S | nacelle (thrust, brake, dock, hit, loose) | seam |
| Pipit | Vela | S | none | seam |
| Burro | Union | S | none | stone |
| Gnat | Ragline | S | none | stone |
| Jackal | Ragline | M | none | stone |
| Mole | Union | M | none | stone |
| Lantern | Vela | M | dish (dock, hit, loose, idle) | seam |
| Mule | Union | M | none | stone |
| Sifter | Ragline | M | none | stone |
| Osprey | Tessel | M | none | ring |
| Shade | Ragline | M | none | stone |
| Wasp | Helix | M | none | seam |
| Tern | Helix | M | none | seam |
| Manta | Pelagi | M | wingtip (stretch, thrust, brake, hit, idle), tail (thrust, dock, hit, loose, idle) | spots |
| Dredger | Union | H | none | stone |
| Atlas | Klykk | H | none | stone |
| Hammerhead | Union | H | none | stone |
| Hearth | Glubbi | H | none | stone |
| Titan | Union | H | none | stone |
| Specter | Helix | H | none | seam |
| Bastion | Helix | H | none | seam |
| Nomad | Vela | H | none | seam |
| Chimera | Ragline | H | none | stone |
| Reliquary | Meridian | H | none | ring |
| Leviathan | Helix | C | none | seam |
| Forge Ark | Union | C | none | stone |
| Mothership | Tessel | C | none | ring |
| Dominion | Helix | C | none | seam |
| Worldbreaker | Union | C | none | stone |
| Meridian One | Meridian | C | none | ring |

Ten more recipes are species concepts with no game hull yet: bell, bloom, cuttle,
jellyjar, murmur, palisade, rookery, sporelight, thread and vow. The Chantry ship in the
showcase is the Taproot concept art from `docs/design/magitech/chantry`, snapped to the palette.
Nothing in the game has secondary motion (chains, springs, light groups) today.

## 6. The showcase

Eight ships, each with its own rig, all from the real compiled sprites:

- **Kestrel (Union):** a tool tag on a short chain swings and trails; forks chatter while
  mining; cabin windows light on dock; the lamp stutters on a hit; a loose cable, smoke
  and sparks when damaged.
- **Burro (Union):** twelve crate cells, each on its own spring; mining drops crates in
  with a bounce, docking unloads them one by one; nets bulge when full; a tow chain.
- **Needle (Vela):** a nose whip that lags turns; wingtip vapour in turns; a trim light
  run under thrust; it droops and sparks when damaged. Mine shows a scan.
- **Tern (Helix):** brass light strips chase on a beat; the scanner sweeps; engine bells
  gimbal in steps; prongs recoil in turn; heat fins open with shimmer; a red strip when
  damaged. Mine shows a scan.
- **Manta (Pelagi):** four squid arms trail and spread; a jet contraction on each push;
  the tail follows its pose; skin spots ripple, flash red on a hit and turn teal docked.
- **Jackal (Red Wake):** a bent antenna that springs; a rag streamer; a flopping hose;
  claws chew while mining; plates rattle; soot backfires.
- **Meridian One (Meridian):** 28 floating pieces breathe in a slow wave, take hits as
  impulses, pull in when docking, and a pillar drifts loose when damaged; seam lights.
- **Taproot (Chantry):** four trailing roots with sap pulses that swim behind the ship;
  a ribbon cloth; horns that flex; leaves shed in hard turns; roots draw in when docked
  and one goes limp when damaged.

Controls: ship picker, Left, Thrust, Right, Brake, Fire, Hit, Mine, and toggles for Dock,
Damaged, Reduce motion and Auto demo. Left is the game's 1x size, right is enlarged.
The page reads sprite pixels from a canvas, so open it through a local web server
(for example `python3 -m http.server` in this folder), not as a `file://` URL.

Not shown on the page: Arcshell hit, heat lock (fins only), spell cast and wreck, the R2b
signature pieces and the guns.

## 7. Build plan for all 31 hulls

**Data.** Add an optional `life` block to each hull recipe, beside `anim`, attached to
named anchors:

```json
"life": {
  "chains": [{ "anchor": "tag", "points": 10, "seg": 1.6, "drag": 0.05, "aft": 30,
               "flutter": 18, "style": "tag", "keepOut": ["cockpit"] }],
  "springs": [{ "id": "forkL", "rect": [6, 30, 10, 36], "kind": "lift",
                "on": ["mine", "hit"], "stiff": 0.3, "damp": 0.2, "max": 2 }],
  "lights": [{ "id": "trim", "ramp": "teal", "run": "noseToTail", "on": ["thrust"] }],
  "emitters": [{ "kind": "vapour", "at": ["wingL", "wingR"], "on": ["turn"] }]
}
```

`npm run art:compile` validates it (anchors exist, rects in bounds, budgets met) and
writes a compact table into the registry, so the sprites and hashes do not change.

**Runtime.** A new pure module `src/render/ship-life.ts` steps springs and verlet chains
at a fixed 60 Hz from the ship's felt acceleration, rotation and state flags (thrust,
brake, fire, hit, mine, dock, damaged). A render layer draws chains and recolours light
groups at whole pixels. It reads state only and never writes to the domain. Reduce motion
returns the rest pose. The showcase's `ship-life.js` is the reference implementation.

**Budget per ship.** At most 4 chains and 48 chain points, 3 springs (32 pieces for
Meridian hulls), 6 light groups and 24 live particles. Ships outside the view or at long
range freeze in their rest pose. Target cost is about 0.1 ms per ship on a mid phone.

**Tests.**
- Determinism: the same inputs give the same pixels.
- Reduce motion: nothing moves after a few frames.
- Keep-out: no chain point enters a keep-out box over 10,000 random steps.
- Budget: every recipe stays inside it.
- Palette: every drawn pixel is a palette colour.
- A review sheet tool (like `previews.py`) for the owner to look at each ship.

**Cost.** Engineering time only; no money, no PixelLab.

| Work | Estimate |
|---|---|
| Framework: schema, compiler checks, runtime, layer, tests, review tool | about 3 days (24 h) |
| 5 small hulls at about 2 h | 10 h |
| 10 medium hulls at about 2.5 h | 25 h |
| 10 heavy hulls at about 3.5 h | 35 h |
| 6 capital hulls at about 5 h | 30 h |
| Owner review rounds and fixes | about 2 days (16 h) |
| **Total** | **about 140 h** |

Suggested order: the starter ships first (Kestrel, Burro, Needle, Pipit), then one hull
per maker to set its character, then the rest maker by maker. The 10 species concepts
and enemy ships can reuse the same parts when they become hulls.

## 8. Player-facing words

None. This is a design note; the showcase labels are for the owner only.

## 9. Regenerating the showcase

From the repository root, after `npm run art:compile`:

1. `python3 -I docs/design/ship-life/extract.py` copies sprites, bakes damaged frames
   and writes `ships-data.js`.
2. `node docs/design/ship-life/previews.mjs <out>` loads the page in Playwright, records
   frames for each ship, checks Reduce motion and the phone and desktop layouts, and
   writes screenshots and `report.json`.
3. `python3 -I docs/design/ship-life/previews.py <out> docs/design/ship-life/previews`
   writes the GIFs and the contact sheet.
