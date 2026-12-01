import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Mission, journal, contract and expedition words (M6-TEXT-04a, narrative/passes/2026-12-01-missions.md). These
// surfaces show their text as written: the journal's summary, stage, objectives and reward, the HUD objective line,
// the map's labels, the Jobs tab and the Expedition tab render no layout markup (no `[[REFERENCES]]`, no line or page
// breaks), so none may appear. No em dashes anywhere (owner rule), and a journal summary stays within the house
// voice's 50 words.

const root = new URL('../../content/', import.meta.url);
const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, root), 'utf8')) as T;

interface Objective { readonly id: string; readonly text: string; readonly short?: string }
interface Route { readonly id: string; readonly text: string; readonly short?: string }
interface Stage { readonly id: string; readonly text: string; readonly objectives: readonly Objective[]; readonly routes?: readonly Route[] }
interface Mission { readonly id: string; readonly title: string; readonly summary: string; readonly rewardText: string; readonly stages: readonly Stage[] }

function shownText(): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [];
  for (const m of read<{ missions: Mission[] }>('missions.json').missions) {
    out.push({ where: `${m.id} title`, text: m.title }, { where: `${m.id} summary`, text: m.summary }, { where: `${m.id} rewardText`, text: m.rewardText });
    for (const st of m.stages) {
      out.push({ where: `${m.id}/${st.id} stage`, text: st.text });
      for (const r of st.routes ?? []) out.push({ where: `${m.id}/${st.id}/${r.id} route`, text: r.text }, ...(r.short ? [{ where: `${m.id}/${st.id}/${r.id} route short`, text: r.short }] : []));
      for (const o of st.objectives) out.push({ where: `${m.id}/${st.id}/${o.id}`, text: o.text }, ...(o.short ? [{ where: `${m.id}/${st.id}/${o.id} short`, text: o.short }] : []));
    }
  }
  for (const t of read<{ templates: { id: string; name: string; brief: string }[] }>('contracts.json').templates) out.push({ where: `${t.id} name`, text: t.name }, { where: `${t.id} brief`, text: t.brief });
  const x = read<{ expeditions: { id: string; name: string; description: string; manifest: { id: string; text: string }[]; events: { text: string }[]; haul: { checkpoints: { text: string }[] }; escorts: { id: string; name: string; description: string }[] }[] }>('expeditions.json');
  for (const e of x.expeditions) {
    out.push({ where: `${e.id} name`, text: e.name }, { where: `${e.id} description`, text: e.description });
    for (const l of e.manifest) out.push({ where: `${e.id} manifest ${l.id}`, text: l.text });
    e.events.forEach((ev, i) => out.push({ where: `${e.id} event ${i}`, text: ev.text }));
    e.haul.checkpoints.forEach((c, i) => out.push({ where: `${e.id} checkpoint ${i}`, text: c.text }));
    for (const o of e.escorts) out.push({ where: `${o.id} name`, text: o.name }, { where: `${o.id} description`, text: o.description });
  }
  return out;
}

describe('mission and journal text follows the writing rules (M6-TEXT-04a)', () => {
  const lines = shownText();

  it('reads every mission, contract and expedition line', () => {
    expect(lines.length).toBeGreaterThan(400);
  });

  it('has no em dashes, and no markup or line breaks on surfaces that show text as written', () => {
    const bad = lines.filter((l) => /—|\[\[|\]\]|\n/.test(l.text)).map((l) => l.where);
    expect(bad).toEqual([]);
  });

  it('keeps every journal summary within 50 words', () => {
    const long = read<{ missions: Mission[] }>('missions.json').missions.filter((m) => m.summary.trim().split(/\s+/).length > 50).map((m) => m.id);
    expect(long).toEqual([]);
  });
});
