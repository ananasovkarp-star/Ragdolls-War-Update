/* =====================================================================
   МОД: УДАРНЫЙ БЕСПИЛОТНИК «ЛЮТЫЙ» + ПУСКОВАЯ УСТАНОВКА (типа «Шахед»)
   Тяжёлый ударный БПЛА самолётного типа с большой боевой частью.
   Доступен роли «Оператор» (один на жизнь). Лежит в инвентаре в слоте 5.

   Как запустить:
     5            — достать установку (слот 5), ещё раз 5 — убрать
     ЛКМ          — поставить установку перед собой (зелёный силуэт — можно, красный — нельзя)
     подойти + E  — пуск: «Лютый» стартует с направляющей, вы переходите на его камеру

   Управление в полёте:
     мышь         — курс и высота (дрон плавно доворачивает за прицелом)
     W / S        — разгон / торможение
     ЛКМ, V или 5 — подрыв вручную
   Дрон сам срабатывает при ударе о землю или стену и по близости врага (неконтактный взрыватель).
   Топлива хватает на ~80 секунд, потом дрон подрывается.

   Подключение: в index.html строка <script src="mods/lyutyi.js"></script>
   (после mods/bakhmut.js; нужен также обновлённый extras.js со слотом 5). Убрать мод —
   удалить эту строку; выключить на время — кнопка «Выключить» в Мастерской (карточка «Лютый»).
   Настройки (дальность взрыва, мощность, топливо, установка) — объекты CFG и LAUNCH ниже.
   ===================================================================== */
(function () {
  try {
    if (window.__lyutyi) return; window.__lyutyi = 1;
    const ID = 'lyutyi', KEY = 'Digit5';
    const CFG = {
      fuel: 80,          // секунд полёта
      vMin: 30, vCruise: 44, vMax: 62,   // скорость, м/с
      turnYaw: 1.15, turnPitch: .85,     // скорость доворота, рад/с
      blastR: 30, blastD: 520,           // радиус и урон основного взрыва
      fuse: 4.5,                         // радиус неконтактного взрывателя, м
      perLife: 1                         // сколько дронов выдаётся оператору за жизнь
    };
    const LAUNCH = {
      pitch: .42,        // угол направляющей, рад (≈24°) — совпадает с набором высоты дрона
      dist: 5.6,         // на каком расстоянии перед вами ставится центр установки, м
      useR: 4.2,         // на каком расстоянии от установки работает E, м
      v0: 24             // начальная скорость дрона на сходе с направляющей, м/с
    };
    const hold = () => (window.__INVX && 'held' in window.__INVX) ? window.__INVX : null;   // предмет в руках (extras.js)
    const isOn = () => !window.DW_WORKSHOP || !window.DW_WORKSHOP.isOn || window.DW_WORKSHOP.isOn(ID);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const fl = [], fxs = [];

    /* ---------------- модель ---------------- */
    const M = (c, r = .6, m = .2) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    function mkLyu(team) {
      const g = new THREE.Group(), body = M(0x6d7360), wing = M(0x5b614d), dark = M(0x1d1f21, .5, .5),
        band = new THREE.MeshBasicMaterial({ color: team ? 0x2a6dff : 0xe3291d }),
        ua1 = new THREE.MeshBasicMaterial({ color: 0x1f66d8 }), ua2 = new THREE.MeshBasicMaterial({ color: 0xffd500 });
      const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
        const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m;
      };
      add(new THREE.CylinderGeometry(.13, .13, 2.2, 14), body, 0, 0, 0, Math.PI / 2);              // фюзеляж
      add(new THREE.ConeGeometry(.13, .75, 14), body, 0, 0, -1.47, -Math.PI / 2);                    // нос
      add(new THREE.CylinderGeometry(.05, .13, .9, 14), body, 0, 0, 1.55, Math.PI / 2);              // хвостовая часть
      add(new THREE.BoxGeometry(4.8, .045, .6), wing, 0, .07, -.05);                                  // крыло
      for (const s of [-1, 1]) {
        add(new THREE.BoxGeometry(.04, .32, .28), wing, s * 2.4, .2, .05, 0, 0, -s * .2);             // законцовки
        const fin = add(new THREE.BoxGeometry(.035, .42, .36), wing, s * .55, .2, 1.85, 0, 0, -s * .15); // килевые шайбы
        add(new THREE.BoxGeometry(.04, .08, .3), ua1, s * .6, .34, 1.85, 0, 0, -s * .15);             // сине-жёлтые полосы
        add(new THREE.BoxGeometry(.04, .08, .3), ua2, s * .59, .26, 1.85, 0, 0, -s * .15);
      }
      add(new THREE.BoxGeometry(1.5, .035, .34), wing, 0, .02, 1.85);                                 // стабилизатор
      add(new THREE.CylinderGeometry(.136, .136, .16, 14), band, 0, 0, .55, Math.PI / 2);             // кольцо цвета команды
      add(new THREE.SphereGeometry(.075, 10, 8), dark, 0, -.14, -.95);                                // оптический блок
      const prop = new THREE.Group(); prop.position.set(0, 0, 2.03); g.add(prop);
      const pm = new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: .75 });
      prop.add(new THREE.Mesh(new THREE.BoxGeometry(.9, .04, .012), pm), new THREE.Mesh(new THREE.BoxGeometry(.04, .9, .012), pm));
      g.userData.prop = prop; g.rotation.order = 'YXZ'; return g;
    }

    /* ---------------- интерфейс полёта ---------------- */
    const el = (css, parent) => { const d = document.createElement('div'); d.style.cssText = css; (parent || document.body).appendChild(d); return d; };
    const hud = el('position:fixed;inset:0;z-index:6;pointer-events:none;display:none;font:700 12px ui-monospace,Consolas,monospace;color:#9dff9d;text-shadow:0 0 4px #000');
    el('position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 56%,rgba(0,0,0,.6) 100%)', hud);
    el('position:absolute;left:50%;top:50%;width:90px;height:90px;margin:-45px;border:1.5px solid #9dff9d;border-radius:50%;opacity:.8', hud);
    for (const [w, h] of [[26, 1.5], [1.5, 26]]) el('position:absolute;left:50%;top:50%;width:' + w + 'px;height:' + h + 'px;margin:' + (-h / 2) + 'px ' + (-w / 2) + 'px;background:#9dff9d;opacity:.9', hud);
    const vec = el('position:absolute;width:18px;height:18px;margin:-9px;border:2px solid #fff;border-radius:50%;box-shadow:0 0 6px #000', hud);
    const txL = el('position:absolute;left:26px;top:50%;transform:translateY(-50%);line-height:1.8;white-space:pre', hud);
    const txR = el('position:absolute;right:26px;top:50%;transform:translateY(-50%);line-height:1.8;text-align:right;white-space:pre', hud);
    const txT = el('position:absolute;left:50%;top:64px;transform:translateX(-50%);text-align:center;line-height:1.7;white-space:pre', hud);
    const flash = el('position:fixed;inset:0;z-index:7;background:#fff;opacity:0;pointer-events:none;transition:opacity .5s');
    const marks = Array.from({ length: 24 }, () => el('position:absolute;width:20px;height:20px;margin:-10px;border:2px solid #ff4b3a;display:none', hud));

    /* ---------------- звук ---------------- */
    let eng = null;
    function startEngine() {
      if (!ac || eng) return;
      const o1 = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = 88; o2.frequency.value = 44; f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = .06;
      o1.connect(f); o2.connect(f); f.connect(g); g.connect(ac.destination); o1.start(); o2.start(); eng = { o1, o2, g };
    }
    function stopEngine() {
      if (!eng || !ac) { eng = null; return; }
      const t = ac.currentTime; eng.g.gain.setTargetAtTime(0, t, .08); eng.o1.stop(t + .5); eng.o2.stop(t + .5); eng = null;
    }
    function bigBoom(x, z) {
      if (!ac) return;
      const v = Math.max(.15, 1 - Math.hypot(x - P.x, z - P.z) / 260), t = ac.currentTime;
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(24, t + 1.4);
      g.gain.setValueAtTime(.9 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.6); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 1.7);
      if (typeof wnoise === 'function') {
        const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g2 = ac.createGain(); n.buffer = wnoise(); f.type = 'lowpass';
        f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.8);
        g2.gain.setValueAtTime(.8 * v, t); g2.gain.exponentialRampToValueAtTime(.001, t + 2.2); n.connect(f); f.connect(g2); g2.connect(ac.destination); n.start(t); n.stop(t + 2.3);
      }
    }

    /* ---------------- взрыв ---------------- */
    let smokeTex = null;
    function smokeMap() {
      if (smokeTex) return smokeTex;
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      if (g) { const r = g.createRadialGradient(32, 32, 4, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.6, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
      return smokeTex = new THREE.CanvasTexture(c);
    }
    function bigFx(x, y, z) {
      const gy = -dep(x, z), V = THREE.Vector3;
      const fb = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: .95, depthWrite: false }));
      fb.position.set(x, Math.max(y, gy + 2), z); scene.add(fb); fxs.push({ k: 'fb', o: fb, t: 0, T: .9 });
      const ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, opacity: .7, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, gy + .2, z); scene.add(ring); fxs.push({ k: 'ring', o: ring, t: 0, T: 1.1 });
      const sc = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({ color: 0x0c0a08, transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      sc.rotation.x = -Math.PI / 2; sc.position.set(x, gy + .05, z); sc.scale.setScalar(rnd(8, 11)); scene.add(sc); fxs.push({ k: 'scorch', o: sc, t: 0, T: 50 });
      for (let i = 0; i < 26; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeMap(), color: i < 8 ? 0x5a2a12 : 0x2a2724, transparent: true, opacity: .75, depthWrite: false }));
        s.position.set(x + rnd(-4, 4), Math.max(y, gy) + rnd(0, 3), z + rnd(-4, 4)); const s0 = rnd(5, 9); s.scale.setScalar(s0); scene.add(s);
        fxs.push({ k: 'smoke', o: s, t: 0, T: rnd(5, 9), s0, vx: rnd(-2.5, 2.5), vy: rnd(3, 8), vz: rnd(-2.5, 2.5) });
      }
      for (let i = 0; i < 44; i++) dust(new V(x + rnd(-9, 9), Math.max(y, gy) + rnd(0, 6), z + rnd(-9, 9)), i % 3 ? 0xffaa33 : 0x3a3430);
      const d = Math.hypot(x - P.x, z - P.z); shake = Math.max(shake, clamp(3.2 * (1 - d / 170), 0, 3.2));
      if (d < 90) { flash.style.transition = 'none'; flash.style.opacity = String(clamp(.9 - d / 110, .15, .85)); void flash.offsetWidth; flash.style.transition = 'opacity .7s'; flash.style.opacity = '0'; }
      bigBoom(x, z);
    }
    function fxTick(dt) {
      for (let i = fxs.length - 1; i >= 0; i--) {
        const f = fxs[i]; f.t += dt; const k = f.t / f.T;
        if (f.k === 'fb') { f.o.scale.setScalar(2 + k * 17); f.o.material.opacity = Math.pow(Math.max(0, 1 - k), 1.5) * .95; f.o.material.color.setHex(k < .35 ? 0xffc060 : 0xd8501a); }
        else if (f.k === 'ring') { f.o.scale.setScalar(1 + k * 50); f.o.material.opacity = .7 * (1 - k); }
        else if (f.k === 'smoke') { f.o.position.x += f.vx * dt; f.o.position.y += f.vy * dt * (1 - k * .7); f.o.position.z += f.vz * dt; f.o.scale.setScalar(f.s0 * (1 + k * 2.2)); f.o.material.opacity = .75 * (1 - k); }
        else if (f.k === 'scorch') f.o.material.opacity = .62 * (k > .8 ? (1 - k) / .2 : 1);
        if (f.t >= f.T) { scene.remove(f.o); if (f.o.material) f.o.material.dispose(); fxs.splice(i, 1); }
      }
    }
    function detonate(d) {
      const x = d.x, y = Math.max(.6, d.y), z = d.z;
      scene.remove(d.g);
      explode(x, y, z, CFG.blastR, CFG.blastD, P);                         // основной взрыв
      explode(x, Math.min(y, 1.2), z, CFG.blastR * 1.45, CFG.blastD * .35, P); // ударная волна
      bigFx(x, y, z);
      if (d === drPl) { drPl = null; fpvO.style.display = 'none'; hud.style.display = 'none'; wg.visible = true; stopEngine(); }
      const i = fl.indexOf(d); if (i >= 0) fl.splice(i, 1);
    }

    /* ---------------- полёт ---------------- */
    /* ---------------- пусковая установка ---------------- */
    let prevMD = false;
    let pad = null;                 // { g, x, y, z, yaw, used, burn, dm }
    let ghost = null, ghostOk = true;
    const gm = new THREE.MeshBasicMaterial({ color: 0x44ff66, transparent: true, opacity: .36, depthWrite: false });
    function mkPad(team) {
      const g = new THREE.Group(); g.rotation.order = 'YXZ';
      const steel = M(0x4d5348, .7, .35), dark = M(0x25282a, .6, .5), olive = M(0x56603f, .8, .1),
        flag = new THREE.MeshBasicMaterial({ color: team ? 0x2a6dff : 0xe3291d, side: THREE.DoubleSide });
      const add = (par, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
        const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; par.add(m); return m;
      };
      const k = Math.tan(LAUNCH.pitch), yAt = z => 1.3 + (.3 - z) * k;            // высота оси направляющей над землёй в точке z
      for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(.16, .14, 6.6), steel, sx * .8, .09, .2);   // лыжи-основание
      for (const z of [-2.7, -.9, .9, 2.7]) add(g, new THREE.BoxGeometry(1.76, .1, .16), steel, 0, .1, z); // поперечины
      for (const z of [-1.7, 1.4]) for (const sx of [-1, 1]) {                                            // стойки
        const h = Math.max(.3, yAt(z) - .16); add(g, new THREE.BoxGeometry(.1, h, .1), dark, sx * .55, h / 2 + .1, z);
      }
      for (const z of [-1.7, 1.4]) add(g, new THREE.BoxGeometry(1.2, .08, .1), steel, 0, yAt(z) - .14, z);  // верхние ригели
      const rail = new THREE.Group(); rail.position.set(0, 1.3, .3); rail.rotation.x = LAUNCH.pitch; g.add(rail);
      add(rail, new THREE.BoxGeometry(.14, .1, 5.9), steel, 0, -.02, 0);                                    // балка направляющей
      for (const sx of [-1, 1]) add(rail, new THREE.BoxGeometry(.05, .12, 5.9), dark, sx * .1, .03, 0);     // боковые бортики
      for (const z of [-.8, .9]) add(rail, new THREE.BoxGeometry(.2, .1, .22), dark, 0, .05, z);            // башмаки-салазки
      const dm = mkLyu(team); dm.position.set(0, .22, 0); rail.add(dm);                                     // «Лютый» на направляющей
      add(rail, new THREE.CylinderGeometry(.12, .12, 1.2, 12), olive, 0, .0, 1.9, Math.PI / 2);             // стартовый ускоритель
      add(rail, new THREE.CylinderGeometry(.09, .12, .14, 12), dark, 0, 0, 2.55, Math.PI / 2);              // сопло
      add(g, new THREE.CylinderGeometry(.015, .015, 1.4, 6), dark, -.95, .8, 2.9);                          // флагшток
      add(g, new THREE.PlaneGeometry(.55, .32), flag, -.95 + .28, 1.35, 2.9);                               // флаг команды
      g.userData.drone = dm; return g;
    }
    function padSpot() {
      const sn = Math.sin(P.yaw), cs = Math.cos(P.yaw), x = P.x - sn * LAUNCH.dist, z = P.z - cs * LAUNCH.dist;
      return { x, z, yaw: P.yaw, y: -dep(x, z) };
    }
    function padFree(sp) {                                      // ровное открытое место без стен и окопов
      if (Math.abs(sp.x) > HX - 8 || Math.abs(sp.z) > HZ - 8) return false;
      const fx = -Math.sin(sp.yaw), fz = -Math.cos(sp.yaw), px = Math.cos(sp.yaw), pz = -Math.sin(sp.yaw);
      for (let t = -3.4; t <= 6.4; t += 1.3) for (const l of [0, -1.2, 1.2]) {
        const x = sp.x + fx * t + px * l, z = sp.z + fz * t + pz * l;
        if (hit(x, z, .9) || dep(x, z) > 0) return false;
      }
      return true;
    }
    function clunk() {
      if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(38, t + .14);
      g.gain.setValueAtTime(.28, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .22);
    }
    function whoosh(x, z) {
      if (!ac || typeof wnoise !== 'function') return;
      const v = Math.max(.2, 1 - Math.hypot(x - P.x, z - P.z) / 200), t = ac.currentTime;
      const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = wnoise(); f.type = 'bandpass'; f.Q.value = .8;
      f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2600, t + .5); f.frequency.exponentialRampToValueAtTime(350, t + 1.9);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.7 * v, t + .12); g.gain.exponentialRampToValueAtTime(.001, t + 2); n.connect(f); f.connect(g); g.connect(ac.destination); n.start(t); n.stop(t + 2.1);
    }
    function puff(x, y, z, vx, vy, vz, s0, T, col) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeMap(), color: col, transparent: true, opacity: .8, depthWrite: false }));
      s.position.set(x, y, z); s.scale.setScalar(s0); scene.add(s); fxs.push({ k: 'smoke', o: s, t: 0, T, s0, vx, vy, vz });
    }
    function padRear(p) { const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw); return [p.x + sn * 2.9, p.y + .5, p.z + cs * 2.9, sn, cs]; }
    function placePad() {
      const sp = padSpot();
      if (!padFree(sp)) { msg('Здесь не поставить — нужно ровное открытое место'); return; }
      pad = Object.assign(sp, { g: mkPad(P.team), used: false, burn: 0 });
      pad.g.position.set(sp.x, sp.y, sp.z); pad.g.rotation.y = sp.yaw; scene.add(pad.g);
      const h = hold(); if (h) h.held = null;
      clunk(); msg('Установка «Лютый» готова — подойди и нажми E');
    }
    function launchFromPad() {
      const p = pad, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
      const d = { g: mkLyu(P.team), x: p.x + sn * .39, y: p.y + 1.5, z: p.z + cs * .39, hy: p.yaw, hp: LAUNCH.pitch, v: LAUNCH.v0, t: CFG.fuel, age: 0, rl: 0, spd: 5, team: P.team, pl: 1, lyu: 1, vx: 0, vy: 0, vz: 0 };
      d.g.position.set(d.x, d.y, d.z); scene.add(d.g); fl.push(d);
      p.used = true; p.burn = 1.3; p.g.userData.drone.visible = false;       // направляющая остаётся пустой
      P.yaw = p.yaw; P.pitch = LAUNCH.pitch;                                 // взгляд по оси направляющей
      const [rx, ry, rz, ax, az] = padRear(p);
      for (let i = 0; i < 18; i++) puff(rx + rnd(-.3, .3), ry + rnd(-.2, .2), rz + rnd(-.3, .3), ax * rnd(3, 10) + rnd(-1.5, 1.5), rnd(.5, 3), az * rnd(3, 10) + rnd(-1.5, 1.5), rnd(1.6, 3), rnd(1.2, 2.6), i < 6 ? 0xff9a3a : 0xb9b3a8);
      whoosh(p.x, p.z);
      P.lyu--; drPl = d; fpvO.style.display = 'none'; hud.style.display = 'block'; startEngine();
      msg('«Лютый» запущен — ведите мышью, ЛКМ / V — подрыв');
    }
    function clearPad() {
      if (pad) { scene.remove(pad.g); pad = null; }
      if (ghost) ghost.visible = false;
      handG.visible = false; epr.style.display = 'none';
    }

    /* подсказка «E» и модель в руках */
    const epr = el('position:fixed;left:50%;bottom:104px;transform:translateX(-50%);z-index:6;pointer-events:none;display:none;padding:8px 18px;background:rgba(0,0,0,.74);border:2px solid #ffb840;border-radius:5px;color:#fff;font:700 16px system-ui,sans-serif;text-shadow:0 1px 2px #000');
    epr.innerHTML = '<span style="display:inline-block;min-width:22px;padding:0 6px;margin-right:8px;border:2px solid #ffb840;border-radius:4px;color:#ffb840;text-align:center">E</span>— запустить «Лютый»';
    const handG = new THREE.Group();
    {
      const olive = M(0x4a5238, .7, .15), dark = M(0x1d1f21, .6, .4), skin = M(0xd9a47c, .8, 0), wing = M(0x6d7360, .6, .2);
      const bx = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); handG.add(m); return m; };
      bx(.36, .11, .24, olive, 0, 0, 0); bx(.14, .03, .05, dark, 0, .07, 0);                    // кейс с установкой
      bx(.03, .03, .34, dark, 0, .055, -.02).rotation.x = .2;                                    // направляющая
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .26, 8), wing); body.rotation.x = Math.PI / 2; body.position.set(0, .1, -.02); handG.add(body);
      bx(.34, .006, .06, wing, 0, .1, -.04); bx(.1, .006, .035, wing, 0, .1, .1);              // крыло и стабилизатор
      bx(.075, .075, .2, (typeof slv !== 'undefined' ? slv : olive), -.2, -.09, .12);          // рукава и кисти
      bx(.07, .06, .09, skin, -.19, -.07, .01);
      bx(.075, .075, .2, (typeof slv !== 'undefined' ? slv : olive), .2, -.09, .12);
      bx(.07, .06, .09, skin, .19, -.07, .01);
      handG.visible = false; cam.add(handG);
    }

    /* кадр: призрак при установке, подсказка E, дымок ускорителя */
    function padTick(dt) {
      if (mouseDown && !prevMD) { const hh = hold(); if (hh && hh.held === 'lyu' && !pad && !drPl && P.alive && isOn()) placePad(); }   // сенсор: кнопка «ОГОНЬ»
      prevMD = mouseDown;
      const h = hold(), play = P.alive && !P.down && P.cap <= 0 && !P.surr && !P.bike && !drPl;
      const held = !!(h && h.held === 'lyu' && play && isOn());
      const hands = held && typeof P.hu === 'number' ? P.hu < .2 : held;
      handG.visible = hands;
      if (hands) { const tt = typeof T === 'number' ? T : 0; handG.position.set(.2, -.23 + Math.sin(tt * 1.8) * .004, -.46); handG.rotation.set(.08, .12, -.05); }
      if (held && !pad && P.lyu > 0) {
        if (!ghost) { ghost = mkPad(0); ghost.traverse(o => { if (o.isMesh) { o.material = gm; o.castShadow = false; } }); scene.add(ghost); }
        const sp = padSpot(); ghostOk = padFree(sp); gm.color.setHex(ghostOk ? 0x44ff66 : 0xff4444);
        ghost.position.set(sp.x, sp.y, sp.z); ghost.rotation.y = sp.yaw; ghost.visible = true;
      } else if (ghost) ghost.visible = false;
      const near = !!(pad && !pad.used && play && isOn() && Math.hypot(P.x - pad.x, P.z - pad.z) <= LAUNCH.useR);
      epr.style.display = near ? 'block' : 'none';
      if (pad && pad.burn > 0) {
        pad.burn -= dt; const [rx, ry, rz, ax, az] = padRear(pad);
        for (let i = 0; i < 2; i++) puff(rx, ry, rz, ax * rnd(2, 7) + rnd(-1, 1), rnd(.3, 2), az * rnd(2, 7) + rnd(-1, 1), rnd(1.2, 2.2), rnd(1, 2), i ? 0xb9b3a8 : 0xff9a3a);
      }
    }
    function padReady() {
      return !!(pad && !pad.used && running && !paused && P.alive && !P.down && P.cap <= 0 && !P.surr && !P.bike && !drPl && isOn() &&
        Math.hypot(P.x - pad.x, P.z - pad.z) <= LAUNCH.useR);
    }

    function fly(d, dt) {
      const own = d === drPl; d.age += dt; d.t -= dt;
      let ty = d.age < 2.3 ? d.hy : P.yaw, tp = P.pitch;   // на разгоне держим курс направляющей
      if (d.age < 2.3) { tp = .42; d.v = Math.min(d.v + dt * 14, CFG.vCruise); }          // старт: набор высоты
      else { const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), tv = f > 0 ? CFG.vMax : f < 0 ? CFG.vMin : CFG.vCruise; d.v += (tv - d.v) * Math.min(1, dt * 1.2); }
      const dy = ((ty - d.hy + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      d.hy += clamp(dy, -CFG.turnYaw * dt, CFG.turnYaw * dt);
      d.hp = clamp(d.hp + clamp(tp - d.hp, -CFG.turnPitch * dt, CFG.turnPitch * dt), -1.35, 1.1);
      d.rl += (clamp(dy * 1.4, -.9, .9) - d.rl) * Math.min(1, dt * 4);
      const cp = Math.cos(d.hp); d.vx = -Math.sin(d.hy) * cp; d.vy = Math.sin(d.hp); d.vz = -Math.cos(d.hy) * cp;
      d.x += d.vx * d.v * dt; d.y += d.vy * d.v * dt; d.z += d.vz * d.v * dt;
      d.g.position.set(d.x, d.y, d.z); d.g.rotation.set(d.hp, d.hy, d.rl); d.g.visible = !own; d.g.userData.prop.rotation.z += dt * 90;
      if (own && eng) { eng.o1.frequency.value = 62 + d.v * .85; eng.o2.frequency.value = 31 + d.v * .42; }
      /* условия подрыва */
      let bang = d.t <= 0 || (own && d.age > 1 && mouseDown) || !P.alive || Math.abs(d.x) > HX + 25 || Math.abs(d.z) > HZ + 25;
      if (d.age > .6 && d.y < -dep(d.x, d.z) + .7) bang = true;
      if (!bang) for (const w of walls) { if (w.ro) continue; if (d.x > w.x0 && d.x < w.x1 && d.z > w.z0 && d.z < w.z1 && d.y < w.h) { bang = true; break; } }
      if (!bang && d.age > 2.3 && d.y < 9) for (const c of chars) { if (c.alive && c.team !== d.team && Math.hypot(c.x - d.x, c.z - d.z) < CFG.fuse) { bang = true; break; } }
      if (bang) { detonate(d); return; }
      if (own) hudTick(d);
    }
    const _v = new THREE.Vector3();
    function hudTick(d) {
      const gy = -dep(d.x, d.z); cam.updateMatrixWorld();
      let nd = 1e9, near = 0, n = 0;
      for (const c of chars) {
        if (!c.alive || c.team === d.team) continue;
        const dd = Math.hypot(c.x - d.x, c.z - d.z), k3 = Math.hypot(dd, d.y - 1);
        if (k3 < nd) nd = k3; if (dd < 40) near++;
        if (n < marks.length && dd < 230) {
          _v.set(c.x, 1.2, c.z).project(cam);
          if (_v.z < 1) { const m = marks[n++]; m.style.display = 'block'; m.style.left = (_v.x * .5 + .5) * innerWidth + 'px'; m.style.top = (-_v.y * .5 + .5) * innerHeight + 'px'; }
        }
      }
      for (; n < marks.length; n++) marks[n].style.display = 'none';
      _v.set(d.x + d.vx * 70, d.y + d.vy * 70, d.z + d.vz * 70).project(cam);
      vec.style.display = _v.z < 1 ? 'block' : 'none'; vec.style.left = (_v.x * .5 + .5) * innerWidth + 'px'; vec.style.top = (-_v.y * .5 + .5) * innerHeight + 'px';
      txL.textContent = 'ВЫС   ' + Math.max(0, d.y - gy | 0) + ' м\nСКР   ' + (d.v * 3.6 | 0) + ' км/ч\nКУРС  ' + (((-d.hy * 57.3) % 360 + 360) % 360 | 0) + '°';
      txR.textContent = 'ТОПЛИВО ' + Math.max(0, d.t | 0) + ' с\nЦЕЛЬ    ' + (nd < 1e8 ? (nd | 0) + ' м' : '—') + '\nВ ЗОНЕ  ' + near;
      txT.textContent = '◉ «ЛЮТЫЙ» · ударный БПЛА\nЛКМ / V — подрыв · W/S — скорость';
    }
    function tick(dt) {
      if (!running) { for (const d of fl.slice()) { scene.remove(d.g); } fl.length = 0; if (drPl && drPl.lyu) drPl = null; hud.style.display = 'none'; stopEngine(); clearPad(); }
      else if (!paused) { for (let i = fl.length - 1; i >= 0; i--) fly(fl[i], dt); padTick(dt); }
      fxTick(dt);
    }
    const _ud = updD; updD = function (dt) { _ud(dt); try { tick(dt); } catch (e) { if (!window.__lyuErr) { window.__lyuErr = 1; console.error('lyutyi', e); } } };

    /* ---------------- выдача и ввод ---------------- */
    const _sp = spawnP; spawnP = function () { _sp(); clearPad(); P.lyu = isOn() && wpn === 'ak74' ? CFG.perLife : 0; };
    const _pu = playerUpdate; playerUpdate = function (dt) {
      _pu(dt);
      try {
        if (P.lyu > 0 && isOn() && typeof inv !== 'undefined' && !drPl && inv.textContent.indexOf('Лютый') < 0)
          inv.textContent += pad && !pad.used ? ' · 🛩 «Лютый»: E у установки' : ' · 🛩 «Лютый» ×' + P.lyu + ' (5)';
      } catch (e) { }
    };
    /* слот 5 на панели внизу экрана (extras.js) */
    if (window.__INVX && window.__INVX.slots) window.__INVX.slots.push(() => {
      if (!isOn() || wpn !== 'ak74') return null;
      return [5, '🛩', 'Лютый', pad && !pad.used ? 'E' : '×' + Math.max(0, P.lyu), P.lyu > 0 || !!drPl];
    });
    addEventListener('keydown', e => {
      if (e.code !== KEY || e.repeat || !isOn()) return;
      const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) return;
      if (!running || paused || !P.alive || P.down || P.cap > 0 || P.surr || P.bike) return;
      if (drPl) { if (drPl.lyu) drPl.t = 0; return; }                              // в полёте — подрыв
      if (wpn !== 'ak74') { msg('«Лютый» доступен только оператору'); return; }
      if (pad && !pad.used) { msg('Установка стоит — подойди и нажми E'); return; }
      if (P.lyu <= 0) { msg('«Лютый» уже израсходован'); return; }
      const h = hold(); if (!h) return;
      if (h.held === 'lyu') { h.held = null; msg('Установка убрана'); }
      else { h.held = 'lyu'; msg('УСТАНОВКА «ЛЮТЫЙ»: ЛКМ — поставить'); }
    });
    /* ЛКМ с установкой в руках — поставить (до обработчиков стрельбы) */
    addEventListener('mousedown', e => {
      const h = hold();
      if (e.button !== 0 || !h || h.held !== 'lyu' || !isOn() || !running || paused || !P.alive || drPl || pad || !document.pointerLockElement) return;
      e.stopImmediatePropagation(); placePad();
    }, true);
    /* E рядом с установкой — пуск (раньше «подобрать оружие») */
    addEventListener('keydown', e => {
      if (e.code !== 'KeyE' || e.repeat || !padReady()) return;
      e.stopImmediatePropagation(); launchFromPad();
    }, true);

    /* ---------------- карточка в Мастерской ---------------- */
    if (window.DW_WORKSHOP && window.DW_WORKSHOP.register) {
      const W = window.DW_WORKSHOP, bar = W.bar;
      const SVG = '<svg viewBox="0 0 300 110" xmlns="http://www.w3.org/2000/svg"><g fill="#4f5543" stroke="#aeb59a" stroke-width="1.6" stroke-linejoin="round"><path d="M14 56l30-8 70-3 112 3 26 8-26 8-112 3-70-3z"/><path d="M118 52L96 8l22-2 40 42zM118 60L96 104l22 2 40-42z" fill="#5b614d"/><path d="M236 52l16-26 8 2-6 24zM236 60l16 26 8-2-6-24z" fill="#5b614d"/><circle cx="268" cy="56" r="15" fill="none" stroke-dasharray="3 4"/><rect x="258" y="52" width="14" height="8" fill="#1f66d8" stroke="none"/><rect x="258" y="56" width="14" height="4" fill="#ffd500" stroke="none"/><circle cx="64" cy="62" r="5" fill="#1d1f21"/></g></svg>';
      W.register({
        id: ID, type: 'drone', name: 'Лютый', ver: '1.1', author: 'Мод · mods/lyutyi.js', svg: SVG, tags: ['Беспилотник', 'Ударный', 'Оператор'],
        desc: 'Тяжёлый ударный беспилотник самолётного типа с большой боевой частью. Запускается с пусковой установки типа «Шахед», набирает высоту и летит туда, куда вы смотрите: можно пикировать на скопление врагов, на окоп или бронетехнику. Взрывается при ударе, по близости врага или по вашей команде.',
        how: 'Только роль «Оператор» · один на жизнь, слот 5. 5 — достать установку, ЛКМ — поставить, подойти и нажать E — пуск. В полёте: мышь — курс, W/S — скорость, ЛКМ или V — подрыв. Осторожно: взрыв поражает и своих. Файл мода: game/mods/lyutyi.js.',
        file: 'mods/lyutyi.js',
        stats: () => bar('Мощность', 100) + bar('Радиус взрыва', 92) + bar('Скорость', 78) + bar('Манёвренность', 42) + bar('Запас хода', 66)
      });
    }
  } catch (e) { console.error('lyutyi init', e); }
})();
