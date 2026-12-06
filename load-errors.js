/* Отображение ошибок загрузки (этап 7, F-05; выделено из app.js в цикле 2,
   F-01 — первый модуль монолита).
   loadErrorHtml(status, what) — HTML ошибки загрузки списка; bindLoadRetry —
   вешает retry на кнопку [data-retry]. Поведение и имена — как в app.js,
   без изменений; вызывается из loadPosts/loadMessages/renderMsgList.
   Классический <script>, загружается в index.html ДО app.js (не ES-модуль).
   Экспорт — только window.loadErrorHtml и window.bindLoadRetry.
   esc — приватная копия хелпера из app.js (там он локальный в IIFE):
   тексты ошибок — фиксированные строки, esc здесь — защита на будущее,
   дублирование намеренное, чтобы модуль был самодостаточным. */
(function (root) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // Этап 7 (F-05): ошибки загрузки различают причину, а не один общий текст.
  // 401 — истёк initData (повтор не поможет, надо открыть приложение заново);
  // 404 — на сервере нет данных; остальное (502/сеть) — проблема на сервере,
  // поможет повтор. Тексты — короткие, без технического жаргона.
  // what: 'посты' | 'сообщения'. Кнопка retry — только когда повтор имеет смысл.
  function loadErrorHtml(status, what) {
    var text;
    if (status === 401) text = 'Сеанс закончился — закройте и откройте приложение заново.';
    else if (status === 404) text = (what === 'посты'
      ? 'Посты ещё не загружены — обратитесь к Юрию.'
      : 'Сообщения недоступны — обратитесь к Юрию.');
    else text = 'Что-то не так на сервере — попробуйте позже.';
    var html = '<p class="empty">' + esc(text) + '</p>';
    if (status !== 401) {
      html += '<p><button class="btn" data-retry>Попробовать ещё раз</button></p>';
    }
    return html;
  }
  function bindLoadRetry(container, retryFn) {
    var btn = container.querySelector('[data-retry]');
    if (btn) btn.addEventListener('click', retryFn);
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { loadErrorHtml: loadErrorHtml, bindLoadRetry: bindLoadRetry };
  }
  root.loadErrorHtml = loadErrorHtml;
  root.bindLoadRetry = bindLoadRetry;
})(typeof window !== 'undefined' ? window : globalThis);
