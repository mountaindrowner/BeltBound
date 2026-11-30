# M6-WORLD-SCALE: crossing time and frame time

Built game (`npm run build`), `vite preview` on port 4308, headless Chromium (software GL on a server, **not a device**), prepared saves made with each tree's own code. "Before" is the 1ad4c85 build (its camera speed effects still on); "after" is this branch on main 5f37144 (speed effects off). Screenshots at 844 x 390 @2x (phone) and 1600 x 900 (PC).

## Top to bottom at full throttle (starting Kestrel, top speed 110)

| Sector | Before | After |
|---|---|---|
| Dock Nine (browser, game seconds) | 21.7 s | 46.7 s |
| Shale Belt (browser) | 31.1 s | 64.9 s |
| Dock Nine (simulation only, fastest clear column) | 21.6 s | 43.7 s |
| Every sector (simulation) | 21.6–39.3 s | 43.7–79.3 s |

The owner's "about 23 seconds" was Dock Nine. `cross-*-end-*-pc.png`: the ship arriving at the bottom edge.

## Frame time in a dense field

Parked inside the Shale Belt's big cluster (60% of its radius west of its centre), then flown east at full throttle for 6 s; `beltbornTiming` read over those frames.

| | Rocks in the sector | Rocks on screen | Frame interval (median / p95 / max) | Simulation (avg / p95) | Scene update (avg / p95) | Draw (avg / p95) |
|---|---|---|---|---|---|---|
| Phone, before | 178 | 17 | 16.7 / 16.7 / 18.3 ms | 0.07 / 0.20 ms | 0.76 / 1.40 ms | 0.26 / 0.40 ms |
| Phone, after | 752 | 6 | 16.7 / 16.7 / 16.7 ms | 0.07 / 0.20 ms | 0.41 / 0.70 ms | 0.37 / 0.50 ms |
| PC, before | 178 | 15 | 16.7 / 16.7 / 16.7 ms | 0.06 / 0.20 ms | 0.62 / 0.90 ms | 0.23 / 0.40 ms |
| PC, after | 752 | 5 | 16.7 / 16.7 / 16.7 ms | 0.08 / 0.30 ms | 0.45 / 0.80 ms | 0.39 / 0.60 ms |

Every rock is a sprite whether on screen or not; the draw submission grows with the count (0.23–0.26 → 0.37–0.39 ms) and stays far inside a 16.7 ms frame. The scene update fell because main switched the camera speed effects off, not because of this change. The density in the cluster is the same as before (four times the rocks in four times the area); the ship simply flew out of it sooner in the "after" frame.

## Screenshots (looked at, every one)

- `map-{dock-nine,shale-belt,silent-vault}-{before,after}-{phone,pc}.png`: the sector chart. The Silent Vault's pylon ring keeps its size inside the doubled sector.
- `minimap-{before,after}-{phone,pc}.png`: the new-game view of Dock Nine; the onboarding yard (the station, the first rock, Brrk) is on screen as before; the minimap shows the doubled field.
- `cross-{dock-nine,shale-belt}-end-{before,after}-pc.png`: arriving at the bottom edge after the crossing above.
- `frames-dense-field-{before,after}-{phone,pc}.png`: the end of the 6 s flight through the Shale.
- `poi-dock-nine-dropped-pallet-after-{phone,pc}.png`, `poi-shale-grindstone-after-{phone,pc}.png`, `poi-silent-vault-causeway-east-after-pc.png`: new places.
