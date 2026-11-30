import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { audioManifest, cueDuration } from '../../src/audio/manifest.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { contrast, glassDarkening } from '../../src/content/monitors.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { rawContent } from '../integration/helpers.ts';

/**
 * Cockpit monitor themes (M6-UI-CRT-01, content/monitors.json): every hull and station gets a screen, the starter
 * Kestrel the patched-up CRT, the ladder runs from cheap to expensive, colours come from the art palette, text keeps
 * its contrast, the opening is short and its clatter is a real, short UI cue.
 */

const content = bundledContent();
const m = content.monitors;
const rank = (hull: string): number => m.themes.get(m.byHull.get(hull)!)!.rank;

type Raw = { themes: Record<string, unknown>[]; hulls: Record<string, unknown>[]; stations: Record<string, unknown>[] };
const monitorsRaw = (): Raw => JSON.parse(readFileSync('content/monitors.json', 'utf8')) as Raw;
const withMonitors = (edit: (r: Raw) => void): ReturnType<typeof rawContent> => {
  const r = monitorsRaw();
  edit(r);
  return { ...rawContent(), monitors: r };
};

describe('monitor themes', () => {
  it('has four to five themes on a ladder from patched-up CRT to holo-glass', () => {
    const themes = [...m.themes.values()].sort((a, b) => a.rank - b.rank);
    expect(themes.length).toBeGreaterThanOrEqual(4);
    expect(themes.length).toBeLessThanOrEqual(5);
    expect(themes[0]!.id).toBe('monitor.patched-crt');
    expect(themes.at(-1)!.id).toBe('monitor.holo-glass');
    // The old tubes have the scanlines and the flicker; the top of the ladder is clean glass.
    expect(themes[0]!.screen.scanlines).not.toBeNull();
    expect(themes[0]!.screen.flicker).toBeGreaterThan(0);
    expect(themes.at(-1)!.screen.scanlines).toBeNull();
    expect(themes.at(-1)!.screen.flicker).toBe(0);
    for (let i = 1; i < themes.length; i++) expect(themes[i]!.screen.curve <= themes[0]!.screen.curve, themes[i]!.id).toBe(true);
  });

  it('every hull and station has a screen; the starter Kestrel has the patched-up CRT', () => {
    for (const h of content.hulls.keys()) expect(m.themes.has(m.byHull.get(h) ?? ''), h).toBe(true);
    for (const s of content.sectors.values()) for (const st of s.stations) expect(m.themes.has(m.byStation.get(st.id) ?? ''), st.id).toBe(true);
    expect(createNewGame(content).hullId).toBe('hull.union.kestrel');
    expect(m.byHull.get('hull.union.kestrel')).toBe('monitor.patched-crt');
    // Every theme is used by some hull or station.
    const used = new Set([...m.byHull.values(), ...m.byStation.values()]);
    for (const t of m.themes.keys()) expect(used.has(t), t).toBe(true);
  });

  it('follows maker, class and price: hand-built cheap at the bottom, capital bridges and old glass at the top', () => {
    expect(m.byHull.get('hull.ragline.gnat')).toBe('monitor.patched-crt');
    expect(m.byHull.get('hull.ragline.chimera')).toBe('monitor.workhorse');
    expect(m.byHull.get('hull.meridian.reliquary')).toBe('monitor.holo-glass');
    expect(m.byHull.get('hull.helix.dominion')).toBe('monitor.holo-glass');
    expect(m.byHull.get('hull.union.worldbreaker')).toBe('monitor.corporate');
    // Within one maker that the price tiers decide, a dearer hull never has an older screen.
    for (const maker of ['vela-dynamics', 'helix-forge']) {
      const hulls = [...content.hulls.values()].filter((h) => h.manufacturer === maker && h.class !== 'C').sort((a, b) => a.price - b.price);
      for (let i = 1; i < hulls.length; i++) expect(rank(hulls[i]!.id) >= rank(hulls[i - 1]!.id), `${hulls[i]!.id} after ${hulls[i - 1]!.id}`).toBe(true);
    }
    // Docked at Freeport the terminal is patched together; the Helix Gate shows off.
    expect(m.byStation.get('station.drift.freeport')).toBe('monitor.patched-crt');
    expect(m.byStation.get('station.kepler.helix-gate')).toBe('monitor.holo-glass');
    expect(m.byStation.get('station.anchor.dock-nine')).toBe('monitor.workhorse');
  });

  it('keeps text readable through the glass: 7:1 for text, 4.5:1 for secondary text, warnings and accent text', () => {
    for (const t of m.themes.values()) {
      const k = glassDarkening(t);
      expect(k).toBeGreaterThan(0.7);
      expect(contrast(t.palette.text, t.palette.screen, k), t.id).toBeGreaterThanOrEqual(7);
      for (const c of [t.palette.dim, t.palette.bright, t.palette.warn]) expect(contrast(c, t.palette.screen, k), `${t.id} ${c}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t.palette.dim, t.palette.panel, k), t.id).toBeGreaterThanOrEqual(4.5);
    }
    // The WCAG formula itself: black on white is 21:1, a colour on itself 1:1.
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrast('#435A73', '#435A73')).toBe(1);
  });

  it('uses only art palette colours', () => {
    const palette = JSON.parse(readFileSync('art/style/palette.json', 'utf8')) as { ramps: Record<string, string[]> };
    const colours = new Set(Object.values(palette.ramps).flat().map((c) => c.toUpperCase()));
    for (const t of m.themes.values()) for (const c of [...Object.values(t.palette), t.bezel.colour, t.bezel.light, t.bezel.shade, t.bezel.trim]) expect(colours.has(c.toUpperCase()), `${t.id} ${c}`).toBe(true);
  });

  it('opens within 400 ms and closes within 200 ms, with a short, quiet UI clatter on the effects group', () => {
    const cues = new Map(audioManifest().cues.map((c) => [c.id, c]));
    for (const t of m.themes.values()) {
      expect(t.boot.ms).toBeLessThanOrEqual(400);
      expect(t.close.ms).toBeLessThanOrEqual(200);
      const cue = cues.get(t.boot.cue);
      expect(cue, t.boot.cue).toBeDefined();
      expect(cue!.ui).toBe(true);
      expect(cue!.group).toBe('effects');
      expect(cueDuration(cue!)).toBeLessThanOrEqual(0.4);
      expect(cue!.sample).toBeUndefined();
    }
    // The tube's clatter is keys: several click layers at uneven intervals, not one steady tick.
    const crt = cues.get(m.themes.get('monitor.patched-crt')!.boot.cue)!;
    const clicks = crt.layers.filter((l) => l.kind === 'clicks');
    expect(clicks.length).toBeGreaterThanOrEqual(2);
    expect(new Set(clicks.map((l) => (l.kind === 'clicks' ? l.interval : 0))).size).toBe(clicks.length);
  });
});

describe('monitor validation', () => {
  it('rejects low contrast, unknown references, a missing catch-all and dead rules, with every problem listed', () => {
    const bad = withMonitors((r) => {
      (r.themes[0]!['palette'] as Record<string, string>)['text'] = '#47596B';
      r.hulls.unshift({ note: 'a rule for nobody', theme: 'monitor.nope', hulls: ['hull.nope'], manufacturers: ['nobody-works'] });
      r.hulls.pop();
      r.stations.unshift({ note: 'wrong faction', theme: 'monitor.workhorse', factions: ['faction.nope'] });
    });
    expect(() => loadContent(bad)).toThrow(/patched-crt: text contrast[\s\S]*hull rule 1: unknown theme monitor\.nope[\s\S]*unknown hull\.nope[\s\S]*no hull is made by nobody-works[\s\S]*station rule 1: unknown faction\.nope[\s\S]*last hull rule must match anything[\s\S]*hull rule 1 \("a rule for nobody"\) is never reached[\s\S]*station rule 1 \("wrong faction"\) is never reached/);
  });

  it('rejects an opening longer than 400 ms and a shared rank, and loads without the file (the plain frame)', () => {
    expect(() => loadContent(withMonitors((r) => ((r.themes[0]!['boot'] as Record<string, unknown>)['ms'] = 600)))).toThrow();
    expect(() => loadContent(withMonitors((r) => (r.themes[1]!['rank'] = 1)))).toThrow(/two themes share a rank/);
    const plain = loadContent({ ...rawContent(), monitors: undefined });
    expect(plain.monitors.themes.size).toBe(0);
    expect(plain.monitors.byHull.size).toBe(0);
  });
});
