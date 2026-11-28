import type { ContactDef, Content, EnemyDef, ResourceDef, SpeciesDef } from './content-types.ts';

/**
 * Sentient species vs creatures (masterplan v1.1 §10: "Nacre introduces sentient species vs non-sentient
 * creatures distinction"). Content (src/content/load.ts) already guarantees the rules: a contact's people are
 * sentient, a creature never is, and nothing a beam cuts comes from anything sentient. These helpers turn the
 * data into what a scanner says, for the target card and for chapter 6's organism scanning.
 */

/** What a scan says about one species: a person, a creature (an animal) or a living growth. */
export interface SpeciesReading {
  readonly species: string;
  readonly name: string;
  readonly sentient: boolean;
  /** "Person", "Creature" or "Living growth". */
  readonly label: 'Person' | 'Creature' | 'Living growth';
  /** The scanner's line (content/species.json `scan`). */
  readonly text: string;
}

export function readingOf(def: SpeciesDef): SpeciesReading {
  return { species: def.id, name: def.name, sentient: def.sentient, label: def.sentient ? 'Person' : def.form === 'growth' ? 'Living growth' : 'Creature', text: def.scan };
}

export function speciesReading(content: Content, species: string): SpeciesReading | null {
  const def = content.species.get(species);
  return def ? readingOf(def) : null;
}

/** True only for a species recorded as sentient; unknown ids are not people (content refuses them anyway). */
export function isSentient(content: Content, species: string): boolean {
  return content.species.get(species)?.sentient === true;
}

/** Everyone aboard a contact, as readings (always people). */
export function contactReadings(content: Content, contact: ContactDef): SpeciesReading[] {
  return contact.species.flatMap((s) => {
    const r = speciesReading(content, s);
    return r ? [r] : [];
  });
}

/** What a hostile is, if recorded: a creature's species, or a crewed ship's people. */
export function enemyReading(content: Content, enemy: EnemyDef): SpeciesReading | null {
  return enemy.species === null ? null : speciesReading(content, enemy.species);
}

/** The living thing a resource is cut from, if any (never a person). */
export function organismReading(content: Content, resource: ResourceDef): SpeciesReading | null {
  return resource.organism === null ? null : speciesReading(content, resource.organism);
}
