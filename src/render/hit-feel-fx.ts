import { rotateAnchor } from './pixel-math.ts';
import {
  addNumber, edgeFlash, flamePixels, glyphCells, hash, hullFlash, impactSpec, numberLook, numberText, pruneNumbers, rampAt, RAMPS, ricochetSpec, stepAlpha, stepChip, stillCount, staggerOffset, staggerPixels,
  damageLook, HIT_FEEL, hitTier, EDGE_FLASH_MS, NO_CHIP,
  type ChipBar, type DamageNumber, type HitPart, type ImpactSpec, type NumberKind,
} from './hit-feel.ts';

/**
 * Hit feel's pools and drawing (M7-COMBAT-OOMPH): the impact particles, the damage numbers, each hostile's flash and
 * stagger, the hurt-hull sparks and fires, the edge flash of a hit on you, and the chips on the in-world bars. The
 * rules are in src/render/hit-feel.ts; this keeps the state, steps it on its own clock (frozen while paused or while
 * a hitstop holds the frame, because the scene does not call it then) and draws through a `FeelSink`, so it runs and
 * is tested without Phaser. Render memory only: nothing here touches game state.
 *
 * Phone budget: the particles live in one fixed pool of `FEEL_CAPS.particles` (reused, never grown; a full pool drops
 * new ones), the numbers are capped at `NUMBERS.cap`, the edge flashes at two.
 */

export interface FeelSink {
  fill(colour: number, alpha: number, x: number, y: number, w: number, h: number): void;
  line(colour: number, alpha: number, x0: number, y0: number, x1: number, y1: number): void;
  ring(colour: number, alpha: number, x: number, y: number, r: number): void;
  disc(colour: number, alpha: number, x: number, y: number, r: number): void;
}

export const FEEL_CAPS = { particles: 260, edges: 2 } as const;

/** Particle kinds (plain numbers: no enums under Node type stripping). */
const Kind = { Dot: 0, Streak: 1, Chip: 2, Ring: 3, Glow: 4, Arc: 5, Scorch: 6, Flare: 7, Pop: 8 } as const;
type Kind = (typeof Kind)[keyof typeof Kind];

interface Particle {
  alive: boolean;
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  ramp: readonly number[];
  attach: string | null;
  ox: number;
  oy: number;
  drag: number;
  seed: number;
  angle: number;
}

/** A hostile as drawn this frame, for its damage look. `points` are pivot-relative hull points (north up). */
export interface HostileDraw {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly radius: number;
  readonly hullShare: number;
  readonly points: readonly (readonly [number, number])[];
  /** A ship with its own engines and damage smoke (src/render/ship-fx-layer.ts) does not get the smoke here. */
  readonly ownSmoke: boolean;
}

/** One HostileHit as the scene read it. */
export interface FeltHit {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  /** The shot's direction (from the shooter toward the hostile), world radians. */
  readonly angle: number;
  readonly parts: readonly HitPart[];
  readonly shield: number;
  readonly hull: number;
  readonly deflected: number;
  /** The whole hit's share (src/render/hit-feel.ts `hitShare`). */
  readonly share: number;
}

interface HostileFeel {
  lastFlashAt: number;
  flashFrames: number;
  flashColour: number;
  staggerAt: number;
  staggerAngle: number;
  staggerPx: number;
  sparkClock: number;
  smokeClock: number;
  emberClock: number;
}

export interface FeelCounters {
  impacts: Record<string, number>;
  ricochets: number;
  flashes: number;
  staggers: number;
  numbers: number;
  numbersPeak: number;
  particlesPeak: number;
  dropped: number;
  edgeFlashes: number;
  burning: number;
  sparking: number;
  drawMs: number;
  drawFrames: number;
  drawMsPeak: number;
}

export class HitFeelFx {
  private clock = 0;
  private readonly pool: Particle[] = [];
  private cursor = 0;
  private alive = 0;
  private numbers: DamageNumber[] = [];
  private readonly hostiles = new Map<string, HostileFeel>();
  private edges: { at: number; angle: number; share: number; hull: boolean }[] = [];
  private readonly chips = new Map<string, ChipBar>();
  private hitSeq = 0;
  readonly seen: FeelCounters = { impacts: {}, ricochets: 0, flashes: 0, staggers: 0, numbers: 0, numbersPeak: 0, particlesPeak: 0, dropped: 0, edgeFlashes: 0, burning: 0, sparking: 0, drawMs: 0, drawFrames: 0, drawMsPeak: 0 };

  constructor() {
    for (let i = 0; i < FEEL_CAPS.particles; i++) this.pool.push({ alive: false, kind: Kind.Dot, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, size: 1, ramp: RAMPS.metal, attach: null, ox: 0, oy: 0, drag: 1, seed: 0, angle: 0 });
  }

  /** The effects clock (ms). */
  get now(): number {
    return this.clock;
  }

  get particleCount(): number {
    return this.alive;
  }

  get numberCount(): number {
    return this.numbers.length;
  }

  get numbersShown(): readonly { readonly target: string; readonly kind: NumberKind; readonly text: string; readonly crit: boolean }[] {
    return this.numbers.map((n) => ({ target: n.target, kind: n.kind, text: numberText(n.milli), crit: n.crit }));
  }

  /** Advances the effects clock and ages everything (0 while paused). */
  advance(dtMs: number): void {
    const dt = Number.isFinite(dtMs) && dtMs > 0 ? Math.min(dtMs, 100) : 0;
    this.clock += dt;
    if (dt === 0) return;
    const s = dt / 1000;
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        this.alive--;
        continue;
      }
      if (p.attach === null) {
        p.x += p.vx * s;
        p.y += p.vy * s;
        const keep = Math.pow(p.drag, s);
        p.vx *= keep;
        p.vy *= keep;
      }
    }
  }

  /** One drawn frame went by: flashes count down in drawn frames (a held frame keeps its flash). */
  frameDrawn(): void {
    for (const h of this.hostiles.values()) if (h.flashFrames > 0) h.flashFrames--;
  }

  private feel(id: string): HostileFeel {
    let f = this.hostiles.get(id);
    if (!f) {
      f = { lastFlashAt: -Infinity, flashFrames: 0, flashColour: 0xffffff, staggerAt: -Infinity, staggerAngle: 0, staggerPx: 0, sparkClock: 0, smokeClock: 0, emberClock: 0 };
      this.hostiles.set(id, f);
    }
    return f;
  }

  forget(id: string): void {
    this.hostiles.delete(id);
    this.chips.delete(`${id}:hull`);
    this.chips.delete(`${id}:shield`);
  }

  reset(): void {
    for (const p of this.pool) p.alive = false;
    this.alive = 0;
    this.numbers = [];
    this.hostiles.clear();
    this.edges = [];
    this.chips.clear();
  }

  private emit(kind: Kind, x: number, y: number, vx: number, vy: number, lifeMs: number, size: number, ramp: readonly number[], drag = 0.25, attach: string | null = null, ox = 0, oy = 0, angle = 0): void {
    if (this.alive >= FEEL_CAPS.particles) {
      this.seen.dropped++;
      return;
    }
    for (let k = 0; k < FEEL_CAPS.particles; k++) {
      const i = (this.cursor + k) % FEEL_CAPS.particles;
      const p = this.pool[i]!;
      if (p.alive) continue;
      p.alive = true;
      p.kind = kind;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.age = 0;
      p.life = Math.max(1, lifeMs);
      p.size = size;
      p.ramp = ramp;
      p.attach = attach;
      p.ox = ox;
      p.oy = oy;
      p.drag = drag;
      p.seed = (this.hitSeq * 131 + i * 17) | 0;
      p.angle = angle;
      this.cursor = (i + 1) % FEEL_CAPS.particles;
      this.alive++;
      this.seen.particlesPeak = Math.max(this.seen.particlesPeak, this.alive);
      return;
    }
  }

  /**
   * A HostileHit: the hull flash and stagger (hull damage only), an impact per gun that hit at the side facing the
   * shot, a ricochet for armour, and the numbers (when `numbersOn`).
   */
  hostileHit(hit: FeltHit, still: boolean, numbersOn: boolean): void {
    this.hitSeq++;
    const f = this.feel(hit.id);
    const now = this.clock;
    const top = hit.parts[0];
    if (hit.hull > 0) {
      const flash = hullFlash(f.lastFlashAt, now, hit.share, still);
      if (flash) {
        f.lastFlashAt = now;
        f.flashFrames = flash.frames;
        f.flashColour = flash.colour;
        this.seen.flashes++;
      }
      const px = staggerPixels(hit.share, top?.weapon ?? 'other');
      const since = now - f.staggerAt;
      const left = still || !(since < HIT_FEEL.staggerMs) ? 0 : Math.max(0, Math.ceil(f.staggerPx * (1 - since / HIT_FEEL.staggerMs)));
      if (!still && px > 0 && px >= left) {
        f.staggerAt = now;
        f.staggerAngle = hit.angle;
        f.staggerPx = px;
        this.seen.staggers++;
      }
    }
    const shieldOnly = hit.hull <= 0 && hit.shield > 0;
    hit.parts.forEach((part, k) => this.impact(hit, impactSpec(part.weapon, hitTier(part.share)), k, shieldOnly, still));
    if (hit.deflected > 0) {
      this.impact(hit, ricochetSpec(), hit.parts.length, false, still);
      this.seen.ricochets++;
    }
    if (numbersOn) {
      const crit = hitTier(hit.share) >= 4;
      const nx = Math.round(hit.x);
      const ny = Math.round(hit.y - hit.radius);
      if (hit.shield > 0) addNumber(this.numbers, hit.id, 'shield', hit.shield, crit && hit.hull <= 0, now, nx, ny);
      if (hit.hull > 0) addNumber(this.numbers, hit.id, 'hull', hit.hull, crit, now, nx, ny);
      if (hit.deflected > 0 && hit.hull <= 0 && hit.shield <= 0) addNumber(this.numbers, hit.id, 'deflected', hit.deflected, false, now, nx, ny);
      this.seen.numbers++;
      this.seen.numbersPeak = Math.max(this.seen.numbersPeak, this.numbers.length);
    }
  }

  private impact(hit: FeltHit, spec: ImpactSpec, k: number, shieldOnly: boolean, still: boolean): void {
    this.seen.impacts[spec.weapon] = (this.seen.impacts[spec.weapon] ?? 0) + 1;
    // The contact: on the hull edge facing the shot (just outside it on a shield), nudged along it so a run of hits spreads.
    const back = hit.angle + Math.PI;
    const r = shieldOnly ? hit.radius + 3 : Math.max(3, Math.round(hit.radius * 0.6));
    const jitter = ((hash(this.hitSeq, k, 7) % 5) - 2) * Math.max(1, Math.round(hit.radius / 6));
    const tx = -Math.sin(back);
    const ty = Math.cos(back);
    const ox = Math.round(Math.cos(back) * r + tx * jitter);
    const oy = Math.round(Math.sin(back) * r + ty * jitter);
    const cx = hit.x + ox;
    const cy = hit.y + oy;
    const sparks = stillCount(spec.sparks, still);
    for (let i = 0; i < sparks; i++) {
      const h = hash(this.hitSeq, k, i);
      const u = sparks <= 1 ? 0.5 : i / (sparks - 1);
      const base = spec.throw === 'back' ? back : spec.throw === 'through' ? hit.angle : spec.throw === 'glance' ? back + ((this.hitSeq + k) % 2 ? 1.25 : -1.25) : (i / Math.max(1, sparks)) * Math.PI * 2;
      const a = spec.throw === 'radial' ? base + ((h % 100) / 100) * 0.6 : base + (u - 0.5) * 2 * spec.spread + (((h >> 8) % 20) - 10) / 100;
      const speed = spec.speed[0] + ((h >> 4) % 100) / 100 * (spec.speed[1] - spec.speed[0]);
      const life = (spec.life[0] + ((h >> 12) % 100) / 100 * (spec.life[1] - spec.life[0])) * 1000;
      // A railgun's spray leaves from the far side of the hull.
      const sx = spec.throw === 'through' ? hit.x - ox * 0.8 : cx;
      const sy = spec.throw === 'through' ? hit.y - oy * 0.8 : cy;
      this.emit(spec.streaks ? Kind.Streak : Kind.Dot, sx, sy, Math.cos(a) * speed, Math.sin(a) * speed, life, spec.streaks ? 3 + (h % 4) : i % 4 === 0 ? 2 : 1, spec.sparkRamp, 0.2);
    }
    if (spec.pop > 0) this.emit(Kind.Pop, cx, cy, 0, 0, 80, spec.pop, spec.sparkRamp, 1, hit.id, ox, oy);
    if (spec.flare > 0) this.emit(Kind.Flare, cx, cy, 0, 0, 130, spec.flare, spec.sparkRamp, 1, hit.id, ox, oy);
    if (spec.ring > 0) this.emit(Kind.Ring, cx, cy, 0, 0, 280, spec.ring, RAMPS.blast, 1, hit.id, ox, oy);
    if (spec.arcMs > 0) {
      this.emit(Kind.Arc, cx, cy, 0, 0, spec.arcMs, spec.arcLinks, RAMPS.ion, 1, hit.id, ox, oy, back + Math.PI / 2);
      // A big ion hit throws a second arc the other way across the hull.
      if (spec.arcLinks >= 5) this.emit(Kind.Arc, cx, cy, 0, 0, Math.round(spec.arcMs * 0.7), spec.arcLinks - 1, RAMPS.ion, 1, hit.id, ox, oy, back - Math.PI / 3);
    }
    if (shieldOnly) return;
    const chips = stillCount(spec.chips, still);
    for (let i = 0; i < chips; i++) {
      const h = hash(this.hitSeq, k, 40 + i);
      const a = back + (((h % 100) / 100) - 0.5) * 2.2;
      const speed = 14 + (h >> 7) % 22;
      this.emit(Kind.Chip, cx, cy, Math.cos(a) * speed, Math.sin(a) * speed, 600 + ((h >> 3) % 300), spec.weapon === 'missile' && i % 2 ? 1 : 2, RAMPS.steel, 0.5);
    }
    if (spec.glow > 0) this.emit(Kind.Glow, cx, cy, 0, 0, spec.glowMs, spec.glow, spec.glowRamp, 1, hit.id, ox, oy);
    if (spec.scorchMs > 0) this.emit(Kind.Scorch, cx, cy, 0, 0, spec.scorchMs, 2, RAMPS.laser, 1, hit.id, ox, oy);
  }

  /** A hit on you: the edge flash toward the shooter (`angle` from you to it). */
  playerHit(angle: number, share: number, hull: boolean): void {
    if (!Number.isFinite(angle)) return;
    this.edges.push({ at: this.clock, angle, share, hull });
    while (this.edges.length > FEEL_CAPS.edges) this.edges.shift();
    this.seen.edgeFlashes++;
  }

  /** A hostile's drawn offset (its stagger) and its flash colour this frame, if any. */
  look(id: string, still: boolean): { readonly dx: number; readonly dy: number; readonly flash: number | null } {
    const f = this.hostiles.get(id);
    if (!f) return { dx: 0, dy: 0, flash: null };
    const off = staggerOffset(this.clock - f.staggerAt, f.staggerAngle, f.staggerPx, still);
    return { dx: off.x, dy: off.y, flash: !still && f.flashFrames > 0 ? f.flashColour : null };
  }

  /** An in-world bar's chip (`key` "<id>:hull" or "<id>:shield"). */
  chip(key: string, value: number, still: boolean): ChipBar {
    const next = stepChip(this.chips.get(key) ?? NO_CHIP, value, this.clock, still);
    this.chips.set(key, next);
    return next;
  }

  /**
   * The hurt hulls: sparks under 35% hull, small fires under 15%, from points on each hull (its compiled embers and
   * leaks, else points inside its outline), and smoke under 60% for a hostile with no smoke of its own (a creature).
   */
  drawDamage(sink: FeelSink, list: readonly HostileDraw[], dtMs: number, still: boolean): void {
    const dt = Number.isFinite(dtMs) && dtMs > 0 ? Math.min(dtMs, 100) : 0;
    let burning = 0;
    let sparking = 0;
    for (const h of list) {
      const look = damageLook(h.hullShare);
      if (look === 'none') continue;
      const f = this.feel(h.id);
      const pts = h.points.length > 0 ? h.points : fallbackPoints(h.radius);
      const at = (i: number): { x: number; y: number } => {
        const p = pts[i % pts.length]!;
        const o = rotateAnchor(p[0], p[1], h.heading);
        return { x: Math.round(h.x + o.x), y: Math.round(h.y + o.y) };
      };
      const seed = hash(h.id.length, h.id.charCodeAt(h.id.length - 1) || 0);
      if (!h.ownSmoke) {
        f.smokeClock += dt * (still ? 0.5 : 1);
        while (f.smokeClock >= 170) {
          f.smokeClock -= 170;
          const p = at(hash(Math.floor(this.clock / 170), seed));
          const a = -Math.PI / 2 + ((hash(Math.floor(this.clock), seed, 3) % 100) / 100 - 0.5);
          this.emit(Kind.Dot, p.x, p.y, Math.cos(a) * 10, Math.sin(a) * 10, 700, 2, RAMPS.steel, 0.4);
        }
      }
      if (look === 'sparks' || look === 'fire') {
        sparking++;
        f.sparkClock += dt * (still ? 0.5 : 1);
        const gap = 320 + (hash(Math.floor(this.clock / 320), seed) % 280);
        if (f.sparkClock >= gap) {
          f.sparkClock = 0;
          const p = at(hash(Math.floor(this.clock), seed, 5));
          const n = still ? 1 : 3;
          for (let k = 0; k < n; k++) {
            const a = (hash(k, Math.floor(this.clock), seed) % 360) * (Math.PI / 180);
            const v = 35 + (hash(k, seed, 9) % 45);
            this.emit(Kind.Dot, p.x, p.y, Math.cos(a) * v, Math.sin(a) * v, 180 + k * 50, 1, RAMPS.metal, 0.2);
          }
        }
      }
      if (look === 'fire') {
        burning++;
        const fires = Math.min(2, pts.length);
        for (let i = 0; i < fires; i++) {
          const p = at(i * 2 + 1);
          for (const c of flamePixels(this.clock, seed + i * 31, still)) sink.fill(c.colour, 1, p.x + c.x, p.y + c.y, 1, 1);
        }
        f.emberClock += dt;
        if (f.emberClock >= 200 && !still) {
          f.emberClock = 0;
          const p = at(hash(Math.floor(this.clock / 200), seed, 2) % 2 === 0 ? 1 : 3);
          this.emit(Kind.Dot, p.x, p.y - 2, ((hash(Math.floor(this.clock), seed) % 9) - 4), -18, 420, 1, [0xffd27a, 0xf08a3c, 0xc35454], 0.5);
        }
      }
    }
    this.seen.burning = burning;
    this.seen.sparking = sparking;
  }

  /** Every live particle: impacts, sparks and smoke. Attached ones (a glow, an arc, a scorch) follow their hostile. */
  drawParticles(sink: FeelSink, where: (id: string) => { readonly x: number; readonly y: number } | null, still: boolean): void {
    for (const p of this.pool) {
      if (!p.alive) continue;
      if (p.attach !== null) {
        const host = where(p.attach);
        if (host) {
          p.x = host.x + p.ox;
          p.y = host.y + p.oy;
        }
      }
      const t = p.age / p.life;
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      const colour = rampAt(p.ramp, t);
      const alpha = stepAlpha(t);
      switch (p.kind) {
        case Kind.Dot: {
          // A hot spark starts a pixel bigger (it reads at phone size), then thins.
          const size = p.size + (t < 0.3 && p.ramp !== RAMPS.steel ? 1 : 0);
          sink.fill(colour, alpha, x, y, size, size);
          break;
        }
        case Kind.Streak: {
          const v = Math.hypot(p.vx, p.vy) || 1;
          sink.line(colour, alpha, x, y, Math.round(x - (p.vx / v) * p.size), Math.round(y - (p.vy / v) * p.size));
          break;
        }
        case Kind.Chip: {
          const swap = !still && Math.floor(p.age / 120) % 2 === 1;
          sink.fill(0x152137, alpha, x - 1, y - 1, (swap ? 1 : p.size) + 2, (swap ? p.size : 1) + 2);
          sink.fill(colour, alpha, x, y, swap ? 1 : p.size, swap ? p.size : 1);
          break;
        }
        case Kind.Ring: {
          const r = Math.round(2 + (p.size - 2) * Math.min(1, t * 1.6));
          if (p.age < 50) sink.disc(0xffd6a8, 1, x, y, Math.max(2, Math.round(p.size / 2)));
          sink.ring(colour, alpha, x, y, r);
          if (t < 0.5 && r > 3) sink.ring(colour, alpha, x, y, r - 1);
          break;
        }
        case Kind.Pop: {
          // Hot white core, a ring of the gun's second tone, shrinking over its few frames.
          const r = Math.max(1, p.size - Math.floor(t * 2));
          sink.disc(p.ramp[1] ?? colour, 1, x, y, r + 1);
          sink.disc(p.ramp[0] ?? 0xffffff, 1, x, y, r);
          break;
        }
        case Kind.Glow: {
          const r = Math.max(1, Math.round(p.size * (1 - t * 0.6)));
          sink.disc(colour, 1, x, y, r);
          if (t < 0.35) sink.fill(0xffffff, 1, x, y, 1, 1);
          break;
        }
        case Kind.Arc:
          this.drawArc(sink, p, x, y, t, still);
          break;
        case Kind.Scorch:
          if (t < 0.15) sink.fill(0xffd27a, 1, x, y, 1, 1);
          else if (t < 0.55) {
            sink.fill(0x883a47, alpha, x - 1, y, 2, 1);
            sink.fill(0x512636, alpha, x, y - 1, 1, 2);
          } else sink.fill(0x253651, alpha, x, y, 1, 1);
          break;
        case Kind.Flare: {
          const arm = p.age < 70 ? p.size : Math.max(1, p.size - 2);
          if (p.age < 40) sink.fill(p.ramp[0] ?? 0xffffff, 1, x - 1, y - 1, 3, 3);
          sink.fill(p.ramp[1] ?? colour, 1, x - arm, y, arm * 2 + 1, 1);
          sink.fill(p.ramp[1] ?? colour, 1, x, y - arm, 1, arm * 2 + 1);
          sink.fill(p.ramp[0] ?? 0xffffff, 1, x, y, 1, 1);
          break;
        }
      }
    }
  }

  /** An ion arc: a jagged line crawling along the hull from the contact, re-drawn each 50 ms (fixed under Reduce motion). */
  private drawArc(sink: FeelSink, p: Particle, x: number, y: number, t: number, still: boolean): void {
    const beat = still ? 0 : Math.floor(p.age / 50);
    if (!still && hash(beat, p.seed) % 4 === 0 && t > 0.2) return;
    const links = Math.max(2, Math.round(p.size));
    const ux = Math.cos(p.angle);
    const uy = Math.sin(p.angle);
    const side = hash(p.seed, 1) % 2 ? 1 : -1;
    let px = x - Math.round(ux * links * 2);
    let py = y - Math.round(uy * links * 2);
    const colour = beat % 2 === 0 ? 0xeef0ff : 0xc8ceff;
    const alpha = stepAlpha(t);
    const fork = Math.floor(links / 2);
    for (let i = 0; i < links; i++) {
      const j = (hash(beat, p.seed, i) % 5) - 2;
      const nx = Math.round(px + ux * 4 - uy * j * side);
      const ny = Math.round(py + uy * 4 + ux * j * side);
      // A deep violet shadow a pixel down-right, so the arc reads over a bright hull, then the bright line.
      sink.line(0x5a4ae0, alpha, px + 1, py + 1, nx + 1, ny + 1);
      sink.line(i % 2 ? 0x8fa0ff : colour, alpha, px, py, nx, ny);
      // Every other beat a short branch splits off the middle link.
      if (i === fork && beat % 2 === 1) {
        const bx = Math.round(nx - uy * 4 * side + ux * 2);
        const by = Math.round(ny + ux * 4 * side + uy * 2);
        sink.line(0x8fa0ff, alpha, nx, ny, bx, by);
      }
      px = nx;
      py = ny;
    }
    if (beat % 3 === 0) sink.fill(0xeef0ff, 1, px, py, 1, 1);
  }

  /** The damage numbers, over everything, anchored above their hostile (where it was last, once gone). */
  drawNumbers(sink: FeelSink, where: (id: string) => { readonly x: number; readonly y: number; readonly radius: number } | null, still: boolean): void {
    pruneNumbers(this.numbers, this.clock);
    // Lanes above the hostile: shield on top, hull under it, deflected under that.
    const lane: Readonly<Record<NumberKind, number>> = { shield: -8, hull: 0, deflected: 8 };
    for (const n of this.numbers) {
      // A tally under half a point (a shield's last sliver) waits until it adds up to a whole one.
      if (n.milli < 500) continue;
      const look = numberLook(n, this.clock, still);
      if (!look) continue;
      const host = where(n.target);
      if (host) {
        n.x = Math.round(host.x);
        n.y = Math.round(host.y - host.radius);
      }
      const text = numberText(n.milli);
      const g = glyphCells(text, look.scale);
      const x0 = n.x - Math.floor(g.w / 2) + (n.kind === 'shield' ? -2 : n.kind === 'deflected' ? 2 : 0);
      const y0 = n.y - 8 - g.h - look.rise + lane[n.kind] * (look.scale > 1 && n.kind === 'hull' ? 0 : 1);
      const s = Math.max(1, Math.floor(look.scale));
      for (const c of g.cells) sink.fill(0x080d19, look.alpha, x0 + c.x - 1, y0 + c.y - 1, s + 2, s + 2);
      for (const c of g.cells) sink.fill(look.colour, look.alpha, x0 + c.x, y0 + c.y, s, s);
    }
  }

  /** The edge flash of hits on you, in view pixels offset to the view's top-left (world `vx`, `vy`). */
  drawEdges(sink: FeelSink, vx: number, vy: number, w: number, h: number, still: boolean): void {
    this.edges = this.edges.filter((e) => this.clock - e.at < EDGE_FLASH_MS);
    for (const e of this.edges) for (const r of edgeFlash(this.clock - e.at, e.angle, e.share, e.hull, w, h, still)) sink.fill(r.colour, r.alpha, Math.round(vx) + r.x, Math.round(vy) + r.y, r.w, r.h);
  }

  /** QA: a frame's drawing time, in ms. */
  noteDraw(ms: number): void {
    if (!Number.isFinite(ms)) return;
    this.seen.drawMs += ms;
    this.seen.drawFrames++;
    this.seen.drawMsPeak = Math.max(this.seen.drawMsPeak, ms);
  }
}

/** Points inside a hull with no compiled damage map: three, about half way out. */
function fallbackPoints(radius: number): (readonly [number, number])[] {
  const r = Math.max(3, radius);
  return [[Math.round(r * 0.35), Math.round(r * 0.2)], [Math.round(-r * 0.3), Math.round(-r * 0.25)], [Math.round(r * 0.1), Math.round(r * 0.4)], [Math.round(-r * 0.15), Math.round(r * 0.05)]];
}
