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
  /** Sprite family for rocks bearing this resource: `<family>.<small|medium|large>`. */
  readonly asteroidSprite: string;
}

export type SlotType = 'mining' | 'weapon' | 'utility';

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
  };
  readonly description: string;
}

export interface HullDef {
  readonly id: string;
  readonly name: string;
  readonly sprite: string;
  readonly collisionRadius: number;
  readonly base: { readonly cargo: number; readonly power: number };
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
  readonly tutorialSteps: readonly { readonly id: string; readonly text: string }[];
  readonly newGame: NewGameDef;
}
