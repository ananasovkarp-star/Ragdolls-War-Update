/* =====================================================================
   МОД: КАРТА «БАХМУТ»
   Зигзагообразные окопы, ходы сообщения, пулемётные гнёзда, блиндажи с
   накатом из брёвен, лесопосадки с расщеплёнными деревьями, воронки,
   колючая проволока, сожжённая техника, маскировочные сети.
   Подключается в index.html: <script src="mods/bakhmut.js"></script>
   Карта выбирается в меню: «Карта» -> «Бахмут».
   ===================================================================== */
(function () {
  const E = 1e-4;

  // ---------- РАЗМЕР КАРТЫ ----------
  // Бахмут увеличен: 280 x 400 (у остальных карт 176 x 264), 8 линий окопов.
  // Меняйте числа ниже, если нужна карта ещё больше или меньше.
  const BIG = { HX: 140, HZ: 200, SPZ: 190,
    G:  [-112, -80, -48, -16, 16, 48, 80, 112],
    LZ: [140, 100, 60, 20, -20, -60, -100, -140] };
  const DEF = { HX: HX, HZ: HZ, SPZ: SPZ, G: G.slice(), LZ: LZ.slice() };
  const setSize = S => {
    HX = S.HX; HZ = S.HZ; SPZ = S.SPZ;
    G.length = 0; G.push(...S.G);
    LZ.length = 0; LZ.push(...S.LZ);
  };
  const _build = build;
  build = function (k) { setSize((window.MAP_SIZES && window.MAP_SIZES[k]) || (k === 3 ? BIG : DEF)); return _build(k); };

  window.T11 = function (tc) {
    const W = 3.0;                       // ширина траншеи
    HOLES = []; lamps = 0; gnd.visible = false;

    const lg = LM(0x4a3320), pk = LM(0x6e5030), crate = LM(0x3b4030), dark = LM(0x1c1b19), blanket = LM(0x4a4f38),
      hullM = LM(0x2d2a25), hullD = LM(0x26231f), trackM = LM(0x1b1a18),
      net = new THREE.MeshLambertMaterial({ color: 0x3f4a2e, side: THREE.DoubleSide, transparent: true, opacity: .8, depthWrite: false });
    const unit = new THREE.BoxGeometry(1, 1, 1);
    const inst11 = (m, a, shadow) => {
      if (!a.length) return;
      const im = new THREE.InstancedMesh(unit, m, a.length), o = new THREE.Object3D();
      a.forEach((p, i) => {
        o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[3] || 0, 0);
        o.scale.set(p[4] || 1, p[5] || 1, p[6] || 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      });
      im.castShadow = !!shadow; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
    };

    const R = [], dug = [], nets = [], nests = [], planks = [];
    const add = (x0, x1, z0, z1) => R.push([x0, x1, z0, z1]) - 1;
    const GB = [...G].sort((a, b) => a - b);
    const gapX = x => GB.some(g => Math.abs(Math.abs(x - g) - 4.6) < .02);
    const gapNear = (x, r) => G.some(g => Math.abs(x - g) < r);
    const occ = (x, z, r) => R.some(q => x > q[0] - r && x < q[1] + r && z > q[2] - r && z < q[3] + r);

    // промежутки между проходами G: траншея заканчивается у прохода (вход открыт)
    const spans = []; let sx = -HX + 1.5;
    for (const g of GB) { spans.push([sx, g - 4.6]); sx = g + 4.6 }
    spans.push([sx, HX - 1.5]);

    // ---------- 1. планировка: зигзаги, ходы сообщения, гнёзда, блиндажи
    for (const z0 of LZ) {
      for (const [a, b] of spans) {
        const L = b - a; if (L < 8) continue;
        const n = L < 12 ? 2 : 3, sg0 = Math.random() < .5 ? 1 : -1, bp = [a];
        for (let k = 1; k < n; k++) bp.push(a + L * k / n + rnd(-1, 1));
        bp.push(b);
        const zc = []; for (let i = 0; i < n; i++) zc.push(z0 + sg0 * (i % 2 ? -1 : 1) * 1.9);
        const sg = [];
        for (let i = 0; i < n; i++) {
          add(bp[i], bp[i + 1], zc[i] - W / 2, zc[i] + W / 2);
          sg.push({ x0: bp[i], x1: bp[i + 1], zc: zc[i], s: zc[i] > z0 ? 1 : -1 });
          for (let x = bp[i] + .5; x < bp[i + 1]; x += 1) planks.push([x, -DP + .06, zc[i], 0, .95, .05, W - .5]);
        }
        for (let k = 1; k < n; k++) {
          const lo = Math.min(zc[k - 1], zc[k]) - W / 2, hi = Math.max(zc[k - 1], zc[k]) + W / 2;
          add(bp[k] - W / 2, bp[k] + W / 2, lo, hi);
        }
        const long = sg.filter(q => q.x1 - q.x0 >= 6);
        if (long.length) {
          // блиндаж
          if (Math.random() < .85) {
            const q = long[Math.random() * long.length | 0], xc = (q.x0 + q.x1) / 2, ze = q.zc + q.s * W / 2;
            add(xc - 2.3, xc + 2.3, q.s > 0 ? ze : ze - 5.2, q.s > 0 ? ze + 5.2 : ze);
            dug.push({ xc, ze, s: q.s }); q.used = 1;
          }
          // ход сообщения с пулемётным гнездом
          const free = long.filter(q => !q.used);
          if (free.length && Math.random() < .65) {
            const q = free[Math.random() * free.length | 0], xc = (q.x0 + q.x1) / 2, ze = q.zc + q.s * W / 2, s = q.s;
            add(xc - 1.3, xc + 1.3, s > 0 ? ze : ze - 10, s > 0 ? ze + 10 : ze);
            add(xc - 3, xc + 3, s > 0 ? ze + 8 : ze - 12.4, s > 0 ? ze + 12.4 : ze - 8);
            nests.push({ xc, ze, s });
            for (let d = 1; d < 10; d += 1) planks.push([xc, -DP + .06, ze + s * d, PI / 2, .95, .05, 2.2]);
          }
          if (Math.random() < .35) { const q = long[Math.random() * long.length | 0]; nets.push(q) }
        }
      }
    }

    // ---------- 2. земля с вырезами под траншеи
    const GX = HX + 40, GZ = HZ + 40;
    const zs = [...new Set([-GZ, GZ, ...R.flatMap(r => [r[2], r[3]])].map(v => +v.toFixed(4)))].sort((a, b) => a - b);
    for (let i = 0; i < zs.length - 1; i++) {
      const za = zs[i], zb = zs[i + 1]; if (zb - za < .01) continue;
      const hs = R.filter(r => r[2] <= za + E && r[3] >= zb - E).map(r => [r[0], r[1]]).sort((p, q) => p[0] - q[0]);
      let cx = -GX;
      for (const h of hs) { if (h[0] > cx + .01) slab(cx, h[0], za, zb); cx = Math.max(cx, h[1]) }
      if (cx < GX - .01) slab(cx, GX, za, zb);
    }
    R.forEach(r => {
      deco(new THREE.PlaneGeometry(r[1] - r[0], r[3] - r[2]), mudM, (r[0] + r[1]) / 2, -DP + .01, (r[2] + r[3]) / 2, -PI / 2);
      HOLES.push(r.slice());
    });

    // ---------- 3. внешние края: стенки, бруствер, мешки, обшивка, коллизия
    const mounds = [], bags = [], panels = [];
    R.forEach((r, i) => {
      for (let side = 0; side < 4; side++) {
        const hor = side < 2, pos = side === 1 || side === 3,
          c = side === 0 ? r[2] : side === 1 ? r[3] : side === 2 ? r[0] : r[1],
          a = hor ? r[0] : r[2], b = hor ? r[1] : r[3], cov = [];
        R.forEach((q, j) => {
          if (j === i) return;
          const lo = hor ? q[2] : q[0], hi = hor ? q[3] : q[1], ql = hor ? q[0] : q[2], qh = hor ? q[1] : q[3];
          let k = lo < c - E && hi > c + E;
          if (!k) {
            if (pos) k = (Math.abs(lo - c) < E && hi > c + E) || (j < i && Math.abs(hi - c) < E && lo < c - E);
            else k = (Math.abs(hi - c) < E && lo < c - E) || (j < i && Math.abs(lo - c) < E && hi > c + E);
          }
          if (k && qh > a && ql < b) cov.push([ql, qh]);
        });
        cut(a, b, cov).forEach(([u, v]) => {
          if (v - u < .05) return;
          const m = (u + v) / 2, len = v - u, d = pos ? 1 : -1, open = !hor && gapX(c);
          if (hor) face(m, c, len, 1); else face(c, m, len, 0);
          // обшивка досками изнутри
          for (let t = u + 1; t + 1 <= v + .01; t += 2) {
            if (Math.random() < .75) panels.push(hor ? [t, -.8, c - d * .04, 0, 2, 1.45, .07] : [c - d * .04, -.8, t, PI / 2, 2, 1.45, .07]);
          }
          if (open) return;
          const th = .6, o = pos ? 0 : -th;
          if (hor) wb(u, v, c + o, c + o + th); else wb(c + o, c + o + th, u, v);
          // земляной бруствер и мешки с песком
          if (hor) mounds.push([m, .16, c + d * .7, 0, len, .32, 1.2]); else mounds.push([c + d * .7, .16, m, 0, 1.2, .32, len]);
          for (let t = u + .6; t < v; t += 1.2) {
            if (Math.random() < .5) bags.push(hor ? [t, .5, c + d * .5, rnd(-.15, .15), .95, .38, .7] : [c + d * .5, .5, t, PI / 2 + rnd(-.15, .15), .95, .38, .7]);
          }
        });
      }
    });
    inst11(earthM, mounds, true); inst11(bagM, bags, true); inst11(pk, panels, false); inst11(pk, planks, false);

    // ---------- 4. блиндажи под накатом
    const dugout = d => {
      const { xc, ze, s } = d, zm = ze + s * 2.6, za = Math.min(ze, ze + s * 5.2), zb = Math.max(ze, ze + s * 5.2);
      for (let i = 0; i < 7; i++) deco(new THREE.CylinderGeometry(.16, .16, 5.3, 8), lg, xc, .62, ze + s * (.4 + i * .75)).rotation.z = PI / 2;
      deco(new THREE.BoxGeometry(5.2, .7, 5.4), earthM, xc, 1.0, zm + s * .1);
      for (let i = 0; i < 3; i++) deco(new THREE.BoxGeometry(.95, .38, .7), bagM, xc - 1.4 + i * 1.4, 1.55, zm + s * rnd(-.8, 1.4), 0, rnd(-.3, .3));
      deco(new THREE.BoxGeometry(5.2, .35, .35), lg, xc, .38, ze);
      for (const q of [-2.1, 2.1]) deco(new THREE.BoxGeometry(.3, 2.2, .3), lg, xc + q, -.5, ze);
      deco(new THREE.BoxGeometry(1.1, .7, .6), bagM, xc - 1.8, -DP + .35, ze + s * .55);
      deco(new THREE.BoxGeometry(1.1, .7, .6), bagM, xc + 1.8, -DP + .35, ze + s * .55);
      for (const q of [-1.3, 1.3]) {
        deco(new THREE.BoxGeometry(2, .15, .9), pk, xc + q, -DP + .55, ze + s * 4.4);
        deco(new THREE.BoxGeometry(1.7, .1, .75), blanket, xc + q, -DP + .65, ze + s * 4.4);
      }
      deco(new THREE.BoxGeometry(.9, .55, .6), pk, xc, -DP + .28, ze + s * 2.3);
      deco(new THREE.BoxGeometry(.8, .45, .6), crate, xc + 1.0, -DP + .23, ze + s * 2.9);
      deco(new THREE.BoxGeometry(.6, .9, .6), dark, xc - 1.7, -DP + .45, ze + s * 2.2);
      deco(new THREE.CylinderGeometry(.07, .07, 1.2, 6), dark, xc - 1.7, 1.5, ze + s * 2.2);
      walls.push({ x0: xc - 2.6, x1: xc + 2.6, z0: za, z1: zb, h: 1.35, y0: .45, ro: 1 });
      if (lamps < 4 && Math.random() < .25) { lamps++; const l = new THREE.PointLight(0xffb060, 1.5, 11); l.position.set(xc, -DP + 1.75, zm); scene.add(l) }
    };
    dug.forEach(dugout);

    // пулемётные гнёзда: мешки по краю
    nests.forEach(({ xc, ze, s }) => {
      const zf = ze + s * 12.4;
      for (let i = 0; i < 4; i++) deco(new THREE.BoxGeometry(.95, .38, .7), bagM, xc - 1.8 + i * 1.2, .55, zf + s * .55, 0, rnd(-.15, .15));
      deco(new THREE.BoxGeometry(.8, .45, .6), crate, xc + 1.5, -DP + .23, ze + s * 10.4);
    });

    // маскировочные сети над траншеями
    nets.forEach(q => {
      const len = q.x1 - q.x0, cx = (q.x0 + q.x1) / 2, nt = deco(new THREE.PlaneGeometry(len + 1.5, W + 2), net, cx, 2.6, q.zc, -PI / 2);
      nt.castShadow = false;
      for (const sx2 of [-1, 1]) for (const sz of [-1, 1]) deco(new THREE.CylinderGeometry(.07, .07, 3.6, 6), lg, cx + sx2 * (len / 2 + .2), .8, q.zc + sz * (W / 2 + .9));
    });

    // ---------- 5. местность: расщеплённые деревья, проволока, техника, воронки
    for (const z0 of LZ) for (const sd of [-1, 1]) {
      for (let x = -HX + 3; x < HX - 3; x += rnd(5, 9)) {
        const z = z0 + sd * rnd(11, 16);
        if (gapNear(x, 6) || occ(x, z, 3) || Math.abs(z) > HZ - 12) continue;
        tc.push(Math.random() < .7 ? [x, z, rnd(.9, 1.4), 1] : [x, z, rnd(.9, 1.3)]);
      }
      for (let x = -HX + 3; x < HX - 3; x += 5) {
        const z = z0 + sd * rnd(9.5, 10.5);
        if (gapNear(x, 6) || occ(x, z, 2.5) || Math.random() < .4) continue;
        box(x, z, 4, .1, .9, wireM);
      }
    }
    const AR = HX * HZ / (88 * 132);
    for (let n = 0, t = 0; n < Math.round(5 * AR) && t < 900; t++) {
      const x = rnd(-HX * .8, HX * .8), z = rnd(-HZ * .76, HZ * .76);
      if (LZ.some(l => Math.abs(z - l) < 16) || gapNear(x, 9)) continue;
      n++;
      box(x, z, 5.6, 2.8, 1.5, hullM);
      deco(new THREE.BoxGeometry(2.3, .8, 2.1), hullD, x - .3, 1.9, z);
      deco(new THREE.CylinderGeometry(.1, .1, 3.2, 6), hullD, x - 2.2, 2.0, z, 0, 0).rotation.z = PI / 2 + rnd(-.1, .1);
      for (const q of [-1.5, 1.5]) deco(new THREE.BoxGeometry(5.8, .9, .5), trackM, x, .45, z + q);
      fire(x, z, 1.8);
    }
    for (let n = 0, t = 0; n < Math.round(140 * AR * .8) && t < 1800; t++) {
      const x = rnd(-HX * .95, HX * .95), z = rnd(-HZ * .89, HZ * .89), r = rnd(1.3, 3.4);
      if (occ(x, z, r + 1)) continue;
      crater(x, z, r); n++;
    }
    for (let n = 0, t = 0; n < Math.round(8 * AR * .7) && t < 300; t++) {
      const x = rnd(-HX * .7, HX * .7), z = rnd(-HZ * .68, HZ * .68);
      if (occ(x, z, 3)) continue;
      fire(x, z, 1); n++;
    }
  };
})();
