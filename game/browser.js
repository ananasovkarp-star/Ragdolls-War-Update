/* ===== DUMMY WARS — БРАУЗЕР СЕРВЕРОВ (интерфейс) =====
 * Список: регион + название · игроки 8/10 · карта · режим · статус · пинг.
 * Данные каждой строки приходят напрямую от хоста (см. serverdir.js), поэтому пинг настоящий,
 * а недоступные серверы в списке не появляются. Двойной клик по строке — подключиться. */
(() => {
'use strict';
const NET = window.NET;
if (!NET || !window.DWDir || !document.getElementById('mp') || !NET.joinCode) return;
const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dir = window.DWDirInst = DWDir.create({ loadPeer: NET.loadPeer, ICE: NET.ICE });
const MAXP = NET.maxPlayers || 10;
const mapName = i => (typeof MAPS !== 'undefined' && MAPS[i] && MAPS[i][0]) || '—';

const css = document.createElement('style');
css.textContent = `#sb{position:fixed;inset:0;z-index:8;display:none;align-items:center;justify-content:center;background:rgba(10,7,4,.92);padding:14px;box-sizing:border-box}
#sb .win{width:min(1000px,100%);max-height:100%;display:flex;flex-direction:column;background:#17130f;border:1px solid #ffb84066;border-radius:10px;overflow:hidden;text-align:left}
#sb .hd,#sb .ft{display:flex;align-items:center;gap:10px;padding:12px 16px;flex-wrap:wrap}
#sb .hd{border-bottom:1px solid #ffffff1a}#sb .ft{border-top:1px solid #ffffff1a}
#sb h2{margin:0;font:800 20px system-ui;letter-spacing:3px;color:#ffb840;flex:1;min-width:150px}
#sb select,#sb input[type=text]{font:600 14px system-ui;padding:8px 10px;border-radius:6px;border:2px solid #4a4036;background:#120f0c;color:#fff;user-select:text}
#sb input[type=text]:focus,#sb select:focus{outline:none;border-color:#ffb840}
#sb label{font-size:13px;opacity:.85;display:flex;align-items:center;gap:5px;cursor:pointer;white-space:nowrap}
#sb button{font-size:14px;padding:8px 14px;border-radius:8px}
#sb button.pri{background:#c9531e;border-color:#ff8a4a}#sb button:disabled{opacity:.4;cursor:default}
#sb .tb{overflow:auto;flex:1;min-height:210px;max-height:60vh}
#sb table{width:100%;border-collapse:collapse;font-size:15px}
#sb th{position:sticky;top:0;background:#211b15;padding:9px 12px;font:700 12px system-ui;letter-spacing:1px;color:#ffffffa0;text-align:left;cursor:pointer;white-space:nowrap;z-index:1}
#sb th.on{color:#ffb840}
#sb td{padding:10px 12px;border-bottom:1px solid #ffffff0f;white-space:nowrap}
#sb tr.rw{cursor:pointer}#sb tr.rw:hover{background:#ffffff0d}#sb tr.rw.sel{background:#5a3d1499}#sb tr.rw.ld{opacity:.55}
#sb .reg{display:inline-block;min-width:36px;text-align:center;padding:1px 6px;margin-right:9px;border-radius:3px;background:#ffb84022;color:#ffb840;font:700 12px monospace}
#sb .nm{font-weight:700;letter-spacing:.5px}
#sb .pg.g{color:#5fd25f}#sb .pg.y{color:#ffd24a}#sb .pg.r{color:#ff6a5a}#sb .fu{color:#ff6a5a}
#sb .stt{font-size:12px;padding:2px 7px;border-radius:10px;background:#ffffff14}#sb .stt.pl{background:#c9531e55}
#sb .emp{padding:34px 16px;text-align:center;opacity:.7;font-size:15px}
#sbSt{flex:1;min-width:180px;font-size:14px;color:#ffcf6a;min-height:20px}
#sbCr{display:none;padding:12px 16px;border-top:1px solid #ffffff1a;background:#1d1812;gap:10px;align-items:center;flex-wrap:wrap}
@media(max-width:640px){#sb .hide-s{display:none}}`;
document.head.appendChild(css);

const root = document.createElement('div'); root.id = 'sb';
root.innerHTML = `<div class="win">
<div class="hd"><h2>🌐 СЕРВЕРЫ</h2>
<select id="sbReg"><option value="">Все регионы</option>${DWDir.REGIONS.map(r => `<option>${r}</option>`).join('')}</select>
<input type="text" id="sbQ" placeholder="Поиск" maxlength="24" style="width:120px">
<label><input type="checkbox" id="sbFull"> без полных</label><label><input type="checkbox" id="sbEmp"> без пустых</label>
<button id="sbRef">⟳ Обновить</button><button id="sbX">✕</button></div>
<div class="tb"><table><thead><tr>
<th data-s="name">СЕРВЕР</th><th data-s="n">ИГРОКИ</th><th data-s="map">КАРТА</th><th data-s="mode" class="hide-s">РЕЖИМ</th><th data-s="st" class="hide-s">СТАТУС</th><th data-s="ping">ПИНГ</th>
</tr></thead><tbody id="sbRows"></tbody></table><div class="emp" id="sbEmpty"></div></div>
<div id="sbCr"><span style="opacity:.8">Новый сервер:</span>
<input type="text" id="sbName" maxlength="24" placeholder="Название (например WARZONE)" style="width:210px">
<select id="sbCReg">${DWDir.REGIONS.map(r => `<option>${r}</option>`).join('')}</select>
<label><input type="checkbox" id="sbPub" checked> показывать в списке</label>
<button class="pri" id="sbMk">Создать</button><span style="opacity:.55;font-size:12px">Карта выбирается в главном меню.</span></div>
<div class="ft"><div id="sbSt"></div>
<input type="text" id="sbCode" maxlength="5" placeholder="КОД" style="width:74px;text-align:center;letter-spacing:3px;text-transform:uppercase">
<button id="sbJc">Войти по коду</button><button id="sbNew">+ Создать сервер</button><button class="pri" id="sbJoin" disabled>ПОДКЛЮЧИТЬСЯ</button></div>
</div>`;
document.body.appendChild(root);

const rows = new Map();                    // code -> {code,name,region,st:'load'|'ok',info,ping}
let isOpen = false, token = 0, sortKey = 'ping', sortDir = 1, sel = null, busy = false, timer = 0, drawQ = 0, joining = false;
const setSt = t => { $('sbSt').textContent = t || ''; };

function stopKeys(el) { ['keydown', 'keyup', 'keypress'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation())); }
root.querySelectorAll('input[type=text]').forEach(stopKeys);

/* ---------- таблица ---------- */
const pingCls = p => p == null ? '' : p < 60 ? 'g' : p < 120 ? 'y' : 'r';
const full = r => r.info && r.info.n >= (r.info.max || MAXP);
function visible() {
  const reg = $('sbReg').value, q = $('sbQ').value.trim().toLowerCase(), nf = $('sbFull').checked, ne = $('sbEmp').checked;
  const key = r => {
    const i = r.info;
    switch (sortKey) {
      case 'name': return (r.region + ' ' + r.name).toLowerCase();
      case 'n': return i ? i.n : -1;
      case 'map': return i ? mapName(i.map) : '';
      case 'mode': return i ? i.mode : '';
      case 'st': return i ? i.st : '';
      default: return r.ping == null ? 1e9 : r.ping;
    }
  };
  return [...rows.values()].filter(r => {
    if (reg && r.region !== reg) return false;
    if (q && !(r.name + ' ' + r.code + ' ' + (r.info ? mapName(r.info.map) : '')).toLowerCase().includes(q)) return false;
    if (nf && full(r)) return false;
    if (ne && r.info && r.info.n === 0) return false;
    return true;
  }).sort((a, b) => { const x = key(a), y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * sortDir || a.name.localeCompare(b.name); });
}
function draw() {
  const L = visible();
  $('sbRows').innerHTML = L.map(r => {
    const i = r.info, ld = r.st !== 'ok';
    const pl = i ? `<span class="${full(r) ? 'fu' : ''}">${i.n}/${i.max || MAXP}</span>` : '…';
    const pg = r.ping != null ? `<span class="pg ${pingCls(r.ping)}">${r.ping} мс</span>` : '…';
    return `<tr class="rw${ld ? ' ld' : ''}${r.code === sel ? ' sel' : ''}" data-c="${r.code}"><td><span class="reg">${esc(r.region)}</span><span class="nm">${esc(i && i.name ? i.name : r.name)}</span></td>`
      + `<td>${pl}</td><td>${i ? esc(mapName(i.map)) : '…'}</td><td class="hide-s">${i ? esc(i.mode) : '…'}</td>`
      + `<td class="hide-s">${i ? `<span class="stt${i.st === 'play' ? ' pl' : ''}">${i.st === 'play' ? 'в бою' : 'лобби'}</span>` : '…'}</td><td>${pg}</td></tr>`;
  }).join('');
  root.querySelectorAll('th').forEach(th => th.classList.toggle('on', th.dataset.s === sortKey));
  const r = sel && rows.get(sel);
  $('sbJoin').disabled = !r || r.st !== 'ok' || joining;
  $('sbEmpty').textContent = L.length ? '' : (busy ? 'Ищу серверы…' : rows.size ? 'Нет серверов под выбранные фильтры' : 'Серверов пока нет. Создай первый — кнопка «+ Создать сервер».');
  if (!busy) updSt();
}
const scheduleDraw = () => { if (!drawQ) drawQ = requestAnimationFrame(() => { drawQ = 0; draw(); }); };
function updSt() {
  const ok = [...rows.values()].filter(r => r.st === 'ok');
  setSt(ok.length ? `Серверов: ${ok.length} · игроков онлайн: ${ok.reduce((s, r) => s + r.info.n, 0)}` : '');
}

/* ---------- загрузка списка ---------- */
async function refresh() {
  const my = ++token; busy = true; setSt('Подключаюсь к сети серверов…'); $('sbRef').disabled = true; draw();
  let list;
  try { list = await dir.list(); }
  catch (e) { if (my === token) { busy = false; $('sbRef').disabled = false; setSt('Нет связи с каталогом серверов (' + ((e && e.message) || 'ошибка сети') + '). Проверь интернет/VPN.'); draw(); } return; }
  if (my !== token) return;
  list = list.filter(r => !(NET.on && r.code === NET.code));
  const keep = new Set(list.map(r => r.code));
  for (const c of [...rows.keys()]) if (!keep.has(c)) rows.delete(c);
  for (const r of list) { const o = rows.get(r.code); if (o) Object.assign(o, r); else rows.set(r.code, Object.assign({ st: 'load', info: null, ping: null }, r)); }
  if (sel && !rows.has(sel)) sel = null;
  setSt(list.length ? 'Замеряю пинг…' : ''); draw();
  const todo = list.map(r => r.code); let i = 0;
  const worker = async () => {
    while (i < todo.length && my === token) {
      const c = todo[i++], res = await dir.query(c, 7000);
      if (my !== token) return;
      const row = rows.get(c); if (!row) continue;
      if (res && res.info) { row.st = 'ok'; row.info = res.info; row.ping = res.ping; } else rows.delete(c); // недоступный сервер — не показываем
      scheduleDraw();
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, todo.length) }, worker));
  if (my === token) { busy = false; $('sbRef').disabled = false; draw(); }
}

/* ---------- действия ---------- */
async function joinSel(code) {
  const r = rows.get(code); if (!r || joining) return;
  if (r.st !== 'ok') { setSt('Сервер ещё отвечает…'); return; }
  if (full(r)) { setSt('Сервер заполнен (' + r.info.n + '/' + (r.info.max || MAXP) + ')'); return; }
  joining = true; draw(); setSt('Подключаюсь к ' + r.region + ' ' + r.name + '…');
  const ok = await NET.joinCode(code);
  joining = false; if (!ok) draw();
}
async function makeServer() {
  $('sbMk').disabled = true; setSt('Создаю сервер…');
  const ok = await NET.createRoom({ name: $('sbName').value, region: $('sbCReg').value, pub: $('sbPub').checked });
  $('sbMk').disabled = false;
  if (ok) closeSb();
}

function openSb(create) {
  if (NET.on) return;
  isOpen = true; root.style.display = 'flex'; setSt('');
  $('sbCReg').value = DWDir.guessRegion();
  $('sbCr').style.display = create ? 'flex' : 'none';
  if (create) $('sbName').focus();
  refresh(); clearInterval(timer);
  timer = setInterval(() => { if (isOpen && !busy && !joining && !NET.on) refresh(); }, 12000);
}
function closeSb() {
  isOpen = false; root.style.display = 'none'; token++; busy = false; clearInterval(timer); $('sbRef').disabled = false; joining = false;
}

$('sbRows').addEventListener('click', e => { const tr = e.target.closest('tr.rw'); if (tr) { sel = tr.dataset.c; draw(); } });
$('sbRows').addEventListener('dblclick', e => { const tr = e.target.closest('tr.rw'); if (tr) joinSel(tr.dataset.c); });
root.querySelector('thead').addEventListener('click', e => {
  const th = e.target.closest('th'); if (!th) return;
  if (sortKey === th.dataset.s) sortDir = -sortDir; else { sortKey = th.dataset.s; sortDir = (sortKey === 'n') ? -1 : 1; }
  draw();
});
['sbReg', 'sbFull', 'sbEmp'].forEach(id => $(id).addEventListener('change', draw));
$('sbQ').addEventListener('input', draw);
$('sbRef').onclick = () => { if (!busy) refresh(); };
$('sbX').onclick = closeSb;
$('sbJoin').onclick = () => sel && joinSel(sel);
$('sbJc').onclick = async () => { const c = $('sbCode').value; setSt(''); const ok = await NET.joinCode(c); if (!ok) { /* сообщение уже в статусе */ } };
$('sbCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('sbJc').click(); });
$('sbNew').onclick = () => { const v = $('sbCr').style.display !== 'flex'; $('sbCr').style.display = v ? 'flex' : 'none'; if (v) $('sbName').focus(); };
$('sbMk').onclick = makeServer;
$('sbName').addEventListener('keydown', e => { if (e.key === 'Enter') makeServer(); });
root.addEventListener('mousedown', e => { if (e.target === root) closeSb(); });
window.addEventListener('keydown', e => { if (isOpen && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeSb(); } }, true);

/* кнопки в главном меню */
$('mpBrowse').onclick = () => openSb(false);
$('mpCreate').onclick = () => openSb(true);

/* статус из мультиплеера (ошибки входа и т.п.) показываем и в окне серверов */
NET.onStat = t => { if (isOpen && t) setSt(t); };

/* вход/выход из комнаты: публичный сервер попадает в каталог / убирается из него */
document.addEventListener('dw-room', e => {
  const d = e.detail || {};
  if (d.on && d.mode === 'host' && d.meta && d.meta.pub) dir.register({ code: d.code, name: d.meta.name, region: d.meta.region });
  else dir.unregister();
  if (d.on) closeSb();
});
console.log('[Dummy Wars] браузер серверов загружен');
})();
