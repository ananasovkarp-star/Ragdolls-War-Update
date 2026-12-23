/* dw2.js — без криков боли, походка, «активный рэгдолл» (шатание перед падением), детальные модели оружия */
(function () {
  'use strict';
  if (typeof tgt === 'undefined' || typeof ragStart === 'undefined' || typeof ragStep === 'undefined') return;
  const rn = (a, b) => a + Math.random() * (b - a);

  /* 1. Крики и стоны боли убраны полностью */
  try { scream = function () {}; } catch (e) {}

  /* 2. Походка: колени вперёд, вес на опорной ноге, наклон при разгоне/торможении, шаг по длине скорости (без скольжения) */
  const _tg = tgt;
  tgt = function (b, o, ph, amp) {
    _tg(b, o, ph, amp);
    const m = Math.min(1, amp / .38);
    if (!(m > .02) && !b._ln) return;
    const sn = Math.sin(b.yaw), cs = Math.cos(b.yaw), fx = -sn, fz = -cs, rx = cs, rz = -sn;
    const sw = Math.sin(ph), cw = Math.cos(ph);
    b._ln = (b._ln || 0) * .92 + (amp - (b._pa || 0)) * 1.6; b._pa = amp;
    if (Math.abs(b._ln) < 1e-4) b._ln = 0;
    const lean = Math.max(-.12, Math.min(.14, m * .05 + b._ln)), sway = sw * .05 * m;
    const mvp = (i, f, r, y) => { o[i].x += fx * f + rx * r; o[i].z += fz * f + rz * r; o[i].y += y; };
    mvp(11, .22 * sw * m, 0, Math.max(0, cw) * .03 * m); mvp(12, -.22 * sw * m, 0, Math.max(0, -cw) * .03 * m);
    mvp(9, .11 * sw * m + (.05 + .12 * Math.max(0, cw)) * m, 0, 0); mvp(10, -.11 * sw * m + (.05 + .12 * Math.max(0, -cw)) * m, 0, 0);
    mvp(2, 0, sway * .8, 0); mvp(9, 0, sway * .5, 0); mvp(10, 0, sway * .5, 0);
    for (const i of [0, 1, 3, 4, 5, 6, 7, 8]) {
      const h = Math.max(0, o[i].y - .98);
      mvp(i, lean * h * 1.5, (i === 0 ? -sway * .7 : sway * .6), 0);
    }
    mvp(3, -sw * .05 * m, 0, 0); mvp(4, sw * .05 * m, 0, 0);
    mvp(7, 0, 0, Math.sin(2 * ph + 1) * .012 * m); mvp(8, 0, 0, Math.sin(2 * ph + 2) * .012 * m);
  };

  /* 3. Активный рэгдолл: после попадания боец ещё пару шагов шатается, подгибает колени, машет руками — и только потом обмякает */
  const _r0 = ragStart, _s0 = ragStep;
  ragStart = function (b) {
    if (b._stg > 0) return;
    if (b.isPlayer || b.rag) { _r0(b); return; }
    const ld = (typeof lastDir !== 'undefined' && lastDir) ? lastDir : { x: Math.random() - .5, z: Math.random() - .5 };
    const s = Math.hypot(ld.x, ld.z) || 1;
    b._sl = { x: ld.x * .7, z: ld.z * .7 }; b._sd = { x: ld.x / s, z: ld.z / s };
    b._stg = b._sg0 = rn(.4, .75); b._stDone = 0; b.rag = true;
  };
  function stagger(b, dt) {
    const P2 = b.pts, tp = b.tp, d = b._sd, k = 1 - Math.max(0, b._stg) / b._sg0, sp = 2.4 * (1 - k) * (1 - k);
    b._stg -= dt;
    try { mv(b, d.x * sp * dt, d.z * sp * dt); } catch (e) {}
    b.ph = (b.ph || 0) + dt * (7 - 4 * k);
    tgt(b, tp, b.ph, .38 * (1 - k * .5));
    for (const i of [0, 1, 3, 4, 5, 6, 7, 8]) { const h = Math.max(0, tp[i].y - .9); tp[i].x += d.x * k * .5 * h; tp[i].z += d.z * k * .5 * h; }
    tp[2].y -= k * .34; tp[9].y -= k * .16; tp[10].y -= k * .16; tp[0].y -= k * .2; tp[1].y -= k * .28;
    const t = (typeof T !== 'undefined' ? T : performance.now() / 1000), a = (.14 - .06 * k);
    tp[7].y += .1 + Math.sin(t * 16 + (b.ph0 || 0)) * a; tp[8].y += .1 + Math.cos(t * 14 + (b.ph0 || 0)) * a;
    const w = Math.min(1, dt * 9); for (let i = 0; i < 13; i++) P2[i].lerp(tp[i], w);
    if (b._stg <= 0) {
      b._stg = 0; b._stDone = 1;
      const sv = (typeof lastDir !== 'undefined') ? lastDir : null;
      try { lastDir = b._sl; _r0(b); } finally { try { lastDir = sv; } catch (e) {} }
    }
  }
  ragStep = function (b, dt) { if (b._stg > 0) { stagger(b, dt); return; } _s0(b, dt); };
  if (typeof spawn === 'function') { const _sp = spawn; spawn = function (b) { _sp(b); b._stg = 0; b._stDone = 0; }; }

  /* 4. Оружие: детали на моделях от первого лица и новая модель в руках у ботов */
  function detail(g) {
    if (!g || g.userData.d2) return; g.userData.d2 = 1;
    const M = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), bl = M(0x101113, .45, .6), st = M(0x2d3035, .35, .75);
    const b = (w, h, l, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
    b(.034, .014, .11, st, 0, .09, -.23); b(.006, .028, .014, bl, -.011, .108, -.18); b(.006, .028, .014, bl, .011, .108, -.18);
    b(.03, .006, .014, st, 0, .108, -.93); b(.004, .04, .014, st, -.012, .09, -.93); b(.004, .04, .014, st, .012, .09, -.93);
    b(.003, .034, .1, bl, .0295, .022, -.14); b(.016, .016, .04, st, .04, .04, -.12); b(.003, .06, .02, st, .0305, -.004, -.07);
    for (let i = 0; i < 4; i++) b(.058, .004, .012, bl, 0, .074, -.4 - i * .045);
    b(.012, .02, .012, st, 0, -.06, -.62); b(.012, .02, .012, st, .03, -.04, .15); b(.006, .03, .008, bl, 0, -.07, 0, .2);
  }
  function upgradeView() { try { if (typeof wm !== 'undefined') for (const k in wm) if (wm[k] && wm[k].isObject3D && /ak/i.test(k)) detail(wm[k]); } catch (e) {} }
  upgradeView();
  if (typeof mkAK6 === 'function') { const _m6 = mkAK6; mkAK6 = function (t) { const g = _m6(t); detail(g); return g; }; }

  function botGun(g) {
    for (let i = g.children.length - 1; i >= 0; i--) if (!g.children[i].isSprite) g.remove(g.children[i]);
    const M = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), bl = M(0x16171a, .5, .5), st = M(0x3a3d42, .4, .6), pl = M(0xb8601a, .6, .05), wd = M(0x6b3a18, .6, 0);
    const b = (w, h, l, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
    const c = (r, l, m, x, y, z) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 8), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); o.castShadow = true; g.add(o); };
    b(.055, .085, .42, bl, 0, 0, .05); b(.048, .03, .4, bl, 0, .055, .05); c(.011, .55, st, 0, .02, .52); c(.009, .32, st, 0, .045, .38);
    b(.062, .055, .3, pl, 0, -.005, .36); b(.01, .045, .012, st, 0, .065, .74); c(.018, .07, bl, 0, .02, .82);
    b(.04, .1, .05, pl, 0, -.085, -.08, .2); b(.045, .08, .28, pl, 0, -.01, -.32); b(.025, .03, .03, st, 0, .08, -.05);
    b(.04, .13, .06, wd, 0, -.1, .12, .15); b(.04, .1, .06, wd, 0, -.19, .15, .45);
  }
  if (typeof botAI === 'function') { const _ba = botAI; botAI = function (b, dt) { if (!b._g2 && b.gun) { b._g2 = 1; try { botGun(b.gun); } catch (e) {} } _ba(b, dt); }; }
})();
