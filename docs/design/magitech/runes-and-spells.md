# Sigils, spells and auras (design paper, draft for the owner)

Status: **proposal, not built in the game.** A playable try-out goes in the Magitech sandbox first (`docs/design/magitech/sandbox/`).

Owner, 2026-12-07:
> I'd love it if you could also add, like, say, runes or certain upgrades to your ship, like internally or something, that give you a new ability. I also like the new style of combat where you're actively moving and firing. I think that's a good idea. I feel like we have more options with magic now. … And I think auras are the next thing. And the shield auras, almost like a ripple. Like it's like a shield that creates rippling. … Maybe even having classical spells like a chain lightning or a fireball. But obviously it's in space, so it has to be a little bit different.

This is **new scope**. ADR 0003 kept the retrofit to "same mechanics"; this paper adds mechanics on top of it, on the owner's request. It needs the owner's go on the questions in §7 before any game code, save or balance change.

## 1. The idea in one line

A ship has a few **internal sockets** for tuned stones (working name **sigils**). Each sigil gives the ship one thing it could not do before: a **passive aura** that is always on, or an **active spell** on a button. Guns stay guns; sigils are the magic on top.

## 2. How it fits what is there

| Today | With sigils |
|---|---|
| Modules in slots (guns, ward, engine, mining, utility) | Unchanged. Sigil sockets are a separate, internal row on the ship page, like the cargo hold: they do not take gun spots. |
| The ward bar (shield, recharges) | Proposed: **spells spend ward.** Casting takes a slice of your ward, so a spell is always a choice between hitting harder and staying safe. No new bar. (Alternative in §7: a separate magic bar.) |
| The ring (heat) | Auras add a little ring while on, so a ship full of auras runs warmer. Spells do not ring. |
| ATTACK toggle, guns fire at the locked target while you fly | Unchanged. Spells are cast toward **where your nose points** (aimed by flying) or at the locked target, per spell. That is the "actively moving and firing" feel from the sandbox without taking aim away from turret ships. |
| Six persistent combat controls at most (masterplan) | Two spell buttons on screen. Auras need no button. |
| Damage types: kinetic, energy, ion, explosive | Spells use these types, so wards, armour and resistances already answer them. |

## 3. Spells, made for space

Classic spells, rethought for vacuum. Each one has the shape of its job (`art/style/depth-and-shapes.md`).

| Classic | In space (working name) | What it does | Look |
|---|---|---|---|
| Chain lightning | **Arc chain** | An ion arc leaps from your ship to the locked target, then jumps to up to 3 more ships or missiles nearby, weaker each jump. Ion damage: strips wards, can knock out a system. | Violet-white jagged arc, a small turning tetrahedron flaring at each ship it hits. |
| Fireball | **Sunseed** | There is no air to burn, so you throw a seed of tuned light that grows into a tiny star as it flies, then collapses: it **pulls** nearby ships in for a moment, then bursts (explosive damage in a ring). | A turning solid with a white core and a growing violet shell; at the end a ring that sucks in then blows out. |
| Shield / bulwark | **Ripple ward** (aura) | Passive: every hit on your ward sends a ripple across it; the ripple shrugs off a small share of the next hit. | A hexagon shell round the hull; rings run out from each hit, darker and broken on the far side. |
| Blink | **Fold** | A short jump sideways or forward (about two ship lengths), keeping your nose on target. Answers the dodge problem in `docs/design/combat-misses-and-dodging.md`. | The ship's outline as a cube of light where you were, collapsing. |
| Frost / slow | **Stillfield** | A cold bubble: enemy crystals inside ring harder, so their guns throttle and their engines slow. | A slow turning hexagonal prism, pale, with drifting square motes. |
| Telekinesis | **Grip** (from the sandbox) | Pulls ore, salvage and pods to you. Out of combat a mining helper. | A split circle with a beam of motes. |

Auras (always on while socketed; each adds a little ring):

| Aura | Effect | Look |
|---|---|---|
| **Ripple ward** | As above. | Hexagon shell with ripples. |
| **Swift** | A little more speed and turn rate. | Cube facets trailing at the rear. |
| **Lode** | Ore and salvage drift to you from a short range. | Split circle turning under the hull. |
| **Ember** | Small energy damage to anything that rams you or sits very close. | A thin red-violet ring of facets close to the hull. |
| **Mend** | Very slow hull repair out of combat. | Tiny turning crystals orbiting, passing behind the hull. |

Enemies get their own sigils later (a Red Wake captain with a red Arc chain, scavengers with a sputtering green Grip), drawn broken and without the glint, like all enemy magic.

## 3b. Familiars (owner, 2026-12-07)

The owner: floating turrets and floating crystals, "familiars", measured "scientifically or sci-fi mechanically". Proposal: a third kind of sigil, beside spells and auras, that **binds a familiar**: a small crystal or crystal turret that orbits the ship on a charted path.
- **Gun familiar:** a crystal turret that orbits and fires small bolts at the locked target (weak, but it covers your blind arc).
- **Ward familiar:** a hexagon stone that orbits and catches one shot every few seconds.
- **Miner familiar:** a split-circle stone that cuts the nearest rock while you mine.
- Each has a readout when you tap it (orbit period, charge, tuning), drawn as instruments looking at magic (`art/style/depth-and-shapes.md` §7). Familiars take a socket like any sigil.
- They fit the masterplan's drones (`content/drones.json`): a familiar is the Magitech cousin of a drone, bound to the ship instead of a colony.

## 4. Where sigils come from

- **The Quor** tune and sell the basic ones (fits the canon: they taught the Reach crystal tuning).
- Rare sigils come from bosses, relics, story moments and the special ships.
- A sigil belongs to the **ship**: you fit and swap them at a Workshop, like modules. Sockets per hull grow with size: small 1, medium 2, heavy 3, capital 4 (proposal).

## 5. What it costs to build (honest size)

This is a new system, not a recolour:
- Game rules: sockets, sigil items, spells with cooldowns and ward cost, aura effects, the pull, the jump, the chain. All in `src/domain` with tests.
- Saves: a new save field for sockets (a schema bump, old saves load with empty sockets).
- Content: a sigil catalogue, prices, sources, Quor shops.
- Screen: two spell buttons (phone and PC), the sockets row on the ship page and in the Workshop.
- Words: names, descriptions, PIP lessons (narrative skill; the words draft currently bans "rune" and "spell", see §7).
- Balance: the harness and the battle sim get spells.

Order: (1) sandbox try-out, (2) owner picks, (3) rules and save, (4) screen, (5) content and words, (6) balance, then into chapters.

## 6. The look (any phase)

All of it follows `art/style/depth-and-shapes.md`: real 3D shapes drawn as pixels, far side darker and behind the hull, no soft glows, still under Reduce motion. The **ripple ward** look can go into the game now as part of the retrofit (it only changes how today's shield hits are drawn).

## 7. Questions for the owner

1. Do spells spend your **ward** (one bar, a real choice between attacking and staying safe), or get their own **magic bar**? Suggested: spend ward.
2. How many **spell buttons** on screen? Suggested: two, plus any number of auras (no button).
3. "Actively moving and firing": keep today's lock and ATTACK toggle for guns, and aim spells by where your nose points? Or should guns also be aimed by the nose, as in the sandbox? Suggested: keep guns as they are and aim spells with the nose.
4. Sigils belong to the ship and are swapped at a Workshop? Suggested: yes.
5. Sockets per hull: small 1, medium 2, heavy 3, capital 4? Suggested: yes.
6. The Quor sell the basic sigils; rare ones come from bosses, relics and the story? Suggested: yes.
7. What do people in the game call them? The words draft keeps out "rune" and "spell" so magic sounds like engineering. Suggested: the stones are **sigils**, the abilities have their own names (Arc chain, Sunseed, Fold), and nobody says "spell".
8. Which to build first after the try-out? Suggested: Ripple ward, Arc chain, Sunseed and Fold.
9. Should enemies get sigils too, later? Suggested: yes, after the player's are in.

**Owner answers (2026-12-07):** spells spend ward (shield); two spell buttons; guns keep lock and ATTACK, spells aim with the nose; sigils belong to the ship; sockets 1/2/3/4 by size; the Quor sell the basics; first in the game: Ripple ward, Arc chain, Sunseed, Fold; enemies later. Words: the game uses styling D ("Shields that sing"), so the protection stays "Shield" on screen.

10. Familiars as a third kind of sigil (orbiting gun, ward and miner crystals with readouts)? Suggested: yes, after the first four sigils are in.
