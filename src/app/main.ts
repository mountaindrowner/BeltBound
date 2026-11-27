import Phaser from 'phaser';
import { NO_INPUT } from '../domain/flight.ts';
import { Simulation } from '../domain/simulation.ts';
import { DomInput } from '../platform/input/dom-input.ts';
import type { AssetRegistry } from '../render/asset-registry.ts';
import { FlightScene } from '../render/flight-scene.ts';
import { fitView } from '../render/pixel-math.ts';
import { Hud } from '../ui/hud.ts';

/** Fixed seed so the M0 sector is identical on every launch and in evidence captures. */
const M0_SECTOR_SEED = 20261127;
const MIRROR_KEY = 'beltborn.settings.mirror-controls';

function loadMirrorSetting(): boolean {
  try {
    return localStorage.getItem(MIRROR_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMirrorSetting(mirrored: boolean): void {
  try {
    localStorage.setItem(MIRROR_KEY, mirrored ? '1' : '0');
  } catch {
    // A convenience preference only; flight works without storage.
  }
}

/**
 * Sprites that can be flown in the art-review build: every compiled loadout,
 * plus every bare hull that has no loadout yet. Sorted by maker then name.
 */
function listFlyable(registry: AssetRegistry): string[] {
  const entries = Object.entries(registry.sprites);
  const hullsWithLoadout = new Set(entries.filter(([id]) => id.startsWith('ship.')).map(([, s]) => s.hull));
  return entries
    .filter(([id, s]) => s.hull !== undefined && (id.startsWith('ship.') || !hullsWithLoadout.has(id)))
    .map(([id]) => id)
    .sort();
}

function describeHull(id: string, manufacturer: string | undefined): string {
  const parts = id.split('.');
  const name = id.startsWith('ship.') ? `${parts[1]} ${parts[2]}` : (parts[2] ?? id);
  return manufacturer ? `${name} · ${manufacturer.replaceAll('-', ' ')}` : name;
}

function webglAvailable(): boolean {
  const canvas = document.createElement('canvas');
  return canvas.getContext('webgl2') !== null || canvas.getContext('webgl') !== null;
}

async function boot(): Promise<void> {
  let paused = false;
  let mirrored = loadMirrorSetting();
  let cycleHull: () => void = () => undefined;
  const surface = document.getElementById('surface')!;
  const input = new DomInput(surface, mirrored);
  const hud = new Hud(
    {
      onPauseChange: (p) => {
        paused = p;
        input.cancelAll();
      },
      onNextHull: () => cycleHull(),
      onMirrorChange: (m) => {
        mirrored = m;
        input.setMirrored(m);
        saveMirrorSetting(m);
      },
    },
    mirrored,
  );

  if (!webglAvailable()) {
    hud.showFatal('BELTBORN needs WebGL, which this browser or device does not provide.');
    return;
  }

  const response = await fetch('assets/registry.json');
  if (!response.ok) throw new Error(`could not load asset registry (${response.status})`);
  const registry = (await response.json()) as AssetRegistry;
  if (registry.registryVersion !== 1) throw new Error('unsupported asset registry version');

  const simulation = new Simulation(M0_SECTOR_SEED);
  const hulls = listFlyable(registry);
  if (hulls.length === 0) throw new Error('asset registry contains no flyable hull');
  let hullIndex = Math.max(0, hulls.indexOf('ship.kestrel.standard'));
  const applyHull = (): void => {
    const id = hulls[hullIndex]!;
    const meta = registry.sprites[id]!;
    simulation.setShipCollisionRadius(meta.collisionRadius ?? 14);
    hud.setHullLabel(describeHull(id, meta.manufacturer), hullIndex + 1, hulls.length);
  };
  applyHull();
  const view = fitView(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);

  const scene = new FlightScene({
    simulation,
    registry,
    initialShip: hulls[hullIndex]!,
    readInput: () => (paused ? NO_INPUT : input.read()),
    isPaused: () => paused,
    onFrame: ({ speed }) => hud.update(input.stick, input.braking, speed),
    onReady: () => {
      document.body.dataset['ready'] = 'true';
    },
  });

  const game = new Phaser.Game({
    type: Phaser.WEBGL,
    parent: 'game',
    width: view.width,
    height: view.height,
    backgroundColor: '#080D19',
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false },
    scale: { mode: Phaser.Scale.NONE, autoRound: true },
    scene,
  });

  cycleHull = (): void => {
    hullIndex = (hullIndex + 1) % hulls.length;
    applyHull();
    scene.setShip(hulls[hullIndex]!);
  };

  const applyFit = (): void => {
    const fit = fitView(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
    game.scale.resize(fit.width, fit.height);
    game.canvas.style.width = `${fit.cssWidth}px`;
    game.canvas.style.height = `${fit.cssHeight}px`;
  };
  applyFit();
  window.addEventListener('resize', applyFit);

  // Backgrounding pauses the simulation; the player resumes deliberately.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      paused = true;
      hud.setPaused(true);
      input.cancelAll();
    }
  });
}

boot().catch((error: unknown) => {
  console.error(error);
  const fatal = document.getElementById('fatal');
  if (fatal) {
    fatal.textContent = `BELTBORN could not start: ${error instanceof Error ? error.message : String(error)}`;
    fatal.hidden = false;
  }
});
