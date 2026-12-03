# Деплой Mini App «22 градуса» (MAX) — управление контентом

Порт Telegram Mini App (`telegram-app/`) на MAX Bridge. Telegram-версия
не трогается и живёт отдельно. Бот MAX: «Контент 22 градуса»,
`@se15182626_1_bot` (user_id 588818988, создан 2026-12-03).

Дата сборки: 2026-12-03.

## Что внутри

- `index.html`, `app.js`, `styles.css` — статика, русский интерфейс,
  вкладки «Посты» / «Сообщения», фильтры, карточка поста с кнопками
  «Утвердить» / «На переделку» + комментарий, диалоги ВК, история,
  поле ответа.
- `images/` — 28 картинок постов 1080×1080 (скопированы из
  `telegram-app/dist/images/`). Они маркетинговые и всё равно уйдут
  в публичный ВК, поэтому лежат в публичном репозитории.
- **НЕТ `posts.json`** — специально: черновики нельзя светить публично
  (требование Юрия). Посты только через Worker из KV.

## Картинки: как резолвятся

`posts.json` в KV отдаёт относительные пути вида `images/01-....png`.
В MAX-репозитории картинки лежат в `images/` в корне — тот же
относительный путь, что и у приложения, поэтому на новом Pages-домене
`https://coldtwig.github.io/22-gradusa-max-app/` они резолвятся
сами, без зависимости от старого репозитория `22-gradusa-tg-app`.

## Бэкенд

Тот же Cloudflare Worker, что у Telegram-версии:
`https://gradusa22-messages.gradusa22.workers.dev`
(GET `/api/posts`, `/api/messages`, `/api/messages?peer_id=`).

Решения и ответы — fetch POST на Worker (в MAX нет `sendData`):
- `POST /api/decisions` `{initData, action: 'approve'|'revise', post, file, comment}`
  → `{ok:true, status:'УТВЕРЖДЁН'|'НА ПРОВЕРКЕ'}` или `{error}`.
- `POST /api/reply` `{initData, peer_id, name, text}` → `{ok:true}` или `{error}`.
- `POST /api/regenerate-image` `{initData, post, file, comment}`
  → `{ok:true, status:'КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ'}` или `{error}`.
  Worker кладёт задачу в KV (`max-image:<ts>-<hex6>`, TTL 7 дней);
  `max-poller.py` (раз в минуту) забирает её: запись в
  `ready/image-regen-queue.json`, статус поста
  «КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ», `posts.json` пересобирается и грузится
  в KV — бейдж сразу виден в приложении. Подтверждение автору —
  сообщением бота в MAX.

## Перегенерация картинки: очередь и критерии приёмки

- Очередь: `ready/image-regen-queue.json` (JSON-массив). Запись:
  `{id:"img-<ts>-<hex6>", post:"01", file:"01-....md", comment:"...",
  by_id:<int>, source:"max"|"telegram", created_at:"<ISO>",
  status:"pending", prev_status:"<статус поста до перегенерации>",
  image_file:"01-....png"}`.
- Обработчик очереди — отдельный cron каждые 15 минут (создаёт
  координатор): берёт pending-записи, генерирует картинку заново,
  проверяет её по критериям ниже, меняет картинку и возвращает посту
  `prev_status` (или оставляет в очереди при неудаче).
- Критерии приёмки перегенерированной картинки (утверждённый Мирон,
  проверено глазами 2026-12-03). Это ПРАВИЛЬНЫЙ дизайн, НЕ отклонения:
  лицо — чёрный скруглённый экран со светящимися голубыми закрытыми
  глазами (две дуги) и лёгкой улыбкой; тонкая антенна с красным кончиком
  и маленькая красная вертикальная полоса; пальцы сегментированные
  (chunky); тело белое глянцевое, суставы светло-серые; метка «22°»
  на груди. Отбраковывать: лицо НЕ экран, нет антенны, нет метки «22°»
  на груди, вытянутые пропорции, текст/логотипы/водяные знаки (кроме
  метки на груди), Мирон выглядит наложенным, сцена не соответствует посту.

GET-запросы шлют initData в заголовке `X-Max-Init-Data`.
Подтверждение — тостом внутри приложения + обновлением статуса
в списке/карточке, а не сообщением бота в чат. При ошибке — текст
ошибки, приложение не закрывается.

**ВАЖНО (зависимость от другого агента):** на 2026-12-03 Worker
принимает только `X-Telegram-Init-Data` (проверка подписи Telegram,
`BOT_TOKEN`) и CORS-заголовок разрешает только его. Пока Worker
не начнёт принимать `X-Max-Init-Data` (и MAX-токен для проверки
подписи) и не добавит его в `Access-Control-Allow-Headers`, MAX-приложение
будет получать 401 на GET и 404 на POST. Это работа другого агента —
см. его задачу по эндпоинтам `/api/decisions` и `/api/reply`.
CORS-домен менять не надо: оба Pages-приложения на одном хосте
`coldtwig.github.io`, `ALLOWED_ORIGIN` подходит как есть.

## Хостинг

- Публичный репозиторий `22-gradusa-max-app` (только статика UI,
  без секретов): https://github.com/coldtwig/22-gradusa-max-app
- GitHub Pages: https://coldtwig.github.io/22-gradusa-max-app/
  (проверено, 200 OK).
- Основной репозиторий `22-gradusa-farm` — приватный, Pages на нём
  без платного тарифа не включить, поэтому интерфейс живёт отдельно
  (та же схема, что у Telegram-версии).

## Процедура пересборки

Исходники правятся ТОЛЬКО в `~/workspace/22-gradusa-content/max-app/`
(это источник правды). В репозиторий `22-gradusa-max-app` попадает
только деплой-набор: `index.html`, `app.js`, `styles.css`,
`DEPLOY-README.md`, `images/`.

```bash
cd ~/workspace/22-gradusa-content/max-app
node --check app.js   # синтаксис
# при правках картинок: скопировать новые из telegram-app/dist/images/
#   cp telegram-app/dist/images/<файл>.png max-app/images/
rm -rf /tmp/22-gradusa-max-app && git clone https://github.com/coldtwig/22-gradusa-max-app.git /tmp/22-gradusa-max-app
cp -r ~/workspace/22-gradusa-content/max-app/* /tmp/22-gradusa-max-app/
cd /tmp/22-gradusa-max-app && git add -A && git commit -m "Обновление приложения" && git push origin main
curl -s -o /dev/null -w "%{http_code}\n" https://coldtwig.github.io/22-gradusa-max-app/
```

Cache-bust: `index.html` ссылается на `app.js?v=1` и `styles.css?v=1`.
При правках JS/CSS поднимай номер версии в `index.html` (v=2, v=3…),
иначе MAX закэширует старый файл.

## Демо-режим (открытие вне MAX)

Библиотека `max-web-app.js` определяет `window.WebApp` даже в обычном
браузере, но `initData` там пустой. Поэтому признак демо-режима —
пустой `initData`, а не отсутствие объекта (`app.js`: `DEMO =
!(mx && mx.initData)`). В демо-режиме показывается плашка, данные
не грузятся (Worker требует initData), кнопки показывают payload
в `window.alert` и ничего не отправляют.

1. В платформе MAX открыть бота «Контент 22 градуса».
2. Привязать Mini App по адресу `https://coldtwig.github.io/22-gradusa-max-app/`
   (кнопка меню / команда запуска — как в платформе).
3. Диплинк на вкладку сообщений: `start_param=messages`
   (приложение читает `initDataUnsafe.start_param`; для отладки
   в браузере — `?tab=messages`).

## Доступ

Проверка пользователя — на стороне Worker (подпись initData +
allowlist). В самом приложении списка доступа нет.

## Если что-то не работает

- Приложение открывается, но посты не грузятся (пусто / ошибка):
  проверь, что Worker принимает `X-Max-Init-Data` (см. раздел
  «Бэкенд» выше) — это самая вероятная причина на первом запуске.
- Кнопки «Утвердить» / «Отправить» отвечают ошибкой: эндпоинты
  `/api/decisions` / `/api/reply` ещё не задеплоены на Worker
  (другой агент).
- Картинки не показываются: проверь, что файл есть в `images/`
  репозитория и что имя совпадает с путём в `posts.json` из KV.
- Приложение не открывается вообще: проверь адрес Pages в браузере
  (`curl -I https://coldtwig.github.io/22-gradusa-max-app/` — 200).
