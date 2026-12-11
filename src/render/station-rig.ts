import type Phaser from 'phaser';
import type { RegistrySprite } from './asset-registry.ts';
import {
  boomPose,
  chaseLevels,
  clampWanted,
  clawFingers,
  clawWanted,
  conveyorChunks,
  cranePose,
  craneWorks,
  curtainWanted,
  doorWanted,
  easePart,
  hoseWanted,
  INTAKE,
  intakePose,
  lampOn,
  pourLevel,
  poursBy,
  pourSparks,
  radarHeading,
  scanPose,
  shown,
  slitLevels,
  tallyMarks,
  tugTargets,
  apertureWanted,
  bubblePoints,
  inWardHex,
  jibPose,
  jibTip,
  linePose,
  seamSparks,
  breathSwell,
  dishWant,
  fanSpread,
  fanVanes,
  ribbonPoints,
  walkerPoints,
  type ClawPart,
  type Offset,
  type PlayerAtStation,
  type StationCues,
  type StationKit,
} from './station-life.ts';

/**
 * Draws a station's moving parts (M7-STATION-PILOT; the rules are in src/render/station-life.ts). Render only: it
 * reads cues the flight scene builds from the game state and the traffic, and changes nothing in the game.
 *
 * Layers: the doors, clamps, claws, tugs, lamps, crane and radar go over the station's body and under every ship; the
 * hangar roof (`addRoof`, made once the player's ship exists) goes over the ships, so a ship in a bay is under it.
 *
 * M7-STATION-01 adds the optional parts (shows, slits, curtain and hoses under the ships with the rest; the boom carriage
 * under them too; the scan bar, its bracket and the length readout over them, made with the roof).
 *
 * A claw that takes rocks (M7-STATION-02, the Foundry's Hopper) keeps the rock a ship hands over (`takeRock`): it holds
 * it while the ship is moored, then, once the ship leaves the berth, draws it back into the crusher, which bites it down
 * and fills the belt; the furnace pours and the tally counts one more.
 */

/** Palette colours (art/style/palette.json): steel, klykk-brass, ragline-rust and exhaust ramps, the guide lamps. */
const STEEL_DARK = 0x26313e;
const STEEL = 0x70889a;
const STEEL_LIT = 0xa7bbc4;
const BRASS_DARK = 0x6b4a22;
const BRASS = 0xa27a2e;
const BRASS_LIT = 0xd4ae4c;
const OCHRE_LIT = 0xffe1a0;
const RUST = 0x9c4630;
const RUST_LIT = 0xc96f3f;
const SPARK = 0xffd27a;
const GUIDE_DIM = 0x81502e;
const GUIDE_LIT = 0xffe1a0;
/** M7-STATION-05: Farwatch's padded arms (organic-green ramp) and a sac's swell (ool-mist). */
const SOFT_DARK = 0x41634a;
const SOFT = 0x6d9257;
const SOFT_LIT = 0xa8c56a;
const SAC_SWELL = 0xe0cbe2;

/** How fast a door rolls, a clamp runs and a claw opens (share of its travel, or units, a second); tug speed. */
const DOOR_RATE = 1.6;
const CLAMP_RATE = 40;
const CLAW_RATE = 60;
const CLAW_OPEN_RATE = 2.5;
const TUG_SPEED = 170;

/** A rock handed to a claw: its sprite (the size steps the crusher bites it down to), where it sits off the hub. */
interface HandedRock {
  readonly claw: number;
  readonly frames: readonly string[];
  readonly dx: number;
  readonly dy: number;
  readonly r: number;
  ms: number;
}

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
  private readonly claws: { reach: number; open: number; grip: number | null }[] = [];
  private readonly rockImg: Phaser.GameObjects.Image | null = null;
  private readonly clawGfx: Phaser.GameObjects.Graphics;
  private readonly tugs: { readonly img: Phaser.GameObjects.Image; x: number; y: number; heading: number }[] = [];
  private readonly pour: Phaser.GameObjects.Image | null = null;
  private readonly lights: Phaser.GameObjects.Graphics;
  private readonly crane: { readonly bridge: Phaser.GameObjects.Image; readonly trolley: Phaser.GameObjects.Image; readonly box: Phaser.GameObjects.Image } | null = null;
  private readonly radars: Phaser.GameObjects.Image[] = [];
  private roof: Phaser.GameObjects.Image | null = null;
  private handed: HandedRock | null = null;
  /** Rocks taken and crushed this visit (the tally counts them), the belt's rush and the pour they set off (game seconds). */
  private delivered = 0;
  private rushFrom: number | null = null;
  private pourFrom: number | null = null;
  private readonly shows: Phaser.GameObjects.Image[] = [];
  private readonly booms: Phaser.GameObjects.Image[] = [];
  private readonly hoses: { dir: number; length: number }[] = [];
  private curtains: number[] = [];
  private readonly under: Phaser.GameObjects.Graphics;
  private over: Phaser.GameObjects.Graphics | null = null;
  /** M7-STATION-03: the jibs' loads, the dishes and where they face, the apertures' holes, the gates they listen to. */
  private readonly loads: Phaser.GameObjects.Image[] = [];
  private readonly dishes: { readonly img: Phaser.GameObjects.Image; heading: number }[] = [];
  private apertures: number[] = [];
  private aims: readonly Offset[] = [];
  /** M7-STATION-05: the player's ship, station-local, set by the scene each frame (listening dishes turn to it). */
  near: Offset | null = null;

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
    // A taken rock lies under the claw's fingers.
    if ((k.claws ?? []).some((c) => c.grips === 'rock')) this.rockImg = scene.add.image(x, y, 'sprites').setVisible(false);
    for (const c of k.claws ?? []) this.claws.push({ reach: c.rest, open: 0, grip: null });
    this.clawGfx = scene.add.graphics();
    for (const [px, py] of k.tugs?.pads ?? []) this.tugs.push({ img: this.image(k.tugs!.sprite, x + px, y + py), x: x + px, y: y + py, heading: 0 });
    if (k.furnace) this.pour = this.image(k.furnace.sprite, x + k.furnace.at[0], y + k.furnace.at[1]).setVisible(false);
    const crane = k.cranes[0];
    if (crane) this.crane = { box: this.image(crane.box, x, y), bridge: this.image(crane.bridge, x, y), trolley: this.image(crane.trolley, x, y) };
    for (const r of k.radars) this.radars.push(this.image(r.sprite, x + r.at[0], y + r.at[1]));
    this.under = scene.add.graphics();
    for (const b of k.booms ?? []) this.booms.push(this.image(b.sprite, x + b.from[0], y + b.from[1]));
    for (const h of k.hoses ?? []) this.hoses.push({ dir: h.rest, length: h.stowed });
    this.curtains = (k.curtains ?? []).map(() => 0);
    for (const j of k.jibs ?? []) this.loads.push(this.image(j.load, x + j.base[0], y + j.base[1]));
    for (const d of k.dishes ?? []) this.dishes.push({ img: this.image(d.sprite, x + d.at[0], y + d.at[1]), heading: 0 });
    this.apertures = (k.apertures ?? []).map(() => 0);
    this.lights = scene.add.graphics();
  }

  /** Where the dishes listen (M7-STATION-03): the sector's gates, station-local. Set by the scene once. */
  aimDishes(aims: readonly Offset[]): void {
    this.aims = aims;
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

  /** The claw that takes rocks at `berth`, if this station has one. */
  rockClawAt(berth: string | null): number {
    return (this.kit.claws ?? []).findIndex((c) => c.grips === 'rock' && c.berth === berth);
  }

  /**
   * A ship moored at a rock claw's berth handed its rock over (RockDelivered): the claw keeps it, drawn from `frames`
   * (its look now, then the sizes the crusher bites it down to), from where it sits now (world). False: no such claw.
   */
  takeRock(berth: string, frames: readonly string[], x: number, y: number, r: number): boolean {
    const i = this.rockClawAt(berth);
    if (i < 0 || this.rockImg === null || frames.length === 0) return false;
    const claw = this.kit.claws![i]!;
    const hub = this.hub(claw, this.claws[i]!.reach);
    this.handed = { claw: i, frames, dx: x - hub[0], dy: y - hub[1], r, ms: 0 };
    this.claws[i]!.grip = r;
    this.rockImg.setFrame(frames[0]!).setPosition(Math.round(x), Math.round(y)).setVisible(true);
    return true;
  }

  private hub(claw: ClawPart, reach: number): Offset {
    return [this.x + claw.at[0] + Math.sin(claw.dir) * reach, this.y + claw.at[1] - Math.cos(claw.dir) * reach];
  }

  private image(id: string, x: number, y: number): Phaser.GameObjects.Image {
    const meta = this.sprites[id];
    if (!meta) throw new Error(`asset registry has no ${id}`);
    return this.scene.add.image(x, y, 'sprites', id).setOrigin(meta.pivot[0] / meta.size[0], meta.pivot[1] / meta.size[1]);
  }

  /** A rod of whole pixels from a to b, lit on its upper-left side (the ram, a boom, a finger). */
  private rod(g: Phaser.GameObjects.Graphics, ax: number, ay: number, bx: number, by: number, lit: number, mid: number, dark: number, thick: boolean): void {
    const len = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
    const ux = (bx - ax) / len;
    const uy = (by - ay) / len;
    const across = Math.abs(ux) > Math.abs(uy) ? [0, 1] : [1, 0];
    for (let s = 0; s <= len; s++) {
      const px = Math.round(ax + ux * s);
      const py = Math.round(ay + uy * s);
      g.fillStyle(lit, 1).fillRect(px - across[0]!, py - across[1]!, 1, 1);
      g.fillStyle(mid, 1).fillRect(px, py, 1, 1);
      if (thick) g.fillStyle(dark, 1).fillRect(px + across[0]!, py + across[1]!, 1, 1);
    }
  }

  /**
   * One frame: `dtSeconds` of real time (0 while paused). `player` and its berth's kind move the tugs (M7-STATION-02);
   * a station without tugs ignores them.
   */
  update(cues: StationCues, dtSeconds: number, player: PlayerAtStation | null = null, berthKind: string | null = null): void {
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
      // The ram: a rod, lit on its upper-left edge, from the mount to the head (steel, or Klykk brass).
      const [lit, mid, dark] = c.ram === 'brass' ? [BRASS_LIT, BRASS, BRASS_DARK] : c.ram === 'soft' ? [SOFT_LIT, SOFT, SOFT_DARK] : [STEEL_LIT, STEEL, STEEL_DARK];
      if (len > 0) this.rod(this.rams, clamp.x, clamp.y, clamp.x + ux * (len - 1), clamp.y + uy * (len - 1), lit, mid, dark, true);
      clamp.head.setPosition(Math.round(clamp.x + ux * len), Math.round(clamp.y + uy * len));
    });
    this.updateClaws(cues, dtSeconds);
    this.updateTugs(cues, dtSeconds, player, berthKind);
    this.lights.clear();
    for (const chase of k.chases) {
      const levels = chaseLevels(chase, cues);
      chase.lamps.forEach(([lx, ly], i) => {
        this.lights.fillStyle(levels[i]! >= 1 ? GUIDE_LIT : GUIDE_DIM, 1).fillRect(this.x + lx, this.y + ly, 2, 2);
      });
    }
    for (const lamp of k.lamps) if (lampOn(lamp, cues)) this.lights.fillStyle(lamp.colour, 1).fillRect(this.x + lamp.at[0] - 1, this.y + lamp.at[1] - 1, 3, 3);
    this.updateWorks(cues);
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
    this.updateParts03(cues, dtSeconds);
    this.updateParts05(cues);
  }

  /** The M7-STATION-05 parts: sacs breathing, ribbons and fronds, the feather fan and the walkers in the windows. */
  private updateParts05(cues: StationCues): void {
    const k = this.kit;
    const g = this.under;
    for (const b of k.breaths ?? []) {
      if (breathSwell(b, cues.t, cues.still) === 0) continue;
      // A rim one pixel out round the sac's upper-left half (the lit side swells into view; the far side is its shadow).
      const r = b.r + 1;
      for (let i = 0; i < Math.ceil(r * 7); i++) {
        const a = Math.PI + (i / Math.ceil(r * 7)) * Math.PI * 1.1 - 0.15;
        g.fillStyle(SAC_SWELL, 1).fillRect(Math.round(this.x + b.at[0] + Math.cos(a) * r), Math.round(this.y + b.at[1] + Math.sin(a) * r), 1, 1);
      }
    }
    for (const rb of k.ribbons ?? []) {
      const pts = ribbonPoints(rb, cues.t, cues.still);
      pts.forEach(([px, py], i) => {
        const c = rb.colours[Math.min(rb.colours.length - 1, Math.floor((i / Math.max(1, pts.length)) * rb.colours.length))]!;
        g.fillStyle(c, 1).fillRect(this.x + px, this.y + py, 1, 1);
      });
    }
    for (const f of k.fans ?? []) {
      const spread = fanSpread(f, cues.t, cues.still);
      for (const [[ax, ay], [bx, by]] of fanVanes(f, spread)) {
        const len = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
        for (let s = 0; s <= len; s++) {
          const c = f.colours[Math.min(f.colours.length - 1, Math.floor((s / (len + 1)) * f.colours.length))]!;
          g.fillStyle(c, 1).fillRect(Math.round(this.x + ax + ((bx - ax) * s) / len), Math.round(this.y + ay + ((by - ay) * s) / len), 1, 1);
        }
      }
    }
    for (const w of k.walkers ?? []) for (const [px, py] of walkerPoints(w, cues.t, cues.still)) g.fillStyle(w.colour, 1).fillRect(this.x + px, this.y + py, 1, 2);
  }

  /** The M7-STATION-03 parts: mooring lines, the salvage jib, dishes, tank bubbles and the ward gate's aperture. */
  private updateParts03(cues: StationCues, dtSeconds: number): void {
    const k = this.kit;
    const g = this.under;
    for (const line of k.lines ?? []) {
      const pose = linePose(line, this.berthAt(line.berth), cues);
      if (pose === null) continue;
      // A rope from the spar's tip toward the nose: run out so far, its middle bowed by the ripple.
      const ax = line.at[0];
      const ay = line.at[1];
      const bx = ax + (pose.to[0] - ax) * pose.run;
      const by = ay + (pose.to[1] - ay) * pose.run;
      const len = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
      const nx = -(by - ay) / len;
      const ny = (bx - ax) / len;
      for (let s = 0; s <= len; s++) {
        const bow = Math.sin((s / len) * Math.PI) * pose.bow;
        const px = Math.round(this.x + ax + ((bx - ax) * s) / len + nx * bow);
        const py = Math.round(this.y + ay + ((by - ay) * s) / len + ny * bow);
        g.fillStyle(s % 3 === 0 ? HOSE_DARK : HOSE, 1).fillRect(px, py, 1, 1);
      }
    }
    (k.jibs ?? []).forEach((j, i) => {
      const pose = jibPose(j, cues.t, cues.still);
      const [tx, ty] = jibTip(j, pose.angle);
      this.rod(g, this.x + j.base[0], this.y + j.base[1], this.x + tx, this.y + ty, RUST_LIT, RUST, STEEL_DARK, true);
      this.loads[i]!.setPosition(this.x + tx, this.y + ty);
      for (const [sx, sy] of seamSparks(j, cues.t, pose.welding)) g.fillStyle(SPARK, 1).fillRect(this.x + sx, this.y + sy, 1, 1);
    });
    (k.dishes ?? []).forEach((d, i) => {
      const dish = this.dishes[i]!;
      const want = dishWant(d, this.aims, this.near, cues.t, cues.still);
      // Turn the short way round, eased; snapped when still.
      const diff = Math.atan2(Math.sin(want - dish.heading), Math.cos(want - dish.heading));
      dish.heading = cues.still ? want : dish.heading + diff * Math.min(1, dtSeconds * 1.5);
      dish.img.setRotation(Math.round(dish.heading / (Math.PI / 16)) * (Math.PI / 16));
    });
    for (const b of k.bubbles ?? []) for (const [bx, by] of bubblePoints(b, cues.t, cues.still)) g.fillStyle(0xc8f0ff, 1).fillRect(this.x + bx, this.y + by, 1, 1);
    (k.apertures ?? []).forEach((ap, i) => {
      const want = apertureWanted(ap, cues);
      const open = (this.apertures[i] = easePart(this.apertures[i]!, want.open, 60, dtSeconds, cues.still));
      const R = ap.max;
      const cx = this.x + ap.at[0];
      const cy = this.y + ap.at[1];
      const half = (r: number, y: number): number => (Math.abs(y) > r ? -1 : Math.floor(Math.min((r * Math.sqrt(3)) / 2, Math.sqrt(3) * (r - Math.abs(y)))));
      // The ward, row by row: the hexagon less the hole, a shimmer that runs down it.
      for (let y = -R; y <= R; y++) {
        const w = half(R, y);
        const h = open >= 1 ? half(open, y) : -1;
        const shade = WARD[(cues.still ? 0 : Math.floor(cues.t * 5 + y / 6)) % 4 === 0 ? 2 : 1];
        g.fillStyle(shade, 0.45);
        if (h < 0) g.fillRect(cx - w, cy + y, w * 2 + 1, 1);
        else {
          g.fillRect(cx - w, cy + y, w - h, 1);
          g.fillRect(cx + h + 1, cy + y, w - h, 1);
          g.fillStyle(WARD[3], 1).fillRect(cx - h - 1, cy + y, 1, 1).fillRect(cx + h + 1, cy + y, 1, 1);
        }
      }
      if (want.ripple !== null) {
        // A ring where the hull crosses the ward, running out from the hole to the frame.
        const r = Math.round(open + (R - open) * want.ripple);
        for (let y = -r; y <= r; y++) {
          const w = half(r, y);
          if (w >= 0 && inWardHex(w, y, r)) g.fillStyle(WARD[3], 1).fillRect(cx - w, cy + y, 1, 1).fillRect(cx + w, cy + y, 1, 1);
        }
      }
      if (ap.readout !== undefined && want.width !== null) {
        const label = String(want.width);
        [...label].forEach((ch, n) => {
          const glyph = DIGITS[ch] ?? '';
          for (let j = 0; j < glyph.length; j++) if (glyph[j] === '1') g.fillStyle(WARD[3], 1).fillRect(this.x + ap.readout![0] + n * 4 + (j % 3), this.y + ap.readout![1] + Math.floor(j / 3), 1, 1);
        });
      }
    });
  }

  /** Claws: eased toward what they want; a claw holding a handed rock keeps it, then draws it into the crusher. */
  private updateClaws(cues: StationCues, dtSeconds: number): void {
    const g = this.clawGfx;
    g.clear();
    (this.kit.claws ?? []).forEach((claw, i) => {
      const s = this.claws[i]!;
      const handed = this.handed !== null && this.handed.claw === i ? this.handed : null;
      let want = clawWanted(claw, cues);
      if (handed !== null) {
        // Held while the ship is moored; once it leaves the berth the intake runs (at once under Reduce motion).
        if (!cues.moored.has(claw.berth)) handed.ms += dtSeconds * 1000;
        const pose = intakePose(handed.ms, cues.still);
        const gripAt = Math.max(claw.rest, Math.min(claw.reach, s.reach));
        want = { reach: pose.draw > 0 ? gripAt + (claw.rest - gripAt) * pose.draw : gripAt, open: 0, grip: pose.gone ? null : handed.r };
        if (pose.draw > 0) s.reach = want.reach;
        const hub = this.hub(claw, s.reach);
        if (pose.gone) {
          this.handed = null;
          this.delivered += 1;
          this.rushFrom = cues.t;
          this.pourFrom = cues.t + (INTAKE.pourMs - INTAKE.chunksMs) / 1000;
          this.rockImg?.setVisible(false);
        } else {
          this.rockImg?.setFrame(handed.frames[Math.min(handed.frames.length - 1, pose.bite)]!).setPosition(Math.round(hub[0] + handed.dx), Math.round(hub[1] + handed.dy)).setVisible(true);
        }
      }
      s.reach = easePart(s.reach, want.reach, CLAW_RATE, dtSeconds, cues.still);
      s.open = easePart(s.open, want.open, CLAW_OPEN_RATE, dtSeconds, cues.still);
      s.grip = want.grip;
      const { hub, fingers } = clawFingers(claw, s.reach, s.open, s.grip);
      const ax = this.x + claw.at[0];
      const ay = this.y + claw.at[1];
      const hx = this.x + hub[0];
      const hy = this.y + hub[1];
      // The boom, the hub (a little brass hexagon) and the three fingers, each a jointed brass rod.
      if (s.reach > 1) this.rod(g, ax, ay, hx, hy, BRASS_LIT, BRASS, BRASS_DARK, claw.finger > 12);
      const hubR = claw.finger > 12 ? 3 : 1;
      g.fillStyle(BRASS_DARK, 1).fillRect(Math.round(hx) - hubR, Math.round(hy) - hubR, hubR * 2 + 1, hubR * 2 + 1);
      g.fillStyle(BRASS, 1).fillRect(Math.round(hx) - hubR + 1, Math.round(hy) - hubR + 1, hubR * 2 - 1, hubR * 2 - 1);
      for (const f of fingers) {
        const [p0, p1, p2] = f as [Offset, Offset, Offset];
        this.rod(g, this.x + p0[0], this.y + p0[1], this.x + p1[0], this.y + p1[1], BRASS_LIT, BRASS, BRASS_DARK, claw.finger > 12);
        this.rod(g, this.x + p1[0], this.y + p1[1], this.x + p2[0], this.y + p2[1], BRASS_LIT, BRASS, BRASS_DARK, claw.finger > 20);
        g.fillStyle(STEEL_LIT, 1).fillRect(Math.round(this.x + p2[0]), Math.round(this.y + p2[1]), 1, 1);
      }
    });
  }

  /** Tugs: to their contact points on the player's hull while they push it in, else home to their pads. */
  private updateTugs(cues: StationCues, dtSeconds: number, player: PlayerAtStation | null, berthKind: string | null): void {
    const tugs = this.kit.tugs;
    if (!tugs) return;
    const { targets, pushing } = tugTargets(tugs, { x: this.x, y: this.y }, player, berthKind, cues.still);
    const step = TUG_SPEED * Math.max(0, Math.min(0.1, dtSeconds));
    this.tugs.forEach((t, i) => {
      const to = targets[i]!;
      const d = Math.hypot(to.x - t.x, to.y - t.y);
      // Close in (or under Reduce motion), they hold their spot on the hull; else they fly to it, nose first.
      if (cues.still || d <= Math.max(step, pushing ? 14 : 1)) {
        t.x = to.x;
        t.y = to.y;
        t.heading = to.heading;
      } else {
        t.x += ((to.x - t.x) / d) * step;
        t.y += ((to.y - t.y) / d) * step;
        t.heading = Math.atan2(to.x - t.x, -(to.y - t.y));
      }
      // Whole pixels, the heading in sixteenths (a tug is too small to turn smoothly without smearing).
      t.img.setPosition(Math.round(t.x), Math.round(t.y)).setRotation(Math.round(t.heading / (Math.PI / 8)) * (Math.PI / 8));
    });
  }

  /** The furnace's pour and sparks, the tally board's marks and the belt's chunks. */
  private updateWorks(cues: StationCues): void {
    const k = this.kit;
    const g = this.lights;
    if (k.furnace && this.pour) {
      // A delivery sets off a pour of its own, a few seconds after the rock is crushed.
      const forced = this.pourFrom !== null && cues.t >= this.pourFrom && cues.t - this.pourFrom < k.furnace.pour ? pourLevel(k.furnace, cues.t - this.pourFrom, cues.still) : 0;
      const level = Math.max(pourLevel(k.furnace, cues.t, cues.still), forced);
      this.pour.setVisible(level >= 0.35);
      for (const [sx, sy] of pourSparks(k.furnace, cues.t, cues.still, 20)) g.fillStyle(SPARK, 1).fillRect(this.x + sx, this.y + sy, 1, 1);
    }
    if (k.tally) {
      const count = k.tally.base + (k.furnace ? poursBy(k.furnace, cues.still ? 0 : cues.t) : 0) + this.delivered;
      for (const [mx, my, w, h] of tallyMarks(k.tally, count)) g.fillStyle(OCHRE_LIT, 1).fillRect(this.x + mx, this.y + my, w, h);
    }
    if (k.conveyor) {
      const rush = this.rushFrom !== null && cues.t - this.rushFrom < 16 ? this.rushFrom : null;
      for (const [cx, cy] of conveyorChunks(k.conveyor, cues.t, cues.still, rush)) {
        g.fillStyle(RUST, 1).fillRect(this.x + cx, this.y + cy, 2, 2);
        g.fillStyle(RUST_LIT, 1).fillRect(this.x + cx, this.y + cy, 1, 1);
      }
    }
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
    this.clawGfx.destroy();
    this.rockImg?.destroy();
    for (const t of this.tugs) t.img.destroy();
    this.pour?.destroy();
    this.lights.destroy();
    if (this.crane) for (const img of [this.crane.bridge, this.crane.trolley, this.crane.box]) img.destroy();
    for (const r of this.radars) r.destroy();
    this.roof?.destroy();
    for (const img of [...this.shows, ...this.booms, ...this.loads, ...this.dishes.map((d) => d.img)]) img.destroy();
    this.under.destroy();
    this.over?.destroy();
  }
}
