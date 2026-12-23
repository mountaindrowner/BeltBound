import { GATEWATCH, tieBerth } from '../../src/render/ports/gatewatch.ts';
import { FLAT, hash, norm3, Painter, stencil, type Emit } from './lib/port-paint.ts';

/**
 * Draws Gatewatch as a port (M8-WORLD-TERMINUS, `station.terminus.gatewatch`), the Choir of Routes' camp at Terminus's
 * Broken Gate (docs/design/campaign-ch7-8-2026-12.md §3.3 and §3.4: "tents of plate on a truss, Choir lanterns").
 *
 * - **The spine:** a steel truss east to west, the whole camp hung off it.
 * - **The lantern mast's deck** at the middle: a round gunmetal deck, a ring of warm lanterns, the brass mast head.
 * - **Tents of plate** on the spine's north side: two pitched plate slopes on a ridge each (the west slope catches the
 *   light), patched in ochre, lantern light showing through the seams; the meeting tent behind the mast is the biggest.
 * - **Guy lines** from each tent's back corners; **the tie-up numbers** 1 to 4 stencilled on the spine over each tie-up.
 * - **The mooring post** between the two west tents on a short boom, for the capital's line.
 *
 * The listening horn (`.horn`) is its own sprite, turned by the kit. Same painter as the other ports
 * (tools/art/lib/port-paint.ts). Packed on atlas page 2. No randomness, no external input. Candidate art.
 * Usage: node tools/art/gatewatch-port.ts
 */

const P = new Painter();
const { set, glow, ball, truss, tube, line } = P;
const G = GATEWATCH;

function drawSpine(): void {
  truss(G.spine.x0, 0.5, G.spine.x1, 0.5, G.spine.half * 2 + 1, 'steel');
  // Solid end caps where the tether and the horn bear.
  for (const x0 of [G.spine.x0 - 2, G.spine.x1 - 4]) for (let y = -G.spine.half; y <= G.spine.half; y++) for (let x = x0; x < x0 + 6; x++) set(x, y, 'helix-gunmetal', norm3(0, y / (G.spine.half + 1), 0.8));
  // The tie-up numbers on the spine over each tie-up, in lantern ochre.
  for (const t of G.ties) stencil(String(t.n), t.x - 1, -2, 'industrial-ochre', 3);
}

function drawTent(cx: number, half: number, back: number, salt: number): void {
  const front = -G.spine.half - 1;
  for (let y = back; y <= front; y++) {
    // The back third narrows to the ridge's end: a hipped tent.
    const t = (y - back) / Math.max(1, front - back);
    const w = t < 0.18 ? Math.round(half * (0.55 + (t / 0.18) * 0.45)) : half;
    for (let x = cx - w; x < cx + w; x++) {
      const u = (x + 0.5 - cx) / w;
      const west = u < 0;
      const ridge = Math.abs(x + 0.5 - cx) < 1;
      // Plate seams across the slope every 7 rows; a patch of ochre plate here and there.
      const seam = (y - back) % 7 === 0;
      const patch = hash(Math.floor((x - cx + 60) / 9), Math.floor((y + 200) / 7), salt) < 0.15;
      const ramp = patch ? 'industrial-ochre' : 'steel';
      if (ridge) set(x, y, 'helix-gunmetal', norm3(0, -0.2, 1));
      else set(x, y, ramp, norm3(west ? -0.62 : 0.62, t < 0.18 ? -0.4 : 0, 0.78), seam ? -1 : 0);
      // Lantern light through a seam, warm, a few pixels a slope.
      if (seam && !ridge && hash(x, y, salt + 7) < 0.12) glow(x, y, 'industrial-ochre', 4);
    }
  }
  // Guy lines from the back corners out to pegs.
  for (const k of [-1, 1]) {
    const x0 = cx + k * Math.round(half * 0.55);
    line(x0, back, x0 + k * 8, back - 6, 'steel', null, FLAT, -1);
    set(x0 + k * 8, back - 6, 'helix-gunmetal', FLAT);
  }
}

function drawDeck(): void {
  // A flat round deck of gunmetal plate: a bevelled rim, radial plate seams, a darker inner ring round the mast.
  const R = G.hub.r;
  for (let y = -R; y <= R; y++) {
    for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > R) continue;
      const a = Math.atan2(y + 0.5, x + 0.5);
      const rim = d > R - 2.2;
      const seam = d > 10 && Math.abs(((a / (Math.PI / 6)) % 1 + 1) % 1 - 0.5) > 0.47;
      set(x, y, 'helix-gunmetal', rim ? norm3(((x + 0.5) / d) * 0.8, ((y + 0.5) / d) * 0.8, 0.6) : FLAT, seam || Math.abs(d - 10.5) < 0.7 ? -1 : 0);
    }
  }
  // A ring of warm lanterns round the deck's rim, and the brass mast head with its route stone: a humstone lit from
  // inside, the way the Choir light their routes (the port draws its own humstone, as the other ports do).
  for (let a = 0; a < 360; a += 30) {
    const x = Math.floor(Math.cos((a * Math.PI) / 180) * (G.hub.r - 4));
    const y = Math.floor(Math.sin((a * Math.PI) / 180) * (G.hub.r - 4) + 0.5);
    glow(x, y, 'industrial-ochre', a % 60 === 0 ? 4 : 3);
  }
  ball(0, 0, 7, 'klykk-brass');
  for (let y = -3; y <= 2; y++) {
    for (let x = -3; x <= 2; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > 2.6) continue;
      glow(x, y, 'magic-violet', d > 2 ? (x + y < -1 ? 3 : 1) : x + y < -1 ? 4 : 2);
    }
  }
}

function drawPost(): void {
  tube(G.post.x + 0.5, -G.spine.half, G.post.x + 0.5, G.post.y, 3, 'steel', 6);
  ball(G.post.x + 0.5, G.post.y + 0.5, G.post.r, 'helix-gunmetal');
  glow(G.post.x, G.post.y, 'coolant-teal', 2);
}

function drawHorn(): void {
  // The listening horn facing north: a flared bell of brass on a short neck, its throat dark.
  for (let y = -14; y <= 3; y++) {
    const half = y < -8 ? 6 - Math.round((y + 14) * 0.35) : y < 0 ? 3 : 4;
    for (let x = -half; x < half; x++) {
      const u = (x + 0.5) / half;
      if (y <= -12 && Math.abs(x + 0.5) < half - 1.5) glow(x, y, 'space-navy', 1);
      else set(x, y, y >= 0 ? 'helix-gunmetal' : 'klykk-brass', norm3(u * 0.8, y <= -12 ? -0.5 : 0, Math.sqrt(Math.max(0, 1 - u * u)) + 0.2));
    }
  }
}

// ---------------------------------------------------------------- write
const BY = 'Drawn by tools/art/gatewatch-port.ts (M8-WORLD-TERMINUS); moves in src/render/station-life.ts (GATEWATCH_KIT).';
const emit = (o: Omit<Emit, 'manufacturer' | 'species' | 'atlasPage'>): void => P.emit({ ...o, manufacturer: 'choir-of-routes', atlasPage: 2 });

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

G.tents.forEach((t, i) => drawTent(t.x, t.half, t.back, 31 + i * 5));
drawPost();
drawSpine();
drawDeck();
void tieBerth;
{
  const [X0, Y0, w, h] = bounds();
  if (w > 640 || h > 640) throw new Error(`Gatewatch is ${w}x${h}: over the 640 station limit`);
  emit({
    id: G.sprite,
    file: 'gatewatch-port.json',
    description: `Gatewatch as a port (M8-WORLD-TERMINUS), the Choir of Routes' camp at the Broken Gate, ${w}x${h} at scale 1: a long steel truss east to west with gunmetal end caps; five tents of plate on its north side, each two pitched slopes on a gunmetal ridge (the west slope lit), patched with ochre plate, warm lantern light showing through a few seams, guy lines to pegs at the back corners, the meeting tent in the middle bigger and deeper; a round gunmetal deck for the lantern mast at the centre with a ring of ochre lanterns and a brass mast head holding a violet humstone route stone; the mooring post on a short boom between the two west tents with a teal lamp; the tie-up numbers 1 to 4 in ochre on the truss. Lit from the upper left. ${BY}`,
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
  drawHorn();
  const [X0, Y0, w, h] = bounds();
  emit({ id: `${G.sprite}.horn`, file: 'gatewatch-port.horn.json', description: `Gatewatch's listening horn (M8-WORLD-TERMINUS): a flared brass bell on a gunmetal neck, its throat dark, facing north; it turns to each gate in turn, listening down the lanes. Pivot at its neck. ${BY}`, x0: X0, y0: Y0, w, h, pivot: [-X0, -Y0], outline: true });
}
