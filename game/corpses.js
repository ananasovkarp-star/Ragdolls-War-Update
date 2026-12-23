/* ===== DUMMY WARS — ТРУПЫ, ЛУТ, ПЕРЕОДЕВАНИЕ, ОГОНЬ ПО СВОИМ (онлайн) =====
 * Переодевание — такое же, как в одиночной игре (disguise.js):
 *   Труп игрока остаётся на месте смерти ~3 минуты. Подойди к телу и нажми O — меню:
 *     1 — обменять ФОРМУ с трупом,  2 — обменять ПОВЯЗКУ с трупом,  3 — обыскать (бинты/жгуты/аптечки).
 *   Обмен занимает 2.5 с; твоя вещь остаётся на трупе, его вещь надеваешь ты.
 *   Форма и повязка — отдельно, и ВСЕ игроки видят их на твоём бойце (форма — цвет формы/каски/рукавов,
 *   повязка — нашивки на груди, каске и рукаве). Выстрел/граната маскировку НЕ снимают — решают живые люди.
 *   Свои знают о маскировке по рации. Новая жизнь / новый матч — снова своя форма и повязка.
 * Огонь по своим: пули и взрывы ранят и союзников (NET.ff = false — отключить).
 * Арбитр — хост: он решает, кто успел первым (чтобы не было двойного лута / обмена). */
(() => {
'use strict';
if (typeof P === 'undefined' || !window.NET || typeof scene === 'undefined') return;

NET.ff = true;     // огонь по своим в онлайне
NET.du = -1;       // моя форма: -1 — своя, 0/1 — форма красных/синих
NET.db = -1;       // моя повязка: -1 — своя, 0/1 — красная/синяя
const TTL = 180000, REACH = 2.6, SWAP_T = 2.5;
const C = window.CORPSE = { list: new Map(), seq: 0 };
const TNAME = ['красных', 'синих'], BNAME = ['красная', 'синяя'];
const BANDC = [0xe3291d, 0x2060ff];
const now = () => performance.now();
const myTeam = () => { const m = NET.players.find(p => p.id === NET.id); return m ? (m.team ? 1 : 0) : (P.team ? 1 : 0); };
const lu = () => (NET.du === 0 || NET.du === 1) ? NET.du : myTeam();
const lb = () => (NET.db === 0 || NET.db === 1) ? NET.db : myTeam();
C.look = () => ({ u: lu(), b: lb() });

const skinM = new THREE.MeshStandardMaterial({ color: 0xd9a47c, roughness: .85 });
const pantsM = new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: .9 });
const bagM = new THREE.MeshStandardMaterial({ color: 0xc8c8c0, roughness: .8, emissive: 0x222222 });

/* ---------- внешний вид чужих бойцов (форма + повязка отдельно) ----------
 * Модель бойца использует общие материалы команды (форма / каска / нашивки). Мы запоминаем «родные»
 * материалы обеих команд и подменяем их на материалы нужной команды у конкретного бойца. */
const MATS = [null, null];
function grab(b) {
  if (b._o || !b.n2) return;
  try {
    const N = b.n2; b._o = { u: N.ua[0].material, tag: N.band[0].material, hel: N.Hh.children[0].material };
    const t = b.team ? 1 : 0; if (!MATS[t]) MATS[t] = b._o;
  } catch (e) {}
}
function ensureMats() {          // если ещё не видели бойца одной из команд — принудительно строим его модель
  for (const t of [0, 1]) {
    if (MATS[t]) continue;
    const x = bots.find(q => (q.team ? 1 : 0) === t && q.bone && !q.n2);
    if (x) { try { renderBot(x); } catch (e) {} }
    const y = bots.find(q => (q.team ? 1 : 0) === t && q.n2 && q._o);
    if (y && !MATS[t]) MATS[t] = y._o;
  }
}
function applyLook(b) {
  const w = b._wl; if (!w || !b.n2 || !b._o) return false;
  if (b._al && b._al[0] === w[0] && b._al[1] === w[1]) return true;
  ensureMats();
  const U = MATS[w[0]], B = MATS[w[1]]; if (!U || !B) return false;
  const all = MATS.filter(Boolean);
  b.g.traverse(o => {
    if (!o.isMesh) return; const m = o.material;
    if (all.some(t => t.u === m)) o.material = U.u;
    else if (all.some(t => t.hel === m)) o.material = U.hel;
    else if (all.some(t => t.tag === m)) o.material = B.tag;
  });
  if (b.ab2) b.ab2.forEach(o => { try { o.material.color.setHex(w[1] ? 0x1646d8 : 0xd8201a); } catch (e) {} });
  b._al = [w[0], w[1]]; return true;
}
function setLookUB(b, u, bnd) { b._wl = [u ? 1 : 0, bnd ? 1 : 0]; applyLook(b); }
C.setLookUB = setLookUB;
C.setLook = (b, tm) => setLookUB(b, tm ? 1 : 0, tm ? 1 : 0);      // совместимость с mp.js: бойца вернули в свою форму
const _rbC = renderBot;
renderBot = function (b) {
  _rbC.apply(this, arguments);
  if (b && b.n2) { if (!b._o) grab(b); if (b._wl && (!b._al || b._al[0] !== b._wl[0] || b._al[1] !== b._wl[1])) applyLook(b); }
};

/* ---------- мой внешний вид ---------- */
function setMine(u, bnd) {
  NET.du = u; NET.db = bnd;
  try { slv.color.setHex(COL[lu()].u); } catch (e) {}           // рукава от первого лица
}
function resetLook() { NET.du = -1; NET.db = -1; try { slv.color.setHex(COL[myTeam()].u); } catch (e) {} closeMenu(); }

/* ---------- модель трупа ---------- */
function mkBody(tm, yaw, bt) {
  if (bt === undefined) bt = tm;
  const c = COL[tm], uM = new THREE.MeshStandardMaterial({ color: c.u, roughness: .85 }), hM = new THREE.MeshStandardMaterial({ color: c.h, roughness: .8 });
  const g = new THREE.Group(), add = (geo, m, x, y, z, rx, rz) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; if (rz) o.rotation.z = rz; o.castShadow = true; g.add(o); return o;
  };
  const torso = add(new THREE.CylinderGeometry(.19, .17, .62, 8), uM, 0, .17, 0, Math.PI / 2);
  add(new THREE.SphereGeometry(.12, 10, 8), skinM, 0, .13, .45);
  const hel = add(new THREE.SphereGeometry(.15, 10, 6, 0, 2 * Math.PI, 0, Math.PI / 2), hM, 0, .15, .45);
  const legs = [-.1, .1].map(x => add(new THREE.CylinderGeometry(.075, .065, .85, 8), pantsM, x, .08, -.7, Math.PI / 2 + (x < 0 ? .08 : -.1)));
  const arms = [-.27, .27].map(x => add(new THREE.CylinderGeometry(.06, .05, .6, 8), uM, x, .09, .1, Math.PI / 2, x < 0 ? .25 : -.2));
  const band = add(new THREE.CylinderGeometry(.068, .068, .07, 8), new THREE.MeshBasicMaterial({ color: bt === 0 ? 0xe3291d : 0x2060ff }), -.27, .09, .3, Math.PI / 2, .25);
  band.visible = bt === 0 || bt === 1;
  g.rotation.y = yaw; g.userData = { uM, hM, torso, hel, arms, band };
  return g;
}
window.CORPSE_mkBody = mkBody;
function paint(c) {
  const u = c.mesh && c.mesh.userData; if (!u) return;
  u.uM.color.setHex(COL[c.u].u); u.hM.color.setHex(COL[c.u].h);
  u.band.visible = true; u.band.material.color.setHex(BANDC[c.b]);
}

/* ---------- регистрация трупа (для всех клиентов одинаково) ---------- */
C.reg = function (m) {      // m: {c: id, x, z, team, u, b, lt:[bnd,tqk,med], yaw}
  if (!m || typeof m.c !== 'string' || C.list.has(m.c)) return;
  const lt = Array.isArray(m.lt) ? m.lt.map(v => Math.max(0, Math.min(9, v | 0))) : [0, 0, 0];
  const tm = m.team ? 1 : 0;
  const c = { id: m.c, x: +m.x || 0, z: +m.z || 0, team: tm, u: (m.u === 0 || m.u === 1) ? m.u : tm, b: (m.b === 0 || m.b === 1) ? m.b : tm,
    loot: lt, t0: now(), mesh: null, yaw: +m.yaw || 0, bag: null };
  C.list.set(c.id, c);
  setTimeout(() => {         // сначала доигрывает рэгдолл, потом остаётся тело
    if (!C.list.has(c.id)) return;
    try {
      c.mesh = mkBody(c.u, c.yaw, c.b); c.mesh.position.set(c.x, (typeof dep === 'function' ? -dep(c.x, c.z) : 0) + .02, c.z); scene.add(c.mesh);
      if (c.loot[0] + c.loot[1] + c.loot[2] > 0) { c.bag = new THREE.Mesh(new THREE.BoxGeometry(.3, .12, .22), bagM); c.bag.position.set(c.x + .35, .1, c.z + .2); scene.add(c.bag); }
    } catch (e) {}
  }, 3400);
};
setInterval(() => {         // удаляем старые трупы
  const t = now();
  for (const [id, c] of C.list) if (t - c.t0 > TTL) drop(id);
}, 5000);
function drop(id) {
  const c = C.list.get(id); if (!c) return;
  try { if (c.mesh) scene.remove(c.mesh); if (c.bag) scene.remove(c.bag); } catch (e) {}
  C.list.delete(id);
}
C.clear = () => { for (const id of [...C.list.keys()]) drop(id); resetLook(); };

/* ---------- поиск ближайшего трупа ---------- */
function near() {
  let b = null, bd = REACH;
  for (const c of C.list.values()) { const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < bd) { bd = d; b = c; } }
  return b;
}
const sum = c => c.loot[0] + c.loot[1] + c.loot[2];

/* ---------- арбитр (хост) ---------- */
function takerPos(taker) {
  if (taker === NET.id) return { x: P.x, z: P.z };
  const b = NET.proxy[taker], pl = NET.players.find(p => p.id === taker); if (!b || !pl) return null;
  return { x: b.x, z: b.z };
}
function arbiter(kind, cid, taker) {          // обыск
  const c = C.list.get(cid); if (!c) return;
  const p = takerPos(taker); if (!p) return;
  if (Math.hypot(c.x - p.x, c.z - p.z) > REACH + 1.5) return;
  if (sum(c) <= 0) return;
  const m = { t: 'cgrant', k: 'l', c: cid, to: taker, it: c.loot.slice() };
  NET.send(m); C.grant(m);
}
function arbiterSwap(cid, k, cur, taker) {    // обмен формы ('u') или повязки ('b')
  if (k !== 'u' && k !== 'b') return;
  const c = C.list.get(cid); if (!c) return;
  const p = takerPos(taker); if (!p) return;
  if (Math.hypot(c.x - p.x, c.z - p.z) > REACH + 1.5) return;
  cur = cur === 1 ? 1 : 0;
  if (c[k] === cur) return;                   // менять нечего
  const m = { t: 'cgrant', k: 's' + k, c: cid, to: taker, give: cur, get: c[k] };
  NET.send(m); C.grant(m);
}
C.grant = function (m) {      // выполняется у всех (в том числе у хоста)
  const c = C.list.get(m.c);
  if (m.k === 'l') {
    if (c) { c.loot = [0, 0, 0]; if (c.bag) { scene.remove(c.bag); c.bag = null; } }
    if (m.to === NET.id && Array.isArray(m.it)) {
      P.bnd = (P.bnd || 0) + (m.it[0] | 0); P.tqk = (P.tqk || 0) + (m.it[1] | 0); P.med = (P.med || 0) + (m.it[2] | 0);
      msg('Обыск: бинтов +' + (m.it[0] | 0) + ', жгутов +' + (m.it[1] | 0) + ', аптечек +' + (m.it[2] | 0));
    }
  } else if (m.k === 'su' || m.k === 'sb') {
    const k = m.k[1];
    if (c) { c[k] = m.give === 1 ? 1 : 0; paint(c); }
    if (m.to === NET.id) {
      C._pend = null;
      const g = m.get === 1 ? 1 : 0;
      if (k === 'u') setMine(g, lb()); else setMine(lu(), g);
      msg('Переоделись: форма ' + TNAME[lu()] + ', повязка ' + BNAME[lb()]);
    }
  }
};
C.onMsg = function (m) {        // вызывается из gameRecv
  if (m.t === 'lreq') { if (NET.mode === 'host') arbiter('l', String(m.c), m.id); return; }
  if (m.t === 'dreq') { if (NET.mode === 'host') arbiterSwap(String(m.c), m.k, m.cur, m.id); return; }
  if (m.t === 'cgrant') C.grant(m);
};

/* ---------- меню переодевания (O) ---------- */
const css = document.createElement('style');
css.textContent = '#mdm{position:fixed;left:50%;bottom:14%;transform:translateX(-50%);z-index:25;display:none;padding:10px 16px;background:#000b;border:1px solid #ffb84066;border-radius:6px;color:#eee;font:13px/1.5 system-ui,sans-serif;text-align:center;pointer-events:none}#mdm b{color:#ffcf6a}#mdh{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:24;display:none;padding:4px 12px;background:#000a;border-radius:4px;color:#eee;font:12px system-ui,sans-serif;pointer-events:none}';
document.head.appendChild(css);
const mEl = document.createElement('div'); mEl.id = 'mdm'; document.body.appendChild(mEl);
const hEl = document.createElement('div'); hEl.id = 'mdh'; document.body.appendChild(hEl);
const D = { menu: null, act: null };
function closeMenu() { D.menu = null; D.act = null; mEl.style.display = 'none'; }
function drawMenu() {
  const c = D.menu; if (!c) return;
  const a = D.act ? '<br>Переодеваюсь… ' + Math.round(D.act.t / SWAP_T * 100) + '%' : '';
  const lt = sum(c) > 0 ? ' · <b>3</b> — обыскать (🩹' + c.loot[0] + ' 🪢' + c.loot[1] + ' 💊' + c.loot[2] + ')' : '';
  mEl.innerHTML = 'Труп: форма <b>' + TNAME[c.u] + '</b>, повязка <b>' + BNAME[c.b] + '</b><br>Вы: форма <b>' + TNAME[lu()] + '</b>, повязка <b>' + BNAME[lb()] + '</b><br>' +
    '<b>1</b> — обменять форму · <b>2</b> — обменять повязку' + lt + ' · <b>O</b> — закрыть' + a;
  mEl.style.display = 'block';
}
const typing = () => { const tag = (document.activeElement && document.activeElement.tagName) || ''; return tag === 'INPUT' || tag === 'TEXTAREA'; };
addEventListener('keydown', e => {
  if (!NET.on || !running || typing()) return;
  if (e.code === 'KeyO' && !e.repeat) {
    if (D.menu) { closeMenu(); e.stopImmediatePropagation(); return; }
    if (paused || !P.alive || P.down || P.cap > 0 || NET.cap) return;
    const c = near(); if (!c) { msg('Подойди к трупу бойца, чтобы переодеться или обыскать'); return; }
    D.menu = c; drawMenu(); e.stopImmediatePropagation(); return;
  }
  if (D.menu && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')) {
    e.stopImmediatePropagation(); e.preventDefault();
    const c = D.menu;
    if (e.code === 'Digit3') {
      if (sum(c) <= 0) { msg('Тут уже ничего нет'); return; }
      if (NET.mode === 'host') arbiter('l', c.id, NET.id); else NET.send({ t: 'lreq', c: c.id });
      return;
    }
    if (D.act) return;
    const k = e.code === 'Digit1' ? 'u' : 'b';
    if (k === 'u' && lu() === c.u) { msg('Форма одинаковая — менять нечего'); return; }
    if (k === 'b' && lb() === c.b) { msg('Менять нечего — повязки одинаковые'); return; }
    D.act = { k, c, t: 0 }; drawMenu();
  }
}, true);
setInterval(() => {                                   // 10 раз в секунду: таймер переодевания, подсказки, HUD
  if (!NET.on || !running) { hEl.style.display = 'none'; if (D.menu) closeMenu(); return; }
  if (D.menu && (paused || !P.alive || NET.cap || Math.hypot(D.menu.x - P.x, D.menu.z - P.z) > 3.6 || !C.list.has(D.menu.id))) closeMenu();
  if (D.act) {
    D.act.t += .1;
    if (D.act.t >= SWAP_T) {
      const { k, c } = D.act; D.act = null;
      const cur = k === 'u' ? lu() : lb();
      C._pend = now();
      if (NET.mode === 'host') arbiterSwap(c.id, k, cur, NET.id); else NET.send({ t: 'dreq', c: c.id, k, cur });
    }
  }
  if (C._pend && now() - C._pend > 2500) { C._pend = null; msg('Не вышло переодеться — кто-то успел раньше'); }
  if (D.menu) drawMenu();
  else if (hintT <= 0 && P.alive && !paused && !P.down) {
    const c = near();
    if (c) msg('O — переодеться / обыскать (труп: форма ' + TNAME[c.u] + ', повязка ' + BNAME[c.b] + (sum(c) > 0 ? ' · 🩹' + c.loot[0] + ' 🪢' + c.loot[1] + ' 💊' + c.loot[2] : '') + ')');
  }
  // HUD маскировки: как вас видят враги
  const rt = myTeam(), en = 1 - rt, normal = lu() === rt && lb() === rt;
  if (normal) { hEl.style.display = 'none'; return; }
  const L = (lu() === en ? 1 : 0) + (lb() === en ? 1 : 0);
  const st = L === 2 ? '<span style="color:#7fe08a">для врагов вы свой</span>' : L === 1 ? '<span style="color:#e8c34a">врагам подозрительно</span>' : '<span style="color:#ff6a5a">враги видят чужого</span>';
  hEl.innerHTML = 'Форма: ' + TNAME[lu()] + ' · повязка: ' + BNAME[lb()] + ' — ' + st + ' · свои знают по рации';
  hEl.style.display = 'block';
}, 100);

/* ---------- сброс при новом матче / респавне ---------- */
const _sp = spawnP; spawnP = function () { resetLook(); return _sp.apply(this, arguments); };
const _eg = endGame; endGame = function (l) { C.clear(); return _eg.apply(this, arguments); };

const hp = document.querySelector('details.help');
hp && hp.insertAdjacentHTML('beforeend', '<br><b style="color:#ffcf6a">Переодевание (онлайн, как в одиночной): O у трупа — 1 обменять форму, 2 обменять повязку, 3 обыскать (бинты/жгуты/аптечки). Форма и повязка видны всем игрокам; выстрел маскировку не снимает · пули и взрывы ранят и своих</b>');
console.log('[Dummy Wars] трупы и переодевание (онлайн) загружены');
})();
