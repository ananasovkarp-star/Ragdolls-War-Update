/* выглядывание: держать прицел (ПКМ) + Q влево / E вправо */
(() => {
'use strict';
const keys = {}; let lean = 0;
addEventListener('keydown', e => {
  if ((e.code !== 'KeyQ' && e.code !== 'KeyE') || !running || paused || !P.alive || P.down || P.bike || drPl) return;
  if (keys[e.code] || P.ads > .3) { keys[e.code] = 1; e.stopImmediatePropagation(); }   // при прицеле граната и действие не срабатывают
}, true);
addEventListener('keyup', e => { keys[e.code] = 0; }, true);
addEventListener('blur', () => { keys.KeyQ = keys.KeyE = 0; });
window.__lean = dt => {
  const want = P.ads > .3 ? (keys.KeyE || 0) - (keys.KeyQ || 0) : 0;
  lean += (want - lean) * Math.min(1, dt * 9);
  if (Math.abs(lean) < .002) return;
  const side = Math.sign(lean), dir = new THREE.Vector3(Math.cos(P.yaw) * side, 0, -Math.sin(P.yaw) * side);
  let d = Math.abs(lean) * .5;
  for (const w of walls) { const t = rayBox(cam.position, dir, w, d + .15); if (t < d + .15) d = Math.max(0, t - .15); }   // не проходить головой сквозь стену
  cam.position.addScaledVector(dir, d);
  cam.position.y -= Math.abs(lean) * .07;
  cam.rotation.z = -lean * .22;
};
})();
