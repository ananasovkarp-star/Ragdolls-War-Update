/* ===== DUMMY WARS — вступительная сцена «Контракт» =====
 * Стол, бумага «КОНТРАКТ», рука с ручкой, подпись. Играется каждый раз, когда игрок жмёт «В БОЙ».
 * В мультиплеере «В БОЙ» у каждого клиента вызывается при старте матча (startLocal -> #go.click()),
 * поэтому сцену видят ВСЕ игроки; пока она идёт — нельзя двигаться, стрелять, жать клавиши и получать урон. */
(function () {
'use strict';
const DUR = 13.2;
window.__CUT = false;
const EN = window.DW_LANG === 'en';
const $ = id => document.getElementById(id);

/* ---------- заморозка игры, пока идёт сцена ---------- */
try {
  const blk = e => { if (window.__CUT) { e.stopImmediatePropagation(); e.preventDefault(); } };
  ['keydown', 'mousedown', 'mousemove', 'wheel', 'touchstart', 'touchmove', 'pointerdown'].forEach(t => window.addEventListener(t, blk, true));
  const _pu = playerUpdate;
  playerUpdate = function (dt) {
    if (window.__CUT) { for (const k in keys) keys[k] = 0; mouseDown = false; rmb = false; P.hp = 100; P.lastHit = performance.now(); P.cool = Math.max(P.cool, .3); }
    _pu(dt);
  };
  const _ba = botAI; botAI = function (b, dt) { if (window.__CUT) return; _ba(b, dt); };
  const _dz = dmgZ; dmgZ = function (c, a, by, z, ex) { if (window.__CUT && c === P) return; _dz(c, a, by, z, ex); };
  const _ki = kill; kill = function (c, by) { if (window.__CUT && c === P) return; _ki(c, by); };
} catch (e) { console.error('cutscene freeze', e); }

/* ---------- текст контракта ---------- */
const MONTHS_RU = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const MONTHS_EN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
function nick() {
  try { if (window.NET && NET.on && NET.name) return NET.name; } catch (e) {}
  try { return (window.DWAuth && DWAuth.user) || localStorage.getItem('dw_name') || (EN ? 'Guest' : 'Гость'); } catch (e) { return 'Гость'; }
}
function text() {
  const d = new Date(), n = 'DW-' + String(1000 + Math.floor(Math.random() * 9000));
  if (EN) return {
    title: 'CONTRACT', sub: 'No. ' + n + ' for the provision of combat services',
    place: 'Sector 7, Front HQ', date: MONTHS_EN[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(),
    left: 'CLIENT', right: 'CONTRACTOR', lname: 'Front HQ, Sector 7', sign: 'Signatures of the parties', lcap: '(signature)', rcap: '(signature)',
    body: [
      'Front HQ, hereinafter the "Client", and the person named below, hereinafter the "Contractor", have concluded this Contract as follows:',
      '1. SUBJECT. The Contractor undertakes to take part in combat operations on the side and in the area designated by the Client, and the Client undertakes to provide equipment and pay the agreed remuneration.',
      '2. DUTIES OF THE CONTRACTOR. To carry out orders of the command, hold the assigned position, take care of issued weapons and ammunition, and not leave the combat area without permission.',
      '3. DUTIES OF THE CLIENT. To supply the Contractor with a rifle, ammunition, body armor and first aid, and to ensure return to the line after each loss.',
      '4. REMUNERATION. Payment is made in tickets. Each ticket lost by the team reduces the common reserve; the side whose tickets run out first loses the battle.',
      '5. RISK. The Contractor confirms that he is aware of the dangers of the service, including wounds, loss of limbs, captivity and being hit by FPV drones, and accepts them voluntarily.',
      '6. CAPTIVITY. A Contractor who has laid down arms and raised his hands may be taken prisoner. Exchange of prisoners is carried out at the Client\'s base.',
      '7. LIABILITY. For desertion, friendly fire and damage to the Client\'s property the Contractor bears full liability under the laws of the front.',
      '8. TERM. The Contract enters into force at the moment of signing and is valid until the end of the battle or the death of the Contractor, whichever comes first.',
      '9. FINAL PROVISIONS. Disputes are resolved by the command. The Contract is drawn up in two copies, one for each party, both having equal legal force.' ]
  };
  return {
    title: 'КОНТРАКТ', sub: '№ ' + n + ' на оказание услуг боевого характера',
    place: 'г. Сектор-7, штаб Фронта', date: '«' + d.getDate() + '» ' + MONTHS_RU[d.getMonth()] + ' ' + d.getFullYear() + ' г.',
    left: 'ЗАКАЗЧИК', right: 'ИСПОЛНИТЕЛЬ', lname: 'Штаб Фронта, Сектор-7', sign: 'Подписи сторон', lcap: '(подпись)', rcap: '(подпись)',
    body: [
      'Штаб Фронта, именуемый в дальнейшем «Заказчик», и лицо, указанное ниже, именуемое в дальнейшем «Исполнитель», заключили настоящий Контракт о нижеследующем:',
      '1. ПРЕДМЕТ КОНТРАКТА. Исполнитель обязуется принять участие в боевых действиях на стороне и на участке, указанных Заказчиком, а Заказчик обязуется обеспечить снаряжение и выплатить обусловленное вознаграждение.',
      '2. ОБЯЗАННОСТИ ИСПОЛНИТЕЛЯ. Выполнять приказы командования, удерживать назначенную позицию, беречь выданное оружие и боеприпасы, не покидать зону боевых действий без разрешения.',
      '3. ОБЯЗАННОСТИ ЗАКАЗЧИКА. Обеспечить Исполнителя автоматом, боекомплектом, бронежилетом и медицинской помощью, а также возвращение на рубеж после каждой потери.',
      '4. ВОЗНАГРАЖДЕНИЕ. Расчёт производится билетами. Каждый потерянный командой билет уменьшает общий резерв; сторона, у которой билеты закончились первой, проигрывает бой.',
      '5. РИСК. Исполнитель подтверждает, что осведомлён об опасностях службы, включая ранения, потерю конечностей, плен и поражение FPV-дронами, и принимает их добровольно.',
      '6. ПЛЕН. Исполнитель, сложивший оружие и поднявший руки, может быть взят в плен. Обмен пленными производится на базе Заказчика.',
      '7. ОТВЕТСТВЕННОСТЬ. За дезертирство, огонь по своим и порчу имущества Заказчика Исполнитель несёт полную ответственность по законам фронта.',
      '8. СРОК ДЕЙСТВИЯ. Контракт вступает в силу с момента подписания и действует до окончания боя либо гибели Исполнителя, в зависимости от того, что наступит раньше.',
      '9. ЗАКЛЮЧИТЕЛЬНЫЕ ПОЛОЖЕНИЯ. Споры разрешаются командованием. Контракт составлен в двух экземплярах, по одному для каждой стороны, имеющих равную юридическую силу.' ]
  };
}

/* ---------- текстуры ---------- */
const CW = 1536, CH = 2172, SIGX = 840, SIGY = 1840, SIGW = 640, SIGH = 160, LINEY = 1975;
function wrap(g, s, w) {
  const out = []; let l = '';
  for (const word of s.split(' ')) { const t = l ? l + ' ' + word : word; if (g.measureText(t).width > w && l) { out.push(l); l = word; } else l = t; }
  if (l) out.push(l); return out;
}
function paperTex(T, nk) {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d');
  g.fillStyle = '#f2ecdc'; g.fillRect(0, 0, CW, CH);
  for (let i = 0; i < 2500; i++) { g.fillStyle = 'rgba(120,100,60,' + (Math.random() * .035) + ')'; g.fillRect(Math.random() * CW, Math.random() * CH, 2 + Math.random() * 5, 2 + Math.random() * 5); }
  g.fillStyle = '#1b1b1b'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = 'bold 104px "Times New Roman",Georgia,serif'; if (g.letterSpacing !== undefined) g.letterSpacing = '14px';
  g.fillText(T.title, CW / 2 + 7, 190); if (g.letterSpacing !== undefined) g.letterSpacing = '0px';
  g.fillRect(CW / 2 - 330, 214, 660, 4);
  g.font = 'italic 31px "Times New Roman",Georgia,serif'; g.fillText(T.sub, CW / 2, 272);
  g.font = '28px "Times New Roman",Georgia,serif'; g.textAlign = 'left'; g.fillText(T.place, 130, 336); g.textAlign = 'right'; g.fillText(T.date, CW - 130, 336);
  g.textAlign = 'left'; g.font = '29px "Times New Roman",Georgia,serif';
  let y = 406; const lh = 39;
  for (const p of T.body) { const ls = wrap(g, p, CW - 260); ls.forEach((l, i) => g.fillText(l, 130 + (i === 0 ? 30 : 0), y + i * lh)); y += ls.length * lh + 9; }
  g.font = 'bold 30px "Times New Roman",Georgia,serif'; g.textAlign = 'center'; g.fillText(T.sign.toUpperCase(), CW / 2, 1776);
  g.textAlign = 'left'; g.font = 'bold 27px "Times New Roman",Georgia,serif';
  g.fillText(T.left + ':', 130, 1832); g.fillText(T.right + ':', SIGX, 1832);
  g.font = '25px "Times New Roman",Georgia,serif'; g.fillText(T.lname, 130, 1866); g.fillText(nk, SIGX, 1866);
  g.fillStyle = '#222'; g.fillRect(130, LINEY, 560, 2.5); g.fillRect(SIGX, LINEY, 600, 2.5);
  g.font = 'italic 22px "Times New Roman",Georgia,serif'; g.fillStyle = '#555'; g.fillText(T.lcap, 130, LINEY + 32); g.fillText(T.rcap, SIGX, LINEY + 32);
  /* подпись заказчика уже стоит + печать */
  g.strokeStyle = '#25358f'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(170, 1950);
  for (let i = 0; i <= 60; i++) g.lineTo(170 + i * 7, 1935 - Math.sin(i * .55) * 24 * Math.exp(-i / 55) + Math.cos(i * 1.3) * 7);
  g.stroke();
  g.save(); g.translate(560, 1905); g.rotate(-.2); g.strokeStyle = 'rgba(40,60,160,.72)'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 70, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 56, 0, 7); g.stroke();
  g.fillStyle = 'rgba(40,60,160,.72)'; g.textAlign = 'center'; g.font = 'bold 17px Arial'; g.fillText(EN ? 'FRONT HQ' : 'ШТАБ ФРОНТА', 0, -8); g.fillText(EN ? 'SECTOR 7' : 'СЕКТОР-7', 0, 14); g.fillText('★', 0, 38); g.restore();
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
function tableTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#4a2f1c'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 700; i++) { const y = Math.random() * 1024, a = Math.random() * .22; g.strokeStyle = (Math.random() < .5 ? 'rgba(20,10,4,' : 'rgba(150,100,60,') + a + ')'; g.lineWidth = 1 + Math.random() * 3; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(300, y + Math.random() * 14 - 7, 700, y + Math.random() * 14 - 7, 1024, y + Math.random() * 10 - 5); g.stroke(); }
  for (let i = 1; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, i * 170, 1024, 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.2); t.anisotropy = 8; return t;
}

/* ---------- сцена ---------- */
function run() {
  const T = text(), nk = String(nick()).slice(0, 14);
  let renderer;
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:2147483500;background:#000;cursor:none;touch-action:none;user-select:none';
  try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { console.error('cutscene gl', e); return false; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; ov.appendChild(renderer.domElement);
  const bar = p => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;left:0;right:0;height:9vh;background:#000;' + p; ov.appendChild(d); };
  bar('top:0'); bar('bottom:0');
  const fade = document.createElement('div'); fade.style.cssText = 'position:absolute;inset:0;background:#000;opacity:1'; ov.appendChild(fade);
  ov.addEventListener('contextmenu', e => e.preventDefault());
  document.body.appendChild(ov);

  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x0a0806); sc.fog = new THREE.Fog(0x0a0806, 1.2, 2.6);
  const cam2 = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, .01, 10);
  const M = (c, r = .7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const add = (geo, mat, x, y, z, parent) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; (parent || sc).add(o); return o; };
  sc.add(new THREE.AmbientLight(0x8a7a6a, .55));
  const lamp = new THREE.SpotLight(0xffd9a0, 2.6, 3, .8, .6, 1.2); lamp.position.set(-.3, .62, -.18); lamp.target.position.set(0, 0, .02);
  lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.0004; sc.add(lamp, lamp.target);
  const fill = new THREE.PointLight(0xffb070, .5, 2); fill.position.set(.3, .4, .5); sc.add(fill);

  const tab = add(new THREE.BoxGeometry(2.6, .06, 1.5), new THREE.MeshStandardMaterial({ map: tableTex(), roughness: .55 }), 0, -.03, 0); tab.castShadow = false;
  /* бумага */
  const PW = .21, PH = PW * CH / CW, paper = new THREE.Group(); paper.rotation.y = -.06; paper.position.set(.01, 0, .02); sc.add(paper);
  const pm = add(new THREE.BoxGeometry(PW, .0018, PH), [M(0xd8d0bc), M(0xd8d0bc), new THREE.MeshStandardMaterial({ map: paperTex(T, nk), roughness: .9 }), M(0xd8d0bc), M(0xd8d0bc), M(0xd8d0bc)], 0, .0009, 0, paper);
  const pg = new THREE.PlaneGeometry(PW, PH); pg.rotateX(-Math.PI / 2);
  /* подпись — отдельный полупрозрачный слой */
  const sc2 = document.createElement('canvas'); sc2.width = 1024; sc2.height = 256; const sg = sc2.getContext('2d'), stex = new THREE.CanvasTexture(sc2);
  const sw = SIGW / CW * PW, sh = SIGH / CH * PH, sx0 = ((SIGX + SIGW / 2) / CW - .5) * PW, sz0 = ((SIGY + SIGH / 2) / CH - .5) * PH;
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: stex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  sp.rotation.x = -Math.PI / 2; sp.position.set(sx0, .0021, sz0); paper.add(sp);
  const font = 'italic 130px "Segoe Script","Brush Script MT","Snell Roundhand","Lucida Handwriting","Comic Sans MS",cursive';
  sg.font = font; const tw = sg.measureText(nk).width, fs = Math.min(1, 760 / Math.max(tw, 1)), textW = tw * fs, X0 = 70;
  function drawSig(p) {
    sg.clearRect(0, 0, 1024, 256); sg.save(); sg.beginPath(); sg.rect(0, 0, X0 + p * (textW + 120), 256); sg.clip();
    sg.fillStyle = '#1a2a9c'; sg.strokeStyle = '#1a2a9c'; sg.font = font; sg.save(); sg.translate(X0, 178); sg.scale(fs, fs); sg.rotate(-.06); sg.fillText(nk, 0, 0); sg.restore();
    sg.lineWidth = 5; sg.lineCap = 'round'; sg.beginPath(); sg.moveTo(X0 - 10, 214); sg.bezierCurveTo(X0 + textW * .3, 190, X0 + textW * .7, 236, X0 + textW + 90, 196); sg.stroke(); sg.restore(); stex.needsUpdate = true;
  }
  drawSig(0);
  const sigPt = p => { const sx = X0 + p * (textW + 120), sy = 178 + Math.sin(p * 17) * 26 - (p > .85 ? (p - .85) * 90 : 0);
    return new THREE.Vector3(sx0 + (sx / 1024 - .5) * sw, .0022, sz0 + (sy / 256 - .5) * sh); };
  const toW = v => paper.localToWorld(v.clone());

  /* реквизит */
  const lampG = new THREE.Group(); lampG.position.set(-.4, 0, -.3); sc.add(lampG);
  add(new THREE.CylinderGeometry(.07, .08, .02, 20), M(0x1d2a1d, .4, .5), 0, .01, 0, lampG);
  const arm = add(new THREE.CylinderGeometry(.007, .007, .5, 8), M(0x1d2a1d, .4, .5), .03, .26, 0, lampG); arm.rotation.z = -.12;
  const shade = add(new THREE.ConeGeometry(.1, .12, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x2f4a2f, roughness: .4, metalness: .4, side: THREE.DoubleSide }), .08, .52, 0, lampG); shade.rotation.z = -.5;
  add(new THREE.SphereGeometry(.025, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe6b0 }), .1, .47, 0, lampG).castShadow = false;
  add(new THREE.CylinderGeometry(.04, .035, .09, 16), M(0x7d7d6a, .5, .3), -.26, .045, -.09);               // кружка
  add(new THREE.CylinderGeometry(.0065, .0065, .05, 10), M(0xc9a23a, .3, .9), .22, .025, -.1);               // патрон
  add(new THREE.ConeGeometry(.0065, .02, 10), M(0xb87333, .3, .9), .22, .06, -.1);
  for (let i = 0; i < 2; i++) { const t = add(new THREE.BoxGeometry(.05, .0012, .028), M(0xb9bec4, .3, .9), -.2 + i * .012, .0007 + i * .0014, .13 - i * .01); t.rotation.y = .5 + i * .6; }
  const fold = add(new THREE.BoxGeometry(.2, .012, .28), M(0x6f6a4c, .9), -.17, .006, .0); fold.rotation.y = .22;   // папка

  /* рука + ручка (кончик ручки в начале координат группы) */
  const hand = new THREE.Group(); sc.add(hand);
  const skin = M(0xd9a47c, .65), team = (() => { try { return COL[team_()].u; } catch (e) { return 0x2f5f9e; } })();
  function team_() { try { return window.NET && NET.on ? (NET.players.find(p => p.id === NET.id) || {}).team | 0 : (typeof P !== 'undefined' ? P.team : 0) | 0; } catch (e) { return 0; } }
  const Y = new THREE.Vector3(0, 1, 0);
  const cyl = (a, b, r, mat, r2) => { const d = new THREE.Vector3().subVectors(b, a), l = d.length(), o = new THREE.Mesh(new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, l, 10), mat);
    o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(Y, d.normalize()); o.castShadow = true; hand.add(o); return o; };
  const ball = (p, r, mat, sy = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat); o.position.copy(p); o.scale.y = sy; o.castShadow = true; hand.add(o); return o; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), d = V(.35, .85, .4).normalize();
  const top = d.clone().multiplyScalar(.15);
  cyl(V(0, 0, 0), top, .0042, M(0x101a4a, .35, .3));                                                     // корпус ручки
  cyl(V(0, 0, 0).addScaledVector(d, .001), d.clone().multiplyScalar(.022), .0006, M(0xcccccc, .2, 1), .004); // наконечник
  cyl(d.clone().multiplyScalar(.11), d.clone().multiplyScalar(.145), .0014, M(0xd4af37, .25, .9)).position.x += .0045; // клип
  const pi = d.clone().multiplyScalar(.075), pa = V(.045, .09, .12), wr = V(.075, .125, .21);
  cyl(pi.clone().add(V(-.012, .004, .004)), pa.clone().add(V(-.01, 0, 0)), .0075, skin);                    // указательный
  ball(pi.clone().add(V(-.012, .004, .004)), .0075, skin);
  cyl(pi.clone().add(V(.012, -.004, .006)), pa.clone().add(V(.015, -.012, .0)), .0085, skin);               // большой
  ball(pi.clone().add(V(.012, -.004, .006)), .0085, skin);
  ball(pa.clone().add(V(.003, 0, .005)), .033, skin, .8);                                                 // ладонь
  for (let i = 0; i < 3; i++) { const a = pa.clone().add(V(-.012 + i * .012, -.018, -.006 - i * .003)), b = pa.clone().add(V(-.008 + i * .011, -.03, -.028 - i * .006)); cyl(a, b, .0075, skin); ball(b, .0075, skin); }
  ball(wr, .026, skin, .9);
  const cuff = cyl(wr.clone().add(V(.012, .014, .028)), wr.clone().add(V(.042, .038, .09)), .031, M(0xe4dcc8, .9));   // манжета
  const sl = cyl(wr.clone().add(V(.04, .036, .085)), V(.26, .22, .62), .042, M(team, .9), .036);               // рукав
  void cuff; void sl;
  hand.visible = false;

  /* звук */
  let nsrc = null, ng = null;
  function snd(kind) { try { if (typeof ac === 'undefined' || !ac) return; ac.resume && ac.resume();
    if (kind === 'start') { const b = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 2) * (Math.sin(i / 400) > 0 ? 1 : .4);
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'highpass'; f.frequency.value = 1800; g.gain.value = .15; s.connect(f); f.connect(g); g.connect(ac.destination); s.start(); }
    if (kind === 'pen') { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      nsrc = ac.createBufferSource(); nsrc.buffer = b; nsrc.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3600; f.Q.value = 1.2; ng = ac.createGain(); ng.gain.value = 0; nsrc.connect(f); f.connect(ng); ng.connect(ac.destination); nsrc.start(); }
    if (kind === 'penoff' && nsrc) { try { nsrc.stop(); } catch (e) {} nsrc = null; }
    if (kind === 'thump') { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(110, ac.currentTime); o.frequency.exponentialRampToValueAtTime(40, ac.currentTime + .3); g.gain.setValueAtTime(.5, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + .4); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + .45); }
  } catch (e) {} }

  /* камера */
  const K = [[0, V(0, .62, .72), V(0, 0, -.02)], [2.6, V(0, .34, .3), V(0, 0, -.1)], [5.2, V(0, .32, .3), V(0, 0, .02)], [6.8, V(.02, .27, .3), V(.04, 0, .1)], [10.8, V(.05, .24, .27), V(.05, 0, .115)], [DUR, V(0, .5, .6), V(0, 0, .05)]];
  const sm = x => x * x * (3 - 2 * x), cl = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  const camAt = t => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const k = sm(cl(t, K[i][0], K[i + 1][0]));
    return [K[i][1].clone().lerp(K[i + 1][1], k), K[i][2].clone().lerp(K[i + 1][2], k)]; };
  const sPos = toW(sigPt(0)), ePos = toW(sigPt(1));
  const away = V(.32, .12, .42);
  let t0 = performance.now(), done = false, st = { s: 0, p: 0, o: 0 }, la = null;
  function end() { if (done) return; done = true; snd('penoff');
    window.__CUT = false; try { for (const k in keys) keys[k] = 0; mouseDown = false; rmb = false; P.cool = .3; } catch (e) {}
    ov.remove(); try { renderer.dispose(); } catch (e) {} }
  function frame() {
    if (done) return; requestAnimationFrame(frame);
    const t = (performance.now() - t0) / 1000;
    const [cp, cl2] = camAt(t); cam2.position.copy(cp); cam2.lookAt(cl2);
    /* рука */
    const tw0 = (a, b, x) => a.clone().lerp(b, sm(x));
    let pos, p = 0, down = 0;
    if (t < 6) pos = sPos.clone().add(away);
    else if (t < 7.4) pos = tw0(sPos.clone().add(away), sPos.clone().add(V(0, .06, 0)), cl(t, 6, 7.4));
    else if (t < 8) { pos = sPos.clone().add(V(0, .06 * (1 - sm(cl(t, 7.4, 8))), 0)); down = 1; }
    else if (t < 11) { p = sm(cl(t, 8, 11)); pos = toW(sigPt(p)); down = 1; pos.y += .0004 + Math.sin(t * 40) * .0006; }
    else if (t < 11.5) { p = 1; pos = tw0(ePos, ePos.clone().add(V(0, .05, 0)), cl(t, 11, 11.5)); }
    else { p = 1; pos = tw0(ePos.clone().add(V(0, .05, 0)), ePos.clone().add(away), cl(t, 11.5, 12.8)); }
    hand.visible = t > 5.9 && t < 12.9; hand.position.copy(pos); hand.rotation.y = -.06;
    if (p !== st.p) { drawSig(p); st.p = p; }
    /* звуки */
    if (!st.s) { st.s = 1; snd('start'); }
    if (t > 8 && t < 11 && !nsrc && !st.pen) { st.pen = 1; snd('pen'); }
    if (nsrc && ng) ng.gain.value = (t > 8 && t < 11) ? .05 + .06 * Math.abs(Math.sin(t * 23)) : 0;
    if (t >= 11 && nsrc) snd('penoff');
    if (t > 11.6 && !st.th) { st.th = 1; snd('thump'); }
    fade.style.opacity = t < .8 ? 1 - t / .8 : t > DUR - .9 ? Math.min(1, (t - (DUR - .9)) / .9) : 0;
    renderer.render(sc, cam2);
    if (t >= DUR) end();
  }
  addEventListener('resize', () => { if (done) return; renderer.setSize(innerWidth, innerHeight); cam2.aspect = innerWidth / innerHeight; cam2.updateProjectionMatrix(); });
  frame(); return true;
}

/* ---------- запуск по «В БОЙ» (и в одиночной игре, и при старте матча в мультиплеере) ---------- */
const go = $('go');
if (go) go.addEventListener('click', () => {
  if (window.__CUT) return;
  window.__CUT = true;
  try { for (const k in keys) keys[k] = 0; mouseDown = false; rmb = false; } catch (e) {}
  let ok = false; try { ok = run(); } catch (e) { console.error('cutscene', e); }
  if (!ok) window.__CUT = false;
});
window.__cutsceneTest = run;
})();
