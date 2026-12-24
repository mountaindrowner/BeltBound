import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { selectSaveSummary } from '../../src/application/save-summary.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import { createNewGame, liftedRocks } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, rawContent, withoutNewListings } from './helpers.ts';

/** The player's pilot (M6-PILOT-01): content/pilot.json, the SetPilot command, save schema 23 and its v22 fixture. */
const content = bundledContent();
const FIXTURE = 'tests/fixtures/save-v22-onboarding-mining-first-rock.json';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true };

const set = (state: GameState, id: string, name: unknown, portrait: unknown) => applyCommand(content, state, { id, type: 'SetPilot', name, portrait } as Command);

const forge = (s: GameState, mutate: (raw: Record<string, unknown>) => void, schemaVersion = SAVE_SCHEMA_VERSION): string => {
  const raw = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
  // A save never holds a docking sequence (M7-STATION-PILOT): the state's `docking` is not in the save format.
  delete raw['docking'];
  mutate(raw);
  const payload = JSON.stringify(raw);
  return JSON.stringify({ schemaVersion, contentVersion: s.contentVersion, revision: 2, savedAtUtcMs: 0, checksum: checksum(payload), payload });
};

describe('content/pilot.json', () => {
  it('lists twenty faces for the M6-ART-PILOT portraits, a default face among them, a valid default name and Random names', () => {
    expect(content.pilot.portraits).toEqual(Array.from({ length: 20 }, (_, i) => `portrait.pilot.${String(i + 1).padStart(2, '0')}`));
    expect(content.pilot.portraits).toContain(content.pilot.defaultPortrait);
    expect(content.pilot.defaultName).toBe('Kit Marrow');
    expect(content.pilot.randomNames.length).toBeGreaterThanOrEqual(12);
    expect(content.pilot.lines.confirm).toContain('{name}');
  });

  it('refuses a broken file: unknown or repeated faces, a default face not listed, names that break the rule, tokens and em dashes in lines', () => {
    const broken = (edit: (p: Record<string, unknown> & { lines: Record<string, string> }) => void): (() => unknown) => () => {
      const raw = rawContent();
      const p = JSON.parse(JSON.stringify(raw.pilot)) as Record<string, unknown> & { lines: Record<string, string> };
      edit(p);
      return loadContent({ ...raw, pilot: p });
    };
    expect(broken(() => undefined)).not.toThrow();
    expect(broken((p) => (p['portraits'] = ['portrait.pilot.01', 'portrait.pilot.01']))).toThrow(/a portrait is listed twice/);
    expect(broken((p) => (p['portraits'] = ['portrait.human.mara']))).toThrow(/pilot\.json: portraits/);
    expect(broken((p) => (p['defaultPortrait'] = 'portrait.pilot.99'))).toThrow(/default portrait portrait\.pilot\.99 is not in the list/);
    expect(broken((p) => (p['defaultName'] = 'Kit!'))).toThrow(/default name "Kit!" breaks the name rule/);
    expect(broken((p) => (p['defaultName'] = ' Kit'))).toThrow(/default name " Kit" breaks the name rule/);
    expect(broken((p) => (p['randomNames'] = ['A', 'B', 'C', 'A']))).toThrow(/a random name is listed twice/);
    expect(broken((p) => (p['randomNames'] = ['A', 'B', 'C', 'Seventeen letters']))).toThrow(/random name "Seventeen letters" breaks the name rule/);
    expect(broken((p) => (p.lines['answer'] = 'Pilot — Interface'))).toThrow(/lines\.answer has an em dash/);
    expect(broken((p) => (p.lines['record'] = 'Who is {name}?'))).toThrow(/lines\.record has a token/);
    expect(broken((p) => (p.lines['confirm'] = 'Logged.'))).toThrow(/must name the pilot/);
    expect(broken((p) => (p.lines['confirm'] = '{name}. {ship}.'))).toThrow(/unknown token/);
    expect(broken((p) => delete (p as Record<string, unknown>)['lines'])).toThrow(/pilot\.json: lines/);
    expect(() => loadContent({ ...rawContent(), pilot: undefined })).toThrow(/pilot\.json/);
  });
});

describe('the SetPilot command', () => {
  it('a new game starts with the default pilot', () => {
    expect(createNewGame(content).pilot).toEqual({ name: 'Kit Marrow', portrait: 'portrait.pilot.01', title: null, decal: null });
  });

  it('sets a face and a canonical name, reports it, and changes nothing else', () => {
    const s = createNewGame(content);
    const r = set(s, 'p.1', '  Juno   Achebe ', 'portrait.pilot.07');
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.state.pilot).toEqual({ name: 'Juno Achebe', portrait: 'portrait.pilot.07', title: null, decal: null });
    expect(r.value.events).toEqual([{ type: 'PilotSet', name: 'Juno Achebe', portrait: 'portrait.pilot.07' }]);
    expect({ ...r.value.state, pilot: s.pilot, revision: s.revision, processedCommands: s.processedCommands }).toEqual(s);
    assertInvariants(content, r.value.state);
  });

  it('refuses unknown faces and broken names, leaving the state untouched', () => {
    const s = createNewGame(content);
    const frozen = JSON.stringify(s);
    for (const [name, portrait, code] of [
      ['Kit', 'portrait.pilot.21', 'unknown-portrait'],
      ['Kit', 'portrait.human.mara', 'unknown-portrait'],
      ['Kit', '', 'unknown-portrait'],
      ['Kit', null, 'unknown-portrait'],
      ['', 'portrait.pilot.02', 'empty'],
      ['   ', 'portrait.pilot.02', 'empty'],
      ['Seventeen letters', 'portrait.pilot.02', 'too-long'],
      ['Kit<script>', 'portrait.pilot.02', 'characters'],
      [42, 'portrait.pilot.02', 'characters'],
      ['...', 'portrait.pilot.02', 'no-letters'],
    ] as const) {
      const r = set(s, `bad.${String(name)}.${String(portrait)}`, name, portrait);
      expect(r, `${String(name)} / ${String(portrait)}`).toMatchObject({ ok: false, code });
    }
    expect(JSON.stringify(s)).toBe(frozen);
  });

  it('a replayed command id is a no-op; the same pilot again changes nothing but the revision', () => {
    const s = createNewGame(content);
    const first = set(s, 'p.1', 'Teo Varela', 'portrait.pilot.03');
    if (!first.ok) throw new Error(first.detail);
    const again = set(first.value.state, 'p.1', 'Someone Else', 'portrait.pilot.04');
    if (!again.ok) throw new Error(again.detail);
    expect(again.value.duplicate).toBe(true);
    expect(again.value.state).toBe(first.value.state);
    const same = set(first.value.state, 'p.2', 'Teo Varela', 'portrait.pilot.03');
    if (!same.ok) throw new Error(same.detail);
    expect(same.value.events).toEqual([]);
    expect(same.value.state.pilot).toBe(first.value.state.pilot);
  });

  it('waits while a conversation is open, like every command but the answer', () => {
    const s = { ...createNewGame(content), dialogue: { id: 'dialogue.brrk.first-contact', node: 'start' } };
    expect(set(s, 'p.1', 'Kit', 'portrait.pilot.02')).toMatchObject({ ok: false, code: 'in-dialogue' });
  });

  it('the same pilot from the same commands, every time (deterministic)', () => {
    const run = (): GameState => {
      let s = createNewGame(content);
      for (const [i, [n, p]] of ([['Ines Calder', 'portrait.pilot.05'], ['Ash Okoro', 'portrait.pilot.11']] as const).entries()) {
        const r = set(s, `p.${i}`, n, p);
        if (!r.ok) throw new Error(r.detail);
        s = r.value.state;
      }
      return s;
    };
    expect(run()).toEqual(run());
  });

  it('shows on the title summary', () => {
    const r = set(createNewGame(content), 'p.1', 'Zofia Král', 'portrait.pilot.09');
    if (!r.ok) throw new Error(r.detail);
    expect(selectSaveSummary(content, r.value.state, null, 0).pilot).toEqual({ name: 'Zofia Král', portrait: 'portrait.pilot.09', title: null });
  });
});

describe('save schema 23: the pilot', () => {
  it('round-trips the pilot', () => {
    const r = set(createNewGame(content), 'p.1', "Bo O'Hare", 'portrait.pilot.12');
    if (!r.ok) throw new Error(r.detail);
    const d = decodeSave(encodeSave(r.value.state, 3, 1), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state).toEqual(r.value.state);
  });

  /** Dock Nine's rebuild as a port (M7-STATION-PILOT) drops the few untouched rocks it lifted out of its approaches on load. */
  const unlifted = (raw: Record<string, unknown>): unknown[] => {
    const lifted = new Set(liftedRocks(content, raw['sectorId'] as string).map((a) => a.id));
    return (raw['asteroids'] as { id: string }[]).filter((a) => !lifted.has(a.id));
  };
  it('a v22 save written by the 69e23f2 build (the onboarding, mining the first rock) loads with the default pilot and plays on', () => {
    const text = readFileSync(FIXTURE, 'utf8').trim();
    const raw = JSON.parse(JSON.parse(text).payload) as Record<string, unknown>;
    expect(raw['schemaVersion']).toBe(22);
    expect(raw['pilot']).toBeUndefined();
    expect(raw['cargo']).toEqual({ 'resource.ferrite-ore': 16 });
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    const s = d.value.state;
    expect(SAVE_SCHEMA_VERSION).toBe(39);
    expect(s.schemaVersion).toBe(39);
    expect(s.pilot).toEqual({ name: 'Kit Marrow', portrait: 'portrait.pilot.01', title: null, decal: null });
    // Everything else is the v22 save as written.
    expect(s.ship.spin).toBe(0); // v32: at rest (a v22 save never held a turn rate)
    expect({ ...s, docking: undefined, schemaVersion: 22, alliedWing: undefined, legacy: undefined, electives: undefined, livery: undefined, pilot: undefined, ship: { ...s.ship, spin: undefined }, fauna: (raw as Record<string, unknown>)['fauna'], systems: { ...s.systems, strafe: undefined, sigils: undefined, racks: undefined, pilotFire: undefined, volley: undefined, cradle: undefined, shots: undefined, nextShot: undefined }, openedSpots: undefined, spotFees: undefined, hostileLog: undefined, fireModes: undefined, hangar: s.hangar.map((sh) => ({ ...sh, openedSpots: undefined, spotFees: undefined, fireModes: undefined, livery: undefined })), markets: withoutNewListings(s.markets) }).toEqual({ ...raw, pilot: undefined, asteroids: unlifted(raw) });
    assertInvariants(content, s);
    // It plays on: mining continues, the pilot can be renamed, and it saves at the latest schema.
    let t = s;
    for (let i = 0; i < 90; i++) t = stepWorld(content, t, HOLD).state;
    expect(t.cargo['resource.ferrite-ore']!).toBeGreaterThan(16);
    const r = set(t, 'p.rename', 'Noor Kessler', 'portrait.pilot.06');
    if (!r.ok) throw new Error(r.detail);
    const again = decodeSave(encodeSave(r.value.state, 9, 2), content);
    if (!again.ok) throw new Error(again.detail);
    expect(again.value.state.pilot).toEqual({ name: 'Noor Kessler', portrait: 'portrait.pilot.06', title: null, decal: null });
  });

  it('refuses a save whose pilot is missing, malformed or breaks the name rule; a v22 save may not carry one', () => {
    const s = createNewGame(content);
    expect(decodeSave(forge(s, (raw) => delete raw['pilot']), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(forge(s, (raw) => (raw['pilot'] = { name: 'Kit' })), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(forge(s, (raw) => (raw['pilot'] = { name: 'Kit', portrait: 'portrait.pilot.01', pronoun: 'they' })), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(forge(s, (raw) => (raw['pilot'] = { name: 'Kit', portrait: 'not a portrait' })), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(forge(s, (raw) => (raw['pilot'] = { name: '', portrait: 'portrait.pilot.01' })), content)).toMatchObject({ ok: false, code: 'corrupt' });
    expect(decodeSave(forge(s, (raw) => (raw['pilot'] = { name: 'Kit!', portrait: 'portrait.pilot.01', title: null, decal: null })), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(forge(s, (raw) => (raw['pilot'] = { name: '  Kit', portrait: 'portrait.pilot.01', title: null, decal: null })), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(forge(s, (raw) => (raw['pilot'] = { name: 'x'.repeat(17), portrait: 'portrait.pilot.01', title: null, decal: null })), content)).toMatchObject({ ok: false, code: 'invalid' });
    expect(decodeSave(forge(s, (raw) => (raw['schemaVersion'] = 22), 22), content)).toMatchObject({ ok: false, code: 'corrupt' });
  });

  it('a face this build no longer lists falls back to the default face; the name stays', () => {
    const s = createNewGame(content);
    const d = decodeSave(forge(s, (raw) => (raw['pilot'] = { name: 'Juno Achebe', portrait: 'portrait.pilot.40', title: null, decal: null })), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state.pilot).toEqual({ name: 'Juno Achebe', portrait: 'portrait.pilot.01', title: null, decal: null });
  });
});
