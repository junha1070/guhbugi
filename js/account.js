'use strict';
/* 회원가입·로그인·기록 저장. 로그인하지 않아도 게임은 이 기기에 저장되며 그대로 할 수 있다. */
const Cloud = (() => {
  const KEY = 'guhbugi-session', on = !!(CLOUD.url && CLOUD.key); let sess = null, me = null, busy = false, lastOk = 0;
  try { sess = JSON.parse(localStorage.getItem(KEY)); } catch (e) { sess = null; }
  const keep = s => { sess = s; try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch (e) { /* 저장 불가 환경 */ } };
  const fail = code => Object.assign(new Error(code), { code });
  async function call(path, body, o) {
    o = o || {}; if (!on) throw fail('cloudOff'); const h = { apikey: CLOUD.key, 'Content-Type': 'application/json' }; if (o.auth) h.Authorization = 'Bearer ' + await token(); else if (o.bearer) h.Authorization = 'Bearer ' + o.bearer;
    let r; try { r = await fetch(CLOUD.url + path, { method: o.method || 'POST', headers: h, body: JSON.stringify(body || {}), keepalive: !!o.keepalive }); } catch (e) { throw fail('eNet'); }
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; } if (!r.ok) throw Object.assign(fail('eNet'), { status: r.status, info: (j && (j.error_code || j.code || j.error) || '') + ' ' + (j && (j.msg || j.message || j.error_description) || '') }); return j;
  }
  const open = j => keep({ a: j.access_token, r: j.refresh_token, x: Date.now() + (j.expires_in || 3600) * 1000 });
  let refreshing = null;
  async function token() {
    if (!sess) throw fail('eLogin'); if (Date.now() < sess.x - 60000) return sess.a;
    refreshing = refreshing || call('/auth/v1/token?grant_type=refresh_token', { refresh_token: sess.r }).then(open).catch(e => { if (e.status >= 400 && e.status < 500 && e.status !== 429) { keep(null); me = null; throw fail('eLogin'); } throw e; }).finally(() => { refreshing = null; });
    await refreshing; return sess.a;
  }
  const rpc = (n, body, o) => call('/rest/v1/rpc/' + n, body, Object.assign({ auth: true }, o));
  return {
    on, rpc, get logged() { return !!sess; }, get me() { return me; }, get lastOk() { return lastOk; },
    async signUp(user, email, pw) {
      if (!await rpc('username_free', { p_username: user }, { auth: false })) throw fail('eTaken');
      let j; try { j = await call('/auth/v1/signup', { email, password: pw, data: { username: user } }); } catch (e) { const m = (e.info || '').toLowerCase(); if (/already|exists/.test(m)) throw fail('eMailUsed'); if (/weak|password/.test(m)) throw fail('ePwShort'); if (/email/.test(m) && e.status < 500 && e.status !== 429) throw fail('eMail'); if (e.status === 429) throw fail('eMany'); throw e; }
      if (!j.access_token) throw fail('confirmMail'); open(j);
    },
    async signIn(id, pw) {
      let email = id; if (!id.includes('@')) { email = await rpc('login_email', { p_username: id, p_password: pw }, { auth: false }); if (email === 'locked') throw fail('eMany'); if (!email) throw fail('eWrong'); }
      try { open(await call('/auth/v1/token?grant_type=password', { email, password: pw })); } catch (e) { if (e.status === 429) throw fail('eMany'); if (e.status >= 400 && e.status < 500) throw fail('eWrong'); throw e; }
    },
    async forgot(email) { try { await call('/auth/v1/recover?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { email }); } catch (e) { if (e.status === 429) throw fail('eMany'); throw e; } },
    async newPassword(j, pw) { await call('/auth/v1/user', { password: pw }, { method: 'PUT', bearer: j.access_token }); open(j); },
    async load() { me = await rpc('my_account'); if (!me) throw fail('eNet'); lastOk = me.rev ? Date.now() : 0; return me; },
    async push(leaving) { // 성공하면 true, 다른 기기의 기록을 받아왔으면 'pulled'
      if (!sess || !me || busy || noSave || !S.name || S.acct !== me.username) return false; busy = true;
      try { const r = await rpc('save_game', { p_data: S, p_rev: S.rev || 0 }, { keepalive: leaving }); if (!r.ok) { if (r.data) adopt(r.data, r.rev); else S.rev = r.rev; return 'pulled'; } S.rev = r.rev; lastOk = Date.now(); save(); takeGifts(r.gifts); return true; } finally { busy = false; }
    },
    forget() { keep(null); me = null; }
  };
})();

/* ---------- 기록 연결 ---------- */
function adopt(data, rev) { const set = S.set; S = hydrate(data); S.set = Object.assign({}, S.set, set); S.acct = Cloud.me ? Cloud.me.username : S.acct; S.rev = rev; party = null; $('partyBar').hidden = true; pellets = []; worms = []; syncDolls(); closeModal(); applyLang(); save(); titleState(); }
function takeGifts(list) {
  if (!playing || !list) return; const sum = { gold: 0, worms: 0, levels: 0 }; let n = 0;
  list.forEach(g => { if (g.id <= (S.giftSeq || 0)) return; S.giftSeq = g.id; n++; S.gold += g.gold; S.worms += g.worms; const up = Math.min(g.levels, MAX_LV - S.lv); if (up > 0) { S.age += up * LV_HOURS; S.bonusH = (S.bonusH || 0) + up * LV_HOURS; } sum.gold += g.gold; sum.worms += g.worms; sum.levels += up; });
  if (!n) return; checkLevel(); save(); hud(); Sound.play('level'); toast(tr('giftGot') + ' ' + [sum.gold && tr('gotGold', { v: fmt(sum.gold) }), sum.worms && `${tr('worm')} +${sum.worms}`, sum.levels && `Lv. +${sum.levels}`].filter(Boolean).join(', ')); T.happyT = 3; hearts(8); setTimeout(() => Cloud.push().catch(() => {}), 300);
}
/* 로그인 직후 : 이 기기의 기록과 계정의 기록 중 무엇을 쓸지 정한다 */
async function linkAccount(quiet) {
  const me = await Cloud.load(), mine = S.name && S.acct === me.username;
  const useLocal = async () => { const seq = me.data ? me.data.giftSeq : 0; S.acct = me.username; S.rev = me.rev; S.giftSeq = Math.max(S.giftSeq || 0, seq || 0); save(); await Cloud.push(); };
  if (!me.data) { if (S.name && S.acct && !mine) { const set = S.set; S = freshState(); S.set = set; syncDolls(); applyLang(); } S.acct = me.username; S.rev = me.rev; save(); if (S.name) await Cloud.push(); }
  else if (mine && S.rev === me.rev) await Cloud.push();
  else if (mine || !S.name || S.acct) adopt(me.data, me.rev);
  else { closeModal(); modalArg = { me, useLocal }; openModal('choose'); return; }
  titleState(); afterLogin(quiet);
}
function afterLogin(quiet) { if (Cloud.me && Cloud.me.admin) { closeModal(); showGate(); } else if (!quiet) { closeModal(); openModal('account'); } }
function titleState() { if (playing && !S.name) { playing = false; $('home').hidden = true; $('title').hidden = false; } $('nameForm').hidden = !!S.name; $('startMsg').hidden = !S.name; $('toLogin').hidden = Cloud.logged; }

/* ---------- 화면 ---------- */
let modalArg = null, accTab = 'login';
const txt = (tag, cls, s) => { const e = el(tag, cls); e.textContent = s; return e; };
function form(b, fields, label, go) { // 입력칸 목록과 제출 버튼, 오류 표시
  const f = el('form', 'acc'), ins = {}; fields.forEach(d => { const l = el('label'), i = el('input'); i.type = d.type || 'text'; i.maxLength = d.max || 72; i.autocomplete = d.auto; i.autocapitalize = 'none'; i.spellcheck = false; i.required = true; l.append(txt('span', '', tr(d.label)), i); if (d.note) l.append(txt('small', '', tr(d.note))); f.append(l); ins[d.key] = i; });
  const er = el('p', 'err'); er.setAttribute('role', 'alert'); const k = txt('button', 'btn', tr(label)); k.type = 'submit'; f.append(er, k); f.noValidate = true;
  f.onsubmit = async e => { e.preventDefault(); if (k.disabled) return; er.textContent = ''; er.classList.remove('good'); k.disabled = true; try { const v = {}; Object.keys(ins).forEach(n => { v[n] = ins[n].type === 'password' ? ins[n].value : ins[n].value.trim(); }); const msg = await go(v); if (msg && f.isConnected) { er.textContent = tr(msg); er.classList.add('good'); } } catch (x) { er.textContent = tr(x.code || 'eNet'); if (x.code === 'confirmMail') er.classList.add('good'); if (!x.code) console.error(x); } finally { k.disabled = false; } };
  b.append(f); return f;
}
const need = (ok, code) => { if (!ok) throw Object.assign(new Error(code), { code }); };
const NEWPW = [{ key: 'pw', label: 'pw', type: 'password', auto: 'new-password', note: 'pwRule' }, { key: 'pw2', label: 'pw2', type: 'password', auto: 'new-password' }];
const checkPw = v => { need(v.pw.length >= 8, 'ePwShort'); need(v.pw === v.pw2, 'ePwDiff'); };
const PAGES = {
  account: { title: 'record', draw(b) {
    if (!Cloud.on) { b.append(txt('p', '', tr('cloudOff'))); return; }
    if (Cloud.logged && Cloud.me && S.name && S.acct !== Cloud.me.username) { b.append(txt('p', '', tr('chooseT'))); const k = txt('button', 'btn', tr('ok')); k.onclick = () => linkAccount().catch(() => { k.textContent = tr('retry'); }); b.append(k); return; } // 어느 기록을 쓸지 아직 고르지 않음
    if (Cloud.logged && Cloud.me) {
      const c = el('div', 'who'); c.append(txt('b', '', Cloud.me.username), txt('span', '', Cloud.lastOk ? tr('savedAt', { t: new Date(Cloud.lastOk).toLocaleTimeString(curLang, { hour: '2-digit', minute: '2-digit' }) }) : tr('notSaved'))); b.append(c, txt('p', '', tr('autoSave'))); const er = el('p', 'err');
      const btn = (t, cls, fn) => { const k = txt('button', cls, tr(t)); k.onclick = async () => { k.disabled = true; er.textContent = ''; try { await fn(); } catch (x) { er.textContent = tr(t === 'logout' ? 'eLogout' : x.code || 'eNet'); } k.disabled = false; }; b.append(k); };
      if (Cloud.me.admin) btn('adminPage', 'btn', async () => { closeModal(); showGate(); });
      btn('saveNow', 'btn', async () => { await Cloud.push(); if (modal === 'account') renderModal(); });
      btn('logout', 'btn line', async () => { if (S.name) need(await Cloud.push(), 'eNet'); noSave = true; localStorage.removeItem(SAVE_KEY); Cloud.forget(); location.reload(); }); b.append(er); return;
    }
    if (Cloud.logged) { b.append(txt('p', '', tr('eNet'))); const k = txt('button', 'btn', tr('retry')); k.onclick = () => linkAccount().catch(() => { if (modal === 'account') renderModal(); }); b.append(k); return; }
    const tabs = el('div', 'seg'); ['login', 'signup'].forEach(t => { const k = txt('button', t === accTab ? 'on' : '', tr(t)); k.onclick = () => { accTab = t; Sound.play('tap'); renderModal(); }; tabs.append(k); }); b.append(tabs);
    if (accTab === 'login') {
      form(b, [{ key: 'id', label: 'userId', auto: 'username' }, { key: 'pw', label: 'pw', type: 'password', auto: 'current-password' }], 'login', async v => { need(v.id && v.pw, 'eWrong'); await Cloud.signIn(v.id.toLowerCase(), v.pw); await linkAccount(); });
      const k = txt('button', 'link', tr('forgot')); k.onclick = () => openModal('forgot'); b.append(k);
    } else form(b, [{ key: 'id', label: 'userId', auto: 'username', max: 20, note: 'idRule' }, { key: 'mail', label: 'email', type: 'email', auto: 'email', max: 120, note: 'mailNote' }, ...NEWPW], 'signup', async v => {
      const id = v.id.toLowerCase(); need(/^[a-z0-9_]{4,20}$/.test(id), 'eId'); need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.mail), 'eMail'); checkPw(v); await Cloud.signUp(id, v.mail, v.pw); await linkAccount();
    });
  } },
  forgot: { title: 'forgot', draw(b) { b.append(txt('p', '', tr('forgotDesc'))); form(b, [{ key: 'mail', label: 'email', type: 'email', auto: 'email' }], 'sendMail', async v => { need(/@/.test(v.mail), 'eMail'); await Cloud.forgot(v.mail); return 'mailSent'; }); } },
  newpw: { title: 'newPw', draw(b) { const j = modalArg; form(b, NEWPW, 'ok', async v => { checkPw(v); await Cloud.newPassword(j, v.pw); await linkAccount(); }); } },
  choose: { title: 'chooseT', draw(b) {
    const { me, useLocal } = modalArg, er = el('p', 'err'); b.append(txt('p', '', tr('chooseD')));
    const mk = (t, d, fn) => { const k = el('button', 'choice col'); k.append(txt('b', '', tr(t)), txt('span', '', `${d.name} · Lv.${d.lv} · ${fmt(d.gold)}`)); k.onclick = async () => { k.disabled = true; try { await fn(); titleState(); afterLogin(); } catch (x) { er.textContent = tr(x.code || 'eNet'); k.disabled = false; } }; b.append(k); };
    mk('useCloud', me.data, async () => adopt(me.data, me.rev)); mk('useLocal', S, useLocal); b.append(er);
  } }
};

/* ---------- 관리자 (junha1070) ---------- */
function overlay(id) { let o = $(id); if (o) o.remove(); o = el('section', 'over'); o.id = id; $('ui').append(o); return o; }
function showGate() {
  setTest(false);  const o = overlay('gate'); o.append(txt('h2', '', 'Guhbugi'), txt('p', '', '어디로 들어갈까요?')); const mk = (t, s, fn) => { const k = el('button', 'choice col'); k.append(txt('b', '', t), txt('span', '', s)); k.onclick = () => { Sound.play('tap'); fn(); }; o.append(k); };
  mk('관리자 화면', '플레이어 정보 보기, 선물 보내기', () => { o.remove(); showAdmin(); }); mk('플레이 화면', S.name ? `${S.name} · Lv.${S.lv}` : '새 거북이 키우기', () => { o.remove(); if (S.name) start(); });
}
const ago = t => { if (!t) return '아직 저장 없음'; const m = Math.max(0, (Date.now() - new Date(t)) / 60000); return m < 2 ? '지금 접속 중' : m < 60 ? `${Math.floor(m)}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`; };
const day = t => new Date(t).toLocaleDateString('ko', { year: 'numeric', month: 'long', day: 'numeric' });
function nowOf(d) { // 마지막 저장 뒤 흐른 시간까지 더해 지금 상태를 어림한다
  const h = Math.max(0, (Date.now() - d.lastTs) / 3600000), lv = Math.min(MAX_LV, 1 + Math.floor((d.age + h) / LV_HOURS + 1e-9)), sat = Math.max(0, d.sat - h * 100 / 24); return { lv, sat, water: Math.max(0, d.water - h * (0.2 + 1.5 * d.poops.length)), happy: Math.max(0, d.happy - h * 0.3), mood: d.fierce > 33 || d.starve + h >= 120 ? '까칠함' : sat < 30 ? '배고픔' : d.poops.length >= 2 || d.water < 40 ? '똥 냄새남' : d.happy < 40 ? '심심함' : d.happy >= 75 ? '기쁨' : '평온함' };
}
const giftText = g => [g.gold && `골드 ${fmt(g.gold)}`, g.worms && `밀웜 ${g.worms}개`, g.levels && `레벨 +${g.levels}`].filter(Boolean).join(', ');
async function showAdmin() {
  const o = overlay('admin'), head = el('header'), body = el('div', 'list'), back = txt('button', 'link', '나가기'), re = txt('button', 'link', '새로고침'); head.append(back, txt('h2', '', '관리자'), re); o.append(head, body); back.onclick = () => { o.remove(); showGate(); }; let all = [], open = null, q = '';
  const tryBtn = el('button', 'choice col'); tryBtn.append(txt('b', '', '테스트 해보기'), txt('span', '', '내 거북이의 레벨, 골드, 날씨를 바꿔 봅니다.')); tryBtn.onclick = () => { Sound.play('tap'); o.remove(); setTest(true); if (S.name) start(); };
  const load = async () => { re.disabled = true; try { all = await Cloud.rpc('admin_players'); draw(); } catch (e) { body.replaceChildren(txt('p', 'err', '목록을 불러오지 못했어요. 새로고침을 눌러주세요.')); } re.disabled = false; }; re.onclick = load;
  function draw() {
    body.replaceChildren(); const p = all.find(x => x.id === open); if (p) { detail(p); return; }
    body.append(tryBtn);
    const week = all.filter(x => x.seen && Date.now() - new Date(x.seen) < 6048e5).length; body.append(txt('p', 'sum', `플레이어 ${all.length}명 · 최근 7일 접속 ${week}명`)); const s = el('input'); s.type = 'text'; s.placeholder = '아이디나 거북이 이름 찾기'; s.value = q; body.append(s); const box = el('div', 'rows'); body.append(box);
    const fill = () => { box.replaceChildren(); const r = all.filter(x => (x.username + ' ' + (x.data ? x.data.name : '')).toLowerCase().includes(q.toLowerCase())); r.forEach(x => { const k = el('button', 'pl'), d = x.data, n = d && nowOf(d); k.append(txt('b', '', x.username), txt('em', '', n ? 'Lv.' + n.lv : '-'), txt('span', '', d ? `${d.name} · ${n.mood}` : '아직 시작하지 않음'), txt('small', '', ago(x.seen))); k.onclick = () => { open = x.id; draw(); body.scrollTop = 0; }; box.append(k); }); if (!r.length) box.append(txt('p', '', all.length ? '찾는 플레이어가 없어요.' : '아직 가입한 플레이어가 없어요.')); };
    s.oninput = () => { q = s.value; fill(); }; fill();
  }
  function detail(p) {
    const d = p.data, k = txt('button', 'link', '‹ 목록으로'); k.onclick = () => { open = null; draw(); }; body.append(k, txt('h3', '', p.username)); const dl = el('dl'), row = (a, b) => dl.append(txt('dt', '', a), txt('dd', '', b));
    row('가입한 날', day(p.joined)); if (d) { const n = nowOf(d); row('게임 시작', day(d.born || p.joined)); row('마지막 접속', ago(p.seen)); row('거북이 이름', d.name); row('현재 레벨', `Lv.${n.lv}`); row('현재 상태', n.mood); row('행복도', Math.round(n.happy) + '%'); row('수질', Math.round(n.water) + '%'); row('포만감', Math.round(n.sat) + '%'); row('골드', fmt(d.gold)); row('밀웜', d.worms + '개'); row('똥', d.poops.length + '개'); row('가진 아이템', Object.keys(d.owned).length + '개'); } else row('게임', '아직 시작하지 않음'); body.append(dl);
    body.append(txt('h4', '', '선물 보내기')); const f = el('form', 'gift'), er = el('p', 'err'), ins = [['gold', '골드', 10000000], ['worms', '밀웜', 999], ['levels', '레벨', 998]].map(a => { const l = el('label'), i = el('input'); i.type = 'number'; i.inputMode = 'numeric'; i.min = 0; i.max = a[2]; i.placeholder = '0'; l.append(txt('span', '', a[1]), i); f.append(l); return [a[0], i, a[2], a[1]]; }); const go = txt('button', 'btn', '보내기'); go.type = 'submit'; f.append(go); f.noValidate = true;
    f.onsubmit = async e => { e.preventDefault(); er.className = 'err'; er.textContent = ''; const v = {}; for (const a of ins) { const n = Number(a[1].value || 0); if (!Number.isInteger(n) || n < 0 || n > a[2]) { er.textContent = `${a[3]} 칸에는 0부터 ${fmt(a[2])}까지 넣을 수 있어요.`; return; } v[a[0]] = n; } if (!(v.gold + v.worms + v.levels)) { er.textContent = '보낼 선물을 입력해주세요.'; return; } go.disabled = true; try { await Cloud.rpc('admin_gift', { p_user: p.id, p_gold: v.gold, p_worms: v.worms, p_levels: v.levels }); await load(); const m = body.querySelector('.gift + .err'); if (m) { m.className = 'err good'; m.textContent = `${p.username}님에게 ${giftText(v)} 선물을 보냈어요.`; } } catch (x) { er.textContent = '보내지 못했어요. 잠시 뒤 다시 해주세요.'; go.disabled = false; } };
    body.append(f, er); if (p.gifts.length) { const wait = new Set(p.pending.map(g => g.id)), box = el('div', 'hist'); p.gifts.forEach(g => box.append(txt('p', '', `${day(g.at)} · ${giftText(g)} · ${wait.has(g.id) ? '받기 전' : '받음'}`))); body.append(txt('h4', '', '최근 선물'), box); }
  }
  body.append(txt('p', '', '불러오는 중…')); await load();
}

/* ---------- 자동 저장과 시작 ---------- */
$('toLogin').onclick = e => { e.stopPropagation(); openModal('account'); };
let began = false; setInterval(() => { if (playing && !began) { began = true; Cloud.push().catch(() => {}); } }, 1000); // 시작하자마자 선물을 확인한다
setInterval(() => { if (playing && !document.hidden) Cloud.push().catch(() => {}); }, 30000);
document.addEventListener('visibilitychange', () => { Cloud.push(document.hidden).catch(() => {}); });
setTest(false); titleState();
(async () => {
  const h = new URLSearchParams(location.hash.slice(1)); if (h.get('type') === 'recovery' && h.get('access_token')) { history.replaceState(null, '', location.pathname); modalArg = { access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: Number(h.get('expires_in')) }; openModal('newpw'); return; }
  if (Cloud.on && Cloud.logged) try { await linkAccount(true); } catch (e) { titleState(); /* 연결이 안 되면 이 기기의 기록으로 계속한다 */ }
})();
