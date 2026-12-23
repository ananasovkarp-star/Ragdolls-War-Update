/* ===== DUMMY WARS — ИНВЕНТАРЬ (граната, рация) + ГОЛОСОВОЙ ЧАТ =====
 * Слоты: 1 — оружие · 2 — нож · 3 — граната · 4 — рация · 5 — установка «Лютый» (оператор, мод) · V — FPV-дрон.
 * Голос: клавиша микрофона настраивается (кнопка «🎙 Голос и рация» в меню / на паузе).
 *   • рация В РУКАХ (слот 4) + микрофон → тебя слышит вся твоя команда (через рацию);
 *   • без рации → тебя слышат только те, кто рядом (чем ближе — тем громче).
 * Связь голоса — WebRTC (PeerJS) между всеми игроками комнаты, только в онлайн-режиме. */
(() => {
'use strict';
if (typeof P === 'undefined' || typeof cam === 'undefined' || typeof scene === 'undefined') return;

/* ---------- настройки ---------- */
const LS = 'dw_voice_v1';
const cfg = { key: 'KeyI', mode: 'hold', vol: 1 };
try { Object.assign(cfg, JSON.parse(localStorage.getItem(LS) || '{}')); } catch (e) {}
const saveCfg = () => { try { localStorage.setItem(LS, JSON.stringify(cfg)); } catch (e) {} };
const RESERVED = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyV', 'KeyR', 'KeyC', 'KeyG', 'KeyF', 'KeyH', 'KeyT', 'KeyK', 'KeyN', 'KeyZ', 'KeyB', 'KeyX', 'KeyE', 'KeyJ', 'KeyL', 'KeyM', 'KeyU', 'KeyY', 'KeyP', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Escape', 'Enter', 'Tab']);
const label = c => {
  if (/^Key/.test(c)) return c.slice(3);
  if (/^Digit/.test(c)) return c.slice(5);
  if (c === 'Mouse1') return 'Колесо (СКМ)';
  if (/^Mouse/.test(c)) return 'Мышь ' + (+c.slice(5) + 1);
  return ({ CapsLock: 'Caps Lock', AltLeft: 'Alt (лев.)', ControlLeft: 'Ctrl (лев.)', Backquote: '~', Backslash: '\\', KeyP: 'P' })[c] || c;
};

/* ---------- состояние ---------- */
let held = null;               // null | 'gren' | 'radio' | 'lyu'
/* API для модов (mods/lyutyi.js): предмет в руках и дополнительные слоты хотбара */
window.__INVX = window.__INVX || { slots: [] };
Object.defineProperty(window.__INVX, 'held', { get: () => held, set: v => { held = v; }, configurable: true });
let tx = false;                // микрофон нажат
let lastSent = '';             // что последним отправили остальным
let micErr = '', micOK = false;
const isOnline = () => !!(window.NET && NET.on && NET.peer);
const okU = () => running && !paused && P.alive && !P.down && P.cap <= 0 && !drPl && !P.bike;
const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
const knife = () => !!(window.__K && __K.is());
const toGun = () => { held = null; };

/* ---------- 3D-модели в руках ---------- */
const skin = new THREE.MeshStandardMaterial({ color: 0xd9a47c, roughness: .8 });
const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); return m; };
const box = (w, h, d, mat, x, y, z) => { const m = mk(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
const sleeve = () => { const g = new THREE.Group(); const s = box(.085, .085, .42, (typeof slv !== 'undefined' ? slv : new THREE.MeshStandardMaterial({ color: 0x556644 })), 0, -.05, .26); s.rotation.x = -.22; g.add(s); g.add(box(.075, .06, .1, skin, 0, -.02, .03)); return g; };

const grenG = new THREE.Group();
{
  const olive = new THREE.MeshStandardMaterial({ color: 0x3b4630, roughness: .55, metalness: .3 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x777b78, roughness: .35, metalness: .85 });
  const body = mk(new THREE.SphereGeometry(.046, 14, 10), olive); body.scale.set(1, 1.28, 1); grenG.add(body);
  for (let i = -2; i <= 2; i++) { const r = mk(new THREE.TorusGeometry(.0455 * Math.sqrt(1 - Math.pow(i * .27, 2)) , .0035, 6, 18), new THREE.MeshStandardMaterial({ color: 0x242b1d, roughness: .8 })); r.rotation.x = Math.PI / 2; r.position.y = i * .0165; grenG.add(r); }
  const top = mk(new THREE.CylinderGeometry(.017, .02, .03, 10), steel); top.position.y = .064; grenG.add(top);
  const lev = box(.012, .075, .008, steel, .028, .035, 0); lev.rotation.z = -.12; grenG.add(lev);
  const ring = mk(new THREE.TorusGeometry(.016, .0028, 6, 14), new THREE.MeshStandardMaterial({ color: 0xb8a24a, metalness: .8, roughness: .3 })); ring.position.set(-.012, .08, 0); grenG.add(ring);
  const hand = sleeve(); hand.position.set(.025, -.07, .04); hand.rotation.set(.1, -.2, .05); grenG.add(hand);
  grenG.visible = false; cam.add(grenG);
}
const radG = new THREE.Group(); let led;
{
  const blk = new THREE.MeshStandardMaterial({ color: 0x1c201b, roughness: .6, metalness: .2 });
  const dk = new THREE.MeshStandardMaterial({ color: 0x0c0e0b, roughness: .7 });
  radG.add(box(.058, .125, .032, blk, 0, 0, 0));
  radG.add(box(.044, .038, .004, dk, 0, .018, -.018));
  for (let i = 0; i < 4; i++) radG.add(box(.034, .002, .002, new THREE.MeshStandardMaterial({ color: 0x555a55 }), 0, .008 + i * .008, -.0205));
  radG.add(box(.05, .028, .004, new THREE.MeshStandardMaterial({ color: 0x28331f, roughness: .5 }), 0, -.035, -.018));
  const ant = mk(new THREE.CylinderGeometry(.0042, .0055, .17, 8), dk); ant.position.set(-.02, .145, 0); ant.rotation.z = .03; radG.add(ant);
  const kn = mk(new THREE.CylinderGeometry(.0105, .0105, .016, 10), dk); kn.position.set(.017, .072, 0); radG.add(kn);
  radG.add(box(.012, .036, .012, dk, -.035, .01, -.004));
  led = new THREE.Mesh(new THREE.SphereGeometry(.0042, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1c3a22 })); led.position.set(-.014, .056, -.019); radG.add(led);
  const hand = sleeve(); hand.position.set(.002, -.12, .02); hand.rotation.set(.35, 0, 0); radG.add(hand);
  radG.visible = false; cam.add(radG);
}

/* ---------- бросок гранаты из руки ---------- */
let gt = 0, gThrown = false;
function throwNow() {
  if (P.gn <= 0) return;
  P.gn--; cam.updateMatrixWorld();
  const d = new THREE.Vector3(); cam.getWorldDirection(d);
  throwG(cam.position.x + d.x * .5, cam.position.y - .1, cam.position.z + d.z * .5, d.x * 17, d.y * 17 + 3, d.z * 17, P);
}
addEventListener('mousedown', e => {
  if (e.button !== 0 || held !== 'gren' || !okU() || gt > 0 || P.gn <= 0 || !document.pointerLockElement) return;
  gt = .42; gThrown = false;
}, true);

/* ---------- переключение предметов ---------- */
function select(slot) {
  if (!okU()) return;
  if (slot === 1) { toGun(); if (knife()) __K.set(false); }
  else if (slot === 2) { toGun(); }                      // нож включает штатный обработчик (Digit2)
  else if (slot === 3) {
    if (P.gn <= 0) { msg('Гранат нет'); return; }
    if (knife()) __K.set(false);
    held = held === 'gren' ? null : 'gren'; if (held) msg('ГРАНАТА: ЛКМ — бросок (или Q)');
  } else if (slot === 4) {
    if (knife()) __K.set(false);
    held = held === 'radio' ? null : 'radio';
    if (held) msg(isOnline() ? `РАЦИЯ: зажми ${label(cfg.key)} — говорит вся команда` : 'РАЦИЯ: голос работает в онлайн-режиме');
    else msg('Рация убрана — голос слышат только рядом');
  }
}
addEventListener('keydown', e => {
  if (typing() || e.repeat) return;
  if (e.code === 'Digit1') { if (okU()) toGun(); }
  else if (e.code === 'Digit2') { if (okU()) toGun(); }
  else if (e.code === 'Digit3') select(3);
  else if (e.code === 'Digit4') select(4);
});

/* ---------- плеер: блокировка стрельбы, анимации, скрытие оружия ---------- */
const _pu = playerUpdate;
let wasH = false;
playerUpdate = function (dt) {
  const hh = !!(held && okU());
  if (hh) { P.cool = 9; rmb = false; } else if (wasH) P.cool = .2;
  wasH = hh;
  if (!P.alive) { held = null; if (tx) setTx(false); }
  _pu(dt);
  try { inv.textContent = `${P.hm ? 'Каска ✓' : 'Каска ✗'} · F — пленить раненого · 3 граната · 4 рация`; } catch (e) {}
  if (held === 'gren' && P.gn <= 0 && gt <= 0) { toGun(); msg('Гранаты закончились'); }
  if (gt > 0) { gt -= dt; const k = 1 - gt / .42; if (!gThrown && k > .55) { gThrown = true; throwNow(); } }
  voiceTick(dt);
};
const _uw = updWeapon;
updWeapon = function (dt) {
  _uw(dt);
  const show = held && okU() && P.hu < .2 && !P.surr;
  if (held) { try { wm.ak47.visible = wm.ak74.visible = wm.ar15.visible = false; } catch (e) {} }
  try { spot.visible = !held; } catch (e) {}
  grenG.visible = !!show && held === 'gren' && !(gThrown && gt > 0);
  radG.visible = !!show && held === 'radio';
  if (grenG.visible) {
    const bob = Math.sin(T * 1.8) * .004 + (P.ads ? 0 : 0);
    if (gt > 0) {
      const k = 1 - gt / .42, w = k < .5 ? k / .5 : 1, f = k < .5 ? 0 : (k - .5) / .5;
      grenG.position.set(.22 + .06 * w - .1 * f, -.2 + .1 * w - .02 * f, -.42 + .14 * w - .3 * f);
      grenG.rotation.set(.5 * w - .9 * f, .2, -.3 * w);
    } else { grenG.position.set(.22, -.21 + bob, -.42); grenG.rotation.set(.1, .15, -.12); }
  }
  if (radG.visible) {
    const kk = txR() ? 1 : 0; radK += (kk - radK) * Math.min(1, dt * 9);
    radG.position.set(.2 - .13 * radK, -.2 + .11 * radK + Math.sin(T * 1.5) * .003, -.4 + .09 * radK);
    radG.rotation.set(-.2 - .25 * radK, .35 - .4 * radK, .12 - .12 * radK);
    led.material.color.setHex(txR() ? 0xff3b2e : (Math.sin(T * 3) > .6 ? 0x33ff55 : 0x1c3a22));
  }
};
let radK = 0;

/* ---------- HUD: хотбар ---------- */
const st = document.createElement('style');
st.textContent = `#hbar{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);display:none;gap:6px;z-index:5;pointer-events:none;font-family:system-ui,sans-serif}
#hbar .sl{min-width:78px;padding:5px 8px 6px;background:#000a;border:2px solid #fff3;border-radius:4px;color:#ddd;text-align:center;font-size:12px;line-height:1.25;text-shadow:0 1px 2px #000}
#hbar .sl b{display:block;font-size:20px;line-height:1.1}
#hbar .sl i{position:absolute;margin:-14px 0 0 -6px;font:700 11px monospace;color:#ffb840;font-style:normal}
#hbar .sl.on{border-color:#ffb840;background:#2a2008cc;color:#fff;box-shadow:0 0 10px #ffb84066}
#hbar .sl.off{opacity:.38}
#vcHud{position:fixed;left:14px;top:46%;z-index:5;pointer-events:none;font:600 14px system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000;display:none;line-height:1.7}
#vcHud .me{padding:4px 10px;border-radius:4px;background:#000b;border-left:4px solid #ffb840;margin-bottom:4px}
#vcHud .me.r{border-color:#4cff7a}#vcHud .me.e{border-color:#ff5a4a}
#vcHud .o{padding:2px 10px;border-radius:3px;background:#000a;border-left:3px solid #888}
#vcHud .o.r{border-color:#4cff7a}
#vcSet{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:#000b;font-family:system-ui,sans-serif}
#vcSet .box{background:#1b1713;border:1px solid #ffb84066;border-radius:6px;padding:20px 24px;min-width:340px;max-width:460px;color:#eee;font-size:15px}
#vcSet h3{margin:0 0 12px;font:700 15px monospace;letter-spacing:3px;color:#ffb840}
#vcSet .row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:10px 0}
#vcSet button,.vcbtn{font:600 14px system-ui;padding:8px 14px;border-radius:3px;border:2px solid #6a5a46;background:#2a231b;color:#fff;cursor:pointer}
#vcSet button:hover,.vcbtn:hover{border-color:#ffb840}
#vcSet select,#vcSet input[type=range]{font:600 14px system-ui;background:#2a231b;color:#fff;border:2px solid #4a4036;border-radius:3px;padding:5px}
#vcMeter{height:8px;background:#333;border-radius:4px;overflow:hidden;flex:1}#vcMeter div{height:100%;width:0;background:#4cff7a}
#vcSet .hint{font-size:12px;color:#aaa;line-height:1.5;margin-top:8px}`;
document.head.appendChild(st);
const hbar = document.createElement('div'); hbar.id = 'hbar'; document.body.appendChild(hbar);
const vcHud = document.createElement('div'); vcHud.id = 'vcHud'; document.body.appendChild(vcHud);
let hbHtml = '';
function drawBar() {
  const on = running && !paused && P.alive;
  hbar.style.display = on ? 'flex' : 'none';
  if (!on) { vcHud.style.display = 'none'; return; }
  const sel = (drPl && drPl.lyu) ? 5 : drPl ? 'V' : knife() ? 2 : held === 'gren' ? 3 : held === 'radio' ? 4 : held === 'lyu' ? 5 : 1;
  const wn = (typeof WP !== 'undefined' && WP[wpn]) ? WP[wpn].n : 'Оружие';
  const S = [[1, '🔫', wn, '', 1], [2, '🔪', 'Нож', '', 1], [3, '🧨', 'Граната', '×' + P.gn, P.gn > 0], [4, '📻', 'Рация', label(cfg.key), 1]];
  try { for (const f of (window.__INVX && __INVX.slots) || []) { const x = f(); if (x) S.push(x); } } catch (e) {}
  S.push(['V', '🛸', 'FPV', '×' + P.fpv, P.fpv > 0]);
  const h = S.map(([k, ic, n, c, ok]) => `<div class="sl${k === sel ? ' on' : ''}${ok ? '' : ' off'}"><i>${k}</i><b>${ic}</b>${n}${c ? ' <span style="color:#ffcf6a">' + c + '</span>' : ''}</div>`).join('');
  if (h !== hbHtml) { hbHtml = h; hbar.innerHTML = h; }
}
setInterval(drawBar, 120);

/* ================== ГОЛОС ================== */
let vac = null, vdest = null, micGain = null, master = null, micStream = null, micAn = null, noiseBuf = null;
const R = new Map();           // id игрока → { nodes..., on, r, call }
const pend = new Set();
const txR = () => tx && held === 'radio';
function getVac() {
  if (vac) return vac;
  vac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  vdest = vac.createMediaStreamDestination();
  micGain = vac.createGain(); micGain.gain.value = 0; micGain.connect(vdest);
  master = vac.createGain(); master.gain.value = cfg.vol; master.connect(vac.destination);
  noiseBuf = vac.createBuffer(1, vac.sampleRate * .2, vac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return vac;
}
const wake = () => { try { vac && vac.state === 'suspended' && vac.resume(); } catch (e) {} };
addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
async function ensureMic() {
  if (micStream) return true;
  getVac(); wake();
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const src = vac.createMediaStreamSource(micStream);
    src.connect(micGain);
    micAn = vac.createAnalyser(); micAn.fftSize = 512; src.connect(micAn);
    micOK = true; micErr = ''; return true;
  } catch (e) { micErr = 'Нет доступа к микрофону'; micOK = false; return false; }
}
function blip(kind) {           // щелчок рации «кшш»
  try {
    getVac(); if (vac.state !== 'running') return;
    const t = vac.currentTime, s = vac.createBufferSource(), f = vac.createBiquadFilter(), g = vac.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = kind ? 2200 : 1500; f.Q.value = 1.1;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.16, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + (kind ? .11 : .17));
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + .2);
  } catch (e) {}
}
function setTx(on) {
  if (on === tx) return;
  if (on && !P.alive) return;
  tx = on;
  if (on) { ensureMic().then(() => { if (!micOK) msg('Микрофон недоступен — разреши доступ в браузере'); }); }
  getVac(); wake();
  micGain.gain.setTargetAtTime(on ? 1 : 0, vac.currentTime, .015);
  if (held === 'radio') blip(on);
  sendState(true);
}
function sendState(force) {
  const s = (tx ? 1 : 0) + ':' + (txR() ? 1 : 0);
  if (!force && s === lastSent) return;
  lastSent = s;
  if (isOnline()) NET.send({ t: 'vs', on: tx ? 1 : 0, r: txR() ? 1 : 0 });
}
/* клавиша / кнопка мыши микрофона */
let rebind = null;
const bindMatch = c => c === cfg.key;
addEventListener('keydown', e => {
  if (rebind) return;
  if (typing() || e.repeat || !bindMatch(e.code)) return;
  if (!running || paused) return;
  if (cfg.mode === 'toggle') setTx(!tx); else setTx(true);
}, true);
addEventListener('keyup', e => { if (!rebind && bindMatch(e.code) && cfg.mode !== 'toggle') setTx(false); }, true);
addEventListener('mousedown', e => { if (rebind || e.button < 1) return; const c = 'Mouse' + e.button; if (bindMatch(c) && running && !paused) { e.preventDefault(); if (cfg.mode === 'toggle') setTx(!tx); else setTx(true); } }, true);
addEventListener('mouseup', e => { if (!rebind && e.button >= 1 && bindMatch('Mouse' + e.button) && cfg.mode !== 'toggle') setTx(false); }, true);
addEventListener('blur', () => { if (cfg.mode !== 'toggle') setTx(false); });

/* ---------- удалённые игроки ---------- */
const satCurve = (() => { const n = 256, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = Math.tanh(x * 2.6) * .85; } return c; })();
function addRemote(id, stream, call) {
  const old = R.get(id); if (old) dropRemote(id);
  getVac();
  const a = new Audio(); a.srcObject = stream; a.muted = true; a.play().catch(() => {});   // чтобы Chrome «качал» поток
  const src = vac.createMediaStreamSource(stream);
  const hp = vac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 130;
  const rb = vac.createBiquadFilter(); rb.type = 'bandpass'; rb.frequency.value = 1500; rb.Q.value = .5;
  const rs = vac.createWaveShaper(); rs.curve = satCurve;
  const rg = vac.createGain(); rg.gain.value = 0;
  const lp = vac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000;
  const pn = vac.createStereoPanner ? vac.createStereoPanner() : null;
  const pg = vac.createGain(); pg.gain.value = 0;
  src.connect(hp); hp.connect(rb); rb.connect(rs); rs.connect(rg); rg.connect(master);
  hp.connect(lp); if (pn) { lp.connect(pn); pn.connect(pg); } else lp.connect(pg); pg.connect(master);
  R.set(id, { id, a, src, hp, rb, rs, rg, lp, pn, pg, call, on: 0, r: 0, wasR: 0 });
}
function dropRemote(id) {
  const r = R.get(id); if (!r) return;
  try { r.a.pause(); r.a.srcObject = null; } catch (e) {}
  for (const k of ['src', 'hp', 'rb', 'rs', 'rg', 'lp', 'pn', 'pg']) try { r[k] && r[k].disconnect(); } catch (e) {}
  try { r.call && r.call.close(); } catch (e) {}
  R.delete(id);
}
let hooked = null;
function netSync() {
  if (!isOnline()) { if (R.size) for (const id of [...R.keys()]) dropRemote(id); pend.clear(); hooked = null; return; }
  const peer = NET.peer;
  if (typeof peer.call !== 'function') return;   // тестовый #local-режим без голоса
  if (hooked !== peer) {
    hooked = peer; for (const id of [...R.keys()]) dropRemote(id);
    peer.on('call', call => {
      getVac();
      call.answer(vdest.stream);
      const bind = n => {
        const pl = (NET.players || []).find(p => p.pid === call.peer);
        if (!pl) { if (n < 10) setTimeout(() => bind(n + 1), 400); else try { call.close(); } catch (e) {} return; }
        call.on('stream', s => addRemote(pl.id, s, call));
        call.on('close', () => dropRemote(pl.id));
        call.on('error', () => dropRemote(pl.id));
        if (call.remoteStream) addRemote(pl.id, call.remoteStream, call);
      };
      bind(0);
    });
  }
  const ids = new Set((NET.players || []).map(p => p.id));
  for (const id of [...R.keys()]) if (!ids.has(id)) dropRemote(id);
  for (const pl of NET.players || []) {
    if (pl.id === NET.id || !pl.pid || R.has(pl.id) || pend.has(pl.id)) continue;
    if (NET.id < pl.id) {                       // звонит тот, у кого id меньше — без дублей
      getVac();
      const call = peer.call(pl.pid, vdest.stream);
      if (!call) continue;
      pend.add(pl.id);
      const done = () => pend.delete(pl.id);
      call.on('stream', s => { done(); addRemote(pl.id, s, call); });
      call.on('close', () => { done(); dropRemote(pl.id); });
      call.on('error', () => { done(); dropRemote(pl.id); });
      setTimeout(done, 12000);
    }
  }
}
setInterval(netSync, 1000);
window.VOICE_NET = { onState(m) { const r = R.get(m.id); if (r) { r.on = m.on | 0; r.r = m.r | 0; } else { (VOICE_NET.pre = VOICE_NET.pre || {})[m.id] = { on: m.on | 0, r: m.r | 0 }; } } };

/* ---------- громкость / расстояние / HUD ---------- */
const RANGE = 32;
function voiceTick(dt) {
  if (!running) return;
  // состояние рации поменялось — сообщить остальным
  sendState(false);
  if (!isOnline()) { renderHud([]); return; }
  const myTeam = (NET.players.find(p => p.id === NET.id) || {}).team;
  const yaw = P.yaw, rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const talk = [];
  for (const [id, r] of R) {
    if (VOICE_NET.pre && VOICE_NET.pre[id]) { r.on = VOICE_NET.pre[id].on; r.r = VOICE_NET.pre[id].r; delete VOICE_NET.pre[id]; }
    const pl = NET.players.find(p => p.id === id); if (!pl) continue;
    const same = pl.team === myTeam;
    let rgT = 0, pgT = 0, pan = 0, lpF = 6000, mode = 0;
    if (r.on && r.r) {
      if (same) { rgT = 1.15; mode = 2; }                      // рация: слышит вся команда
    } else if (r.on) {
      const b = NET.proxy[id];
      if (b && b.alive !== false) {
        const dx = b.x - P.x, dz = b.z - P.z, d = Math.hypot(dx, dz);
        if (d < RANGE) { const q = 1 - d / RANGE; pgT = Math.pow(q, 1.6) * 1.5; lpF = 900 + 6100 * q; pan = d > .5 ? Math.max(-1, Math.min(1, (dx * rx + dz * rz) / d)) : 0; mode = 1; }
      }
    }
    const t = vac.currentTime, k = .05;
    r.rg.gain.setTargetAtTime(rgT, t, k); r.pg.gain.setTargetAtTime(pgT, t, k);
    r.lp.frequency.setTargetAtTime(lpF, t, k); if (r.pn) r.pn.pan.setTargetAtTime(pan, t, k);
    const nowR = mode === 2 ? 1 : 0; if (nowR !== r.wasR) { blip(nowR); r.wasR = nowR; }
    if (mode) talk.push({ n: pl.name, m: mode });
  }
  renderHud(talk);
}
let hudHtml = '';
function renderHud(talk) {
  let h = '';
  if (tx) {
    if (micErr) h += `<div class="me e">🎙 ${micErr}</div>`;
    else if (txR()) h += `<div class="me r">📻 РАЦИЯ → вся команда</div>`;
    else h += `<div class="me">🎙 Голос → только рядом${isOnline() ? '' : ' (онлайн)'}</div>`;
  }
  for (const t of talk) h += `<div class="o${t.m === 2 ? ' r' : ''}">${t.m === 2 ? '📻' : '🗣'} ${t.n.replace(/[<>&]/g, '')}</div>`;
  if (h !== hudHtml) { hudHtml = h; vcHud.innerHTML = h; }
  vcHud.style.display = h && running && !paused ? 'block' : 'none';
}

/* ---------- окно настроек ---------- */
const dlg = document.createElement('div'); dlg.id = 'vcSet';
dlg.innerHTML = `<div class="box"><h3>🎙 ГОЛОС И РАЦИЯ</h3>
<div class="row"><span>Клавиша микрофона</span><button id="vcKey"></button></div>
<div class="row"><span>Режим</span><select id="vcMode"><option value="hold">Держать</option><option value="toggle">Переключатель</option></select></div>
<div class="row"><span>Громкость других</span><input id="vcVol" type="range" min="0" max="2" step=".05"></div>
<div class="row"><button id="vcTest">Проверить микрофон</button><div id="vcMeter"><div></div></div></div>
<div class="hint">Рация в руках (слот 4) + микрофон — тебя слышит вся команда через рацию.<br>Без рации — только игроки рядом (до ~32 м, чем ближе, тем громче).<br>Голос работает в онлайн-комнате. Клавишей может быть и кнопка мыши (колесо, боковые).</div>
<div class="row" style="justify-content:flex-end"><button id="vcClose">Готово</button></div></div>`;
document.body.appendChild(dlg);
const $d = id => dlg.querySelector('#' + id);
const refresh = () => { $d('vcKey').textContent = rebind ? 'Нажми клавишу… (Esc — отмена)' : label(cfg.key) + '  —  изменить'; $d('vcMode').value = cfg.mode; $d('vcVol').value = cfg.vol; };
let meterRaf = 0;
function meter() {
  if (dlg.style.display !== 'flex') { meterRaf = 0; return; }
  if (micAn) { const a = new Uint8Array(micAn.fftSize); micAn.getByteTimeDomainData(a); let m = 0; for (const v of a) m = Math.max(m, Math.abs(v - 128)); $d('vcMeter').firstChild.style.width = Math.min(100, m / 90 * 100) + '%'; }
  meterRaf = requestAnimationFrame(meter);
}
function openDlg() { refresh(); dlg.style.display = 'flex'; if (document.pointerLockElement) document.exitPointerLock(); if (!meterRaf) meter(); }
function closeDlg() { dlg.style.display = 'none'; rebind = null; }
function finishBind(code) {
  if (RESERVED.has(code)) { msg('Эта клавиша занята игрой — выбери другую'); rebind = null; refresh(); return; }
  cfg.key = code; saveCfg(); rebind = null; refresh();
}
$d('vcKey').onclick = () => { rebind = true; refresh(); };
addEventListener('keydown', e => { if (!rebind) return; e.preventDefault(); e.stopPropagation(); if (e.code === 'Escape') { rebind = null; refresh(); return; } finishBind(e.code); }, true);
addEventListener('mousedown', e => { if (!rebind || e.button < 1) return; e.preventDefault(); e.stopPropagation(); finishBind('Mouse' + e.button); }, true);
$d('vcMode').onchange = e => { cfg.mode = e.target.value; saveCfg(); };
$d('vcVol').oninput = e => { cfg.vol = +e.target.value; saveCfg(); if (master) master.gain.value = cfg.vol; };
$d('vcTest').onclick = async () => { const ok = await ensureMic(); $d('vcTest').textContent = ok ? 'Микрофон работает ✓ — говори' : 'Нет доступа к микрофону ✗'; };
$d('vcClose').onclick = closeDlg;
dlg.addEventListener('click', e => { e.stopPropagation(); if (e.target === dlg) closeDlg(); });
dlg.addEventListener('mousedown', e => e.stopPropagation());

const mkBtn = (txt, css) => { const b = document.createElement('button'); b.className = 'vcbtn'; b.textContent = txt; b.style.cssText = css || ''; b.onclick = e => { e.stopPropagation(); e.preventDefault(); openDlg(); }; b.onmousedown = e => e.stopPropagation(); return b; };
try { const menu = document.getElementById('menu'), go = document.getElementById('go'); if (menu && go) { const w = document.createElement('div'); w.style.cssText = 'margin:8px 0'; w.appendChild(mkBtn('🎙 Голос и рация')); menu.insertBefore(w, go); } } catch (e) {}
try { const ps = document.getElementById('pause'); if (ps) { ps.appendChild(document.createElement('br')); ps.appendChild(mkBtn('🎙 Голос и рация', 'margin-top:14px')); } } catch (e) {}
})();
