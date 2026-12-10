import type Phaser from 'phaser';
import type { RegistrySprite } from './asset-registry.ts';
import { boomPose, chaseLevels, clampWanted, cranePose, craneWorks, curtainWanted, doorWanted, easePart, hoseWanted, lampLit, radarHeading, scanPose, shown, slitLevels, type StationCues, type StationKit } from './station-life.ts';

/**
 * Draws a station's moving parts (M7-STATION-PILOT; the rules are in src/render/station-life.ts). Render only: it
 * reads cues the flight scene builds from the game state and the traffic, and changes nothing in the game.
 *
 * Layers: the doors, clamps, lamps, crane and radar go over the station's body and under every ship; the hangar roof
 * (`addRoof`, made once the player's ship exists) goes over the ships, so a ship in a bay is under it.
 *
 * M7-STATION-01 adds the optional parts (shows, slits, curtain and hoses under the ships with the rest; the boom carriage
 * under them too; the scan bar, its bracket and the length readout over them, made with the roof).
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

/** M7-STATION-01 colours: white slits (vela-alloy), the ward (magic-violet), the fuel hose (ochre), the scan (white). */
const SLIT = [0x3a4658, 0xa9b8c6, 0xffffff] as const;
const WARD = [0x3d2fa8, 0x5a4ae0, 0x8fa0ff, 0xc8ceff] as const;
const HOSE_DARK = 0x81502e;
const HOSE = 0xc98a3a;
const SCAN = 0xeef0ff;
const SCAN_DIM = 0x8fa0ff;
/** How fast the curtain drops and a hose swings (share a second, units a second). */
const CURTAIN_RATE = 1.4;
const HOSE_RATE = 30;

/** 3x5 digits for the length readout ('1' lit), whole pixels. */
const DIGITS: Readonly<Record<string, string>> = {
  '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110', '4': '101101111001001',
  '5': '111100110001110', '6': '011100110101010', '7': '111001010010010', '8': '010101010101010', '9': '010101011001110',
};

export class StationRig {
  private readonly doors: { readonly img: Phaser.GameObjects.Image; open: number; readonly x: number; readonly y: number; readonly travel: number }[] = [];
  private readonly clamps: { readonly head: Phaser.GameObjects.Image; reach: number; readonly x: number; readonly y: number }[] = [];
  private readonly rams: Phaser.GameObjects.Graphics;
  private readonly lights: Phaser.GameObjects.Graphics;
  private readonly crane: { readonly bridge: Phaser.GameObjects.Image; readonly trolley: Phaser.GameObjects.Image; readonly box: Phaser.GameObjects.Image } | null = null;
  private readonly radars: Phaser.GameObjects.Image[] = [];
  private roof: Phaser.GameObjects.Image | null = null;
  private readonly shows: Phaser.GameObjects.Image[] = [];
  private readonly booms: Phaser.GameObjects.Image[] = [];
  private readonly hoses: { dir: number; length: number }[] = [];
  private curtains: number[] = [];
  private readonly under: Phaser.GameObjects.Graphics;
  private over: Phaser.GameObjects.Graphics | null = null;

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
    for (const s of k.shows ?? []) this.shows.push(this.image(s.sprite, x + s.at[0], y + s.at[1]).setVisible(false));
    for (const d of k.doors) this.doors.push({ img: this.image(d.sprite, x + d.at[0], y + d.at[1]), open: 0, x: x + d.at[0], y: y + d.at[1], travel: d.travel });
    this.rams = scene.add.graphics();
    for (const c of k.clamps) this.clamps.push({ head: this.image(c.sprite, x + c.at[0], y + c.at[1]).setRotation(c.dir), reach: c.rest, x: x + c.at[0], y: y + c.at[1] });
    const crane = k.cranes[0];
    if (crane) this.crane = { box: this.image(crane.box, x, y), bridge: this.image(crane.bridge, x, y), trolley: this.image(crane.trolley, x, y) };
    for (const r of k.radars) this.radars.push(this.image(r.sprite, x + r.at[0], y + r.at[1]));
    this.under = scene.add.graphics();
    for (const b of k.booms ?? []) this.booms.push(this.image(b.sprite, x + b.from[0], y + b.from[1]));
    for (const h of k.hoses ?? []) this.hoses.push({ dir: h.rest, length: h.stowed });
    this.curtains = (k.curtains ?? []).map(() => 0);
    this.lights = scene.add.graphics();
  }

  /** The hangar roof, over everything made before it (call once the ships exist). */
  addRoof(): void {
    if (this.kit.roof && this.roof === null) this.roof = this.image(this.kit.roof.sprite, this.x + this.kit.roof.at[0], this.y + this.kit.roof.at[1]);
    if ((this.kit.scans ?? []).length > 0 && this.over === null) this.over = this.scene.add.graphics();
  }

  /** The roof back over the player's hull after the scene raised the hull (a ship in a hangar is under its roof). */
  raiseRoof(): void {
    if (this.roof !== null) this.scene.children.bringToTop(this.roof);
    if (this.over !== null) this.scene.children.bringToTop(this.over);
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
    for (const lamp of k.lamps) if (lampLit(lamp, cues.t, cues.still, cues)) this.lights.fillStyle(lamp.colour, 1).fillRect(this.x + lamp.at[0] - 1, this.y + lamp.at[1] - 1, 3, 3);
    const crane = k.cranes[0];
    if (crane && this.crane) {
      const pose = cranePose(crane, cues.t, cues.still || !craneWorks(crane, cues));
      const cx = Math.round(this.x + pose.x);
      this.crane.bridge.setPosition(cx, Math.round(this.y + crane.y));
      this.crane.trolley.setPosition(cx, Math.round(this.y + pose.trolleyY));
      this.crane.box.setPosition(cx, Math.round(this.y + pose.trolleyY)).setVisible(pose.carrying);
    }
    k.radars.forEach((r, i) => this.radars[i]!.setRotation(radarHeading(r, cues.t, cues.still)));
    this.updateMore(cues, dtSeconds);
  }

  /** The M7-STATION-01 parts: shows, slits, the curtain, the boom, the hoses, and the scan over the ships. */
  private updateMore(cues: StationCues, dtSeconds: number): void {
    const k = this.kit;
    (k.shows ?? []).forEach((s, i) => this.shows[i]!.setVisible(shown(s, cues) && (s.forPlayer !== true || cues.player !== null)));
    const g = this.under;
    g.clear();
    for (const slit of k.slits ?? []) {
      const levels = slitLevels(slit, cues);
      slit.lamps.forEach(([lx, ly], i) => {
        const v = levels[i]!;
        g.fillStyle(v >= 1 ? SLIT[2] : v >= 0.5 ? SLIT[1] : SLIT[0], 1).fillRect(this.x + lx - 1, this.y + ly, slit.along === 'x' ? 3 : 1, slit.along === 'x' ? 1 : 3);
      });
    }
    (k.curtains ?? []).forEach((c, i) => {
      // The ward hangs across the lane; it parts from the middle toward both walls as it drops to let a ship out.
      const down = (this.curtains[i] = easePart(this.curtains[i]!, curtainWanted(c, cues), CURTAIN_RATE, dtSeconds, cues.still));
      const len = Math.hypot(c.to[0] - c.from[0], c.to[1] - c.from[1]);
      const ux = (c.to[0] - c.from[0]) / len;
      const uy = (c.to[1] - c.from[1]) / len;
      const keep = Math.round(((1 - down) * len) / 2);
      for (let s = 0; s <= len; s++) {
        if (s > keep && s < len - keep) continue;
        const shimmer = cues.still ? 0 : Math.floor(cues.t * 6 + s * 0.35) % 4;
        const px = Math.round(this.x + c.from[0] + ux * s);
        const py = Math.round(this.y + c.from[1] + uy * s);
        g.fillStyle(WARD[(s + shimmer) % 4 === 0 ? 3 : 2], 1).fillRect(px, py, 1, 1);
        g.fillStyle(WARD[1], 1).fillRect(px - Math.round(uy), py + Math.round(ux), 1, 1);
        if ((s + shimmer) % 3 === 0) g.fillStyle(WARD[0], 1).fillRect(px + Math.round(uy), py - Math.round(ux), 1, 1);
      }
    });
    (k.booms ?? []).forEach((b, i) => {
      const u = boomPose(b, cues);
      this.booms[i]!.setPosition(Math.round(this.x + b.from[0] + (b.to[0] - b.from[0]) * u), Math.round(this.y + b.from[1] + (b.to[1] - b.from[1]) * u));
    });
    (k.hoses ?? []).forEach((h, i) => {
      const hose = this.hoses[i]!;
      const berth = this.berthAt(h.berth);
      const want = hoseWanted(h, berth, cues);
      hose.length = easePart(hose.length, want.length, HOSE_RATE, dtSeconds, cues.still);
      hose.dir = easePart(hose.dir, want.dir, 2, dtSeconds, cues.still);
      const ux = Math.sin(hose.dir);
      const uy = -Math.cos(hose.dir);
      // A sagging hose: a slight bow to one side, two pixels thick, a nozzle at the end.
      const n = Math.round(hose.length);
      for (let s = 0; s <= n; s++) {
        const bow = Math.sin((s / Math.max(1, n)) * Math.PI) * Math.min(4, n / 12);
        const px = Math.round(this.x + h.at[0] + ux * s - uy * bow);
        const py = Math.round(this.y + h.at[1] + uy * s + ux * bow);
        g.fillStyle(HOSE, 1).fillRect(px, py, 1, 1);
        g.fillStyle(HOSE_DARK, 1).fillRect(px + 1, py + 1, 1, 1);
      }
      g.fillStyle(0x70889a, 1).fillRect(Math.round(this.x + h.at[0] + ux * n) - 1, Math.round(this.y + h.at[1] + uy * n) - 1, 3, 3);
    });
    const o = this.over;
    if (o === null) return;
    o.clear();
    for (const scan of k.scans ?? []) {
      const pose = scanPose(scan, cues);
      const berth = this.berthAt(scan.berth);
      if (pose === null || berth === undefined || cues.player === null) continue;
      // Along the ship's heading from where it is now (the bracket rides the hull), across it for the bar.
      const ax = Math.sin(cues.player.heading);
      const ay = -Math.cos(cues.player.heading);
      const cx = this.x + cues.player.x;
      const cy = this.y + cues.player.y;
      if (pose.bar !== null) {
        for (let s = -scan.half; s <= scan.half; s++) {
          const px = Math.round(cx + ax * pose.bar - ay * s);
          const py = Math.round(cy + ay * pose.bar + ax * s);
          o.fillStyle(s % 4 === 0 ? SCAN_DIM : SCAN, 1).fillRect(px, py, 1, 1);
        }
      }
      // The length bracket: ticks across the berth at the nose and tail, joined beside the hull, the length read out.
      const side = scan.half - 6;
      for (const at of [pose.nose, pose.tail]) {
        for (let s = side - 6; s <= side; s++) o.fillStyle(SCAN, 1).fillRect(Math.round(cx + ax * at - ay * s), Math.round(cy + ay * at + ax * s), 1, 1);
      }
      for (let a = Math.round(pose.tail); a <= Math.round(pose.nose); a += 2) o.fillStyle(SCAN_DIM, 1).fillRect(Math.round(cx + ax * a - ay * side), Math.round(cy + ay * a + ax * side), 1, 1);
      const label = String(pose.length);
      const lx = Math.round(cx - ay * (side + 4)) - label.length * 2;
      const ly = Math.round(cy + ax * (side + 4)) - 2;
      [...label].forEach((ch, i) => {
        const glyph = DIGITS[ch] ?? '';
        for (let j = 0; j < glyph.length; j++) if (glyph[j] === '1') o.fillStyle(SCAN, 1).fillRect(lx + i * 4 + (j % 3), ly + Math.floor(j / 3), 1, 1);
      });
    }
  }

  /** A berth's offset from the station's centre, from the cues' berth list (set by the scene). */
  private berthAt(id: string): { readonly x: number; readonly y: number } | undefined {
    return this.berths.find((b) => b.id === id);
  }

  /** The station's berths (content offsets): the hoses and the scan need where they are. */
  berths: readonly { readonly id: string; readonly x: number; readonly y: number }[] = [];

  destroy(): void {
    for (const d of this.doors) d.img.destroy();
    for (const c of this.clamps) c.head.destroy();
    this.rams.destroy();
    this.lights.destroy();
    if (this.crane) for (const img of [this.crane.bridge, this.crane.trolley, this.crane.box]) img.destroy();
    for (const r of this.radars) r.destroy();
    this.roof?.destroy();
    for (const img of [...this.shows, ...this.booms]) img.destroy();
    this.under.destroy();
    this.over?.destroy();
  }
}
