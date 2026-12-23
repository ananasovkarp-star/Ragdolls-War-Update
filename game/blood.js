/* кровь: жидкость растекается по земле (и стекает вниз по уклону), струйки по телу — в holes.js */
(() => {
'use strict';
if (typeof dmgZ !== 'function' || typeof fxUpdate !== 'function' || typeof scene === 'undefined') return;
const rr = (a, b) => a + Math.random() * (b - a);
const gy = (x, z) => { try { return -dep(x, z); } catch (e) { return 0; } };
const S = .05, N = 32, W = S * N, PX = 96, chunks = new Map(), drops = [];
function chunk(cx, cz, make) {
  const k = cx + ',' + cz; let c = chunks.get(k);
  if (c || !make) return c;
  const cv = document.createElement('canvas'); cv.width = cv.height = PX;
  const tex = new THREE.CanvasTexture(cv), geo = new THREE.PlaneGeometry(W, W, 16, 16); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, x = (cx + .5) * W, z = (cz + .5) * W;
  for (let i = 0; i < p.count; i++) p.setY(i, gy(x + p.getX(i), z + p.getZ(i)) + .025);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: .07, metalness: .2, polygonOffset: true, polygonOffsetFactor: -3 }));
  m.position.set(x, 0, z); scene.add(m);
  const w = new Float32Array(N * N), h = new Float32Array(N * N), hold = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { h[i] = gy((cx * N + i % N + .5) * S, (cz * N + (i / N | 0) + .5) * S); hold[i] = rr(.6, 1.7); }
  c = { cx, cz, w, h, hold, m, tex, g: cv.getContext('2d'), dirty: true, live: 1, age: 0 };
  chunks.set(k, c);
  if (chunks.size > 90) { const [old, o] = chunks.entries().next().value; drop3(o); chunks.delete(old); }
  return c;
}
function drop3(c) { scene.remove(c.m); c.m.geometry.dispose(); c.m.material.dispose(); c.tex.dispose(); }
function cell(ix, iz, make) {
  const cx = Math.floor(ix / N), cz = Math.floor(iz / N), c = chunk(cx, cz, make);
  return c && [c, ix - cx * N + (iz - cz * N) * N];
}
function add(x, z, v) {
  if (!isFinite(x + z)) return;
  const [c, i] = cell(Math.floor(x / S), Math.floor(z / S), true);
  c.w[i] += v; c.live = 3; c.age = 0; c.dirty = true;
}
const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function flow() {
  for (const c of [...chunks.values()]) {
    if (c.live <= 0) continue;
    let moved = 0;
    for (let i = 0; i < N * N; i++) {
      if (c.w[i] <= c.hold[i]) continue;
      const ix = c.cx * N + i % N, iz = c.cz * N + (i / N | 0), r = Math.random() * 4 | 0;
      for (let k = 0; k < 4 && c.w[i] > c.hold[i]; k++) {
        const d = NB[(k + r) % 4], [n, j] = cell(ix + d[0], iz + d[1], true);
        const diff = (c.h[i] - n.h[j]) * 250 + c.w[i] - n.w[j];
        if (diff <= 0) continue;
        const q = Math.min(c.w[i] - c.hold[i], diff * .22);
        c.w[i] -= q; n.w[j] += q; moved += q; n.dirty = true; n.live = 3; n.age = 0;
      }
    }
    if (moved > .05) c.dirty = true; else c.live--;
  }
}
const val = (ix, iz) => { const a = cell(ix, iz); return a ? a[0].w[a[1]] : 0; };
function paint(c) {
  const img = c.g.createImageData(PX, PX), d = img.data, old = Math.min(1, c.age / 60);
  const G = []; for (let y = -1; y <= N; y++) for (let x = -1; x <= N; x++) G.push(Math.min(3, val(c.cx * N + x, c.cz * N + y)));
  for (let py = 0; py < PX; py++) for (let px = 0; px < PX; px++) {
    const x = (px + .5) * N / PX + .5, y = (py + .5) * N / PX + .5, x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, o = x0 + y0 * (N + 2);
    const v = (G[o] * (1 - fx) + G[o + 1] * fx) * (1 - fy) + (G[o + N + 2] * (1 - fx) + G[o + N + 3] * fx) * fy;
    if (v < .12) continue;
    const i = (px + py * PX) * 4, t = Math.min(1, v / 1.6);
    d[i] = (105 - 55 * t) * (1 - old * .5); d[i + 1] = 3 + old * 10; d[i + 2] = 4;
    d[i + 3] = 240 * Math.min(1, (v - .12) / .25);
  }
  c.g.putImageData(img, 0, 0); c.tex.needsUpdate = true; c.dirty = false;
  c.m.material.roughness = .07 + old * .7;
}

/* брызги только в момент попадания */
const gD = new THREE.SphereGeometry(1, 5, 4), mD = new THREE.MeshStandardMaterial({ color: 0x4a0205, roughness: .15 });
function spray(x, y, z, dx, dz, n) {
  for (let i = 0; i < n && drops.length < 250; i++) {
    const m = new THREE.Mesh(gD, mD), k = rr(.3, 3.5); m.position.set(x, y, z); m.scale.setScalar(rr(.004, .014)); scene.add(m);
    drops.push({ m, v: new THREE.Vector3(dx * k + rr(-.5, .5), rr(-.3, 1.4), dz * k + rr(-.5, .5)) });
  }
}
const at = c => c === P ? { x: P.x, z: P.z } : c.pts && c.pts[c.bz === 0 || c.bz === 9 ? c.bz : 1];
const _dz = dmgZ;
dmgZ = function (c, a, by, z) {
  const was = c && c.alive;
  _dz.apply(this, arguments);
  if (!was || !(a > 0)) return;
  c.bt = Math.min(20, (c.bt || 0) + 4 + a * .1); c.bz = z === 2 ? 0 : z === 0 ? 9 : 1;
  const p = at(c); if (!p || c === P) return;
  let dx = by ? p.x - by.x : rr(-1, 1), dz = by ? p.z - by.z : rr(-1, 1); const l = Math.hypot(dx, dz) || 1;
  if (isFinite(l)) spray(p.x, p.y, p.z, dx / l, dz / l, 14 + a * .3 | 0);
};
const state = new Map();
let acc = 0, pa = 0;
function upd(dt) {
  dt = Math.min(dt, .05);
  for (const c of [...chars, P]) {
    let s = state.get(c);
    if (!s) state.set(c, s = { al: c.alive, dead: 0 });
    if (c.alive && !s.al) { c.bt = 0; s.dead = 0; }
    if (!c.alive && s.al) { s.dead = 12; c.bz = 1; }
    s.al = c.alive;
    const p = (s.dead > 0 || c.bt > 0) && !c.off && at(c);
    if (!p) continue;
    const beat = .7 + .6 * Math.max(0, Math.sin(performance.now() / 150));
    if (s.dead > 0) { s.dead -= dt; add(p.x, p.z, 130 * dt * beat * Math.min(1, s.dead / 6)); }
    else { c.bt -= dt; add(p.x, p.z, 35 * dt * beat); }
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i], o = d.m.position; d.v.y -= 9.8 * dt; o.addScaledVector(d.v, dt);
    if (o.y < gy(o.x, o.z) + .03) { add(o.x, o.z, 1.6); scene.remove(d.m); drops.splice(i, 1); }
  }
  if ((acc += dt) > .06) { acc = 0; flow(); }
  if ((pa += dt) > .15) {
    let n = 0;
    for (const c of chunks.values()) { c.age += pa; if (!c.dirty && c.age > 20 && c.age % 10 < pa) c.dirty = true; if (c.dirty && n < 10) { paint(c); n++; chunks.delete(c.cx + ',' + c.cz); chunks.set(c.cx + ',' + c.cz, c); } }
    pa = 0;
  }
}
window.BLOOD = { hole(x, y, z) { window.__bodyHit = true; spray(x, y, z, 0, 0, 16); add(x, z, 60); } };
const _fx = fxUpdate;
fxUpdate = function (dt) { _fx(dt); try { upd(dt); } catch (e) { if (!window.__blErr) { window.__blErr = 1; console.error('blood', e); } } };
$('go').addEventListener('click', () => { chunks.forEach(drop3); chunks.clear(); drops.splice(0).forEach(d => scene.remove(d.m)); state.clear(); for (const c of [...chars, P]) c.bt = 0; }, true);
})();
