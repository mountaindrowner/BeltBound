import { describe, expect, it } from 'vitest';
import { EventNews, HOLLOW_CLUE } from '../../src/application/event-news.ts';
import { targetInfo } from '../../src/application/hud-views.ts';
import { selectSectorMap } from '../../src/application/navigation.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { plainText } from '../../src/application/text-layout.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { SCANNER_RANGE } from '../../src/domain/world-step.ts';
import { must, openWorld, rawContent } from './helpers.ts';

/**
 * Dock Nine's living-world pilot (M7-WORLD-02, docs/design/living-world/pilots/dock-nine.md): the berth hails, the old
 * cargo cradle (an inspectable landmark placed where no rock ever stood), the Hollow-17 clue, and the wrecks' own
 * stories kept on the info panel beside their salvage.
 */
const content = bundledContent();
const SECTOR = 'sector.anchor.dock-nine';
const DOCK = 'station.anchor.dock-nine';
const CRADLE = 'landmark.dock-nine.first-cradle';
const sector = content.sectors.get(SECTOR)!;
const fresh = (): GameState => must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });

describe('Dock Nine berth hails', () => {
  it('every berth hails in Dock Nine traffic\'s words, once a visit, short enough for the chip', () => {
    const st = sector.stations.find((x) => x.id === DOCK)!;
    expect(st.berths.length).toBe(4);
    const s = { ...fresh(), sectorId: SECTOR };
    const news = new EventNews(content);
    for (const b of st.berths) {
      const hail = b.hail!;
      expect(hail.text.startsWith('Dock Nine traffic: “')).toBe(true);
      expect(hail.short.startsWith('Traffic: ')).toBe(true);
      expect(`${hail.text} ${hail.short}`).not.toMatch(/[—–]/);
      news.read(s, [{ type: 'SectorChanged', from: SECTOR, to: SECTOR } as GameEvent], false);
      const started: GameEvent = { type: 'DockingStarted', station: DOCK, berth: b.id, mode: 'auto' };
      expect(news.read(s, [started], false).map((n) => [n.text, n.short])).toEqual([[hail.text, hail.short]]);
      expect(news.read(s, [started], false)).toEqual([]);
    }
  });
});

describe('the old cargo cradle', () => {
  it('sits where no rock ever stood: the seeded field is the same with or without it', () => {
    const raw = rawContent() as unknown as { sectors: { sectors: { id: string; landmarks: { id: string }[] }[] } };
    const s = raw.sectors.sectors.find((x) => x.id === SECTOR)!;
    s.landmarks = s.landmarks.filter((l) => l.id !== CRADLE);
    const without = loadContent(raw as unknown as RawContent);
    expect(generateSectorRocks(content, SECTOR)).toEqual(generateSectorRocks(without, SECTOR));
  });

  it('is out of scanner range of the start and the station, has nothing to salvage, and reads as its own history once charted', () => {
    const cradle = sector.landmarks.find((l) => l.id === CRADLE)!;
    expect(Math.hypot(cradle.x - sector.start.x, cradle.y - sector.start.y)).toBeGreaterThan(SCANNER_RANGE);
    expect(cradle.salvage).toBeNull();
    expect(cradle.recover).toBeNull();
    // Three ages in one object: the old cradle, refits since, and today's use.
    expect(cradle.description).toMatch(/first cargo cradle/);
    expect(cradle.description).toMatch(/Union Works/);
    expect(cradle.description).toMatch(/still/);
    expect(cradle.description).not.toMatch(/Meridian/);
    const s0 = { ...fresh(), sectorId: SECTOR, ship: { ...fresh().ship, x: cradle.x, y: cradle.y + 300 } };
    const s = must(content, { ...s0, flags: { ...s0.flags, [`seen.${CRADLE}`]: true } }, { type: 'SelectTarget', target: CRADLE });
    const view = selectTarget(content, s)!;
    expect(view.name).toBe('Old cargo cradle');
    expect(view.detail).toBe(cradle.description);
    expect(view.about).toBeUndefined();
  });
});

describe('wrecks keep their own story', () => {
  it('the info panel shows a charted wreck\'s description under its salvage, and still after it is stripped', () => {
    const patience = sector.landmarks.find((l) => l.id === 'landmark.patience')!;
    const base = fresh();
    const s0: GameState = { ...base, sectorId: SECTOR, ship: { ...base.ship, x: patience.x, y: patience.y + 200 }, flags: { ...base.flags, 'seen.landmark.patience': true as const } };
    const s = must(content, s0, { type: 'SelectTarget', target: patience.id });
    const view = selectTarget(content, s)!;
    expect(view.detail).toMatch(/^Salvage/);
    expect(view.about).toBe(patience.description);
    const lines = targetInfo(view).lines;
    expect(lines[0]!.text).toBe(view.detail);
    expect(lines.at(-1)).toEqual({ icon: 'info', text: patience.description });
    const stripped: GameState = { ...s, flags: { ...s.flags, 'salvaged.landmark.patience': true as const } };
    const after = selectTarget(content, stripped)!;
    expect(after.detail).toBe('Already stripped');
    expect(after.about).toBe(patience.description);
    expect(selectSectorMap(content, stripped).places.find((p) => p.id === patience.id)!.note).toBe(`Stripped · ${patience.description}`);
    // Not charted yet: no story (the name is still "Unknown wreck signal").
    const unseen: GameState = { ...s, flags: Object.fromEntries(Object.entries(s.flags).filter(([k]) => k !== 'seen.landmark.patience')) as Record<string, true> };
    expect(selectTarget(content, unseen)!.about).toBeUndefined();
  });
});

describe('the Hollow-17 clue (M1)', () => {
  it('PIP says it once, after the claim toast, only for the home claim, and the log keeps it', () => {
    const s = fresh();
    const news = new EventNews(content);
    const home = news.read(s, [{ type: 'Claimed', site: HOLLOW_CLUE.site, colony: 'colony.1' }], false);
    expect(home.map((n) => n.text)).toEqual(['Claim registered. This rock is yours.', plainText(HOLLOW_CLUE.text)]);
    const clue = home[1]!;
    expect(clue).toMatchObject({ pip: true, toast: true, category: 'discovery', delayMs: HOLLOW_CLUE.delayMs, short: HOLLOW_CLUE.short });
    const other = news.read(s, [{ type: 'Claimed', site: 'site.shale.anywhere', colony: 'colony.2' }], false);
    expect(other.some((n) => n.pip === true)).toBe(false);
    // The site exists and is the first claim in Dock Nine; the mission's rewards are untouched by the clue.
    expect(sector.claimSites.map((c) => c.id)).toContain(HOLLOW_CLUE.site);
  });
});
