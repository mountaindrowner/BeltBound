import Phaser from 'phaser';
import { joinAtlasPages, loadAtlasPages } from './atlas-pages.ts';
import type { AssetRegistry } from './asset-registry.ts';
import { applyLook, ShipFx, ShipFxLayer } from './ship-fx-layer.ts';

/**
 * Ship effects review sheet (M6-SHIP-FX-01), `?review=fx`: hulls side by side with the real engine and damage
 * layer, driven by a fixed script instead of the game (no save, no simulation). For art review and evidence only.
 *
 * Query: `mode` = thrust | boost | brake | damage | idle, or the part animation scripts (M6-SHIP-ANIM-01):
 * accel (full thrust for 600 ms, then let go), dock (fold for the dock from t = 0), undock (open from folded),
 * hit (a hull hit from the east at t = 100 ms), loose (20% hull: rattles); `ships` = comma-separated sprite ids (default: one or two
 * per maker); `hold` = stop the effects clock after this many ms (so a boost or brake frame can be looked at);
 * `heading` = degrees (0 = north); `rm=1` = Reduce motion.
 */

const DEFAULT_SHIPS = [
  'ship.kestrel.base',
  'hull.vela.needle',
  'hull.ragline.jackal',
  'hull.helix.tern',
  'hull.klykk.vow',
  'hull.glubbi.bloom',
  'hull.quor.bell',
  'hull.tessel.osprey',
  'hull.pelagi.manta',
  'hull.eidu.thread',
  'hull.ool.jellyjar',
  'hull.morrow.murmur',
  'hull.nimbri.rookery',
  'hull.varkuun.palisade',
  'hull.verdant.sporelight',
  'hull.meridian.reliquary',
];

interface Cell {
  readonly id: string;
  readonly fx: ShipFx;
  readonly sprite: Phaser.GameObjects.Image;
  readonly x: number;
  readonly y: number;
  readonly hull: number;
  readonly dead: boolean;
  readonly label: Phaser.GameObjects.Text;
  readonly name: string;
}

class ShipFxReviewScene extends Phaser.Scene {
  private readonly assets: AssetRegistry;
  private readonly query: URLSearchParams;
  private layer!: ShipFxLayer;
  private cells: Cell[] = [];
  private clock = 0;

  constructor(registry: AssetRegistry, query: URLSearchParams) {
    super('ship-fx-review');
    this.assets = registry;
    this.query = query;
  }

  preload(): void {
    this.load.setPath('assets/');
    this.load.atlas('sprites', this.assets.atlas.image, this.assets.atlas.data);
    loadAtlasPages(this.load, this.textures, this.assets, false);
    if (this.assets.poses) this.load.atlas('poses', this.assets.poses.image, this.assets.poses.data);
  }

  create(): void {
    joinAtlasPages(this.textures, this.assets);
    this.cameras.main.setBackgroundColor('#080D19').setRoundPixels(true);
    const mode = this.query.get('mode') ?? 'thrust';
    const ids = (this.query.get('ships') ?? DEFAULT_SHIPS.join(',')).split(',').filter((id) => ShipFx.supports(this.assets.sprites[id]));
    // Damage: each ship at 100%, 50%, 20% and dead.
    const states = mode === 'loose' ? [{ hull: 0.2, dead: false }] : mode === 'damage' ? [{ hull: 1, dead: false }, { hull: 0.5, dead: false }, { hull: 0.2, dead: false }, { hull: 0, dead: true }] : [{ hull: 1, dead: false }];
    const items = ids.flatMap((id) => states.map((st) => ({ id, ...st })));
    const heading = (Number(this.query.get('heading') ?? '0') * Math.PI) / 180;
    const W = this.scale.width;
    const H = this.scale.height;
    const cols = mode === 'damage' ? 4 * Math.max(1, Math.floor(W / 400)) : Math.min(items.length, Math.max(4, Math.ceil(Math.sqrt(items.length * (W / H)))));
    const rows = Math.ceil(items.length / cols);
    const cw = Math.floor(W / cols);
    const ch = Math.floor(H / rows);
    this.layer = new ShipFxLayer(this);
    items.forEach((it, i) => {
      const meta = this.assets.sprites[it.id]!;
      const x = Math.round(cw * (i % cols) + cw / 2);
      // Room for the plume behind (south of) the ship.
      const y = Math.round(ch * Math.floor(i / cols) + ch * 0.42);
      const sprite = this.add.image(x, y, 'sprites', it.id).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]).setRotation(heading);
      const fx = new ShipFx(this, this.layer, it.id, meta, sprite);
      if (mode === 'undock') fx.setDocked(1);
      const name = it.id.replace(/^(hull|ship)\./, '');
      const label = mode !== 'damage' ? name : it.dead ? 'dead' : it.hull === 1 ? `${name} 100%` : `${Math.round(it.hull * 100)}%`;
      const text = this.add.text(Math.round(cw * (i % cols) + 3), Math.round(ch * Math.floor(i / cols) + ch - 11), label, { fontFamily: 'monospace', fontSize: '8px', color: '#A7BBC4' }).setResolution(1);
      this.cells.push({ id: it.id, fx, sprite, x, y, hull: it.hull, dead: it.dead, label: text, name: label });
    });
    this.children.bringToTop(this.layer.graphics);
  }

  override update(_time: number, delta: number): void {
    const mode = this.query.get('mode') ?? 'thrust';
    const hold = Number(this.query.get('hold') ?? 'NaN');
    const frozen = Number.isFinite(hold) && this.clock >= hold;
    const dt = frozen ? 0 : Math.min(delta, Number.isFinite(hold) ? hold - this.clock : delta);
    this.clock += dt;
    const reduced = this.query.get('rm') === '1';
    const heading = (Number(this.query.get('heading') ?? '0') * Math.PI) / 180;
    this.layer.clear();
    for (const c of this.cells) {
      const still = mode === 'idle' || mode === 'brake' || mode === 'dock' || mode === 'undock' || mode === 'hit' || mode === 'loose';
      const throttle = still || (mode === 'accel' && this.clock >= 600) ? 0 : mode === 'damage' ? 0.7 : 1;
      const hitNow = mode === 'hit' && this.clock - dt < 100 && this.clock >= 100;
      // Thrust at cruise (no flare); boost is a full-stick surge from slow, which flares.
      const share = mode === 'boost' ? 0.1 : 0.9;
      c.fx.update({
        x: c.x,
        y: c.y,
        heading,
        vx: 0,
        vy: 0,
        throttle,
        share,
        braking: mode === 'brake',
        surge: false,
        hullShare: c.hull,
        dead: c.dead,
        visible: true,
        dtMs: dt,
        nowMs: this.clock,
        reducedMotion: reduced,
        alpha: 1,
        dock: mode === 'dock' ? 1 : 0,
        hitFrom: hitNow ? 0 : null,
      });
      applyLook(c.sprite, c.fx.texture);
      c.sprite.setPosition(c.x + c.fx.offset.x, c.y + c.fx.offset.y);
      // `pose=1`: name the pose frame under each ship (M6-SHIP-ANIM-01 evidence).
      if (this.query.get('pose') === '1') c.label.setText(`${c.name} ${c.fx.poseId}`);
      if (c.dead) c.sprite.setTint(0x6c7a93);
    }
    this.layer.drawParticles(dt);
  }
}

/** Boot the review sheet into #game (replaces the game for this page load). */
export async function startShipFxReview(): Promise<void> {
  const response = await fetch('assets/registry.json');
  const registry = (await response.json()) as AssetRegistry;
  const query = new URLSearchParams(location.search);
  for (const el of Array.from(document.querySelectorAll<HTMLElement>('#stage > *'))) if (el.id !== 'game') el.style.display = 'none';
  const dpr = window.devicePixelRatio || 1;
  const k = dpr >= 2 ? 3 : 2;
  const width = Math.floor((window.innerWidth * dpr) / k);
  const height = Math.floor((window.innerHeight * dpr) / k);
  const game = new Phaser.Game({
    type: Phaser.WEBGL,
    parent: 'game',
    width,
    height,
    backgroundColor: '#080D19',
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false },
    scale: { mode: Phaser.Scale.NONE, autoRound: true },
    scene: new ShipFxReviewScene(registry, query),
  });
  game.events.once(Phaser.Core.Events.READY, () => {
    game.canvas.style.width = `${(width * k) / dpr}px`;
    game.canvas.style.height = `${(height * k) / dpr}px`;
    document.body.dataset['review'] = 'fx';
  });
}
