import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { applyEffects, objectiveStatus } from '../../src/domain/missions.ts';
import { encounterTaken } from '../../src/domain/encounters.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { NO_INPUT } from '../../src/domain/flight.ts';
import type { GameState } from '../../src/domain/state.ts';
import { vaultOf } from '../../src/domain/vaults.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { rawContent } from '../integration/helpers.ts';

/**
 * The two engine pieces the late side jobs added (M8-ENDGAME B1): an encounter objective's `taken` outcome (the ship
 * boarded or given up on terms, Broken Oath's capture route) and a vault whose sentries wake only on a surge (the ring's
 * last handshake, so Ghost in the Gate has a route without a fight). Deterministic, with the loader's refusals.
 */

const content = bundledContent();
const ESCORT = 'encounter.oath-escort';
const ECHO = 'vault.terminus.ring-echo';

type Raw = { vaults: { vaults: Record<string, unknown>[] }; missions: { missions: { id: string; stages: { id: string; routes?: { effects?: Record<string, unknown>[] }[]; effects?: Record<string, unknown>[] }[] }[] } };
const failsWith = (edit: (raw: Raw) => void): string => {
  const raw = rawContent() as unknown as Raw;
  edit(raw);
  try {
    loadContent(raw as unknown as RawContent);
  } catch (e) {
    return (e as Error).message;
  }
  return 'loaded';
};

describe('the taken outcome', () => {
  const flags = (f: Record<string, true>): GameState => ({ ...createNewGame(content), flags: f });
  it('is a capture or a surrender, never a wreck or a stand-down', () => {
    expect(encounterTaken(flags({ [`captured.${ESCORT}`]: true }), ESCORT)).toBe(true);
    expect(encounterTaken(flags({ [`surrendered.${ESCORT}`]: true }), ESCORT)).toBe(true);
    expect(encounterTaken(flags({ [`destroyed.${ESCORT}`]: true }), ESCORT)).toBe(false);
    expect(encounterTaken(flags({ [`stood-down.${ESCORT}`]: true }), ESCORT)).toBe(false);
    expect(encounterTaken(flags({ [`captured.encounter.other`]: true }), ESCORT)).toBe(false);
    expect(encounterTaken(flags({}), ESCORT)).toBe(false);
  });

  it('drives Broken Oath\'s capture objective, which a destroyed escort leaves open', () => {
    const capture = content.missions.get('mission.ch7.broken-oath')!.stages.find((st) => st.id === 'settle')!.objectives.find((o) => o.kind === 'encounter')!;
    expect(capture).toMatchObject({ encounter: ESCORT, outcome: 'taken' });
    const status = (f: Record<string, true>) => objectiveStatus(content, flags(f), { stage: 1, counts: {}, done: [], missed: [], startedTick: 0 }, capture).done;
    expect(status({ [`surrendered.${ESCORT}`]: true })).toBe(true);
    expect(status({ [`captured.${ESCORT}`]: true })).toBe(true);
    expect(status({ [`destroyed.${ESCORT}`]: true })).toBe(false);
  });

  it('is refused on an encounter whose ship leaves no hull to take', () => {
    const msg = failsWith((raw) => {
      const oath = raw.missions.missions.find((m) => m.id === 'mission.ch7.broken-oath')!;
      for (const st of oath.stages) for (const e of [...(st.effects ?? []), ...(st.routes ?? []).flatMap((r) => r.effects ?? [])]) if (e['type'] === 'encounter') e['enemy'] = 'enemy.meridian.sentry';
    });
    expect(msg).toMatch(/enemy\.meridian\.sentry leaves no hull to take/);
  });
});

describe('a vault that wakes on a surge', () => {
  /** In the ring's last handshake, armed, inside its radius and away from every console. */
  function inside(): GameState {
    const v = content.vaults.get(ECHO)!;
    let s = enterSector(content, createNewGame(content), 'sector.terminus.broken-gate', v.x, v.y, 0, []);
    s = applyEffects(content, s, [{ type: 'vault', vault: ECHO, action: 'arm' }], []);
    return { ...s, dockedAt: null, ship: { ...s.ship, x: v.x, y: v.y, vx: 0, vy: 0 } };
  }
  const sentries = (s: GameState) => s.encounter.wing.filter((e) => e.group?.startsWith(`vault:${ECHO}:`) === true);
  const tick = (s: GameState, n: number) => {
    let t = s;
    for (let i = 0; i < n; i++) t = stepWorld(content, t, NO_INPUT).state;
    return t;
  };

  it('keeps its sentries asleep while the ship is inside, until a console surges', () => {
    expect(content.vaults.get(ECHO)!.wake).toBe('surge');
    let s = tick(inside(), 90);
    expect(vaultOf(s, ECHO)?.status).toBe('armed');
    expect(sentries(s)).toEqual([]);
    s = { ...s, vaults: s.vaults.map((v) => (v.id === ECHO ? { ...v, surges: 1 } : v)) };
    s = tick(s, 3);
    expect(sentries(s)).toHaveLength(2);
  });

  it('defaults to waking on entry (every other vault), and the loader refuses a surge wake with no sentries or an unknown wake', () => {
    for (const v of content.vaults.values()) if (v.id !== ECHO) expect(v.wake, v.id).toBe('enter');
    expect(failsWith((raw) => {
      const v = raw.vaults.vaults.find((x) => x['id'] === ECHO)!;
      v['sentries'] = [];
    })).toMatch(/vault\.terminus\.ring-echo: wakes its sentries on a surge but has none/);
    expect(failsWith((raw) => {
      raw.vaults.vaults.find((x) => x['id'] === ECHO)!['wake'] = 'dawn';
    })).toMatch(/wake/);
  });
});
