/* Голосовые команды: зажми клавишу голоса (I), скажи фразу, отпусти. Офлайн-распознавание Vosk. */
(() => {
'use strict';
const PARTS = 3;
const WORDS = ['сдавайся','сдавайтесь','руки вверх','подними руки','поднимите руки','брось автомат','брось оружие','бросай оружие','выброси автомат','выброси оружие','сидеть','сядь','встать','встань','за мной','ползи','[unk]'];
let model, loading, rec, ctx, node, stream, held = false, lastCmd = 0;
const key = () => { try { return JSON.parse(localStorage.getItem('dw_voice_v1')).key || 'KeyI'; } catch (e) { return 'KeyI'; } };
const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('нет файла ' + src)); document.head.appendChild(s); });

function load() {
  return loading || (loading = (async () => {
    window.DWVM = [];
    await add('vosk.js');
    for (let i = 1; i <= PARTS; i++) await add('voicemodel' + i + '.js');
    const bin = window.DWVM.map(t => Uint8Array.from(atob(t), c => c.charCodeAt(0)));
    window.DWVM = null;
    model = await Vosk.createModel(URL.createObjectURL(new Blob(bin)), -1);
  })().catch(e => { console.error('voicecmd', e); loading = null; msg('Голосовые команды не загрузились'); }));
}

/* кто слышит и подчиняется: враги перед тобой, до 35 м, без стен между вами */
function surrender(text) {
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  const heard = chars.filter(c => {
    if (!c.alive || c.off || c.team === P.team || c.pri || c.sur || c.bike || !c.pts) return false;
    const dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz);
    return d < 35 && d > .5 && (dx * fx + dz * fz) / d > .4 && los(P.x, 1.5, P.z, c.x, 1.2, c.z);
  });
  let n = 0;
  for (const c of heard) {
    const d = Math.hypot(c.x - P.x, c.z - P.z);
    const friends = chars.filter(a => a !== c && a.alive && !a.sur && !a.pri && a.team === c.team && Math.hypot(a.x - c.x, a.z - c.z) < 12).length;
    const p = .4 + (c.hp < 60 ? .3 : 0) + (c.fear > .5 ? .2 : 0) + (d < 12 ? .15 : 0) - Math.min(.3, friends * .1);
    c.fear = Math.min(2, (c.fear || 0) + .4);
    if (Math.random() < p && n < 4) { DW_giveUp(c, c.hp < 60); n++; } else DW_bubble(c, 'Пошёл ты!', '#ff9a9a');
  }
  msg('Вы: «' + text.toUpperCase() + '» — ' + (n ? 'сдались: ' + n : heard.length ? 'не подчинились' : 'никто не услышал'));
}
function prisoners(mode, text) {
  const a = chars.filter(c => c.pri && c.alive && !c.off);
  if (!a.length) { msg('Нет пленных'); return; }
  if (mode === 'crawl' && !window.DW_HAS_MARK) { msg('Сначала поставь метку (M)'); return; }
  a.forEach(b => { b.pm = mode; b.pmT = 0; });
  msg('Команда пленным: ' + text);
}
function run(text) {
  if (!running || paused || !P.alive || P.down || P.cap > 0 || Date.now() - lastCmd < 1500) return;
  lastCmd = Date.now();
  if (/сдава|руки|брос|брось/.test(text)) surrender(text);
  else if (/сид|сядь/.test(text)) prisoners('sit', text);
  else if (/вста|за мной/.test(text)) prisoners('follow', text);
  else if (/полз/.test(text)) prisoners('crawl', text);
  else lastCmd = 0;
}

async function start() {
  held = true;
  if (!model) { msg('Загружаю распознавание речи… подожди пару секунд и повтори'); await load(); return; }
  try {
    if (!stream) stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (!ctx) {
      ctx = new AudioContext();
      rec = new model.KaldiRecognizer(ctx.sampleRate, JSON.stringify(WORDS));
      rec.on('result', m => { const t = m.result.text.replace(/\[unk\]/g, '').trim(); if (t) run(t); });
      node = ctx.createScriptProcessor(4096, 1, 1);
      let tail = 0;
      node.onaudioprocess = e => {
        if (held) tail = 3; else if (!tail) return;
        rec.acceptWaveformFloat(e.inputBuffer.getChannelData(0).slice(), ctx.sampleRate);
        if (!held && !--tail) rec.retrieveFinalResult();
      };
      ctx.createMediaStreamSource(stream).connect(node);
      node.connect(ctx.destination);
    }
    await ctx.resume();
  } catch (e) { console.error('voicecmd', e); msg('Микрофон недоступен'); }
}
addEventListener('keydown', e => { if (e.code === key() && !e.repeat && running && !paused) start(); }, true);
addEventListener('keyup', e => { if (e.code === key()) held = false; }, true);
addEventListener('blur', () => { held = false; });
addEventListener('pointerdown', () => load(), { once: true });
const hp = document.querySelector('details.help');
hp && hp.insertAdjacentHTML('beforeend', '<br><b style="color:#ffcf6a">Зажми I и скажи: «Сдавайся», «Подними руки», «Брось автомат». Пленным: «Сидеть», «Встать», «За мной», «Ползи» (после метки M)</b>');
window.DW_VOICECMD = { load, run };
})();
