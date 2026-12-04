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
   Данные: только через Cloudflare Worker (GET /api/posts, /api/messages,
   /api/messages?peer_id=). Статичного posts.json в репозитории НЕТ —
   черновики нельзя светить публично (требование Юрия).
   Решения (approve/revise) и ответы в ВК — fetch POST на Worker:
   POST /api/decisions {initData, action, post, file, comment},
   POST /api/reply {initData, peer_id, name, text}.
   В MAX НЕТ sendData, expand(), showConfirm/showAlert, themeParams,
   MainButton — вместо них window.confirm / window.alert и свои CSS-цвета.
   Вне MAX — демо-режим (кнопки ничего не отправляют, данные не грузятся:
   Worker требует initData). */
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
  var filter = 'all';
  var tab = 'posts';
  var current = null;
  var currentConv = null;
  var busy = false; // идёт отправка решения/ответа — повторные нажатия блокируются

  var listView = document.getElementById('listView');
  var detailView = document.getElementById('detailView');
  var detailCard = document.getElementById('detailCard');
  var appHeader = document.getElementById('appHeader');
  var counterEl = document.getElementById('counter');
  var filtersEl = document.getElementById('filters');
  var demoNote = document.getElementById('demoNote');
  var approveBtn = document.getElementById('approveBtn');
  var reviseBtn = document.getElementById('reviseBtn');
  var reviseBox = document.getElementById('reviseBox');
  var commentInput = document.getElementById('commentInput');
  var sendReviseBtn = document.getElementById('sendReviseBtn');
  var cancelReviseBtn = document.getElementById('cancelReviseBtn');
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
          if (current) openPost(current.no); else renderList();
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

  function showList() {
    current = null;
    detailView.hidden = true;
    createView.hidden = true;
    listView.hidden = false;
    filtersEl.hidden = false;
    // v9: возврат из детального вида — шапка списка снова видна.
    if (appHeader) appHeader.hidden = false;
    tabsEl.hidden = false;
    if (createBar) createBar.hidden = false;
    reviseBox.hidden = true;
    commentInput.value = '';
    imageBox.hidden = true;
    imageCommentInput.value = '';
    regenTextBox.hidden = true;
    regenTextCommentInput.value = '';
    scheduleBox.hidden = true;
    if (mx && mx.BackButton) mx.BackButton.hide();
    renderList();
  }

  function openPost(no) {
    var p = null;
    for (var i = 0; i < posts.length; i++) {
      if (posts[i].no === no) { p = posts[i]; break; }
    }
    if (!p) return;
    current = p;
    listView.hidden = true;
    detailView.hidden = false;
    // v9: в детальном виде — только пост и кнопка «Назад»: шапка списка
    // (заголовок со счётчиком, вкладки, «＋ Создать пост», фильтры) скрывается.
    if (appHeader) appHeader.hidden = true;
    tabsEl.hidden = true;
    if (createBar) createBar.hidden = true;
    filtersEl.hidden = true;
    reviseBox.hidden = true;
    commentInput.value = '';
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
    approveBtn.disabled = !hasText;
    reviseBtn.disabled = !hasText;
    // Перегенерация текста — только для черновиков (ЧЕРНОВИК / НА ПРОВЕРКЕ):
    // утверждённый/запланированный/опубликованный пост молча не менять.
    regenTextBtn.disabled = !hasText ||
      (p.status !== 'ЧЕРНОВИК' && p.status !== 'НА ПРОВЕРКЕ');
    fillScheduleBox(p);
    if (mx && mx.BackButton) mx.BackButton.show();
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
    if (!show) return;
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
    publishNowBtn.hidden = !(p.status === 'УТВЕРЖДЁН' || p.status === 'ЗАПЛАНИРОВАН');
  }

  function selectedNetworks(vkBox, igBox) {
    var nets = [];
    if (vkBox.checked) nets.push('vk');
    if (igBox.checked) nets.push('instagram');
    return nets;
  }

  // v5: общий POST на Worker с initData в теле (как /api/decisions).
  // Возвращает {status, data}; при data.ok === false бросает Error.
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
        if (!res.data.ok) throw new Error(res.data.error || ('HTTP ' + res.status));
        return res.data;
      });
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
    reviseBtn.disabled = true;
    sendReviseBtn.disabled = true;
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
        reviseBtn.disabled = false;
        sendReviseBtn.disabled = false;
        if (!res.data.ok) throw new Error(res.data.error || ('HTTP ' + res.status));
        // Worker возвращает новый статус поста — обновляем локально.
        if (res.data.status) current.status = res.data.status;
        reviseBox.hidden = true;
        commentInput.value = '';
        renderCounter();
        openPost(current.no); // перерисовать карточку с новым статусом
        showToast(action === 'approve' ? 'Пост № ' + current.no + ' утверждён' : 'Отправлено на переделку');
      })
      .catch(function (err) {
        busy = false;
        approveBtn.disabled = false;
        reviseBtn.disabled = false;
        sendReviseBtn.disabled = false;
        window.alert('Не отправлено: ' + (err && err.message ? err.message : err));
      });
  }

  function onApprove() {
    if (!current) return;
    if (window.confirm('Утвердить пост № ' + current.no + ' «' + current.title + '»?')) {
      sendDecision('approve', '');
    }
  }

  function onRevise() {
    reviseBox.hidden = false;
    commentInput.focus();
  }

  function onSendRevise() {
    var comment = commentInput.value.trim();
    if (!comment) {
      window.alert('Напишите, что исправить, — иначе не пойму, что переделывать.');
      commentInput.focus();
      return;
    }
    sendDecision('revise', comment);
  }

  // Замена картинки: комментарий уходит на /api/regenerate-image, Worker
  // ставит посту статус «КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ». Кнопка «На переделку»
  // и её поле не трогаются — это отдельный поток.
  function onImage() {
    reviseBox.hidden = true;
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
    reviseBox.hidden = true;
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
            desc = '<div class="ch-desc">Проверьте бэкенд и откройте вкладку ещё раз.</div>';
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
    replyInput.value = '';
    draftBox.hidden = true;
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

  function renderMsgList() {
    if (DEMO) {
      msgListView.innerHTML = '<p class="empty">Откройте приложение в MAX — сообщения группы видны только там.</p>';
      return;
    }
    if (!conversations.length) {
      msgListView.innerHTML = '<p class="empty">Сообщений в группу пока нет.</p>';
      return;
    }
    var head = '<p class="msg-counter">' +
      (unreadTotal > 0 ? 'Непрочитанных: ' + unreadTotal + ' • ' : '') +
      'Диалогов: ' + conversations.length + '</p>';
    msgListView.innerHTML = head + conversations.map(function (c) {
      var unread = c.unread_count > 0
        ? '<span class="msg-unread">' + c.unread_count + '</span>' : '';
      var unanswered = c.unanswered
        ? '<span class="msg-unanswered">без ответа</span>' : '';
      return '<article class="post-card msg-card" data-peer="' + c.peer_id + '">' +
        '<div class="msg-avatar">' + esc(initials(c.name)) + '</div>' +
        '<div class="post-info">' +
        '<div class="post-title">' + esc(c.name) + ' ' + unread + '</div>' +
        '<div class="post-hook">' + esc(c.last_text || '—') + '</div>' +
        '<div class="post-meta">' + esc(fmtTime(c.last_date)) + ' ' + unanswered + '</div>' +
        '</div></article>';
    }).join('');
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
    replyInput.value = '';
    draftBox.hidden = true;
    draftCommentInput.value = '';
    if (mx && mx.BackButton) mx.BackButton.show();
    renderMsgList();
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
    replyInput.value = '';
    draftBox.hidden = true;
    draftCommentInput.value = '';

    msgDetailCard.innerHTML =
      '<div class="post-meta">' + esc(fmtTime(c.last_date)) + '</div>' +
      '<h2>' + esc(c.name) + '</h2>' +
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
            '<div class="msg-time">' + esc(m.from_name || '') + ' • ' + esc(fmtTime(m.date)) + '</div>' +
            '</div>';
        }).join('');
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
        if (currentConv === c) {
          msgHistory.innerHTML = c.messages.map(function (m) {
            return '<div class="msg-bubble ' + (m.out ? 'out' : 'in') + '">' +
              '<div class="msg-text">' + esc(m.text || '') + '</div>' +
              '<div class="msg-time">' + esc(m.from_name || '') + ' • ' + esc(fmtTime(m.date)) + '</div>' +
              '</div>';
          }).join('');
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
        return res.data.draft;
      });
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
    draftReplyBtn.textContent = 'Генерация…';
    requestDraft('', '')
      .then(function (draft) {
        replyInput.value = draft;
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
        draftReplyBtn.textContent = '✨ Сгенерировать ответ';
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
    sendDraftBtn.textContent = 'Генерация…';
    requestDraft(comment, replyInput.value.trim())
      .then(function (draft) {
        replyInput.value = draft;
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
        sendDraftBtn.textContent = '↻ Перегенерировать';
      });
  }

  /* --- Вкладки --- */

  function showTab(name) {
    tab = name;
    // v9: из детального вида поста вкладки скрыты — при переключении
    // вкладок шапка возвращается (напрямую сюда не попасть, но на всякий случай).
    if (appHeader) appHeader.hidden = false;
    tabsEl.hidden = false;
    Array.prototype.forEach.call(tabsEl.querySelectorAll('.tab'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === name);
    });
    if (name === 'messages') {
      filtersEl.hidden = true;
      if (createBar) createBar.hidden = true;
      listView.hidden = true;
      detailView.hidden = true;
      createView.hidden = true;
      // v9: сначала хаб каналов; диалоги ВК — по тапу на карточку.
      // Сообщения грузятся лениво — только когда вкладка открыта впервые,
      // чтобы старт приложения не ждал медленный VK.
      if (!messagesLoaded) loadMessages();
      showMsgHub();
    } else {
      // v7: вкладки «Создать» больше нет — создание живёт панелью внутри
      // вкладки Посты (openCreatePanel), showList показывает кнопку.
      filtersEl.hidden = false;
      msgListView.hidden = true;
      msgDetailView.hidden = true;
      showList();
    }
    window.scrollTo(0, 0);
  }

  // v7: форма конструктора — панель внутри вкладки Посты.
  function openCreatePanel() {
    listView.hidden = true;
    detailView.hidden = true;
    filtersEl.hidden = true;
    if (createBar) createBar.hidden = true;
    msgListView.hidden = true;
    msgDetailView.hidden = true;
    createView.hidden = false;
    if (mx && mx.BackButton) mx.BackButton.show();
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
    ctorCreateBtn.textContent = 'Отправка…';
    postToWorker('/api/constructor-create', {
      topic: topic, networks: networks, refs: ctorRefs
    })
      .then(function (data) {
        showToast('Принял, генерирую черновик…');
        var sentTopic = topic;
        ctorTopic.value = '';
        ctorTopicCount.textContent = '0';
        ctorRefs = [];
        renderCtorRefs();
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
        ctorCreateBtn.textContent = 'Создать черновик';
      });
  }

  function goBack() {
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

  tabsEl.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-tab]');
    if (!btn) return;
    showTab(btn.getAttribute('data-tab'));
  });

  backBtn.addEventListener('click', showList);
  msgBackBtn.addEventListener('click', showMsgList);
  msgHubBackBtn.addEventListener('click', showMsgHub);
  msgChannelBackBtn.addEventListener('click', showMsgHub);
  approveBtn.addEventListener('click', onApprove);
  reviseBtn.addEventListener('click', onRevise);
  sendReviseBtn.addEventListener('click', onSendRevise);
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
  openCreateBtn.addEventListener('click', openCreatePanel);
  createBackBtn.addEventListener('click', showList);
  cancelImageBtn.addEventListener('click', function () {
    imageBox.hidden = true;
    imageCommentInput.value = '';
  });
  sendReplyBtn.addEventListener('click', onSendReply);
  draftReplyBtn.addEventListener('click', onDraftReply);
  sendDraftBtn.addEventListener('click', onRegenDraft);
  cancelDraftBtn.addEventListener('click', function () {
    draftBox.hidden = true;
    draftCommentInput.value = '';
  });
  cancelReviseBtn.addEventListener('click', function () {
    reviseBox.hidden = true;
    commentInput.value = '';
  });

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
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        posts = data.posts || [];
        postsGeneratedAt = data.generated_at || '';
        renderCounter();
        if (tab === 'posts') renderList();
      })
      .catch(function () {
        listView.innerHTML = '<p class="empty">Не удалось загрузить посты. Проверьте бэкенд и откройте приложение ещё раз.</p>';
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
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        conversations = data.conversations || [];
        unreadTotal = data.unread_total || 0;
        messagesLoaded = true;
        msgLoadError = false;
        renderMsgBadge();
        if (tab === 'messages') {
          if (msgView === 'hub') renderMsgHub();
          else if (msgView === 'vk') renderMsgList();
        }
      })
      .catch(function () {
        conversations = [];
        unreadTotal = 0;
        messagesLoaded = false;
        msgLoadError = true;
        renderMsgBadge();
        if (tab === 'messages') {
          if (msgView === 'hub') renderMsgHub();
          else if (msgView === 'vk') {
            msgListView.innerHTML = '<p class="empty">Не удалось загрузить сообщения. Проверьте бэкенд и откройте вкладку ещё раз.</p>';
          }
        }
      });
  }

  initMax();
  try {
    // Стартовая вкладка: start_param бота MAX (initDataUnsafe.start_param)
    // или ?tab=messages в URL (отладка в браузере).
    var startParam = '';
    if (mx && mx.initDataUnsafe && typeof mx.initDataUnsafe.start_param === 'string') {
      startParam = mx.initDataUnsafe.start_param;
    }
    var q = new URLSearchParams(window.location.search);
    if (startParam === 'messages' || q.get('tab') === 'messages') showTab('messages');
  } catch (e) {}
  loadPosts();
  // Сообщения грузятся лениво из showTab('messages'), а не на старте:
  // старт приложения не должен ждать медленный VK.
})();
