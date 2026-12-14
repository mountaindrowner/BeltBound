import { CANNON_FAMILIES, CANNON_VARIANTS, MAX_TAIL_MS, renderCannonBody, variantSeed, type CannonFamily } from './cannon-body.ts';
import { isWeaponVoice, renderWeaponVoice, voiceMs, WEAPON_VOICES, type WeaponVoice } from './weapon-voice.ts';

/**
 * A cue's rendered voice (content/audio.json `body`): played with the cue, sample or not, from buffers the engine
 * renders once per context. Since M6-COMBAT-05 a gun's low end (src/audio/cannon-body.ts, still the Arc chain's);
 * since M7-COMBAT-OOMPH also each gun's fire voice per edition, the impacts and the hits you take
 * (src/audio/weapon-voice.ts). The engine (src/platform/audio) and the listening tools play every one the same way.
 */

export type BodyVoice = CannonFamily | WeaponVoice;

export const BODY_VOICES: readonly BodyVoice[] = [...CANNON_FAMILIES, ...WEAPON_VOICES];

const isCannon = (v: BodyVoice): v is CannonFamily => (CANNON_FAMILIES as readonly string[]).includes(v);

/** Render one variant of a voice (mono, peak-normalised). */
export function renderBody(voice: BodyVoice, rate: number, seed: number): Float32Array<ArrayBuffer> {
  return isCannon(voice) ? renderCannonBody(voice, rate, seed) : renderWeaponVoice(voice, rate, seed);
}

/** The seed of a voice's `n`th variant: a cannon family keeps its M6-COMBAT-05 seeds; a weapon voice hashes its name. */
export function bodySeed(voice: BodyVoice, n: number): number {
  if (isCannon(voice)) return variantSeed(voice, n);
  let h = 0x0f00;
  for (let i = 0; i < voice.length; i++) h = (Math.imul(h, 31) + voice.charCodeAt(i)) >>> 0;
  return (h + n * 7919) >>> 0;
}

/**
 * Variants rendered per voice and cycled play by play: six for a cannon low end (M6-COMBAT-05), four for a weapon voice
 * (forty-odd voices are rendered after the first touch, so a phone renders fewer of each; the seeded jitter and the
 * director's level variation keep repeats from showing).
 */
export const WEAPON_VOICE_VARIANTS = 4;

export function bodyVariants(voice: BodyVoice): number {
  return isCannon(voice) ? CANNON_VARIANTS : WEAPON_VOICE_VARIANTS;
}

/** The longest a voice runs (ms). */
export function bodyMs(voice: BodyVoice): number {
  return isCannon(voice) ? MAX_TAIL_MS : voiceMs(voice);
}

export function isBodyVoice(name: string): name is BodyVoice {
  return (CANNON_FAMILIES as readonly string[]).includes(name) || isWeaponVoice(name);
}
