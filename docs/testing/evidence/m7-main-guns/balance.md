# M7-MAIN-GUNS balance, before and after (2026-12-10)

Game time on the harnesses only; it proves nothing about fun. "Before" is the build this branch started from (2758ae2).
"As written" flies each loadout with its guns where the harness writes them (on the edge mounts, the main empty: an old
save that was never refitted). "Main first" (`--main-first`, new in `tools/balance/ttk.ts`) moves each loadout's first
gun onto the hull's first main mount, as a player refitting for it would (the starting Kestrel and the tester's
Standard guns now do this).

## tools/balance/ttk.ts (Aim on All automatic, the default)

- As written: **byte-identical** to before (`cmp` of the markdown output). Nothing changed for an existing fit.
- Main first: 387 cells changed; median 2% faster, 75th percentile 8%, 90th 17%. **76 cells more than 10% faster**,
  6 more than 10% slower. The gains are short duels (2 to 15 s) on the Jackal, Shade and Needle, where the gun that moved
  was a nose or side gun and now bears all round. Bosses: the Breaker on the Jackal AC+ION 250.7 s to 227.4 s (10.2%),
  on AC+PL 151.1 s to 141.8 s (6.6%).
- Not tuned (see DECISIONS 2026-12-10): the faster kills are the all-round arc the owner asked for, and every gun or
  hostile number that would take them back also slows the same gun on an edge mount and every existing save. Owner
  question in the STATUS entry.

Largest gains, main first against before (speed-up, loadout, column, hostile, before s, after s):

```
+58% ('ch4 Jackal RAIL+PL sink+PD+armour', '2.0s (-0%; 75%/-)', 'red-wake.skirmisher', 6.0, 3.8)
+55% ('ch4 Jackal AC+PL sink+shield+armour', '+Arc chain +Sunseed', 'skirmisher+skirmisher+skirmisher', 14.4, 9.3)
+37% ('ch4 Shade AC+PL+ION', '1.9s (-1%; 57%/100%)', 'helix.patrol-corvette', 15.8, 11.5)
+37% ('ch4 Shade AC+PL+ION', '1.9s (-1%; 57%/100%) [holds 1.9s (-1%; 57%/100%)]', 'helix.patrol-corvette', 15.8, 11.5)
+36% ('ch5 Jackal PL+PL+spot PL sink+shield+armour', '1.5s (-0%; 67%/-)', 'scavenger.gnat', 1.5, 1.1)
+34% ('ch4 Jackal RAIL+PL sink+PD+armour', '2.0s (-0%; 75%/-)', 'red-wake.missile-raider', 7.1, 5.3)
+30% ('ch2 Needle AC+PL', '2.0s (-1%; 67%/100%)', 'helix.patrol-corvette', 22.5, 17.3)
+30% ('ch5 Shade AC+AC+MSL sink+shield+armour', '1.3s (-0%; 33%/-)', 'scavenger.gnat', 1.3, 1.0)
+30% ('ch5 Shade AC+AC+MSL sink+shield+armour', '1.3s (-0%; 33%/-) [holds 1.3s (-0%; 33%/-)]', 'scavenger.gnat', 1.3, 1.0)
+30% ('ch4 Jackal AC+PL sink+shield+armour', '+Sunseed', 'skirmisher+skirmisher+skirmisher', 16.5, 12.7)
+27% ('ch4 Jackal AC+PL+spot ION', '1.9s (-1%; 57%/100%)', 'helix.patrol-corvette', 15.0, 11.8)
+26% ('ch4 Shade RAIL+PL+MSL sink+PD+armour', '0.8s (-0%; 100%/-)', 'red-wake.missile-raider', 4.4, 3.5)
+26% ('ch4 Shade RAIL+PL+MSL sink+PD+armour', '0.8s (-0%; 100%/-) [holds 0.8s (-0%; 100%/-)]', 'red-wake.missile-raider', 4.4, 3.5)
+25% ('ch3 Jackal AC+ION', '3.0s (-1%; 67%/50%)', 'scavenger.gnat', 3.0, 2.4)
```

## tools/balance/styles.ts (24 seeds; speed against A in brackets; the owner's rule is 110% at most)

Two changes were needed and made (src/domain/volley.ts, src/domain/combat.ts):

1. **No main gun, old defaults.** With the main empty, every edge gun had turned Auto, so a pilot with nothing on the
   main had no gun of their own: E could not charge (51 s for a gnat), A on the Jackal AC+ION took 22 s for a gnat
   (2.4 s before) because Auto guns never finish a disabled prize. A ship with no gun on a main mount now keeps the
   earlier defaults (edge guns Manual). As written is then identical to before except the E changes below.
2. **E tuned for main first.** Main first put E band at 113% (Breaker, Jackal AC+ION) and E tap at 120% (patrol corvette,
   Needle: A overheated 24 times, the taps fired cool). A light shot now heats its guns as the steady fire it is worth
   would, and a full volley is worth the time held at 104% (was 110%).

| Run | Most against A: B | F | E band | E tap | E early | Not won |
|---|---|---|---|---|---|---|
| Before | 100% | 100% | 109% | 109% | 105% | none |
| After, as written, before the fixes | 100% | 192% (Jackal gnat, A broken) | 105% | 105% | 105% | Breaker in E on both fits |
| After, main first, before the fixes | 100% | 100% | 113% | 120% | 104% | none |
| **After, as written (final)** | 100% | 100% | 109% | 105% | 105% | none |
| **After, main first (final)** | 100% | 100% | 108% | 104% | 104% | none |

E band on old fits is slower than before by the volley change (Breaker on the Jackal AC+ION 275.0 s to 310.6 s, 91% to
81% of A; on the Kestrel it is within 0.1 s).

### Before

| Fight | Loadout | A | B | F | E band | E tap | E early |
|---|---|---|---|---|---|---|---|
| scavenger.gnat duel | ch1 Kestrel AC | 3.1 s (100%) | 3.1 s (100%) | 3.1 s (99%) | 3.1 s (99%) | 3.2 s (98%) | 4.1 s (76%) |
| red-wake.skirmisher duel | ch1 Kestrel AC | 11.0 s (100%) | 11.0 s (100%) | 11.0 s (100%) | 12.0 s (91%) | 14.0 s (78%) | 16.5 s (67%) |
| red-wake.runner duel | ch1 Kestrel AC | 12.1 s (100%) | 12.1 s (100%) | 12.1 s (100%) | 13.1 s (92%) | 29.1 s (42%) | 44.3 s (27%) |
| red-wake.missile-raider duel | ch1 Kestrel AC | 13.1 s (100%) | 13.1 s (100%) | 30.8 s (43%) | 14.1 s (93%) | 17.4 s (75%) | 20.7 s (63%) |
| helix.patrol-corvette duel | ch1 Kestrel AC | 26.7 s (100%) | 26.7 s (100%) | 47.3 s (57%) | 26.6 s (101%) | 25.5 s (105%) | 25.5 s (105%) |
| helix.shield-frigate duel | ch1 Kestrel AC | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) |
| scavenger.gnat duel | ch2 Needle AC+PL | 1.7 s (100%) | 1.7 s (100%) | 2.2 s (79%) | 1.6 s (109%) | 2.2 s (79%) | 2.1 s (83%) |
| red-wake.skirmisher duel | ch2 Needle AC+PL | 5.9 s (100%) | 5.9 s (100%) | 8.9 s (67%) | 7.5 s (79%), 6 lockouts | 7.3 s (81%) | 8.4 s (71%) |
| red-wake.runner duel | ch2 Needle AC+PL | 5.8 s (100%) | 5.8 s (100%) | 10.0 s (58%) | 8.5 s (69%), 10 lockouts | 7.8 s (74%) | 9.2 s (63%), 1 lockouts |
| red-wake.missile-raider duel | ch2 Needle AC+PL | 6.8 s (100%) | 6.8 s (100%) | 10.2 s (67%) | 10.4 s (65%), 17 lockouts | 8.6 s (79%) | 13.2 s (51%), 18 lockouts |
| helix.patrol-corvette duel | ch2 Needle AC+PL | 19.8 s (100%), 36 lockouts | 19.8 s (100%), 36 lockouts | 28.7 s (69%) | 29.2 s (68%), 89 lockouts | 18.3 s (109%) | 27.7 s (72%), 72 lockouts |
| helix.shield-frigate duel | ch2 Needle AC+PL | 31.8 s (100%), 70 lockouts | 31.8 s (100%), 70 lockouts | 31.7 s (100%) | 31.8 s (100%), 95 lockouts | 31.8 s (100%) | 31.8 s (100%), 72 lockouts |
| scavenger.gnat duel | ch3 Jackal AC+ION | 2.4 s (100%) | 2.4 s (100%) | 2.6 s (91%) | 3.1 s (76%) | 3.2 s (73%) | 2.9 s (80%) |
| red-wake.skirmisher duel | ch3 Jackal AC+ION | 8.7 s (100%) | 8.7 s (100%) | 8.7 s (100%) | 9.3 s (94%) | 10.6 s (82%) | 12.7 s (69%) |
| red-wake.runner duel | ch3 Jackal AC+ION | 8.4 s (100%) | 8.4 s (100%) | 8.8 s (95%) | 10.3 s (81%) | 11.4 s (73%) | 13.1 s (64%) |
| red-wake.missile-raider duel | ch3 Jackal AC+ION | 10.3 s (100%) | 10.3 s (100%) | 58.8 s (18%) | 11.1 s (93%) | 13.0 s (79%) | 15.7 s (66%) |
| helix.patrol-corvette duel | ch3 Jackal AC+ION | 18.5 s (100%) | 18.5 s (100%) | 25.0 s (74%) | 21.1 s (88%) | 24.2 s (77%) | 32.0 s (58%) |
| helix.shield-frigate duel | ch3 Jackal AC+ION | 37.5 s (100%) | 37.5 s (100%) | 58.6 s (64%) | 42.2 s (89%) | 49.6 s (76%) | 65.9 s (57%) |
| red-wake.breaker boss | ch3 Jackal AC+ION | 250.7 s (100%) | 250.7 s (100%) | 601.7 s (42%) | 275.0 s (91%), 135 lockouts | 313.6 s (80%) | 338.9 s (74%) |
| red-wake.breaker boss | ch3 Jackal AC+PL | 151.1 s (100%) | 151.1 s (100%) | 262.9 s (57%) | 172.5 s (88%), 146 lockouts | 173.6 s (87%) | 187.3 s (81%) |

| Most, against A | | 100% | 100% | 100% | 109% | 109% | 105% |
| Not won | | none | none | none | none | none | none |

Mean of 24 seeds; lockouts summed over them. Speed in brackets: A's time over the style's (over 110% would break the owner's 10% rule). Let-go beat 6 ticks; band 27-39 ticks.

### After, as written (final)

| Fight | Loadout | A | B | F | E band | E tap | E early |
|---|---|---|---|---|---|---|---|
| scavenger.gnat duel | ch1 Kestrel AC | 3.1 s (100%) | 3.1 s (100%) | 3.1 s (99%) | 3.1 s (99%) | 3.2 s (98%) | 4.1 s (76%) |
| red-wake.skirmisher duel | ch1 Kestrel AC | 11.0 s (100%) | 11.0 s (100%) | 11.0 s (100%) | 12.1 s (91%) | 14.0 s (78%) | 16.5 s (67%) |
| red-wake.runner duel | ch1 Kestrel AC | 12.1 s (100%) | 12.1 s (100%) | 12.1 s (100%) | 15.5 s (78%) | 29.1 s (42%) | 44.3 s (27%) |
| red-wake.missile-raider duel | ch1 Kestrel AC | 13.1 s (100%) | 13.1 s (100%) | 30.8 s (43%) | 15.8 s (83%) | 17.4 s (75%) | 20.7 s (63%) |
| helix.patrol-corvette duel | ch1 Kestrel AC | 26.7 s (100%) | 26.7 s (100%) | 47.3 s (57%) | 25.5 s (105%) | 25.5 s (105%) | 25.5 s (105%) |
| helix.shield-frigate duel | ch1 Kestrel AC | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) |
| scavenger.gnat duel | ch2 Needle AC+PL | 1.7 s (100%) | 1.7 s (100%) | 2.2 s (79%) | 1.6 s (109%) | 2.2 s (79%) | 2.1 s (83%) |
| red-wake.skirmisher duel | ch2 Needle AC+PL | 5.9 s (100%) | 5.9 s (100%) | 8.9 s (67%) | 8.0 s (74%), 7 lockouts | 7.3 s (81%) | 8.4 s (71%) |
| red-wake.runner duel | ch2 Needle AC+PL | 5.8 s (100%) | 5.8 s (100%) | 10.0 s (58%) | 8.7 s (67%), 10 lockouts | 7.8 s (74%) | 9.2 s (63%), 1 lockouts |
| red-wake.missile-raider duel | ch2 Needle AC+PL | 6.8 s (100%) | 6.8 s (100%) | 10.2 s (67%) | 12.2 s (56%), 24 lockouts | 8.6 s (79%) | 13.2 s (51%), 18 lockouts |
| helix.patrol-corvette duel | ch2 Needle AC+PL | 19.8 s (100%), 36 lockouts | 19.8 s (100%), 36 lockouts | 28.7 s (69%) | 28.8 s (69%), 85 lockouts | 19.9 s (100%), 12 lockouts | 27.7 s (72%), 72 lockouts |
| helix.shield-frigate duel | ch2 Needle AC+PL | 31.8 s (100%), 70 lockouts | 31.8 s (100%), 70 lockouts | 31.7 s (100%) | 31.8 s (100%), 95 lockouts | 31.8 s (100%), 24 lockouts | 31.8 s (100%), 72 lockouts |
| scavenger.gnat duel | ch3 Jackal AC+ION | 2.4 s (100%) | 2.4 s (100%) | 2.6 s (91%) | 3.1 s (76%) | 3.2 s (73%) | 2.9 s (80%) |
| red-wake.skirmisher duel | ch3 Jackal AC+ION | 8.7 s (100%) | 8.7 s (100%) | 8.7 s (100%) | 10.1 s (87%) | 10.6 s (82%) | 12.7 s (69%) |
| red-wake.runner duel | ch3 Jackal AC+ION | 8.4 s (100%) | 8.4 s (100%) | 8.8 s (95%) | 10.4 s (80%) | 11.4 s (73%) | 13.1 s (64%) |
| red-wake.missile-raider duel | ch3 Jackal AC+ION | 10.3 s (100%) | 10.3 s (100%) | 58.8 s (18%) | 12.1 s (85%) | 13.0 s (79%) | 15.7 s (66%) |
| helix.patrol-corvette duel | ch3 Jackal AC+ION | 18.5 s (100%) | 18.5 s (100%) | 25.0 s (74%) | 21.9 s (85%) | 24.2 s (77%) | 32.1 s (58%) |
| helix.shield-frigate duel | ch3 Jackal AC+ION | 37.5 s (100%) | 37.5 s (100%) | 58.6 s (64%) | 46.1 s (81%), 4 lockouts | 49.6 s (76%) | 65.9 s (57%) |
| red-wake.breaker boss | ch3 Jackal AC+ION | 250.7 s (100%) | 250.7 s (100%) | 601.7 s (42%) | 310.6 s (81%), 169 lockouts | 313.7 s (80%) | 340.2 s (74%) |
| red-wake.breaker boss | ch3 Jackal AC+PL | 151.1 s (100%) | 151.1 s (100%) | 262.9 s (57%) | 184.3 s (82%), 168 lockouts | 173.6 s (87%) | 188.3 s (80%) |

| Most, against A | | 100% | 100% | 100% | 109% | 105% | 105% |
| Not won | | none | none | none | none | none | none |

Mean of 24 seeds; lockouts summed over them. Speed in brackets: A's time over the style's (over 110% would break the owner's 10% rule). Let-go beat 6 ticks; band 27-39 ticks.

### After, main first (final)

| Fight | Loadout | A | B | F | E band | E tap | E early |
|---|---|---|---|---|---|---|---|
| scavenger.gnat duel | ch1 Kestrel AC | 3.0 s (100%) | 3.0 s (100%) | 3.0 s (100%) | 3.4 s (88%) | 2.9 s (102%) | 4.0 s (73%) |
| red-wake.skirmisher duel | ch1 Kestrel AC | 10.9 s (100%) | 10.9 s (100%) | 10.9 s (100%) | 12.1 s (89%) | 14.1 s (77%) | 16.4 s (66%) |
| red-wake.runner duel | ch1 Kestrel AC | 12.0 s (100%) | 12.0 s (100%) | 26.0 s (46%) | 16.8 s (72%) | 27.0 s (44%) | 49.3 s (24%) |
| red-wake.missile-raider duel | ch1 Kestrel AC | 13.1 s (100%) | 13.1 s (100%) | 18.0 s (73%) | 16.0 s (82%) | 17.5 s (75%) | 20.9 s (63%) |
| helix.patrol-corvette duel | ch1 Kestrel AC | 26.6 s (100%) | 26.6 s (100%) | 67.2 s (40%) | 25.5 s (104%) | 25.5 s (104%) | 25.5 s (104%) |
| helix.shield-frigate duel | ch1 Kestrel AC | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) | 30.8 s (100%) |
| scavenger.gnat duel | ch2 Needle AC+PL | 1.6 s (100%) | 1.6 s (100%) | 1.7 s (96%) | 2.3 s (69%) | 2.2 s (71%) | 1.9 s (85%) |
| red-wake.skirmisher duel | ch2 Needle AC+PL | 5.5 s (100%) | 5.5 s (100%) | 8.9 s (63%) | 6.4 s (87%) | 6.7 s (82%) | 6.4 s (86%) |
| red-wake.runner duel | ch2 Needle AC+PL | 5.9 s (100%) | 5.9 s (100%) | 7.8 s (75%) | 6.7 s (88%) | 7.1 s (83%) | 6.8 s (86%) |
| red-wake.missile-raider duel | ch2 Needle AC+PL | 6.6 s (100%) | 6.6 s (100%) | 11.4 s (58%) | 7.6 s (86%) | 8.0 s (83%) | 8.1 s (81%) |
| helix.patrol-corvette duel | ch2 Needle AC+PL | 18.3 s (100%), 24 lockouts | 18.3 s (100%), 24 lockouts | 18.8 s (98%) | 23.3 s (79%), 48 lockouts | 23.3 s (79%), 25 lockouts | 24.3 s (75%), 48 lockouts |
| helix.shield-frigate duel | ch2 Needle AC+PL | 31.8 s (100%), 68 lockouts | 31.8 s (100%), 68 lockouts | 31.7 s (100%), 23 lockouts | 31.8 s (100%), 72 lockouts | 31.8 s (100%), 68 lockouts | 31.8 s (100%), 72 lockouts |
| scavenger.gnat duel | ch3 Jackal AC+ION | 2.2 s (100%) | 2.2 s (100%) | 2.3 s (93%) | 3.2 s (66%) | 2.9 s (73%) | 2.8 s (76%) |
| red-wake.skirmisher duel | ch3 Jackal AC+ION | 8.5 s (100%) | 8.5 s (100%) | 9.7 s (87%) | 9.9 s (86%) | 10.6 s (80%) | 12.4 s (68%) |
| red-wake.runner duel | ch3 Jackal AC+ION | 8.6 s (100%) | 8.6 s (100%) | 10.0 s (86%) | 10.1 s (85%) | 10.5 s (82%) | 12.2 s (71%) |
| red-wake.missile-raider duel | ch3 Jackal AC+ION | 10.2 s (100%) | 10.2 s (100%) | 35.4 s (29%) | 12.2 s (84%) | 12.8 s (80%) | 14.6 s (70%) |
| helix.patrol-corvette duel | ch3 Jackal AC+ION | 18.7 s (100%) | 18.7 s (100%) | 44.3 s (42%) | 21.5 s (87%) | 23.2 s (81%) | 26.5 s (71%) |
| helix.shield-frigate duel | ch3 Jackal AC+ION | 37.8 s (100%) | 37.8 s (100%) | 42.8 s (88%) | 43.4 s (87%) | 47.5 s (80%) | 53.9 s (70%) |
| red-wake.breaker boss | ch3 Jackal AC+ION | 227.4 s (100%) | 227.4 s (100%) | 464.1 s (49%) | 211.2 s (108%) | 249.1 s (91%) | 317.1 s (72%) |
| red-wake.breaker boss | ch3 Jackal AC+PL | 141.8 s (100%) | 141.8 s (100%) | 180.3 s (79%) | 150.5 s (94%), 24 lockouts | 146.0 s (97%) | 159.6 s (89%) |

| Most, against A | | 100% | 100% | 100% | 108% | 104% | 104% |
| Not won | | none | none | none | none | none | none |

Mean of 24 seeds; lockouts summed over them. Speed in brackets: A's time over the style's (over 110% would break the owner's 10% rule). Let-go beat 6 ticks; band 27-39 ticks.
