/* пулевые отверстия на моделях (отключить: убрать <script src="holes.js"> из index.html) */
(() => {
'use strict';
if (typeof dmgZ !== 'function' || typeof fxUpdate !== 'function' || typeof chars === 'undefined') return;
const V = THREE.Vector3, rr = (a, b) => a + Math.random() * (b - a), ray = new THREE.Raycaster(), Z = new V(0, 0, 1);
function tex(hole) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const blot = (r, color, j) => {
    g.fillStyle = color; g.beginPath();
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, k = r * rr(1 - j, 1 + j); g.lineTo(32 + Math.cos(a) * k, 32 + Math.sin(a) * k); }
    g.fill();
  };
  if (hole) { blot(17, 'rgba(70,4,4,.95)', .3); blot(10, '#2a0000', .25); blot(6, '#050000', .15); }
  else { blot(26, 'rgba(55,2,3,.55)', .3); blot(17, 'rgba(50,0,2,.7)', .35); for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(rr(8, 56), rr(8, 56), rr(1, 3), 0, 6.3); g.fill(); } }
  return new THREE.CanvasTexture(c);
}
const mk = hole => new THREE.MeshStandardMaterial({ map: tex(hole), transparent: true, depthWrite: false, roughness: hole ? .35 : .25, polygonOffset: true, polygonOffsetFactor: hole ? -4 : -2 });
const mFlow = new THREE.MeshStandardMaterial({ color: 0x430104, roughness: .06, metalness: .25, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }), trickles = [];
const mHole = mk(true), mSoak = mk(false), geo = new THREE.PlaneGeometry(1, 1), soaking = [], marked = new Set();

function decal(bone, at, n, size, mat, lift) {
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(at).addScaledVector(n, lift);
  m.quaternion.setFromUnitVectors(Z, n); m.rotateZ(rr(0, 6.28));
  m.scale.set(size, size, 1); m.userData.hole = 1; bone.add(m);
  return m;
}
function mark(c, a, by, z) {
  const me = c === P, t = me ? team : c.team;
  const model = me ? window.FPBODY && window.FPBODY[t] : c.v2 && c.v2.model;
  if (!model) return;
  const bones = [], meshes = [];
  model.traverse(o => { if (o.isBone) bones.push(o); if (o.isSkinnedMesh && (t !== 0 || o.name === 'Object_0')) meshes.push(o); });
  /* положение костей в позе покоя */
  const rest = [];
  meshes[0].skeleton.boneInverses.forEach(m => rest.push(new V().setFromMatrixPosition(m.clone().invert())));
  const dir = by && by !== c && isFinite(by.x) ? new V(c.x - by.x, 0, c.z - by.z) : new V(rr(-1, 1), 0, rr(-1, 1));
  dir.normalize().applyQuaternion(model.quaternion.clone().invert()); dir.y = 0; dir.normalize();
  const probes = meshes.map(s => { const p = new THREE.Mesh(s.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); p.userData.src = s; return p; });
  let hits = [];
  for (let k = 0; k < 4 && !hits.length; k++) {
    const h = me ? rr(.9, 1.22) : z === 2 ? rr(1.55, 1.68) : z === 0 ? rr(.35, .85) : rr(1.02, 1.42);
    const x = z === 0 && !me ? (Math.random() < .5 ? -.12 : .12) : rr(-.11, .11);
    ray.set(new V(x, h, 0).addScaledVector(dir, -1.5), dir);
    hits = ray.intersectObjects(probes);
  }
  if (!hits.length) return;
  const put = (hit, exit) => {
    const g = hit.object.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, v = hit.face.a;
    const i = sw.getX(v) >= sw.getY(v) ? si.getX(v) : si.getY(v);
    const n = hit.face.normal.clone();
    if ((n.dot(dir) > 0) !== exit) n.negate();
    const at = hit.point.clone().sub(rest[i]);
    soaking.push({ m: decal(bones[i], at, n, .04, mSoak, .006), max: exit ? rr(.16, .22) : rr(.09, .14) });
    decal(bones[i], at, n, exit ? rr(.075, .095) : rr(.042, .055), mHole, .009);
  };
  const trickle = (hit, exit) => {
    const n0 = hit.face.normal.clone(); if ((n0.dot(dir) > 0) !== exit) n0.negate();
    let prev = hit.point.clone(), x = prev.x;
    for (let k = 1; k <= 16; k++) {
      x += rr(-.012, .012);
      const from = new V(x, hit.point.y - k * .03, prev.z).addScaledVector(n0, .25);
      ray.set(from, n0.clone().negate());
      const h = ray.intersectObjects(probes)[0];
      if (!h || h.point.distanceTo(prev) > .09) break;
      const g = h.object.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, v = h.face.a;
      const i = sw.getX(v) >= sw.getY(v) ? si.getX(v) : si.getY(v);
      const down = h.point.clone().sub(prev), len = down.length(), mid = prev.clone().add(h.point).multiplyScalar(.5);
      const up = down.normalize().negate(), nr = n0.clone().addScaledVector(up, -n0.dot(up)).normalize();
      const m = new THREE.Mesh(geo, mFlow), wd = .024 * (1 - k / 24);
      m.position.copy(mid).sub(rest[i]).addScaledVector(nr, .008);
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(nr), up, nr));
      m.scale.set(wd, len * 1.35, 1); m.userData.hole = 1; m.visible = false; bones[i].add(m);
      trickles.push({ m, t: k * .22 });
      prev = h.point.clone();
    }
  };
  put(hits[0], false); trickle(hits[0], false);
  if (a >= 25 && hits.length > 1) { put(hits[hits.length - 1], true); trickle(hits[hits.length - 1], true); }   // выходное отверстие больше входного
  marked.add(c);
  const all = []; model.traverse(o => { if (o.userData.hole) all.push(o); });
  while (all.length > 240) { const o = all.shift(); o.parent.remove(o); }
}
function clear(c) {
  const models = c === P ? Object.values(window.FPBODY || {}) : [c.v2 && c.v2.model];
  for (const m of models) if (m) { const all = []; m.traverse(o => { if (o.userData.hole) all.push(o); }); all.forEach(o => o.parent.remove(o)); }
  marked.delete(c);
}
const was = new Map();
function wallTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const dot = (r, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 14; i++) { const k = r * rr(.65, 1.3); g.lineTo(32 + Math.cos(i / 2.23) * k, 32 + Math.sin(i / 2.23) * k); } g.fill(); };
  dot(22, 'rgba(150,135,115,.75)'); dot(12, '#2b231c'); dot(7, '#050403');
  g.strokeStyle = 'rgba(20,15,10,.7)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(32, 32); g.lineTo(32 + rr(-28, 28), 32 + rr(-28, 28)); g.stroke(); }
  return new THREE.CanvasTexture(c);
}
const mWall = new THREE.MeshBasicMaterial({ map: wallTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), wallHoles = [];
const gh = (x, z) => -dep(x, z);
function wallHole(o, d) {
  let best = 250, wall = null;
  for (const w of walls) { const t = rayBox(o, d, w, best); if (t < best) { best = t; wall = w; } }
  for (let t = .5; t < Math.min(best, 120); t += .25) if (o.y + d.y * t < gh(o.x + d.x * t, o.z + d.z * t)) { best = t; wall = null; break; }
  if (best >= 250) return;
  const p = new V(o.x + d.x * best, o.y + d.y * best, o.z + d.z * best), n = new V(0, 1, 0);
  if (wall) {
    const f = [[p.x - wall.x0, -1, 0, 0], [p.x - wall.x1, 1, 0, 0], [p.y - wall.h, 0, 1, 0], [p.z - wall.z0, 0, 0, -1], [p.z - wall.z1, 0, 0, 1]];
    f.sort((a, b) => Math.abs(a[0]) - Math.abs(b[0])); n.set(f[0][1], f[0][2], f[0][3]);
  }
  const m = decal(scene, p, n, rr(.09, .13), mWall, .012); wallHoles.push(m);
  if (wallHoles.length > 200) scene.remove(wallHoles.shift());
}
if (typeof shoot === 'function') {
  const oldShoot = shoot;
  shoot = function (sh, o, d) {
    window.__bodyHit = false; oldShoot.apply(this, arguments);
    if (!window.__bodyHit) try { wallHole(o, d); } catch (e) { if (!window.__whErr) { window.__whErr = 1; console.error('wallhole', e); } }
  };
}
$('go').addEventListener('click', () => wallHoles.splice(0).forEach(m => scene.remove(m)), true);
const oldDmg = dmgZ;
dmgZ = function (c, a, by, z) {
  const alive = c && c.alive;
  window.__bodyHit = true;
  oldDmg.apply(this, arguments);
  if (alive && a > 0) try { mark(c, a, by, z); } catch (e) { if (!window.__hlErr) { window.__hlErr = 1; console.error('holes', e); } }
};
const oldFx = fxUpdate;
fxUpdate = function (dt) {
  oldFx(dt);
  for (let i = trickles.length - 1; i >= 0; i--) if ((trickles[i].t -= dt) <= 0) { trickles[i].m.visible = true; trickles.splice(i, 1); }
  for (const c of marked) { if (c.alive && was.get(c) === false) clear(c); }
  for (const c of [...chars, P]) was.set(c, c.alive);
  for (let i = soaking.length - 1; i >= 0; i--) {             // пятно крови расползается по форме
    const q = soaking[i], s = q.m.scale.x + dt * .025;
    if (s >= q.max || !q.m.parent) soaking.splice(i, 1); else q.m.scale.set(s, s, 1);
  }
};
})();
