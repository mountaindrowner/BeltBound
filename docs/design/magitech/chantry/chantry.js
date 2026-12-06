// The Chantry ships, live: floating parts drift, sigil rings turn in 3D, censers swing and burn purple,
// ribbons and roots trail, shards orbit. Every canvas with data-ship draws one ship from window.CHANTRY.
{
const M = {d: '#241a5c', m: '#5a4ae0', l: '#8fa0ff', w: '#eef0ff'};
const PRISM = ['#ff9ad5', '#7ff0ff', '#fff3a0'];
const FIRE = ['#eef0ff', '#c8ceff', '#a3a8ff', '#7d6cf0', '#5a4ae0', '#3d2fa8', '#241a5c'];
const FLASH = {m: '#8fa0ff', l: '#eef0ff', w: '#eef0ff'};
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const TAU = Math.PI * 2;
function px(x, X, Y, col, a = 1) { if (a <= 0) return; x.globalAlpha = Math.min(1, a); x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y), 1, 1); x.globalAlpha = 1; }
function line(x, x0, y0, x1, y1, col, a = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (let i = 0; i < 300; i++) { px(x, x0, y0, col, a); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
const SIDES = {flight: 4, weapon: 3, ward: 6};

// a sigil ring seen at a tilt: the far half is drawn behind the ship, the near half in front
function ring(x, f, t, near) {
  const rot = t * 0.025 * f.spd, N = Math.max(40, Math.round(f.rx * 5));
  for (let k = 0; k < N; k++) {
    const a = k / N * TAU, back = Math.sin(a) < 0; if (back === near) continue;
    if ((k + (t >> 2)) % 9 === 8) continue;
    px(x, f.x + Math.cos(a) * f.rx, f.y + Math.sin(a) * f.ry, back ? M.m : M.l, back ? 0.75 : 1);
  }
  for (let j = 0; j < 12; j++) { const a = rot + j * TAU / 12, back = Math.sin(a) < 0; if (back === near) continue;
    px(x, f.x + Math.cos(a) * f.rx * 1.18, f.y + Math.sin(a) * f.ry * 1.18, j % 3 ? (back ? M.m : M.l) : M.w, back ? 0.7 : 1); }
  const r2 = 0.66;
  if (f.job === 'mining') {
    for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, back = Math.sin(a) < 0; if (back !== near) px(x, f.x + Math.cos(a) * f.rx * 0.42, f.y + Math.sin(a) * f.ry * 0.42, back ? M.m : M.l); }
    if (near) { const a = -rot * 1.6; line(x, f.x - Math.cos(a) * f.rx * 0.8, f.y - Math.sin(a) * f.ry * 0.8, f.x + Math.cos(a) * f.rx * 0.8, f.y + Math.sin(a) * f.ry * 0.8, M.w); }
  } else {
    const n = SIDES[f.job], V = [];
    for (let k = 0; k < n; k++) { const a = -rot * 1.5 + k * TAU / n; V.push([a, f.x + Math.cos(a) * f.rx * r2, f.y + Math.sin(a) * f.ry * r2]); }
    for (let k = 0; k < n; k++) { const p = V[k], q = V[(k + 1) % n], mid = Math.atan2(Math.sin(p[0]) + Math.sin(q[0]), Math.cos(p[0]) + Math.cos(q[0])), back = Math.sin(mid) < 0;
      if (back !== near) line(x, p[1], p[2], q[1], q[2], back ? M.m : M.l, back ? 0.7 : 1); }
  }
  if (near) { const a = rot * 2.3; if (Math.sin(a) > 0) px(x, f.x + Math.cos(a) * f.rx, f.y + Math.sin(a) * f.ry, PRISM[(t >> 3) % 3]); }
}
function shards(x, f, t, near) {
  for (let k = 0; k < f.n; k++) { const a = t * 0.02 * f.spd + k * TAU / f.n, back = Math.sin(a) < 0; if (back === near) continue;
    const X = Math.round(f.x + Math.cos(a) * f.rx), Y = Math.round(f.y + Math.sin(a) * f.ry), al = back ? 0.65 : 1;
    const S = [[0, -3, '#0a0b14'], [-1, -2, '#0a0b14'], [1, -2, '#0a0b14'], [-2, -1, '#0a0b14'], [2, -1, '#0a0b14'], [-2, 0, '#0a0b14'], [2, 0, '#0a0b14'], [-2, 1, '#0a0b14'], [2, 1, '#0a0b14'], [-1, 2, '#0a0b14'], [1, 2, '#0a0b14'], [0, 3, '#0a0b14'],
      [0, -2, M.w], [-1, -1, M.l], [0, -1, M.w], [1, -1, M.m], [-1, 0, M.l], [0, 0, M.l], [1, 0, M.d], [-1, 1, M.m], [0, 1, M.m], [1, 1, M.d], [0, 2, M.d]];
    for (const [u, v, c] of S) px(x, X + u, Y + v, c, al);
    if (!back && (t + k * 7) % 40 < 3) px(x, X - 1, Y - 1, PRISM[k % 3]); }
}
function ribbon(x, f, t) {
  for (let i = 0; i < f.len; i++) { const w = Math.sin(i / 4 - t / 9 + f.ph) * (1 + i / f.len * 3), X = f.x + w, Y = f.y + i, a = 1 - i / f.len;
    px(x, X, Y, i % 5 === 3 ? M.l : '#e2d8bc', a); px(x, X + 1, Y, '#b8ab8c', a * 0.9); }
}
function roots(x, f, t) {
  f.pts.forEach(([rx, ry], j) => { for (let i = 0; i < f.len; i++) { const X = rx + Math.sin(i / 5 - t / 16 + j * 1.7) * (i / f.len) * 4 + (j - 1.5) * i / f.len * 3, Y = ry + i;
    px(x, X, Y, i % 3 ? '#4f3624' : '#2e2016', 1 - i / f.len * 0.6); if (i % 8 === 6 && ((t >> 3) + j + i) % 4 === 0) px(x, X, Y, M.l); } });
}
function flame(x, cx, yb, w, len, t) {
  const L = len + Math.round(Math.sin(t * 0.7 + cx) * 1.5 + rnd() * 2), half = w / 2;
  for (let i = 0; i < L; i++) { const f = i / Math.max(1, L - 1), hw = half * (1 - f * 0.85);
    for (let xx = Math.floor(cx - hw); xx <= Math.ceil(cx + hw); xx++) { const e = Math.abs(xx + 0.5 - cx) / (hw + 0.6), k = Math.min(FIRE.length - 1, Math.floor(f * 4.5 + e * 2.5 + rnd() * 0.8));
      const a = (1 - f) ** 0.6 * (1 - 0.3 * e); if (a > 0.12) px(x, xx, yb + i, FIRE[k], a); } }
}
function bead(x, X, Y, col, a, ring) {  // the Chantry wake: little rings and dots like prayer beads
  if (!ring) { px(x, X, Y, col, a); return; }
  for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) px(x, X + u, Y + v, col, a);
}
function tetra(x, cx, cy, s, ax, ay, pal) {
  const V = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]], E = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
  const P = V.map(([a, b, c]) => { const y1 = b * Math.cos(ax) - c * Math.sin(ax), z1 = b * Math.sin(ax) + c * Math.cos(ax); const x2 = a * Math.cos(ay) + z1 * Math.sin(ay), z2 = -a * Math.sin(ay) + z1 * Math.cos(ay); const k = 4 / (4 + z2); return [cx + x2 * s * k, cy + y1 * s * k, z2]; });
  for (const [i, j] of E) { const z = (P[i][2] + P[j][2]) / 2; line(x, P[i][0], P[i][1], P[j][0], P[j][1], z > 0.2 ? pal.m : pal.l, z > 0.2 ? 0.7 : 1); }
}

async function run(cv) {
  const S = (window.CHANTRY || []).find(s => s.id === cv.dataset.ship); if (!S) return;
  const PAD = +(cv.dataset.pad || 0), W = S.W, H = S.H + PAD; cv.width = W; cv.height = H; const x = cv.getContext('2d');
  const L = await Promise.all(S.layers.map(async l => ({...l, img: await load(l.src), gimg: l.glow ? await load(l.glow) : null})));
  const byId = Object.fromEntries(L.map(l => [l.id, l]));
  const stars = Array.from({length: Math.round(W * H / 220)}, () => ({x: rnd() * W, y: rnd() * H, z: 0.3 + rnd() * 0.7}));
  const beads = [], motes = [], bolts = []; let t = Math.floor(rnd() * 200), fl = 0;
  const off = (id, tt) => { const l = byId[id]; if (!l) return [0, 0]; const b = l.bob, a = tt / b.per * TAU + b.ph; return [Math.round(b.ax * Math.sin(a)), Math.round(b.ay * Math.sin(a * 1.0 + 0.6))]; };
  function frame() {
    t++; x.fillStyle = '#070a16'; x.fillRect(0, 0, W, H);
    for (const s of stars) { s.y += 0.35 * s.z; if (s.y > H) { s.y = 0; s.x = rnd() * W; } px(x, s.x, s.y, s.z > 0.7 ? '#9aa7c7' : '#3a4560'); }
    x.save(); x.translate(0, PAD);
    for (const f of S.fx) {
      if (f.t === 'ring') ring(x, f, t, false); else if (f.t === 'shards') shards(x, f, t, false);
      else if (f.t === 'ribbon') ribbon(x, f, t); else if (f.t === 'roots') roots(x, f, t);
      else if (f.t === 'flame') { const [dx, dy] = f.layer ? off(f.layer, t) : [0, 0]; flame(x, f.x + dx + 0.5, f.y + dy, f.w, f.len, t);
        if (t % 5 === 0) beads.push({x: f.x + dx + (rnd() - 0.5) * 4, y: f.y + dy + f.len, ring: rnd() < 0.45, life: 1}); }
    }
    for (const b of beads) { b.y += 0.7; b.life -= 0.016; bead(x, b.x, b.y, b.life > 0.5 ? M.l : M.m, b.life, b.ring); }
    while (beads.length && beads[0].life <= 0) beads.shift();
    for (const f of S.fx) if (f.t === 'chain') { const [dx, dy] = off(f.to, t), ex = f.x + dx, ey = f.ey + dy, n = Math.max(1, Math.round(Math.hypot(ex - f.x, ey - f.y) / 2));
      for (let i = 0; i <= n; i++) px(x, f.x + (ex - f.x) * i / n, f.y + (ey - f.y) * i / n, i % 2 ? '#6b4a1e' : '#a8782e'); }
    const pulse = 0.7 + 0.3 * Math.sin(t / 12);
    for (const l of L) { if (!l.img) continue; const [dx, dy] = off(l.id, t); x.drawImage(l.img, dx, dy); if (l.gimg) { x.globalAlpha = pulse; x.drawImage(l.gimg, dx, dy); x.globalAlpha = 1; } }
    for (const f of S.fx) {
      if (f.t === 'ring') ring(x, f, t, true); else if (f.t === 'shards') shards(x, f, t, true);
      else if (f.t === 'motes' && t % 4 === 0) motes.push({x: f.x + rnd() * f.w, y: f.y, life: 1});
      else if (f.t === 'conjure') { const c = t % 120; let r = 0; if (c < 15) r = 3 * c / 15; else if (c < 95) r = 3 + Math.sin(c / 3) * 0.6; else if (c < 108) r = 3 * (1 - (c - 95) / 13);
        if (c >= 25 && c <= 85 && (c - 25) % 12 === 0) { bolts.push({x: f.x, y: f.y - 3}); fl = 3; }
        if (r > 0.3) tetra(x, f.x + 0.5, f.y, r, c / 6, c / 4, fl ? FLASH : M); if (fl) fl--; }
    }
    for (const b of bolts) { b.y -= 3; for (let k = 0; k < 4; k++) px(x, b.x, b.y + k * 2, k ? M.l : M.w, 1 - k * 0.22); px(x, b.x + 1, b.y + 1, M.l, 0.6); }
    while (bolts.length && bolts[0].y < -PAD - 10) bolts.shift();
    for (const m of motes) { m.y += 0.6; m.life -= 0.025; px(x, m.x, m.y, m.life > 0.6 ? M.w : M.l, m.life); }
    while (motes.length && motes[0].life <= 0) motes.shift();
    x.restore();
  }
  frame(); if (!STILL) setInterval(frame, 50);
}
document.querySelectorAll('canvas[data-ship]').forEach(run);
}
