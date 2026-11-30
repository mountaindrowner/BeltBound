/**
 * Translator voices (M5-VOICE-01): where a dialogue line's clip lives. The clips are built by `npm run art:compile`
 * into public/assets/audio/voice/ from audio/voice/clean/ (rendered offline by tools/voice/render.ts).
 */

/** The file (under assets/audio/) that holds a voice id's clip. */
export function voiceFile(voice: string): string {
  return `voice/${voice}.mp3`;
}
