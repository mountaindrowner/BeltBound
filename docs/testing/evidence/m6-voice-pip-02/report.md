# M6-VOICE-PIP-02: the owner's voice answers; "hull" not fixed

Status: **partly done; candidate audio.** Merged into `claude/optimistic-newton-c2ems9` (branch commit 1fcf2db). The lead wrote this report from the build agent's hand-off; details are in STATUS and DECISIONS.

## The owner's answers, applied
- PIP's voice is accepted. `cast.json` and `profiles.json` mark it approved; each clip stays candidate.
- Values shown on screen but not spoken: accepted.
- The two outcome lines missing their middle sentence: rewording deferred ("later").
- PIP speaks when his card is folded into the chip. This already worked; it now has a unit test.
- "That was the basics. The rest is in the JOURNAL lessons." is now PIP's line, voiced as `pipnews.tutorial-replay-done` (3.9 s, WER 0%). The words are unchanged.
- The extra ~5 MB of voice is accepted. This ticket adds 23 KB.

## "Hull": not fixed
- **Mechanism:** a per-speaker `pronounce` table (`cast.json`, `speakerPronounce` in `tools/voice/cast.ts`), applied only to that speaker's own words.
- **Trials:** 35 pronunciations, rendered through the unchanged pipeline and scored by Whisper.
  - None made a line-opening "Hull" heard as "hull". It came back as Whole, Hole, Hold, Hall, Hell or Hello.
  - PIP's raw voice without effects fails the same way.
  - Best on all 108 PIP clips with the word: a small pause, heard as "hull" 8 of 109 times against 6 of 109 now (mean WER 21.8% against 24.3%).
  - The 90 hull-low barks scored 0 in every version.
- **Applied:** no fix; 0 clips re-rendered.
- **Listening trios** (current / small pause / long vowel) for five clips are in `listening/`.
- **Other speakers:** 44 clips say "hull" and are untouched. Whisper hears it in 21 of their 47 uses.

## Verification
- **Voice files:** 1,229 of 1,233 under `audio/voice/` are byte-identical. `index.json` gained one PIP entry.
- **Lead, merged branch:**
  - `npm run build`: exit 0.
  - `npm run check`: one failure, a 30 s timeout in `tests/integration/chapter5.test.ts` ("the wager lost …", 32.1 s). Two other build agents were running at the same time (load average about 6.5; the full run took 209 s against the usual 108 s). Run alone, that file passes 18 of 18 in 63 s. Recorded as a load timeout, not a code failure; the test was not changed.
- **Agent:** `npm run check` (1,273 tests) exit 0 and `pip-voice-check` all ok.

## Not verified
- Nobody has listened.
- The chip voice and the replay clip are covered by unit tests only.
- Nothing was tested on a device.

## Open for the owner
1. "Hull": pick a version by ear, reword the three hull-low barks so "hull" isn't the first word, or mix more plain voice under PIP's buzz.
2. Should other speakers' "hull" clips change?
3. Should news be spoken in full while the toast shows the short form?
