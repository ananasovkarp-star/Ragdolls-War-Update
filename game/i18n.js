/* ===== Dummy Wars — переключатель языка RU / EN =====
 * По умолчанию — русский (игра написана на русском). Кнопка «🌐 EN» в правом верхнем углу
 * включает английский (страница перезагружается). Выбор запоминается в localStorage ('dw_lang').
 * Перевод на лету: текст на экране, подсказки, реплики ботов (пузыри и озвучка).
 * Чтобы добавить/поправить перевод — правь список D ниже: ["русский текст", "English text"]. */
(function () {
  'use strict';
  let lang = 'ru';
  try { lang = localStorage.getItem('dw_lang') === 'en' ? 'en' : 'ru'; } catch (e) {}
  window.DW_LANG = lang;

  /* ---------- кнопка переключения (видна всегда) ---------- */
  const mkBtn = () => {
    const b = document.createElement('button');
    b.id = 'langBtn';
    b.textContent = lang === 'en' ? '🌐 RU' : '🌐 EN';
    b.title = lang === 'en' ? 'Переключить на русский' : 'Switch to English';
    b.style.cssText = 'position:fixed;top:8px;right:8px;z-index:2147483000;padding:5px 11px;font:700 13px system-ui,sans-serif;' +
      'color:#ffe2a8;background:rgba(20,14,8,.85);border:1px solid #ffb840;border-radius:8px;cursor:pointer;letter-spacing:1px';
    b.addEventListener('click', e => {
      e.stopPropagation();
      let inBattle = false;
      try { inBattle = !!(running && !paused); } catch (_) {}
      if (inBattle && !confirm(lang === 'en' ? 'Переключить язык? Игра перезапустится, текущий бой будет потерян.' : 'Switch language? The game will reload and the current match will be lost.')) return;
      try { localStorage.setItem('dw_lang', lang === 'en' ? 'ru' : 'en'); } catch (_) {}
      location.reload();
    });
    b.addEventListener('mousedown', e => e.stopPropagation());
    document.body.appendChild(b);
  };
  if (document.body) mkBtn(); else document.addEventListener('DOMContentLoaded', mkBtn);

  if (lang !== 'en') return;   // русский — ничего не переводим

  /* ---------- словарь RU → EN ---------- */
  const D = [
    ["Подойди к трупу бойца, чтобы переодеться", "Get close to a soldier's body to change clothes"], ["Менять нечего — повязки одинаковые", "Nothing to swap — same armbands"],
    ["Форма одинаковая — менять нечего", "Nothing to swap — same uniform"], ["Вас раскусили!", "You've been spotted!"], ["Переоделись: форма ", "Changed: uniform "],
    ["O — переодеться (труп: форма ", "O — change clothes (body: uniform "],
    ["Обыск: бинтов +", "Looted: bandages +"], ["Тут уже ничего нет", "Nothing left here"], ["Подойди к трупу", "Get close to a body"],
    ["Это форма вашей команды — нужен труп врага", "That is your team's uniform — you need an enemy body"], ["Форма уже снята", "Uniform already taken"],
    ["Вы снова в своей форме", "You are back in your own uniform"], ["ВЫ РАСКРЫТЫ!", "YOU ARE EXPOSED!"],
    ["Вы переоделись во вражескую форму! Выстрел, граната или дрон выдадут вас. Shift+O — снять", "You put on an enemy uniform! Shooting, grenades or a drone will expose you. Shift+O — take off"],
    ["O — обыскать", "O — search body"], ["Shift+O — надеть форму врага", "Shift+O — wear enemy uniform"], ["Shift+O — снять чужую форму", "Shift+O — take off disguise"],
    ["Вы ранили СВОЕГО: ", "You hit a TEAMMATE: "],
    // --- меню / общее
    ["RAGDOLLS WAR: ОКОПЫ", "RAGDOLLS WAR: TRENCHES"],
    ["ОКОПЫ · СЕЛО · ЛЕСОПОЛОСА", "TRENCHES · VILLAGE · TREE LINE"],
    ["Бой двух армий. Выбери сторону и автомат.", "Two armies at war. Pick a side and a rifle."],
    ["● ФРОНТ ОНЛАЙН · СЕКТОР 7 · v7 · ESC — меню / пауза", "● FRONT ONLINE · SECTOR 7 · v7 · ESC — menu / pause"],
    ["● ФРОНТ ОНЛАЙН", "● FRONT ONLINE"], ["ФРОНТ ОНЛАЙН", "FRONT ONLINE"], ["СЕКТОР 7", "SECTOR 7"], ["ESC — ПАУЗА", "ESC — PAUSE"],
    ["В БОЙ", "FIGHT"], ["НОВАЯ ИГРА", "NEW GAME"], ["ВОЙТИ В БОЙ", "JOIN THE BATTLE"], ["▶ ПРОДОЛЖИТЬ", "▶ RESUME"], ["⏸ ПАУЗА", "⏸ PAUSED"],
    ["ESC — ПАУЗА", "ESC — PAUSE"], ["Пауза — нажми, чтобы продолжить", "Paused — click to continue"], ["Пауза", "Pause"],
    ["Бой идёт — нажми сюда, чтобы захватить мышь", "Battle in progress — click here to capture the mouse"],
    ["УПРАВЛЕНИЕ", "CONTROLS"], ["СТОРОНА", "SIDE"], ["За кого воюем", "Who we fight for"], ["КАРТА", "MAP"], ["Карта", "Map"], ["Где будет бой", "Where the battle will be"],
    ["РОЛЬ И ОРУЖИЕ", "ROLE & WEAPON"], ["Снаряжение бойца", "Soldier loadout"], ["ОБВЕС", "ATTACHMENTS"], ["Настрой оружие под задачу", "Tune your weapon to the task"],
    ["ГРАФИКА", "GRAPHICS"], ["Роль", "Role"], ["Красная команда", "Red team"], ["Красные", "Red"], ["Синие", "Blue"], ["КРАСНЫЕ", "RED"], ["СИНИЕ", "BLUE"],
    ["Здоровье", "Health"], ["Страх", "Fear"], ["ВЫ ПОГИБЛИ", "YOU DIED"], ["Вы погибли — возрождение через", "You died — respawn in"], ["Вы", "You"],
    ["AK-47 (мощнее, сильнее отдача)", "AK-47 (more powerful, more recoil)"], ["AK-74M (скорострельнее, точнее)", "AK-74M (faster fire, more accurate)"],
    ["Загрузка…", "Loading…"], ["Если игра тормозит — включи лёгкий режим", "If the game lags — turn on light mode"],
    ["Если мышь не захватывается: двигай её с зажатой правой кнопкой", "If the mouse won't lock: move it while holding the right button"],
    // --- карты
    ["Окопы между деревьями, густые заросли", "Trenches among trees, thick undergrowth"], ["Длинные траншеи, воронки, колючка", "Long trenches, craters, barbed wire"],
    ["Дома, школа, магазин, полиция, АЗС", "Houses, school, shop, police, gas station"], ["Лесополоса", "Tree line"], ["Окопы", "Trenches"], ["Село", "Village"], ["Бахмут", "Bakhmut"], ["Город", "City"], ["Огромный разрушенный город: кварталы, улицы, руины", "Huge ruined city: blocks, streets, ruins"],
    ["АЗС", "GAS STATION"], ["ФАП", "FIRST AID POST"], ["ПОЛИЦИЯ", "POLICE"], ["СЕЛЬСОВЕТ", "VILLAGE COUNCIL"], ["СКЛАД", "WAREHOUSE"], ["ШКОЛА №1", "SCHOOL #1"], ["МАГАЗИН", "SHOP"], ["ОСТАНОВКА", "BUS STOP"],
    // --- роли и оружие
    ["Оператор · AK-74M · 4 гранаты, 3 FPV, плита 80", "Operator · AK-74M · 4 grenades, 3 FPV, plate 80"], ["4 гранаты · 3 FPV-дрона · плита 80", "4 grenades · 3 FPV drones · plate 80"],
    ["Мод Мастерской · 3 гранаты · плита 70", "Workshop mod · 3 grenades · plate 70"], ["Лёгкое снаряжение, быстрый и манёвренный", "Light kit, fast and agile"],
    ["Оператор AK-74M", "Operator AK-74M"], ["Оператор · AK-74M", "Operator · AK-74M"], ["Штурмовик · AK-12", "Assault · AK-12"], ["Штурмовик AK-12", "Assault AK-12"],
    ["Пехотинец · AR-15", "Infantry · AR-15"], ["Пехотинец AR-15", "Infantry AR-15"], ["Оператор", "Operator"], ["Штурмовик", "Assault"], ["Пехотинец", "Infantryman"],
    ["Современный автомат «Калашникова»: чёрный полимер, планки Пикатинни на крышке и цевье, складной регулируемый приклад и новый дульный тормоз. Чуть мощнее AK-74M, но стреляет немного медленнее.",
     "A modern Kalashnikov rifle: black polymer, Picatinny rails on the cover and handguard, folding adjustable stock and a new muzzle brake. Slightly more powerful than the AK-74M, but fires a little slower."],
    ["Меню → «Роль и оружие» → «Штурмовик · AK-12». Обвес (глушитель, прицел, фонарь, лазер) работает как у остальных автоматов.",
     "Menu → “Role & weapon” → “Assault · AK-12”. Attachments (suppressor, sight, light, laser) work like on the other rifles."],
    ["ГЛУШИТЕЛЬ", "SUPPRESSOR"], ["ОТ ПУПКА", "HIP FIRE"], ["ПОДСТВОЛ", "UNDERBARREL"], ["ПРИЦЕЛ", "SIGHT"], ["СТРЕЛЬБА ОТ ПУПКА — автомат у живота (Z)", "HIP FIRE — rifle at the belly (Z)"],
    ["ОГОНЬ", "FIRE"], ["АВТОМАТ", "RIFLE"], ["АВТО", "AUTO"], ["ОДИНОЧНЫЙ", "SINGLE"], ["ОДИН", "SINGLE"], ["НОЖ: ЛКМ — удар/рез · ПКМ — колющий · со спины — мгновенно", "KNIFE: LMB — slash · RMB — stab · from behind — instant kill"], ["НОЖ", "KNIFE"],
    ["ГРАНАТА: ЛКМ — бросок (или Q)", "GRENADE: LMB — throw (or Q)"], ["ПЕРЕЗАРЯДКА", "RELOADING"], ["БЕЗ ОРУЖИЯ", "NO WEAPON"],
    ["Глушитель", "Suppressor"], ["Подствол", "Underbarrel"], ["Прицел", "Sight"], ["Коллиматор", "Red dot"], ["Оптика 3x", "3x scope"], ["Лазер", "Laser"], ["Фонарь+лазер", "Light+laser"], ["Фонарь / лазер", "Light / laser"], ["Фонарь", "Flashlight"],
    ["Нож / автомат", "Knife / rifle"], ["Автомат", "Rifle"], ["Нож", "Knife"], ["Оружие", "Weapon"], ["Урон", "Damage"], ["Скорость", "Speed"], ["Точность", "Accuracy"], ["Стабильность", "Stability"], ["Мех.", "Mech."],
    // --- управление
    ["WASD — движение · Shift — бег · Мышь — прицел · ЛКМ — огонь · R — перезарядка · ПКМ — прицел · C — присесть · G — бросить оружие · E — поднять · H — поднять руки (сдаться) · Q — граната · V — FPV-дрон · F — взять раненого в плен · T — тряска оружия вкл/выкл · Esc — пауза",
     "WASD — move · Shift — sprint · Mouse — aim · LMB — fire · R — reload · RMB — aim down sights · C — crouch · G — drop weapon · E — pick up · H — raise hands (surrender) · Q — grenade · V — FPV drone · F — capture wounded · T — weapon sway on/off · Esc — pause"],
    ["2 — нож (ЛКМ — удар/рез, ПКМ — колющий, со спины — убийство сразу) · 1 — автомат · роли: Оператор (AK-74M) / Пехотинец (AR-15), обвес из меню работает на всех стволах",
     "2 — knife (LMB — slash, RMB — stab, from behind — instant kill) · 1 — rifle · roles: Operator (AK-74M) / Infantryman (AR-15), menu attachments work on all weapons"],
    ["E у мотоцикла — сесть/слезть · L — фонарь/лазер вкл/выкл · B — бодикам (оружие двигается в мёртвой зоне 15–20°, потом поворачивается тело)",
     "E at a motorbike — get on/off · L — light/laser on/off · B — bodycam (the weapon moves in a 15–20° dead zone, then the body turns)"],
    ["N — лечить себя/раненого/пленного · F — взять раненого врага в плен (идёт за вами, сдайте у своей базы)",
     "N — treat yourself/wounded/prisoner · F — take a wounded enemy prisoner (follows you, hand over at your base)"],
    ["P — крикнуть «Сдавайся!» (враги впереди могут сдаться) · пленных можно расстрелять или зарезать",
     "P — shout “Surrender!” (enemies ahead may give up) · prisoners can be shot or stabbed"],
    ["Z (нажать) — автомат к пупку и стрельба от бедра, повторное нажатие — вернуть к плечу", "Z (press) — rifle to the belly, hip fire; press again — back to the shoulder"],
    ["в центре карты — село, там идут бои", "a village in the middle of the map — heavy fighting there"],
    ["Пленные: M — метка · J — ползти к метке · U — сидеть/встать · Y — за мной · F — взять раненого в плен",
     "Prisoners: M — marker · J — crawl to marker · U — sit/stand · Y — follow me · F — capture wounded"],
    ["Онлайн: Enter — чат, Tab — таблица счёта · V — свой FPV-дрон (ЛКМ/V — подрыв), чужой дрон можно сбить выстрелом · Онлайн-плен: G — бросить оружие, H — сдаться · F рядом со сдавшимся врагом — взять в плен (он идёт за вами, сдайте у своей базы) · F рядом с пленным союзником — освободить",
     "Online: Enter — chat, Tab — scoreboard · V — your own FPV drone (LMB/V — detonate), enemy drones can be shot down · Online capture: G — drop weapon, H — surrender · F near a surrendered enemy — capture (follows you, hand over at your base) · F near a captured ally — free them"],
    ["Левый палец — стик (до упора вперёд — бег) · правый — осмотр · кнопки справа: огонь, прицел, перезарядка, присесть, граната, E — поднять",
     "Left thumb — stick (all the way forward — sprint) · right — look · buttons on the right: fire, aim, reload, crouch, grenade, E — pick up"],
    ["Новые моды появятся здесь.", "New mods will appear here."],
    ["X — наклон 45°, камера над затвором", "X — 45° cant, camera over the bolt"], ["X — выровнять оружие", "X — level the weapon"],
    ["Стрельба от пупка (нажал — вкл, ещё раз — выкл)", "Hip fire (press — on, again — off)"], ["Режим огня: авто / одиночный", "Fire mode: auto / single"],
    ["ЛКМ", "LMB"], ["ПКМ", "RMB"], ["Колесо (СКМ)", "Wheel (MMB)"], ["Мышь", "Mouse"],
    ["Бег", "Sprint"], ["Движение", "Movement"], ["Присесть", "Crouch"], ["Перезарядка", "Reload"], ["Огонь", "Fire"], ["Граната", "Grenade"],
    ["Поднять оружие", "Pick up weapon"], ["Бросить оружие", "Drop weapon"], ["Поднять руки", "Raise hands"], ["Встать", "Stand up"], ["Сидеть", "Sit"],
    ["Ползти к метке", "Crawl to marker"], ["Лечить", "Treat"], ["Бодикам", "Bodycam"], ["Взять раненого в плен", "Capture wounded"],
    // --- настройки (значения)
    ["Графика:", "Graphics:"], ["Эффекты:", "Effects:"], ["Тряска оружия:", "Weapon sway:"], ["Режим огня:", "Fire mode:"], ["Бодикам:", "Bodycam:"], ["Огонь:", "Fire:"],
    ["Включена лёгкая графика (низкий FPS)", "Light graphics enabled (low FPS)"], ["Эффекты выключены (низкий FPS)", "Effects disabled (low FPS)"],
    ["автоматический", "automatic"], ["одиночный", "single"], ["обычная", "normal"], ["лёгкая", "light"], ["ВКЛЮЧЁН", "ENABLED"], ["ВЫКЛЮЧЕН", "DISABLED"],
    ["установлен и включён", "installed and enabled"], ["включён", "enabled"], ["выключен", "disabled"], ["удалён", "removed"], ["ВКЛ", "ON"], ["ВЫКЛ", "OFF"], ["вкл", "on"], ["выкл", "off"],
    // --- мастерская (моды)
    ["🛠️ МАСТЕРСКАЯ", "🛠️ WORKSHOP"], ["🛠️ Мастерская", "🛠️ Workshop"], ["МОДЫ ДЛЯ RAGDOLLS WAR", "MODS FOR RAGDOLLS WAR"], ["Поиск модов…", "Search mods…"], ["Закрыть (Esc)", "Close (Esc)"],
    ["Все моды", "All mods"], ["Мои моды", "My mods"], ["Выбери мод слева.", "Pick a mod on the left."], ["⬇ Установить", "⬇ Install"], ["Установить", "Install"], ["Удалить", "Delete"], ["Включить", "Enable"], ["Выключить", "Disable"],
    ["Моды хранятся на этом компьютере. Установи мод, включи его — и он появится в меню перед боем.", "Mods are stored on this computer. Install a mod and enable it — it will appear in the menu before the battle."],
    ["У тебя пока нет установленных модов.", "You have no installed mods yet."], ["Ничего не найдено.", "Nothing found."],
    // --- сообщения и подсказки в бою
    ["E — подобрать оружие", "E — pick up weapon"], ["E — сесть на мотоцикл", "E — get on the motorbike"], ["W/S — газ/тормоз · A/D — руль · E — слезть", "W/S — gas/brake · A/D — steering · E — get off"],
    ["Безоружен · H — поднять руки", "Unarmed · H — raise hands"], ["Оружие брошено · H — поднять руки", "Weapon dropped · H — raise hands"],
    ["Руки подняты — враги решают: убить или взять в плен. H — опустить", "Hands up — the enemy decides: kill or capture. H — lower"],
    ["Руки заняты — сначала брось оружие (G)", "Hands are full — drop your weapon first (G)"], ["Сначала положи оружие (G)", "Put your weapon down first (G)"],
    ["Сначала опусти руки (H)", "Lower your hands first (H)"], ["Сначала поставь метку (M)", "Place a marker first (M)"],
    ["Метка поставлена · J — ползти к метке · U — сидеть · Y — за мной", "Marker placed · J — crawl to marker · U — sit · Y — follow me"],
    ["Нет пленных (F — взять раненого)", "No prisoners (F — capture a wounded enemy)"], ["Рядом нет раненых врагов (F)", "No wounded enemies nearby (F)"], ["Рядом нет сдавшихся врагов (F)", "No surrendered enemies nearby (F)"],
    ["Команда пленным:", "Order to prisoners:"], ["Каска раскололась!", "Your helmet cracked!"], ["Каска ✓", "Helmet ✓"], ["Каска ✗", "Helmet ✗"], ["3 граната", "3 grenade"], ["4 рация", "4 radio"],
    ["F — пленить раненого", "F — capture wounded"], ["Гранаты закончились", "Out of grenades"], ["Гранат нет", "No grenades"],
    ["ВЫ ТЯЖЕЛО РАНЕНЫ! Враги решат: добить или взять в плен", "YOU ARE BADLY WOUNDED! The enemy will decide: finish you off or capture you"],
    ["Вы тяжело ранены · враги решают: добить или пленить", "Badly wounded · the enemy decides: finish you or capture you"],
    ["ВЫ В ПЛЕНУ — ждите обмена…", "YOU ARE CAPTURED — wait for the exchange…"],
    ["ВЫ В ПЛЕНУ — идёте за конвоиром · союзник может освободить (F)", "YOU ARE CAPTURED — following your guard · an ally can free you (F)"],
    ["ВЫ В ПЛЕНУ — идёте за конвоиром. Союзник может освободить (F)", "YOU ARE CAPTURED — following your guard. An ally can free you (F)"],
    ["Вас освободили! H — опустить руки, E — поднять оружие", "You were freed! H — lower hands, E — pick up a weapon"], ["Конвоир пропал — вы свободны. H — опустить руки, E — поднять оружие", "Your guard is gone — you are free. H — lower hands, E — pick up a weapon"],
    ["Вас сдали в штаб — вы вернулись в бой", "You were handed to HQ — back in the fight"], ["Пленный взят — идёт за вами. Отведите его к своей базе", "Prisoner taken — he follows you. Lead him to your base"],
    ["Пленный взят — идёт за вами. Отведите к своей базе", "Prisoner taken — he follows you. Lead him to your base"], ["Пленный взят!", "Prisoner taken!"], ["Пленный сдан в штаб!", "Prisoner handed over to HQ!"],
    ["Без ноги — идти не может. Нужна медпомощь (X)", "No leg — can't walk. Needs medical help (X)"], ["Берёте в плен…", "Taking a prisoner…"], ["Освобождаете пленного…", "Freeing the prisoner…"],
    ["F — взять в плен", "F — capture"], ["F — освободить пленного", "F — free prisoner"], ["ПОБЕДА! Вражеские билеты закончились", "VICTORY! Enemy tickets ran out"], ["ПОРАЖЕНИЕ — ваши билеты закончились", "DEFEAT — your tickets ran out"],
    ["Вы: «СДАВАЙСЯ, СУКА!» —", "You: “SURRENDER, BASTARD!” —"], ["сдались:", "surrendered:"], ["никто не сдался", "nobody surrendered"], ["Убит:", "Killed:"], ["вы сами", "yourself"], ["потеря крови", "blood loss"],
    ["⚠ Враг запустил FPV-дрон!", "⚠ The enemy launched an FPV drone!"], ["FPV над головой!", "FPV overhead!"], ["FPV-дрон", "FPV drone"],
    ["Лечить некого", "Nobody to treat"], ["Нет аптечек", "No medkits"], ["Лечение прервано", "Treatment interrupted"], ["Лечите бойца… не двигайтесь (X — отмена)", "Treating the soldier… stay still (X — cancel)"],
    ["Перевязка… не двигайтесь (X — отмена)", "Bandaging… stay still (X — cancel)"], ["Перевязан, кровь остановлена", "Bandaged, bleeding stopped"], ["Раненый перевязан", "Wounded soldier bandaged"],
    ["Боец на ногах!", "Soldier is back on his feet!"], ["Кровотечение остановлено, но ходить не может", "Bleeding stopped, but he can't walk"],
    // --- медицина v2
    ["РАНЕНИЕ В НОГУ — вы упали!", "LEG WOUND — you went down!"], ["Идёт перевязка (X — отмена)", "Bandaging in progress (X — cancel)"], ["N — наложить жгут", "N — apply a tourniquet"],
    ["Накладываете жгут… не двигайтесь (X — отмена)", "Applying a tourniquet… stay still (X — cancel)"], ["Жгут наложен. Вы встали, нога болит", "Tourniquet applied. You got up, your leg hurts"],
    ["Вы встали. Нога болит — идёте прихрамывая", "You got up. Your leg hurts — you limp"], ["Кровотечение остановлено жгутом", "Bleeding stopped with a tourniquet"], ["Жгут прерван", "Tourniquet interrupted"], ["Жгут снят", "Tourniquet removed"],
    ["Рука ранена — прицел плывёт", "Arm wounded — your aim drifts"], ["💪 Рука ранена", "💪 Arm wounded"], ["🦵 Нога прострелена — N перевязать", "🦵 Leg shot — N to bandage"], ["🦵 Хромота", "🦵 Limp"],
    ["🩸 Кровотечение ×", "🩸 Bleeding ×"], ["🩸 Кровь ×", "🩸 Blood ×"], ["🩹 Жгут", "🩹 Tourniquet"], ["🩹 Перевязка", "🩹 Bandaging"], ["N — лечить", "N — treat"], ["Кровотечение", "Bleeding"],
    ["Нога! Перевязываюсь!", "My leg! Bandaging up!"], ["Нога... ох...", "My leg... ugh..."], ["Не могу встать... помогите!", "I can't get up... help!"],
    // --- реплики ботов
    ["А-а, чёрт!", "Aaah, damn!"], ["Ай, сука!", "Ow, damn it!"], ["Бросаю гранату!", "Throwing a grenade!"], ["Вижу цель!", "Target spotted!"], ["Готов!", "Ready!"], ["Граната! Ложись!", "Grenade! Get down!"],
    ["Двигаемся.", "Moving."], ["Держи сектор!", "Hold the sector!"], ["Держимся вместе.", "Stay together."], ["Дрон! Дрон!", "Drone! Drone!"], ["Есть, попал!", "Got him, hit!"], ["Есть.", "Roger."],
    ["ЗДАЮСЬ! НЕ СТРЕЛЯЙ!", "I SURRENDER! DON'T SHOOT!"], ["За мной", "Follow me"], ["Контакт!", "Contact!"], ["Меня зацепило!", "I'm hit!"], ["Меняю позицию!", "Changing position!"], ["Мы тут все умрём!", "We're all going to die here!"],
    ["НЕ СТРЕЛЯЙ, ПОЖАЛУЙСТА!", "DON'T SHOOT, PLEASE!"], ["На месте", "In position"], ["Назад, назад!", "Back, back!"], ["Не бейте, я иду.", "Don't hit me, I'm coming."], ["Не высовывайся!", "Keep your head down!"],
    ["Не стреляй, пожалуйста!", "Don't shoot, please!"], ["Не стреляй...", "Don't shoot..."], ["Огонь, огонь!", "Fire, fire!"], ["Один минус!", "One down!"], ["Он справа!", "He's on the right!"], ["Перезаряжаюсь!", "Reloading!"],
    ["Понял, понял.", "Got it, got it."], ["Понял.", "Understood."], ["Пошёл ты!", "Screw you!"], ["Прикрой меня!", "Cover me!"], ["Принял.", "Copy."], ["Сдавайся, сука!", "Surrender, bastard!"], ["Сдаюсь! Не стреляй!", "I surrender! Don't shoot!"], ["Сдаюсь!", "I surrender!"],
    ["Слева, слева!", "Left, left!"], ["Смотри по сторонам.", "Watch your surroundings."], ["Так точно.", "Yes, sir."], ["Тихо...", "Quiet..."], ["Хорошо, хорошо, иду...", "Okay, okay, I'm coming..."], ["Цель поражена!", "Target down!"], ["Чисто.", "Clear."],
    ["Я не хочу умирать!", "I don't want to die!"], ["Я ранен! Санитара!", "I'm hit! Medic!"], ["Я ранен!", "I'm hit!"],
    // --- онлайн / лобби (mp.js)
    ["🌐 ОНЛАЙН · ДО 10 ИГРОКОВ", "🌐 ONLINE · UP TO 10 PLAYERS"], ["👤 Твой ник:", "👤 Your nickname:"], ["(из аккаунта)", "(from account)"], ["🌐 БРАУЗЕР СЕРВЕРОВ", "🌐 SERVER BROWSER"], ["Создать сервер", "Create server"], ["Войти по коду", "Join by code"],
    ["Выйти из комнаты", "Leave room"], ["СТАРТ ДЛЯ ВСЕХ", "START FOR ALL"], ["Код комнаты:", "Room code:"], ["Код скопирован", "Code copied"], ["Код:", "Code:"], ["копировать", "copy"], ["Жду хоста…", "Waiting for host…"], ["Ждём хоста…", "Waiting for host…"],
    ["Закрытый сервер создан. Отправь код друзьям и жми СТАРТ.", "Private server created. Send the code to your friends and press START."],
    ["Сервер создан и виден в браузере серверов. Жми СТАРТ, когда все зайдут.", "Server created and visible in the server browser. Press START when everyone has joined."],
    ["Подключено. Выбери команду и жди старта.", "Connected. Pick a team and wait for the start."], ["Создаю сервер…", "Creating server…"], ["Подключаюсь…", "Connecting…"], ["Подключаюсь к сети серверов…", "Connecting to the server network…"], ["Подключаюсь к", "Connecting to"],
    ["Не удалось подключиться (сервер не найден или нет связи)", "Could not connect (server not found or no connection)"], ["Не удалось загрузить сетевую библиотеку. Проверь интернет.", "Could not load the network library. Check your internet."],
    ["Нужен хотя бы ещё один игрок", "At least one more player is needed"], ["Сервер заполнен (10/10)", "Server is full (10/10)"], ["Сервер с таким кодом не найден", "No server with that code found"], ["Эта команда заполнена (5/5)", "This team is full (5/5)"],
    ["Потеряна связь с хостом", "Lost connection to the host"], ["Хост закрыл сервер или пропала связь", "The host closed the server or the connection dropped"], ["Вас исключил хост", "You were kicked by the host"], ["Вы вышли из комнаты", "You left the room"], ["Вы вышли из аккаунта", "You logged out"],
    ["Ошибка сети:", "Network error:"], ["Сетевая ошибка:", "Network error:"], ["МАТЧ ИДЁТ", "MATCH IN PROGRESS"], ["ХОСТ", "HOST"], ["хост", "host"], ["Игрок", "Player"], ["Убийств", "Kills"], ["Смертей", "Deaths"], ["ПИНГ", "PING"], ["Пинг", "Ping"],
    ["Исключить", "Kick"], ["пусто", "empty"], ["(вы)", "(you)"], ["вышел из боя", "left the battle"], ["вышел из игры", "left the game"], ["сдан в плен", "was captured"], ["билеты", "tickets"], ["Лучший:", "Top:"], ["игроков:", "players:"],
    ["Enter — чат · Tab — счёт", "Enter — chat · Tab — scoreboard"], ["Сообщение всем · Enter — отправить, Esc — отмена", "Message to all · Enter — send, Esc — cancel"], ["мс", "ms"],
    // --- браузер серверов
    ["🌐 СЕРВЕРЫ", "🌐 SERVERS"], ["⟳ Обновить", "⟳ Refresh"], ["+ Создать сервер", "+ Create server"], ["Новый сервер:", "New server:"], ["Название (например WARZONE)", "Name (e.g. WARZONE)"], ["показывать в списке", "show in the list"],
    ["Создать", "Create"], ["Поиск", "Search"], ["Все регионы", "All regions"], ["без полных", "hide full"], ["без пустых", "hide empty"], ["ПОДКЛЮЧИТЬСЯ", "CONNECT"], ["СЕРВЕР", "SERVER"], ["ИГРОКИ", "PLAYERS"], ["РЕЖИМ", "MODE"], ["СТАТУС", "STATUS"],
    ["Карта выбирается в главном меню.", "The map is chosen in the main menu."], ["Замеряю пинг…", "Measuring ping…"], ["Сервер ещё отвечает…", "Server is still responding…"], ["Сервер заполнен (", "Server is full ("], ["Серверов:", "Servers:"], ["игроков онлайн:", "players online:"],
    ["Нет связи с каталогом серверов (", "No connection to the server directory ("], ["Проверь интернет/VPN.", "Check your internet/VPN."], ["в бою", "in battle"], ["лобби", "lobby"], ["ошибка сети", "network error"],
    ["каталог не отвечает", "directory not responding"], ["каталог недоступен", "directory unavailable"], ["нет ответа сети", "no network response"], ["сеть недоступна", "network unavailable"], ["самоизбирающийся", "self-elected"],
    // --- аккаунты
    ["Войди в аккаунт, чтобы играть", "Log in to play"], ["Войти", "Log in"], ["Вход", "Log in"], ["Выйти", "Log out"], ["Гость", "Guest"], ["(гость)", "(guest)"], ["Играть как гость", "Play as guest"], ["Регистрация", "Register"],
    ["Создать аккаунт", "Create account"], ["Ник — минимум 3 символа", "Nickname — at least 3 characters"], ["Пароль — минимум 4 символа", "Password — at least 4 characters"], ["Пароли не совпадают", "Passwords do not match"],
    ["Такой ник уже занят", "This nickname is already taken"], ["Неверный ник или пароль", "Wrong nickname or password"], ["Повтори пароль", "Repeat password"], ["Пароль", "Password"], ["Ник", "Nickname"], ["Ошибка", "Error"],
    // --- голос и рация
    ["🎙 ГОЛОС И РАЦИЯ", "🎙 VOICE & RADIO"], ["🎙 Голос и рация", "🎙 Voice & radio"], ["📻 РАЦИЯ → вся команда", "📻 RADIO → whole team"], ["🎙 Голос → только рядом", "🎙 Voice → nearby only"], ["(онлайн)", "(online)"],
    ["Клавиша микрофона", "Microphone key"], ["Режим", "Mode"], ["Держать", "Hold"], ["Переключатель", "Toggle"], ["Громкость других", "Others' volume"], ["Проверить микрофон", "Test microphone"], ["Готово", "Done"], ["изменить", "change"],
    ["Нажми клавишу… (Esc — отмена)", "Press a key… (Esc — cancel)"], ["Эта клавиша занята игрой — выбери другую", "This key is used by the game — pick another"],
    ["Микрофон работает ✓ — говори", "Microphone works ✓ — speak"], ["Микрофон недоступен — разреши доступ в браузере", "Microphone unavailable — allow access in your browser"], ["Нет доступа к микрофону ✗", "No microphone access ✗"], ["Нет доступа к микрофону", "No microphone access"],
    ["Без рации — только игроки рядом (до ~32 м, чем ближе, тем громче).", "Without a radio — only nearby players hear you (up to ~32 m, louder the closer you are)."],
    ["Рация в руках (слот 4) + микрофон — тебя слышит вся команда через рацию.", "Radio in hand (slot 4) + microphone — your whole team hears you over the radio."],
    ["Голос работает в онлайн-комнате. Клавишей может быть и кнопка мыши (колесо, боковые).", "Voice works in an online room. The key can also be a mouse button (wheel, side buttons)."],
    ["РАЦИЯ: голос работает в онлайн-режиме", "RADIO: voice works in online mode"], ["РАЦИЯ: зажми", "RADIO: hold"], ["— говорит вся команда", "— the whole team hears you"],
    ["Рация убрана — голос слышат только рядом", "Radio put away — only nearby players hear you"], ["Микрофон", "Microphone"],
    // --- мод «Лютый»: пусковая установка
    ["Здесь не поставить — нужно ровное открытое место", "Can't place it here — need flat, open ground"], ["Установка «Лютый» готова — подойди и нажми E", "«Lyutyi» launcher is set — walk up and press E"],
    ["УСТАНОВКА «ЛЮТЫЙ»: ЛКМ — поставить", "«LYUTYI» LAUNCHER: LMB — place"], ["Установка убрана", "Launcher stowed"], ["Установка стоит — подойди и нажми E", "Launcher is set — walk up and press E"],
    ["— запустить «Лютый»", "— launch «Lyutyi»"], ["«Лютый» запущен — ведите мышью, ЛКМ / V — подрыв", "«Lyutyi» launched — steer with the mouse, LMB / V — detonate"],
    ["«Лютый» уже израсходован", "«Lyutyi» already used"], ["«Лютый» доступен только оператору", "«Lyutyi» is for the Operator role only"], ["«Лютый»: E у установки", "«Lyutyi»: E at the launcher"],
    // --- описание игры (title/meta не трогаем), прочее
    ["Нет", "None"], ["Есть", "Yes"], ["огонь", "fire"], ["бег", "sprint"], ["прицел", "aim"], ["перезарядка", "reload"], ["присесть", "crouch"], ["граната", "grenade"]
  ];

  /* ---------- сборка одного regexp (длинные ключи первыми, без вхождений внутрь слов) ---------- */
  const map = new Map();
  for (const [ru, en] of D) if (!map.has(ru)) map.set(ru, en);
  const keys = [...map.keys()].sort((a, b) => b.length - a.length);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const RE = new RegExp('(?<![А-Яа-яЁё])(?:' + keys.map(esc).join('|') + ')(?![А-Яа-яЁё])', 'g');
  const CYR = /[А-Яа-яЁё]/;
  const cache = new Map();
  const tr = s => {
    if (typeof s !== 'string' || !CYR.test(s)) return s;
    let r = cache.get(s);
    if (r === undefined) {
      r = s.replace(RE, m => map.get(m));
      if (cache.size > 4000) cache.clear();
      cache.set(s, r);
    }
    return r;
  };
  window.DW_tr = tr;

  /* ---------- перевод DOM ---------- */
  const ATTRS = ['placeholder', 'title', 'aria-label', 'data-n'];
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA']);
  const fixNode = n => {
    if (n.nodeType === 3) {
      const t = n.nodeValue;
      if (CYR.test(t)) { const o = tr(t); if (o !== t) n.nodeValue = o; }
    } else if (n.nodeType === 1) {
      if (SKIP.has(n.tagName)) return;
      for (const a of ATTRS) { if (n.hasAttribute(a)) { const v = n.getAttribute(a); if (CYR.test(v)) { const o = tr(v); if (o !== v) n.setAttribute(a, o); } } }
      for (let c = n.firstChild; c; c = c.nextSibling) fixNode(c);
    }
  };
  const mo = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') fixNode(m.target);
      else if (m.type === 'childList') m.addedNodes.forEach(fixNode);
      else if (m.type === 'attributes') fixNode(m.target);
    }
  });
  const start = () => {
    document.documentElement.lang = 'en';
    fixNode(document.body);
    mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  /* ---------- пузыри над ботами (canvas) и озвучка ---------- */
  const patchBubble = () => {
    try {
      if (typeof bubble === 'function' && !bubble.__i18n) {
        const _b = bubble;
        bubble = function (b, t, c) { return _b(b, tr(t), c); };
        bubble.__i18n = 1;
      }
    } catch (e) {}
  };
  patchBubble(); window.addEventListener('load', patchBubble);
  try {
    if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
      const _sp = speechSynthesis.speak.bind(speechSynthesis);
      let enVoice = null;
      const pick = () => { try { enVoice = (speechSynthesis.getVoices() || []).find(v => /^en/i.test(v.lang)) || null; } catch (e) {} };
      pick(); speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', pick);
      speechSynthesis.speak = u => {
        try { u.text = tr(u.text); u.lang = 'en-US'; u.voice = enVoice; } catch (e) {}
        return _sp(u);
      };
    }
  } catch (e) {}
})();
