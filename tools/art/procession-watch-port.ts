import { PROCESSION_WATCH, PROCESSION_WATCH_KIT, pierRoot } from '../../src/render/ports/procession-watch.ts';
import { FLAT, hash, norm3, Painter, stencil, stencilWidth, type Emit } from './lib/port-paint.ts';

/**
 * Draws Procession Watch as a port (M7-STATION-05, `station.choir.procession-watch-port`), the Choir of Routes' comet
 * watch in the Pale (docs/design/stations/station-looks-2026-12.md §4.8). Built the Ool way and sung the Nimbri way
 * (art/style/design-languages.md): hung from sacs on a steel harness, teal lamps, feathered vanes; nothing armoured.
 *
 * - **The lantern hall:** a round pale hall (meridian-pale), a ring of teal windows (the Nimbri crossing them are drawn
 *   live), the big humstone heart in the middle, PROCESSION WATCH painted on its roof.
 * - **The docking ring** (steel) on four spokes, with **six blessed piers**, three a side, each numbered and with the
 *   Choir's flight sigil (a square stood on its point) on a plate beside its tip.
 * - **Four buoyancy sacs** (ool-mist) on steel harness struts, each in a harness net, the hall hung between them; the
 *   lower two smaller. The Long Line's bollard on the north-east sac's crown.
 * - **The singing mast** north: three pairs of vela-alloy horn resonators, the fan's boss, the cyan lamp's housing.
 * - **The procession pier** south, with the sigil plates of First in Line and Second in Line on its flanks.
 * - **The comet-watch telescope's boom** south-east (the frosted scope turns live: its own sprite).
 *
 * Breathing sacs, ribbons, the feather fan, the lamps, the sigils and the walkers are drawn live (src/render/station-rig.ts).
 * Same painter as the other ports (tools/art/lib/port-paint.ts). Packed on atlas page 1 (tools/art/lib/build.ts). No
 * randomness, no external input. Candidate art. Usage: node tools/art/procession-watch-port.ts
 */

const P = new Painter();
const { set, get, glow, line, plate, ball, tube } = P;
const W = PROCESSION_WATCH;

function drawStruts(): void {
  // Harness struts from the ring to each sac, steel, banded.
  for (const s of W.sacs) {
    const d = Math.hypot(s.x, s.y);
    const ux = s.x / d;
    const uy = s.y / d;
    tube(ux * (W.ring.outer - 3), uy * (W.ring.outer - 3), ux * (d - s.r + 3), uy * (d - s.r + 3), 4, 'steel', 7);
  }
}

function drawSacs(): void {
  for (const s of W.sacs) {
    ball(s.x, s.y, s.r, 'ool-mist');
    // The harness net: a ring round the crown and straps down to the rim, in steel.
    const ring = Math.round(s.r * 0.62);
    for (let a = 0; a < 360; a += 1) {
      const x = Math.floor(s.x + Math.cos((a * Math.PI) / 180) * ring);
      const y = Math.floor(s.y + Math.sin((a * Math.PI) / 180) * ring);
      if (get(x, y)) set(x, y, 'steel', norm3(-0.3, -0.3, 0.9));
    }
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + Math.PI / 8;
      line(Math.floor(s.x + Math.cos(a) * ring), Math.floor(s.y + Math.sin(a) * ring), Math.floor(s.x + Math.cos(a) * (s.r - 1.5)), Math.floor(s.y + Math.sin(a) * (s.r - 1.5)), 'steel', null, norm3(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.8), -1);
    }
    // Faint gores between the straps (the envelope's panels).
    for (let y = -s.r; y <= s.r; y++) {
      for (let x = -s.r; x <= s.r; x++) {
        const p = get(Math.floor(s.x) + x, Math.floor(s.y) + y);
        if (p === undefined || p.ramp !== 'ool-mist') continue;
        const a = Math.atan2(y + 0.5, x + 0.5);
        const r = Math.hypot(x + 0.5, y + 0.5);
        if (r > ring + 2 && Math.abs(((a / (Math.PI / 8) + 64) % 2) - 1) < 0.08) p.off = -1;
      }
    }
    // The harness collar where the strut takes hold, on the side toward the hall.
    const d = Math.hypot(s.x, s.y);
    ball(s.x - (s.x / d) * (s.r - 2), s.y - (s.y / d) * (s.r - 2), 4, 'steel');
  }
  // The Long Line's bollard on the north-east sac's crown.
  const [fx, fy] = W.line.fast;
  ball(fx + 0.5, fy + 0.5, 3, 'steel');
  glow(fx, fy, 'steel', 1);
}

function drawRing(): void {
  for (let y = -W.ring.outer - 1; y <= W.ring.outer; y++) {
    for (let x = -W.ring.outer - 1; x <= W.ring.outer; x++) {
      const qx = x + 0.5;
      const qy = y + 0.5;
      const r = Math.hypot(qx, qy);
      if (r < W.ring.inner || r > W.ring.outer) continue;
      const u = ((r - W.ring.inner) / (W.ring.outer - W.ring.inner)) * 2 - 1;
      const n = norm3((qx / r) * u * 0.85, (qy / r) * u * 0.85, Math.sqrt(Math.max(0, 1 - u * u)) + 0.2);
      const arc = Math.atan2(qy, qx) * r;
      set(x, y, 'steel', n, Math.floor(arc + 400) % 16 === 0 ? -1 : 0);
    }
  }
  // Four spokes from the hall to the ring.
  for (const deg of [45, 135, 225, 315]) {
    const a = (deg * Math.PI) / 180;
    tube(Math.cos(a) * (W.hall.r - 2), Math.sin(a) * (W.hall.r - 2), Math.cos(a) * (W.ring.inner + 1), Math.sin(a) * (W.ring.inner + 1), 5, 'steel', 6);
  }
}

function drawHall(): void {
  // The lantern hall: a pale dome.
  for (let y = -W.hall.r; y <= W.hall.r; y++) {
    for (let x = -W.hall.r; x <= W.hall.r; x++) {
      const dx = (x + 0.5) / W.hall.r;
      const dy = (y + 0.5) / W.hall.r;
      const d2 = dx * dx + dy * dy;
      if (d2 > 1) continue;
      const rim = d2 > 0.9;
      const r = Math.hypot(x + 0.5, y + 0.5);
      const a = (Math.atan2(y + 0.5, x + 0.5) * 180) / Math.PI + 360;
      // Panel seams: a ring at 34, radial seams every 30 degrees outside it.
      const seam = Math.abs(r - 34) < 0.5 || (r > 34 && r < W.hall.windows - 3 && a % 30 < 30 / r);
      set(x, y, 'meridian-pale', norm3(dx * 0.7, dy * 0.7, Math.sqrt(1 - d2) + 0.35), rim || seam ? -1 : 0);
    }
  }
  // The ring of teal windows.
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    const cx = Math.round(Math.cos(a) * W.hall.windows);
    const cy = Math.round(Math.sin(a) * W.hall.windows);
    for (let y = -2; y <= 1; y++) for (let x = -1; x <= 1; x++) glow(cx + x, cy + y, 'coolant-teal', y === -2 ? 1 : x === -1 && y === -1 ? 4 : 3);
  }
  // The humstone heart: a big violet stone in a pale collar, lit from inside.
  for (let y = -W.hall.heart - 3; y <= W.hall.heart + 3; y++) {
    for (let x = -W.hall.heart - 3; x <= W.hall.heart + 3; x++) {
      const r = Math.hypot(x + 0.5, y + 0.5);
      if (r > W.hall.heart + 3) continue;
      if (r > W.hall.heart) set(x, y, 'meridian-pale', norm3((x + 0.5) / r, (y + 0.5) / r, 0.5), -1);
      else glow(x, y, 'magic-violet', r > W.hall.heart - 2 ? 2 : hash(x, y, 9) < 0.1 ? 5 : r < 6 ? 4 : 3);
    }
  }
  // PROCESSION WATCH on the roof, south of the heart.
  stencil('PROCESSION', -Math.floor(stencilWidth('PROCESSION') / 2), 24, 'steel', 1, 0.04);
  stencil('WATCH', -Math.floor(stencilWidth('WATCH') / 2), 31, 'steel', 1, 0.04);
}

function drawPiers(): void {
  for (const p of W.piers) {
    const root = pierRoot(p.y) - 2;
    for (let x = root; x <= W.pier.tip; x++) {
      for (let dy = -W.pier.half; dy <= W.pier.half - 1; dy++) {
        const u = (dy + 0.5) / W.pier.half;
        set(p.side * x - (p.side < 0 ? 1 : 0), p.y + dy, 'steel', norm3(0, u * 0.8, Math.sqrt(Math.max(0, 1 - u * u)) + 0.25), x % 9 === 0 ? -1 : 0);
      }
    }
    // A bumper at the tip, where a ship rests its nose.
    for (let dy = -W.pier.half; dy <= W.pier.half - 1; dy++) glow(p.side * W.pier.tip - (p.side < 0 ? 1 : 0), p.y + dy, 'ool-mist', 2);
    // Its number by the root.
    const label = String(p.n);
    stencil(label, p.side * (root + 5) - (p.side < 0 ? 3 : 0), p.y - 2, 'ool-mist', 4);
  }
}

function drawMast(): void {
  tube(0, W.mast.y0 + 2, 0, W.mast.lamp + 2, 6, 'steel', 8);
  // Horn resonators in pairs, flaring out from the mast.
  for (const hy of W.mast.horns) {
    for (const side of [-1, 1]) {
      for (let k = 0; k <= 9; k++) {
        const half = 1 + Math.floor(k * 0.4);
        for (let dy = -half; dy <= half; dy++) {
          const x = side * (3 + k) - (side < 0 ? 1 : 0);
          const u = dy / (half + 0.5);
          set(x, hy + dy, 'vela-alloy', norm3(side * 0.2, u * 0.8, 0.6), k === 9 ? -1 : 0);
        }
      }
      // The horn's dark mouth.
      for (let dy = -3; dy <= 3; dy++) glow(side * 12 - (side < 0 ? 1 : 0), hy + dy, 'vela-alloy', 0);
    }
  }
  // The fan's boss (the feather vanes are drawn live) and the cyan lamp's housing.
  ball(0, W.mast.fan, 4, 'steel');
  ball(0, W.mast.lamp, 4, 'meridian-pale');
  glow(0, W.mast.lamp, 'tessel-trace', 2);
  glow(-1, W.mast.lamp, 'tessel-trace', 2);
}

function drawProcession(): void {
  const h = W.procession.half;
  for (let y = W.procession.y0 - 2; y <= W.procession.y1; y++) {
    for (let x = -h; x <= h - 1; x++) {
      const u = (x + 0.5) / h;
      set(x, y, 'steel', norm3(u * 0.8, 0, Math.sqrt(Math.max(0, 1 - u * u)) + 0.25), y % 12 === 0 ? -1 : 0);
    }
  }
  // Mist-white bands every 24: the places a procession keeps.
  for (let y = W.procession.y0 + 12; y <= W.procession.y1 - 4; y += 24) for (let x = -h; x <= h - 1; x++) glow(x, y, 'ool-mist', 3);
}

function drawSigils(): void {
  // The Choir's flight sigil (a square stood on its point), on a small plate where each berth's sigil lamp burns. The
  // lamp lights it live; here it is cut into the plate.
  for (const l of PROCESSION_WATCH_KIT.lamps) {
    if (l.onlyInUse !== true || l.berth === W.line.berth) continue;
    const [cx, cy] = l.at;
    // The stub to the nearest built pixel (straight in x or y toward the station).
    const toward = Math.abs(cx) > Math.abs(cy) || Math.abs(cx) > 20 ? [0, Math.sign(-cy) || 1] : [Math.sign(-cx) || 1, 0];
    for (let k = 1; k < 8; k++) {
      const x = cx + toward[0]! * k;
      const y = cy + toward[1]! * k;
      if (get(x, y)) break;
      set(x, y, 'steel', FLAT);
      set(x + toward[1]!, y + toward[0]!, 'steel', FLAT, -1);
    }
    for (let y = -4; y <= 4; y++) {
      for (let x = -4; x <= 4; x++) {
        const d = Math.abs(x) + Math.abs(y);
        if (d > 4) continue;
        if (d === 4) set(cx + x, cy + y, 'steel', norm3(x * 0.2, y * 0.2, 0.8));
        else if (d === 2) glow(cx + x, cy + y, 'tessel-trace', 1);
        else set(cx + x, cy + y, 'meridian-pale', FLAT, -1);
      }
    }
  }
}

function drawTelescopeBoom(): void {
  const [rx, ry] = W.telescope.root;
  const [tx, ty] = W.telescope.at;
  tube(rx, ry, tx, ty, 4, 'meridian-pale', 6);
  ball(tx + 0.5, ty + 0.5, 6, 'steel');
}

function drawTelescope(): void {
  // The frosted comet-watch telescope facing north: a pale tube, frost on its barrel, a cyan glint in the lens.
  const L = W.telescope.length;
  for (let y = -L; y <= 3; y++) {
    const half = y < -L + 4 ? 4 : 3;
    for (let x = -half; x <= half - 1; x++) {
      const u = (x + 0.5) / half;
      const frost = hash(x, y, 61) < 0.16;
      set(x, y, 'meridian-pale', norm3(u * 0.8, 0, Math.sqrt(Math.max(0, 1 - u * u)) + 0.25), frost ? 1 : y % 7 === 0 ? -1 : 0);
    }
  }
  for (let x = -3; x <= 2; x++) glow(x, -L, x === -2 ? 'tessel-trace' : 'space-navy', x === -2 ? 3 : 2);
  ball(0, 0, 3, 'steel');
}

// ---------------------------------------------------------------- write
const BY = 'Drawn by tools/art/procession-watch-port.ts (M7-STATION-05); moves in src/render/station-life.ts.';
const emit = (o: Omit<Emit, 'manufacturer' | 'species' | 'atlasPage'>): void => P.emit({ ...o, manufacturer: 'choir-of-routes', atlasPage: 1 });

function bounds(): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const k of P.px.keys()) {
    const [x, y] = k.split(',').map(Number) as [number, number];
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0 - 1, y0 - 1, x1 - x0 + 3, y1 - y0 + 3];
}

drawStruts();
drawRing();
drawPiers();
drawProcession();
drawMast();
drawTelescopeBoom();
drawSacs();
drawHall();
drawSigils();
{
  const [X0, Y0, w, h] = bounds();
  if (w > 640 || h > 640) throw new Error(`Procession Watch's body is ${w}x${h}: over the 640 station limit`);
  emit({
    id: W.sprite,
    file: 'procession-watch-port.json',
    description: `Procession Watch as a port (M7-STATION-05), the Choir of Routes' comet watch, ${w}x${h} at scale 1, built the Ool way and sung the Nimbri way: a round pale lantern hall with a ring of teal windows and a big violet humstone heart in a pale collar, PROCESSION WATCH on its roof; a steel docking ring on four spokes with six short piers, three a side, each numbered by its root, a mist-white bumper at its tip and the Choir's flight sigil (a square stood on its point) on a plate beside it; four pale ool-mist buoyancy sacs on banded steel harness struts, each in a harness net, the lower two smaller, a steel bollard for the Long Line on the north-east sac's crown; the singing mast north with three pairs of vela-alloy horn resonators, the feather fan's boss and the cyan lamp's housing; the procession pier south banded in mist white, with sigil plates for First in Line and Second in Line; the telescope's pale boom and steel mount south-east. Lit from the upper left. ${BY}`,
    x0: X0,
    y0: Y0,
    w,
    h,
    pivot: [-X0, -Y0],
    outline: true,
  });
}
{
  P.reset();
  drawTelescope();
  const [X0, Y0, w, h] = bounds();
  emit({ id: `${W.sprite}.telescope`, file: 'procession-watch-port.telescope.json', description: `Procession Watch's comet-watch telescope (M7-STATION-05): a frosted pale tube on a steel pivot, a cyan glint in its lens, facing north; it turns slowly to follow the comet. Pivot at its mount. ${BY}`, x0: X0, y0: Y0, w, h, pivot: [-X0, -Y0], outline: true });
}
void line;
void plate;
