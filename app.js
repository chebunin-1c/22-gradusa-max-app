/* Mini App «22 градуса» (MAX) — управление контентом: посты + сообщения группы ВК.
   Порт с Telegram-версии (telegram-app/app.js) на MAX Bridge (dev.max.ru).
   v5 (2026-12-03, ночная смена): вкладка «➕ Создать» (конструктор контента,
   POST /api/constructor-create) + блок расписания в карточке поста
   (POST /api/schedule, /api/unschedule, /api/publish-now).
   v7 (2026-12-04): вкладка «Создать» убрана — форма конструктора живёт
   панелью внутри вкладки Посты (кнопка «＋ Создать пост»); оптимистичные
   лоадеры: заглушка «⏳ Генерируется…» после отправки заявки (опрос
   /api/posts раз в 15 сек до появления нового черновика, таймаут 15 мин)
   и бейдж «↻ ТЕКСТ НА ПЕРЕГЕНЕРАЦИИ» при перегенерации текста; бейдж
   «КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ» (статус с сервера) не тронут.
   v9 (2026-12-04): детальный вид поста без шапки списка (вкладки,
   «Создать пост», фильтры скрываются); вкладка «Сообщения» — хаб каналов
   (MAX, Instagram, WhatsApp, Группа ВК; подключён только ВК);
   в списке постов дата публикации вместо «неделя N, день» + кнопка
   «Изменить расписание» у запланированного поста (тот же /api/schedule,
   поллер перезаписывает строки — дублей нет).
   v10 (2026-12-04, Радар рынка P3): третья вкладка «📡 Радар» —
   разделы «За сегодня» / Товары / Сигналы / Акции / Источники /
   В работе / Сводка (+ «Доступ» только директору). Эндпоинты Worker
   /api/radar/* (см. plan/radar-ui.md). Никаких демо-данных: пустые
   состояния, пока нет снимка 1С/источников. Минимумы и закупки
   показывает только сервер и только директору — приложение их не
   запрашивает отдельно и не показывает, если сервер их не вернул.
   v11 (2026-12-05, Радар рынка): раздел «Импорт 1С» (только директор) —
   выбор JSON-файла снапшота + POST /api/radar/import-1c; результат —
   snapshotId, число позиций и новых сигналов; повтор — без пересчёта
   (идемпотентность по хешу снапшота на сервере).
   v12 (2026-12-05, Календарь публикаций, п.1 плана max-bot-features-7):
   вид «Календарь» внутри вкладки Посты (переключатель «Список /
   Календарь», новых вкладок нет): режимы «Недели плана» (селектор
   недели 1–4, 7 ячеек Пн–Вс из полей week/day; пост конструктора —
   в «Без дня») и «По датам» (текущая календарная неделя Asia/Irkutsk
   из publish_at; без publish_at — «Без даты»). Чистая клиентская
   логика: groupPostsByWeek / groupPostsByDate. Новых эндпоинтов,
   ключей KV и изменений в поллере/кронах нет. Коллизия статуса
   ЗАПЛАНИРОВАН у слотов без текста обходится только клиентской
   проверкой (file == null && text == null → пометка «нет текста»);
   статусы на сервере не меняются.
   v13 (2026-12-05, Фото из сообщений клиентов, п.2 плана
   max-bot-features-7): в пузырях истории — вложения из Worker
   (msgAttachmentsHtml: photo — картинка, тап = полный размер в новой
   вкладке; doc/link — ссылка с названием; video и остальные типы —
   только подпись). Битая картинка диалог не роняет: onerror меняет её
   на подпись + ссылку текстом (bindBrokenPhotos). В списке диалогов —
   без изменений: только подпись «📷 Фото», без миниатюр.
   v15 (2026-12-05, Банк тем из вопросов клиентов, п.5 плана
   max-bot-features-7): четвёртая вкладка «💡 Банк тем» (список тем
   с фильтром Новые / Использованные / Отклонённые; «Создать пост» —
   переход в конструктор с подставленной темой; отклонение — только
   Юрий, сервер проверяет); в конструкторе — чипы «Из вопросов
   клиентов» (GET /api/topics-bank?status=new) + счётчик новых тем,
   тап подставляет текст в поле topic (черновик сам не создаётся);
   при создании черновика из темы — source_topic_id в
   /api/constructor-create; в диалоге — кнопка «＋ В банк тем» рядом
   с полем ответа: текст последнего входящего сообщения, менеджер
   правит перед добавлением. В банке нет имени клиента (только текст
   вопроса). Фаза 2 (авто-добавление) — НЕ делается.
   v16 (2026-12-06, Сезонный календарь контента, п.4 плана
   max-bot-features-7): в конструкторе — блок «Темы сезона»: чипы с
   темами текущего месяца (Asia/Irkutsk) из статичного season.json
   (собран из copywriter/season-map.md; данные не чувствительны,
   публичность допустима) + погодная подсказка из Open-Meteo
   (client-side fetch, без ключа; жара ≥ +28 °C на 3 дня, морозы
   ≤ −25 °C, переход через 0 °C — межсезонье). Тап подставляет тему
   в поле topic (черновик сам не создаётся); не больше 4 чипов.
   Без интернета/при ошибке погоды — только месячные чипы.
   Температура в текст поста НЕ пишется. Чистая логика — в season.js
   (window.Season, без DOM). CONTENT-PLAN-VK.md не переписывается:
   карта питает незаполненные слоты 17–28 и черновики 29+.
   v17 (2026-12-06, Отзывы → посты, п.6 плана max-bot-features-7):
   пятая вкладка «⭐ Отзывы» (список с фильтром Новые / Утверждённые /
   Использованные / Отклонённые + форма добавления: автор, текст
   дословно, источник, галочка согласия на имя). «Создать пост» —
   только у утверждённых отзывов: конструктор с темой
   «Отзыв: <текст>» (+ « — <имя>», только с согласия; без согласия
   имя не подставляется — buildReviewTopicJS, зеркало Worker);
   при создании черновика — source_review_id в /api/constructor-create,
   finish-create помечает отзыв used (только из approved).
   Утверждает отзывы Юрий, отклоняет — Юрий или директор
   (негативный отзыв — rejected с пометкой note, но хранится).
   В диалоге — кнопка «＋ В отзывы» (текст последнего входящего,
   автор — имя клиента; менеджер правит перед сохранением).
   Никакой авто-рассылки клиентам с просьбой оставить отзыв.
   v18 (2026-12-06, Поиск по каталогу сайта, п.7 плана
   max-bot-features-7): в диалоге — кнопка «🔍 Найти товар» рядом
   с полем ответа: поле поиска → GET /api/catalog-search?q= (индекс
   catalog-index.json в KV, сборщик tools/catalog-build-index.py
   из sitemap.xml) → результаты (название + ссылка); тап вставляет
   URL в поле ответа, текст ответа менеджер дописывает сам. Цен
   и остатков в выдаче нет (их нет и в этом источнике). Если индекса
   в KV нет — честное «Каталог ещё не загружен», не ошибка.
   В запросах — только непрозрачные ключи (signalId), никаких цен/токенов.
   Команда /radar в боте (max-poller.py) открывает приложение на вкладке
   Радар; решения из чата бота не выполняются (нет initData).
   Данные: только через Cloudflare Worker (GET /api/posts, /api/messages,
   /api/messages?peer_id=). Статичного posts.json в репозитории НЕТ —
   черновики нельзя светить публично (требование Юрия).
   Решения (approve/revise) и ответы в ВК — fetch POST на Worker:
   POST /api/decisions {initData, action, post, file, comment},
   POST /api/reply {initData, peer_id, name, text}.
   В MAX НЕТ sendData, expand(), showConfirm/showAlert, themeParams,
   MainButton — вместо них window.confirm / window.alert и свои CSS-цвета.
   Вне MAX — демо-режим (кнопки ничего не отправляют, данные не грузятся:
   Worker требует initData).
   v25 (2026-12-06, Юрий: «скроем лишний функционал — темы/отзывы/радар»):
   Радар, Банк тем и Отзывы ВРЕМЕННО скрыты: флаг HIDDEN_SECTIONS прячет
   их кнопки в таб-баре и пункты «В банк тем» / «В отзывы» в sheet диалога,
   showTab() на скрытый раздел ведёт на Посты. Разметка, обработчики,
   вызовы API и данные НЕ удалены; возврат — убрать имя из множества.
   Конструктор не тронут: его чипы «Из вопросов клиентов» читают банк тем
   как источник данных для создания постов. */
(function () {
  'use strict';

  var mx = (window.WebApp) ? window.WebApp : null;
  // Библиотека max-web-app.js определяет window.WebApp даже вне клиента
  // MAX (проверено: в обычном браузере объект есть, но initData пустой),
  // поэтому признак демо-режима — пустой initData, а не отсутствие объекта.
  var DEMO = !(mx && mx.initData);
  // Базовый адрес бэкенда (Cloudflare Worker, без /api/...). Тот же, что
  // у Telegram-версии: посты из KV, сообщения — живыми из VK через Worker.
  var BACKEND_URL = 'https://gradusa22-messages.gradusa22.workers.dev';
  var posts = [];
  var postsGeneratedAt = ''; // generated_at из posts.json — кэш-бастер картинок
  var conversations = [];
  var unreadTotal = 0;
  var messagesLoaded = false; // сообщения грузятся лениво — при первом открытии вкладки
  var triageFilter = 'all'; // п.3: фильтр списка диалогов по категории триажа
  var filter = 'all';
  var tab = 'posts';
  // v25: временно скрытые разделы (Юрий, 2026-12-06: «скроем лишний
  // функционал — темы/отзывы/радар»). Скрыть, НЕ удалить: виды, обработчики,
  // вызовы API и данные остаются; возврат — убрать имя из этого множества.
  var HIDDEN_SECTIONS = new Set(['radar', 'topics', 'reviews']);
  // v12: вид вкладки Посты — 'list' | 'calendar'; режим календаря —
  // 'plan' (недели плана 1–4) | 'dates' (текущая календарная неделя).
  var viewMode = 'list';
  var calMode = 'plan';
  var calWeek = 1; // выбранная неделя плана (1–4)
  var WEEK_DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  var current = null;
  var postsScrollY = 0; // Y скролла списка постов — вернуть при выходе из карточки
  var currentConv = null;
  var busy = false; // идёт отправка решения/ответа — повторные нажатия блокируются

  var listView = document.getElementById('listView');
  var calendarView = document.getElementById('calendarView');
  var viewSwitchEl = document.getElementById('viewSwitch');
  var detailView = document.getElementById('detailView');
  var detailCard = document.getElementById('detailCard');
  var appHeader = document.getElementById('appHeader');
  var counterEl = document.getElementById('counter');
  var filtersEl = document.getElementById('filters');
  var demoNote = document.getElementById('demoNote');
  var approveBtn = document.getElementById('approveBtn');
  var imageBtn = document.getElementById('imageBtn');
  var imageBox = document.getElementById('imageBox');
  var imageCommentInput = document.getElementById('imageCommentInput');
  var sendImageBtn = document.getElementById('sendImageBtn');
  var cancelImageBtn = document.getElementById('cancelImageBtn');
  // v6 (интеграция): перегенерация текста черновика через ChatGPT.
  var regenTextBtn = document.getElementById('regenTextBtn');
  var regenTextBox = document.getElementById('regenTextBox');
  var regenTextCommentInput = document.getElementById('regenTextCommentInput');
  var sendRegenTextBtn = document.getElementById('sendRegenTextBtn');
  var cancelRegenTextBtn = document.getElementById('cancelRegenTextBtn');
  var backBtn = document.getElementById('backBtn');
  var tabsEl = document.getElementById('tabs');
  var msgBadge = document.getElementById('msgBadge');
  var msgListView = document.getElementById('msgListView');
  var msgHubView = document.getElementById('msgHubView');
  var msgHubBackBtn = document.getElementById('msgHubBackBtn');
  var msgChannelView = document.getElementById('msgChannelView');
  var msgChannelBackBtn = document.getElementById('msgChannelBackBtn');
  var msgChannelCard = document.getElementById('msgChannelCard');
  var msgView = 'hub'; // v9: 'hub' | 'vk' | 'vk-detail' | 'channel'
  var msgLoadError = false; // v9: /api/messages не загрузился
  var msgLoadStatus = 0; // этап 7 (F-05): HTTP-статус последней ошибки /api/messages (0 — сеть)
  var msgDetailView = document.getElementById('msgDetailView');
  var msgDetailCard = document.getElementById('msgDetailCard');
  var msgHistory = document.getElementById('msgHistory');
  var msgBackBtn = document.getElementById('msgBackBtn');
  var replyInput = document.getElementById('replyInput');
  var sendReplyBtn = document.getElementById('sendReplyBtn');
  var draftReplyBtn = document.getElementById('draftReplyBtn');
  var draftBox = document.getElementById('draftBox');
  var draftCommentInput = document.getElementById('draftCommentInput');
  var sendDraftBtn = document.getElementById('sendDraftBtn');
  var cancelDraftBtn = document.getElementById('cancelDraftBtn');
  // v15: кнопка «＋ В банк тем» в диалоге (п.5).
  var addTopicBtn = document.getElementById('addTopicBtn');
  var addTopicBox = document.getElementById('addTopicBox');
  var addTopicText = document.getElementById('addTopicText');
  var sendTopicBtn = document.getElementById('sendTopicBtn');
  var cancelTopicBtn = document.getElementById('cancelTopicBtn');
  // v17: кнопка «＋ В отзывы» в диалоге (п.6).
  var addReviewBtn = document.getElementById('addReviewBtn');
  var addReviewBox = document.getElementById('addReviewBox');
  var addReviewAuthor = document.getElementById('addReviewAuthor');
  var addReviewText = document.getElementById('addReviewText');
  var addReviewConsent = document.getElementById('addReviewConsent');
  var sendReviewBtn = document.getElementById('sendReviewBtn');
  var cancelReviewBtn = document.getElementById('cancelReviewBtn');
  // v18: кнопка «🔍 Найти товар» в диалоге (п.7).
  var catalogSearchBtn = document.getElementById('catalogSearchBtn');
  var catalogSearchBox = document.getElementById('catalogSearchBox');
  var catalogSearchInput = document.getElementById('catalogSearchInput');
  var catalogSearchGoBtn = document.getElementById('catalogSearchGoBtn');
  var catalogSearchResults = document.getElementById('catalogSearchResults');
  var catalogSearchCancelBtn = document.getElementById('catalogSearchCancelBtn');
  var catalogBusy = false; // идёт поиск — повторные нажатия блокируются
  var draftBusy = false; // идёт генерация черновика — повторные нажатия блокируются
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  // v5: блок расписания в карточке поста.
  var scheduleBox = document.getElementById('scheduleBox');
  var schedDate = document.getElementById('schedDate');
  var schedTime = document.getElementById('schedTime');
  var schedVk = document.getElementById('schedVk');
  var schedIg = document.getElementById('schedIg');
  var scheduleBtn = document.getElementById('scheduleBtn');
  var rescheduleBtn = document.getElementById('rescheduleBtn');
  var unscheduleBtn = document.getElementById('unscheduleBtn');
  var publishNowBtn = document.getElementById('publishNowBtn');
  // v5: конструктор контента (v7: панель внутри вкладки Посты).
  var createView = document.getElementById('createView');
  var ctorTopic = document.getElementById('ctorTopic');
  var ctorTopicCount = document.getElementById('ctorTopicCount');
  var ctorVk = document.getElementById('ctorVk');
  var ctorIg = document.getElementById('ctorIg');
  var ctorFiles = document.getElementById('ctorFiles');
  var ctorRefCount = document.getElementById('ctorRefCount');
  var ctorPreviews = document.getElementById('ctorPreviews');
  var ctorClearRefsBtn = document.getElementById('ctorClearRefsBtn');
  var ctorCreateBtn = document.getElementById('ctorCreateBtn');
  var ctorRefs = []; // data URL (JPEG ≤1024 px, q0.8) референсов, до 10
  var ctorBusy = false;
  // v15: Банк тем (п.5). ctorSourceTopicId — id темы банка, из которой
  // создаётся черновик (finish-create пометит её used).
  var ctorTopicsNewCount = document.getElementById('ctorTopicsNewCount');
  var ctorTopicChips = document.getElementById('ctorTopicChips');
  var ctorTopicSource = document.getElementById('ctorTopicSource');
  var ctorTopicUnlinkBtn = document.getElementById('ctorTopicUnlinkBtn');
  var ctorTopicsNew = []; // новые темы для чипов конструктора
  var ctorSourceTopicId = null;
  // v16: Сезонный календарь (п.4). seasonData — содержимое season.json;
  // seasonChipsNow — чипы, показанные сейчас (для тапа по индексу).
  var ctorSeasonMonth = document.getElementById('ctorSeasonMonth');
  var ctorSeasonHint = document.getElementById('ctorSeasonHint');
  var ctorSeasonChips = document.getElementById('ctorSeasonChips');
  var seasonData = null;
  var seasonChipsNow = [];
  var topics = []; // темы банка из GET /api/topics-bank
  var topicsLoaded = false;
  // R-01 (цикл 2): версия документа банка из последнего GET —
  // шлётся в каждом POST банка; null — версия неизвестна (POST без
  // version, legacy-путь сервера). 0 — пустой документ, тоже не шлётся
  // (сервер считает version < 1 невалидной, 400).
  var topicsVersion = null;
  var topicsFilter = 'new'; // 'new' | 'used' | 'rejected'
  var topicBusy = false; // идёт добавление темы в банк — повторные нажатия блокируются
  // v17: Отзывы (п.6). ctorSourceReviewId — id отзыва, из которого
  // создаётся черновик (finish-create пометит его used, только approved).
  var reviewsView = document.getElementById('reviewsView');
  var ctorTopicSourceLabel = document.getElementById('ctorTopicSourceLabel');
  var ctorSourceReviewId = null;
  var reviews = []; // отзывы из GET /api/reviews
  var reviewsLoaded = false;
  // R-01 (цикл 2): версия документа отзывов из последнего GET —
  // шлётся в каждом POST отзывов; null — версия неизвестна.
  var reviewsVersion = null;
  var reviewsFilter = 'new'; // 'new' | 'approved' | 'used' | 'rejected'
  var reviewBusy = false; // идёт добавление отзыва — повторные нажатия блокируются
  // v7: оптимистичные лоадеры (только UI, без новых эндпоинтов).
  var createBar = document.getElementById('createBar');
  var openCreateBtn = document.getElementById('openCreateBtn');
  var createBackBtn = document.getElementById('createBackBtn');
  var pendingDraft = null; // {topic, knownNos:[...], startedAt, delayed}
  var textRegen = null;    // {postNo, prevText, startedAt}
  var imageRegen = null;   // {postNo, startedAt}
  var pendingTimer = null; // общий интервал опроса /api/posts, 15 сек
  var PENDING_POLL_MS = 15000;      // не чаще раза в 15 сек
  var PENDING_TIMEOUT_MS = 15 * 60 * 1000; // ~15 мин — дальше «задержалась»

  var BADGE_CLASS = {
    'ЧЕРНОВИК': 'st-draft',
    'НА ПРОВЕРКЕ': 'st-review',
    'НА УТВЕРЖДЕНИИ У ЮРИЯ': 'st-pending',
    'УТВЕРЖДЁН': 'st-approved',
    'ОПУБЛИКОВАН': 'st-published',
    'ЗАПЛАНИРОВАН': 'st-planned',
    'КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ': 'st-regen',
    '↻ ТЕКСТ НА ПЕРЕГЕНЕРАЦИИ': 'st-regen'
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // UX-overhaul: инлайн-SVG иконки (stroke, currentColor) — единый набор
  // для chrome приложения. Эмодзи остаются только в контенте/данных
  // (тексты постов, сообщения клиентов), не в интерфейсе.
  var ICON_PATHS = {
    posts: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    dialogs: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
    radar: '<circle cx="12" cy="12" r="2"/><path d="M4.93 19.07a10 10 0 0 1 0-14.14"/><path d="M7.76 16.24a6 6 0 0 1 0-8.49"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    topics: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2z"/>',
    reviews: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    undo: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    dots: '<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
    'chevron-down': '<polyline points="6 9 12 15 18 9"/>',
    'chevron-left': '<polyline points="15 18 9 12 15 6"/>',
    'chevron-right': '<polyline points="9 18 15 12 9 6"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'
  };

  function icon(name) {
    var inner = ICON_PATHS[name] || '';
    return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
  }

  // Кнопки с иконкой меняют подпись через <span class="btn-label">,
  // чтобы textContent не стирал SVG (см. onDraftReply, onCtorCreate).
  function setBtnLabel(btn, text) {
    if (!btn) return;
    var label = btn.querySelector('.btn-label');
    if (label) label.textContent = text;
    else btn.textContent = text;
  }

  // Haptics (SDK подтверждено: mx.HapticFeedback есть в MAX) —
  // best-effort, под guard: в демо и без HapticFeedback — просто ничего.
  function hapticSelection() {
    try {
      if (mx && mx.HapticFeedback && mx.HapticFeedback.selectionChanged) {
        mx.HapticFeedback.selectionChanged();
      }
    } catch (e) { /* без тактильной отдачи — поведение не меняется */ }
  }

  function hapticImpact() {
    try {
      if (mx && mx.HapticFeedback && mx.HapticFeedback.impactOccurred) {
        mx.HapticFeedback.impactOccurred('light');
      }
    } catch (e) { /* без тактильной отдачи — поведение не меняется */ }
  }

  // Bottom sheet (.sheet): открытие/закрытие; закрытие — также по
  // backdrop, кнопке [data-sheet-close] и после выбора действия
  // (делегированный слушатель внизу файла).
  function openSheet(id) {
    var el = document.getElementById(id);
    if (el) el.hidden = false;
  }

  function closeSheet(id) {
    var el = document.getElementById(id);
    if (el) el.hidden = true;
  }

  // Пустое состояние с объяснением, откуда берётся контент, и действием.
  function emptyStateHtml(title, text, actionHtml) {
    return '<div class="empty-state"><div class="empty-state-title">' + esc(title) + '</div>' +
      '<p>' + esc(text) + '</p>' + (actionHtml || '') + '</div>';
  }

  // Чистый текст для ВК: стена ВК не рендерит Markdown, поэтому маркеры
  // снимаем, а не прячем в теги <strong>/<em>. Зеркало extract_body из
  // tools/vk-publish.py (тот же порядок, тот же эффект): убрать все "**"
  // и "__", снять одиночный курсив *...* / _..._ только вокруг слов
  // (маркеры внутри слов/чисел не трогаем), trim(). Без lookbehind:
  // предшественник — (^|[^слово]) с сохранением через $1, lookahead
  // (?![слово]) в JS есть везде. Класс «слово» — как \w в Python
  // (Unicode): латиница + кириллица + цифры + _.
  function stripMarkdownForVK(text) {
    var s = String(text == null ? '' : text);
    s = s.split('**').join('').split('__').join('');
    s = s.replace(/(^|[^A-Za-z0-9_\u0400-\u04FF])\*([^\*\n]+?)\*(?![A-Za-z0-9_\u0400-\u04FF])/g, '$1$2');
    s = s.replace(/(^|[^A-Za-z0-9_\u0400-\u04FF])_([^_\n]+?)_(?![A-Za-z0-9_\u0400-\u04FF])/g, '$1$2');
    return s.replace(/^\s+|\s+$/g, '');
  }

  // Лоадер вместо пустого экрана, пока идёт запрос.
  function loadingHtml(text) {
    return '<div class="loader"><span class="spin"></span><span>' + esc(text) + '</span></div>';
  }

  // Тост — подтверждение внутри приложения (в MAX нет сообщения бота в чат).
  function showToast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 3500);
  }

  function badge(status) {
    var cls = BADGE_CLASS[status] || 'st-planned';
    return '<span class="badge ' + cls + '">' + esc(status) + '</span>';
  }

  // v7: дополнительные бейджи, которых нет в статусе с сервера:
  // оптимистичный «↻ ТЕКСТ НА ПЕРЕГЕНЕРАЦИИ» (статус текста сервер
  // не меняет — см. onSendRegenText). Бейдж картинки серверный
  // («КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ») — он уже в badge(p.status).
  function extraBadges(p) {
    if (textRegen && textRegen.postNo === p.no) {
      return ' ' + badge('↻ ТЕКСТ НА ПЕРЕГЕНЕРАЦИИ');
    }
    return '';
  }

  // v7: карточка-заглушка «⏳ Генерируется…» вверху списка постов.
  // Показывается после отправки заявки конструктора, пока новый черновик
  // не появился в /api/posts. delayed — через ~15 мин без черновика:
  // без ложных ошибок, просто «задержалась, проверьте позже».
  function stubHtml() {
    if (!pendingDraft) return '';
    if (pendingDraft.delayed) {
      return '<article class="post-card generating-stub delayed" data-dismiss-stub="1">' +
        '<div class="post-thumb placeholder">⏳</div>' +
        '<div class="post-info">' +
        '<div class="post-title">Генерация задержалась, проверьте позже</div>' +
        '<div class="post-meta">' + esc(pendingDraft.topic) + '</div>' +
        '<div class="post-hook">Нажмите на карточку, чтобы убрать её.</div>' +
        '</div></article>';
    }
    return '<article class="post-card generating-stub">' +
      '<div class="post-thumb placeholder">⏳</div>' +
      '<div class="post-info">' +
      '<div class="post-title">⏳ Генерируется…</div>' +
      '<div class="post-meta">' + esc(pendingDraft.topic) + '</div>' +
      '<div class="stub-loader"><span class="mini-spin"></span><span>ChatGPT пишет текст и рисует картинку — черновик появится здесь сам.</span></div>' +
      '</div></article>';
  }

  // v7: общий опрос /api/posts для оптимистичных лоадеров (только UI).
  // Тихий fetch без лоадера «Загрузка постов…», раз в 15 сек, пока есть
  // хоть одна незавершённая операция. Проверяет три вещи:
  //  - pendingDraft: появился ли пост с новым no (draft_id в posts.json
  //    не попадает — новый черновик узнаём только по новому номеру);
  //  - textRegen: изменился ли текст поста (перегенерация текста);
  //  - imageRegen: ушёл ли статус «КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ».
  // Таймаут ~15 мин на каждую операцию — дальше «задержалась».
  function pollPending() {
    if (!pendingDraft && !textRegen && !imageRegen) { stopPendingPoll(); return; }
    if (DEMO) { stopPendingPoll(); return; }
    fetch(BACKEND_URL + '/api/posts', { cache: 'no-store', headers: initDataHeaders() })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        posts = data.posts || [];
        postsGeneratedAt = data.generated_at || '';
        renderCounter();
        var now = Date.now();
        var changed = false;
        if (pendingDraft) {
          var found = null;
          for (var i = 0; i < posts.length; i++) {
            if (pendingDraft.knownNos.indexOf(posts[i].no) === -1) { found = posts[i]; break; }
          }
          if (found) {
            pendingDraft = null;
            changed = true;
            showToast('Черновик готов — пост № ' + found.no);
          } else if (now - pendingDraft.startedAt > PENDING_TIMEOUT_MS) {
            pendingDraft.delayed = true;
            changed = true;
          }
        }
        if (textRegen) {
          var tp = null;
          for (var j = 0; j < posts.length; j++) {
            if (posts[j].no === textRegen.postNo) { tp = posts[j]; break; }
          }
          if (tp && tp.text && tp.text !== textRegen.prevText) {
            textRegen = null;
            changed = true;
            if (current && current.no === tp.no) current.text = tp.text;
            showToast('Текст поста № ' + (tp.no || '') + ' обновлён');
          } else if (now - textRegen.startedAt > PENDING_TIMEOUT_MS) {
            textRegen = null;
            changed = true;
            showToast('Перегенерация текста задержалась, проверьте позже');
          }
        }
        if (imageRegen) {
          var ip = null;
          for (var k = 0; k < posts.length; k++) {
            if (posts[k].no === imageRegen.postNo) { ip = posts[k]; break; }
          }
          if (ip && ip.status !== 'КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ') {
            imageRegen = null;
            changed = true;
            if (current && current.no === ip.no) { current.status = ip.status; if (ip.image) current.image = ip.image; }
            showToast('Картинка поста № ' + (ip.no || '') + ' обновлена');
          } else if (now - imageRegen.startedAt > PENDING_TIMEOUT_MS) {
            imageRegen = null;
            changed = true;
            showToast('Перегенерация картинки задержалась, проверьте позже');
          }
        }
        if (!pendingDraft && !textRegen && !imageRegen) stopPendingPoll();
        // Перерисовываем только когда что-то реально изменилось, чтобы
        // тихий опрос не дёргал список каждые 15 сек.
        if (changed && tab === 'posts') {
          if (current) openPost(current.no); else renderPostsView();
        }
      })
      .catch(function () { /* тихий опрос: ошибка одного тика — просто ждём следующий */ });
  }

  function startPendingPoll() {
    if (pendingTimer) return;
    pendingTimer = setInterval(pollPending, PENDING_POLL_MS);
  }

  function stopPendingPoll() {
    if (pendingTimer) { clearInterval(pendingTimer); pendingTimer = null; }
  }

  // v9: дата+время публикации из publish_at (ISO), «ДД.ММ ЧЧ:ММ»
  // в локальном времени браузера. Невалидное/пустое — ''.
  function fmtPublishAt(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  // v9: строка даты в мета-информации поста: либо конкретная дата+время
  // публикации, либо «Не запланирована дата» (вместо «неделя N, день»).
  function postDateLine(p) {
    var dt = fmtPublishAt(p.publish_at);
    return dt ? '📅 ' + dt : 'Не запланирована дата';
  }

  // v5: строка расписания под бейджем ЗАПЛАНИРОВАН. v9: дата теперь живёт
  // в мета-строке поста (postDateLine), поэтому здесь — только сети,
  // без дубля даты. Читается защитно: нет publish_at — строка не показывается.
  function plannedLine(p) {
    if (p.status !== 'ЗАПЛАНИРОВАН' || !fmtPublishAt(p.publish_at)) return '';
    var nets = (p.publish_to && p.publish_to.length ? p.publish_to : ['vk']).map(function (n) {
      return n === 'instagram' ? 'Instagram' : 'ВК';
    }).join(', ');
    return '<div class="post-planned">Сети: ' + esc(nets) + '</div>';
  }

  function netNames(networks) {
    return (networks || []).map(function (n) {
      return n === 'instagram' ? 'Instagram' : 'ВК';
    }).join(', ');
  }

  function groupOf(status) {
    if (status === 'НА УТВЕРЖДЕНИИ У ЮРИЯ') return 'pending';
    if (status === 'УТВЕРЖДЁН' || status === 'ОПУБЛИКОВАН') return 'approved';
    return 'draft';
  }

  function fmtTime(ts) {
    if (!ts) return '';
    var d = new Date(ts * 1000);
    var now = new Date();
    var diffMin = Math.floor((now - d) / 60000);
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (diffMin < 1) return 'только что';
    if (diffMin < 60) return diffMin + ' мин назад';
    var sameDay = d.toDateString() === now.toDateString();
    if (sameDay) return 'сегодня, ' + hm;
    var y = new Date(now);
    y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return 'вчера, ' + hm;
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + ', ' + hm;
  }

  function initials(name) {
    var parts = String(name || '?').trim().split(/\s+/);
    var out = parts.slice(0, 2).map(function (p) { return p.charAt(0); }).join('');
    return out || '?';
  }

  function initDataHeaders() {
    return { 'X-Max-Init-Data': (mx && mx.initData) || '' };
  }

  // v15: Юрий — единственный, кто отклоняет темы банка (п.5).
  // Только для показа кнопки в клиенте; сервер проверяет сам (403).
  var YURI_ID = 368512287;
  function isYuri() {
    try {
      return !!(mx && mx.initDataUnsafe && mx.initDataUnsafe.user
        && Number(mx.initDataUnsafe.user.id) === YURI_ID);
    } catch (e) { return false; }
  }

  // v17: директор (п.6) — отклоняет отзывы вместе с Юрием.
  // Только для показа кнопки в клиенте; сервер проверяет сам (403).
  var DIRECTOR_ID = 212485035;
  function isDirector() {
    try {
      return !!(mx && mx.initDataUnsafe && mx.initDataUnsafe.user
        && Number(mx.initDataUnsafe.user.id) === DIRECTOR_ID);
    } catch (e) { return false; }
  }

  // Цикл 2, F-08 (решение Юрия 2026-12-06): посты утверждает и выкладывает
  // не только Юрий, но и директор. Только для показа кнопок в клиенте;
  // сервер проверяет сам (403).
  function canApprovePosts() {
    return isYuri() || isDirector();
  }

  function initMax() {
    if (DEMO) {
      demoNote.hidden = false;
      return;
    }
    try {
      // В MAX есть ready() и close(), но НЕТ expand(), themeParams,
      // MainButton, showConfirm/showAlert — их не вызываем.
      mx.ready();
      mx.BackButton.onClick(goBack);
    } catch (e) { /* старый клиент — просто работаем без этих вызовов */ }
  }

  function renderCounter() {
    // UX-overhaul: счётчик постов — только на вкладке Посты; на Диалогах,
    // Радаре, Банке тем и Отзывах это шум.
    counterEl.hidden = (tab !== 'posts');
    if (tab !== 'posts') return;
    var pending = posts.filter(function (p) { return groupOf(p.status) === 'pending'; }).length;
    var draft = posts.filter(function (p) { return groupOf(p.status) === 'draft'; }).length;
    var approved = posts.filter(function (p) { return groupOf(p.status) === 'approved'; }).length;
    counterEl.textContent = 'На утверждении: ' + pending + ' • Черновики: ' + draft + ' • Утверждено: ' + approved;
  }

  function renderList() {
    var shown = posts.filter(function (p) {
      return filter === 'all' || groupOf(p.status) === filter;
    });
    // v7: заглушка «⏳ Генерируется…» — всегда вверху списка, пока идёт
    // генерация нового черновика (даже если постов в фильтре нет).
    var stub = stubHtml();
    if (!shown.length && !stub) {
      listView.innerHTML = '<p class="empty">В этой группе постов пока нет.</p>';
      return;
    }
    listView.innerHTML = stub + shown.map(function (p) {
      var thumb = p.image
        ? '<img class="post-thumb" src="' + esc(p.image) + '?v=' + encodeURIComponent(postsGeneratedAt || '') + '" alt="" loading="lazy">'
        : '<div class="post-thumb placeholder">22°</div>';
      return '<article class="post-card" data-no="' + esc(p.no) + '">' + thumb +
        '<div class="post-info">' +
        '<div class="post-title">№ ' + esc(p.no) + ' — ' + esc(p.title) + '</div>' +
        '<div class="post-meta">' + postDateLine(p) + ' • ' + esc(p.rubric) + '</div>' +
        (p.hook ? '<div class="post-hook">«' + esc(p.hook) + '»</div>' : '') +
        badge(p.status) + extraBadges(p) + plannedLine(p) +
        '</div></article>';
    }).join('');
    Array.prototype.forEach.call(listView.querySelectorAll('.post-card'), function (card) {
      // v7: заглушка без data-no не открывается; задержанную заглушку
      // клик убирает.
      if (card.getAttribute('data-dismiss-stub')) {
        card.addEventListener('click', function () { pendingDraft = null; renderList(); });
        return;
      }
      if (!card.getAttribute('data-no')) return;
      card.addEventListener('click', function () { openPost(card.getAttribute('data-no')); });
    });
  }

  // --- v12: Календарь публикаций (п.1 плана max-bot-features-7).
  // Чистая клиентская логика, без новых эндпоинтов и ключей KV.
  // Слот плана без файла и без текста (file == null && text == null) —
  // это слот без текста, а не реально запланированная публикация:
  // серверный статус у таких слотов — «ЗАПЛАНИРОВАН» (коллизия,
  // build-tg-posts-json.py не меняем), поэтому помечаем их в клиенте.

  function hasNoText(p) { return p.file == null && p.text == null; }

  // Группировка по неделям плана: { weeks: {1..4: {Пн: post|null, ...}},
  // unassigned: [посты вне плана — конструктор (week 0) и прочие] }.
  // При дубле на один день недели выигрывает последний пост.
  function groupPostsByWeek(posts) {
    var weeks = {};
    for (var w = 1; w <= 4; w++) {
      weeks[w] = {};
      WEEK_DAYS.forEach(function (d) { weeks[w][d] = null; });
    }
    var unassigned = [];
    posts.forEach(function (p) {
      if (p.week >= 1 && p.week <= 4 && WEEK_DAYS.indexOf(p.day) !== -1) {
        weeks[p.week][p.day] = p;
      } else {
        unassigned.push(p);
      }
    });
    return { weeks: weeks, unassigned: unassigned };
  }

  // Дата «ГГГГ-ММ-ДД» в Asia/Irkutsk из Date (en-CA даёт YYYY-MM-DD).
  function irkutskDateKey(d) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Irkutsk', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(d);
  }

  // День недели в Asia/Irkutsk: 0 = Пн … 6 = Вс.
  function irkutskWeekday(d) {
    var wd = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Irkutsk', weekday: 'short'
    }).format(d);
    return { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }[wd];
  }

  // Понедельник недели даты d (Asia/Irkutsk), как Date на UTC-полночь.
  function mondayOfWeek(d) {
    var parts = irkutskDateKey(d).split('-');
    var utc = Date.UTC(+parts[0], +parts[1] - 1, +parts[2]);
    return new Date(utc - irkutskWeekday(d) * 86400000);
  }

  function addDays(date, n) { return new Date(date.getTime() + n * 86400000); }

  // Группировка по датам текущей календарной недели (Asia/Irkutsk):
  // { days: [{key, date, posts[]} x7], undated: [без publish_at],
  //   otherWeek: [publish_at вне текущей недели], weekStart }.
  function groupPostsByDate(posts, weekStart) {
    var start = weekStart || mondayOfWeek(new Date());
    var days = [];
    for (var i = 0; i < 7; i++) {
      var d = addDays(start, i);
      days.push({ key: irkutskDateKey(d), date: d, posts: [] });
    }
    var undated = [];
    var otherWeek = [];
    posts.forEach(function (p) {
      var dt = p.publish_at ? new Date(p.publish_at) : null;
      if (!dt || isNaN(dt.getTime())) { undated.push(p); return; }
      var key = irkutskDateKey(dt);
      var found = null;
      days.forEach(function (day) { if (day.key === key) found = day; });
      if (found) found.posts.push(p); else otherWeek.push(p);
    });
    return { days: days, undated: undated, otherWeek: otherWeek, weekStart: start };
  }

  // «Неделя 8–14 декабря» (месяц — словами, по-русски).
  function fmtWeekRange(start) {
    var fmt = new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric', month: 'long', timeZone: 'UTC'
    });
    return 'Неделя ' + fmt.format(start) + ' — ' + fmt.format(addDays(start, 6));
  }

  // «Пн, 8 дек» для ячейки дня в режиме «По датам».
  function fmtDayLabel(date) {
    return new Intl.DateTimeFormat('ru-RU', {
      weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'
    }).format(date);
  }

  // Компактная строка поста в календаре: №, тема, бейдж статуса,
  // пометка «нет текста» у слота без файла и текста.
  function calPostHtml(p) {
    return '<div class="cal-post" data-no="' + esc(p.no) + '">' +
      '<div class="cal-post-no">№ ' + esc(p.no) + '</div>' +
      '<div class="cal-post-topic">' + esc(p.title || p.topic || '') + '</div>' +
      (hasNoText(p) ? '<span class="cal-no-text">нет текста</span>' : '') +
      badge(p.status) + extraBadges(p) +
      '</div>';
  }

  // Строка «вне сетки» (разделы «Без дня» / «Без даты» / «Вне этой недели»).
  function calRowHtml(p) {
    return '<div class="cal-row" data-no="' + esc(p.no) + '">' +
      '<span class="cal-row-no">№ ' + esc(p.no) + '</span> ' +
      '<span class="cal-row-topic">' + esc(p.title || p.topic || '') + '</span> ' +
      (hasNoText(p) ? '<span class="cal-no-text">нет текста</span>' : '') +
      badge(p.status) + extraBadges(p) +
      '</div>';
  }

  // UX-overhaul: режим календаря — сегмент-контрол [Недели плана|По датам]
  // вместо двух чипов (было calModeChips).
  function calModeSegment() {
    return '<div class="segmented" role="tablist" aria-label="Режим календаря">' +
      '<button data-cal-mode="plan" class="segmented-btn' + (calMode === 'plan' ? ' active' : '') + '">Недели плана</button>' +
      '<button data-cal-mode="dates" class="segmented-btn' + (calMode === 'dates' ? ' active' : '') + '">По датам</button>' +
      '</div>';
  }

  // Понедельник показываемой недели в режиме «По датам» (null — текущая
  // неделя); сдвигается навигацией ‹ › через mondayOfWeek/addDays.
  var dateWeekStart = null;

  function renderPlanCalendar() {
    var grouped = groupPostsByWeek(posts);
    var week = grouped.weeks[calWeek] || grouped.weeks[1];
    var weekOptions = '';
    for (var w = 1; w <= 4; w++) {
      weekOptions += '<option value="' + w + '"' +
        (calWeek === w ? ' selected' : '') + '>Неделя ' + w + '</option>';
    }
    var cells = WEEK_DAYS.map(function (day) {
      var p = week[day];
      return '<div class="cal-day"><div class="cal-day-name">' + day + '</div>' +
        (p ? calPostHtml(p) : '<div class="cal-empty">Дыра — нет поста</div>') +
        '</div>';
    }).join('');
    var unassigned = '';
    if (grouped.unassigned.length) {
      unassigned = '<div class="cal-section-title">Без дня</div>' +
        grouped.unassigned.map(calRowHtml).join('');
    }
    calendarView.innerHTML = '<div class="cal-controls">' + calModeSegment() +
      '<select id="calWeekSelect" class="select" aria-label="Неделя плана">' +
      weekOptions + '</select></div>' +
      '<div class="cal-title">Неделя ' + calWeek + ' плана</div>' +
      '<div class="cal-grid">' + cells + '</div>' + unassigned;
  }

  function renderDateCalendar() {
    var weekStart = dateWeekStart || mondayOfWeek(new Date());
    var grouped = groupPostsByDate(posts, weekStart);
    var cells = grouped.days.map(function (day) {
      var inner = day.posts.length
        ? day.posts.map(calPostHtml).join('')
        : '<div class="cal-empty">Нет публикаций</div>';
      return '<div class="cal-day"><div class="cal-day-name">' +
        esc(fmtDayLabel(day.date)) + '</div>' + inner + '</div>';
    }).join('');
    var undated = '';
    if (grouped.undated.length) {
      undated = '<div class="cal-section-title">Без даты</div>' +
        grouped.undated.map(calRowHtml).join('');
    }
    var other = '';
    if (grouped.otherWeek.length) {
      other = '<div class="cal-section-title">Вне этой недели</div>' +
        grouped.otherWeek.map(calRowHtml).join('');
    }
    calendarView.innerHTML = '<div class="cal-controls">' + calModeSegment() + '</div>' +
      '<div class="week-nav">' +
      '<button class="icon-btn" type="button" data-date-week="prev" aria-label="Предыдущая неделя">' + icon('chevron-left') + '</button>' +
      '<div class="cal-title">' + esc(fmtWeekRange(grouped.weekStart)) + '</div>' +
      '<button class="icon-btn" type="button" data-date-week="next" aria-label="Следующая неделя">' + icon('chevron-right') + '</button>' +
      '</div>' +
      '<div class="cal-grid">' + cells + '</div>' + undated + other;
  }

  function renderCalendar() {
    listView.hidden = true;
    filtersEl.hidden = true;
    calendarView.hidden = false;
    if (calMode === 'plan') renderPlanCalendar(); else renderDateCalendar();
  }

  // Диспетчер вида вкладки Посты: список (с фильтрами по статусам)
  // или календарь (фильтры не применяются — в календаре видны все посты).
  function renderPostsView() {
    if (viewMode === 'calendar') { renderCalendar(); return; }
    calendarView.hidden = true;
    listView.hidden = false;
    filtersEl.hidden = false;
    renderList();
  }

  function showList() {
    current = null;
    detailView.hidden = true;
    createView.hidden = true;
    calendarView.hidden = true;
    topicsView.hidden = true;
    if (viewSwitchEl) viewSwitchEl.hidden = false;
    // v9: возврат из детального вида — шапка списка снова видна.
    if (appHeader) appHeader.hidden = false;
    tabsEl.hidden = false;
    if (createBar) createBar.hidden = false;
    closeSheet('postSheet');
    imageBox.hidden = true;
    imageCommentInput.value = '';
    regenTextBox.hidden = true;
    regenTextCommentInput.value = '';
    scheduleBox.hidden = true;
    if (mx && mx.BackButton) mx.BackButton.hide();
    renderPostsView();
    // Возврат из карточки/панели создания — туда, где были в списке
    // (одноразово; переключение вкладок ведёт наверх — см. showTab).
    if (viewMode === 'list' && postsScrollY > 0) {
      window.scrollTo(0, postsScrollY);
      postsScrollY = 0;
    }
  }

  function openPost(no) {
    var p = null;
    for (var i = 0; i < posts.length; i++) {
      if (posts[i].no === no) { p = posts[i]; break; }
    }
    if (!p) return;
    current = p;
    listView.hidden = true;
    calendarView.hidden = true;
    if (viewSwitchEl) viewSwitchEl.hidden = true;
    detailView.hidden = false;
    // v9: в детальном виде — только пост и кнопка «Назад»: шапка списка
    // (заголовок со счётчиком, вкладки, «＋ Создать пост», фильтры) скрывается.
    if (appHeader) appHeader.hidden = true;
    tabsEl.hidden = true;
    if (createBar) createBar.hidden = true;
    filtersEl.hidden = true;
    closeSheet('postSheet');
    imageBox.hidden = true;
    imageCommentInput.value = '';
    regenTextBox.hidden = true;
    regenTextCommentInput.value = '';

    var img = p.image
      ? '<img class="post-image" src="' + esc(p.image) + '?v=' + encodeURIComponent(postsGeneratedAt || '') + '" alt="Картинка к посту">'
      : '';
    var text = p.text
      ? '<div class="post-text">' + esc(stripMarkdownForVK(p.text)) + '</div>'
      : '<div class="post-text no-text">Текст ещё не написан. Тема: ' + esc(p.topic) +
        '. Угол: ' + esc(p.angle) + '. Утвердить можно, когда появится текст.</div>';
    detailCard.innerHTML =
      '<div class="post-meta">№ ' + esc(p.no) + ' • ' + postDateLine(p) +
      ' • ' + esc(p.rubric) + '</div>' +
      '<h2>' + esc(p.title) + '</h2>' + badge(p.status) + extraBadges(p) + img + text;

    var hasText = !!p.text;
    // F-08: «Утвердить» — только Юрий и директор.
    approveBtn.hidden = !canApprovePosts();
    approveBtn.disabled = !hasText;
    // Перегенерация текста — только для черновиков (ЧЕРНОВИК / НА ПРОВЕРКЕ):
    // утверждённый/запланированный/опубликованный пост молча не менять.
    regenTextBtn.disabled = !hasText ||
      (p.status !== 'ЧЕРНОВИК' && p.status !== 'НА ПРОВЕРКЕ');
    fillScheduleBox(p);
    if (mx && mx.BackButton) mx.BackButton.show();
    // Запомнить скролл списка — вернуться сюда при выходе из карточки.
    if (viewMode === 'list') postsScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    window.scrollTo(0, 0);
  }

  // v5: блок расписания в карточке поста. Показывается только для
  // УТВЕРЖДЁН / ЗАПЛАНИРОВАН. По умолчанию — завтра 09:00 (Иркутск);
  // если расписание уже есть — подставляем его дату/время и сети.
  function defaultSchedule() {
    var d = new Date();
    d.setDate(d.getDate() + 1);
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return {
      date: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()),
      time: '09:00'
    };
  }

  function fillScheduleBox(p) {
    var show = (p.status === 'УТВЕРЖДЁН' || p.status === 'ЗАПЛАНИРОВАН');
    scheduleBox.hidden = !show;
    if (!show) {
      // Кнопка лежит внутри скрытого блока, но её hidden тоже должен
      // быть честным (раньше при !show её вообще не трогали).
      publishNowBtn.hidden = true;
      return;
    }
    var def = defaultSchedule();
    var dateVal = def.date;
    var timeVal = def.time;
    if (p.publish_at) {
      var d = new Date(p.publish_at);
      if (!isNaN(d.getTime())) {
        var pad = function (n) { return (n < 10 ? '0' : '') + n; };
        dateVal = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
        timeVal = pad(d.getHours()) + ':' + pad(d.getMinutes());
      }
    }
    schedDate.value = dateVal;
    schedTime.value = timeVal;
    var nets = (p.publish_to && p.publish_to.length) ? p.publish_to : ['vk'];
    schedVk.checked = nets.indexOf('vk') !== -1;
    schedIg.checked = nets.indexOf('instagram') !== -1;
    scheduleBtn.hidden = (p.status !== 'УТВЕРЖДЁН');
    // v9: у запланированного поста — «Изменить расписание» (тот же
    // /api/schedule; поллер перезаписывает дату/время — дублей нет).
    rescheduleBtn.hidden = (p.status !== 'ЗАПЛАНИРОВАН');
    unscheduleBtn.hidden = (p.status !== 'ЗАПЛАНИРОВАН');
    // F-08: «Выложить сейчас» — только Юрий и директор.
    publishNowBtn.hidden = !(p.status === 'УТВЕРЖДЁН' || p.status === 'ЗАПЛАНИРОВАН') || !canApprovePosts();
  }

  function selectedNetworks(vkBox, igBox) {
    var nets = [];
    if (vkBox.checked) nets.push('vk');
    if (igBox.checked) nets.push('instagram');
    return nets;
  }

  // v5: общий POST на Worker с initData в теле (как /api/decisions).
  // Возвращает {status, data}; при data.ok === false бросает Error.
  // R-01: к ошибке прикладываются HTTP-статус и тело ответа сервера —
  // обработчики банка/отзывов отличают 409 (конфликт версий) от
  // прочих ошибок, не меняя их поведение.
  function postToWorker(path, payload) {
    payload.initData = (mx && mx.initData) || '';
    return fetch(BACKEND_URL + path, {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        if (!res.data.ok) {
          var err = new Error(res.data.error || ('HTTP ' + res.status));
          err.status = res.status;
          err.serverData = res.data;
          throw err;
        }
        return res.data;
      });
  }

  // R-01 (цикл 2): версионирование банка тем и отзывов.
  // Добавляет version документа в тело POST, если версия известна
  // и валидна (>= 1). Без version сервер пишет по legacy-пути
  // (без проверки) — так POST работает и до первого GET.
  function withDocVersion(payload, version) {
    if (Number.isInteger(version) && version >= 1) payload.version = version;
    return payload;
  }

  // R-01: обработка 409 от сервера (документ изменился с момента
  // последнего GET). Возвращает true, если ошибка — конфликт версий:
  // показывает пользователю конфликт и предлагает обновить данные
  // (свежий GET через refreshFn). Введённые данные НЕ трогаются —
  // текст остаётся в поле, повторить можно после обновления.
  // Остальные ошибки — false, их поведение не меняется.
  function handleDocConflict(err, refreshFn, label) {
    if (!err || err.status !== 409) return false;
    if (window.confirm('Данные изменились: ' + label +
        ' уже обновлены. Обновить данные? Введённый текст останется на месте.')) {
      refreshFn();
    }
    return true;
  }

  // R-01: тихий перечит GET для обновления хранимой версии (и списка)
  // после успешного POST или после 409. DOM не трогает, кроме
  // перерисовки уже открытой вкладки.
  function refreshTopicsVersion() {
    if (DEMO) return;
    topicsGet('/api/topics-bank')
      .then(function (data) {
        topics = data.topics || [];
        if (topicsLoaded) renderTopicsBank();
      })
      .catch(function () { /* версия останется прежней — повтор покажет тот же конфликт */ });
  }

  function refreshReviewsVersion() {
    if (DEMO) return;
    reviewsGet('/api/reviews')
      .then(function (data) {
        reviews = data.reviews || [];
        if (reviewsLoaded) {
          // R-01: перерисовка пересоздаёт форму добавления — черновик
          // отзыва (и открытость формы) сохранить через перерисовку.
          var formEl = document.getElementById('reviewAddForm');
          var draft = null;
          if (formEl) {
            var aEl = document.getElementById('reviewAuthor');
            var tEl = document.getElementById('reviewText');
            var sEl = document.getElementById('reviewSource');
            var cEl = document.getElementById('reviewConsent');
            draft = {
              open: !formEl.hidden,
              author: aEl ? aEl.value : '',
              text: tEl ? tEl.value : '',
              source: sEl ? sEl.value : '',
              consent: !!(cEl && cEl.checked)
            };
          }
          renderReviews();
          if (draft) {
            var form2 = document.getElementById('reviewAddForm');
            if (form2) form2.hidden = !draft.open;
            var a2 = document.getElementById('reviewAuthor');
            var t2 = document.getElementById('reviewText');
            var s2 = document.getElementById('reviewSource');
            var c2 = document.getElementById('reviewConsent');
            if (a2) a2.value = draft.author;
            if (t2) t2.value = draft.text;
            if (s2 && draft.source) s2.value = draft.source;
            if (c2) c2.checked = draft.consent;
          }
        }
      })
      .catch(function () { /* версия останется прежней — повтор покажет тот же конфликт */ });
  }

  // v5: планирование публикации. v9: тот же вызов работает и как
  // «Изменить расписание» для уже запланированного поста (кнопка
  // rescheduleBtn): Worker + поллер перезаписывают дату/время и сети,
  // дублей расписания не создаётся.
  function onSchedule() {
    if (!current || busy) return;
    var wasPlanned = current.status === 'ЗАПЛАНИРОВАН';
    var dateVal = schedDate.value;
    var timeVal = schedTime.value || '09:00';
    if (!dateVal) {
      window.alert('Выберите дату публикации.');
      return;
    }
    var networks = selectedNetworks(schedVk, schedIg);
    if (!networks.length) {
      window.alert('Выберите хотя бы одну соцсеть.');
      return;
    }
    // ISO с явным смещением +08:00 (Иркутск), как в контракте (§2.2 плана).
    var publishAt = dateVal + 'T' + timeVal + ':00+08:00';
    if (isNaN(Date.parse(publishAt)) || Date.parse(publishAt) <= Date.now()) {
      window.alert('Дата и время должны быть в будущем.');
      return;
    }
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\n' +
        JSON.stringify({ post: current.no, file: current.file || '', publish_at: publishAt, networks: networks }, null, 2));
      return;
    }
    busy = true;
    scheduleBtn.disabled = true;
    hapticImpact();
    postToWorker('/api/schedule', {
      post: current.no, file: current.file || '',
      publish_at: publishAt, networks: networks
    })
      .then(function (data) {
        current.status = data.status || 'ЗАПЛАНИРОВАН';
        current.publish_at = publishAt;
        current.publish_to = networks;
        renderCounter();
        openPost(current.no);
        var when = schedDate.value.split('-').reverse().join('.') + ' ' + timeVal +
          ' • ' + netNames(networks);
        showToast(wasPlanned
          ? 'Расписание поста № ' + current.no + ' изменено: ' + when
          : 'Пост № ' + current.no + ' запланирован: ' + when);
      })
      .catch(function (err) {
        window.alert('Не запланировано: ' + (err && err.message ? err.message : err));
      })
      .then(function () { busy = false; scheduleBtn.disabled = false; });
  }

  function onUnschedule() {
    if (!current || busy) return;
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\n' +
        JSON.stringify({ post: current.no, file: current.file || '' }, null, 2));
      return;
    }
    busy = true;
    unscheduleBtn.disabled = true;
    postToWorker('/api/unschedule', { post: current.no, file: current.file || '' })
      .then(function (data) {
        current.status = data.status || 'УТВЕРЖДЁН';
        current.publish_at = null;
        current.publish_to = ['vk'];
        renderCounter();
        openPost(current.no);
        showToast('Расписание поста № ' + current.no + ' снято');
      })
      .catch(function (err) {
        window.alert('Не снято: ' + (err && err.message ? err.message : err));
      })
      .then(function () { busy = false; unscheduleBtn.disabled = false; });
  }

  function onPublishNow() {
    if (!current || busy) return;
    if (!window.confirm('Выложить пост № ' + current.no + ' «' + current.title + '» в ВК прямо сейчас?')) return;
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\n' +
        JSON.stringify({ post: current.no, file: current.file || '' }, null, 2));
      return;
    }
    busy = true;
    publishNowBtn.disabled = true;
    hapticImpact();
    postToWorker('/api/publish-now', { post: current.no, file: current.file || '' })
      .then(function () {
        current.status = 'УТВЕРЖДЁН';
        current.publish_at = null;
        renderCounter();
        openPost(current.no);
        showToast('Пост № ' + current.no + ' отправлен на публикацию');
      })
      .catch(function (err) {
        window.alert('Не отправлено: ' + (err && err.message ? err.message : err));
      })
      .then(function () { busy = false; publishNowBtn.disabled = false; });
  }

  // Решения — fetch POST на Worker (в MAX нет sendData и события web_app_data
  // у бота). После успеха статус обновляется прямо в приложении + тост.
  // При ошибке — текст ошибки, приложение не закрывается.
  function sendDecision(action, comment) {
    if (!current || busy) return;
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\n' +
        JSON.stringify({ action: action, post: current.no, file: current.file || '', comment: comment || '' }, null, 2));
      return;
    }
    busy = true;
    approveBtn.disabled = true;
    var payload = {
      initData: (mx && mx.initData) || '',
      action: action,
      post: current.no,
      file: current.file || '',
      comment: comment || ''
    };
    fetch(BACKEND_URL + '/api/decisions', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        busy = false;
        approveBtn.disabled = false;
        if (!res.data.ok) throw new Error(res.data.error || ('HTTP ' + res.status));
        // Worker возвращает новый статус поста — обновляем локально.
        if (res.data.status) current.status = res.data.status;
        renderCounter();
        openPost(current.no); // перерисовать карточку с новым статусом
        showToast('Пост № ' + current.no + ' утверждён');
      })
      .catch(function (err) {
        busy = false;
        approveBtn.disabled = false;
        window.alert('Не отправлено: ' + (err && err.message ? err.message : err));
      });
  }

  function onApprove() {
    if (!current) return;
    if (window.confirm('Утвердить пост № ' + current.no + ' «' + current.title + '»?')) {
      hapticImpact();
      sendDecision('approve', '');
    }
  }

  // Замена картинки: комментарий уходит на /api/regenerate-image, Worker
  // ставит посту статус «КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ».
  function onImage() {
    imageBox.hidden = false;
    imageCommentInput.focus();
  }

  function onSendImage() {
    var comment = imageCommentInput.value.trim();
    if (!comment) {
      window.alert('Напишите, что поменять в картинке');
      imageCommentInput.focus();
      return;
    }
    if (!current || busy) return;
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\n' +
        JSON.stringify({ post: current.no, file: current.file || '', comment: comment }, null, 2));
      return;
    }
    busy = true;
    imageBtn.disabled = true;
    sendImageBtn.disabled = true;
    fetch(BACKEND_URL + '/api/regenerate-image', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        initData: (mx && mx.initData) || '',
        post: current.no,
        file: current.file || '',
        comment: comment
      })
    })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        busy = false;
        imageBtn.disabled = false;
        sendImageBtn.disabled = false;
        if (!res.data.ok) throw new Error(res.data.error || ('HTTP ' + res.status));
        current.status = res.data.status || 'КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ';
        imageBox.hidden = true;
        imageCommentInput.value = '';
        renderCounter();
        openPost(current.no); // перерисовать карточку с новым статусом
        // v7: серверный бейдж «КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ» уже виден;
        // опрос снимет его сам, когда статус вернётся (картинка готова).
        imageRegen = { postNo: current.no, startedAt: Date.now() };
        startPendingPoll();
        showToast('Картинка перегенерируется — обновлю, как будет готова');
      })
      .catch(function (err) {
        busy = false;
        imageBtn.disabled = false;
        sendImageBtn.disabled = false;
        window.alert('Не отправлено: ' + (err && err.message ? err.message : err));
      });
  }

  // v6: перегенерация ТЕКСТА черновика через ChatGPT (конструктор).
  // Комментарий уходит на /api/constructor-regen-text, обработчик очереди
  // переписывает только тело поста; статус не меняется. Кнопка видна только
  // для черновиков (см. openPost) — утверждённый текст молча не меняем.
  function onRegenText() {
    imageBox.hidden = true;
    regenTextBox.hidden = false;
    regenTextCommentInput.focus();
  }

  function onSendRegenText() {
    var comment = regenTextCommentInput.value.trim();
    if (!comment) {
      window.alert('Напишите, что исправить в тексте');
      regenTextCommentInput.focus();
      return;
    }
    if (!current || busy) return;
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\n' +
        JSON.stringify({ post: current.no, file: current.file || '', comment: comment }, null, 2));
      return;
    }
    busy = true;
    regenTextBtn.disabled = true;
    sendRegenTextBtn.disabled = true;
    fetch(BACKEND_URL + '/api/constructor-regen-text', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        initData: (mx && mx.initData) || '',
        post: current.no,
        file: current.file || '',
        comment: comment
      })
    })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        busy = false;
        regenTextBtn.disabled = false;
        sendRegenTextBtn.disabled = false;
        if (!res.data.ok) throw new Error(res.data.error || ('HTTP ' + res.status));
        regenTextBox.hidden = true;
        regenTextCommentInput.value = '';
        // v7: статус текста сервер не меняет — показываем оптимистичный
        // бейдж «↻ ТЕКСТ НА ПЕРЕГЕНЕРАЦИИ»; опрос снимет его, когда текст
        // поста изменится в /api/posts.
        textRegen = { postNo: current.no, prevText: current.text || '', startedAt: Date.now() };
        startPendingPoll();
        openPost(current.no); // перерисовать карточку с бейджем
        showToast('Текст перегенерируется — обновлю, как будет готов');
      })
      .catch(function (err) {
        busy = false;
        regenTextBtn.disabled = false;
        sendRegenTextBtn.disabled = false;
        window.alert('Не отправлено: ' + (err && err.message ? err.message : err));
      });
  }

  /* --- Сообщения группы ВК --- */

  // v9: хаб каналов сообщений. Подключена только Группа ВКонтакте
  // (диалоги из /api/messages). MAX, Instagram и WhatsApp — каналы
  // входящих сообщений клиентов пока НЕ подключены: карточки показывают
  // честный статус и что нужно для подключения, фальшивых диалогов нет.
  var CHANNELS = [
    { id: 'max', name: 'MAX', connected: false,
      need: 'Настроить входящий канал: подключить бота к входящим сообщениям клиентов.' },
    { id: 'instagram', name: 'Instagram', connected: false,
      need: 'Связать бизнес-аккаунт Instagram через Meta Accounts Center.' },
    { id: 'whatsapp', name: 'WhatsApp', connected: false,
      need: 'Подключить номер / WhatsApp Business.' },
    { id: 'vk', name: 'Группа ВКонтакте', connected: true, need: '' }
  ];

  // Иконки каналов — inline SVG (не эмодзи). Квадрат 48×48, фирменный цвет.
  function channelIcon(id) {
    if (id === 'max') {
      return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="#6C4CF1"/><text x="24" y="29" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" font-family="inherit">MAX</text></svg>';
    }
    if (id === 'instagram') {
      return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="#E1306C"/><g transform="translate(12,12)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></g></svg>';
    }
    if (id === 'whatsapp') {
      return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="#25D366"/><g transform="translate(12,12)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></g></svg>';
    }
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="#0077FF"/><text x="24" y="29" text-anchor="middle" font-size="14" font-weight="700" fill="#fff" font-family="inherit">VK</text></svg>';
  }

  function renderMsgHub() {
    if (DEMO) {
      msgHubView.innerHTML = '<p class="empty">Откройте приложение в MAX — каналы сообщений видны только там.</p>';
      return;
    }
    var html = '<p class="msg-counter">Каналы сообщений клиентов</p><div class="channel-grid">' +
      CHANNELS.map(function (ch) {
        var statusLine, desc;
        if (ch.id === 'vk') {
          if (msgLoadError) {
            statusLine = '<div class="ch-status off">Не удалось загрузить</div>';
            desc = '<div class="ch-desc">Попробуйте открыть вкладку ещё раз.</div>';
          } else if (!messagesLoaded) {
            statusLine = '<div class="ch-status ok">Подключено</div>';
            desc = '<div class="ch-desc">Загрузка диалогов…</div>';
          } else {
            statusLine = '<div class="ch-status ok">Подключено' +
              (unreadTotal > 0 ? ' • непрочитанных: ' + unreadTotal : '') + '</div>';
            desc = '<div class="ch-desc">Диалогов: ' + conversations.length + '</div>';
          }
        } else {
          statusLine = '<div class="ch-status off">Не подключено</div>';
          desc = '<div class="ch-desc">' + esc(ch.need) + '</div>';
        }
        return '<article class="channel-card" data-channel="' + ch.id + '">' +
          '<span class="ch-icon">' + channelIcon(ch.id) + '</span>' +
          '<div class="ch-name">' + esc(ch.name) + '</div>' +
          statusLine + desc + '</article>';
      }).join('') + '</div>';
    msgHubView.innerHTML = html;
    Array.prototype.forEach.call(msgHubView.querySelectorAll('.channel-card'), function (card) {
      card.addEventListener('click', function () {
        var id = card.getAttribute('data-channel');
        if (id === 'vk') showMsgList();
        else showMsgChannel(id);
      });
    });
  }

  function showMsgHub() {
    msgView = 'hub';
    currentConv = null;
    msgListView.hidden = true;
    msgDetailView.hidden = true;
    msgChannelView.hidden = true;
    msgHubView.hidden = false;
    msgHubBackBtn.hidden = true;
    // UX-overhaul: возврат из детального вида — шапка и таб-бар снова видны.
    if (appHeader) appHeader.hidden = false;
    tabsEl.hidden = false;
    closeSheet('msgSheet');
    replyInput.value = '';
    draftBox.hidden = true;
    hideFactCheckWarning();
    draftCommentInput.value = '';
    if (mx && mx.BackButton) mx.BackButton.hide();
    renderMsgHub();
  }

  function showMsgChannel(id) {
    var ch = null;
    for (var i = 0; i < CHANNELS.length; i++) { if (CHANNELS[i].id === id) { ch = CHANNELS[i]; break; } }
    if (!ch || ch.connected) return;
    msgView = 'channel';
    msgHubView.hidden = true;
    msgListView.hidden = true;
    msgDetailView.hidden = true;
    msgHubBackBtn.hidden = true;
    msgChannelView.hidden = false;
    // UX-overhaul: детальный вид канала — на весь экран, как пост и диалог.
    if (appHeader) appHeader.hidden = true;
    tabsEl.hidden = true;
    msgChannelCard.innerHTML =
      '<span class="ch-icon">' + channelIcon(ch.id) + '</span>' +
      '<h2>' + esc(ch.name) + '</h2>' +
      '<span class="badge st-pending">Не подключено</span>' +
      '<div class="channel-status-box"><h3>Что нужно для подключения</h3>' +
      '<div class="ch-desc">' + esc(ch.need) + '</div></div>' +
      '<p class="empty">Пока канал не подключён, сообщения клиентов сюда не приходят — диалогов здесь нет.</p>';
    if (mx && mx.BackButton) mx.BackButton.show();
    window.scrollTo(0, 0);
  }

  function renderMsgBadge() {
    msgBadge.hidden = !(unreadTotal > 0);
    msgBadge.textContent = unreadTotal > 99 ? '99+' : String(unreadTotal);
  }

  // Триаж входящих (п.3 плана max-bot-features-7, 2026-12-05).
  // Категория — с Worker (поле category диалога); confidence < 0.6 —
  // бейдж приглушённо («возможно, жалоба»). Диалоги без категории —
  // без бейджа. v3: «возможно, прочее» не несёт информации — такой
  // бейдж не показываем вообще.
  var TRIAGE_LABELS = { complaint: 'Жалоба', question: 'Вопрос',
    order: 'Заказ', other: 'Прочее' };

  function triageBadge(c) {
    if (!c || !c.category || !TRIAGE_LABELS[c.category]) return '';
    var low = typeof c.triage_confidence === 'number' && c.triage_confidence < 0.6;
    if (low && c.category === 'other') return '';
    var label = low
      ? 'возможно, ' + TRIAGE_LABELS[c.category].toLowerCase()
      : TRIAGE_LABELS[c.category];
    return '<span class="badge triage-' + c.category +
      (low ? ' triage-low' : '') + '">' + esc(label) + '</span>';
  }

  // Раздел диалога в списке (взаимоисключающее): в рабочие разделы
  // попадают только уверенные классификации (confidence >= 0.6);
  // всё неясное — в «Не распределены»: нет категории, 'other' при
  // любой уверенности, низкая уверенность («возможно, жалоба/вопрос»).
  // Бейдж triageBadge при этом не меняется — «возможно, …» остаётся
  // подсказкой на самой карточке.
  function triageSection(c) {
    if (!c || !c.category) return 'unassigned';
    if (c.category === 'other') return 'unassigned';
    var conf = typeof c.triage_confidence === 'number' ? c.triage_confidence : 0;
    if (conf < 0.6) return 'unassigned';
    return c.category; // 'complaint' | 'question' | 'order'
  }

  function renderMsgList() {
    if (DEMO) {
      msgListView.innerHTML = '<p class="empty">Откройте приложение в MAX — сообщения группы видны только там.</p>';
      return;
    }
    if (msgLoadError) {
      msgListView.innerHTML = loadErrorHtml(msgLoadStatus, 'сообщения');
      bindLoadRetry(msgListView, loadMessages);
      return;
    }
    if (!conversations.length) {
      msgListView.innerHTML = emptyStateHtml('Сообщений в группу пока нет',
        'Сообщения клиентов из группы ВКонтакте появятся здесь. Ответить можно прямо из диалога — сообщение уйдёт в ВК от имени группы.');
      return;
    }
    var chips = '<nav class="filters msg-filters">' +
      '<button data-triage-filter="all" class="chip' + (triageFilter === 'all' ? ' active' : '') + '">Все</button>' +
      '<button data-triage-filter="complaint" class="chip' + (triageFilter === 'complaint' ? ' active' : '') + '">Жалобы</button>' +
      '<button data-triage-filter="question" class="chip' + (triageFilter === 'question' ? ' active' : '') + '">Вопросы</button>' +
      '<button data-triage-filter="order" class="chip' + (triageFilter === 'order' ? ' active' : '') + '">Заказы</button>' +
      '<button data-triage-filter="unassigned" class="chip' + (triageFilter === 'unassigned' ? ' active' : '') + '">Не распределены</button>' +
      '</nav>';
    var shown = conversations.filter(function (c) {
      if (triageFilter === 'all') return true;
      return triageSection(c) === triageFilter;
    });
    var head = '<p class="msg-counter">' +
      (unreadTotal > 0 ? 'Непрочитанных: ' + unreadTotal + ' • ' : '') +
      'Диалогов: ' + conversations.length +
      (shown.length !== conversations.length ? ' • показано: ' + shown.length : '') + '</p>';
    if (!shown.length) {
      msgListView.innerHTML = chips + head +
        emptyStateHtml('По этому фильтру диалогов нет',
          'Попробуйте другой фильтр — диалоги никуда не делись, просто ни один не подходит под выбранную категорию.');
    } else {
      msgListView.innerHTML = chips + head + shown.map(function (c) {
        var unread = c.unread_count > 0
          ? '<span class="msg-unread">' + c.unread_count + '</span>' : '';
        var unanswered = c.unanswered
          ? '<span class="msg-unanswered">без ответа</span>' : '';
        return '<article class="post-card msg-card" data-peer="' + c.peer_id + '">' +
          '<div class="msg-avatar">' + esc(initials(c.name)) + '</div>' +
          '<div class="post-info">' +
          '<div class="post-title">' + esc(c.name) + ' ' + unread + ' ' + triageBadge(c) + '</div>' +
          '<div class="post-hook">' + esc(c.last_text || '—') + '</div>' +
          '<div class="post-meta">' + esc(fmtTime(c.last_date)) + ' ' + unanswered + '</div>' +
          '</div></article>';
      }).join('');
    }
    Array.prototype.forEach.call(msgListView.querySelectorAll('[data-triage-filter]'), function (btn) {
      btn.addEventListener('click', function () {
        triageFilter = btn.getAttribute('data-triage-filter');
        renderMsgList();
      });
    });
    Array.prototype.forEach.call(msgListView.querySelectorAll('.msg-card'), function (card) {
      card.addEventListener('click', function () {
        openConversation(parseInt(card.getAttribute('data-peer'), 10));
      });
    });
  }

  function showMsgList() {
    msgView = 'vk';
    currentConv = null;
    msgDetailView.hidden = true;
    msgChannelView.hidden = true;
    msgHubView.hidden = true;
    msgListView.hidden = false;
    msgHubBackBtn.hidden = false;
    // UX-overhaul: возврат из диалога — шапка и таб-бар снова видны.
    if (appHeader) appHeader.hidden = false;
    tabsEl.hidden = false;
    closeSheet('msgSheet');
    replyInput.value = '';
    draftBox.hidden = true;
    hideFactCheckWarning();
    draftCommentInput.value = '';
    if (mx && mx.BackButton) mx.BackButton.show();
    renderMsgList();
  }

  // Вложения сообщений ВК (п.2 плана max-bot-features-7, 2026-12-05).
  // Формат с Worker: attachments: [{type, url, width, height, title}].
  // photo — картинка в пузыре (тап = полный размер в новой вкладке),
  // doc/link — ссылка с названием, video и остальные типы — только подпись.
  var ATT_LABELS = { photo: '📷 Фото', doc: '📄 Файл', video: '🎬 Видео',
    audio: '🎵 Аудио', link: '🔗 Ссылка', sticker: '😀 Стикер' };

  function msgAttachmentsHtml(m) {
    var atts = (m && Array.isArray(m.attachments)) ? m.attachments : [];
    if (!atts.length) return '';
    var html = atts.map(function (a) {
      if (!a || typeof a.type !== 'string') return '';
      if (a.type === 'photo' && a.url) {
        return '<a href="' + esc(a.url) + '" target="_blank" rel="noopener">' +
          '<img class="msg-photo" loading="lazy" src="' + esc(a.url) + '" alt="Фото"></a>';
      }
      if (a.type === 'doc' || a.type === 'link') {
        var title = a.title || a.url || ATT_LABELS[a.type] || '[вложение]';
        if (a.url) {
          return '<a class="msg-att-link" href="' + esc(a.url) + '" target="_blank" rel="noopener">' + esc(title) + '</a>';
        }
        return '<div class="msg-att-fallback">' + esc(title) + '</div>';
      }
      var label = ATT_LABELS[a.type] || '[вложение]';
      return '<div class="msg-att-fallback">' + esc(a.title ? label + ': ' + a.title : label) + '</div>';
    }).join('');
    return html ? '<div class="msg-attachments">' + html + '</div>' : '';
  }

  // Битая картинка диалог не роняет: при ошибке загрузки img меняется
  // на подпись + ссылку текстом. Слушатель вешается на каждый img
  // (флаг dataset.errBound — чтобы повторный рендер не дублировал).
  function bindBrokenPhotos(container) {
    if (!container || !container.querySelectorAll) return;
    var imgs = container.querySelectorAll('img.msg-photo');
    for (var i = 0; i < imgs.length; i++) {
      (function (img) {
        if (img.dataset.errBound) return;
        img.dataset.errBound = '1';
        img.addEventListener('error', function () {
          var link = img.closest ? img.closest('a') : null;
          var url = (link && link.getAttribute('href')) || img.getAttribute('src') || '';
          var fb = document.createElement('div');
          fb.className = 'msg-att-fallback';
          if (url) {
            fb.textContent = '📷 Фото не загрузилось — ';
            var a = document.createElement('a');
            a.href = url; a.target = '_blank'; a.rel = 'noopener';
            a.textContent = 'открыть ссылку';
            fb.appendChild(a);
          } else {
            fb.textContent = '📷 Фото не загрузилось';
          }
          if (link && link.parentNode) link.parentNode.replaceChild(fb, link);
          else if (img.parentNode) img.parentNode.replaceChild(fb, img);
        });
      })(imgs[i]);
    }
  }

  function openConversation(peerId) {
    var c = null;
    for (var i = 0; i < conversations.length; i++) {
      if (conversations[i].peer_id === peerId) { c = conversations[i]; break; }
    }
    if (!c) return;
    currentConv = c;
    msgView = 'vk-detail';
    msgListView.hidden = true;
    msgHubView.hidden = true;
    msgChannelView.hidden = true;
    msgHubBackBtn.hidden = true;
    msgDetailView.hidden = false;
    // UX-overhaul: диалог — на весь экран, как карточка поста:
    // шапка и таб-бар прячутся (паттерн openPost), возврат показывает обратно.
    if (appHeader) appHeader.hidden = true;
    tabsEl.hidden = true;
    closeSheet('msgSheet');
    replyInput.value = '';
    draftBox.hidden = true;
    hideFactCheckWarning();
    draftCommentInput.value = '';
    // v15: форма «В банк тем» — закрыта при открытии диалога.
    addTopicBox.hidden = true;
    addTopicText.value = '';
    // v18: форма поиска по каталогу — закрыта при открытии диалога.
    catalogSearchBox.hidden = true;
    catalogSearchInput.value = '';
    catalogSearchResults.innerHTML = '';

    msgDetailCard.innerHTML =
      '<div class="post-meta">' + esc(fmtTime(c.last_date)) + '</div>' +
      '<h2>' + esc(c.name) + '</h2>' +
      triageBadge(c) +
      (c.unanswered ? '<span class="badge st-pending">без ответа</span>' : '') +
      (c.unread_count > 0 ? ' <span class="badge st-review">непрочитанных: ' + c.unread_count + '</span>' : '');

    // Историю грузим отдельно по запросу: список диалогов её не содержит
    // (так список открывается быстро, без 10 вызовов VK).
    var renderHistory = function (msgs) {
      if (!msgs.length) {
        msgHistory.innerHTML = '<p class="empty">История пуста.</p>';
      } else {
        msgHistory.innerHTML = msgs.map(function (m) {
          return '<div class="msg-bubble ' + (m.out ? 'out' : 'in') + '">' +
            '<div class="msg-text">' + esc(m.text || '') + '</div>' +
            msgAttachmentsHtml(m) +
            '<div class="msg-time">' + esc(m.from_name || '') + ' • ' + esc(fmtTime(m.date)) + '</div>' +
            '</div>';
        }).join('');
        bindBrokenPhotos(msgHistory);
      }
    };
    if (c.historyLoaded) {
      renderHistory(c.messages || []);
    } else {
      msgHistory.innerHTML = loadingHtml('Загрузка истории…');
      fetch(BACKEND_URL + '/api/messages?peer_id=' + encodeURIComponent(peerId), {
        cache: 'no-store',
        headers: initDataHeaders()
      })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (data) {
          c.messages = data.messages || [];
          c.historyLoaded = true;
          if (currentConv === c) renderHistory(c.messages);
        })
        .catch(function () {
          if (currentConv === c) {
            msgHistory.innerHTML = '<p class="empty">Не удалось загрузить историю. Вернитесь и откройте диалог ещё раз.</p>';
          }
        });
    }
    if (mx && mx.BackButton) mx.BackButton.show();
    window.scrollTo(0, 0);
  }

  function onSendReply() {
    if (!currentConv || busy) return;
    var text = replyInput.value.trim();
    if (!text) {
      window.alert('Напишите ответ — пустое сообщение не отправить.');
      replyInput.focus();
      return;
    }
    if (text.length > 4000) {
      window.alert('Ответ слишком длинный — до 4000 знаков.');
      return;
    }
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\n' +
        JSON.stringify({ peer_id: currentConv.peer_id, name: currentConv.name, text: text }, null, 2));
      return;
    }
    busy = true;
    sendReplyBtn.disabled = true;
    hapticImpact();
    fetch(BACKEND_URL + '/api/reply', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        initData: (mx && mx.initData) || '',
        peer_id: currentConv.peer_id,
        name: currentConv.name,
        text: text
      })
    })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        busy = false;
        sendReplyBtn.disabled = false;
        if (!res.data.ok) throw new Error(res.data.error || ('HTTP ' + res.status));
        // Добавляем свой ответ в историю сразу, не дожидаясь перезагрузки.
        var c = currentConv;
        c.messages = c.messages || [];
        c.messages.push({ out: true, from_name: '22 градуса', date: Math.floor(Date.now() / 1000), text: text });
        c.historyLoaded = true;
        c.last_text = text;
        c.last_date = Math.floor(Date.now() / 1000);
        c.unanswered = false;
        if (c.unread_count > 0) { unreadTotal = Math.max(0, unreadTotal - c.unread_count); c.unread_count = 0; }
        renderMsgBadge();
        replyInput.value = '';
        hideFactCheckWarning();
        if (currentConv === c) {
          msgHistory.innerHTML = c.messages.map(function (m) {
            return '<div class="msg-bubble ' + (m.out ? 'out' : 'in') + '">' +
              '<div class="msg-text">' + esc(m.text || '') + '</div>' +
              msgAttachmentsHtml(m) +
              '<div class="msg-time">' + esc(m.from_name || '') + ' • ' + esc(fmtTime(m.date)) + '</div>' +
              '</div>';
          }).join('');
          bindBrokenPhotos(msgHistory);
        }
        showToast('Отправлено');
      })
      .catch(function (err) {
        busy = false;
        sendReplyBtn.disabled = false;
        window.alert('Не отправлено: ' + (err && err.message ? err.message : err));
      });
  }

  /* --- ИИ-черновик ответа (POST /api/draft-reply на Worker).
     Черновик только падает в поле ответа — его можно править руками.
     В ВК ничего не уходит, пока менеджер не нажмёт «Отправить». */
  function requestDraft(comment, prevDraft) {
    return fetch(BACKEND_URL + '/api/draft-reply', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-Max-Init-Data': (mx && mx.initData) || '' },
      body: JSON.stringify({
        peer_id: currentConv.peer_id,
        comment: comment || '',
        prev_draft: prevDraft || ''
      })
    })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        if (!res.data.ok || !res.data.draft) {
          throw new Error(res.data.error || ('HTTP ' + res.status));
        }
        // factCheck — пост-проверка фактов (этап 6, F-11): {ok, issues} или
        // отсутствует у старого Worker. Текст черновика не правится.
        return { draft: res.data.draft, factCheck: res.data.factCheck || null };
      });
  }

  /* --- Предупреждение факт-чека (F-11): показывается рядом с черновиком,
     ДО отправки, если в нём есть цена/телефон/адрес, которых нет в
     проверенных фактах. Отправку не блокирует — решение за менеджером.
     Элемент создаётся лениво, стили — только токены styles.css
     (--danger/--border/--surface/--r-md/--s2/--fs-sm), новых цветов нет. */
  var factCheckWarn = null;
  function factCheckWarnEl() {
    if (factCheckWarn) return factCheckWarn;
    factCheckWarn = document.createElement('div');
    factCheckWarn.id = 'factCheckWarn';
    factCheckWarn.hidden = true;
    factCheckWarn.setAttribute('role', 'alert');
    factCheckWarn.style.cssText = 'margin-top:var(--s2);border:1px solid var(--border);'
      + 'border-left:3px solid var(--danger);border-radius:var(--r-md);'
      + 'background:var(--surface);padding:10px 12px;font-size:var(--fs-sm);';
    replyInput.parentNode.insertBefore(factCheckWarn, replyInput.nextSibling);
    return factCheckWarn;
  }
  function hideFactCheckWarning() {
    if (factCheckWarn) factCheckWarn.hidden = true;
  }
  function showFactCheckWarning(factCheck) {
    var el = factCheckWarnEl();
    if (!factCheck || factCheck.ok !== false
        || !Array.isArray(factCheck.issues) || !factCheck.issues.length) {
      el.hidden = true;
      return;
    }
    var labels = { price: 'цена', phone: 'телефон', address: 'адрес' };
    var items = factCheck.issues.map(function (issue) {
      var label = labels[issue.type] || issue.type;
      return '<li>' + esc(label) + ': ' + esc(issue.value) + '</li>';
    }).join('');
    el.innerHTML = '<strong>Проверьте: в черновике есть данные, которых нет '
      + 'в проверенных фактах.</strong>'
      + '<ul style="margin:6px 0 0;padding-left:18px;">' + items + '</ul>';
    el.hidden = false;
  }

  function onDraftReply() {
    if (!currentConv || draftBusy) return;
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\n' +
        JSON.stringify({ peer_id: currentConv.peer_id }, null, 2));
      return;
    }
    draftBusy = true;
    draftReplyBtn.disabled = true;
    setBtnLabel(draftReplyBtn, 'Генерация…');
    requestDraft('', '')
      .then(function (res) {
        replyInput.value = res.draft;
        showFactCheckWarning(res.factCheck);
        draftBox.hidden = false;
        draftCommentInput.value = '';
        replyInput.focus();
        showToast('Черновик готов — проверьте и отправьте');
      })
      .catch(function (err) {
        window.alert('Не сгенерировалось: ' + (err && err.message ? err.message : err));
      })
      .then(function () {
        draftBusy = false;
        draftReplyBtn.disabled = false;
        setBtnLabel(draftReplyBtn, 'Сгенерировать ответ');
      });
  }

  function onRegenDraft() {
    if (!currentConv || draftBusy) return;
    var comment = draftCommentInput.value.trim();
    if (!comment) {
      window.alert('Напишите, что исправить в ответе.');
      draftCommentInput.focus();
      return;
    }
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\n' +
        JSON.stringify({ peer_id: currentConv.peer_id, comment: comment, prev_draft: replyInput.value.trim() }, null, 2));
      return;
    }
    draftBusy = true;
    sendDraftBtn.disabled = true;
    setBtnLabel(sendDraftBtn, 'Генерация…');
    requestDraft(comment, replyInput.value.trim())
      .then(function (res) {
        replyInput.value = res.draft;
        showFactCheckWarning(res.factCheck);
        draftCommentInput.value = '';
        replyInput.focus();
        showToast('Черновик обновлён — проверьте и отправьте');
      })
      .catch(function (err) {
        window.alert('Не сгенерировалось: ' + (err && err.message ? err.message : err));
      })
      .then(function () {
        draftBusy = false;
        sendDraftBtn.disabled = false;
        setBtnLabel(sendDraftBtn, 'Перегенерировать');
      });
  }

  /* --- Вкладки --- */

  /* --- Радар рынка (P3, v10): третья вкладка Mini App.
     Разделы: «За сегодня» / Товары / Сигналы / Акции / Источники /
     В работе / Сводка (+ «Доступ» только директору, определяется пробой
     GET /api/radar/roles: 200 — директор, 403 — менеджер).
     Никаких демо-данных: пока нет снимка 1С — пустые состояния.
     Минимумы и закупки показывает только сервер и только директору:
     приложение их не запрашивает отдельно и рендерит только если сервер
     их вернул (поля просто отсутствуют в ответе менеджеру).
     В запросах — только непрозрачные ключи (signalId, idempotencyKey),
     никаких цен/токенов. Длинные строки (SKU, ссылки) переносятся
     через overflow-wrap (см. styles.css, наследие v8). */
  var radarView = document.getElementById('radarView');
  // v15: Банк тем — четвёртая вкладка (п.5).
  var topicsView = document.getElementById('topicsView');
  var RADAR_SECTIONS = [
    { id: 'today', name: 'За сегодня' },
    { id: 'items', name: 'Товары' },
    { id: 'signals', name: 'Сигналы' },
    { id: 'promos', name: 'Акции' },
    { id: 'sources', name: 'Источники' },
    { id: 'work', name: 'В работе' },
    { id: 'summary', name: 'Сводка' }
  ];
  var RADAR_OUTCOME_BADGE = {
    consider: 'st-approved',
    do_not_undercut: 'st-pending',
    check_minimum: 'st-review',
    own_price_below_floor: 'st-regen'
  };
  var RADAR_PROMO_LABEL = {
    new: 'Новая', changed: 'Изменена', active: 'Действует',
    upcoming: 'Скоро начнётся', expired: 'Истекла',
    conditional: 'Условная', needs_review: 'Условия не доказаны',
    unverified: 'Не проверена'
  };
  var RADAR_SOURCE_STATUS = {
    allowed_auto: 'Активный', manual: 'Ручной', recon: 'Разведка',
    stale: 'Устарел', unavailable: 'Недоступен', forbidden: 'Запрещён'
  };
  var RADAR_STATUS_LABEL = {
    open: 'открыт', verified: 'проверено', wrong_match: 'ошибочное совпадение',
    escalated: 'на согласовании', snoozed: 'отложен'
  };
  var radarSection = 'today';
  var radarReturnSection = 'today';
  var radarSummary = null;
  var radarPromos = null;
  var radarSources = null;
  var radarRoles = null;
  var radarIsDirector = false;
  var radarRoleProbed = false;
  var radarSignalsByScope = {};
  var radarItems = [];
  var radarItemsQ = '';
  var radarItemsTab = '7'; // '7' | '30' | 'analog'
  var radarSelectedSku = null;
  var radarSelectedWarehouse = '';
  var radarItemSignals = null;
  var radarDetail = null;
  var radarBusy = false;

  function fmtMoneyKop(kop) {
    if (kop == null || !isFinite(kop)) return '—';
    var neg = kop < 0;
    var abs = Math.abs(Math.round(kop));
    var rub = Math.floor(abs / 100);
    var rem = abs % 100;
    var s = String(rub).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    if (rem) s += ',' + (rem < 10 ? '0' : '') + rem;
    return (neg ? '-' : '') + s + ' ₽';
  }

  // Время — как на сервере: Asia/Irkutsk (хранение — UTC-мс).
  function fmtRadarTime(ms) {
    if (!ms) return '—';
    try {
      return new Intl.DateTimeFormat('ru-RU', {
        timeZone: 'Asia/Irkutsk', day: '2-digit', month: '2-digit',
        year: 'numeric', hour: '2-digit', minute: '2-digit'
      }).format(new Date(ms));
    } catch (e) {
      return new Date(ms).toLocaleString('ru-RU');
    }
  }

  function radarGet(path) {
    return fetch(BACKEND_URL + path, { cache: 'no-store', headers: initDataHeaders() })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) {
          if (!r.ok) {
            var err = new Error((data && data.error) || ('HTTP ' + r.status));
            err.status = r.status; err.data = data;
            throw err;
          }
          return data;
        });
      });
  }

  function radarPost(path, payload) {
    var body = payload || {};
    body.initData = (mx && mx.initData) || '';
    return fetch(BACKEND_URL + path, {
      method: 'POST', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) {
          var err = new Error((data && data.error) || ('HTTP ' + r.status));
          err.status = r.status; err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  // Роль — только пробой эндпоинта: 200 — директор, 403 — менеджер.
  // Ошибки сети/5xx — не директор на этот раз, при следующем открытии
  // вкладки пробуем снова (radarRoleProbed не ставится).
  function probeRadarRole() {
    if (radarRoleProbed || DEMO) return Promise.resolve();
    return radarGet('/api/radar/roles').then(function (data) {
      radarRoleProbed = true;
      radarIsDirector = true;
      radarRoles = { director_ids: data.director_ids || [], manager_ids: data.manager_ids || [] };
    }).catch(function (err) {
      if (err && err.status === 403) {
        radarRoleProbed = true;
        radarIsDirector = false;
        radarRoles = null;
      }
    });
  }

  function radarContentEl() { return document.getElementById('radarContent'); }

  function radarDisabledHtml() {
    return '<p class="empty">Радар пока выключен.</p>' +
      '<div class="radar-note">Что нужно, чтобы Радар заработал:<br>' +
      '1. Выгрузка 1С — весь каталог, все склады (загружает директор; пока файла нет, сигналов нет).<br>' +
      '2. Источники — реестр из 19 источников уже заведён, сбор по умолчанию выключен.<br>' +
      '3. Включение — только оператором (флаг radarEnabled); сбор и рассылка остаются выключенными.</div>';
  }

  function radarNoSnapshotHtml() {
    return '<p class="empty">Снимок 1С ещё не загружен — сигналов и товаров пока нет.</p>' +
      '<div class="radar-note">Директор загружает выгрузку 1С (весь каталог, все склады). После загрузки здесь появятся сигналы, товары и сводка. Демо-данных в Радаре нет специально.</div>';
  }

  function radarSectionsList() {
    var list = RADAR_SECTIONS.slice();
    if (radarIsDirector) list.push({ id: 'import', name: 'Импорт 1С' });
    if (radarIsDirector) list.push({ id: 'access', name: 'Доступ' });
    return list;
  }

  function showRadar() {
    radarView.hidden = false;
    if (DEMO) {
      radarView.innerHTML = '<p class="empty">Откройте приложение в MAX — Радар виден только там.</p>';
      return;
    }
    probeRadarRole().then(function () { renderRadar(); });
  }

  function renderRadar() {
    if (radarDetail) { renderRadarDetail(); return; }
    // UX-overhaul: разделы — компактный <select> вместо 7–9 чипов.
    var options = radarSectionsList().map(function (s) {
      return '<option value="' + s.id + '"' +
        (s.id === radarSection ? ' selected' : '') + '>' + esc(s.name) + '</option>';
    }).join('');
    radarView.innerHTML = '<select id="radarSectionSelect" class="select" aria-label="Раздел Радара">' +
      options + '</select>' +
      '<div id="radarContent">' + loadingHtml('Загрузка Радара…') + '</div>';
    loadRadarSection(radarSection);
  }

  function switchRadarSection(id) {
    radarDetail = null;
    radarSection = id;
    renderRadar();
  }

  function loadRadarSection(id) {
    radarSection = id;
    var content = radarContentEl();
    if (!content) return;
    if (DEMO) {
      content.innerHTML = '<p class="empty">Откройте приложение в MAX — Радар виден только там.</p>';
      return;
    }
    if (id === 'today') return loadRadarToday(content);
    if (id === 'items') return renderRadarItems(content);
    if (id === 'signals') return loadRadarSignals(content);
    if (id === 'promos') return loadRadarPromos(content);
    if (id === 'sources') return loadRadarSources(content);
    if (id === 'work') return loadRadarWork(content);
    if (id === 'summary') return loadRadarSummary(content);
    if (id === 'access') return loadRadarAccess(content);
    if (id === 'import') return loadRadarImport(content);
  }

  function radarOutcomeBadge(s) {
    var cls = RADAR_OUTCOME_BADGE[s.outcome] || 'st-planned';
    return '<span class="badge ' + cls + '">' + esc(s.outcomeLabel || s.outcome || '') + '</span>';
  }

  function radarSignalCardHtml(s) {
    var reasons = (s.reasons || []).map(function (r) {
      return typeof r === 'string' ? r : (r.message || r.code || '');
    }).filter(Boolean);
    var html = '<article class="radar-card">' +
      '<div class="post-title">' + esc(s.skuId || '') +
      (s.warehouse ? ' • ' + esc(s.warehouse) : '') + '</div>' +
      '<div class="post-meta">' + esc(s.sourceId || '') + ' • ' + fmtRadarTime(s.observedAtMs) + '</div>' +
      '<div class="radar-badge-row">' + radarOutcomeBadge(s) +
      ' <span class="badge st-planned">' + esc(RADAR_STATUS_LABEL[s.status] || s.status || '') + '</span></div>' +
      '<div class="radar-rows">' +
      '<div>Наша цена: <b>' + fmtMoneyKop(s.ownTotalKop) + '</b></div>' +
      '<div>Итог конкурента: <b>' + fmtMoneyKop(s.competitorTotalKop) + '</b></div>' +
      '<div>Разница: <b>' + fmtMoneyKop(s.diffKop) + '</b></div>';
    // Коммерческие поля — только если сервер их вернул (директор).
    // Менеджеру сервер их не отдаёт — здесь их просто нет.
    if (s.suggestedPriceKop != null) {
      html += '<div>Можно рассмотреть цену: <b>' + fmtMoneyKop(s.suggestedPriceKop) + '</b>' +
        (s.revenueLossKop != null ? ' (потеря выручки ' + fmtMoneyKop(s.revenueLossKop) + ' на единицу)' : '') + '</div>';
    }
    if (s.snoozeUntilMs) {
      html += '<div>Отложено до: <b>' + fmtRadarTime(s.snoozeUntilMs) + '</b></div>';
    }
    if (reasons.length) {
      html += '<div class="radar-reasons">' + reasons.map(function (m) { return esc(m); }).join('<br>') + '</div>';
    }
    html += '</div>' +
      '<div class="radar-actions">' +
      '<button class="btn btn-ghost" data-radar-action="detail" data-signal="' + esc(s.signalId) + '">Подробнее</button>' +
      '<button class="btn btn-ghost" data-radar-action="source" data-signal="' + esc(s.signalId) + '">Источник</button>' +
      '<button class="btn btn-approve" data-radar-action="verified" data-signal="' + esc(s.signalId) + '" data-version="' + (s.version || 0) + '">Проверено</button>' +
      '<button class="btn btn-ghost" data-radar-action="wrong_match" data-signal="' + esc(s.signalId) + '" data-version="' + (s.version || 0) + '">Ошибочное совпадение</button>' +
      '<button class="btn btn-revise" data-radar-action="escalate" data-signal="' + esc(s.signalId) + '" data-version="' + (s.version || 0) + '">На согласование</button>' +
      '<button class="btn btn-ghost" data-radar-action="snooze" data-signal="' + esc(s.signalId) + '" data-version="' + (s.version || 0) + '">Отложить</button>' +
      '</div></article>';
    return html;
  }

  function radarDecisionToast(action) {
    return { verified: 'Отмечено: проверено', wrong_match: 'Отмечено: ошибочное совпадение', escalate: 'Передано на согласование', snooze: 'Отложено на сутки' }[action] || 'Решение отправлено';
  }

  function radarDecision(signalId, version, action) {
    if (radarBusy) return;
    if (DEMO) { window.alert('Демо-режим.'); return; }
    radarBusy = true;
    var key = 'radar-' + signalId + '-' + action + '-' + Date.now().toString(36) + '-' +
      Math.floor(Math.random() * 0xffffff).toString(16);
    radarPost('/api/radar/decision', {
      entityId: signalId, expectedVersion: version, action: action, idempotencyKey: key
    }).then(function (res) {
      radarBusy = false;
      showToast(radarDecisionToast(action));
      radarSignalsByScope = {};
      if (radarDetail && radarDetail.signal && radarDetail.signal.signalId === signalId) {
        radarDetail = null;
      }
      renderRadar();
    }).catch(function (err) {
      radarBusy = false;
      if (err && err.status === 409 && err.data && err.data.error === 'version conflict') {
        // Устаревшая версия: конфликт показываем, решение не подменяем.
        showToast('Версия карточки устарела (сейчас ' + (err.data.currentVersion || '?') + ') — обновляю, решение не подменено');
        radarSignalsByScope = {};
        if (radarDetail) { openRadarSignal(signalId); } else { renderRadar(); }
      } else if (err && err.status === 409) {
        showToast('Это действие уже отправлено — повтор с другим содержимым отклонён');
      } else {
        showToast('Не удалось отправить решение: ' + (err && err.message ? err.message : 'ошибка'));
      }
    });
  }

  function loadRadarToday(content) {
    content.innerHTML = loadingHtml('Загрузка сводки…');
    Promise.all([radarGet('/api/radar/summary'), radarGet('/api/radar/promos')])
      .then(function (res) {
        radarSummary = res[0];
        radarPromos = res[1].promotions || [];
        renderRadarToday(content);
      })
      .catch(function () {
        content.innerHTML = '<p class="empty">Не удалось загрузить сводку. Проверьте бэкенд и откройте вкладку ещё раз.</p>';
      });
  }

  function renderRadarToday(content) {
    var s = radarSummary;
    if (!s) { content.innerHTML = loadingHtml('Загрузка сводки…'); return; }
    if (!s.radarEnabled) { content.innerHTML = radarDisabledHtml(); return; }
    var cov = s.coverage || {};
    var counts = s.counts || {};
    var promosActive = (radarPromos || []).filter(function (p) {
      return p.lifecycle === 'new' || p.lifecycle === 'changed' || p.lifecycle === 'active';
    }).length;
    var total = cov.sourcesTotal || 0;
    var checked = cov.sourcesChecked || 0;
    var failed = cov.sourcesFailed || 0;
    var unchecked = Math.max(0, total - checked - failed);
    var html = '<div class="radar-card"><div class="radar-section-title">За сегодня</div>' +
      '<div class="radar-rows">' +
      '<div>Сигналов к решению: <b>' + (counts.open || 0) + '</b></div>' +
      '<div>Проверено: <b>' + (counts.verified || 0) + '</b> • Передано директору: <b>' + (counts.escalated || 0) + '</b> • Отложено: <b>' + (counts.snoozed || 0) + '</b></div>' +
      '<div>Акций (новых/изменённых/действующих): <b>' + promosActive + '</b></div>' +
      '<div>Источников проверено: <b>' + checked + '/' + total + '</b>' +
      (failed ? ' • недоступно: <b>' + failed + '</b>' : '') +
      (unchecked ? ' • не проверены: <b>' + unchecked + '</b>' : '') + '</div>' +
      '<div>Самый старый использованный снимок: <b>' + fmtRadarTime(cov.oldestObservedAtMs) + '</b></div>' +
      (s.snapshotId ? '<div>Снимок 1С: ' + esc(s.snapshotId) + '</div>' : '') +
      '</div></div>';
    if (!s.snapshotId) {
      html += radarNoSnapshotHtml();
    } else if (!(s.cards || []).length) {
      html += '<p class="empty">Подтверждённых сигналов на сегодня нет.</p>';
    } else {
      html += '<div class="radar-section-title">Нужно решение</div>' +
        (s.cards || []).map(function (c) { return radarSignalCardHtml(c); }).join('');
    }
    content.innerHTML = html;
  }

  function renderRadarItems(content) {
    var html = '<div class="radar-search">' +
      '<input id="radarItemsInput" type="search" placeholder="SKU или точная модель (от 2 знаков)" value="' + esc(radarItemsQ) + '">' +
      '<button class="btn btn-approve" data-radar-action="search-items">Найти</button></div>' +
      '<div class="radar-note">Поиск — по SKU, модели, бренду и GTIN из текущего снимка 1С.</div>' +
      '<div id="radarItemsResults">' + radarItemsResultsHtml() + '</div>';
    content.innerHTML = html;
  }

  function radarItemsResultsHtml() {
    if (!radarItemsQ) return '<p class="empty">Введите SKU или точную модель — например, ASX07F1.</p>';
    if (!radarItems.length) return '<p class="empty">Ничего не найдено по запросу «' + esc(radarItemsQ) + '». Проверьте написание модели или загрузите свежий снимок 1С.</p>';
    return radarItems.map(function (it) {
      var selected = radarSelectedSku === it.skuId && radarSelectedWarehouse === (it.warehouse || '');
      return '<article class="radar-card">' +
        '<div class="post-title">' + esc(it.skuId) + (it.warehouse ? ' • ' + esc(it.warehouse) : '') + '</div>' +
        '<div class="post-meta">' + esc([it.brand, it.model].filter(Boolean).join(' ')) + '</div>' +
        '<div class="radar-rows">' +
        '<div>Наша цена: <b>' + fmtMoneyKop(it.ownTotalKop) + '</b></div>' +
        '<div>Остаток: <b>' + (it.stockQty == null ? '—' : esc(it.stockQty)) + '</b></div>' +
        // Минимум — только если сервер его вернул (директор).
        (it.minimum != null ? '<div>Минимум: <b>' + fmtMoneyKop(it.minimum.kop != null ? it.minimum.kop : it.minimum) + '</b></div>' : '') +
        '</div>' +
        (selected ? radarItemDetailHtml() : '<div class="radar-actions"><button class="btn btn-ghost" data-radar-action="select-item" data-sku="' + esc(it.skuId) + '" data-warehouse="' + esc(it.warehouse || '') + '">История и аналоги</button></div>') +
        '</article>';
    }).join('');
  }

  function radarItemDetailHtml() {
    var tabs = '<div class="radar-chips">' +
      '<button data-radar-items-tab="7" class="chip' + (radarItemsTab === '7' ? ' active' : '') + '">История 7 дней</button>' +
      '<button data-radar-items-tab="30" class="chip' + (radarItemsTab === '30' ? ' active' : '') + '">История 30 дней</button>' +
      '<button data-radar-items-tab="analog" class="chip' + (radarItemsTab === 'analog' ? ' active' : '') + '">Аналог</button></div>';
    var body = '';
    if (radarItemsTab === 'analog') {
      body = '<div class="radar-note">Аналоги — предложения с неточным совпадением (тот же бренд, похожая модель, другой артикул). ' +
        'Разметка аналогов (match_link) в Радаре пока не ведётся: похожие модели сюда не попадают, чтобы не выдавать их за точные совпадения. ' +
        'Точное совпадение требует производителя + полный артикул (для сплита — оба блока).</div>';
    } else if (!radarItemSignals) {
      body = loadingHtml('Загрузка истории…');
    } else if (!radarItemSignals.length) {
      body = '<p class="empty">За ' + (radarItemsTab === '7' ? '7' : '30') + ' дней сигналов по этому товару не было.</p>';
    } else {
      body = radarItemSignals.map(radarSignalCardHtml).join('');
    }
    return tabs + body;
  }

  function refreshRadarItemsResults() {
    var el = document.getElementById('radarItemsResults');
    if (el) el.innerHTML = radarItemsResultsHtml();
  }

  function loadRadarItemHistory() {
    radarItemSignals = null;
    var days = parseInt(radarItemsTab, 10) || 7;
    var since = Date.now() - days * 24 * 60 * 60 * 1000;
    var sku = radarSelectedSku;
    var warehouse = radarSelectedWarehouse;
    radarGet('/api/radar/signals?scope=all&limit=50').then(function (data) {
      radarItemSignals = (data.signals || []).filter(function (s) {
        if (s.skuId !== sku) return false;
        if (warehouse && s.warehouse !== warehouse) return false;
        return s.observedAtMs && s.observedAtMs >= since;
      });
      refreshRadarItemsResults();
    }).catch(function () {
      radarItemSignals = [];
      refreshRadarItemsResults();
    });
  }

  function searchRadarItems() {
    var input = document.getElementById('radarItemsInput');
    var q = input ? input.value.trim() : radarItemsQ;
    if (q.length < 2) { window.alert('Запрос — от 2 знаков.'); return; }
    radarItemsQ = q;
    radarSelectedSku = null;
    radarSelectedWarehouse = '';
    radarItemSignals = null;
    radarItemsTab = '7';
    radarGet('/api/radar/items?q=' + encodeURIComponent(q)).then(function (data) {
      if (!data.radarEnabled) {
        var content = radarContentEl();
        if (content) content.innerHTML = radarDisabledHtml();
        return;
      }
      radarItems = data.items || [];
      refreshRadarItemsResults();
    }).catch(function (err) {
      showToast('Поиск не удался: ' + (err && err.message ? err.message : 'ошибка'));
    });
  }

  function loadRadarSignals(content) {
    content.innerHTML = loadingHtml('Загрузка сигналов…');
    radarGet('/api/radar/signals?scope=open&limit=50').then(function (data) {
      if (!data.radarEnabled) { content.innerHTML = radarDisabledHtml(); return; }
      radarSignalsByScope.open = data.signals || [];
      renderRadarSignals(content);
    }).catch(function () {
      content.innerHTML = '<p class="empty">Не удалось загрузить сигналы. Проверьте бэкенд и откройте вкладку ещё раз.</p>';
    });
  }

  function renderRadarSignals(content) {
    var signals = radarSignalsByScope.open || [];
    if (!signals.length) {
      content.innerHTML = '<p class="empty">Открытых сигналов пока нет.</p>' +
        '<div class="radar-note">Если снимок 1С ещё не загружен — сигналов нет, потому что сравнивать не с чем. Демо-сигналов в Радаре нет специально.</div>';
      return;
    }
    var strong = signals.filter(function (s) { return s.outcome === 'consider'; });
    var exceptions = signals.filter(function (s) { return s.outcome !== 'consider'; });
    var html = '';
    if (strong.length) {
      html += '<div class="radar-section-title">Сильные сигналы</div>' +
        strong.map(radarSignalCardHtml).join('');
    }
    if (exceptions.length) {
      html += '<div class="radar-section-title">Исключения</div>' +
        '<div class="radar-note">«Не перебивать» / «Проверить минимум» / «Проверить собственную цену» — цену здесь не предлагаем.</div>' +
        exceptions.map(radarSignalCardHtml).join('');
    }
    content.innerHTML = html;
  }

  function loadRadarPromos(content) {
    content.innerHTML = loadingHtml('Загрузка акций…');
    radarGet('/api/radar/promos').then(function (data) {
      if (!data.radarEnabled) { content.innerHTML = radarDisabledHtml(); return; }
      radarPromos = data.promotions || [];
      renderRadarPromos(content);
    }).catch(function () {
      content.innerHTML = '<p class="empty">Не удалось загрузить акции. Проверьте бэкенд и откройте вкладку ещё раз.</p>';
    });
  }

  function renderRadarPromos(content) {
    var promos = radarPromos || [];
    if (!promos.length) {
      content.innerHTML = '<p class="empty">Акций пока нет.</p>' +
        '<div class="radar-note">Акции появляются из проверенных источников. Акция без срока, региона или условий — не действующая, а «на проверку».</div>';
      return;
    }
    content.innerHTML = promos.map(function (p) {
      var local = p.city === 'Улан-Удэ' || p.region === 'Улан-Удэ';
      return '<article class="radar-card">' +
        '<div class="post-title">' + esc(p.title || p.id || '') + '</div>' +
        '<div class="post-meta">' + esc(p.sourceId || '') + ' • ' + fmtRadarTime(p.startMs) + ' — ' + fmtRadarTime(p.endMs) + '</div>' +
        '<div class="radar-badge-row"><span class="badge st-planned">' + esc(RADAR_PROMO_LABEL[p.lifecycle] || p.lifecycle || '') + '</span> ' +
        (local ? '<span class="badge st-approved">Улан-Удэ</span>' : '<span class="badge st-pending">регион: ' + esc(p.region || p.city || 'не подтверждён') + '</span>') + '</div>' +
        (p.conditions ? '<div class="radar-rows"><div>' + esc(p.conditions) + '</div></div>' : '') +
        (p.url ? '<div class="radar-rows"><a href="' + esc(p.url) + '" target="_blank" rel="noopener">Ссылка на акцию</a></div>' : '') +
        '</article>';
    }).join('');
  }

  function loadRadarSources(content) {
    content.innerHTML = loadingHtml('Загрузка источников…');
    Promise.all([radarGet('/api/radar/sources'), radarGet('/api/radar/summary')])
      .then(function (res) {
        radarSources = res[0].sources || [];
        radarSummary = res[1];
        renderRadarSources(content, res[0], res[1]);
      })
      .catch(function () {
        content.innerHTML = '<p class="empty">Не удалось загрузить источники. Проверьте бэкенд и откройте вкладку ещё раз.</p>';
      });
  }

  function renderRadarSources(content, data, summary) {
    if (!data.radarEnabled) { content.innerHTML = radarDisabledHtml(); return; }
    var sources = data.sources || [];
    var cov = (summary && summary.coverage) || {};
    var groups = [
      { key: 'allowed_auto', name: 'Активные' },
      { key: 'manual', name: 'Ручные' },
      { key: 'recon', name: 'Разведка' },
      { key: 'unavailable', name: 'Недоступные' }
    ];
    var html = '<div class="radar-note">«Не найдено» ≠ «проверено, не изменилось»: источник, который не проверялся, не даёт выводов о рынке. ' +
      'Проверено источников: ' + (cov.sourcesChecked || 0) + ' из ' + (cov.sourcesTotal || sources.length) + '.</div>';
    groups.forEach(function (g) {
      var list = sources.filter(function (s) {
        if (g.key === 'unavailable') return ['unavailable', 'stale', 'forbidden'].indexOf(s.status) !== -1;
        return s.status === g.key;
      });
      if (!list.length) return;
      html += '<div class="radar-section-title">' + esc(g.name) + ' (' + list.length + ')</div>' +
        list.map(function (s) {
          return '<article class="radar-card">' +
            '<div class="post-title">' + esc(s.name || s.id) + '</div>' +
            '<div class="post-meta">' + esc(RADAR_SOURCE_STATUS[s.status] || s.status || '') +
            (s.kind ? ' • ' + esc(s.kind) : '') + (s.group ? ' • группа ' + esc(s.group) : '') + '</div>' +
            '<div class="radar-rows"><div>Последняя проверка: <b>' + fmtRadarTime(s.lastCheckedAtMs) + '</b></div>' +
            (s.note ? '<div>' + esc(s.note) + '</div>' : '') + '</div>' +
            (s.url ? '<div class="radar-rows"><a href="' + esc(s.url) + '" target="_blank" rel="noopener">Открыть источник</a></div>' : '') +
            '</article>';
        }).join('');
    });
    if (!sources.length) {
      html += '<p class="empty">Источников пока нет — реестр пуст. Это не ошибка: Радар выключен или реестр не загружен.</p>';
    }
    content.innerHTML = html;
  }

  function loadRadarWork(content) {
    content.innerHTML = loadingHtml('Загрузка…');
    Promise.all([
      radarGet('/api/radar/signals?scope=escalated&limit=50'),
      radarGet('/api/radar/signals?scope=snoozed&limit=50')
    ]).then(function (res) {
      if (!res[0].radarEnabled) { content.innerHTML = radarDisabledHtml(); return; }
      var escList = res[0].signals || [];
      var snzList = res[1].signals || [];
      var html = '';
      if (!escList.length && !snzList.length) {
        html = '<p class="empty">В работе пока ничего нет.</p>' +
          '<div class="radar-note">Сюда попадают сигналы «На согласование» (переданы директору) и «Отложить». Исходный снимок при этом не переписывается.</div>';
      } else {
        if (escList.length) {
          html += '<div class="radar-section-title">Передано директору</div>' +
            escList.map(radarSignalCardHtml).join('');
        }
        if (snzList.length) {
          html += '<div class="radar-section-title">Отложено</div>' +
            snzList.map(radarSignalCardHtml).join('');
        }
      }
      content.innerHTML = html;
    }).catch(function () {
      content.innerHTML = '<p class="empty">Не удалось загрузить. Проверьте бэкенд и откройте вкладку ещё раз.</p>';
    });
  }

  function loadRadarSummary(content) {
    content.innerHTML = loadingHtml('Загрузка сводки…');
    radarGet('/api/radar/summary').then(function (data) {
      radarSummary = data;
      renderRadarSummary(content);
    }).catch(function () {
      content.innerHTML = '<p class="empty">Не удалось загрузить сводку. Проверьте бэкенд и откройте вкладку ещё раз.</p>';
    });
  }

  function renderRadarSummary(content) {
    var s = radarSummary;
    if (!s) { content.innerHTML = loadingHtml('Загрузка сводки…'); return; }
    if (!s.radarEnabled) { content.innerHTML = radarDisabledHtml(); return; }
    var cov = s.coverage || {};
    var counts = s.counts || {};
    var html = '<div class="radar-card"><div class="radar-section-title">Сводка</div>' +
      '<div class="radar-rows">' +
      '<div>Открытых сигналов: <b>' + (counts.open || 0) + '</b> • Проверено: <b>' + (counts.verified || 0) + '</b> • На согласовании: <b>' + (counts.escalated || 0) + '</b> • Отложено: <b>' + (counts.snoozed || 0) + '</b></div>' +
      '<div>Источников проверено: <b>' + (cov.sourcesChecked || 0) + '/' + (cov.sourcesTotal || 0) + '</b></div>' +
      '<div>Товаров в снимке: <b>' + (cov.ownSkus || 0) + '</b> • Предложений: <b>' + (cov.offers || 0) + '</b></div>' +
      '<div>Сводка на: ' + esc(s.asOfIrkutsk || '') + '</div>' +
      '</div></div>' +
      '<div class="radar-note">Подробный отчёт — только по закрытой авторизованной ссылке. Публичных файлов с внутренними данными Радар не делает.</div>';
    if (radarIsDirector) {
      html += '<div class="radar-actions"><button class="btn btn-ghost" data-radar-action="recompute">' + icon('refresh') + ' Пересчитать сигналы</button></div>' +
        '<div class="radar-note">Пересчёт — только из уже загруженных данных (снимок 1С + наблюдения). Снимок не перезаписывается, повтор — без новых сигналов.</div>';
    }
    content.innerHTML = html;
  }

  function loadRadarAccess(content) {
    if (!radarIsDirector) {
      content.innerHTML = '<p class="empty">Раздел «Доступ» — только для директора.</p>';
      return;
    }
    content.innerHTML = loadingHtml('Загрузка доступа…');
    radarGet('/api/radar/roles').then(function (data) {
      radarRoles = { director_ids: data.director_ids || [], manager_ids: data.manager_ids || [] };
      renderRadarAccess(content);
    }).catch(function () {
      content.innerHTML = '<p class="empty">Не удалось загрузить доступ. Проверьте бэкенд и откройте вкладку ещё раз.</p>';
    });
  }

  function renderRadarAccess(content) {
    var roles = radarRoles || { director_ids: [], manager_ids: [] };
    function row(id, roleName) {
      return '<article class="radar-card"><div class="post-title">MAX id ' + esc(id) + '</div>' +
        '<div class="post-meta">' + esc(roleName) + '</div>' +
        '<div class="radar-actions"><button class="btn btn-ghost" data-radar-action="remove-role" data-user="' + esc(id) + '">Убрать</button></div></article>';
    }
    var html = '<div class="radar-section-title">Пользователи Радара</div>' +
      '<div class="radar-note">Директор видит минимумы и закупки; менеджер — только цены и действия «проверено / на согласование». ' +
      'Роль не даёт доступ в бот сама по себе: человек должен быть в allowlist бота.</div>' +
      (roles.director_ids || []).map(function (id) { return row(id, 'Директор'); }).join('') +
      (roles.manager_ids || []).map(function (id) { return row(id, 'Менеджер'); }).join('') +
      '<div class="radar-section-title">Добавить пользователя</div>' +
      '<div class="radar-search"><input id="radarRoleId" type="text" inputmode="numeric" placeholder="MAX id">' +
      '<select id="radarRoleSelect"><option value="manager">Менеджер</option><option value="director">Директор</option></select>' +
      '<button class="btn btn-approve" data-radar-action="add-role">Добавить</button></div>';
    content.innerHTML = html;
  }

  // Импорт снимка 1С (v11) — только директор. Файл выбирается на
  // телефоне (JSON снапшота по контракту §3.1), отправляется целиком
  // POST /api/radar/import-1c. Цены компании в репозиторий не попадают:
  // файл живёт только в браузере и уходит напрямую в Worker.
  var radarImportSnapshot = null;
  var radarImportFileName = '';

  function loadRadarImport(content) {
    if (!radarIsDirector) {
      content.innerHTML = '<p class="empty">Раздел «Импорт 1С» — только для директора.</p>';
      return;
    }
    radarImportSnapshot = null;
    radarImportFileName = '';
    renderRadarImport(content);
  }

  function renderRadarImport(content) {
    var html = '<div class="radar-section-title">Импорт снимка 1С</div>' +
      '<div class="radar-note">Загрузите JSON-файл снапшота выгрузки 1С (готовится из выгрузки импортером). ' +
      'После импорта здесь появятся товары, а сигналы пересчитаются из уже загруженных данных.</div>' +
      '<div class="radar-search"><input id="radarImportFile" type="file" accept=".json,application/json">' +
      '<button class="btn btn-approve" data-radar-action="import-1c">Импортировать</button></div>' +
      '<div id="radarImportInfo"></div>' +
      '<div id="radarImportResult"></div>';
    content.innerHTML = html;
    var input = document.getElementById('radarImportFile');
    if (input) input.addEventListener('change', function () { onRadarImportFile(input); });
  }

  function radarImportInfoHtml() {
    if (!radarImportSnapshot) return '';
    var s = radarImportSnapshot;
    return '<div class="radar-card"><div class="radar-rows">' +
      '<div>Файл: <b>' + esc(radarImportFileName) + '</b></div>' +
      '<div>Снимок: <b>' + esc(s.snapshotId || 'без id — сервер присвоит свой') + '</b></div>' +
      '<div>Позиций: <b>' + (s.ownSkus || []).length + '</b></div>' +
      (s.observedAtMaxMs ? '<div>Замер: ' + fmtRadarTime(s.observedAtMaxMs) + '</div>' : '') +
      '</div></div>';
  }

  function onRadarImportFile(input) {
    var file = input && input.files && input.files[0];
    var info = document.getElementById('radarImportInfo');
    var result = document.getElementById('radarImportResult');
    if (result) result.innerHTML = '';
    if (!file) { radarImportSnapshot = null; if (info) info.innerHTML = ''; return; }
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = null;
      try { parsed = JSON.parse(reader.result); } catch (e) { parsed = null; }
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.ownSkus)) {
        radarImportSnapshot = null;
        if (info) info.innerHTML = '<p class="empty">Это не снапшот 1С: в файле нет списка позиций (ownSkus). Выберите JSON-файл снапшота.</p>';
        return;
      }
      if (!parsed.ownSkus.length) {
        radarImportSnapshot = null;
        if (info) info.innerHTML = '<p class="empty">В снимке нет позиций — импортировать нечего.</p>';
        return;
      }
      radarImportSnapshot = parsed;
      radarImportFileName = file.name || '';
      if (info) info.innerHTML = radarImportInfoHtml();
    };
    reader.onerror = function () {
      radarImportSnapshot = null;
      if (info) info.innerHTML = '<p class="empty">Не читается файл: ' + esc(file.name || '') + '</p>';
    };
    reader.readAsText(file);
  }

  function radarImportErrorText(err) {
    if (err && err.status === 403) return 'Импорт снимка — только для директора.';
    if (err && err.status === 409) return 'Радар выключен — импорт недоступен.';
    if (err && err.status === 422) {
      var errs = err.data && err.data.errors;
      var list = Array.isArray(errs) ? errs.map(function (e) { return (e && (e.message || e.code)) || ''; }).filter(Boolean).join('; ') : '';
      return 'Файл не прошёл проверку: ' + (list || (err.message || 'ошибка'));
    }
    return 'Не удалось импортировать: ' + (err && err.message ? err.message : 'ошибка');
  }

  function onRadarImport() {
    if (DEMO) { window.alert('Демо-режим.'); return; }
    var result = document.getElementById('radarImportResult');
    if (!radarImportSnapshot) {
      if (result) result.innerHTML = '<p class="empty">Сначала выберите файл снапшота (JSON).</p>';
      return;
    }
    if (radarBusy) return;
    radarBusy = true;
    if (result) result.innerHTML = loadingHtml('Импорт снимка…');
    var snapshot = radarImportSnapshot;
    radarPost('/api/radar/import-1c', { snapshot: snapshot }).then(function (res) {
      radarBusy = false;
      radarImportSnapshot = null;
      radarImportFileName = '';
      var input = document.getElementById('radarImportFile');
      if (input) input.value = '';
      var info = document.getElementById('radarImportInfo');
      if (info) info.innerHTML = '';
      // Сводка и сигналы устарели — следующий заход на разделы перезагрузит их.
      radarSummary = null;
      radarSignalsByScope = {};
      var cov = res.summary && res.summary.coverage;
      var html = '<div class="radar-card"><div class="radar-section-title">' +
        (res.duplicate ? 'Снимок уже был импортирован' : 'Снимок импортирован') + '</div>' +
        '<div class="radar-rows">' +
        '<div>Снимок: <b>' + esc(res.snapshotId || '') + '</b></div>' +
        '<div>Позиций в снимке: <b>' + (snapshot.ownSkus || []).length + '</b></div>' +
        '<div>Новых сигналов: <b>' + (res.newSignalCount || 0) + '</b></div>' +
        '<div>Новых акций: <b>' + (res.newPromotionCount || 0) + '</b></div>' +
        (cov && cov.ownSkus != null ? '<div>Товаров в снимке теперь: <b>' + cov.ownSkus + '</b></div>' : '') +
        '</div></div>' +
        '<div class="radar-actions"><button class="btn btn-approve" data-radar-action="import-goto-today">Показать сводку</button></div>';
      if (result) result.innerHTML = html;
      showToast(res.duplicate ? 'Такой снимок уже импортирован' : 'Снимок импортирован');
    }).catch(function (err) {
      radarBusy = false;
      if (result) result.innerHTML = '<p class="empty">' + esc(radarImportErrorText(err)) + '</p>';
    });
  }

  function openRadarSignal(signalId) {
    if (DEMO) return;
    radarReturnSection = radarSection;
    var content = radarContentEl();
    if (content) content.innerHTML = loadingHtml('Загрузка сигнала…');
    radarGet('/api/radar/signal?id=' + encodeURIComponent(signalId)).then(function (data) {
      radarDetail = data;
      renderRadarDetail();
    }).catch(function () {
      showToast('Сигнал не найден или недоступен');
      if (content) loadRadarSection(radarSection);
    });
  }

  function openRadarSource(signalId) {
    radarGet('/api/radar/signal?id=' + encodeURIComponent(signalId)).then(function (data) {
      var url = data && data.observation && data.observation.url;
      if (!url) {
        showToast('Ссылка на источник не сохранена');
        openRadarSignal(signalId);
        return;
      }
      var win = null;
      try { win = window.open(url, '_blank'); } catch (e) { win = null; }
      if (!win) openRadarSignal(signalId); // клиент MAX не открыл ссылку — показываем деталь со ссылкой
    }).catch(function () {
      showToast('Не удалось загрузить источник');
    });
  }

  function closeRadarDetail() {
    radarDetail = null;
    radarSection = radarReturnSection;
    renderRadar();
  }

  function renderRadarDetail() {
    var d = radarDetail;
    if (!d || !d.signal) { renderRadar(); return; }
    var s = d.signal;
    var html = '<button class="back-btn" data-radar-action="back">← Назад</button>';
    html += radarSignalCardHtml(s);
    var obs = d.observation;
    html += '<div class="radar-card"><div class="radar-section-title">Доказательство</div>';
    if (obs) {
      html += '<div class="radar-rows">' +
        '<div>Источник: <b>' + esc(obs.sourceId || '') + '</b></div>' +
        '<div>Город: ' + esc(obs.city || '—') + '</div>' +
        '<div>Замерено: ' + fmtRadarTime(obs.observedAtMs) + '</div>' +
        (obs.priceKop != null ? '<div>Цена в наблюдении: <b>' + fmtMoneyKop(obs.priceKop) + '</b></div>' : '') +
        (obs.stockKnown != null ? '<div>Наличие известно: ' + (obs.stockKnown ? 'да' + (obs.stockQty != null ? ', остаток ' + esc(obs.stockQty) : '') : 'нет') + '</div>' : '') +
        (obs.proof ? '<div>' + esc(obs.proof) + '</div>' : '') +
        '</div>' +
        (obs.url ? '<div class="radar-actions"><a class="btn btn-ghost" href="' + esc(obs.url) + '" target="_blank" rel="noopener">Открыть источник</a></div>' : '<div class="radar-note">Ссылка на источник не сохранена.</div>');
    } else {
      html += '<div class="radar-note">Наблюдение (доказательство) не найдено — возможно, снимок заменён после сигнала.</div>';
    }
    html += '</div>';
    if (d.ownSku) {
      var o = d.ownSku;
      html += '<div class="radar-card"><div class="radar-section-title">Наша позиция</div>' +
        '<div class="radar-rows"><div>' + esc([o.brand, o.model].filter(Boolean).join(' ')) + '</div>' +
        '<div>SKU: ' + esc(o.skuId || '') + (o.warehouse ? ' • склад: ' + esc(o.warehouse) : '') + '</div>' +
        '<div>Остаток: <b>' + (o.stockQty == null ? '—' : esc(o.stockQty)) + '</b></div>' +
        '</div></div>';
    }
    // Минимум — только если сервер его вернул (директор).
    if (d.minimum != null) {
      html += '<div class="radar-card"><div class="radar-section-title">Минимум</div>' +
        '<div class="radar-rows"><div>Действующий минимум: <b>' + fmtMoneyKop(d.minimum.kop != null ? d.minimum.kop : d.minimum) + '</b></div>' +
        (d.minimum.state ? '<div>Статус: ' + esc(d.minimum.state) + '</div>' : '') +
        '</div><div class="radar-note">Минимум на позицию SKU|склад — только через снапшот 1С; сохранённый минимум действует на весь SKU.</div></div>';
    }
    var hist = d.history || [];
    if (hist.length) {
      html += '<div class="radar-card"><div class="radar-section-title">История решений</div>' +
        hist.map(function (h) {
          return '<div class="radar-rows"><div>' + esc(h.action || '') + ': ' + esc(h.fromStatus || '') + ' → ' + esc(h.toStatus || '') +
            ' • ' + esc(h.by || '') + ' • ' + fmtRadarTime(h.atMs) +
            (h.comment ? '<br>' + esc(h.comment) : '') + '</div></div>';
        }).join('') + '</div>';
    }
    radarView.innerHTML = html;
    window.scrollTo(0, 0);
  }

  function onRadarRecompute() {
    if (radarBusy) return;
    radarBusy = true;
    radarPost('/api/radar/recompute', {}).then(function (res) {
      radarBusy = false;
      showToast(res.duplicate ? 'Пересчитано: новых сигналов нет' : 'Пересчитано: новых сигналов ' + (res.newSignalCount || 0));
      radarSignalsByScope = {};
      loadRadarSection('summary');
    }).catch(function (err) {
      radarBusy = false;
      showToast('Пересчёт не удался: ' + (err && err.message ? err.message : 'ошибка'));
    });
  }

  function onRadarAddRole() {
    var idInput = document.getElementById('radarRoleId');
    var sel = document.getElementById('radarRoleSelect');
    var raw = idInput ? idInput.value.trim() : '';
    var userId = parseInt(raw, 10);
    if (!raw || isNaN(userId) || userId <= 0 || String(userId) !== raw) {
      window.alert('Введите MAX id — целое число, например 368512287.');
      return;
    }
    var role = sel ? sel.value : 'manager';
    radarPost('/api/radar/roles', { userId: userId, role: role }).then(function (res) {
      radarRoles = res.roles;
      showToast(role === 'director' ? 'Добавлен как директор' : 'Добавлен как менеджер');
      renderRadarAccess(radarContentEl());
    }).catch(function (err) {
      showToast('Не удалось добавить: ' + (err && err.message ? err.message : 'ошибка'));
    });
  }

  function onRadarRemoveRole(userId) {
    if (!window.confirm('Убрать пользователя ' + userId + ' из Радара?')) return;
    radarPost('/api/radar/roles', { userId: parseInt(userId, 10), remove: true }).then(function (res) {
      radarRoles = res.roles;
      showToast('Пользователь убран');
      renderRadarAccess(radarContentEl());
    }).catch(function (err) {
      showToast('Не удалось убрать: ' + (err && err.message ? err.message : 'ошибка'));
    });
  }

  // Делегированный клик по вкладке Радар: разделы, карточки, решения,
  // поиск товаров, история, доступ. Отдельных слушателей на каждую
  // карточку нет — контент перерисовывается после каждого действия.
  function onRadarClick(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var itemsTabBtn = t.closest('[data-radar-items-tab]');
    if (itemsTabBtn) {
      radarItemsTab = itemsTabBtn.getAttribute('data-radar-items-tab');
      if (radarItemsTab === 'analog') refreshRadarItemsResults();
      else loadRadarItemHistory();
      return;
    }
    var actBtn = t.closest('[data-radar-action]');
    if (!actBtn) return;
    var action = actBtn.getAttribute('data-radar-action');
    if (action === 'back') { closeRadarDetail(); return; }
    if (action === 'search-items') { searchRadarItems(); return; }
    if (action === 'select-item') {
      radarSelectedSku = actBtn.getAttribute('data-sku');
      radarSelectedWarehouse = actBtn.getAttribute('data-warehouse') || '';
      radarItemsTab = '7';
      loadRadarItemHistory();
      return;
    }
    if (action === 'recompute') { onRadarRecompute(); return; }
    if (action === 'import-1c') { onRadarImport(); return; }
    if (action === 'import-goto-today') { switchRadarSection('today'); return; }
    if (action === 'add-role') { onRadarAddRole(); return; }
    if (action === 'remove-role') { onRadarRemoveRole(actBtn.getAttribute('data-user')); return; }
    var signalId = actBtn.getAttribute('data-signal');
    if (!signalId) return;
    if (action === 'detail') { openRadarSignal(signalId); return; }
    if (action === 'source') { openRadarSource(signalId); return; }
    if (['verified', 'wrong_match', 'escalate', 'snooze'].indexOf(action) !== -1) {
      radarDecision(signalId, parseInt(actBtn.getAttribute('data-version'), 10) || 0, action);
    }
  }

  radarView.addEventListener('click', onRadarClick);

  // UX-overhaul: переключение раздела Радара — по change селекта.
  radarView.addEventListener('change', function (e) {
    var sel = e.target && e.target.closest ? e.target.closest('#radarSectionSelect') : null;
    if (sel) {
      hapticSelection();
      switchRadarSection(sel.value);
    }
  });

  // v25: временно скрытые разделы — прячем их кнопки в таб-баре и пункты
  // «В банк тем» / «В отзывы» в sheet диалога. Сами виды, обработчики
  // и вызовы API не тронуты; showTab() на скрытый раздел ведёт на Посты.
  function applyHiddenSections() {
    Array.prototype.forEach.call(tabsEl.querySelectorAll('.tab'), function (b) {
      if (HIDDEN_SECTIONS.has(b.getAttribute('data-tab'))) b.hidden = true;
    });
    if (addTopicBtn) addTopicBtn.hidden = HIDDEN_SECTIONS.has('topics');
    if (addReviewBtn) addReviewBtn.hidden = HIDDEN_SECTIONS.has('reviews');
  }

  function showTab(name) {
    // v25: скрытый раздел недоступен (кнопки спрятаны, но showTab могут
    // вызвать start_param / ?tab= / старый код) — fallback на Посты.
    if (HIDDEN_SECTIONS.has(name)) name = 'posts';
    tab = name;
    // v3: кнопка «← Каналы сообщений» живёт вне видов вкладок (index.html)
    // и при переключении вкладок оставалась видимой на Отзывах/Банке тем.
    // Прячем здесь; список диалогов (showMsgList) покажет её сам.
    msgHubBackBtn.hidden = true;
    // v9: из детального вида поста вкладки скрыты — при переключении
    // вкладок шапка возвращается (напрямую сюда не попасть, но на всякий случай).
    if (appHeader) appHeader.hidden = false;
    tabsEl.hidden = false;
    Array.prototype.forEach.call(tabsEl.querySelectorAll('.tab'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === name);
    });
    if (name === 'messages') {
      filtersEl.hidden = true;
      if (viewSwitchEl) viewSwitchEl.hidden = true;
      if (createBar) createBar.hidden = true;
      listView.hidden = true;
      calendarView.hidden = true;
      detailView.hidden = true;
      createView.hidden = true;
      radarView.hidden = true;
      topicsView.hidden = true;
      reviewsView.hidden = true;
      // v9: сначала хаб каналов; диалоги ВК — по тапу на карточку.
      // Сообщения грузятся лениво — только когда вкладка открыта впервые,
      // чтобы старт приложения не ждал медленный VK.
      if (!messagesLoaded) loadMessages();
      showMsgHub();
    } else if (name === 'radar') {
      // v10: Радар рынка — третья вкладка. Остальные виды прячутся,
      // контент рендерит showRadar (разделы + данные с Worker).
      filtersEl.hidden = true;
      if (viewSwitchEl) viewSwitchEl.hidden = true;
      if (createBar) createBar.hidden = true;
      listView.hidden = true;
      calendarView.hidden = true;
      detailView.hidden = true;
      createView.hidden = true;
      msgListView.hidden = true;
      msgDetailView.hidden = true;
      msgHubView.hidden = true;
      msgChannelView.hidden = true;
      topicsView.hidden = true;
      reviewsView.hidden = true;
      showRadar();
    } else if (name === 'topics') {
      // v15: Банк тем — четвёртая вкладка (п.5). Данные грузятся
      // заново при каждом заходе: тема могла только что добавиться
      // из диалога.
      filtersEl.hidden = true;
      if (viewSwitchEl) viewSwitchEl.hidden = true;
      if (createBar) createBar.hidden = true;
      listView.hidden = true;
      calendarView.hidden = true;
      detailView.hidden = true;
      createView.hidden = true;
      radarView.hidden = true;
      msgListView.hidden = true;
      msgDetailView.hidden = true;
      msgHubView.hidden = true;
      msgChannelView.hidden = true;
      topicsView.hidden = false;
      reviewsView.hidden = true;
      loadTopicsBank();
    } else if (name === 'reviews') {
      // v17: Отзывы — пятая вкладка (п.6). Данные грузятся
      // заново при каждом заходе: отзыв мог только что добавиться
      // из диалога или утвердиться.
      filtersEl.hidden = true;
      if (viewSwitchEl) viewSwitchEl.hidden = true;
      if (createBar) createBar.hidden = true;
      listView.hidden = true;
      calendarView.hidden = true;
      detailView.hidden = true;
      createView.hidden = true;
      radarView.hidden = true;
      msgListView.hidden = true;
      msgDetailView.hidden = true;
      msgHubView.hidden = true;
      msgChannelView.hidden = true;
      topicsView.hidden = true;
      reviewsView.hidden = false;
      loadReviews();
    } else {
      // v7: вкладки «Создать» больше нет — создание живёт панелью внутри
      // вкладки Посты (openCreatePanel), showList показывает кнопку.
      // v12: видимость фильтров/календаря решает renderPostsView.
      msgListView.hidden = true;
      msgDetailView.hidden = true;
      msgHubView.hidden = true;
      msgChannelView.hidden = true;
      radarView.hidden = true;
      topicsView.hidden = true;
      reviewsView.hidden = true;
      showList();
    }
    // UX-overhaul: счётчик постов — только на вкладке Посты.
    renderCounter();
    window.scrollTo(0, 0);
  }

  // v7: форма конструктора — панель внутри вкладки Посты.
  function openCreatePanel() {
    listView.hidden = true;
    calendarView.hidden = true;
    detailView.hidden = true;
    filtersEl.hidden = true;
    if (viewSwitchEl) viewSwitchEl.hidden = true;
    if (createBar) createBar.hidden = true;
    msgListView.hidden = true;
    msgDetailView.hidden = true;
    radarView.hidden = true;
    topicsView.hidden = true;
    reviewsView.hidden = true;
    createView.hidden = false;
    // v15: чипы «Из вопросов клиентов» — свежие при каждом открытии.
    loadCtorTopics();
    // v16: чипы «Темы сезона» — свежие при каждом открытии.
    loadSeasonChips();
    if (mx && mx.BackButton) mx.BackButton.show();
    // Запомнить скролл списка — вернуться сюда при выходе из панели.
    if (viewMode === 'list') postsScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    window.scrollTo(0, 0);
  }

  /* --- v5: конструктор контента (v7: панель внутри вкладки Посты,
     кнопка «＋ Создать пост»; отдельной вкладки «Создать» больше нет).
     Тема/сценарий 10..2000 знаков, сети (ВК; Instagram — disabled,
     «требует подключения», см. комментарий в index.html), до 10
     картинок-референсов: даунскейл на canvas до 1024 px, JPEG q0.8,
     превью + счётчик n/10. Кнопка → POST /api/constructor-create
     (initData в теле, как /api/decisions). */

  function renderCtorRefs() {
    ctorRefCount.textContent = String(ctorRefs.length);
    ctorPreviews.innerHTML = ctorRefs.map(function (src, i) {
      return '<img class="ctor-thumb" src="' + src + '" alt="Референс ' + (i + 1) + '">';
    }).join('');
    ctorClearRefsBtn.hidden = !ctorRefs.length;
  }

  function downscaleImage(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var maxSide = 1024;
          var scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          var w = Math.max(1, Math.round(img.width * scale));
          var h = Math.max(1, Math.round(img.height * scale));
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.8));
        };
        img.onerror = function () { reject(new Error('не читается картинка: ' + file.name)); };
        img.src = reader.result;
      };
      reader.onerror = function () { reject(new Error('не читается файл: ' + file.name)); };
      reader.readAsDataURL(file);
    });
  }

  function onCtorFiles() {
    var files = Array.prototype.slice.call(ctorFiles.files || []);
    if (!files.length) return;
    var room = 10 - ctorRefs.length;
    if (room <= 0) {
      window.alert('Уже 10 референсов — больше нельзя.');
      ctorFiles.value = '';
      return;
    }
    if (files.length > room) {
      window.alert('Влезет только ' + room + ' из ' + files.length + ' — возьму первые ' + room + '.');
      files = files.slice(0, room);
    }
    ctorFiles.value = '';
    var chain = Promise.resolve();
    files.forEach(function (f) {
      chain = chain.then(function () { return downscaleImage(f); })
        .then(function (dataUrl) { ctorRefs.push(dataUrl); renderCtorRefs(); });
    });
    chain.catch(function (err) {
      window.alert('Референс не добавился: ' + (err && err.message ? err.message : err));
    });
  }

  function onCtorCreate() {
    if (ctorBusy) return;
    var topic = ctorTopic.value.trim();
    if (topic.length < 10) {
      window.alert('Опишите тему подробнее — минимум 10 знаков.');
      ctorTopic.focus();
      return;
    }
    if (topic.length > 2000) {
      window.alert('Тема слишком длинная — до 2000 знаков.');
      return;
    }
    var networks = selectedNetworks(ctorVk, ctorIg);
    if (!networks.length) {
      window.alert('Выберите хотя бы одну соцсеть.');
      return;
    }
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\n' +
        JSON.stringify({ topic: topic.slice(0, 120), networks: networks, refs: ctorRefs.length + ' шт.' }, null, 2));
      return;
    }
    ctorBusy = true;
    ctorCreateBtn.disabled = true;
    hapticImpact();
    setBtnLabel(ctorCreateBtn, 'Отправка…');
    // v15: привязка к теме банка (п.5) — finish-create пометит её used.
    // v17: привязка к отзыву (п.6) — finish-create пометит его used.
    var ctorPayload = { topic: topic, networks: networks, refs: ctorRefs };
    if (ctorSourceTopicId) ctorPayload.source_topic_id = ctorSourceTopicId;
    if (ctorSourceReviewId) ctorPayload.source_review_id = ctorSourceReviewId;
    postToWorker('/api/constructor-create', ctorPayload)
      .then(function (data) {
        showToast('Принял, генерирую черновик…');
        var sentTopic = topic;
        ctorTopic.value = '';
        ctorTopicCount.textContent = '0';
        ctorRefs = [];
        renderCtorRefs();
        clearCtorSource();
        // v7: форма закрывается, вверху списка — заглушка «⏳ Генерируется…»;
        // опрос /api/posts (раз в 15 сек) заменит её реальным черновиком,
        // как только он появится. loadPosts() тут не зовём — он стёр бы
        // заглушку лоадером «Загрузка постов…».
        pendingDraft = {
          topic: sentTopic.length > 120 ? sentTopic.slice(0, 120) + '…' : sentTopic,
          knownNos: posts.map(function (p) { return p.no; }),
          startedAt: Date.now(),
          delayed: false
        };
        startPendingPoll();
        showList();
      })
      .catch(function (err) {
        window.alert('Не создано: ' + (err && err.message ? err.message : err));
      })
      .then(function () {
        ctorBusy = false;
        ctorCreateBtn.disabled = false;
        setBtnLabel(ctorCreateBtn, 'Создать черновик');
      });
  }

  /* --- Банк тем из вопросов клиентов (п.5 плана max-bot-features-7, v15).
     Раздел «Банк тем» (четвёртая вкладка): список с фильтром
     Новые / Использованные / Отклонённые, «Создать пост» — переход
     в конструктор с подставленной темой; «Отклонить» — только Юрий
     (кнопка только у него, сервер проверяет сам). В конструкторе —
     чипы «Из вопросов клиентов» + счётчик новых тем; тап подставляет
     текст в поле topic (черновик сам не создаётся). В банке нет имени
     клиента — только текст вопроса. */
  function topicsGet(path) {
    return fetch(BACKEND_URL + path, {
      cache: 'no-store',
      headers: initDataHeaders()
    })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        if (!res.data || !Array.isArray(res.data.topics)) {
          throw new Error((res.data && res.data.error) || ('HTTP ' + res.status));
        }
        // R-01: запоминаем версию документа для следующих POST.
        if (Number.isInteger(res.data.version) && res.data.version >= 0) {
          topicsVersion = res.data.version;
        }
        return res.data;
      });
  }

  function fmtTopicDate(t) {
    var s = t.source_date || t.created_at || '';
    return s ? String(s).slice(0, 10) : '';
  }

  function topicStatusBadge(t) {
    if (t.status === 'used') {
      return '<span class="badge st-approved">использован' +
        (t.used_post_no ? ' в № ' + esc(t.used_post_no) : '') + '</span>';
    }
    if (t.status === 'rejected') return '<span class="badge st-review">отклонён</span>';
    return '<span class="badge st-pending">новая</span>';
  }

  function loadTopicsBank() {
    if (DEMO) {
      topics = [];
      topicsLoaded = true;
      renderTopicsBank();
      return;
    }
    topicsView.innerHTML = loadingHtml('Загрузка банка тем…');
    topicsGet('/api/topics-bank')
      .then(function (data) {
        topics = data.topics || [];
        topicsLoaded = true;
        renderTopicsBank();
      })
      .catch(function () {
        topicsView.innerHTML = '<p class="empty">Не удалось загрузить банк тем. Откройте вкладку ещё раз.</p>';
      });
  }

  function renderTopicsBank() {
    var counts = { new: 0, used: 0, rejected: 0 };
    topics.forEach(function (t) { if (counts[t.status] !== undefined) counts[t.status]++; });
    var chips = [['new', 'Новые'], ['used', 'Использованные'], ['rejected', 'Отклонённые']].map(function (f) {
      return '<button data-topics-filter="' + f[0] + '" class="chip' +
        (topicsFilter === f[0] ? ' active' : '') + '">' + f[1] + ' (' + counts[f[0]] + ')</button>';
    }).join('');
    var shown = topics.filter(function (t) { return t.status === topicsFilter; });
    var list = shown.length ? shown.map(function (t) {
      return '<article class="post-card topic-card">' +
        '<div class="post-info">' +
        '<div class="post-title topic-text">' + esc(t.text) + '</div>' +
        '<div class="post-meta">' + (t.source_name ? 'От: ' + esc(t.source_name) + ' • ' : '') + esc(fmtTopicDate(t)) + ' • добавил: ' + esc(t.created_by || '') + '</div>' +
        topicStatusBadge(t) +
        '<div class="topic-actions">' +
        (t.status === 'new'
          ? '<button class="btn btn-approve" data-topic-create="' + esc(t.id) + '">Создать пост</button>' : '') +
        (t.status === 'new' && isYuri()
          ? ' <button class="btn btn-ghost" data-topic-reject="' + esc(t.id) + '">Отклонить</button>' : '') +
        '</div>' +
        '</div></article>';
    }).join('') : emptyStateHtml('В этой группе тем пока нет',
      'Темы добавляются из диалогов: менеджер отмечает вопрос клиента кнопкой «В банк тем», а Юрий отклоняет неподходящие.',
      '<button class="btn btn-ghost" data-goto-messages>' + icon('dialogs') + ' Открыть диалоги</button>');
    topicsView.innerHTML = '<div class="filters">' + chips + '</div>' + list;
  }

  function onTopicReject(id) {
    if (!window.confirm('Отклонить тему? Она уйдёт из новых и не попадёт в посты.')) return;
    postToWorker('/api/topics-bank/' + encodeURIComponent(id),
      withDocVersion({ status: 'rejected' }, topicsVersion))
      .then(function () {
        showToast('Тема отклонена');
        loadTopicsBank();
      })
      .catch(function (err) {
        if (!handleDocConflict(err, refreshTopicsVersion, 'банк тем')) {
          window.alert('Не отклонено: ' + (err && err.message ? err.message : err));
        }
      });
  }

  // Привязка конструктора к теме банка: текст — в поле topic,
  // id — в source_topic_id при создании черновика.
  function setCtorTopicFromBank(id, text) {
    ctorSourceTopicId = id;
    ctorSourceReviewId = null;
    ctorTopic.value = text;
    ctorTopicCount.textContent = String(text.length);
    if (ctorTopicSourceLabel) ctorTopicSourceLabel.textContent =
      'Тема из банка тем — после создания черновика она будет помечена использованной.';
    ctorTopicSource.hidden = false;
  }

  // Привязка конструктора к отзыву: тема «Отзыв: <текст>» (+ имя,
  // только с согласия — buildReviewTopicJS, зеркало Worker),
  // id — в source_review_id при создании черновика.
  function setCtorReviewFromBank(id, review) {
    ctorSourceReviewId = id;
    ctorSourceTopicId = null;
    var text = buildReviewTopicJS(review);
    ctorTopic.value = text;
    ctorTopicCount.textContent = String(text.length);
    if (ctorTopicSourceLabel) ctorTopicSourceLabel.textContent =
      'Отзыв — после создания черновика он будет помечен использованным.';
    ctorTopicSource.hidden = false;
  }

  function clearCtorSource() {
    ctorSourceTopicId = null;
    ctorSourceReviewId = null;
    if (ctorTopicSource) ctorTopicSource.hidden = true;
  }

  function onTopicCreate(id) {
    var t = null;
    for (var i = 0; i < topics.length; i++) {
      if (topics[i].id === id) { t = topics[i]; break; }
    }
    if (!t && ctorTopicsNew.length) {
      for (var j = 0; j < ctorTopicsNew.length; j++) {
        if (ctorTopicsNew[j].id === id) { t = ctorTopicsNew[j]; break; }
      }
    }
    if (!t) return;
    setCtorTopicFromBank(t.id, t.text);
    showTab('posts');
    openCreatePanel();
  }

  // Чипы «Из вопросов клиентов» в конструкторе: новые темы банка.
  // Тап подставляет текст в поле topic (черновик сам не создаётся).
  function loadCtorTopics() {
    if (DEMO) {
      ctorTopicsNewCount.textContent = '0';
      ctorTopicChips.innerHTML = '<p class="empty">В демо-режиме банк тем недоступен.</p>';
      return;
    }
    topicsGet('/api/topics-bank?status=new')
      .then(function (data) {
        ctorTopicsNew = data.topics || [];
        ctorTopicsNewCount.textContent = String(ctorTopicsNew.length);
        if (!ctorTopicsNew.length) {
          ctorTopicChips.innerHTML = '<p class="empty">Новых тем пока нет — добавьте вопрос из диалога кнопкой «＋ В банк тем».</p>';
          return;
        }
        ctorTopicChips.innerHTML = ctorTopicsNew.slice(0, 8).map(function (t) {
          var short = t.text.length > 80 ? t.text.slice(0, 80) + '…' : t.text;
          return '<button class="chip ctor-topic-chip" data-ctor-topic="' + esc(t.id) + '">' + esc(short) + '</button>';
        }).join('');
      })
      .catch(function () {
        ctorTopicsNewCount.textContent = '…';
        ctorTopicChips.innerHTML = '<p class="empty">Не удалось загрузить темы.</p>';
      });
  }

  function onCtorTopicChip(id) {
    var t = null;
    for (var i = 0; i < ctorTopicsNew.length; i++) {
      if (ctorTopicsNew[i].id === id) { t = ctorTopicsNew[i]; break; }
    }
    if (!t) return;
    setCtorTopicFromBank(t.id, t.text);
    ctorTopic.focus();
  }

  /* --- Темы сезона в конструкторе (п.4 плана max-bot-features-7, v16).
     Чипы — из статичного season.json (без Worker/KV); погода — напрямую
     из Open-Meteo (client-side fetch, без ключа). Тап подставляет тему
     в поле topic (черновик сам не создаётся); привязка к банку тем
     снимается. Погода — только подсказка для темы: температуру в текст
     поста не пишем. Без интернета/при ошибке погоды — только месячные
     чипы; при ошибке season.json — пустое состояние, конструктор жив. */
  function loadSeasonChips() {
    if (typeof Season === 'undefined') {
      ctorSeasonMonth.textContent = '…';
      ctorSeasonChips.innerHTML = '<p class="empty">Темы сезона недоступны.</p>';
      return;
    }
    ctorSeasonMonth.textContent = '…';
    ctorSeasonHint.hidden = true;
    fetch('season.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        seasonData = data;
        renderSeasonChips('none');
        // Погода — best-effort: ошибка не трогает месячные чипы.
        return fetch(Season.openMeteoUrl(), { cache: 'no-store' })
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
          .then(function (wx) {
            var kind = Season.weatherKind(Season.parseOpenMeteo(wx));
            if (kind !== 'none') renderSeasonChips(kind);
          })
          .catch(function () { /* без погоды — только месячные чипы */ });
      })
      .catch(function () {
        ctorSeasonMonth.textContent = '…';
        ctorSeasonChips.innerHTML = '<p class="empty">Не удалось загрузить темы сезона.</p>';
      });
  }

  function renderSeasonChips(kind) {
    var month = Season.monthNumber(new Date());
    var entry = Season.entryForMonth(seasonData, month);
    ctorSeasonMonth.textContent = entry ? entry.name : '…';
    var chips = Season.chipsFor(seasonData, month, kind);
    seasonChipsNow = chips;
    var hint = kind !== 'none' && seasonData.weather && seasonData.weather[kind];
    if (hint) {
      ctorSeasonHint.textContent = Season.weatherEmoji(kind) + ' ' + hint.label;
      ctorSeasonHint.hidden = false;
    } else {
      ctorSeasonHint.hidden = true;
    }
    if (!chips.length) {
      ctorSeasonChips.innerHTML = '<p class="empty">Тем сезона на этот месяц пока нет.</p>';
      return;
    }
    ctorSeasonChips.innerHTML = chips.map(function (c, i) {
      return '<button class="chip ctor-topic-chip" data-season-topic="' + i + '">' + esc(c.text) + '</button>';
    }).join('');
  }

  function onSeasonChip(i) {
    var c = seasonChipsNow[i];
    if (!c) return;
    clearCtorSource(); // снять привязку к банку тем, если была
    ctorTopic.value = c.text;
    ctorTopicCount.textContent = String(c.text.length);
    ctorTopic.focus();
  }

  /* --- Добавление вопроса в банк тем из диалога (п.5, v15).
     Берёт текст последнего входящего сообщения; менеджер правит
     текст перед добавлением (поле редактирования). В банк идёт
     только текст вопроса — без имени, адреса, телефона. Банк не
     заменяет ответ клиенту: на вопрос отвечают в диалоге как обычно. */
  function lastIncomingMessage() {
    var msgs = (currentConv && currentConv.messages) || [];
    for (var i = msgs.length - 1; i >= 0; i--) {
      if (!msgs[i].out && (msgs[i].text || '').trim()) return msgs[i];
    }
    return null;
  }

  function onAddTopicOpen() {
    if (!currentConv) return;
    var m = lastIncomingMessage();
    if (!m) {
      window.alert('В диалоге нет входящего сообщения с текстом — добавить нечего.');
      return;
    }
    addTopicText.value = (m.text || '').trim();
    addTopicBox.hidden = false;
    addTopicText.focus();
  }

  function onAddTopicSend() {
    if (!currentConv || topicBusy) return;
    var m = lastIncomingMessage();
    if (!m) {
      window.alert('Сообщение для привязки не найдено — откройте диалог ещё раз.');
      return;
    }
    var text = addTopicText.value.trim();
    if (text.length < 10) {
      window.alert('Текст вопроса — минимум 10 знаков.');
      addTopicText.focus();
      return;
    }
    if (text.length > 2000) {
      window.alert('Текст слишком длинный — до 2000 знаков.');
      return;
    }
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\n' +
        JSON.stringify({ peer_id: currentConv.peer_id, message_id: m.id, text: text.slice(0, 120), source_name: currentConv.name || '' }, null, 2));
      return;
    }
    topicBusy = true;
    sendTopicBtn.disabled = true;
    postToWorker('/api/topics-bank', withDocVersion({
      peer_id: currentConv.peer_id,
      message_id: m.id,
      text: text,
      source_name: currentConv.name || '',
      source_date: m.date ? new Date(m.date * 1000).toISOString() : ''
    }, topicsVersion))
      .then(function (data) {
        addTopicBox.hidden = true;
        addTopicText.value = '';
        topicsLoaded = false; // банк перечитается при следующем заходе
        refreshTopicsVersion(); // R-01: сервер поднял версию — обновить хранимую
        showToast(data.duplicate ? 'Этот вопрос уже в банке тем' : 'Добавлено в банк тем');
      })
      .catch(function (err) {
        // R-01: при 409 текст в addTopicText НЕ стирается, ящик не
        // закрывается — пользователь обновляет данные и повторяет.
        if (!handleDocConflict(err, refreshTopicsVersion, 'банк тем')) {
          window.alert('Не добавлено: ' + (err && err.message ? err.message : err));
        }
      })
      .then(function () {
        topicBusy = false;
        sendTopicBtn.disabled = false;
      });
  }

  /* --- Отзывы клиентов → посты (п.6 плана max-bot-features-7, v17).
     Раздел «Отзывы» (пятая вкладка): список с фильтром
     Новые / Утверждённые / Использованные / Отклонённые + форма
     добавления (автор, текст дословно, источник, согласие на имя).
     «Создать пост» — только у утверждённых отзывов: переход
     в конструктор с темой «Отзыв: <текст>» (+ имя, только с согласия).
     «Утвердить» — только Юрий, «Отклонить» — Юрий или директор
     (кнопки только у них, сервер проверяет сам). Негативный отзыв —
     rejected с пометкой note, но хранится. Никакой авто-рассылки
     клиентам с просьбой оставить отзыв — сбор только вручную. */
  function buildReviewTopicJS(review) {
    // Зеркало Worker buildReviewTopic: без согласия имя клиента
    // не подставляется; итог — не длиннее 2000 знаков.
    var text = String((review && review.text) || '').trim();
    var author = (review && review.consent && typeof review.author === 'string')
      ? review.author.trim() : '';
    var suffix = author ? ' — ' + author : '';
    var maxText = Math.max(0, 2000 - 'Отзыв: '.length - suffix.length);
    var clipped = text.length > maxText ? text.slice(0, maxText) : text;
    return 'Отзыв: ' + clipped + suffix;
  }

  var REVIEW_SOURCE_LABELS = { vk: 'ВК', phone: 'Телефон', shop: 'В магазине', other: 'Другое' };

  function reviewsGet(path) {
    return fetch(BACKEND_URL + path, {
      cache: 'no-store',
      headers: initDataHeaders()
    })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        if (!res.data || !Array.isArray(res.data.reviews)) {
          throw new Error((res.data && res.data.error) || ('HTTP ' + res.status));
        }
        // R-01: запоминаем версию документа для следующих POST.
        if (Number.isInteger(res.data.version) && res.data.version >= 0) {
          reviewsVersion = res.data.version;
        }
        return res.data;
      });
  }

  function fmtReviewDate(r) {
    var s = r.date || r.created_at || '';
    return s ? String(s).slice(0, 10) : '';
  }

  function reviewStatusBadge(r) {
    if (r.status === 'used') {
      return '<span class="badge st-approved">использован' +
        (r.used_post_no ? ' в № ' + esc(r.used_post_no) : '') + '</span>';
    }
    if (r.status === 'approved') return '<span class="badge st-approved">утверждён</span>';
    if (r.status === 'rejected') return '<span class="badge st-review">отклонён</span>';
    return '<span class="badge st-pending">новый</span>';
  }

  function loadReviews() {
    if (DEMO) {
      reviews = [];
      reviewsLoaded = true;
      renderReviews();
      return;
    }
    reviewsView.innerHTML = loadingHtml('Загрузка отзывов…');
    reviewsGet('/api/reviews')
      .then(function (data) {
        reviews = data.reviews || [];
        reviewsLoaded = true;
        renderReviews();
      })
      .catch(function () {
        reviewsView.innerHTML = '<p class="empty">Не удалось загрузить отзывы. Откройте вкладку ещё раз.</p>';
      });
  }

  function renderReviews() {
    var counts = { new: 0, approved: 0, used: 0, rejected: 0 };
    reviews.forEach(function (r) { if (counts[r.status] !== undefined) counts[r.status]++; });
    var chips = [['new', 'Новые'], ['approved', 'Утверждённые'], ['used', 'Использованные'], ['rejected', 'Отклонённые']].map(function (f) {
      return '<button data-reviews-filter="' + f[0] + '" class="chip' +
        (reviewsFilter === f[0] ? ' active' : '') + '">' + f[1] + ' (' + counts[f[0]] + ')</button>';
    }).join('');
    // UX-overhaul: форма добавления — за кнопкой (панель скрыта по
    // умолчанию); порядок: кнопка → фильтры → список.
    var form = '<div class="toolbar"><button class="btn btn-approve" data-review-add-toggle>' + icon('plus') + ' Добавить отзыв</button></div>' +
      '<div id="reviewAddForm" class="revise-box" hidden>' +
      '<label for="reviewAuthor">Автор отзыва</label>' +
      '<input id="reviewAuthor" type="text" maxlength="200" placeholder="Имя клиента…">' +
      '<label for="reviewText">Текст отзыва — дословно, без приукрашивания</label>' +
      '<textarea id="reviewText" rows="4" placeholder="Текст отзыва клиента…"></textarea>' +
      '<label for="reviewSource">Источник</label>' +
      '<select id="reviewSource">' +
      '<option value="vk">ВК</option><option value="phone">Телефон</option>' +
      '<option value="shop">В магазине</option><option value="other" selected>Другое</option>' +
      '</select>' +
      '<label><input type="checkbox" id="reviewConsent"> Клиент согласен, что его имя будет в посте</label>' +
      '<p class="create-hint">Без галочки согласия имя клиента в черновик не подставляется. Отзыв попадёт в посты только после утверждения Юрием.</p>' +
      '<button class="btn btn-approve" data-review-add>Добавить отзыв</button>' +
      '</div>';
    var shown = reviews.filter(function (r) { return r.status === reviewsFilter; });
    var list = shown.length ? shown.map(function (r) {
      var consentNote = r.consent
        ? 'имя — с согласия'
        : 'без согласия — имя не пойдёт в пост';
      return '<article class="post-card topic-card">' +
        '<div class="post-info">' +
        '<div class="post-title topic-text">' + esc(r.text) + '</div>' +
        '<div class="post-meta">' + esc(r.author || '') + ' • ' +
        esc(REVIEW_SOURCE_LABELS[r.source] || r.source || '') + ' • ' +
        esc(fmtReviewDate(r)) + ' • добавил: ' + esc(r.added_by || '') + '</div>' +
        '<div class="post-meta">' + esc(consentNote) +
        (r.note ? ' • пометка: ' + esc(r.note) : '') + '</div>' +
        reviewStatusBadge(r) +
        '<div class="topic-actions">' +
        (r.status === 'approved'
          ? '<button class="btn btn-approve" data-review-create="' + esc(r.id) + '">Создать пост</button>' : '') +
        (r.status === 'new' && isYuri()
          ? ' <button class="btn btn-approve" data-review-approve="' + esc(r.id) + '">Утвердить</button>' : '') +
        (r.status === 'new' && (isYuri() || isDirector())
          ? ' <button class="btn btn-ghost" data-review-reject="' + esc(r.id) + '">Отклонить</button>' : '') +
        ((r.status === 'new' || r.status === 'approved') && !r.consent
          ? ' <button class="btn btn-ghost" data-review-consent="' + esc(r.id) + '">✓ Есть согласие на имя</button>' : '') +
        '</div>' +
        '</div></article>';
    }).join('') : '<p class="empty">В этой группе отзывов пока нет.</p>';
    reviewsView.innerHTML = form + '<div class="filters">' + chips + '</div>' + list;
  }

  function onReviewAdd() {
    if (reviewBusy) return;
    var authorEl = document.getElementById('reviewAuthor');
    var textEl = document.getElementById('reviewText');
    var sourceEl = document.getElementById('reviewSource');
    var consentEl = document.getElementById('reviewConsent');
    if (!authorEl || !textEl) return;
    var author = authorEl.value.trim();
    var text = textEl.value.trim();
    if (!author) {
      window.alert('Укажите автора отзыва.');
      authorEl.focus();
      return;
    }
    if (text.length < 10) {
      window.alert('Текст отзыва — минимум 10 знаков.');
      textEl.focus();
      return;
    }
    if (text.length > 2000) {
      window.alert('Текст слишком длинный — до 2000 знаков.');
      return;
    }
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\n' +
        JSON.stringify({ author: author, text: text.slice(0, 120),
          source: sourceEl ? sourceEl.value : 'other',
          consent: !!(consentEl && consentEl.checked) }, null, 2));
      return;
    }
    reviewBusy = true;
    postToWorker('/api/reviews', withDocVersion({
      author: author,
      text: text,
      source: sourceEl ? sourceEl.value : 'other',
      consent: !!(consentEl && consentEl.checked)
    }, reviewsVersion))
      .then(function () {
        showToast('Отзыв добавлен');
        loadReviews();
      })
      .catch(function (err) {
        // R-01: при 409 форма не очищается — текст и автор сохранены.
        if (!handleDocConflict(err, refreshReviewsVersion, 'отзывы')) {
          window.alert('Не добавлено: ' + (err && err.message ? err.message : err));
        }
      })
      .then(function () { reviewBusy = false; });
  }

  function onReviewApprove(id) {
    if (!window.confirm('Утвердить отзыв? После этого из него можно будет создать черновик поста.')) return;
    postToWorker('/api/reviews/' + encodeURIComponent(id),
      withDocVersion({ status: 'approved' }, reviewsVersion))
      .then(function () {
        showToast('Отзыв утверждён');
        loadReviews();
      })
      .catch(function (err) {
        if (!handleDocConflict(err, refreshReviewsVersion, 'отзывы')) {
          window.alert('Не утверждено: ' + (err && err.message ? err.message : err));
        }
      });
  }

  function onReviewReject(id) {
    if (!window.confirm('Отклонить отзыв? Негативные отзывы хранятся для работы над ошибками и не идут в посты.')) return;
    var note = '';
    if (typeof window.prompt === 'function') {
      try {
        var v = window.prompt('Пометка для отклонённого отзыва (необязательно): например, «негативный — работа над ошибками»', '');
        if (v === null) return;
        note = v;
      } catch (e) { note = ''; }
    }
    var payload = withDocVersion({ status: 'rejected' }, reviewsVersion);
    if (note.trim()) payload.note = note.trim();
    postToWorker('/api/reviews/' + encodeURIComponent(id), payload)
      .then(function () {
        showToast('Отзыв отклонён');
        loadReviews();
      })
      .catch(function (err) {
        if (!handleDocConflict(err, refreshReviewsVersion, 'отзывы')) {
          window.alert('Не отклонено: ' + (err && err.message ? err.message : err));
        }
      });
  }

  function onReviewConsent(id) {
    postToWorker('/api/reviews/' + encodeURIComponent(id),
      withDocVersion({ consent: true }, reviewsVersion))
      .then(function () {
        showToast('Согласие на имя отмечено');
        loadReviews();
      })
      .catch(function (err) {
        if (!handleDocConflict(err, refreshReviewsVersion, 'отзывы')) {
          window.alert('Не отмечено: ' + (err && err.message ? err.message : err));
        }
      });
  }

  function onReviewCreate(id) {
    var r = null;
    for (var i = 0; i < reviews.length; i++) {
      if (reviews[i].id === id) { r = reviews[i]; break; }
    }
    if (!r) return;
    setCtorReviewFromBank(r.id, r);
    showTab('posts');
    openCreatePanel();
  }

  /* --- Добавление отзыва из диалога (п.6, v17).
     Берёт текст последнего входящего сообщения — дословно, автор —
     имя клиента из диалога; менеджер правит перед сохранением.
     Галочка согласия — только если клиент согласился, что его имя
     будет в посте. Источник — ВК. Отзыв не заменяет ответ клиенту:
     на сообщение отвечают в диалоге как обычно. */
  function onAddReviewOpen() {
    if (!currentConv) return;
    var m = lastIncomingMessage();
    if (!m) {
      window.alert('В диалоге нет входящего сообщения с текстом — добавить нечего.');
      return;
    }
    addReviewAuthor.value = currentConv.name || '';
    addReviewText.value = (m.text || '').trim();
    if (addReviewConsent) addReviewConsent.checked = false;
    addReviewBox.hidden = false;
    addReviewText.focus();
  }

  function onAddReviewSend() {
    if (!currentConv || reviewBusy) return;
    var author = addReviewAuthor.value.trim();
    var text = addReviewText.value.trim();
    if (!author) {
      window.alert('Укажите автора отзыва.');
      addReviewAuthor.focus();
      return;
    }
    if (text.length < 10) {
      window.alert('Текст отзыва — минимум 10 знаков.');
      addReviewText.focus();
      return;
    }
    if (text.length > 2000) {
      window.alert('Текст слишком длинный — до 2000 знаков.');
      return;
    }
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\n' +
        JSON.stringify({ author: author, text: text.slice(0, 120),
          source: 'vk', consent: !!(addReviewConsent && addReviewConsent.checked) }, null, 2));
      return;
    }
    reviewBusy = true;
    sendReviewBtn.disabled = true;
    postToWorker('/api/reviews', withDocVersion({
      author: author,
      text: text,
      source: 'vk',
      consent: !!(addReviewConsent && addReviewConsent.checked)
    }, reviewsVersion))
      .then(function () {
        addReviewBox.hidden = true;
        addReviewAuthor.value = '';
        addReviewText.value = '';
        if (addReviewConsent) addReviewConsent.checked = false;
        reviewsLoaded = false; // отзывы перечитаются при следующем заходе
        refreshReviewsVersion(); // R-01: сервер поднял версию — обновить хранимую
        showToast('Отзыв добавлен');
      })
      .catch(function (err) {
        // R-01: при 409 текст в addReviewText НЕ стирается, ящик не
        // закрывается — пользователь обновляет данные и повторяет.
        if (!handleDocConflict(err, refreshReviewsVersion, 'отзывы')) {
          window.alert('Не добавлено: ' + (err && err.message ? err.message : err));
        }
      })
      .then(function () {
        reviewBusy = false;
        sendReviewBtn.disabled = false;
      });
  }

  /* --- Поиск по каталогу сайта (п.7, v18).
     GET /api/catalog-search?q= (индекс catalog-index.json в KV).
     Результаты — название + ссылка; тап по названию вставляет URL
     в поле ответа (текст ответа менеджер дописывает сам, ничего
     не отправляется). Ссылка рядом — открыть карточку в новой
     вкладке для проверки. Цен и остатков в выдаче нет. */
  function catalogGet(q) {
    return fetch(BACKEND_URL + '/api/catalog-search?q=' + encodeURIComponent(q), {
      cache: 'no-store',
      headers: initDataHeaders()
    })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
      .then(function (res) {
        if (!res.data || !Array.isArray(res.data.results)) {
          throw new Error((res.data && res.data.error) || ('HTTP ' + res.status));
        }
        return res.data;
      });
  }

  function onCatalogSearchOpen() {
    if (!currentConv) return;
    catalogSearchBox.hidden = false;
    catalogSearchInput.focus();
  }

  function renderCatalogResults(data) {
    if (data.indexed === false) {
      catalogSearchResults.innerHTML = '<p class="empty">Каталог ещё не загружен — индекс обновляется раз в неделю. Попробуйте позже.</p>';
      return;
    }
    if (!data.results.length) {
      catalogSearchResults.innerHTML = '<p class="empty">Ничего не найдено — попробуйте другое название или модель.</p>';
      return;
    }
    catalogSearchResults.innerHTML = data.results.map(function (r) {
      return '<div class="catalog-result">' +
        '<button class="catalog-name" data-catalog-url="' + esc(r.url) + '">' + esc(r.name) + '</button>' +
        '<a class="catalog-url" href="' + esc(r.url) + '" target="_blank" rel="noopener">Открыть карточку ↗</a>' +
        '</div>';
    }).join('');
  }

  function onCatalogSearchGo() {
    if (!currentConv || catalogBusy) return;
    var q = catalogSearchInput.value.trim();
    if (q.length < 2) {
      window.alert('Запрос — минимум 2 знака.');
      catalogSearchInput.focus();
      return;
    }
    if (DEMO) {
      window.alert('Демо-режим. Worker получил бы:\\n' +
        JSON.stringify({ q: q }, null, 2));
      return;
    }
    catalogBusy = true;
    catalogSearchGoBtn.disabled = true;
    catalogSearchResults.innerHTML = loadingHtml('Идёт поиск…');
    catalogGet(q)
      .then(function (data) {
        renderCatalogResults(data);
      })
      .catch(function (err) {
        catalogSearchResults.innerHTML = '<p class="empty">Не удалось найти: ' +
          esc(err && err.message ? err.message : err) + '</p>';
      })
      .then(function () {
        catalogBusy = false;
        catalogSearchGoBtn.disabled = false;
      });
  }

  function onCatalogResultInsert(url) {
    if (!url) return;
    var cur = replyInput.value;
    replyInput.value = cur.trim() ? cur.replace(/\s+$/, '') + '\n' + url : url;
    catalogSearchBox.hidden = true;
    catalogSearchInput.value = '';
    catalogSearchResults.innerHTML = '';
    replyInput.focus();
    showToast('Ссылка вставлена — допишите текст ответа');
  }

  function goBack() {
    if (tab === 'radar') {
      // v10: из детали сигнала — в раздел Радара, из раздела — на Посты.
      if (radarDetail) closeRadarDetail();
      else showTab('posts');
      return;
    }
    if (tab === 'topics') {
      // v15: из Банка тем — на Посты.
      showTab('posts');
      return;
    }
    if (tab === 'reviews') {
      // v17: из Отзывов — на Посты.
      showTab('posts');
      return;
    }
    if (tab === 'messages') {
      // v9: диалог → список ВК → хаб каналов → вкладка Посты.
      if (msgView === 'vk-detail') showMsgList();
      else if (msgView === 'vk' || msgView === 'channel') showMsgHub();
      else showTab('posts');
    }
    else showList(); // вкладка Посты: и из панели создания, и из карточки — в список
  }

  filtersEl.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-filter]');
    if (!btn) return;
    filter = btn.getAttribute('data-filter');
    Array.prototype.forEach.call(filtersEl.querySelectorAll('.chip'), function (c) {
      c.classList.toggle('active', c === btn);
    });
    renderList();
  });

  // v12: переключатель «Список / Календарь» внутри вкладки Посты.
  // UX-overhaul: сегмент-контрол вместо двух больших пилюль.
  if (viewSwitchEl) viewSwitchEl.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-view]');
    if (!btn) return;
    viewMode = btn.getAttribute('data-view');
    Array.prototype.forEach.call(viewSwitchEl.querySelectorAll('.segmented-btn'), function (c) {
      c.classList.toggle('active', c === btn);
    });
    hapticSelection();
    renderPostsView();
  });

  // v12: клики внутри календаря — режим, навигация по неделям в режиме
  // «По датам» или открытие поста. Неделя плана — change селекта ниже.
  if (calendarView) calendarView.addEventListener('click', function (e) {
    var modeBtn = e.target.closest('[data-cal-mode]');
    if (modeBtn) {
      calMode = modeBtn.getAttribute('data-cal-mode');
      hapticSelection();
      renderCalendar();
      return;
    }
    var navBtn = e.target.closest('[data-date-week]');
    if (navBtn) {
      var start = dateWeekStart || mondayOfWeek(new Date());
      dateWeekStart = addDays(start, navBtn.getAttribute('data-date-week') === 'prev' ? -7 : 7);
      hapticSelection();
      renderCalendar();
      return;
    }
    var card = e.target.closest('[data-no]');
    if (card) openPost(card.getAttribute('data-no'));
  });

  // UX-overhaul: неделя плана — селект вместо 4 чипов.
  if (calendarView) calendarView.addEventListener('change', function (e) {
    var sel = e.target && e.target.closest ? e.target.closest('#calWeekSelect') : null;
    if (sel) {
      calWeek = parseInt(sel.value, 10) || 1;
      hapticSelection();
      renderCalendar();
    }
  });

  tabsEl.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-tab]');
    if (!btn) return;
    hapticSelection();
    showTab(btn.getAttribute('data-tab'));
  });

  backBtn.addEventListener('click', showList);
  msgBackBtn.addEventListener('click', showMsgList);
  msgHubBackBtn.addEventListener('click', showMsgHub);
  msgChannelBackBtn.addEventListener('click', showMsgHub);
  approveBtn.addEventListener('click', onApprove);
  // UX-overhaul: «Ещё» — bottom sheet со вторичными действиями поста.
  var moreBtn = document.getElementById('moreBtn');
  if (moreBtn) moreBtn.addEventListener('click', function () { openSheet('postSheet'); });
  var msgMoreBtn = document.getElementById('msgMoreBtn');
  if (msgMoreBtn) msgMoreBtn.addEventListener('click', function () { openSheet('msgSheet'); });
  // UX-overhaul: закрытие sheet — по backdrop, кнопке закрытия и после
  // выбора действия (обработчик самой кнопки срабатывает первым —
  // target, затем всплытие до .sheet).
  Array.prototype.forEach.call(document.querySelectorAll('.sheet'), function (sheet) {
    sheet.addEventListener('click', function (e) {
      if (e.target.closest('[data-sheet-close]') || e.target.closest('.sheet-action')) {
        sheet.hidden = true;
      }
    });
  });
  imageBtn.addEventListener('click', onImage);
  sendImageBtn.addEventListener('click', onSendImage);
  regenTextBtn.addEventListener('click', onRegenText);
  sendRegenTextBtn.addEventListener('click', onSendRegenText);
  cancelRegenTextBtn.addEventListener('click', function () {
    regenTextBox.hidden = true;
    regenTextCommentInput.value = '';
  });
  scheduleBtn.addEventListener('click', onSchedule);
  rescheduleBtn.addEventListener('click', onSchedule);
  unscheduleBtn.addEventListener('click', onUnschedule);
  publishNowBtn.addEventListener('click', onPublishNow);
  ctorTopic.addEventListener('input', function () {
    ctorTopicCount.textContent = String(ctorTopic.value.length);
  });
  ctorFiles.addEventListener('change', onCtorFiles);
  ctorClearRefsBtn.addEventListener('click', function () {
    ctorRefs = [];
    renderCtorRefs();
  });
  ctorCreateBtn.addEventListener('click', onCtorCreate);
  // v7: панель создания — внутри вкладки Посты.
  // v15: свежий вход в конструктор — без привязки к теме банка.
  openCreateBtn.addEventListener('click', function () { clearCtorSource(); openCreatePanel(); });
  createBackBtn.addEventListener('click', showList);
  // v15: Банк тем — клики по фильтрам, «Создать пост», «Отклонить».
  // UX-overhaul: пустое состояние — кнопка-ссылка на Диалоги.
  topicsView.addEventListener('click', function (e) {
    var filterBtn = e.target.closest('[data-topics-filter]');
    if (filterBtn) {
      topicsFilter = filterBtn.getAttribute('data-topics-filter');
      renderTopicsBank();
      return;
    }
    var gotoBtn = e.target.closest('[data-goto-messages]');
    if (gotoBtn) {
      showTab('messages');
      return;
    }
    var createBtn = e.target.closest('[data-topic-create]');
    if (createBtn) {
      onTopicCreate(createBtn.getAttribute('data-topic-create'));
      return;
    }
    var rejectBtn = e.target.closest('[data-topic-reject]');
    if (rejectBtn) onTopicReject(rejectBtn.getAttribute('data-topic-reject'));
  });
  // v15: чипы «Из вопросов клиентов» в конструкторе + снять привязку.
  ctorTopicChips.addEventListener('click', function (e) {
    var chip = e.target.closest('[data-ctor-topic]');
    if (chip) onCtorTopicChip(chip.getAttribute('data-ctor-topic'));
  });
  // v16: чипы «Темы сезона» в конструкторе.
  ctorSeasonChips.addEventListener('click', function (e) {
    var chip = e.target.closest('[data-season-topic]');
    if (chip) onSeasonChip(Number(chip.getAttribute('data-season-topic')));
  });
  ctorTopicUnlinkBtn.addEventListener('click', clearCtorSource);
  // v15: добавление вопроса в банк тем из диалога.
  addTopicBtn.addEventListener('click', onAddTopicOpen);
  sendTopicBtn.addEventListener('click', onAddTopicSend);
  cancelTopicBtn.addEventListener('click', function () {
    addTopicBox.hidden = true;
    addTopicText.value = '';
  });
  // v17: Отзывы — клики по кнопке добавления, фильтрам, форме добавления,
  // «Создать пост», «Утвердить», «Отклонить», «Есть согласие на имя».
  reviewsView.addEventListener('click', function (e) {
    var toggleBtn = e.target.closest('[data-review-add-toggle]');
    if (toggleBtn) {
      var formEl = document.getElementById('reviewAddForm');
      if (formEl) formEl.hidden = !formEl.hidden;
      return;
    }
    var filterBtn = e.target.closest('[data-reviews-filter]');
    if (filterBtn) {
      reviewsFilter = filterBtn.getAttribute('data-reviews-filter');
      renderReviews();
      return;
    }
    var addBtn = e.target.closest('[data-review-add]');
    if (addBtn) {
      onReviewAdd();
      return;
    }
    var createBtn = e.target.closest('[data-review-create]');
    if (createBtn) {
      onReviewCreate(createBtn.getAttribute('data-review-create'));
      return;
    }
    var approveBtn = e.target.closest('[data-review-approve]');
    if (approveBtn) {
      onReviewApprove(approveBtn.getAttribute('data-review-approve'));
      return;
    }
    var rejectBtn = e.target.closest('[data-review-reject]');
    if (rejectBtn) {
      onReviewReject(rejectBtn.getAttribute('data-review-reject'));
      return;
    }
    var consentBtn = e.target.closest('[data-review-consent]');
    if (consentBtn) onReviewConsent(consentBtn.getAttribute('data-review-consent'));
  });
  // v17: добавление отзыва из диалога.
  addReviewBtn.addEventListener('click', onAddReviewOpen);
  sendReviewBtn.addEventListener('click', onAddReviewSend);
  // v18: поиск по каталогу сайта из диалога.
  catalogSearchBtn.addEventListener('click', onCatalogSearchOpen);
  catalogSearchGoBtn.addEventListener('click', onCatalogSearchGo);
  catalogSearchInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      onCatalogSearchGo();
    }
  });
  catalogSearchResults.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-catalog-url]');
    if (btn) onCatalogResultInsert(btn.getAttribute('data-catalog-url'));
  });
  catalogSearchCancelBtn.addEventListener('click', function () {
    catalogSearchBox.hidden = true;
    catalogSearchInput.value = '';
    catalogSearchResults.innerHTML = '';
  });
  cancelReviewBtn.addEventListener('click', function () {
    addReviewBox.hidden = true;
    addReviewAuthor.value = '';
    addReviewText.value = '';
    if (addReviewConsent) addReviewConsent.checked = false;
  });
  cancelImageBtn.addEventListener('click', function () {
    imageBox.hidden = true;
    imageCommentInput.value = '';
  });
  sendReplyBtn.addEventListener('click', onSendReply);
  draftReplyBtn.addEventListener('click', onDraftReply);
  // F-11: менеджер правит черновик руками — предупреждение о непроверенных
  // данных относится к старому тексту и прячется при первой правке.
  replyInput.addEventListener('input', hideFactCheckWarning);
  sendDraftBtn.addEventListener('click', onRegenDraft);
  cancelDraftBtn.addEventListener('click', function () {
    draftBox.hidden = true;
    hideFactCheckWarning();
    draftCommentInput.value = '';
  });

  // loadErrorHtml / bindLoadRetry — в load-errors.js (F-01, цикл 2);
  // app.js использует их как глобалы, загруженные до app.js.

  function loadPosts() {
    if (DEMO) {
      // В демо-режиме нет initData — Worker данные не отдаст. Статичного
      // posts.json в MAX-версии нет специально (черновики не светим).
      listView.innerHTML = '<p class="empty">Откройте приложение в MAX — посты загружаются оттуда.</p>';
      return;
    }
    listView.innerHTML = loadingHtml('Загрузка постов…');
    fetch(BACKEND_URL + '/api/posts', {
      cache: 'no-store',
      headers: initDataHeaders()
    })
      .then(function (r) {
        if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
        return r.json();
      })
      .then(function (data) {
        posts = data.posts || [];
        postsGeneratedAt = data.generated_at || '';
        renderCounter();
        if (tab === 'posts') renderPostsView();
      })
      .catch(function (err) {
        var status = err && err.status ? err.status : 0;
        listView.innerHTML = loadErrorHtml(status, 'посты');
        bindLoadRetry(listView, loadPosts);
      });
  }

  function loadMessages() {
    if (DEMO) {
      conversations = [];
      unreadTotal = 0;
      messagesLoaded = true;
      msgLoadError = false;
      renderMsgBadge();
      if (tab === 'messages') {
        if (msgView === 'hub') renderMsgHub();
        else if (msgView === 'vk') renderMsgList();
      }
      return;
    }
    msgListView.innerHTML = loadingHtml('Загрузка сообщений…');
    fetch(BACKEND_URL + '/api/messages', {
      cache: 'no-store',
      headers: initDataHeaders()
    })
      .then(function (r) {
        if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
        return r.json();
      })
      .then(function (data) {
        conversations = data.conversations || [];
        unreadTotal = data.unread_total || 0;
        messagesLoaded = true;
        msgLoadError = false;
        msgLoadStatus = 0;
        renderMsgBadge();
        if (tab === 'messages') {
          if (msgView === 'hub') renderMsgHub();
          else if (msgView === 'vk') renderMsgList();
        }
      })
      .catch(function (err) {
        var status = err && err.status ? err.status : 0;
        conversations = [];
        unreadTotal = 0;
        messagesLoaded = false;
        msgLoadError = true;
        msgLoadStatus = status;
        renderMsgBadge();
        if (tab === 'messages') {
          if (msgView === 'hub') renderMsgHub();
          else if (msgView === 'vk') {
            msgListView.innerHTML = loadErrorHtml(status, 'сообщения');
            bindLoadRetry(msgListView, loadMessages);
          }
        }
      });
  }

  initMax();
  applyHiddenSections(); // v25: скрыть Радар / Банк тем / Отзывы до вызова showTab
  try {
    // Стартовая вкладка: start_param бота MAX (initDataUnsafe.start_param)
    // или ?tab=messages в URL (отладка в браузере).
    var startParam = '';
    if (mx && mx.initDataUnsafe && typeof mx.initDataUnsafe.start_param === 'string') {
      startParam = mx.initDataUnsafe.start_param;
    }
    var q = new URLSearchParams(window.location.search);
    if (startParam === 'messages' || q.get('tab') === 'messages') showTab('messages');
    else if (startParam === 'radar' || q.get('tab') === 'radar') showTab('radar');
    else if (startParam === 'topics' || q.get('tab') === 'topics') showTab('topics');
    else if (startParam === 'reviews' || q.get('tab') === 'reviews') showTab('reviews');
  } catch (e) {}
  loadPosts();
  // Сообщения грузятся лениво из showTab('messages'), а не на старте:
  // старт приложения не должен ждать медленный VK.
})();
