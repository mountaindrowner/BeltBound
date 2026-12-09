import { describe, expect, it } from 'vitest';
import { actionsHeld, bindable, codeLabel, DEFAULT_BINDINGS, groupsFor, parseAimMode, parseBindings, rebind, serializeBindings, unbind, type FireBindings } from '../../src/application/bindings.ts';
import { armColour, RETICLE_COLOURS, reticleRects } from '../../src/render/aim-reticle.ts';

/** Aim mode and fire bindings (M7-COMBAT-ACTIVE): device settings in the browser's store, parsed and persisted here. */
describe('fire bindings', () => {
  it('defaults to the owner\'s scheme: left click left guns, right click right guns, middle click or X all guns, F missiles', () => {
    expect(DEFAULT_BINDINGS).toEqual({ 'fire-left': ['Mouse0', null], 'fire-right': ['Mouse2', null], 'fire-all': ['Mouse1', 'KeyX'], 'fire-missiles': ['KeyF', null] });
    // No default takes a key the flight already uses (Space brakes, Q and R cast, E acts, Shift strafes).
    for (const slots of Object.values(DEFAULT_BINDINGS)) for (const c of slots) if (c !== null) expect(bindable(c)).toBe(true);
  });

  it('round-trips through the settings store', () => {
    const custom = rebind(rebind(DEFAULT_BINDINGS, 'fire-missiles', 1, 'Mouse4')!, 'fire-left', 1, 'KeyZ')!;
    expect(parseBindings(serializeBindings(custom))).toEqual(custom);
    expect(parseBindings(serializeBindings(DEFAULT_BINDINGS))).toEqual(DEFAULT_BINDINGS);
  });

  it('falls back to the defaults for anything unreadable, slot by slot, and never binds one control twice', () => {
    expect(parseBindings(null)).toEqual(DEFAULT_BINDINGS);
    expect(parseBindings('not json')).toEqual(DEFAULT_BINDINGS);
    expect(parseBindings('[1,2]')).toEqual(DEFAULT_BINDINGS);
    const odd = parseBindings(JSON.stringify({ 'fire-left': ['Space', 'KeyZ'], 'fire-right': ['KeyZ', 7], 'fire-all': 'x', 'fire-missiles': ['KeyF', 'Mouse9'] }));
    expect(odd).toEqual({ 'fire-left': [null, 'KeyZ'], 'fire-right': [null, null], 'fire-all': ['Mouse1', 'KeyX'], 'fire-missiles': ['KeyF', null] });
  });

  it('rebinds a slot, moving a control off any other action, and refuses keys the flight uses', () => {
    const moved = rebind(DEFAULT_BINDINGS, 'fire-missiles', 0, 'Mouse2')!;
    expect(moved['fire-missiles']).toEqual(['Mouse2', null]);
    expect(moved['fire-right']).toEqual([null, null]);
    for (const reserved of ['Space', 'KeyW', 'KeyQ', 'KeyR', 'KeyE', 'ShiftLeft', 'Escape', 'Enter']) expect(rebind(DEFAULT_BINDINGS, 'fire-all', 1, reserved)).toBeNull();
    expect(rebind(DEFAULT_BINDINGS, 'fire-all', 1, 'NotAKey')).toBeNull();
    expect(unbind(DEFAULT_BINDINGS, 'fire-all', 1)['fire-all']).toEqual(['Mouse1', null]);
  });

  it('turns the controls held into the weapon groups held; nose guns answer either side', () => {
    const b: FireBindings = DEFAULT_BINDINGS;
    expect(groupsFor(actionsHeld(b, new Set(['Mouse0'])))).toEqual(['left', 'centre']);
    expect(groupsFor(actionsHeld(b, new Set(['Mouse2'])))).toEqual(['right', 'centre']);
    expect(groupsFor(actionsHeld(b, new Set(['Mouse0', 'Mouse2'])))).toEqual(['left', 'right', 'centre']);
    expect(groupsFor(actionsHeld(b, new Set(['KeyX'])))).toEqual(['left', 'right', 'centre']);
    // MISSILE is a press with its own command (M7-COMBAT-HANDSON), not a held group.
    expect(groupsFor(actionsHeld(b, new Set(['KeyF'])))).toEqual([]);
    expect(groupsFor(actionsHeld(b, new Set(['KeyW', 'Space'])))).toEqual([]);
  });

  it('reads the aim mode: Hands-on unless All automatic was chosen', () => {
    expect(parseAimMode('manual')).toBe('manual');
    expect(parseAimMode('auto')).toBe('auto');
    // Hands-on is the default since M7-COMBAT-HANDSON; an explicit All automatic pick is kept.
    expect(parseAimMode(null)).toBe('manual');
    expect(parseAimMode('MANUAL')).toBe('manual');
  });

  it('names controls plainly in the list', () => {
    expect([codeLabel('Mouse0'), codeLabel('Mouse2'), codeLabel('Mouse1'), codeLabel('KeyF'), codeLabel('Digit3'), codeLabel('ControlLeft'), codeLabel(null)]).toEqual(['Left click', 'Right click', 'Middle click', 'F', '3', 'Control Left', '']);
  });
});

describe('the manual-aim reticle (src/render/aim-reticle.ts)', () => {
  const mark = { group: 'left', guns: 1, bearing: 1, held: false, firing: false } as const;
  it('colours an arm by what its guns can do', () => {
    expect(armColour(undefined)).toBeNull();
    expect(armColour(mark)).toBe(RETICLE_COLOURS.bears);
    expect(armColour({ ...mark, bearing: 0 })).toBe(RETICLE_COLOURS.cannot);
    expect(armColour({ ...mark, bearing: 0, held: true })).toBe(RETICLE_COLOURS.blocked);
    expect(armColour({ ...mark, held: true, firing: true })).toBe(RETICLE_COLOURS.firing);
  });

  it('is whole pixels, each lit pixel on its rim; a firing arm is longer; the centre is coral on a hostile', () => {
    const rects = reticleRects([mark, { ...mark, group: 'right', firing: true }], true);
    for (const r of rects) expect([r.x, r.y, r.w, r.h].every(Number.isInteger)).toBe(true);
    const lit = rects.filter((r) => r.colour !== RETICLE_COLOURS.rim);
    const rims = rects.filter((r) => r.colour === RETICLE_COLOURS.rim);
    expect(lit).toHaveLength(5);
    expect(rims).toHaveLength(5);
    const left = lit.find((r) => r.x < 0 && r.y === 0)!;
    const right = lit.find((r) => r.x > 0 && r.y === 0)!;
    expect(right.w).toBe(left.w + 2);
    expect(lit.find((r) => r.x === 0 && r.y === 0)!.colour).toBe(RETICLE_COLOURS.onHostile);
    // No centre guns or missiles fitted: their arms are only dark stubs.
    expect(lit.filter((r) => r.colour === RETICLE_COLOURS.stub)).toHaveLength(2);
  });
});
