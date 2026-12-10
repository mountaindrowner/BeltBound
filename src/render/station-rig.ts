import type Phaser from 'phaser';
import type { RegistrySprite } from './asset-registry.ts';
import { chaseLevels, clampWanted, cranePose, doorWanted, easePart, lampLit, radarHeading, type StationCues, type StationKit } from './station-life.ts';

/**
 * Draws a station's moving parts (M7-STATION-PILOT; the rules are in src/render/station-life.ts). Render only: it
 * reads cues the flight scene builds from the game state and the traffic, and changes nothing in the game.
 *
 * Layers: the doors, clamps, lamps, crane and radar go over the station's body and under every ship; the hangar roof
 * (`addRoof`, made once the player's ship exists) goes over the ships, so a ship in a bay is under it.
 */

/** Palette colours (art/style/palette.json): steel and ochre ramps, the hazard lamp, the guide lamps. */
const STEEL_DARK = 0x26313e;
const STEEL = 0x70889a;
const STEEL_LIT = 0xa7bbc4;
const GUIDE_DIM = 0x81502e;
const GUIDE_LIT = 0xffe1a0;

/** How fast a door rolls and a clamp runs (share of its travel, or units, a second). */
const DOOR_RATE = 1.6;
const CLAMP_RATE = 40;

export class StationRig {
  private readonly doors: { readonly img: Phaser.GameObjects.Image; open: number; readonly x: number; readonly y: number; readonly travel: number }[] = [];
  private readonly clamps: { readonly head: Phaser.GameObjects.Image; reach: number; readonly x: number; readonly y: number }[] = [];
  private readonly rams: Phaser.GameObjects.Graphics;
  private readonly lights: Phaser.GameObjects.Graphics;
  private readonly crane: { readonly bridge: Phaser.GameObjects.Image; readonly trolley: Phaser.GameObjects.Image; readonly box: Phaser.GameObjects.Image } | null = null;
  private readonly radars: Phaser.GameObjects.Image[] = [];
  private roof: Phaser.GameObjects.Image | null = null;

  private readonly scene: Phaser.Scene;
  private readonly sprites: Readonly<Record<string, RegistrySprite>>;
  private readonly x: number;
  private readonly y: number;
  readonly kit: StationKit;

  constructor(scene: Phaser.Scene, sprites: Readonly<Record<string, RegistrySprite>>, x: number, y: number, kit: StationKit) {
    this.scene = scene;
    this.sprites = sprites;
    this.x = x;
    this.y = y;
    this.kit = kit;
    const k = kit;
    for (const d of k.doors) this.doors.push({ img: this.image(d.sprite, x + d.at[0], y + d.at[1]), open: 0, x: x + d.at[0], y: y + d.at[1], travel: d.travel });
    this.rams = scene.add.graphics();
    for (const c of k.clamps) this.clamps.push({ head: this.image(c.sprite, x + c.at[0], y + c.at[1]).setRotation(c.dir), reach: c.rest, x: x + c.at[0], y: y + c.at[1] });
    const crane = k.cranes[0];
    if (crane) this.crane = { box: this.image(crane.box, x, y), bridge: this.image(crane.bridge, x, y), trolley: this.image(crane.trolley, x, y) };
    for (const r of k.radars) this.radars.push(this.image(r.sprite, x + r.at[0], y + r.at[1]));
    this.lights = scene.add.graphics();
  }

  /** The hangar roof, over everything made before it (call once the ships exist). */
  addRoof(): void {
    if (this.kit.roof && this.roof === null) this.roof = this.image(this.kit.roof.sprite, this.x + this.kit.roof.at[0], this.y + this.kit.roof.at[1]);
  }

  /** The roof back over the player's hull after the scene raised the hull (a ship in a hangar is under its roof). */
  raiseRoof(): void {
    if (this.roof !== null) this.scene.children.bringToTop(this.roof);
  }

  private image(id: string, x: number, y: number): Phaser.GameObjects.Image {
    const meta = this.sprites[id];
    if (!meta) throw new Error(`asset registry has no ${id}`);
    return this.scene.add.image(x, y, 'sprites', id).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]);
  }

  /** One frame: `dtSeconds` of real time (0 while paused). */
  update(cues: StationCues, dtSeconds: number): void {
    const k = this.kit;
    k.doors.forEach((d, i) => {
      const door = this.doors[i]!;
      door.open = easePart(door.open, doorWanted(d, cues), DOOR_RATE, dtSeconds, cues.still);
      // Rolled up under the roof: whole pixels.
      door.img.setPosition(door.x, door.y - Math.round(door.open * door.travel));
    });
    this.rams.clear();
    k.clamps.forEach((c, i) => {
      const clamp = this.clamps[i]!;
      clamp.reach = easePart(clamp.reach, clampWanted(c, cues), CLAMP_RATE, dtSeconds, cues.still);
      const len = Math.round(clamp.reach);
      const ux = Math.sin(c.dir);
      const uy = -Math.cos(c.dir);
      // The ram: a steel rod, lit on its upper-left edge, from the mount to the head.
      for (let s = 0; s < len; s++) {
        const px = Math.round(clamp.x + ux * s);
        const py = Math.round(clamp.y + uy * s);
        const across = Math.abs(ux) > Math.abs(uy) ? [0, 1] : [1, 0];
        this.rams.fillStyle(STEEL_LIT, 1).fillRect(px - across[0]!, py - across[1]!, 1, 1);
        this.rams.fillStyle(STEEL, 1).fillRect(px, py, 1, 1);
        this.rams.fillStyle(STEEL_DARK, 1).fillRect(px + across[0]!, py + across[1]!, 1, 1);
      }
      clamp.head.setPosition(Math.round(clamp.x + ux * len), Math.round(clamp.y + uy * len));
    });
    this.lights.clear();
    for (const chase of k.chases) {
      const levels = chaseLevels(chase, cues);
      chase.lamps.forEach(([lx, ly], i) => {
        this.lights.fillStyle(levels[i]! >= 1 ? GUIDE_LIT : GUIDE_DIM, 1).fillRect(this.x + lx, this.y + ly, 2, 2);
      });
    }
    for (const lamp of k.lamps) if (lampLit(lamp, cues.t, cues.still)) this.lights.fillStyle(lamp.colour, 1).fillRect(this.x + lamp.at[0] - 1, this.y + lamp.at[1] - 1, 3, 3);
    const crane = k.cranes[0];
    if (crane && this.crane) {
      const pose = cranePose(crane, cues.t, cues.still);
      const cx = Math.round(this.x + pose.x);
      this.crane.bridge.setPosition(cx, Math.round(this.y + crane.y));
      this.crane.trolley.setPosition(cx, Math.round(this.y + pose.trolleyY));
      this.crane.box.setPosition(cx, Math.round(this.y + pose.trolleyY)).setVisible(pose.carrying);
    }
    k.radars.forEach((r, i) => this.radars[i]!.setRotation(radarHeading(r, cues.t, cues.still)));
  }

  destroy(): void {
    for (const d of this.doors) d.img.destroy();
    for (const c of this.clamps) c.head.destroy();
    this.rams.destroy();
    this.lights.destroy();
    if (this.crane) for (const img of [this.crane.bridge, this.crane.trolley, this.crane.box]) img.destroy();
    for (const r of this.radars) r.destroy();
    this.roof?.destroy();
  }
}
