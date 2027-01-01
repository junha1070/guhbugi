'use strict';
/* 거북이·아이템·소품 그래픽. 그림은 assets/ 의 수채화 이미지이고, 거북이는 관절별 조각을 움직인다.
   모두 오른쪽을 보는 기준이며 좌표 단위는 '다 자란 거북이' 기준이다. */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function hex(c) { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, '0')).join(''); }
function rgba(c, a) { const x = hex(c); return `rgba(${x[0]},${x[1]},${x[2]},${a})`; }
function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU); }
function makeCanvas(w, h) { const k = document.createElement('canvas'); k.width = Math.ceil(w); k.height = Math.ceil(h); return k; }
function shade(c, pathFn, hi, mid, lo, x, y, r, line) { // scene.js 의 돌·달 음영에 사용
  pathFn(); const g = c.createRadialGradient(x, y, r * 0.05, x, y, r); g.addColorStop(0, hi); g.addColorStop(0.5, mid); g.addColorStop(1, lo); c.fillStyle = g; c.fill();
  if (line) { c.lineJoin = 'round'; c.lineWidth = line.w || 1.1; c.strokeStyle = line.c || lo; c.stroke(); }
}

/* ================= 이미지 ================= */
const IMG = {}, MIPS = {};
const PART = { tail: [-63.81, -5.06, 23.29, 11.14], farleg: [49.63, -0.38, 48.87, 24.05], neck: [23.42, -31.27, 49.88, 41.52], head: [55.07, -37.22, 46.84, 40.26], jaw: [71.28, -12.91, 28.11, 15.45], body: [-50.64, -1.14, 115.46, 28.11], hind: [-72.29, 0.38, 45.83, 26.33], near: [4.68, -1.77, 47.6, 44.56], shell: [-56.46, -46.46, 112.42, 57.98] };
const ART_READY = Promise.all([...Object.keys(PART).map(n => 't-' + n), 't-turn', ...'worm duck shrimp turtle salmon catfish penguin otter angler santa straw gnome crown hairbow neckbow earring moon bag coin mealworm poop pellet petal leaf abalone'.split(' ').map(n => 'i-' + n)].map(n => new Promise(r => { const i = new Image(); i.onload = () => { IMG[n] = i; r(); }; i.onerror = r; i.src = `assets/${n}.webp`; })));

/* 굶은 단계(0~5)에 따라 빛이 바래고 주름이 잡힌 그림을 만든다 */
function aged(n, st) {
  const im = IMG[n], v = makeCanvas(im.width, im.height), c = v.getContext('2d'), w = v.width, h = v.height; c.drawImage(im, 0, 0); c.globalCompositeOperation = 'source-atop';
  if (n !== 't-turn') {
    const R = rng(41 + n.length * 7), cnt = { 't-head': 7, 't-neck': 9, 't-near': 8, 't-hind': 6, 't-farleg': 6, 't-shell': 10 }[n] || 0, sh = n === 't-shell'; c.lineCap = 'round';
    for (let i = 0; i < cnt * st / 2; i++) { const x = w * (0.12 + R() * 0.76), y = h * (0.1 + R() * 0.8), l = w * (sh ? 0.035 : 0.07 + R() * 0.07), a = sh ? R() * 6 : 1.2 + R() * 0.7; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 5, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.lineWidth = 1.2 + st * 0.2; c.strokeStyle = `rgba(58,44,30,${0.16 + st * 0.07})`; c.stroke(); c.translate(1.6, 1); c.lineWidth = 1; c.strokeStyle = `rgba(240,232,205,${0.05 * st})`; c.stroke(); c.translate(-1.6, -1); }
  }
  c.fillStyle = `rgba(136,130,120,${0.1 * st})`; c.fillRect(0, 0, w, h); return v;
}
/* 작게 그릴 때는 절반씩 줄여 둔 그림을 골라 쓴다 (점점이 깨지는 것을 막음) */
function pickMip(n, px, st) {
  const key = st ? n + st : n; let m = MIPS[key]; if (!m) { if (!IMG[n]) return null; m = MIPS[key] = [st ? aged(n, st) : IMG[n]]; }
  let i = 0; while (m[i].width > px * 2 && m[i].width > 12) { if (!m[i + 1]) { const s = m[i], d = makeCanvas(s.width / 2, s.height / 2), c = d.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(s, 0, 0, d.width, d.height); m.push(d); } i++; } return m[i];
}
const zoomOf = c => { const t = c.getTransform(); return Math.hypot(t.c, t.d) || 1; };
function spr(c, n, x, y, w, rot, a) { // 중심 (x,y), 너비 w
  const i = pickMip('i-' + n, w * zoomOf(c)); if (!i) return; const h = w * i.height / i.width, o = c.globalAlpha; if (a !== undefined) c.globalAlpha = o * a;
  if (rot) { c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(i, -w / 2, -h / 2, w, h); c.restore(); } else c.drawImage(i, x - w / 2, y - h / 2, w, h); c.globalAlpha = o;
}
function sprFit(c, n, x, y, box, rot) { const i = IMG['i-' + n]; if (i) spr(c, n, x, y, box * Math.min(1, i.width / i.height), rot); }
/* 방향을 바꿀 때 납작하게 접히지 않도록, 폭을 조금만 줄이면서 반대쪽 그림으로 스며들게 한다 */
function sprTurn(c, n, x, y, box, f, rot) {
  const k = Math.abs(f), s = f < 0 ? -1 : 1, one = (d, a) => { c.save(); c.globalAlpha *= a; c.translate(x, y); c.scale(d * (0.62 + 0.38 * k), 1); sprFit(c, n, 0, 0, box, rot); c.restore(); };
  const m = clamp(0.5 - k, 0, 0.5); one(s, 1 - m * 0.6); if (m > 0) one(-s, m);
}

/* ================= 거북이 =================
   t: {yaw,calm,phase,power,rest,look,hide,mouth,blink,happy,mood,stage,time,hat,glasses}
   yaw 1 = 옆모습, 0 = 정면 */
const NP = [45, -8], HP = [62, -14], EYE = [77.9, -21.9], JAW = [77.2, -8.5];
const turn2 = (k, a, b, d) => { const f = (1 - k) * 11, i = f < 5 ? 0 : 1, t = i ? (f - 5) / 6 : f / 5, p = i ? b : a, q = i ? d : b; return p.map((v, j) => lerp(v, q[j], t)); };
function headAngles(t) { const l = clamp(t.look, -0.55, 1.05) * (1 - t.hide); return [l * 0.24, l * 0.4]; }
function inHead(c, t) { const [n, h] = headAngles(t); c.translate(-47 * t.hide + NP[0], 7 * t.hide + NP[1]); c.rotate(n); c.translate(HP[0] - NP[0], HP[1] - NP[1]); c.rotate(h); const s = 1 - t.hide * 0.2; c.scale(s, s); c.translate(-HP[0], -HP[1]); }
function mouthLocal(t) { // 입끝 위치
  const [n, h] = headAngles(t), r = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], a = r(99 - HP[0], -9 - HP[1], h), b = r(a[0] + HP[0] - NP[0], a[1] + HP[1] - NP[1], n); return [b[0] + NP[0] - 47 * t.hide, b[1] + NP[1] + 7 * t.hide];
}
function drawTurtle(c, t) {
  const yaw = t.yaw === undefined ? 1 : t.yaw, st = t.stage || 0, z = zoomOf(c);
  if (yaw < 0.985) { drawTurning(c, t, yaw, st, z); return; }
  const amp = lerp(0.3, 1, t.power) * (1 - t.rest) * (1 - (t.calm || 0)), ph = t.phase, hd = t.hide;
  const part = (n, a, px, py, k) => { const q = PART[n], i = pickMip('t-' + n, q[2] * z, st); if (!i) return; c.save(); c.translate(px, py); if (a) c.rotate(a); if (k) c.scale(k, k); c.drawImage(i, q[0] - px, q[1] - py, q[2], q[3]); c.restore(); };
  const tuck = 1 - hd * 0.34;
  part('tail', Math.sin(t.time * 1.5 + ph * 0.4) * 0.13 * (1 - t.rest * 0.7), -51, -2, tuck); part('farleg', -Math.sin(ph - 0.45) * 0.25 * amp, 63, 7, tuck);
  c.save(); c.translate(-44 * hd, 6 * hd); part('neck', headAngles(t)[0], NP[0], NP[1]); c.restore();
  if (t.hat && hd < 0.9) { c.save(); c.globalAlpha *= 1 - hd; inHead(c, t); drawWorn(c, t.hat, true); c.restore(); }
  c.save(); inHead(c, t); part('head', 0, 0, 0); drawMouth(c, t, part); drawLids(c, t); if (t.glasses) drawGlasses(c, t.glasses, 1); c.restore();
  part('body', 0, 0, 0); part('hind', Math.sin(ph + 1.7) * 0.2 * amp, -41, 11, tuck); part('near', Math.sin(ph) * 0.36 * amp, 32.5, 9.5, tuck); part('shell', 0, 0, 0);
  if (t.hat && hd < 0.9) { c.save(); c.globalAlpha *= 1 - hd; inHead(c, t); drawWorn(c, t.hat); c.restore(); }
}
function drawTurning(c, t, yaw, st, z) {
  const f = (1 - yaw) * 11, i0 = Math.floor(f), m = pickMip('t-turn', 776 * z, st); if (!m) return; const w = m.width / 4, h = m.height / 3, bob = Math.sin(t.time * 2) * 0.6, one = (i, a) => { c.save(); c.globalAlpha *= a; c.drawImage(m, (i % 4) * w, (i >> 2) * h, w, h, -84, -54 + bob, 194, 110); c.restore(); };
  const hat = back => {
    if (!t.hat) return; const p = turn2(yaw, [81.9, -37], [60.2, -39.7], [0.3, -37.2]), side = t.hat === 'earring', cen = Array.isArray(WORN[t.hat]) ? WORN[t.hat][0] : (WORN[t.hat].to[0][0] + WORN[t.hat].to[1][0]) / 2, mm = side ? 0 : clamp((0.22 - yaw) * 2.4, 0, 0.5);
    c.save(); c.globalAlpha *= side ? clamp((yaw - 0.35) * 3, 0, 1) : 1; c.translate(p[0], p[1] + bob + (t.hat === 'neckbow' ? 2 * (1 - yaw) : 0));
    const o = (d, a) => { c.save(); c.globalAlpha *= a; c.scale(d, 1); c.translate(side ? -81.9 : lerp(-cen, -81.9, yaw), 37); drawWorn(c, t.hat, back, 1 - yaw); c.restore(); }; o(1, 1); if (mm > 0) o(-1, mm); c.restore();
  };
  hat(true); one(Math.min(11, i0), 1); if (f - i0 > 0.05 && i0 < 11) one(i0 + 1, f - i0);
  c.save(); c.translate(0, bob); if (t.glasses) drawGlasses(c, t.glasses, yaw); c.restore(); hat(false);
}
function drawMouth(c, t, part) {
  const m = clamp(t.mouth, 0, 1); if (m < 0.06) return; const a = m * 0.22, ca = Math.cos(a), sa = Math.sin(a), q = [23.4, -2.6], x = JAW[0] + q[0] * ca - q[1] * sa - 1.2, y = JAW[1] + q[0] * sa + q[1] * ca;
  c.beginPath(); c.moveTo(JAW[0] - 0.5, JAW[1]); c.quadraticCurveTo(88, -8.6, 100.4, -12); c.quadraticCurveTo(x - 1, (y - 12) / 2, x, y); c.quadraticCurveTo(JAW[0] + 11 * ca, JAW[1] + 11 * sa + 1.5, JAW[0] - 0.5, JAW[1]); c.closePath(); c.fillStyle = '#4b201d'; c.fill(); c.save(); c.clip(); ell(c, x - 7, y + 0.6, 8, 2.6 * m + 0.6, a * 0.8); c.fillStyle = '#b76a5d'; c.fill(); c.restore();
  part('jaw', a, JAW[0], JAW[1]); c.beginPath(); c.moveTo(JAW[0], JAW[1]); c.quadraticCurveTo(88, -8.6, 100.2, -12); c.lineWidth = 0.7; c.lineCap = 'round'; c.strokeStyle = '#35271a'; c.stroke();
}
function drawLids(c, t) { // 위에서 내려오는 눈꺼풀
  const fierce = t.mood === 'fierce', lid = Math.max(t.blink, fierce ? 0.34 : 0, t.happy * 0.42, (t.stage || 0) * 0.06); if (lid < 0.04) return; const r = 6, y = -r + lid * r * 1.72;
  c.save(); c.translate(EYE[0], EYE[1]); if (fierce) c.rotate(0.3); ell(c, 0, 0, r, r * 1.02); c.clip(); const g = c.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#84906a'); g.addColorStop(1, '#a7ad7d'); c.fillStyle = g; c.beginPath(); c.moveTo(-8, -9); c.lineTo(8, -9); c.lineTo(8, y - 0.6); c.quadraticCurveTo(0, y + 2.6, -8, y - 0.6); c.closePath(); c.fill(); c.lineWidth = 0.9; c.strokeStyle = '#2c2116'; c.stroke();
  c.lineWidth = 0.4; c.strokeStyle = 'rgba(60,48,30,.4)'; c.beginPath(); c.moveTo(-6, y - 2.6); c.quadraticCurveTo(0, y, 6, y - 2.6); c.stroke(); c.restore();
}
/* 모자는 앞뒤로 나눠 씌운다 : 안쪽·뒤쪽 챙은 머리 뒤, rim 곡선 위쪽(앞면)만 머리 앞에 그린다.
   fit = 그림 속에서 머리가 닿는 양 끝(0~1), to = 그 점이 놓일 머리 위치, rim = 앞쪽 테두리 */
const WORN = {
  santa: { fit: [[0.35, 0.93], [0.93, 0.79]], to: [[60.5, -22.5], [95.5, -31]], rim: [[-0.1, 1.1], [0.24, 1], [0.34, 0.97], [0.43, 0.87], [0.55, 0.78], [0.7, 0.725], [0.84, 0.73], [0.91, 0.79], [1, 0.9]] },
  straw: { fit: [[0.15, 0.6], [0.83, 0.86]], to: [[58.5, -25.5], [97, -29.5]], rim: [[-0.1, 0.6], [0.02, 0.57], [0.11, 0.545], [0.22, 0.575], [0.35, 0.65], [0.48, 0.74], [0.62, 0.8], [0.8, 0.845], [0.97, 0.84], [1.1, 0.84]] },
  gnome: { fit: [[0.2, 0.94], [0.9, 0.94]], to: [[60.5, -24], [95, -31.5]], rim: [[-0.1, 1.1], [0.14, 0.98], [0.2, 0.92], [0.33, 0.855], [0.5, 0.835], [0.66, 0.85], [0.8, 0.895], [0.9, 0.96], [1.1, 1.1]] },
  crown: { fit: [[0.14, 0.9], [0.9, 0.9]], to: [[62, -28], [92, -34]], rim: [[-0.1, 0.92], [0.13, 0.875], [0.2, 0.84], [0.35, 0.825], [0.5, 0.82], [0.66, 0.825], [0.82, 0.84], [0.9, 0.875], [1.1, 0.92]] },
  hairbow: [69.5, -35.5, 20, -0.42], neckbow: [61.5, 4, 23, 0.1], earring: [64.5, -6, 8.5, 0.06]
};
function ribbon(c, pts, w, lo, hi) { c.lineCap = 'round'; [[w + 1, 'rgba(40,26,20,.35)'], [w, lo], [w * 0.42, hi]].forEach(s => { c.beginPath(); c.moveTo(pts[0], pts[1]); c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); c.lineWidth = s[0]; c.strokeStyle = s[1]; c.stroke(); }); }
function drawWorn(c, id, back, level) {
  const p = WORN[id];
  if (Array.isArray(p)) { if (back) return; if (!level && id === 'neckbow') ribbon(c, [54.5, -25, 51, -6, 61.5, 4], 1.9, '#53617c', '#8f9fbd'); spr(c, id, p[0], p[1], p[2], p[3]); return; }
  const im = IMG['i-' + id]; if (!im) return; const r = im.height / im.width, A = p.fit[0], B = p.fit[1], dx = B[0] - A[0], dy = (B[1] - A[1]) * r, ex = p.to[1][0] - p.to[0][0], ey = p.to[1][1] - p.to[0][1];
  const w = Math.hypot(ex, ey) / Math.hypot(dx, dy), h = w * r, tilt = Math.atan2(ey, ex); // level = 1 이면 정면 : 기울기를 없앤다
  c.save(); c.translate((p.to[0][0] + p.to[1][0]) / 2, (p.to[0][1] + p.to[1][1]) / 2); c.rotate(tilt * (1 - (level || 0)) - Math.atan2(dy, dx)); c.translate(-w * (A[0] + B[0]) / 2, -h * (A[1] + B[1]) / 2);
  const edge = (o) => p.rim.forEach((q, i) => { if (!i) c.moveTo(q[0] * w, q[1] * h + o); else { const n = p.rim[i + 1]; if (n) c.quadraticCurveTo(q[0] * w, q[1] * h + o, (q[0] + n[0]) / 2 * w, (q[1] + n[1]) / 2 * h + o); else c.lineTo(q[0] * w, q[1] * h + o); } });
  const m = pickMip('i-' + id, w * zoomOf(c));
  if (back) { c.drawImage(m, 0, 0, w, h); }
  else {
    c.save(); c.beginPath(); c.rect(A[0] * w + 1, -h, (B[0] - A[0]) * w - 2, h * 3); c.clip(); c.lineJoin = 'round'; [[7, 0.07], [4.4, 0.1], [2.2, 0.16]].forEach(s => { c.beginPath(); edge(0.5); c.lineWidth = s[0]; c.strokeStyle = `rgba(38,26,14,${s[1]})`; c.stroke(); }); c.restore(); // 챙 아래 그늘
    c.beginPath(); edge(0); c.lineTo(w * 1.3, -h); c.lineTo(-w * 0.3, -h); c.closePath(); c.clip(); c.drawImage(m, 0, 0, w, h);
  }
  c.restore();
}
function drawGlasses(c, id, yaw) {
  const a = turn2(yaw, [77.9, -21.9, 7.3], [50.5, -23.7, 7], [-17.7, -20.9, 7.3]), b = turn2(yaw, [100.6, -24.2, 1.5], [80.6, -25.8, 4.2], [18.4, -20.9, 7.3]), back = turn2(yaw, [57.5, -22.5], [36, -22.8], [-25, -19.5]);
  const col = { round: ['#6d4c1c', '#d8ae5c', 1.15], square: ['#22170f', '#6b4a30', 1.7], shades: ['#101014', '#4a4a55', 1.3] }[id], ry = id === 'square' ? 6.1 : id === 'shades' ? 6.6 : 7.3;
  const lens = p => { c.beginPath(); const x = p[0], y = p[1], r = p[2] * (id === 'round' ? 1 : 1.12); if (id === 'round') c.ellipse(x, y, r, ry, 0, 0, TAU); else if (id === 'square') c.roundRect(x - r, y - ry, r * 2, ry * 2, Math.min(r, 2.3)); else { c.moveTo(x - r, y - ry * 0.85); c.quadraticCurveTo(x, y - ry * 1.15, x + r, y - ry * 0.85); c.quadraticCurveTo(x + r * 1.05, y + ry * 0.7, x + r * 0.1, y + ry); c.quadraticCurveTo(x - r * 0.95, y + ry * 0.8, x - r, y - ry * 0.85); } };
  const line = fn => { c.lineCap = c.lineJoin = 'round'; fn(); c.lineWidth = col[2] + 0.7; c.strokeStyle = col[0]; c.stroke(); c.lineWidth = col[2] * 0.55; c.strokeStyle = col[1]; c.stroke(); };
  line(() => { c.beginPath(); c.moveTo(a[0] - a[2], a[1] - 1.5); c.quadraticCurveTo((a[0] + back[0]) / 2, a[1] - 2.6, back[0], back[1]); }); line(() => { c.beginPath(); c.moveTo(a[0] + a[2], a[1] - 1.6); c.quadraticCurveTo((a[0] + b[0]) / 2, a[1] - 4.4, b[0] - b[2], b[1] - 1); });
  [b, a].forEach(p => { lens(p); const g = c.createLinearGradient(p[0] - 5, p[1] - 7, p[0] + 5, p[1] + 7); if (id === 'shades') { g.addColorStop(0, 'rgba(18,20,28,.93)'); g.addColorStop(0.6, 'rgba(38,36,44,.86)'); g.addColorStop(1, 'rgba(104,74,52,.78)'); } else { g.addColorStop(0, 'rgba(225,244,250,.26)'); g.addColorStop(0.5, 'rgba(225,244,250,.03)'); g.addColorStop(1, 'rgba(225,244,250,.14)'); } c.fillStyle = g; c.fill(); line(() => lens(p));
    if (p[2] > 3) { c.beginPath(); c.moveTo(p[0] - p[2] * 0.55, p[1] - ry * 0.1); c.quadraticCurveTo(p[0] - p[2] * 0.5, p[1] - ry * 0.6, p[0] - p[2] * 0.05, p[1] - ry * 0.68); c.lineWidth = 0.8; c.strokeStyle = 'rgba(255,255,255,.6)'; c.stroke(); } });
}

/* ================= 소품 ================= */
function drawPetal(c, x, y, s, rot, a) { spr(c, 'petal', x, y, 8 * s, rot, a); }
function drawLeaf(c, x, y, s, rot, a) { spr(c, 'leaf', x, y, 13 * s, rot, a); }
function drawSpark(c, x, y, s, col, a) { // 가늘게 번지는 빛점
  c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x, y, s * 2.2, col, a * 0.75); glow(c, x, y, s * 0.7, '#fffdf0', a); c.globalAlpha *= a * 0.55; c.strokeStyle = '#fff8dc'; c.lineWidth = Math.max(0.35, s * 0.09); c.beginPath(); c.moveTo(x - s * 1.3, y); c.lineTo(x + s * 1.3, y); c.moveTo(x, y - s * 1.3); c.lineTo(x, y + s * 1.3); c.stroke(); c.restore();
}
/* 물방울 : 얇은 막, 아래쪽에 고인 빛, 위쪽 창문빛을 겹쳐 미리 그려 둔다 */
const bubbleCv = (() => {
  const v = makeCanvas(128, 128), c = v.getContext('2d'); c.translate(64, 64); const R = 56;
  let g = c.createRadialGradient(0, 0, R * 0.25, 0, 0, R); g.addColorStop(0, 'rgba(200,236,248,0)'); g.addColorStop(0.62, 'rgba(190,230,246,.05)'); g.addColorStop(0.86, 'rgba(206,240,252,.26)'); g.addColorStop(0.965, 'rgba(240,252,255,.82)'); g.addColorStop(1, 'rgba(235,250,255,0)'); c.fillStyle = g; ell(c, 0, 0, R, R); c.fill();
  c.save(); ell(c, 0, 0, R * 0.97, R * 0.97); c.clip(); g = c.createRadialGradient(R * 0.3, R * 0.42, 0, R * 0.3, R * 0.42, R * 0.72); g.addColorStop(0, 'rgba(236,252,255,.42)'); g.addColorStop(1, 'rgba(236,252,255,0)'); c.fillStyle = g; c.fillRect(-R, -R, R * 2, R * 2);
  [['255,196,214', -2.5, 0.13], ['196,255,232', -0.4, 0.12], ['190,206,255', 1.5, 0.16]].forEach(k => { const x = Math.cos(k[1]) * R * 0.72, y = Math.sin(k[1]) * R * 0.72; g = c.createRadialGradient(x, y, 0, x, y, R * 0.55); g.addColorStop(0, `rgba(${k[0]},${k[2] * 1.8})`); g.addColorStop(1, `rgba(${k[0]},0)`); c.fillStyle = g; c.fillRect(-R, -R, R * 2, R * 2); }); c.restore();
  c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, R * 0.8, 0.35, 1.45); c.lineWidth = 2.6; c.strokeStyle = 'rgba(255,255,255,.42)'; c.stroke();
  c.save(); c.translate(-R * 0.42, -R * 0.46); c.rotate(-0.75); g = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.28); g.addColorStop(0, 'rgba(255,255,255,.98)'); g.addColorStop(0.5, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.scale(1, 0.5); c.fillStyle = g; ell(c, 0, 0, R * 0.28, R * 0.28); c.fill(); c.restore(); ell(c, -R * 0.08, -R * 0.72, 2.4, 1.8, -0.1); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
  return v;
})();
const bubbleSm = (() => { const v = makeCanvas(32, 32), c = v.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(bubbleCv, 0, 0, 32, 32); return v; })();
function drawBubble(c, x, y, r, a) { if (a <= 0.01 || r < 0.2) return; const o = c.globalAlpha, q = r * 1.14; c.globalAlpha = o * Math.min(1, a); c.drawImage(r * zoomOf(c) < 9 ? bubbleSm : bubbleCv, x - q, y - q, q * 2, q * 2); c.globalAlpha = o; }
function drawPoop(c, x, y, s, time) {
  const g = c.createRadialGradient(x, y + 7 * s, 1, x, y + 7 * s, 20 * s); g.addColorStop(0, 'rgba(16,26,30,.42)'); g.addColorStop(1, 'rgba(16,26,30,0)'); c.fillStyle = g; c.fillRect(x - 20 * s, y, 40 * s, 15 * s); spr(c, 'poop', x, y, 33 * s);
  c.save(); c.lineCap = 'round'; for (let i = -1; i < 2; i++) { c.beginPath(); const o = time * 1.3 + i * 2; for (let k = 0; k < 9; k++) c.lineTo(x + (i * 8 + Math.sin(o + k * 0.55) * (1 + k * 0.35)) * s, y - (9 + k * 3) * s); c.lineWidth = 2.4 * s; c.strokeStyle = 'rgba(122,124,72,.13)'; c.stroke(); } c.restore();
}
function drawWorm(c, x, y, s, time, wig) { // 그림을 세로로 나눠 물결치게 한다
  const i = pickMip('i-mealworm', 36 * s * zoomOf(c)); if (!i) return; const w = 36 * s, h = w * i.height / i.width, n = 14; c.save(); c.translate(x, y); c.rotate(Math.sin(time * 1.3) * 0.12 * wig);
  for (let k = 0; k < n; k++) c.drawImage(i, i.width * k / n, 0, i.width / n, i.height, -w / 2 + w * k / n - 0.15, -h / 2 + Math.sin(time * 5 * wig + k * 0.55) * 2.3 * s * wig, w / n + 0.3, h); c.restore();
}
function drawShrimp(c, x, y, s, f, time, rot) { c.save(); c.translate(x, y); c.rotate((rot || 0) * Math.sign(f) + Math.sin(time * 4) * 0.05); sprTurn(c, 'shrimp', 0, Math.sin(time * 5) * 0.8 * s, 56 * s, f, 0); c.restore(); }
function veilRibbons(c, x, y, rx, ry, time, a) { // 전복 안쪽 같은 무지갯빛 물결
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; ['#8fd9d2', '#a9b6f2', '#e3b4dc', '#f2d3a8'].forEach((col, i) => { for (let b = 0; b < 3; b++) { c.beginPath(); for (let k = 0; k <= 30; k++) { const g = k / 30 * Math.PI * 1.25 + i * 1.57 + time * 0.16, w = 1 - b * 0.05 + 0.06 * Math.sin(g * 3 + time * 0.7 + i); c.lineTo(x + Math.cos(g) * rx * w, y + Math.sin(g) * ry * w); } c.lineWidth = [9, 4, 1.1][b]; c.globalAlpha = a * [0.1, 0.2, 0.6][b] * (0.7 + 0.3 * Math.sin(time * 0.9 + i * 2)); c.strokeStyle = col; c.stroke(); } }); c.restore();
}

/* ---------- 상점 목록 (가격만 표시) ---------- */
const SHOP = [
  { cat: 'treat', items: [{ id: 'mealworm', price: 1500 }] },
  { cat: 'doll', items: [['worm', 2000], ['duck', 2500], ['shrimp', 3000], ['turtle', 3500], ['salmon', 4000], ['catfish', 5000], ['penguin', 6500], ['otter', 8000], ['angler', 9000]].map(a => ({ id: a[0], price: a[1] })) },
  { cat: 'hat', items: [['straw', 2500], ['hairbow', 3000], ['neckbow', 3500], ['gnome', 4500], ['santa', 6000], ['earring', 8000], ['crown', 15000]].map(a => ({ id: a[0], price: a[1] })) },
  { cat: 'glasses', items: [['round', 3000], ['square', 4000], ['shades', 9000]].map(a => ({ id: a[0], price: a[1] })) },
  { cat: 'aura', items: [['leaf', 8000], ['heart', 10000], ['gold', 12000], ['rainbow', 15000]].map(a => ({ id: a[0], price: a[1] })) }
];
function drawIcon(c, cat, id, size) { // size × size 안에 중앙 정렬
  c.save(); c.imageSmoothingQuality = 'high'; c.translate(size / 2, size / 2); c.scale(size / 84, size / 84);
  if (cat === 'glasses') { c.scale(1.55, 1.55); c.translate(-0.3, 20.9); drawGlasses(c, id, 0); }
  else if (cat === 'aura') {
    const ring = (n, fn) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.3, r = 20 + (i % 3) * 6; fn(Math.cos(a) * r, Math.sin(a) * r, i, a); } };
    glow(c, 0, 0, 42, { leaf: '#a8d8a0', heart: '#f0bcc8', gold: '#f0d490', rainbow: '#b8dcea' }[id], 0.45);
    if (id === 'leaf') ring(8, (x, y, i, a) => drawLeaf(c, x, y, 1.2 + (i % 3) * 0.2, a + 1.3, 1)); if (id === 'heart') ring(7, (x, y, i, a) => drawPetal(c, x, y, 1.7 + (i % 3) * 0.5, a * 2, 1)); if (id === 'gold') ring(13, (x, y, i) => drawSpark(c, x, y, 3 + (i % 3) * 2, '#f0c866', 1)); if (id === 'rainbow') { veilRibbons(c, 0, 0, 37, 33, 0.5, 1); sprFit(c, 'abalone', 0, 0, 46); }
  } else sprFit(c, id, 0, 0, 74);
  c.restore();
}
/* 달 : 거북이와 같은 따뜻한 물감색과 먹선을 입힌다 */
let moonCv = null;
function paintedMoon() {
  if (moonCv || !IMG['i-moon']) return moonCv; const n = 256, v = makeCanvas(n, n), c = v.getContext('2d'), h = n / 2; c.imageSmoothingQuality = 'high'; c.drawImage(pickMip('i-moon', n / 2), 0, 0, n, n); c.globalCompositeOperation = 'source-atop';
  c.globalAlpha = 0.34; c.fillStyle = '#ffe2a6'; c.fillRect(0, 0, n, n); c.globalAlpha = 0.55; c.globalCompositeOperation = 'overlay'; c.beginPath(); c.arc(h, h, h * 0.985, 0, TAU); c.fillStyle = '#fff0cf'; c.fill(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 1;
  const R = rng(77); for (let i = 0; i < 26; i++) { const x = R() * n, y = R() * n, r = 14 + R() * 38, g = c.createRadialGradient(x, y, r * 0.3, x, y, r), k = i % 3 ? '196,156,98' : '134,146,120'; g.addColorStop(0, `rgba(${k},.16)`); g.addColorStop(0.85, `rgba(${k},.3)`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(0, 0, n, n); } // 번진 물감
  c.lineCap = 'round'; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; c.beginPath(); c.arc(h, h, h * 0.972, a, a + 0.17); c.lineWidth = 1.4 + R() * 2.6; c.strokeStyle = `rgba(92,70,44,${0.35 + R() * 0.35})`; c.stroke(); } // 먹선
  return moonCv = v;
}
