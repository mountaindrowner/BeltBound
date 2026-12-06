// Magitech motion sketches: pixel effects drawn live on small canvases scaled up without smoothing.
{
const M = {d: '#241a5c', m: '#5a4ae0', l: '#8fa0ff', w: '#eef0ff'};
const PRISM = ['#ff9ad5', '#7ff0ff', '#fff3a0'];
const FIRE = ['#eef0ff', '#c8ceff', '#a3a8ff', '#7d6cf0', '#5a4ae0', '#3d2fa8', '#241a5c'];
const FLASH = {d: '#5a4ae0', m: '#8fa0ff', l: '#eef0ff', w: '#eef0ff'};
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

function stage(id, W, H) {
  const c = document.getElementById(id); if (!c) return null;
  c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return x;
}
function px(x, X, Y, col, a = 1) { x.globalAlpha = a; x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y), 1, 1); x.globalAlpha = 1; }
function line(x, x0, y0, x1, y1, col, a = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (let i = 0; i < 200; i++) { px(x, x0, y0, col, a); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
function poly(x, pts, col, a = 1) { for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; line(x, p[0], p[1], q[0], q[1], col, a); } }
function stars(x, W, H, list, speed) {
  x.fillStyle = '#070a16'; x.fillRect(0, 0, W, H);
  for (const s of list) { s.y += speed * s.z; if (s.y > H) { s.y = 0; s.x = rnd() * W; } px(x, s.x, s.y, s.z > 0.7 ? '#9aa7c7' : '#3a4560'); }
}
const mkStars = (W, H, n) => Array.from({length: n}, () => ({x: rnd() * W, y: rnd() * H, z: 0.3 + rnd() * 0.7}));

// 3D job shapes: cube = flight, tetrahedron = weapons, hexagonal prism = wards, ring split by a line = mining
const SHAPES = (() => {
  const cube = {v: [], e: []}; for (let i = 0; i < 8; i++) cube.v.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
  for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) cube.e.push([i, i | b]);
  const tet = {v: [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]], e: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]};
  const hex = {v: [], e: []}; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; hex.v.push([Math.cos(a), -0.7, Math.sin(a)], [Math.cos(a), 0.7, Math.sin(a)]); }
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; hex.e.push([i * 2, j * 2], [i * 2 + 1, j * 2 + 1], [i * 2, i * 2 + 1]); }
  const ring = {v: [], e: []}; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; ring.v.push([Math.cos(a), 0, Math.sin(a)]); ring.e.push([i, (i + 1) % 16]); }
  ring.v.push([-1.2, 0, 0], [1.2, 0, 0]); ring.e.push([16, 17]);
  return {flight: cube, weapon: tet, ward: hex, mining: ring};
})();
function shape3d(x, sh, cx, cy, size, ax, ay, pal = M, glint = true) {
  const P = sh.v.map(([a, b, c]) => {
    let y1 = b * Math.cos(ax) - c * Math.sin(ax), z1 = b * Math.sin(ax) + c * Math.cos(ax);
    let x2 = a * Math.cos(ay) + z1 * Math.sin(ay), z2 = -a * Math.sin(ay) + z1 * Math.cos(ay);
    const f = 4 / (4 + z2); return [cx + x2 * size * f, cy + y1 * size * f, z2];
  });
  const edges = sh.e.map(([i, j]) => [P[i], P[j], (P[i][2] + P[j][2]) / 2]).sort((p, q) => q[2] - p[2]);
  for (const [p, q, z] of edges) line(x, p[0], p[1], q[0], q[1], z > 0.2 ? pal.m : pal.l, z > 0.2 ? 0.7 : 1);
  if (glint) P.forEach((p, i) => { if (p[2] < -0.3) px(x, p[0], p[1], i % 3 === 0 && pal === M ? PRISM[i % 3] : pal.w); });
}
function flame(x, x0, x1, yb, len, t, ramp = FIRE) {
  const cx = (x0 + x1) / 2, half = Math.max(1, (x1 - x0) / 2 - 1);
  const L = len + Math.round(Math.sin(t * 0.7 + x0) * 1.5 + rnd() * 2);
  for (let i = 0; i < L; i++) {
    const f = i / Math.max(1, L - 1), w = half * (1 - f * 0.85);
    for (let xx = Math.floor(cx - w); xx <= Math.ceil(cx + w); xx++) {
      const e = Math.abs(xx - cx) / (w + 0.6); const k = Math.min(ramp.length - 1, Math.floor(f * 4.5 + e * 2.5 + rnd() * 0.8));
      const a = (1 - f) ** 0.6 * (1 - 0.3 * e); if (a > 0.12) px(x, xx, yb + i, ramp[k], a);
    }
  }
}
function gem(x, X, Y, big, pal = M) {
  X = Math.round(X); Y = Math.round(Y);
  px(x, X, Y, pal.w); px(x, X, Y + 1, pal.l); px(x, X + 1, Y + 1, pal.m); px(x, X, Y + 2, pal.m);
  if (big) { px(x, X + 1, Y, pal.l); px(x, X - 1, Y + 1, pal.l); px(x, X, Y + 3, pal.d); px(x, X + 1, Y + 2, pal.d); }
}
function load(src) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); }

// ---------- 1. flight: purple fire, a geometric trail, gems that orbit the hull ----------
async function flight() {
  const W = 110, H = 130, x = stage('cvFlight', W, H); if (!x) return; const body = await load('kestrel-body.png'); if (!body) return;
  const st = mkStars(W, H, 40), bits = [], motes = []; const ox = Math.round((W - body.width) / 2), oy = 18;
  const ENG = [[1, 6], [12, 27], [33, 38]].map(([a, b]) => [a + 8, b + 8]); const EY = 47 + 8 + 1;
  let t = 0;
  function frame() {
    t++; const sway = Math.round(Math.sin(t / 40) * 2);
    stars(x, W, H, st, 1.4);
    if (t % 4 === 0) { const [a, b] = ENG[1]; bits.push({x: ox + sway + (a + b) / 2 + (rnd() - 0.5) * 8, y: oy + EY + 6, r: 1.5 + rnd() * 2.5, rot: rnd() * 6, vr: (rnd() - 0.5) * 0.2, n: rnd() < 0.5 ? 3 : 4, life: 1}); }
    for (const b of bits) { b.y += 1.1; b.rot += b.vr; b.life -= 0.018; }
    while (bits.length && bits[0].life <= 0) bits.shift();
    for (const b of bits) { const pts = []; for (let k = 0; k < b.n; k++) { const a = b.rot + k * 2 * Math.PI / b.n; pts.push([b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r]); } poly(x, pts, b.life > 0.5 ? M.l : M.m, Math.max(0, b.life)); }
    const orbit = [0, Math.PI].map(o => { const a = t / 50 + o; return {x: ox + sway + 28 + Math.cos(a) * 30, y: oy + 26 + Math.sin(a) * 7, front: Math.sin(a) > 0}; });
    for (const g of orbit) if (!g.front) gem(x, g.x, g.y, false);
    for (const [a, b] of ENG) flame(x, ox + sway + a, ox + sway + b, oy + EY, b - a > 8 ? 9 : 6, t);
    x.drawImage(body, ox + sway, oy);
    for (const g of orbit) { if (g.front) gem(x, g.x, g.y, true); if (t % 6 === 0) motes.push({x: g.x, y: g.y + 2, life: 1}); }
    for (const m of motes) { m.y += 1.2; m.life -= 0.03; px(x, m.x, m.y, m.life > 0.6 ? M.w : M.l, Math.max(0, m.life)); }
    while (motes.length && motes[0].life <= 0) motes.shift();
    const k = (t >> 3) % 10; if (k < 4) { px(x, ox + sway + 22 + k * 2, oy + 4 - (k % 2), M.l, 0.8); }  // the fork hums
  }
  frame(); if (!STILL) setInterval(frame, 50);
}

// ---------- 2. conjure: a small shape spins and pulses on the barrel tip, and the shots come out through it ----------
function conjure() {
  const W = 140, H = 60, x = stage('cvConjure', W, H); if (!x) return; const st = mkStars(W, H, 25); let t = 0, fl = 0; const shots = [];
  function frame() {
    t++; const c = t % 150; x.fillStyle = '#070a16'; x.fillRect(0, 0, W, H); for (const s of st) px(x, s.x, s.y, s.z > 0.7 ? '#9aa7c7' : '#3a4560');
    x.fillStyle = '#47596b'; x.fillRect(0, 14, 6, 34); x.fillStyle = '#a7bbc4'; x.fillRect(5, 14, 1, 34);   // hull wall
    x.fillStyle = '#70889a'; x.fillRect(6, 26, 3, 9); x.fillStyle = '#a7bbc4'; x.fillRect(6, 26, 1, 9);    // mount, widest edge on the hull
    x.fillStyle = '#dce5ea'; x.fillRect(9, 30, 12, 1); x.fillStyle = '#a7bbc4'; x.fillRect(9, 29, 12, 1);  // barrel centred on the far face
    px(x, 21, 29, M.l); px(x, 21, 30, M.w); px(x, 20, 28, M.m); px(x, 20, 31, M.m);                       // crystal focus
    const cx = 26, cy = 30; let r = 0;
    if (c < 18) r = 4 * c / 18; else if (c < 120) r = 4 + Math.sin(c / 3) * 0.8; else if (c < 135) r = 4 * (1 - (c - 120) / 15);
    if (c >= 30 && c <= 110 && (c - 30) % 16 === 0) { shots.push({x: cx + 4, y: cy, t: 0}); fl = 3; }
    for (const s of shots) { s.x += 3.2; s.t++; for (let k = 0; k < 4; k++) px(x, s.x - k * 2, s.y, k ? M.l : M.w, 1 - k * 0.22); px(x, s.x, s.y - 1, M.l); px(x, s.x, s.y + 1, M.l);
      if (s.t % 3 === 0) poly(x, [[s.x - 8, s.y - 2], [s.x - 6, s.y + 2], [s.x - 10, s.y + 1]], M.m, 0.6); }
    while (shots.length && shots[0].x > W + 10) shots.shift();
    if (r > 0.3) { const p = (Math.sin(c / 3) + 1) / 2;
      shape3d(x, SHAPES.weapon, cx, cy, r, c / 11, c / 7, fl ? FLASH : M);
      px(x, cx, cy, fl ? M.w : M.l, 0.5 + 0.5 * p); px(x, cx + r + 1, cy, fl ? M.w : PRISM[1], 0.4 + 0.6 * p); }
    if (fl) fl--;
  }
  frame(); if (!STILL) setInterval(frame, 50);
}
// ---------- wakes: the fire's colour says whose magic it is, the shapes it sheds say who built the ship ----------
function wakes() {
  const W = 160, H = 72, x = stage('cvWakes', W, H); if (!x) return; let t = 0;
  const RF = ['#ffe0dc', '#ffb0a0', '#ff7a7a', '#d8283c', '#a01a2e', '#5c0f1e'], GF = ['#e8ffd8', '#c0ff9a', '#8af27a', '#2fae4a', '#1d6e30', '#103d1c'];
  const R = {m: '#d8283c', l: '#ff7a7a'}, G = {m: '#2fae4a', l: '#8af27a'};
  const L = [
    {cx: 20, ramp: FIRE, every: 5, sp: 0.8, make: () => ({n: rnd() < 0.5 ? 3 : 4, r: 1.5 + rnd() * 2, vr: (rnd() - 0.5) * 0.2, pal: M})},
    {cx: 60, ramp: FIRE, every: 3, sp: 1.6, make: () => ({chev: true, r: 1.5 + rnd(), pal: M, glint: rnd() < 0.25})},
    {cx: 100, ramp: RF, every: 5, sp: 1.0, make: () => ({n: 3, r: 1.8 + rnd() * 2, vr: (rnd() - 0.5) * 0.35, pal: R, broken: true})},
    {cx: 140, ramp: GF, every: 4, sp: 0.9, make: () => ({n: 4, r: 1 + rnd() * 2.5, vr: (rnd() - 0.5) * 0.15, pal: G, sputter: true})}];
  for (const l of L) l.bits = [];
  function frame() {
    t++; x.fillStyle = '#070a16'; x.fillRect(0, 0, W, H);
    for (const l of L) {
      if (t % l.every === 0) l.bits.push(Object.assign({x: l.cx + (rnd() - 0.5) * 6, y: 15, rot: rnd() * 6, life: 1}, l.make()));
      for (const b of l.bits) { b.y += l.sp; b.rot += b.vr || 0; b.life -= 0.022; }
      while (l.bits.length && l.bits[0].life <= 0) l.bits.shift();
      for (const b of l.bits) { const a = Math.max(0, b.life), col = b.life > 0.5 ? b.pal.l : b.pal.m;
        if (b.sputter && rnd() < 0.3) continue;
        if (b.chev) { line(x, b.x - b.r, b.y + b.r, b.x, b.y, col, a); line(x, b.x, b.y, b.x + b.r, b.y + b.r, col, a); if (b.glint) px(x, b.x, b.y, PRISM[(t >> 2) % 3], a); continue; }
        const pts = []; for (let k = 0; k < b.n; k++) { const an = b.rot + k * 2 * Math.PI / b.n; pts.push([b.x + Math.cos(an) * b.r, b.y + Math.sin(an) * b.r]); }
        for (let k = 0; k < pts.length; k++) if (!(b.broken && k === 0)) line(x, pts[k][0], pts[k][1], pts[(k + 1) % pts.length][0], pts[(k + 1) % pts.length][1], col, a); }
      flame(x, l.cx - 4, l.cx + 4, 6, 7, t, l.ramp);
      x.fillStyle = '#47596b'; x.fillRect(l.cx - 5, 1, 10, 5); x.fillStyle = '#70889a'; x.fillRect(l.cx - 5, 1, 10, 1);
    }
  }
  frame(); if (!STILL) setInterval(frame, 50);
}
function legend() {
  const W = 132, H = 34, x = stage('cvShapes', W, H); if (!x) return; let t = 0;
  function frame() { t++; x.fillStyle = '#070a16'; x.fillRect(0, 0, W, H);
    ['flight', 'weapon', 'ward', 'mining'].forEach((k, i) => shape3d(x, SHAPES[k], 17 + i * 33, 17, 9, t / 30 + i, t / 22 + i * 0.7)); }
  frame(); if (!STILL) setInterval(frame, 50);
}

// ---------- 3. the new ship: lifted by crystals, warded by a hexagon, flak with crystal shells ----------
async function heron() {
  const W = 84, H = 110, x = stage('cvHeron', W, H); if (!x) return; const im = await load('heron.png'); if (!im) return;
  const st = mkStars(W, H, 40), motes = [], shells = [], shards = []; let t = 0, hfl = 0; const ox = Math.round((W - im.width) / 2), oy0 = 36;
  const LIFT = [[5, 7, 24], [40, 7, 24], [3, 9, 43], [40, 9, 43]];  // x, width, bottom y of each lift crystal
  const BAR = [[15, 3], [32, 3]];
  function frame() {
    t++; const bob = Math.round(Math.sin(t / 22) * 1.4), oy = oy0 + bob; stars(x, W, H, st, 0.25);
    for (const [lx, w, by] of LIFT) { for (let k = 0; k < w; k++) if ((k + t) % 3 === 0) px(x, ox + lx + k, oy + by + 2 + ((t >> 2) % 2), M.m, 0.45);
      if (t % 5 === 0) motes.push({x: ox + lx + rnd() * w, y: oy + by + 2, vy: 0.5 + rnd() * 0.5, life: 1}); }
    for (const m of motes) { m.y += m.vy; m.life -= 0.025; px(x, m.x, m.y, m.life > 0.6 ? M.l : M.m, Math.max(0, m.life)); }
    while (motes.length && motes[0].life <= 0) motes.shift();
    x.drawImage(im, ox, oy);
    const pulse = (Math.sin(t / 10) + 1) / 2; for (const [lx, w, by] of LIFT) px(x, ox + lx + 1, oy + by - 9, pulse > 0.5 ? M.w : PRISM[1], 0.9);
    const wc = t % 160;  // ward: a hexagon shell flickers round the hull
    if (wc < 46) { const a = wc < 6 ? wc / 6 : 1 - (wc - 6) / 40; const R = 34, cx = ox + 24, cy = oy + 29, pts = [];
      for (let k = 0; k < 6; k++) { const an = Math.PI / 6 + k * Math.PI / 3; pts.push([cx + Math.cos(an) * R, cy + Math.sin(an) * R * 1.05]); }
      for (let k = 0; k < 6; k++) if ((k + (wc >> 2)) % 5 !== 0) line(x, pts[k][0], pts[k][1], pts[(k + 1) % 6][0], pts[(k + 1) % 6][1], M.l, a * 0.9);
      pts.forEach((p, k) => px(x, p[0], p[1], k % 2 ? M.w : PRISM[k % 3], a)); }
    const fc = (t + 70) % 120;  // flak: a small pyramid spins and pulses on each barrel tip, shells come out through it
    let r = 0; if (fc < 12) r = 2.6 * fc / 12; else if (fc < 84) r = 2.6 + Math.sin(fc / 2.5) * 0.5; else if (fc < 96) r = 2.6 * (1 - (fc - 84) / 12);
    const fire = fc >= 20 && fc <= 76 && (fc - 20) % 14 === 0; if (fire) hfl = 2;
    for (const [bx, by] of BAR) { const cx = ox + bx + 0.5, cy = oy + by - 3;
      if (fire) shells.push({x: cx, y: cy - 3, vy: -2.6, fuse: 11});
      if (r > 0.3) shape3d(x, SHAPES.weapon, cx, cy, r, fc / 5, fc / 4, hfl ? FLASH : M, false); }
    if (hfl) hfl--;
    for (const s of shells) { s.y += s.vy; s.fuse--; px(x, s.x, s.y, M.w); px(x, s.x, s.y + 1, M.l); px(x, s.x, s.y + 2, M.m, 0.6);
      if (s.fuse === 0) for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + rnd(); shards.push({x: s.x, y: s.y, vx: Math.cos(a) * 1.3, vy: Math.sin(a) * 1.3, rot: rnd() * 6, life: 1}); } }
    while (shells.length && shells[0].fuse <= 0) shells.shift();
    for (const d of shards) { d.x += d.vx; d.y += d.vy; d.rot += 0.3; d.life -= 0.04;
      const pts = [0, 1, 2].map(k => [d.x + Math.cos(d.rot + k * 2.1) * 2, d.y + Math.sin(d.rot + k * 2.1) * 2]); poly(x, pts, d.life > 0.5 ? M.l : M.m, Math.max(0, d.life)); }
    while (shards.length && shards[0].life <= 0) shards.shift();
  }
  frame(); if (!STILL) setInterval(frame, 50);
}
flight(); conjure(); wakes(); legend(); heron();
}
