'use strict';
/* Web Audio API 합성. 배경음악은 깊은 바닷속 대성당 : 파이프오르간 + 합창 + 종 + 8초 잔향 */
const Sound = (() => {
  let ac = null, sfxBus, bgmBus, hall, dry, sea, noiseBuf, rainGain, vib, pool;
  let opt = { bgm: true, sfx: true, bgmVol: 0.6, sfxVol: 0.8 };
  let want = 'day', cur = null, rainy = 0, whaleAt = 14;

  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freq(n) { const m = /^([A-G])(#|b)?(\d)$/.exec(n); return 440 * Math.pow(2, (SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12 - 69) / 12); }
  const seq = s => s.replace(/\|/g, ' ').trim().split(/\s+/);

  /* 악보 (자작) : bar = 한 화음의 길이(초), 선율은 한 마디 4칸. 화음의 첫 음은 오르간 페달 */
  const SONGS = {
    day: { bar: 7.2, lead: 'ooh', organ: 0.8, choir: 0.9, chords: ['D2 A3 D4 F#4 A4', 'B1 B3 D4 F#4 B4', 'G2 G3 D4 G4 B4', 'A1 A3 D4 E4 A4', 'E2 G3 B3 E4 G4', 'G2 B3 D4 G4 B4', 'D2 A3 D4 F#4 D5', 'A1 A3 C#4 E4 A4'],
      mel: '. . A4 . | F#5 . E5 D5 | B4 . . D5 | E5 . . . | . B4 E5 . | D5 . B4 G4 | A4 . . . | . . . .' },
    night: { bar: 8.6, lead: 'bell', organ: 0.55, choir: 0.7, chords: ['B1 F#3 B3 D4 F#4', 'G1 G3 B3 D4 G4', 'D2 F#3 A3 D4 F#4', 'A1 E3 A3 C#4 E4', 'E2 G3 B3 E4 G4', 'B1 F#3 B3 D4 B4', 'G1 G3 B3 E4 G4', 'F#2 F#3 A#3 C#4 F#4'],
      mel: '. F#5 . . | . . D5 . | A5 . . . | . E5 . . | . . G5 . | F#5 . . . | . B4 . E5 | C#5 . . .' },
    rain: { bar: 8, lead: 'ooh', organ: 0.7, choir: 0.8, chords: ['E2 G3 B3 E4 G4', 'C2 G3 C4 E4 G4', 'G1 G3 B3 D4 G4', 'D2 F#3 A3 D4 F#4', 'A1 A3 C4 E4 A4', 'C2 G3 C4 E4 G4', 'E2 G3 B3 E4 B4', 'B1 F#3 B3 D#4 F#4'],
      mel: '. . B4 . | G4 . . . | . D5 . B4 | A4 . . . | . . C5 E5 | D5 . C5 . | B4 . . . | . . . .' },
    party: { bar: 2.6, lead: 'bell', organ: 0.7, choir: 0.75, harp: true, chords: ['D2 A3 D4 F#4 A4', 'G2 B3 D4 G4 B4', 'A1 A3 C#4 E4 A4', 'B1 B3 D4 F#4 B4', 'G2 B3 D4 G4 B4', 'D2 A3 D4 F#4 A4', 'E2 G3 B3 E4 G4', 'A1 A3 C#4 E4 A4'],
      mel: 'F#5 . A5 D6 | B5 . G5 . | E5 . A5 C#6 | D6 . B5 . | G5 B5 D6 . | A5 . F#5 . | G5 . E5 B5 | A5 . . .' }
  };
  Object.values(SONGS).forEach(s => { s.mel = seq(s.mel); s.chords = s.chords.map(seq); });

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.connect(comp); bgmBus = ac.createGain(); bgmBus.connect(comp);
    const sr = ac.sampleRate; noiseBuf = ac.createBuffer(1, sr * 2, sr); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // 대성당 잔향 : 8초, 시간이 지날수록 고음이 먼저 사라진다
    const len = sr * 8, ir = ac.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / sr, k = 0.05 + 0.55 * Math.exp(-t * 1.1); lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = lp * Math.exp(-t * 0.82) * Math.min(1, t / 0.045) * (0.6 + 0.9 * (1 - k)); } }
    hall = ac.createConvolver(); hall.buffer = ir; const wet = ac.createGain(); wet.gain.value = 1.15; hall.connect(wet);
    sea = ac.createBiquadFilter(); sea.type = 'lowpass'; sea.frequency.value = 2600; sea.Q.value = 0.3; wet.connect(sea); dry = ac.createGain(); dry.gain.value = 0.32; dry.connect(sea); sea.connect(bgmBus); // 물속처럼 먹먹하게
    // 효과음용 짧은 잔향
    const l2 = Math.floor(sr * 2.6), i2 = ac.createBuffer(2, l2, sr); for (let ch = 0; ch < 2; ch++) { const d = i2.getChannelData(ch); for (let i = 0; i < l2; i++) { const t = i / sr; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 2.6) * Math.min(1, t / 0.012); } }
    pool = ac.createConvolver(); pool.buffer = i2; const pg = ac.createGain(); pg.gain.value = 0.5; pool.connect(pg); pg.connect(sfxBus);
    vib = ac.createOscillator(); vib.frequency.value = 4.6; vib.start();
    // 깊은 바다의 웅웅거림 (천천히 밀려왔다 물러남)
    const ns = ac.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true; const nf = ac.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 210; const ng = ac.createGain(); ng.gain.value = 0.14; const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.07; lfo.connect(lg); lg.connect(ng.gain); lfo.start(); ns.connect(nf); nf.connect(ng); ng.connect(bgmBus); ns.start();
    const rs = ac.createBufferSource(); rs.buffer = noiseBuf; rs.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2000; bp.Q.value = 0.4; rainGain = ac.createGain(); rainGain.gain.value = 0; rs.connect(bp); bp.connect(rainGain); rainGain.connect(bgmBus); rs.start();
    setOptions({}); setInterval(tick, 90); BOLTS.forEach((b, i) => setTimeout(() => thunderBuf(i), 1500 + i * 700)); // 천둥은 미리 만들어 둔다
  }
  function setOptions(o) { opt = Object.assign({}, opt, o); if (!ac) return; const t = ac.currentTime; sfxBus.gain.setTargetAtTime(opt.sfx ? opt.sfxVol : 0, t, 0.03); bgmBus.gain.setTargetAtTime(opt.bgm ? opt.bgmVol * 0.95 : 0, t, 0.08); }

  function tone(f, t, dur, vol, type, dest, f2) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(dest || sfxBus); o.start(t); o.stop(t + dur + 0.03);
  }
  function hiss(t, dur, vol, type, f, f2, dest, q) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; const b = ac.createBiquadFilter(); b.type = type; b.Q.value = q || 1; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b); b.connect(g); g.connect(dest || sfxBus); s.start(t, Math.random()); s.stop(t + dur + 0.03);
  }
  /* 서서히 차올랐다가 사라지는 음량 곡선 */
  function swell(t, dur, vol, att, rel, dest) { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setValueAtTime(vol, t + Math.max(att, dur - 0.2)); g.gain.linearRampToValueAtTime(0, t + dur + rel); g.connect(dest); return g; }
  function osc(type, f, det, t, end, dest, vibAmt) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; if (vibAmt) { const v = ac.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vibAmt, t + 1.4); vib.connect(v); v.connect(o.detune); o.onended = () => v.disconnect(); } o.connect(dest); o.start(t); o.stop(end); }
  function organ(f, t, dur, v, d) { const g = swell(t, dur, 0.05 * v, Math.min(0.9, dur * 0.3), 1.6, d); [[1, 1], [2, 0.55], [3, 0.2], [4, 0.24], [6, 0.07]].forEach(p => { const q = ac.createGain(); q.gain.value = p[1]; q.connect(g); osc('sine', f * p[0], rand(-3, 3), t, t + dur + 1.7, q); }); }
  function choir(f, t, dur, v, d, vowel) { // 톱니파 여러 명을 모음 공명(포먼트)으로 걸러 사람 목소리처럼
    const g = swell(t, dur, 0.17 * v, Math.min(2.2, dur * 0.4), 2.4, d), mixr = ac.createGain(); mixr.gain.value = 0.33;
    (vowel === 'ooh' ? [[330, 4, 1], [760, 6, 0.45], [2300, 9, 0.05]] : [[620, 4, 1], [1080, 6, 0.55], [2500, 8, 0.11]]).forEach(p => { const b = ac.createBiquadFilter(), q = ac.createGain(); b.type = 'bandpass'; b.frequency.value = Math.max(p[0], f * (p[0] < 700 ? 1 : 0)); b.Q.value = p[1]; q.gain.value = p[2]; mixr.connect(b); b.connect(q); q.connect(g); });
    [-9, 1, 8].forEach(c => osc('sawtooth', f, c + rand(-2, 2), t + rand(0, 0.06), t + dur + 2.5, mixr, 9));
  }
  function bell(f, t, v, d) { [[1, 1, 5], [2.01, 0.5, 3.4], [2.99, 0.28, 2.2], [4.2, 0.15, 1.3], [5.4, 0.08, 0.7]].forEach(p => tone(f * p[0], t, p[2], 0.075 * v * p[1], 'sine', d)); }
  function harp(f, t, v, d) { tone(f, t, 1.5, 0.085 * v, 'triangle', d); tone(f * 2, t, 0.7, 0.03 * v, 'sine', d); }
  function whale(t) { const g = swell(t, 2.6, 0.05, 0.9, 1.6, hall), o = ac.createOscillator(), b = rand(150, 230); o.type = 'sine'; o.frequency.setValueAtTime(b, t); o.frequency.exponentialRampToValueAtTime(b * 1.7, t + 1.3); o.frequency.exponentialRampToValueAtTime(b * 1.15, t + 4); o.connect(g); o.start(t); o.stop(t + 4.4); }

  function startSong(id) { const g = ac.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(1, ac.currentTime, 0.7); g.connect(hall); g.connect(dry); cur = { id, g, step: 0, next: ac.currentTime + 0.2 }; }
  function tick() {
    if (!ac || ac.state !== 'running') return; const now = ac.currentTime;
    if (!cur || cur.id !== want) { if (cur) { const old = cur.g; old.gain.cancelScheduledValues(now); old.gain.setTargetAtTime(0, now, 0.9); setTimeout(() => old.disconnect(), 6000); } startSong(want); }
    rainGain.gain.setTargetAtTime(rainy * 0.075, now, 0.8); if (cur.next < now - 0.5) cur.next = now + 0.05;
    const s = SONGS[cur.id], st = s.bar / 4; while (cur.next < now + 0.35) { playStep(s, cur.step, cur.next, cur.g); cur.step = (cur.step + 1) % s.mel.length; cur.next += st; }
    if (now > whaleAt) { whaleAt = now + rand(26, 55); if (want !== 'party') whale(now + 0.1); }
  }
  function playStep(s, i, t, d) {
    const k = i % 4, ch = s.chords[Math.floor(i / 4) % s.chords.length], st = s.bar / 4, m = s.mel[i];
    if (k === 0) { organ(freq(ch[0]), t, s.bar, 1.9 * s.organ, d); ch.slice(1).forEach((n, j) => { const f = freq(n); organ(f, t + j * 0.05, s.bar, 0.5 * s.organ, d); choir(f, t + j * 0.12, s.bar, (j === 3 ? 0.5 : 0.62) * s.choir, d); }); if (!s.harp && i % 16 === 0) bell(freq(ch[1]) / 2, t, 0.9, d); }
    if (s.harp) for (let a = 0; a < 2; a++) harp(freq(ch[[1, 2, 3, 4, 3, 2, 4, 3][k * 2 + a]]) * 2, t + a * st / 2, 1, d);
    if (m !== '.') { let n = 1; while (s.mel[(i + n) % s.mel.length] === '.' && n < 4) n++; if (s.lead === 'ooh') choir(freq(m), t, st * n, 1.15, d, 'ooh'); else bell(freq(m), t, s.harp ? 1 : 1.25, d); }
  }

  /* ---------- 효과음 ---------- */
  /* 물방울 : 물속에 갇힌 공기방울이 울리는 소리. 음이 살짝 올라가며 아주 짧게 사라진다 */
  function blip(f, f2, dec, t, v, wet, tick) {
    const o = ac.createOscillator(), g = ac.createGain(), s = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dec * 2.2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.0025); g.gain.setTargetAtTime(0, t + 0.004, dec); s.gain.value = wet === undefined ? 0.5 : wet; o.connect(g); g.connect(sfxBus); g.connect(s); s.connect(pool); o.start(t); o.stop(t + dec * 9 + 0.02);
    if (tick) hiss(t - 0.004 > ac.currentTime ? t - 0.004 : t, 0.012, v * tick, 'bandpass', 5200, 3000, null, 0.8);
  }
  const plink = (f, t, v) => blip(f * 0.62, f * 0.86, 0.045, t, v, 0.5, 0.15), R = (a, b) => a + Math.random() * (b - a);
  const DROPS = [
    (t, v) => { const k = R(0.96, 1.05); blip(1040 * k, 1480 * k, 0.034, t, 0.2 * v, 0.55, 0.35); },                                                    // 1 맑은 한 방울
    (t, v) => { const k = R(0.94, 1.06); blip(430 * k, 650 * k, 0.055, t, 0.3 * v, 0.35, 0.12); },                                                      // 2 둥글고 낮은 방울
    (t, v) => { const k = R(0.96, 1.05); [[0, 1], [0.31, 0.3], [0.6, 0.1]].forEach(e => blip(860 * k, 1230 * k, 0.04, t + e[0], 0.19 * v * e[1], 1.9, 0.25 * e[1])); }, // 3 동굴에 울리는 방울
    (t, v) => { [620, 760, 930, 1120, 1010, 1260].forEach((f, i) => blip(f * R(0.97, 1.03), f * 1.3, 0.022, t + i * 0.062 + R(0, 0.012), 0.15 * v * (1 - i * 0.12), 0.45, 0.12)); }, // 4 또르르
    (t, v) => { blip(235, 360, 0.085, t, 0.36 * v, 0.3, 0); [0.11, 0.19, 0.25].forEach((d, i) => blip(420 + i * 90, 600 + i * 110, 0.035, t + d, 0.08 * v, 0.4, 0)); }, // 5 깊은 물속
    (t, v) => { const k = R(0.92, 1.1); blip(2050 * k, 2500 * k, 0.014, t, 0.13 * v, 0.35, 0.9); },                                                     // 6 빗방울 한 알
    (t, v) => { const k = R(0.95, 1.05); blip(720 * k, 1060 * k, 0.036, t, 0.21 * v, 0.5, 0.25); blip(980 * k, 1400 * k, 0.026, t + 0.15, 0.13 * v, 0.55, 0.2); blip(1180 * k, 1620 * k, 0.02, t + 0.215, 0.07 * v, 0.6, 0.15); }, // 7 똑, 또독
    (t, v) => { for (let i = 0; i < 11; i++) { const f = R(380, 1050); blip(f, f * R(1.15, 1.4), R(0.018, 0.04), t + i * 0.055 + R(0, 0.035), v * R(0.04, 0.11), 0.35, 0); } }, // 8 잔잔한 보글보글
    (t, v) => { const k = R(0.97, 1.04); blip(1320 * k, 1720 * k, 0.045, t, 0.15 * v, 0.9, 0.3); tone(2960 * k, t, 0.55, 0.014 * v, 'sine', pool); tone(4710 * k, t, 0.3, 0.007 * v, 'sine', pool); }, // 9 유리잔 속 물방울
    (t, v) => { lap(t, 0.5, 0.05 * v); blip(510, 700, 0.045, t + 0.09, 0.13 * v, 0.5, 0); blip(690, 930, 0.035, t + 0.21, 0.07 * v, 0.5, 0); }           // 10 손끝으로 물을 쓰다듬기
  ];
  const CALM = [1174.7, 1318.5, 1480, 1760, 1975.5];
  let dropIdx = 0;
  /* 천둥 : 번개 줄기를 수천 토막으로 나누고, 각 토막의 충격파가 거리만큼 늦게 도착하는 것을 더한다.
     가까우면 찢어지고 갈라지는 소리, 멀면 길게 구르는 소리가 된다 */
  const BOLTS = [
    { dist: 90, top: 1500, side: 900, sec: 4.2, drive: 5, vol: 0.75, strokes: [0, 0.07] },                     // 바로 앞에서 쩍 갈라짐
    { dist: 260, top: 1300, side: 1600, sec: 4.8, drive: 5, vol: 0.72, strokes: [0, 0.05, 0.12, 0.2, 0.31], tear: 0.5 }, // 찢어지며 파지직
    { dist: 900, top: 2000, side: 2600, sec: 6, drive: 4, vol: 0.7, strokes: [0, 0.09, 0.16] },                // 갈라진 뒤 굴러감
    { dist: 2300, top: 1500, side: 5200, sec: 8, drive: 3.4, vol: 0.6, strokes: [0, 0.13], far: true },        // 구름 속에서 길게 우르르
    { dist: 420, top: 1600, side: 1900, sec: 5.6, drive: 4.6, vol: 0.72, strokes: [0, 0.06, 0.72, 0.8], tear: 0.22 } // 두 번 연달아
  ];
  const boltBuf = [];
  function thunderData(p, sr) {
    const n = Math.floor(sr * p.sec), L = new Float32Array(n), Q = new Float32Array(n), put = (at, amp, sg, pan) => { const s = sg * sr, w = Math.ceil(s * 4), c = at * sr; if (c + w >= n || c - w < 0) return; const gl = amp * Math.sqrt(1 - pan), gr = amp * Math.sqrt(pan), i0 = Math.floor(c - w); for (let i = i0; i <= c + w; i++) { const x = (i - c) / s, y = -x * Math.exp(-x * x / 2); L[i] += y * gl; Q[i] += y * gr; } };
    const pos = { x: p.dist, y: R(-60, 60), z: 0 }, dir = { x: 0, y: 0, z: 1 }, segs = []; let up = true;
    for (let i = 0; i < 1500; i++) { const st = R(3, 9); if (up && pos.z > p.top) up = false; const g = up ? [0, 0, 1] : [p.far ? 0.5 : 0.25, 1, 0], k = 0.24; dir.x += (g[0] - dir.x) * k + R(-0.75, 0.75); dir.y += (g[1] - dir.y) * k + R(-0.75, 0.75); dir.z += (g[2] - dir.z) * k + R(-0.75, 0.75); const l = Math.hypot(dir.x, dir.y, dir.z) || 1; dir.x /= l; dir.y /= l; dir.z /= l; pos.x += dir.x * st; pos.y += dir.y * st * p.side / 1500; pos.z += dir.z * st; const r = Math.hypot(pos.x, pos.y, pos.z); segs.push([r, Math.abs(1 - Math.abs((dir.x * pos.x + dir.y * pos.y + dir.z * pos.z) / r)) + 0.08, 0.5 + 0.38 * clamp(pos.y / 900, -1, 1)]); }
    const r0 = segs.reduce((m, s) => Math.min(m, s[0]), 1e9);
    p.strokes.forEach((d, k) => segs.forEach(s => { const r = s[0] * (1 + R(-0.002, 0.002)); put(0.03 + d + (r - r0) / 340, s[1] * Math.pow(r0 / r, 0.75) * R(0.3, 1) * (k ? R(0.3, 0.8) : 1), (0.00005 + r * 2.6e-7) * R(0.7, 2.6), s[2]); }));
    if (p.tear) for (let i = 0; i < 900; i++) { const q = Math.pow(Math.random(), 1.4) * p.tear; put(0.03 + q, R(0.2, 1.1) * (1 - q / p.tear * 0.6), R(0.00003, 0.00014), R(0.3, 0.7)); } // 파지직
    let pk = 0; [L, Q].forEach(b => { let lp = 0; const a = 1 - Math.exp(-2 * Math.PI * 55 / sr); for (let i = 0; i < n; i++) { lp += (b[i] - lp) * a; b[i] -= lp; pk = Math.max(pk, Math.abs(b[i])); } });
    [L, Q].forEach(b => { for (let i = 0; i < n; i++) { const e = i / n; b[i] = Math.tanh(b[i] / pk * p.drive) * p.vol * (1 - e) * (1 - e * e); } }); return [L, Q];
  }
  function thunderBuf(i) { if (!boltBuf[i]) { const d = thunderData(BOLTS[i], ac.sampleRate), b = ac.createBuffer(2, d[0].length, ac.sampleRate); b.getChannelData(0).set(d[0]); b.getChannelData(1).set(d[1]); boltBuf[i] = b; } return boltBuf[i]; }
  function lap(t, dur, v) { const s = ac.createBufferSource(); s.buffer = noiseBuf; const b = ac.createBiquadFilter(), g = ac.createGain(); b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(900, t); b.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.4); b.frequency.exponentialRampToValueAtTime(700, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.35); g.gain.linearRampToValueAtTime(0, t + dur); s.connect(b); b.connect(g); g.connect(sfxBus); g.connect(pool); s.start(t, Math.random()); s.stop(t + dur + 0.05); }
  const SFX = {
    bubble(t) { DROPS[dropIdx](t, [2.3, 1.5, 2.4, 1.3, 1.1, 3.2, 1.2, 1.2, 2.2, 1.3][dropIdx]); },
    drop(t) { blip(R(620, 980), R(1050, 1300), 0.016, t, 0.06, 0.3, 0.2); },
    eat(t) { hiss(t, 0.06, 0.25, 'bandpass', 1500); hiss(t + 0.09, 0.07, 0.22, 'bandpass', 1100); tone(260, t, 0.07, 0.1, 'triangle', null, 170); },
    shrimp(t) { hiss(t, 0.07, 0.3, 'bandpass', 2600); hiss(t + 0.08, 0.07, 0.25, 'bandpass', 1900); tone(660, t + 0.1, 0.12, 0.16, 'sine'); tone(990, t + 0.18, 0.18, 0.16, 'sine'); },
    worm(t) { ['C5', 'E5', 'G5', 'C6', 'E6'].forEach((n, i) => tone(freq(n), t + i * 0.065, 0.2, 0.18, 'triangle')); hiss(t, 0.08, 0.2, 'bandpass', 1200); },
    poop(t) { tone(150, t, 0.28, 0.16, 'sine', null, 96); plink(620, t + 0.12, 0.05); },
    clean(t) { lap(t, 0.9, 0.07); [1174.7, 1480, 1760].forEach((f, i) => plink(f, t + 0.12 + i * 0.1, 0.08)); },
    flush(t) { lap(t, 2, 0.16); lap(t + 0.5, 1.8, 0.1); for (let i = 0; i < 8; i++) plink(CALM[i % 5] * 0.75, t + 0.2 + i * 0.17, 0.05); },
    thunder(t, i) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = thunderBuf(i || 0); s.playbackRate.value = R(0.94, 1.06); s.connect(g); g.connect(sfxBus); const w = ac.createGain(); w.gain.value = 0.16; s.connect(w); w.connect(pool); s.start(t); },
    level(t) { ['D4', 'A4', 'D5', 'F#5', 'A5'].forEach((n, i) => { tone(freq(n), t + i * 0.13, 1.6, 0.1, 'sine', pool); tone(freq(n), t + i * 0.13, 0.9, 0.07, 'sine'); tone(freq(n) * 3, t + i * 0.13, 0.5, 0.012, 'sine', pool); }); },
    buy(t) { [1760, 2637].forEach((f, i) => { tone(f, t + i * 0.09, 0.9, 0.07, 'sine', pool); tone(f, t + i * 0.09, 0.35, 0.05, 'sine'); }); },
    tap(t) { blip(520, 700, 0.02, t, 0.13, 0.2, 0.1); },
    no(t) { tone(240, t, 0.12, 0.16, 'triangle'); tone(190, t + 0.11, 0.18, 0.16, 'triangle'); },
    hide(t) { tone(420, t, 0.16, 0.2, 'triangle', null, 130); },
    happy(t) { [880, 1174.7, 1480].forEach((f, i) => { tone(f, t + i * 0.1, 0.9, 0.05, 'sine', pool); tone(f, t + i * 0.1, 0.4, 0.05, 'sine'); }); }
  };
  function lowpass(f) { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.connect(sfxBus); return b; }

  return {
    init, setOptions,
    play(name, arg) { if (ac && ac.state === 'running' && opt.sfx && SFX[name]) SFX[name](ac.currentTime + 0.006, arg); },
    setDrop(i) { dropIdx = clamp(Math.floor(i) || 0, 0, DROPS.length - 1); }, drops: DROPS.length, bolts: BOLTS.length, thunderData: (i, sr) => thunderData(BOLTS[i], sr),
    scene(id, rain) { want = id; rainy = rain; },
    suspend() { if (ac) ac.suspend(); }, resume() { if (ac) ac.resume(); },
    info() { return { state: ac && ac.state, song: cur && cur.id }; }
  };
})();
