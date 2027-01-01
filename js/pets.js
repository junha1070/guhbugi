'use strict';
/* ================= 펫 =================
   거북이를 줄지어 따라다니지 않고, 저마다 실제 습성대로 바다에서 지낸다.
   size  : 기준 크기에 곱하는 값          zone : 지내는 깊이 [위, 아래] (수면 290, 바닥 655)
   speed : [평소, 급할 때] 속도           near : 거북이 곁으로 놀러 올 확률
   night : 밤 활동량 (1 보다 크면 야행성)  move : 아래 MOVE 의 움직임 */
const PETS = {
  worm: { size: 0.95, zone: [262, 262], speed: [2.4, 2.4], near: 0, night: 0.3, move: 'crawl' },
  duck: { size: 0.95, zone: [290, 380], speed: [20, 46], near: 0.35, night: 0.4, move: 'float' },
  shrimp: { size: 0.85, zone: [658, 674], speed: [9, 170], near: 0.1, night: 1.6, move: 'scuttle' },
  turtle: { size: 1, zone: [335, 560], speed: [27, 42], near: 0.45, night: 0.5, move: 'cruise' },
  salmon: { size: 1.15, zone: [330, 500], speed: [62, 120], near: 0.3, night: 0.7, move: 'leaper' },
  catfish: { size: 1.2, zone: [648, 670], speed: [15, 26], near: 0.1, night: 2.2, move: 'bottom' },
  penguin: { size: 1.2, zone: [340, 590], speed: [88, 130], near: 0.5, night: 0.5, move: 'penguin' },
  otter: { size: 1.3, zone: [290, 640], speed: [14, 58], near: 0.25, night: 0.4, move: 'otter' },
  angler: { size: 1.15, zone: [625, 656], speed: [8, 13], near: 0, night: 1.4, move: 'bottom' }
};
const UP = Math.PI / 2; // 펭귄 : 수평으로 헤엄치는 몸을 이만큼 세우면 선 자세
const ROCK_Y = 262, SHORE_X = 304; // 바위 윗면 높이와 물가 끝
const dollSize = () => Math.max(14, 40 * T.z);
const petSize = d => dollSize() * PETS[d.id].size;

function newPet(id) {
  const p = PETS[id], d = { id, x: rand(40, 410), y: rand(p.zone[0], p.zone[1]), vx: 0, vy: 0, f: Math.random() < 0.5 ? 1 : -1, st: '', t: rand(0, 4), timer: rand(12, 30), rot: 0, seed: rand(0, 9) }; d.face = d.f;
  if (p.move === 'crawl') d.x = rand(325, 425); if (p.move === 'float' || p.move === 'otter') d.x = rand(40, 260); return d;
}
function syncDolls() { dolls = S.dolls.filter(id => PETS[id]).map(id => dolls.find(d => d.id === id) || newPet(id)); }

/* 목표로 헤엄친다. 몸을 돌리는 동안에는 느려진다. 남은 거리를 돌려준다 */
function steer(d, tx, ty, sp, dt, agile) {
  const dx = tx - d.x, dy = ty - d.y, l = Math.hypot(dx, dy) || 1, v = Math.min(sp, l * 1.8) * (0.3 + 0.7 * Math.abs(d.f)), k = 1 - Math.exp(-dt * (agile || 2)); d.vx = lerp(d.vx, dx / l * v, k); d.vy = lerp(d.vy, dy / l * v, k); if (Math.abs(dx) > 10) d.face = Math.sign(dx); return l;
}
function roam(d, p, sp, dt, agile) { // 지내는 깊이 안에서 갈 곳을 정해 돌아다닌다. 가끔 거북이 곁으로 온다
  d.wt = (d.wt || 0) - dt;
  if (d.wx === undefined || d.wt <= 0) { const by = Math.random() < p.near && T.mode === 'swim'; d.wx = clamp(by ? T.x + rand(-90, 90) : rand(28, W - 28), 28, W - 28); d.wy = clamp(by ? T.y + rand(-60, 60) : rand(p.zone[0], p.zone[1]), p.zone[0], p.zone[1]); d.wt = rand(6, 12); }
  if (steer(d, d.wx, d.wy, sp, dt, agile) < 14) d.wt = Math.min(d.wt, rand(0, 0.8));
}
const still = (d, dt) => { const k = Math.exp(-dt * 2); d.vx *= k; d.vy *= k; };
const go = (d, st, t) => { d.st = st; d.t = t; d.wx = undefined; };
const tiltOf = (d, m) => clamp(Math.atan2(d.vy, Math.abs(d.vx) + 14), -m, m);

const MOVE = {
  /* 애벌레 : 물에 살지 않는다. 바위 위를 꼬물꼬물 기고 자주 쉰다 */
  crawl(d, p, dt, act) {
    d.t -= dt; if (d.t <= 0) { if (d.st === 'walk') go(d, 'rest', rand(4, 9) / act); else { go(d, 'walk', rand(7, 15)); d.face = d.x > 420 ? -1 : d.x < 328 ? 1 : pick([-1, 1]); } }
    if (d.x > 430) d.face = -1; if (d.x < 318) d.face = 1; d.vx = d.st === 'walk' ? d.face * p.speed[0] * (0.6 + 0.9 * Math.max(0, Math.sin(time * 3))) * Math.abs(d.f) : 0; d.vy = 0; d.y = ROCK_Y - petSize(d) * 0.22; d.to = 0; d.fix = true;
  },
  /* 새끼 오리 : 수면에 떠서 헤엄치고, 머리를 담가 먹이를 찾거나 잠깐 잠수한다 */
  float(d, p, dt, act) {
    d.t -= dt; const s = petSize(d), top = Scene.waveY(d.x, time) - s * 0.11; d.fix = true;
    if (d.st === 'dive') { const deep = d.t > 1.4; steer(d, d.wx, deep ? d.dy : top, p.speed[1], dt, 3); d.to = deep ? 0.75 : -0.6; d.fix = !deep; if (!deep && d.y < top + 5) go(d, 'swim', rand(5, 10)); else if (d.t < -3) d.y = lerp(d.y, top, dt * 3); return; }
    if (d.st === 'dabble') { still(d, dt); d.y = lerp(d.y, top + s * 0.2, 1 - Math.exp(-dt * 5)); d.to = 1.15 + Math.sin(time * 7) * 0.07; if (d.t <= 0) go(d, 'swim', rand(6, 12)); return; }
    if (d.wx === undefined || Math.abs(d.wx - d.x) < 12) d.wx = Math.random() < p.near ? clamp(T.x + rand(-60, 60), 28, 272) : rand(28, 272);
    steer(d, d.wx, top, p.speed[0] * Math.min(1, act + 0.2), dt, 1.6); d.y = lerp(d.y, top, 1 - Math.exp(-dt * 8)); d.vy = 0; d.to = Math.sin(time * 1.9 + d.seed) * 0.06;
    if (d.t <= 0) { const r = Math.random(); if (r < 0.5 * act + 0.1) go(d, 'dabble', rand(1.6, 3)); else if (r < 0.75 * act) { const x = d.x; go(d, 'dive', rand(3, 4.2)); d.wx = clamp(x + d.face * rand(30, 70), 28, 272); d.dy = rand(330, 385); ripple(d.x); } else d.t = rand(4, 9); }
  },
  /* 새우 : 바닥을 걸으며 먹이를 찾다가, 꼬리를 튕겨 뒤로 휙 물러난다 */
  scuttle(d, p, dt, act) {
    d.t -= dt; d.to = 0;
    if (d.st === 'flick') { d.vx = -d.face * p.speed[1] * clamp(d.t * 4, 0, 1); d.vy = (d.t > 0.25 ? -1 : 1) * 55; d.to = -0.3; if (d.t <= 0) go(d, 'rest', rand(1, 3)); return; }
    if (d.st === 'walk') { roam(d, p, p.speed[0] * Math.min(1.5, act), dt, 2); d.vy += Math.sin(time * 9) * 3; } else still(d, dt);
    if (d.t <= 0) { const r = Math.random(); if (r < 0.28) go(d, 'flick', 0.5); else if (d.st === 'walk') go(d, 'rest', rand(1.5, 4) / act); else go(d, 'walk', rand(4, 9)); }
  },
  /* 새끼 바다거북 : 물 가운데를 느긋하게 다니다가 숨 쉬러 수면에 올라온다 */
  cruise(d, p, dt, act) {
    d.timer -= dt; d.to = tiltOf(d, 0.6);
    if (d.timer <= 0) { if (d.st !== 'air') { go(d, 'air', rand(2.2, 3.4)); d.wx = clamp(d.x + d.face * 50, 30, 270); } if (steer(d, d.wx, SURF + 6 + petSize(d) * 0.2, p.speed[1], dt, 1.6) < 14) { d.t -= dt; if (d.t <= 0) { d.timer = rand(28, 50); go(d, 'swim', 0); } } return; }
    roam(d, p, p.speed[0] * (0.55 + 0.45 * Math.min(1, act)), dt, 1.4);
  },
  /* 연어 : 쉬지 않고 빠르게 헤엄치고, 가끔 물 위로 뛰어오른다 */
  leaper(d, p, dt, act) {
    d.timer -= dt;
    if (d.st === 'jump') { d.fix = true; d.vy += 330 * dt; d.to = Math.atan2(d.vy, Math.abs(d.vx)); if (d.vy > 0 && d.y > SURF + 8) { d.fix = false; d.st = 'swim'; d.timer = rand(18, 38) / Math.min(1, act); d.vy *= 0.5; splash(d.x, 7, true); } return; }
    d.to = tiltOf(d, 0.8);
    if (d.timer <= 0) { if (d.st !== 'rise') { go(d, 'rise', 0); const s = d.x < 150 ? 1 : -1; d.wx = clamp(d.x + s * 75, 45, 250); } steer(d, d.wx + d.face * 40, SURF - 30, p.speed[1], dt, 3); if (d.y < SURF + 14 && Math.abs(d.f) > 0.9) { d.st = 'jump'; d.vx = d.face * (d.face > 0 && d.x > 200 ? 30 : 62); d.vy = -rand(165, 205); splash(d.x, 6, true); } return; }
    roam(d, p, p.speed[0] * (0.7 + 0.3 * Math.min(1, act)) * (0.85 + 0.25 * Math.sin(time * 0.7 + d.seed)), dt, 2.4);
  },
  /* 메기·초롱아귀 : 바닥 가까이에서만 지낸다. 낮에는 가만히 엎드려 있고 밤에 돌아다닌다 */
  bottom(d, p, dt, act) {
    d.t -= dt; d.to = tiltOf(d, 0.22);
    if (d.st === 'walk') roam(d, p, act > 1.2 ? p.speed[1] : p.speed[0], dt, 1); else still(d, dt);
    if (d.t <= 0) { if (d.st === 'walk') go(d, 'rest', rand(5, 11) / act); else go(d, 'walk', rand(6, 11) * Math.min(1.6, act)); }
  },
  /* 펭귄 : 물속을 빠르게 누비다가 숨이 차면 바위로 뛰어올라 쉬고, 다시 뛰어든다 */
  penguin(d, p, dt, act) {
    const s = petSize(d), land = ROCK_Y - s * 0.47; d.timer -= dt;
    switch (d.st) {
      case 'rise': d.up = 0; d.to = tiltOf(d, 0.9); if (steer(d, 262, SURF + 46, p.speed[1], dt, 3.2) < 16 && d.face > 0 || d.t < -12) { go(d, 'leap', 0); d.x0 = d.x; d.y0 = d.y; d.x1 = rand(326, 352); splash(d.x, 8, true); } d.t -= dt; break;
      case 'leap': { d.fix = true; d.face = 1; d.t += dt / 0.95; const k = Math.min(1, d.t); d.x = lerp(d.x0, d.x1, k); d.y = lerp(d.y0, land, k) - Math.sin(k * Math.PI) * 52; d.vx = d.vy = 0; d.to = lerp(-0.95, -UP, k); d.up = k > 0.6 ? 1 : 0; if (k >= 1) go(d, 'stand', rand(3, 6)); d.stay = rand(11, 20) / Math.max(0.5, act); break; }
      case 'stand': case 'waddle': d.fix = true; d.stay -= dt; d.t -= dt; d.y = land - (d.st === 'waddle' ? Math.abs(Math.sin(time * 7)) * s * 0.03 : 0); d.vy = 0; d.up = 1; d.to = -UP + (d.st === 'waddle' ? Math.sin(time * 7) * 0.1 : Math.sin(time * 1.3 + d.seed) * 0.025);
        if (d.stay <= 0 || T.mode === 'climb') { d.face = -1; d.to = -UP + Math.sin(time * 7) * 0.1; d.vx = -15 * Math.abs(d.f); if (d.x < SHORE_X + 8) { go(d, 'plunge', 0); d.x0 = d.x; } break; }
        if (d.st === 'waddle') { if (d.x > 425) d.face = -1; if (d.x < 318) d.face = 1; d.vx = d.face * 9 * Math.abs(d.f); } else d.vx = 0;
        if (d.t <= 0) { if (d.st === 'stand') { go(d, 'waddle', rand(1.5, 4)); d.face = pick([-1, 1]); } else go(d, 'stand', rand(3, 6)); } break;
      case 'plunge': { d.fix = true; d.face = -1; d.t += dt / 0.75; const k = Math.min(1, d.t); d.x = lerp(d.x0, d.x0 - 62, k); d.y = lerp(land, SURF + 26, k * k) - Math.sin(k * Math.PI) * 16; d.vx = d.vy = 0; d.to = lerp(-1.2, 0.95, k); d.up = k < 0.12 ? 1 : 0; if (k >= 1) { splash(d.x, 10, true); d.vx = -70; d.vy = 110; d.timer = rand(20, 38); go(d, 'swim', 0); d.fix = false; } break; }
      default: d.fix = false; d.up = 0; d.to = tiltOf(d, 0.9); roam(d, p, p.speed[0] * (0.75 + 0.35 * Math.sin(time * 0.9 + d.seed)), dt, 2.6); if (d.timer <= 0 && T.mode === 'swim' && !party) go(d, 'rise', 0);
    }
  },
  /* 해달 : 수면에 누워 쉬다가 바닥까지 내려가 먹이를 찾고, 다시 올라와 누워서 먹는다 */
  otter(d, p, dt, act) {
    const s = petSize(d), top = Scene.waveY(d.x, time) + s * 0.03; d.t -= dt;
    if (d.st === 'down') { d.fix = false; d.up = 0; d.to = tiltOf(d, 1); if (steer(d, d.wx, 640, p.speed[1], dt, 2.2) < 16) go(d, 'forage', rand(3, 6)); return; }
    if (d.st === 'forage') { d.up = 0; d.to = 0.32 + Math.sin(time * 2.2) * 0.12; if (d.wx === undefined || Math.abs(d.wx - d.x) < 12) d.wx = clamp(d.x + rand(-60, 60), 30, 270); steer(d, d.wx, 642, 17, dt, 2); if (d.t <= 0) { go(d, 'up', 0); d.wx = clamp(d.x + rand(-50, 50), 34, 262); } return; }
    if (d.st === 'up') { d.fix = d.y < SURF + 30; d.up = 0; d.to = tiltOf(d, 1); steer(d, d.wx, top - 12, p.speed[1], dt, 2.2); if (d.y < top + 5) { go(d, 'float', rand(10, 20) / Math.max(0.5, act)); ripple(d.x); } return; }
    d.fix = true; d.up = 1; if (d.wx === undefined || Math.abs(d.wx - d.x) < 12) d.wx = rand(34, 262); steer(d, d.wx, top, p.speed[0] * 0.55, dt, 0.8); d.vy = 0; d.y = lerp(d.y, top, 1 - Math.exp(-dt * 6)); d.to = 0.3 + Math.sin(time * 1.2 + d.seed) * 0.09;
    if (d.t <= 0) { go(d, 'down', 0); d.wx = clamp(d.x + rand(-70, 70), 34, 262); ripple(d.x); }
  }
};
function ripple(x) { rip.push({ x, y: SURF + 3, r: 3, life: 0.6, flat: true }); }

function updateDolls(dt) {
  if (!(dt > 0)) return; const night = isNight();
  dolls.forEach(d => {
    const p = PETS[d.id]; MOVE[p.move](d, p, dt, night ? p.night : p.night > 1 ? 0.6 : 1); d.x += d.vx * dt; d.y += d.vy * dt;
    d.f = turnTo(d.f, d.face || 1, dt * (p.speed[0] > 50 ? 3 : 1.9)); d.rot = lerp(d.rot, d.to || 0, 1 - Math.exp(-dt * (d.fix ? 9 : 5)));
    const v = Math.hypot(d.vx, d.vy); d.ph = (d.ph || d.seed) + dt * (d.id === 'penguin' ? (d.st === 'swim' || !d.st ? 3.5 + v * 0.045 : 11) : d.st === 'dive' ? 13 : d.st === 'dabble' ? 8 : d.id === 'otter' ? 3 + v * 0.085 : 3.5 + v * 0.16); d.stand = lerp(d.stand || 0, d.up || 0, 1 - Math.exp(-dt * 12)); // 젓는 박자
    if (!d.fix) { if (d.y < SURF + 8) d.y += (SURF + 8 - d.y) * Math.min(1, dt * 5); d.y = Math.min(d.y, p.zone[1] + 8); if (d.y > SURF + 30 && Math.random() < dt * ({ penguin: 0.9, otter: 0.9, duck: 0.9, turtle: 0.25 }[d.id] || 0.06)) { const s = petSize(d); air(d.x + d.face * s * 0.35, d.y - s * 0.1, 0, 0, 5, rand(0.9, 2)); } } d.x = clamp(d.x, 16, W - 16);
  });
  // 헤엄치는 펫끼리 겹치면 살짝 비켜난다
  for (let a = 0; a < dolls.length; a++) for (let b = a + 1; b < dolls.length; b++) { const p = dolls[a], q = dolls[b], floats = p.fix && q.fix && p.x < 290 && q.x < 290; if ((p.fix || q.fix) && !floats) continue; const dx = q.x - p.x, dy = floats ? 0 : q.y - p.y, l = Math.hypot(dx, dy) || 1, r = (petSize(p) + petSize(q)) * 0.45; if (l < r) { const m = (r - l) * Math.min(1, dt * 2.5) * 0.5 / l; p.x -= dx * m; q.x += dx * m; if (!floats) { p.y -= dy * m; q.y += dy * m; } } }
}
/* 헤엄치는 펭귄 : 몸을 수평으로 뻗고 날개를 위아래로 저어 나아간다. 돌아설 때는 비스듬, 정면 그림을 잇는다 */
function swimPenguin(c, s, f, rot, ph) {
  const k = Math.abs(f), L = s * 1.25, sm = (a, b) => { const t = clamp((k - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, side = sm(0.55, 0.85), front = 1 - sm(0.12, 0.42), mid = Math.min(1 - side, 1 - front);
  c.save(); c.scale(f < 0 ? -1 : 1, 1); c.rotate(rot * k);
  const fl = (x, y, a, al) => { c.save(); c.translate(x, y); c.rotate(a); spr(c, 'pflip', 0, L * 0.175, L * 0.115, 0, al); c.restore(); };
  if (front > 0.01) spr(c, 'pswim3', 0, L * 0.03 * Math.sin(ph), L * 0.8, 0, front); if (mid > 0.01) { c.save(); c.scale(0.8 + 0.25 * k, 1); spr(c, 'pswim2', 0, 0, L * 0.85, 0, mid); c.restore(); }
  if (side > 0.01) { const a = 1.25 + 0.95 * Math.sin(ph); c.save(); c.scale(0.7 + 0.3 * side, 1); fl(L * 0.15, L * 0.02, a - 0.12, side * 0.75); c.translate(0, -Math.cos(ph) * L * 0.012); spr(c, 'pswim', 0, 0, L, 0, side); fl(L * 0.11, L * 0.005, a, side); c.restore(); }
  c.restore();
}
function drawPenguin(c, d, s) {
  const u = d.stand || 0; if (u < 0.98) { c.save(); c.globalAlpha *= Math.min(1, (1 - u) * 1.6); swimPenguin(c, s, d.f, d.rot, d.ph || 0); c.restore(); }
  if (u > 0.02) { c.save(); c.globalAlpha *= Math.min(1, u * 1.6); sprTurn(c, 'penguin', 0, 0, s, d.f, d.rot + UP); c.restore(); }
}
/* 오리 : 몸과 두 다리를 따로 그려 물갈퀴를 번갈아 젓는다 */
function drawDuck(c, d, s) {
  const k = clamp((Math.abs(d.f) - 0.84) / 0.16, 0, 1); if (k < 1) { c.save(); c.globalAlpha *= Math.min(1, (1 - k) * 2); sprTurn(c, 'duck', 0, 0, s, d.f, d.rot); c.restore(); } if (k <= 0) return;
  const z = s / 300, a = Math.sin(d.ph || 0), leg = (n, x, y, r) => { c.save(); c.translate((x - 150) * z, (y - 123.5) * z); c.rotate(r * k); spr(c, n, (150 - x) * z, (123.5 - y) * z, s); c.restore(); };
  c.save(); c.globalAlpha *= Math.min(1, k * 2); c.scale(d.f < 0 ? -1 : 1, 1); c.rotate(d.rot * Math.abs(d.f)); leg('duckr', 160, 199, 0.5 - 0.7 * a); leg('duckl', 108, 190, 0.5 + 0.7 * a); spr(c, 'duckb', 0, 0, s); c.restore();
}
/* 그림을 세로로 잘게 나눠 물결치게 한다. wave(u) = 꼬리 끝(0)~코끝(1) 에서 위아래로 움직이는 폭 */
function sprWave(c, n, w, a, wave) {
  const i = pickMip('i-' + n, w * zoomOf(c)); if (!i || a <= 0.01) return; const h = w * i.height / i.width, N = 18, sw = i.width / N, dw = w / N; c.save(); c.globalAlpha *= a;
  for (let k = 0; k < N; k++) { const y0 = wave(k / N), y1 = wave((k + 1) / N), x = -w / 2 + k * dw, e = k < N - 1 ? 0.35 / zoomOf(c) : 0; c.save(); c.transform(1, (y1 - y0) / dw, 0, 1, x, y0); c.drawImage(i, k * sw, 0, sw, i.height, 0, -h / 2, dw + e, h); c.restore(); } c.restore();
}
/* 해달 : 물속에서는 엎드려 몸과 꼬리를 물결치며 물갈퀴 뒷발로 차고, 수면에서는 누워 꼬리와 몸을 까딱인다 */
function swimOtter(c, s, f, rot, ph) {
  const k = Math.abs(f), L = s * 1.3, sm = (a, b) => { const t = clamp((k - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, side = sm(0.55, 0.85), front = 1 - sm(0.12, 0.42), mid = Math.min(1 - side, 1 - front);
  const wv = u => L * (0.012 + 0.075 * Math.pow(1 - u, 1.6)) * Math.sin(ph - (1 - u) * 3.4);
  c.save(); c.scale(f < 0 ? -1 : 1, 1); c.rotate(rot * k);
  if (front > 0.01) spr(c, 'oswim3', 0, L * 0.025 * Math.sin(ph), L * 0.36, Math.sin(ph) * 0.05, front);
  if (mid > 0.01) { c.save(); c.scale(0.75 + 0.3 * k, 1); sprWave(c, 'oswim2', L * 0.82, mid, wv); c.restore(); }
  if (side > 0.01) {
    c.save(); c.scale(0.7 + 0.3 * side, 1); const u = 0.27, y = wv(u), kick = o => 1.28 + 0.62 * Math.sin(ph - 2.6 + o), leg = (dx, dy, o, a) => { c.save(); c.translate((u - 0.5) * L + dx, y + dy); c.rotate(kick(o)); spr(c, 'oleg', 0, L * 0.1, L * 0.095, 0, a); c.restore(); };
    leg(L * 0.03, L * 0.02, 0.7, side * 0.85); sprWave(c, 'oswim', L, side, wv); leg(0, L * 0.035, 0, side); c.restore();
  }
  c.restore();
}
function drawOtter(c, d, s) {
  const u = d.stand || 0; if (u < 0.98) { c.save(); c.globalAlpha *= Math.min(1, (1 - u) * 1.6); swimOtter(c, s, d.f, d.rot, d.ph || 0); c.restore(); } if (u <= 0.02) return;
  const k = clamp((Math.abs(d.f) - 0.84) / 0.16, 0, 1); c.save(); c.globalAlpha *= Math.min(1, u * 1.6); if (k < 1) { c.save(); c.globalAlpha *= Math.min(1, (1 - k) * 2); sprTurn(c, 'otter', 0, 0, s, d.f, d.rot); c.restore(); }
  if (k > 0) { c.save(); c.scale(d.f < 0 ? -1 : 1, 1); c.rotate(d.rot * Math.abs(d.f)); const q = time * 2.6 + d.seed; sprWave(c, 'otter', s, Math.min(1, k * 2), v => s * k * (0.085 * Math.pow(Math.max(0, 1 - v * 1.7), 1.5) * Math.sin(q) + 0.012 * Math.sin(q - 1.5 + v * 2))); c.restore(); } c.restore();
}
function drawDolls(c) {
  dolls.forEach(d => {
    const s = petSize(d), m = PETS[d.id].move, w = Math.sin(time * (Math.abs(d.vx) > 40 ? 9 : 3.2) + d.seed), fish = d.id === 'salmon' || d.id === 'catfish' || d.id === 'angler';
    if (d.id === 'angler') { c.save(); c.globalCompositeOperation = 'lighter'; glow(c, d.x + d.f * s * 0.42, d.y - s * 0.25, s * (0.75 + 0.08 * Math.sin(time * 2.3)), '#ffe7a0', 0.3 + 0.3 * Scene.env.night); c.restore(); }
    const one = () => { c.save(); c.translate(d.x, d.y); const own = { penguin: drawPenguin, duck: drawDuck, otter: drawOtter }[d.id]; if (own) { own(c, d, s); c.restore(); return; } if (m === 'crawl') c.scale(1 + 0.06 * Math.sin(time * 3) * (d.st === 'walk' ? 1 : 0.1), 1 - 0.05 * Math.sin(time * 3) * (d.st === 'walk' ? 1 : 0.1)); else if (fish) c.scale(1 + 0.025 * w, 1); sprTurn(c, d.id, 0, 0, s, d.f, d.rot + (d.fix ? 0 : 0.035 * w)); c.restore(); };
    if ((m === 'float' || m === 'otter') && d.y < SURF + s * 0.5) { const y = Scene.waveY(d.x, time) + 1; c.save(); c.beginPath(); c.rect(0, 0, W, y); c.clip(); one(); c.restore(); c.save(); c.beginPath(); c.rect(0, y, W, H); c.clip(); c.globalAlpha *= m === 'float' ? 0.85 : 0.62; one(); c.restore(); } else one(); // 물에 잠긴 쪽은 흐리게
  });
}
