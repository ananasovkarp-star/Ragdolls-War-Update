/* =====================================================================
   МОД: КАРТА «ГОРОД»
   Огромный разрушенный город 440 x 600 м (у «Бахмута» 280 x 400):
   7 проспектов, 9 поперечных улиц, ~60 кварталов: панельные дома с
   проломами и обрушенными стенами, высотки, промзона, частный сектор,
   парки, площадь с памятником, сожжённая техника, баррикады, ежи,
   воронки, дымы пожаров, две базы команд по краям карты.
   Карта всегда одинаковая (фиксированное зерно) - в онлайне у всех
   игроков совпадает. Меняйте SEED, если хотите другой город.
   Подключается в index.html: <script src="mods/city.js"></script>
   Выбор: главное меню -> «Карта» -> «Город».
   Чтобы убрать карту: удалить эту строку из index.html.
   ===================================================================== */
(function () {
  const SEED = 20261220;

  // ---------- РАЗМЕР (читает bakhmut.js через MAP_SIZES) ----------
  // G - проспекты (север-юг), LZ - поперечные улицы (запад-восток).
  // Боты ходят по осям проспектов, поэтому ширину проезда не занимаем.
  const CITY = {
    HX: 220, HZ: 300, SPZ: 282,
    G: [-180, -120, -60, 0, 60, 120, 180],
    LZ: [240, 180, 120, 60, 0, -60, -120, -180, -240]
  };
  (window.MAP_SIZES = window.MAP_SIZES || {})[4] = CITY;

  const AVW = 9, STW = 8.5;          // половина ширины проспекта / улицы вместе с тротуаром
  const RAV = 5.5, RST = 5;          // половина ширины проезжей части
  const PI2 = Math.PI / 2;

  // ---------- ГЕНЕРАТОР СЛУЧАЙНЫХ ЧИСЕЛ ----------
  let _s = SEED;
  const R = () => { _s = (_s + 0x6D2B79F5) >>> 0; let t = _s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + R() * (b - a);
  const ri = (a, b) => Math.floor(rr(a, b + 1));
  const pk = a => a[Math.floor(R() * a.length)];
  const chance = p => R() < p;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------- ЦВЕТА ----------
  const rgb = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
  const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const PAL = [0xe0d6bc, 0xc2bdb0, 0xd2bd8c, 0xaebcc0, 0xbaa68c, 0xb2bea8, 0xcfc9ba].map(rgb);
  const CONC = [0x8d8a83, 0x77746b, 0x9a958a, 0x6a675f, 0x85807a].map(rgb);
  const BRICK = [0x7a4a3a, 0x8a5440, 0x6a4034].map(rgb);
  const FLOOR = rgb(0x4a4743), WOOD = rgb(0x5a4128), SAND = rgb(0xa8996f), WALK = rgb(0x9b988f);
  const CARC = [0x2c2a28, 0x3a2e26, 0x4a3a30, 0x2f3a44, 0x6a2a22, 0x55584a].map(rgb);
  const CONT = [0x7a2b22, 0x2c4a6a, 0x4a6a3a, 0x8a6a22, 0x5a5a5a].map(rgb);

  // ---------- ПАКЕТЫ ГЕОМЕТРИИ ----------
  // Всё статичное склеивается в несколько крупных мешей (по чанкам 60x60 м):
  // тысячи кусков стен = десятки вызовов отрисовки, а не тысячи.
  const FACE = [
    { n: [1, 0, 0], c: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
    { n: [-1, 0, 0], c: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
    { n: [0, 1, 0], c: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
    { n: [0, -1, 0], c: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
    { n: [0, 0, 1], c: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
    { n: [0, 0, -1], c: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] }
  ];
  const EU = new THREE.Euler(), MX = new THREE.Matrix4(), V3 = new THREE.Vector3(), V4 = new THREE.Vector3();

  class Batch {
    constructor(tu, tv) { this.tu = tu; this.tv = tv; this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.cnt = 0; this.boxes = 0 }
    // ориентированный параллелепипед: центр, размеры, цвет, повороты (Y, Z, X)
    add(cx, cy, cz, sx, sy, sz, col, ry, rz, rx) {
      ry = ry || 0; rz = rz || 0; rx = rx || 0;
      const rot = ry || rz || rx, hx = sx / 2, hy = sy / 2, hz = sz / 2, tu = this.tu, tv = this.tv;
      if (rot) { EU.set(rx, ry, rz, 'YXZ'); MX.makeRotationFromEuler(EU) }
      const flat = !rot && cy - hy < .05;
      this.boxes++;
      for (let f = 0; f < 6; f++) {
        if (f === 3 && flat) continue;
        const F = FACE[f]; V4.set(F.n[0], F.n[1], F.n[2]); if (rot) V4.applyMatrix4(MX);
        const nx = V4.x, ny = V4.y, nz = V4.z, sh = 1 + (R() - .5) * .08, base = this.cnt;
        for (let k = 0; k < 4; k++) {
          const q = F.c[k]; V3.set(q[0] * hx, q[1] * hy, q[2] * hz); if (rot) V3.applyMatrix4(MX);
          const wx = V3.x + cx, wy = V3.y + cy, wz = V3.z + cz;
          this.p.push(wx, wy, wz); this.n.push(nx, ny, nz);
          let u, v;
          if (Math.abs(ny) > .7) { u = wx / this.tv; v = wz / this.tv }
          else if (Math.abs(nx) > Math.abs(nz)) { u = wz / tu; v = wy / tv }
          else { u = wx / tu; v = wy / tv }
          this.u.push(u, v); this.c.push(col[0] * sh, col[1] * sh, col[2] * sh);
        }
        this.i.push(base, base + 1, base + 2, base, base + 2, base + 3); this.cnt += 4;
      }
    }
    mesh(mat) {
      if (!this.cnt) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      g.setIndex(this.i); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
    }
  }

  // ---------- ТЕКСТУРЫ (рисуются один раз) ----------
  let TX = null;
  function textures() {
    if (TX) return TX;
    const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t };
    const noise = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { const v = Math.random() < .5 ? 0 : 255; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + a + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2) } };
    TX = {};
    // фасад панельного дома: 4 окна подряд (14.4 м x 3.4 м), часть выбита, копоть, потёки
    TX.facade = mk(1024, 256, (g, w, h) => {
      g.fillStyle = '#e4e0d4'; g.fillRect(0, 0, w, h); noise(g, w, h, 9000, .05);
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(70,60,50,' + (.04 + Math.random() * .07) + ')'; g.fillRect(Math.random() * w, Math.random() * h * .8, 5 + Math.random() * 30, 20 + Math.random() * 90) }
      g.fillStyle = 'rgba(0,0,0,.15)'; for (let k = 0; k < 4; k++) g.fillRect(k * w / 4, 0, 2, h); g.fillRect(0, h - 5, w, 5);
      const kinds = [0, 1, 0, 2];
      kinds.forEach((kd, k) => {
        const cx = (k + .5) * w / 4, ww = 108, wh = 128, x = cx - ww / 2, y = 50;
        g.fillStyle = '#cdc8ba'; g.fillRect(x - 6, y - 6, ww + 12, wh + 12);
        if (kd === 1) {
          g.fillStyle = '#050607'; g.fillRect(x, y, ww, wh);
          const gr = g.createLinearGradient(0, y - 70, 0, y); gr.addColorStop(0, 'rgba(25,18,12,0)'); gr.addColorStop(1, 'rgba(25,18,12,.6)'); g.fillStyle = gr; g.fillRect(x - 16, y - 70, ww + 32, 70);
        } else {
          g.fillStyle = '#161a1f'; g.fillRect(x, y, ww, wh);
          g.fillStyle = 'rgba(140,160,180,.22)'; g.beginPath(); g.moveTo(x, y + wh); g.lineTo(x + ww * .55, y); g.lineTo(x + ww * .8, y); g.lineTo(x + ww * .25, y + wh); g.fill();
          g.fillStyle = '#cdc8ba'; g.fillRect(cx - 2, y, 4, wh); g.fillRect(x, y + wh * .45, ww, 4);
          if (kd === 2) { g.fillStyle = 'rgba(120,70,60,.75)'; g.fillRect(x, y, ww * .45, wh * .7) }
        }
        g.fillStyle = '#a9a496'; g.fillRect(x - 10, y + wh + 6, ww + 20, 7);
      });
    });
    TX.plain = mk(256, 256, (g, w, h) => {
      g.fillStyle = '#d6d3cb'; g.fillRect(0, 0, w, h); noise(g, w, h, 4500, .07);
      for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(40,36,30,' + (.05 + Math.random() * .08) + ')'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 4 + Math.random() * 22, 0, 7); g.fill() }
      g.strokeStyle = 'rgba(30,28,24,.35)'; g.lineWidth = 1.2;
      for (let i = 0; i < 6; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - .5) * 40; y += (Math.random() - .5) * 40; g.lineTo(x, y) } g.stroke() }
    });
    TX.metal = mk(256, 256, (g, w, h) => {
      g.fillStyle = '#8f9396'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 4, 0, 2, h) }
      for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(120,70,36,' + (.1 + Math.random() * .2) + ')'; g.fillRect(Math.random() * w, Math.random() * h * .6, 3 + Math.random() * 12, 40 + Math.random() * 140) }
      noise(g, w, h, 2500, .06);
    });
    TX.asphalt = mk(256, 256, (g, w, h) => {
      g.fillStyle = '#3b3b3d'; g.fillRect(0, 0, w, h); noise(g, w, h, 9000, .09);
      for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(20,20,22,' + (.1 + Math.random() * .15) + ')'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 6 + Math.random() * 30, 4 + Math.random() * 18, Math.random() * 3, 0, 7); g.fill() }
      g.strokeStyle = 'rgba(10,10,12,.7)'; g.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - .5) * 50; y += (Math.random() - .5) * 50; g.lineTo(x, y) } g.stroke() }
    });
    TX.dust = mk(256, 256, (g, w, h) => {
      g.fillStyle = '#7b756a'; g.fillRect(0, 0, w, h); noise(g, w, h, 8000, .08);
      for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(' + (Math.random() < .5 ? '40,34,28' : '150,140,120') + ',.1)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 8 + Math.random() * 40, 0, 7); g.fill() }
    });
    TX.dash = mk(16, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(225,222,205,.9)'; g.fillRect(4, 4, 8, 28) });
    return TX;
  }
  const rep = (t, rx, ry) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(rx, ry); return c };

  let MT = null;
  function materials() {
    if (MT) return MT;
    const T = textures(), S = (map, extra) => new THREE.MeshStandardMaterial(Object.assign({ map, vertexColors: true, roughness: .96, metalness: 0 }, extra || {}));
    MT = { f: S(T.facade), p: S(T.plain), m: S(T.metal, { roughness: .8, metalness: .25 }) };
    return MT;
  }

  // ---------- ЧАНКИ ----------
  let CH, NW, NF, NL;
  const chunk = (x, z) => {
    const k = Math.floor((x + 400) / 60) + ',' + Math.floor((z + 400) / 60); let c = CH.get(k);
    if (!c) CH.set(k, c = { f: new Batch(14.4, 3.4), p: new Batch(4, 4), m: new Batch(4, 4) });
    return c;
  };
  const AB = (x0, x1, z0, z1, h, y0, ro) => { const w = { x0, x1, z0, z1, h }; if (y0) w.y0 = y0; if (ro) w.ro = 1; walls.push(w); NW++ };
  const smoke = (x, z, y) => { if (NF < 34) { NF++; fire(x, z, y) } };
  const glow = (x, y, z) => { if (NL < 3) { NL++; lamps++; const l = new THREE.PointLight(0xffa850, 1.6, 14); l.position.set(x, y, z); scene.add(l) } };
  const off = (lx, lz, yaw) => [lx * Math.cos(yaw) + lz * Math.sin(yaw), -lx * Math.sin(yaw) + lz * Math.cos(yaw)];

  // ---------- КУЧИ ОБЛОМКОВ ----------
  function heap(S, cx, cz, rx, rz, hmax, n) {
    for (let i = 0; i < n; i++) {
      const a = rr(0, 6.283), d = Math.sqrt(R()), x = cx + Math.cos(a) * d * rx, z = cz + Math.sin(a) * d * rz;
      const s = rr(.35, 1.3), h = Math.max(.15, hmax * (1 - d * .8) * rr(.4, 1));
      S.p.add(x, h * .5, z, s * rr(.8, 1.6), Math.min(h, s), s * rr(.8, 1.6), chance(.25) ? pk(BRICK) : pk(CONC), rr(0, 3), rr(-.3, .3), rr(-.3, .3));
    }
  }

  // ---------- СТЕНА ЗДАНИЯ: проломы, обрушенные участки, рваный верх ----------
  // ax=0: стена идёт вдоль X на z=c;  ax=1: вдоль Z на x=c.  o.sgn: куда смотрит наружу.
  function wallLine(S, ax, c, a, b, H, o) {
    const T = o.T || .5, B = o.metal ? S.m : S.f, len = b - a;
    const box = (u0, u1, y0, y1, col, th) => {
      th = th || T;
      if (ax === 0) B.add((u0 + u1) / 2, (y0 + y1) / 2, c, u1 - u0, y1 - y0, th, col);
      else B.add(c, (y0 + y1) / 2, (u0 + u1) / 2, th, y1 - y0, u1 - u0, col);
    };
    const coll = (u0, u1, h, y0, ro) => ax === 0 ? AB(u0, u1, c - T / 2, c + T / 2, h, y0, ro) : AB(c - T / 2, c + T / 2, u0, u1, h, y0, ro);
    const wp = (u, d) => ax === 0 ? [u, c + d] : [c + d, u];
    const col = k => mul(o.col, k);

    // 1. проломы
    const br = [];
    for (let t = 0; t < 30 && br.length < o.nb; t++) {
      const kind = o.inner ? 'door' : pk(['door', 'door', 'blast', 'blast', 'collapse']);
      const w = kind === 'door' ? rr(1.5, 2.4) : kind === 'blast' ? rr(2.6, 6) : rr(4, 9);
      if (len < w + 4) continue;
      const s = rr(a + 1.5, b - 1.5 - w);
      if (br.some(q => s < q.e + 1.8 && s + w > q.s - 1.8)) continue;
      br.push({ s, e: s + w, kind, hg: kind === 'door' ? Math.min(2.4, H - .3) : kind === 'blast' ? Math.min(rr(2.8, 7), H - .4) : 0 });
    }
    br.sort((p, q) => p.s - q.s);

    // 2. сплошные участки, разбитые на «пролёты» с разной высотой обрушения
    const sol = []; let cur = a;
    for (const q of br) { if (q.s > cur + .05) sol.push([cur, q.s]); cur = q.e }
    if (b > cur + .05) sol.push([cur, b]);
    const minH = Math.min(H, 1.6);
    for (const [s0, s1] of sol) {
      const nB = Math.max(1, Math.round((s1 - s0) / 4.2)), bw = (s1 - s0) / nB; let hmin = 1e9;
      for (let k = 0; k < nB; k++) {
        const u0 = s0 + k * bw, u1 = u0 + bw;
        let h = chance(.22) ? H : H * (1 - o.dmg * Math.pow(R(), .8) * 1.35);
        h = Math.max(h, minH); hmin = Math.min(hmin, h);
        const sh = o.burn ? .42 : (chance(.15) ? .72 : 1);
        box(u0, u1 + .02, 0, h, col(sh));
        if (h < H - .5 && chance(.65)) {                       // зубец рваного края
          const jw = rr(.7, Math.min(2.2, bw * .7)), ju = rr(u0, u1 - jw);
          box(ju, ju + jw, h, Math.min(H + .5, h + rr(.4, 1.5)), col(sh * .9));
        }
      }
      coll(s0, s1, Math.max(1.6, hmin * .98));
    }

    // 3. проломы: перемычка сверху, свисающие обломки, груды кирпича
    for (const q of br) {
      const w = q.e - q.s, mid = (q.s + q.e) / 2;
      if (q.kind === 'collapse') {
        const [hx, hz] = wp(mid, 0);
        heap(S, hx, hz, w * .55, 1.6, .85, ri(8, 14)); coll(q.s, q.e, .8, 0, true);
      } else {
        const lt = Math.max(q.hg + .3, Math.min(H, H * (1 - o.dmg * R() * .9)));
        if (lt > q.hg + .25) { box(q.s, q.e, q.hg, lt, col(o.burn ? .42 : .85)); coll(q.s, q.e, lt, q.hg, true) }
        if (q.kind === 'blast') {
          for (let k = 0; k < 3; k++) { const ju = rr(q.s, q.e - .5); box(ju, Math.min(q.e, ju + rr(.35, .9)), q.hg - rr(.2, .7), q.hg, col(.8)) }
          const [hx, hz] = wp(mid, o.sgn * rr(1.3, 2.4)); heap(S, hx, hz, w * .5 + 1, 1.4, .8, ri(5, 9));
        }
      }
    }
  }

  // ---------- ЗДАНИЕ ----------
  // o: nf - этажей, FH - высота этажа, dmg 0..1 - степень разрушения, col, burn, metal
  function building(S, x0, x1, z0, z1, o) {
    const FH = o.FH || 3.4, nf = o.nf, H = nf * FH, T = .5, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const col = o.col || pk(PAL), dmg = clamp(o.dmg, .12, .92);
    const nbl = len => (len < 9 ? 1 : len < 18 ? 2 : len < 30 ? 3 : 4) + (dmg > .55 ? 1 : 0);
    const wo = (len, sgn) => ({ col, dmg, burn: o.burn, metal: o.metal, nb: nbl(len), sgn });
    wallLine(S, 0, z0 + T / 2, x0, x1, H, wo(w, -1));
    wallLine(S, 0, z1 - T / 2, x0, x1, H, wo(w, 1));
    wallLine(S, 1, x0 + T / 2, z0 + T, z1 - T, H, wo(d, -1));
    wallLine(S, 1, x1 - T / 2, z0 + T, z1 - T, H, wo(d, 1));
    NB++;

    S.p.add(cx, .03, cz, w - 2 * T, .06, d - 2 * T, FLOOR);
    // перекрытия: часть плит обрушена, часть висит перекошенной
    if (!o.metal) for (let j = 1; j <= nf; j++) {
      const y = j * FH, keep = (j === nf ? .28 : .6) * (1.2 - dmg);
      for (let x = x0 + T; x < x1 - T - .1; x += 5.5) for (let z = z0 + T; z < z1 - T - .1; z += 5.5) {
        if (!chance(keep)) continue;
        const sx = Math.min(5.5, x1 - T - x), sz = Math.min(5.5, z1 - T - z), tilt = chance(.35);
        S.p.add(x + sx / 2, y - .15, z + sz / 2, sx, .3, sz, pk(CONC), 0, tilt ? rr(-.2, .2) : 0, tilt ? rr(-.2, .2) : 0);
      }
    } else {                                                   // ферма крыши цеха
      for (let x = x0 + 3; x < x1 - 2; x += 6) if (chance(.7)) S.p.add(x, H - .3, cz, .3, .5, d - 1, rgb(0x55504a), 0, 0, chance(.3) ? rr(-.15, .15) : 0);
    }
    // колонны
    const cstep = o.metal ? 9 : 7;
    for (let x = x0 + 6; x < x1 - 4; x += cstep) for (let z = z0 + 6; z < z1 - 4; z += cstep) {
      if (chance(.35)) continue;
      const ch = Math.max(1.2, H * rr(.3, 1)); S.p.add(x, ch / 2, z, .6, ch, .6, pk(CONC));
      if (ch > 2) AB(x - .3, x + .3, z - .3, z + .3, ch);
    }
    // внутренняя перегородка с проёмом
    if (!o.metal && d >= 10 && w >= 14 && chance(.6)) {
      const zc = z0 + d * rr(.4, .6);
      wallLine(S, 0, zc, x0 + T, x1 - T, Math.min(H, FH), { T: .3, inner: true, dmg: .35, nb: 1, col, burn: o.burn, sgn: 1 });
    }
    // мебель и мусор внутри
    for (let i = 0, n = Math.round(w * d / 45); i < n; i++) {
      const s = rr(.5, 1.5);
      S.p.add(rr(x0 + 1.2, x1 - 1.2), s * .35, rr(z0 + 1.2, z1 - 1.2), s * rr(.8, 1.6), s * .7, s * rr(.6, 1.2), chance(.5) ? WOOD : pk(CONC), rr(0, 3));
    }
    // пожар
    if (o.burn || chance(.12)) { smoke(cx, cz, rr(1, 3)); if (o.burn && chance(.4)) glow(cx, 2.2, cz) }
  }

  // двускатная крыша, частично сорванная (дома частного сектора)
  function gable(S, x0, x1, z0, z1, h, dmg) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rc = rgb(0x6a3a2a);
    for (const s of [-1, 1]) if (!chance(dmg)) S.p.add(cx, h + .7, cz + s * d / 4, w + .8, .18, d / 2 + .7, rc, 0, 0, -s * .5);
  }

  // ---------- ТЕХНИКА И ПРЕПЯТСТВИЯ ----------
  function car(S, x, z, yaw, burnt) {
    const c = pk(CARC), [ox, oz] = off(-.25, 0, yaw), ca = Math.abs(Math.cos(yaw)), sa = Math.abs(Math.sin(yaw));
    S.p.add(x, .55, z, 4.3, .75, 1.8, c, yaw);
    S.p.add(x + ox, 1.15, z + oz, 2.3, .6, 1.6, mul(c, .9), yaw);
    for (const [lx, lz] of [[-1.4, -.85], [-1.4, .85], [1.4, -.85], [1.4, .85]]) { const [wx, wz] = off(lx, lz, yaw); S.p.add(x + wx, .32, z + wz, .7, .64, .3, rgb(0x141414), yaw) }
    const hx = 2.15 * ca + .9 * sa, hz = 2.15 * sa + .9 * ca;
    AB(x - hx, x + hx, z - hz, z + hz, 1.5);
    if (burnt && chance(.3)) smoke(x, z, 1.2);
  }
  function bus(S, x, z, yaw) {
    const c = pk([rgb(0x2f3a44), rgb(0x6a5a22), rgb(0x3a3a38)]), ca = Math.abs(Math.cos(yaw)), sa = Math.abs(Math.sin(yaw));
    S.p.add(x, 1.7, z, 10.5, 2.9, 2.6, c, yaw);
    for (const lx of [-3.2, 3.2]) for (const lz of [-1.3, 1.3]) { const [wx, wz] = off(lx, lz, yaw); S.p.add(x + wx, .5, z + wz, 1.0, 1, .35, rgb(0x141414), yaw) }
    const hx = 5.25 * ca + 1.3 * sa, hz = 5.25 * sa + 1.3 * ca;
    AB(x - hx, x + hx, z - hz, z + hz, 3.1);
    smoke(x, z, 1.5);
  }
  function tank(S, x, z, yaw) {
    const hull = rgb(0x3a3d30), ca = Math.abs(Math.cos(yaw)), sa = Math.abs(Math.sin(yaw)), [tx, tz] = off(-.4, 0, yaw), [bx, bz] = off(2.6, 0, yaw);
    S.p.add(x, 1.0, z, 6.3, 1.1, 2.7, hull, yaw);
    for (const lz of [-1.5, 1.5]) { const [wx, wz] = off(0, lz, yaw); S.p.add(x + wx, .5, z + wz, 6.6, 1, .6, rgb(0x1b1a18), yaw) }
    S.p.add(x + tx, 1.95, z + tz, 2.8, .85, 2.3, mul(hull, .9), yaw + rr(-.4, .4));
    S.p.add(x + bx, 2.0, z + bz, 3.4, .22, .22, rgb(0x26231f), yaw + rr(-.2, .2), rr(-.08, .1));
    const hx = 3.3 * ca + 1.5 * sa, hz = 3.3 * sa + 1.5 * ca;
    AB(x - hx, x + hx, z - hz, z + hz, 2.4);
    smoke(x, z, 1.8);
  }
  function container(S, x, z, yaw, stack) {
    const c = pk(CONT), ca = Math.abs(Math.cos(yaw)), sa = Math.abs(Math.sin(yaw));
    for (let k = 0; k <= (stack ? 1 : 0); k++) S.p.add(x, 1.3 + k * 2.6, z, 6.1, 2.55, 2.4, mul(c, k ? .85 : 1), yaw);
    const hx = 3.05 * ca + 1.2 * sa, hz = 3.05 * sa + 1.2 * ca;
    AB(x - hx, x + hx, z - hz, z + hz, stack ? 5.2 : 2.6);
  }
  function jersey(S, x, z, yaw) {
    const ca = Math.abs(Math.cos(yaw)), sa = Math.abs(Math.sin(yaw));
    S.p.add(x, .45, z, 2.4, .9, .6, pk(CONC), yaw); S.p.add(x, .12, z, 2.4, .24, 1.0, pk(CONC), yaw);
    AB(x - (1.2 * ca + .5 * sa), x + (1.2 * ca + .5 * sa), z - (1.2 * sa + .5 * ca), z + (1.2 * sa + .5 * ca), .9);
  }
  function sandbags(S, x, z, yaw, len) {
    const ca = Math.abs(Math.cos(yaw)), sa = Math.abs(Math.sin(yaw));
    S.p.add(x, .5, z, len, 1.0, .9, SAND, yaw); S.p.add(x, 1.0, z, len * .9, .5, .7, mul(SAND, .92), yaw);
    AB(x - (len / 2 * ca + .45 * sa), x + (len / 2 * ca + .45 * sa), z - (len / 2 * sa + .45 * ca), z + (len / 2 * sa + .45 * ca), 1.2);
  }
  function hedgehog(S, x, z) {                                 // противотанковый «ёж»
    const c = rgb(0x4a4642);
    S.p.add(x, .8, z, 2.2, .14, .14, c, 0, .0, .0); S.p.add(x, .8, z, 2.2, .14, .14, c, PI2, 0, 0);
    S.p.add(x, .8, z, .14, 2.2, .14, c); S.p.add(x, .8, z, 2.2, .14, .14, c, .8, .8, 0);
    AB(x - .9, x + .9, z - .9, z + .9, 1.6);
  }
  function lamp(S, x, z, fallen) {
    const c = rgb(0x4a4a46);
    if (fallen) { const a = rr(0, 6.28); S.p.add(x, .2, z, 6.5, .18, .18, c, a, rr(-.05, .05), 0); S.p.add(x + Math.cos(a) * 3.6, .2, z - Math.sin(a) * 3.6, 1.4, .14, .14, c, a) }
    else { S.p.add(x, 3.2, z, .18, 6.4, .18, c); S.p.add(x + .5, 6.4, z, 1.4, .14, .14, c) }
  }
  function wallStump(S, x, z, yaw, len, h) {                  // остаток стены
    const ca = Math.abs(Math.cos(yaw)), sa = Math.abs(Math.sin(yaw)), c = mul(pk(PAL), .8);
    S.f.add(x, h / 2, z, len, h, .5, c, yaw);
    if (chance(.6)) S.f.add(x + Math.cos(yaw) * len * .2, h + .35, z - Math.sin(yaw) * len * .2, len * .4, .7, .5, mul(c, .9), yaw);
    AB(x - (len / 2 * ca + .25 * sa), x + (len / 2 * ca + .25 * sa), z - (len / 2 * sa + .25 * ca), z + (len / 2 * sa + .25 * ca), Math.max(1.6, h));
  }

  // ---------- ТИПЫ КВАРТАЛОВ ----------
  // L: границы участка + dmg (степень разрушения: в центре сильнее)
  const bo = (L, nf, extra) => Object.assign({ nf: nf || ri(3, 5), dmg: L.dmg + rr(-.1, .15), col: pk(PAL), burn: chance(.2) }, extra || {});

  function lotSlabs(S, L, vert) {
    const m = 2, hd = rr(10, 13);
    for (const side of [0, 1]) {
      if (!vert) {
        const w = Math.min(L.w - 2 * m, rr(26, 40)), x0 = rr(L.x0 + m, L.x1 - m - w), z0 = side ? L.z1 - m - hd : L.z0 + m;
        building(S, x0, x0 + w, z0, z0 + hd, bo(L));
      } else {
        const d = Math.min(L.d - 2 * m, rr(26, 40)), z0 = rr(L.z0 + m, L.z1 - m - d), x0 = side ? L.x1 - m - hd : L.x0 + m;
        building(S, x0, x0 + hd, z0, z0 + d, bo(L));
      }
    }
    for (let i = 0; i < 4; i++) heap(S, rr(L.x0 + 4, L.x1 - 4), rr(L.z0 + 4, L.z1 - 4), 2.5, 2.5, 1, 7);
  }
  function lotQuad(S, L) {
    const m = 2, cw = (L.w - 3 * m) / 2, cd = (L.d - 3 * m) / 2;
    for (const ix of [0, 1]) for (const iz of [0, 1]) {
      const w = rr(11, cw), d = rr(10, cd), x0 = L.x0 + m + ix * (cw + m) + rr(0, cw - w), z0 = L.z0 + m + iz * (cd + m) + rr(0, cd - d);
      if (chance(.12)) heap(S, x0 + w / 2, z0 + d / 2, w / 2, d / 2, 1.8, 14); else building(S, x0, x0 + w, z0, z0 + d, bo(L, ri(2, 4)));
    }
  }
  function lotTower(S, L) {
    const w = rr(14, 18), d = rr(14, 18), x0 = L.cx - w / 2 + rr(-3, 3), z0 = L.z0 + 2.5;
    building(S, x0, x0 + w, z0, z0 + d, bo(L, ri(7, 10), { dmg: L.dmg + .18 }));
    const aw = rr(26, L.w - 4), x1 = rr(L.x0 + 2, L.x1 - 2 - aw), ad = 9;
    building(S, x1, x1 + aw, L.z1 - 2 - ad, L.z1 - 2, bo(L, ri(1, 2)));
    heap(S, L.cx, L.cz + 4, 5, 3, 1.4, 12);
  }
  function lotCourt(S, L) {
    const m = 2, t = 11;
    building(S, L.x0 + m, L.x1 - m, L.z0 + m, L.z0 + m + t, bo(L));
    building(S, L.x0 + m, L.x0 + m + t, L.z0 + m + t + 1, L.z1 - m, bo(L));
    if (chance(.75)) building(S, L.x1 - m - t, L.x1 - m, L.z0 + m + t + 1, L.z1 - m, bo(L));
    heap(S, L.cx, L.cz + 6, 6, 5, 1.2, 14);
    if (chance(.6)) car(S, L.cx + rr(-4, 4), L.cz + rr(2, 12), rr(0, 3), true);
  }
  function lotIndustrial(S, L) {
    const w = rr(28, L.w - 4), d = rr(20, L.d - 14), x0 = rr(L.x0 + 2, L.x1 - 2 - w), z0 = L.z0 + 2 + rr(0, 2);
    building(S, x0, x0 + w, z0, z0 + d, { nf: 1, FH: rr(7, 9), dmg: L.dmg + .1, col: rgb(0xa8aaa6), metal: true, burn: chance(.25) });
    const zs = z0 + d + 3;
    for (let i = 0, n = ri(3, 6); i < n; i++) container(S, L.x0 + 5 + i * (L.w - 10) / Math.max(1, n - 1) * .9, zs + rr(0, 2), chance(.8) ? 0 : PI2, chance(.3));
    if (chance(.5)) tank(S, rr(L.x0 + 10, L.x1 - 10), rr(L.z1 - 6, L.z1 - 4), 0);
  }
  function lotHouses(S, L) {                                   // частный сектор
    const n = ri(3, 4), step = L.d / n;
    for (let i = 0; i < n; i++) {
      const w = rr(8, Math.min(12, L.w - 4)), d = rr(7, Math.min(10, step - 3)), x0 = rr(L.x0 + 1.5, L.x1 - 1.5 - w), z0 = L.z0 + i * step + rr(1, step - d - 1);
      if (chance(.2)) { heap(S, x0 + w / 2, z0 + d / 2, w / 2, d / 2, 1.5, 12); continue }
      const nf = ri(1, 2), o = bo(L, nf, { FH: 3.1, col: pk([rgb(0xd8c9a8), rgb(0xb88a68), rgb(0xc4bfae), rgb(0xa8b0a4)]) });
      building(S, x0, x0 + w, z0, z0 + d, o); gable(S, x0, x0 + w, z0, z0 + d, nf * 3.1, o.dmg);
      if (chance(.5)) S.p.add(x0 + w / 2, .6, z0 - 3, w + 2, 1.2, .2, WOOD);       // забор
      if (chance(.4)) tcPush(x0 + w + 2, z0 + d / 2, 1);
    }
  }
  function lotRubble(S, L) {                                   // квартал сровнен с землёй
    for (let i = 0, n = ri(5, 8); i < n; i++) {
      const x = rr(L.x0 + 5, L.x1 - 5), z = rr(L.z0 + 5, L.z1 - 5), r = rr(2.5, 5);
      heap(S, x, z, r, r, rr(1.4, 2.4), 22); AB(x - r * .6, x + r * .6, z - r * .6, z + r * .6, 1.5);
    }
    for (let i = 0, n = ri(8, 14); i < n; i++) wallStump(S, rr(L.x0 + 3, L.x1 - 3), rr(L.z0 + 3, L.z1 - 3), pk([0, PI2]), rr(3, 8), rr(1.2, 3.2));
    for (let i = 0, n = ri(2, 3); i < n; i++) car(S, rr(L.x0 + 4, L.x1 - 4), rr(L.z0 + 4, L.z1 - 4), rr(0, 3), true);
    smoke(L.cx, L.cz, 1);
  }
  function lotPark(S, L) {
    for (let i = 0, n = ri(18, 28); i < n; i++) tcPush(rr(L.x0 + 2, L.x1 - 2), rr(L.z0 + 2, L.z1 - 2), chance(.55) ? 1 : 0);
    for (let i = 0; i < 6; i++) { const x = rr(L.x0 + 4, L.x1 - 4), z = rr(L.z0 + 4, L.z1 - 4), y = rr(0, 3); S.p.add(x, .45, z, 1.8, .12, .5, WOOD, y); S.p.add(x, .22, z, 1.6, .3, .4, pk(CONC), y) }
    if (chance(.6)) building(S, L.cx - 4, L.cx + 4, L.cz - 3, L.cz + 3, bo(L, 1, { FH: 3.2, dmg: .8 }));
    for (let i = 0; i < 3; i++) crater(rr(L.x0 + 5, L.x1 - 5), rr(L.z0 + 5, L.z1 - 5), rr(1.8, 3.4));
    smoke(rr(L.x0 + 6, L.x1 - 6), rr(L.z0 + 6, L.z1 - 6), 1);
  }
  function lotPlaza(S, L) {
    const cx = L.cx, cz = L.cz, g = rgb(0x8f8c84);
    S.p.add(cx, .06, cz, L.w - 2, .12, L.d - 2, g);
    S.p.add(cx, .3, cz, 11, .6, 11, pk(CONC)); S.p.add(cx, .85, cz, 8, .5, 8, pk(CONC)); S.p.add(cx, 1.35, cz, 5, .5, 5, pk(CONC));
    S.p.add(cx, 5.1, cz, 1.8, 7.5, 1.8, rgb(0x9a958a));                // обелиск
    S.p.add(cx + 5, .8, cz + 3, 1.6, 1.4, 4.2, rgb(0x9a958a), .5, .15, .1);   // сбитая верхушка
    AB(cx - 5.5, cx + 5.5, cz - 5.5, cz + 5.5, 1.5);
    for (const [dx, dz] of [[-14, -4], [14, 6], [-4, 15], [6, -15]]) if (chance(.8)) sandbags(S, cx + dx, cz + dz, dx ? 0 : PI2, 5);
    bus(S, cx - 13, cz + 12, 0.1); car(S, cx + 13, cz - 11, 1.2, true);
    for (let i = 0; i < 4; i++) crater(cx + rr(-16, 16), cz + rr(-16, 16), rr(1.5, 2.8));
    smoke(cx + 12, cz, 1); smoke(cx - 12, cz - 8, 1);
  }
  function yard(S, L, sgn) {                                   // база команды
    const zin = sgn > 0 ? L.z0 : L.z1, zo = zin + sgn * 14, zc = zin + sgn * 26;
    const nearG = x => CITY.G.some(g => Math.abs(x - g) < 11);
    for (let x = -208; x < 208; x += 3) if (!nearG(x) && chance(.7)) jersey(S, x, zin + sgn * 3.5, 0);      // линия заграждений с проходами
    for (const x of [-190, -150, 150, 190]) { sandbags(S, x - 3, zo, 0, 5); sandbags(S, x + 3, zo, 0, 5); sandbags(S, x, zo + sgn * 3, PI2, 5) }
    for (let i = 0; i < 6; i++) container(S, (i < 3 ? -1 : 1) * (110 + (i % 3) * 36), zc + sgn * rr(0, 8), 0, chance(.4));
    for (const x of [-170, -120, 120, 170]) {                  // палатки
      const w = 6, d = 4.5; S.p.add(x, 1.2, zc - sgn * 8, w, 2.4, d, rgb(0x5a6342));
      S.p.add(x, 2.6, zc - sgn * 8 - 1.2, w + .6, .1, d / 2 + .5, rgb(0x6a7350), 0, 0, -.4); S.p.add(x, 2.6, zc - sgn * 8 + 1.2, w + .6, .1, d / 2 + .5, rgb(0x6a7350), 0, 0, .4);
      AB(x - w / 2, x + w / 2, zc - sgn * 8 - d / 2, zc - sgn * 8 + d / 2, 2.4);
    }
    for (const x of [-95, 95]) { tank(S, x, zo + sgn * 8, PI2 * (sgn > 0 ? 1 : -1)) }
    for (let i = 0; i < 12; i++) crater(rr(-200, 200), zin + sgn * rr(4, 40), rr(1.2, 2.8));
  }
  const tcList = [];
  const tcPush = (x, z, dead) => tcList.push(dead ? [x, z, rr(.9, 1.3), 1] : [x, z, rr(.9, 1.4)]);

  // ---------- ЗЕМЛЯ, ДОРОГИ, РАЗМЕТКА ----------
  function groundAndRoads() {
    const T = textures(), HX = CITY.HX, HZ = CITY.HZ, gw = 2 * HX + 200, gh = 2 * HZ + 200;
    const plane = (w, l, x, y, z, map, rx, ry, st, po) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshStandardMaterial(Object.assign({ map: rep(map, rx, ry), roughness: .95 }, po ? { polygonOffset: true, polygonOffsetFactor: -po, polygonOffsetUnits: -po } : {})));
      m.rotation.set(-PI2, 0, st ? PI2 : 0); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m;
    };
    plane(gw, gh, 0, 0, 0, T.dust, gw / 8, gh / 8);
    for (const lz of CITY.LZ) plane(2 * RST, 2 * HX, 0, .02, lz, T.asphalt, 2 * RST / 8, 2 * HX / 8, true, 1);
    for (const g of CITY.G) plane(2 * RAV, 2 * HZ, g, .022, 0, T.asphalt, 2 * RAV / 8, 2 * HZ / 8, false, 2);
    const dash = (len, x, z, st) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(.35, len), new THREE.MeshBasicMaterial({ map: rep(T.dash, 1, len / 8), transparent: true, alphaTest: .4, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      m.rotation.set(-PI2, 0, st ? PI2 : 0); m.position.set(x, .03, z); scene.add(m);
    };
    for (const g of CITY.G) dash(2 * CITY.HZ - 20, g, 0, false);
    for (const lz of CITY.LZ) dash(2 * CITY.HX - 20, 0, lz, true);
  }

  // ---------- ГЛАВНАЯ СБОРКА ----------
  let NB;
  window.T12 = function (tc) {
    HOLES = []; lamps = 0; gnd.visible = false;
    _s = SEED; CH = new Map(); NW = 0; NF = 0; NL = 0; NB = 0; tcList.length = 0;
    const M = materials(), HX = CITY.HX, HZ = CITY.HZ;
    groundAndRoads();

    // границы участков между улицами
    const GA = CITY.G.slice().sort((a, b) => a - b), LA = CITY.LZ.slice().sort((a, b) => a - b);
    const xs = [[-HX + 5, GA[0] - AVW]]; for (let i = 0; i < GA.length - 1; i++) xs.push([GA[i] + AVW, GA[i + 1] - AVW]); xs.push([GA[GA.length - 1] + AVW, HX - 5]);
    const zs = [[-HZ + 5, LA[0] - STW]]; for (let i = 0; i < LA.length - 1; i++) zs.push([LA[i] + STW, LA[i + 1] - STW]); zs.push([LA[LA.length - 1] + STW, HZ - 5]);
    const ci = (xs.length - 1) / 2;                            // столбцы возле центра

    for (let j = 0; j < zs.length; j++) for (let i = 0; i < xs.length; i++) {
      const L = { x0: xs[i][0], x1: xs[i][1], z0: zs[j][0], z1: zs[j][1] };
      L.w = L.x1 - L.x0; L.d = L.z1 - L.z0; L.cx = (L.x0 + L.x1) / 2; L.cz = (L.z0 + L.z1) / 2;
      const S = chunk(L.cx, L.cz);
      if (j === 0 || j === zs.length - 1) { yard(S, L, j === 0 ? -1 : 1); continue }
      const dist = Math.max(Math.abs(L.cx) / HX, Math.abs(L.cz) / HZ);
      L.dmg = .3 + (1 - dist) * .22 + rr(0, .15);
      // тротуары вокруг участка
      const sw = (x0, x1, z0, z1) => S.p.add((x0 + x1) / 2, .07, (z0 + z1) / 2, x1 - x0, .14, z1 - z0, WALK);
      sw(L.x0 - 3.5, L.x1 + 3.5, L.z0 - 3.5, L.z0); sw(L.x0 - 3.5, L.x1 + 3.5, L.z1, L.z1 + 3.5);
      sw(L.x0 - 3.5, L.x0, L.z0, L.z1); sw(L.x1, L.x1 + 3.5, L.z0, L.z1);

      let type;
      const centre = (i === 3 || i === 4) && (j === 4 || j === 5);
      if (centre) type = (i === 4 && j === 5) ? 'plaza' : (i === 4 && j === 4) ? 'park' : 'tower';
      else if (L.w < 30) type = pk(['houses', 'houses', 'houses', 'rubble', 'park']);
      else if (dist < .38) type = pk(['tower', 'slab', 'slabv', 'quad', 'quad', 'court', 'rubble', 'park']);
      else if (Math.abs(L.cx) > 100 && chance(.3)) type = 'industrial';
      else type = pk(['slab', 'slabv', 'quad', 'quad', 'court', 'rubble', 'industrial', 'park', 'tower']);
      L.type = type;
      ({ plaza: lotPlaza, park: lotPark, tower: lotTower, slab: s => lotSlabs(s, L, false), slabv: s => lotSlabs(s, L, true), quad: lotQuad, court: lotCourt, industrial: lotIndustrial, houses: lotHouses, rubble: lotRubble }[type])(S, L);
      if (type !== 'park' && type !== 'plaza') for (let k = 0, n = ri(1, 3); k < n; k++) crater(rr(L.x0 + 3, L.x1 - 3), rr(L.z0 + 3, L.z1 - 3), rr(1.4, 3));
    }

    // ----- улицы: техника, баррикады, ежи, фонари, воронки (центральная полоса остаётся свободной)
    const inYard = z => Math.abs(z) > 246, nearL = z => CITY.LZ.some(l => Math.abs(z - l) < 13), nearG = x => CITY.G.some(g => Math.abs(x - g) < 12);
    const prop = (S, x, z, yaw, k) => {
      if (k < .5) car(S, x, z, yaw + rr(-.08, .08), true);
      else if (k < .56) bus(S, x, z, yaw);
      else if (k < .61) tank(S, x, z, yaw);
      else if (k < .74) sandbags(S, x, z, yaw, rr(4, 6));
      else if (k < .84) hedgehog(S, x, z);
      else if (k < .92) jersey(S, x, z, yaw);
      else { heap(S, x, z, 2, 2, .7, 8) }
    };
    for (const g of CITY.G) for (let z = -HZ + 30; z < HZ - 30; z += rr(16, 30)) {
      if (inYard(z) || nearL(z)) continue;
      const side = chance(.5) ? -1 : 1, x = g + side * rr(3.9, 4.7), S = chunk(x, z);
      prop(S, x, z, PI2, R());
    }
    for (const lz of CITY.LZ) for (let x = -HX + 25; x < HX - 25; x += rr(18, 34)) {
      if (nearG(x)) continue;
      const side = chance(.5) ? -1 : 1, z = lz + side * rr(3.4, 4.0), S = chunk(x, z);
      prop(S, x, z, 0, R());
    }
    for (const g of CITY.G) for (let z = -HZ + 20; z < HZ - 20; z += rr(24, 44)) {   // фонари по тротуарам
      if (inYard(z)) continue;
      for (const s of [-1, 1]) if (chance(.6)) lamp(chunk(g, z), g + s * 7.2, z, chance(.4));
    }
    for (let i = 0; i < 55; i++) {                             // воронки на проезжей части
      const g = pk(CITY.G), x = g + rr(-4, 4), z = rr(-HZ + 40, HZ - 40); if (!inYard(z)) crater(x, z, rr(1.3, 3));
    }
    for (let i = 0; i < 40; i++) {
      const lz = pk(CITY.LZ), z = lz + rr(-3.5, 3.5), x = rr(-HX + 20, HX - 20); if (!nearG(x)) crater(x, z, rr(1.3, 2.8));
    }
    // обгоревшие деревья вдоль проспектов
    for (const g of CITY.G) for (let z = -HZ + 40; z < HZ - 40; z += rr(14, 26)) if (!inYard(z) && !nearL(z) && chance(.6)) tcPush(g + pk([-1, 1]) * 8.2, z, 1);

    // ----- склеенные меши по чанкам
    let verts = 0, boxes = 0;
    CH.forEach(c => {
      c.f.mesh(M.f); c.p.mesh(M.p); c.m.mesh(M.m);
      verts += c.f.cnt + c.p.cnt + c.m.cnt; boxes += c.f.boxes + c.p.boxes + c.m.boxes;
    });
    tcList.forEach(t => tc.push(t));
    window.__cityStats = { walls: NW, boxes, verts, buildings: NB, chunks: CH.size, fires: NF };
    if (window.console) console.info('[Город]', JSON.stringify(window.__cityStats));
  };
})();
