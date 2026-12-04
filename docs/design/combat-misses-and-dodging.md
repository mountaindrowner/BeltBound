# Misses and dodging (M6-COMBAT-04; design, for owner review)

Status: **paper design, not built** (2026-12-04, playtest phase P1). No game code or content changed. Every number is a starting value for tuning. Example UI words are **placeholders** for the narrative pass (drafted with the narrative-writing skill, section 8).

## What the owner asked

From the 2026-12-04 playtest (`owner-feedback-2026-12-04.md` item F; raw words in `playtest-2026-12-04-transcript.md`): *"Enemies don't miss. Yeah, there should be a way to, like, miss or to dodge."* and *"He doesn't miss shots."* Then the owner's answer: *"Yes, misses and dodges. The enemy ships should not be just completely 100% accurate all the time. That feels less fun."* (DECISIONS 2026-12-04: "Hostile fire can miss; the player can dodge".)

The same playtest asked for the player's own fire to feel bigger and stronger than the enemy's (M6-COMBAT-03). This design keeps that: your guns rarely miss; theirs miss when you fly well.

## What the game does today

| Piece | Today |
|---|---|
| Player guns | Every gun in range and inside its mount's arc hits the selected hostile (`playerVolley`, `src/domain/combat.ts`). Discrete guns fire on their cadence (autocannon every 15 ticks, pulse 20, ion 24, rail 60); the plasma lance is a continuous beam. |
| Tracking | `hitPermille` (`src/domain/damage.ts`) scales **damage** down on small targets for slow guns (rail 550, lance 650): a rail always does 55% damage to a skiff, even a parked one. Nothing ever misses. |
| Hostile guns | Continuous: a share of DPS lands **every tick** while the hostile is firing, in range and in arc (`enemyFireAtPlayer`). The renderer draws that stream as one bolt every 9 ticks (`HOSTILE_BOLT_EVERY` = `HOSTILE_GUN_BEAT`), and every drawn bolt lands. Your motion changes nothing. |
| Missiles | Homing salvos on a cadence; point defence shoots them down; they can be outrun until their life runs out (`stepMissiles`). |
| Phase screen | A module: incoming fire misses for 3 s, 25 s cooldown (`PhaseEvaded`). The only "miss" in the game. |
| Render | Bolts are drawn from fired ticks to the target's current position; a bolt always ends in a spark on the hull. Damage is applied on the firing tick, the bolt arrives about 0.3 s later. |

## Recommendation in brief

1. **A hit chance per shot, decided in the simulation when the shot is fired**: the shooter's **aim** minus the target's **evasion**, where evasion comes from how fast the target crosses the shooter's line of fire, how small it is (its signature), how far away it is and how well the gun tracks. One formula for both sides.
2. **Hostile continuous guns become shots on their drawn beat** (one shot every 9 ticks at the same DPS), so every bolt you see is one roll: it hits, or it visibly flies past.
3. **Rolls are stateless and deterministic**: a hash of the game seed, the tick, the shooter and the gun. No save change for the core.
4. **Your guns stay strong**: player fire control has aim 115% (capped at 100% hit), so anything slow or large is always hit and only small fast ships slip some shots (skiffs 86%, runners 90%).
5. **Dodging is flying across their fire.** A sitting ship takes 9 of 10 raider shots; a Kestrel crossing at full speed takes 6. For fixed nose guns (the Kestrel, the Needle) that costs firing time, so a short **DODGE sidestep** (a lateral kick that keeps the nose on target) is proposed as step 2, with its own small save change.
6. **A miss looks and sounds like a miss**: the bolt passes beside the hull and runs on; a near-miss whoosh for shots at you; no "MISS" text by default.

Measured in the real simulation (section 4): early raider fights take up to 2 s longer; holding still costs about the same hull as today; sidestepping cuts damage taken by a third to a half; the asserted boss windows hold (Breaker 6.3, Maw 6.5, Glassmother 7.0 min with boss aim 95%).

## 1. The model

### Options considered

| | A. Hit chance at fire time (recommended) | B. Real projectiles with lead | C. Damage share only (today, extended) |
|---|---|---|---|
| How a hit is decided | Formula from crossing speed, size, range, tracking; one deterministic roll per shot | Each bolt is a simulated body aimed with lead; it hits if it meets the hull | Expected damage scaled down; nothing misses |
| Reads as a miss | Yes: the bolt is drawn past the hull | Yes, naturally | No (the owner's complaint stands) |
| Dodging | Your crossing speed when they fire; reading the charge telegraph | Turning or braking after the shot leaves | None you can see |
| Determinism and saves | Pure function of state; no new saved state | Bolts in flight must be saved (like missiles: 32 cap) or fights replay differently after a load | Pure |
| Phone CPU | One hash and about 20 arithmetic operations per shot; a few shots a second | A body per bolt per tick, collision against hulls; dozens on screen in fleet fights | Nothing |
| Phone readability | Very readable: "move across their line" | Readable, but bolts at 330 px/s over 100 px give 0.3 s; on a phone that is mostly luck | Invisible |
| Player's own fire | Needs nothing new: auto-aim plus fire control | Needs lead and auto-aim that hits manoeuvring targets, or player shots miss a lot | Unchanged |
| Fits beams, missiles | Beams take the chance as a damage share; missiles keep point defence | Beams need a separate rule anyway; missiles unchanged | Unchanged |

**Recommendation: A.** It answers the owner (misses you can see, dodges you can feel), keeps the simulation exact and the save unchanged, costs almost nothing on a phone, and matches the masterplan's own words ("damage = base x type x fit x **hit** x (1 - mitigation)", "target size and geometry affect actual outcome", "not omniscient perfect aim"). B is the "real" model, but on a phone at this zoom it turns dodging into twitch play the masterplan rules out ("skill comes from positioning, managing heat, range and subsystems, not pixel-perfect tapping"), and it puts bolts into the save. B can come later for one special weapon (a slow plasma glob you can actually sidestep) without changing A.

### The formula (integers, permille, like the rest of `damage.ts`)

```
crossing   = |target velocity component perpendicular to the shooter -> target line|   (units/s)
small      = clamp((largeRadius - signature) / (largeRadius - smallRadius), 0, 1)     (existing tracking radii 10 and 40)
evasionMax = evLarge + (evSmall - evLarge) * small                                    (150 .. 450)
evasion    = evasionMax * min(1, crossing / fullCrossing)                             (fullCrossing 160 u/s)
           * lerp(rangeNear, rangeFar, distance / gun range)                          (x0.8 point-blank .. x1.2 at max range)
           * (2000 - trackingPermille) / 1000                                         (rail 550: x1.45, lance 650: x1.35, others x1.0)
hit chance = clamp(aim - evasion, floor 250, 1000)
```

- **Only the target's own motion counts**, not the shooter's: the rule the player learns is "fly across their line of fire", and holding still is always worst. (Relative velocity would let a raider circling a parked ship miss it, which reads as random.)
- **Signature** is the hull's collision radius for now (the masterplan's advanced stats already name "signature"; a later module can change it, section 3).
- **Aim** belongs to the shooter. Hostiles get `aimPermille` in `content/enemies.json` (the masterplan: "difficulty modifies enemy numbers/accuracy/telegraphs in data"). The player's fire control is one rule value, 1150, so the cap does the work: with 150 of headroom, slow or large targets are always hit.
- **Floor 25%**: nobody is untouchable. Capped crossing means speed beyond 160 u/s buys nothing more.

### What the chance looks like

Hostile gun, aim 900, at 70% of its range (computed from the formula with content values):

| Your hull | Signature | Top speed | Still | Half speed across | Full speed across | Full speed straight at or away |
|---|---:|---:|---:|---:|---:|---:|
| Kestrel | 14 | 110 | 90% | 75% | 60% | 90% |
| Needle | 11 | 165 | 90% | 66% | 43% | 90% |
| Pipit | 11 | 153 | 90% | 67% | 45% | 90% |
| Jackal | 20 | 139 | 90% | 74% | 57% | 90% |
| Burro | 17 | 87 | 90% | 79% | 68% | 90% |
| Hammerhead | 38 | 78 | 90% | 86% | 81% | 90% |
| Leviathan | 54 | 84 | 90% | 86% | 82% | 90% |

Light, quick hulls dodge; haulers and capitals soak (their shields and armour are the answer). That gives the fast Vela hulls a real combat role.

Your guns (fire control 1150) on a hostile circling at 70% of its range (crossing about 0.8 x its speed):

| Hostile | Signature | Speed | Autocannon, pulse, ion | Railgun | Plasma lance (damage share) |
|---|---:|---:|---:|---:|---:|
| Scavenger skiff | 9 | 120 | 86% | 73% | 76% |
| Shardling | 10 | 130 | 84% | 69% | 72% |
| Red Wake runner | 15 | 115 | 90% | 79% | 82% |
| Red Wake skirmisher | 18 | 85 | 98% | 90% | 92% |
| Red Wake missile raider | 18 | 95 | 96% | 88% | 89% |
| Helix patrol corvette | 20 | 105 | 95% | 86% | 88% |
| Helix shield frigate | 32 | 70 | 100% | 100% | 100% |
| Breaker, Crownbreaker, Comet Maw, Glassmother | 30-76 | 40-72 | 100% | 100% | 100% |

Note the change for slow guns: today a rail always loses 45% on a skiff, even a parked one; in this model it loses nothing on a still or head-on target and misses a fast crossing skiff about one shot in four. Tracking becomes something you can see and play around (or the timing mini-game's FOCUS can waive, section 7).

### Each kind of fire

| Fire | Rule |
|---|---|
| Discrete guns (autocannon, pulse laser, ion, rail; hostile guns on their beat) | One roll per shot. A hit does full damage (no more tracking damage scale); a miss does nothing and fills no meters. |
| Hostile continuous guns | Become shots every `HOSTILE_GUN_BEAT` (9) ticks at `dps x 9 / 30` damage: same DPS, and the simulation's shots are exactly the bolts already drawn. |
| Beams (the plasma lance; colony turrets) | No roll: the hit chance is the damage share per tick (replacing `hitPermille`). Drawn as today; a share under 100% shows as the beam end flickering off the hull edge some frames. |
| Missiles | No roll. They home; point defence, the phase screen and outrunning their life are the counters, as today. (A turn limit so a late sidestep makes a missile overshoot is a possible later step, not proposed now.) |
| Rams (Breaker, Crownbreaker phases) | No roll: a ram is dodged by getting out of its line, as today. |
| Phase screen | Unchanged: evasion 100% while it runs; those shots are drawn as misses too. |
| Escorts' and wing ships' fire at each other, at freighters and at structures | Unchanged in the first build (structures do not move; freighters are large and slow). The same formula can apply later. |

### Determinism

- Roll = `mix32(rng words, tick, hash(shooter id), gun index) mod 1000`; hit when roll < chance. The pattern already used by random encounters and the Falserocks: a stateless hash of the game seed, never a stream the game advances. Same seed and command stream, same fight; a save in mid-fight reloads to the same rolls.
- **Evened rolls (recommended)**: instead of a fresh hash per shot, each gun steps a golden-ratio sequence (`frac(n x 0.618 + hash(shooter, gun))`, n = shot number = tick / cadence). Same averages, but no long streaks: at 90% a sitting ship is hit about 9 of every 10, never 3 misses in a row; at 50% roughly every other. Still stateless. Plain hashing is the fallback if the sequence ever reads as patterned.
- Hostile velocity is not stored today; the combat step already computes each hostile's (vx, vy) before moving it and passes it on in the same tick. No new state.

## 2. Dodging

### What the player does

1. **Read the charge.** Raiders already telegraph: charge 0.7 s, fire 2.5 s, reposition 0.8 s (`CYCLE`). The charge is the cue to move.
2. **Fly across their line of fire** with the stick. Speed across the line is what counts; flying straight at or away from them counts for nothing.
3. **Sidestep (proposed, step 2): DODGE** gives a short lateral kick across your nose without turning, so fixed guns stay on target.
4. **Stats and fit** do the rest: a smaller, faster hull, thruster tune (+12% speed), no armour tile (-6% speed), the phase screen.

### Why the sidestep is needed (measured)

The flight model turns the nose toward the stick: there is no strafing. Flying across a raider's fire points a fixed gun away from it. In the harness, a Kestrel that weaves (0.8 s across, 1.2 s back on target) **halves its own fire**: Kestrel autocannon vs skirmisher 12.5 s → 29.5 s, and takes *more* damage overall because the fight lasts longer. Turret and side mounts (the Jackal) can orbit and keep firing, and do benefit (section 4). Without a sidestep, chapter 1's ships could not dodge usefully, which is exactly where the owner's brother played.

### DODGE (sidestep), proposed values

| Rule | Value |
|---|---|
| Effect | +110 u/s across the current heading, to the chosen side, capped at 1.25 x the hull's top speed; heading unchanged; drift decays as normal (coast 28 u/s²) |
| Side | the side the stick (or A/D) leans across your nose; with the stick centred, the opposite side to the last dodge |
| Cooldown | 2.5 s; refused while engines are knocked out, docked, overheated or in dialogue (a reason line, like the phase screen) |
| Cost | none besides the cooldown (heat already competes) |
| Command | `Sidestep { side }`, validated in the domain like `ActivatePhase`; state `systems.sidestep.readyTick` (schema bump) |

Measured with an idealised sidestep every 2 s (section 4): the Kestrel's time-to-kill barely moves and damage taken falls by a quarter to a half.

### Touch and PC controls

- **One thumb**: the masterplan's combat is a left stick plus large right-side actions, at most 6 persistent combat controls. ATTACK is a toggle, so guns keep firing while you fly; the stick thumb dodges by flying. That works today for turret ships, with no new control.
- **DODGE button**: contextual (shown only while a hostile is attacking you), on the right-hand cluster beside ATTACK, 48 dp, so it does not count against the persistent six. If FOCUS (M6-COMBAT-02) is also built, the two share the secondary slot by state: DODGE while you are being fired at and not firing, FOCUS while the firing solution is open; owner question 3.
- A stick flick as a sidestep gesture was considered and dropped: tap-and-hold on the stick is already cruise in the masterplan, and a hidden gesture is hard to discover.
- **PC**: Shift (Space is BRAKE, E and Enter the context action).
- **Accessibility**: an "Auto-dodge" assist (sidestep on a hostile's charge, at most every 2.5 s) keeps one-thumb and motor-impaired play whole; the masterplan already lists aim and speed assists.

### The player's own guns

Same formula, fire control 1150 (section 1 table): about 95-100% against raiders, bosses and frigates; 84-90% against the fastest small ships; railguns miss fast skiffs about a quarter of the time. Auto-aim and turret swivel stay as they are. Your misses are drawn as bolts flying past, with **no sound and no text**, so they read as the target being quick, not your guns being weak. If the owner wants the player's fire never to miss, set fire control to 1450 (enough to cover the smallest, fastest target with a rail): one number.

## 3. Stats and modules (the minimum)

| Stat | Source | New? |
|---|---|---|
| Crossing speed | your velocity; the hostile's per-tick velocity | no (computed) |
| Signature | hull `collisionRadius` (the existing tracking radii 10 and 40 bound it) | no (renamed in the UI only) |
| Gun tracking | weapon `trackingPermille` (rail 550, lance 650; Precision editions +15%) | no; now feeds evasion instead of a damage scale |
| Range | gun `range` | no |
| Hostile aim | `aimPermille` per enemy, default 900 | **new content field** |
| Fire control | `accuracy.playerAimPermille` 1150 in `content/combat.json` | **new rule value** |
| Rule constants | `accuracy` block in `content/combat.json`: evSmall 450, evLarge 150, fullCrossing 160, rangeNear 800, rangeFar 1200, floor 250 | **new rule values** |

No new module in this ticket. With the M6-SHIP-MOD catalogue (owner: modularity is a core pillar), three natural ones, each a single field the formula already reads:

- **Targeting computer** (utility): fire control +50 to +100. Mostly for rail and lance builds.
- **Signature scrambler** (utility; already one of the masterplan's four added mechanisms): signature -20%.
- **Lateral thrusters** (utility): sidestep cooldown -1 s or kick +30 u/s.

Ship stats show "Signature" in the advanced view (masterplan list) and the target card can show your hit chance on the selected hostile. Both read from one selector so the UI never re-derives the rule.

## 4. Numbers (measured)

Measured in the real simulation: a scratch copy of the code with the model patched in, driving the balance harness's own pilots (`tools/balance/ttk.ts` `pilot`, the same duel set-up and boss fights with retreats below 30% hull), plus two dodging pilots. Values: hostile aim 900 (bosses 950 where shown), fire control 1150, the constants in section 3, plain hashed rolls. The patch is not in the repository (see the appendix).

Pilots: **holds** is today's harness (brakes and turns to aim; never dodges, the worst case). **Sidesteps** holds aim and gets a 110 u/s kick across the nose every 2 s, alternating (an idealised DODGE). **Orbits** circles the target at full throttle (only works with turret or side mounts).

### Early pirate fights (time to kill, share of your hull and shield lost)

| Fit vs hostile | Today | Misses, holds still | Misses, sidesteps |
|---|---|---|---|
| ch1 Kestrel AC vs skiff | 3.0 s, -5% | 3.0 s, -3% | 3.0 s, -3% |
| ch1 Kestrel AC vs skirmisher | 12.0 s, -31% | 12.5 s, -27% | 13.0 s, -23% |
| ch1 Kestrel AC vs runner | 13.0 s, -38% | 15.0 s, -37% | 15.0 s, -30% |
| ch1 Kestrel AC vs missile raider | 14.5 s, -30% | 15.5 s, -44% | 17.5 s, -44% |
| ch1 Kestrel AC vs patrol corvette | 29.0 s, -97% | lost at 27 s | 35.5 s, -82% |
| ch2 Kestrel pulse vs runner | 15.3 s, -29% | 15.3 s, -24% | 19.3 s, -12% |
| ch2 Kestrel pulse vs corvette | 28.0 s, -98% | 28.0 s, -90% | 28.7 s, -79% |
| ch2 Needle AC+PL vs corvette | 22.4 s, -61% | 19.1 s, -58% | 20.4 s, -47% |
| ch3 Jackal AC+ION vs corvette | 20.0 s, -36% | 21.4 s, -36% | 22.5 s, -33% (orbits: 24.0 s, -24%) |
| ch3 Jackal AC+ION vs shield frigate | 42.0 s, -64% | 42.0 s, -60% | 44.5 s, -52% (orbits: 44.0 s, -38%) |

Measured hit rates: hostiles hit a ship that holds still 80-94% of the time (lower while you close head-on), a sidestepping one 60-87%, an orbiting Jackal 29-62%. Your guns hit raiders 85-100%, runners 83-86%; rails on raiders 93-100%.

What it does:
- **Time to kill** rises 0-22% for a pilot who holds still (your misses on quick ships), at most 2 s in these fights (the runner is the worst case). Every ordinary fight stays well inside the masterplan's 30-75 s.
- **Holding still** costs about what it does today: raiders fire whole 9-tick shots now, so a sitting ship takes 90% of today's stream, plus a little for the longer fight. The missile raider hurts more (its missiles do not roll and the fight is a second longer); the Kestrel's patrol-corvette fight was already a coin toss at -97% and now tips to a loss for a pilot who never moves.
- **Dodging pays**: a sidestepping Kestrel takes a quarter to a half less damage and survives the corvette; an orbiting Jackal takes a third less. Without misses the same sidestep pilot gains nothing (today: Kestrel vs skirmisher 12.5 s, -28%), so the gain is the new mechanic, not the pilot.
- **Weaving with a fixed gun** (no sidestep) halves your fire: Kestrel AC vs skirmisher 29.5 s, -48%. Hence DODGE.

FINDINGS (2026-11-28) found combat too safe for an attentive pilot (no tows in 400 runs). This keeps the safety for pilots who fly well and adds risk for ones who park, which is the direction FINDINGS asked for, without touching rewards.

### Bosses (minutes, retreats)

| Boss, fit | Today | Misses, holds, boss aim 900 | Misses, holds, boss aim 950 | Misses, sidesteps, boss aim 950 |
|---|---|---|---|---|
| **Breaker**, ch3 Jackal AC+ION (asserted 5-8) | 6.3, 0 | 6.3, 0 | 6.3, 0 | 5.6, 0 |
| **Comet Maw**, ch5 Jackal AC+RAIL+ION (asserted 5-8) | 6.5, 0 | 6.5, 0 | 6.5, 0 | 7.1, 0 |
| **Glassmother**, ch6 Jackal AC+RAIL+ION (asserted 5-8) | 6.7, 1 | 6.1, 0 | 7.0, 1 | 7.3, 1 |
| Crownbreaker, ch4 Jackal AC+PL+ION | 6.2, 2 | 7.1, 2 | 6.9, 2 | 6.7, 0 |
| Crownbreaker, ch4 AC+PL+ION sink+shield+armour | 5.4, 1 | 4.2, 0 | 4.2, 0 | 4.8, 0 |
| Comet Maw, ch5 AC+AC+MSL | 4.6, 0 | 4.6, 0 | 4.6, 0 | 5.0, 0 |
| Glassmother, ch5 AC+AC+MSL | 6.6, 1 | 4.5, 0 | 4.4, 0 | 6.6, 1 |

Boss hit rates on a pilot who holds: 87-97% at aim 950; on a sidestepping one 67-85%. Your guns hit every boss 99-100%.

What it does: the three asserted windows hold. Bosses are big and slow, so your fire is unchanged against them; their fire on you drops a little, and fights are set more by the retreat count (a retreat flies out, repairs and returns: about a minute) than by damage rates. Two fits that are not asserted fall under 5 minutes because they no longer need their one retreat (Crownbreaker with sink, shield and armour; Glassmother with two autocannons and missiles). With aim set to 100% the Crownbreaker one returns to 5.4 and the Glassmother one stays at 4.5, so that one is a retreat cliff moved by the 9-tick shots, not by misses. A Crownbreaker hull of 4,200 (+5%) was tried: 4.0-4.5 min for that fit, no better, and the plain fit sits near a known losing cliff at 4,300 (DECISIONS M4-13), so **no hull retune is proposed**.

### Proposed starting values

| Value | Start | Why |
|---|---:|---|
| Raider and scavenger aim (Red Wake, scavengers) | 850 | rough gunners; a parked ship still takes most shots |
| Helix security, Meridian sentries | 900-950 | disciplined; sentries are turrets |
| Fauna (shardling, spore ray, crawler, lurker, mites) | 800 | creatures spit and lunge |
| Bosses (Breaker, Crownbreaker, Comet Maw, Glassmother, false moon) | 950 | keeps the asserted windows (measured above) |
| Fire control (player) | 1150 | your guns feel strong; only small, fast targets slip shots |
| evSmall / evLarge | 450 / 150 | a full-speed Kestrel takes 6 in 10; a Hammerhead 8 in 10 |
| fullCrossing | 160 u/s | the fastest early hulls (Needle 165) reach the cap |
| rangeNear / rangeFar | 800 / 1200 | closing in helps a little; sniping from max range costs a little |
| floor | 250 | nobody is untouchable |
| DODGE | 110 u/s, 2.5 s | the measured sidestep pilot |

Measured at a flat 850 for all hostiles (duels): sitting ships take 80-90% of shots; the Kestrel autocannon's runner fight costs -37% holding still and -27% sidestepping (today -38%); nothing else moved by more than a few percent.

Gate for the build: a TTK table run with every pilot and fit (the harness gains the hold/sidestep/orbit columns and hit rates), the three asserted boss tests unchanged, and the balance sweep (`npm run balance`) rerun once with the owner's say on refreshing `docs/balance/`.

## 5. Feedback: how misses and dodges show and sound

| Event | Look | Sound | Text |
|---|---|---|---|
| Their shot misses you | The coral bolt is aimed at a point just beside your hull (signature + 4-8 px, on the side you were moving toward, so it reads as "slipped behind you"), passes it and runs on 60% further, fading; no impact spark, no shield ring | a short near-miss whoosh panned to that side, at most one per 0.4 s, below the hit sound in the mix | none |
| Their shot hits | as today (spark, shield ring, hull flash) | as today | none |
| Your shot misses | the teal bolt or rail streak passes beside the hostile and runs on; no spark | none (your fire stays loud and flashy, M6-COMBAT-03) | none |
| Pulse or rail miss | the pulse or streak ends a few pixels beside the hull and continues to the gun's range, fading | none | none |
| Lance graze | the beam's end flickers off the hull edge on some frames | as today | none |
| DODGE | a one-frame side-jet puff from the hull's side nozzle (M6-SHIP-FX-01 brake ports), the ship slides | a short thruster cough | the button greys with a cooldown sweep |
| Phase screen | its shots draw as misses (today they simply vanish into the screen effect) | as today | as today |

- **No "MISS" or "evaded" pop-ups** by default. Masterplan §10.3 keeps damage numbers optional and clustered, and the game shows none today; a word over every third bolt would be spam. The passing bolt and the whoosh carry it. An optional "Show misses" setting (a small chip clustered per second, never per shot) is owner question 5.
- **Shape and sound, not colour**: a miss is a bolt without a spark that keeps going, plus a sound; it never relies on hue (masterplan accessibility).
- **Reduce motion**: missed bolts stop 8 px past the hull instead of running on; no side-jet puff or slide easing (the ship still moves: that is simulation); no screen shake from near misses (none proposed anyway).
- **Haptics**: an optional light tick on DODGE only (off by default), none on misses.

## 6. Save and code impact, tests, build plan

### Save

- **Step 1 (misses): no schema change.** Rolls are stateless hashes of state the save already holds (seed words, tick, ids); hostile velocity is computed per tick; the 9-tick beat is a function of the tick. Old saves load and play on with the new rule.
- **Step 2 (DODGE): one bump** for `systems.sidestep.readyTick` (quiet default, migration, fixture), the same shape as the phase screen's `{ untilTick, readyTick }`. If FOCUS (M6-COMBAT-02) lands first, take the next free number; both can share one bump if built together.

### Files that would change

| Area | Files |
|---|---|
| Rules and data | `content/combat.json` (`accuracy` block), `content/enemies.json` (`aimPermille`), `src/content/load.ts` and `src/domain/content-types.ts` (schema, defaults, validation: 0-1500, floor ≤ aim) |
| Domain | `src/domain/damage.ts` (`evasionPermille`, `hitChancePermille`, `shotRoll`; `hitPermille` replaced), `src/domain/combat.ts` (`playerVolley`, `enemyFireAtPlayer` on the beat, hostile velocity passed through, `ShotMissed` events; phase screen as evasion 1000), `src/domain/state.ts` (event type), `src/domain/arcs.ts` (beat shared) |
| Render and audio | `src/render/weapon-fx.ts` (pure miss geometry: aim point, run-on), `src/render/flight-scene.ts` (a ring of recent misses keyed by shooter and fire tick; draw past the hull), `content/audio.json` and the synth recipe (`combat.near-miss`, `ship.sidestep`) |
| UI | `src/application/selectors.ts` (hit chance on the target card, signature in Ship advanced stats); step 2: HUD DODGE button, `src/platform/input/{dom-input,touch-controls}.ts` (Shift), settings (Auto-dodge) |
| Step 2 domain | `src/domain/commands.ts` (`Sidestep`), `src/domain/systems.ts` (blocker), `src/application/save-codec.ts` (migration) |
| Harness | `tools/balance/ttk.ts`: hold, sidestep and orbit pilots; hit-rate columns |

### Tests

- Unit (`damage.ts`): chance table edges (still target = aim capped at 1000; crossing at and beyond 160; signature at 10 and 40; range near and far; tracking 550; floor); invalid inputs (NaN velocity is zero, negative radius refused at load).
- Determinism: same seed and commands give identical rolls; a save and load in mid-fight gives the same next 100 rolls; the existing replay test stays green.
- Evened rolls: at 900, no three misses in a row over 10,000 shots; long-run rate within 0.5% of the chance.
- Combat integration: a parked Kestrel vs a skirmisher takes 85-95% of shots; one crossing at full speed 55-65%; player shots on a boss land 100%; missiles and rams unaffected; the phase screen still evades everything.
- Hostile beat: hostile DPS over 30 s within 1% of today; one `ShotMissed` or hit per drawn bolt.
- Boss windows: the three asserted tests unchanged and green.
- Step 2: `Sidestep` refusals (cooldown, engines down, docked, dialogue), the kick, migration fixture.
- Browser evidence (`qa:capture`): a still of a bolt passing the Kestrel, the DODGE button, Reduce motion.

### Build plan (small steps, playable after each)

1. **Rules and data**: `accuracy` block, `aimPermille`, loader validation, the pure functions with unit tests. No behaviour change yet (switched off by a rule flag in content).
2. **Hostile beat**: continuous hostile guns fire one shot per 9 ticks at the same DPS. Harness table rerun (expect tiny shifts).
3. **Misses on**: hit chance and evened rolls for both sides; tracking moves from damage scale to evasion; beams take the chance as a share; `ShotMissed` events. Harness with the new pilots; boss tests.
4. **Render and sound**: misses drawn past the hull, near-miss whoosh, Reduce motion; target-card hit chance and Signature. Browser evidence.
5. **DODGE** (after the owner's yes): command, schema bump, button, Shift, Auto-dodge assist, a PIP lesson card. Harness and evidence.
6. **Owner tune pass** on aims and constants after playing it.

About 3 tickets: (1) steps 1-3, (2) step 4, (3) step 5.

## 7. Fit with other work and the masterplan

- **Combat timing mini-game (M6-COMBAT-02)**: its focused volley "treats `hitPermille` as 1000" for slow guns on small ships. Under this model the same reward becomes "a focused volley ignores evasion" (every shot hits for its duration). Same effect, clearer, no extra rule. Its 10% time-to-kill ceiling still applies, measured with the new pilots.
- **Combat clarity (M6-COMBAT-03)**: bigger, louder player fire; this design adds no sound or text for your own misses, so the two do not fight. The combat-start alert is a natural moment for the first DODGE lesson.
- **Masterplan rules this touches:**
  - §13.3 "Weapon visual beam/projectile reaches target independent of authoritative hit validation": a missed shot's visual no longer reaches the target. The intent (the simulation decides; no display ever grants damage) is kept: the renderer only draws the simulation's verdict. Proposed wording: "Weapon visuals follow the authoritative hit result; a miss is drawn passing by."
  - Part IV §9 combat rules, "hit rate", "target size and geometry affect actual outcome", "not omniscient perfect aim", "railgun poor tracking", "plasma lance slow turn tracking": implemented, not changed.
  - §13.3 "Difficulty modifies enemy numbers/accuracy/telegraphs in data": aim is data. The masterplan's presets change incoming damage (relaxed x0.70, veteran x1.25); shifting aim by preset is not proposed (owner question 6).
  - Mobile controls (Part IV §13): "no more than 6 persistent combat touch controls" kept (DODGE is contextual); "skill comes from positioning ... not pixel-perfect tapping" kept (dodging is positioning; DODGE has a 2.5 s window, not a frame).
  - Advanced stats list "signature": now meaningful.
  - DECISIONS M4-13 "slow-tracking guns lose damage on small ships" becomes "slow-tracking guns miss small fast ships more often".

## 8. Placeholder words (narrative-writing skill, draft pass)

Drafted with the narrative-writing skill (house voice, PIP's card: readings and odds, dry, never a pep talk). Placeholders until the owner's review and the text pass; numbers checked against the formula (aim 900, Kestrel at full speed across: 60%).

| Surface | Placeholder | Notes |
|---|---|---|
| Sidestep button | **DODGE** | the owner's word; on-screen caps like BRAKE and ATTACK. "JINK" was the alternative (pilot slang, less clear on first sight) |
| Advanced stat | **Signature** | the masterplan's word; detail line: "Smaller ships are harder to hit while they move." |
| Target card | **Hit chance 86%** | your guns on the selected hostile |
| Optional miss chip (off by default) | **Dodged 3** | clustered per second; 1-8 word chip budget |
| Lesson card `text` (PIP's card, after the first raider fight) | "Fly across their fire, or tap [[DODGE]], to make shots miss." | verb first, 12 words |
| Lesson card `detail` (PIP) | "Sitting still, you get hit nine times in ten. Crossing their fire at full speed, about six. I prefer six." | 21 words; his humour is a reading where a feeling would go |

Diagnosis: no em dashes, no T04 contrast, no T17 aphorism ("I prefer six" is a reading, his card's humour mode). Jokes listed: one ("I prefer six"), kept. Not done: the real box fit, the voice clip (PIP lines are voiced: a re-render after approval), owner review.

## 9. Owner questions

1. **The model**: a hit chance decided when the shot is fired, drawn as a bolt flying past (recommended), or real bolts in flight that you dodge after they leave (more twitch, saved bolts, later at most for one special weapon)?
2. **Your own guns**: may they miss small fast ships (skiffs 86%, rails 73% on skiffs), or never miss (fire control 1450)?
3. **DODGE**: build the sidestep button (fixed-nose ships can only dodge with it), and if FOCUS is also built, should they share the secondary slot by situation?
4. **How accurate**: raiders 85%, Helix 90-95%, creatures 80%, bosses 95% on a ship that sits still. More or less forgiving?
5. **Readouts**: passing bolt and whoosh only (recommended), or also a small clustered "Dodged" chip?
6. **Difficulty**: should Relaxed and Veteran also shift enemy aim (for example -50 and +50), on top of the masterplan's damage multipliers?
7. **Two boss fits** drop under 5 minutes because they no longer need a retreat (Crownbreaker with sink, shield and armour 5.4 → 4.2; Glassmother with two autocannons and missiles 6.6 → 4.4). Accept (they are strong fits), or retune those bosses?

## Appendix: how the numbers were measured

- Baseline: `node tools/balance/ttk.ts` at `d812849` (Breaker 6.3, Crownbreaker 6.2, Maw 6.5, Glassmother 6.7, matching NEXT and STATUS).
- Model: a scratch copy of `src/` and `content/` (outside the repository) with `playerVolley` and `enemyFireAtPlayer` patched to the section 1 formula: hostile continuous guns fire every 9 ticks at the same DPS; discrete player guns roll; tracking feeds evasion instead of the damage scale for rolled shots; missiles, beams, rams and other volleys untouched; plain hashed rolls (not the evened sequence); hostile velocity taken from its movement each tick.
- Pilots: a script importing the harness's `pilot`, `aim`, loadouts and set-ups (duel start 260 units, Shale Belt; boss post with retreat below 30% hull), adding the sidestep (a 110 u/s kick across the nose every 2 s, capped at 140 u/s, steering at 15% throttle without braking) and orbit (full throttle tangent, held near 75% of the shortest gun range) pilots. Each run is one deterministic fight; differences of a few tenths of a second or one retreat are within the cliff behaviour the harness already shows.
- Variants run: hostile aim 850, 900, 950 and 1000; fire control 1000 and 1150; Crownbreaker hull 4,200. At fire control 1000 your hit rate on raiders falls to 68-83% and the Kestrel's runner fight goes from 13.0 to 22.0 s, which is why 1150 is proposed.
- The scripts are not kept: the build ticket adds the pilots and hit-rate columns to `tools/balance/ttk.ts` for real.
