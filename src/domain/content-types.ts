/** Read-only content definitions. Parsed and validated in src/content; the domain only sees these types. */
export interface ResourceDef {
  readonly id: string;
  readonly name: string;
  /** Neutral-market reference sale value in credits per unit. */
  readonly referencePrice: number;
  /** Extraction rate multiplier in permille (1000 = ordinary ore). */
  readonly hardnessPermille: number;
  /** Protected items are never included in "sell all". */
  readonly protected: boolean;
  /** Raw cargo can be lost when the ship is disabled; processed goods are packed securely. */
  readonly kind: 'raw' | 'processed';
  /** Sprite family for rocks bearing this resource: `<family>.<small|medium|large>`. */
  readonly asteroidSprite: string;
}

export type SlotType = 'mining' | 'weapon' | 'utility';
export type HullRole = 'common' | 'industrial' | 'raider' | 'military';
export const HULL_ROLES: readonly HullRole[] = ['common', 'industrial', 'raider', 'military'];

export interface WeaponDef {
  /** Nominal sustained damage per second. */
  readonly dps: number;
  readonly range: number;
  /** Damage multipliers against hull and shields, in permille. */
  readonly hullPermille: number;
  readonly shieldPermille: number;
}

export interface ModuleDef {
  readonly id: string;
  readonly name: string;
  readonly slotType: SlotType;
  readonly power: number;
  readonly price: number;
  readonly effects: {
    readonly miningRateMilli?: number | undefined;
    readonly cargo?: number | undefined;
    readonly speedPercent?: number | undefined;
    readonly scanRange?: number | undefined;
    readonly weapon?: WeaponDef | undefined;
  };
  readonly description: string;
}

export interface HullDef {
  readonly id: string;
  readonly name: string;
  readonly sprite: string;
  readonly collisionRadius: number;
  readonly manufacturer: string;
  /** Catalogue grouping: everyday ships, heavy industry, pirate hulls, warships. */
  readonly role: HullRole;
  /** Size class (masterplan §07.2): S 24–48 px long, M 48–72, H 72–112, C (capital) 112–192. */
  readonly class: 'S' | 'M' | 'H' | 'C';
  /** Bought in a hangar, or obtained another way (shown locked, with how). */
  readonly acquisition: { readonly kind: 'shop' } | { readonly kind: 'story'; readonly how: string };
  readonly price: number;
  readonly description: string;
  /** Composite sprites shown when a given module is fitted (e.g. the Kestrel's cargo rack). */
  readonly spriteByModule: Readonly<Record<string, string>>;
  /** speed: top speed in world units per second. */
  readonly base: { readonly cargo: number; readonly power: number; readonly hull: number; readonly shield: number; readonly speed: number };
  readonly slots: readonly { readonly id: string; readonly type: SlotType }[];
}

export interface StationDef {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly collisionRadius: number;
  readonly sprite: string;
  readonly dockRadius: number;
  readonly market: Readonly<Record<string, { readonly target: number; readonly stock: number }>>;
  readonly moduleShop: readonly string[];
  /** Credits per hull point repaired. */
  readonly repairPricePerHull: number;
  /** Hulls for sale in the station's hangar. */
  readonly hangar: readonly string[];
}

export interface ContactDef {
  readonly id: string;
  readonly name: string;
  readonly sprite: string;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly collisionRadius: number;
  readonly talkRadius: number;
  readonly dialogue: string;
}

export interface BuildingDef {
  readonly id: string;
  readonly name: string;
  readonly sprite: string;
  readonly cost: { readonly credits: number; readonly materials: Readonly<Record<string, number>> };
  /** Positive supplies power, negative draws it while working. */
  readonly power: number;
  readonly storage: number;
  readonly machine: string | null;
  /** How many drones this building can house. */
  readonly drones: number;
  readonly description: string;
}

export interface DroneDef {
  readonly id: string;
  readonly name: string;
  readonly role: 'miner' | 'hauler';
  readonly sprite: string;
  readonly price: number;
  /** World units per second. */
  readonly speed: number;
  readonly cargo: number;
  readonly miningRateMilli: number;
  readonly description: string;
}

export interface RecipeDef {
  readonly id: string;
  readonly name: string;
  readonly machine: string;
  readonly seconds: number;
  readonly inputs: Readonly<Record<string, number>>;
  readonly outputs: Readonly<Record<string, number>>;
}

export interface ClaimSiteDef {
  readonly id: string;
  readonly name: string;
  readonly claimedName: string;
  readonly sprite: string;
  readonly x: number;
  readonly y: number;
  readonly collisionRadius: number;
  readonly manageRadius: number;
  readonly baseStorage: number;
  /** Buildings the claim kit provides free, by definition id. */
  readonly starterGrants: Readonly<Record<string, number>>;
  /** Socket positions relative to the site centre. */
  readonly sockets: readonly { readonly x: number; readonly y: number }[];
}

export interface EnemyDef {
  readonly id: string;
  readonly name: string;
  readonly faction: string;
  readonly sprite: string;
  readonly hull: number;
  readonly shield: number;
  readonly speed: number;
  readonly collisionRadius: number;
  readonly weapon: WeaponDef;
  readonly bounty: number;
  readonly fleeBelowPercent: number;
  readonly fleeSpeedPercent: number;
  readonly description: string;
}

/** Roaming pirates in a sector: who, how soon after a claim, how often, and where it is safe. */
export interface ThreatDef {
  /** Pirate types that take turns, in order. */
  readonly enemies: readonly string[];
  readonly firstDelaySeconds: number;
  readonly intervalSeconds: number;
  /** Around each station: pirates neither spawn nor follow you in here. */
  readonly safeRadius: number;
  readonly spawnDistance: number;
}

export interface SectorDef {
  readonly id: string;
  readonly name: string;
  readonly seed: number;
  readonly halfWidth: number;
  readonly halfHeight: number;
  readonly start: { readonly x: number; readonly y: number };
  readonly miningRange: number;
  readonly stations: readonly StationDef[];
  readonly contacts: readonly ContactDef[];
  readonly claimSites: readonly ClaimSiteDef[];
  readonly threat: ThreatDef | null;
  readonly fixedAsteroids: readonly { readonly kind: 'small' | 'medium' | 'large'; readonly x: number; readonly y: number; readonly resource: string; readonly yield: number }[];
  readonly field: {
    readonly count: number;
    readonly clearRadius: number;
    readonly yieldMin: number;
    readonly yieldMax: number;
    readonly resources: readonly { readonly resource: string; readonly weight: number }[];
  };
}

export type DialogueEffect =
  | { readonly type: 'flag'; readonly key: string }
  | { readonly type: 'credits'; readonly amount: number }
  | { readonly type: 'reputation'; readonly faction: string; readonly amount: number };

export interface DialogueDef {
  readonly id: string;
  readonly start: string;
  /** Node to open when the conversation has already been completed once. */
  readonly repeat: string | null;
  readonly nodes: Readonly<
    Record<
      string,
      {
        readonly speaker: string;
        readonly text: string;
        readonly choices: readonly { readonly id: string; readonly text: string; readonly next: string | null; readonly effects: readonly DialogueEffect[] }[];
      }
    >
  >;
}

export interface NewGameDef {
  readonly contentVersion: string;
  readonly credits: number;
  readonly sector: string;
  readonly hull: string;
  readonly fit: Readonly<Record<string, string>>;
}

export interface Content {
  readonly resources: ReadonlyMap<string, ResourceDef>;
  readonly modules: ReadonlyMap<string, ModuleDef>;
  readonly hulls: ReadonlyMap<string, HullDef>;
  readonly sectors: ReadonlyMap<string, SectorDef>;
  readonly dialogues: ReadonlyMap<string, DialogueDef>;
  readonly buildings: ReadonlyMap<string, BuildingDef>;
  readonly recipes: ReadonlyMap<string, RecipeDef>;
  readonly drones: ReadonlyMap<string, DroneDef>;
  readonly enemies: ReadonlyMap<string, EnemyDef>;
  readonly tutorialSteps: readonly { readonly id: string; readonly text: string }[];
  readonly newGame: NewGameDef;
}
