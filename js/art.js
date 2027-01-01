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
const ART_READY = Promise.all([...Object.keys(PART).map(n => 't-' + n), 't-turn', 'bubbles', ...'worm duck shrimp turtle salmon catfish penguin otter angler'.split(' ').map(n => 'r-' + n), ...'worm duck shrimp turtle salmon catfish penguin otter angler santa straw gnome crown plum neckbow beanie wizard pith aviator moon bag coin mealworm poop pellet petal leaf silver golden plankton pswim pflip pswim2 pswim3 duckb duckl duckr oswim oleg oswim2 oswim3'.split(' ').map(n => 'i-' + n)].map(n => new Promise(r => { const i = new Image(); i.onload = () => { IMG[n] = i; r(); }; i.onerror = r; i.src = `assets/${n}.webp`; })));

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
/* 펫·새우 돌아서기 : 옆모습(|f|=1) → 비스듬 → 정면(0) 으로 미리 만든 8장을 이어 그린다. 뒤집거나 접지 않는다 */
function sprTurn(c, n, x, y, box, f, rot) {
  const k = Math.abs(f), s = f < 0 ? -1 : 1, q = (1 - k) * 8; c.save(); c.translate(x, y); c.scale(s, 1); if (rot) c.rotate(rot * k);
  if (q < 0.05 || !IMG['r-' + n]) { sprFit(c, n, 0, 0, box); c.restore(); return; }
  const b = box * 1.34, m = pickMip('r-' + n, b * 8 * zoomOf(c)), w = m.height, i = Math.floor(q), g = q - i, one = (u, a) => { c.save(); c.globalAlpha *= a; if (!u) sprFit(c, n, 0, 0, box); else c.drawImage(m, (u - 1) * w, 0, w, w, -b / 2, -b / 2, b, b); c.restore(); };
  one(Math.min(8, i), 1); if (g > 0.05 && i < 8) one(i + 1, g); c.restore();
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
/* 관절 굽히기 : 그림을 잘게 나눈 세모로 휘어, 어깨(p)에서 뻗은 팔다리가 팔꿈치·손목에서 접히게 한다.
   a = 어깨에서 손끝으로 가는 방향, from~to = 굽는 구간(어깨부터의 거리), bend = 굽는 각도 */
const LIMB = { near: { p: [32.5, 9.5], a: 2.33, from: 9, to: 27 }, farleg: { p: [63, 7], a: 0.33, from: 7, to: 24 }, hind: { p: [-41, 11], a: 2.85, from: 2, to: 18 } };
function drawBent(c, im, q, l, bend) {
  const ca = Math.cos(l.a), sa = Math.sin(l.a), X = q[0] - l.p[0], Y = q[1] - l.p[1], cs = [[X, Y], [X + q[2], Y], [X, Y + q[3]], [X + q[2], Y + q[3]]], us = cs.map(p => p[0] * ca + p[1] * sa), vs = cs.map(p => p[1] * ca - p[0] * sa), v0 = Math.min(...vs) - 1, v1 = Math.max(...vs) + 1, n = 9, N = [];
  const put = (u, g, x, y) => { const d = l.a + g, px = -Math.sin(d), py = Math.cos(d); N.push([u, [x + px * v0, y + py * v0], [x + px * v1, y + py * v1]]); }, step = (l.to - l.from) / n;
  const ua = Math.min(...us) - 1, ub = Math.max(...us) + 1; let x = l.from * ca, y = l.from * sa; put(ua, 0, ua * ca, ua * sa); put(l.from, 0, x, y);
  for (let i = 1; i <= n; i++) { const g = bend * (i - 0.5) / n; x += Math.cos(l.a + g) * step; y += Math.sin(l.a + g) * step; put(l.from + step * i, bend * i / n, x, y); } put(ub, bend, x + Math.cos(l.a + bend) * (ub - l.to), y + Math.sin(l.a + bend) * (ub - l.to));
  const S = (u, v) => [u * ca - v * sa, u * sa + v * ca], e = 0.9 / zoomOf(c);
  const tri = (a, b, d, A, B, D) => { // 원본 세모 a,b,d → 놓일 자리 A,B,D
    const x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = d[0] - a[0], y2 = d[1] - a[1], k = 1 / (x1 * y2 - x2 * y1), X1 = B[0] - A[0], Y1 = B[1] - A[1], X2 = D[0] - A[0], Y2 = D[1] - A[1], m = (X1 * y2 - X2 * y1) * k, o = (Y1 * y2 - Y2 * y1) * k, r = (X2 * x1 - X1 * x2) * k, s = (Y2 * x1 - Y1 * x2) * k, gx = (a[0] + b[0] + d[0]) / 3, gy = (a[1] + b[1] + d[1]) / 3;
    c.save(); c.transform(m, o, r, s, A[0] - m * a[0] - r * a[1], A[1] - o * a[0] - s * a[1]); c.beginPath(); [a, b, d].forEach(p => { const w = Math.hypot(p[0] - gx, p[1] - gy) || 1, z = 1 + e * 2.2 / w; c.lineTo(gx + (p[0] - gx) * z, gy + (p[1] - gy) * z); }); c.closePath(); c.clip(); c.drawImage(im, X, Y, q[2], q[3]); c.restore();
  };
  for (let i = 0; i < N.length - 1; i++) { const P = N[i], Q = N[i + 1]; if (Q[0] - P[0] < 0.01) continue; const a = S(P[0], v0), b = S(Q[0], v0), d = S(P[0], v1), f = S(Q[0], v1); tri(a, b, d, P[1], Q[1], P[2]); tri(b, f, d, Q[1], Q[2], P[2]); }
}
/* 팔다리 자세 [돌리기, 굽히기, 앞으로 당기기]. fold = 앉아서 접은 정도, grip = 바위를 끌어안은 정도 */
const POSE = { fold: { near: [-0.1, 0.55, 0], farleg: [0.1, 0.6, -5], hind: [-0.1, -0.45, 3] }, grip: { near: [-0.85, 0.75, 1], farleg: [0.62, 1.25, -7], hind: [-0.08, -0.4, 4] } };
function limb(n, t, amp) {
  const ph = t.phase, s = Math.sin, sw = { near: [s(ph) * 0.36, s(ph - 1.1) * 0.42], farleg: [-s(ph - 0.45) * 0.25, -s(ph - 1.5) * 0.4], hind: [s(ph + 1.7) * 0.2, s(ph + 0.6) * 0.35] }[n], g = t.grip || 0, f = (t.fold || 0) * (1 - g), br = s(t.time * 1.3) * 0.02 * (g + f);
  return [0, 1, 2].map(i => (sw[i] || 0) * amp * (1 - g) * (1 - f) + POSE.fold[n][i] * f + POSE.grip[n][i] * g + (i < 2 ? br : 0));
}
function drawTurtle(c, t) {
  const yaw = t.yaw === undefined ? 1 : t.yaw, st = t.stage || 0, z = zoomOf(c);
  if (yaw < 0.985) { drawTurning(c, t, yaw, st, z); return; }
  const amp = lerp(0.3, 1, t.power) * (1 - t.rest) * (1 - (t.calm || 0)), ph = t.phase, hd = t.hide;
  const part = (n, a, px, py, k) => { const q = PART[n], i = pickMip('t-' + n, q[2] * z, st); if (!i) return; c.save(); c.translate(px, py); if (a) c.rotate(a); if (k) c.scale(k, k); c.drawImage(i, q[0] - px, q[1] - py, q[2], q[3]); c.restore(); };
  const tuck = 1 - hd * 0.34, arm = n => { const [a, b, m] = limb(n, t, amp), l = LIMB[n]; if (Math.abs(b) < 0.02 && hd < 0.02) { c.save(); c.translate(m, 0); part(n, a, l.p[0], l.p[1], tuck); c.restore(); return; } const q = PART[n], i = pickMip('t-' + n, q[2] * z, st); if (!i) return; c.save(); c.translate(l.p[0] + m - (n === 'farleg' ? 24 * hd : 0), l.p[1]); c.rotate(a); c.scale(tuck, tuck); drawBent(c, i, q, l, b); c.restore(); };
  part('tail', Math.sin(t.time * 1.5 + ph * 0.4) * 0.13 * (1 - t.rest * 0.7), -51, -2, tuck); arm('farleg');
  c.save(); c.translate(-44 * hd, 6 * hd); part('neck', headAngles(t)[0], NP[0], NP[1]); c.restore();
  if (t.hat && hd < 0.9) { c.save(); c.globalAlpha *= 1 - hd; inHead(c, t); drawWorn(c, t.hat, true); c.restore(); }
  c.save(); inHead(c, t); part('head', 0, 0, 0); drawMouth(c, t, part); drawLids(c, t); if (t.glasses) drawGlasses(c, t.glasses, 1); c.restore();
  if (hd > 0.02) { c.save(); c.globalAlpha *= hd; ell(c, 40, -2, 12, 15, -0.2); c.fillStyle = '#39402c'; c.fill(); c.restore(); } // 머리를 넣었을 때 껍데기 안쪽
  part('body', 0, 0, 0); const gr = t.grip || 0; if (gr > 0.02) { const g = c.createRadialGradient(24, 10, 1, 24, 12, 17); g.addColorStop(0, `rgba(52,56,32,${0.75 * gr})`); g.addColorStop(0.6, `rgba(52,56,32,${0.5 * gr})`); g.addColorStop(1, 'rgba(52,56,32,0)'); c.save(); c.beginPath(); c.rect(6, -2, 40, 27); c.clip(); c.fillStyle = g; c.fillRect(6, -6, 40, 31); c.restore(); } // 겨드랑이 그늘
  arm('hind'); arm('near'); part('shell', 0, 0, 0);
  if (t.hat && hd < 0.9) { c.save(); c.globalAlpha *= 1 - hd; inHead(c, t); drawWorn(c, t.hat); c.restore(); }
}
function drawTurning(c, t, yaw, st, z) {
  const f = (1 - yaw) * 11, i0 = Math.floor(f), m = pickMip('t-turn', 776 * z, st); if (!m) return; const w = m.width / 4, h = m.height / 3, bob = Math.sin(t.time * 2) * 0.6, one = (i, a) => { c.save(); c.globalAlpha *= a; c.drawImage(m, (i % 4) * w, (i >> 2) * h, w, h, -84, -54 + bob, 194, 110); c.restore(); };
  const hat = back => {
    if (!t.hat) return; const p = turn2(yaw, [81.9, -37], [60.2, -39.7], [0.3, -37.2]), cen = Array.isArray(WORN[t.hat]) ? WORN[t.hat][0] : (WORN[t.hat].to[0][0] + WORN[t.hat].to[1][0]) / 2, mm = clamp((0.22 - yaw) * 2.4, 0, 0.5);
    c.save(); c.translate(p[0], p[1] + bob + (t.hat === 'neckbow' ? 2 * (1 - yaw) : 0));
    const o = (d, a) => { c.save(); c.globalAlpha *= a; c.scale(d, 1); c.translate(lerp(-cen, -81.9, yaw), 37); drawWorn(c, t.hat, back, 1 - yaw); c.restore(); }; o(1, 1); if (mm > 0) o(-1, mm); c.restore();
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
const ALL_FRONT = [[-0.1, 1.3], [0.5, 1.3], [1.1, 1.3]]; // 그림 전체가 머리 앞에 오는 모자
const WORN = {
  santa: { fit: [[0.35, 0.93], [0.93, 0.79]], to: [[60.5, -22.5], [95.5, -31]], rim: [[-0.1, 1.1], [0.24, 1], [0.34, 0.97], [0.43, 0.87], [0.55, 0.78], [0.7, 0.725], [0.84, 0.73], [0.91, 0.79], [1, 0.9]] },
  straw: { fit: [[0.15, 0.6], [0.83, 0.86]], to: [[58.5, -25.5], [97, -29.5]], rim: [[-0.1, 0.6], [0.02, 0.57], [0.11, 0.545], [0.22, 0.575], [0.35, 0.65], [0.48, 0.74], [0.62, 0.8], [0.8, 0.845], [0.97, 0.84], [1.1, 0.84]] },
  gnome: { fit: [[0.2, 0.94], [0.9, 0.94]], to: [[60.5, -24], [95, -31.5]], rim: [[-0.1, 1.1], [0.14, 0.98], [0.2, 0.92], [0.33, 0.855], [0.5, 0.835], [0.66, 0.85], [0.8, 0.895], [0.9, 0.96], [1.1, 1.1]] },
  crown: { fit: [[0.14, 0.9], [0.9, 0.9]], to: [[62, -28], [92, -34]], rim: [[-0.1, 0.92], [0.13, 0.875], [0.2, 0.84], [0.35, 0.825], [0.5, 0.82], [0.66, 0.825], [0.82, 0.84], [0.9, 0.875], [1.1, 0.92]] },
  plum: [70, -36, 22, -0.35], neckbow: [61.5, 4, 23, 0.1],
  beanie: { fit: [[0.08, 0.95], [0.96, 0.7]], to: [[59, -22], [95, -30.5]], rim: ALL_FRONT, up: 4 },
  wizard: { fit: [[0.17, 0.9], [0.82, 0.69]], to: [[60, -25], [94, -32]], rim: ALL_FRONT },
  pith: { fit: [[0.16, 0.86], [0.86, 0.56]], to: [[59.5, -25], [94.5, -31.5]], rim: ALL_FRONT },
  aviator: { fit: [[0.08, 0.72], [0.96, 0.42]], to: [[58.5, -22], [95, -31]], rim: ALL_FRONT, up: 5, cut: 0.33 }
};
function ribbon(c, pts, w, lo, hi) { c.lineCap = 'round'; [[w + 1, 'rgba(40,26,20,.35)'], [w, lo], [w * 0.42, hi]].forEach(s => { c.beginPath(); c.moveTo(pts[0], pts[1]); c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); c.lineWidth = s[0]; c.strokeStyle = s[1]; c.stroke(); }); }
function drawWorn(c, id, back, level) {
  const p = WORN[id];
  if (Array.isArray(p)) { if (back) return; if (!level && id === 'neckbow') ribbon(c, [54.5, -25, 51, -6, 61.5, 4], 1.9, '#53617c', '#8f9fbd'); spr(c, id, p[0], p[1], p[2], p[3]); return; }
  const im = IMG['i-' + id]; if (!im) return; const r = im.height / im.width, A = p.fit[0], B = p.fit[1], dx = B[0] - A[0], dy = (B[1] - A[1]) * r, ex = p.to[1][0] - p.to[0][0], ey = p.to[1][1] - p.to[0][1];
  const w = Math.hypot(ex, ey) / Math.hypot(dx, dy), h = w * r, tilt = Math.atan2(ey, ex); // level = 1 이면 정면 : 기울기를 없앤다
  c.save(); c.translate((p.to[0][0] + p.to[1][0]) / 2, (p.to[0][1] + p.to[1][1]) / 2 - (p.up || 0) * (level || 0)); c.rotate(tilt * (1 - (level || 0)) - Math.atan2(dy, dx)); c.translate(-w * (A[0] + B[0]) / 2, -h * (A[1] + B[1]) / 2);
  const edge = (o) => p.rim.forEach((q, i) => { if (!i) c.moveTo(q[0] * w, q[1] * h + o); else { const n = p.rim[i + 1]; if (n) c.quadraticCurveTo(q[0] * w, q[1] * h + o, (q[0] + n[0]) / 2 * w, (q[1] + n[1]) / 2 * h + o); else c.lineTo(q[0] * w, q[1] * h + o); } });
  const m = pickMip('i-' + id, w * zoomOf(c));
  if (p.cut && level) { c.beginPath(); c.rect(-w, -h, w * 3, h * (2 - p.cut * level)); c.clip(); } // 정면에서는 귀덮개가 눈을 가리지 않게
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
/* 물방울 : 물속 공기방울 사진 8장(0~2 둥근 것, 3~6 눌린 것, 7 작은 것)을 크기에 맞춰 쓴다 */
function drawBubble(c, x, y, r, a, k, rot) {
  if (a <= 0.01 || r < 0.2) return; const m = pickMip('bubbles', Math.max(r * 2.1 * zoomOf(c), 9) * 8); if (!m) return; const w = m.width / 8, q = r * 1.07, o = c.globalAlpha; c.globalAlpha = o * Math.min(1, a);
  const put = () => c.drawImage(m, (k === undefined ? 7 : k) * w, 0, w, m.height, -q, -q, q * 2, q * 2); c.save(); c.translate(x, y); if (rot) c.rotate(rot); put(); if (r * zoomOf(c) < 7) put(); c.restore(); c.globalAlpha = o;
}
function drawPoop(c, x, y, s, time) {
  const g = c.createRadialGradient(x, y + 7 * s, 1, x, y + 7 * s, 20 * s); g.addColorStop(0, 'rgba(16,26,30,.42)'); g.addColorStop(1, 'rgba(16,26,30,0)'); c.fillStyle = g; c.fillRect(x - 20 * s, y, 40 * s, 15 * s); spr(c, 'poop', x, y, 33 * s);
  c.save(); c.lineCap = 'round'; for (let i = -1; i < 2; i++) { c.beginPath(); const o = time * 1.3 + i * 2; for (let k = 0; k < 9; k++) c.lineTo(x + (i * 8 + Math.sin(o + k * 0.55) * (1 + k * 0.35)) * s, y - (9 + k * 3) * s); c.lineWidth = 2.4 * s; c.strokeStyle = 'rgba(122,124,72,.13)'; c.stroke(); } c.restore();
}
function drawWorm(c, x, y, s, time, wig) { // 그림을 세로로 나눠 물결치게 한다
  const i = pickMip('i-mealworm', 36 * s * zoomOf(c)); if (!i) return; const w = 36 * s, h = w * i.height / i.width, n = 14; c.save(); c.translate(x, y); c.rotate(Math.sin(time * 1.3) * 0.12 * wig);
  for (let k = 0; k < n; k++) c.drawImage(i, i.width * k / n, 0, i.width / n, i.height, -w / 2 + w * k / n - 0.15, -h / 2 + Math.sin(time * 5 * wig + k * 0.55) * 2.3 * s * wig, w / n + 0.3, h); c.restore();
}
function drawShrimp(c, x, y, s, f, time, rot) { c.save(); c.translate(x, y); c.rotate((rot || 0) * Math.sign(f) + Math.sin(time * 4) * 0.05); sprTurn(c, 'shrimp', 0, Math.sin(time * 5) * 0.8 * s, 56 * s, f, 0); c.restore(); }
/* 오로라 : 물고기 떼. 타원 궤도를 돌며, 양 끝에서는 몸이 좁아 보인다 */
function auraSchool(c, t, back) {
  for (let i = 0; i < 16; i++) { const g = -t * (0.62 + (i % 3) * 0.05) - i * TAU / 16 + Math.sin(i * 7) * 0.2, z = Math.sin(g); if ((z < 0) !== back) continue; const s = Math.sin(g), x = Math.cos(g) * (100 + (i % 4) * 9), y = -4 + z * 24 + ((i * 37) % 11 - 5) * 7 + Math.sin(t * 1.7 + i) * 3; c.save(); c.globalAlpha *= back ? 0.8 : 1; c.translate(x, y); c.scale((s < 0 ? -1 : 1) * Math.max(0.28, Math.abs(s)), 1); sprFit(c, i % 3 ? 'silver' : 'golden', 0, 0, 24 + z * 4 + (i % 3) * 3); c.restore(); }
}
/* 오로라 : 밤바다 별빛. 푸른 빛이 꼬리를 끌며 돈다 */
function auraPlankton(c, t, back) {
  c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) for (let k = 13; k >= 0; k--) { const g = t * (0.7 + (i % 3) * 0.1) + i * TAU / 9 - k * 0.055, z = Math.sin(g); if ((z < 0) !== back) continue; const x = Math.cos(g) * (98 + (i % 3) * 10), y = -4 + z * (24 + (i % 3) * 7) + Math.sin(g * 2 + i) * 13, f = 1 - k / 14; if (k) glow(c, x, y, 2.2 + 4.5 * f, i % 3 ? '#58c8ff' : '#8ff0e0', 0.5 * f * f); else { glow(c, x, y, 13, '#5fc4ff', 0.6); c.save(); c.translate(x, y); c.rotate(t + i); sprFit(c, 'plankton', 0, 0, 15 + 2 * Math.sin(t * 4 + i * 2)); c.restore(); } } c.restore();
}

/* ---------- 상점 목록 (가격만 표시) ---------- */
const SHOP = [
  { cat: 'treat', items: [{ id: 'mealworm', price: 1500 }] },
  { cat: 'doll', items: [['worm', 2000], ['duck', 2500], ['shrimp', 3000], ['turtle', 3500], ['salmon', 4000], ['catfish', 5000], ['penguin', 6500], ['otter', 8000], ['angler', 9000]].map(a => ({ id: a[0], price: a[1] })) },
  { cat: 'hat', items: [['straw', 2500], ['plum', 3000], ['neckbow', 3500], ['beanie', 4000], ['gnome', 4500], ['pith', 5500], ['santa', 6000], ['aviator', 8000], ['wizard', 10000], ['crown', 15000]].map(a => ({ id: a[0], price: a[1] })) },
  { cat: 'glasses', items: [['round', 3000], ['square', 4000], ['shades', 9000]].map(a => ({ id: a[0], price: a[1] })) },
  { cat: 'aura', items: [['leaf', 8000], ['school', 10000], ['gold', 12000], ['plankton', 15000]].map(a => ({ id: a[0], price: a[1] })) }
];
function drawIcon(c, cat, id, size) { // size × size 안에 중앙 정렬
  c.save(); c.imageSmoothingQuality = 'high'; c.translate(size / 2, size / 2); c.scale(size / 84, size / 84);
  if (cat === 'glasses') { c.scale(1.55, 1.55); c.translate(-0.3, 20.9); drawGlasses(c, id, 0); }
  else if (cat === 'aura') {
    const ring = (n, fn) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.3, r = 20 + (i % 3) * 6; fn(Math.cos(a) * r, Math.sin(a) * r, i, a); } };
    glow(c, 0, 0, 42, { leaf: '#a8d8a0', school: '#a9d4ee', gold: '#f0d490', plankton: '#5fb8ff' }[id], 0.45);
    if (id === 'leaf') ring(8, (x, y, i, a) => drawLeaf(c, x, y, 1.2 + (i % 3) * 0.2, a + 1.3, 1)); if (id === 'school') [[-12, -19, 'silver', 1], [14, -5, 'golden', 1.15], [-15, 8, 'silver', 1.2], [11, 21, 'silver', 0.95]].forEach(q => sprFit(c, q[2], q[0], q[1], 40 * q[3])); if (id === 'gold') ring(13, (x, y, i) => drawSpark(c, x, y, 3 + (i % 3) * 2, '#f0c866', 1)); if (id === 'plankton') [[-17, -14, 27], [17, -5, 34], [-7, 18, 30]].forEach(q => { glow(c, q[0], q[1], q[2] * 0.7, '#5fc4ff', 0.6); sprFit(c, 'plankton', q[0], q[1], q[2]); });
  } else sprFit(c, id, 0, 0, 74);
  c.restore();
}
/* 달 : 망원경 사진 같은 보름달 */
function drawMoon(c, x, y, r, a) { const m = pickMip('i-moon', r * 2 * zoomOf(c)); if (!m || a <= 0.01) return; c.save(); c.globalAlpha *= a; c.imageSmoothingQuality = 'high'; c.drawImage(m, x - r, y - r, r * 2, r * 2); c.restore(); }
