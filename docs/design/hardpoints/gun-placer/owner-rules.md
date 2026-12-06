# Gun seating: what the owner's Gun Placer examples show

Status: **confirmed by the owner on 2026-12-06** ("yes to all your suggestions"): side guns rest pointing forward; the front base turned sideways is the side mount; nose and pod guns follow the same flush rule; missile racks are built into the hull; turret rings are 12 px. Re-seat of the 31 hulls follows (DECISIONS 2026-12-06). Source data: `owner-sends.json` (four sends on 2026-12-05: Kestrel ×3, Hammerhead ×1). Pictures: `owner-kestrel-1.png`, `owner-kestrel-2.png`, `owner-kestrel-3.png`, `owner-hammerhead-3.png`, `owner-hammerhead-3-pods-zoom.png`.

Owner, 2026-12-05: "I also don't like it when the turrets overlap … Design language should be more logical than that."

## Today's seating compared with the owner's

| | Today (M6-HARDPOINTS-04) | Owner |
|---|---|---|
| Side guns | The base touches the hull at a corner or a single pixel; the gun stands off the nose tip or the wing tip in open space. | The base lies along a whole outer wall (pod or nose prong), edge to edge, with no gap and no overlap. |
| Turrets | Kestrel: two extra-spot rings overlap each other on the hull's centre. Hammerhead: rings hang over the rear bar's edges. | Kestrel: one turret, centred on the mirror line, inside the hull. Turrets never overlap each other or hang off the hull. |
| Missile racks | Hammerhead: turret rings on the rear bar. | Built into the two ends of the rear bar, flush with its outer edge, exactly mirrored. |
| Outlines | Dark outline on every gun part. | Side guns with no outline; turrets keep the outline ("For the turrets an outline is good"). |

## Owner rule (stated 2026-12-06)
> Every side bound attachment should have the widest edge touching the edge of the ship, and the gun on the other side centered with the mount.

How it maps onto today's art:
- **Today's side base breaks the rule.** It is square (3×3 once the outline is gone), so it has no widest edge, and its barrel joins at the outer corner (the orange pixel at the top-left).
- **Today's front base already follows it.** It is 3×2: the wide bottom edge sits on the hull, and the orange joint pixel is centred on the opposite edge.
- **Drawing:** `side-rule-kestrel.png` and `side-rule-zoom.png` use the front base turned sideways as the side mount. Its 3-pixel edge covers the hull's outline pixel, so metal meets metal, and the barrel leaves from the centre of the outer edge, mirrored on both sides. Built by the lead's scratch script; the game is unchanged.

## Candidate rules
1. A gun's base touches the ship along a full edge, never at a corner, and never floats.
2. Side guns sit on outer walls: pods, nose prongs or wing ends. Two styles have been shown: a side base with the barrel pointing forward, and a turret gun turned on its side with the barrel pointing out.
3. Turrets sit inside the hull's outline, never overlap another turret, and never hang over an edge. If two turrets won't fit apart, the ship gets one, centred on the mirror line.
4. Racks (missile pods) are built into the ends of a part and are exactly mirrored.
5. Turrets keep the dark outline; side-gun parts drop it.

## Owner notes kept as data
- Hammerhead: "I feel missile racks are a little lack luster."

## Lead's checks on the placements (2026-12-06)
- **Kestrel nose guns:** these are exact mirrors. The left side base covers cells x −11…−7 and y −20…−16 from the pivot. The right sideways turret's foot starts at x +6, the mirror of −7, and is centred on the same row (y −18).
- **Kestrel centre turret:** the turret ring is 11 px wide and the Kestrel's mirror line falls between two pixels, so an odd-width ring can never sit exactly centred. At x −1 it has 6 px left of the line and 5 right. Fix: give turret rings an even width on even-width hulls (12 px), or let the art compiler choose per hull.
- **Hammerhead racks:** exact mirrors. They replace the rear bar's end caps rather than sitting outside them.
- **Outline-free side bases are small:** with the outline removed, a 5×5 side base shows only a 3×3 block. A flush wall mount may need a longer, flatter plate to read as bolted on.
- **Gun Attachment Marker, first use:** only the autocannon's left side base holds marks, and nothing was sent. The marks look like leftovers from Undo on the right side base: Undo did not undo the mirrored copy, which is now fixed (`owner-marks-1.png`).
