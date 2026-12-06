// Magitech flight sandbox: fly the concept ships, conjure and fire, mine humstone, spend the magic bar.
// A concept toy beside the game; nothing here touches the game's code or saves.
{
const M = {d: '#241a5c', m: '#5a4ae0', l: '#8fa0ff', w: '#eef0ff'};
const RED = {m: '#d8283c', l: '#ff7a7a', w: '#ffe0dc'};
const PRISM = ['#ff9ad5', '#7ff0ff', '#fff3a0'];
const FIRE = ['#eef0ff', '#c8ceff', '#a3a8ff', '#7d6cf0', '#5a4ae0', '#3d2fa8', '#241a5c'];
const RFIRE = ['#ffe0dc', '#ffb0a0', '#ff7a7a', '#d8283c', '#a01a2e', '#5c0f1e'];
const FLASH = {m: '#8fa0ff', l: '#eef0ff', w: '#eef0ff'};
const TAU = Math.PI * 2, WORLD = 1400;
let seed = 99; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const wrapd = d => ((d % WORLD) + WORLD * 1.5) % WORLD - WORLD / 2;

// ---------- the ships ----------
const SHIPS = [
  {id: 'kestrel', name: 'Kestrel', maker: 'Union Works, Magitech', img: 'kestrel-body.png', piv: [28, 31], r: 20, acc: .09, max: 3, turn: .06, gun: 'bolt', muz: [[28, 3]], wake: 'union', gems: true,
   eng: [[9, 14, 56], [20, 35, 56], [41, 46, 56]]},
  {id: 'pipit', name: 'Pipit', maker: 'Vela Dynamics, Magitech', img: 'pipit-body.png', piv: [22, 28], r: 16, acc: .12, max: 3.8, turn: .07, gun: 'bolt', muz: [[22, 5]], wake: 'vela', gems: true,
   eng: [[10, 15, 43], [19, 24, 43], [28, 33, 43]]},
  {id: 'burro', name: 'Burro', maker: 'Union Works, Magitech', img: 'burro-body.png', piv: [28, 30], r: 20, acc: .06, max: 2.4, turn: .045, gun: 'bolt', muz: [[28, 6]], wake: 'union', gems: true,
   eng: [[17, 20, 50], [25, 30, 51], [35, 38, 50]]},
  {id: 'heron', name: 'Heron', maker: 'New ship, lifted by crystals', img: 'heron.png', piv: [24, 29], r: 22, acc: .07, max: 2.6, turn: .085, gun: 'flak', muz: [[16, 1], [32, 1]], wake: 'lift',
   lift: [[7, 25], [42, 25], [6, 44], [43, 44]], eng: []},
  {id: 'lantern', name: 'Lantern', maker: 'The Chantry, special', chantry: true, piv: [40, 42], r: 20, acc: .1, max: 3.2, turn: .07, gun: 'bolt', muz: [[40, 1]], wake: 'bead'},
  {id: 'taproot', name: 'Taproot', maker: 'The Chantry, special', chantry: true, piv: [40, 44], r: 22, acc: .07, max: 2.6, turn: .05, gun: 'mine', muz: [[40, 14]], wake: 'bead'},
  {id: 'cloister', name: 'Cloister', maker: 'The Chantry, special', chantry: true, piv: [50, 52], r: 30, acc: .05, max: 2.2, turn: .04, gun: 'bolt', muz: [[37, 24]], wake: 'bead'},
  {id: 'vigil', name: 'Vigil', maker: 'The Chantry, special', chantry: true, piv: [50, 52], r: 26, acc: .08, max: 3, turn: .055, gun: 'bolt', muz: [[72, 26]], wake: 'bead'},
  {id: 'oldspire', name: 'Oldspire', maker: 'The Chantry, special', chantry: true, piv: [48, 60], r: 30, acc: .06, max: 2.6, turn: .04, gun: 'bolt', muz: [[27, 20]], wake: 'bead'}];

// ---------- pixel helpers ----------
function px(x, X, Y, col, a = 1) { if (a <= 0) return; x.globalAlpha = Math.min(1, a); x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y), 1, 1); x.globalAlpha = 1; }
function line(x, x0, y0, x1, y1, col, a = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (let i = 0; i < 400; i++) { px(x, x0, y0, col, a); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
function polyN(x, cx, cy, r, n, rot, col, a = 1, skip = -1) {
  const P = []; for (let k = 0; k < n; k++) P.push([cx + Math.cos(rot + k * TAU / n) * r, cy + Math.sin(rot + k * TAU / n) * r]);
  for (let k = 0; k < n; k++) if (k !== skip) line(x, P[k][0], P[k][1], P[(k + 1) % n][0], P[(k + 1) % n][1], col, a);
}
const SH3 = (() => {
  const cube = {v: [], e: []}; for (let i = 0; i < 8; i++) cube.v.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
  for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) cube.e.push([i, i | b]);
  return {cube, tet: {v: [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]], e: [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]}};
})();
function shape3d(x, sh, cx, cy, s, ax, ay, pal) {
  const P = sh.v.map(([a, b, c]) => { const y1 = b * Math.cos(ax) - c * Math.sin(ax), z1 = b * Math.sin(ax) + c * Math.cos(ax); const x2 = a * Math.cos(ay) + z1 * Math.sin(ay), z2 = -a * Math.sin(ay) + z1 * Math.cos(ay); const k = 4 / (4 + z2); return [cx + x2 * s * k, cy + y1 * s * k, z2]; });
  for (const [i, j] of sh.e) { const z = (P[i][2] + P[j][2]) / 2; line(x, P[i][0], P[i][1], P[j][0], P[j][1], z > .2 ? pal.m : pal.l, z > .2 ? .7 : 1); }
}
function flame(x, cx, yb, w, len, ramp = FIRE) {
  const L = Math.max(1, Math.round(len + rnd() * 2)), half = w / 2;
  for (let i = 0; i < L; i++) { const f = i / Math.max(1, L - 1), hw = half * (1 - f * .85);
    for (let xx = Math.floor(cx - hw); xx <= Math.ceil(cx + hw); xx++) { const e = Math.abs(xx + .5 - cx) / (hw + .6), k = Math.min(ramp.length - 1, Math.floor(f * 4.5 + e * 2.5 + rnd() * .8));
      const a = (1 - f) ** .6 * (1 - .3 * e); if (a > .12) px(x, xx, yb + i, ramp[k], a); } }
}
const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

// ---------- Chantry pieces drawn in the ship's own space ----------
const SIDES = {flight: 4, weapon: 3, ward: 6};
function ring(x, f, t, near) {
  const rot = t * .025 * f.spd, N = Math.max(40, Math.round(f.rx * 5));
  for (let k = 0; k < N; k++) { const a = k / N * TAU, back = Math.sin(a) < 0; if (back === near || (k + (t >> 2)) % 9 === 8) continue; px(x, f.x + Math.cos(a) * f.rx, f.y + Math.sin(a) * f.ry, back ? M.m : M.l, back ? .75 : 1); }
  for (let j = 0; j < 12; j++) { const a = rot + j * TAU / 12, back = Math.sin(a) < 0; if (back !== near) px(x, f.x + Math.cos(a) * f.rx * 1.18, f.y + Math.sin(a) * f.ry * 1.18, j % 3 ? (back ? M.m : M.l) : M.w); }
  if (f.job === 'mining') { for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, back = Math.sin(a) < 0; if (back !== near) px(x, f.x + Math.cos(a) * f.rx * .42, f.y + Math.sin(a) * f.ry * .42, back ? M.m : M.l); }
    if (near) { const a = -rot * 1.6; line(x, f.x - Math.cos(a) * f.rx * .8, f.y - Math.sin(a) * f.ry * .8, f.x + Math.cos(a) * f.rx * .8, f.y + Math.sin(a) * f.ry * .8, M.w); } return; }
  const n = SIDES[f.job], V = []; for (let k = 0; k < n; k++) { const a = -rot * 1.5 + k * TAU / n; V.push([a, f.x + Math.cos(a) * f.rx * .66, f.y + Math.sin(a) * f.ry * .66]); }
  for (let k = 0; k < n; k++) { const p = V[k], q = V[(k + 1) % n], mid = Math.atan2(Math.sin(p[0]) + Math.sin(q[0]), Math.cos(p[0]) + Math.cos(q[0])), back = Math.sin(mid) < 0; if (back !== near) line(x, p[1], p[2], q[1], q[2], back ? M.m : M.l); }
}
function shards(x, f, t, near) {
  for (let k = 0; k < f.n; k++) { const a = t * .02 * f.spd + k * TAU / f.n, back = Math.sin(a) < 0; if (back === near) continue;
    const X = Math.round(f.x + Math.cos(a) * f.rx), Y = Math.round(f.y + Math.sin(a) * f.ry), al = back ? .65 : 1;
    for (const [u, v, c] of [[0, -2, M.w], [-1, -1, M.l], [0, -1, M.w], [1, -1, M.m], [-1, 0, M.l], [0, 0, M.l], [1, 0, M.d], [0, 1, M.m], [0, 2, M.d]]) px(x, X + u, Y + v, c, al); }
}
function ribbon(x, f, t) { for (let i = 0; i < f.len; i++) { const w = Math.sin(i / 4 - t / 9 + f.ph) * (1 + i / f.len * 3), a = 1 - i / f.len; px(x, f.x + w, f.y + i, i % 5 === 3 ? M.l : '#e2d8bc', a); px(x, f.x + w + 1, f.y + i, '#b8ab8c', a * .9); } }
function roots(x, f, t) { f.pts.forEach(([rx, ry], j) => { for (let i = 0; i < f.len; i++) { const X = rx + Math.sin(i / 5 - t / 16 + j * 1.7) * (i / f.len) * 4 + (j - 1.5) * i / f.len * 3; px(x, X, ry + i, i % 3 ? '#4f3624' : '#2e2016', 1 - i / f.len * .6); } }); }

// ---------- rocks ----------
function makeRock(r, hum) {
  const S = Math.ceil(r * 2 + 4), c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const k1 = rnd() * 6, k2 = rnd() * 6, cx = S / 2, cy = S / 2, ramp = ['#2a2630', '#4a4450', '#6e6672', '#948a92'];
  const inside = (X, Y) => { const a = Math.atan2(Y - cy, X - cx), rr = r * (.82 + .1 * Math.sin(a * 3 + k1) + .08 * Math.sin(a * 5 + k2)); return Math.hypot(X - cx, Y - cy) <= rr; };
  for (let Y = 0; Y < S; Y++) for (let X = 0; X < S; X++) { if (!inside(X + .5, Y + .5)) continue;
    const l = (-(X - cx) - (Y - cy)) / (r * 1.4) + (rnd() - .5) * .35; px(x, X, Y, ramp[Math.max(0, Math.min(3, Math.round(1.4 + l * 1.6)))]); }
  for (let Y = 0; Y < S; Y++) for (let X = 0; X < S; X++) if (!inside(X + .5, Y + .5) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => inside(X + u + .5, Y + v + .5))) px(x, X, Y, '#0a0b14');
  if (hum) { let X = cx - r * .5, Y = cy + (rnd() - .5) * r * .6; const a = (rnd() - .5) * 1.2;
    for (let i = 0; i < r * 1.1; i++) { X += Math.cos(a); Y += Math.sin(a) + (rnd() - .5) * .8; if (inside(X, Y)) { px(x, X, Y, i % 4 ? M.l : M.w); if (inside(X, Y + 1)) px(x, X, Y + 1, M.m); } } }
  return c;
}

async function boot() {
  const cv = document.getElementById('game'), x = cv.getContext('2d');
  const hud = {name: document.getElementById('hName'), maker: document.getElementById('hMaker'), bar: document.getElementById('hBar'), hum: document.getElementById('hHum'), picker: document.getElementById('picker')};
  const CH = Object.fromEntries((window.CHANTRY || []).map(s => [s.id, s]));
  for (const s of SHIPS) {
    if (s.chantry) { const d = CH[s.id]; if (!d) continue; s.W = d.W; s.H = d.H; s.fx = d.fx; s.layers = await Promise.all(d.layers.map(async l => ({...l, img: await load(l.src), gimg: l.glow ? await load(l.glow) : null})));
      s.eng = d.fx.filter(f => f.t === 'flame').map(f => ({x: f.x, y: f.y, w: f.w, len: f.len, layer: f.layer})); }
    else { s.im = await load(s.img); if (!s.im) continue; s.W = s.im.width; s.H = s.im.height; s.eng = s.eng.map(([a, b, y]) => ({x: (a + b + 1) / 2, y, w: b - a + 1, len: b - a > 8 ? 9 : 6})); }
    s.off = document.createElement('canvas'); s.off.width = s.W + 48; s.off.height = s.H + 48;
  }
  const foeImg = await load('jackal-body.png');

  let scale = 2, VW = 320, VH = 240;
  function fit() { const w = cv.clientWidth, h = cv.clientHeight; scale = Math.max(2, Math.min(4, Math.round(Math.min(w, h) / 260))); VW = Math.ceil(w / scale); VH = Math.ceil(h / scale); cv.width = VW; cv.height = VH; x.imageSmoothingEnabled = false; }
  const ro = new ResizeObserver(fit); ro.observe(cv); fit();

  const stars = [0, 1, 2].map(l => Array.from({length: 90}, () => ({x: rnd() * 600, y: rnd() * 600, l})));
  let rocks = [], foes = [], bolts = [], shells = [], bits = [], wake = [], picks = [], fx = [];
  function addRock(r, X, Y, hum) { rocks.push({x: X ?? rnd() * WORLD, y: Y ?? rnd() * WORLD, r, hp: r * 1.2, hum, vx: (rnd() - .5) * .3, vy: (rnd() - .5) * .3, c: makeRock(r, hum), hit: 0}); }
  for (let i = 0; i < 26; i++) addRock(8 + rnd() * 14, null, null, rnd() < .55);
  for (let i = 0; i < 3; i++) foes.push({cx: i ? rnd() * WORLD : WORLD / 2 + 120, cy: i ? rnd() * WORLD : WORLD / 2 - 160, a: rnd() * TAU, R: 70 + rnd() * 60, hp: 10, hit: 0, x: 0, y: 0, ang: 0, dead: 0});

  const P = {ship: SHIPS[0], x: WORLD / 2, y: WORLD / 2, vx: 0, vy: 0, a: 0, charge: 100, hum: 0, ward: 0, fireT: 0, conj: 0, fl: 0, t: 0, thrust: 0, grip: false};
  const keys = {}; const touch = {stick: null, fire: false, grip: false};
  addEventListener('keydown', e => { if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault(); keys[e.key.toLowerCase()] = true; if (e.key.toLowerCase() === 'e') ward(); if (/^[1-9]$/.test(e.key)) pick(+e.key - 1); });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  const pads = new Map();
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pads.set(e.pointerId, {ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY}); });
  cv.addEventListener('pointermove', e => { const p = pads.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; } });
  const up = e => { pads.delete(e.pointerId); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const hold = (id, k) => { const b = document.getElementById(id); if (!b) return; const on = e => { e.preventDefault(); touch[k] = true; b.classList.add('on'); }, off = () => { touch[k] = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off); };
  hold('bFire', 'fire'); hold('bGrip', 'grip');
  document.getElementById('bWard')?.addEventListener('pointerdown', e => { e.preventDefault(); ward(); });
  function ward() { if (P.ward <= 0 && P.charge >= 30) { P.charge -= 30; P.ward = 180; } }
  function pick(i) { const s = SHIPS[i]; if (!s || !s.off) return; P.ship = s; P.conj = 0; hud.name.textContent = s.name; hud.maker.textContent = s.maker;
    [...hud.picker.children].forEach((b, j) => b.setAttribute('aria-pressed', String(j === i))); }
  hud.picker.innerHTML = SHIPS.map((s, i) => `<button type="button" data-i="${i}" class="${s.chantry ? 'sp' : ''}">${i + 1} ${s.name}</button>`).join('');
  hud.picker.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pick(+b.dataset.i); b.blur(); } });
  pick(0);

  const toWorld = (s, lx, ly) => { const dx = lx - s.piv[0], dy = ly - s.piv[1], c = Math.cos(P.a), si = Math.sin(P.a); return [P.x + dx * c - dy * si, P.y + dx * si + dy * c]; };
  const dirx = () => Math.sin(P.a), diry = () => -Math.cos(P.a);
  function layerOff(l, t) { const b = l.bob; if (!b) return [0, 0]; const a = t / b.per * TAU + b.ph; return [Math.round(b.ax * Math.sin(a)), Math.round(b.ay * Math.sin(a + .6))]; }

  function drawShip(s, t) {  // into the ship's own canvas, nose up
    const o = s.off, c = o.getContext('2d'); c.clearRect(0, 0, o.width, o.height); c.save(); c.translate(24, 24);
    const thr = P.thrust, burn = .35 + .65 * thr;
    if (s.gems) for (const g of [0, Math.PI]) { const a = P.t * (.012 + .05 * P.charge / 100) + g; if (Math.sin(a) < 0) gemPx(c, s.piv[0] + Math.cos(a) * s.W * .6, s.piv[1] + Math.sin(a) * 6, false); }
    if (s.chantry) { for (const f of s.fx) { if (f.t === 'ring') ring(c, f, t, false); else if (f.t === 'shards') shards(c, f, t, false); else if (f.t === 'ribbon') ribbon(c, f, t); else if (f.t === 'roots') roots(c, f, t); }
      for (const f of s.fx) if (f.t === 'chain') { const l = s.layers.find(l => l.id === f.to), [dx, dy] = layerOff(l, t), ex = f.x + dx, ey = f.ey + dy, n = Math.max(1, Math.round(Math.hypot(ex - f.x, ey - f.y) / 2)); for (let i = 0; i <= n; i++) px(c, f.x + (ex - f.x) * i / n, f.y + (ey - f.y) * i / n, i % 2 ? '#6b4a1e' : '#a8782e'); } }
    for (const e of s.eng) { let dx = 0, dy = 0; if (e.layer) [dx, dy] = layerOff(s.layers.find(l => l.id === e.layer), t); flame(c, e.x + dx, e.y + dy, e.w, e.len * burn); }
    if (s.chantry) { const pulse = .7 + .3 * Math.sin(t / 12); for (const l of s.layers) { if (!l.img) continue; const [dx, dy] = layerOff(l, t); c.drawImage(l.img, dx, dy); if (l.gimg) { c.globalAlpha = pulse; c.drawImage(l.gimg, dx, dy); c.globalAlpha = 1; } }
      for (const f of s.fx) { if (f.t === 'ring') ring(c, f, t, true); else if (f.t === 'shards') shards(c, f, t, true); } }
    else c.drawImage(s.im, 0, 0);
    if (s.gems) for (const g of [0, Math.PI]) { const a = P.t * (.012 + .05 * P.charge / 100) + g; if (Math.sin(a) >= 0) gemPx(c, s.piv[0] + Math.cos(a) * s.W * .6, s.piv[1] + Math.sin(a) * 6, true); }
    if (P.grip && s.eng.length) { const e = s.eng[Math.floor(s.eng.length / 2)]; shape3d(c, SH3.cube, e.x, e.y + 4, 3, t / 5, t / 4, M); }
    c.restore();
  }
  function gemPx(c, X, Y, big) { X = Math.round(X); Y = Math.round(Y); px(c, X, Y, M.w); px(c, X, Y + 1, M.l); px(c, X + 1, Y + 1, M.m); px(c, X, Y + 2, M.m); if (big) { px(c, X + 1, Y, M.l); px(c, X - 1, Y + 1, M.l); px(c, X, Y + 3, M.d); } }

  function spawnWake(s) {
    if (s.wake === 'lift') { for (const [lx, ly] of s.lift) if (rnd() < .5) { const [X, Y] = toWorld(s, lx + (rnd() - .5) * 4, ly); wake.push({k: 'mote', x: X, y: Y, vx: P.vx * .3 - dirx() * .4, vy: P.vy * .3 - diry() * .4, life: 1}); } return; }
    for (const e of s.eng) { const [X, Y] = toWorld(s, e.x + (rnd() - .5) * e.w * .6, e.y + e.len * .8);
      wake.push({k: s.wake, x: X, y: Y, vx: P.vx * .25 - dirx() * .5, vy: P.vy * .25 - diry() * .5, rot: rnd() * TAU, vr: (rnd() - .5) * .2, r: 1.2 + rnd() * 1.8 + e.w / 12, n: rnd() < .5 ? 3 : 4, ring: rnd() < .45, life: 1, a: P.a}); }
  }
  function drawWake(w, X, Y) {
    const col = w.life > .5 ? M.l : M.m, a = w.life;
    if (w.k === 'union') polyN(x, X, Y, w.r, w.n, w.rot, col, a);
    else if (w.k === 'vela') { const c = Math.cos(w.a), s = Math.sin(w.a), L = (u, v) => [X + u * c - v * s, Y + u * s + v * c], p0 = L(-w.r, w.r), p1 = L(0, 0), p2 = L(w.r, w.r); line(x, p0[0], p0[1], p1[0], p1[1], col, a); line(x, p1[0], p1[1], p2[0], p2[1], col, a); }
    else if (w.k === 'bead') { if (w.ring) for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) px(x, X + u, Y + v, col, a); else px(x, X, Y, col, a); }
    else if (w.k === 'red') polyN(x, X, Y, w.r, 3, w.rot, w.life > .5 ? RED.l : RED.m, a, 0);
    else px(x, X, Y, w.life > .6 ? M.w : M.l, a);
  }

  function fire(s, held) {
    const gun = s.gun;
    if (gun === 'mine') { P.conj = held ? 1 : 0; return; }
    if (held) P.conj = Math.min(1, P.conj + .08); else P.conj = Math.max(0, P.conj - .08);
    if (!held || P.conj < .6) return;
    P.fireT--; if (P.fireT > 0) return;
    if (gun === 'bolt') { if (P.charge < 2) return; P.charge -= 2; P.fireT = 9; P.fl = 3;
      for (const m of s.muz) { const [X, Y] = toWorld(s, m[0], m[1] - 3); bolts.push({x: X, y: Y, vx: P.vx + dirx() * 5.5, vy: P.vy + diry() * 5.5, life: 55, a: P.a}); } }
    else if (gun === 'flak') { if (P.charge < 3) return; P.charge -= 3; P.fireT = 14; P.fl = 2;
      for (const m of s.muz) { const [X, Y] = toWorld(s, m[0], m[1] - 3); shells.push({x: X, y: Y, vx: P.vx + dirx() * 3.6, vy: P.vy + diry() * 3.6, fuse: 22}); } }
  }
  function burst(X, Y, n, pal, spd = 1.4) { for (let k = 0; k < n; k++) { const a = k / n * TAU + rnd(); bits.push({x: X, y: Y, vx: Math.cos(a) * spd * (.6 + rnd() * .6), vy: Math.sin(a) * spd * (.6 + rnd() * .6), rot: rnd() * 6, life: 1, pal}); } }
  function hurtRock(r, d) { r.hp -= d; r.hit = 4;
    if (r.hp <= 0) { const i = rocks.indexOf(r); rocks.splice(i, 1); burst(r.x, r.y, 10, {l: '#948a92', m: '#4a4450'}, 1.1);
      const n = r.hum ? 2 + Math.round(r.r / 6) : 0; for (let k = 0; k < n; k++) picks.push({x: r.x + (rnd() - .5) * r.r, y: r.y + (rnd() - .5) * r.r, vx: (rnd() - .5), vy: (rnd() - .5), t: 0});
      if (r.r > 12) for (let k = 0; k < 2; k++) addRock(r.r * .55, r.x + (rnd() - .5) * r.r, r.y + (rnd() - .5) * r.r, r.hum && rnd() < .6);
      if (rocks.length < 20) addRock(8 + rnd() * 14, wrapd(P.x + WORLD / 2), P.y, rnd() < .55); } }
  function hurtFoe(f, d) { f.hp -= d; f.hit = 5; if (f.hp <= 0) { burst(f.x, f.y, 14, RED, 1.6); f.dead = 300; f.hp = 10; f.cx = rnd() * WORLD; f.cy = rnd() * WORLD; } }
  function near(ax, ay, bx, by, r) { return Math.hypot(wrapd(ax - bx), wrapd(ay - by)) < r; }

  function step() {
    const s = P.ship; P.t++;
    let turn = 0, thrust = 0;
    if (keys['arrowleft'] || keys['a']) turn -= 1; if (keys['arrowright'] || keys['d']) turn += 1; if (keys['arrowup'] || keys['w']) thrust = 1;
    const stick = [...pads.values()].find(p => p.ox < innerWidth * .6);
    if (stick) { const dx = stick.x - stick.ox, dy = stick.y - stick.oy, L = Math.hypot(dx, dy); if (L > 8) { const want = Math.atan2(dx, -dy), d = Math.atan2(Math.sin(want - P.a), Math.cos(want - P.a)); turn = Math.max(-1, Math.min(1, d / .25)); thrust = Math.min(1, L / 50); } }
    P.grip = (keys['shift'] || touch.grip) && P.charge > 1;
    P.a += turn * s.turn * (P.grip ? 2.2 : 1);
    P.thrust += (thrust - P.thrust) * .2;
    P.vx += dirx() * s.acc * thrust; P.vy += diry() * s.acc * thrust;
    if (keys['arrowdown'] || keys['s']) { P.vx *= .96; P.vy *= .96; }
    if (P.grip) { P.vx *= .86; P.vy *= .86; P.charge -= .45; }
    const sp = Math.hypot(P.vx, P.vy); if (sp > s.max) { P.vx *= s.max / sp; P.vy *= s.max / sp; }
    P.vx *= .997; P.vy *= .997; P.x = (P.x + P.vx + WORLD) % WORLD; P.y = (P.y + P.vy + WORLD) % WORLD;
    P.charge = Math.min(100, P.charge + .12); if (P.ward > 0) P.ward--; if (P.fl) P.fl--;
    if (thrust > .1 && P.t % 3 === 0) spawnWake(s);
    if (s.wake === 'lift' && P.t % 6 === 0) spawnWake(s);
    const held = keys[' '] || keys['j'] || touch.fire; fire(s, held);
    if (s.gun === 'mine' && held) {  // the Taproot sings a seam: a beam to the first rock, a split circle where it touches
      const [mx, my] = toWorld(s, s.muz[0][0], s.muz[0][1]); let hitR = null, L;
      for (L = 0; L < 90; L += 2) { const X = mx + dirx() * L, Y = my + diry() * L; hitR = rocks.find(r => near(X, Y, r.x, r.y, r.r * .85)); if (hitR) break; }
      P.beam = {x: mx, y: my, L, hit: !!hitR}; if (hitR) { hurtRock(hitR, .35); P.charge = Math.min(100, P.charge + (hitR.hum ? .05 : 0)); }
    } else P.beam = null;
    for (const r of rocks) { r.x = (r.x + r.vx + WORLD) % WORLD; r.y = (r.y + r.vy + WORLD) % WORLD; if (r.hit) r.hit--;
      const dx = wrapd(P.x - r.x), dy = wrapd(P.y - r.y), d = Math.hypot(dx, dy), min = r.r + s.r * .7;
      if (d < min && d > 0) { const nx = dx / d, ny = dy / d, vn = P.vx * nx + P.vy * ny; if (vn < 0) { P.vx -= (P.ward ? 1.6 : 1.3) * vn * nx; P.vy -= (P.ward ? 1.6 : 1.3) * vn * ny; } P.x += nx * (min - d) * .5; P.y += ny * (min - d) * .5; r.vx -= nx * .05; r.vy -= ny * .05; if (P.ward) fx.push({k: 'wardhit', t: 10}); } }
    for (const f of foes) { if (f.dead) { f.dead--; continue; } f.a += .008; const ox = f.x, oy = f.y; f.x = f.cx + Math.cos(f.a) * f.R; f.y = f.cy + Math.sin(f.a) * f.R; f.ang = Math.atan2(f.x - ox, -(f.y - oy)); if (f.hit) f.hit--;
      if (P.t % 4 === 0) wake.push({k: 'red', x: f.x - Math.sin(f.ang) * 22, y: f.y + Math.cos(f.ang) * 22, vx: 0, vy: 0, rot: rnd() * 6, vr: .1, r: 2, life: 1}); }
    for (const b of bolts) { b.x += b.vx; b.y += b.vy; b.life--;
      for (const r of rocks) if (near(b.x, b.y, r.x, r.y, r.r)) { hurtRock(r, 3); b.life = 0; burst(b.x, b.y, 3, M, .8); break; }
      if (b.life > 0) for (const f of foes) if (!f.dead && near(b.x, b.y, f.x, f.y, 18)) { hurtFoe(f, 1); b.life = 0; burst(b.x, b.y, 3, M, .8); break; }
      if (P.t % 3 === 0) wake.push({k: 'union', x: b.x, y: b.y, vx: 0, vy: 0, rot: rnd() * 6, vr: 0, r: 1.5, n: 3, life: .6}); }
    bolts = bolts.filter(b => b.life > 0);
    for (const sh of shells) { sh.x += sh.vx; sh.y += sh.vy; sh.fuse--; const hit = rocks.some(r => near(sh.x, sh.y, r.x, r.y, r.r)) || foes.some(f => !f.dead && near(sh.x, sh.y, f.x, f.y, 18));
      if (hit || sh.fuse <= 0) { sh.fuse = -99; burst(sh.x, sh.y, 8, M, 1.6); for (const r of [...rocks]) if (near(sh.x, sh.y, r.x, r.y, r.r + 14)) hurtRock(r, 4); for (const f of foes) if (!f.dead && near(sh.x, sh.y, f.x, f.y, 30)) hurtFoe(f, 2); } }
    shells = shells.filter(s => s.fuse > -99);
    for (const p of picks) { p.t++; const dx = wrapd(P.x - p.x), dy = wrapd(P.y - p.y), d = Math.hypot(dx, dy);
      if (d < 70) { p.vx += dx / d * .25; p.vy += dy / d * .25; } p.vx *= .95; p.vy *= .95; p.x += p.vx; p.y += p.vy;
      if (d < 12) { p.got = 1; P.charge = Math.min(100, P.charge + 12); P.hum++; fx.push({k: 'gain', t: 14}); } }
    picks = picks.filter(p => !p.got && p.t < 1800);
    for (const w of wake) { w.x += w.vx; w.y += w.vy; w.rot = (w.rot || 0) + (w.vr || 0); w.life -= .02; }
    wake = wake.filter(w => w.life > 0); if (wake.length > 500) wake.splice(0, wake.length - 500);
    for (const b of bits) { b.x += b.vx; b.y += b.vy; b.rot += .25; b.life -= .035; } bits = bits.filter(b => b.life > 0);
    for (const f of fx) f.t--; fx = fx.filter(f => f.t > 0);
  }

  function render() {
    const s = P.ship, cx = VW / 2, cy = VH / 2 + VH * .08, W2 = (wx, wy) => [cx + wrapd(wx - P.x), cy + wrapd(wy - P.y)];
    x.fillStyle = '#070a16'; x.fillRect(0, 0, VW, VH);
    for (const L of stars) for (const st of L) { const k = [.15, .35, .6][st.l], X = ((st.x - P.x * k) % 600 + 600) % 600, Y = ((st.y - P.y * k) % 600 + 600) % 600;
      for (let ox = 0; ox < VW; ox += 600) for (let oy = 0; oy < VH; oy += 600) px(x, X + ox, Y + oy, ['#2a3350', '#3a4560', '#9aa7c7'][st.l]); }
    for (const w of wake) { const [X, Y] = W2(w.x, w.y); if (X > -10 && X < VW + 10 && Y > -10 && Y < VH + 10) drawWake(w, X, Y); }
    for (const r of rocks) { const [X, Y] = W2(r.x, r.y); if (X < -40 || X > VW + 40 || Y < -40 || Y > VH + 40) continue; x.drawImage(r.c, Math.round(X - r.c.width / 2), Math.round(Y - r.c.height / 2)); if (r.hit) px(x, X + (rnd() - .5) * r.r, Y + (rnd() - .5) * r.r, M.w); }
    for (const p of picks) { const [X, Y] = W2(p.x, p.y); gemPx(x, X, Y, true); if ((P.t + p.t) % 30 < 3) px(x, X + 1, Y, PRISM[p.t % 3]); }
    for (const f of foes) { if (f.dead || !foeImg) continue; const [X, Y] = W2(f.x, f.y); if (X < -60 || X > VW + 60 || Y < -60 || Y > VH + 60) continue;
      x.save(); x.translate(Math.round(X), Math.round(Y)); x.rotate(f.ang); flame(x, 0, 24, 8, 7, RFIRE); x.drawImage(foeImg, -33, -36); x.restore();
      polyN(x, X, Y, 26, 3, -P.t / 40, RED.m, .55, (P.t >> 3) % 3); if (f.hit) polyN(x, X, Y, 14, 3, P.t / 5, RED.w, .9); }
    if (P.beam) { const b = P.beam, [X, Y] = W2(b.x, b.y);
      for (let i = 0; i < b.L; i++) px(x, X + dirx() * i, Y + diry() * i, (i + P.t) % 4 ? M.l : '#7fd8ff', .85);
      if (b.hit) { const hx = X + dirx() * b.L, hy = Y + diry() * b.L, r = 6 + Math.sin(P.t / 3); for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; px(x, hx + Math.cos(a) * r, hy + Math.sin(a) * r, k % 5 ? M.l : M.w); }
        const a = P.t / 8; line(x, hx - Math.cos(a) * r * 1.3, hy - Math.sin(a) * r * 1.3, hx + Math.cos(a) * r * 1.3, hy + Math.sin(a) * r * 1.3, M.w); } }
    drawShip(s, P.t);
    x.save(); x.translate(Math.round(cx), Math.round(cy)); x.rotate(P.a); x.drawImage(s.off, -s.piv[0] - 24, -s.piv[1] - 24); x.restore();
    if (s.gun !== 'mine' && P.conj > .05) for (const m of s.muz) { const [wx, wy] = toWorld(s, m[0], m[1] - 3), [X, Y] = W2(wx, wy), r = (s.gun === 'flak' ? 2.6 : 3.6) * P.conj + Math.sin(P.t / 3) * .5 * P.conj;
      shape3d(x, SH3.tet, X, Y, r, P.t / 6, P.t / 4, P.fl ? FLASH : M); px(x, X, Y, P.fl ? M.w : M.l); }
    if (P.ward > 0) { const R = s.r + 12, a = P.ward > 20 ? 1 : P.ward / 20, hit = fx.some(f => f.k === 'wardhit'); const pts = [];
      for (let k = 0; k < 6; k++) { const an = P.t / 60 + k * TAU / 6; pts.push([cx + Math.cos(an) * R, cy + Math.sin(an) * R]); }
      for (let k = 0; k < 6; k++) if ((k + (P.t >> 3)) % 7 !== 0) line(x, pts[k][0], pts[k][1], pts[(k + 1) % 6][0], pts[(k + 1) % 6][1], hit ? M.w : M.l, a * (hit ? 1 : .8));
      pts.forEach((p, k) => px(x, p[0], p[1], PRISM[k % 3], a)); }
    for (const b of bolts) { const [X, Y] = W2(b.x, b.y), dx = Math.sin(b.a), dy = -Math.cos(b.a); for (let k = 0; k < 4; k++) px(x, X - dx * k * 2, Y - dy * k * 2, k ? M.l : M.w, 1 - k * .22); }
    for (const sh of shells) { const [X, Y] = W2(sh.x, sh.y); px(x, X, Y, M.w); px(x, X + 1, Y, M.l); px(x, X, Y + 1, M.m); }
    for (const b of bits) { const [X, Y] = W2(b.x, b.y); polyN(x, X, Y, 2, 3, b.rot, b.life > .5 ? b.pal.l : b.pal.m, b.life); }
    hud.bar.style.width = P.charge.toFixed(1) + '%'; hud.bar.parentNode.classList.toggle('low', P.charge < 20); hud.hum.textContent = P.hum;
  }
  let last = performance.now(), acc = 0;
  function loop(now) { acc += Math.min(100, now - last); last = now; while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; } render(); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
}
boot();
}
