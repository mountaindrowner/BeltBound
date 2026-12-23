import { describe, expect, it } from 'vitest';
import { EventNews } from '../../src/application/event-news.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { must, openWorld } from './helpers.ts';

// Banda's and Varga's docking hails (station batch 1 words, wired 2026-12-11, candidate) and Sorrel's at the Freeport
// (station batch 3 words, wired M7-WORLD-05) and Quill's at Farwatch Lab (station batch 5 words, wired M7-WORLD-08):
// once a visit per line, as the docking starts; the log keeps the whole line, the toast the short one.
const content = bundledContent();

function inSector(sector: string): GameState {
  const s0 = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  return enterSector(content, s0, sector, 0, 600, 0, []);
}

const PORTS = [
  { sector: 'sector.kepler.ore-crown', station: 'station.kepler.crown-watch', speaker: 'Banda: ', berths: ['bay-one', 'bay-two', 'shelf-berth', 'far-clamp'] },
  { sector: 'sector.kepler.narrow-crossing', station: 'station.kepler.crossing-customs', speaker: 'Varga: ', berths: ['lane', 'boom'] },
  { sector: 'sector.drift.freeport', station: 'station.drift.freeport', speaker: 'Sorrel: ', berths: ['spar-1', 'spar-2', 'spar-3', 'spar-5', 'spar-6', 'spar-7', 'spar-8', 'spar-9', 'spar-10', 'spar-11', 'spar-12', 'spar-13', 'port-hold', 'starboard-hold', 'yoke', 'stern-bollards'] },
  { sector: 'sector.nacre.farwatch', station: 'station.nacre.farwatch-lab', speaker: 'Quill: ', berths: ['cradle-1', 'cradle-2', 'cradle-3', 'cradle-4', 'padded-bay', 'standoff'] },
];

describe('station hails at Crown Watch, Crossing Customs, the Freeport and Farwatch Lab', () => {
  for (const port of PORTS) {
    it(`${port.station}: every berth hails, once a visit, with its berth named`, () => {
      const st = content.sectors.get(port.sector)!.stations.find((x) => x.id === port.station)!;
      const s = inSector(port.sector);
      const news = new EventNews(content);
      const started = (b: string): GameEvent => ({ type: 'DockingStarted', station: st.id, berth: b, mode: 'auto' });
      for (const key of port.berths) {
        const b = st.berths.find((x) => x.id.endsWith(`.${key}`))!;
        const hail = b.hail!;
        expect(hail.text.startsWith(port.speaker)).toBe(true);
        expect(hail.short.startsWith(port.speaker)).toBe(true);
        expect(`${hail.text} ${hail.short}`.includes(String.fromCharCode(0x2014))).toBe(false);
        if (port.station.endsWith('crown-watch')) expect(hail.text).toContain(`. ${b.name}. `);
        if (port.station.endsWith('freeport')) expect(hail.text).toMatch(new RegExp(`\\. ${b.name} (is|are) free\\. `));
        if (port.station.endsWith('farwatch-lab')) expect(hail.text.startsWith(`Quill: “Farwatch Lab. ${b.name}. `)).toBe(true);
        news.read(s, [{ type: 'SectorChanged', from: port.sector, to: port.sector } as GameEvent], false);
        expect(news.read(s, [started(b.id)], false).map((n) => [n.text, n.short])).toEqual([[hail.text, hail.short]]);
        expect(news.read(s, [started(b.id)], false)).toEqual([]);
      }
    });
  }
});
