# Voice distinctness (M5-VOICE-03)

Written by `node tools/voice/distinct.ts` from the character audition clips in `audio/voice/auditions/` (two real dialogue clips per named speaker, one for the translator). Per speaker: median pitch (f0, YIN tracker from `tools/voice/motion.ts`, 65-450 Hz), pitch range (10th to 90th percentile, semitones) and spectral centroid (energy-weighted, Hz), measured on the finished clips (after the translator chain or radio colour). Every pair of the same people is compared (all humans with each other); a pair is **too close** when the median pitch is within 1 semitone, the centroid within 8% and the range within 2 semitones, all at once.

A machine stand-in for a listener, not a replacement: the owner's ear decides (review statuses in `audio/voice/cast.json`).

## Measurements

| Speaker | People | Median f0 (Hz) | Range (st) | Centroid (Hz) | Voiced s |
|---|---|---|---|---|---|
| Nim | eidu | 202.8 | 19.9 | 1541 | 4.7 |
| Tave | eidu | 208.2 | 21.9 | 1666 | 5.1 |
| Captain Kade | human | 104.1 | 27.7 | 1453 | 5.0 |
| Director Sable Rook | human | 164.5 | 15.4 | 1731 | 4.2 |
| Dory Kask | human | 162.6 | 12.9 | 1446 | 8.3 |
| Dr. Lian Quill | human | 219.8 | 13.5 | 1570 | 4.0 |
| Inspector Ilse Varga | human | 174.5 | 16.6 | 1580 | 2.1 |
| Ivo Serrat | human | 131.1 | 27.3 | 1503 | 1.0 |
| Mara Venn | human | 180.9 | 6.6 | 1410 | 2.2 |
| Oriel Banda | human | 172.0 | 18.8 | 1547 | 1.7 |
| Pell Achterberg | human | 123.0 | 23.1 | 1581 | 5.2 |
| Brrk-of-Seven | klykk | 167.4 | 22.6 | 1679 | 7.5 |
| Tikk-of-Two | klykk | 145.4 | 25.2 | 1954 | 4.7 |
| Zekk-of-Nine | klykk | 182.4 | 19.0 | 1983 | 5.1 |
| Rill | nimbri | 206.5 | 15.7 | 2133 | 4.5 |
| Sorrel Vane | nimbri | 231.2 | 14.5 | 1983 | 5.2 |
| Auntie Ool | ool | 165.4 | 22.1 | 1285 | 4.3 |
| Ink-in-a-Cup | pelagi | 209.4 | 17.2 | 1454 | 4.7 |
| PIP | pip | 216.8 | 0.9 | 1838 | 5.1 |
| Prism-Under-Rain | quor | 176.9 | 23.9 | 2181 | 5.5 |
| Tuesday | thrum | 139.8 | 32.2 | 1882 | 3.3 |
| Translator | translator | 143.8 | 2.8 | 2173 | 2.5 |
| Vess Nine | varkuun | 112.6 | 28.5 | 1760 | 3.2 |

## Same-people pairs

| People | Pair | Δ median f0 (st) | Δ centroid | Δ range (st) | Verdict |
|---|---|---|---|---|---|
| eidu | Nim / Tave | 0.46 | 7.5% | 2.04 | distinct |
| human | Captain Kade / Director Sable Rook | 7.93 | 16.1% | 12.37 | distinct |
| human | Captain Kade / Dory Kask | 7.72 | 0.4% | 14.82 | distinct |
| human | Captain Kade / Dr. Lian Quill | 12.94 | 7.5% | 14.21 | distinct |
| human | Captain Kade / Inspector Ilse Varga | 8.95 | 8.1% | 11.12 | distinct |
| human | Captain Kade / Ivo Serrat | 3.99 | 3.4% | 0.38 | distinct |
| human | Captain Kade / Mara Venn | 9.57 | 3.0% | 21.09 | distinct |
| human | Captain Kade / Oriel Banda | 8.70 | 6.1% | 8.91 | distinct |
| human | Captain Kade / Pell Achterberg | 2.89 | 8.1% | 4.66 | distinct |
| human | Director Sable Rook / Dory Kask | 0.20 | 19.7% | 2.45 | distinct |
| human | Director Sable Rook / Dr. Lian Quill | 5.01 | 10.3% | 1.84 | distinct |
| human | Director Sable Rook / Inspector Ilse Varga | 1.02 | 9.5% | 1.24 | distinct |
| human | Director Sable Rook / Ivo Serrat | 3.93 | 15.2% | 11.99 | distinct |
| human | Director Sable Rook / Mara Venn | 1.64 | 22.8% | 8.72 | distinct |
| human | Director Sable Rook / Oriel Banda | 0.77 | 11.9% | 3.45 | distinct |
| human | Director Sable Rook / Pell Achterberg | 5.03 | 9.5% | 7.70 | distinct |
| human | Dory Kask / Dr. Lian Quill | 5.22 | 7.9% | 0.61 | distinct |
| human | Dory Kask / Inspector Ilse Varga | 1.23 | 8.5% | 3.69 | distinct |
| human | Dory Kask / Ivo Serrat | 3.73 | 3.8% | 14.44 | distinct |
| human | Dory Kask / Mara Venn | 1.85 | 2.6% | 6.27 | distinct |
| human | Dory Kask / Oriel Banda | 0.97 | 6.5% | 5.90 | distinct |
| human | Dory Kask / Pell Achterberg | 4.83 | 8.5% | 10.15 | distinct |
| human | Dr. Lian Quill / Inspector Ilse Varga | 3.99 | 0.7% | 3.09 | distinct |
| human | Dr. Lian Quill / Ivo Serrat | 8.95 | 4.4% | 13.83 | distinct |
| human | Dr. Lian Quill / Mara Venn | 3.37 | 11.3% | 6.87 | distinct |
| human | Dr. Lian Quill / Oriel Banda | 4.24 | 1.4% | 5.30 | distinct |
| human | Dr. Lian Quill / Pell Achterberg | 10.05 | 0.7% | 9.55 | distinct |
| human | Inspector Ilse Varga / Ivo Serrat | 4.96 | 5.1% | 10.74 | distinct |
| human | Inspector Ilse Varga / Mara Venn | 0.62 | 12.1% | 9.96 | distinct |
| human | Inspector Ilse Varga / Oriel Banda | 0.25 | 2.1% | 2.21 | distinct |
| human | Inspector Ilse Varga / Pell Achterberg | 6.06 | 0.0% | 6.46 | distinct |
| human | Ivo Serrat / Mara Venn | 5.58 | 6.6% | 20.70 | distinct |
| human | Ivo Serrat / Oriel Banda | 4.70 | 2.9% | 8.53 | distinct |
| human | Ivo Serrat / Pell Achterberg | 1.10 | 4.9% | 4.28 | distinct |
| human | Mara Venn / Oriel Banda | 0.87 | 8.9% | 12.17 | distinct |
| human | Mara Venn / Pell Achterberg | 6.68 | 10.8% | 16.42 | distinct |
| human | Oriel Banda / Pell Achterberg | 5.80 | 2.1% | 4.25 | distinct |
| klykk | Brrk-of-Seven / Tikk-of-Two | 2.44 | 14.0% | 2.58 | distinct |
| klykk | Brrk-of-Seven / Zekk-of-Nine | 1.49 | 15.3% | 3.60 | distinct |
| klykk | Tikk-of-Two / Zekk-of-Nine | 3.93 | 1.5% | 6.18 | distinct |
| nimbri | Rill / Sorrel Vane | 1.96 | 7.6% | 1.19 | distinct |

**41 pairs compared, 0 flagged too close.**
