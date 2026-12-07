# Magitech flight sandbox (concept toy, not the game)

Owner, 2026-12-06: "Can I try the new kestrel and such?" Published privately at https://claude.ai/artifact/8hgWiGsUfb6f1oLYvbSoUf.

A standalone page that flies the concept ships. It does not use or change the game's code, content or saves. Magitech is still on hold as an alternative option.

- `sandbox.html` + `sandbox.js`. Ship images are read from `../` (Magitech bodies, `heron.png`, `jackal-body.png`) and `../chantry/` (layers, `chantry-data.js`); the published copy puts them all beside the page.
- **Ships:** Kestrel, Pipit, Burro (Magitech), Heron, and the Chantry specials (Lantern, Taproot, Cloister, Vigil, Oldspire).
- **Controls:** arrows/WASD; hold Space to fire (the gun conjures its pyramid on the muzzle, then fires through it); hold Shift to grip (stop dead, turn hard, costs magic); E for a hexagon ward (30 magic); keys 1 to 9 pick ships. Phone: drag on the left to fly, buttons on the right.
- **Systems shown:** a magic bar that refills on its own and from humstone; rocks with violet veins drop humstone; Heron fires flak that bursts into shards; the Taproot mines with a beam and a split-circle sigil; wakes by maker (Union triangles and diamonds, Vela chevrons, Chantry beads, Heron lift motes); orbiting gems speed up with charge; three Red Wake targets circle with red broken-triangle wakes and do not shoot back.
- **Checked:** Chromium at 1280x800 and a 390x844 touch phone viewport; no script errors, no sideways scroll. Not checked on a real phone.

Owner decision, 2026-12-06: the taken-over relics (Taproot, Oldspire) and the Chantry ships are special, reserved for special characters or purchases.

## v2: sigils, spells and auras (2026-12-07)

Owner, 2026-12-07: runes or upgrades inside the ship that give a new ability; active moving and firing; shield auras "almost like a ripple"; chain lightning and fireball, but different in space. Design paper: `../runes-and-spells.md`. This is a try-out only; nothing in the game changes.

**Controls (PC):** arrows/WASD fly, hold Space fire, **Q and R cast the two socketed spells** (also clickable buttons bottom right), **I or the Sigils button** opens the socket panel (the game pauses), **T** cycles a lock (or click a ship), hold Shift for Grip, E for the hexagon ward, 1 to 9 pick ships. Fold goes the way you steer: hold A/D (or left/right) for sideways, S for back, nothing for forward.
**Phone:** drag on the left to fly; on the right, the two spell buttons, Hex, Grip and Fire; Sigils top right. In the panel, tap a sigil to socket it, tap a socket to empty it, swipe up and down to scroll, drag sideways (or hold, then drag) to drop a sigil on a socket.

**What is in it**
- **Sigil panel:** the ship's hull with its internal sockets marked; 2 sockets by default (the Kestrel's), a 1 to 4 switch to experiment. Drag or tap sigils in. At most two spells (two buttons); auras need no button. The loadout stays when you change ship.
- **Spells** (aimed by the nose or the lock; each has a cooldown):
  - *Arc chain* (18): ion arc to the locked or nearest target in front, then up to 3 jumps to the nearest ships or missiles (damage 6, 4, 3, 2). Jagged white core inside a violet sheath, re-cut every other frame, one tone darker per jump; a turning tetrahedron flares on each hit. Ion stalls the target's guns for a moment.
  - *Sunseed* (25): thrown from the nose, slows as it flies. A filled turning octahedron (white core) inside three turning rings that grow (violet shell, far halves broken and dark). After about a second, or on touching a ship, it collapses: a broken ring of motes rushes in while ships within reach are pulled toward it, then it bursts (explosive, ring of tone steps and a tilted equator, facets thrown out).
  - *Fold* (12): jump about two ship lengths; brief immunity, so shots in flight miss. Leaves the ship's outline and a collapsing cube of light where you were, with a short trail of square motes; a small cube unfolds where you land.
  - *Stillfield* (20): a cold bubble ahead of you for about 5 s. Pale broken sphere and tilted equator, a slow turning tall hexagonal prism (solid facets) at the centre, square motes. Ships, missiles and enemy bolts inside move at about a third of their speed and fire much less; frost motes mark them.
  - *Grip* stays built in on Shift; it now also pulls humstone.
- **Auras** (always on; each adds ring, shown on the Ring bar):
  - *Ripple ward* (ring 14): an equator hexagon round the hull (far half broken, behind the hull) with dome corners. Every hit sends a ripple across a 3D shell from the impact point: white front, three tone steps behind, broken and darker where it crosses the far side, and the hexagon cells light as it passes. The next hit within a couple of seconds is 30% lighter.
  - *Swift* (10): two turning cubes trailing at the rear, square facets shed when thrusting; 15% more speed, thrust and turn.
  - *Lode* (8): a split circle turning under the hull (drawn below it); humstone drifts in from about 190 instead of 70.
  - *Ember* (12): a thin red-violet ring of facets close to the hull, far half behind it. Burns ships that sit very close or ram you, chips rocks you bump, and pops missiles at the ring (half damage).
  - *Mend* (10): three turning 3D crystals orbiting, passing behind the hull and a tone darker there. Slow hull repair after about 4 s without a hit (motes run to the hull, a crystal glints).
- **Enemies fight back:** three Red Wake circle you and shoot red broken bolts (one launches homing missiles, at most two at a time); three green scavengers keep their distance, shoot weaker bolts, steal humstone with a sputtering grip line, and sometimes ram. Downed ships come back after about 6 s. Bars: Hull and Ward; the ward refills after a quiet spell. If the hull runs out you are patched up on the spot.
- **"Spells spend" switch** (top left, default Ward): *Ward* means the ward bar is the only magic bar and each spell takes a slice of it (and pauses its refill briefly); *Magic bar* shows a separate violet bar that refills on its own and from humstone. Guns are free in v2 in both modes, so the switch only changes what spells cost. Grip and the hexagon ward spend from the same pool.
- Reduce motion: shapes hold a three-quarter pose, orbits and turning stop, engine flames hold steady, ripples are one short flash ring, the burst is one short ring.

**Checked** (Chromium via Playwright, local static server that wraps the page like the artifact): 1280x800 and a 390x844 touch phone; zero console errors or warnings across every pass; no sideways scroll (scroll width equals the window on both). Driven like a player: opened the panel, mouse-dragged a sigil onto a socket, tapped sigils and sockets, the two-spell limit, 1 to 4 sockets, the cost switch (ward mode spends 18 ward and 0 magic for Arc chain, bar mode 0 ward and 18 magic), real key presses for flight, fire, Q and R, a touch drag that flies the ship on the phone, a phone swipe that scrolls the panel without socketing anything, and free fights where enemy fire took the ward down. Every spell cast and aura shown on all nine ships (shells and orbits size to each hull). Reduced motion: idle frames pixel-identical, a hit gives one flash. ESLint clean (`npx eslint docs/design/magitech/sandbox/sandbox.js`).
**Not checked:** a real phone or tablet, Safari/Firefox, frame rate on a slow phone, a physical keyboard plus touch screen together, balance (numbers are first guesses), screen readers beyond labels. The page still loads its images and `chantry-data.js` from beside itself, as the published copy does (the local test server found them in `../` and `../chantry/`).

**Screenshots:** `v2-sheet.png` (summary), `v2-sigils.png`, `v2-arc-chain.png`, `v2-sunseed.png` (grow, pull, burst), `v2-fold.png`, `v2-stillfield.png`, `v2-ripple-ward.png` (hit, ripple, far side, two hits), `v2-auras.png` (Swift, Lode, Ember, Mend, four at once), `v2-phone.png`, `v2-phone-sigils.png`. All art here is candidate.
