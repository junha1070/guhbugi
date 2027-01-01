'use strict';
/* ================= 저장 데이터 ================= */
const SAVE_KEY = 'turtle-save-v1';
const RENAME_COST = 10000, GAUGE_PER_PELLET = 2.5, MAX_PELLET = 25, PARTY_SEC = 15, MAX_MARK = 5, AD_SEC = 5;
function freshState() {
  const nav = (navigator.language || 'ko').slice(0, 2);
  return {
    name: '', gold: 0, lv: 1, together: 0, lastTs: Date.now(),
    sat: 80, starve: 0, nextWr: 24, wr: 0, care: true, fierce: 0, happy: 70, water: 100, gauge: 0,
    ver: 3, age: 0, born: Date.now(), bonusH: 0, acct: null, rev: 0, giftSeq: 0, poops: [], nextPoop: 6.5, owned: {}, worms: 0, dolls: [], hat: null, glasses: null, aura: null, boostUntil: 0,
    set: { lang: I18N[nav] ? nav : 'ko', bgm: true, sfx: true, bgmVol: 0.6, sfxVol: 0.8 }
  };
}
let S = freshState(), noSave = false;
function hydrate(raw) { // 저장된 기록을 현재 형식으로 읽는다
  const base = freshState(); if (!raw || typeof raw !== 'object') return base; raw = Object.assign({}, raw);
  if (raw.ver !== 3) Object.assign(raw, { ver: 3, lv: 1, age: 0 }); /* 레벨 체계가 바뀐 이전 저장은 레벨만 1부터 */ if (!raw.born) raw.born = Date.now() - (raw.age || 0) * 3600000;
  const s = Object.assign(base, raw, { set: Object.assign(base.set, raw.set) }); s.poops.forEach(p => { p.a = p.y; });
  // 바뀐 아이템 : 이전 것을 가지고 있으면 새 것으로 이어 준다
  s.owned = Object.assign({}, s.owned); [['hat', 'hairbow', 'plum'], ['hat', 'earring', 'aviator'], ['aura', 'heart', 'school'], ['aura', 'rainbow', 'plankton']].forEach(m => { if (s.owned[m[0] + ':' + m[1]]) { s.owned[m[0] + ':' + m[2]] = true; delete s.owned[m[0] + ':' + m[1]]; } if (s[m[0]] === m[1]) s[m[0]] = m[2]; }); return s;
}
try { S = hydrate(JSON.parse(localStorage.getItem(SAVE_KEY))); } catch (e) { /* 저장값이 손상되면 새로 시작 */ }
function save() { if (noSave) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* 저장 불가 환경 */ } }
curLang = S.set.lang;

const $ = id => document.getElementById(id);
const fmt = n => Math.floor(n).toLocaleString('en-US');
/* ================= 성장 : Lv.1 은 완전히 자란 크기의 9%, Lv.999 에서 100% ================= */
const MAX_LV = 999, MIN_SIZE = 0.09;
// 레벨은 먹이·파티·터치와 무관하게 오직 키운 시간(접속하지 않은 시간 포함)으로만 오른다.
// 730일 ÷ 998단계 = 약 17.6시간마다 1레벨
const LV_HOURS = 730 * 24 / (MAX_LV - 1);
// 크기는 초반에 빨리 자라고 갈수록 천천히 자란다 (Lv.30 이 예전의 Lv.250 크기). 레벨이 오르는 시간은 늘 같다
const GROW = 62.5;
const sizeOf = () => lerp(MIN_SIZE, 1, Math.log(1 + GROW * clamp(S.age / LV_HOURS / (MAX_LV - 1), 0, 1)) / Math.log(1 + GROW));
const near1 = (min) => lerp(min, 1, (T.z - MIN_SIZE) / (1 - MIN_SIZE)); // 먹이·소품은 거북이보다 완만하게 줄인다
const isFierce = () => S.fierce > 33;
const stage = () => clamp(Math.ceil(S.wr - 0.001), 0, 5);
const mood = (v) => { S.happy = clamp(S.happy + v, 0, 100); };

/* ================= 시간 경과 시뮬레이션 (온라인·오프라인 공용) ================= */
function advance(hours, online) {
  S.age += hours; checkLevel(); const was = isFierce(); let rem = Math.min(hours, 24 * 120);
  while (rem > 1e-9) {
    const h = Math.min(rem, 0.25); rem -= h;
    S.sat = Math.max(0, S.sat - h * 100 / 24); S.starve += h;
    while (S.starve >= S.nextWr - 1e-6) { S.nextWr = (Math.floor(S.nextWr / 24) + 1) * 24; S.wr = Math.min(5, S.wr + 1); S.care = false; }
    if (S.starve >= 120 - 1e-6) { S.wr = 5; S.fierce = 100; }
    if (S.care && S.water >= 20) { S.wr = Math.max(0, S.wr - h * 5 / 72); S.fierce = Math.max(0, S.fierce - h * 100 / 72); }
    S.nextPoop -= h;
    if (S.nextPoop <= 0) { S.nextPoop = rand(6, 8); if (S.starve < 72 && S.poops.length < 10) makePoop(online); }
    S.water = Math.max(0, S.water - h * (0.2 + 1.5 * S.poops.length));
    mood(-h * (0.3 + (S.water < 50 ? 1 : 0) + (S.sat <= 0 ? 0.5 : 0)));
  }
  if (was && !isFierce()) toast(tr('recovered', { n: S.name }));
  if (!was && isFierce() && playing) toast(tr('fierceMsg', { n: S.name }));
}
function makePoop(online) {
  if (online && playing && !document.hidden) { const m = bodyPt(-60, 12); S.poops.push({ x: clamp(m[0], 24, 426), y: rand(652, 676), a: Math.max(m[1], SURF + 10) }); Sound.play('poop'); T.happyT = Math.max(T.happyT, 0.8); return; }
  let best = null, bd = -1; // 서로 겹치지 않는 자리를 고른다
  for (let i = 0; i < 24; i++) { const q = { x: rand(28, 422), y: rand(648, 676) }, d = S.poops.reduce((m, p) => Math.min(m, Math.hypot(p.x - q.x, (p.y - q.y) * 1.6)), 999); if (d > bd) { bd = d; best = q; } }
  best.a = best.y; S.poops.push(best);
}
function fed(sat) { S.starve = 0; S.nextWr = S.wr > 0 ? 30 : 24; S.care = true; S.sat = Math.min(100, S.sat + sat); }
function checkLevel() {
  const lv = Math.min(MAX_LV, 1 + Math.floor(S.age / LV_HOURS + 1e-9)); if (lv <= S.lv) return;
  const bonus = (Math.floor(lv / 10) - Math.floor(S.lv / 10)) * 300; S.lv = lv; S.gold += bonus; Sound.play('level'); toast(tr('levelUp', { v: lv }) + (bonus ? '  ' + tr('gotGold', { v: bonus }) : '')); save();
}

/* ================= 환경(시간·날씨) ================= */
let forceNight = null, forceWeather = null, apiWeather = null, simWeather = 'clear', simT = 120, apiT = 0;
const hourNow = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
const isNight = () => { if (forceNight !== null) return forceNight; const h = hourNow(); return h >= 19 || h < 6; };
const weather = () => forceWeather || apiWeather || simWeather;
function fetchWeather() { // 위치는 소수 첫째 자리(약 10km)까지만 전송
  apiT = 900; if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(async p => {
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.coords.latitude.toFixed(1)}&longitude=${p.coords.longitude.toFixed(1)}&current=weather_code`);
      const k = (await r.json()).current.weather_code;
      apiWeather = k <= 1 ? 'clear' : k <= 48 ? 'cloudy' : k >= 95 ? 'storm' : (k >= 71 && k <= 77) || k === 85 || k === 86 ? 'snow' : 'rain';
    } catch (e) { apiWeather = null; }
  }, () => { apiWeather = null; }, { timeout: 10000, maximumAge: 1800000 });
}
function envTarget() {
  const w = weather(), h = forceNight === null ? hourNow() : (forceNight ? 23 : 12), night = isNight();
  return { night: night ? 1 : 0, golden: night ? 0 : Math.max(clamp(1 - Math.abs(h - 6.4) / 1.3, 0, 1), clamp(1 - Math.abs(h - 18.2) / 1.5, 0, 1)),
    cloud: { clear: 0, cloudy: 0.7, rain: 0.9, storm: 1, snow: 0.7 }[w], rain: { rain: 0.75, storm: 1 }[w] || 0, snow: w === 'snow' ? 1 : 0, storm: w === 'storm', murk: clamp((88 - S.water) / 88, 0, 1) };
}

/* ================= 거북이 ================= */
const T = { z: MIN_SIZE, x: 205, y: 470, vx: 0, vy: 0, f: 1, flip: 1, yaw: 1, calm: 0, tilt: 0, phase: 0, power: 0.3, rest: 0, look: 0, lookTo: 0, hide: 0, hideT: 0, mouth: 0, chew: 0, blink: 0, blinkT: 2, happy: 0, happyT: 0, mode: 'swim', t: 0, wx: 260, wy: 450, wT: 0, baskCd: 35, awake: 0, wary: 0, asleep: false, goal: null, foodT: 0, dist: 0 };
let playing = false, time = 0, pellets = [], worms = [], parts = [], rip = [], party = null, trail = [], dolls = [], petCd = 0, bubCd = 0, tryOn = null;
for (let i = 0; i < 150; i++) trail.push({ x: T.x - i * 4, y: T.y });

function bodyPt(lx, ly) { const c = Math.cos(T.tilt), s = Math.sin(T.tilt); return [T.x + T.flip * T.z * (c * lx - s * ly), T.y + T.z * (s * lx + c * ly)]; }
const mouthPt = () => { const m = mouthLocal(T); return bodyPt(m[0], m[1]); };
function part(k, x, y, vx, vy, life, s, col) { if (parts.length < 260) parts.push({ k, x, y, vx, vy, life, max: life, s, col, r: rand(0, 6), w: rand(-3, 3) }); }
function hearts(n) { const h = bodyPt(75, -25); for (let i = 0; i < n; i++) part('heart', h[0] + rand(-28, 28) * near1(0.4), h[1] + rand(-14, 8) * near1(0.4), rand(-9, 9), rand(-46, -24), rand(1, 1.7), rand(1, 1.9) * near1(0.5), pick(['#ff6f98', '#ff9ab8', '#ff5577'])); }
function wake() { T.awake = 25; }
const sleepy = () => isNight() && T.awake <= 0 && !party && playing;

function swimTo(tx, ty, sp, dt, isMouth) {
  const reach = mouthLocal(T)[0] * T.z, lo = 12 + 62 * T.z, hi = W - lo; let bx = tx, by = ty;
  if (isMouth) { const dx = tx - T.x; if (Math.abs(dx) > 8 + 42 * T.z) T.f = Math.sign(dx); const ok = f => { const b = tx - f * reach; return b >= lo && b <= hi; }; if (!ok(T.f) && ok(-T.f)) T.f = -T.f; bx = tx - T.f * reach; by = ty - mouthLocal(T)[1] * T.z; }
  else if (Math.abs(tx - T.x) > 14) T.f = Math.sign(tx - T.x);
  bx = clamp(bx, lo, hi); by = clamp(by, SURF + 10 + 38 * T.z, 664 - 32 * T.z);
  const dx = bx - T.x, dy = by - T.y, d = Math.hypot(dx, dy) || 1, v = Math.min(sp, d * 2.6), k = 1 - Math.exp(-dt * (sp > 150 ? 7 : 2.6));
  T.vx = lerp(T.vx, dx / d * v, k); T.vy = lerp(T.vy, dy / d * v, k);
  return d;
}
function lookAt(x, y) { T.lookTo = clamp(Math.atan2(y - (T.y + 2), (x - (T.x + T.f * 46 * T.z)) * T.f) + 0.25 - T.tilt, -0.55, 1.15); }
const bez = k => { const a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k; return [a * 236 + b * 282 + c * 364, a * 338 + (b + c) * (257 - 27 * T.z)]; };

function speedMul() { return (Date.now() < S.boostUntil ? 1.5 : 1) * (1 - stage() * 0.06); }
function chompAt(x, y, col, n) { T.chew = 0.5; const cz = near1(0.35); for (let i = 0; i < n; i++) part('crumb', x, y, rand(-28, 28) * cz, rand(-25, 20) * cz, rand(0.4, 0.9), rand(1, 2.2) * cz, col); }

function updateTurtle(dt) {
  T.z = sizeOf(); T.grow = T.z; T.t += dt; T.awake = Math.max(0, T.awake - dt); T.happyT = Math.max(0, T.happyT - dt); T.hideT = Math.max(0, T.hideT - dt); T.chew = Math.max(0, T.chew - dt); petCd -= dt; bubCd -= dt;
  const fierce = isFierce(), mul = speedMul(), m = mouthPt(); T.lookTo = Math.sin(time * 0.6) * 0.1; let rest = 0, open = 0;
  const shrimp = party && party.q.find(s => !s.dead);
  // 사료가 새로 나타나면 사나운 거북이는 한동안 경계
  if (pellets.length + worms.length) { if (T.foodT === 0 && fierce) T.wary = 5; T.foodT += dt; } else T.foodT = 0;
  T.wary = Math.max(0, T.wary - dt);
  let food = null;
  if (!shrimp && !(party && !worms.length)) { const near = (arr) => arr.reduce((b, p) => { const d = Math.hypot(p.x - m[0], p.y - m[1]) - (p === T.tgt ? 25 : 0); return !b || d < b.d ? { p, d } : b; }, null); const w = near(worms), p = near(pellets); food = w ? w.p : p ? p.p : null; }
  T.tgt = food;
  const busy = shrimp || food || T.goal;
  if (busy) T.awake = Math.max(T.awake, 25);
  T.asleep = false;

  if (T.mode === 'climb') {
    const k = clamp(T.t / 4.2, 0, 1); if (busy || sleepy()) { T.mode = 'dive'; T.t = (1 - k) * 1.5; } const q = bez(k); T.x = q[0]; T.y = q[1]; T.vx = 20; T.vy = 0; T.f = 1; T.tiltTo = -0.62 * Math.sin(Math.min(1, k * 1.15) * Math.PI); T.power = 0.75; T.phase += dt * 4.5;
    if (k >= 1) { T.mode = 'bask'; T.t = 0; T.stay = rand(22, 42); }
  } else if (T.mode === 'bask') {
    rest = 1; T.vx = T.vy = 0; T.tiltTo = 0; T.x = 364; T.y = lerp(T.y, 257 - 27 * T.z, 0.1); if (T.t > 1.2) T.f = -1; if (T.hideT <= 0 && T.t > 2) T.lookTo = -0.12 + Math.sin(time * 0.5) * 0.14;
    if (T.t > T.stay || busy || sleepy() || party) { T.mode = 'dive'; T.t = 0; T.f = -1; }
  } else if (T.mode === 'dive') {
    const k = clamp(T.t / (busy ? 1 : 1.9), 0, 1), q = bez(1 - k); T.x = q[0]; T.y = q[1]; T.f = -1; T.vx = -60; T.vy = 50; T.tiltTo = 0.55 * Math.sin(k * Math.PI); T.power = 0.7; T.phase += dt * 6;
    if (!T.splash && T.y > SURF - 12) { T.splash = true; splash(T.x - 40 * T.z, 9); } if (k >= 1) { T.mode = 'swim'; T.splash = false; T.baskCd = rand(45, 100); T.wT = 0; }
  } else {
    if (T.hideT > 0) { T.vx *= 1 - dt * 3; T.vy *= 1 - dt * 3; }
    else if (shrimp) { shrimp.caught += dt; swimTo(shrimp.x, shrimp.y, 290 * mul, dt, true); lookAt(shrimp.x, shrimp.y); const d = Math.hypot(shrimp.x - m[0], shrimp.y - m[1]); if (d < 20 + 50 * T.z) open = 1; if (d < 7 + 19 * T.z || (shrimp.caught > 2.5 && d < 60) || shrimp.caught > 5) eatShrimp(shrimp); }
    else if (food) {
      const isWorm = worms.includes(food); lookAt(food.x, food.y);
      if (T.wary > 0) { swimTo(food.x < T.x ? 360 : 90, 380, 26, dt); }
      else { const d = swimTo(food.x, food.y, (isWorm ? 95 : 72) * mul * (fierce ? 0.5 : 1), dt, true); const md = Math.hypot(food.x - m[0], food.y - m[1]); if (md < 12 + 34 * T.z) open = 1; food.w = (food.w || 0) + (d < 12 ? dt : 0); if (md < 4 + 13 * T.z || (food.w > 1 && md < 60)) eatFood(food, isWorm); }
    } else if (T.goal) {
      const g = T.goal; g.t -= dt; const d = swimTo(g.x, g.y, (g.flee ? 135 : 62) * mul, dt, !g.flee); if (!g.flee) lookAt(g.x, g.y);
      if (d < 12 || g.t <= 0) { if (!g.flee) { T.happyT = 1.3; hearts(2); } T.goal = null; T.wT = 0.5; }
    } else if (sleepy()) {
      const d = swimTo(205, 664 - 30 * T.z, 30, dt); if (d < 16) { T.asleep = true; rest = 1; T.vx *= 0.9; T.lookTo = 0.3; if (Math.random() < dt * 0.55) { const h = bodyPt(92, -26); part('z', h[0], h[1], rand(2, 8), -17, 2.6, rand(11, 17) * near1(0.6), '#eef4ff'); } }
    } else {
      T.wT -= dt; T.baskCd -= dt;
      if (T.baskCd <= 0 && playing && !party && !tryOn) { const d = swimTo(236, 338, 42 * mul, dt); if (d < 12) { T.mode = 'climb'; T.t = 0; } }
      else { if (T.wT <= 0) { T.wx = rand(30 + 55 * T.z, 420 - 55 * T.z); T.wy = rand(playing ? 335 + 30 * T.z : 360, playing || S.name ? 595 : 440); T.wT = rand(5, 10); } swimTo(T.wx, T.wy, (20 + 6 * Math.sin(time * 0.3)) * mul, dt); }
    }
    T.x = clamp(T.x + T.vx * dt, 10 + 56 * T.z, W - 10 - 56 * T.z); T.y = clamp(T.y + T.vy * dt, SURF + 8 + 30 * T.z, 666 - 30 * T.z);
    const sp = Math.hypot(T.vx, T.vy); T.power = lerp(T.power, clamp(sp / 75, 0.22, 1), dt * 3); T.phase += dt * (1.5 + Math.min(11, sp * 0.06) * (1 + T.power * 0.4)) * (T.asleep ? 0 : 1);
    T.tiltTo = clamp(T.vy / (Math.abs(T.vx) + 45), -0.55, 0.5) * 0.8 + (T.asleep ? 0 : Math.sin(time * 1.1) * 0.03);
    if (T.happyT > 0) T.tiltTo += Math.sin(time * 11) * 0.11 * Math.min(1, T.happyT);
  }
  const ease = (a, b, r) => lerp(a, b, 1 - Math.exp(-dt * r));
  T.tilt = ease(T.tilt, T.tiltTo || 0, 5); T.rest = ease(T.rest, rest, 3); T.look = ease(T.look, T.hideT > 0 ? 0 : T.lookTo, 5); T.hide = ease(T.hide, T.hideT > 0 ? 1 : 0, T.hideT > 0 ? 15 : 3.5);
  const turning = T.flip !== T.f; T.calm = clamp(T.calm + (turning ? 7 : -2.5) * dt, 0, 1); T.yaw = Math.abs(T.flip);
  if (turning && T.calm > 0.75) { const n = T.flip + Math.sign(T.f - T.flip) * dt * (shrimp ? 4.6 : 1.9) * (0.7 + 0.5 * (1 - T.yaw)); T.flip = T.f > 0 ? Math.min(1, n) : Math.max(-1, n); }
  T.mouth = ease(T.mouth, T.chew > 0 ? 0.5 + 0.5 * Math.sin(T.chew * 32) : open, 16);
  T.happy = ease(T.happy, T.happyT > 0 && !(fierce && !party) ? 1 : 0, 9);
  T.blinkT -= dt; if (T.blinkT < 0) T.blinkT = rand(2.2, 5.5); const bl = T.blinkT < 0.17 ? 1 : 0;
  T.blink = ease(T.blink, T.asleep ? 1 : Math.max(bl, T.mode === 'bask' && T.t > 9 && T.t % 12 > 6 ? 1 : 0, isNight() ? 0.25 : 0), T.asleep ? 3 : 28);
  // 인형이 따라올 궤적
  const head = trail[0], mv = Math.hypot(T.x - head.x, T.y - head.y); if (mv > 1 + 2 * T.z) { trail.unshift({ x: T.x, y: T.y }); trail.length = Math.min(trail.length, 260); T.dist += mv; }
  if (Math.random() < dt * 0.22 && T.y > SURF + 30) { part('bubble', m[0], m[1] - 3, rand(-4, 4), -32, 5, rand(1.6, 3.4) * near1(0.45)); }
  const aura = S.aura, az = near1(0.45);
  while (T.dist > 9) { T.dist -= 9; const p = bodyPt(rand(-62, 45), rand(-18, 26)); if (aura === 'gold') { part('spark', p[0], p[1], rand(-7, 7), rand(14, 32), 2, rand(2, 5) * az, pick(['#f0d08a', '#fbe9bd', '#dcae55'])); part('dust', p[0] + rand(-9, 9), p[1], rand(-5, 5), rand(12, 30), 1.8, rand(0.8, 1.8), '#ffe37a'); } }
}
/* 몸 돌리기 : 거북이처럼 정면을 지날 때 조금 빨라진다 */
function turnTo(v, to, step) { if (v === to) return v; const n = v + Math.sign(to - v) * step * (0.7 + 0.5 * (1 - Math.abs(v))); return to > 0 ? Math.min(1, n) : Math.max(-1, n); }
function bloom(x, y, k) { // 터치한 자리에서 피어나 스러지는 물방울
  rip.push({ x, y, r: 3, life: 0.6 }); const n = Math.round(17 * k);
  for (let i = 0; i < n; i++) { const g = rand(0, TAU), v = rand(15, 130) * Math.sqrt(k), s = Math.pow(Math.random(), 2.2) * 7 + 1.3; air(x + Math.cos(g) * 4, y + Math.sin(g) * 4, Math.cos(g) * v, Math.sin(g) * v * 0.75, rand(1.1, 2.2) + s * 0.09, s); }
}
/* 공기방울 하나. 물살에 밀리다 느려지고, 클수록 빨리 떠오르며 눌린 모양으로 흔들린다 */
function air(x, y, vx, vy, life, s) { part('bubble', x, y, vx, vy, life, s); const p = parts[parts.length - 1]; if (p && p.k === 'bubble') p.v = s > 4.2 ? pick([3, 4, 5, 6, 0, 1]) : s > 2.4 ? pick([0, 1, 2, 3]) : 7; }
/* 물갈이 : 모래 바닥 몇 군데에서 공기가 새어 나와 줄지어 올라간다 */
let vents = [];
function updateVents(dt) {
  vents.forEach(v => { if (v.wait > 0) { v.wait -= dt; return; } v.left -= dt; v.t -= dt; if (v.t <= 0) { v.t = rand(0.03, 0.13) * (1 + Math.max(0, 1 - v.left)); const big = Math.random() < 0.12; air(v.x + rand(-5, 5), v.y, rand(-9, 9), -20, 9, big ? rand(4.5, 7.5) : rand(0.9, 3.2)); } }); vents = vents.filter(v => v.left > 0);
}
function splash(x, n) { for (let i = 0; i < n; i++) part('drop', x + rand(-22, 22), SURF - 2, rand(-50, 50), rand(-130, -50), 0.9, rand(1.4, 3)); rip.push({ x, y: SURF + 4, r: 4, life: 1, flat: true }); Sound.play('bubble'); }

function eatFood(f, isWorm) {
  if (isWorm) { worms.splice(worms.indexOf(f), 1); fed(20); mood(40); S.boostUntil = Date.now() + 60000; T.happyT = 2.4; hearts(9); chompAt(f.x, f.y, '#e0a04a', 9); Sound.play('worm'); toast(tr('boost')); save(); return; }
  pellets.splice(pellets.indexOf(f), 1); const full = S.gauge >= 100; fed(5); S.gauge = Math.min(100, S.gauge + GAUGE_PER_PELLET); mood(0.3); chompAt(f.x, f.y, '#b9783c', 5); Sound.play('eat');
  if (!full && S.gauge >= 100) { Sound.play('level'); T.happyT = 2; save(); }
}
function eatShrimp(s) { s.dead = true; party.q = party.q.filter(a => a !== s); party.s = party.s.filter(a => a !== s); party.n++; chompAt(s.x, s.y, '#ff9a78', 10); T.happyT = 0.9; Sound.play('shrimp'); mood(1); fed(6); hearts(2); }

/* ================= 특식 파티 ================= */
function newShrimp() { const side = Math.random() < 0.5; return { x: side ? -25 : W + 25, y: rand(345, 625), vx: (side ? 1 : -1) * rand(130, 210), vy: 0, f: side ? 1 : -1, t: rand(0.5, 1.4), s: rand(1.15, 1.45), p: rand(0, 9), caught: 0, mark: false }; }
function startParty() { if (S.gauge >= 100) S.gauge = 0; party = { left: PARTY_SEC, s: [], q: [], n: 0 }; for (let i = 0; i < 8; i++) { const s = newShrimp(); s.x = rand(40, 410); party.s.push(s); } pellets = []; T.goal = null; T.hideT = 0; wake(); $('partyBar').hidden = false; save(); }
function updateParty(dt) {
  party.left -= dt; $('partyT').textContent = Math.max(0, Math.ceil(party.left));
  party.s.forEach(s => { // 재빠르게 헤엄치다 가끔 꼬리를 튕겨 확 치고 나간다
    s.t -= dt; if (s.t < 0) { s.t = rand(0.5, 1.5); const dart = Math.random() < 0.35; s.vx = (Math.random() < 0.32 ? -1 : 1) * s.f * (dart ? rand(230, 300) : rand(110, 190)); s.vy = rand(-90, 90); if (dart) s.t *= 0.6; }
    if (s.x < 30) s.vx = Math.abs(s.vx); if (s.x > W - 30) s.vx = -Math.abs(s.vx); if (s.y < 340) s.vy = Math.abs(s.vy); if (s.y > 628) s.vy = -Math.abs(s.vy);
    const k = s.mark ? 0.14 : 1, e = 1 - Math.exp(-dt * 5); s.sx = lerp(s.sx === undefined ? s.vx : s.sx, s.vx * k, e); s.sy = lerp(s.sy || 0, s.vy * k, e); if (Math.abs(s.sx) > 6) s.f = Math.sign(s.sx); s.fv = turnTo(s.fv === undefined ? s.f : s.fv, s.f, dt * 4.5); s.x += s.sx * dt; s.y += (s.sy + Math.sin(time * 5 + s.p) * 16 * k) * dt;
  });
  while (party.s.length < 8) party.s.push(newShrimp());
  if (party.left <= 0) {
    party = null; $('partyBar').hidden = true; S.fierce = 0; S.wr = 0; fed(100); mood(35); T.happyT = 4; wake(); hearts(16); Sound.play('level'); toast(tr('partyDone')); save();
  }
}

/* ================= 입력 ================= */
let scale = 1, feeding = null;
const toLocal = e => { const r = $('stage').getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale }; };
$('cv').addEventListener('pointerdown', e => {
  if (!playing) return; e.preventDefault(); $('testBox').hidden = true; const { x, y } = toLocal(e), fierce = isFierce();
  if (party) { const s = party.s.filter(a => !a.mark).map(a => ({ a, d: Math.hypot(a.x - x, a.y - y) })).sort((a, b) => a.d - b.d)[0]; if (s && s.d < 46) { if (party.q.length >= MAX_MARK) { const o = party.q.shift(); o.mark = false; o.caught = 0; } s.a.mark = true; party.q.push(s.a); bloom(s.a.x, s.a.y, 0.5); Sound.play('tap'); return; } }
  const poop = S.poops.find(p => Math.hypot(p.x - x, p.a - 4 - y) < 27);
  if (poop) { S.poops.splice(S.poops.indexOf(poop), 1); S.water = Math.min(100, S.water + 8); mood(5); T.happyT = 2; wake(); hearts(5); for (let i = 0; i < 9; i++) part(i % 2 ? 'spark' : 'bubble', poop.x + rand(-9, 9), poop.a - 5, rand(-45, 45), rand(-70, -15), 0.9, rand(3, 6), '#e8f6d8'); Sound.play('clean'); save(); return; }
  const dx = (x - T.x) * Math.sign(T.flip || 1), dy = y - T.y;
  const pad = 24 * (1 - T.z), z = T.z; // 새끼일 때도 손가락으로 누를 수 있게 여유를 둔다
  if (dx > -68 * z - pad && dx < 110 * z + pad && dy > -52 * z - pad && dy < 42 * z + pad) { // 거북이 몸 터치
    wake(); if (fierce && !party) { T.hideT = 2.8; T.goal = null; Sound.play('hide'); part('bubble', x, y, 0, -40, 2, 4); }
    else { T.happyT = 1.6; hearts(petCd <= 0 ? 5 : 2); Sound.play('happy'); if (petCd <= 0) { petCd = 6; mood(1); } } return;
  }
  if (y < SURF - 4) return;
  bloom(x, y, 1); Sound.play('bubble'); wake();
  if (party) return;
  if (fierce) T.goal = { x: x > T.x ? 76 : 374, y: clamp(T.y + (T.y > y ? 90 : -90), 345, 610), t: 3, flee: true }; else T.goal = { x, y: clamp(y, 325, 660), t: 9 };
  if (bubCd <= 0) { bubCd = 4; if (!fierce) mood(0.5); }
});
const fb = $('bFeed');
fb.addEventListener('pointerdown', e => { e.preventDefault(); fb.setPointerCapture(e.pointerId); const p = toLocal(e); feeding = { id: e.pointerId, x: p.x, y: p.y, t: 0.12, out: false, t0: performance.now() }; fb.classList.add('hold'); });
fb.addEventListener('pointermove', e => { if (!feeding || e.pointerId !== feeding.id) return; const p = toLocal(e); feeding.x = p.x; feeding.y = p.y; if (Math.hypot(p.x - 225, p.y - 730) > 52) feeding.out = true; });
const endFeed = e => { if (!feeding || e.pointerId !== feeding.id) return; const f = feeding; feeding = null; fb.classList.remove('hold'); if (e.type === 'pointerup' && !f.out && performance.now() - f.t0 < 600) feedTap(); else save(); };
fb.addEventListener('pointerup', endFeed); fb.addEventListener('pointercancel', endFeed);
fb.addEventListener('click', e => { if (e.detail === 0) feedTap(); });
function feedTap() { Sound.play('tap'); if (S.gauge >= 100 && !party) openModal('party'); else toast(tr('feedHint')); }
function updateFeeding(dt) {
  if (!feeding || !feeding.out) return; feeding.t += dt;
  if (feeding.t >= 0.12) { feeding.t %= 0.12; if (pellets.length < MAX_PELLET && feeding.y < 690) { const y = clamp(feeding.y, SURF + 3, 655); pellets.push({ x: clamp(feeding.x + rand(-7, 7), 14, W - 14), y, v: rand(13, 23), r: rand(3.4, 4.8), p: rand(0, 9), floor: rand(650, 668), age: 0 }); wake(); Sound.play('drop'); if (feeding.y < SURF) rip.push({ x: feeding.x, y: SURF + 3, r: 2, life: 0.7, flat: true }); } }
}
document.addEventListener('contextmenu', e => e.preventDefault());

/* ================= 화면 표시 ================= */
function toast(msg) { const box = $('toasts'); if (!playing || [...box.children].some(c => c.textContent === msg)) return; const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; box.appendChild(d); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => d.remove(), 2800); }
function statusKey() { if (isFierce()) return 'fierce'; if (T.asleep) return 'sleep'; if (S.sat < 30) return 'hungry'; if (S.poops.length >= 2 || S.water < 40) return 'smelly'; if (S.happy < 40) return 'bored'; return S.happy >= 75 || T.happyT > 0 ? 'joy' : 'calm'; }
function hud() {
  $('status').textContent = tr('status', { n: S.name, s: tr(statusKey()) }); $('lv').textContent = 'Lv.' + S.lv; $('gold').textContent = fmt(S.gold); $('xp').firstElementChild.style.width = (S.lv >= MAX_LV ? 100 : S.age / LV_HOURS % 1 * 100) + '%';
  [['happy', S.happy], ['water', S.water], ['food', S.sat]].forEach(([k, v]) => { const g = document.querySelector('.g.' + k); g.querySelector('em').textContent = Math.round(v) + '%'; g.querySelector('i').style.width = v + '%'; g.classList.toggle('low', v < 30); });
  $('ring').style.strokeDashoffset = 276.5 * (1 - S.gauge / 100); $('ring').style.opacity = S.gauge > 0 ? 1 : 0; fb.classList.toggle('full', S.gauge >= 100 && !party);
  $('bWorm').hidden = S.worms <= 0; $('wormN').textContent = S.worms; const b = Math.ceil((S.boostUntil - Date.now()) / 1000); $('boost').hidden = b <= 0; if (b > 0) $('boost').textContent = '×1.5  ' + b;
  const g = document.querySelector('.mgold b'); if (g) g.textContent = fmt(S.gold);
  const tg = document.querySelector('.tgt'); if (tg) tg.textContent = togetherText();
}
function togetherText() { const m = Math.floor((S.age - (S.bonusH || 0)) * 60); return tr('dhm', { d: Math.floor(m / 1440), h: Math.floor(m / 60) % 24, m: m % 60 }); }
function applyLang() {
  document.documentElement.lang = curLang; document.title = 'Guhbugi · ' + tr('title'); document.querySelectorAll('[data-t]').forEach(e => { e.textContent = tr(e.dataset.t); }); $('nameIn').placeholder = tr('namePh');
  [['bShop', 'shop'], ['bAd', 'ads'], ['bSet', 'settings'], ['bClean', 'clean'], ['bFeed', 'feed'], ['bWorm', 'worm'], ['mClose', 'close']].forEach(a => $(a[0]).setAttribute('aria-label', tr(a[1]))); weatherLabel(); hud();
}
function weatherLabel() { document.querySelector('[data-d=weather]').textContent = `${tr('tWeather')} (${forceWeather ? tr(forceWeather) : tr('auto')})`; }

/* ---------- 모달 ---------- */
let modal = null, shopCat = 'doll';
const el = (tag, cls, html) => { const d = document.createElement(tag); if (cls) d.className = cls; if (html) d.innerHTML = html; return d; };
const coin = '<img src="assets/i-coin.webp" alt="">';
function openModal(k) { modal = k; tryOn = null; $('veil').hidden = false; renderModal(); }
function closeModal() { modal = null; tryOn = null; $('veil').hidden = true; $('mBody').replaceChildren(); }
function renderModal() {
  const b = $('mBody'); b.className = ''; b.replaceChildren();
  $('mTitle').textContent = tr(PAGES[modal] ? PAGES[modal].title : { party: 'partyTitle', ads: 'ads', settings: 'settings', shop: 'shop' }[modal]); if (PAGES[modal]) { PAGES[modal].draw(b); return; }
  if (modal === 'party') { const p = el('p'); p.textContent = tr('partyDesc'); const k = el('button', 'btn'); k.textContent = tr('watch'); k.onclick = () => { closeModal(); startAd(startParty); }; b.append(p, k); }
  if (modal === 'ads') {
    const mk = (txt, icon, fn, off) => { const k = el('button', 'choice'), s = el('span'); s.textContent = txt; k.append(icon, s); k.disabled = off; k.onclick = fn; b.append(k); };
    const cv = makeCanvas(104, 104), c = cv.getContext('2d'); c.scale(2, 2); drawShrimp(c, 25, 27, 0.82, 1, 0.3); mk(tr('adParty'), cv, () => { closeModal(); startAd(startParty); }, !!party);
    const t = document.createElement('template'); t.innerHTML = coin; mk(tr('adGold'), t.content.firstChild, () => { closeModal(); startAd(() => { S.gold += 100; Sound.play('buy'); toast(tr('gotGold', { v: 100 })); save(); }); }, false);
  }
  if (modal === 'settings') renderSettings(b);
  if (modal === 'shop') renderShop(b);
}
function renderSettings(b) {
  const row = (t) => { const r = el('div', 'row'), h = el('b'); h.textContent = t; r.append(h); b.append(r); return r; };
  const l = el('div', 'langs'); Object.keys(LANGS).forEach(k => { const x = el('button', k === curLang ? 'on' : ''); x.textContent = LANGS[k]; x.onclick = () => { curLang = S.set.lang = k; Sound.play('tap'); applyLang(); renderModal(); save(); }; l.append(x); }); row(tr('language')).append(l);
  ['bgm', 'sfx'].forEach(k => {
    const d = el('div', 'snd'), s = el('span'), w = el('button', 'sw' + (S.set[k] ? ' on' : '')), r = el('input'); s.textContent = tr(k); w.setAttribute('role', 'switch'); w.setAttribute('aria-checked', S.set[k]); w.setAttribute('aria-label', tr(k));
    w.onclick = () => { S.set[k] = !S.set[k]; w.classList.toggle('on', S.set[k]); w.setAttribute('aria-checked', S.set[k]); Sound.setOptions(S.set); Sound.play('tap'); save(); };
    r.type = 'range'; r.min = 0; r.max = 100; r.value = S.set[k + 'Vol'] * 100; r.setAttribute('aria-label', `${tr(k)} ${tr('volume')}`); r.oninput = () => { S.set[k + 'Vol'] = r.value / 100; Sound.setOptions(S.set); }; r.onchange = () => { Sound.play('tap'); save(); }; d.append(s, w, r); b.append(d);
  });
  const f = el('form', 'rename'), i = el('input'), k = el('button', 'btn', `<span class="gold">${coin}${fmt(RENAME_COST)}</span>`); i.type = 'text'; i.maxLength = 10; i.value = S.name; i.setAttribute('aria-label', tr('name')); k.type = 'submit'; f.append(i, k);
  f.onsubmit = e => { e.preventDefault(); const n = i.value.trim(); if (!n || n === S.name) { Sound.play('no'); i.value = S.name; return; } if (S.gold < RENAME_COST) { Sound.play('no'); toast(tr('noGold')); return; } S.gold -= RENAME_COST; S.name = n; i.blur(); Sound.play('buy'); hud(); save(); }; row(tr('name')).append(f);
  const a = el('button', 'choice'); a.textContent = Cloud.me ? Cloud.me.username : tr('recordGo'); a.onclick = () => { Sound.play('tap'); openModal('account'); }; row(tr('record')).append(a);
  const t = el('span', 'tgt'); t.textContent = togetherText(); row(tr('together')).append(t);
}
const worn = (cat, id) => (cat === 'doll' ? S.dolls.includes(id) : cat !== 'treat' && S[cat] === id);
function toggleWear(cat, id) { if (cat === 'doll') { const i = S.dolls.indexOf(id); if (i >= 0) S.dolls.splice(i, 1); else if (S.dolls.length >= 5) { toast(tr('maxDolls')); Sound.play('no'); return false; } else S.dolls.push(id); } else S[cat] = S[cat] === id ? null : id; syncDolls(); return true; }
function iconCanvas(cat, id, px) { const v = makeCanvas(px * 2, px * 2), c = v.getContext('2d'); drawIcon(c, cat, id, px * 2); return v; }
function renderShop(b) {
  b.className = 'shop'; const gold = el('span', 'gold mgold', `${coin}<b>${fmt(S.gold)}</b>`); $('mTitle').append('  ', gold); gold.style.marginLeft = '8px';
  const fit = el('canvas'); fit.id = 'fit'; const tabs = el('div'); tabs.id = 'tabs'; const grid = el('div'); grid.id = 'grid'; b.append(fit, tabs, grid);
  const rep = { treat: 'mealworm', doll: 'duck', hat: 'crown', glasses: 'shades', aura: 'school' };
  SHOP.forEach(s => { const t = el('button', s.cat === shopCat ? 'on' : ''); t.setAttribute('aria-label', s.cat); t.append(iconCanvas(s.cat, rep[s.cat], 42)); t.onclick = () => { shopCat = s.cat; tryOn = null; Sound.play('tap'); [...tabs.children].forEach(x => x.classList.toggle('on', x === t)); fill(); grid.scrollTop = 0; }; tabs.append(t); });
  function fill() {
    grid.replaceChildren();
    SHOP.find(s => s.cat === shopCat).items.forEach(it => {
      const key = shopCat + ':' + it.id, cat = shopCat, own = cat !== 'treat' && S.owned[key], on = worn(cat, it.id), d = el('div', 'slot' + (on ? ' on' : '')), pv = el('button', 'pv'), buy = el('button', 'buy' + (own ? ' own' : S.gold < it.price ? ' poor' : ''));
      pv.setAttribute('aria-label', it.id); pv.append(iconCanvas(cat, it.id, 84)); pv.onclick = () => { if (cat !== 'treat') tryOn = { cat, id: it.id }; Sound.play('tap'); };
      if (own) buy.textContent = tr(on ? 'unequip' : 'equip'); else buy.innerHTML = `<span class="gold">${coin}${fmt(it.price)}</span>`;
      buy.onclick = () => {
        if (own) { if (toggleWear(cat, it.id)) Sound.play('tap'); }
        else if (S.gold < it.price) { Sound.play('no'); toast(tr('noGold')); return; }
        else { S.gold -= it.price; if (cat === 'treat') S.worms++; else { S.owned[key] = true; if (!(cat === 'doll' && S.dolls.length >= 5)) toggleWear(cat, it.id); } Sound.play('buy'); }
        tryOn = null; const y = grid.scrollTop; fill(); grid.scrollTop = y; hud(); save();
      };
      d.append(pv, buy); grid.append(d);
    });
  }
  fill();
}
function drawFit() { // 상점 상단 착용 미리보기
  const v = $('fit'); if (!v) return; const w = 403, h = 172, k = scale * dpr(); if (v.width !== Math.round(w * k)) { v.width = Math.round(w * k); v.height = Math.round(h * k); }
  const c = v.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); const look = Object.assign({}, { hat: S.hat, glasses: S.glasses, aura: S.aura, dolls: S.dolls }); if (tryOn) { if (tryOn.cat === 'doll') look.dolls = [...S.dolls.filter(x => x !== tryOn.id).slice(0, 4), tryOn.id]; else look[tryOn.cat] = tryOn.id; }
  const x = 226, y = 112; look.dolls.forEach((id, i) => { sprFit(c, id, x - 104 - i * 31, y + 2 + Math.sin(time * 1.6 - i) * 8, 32); });
  drawAura(c, look.aura, x, y, 1, true); c.save(); c.translate(x, y + Math.sin(time * 1.4) * 3); drawTurtle(c, { phase: time * 2.4, power: 0.4, rest: 0, look: 0, hide: 0, mouth: 0, blink: T.blink > 0.5 && !T.asleep ? 1 : 0, happy: 0.3, mood: isFierce() ? 'fierce' : '', stage: stage(), time, hat: look.hat, glasses: look.glasses }); c.restore(); drawAura(c, look.aura, x, y, 1, false);
}

/* ---------- 임시 광고 ---------- */
let ad = null;
function startAd(cb) { ad = { left: AD_SEC, cb }; $('adWait').hidden = false; }
function updateAd(dt) { ad.left -= dt; $('adN').textContent = Math.max(1, Math.ceil(ad.left)); $('adRing').style.strokeDashoffset = 326.7 * (1 - clamp(ad.left / AD_SEC, 0, 1)); if (ad.left <= 0) { const f = ad.cb; ad = null; $('adWait').hidden = true; f(); } }

/* ---------- 버튼 ---------- */
document.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => {
  const a = b.dataset.a; if (a === 'feed') return; if (a === 'close') { Sound.play('tap'); closeModal(); return; }
  if (a === 'clean') { if (S.water > 97) { toast(tr('waterOk')); Sound.play('no'); return; } S.water = 100; Scene.env.flow = 1; T.happyT = 1.5; wake(); for (let i = 0; i < 6; i++) vents.push({ x: 40 + i * 74 + rand(-22, 22), y: rand(652, 680), wait: rand(0, 1.3), left: rand(1.6, 2.8), t: 0 }); Sound.play('flush'); toast(tr('cleaned')); save(); return; }
  if (a === 'worm') { if (S.worms <= 0) return; S.worms--; worms.push({ x: rand(120, 300), y: SURF + 4, v: 24, p: rand(0, 9) }); splash(worms[worms.length - 1].x, 5); wake(); hud(); save(); return; }
  Sound.play('tap'); openModal(a);
}));
$('veil').addEventListener('pointerdown', e => { if (e.target === $('veil')) closeModal(); });
/* 테스트 패널은 관리자 화면의 '테스트 해보기'로 들어왔을 때만 보인다. 나가면 바꿔 둔 낮밤·날씨도 되돌린다 */
function setTest(on) { $('bTest').hidden = !on; $('testBox').hidden = true; if (!on) { forceNight = forceWeather = null; weatherLabel(); } }
$('bTest').onclick = () => { $('testBox').hidden = !$('testBox').hidden; };
let resetArm = 0;
const testAge = () => { S.bonusH = S.age - Math.max(0, Date.now() - S.born) / 3600000; }; // 시험으로 레벨을 바꿔도 함께한 시간은 시작한 날 기준으로 유지한다
$('testBox').addEventListener('click', e => {
  const d = e.target.dataset.d; if (e.target.dataset.bolt) { Scene.strike(Number(e.target.dataset.bolt)); return; } if (!d) return; Sound.play('tap'); if (d === 'exit') { setTest(false); showAdmin(); return; }
  if (d === 'day') { advance(24, false); wake(); T.goal = null; } if (d === 'gold') S.gold += 5000; if (d === 'level') { S.age += LV_HOURS * 100; checkLevel(); testAge(); } if (d === 'down') { S.lv = Math.max(1, S.lv - Number(e.target.dataset.n)); S.age = (S.lv - 1) * LV_HOURS + 0.001; testAge(); toast('Lv.' + S.lv); }
  if (d === 'weather') { const o = ['clear', 'cloudy', 'rain', 'storm', 'snow', null]; forceWeather = o[(o.indexOf(forceWeather) + 1) % o.length]; weatherLabel(); if (forceWeather === 'storm') setTimeout(Scene.strike, 1200); }
  if (d === 'night') { forceNight = !isNight(); T.awake = 0; }
  if (d === 'reset') { if (Date.now() - resetArm < 3000) { noSave = true; localStorage.removeItem(SAVE_KEY); Cloud.forget(); location.reload(); return; } resetArm = Date.now(); e.target.textContent = tr('tReset2'); setTimeout(() => { e.target.textContent = tr('tReset'); }, 3000); }
  hud(); save();
});

/* 천둥 들어보기 */
for (let i = 0; i < Sound.bolts; i++) { const k = el('button'); k.dataset.bolt = i; k.textContent = i + 1; $('boltPick').append(k); }

/* ---------- 시작 ---------- */
function start() { if (playing) return; playing = true; Sound.init(); Sound.setOptions(S.set); $('title').hidden = true; $('home').hidden = false; T.awake = 12; hud(); save(); fetchWeather(); if (isFierce()) toast(tr('fierceMsg', { n: S.name })); }
if (!S.name) { $('nameForm').hidden = false; $('startMsg').hidden = true; }
$('title').addEventListener('click', () => { if (S.name) start(); });
$('nameForm').addEventListener('click', e => e.stopPropagation());
$('nameForm').addEventListener('submit', e => { e.preventDefault(); S.name = $('nameIn').value.trim() || tr('namePh'); $('nameIn').blur(); start(); });

/* ================= 그리기 ================= */
const cv = $('cv'), cx = cv.getContext('2d'); const dpr = () => Math.min(2, window.devicePixelRatio || 1);
function resize() {
  const w = innerWidth, h = innerHeight, framed = w / h > 0.66; document.body.classList.toggle('framed', framed); scale = framed ? Math.min((h - 40) / H, (w - 40) / W) : Math.min(w / W, h / H);
  const st = $('stage').style; st.width = W * scale + 'px'; st.height = H * scale + 'px'; st.left = (w - W * scale) / 2 + 'px'; st.top = (h - H * scale) / 2 + 'px'; $('ui').style.transform = `scale(${scale})`;
  const k = scale * dpr(); cv.width = Math.round(W * k); cv.height = Math.round(H * k); Scene.build(Math.max(1, k));
}
let rsT; addEventListener('resize', () => { if (document.activeElement && document.activeElement.tagName === 'INPUT' && innerWidth < 600) return; clearTimeout(rsT); rsT = setTimeout(resize, 80); });
document.addEventListener('focusout', () => { clearTimeout(rsT); rsT = setTimeout(resize, 300); });

function syncDolls() { dolls = S.dolls.map(id => dolls.find(d => d.id === id) || { id, x: T.x - T.f * 90, y: T.y, f: 1 }); }
const dollSize = () => Math.max(12, 40 * T.z); // 거북이의 약 1/5, 단 알아볼 수 있는 최소 크기 유지
function updateDolls(dt) {
  const ds = dollSize(); let acc = 0, j = 1; dolls.forEach((d, i) => { const want = 74 * T.z + ds * (0.7 + i * 0.95); while (j < trail.length - 1 && acc < want) { acc += Math.hypot(trail[j].x - trail[j - 1].x, trail[j].y - trail[j - 1].y); j++; } const p = trail[Math.min(j, trail.length - 1)], tx = clamp(p.x, 18, W - 18), ty = Math.max(SURF + 13, p.y + 6 * T.z + Math.sin(time * 2.1 - i * 0.9) * (2 + 5 * T.z)), k = 1 - Math.exp(-dt * (3.4 - i * 0.2) * (0.35 + 0.65 * Math.abs(d.f))), nx = lerp(d.x, tx, k), ny = lerp(d.y, ty, k), e = 1 - Math.exp(-dt * 5); if (dt > 0) { d.vx = lerp(d.vx || 0, (nx - d.x) / dt, e); d.vy = lerp(d.vy || 0, (ny - d.y) / dt, e); } if (Math.abs(d.vx) > 4 + 5 * T.z) d.face = Math.sign(d.vx); d.f = turnTo(d.f, d.face || 1, dt * 2); d.x = nx; d.y = ny; }); // 돌아설 때는 잠시 느려지고, 몸을 다 돌린 뒤 다시 따라간다
  // 서로 겹치지 않게 밀어내기
  for (let a = 0; a < dolls.length; a++) for (let b = a + 1; b < dolls.length; b++) { const p = dolls[a], q = dolls[b]; let dx = q.x - p.x, dy = q.y - p.y; if (Math.abs(dx) + Math.abs(dy) < 0.5) { dx = Math.cos(b * 2); dy = Math.sin(b * 2); } const l = Math.hypot(dx, dy); if (l < ds * 0.9) { const m = (ds * 0.9 - l) * Math.min(1, dt * 7) * 0.5 / l; p.x -= dx * m; p.y -= dy * m; q.x += dx * m; q.y += dy * m; } }
  dolls.forEach(d => { d.x = clamp(d.x, 18, W - 18); d.y = Math.max(SURF + 11, d.y); });
}
function drawAura(c, id, x, y, a, back) {
  if (!id) return; c.save();
  if (back) { const col = { leaf: '150,205,150', school: '170,214,236', gold: '236,204,130', plankton: '96,176,255' }[id]; c.translate(x, y); c.scale(1.35, 0.85); const r = 88 + Math.sin(time * 1.5) * 5, g = c.createRadialGradient(0, 0, 18, 0, 0, r); g.addColorStop(0, `rgba(${col},${0.24 * a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); }
  c.restore(); c.save();
  if (id === 'school' || id === 'plankton') { c.translate(x, y); (id === 'school' ? auraSchool : auraPlankton)(c, time, back); }
  if (id === 'leaf') {
    for (let i = 0; i < 12; i++) { const g = time * (0.75 + (i % 3) * 0.12) + i * TAU / 12, z = Math.sin(g); if ((z < 0) !== back) continue; drawLeaf(c, x + Math.cos(g) * (104 + (i % 4) * 7), y - 4 + z * 30 + Math.sin(time * 1.6 + i * 2) * 20, 0.75 + z * 0.2 + (i % 3) * 0.14, g * 0.9 + i, 0.95); }
  }
  c.restore();
}
function drawParts(c) {
  parts.forEach(p => { const a = clamp(p.life / p.max * 1.7, 0, 1); switch (p.k) {
    case 'bubble': { const q = time * (7 - Math.min(4, p.s * 0.4)) + p.r * 3; c.save(); c.translate(p.x, p.y); c.scale(1 + 0.07 * Math.sin(q), 1 - 0.07 * Math.sin(q)); drawBubble(c, 0, 0, p.s * Math.min(1, (p.max - p.life) * 7 + 0.3), a * 0.95, p.v, Math.sin(q * 0.5) * 0.22); c.restore(); break; }
    case 'heart': drawPetal(c, p.x + Math.sin(time * 1.7 + p.r) * 5, p.y, p.s, p.r + p.w * (p.max - p.life) * 0.6, a * 0.92); break;
    case 'spark': drawSpark(c, p.x, p.y, p.s * (0.7 + 0.3 * Math.sin(time * 9 + p.r)), p.col, a); break;
    case 'z': c.save(); c.globalAlpha = a; c.font = `italic ${p.s}px Georgia, serif`; c.fillStyle = p.col; c.globalAlpha = a * 0.7; c.translate(p.x + Math.sin(time * 1.6 + p.r) * 5, p.y); c.rotate(-0.1); c.fillText('z', 0, 0); c.restore(); break;
    default: c.globalAlpha = a * 0.85; ell(c, p.x, p.y, p.s * 0.8, p.s * 0.8); c.fillStyle = p.col || 'rgba(235,252,255,.95)'; c.fill(); c.globalAlpha = 1; } });
}
let backCv = null, backT = -1;
function draw() {
  const k = cv.width / W, c = cx; c.setTransform(k, 0, 0, k, 0, 0); 
  // 무거운 바다 배경은 별도 캔버스에 초당 30번만 그리고, 거북이·먹이는 매 프레임 그린다
  const bk = Math.min(k, 1.3); if (!backCv || backCv.width !== Math.round(W * bk)) { backCv = makeCanvas(Math.round(W * bk), H * bk); backT = -1; }
  if (time - backT >= 0.03 || time < backT) { backT = time; const b = backCv.getContext('2d'); b.setTransform(bk, 0, 0, bk, 0, 0); Scene.drawBack(b, time); }
  c.drawImage(backCv, 0, 0, W, H);
  S.poops.forEach(p => drawPoop(c, p.x, p.a, near1(0.55), time + p.x));
  rip.forEach(r => { if (r.r <= 0) return; const q = r.flat ? 0.25 : 1, f = Math.pow(r.life, 1.6); [[7, 0.06], [3, 0.12], [0.8, 0.34]].forEach(l => { ell(c, r.x, r.y, r.r, r.r * q); c.lineWidth = l[0]; c.strokeStyle = `rgba(214,244,255,${f * l[1]})`; c.stroke(); }); });
  const auraAt = back => { const z = near1(0.2); c.save(); c.translate(T.x, T.y); c.scale(z, z); drawAura(c, S.aura, 0, 0, 1, back); c.restore(); }; auraAt(true);
  dolls.forEach((d, i) => { sprTurn(c, d.id, d.x, d.y, dollSize(), d.f, clamp((d.vy || 0) / (Math.abs(d.vx || 0) + 45), -0.5, 0.5) * 0.7 + Math.sin(time * 1.9 - i) * 0.06); });
  const fz = near1(0.42); pellets.forEach(p => { spr(c, 'pellet', p.x, p.y, p.r * fz * 2.1, p.p + p.y * 0.02); });
  worms.forEach(w => drawWorm(c, w.x, w.y, near1(0.45), time + w.p, 1));
  if (party) party.s.forEach(s => { if (s.mark) { glow(c, s.x, s.y, 40 + Math.sin(time * 4) * 3, '#ffe2a0', 0.55); ell(c, s.x, s.y, 27, 27); c.lineWidth = 0.9; c.strokeStyle = 'rgba(255,236,190,.75)'; c.stroke(); } drawShrimp(c, s.x, s.y, s.s * near1(0.5), s.fv, time + s.p, clamp((s.sy || 0) / 220, -0.35, 0.35)); });
  c.save(); c.translate(T.x, T.y); c.scale((T.flip < 0 ? -1 : 1) * T.z, T.z); c.rotate(T.tilt * T.yaw); T.stage = stage(); T.time = time; T.mood = isFierce() && !party ? 'fierce' : ''; T.hat = S.hat; T.glasses = S.glasses; const br = 1 + Math.sin(time * (T.asleep ? 1.1 : 1.8)) * 0.008; c.scale(1, br); drawTurtle(c, T); c.restore();
  auraAt(false); drawParts(c); Scene.drawFront(c, time, T);
}

/* ================= 메인 루프 ================= */
function update(dt) {
  time += dt; const now = Date.now(), gap = Math.max(0, now - S.lastTs) / 3600000; S.lastTs = now; if (S.name) advance(gap, gap < 0.01); if (playing) { S.together += dt; }
  simT -= dt; if (simT <= 0) { simT = rand(180, 480); simWeather = pick(['clear', 'clear', 'clear', 'cloudy', 'cloudy', 'rain', 'rain', 'storm']); } if (playing) { apiT -= dt; if (apiT <= 0 && apiWeather) fetchWeather(); }
  const et = envTarget(); Scene.update(dt, et); Sound.scene(party ? 'party' : et.rain ? 'rain' : et.night ? 'night' : 'day', et.rain);
  if (ad) { updateAd(dt); return; }
  updateVents(dt); updateFeeding(dt); if (party && !modal) updateParty(dt); updateTurtle(dt); updateDolls(dt);
  pellets.forEach(p => { p.age += dt; if (p.y < p.floor) { p.y += p.v * dt; p.x += Math.sin(time * 1.6 + p.p) * 7 * dt; } }); pellets = pellets.filter(p => p.age < 75);
  worms.forEach(w => { if (w.y < 655) { w.y += w.v * dt; w.x += Math.sin(time * 2 + w.p) * 13 * dt; } }); S.poops.forEach(p => { if (p.a < p.y) p.a = Math.min(p.y, p.a + 62 * dt); });
  rip.forEach(r => { r.r += dt * 48; r.life -= dt * 1.05; }); rip = rip.filter(r => r.life > 0);
  parts.forEach(p => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'drop') p.vy += 330 * dt; if (p.k === 'bubble') { const e = Math.exp(-dt * 3.2), up = -(26 + Math.sqrt(p.s) * 27); p.vx *= e; p.vy = up + (p.vy - up) * e; p.x += Math.sin(time * 5 + p.r * 2) * (5 + p.s * 2.4) * dt; if (p.y < SURF + 3) { p.life = 0; if (p.s > 2 && rip.length < 24) rip.push({ x: p.x, y: SURF + 3, r: 1.5, life: 0.35, flat: true }); } } }); parts = parts.filter(p => p.life > 0);
}
let last = performance.now(), hudT = 0, saveT = 0;
function frame(t) {
  const dt = clamp((t - last) / 1000, 0, 0.1); last = t; update(dt); draw(); if (modal === 'shop') drawFit();
  hudT -= dt; if (hudT <= 0) { hudT = 0.2; if (playing) hud(); } saveT -= dt; if (saveT <= 0) { saveT = 5; if (S.name) save(); } requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (S.name) save(); Sound.suspend(); feeding = null; fb.classList.remove('hold'); } else { Sound.resume(); last = performance.now(); } });
addEventListener('pagehide', () => { if (S.name) save(); });

syncDolls(); resize(); applyLang();
ART_READY.then(() => { drawIcon($('bWorm').querySelector('canvas').getContext('2d'), 'treat', 'mealworm', 96); last = performance.now(); requestAnimationFrame(frame); });
