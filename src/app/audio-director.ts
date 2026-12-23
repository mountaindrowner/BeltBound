import type { AimInput } from '../domain/aim.ts';
import { audioManifest } from '../audio/manifest.ts';
import { admitVoice, arcshellCues, arcshellReading, bossCharging, combatLayers, cueForEventIn, enemyFireOnArrival, ENGAGED_CUE, extraCuesForEvent, HOSTILE_FIRE_GAP_MS, HOSTILE_FIRE_VOICES, hostileFires, jumpCue, levelForEvent, levelJitter, loopLevels, MAX_VOICES, MIN_GAP_MS, nextMood, playerFires, QUIET_LOOPS, rockCues, systemCues, telegraphCue, wantedMood, type ArcshellReading, type Mood } from '../audio/routing.ts';
import { NO_LOCATION_SOUND, stepLocationSound, type LocationSoundMemory } from '../application/ambience.ts';
import type { Content } from '../domain/content-types.ts';
import { SeededRandom } from '../domain/random.ts';
import type { GameEvent, GameState } from '../domain/state.ts';
import { phaseActive, subsystemDown } from '../domain/systems.ts';
import type { WebAudioEngine } from '../platform/audio/web-audio-engine.ts';

/**
 * Connects the game to the audio engine: event cues (rate-limited), loops and
 * weapon cadence every frame, and the debounced music mood and regional theme.
 * All the decisions live in src/audio/routing.ts; this only applies them.
 */
export class AudioDirector {
  private readonly lastPlayed = new Map<string, number>();
  /** When each voice-limited cue's recent plays started (M7-COMBAT-OOMPH `MAX_VOICES`). */
  private readonly voiceStarts = new Map<string, readonly number[]>();
  /** The small level variation of gun shots and hit layers (M7-COMBAT-OOMPH): seeded, never `Math.random`. */
  private readonly jitterRng = new SeededRandom(51515);
  private mood: { mood: Mood; pending: Mood | null; since: number } = { mood: 'explore', pending: null, since: 0 };
  private lastHitTick = -1_000_000;
  /** Each gun's next audible shot, by slot: every fitted weapon keeps its own cadence. */
  private readonly nextShotAt = new Map<string, number>();
  private wasCharging = false;
  /** The last tick whose hostile shots have been heard (M7-COMBAT-POLISH), and when hostile fire voices started (the shared pool). */
  private hostileHeardTick: number | null = null;
  private hostileStarts: readonly number[] = [];
  /** Last frame's own-ship subsystem outages and phase screen, for the restored and dropped sounds. */
  private systemsBefore: { down: number; phase: boolean } | null = null;
  /** Last frame's Arcshell, for its power-down and return (Magitech R6). */
  private arcshellBefore: ArcshellReading | null = null;
  /** The sector's signature sound (M7-WORLD-02): a sparse one-shot from its pool in content/ambience.json. */
  private locationSound: LocationSoundMemory = NO_LOCATION_SOUND;
  private readonly locationRng = new SeededRandom(90909);
  private readonly content: Content;
  private readonly engine: WebAudioEngine;
  private readonly now: () => number;
  /** Told each cue that actually plays, after its rate limit (the haptics director taps on some: M7-PHYS-02-HAPTICS). */
  private readonly played: (id: string) => void;

  constructor(content: Content, engine: WebAudioEngine, now: () => number, played: (id: string) => void = () => {}) {
    this.content = content;
    this.engine = engine;
    this.now = now;
    this.played = played;
  }

  cue(id: string, level = 1): void {
    const t = this.now();
    const gap = MIN_GAP_MS[id] ?? 30;
    if (t - (this.lastPlayed.get(id) ?? -Infinity) < gap) return;
    const voices = admitVoice(this.voiceStarts.get(id) ?? [], t, MAX_VOICES[id]);
    if (!voices.admit) return;
    if (MAX_VOICES[id] !== undefined) this.voiceStarts.set(id, voices.starts);
    this.lastPlayed.set(id, t);
    this.engine.play(id, level);
    this.played(id);
  }

  /** A hostile gun's fire voice: its cue's gap, then the shared pool of hostile voices (src/audio/routing.ts). */
  private hostileCue(id: string, level: number, t: number): void {
    if (t - (this.lastPlayed.get(id) ?? -Infinity) < HOSTILE_FIRE_GAP_MS) return;
    const pool = admitVoice(this.hostileStarts, t, HOSTILE_FIRE_VOICES);
    if (!pool.admit) return;
    this.hostileStarts = pool.starts;
    this.lastPlayed.set(id, t);
    this.engine.play(id, level);
    this.played(id);
  }

  /** A fight has started (M6-COMBAT-03): the sting, once per engagement (the caller decides when). */
  engaged(): void {
    this.cue(ENGAGED_CUE);
  }

  onEvents(events: readonly GameEvent[], state: GameState): void {
    const jump = jumpCue(events);
    if (jump) this.cue(jump);
    // A hostile's shot sounds whether it lands or goes by (M6-COMBAT-04); a miss adds its whoosh (routing). Since
    // M7-COMBAT-POLISH a hostile gun's own fire voice sounds as it fires (onFrame), so the shared cue is left for what
    // is not a gun crew's shot (a creature's, a missile or a ram).
    if (events.some((e) => e.type === 'ShipHit' || (e.type === 'ShotMissed' && e.target === 'player'))) {
      this.lastHitTick = state.tick;
      if (enemyFireOnArrival(this.content, state, events)) this.cue('combat.enemy-fire');
    }
    for (const e of events) {
      const id = cueForEventIn(this.content, state, e);
      // A hit's surface (M7-COMBAT-OOMPH) varies a little play by play, like the layers over it.
      if (id) this.cue(id, levelForEvent(e) * (e.type === 'HostileHit' ? levelJitter(this.jitterRng.nextFloat()) : 1));
      for (const extra of extraCuesForEvent(e)) this.cue(extra);
    }
    // M7-COMBAT-OOMPH: every hit on a hostile heard by the gun that made it and its size, the hits you take by what fired
    // them, your racks' launch voice; each play a little louder or softer than the last.
    for (const layer of combatLayers(this.content, state, events)) this.cue(layer.cue, layer.level * levelJitter(this.jitterRng.nextFloat()));
    // Rocks crack along their seams and break at the end (M7-PHYS-01-ROCKS), on the frame the scene draws it.
    for (const id of rockCues(this.content, state, events)) this.cue(id);
  }

  /**
   * Title screen and story intro (no game running): engine and work loops silent, the front-end
   * theme for `use`, and the layers for `mood`. The game's own theme takes over again in onFrame.
   */
  frontEnd(use: 'title' | 'story', mood: Mood): void {
    this.engine.setLoops(QUIET_LOOPS);
    this.arcshellBefore = null;
    const theme = audioManifest().music.find((m) => m.use === use);
    if (theme) this.engine.setTheme(theme.id);
    this.mood = { mood, pending: null, since: this.now() };
    this.engine.setMood(mood);
  }

  onRejected(): void {
    this.cue('ui.invalid');
  }

  onFrame(state: GameState, paused: boolean, aim: AimInput | null = null): void {
    this.engine.setLoops(loopLevels(this.content, state, 0, paused));
    const t = this.now();
    // A boss's charge is a telegraph: the warning plays as each charge starts.
    const charging = !paused && bossCharging(this.content, state);
    if (charging && !this.wasCharging) this.cue(telegraphCue(this.content, state));
    this.wasCharging = charging;
    const systemsNow = { down: (['engines', 'weapons', 'shields'] as const).filter((w) => subsystemDown(state.systems.subsystems, w, state.tick)).length, phase: phaseActive(state) };
    for (const id of paused ? [] : systemCues(this.systemsBefore, systemsNow)) this.cue(id);
    this.systemsBefore = systemsNow;
    // The Arcshell bar reaching zero powers down once; it chimes back as it starts to recharge (read, never written).
    const arcshellNow = arcshellReading(this.content, state);
    for (const id of paused ? [] : arcshellCues(this.arcshellBefore, arcshellNow)) this.cue(id);
    this.arcshellBefore = arcshellNow;
    // Hostile guns (M7-COMBAT-POLISH): each shot that left a hostile gun since the last frame, in that gun's family voice
    // under yours, nearest first; one gap per cue and one pool for all of them, so a big fight does not go muddy.
    if (this.hostileHeardTick === null || state.tick < this.hostileHeardTick) this.hostileHeardTick = state.tick - 1;
    if (!paused) for (const fire of hostileFires(this.content, state, this.hostileHeardTick)) this.hostileCue(fire.cue, fire.level * levelJitter(this.jitterRng.nextFloat()), t);
    this.hostileHeardTick = state.tick;
    for (const fire of paused ? [] : playerFires(this.content, state, aim)) {
      if (t < (this.nextShotAt.get(fire.slot) ?? 0)) continue;
      // The recorded shot and, since M7-COMBAT-OOMPH, the gun's own fire voice, together and a little varied per shot.
      const level = fire.level * levelJitter(this.jitterRng.nextFloat());
      this.engine.play(fire.cue, level);
      if (fire.voice) this.engine.play(fire.voice, level);
      this.nextShotAt.set(fire.slot, t + 1000 / fire.perSecond);
    }
    const system = this.content.sectors.get(state.sectorId)!.system;
    const theme = audioManifest().music.find((m) => m.use === 'region' && m.system === system) ?? audioManifest().music[0]!;
    this.engine.setTheme(theme.id);
    this.mood = nextMood(this.mood, wantedMood(this.content, state, state.tick - this.lastHitTick), t);
    this.engine.setMood(this.mood.mood);
    // Quiet when paused, docked, talking or anywhere near a fight: the place sound is for open flight only.
    const quiet = paused || state.dockedAt !== null || state.dialogue !== null || this.mood.mood === 'combat' || this.mood.mood === 'tension';
    const place = stepLocationSound(this.locationSound, this.content, state, this.locationRng, quiet);
    this.locationSound = place.memory;
    if (place.cue) this.cue(place.cue.id, place.cue.level);
  }
}
