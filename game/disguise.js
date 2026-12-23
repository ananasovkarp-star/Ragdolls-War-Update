/* ===== DUMMY WARS — МАСКИРОВКА В ОДИНОЧНОЙ ИГРЕ =====
 * Убитый НПС остаётся лежать (~6 минут). Подойди к телу и нажми O — меню переодевания:
 *   1 — обменять ФОРМУ с трупом,  2 — обменять ПОВЯЗКУ с трупом   (обмен: твоя вещь остаётся на трупе).
 * Как тебя видят НПС команды T (форма и повязка считаются отдельно):
 *   форма T + повязка T   — «СВОЙ»: НПС не атакуют, медики лечат, дроны не трогают.
 *   только форма ИЛИ только повязка T — «ПОДОЗРИТЕЛЬНО»: НПС не стреляют, но присматриваются;
 *        чем ближе и на виду — тем быстрее раскусят (шкала подозрения), после этого — огонь.
 *   ни того, ни другого — «ЧУЖОЙ»: обычный враг для вражеской команды.
 * СВОЯ команда (та, за которую ты зашёл) ВСЕГДА считает тебя своим, как бы ты ни был одет — ты же предупредил по рации.
 * Выстрел, граната или убийство на глазах у НПС раскрывают тебя для тех, кто видел (на ~20 с после потери из виду).
 * Новая жизнь / новый бой — снова своя форма и повязка. Только одиночная игра. */
(() => {
'use strict';
if (typeof P === 'undefined' || typeof botAI === 'undefined' || typeof kill === 'undefined' || !window.CORPSE_mkBody) return;

const D = window.DISG = { look: { u: 0, b: 0 }, saved: null, corpses: [], menu: null, act: null };
const TNAME = ['красных', 'синих'], BNAME = ['красная', 'синяя'];
const BAND = [0xe3291d, 0x2060ff];
const real = () => D.saved !== null ? D.saved : P.team;
const on = () => !(window.NET && NET.on);
const now = () => performance.now();

function setLook(u, b) {
  D.look.u = u; D.look.b = b;
  try { slv.color.setHex(COL[u].u); } catch (e) {}      // рукава от первого лица
}
function resetLook() { setLook(P.team ? 1 : 0, P.team ? 1 : 0); D.act = null; closeMenu(); }

/* ---------- как НПС команды T воспринимает игрока ---------- */
function level(T) {           // 2 — свой, 1 — подозрительно, 0 — чужой
  return (D.look.u === T ? 1 : 0) + (D.look.b === T ? 1 : 0);
}
function perceive(b, dt) {
  const rt = P.team, L = level(b.team);
  if (b.team === rt) { b.dgS = 0; b.susp = 0; return 'f'; }      // своя команда всегда знает (по рации), что ты переоделся — ты для неё свой
  const normalFriend = b.team === rt && D.look.u === rt && D.look.b === rt;
  if (normalFriend) { b.dgS = 0; b.susp = 0; return 'f'; }
  const d = Math.hypot(b.x - P.x, b.z - P.z);
  const seen = d < 45 && P.alive && los(b.x, 1.5, b.z, P.x, 1.1, P.z);
  if (b.dgS > now()) { if (seen) b.dgS = now() + 20000; return 'e'; }      // уже раскрыт
  if (L === 0) { b.susp = 0; return 'e'; }
  if (L === 2) { b.susp = Math.max(0, (b.susp || 0) - dt * 1.5); return 'f'; }
  // подозрительно
  if (seen) {
    const k = Math.pow((45 - d) / 45, 2) * 1.6 * (Math.hypot(P.vx || 0, P.vz || 0) > 5 ? 1.4 : 1);
    b.susp = (b.susp || 0) + dt * (k + (d < 4 ? 1.2 : 0));
  } else b.susp = Math.max(0, (b.susp || 0) - dt * .5);
  if (b.susp >= 3.5) { b.dgS = now() + 20000; b.susp = 0; if (d < 40) msg('Вас раскусили!'); return 'e'; }
  return 's';
}
const _ba = botAI;
botAI = function (b, dt) {
  if (!on() || !b || !b.alive || b.off || b.isPlayer || b.pri || b.team === undefined) return _ba.apply(this, arguments);
  const v = perceive(b, dt), rt = P.team, want = v === 'e' ? 1 - b.team : b.team;
  if (v !== 'e' && b.tg === P) b.tg = null;
  if (want === rt) return _ba.apply(this, arguments);
  D.saved = rt; P.team = want;
  try { return _ba.apply(this, arguments); } finally { P.team = rt; D.saved = null; }
};
if (typeof updD === 'function') {            // FPV-дроны врага не трогают «своего»
  const _ud = updD;
  updD = function (dt) {
    if (!on() || !P.alive || level(1 - P.team) < 2 || D.look.u === P.team && D.look.b === P.team) return _ud.apply(this, arguments);
    const c0 = P.cap; P.cap = 1;
    try { return _ud.apply(this, arguments); } finally { P.cap = c0; }
  };
}

/* ---------- раскрытие действиями ---------- */
function expose(maxD, why) {
  const rt = P.team; if (D.look.u === rt && D.look.b === rt) return;
  let n = 0;
  for (const b of bots) {
    if (!b.alive || b.off || b.pri) continue;
    if (b.team === rt) continue;             // свои не раскрывают — они в курсе
    if (level(b.team) === 0) continue;       // и так считают чужим
    if (Math.hypot(b.x - P.x, b.z - P.z) < maxD && los(b.x, 1.5, b.z, P.x, 1.1, P.z)) { b.dgS = now() + 20000; n++; }
  }
  if (n) msg('ВАС РАСКРЫЛИ (' + why + ')!');
}
const _sh = shoot; shoot = function (sh, o, d, dm, mz) { if (sh === P && on()) expose(70, 'выстрел'); return _sh.apply(this, arguments); };
const _tg = throwG; throwG = function (x, y, z, vx, vy, vz, by) { if (by === P && on()) expose(50, 'граната'); return _tg.apply(this, arguments); };

/* ---------- трупы НПС ---------- */
const _k = kill;
kill = function (c, by) {
  const was = c && c.alive; _k.apply(this, arguments);
  if (!on() || !was || c.isPlayer || c.alive || c.off) return;
  if (by === P) expose(35, 'убийство');
  reg(c);
};
function reg(c) {
  const e = { x: c.x, z: c.z, u: c.team ? 1 : 0, b: c.team ? 1 : 0, t0: now(), mesh: null, yaw: Math.random() * 6.28 };
  D.corpses.push(e);
  if (D.corpses.length > 20) rm(D.corpses.shift());
  setTimeout(() => {
    if (!D.corpses.includes(e)) return;
    try {
      e.mesh = CORPSE_mkBody(e.u, e.yaw, e.b); e.mesh.position.set(e.x, (typeof dep === 'function' ? -dep(e.x, e.z) : 0) + .02, e.z); scene.add(e.mesh); paint(e);
    } catch (x) {}
  }, 4300);
}
function rm(e) { try { if (e.mesh) scene.remove(e.mesh); } catch (x) {} }
function paint(e) {
  const u = e.mesh && e.mesh.userData; if (!u) return;
  u.uM.color.setHex(COL[e.u].u); u.hM.color.setHex(COL[e.u].h);
  u.band.visible = e.b === 0 || e.b === 1; if (u.band.visible) u.band.material.color.setHex(BAND[e.b]);
}
setInterval(() => { const t = now(); D.corpses = D.corpses.filter(e => { if (t - e.t0 > 360000) { rm(e); return false; } return true; }); }, 5000);
function clearAll() { D.corpses.forEach(rm); D.corpses = []; }
function near() { let r = null, bd = 2.8; for (const e of D.corpses) { const d = Math.hypot(e.x - P.x, e.z - P.z); if (d < bd) { bd = d; r = e; } } return r; }

/* ---------- меню переодевания (O) ---------- */
const css = document.createElement('style');
css.textContent = '#dgm{position:fixed;left:50%;bottom:14%;transform:translateX(-50%);z-index:25;display:none;padding:10px 16px;background:#000b;border:1px solid #ffb84066;border-radius:6px;color:#eee;font:13px/1.5 system-ui,sans-serif;text-align:center;pointer-events:none}#dgm b{color:#ffcf6a}#dgh{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:24;display:none;padding:4px 12px;background:#000a;border-radius:4px;color:#eee;font:12px system-ui,sans-serif;pointer-events:none}#dgh i{display:inline-block;height:6px;background:#e8c34a;vertical-align:middle;margin-left:6px}';
document.head.appendChild(css);
const mEl = document.createElement('div'); mEl.id = 'dgm'; document.body.appendChild(mEl);
const hEl = document.createElement('div'); hEl.id = 'dgh'; document.body.appendChild(hEl);
function closeMenu() { D.menu = null; D.act = null; mEl.style.display = 'none'; }
const bn = b => b === 0 || b === 1 ? BNAME[b] : 'нет';
function drawMenu() {
  const c = D.menu; if (!c) return;
  const a = D.act ? '<br>Переодеваюсь… ' + Math.round(D.act.t / 2.5 * 100) + '%' : '';
  mEl.innerHTML = 'Труп: форма <b>' + TNAME[c.u] + '</b>, повязка <b>' + bn(c.b) + '</b><br>Вы: форма <b>' + TNAME[D.look.u] + '</b>, повязка <b>' + bn(D.look.b) + '</b><br>' +
    '<b>1</b> — обменять форму · <b>2</b> — обменять повязку · <b>O</b> — закрыть' + a;
  mEl.style.display = 'block';
}
addEventListener('keydown', e => {
  if (!on() || !running) return;
  const tag = (document.activeElement && document.activeElement.tagName) || ''; if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.code === 'KeyO' && !e.repeat) {
    if (D.menu) { closeMenu(); return; }
    if (paused || !P.alive || P.down || P.cap > 0) return;
    const c = near(); if (!c) { msg('Подойди к трупу бойца, чтобы переодеться'); return; }
    D.menu = c; drawMenu(); e.stopImmediatePropagation(); return;
  }
  if (D.menu && (e.code === 'Digit1' || e.code === 'Digit2')) {
    e.stopImmediatePropagation(); e.preventDefault();
    if (D.act) return;
    const k = e.code === 'Digit1' ? 'u' : 'b', c = D.menu;
    if (k === 'b' && D.look.b === c.b) { msg('Менять нечего — повязки одинаковые'); return; }
    if (k === 'u' && D.look.u === c.u) { msg('Форма одинаковая — менять нечего'); return; }
    D.act = { k, c, t: 0 }; drawMenu();
  }
}, true);
setInterval(() => {                                   // 10 раз в секунду: таймер переодевания, подсказки, HUD
  if (!on() || !running) { hEl.style.display = 'none'; if (D.menu) closeMenu(); return; }
  if (D.menu && (paused || !P.alive || Math.hypot(D.menu.x - P.x, D.menu.z - P.z) > 3.6 || !D.corpses.includes(D.menu))) closeMenu();
  if (D.act) {
    D.act.t += .1;
    if (D.act.t >= 2.5) {
      const { k, c } = D.act; D.act = null;
      if (k === 'u') { const t = D.look.u; setLook(c.u, D.look.b); c.u = t; } else { const t = D.look.b; setLook(D.look.u, c.b); c.b = t; }
      paint(c); msg('Переоделись: форма ' + TNAME[D.look.u] + ', повязка ' + bn(D.look.b));
    }
  }
  if (D.menu) drawMenu();
  else if (hintT <= 0 && P.alive && !paused) { const c = near(); if (c) msg('O — переодеться (труп: форма ' + TNAME[c.u] + ', повязка ' + bn(c.b) + ')'); }
  // HUD маскировки
  const rt = P.team, en = 1 - rt, normal = D.look.u === rt && D.look.b === rt;
  if (normal) { hEl.style.display = 'none'; return; }
  let mx = 0; for (const b of bots) if (b.alive && !b.off && b.susp > mx) mx = b.susp;
  const L = level(en), exp = bots.some(b => b.alive && !b.off && b.team === en && b.dgS > now());
  const st = exp ? '<span style="color:#ff6a5a">вас видели — вы чужой</span>' : L === 2 ? '<span style="color:#7fe08a">для врагов вы свой</span>' : L === 1 ? '<span style="color:#e8c34a">врагам подозрительно</span>' : '<span style="color:#ff6a5a">враги видят чужого</span>';
  hEl.innerHTML = 'Форма: ' + TNAME[D.look.u] + ' · повязка: ' + bn(D.look.b) + ' — ' + st + (L === 1 && !exp ? '<i style="width:' + Math.min(60, mx / 3.5 * 60) + 'px"></i>' : '');
  hEl.style.display = 'block';
}, 100);

/* ---------- сброс ---------- */
const _sp = spawnP; spawnP = function () { _sp.apply(this, arguments); resetLook(); };
const _rg = resetGame; resetGame = function () { clearAll(); return _rg.apply(this, arguments); };

const hp = document.querySelector('details.help');
hp && hp.insertAdjacentHTML('beforeend', '<br><b style="color:#ffcf6a">Маскировка (одиночная игра): O у трупа бойца — 1 обменять форму, 2 обменять повязку. Форма + повязка врага = НПС считают тебя своим; только одно из двух — подозрение; выстрел раскрывает</b>');
console.log('[Dummy Wars] маскировка (сингл) загружена');
})();
