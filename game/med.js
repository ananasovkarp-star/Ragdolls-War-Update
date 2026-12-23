/* ===== МЕДИЦИНА: окно по клавише N =====
 * Показывает, куда попало (задето / ранение / тяжёлое), что кровоточит.
 * Бинт, жгут и аптечку нужно ВЗЯТЬ из сумки в руку (клик или 1/2/3),
 * затем нажать на рану — только после этого начинается лечение.
 * Loaded in <head> so the N-key handler runs BEFORE the game's own N handlers. */
(() => {
'use strict';
const MED = window.MED = { open: false, wounds: [], hand: null, act: null, tqW: null, tqSeen: false, medUse: false, nid: 1, ready: false };

/* --- клавиши: этот слушатель регистрируется раньше всех игровых --- */
window.addEventListener('keydown', e => {
  if (!MED.ready) return;
  const tag = (document.activeElement && document.activeElement.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (MED.key(e)) { e.stopImmediatePropagation(); e.preventDefault(); }
}, true);

window.addEventListener('load', () => { try { init(); } catch (err) { console.error('med.js', err); } });

function init() {
  if (typeof P === 'undefined' || typeof dmgZ === 'undefined') return;
  const $$ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const PART = {
    head: { cx: 120, cy: 42, w: 14, h: 14, n: 'Голова' },
    torso: { cx: 120, cy: 152, w: 56, h: 96, n: 'Корпус' },
    'arm-l': { cx: 53, cy: 150, w: 9, h: 50, n: 'Левая рука' },
    'arm-r': { cx: 187, cy: 150, w: 9, h: 50, n: 'Правая рука' },
    'leg-l': { cx: 96, cy: 335, w: 14, h: 85, n: 'Левая нога' },
    'leg-r': { cx: 144, cy: 335, w: 14, h: 85, n: 'Правая нога' }
  };
  const pkey = w => w.part === 'head' || w.part === 'torso' ? w.part : w.part + '-' + w.side;
  const SEV = { graze: 'Задето (касательное)', wound: 'Ранение', severe: 'Тяжёлое ранение' };
  const SEVC = { graze: '#e8d44d', wound: '#f08a24', severe: '#d02020' };
  const TXN = { bandage: 'перевязано бинтом', tourniquet: 'наложен жгут', medkit: 'обработано аптечкой', stopped: 'кровь остановлена' };
  const ITEMS = {
    bandage: { n: 'Бинт', t: 3.5, d: 'Останавливает кровотечение из раны на теле, голове и руке.' },
    tourniquet: { n: 'Жгут', t: 5, d: 'Только руки и ноги. Нужен при простреле ноги.' },
    medkit: { n: 'Аптечка', t: 3.5, d: 'Останавливает всё кровотечение, +40 здоровья.' }
  };
  const cnt = k => k === 'bandage' ? (P.bnd || 0) : k === 'tourniquet' ? (P.tqk || 0) : (P.med || 0);

  /* ---------- интерфейс ---------- */
  const css = document.createElement('style');
  css.textContent = `#medGui{position:fixed;inset:0;z-index:30;display:none;align-items:center;justify-content:center;background:radial-gradient(ellipse at center,#0a0806d8,#000000f0);font-family:system-ui,sans-serif;color:#eee;user-select:none;-webkit-user-select:none}
#medGui .pn{display:flex;gap:22px;max-width:96vw;max-height:94vh;overflow:auto;padding:16px 22px;border:1px solid #ffb84055;background:#14100cf2;border-radius:6px;flex-wrap:wrap;justify-content:center}
#medGui h2{margin:0 0 4px;font:800 18px system-ui;letter-spacing:4px;color:#ffb840}
#medGui .sub{font-size:12px;opacity:.75;margin-bottom:8px;max-width:330px}
#medGui .col{display:flex;flex-direction:column;gap:8px;min-width:300px;max-width:380px}
#medGui svg.body{width:200px;height:386px;flex:none}
#medGui .bp{fill:#2a4a46;stroke:#7fd6c4;stroke-width:2;cursor:pointer;transition:fill .2s}
#medGui .bp:hover{stroke:#fff}
#medGui .bp.g{fill:#8a7a1c}#medGui .bp.w{fill:#a85a14}#medGui .bp.s{fill:#8c1a1a}#medGui .bp.b{fill:#b01818;animation:mgp .7s infinite alternate}
@keyframes mgp{to{opacity:.55}}
#medGui .mk{cursor:pointer}
#medGui .mk circle.o{fill:none;stroke:#ff3030;stroke-width:2;animation:mgr 1s infinite}
@keyframes mgr{from{r:9;opacity:1}to{r:17;opacity:0}}
#medGui .mgb{height:8px;background:#0008;border:1px solid #fff4;border-radius:4px;overflow:hidden}
#medGui .mgb>i{display:block;height:100%}
#medGui .chips{display:flex;gap:6px;flex-wrap:wrap;font-size:12px}
#medGui .chip{padding:3px 8px;border-radius:10px;background:#ffffff14;border:1px solid #fff2}
#medGui .chip.r{border-color:#ff5a4a;color:#ffb0a8}
#medGui .wl{display:flex;flex-direction:column;gap:4px;max-height:150px;overflow:auto}
#medGui .wr{display:flex;gap:8px;align-items:center;padding:5px 8px;border-radius:4px;background:#ffffff0d;border:1px solid transparent;font-size:13px;cursor:pointer}
#medGui .wr:hover{border-color:#ffb840}
#medGui .wr i{width:11px;height:11px;border-radius:50%;flex:none}
#medGui .wr .t{opacity:.7;font-size:11.5px}
#medGui .bag{display:flex;gap:8px}
#medGui .it{flex:1;padding:8px 6px;text-align:center;border:2px solid #4a4036;border-radius:6px;background:#1b1713;cursor:pointer;position:relative;font-size:12px}
#medGui .it:hover{border-color:#ffb840}
#medGui .it.hd{border-color:#7dff7d;background:#1d2a1b;box-shadow:0 0 12px #7dff7d55}
#medGui .it.no{opacity:.35;cursor:not-allowed}
#medGui .it b{display:block;font-size:14px;margin-top:2px}
#medGui .it .k{position:absolute;top:2px;left:5px;font-size:10px;opacity:.6}
#medGui .it .c{position:absolute;top:2px;right:6px;font:700 12px monospace;color:#ffb840}
#medGui .it .tk{display:none;margin-top:3px;font-size:10.5px;color:#7dff7d;font-weight:700}
#medGui .it.hd .tk{display:block}
#medGui #mgSt{min-height:34px;font-size:13px;color:#ffd48a}
#medGui #mgPr{display:none}
#medGui button.cl{align-self:flex-end;background:#2a2118;color:#eee;border:1px solid #6a5a45;padding:7px 14px;border-radius:4px;cursor:pointer;font-size:13px}
#medHand{position:fixed;z-index:31;pointer-events:none;display:none;width:46px;height:46px;transform:translate(-50%,-50%);filter:drop-shadow(0 3px 6px #000)}`;
  document.head.appendChild(css);

  const ICON = {
    bandage: '<svg viewBox="0 0 48 48" width="40" height="40"><ellipse cx="24" cy="26" rx="16" ry="12" fill="#e9e4d4" stroke="#8a8470" stroke-width="2"/><ellipse cx="24" cy="24" rx="16" ry="12" fill="#f5f1e2" stroke="#8a8470" stroke-width="2"/><ellipse cx="24" cy="24" rx="6" ry="4.5" fill="#3a3326"/><path d="M8 22 Q24 32 40 22" fill="none" stroke="#c9c2a8" stroke-width="1.5"/><rect x="36" y="22" width="9" height="8" rx="1" fill="#f5f1e2" stroke="#8a8470" stroke-width="1.5" transform="rotate(14 40 26)"/></svg>',
    tourniquet: '<svg viewBox="0 0 48 48" width="40" height="40"><rect x="5" y="19" width="38" height="10" rx="3" fill="#3d4a2a" stroke="#1d2512" stroke-width="2"/><rect x="19" y="11" width="10" height="26" rx="3" fill="#161616" stroke="#000" stroke-width="2"/><rect x="21" y="6" width="6" height="10" rx="2" fill="#d8a020" stroke="#7a5a10" stroke-width="1.5"/><rect x="9" y="22" width="6" height="4" fill="#d8d8d8"/></svg>',
    medkit: '<svg viewBox="0 0 48 48" width="40" height="40"><rect x="6" y="13" width="36" height="27" rx="4" fill="#c9302c" stroke="#5a0f0d" stroke-width="2"/><rect x="17" y="8" width="14" height="7" rx="2" fill="none" stroke="#5a0f0d" stroke-width="2.5"/><rect x="21" y="19" width="6" height="15" fill="#fff"/><rect x="16.5" y="23.5" width="15" height="6" fill="#fff"/></svg>'
  };

  const gui = document.createElement('div'); gui.id = 'medGui';
  gui.innerHTML = `<div class="pn">
<div class="col" style="align-items:center"><h2>МЕДИЦИНА</h2>
<svg class="body" viewBox="0 0 240 460" id="mgBody">
<g id="mgParts">
<circle class="bp" data-k="head" cx="120" cy="42" r="28"/>
<rect x="108" y="68" width="24" height="16" fill="#2a4a46" stroke="none"/>
<rect class="bp" data-k="torso" x="68" y="84" width="104" height="140" rx="18"/>
<rect class="bp" data-k="arm-l" x="36" y="90" width="30" height="124" rx="13"/>
<rect class="bp" data-k="arm-r" x="174" y="90" width="30" height="124" rx="13"/>
<rect class="bp" data-k="leg-l" x="74" y="228" width="42" height="212" rx="16"/>
<rect class="bp" data-k="leg-r" x="124" y="228" width="42" height="212" rx="16"/>
</g><g id="mgMarks"></g>
<text x="40" y="455" fill="#fff8" font-size="14">Л</text><text x="192" y="455" fill="#fff8" font-size="14">П</text></svg>
<div style="font-size:11px;opacity:.55">вид со спины · Л — левая, П — правая</div></div>
<div class="col"><div class="sub">1. <b>Возьми</b> предмет из сумки (клик или 1/2/3). 2. Нажми на <b>рану</b> (на теле или в списке). ПКМ — убрать из руки. N / Esc — закрыть.</div>
<div><div style="font-size:12px;opacity:.8">Здоровье <b id="mgHp"></b></div><div class="mgb"><i id="mgHpB" style="background:#4ac86a"></i></div>
<div style="font-size:12px;opacity:.8;margin-top:5px">Броня <b id="mgAr"></b></div><div class="mgb"><i id="mgArB" style="background:#6aa0ff"></i></div></div>
<div class="chips" id="mgChips"></div>
<div><div style="font:700 12px system-ui;letter-spacing:2px;color:#ffb840;margin-bottom:4px">РАНЕНИЯ</div><div class="wl" id="mgWl"></div></div>
<div><div style="font:700 12px system-ui;letter-spacing:2px;color:#ffb840;margin-bottom:4px">МЕДИЦИНСКАЯ СУМКА — ВЗЯТЬ</div><div class="bag" id="mgBag"></div></div>
<div class="mgb" id="mgPr"><i id="mgPrB" style="background:#7dff7d;width:0"></i></div>
<div id="mgSt"></div>
<button class="cl" id="mgCl">Закрыть (N)</button></div></div>`;
  document.body.appendChild(gui);
  const hand = document.createElement('div'); hand.id = 'medHand'; document.body.appendChild(hand);
  ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'wheel'].forEach(t => gui.addEventListener(t, e => e.stopPropagation()));
  gui.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); if (MED.hand) { MED.hand = null; say('Предмет убран в сумку'); render(); } });
  addEventListener('mousemove', e => { if (MED.open && MED.hand) { hand.style.left = e.clientX + 'px'; hand.style.top = e.clientY + 'px'; } });
  const say = t => { $$('mgSt').textContent = t || ''; };

  /* ---------- журнал ран ---------- */
  function addWound(part, side, sev, bleed, dmg, abs) {
    MED.wounds.push({ id: MED.nid++, part, side: part === 'head' || part === 'torso' ? 'c' : side, sev, bleed, dmg, abs, tx: '', jx: Math.random() * 1.4 - .7, jy: Math.random() * 1.4 - .7, t: T });
    if (MED.wounds.length > 14) { const i = MED.wounds.findIndex(w => !w.bleed); MED.wounds.splice(i >= 0 ? i : 0, 1); }
  }
  function partOf(z, h) {
    const side = Math.random() < .5 ? 'l' : 'r';
    if (h && typeof DEPf === 'function') {
      const sn = Math.sin(P.yaw), cs = Math.cos(P.yaw), lat = (h.x - P.x) * cs - (h.z - P.z) * sn, hh = h.y + DEPf(P);
      const low = P.crouch ? .5 : .66;
      const part = z === 2 ? 'head' : (z === 0 && hh < low) ? 'leg' : (z === 1 && Math.abs(lat) > .2) ? 'arm' : 'torso';
      return { part, side: lat > 0 ? 'r' : 'l' };
    }
    if (z === 2) return { part: 'head', side };
    if (z === 0) return { part: 'leg', side };
    return Math.random() < .2 ? { part: 'arm', side } : { part: 'torso', side };
  }
  const _dz = dmgZ;
  dmgZ = function (c, a, by, z, ex) {
    if (c !== P || !P.alive) return _dz(c, a, by, z, ex);
    const h = window.__hit, hp0 = P.hp, ar0 = P.ar || 0, bl0 = P.bleed || 0, fl0 = !!P.fallen;
    _dz(c, a, by, z, ex);
    if (P.fallen && !fl0 && P.tr && !MED.medUse) { P.tr = null; msg('РАНЕНИЕ В НОГУ — вы упали! N — открыть медицину'); }
    const dHp = Math.max(0, hp0 - P.hp), absorbed = (ar0 - (P.ar || 0)) > .5 || (dHp < 1.5 && a > 2);
    if (a < 1) return;
    const bled = (P.bleed || 0) > bl0;
    if (ex) {
      const n = clamp(1 + Math.floor(dHp / 18), 1, 4);
      for (let i = 0; i < n; i++) {
        const r = Math.random(), pt = r < .4 ? 'torso' : r < .7 ? 'leg' : r < .9 ? 'arm' : 'head';
        addWound(pt, Math.random() < .5 ? 'l' : 'r', dHp / n > 14 ? 'wound' : 'graze', bled && i === 0, Math.round(dHp / n), false);
      }
    } else {
      const { part, side } = partOf(z, h);
      const sev = dHp < 8 ? 'graze' : dHp < 22 ? 'wound' : 'severe';
      addWound(part, side, sev, bled || (part === 'leg' && P.fallen && !fl0), Math.round(dHp), absorbed && dHp < 8);
    }
    if (MED.act && dHp > 3) { MED.act = null; msg('Перевязка прервана попаданием'); }
    if (MED.open) render();
  };

  /* кровь в игре (P.bleed) ↔ раны в журнале */
  function syncBleed() {
    const bl = MED.wounds.filter(w => w.bleed);
    if ((P.bleed || 0) <= 0) { bl.forEach(w => { w.bleed = false; w.tx = w.tx || (MED.medUse ? 'medkit' : 'stopped'); }); return; }
    if (bl.length > P.bleed) { bl.slice(0, bl.length - P.bleed).forEach(w => { w.bleed = false; w.tx = w.tx || 'stopped'; }); }
    else for (let i = bl.length; i < P.bleed; i++) addWound('torso', 'c', 'wound', true, 0, false);
  }

  /* ---------- открыть / закрыть ---------- */
  function canOpen() { return typeof running !== 'undefined' && running && P.alive && !P.down && P.cap <= 0 && !drPl && !(window.NET && NET.cap); }
  function openMed() {
    if (!canOpen()) return false;
    MED.open = true; MED.hand = null; gui.style.display = 'flex';
    try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
    paused = false; $$('pause').style.display = 'none';
    say(P.fallen ? 'Нога прострелена — возьми ЖГУТ и нажми на рану на ноге.' : 'Возьми предмет из сумки, потом нажми на рану.');
    render(); return true;
  }
  function closeMed(relock) {
    if (!MED.open) return;
    MED.open = false; MED.hand = null; gui.style.display = 'none'; hand.style.display = 'none';
    if (relock !== false && running && P.alive) { try { renderer.domElement.requestPointerLock(); } catch (e) {} }
  }
  $$('mgCl').onclick = () => closeMed();

  MED.key = e => {
    if (MED.open) {
      if (e.code === 'KeyN' || e.code === 'Escape') { if (!e.repeat) closeMed(); return true; }
      if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') { take(['bandage', 'tourniquet', 'medkit'][+e.code.slice(5) - 1]); return true; }
      return false;
    }
    if (e.code === 'KeyX' && MED.act) { MED.act = null; msg('Перевязка прервана'); return false; }
    if (e.code === 'KeyN' && !e.repeat && typeof paused !== 'undefined' && !paused) return openMed();
    return false;
  };
  MED.ready = true;

  /* ---------- ВЗЯТЬ предмет / применить ---------- */
  function take(k) {
    if (MED.act || P.tq || P.tr) { say('Сейчас идёт лечение — дождись окончания.'); return; }
    if (MED.hand === k) { MED.hand = null; say('Предмет убран в сумку'); render(); return; }
    if (cnt(k) <= 0) { say(ITEMS[k].n + ': не осталось.'); return; }
    MED.hand = k; hand.innerHTML = ICON[k]; hand.style.display = 'block';
    say('В руке: ' + ITEMS[k].n + '. ' + (k === 'medkit' ? 'Нажми на тело или любую рану.' : 'Теперь нажми на рану.'));
    render();
  }
  function applyTo(w) {
    const k = MED.hand;
    if (!k) { say('Сначала ВОЗЬМИ предмет из сумки — нажми на бинт, жгут или аптечку.'); return; }
    if (MED.act || P.tq || P.tr) { say('Сейчас идёт лечение.'); return; }
    if (cnt(k) <= 0) { say('Предмет закончился.'); MED.hand = null; render(); return; }
    if (k === 'medkit') {
      P.tr = { t: ITEMS.medkit.t, T: ITEMS.medkit.t, tg: null }; MED.medUse = true; MED.hand = null;
      say('Обрабатываете раны аптечкой… не двигайтесь.'); render(); return;
    }
    if (!w) { say('Нажми именно на рану (красная/оранжевая точка или строка в списке).'); return; }
    if (!w.bleed) { say('Эта рана не кровоточит — лечить её нечем и не нужно.'); return; }
    if (k === 'bandage') {
      if (w.part === 'leg' && P.fallen) { say('Нога прострелена — бинта мало, нужен ЖГУТ.'); return; }
      MED.act = { k, w, t: ITEMS.bandage.t, T: ITEMS.bandage.t }; MED.hand = null; say('Накладываете повязку… не двигайтесь.');
    } else if (k === 'tourniquet') {
      if (w.part !== 'arm' && w.part !== 'leg') { say('Жгут накладывают только на руку или ногу. Для тела и головы возьми БИНТ.'); return; }
      const T0 = P.fallen ? 6 : 5; P.tq = { t: T0, T: T0 }; MED.tqW = w; MED.tqSeen = true; MED.hand = null;
      say('Накладываете жгут… не двигайтесь.');
    }
    hand.style.display = 'none'; render();
  }

  function render() {
    if (!MED.open) return;
    const worst = {};
    for (const w of MED.wounds) {
      const k = pkey(w), r = w.bleed ? 4 : w.sev === 'severe' ? 3 : w.sev === 'wound' ? 2 : 1;
      if (!worst[k] || r > worst[k].r) worst[k] = { r, c: w.bleed ? 'b' : w.sev === 'severe' ? 's' : w.sev === 'wound' ? 'w' : 'g' };
    }
    gui.querySelectorAll('.bp').forEach(el => { const k = el.dataset.k, v = worst[k]; el.setAttribute('class', 'bp' + (v ? ' ' + v.c : '')); });
    if (P.fallen) { const e = gui.querySelector('[data-k="leg-' + (P.legS || 'l') + '"]'); if (e) e.setAttribute('class', 'bp s'); }
    let mk = '';
    for (const w of MED.wounds) {
      const p = PART[pkey(w)]; if (!p) continue;
      const x = p.cx + w.jx * p.w, y = p.cy + w.jy * p.h;
      mk += `<g class="mk" data-id="${w.id}">${w.bleed ? `<circle class="o" cx="${x}" cy="${y}" r="9"/>` : ''}<circle cx="${x}" cy="${y}" r="8" fill="${w.bleed ? '#ff2a2a' : SEVC[w.sev]}" stroke="#000" stroke-width="2"/>${w.tx ? `<text x="${x}" y="${y + 4}" fill="#fff" font-size="12" text-anchor="middle" font-weight="700">✓</text>` : ''}</g>`;
    }
    $$('mgMarks').innerHTML = mk;
    $$('mgHp').textContent = Math.max(0, Math.round(P.hp)); $$('mgHpB').style.width = clamp(P.hp, 0, 100) + '%';
    $$('mgAr').textContent = Math.round(P.ar || 0); $$('mgArB').style.width = clamp((P.ar || 0) * 2, 0, 100) + '%';
    const ch = [];
    if (P.bleed > 0) ch.push(['r', '🩸 Кровотечение ×' + P.bleed]);
    if (P.fallen) ch.push(['r', '🦵 Нога прострелена — не встать без жгута']); else if (P.limp > 0) ch.push(['', '🦵 Хромота ' + Math.ceil(P.limp) + ' с']);
    if (P.armT > 0) ch.push(['r', '💪 Рука ранена — прицел плывёт']);
    ch.push(['', P.hm ? '🪖 Каска есть' : '🪖 Каски нет']);
    if (!ch.some(c => c[0] === 'r')) ch.push(['', '✔ Опасных кровотечений нет']);
    $$('mgChips').innerHTML = ch.map(c => `<span class="chip ${c[0]}">${c[1]}</span>`).join('');
    const rows = MED.wounds.slice().reverse().map(w => {
      const nm = PART[pkey(w)].n;
      const st = w.bleed ? '🩸 кровоточит' : w.tx ? '✔ ' + TXN[w.tx] : w.abs ? 'смягчено бронёй' : 'не кровоточит';
      return `<div class="wr" data-id="${w.id}"><i style="background:${w.bleed ? '#ff2a2a' : SEVC[w.sev]}"></i><div><b>${nm}</b> — ${SEV[w.sev]}${w.dmg ? ' · −' + w.dmg + ' HP' : ''}<div class="t">${st}</div></div></div>`;
    });
    $$('mgWl').innerHTML = rows.join('') || '<div style="opacity:.6;font-size:13px;padding:6px">Попаданий нет. Вы целы.</div>';
    $$('mgBag').innerHTML = ['bandage', 'tourniquet', 'medkit'].map((k, i) =>
      `<div class="it ${MED.hand === k ? 'hd' : ''} ${cnt(k) <= 0 ? 'no' : ''}" data-k="${k}"><span class="k">${i + 1}</span><span class="c">×${cnt(k)}</span>${ICON[k]}<b>${ITEMS[k].n}</b><div style="opacity:.65;font-size:10.5px">${ITEMS[k].t} с</div><div class="tk">В РУКЕ</div></div>`).join('');
    updProgress();
  }
  function updProgress() {
    let p = -1, lab = '';
    if (MED.act) { p = 1 - MED.act.t / MED.act.T; lab = 'Перевязка'; }
    else if (P.tq) { p = 1 - P.tq.t / P.tq.T; lab = 'Жгут'; }
    else if (P.tr) { p = 1 - P.tr.t / P.tr.T; lab = 'Аптечка'; }
    const bar = $$('mgPr'); bar.style.display = p >= 0 ? 'block' : 'none';
    if (p >= 0) { $$('mgPrB').style.width = clamp(p, 0, 1) * 100 + '%'; }
  }

  gui.addEventListener('click', e => {
    e.stopPropagation();
    const it = e.target.closest('.it'); if (it) { take(it.dataset.k); return; }
    const mk = e.target.closest('.mk,.wr');
    if (mk) { applyTo(MED.wounds.find(w => w.id === +mk.dataset.id)); return; }
    const bp = e.target.closest('.bp');
    if (bp) {
      const k = bp.dataset.k, L = MED.wounds.filter(w => pkey(w) === k);
      if (MED.hand === 'medkit') { applyTo(null); return; }
      if (!L.length) { say('На этой части тела ран нет.'); return; }
      applyTo(L.find(w => w.bleed) || L[L.length - 1]);
    }
  });

  /* ---------- каждый кадр ---------- */
  const _pu = playerUpdate;
  playerUpdate = function (dt) {
    if (MED.open) {
      keys.KeyW = keys.KeyA = keys.KeyS = keys.KeyD = keys.Space = keys.ShiftLeft = false; mouseDown = false; rmb = false; paused = false;
      if (!P.alive || P.down || P.cap > 0 || drPl) closeMed(false);
    }
    const r = _pu(dt);
    // жгут: определяем, чем закончилось
    if (MED.tqW) {
      if (P.tq) MED.tqSeen = true;
      else if (MED.tqSeen || !P.alive) {
        const w = MED.tqW; MED.tqW = null;
        if (P.alive && (P.bleed || 0) === 0) {
          P.tqk = Math.max(0, (P.tqk || 0) - 1); w.bleed = false; w.tx = 'tourniquet';
          const rem = MED.wounds.filter(x => x.bleed && x !== w).length; if (rem > 0) P.bleed = Math.min(3, rem);
          msg('Жгут наложен' + (rem > 0 ? ' — остальные раны ещё кровоточат' : ''));
        }
      }
    }
    if (MED.medUse && !P.tr) {
      if ((P.bleed || 0) === 0 && P.alive) { MED.wounds.forEach(w => { if (w.bleed) { w.bleed = false; w.tx = 'medkit'; } }); }
      MED.medUse = false;
    }
    // повязка
    if (MED.act) {
      const a = MED.act, mv = !MED.open && (keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD || mouseDown);
      if (!P.alive || P.down || mv) { MED.act = null; if (P.alive) msg('Перевязка прервана'); }
      else {
        a.t -= dt;
        if (a.t <= 0) {
          MED.act = null; P.bnd = Math.max(0, (P.bnd || 0) - 1);
          if (a.w.bleed) { a.w.bleed = false; a.w.tx = 'bandage'; P.bleed = Math.max(0, (P.bleed || 0) - 1); P.hp = Math.min(100, P.hp + 5); msg('Рана перевязана, кровь остановлена'); }
        }
      }
    }
    if (P.alive) syncBleed();
    if (MED.act) $$('mdb').style.width = (1 - MED.act.t / MED.act.T) * 100 + '%';
    if (!MED.act && !P.tq && !P.tr) $$('mdb').style.width = '0';
    $$('mdt').textContent = (P.bleed ? `🩸 Кровотечение ×${P.bleed} · ` : '') + `🩹 ${P.bnd || 0}  🪢 ${P.tqk || 0}  💊 ${P.med || 0}  (N — медицина)`;
    return r;
  };

  const _sp = spawnP;
  spawnP = function () {
    _sp(); MED.wounds = []; MED.act = null; MED.tqW = null; MED.medUse = false; MED.hand = null; P.bnd = 4; P.tqk = 2;
    closeMed(false);
  };
  P.bnd = P.bnd == null ? 4 : P.bnd; P.tqk = P.tqk == null ? 2 : P.tqk;

  /* пока окно открыто — игра не уходит в паузу при потере захвата мыши */
  const _pm = pauseMenu;
  pauseMenu = function () { if (MED.open) return; return _pm(); };
  document.addEventListener('pointerlockchange', () => { if (MED.open) { paused = false; $$('pause').style.display = 'none'; } });
  setInterval(() => {
    if (MED.open) { paused = false; $$('pause').style.display = 'none'; if ($$('menu').style.display !== 'none') $$('menu').style.display = 'none'; render(); }
  }, 120);
  console.log('[Dummy Wars] медицина (N) загружена');
}
})();
