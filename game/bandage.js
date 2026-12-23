/* повязки команд и бинты на ранах */
(() => {
'use strict';
if (typeof fxUpdate !== 'function' || typeof chars === 'undefined') return;
const V = THREE.Vector3, Y = new V(0, 1, 0), mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: .9, side: THREE.DoubleSide });
const RED = mat(0xc01818), BLUE = mat(0x1d5fd0), GAUZE = mat(0xd8d2c4), SOAK = mat(0x7a1014);
function axisOf(i, rus) {
  if (i >= 1 && i <= 4) return new V(0, -1, 0);
  if (!rus && i >= 5) return new V(i < 7 ? 1 : -1, 0, 0);
  if (rus && i === 10) return new V(-.15, -1, 0).normalize();
  return Y.clone();
}
/* обхват: кольцо по размеру самой модели вокруг кости i на расстоянии t от её начала */
function wrap(model, rus, i, t, width, material, bloody) {
  let bone, n = 0; model.traverse(o => { if (o.isBone && n++ === i) bone = o; });
  const meshes = model.children.filter(o => o.isSkinnedMesh && (!rus || o.name === 'Object_0'));
  if (!bone || !meshes.length) return;
  const rest = new V().setFromMatrixPosition(meshes[0].skeleton.boneInverses[i].clone().invert()), ax = axisOf(i, rus), pts = [], v = new V();
  for (const s of meshes) {
    const g = s.geometry, p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    for (let k = 0; k < p.count; k++) {
      if ((sw.getX(k) >= sw.getY(k) ? si.getX(k) : si.getY(k)) !== i) continue;
      v.fromBufferAttribute(p, k).sub(rest);
      const a = v.dot(ax);
      if (Math.abs(a - t) < .05) pts.push(v.clone().addScaledVector(ax, -a));
    }
  }
  if (pts.length < 6) return;
  const c = pts.reduce((a, q) => a.add(q), new V()).divideScalar(pts.length);
  const q = new THREE.Quaternion().setFromUnitVectors(Y, ax), back = q.clone().invert();
  let rx = 0, rz = 0;
  for (const u of pts) { u.sub(c).applyQuaternion(back); rx = Math.max(rx, Math.abs(u.x)); rz = Math.max(rz, Math.abs(u.z)); }
  const ring = (w, m, start, len) => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, w, 16, 1, true, start, len), m);
    r.position.copy(c).addScaledVector(ax, t); r.quaternion.copy(q);
    const k = m === SOAK ? 1.11 : 1.08; r.scale.set(rx * k, 1, rz * k);
    r.userData.hole = 1; bone.add(r); return r;
  };
  const r = ring(width, material, 0, Math.PI * 2);
  if (bloody !== undefined) ring(width * .5, SOAK, bloody - .35, .7);
  return r;
}
const marks = new WeakMap();
let timer = 0;
const old = fxUpdate;
fxUpdate = function (dt) {
  old(dt);
  if ((timer -= dt) > 0) return;
  timer = .5;
  for (const c of chars) try {
    const m = c.v2 && c.v2.model; if (!m || !c.alive) continue;
    const rus = c.team === 0, bones = []; m.traverse(o => { if (o.isBone) bones.push(o); });
    let s = marks.get(m); if (!s) marks.set(m, s = {});
    if (!s.arm || !s.arm.parent) s.arm = wrap(m, rus, rus ? 10 : 5, .17, .06, rus ? RED : BLUE);
    if (!s.arm2 || !s.arm2.parent) s.arm2 = wrap(m, rus, rus ? 1 : 7, rus ? .2 : .17, .06, rus ? RED : BLUE);
    /* раненый через несколько секунд перевязывается */
    const wounds = bones.map((b, i) => [i, b.children.find(h => h.userData.hole && h.geometry.type === 'PlaneGeometry')]).filter(w => w[1]);
    if (!wounds.length) { s.hurt = 0; continue; }
    if ((s.hurt = (s.hurt || 0) + .5) < 5) continue;
    for (const [i, hole] of wounds) {
      if (bones[i].children.some(h => h.userData.aid)) continue;
      const t = hole.position.dot(axisOf(i, rus)), r = wrap(m, rus, i, t, .09, GAUZE, Math.atan2(hole.position.x, hole.position.z));
      if (r) { r.userData.aid = 1; c.bt = 0; }
    }
  } catch (e) { if (!window.__bdErr) { window.__bdErr = 1; console.error('bandage', e); } }
};
})();
