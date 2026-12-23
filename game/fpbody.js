/* своё тело от первого лица (отключить: убрать <script src="fpbody.js"> из index.html) */
(() => {
'use strict';
if (typeof fxUpdate !== 'function' || typeof scene === 'undefined' || typeof P === 'undefined') return;
const made = window.FPBODY = {};
let ph = 0, amp = 0, lx = 0, lz = 0;
function make(t) {
  const f = t === 0 ? window.DWRussianSoldier : window.DWUkrainianSoldier;
  const m = f && f.create();
  if (!m) return null;
  m.traverse(o => {
    if (!o.isSkinnedMesh) return;
    if (t === 0 && o.name !== 'Object_0') { o.visible = false; return; }
    const mat = o.material.clone();
    mat.skinning = true; mat.transparent = false; mat.opacity = 1; mat.depthWrite = true;
    /* прячем голову и руки: руки уже есть у оружия */
    mat.onBeforeCompile = s => {
      s.vertexShader = 'varying vec3 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
      s.fragmentShader = 'varying vec3 vRest;\n' + s.fragmentShader.replace('void main() {', 'void main() {\nif (vRest.y > 1.27 || (abs(vRest.x) > .24 && vRest.y > .8)' + (t === 0 ? ' || (vRest.z > .16 && vRest.y > .95)' : '') + ') discard;');
    };
    mat.customProgramCacheKey = () => 'fpbody' + t;
    o.material = mat;
  });
  scene.add(m);
  return m;
}
function update(dt) {
  for (const k in made) if (made[k]) made[k].visible = false;
  const g = -(typeof dep === 'function' ? dep(P.x, P.z) : 0);
  const eye = cam.position.y - g;
  if (!running || !P.alive || P.down || P.fallen || P.bike || Math.hypot(cam.position.x - P.x, cam.position.z - P.z) > .5 || eye < .7 || eye > 2.6) return;
  const m = made[team] || (made[team] = make(team));
  if (!m) return;
  const speed = Math.min(8, Math.hypot(P.x - lx, P.z - lz) / Math.max(dt, .001));
  lx = P.x; lz = P.z;
  amp += (Math.min(1, speed / 4) - amp) * Math.min(1, dt * 8);
  ph += speed * dt * 2.2;
  const low = Math.max(0, Math.min(1, (1.65 - P.h) / .6));
  const back = .24 + low * .12;
  m.position.set(P.x + Math.sin(P.yaw) * back, g - .03 - low * .4 + Math.abs(Math.sin(ph)) * amp * .03, P.z + Math.cos(P.yaw) * back);
  m.rotation.set(0, Math.PI + P.yaw, 0);
  m.userData.anim({ amp, ph, crouch: low > .5, pts: null });
  m.visible = true;
}
const old = fxUpdate;
fxUpdate = function (dt) { old(dt); try { update(dt); } catch (e) { if (!window.__fpErr) { window.__fpErr = 1; console.error('fpbody', e); } } };
})();
