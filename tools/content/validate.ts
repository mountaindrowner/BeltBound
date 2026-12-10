/**
 * Game content validation (part of `npm run validate:content`): schemas and
 * cross references via the same loader the game uses at boot, plus checks
 * that every sprite the content names exists in the compiled art.
 */
import { readFileSync } from 'node:fs';
import { bundledContent } from '../../src/content/bundled.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { ROCK_FORMS } from '../../src/domain/rock-looks.ts';
import { buildArt } from '../art/lib/build.ts';
import { expectedHullArcs, HULL_ARCS_PATH } from '../art/hull-arcs.ts';
import { expectedHullTurning, HULL_TURNING_PATH } from '../art/hull-turning.ts';
import { mainMountProblems } from '../art/main-mounts.ts';
import { ENCOUNTER_PROPS, TRAFFIC_SPRITES } from '../../src/render/station-traffic.ts';

const errors: string[] = [];
let summary = '';
try {
  const content = bundledContent();
  const art = buildArt();
  const need = (id: string, where: string): void => {
    if (!art.sprites.has(id)) errors.push(`${where}: sprite ${id} is not produced by the art compiler`);
  };
  for (const hull of content.hulls.values()) need(hull.sprite, hull.id);
  // Gun and mining-emitter arcs are cast from the compiled hulls (M6-COMBAT-05): the tracked file must match the art.
  if (readFileSync(HULL_ARCS_PATH, 'utf8') !== expectedHullArcs(errors, art)) errors.push('content/hull-arcs.json differs from the art: run node tools/art/hull-arcs.ts');
  // Each hull's length and turn pivot are measured from the art too (M7-FLIGHT-TURN).
  if (readFileSync(HULL_TURNING_PATH, 'utf8') !== expectedHullTurning(errors, art)) errors.push('content/hull-turning.json differs from the art: run node tools/art/hull-turning.ts');
  // The main mounts are placed from the art too (M7-MAIN-GUNS): the plan, content/hulls.json and the recipes' anchors agree with it.
  errors.push(...mainMountProblems(art, errors));
  // Every look the rock rule can pick (src/domain/rock-looks.ts: three forms, plain and rich) for every size of every resource.
  for (const r of content.resources.values()) for (const size of ['small', 'medium', 'large']) for (const form of ROCK_FORMS) for (const rich of ['', '-rich']) need(`${r.asteroidSprite}.${size}${form === '' ? '' : `-${form}`}${rich}`, r.id);
  for (const sector of content.sectors.values()) {
    for (const s of sector.stations) need(s.sprite, s.id);
    for (const c of sector.contacts) need(c.sprite, c.id);
    for (const site of sector.claimSites) need(site.sprite, site.id);
    for (const l of sector.landmarks) need(l.sprite, l.id);
    if (sector.gates.length > 0) need('station.union.jump-gate', sector.id);
    const registry = art.json.get('registry.json') as { backgrounds: Record<string, unknown> } | undefined;
    if (!registry?.backgrounds[sector.background]) errors.push(`${sector.id}: background ${sector.background} is not produced by the art compiler`);
  }
  for (const b of content.buildings.values()) need(b.sprite, b.id);
  for (const d of content.drones.values()) need(d.sprite, d.id);
  // Sigils (M7-SIGILS-01): each one's HUD icon is a compiled icon sprite.
  for (const m of content.modules.values()) if (m.effects.sigil) need(`icon.hud.${m.effects.sigil.icon}.24`, m.id);
  for (const e of content.enemies.values()) need(e.sprite, e.id);
  // Set pieces: convoy freighters and any structure sprite are compiled art too.
  for (const c of content.scenarios.convoys.values()) for (const sh of c.ships) need(sh.sprite, `${c.id}/${sh.name}`);
  for (const d of content.scenarios.defences.values()) if (d.structure.sprite !== null) need(d.structure.sprite, d.id);
  need('building.union.claim-beacon', 'colony');
  // Station traffic and random encounters' props (M6-WORLD-02) are drawn by the renderer from these ids.
  for (const id of [...TRAFFIC_SPRITES, ...Object.values(ENCOUNTER_PROPS)]) need(id, 'station traffic');
  // Chapter 6 (M4-17b): vault consoles and seals are drawn by the renderer from these ids, open and shut.
  if (JSON.parse(readFileSync('content/vaults.json', 'utf8')).vaults.length > 0) for (const id of ['station.meridian.vault-console', 'station.meridian.vault-seal', 'station.meridian.vault-seal.open']) need(id, 'vaults');
  // Escort wings fly hull sprites; dormant expeditions (a system not built yet) are checked from the file itself.
  const expeditionFile = JSON.parse(readFileSync('content/expeditions.json', 'utf8')) as { expeditions: { id: string; escorts: { id: string; sprite: string }[] }[] };
  for (const x of expeditionFile.expeditions) for (const o of x.escorts) need(o.sprite, `${x.id}/${o.id}`);
  // Every face content/portraits.json promises exists in the compiled art (portraits come from art/pixellab/clean).
  const compiled = (art.json.get('registry.json') as { portraits?: Record<string, unknown> } | undefined)?.portraits ?? {};
  for (const p of content.portraits.values()) for (const e of p.expressions) if (p.portrait !== null && !compiled[`${p.portrait}.${e}`]) errors.push(`portraits: ${p.speaker} → ${p.portrait}.${e} is not produced by the art compiler`);
  // The player pilot portraits (M6-ART-PILOT) are listed apart from the speakers; they must be compiled too.
  const pilotList = (JSON.parse(readFileSync('content/portraits.json', 'utf8')) as { pilots?: { portrait: string; expressions: string[] }[] }).pilots ?? [];
  for (const p of pilotList) for (const e of p.expressions) if (!compiled[`${p.portrait}.${e}`]) errors.push(`portraits: pilot ${p.portrait}.${e} is not produced by the art compiler`);
  // Bespoke illustrations (M6-ART-WORLD): every backdrop, item illustration, plate and glyph font content/illustrations.json names is compiled.
  const reg = (art.json.get('registry.json') ?? {}) as { scenes?: Record<string, unknown>; items?: Record<string, unknown>; plates?: Record<string, unknown>; fonts?: Record<string, unknown> };
  const ill = content.illustrations;
  for (const [station, id] of ill.dockBackdrops) if (!reg.scenes?.[id]) errors.push(`illustrations: ${station} → ${id} is not produced by the art compiler`);
  for (const [resource, id] of ill.items) if (!reg.items?.[id]) errors.push(`illustrations: ${resource} → ${id} is not produced by the art compiler`);
  for (const [species, id] of ill.plates) if (!reg.plates?.[id]) errors.push(`illustrations: ${species} → ${id} is not produced by the art compiler`);
  for (const f of ill.fonts) if (!reg.fonts?.[f.font]) errors.push(`illustrations: font ${f.font} is not produced by the art compiler`);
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
  summary = `${content.resources.size} resources, ${content.modules.size} modules, ${content.hulls.size} hulls, ${content.sectors.size} sectors in ${content.systems.size} systems, ${content.dialogues.size} dialogues, ${content.buildings.size} buildings, ${content.recipes.size} recipes, ${content.drones.size} drones, ${content.contractTemplates.size} contract templates, ${content.factions.size} factions, ${content.tutorialSteps.length} tutorial steps, ${content.lessons.length} lessons, ${content.portraits.size} portrait speakers`;
} catch (error) {
  errors.push(error instanceof Error ? error.message : String(error));
}

if (errors.length > 0) {
  console.error(`validate:content (game data) failed:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`validate:content (game data) ok — ${summary}`);
