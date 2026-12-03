/* Mini App «22 градуса» (MAX) — управление контентом: посты + сообщения группы ВК.
   Порт с Telegram-версии (telegram-app/app.js) на MAX Bridge (dev.max.ru).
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
  var backBtn = document.getElementById('backBtn');
  var tabsEl = document.getElementById('tabs');
  var msgBadge = document.getElementById('msgBadge');
  var msgListView = document.getElementById('msgListView');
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

  var BADGE_CLASS = {
    'ЧЕРНОВИК': 'st-draft',
    'НА ПРОВЕРКЕ': 'st-review',
    'НА УТВЕРЖДЕНИИ У ЮРИЯ': 'st-pending',
    'УТВЕРЖДЁН': 'st-approved',
    'ОПУБЛИКОВАН': 'st-published',
    'ЗАПЛАНИРОВАН': 'st-planned',
    'КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ': 'st-regen'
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
    if (!shown.length) {
      listView.innerHTML = '<p class="empty">В этой группе постов пока нет.</p>';
      return;
    }
    listView.innerHTML = shown.map(function (p) {
      var thumb = p.image
        ? '<img class="post-thumb" src="' + esc(p.image) + '?v=' + encodeURIComponent(postsGeneratedAt || '') + '" alt="" loading="lazy">'
        : '<div class="post-thumb placeholder">22°</div>';
      return '<article class="post-card" data-no="' + esc(p.no) + '">' + thumb +
        '<div class="post-info">' +
        '<div class="post-title">№ ' + esc(p.no) + ' — ' + esc(p.title) + '</div>' +
        '<div class="post-meta">Неделя ' + p.week + ', ' + esc(p.day) + ' • ' + esc(p.rubric) + '</div>' +
        (p.hook ? '<div class="post-hook">«' + esc(p.hook) + '»</div>' : '') +
        badge(p.status) +
        '</div></article>';
    }).join('');
    Array.prototype.forEach.call(listView.querySelectorAll('.post-card'), function (card) {
      card.addEventListener('click', function () { openPost(card.getAttribute('data-no')); });
    });
  }

  function showList() {
    current = null;
    detailView.hidden = true;
    listView.hidden = false;
    reviseBox.hidden = true;
    commentInput.value = '';
    imageBox.hidden = true;
    imageCommentInput.value = '';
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
    reviseBox.hidden = true;
    commentInput.value = '';
    imageBox.hidden = true;
    imageCommentInput.value = '';

    var img = p.image
      ? '<img class="post-image" src="' + esc(p.image) + '?v=' + encodeURIComponent(postsGeneratedAt || '') + '" alt="Картинка к посту">'
      : '';
    var text = p.text
      ? '<div class="post-text">' + esc(stripMarkdownForVK(p.text)) + '</div>'
      : '<div class="post-text no-text">Текст ещё не написан. Тема: ' + esc(p.topic) +
        '. Угол: ' + esc(p.angle) + '. Утвердить можно, когда появится текст.</div>';
    detailCard.innerHTML =
      '<div class="post-meta">№ ' + esc(p.no) + ' • Неделя ' + p.week + ', ' + esc(p.day) +
      ' • ' + esc(p.rubric) + '</div>' +
      '<h2>' + esc(p.title) + '</h2>' + badge(p.status) + img + text;

    var hasText = !!p.text;
    approveBtn.disabled = !hasText;
    reviseBtn.disabled = !hasText;
    if (mx && mx.BackButton) mx.BackButton.show();
    window.scrollTo(0, 0);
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
        showToast('Картинка перегенерируется — обновлю, как будет готова');
      })
      .catch(function (err) {
        busy = false;
        imageBtn.disabled = false;
        sendImageBtn.disabled = false;
        window.alert('Не отправлено: ' + (err && err.message ? err.message : err));
      });
  }

  /* --- Сообщения группы ВК --- */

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
    currentConv = null;
    msgDetailView.hidden = true;
    msgListView.hidden = false;
    replyInput.value = '';
    draftBox.hidden = true;
    draftCommentInput.value = '';
    if (mx && mx.BackButton) mx.BackButton.hide();
    renderMsgList();
  }

  function openConversation(peerId) {
    var c = null;
    for (var i = 0; i < conversations.length; i++) {
      if (conversations[i].peer_id === peerId) { c = conversations[i]; break; }
    }
    if (!c) return;
    currentConv = c;
    msgListView.hidden = true;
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
    Array.prototype.forEach.call(tabsEl.querySelectorAll('.tab'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === name);
    });
    if (name === 'messages') {
      filtersEl.hidden = true;
      listView.hidden = true;
      detailView.hidden = true;
      msgListView.hidden = false;
      msgDetailView.hidden = true;
      // Сообщения грузятся лениво — только когда вкладка открыта впервые,
      // чтобы старт приложения не ждал медленный VK.
      if (!messagesLoaded) loadMessages();
      else showMsgList();
    } else {
      filtersEl.hidden = false;
      msgListView.hidden = true;
      msgDetailView.hidden = true;
      showList();
    }
    window.scrollTo(0, 0);
  }

  function goBack() {
    if (tab === 'messages') showMsgList();
    else showList();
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
  approveBtn.addEventListener('click', onApprove);
  reviseBtn.addEventListener('click', onRevise);
  sendReviseBtn.addEventListener('click', onSendRevise);
  imageBtn.addEventListener('click', onImage);
  sendImageBtn.addEventListener('click', onSendImage);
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
      renderMsgBadge();
      if (tab === 'messages') renderMsgList();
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
        renderMsgBadge();
        if (tab === 'messages') renderMsgList();
      })
      .catch(function () {
        conversations = [];
        unreadTotal = 0;
        messagesLoaded = false;
        renderMsgBadge();
        if (tab === 'messages') {
          msgListView.innerHTML = '<p class="empty">Не удалось загрузить сообщения. Проверьте бэкенд и откройте вкладку ещё раз.</p>';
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
