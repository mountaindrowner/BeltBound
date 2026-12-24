import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { voiceFile } from '../../src/audio/voices.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { selectCoach, type CoachContext } from '../../src/application/coach.ts';
import { fillBark, PIP_BARKS } from '../../src/application/combat-barks.ts';
import { CALIBRATION, EDGE_RECALL, EDGE_WARNING, EventNews, TUTORIAL_REPLAY_DONE } from '../../src/application/event-news.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { SIM_PIP } from '../../src/application/sim-view.ts';
import { CARD_GONE_MS, CARD_REPEAT_MS, countdownReadings, fixedPart, HULL_LOW_READINGS, NO_PIP_VOICE, pipClipFor, pipKey, pipLines, pipVoiceBook, stepPipVoice, type PipVoiceFrame, type PipVoiceMemory } from '../../src/application/pip-voice.ts';
import { withControlSide } from '../../src/application/selectors.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { withPilotName } from '../../src/domain/pilot.ts';
import { buildAudio, pipVoices, readVoiceIndex, VOICE_PROVENANCE } from '../../tools/audio/build.ts';
import { readPipLines, readRecipes, spokenWithin, words } from '../../tools/voice/recipes.ts';
import { readAloud } from '../../tools/voice/speech.ts';

const content = bundledContent();
const lines = pipLines(content);
const book = pipVoiceBook(lines);

// ---------------------------------------------------------------------------------------------------------------------
// Playback rules (M6-VOICE-PIP-01). A fake voice channel: the clip it is on, as the engine reports it.

interface Channel {
  on: string | null;
}
function run(memory: PipVoiceMemory, ch: Channel, frame: Partial<PipVoiceFrame> & { now: number }): PipVoiceMemory {
  const out = stepPipVoice(memory, { voices: true, audible: true, card: null, bark: null, news: null, conversation: false, telegraph: false, playing: (c) => ch.on === c, ...frame });
  if (out.action.kind === 'say') ch.on = out.action.clip;
  if (out.action.kind === 'stop' && ch.on === out.action.clip) ch.on = null;
  lastAction = out.action;
  return out.memory;
}
let lastAction: ReturnType<typeof stepPipVoice>['action'] = { kind: 'none' };
const card = (id: string, clip: string | null, detail: string | null = null, detailOpen = false): PipVoiceFrame['card'] => ({ id, clip, detail, detailOpen });

describe("PIP's voice: playback rules (M6-VOICE-PIP-01)", () => {
  it('a card says its line once; the same card on later frames says nothing more', () => {
    const ch: Channel = { on: null };
    const m = run(NO_PIP_VOICE, ch, { now: 0, card: card('move', 'pipcard.step-move-left') });
    expect(lastAction).toEqual({ kind: 'say', clip: 'pipcard.step-move-left' });
    run(m, ch, { now: 16, card: card('move', 'pipcard.step-move-left') });
    expect(lastAction).toEqual({ kind: 'none' });
    expect(ch.on).toBe('pipcard.step-move-left');
  });

  it('a new card stops the old clip: its own line cuts in, or the old one stops when the new one has no clip', () => {
    const ch: Channel = { on: null };
    let m = run(NO_PIP_VOICE, ch, { now: 0, card: card('select', 'pipcard.step-select') });
    m = run(m, ch, { now: 500, card: card('mine', 'pipcard.step-mine') });
    expect(lastAction).toEqual({ kind: 'say', clip: 'pipcard.step-mine' });
    run(m, ch, { now: 900, card: card('unvoiced', null) });
    expect(lastAction).toEqual({ kind: 'stop', clip: 'pipcard.step-mine' });
    expect(ch.on).toBeNull();
  });

  it('dismissing the card stops its clip (after a short grace, so a re-layout does not cut it)', () => {
    const ch: Channel = { on: null };
    let m = run(NO_PIP_VOICE, ch, { now: 0, card: card('lesson.raider', 'pipcard.lesson-raider') });
    m = run(m, ch, { now: 100, card: null });
    expect(lastAction).toEqual({ kind: 'none' });
    // Back within the grace: neither stopped nor said again.
    m = run(m, ch, { now: 100 + CARD_GONE_MS - 50, card: card('lesson.raider', 'pipcard.lesson-raider') });
    expect(lastAction).toEqual({ kind: 'none' });
    expect(ch.on).toBe('pipcard.lesson-raider');
    m = run(m, ch, { now: 1000, card: null });
    run(m, ch, { now: 1000 + CARD_GONE_MS, card: null });
    expect(lastAction).toEqual({ kind: 'stop', clip: 'pipcard.lesson-raider' });
    expect(ch.on).toBeNull();
  });

  it('a card folded to PIP\'s chip is voiced like a docked card (owner, 2026-12-05: "Should PIP talk when his tip is folded into the chip?" "Yes.")', () => {
    // The coach hands over the card whether it is docked, on the strip or folded to the chip: the voice never sees the fold.
    const coach = readFileSync('src/ui/coach.ts', 'utf8');
    const at = coach.indexOf('get spoken()');
    const getter = at < 0 ? '' : coach.slice(coach.indexOf('\n', at), coach.indexOf('\n  }', at));
    expect(getter).toMatch(/this\.shown/);
    expect(getter).not.toMatch(/chip|sheetSpot|hidden/i);
    const ch: Channel = { on: null };
    // Shown already folded (a sheet with no room): said at once, as a docked card is.
    let m = run(NO_PIP_VOICE, ch, { now: 0, card: card('lesson.extra-spots', 'pipcard.lesson-extra-spots', 'pipcard.lesson-extra-spots-why') });
    expect(lastAction).toEqual({ kind: 'say', clip: 'pipcard.lesson-extra-spots' });
    // Opening and closing the chip is the same card: not said again, not stopped.
    m = run(m, ch, { now: 400, card: card('lesson.extra-spots', 'pipcard.lesson-extra-spots', 'pipcard.lesson-extra-spots-why') });
    expect(lastAction).toEqual({ kind: 'none' });
    expect(ch.on).toBe('pipcard.lesson-extra-spots');
    // "Why?" from the opened chip plays its detail; a bark meanwhile waits its turn (one line at a time).
    m = run(m, ch, { now: 800, card: card('lesson.extra-spots', 'pipcard.lesson-extra-spots', 'pipcard.lesson-extra-spots-why', true), bark: 'pipbark.kill-1' });
    expect(lastAction).toEqual({ kind: 'say', clip: 'pipcard.lesson-extra-spots-why' });
    // Over a conversation the folded card's line is stopped, as a docked card's is.
    run(m, ch, { now: 1200, card: card('lesson.extra-spots', 'pipcard.lesson-extra-spots', 'pipcard.lesson-extra-spots-why', true), conversation: true });
    expect(lastAction).toEqual({ kind: 'stop', clip: 'pipcard.lesson-extra-spots-why' });
  });

  it('a card line is not said again within CARD_REPEAT_MS however often the card comes back', () => {
    const ch: Channel = { on: null };
    let m = run(NO_PIP_VOICE, ch, { now: 0, card: card('lesson.map', 'pipcard.lesson-map') });
    ch.on = null; // it finished
    m = run(m, ch, { now: 5000, card: null });
    m = run(m, ch, { now: 5000 + CARD_GONE_MS, card: null });
    m = run(m, ch, { now: 10_000, card: card('lesson.map', 'pipcard.lesson-map') });
    expect(lastAction).toEqual({ kind: 'none' });
    m = run(m, ch, { now: 11_000, card: null });
    m = run(m, ch, { now: 11_000 + CARD_GONE_MS, card: null });
    run(m, ch, { now: CARD_REPEAT_MS + 1, card: card('lesson.map', 'pipcard.lesson-map') });
    expect(lastAction).toEqual({ kind: 'say', clip: 'pipcard.lesson-map' });
  });

  it('"Why?" plays the detail clip; "Less" stops it', () => {
    const ch: Channel = { on: null };
    let m = run(NO_PIP_VOICE, ch, { now: 0, card: card('sell', 'pipcard.step-sell', 'pipcard.step-sell-why') });
    m = run(m, ch, { now: 700, card: card('sell', 'pipcard.step-sell', 'pipcard.step-sell-why', true) });
    expect(lastAction).toEqual({ kind: 'say', clip: 'pipcard.step-sell-why' });
    m = run(m, ch, { now: 800, card: card('sell', 'pipcard.step-sell', 'pipcard.step-sell-why', true) });
    expect(lastAction).toEqual({ kind: 'none' });
    run(m, ch, { now: 1500, card: card('sell', 'pipcard.step-sell', 'pipcard.step-sell-why', false) });
    expect(lastAction).toEqual({ kind: 'stop', clip: 'pipcard.step-sell-why' });
    expect(ch.on).toBeNull();
  });

  it('never over a conversation: nothing starts, his own line stops, a conversation clip is never stopped, the card waits', () => {
    const ch: Channel = { on: null };
    let m = run(NO_PIP_VOICE, ch, { now: 0, card: card('talk', 'pipcard.step-talk') });
    // A conversation opens: PIP's line stops.
    m = run(m, ch, { now: 300, card: card('talk', 'pipcard.step-talk'), conversation: true });
    expect(lastAction).toEqual({ kind: 'stop', clip: 'pipcard.step-talk' });
    // The conversation speaks; nothing of PIP's starts and the conversation's clip is left alone.
    ch.on = 'brrk-first-contact.start';
    m = run(m, ch, { now: 400, card: card('lesson.comms', 'pipcard.lesson-comms'), bark: 'pipbark.kill-1', news: 'pipnews.edge-warning', conversation: true });
    expect(lastAction).toEqual({ kind: 'none' });
    expect(ch.on).toBe('brrk-first-contact.start');
    // It ends: the waiting card is said; the bark and the news of that moment are gone.
    ch.on = null;
    run(m, ch, { now: 5000, card: card('lesson.comms', 'pipcard.lesson-comms') });
    expect(lastAction).toEqual({ kind: 'say', clip: 'pipcard.lesson-comms' });
  });

  it("never over a boss's telegraph", () => {
    const ch: Channel = { on: null };
    let m = run(NO_PIP_VOICE, ch, { now: 0, card: card('lesson.boss', 'pipcard.lesson-boss') });
    m = run(m, ch, { now: 200, card: card('lesson.boss', 'pipcard.lesson-boss'), telegraph: true });
    expect(lastAction).toEqual({ kind: 'stop', clip: 'pipcard.lesson-boss' });
    run(m, ch, { now: 300, telegraph: true, bark: 'pipbark.shields-down-1' });
    expect(lastAction).toEqual({ kind: 'none' });
    expect(ch.on).toBeNull();
  });

  it('a bark never talks over another PIP line; it fills a silence; a news line cuts in', () => {
    const ch: Channel = { on: null };
    let m = run(NO_PIP_VOICE, ch, { now: 0, card: card('lesson.raider', 'pipcard.lesson-raider') });
    m = run(m, ch, { now: 100, card: card('lesson.raider', 'pipcard.lesson-raider'), bark: 'pipbark.fight-start-1' });
    expect(lastAction).toEqual({ kind: 'none' });
    expect(ch.on).toBe('pipcard.lesson-raider');
    ch.on = null;
    m = run(m, ch, { now: 4000, card: card('lesson.raider', 'pipcard.lesson-raider'), bark: 'pipbark.kill-2' });
    expect(lastAction).toEqual({ kind: 'say', clip: 'pipbark.kill-2' });
    run(m, ch, { now: 4100, card: card('lesson.raider', 'pipcard.lesson-raider'), news: 'pipnews.raiders-announce' });
    expect(lastAction).toEqual({ kind: 'say', clip: 'pipnews.raiders-announce' });
  });

  it('a card going away does not stop a bark or a news line', () => {
    const ch: Channel = { on: null };
    let m = run(NO_PIP_VOICE, ch, { now: 0, card: card('lesson.scan', 'pipcard.lesson-scan'), news: 'pipnews.edge-warning' });
    expect(ch.on).toBe('pipnews.edge-warning');
    m = run(m, ch, { now: 100, card: null });
    run(m, ch, { now: 100 + CARD_GONE_MS, card: null });
    expect(lastAction).toEqual({ kind: 'none' });
    expect(ch.on).toBe('pipnews.edge-warning');
  });

  it('respects the Voices setting: off says nothing and stops his line; switched on, the card already shown is not replayed', () => {
    const ch: Channel = { on: null };
    let m = run(NO_PIP_VOICE, ch, { now: 0, card: card('dock', 'pipcard.step-dock') });
    m = run(m, ch, { now: 50, card: card('dock', 'pipcard.step-dock'), voices: false });
    expect(lastAction).toEqual({ kind: 'stop', clip: 'pipcard.step-dock' });
    m = run(m, ch, { now: 60, card: card('sell', 'pipcard.step-sell'), bark: 'pipbark.kill-1', news: 'pipnews.edge-warning', voices: false });
    expect(lastAction).toEqual({ kind: 'none' });
    expect(ch.on).toBeNull();
    m = run(m, ch, { now: 70, card: card('sell', 'pipcard.step-sell') });
    expect(lastAction).toEqual({ kind: 'none' });
    run(m, ch, { now: 80, card: card('fit', 'pipcard.step-fit') });
    expect(lastAction).toEqual({ kind: 'say', clip: 'pipcard.step-fit' });
  });

  it('before sound can play (no touch yet) the card line waits, and is said once it can', () => {
    const ch: Channel = { on: null };
    let m = run(NO_PIP_VOICE, ch, { now: 0, card: card('move', 'pipcard.step-move-left'), audible: false });
    expect(lastAction).toEqual({ kind: 'none' });
    m = run(m, ch, { now: 500, card: card('move', 'pipcard.step-move-left'), audible: false });
    run(m, ch, { now: 900, card: card('move', 'pipcard.step-move-left') });
    expect(lastAction).toEqual({ kind: 'say', clip: 'pipcard.step-move-left' });
  });

  it('only ever stops its own clip: a clip that already ended or was replaced is not stopped', () => {
    const ch: Channel = { on: null };
    let m = run(NO_PIP_VOICE, ch, { now: 0, card: card('mine', 'pipcard.step-mine') });
    ch.on = 'mara-hail.start';
    m = run(m, ch, { now: 100, card: null });
    run(m, ch, { now: 100 + CARD_GONE_MS, card: null });
    expect(lastAction).toEqual({ kind: 'none' });
    expect(ch.on).toBe('mara-hail.start');
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Every line and its clip.

describe("PIP's voice: every line he says has a clip (M6-VOICE-PIP-01)", () => {
  const recipes = readRecipes();
  const pip = readPipLines(undefined, new Set(recipes.lines.map((l) => l.id)));
  const index = new Map(readVoiceIndex().map((e) => [e.id, e]));

  it('lists every kind of PIP line, ids that are never a dialogue clip', () => {
    const count = (k: string): number => lines.filter((l) => l.kind === k).length;
    // Tutorial steps with their docked and left/right variants and "Why?", lessons with "Why?", the 21 barks with one clip per reading.
    expect(count('lesson')).toBe(content.lessons.length + content.lessons.filter((l) => l.detail !== null).length);
    expect(count('bark')).toBe(19 + 3 * HULL_LOW_READINGS.length + countdownReadings(content).length);
    // News: the edge warning and recalls, each random encounter's announce and outcome, the end of a tutorial replay (M6-VOICE-PIP-02), the third calibration buoy (M7-WORDS-02).
    // ... plus the battle sim's three (M6-SIM-01: the trial fit, a round's end, the first Hardest round).
    // ... plus the Quor chord field's two (M7-ALIEN-01: the first node, the seam), the Hollow-17 clue (M7-WORLD-02) and the Armada clue (M7-WORLD-04).
    // ... plus the Foundry clue (M7-WORLD-03), and the Ore Crown clue's two readings (M7-WORLD-06: the camp, Banda's copy).
    // ... plus Pale's clue M5 in its two tellings (the bins, the tag) and the first made ship kept (M7-WORLD-07).
    // ... plus clue M6's two PIP parts in Nacre (M7-WORLD-08: the Glassmother's note, the Heart's register).
    // ... plus clue M7, the line relay's log (M8-CAMPAIGN-CH7), and chapter 8's three (M8-CAMPAIGN T6b: the Archive's
    // register, the Guardian stopping, clue M8 after the Heart's record).
    // ... plus the endgame's six (M8-ENDGAME B2: the charter opening, one per mastery goal).
    expect(count('news')).toBe(1 + EDGE_RECALL.length + [...content.randomEncounters.encounters.values()].reduce((n, e) => n + 1 + (e.done === null ? 0 : 1), 0) + 1 + Object.keys(SIM_PIP).length + 1 + 2 + 1 + 1 + 1 + 2 + 2 + 1 + 2 + 1 + 3 + 6);
    expect(count('tutorial')).toBeGreaterThanOrEqual(content.tutorialSteps.length);
    expect(count('boot')).toBe(6);
    for (const l of lines) expect(l.id).toMatch(/^pip(card|bark|news|boot)\.[a-z0-9-]+$/);
    expect(new Set(lines.map((l) => l.id)).size).toBe(lines.length);
    for (const l of recipes.lines) expect(l.id, l.id).not.toMatch(/^pip(card|bark|news|boot)\./);
  });

  it('the recipe file is up to date with the lines (node tools/voice/pip-lines.ts)', () => {
    expect(pip.map((l) => [l.id, l.text, l.partial, l.kind])).toEqual(lines.map((l) => [l.id, l.text, l.partial, l.kind]));
    for (const l of pip) {
      expect(l.speaker, l.id).toBe('pip');
      expect(l.preset, l.id).toBe('intercom');
    }
    expect([...pipVoices().keys()]).toEqual(lines.map((l) => l.id));
  });

  it('every static PIP line id has a clip: rendered, unchanged since measured, covered by the batch record and shipped', () => {
    const provenance = readFileSync(`audio/provenance/${VOICE_PROVENANCE}`, 'utf8');
    const build = buildAudio();
    expect(build.errors).toEqual([]);
    for (const l of lines) {
      const e = index.get(l.id);
      expect(e, `${l.id} is not in audio/voice/clean/index.json`).toBeDefined();
      const path = `audio/voice/clean/${e!.file}`;
      expect(existsSync(path), path).toBe(true);
      expect(createHash('sha256').update(readFileSync(path)).digest('hex'), path).toBe(e!.sha256);
      expect(provenance.includes(`\`${l.id}\``), `${l.id} provenance`).toBe(true);
      expect(build.files.has(`audio/${voiceFile(l.id)}`), l.id).toBe(true);
      expect(e!.seconds, l.id).toBeGreaterThan(0.8);
      expect(e!.seconds, l.id).toBeLessThan(30);
    }
  });

  it('the voice says only words the line shows, in order; a partial line leaves out only the sentence with the value', () => {
    for (const l of pip) {
      const spoken = l.segments.flatMap((s) => ('say' in s ? words(s.say) : []));
      expect(spokenWithin(spoken, words(readAloud(pipKey(l.text)))), `${l.id} says "${spoken.join(' ')}"`).toBe(true);
      if (!l.partial) expect(spoken.join(' '), l.id).toBe(words(readAloud(pipKey(l.text))).join(' '));
    }
    expect(fixedPart('PIP: Pod aboard. Contents: {items}. Finders\' rights. I checked.')).toBe("Pod aboard. Finders' rights. I checked.");
    expect(fixedPart('{name}. Logged.\nPilot record: one face.')).toBe('Logged. Pilot record: one face.');
  });

  it('finds the clip for each line by its words as the game shows them', () => {
    for (const l of lines.filter((x) => !x.partial)) expect(pipClipFor(book, l.text), l.id).toBe(l.id);
    // Coach cards as selectCoach builds them, both stick sides.
    const state = createNewGame(content);
    for (const mirrored of [false, true]) {
      const ctx: CoachContext = { panel: 'none', stationTab: null, menuPage: null, mirrored, hints: true };
      const [first] = selectCoach(content, state, ctx);
      expect(first, 'the first onboarding card').toBeDefined();
      expect(pipClipFor(book, first!.text)).toBe(mirrored ? 'pipcard.step-move-right' : 'pipcard.step-move-left');
      expect(pipClipFor(book, first!.detail)).toBe('pipcard.step-move-why');
    }
    for (const s of content.tutorialSteps) for (const m of [false, true]) expect(pipClipFor(book, withControlSide(s.text, m)), s.id).not.toBeNull();
    for (const l of content.lessons) {
      expect(pipClipFor(book, l.text), l.id).not.toBeNull();
      if (l.detail !== null) expect(pipClipFor(book, l.detail), `${l.id} detail`).not.toBeNull();
    }
    // Every bark at every reading it can show.
    for (const [moment, barks] of Object.entries(PIP_BARKS)) {
      barks.forEach((b, i) => {
        for (const hull of HULL_LOW_READINGS) for (const left of countdownReadings(content)) {
          const clip = pipClipFor(book, fillBark(b.text, { hull, left }));
          expect(clip, `${b.id} hull ${hull} left ${left}`).toMatch(new RegExp(`^pipbark\\.${moment}-${i + 1}(-\\d+)?$`));
        }
      });
    }
    expect(pipClipFor(book, fillBark('Hull {hull}%, rounded down.', { hull: 27, left: 1 }))).toBe('pipbark.hull-low-3-27');
    expect(pipClipFor(book, fillBark("Back in {left}… I'm counting.", { hull: 1, left: 1 }))).toBe('pipbark.system-out-3-1');
    // News as told (plain text, "PIP:" in front), with any value in a partial line.
    expect(pipClipFor(book, EDGE_WARNING)).toBe('pipnews.edge-warning');
    // The end of a tutorial replay is his (owner, 2026-12-05), told as his with the words unchanged, and found by them.
    const replayDone = new EventNews(content).read(createNewGame(content), [{ type: 'TutorialReplayed', step: null, finished: true }], false);
    expect(replayDone).toHaveLength(1);
    expect(replayDone[0]!.pip).toBe(true);
    expect(replayDone[0]!.text).toBe('That was the basics. The rest is in the JOURNAL lessons.');
    expect(replayDone[0]!.text).toBe(plainText(TUTORIAL_REPLAY_DONE));
    expect(pipClipFor(book, replayDone[0]!.text)).toBe('pipnews.tutorial-replay-done');
    EDGE_RECALL.forEach((t, i) => expect(pipClipFor(book, t)).toBe(`pipnews.edge-recall-${i + 1}`));
    // The third calibration buoy (M7-WORDS-02), whichever it is: his line, once, with its clip; not for the first two.
    const mission = content.missions.get(CALIBRATION.mission)!;
    expect(CALIBRATION.buoys.every((b) => mission.stages[0]!.objectives.some((o) => o.id === b && o.optional))).toBe(true);
    const fresh = createNewGame(content);
    const withBuoys = (done: string[]) => ({ ...fresh, missions: { ...fresh.missions, active: { ...fresh.missions.active, [CALIBRATION.mission]: { ...fresh.missions.active[CALIBRATION.mission]!, done } } } });
    const flown = (done: string[], objective: string) => new EventNews(content).read(withBuoys(done), [{ type: 'ObjectiveCompleted', mission: CALIBRATION.mission, objective }], false).filter((n) => n.pip);
    expect(flown(['buoy-2'], 'buoy-2')).toEqual([]);
    const third = flown(['buoy-3', 'buoy-1', 'buoy-2'], 'buoy-2');
    expect(third).toHaveLength(1);
    expect(third[0]!.text).toBe(plainText(CALIBRATION.text));
    expect(pipClipFor(book, third[0]!.text)).toBe('pipnews.calibration-done');
    const raiders = content.randomEncounters.encounters.get('encounter.random.raiders')!;
    expect(pipClipFor(book, raiders.done!.replaceAll('{credits}', '1,250'))).toBe('pipnews.raiders-done');
    const salvage = content.randomEncounters.encounters.get('encounter.random.salvage')!;
    expect(pipClipFor(book, salvage.done!.replaceAll('{items}', '400 Cr, 12 iron ore'))).toBe('pipnews.salvage-done');
    expect(pipClipFor(book, withPilotName(content.pilot.lines.confirm, "Bo O'Hare"))).toBe('pipboot.confirm');
    // Not his: no clip.
    expect(pipClipFor(book, 'Sold 10 for 120 Cr')).toBeNull();
    expect(pipClipFor(book, null)).toBeNull();
  });
});
