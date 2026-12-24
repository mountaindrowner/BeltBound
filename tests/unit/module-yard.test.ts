import { describe, expect, it } from 'vitest';
import { checksum, decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content, ModulePlanDef } from '../../src/domain/content-types.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { jobTicks, moduleQuote } from '../../src/domain/shipyard.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, cmd, rawContent } from '../integration/helpers.ts';
import { atYard, finale, giveStorage, yardOf } from './endgame-helpers.ts';

/**
 * Module manufacture (M8-ENDGAME E1a, src/domain/shipyard.ts; plan §8.1): QueueModule at a claim's shipyard takes a
 * module plan's materials from storage and its credits, works its active seconds, and puts the module in the locker;
 * CancelYardJob gives everything back. Refusals for every reason, and a save holding a module job.
 */
const base = bundledContent();
const MODULE = [...base.modules.values()].find((m) => m.slotType !== 'weapon' && m.edition === 'standard')!.id;
const PLAN: ModulePlanDef = { id: 'plan.module.test-core', module: MODULE, materials: { 'resource.ferrite-plates': 4, 'resource.glass': 2 }, credits: 1500, seconds: 20, requires: { flag: 'blueprint.test-core', lockedText: 'Needs the test blueprint' } };
const content: Content = { ...base, shipyard: { ...base.shipyard, modules: new Map([[PLAN.id, PLAN]]) } };
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;

const exec = (s: GameState, body: Record<string, unknown>) => applyCommand(content, s, cmd(body as never));
function ready(): GameState {
  const s = atYard(content);
  return giveStorage(content, { ...s, flags: { ...s.flags, 'blueprint.test-core': true } }, PLAN.materials);
}
const jobsOf = (s: GameState) => s.colonies[0]!.buildings.find((b) => b.id === yardOf(s))!.yard!.jobs;

describe('QueueModule', () => {
  it('queues: the materials leave storage, the credits leave you, a module job waits in the yard', () => {
    const s = ready();
    expect(jobsOf(s)).toEqual([]);
    const q = moduleQuote(content, s, s.colonies[0]!, yardOf(s), PLAN.id)!;
    expect(q).toMatchObject({ credits: 1500, seconds: 20, voucher: null, blocker: null });
    const r = exec(s, { type: 'QueueModule', building: yardOf(s), plan: PLAN.id });
    if (!r.ok) throw new Error(r.detail);
    const next = r.value.state;
    expect(s.credits - next.credits).toBe(q.credits);
    expect(next.colonies[0]!.storage['resource.ferrite-plates'] ?? 0).toBe((s.colonies[0]!.storage['resource.ferrite-plates'] ?? 0) - 4);
    const [job] = jobsOf(next);
    expect(job).toMatchObject({ kind: 'module', plan: PLAN.id, hull: MODULE, ship: null, voucher: null, credits: 1500, progress: 0, reserved: PLAN.materials });
    expect(r.value.events).toContainEqual(expect.objectContaining({ type: 'YardQueued', kind: 'module', hull: MODULE, credits: 1500 }));
    expect(jobTicks(content, job!)).toBe(20 * 30);
    assertInvariants(content, next);
  });

  it('refuses: no claim, out of reach, a bad command, an unknown plan, locked, short of storage or credits', () => {
    const fresh = createNewGame(content);
    expect(exec(fresh, { type: 'QueueModule', building: 'b', plan: PLAN.id })).toMatchObject({ ok: false, code: 'no-colony' });
    expect(exec(finale(content), { type: 'QueueModule', building: 'b', plan: PLAN.id })).toMatchObject({ ok: false, code: 'out-of-range' });
    const s = ready();
    const yard = yardOf(s);
    expect(exec(s, { type: 'QueueModule', building: yard, plan: 7 })).toMatchObject({ ok: false, code: 'bad-command' });
    expect(exec(s, { type: 'QueueModule', building: yard, plan: 'plan.module.nothing' })).toMatchObject({ ok: false, code: 'plan-unknown' });
    expect(exec(s, { type: 'QueueModule', building: 'building.nothing', plan: PLAN.id })).toMatchObject({ ok: false, code: 'yard-missing' });
    const locked = { ...s, flags: { ...s.flags, 'blueprint.test-core': false as never } };
    expect(exec(locked, { type: 'QueueModule', building: yard, plan: PLAN.id })).toMatchObject({ ok: false, code: 'yard-blocked', detail: 'Needs the test blueprint' });
    expect(exec({ ...s, credits: 1499 }, { type: 'QueueModule', building: yard, plan: PLAN.id })).toMatchObject({ ok: false, code: 'yard-blocked' });
    const empty = { ...s, colonies: [{ ...s.colonies[0]!, storage: {} }] };
    expect(exec(empty, { type: 'QueueModule', building: yard, plan: PLAN.id })).toMatchObject({ ok: false, code: 'yard-blocked' });
    // A building that is not a shipyard.
    const other = s.colonies[0]!.buildings.find((b) => b.yard === null)!.id;
    expect(exec(s, { type: 'QueueModule', building: other, plan: PLAN.id })).toMatchObject({ ok: false, code: 'yard-missing' });
  });

  it('cancels: every material and credit comes back', () => {
    const s = ready();
    const r = exec(s, { type: 'QueueModule', building: yardOf(s), plan: PLAN.id });
    if (!r.ok) throw new Error(r.detail);
    const job = jobsOf(r.value.state)[0]!;
    const c = exec(r.value.state, { type: 'CancelYardJob', building: yardOf(s), job: job.id });
    if (!c.ok) throw new Error(c.detail);
    expect(c.value.state.credits).toBe(s.credits);
    expect(c.value.state.colonies[0]!.storage).toEqual(s.colonies[0]!.storage);
    expect(jobsOf(c.value.state)).toEqual([]);
  });

  it('completes in its active seconds: the module joins the locker; a save mid-job round-trips', () => {
    const s0 = ready();
    const r = exec(s0, { type: 'QueueModule', building: yardOf(s0), plan: PLAN.id });
    if (!r.ok) throw new Error(r.detail);
    let s = r.value.state;
    const jobId = jobsOf(s)[0]!.id;
    const events: GameEvent[] = [];
    // Half way: still in the yard, and a save holds the job.
    for (let i = 0; i < 300; i++) s = stepWorld(content, s, HOLD).state;
    expect(jobsOf(s)[0]!.progress).toBeGreaterThan(0);
    const d = decodeSave(encodeSave(s, 1, 0, content), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state).toEqual(s);
    const instance = `module-instance.${s.nextInstance}`;
    for (let i = 0; i < 400 && jobsOf(s).length > 0; i++) {
      const out = stepWorld(content, s, HOLD);
      s = out.state;
      events.push(...out.events);
    }
    expect(jobsOf(s)).toEqual([]);
    expect(s.modules[instance]).toBe(MODULE);
    expect(s.nextInstance).toBe(r.value.state.nextInstance + 1);
    expect(events).toContainEqual({ type: 'ModuleManufactured', site: s.colonies[0]!.site, job: jobId, module: MODULE, instance });
    expect(events.some((e) => e.type === 'HullManufactured')).toBe(false);
    assertInvariants(content, s);
  });

  it('a saved module job naming a plan this build does not have is refused', () => {
    const s = ready();
    const r = exec(s, { type: 'QueueModule', building: yardOf(s), plan: PLAN.id });
    if (!r.ok) throw new Error(r.detail);
    const text = encodeSave(r.value.state, 1, 0, content);
    expect(decodeSave(text, base)).toMatchObject({ ok: false, detail: 'a module job names the wrong plan' });
    const envelope = JSON.parse(text) as { payload: string };
    const body = envelope.payload.replace(`"hull":"${MODULE}"`, '"hull":"module.nothing"');
    expect(decodeSave(JSON.stringify({ ...envelope, payload: body, checksum: checksum(body) }), content)).toMatchObject({ ok: false, detail: 'a module job names the wrong plan' });
  });
});

describe('content/shipyard.json module plans', () => {
  it('the four legacy plans ship (B2), each locked behind its blueprint flag; the loader refuses a bad plan', () => {
    expect([...base.shipyard.modules.values()].map((p) => [p.id, p.module, p.requires?.flag])).toEqual(['legacy-core', 'resonance-cutter', 'meridian-plating', 'lattice-booster'].map((m) => [`plan.module.${m}`, base.shipyard.modules.get(`plan.module.${m}`)!.module, `blueprint.plan.module.${m}`]));
    const raw = rawContent() as ReturnType<typeof rawContent> & { shipyard: Record<string, unknown> };
    const bad = (modules: unknown[]): boolean => {
      try {
        loadContent({ ...raw, shipyard: { ...raw.shipyard, modules } });
        return false;
      } catch {
        return true;
      }
    };
    const ok = { id: 'plan.module.x', module: MODULE, materials: { 'resource.glass': 2 }, credits: 100, seconds: 30, requires: null };
    expect(bad([ok])).toBe(false);
    expect(bad([{ ...ok, module: 'module.nothing' }])).toBe(true);
    expect(bad([{ ...ok, materials: { 'resource.nothing': 2 } }])).toBe(true);
    expect(bad([{ ...ok, materials: {} }])).toBe(true);
    expect(bad([{ ...ok, seconds: 5 }])).toBe(true);
    expect(bad([{ ...ok, credits: -1 }])).toBe(true);
    expect(bad([ok, { ...ok, id: 'plan.module.y' }])).toBe(true); // one plan per module
    expect(bad([{ ...ok, id: 'plan.hull.union.kestrel' }])).toBe(true); // shares an id with a hull plan
  });
});
