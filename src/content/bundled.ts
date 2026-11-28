import buildings from '../../content/buildings.json' with { type: 'json' };
import contracts from '../../content/contracts.json' with { type: 'json' };
import factions from '../../content/factions.json' with { type: 'json' };
import fleet from '../../content/fleet.json' with { type: 'json' };
import languages from '../../content/languages.json' with { type: 'json' };
import enemies from '../../content/enemies.json' with { type: 'json' };
import systems from '../../content/systems.json' with { type: 'json' };
import drones from '../../content/drones.json' with { type: 'json' };
import recipes from '../../content/recipes.json' with { type: 'json' };
import brrk from '../../content/dialogues/brrk-first-contact.json' with { type: 'json' };
import hulls from '../../content/hulls.json' with { type: 'json' };
import modules from '../../content/modules.json' with { type: 'json' };
import newGame from '../../content/new-game.json' with { type: 'json' };
import resources from '../../content/resources.json' with { type: 'json' };
import sectors from '../../content/sectors.json' with { type: 'json' };
import tutorial from '../../content/tutorial.json' with { type: 'json' };
import type { Content } from '../domain/content-types.ts';
import { loadContent } from './load.ts';

/** The content shipped inside the app bundle, validated on first use. */
let cached: Content | null = null;
export function bundledContent(): Content {
  cached ??= loadContent({ resources, modules, hulls, sectors, dialogues: [brrk], buildings, recipes, drones, enemies, contracts, factions, fleet, languages, systems, tutorial, newGame });
  return cached;
}
