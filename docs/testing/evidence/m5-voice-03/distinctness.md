# Voice distinctness (M5-VOICE-03)

Written by `node tools/voice/distinct.ts` from the character audition clips in `audio/voice/auditions/` (two real dialogue clips per named speaker, one for the translator). Per speaker: median pitch (f0, YIN tracker from `tools/voice/motion.ts`, 65-450 Hz), pitch range (10th to 90th percentile, semitones) and spectral centroid (energy-weighted, Hz), measured on the finished clips (after the translator chain or radio colour). Every pair of the same people is compared (all humans with each other); a pair is **too close** when the median pitch is within 1 semitone, the centroid within 8% and the range within 2 semitones, all at once.

A machine stand-in for a listener, not a replacement: the owner's ear decides (review statuses in `audio/voice/cast.json`).

## Measurements

| Speaker | People | Median f0 (Hz) | Range (st) | Centroid (Hz) | Voiced s |
|---|---|---|---|---|---|
| Nim | eidu | 217.2 | 20.5 | 1574 | 4.7 |
| Tave | eidu | 234.0 | 23.7 | 1639 | 5.5 |
| Captain Kade | human | 96.3 | 14.9 | 1393 | 6.9 |
| Director Sable Rook | human | 163.2 | 6.0 | 1489 | 6.5 |
| Dory Kask | human | 163.5 | 10.9 | 1325 | 10.3 |
| Dr. Lian Quill | human | 209.0 | 6.9 | 1266 | 5.2 |
| Inspector Ilse Varga | human | 166.2 | 7.3 | 1690 | 2.9 |
| Ivo Serrat | human | 124.1 | 27.6 | 1398 | 2.7 |
| Mara Venn | human | 181.1 | 7.5 | 1484 | 2.9 |
| Oriel Banda | human | 159.7 | 15.6 | 1764 | 3.0 |
| Pell Achterberg | human | 115.1 | 10.7 | 1463 | 7.2 |
| Brrk-of-Seven | klykk | 195.9 | 18.2 | 1877 | 7.5 |
| Tikk-of-Two | klykk | 166.7 | 22.8 | 2096 | 4.2 |
| Zekk-of-Nine | klykk | 213.7 | 15.3 | 1964 | 5.7 |
| Rill | nimbri | 223.2 | 6.5 | 1989 | 4.0 |
| Sorrel Vane | nimbri | 263.9 | 8.6 | 1944 | 5.8 |
| Auntie Ool | ool | 168.5 | 20.0 | 2207 | 3.3 |
| Ink-in-a-Cup | pelagi | 202.5 | 17.0 | 1703 | 4.4 |
| PIP | pip | 120.5 | 6.0 | 1580 | 3.6 |
| Prism-Under-Rain | quor | 246.4 | 21.1 | 2092 | 8.3 |
| Tuesday | thrum | 141.8 | 32.1 | 1854 | 2.8 |
| Translator | translator | 185.8 | 8.1 | 2135 | 2.9 |
| Vess Nine | varkuun | 138.3 | 23.9 | 1963 | 3.8 |

## Same-people pairs

| People | Pair | Δ median f0 (st) | Δ centroid | Δ range (st) | Verdict |
|---|---|---|---|---|---|
| eidu | Nim / Tave | 1.30 | 4.0% | 3.22 | distinct |
| human | Captain Kade / Director Sable Rook | 9.14 | 6.4% | 8.88 | distinct |
| human | Captain Kade / Dory Kask | 9.17 | 5.1% | 3.92 | distinct |
| human | Captain Kade / Dr. Lian Quill | 13.42 | 10.1% | 7.95 | distinct |
| human | Captain Kade / Inspector Ilse Varga | 9.45 | 17.6% | 7.54 | distinct |
| human | Captain Kade / Ivo Serrat | 4.40 | 0.4% | 12.77 | distinct |
| human | Captain Kade / Mara Venn | 10.94 | 6.1% | 7.38 | distinct |
| human | Captain Kade / Oriel Banda | 8.76 | 21.0% | 0.76 | distinct |
| human | Captain Kade / Pell Achterberg | 3.09 | 4.8% | 4.18 | distinct |
| human | Director Sable Rook / Dory Kask | 0.03 | 12.3% | 4.96 | distinct |
| human | Director Sable Rook / Dr. Lian Quill | 4.28 | 17.6% | 0.93 | distinct |
| human | Director Sable Rook / Inspector Ilse Varga | 0.31 | 11.9% | 1.34 | distinct |
| human | Director Sable Rook / Ivo Serrat | 4.74 | 6.5% | 21.65 | distinct |
| human | Director Sable Rook / Mara Venn | 1.80 | 0.3% | 1.50 | distinct |
| human | Director Sable Rook / Oriel Banda | 0.38 | 15.6% | 9.64 | distinct |
| human | Director Sable Rook / Pell Achterberg | 6.05 | 1.8% | 4.70 | distinct |
| human | Dory Kask / Dr. Lian Quill | 4.25 | 4.7% | 4.04 | distinct |
| human | Dory Kask / Inspector Ilse Varga | 0.28 | 21.6% | 3.63 | distinct |
| human | Dory Kask / Ivo Serrat | 4.77 | 5.2% | 16.69 | distinct |
| human | Dory Kask / Mara Venn | 1.76 | 10.7% | 3.46 | distinct |
| human | Dory Kask / Oriel Banda | 0.41 | 24.9% | 4.67 | distinct |
| human | Dory Kask / Pell Achterberg | 6.08 | 9.4% | 0.26 | distinct |
| human | Dr. Lian Quill / Inspector Ilse Varga | 3.97 | 25.1% | 0.41 | distinct |
| human | Dr. Lian Quill / Ivo Serrat | 9.02 | 9.5% | 20.73 | distinct |
| human | Dr. Lian Quill / Mara Venn | 2.49 | 14.7% | 0.57 | distinct |
| human | Dr. Lian Quill / Oriel Banda | 4.66 | 28.2% | 8.71 | distinct |
| human | Dr. Lian Quill / Pell Achterberg | 10.33 | 13.5% | 3.78 | distinct |
| human | Inspector Ilse Varga / Ivo Serrat | 5.05 | 20.8% | 20.32 | distinct |
| human | Inspector Ilse Varga / Mara Venn | 1.49 | 13.9% | 0.16 | distinct |
| human | Inspector Ilse Varga / Oriel Banda | 0.69 | 4.2% | 8.30 | distinct |
| human | Inspector Ilse Varga / Pell Achterberg | 6.36 | 15.5% | 3.37 | distinct |
| human | Ivo Serrat / Mara Venn | 6.53 | 5.8% | 20.15 | distinct |
| human | Ivo Serrat / Oriel Banda | 4.36 | 20.7% | 12.02 | distinct |
| human | Ivo Serrat / Pell Achterberg | 1.31 | 4.4% | 16.95 | distinct |
| human | Mara Venn / Oriel Banda | 2.18 | 15.9% | 8.14 | distinct |
| human | Mara Venn / Pell Achterberg | 7.84 | 1.4% | 3.20 | distinct |
| human | Oriel Banda / Pell Achterberg | 5.67 | 20.6% | 4.93 | distinct |
| klykk | Brrk-of-Seven / Tikk-of-Two | 2.80 | 10.4% | 4.56 | distinct |
| klykk | Brrk-of-Seven / Zekk-of-Nine | 1.51 | 4.4% | 2.89 | distinct |
| klykk | Tikk-of-Two / Zekk-of-Nine | 4.30 | 6.8% | 7.45 | distinct |
| nimbri | Rill / Sorrel Vane | 2.90 | 2.3% | 2.09 | distinct |

**41 pairs compared, 0 flagged too close.**
