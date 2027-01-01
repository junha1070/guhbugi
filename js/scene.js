'use strict';
/* 실사풍 깊은 바다 : 바위·모래·해저 아치·구름을 노이즈로 픽셀 단위 조명 계산해 한 번 구워두고,
   빛기둥·물그림자·해초·물고기·해파리·고래를 그 위에서 움직인다 */
const W = 450, H = 800, SURF = 290, FLOOR = 655;

const glowCache = {};
function glow(c, x, y, r, col, a) { // 빛번짐
  if (a <= 0.004) return;
  let s = glowCache[col];
  if (!s) { s = glowCache[col] = makeCanvas(96, 96); const g = s.getContext('2d'), q = g.createRadialGradient(48, 48, 0, 48, 48, 48); q.addColorStop(0, rgba(col, 1)); q.addColorStop(0.22, rgba(col, 0.55)); q.addColorStop(0.55, rgba(col, 0.14)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.fillRect(0, 0, 96, 96); }
  const o = c.globalAlpha; c.globalAlpha = Math.min(1, a); c.drawImage(s, x - r, y - r, r * 2, r * 2); c.globalAlpha = o;
}

/* ---------- 노이즈 ---------- */
const PERM = (() => { const R = rng(9137), p = new Float32Array(65536); for (let i = 0; i < 65536; i++) p[i] = R(); return p; })();
function vnoise(x, y, wrap) {
  let xi = Math.floor(x), yi = Math.floor(y); const fx = x - xi, fy = y - yi, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  let x1 = xi + 1; if (wrap) { xi = ((xi % wrap) + wrap) % wrap; x1 = ((x1 % wrap) + wrap) % wrap; } xi &= 255; x1 &= 255; yi &= 255; const y1 = (yi + 1) & 255;
  const a = PERM[yi * 256 + xi], b = PERM[yi * 256 + x1], c = PERM[y1 * 256 + xi], d = PERM[y1 * 256 + x1]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o, wrap) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y, wrap); n += a; if (wrap) { x *= 2; y = y * 2 + 9.1; wrap *= 2; } else { const q = x * 1.62 + y * 1.18 + 17.3; y = y * 1.62 - x * 1.18 + 39.1; x = q; } a *= 0.5; } return s / n; }
function ridged(x, y, o) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { const v = 1 - Math.abs(vnoise(x, y) * 2 - 1); s += a * v * v; n += a; const q = x * 1.66 + y * 1.24 + 11.7; y = y * 1.66 - x * 1.24 + 45.3; x = q; a *= 0.5; } return s / n; }
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function bake(w, h, k, fn) {
  const v = makeCanvas(w * k, h * k), c = v.getContext('2d'), im = c.createImageData(v.width, v.height), d = im.data, o = [0, 0, 0, 0];
  for (let j = 0, i = 0; j < v.height; j++) for (let q = 0; q < v.width; q++, i += 4) { o[3] = 0; fn(q / k, j / k, o); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = o[3] * 255; }
  c.putImageData(im, 0, 0); return v;
}

const Scene = (() => {
  const env = { night: 0, golden: 0, cloud: 0, rain: 0, snow: 0, flash: 0, murk: 0, flow: 0 };
  let far, floor, rock, clouds, glint, caus, beam, grain, bolt = null, drops = [], stars = [], rings = [], dust = [], fish = [], jelly = [];
  const R0 = rng(4242);
  for (let i = 0; i < 90; i++) drops.push({ x: R0() * (W + 60), y: R0() * SURF, v: 620 + R0() * 260, l: 11 + R0() * 9 });
  for (let i = 0; i < 90; i++) stars.push({ x: R0() * W, y: R0() * 240, r: 0.3 + R0() * 0.9, p: R0() * 9 });
  for (let i = 0; i < 80; i++) dust.push({ x: R0() * W, y: R0() * 370, r: 0.35 + R0() * R0() * 1.9, v: 2 + R0() * 6, p: R0() * 9 });
  for (let i = 0; i < 34; i++) fish.push({ a: R0() * TAU, r: 0.25 + R0() * 0.75, y: R0() - 0.5, s: 0.7 + R0() * 0.6, p: R0() * 9 });
  for (let i = 0; i < 4; i++) jelly.push({ x: 50 + i * 88 + R0() * 40, y: R0() * 330, s: 0.35 + R0() * 0.5, p: R0() * 9, col: ['#bfe6ff', '#e6c9ff', '#c3fff0', '#ffd6ee'][i] });

  /* ---------- 굽기 (처음 한 번만) ---------- */
  function build() {
    if (far) return; const K = 1.4;
    // 해저 성당 : 뾰족 아치를 이룬 거대한 바위 회랑 (y 300~700)
    const LAY = [{ cx: [64, 176, 288, 400], w: 41, sp: 505, rg: 372, col: [70, 146, 178], a: 0.5 }, { cx: [112, 292, 472], w: 68, sp: 520, rg: 345, col: [38, 102, 142], a: 0.72 }, { cx: [205], w: 158, sp: 560, rg: 300, col: [14, 56, 92], a: 0.9 }];
    far = bake(W, 400, 1.2, (x, y0, o) => {
      const y = y0 + 300; let r = 0, g = 0, b = 0, A = 0;
      for (let l = 0; l < 3; l++) {
        const L = LAY[l], f = 0.011 * (3 - l) + 0.008, n = fbm(x * f * 2 + l * 40, y * f * 2, 4) - 0.5, rg = L.rg + (fbm(x * 0.02 + l * 9, 3.3, 4) - 0.5) * 130; let inside = -99;
        for (const cx of L.cx) { const w = L.w + n * L.w * 0.42, rr = w * 1.75, dy = L.sp - y, half = dy > 0 ? (dy < rr ? Math.sqrt(rr * rr - dy * dy) - (rr - w) : -99) : w + (y - L.sp) * -0.05; inside = Math.max(inside, half - Math.abs(x - cx)); }
        const m = sstep(0, 5 + (2 - l) * 2, -inside) * sstep(0, 12, y - rg); if (m <= 0) continue;
        const t = ridged(x * f * 3 + l * 7, y * f * 1.6, 4), rim = Math.exp(inside / (7 + l * 4)) * 0.75, top = Math.exp(-(y - rg) / 26) * 0.5, lit = 0.45 + t * 0.75 + rim + top, haze = sstep(560, 690, y) * 0.55, al = m * L.a;
        const cr = lerp(L.col[0] * lit, 36, haze), cg = lerp(L.col[1] * lit, 98, haze), cb = lerp(L.col[2] * lit, 132, haze); r = lerp(r, cr, al / Math.max(al + A * (1 - al), 0.001)); g = lerp(g, cg, al / Math.max(al + A * (1 - al), 0.001)); b = lerp(b, cb, al / Math.max(al + A * (1 - al), 0.001)); A = al + A * (1 - al);
      } o[0] = r; o[1] = g; o[2] = b; o[3] = A;
    });
    // 모래 바닥 : 원근이 있는 물결무늬 (y 610~800)
    const sand = (U, V) => Math.sin(V * 11 + fbm(U * 0.9, V * 0.6, 3) * 11 + U * 0.5) * 0.13 * (0.3 + fbm(U * 0.5 + 4, V * 0.5, 2)) + fbm(U * 1.1, V * 1.1, 4) * 0.8;
    floor = bake(W, 190, K, (x, y0, o) => {
      const e = 30 + (fbm(x * 0.011, 1.7, 3) - 0.5) * 34, al = sstep(0, 15, y0 - e); if (al <= 0) return; const v = (y0 + 22) / 212, Z = 1 / v, U = (x - 225) * Z * 0.016 + 30, V = Z * 3 + 10, h = sand(U, V), du = sand(U + 0.05, V) - h, dv = sand(U, V + 0.05) - h;
      const lit = clamp(0.74 - du * 1.9 + dv * 2.3, 0.3, 1.25), gr = (PERM[((y0 * 97 | 0) * 251 + (x * 89 | 0)) & 65535] - 0.5) * 20 * v, fog = Math.pow(1 - v, 1.3) * 0.95, vg = 1 - 0.35 * Math.pow(Math.abs(x - 225) / 225, 2);
      o[0] = lerp(178 * lit * vg + gr, 34, fog); o[1] = lerp(186 * lit * vg + gr, 96, fog); o[2] = lerp(172 * lit * vg + gr + 12, 132, fog); o[3] = al;
    });
    { const c = floor.getContext('2d'), R = rng(31); c.save(); c.scale(K, K); const ps = []; for (let i = 0; i < 44; i++) { const d = R() * R(); ps.push([R() * W, 66 + d * 118, 1.4 + (0.25 + d) * 9 * (0.4 + R()), R(), R()]); } ps.sort((a, b) => a[1] - b[1]).forEach(p => { const g = c.createRadialGradient(p[0] + p[2] * 0.4, p[1] + p[2] * 0.5, 0, p[0] + p[2] * 0.4, p[1] + p[2] * 0.5, p[2] * 1.7); g.addColorStop(0, 'rgba(14,34,48,.55)'); g.addColorStop(1, 'rgba(14,34,48,0)'); c.fillStyle = g; c.fillRect(p[0] - 30, p[1] - 30, 60, 60); const col = mix(mix('#7c8a8c', '#a08f7e', p[3]), '#5b7686', p[4] * 0.6); shade(c, () => { c.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = p[2] * (0.84 + 0.2 * PERM[(i * 37 + (p[3] * 999 | 0)) & 65535]); c.lineTo(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r * 0.66); } c.closePath(); }, mix(col, '#eef6f0', 0.5), col, mix(col, '#0d2230', 0.7), p[0] - p[2] * 0.35, p[1] - p[2] * 0.45, p[2] * 1.35, null); }); c.restore(); }
    // 바다 위로 솟은 바위 (x 270~450, y 240~700)
    const EP = [[240, 308], [262, 294], [300, 291], [350, 304], [400, 320], [450, 344], [520, 366], [600, 384], [700, 398]], left = y => { for (let i = 0; i < EP.length - 1; i++) if (y <= EP[i + 1][0]) return lerp(EP[i][1], EP[i + 1][1], sstep(EP[i][0], EP[i + 1][0], y)); return 398; };
    const hgt = (x, y) => ridged(x * 0.021, y * 0.016, 5) * 1.5 + fbm(x * 0.09, y * 0.075, 4) * 0.75 + fbm(x * 0.4, y * 0.4, 2) * 0.13;
    rock = bake(180, 460, K, (x0, y0, o) => {
      const x = x0 + 270, y = y0 + 240, le = left(y) + (fbm(3.1, y * 0.035, 4) - 0.5) * 34, tp = 256 + (fbm(x * 0.05, 8.8, 4) - 0.5) * 9 + Math.max(0, 312 - x) * 0.45, d = Math.min(x - le, (y - tp) * 1.6); if (d <= 0) return;
      const h = hgt(x, y), nx = (hgt(x + 0.8, y) - h) * 3.6 - Math.exp(-(x - le) / 13) * 1.1, ny = (hgt(x, y + 0.8) - h) * 3.6 - Math.exp(-(y - tp) / 9) * 1.3, l = 1 / Math.sqrt(nx * nx + ny * ny + 1), lit = clamp((nx * -0.5 + ny * -0.72 + 0.48) * l, 0, 1) * 1.15 + 0.16, ao = 0.55 + 0.45 * sstep(0.5, 1.5, h);
      let r = 158, g = 146, b = 132; const t = fbm(x * 0.03 + 50, y * 0.03, 3); r += (t - 0.5) * 60; g += (t - 0.5) * 48; b += (t - 0.5) * 34; const moss = sstep(0.5, 0.66, fbm(x * 0.06 + 9, y * 0.06, 4)) * (y < 284 ? sstep(28, 4, y - tp) * 0.75 : sstep(430, 300, y) * 0.6); r = lerp(r, 92, moss); g = lerp(g, 122, moss); b = lerp(b, 62, moss);
      const wet = sstep(280, 288, y) * (1 - 0.4 * sstep(300, 320, y)) * 0.5; let s = lit * ao * (1 - wet); r *= s; g *= s; b *= s;
      if (y > SURF) { const q = sstep(SURF, 680, y); r = lerp(r * 0.55, 12, q * 0.72 + 0.04); g = lerp(g * 0.82 + 8, 52, q * 0.72); b = lerp(b * 0.95 + 18, 84, q * 0.72); } o[0] = r; o[1] = g; o[2] = b; o[3] = clamp(d * 0.9, 0, 1);
    });
    // 구름 (좌우로 이어지는 900px)
    clouds = bake(900, 210, 0.9, (x, y, o) => { const D = yy => { const f = fbm(x / 112.5 + (fbm(x / 112.5, yy * 0.02 + 30, 3, 8) - 0.5) * 0.9, yy * 0.021, 6, 8); return sstep(0.47, 0.72, f) * sstep(0, 60, yy) * (1 - 0.45 * sstep(150, 210, yy)); }; const a = D(y); if (a <= 0.003) return; const lit = clamp(1 - (D(Math.max(0, y - 13)) - a * 0.35) * 0.85, 0.35, 1); o[0] = lerp(122, 255, lit); o[1] = lerp(134, 248, lit); o[2] = lerp(168, 246, lit); o[3] = Math.min(0.96, a); });
    glint = bake(900, 34, 1, (x, y, o) => { const p = 0.35 + y / 34, n = fbm(x / 18.75, y * 0.55 / p, 3, 48); o[0] = 255; o[1] = 250; o[2] = 240; o[3] = sstep(0.57, 0.8, n) * (0.25 + 0.6 * y / 34); });
    // 물그림자(코스틱) : 이음새 없는 타일
    caus = bake(256, 256, 1, (x, y, o) => { const px = x / 256 * TAU - 250, py = y / 256 * TAU - 250; let ix = px, iy = py, s = 1; for (let n = 1; n <= 5; n++) { const t = 2.3 * (1 - 3.5 / n), a = px + Math.cos(t - ix) + Math.sin(t + iy), b = py + Math.sin(t - iy) + Math.cos(t + ix); ix = a; iy = b; s += 1 / Math.hypot(px / (Math.sin(ix + t) / 0.005), py / (Math.cos(iy + t) / 0.005)); } s = 1.17 - Math.pow(s / 5, 1.4); s = Math.pow(Math.abs(s), 8); o[0] = 215; o[1] = 250; o[2] = 255; o[3] = clamp(s, 0, 1); });
    beam = bake(64, 128, 1, (x, y, o) => { const u = (x - 32) / 32; o[0] = 205; o[1] = 240; o[2] = 255; o[3] = Math.exp(-u * u * 5.5) * Math.pow(1 - y / 128, 1.5) * sstep(0, 5, y) * (1 - u * u); });
    grain = bake(W, H, 0.5, (x, y, o) => { const v = Math.hypot((x - 225) / 300, (y - 430) / 520); o[0] = 2; o[1] = 12; o[2] = 30; o[3] = sstep(0.62, 1.25, v) * 0.62; });
  }

  /* ---------- 다시마 ---------- */
  const kelp = { back: [], front: [] };
  [[10, 330, 1], [28, 270, 0.9], [52, 210, 0.75], [80, 130, 0.6], [338, 110, 0.55], [372, 170, 0.7], [408, 250, 0.85], [436, 300, 1]].forEach(a => kelp.back.push({ x: a[0], h: a[1], s: a[2], p: R0() * 9, y: FLOOR + 4 + R0() * 18 }));
  [[-8, 330, 1.5], [22, 190, 1.15], [444, 240, 1.3], [462, 360, 1.6]].forEach(a => kelp.front.push({ x: a[0], h: a[1], s: a[2], p: R0() * 9, y: H - 20 }));
  function drawKelp(c, p, t, front) {
    const at = k => [p.x + Math.sin(t * 0.55 + p.p + k * 2.4) * 24 * k * k + Math.sin(t * 0.95 + p.p * 2 + k * 5) * 6 * k + env.flow * 60 * k, p.y - p.h * k], n = Math.round(p.h / (13 * p.s));
    const base = front ? '#0a2a36' : '#1d4f4a', tip = front ? '#17505a' : '#8ba661';
    c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 14; i++) { const q = at(i / 14); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.lineWidth = 2.6 * p.s; c.strokeStyle = mix(base, tip, 0.25); c.stroke();
    for (let i = 1; i <= n; i++) {
      const k = i / n, q = at(k), d = i % 2 ? 1 : -1, l = (30 - 9 * k) * p.s, a = d * (1.15 - k * 0.35) + Math.sin(t * 1.1 + i * 0.8 + p.p) * 0.2, sx = Math.sin(a), sy = -Math.cos(a), nx = -sy, ny = sx, w = 4.6 * p.s, cv = Math.sin(t * 0.9 + i + p.p) * 5 * p.s + 6 * p.s;
      const ex = q[0] + sx * l, ey = q[1] + sy * l + cv, mx = q[0] + sx * l * 0.5, my = q[1] + sy * l * 0.5 + cv * 0.1; c.beginPath(); c.moveTo(q[0], q[1]); c.bezierCurveTo(mx + nx * w, my + ny * w, mx + nx * w * 0.7 + sx * l * 0.2, my + ny * w * 0.7, ex, ey); c.bezierCurveTo(mx - nx * w * 0.7 + sx * l * 0.2, my - ny * w * 0.7, mx - nx * w, my - ny * w, q[0], q[1]);
      const deep = clamp((q[1] - 330) / 340, 0, 1); c.fillStyle = mix(mix(tip, base, deep * 0.85), d > 0 ? '#c7d98a' : '#0d3340', front ? 0.05 : d > 0 ? 0.16 * (1 - deep) : 0.28); c.fill();
      if (!front) { c.beginPath(); c.moveTo(q[0], q[1]); c.quadraticCurveTo(mx, my, ex, ey); c.lineWidth = 0.6; c.strokeStyle = 'rgba(225,245,190,.22)'; c.stroke(); ell(c, q[0] + sx * 3 * p.s, q[1] + sy * 3 * p.s, 2.2 * p.s, 1.8 * p.s); c.fillStyle = mix('#a3ad5e', base, deep * 0.8); c.fill(); }
    }
  }

  const tone = (day, gold, night, wet) => { let x = mix(day, gold, env.golden * (1 - env.night)); x = mix(x, night, env.night); return mix(x, wet, clamp(env.cloud * 0.35 + env.rain * 0.4, 0, 0.8) * (1 - env.night * 0.6)); };
  const waveY = (x, t) => SURF + Math.sin(x * 0.021 + t * 0.9) * 3 + Math.sin(x * 0.047 - t * 1.3) * 1.5 + Math.sin(x * 0.11 + t * 2) * 0.6;
  function waterPath(c, t) { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 6) c.lineTo(x, waveY(x, t)); c.lineTo(W, H); c.closePath(); }
  function scroll(c, img, y, w, h, off) { const o = ((off % w) + w) % w; c.drawImage(img, -o, y, w, h); if (o > w - W) c.drawImage(img, w - o, y, w, h); }
  function beams(c, t, n, str, seed) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const p = i * 2.39 + seed, x = ((i + 0.5) / n) * 520 - 20 + Math.sin(t * 0.09 + p) * 34, a = str * (0.45 + 0.55 * Math.sin(t * (0.17 + (i % 4) * 0.05) + p * 3)); if (a <= 0.01) continue; c.save(); c.translate(x, SURF - 8); c.rotate((x - 225) * -0.0011 + 0.1); c.globalAlpha = a; const w = 26 + (i * 37 % 60); c.drawImage(beam, -w / 2, 0, w, 330 + (i * 53 % 130)); c.restore(); } c.restore(); }
  function causticFloor(c, t, y0, y1, a) { c.save(); c.beginPath(); c.rect(0, y0, W, y1 - y0); c.clip(); c.globalCompositeOperation = 'lighter'; const bands = 4; for (let b = 0; b < bands; b++) { const ya = lerp(y0, y1, b / bands), h = (y1 - y0) / bands, s = 0.55 + b * 0.32, w = 256 * s; c.save(); c.beginPath(); c.rect(0, ya, W, h + 0.5); c.clip(); for (let l = 0; l < 2; l++) { const ox = ((t * (l ? 7 : -5) * s + l * 90) % w + w) % w, oy = (t * (l ? 3 : 4) * s) % (w * 0.42); c.globalAlpha = a * (0.3 + b * 0.17); for (let x = -ox; x < W; x += w) for (let y = ya - oy; y < ya + h; y += w * 0.42) c.drawImage(caus, x, y, w, w * 0.42); } c.restore(); } c.restore(); }

  function drawWhale(c, t) { // 아주 멀리 지나가는 고래
    const T0 = 95, k = (t % T0) / 55; if (k > 1) return; const x = lerp(-120, W + 130, k), y = 430 + Math.sin(k * 5) * 22, f = Math.sin(t * 0.9) * 0.16; c.save(); c.translate(x, y); c.rotate(Math.cos(k * 5) * 0.08 * 1); c.scale(0.82, 0.82); c.globalAlpha = 0.34 * Math.min(1, k * 6, (1 - k) * 6);
    const g = c.createLinearGradient(0, -24, 0, 26); g.addColorStop(0, '#4e8eb0'); g.addColorStop(0.5, '#123f62'); g.addColorStop(1, '#2b6688'); c.fillStyle = g; c.beginPath(); c.moveTo(98, 2); c.bezierCurveTo(92, -20, 46, -27, 6, -23); c.bezierCurveTo(-34, -20, -62, -8, -94, -2 + f * 60); c.lineTo(-122, -16 + f * 110); c.quadraticCurveTo(-112, 0 + f * 90, -124, 13 + f * 110); c.lineTo(-94, 5 + f * 60); c.bezierCurveTo(-60, 12, -20, 25, 30, 25); c.bezierCurveTo(70, 25, 96, 18, 98, 2); c.closePath(); c.fill(); c.beginPath(); c.moveTo(38, 16); c.quadraticCurveTo(22, 42 + f * 40, -6, 48 + f * 70); c.quadraticCurveTo(8, 28, 16, 14); c.closePath(); c.fill(); c.restore();
  }
  function drawFish(c, t) {
    [[0, 395, 1, 60], [47, 470, -1, 74]].forEach((s, si) => { const cx = ((t * 9 * s[2] + s[0] * 9) % (W + 260) + W + 260) % (W + 260) - 130, cy = s[1] + Math.sin(t * 0.2 + si) * 26; c.fillStyle = si ? 'rgba(16,58,86,.5)' : 'rgba(190,228,236,.42)'; fish.forEach((f, i) => { if (i % 2 !== si) return; const x = cx + Math.cos(f.a + Math.sin(t * 0.25 + f.p) * 0.5) * s[3] * f.r, y = cy + f.y * 62 * f.r + Math.sin(t * 0.8 + f.p) * 5, l = 5.5 * f.s, wg = Math.sin(t * 9 + f.p) * 1.1; c.beginPath(); c.moveTo(x + s[2] * l, y); c.quadraticCurveTo(x, y - l * 0.42, x - s[2] * l * 0.7, y); c.lineTo(x - s[2] * l * 1.25, y - l * 0.34 + wg); c.lineTo(x - s[2] * l * 1.25, y + l * 0.34 + wg); c.lineTo(x - s[2] * l * 0.7, y); c.quadraticCurveTo(x, y + l * 0.42, x + s[2] * l, y); c.fill(); }); });
  }
  function drawJelly(c, t) {
    c.save(); c.globalCompositeOperation = 'lighter'; jelly.forEach(j => { const y = SURF + 60 + ((j.y - t * 3.2) % 330 + 330) % 330, x = j.x + Math.sin(t * 0.14 + j.p) * 26, pu = Math.sin(t * 1.3 + j.p), a = 0.5 * Math.min(1, (y - SURF - 50) / 50, (SURF + 395 - y) / 50), w = 19 * (1 + pu * 0.1), hh = 17 * (1 - pu * 0.1); c.save(); c.translate(x, y); c.scale(j.s, j.s); c.globalAlpha = Math.max(0, a); glow(c, 0, 2, 52, j.col, a * 0.45);
      c.beginPath(); c.moveTo(-w, 5); c.bezierCurveTo(-w, -hh * 1.3, w, -hh * 1.3, w, 5); c.quadraticCurveTo(w * 0.5, 1, 0, 6); c.quadraticCurveTo(-w * 0.5, 1, -w, 5); c.closePath(); const g = c.createRadialGradient(0, -6, 1, 0, -2, 21); g.addColorStop(0, rgba(j.col, 0.15)); g.addColorStop(0.7, rgba(j.col, 0.35)); g.addColorStop(1, rgba(j.col, 0.9)); c.fillStyle = g; c.fill();
      for (let i = -3; i <= 3; i++) { c.beginPath(); for (let k = 0; k <= 9; k++) c.lineTo(i * 4.6 * (1 - k * 0.03) + Math.sin(t * 1.3 + k * 0.6 + i + j.p) * k * 0.9, 4 + k * (i % 2 ? 6 : 8.5)); c.lineWidth = i % 2 ? 0.8 : 1.6; c.strokeStyle = rgba(j.col, 0.42); c.stroke(); } c.restore(); }); c.restore();
  }

  function drawBack(c, t) {
    const n = env.night, v = 1 - env.cloud * 0.8, HZ = 264, mx = 196, my = 196; let g = c.createLinearGradient(0, 0, 0, HZ);
    g.addColorStop(0, tone('#3f7fb8', '#3d5688', '#0a1434', '#5b6878')); g.addColorStop(0.55, tone('#8fc0dd', '#c98f9a', '#22386e', '#8b98a4')); g.addColorStop(1, tone('#f1e6dc', '#ffcf94', '#6f7fb0', '#b7bfc4')); c.fillStyle = g; c.fillRect(0, 0, W, HZ + 2);
    if (n > 0.02) { c.fillStyle = '#fff'; stars.forEach(s => { c.globalAlpha = n * v * (0.5 + 0.4 * Math.sin(t * 1.5 + s.p)) * clamp((240 - s.y) / 90, 0, 1); ell(c, s.x, s.y, s.r, s.r); c.fill(); }); c.globalAlpha = 1; }
    c.save(); c.globalCompositeOperation = 'lighter'; glow(c, mx, my, 170, n > 0.5 ? '#8fa8e6' : '#ffdcae', (0.75 - 0.35 * n) * v); glow(c, mx, my, 46 + 34 * n, n > 0.5 ? '#dfe6f6' : '#fff6e0', (0.95 - 0.45 * n) * v); c.restore(); if (n > 0.02) { c.globalAlpha = n * v; const m = paintedMoon(); if (m) { c.save(); c.translate(mx, my); c.rotate(-0.35); c.globalAlpha = n * v; c.imageSmoothingQuality = 'high'; c.drawImage(m, -32, -32, 64, 64); const g2 = c.createRadialGradient(-12, -12, 8, 0, 0, 33); g2.addColorStop(0, 'rgba(255,248,222,.30)'); g2.addColorStop(0.65, 'rgba(120,120,150,.04)'); g2.addColorStop(1, 'rgba(58,62,112,.34)'); c.fillStyle = g2; ell(c, 0, 0, 31.8, 31.8); c.fill(); c.restore(); } c.globalAlpha = 1; }
    c.globalAlpha = (0.62 + 0.38 * env.cloud) * (1 - 0.45 * n); scroll(c, clouds, 58, 900, 210, t * 2.2); if (env.cloud > 0.05) { c.globalAlpha = env.cloud * 0.85; scroll(c, clouds, 20, 900, 230, t * 3.6 + 400); } c.globalAlpha = 1;
    if (env.golden * (1 - n) > 0.02) { c.save(); c.globalCompositeOperation = 'soft-light'; c.fillStyle = `rgba(255,140,90,${0.5 * env.golden * (1 - n)})`; c.fillRect(0, 0, W, HZ); c.restore(); }
    if (env.rain > 0.02) { c.fillStyle = `rgba(66,78,92,${env.rain * 0.42})`; c.fillRect(0, 0, W, HZ); }
    drawBolt(c, 1);
    // 수평선까지 이어지는 바다 표면
    g = c.createLinearGradient(0, HZ, 0, SURF + 8); g.addColorStop(0, tone('#8fbccc', '#d8a694', '#4a5c90', '#8a979f')); g.addColorStop(0.25, tone('#4f93ae', '#8a7f92', '#2a3d72', '#6a7a84')); g.addColorStop(1, tone('#2b7896', '#4f6c88', '#1a2c5c', '#4a5d69')); c.fillStyle = g; c.fillRect(0, HZ, W, SURF - HZ + 9);
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.34 * v + 0.06; scroll(c, glint, HZ, 900, 34, t * 5); c.globalAlpha = 0.26 * v; scroll(c, glint, HZ, 900, 34, -t * 3.4 + 300); c.beginPath(); c.rect(0, HZ, W, 30); c.clip(); glow(c, mx, HZ + 12, 90, n > 0.5 ? '#a9bdf0' : '#ffe2b8', 0.6 * v); c.restore();

    // 물속
    waterPath(c, t); g = c.createLinearGradient(0, SURF, 0, H); g.addColorStop(0, tone('#7fd3dc', '#9cc3c0', '#3e6fb0', '#7fa3ac')); g.addColorStop(0.1, tone('#47adc6', '#5f9fb2', '#2a569c', '#5b8796')); g.addColorStop(0.42, tone('#1b6f9c', '#27648c', '#153c7c', '#315f78')); g.addColorStop(1, tone('#0a3558', '#0e3152', '#081a44', '#173649')); c.fillStyle = g; c.fill();
    c.save(); waterPath(c, t); c.clip(); c.globalCompositeOperation = 'lighter'; glow(c, mx, SURF + 20, 260, n > 0.5 ? '#5f8fe0' : '#9fe6ee', 0.55 * (0.45 + 0.55 * v)); glow(c, 205, 520, 150, n > 0.5 ? '#4f7fd8' : '#7fd6e6', 0.3 + 0.05 * Math.sin(t * 0.4)); c.restore();
    c.save(); c.globalAlpha = 1 - 0.1 * n; c.drawImage(far, 0, 300, W, 400); c.restore(); drawWhale(c, t); beams(c, t, 9, 0.42 * (0.4 + 0.6 * v), 1.3); drawFish(c, t); drawJelly(c, t);
    c.drawImage(floor, 0, 610, W, 190); causticFloor(c, t, 652, 800, 0.62 * (0.35 + 0.65 * v) * (1 - 0.45 * n));
    c.drawImage(rock, 270, 240, 180, 460); c.save(); waterPath(c, t); c.clip(); c.beginPath(); c.moveTo(312, 296); c.lineTo(450, 296); c.lineTo(450, 470); c.lineTo(372, 470); c.closePath(); c.clip(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.32 * v; const ox = (t * 6) % 200; for (let y = 290; y < 480; y += 200) for (let x = 250 - ox; x < 450; x += 200) c.drawImage(caus, x, y, 200, 200); c.restore();
    kelp.back.forEach(p => drawKelp(c, p, t, false));
    if (env.murk > 0.01) { c.save(); waterPath(c, t); c.clip(); c.fillStyle = `rgba(84,92,52,${env.murk * 0.62})`; c.fillRect(0, SURF - 6, W, H); c.restore(); }
  }

  function drawFront(c, t, who) {
    beams(c, t, 7, 0.2 * (1 - env.cloud * 0.6), 4.1);
    c.fillStyle = '#e6f6ff'; dust.forEach(m => { c.globalAlpha = (m.r > 1.3 ? 0.14 : 0.42) * (0.65 + 0.35 * Math.sin(t * 0.9 + m.p)); const y = SURF + 14 + (m.y + t * m.v * 0.7) % 490; ell(c, (m.x + t * m.v * 0.6 + Math.sin(t * 0.4 + m.p) * 14) % W, y, m.r, m.r); c.fill(); }); c.globalAlpha = 1;
    kelp.front.forEach(p => drawKelp(c, p, t, true));
    if (env.murk > 0.01) { c.save(); waterPath(c, t); c.clip(); c.fillStyle = `rgba(84,92,52,${env.murk * 0.24})`; c.fillRect(0, SURF - 6, W, H); c.restore(); }
    // 수면 단면 : 밝은 테두리와 아래쪽 번짐
    c.beginPath(); for (let x = 0; x <= W; x += 6) c.lineTo(x, waveY(x, t)); for (let x = W; x >= 0; x -= 6) c.lineTo(x, waveY(x, t) + 7 + Math.sin(x * 0.07 + t * 1.6) * 3.4); c.closePath(); c.fillStyle = 'rgba(214,246,250,.20)'; c.fill(); c.beginPath(); for (let x = 0; x <= W; x += 6) c.lineTo(x, waveY(x, t)); c.lineWidth = 1.3; c.strokeStyle = 'rgba(244,253,255,.72)'; c.stroke();
    c.save(); c.globalAlpha = 0.5; for (let i = 0; i < 12; i++) { const x = 288 + i * 13.6; ell(c, x + Math.sin(t + i) * 2, waveY(x, t) + Math.sin(t * 1.4 + i * 2), 6 + Math.sin(t * 1.2 + i) * 2.4, 1.3); c.fillStyle = '#f6fdff'; c.fill(); } c.restore();
    rings.forEach(r => { ell(c, r.x, r.y, r.r, r.r * 0.28); c.lineWidth = 1; c.strokeStyle = `rgba(240,252,255,${(1 - r.r / 15) * 0.7})`; c.stroke(); });
    if (env.rain > 0.02) { c.lineWidth = 1; c.strokeStyle = `rgba(222,232,242,${0.5 * env.rain})`; c.beginPath(); drops.forEach(d => { c.moveTo(d.x, d.y); c.lineTo(d.x - d.l * 0.2, Math.min(SURF, d.y + d.l)); }); c.stroke(); }
    if (env.snow > 0.02) { c.fillStyle = `rgba(255,255,255,${0.9 * env.snow})`; drops.forEach((d, i) => { ell(c, (d.x + Math.sin(t * 0.8 + i) * 14) % W, (d.y + t * (16 + i % 14)) % SURF, 1 + (i % 4) * 0.45, 1 + (i % 4) * 0.45); c.fill(); }); }
    const dim = clamp(env.cloud * 0.1 + env.rain * 0.16, 0, 0.28), n = env.night;
    if (n > 0.01 || dim > 0.01) { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = mix(mix('#ffffff', '#566a80', dim), '#7f92cc', n * 0.85); c.fillRect(0, 0, W, H); c.restore(); }
    if (n > 0.02) { const m = paintedMoon(), v = (1 - env.cloud * 0.8) * n; if (m) { c.save(); c.translate(196, 196); c.rotate(-0.35); c.imageSmoothingQuality = "high"; c.globalAlpha = 0.8 * v; c.drawImage(m, -32, -32, 64, 64); const g2 = c.createRadialGradient(-13, -13, 6, 2, 2, 34); g2.addColorStop(0, "rgba(255,246,216,.34)"); g2.addColorStop(0.7, "rgba(150,140,150,0)"); g2.addColorStop(1, "rgba(48,54,104,.5)"); c.fillStyle = g2; ell(c, 0, 0, 31.6, 31.6); c.fill(); c.globalCompositeOperation = "lighter"; glow(c, 0, 0, 74, "#ffe9c0", 0.26); c.restore(); } } // 밤 색조 위로 떠오르는 달빛
    if (who && who.y > SURF) drawBolt(c, 0.8);
    c.drawImage(grain, 0, 0, W, H);
    if (who) { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, who.x, who.y, 22 + who.z * 110, '#bfefff', 0.2 + 0.14 * n); c.restore(); }
    if (env.flash > 0.01) { c.fillStyle = `rgba(226,236,255,${env.flash * 0.6})`; c.fillRect(0, 0, W, H); }
  }

  /* ---------- 번개 : 매번 새로 갈라지는 방전 줄기 ---------- */
  const calmMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function crack(x0, y0, x1, y1, rough, min) { // 두 점 사이를 계속 반으로 꺾어 나간다
    let p = [[x0, y0], [x1, y1]], d = Math.hypot(x1 - x0, y1 - y0) * rough; while (d > min) { const q = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, o = rand(-1, 1) * d; q.push([(a[0] + b[0]) / 2 - (b[1] - a[1]) / l * o, (a[1] + b[1]) / 2 + (b[0] - a[0]) / l * o], b); } p = q; d *= 0.54; } return p;
  }
  function grow(list, p, w, depth, spread, n) { // 가지치기 : 진행 방향에서 비스듬히 뻗고 갈수록 가늘어진다
    list.push({ p, w, depth }); if (depth > 2) return; const L = p.length;
    for (let i = 0; i < n; i++) { const k = Math.floor(rand(0.08, 0.86) * L), a = p[k], b = p[Math.min(L - 1, k + 5)], g = Math.atan2(b[1] - a[1], b[0] - a[0]) + rand(0.35, 1) * (Math.random() < 0.5 ? -1 : 1) * spread, l = rand(16, 62) * (depth ? 0.5 : 1); const ex = a[0] + Math.cos(g) * l, ey = Math.min(262, a[1] + Math.sin(g) * l); grow(list, crack(a[0], a[1], ex, ey, 0.2, 1.3), w * rand(0.32, 0.55), depth + 1, spread, Math.floor(n * 0.35)); }
  }
  const BOLT_KIND = [
    b => { const x = rand(50, 400); grow(b, crack(x, rand(-10, 30), x + rand(-70, 70), 263, 0.17, 1.1), 1.9, 0, 1, 9); },                                                                // 바다로 내리꽂힘
    b => { const x = rand(90, 360), y = rand(-5, 20), m = [x + rand(-25, 25), rand(90, 150)]; grow(b, crack(x, y, m[0], m[1], 0.17, 1.1), 2, 0, 1, 4); [-1, 1].forEach(s => grow(b, crack(m[0], m[1], m[0] + s * rand(35, 95), rand(235, 263), 0.18, 1.1), rand(1.1, 1.7), 0, 1, 6)); }, // 두 갈래
    b => { const s = Math.random() < 0.5 ? 1 : -1, x = s > 0 ? -15 : W + 15, y = rand(125, 185); grow(b, crack(x, y, x + s * rand(300, 440), y + rand(-45, 35), 0.13, 1.2), 1.5, 0, 0.9, 15); }, // 구름 밑을 기어감
    b => { const x = rand(70, 330); for (let i = 0; i < 3; i++) { const q = x + rand(-45, 45) + i * 24; grow(b, crack(q, rand(100, 140), q + rand(-22, 22), 263, 0.15, 1), rand(0.6, 1), 1, 1, 3); } },       // 먼 바다에 여러 줄기
    b => { const x = rand(110, 340), y = rand(130, 175), n = 7; for (let i = 0; i < n; i++) { const g = i / n * TAU + rand(-0.3, 0.3), l = rand(55, 130); grow(b, crack(x, y, x + Math.cos(g) * l, Math.min(258, y + Math.sin(g) * l * 0.55), 0.2, 1.2), rand(0.7, 1.4), 1, 1, 4); } } // 구름 속에서 사방으로
  ];
  function drawBolt(c, k) {
    if (!bolt || bolt.wait > 0 || bolt.a < 0.015) return; const a = bolt.a * k, reach = bolt.reach;
    c.save(); c.beginPath(); c.rect(0, 0, W, 268); c.clip(); c.globalCompositeOperation = 'lighter'; c.lineCap = c.lineJoin = 'round';
    const o = bolt.list[0].p[0]; glow(c, clamp(o[0], 20, W - 20), Math.max(40, o[1]), 190, '#8fa6ff', 0.34 * a); bolt.list.filter(s => !s.depth).forEach(s => { const e = s.p[s.p.length - 1]; if (e[1] > 250 && reach >= 1) glow(c, e[0], 262, 70, '#cfdcff', 0.5 * a); });
    bolt.list.forEach(s => { if (s.off) return; const n = Math.max(2, Math.ceil(s.p.length * clamp(reach * 1.25 - s.depth * 0.2, 0, 1))); c.beginPath(); for (let i = 0; i < n; i++) { const q = s.p[i]; if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); } const f = a / (1 + s.depth * 0.55); [[s.w * 8 + 3, '#5f78ff', 0.07], [s.w * 3.6 + 1, '#a9b8ff', 0.2], [s.w, '#f4f6ff', 0.95]].forEach(l => { c.lineWidth = l[0]; c.strokeStyle = l[1]; c.globalAlpha = Math.min(1, f * l[2]); c.stroke(); }); }); c.restore();
  }
  function updateBolt(dt) {
    if (!bolt) return; if (bolt.wait > 0) { bolt.wait -= dt; return; } const b = bolt; b.t += dt; b.reach = Math.min(1, b.reach + dt / 0.075); b.a *= Math.exp(-dt * 11); if (b.reach < 1) b.a = Math.max(b.a, 0.32); // 끊기며 내려오는 길잡이 줄기
    while (b.hits.length && b.t >= b.hits[0].t) { const h = b.hits.shift(); b.a = h.a; if (h.flash) env.flash = Math.max(env.flash, h.flash); if (h.i) { let cut = 9; b.list.forEach(s => { if (s.depth <= cut) cut = 9; s.off = s.depth > cut || (s.depth > b.list[0].depth && Math.random() < 0.45); if (s.off && cut === 9) cut = s.depth; s.p.forEach((q, i) => { if (i && i < s.p.length - 1) { q[0] += rand(-0.9, 0.9); q[1] += rand(-0.7, 0.7); } }); }); } } // 다시 칠 때마다 줄기가 떨리고 가지가 바뀐다
    if (!b.hits.length && b.a < 0.015) bolt = null;
  }

  let nextBolt = 5, raincd = 0;

  function update(dt, target) {
    const k = 1 - Math.exp(-dt * 1.1); ['night', 'golden', 'cloud', 'rain', 'snow'].forEach(a => { env[a] = lerp(env[a], target[a], k); }); env.murk = lerp(env.murk, target.murk, 1 - Math.exp(-dt * 1.6));
    env.flash = Math.max(0, env.flash - dt * 2.6); env.flow = Math.max(0, env.flow - dt * 0.5); updateBolt(dt);
    if (env.rain > 0.02) { drops.forEach(d => { d.y += d.v * dt; d.x -= d.v * 0.2 * dt; if (d.y > SURF) { d.y = -20; d.x = Math.random() * (W + 70); } }); raincd -= dt; if (raincd < 0) { raincd = 0.05; rings.push({ x: Math.random() * W, y: SURF - 6 + Math.random() * 10, r: 1 }); } }
    rings.forEach(r => { r.r += dt * 26; }); rings = rings.filter(r => r.r < 15);
    if (target.storm) { nextBolt -= dt; if (nextBolt <= 0) { nextBolt = rand(7, 17); strike(); } }
  }
  function strike(sound) { // 소리가 먼저 들리고, 곧이어 번개가 친다
    const k = typeof sound === 'number' ? sound : Math.floor(Math.random() * Sound.bolts); Sound.play('thunder', k); const list = []; pick(BOLT_KIND)(list);
    const hits = [{ t: 0.075, a: 1, flash: calmMotion ? 0 : 0.5, i: 0 }]; let t = 0.075; if (!calmMotion) for (let i = 1, n = 2 + Math.floor(Math.random() * 4); i < n; i++) { t += rand(0.045, 0.15); hits.push({ t, a: rand(0.45, 0.95), flash: 0, i }); }
    bolt = { list, hits, t: 0, a: 0.3, reach: 0, wait: rand(0.16, 0.34) };
  }
  return { env, build, drawBack, drawFront, update, strike, waveY };
})();
