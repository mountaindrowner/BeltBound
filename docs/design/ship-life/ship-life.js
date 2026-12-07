// Ship Life v2: the ship itself moves. A showcase for the owner, not the game.
// Owner, 2026-12-07, on v1: "You started adding like little tassels to everything and like ribbons and stuff. No,
// that's not what I wanted." So nothing is added to a hull here. Each hull is cut into its own parts (extract.py:
// one layer per real piece of its drawing) and those parts move: pods push back, nozzles flare, vents open, forks
// reach, plates shudder, wings ripple, prongs creak. The only things that trail are what the ship is: the Manta's
// tendrils and tail, the Taproot's roots, and each maker's engine plume.
// Whole pixels, palette colours only, hard alpha. One fixed 60 Hz step drives everything (deterministic); pools and
// per-part arrays are allocated when a ship is built, not per frame.
(function () {
  'use strict';
  const D = window.SHIP_LIFE_DATA;
  const RAMPS = D.palette;
  const TAU = Math.PI * 2;
  const STEP_MS = 1000 / 60;
  const DT = 1 / 60;

  // ---------- colour and hashing ----------
  function u32(hex) {
    const n = parseInt(hex.slice(1), 16);
    return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0;
  }
  const P = (ramp, tone) => u32(RAMPS[ramp][tone]);
  const hexTone = {};
  for (const ramp in RAMPS) RAMPS[ramp].forEach((h, i) => { if (!hexTone[u32(h)]) hexTone[u32(h)] = ramp + ':' + i; });
  function hash(a, b, c) {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return (h ^ (h >>> 16)) >>> 0;
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rnd = (v) => Math.round(v) || 0;
  const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

  const BG = P('space-navy', 0);
  const STAR = [P('space-navy', 2), P('space-navy', 3), P('steel', 2)];
  const SPECK = [P('space-navy', 2), P('space-navy', 3)];

  // ---------- the scene buffer (one logical pixel per cell) ----------
  let SW = 0;
  let SH = 0;
  let buf = null;
  let imgData = null;
  let OX = 0;
  let OY = 0;
  const sceneCanvas = document.createElement('canvas');
  const sctx = sceneCanvas.getContext('2d');
  function setScene(w, h) {
    SW = w;
    SH = h;
    sceneCanvas.width = w;
    sceneCanvas.height = h;
    imgData = sctx.createImageData(w, h);
    buf = new Uint32Array(imgData.data.buffer);
  }
  function put(x, y, c) {
    if (x >= 0 && y >= 0 && x < SW && y < SH) buf[y * SW + x] = c;
  }
  // Ship-local (pivot-relative, nose up) to the scene.
  const lput = (lx, ly, c) => put(OX + rnd(lx), OY + rnd(ly), c);

  // ---------- the flight (world space) ----------
  const S = {
    t: 0, step: 0, x: 0, y: 0, vx: 0, vy: 0, th: 0, om: 0, al: 0, axL: 0, ayL: 0, speed: 0,
    throttle: 0, turn: 0, braking: false, mining: false, dock: 0, damaged: false, reduced: false,
    offSince: 0, fireN: 0, lastFire: -9999, lastHit: -9999, boostAt: -9999, hx: 0, hy: 0,
  };
  let cosT = 1;
  let sinT = 0;
  let LX = 0;
  let LY = 0;
  let WX = 0;
  let WY = 0;
  function toLocal(wx, wy) {
    const dx = wx - S.x;
    const dy = wy - S.y;
    LX = dx * cosT + dy * sinT;
    LY = -dx * sinT + dy * cosT;
  }
  function toWorld(lx, ly) {
    WX = S.x + lx * cosT - ly * sinT;
    WY = S.y + lx * sinT + ly * cosT;
  }

  // ---------- motion channels: hand-timed, not tweened ----------
  // A channel turns a wish (a target in pixels) into whole-pixel steps the way an animator would draw them:
  // - lag: the part hears the wish a few frames late, so parts never move together;
  // - a spring (w, z) gives the overshoot and settle of the maker's character;
  // - hold: the shown pixel only changes every `hold` steps (on ones, twos, fours), like drawn frames;
  // - stick: the part sticks until it is well past the next pixel, then jumps (the Chantry's creak);
  // - snap: no spring; the part jumps to its new pixel and overshoots by `over` for one held frame (Vela);
  // - keys: one-shot hand-keyed moves in whole pixels on top (anticipation, kick, shudder), [[ms, px], ...].
  function chan(o) {
    return {
      w: o.w || 12, z: o.z === undefined ? 0.3 : o.z, hold: o.hold || 1, stick: o.stick || 0, lag: o.lag || 0,
      lo: o.lo === undefined ? -3 : o.lo, hi: o.hi === undefined ? 3 : o.hi, snap: !!o.snap, over: o.over || 0, overMs: o.overMs || 34,
      raw: !!o.raw, buf: new Float32Array(64), bi: 0, x: 0, v: 0, shown: 0, hn: 0, keys: null, kt: 0, out: 0,
    };
  }
  function kick(c, keys) { if (!S.reduced) { c.keys = keys; c.kt = S.t; } }
  function keyVal(c) {
    if (!c.keys) return 0;
    const age = S.t - c.kt;
    let v = 0;
    for (let i = 0; i < c.keys.length; i++) if (age >= c.keys[i][0]) v = c.keys[i][1];
    if (age > c.keys[c.keys.length - 1][0] + STEP_MS) c.keys = null;
    return v;
  }
  function run(c, target) {
    if (S.reduced) { c.x = 0; c.v = 0; c.shown = 0; c.keys = null; c.out = 0; c.buf.fill(0); return 0; }
    c.buf[c.bi & 63] = target;
    const d = c.buf[(c.bi - c.lag) & 63];
    c.bi++;
    if (c.raw) {
      c.v += (-c.w * c.w * (c.x - d) - 2 * c.z * c.w * c.v) * DT;
      c.x += c.v * DT;
      c.out = c.x;
      return c.out;
    }
    if (c.snap) {
      const r = clamp(rnd(d), c.lo, c.hi);
      if (r !== c.shown) {
        if (c.over) kick(c, [[0, sgn(r - c.shown) * c.over], [c.overMs, 0]]);
        c.shown = r;
      }
    } else {
      c.v += (-c.w * c.w * (c.x - d) - 2 * c.z * c.w * c.v) * DT;
      c.x += c.v * DT;
      if (--c.hn <= 0) {
        c.hn = c.hold;
        if (Math.abs(c.x - c.shown) > 0.5 + c.stick) c.shown = clamp(rnd(c.x), c.lo, c.hi);
      }
    }
    c.out = c.shown + keyVal(c);
    return c.out;
  }

  // ---------- particles: only the impact flash and the Chantry's bead wake (pooled, world space) ----------
  const PN = 160;
  const pX = new Float32Array(PN);
  const pY = new Float32Array(PN);
  const pVX = new Float32Array(PN);
  const pVY = new Float32Array(PN);
  const pAge = new Float32Array(PN);
  const pLife = new Float32Array(PN);
  const pKind = new Uint8Array(PN);
  let pNext = 0;
  const K = { BEAD: 1, FLASH: 2 };
  const KCOL = [];
  KCOL[K.BEAD] = [P('magic-violet', 4), P('magic-violet', 3), P('magic-violet', 2), P('magic-violet', 1)];
  KCOL[K.FLASH] = [P('steel', 4), P('exhaust', 3), P('hazard-red', 3)];
  function spawn(kind, lx, ly, dvx, dvy, lifeMs) {
    const i = pNext;
    pNext = (pNext + 1) % PN;
    toWorld(lx, ly);
    pX[i] = WX;
    pY[i] = WY;
    pVX[i] = S.vx + dvx * cosT - dvy * sinT;
    pVY[i] = S.vy + dvx * sinT + dvy * cosT;
    pAge[i] = 0;
    pLife[i] = lifeMs;
    pKind[i] = kind;
  }
  function stepParticles() {
    for (let i = 0; i < PN; i++) {
      if (!pKind[i]) continue;
      pAge[i] += STEP_MS;
      if (pAge[i] >= pLife[i]) { pKind[i] = 0; continue; }
      pVX[i] *= 0.99;
      pVY[i] *= 0.99;
      pX[i] += pVX[i] * DT;
      pY[i] += pVY[i] * DT;
    }
  }
  function drawParticles(front) {
    for (let i = 0; i < PN; i++) {
      const k = pKind[i];
      if (!k || (k === K.FLASH) !== front) continue;
      toLocal(pX[i], pY[i]);
      const cols = KCOL[k];
      const f = pAge[i] / pLife[i];
      const c = cols[Math.min(cols.length - 1, Math.floor(f * cols.length))];
      const x = OX + rnd(LX);
      const y = OY + rnd(LY);
      put(x, y, c);
      if (k === K.FLASH && f < 0.5) { put(x - 1, y, cols[1]); put(x + 1, y, cols[1]); put(x, y - 1, cols[1]); put(x, y + 1, cols[1]); }
      if (k === K.BEAD && f < 0.35 && (i % 3) === 0) { put(x - 1, y, cols[1]); put(x + 1, y, cols[1]); put(x, y - 1, cols[1]); put(x, y + 1, cols[1]); }
    }
  }
  function clearParticles() { pKind.fill(0); }

  // ---------- shots (pooled) ----------
  const SN = 24;
  const shX = new Float32Array(SN);
  const shY = new Float32Array(SN);
  const shVX = new Float32Array(SN);
  const shVY = new Float32Array(SN);
  const shAge = new Float32Array(SN);
  const shOn = new Uint8Array(SN);
  let shNext = 0;
  const SHOT = [P('industrial-ochre', 4), P('industrial-ochre', 3), P('industrial-ochre', 2)];
  const BOLT = [P('magic-violet', 5), P('magic-violet', 4), P('magic-violet', 3)];
  function fireShot(lx, ly) {
    const i = shNext;
    shNext = (shNext + 1) % SN;
    toWorld(lx, ly);
    shX[i] = WX; shY[i] = WY;
    shVX[i] = S.vx + 240 * sinT; shVY[i] = S.vy - 240 * cosT;
    shAge[i] = 0; shOn[i] = 1;
  }
  function stepShots() {
    for (let i = 0; i < SN; i++) {
      if (!shOn[i]) continue;
      shAge[i] += STEP_MS;
      shX[i] += shVX[i] * DT; shY[i] += shVY[i] * DT;
      if (shAge[i] > 900) shOn[i] = 0;
    }
  }
  function drawShots(cols) {
    for (let i = 0; i < SN; i++) {
      if (!shOn[i]) continue;
      toLocal(shX[i], shY[i]);
      for (let k = 0; k < 3; k++) lput(LX, LY + k, cols[k]);
    }
  }

  // ---------- verlet chains: the Manta's tendrils and the Taproot's roots (world space, so they really trail) ----------
  function makeChain(def) {
    const n = def.n;
    return { def, n, p: new Float32Array(n * 2), q: new Float32Array(n * 2), seg: def.seg, segNow: def.seg, ready: false, ax: 0, ay: 0, limp: false, drag: def.drag };
  }
  function chainRoot(ch, sh) {
    const d = ch.def;
    const o = d.follow ? d.follow(sh) : ZERO2;
    ch.ax = d.at[0] + o[0] + S.hx;
    ch.ay = d.at[1] + o[1] + S.hy;
  }
  function restChain(ch) {
    // The pose shown under Reduce motion (and before the first step): hanging aft with a gentle fixed curve.
    const d = ch.def;
    for (let i = 0; i < ch.n; i++) {
      const lx = ch.ax + (d.spread || 0) * i * 0.35 + (d.curl || 0) * Math.sin(i / 3) * 0.8;
      const ly = ch.ay + ch.segNow * i;
      toWorld(lx, ly);
      ch.p[i * 2] = WX; ch.p[i * 2 + 1] = WY; ch.q[i * 2] = WX; ch.q[i * 2 + 1] = WY;
    }
    ch.ready = true;
  }
  function stepChain(ch, sh, wave) {
    const d = ch.def;
    chainRoot(ch, sh);
    if (!ch.ready || S.reduced) { restChain(ch); return; }
    const p = ch.p;
    const q = ch.q;
    toWorld(ch.ax, ch.ay);
    p[0] = WX; p[1] = WY; q[0] = WX; q[1] = WY;
    const damp = 1 - ch.drag;
    const fwx = sinT;
    const fwy = -cosT;
    const rx = cosT;
    const ry = sinT;
    const sp = S.speed;
    // Drag is measured against the ship's own motion, so a trailing part keeps its momentum when the ship lurches
    // (it swings forward on a brake, lags into a turn) and is pulled aft harder the faster the ship flies.
    const svx = S.vx * DT;
    const svy = S.vy * DT;
    const aft = d.aft * (0.35 + 0.65 * Math.min(1, sp / 45));
    for (let i = 1; i < ch.n; i++) {
      const j = i * 2;
      const mx = svx - S.om * DT * 0.5 * (p[j + 1] - S.y);
      const my = svy + S.om * DT * 0.5 * (p[j] - S.x);
      const vx = mx + (p[j] - q[j] - mx) * damp;
      const vy = my + (p[j + 1] - q[j + 1] - my) * damp;
      q[j] = p[j]; q[j + 1] = p[j + 1];
      let side = (d.spread || 0) * 6;
      if (d.wave) side += d.wave.amp * wave * Math.sin(S.t / 1000 * d.wave.w - i * d.wave.k + (d.phase || 0));
      const ax = -fwx * aft + rx * side;
      const ay = -fwy * aft + ry * side;
      p[j] += vx + ax * DT * DT * 9;
      p[j + 1] += vy + ay * DT * DT * 9;
    }
    const L = ch.segNow;
    for (let it = 0; it < 4; it++) {
      for (let i = 1; i < ch.n; i++) {
        const j = i * 2;
        const k = j - 2;
        const dx = p[j] - p[k];
        const dy = p[j + 1] - p[k + 1];
        const len = Math.hypot(dx, dy) || 0.0001;
        const diff = (len - L) / len;
        if (i === 1) { p[j] -= dx * diff; p[j + 1] -= dy * diff; } else {
          p[j] -= dx * diff * 0.5; p[j + 1] -= dy * diff * 0.5; p[k] += dx * diff * 0.5; p[k + 1] += dy * diff * 0.5;
        }
      }
      if (d.stiff) {
        for (let i = 2; i < ch.n; i++) {
          const j = i * 2;
          const a = j - 2;
          const b = j - 4;
          const tx = p[a] + (p[a] - p[b]);
          const ty = p[a + 1] + (p[a + 1] - p[b + 1]);
          p[j] += (tx - p[j]) * d.stiff * 0.25;
          p[j + 1] += (ty - p[j + 1]) * d.stiff * 0.25;
        }
      }
    }
  }
  const CPX = new Int16Array(64);
  const CPY = new Int16Array(64);
  function chainLocal(ch) {
    for (let i = 0; i < ch.n; i++) {
      toLocal(ch.p[i * 2], ch.p[i * 2 + 1]);
      CPX[i] = OX + rnd(LX);
      CPY[i] = OY + rnd(LY);
    }
  }
  // Walk a chain pixel by pixel: cb(x, y, segIndex, vertical).
  function walkChain(ch, cb) {
    for (let i = 1; i < ch.n; i++) {
      let x0 = CPX[i - 1];
      let y0 = CPY[i - 1];
      const x1 = CPX[i];
      const y1 = CPY[i];
      const dx = Math.abs(x1 - x0);
      const dy = -Math.abs(y1 - y0);
      const sxx = x0 < x1 ? 1 : -1;
      const syy = y0 < y1 ? 1 : -1;
      let e = dx + dy;
      const vertical = -dy >= dx;
      for (let g = 0; g < 32; g++) {
        if (!(g === 0 && i > 1)) cb(x0, y0, i - 1, vertical);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * e;
        if (e2 >= dy) { e += dy; x0 += sxx; }
        if (e2 <= dx) { e += dx; y0 += syy; }
      }
    }
  }
  const ZERO2 = [0, 0];
  const FOL = [0, 0];

  // ---------- sprites ----------
  function loadImage(src) {
    return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  }
  const readCanvas = document.createElement('canvas');
  function pixelsOf(img) {
    readCanvas.width = img.width;
    readCanvas.height = img.height;
    const c = readCanvas.getContext('2d', { willReadFrequently: true });
    c.clearRect(0, 0, img.width, img.height);
    c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, img.width, img.height);
    const px = new Uint32Array(d.data.buffer.slice(0));
    for (let i = 0; i < px.length; i++) if ((px[i] >>> 24) < 128) px[i] = 0; else px[i] = (px[i] | 0xff000000) >>> 0;
    return { w: img.width, h: img.height, px };
  }

  // ---------- parts: one layer per real piece of the hull ----------
  // Each frame a part is placed by whole-pixel fields the rig sets:
  //   dx, dy        the whole part moves;
  //   shx           swing: x shift at the free end (row fy), none at the hinge row (hy), stepped in between
  //                 (with mid set the hinge is the middle: the other end moves the other way, a rigid tilt);
  //   shy           swing for a part that points sideways: y shift at column fx, none at hx;
  //   spread        the part opens about column cx (left half out left, right half out right): a nozzle flaring;
  //   st            stretch: rows past sy (in direction sdir) shift by st; the seam row repeats to fill;
  //   off(x, y)     any per-pixel shape (the Manta's wing ripple and tail), via OFX/OFY;
  //   bank          the shading slides one pixel across the part (it rolls toward or away from the light);
  //   backing, bk   while bk is set, this colour fills the part's own footprint (shifted by bdx, bdy): the dark of
  //                 a vent or seam the part has opened.
  // Gaps a move opens inside a part are filled by repeating the neighbouring pixel, as an artist would redraw it.
  let OFX = 0;
  let OFY = 0;
  function makePart(sh, L, pix, dpix) {
    const n = L.n;
    const pt = {
      id: L.id, z: L.z, x0: L.x, y0: L.y, w: L.w, h: L.h, n,
      xs: new Int16Array(n), ys: new Int16Array(n), cols: new Uint32Array(n), dcols: new Uint32Array(n),
      idx: new Int32Array(L.w * L.h).fill(-1), edge: new Uint8Array(n), lg: new Int8Array(n).fill(-1), lp: new Float32Array(n),
      tx: new Int16Array(n), ty: new Int16Array(n),
      dx: 0, dy: 0, shx: 0, hy: 0, fy: 1, shy: 0, hx: 0, fx: 1, spread: 0, cx: 0, st: 0, sy: 0, sdir: 1, off: null, bank: 0, mid: false, backing: 0, bk: false, bdx: 0, bdy: 0, lean: 0,
    };
    let k = 0;
    for (let y = 0; y < L.h; y++) {
      for (let x = 0; x < L.w; x++) {
        const c = pix.px[y * L.w + x];
        if (!c) continue;
        const X = L.x + x;
        const Y = L.y + y;
        pt.xs[k] = X; pt.ys[k] = Y; pt.cols[k] = c; pt.dcols[k] = dpix ? dpix.px[y * L.w + x] || c : c;
        pt.idx[y * L.w + x] = k;
        const R = sh.restPix;
        const op = (xx, yy) => xx >= 0 && yy >= 0 && xx < R.w && yy < R.h && R.px[yy * R.w + xx] !== 0;
        pt.edge[k] = op(X - 1, Y) && op(X + 1, Y) && op(X, Y - 1) && op(X, Y + 1) ? 0 : 1;
        const tone = hexTone[c] || '';
        const g = sh.rig.lightMatch ? sh.rig.lightMatch(tone, X, Y, L.id) : -1;
        if (g >= 0) { pt.lg[k] = g; pt.lp[k] = sh.rig.lightParam ? sh.rig.lightParam(g, X, Y) : 0; }
        sh.ownPart[Y * R.w + X] = sh.parts.length;
        sh.ownIdx[Y * R.w + X] = k;
        k++;
      }
    }
    pt.n = k;
    return pt;
  }
  function at(pt, x, y) {
    const lx = x - pt.x0;
    const ly = y - pt.y0;
    if (lx < 0 || ly < 0 || lx >= pt.w || ly >= pt.h) return -1;
    return pt.idx[ly * pt.w + lx];
  }
  function layoutPart(pt) {
    const sx = pt.fy - pt.hy;
    const sy2 = pt.fx - pt.hx;
    for (let i = 0; i < pt.n; i++) {
      const x = pt.xs[i];
      const y = pt.ys[i];
      let ox = pt.dx;
      let oy = pt.dy;
      if (pt.shx) ox += rnd(pt.shx * clamp((y - pt.hy) / sx, pt.mid ? -1 : 0, 1));
      if (pt.shy) oy += rnd(pt.shy * clamp((x - pt.hx) / sy2, 0, 1));
      if (pt.spread) ox += x < pt.cx ? -pt.spread : pt.spread;
      if (pt.st && (y - pt.sy) * pt.sdir > 0) oy += pt.st * pt.sdir;
      if (pt.off) { pt.off(x, y); ox += OFX; oy += OFY; }
      pt.tx[i] = x + ox;
      pt.ty[i] = y + oy;
    }
  }
  function colourOf(sh, pt, i) {
    const cols = S.damaged ? pt.dcols : pt.cols;
    let c = cols[i];
    if (pt.bank && !pt.edge[i]) {
      const j = at(pt, pt.xs[i] + pt.bank, pt.ys[i]);
      if (j >= 0 && !pt.edge[j]) c = cols[j];
    }
    if (pt.lg[i] >= 0) c = sh.rig.light(pt.lg[i], pt.lp[i], c) || c;
    return c;
  }
  function drawPart(sh, pt, X0, Y0) {
    if (pt.backing && pt.bk) for (let i = 0; i < pt.n; i++) put(X0 + pt.xs[i] + pt.bdx, Y0 + pt.ys[i] + pt.bdy, pt.backing);
    for (let i = 0; i < pt.n; i++) {
      const c = colourOf(sh, pt, i);
      const tx = pt.tx[i];
      const ty = pt.ty[i];
      put(X0 + tx, Y0 + ty, c);
      // Fill what the move opened: up (a stretch or telescope) and left (a flare).
      const u = at(pt, pt.xs[i], pt.ys[i] - 1);
      if (u >= 0 && pt.tx[u] === tx) {
        const gap = ty - pt.ty[u];
        if (gap >= 2 && gap <= 4) { const cu = colourOf(sh, pt, u); for (let yy = pt.ty[u] + 1; yy < ty; yy++) put(X0 + tx, Y0 + yy, cu); }
      }
      const l = at(pt, pt.xs[i] - 1, pt.ys[i]);
      if (l >= 0 && pt.ty[l] === ty) {
        const gap = tx - pt.tx[l];
        if (gap >= 2 && gap <= 4) { const cl = colourOf(sh, pt, l); for (let xx = pt.tx[l] + 1; xx < tx; xx++) put(X0 + xx, Y0 + ty, xx - pt.tx[l] <= gap / 2 ? cl : c); }
      }
    }
  }
  // Where a sprite pixel is drawn now (after its part moved), as a pivot-relative point in PX, PY.
  let PX = 0;
  let PY = 0;
  function follow(sh, lx, ly) {
    const x = rnd(lx) + sh.pivot[0];
    const y = rnd(ly) + sh.pivot[1];
    PX = lx; PY = ly;
    const R = sh.restPix;
    if (x < 0 || y < 0 || x >= R.w || y >= R.h) return -1;
    const p = sh.ownPart[y * R.w + x];
    if (p < 0) return -1;
    const pt = sh.parts[p];
    const i = sh.ownIdx[y * R.w + x];
    PX = lx + pt.tx[i] - pt.xs[i];
    PY = ly + pt.ty[i] - pt.ys[i];
    return p;
  }

  // ---------- engine plumes, a light pass at the engines' own rules (src/render/ship-fx.ts) ----------
  function plume(sh, nx, ny, scale, level, boost, lean) {
    const e = sh.engine;
    const cols = sh.plumeCols;
    const flick = S.reduced ? 1 : 0.86 + (hash(S.step >> 2, sh.seed, nx) % 100) / 700;
    if (level < 0.06) {
      for (let i = 0; i < (e.idleGlow || 1); i++) lput(nx, ny + i, cols[3 - i]);
      return;
    }
    const L = Math.max(2, rnd(e.length * scale * (0.3 + 0.7 * level) * flick * (boost ? 1.3 : 1)));
    const st = S.reduced ? 0 : S.step;
    const W = Math.max(1, e.width * scale);
    const shape = e.shape;
    const bend = (d) => rnd((lean * d) / Math.max(1, L));
    if (shape === 'rings') {
      lput(nx, ny, cols[4]);
      const gap = 5;
      const off = S.reduced ? 0 : Math.floor(S.t / 45) % gap;
      for (let d = off + 2; d < L; d += gap) {
        const r = d < L * 0.5 ? 2 : 1;
        const c = cols[clamp(4 - Math.floor((d / L) * 4.5), 0, 4)];
        const b = bend(d);
        lput(nx + b - r, ny + d, c); lput(nx + b + r, ny + d, c); lput(nx + b, ny + d - r, c); lput(nx + b, ny + d + r, c);
      }
      return;
    }
    for (let d = 0; d < L; d++) {
      const f = d / L;
      let hw = (W / 2) * (1 - f * 0.85);
      if (shape === 'needle' || shape === 'seam') hw = Math.max(0.5, (W / 2) * (1 - f * 0.6));
      const cx = nx + bend(d);
      const x0 = Math.floor(cx - hw + 0.5);
      const x1 = Math.ceil(cx + hw - 0.5);
      for (let x = x0; x <= x1; x++) {
        const edge = hw > 0 ? Math.abs(x - cx) / (hw + 0.5) : 0;
        let k = 4 - Math.floor(f * 4.2 + edge * 1.4 - (boost ? 0.8 : 0));
        if (f > 0.55 && hash(d, x + 7, st >> 2) % 3 === 0) continue;
        lput(x, ny + d, cols[clamp(k, 0, 4)]);
      }
    }
  }

  // ---------- the four ships ----------
  const C = {
    nv1: P('space-navy', 1), nv0: P('space-navy', 0),
    st0: P('steel', 0), st4: P('steel', 4),
    teal4: P('coolant-teal', 4), teal3: P('coolant-teal', 3), teal1: P('coolant-teal', 1), teal0: P('coolant-teal', 0),
    v1: P('magic-violet', 1), v2: P('magic-violet', 2), v3: P('magic-violet', 3), v4: P('magic-violet', 4), v5: P('magic-violet', 5),
    va4: P('vela-alloy', 4),
    cor0: P('pelagi-coral', 0), cor1: P('pelagi-coral', 1), cor2: P('pelagi-coral', 2), cor3: P('pelagi-coral', 3), cor4: P('pelagi-coral', 4),
    red3: P('hazard-red', 3),
    och0: P('industrial-ochre', 0), och1: P('industrial-ochre', 1),
    rust0: P('ragline-rust', 0), brass1: P('klykk-brass', 1),
    exh3: P('exhaust', 3),
  };
  // Inputs every rig reads, refreshed each step.
  const I = { T: 0, tr: 0, br: 0, mine: 0, dock: 0, dmg: 0, idle: 0 };
  // Hit direction (the side the hull is pushed toward), whole pixels.
  let HDX = 0;
  let HDY = 0;

  const RIGS = {
    // ======================= Union Works Kestrel: clunky, heavy, overshoots =======================
    kestrel: {
      name: 'Kestrel', maker: 'Union Works',
      character: 'Clunky and heavy. Parts are slow to start, swing a pixel too far, and clunk back. Everything moves on twos.',
      notes: [
        'Thrust: the outrigger pods lift a pixel (anticipation), then shove back two and overshoot to three before settling; the nozzle bells flare open a beat later; the tail squashes a pixel, then stretches.',
        'Turn: the pods gimbal toward the turn, the far pod a few frames late; the pod on the inside of the turn tucks in and its shading slides a pixel (it banks).',
        'Brake: the vent caps on top of the pods lift open, the pods lean forward, the plume dies.',
        'Fire: the hull kicks back a pixel, the starboard fork recoils, the shoulder plates settle a frame later.',
        'Hit: the hull jolts away from the hit, the pods bounce out of step, the ochre plates rattle and settle in steps.',
        'Mine: the tool forks reach two pixels forward and chatter.',
        'Dock: the forks retract into the core, the pods tuck in and forward.',
        'Idle: the two pods bob out of phase; the cockpit lamp blinks.',
        'Damaged: the port pod hangs crooked off its struts and wobbles now and then.',
      ],
      setup(sh) {
        const c = (o) => chan(Object.assign({ w: 13, z: 0.28, hold: 2 }, o));
        sh.k = {
          py: [c({ lag: 0 }), c({ lag: 4 })],
          px: [c({ w: 16 }), c({ w: 16, lag: 3 })],
          sw: [c({ w: 10, lag: 4, lo: -2, hi: 2 }), c({ w: 10, lag: 9, lo: -2, hi: 2 })],
          cap: [c({ w: 22, z: 0.35, lag: 2, lo: -1, hi: 0 }), c({ w: 22, z: 0.35, lag: 4, lo: -1, hi: 0 })],
          noz: [c({ w: 22, z: 0.4, lag: 3, lo: 0, hi: 1 }), c({ w: 22, z: 0.4, lag: 5, lo: 0, hi: 1 })],
          fork: [c({ w: 16 }), c({ w: 16, lag: 3 })], reach: [c({ w: 16, lo: 0, hi: 2 }), c({ w: 16, lag: 3, lo: 0, hi: 2 })],
          plx: [c({}), c({})], ply: [c({}), c({})],
          st: c({ lo: -1, hi: 1 }), hx: c({}), hy: c({}),
        };
        for (const s of [0, 1]) {
          const L = s ? 'R' : 'L';
          const pod = sh.P('pod' + L);
          pod.hy = 29; pod.fy = 41; pod.mid = true;
          sh.P('noz' + L).cx = s ? 36 : 4;
          sh.P('noz' + L).hy = 29; sh.P('noz' + L).fy = 41; sh.P('noz' + L).mid = true;
          sh.P('cap' + L).backing = C.nv1;
          sh.P('plate' + L).backing = C.och0;
          sh.P('fork' + L).sy = 7; sh.P('fork' + L).sdir = -1;
        }
        const core = sh.P('core');
        core.sy = 33; core.sdir = 1;
        sh.lamp = { x: 0, y: -9 };
        sh.nextWob = 0;
      },
      step(sh) {
        const k = sh.k;
        for (const s of [0, 1]) {
          const L = s ? 'R' : 'L';
          const out = s ? 1 : -1;
          const pod = sh.P('pod' + L);
          const bob = I.idle && Math.sin(S.t / 1400 * Math.PI + s * Math.PI) > 0.3 ? 1 : 0;
          pod.dy = run(k.py[s], 2 * I.T - I.br - I.dock + bob + (I.dmg && !s ? 1 : 0));
          // Gimbal toward the turn (nozzles swing to the turn side); the damaged port pod hangs crooked.
          pod.shx = run(k.sw[s], rnd(I.tr) + (I.dmg && !s ? -1 : 0));
          const inside = (I.tr > 0.4 && s === 1) || (I.tr < -0.4 && s === 0);
          pod.dx = run(k.px[s], (inside ? -out : 0) + (I.dock ? -out : 0));
          pod.bank = inside && !S.reduced ? -out : 0;
          pod.lean = pod.shx * 3;
          const noz = sh.P('noz' + L);
          noz.dx = pod.dx; noz.dy = pod.dy; noz.shx = pod.shx; noz.bank = pod.bank; noz.lean = pod.lean;
          noz.spread = run(k.noz[s], I.T && !I.dock ? 1 : 0);
          const cap = sh.P('cap' + L);
          const vent = run(k.cap[s], I.br ? -1 : 0);
          cap.dx = pod.dx - pod.shx; cap.dy = pod.dy + vent;
          cap.bk = vent !== 0; cap.bdx = cap.dx; cap.bdy = pod.dy;
          const strut = sh.P('strut' + L);
          strut.dx = 0; strut.dy = rnd(pod.dy * 0.5);
          const fork = sh.P('fork' + L);
          // Mining: the fork shaft runs out of the core (a telescope, the shaft row repeats); docking: it slides back in under.
          fork.st = run(k.reach[s], I.mine ? 2 : 0);
          fork.dy = run(k.fork[s], I.dock ? 2 : 0) + (I.mine && !S.reduced ? (Math.floor(S.t / 67) + s) % 2 : 0);
          const plate = sh.P('plate' + L);
          plate.dx = run(k.plx[s], 0); plate.dy = run(k.ply[s], 0);
          plate.bk = plate.dx !== 0 || plate.dy !== 0;
        }
        sh.P('core').st = run(k.st, 0);
        S.hx = run(k.hx, 0);
        S.hy = run(k.hy, 0);
        if (I.dmg && !S.reduced && S.t > sh.nextWob) {
          sh.nextWob = S.t + 1300 + (hash(S.step, 3, 1) % 1400);
          kick(k.sw[0], [[0, -1], [100, 0], [200, -1], [300, 0]]);
        }
      },
      on: {
        thrustStart(sh) {
          const k = sh.k;
          kick(k.py[0], [[0, -1], [100, 0]]);
          kick(k.py[1], [[0, 0], [33, -1], [133, 0]]);
          kick(k.st, [[0, -1], [100, 0], [133, 1], [333, 1], [400, 0]]);
          kick(k.ply[0], [[167, 1], [233, 0]]);
          kick(k.ply[1], [[200, 1], [267, 0]]);
        },
        fire(sh) {
          const k = sh.k;
          kick(k.hy, [[0, 1], [67, 0]]);
          kick(k.fork[1], [[0, 2], [50, 1], [117, 0]]);
          kick(k.ply[0], [[67, 1], [133, 0]]);
          kick(k.ply[1], [[100, 1], [167, 0]]);
        },
        hit(sh) {
          const k = sh.k;
          kick(k.hx, [[0, 2 * HDX], [67, -HDX], [133, HDX], [200, 0]]);
          kick(k.hy, [[0, 2 * HDY], [67, -HDY], [133, HDY], [200, 0]]);
          kick(k.py[0], [[0, 2], [67, -1], [133, 1], [200, 0]]);
          kick(k.py[1], [[0, 0], [50, 2], [117, -1], [183, 1], [250, 0]]);
          kick(k.plx[0], [[33, 1], [67, -1], [100, 1], [167, -1], [233, 0]]);
          kick(k.plx[1], [[67, -1], [100, 1], [133, -1], [200, 1], [267, 0]]);
          kick(k.sw[0], [[0, 1], [67, -1], [133, 0]]);
          kick(k.sw[1], [[33, -1], [100, 1], [167, 0]]);
        },
      },
      lightMatch(tone, x, y) { return tone.startsWith('coolant-teal') && y === 21 ? 0 : -1; },
      light() {
        // The two cabin windows: dim after a hit, a slow glow at idle.
        const since = S.t - S.lastHit;
        if (since < 500) return C.teal0;
        if (S.reduced) return 0;
        return S.t % 3200 < 900 ? C.teal4 : 0;
      },
      lampOverride() { const since = S.t - S.lastHit; if (since < 520) return [0, 1, 0, 0, 1, 0, 1, 1][Math.floor(since / 65)] === 1; return null; },
    },

    // ======================= Vela Dynamics Needle: precise and snappy =======================
    needle: {
      name: 'Needle', maker: 'Vela Dynamics',
      character: 'Precise and snappy. No springs: each part clicks to its new pixel, overshoots by one for a single frame, and is still.',
      notes: [
        'Thrust: both nacelles click back a pixel with a one-frame overshoot; the trim light runs nose to tail.',
        'Turn: each nacelle gimbals in one clean step (nozzle toward the turn, fin tip away); the outer nacelle swings out, the inner tucks in and its shading slides (bank); the pylons bend between.',
        'Brake: the nacelles swing out as air-brakes, then the fin tips at their heads click open a frame later.',
        'Fire: the nacelles kick back in turn, port then starboard; the hull kicks a pixel.',
        'Hit: a one-pixel jolt and a quick double shudder through the nacelles, then dead still.',
        'Scan (it has no mining gear): the sensor spike telescopes three pixels out of the prow.',
        'Dock: the nacelles fold in against the fuselage and slide a pixel forward.',
        'Idle: the nacelles tick up and down a pixel, out of phase; the cockpit beacon blinks.',
        'Damaged: the port nacelle sags back and hangs crooked (fin tip out, nozzle in) and jerks now and then.',
      ],
      setup(sh) {
        const c = (o) => chan(Object.assign({ snap: true, over: 1, overMs: 34 }, o));
        sh.k = {
          ny: [c({}), c({ lag: 1 })], nx: [c({}), c({ lag: 1 })], gim: [c({ over: 0, lag: 2 }), c({ over: 0, lag: 3 })],
          fin: [c({ lag: 4 }), c({ lag: 5 })], spike: c({ lo: 0, hi: 3, over: 0 }), hx: c({ over: 0 }), hy: c({ over: 0 }),
        };
        for (const s of [0, 1]) {
          const L = s ? 'R' : 'L';
          const nac = sh.P('nac' + L);
          const pyl = sh.P('pylon' + L);
          pyl.off = s
            ? (x) => { const w = clamp((x - 21.5) / 5, 0, 1); OFX = rnd(nac.dx * w); OFY = rnd(nac.dy * w); }
            : (x) => { const w = clamp((10.5 - x) / 5, 0, 1); OFX = rnd(nac.dx * w); OFY = rnd(nac.dy * w); };
        }
        const sp = sh.P('spike');
        sp.sy = 4; sp.sdir = -1;
        sh.lamp = { x: 0, y: -7 };
        sh.nextWob = 0;
      },
      step(sh) {
        const k = sh.k;
        for (const s of [0, 1]) {
          const L = s ? 'R' : 'L';
          const out = s ? 1 : -1;
          const nac = sh.P('nac' + L);
          const tick = I.idle && Math.floor(S.t / 900 + s * 0.5) % 2 === 1 ? 1 : 0;
          nac.dy = run(k.ny[s], I.T - I.dock + tick + (I.dmg && !s ? 1 : 0));
          const outer = (I.tr > 0.4 && s === 0) || (I.tr < -0.4 && s === 1);
          const inner = (I.tr > 0.4 && s === 1) || (I.tr < -0.4 && s === 0);
          nac.dx = run(k.nx[s], (I.br ? out : 0) + (I.dock ? -out : 0) + (outer ? out : 0) + (inner ? -out : 0));
          nac.bank = inner && !S.reduced ? -out : 0;
          // Gimbal: the nacelle turns about its middle, nozzle toward the turn and fin tip the other way, one step.
          const g = run(k.gim[s], Math.abs(I.tr) > 0.4 ? sgn(I.tr) : 0);
          const noz = sh.P('noz' + L);
          noz.dx = nac.dx + g + (I.dmg && !s && !S.reduced ? 1 : 0); noz.dy = nac.dy; noz.bank = nac.bank;
          noz.lean = (noz.dx - nac.dx) * 4;
          const fin = sh.P('fin' + L);
          fin.dx = nac.dx - g + run(k.fin[s], I.br ? out : 0) + (I.dmg && !s && !S.reduced ? -1 : 0);
          fin.dy = nac.dy;
          fin.bank = nac.bank;
        }
        sh.P('spike').st = run(k.spike, I.mine ? 3 : 0);
        S.hx = run(k.hx, 0);
        S.hy = run(k.hy, 0);
        if (I.dmg && !S.reduced && S.t > sh.nextWob) {
          sh.nextWob = S.t + 1500 + (hash(S.step, 5, 1) % 1500);
          kick(k.ny[0], [[0, 1], [50, 0], [84, 1], [117, 0]]);
        }
      },
      on: {
        thrustStart(sh) { kick(sh.k.hy, [[0, -1], [34, 0]]); },
        fire(sh) {
          const s = S.fireN % 2;
          kick(sh.k.ny[s], [[0, 1], [50, 0]]);
          kick(sh.k.hy, [[0, 1], [34, 0]]);
        },
        hit(sh) {
          kick(sh.k.hx, [[0, HDX], [50, 0]]);
          kick(sh.k.hy, [[0, HDY], [50, 0]]);
          kick(sh.k.nx[0], [[0, 1], [34, -1], [67, 1], [100, 0]]);
          kick(sh.k.nx[1], [[17, -1], [50, 1], [84, -1], [117, 0]]);
        },
      },
      lightMatch(tone, x, y, part) {
        if (part === 'core' && tone.startsWith('coolant-teal') && x >= 10 && x <= 21) return 0;
        if ((part === 'nacL' || part === 'nacR') && tone.startsWith('coolant-teal') && y >= 43) return 1;
        return -1;
      },
      lightParam(g, x, y) { return y; },
      light(g, y) {
        const since = S.t - S.lastHit;
        if (since < 90) return C.va4;
        if (since < 260) return C.teal0;
        if (S.reduced) return 0;
        if (g === 1) return S.throttle > 0.5 ? C.teal4 : 0;
        if (S.throttle < 0.5) return 0;
        const head = (S.t % 600) / 600 * 46 - 4;
        return Math.abs(y - head) < 1.5 ? C.teal4 : 0;
      },
    },

    // ======================= Pelagi Manta: soft and boneless =======================
    manta: {
      name: 'Manta', maker: 'Pelagi Tide Works',
      character: 'Soft and boneless. Nothing is rigid: the wings ripple from the body out to the tips, everything answers late and slowly, like a ray swimming.',
      notes: [
        'Thrust: a squid jet. The wings spread a pixel, then pull in and the lower body stretches as the siphons pump; it repeats every stroke while the burn holds, and the wingtips sweep back.',
        'Turn: the outer wingtip drags back, the inner wing folds a pixel and its shading slides (bank); the tail swings out late; the four tendrils lag and swing wide.',
        'Brake: the wings cup forward two pixels at the tips and the gill slits on the wing edges open.',
        'Fire: the wing on the firing side flinches back; the hull kicks a pixel.',
        'Hit: a shudder runs out along both wings and dies away; the skin spots flash red.',
        'Mine: the barbels on the head reach two pixels forward and work the rock.',
        'Dock: the wings fold in, the tail curls to one side, the tendrils draw up, the spots turn calm teal.',
        'Idle: a slow ripple runs out along the wings; the spots pulse.',
        'Damaged: the port wingtip hangs and ripples a beat behind; one tendril goes limp; the spots flicker.',
      ],
      setup(sh) {
        const c = (o) => chan(Object.assign({ w: 7, z: 0.3, hold: 2 }, o));
        sh.k = {
          sweep: [c({ lag: 3 }), c({ lag: 8 })], fold: [c({ w: 9, lag: 0 }), c({ w: 9, lag: 4 })],
          amp: chan({ raw: true, w: 3, z: 0.5 }), tail: c({ w: 5, z: 0.35, lag: 10, lo: -4, hi: 4 }), curl: c({ w: 5, lag: 6 }),
          barb: [c({ w: 9 }), c({ w: 9, lag: 4 })], sip: [c({ w: 14 }), c({ w: 14, lag: 3 })],
          st: c({ w: 12, lo: 0, hi: 1 }), hx: c({ w: 14 }), hy: c({ w: 14 }),
        };
        sh.ph = 0;
        sh.ph2 = 0;
        sh.jetAt = -9999;
        const wl = sh.P('wingL');
        const wr = sh.P('wingR');
        const wing = (s) => (x) => {
          const w = s ? clamp((x - 37.5) / 21.5, 0, 1) : clamp((21.5 - x) / 21.5, 0, 1);
          const lagPh = s ? 0.5 : I.dmg ? 1.3 : 0;
          const amp = sh.k.amp.out * (s || !I.dmg ? 1 : 0.6);
          const sweep = sh.wSweep[s] + (I.dmg && !s && !S.reduced ? 1.6 * w : 0);
          OFY = rnd(sweep * Math.pow(w, 1.5) + amp * Math.pow(w, 1.3) * Math.sin(sh.ph - lagPh - 2.4 * w));
          OFX = rnd((s ? -1 : 1) * sh.wFold[s] * Math.pow(w, 1.2));
        };
        wl.off = wing(0);
        wr.off = wing(1);
        sh.wSweep = [0, 0];
        sh.wFold = [0, 0];
        sh.P('tail').off = (x, y) => {
          const f = clamp((y - 51) / 12, 0, 1);
          const sway = S.reduced ? 0 : (I.dmg ? 1.8 : 1) * Math.sin(sh.ph2 - 2.8 * f);
          OFX = rnd(sh.tailX * Math.pow(f, 1.4) + sway * f * (I.dock ? 0.3 : 1));
          OFY = rnd(-sh.tailC * f * f);
        };
        sh.tailX = 0;
        sh.tailC = 0;
        sh.P('core').sy = 38; sh.P('core').sdir = 1;
        const arm = (at, ph, spread) => sh.chain({ at, n: 11, seg: 1.7, drag: 0.07, aft: 40, stiff: 0.45, wave: { amp: 8, k: 0.7, w: 3.1 }, phase: ph, spread, curl: 1, dockShrink: 0.5,
          follow: () => { const st = sh.P('core').st; FOL[0] = 0; FOL[1] = st; return FOL; } });
        arm([17, 40], 0, -0.25);
        arm([21, 42], 1.4, -0.1);
        arm([42, 40], 2.9, 0.25);
        arm([38, 42], 4.1, 0.1);
        sh.lamp = { x: -5, y: -16 };
      },
      step(sh) {
        const k = sh.k;
        // The ripple runs on drawn frames: the phase moves only every other step.
        if (!S.reduced && S.step % 2 === 0) {
          const per = I.dock ? 4200 : I.T ? 1100 : 2800;
          sh.ph += (TAU * STEP_MS * 2) / per;
          sh.ph2 += (TAU * STEP_MS * 2) / (I.T ? 900 : 2200);
        }
        k.amp.out = run(k.amp, I.dock ? 0.4 : I.dmg ? 0.8 : I.T ? 1.6 : 1.1);
        if (S.reduced) { sh.ph = 0; sh.ph2 = 0; k.amp.out = 0; }
        for (const s of [0, 1]) {
          const outer = (I.tr > 0.4 && s === 0) || (I.tr < -0.4 && s === 1);
          const inner = (I.tr > 0.4 && s === 1) || (I.tr < -0.4 && s === 0);
          sh.wSweep[s] = run(k.sweep[s], (I.T ? 2 : 0) - (I.br ? 2 : 0) + (outer ? 2 : 0));
          sh.wFold[s] = run(k.fold[s], (I.dock ? 2 : 0) + (inner ? 1 : 0));
          sh.P(s ? 'wingR' : 'wingL').bank = inner && !S.reduced ? (s ? -1 : 1) : 0;
          const barb = sh.P(s ? 'barbR' : 'barbL');
          barb.dy = run(k.barb[s], I.mine ? -2 : I.dock ? 1 : 0);
          barb.dx = I.mine && !S.reduced ? ((Math.floor(S.t / 100) + s) % 2) * (s ? -1 : 1) : 0;
          const sip = sh.P(s ? 'sipR' : 'sipL');
          sip.dy = run(k.sip[s], 0) + sh.P('core').st;
          sip.lean = 0;
        }
        sh.P('core').st = run(k.st, 0);
        sh.tailX = run(k.tail, -I.tr * 4 + (I.dock ? 3 : 0));
        sh.tailC = run(k.curl, I.dock ? 3 : 0);
        sh.P('tail').dy = sh.P('core').st;
        // Jet strokes while the burn holds.
        if (I.T && !S.reduced && S.t - sh.jetAt > 760) jet(sh);
        for (let i = 0; i < 4; i++) {
          const ch = sh.chains[i];
          ch.limp = I.dmg && i === 2;
          ch.segNow = ch.seg * (1 - 0.5 * S.dock);
          ch.drag = ch.limp ? 0.12 : 0.07;
        }
        S.hx = run(k.hx, 0);
        S.hy = run(k.hy, 0);
      },
      wave() { return I.dmg ? 0.4 : 1 + S.dock * 1.2; },
      on: {
        fire(sh) {
          kick(sh.k.sweep[S.fireN % 2], [[0, 1], [133, 0]]);
          kick(sh.k.hy, [[0, 1], [67, 0]]);
        },
        hit(sh) {
          sh.k.amp.v += 26;
          kick(sh.k.hx, [[0, 2 * HDX], [67, HDX], [167, 0]]);
          kick(sh.k.hy, [[0, 2 * HDY], [67, HDY], [167, 0]]);
        },
      },
      lightMatch(tone, x, y) {
        if (tone.startsWith('magic-violet') && !(x >= 26 && x <= 33 && y >= 29 && y <= 36)) return 0;
        for (const g of GILLS) if (y === g[1] && (g[0] < 30 ? x >= g[0] && x <= g[0] + 2 : x <= g[0] && x >= g[0] - 2)) return 1;
        return -1;
      },
      lightParam(g, x, y) { return g === 0 ? y + Math.abs(x - 30) * 0.3 : Math.abs(x - 30); },
      light(g, y) {
        if (g === 1) {
          // Gill slits: dark slots open along the wing edge while braking, outer end first.
          if (!S.braking || S.reduced) return 0;
          return C.nv1;
        }
        const since = S.t - S.lastHit;
        if (since < 120) return C.red3;
        if (since < 260) return C.cor4;
        if (since < 420) return C.cor3;
        if (S.dock > 0.5) return C.teal3;
        if (S.damaged) return hash(S.step >> 2, y | 0, 2) % 4 === 0 ? C.v1 : C.v2;
        if (S.reduced) return 0;
        const spd = S.throttle > 0.5 ? 70 : 24;
        const head = ((S.t / 1000) * spd) % 70 - 6;
        const d = y - head;
        return d > -2 && d < 2 ? C.v5 : d > -5 && d <= -2 ? C.v4 : 0;
      },
    },

    // ======================= Chantry Taproot (concept): slow, creaking, roots dragging =======================
    taproot: {
      name: 'Taproot', maker: 'The Chantry (concept)',
      character: 'Slow and creaking. A living stump with iron grafted on: parts stick, then give a pixel at a time, on fours. The roots drag behind.',
      notes: [
        'Thrust: the bolted engine lifts a pixel, then shoves back; the nozzle glows open; the geode crystals stream back; the roots stretch out behind.',
        'Turn: the two prongs creak toward the outside of the turn, the right one long after the left; the near prong banks; the roots swing wide and drag.',
        'Brake: the geode crystals fan forward like opened gills, the prongs lean forward, the flame dies, the roots surge past.',
        'Fire: the cutting laser recoils into its bracket and creaks back out; the trunk kicks a pixel.',
        'Hit: the trunk jolts, the bolted iron plate rattles in its rivets, the prongs shiver, all settling a pixel at a time.',
        'Mine: the cutting laser slides two pixels forward and chatters; the prongs close in to grip, knocking in turn.',
        'Dock: the prongs fold in, the crystals lie flat against the bark, the roots curl up under the trunk.',
        'Idle: the prongs nod out of phase; the carved sigil glow pulses slowly; the roots sway.',
        'Damaged: the left prong hangs crooked and wobbles; one root goes limp and dark; the sigil glow stutters.',
      ],
      setup(sh) {
        const c = (o) => chan(Object.assign({ w: 7.5, z: 0.4, hold: 4, stick: 0.3 }, o));
        sh.k = {
          psw: [c({ lag: 6 }), c({ lag: 14 })], py: [c({ lag: 4 }), c({ lag: 10 })],
          cry: [c({ w: 9, lag: 2 }), c({ w: 9, lag: 6 }), c({ w: 9, lag: 10 })],
          plx: c({ hold: 4 }), laser: c({ w: 12, lag: 3 }), eng: c({ w: 12, lag: 2 }), hx: c({ w: 9 }), hy: c({ w: 9 }),
        };
        const pl = sh.P('prongL');
        pl.hy = 28; pl.fy = 3;
        const pr = sh.P('prongR');
        pr.hy = 28; pr.fy = 9;
        const tips = { cryA: 19, cryB: 20, cryC: 25 };
        for (const id of ['cryA', 'cryB', 'cryC']) { const p = sh.P(id); p.hx = 33; p.fx = tips[id]; }
        sh.P('plate').backing = C.st0;
        sh.P('engine').backing = C.nv1;
        const eng = sh.P('engine');
        const root = (at, ph, spread) => sh.chain({ at, n: 13, seg: 1.8, drag: 0.06, aft: 28, stiff: 0.35, wave: { amp: 15, k: 0.55, w: 2.1 }, phase: ph, spread, curl: 1.2, dockShrink: 0.55, style: 'root',
          follow: () => { FOL[0] = eng.dx; FOL[1] = eng.dy; return FOL; } });
        const R = D.taproot.roots;
        root(R[0], 0, -0.7);
        root(R[1], 1.9, -0.25);
        root(R[2], 3.3, 0.25);
        root(R[3], 4.6, 0.7);
        sh.nextWob = 0;
      },
      step(sh) {
        const k = sh.k;
        for (const s of [0, 1]) {
          const pr = sh.P(s ? 'prongR' : 'prongL');
          const inward = s ? -1 : 1;
          const nod = I.idle && Math.sin(S.t / 1700 * Math.PI + s * 2.1) > 0.45 ? -1 : 0;
          pr.dy = run(k.py[s], (I.br ? -1 : 0) + (I.T ? 1 : 0) + (I.dock ? 1 : 0) + nod + (I.dmg && !s ? 1 : 0));
          const sw = -3 * I.tr + (I.mine ? 2 * inward : 0) + (I.dock ? 2 * inward : 0) + (I.dmg && !s ? -2 : 0);
          pr.shx = run(k.psw[s], sw);
          if (I.mine && !S.reduced && Math.floor(S.t / 267) % 2 === s) pr.shx += inward;
          const near = (I.tr > 0.4 && s === 1) || (I.tr < -0.4 && s === 0);
          pr.bank = near && !S.reduced ? -inward : 0;
        }
        const cr = ['cryA', 'cryB', 'cryC'];
        const fan = [-2, -1, -1];
        for (let i = 0; i < 3; i++) {
          const p = sh.P(cr[i]);
          p.shy = run(k.cry[i], (I.br ? fan[i] : 0) + (I.T ? 1 : 0) + (I.dock ? 1 : 0) + (Math.abs(I.tr) > 0.4 ? 1 : 0));
        }
        sh.P('plate').dx = run(k.plx, 0);
        sh.P('plate').bk = sh.P('plate').dx !== 0;
        sh.P('laser').dy = run(k.laser, I.mine ? -2 : I.dock ? 1 : 0) + (I.mine && !S.reduced ? Math.floor(S.t / 133) % 2 : 0);
        sh.P('engine').dy = run(k.eng, I.T && !I.dock ? 1 : 0);
        sh.P('engine').bk = sh.P('engine').dy !== 0;
        S.hx = run(k.hx, 0);
        S.hy = run(k.hy, 0);
        for (let i = 0; i < 4; i++) {
          const ch = sh.chains[i];
          ch.limp = I.dmg && i === 3;
          ch.segNow = ch.seg * (1 - ch.def.dockShrink * S.dock);
          ch.drag = ch.limp ? 0.14 : 0.06;
        }
        if (I.dmg && !S.reduced && S.t > sh.nextWob) {
          sh.nextWob = S.t + 1600 + (hash(S.step, 7, 1) % 1600);
          kick(k.psw[0], [[0, -1], [133, 0], [267, -1], [400, 0]]);
        }
        if (!S.reduced && S.throttle > 0 && S.step % 4 === 0) spawn(K.BEAD, (hash(S.step, 1, 1) % 5) - 2, 36 + 8 + sh.P('engine').dy, 0, 26, 900);
      },
      wave() { return I.dmg ? 0.7 : 1 + S.dock * 1.5 + (I.mine ? 0.6 : 0); },
      on: {
        thrustStart(sh) {
          kick(sh.k.eng, [[0, -1], [133, 0]]);
          kick(sh.k.plx, [[200, 1], [267, 0]]);
        },
        fire(sh) {
          kick(sh.k.laser, [[0, 2], [133, 1], [267, 0]]);
          kick(sh.k.hy, [[0, 1], [133, 0]]);
        },
        hit(sh) {
          kick(sh.k.hx, [[0, 2 * HDX], [133, HDX], [267, 0]]);
          kick(sh.k.hy, [[0, 2 * HDY], [133, HDY], [267, 0]]);
          kick(sh.k.plx, [[0, 1], [67, -1], [133, 1], [200, -1], [267, 1], [400, 0]]);
          kick(sh.k.psw[0], [[67, 1], [133, -1], [267, 0]]);
          kick(sh.k.psw[1], [[133, -1], [200, 1], [333, 0]]);
        },
      },
      lightMatch(tone, x, y, part) {
        if (part === 'engine' && tone.startsWith('helix-gunmetal') && y === 78) return 0;
        if (part === 'core' && tone.startsWith('coolant-teal') && y >= 31 && y <= 33) return 1;
        return -1;
      },
      light(g) {
        if (g === 0) return S.throttle > 0 && !S.reduced ? (S.step % 8 < 4 ? C.v4 : C.v3) : 0;
        if (S.reduced) return 0;
        return S.t % 4000 < 1200 ? C.teal4 : 0;
      },
    },
  };
  // Manta gill slits, from the hull's brake ports (src: registry engine.brake.ports, pivot-relative + pivot).
  const GILLS = [[3, 25], [56, 25], [4, 34], [55, 34], [19, 42], [40, 42]];
  // One Manta jet stroke: the wings spread a pixel (anticipation), then pull in hard as the lower body stretches and
  // the siphons pump, then ease back out. Hand-keyed on twos; the wings' springs add the soft follow-through.
  function jet(sh) {
    const k = sh.k;
    sh.jetAt = S.t;
    kick(k.fold[0], [[0, -1], [67, 1], [133, 2], [267, 1], [400, 0]]);
    kick(k.fold[1], [[33, -1], [100, 1], [167, 2], [300, 1], [433, 0]]);
    kick(k.st, [[67, 1], [300, 0]]);
    kick(k.sip[0], [[67, 1], [200, 0]]);
    kick(k.sip[1], [[100, 1], [233, 0]]);
  }

  let current = null;

  // ---------- building a ship from its layers and rig ----------
  async function buildShip(id) {
    const rig = RIGS[id];
    const data = D[id];
    const sh = {
      id, rig, data, seed: hash(id.length, id.charCodeAt(0), id.charCodeAt(1)),
      pivot: data.pivot, size: data.size, parts: [], byId: {}, chains: [], drawOrder: [],
      mem: { thrust: 0 },
    };
    const toL = (p) => [p[0] - sh.pivot[0], p[1] - sh.pivot[1]];
    sh.chain = (def) => { def.at = toL(def.at); sh.chains.push(makeChain(def)); };
    sh.P = (pid) => sh.parts[sh.byId[pid]];
    const restImg = await loadImage(data.rest);
    sh.restPix = pixelsOf(restImg);
    const N = sh.restPix.w * sh.restPix.h;
    sh.ownPart = new Int16Array(N).fill(-1);
    sh.ownIdx = new Int32Array(N).fill(-1);
    for (const L of data.layers) {
      const img = await loadImage(L.src);
      const dimg = L.dmg ? await loadImage(L.dmg) : null;
      const pt = makePart(sh, L, pixelsOf(img), dimg ? pixelsOf(dimg) : null);
      sh.byId[L.id] = sh.parts.length;
      sh.parts.push(pt);
    }
    sh.drawOrder = sh.parts.slice().sort((a, b) => a.z - b.z);
    if (data.glow) { const g = await loadImage(data.glow.src); sh.glow = { pix: pixelsOf(g), x: data.glow.x, y: data.glow.y }; }
    rig.setup(sh);
    const concept = id === 'taproot';
    sh.hasMining = concept || Object.keys(data.anchors).some((k) => k.startsWith('mining') || k === 'beam');
    sh.engine = concept
      ? { shape: 'cone', width: 7, length: 9, idleGlow: 2, nozzles: [{ x: data.flame[0] - sh.pivot[0], y: data.flame[1] - sh.pivot[1], scale: 1 }] }
      : data.engine;
    sh.plumeCols = concept ? [C.v1, C.v2, C.v3, C.v4, C.v5] : data.engine.colours.map(u32);
    sh.lampCol = !concept && data.lamp ? u32(data.lamp.colour) : 0;
    // Scene size: room above for the mining rock and below for plumes and trailing parts.
    const top = 34;
    const bottom = concept ? 30 : Math.max(52, sh.engine.length + 30);
    const contentTop = concept ? 3 : 0;
    const contentBottom = concept ? 80 : sh.size[1];
    sh.sw = Math.max(120, sh.size[0] + 64) & ~1;
    sh.sh = top + (contentBottom - contentTop) + bottom;
    sh.ox = sh.sw >> 1;
    sh.oy = top + sh.pivot[1] - contentTop;
    return sh;
  }

  // ---------- chains drawn in their own materials ----------
  function drawChain(sh, ch) {
    chainLocal(ch);
    const n = ch.n;
    if (ch.def.style === 'root') {
      const sapAt = ch.limp || S.reduced ? -1 : sapHead(sh, ch);
      walkChain(ch, (x, y, i, v) => {
        let c = ch.limp ? C.rust0 : i % 3 === 2 ? C.rust0 : C.och0;
        if (i === n - 2) c = ch.limp ? C.rust0 : C.brass1;
        if (sapAt >= 0 && Math.abs(i - sapAt) < 0.6) c = C.v4;
        else if (sapAt >= 0 && i === Math.floor(sapAt) - 1) c = C.v2;
        if (i < 4) { put(x, y, ch.limp ? C.rust0 : C.och1); put(x + (v ? 1 : 0), y + (v ? 0 : 1), c === C.v4 ? c : C.rust0); } else put(x, y, c);
      });
      return;
    }
    // Manta tendril.
    walkChain(ch, (x, y, i, v) => {
      let c = i < 3 ? C.cor2 : C.cor1;
      if (i % 3 === 2) c = C.cor4;
      if (i === n - 2) c = C.cor3;
      if (ch.limp) c = i % 2 ? C.cor0 : C.cor1;
      put(x, y, c);
      if (i < 2) put(x + (v ? 1 : 0), y + (v ? 0 : 1), C.cor0);
    });
  }
  function sapHead(sh, ch) {
    const k = sh.chains.indexOf(ch);
    const period = S.mining ? 1200 : 3000;
    const t = (S.t + k * 730) % period;
    const head = t / 70;
    return head < ch.n ? head : -1;
  }

  // ---------- one simulation step ----------
  const IN = { hold: { thrust: false, left: false, right: false, brake: false, mine: false }, until: { thrust: 0, left: 0, right: 0, brake: 0, mine: 0 }, fire: 0, hit: 0, auto: false, autoT0: 0 };
  const active = (k) => IN.hold[k] || S.t < IN.until[k];
  let hitAngles = 0;
  function step() {
    const sh = current;
    if (!sh) return;
    S.step++;
    S.t += STEP_MS;
    if (IN.auto) autoStep();
    const thrustOn = active('thrust') && S.dock < 0.5;
    const turn = (active('right') ? 1 : 0) - (active('left') ? 1 : 0);
    S.braking = active('brake');
    S.mining = active('mine') && S.dock < 0.5;
    S.turn = S.dock > 0.5 ? 0 : turn;
    const prevThrottle = S.throttle;
    S.throttle = thrustOn ? 1 : 0;
    // Flight.
    const pvx = S.vx;
    const pvy = S.vy;
    const pom = S.om;
    const fx = Math.sin(S.th);
    const fy = -Math.cos(S.th);
    const acc = S.throttle * 52;
    S.vx += fx * acc * DT;
    S.vy += fy * acc * DT;
    const drag = S.braking ? 3.2 : S.dock > 0.2 || S.mining ? 2.2 : 0.7;
    const kk = Math.exp(-drag * DT);
    S.vx *= kk;
    S.vy *= kk;
    S.om += (S.turn * 2.0 - S.om) * Math.min(1, 9 * DT);
    S.al = (S.om - pom) / DT;
    S.th += S.om * DT;
    S.x += S.vx * DT;
    S.y += S.vy * DT;
    S.speed = Math.hypot(S.vx, S.vy);
    cosT = Math.cos(S.th);
    sinT = Math.sin(S.th);
    const ax = (S.vx - pvx) / DT;
    const ay = (S.vy - pvy) / DT;
    S.axL = ax * cosT + ay * sinT;
    S.ayL = -ax * sinT + ay * cosT;
    // What the rig reads.
    I.T = S.throttle;
    I.tr = clamp(S.om / 1.6, -1, 1);
    I.br = S.braking ? 1 : 0;
    I.mine = S.mining ? 1 : 0;
    I.dock = S.dock > 0.5 ? 1 : 0;
    I.dmg = S.damaged ? 1 : 0;
    I.idle = !I.T && !I.br && !I.dock && !I.mine && Math.abs(I.tr) < 0.2 ? 1 : 0;
    if (S.throttle > 0 && prevThrottle === 0 && S.t - S.offSince > 300) { S.boostAt = S.t; fireEvent('thrustStart'); }
    if (S.throttle === 0 && prevThrottle > 0) S.offSince = S.t;
    // One-shot actions.
    if (IN.fire > 0) { IN.fire--; doFire(sh); }
    if (IN.hit > 0) { IN.hit--; doHit(sh); }
    // The plume's own level: quick to light, slower to die (src/render/ship-anim.ts timings).
    const m = sh.mem;
    m.thrust = S.reduced ? S.throttle : toward(m.thrust, S.throttle, STEP_MS / (S.throttle > m.thrust ? 160 : S.braking ? 90 : 360));
    sh.rig.step(sh);
    for (const pt of sh.parts) layoutPart(pt);
    const wave = S.reduced ? 0 : sh.rig.wave ? sh.rig.wave() : 1;
    for (const ch of sh.chains) stepChain(ch, sh, wave);
    stepParticles();
    stepShots();
    if (Math.abs(S.x) > 4400 || Math.abs(S.y) > 4400) recenter(sh);
  }
  const toward = (v, t, r) => (v < t ? Math.min(t, v + r) : Math.max(t, v - r));
  function recenter(sh) {
    const kx = Math.round(S.x / 4400) * 4400;
    const ky = Math.round(S.y / 4400) * 4400;
    S.x -= kx; S.y -= ky;
    for (let i = 0; i < PN; i++) { pX[i] -= kx; pY[i] -= ky; }
    for (let i = 0; i < SN; i++) { shX[i] -= kx; shY[i] -= ky; }
    for (const ch of sh.chains) for (let i = 0; i < ch.n; i++) { ch.p[i * 2] -= kx; ch.q[i * 2] -= kx; ch.p[i * 2 + 1] -= ky; ch.q[i * 2 + 1] -= ky; }
  }
  function fireEvent(name, arg) {
    const h = current.rig.on && current.rig.on[name];
    if (h && !S.reduced) h(current, arg);
  }
  // Where shots leave: the hull's weapon anchors (the Taproot fires from its cutting laser).
  function muzzles(sh) {
    if (sh.id === 'taproot') return [[17, -14]];
    const out = [];
    for (const k of Object.keys(sh.data.anchors).sort()) if (k.startsWith('weapon')) out.push(sh.data.anchors[k]);
    return out.length ? out : [[0, -sh.pivot[1]]];
  }
  function doFire(sh) {
    const ws = muzzles(sh);
    const w = ws[S.fireN % ws.length];
    fireEvent('fire');
    let fx = w[0];
    let fy = w[1] - 2;
    if (follow(sh, w[0], w[1] + 1) >= 0) { fx = PX; fy = PY - 3; }
    fireShot(fx + S.hx, fy + S.hy);
    spawn(K.FLASH, fx + S.hx, fy + S.hy, 0, 0, 70);
    S.fireN++;
    S.lastFire = S.t;
  }
  const HIT_DIRS = [-2.3, -0.7, 2.6, 0.4, -1.6, 1.9];
  function doHit(sh) {
    const a = HIT_DIRS[hitAngles++ % HIT_DIRS.length];
    S.lastHit = S.t;
    HDX = -Math.round(Math.cos(a));
    HDY = -Math.round(Math.sin(a));
    const p = hullEdge(sh, a);
    spawn(K.FLASH, p[0], p[1], 0, 0, 90);
    fireEvent('hit', a);
  }
  // The first hull pixel on a ray from outside toward the pivot (the hit lands on the silhouette).
  function hullEdge(sh, ang) {
    const R = sh.restPix;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    for (let r = 90; r >= 0; r--) {
      const x = Math.round(sh.pivot[0] + dx * r);
      const y = Math.round(sh.pivot[1] + dy * r);
      if (x >= 0 && y >= 0 && x < R.w && y < R.h && R.px[y * R.w + x]) return [x - sh.pivot[0], y - sh.pivot[1]];
    }
    return [0, 0];
  }

  // ---------- the auto demo: a fixed, looping script ----------
  const AUTO = [
    [0, 'Idle: the ship at rest, breathing.'],
    [1600, 'Thrust'],
    [3800, 'Thrust and turn left'],
    [5400, 'Thrust and turn right'],
    [7000, 'Brake'],
    [8000, 'Fire'],
    [9700, 'Hit'],
    [11000, 'Mine (or scan)'],
    [14200, 'Dock'],
    [17600, 'Undock'],
    [18600, 'Damaged: thrust and turn'],
    [22600, 'Damaged: hit, then drifting'],
    [25600, 'Repaired'],
  ];
  const AUTO_LEN = 26400;
  let autoLabel = '';
  function autoStep() {
    const t = (S.t - IN.autoT0) % AUTO_LEN;
    const H = IN.hold;
    H.thrust = (t >= 1600 && t < 7000) || (t >= 18600 && t < 21800);
    H.left = (t >= 3800 && t < 5400) || (t >= 20200 && t < 21000);
    H.right = t >= 5400 && t < 7000;
    H.brake = t >= 7000 && t < 7900;
    H.mine = t >= 11000 && t < 14000;
    const at2 = (ms) => t >= ms && t - STEP_MS < ms;
    if (at2(8100) || at2(8450) || at2(8800) || at2(9150)) IN.fire++;
    if (at2(9800) || at2(10500) || at2(22700)) IN.hit++;
    if (at2(14200)) S.dock = 1;
    if (at2(17600)) S.dock = 0;
    if (at2(18600)) setDamaged(true);
    if (at2(25600)) setDamaged(false);
    let label = AUTO[0][1];
    for (const a of AUTO) if (t >= a[0]) label = a[1];
    autoLabel = label;
  }

  // ---------- drawing one frame ----------
  const STARS = [];
  for (let k = 0; k < 70; k++) { const h = hash(k, 77, 5); STARS.push([((h % 1000) / 1000) * 260, ((h >>> 10) % 628) / 100, (h >>> 20) % 3]); }
  function drawSky() {
    buf.fill(BG);
    for (const s of STARS) {
      const a = s[1] - S.th;
      const x = OX + Math.round(Math.cos(a) * s[0]);
      const y = OY + Math.round(Math.sin(a) * s[0]);
      put(x, y, STAR[s[2] === 2 ? 0 : s[2]]);
    }
    // Near dust fixed in the world: it streams past and swings round as the ship turns (so speed reads).
    const cell = 11;
    const r = Math.hypot(SW, SH) / 2 + cell;
    const x0 = Math.floor((S.x - r) / cell);
    const x1 = Math.floor((S.x + r) / cell);
    const y0 = Math.floor((S.y - r) / cell);
    const y1 = Math.floor((S.y + r) / cell);
    for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
      const h = hash(gx, gy, 41);
      if (h % 100 >= 7) continue;
      toLocal(gx * cell + ((h >> 8) % cell), gy * cell + ((h >> 12) % cell));
      lput(LX, LY, SPECK[(h >> 16) & 1]);
    }
  }
  // A small rock for mining, lit from the upper left.
  const ROCK = [];
  for (let y = -5; y <= 5; y++) for (let x = -6; x <= 6; x++) {
    const r = Math.hypot(x * 0.85, y) + (hash(x + 9, y + 9, 3) % 10) / 14;
    if (r < 5.2) ROCK.push([x, y, r > 4.4 ? 0 : x + y < -3 ? 4 : x + y < 1 ? 3 : x + y < 5 ? 2 : 1]);
  }
  const ROCKC = [P('belt-rock', 0), P('belt-rock', 1), P('belt-rock', 2), P('belt-rock', 3), P('belt-rock', 4)];
  function lampOn(l) {
    if (!l || l.blink === 'none') return false;
    if (l.blink === 'steady' || S.reduced) return true;
    const t = S.t % l.periodMs;
    if (l.blink === 'beacon') return t < 140;
    if (l.blink === 'double') return t < 90 || (t >= 200 && t < 290);
    if (l.blink === 'pulse') return t < l.periodMs / 2;
    return t < l.periodMs * 0.65;
  }
  function render() {
    const sh = current;
    if (!sh) return;
    OX = sh.ox; OY = sh.oy;
    drawSky();
    drawParticles(false);
    // Plumes ride the part their nozzle belongs to, and lean as it gimbals.
    const level = sh.mem.thrust * (S.braking ? 0.3 : 1);
    const boost = !S.reduced && S.t - S.boostAt < 300;
    for (const nz of sh.engine.nozzles) {
      const p = follow(sh, nz.x, nz.y - 1);
      const lean = p >= 0 ? sh.parts[p].lean : 0;
      plume(sh, PX + S.hx, (p >= 0 ? PY + 1 : nz.y) + S.hy, nz.scale || 1, level, boost, lean);
    }
    for (const ch of sh.chains) if (ch.ready) drawChain(sh, ch);
    const X0 = OX - sh.pivot[0] + S.hx;
    const Y0 = OY - sh.pivot[1] + S.hy;
    for (const pt of sh.drawOrder) drawPart(sh, pt, X0, Y0);
    if (sh.glow) {
      // The Taproot's carved sigils and circuits: a slow pulse at rest, steady under thrust, stuttering when hurt.
      const since = S.t - S.lastHit;
      let on = S.reduced || S.throttle > 0 || S.t % 3600 > 900;
      if (since < 400) on = Math.floor(since / 67) % 2 === 1;
      if (S.damaged && !S.reduced && hash(S.step >> 3, 9, 2) % 3 === 0) on = false;
      if (on) {
        const g = sh.glow.pix;
        for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const c = g.px[y * g.w + x]; if (c) put(X0 + sh.glow.x + x, Y0 + sh.glow.y + y, c); }
      }
    }
    const lamp = sh.lamp;
    if (lamp && sh.lampCol) {
      const ovr = sh.rig.lampOverride ? sh.rig.lampOverride() : null;
      const on = ovr === null ? lampOn(sh.data.lamp) : ovr;
      if (on) { follow(sh, lamp.x, lamp.y); lput(PX + S.hx, PY + S.hy, sh.lampCol); }
    }
    if (S.mining) drawMining(sh);
    drawShots(sh.id === 'taproot' ? BOLT : SHOT);
    drawParticles(true);
    sctx.putImageData(imgData, 0, 0);
  }
  function drawMining(sh) {
    const rockY = -sh.pivot[1] - 18;
    if (!sh.hasMining) {
      // No mining gear: a scan from the telescoped spike, an instrument arc that sweeps ahead.
      follow(sh, 0, -sh.pivot[1] + 1);
      const t = S.t % 900;
      const r = 4 + t / 18;
      for (let k = -10; k <= 10; k++) { const a = -Math.PI / 2 + k * 0.07; if ((k + Math.floor(S.t / 80)) % 3) lput(PX + S.hx + Math.cos(a) * r, PY + S.hy - 1 + Math.sin(a) * r, C.teal3); }
      return;
    }
    for (const p of ROCK) lput(p[0], rockY + p[1], ROCKC[p[2]]);
    let mx = 0;
    let my = -sh.pivot[1];
    if (sh.id === 'taproot') { mx = 17; my = -14; } else {
      const a = sh.data.anchors;
      const m = a.beam || a['mining-1'];
      if (m) { mx = m[0]; my = m[1]; }
    }
    // The beam leaves from the tool where it is now (forks, barbels, the laser).
    if (follow(sh, mx, my + 1) >= 0) { mx = PX; my = PY - 1; }
    const x0 = OX + mx + S.hx;
    const y0 = OY + my + S.hy - 1;
    const y1 = OY + rockY + 5;
    const c1 = sh.id === 'taproot' ? C.v4 : C.teal4;
    const c2 = sh.id === 'taproot' ? C.v2 : C.teal3;
    for (let y = y0; y >= y1; y--) {
      const f = (y0 - y) / Math.max(1, y0 - y1);
      const x = Math.round(x0 + (OX - x0) * f);
      put(x, y, (y + (S.reduced ? 0 : S.step)) % 3 ? c1 : c2);
    }
  }

  // ---------- page wiring ----------
  const ORDER = ['kestrel', 'needle', 'manta', 'taproot'];
  const built = {};
  const view1 = document.getElementById('view1');
  const view2 = document.getElementById('view2');
  const v1 = view1.getContext('2d');
  const v2 = view2.getContext('2d');
  const capture = /[?&]capture=1/.test(window.location.search);
  function scales() {
    const dpr = window.devicePixelRatio || 1;
    const shortSide = Math.min(window.innerWidth, window.innerHeight) * dpr;
    const longSide = Math.max(window.innerWidth, window.innerHeight) * dpr;
    // As the game fits its 270-pixel-tall view on this screen (src/render/pixel-math.ts fitView, landscape).
    const s1 = Math.max(1, Math.min(Math.floor(shortSide / 270), Math.floor(longSide / 480)));
    const box = document.getElementById('stage');
    const inner = Math.max(120, box.clientWidth - 26);
    const maxH = Math.max(300, window.innerHeight * 0.85) * dpr;
    const side = Math.floor(Math.min((inner - (SW * s1) / dpr - 12) * dpr / SW, maxH / SH));
    const row = Math.floor(Math.min((inner * dpr) / SW, maxH / SH));
    const fit = side >= s1 * 2 ? side : row;
    const s2 = Math.max(s1 + 1, Math.min(fit, s1 * 4));
    return { s1, s2, dpr };
  }
  let lastScale = '';
  function present() {
    const sc = scales();
    const key = SW + 'x' + SH + ':' + sc.s1 + ':' + sc.s2 + ':' + sc.dpr;
    if (key !== lastScale) {
      lastScale = key;
      view1.width = SW * sc.s1; view1.height = SH * sc.s1;
      view1.style.width = (SW * sc.s1) / sc.dpr + 'px'; view1.style.height = (SH * sc.s1) / sc.dpr + 'px';
      view2.width = SW * sc.s2; view2.height = SH * sc.s2;
      view2.style.width = (SW * sc.s2) / sc.dpr + 'px'; view2.style.height = (SH * sc.s2) / sc.dpr + 'px';
      document.getElementById('scale1').textContent = 'Game size on this screen: 1 art pixel = ' + sc.s1 + ' screen pixel' + (sc.s1 > 1 ? 's' : '');
      document.getElementById('scale2').textContent = 'Enlarged: ' + sc.s2 + ' screen pixels per art pixel';
    }
    v1.imageSmoothingEnabled = false;
    v2.imageSmoothingEnabled = false;
    v1.drawImage(sceneCanvas, 0, 0, view1.width, view1.height);
    v2.drawImage(sceneCanvas, 0, 0, view2.width, view2.height);
  }
  async function select(id) {
    if (!built[id]) built[id] = await buildShip(id);
    const sh = built[id];
    current = sh;
    setScene(sh.sw, sh.sh);
    clearParticles();
    shOn.fill(0);
    S.x = 0; S.y = 0; S.vx = 0; S.vy = 0; S.th = 0; S.om = 0; S.al = 0; S.axL = 0; S.ayL = 0; S.speed = 0; S.hx = 0; S.hy = 0;
    cosT = 1; sinT = 0;
    for (const ch of sh.chains) ch.ready = false;
    sh.mem.thrust = 0;
    lastScale = '';
    for (const b of document.querySelectorAll('[data-ship]')) b.setAttribute('aria-pressed', String(b.dataset.ship === id));
    document.getElementById('ship-name').textContent = sh.rig.name;
    document.getElementById('ship-maker').textContent = sh.rig.maker + (id === 'taproot' ? ', concept ship, not in the game' : '');
    document.getElementById('ship-char').textContent = sh.rig.character;
    const ul = document.getElementById('ship-touches');
    ul.textContent = '';
    for (const t of sh.rig.notes) { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); }
    document.querySelector('[data-act="mine"] span').textContent = sh.hasMining ? 'Mine' : 'Scan';
    for (let k = 0; k < 30; k++) step();
    render();
    present();
    try { window.history.replaceState(null, '', '?ship=' + id + (capture ? '&capture=1' : '')); } catch { /* file pages */ }
  }
  function setDamaged(v) { S.damaged = v; syncToggles(); }
  function setReduced(v) { S.reduced = v; if (v) clearParticles(); syncToggles(); }
  function setAuto(v) { IN.auto = v; IN.autoT0 = S.t; if (!v) for (const k in IN.hold) IN.hold[k] = false; syncToggles(); }
  function syncToggles() {
    const set = (sel, v) => { const b = document.querySelector(sel); if (b) b.setAttribute('aria-pressed', String(v)); };
    set('[data-tog="dock"]', S.dock > 0.5);
    set('[data-tog="damaged"]', S.damaged);
    set('[data-tog="reduced"]', S.reduced);
    set('[data-tog="auto"]', IN.auto);
  }
  function press(act, ms) {
    if (act === 'fire') { IN.fire++; return; }
    if (act === 'hit') { IN.hit++; return; }
    IN.until[act] = Math.max(IN.until[act], S.t + ms);
  }
  for (const b of document.querySelectorAll('[data-act]')) {
    const act = b.dataset.act;
    const hold = act !== 'fire' && act !== 'hit';
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (IN.auto) setAuto(false);
      if (hold) { IN.hold[act] = true; press(act, act === 'mine' ? 2400 : 700); try { b.setPointerCapture(e.pointerId); } catch { /* old browsers */ } } else press(act, 0);
    });
    const up = () => { if (hold) IN.hold[act] = false; };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(act, act === 'mine' ? 2400 : 700); } });
  }
  for (const b of document.querySelectorAll('[data-tog]')) {
    b.addEventListener('click', () => {
      const t = b.dataset.tog;
      if (t === 'dock') { if (IN.auto) setAuto(false); S.dock = S.dock > 0.5 ? 0 : 1; syncToggles(); }
      if (t === 'damaged') { if (IN.auto) setAuto(false); setDamaged(!S.damaged); }
      if (t === 'reduced') setReduced(!S.reduced);
      if (t === 'auto') setAuto(!IN.auto);
    });
  }
  for (const b of document.querySelectorAll('[data-ship]')) b.addEventListener('click', () => { select(b.dataset.ship); });
  const KEYS = { ArrowUp: 'thrust', w: 'thrust', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowDown: 'brake', s: 'brake', m: 'mine' };
  addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;
    const k = KEYS[e.key];
    if (k) { e.preventDefault(); if (IN.auto) setAuto(false); IN.hold[k] = true; }
    if (e.key === 'f' || e.key === ' ') { e.preventDefault(); press('fire'); }
    if (e.key === 'h') press('hit');
  });
  addEventListener('keyup', (e) => { const k = KEYS[e.key]; if (k) IN.hold[k] = false; });

  const statusEl = document.getElementById('status');
  let statusAt = 0;
  function status() {
    const parts = [];
    if (IN.auto) parts.push('Auto: ' + autoLabel);
    else {
      if (S.throttle > 0) parts.push('thrust');
      if (S.turn < 0) parts.push('turn left');
      if (S.turn > 0) parts.push('turn right');
      if (S.braking) parts.push('brake');
      if (S.mining) parts.push(current && current.hasMining ? 'mining' : 'scanning');
      if (S.t - S.lastFire < 400) parts.push('firing');
      if (S.t - S.lastHit < 500) parts.push('hit');
      if (S.dock > 0.5) parts.push('docked');
    }
    if (S.damaged) parts.push('damaged');
    if (S.reduced) parts.push('Reduce motion on: the rest pose, nothing moves');
    statusEl.textContent = parts.length ? parts.join(' · ') : 'idle';
  }

  let last = 0;
  let acc = 0;
  function frame(now) {
    if (!last) last = now;
    acc += Math.min(100, now - last);
    last = now;
    let n = 0;
    while (acc >= STEP_MS && n < 6) { step(); acc -= STEP_MS; n++; }
    if (n) { render(); present(); }
    if (now - statusAt > 200) { statusAt = now; status(); }
    requestAnimationFrame(frame);
  }
  addEventListener('resize', () => { lastScale = ''; if (current) present(); });

  // A small API for the capture script and for testing (also handy from the console).
  window.shipLife = {
    select, setReduced, setDamaged, setAuto,
    dock(v) { S.dock = v ? 1 : 0; syncToggles(); },
    hold(k, v) { IN.hold[k] = v; },
    press,
    step(n) { for (let i = 0; i < n; i++) step(); render(); present(); status(); },
    grab() { return sceneCanvas.toDataURL('image/png'); },
    state() { return { ship: current && current.id, t: S.t, dock: S.dock, damaged: S.damaged, reduced: S.reduced, w: SW, h: SH }; },
    ships: ORDER,
    parts() { return current.parts.map((p) => ({ id: p.id, dx: p.dx, dy: p.dy, shx: p.shx, shy: p.shy, spread: p.spread, st: p.st, bank: p.bank })); },
    palette() { const bad = new Set(); for (let i = 0; i < buf.length; i++) if (!hexTone[buf[i]] && buf[i] !== BG) bad.add(buf[i].toString(16)); return [...bad]; },
  };
  const q = new window.URLSearchParams(window.location.search);
  const first = ORDER.includes(q.get('ship')) ? q.get('ship') : 'kestrel';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) S.reduced = true;
  select(first).then(() => {
    syncToggles();
    if (!capture) {
      if (q.get('auto') !== '0' && !S.reduced) setAuto(true);
      requestAnimationFrame(frame);
    }
    document.body.dataset.ready = '1';
  }).catch((err) => {
    statusEl.textContent = 'Could not read the sprites (open this page through a web server, not as a file): ' + err.message;
  });
}());
