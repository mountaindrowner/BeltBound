# `…` heard as a pause (M6-TEXT-05b)

M6-TEXT-05 measured that a `…` inside a sentence added 0-80 ms of silence in the Kokoro render, so the pauses the owner asked for (writing rule 4a) were mostly not heard. This change makes a `…` in spoken text an explicit silence. The author cannot listen: every number here comes from a measurement or a speech recogniser, and every changed clip is a candidate until the owner listens.

## Design

- **Where.** `renderSegments` and `ellipsisSplit` in `tools/voice/recipes.ts`, called by `render.ts` for every dialogue line and for the auditions. A say-segment is cut at each `…`; the pieces are synthesised as separate Kokoro jobs, trimmed of Kokoro's padding at the cut (keep 20 ms around anything within 35 dB of the piece's loudest 5 ms; -45 dB left one 930 ms pause) and joined with the pause **before** the voice chain runs. After the chain, the comms clips would get a radio key-up/squelch mid-sentence; before it, the radio static fills the pause like any pause.
- **Lengths** (`audio/voice/recipes.json`, `ellipsis`), the same for every speaker: `inside` 0.45 s between two words of one sentence; `sentence` 0.6 s where the `…` follows a sentence end or the next word starts a new sentence (a capital other than "I"). A `…` at the very start or end of a clip is left as Kokoro reads it; a leading `…` pauses only when something precedes it in the same clip.
- **Not affected:** the translator's own phrasing (M5-VOICE-07); the owner's voice options (`options.json`, `auditions/options/`, byte-identical); profile samples and `--variations` sets.
- **Prosody.** The piece before a cut keeps the `…` token (`cue: "ellipsis"`). Tested on the 28 inside cuts in each speaker's raw voice (`prosody.json`, pitch movement over the last 120 ms):

  | Ending | Median fall | Falls over 3 st |
  |---|---|---|
  | full stop (reference) | -3.15 st | 15 of 28 |
  | comma | -2.83 st | 13 |
  | none | -2.47 st | 12 |
  | `…` token | **-2.33 st** | **10** |

  The differences are within the pitch tracker's noise; the `…` token is also the text the engine read before. The piece after a cut starts as a new input, so a listener may hear the second half begin like a new sentence. This is the main thing to check by ear.

## Re-rendered

- 57 clips, exactly the `--list-stale` list (checked against an independent listing); afterwards it lists 0. 18 clips with a `…` only at a clip edge are uncut and unchanged. Three unaffected clips (translator-phrased, Klykk with clicks, PIP) re-rendered byte-identical.
- SHA-256 over `audio/voice/` (`changed-clips.txt`): 71 of 1,025 files changed, 954 identical, nothing added or removed: the 57 clips, `clean/index.json` (those 57 entries), Ool's species and five generic auditions (both Ool sample lines contain `…`), six character audition copies (four from this change; `character.rill.2` and `character.vess-nine.1` were stale copies from M6-TEXT-05) and the auditions index. `auditions/options/` identical.
- By speaker: Auntie Ool 19, Kade 7, Quill 7, Rook 6, Brrk 3 (one is the hand-written `brrk-first-contact.booting`), Mara 3, Prism 3, Varga 3, Ivo 2, Nim 2, Banda 1, Ink-in-a-Cup 1. Cuts: 28 inside, 43 sentence.

## Pauses (`pauses.json`)

Same method as M6-TEXT-05 (10 ms RMS frames, quiet = 20 dB under the 95th percentile, gaps of 50 ms or more), on its 14 clips plus 10 others. Cut times found in a raw render and carried to old and new clips by dynamic time warping; for Ool and the booting line, glitches move words, so "before" may belong to a neighbouring pause.

| Set | Cuts | Before (median) | After (median) | After, range |
|---|---|---|---|---|
| Inside a sentence (sure before) | 12 | 30 ms | 440 ms | 410-540 ms |
| After a sentence end (sure before) | 8 | 525 ms | 580 ms | 510-640 ms |

Examples: "Owners… always" 80 → 450 ms; "know… that" none → 540 ms; "won… but" none → 440 ms; ". …I signed it" 290 → 580 ms. Ool's pauses stretch to 0.9 s (her stretch glitches act on the joined audio). In the booting line the preset's chirps fill the first cut (80 ms quiet). Clips got 0.41 s longer on median; `auntie-ool-procession-watch.meet` up to 3.0 s.

## Intelligibility (`asr.json`, Whisper base.en)

| Set | Clips | Median before → after | Mean before → after | Better / same / worse |
|---|---|---|---|---|
| All changed clips | 57 | 10.0% → 11.1% | 12.8% → 13.6% | 13 / 30 / 14 |

Ool 22.5% → 25.4% mean. Largest rises: `zekk-comet-claims.ool` 8% → 32% (the opening "…Auntie Ool, for the Choir" heard as "The answer is moo for the fire"); `auntie-ool-procession-watch.gel` 21% → 42%; `prism-under-rain-vault.beacons` 3% → 17%. Largest falls: `prism-under-rain-vault.waiting` 28% → 11%; `ink-in-a-cup-nursery.after-hunt` 23% → 13%. Part of the change is the effects' glitches landing elsewhere, not the pauses.

## Listen first

1. `brrk-first-contact.booting` 2. `zekk-comet-claims.ool` 3. `auntie-ool-procession-watch.hurried` (+2.6 s) 4. `prism-under-rain-vault.beacons` 5. `kade-first-call.call.p3` (540 ms) 6. `rook-comet-patent.patent`.

## Checks

Unit tests in `tests/unit/voice.test.ts` ("a … is heard as a pause"). `npm run check` exit 0 (81 files, 1,085 tests); `npm run build` exit 0; `qa:capture` not run.

## Not verified

Nobody has listened (pause lengths, pitch restart after a cut, Ool's long pauses, the booting line). Whisper is the only intelligibility measure; the prosody probe used a simple pitch tracker; the "before" gaps for Ool and the booting line may be off; the Ool auditions were not run through Whisper.
