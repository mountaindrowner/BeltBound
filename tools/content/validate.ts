/**
 * Game content validation (part of `npm run validate:content`): schemas and
 * cross references via the same loader the game uses at boot, plus checks
 * that every sprite the content names exists in the compiled art.
 */
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { buildArt } from '../art/lib/build.ts';

const errors: string[] = [];
let summary = '';
try {
  const content = bundledContent();
  const art = buildArt();
  const need = (id: string, where: string): void => {
    if (!art.sprites.has(id)) errors.push(`${where}: sprite ${id} is not produced by the art compiler`);
  };
  for (const hull of content.hulls.values()) need(hull.sprite, hull.id);
  for (const r of content.resources.values()) for (const size of ['small', 'medium', 'large']) need(`${r.asteroidSprite}.${size}`, r.id);
  for (const sector of content.sectors.values()) {
    for (const s of sector.stations) need(s.sprite, s.id);
    for (const c of sector.contacts) need(c.sprite, c.id);
    for (const site of sector.claimSites) need(site.sprite, site.id);
  }
  for (const b of content.buildings.values()) need(b.sprite, b.id);
  for (const d of content.drones.values()) need(d.sprite, d.id);
  need('building.union.claim-beacon', 'colony');
  const state = createNewGame(content);
  const sector = content.sectors.get(state.sectorId)!;
  if (state.asteroids.length < sector.fixedAsteroids.length + sector.field.count) errors.push(`${sector.id}: only ${state.asteroids.length} asteroids could be placed`);
  // Every module on sale must be affordable from play and fit some slot of the starting hull.
  const hull = content.hulls.get(state.hullId)!;
  for (const station of sector.stations) {
    for (const id of station.moduleShop) {
      const m = content.modules.get(id)!;
      if (!hull.slots.some((s) => s.type === m.slotType)) errors.push(`${id}: no slot on ${hull.id} accepts it`);
      if (m.power > hull.base.power) errors.push(`${id}: can never be powered by ${hull.id}`);
    }
  }
  summary = `${content.resources.size} resources, ${content.modules.size} modules, ${content.hulls.size} hulls, ${content.sectors.size} sectors, ${content.dialogues.size} dialogues, ${content.buildings.size} buildings, ${content.recipes.size} recipes, ${content.drones.size} drones, ${content.tutorialSteps.length} tutorial steps`;
} catch (error) {
  errors.push(error instanceof Error ? error.message : String(error));
}

if (errors.length > 0) {
  console.error(`validate:content (game data) failed:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`validate:content (game data) ok — ${summary}`);
