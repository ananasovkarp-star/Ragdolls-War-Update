/* ===== DUMMY WARS — УЧЁТНЫЕ ЗАПИСИ (вход / регистрация) =====
 * Аккаунты хранятся локально на этом устройстве (localStorage), пароль — только в виде хэша
 * (PBKDF2 + соль). Ник из аккаунта автоматически используется в онлайн-комнатах. */
(() => {
'use strict';
const K_ACC = 'dw_accounts', K_SES = 'dw_session';
const $ = id => document.getElementById(id);
const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const lower = s => String(s).trim().toLowerCase();
const cleanNick = s => String(s || '').replace(/[<>&"'\s]+/g, ' ').trim().slice(0, 14);

const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('');
const rnd = () => hex(crypto.getRandomValues(new Uint8Array(16)));
async function hash(pass, salt) {
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256));
  } catch (e) { // запасной вариант, если WebCrypto недоступен
    let h = 2166136261, s = salt + '|' + pass;
    for (let r = 0; r < 2000; r++) for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return 'f' + h.toString(16);
  }
}

const Auth = window.DWAuth = {
  user: null, guest: false,
  accounts: () => rd(K_ACC, {}),
  async register(nick, pass) {
    nick = cleanNick(nick);
    if (nick.length < 3) throw new Error('Ник — минимум 3 символа');
    if (pass.length < 4) throw new Error('Пароль — минимум 4 символа');
    const acc = Auth.accounts(), key = lower(nick);
    if (acc[key]) throw new Error('Такой ник уже занят');
    const salt = rnd();
    acc[key] = { nick, salt, hash: await hash(pass, salt), created: Date.now() };
    wr(K_ACC, acc); return Auth._in(nick);
  },
  async login(nick, pass) {
    const a = Auth.accounts()[lower(nick)];
    if (!a || a.hash !== await hash(pass, a.salt)) throw new Error('Неверный ник или пароль');
    return Auth._in(a.nick);
  },
  _in(nick) { Auth.user = nick; Auth.guest = false; wr(K_SES, { nick }); apply(); return nick; },
  guestIn() { Auth.user = 'Гость' + (100 + Math.floor(Math.random() * 900)); Auth.guest = true; apply(); },
  logout() { Auth.user = null; Auth.guest = false; try { localStorage.removeItem(K_SES); } catch (e) {} apply(); }
};

/* ---------- интерфейс ---------- */
const st = document.createElement('style');
st.textContent = `#auth{position:fixed;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;background:rgba(15,10,6,.94);padding:16px;box-sizing:border-box}
#auth .box{width:min(360px,100%);padding:22px 24px;border:1px solid #ffb84066;border-radius:8px;background:#1b1713;text-align:center}
#auth h2{margin:0 0 4px;font-size:26px;letter-spacing:2px}#auth .s{opacity:.7;font-size:14px;margin-bottom:14px}
#auth input{display:block;width:100%;box-sizing:border-box;margin:8px 0;font:600 16px system-ui;padding:11px 12px;border-radius:6px;border:2px solid #4a4036;background:#120f0c;color:#fff;user-select:text}
#auth input:focus{outline:none;border-color:#ffb840}
#auth .tabs{display:flex;gap:8px;margin-bottom:10px}#auth .tabs button{flex:1;padding:9px}
#auth #auOk{width:100%;margin-top:8px;background:#c9531e;border-color:#ff8a4a}
#auth #auGuest{width:100%;margin-top:8px;font-size:14px;padding:8px;opacity:.8}
#auErr{min-height:20px;margin-top:6px;font-size:14px;color:#ff8a7a}
#acc{position:fixed;top:12px;right:14px;z-index:6;display:none;align-items:center;gap:10px;font:600 14px system-ui;background:#0009;padding:6px 10px;border-radius:6px;border:1px solid #ffffff22}
#acc button{font-size:13px;padding:5px 10px;border-radius:6px}`;
document.head.appendChild(st);

const ov = document.createElement('div'); ov.id = 'auth';
ov.innerHTML = `<div class="box"><h2>RAGDOLLS WAR</h2><div class="s">Войди в аккаунт, чтобы играть</div>
<div class="tabs"><button id="auTL" class="sel">Вход</button><button id="auTR">Регистрация</button></div>
<input id="auNick" maxlength="14" placeholder="Ник" autocomplete="username">
<input id="auPass" type="password" placeholder="Пароль" autocomplete="current-password">
<input id="auPass2" type="password" placeholder="Повтори пароль" autocomplete="new-password" style="display:none">
<button id="auOk">Войти</button><button id="auGuest">Играть как гость</button><div id="auErr"></div></div>`;
document.body.appendChild(ov);

const bar = document.createElement('div'); bar.id = 'acc';
bar.innerHTML = `<span>👤 <b id="accN"></b></span><button id="accOut">Выйти</button>`;
document.body.appendChild(bar);

let reg = false;
function mode(r) {
  reg = r; $('auTL').classList.toggle('sel', !r); $('auTR').classList.toggle('sel', r);
  $('auPass2').style.display = r ? 'block' : 'none'; $('auOk').textContent = r ? 'Создать аккаунт' : 'Войти';
  $('auPass').autocomplete = r ? 'new-password' : 'current-password'; $('auErr').textContent = '';
}
async function submit() {
  const n = $('auNick').value, p = $('auPass').value; $('auErr').textContent = '';
  try {
    if (reg) { if (p !== $('auPass2').value) throw new Error('Пароли не совпадают'); await Auth.register(n, p); }
    else await Auth.login(n, p);
    $('auPass').value = $('auPass2').value = '';
  } catch (e) { $('auErr').textContent = e.message || 'Ошибка'; }
}
$('auTL').onclick = () => mode(false); $('auTR').onclick = () => mode(true);
$('auOk').onclick = submit; $('auGuest').onclick = () => Auth.guestIn(); $('accOut').onclick = () => Auth.logout();
ov.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') submit(); }, true);
ov.addEventListener('keyup', e => e.stopPropagation(), true);

/* применить аккаунт: ник в онлайн-комнатах, панель вверху */
function apply() {
  const u = Auth.user;
  ov.style.display = u ? 'none' : 'flex'; bar.style.display = u ? 'flex' : 'none';
  $('accN').textContent = u ? u + (Auth.guest ? ' (гость)' : '') : '';
  if (u) { try { localStorage.setItem('dw_name', u); } catch (e) {} if (window.NET) NET.name = u; }
  document.dispatchEvent(new CustomEvent('dw-auth', { detail: { user: u, guest: Auth.guest } }));
}

/* автовход по сохранённой сессии */
const s = rd(K_SES, null);
if (s && Auth.accounts()[lower(s.nick)]) Auth._in(Auth.accounts()[lower(s.nick)].nick); else apply();
})();
