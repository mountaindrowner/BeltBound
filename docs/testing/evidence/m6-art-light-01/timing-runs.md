# Separate-page timing runs (M6-ART-LIGHT-01)

Base build (fed86d1) and this branch, alternating, each a fresh page flying the same slow figure (D, W, A, S, 0.7 s each). ms: frame interval p50 / p95 / p99 / max; scene update and draw mean / p95 / p99 / max. The load average at the time is in the last column: the machine was shared, which is why the in-page A/B in the README is the comparison to read.

| Scene | Build | View | Frames | Frame interval | Scene update | Draw (CPU) | Load |
|---|---|---|---|---|---|---|---|
| Tail Field (1,020 rocks) | base | phone | 234 | 23.33 / 35.00 / 38.33 / 38.34 | 1.54 / 3.20 / 3.70 / 5.00 | 0.80 / 1.30 / 3.60 / 7.80 | 4.86 |
| Tail Field (1,020 rocks) | base | pc | 213 | 28.33 / 33.34 / 38.33 / 39.99 | 1.58 / 3.30 / 4.70 / 5.10 | 0.87 / 1.70 / 4.30 / 7.10 | 5.42 |
| Shale Belt cluster (752 rocks) | base | phone | 281 | 21.66 / 34.99 / 38.32 / 38.34 | 1.28 / 2.50 / 4.70 / 5.40 | 0.69 / 0.90 / 8.00 / 13.60 | 6.15 |
| Shale Belt cluster (752 rocks) | base | pc | 362 | 16.67 / 16.68 / 18.34 / 18.34 | 0.91 / 1.60 / 2.90 / 4.80 | 0.46 / 0.70 / 1.70 / 4.00 | 5.76 |
| Tail Field (1,020 rocks) | this branch | phone | 260 | 23.33 / 31.67 / 36.66 / 38.34 | 1.39 / 2.80 / 3.60 / 5.40 | 1.04 / 1.80 / 2.90 / 8.30 | 5.23 |
| Tail Field (1,020 rocks) | this branch | pc | 167 | 36.66 / 51.66 / 53.33 / 53.34 | 1.73 / 4.60 / 7.80 / 8.40 | 1.30 / 3.70 / 7.00 / 11.60 | 5.74 |
| Shale Belt cluster (752 rocks) | this branch | phone | 236 | 25.01 / 31.67 / 33.33 / 35.00 | 1.68 / 3.40 / 5.90 / 11.80 | 0.98 / 2.30 / 4.20 / 4.90 | 6.42 |
| Shale Belt cluster (752 rocks) | this branch | pc | 254 | 23.34 / 30.00 / 36.66 / 38.34 | 1.65 / 4.10 / 6.20 / 10.00 | 1.06 / 2.50 / 4.70 / 8.90 | 7.27 |
| Tail Field (1,020 rocks) | base | phone | 171 | 33.33 / 48.33 / 51.67 / 53.33 | 1.60 / 3.30 / 5.70 / 11.10 | 0.83 / 1.90 / 5.80 / 6.80 | 7.37 |
| Tail Field (1,020 rocks) | base | pc | 132 | 46.66 / 64.99 / 71.66 / 75.00 | 1.83 / 4.50 / 6.00 / 6.20 | 0.92 / 1.90 / 6.80 / 7.10 | 7.87 |
| Shale Belt cluster (752 rocks) | base | phone | 175 | 35.00 / 53.34 / 61.67 / 61.67 | 1.34 / 2.80 / 4.60 / 6.90 | 0.67 / 1.60 / 5.90 / 6.10 | 9.07 |
| Shale Belt cluster (752 rocks) | base | pc | 178 | 35.00 / 51.66 / 60.00 / 61.66 | 1.48 / 4.00 / 6.40 / 7.50 | 0.73 / 1.60 / 4.40 / 15.20 | 10.02 |
| Tail Field (1,020 rocks) | this branch | phone | 101 | 26.67 / 66.66 / 68.33 / 78.33 | 2.17 / 5.30 / 6.80 / 7.10 | 1.45 / 4.10 / 5.70 / 9.20 | 10.63 |
| Tail Field (1,020 rocks) | this branch | pc | 124 | 46.67 / 55.00 / 58.33 / 58.33 | 2.03 / 5.00 / 7.40 / 9.80 | 1.51 / 3.90 / 6.40 / 6.80 | 11.85 |
| Shale Belt cluster (752 rocks) | this branch | phone | 158 | 36.67 / 46.67 / 56.67 / 56.67 | 1.43 / 3.20 / 3.80 / 4.60 | 1.06 / 2.30 / 5.10 / 6.40 | 12.47 |
| Shale Belt cluster (752 rocks) | this branch | pc | 160 | 36.67 / 46.67 / 48.34 / 50.00 | 1.49 / 2.80 / 5.90 / 11.40 | 1.12 / 2.80 / 5.20 / 5.80 | 12.31 |
