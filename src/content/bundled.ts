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
import ivoHollow from '../../content/dialogues/ivo-hollow-17.json' with { type: 'json' };
import ivoRegistered from '../../content/dialogues/ivo-registered.json' with { type: 'json' };
import maraHail from '../../content/dialogues/mara-hail.json' with { type: 'json' };
import maraJob from '../../content/dialogues/mara-empty-rock.json' with { type: 'json' };
import pipNext from '../../content/dialogues/pip-next-steps.json' with { type: 'json' };
import ivoDroneBay from '../../content/dialogues/ivo-drone-bay.json' with { type: 'json' };
import ivoDronesWorking from '../../content/dialogues/ivo-drones-working.json' with { type: 'json' };
import brrkEmber from '../../content/dialogues/brrk-ember-run.json' with { type: 'json' };
import tikkEmber from '../../content/dialogues/tikk-ember-run.json' with { type: 'json' };
import doryStranded from '../../content/dialogues/dory-stranded.json' with { type: 'json' };
import maraSeat from '../../content/dialogues/mara-second-seat.json' with { type: 'json' };
import maraShipment from '../../content/dialogues/mara-first-shipment.json' with { type: 'json' };
import sorrelHarbour from '../../content/dialogues/sorrel-harbourmaster.json' with { type: 'json' };
import vessBroker from '../../content/dialogues/vess-salvage-broker.json' with { type: 'json' };
import kadeArmada from '../../content/dialogues/kade-armada.json' with { type: 'json' };
import missions from '../../content/missions.json' with { type: 'json' };
import supplies from '../../content/supplies.json' with { type: 'json' };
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
  cached ??= loadContent({ resources, modules, hulls, sectors, dialogues: [brrk, pipNext, maraHail, maraJob, ivoHollow, ivoRegistered, ivoDroneBay, ivoDronesWorking, brrkEmber, tikkEmber, doryStranded, maraSeat, maraShipment, sorrelHarbour, vessBroker, kadeArmada], buildings, recipes, drones, enemies, contracts, factions, fleet, languages, systems, tutorial, missions, supplies, newGame });
  return cached;
}
