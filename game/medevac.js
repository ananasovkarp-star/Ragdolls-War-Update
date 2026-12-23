/* Эвакуация раненых: боты тащат и перевязывают тебя; N — перевязаться самому; J — тащить своего; U — лечить своего */
(() => {
'use strict';
let res = null, self = 0, drag = null, treat = null;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const fit = c => c.alive && !c.down && !c.off && !c.pri && !c.sur && !c.fallen && !c.bike && c.team === P.team && !c.isPlayer && c.pts;
const hurtAlly = () => chars.filter(c => !c.isPlayer && c.alive && c.down && !c.off && !c.pri && c.team === P.team && dist(c, P) < 2.8).sort((a, b) => dist(a, P) - dist(b, P))[0];
function pose(b, dt) { b.g.visible = true; b.rag = false; b.dnT = 0; lie(b); for (let i = 0; i < 13; i++) b.pts[i].lerp(b.tp[i], Math.min(1, dt * 9)); renderBot(b); b.fs.visible = false; }
function getUp(hp, text) { P.down = false; P.surr = false; P.fallen = false; P.bleed = 0; P.hp = hp; P.capT = 0; P.grace = 2.5; P.limp = 20; P.crouch = false; res = null; self = 0; msg(text); }
const stop = () => { if (drag) drag.medBy = null; drag = null; };

addEventListener('keydown', e => {
  if (!running || paused || !P.alive || P.cap > 0 || e.repeat) return;
  if (P.down) {
    if (e.code === 'KeyN') { e.stopImmediatePropagation(); if (P.med <= 0) msg('Нет аптечек — ждите своих'); else if (!self) self = 7; }
    return;
  }
  if (e.code === 'KeyJ') {
    if (drag) { stop(); msg('Отпустили раненого'); return; }
    drag = hurtAlly() || null; treat = null;
    if (drag) { drag.medBy = P; msg('Тащите раненого (J — отпустить, U — лечить)'); } else msg('Рядом нет тяжело раненых своих');
  }
  if (e.code === 'KeyU') {
    const b = drag || hurtAlly();
    if (!b) msg('Лечить некого'); else if (P.med <= 0) msg('Нет аптечек'); else { stop(); b.medBy = P; treat = { b, t: 4 }; msg('Лечите бойца… не двигайтесь'); }
  }
}, true);

const _pu = playerUpdate;
playerUpdate = function (dt) {
  const x0 = P.x, z0 = P.z, hp0 = P.hp;
  _pu(dt);
  if (!P.alive || P.cap > 0) { res = null; self = 0; stop(); treat = null; return; }
  if (P.down) {
    stop(); treat = null;
    if (self > 0) {
      self -= dt; P.hp = Math.max(P.hp, hp0); P.capT = 0;
      if (keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD) { self = 0; msg('Перевязка прервана'); }
      else if (self <= 0) { P.med--; getUp(40, 'Вы перевязались и встали'); }
      else msg('Перевязываетесь… ' + Math.ceil(self) + ' с (не двигайтесь)');
      return;
    }
    if (res && (!fit(res.b) || res.b.tg && res.phase === 'go')) res = null;
    if (!res) { const b = bots.filter(c => fit(c) && dist(c, P) < 35).sort((a, c) => dist(a, P) - dist(c, P))[0]; if (b) res = { b, phase: 'go', t: 0 }; }
    if (res) { P.hp = Math.max(P.hp, hp0); if (dist(res.b, P) < 4) P.capT = 0; msg(res.phase === 'go' ? 'Свой боец бежит к вам! (N — перевязаться самому)' : res.phase === 'drag' ? 'Вас тащат в безопасное место' : 'Вас перевязывают…'); }
    else msg('Вы тяжело ранены · N — перевязаться самому');
    return;
  }
  res = null; self = 0;
  if (drag) {
    if (!drag.alive || !drag.down || drag.off || dist(drag, P) > 4) stop();
    else { P.x = x0 + (P.x - x0) * .55; P.z = z0 + (P.z - z0) * .55; }
  }
  if (treat) {
    const b = treat.b;
    if (!b.alive || !b.down || dist(b, P) > 3.4 || keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD) { b.medBy = null; treat = null; msg('Лечение прервано'); }
    else if ((treat.t -= dt) <= 0) { P.med--; b.medBy = null; b.down = false; b.rag = false; b.dnT = 0; b.bleed = 0; b.hp = 50; treat = null; plan(b); msg('Боец на ногах!'); }
  }
};

const _ba = botAI;
botAI = function (b, dt) {
  if (b === drag || (treat && b === treat.b)) {
    if (b === drag) {
      const tx = P.x - Math.sin(P.yaw) * 1.1, tz = P.z - Math.cos(P.yaw) * 1.1, k = Math.min(1, dt * 5);
      mv(b, (tx - b.x) * k, (tz - b.z) * k); b.yaw = Math.atan2(b.x - P.x, b.z - P.z);
    }
    b.hp = Math.max(b.hp, 10); pose(b, dt); return;
  }
  if (!res || res.b !== b || !P.down || !fit(b)) return _ba(b, dt);
  b.g.visible = true; b.fs.visible = false;
  const d = dist(b, P);
  let dx = 0, dz = 0, sp = 0;
  if (res.phase === 'go') {
    if (d < 1.5) { res.phase = 'drag'; res.t = 3.5; } else { dx = (P.x - b.x) / d; dz = (P.z - b.z) / d; sp = 4; }
  } else if (res.phase === 'drag') {
    const foe = chars.filter(c => c.alive && !c.down && c.team !== P.team).sort((a, c) => dist(a, P) - dist(c, P))[0];
    const q = foe ? dist(foe, P) || 1 : 1;
    dx = foe ? (P.x - foe.x) / q : 0; dz = foe ? (P.z - foe.z) / q : (P.team ? -1 : 1); sp = 1.5;
    mv(P, dx * sp * dt, dz * sp * dt);
    if ((res.t -= dt) <= 0) { res.phase = 'aid'; res.t = 4; }
  } else if (d > 2.5) res.phase = 'go';
  else if ((res.t -= dt) <= 0) { getUp(55, 'Вас перевязали — вы снова в строю!'); plan(b); }
  if (sp) { mv(b, dx * sp * dt, dz * sp * dt); b.ph += dt * sp * 2.4; }
  b.yaw = sp && res && res.phase === 'go' ? Math.atan2(-dx, -dz) : Math.atan2(b.x - P.x, b.z - P.z);
  b.amp = sp ? .3 : 0; tgt(b, b.tp, b.ph, b.amp);
  for (let i = 0; i < 13; i++) b.pts[i].lerp(b.tp[i], Math.min(1, dt * 12));
  renderBot(b);
};
const hp = document.querySelector('details.help');
hp && hp.insertAdjacentHTML('beforeend', '<br><b style="color:#ffcf6a">Раненые: N — перевязаться самому (когда тяжело ранен) · J — тащить своего / отпустить · U — лечить своего</b>');
})();
