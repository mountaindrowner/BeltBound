# M6-VOICE-PIP-01: PIP voiced everywhere

Status: **built, candidate audio. Nobody has listened.** Merged into `claude/optimistic-newton-c2ems9` (merge cc1f8ca of branch commit f917850). The lead wrote this report from the build agent's hand-off. The full write-up is in STATUS, DECISIONS ("2026-12-05 — PIP voiced everywhere") and `listening-list.md`.

## Input
After seeing PIP's header strip, the owner said: "Especially if we include voice for those lines. Basically anything he says, it would be good."

## What changed
- **Clips:** 207 new clips in PIP's cast voice (option B "talkbox robot", intercom preset), rendered locally with the existing Kokoro pipeline and the M6-TEXT-05b pause rules. They total 888.7 s and add 5.2 MiB of mono 48 kbps MP3.
  - Tutorial steps: 17
  - Lessons and their "Why?": 60
  - Combat barks: 113, with one clip per hull reading from 1 to 30% and per countdown second from 1 to 6
  - News: 11
  - Story end and boot: 6
- **Lines with values:**
  - The game picks a clip by the words on screen, so no content file changed.
  - A credit amount, cargo list or pilot name is shown but not said. Four lines work this way.
- **Playback** (`src/application/pip-voice.ts`):
  - Clips play on the voice channel, so Voice volume and the Voices setting apply.
  - PIP speaks one line at a time.
  - He never talks over a conversation or a boss telegraph.
  - A new or dismissed card stops its clip, after a 300 ms grace.
  - "Why?" plays its detail clip and "Less" stops it.
  - A card plays at most once a minute and waits for the first touch.
  - `src/ui/coach.ts` gained only a read-only getter.
- **Unchanged:** no words, saves or game state.

## Verification
- **Byte check:** 1,024 of 1,025 existing voice files are byte-identical. `clean/index.json` gained 207 entries and changed none (`changed-clips.txt`).
- **Speech recognition (Whisper, `asr.json`):** median WER 14.3%. Cards 6.7–7.7%, news 5.6%, boot 5.5%, barks 20%. The worst lines are hull-low barks, where "Hull" is heard as "whole" (up to 71%).
- **Unit tests:** `tests/unit/pip-voice.test.ts`, 17 tests.
- **Headless check:** `node tools/qa/pip-voice-check.ts` (production build, 1280×720). Rerun by the lead on the merged branch, which also includes M6-UI-MOBILE-02. All rows ok:
  - no voice before the first touch;
  - the Market card plays `pipcard.step-sell` after 76 ms;
  - "Why?" plays its detail clip and "Less" stops it;
  - the next card plays `pipcard.step-fit`;
  - no console errors.
- **Lead, merged branch:** `npm run art:compile`, `npm run check` (96 files, 1,271 tests) and `npm run build` all exit 0.

## Not voiced
- The player's own boot words.
- Toasts that aren't PIP's.
- "That was the basics. The rest is in the JOURNAL lessons." (speaker unclear).

## Not verified
- Nobody has listened, and nothing was tested on a device.
- Barks, news, boot, the conversation and telegraph rules, and the chip on a phone are covered by unit tests only.
- `qa:capture` was not run.

## Open for the owner
1. Listen to the ten picks in `listening-list.md`.
2. Should "hull" get a clearer pronunciation? That would re-render his dialogue too.
3. Is it fine that values are shown but not said?
4. Two outcome lines lose their middle sentence. Keep them or reword them?
5. Should PIP speak when his card is folded to the chip?
6. Should news be spoken in full?
7. Is "That was the basics…" PIP's line?
8. Is 5.2 MB of extra download acceptable?
