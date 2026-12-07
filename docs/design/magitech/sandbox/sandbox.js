// Magitech flight sandbox v2: fly the concept ships, socket sigils (spells and auras) and fight ships that fight back.
// A concept toy beside the game; nothing here touches the game's code or saves. Design paper: ../runes-and-spells.md.
// Every effect follows art/style/depth-and-shapes.md: real 3D shapes projected to whole pixels, far edges darker and
// behind, rings and orbits pass behind the hull on the far side, palette tones only, still under Reduce motion.
{
const M = {d: '#241a5c', m: '#5a4ae0', l: '#8fa0ff', w: '#eef0ff'};
const V = ['#241a5c', '#3d2fa8', '#5a4ae0', '#8fa0ff', '#c8ceff', '#eef0ff'];  // magic-violet, dark to light (ours)
const R5 = ['#5c0f1e', '#a01a2e', '#d8283c', '#ff7a7a', '#ffe0dc'];            // magic-red (Red Wake)
const G5 = ['#103d1c', '#1d6e30', '#2fae4a', '#8af27a', '#e8ffd8'];            // magic-green (scavengers)
const ICE = ['#1e3a4c', '#3a6a82', '#6ba3b8', '#a9d6e0', '#e6f8fa'];           // ice-rock: the cold of a Stillfield
const RED = {m: '#d8283c', l: '#ff7a7a', w: '#ffe0dc'};
const GREEN = {m: '#2fae4a', l: '#8af27a', w: '#e8ffd8'};
const PRISM = ['#ff9ad5', '#7ff0ff', '#fff3a0'];
const FIRE = ['#eef0ff', '#c8ceff', '#a3a8ff', '#7d6cf0', '#5a4ae0', '#3d2fa8', '#241a5c'];
const RFIRE = ['#ffe0dc', '#ffb0a0', '#ff7a7a', '#d8283c', '#a01a2e', '#5c0f1e'];
const GFIRE = ['#e8ffd8', '#8af27a', '#2fae4a', '#1d6e30', '#103d1c'];
const FLASH = {m: '#8fa0ff', l: '#eef0ff', w: '#eef0ff'};
const TAU = Math.PI * 2, WORLD = 1400, FAR_Z = 0.2;
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]still/.test(window.location.search);
let seed = 99; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const wrapd = d => ((d % WORLD) + WORLD * 1.5) % WORLD - WORLD / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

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

// ---------- sigils: active spells (two buttons) and passive auras ----------
const SIGILS = [
  {id: 'arc', kind: 'spell', name: 'Arc chain', cost: 18, cd: 50, text: 'An ion arc to your target, then on to 3 more ships or missiles. Weaker each jump.'},
  {id: 'seed', kind: 'spell', name: 'Sunseed', cost: 25, cd: 140, text: 'Thrown where your nose points. Grows into a tiny star, pulls ships in, then bursts.'},
  {id: 'fold', kind: 'spell', name: 'Fold', cost: 12, cd: 45, text: 'Jump two ship lengths the way you steer. Shots in the gap miss.'},
  {id: 'still', kind: 'spell', name: 'Stillfield', cost: 20, cd: 330, text: 'A cold bubble ahead of you. Ships inside slow down and fire less.'},
  {id: 'ripple', kind: 'aura', name: 'Ripple ward', ring: 14, text: 'Every hit ripples across your ward. The ripple takes a share of the next hit.'},
  {id: 'swift', kind: 'aura', name: 'Swift', ring: 10, text: 'A little more speed and turn.'},
  {id: 'lode', kind: 'aura', name: 'Lode', ring: 8, text: 'Humstone drifts to you from further off.'},
  {id: 'ember', kind: 'aura', name: 'Ember', ring: 12, text: 'Burns anything that rams you or sits very close. Pops missiles early.'},
  {id: 'mend', kind: 'aura', name: 'Mend', ring: 10, text: 'Slow hull repair when nothing has hit you for a while.'}];
const SIG = Object.fromEntries(SIGILS.map(s => [s.id, s]));
const S = {n: 2, sockets: ['arc', 'ripple', null, null], cost: 'ward'};
const spells = () => S.sockets.slice(0, S.n).filter(id => id && SIG[id].kind === 'spell');
const hasAura = id => S.sockets.slice(0, S.n).includes(id);

// ---------- pixel helpers ----------
function px(x, X, Y, col, a = 1) { if (a <= 0) return; x.globalAlpha = Math.min(1, a); x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y), 1, 1); x.globalAlpha = 1; }
function line(x, x0, y0, x1, y1, col, a = 1, gap = 0) {  // gap > 0: broken, one pixel in every `gap` + 1 left out
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (let i = 0; i < 400; i++) { if (!gap || i % (gap + 1) !== gap) px(x, x0, y0, col, a); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
function polyN(x, cx, cy, r, n, rot, col, a = 1, skip = -1) {
  for (let k = 0; k < n; k++) if (k !== skip) { const a0 = rot + k * TAU / n, a1 = rot + (k + 1) * TAU / n; line(x, cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, col, a); }
}
function circ(x, cx, cy, r, col, a = 1, gap = 0, from = 0, to = TAU) {  // a whole-pixel circle (or arc), optionally broken
  const N = Math.max(12, Math.round(r * 6.5)); let last = '';
  for (let k = 0; k <= N; k++) { const an = from + (to - from) * k / N, X = Math.round(cx + Math.cos(an) * r), Y = Math.round(cy + Math.sin(an) * r), key = X + ',' + Y;
    if (key === last) continue; last = key; if (!gap || k % (gap + 1) !== gap) px(x, X, Y, col, a); }
}
function flame(x, cx, yb, w, len, ramp = FIRE) {
  const r = STILL ? () => .5 : rnd, L = Math.max(1, Math.round(len + r() * 2)), half = w / 2;
  for (let i = 0; i < L; i++) { const f = i / Math.max(1, L - 1), hw = half * (1 - f * .85);
    for (let xx = Math.floor(cx - hw); xx <= Math.ceil(cx + hw); xx++) { const e = Math.abs(xx + .5 - cx) / (hw + .6), k = Math.min(ramp.length - 1, Math.floor(f * 4.5 + e * 2.5 + r() * .8));
      const a = (1 - f) ** .6 * (1 - .3 * e); if (a > .12) px(x, xx, yb + i, ramp[k], a); } }
}
const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

// ---------- 3D solids: modelled in 3D, turned about two axes, projected with a slight perspective ----------
function mkShape(v, faces) {
  const f = faces.map(ix => {
    const c = [0, 0, 0]; for (const i of ix) for (let k = 0; k < 3; k++) c[k] += v[i][k] / ix.length;
    const nl = Math.hypot(c[0], c[1], c[2]), n = c.map(q => q / nl), a0 = v[ix[0]].map((q, k) => q - c[k]), al = Math.hypot(a0[0], a0[1], a0[2]), u = a0.map(q => q / al);
    const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    const ang = i => { const d = v[i].map((q, k) => q - c[k]); return Math.atan2(d[0] * w[0] + d[1] * w[1] + d[2] * w[2], d[0] * u[0] + d[1] * u[1] + d[2] * u[2]); };
    return {ix: [...ix].sort((i, j) => ang(i) - ang(j)), n, c};
  });
  const map = new Map(), e = [];
  f.forEach((F, fi) => { for (let k = 0; k < F.ix.length; k++) { const i = F.ix[k], j = F.ix[(k + 1) % F.ix.length], key = Math.min(i, j) * 64 + Math.max(i, j);
    if (map.has(key)) map.get(key)[3] = fi; else { const ed = [i, j, fi, -1]; map.set(key, ed); e.push(ed); } } });
  return {v, f, e, P: new Float64Array(v.length * 3), vis: new Uint8Array(f.length), lit: new Float64Array(f.length)};
}
const SH = (() => {
  const cubeV = []; for (let i = 0; i < 8; i++) cubeV.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
  const cubeF = []; for (let k = 0; k < 3; k++) for (const s of [-1, 1]) cubeF.push(cubeV.map((p, i) => p[k] === s ? i : -1).filter(i => i >= 0));
  const hexV = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; hexV.push([Math.cos(a), -.75, Math.sin(a)], [Math.cos(a), .75, Math.sin(a)]); }
  const hexF = [[0, 2, 4, 6, 8, 10], [1, 3, 5, 7, 9, 11]]; for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; hexF.push([i * 2, i * 2 + 1, j * 2 + 1, j * 2]); }
  const octV = [[1.25, 0, 0], [-1.25, 0, 0], [0, 1.25, 0], [0, -1.25, 0], [0, 0, 1.25], [0, 0, -1.25]], octF = [];
  for (const a of [0, 1]) for (const b of [2, 3]) for (const c of [4, 5]) octF.push([a, b, c]);
  const tallV = hexV.map(([a, b, c]) => [a, b * 1.6, c]);
  const cryV = [[0, -1.8, 0], [0, 1.3, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], cryF = [];
  for (const a of [0, 1]) for (const [b, c] of [[2, 4], [4, 3], [3, 5], [5, 2]]) cryF.push([a, b, c]);
  return {tall: mkShape(tallV, hexF), cry: mkShape(cryV, cryF), cube: mkShape(cubeV, cubeF), tet: mkShape([[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]], [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]]),
    hex: mkShape(hexV, hexF), oct: mkShape(octV, octF)};
})();
const LX = -.55, LY = -.65, LZ = -.52;  // light from the upper-left, toward the viewer
const R3 = [0, 0, 0];
function rot3(a, b, c, ca, sa, cb, sb) { const y1 = b * ca - c * sa, z1 = b * sa + c * ca; R3[0] = a * cb + z1 * sb; R3[1] = y1; R3[2] = -a * sb + z1 * cb; }
function project(sh, cx, cy, s, ax, ay) {
  const ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(ay), sb = Math.sin(ay), P = sh.P;
  for (let i = 0; i < sh.v.length; i++) { const p = sh.v[i]; rot3(p[0], p[1], p[2], ca, sa, cb, sb); const f = 4 / (4 + R3[2]); P[i * 3] = cx + R3[0] * s * f; P[i * 3 + 1] = cy + R3[1] * s * f; P[i * 3 + 2] = R3[2]; }
  for (let k = 0; k < sh.f.length; k++) { const F = sh.f[k]; rot3(F.c[0], F.c[1], F.c[2], ca, sa, cb, sb); const qx = R3[0], qy = R3[1], qz = R3[2];
    rot3(F.n[0], F.n[1], F.n[2], ca, sa, cb, sb); sh.vis[k] = R3[0] * qx + R3[1] * qy + R3[2] * (qz + 4) < 0 ? 1 : 0; sh.lit[k] = R3[0] * LX + R3[1] * LY + R3[2] * LZ; }
}
// still poses: a fixed three-quarter view under Reduce motion
const pose = (t, ka, kb, ph = 0) => STILL ? [.62 + ph * .1, .78 + ph * .1] : [t * ka + ph, t * kb + ph * 1.7];
// wireframe: far edges first in the mid tone and broken, near edges over them in the light tone, a heart pixel, a glint (ours)
function wire(x, sh, cx, cy, s, ax, ay, T, o = {}) {
  if (s < 3) { px(x, cx, cy, T.hi, o.a ?? 1); return; }
  project(sh, cx, cy, s, ax, ay); const P = sh.P, a = o.a ?? 1;
  for (let pass = 0; pass < 2; pass++) for (let k = 0; k < sh.e.length; k++) {
    if (k === o.skip) continue;
    const [i, j] = sh.e[k], far = (P[i * 3 + 2] + P[j * 3 + 2]) / 2 > FAR_Z; if (far !== (pass === 0)) continue;
    line(x, P[i * 3], P[i * 3 + 1], P[j * 3], P[j * 3 + 1], far ? T.far : T.near, a, far ? 1 : 0);
  }
  if (o.heart !== false) px(x, cx, cy, T.hi, a);
  if (o.glint) { let best = 0; for (let i = 1; i < sh.v.length; i++) if (P[i * 3 + 2] < P[best * 3 + 2]) best = i; px(x, P[best * 3], P[best * 3 + 1], PRISM[(o.glintI ?? 1) % 3], a); }
}
function tri(x, ax, ay, bx, by, cx, cy) {  // fill a triangle on whole pixels (fillStyle set by the caller)
  ax = Math.round(ax); ay = Math.round(ay); bx = Math.round(bx); by = Math.round(by); cx = Math.round(cx); cy = Math.round(cy);
  const ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(ar) < 1) return; const g = ar > 0 ? 1 : -1;
  const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy);
  for (let Y = y0; Y <= y1; Y++) { let run = -1;
    for (let X = x0; X <= x1 + 1; X++) {
      const inside = X <= x1 && g * ((bx - ax) * (Y - ay) - (by - ay) * (X - ax)) >= 0 && g * ((cx - bx) * (Y - by) - (cy - by) * (X - bx)) >= 0 && g * ((ax - cx) * (Y - cy) - (ay - cy) * (X - cx)) >= 0;
      if (inside && run < 0) run = X; else if (!inside && run >= 0) { x.fillRect(run, Y, X - run, 1); run = -1; } } }
}
// solid: flat-toned facets (light facing up-left, mid, dark facing down-right), a light ridge line, a glint (ours)
function solid(x, sh, cx, cy, s, ax, ay, T, o = {}) {
  if (s < 3) { px(x, cx, cy, T[3]); return; }
  project(sh, cx, cy, s, ax, ay); const P = sh.P;
  for (let k = 0; k < sh.f.length; k++) { if (!sh.vis[k]) continue; const ix = sh.f[k].ix, d = sh.lit[k];
    x.fillStyle = d > .45 ? T[2] : d > -.1 ? T[1] : T[0];
    for (let q = 1; q < ix.length - 1; q++) tri(x, P[ix[0] * 3], P[ix[0] * 3 + 1], P[ix[q] * 3], P[ix[q] * 3 + 1], P[ix[q + 1] * 3], P[ix[q + 1] * 3 + 1]); }
  for (const [i, j, fa, fb] of sh.e) { const va = sh.vis[fa], vb = fb >= 0 && sh.vis[fb];
    if (va && vb) line(x, P[i * 3], P[i * 3 + 1], P[j * 3], P[j * 3 + 1], T[3]); else if (va || vb) line(x, P[i * 3], P[i * 3 + 1], P[j * 3], P[j * 3 + 1], o.rim ?? T[1]); }
  if (o.glint) { let best = 0; for (let i = 1; i < sh.v.length; i++) if (P[i * 3 + 2] < P[best * 3 + 2]) best = i; px(x, P[best * 3], P[best * 3 + 1], PRISM[1]); }
}
// a 3D circle of radius r: unit circle in the x-z plane, turned like the solids, far half broken and darker
function ring3(x, cx, cy, r, ax, ay, near, farCol, nearCol, a = 1) {
  const ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(ay), sb = Math.sin(ay), N = Math.max(16, Math.round(r * 6.5));
  for (let k = 0; k < N; k++) { const t = k / N * TAU; rot3(Math.cos(t), 0, Math.sin(t), ca, sa, cb, sb); const far = R3[2] > 0;
    if (far === near || (far && k % 2)) continue; const f = 4 / (4 + R3[2]); px(x, cx + R3[0] * r * f, cy + R3[1] * r * f, far ? farCol : nearCol, a); }
}

// ---------- the ward shell: a sphere round the hull seen from a little south of overhead ----------
const TILT = .45, CT = Math.cos(TILT), ST = Math.sin(TILT);
const SP = {x: 0, y: 0, d: 0};
function sph(X, Y, Z) { SP.x = X; SP.y = Y * CT - Z * ST; SP.d = Y * ST + Z * CT; }  // screen offset (unit) and depth (> 0 is the near side)
const SHELL = (() => {  // a faceted hexagon shell: three hexagon rings and the struts between them (the ward's shape)
  const v = [], e = [];
  for (const [z, r, off] of [[.62, .78, .5], [0, 1, 0], [-.62, .78, .5]]) for (let i = 0; i < 6; i++) { const a = (i + off) * TAU / 6; v.push([Math.cos(a) * r, Math.sin(a) * r, z]); }
  for (let ri = 0; ri < 3; ri++) for (let i = 0; i < 6; i++) e.push([ri * 6 + i, ri * 6 + (i + 1) % 6]);
  for (let i = 0; i < 6; i++) e.push([i, 6 + i], [i, 6 + (i + 1) % 6], [12 + i, 6 + i], [12 + i, 6 + (i + 1) % 6]);
  return {v, e, P: new Float64Array(v.length * 3)};
})();

// ---------- Chantry pieces drawn in the ship's own space (from v1) ----------
const SIDES = {flight: 4, weapon: 3, ward: 6};
function ring(x, f, t, near) {
  const rot = t * .025 * f.spd, N = Math.max(40, Math.round(f.rx * 5));
  for (let k = 0; k < N; k++) { const a = k / N * TAU, back = Math.sin(a) < 0; if (back === near || (k + (t >> 2)) % 9 === 8) continue; px(x, f.x + Math.cos(a) * f.rx, f.y + Math.sin(a) * f.ry, back ? M.m : M.l, back ? .75 : 1); }
  for (let j = 0; j < 12; j++) { const a = rot + j * TAU / 12, back = Math.sin(a) < 0; if (back !== near) px(x, f.x + Math.cos(a) * f.rx * 1.18, f.y + Math.sin(a) * f.ry * 1.18, j % 3 ? (back ? M.m : M.l) : M.w); }
  if (f.job === 'mining') { for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, back = Math.sin(a) < 0; if (back !== near) px(x, f.x + Math.cos(a) * f.rx * .42, f.y + Math.sin(a) * f.ry * .42, back ? M.m : M.l); }
    if (near) { const a = -rot * 1.6; line(x, f.x - Math.cos(a) * f.rx * .8, f.y - Math.sin(a) * f.ry * .8, f.x + Math.cos(a) * f.rx * .8, f.y + Math.sin(a) * f.ry * .8, M.w); } return; }
  const n = SIDES[f.job], Q = []; for (let k = 0; k < n; k++) { const a = -rot * 1.5 + k * TAU / n; Q.push([a, f.x + Math.cos(a) * f.rx * .66, f.y + Math.sin(a) * f.ry * .66]); }
  for (let k = 0; k < n; k++) { const p = Q[k], q = Q[(k + 1) % n], mid = Math.atan2(Math.sin(p[0]) + Math.sin(q[0]), Math.cos(p[0]) + Math.cos(q[0])), back = Math.sin(mid) < 0; if (back !== near) line(x, p[1], p[2], q[1], q[2], back ? M.m : M.l); }
}
function shards(x, f, t, near) {
  for (let k = 0; k < f.n; k++) { const a = t * .02 * f.spd + k * TAU / f.n, back = Math.sin(a) < 0; if (back === near) continue;
    const X = Math.round(f.x + Math.cos(a) * f.rx), Y = Math.round(f.y + Math.sin(a) * f.ry), al = back ? .65 : 1;
    for (const [u, v, c] of [[0, -2, M.w], [-1, -1, M.l], [0, -1, M.w], [1, -1, M.m], [-1, 0, M.l], [0, 0, M.l], [1, 0, M.d], [0, 1, M.m], [0, 2, M.d]]) px(x, X + u, Y + v, c, al); }
}
function ribbon(x, f, t) { for (let i = 0; i < f.len; i++) { const w = Math.sin(i / 4 - t / 9 + f.ph) * (1 + i / f.len * 3), a = 1 - i / f.len; px(x, f.x + w, f.y + i, i % 5 === 3 ? M.l : '#e2d8bc', a); px(x, f.x + w + 1, f.y + i, '#b8ab8c', a * .9); } }
function roots(x, f, t) { f.pts.forEach(([rx, ry], j) => { for (let i = 0; i < f.len; i++) { const X = rx + Math.sin(i / 5 - t / 16 + j * 1.7) * (i / f.len) * 4 + (j - 1.5) * i / f.len * 3; px(x, X, ry + i, i % 3 ? '#4f3624' : '#2e2016', 1 - i / f.len * .6); } }); }

// ---------- rocks and the scavenger hull ----------
function makeRock(r, hum) {
  const Sz = Math.ceil(r * 2 + 4), c = document.createElement('canvas'); c.width = c.height = Sz; const x = c.getContext('2d');
  const k1 = rnd() * 6, k2 = rnd() * 6, cx = Sz / 2, cy = Sz / 2, ramp = ['#2a2630', '#4a4450', '#6e6672', '#948a92'];
  const inside = (X, Y) => { const a = Math.atan2(Y - cy, X - cx), rr = r * (.82 + .1 * Math.sin(a * 3 + k1) + .08 * Math.sin(a * 5 + k2)); return Math.hypot(X - cx, Y - cy) <= rr; };
  for (let Y = 0; Y < Sz; Y++) for (let X = 0; X < Sz; X++) { if (!inside(X + .5, Y + .5)) continue;
    const l = (-(X - cx) - (Y - cy)) / (r * 1.4) + (rnd() - .5) * .35; px(x, X, Y, ramp[Math.max(0, Math.min(3, Math.round(1.4 + l * 1.6)))]); }
  for (let Y = 0; Y < Sz; Y++) for (let X = 0; X < Sz; X++) if (!inside(X + .5, Y + .5) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => inside(X + u + .5, Y + v + .5))) px(x, X, Y, '#0a0b14');
  if (hum) { let X = cx - r * .5, Y = cy + (rnd() - .5) * r * .6; const a = (rnd() - .5) * 1.2;
    for (let i = 0; i < r * 1.1; i++) { X += Math.cos(a); Y += Math.sin(a) + (rnd() - .5) * .8; if (inside(X, Y)) { px(x, X, Y, i % 4 ? M.l : M.w); if (inside(X, Y + 1)) px(x, X, Y + 1, M.m); } } }
  return c;
}
function makeScav() {  // a small salvage skiff, nose up: green hull, rusty grab prongs, lit from the upper-left
  const W = 23, H = 25, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), cx = 11, cy = 13;
  const HULL = ['#253c35', '#41634a', '#6d9257', '#a8c56a', '#e2e7a0'], RUST = ['#3b1f1e', '#6b2f27', '#9c4630', '#c96f3f', '#e9a66a'];
  const body = (X, Y) => ((X - cx) / 5.5) ** 2 + ((Y - cy - 1) / 7) ** 2 <= 1 || (Y >= 19 && Y <= 21 && Math.abs(X - cx) <= 2);
  const prong = (X, Y) => (Y >= 2 && Y <= 13 && Math.abs(Math.abs(X - cx) - 7 + (Y - 2) * .12) <= .9) || (Y >= 11 && Y <= 12 && Math.abs(X - cx) <= 7);
  const kind = (X, Y) => body(X, Y) ? 1 : prong(X, Y) ? 2 : 0;
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { const k = kind(X, Y); if (!k) continue; const R = k === 1 ? HULL : RUST;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => !kind(X + u, Y + v));
    const l = (-(X - cx) - (Y - cy)) / 9; px(x, X, Y, edge ? R[0] : R[clamp(Math.round(2 + l * 1.6), 1, 4)]); }
  px(x, cx, cy - 2, G5[2]); px(x, cx, cy - 3, G5[3]); px(x, cx - 1, cy - 2, G5[1]);
  return c;
}

async function boot() {
  const cv = document.getElementById('game'), x = cv.getContext('2d');
  const $ = id => document.getElementById(id);
  const hud = {name: $('hName'), maker: $('hMaker'), hull: $('bHull'), ward: $('bWard'), bar: $('hBar'), magicRow: $('rowMagic'), ring: $('bRing'), ringN: $('hRing'), hum: $('hHum'), picker: $('picker'), msg: $('msg')};
  const CH = Object.fromEntries((window.CHANTRY || []).map(s => [s.id, s]));
  for (const s of SHIPS) {
    if (s.chantry) { const d = CH[s.id]; if (!d) continue; s.W = d.W; s.H = d.H; s.fx = d.fx; s.layers = await Promise.all(d.layers.map(async l => ({...l, img: await load(l.src), gimg: l.glow ? await load(l.glow) : null})));
      s.eng = d.fx.filter(f => f.t === 'flame').map(f => ({x: f.x, y: f.y, w: f.w, len: f.len, layer: f.layer})); }
    else { s.im = await load(s.img); if (!s.im) continue; s.W = s.im.width; s.H = s.im.height; s.eng = s.eng.map(([a, b, y]) => ({x: (a + b + 1) / 2, y, w: b - a + 1, len: b - a > 8 ? 9 : 6})); }
    s.off = document.createElement('canvas'); s.off.width = s.W + 48; s.off.height = s.H + 48;
    // the hull's outline (for the Fold ghost) and its reach from the pivot (for shells and orbits)
    const flat = document.createElement('canvas'); flat.width = s.W; flat.height = s.H; const fc = flat.getContext('2d');
    if (s.chantry) { for (const l of s.layers) if (l.img) fc.drawImage(l.img, 0, 0); } else fc.drawImage(s.im, 0, 0);
    s.flat = flat; s.outline = []; s.hullR = s.r + 8;
    try { const D = fc.getImageData(0, 0, s.W, s.H).data, A = (X, Y) => X >= 0 && Y >= 0 && X < s.W && Y < s.H && D[(Y * s.W + X) * 4 + 3] > 40; const ds = [];
      for (let Y = 0; Y < s.H; Y++) for (let X = 0; X < s.W; X++) if (A(X, Y)) { ds.push(Math.hypot(X - s.piv[0], Y - s.piv[1])); if (!A(X + 1, Y) || !A(X - 1, Y) || !A(X, Y + 1) || !A(X, Y - 1)) s.outline.push(X - s.piv[0], Y - s.piv[1]); }
      ds.sort((a, b) => a - b); if (ds.length) s.hullR = ds[Math.floor(ds.length * .9)]; } catch { s.outline = []; }
  }
  const foeImg = await load('jackal-body.png'), scavImg = makeScav();

  let scale = 2, VW = 320, VH = 240;
  function fit() { const w = cv.clientWidth, h = cv.clientHeight; scale = Math.max(2, Math.min(4, Math.round(Math.min(w, h) / 260))); VW = Math.ceil(w / scale); VH = Math.ceil(h / scale); cv.width = VW; cv.height = VH; x.imageSmoothingEnabled = false; }
  const ro = new ResizeObserver(fit); ro.observe(cv); fit();

  const stars = [0, 1, 2].map(l => Array.from({length: 90}, () => ({x: rnd() * 600, y: rnd() * 600, l})));
  let rocks = [], bolts = [], shells = [], bits = [], wake = [], picks = [], fx = [], ebolts = [], missiles = [], arcs = [], seeds = [], fields = [], ghosts = [], ripples = [];
  function addRock(r, X, Y, hum) { rocks.push({x: X ?? rnd() * WORLD, y: Y ?? rnd() * WORLD, r, hp: r * 1.2, hum, vx: (rnd() - .5) * .3, vy: (rnd() - .5) * .3, c: makeRock(r, hum), hit: 0}); }
  for (let i = 0; i < 26; i++) addRock(8 + rnd() * 14, null, null, rnd() < .55);

  const P = {ship: SHIPS[0], x: WORLD / 2, y: WORLD / 2, vx: 0, vy: 0, a: 0, charge: 100, hum: 0, bubble: 0, fireT: 0, conj: 0, fl: 0, t: 0, thrust: 0, grip: false,
    hull: 100, ward: 100, quiet: 999, wait: 0, inv: 0, rip: 0, down: 0, cd: {}, lock: null, cast: 0, mendT: 0, paused: false};
  const foes = [];
  function mkFoe(kind, X, Y) { const red = kind === 'red';
    return {kind, x: X, y: Y, hx: X, hy: Y, vx: 0, vy: 0, ang: 0, hp: red ? 10 : 6, max: red ? 10 : 6, hit: 0, dead: 0, stun: 0, slow: 0, R: red ? 95 + rnd() * 40 : 125, orb: rnd() * TAU, dir: rnd() < .5 ? 1 : -1,
      fireT: 60 + rnd() * 80, misT: 200, ram: 0, ramT: 300 + rnd() * 200, r: red ? 18 : 10}; }
  foes.push(mkFoe('red', WORLD / 2 + 150, WORLD / 2 - 190), mkFoe('red', WORLD / 2 - 260, WORLD / 2 - 120), mkFoe('red', rnd() * WORLD, rnd() * WORLD));
  foes[0].launcher = true;
  foes.push(mkFoe('green', WORLD / 2 + 230, WORLD / 2 + 160), mkFoe('green', rnd() * WORLD, rnd() * WORLD), mkFoe('green', rnd() * WORLD, rnd() * WORLD));

  // ---------- input ----------
  const keys = {}; const touch = {stick: null, fire: false, grip: false};
  addEventListener('keydown', e => {
    if (e.target && e.target.closest && e.target.closest('.sheet') && e.key !== 'Escape' && e.key.toLowerCase() !== 'i') return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    const k = e.key.toLowerCase(); keys[k] = true; if (e.repeat) return;
    if (k === 'i') togglePanel(); else if (k === 'escape') togglePanel(false);
    if (panelOpen) return;
    if (k === 'e') hexWard(); else if (k === 'q') cast(0); else if (k === 'r') cast(1); else if (k === 't') cycleLock();
    if (/^[1-9]$/.test(e.key)) pick(+e.key - 1);
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  const pads = new Map();
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pads.set(e.pointerId, {ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, t: performance.now()}); });
  cv.addEventListener('pointermove', e => { const p = pads.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; } });
  const up = e => { const p = pads.get(e.pointerId); pads.delete(e.pointerId);
    if (p && Math.hypot(p.x - p.ox, p.y - p.oy) < 10 && performance.now() - p.t < 350) tapLock(e.clientX, e.clientY); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => pads.delete(e.pointerId));
  const hold = (id, k) => { const b = $(id); if (!b) return; const on = e => { e.preventDefault(); touch[k] = true; b.classList.add('on'); }, off = () => { touch[k] = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off); };
  hold('bFire', 'fire'); hold('bGrip', 'grip');
  $('bHex').addEventListener('pointerdown', e => { e.preventDefault(); hexWard(); });
  $('sQ').addEventListener('pointerdown', e => { e.preventDefault(); cast(0); });
  $('sR').addEventListener('pointerdown', e => { e.preventDefault(); cast(1); });
  for (const b of document.querySelectorAll('[data-cost]')) b.addEventListener('click', () => setCost(b.dataset.cost));
  function setCost(c) { S.cost = c; for (const b of document.querySelectorAll('[data-cost]')) b.setAttribute('aria-pressed', String(b.dataset.cost === c)); hud.magicRow.hidden = c !== 'bar'; toast(c === 'ward' ? 'Spells now spend ward' : 'Spells now spend the magic bar'); }
  let msgT = 0;
  function toast(t) { hud.msg.textContent = t; hud.msg.classList.add('show'); msgT = 110; }

  // the pool spells draw from: the ward bar (one bar) or a separate magic bar
  const pool = () => S.cost === 'ward' ? P.ward : P.charge;
  function spend(n) { if (S.cost === 'ward') { P.ward -= n; P.wait = 45; } else P.charge -= n; }
  function gain(n) { if (S.cost === 'ward') P.ward = Math.min(100, P.ward + n); else P.charge = Math.min(100, P.charge + n); }
  function hexWard() { if (P.bubble <= 0 && pool() >= 30) { spend(30); P.bubble = 180; } else if (P.bubble <= 0) toast(`Hexagon ward needs 30 ${S.cost === 'ward' ? 'ward' : 'magic'}`); }
  function pick(i) { const s = SHIPS[i]; if (!s || !s.off) return; P.ship = s; P.conj = 0; hud.name.textContent = s.name; hud.maker.textContent = s.maker;
    [...hud.picker.children].forEach((b, j) => b.setAttribute('aria-pressed', String(j === i))); if (panelOpen) renderPanel(); }
  hud.picker.innerHTML = SHIPS.map((s, i) => `<button type="button" data-i="${i}" class="${s.chantry ? 'sp' : ''}">${i + 1} ${s.name}</button>`).join('');
  hud.picker.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { pick(+b.dataset.i); b.blur(); } });

  const toWorld = (s, lx, ly) => { const dx = lx - s.piv[0], dy = ly - s.piv[1], c = Math.cos(P.a), si = Math.sin(P.a); return [P.x + dx * c - dy * si, P.y + dx * si + dy * c]; };
  const dirx = () => Math.sin(P.a), diry = () => -Math.cos(P.a);
  const dist = (ax, ay, bx, by) => Math.hypot(wrapd(ax - bx), wrapd(ay - by));
  function near(ax, ay, bx, by, r) { return dist(ax, ay, bx, by) < r; }
  function layerOff(l, t) { const b = l.bob; if (!b || STILL) return [0, 0]; const a = t / b.per * TAU + b.ph; return [Math.round(b.ax * Math.sin(a)), Math.round(b.ay * Math.sin(a + .6))]; }
  const targets = () => foes.filter(f => !f.dead).concat(missiles);
  const alive = q => q && (q.kind === 'missile' ? missiles.includes(q) : !q.dead);
  function cycleLock() { const T = targets().filter(q => dist(q.x, q.y, P.x, P.y) < 320).sort((a, b) => dist(a.x, a.y, P.x, P.y) - dist(b.x, b.y, P.x, P.y));
    if (!T.length) { P.lock = null; return; } const i = T.indexOf(P.lock); P.lock = T[(i + 1) % T.length]; }
  function tapLock(cx0, cy0) { const sx = cx0 / scale, sy = cy0 / scale, wx = P.x + sx - VW / 2, wy = P.y + sy - (VH / 2 + VH * .08);
    let best = null, bd = 26; for (const q of targets()) { const d = dist(q.x, q.y, wx, wy); if (d < bd) { bd = d; best = q; } } if (best) P.lock = best; }

  // ---------- spells ----------
  function cast(slot) {
    if (P.down || P.paused) return;
    const id = spells()[slot]; if (!id) { togglePanel(true); return; }
    const g = SIG[id]; if ((P.cd[id] || 0) > 0) return;
    if (pool() < g.cost) { toast(`${g.name} needs ${g.cost} ${S.cost === 'ward' ? 'ward' : 'magic'}`); return; }
    let ok = false;
    if (id === 'arc') ok = arcChain(); else if (id === 'seed') ok = sunseed(); else if (id === 'fold') ok = fold(); else if (id === 'still') ok = stillfield();
    if (ok) { spend(g.cost); P.cd[id] = g.cd; P.cast = 10; }
  }
  function arcChain() {
    const T = targets(); let first = alive(P.lock) && dist(P.lock.x, P.lock.y, P.x, P.y) < 270 ? P.lock : null;
    if (!first) { let bs = 1e9; for (const q of T) { const dx = wrapd(q.x - P.x), dy = wrapd(q.y - P.y), d = Math.hypot(dx, dy); if (d > 240) continue;
      const sc = d * (1.7 - .7 * (dx * dirx() + dy * diry()) / (d || 1)); if (sc < bs) { bs = sc; first = q; } } }
    if (!first) { toast('No target in reach'); return false; }
    const chain = [first]; for (let j = 1; j < 4; j++) { const c = chain[j - 1]; let nb = null, nd = 150;
      for (const q of T) { if (chain.includes(q)) continue; const d = dist(q.x, q.y, c.x, c.y); if (d < nd) { nd = d; nb = q; } } if (!nb) break; chain.push(nb); }
    const [mx, my] = toWorld(P.ship, P.ship.muz[0][0], P.ship.muz[0][1] - 3);
    arcs.push({nodes: [{x: mx, y: my, ref: null}].concat(chain.map(q => ({x: q.x, y: q.y, ref: q}))), age: 0, done: 0, sd: rnd() * 100});
    return true;
  }
  function sunseed() { const [mx, my] = toWorld(P.ship, P.ship.muz[0][0], P.ship.muz[0][1] - 4);
    seeds.push({x: mx, y: my, vx: P.vx * .6 + dirx() * 2.7, vy: P.vy * .6 + diry() * 2.7, age: 0, col: 0, g: 0}); return true; }
  function fold() {
    let ang = P.a; const st = [...pads.values()].find(p => p.ox < innerWidth * .6);
    if (st && Math.hypot(st.x - st.ox, st.y - st.oy) > 8) ang = Math.atan2(st.x - st.ox, -(st.y - st.oy));
    else if (keys['arrowleft'] || keys['a']) ang = P.a - Math.PI / 2; else if (keys['arrowright'] || keys['d']) ang = P.a + Math.PI / 2; else if (keys['arrowdown'] || keys['s']) ang = P.a + Math.PI;
    const L = Math.max(80, P.ship.hullR * 4);
    ghosts.push({x: P.x, y: P.y, a: P.a, s: P.ship, age: 0, tx: P.x + Math.sin(ang) * L, ty: P.y - Math.cos(ang) * L});
    P.x = (P.x + Math.sin(ang) * L + WORLD) % WORLD; P.y = (P.y - Math.cos(ang) * L + WORLD) % WORLD; P.inv = 14;
    fx.push({k: 'unfold', x: P.x, y: P.y, age: 0, life: 10}); return true;
  }
  function stillfield() {
    const mt = []; for (let i = 0; i < 18; i++) { const u = rnd() * 2 - 1, th = rnd() * TAU, rr = Math.cbrt(rnd()) * .85, q = Math.sqrt(1 - u * u); mt.push([Math.cos(th) * q * rr, u * rr, Math.sin(th) * q * rr]); }
    fields.push({x: P.x + dirx() * 85, y: P.y + diry() * 85, age: 0, life: 330, R: 74, mt}); return true;
  }

  // ---------- hits on the player ----------
  function hitPlayer(dmg, fx0, fy0) {
    if (P.down || P.inv > 0) return;
    const dx = wrapd(fx0 - P.x), dy = wrapd(fy0 - P.y), L = Math.hypot(dx, dy) || 1;
    if (P.bubble > 0) { fx.push({k: 'wardhit', age: 0, life: 10}); return; }
    if (hasAura('ripple')) { dmg *= 1 - P.rip; P.rip = .3; addRipple(dx / L, dy / L); }
    else fx.push({k: 'spark', ux: dx / L, uy: dy / L, age: 0, life: 6});
    const a = Math.min(P.ward, dmg); P.ward -= a; P.hull -= dmg - a; P.quiet = 0;
    if (P.hull <= 0) { P.down = 70; burst(P.x, P.y, 22, M, 2); burst(P.x, P.y, 10, {l: V[5], m: V[3]}, 1.2); toast('Hull down. Patched up, have another go.'); ebolts = []; missiles = []; }
  }
  function addRipple(ux, uy) {  // the impact point on the near side of the shell, straight out toward the shot
    const sx = ux * .92, sy = uy * .92, q = Math.sqrt(Math.max(.0001, 1 - sx * sx)), b = Math.acos(clamp(sy / q, -1, 1)) - TILT;
    const p0 = [sx, q * Math.cos(b), q * Math.sin(b)], h = Math.abs(p0[2]) < .9 ? [0, 0, 1] : [1, 0, 0];
    let u = [p0[1] * h[2] - p0[2] * h[1], p0[2] * h[0] - p0[0] * h[2], p0[0] * h[1] - p0[1] * h[0]]; const ul = Math.hypot(u[0], u[1], u[2]); u = u.map(c => c / ul);
    const w = [p0[1] * u[2] - p0[2] * u[1], p0[2] * u[0] - p0[0] * u[2], p0[0] * u[1] - p0[1] * u[0]];
    if (ripples.length > 5) ripples.shift(); ripples.push({p0, u, w, age: 0});
  }

  // ---------- drawing the player's ship ----------
  function drawShip(s, t) {  // into the ship's own canvas, nose up
    const o = s.off, c = o.getContext('2d'); c.clearRect(0, 0, o.width, o.height); c.save(); c.translate(24, 24);
    const burn = .35 + .65 * P.thrust, gt = STILL ? 40 : P.t;
    if (s.gems) for (const g of [0, Math.PI]) { const a = gt * (.012 + .05 * P.charge / 100) + g; if (Math.sin(a) < 0) gemPx(c, s.piv[0] + Math.cos(a) * s.W * .6, s.piv[1] + Math.sin(a) * 6, false); }
    if (s.chantry) { for (const f of s.fx) { if (f.t === 'ring') ring(c, f, t, false); else if (f.t === 'shards') shards(c, f, t, false); else if (f.t === 'ribbon') ribbon(c, f, t); else if (f.t === 'roots') roots(c, f, t); }
      for (const f of s.fx) if (f.t === 'chain') { const l = s.layers.find(l => l.id === f.to), [dx, dy] = layerOff(l, t), ex = f.x + dx, ey = f.ey + dy, n = Math.max(1, Math.round(Math.hypot(ex - f.x, ey - f.y) / 2)); for (let i = 0; i <= n; i++) px(c, f.x + (ex - f.x) * i / n, f.y + (ey - f.y) * i / n, i % 2 ? '#6b4a1e' : '#a8782e'); } }
    for (const e of s.eng) { let dx = 0, dy = 0; if (e.layer) [dx, dy] = layerOff(s.layers.find(l => l.id === e.layer), t); flame(c, e.x + dx, e.y + dy, e.w, e.len * burn); }
    if (s.chantry) { const pulse = STILL ? 1 : .7 + .3 * Math.sin(t / 12); for (const l of s.layers) { if (!l.img) continue; const [dx, dy] = layerOff(l, t); c.drawImage(l.img, dx, dy); if (l.gimg) { c.globalAlpha = pulse; c.drawImage(l.gimg, dx, dy); c.globalAlpha = 1; } }
      for (const f of s.fx) { if (f.t === 'ring') ring(c, f, t, true); else if (f.t === 'shards') shards(c, f, t, true); } }
    else c.drawImage(s.im, 0, 0);
    if (s.gems) for (const g of [0, Math.PI]) { const a = gt * (.012 + .05 * P.charge / 100) + g; if (Math.sin(a) >= 0) gemPx(c, s.piv[0] + Math.cos(a) * s.W * .6, s.piv[1] + Math.sin(a) * 6, true); }
    if (P.grip && s.eng.length) { const e = s.eng[Math.floor(s.eng.length / 2)], [ax, ay] = pose(t, .2, .25); wire(c, SH.cube, e.x, e.y + 4, 3, ax, ay, {far: V[2], near: V[3], hi: V[5]}); }
    c.restore();
  }
  function gemPx(c, X, Y, big) { X = Math.round(X); Y = Math.round(Y); px(c, X, Y, M.w); px(c, X, Y + 1, M.l); px(c, X + 1, Y + 1, M.m); px(c, X, Y + 2, M.m); if (big) { px(c, X + 1, Y, M.l); px(c, X - 1, Y + 1, M.l); px(c, X, Y + 3, M.d); } }
  function crystal(c, X, Y, far, glint, t, k) {  // a small turning crystal (a 3D bipyramid); a tone darker and smaller on the far side
    const [ax, ay] = pose(t, .031 + k * .007, .047, k);
    solid(c, SH.cry, Math.round(X), Math.round(Y), far ? 3 : 3.6, ax * .35 + .3, ay, far ? [V[0], V[1], V[2], V[2]] : [V[2], V[3], V[4], V[5]], {glint: glint && !far, rim: far ? V[1] : V[2]});
  }
  function spawnWake(s) {
    if (s.wake === 'lift') { for (const [lx, ly] of s.lift) if (rnd() < .5) { const [X, Y] = toWorld(s, lx + (rnd() - .5) * 4, ly); wake.push({k: 'mote', x: X, y: Y, vx: P.vx * .3 - dirx() * .4, vy: P.vy * .3 - diry() * .4, life: 1}); } return; }
    for (const e of s.eng) { if (STILL && rnd() < .5) continue; const [X, Y] = toWorld(s, e.x + (rnd() - .5) * e.w * .6, e.y + e.len * .8);
      wake.push({k: s.wake, x: X, y: Y, vx: P.vx * .25 - dirx() * .5, vy: P.vy * .25 - diry() * .5, rot: rnd() * TAU, vr: (rnd() - .5) * .2, r: 1.2 + rnd() * 1.8 + e.w / 12, n: rnd() < .5 ? 3 : 4, ring: rnd() < .45, life: 1, a: P.a}); }
  }
  function drawWake(w, X, Y) {
    const col = w.life > .5 ? M.l : M.m, a = w.life;
    if (w.k === 'union') polyN(x, X, Y, w.r, w.n, w.rot, col, a);
    else if (w.k === 'vela') { const c = Math.cos(w.a), s = Math.sin(w.a), L = (u, v) => [X + u * c - v * s, Y + u * s + v * c], p0 = L(-w.r, w.r), p1 = L(0, 0), p2 = L(w.r, w.r); line(x, p0[0], p0[1], p1[0], p1[1], col, a); line(x, p1[0], p1[1], p2[0], p2[1], col, a); }
    else if (w.k === 'bead') { if (w.ring) for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) px(x, X + u, Y + v, col, a); else px(x, X, Y, col, a); }
    else if (w.k === 'red') polyN(x, X, Y, w.r, 3, w.rot, w.life > .5 ? RED.l : RED.m, a, 0);
    else if (w.k === 'green') { px(x, X, Y, w.life > .5 ? GREEN.l : GREEN.m, a); if (w.life > .6) px(x, X + 1, Y, G5[1], a); }
    else if (w.k === 'swift') { const c = w.life > .66 ? V[4] : w.life > .33 ? V[3] : V[2]; px(x, X, Y, c); if (w.life > .5) { px(x, X + 1, Y, V[2]); px(x, X, Y + 1, V[2]); px(x, X + 1, Y + 1, V[1]); } }
    else px(x, X, Y, w.life > .6 ? M.w : M.l, a);
  }

  function fire(s, held) {
    const gun = s.gun;
    if (gun === 'mine') { P.conj = held ? 1 : 0; return; }
    if (held) P.conj = Math.min(1, P.conj + .08); else P.conj = Math.max(0, P.conj - .08);
    if (!held || P.conj < .6) return;
    P.fireT--; if (P.fireT > 0) return;
    if (gun === 'bolt') { P.fireT = 9; P.fl = 3;
      for (const m of s.muz) { const [X, Y] = toWorld(s, m[0], m[1] - 3); bolts.push({x: X, y: Y, vx: P.vx + dirx() * 5.5, vy: P.vy + diry() * 5.5, life: 55, a: P.a}); } }
    else if (gun === 'flak') { P.fireT = 14; P.fl = 2;
      for (const m of s.muz) { const [X, Y] = toWorld(s, m[0], m[1] - 3); shells.push({x: X, y: Y, vx: P.vx + dirx() * 3.6, vy: P.vy + diry() * 3.6, fuse: 22}); } }
  }
  function burst(X, Y, n, pal, spd = 1.4) { for (let k = 0; k < n; k++) { const a = k / n * TAU + rnd(); bits.push({x: X, y: Y, vx: Math.cos(a) * spd * (.6 + rnd() * .6), vy: Math.sin(a) * spd * (.6 + rnd() * .6), rot: rnd() * 6, life: 1, pal}); } }
  function hurtRock(r, d) { r.hp -= d; r.hit = 4;
    if (r.hp <= 0) { const i = rocks.indexOf(r); if (i < 0) return; rocks.splice(i, 1); burst(r.x, r.y, 10, {l: '#948a92', m: '#4a4450'}, 1.1);
      const n = r.hum ? 2 + Math.round(r.r / 6) : 0; for (let k = 0; k < n; k++) picks.push({x: r.x + (rnd() - .5) * r.r, y: r.y + (rnd() - .5) * r.r, vx: (rnd() - .5), vy: (rnd() - .5), t: 0});
      if (r.r > 12) for (let k = 0; k < 2; k++) addRock(r.r * .55, r.x + (rnd() - .5) * r.r, r.y + (rnd() - .5) * r.r, r.hum && rnd() < .6);
      if (rocks.length < 20) addRock(8 + rnd() * 14, wrapd(P.x + WORLD / 2), P.y, rnd() < .55); } }
  function hurt(q, d) {  // a foe or a missile
    if (q.kind === 'missile') { q.hp -= d; if (q.hp <= 0) boom(q, false); return; }
    if (q.dead) return; q.hp -= d; q.hit = 5;
    if (q.hp <= 0) { burst(q.x, q.y, 14, q.kind === 'red' ? RED : GREEN, 1.6); q.dead = q.kind === 'red' ? 330 : 380; if (P.lock === q) P.lock = null; }
  }
  function boom(m, onShip) { const i = missiles.indexOf(m); if (i < 0) return; missiles.splice(i, 1); burst(m.x, m.y, 8, RED, 1.3); fx.push({k: 'boom', x: m.x, y: m.y, age: 0, life: 12}); if (P.lock === m) P.lock = null;
    if (onShip) hitPlayer(12, m.x, m.y); }
  function respawn(f) { const a = rnd() * TAU, d = 360 + rnd() * 80; f.x = (P.x + Math.cos(a) * d + WORLD) % WORLD; f.y = (P.y + Math.sin(a) * d + WORLD) % WORLD; f.hx = f.x; f.hy = f.y; f.vx = f.vy = 0; f.hp = f.max; f.stun = f.slow = 0; }
  function inField(X, Y) { for (const F of fields) if (F.age > 6 && F.age < F.life - 6 && near(X, Y, F.x, F.y, F.R)) return true; return false; }

  // ---------- simulation ----------
  function step() {
    const s = P.ship; P.t++;
    for (const id in P.cd) if (P.cd[id] > 0) P.cd[id]--;
    if (P.cast) P.cast--; if (P.inv) P.inv--; if (P.wait) P.wait--; if (msgT && --msgT === 0) hud.msg.classList.remove('show');
    P.quiet++;
    if (P.down) { P.down--; if (!P.down) { P.hull = 100; P.ward = 100; P.charge = 100; P.inv = 90; P.vx = P.vy = 0; } }
    let turn = 0, thrust = 0;
    if (keys['arrowleft'] || keys['a']) turn -= 1; if (keys['arrowright'] || keys['d']) turn += 1; if (keys['arrowup'] || keys['w']) thrust = 1;
    const stick = [...pads.values()].find(p => p.ox < innerWidth * .6);
    if (stick) { const dx = stick.x - stick.ox, dy = stick.y - stick.oy, L = Math.hypot(dx, dy); if (L > 8) { const want = Math.atan2(dx, -dy), d = Math.atan2(Math.sin(want - P.a), Math.cos(want - P.a)); turn = Math.max(-1, Math.min(1, d / .25)); thrust = Math.min(1, L / 50); } }
    if (P.down) { turn = 0; thrust = 0; }
    const swift = hasAura('swift') ? 1.15 : 1;
    P.grip = (keys['shift'] || touch.grip) && pool() > 1 && !P.down;
    P.a += turn * s.turn * swift * (P.grip ? 2.2 : 1);
    P.thrust += (thrust - P.thrust) * .2;
    P.vx += dirx() * s.acc * swift * thrust; P.vy += diry() * s.acc * swift * thrust;
    if (keys['arrowdown'] || keys['s']) { P.vx *= .96; P.vy *= .96; }
    if (P.grip) { P.vx *= .86; P.vy *= .86; spend(.45); P.wait = Math.max(P.wait, 20); }
    const sp = Math.hypot(P.vx, P.vy), mx = s.max * swift; if (sp > mx) { P.vx *= mx / sp; P.vy *= mx / sp; }
    P.vx *= .997; P.vy *= .997; P.x = (P.x + P.vx + WORLD) % WORLD; P.y = (P.y + P.vy + WORLD) % WORLD;
    // bars: the magic bar refills slowly; the ward refills after a quiet spell; Mend patches the hull when nothing has hit you for a while
    P.charge = Math.min(100, P.charge + .12); if (P.quiet > 90 && !P.wait) P.ward = Math.min(100, P.ward + .2);
    P.mending = hasAura('mend') && P.quiet > 240 && P.hull < 100 && !P.down; if (P.mending) P.hull = Math.min(100, P.hull + .05);
    if (P.rip > 0) P.rip = Math.max(0, P.rip - .002);
    if (P.bubble > 0) P.bubble--; if (P.fl) P.fl--;
    if (thrust > .1 && P.t % 3 === 0) spawnWake(s);
    if (s.wake === 'lift' && P.t % 6 === 0) spawnWake(s);
    if (hasAura('swift') && thrust > .1 && P.t % 5 === 0 && !STILL) for (const sd of [-1, 1]) { const [X, Y] = toWorld(s, s.piv[0] + sd * s.W * .22, s.H - 4); wake.push({k: 'swift', x: X, y: Y, vx: P.vx * .3 - dirx() * .6, vy: P.vy * .3 - diry() * .6, life: 1}); }
    const held = (keys[' '] || keys['j'] || touch.fire) && !P.down; fire(s, held);
    if (s.gun === 'mine' && held) {  // the Taproot sings a seam: a beam to the first rock, a split circle where it touches
      const [mx2, my2] = toWorld(s, s.muz[0][0], s.muz[0][1]); let hitR = null, L;
      for (L = 0; L < 90; L += 2) { const X = mx2 + dirx() * L, Y = my2 + diry() * L; hitR = rocks.find(r => near(X, Y, r.x, r.y, r.r * .85)); if (hitR) break; }
      P.beam = {x: mx2, y: my2, L, hit: !!hitR}; if (hitR) { hurtRock(hitR, .35); P.charge = Math.min(100, P.charge + (hitR.hum ? .05 : 0)); }
    } else P.beam = null;
    const hr = s.hullR;
    for (const r of rocks) { r.x = (r.x + r.vx + WORLD) % WORLD; r.y = (r.y + r.vy + WORLD) % WORLD; if (r.hit) r.hit--;
      const dx = wrapd(P.x - r.x), dy = wrapd(P.y - r.y), d = Math.hypot(dx, dy), min = r.r + s.r * .7;
      if (d < min && d > 0) { const nx = dx / d, ny = dy / d, vn = P.vx * nx + P.vy * ny; if (vn < 0) { P.vx -= (P.bubble ? 1.6 : 1.3) * vn * nx; P.vy -= (P.bubble ? 1.6 : 1.3) * vn * ny; } P.x += nx * (min - d) * .5; P.y += ny * (min - d) * .5; r.vx -= nx * .05; r.vy -= ny * .05;
        if (P.bubble) fx.push({k: 'wardhit', age: 0, life: 10}); if (hasAura('ember') && P.t % 6 === 0) { hurtRock(r, 1); fx.push({k: 'ember', x: r.x, y: r.y, age: 0, life: 4}); } } }
    // foes: Red Wake circle you and shoot red broken bolts (one launches missiles); scavengers steal humstone, keep their distance and ram
    for (const f of foes) {
      if (f.dead) { if (--f.dead === 0) respawn(f); continue; }
      if (f.hit) f.hit--; if (f.stun) f.stun--;
      f.slow = inField(f.x, f.y) ? 1 : 0; const sl = f.slow ? .35 : 1;
      const dx = wrapd(P.x - f.x), dy = wrapd(P.y - f.y), d = Math.hypot(dx, dy) || 1;
      let tx = f.hx + Math.cos(f.orb) * f.R, ty = f.hy + Math.sin(f.orb) * f.R, top = 1.9;
      f.orb += .011 * f.dir * sl;
      if (f.kind === 'red') { if (d < 400 && !P.down) { tx = P.x + Math.cos(f.orb) * f.R; ty = P.y + Math.sin(f.orb) * f.R; } }
      else { top = 1.5; f.tug = null;
        if (f.ram > 0) { f.ram--; tx = P.x; ty = P.y; top = 2.9; }
        else { f.ramT -= sl; let pk = null, pd = 230; for (const p of picks) { const q = dist(p.x, p.y, f.x, f.y); if (q < pd) { pd = q; pk = p; } }
          if (f.ramT <= 0 && d < 210 && !P.down) { f.ram = 85; f.ramT = 420 + rnd() * 220; }
          else if (pk && d > 140) { tx = pk.x; ty = pk.y; if (pd < 22) { pk.vx += wrapd(f.x - pk.x) * .02; pk.vy += wrapd(f.y - pk.y) * .02; f.tug = pk; } if (pd < 7) pk.stolen = 1; }
          else if (d < 300 && !P.down) { tx = P.x + Math.cos(f.orb) * 135; ty = P.y + Math.sin(f.orb) * 135; } } }
      const ex = wrapd(tx - f.x), ey = wrapd(ty - f.y), el = Math.hypot(ex, ey) || 1;
      f.vx += ex / el * .085; f.vy += ey / el * .085;
      const fs = Math.hypot(f.vx, f.vy), cap = top * sl; if (fs > cap) { f.vx *= cap / fs; f.vy *= cap / fs; }
      f.x = (f.x + f.vx + WORLD) % WORLD; f.y = (f.y + f.vy + WORLD) % WORLD;
      if (fs > .15) { const want = Math.atan2(f.vx, -f.vy), dd = Math.atan2(Math.sin(want - f.ang), Math.cos(want - f.ang)); f.ang += clamp(dd, -.08, .08); }
      if (P.t % (f.slow ? 8 : 4) === 0) wake.push({k: f.kind, x: f.x - Math.sin(f.ang) * f.r * 1.2, y: f.y + Math.cos(f.ang) * f.r * 1.2, vx: 0, vy: 0, rot: rnd() * 6, vr: .1, r: 2, life: 1});
      if (!P.down && !f.stun) {
        f.fireT -= sl; if (f.fireT <= 0 && d < 250) { const lead = d / 2.6, ax = wrapd(P.x + P.vx * lead * .6 - f.x), ay = wrapd(P.y + P.vy * lead * .6 - f.y), al = Math.hypot(ax, ay) || 1, spd = f.kind === 'red' ? 2.6 : 2.1;
          ebolts.push({x: f.x + ax / al * f.r, y: f.y + ay / al * f.r, vx: ax / al * spd, vy: ay / al * spd, life: 150, kind: f.kind, dmg: f.kind === 'red' ? 7 : 4});
          f.fireT = (f.kind === 'red' ? 95 : 150) + rnd() * 70; }
        if (f.launcher) { f.misT -= sl; if (f.misT <= 0 && d < 320 && missiles.length < 2) { missiles.push({kind: 'missile', x: f.x, y: f.y, vx: f.vx, vy: f.vy, ang: f.ang, hp: 2, life: 420, hit: 0}); f.misT = 330; } } }
      // a scavenger's ram, met by Ember
      if (f.kind === 'green' && f.ram > 0 && d < hr * .75 + 8) { hitPlayer(6, f.x, f.y); f.ram = 0; f.vx = -dx / d * 2.6; f.vy = -dy / d * 2.6;
        if (hasAura('ember')) { hurt(f, 4); fx.push({k: 'ember', x: f.x, y: f.y, age: 0, life: 6}); } }
      if (hasAura('ember') && d < hr + 12) { hurt(f, .06); if (P.t % 8 === 0) fx.push({k: 'ember', x: f.x, y: f.y, age: 0, life: 4}); }
    }
    for (const m of [...missiles]) {
      const sl = inField(m.x, m.y) ? .35 : 1, dx = wrapd(P.x - m.x), dy = wrapd(P.y - m.y), d = Math.hypot(dx, dy) || 1;
      const want = Math.atan2(dx, -dy), dd = Math.atan2(Math.sin(want - m.ang), Math.cos(want - m.ang)); m.ang += clamp(dd, -.035, .035) * sl;
      m.vx += Math.sin(m.ang) * .09; m.vy -= Math.cos(m.ang) * .09; const ms = Math.hypot(m.vx, m.vy), cap = 2.3 * sl; if (ms > cap) { m.vx *= cap / ms; m.vy *= cap / ms; }
      m.x = (m.x + m.vx + WORLD) % WORLD; m.y = (m.y + m.vy + WORLD) % WORLD; m.life--; if (m.hit) m.hit--;
      if (P.t % 3 === 0) wake.push({k: 'red', x: m.x - Math.sin(m.ang) * 4, y: m.y + Math.cos(m.ang) * 4, vx: 0, vy: 0, rot: rnd() * 6, vr: .15, r: 1.5, life: .8});
      if (P.down) continue;
      if (hasAura('ember') && d < hr + 14) { fx.push({k: 'ember', x: m.x, y: m.y, age: 0, life: 6}); boom(m, false); hitPlayer(5, m.x, m.y); continue; }
      if (d < hr * .6) { boom(m, true); continue; }
      if (m.life <= 0) boom(m, false);
    }
    for (const b of ebolts) { const sl = inField(b.x, b.y) ? .4 : 1; b.x += b.vx * sl; b.y += b.vy * sl; b.life--;
      if (!P.down && near(b.x, b.y, P.x, P.y, (P.bubble ? hr + 12 : hasAura('ripple') ? hr + 4 : hr * .7))) { b.life = 0; hitPlayer(b.dmg, b.x, b.y); }
      else if (rocks.some(r => near(b.x, b.y, r.x, r.y, r.r * .8))) { b.life = 0; burst(b.x, b.y, 2, b.kind === 'red' ? RED : GREEN, .6); } }
    ebolts = ebolts.filter(b => b.life > 0);
    for (const b of bolts) { b.x += b.vx; b.y += b.vy; b.life--;
      for (const r of rocks) if (near(b.x, b.y, r.x, r.y, r.r)) { hurtRock(r, 3); b.life = 0; burst(b.x, b.y, 3, M, .8); break; }
      if (b.life > 0) for (const q of targets()) if (near(b.x, b.y, q.x, q.y, q.kind === 'missile' ? 7 : q.r)) { hurt(q, 1); b.life = 0; burst(b.x, b.y, 3, M, .8); break; }
      if (P.t % 3 === 0) wake.push({k: 'union', x: b.x, y: b.y, vx: 0, vy: 0, rot: rnd() * 6, vr: 0, r: 1.5, n: 3, life: .6}); }
    bolts = bolts.filter(b => b.life > 0);
    for (const sh of shells) { sh.x += sh.vx; sh.y += sh.vy; sh.fuse--; const hit = rocks.some(r => near(sh.x, sh.y, r.x, r.y, r.r)) || targets().some(q => near(sh.x, sh.y, q.x, q.y, q.r || 7));
      if (hit || sh.fuse <= 0) { sh.fuse = -99; burst(sh.x, sh.y, 8, M, 1.6); for (const r of [...rocks]) if (near(sh.x, sh.y, r.x, r.y, r.r + 14)) hurtRock(r, 4); for (const q of targets()) if (near(sh.x, sh.y, q.x, q.y, 30)) hurt(q, 2); } }
    shells = shells.filter(s2 => s2.fuse > -99);
    // Arc chain: the arc reaches one more target every few frames; each hit is ion (it stalls the target's guns)
    const DMG = [6, 4, 3, 2];
    for (const a of arcs) { a.age++; if (!STILL && a.age % 2 === 0) a.sd = rnd() * 100;
      for (const n of a.nodes) if (n.ref && alive(n.ref)) { n.x = n.ref.x; n.y = n.ref.y; }
      const [mx3, my3] = toWorld(s, s.muz[0][0], s.muz[0][1] - 3); a.nodes[0].x = mx3; a.nodes[0].y = my3;
      while (a.done < a.nodes.length - 1 && a.age >= a.done * 3) { const n = a.nodes[a.done + 1], q = n.ref;
        if (q && alive(q)) { hurt(q, DMG[a.done]); if (q.kind !== 'missile') q.stun = 100; }
        fx.push({k: 'tet', x: n.x, y: n.y, ref: q, age: 0, life: 22, j: a.done}); burst(n.x, n.y, 4, {l: V[4], m: V[2]}, .9); a.done++; } }
    arcs = arcs.filter(a => a.age < 12 + a.nodes.length * 3);
    // Sunseed: grows as it flies, then collapses (pulls) and bursts in a ring
    for (const sd of seeds) { sd.age++;
      if (!sd.col) { sd.x = (sd.x + sd.vx + WORLD) % WORLD; sd.y = (sd.y + sd.vy + WORLD) % WORLD; sd.vx *= .978; sd.vy *= .978; sd.g = Math.min(1, sd.age / 66);
        if (sd.age % 4 === 0 && !STILL) bits.push({x: sd.x, y: sd.y, vx: -sd.vx * .2 + (rnd() - .5) * .4, vy: -sd.vy * .2 + (rnd() - .5) * .4, rot: rnd() * 6, life: .8, pal: {l: V[4], m: V[2]}});
        if (sd.age >= 66 || targets().some(q => near(sd.x, sd.y, q.x, q.y, (q.r || 6) + 4)) || rocks.some(r => near(sd.x, sd.y, r.x, r.y, r.r))) sd.col = sd.age; }
      else { const c = sd.age - sd.col;
        if (c < 32) { for (const q of targets()) { const dx = wrapd(sd.x - q.x), dy = wrapd(sd.y - q.y), d = Math.hypot(dx, dy); if (d < 125 && d > 4) { q.vx += dx / d * .32; q.vy += dy / d * .32; q.x = (q.x + dx / d * .9 + WORLD) % WORLD; q.y = (q.y + dy / d * .9 + WORLD) % WORLD; } }
          for (const p of picks) { const dx = wrapd(sd.x - p.x), dy = wrapd(sd.y - p.y), d = Math.hypot(dx, dy); if (d < 125 && d > 3) { p.vx += dx / d * .2; p.vy += dy / d * .2; } } }
        if (c === 32) { for (const q of targets()) if (near(sd.x, sd.y, q.x, q.y, 66)) hurt(q, q.kind === 'missile' ? 4 : 8);
          for (const r of [...rocks]) if (near(sd.x, sd.y, r.x, r.y, r.r + 40)) hurtRock(r, 6);
          fx.push({k: 'ring', x: sd.x, y: sd.y, age: 0, life: 24, R: 66}); burst(sd.x, sd.y, 16, {l: V[4], m: V[2]}, 2.2); sd.gone = 1; } } }
    seeds = seeds.filter(sd => !sd.gone);
    for (const F of fields) F.age++; fields = fields.filter(F => F.age < F.life);
    for (const g of ghosts) g.age++; ghosts = ghosts.filter(g => g.age < 26);
    for (const r of ripples) r.age++; ripples = ripples.filter(r => r.age < (STILL ? 7 : 30));
    // humstone: drifts to you close by; Lode reaches further, Grip pulls hard; scavengers steal it
    const reach = hasAura('lode') ? 190 : 70;
    for (const p of picks) { p.t++; const dx = wrapd(P.x - p.x), dy = wrapd(P.y - p.y), d = Math.hypot(dx, dy) || 1;
      if (P.grip && d < 160) { p.vx += dx / d * .5; p.vy += dy / d * .5; p.gripped = 1; } else p.gripped = 0;
      if (d < reach && !P.down) { const k = d < 70 ? .25 : .14; p.vx += dx / d * k; p.vy += dy / d * k; p.lode = d >= 70; } else p.lode = false;
      p.vx *= .95; p.vy *= .95; p.x = (p.x + p.vx + WORLD) % WORLD; p.y = (p.y + p.vy + WORLD) % WORLD;
      if (d < 14 && !P.down) { p.got = 1; gain(12); P.hum++; fx.push({k: 'gain', age: 0, life: 14}); } }
    picks = picks.filter(p => !p.got && !p.stolen && p.t < 1800);
    for (const w of wake) { w.x += w.vx; w.y += w.vy; w.rot = (w.rot || 0) + (w.vr || 0); w.life -= .02; }
    wake = wake.filter(w => w.life > 0); if (wake.length > 500) wake.splice(0, wake.length - 500);
    for (const b of bits) { b.x += b.vx; b.y += b.vy; b.rot += .25; b.life -= .035; } bits = bits.filter(b => b.life > 0);
    for (const f of fx) { f.age++; if (f.ref && alive(f.ref)) { f.x = f.ref.x; f.y = f.ref.y; } } fx = fx.filter(f => f.age < f.life);
    if (P.lock && !alive(P.lock)) P.lock = null;
  }

  // ---------- auras: far parts before the hull, near parts after ----------
  function drawAuras(cx, cy, nearPass) {
    const s = P.ship, hr = s.hullR, t = STILL ? 60 : P.t;
    if (hasAura('lode') && !nearPass) {  // a split circle turning under the hull: all of it below the ship, its rim showing round the hull
      const R = hr + 9, rot = t * .03, oy = 4, N = 64; let lx = 0, ly = 0;
      for (let k = 0; k <= N; k++) { const a = k / N * TAU, back = Math.sin(a) < 0, X = cx + Math.cos(a) * R, Y = cy + oy + Math.sin(a) * R * .5;
        if (k && !(back && k % 2)) line(x, lx, ly, X, Y, back ? V[1] : V[3]); lx = X; ly = Y; }
      const c = Math.cos(rot), sn = Math.sin(rot); line(x, cx - c * R, cy + oy - sn * R * .5, cx + c * R, cy + oy + sn * R * .5, V[4]);
      for (const sgn of [-1, 1]) { const X = cx + sgn * c * R, Y = cy + oy + sgn * sn * R * .5; px(x, X, Y, V[5]); px(x, X, Y - 1, V[4]); }
    }
    if (hasAura('ember')) {  // a thin ring of red-violet facets close to the hull
      const R = hr + 3, n = 16, rot = t * .022, hot = fx.some(f => f.k === 'ember' && f.age < 3), N = 72; let lx = 0, ly = 0;
      for (let k = 0; k <= N; k++) { const a = k / N * TAU, back = Math.sin(a) < 0, X = cx + Math.cos(a) * R, Y = cy + Math.sin(a) * R * .5;
        if (k && back !== nearPass && !(back && k % 2)) line(x, lx, ly, X, Y, back ? R5[0] : (k >> 2) % 2 ? R5[1] : V[1]); lx = X; ly = Y; }
      for (let k = 0; k < n; k++) { const a = rot + k * TAU / n, back = Math.sin(a) < 0; if (back === nearPass) continue;
        const X = Math.round(cx + Math.cos(a) * R), Y = Math.round(cy + Math.sin(a) * R * .5), red = k % 2 === 0, T = red ? R5 : [V[0], V[1], V[2], V[3], V[4]];
        if (back) { px(x, X, Y, T[1]); px(x, X + 1, Y, T[0]); px(x, X, Y - 1, T[2]); }
        else { px(x, X, Y - 1, hot ? R5[4] : T[4]); px(x, X - 1, Y, T[3]); px(x, X, Y, T[3]); px(x, X + 1, Y, T[2]); px(x, X, Y + 1, T[1]); } }
    }
    if (hasAura('mend')) {  // tiny crystals orbiting, passing behind the hull
      const R = hr + 13;
      for (let k = 0; k < 3; k++) { const a = t * .028 + k * TAU / 3, back = Math.sin(a) < 0; if (back === nearPass) continue;
        const bob = STILL ? 0 : Math.round(Math.sin(t / (23 + k * 7) + k * 2));
        crystal(x, cx + Math.cos(a) * R, cy + Math.sin(a) * R * .42 + bob, back, P.mending && (t >> 3) % 3 === k, t, k);
        if (P.mending && !back && (t + k * 9) % 27 < 9) { const f = ((t + k * 9) % 27) / 9; px(x, cx + Math.cos(a) * R * (1 - f), cy + (Math.sin(a) * R * .42 + bob) * (1 - f), V[4]); } }
    }
    if (hasAura('ripple')) drawShell(cx, cy, nearPass);
    else if (nearPass) for (const f of fx) if (f.k === 'spark') { const R = hr + 4, a0 = Math.atan2(f.uy, f.ux); circ(x, cx, cy, R, f.age < 3 ? V[5] : V[3], 1, 0, a0 - .35, a0 + .35); }
    if (hasAura('swift') && nearPass) {  // cube facets at the rear
      for (const sd of [-1, 1]) { const [wx, wy] = toWorld(s, s.piv[0] + sd * s.W * .24, s.H + 5), X = cx + wrapd(wx - P.x), Y = cy + wrapd(wy - P.y), bob = STILL ? 0 : Math.round(Math.sin(t / 17 + sd));
        const [ax, ay] = pose(t, .05 * sd, .07, sd > 0 ? 1 : 0); wire(x, SH.cube, X, Y + bob, 3.6, ax, ay, {far: V[2], near: V[4], hi: V[5]}, {glint: sd > 0}); }
    }
  }
  const SV3 = new Float64Array(SHELL.v.length * 3);
  const theta = age => .15 + 2.85 * (1 - (1 - Math.min(1, age / 26)) ** 2);
  function litBy(m0, m1, m2) {  // how strongly a passing ripple lights a shell edge (midpoint m): 0 none, 1 trail, 2 front
    let best = 0;
    for (const rp of ripples) { const d = Math.acos(clamp(m0 * rp.p0[0] + m1 * rp.p0[1] + m2 * rp.p0[2], -1, 1));
      if (STILL) { if (d < 1.4) best = 2; continue; }
      const gap = theta(rp.age) - d; if (rp.age < 24 && gap > -.12 && gap < .3) best = Math.max(best, 2); else if (rp.age < 24 && gap >= .3 && gap < .7) best = Math.max(best, 1); }
    return best;
  }
  function drawShell(cx, cy, nearPass) {
    // idle: the equator hexagon (far half broken, behind the hull) and the dome's corners; a ripple lights the hexagon cells it passes over
    const R = P.ship.hullR + 6, t = STILL ? 0 : P.t, rot = t * .006, sv = SHELL.P, cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i < SHELL.v.length; i++) { const [a, b, c] = SHELL.v[i], ax = a * cr - b * sr, ay = a * sr + b * cr; SV3[i * 3] = ax; SV3[i * 3 + 1] = ay; SV3[i * 3 + 2] = c;
      sph(ax, ay, c); sv[i * 3] = cx + SP.x * R; sv[i * 3 + 1] = cy + SP.y * R; sv[i * 3 + 2] = SP.d; }
    SHELL.e.forEach(([i, j], k) => { const eq = k >= 6 && k < 12, d = (sv[i * 3 + 2] + sv[j * 3 + 2]) / 2, far = d < -.05; if (far === nearPass) return;
      const m0 = SV3[i * 3] + SV3[j * 3], m1 = SV3[i * 3 + 1] + SV3[j * 3 + 1], m2 = SV3[i * 3 + 2] + SV3[j * 3 + 2], ml = Math.hypot(m0, m1, m2) || 1, lit = ripples.length ? litBy(m0 / ml, m1 / ml, m2 / ml) : 0;
      if (!eq && !lit) return;
      const col = far ? (lit ? V[2] : V[1]) : lit === 2 ? V[4] : lit ? V[3] : V[2];
      line(x, sv[i * 3], sv[i * 3 + 1], sv[j * 3], sv[j * 3 + 1], col, 1, far ? 1 : 0); });
    if (nearPass) { let best = 0; for (let i = 0; i < SHELL.v.length; i++) { if (sv[i * 3 + 2] > .05) px(x, sv[i * 3], sv[i * 3 + 1], i >= 6 && i < 12 ? V[4] : V[3]); if (sv[i * 3 + 2] > sv[best * 3 + 2]) best = i; } px(x, sv[best * 3], sv[best * 3 + 1], PRISM[1]); }
    else for (let i = 0; i < SHELL.v.length; i++) if (sv[i * 3 + 2] <= .05) px(x, sv[i * 3], sv[i * 3 + 1], V[2]);
    for (const rp of ripples) drawRipple(rp, cx, cy, R, nearPass);
  }
  function drawRipple(rp, cx, cy, R, nearPass) {
    // a ring travelling out across the shell from the impact point: light front, tone steps behind, broken and darker on the far side
    const p0 = rp.p0, u = rp.u, w = rp.w, N = Math.round(R * 7);
    const rings = STILL ? [[1.15, 5]] : [0, 1, 2, 3].map(i => [theta(rp.age) - i * .2, 5 - i - Math.floor(rp.age / 9)]);
    for (const [th, tone] of rings) { if (th <= .05 || tone < 1) continue; const ct = Math.cos(th), st = Math.sin(th); let lx = 0, ly = 0, lf = null;
      for (let k = 0; k <= N; k++) { const ph = k / N * TAU, cp = Math.cos(ph), sp = Math.sin(ph);
        sph(ct * p0[0] + st * (cp * u[0] + sp * w[0]), ct * p0[1] + st * (cp * u[1] + sp * w[1]), ct * p0[2] + st * (cp * u[2] + sp * w[2]));
        const X = cx + SP.x * R, Y = cy + SP.y * R, far = SP.d < 0;
        if (lf === far && far !== nearPass && !(far && (k >> 1) % 2)) line(x, lx, ly, X, Y, V[far ? Math.max(0, tone - 2) : tone]);
        lx = X; ly = Y; lf = far; } }
    if (nearPass && rp.age < 4) { sph(p0[0], p0[1], p0[2]); const X = cx + SP.x * R, Y = cy + SP.y * R; px(x, X, Y, V[5]); px(x, X - 1, Y, V[4]); px(x, X + 1, Y, V[4]); px(x, X, Y - 1, V[4]); px(x, X, Y + 1, V[4]); }
  }

  // ---------- spell effects in the world ----------
  function hash(a, b, c) { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; }
  function jag(x0, y0, x1, y1, amp, sd, j, col, gap) {  // a jagged arc between two points, re-cut every other frame
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / 7)), nx = -(y1 - y0) / (L || 1), ny = (x1 - x0) / (L || 1); let lx = x0, ly = y0;
    for (let k = 1; k <= n; k++) { const f = k / n, o = k === n ? 0 : hash(sd, j, k) * amp, X = x0 + (x1 - x0) * f + nx * o, Y = y0 + (y1 - y0) * f + ny * o;
      line(x, lx, ly, X, Y, col, 1, gap); if (k === Math.floor(n / 2) && gap === 0) { const sa = hash(sd, j, 99) * 2.5, sl = 4 + Math.abs(hash(sd, j, 7)) * 4; line(x, X, Y, X + Math.cos(sa) * sl, Y + Math.sin(sa) * sl, V[2]); } lx = X; ly = Y; }
  }
  function drawArcs(W2) {
    for (const a of arcs) for (let j = 0; j < a.done; j++) {
      const [X0, Y0] = W2(a.nodes[j].x, a.nodes[j].y), [X1, Y1] = W2(a.nodes[j + 1].x, a.nodes[j + 1].y), fade = Math.floor((a.age - j * 3) / 5);
      const core = 5 - j - fade; if (core < 1) continue; const amp = 5 - j;
      jag(X0, Y0, X1, Y1, amp + 2, a.sd + 50, j, V[Math.max(0, core - 2)], 0);  // the violet sheath
      jag(X0, Y0, X1, Y1, amp, a.sd, j, V[core], 0);                             // the white-violet core
    }
  }
  function drawSeed(sd, X, Y, t) {
    const c = sd.col ? sd.age - sd.col : -1, g = sd.g, [ax, ay] = pose(t, .21, .34);
    let shellR = 3 + 14 * g, core = 2 + 3.5 * g;
    if (c >= 0) { const f = c / 32; shellR = shellR * (1 - f) + 3 * f; core = core + 1.5 * f; }
    // the growing violet shell: three turning rings, far halves broken and dark, near halves light
    for (let i = 0; i < 3; i++) ring3(x, X, Y, shellR, ax + i * 1.05, ay * .8 + i * .7, false, V[1], V[3]);
    solid(x, SH.oct, X, Y, core, ax * 1.3, ay * 1.1, [V[3], V[4], V[5], V[5]], {glint: true, rim: V[3]});
    for (let i = 0; i < 3; i++) ring3(x, X, Y, shellR, ax + i * 1.05, ay * .8 + i * .7, true, V[1], i ? V[3] : V[4]);
    if (c >= 0 && c < 32) {  // the pull: a broken ring of motes rushing in
      const pr = 118 * (1 - c / 32) + 10, n = 36;
      for (let k = 0; k < n; k++) { const a = k / n * TAU + (STILL ? 0 : c * .03); if (k % 4 === 3) continue; const cx2 = X + Math.cos(a) * pr, cy2 = Y + Math.sin(a) * pr, ry2 = Math.sin(a) < 0;
        line(x, cx2 + Math.cos(a) * 3, cy2 + Math.sin(a) * 3, cx2, cy2, ry2 ? V[1] : V[2]); px(x, cx2 - Math.cos(a), cy2 - Math.sin(a), ry2 ? V[3] : V[5]); }
    }
  }
  function drawRingFx(f, X, Y) {  // Sunseed's burst: a sphere of light blowing out, front light, tone steps behind, a tilted equator
    if (STILL) { if (f.age < 7) { circ(x, X, Y, f.R * .7, V[4]); circ(x, X, Y, f.R * .7 - 2, V[2], 1, 1); } return; }
    const e = 1 - (1 - f.age / f.life) ** 2, r = 4 + (f.R - 4) * e, fade = Math.floor(f.age / 7);
    for (let i = 0; i < 4; i++) { const tone = 5 - i - fade, rr = r - i * 2.5; if (tone < 1 || rr < 2) continue; circ(x, X, Y, rr, V[tone], 1, i > 1 ? 1 : 0); }
    const tone = Math.max(1, 4 - fade);
    for (let k = 0; k < 90; k++) { const a = k / 90 * TAU, back = Math.sin(a) < 0; if (back && k % 2) continue; px(x, X + Math.cos(a) * r, Y + Math.sin(a) * r * .32, back ? V[Math.max(0, tone - 2)] : V[tone]); }
  }
  function drawField(F, X, Y, nearPass, t) {  // Stillfield: a pale bubble with a slow hexagonal prism and square motes
    const grow = Math.min(1, F.age / 12, (F.life - F.age) / 18), R = F.R * grow; if (R < 3) return;
    const ry = .3, rot = STILL ? 0 : t * .004;
    if (!nearPass) {
      circ(x, X, Y, R, ICE[2], 1, 2);
      for (let k = 0; k < 120; k++) { const a = k / 120 * TAU; if (Math.sin(a) >= 0 || k % 2) continue; px(x, X + Math.cos(a) * R, Y + Math.sin(a) * R * ry, ICE[1]); }
    } else for (let k = 0; k < 120; k++) { const a = k / 120 * TAU; if (Math.sin(a) < 0) continue; px(x, X + Math.cos(a) * R, Y + Math.sin(a) * R * ry, ICE[3]); }
    const ca = Math.cos(rot), sa = Math.sin(rot);
    for (const [mx0, my0, mz0] of F.mt) { const mx1 = mx0 * ca + mz0 * sa, mz1 = -mx0 * sa + mz0 * ca; sph(mx1, my0, mz1); const far = SP.d < 0; if (far === nearPass) continue;
      const MX = Math.round(X + SP.x * R), MY = Math.round(Y + SP.y * R + (STILL ? 0 : Math.round(Math.sin(t / 40 + mx0 * 9))));
      if (far) px(x, MX, MY, ICE[2]); else { px(x, MX, MY, ICE[4]); px(x, MX + 1, MY, ICE[3]); px(x, MX, MY + 1, ICE[3]); px(x, MX + 1, MY + 1, ICE[2]); } }
    if (nearPass) { const [ax, ay] = STILL ? [1.15, .7] : [1.15 + Math.sin(t * .006) * .35, t * .012]; solid(x, SH.tall, X, Y, 9 * grow, ax, ay, [ICE[1], ICE[2], ICE[3], ICE[4]], {glint: true, rim: ICE[2]}); }
  }
  function drawGhost(g, X, Y) {  // Fold: the ship's outline and a cube of light where you were, collapsing
    const a = g.age, tone = 5 - Math.floor(a / 6); if (tone < 1) return;
    const c = Math.cos(g.a), sn = Math.sin(g.a), o = g.s.outline;
    for (let i = 0; i < o.length; i += 2) { if (a > 10 && (i >> 1) % 2) continue; px(x, X + o[i] * c - o[i + 1] * sn, Y + o[i] * sn + o[i + 1] * c, V[tone]); }
    const sz = g.s.hullR * .75 * (1 - a / 26), [ax, ay] = STILL ? [.62, .78] : [.5 + a * .09, .7 + a * .13];
    if (sz >= 3) wire(x, SH.cube, X, Y, sz, ax, ay, {far: V[Math.max(1, tone - 2)], near: V[tone], hi: V[5]}, {glint: true}); else px(x, X, Y, V[5]);
    if (!STILL && a < 12) for (let k = 0; k < 6; k++) { const f = a / 12, mx = X + (g.tx - g.x) * f * (k / 6 + .2), my = Y + (g.ty - g.y) * f * (k / 6 + .2); px(x, mx, my, V[4]); px(x, mx + 1, my, V[3]); }
  }

  // ---------- render ----------
  function render() {
    const s = P.ship, cx = VW / 2, cy = VH / 2 + VH * .08, W2 = (wx, wy) => [cx + wrapd(wx - P.x), cy + wrapd(wy - P.y)], t = P.t;
    const on = (X, Y, m) => X > -m && X < VW + m && Y > -m && Y < VH + m;
    x.fillStyle = '#070a16'; x.fillRect(0, 0, VW, VH);
    for (const L of stars) for (const st of L) { const k = [.15, .35, .6][st.l], X = ((st.x - P.x * k) % 600 + 600) % 600, Y = ((st.y - P.y * k) % 600 + 600) % 600;
      for (let ox = 0; ox < VW; ox += 600) for (let oy = 0; oy < VH; oy += 600) px(x, X + ox, Y + oy, ['#2a3350', '#3a4560', '#9aa7c7'][st.l]); }
    for (const w of wake) { const [X, Y] = W2(w.x, w.y); if (on(X, Y, 10)) drawWake(w, X, Y); }
    for (const F of fields) { const [X, Y] = W2(F.x, F.y); if (on(X, Y, 90)) drawField(F, X, Y, false, t); }
    for (const r of rocks) { const [X, Y] = W2(r.x, r.y); if (!on(X, Y, 40)) continue; x.drawImage(r.c, Math.round(X - r.c.width / 2), Math.round(Y - r.c.height / 2)); if (r.hit) px(x, X + (rnd() - .5) * r.r, Y + (rnd() - .5) * r.r, M.w); }
    for (const p of picks) { const [X, Y] = W2(p.x, p.y); gemPx(x, X, Y, true); if ((P.t + p.t) % 30 < 3) px(x, X + 1, Y, PRISM[p.t % 3]);
      if ((p.gripped || p.lode) && (P.t + p.t) % 4 < 2) { const f = ((P.t + p.t) % 16) / 16; px(x, X + (cx - X) * f, Y + (cy - Y) * f, p.gripped ? V[4] : V[3]); } }
    for (const f of foes) { if (f.dead) continue; const [X, Y] = W2(f.x, f.y); if (!on(X, Y, 60)) continue;
      const red = f.kind === 'red', img = red ? foeImg : scavImg; if (!img) continue;
      x.save(); x.translate(Math.round(X), Math.round(Y)); x.rotate(f.ang);
      if (red) { flame(x, 0, 24, 8, f.slow ? 3 : 7, RFIRE); x.drawImage(img, -33, -36); } else { flame(x, 0, 10, 4, f.slow ? 2 : 5, GFIRE); x.drawImage(img, -11, -13); }
      x.restore();
      if (red) polyN(x, X, Y, 26, 3, -t / 40, RED.m, .55, (t >> 3) % 3);  // enemy magic is broken: an edge left out, no glint
      else { const R = 14; for (let k = 0; k < 30; k++) { if ((k + (t >> 2)) % 7 < 2) continue; const a = k / 30 * TAU; px(x, X + Math.cos(a) * R, Y + Math.sin(a) * R * .5, Math.sin(a) < 0 ? G5[1] : G5[2], .8); }
        if (f.tug && f.tug.stolen !== 1 && picks.includes(f.tug) && (t >> 1) % 3) { const [PX, PY] = W2(f.tug.x, f.tug.y); line(x, X, Y, PX, PY, G5[2], 1, 1); } }
      if (f.hit) polyN(x, X, Y, red ? 14 : 8, 3, t / 5, red ? RED.w : GREEN.w, .9);
      if (f.stun) { const [ax, ay] = pose(t, .15, .2); wire(x, SH.tet, X, Y - (red ? 30 : 18), 3, ax, ay, {far: V[1], near: (t >> 2) % 2 ? V[3] : V[2], hi: V[4]}, {heart: false}); }
      if (f.slow) for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + (STILL ? .4 : t * .01), MX = Math.round(X + Math.cos(a) * (red ? 20 : 12)), MY = Math.round(Y + Math.sin(a) * (red ? 12 : 8)); px(x, MX, MY, ICE[4]); px(x, MX + 1, MY, ICE[3]); px(x, MX, MY + 1, ICE[3]); px(x, MX + 1, MY + 1, ICE[2]); } }
    for (const m of missiles) { const [X, Y] = W2(m.x, m.y); if (!on(X, Y, 20)) continue; const [ax, ay] = pose(t, .2, .3);
      for (let k = 2; k < 6; k++) px(x, X - Math.sin(m.ang) * k, Y + Math.cos(m.ang) * k, RFIRE[Math.min(5, k - 1)], 1 - k * .12);
      wire(x, SH.tet, X, Y, 3, ax, ay, {far: R5[1], near: R5[3], hi: R5[4]}, {skip: 2}); }
    for (const sd of seeds) { const [X, Y] = W2(sd.x, sd.y); if (on(X, Y, 130)) drawSeed(sd, X, Y, t); }
    for (const g of ghosts) { const [X, Y] = W2(g.x, g.y); if (on(X, Y, 60)) drawGhost(g, X, Y); }
    if (P.beam) { const b = P.beam, [X, Y] = W2(b.x, b.y);
      for (let i = 0; i < b.L; i++) px(x, X + dirx() * i, Y + diry() * i, (i + P.t) % 4 ? M.l : '#7fd8ff', .85);
      if (b.hit) { const hx = X + dirx() * b.L, hy = Y + diry() * b.L, r = 6 + Math.sin(P.t / 3); for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; px(x, hx + Math.cos(a) * r, hy + Math.sin(a) * r, k % 5 ? M.l : M.w); }
        const a = P.t / 8; line(x, hx - Math.cos(a) * r * 1.3, hy - Math.sin(a) * r * 1.3, hx + Math.cos(a) * r * 1.3, hy + Math.sin(a) * r * 1.3, M.w); } }
    if (!P.down) {
      drawAuras(cx, cy, false);
      drawShip(s, t);
      const blink = P.inv > 20 && P.inv < 80 && (t >> 2) % 2;  // only after a respawn, not after a Fold
      if (!blink) { x.save(); x.translate(Math.round(cx), Math.round(cy)); x.rotate(P.a); x.drawImage(s.off, -s.piv[0] - 24, -s.piv[1] - 24); x.restore(); }
      drawAuras(cx, cy, true);
      if (s.gun !== 'mine' && (P.conj > .05 || P.cast)) for (const m of s.muz) { const [wx, wy] = toWorld(s, m[0], m[1] - 3), [X, Y] = W2(wx, wy), k = Math.max(P.conj, P.cast ? 1 : 0), r = (s.gun === 'flak' ? 2.6 : 3.6) * k + (STILL ? 0 : Math.sin(P.t / 3) * .5 * k), [ax, ay] = pose(t, 1 / 6, 1 / 4);
        wire(x, SH.tet, X, Y, Math.max(3, r), ax, ay, {far: (P.fl || P.cast) ? FLASH.m : M.m, near: (P.fl || P.cast) ? FLASH.l : M.l, hi: M.w}, {glint: true, glintI: t >> 3}); }
      if (P.bubble > 0) { const R = s.hullR + 12, a = P.bubble > 20 ? 1 : P.bubble / 20, hit = fx.some(f => f.k === 'wardhit'); const pts = [];
        for (let k = 0; k < 6; k++) { const an = (STILL ? 0 : P.t / 60) + k * TAU / 6; pts.push([cx + Math.cos(an) * R, cy + Math.sin(an) * R]); }
        for (let k = 0; k < 6; k++) if ((k + (P.t >> 3)) % 7 !== 0) line(x, pts[k][0], pts[k][1], pts[(k + 1) % 6][0], pts[(k + 1) % 6][1], hit ? M.w : M.l, a * (hit ? 1 : .8));
        pts.forEach((p, k) => px(x, p[0], p[1], PRISM[k % 3], a)); }
    }
    for (const b of bolts) { const [X, Y] = W2(b.x, b.y), dx = Math.sin(b.a), dy = -Math.cos(b.a); for (let k = 0; k < 4; k++) px(x, X - dx * k * 2, Y - dy * k * 2, k ? M.l : M.w, 1 - k * .22); }
    for (const b of ebolts) { const [X, Y] = W2(b.x, b.y); if (!on(X, Y, 10)) continue; const L = Math.hypot(b.vx, b.vy) || 1, dx = b.vx / L, dy = b.vy / L, R = b.kind === 'red' ? R5 : G5;
      for (const [k, c] of [[0, 4], [1, 3], [3, 2], [4, 1], [6, 1]]) px(x, X - dx * k, Y - dy * k, R[c]); px(x, X - dy, Y + dx, R[2]); }  // a broken streak: gaps left in
    for (const sh of shells) { const [X, Y] = W2(sh.x, sh.y); px(x, X, Y, M.w); px(x, X + 1, Y, M.l); px(x, X, Y + 1, M.m); }
    drawArcs(W2);
    for (const f of fx) { const [X, Y] = f.x === undefined ? [cx, cy] : W2(f.x, f.y);
      if (f.k === 'tet') { const k = f.age < 4 ? 3 + f.age : f.age < 10 ? 6 - (f.age - 4) * .5 : 3, [ax, ay] = pose(t + f.j * 20, .25, .4), tone = f.age < 5 ? 5 : f.age < 12 ? 4 : 3;
        wire(x, SH.tet, X, Y, Math.max(3, k - f.j * .5), ax, ay, {far: V[Math.max(1, tone - 2)], near: V[tone], hi: V[5]}, {glint: true, glintI: f.j}); }
      else if (f.k === 'ring') drawRingFx(f, X, Y);
      else if (f.k === 'boom') { circ(x, X, Y, 3 + f.age * .9, f.age < 4 ? R5[4] : f.age < 8 ? R5[3] : R5[2], 1, f.age > 6 ? 1 : 0); }
      else if (f.k === 'unfold') { const sz = 3 + (f.life - f.age) * .6, [ax, ay] = pose(t, .2, .3); if (!STILL || f.age < 6) wire(x, SH.cube, cx, cy, sz, ax, ay, {far: V[2], near: V[4], hi: V[5]}); }
      else if (f.k === 'ember' && f.age < 4) { const dx = wrapd(f.x - P.x), dy = wrapd(f.y - P.y), d = Math.hypot(dx, dy) || 1, R = s.hullR + 3, sx = cx + dx / d * R, sy = cy + dy / d * R * .5;
        line(x, sx, sy, X, Y, f.age < 2 ? R5[4] : R5[3]); px(x, X, Y, V[5]); } }
    for (const F of fields) { const [X, Y] = W2(F.x, F.y); if (on(X, Y, 90)) drawField(F, X, Y, true, t); }
    for (const b of bits) { const [X, Y] = W2(b.x, b.y); polyN(x, X, Y, 2, 3, b.rot, b.life > .5 ? b.pal.l : b.pal.m, b.life); }
    if (P.lock) { const [X, Y] = W2(P.lock.x, P.lock.y), h = P.lock.kind === 'missile' ? 7 : P.lock.r + 6, c = V[4];
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { line(x, X + sx * h, Y + sy * h, X + sx * (h - 4), Y + sy * h, c); line(x, X + sx * h, Y + sy * h, X + sx * h, Y + sy * (h - 4), c); }
      if (P.lock.max) for (let k = 0; k < P.lock.max; k++) px(x, X - P.lock.max + k * 2 + 1, Y + h + 3, k < Math.ceil(P.lock.hp) ? R5[3] : R5[0]); }
    updateHud();
  }

  // ---------- HUD, spell buttons and the sigil panel ----------
  const sb = [$('sQ'), $('sR')];
  let hudKey = '';
  function updateHud() {
    hud.hull.style.width = Math.max(0, P.hull).toFixed(1) + '%'; hud.ward.style.width = Math.max(0, P.ward).toFixed(1) + '%'; hud.bar.style.width = P.charge.toFixed(1) + '%';
    hud.hull.parentNode.classList.toggle('low', P.hull < 30); hud.bar.parentNode.classList.toggle('low', P.charge < 20);
    const ringV = S.sockets.slice(0, S.n).reduce((a, id) => a + (id && SIG[id].ring ? SIG[id].ring : 0), 0); hud.ring.style.width = ringV + '%'; hud.ringN.textContent = ringV; hud.ring.parentNode.classList.toggle('warm', ringV >= 30);
    hud.hum.textContent = P.hum;
    const sp = spells(), key = sp.join() + S.cost; if (key !== hudKey) { hudKey = key; sb.forEach((b, i) => { const id = sp[i]; b.querySelector('.nm').textContent = id ? SIG[id].name : 'Empty'; b.classList.toggle('empty', !id); drawIcon(b.querySelector('canvas'), id || null, 0); }); }
    sb.forEach((b, i) => { const id = sp[i], g = id && SIG[id], cd = id ? (P.cd[id] || 0) / g.cd : 0; b.querySelector('.cd').style.height = (cd * 100).toFixed(0) + '%'; b.classList.toggle('poor', !!g && pool() < g.cost); });
  }
  function drawIcon(c, id, t) {  // the sigil's shape, drawn the same way as in flight
    if (!c) return; const q = c.getContext('2d'), Wd = c.width, cx = Wd / 2, cy = Wd / 2; q.clearRect(0, 0, Wd, Wd); q.imageSmoothingEnabled = false;
    if (!id) { for (let k = 0; k < 6; k++) { const a0 = k * TAU / 6, a1 = (k + 1) * TAU / 6; line(q, cx + Math.cos(a0) * 8, cy + Math.sin(a0) * 8, cx + Math.cos(a1) * 8, cy + Math.sin(a1) * 8, '#3a4560', 1, 1); } return; }
    const [ax, ay] = pose(t, .03, .045), T = {far: V[2], near: V[4], hi: V[5]};
    if (id === 'arc') { wire(q, SH.tet, cx, cy - 1, 6, ax, ay, T, {glint: true}); line(q, 2, Wd - 5, 7, Wd - 9, V[5]); line(q, 7, Wd - 9, 10, Wd - 6, V[5]); line(q, 10, Wd - 6, 15, Wd - 11, V[4]); }
    else if (id === 'seed') { ring3(q, cx, cy, 9, ax + .7, ay, false, V[1], V[3]); solid(q, SH.oct, cx, cy, 4, ax, ay, [V[3], V[4], V[5], V[5]], {glint: true, rim: V[3]}); ring3(q, cx, cy, 9, ax + .7, ay, true, V[1], V[3]); }
    else if (id === 'fold') wire(q, SH.cube, cx, cy, 6, ax, ay, T, {glint: true});
    else if (id === 'still') solid(q, SH.tall, cx, cy, 6, 1.15, ay, [ICE[1], ICE[2], ICE[3], ICE[4]], {glint: true, rim: ICE[2]});
    else if (id === 'ripple') { polyN(q, cx, cy, 9, 6, Math.PI / 6, V[2]); polyN(q, cx, cy, 5, 6, Math.PI / 6, V[3], 1, 4); circ(q, cx, cy, 2, V[5]); }
    else if (id === 'swift') { wire(q, SH.cube, cx - 4, cy + 1, 3.5, ax, ay, T); wire(q, SH.cube, cx + 5, cy - 3, 3, ay, ax, T, {glint: true}); }
    else if (id === 'lode') { for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, b = Math.sin(a) < 0; px(q, cx + Math.cos(a) * 8, cy + Math.sin(a) * 4, b ? V[2] : V[3]); } const r = STILL ? .5 : t * .03; line(q, cx - Math.cos(r) * 8, cy - Math.sin(r) * 4, cx + Math.cos(r) * 8, cy + Math.sin(r) * 4, V[5]); }
    else if (id === 'ember') { circ(q, cx, cy, 9, R5[1], 1, 1); for (let k = 0; k < 10; k++) { const a = (STILL ? 0 : t * .02) + k * TAU / 10, b = Math.sin(a) < 0, X = Math.round(cx + Math.cos(a) * 9), Y = Math.round(cy + Math.sin(a) * 9 * .5), T = k % 2 ? V : R5;
      if (b) { px(q, X, Y, T[1]); continue; } px(q, X, Y - 1, T[4]); px(q, X - 1, Y, T[3]); px(q, X, Y, T[3]); px(q, X + 1, Y, T[2]); px(q, X, Y + 1, T[1]); } }
    else if (id === 'mend') for (let k = 0; k < 3; k++) { const a = (STILL ? .5 : t * .03) + k * TAU / 3; crystal(q, cx + Math.cos(a) * 7, cy + 1 + Math.sin(a) * 4, Math.sin(a) < 0, k === 0, t, k); }
  }

  let panelOpen = false;
  const sheet = $('sheet');
  function togglePanel(want) { panelOpen = want === undefined ? !panelOpen : want; sheet.hidden = !panelOpen; P.paused = panelOpen; $('openSigils').setAttribute('aria-expanded', String(panelOpen)); if (panelOpen) renderPanel(); }
  $('openSigils').addEventListener('click', () => togglePanel());
  $('closeSigils').addEventListener('click', () => togglePanel(false));
  sheet.addEventListener('click', e => { if (e.target === sheet) togglePanel(false); });
  for (const b of document.querySelectorAll('[data-n]')) b.addEventListener('click', () => { S.n = +b.dataset.n; for (let i = S.n; i < 4; i++) S.sockets[i] = null; renderPanel(); });
  function note(t) { $('sNote').textContent = t; }
  function place(id, i) {
    if (i >= S.n) return;
    const was = S.sockets.indexOf(id), other = S.sockets[i];
    const spellsAfter = S.sockets.slice(0, S.n).filter((q, k) => q && k !== i && k !== was && SIG[q].kind === 'spell').length + (SIG[id].kind === 'spell' ? 1 : 0) + (was >= 0 && other && SIG[other].kind === 'spell' ? 1 : 0);
    if (spellsAfter > 2) { note('Two spell buttons only. Take a spell out first.'); return; }
    if (was >= 0) S.sockets[was] = other; S.sockets[i] = id; note(`${SIG[id].name} socketed.`); renderPanel();
  }
  function unsocket(i) { const id = S.sockets[i]; if (!id) return; S.sockets[i] = null; note(`${SIG[id].name} taken out.`); renderPanel(); }
  function tapSigil(id) { const at = S.sockets.indexOf(id); if (at >= 0 && at < S.n) { unsocket(at); return; }
    let i = S.sockets.slice(0, S.n).indexOf(null); if (i < 0) { note('All sockets are full. Tap a socket to empty it.'); return; } place(id, i); }
  function renderPanel() {
    $('sShip').textContent = P.ship.name;
    for (const b of document.querySelectorAll('[data-n]')) b.setAttribute('aria-pressed', String(+b.dataset.n === S.n));
    const sp = spells();
    $('sockets').innerHTML = S.sockets.slice(0, S.n).map((id, i) => { const g = id && SIG[id], tag = !g ? 'Empty' : g.kind === 'aura' ? 'Aura' : `Spell, key ${'QR'[sp.indexOf(id)]}`;
      return `<button type="button" class="socket${g ? ' full' : ''}" data-s="${i}" aria-label="Socket ${i + 1}: ${g ? g.name : 'empty'}"><canvas width="24" height="24" data-icon="${id || ''}"></canvas><b>${g ? g.name : 'Socket ' + (i + 1)}</b><span>${tag}</span></button>`; }).join('');
    const card = g => { const at = S.sockets.indexOf(g.id), inn = at >= 0 && at < S.n, cost = g.kind === 'spell' ? `${g.cost} ${S.cost === 'ward' ? 'ward' : 'magic'}` : `ring +${g.ring}`;
      return `<button type="button" class="card${inn ? ' in' : ''}" data-id="${g.id}"><canvas width="24" height="24" data-icon="${g.id}"></canvas><span class="ct"><b>${g.name}</b><i>${cost}${inn ? ', in a socket' : ''}</i><span>${g.text}</span></span></button>`; };
    $('traySpells').innerHTML = SIGILS.filter(g => g.kind === 'spell').map(card).join('');
    $('trayAuras').innerHTML = SIGILS.filter(g => g.kind === 'aura').map(card).join('');
    drawShipPlan(); paintIcons(0);
  }
  function paintIcons(t) { for (const c of sheet.querySelectorAll('canvas[data-icon]')) drawIcon(c, c.dataset.icon || null, t); }
  function drawShipPlan() {  // the hull with its internal sockets marked along the spine
    const c = $('sPlan'), s = P.ship, q = c.getContext('2d'); if (!s.flat) return; c.width = s.W + 8; c.height = s.H + 8; q.imageSmoothingEnabled = false; q.drawImage(s.flat, 4, 4);
    const sp = Math.min(9, (s.H * .5) / Math.max(1, S.n)), y0 = s.piv[1] + 4 - sp * (S.n - 1) / 2;
    for (let i = 0; i < S.n; i++) { const X = s.piv[0] + 4, Y = Math.round(y0 + i * sp), id = S.sockets[i];
      polyN(q, X, Y, 3.5, 6, Math.PI / 6, '#070a16'); polyN(q, X, Y, 3, 6, Math.PI / 6, id ? V[5] : V[1]); if (id) { px(q, X, Y, SIG[id].kind === 'aura' ? V[3] : PRISM[1]); px(q, X + 1, Y, V[4]); px(q, X, Y - 1, V[4]); } }
  }
  // drag a sigil into a socket (or tap it); drag a socketed one out to take it out
  // on touch, a quick vertical swipe scrolls the panel; a sideways move or a short hold starts a drag
  let drag = null; const ghost = $('dragGhost'), panelEl = sheet.querySelector('.panel');
  sheet.addEventListener('pointerdown', e => { const el = e.target.closest('[data-id],[data-s]'); if (!el) return;
    const id = el.dataset.id || S.sockets[+el.dataset.s]; drag = {el, id, from: el.dataset.s !== undefined ? +el.dataset.s : -1, x0: e.clientX, y0: e.clientY, t0: performance.now(), touch: e.pointerType === 'touch', mode: null, st0: panelEl.scrollTop}; });
  addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.mode && Math.hypot(dx, dy) > 8) drag.mode = drag.touch && performance.now() - drag.t0 < 250 && Math.abs(dy) > Math.abs(dx) ? 'scroll' : drag.id ? 'drag' : 'scroll';
    if (drag.mode === 'scroll') { panelEl.scrollTop = drag.st0 - dy; return; }
    if (drag.mode === 'drag') { ghost.hidden = false; ghost.textContent = SIG[drag.id].name; ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
      const over = document.elementFromPoint(e.clientX, e.clientY); for (const sk of sheet.querySelectorAll('.socket')) sk.classList.toggle('over', !!over && sk.contains(over)); } });
  addEventListener('pointerup', e => { if (!drag) return; const d = drag; drag = null; ghost.hidden = true;
    if (d.mode === 'scroll') return;
    if (!d.mode) { if (d.from >= 0) unsocket(d.from); else if (d.id) tapSigil(d.id); return; }
    const over = document.elementFromPoint(e.clientX, e.clientY), sk = over && over.closest && over.closest('.socket');
    if (sk) place(d.id, +sk.dataset.s); else if (d.from >= 0) unsocket(d.from); else renderPanel(); });
  addEventListener('pointercancel', () => { drag = null; ghost.hidden = true; });
  sheet.addEventListener('click', e => { if (e.target.closest('[data-id],[data-s]')) e.preventDefault(); });
  sheet.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const el = e.target.closest('[data-id],[data-s]'); if (!el) return; e.preventDefault();
    if (el.dataset.s !== undefined) unsocket(+el.dataset.s); else tapSigil(el.dataset.id); });

  // a small hook for scripted checks (Playwright): stage scenes without touching how the toy plays
  window.SANDBOX = {P, S, foes, get missiles() { return missiles; }, get picks() { return picks; }, get seeds() { return seeds; }, clear() { for (const L of [bolts, shells, bits, wake, fx, ebolts, missiles, arcs, seeds, fields, ghosts, ripples]) L.length = 0; }, cast(i) { const was = P.paused; P.paused = false; cast(i); P.paused = was; }, togglePanel, setCost, pick, hitPlayer, renderPanel,
    pause(on) { P.paused = on; }, step(n) { for (let i = 0; i < n; i++) step(); render(); },
    sockets(list, n) { S.n = n || list.length; S.sockets = [0, 1, 2, 3].map(i => list[i] || null); hudKey = ''; if (panelOpen) renderPanel(); },
    place(i, dx, dy) { const f = foes[i]; f.dead = 0; f.hp = f.max; f.x = (P.x + dx + WORLD) % WORLD; f.y = (P.y + dy + WORLD) % WORLD; f.hx = f.x; f.hy = f.y; f.vx = f.vy = 0; },
    missile(dx, dy) { missiles.push({kind: 'missile', x: P.x + dx, y: P.y + dy, vx: 0, vy: 0, ang: Math.atan2(-dx, dy), hp: 2, life: 420, hit: 0}); },
    pickAt(dx, dy) { picks.push({x: P.x + dx, y: P.y + dy, vx: 0, vy: 0, t: 0}); }};

  pick(0); setCost('ward'); msgT = 1;
  let last = performance.now(), acc = 0, iconTick = 0;
  function loop(now) { acc += Math.min(100, now - last); last = now;
    while (acc >= 1000 / 60) { if (!P.paused) step(); acc -= 1000 / 60; }
    render(); if (panelOpen && !STILL && ++iconTick % 3 === 0) paintIcons(iconTick);
    requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
}
boot();
}
