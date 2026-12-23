/* ===== DUMMY WARS — ВЗРЫВ ГОЛОВЫ =====
 *
 * Если ты попал в голову одному и тому же бойцу (живому или трупу) 2 раза — голова разлетается на куски:
 * кровавый взрыв, осколки черепа и мяса, каска отлетает, а через мгновение из шеи
 * вываливается мозг и шлёпается на землю. Из шеи ещё несколько секунд бьёт кровь.
 *
 * Настройки (можно менять из консоли браузера или прямо здесь):
 *   GORE.need       — сколько попаданий в голову нужно (по умолчанию 2)
 *   GORE.onlyPlayer — true: считаются только ТВОИ выстрелы, false: выстрелы любого бойца
 *   GORE.on         — false: выключить эффект совсем
 *
 * Работает на ботах (одиночная игра). Онлайн-игроки не затрагиваются. */

(() => {
'use strict';
if (typeof dmgZ === 'undefined' || typeof renderBot === 'undefined' || typeof scene === 'undefined' ||
    typeof THREE === 'undefined' || typeof fxUpdate === 'undefined' || typeof kill === 'undefined') return;

const GORE = window.GORE = { need: 2, onlyPlayer: true, on: true };
const rr = (a, b) => a + Math.random() * (b - a);
const gnd = (x, z) => { try { return -dep(x, z); } catch (e) { return 0; } };

/* ---------- материалы и формы ---------- */
const mBrain  = new THREE.MeshStandardMaterial({ color: 0xd9858f, roughness: .45, emissive: 0x3a0a10 });
const mBrain2 = new THREE.MeshStandardMaterial({ color: 0xb85c6a, roughness: .5,  emissive: 0x2a0508 });
const mBone   = new THREE.MeshStandardMaterial({ color: 0xe9e3cf, roughness: .7 });
const mFlesh  = new THREE.MeshStandardMaterial({ color: 0x8a0c0c, roughness: .35, emissive: 0x2a0000 });
const mSmear  = new THREE.MeshBasicMaterial({ color: 0xc47680, transparent: true, opacity: .85, depthWrite: false });
const gSph = new THREE.SphereGeometry(1, 8, 6), gBox = new THREE.BoxGeometry(1, 1, 1), gDisc = new THREE.CircleGeometry(1, 10);

const gibs = [], smears = [], later = [], stumps = [];

/* ---------- летящий кусок (кость, мясо, мозг, каска) ---------- */
function addGib(kind, geo, mat, sx, sy, sz, pos, vel, life) {
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(sx, sy, sz);
  m.position.copy(pos);
  m.rotation.set(rr(0, 6.28), rr(0, 6.28), rr(0, 6.28));
  scene.add(m);
  const g = {
    m, kind, life,
    s0: new THREE.Vector3(sx, sy, sz),
    v: vel.clone(),
    w: new THREE.Vector3(rr(-14, 14), rr(-14, 14), rr(-14, 14)),
    r: Math.min(sx, sy, sz), landed: false, sm: false
  };
  gibs.push(g);
  while (gibs.length > 170) scene.remove(gibs.shift().m);
  return g;
}

/* розовая клякса мозга на земле */
function smear(x, z, r) {
  let m;
  if (smears.length > 45) { m = smears.shift(); } else { m = new THREE.Mesh(gDisc, mSmear); m.rotation.x = -Math.PI / 2; scene.add(m); }
  m.position.set(x, gnd(x, z) + .035 + Math.random() * .01, z);
  m.rotation.z = rr(0, 6.28);
  m.scale.set(r * rr(.8, 1.3), r * rr(.8, 1.3), 1);
  m.visible = true;
  smears.push(m);
}

/* ---------- звук: мокрый хлопок ---------- */
function splat(x, z) {
  try {
    if (!ac || !nb) return;
    const v = Math.max(0, 1 - Math.hypot(x - P.x, z - P.z) / 60);
    if (v < .03) return;
    const t = ac.currentTime;
    for (const [dl, rate, fq, vol] of [[0, .55, 650, 1], [.07, .9, 1400, .5]]) {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = nb; s.playbackRate.value = rate; f.type = 'lowpass'; f.frequency.value = fq;
      g.gain.setValueAtTime(vol * v * 1.2, t + dl);
      g.gain.exponentialRampToValueAtTime(.001, t + dl + .28);
      s.connect(f); f.connect(g); g.connect(ac.destination);
      s.start(t + dl);
    }
  } catch (e) {}
}

/* ---------- сам взрыв головы ---------- */
function explode(c, by) {
  c.gx = 1;
  const hp = c.pts[0].clone();
  const d = (typeof lastDir !== 'undefined' && lastDir) ? { x: lastDir.x || 0, z: lastDir.z || 0 } : { x: 0, z: 0 };
  const dl = Math.hypot(d.x, d.z) || 1; d.x /= dl; d.z /= dl;
  const V = (sp, up) => new THREE.Vector3(d.x * rr(.3, 1) * sp + rr(-2.2, 2.2), rr(.4, 1) * up, d.z * rr(.3, 1) * sp + rr(-2.2, 2.2));

  // запоминаем состояние головы, чтобы вернуть при респавне
  try { c._gh = { hel: c.hel ? c.hel.visible : true }; } catch (e) {}

  // каска отлетает целиком
  try { if (c.hel && c.hel.visible) addGib('helm', c.hel.geometry, c.hel.material, 1, 1, 1, hp, V(5, 6), 40); } catch (e) {}

  // осколки черепа
  for (let i = 0; i < 9; i++)
    addGib('bone', gBox, mBone, rr(.015, .05), rr(.012, .03), rr(.015, .05), hp, V(7, 6.5), 45);
  // куски мяса
  for (let i = 0; i < 9; i++)
    addGib('flesh', gSph, mFlesh, rr(.02, .05), rr(.02, .04), rr(.02, .05), hp, V(6, 6), 45);
  // первые куски мозга летят вместе со взрывом
  for (let i = 0; i < 5; i++)
    addGib('brain', gSph, i % 2 ? mBrain : mBrain2, rr(.035, .075), rr(.03, .06), rr(.035, .075), hp, V(4, 4.5), 80);

  // кровавое облако и брызги
  try { dust(hp, 0x8a1010); dust({ x: hp.x, y: hp.y - .1, z: hp.z }, 0x8a1010); } catch (e) {}
  try { blood(hp.x, hp.y, hp.z, d.x, d.z, 45, 5.5); blood(hp.x, hp.y, hp.z, 0, 0, 30, 3); } catch (e) {}
  splat(hp.x, hp.z);

  // а потом из шеи вываливается мозг
  later.push({ t: .35, fn: () => brainDrop(c, 3) });
  later.push({ t: .9,  fn: () => brainDrop(c, 2) });
  later.push({ t: 1.4, fn: () => { smear(c.pts[0].x, c.pts[0].z, rr(.25, .4)); try { decal(c.pts[1].x + rr(-.2, .2), c.pts[1].z + rr(-.2, .2), rr(.25, .45)); } catch (e) {} } });

  // из шеи бьёт кровь
  stumps.push({ c, t: 3.4, pool: 0 });

  // убиваем, если ещё жив
  if (c.alive) { try { kill(c, by || null); } catch (e) {} }
}

/* куски мозга, выпавшие из шеи */
function brainDrop(c, n) {
  if (!c || !c.gx || !c.pts) return;
  const p = c.pts[0].clone(); p.y -= .06;
  if (n === 3) for (const k of [-1, 1]) {   // два крупных полушария
    const o = p.clone(); o.x += k * .05; o.y += .05;
    addGib('brain', gSph, mBrain, .06, .06, .09, o, new THREE.Vector3(k * rr(.3, .7), 1.2, rr(-.4, .4)), 90);
  }
  for (let i = 0; i < n; i++) {
    const o = p.clone(); o.x += rr(-.05, .05); o.z += rr(-.05, .05);
    addGib('brain', gSph, i % 2 ? mBrain : mBrain2, rr(.04, .08), rr(.035, .065), rr(.04, .08), o,
      new THREE.Vector3(rr(-.9, .9), rr(.2, 1.4), rr(-.9, .9)), 80);
  }
  try { blood(p.x, p.y, p.z, 0, 0, 10, 1.2); } catch (e) {}
  splat(p.x, p.z);
}

/* ---------- обновление кусков, крови из шеи и отложенных событий ---------- */
function updGore(dt) {
  dt = Math.min(dt, .05);

  for (let i = later.length - 1; i >= 0; i--) {
    const e = later[i]; e.t -= dt;
    if (e.t <= 0) { later.splice(i, 1); try { e.fn(); } catch (err) {} }
  }

  for (let i = gibs.length - 1; i >= 0; i--) {
    const g = gibs[i], m = g.m;
    g.life -= dt;
    if (g.life <= 0) { scene.remove(m); gibs.splice(i, 1); continue; }
    if (g.life < 2) m.scale.copy(g.s0).multiplyScalar(Math.max(.01, g.life / 2));
    if (g.landed) continue;
    g.v.y -= 11 * dt;
    m.position.addScaledVector(g.v, dt);
    m.rotation.x += g.w.x * dt; m.rotation.y += g.w.y * dt; m.rotation.z += g.w.z * dt;
    const gy = gnd(m.position.x, m.position.z) + g.r * .6;
    if (m.position.y < gy) {
      m.position.y = gy;
      if (g.kind === 'brain' && !g.sm) { g.sm = true; smear(m.position.x, m.position.z, rr(.1, .22)); }
      if (g.kind !== 'brain' && g.kind !== 'helm' && Math.random() < .4) { try { decal(m.position.x, m.position.z, rr(.04, .1)); } catch (e) {} }
      if (Math.abs(g.v.y) < 1.2) {
        g.landed = true;
        if (g.kind === 'brain') { g.s0.y *= .6; m.scale.y = g.s0.y; }
      } else { g.v.y *= -.3; g.v.x *= .55; g.v.z *= .55; g.w.multiplyScalar(.5); }
    }
  }

  for (let i = stumps.length - 1; i >= 0; i--) {
    const s = stumps[i], c = s.c;
    s.t -= dt;
    if (s.t <= 0 || !c.gx || !c.pts) { stumps.splice(i, 1); continue; }
    const a = c.pts[0], k = s.t / 3.4;
    if (Math.random() < dt * 30 * k) { try { blood(a.x, a.y - .05, a.z, 0, 0, 1, 1); } catch (e) {} }
    s.pool -= dt;
    if (s.pool <= 0) { s.pool = .45; try { decal(c.pts[1].x + rr(-.25, .25), c.pts[1].z + rr(-.25, .25), rr(.1, .28) * (.4 + k)); } catch (e) {} }
  }
}

/* ---------- считаем попадания в голову ---------- */
let hitLive = false;
function headHit(c, by) {
  if (!GORE.on || c.gx || (GORE.onlyPlayer && by !== P)) return;
  c.hg = (c.hg || 0) + 1;
  try {
    if (c.hg >= GORE.need) explode(c, by);
    else crack(c);
  } catch (e) { console.error('gore', e); }
}
function wound(mesh, pts) {
  mesh.scale.set(.085, .075, .085);
  mesh.position.copy(pts[0]); mesh.position.x += .07; mesh.position.y += .07;
}
function crack(c) {
  const p = c.pts[0], v = () => new THREE.Vector3(rr(-3, 3), rr(2, 5), rr(-3, 3));
  if (c.hel && c.hel.visible) addGib('helm', c.hel.geometry, c.hel.material, 1, 1, 1, p, v(), 40);
  for (let i = 0; i < 5; i++) addGib('bone', gBox, mBone, .035, .018, .035, p, v(), 45);
  for (let i = 0; i < 4; i++) addGib('brain', gSph, mBrain, .03, .025, .03, p, v(), 60);
  blood(p.x, p.y, p.z, 0, 0, 25, 3);
  splat(p.x, p.z);
}
const _dzG = dmgZ;
dmgZ = function (c, a, by, z, ex) {
  const ok = c && c.alive && !c.isPlayer && !c.off && !c.net;
  if (ok && by === P) hitLive = true;
  _dzG(c, a, by, z, ex);
  if (ok && z === 2 && !ex && a > 0) headHit(c, by);
};

/* ---------- прячем всё, что сидит на голове (голова, каска, очки, волосы) ---------- */
const wp = new THREE.Vector3();
function hideHead(root, head) {
  const out = [];
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (o.isMesh && o.visible && o.getWorldPosition(wp).distanceTo(head) < .18) { o.visible = false; out.push(o); }
  });
  return out;
}
function neck(mesh, pts) {
  mesh.scale.set(.055, .035, .055);
  mesh.position.copy(pts[0]).lerp(pts[1], .25);
}

const _rbG = renderBot;
renderBot = function (b) {
  _rbG(b);
  if (!b) return;
  if (b._wd) b._wd.visible = false;
  if (b.hg && !b.gx) try {   // пробитая голова: без каски, с дырой
    if (!b._wd) { b._wd = new THREE.Mesh(gSph, mFlesh); scene.add(b._wd); }
    wound(b._wd, b.pts); b._wd.visible = b.g.visible;
    if (b.hel && b.hel.visible) { b.hel.visible = false; (b._hid || (b._hid = [])).push(b.hel); }
  } catch (e) {}
  if (!b.gx) return;
  try {
    const N = b.n2;
    for (const o of [b.ball && b.ball[0], b.hel, N && N.H, N && N.Hh, N && N.hair]) if (o) o.visible = false;
    (b._hid || (b._hid = [])).push(...hideHead(b.g, b.pts[0]));
    if (!b._gs) { b._gs = new THREE.Mesh(gSph, mFlesh); scene.add(b._gs); }
    neck(b._gs, b.pts);
    b._gs.visible = b.g.visible;
  } catch (e) {}
};

/* обезглавить застывший труп */
function behead(o) {
  hideHead(o.g, o.pts[0]);
  const s = new THREE.Mesh(gSph, mFlesh);
  neck(s, o.pts);
  o.g.add(s); s.updateMatrix(); s.updateMatrixWorld(true); s.matrixAutoUpdate = false;
  if (o._helm) o._helm.visible = false;
}

function dent(o) {
  const s = new THREE.Mesh(gSph, mFlesh);
  wound(s, o.pts);
  o.g.add(s); s.updateMatrix(); s.updateMatrixWorld(true); s.matrixAutoUpdate = false;
}

/* ---------- застывшие трупы запоминают, где у них что ---------- */
if (typeof freeze === 'function' && typeof corpses !== 'undefined') {
  const _fr = freeze;
  freeze = function (b) {
    const last = corpses[corpses.length - 1];
    _fr(b);
    const o = corpses[corpses.length - 1];
    if (!o || o === last || !b.pts) return;
    o.pts = b.pts.map(p => p.clone());
    o.hg = b.hg || 0; o.gx = b.gx || 0;
    if (b._wd) b._wd.visible = false;
    if (o.gx) behead(o); else if (o.hg) dent(o);
  };
}

/* ---------- стрельба по трупам ---------- */
const ZONES = [[0, .2], [1, .28], [2, .26], [9, .17], [10, .17], [11, .17], [12, .17]];
function shootCorpse(o, d) {
  let best = 250, tg = null, part = 0;
  for (const w of walls) best = Math.min(best, rayBox(o, d, w, best));
  const dead = chars.filter(c => !c.alive && c.rag && !c.off && !c.net && !c.isPlayer && !c.frz && c.g.visible);
  const still = typeof corpses !== 'undefined' ? corpses.filter(c => c.pts && c.g.visible) : [];
  for (const c of dead.concat(still))
    for (const [i, r] of ZONES) {
      const p = c.pts[i]; if (!p) continue;
      const t = raySph(o, d, p.x, p.y, p.z, r);
      if (t < best) { best = t; tg = c; part = i; }
    }
  if (!tg) return;
  const x = o.x + d.x * best, y = o.y + d.y * best, z = o.z + d.z * best;
  lastDir = d;
  blood(x, y, z, d.x, d.z, 16, 3);
  try { decal(x + d.x * .3, z + d.z * .3, rr(.1, .22)); } catch (e) {}
  splat(x, z);
  if (window.BLOOD) BLOOD.hole(x, y, z);
  $('hm').style.opacity = 1; setTimeout(() => $('hm').style.opacity = 0, 120);
  if (dead.includes(tg)) { try { kickBot(tg, d); } catch (e) {} }
  if (part !== 0 || tg.gx) return;
  headHit(tg, P);
  if (!dead.includes(tg)) { if (tg.gx) behead(tg); else dent(tg); }
}
const _shG = shoot;
shoot = function (sh, o, d, dm, mz) {
  hitLive = false;
  _shG.apply(this, arguments);
  if (sh === P && !hitLive) { try { shootCorpse(o, d); } catch (e) { console.error('gore', e); } }
};

/* ---------- новая жизнь — голова на месте ---------- */
const _spG = spawn;
spawn = function (b) {
  _spG.apply(this, arguments);
  if (!b) return;
  b.hg = 0;
  if (b._wd) b._wd.visible = false;
  (b._hid || []).forEach(o => o.visible = true); b._hid = [];
  if (b.gx) {
    b.gx = 0;
    try { if (b.ball && b.ball[0]) b.ball[0].visible = true; if (b.hel) b.hel.visible = b._gh ? b._gh.hel : true; } catch (e) {}
    if (b._gs) b._gs.visible = false;
  }
};

/* ---------- обновление каждый кадр ---------- */
const _fuG = fxUpdate;
fxUpdate = function (dt) { _fuG(dt); try { updGore(dt); } catch (e) {} };

})();
