// Ship Life: hand-crafted secondary motion on BELTBORN hulls. A showcase for the owner, not the game.
// Real compiled sprites (extract.py copies them from public/assets), whole pixels, palette colours only, hard alpha.
// One fixed 60 Hz simulation step drives everything, so a run is deterministic; every pool is allocated up front.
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
  for (const ramp in RAMPS) RAMPS[ramp].forEach((h, i) => { hexTone[u32(h)] = ramp + ':' + i; });
  function hash(a, b, c) {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return (h ^ (h >>> 16)) >>> 0;
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rnd = (v) => Math.round(v) || 0;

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
  function line(x0, y0, x1, y1, c) {
    x0 = rnd(x0); y0 = rnd(y0); x1 = rnd(x1); y1 = rnd(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (let i = 0; i < 400; i++) {
      put(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }

  // ---------- the flight (world space) ----------
  const S = {
    t: 0, step: 0, x: 0, y: 0, vx: 0, vy: 0, th: 0, om: 0, al: 0, axL: 0, ayL: 0, speed: 0,
    throttle: 0, turn: 0, braking: false, mining: false, dock: 0, cargo: 6, damaged: false, reduced: false,
    offSince: 0, recoilDX: 0, recoilDY: 0, hitN: 0, fireN: 0, lastFire: -9999, lastHit: -9999, boostAt: -9999, recoilAt: -9999, recoilX: 0, recoilY: 0,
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
  // The acceleration a point on the hull feels (ship-local, px/s^2): the opposite of how that point is being pushed.
  let FX = 0;
  let FY = 0;
  function felt(rx, ry) {
    FX = -(S.axL - 0.3 * S.al * ry - S.om * S.om * rx);
    FY = -(S.ayL + 0.3 * S.al * rx - S.om * S.om * ry);
  }

  // ---------- springs (one per moving part) ----------
  function spring(w, z, amp, max) {
    return { w, z, g: (amp * w * w) / 60, max, x: 0, y: 0, vx: 0, vy: 0, rx: 0, ry: 0 };
  }
  function stepSpring(sp, fx, fy) {
    const w = sp.w;
    sp.vx += (-w * w * (sp.x - sp.rx) - 2 * sp.z * w * sp.vx + sp.g * fx) * DT;
    sp.vy += (-w * w * (sp.y - sp.ry) - 2 * sp.z * w * sp.vy + sp.g * fy) * DT;
    sp.x += sp.vx * DT;
    sp.y += sp.vy * DT;
  }
  const sx = (sp) => clamp(rnd(sp.x), -sp.max, sp.max);
  const sy = (sp) => clamp(rnd(sp.y), -sp.max, sp.max);
  function stillSpring(sp) { sp.x = sp.rx; sp.y = sp.ry; sp.vx = 0; sp.vy = 0; }

  // ---------- particles (pooled, world space) ----------
  const PN = 480;
  const pX = new Float32Array(PN);
  const pY = new Float32Array(PN);
  const pVX = new Float32Array(PN);
  const pVY = new Float32Array(PN);
  const pAge = new Float32Array(PN);
  const pLife = new Float32Array(PN);
  const pKind = new Uint8Array(PN);
  const pSeed = new Uint32Array(PN);
  let pNext = 0;
  const K = { DUST: 1, SOOT: 2, SPARK: 3, SMOKE: 4, LEAF: 5, HEAT: 6, BEAD: 7, CHIP: 8, VAPOR: 9, FLASH: 10 };
  const KCOL = [];
  KCOL[K.DUST] = [P('belt-rock', 4), P('belt-rock', 3), P('belt-rock', 2), P('belt-rock', 1)];
  KCOL[K.SOOT] = [P('steel', 0), P('space-navy', 2), P('space-navy', 1)];
  KCOL[K.SPARK] = [P('exhaust', 3), P('hazard-red', 4), P('exhaust', 1), P('hazard-red', 1)];
  KCOL[K.SMOKE] = [P('steel', 2), P('steel', 1), P('space-navy', 3), P('space-navy', 2)];
  KCOL[K.LEAF] = [P('varkuun-slate', 3), P('belt-rock', 3), P('belt-rock', 2), P('belt-rock', 1)];
  KCOL[K.HEAT] = [P('exhaust', 1), P('exhaust', 0), P('hazard-red', 1)];
  KCOL[K.BEAD] = [P('magic-violet', 4), P('magic-violet', 3), P('magic-violet', 2), P('magic-violet', 1)];
  KCOL[K.CHIP] = [P('belt-rock', 4), P('belt-rock', 3), P('belt-rock', 2)];
  KCOL[K.VAPOR] = [P('vela-alloy', 4), P('vela-alloy', 3), P('vela-alloy', 2)];
  KCOL[K.FLASH] = [P('steel', 4), P('exhaust', 3), P('hazard-red', 3)];
  const FRONT = [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1];
  // Spawn at a ship-local point with a ship-local drift (px/s) on top of the ship's own velocity.
  function spawn(kind, lx, ly, dvx, dvy, lifeMs, seed) {
    const i = pNext;
    pNext = (pNext + 1) % PN;
    toWorld(lx, ly);
    pX[i] = WX;
    pY[i] = WY;
    pVX[i] = S.vx + dvx * cosT - dvy * sinT;
    pVY[i] = S.vy + dvx * sinT + dvy * cosT;
    if (kind === K.VAPOR) { pVX[i] = 0; pVY[i] = 0; }
    pAge[i] = 0;
    pLife[i] = lifeMs;
    pKind[i] = kind;
    pSeed[i] = seed >>> 0;
  }
  function stepParticles() {
    for (let i = 0; i < PN; i++) {
      if (!pKind[i]) continue;
      pAge[i] += STEP_MS;
      if (pAge[i] >= pLife[i]) { pKind[i] = 0; continue; }
      const k = pKind[i];
      const drag = k === K.LEAF ? 0.985 : k === K.SMOKE || k === K.SOOT ? 0.97 : 0.99;
      pVX[i] *= drag;
      pVY[i] *= drag;
      if (k === K.LEAF) {
        // A leaf flutters across its path.
        const f = Math.sin(pAge[i] / 160 + (pSeed[i] % 7)) * 14;
        pX[i] += (pVX[i] + f * cosT) * DT;
        pY[i] += (pVY[i] + f * sinT) * DT;
      } else {
        pX[i] += pVX[i] * DT;
        pY[i] += pVY[i] * DT;
      }
    }
  }
  function drawParticles(front) {
    for (let i = 0; i < PN; i++) {
      const k = pKind[i];
      if (!k || FRONT[k] !== (front ? 1 : 0)) continue;
      toLocal(pX[i], pY[i]);
      const cols = KCOL[k];
      const f = pAge[i] / pLife[i];
      const c = cols[Math.min(cols.length - 1, Math.floor(f * cols.length))];
      const x = OX + rnd(LX);
      const y = OY + rnd(LY);
      if (k === K.SMOKE || k === K.SOOT) {
        put(x, y, c);
        if (f < 0.45) { put(x + 1, y, c); put(x, y + 1, c); put(x + 1, y + 1, c); }
      } else if (k === K.LEAF) {
        const flip = Math.floor(pAge[i] / 140 + (pSeed[i] % 3)) % 3;
        put(x, y, c);
        if (flip === 0) put(x + 1, y, cols[Math.min(cols.length - 1, Math.floor(f * cols.length) + 1)]);
        else if (flip === 1) put(x, y + 1, cols[Math.min(cols.length - 1, Math.floor(f * cols.length) + 1)]);
      } else if (k === K.BEAD) {
        if (pSeed[i] % 5 < 2) { put(x - 1, y, c); put(x + 1, y, c); put(x, y - 1, c); put(x, y + 1, c); } else put(x, y, c);
      } else if (k === K.FLASH) {
        put(x, y, c);
        if (f < 0.5) { put(x - 1, y, cols[1]); put(x + 1, y, cols[1]); put(x, y - 1, cols[1]); put(x, y + 1, cols[1]); }
      } else if (k === K.VAPOR) {
        if ((pSeed[i] & 1) === 0 || f < 0.4) put(x, y, c);
      } else put(x, y, c);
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

  // ---------- verlet chains: ropes, ribbons, roots, tendrils (world space, so they really trail) ----------
  function makeChain(def) {
    const n = def.n;
    return { def, n, p: new Float32Array(n * 2), q: new Float32Array(n * 2), seg: def.seg, segNow: def.seg, ready: false, ax: 0, ay: 0, kick: 0 };
  }
  function chainRoot(ch, sh) {
    const d = ch.def;
    let ax = d.at[0];
    let ay = d.at[1];
    if (d.follow) { const o = d.follow(sh); ax += o[0]; ay += o[1]; } else { const o = poseShift(sh, ax, ay); ax += o[0]; ay += o[1]; }
    ch.ax = ax + S.recoilX;
    ch.ay = ay + S.recoilY;
  }
  function restChain(ch) {
    // The pose shown under Reduce motion (and before the first step): hanging aft with a gentle fixed curve.
    const d = ch.def;
    for (let i = 0; i < ch.n; i++) {
      const lx = ch.ax + (d.spread || 0) * i * 0.35 + (d.curl || 0) * Math.sin(i / 3) * 0.8;
      const ly = ch.ay + ch.segNow * i * (d.restDir || 1);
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
    const damp = 1 - d.drag;
    // Pull toward the stern (the ship's own frame), a sideways spread, and the part's own living wave.
    const fwx = sinT;
    const fwy = -cosT;
    const rx = cosT;
    const ry = sinT;
    const sp = S.speed;
    // Drag is measured against the ship's own motion, so a part keeps its momentum when the ship lurches (it swings
    // forward on a brake, lags into a turn) and is then pulled aft harder the faster the ship flies (it streams).
    const svx = S.vx * DT;
    const svy = S.vy * DT;
    const aft = d.aft * (0.35 + 0.65 * Math.min(1, sp / 45));
    for (let i = 1; i < ch.n; i++) {
      const j = i * 2;
      // Half of the hull's turning is shared with the part (the rest is left to lag behind as follow-through).
      const mx = svx - S.om * DT * 0.5 * (p[j + 1] - S.y);
      const my = svy + S.om * DT * 0.5 * (p[j] - S.x);
      const vx = mx + (p[j] - q[j] - mx) * damp;
      const vy = my + (p[j + 1] - q[j + 1] - my) * damp;
      q[j] = p[j]; q[j + 1] = p[j + 1];
      const f = i / ch.n;
      let side = (d.spread || 0) * 6;
      if (d.wave) side += d.wave.amp * wave * Math.sin(S.t / 1000 * d.wave.w - i * d.wave.k + (d.phase || 0));
      if (d.flutter) side += d.flutter * Math.min(1, sp / 50) * Math.sin(S.t / 55 + i * 1.7 + (d.phase || 0)) * f;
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
      // Keep-out boxes: a hanging part never lies over the cockpit, a gun or the ward stone; it slides off the edge.
      if (sh.keepOut) {
        for (let i = 1; i < ch.n; i++) {
          const j = i * 2;
          toLocal(p[j], p[j + 1]);
          for (const r of sh.keepOut) {
            if (LX < r[0] || LX > r[2] || LY < r[1] || LY > r[3]) continue;
            const l = LX - r[0];
            const rr = r[2] - LX;
            const t = LY - r[1];
            const bb = r[3] - LY;
            const m = Math.min(l, rr, t, bb);
            if (m === l) LX = r[0] - 0.01; else if (m === rr) LX = r[2] + 0.01; else if (m === t) LY = r[1] - 0.01; else LY = r[3] + 0.01;
          }
          toWorld(LX, LY);
          p[j] = WX; p[j + 1] = WY;
        }
      }
    }
  }
  // Rounded ship-local points of a chain, reused (no allocation per frame).
  const CPX = new Int16Array(64);
  const CPY = new Int16Array(64);
  function chainLocal(ch) {
    for (let i = 0; i < ch.n; i++) {
      toLocal(ch.p[i * 2], ch.p[i * 2 + 1]);
      CPX[i] = OX + rnd(LX);
      CPY[i] = OY + rnd(LY);
    }
  }
  // Walk a chain pixel by pixel: cb(x, y, segIndex, dirX, dirY).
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

  // A pose frame's pixel back to the rest sprite's pixel (inverse of the compiler's part travel).
  function toBase(sh, fr, x, y) {
    const lx = x - fr.pivot[0];
    const ly = y - fr.pivot[1];
    let bx = lx;
    let by = ly;
    for (const s of fr.shifts || []) {
      const ux = lx - s[4];
      const uy = ly - s[5];
      if (ux + 0.5 >= s[0] && ux + 0.5 <= s[0] + s[2] && uy + 0.5 >= s[1] && uy + 0.5 <= s[1] + s[3]) { bx = ux; by = uy; break; }
    }
    return [bx + sh.pivot[0], by + sh.pivot[1]];
  }
  // How far a ship-local point moved in the pose shown now (anchors ride their parts).
  function poseShift(sh, lx, ly) {
    const fr = sh.cur;
    if (!fr || !fr.shifts) return ZERO2;
    for (const s of fr.shifts) if (lx >= s[0] && lx <= s[0] + s[2] && ly >= s[1] && ly <= s[1] + s[3]) { SH2[0] = s[4]; SH2[1] = s[5]; return SH2; }
    return ZERO2;
  }
  const ZERO2 = [0, 0];
  const SH2 = [0, 0];

  // ---------- the hull drawn with its moving parts and lights ----------
  // parts: lift (a rectangle that moves as one), bend (rows shift more toward the free end), piece (a separate slab).
  function buildFrame(sh, name, img) {
    const meta = sh.data.frames ? sh.data.frames[name] : null;
    const pix = pixelsOf(img);
    const fr = { name, w: pix.w, h: pix.h, px: pix.px, pivot: meta ? meta.pivot : sh.pivot, shifts: meta ? meta.shifts || [] : [] };
    const n = fr.w * fr.h;
    fr.map = new Uint8Array(n);
    const lists = sh.parts.map(() => []);
    const lIdx = [];
    const lGrp = [];
    const lPar = [];
    for (let y = 0; y < fr.h; y++) {
      for (let x = 0; x < fr.w; x++) {
        const i = y * fr.w + x;
        const c = fr.px[i];
        if (!c) continue;
        const b = toBase(sh, fr, x, y);
        for (let k = 1; k < sh.parts.length; k++) {
          const pt = sh.parts[k];
          const hit = pt.kind === 'piece' ? sh.pieceAt(b[0], b[1]) === pt.piece : b[0] >= pt.rect[0] && b[0] <= pt.rect[2] && b[1] >= pt.rect[1] && b[1] <= pt.rect[3];
          if (hit && (!pt.match || pt.match(hexTone[c] || ''))) { fr.map[i] = k; lists[k].push(i); break; }
        }
        for (let g = 0; g < sh.lights.length; g++) {
          const L = sh.lights[g];
          const tone = hexTone[c] || '';
          if (L.match(tone, b[0], b[1])) { lIdx.push(i); lGrp.push(g); lPar.push(L.param ? L.param(b[0], b[1]) : 0); break; }
        }
      }
    }
    fr.lists = lists.map((l) => Int32Array.from(l));
    fr.lIdx = Int32Array.from(lIdx);
    fr.lGrp = Uint8Array.from(lGrp);
    fr.lPar = Float32Array.from(lPar);
    fr.ov = new Uint32Array(n);
    return fr;
  }
  function drawHull(sh, fr, ox, oy) {
    const px = fr.px;
    const map = fr.map;
    const ov = fr.ov;
    const w = fr.w;
    // Lights first: an override colour per lit pixel.
    for (let k = 0; k < fr.lIdx.length; k++) {
      const c = sh.light(fr.lGrp[k], fr.lPar[k], px[fr.lIdx[k]]);
      ov[fr.lIdx[k]] = c || 0;
    }
    const parts = sh.parts;
    for (let y = 0; y < fr.h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const c = px[i];
        if (!c) continue;
        const pid = map[i];
        if (pid && parts[pid].moved) continue;
        put(ox + x, oy + y, ov[i] || c);
      }
    }
    for (let k = 1; k < parts.length; k++) {
      const pt = parts[k];
      if (!pt.moved) continue;
      const list = fr.lists[k];
      if (pt.backing) for (let m = 0; m < list.length; m++) { const i = list[m]; put(ox + (i % w), oy + ((i / w) | 0), pt.backing); }
    }
    for (let k = 1; k < parts.length; k++) {
      const pt = parts[k];
      if (!pt.moved) continue;
      const list = fr.lists[k];
      for (let m = 0; m < list.length; m++) {
        const i = list[m];
        const x = i % w;
        const y = (i / w) | 0;
        let dx = pt.dx;
        const dy = pt.dy;
        if (pt.kind === 'bend') {
          const f = clamp((pt.base - (y - fr.pivot[1] + sh.pivot[1])) / pt.span, 0, 1);
          dx = rnd(pt.amt * Math.pow(f, 1.4));
        }
        if (pt.clip) {
          const b = toBase(sh, fr, x + dx, y + dy);
          if (b[0] < pt.rect[0] || b[0] > pt.rect[2] || b[1] < pt.rect[1] || b[1] > pt.rect[3]) continue;
        }
        put(ox + x + dx, oy + y + dy, ov[i] || px[i]);
      }
    }
  }

  // ---------- engine plumes, a light pass at the engines' own rules (src/render/ship-fx.ts) ----------
  function plume(sh, nx, ny, scale, level, boost) {
    const e = sh.engine;
    const cols = sh.plumeCols;
    const seed = sh.seed;
    const flick = S.reduced ? 1 : 0.86 + (hash(S.step >> 2, seed, nx) % 100) / 700;
    if (level < 0.06) {
      for (let i = 0; i < (e.idleGlow || 1); i++) lput(nx, ny + i, cols[3 - i]);
      return;
    }
    const L = Math.max(2, rnd(e.length * scale * (0.3 + 0.7 * level) * flick * (boost ? 1.3 : 1)));
    const st = S.reduced ? 0 : S.step;
    const W = Math.max(1, e.width * scale);
    const shape = e.shape;
    if (shape === 'rings') {
      lput(nx, ny, cols[4]);
      const gap = 5;
      const off = S.reduced ? 0 : Math.floor(S.t / 45) % gap;
      for (let d = off + 2; d < L; d += gap) {
        const r = d < L * 0.5 ? 2 : 1;
        const c = cols[clamp(4 - Math.floor((d / L) * 4.5), 0, 4)];
        lput(nx - r, ny + d, c); lput(nx + r, ny + d, c); lput(nx, ny + d - r, c); lput(nx, ny + d + r, c);
      }
      return;
    }
    for (let d = 0; d < L; d++) {
      const f = d / L;
      let hw = (W / 2) * (1 - f * 0.85);
      if (shape === 'needle' || shape === 'seam') hw = Math.max(0.5, (W / 2) * (1 - f * 0.6));
      const x0 = Math.floor(nx - hw + 0.5);
      const x1 = Math.ceil(nx + hw - 0.5);
      for (let x = x0; x <= x1; x++) {
        const edge = hw > 0 ? Math.abs(x - nx) / (hw + 0.5) : 0;
        let k = 4 - Math.floor(f * 4.2 + edge * 1.4 - (boost ? 0.8 : 0));
        if (shape === 'diamonds' && d % 5 === 2) k += 1;
        if (shape === 'sooty' && hash(d, x, st >> 1) % 6 === 0) k = 0;
        if (f > 0.55 && hash(d, x + 7, st >> 2) % 3 === 0) continue;
        lput(x, ny + d, cols[clamp(k, 0, 4)]);
      }
    }
  }
  function drawPlumes(sh, level) {
    const e = sh.engine;
    const boost = !S.reduced && S.t - S.boostAt < 300;
    for (const nz of e.nozzles) {
      const o = poseShift(sh, nz.x, nz.y - 1);
      const g = sh.gimbal ? sh.gimbal() : 0;
      plume(sh, nz.x + o[0] + g + S.recoilX, nz.y + o[1] + S.recoilY, nz.scale || 1, level, boost);
    }
  }

  // ---------- pose choice, a port of src/render/ship-anim.ts ----------
  const ANIM = { thrustAttackMs: 160, thrustReleaseMs: 360, brakeMs: 120, dockMs: 380, hitMs: 180, looseMs: 140, looseGapMs: 1100, looseSpreadMs: 1300 };
  const toward = (v, t, r) => (v < t ? Math.min(t, v + r) : Math.max(t, v - r));
  function stepAnim(m, sh, hitNow) {
    const snap = S.reduced;
    const want = S.throttle;
    m.thrust = snap ? want : toward(m.thrust, want, STEP_MS / (want > m.thrust ? ANIM.thrustAttackMs : ANIM.thrustReleaseMs));
    const bw = S.braking ? 1 : 0;
    m.brake = snap ? bw : toward(m.brake, bw, STEP_MS / ANIM.brakeMs);
    const dw = S.dock;
    m.dock = snap ? dw : toward(m.dock, dw, STEP_MS / ANIM.dockMs);
    if (m.hitAge !== null) { m.hitAge += STEP_MS; if (m.hitAge > ANIM.hitMs) m.hitAge = null; }
    if (hitNow && !snap) m.hitAge = 0;
    if (m.looseAge !== null) { m.looseAge += STEP_MS; if (m.looseAge > ANIM.looseMs) m.looseAge = null; }
    if (S.damaged && !snap) {
      m.looseClock += STEP_MS;
      const gap = ANIM.looseGapMs + (hash(m.rattles, sh.seed, 5) % ANIM.looseSpreadMs);
      if (m.looseClock >= gap) { m.looseClock = 0; m.looseAge = 0; m.rattles++; }
    } else { m.looseClock = 0; m.looseAge = null; }
  }
  function stepOf(list, level) {
    if (!list || list.length === 0 || level < 0.15) return null;
    return list[Math.min(list.length - 1, Math.max(0, Math.ceil(level * list.length - 0.35) - 1))];
  }
  function choosePose(sh, m) {
    const a = sh.data.poses;
    if (!a) return 'rest';
    if (m.hitAge !== null && a.hit) return a.hit;
    if (m.looseAge !== null && a.loose && Math.floor(m.looseAge / 47) % 2 === 0) return a.loose;
    return stepOf(a.dock, m.dock) || stepOf(a.brake, m.brake) || stepOf(a.thrust, m.thrust) || (a.idle && !S.reduced ? a.idle.poses[Math.floor(S.t / a.idle.stepMs) % a.idle.poses.length] : 'rest');
  }
  function lampOn(l) {
    if (!l || l.blink === 'none') return false;
    if (l.blink === 'steady' || S.reduced) return true;
    const t = S.t % l.periodMs;
    if (l.blink === 'beacon') return t < 140;
    if (l.blink === 'double') return t < 90 || (t >= 200 && t < 290);
    if (l.blink === 'pulse') return t < l.periodMs / 2;
    return t < l.periodMs * 0.65;
  }

  // ---------- small drawing helpers used by several ships ----------
  function whip(sh, w) {
    // A springy rod: base fixed on the hull, the tip lags and overshoots; drawn as a bending line of whole pixels.
    const tx = w.base[0] + w.dir[0] * w.len + sx(w.sp);
    const ty = w.base[1] + w.dir[1] * w.len + sy(w.sp);
    let lastX = 9999;
    let lastY = 9999;
    for (let s = 0; s <= w.len * 2; s++) {
      const f = s / (w.len * 2);
      const x = w.base[0] + w.dir[0] * w.len * f + (tx - w.base[0] - w.dir[0] * w.len) * f * f;
      const y = w.base[1] + w.dir[1] * w.len * f + (ty - w.base[1] - w.dir[1] * w.len) * f * f;
      const X = rnd(x);
      const Y = rnd(y);
      if (X === lastX && Y === lastY) continue;
      lastX = X; lastY = Y;
      lput(X + S.recoilX, Y + S.recoilY, f > 0.99 ? w.tipCol() : w.shaft);
    }
  }
  function burst(kind, lx, ly, n, spd, life, seed) {
    for (let k = 0; k < n; k++) {
      const h = hash(seed, k, S.step);
      const a = ((h % 628) / 100);
      const v = spd * (0.4 + ((h >> 10) % 60) / 100);
      spawn(kind, lx, ly, Math.cos(a) * v, Math.sin(a) * v, life * (0.7 + ((h >> 4) % 50) / 100), h);
    }
  }
  // The first hull pixel on a ray from outside toward the pivot (the hit lands on the silhouette).
  function hullEdge(sh, ang) {
    const fr = sh.cur;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    for (let r = 90; r >= 0; r--) {
      const x = Math.round(fr.pivot[0] + dx * r);
      const y = Math.round(fr.pivot[1] + dy * r);
      if (x >= 0 && y >= 0 && x < fr.w && y < fr.h && fr.px[y * fr.w + x]) return [x - fr.pivot[0], y - fr.pivot[1]];
    }
    return [0, 0];
  }
  function randomHullPixel(sh, h, rect) {
    const fr = sh.cur;
    for (let k = 0; k < 24; k++) {
      const hh = hash(h, k, 91);
      const x = rect[0] + (hh % (rect[2] - rect[0] + 1));
      const y = rect[1] + ((hh >> 8) % (rect[3] - rect[1] + 1));
      const fx = x - sh.pivot[0] + fr.pivot[0];
      const fy = y - sh.pivot[1] + fr.pivot[1];
      if (fx >= 0 && fy >= 0 && fx < fr.w && fy < fr.h && fr.px[fy * fr.w + fx]) return [x - sh.pivot[0], y - sh.pivot[1]];
    }
    return [rect[0] - sh.pivot[0], rect[1] - sh.pivot[1]];
  }
  // A small rock for mining, lit from the upper left.
  const ROCK = [];
  for (let y = -5; y <= 5; y++) for (let x = -6; x <= 6; x++) {
    const r = Math.hypot(x * 0.85, y) + (hash(x + 9, y + 9, 3) % 10) / 14;
    if (r < 5.2) ROCK.push([x, y, r > 4.4 ? 0 : x + y < -3 ? 4 : x + y < 1 ? 3 : x + y < 5 ? 2 : 1]);
  }
  const ROCKC = [P('belt-rock', 0), P('belt-rock', 1), P('belt-rock', 2), P('belt-rock', 3), P('belt-rock', 4)];

  // ---------- the eight ships ----------
  // Each rig: where its hand-made parts hang (sprite pixel coordinates; converted to pivot-relative), and what each
  // interaction does to them. A real build would read the same facts from the hull recipe (README, build plan).
  const C = {
    red2: P('hazard-red', 2), red1: P('hazard-red', 1), red3: P('hazard-red', 3), red4: P('hazard-red', 4),
    st0: P('steel', 0), st1: P('steel', 1), st2: P('steel', 2), st3: P('steel', 3), st4: P('steel', 4),
    nv1: P('space-navy', 1), nv2: P('space-navy', 2),
    teal4: P('coolant-teal', 4), teal3: P('coolant-teal', 3), teal1: P('coolant-teal', 1), teal0: P('coolant-teal', 0),
    och0: P('industrial-ochre', 0), och1: P('industrial-ochre', 1), och3: P('industrial-ochre', 3), och4: P('industrial-ochre', 4),
    rust0: P('ragline-rust', 0), rust1: P('ragline-rust', 1), rust2: P('ragline-rust', 2), rust3: P('ragline-rust', 3),
    brass1: P('klykk-brass', 1), brass4: P('klykk-brass', 4), brass3: P('klykk-brass', 3),
    gm1: P('helix-gunmetal', 1), gm3: P('helix-gunmetal', 3), gm4: P('helix-gunmetal', 4),
    v1: P('magic-violet', 1), v2: P('magic-violet', 2), v3: P('magic-violet', 3), v4: P('magic-violet', 4), v5: P('magic-violet', 5),
    va4: P('vela-alloy', 4), va3: P('vela-alloy', 3), va2: P('vela-alloy', 2),
    cor0: P('pelagi-coral', 0), cor1: P('pelagi-coral', 1), cor2: P('pelagi-coral', 2), cor3: P('pelagi-coral', 3), cor4: P('pelagi-coral', 4),
    sl4: P('varkuun-slate', 4), sl3: P('varkuun-slate', 3), sl2: P('varkuun-slate', 2),
    seam0: P('meridian-seam', 0), seam1: P('meridian-seam', 1), seam2: P('meridian-seam', 2), mp4: P('meridian-pale', 4),
    prism: [P('magic-prism', 0), P('magic-prism', 1), P('magic-prism', 2)],
    exh3: P('exhaust', 3),
  };

  const RIGS = {
    kestrel: {
      name: 'Kestrel', maker: 'Union Works', character: 'Clunky and sturdy: heavy parts that clunk and wobble once, then sit.',
      touches: [
        'A red "remove before flight" tag still tied to the port arm: streams aft, swings wide on turns, slaps forward on a brake.',
        'Belt dust shaken off the outrigger plates when the engines kick in or a shot lands.',
        'Two crew windows: now and then someone walks past one; on a hit both go dark and come back one at a time.',
        'Cockpit lamp stutters after a hit. Tool forks chatter while drilling.',
        'Damaged: a cut cable hangs out of the port arm gap and sparks; smoke from the scorch.',
      ],
      setup(sh) {
        sh.chain({ id: 'tag', at: [0, 29], n: 10, seg: 1.6, drag: 0.05, aft: 30, stiff: 0.2, flutter: 18, style: 'tag', front: true, spread: -0.4 });
        sh.chain({ id: 'cable', at: [8, 31], n: 7, seg: 1.5, drag: 0.1, aft: 26, stiff: 0.05, style: 'cable', when: 'damaged' });
        sh.keep([8, 9, 31, 42]);
        sh.lift('forkL', [12, 0, 17, 8], { backing: null });
        sh.lift('forkR', [22, 0, 27, 8], { backing: null });
        sh.lightGroup('win', (tone, x, y) => tone.startsWith('coolant-teal') && y === 21, (x) => x);
        sh.lamp = { x: 0, y: -9 };
      },
      step(sh) {
        const m = S.mining && !S.reduced && sh.hasMining;
        const chatter = m ? Math.floor(S.t / 70) % 2 : 0;
        sh.part('forkL').set(0, chatter);
        sh.part('forkR').set(0, m ? 1 - chatter : 0);
        if (S.damaged && !S.reduced && S.step % 24 === 0) spawn(K.SMOKE, -9 + (S.step % 3), 4, -6, 18, 900, S.step);
        const cab = sh.chains[1];
        if (S.damaged && !S.reduced && cab.ready && hash(S.step >> 3, 7, 1) % 9 === 0 && S.step % 8 === 0) {
          toLocal(cab.p[(cab.n - 1) * 2], cab.p[(cab.n - 1) * 2 + 1]);
          burst(K.SPARK, LX, LY, 3, 40, 260, S.step);
        }
      },
      light(g, x) {
        const since = S.t - S.lastHit;
        if (since < 700) return since < 250 + (x < 20 ? 0 : 160) ? C.teal0 : 0;
        if (S.damaged && x > 20 && hash(S.step >> 2, 3, 3) % 5 === 0) return C.teal0;
        const slot = Math.floor(S.t / 1600);
        if (!S.reduced && hash(slot, x, 11) % 6 === 0 && S.t % 1600 < 420) return C.teal1;
        return 0;
      },
      lampOverride() { const since = S.t - S.lastHit; if (since < 520) return [0, 1, 0, 0, 1, 0, 1, 1][Math.floor(since / 65)] === 1; return null; },
      on: {
        thrustStart(sh) { for (let k = 0; k < 6; k++) { const p = randomHullPixel(sh, S.step * 7 + k, k % 2 ? [33, 18, 38, 38] : [1, 18, 6, 38]); spawn(K.DUST, p[0], p[1], (k % 2 ? 1 : -1) * (6 + k * 2), 18 + k * 3, 700 + k * 40, k); } },
        hit(sh, a) { const p = hullEdge(sh, a); burst(K.DUST, p[0], p[1], 6, 26, 700, S.step); },
      },
    },

    burro: {
      name: 'Burro', maker: 'Union Works', character: 'A pack mule: the cargo is the character. Crates jostle, settle and pile up.',
      touches: [
        'Twelve crate cages: crates slide a pixel in their cages when the hull lurches, front row first, the back row a beat later.',
        'Mining fills the cages one crate at a time, each dropping in with a small bounce; docking unloads them one by one.',
        'Full hold: the cargo nets bulge a pixel out of the flanks.',
        'A tow chain with a hook swings between the engines and settles; on a brake it swings under the hull.',
        'Belt dust shaken off the cages on thrust.',
      ],
      setup(sh) {
        sh.cells = [];
        const cols = [6, 12, 24, 30];
        const rows = [15, 21, 27];
        // Fill order: front row first, outside in.
        for (const ry of rows) for (const cx of cols) {
          const id = 'c' + sh.cells.length;
          sh.lift(id, [cx, ry, cx + 3, ry + 3], { backing: C.st0, clip: true });
          sh.cells.push({ id, row: rows.indexOf(ry), x: cx, y: ry, sp: spring(15 - rows.indexOf(ry) * 3, 0.32, 1.1, 1), drop: 0 });
        }
        sh.lift('netL', [4, 19, 5, 26], { backing: null });
        sh.lift('netR', [34, 19, 35, 26], { backing: null });
        sh.chain({ id: 'tow', at: [20, 42], n: 9, seg: 2, drag: 0.05, aft: 30, stiff: 0, wave: { amp: 4, k: 0.5, w: 1.3 }, style: 'tow' });
        sh.lamp = { x: 0, y: -11 };
        sh.hasCargo = true;
      },
      step(sh) {
        for (let k = 0; k < sh.cells.length; k++) {
          const c = sh.cells[k];
          const part = sh.part(c.id);
          const full = k < S.cargo;
          if (S.reduced) { stillSpring(c.sp); part.set(0, 0); part.empty = !full; continue; }
          felt(c.x - 18, c.y - 22);
          stepSpring(c.sp, FX, FY);
          let dy = sy(c.sp);
          if (c.drop > 0) { c.drop -= STEP_MS; dy = c.drop > 120 ? -1 : c.drop > 60 ? 0 : c.drop > 30 ? 1 : 0; }
          part.set(sx(c.sp), dy);
          part.empty = !full;
        }
        const bulge = S.cargo >= 12 ? 1 : 0;
        sh.part('netL').set(-bulge, 0);
        sh.part('netR').set(bulge, 0);
        if (!S.reduced && S.mining && S.cargo < 12 && S.step % 40 === 0) { S.cargo++; sh.cells[S.cargo - 1].drop = 180; }
        if (S.dock > 0.5 && S.cargo > 0 && S.step % 24 === 0) S.cargo--;
      },
      on: {
        thrustStart(sh) { for (let k = 0; k < 6; k++) { const p = randomHullPixel(sh, S.step * 5 + k, [5, 14, 34, 31]); spawn(K.DUST, p[0], p[1], (p[0] < 0 ? -1 : 1) * (8 + k), 16 + k * 3, 650, k); } },
        hit(sh, a) { for (const c of sh.cells) { c.sp.vx += Math.cos(a) * -40; c.sp.vy += Math.sin(a) * -40; } },
      },
    },

    needle: {
      name: 'Needle', maker: 'Vela Dynamics', character: 'Light and graceful: long soft springs that overshoot once and glide home.',
      touches: [
        'A fine sensor whip on the nose: it lags into turns, overshoots once and settles slowly.',
        'Wingtip vapour: in a turn, thin trails peel off the nacelle tips and hang where the ship was.',
        'A light runs down the teal trim from nose to tail while the engines burn.',
        'On a hit the trim flashes white, goes dark, then comes back.',
        'Damaged: the whip droops a pixel and the port nacelle spits sparks.',
      ],
      setup(sh) {
        sh.whipPart = { base: [-1, -23], dir: [0, -1], len: 5, sp: spring(7, 0.2, 2.4, 2), shaft: C.va3, tipCol: () => (S.reduced || S.t % 2000 < 1000 ? C.teal4 : C.teal1) };
        sh.lightGroup('trim', (tone, x) => tone.startsWith('coolant-teal') && x >= 9 && x <= 22, (x, y) => y);
        sh.lamp = { x: 0, y: -7 };
      },
      step(sh) {
        const w = sh.whipPart;
        if (S.reduced) { stillSpring(w.sp); return; }
        felt(0, -28);
        w.sp.rx = S.damaged ? 1 : 0;
        stepSpring(w.sp, FX, FY * 0.3);
        const turning = Math.abs(S.om) > 0.5 && S.speed > 12;
        if (turning || (S.t - S.boostAt < 250 && S.speed > 5)) {
          const outer = S.om > 0 ? -1 : 1;
          if (outer < 0 || S.step % 2) spawn(K.VAPOR, -16, 4, 0, 0, outer < 0 ? 520 : 260, S.step);
          if (outer > 0 || S.step % 2) spawn(K.VAPOR, 15, 4, 0, 0, outer > 0 ? 520 : 260, S.step + 1);
        }
        if (S.damaged && S.step % 20 === 0 && hash(S.step, 4, 4) % 3 === 0) burst(K.SPARK, -14, 8, 2, 30, 240, S.step);
      },
      light(g, y) {
        const since = S.t - S.lastHit;
        if (since < 90) return C.va4;
        if (since < 260) return C.teal0;
        if (S.reduced || S.throttle < 0.5) return 0;
        const head = (S.t % 700) / 700 * 42 - 4;
        return Math.abs(y - head) < 1.5 ? C.teal4 : 0;
      },
      on: { hit(sh, a) { sh.whipPart.sp.vx += Math.cos(a) * -30; }, fire(sh) { sh.whipPart.sp.vy += 20; } },
    },

    tern: {
      name: 'Tern', maker: 'Helix Forge', character: 'Rigid and precise: nothing flexes. Parts step a pixel at a time, on a clock, and never overshoot.',
      touches: [
        'Status strips run a chase from nose to stern while the engines burn; at rest a scanner bar sweeps the stern strip.',
        'Vectored nozzles step a pixel to the side in a turn, one clean step.',
        'Each shot: the barrel prong snaps back a pixel, left then right; heat fins click out of the flanks and vent.',
        'On a hit the light slit blanks and reboots: blink, blink, on; the strips come back in order.',
        'Damaged: one strip flickers red and the scanner stutters.',
      ],
      setup(sh) {
        const rows = [6, 10, 23, 32, 41, 44, 47];
        sh.lightGroup('strip', (tone, x, y) => tone.startsWith('klykk-brass') && rows.includes(y), (x, y) => rows.indexOf(y) * 100 + x);
        sh.lightGroup('slit', (tone, x, y) => tone.startsWith('magic-violet') && y === 15, (x) => x);
        sh.lift('bellL', [9, 53, 17, 57], { backing: null });
        sh.lift('bellR', [26, 53, 34, 57], { backing: null });
        sh.lift('prongL', [7, 0, 12, 5], { backing: null, clip: true });
        sh.lift('prongR', [31, 0, 36, 5], { backing: null, clip: true });
        sh.gimbal = () => sh.gim;
        sh.gim = 0;
        sh.lamp = { x: 0, y: -14 };
      },
      step(sh) {
        sh.gim = S.reduced ? 0 : S.om > 0.35 ? -1 : S.om < -0.35 ? 1 : 0;
        sh.part('bellL').set(sh.gim, 0);
        sh.part('bellR').set(sh.gim, 0);
        const since = S.t - S.lastFire;
        const recoil = !S.reduced && since < 90;
        sh.part('prongL').set(0, recoil && S.fireN % 2 === 1 ? 1 : 0);
        sh.part('prongR').set(0, recoil && S.fireN % 2 === 0 ? 1 : 0);
        if (!S.reduced && since < 360 && since > 40 && S.step % 6 === 0) { spawn(K.HEAT, -22, 9, -18, 6, 380, S.step); spawn(K.HEAT, 21, 9, 18, 6, 380, S.step + 3); }
        if (S.damaged && !S.reduced && S.step % 30 === 0 && hash(S.step, 2, 9) % 2) burst(K.SPARK, 18, 4, 2, 26, 220, S.step);
      },
      light(g, param) {
        const since = S.t - S.lastHit;
        if (g === 1) {
          if (since < 80 || (since > 140 && since < 220)) return C.gm1;
          return 0;
        }
        const row = Math.floor(param / 100);
        const x = param % 100;
        if (since < 120) return C.gm1;
        if (since < 120 + 7 * 45) return row > (since - 120) / 45 ? C.gm1 : 0;
        if (S.damaged && row === 3 && hash(S.step >> 2, 5, 1) % 3 === 0) return C.red3;
        if (S.reduced) return 0;
        if (S.throttle > 0.5) return Math.floor(S.t / 55) % 10 === row ? C.brass4 : 0;
        if (row === 6) {
          const tick = S.damaged && hash(S.step >> 3, 1, 1) % 4 === 0 ? 0 : Math.floor(S.t / 45);
          const pos = 9 + Math.abs(((tick % 50) + 50) % 50 - 25);
          return Math.abs(x - pos) <= 1 ? C.brass4 : 0;
        }
        return 0;
      },
      front() {
        if (S.reduced || S.t - S.lastFire > 340) return;
        // Heat fins: one pixel out of each flank, then back in.
        for (let y = 7; y <= 9; y++) { lput(-22, y, C.gm3); lput(21, y, C.gm3); }
        lput(-22, 8, C.exh3);
        lput(21, 8, C.exh3);
      },
      on: {},
    },

    manta: {
      name: 'Manta', maker: 'Pelagi Tide Works', character: 'Alive and liquid: everything trails, curls and pulses like a swimmer.',
      touches: [
        'Four arm-fins trail from under the mantle, waving on their own; at each burn they pull together and flare out, like a squid jetting.',
        'The tail runs on into a thin whip that follows the turns late.',
        'Chromatophore spots: a slow colour wave runs nose to tail; faster under thrust; on a hit they flash red and fade back.',
        'Docking: the arms curl up under the mantle and the spots turn a calm teal.',
        'Damaged: spots dim and flicker, one arm hangs limp.',
      ],
      setup(sh) {
        const arm = (at, ph, spread) => sh.chain({ id: 'arm' + ph, at, n: 11, seg: 1.7, drag: 0.07, aft: 40, stiff: 0.45, wave: { amp: 8, k: 0.7, w: 3.1 }, phase: ph, spread, style: 'tendril', curl: 1, dockShrink: 0.5 });
        arm([17, 40], 0, -0.25);
        arm([21, 42], 1.4, -0.1);
        arm([42, 40], 2.9, 0.25);
        arm([38, 42], 4.1, 0.1);
        sh.chain({ id: 'tail', at: [29, 63], n: 8, seg: 1.5, drag: 0.06, aft: 30, stiff: 0.3, wave: { amp: 10, k: 0.6, w: 2.4 }, style: 'tail', follow: () => { const o = poseShift(sh, -1, 30); FOL[0] = o[0]; FOL[1] = o[1]; return FOL; } });
        sh.lightGroup('spots', (tone, x, y) => tone.startsWith('magic-violet') && !(x >= 26 && x <= 33 && y >= 29 && y <= 36), (x, y) => y + Math.abs(x - 30) * 0.3);
        sh.lamp = { x: -5, y: -16 };
        sh.jet = 0;
      },
      step(sh) {
        if (sh.jet > 0) sh.jet -= STEP_MS;
        const j = sh.jet > 0 ? (sh.jet > 170 ? 0.78 : 1.1) : 1;
        for (let k = 0; k < 4; k++) {
          const ch = sh.chains[k];
          const limp = S.damaged && k === 2;
          ch.segNow = ch.seg * j * (1 - (ch.def.dockShrink || 0) * S.dock);
          ch.def.drag = limp ? 0.12 : 0.07;
        }
      },
      wave() { return S.damaged ? 0.4 : 1 + S.dock * 1.2; },
      light(g, y) {
        const since = S.t - S.lastHit;
        if (since < 120) return C.red3;
        if (since < 260) return C.cor4;
        if (since < 420) return C.cor3;
        if (S.dock > 0.5) return C.teal3;
        if (S.damaged) return hash(S.step >> 2, y | 0, 2) % 4 === 0 ? C.v1 : C.v2;
        if (S.reduced) return 0;
        if (S.mining) return S.t % 500 < 120 ? C.v5 : 0;
        const spd = S.throttle > 0.5 ? 70 : 24;
        const head = ((S.t / 1000) * spd) % 70 - 6;
        const d = y - head;
        return d > -2 && d < 2 ? C.v5 : d > -5 && d <= -2 ? C.v4 : 0;
      },
      on: { thrustStart(sh) { sh.jet = 300; } },
    },

    jackal: {
      name: 'Jackal', maker: 'Ragline (Red Wake)', character: 'Ragged: stolen parts that rattle, twang and never quite settle.',
      touches: [
        'A whip antenna that twangs on every shot and turn, flying a torn red rag that streams and snaps.',
        'A taped fuel hose trails from under the hull and swings late into turns.',
        'The stolen ochre panel rattles in its welds now and then; constantly when damaged.',
        'The engines cough a soot puff when they light; the claw chews while it mines.',
        'Damaged: the antenna stays bent, the hose end sparks.',
      ],
      setup(sh) {
        sh.antenna = spring(15, 0.1, 1.8, 2);
        sh.bend('ant', [33, 1, 37, 9], 10, 9);
        sh.chain({ id: 'rag', at: [35, 2], n: 9, seg: 1.4, drag: 0.08, aft: 34, stiff: 0.1, flutter: 22, style: 'rag', front: true, follow: () => { FOL[0] = sh.part('ant').amt; FOL[1] = 0; return FOL; } });
        sh.chain({ id: 'hose', at: [17, 40], n: 9, seg: 1.6, drag: 0.06, aft: 28, stiff: 0.05, style: 'hose' });
        sh.keep([16, 0, 33, 16]);
        sh.keep([17, 8, 35, 34]);
        sh.lift('clawL', [0, 0, 5, 8], { backing: null });
        sh.lift('clawR', [11, 0, 16, 8], { backing: null });
        sh.lift('plate', [18, 31, 25, 34], { backing: C.rust1 });
        sh.lamp = { x: -3, y: -16 };
        sh.rattle = -9999;
        sh.nextRattle = 2600;
      },
      step(sh) {
        const ant = sh.antenna;
        if (S.reduced) { stillSpring(ant); sh.part('ant').amt = S.damaged ? 1 : 0; sh.part('ant').moved = S.damaged; } else {
          felt(9, -24);
          ant.rx = S.damaged ? 1.2 : 0;
          stepSpring(ant, FX, 0);
          const p = sh.part('ant');
          p.amt = clamp(rnd(ant.x), -2, 2);
          p.moved = p.amt !== 0;
        }
        const chew = S.mining && !S.reduced ? Math.floor(S.t / 120) % 2 : 0;
        sh.part('clawL').set(chew, 0);
        sh.part('clawR').set(-chew, 0);
        if (!S.reduced && S.t > sh.nextRattle) { sh.rattle = S.t; sh.nextRattle = S.t + (S.damaged ? 500 + hash(S.step, 1, 1) % 700 : 2400 + hash(S.step, 1, 1) % 2200); }
        const r = S.t - sh.rattle;
        sh.part('plate').set(0, !S.reduced && r < 160 ? [1, 0, 1, 0][Math.floor(r / 40)] : 0);
        const hose = sh.chains[1];
        if (S.damaged && !S.reduced && hose.ready && S.step % 16 === 0 && hash(S.step, 6, 2) % 2) { toLocal(hose.p[(hose.n - 1) * 2], hose.p[(hose.n - 1) * 2 + 1]); burst(K.SPARK, LX, LY, 2, 34, 240, S.step); }
        if (S.damaged && !S.reduced && S.step % 30 === 0) spawn(K.SMOKE, 6, 6, 4, 16, 900, S.step);
      },
      on: {
        thrustStart() { for (const n of [[-14, 21], [16, 25]]) for (let k = 0; k < 3; k++) spawn(K.SOOT, n[0] + (k - 1), n[1] + 2, (k - 1) * 6, 22 + k * 6, 700, k); spawn(K.SPARK, -14, 23, -6, 30, 200, 3); },
        fire(sh) { sh.antenna.vx += 26; sh.rattle = S.t; },
        hit(sh, a) { sh.antenna.vx += Math.cos(a) * -40; sh.rattle = S.t; },
      },
    },

    meridian: {
      name: 'Meridian One', maker: 'Meridian Legacy', character: 'Ancient and weightless: slabs held by nothing, moving like a slow breath, never touching.',
      touches: [
        'Twenty-eight slabs, each on its own soft spring: a breath goes round the rings, one slab easing out a pixel at a time.',
        'Thrust and turns ripple outward from the core: the inner slabs answer first, the outer pillars a beat later.',
        'The blue seams light with the breath, and run bow to stern while the seam engine burns.',
        'A hit scatters the slabs on that side a pixel; they find their places again one by one. They never touch.',
        'Docking: every slab draws in a pixel. Damaged: the port pillar drifts loose and its seam flickers.',
      ],
      setup(sh) {
        sh.usePieces();
        sh.lightGroup('seam', (tone) => tone.startsWith('meridian-seam'), (x, y) => sh.pieceAt(x, y) * 1000 + y);
        sh.lamp = { x: 0, y: 0 };
      },
      step(sh) {
        const br = S.t / 5200 * TAU;
        for (const pc of sh.pieces) {
          if (S.reduced) { stillSpring(pc.sp); pc.want[0] = 0; pc.want[1] = 0; continue; }
          felt(pc.cx, pc.cy);
          const outer = pc.dist > 30 ? 1 : 0;
          const breath = outer * Math.max(0, Math.sin(br - pc.ang)) * 1.0;
          const loose = S.damaged && pc.loose ? 1 : 0;
          const wob = loose ? Math.sin(S.t / 700) * 1.6 : 0;
          const r = breath * 0.75 - S.dock * 1.0 + loose * 0.8;
          pc.sp.rx = pc.ux * r + wob;
          pc.sp.ry = pc.uy * r;
          stepSpring(pc.sp, FX, FY);
          pc.want[0] = clamp(rnd(pc.sp.x), -pc.max, pc.max);
          pc.want[1] = clamp(rnd(pc.sp.y), -pc.max, pc.max);
        }
        sh.placePieces();
      },
      light(g, param) {
        const id = Math.floor(param / 1000);
        const y = param % 1000;
        const pc = sh_meridian_piece(id);
        const since = S.t - S.lastHit;
        if (since < 100) return C.mp4;
        if (since < 260) return C.seam0;
        if (S.damaged && pc && pc.loose && hash(S.step >> 2, id, 3) % 3 === 0) return C.seam0;
        if (S.reduced || !pc) return 0;
        if (S.throttle > 0.5) { const head = (S.t % 900) / 900 * 190 - 10; return Math.abs(y - head) < 6 ? C.seam2 : 0; }
        const b = Math.sin(S.t / 5200 * TAU - pc.ang);
        return pc.dist > 30 && b > 0.8 ? C.seam2 : 0;
      },
      on: {
        hit(sh, a) {
          const hx = Math.cos(a) * 60;
          const hy = Math.sin(a) * 60;
          for (const pc of sh.pieces) { const d = Math.hypot(pc.cx - hx, pc.cy - hy); const k = Math.max(0, 1 - d / 90); pc.sp.vx -= Math.cos(a) * 70 * k; pc.sp.vy -= Math.sin(a) * 70 * k; }
        },
        fire(sh) { for (const pc of sh.pieces) if (pc.cy < -30) pc.sp.vy += 10; },
      },
    },

    taproot: {
      name: 'Taproot', maker: 'The Chantry (concept)', character: 'Wood and roots: a living stump taken over by iron. Everything trails, sways and sheds like a tree in wind.',
      touches: [
        'Four roots trail from the bolted engine, writhing slowly on their own; they swing wide in turns and lash forward round the trunk on a brake.',
        'Sap pulses run down the roots to their tips now and then, faster while it mines.',
        'A prayer cloth tied to the right branch streams and flutters; the branch tips sway a pixel behind every turn.',
        'Leaves come loose from the crown when it lurches or takes a hit, and tumble away.',
        'Docking: the roots curl up under the trunk. Damaged: one root goes limp and dark.',
      ],
      setup(sh) {
        const root = (at, ph, spread) => sh.chain({ id: 'root' + ph, at, n: 13, seg: 1.8, drag: 0.06, aft: 28, stiff: 0.35, wave: { amp: 15, k: 0.55, w: 2.1 }, phase: ph, spread, style: 'root', curl: 1.2, dockShrink: 0.55 });
        root([33, 72], 0, -0.7);
        root([35, 77], 1.9, -0.25);
        root([45, 77], 3.3, 0.25);
        root([47, 72], 4.6, 0.7);
        sh.chain({ id: 'cloth', at: [53, 13], n: 10, seg: 1.6, drag: 0.06, aft: 26, stiff: 0.05, flutter: 26, wave: { amp: 5, k: 0.9, w: 2.6 }, phase: 1, style: 'ribbon', front: true, spread: 1.4 });
        sh.keep([33, 28, 47, 36]);
        sh.keep([24, 29, 52, 78]);
        sh.hornL = spring(6, 0.22, 1.3, 1);
        sh.hornR = spring(6.5, 0.22, 1.3, 1);
        sh.bend('hornL', [24, 3, 37, 19], 19, 16);
        sh.bend('hornR', [46, 9, 55, 20], 20, 11);
        sh.lamp = null;
        sh.sap = [0, 700, 1400, 2100];
        sh.nextLeaf = 1800;
      },
      step(sh) {
        if (S.reduced) { stillSpring(sh.hornL); stillSpring(sh.hornR); sh.part('hornL').moved = false; sh.part('hornR').moved = false; sh.part('hornL').amt = 0; sh.part('hornR').amt = 0; } else {
          felt(-8, -34); stepSpring(sh.hornL, FX, 0);
          felt(10, -30); stepSpring(sh.hornR, FX, 0);
          const l = sh.part('hornL'); l.amt = sx(sh.hornL); l.moved = l.amt !== 0;
          const r = sh.part('hornR'); r.amt = sx(sh.hornR); r.moved = r.amt !== 0;
        }
        for (let k = 0; k < 4; k++) {
          const ch = sh.chains[k];
          const limp = S.damaged && k === 3;
          ch.segNow = ch.seg * (1 - ch.def.dockShrink * S.dock);
          ch.def.drag = limp ? 0.14 : 0.06;
          ch.limp = limp;
        }
        if (!S.reduced && S.t > sh.nextLeaf) {
          sh.nextLeaf = S.t + 2600 + (hash(S.step, 8, 8) % 2600);
          spawn(K.LEAF, -6 + (hash(S.step, 1, 2) % 18), -36, (hash(S.step, 3, 3) % 20) - 10, 14, 1700, S.step);
        }
      },
      wave() { return S.damaged ? 0.7 : 1 + S.dock * 1.5 + (S.mining ? 0.6 : 0); },
      light() { return 0; },
      on: {
        thrustStart() { for (let k = 0; k < 2; k++) spawn(K.LEAF, -10 + k * 18, -34 + k * 4, (k ? 12 : -12), 20, 1600, k + S.step); },
        hit(sh, a) { sh.hornL.vx += Math.cos(a) * -30; sh.hornR.vx += Math.cos(a) * -30; for (let k = 0; k < 3; k++) spawn(K.LEAF, -8 + k * 8, -32, -Math.cos(a) * 20 + (k - 1) * 8, 10, 1500, k + S.step); },
        fire(sh) { sh.hornL.vx -= 12; sh.hornR.vx += 12; },
      },
    },
  };
  const FOL = [0, 0];
  let current = null;
  function sh_meridian_piece(id) { return current && current.pieces ? current.pieces[id - 1] : null; }

  // ---------- building a ship from its data and rig ----------
  async function buildShip(id) {
    const rig = RIGS[id];
    const data = D[id];
    const concept = !data.frames;
    const sh = {
      id, rig, data, concept, seed: hash(id.length, id.charCodeAt(0), id.charCodeAt(1)),
      pivot: concept ? [40, 44] : data.pivot, size: concept ? [data.W, data.H] : data.size,
      parts: [null], partById: {}, lights: [], chains: [], frames: {}, cur: null, gim: 0,
      mem: { thrust: 0, brake: 0, dock: 0, hitAge: null, looseClock: 0, looseAge: null, rattles: 0 },
    };
    const toL = (p) => [p[0] - sh.pivot[0], p[1] - sh.pivot[1]];
    sh.chain = (def) => { def.at = toL(def.at); sh.chains.push(makeChain(def)); };
    sh.lift = (pid, rect, o) => {
      const pt = { id: pid, kind: 'lift', rect, backing: o.backing || null, clip: !!o.clip, dx: 0, dy: 0, moved: false, empty: false,
        set(dx, dy) { this.dx = dx; this.dy = dy; this.moved = dx !== 0 || dy !== 0; } };
      sh.partById[pid] = sh.parts.length;
      sh.parts.push(pt);
    };
    sh.bend = (pid, rect, base, span) => {
      const pt = { id: pid, kind: 'bend', rect, base, span, amt: 0, dx: 0, dy: 0, moved: false, clip: false, backing: null };
      sh.partById[pid] = sh.parts.length;
      sh.parts.push(pt);
    };
    sh.part = (pid) => sh.parts[sh.partById[pid]];
    sh.keep = (r) => { (sh.keepOut = sh.keepOut || []).push([r[0] - sh.pivot[0] - 0.5, r[1] - sh.pivot[1] - 0.5, r[2] - sh.pivot[0] + 0.5, r[3] - sh.pivot[1] + 0.5]); };
    sh.lightGroup = (name, match, param) => sh.lights.push({ name, match, param });
    sh.pieceAt = () => 0;
    sh.usePieces = () => { sh.wantPieces = true; };
    rig.setup(sh);
    sh.light = (g, param, orig) => (rig.light ? rig.light(g, param, orig) : 0);
    sh.hasMining = !concept && Object.keys(data.anchors).some((k) => k.startsWith('mining') || k === 'beam' || k === 'claw');
    if (concept) sh.hasMining = true;

    // Images.
    const names = concept ? ['rest'] : Object.keys(data.frames);
    const imgs = {};
    if (concept) {
      for (const l of data.layers) { l.img = await loadImage(l.src); l.gimg = l.glow ? await loadImage(l.glow) : null; }
      sh.layers = data.layers.map((l) => ({ id: l.id, bob: l.bob, pix: l.img ? pixelsOf(l.img) : null, glow: l.gimg ? pixelsOf(l.gimg) : null }));
      // The body layer is the hull; floating layers are drawn over it.
      const body = data.layers.find((l) => l.id === 'body');
      imgs.rest = body.img;
    } else {
      for (const n of names) imgs[n] = await loadImage(data.frames[n].src);
    }
    if (sh.wantPieces) setupPieces(sh, pixelsOf(imgs.rest));
    for (const n of names) if (imgs[n]) sh.frames[n] = buildFrame(sh, n, imgs[n]);
    sh.cur = sh.frames.rest;
    sh.engine = concept ? { shape: 'cone', width: 7, length: 9, idleGlow: 2, nozzles: [] } : data.engine;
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

  // Meridian One: every separate slab of the sprite (4-connected) becomes its own piece on its own spring.
  function setupPieces(sh, pix) {
    const w = pix.w;
    const h = pix.h;
    const id = new Uint8Array(w * h);
    const pieces = [];
    const stack = [];
    for (let i = 0; i < w * h; i++) {
      if (!pix.px[i] || id[i]) continue;
      const n = pieces.length + 1;
      id[i] = n;
      stack.length = 0;
      stack.push(i);
      const cells = [];
      while (stack.length) {
        const j = stack.pop();
        cells.push(j);
        const x = j % w;
        const y = (j / w) | 0;
        const nb = [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1];
        for (const k of nb) if (k >= 0 && pix.px[k] && !id[k]) { id[k] = n; stack.push(k); }
      }
      let cx = 0;
      let cy = 0;
      for (const j of cells) { cx += j % w; cy += (j / w) | 0; }
      cx = cx / cells.length - sh.pivot[0];
      cy = cy / cells.length - sh.pivot[1];
      const dist = Math.hypot(cx, cy);
      const ux = dist ? cx / dist : 0;
      const uy = dist ? cy / dist : 0;
      const outerness = Math.min(1, dist / 80);
      pieces.push({ n, cells: Int32Array.from(cells), cx, cy, dist, ux, uy, ang: Math.atan2(cx, -cy), max: dist > 30 ? 2 : 1,
        sp: spring(10 - outerness * 5, 0.28, 0.6 + outerness * 0.9, 2), want: [0, 0], off: [0, 0], loose: false });
    }
    // The loose one when damaged: the far port pillar.
    let best = null;
    for (const pc of pieces) if (pc.cells.length > 60 && (!best || pc.cx < best.cx || (pc.cx === best.cx && pc.cy > best.cy))) best = pc;
    if (best) best.loose = true;
    sh.pieceId = id;
    sh.pieceW = w;
    sh.pieces = pieces;
    sh.pieceAt = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? id[y * w + x] : 0);
    for (const pc of pieces) {
      const pid = sh.parts.length;
      sh.parts.push({ id: 'p' + pc.n, kind: 'piece', piece: pc.n, rect: [0, 0, 0, 0], dx: 0, dy: 0, moved: false, clip: false, backing: null });
      pc.part = pid;
    }
    const PAD = 4;
    const gw = w + PAD * 2;
    const gh = h + PAD * 2;
    const occ = new Int16Array(gw * gh);
    const order = pieces.slice().sort((a, b) => a.dist - b.dist);
    // Place each slab where it wants to be unless it would touch another (rest places of unplaced slabs count).
    sh.placePieces = () => {
      occ.fill(0);
      for (const pc of pieces) for (const j of pc.cells) occ[((j / w) | 0) * gw + (j % w) + PAD * gw + PAD] = pc.n;
      for (const pc of order) {
        for (const j of pc.cells) occ[((j / w) | 0) * gw + (j % w) + PAD * gw + PAD] = 0;
        const cand = [pc.want[0], pc.want[1], pc.want[0], 0, 0, pc.want[1], 0, 0];
        let ox = 0;
        let oy = 0;
        for (let c = 0; c < 8; c += 2) {
          const dx = cand[c];
          const dy = cand[c + 1];
          let ok = true;
          for (let m = 0; m < pc.cells.length && ok; m++) {
            const j = pc.cells[m];
            const gx = (j % w) + dx + PAD;
            const gy = ((j / w) | 0) + dy + PAD;
            if (gx < 1 || gy < 1 || gx >= gw - 1 || gy >= gh - 1) { ok = false; break; }
            const g = gy * gw + gx;
            const a = occ[g] | occ[g - 1] | occ[g + 1] | occ[g - gw] | occ[g + gw];
            if (a) ok = false;
          }
          if (ok) { ox = dx; oy = dy; break; }
        }
        pc.off[0] = ox;
        pc.off[1] = oy;
        for (const j of pc.cells) occ[(((j / w) | 0) + oy) * gw + (j % w) + ox + PAD * gw + PAD] = pc.n;
        const part = sh.parts[pc.part];
        part.dx = ox; part.dy = oy; part.moved = ox !== 0 || oy !== 0;
      }
    };
  }

  // ---------- chains drawn in their styles ----------
  function drawChain(sh, ch) {
    const d = ch.def;
    chainLocal(ch);
    const n = ch.n;
    const style = d.style;
    if (style === 'tow') {
      walkChain(ch, (x, y, i) => put(x, y, i % 2 ? C.st1 : C.st3));
      const ex = CPX[n - 1];
      const ey = CPY[n - 1];
      const dx = Math.sign(CPX[n - 1] - CPX[n - 2]);
      const dy = Math.sign(CPY[n - 1] - CPY[n - 2]) || 1;
      put(ex + dx, ey + dy, C.st3); put(ex + dx, ey + dy * 2, C.st3); put(ex + dx * 2 - dy, ey + dy * 2, C.och3); put(ex - dy, ey + dy + dx, C.st2);
      return;
    }
    if (style === 'tag') {
      walkChain(ch, (x, y, i, v) => { if (i < n - 3) put(x, y, C.red2); else { put(x, y, C.red2); put(x + (v ? 1 : 0), y + (v ? 0 : 1), i === n - 2 ? C.st4 : C.red1); } });
      return;
    }
    if (style === 'cable') {
      walkChain(ch, (x, y) => put(x, y, C.st1));
      if (!S.reduced && hash(S.step >> 1, 5, 5) % 4 === 0) put(CPX[n - 1], CPY[n - 1], C.exh3);
      return;
    }
    if (style === 'hose') {
      walkChain(ch, (x, y, i) => put(x, y, i % 3 === 1 ? C.rust3 : C.st2));
      put(CPX[n - 1], CPY[n - 1], C.st3);
      return;
    }
    if (style === 'rag') {
      walkChain(ch, (x, y, i, v) => {
        put(x, y, i % 2 ? C.red2 : C.red3);
        if (i < n - 2 && hash(i, x, 7) % 4) put(x + (v ? 1 : 0), y + (v ? 0 : 1), C.red1);
        if (i < n - 3 && i > 0 && hash(i, y, 9) % 3 === 0) put(x + (v ? 2 : 0), y + (v ? 0 : 2), C.red1);
      });
      return;
    }
    if (style === 'ribbon') {
      walkChain(ch, (x, y, i, v) => {
        const stitch = i % 4 === 2;
        put(x, y, stitch ? C.v3 : C.sl4);
        if (i < n - 3) put(x + (v ? 1 : 0), y + (v ? 0 : 1), C.sl3);
      });
      return;
    }
    if (style === 'tail') {
      walkChain(ch, (x, y, i) => put(x, y, i < 3 ? C.cor1 : C.cor0));
      return;
    }
    if (style === 'tendril') {
      walkChain(ch, (x, y, i, v) => {
        let c = i < 3 ? C.cor2 : C.cor1;
        if (i % 3 === 2) c = C.cor4;
        if (i === n - 2) c = C.cor3;
        put(x, y, c);
        if (i < 2) put(x + (v ? 1 : 0), y + (v ? 0 : 1), C.cor0);
      });
      return;
    }
    if (style === 'root') {
      const sapAt = ch.limp || S.reduced ? -1 : sapHead(sh, ch);
      walkChain(ch, (x, y, i, v) => {
        let c = ch.limp ? C.rust0 : i % 3 === 2 ? C.rust0 : C.och0;
        if (i === n - 2) c = ch.limp ? C.rust0 : C.brass1;
        if (sapAt >= 0 && Math.abs(i - sapAt) < 0.6) c = C.v4;
        else if (sapAt >= 0 && i === Math.floor(sapAt) - 1) c = C.v2;
        if (i < 4) { put(x, y, ch.limp ? C.rust0 : C.och1); put(x + (v ? 1 : 0), y + (v ? 0 : 1), c === C.v4 ? c : C.rust0); } else put(x, y, c);
      });
    }
  }
  function sapHead(sh, ch) {
    const k = sh.chains.indexOf(ch);
    const period = S.mining ? 1200 : 3000;
    const t = (S.t + k * 730) % period;
    const head = t / 70;
    return head < ch.n ? head : -1;
  }

  // ---------- Taproot extras: the Chantry's sigil ring and its violet flame ----------
  function ringHalf(cx, cy, rx, ry, near, speed) {
    const rot = S.reduced ? 0.6 : S.t / 1000 * speed;
    const N = 48;
    for (let k = 0; k < N; k++) {
      const a = (k / N) * TAU;
      const back = Math.sin(a) < 0;
      if (back === near) continue;
      if (back && k % 2) continue;
      lput(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, back ? C.v2 : C.v3);
    }
    // The split circle of mining: a line across that turns.
    if (near) {
      const a = -rot * 1.6;
      line(OX + cx - Math.cos(a) * rx * 0.7, OY + cy - Math.sin(a) * ry * 0.7, OX + cx + Math.cos(a) * rx * 0.7, OY + cy + Math.sin(a) * ry * 0.7, C.v4);
      const g = rot * 2.3;
      if (Math.sin(g) > 0) lput(cx + Math.cos(g) * rx, cy + Math.sin(g) * ry, C.prism[Math.floor(S.t / 400) % 3]);
    }
  }
  function blitPix(pix, x0, y0) {
    if (!pix) return;
    for (let y = 0; y < pix.h; y++) for (let x = 0; x < pix.w; x++) { const c = pix.px[y * pix.w + x]; if (c) put(x0 + x, y0 + y, c); }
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
    if (S.throttle > 0 && prevThrottle === 0 && S.t - S.offSince > 300) { S.boostAt = S.t; fireEvent('thrustStart'); }
    if (S.throttle === 0 && prevThrottle > 0) S.offSince = S.t;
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
    const k = Math.exp(-drag * DT);
    S.vx *= k;
    S.vy *= k;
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
    // One-shot actions.
    let hitNow = false;
    if (IN.fire > 0) { IN.fire--; doFire(sh); }
    if (IN.hit > 0) { IN.hit--; hitNow = true; doHit(sh); }
    // Pose and recoil, then the rig, then everything that hangs off it.
    stepAnim(sh.mem, sh, hitNow);
    const pose = choosePose(sh, sh.mem);
    const fname = S.damaged && sh.frames['dmg' + (pose === 'rest' ? '' : '-' + pose)] ? 'dmg' + (pose === 'rest' ? '' : '-' + pose) : pose;
    sh.cur = sh.frames[fname] || sh.frames.rest;
    const rAge = S.t - S.recoilAt;
    S.recoilX = !S.reduced && rAge < 90 ? S.recoilDX : 0;
    S.recoilY = !S.reduced && rAge < 90 ? S.recoilDY : 0;
    sh.rig.step(sh);
    const wave = S.reduced ? 0 : sh.rig.wave ? sh.rig.wave() : 1;
    for (const ch of sh.chains) {
      if (ch.def.when === 'damaged' && !S.damaged) { ch.ready = false; continue; }
      stepChain(ch, sh, wave);
    }
    // Taproot's bead wake and plume puffs.
    if (sh.concept && !S.reduced && S.throttle > 0 && S.step % 4 === 0) spawn(K.BEAD, (hash(S.step, 1, 1) % 5) - 2, 36 + 8, 0, 26, 900, S.step);
    if (S.mining && !S.reduced && S.step % 5 === 0) spawn(K.CHIP, (hash(S.step, 2, 2) % 7) - 3, -sh.pivot[1] - 14, (hash(S.step, 3, 2) % 13) - 6, 34, 500, S.step);
    stepParticles();
    stepShots();
    S.recenter = Math.abs(S.x) > 4400 || Math.abs(S.y) > 4400;
    if (S.recenter) recenter(sh);
  }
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
  function weapons(sh) {
    if (sh.concept) return [[0, -40]];
    const out = [];
    for (const k of Object.keys(sh.data.anchors).sort()) if (k.startsWith('weapon')) out.push(sh.data.anchors[k]);
    return out.length ? out : [[0, -sh.pivot[1]]];
  }
  function doFire(sh) {
    const ws = weapons(sh);
    const pair = Math.min(2, ws.length);
    for (let k = 0; k < pair; k++) {
      const w = ws[(S.fireN * pair + k) % ws.length];
      fireShot(w[0], w[1] - 2);
      spawn(K.FLASH, w[0], w[1] - 2, 0, 0, 70, k);
    }
    S.fireN++;
    S.lastFire = S.t;
    S.recoilAt = S.t; S.recoilDX = 0; S.recoilDY = 1;
    fireEvent('fire');
  }
  const HIT_DIRS = [-2.3, -0.7, 2.6, 0.4, -1.6, 1.9];
  function doHit(sh) {
    const a = HIT_DIRS[hitAngles++ % HIT_DIRS.length];
    S.lastHit = S.t;
    S.recoilAt = S.t; S.recoilDX = -Math.round(Math.cos(a)); S.recoilDY = -Math.round(Math.sin(a));
    const p = hullEdge(sh, a);
    if (!S.reduced) burst(K.SPARK, p[0], p[1], 5, 46, 320, S.step);
    spawn(K.FLASH, p[0], p[1], 0, 0, 90, 1);
    fireEvent('hit', a);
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
    const at = (ms) => t >= ms && t - STEP_MS < ms;
    if (at(8100) || at(8450) || at(8800) || at(9150)) IN.fire++;
    if (at(9800) || at(10500) || at(22700)) IN.hit++;
    if (at(14200)) S.dock = 1;
    if (at(17600)) S.dock = 0;
    if (at(18600)) setDamaged(true);
    if (at(25600)) setDamaged(false);
    if (at(100)) S.cargo = 6;
    let label = AUTO[0][1];
    for (const a of AUTO) if (t >= a[0]) label = a[1];
    autoLabel = label;
  }

  // ---------- drawing one frame ----------
  const STARS = [];
  for (let k = 0; k < 70; k++) { const h = hash(k, 77, 5); STARS.push([((h % 1000) / 1000) * 260, ((h >> 10) % 628) / 100, (h >> 20) % 3]); }
  function drawSky() {
    buf.fill(BG);
    for (const s of STARS) {
      const a = s[1] - S.th;
      const x = OX + Math.round(Math.cos(a) * s[0]);
      const y = OY + Math.round(Math.sin(a) * s[0]);
      put(x, y, STAR[s[2] === 2 ? 0 : s[2]]);
    }
    // Near dust fixed in the world: it streams past and swings round as the ship turns.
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
  function render() {
    const sh = current;
    if (!sh) return;
    OX = sh.ox; OY = sh.oy;
    drawSky();
    drawParticles(false);
    const level = sh.mem.thrust;
    if (sh.concept) {
      ringHalf(0, 15 - 44, 8, 3, false, S.mining ? 6 : 1.3);
      // Violet flame, the Chantry's engine.
      plume(sh, 0, 79 - 44, 1, Math.max(level, 0.25), !S.reduced && S.t - S.boostAt < 300);
    } else drawPlumes(sh, level);
    for (const ch of sh.chains) if (ch.ready && !ch.def.front) drawChain(sh, ch);
    const fr = sh.cur;
    const ox = OX - fr.pivot[0] + S.recoilX;
    const oy = OY - fr.pivot[1] + S.recoilY;
    drawHull(sh, fr, ox, oy);
    if (sh.hasCargo) drawEmptyCells(sh, fr, ox, oy);
    if (sh.concept) {
      for (const l of sh.layers) {
        if (l.id === 'body' || !l.pix) continue;
        const b = l.bob;
        const a = S.reduced ? 0 : (S.t / (b.per * 50)) * TAU + b.ph;
        blitPix(l.pix, ox + rnd(b.ax * Math.sin(a)), oy + rnd(b.ay * Math.sin(a + 0.6)));
        if (l.glow && S.t - S.lastHit > 300) blitPix(l.glow, ox + rnd(b.ax * Math.sin(a)), oy + rnd(b.ay * Math.sin(a + 0.6)));
      }
      const body = sh.layers.find((l) => l.id === 'body');
      if (body && body.glow && (S.t - S.lastHit > 300 || Math.floor(S.t / 60) % 2)) blitPix(body.glow, ox, oy);
      ringHalf(0, 15 - 44, 8, 3, true, S.mining ? 6 : 1.3);
    }
    // Lamp.
    const lamp = sh.lamp;
    if (lamp && sh.lampCol) {
      const ovr = sh.rig.lampOverride ? sh.rig.lampOverride() : null;
      const on = ovr === null ? lampOn(sh.data.lamp) : ovr;
      if (on) { const o = poseShift(sh, lamp.x, lamp.y); lput(lamp.x + o[0] + S.recoilX, lamp.y + o[1] + S.recoilY, sh.lampCol); }
    }
    if (sh.whipPart) whip(sh, sh.whipPart);
    for (const ch of sh.chains) if (ch.ready && ch.def.front) drawChain(sh, ch);
    if (sh.rig.front) sh.rig.front(sh);
    if (S.mining) drawMining(sh);
    drawShots(sh.concept ? BOLT : SHOT);
    drawParticles(true);
    sctx.putImageData(imgData, 0, 0);
  }
  // Burro: an empty cage shows its dark inside (shadow on the upper-left inner edges); a full one its crate.
  function drawEmptyCells(sh, fr, ox, oy) {
    for (let k = 0; k < sh.cells.length; k++) {
      if (k < S.cargo) continue;
      const c = sh.cells[k];
      const o = poseShift(sh, c.x - sh.pivot[0], c.y - sh.pivot[1]);
      const bx = ox + c.x - sh.pivot[0] + fr.pivot[0] + o[0];
      const by = oy + c.y - sh.pivot[1] + fr.pivot[1] + o[1];
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) put(bx + x, by + y, x === 0 || y === 0 ? C.nv1 : C.st0);
      put(bx + 1, by + 3, C.st1); put(bx + 2, by + 3, C.st1);
    }
  }
  function drawMining(sh) {
    const rockY = -sh.pivot[1] - 18;
    if (!sh.hasMining) {
      // No mining gear: a scan instead, an instrument arc that sweeps ahead.
      const t = S.t % 900;
      const r = 6 + t / 18;
      for (let k = -10; k <= 10; k++) { const a = -Math.PI / 2 + k * 0.07; if ((k + Math.floor(S.t / 80)) % 3) lput(Math.cos(a) * r, -sh.pivot[1] + Math.sin(a) * r, C.teal3); }
      return;
    }
    for (const p of ROCK) lput(p[0], rockY + p[1], ROCKC[p[2]]);
    let mx = 0;
    let my = -sh.pivot[1];
    if (!sh.concept) {
      const a = sh.data.anchors;
      const m = a.beam || a.claw || a['mining-1'] || a['tool-1'];
      if (m) { mx = m[0]; my = m[1]; }
    } else my = 15 - 44;
    const o = poseShift(sh, mx, my);
    const x0 = OX + mx + o[0];
    const y0 = OY + my + o[1] - 1;
    const y1 = OY + rockY + 5;
    const c1 = sh.concept ? C.v4 : C.teal4;
    const c2 = sh.concept ? C.v2 : C.teal3;
    for (let y = y0; y >= y1; y--) {
      const f = (y0 - y) / Math.max(1, y0 - y1);
      const x = Math.round(x0 + (0 - mx - o[0]) * f);
      put(x, y, (y + (S.reduced ? 0 : S.step)) % 3 ? c1 : c2);
    }
  }

  // ---------- page wiring ----------
  const ORDER = ['kestrel', 'burro', 'needle', 'tern', 'manta', 'jackal', 'meridian', 'taproot'];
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
    // Beside the game-size view if it can be at least twice as big there, else on its own row.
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
    S.x = 0; S.y = 0; S.vx = 0; S.vy = 0; S.th = 0; S.om = 0; S.al = 0; S.axL = 0; S.ayL = 0; S.speed = 0; S.cargo = 6;
    cosT = 1; sinT = 0;
    for (const ch of sh.chains) ch.ready = false;
    sh.mem.thrust = 0; sh.mem.brake = 0; sh.mem.dock = S.dock; sh.mem.hitAge = null;
    lastScale = '';
    for (const b of document.querySelectorAll('[data-ship]')) b.setAttribute('aria-pressed', String(b.dataset.ship === id));
    document.getElementById('ship-name').textContent = sh.rig.name;
    document.getElementById('ship-maker').textContent = sh.rig.maker + (sh.concept ? ', concept ship, not in the game' : '');
    document.getElementById('ship-char').textContent = sh.rig.character;
    const ul = document.getElementById('ship-touches');
    ul.textContent = '';
    for (const t of sh.rig.touches) { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); }
    document.querySelector('[data-act="mine"] span').textContent = sh.hasMining ? 'Mine' : 'Scan';
    // Settle the parts before the first frame shows.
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
  // Hold buttons: a tap gives a short burst, holding keeps it going.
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

  // Status line, refreshed a few times a second (not every frame).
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
    if (S.reduced) parts.push('Reduce motion on: everything holds still');
    if (current && current.hasCargo) parts.push('hold ' + S.cargo + '/12');
    statusEl.textContent = parts.length ? parts.join(' · ') : 'idle';
  }

  // The loop: fixed steps on real time, one draw per display frame.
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
    state() { return { ship: current && current.id, t: S.t, cargo: S.cargo, dock: S.dock, damaged: S.damaged, reduced: S.reduced, pose: current && current.cur.name, w: SW, h: SH }; },
    ships: ORDER,
    chains() { return current.chains.map((ch) => { const o = []; for (let i = 0; i < ch.n; i += 3) { toLocal(ch.p[i * 2], ch.p[i * 2 + 1]); o.push([Math.round(LX * 10) / 10, Math.round(LY * 10) / 10]); } return o; }); },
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
