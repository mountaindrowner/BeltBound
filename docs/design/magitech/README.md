# Magitech (concept, not in the game)

The owner, 2026-12-06:
> Okay, call this project Magitech. Let's reimagine the same ships with the same tech, but the spin of magic, making certain things happen like flight and weaponry. Other tech still exists, but magic and tech exist together. Let's conceptualize the first three vehicles, ships. And enemy ships. And mining. I want it to be a blend of the two, and the art and the mechanisms.

Status: **concept sketch, waiting on the owner.** Nothing in `src/`, `content/`, saves or the game atlas changed. BELTBORN's canon has no magic, so whether Magitech is a separate game, a new direction or a region inside BELTBORN is open question 1 on the page.

- `magitech.html`: the concept page, published privately for the owner at https://claude.ai/artifact/TtntBphyjN2NJ8yb5KJtzY.
- `magitech.py`: draws the sketches by adding a magic layer to today's candidate sprites. Run `python3 -I magitech.py <repo root> <out dir>`. It writes `*-pair.png` (before and after at 6x), `weapons-8x.png` and `mining-6x.png`.
- **Ships:** Kestrel, Pipit and Burro, the three cheapest starter-tier hulls. Kestrel is the starting ship.
- **Enemies:** the scavenger Gnat, the Red Wake skirmisher (Jackal) and the Red Wake missile raider (Sifter), the first hostiles the player meets.
- **Design rules** follow the bible's laws of magic (§ on fictional systems): the costs and limits are shown, and magic is tied to existing systems (mining, heat, power) rather than added on its own.
- **Not verified:** the owner has not seen it. The sketches are script edits, not reviewed pixel art, and they are not style-gated.
