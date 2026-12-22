/* фон далёкого боя: тихий гул, очереди и разрывы где-то вдалеке */
(() => {
'use strict';
const VOLUME = .5;   // общая громкость фона: 0 — выключить, 1 — громко
let ac, out, noise, next = 0, boomAt = 0;
function start() {
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const hiss = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();   // ровный шум-ветер
  hiss.buffer = noise; hiss.loop = true; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = .035;
  hiss.connect(f).connect(g).connect(out); hiss.start();
}
const rr = (a, b) => a + Math.random() * (b - a);
function hit(t, vol, freq, len, pan) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner();
  s.buffer = noise; f.type = 'lowpass'; f.frequency.value = freq; p.pan.value = pan;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  s.connect(f).connect(g).connect(p).connect(out); s.start(t, rr(0, 1)); s.stop(t + len + .05);
}
function burst() {
  const t = ac.currentTime + .05, pan = rr(-.9, .9), freq = rr(350, 1100), vol = rr(.12, .35);
  const n = Math.random() < .35 ? 1 : 2 + Math.random() * 9 | 0, step = rr(.085, .14);
  for (let i = 0; i < n; i++) {
    const at = t + i * step + rr(0, .012);
    hit(at, vol, freq, .22, pan);
    hit(at + .28, vol * .3, freq * .5, .5, -pan * .6);   // эхо
  }
}
setInterval(() => {
  if (!ac) return;
  const on = typeof running !== 'undefined' && running && !(typeof paused !== 'undefined' && paused) && !document.hidden;
  out.gain.setTargetAtTime(on ? VOLUME : 0, ac.currentTime, .4);
  if (!on) return;
  const now = ac.currentTime;
  if (now > next) { burst(); next = now + rr(.3, 2.8); }
  if (now > boomAt) { if (boomAt) { const p = rr(-.8, .8); hit(now + .05, .7, rr(90, 170), 1.8, p); hit(now + .5, .25, 80, 2, -p); } boomAt = now + rr(7, 20); }
}, 100);
addEventListener('mousedown', start, true);   // браузер разрешает звук только после клика
addEventListener('keydown', start, true);
})();
