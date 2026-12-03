#!/usr/bin/env python3
"""Поллер MAX-бота «Контент 22 градуса» (зеркало telegram-app/tg-poller.py).

Логика — один в один как Telegram-поллер, только транспорт другой:
  GET /updates (marker в ready/max-poller-state.json) ->
  проверка доступа по max-app/max-allowed-users.json (читается каждый запуск;
  пустой список = закрыто для всех; чужой в личном диалоге получает
  «Доступ закрыт.» и пишется в ready/max-access-log.json) ->
  bot_started / /start -> приветствие с кнопкой open_app ->
  задачи из Cloudflare KV (ключи max-decision:*, max-reply:*, max-image:*) -> те же
  apply_decision / handle_reply, что в tg-poller.py: approve — «Статус:
  УТВЕРЖДЁН» + копия в copywriter/posts/approved/; revise — «Статус:
  НА ПРОВЕРКЕ» + комментарий Юрия в файл поста; строка в ready/review-log.json
  (ОБЩИЙ с Telegram-поллером); reply — ответ в диалог группы ВК
  (messages.send ключом сообщества через vk.py) + markAsRead + подтверждение;
  image — перегенерация картинки: запись в ready/image-regen-queue.json,
  статус поста «КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ», posts.json пересобирается
  и загружается в KV (обработчик очереди — отдельный cron, его создаёт
  координатор).
  Плюс раз в минуту: проверка новых непрочитанных сообщений группы ВК
  (messages.getConversations) — о новом пишет алерт каждому из allowlist
  с кнопкой open_app. Первый запуск — только baseline, без алертов.
  Состояние — ready/vk-messages-state.json (ОБЩЕЕ с Telegram-версией,
  чтобы не дублировать алерты).

В MAX НЕТ web_app_data: решения из мини-приложения приходят НЕ через
updates, а через Worker: приложение шлёт approve/revise/reply fetch-ом на
Worker, Worker валидирует MAX initData и кладёт задачу в KV (namespace
POSTS, тот же, что posts.json). Поллер раз в минуту забирает pending-задачи
из KV и применяет их локально, после чего удаляет ключ из KV.
КОНТРАКТ С WORKER-АГЕНТОМ (ключи и формат значений):
  ключ:  max-decision:<id> — значение JSON:
         {"action": "approve"|"revise", "post": "07", "file": "07-....md",
          "comment": "...", "by": "Юрий", "by_id": <MAX user id автора>,
          "date": "<ISO>"}
  ключ:  max-reply:<id> — значение JSON:
         {"peer_id": <int>, "name": "...", "text": "...",
          "by": "Юрий", "by_id": <MAX user id автора>, "date": "<ISO>"}
  ключ:  max-image:<id> — значение JSON:
         {"post": "07", "file": "07-....md", "comment": "...",
          "by": "Юрий", "by_id": <MAX user id автора>, "date": "<ISO>"}
         (кладёт POST /api/regenerate-image Worker'а).
  by_id — MAX user id автора задачи: Worker ОБЯЗАН его класть (берётся из
  проверенного initData). Подтверждение после применения уходит этому
  пользователю через POST /messages?user_id=<by_id>. Если by_id в задаче
  нет (старый формат) — подтверждение шлётся ВСЕМ из allowlist.
  Попытки: при ошибке применения поллер пишет обратно в тот же ключ
  значение с увеличенным полем "attempts" и пробует снова в следующие
  запуски. Максимум 3 попытки (MAX_ATTEMPTS): после третьей неудачи ключ
  переносится в dead-letter "max-dead:<исходный ключ>:<дата>" (значение —
  исходная задача + {"error", "attempts", "failed_at"}), исходный ключ
  удаляется, ошибка пишется в stderr. Бесконечных ретраев нет.

MAX Bot API (проверено по dev.max.ru/docs-api/ и живой проверке 2026-12-03):
  - Хелпер max.py: GET /me, GET /updates, POST /messages. Ходит на
    platform-api.max.ru (старый домен — platform-api2.max.ru с этой машины
    рвёт TLS сразу после handshake, не использовать). Токен в заголовке
    Authorization (голый, без Bearer) — хелпер сам подставляет суррогат
    из Secure Vault; токен нигде не хранится и не печатается.
  - GET /updates: limit (1-1000, по умолчанию 100), timeout (0-90),
    marker (int64 — «следующее ожидаемое обновление»; БЕЗ marker
    возвращается ТОЛЬКО последнее обновление). Ответ:
    {"updates": [...], "marker": <int64>}. Long polling официально
    «только для dev/test», webhook в проде — но у этой VM нет публичного
    HTTPS-эндпоинта, поэтому long polling — единственный вариант;
    опрос раз в минуту через systemd-таймер, timeout=10.
  - POST /messages: ?user_id=<id> для личных диалогов. Текст до 4000
    знаков, лимит 2 сообщения/сек в один чат (поллер спит 0.6 с после
    каждой отправки). Ответ при HTTP 200 может быть
    {"success": false, "code": "..."} — проверяются и HTTP-статус
    (через exit code max.py), и поле success в теле.
  - Кнопка open_app: по документации и клиентским библиотекам у неё
    ОБЯЗАТЕЛЬНО поле "web_app" (URL/идентификатор приложения) — без него
    сервер отвечает ошибкой "Field 'webApp' cannot be null". Поле
    "payload" у open_app ПОДДЕРЖИВАЕТСЯ — это launch payload, который
    передаётся приложению при запуске (проверено по исходникам
    Go-клиента maxbot: «payload is passed to the app on launch»).
    Поэтому алерт о сообщениях ВК несёт кнопку open_app с
    payload="messages" (Mini App-агент: приложение должно по launch
    payload "messages" открывать вкладку сообщений). Отдельная строка
    с диплинком в текст алерта НЕ добавляется — payload уже решает
    задачу; запасной диплинк: https://max.ru/se15182626_1_bot?startapp=messages

URL мини-приложения: MAX_APP_URL ниже — https://coldtwig.github.io/22-gradusa-max-app/
(репозиторий 22-gradusa-max-app, Mini App-агент, 2026-12-03; Pages проверен — 200 OK).
Кнопка open_app без этого URL не работает (сервер: "Field 'webApp' cannot be null"),
поэтому open_app_keyboard() громко падает, пока URL — заглушка; сейчас URL реальный.

Запуск: systemd-таймер max-poller.timer (раз в минуту), юнит создаётся
скриптом max-app/setup-max-poller-service.sh (пересоздаёт юнит из /home
после замены машины — сам юнит в /etc замену не переживает).
НЕ ЗАПУСКАТЬ таймер, пока allowlist пуст и Worker-эндпоинты не готовы:
запуск приведёт к «Доступ закрыт» для всех, включая Юрия, до внесения
его MAX id. Ручной запуск: python3 max-poller.py (один проход опроса).
"""

import json
import os
import re
import secrets
import subprocess
import sys
import time
from datetime import datetime, timezone

BASE = "/home/hatch/workspace/22-gradusa-content"
POSTS_DIR = BASE + "/copywriter/posts"
APPROVED_DIR = POSTS_DIR + "/approved"
ALLOWLIST = BASE + "/max-app/max-allowed-users.json"
STATE = BASE + "/ready/max-poller-state.json"
REVIEW_LOG = BASE + "/ready/review-log.json"
ACCESS_LOG = BASE + "/ready/max-access-log.json"
VK_MSG_STATE = BASE + "/ready/vk-messages-state.json"
VK_HELPER = "/home/hatch/workspace/custom-connectors/custom.vk-api/bin/vk.py"
MAX_HELPER = "/home/hatch/workspace/custom-connectors/custom.max-bot/bin/max.py"
CF_WRANGLER = "/home/hatch/workspace/custom-connectors/custom.cloudflare/bin/cf-wrangler.py"
# Каталог с wrangler.toml бэкенда (binding POSTS резолвится оттуда).
BACKEND_DIR = BASE + "/telegram-app/backend"
BOT_USERNAME = "se15182626_1_bot"
# URL мини-приложения MAX (GitHub Pages нового репозитория 22-gradusa-max-app).
# Источник: max-app/DEPLOY-README.md (Mini App-агент, 2026-12-03; Pages проверен — 200 OK).
# При смене адреса приложения (новый репозиторий, cache-bust ?v=N) обновить здесь.
MAX_APP_URL = "https://coldtwig.github.io/22-gradusa-max-app/"
MAX_ATTEMPTS = 3
KV_DECISION_PREFIX = "max-decision:"
KV_REPLY_PREFIX = "max-reply:"
KV_IMAGE_PREFIX = "max-image:"
KV_DEAD_PREFIX = "max-dead:"
# Очередь перегенерации картинок постов (ведёт enqueue_image_regen ниже).
IMAGE_REGEN_QUEUE = BASE + "/ready/image-regen-queue.json"
IMAGE_REGEN_STATUS = "КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ"
BUILD_POSTS_JSON = BASE + "/tools/build-tg-posts-json.py"

WELCOME = (
    "Привет! Я бот управления контентом «22 градуса».\n\n"
    "Здесь всё для контента: посты ВК (текст, картинка, статус — утверди "
    "или отправь на переделку с комментарием) и сообщения группы "
    "(новые диалоги, история, ответы прямо из приложения).\n\n"
    "Ритм: вечером — готовый пост, утром — утверждение перед публикацией. "
    "Без статуса «УТВЕРЖДЁН» пост не выходит."
)


def now_iso():
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def max_call(method, path, body=None):
    """Один вызов MAX Bot API через max.py (обмен суррогата — в хелпере)."""
    args = [sys.executable, MAX_HELPER, method, path]
    if body is not None:
        args.append(json.dumps(body, ensure_ascii=False))
    proc = subprocess.run(args, capture_output=True, text=True, timeout=60)
    if proc.returncode != 0:
        raise RuntimeError("max.py %s %s failed (exit %d): %s"
                           % (method, path, proc.returncode, proc.stderr.strip()[-500:]))
    try:
        return json.loads(proc.stdout)
    except ValueError:
        raise RuntimeError("max.py %s %s: не JSON в ответе: %s"
                           % (method, path, proc.stdout[:300]))


def open_app_keyboard(text, payload=None):
    """Клавиатура с одной кнопкой open_app. Без URL приложения — громкая ошибка."""
    if "TODO" in MAX_APP_URL or "example.invalid" in MAX_APP_URL:
        raise RuntimeError("MAX_APP_URL не задан (заглушка в начале max-poller.py): "
                           "кнопку open_app отправить нельзя")
    button = {"type": "open_app", "text": text, "web_app": MAX_APP_URL}
    if payload:
        button["payload"] = payload
    return {"type": "inline_keyboard", "payload": {"buttons": [[button]]}}


def send_message(user_id, text, keyboard=None):
    """POST /messages?user_id=<id>. Проверяются и HTTP-статус, и success в теле."""
    if not isinstance(user_id, int) or user_id <= 0:
        raise RuntimeError("Некорректный user_id для отправки в MAX: %r" % (user_id,))
    text = text if isinstance(text, str) else ""
    if not text:
        raise RuntimeError("Пустой текст сообщения в MAX.")
    if len(text) > 4000:
        text = text[:3997] + "..."
    body = {"text": text}
    if keyboard is not None:
        body["attachments"] = [keyboard]
    res = max_call("POST", "/messages?user_id=%d" % user_id, body)
    # Успех — объект сообщения; ошибка при HTTP 200 — {"success": false, ...}.
    if isinstance(res, dict) and res.get("success") is False:
        raise RuntimeError("POST /messages failed: %s" % json.dumps(res, ensure_ascii=False))
    time.sleep(0.6)  # лимит 2 сообщения/сек в один чат
    return res


def append_json_line(path, obj):
    line = json.dumps(obj, ensure_ascii=False) + "\n"
    with open(path, "a", encoding="utf-8") as f:
        f.write(line)


def vk_call(method, **params):
    """Вызов VK API ключом сообщества через vk.py (обмен суррогата — в процессе хелпера)."""
    args = [sys.executable, VK_HELPER, method]
    for key, value in params.items():
        args.append("%s=%s" % (key, value))
    proc = subprocess.run(args, capture_output=True, text=True, timeout=60)
    try:
        return json.loads(proc.stdout)
    except ValueError:
        raise RuntimeError("vk.py %s: не JSON в ответе: %s" % (method, proc.stdout[:300]))


# --- KV (задачи от Worker'а) -------------------------------------------------

def kv_run(*args):
    """Один вызов wrangler kv через cf-wrangler.py (cwd=BACKEND_DIR: там wrangler.toml)."""
    proc = subprocess.run(
        [sys.executable, CF_WRANGLER, "kv"] + list(args),
        capture_output=True, text=True, timeout=120, cwd=BACKEND_DIR)
    if proc.returncode != 0:
        raise RuntimeError("wrangler kv %s failed (exit %d): %s"
                           % (" ".join(args), proc.returncode,
                              (proc.stderr or proc.stdout).strip()[-500:]))
    return proc.stdout


def kv_list_task_keys():
    raw = kv_run("key", "list", "--binding", "POSTS", "--remote")
    try:
        items = json.loads(raw)
    except ValueError:
        raise RuntimeError("wrangler kv key list: не JSON: %s" % raw[:300])
    return [it["name"] for it in items
            if isinstance(it, dict) and isinstance(it.get("name"), str)
            and (it["name"].startswith(KV_DECISION_PREFIX)
                 or it["name"].startswith(KV_REPLY_PREFIX)
                 or it["name"].startswith(KV_IMAGE_PREFIX))]


def kv_get(key):
    return kv_run("key", "get", key, "--binding", "POSTS", "--remote")


def kv_put(key, value):
    kv_run("key", "put", key, "--binding", "POSTS", "--remote", "--value", value)


def kv_delete(key):
    kv_run("key", "delete", key, "--binding", "POSTS", "--remote")


# --- Общая логика с tg-poller.py (скопировано как есть) ----------------------

def handle_reply(item, d):
    """Ответ Юрия из Mini App в диалог группы ВК (тот же код, что в tg-poller.py;
    item["chat_id"] здесь — MAX user_id, подтверждение уходит в MAX)."""
    peer_id = d.get("peer_id")
    name = d.get("name") if isinstance(d.get("name"), str) and d.get("name").strip() else str(peer_id)
    text = d.get("text") if isinstance(d.get("text"), str) else ""
    text = text.strip()
    if not isinstance(peer_id, int) or peer_id <= 0:
        raise RuntimeError("Некорректный peer_id для ответа: " + json.dumps(d, ensure_ascii=False))
    if not text or len(text) > 4000:
        raise RuntimeError("Некорректный текст ответа (1..4000 знаков).")
    res = vk_call("messages.send", peer_id=peer_id, message=text)
    if "response" not in res:
        raise RuntimeError("VK messages.send: " + json.dumps(res, ensure_ascii=False))
    try:
        vk_call("messages.markAsRead", peer_id=peer_id)
    except Exception:
        pass
    send_message(item["chat_id"], "✅ Ответ отправлен: %s." % name)
    return "reply"


def load_vk_msg_state():
    try:
        with open(VK_MSG_STATE, encoding="utf-8") as f:
            data = json.load(f)
        return {str(k): int(v) for k, v in (data or {}).items()}
    except (FileNotFoundError, ValueError, TypeError):
        return {}


def save_vk_msg_state(state):
    tmp = VK_MSG_STATE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(state, f)
    os.replace(tmp, VK_MSG_STATE)


def check_vk_messages(allowed):
    """Новые непрочитанные сообщения в группе ВК -> алерт каждому из allowlist.
    Первый запуск — только baseline, без алертов (старые непрочитанные Юрий уже видел).
    Ошибка здесь никогда не должна ронять опрос MAX. Файл состояния ОБЩИЙ
    с Telegram-поллером (ready/vk-messages-state.json)."""
    try:
        res = vk_call("messages.getConversations", count=10, extended=1)
    except Exception as e:
        print("vk messages check failed: %s" % e, file=sys.stderr)
        return
    resp = res.get("response") or {}
    profiles = {p["id"]: (p.get("first_name", "") + " " + p.get("last_name", "")).strip()
                for p in resp.get("profiles", [])}
    state = load_vk_msg_state()
    baseline = not state
    new_state = dict(state)
    alerts = []
    for item in resp.get("items", []):
        conv = item.get("conversation") or {}
        peer = conv.get("peer") or {}
        if peer.get("type") != "user":
            continue
        peer_id = peer.get("id")
        if not isinstance(peer_id, int):
            continue
        last_id = int(conv.get("last_message_id") or 0)
        new_state[str(peer_id)] = last_id
        if baseline:
            continue
        prev = state.get(str(peer_id), 0)
        unread = int(conv.get("unread_count") or 0)
        if last_id > prev and unread > 0:
            last = item.get("last_message") or {}
            preview = (last.get("text") or "")[:200]
            name = profiles.get(peer_id) or ("id%d" % peer_id)
            alerts.append((name, preview))
    save_vk_msg_state(new_state)
    if not alerts:
        return
    for name, preview in alerts:
        text = "💬 Новое сообщение в группе ВК\nОт: %s\n%s" % (name, preview)
        for user_id in sorted(allowed):
            try:
                send_message(user_id, text,
                             open_app_keyboard("💬 Открыть сообщения", payload="messages"))
            except Exception as e:
                print("vk alert to %s failed: %s" % (user_id, e), file=sys.stderr)


def load_allowlist():
    with open(ALLOWLIST, encoding="utf-8") as f:
        parsed = json.load(f)
    if not parsed or not isinstance(parsed.get("users"), list):
        raise RuntimeError("max-allowed-users.json: нет массива users")
    return {u["id"] for u in parsed["users"] if isinstance(u, dict) and isinstance(u.get("id"), int)}


# --- Очередь перегенерации картинок (та же логика, что в tg-poller.py) -----
# Формат записи в ready/image-regen-queue.json (JSON-массив):
#   {"id": "img-<ts>-<hex6>", "post": "01", "file": "01-....md",
#    "comment": "...", "by_id": <int>, "source": "max"|"telegram",
#    "created_at": "<ISO>", "status": "pending",
#    "prev_status": "<статус поста до перегенерации>",
#    "image_file": "01-....png"}  (file без .md + .png).
# Критерии приёмки перегенерированной картинки — для cron-обработчика
# очереди (его создаёт координатор), поллеры картинку НЕ проверяют.
# Утверждённый Мирон (проверено глазами 2026-12-03) — это ПРАВИЛЬНЫЙ
# дизайн, а НЕ отклонения: лицо — чёрный скруглённый экран со светящимися
# голубыми закрытыми глазами (две дуги) и лёгкой улыбкой; тонкая антенна
# с красным кончиком и маленькая красная вертикальная полоса; пальцы
# сегментированные (chunky); тело белое глянцевое, суставы светло-серые;
# метка «22°» на груди. Отбраковывать: лицо НЕ экран, нет антенны, нет
# метки «22°» на груди, вытянутые пропорции, текст/логотипы/водяные знаки
# (кроме метки на груди), Мирон выглядит наложенным, сцена не соответствует посту.

def _regen_queue_id():
    return "img-%d-%s" % (int(time.time()), secrets.token_hex(3))


def _load_image_regen_queue():
    """Прочитать очередь; нет файла — []; битый — в .broken-<дата>, новый []."""
    try:
        with open(IMAGE_REGEN_QUEUE, encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, list):
            raise ValueError("очередь перегенерации — не JSON-массив")
        return data
    except FileNotFoundError:
        return []
    except (ValueError, TypeError) as e:
        broken = "%s.broken-%s" % (
            IMAGE_REGEN_QUEUE, datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S"))
        os.replace(IMAGE_REGEN_QUEUE, broken)
        print("image-regen-queue БИТЫЙ (%s), перенесён в %s, начат новый массив"
              % (e, broken), file=sys.stderr)
        return []


def _save_image_regen_queue(queue):
    tmp = IMAGE_REGEN_QUEUE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(queue, f, ensure_ascii=False, indent=2)
    os.replace(tmp, IMAGE_REGEN_QUEUE)


def _refresh_posts_in_kv():
    """Пересобрать dist/posts.json и загрузить в KV (бейдж статуса — в приложение).
    Статус «КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ» — в whitelist сборщика
    (tools/build-tg-posts-json.py), иначе пересборка сбросит его в ЧЕРНОВИК."""
    proc = subprocess.run([sys.executable, BUILD_POSTS_JSON, "--no-images"],
                          capture_output=True, text=True, timeout=300, cwd=BASE)
    if proc.returncode != 0:
        raise RuntimeError("build-tg-posts-json.py --no-images failed: %s"
                           % (proc.stderr or proc.stdout)[-500:])
    kv_run("key", "put", "posts.json", "--path", "../dist/posts.json",
           "--binding", "POSTS", "--remote")


def enqueue_image_regen(task):
    """Запрос на перегенерацию картинки: в очередь + статус поста + posts.json в KV.
    task: {"post", "file", "comment", "by_id", "source"}. Возвращает id записи.
    Идемпотентность: если статус поста уже «КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ» и в
    очереди есть pending-запись для этого поста — вернуть её id, дубликат
    не создавать, статус не трогать (только пересинхронизировать posts.json
    в KV, чтобы бейдж точно был в приложении). Запрос не теряется:
    запись в очередь делается ДО смены статуса и загрузки в KV."""
    post_no = str(task.get("post") or "")
    filename = str(task.get("file") or "")
    comment = task.get("comment") if isinstance(task.get("comment"), str) else ""
    by_id = task.get("by_id")
    source = task.get("source")
    if (not re.match(r"^\d{2}$", post_no) or not re.match(r"^\d{2}-.+\.md$", filename)
            or not filename.startswith(post_no + "-")):
        raise RuntimeError("Некорректный номер/файл поста для перегенерации картинки: "
                           + json.dumps(task, ensure_ascii=False))
    path = os.path.join(POSTS_DIR, filename)
    if not os.path.isfile(path):
        raise RuntimeError("Файл поста не найден: " + filename)
    with open(path, encoding="utf-8") as f:
        text = f.read()
    if not text:
        raise RuntimeError("Пустой текст поста " + filename)
    m = re.search(r"Статус:\s*([^.]+)\.", text)
    prev_status = m.group(1).strip() if m else "ЧЕРНОВИК"
    queue = _load_image_regen_queue()
    if prev_status == IMAGE_REGEN_STATUS:
        for entry in queue:
            if entry.get("post") == post_no and entry.get("status") == "pending":
                _refresh_posts_in_kv()
                return entry["id"]
    entry = {
        "id": _regen_queue_id(),
        "post": post_no,
        "file": filename,
        "comment": comment,
        "by_id": by_id if isinstance(by_id, int) else None,
        "source": source,
        "created_at": now_iso(),
        "status": "pending",
        "prev_status": prev_status,
        "image_file": filename[:-3] + ".png",
    }
    queue.append(entry)
    _save_image_regen_queue(queue)
    if prev_status != IMAGE_REGEN_STATUS:
        updated = re.sub(r"Статус:\s*[^.\n]+\.", "Статус: " + IMAGE_REGEN_STATUS + ".",
                         text, count=1)
        if updated == text or not re.search(r"Статус:\s*" + IMAGE_REGEN_STATUS, updated):
            raise RuntimeError("Не удалось заменить статус в посте " + filename)
        with open(path, "w", encoding="utf-8") as f:
            f.write(updated)
    _refresh_posts_in_kv()
    return entry["id"]


def apply_decision(decision):
    """То же, что узел Apply decision в workflow: статус + комментарий + копия.
    Копия из tg-poller.py без изменений."""
    post_no = decision["post_no"]
    filename = decision["file"]
    action = decision["action"]
    comment = decision["comment"]
    date = decision["date"]
    path = os.path.join(POSTS_DIR, filename)
    with open(path, encoding="utf-8") as f:
        text = f.read()
    if not text:
        raise RuntimeError("Пустой текст поста " + filename)
    new_status = "УТВЕРЖДЁН" if action == "approve" else "НА ПРОВЕРКЕ"
    updated = re.sub(r"Статус:\s*[^.\n]+\.", "Статус: " + new_status + ".", text, count=1)
    if updated == text or not re.search(r"Статус:\s*УТВЕРЖДЁН|Статус:\s*НА ПРОВЕРКЕ", updated):
        raise RuntimeError("Не удалось заменить статус в посте " + filename)
    final = updated
    if action == "revise" and comment:
        note = "Комментарий Юрия (%s): %s" % (date[:10], comment)
        if "\n---\n" in final:
            final = final.replace("\n---\n", "\n" + note + "\n\n---\n", 1)
        else:
            final = final.rstrip() + "\n\n" + note + "\n"
    with open(path, "w", encoding="utf-8") as f:
        f.write(final)
    if action == "approve":
        os.makedirs(APPROVED_DIR, exist_ok=True)
        with open(os.path.join(APPROVED_DIR, filename), "w", encoding="utf-8") as f:
            f.write(final)
    return new_status


# --- Разбор updates MAX ------------------------------------------------------

def _as_user_id(value):
    if isinstance(value, int):
        return value
    if isinstance(value, dict) and isinstance(value.get("user_id"), int):
        return value["user_id"]
    return None


def classify(update):
    """update_type -> kind: start | callback | other. Возвращает единый item,
    как classify() в tg-poller.py (chat_id здесь — recipient.chat_id,
    user_id — sender.user_id; для отправок используется user_id)."""
    utype = update.get("update_type")
    item = {"kind": "other", "chat_id": None, "chat_type": "",
            "user_id": None, "user_name": "", "text": "",
            "payload": None, "callback_id": None}
    if utype == "bot_started":
        # payload — метка ?start=; пользователь — в user / chat_id / message.
        item["kind"] = "start"
        item["payload"] = update.get("payload")
        item["user_id"] = (_as_user_id(update.get("user"))
                           or _as_user_id((update.get("message") or {}).get("sender"))
                           or (update.get("chat_id") if isinstance(update.get("chat_id"), int) else None))
        user = update.get("user") or {}
        if isinstance(user, dict):
            item["user_name"] = user.get("username") or user.get("first_name") or ""
        if isinstance(update.get("chat_id"), int):
            item["chat_id"] = update["chat_id"]
            item["chat_type"] = "dialog"
    elif utype == "message_created":
        msg = update.get("message") or {}
        body = msg.get("body") or {}
        sender = msg.get("sender") or {}
        recipient = msg.get("recipient") or {}
        item["user_id"] = _as_user_id(sender)
        item["user_name"] = sender.get("username") or sender.get("first_name") or ""
        item["chat_id"] = recipient.get("chat_id") if isinstance(recipient.get("chat_id"), int) else None
        item["chat_type"] = recipient.get("chat_type") or ""
        text = body.get("text") if isinstance(body.get("text"), str) else ""
        item["text"] = text
        if text == "/start" or text.startswith("/start "):
            item["kind"] = "start"
    elif utype == "message_callback":
        cb = update.get("callback") or {}
        item["kind"] = "callback"
        item["callback_id"] = cb.get("callback_id")
        item["payload"] = cb.get("payload")
        item["user_id"] = _as_user_id(cb.get("user"))
        user = cb.get("user") or {}
        if isinstance(user, dict):
            item["user_name"] = user.get("username") or user.get("first_name") or ""
    # Остальные типы (message_edited, bot_stopped и т.д.) — пропускаем.
    return item


# --- Задачи из KV ------------------------------------------------------------

def _confirm_targets(task, allowed):
    """Кому слать подтверждение: by_id из задачи; если его нет — всем из allowlist."""
    by_id = task.get("by_id")
    if isinstance(by_id, int) and by_id > 0:
        return [by_id]
    return sorted(allowed)


def _confirm(task, allowed, text):
    targets = _confirm_targets(task, allowed)
    if not targets:
        print("kv task: некому подтвердить (allowlist пуст, by_id нет): %s"
              % json.dumps(task, ensure_ascii=False), file=sys.stderr)
        return
    for user_id in targets:
        try:
            send_message(user_id, text)
        except Exception as e:
            print("kv confirm to %s failed: %s" % (user_id, e), file=sys.stderr)


def handle_kv_decision(task, allowed):
    """Задача max-decision:* из KV: валидация как в tg handle_web_app_data,
    затем apply_decision + запись в ОБЩИЙ review-log.json + подтверждение."""
    action = task.get("action")
    post_no = str(task.get("post") or "")
    filename = str(task.get("file") or "")
    comment = task.get("comment") if isinstance(task.get("comment"), str) else ""
    date = task.get("date") if isinstance(task.get("date"), str) else now_iso()
    if action not in ("approve", "revise"):
        raise RuntimeError("Некорректное действие в задаче KV: " + json.dumps(task, ensure_ascii=False))
    if not re.match(r"^\d{2}$", post_no) or not re.match(r"^\d{2}-.+\.md$", filename) or not filename.startswith(post_no + "-"):
        raise RuntimeError("Некорректный номер/файл поста в задаче KV: " + json.dumps(task, ensure_ascii=False))
    decision = {"post_no": post_no, "file": filename, "action": action,
                "comment": comment, "date": date}
    new_status = apply_decision(decision)
    append_json_line(REVIEW_LOG, {
        "date": date,
        "post": post_no,
        "file": filename,
        "action": action,
        "status": new_status,
        "comment": comment,
        "by": task.get("by") if isinstance(task.get("by"), str) else "",
        "by_id": task.get("by_id"),
        "chatId": task.get("by_id"),
        "source": "max",
    })
    if action == "approve":
        text = ("✅ Пост № %s утверждён. Статус: УТВЕРЖДЁН. Копия в posts/approved/. "
                "Утром уйдёт в ВК после запуска публикации." % post_no)
    else:
        text = ("↩️ Пост № %s отправлен на переделку. Комментарий добавлен в файл поста, "
                "статус: НА ПРОВЕРКЕ." % post_no)
    _confirm(task, allowed, text)
    return action


def handle_kv_image(task, allowed):
    """Задача max-image:* из KV: перегенерация картинки поста.
    Валидация как в handle_kv_decision, затем enqueue_image_regen
    (очередь + статус «КАРТИНКА НА ПЕРЕГЕНЕРАЦИИ» + posts.json в KV)
    и подтверждение автору. Возвращает "image"."""
    post_no = str(task.get("post") or "")
    filename = str(task.get("file") or "")
    comment = task.get("comment") if isinstance(task.get("comment"), str) else ""
    if not re.match(r"^\d{2}$", post_no) or not re.match(r"^\d{2}-.+\.md$", filename) or not filename.startswith(post_no + "-"):
        raise RuntimeError("Некорректный номер/файл поста в задаче KV: " + json.dumps(task, ensure_ascii=False))
    enqueue_image_regen({"post": post_no, "file": filename, "comment": comment,
                         "by_id": task.get("by_id"), "source": "max"})
    _confirm(task, allowed,
             "🖼️ Принял: перегенерирую картинку для поста № %s. "
             "Как будет готова — обновлю её в приложении и пришлю сюда." % post_no)
    return "image"


def handle_kv_reply(task, allowed):
    """Задача max-reply:* из KV: ответ в диалог ВК (та же валидация и вызовы
    VK, что в handle_reply tg-poller.py), подтверждение — автору задачи."""
    peer_id = task.get("peer_id")
    text = task.get("text") if isinstance(task.get("text"), str) else ""
    if not isinstance(peer_id, int) or peer_id <= 0:
        raise RuntimeError("Некорректный peer_id в задаче KV: " + json.dumps(task, ensure_ascii=False))
    if not text.strip() or len(text) > 4000:
        raise RuntimeError("Некорректный текст ответа в задаче KV (1..4000 знаков).")
    # handle_reply из tg-poller.py делает VK-отправку + markAsRead + подтверждение
    # в MAX; item["chat_id"] — первый адресат подтверждения.
    targets = _confirm_targets(task, allowed)
    if not targets:
        raise RuntimeError("Некорректный by_id в задаче KV и пустой allowlist: "
                           "некому подтвердить ответ: " + json.dumps(task, ensure_ascii=False))
    handle_reply({"chat_id": targets[0]}, task)
    for user_id in targets[1:]:
        try:
            name = task.get("name") if isinstance(task.get("name"), str) and task.get("name").strip() else str(peer_id)
            send_message(user_id, "✅ Ответ отправлен: %s." % name)
        except Exception as e:
            print("kv reply confirm to %s failed: %s" % (user_id, e), file=sys.stderr)
    return "reply"


def process_kv_tasks(allowed):
    """Забрать pending-задачи из KV, применить, удалить ключ ТОЛЬКО после успеха.
    При ошибке — attempts+1 обратно в тот же ключ; после 3 попыток — dead-letter."""
    counts = {"decisions": 0, "replies": 0, "images": 0, "failed": 0, "dead": 0}
    try:
        keys = kv_list_task_keys()
    except Exception as e:
        print("kv key list failed: %s" % e, file=sys.stderr)
        return counts
    for key in keys:
        try:
            raw = kv_get(key)
        except Exception as e:
            counts["failed"] += 1
            print("kv get %s failed: %s" % (key, e), file=sys.stderr)
            continue
        try:
            task = json.loads(raw)
            if not isinstance(task, dict):
                raise RuntimeError("значение задачи KV — не JSON-объект")
        except (ValueError, RuntimeError) as e:
            counts["failed"] += 1
            print("kv task %s: bad value, оставляю ключ: %s" % (key, e), file=sys.stderr)
            continue
        try:
            if key.startswith(KV_DECISION_PREFIX):
                counts["decisions"] += 1
                handle_kv_decision(task, allowed)
            elif key.startswith(KV_IMAGE_PREFIX):
                counts["images"] += 1
                handle_kv_image(task, allowed)
            else:
                counts["replies"] += 1
                handle_kv_reply(task, allowed)
        except Exception as e:
            counts["failed"] += 1
            attempts = int(task.get("attempts") or 0) + 1
            if attempts >= MAX_ATTEMPTS:
                dead_key = "%s%s:%s" % (KV_DEAD_PREFIX, key, now_iso().replace(":", "").replace("-", ""))
                try:
                    dead = dict(task)
                    dead.update({"attempts": attempts, "error": str(e), "failed_at": now_iso()})
                    kv_put(dead_key, json.dumps(dead, ensure_ascii=False))
                    kv_delete(key)
                    counts["dead"] += 1
                    print("kv task %s: %d попытки исчерпаны, перенесено в %s: %s"
                          % (key, attempts, dead_key, e), file=sys.stderr)
                except Exception as e2:
                    print("kv task %s: dead-letter failed (%s), ключ оставлен: %s"
                          % (key, e2, e), file=sys.stderr)
            else:
                try:
                    task["attempts"] = attempts
                    kv_put(key, json.dumps(task, ensure_ascii=False))
                except Exception as e2:
                    print("kv task %s: не удалось записать attempts (%s): %s"
                          % (key, e2, e), file=sys.stderr)
                print("kv task %s failed (попытка %d/%d), ключ оставлен: %s"
                      % (key, attempts, MAX_ATTEMPTS, e), file=sys.stderr)
            continue
        try:
            kv_delete(key)
        except Exception as e:
            counts["failed"] += 1
            print("kv delete %s failed (задача ПРИМЕНЕНА, ключ остался — "
                  "следующий запуск попробует снова): %s" % (key, e), file=sys.stderr)
    return counts


# --- Состояние marker ----------------------------------------------------------

def load_marker():
    try:
        with open(STATE, encoding="utf-8") as f:
            marker = json.load(f).get("marker")
        return int(marker) if isinstance(marker, int) else None
    except (FileNotFoundError, ValueError, TypeError):
        return None


def save_marker(marker):
    tmp = STATE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({"marker": marker}, f)
    os.replace(tmp, STATE)


# --- Главный проход ------------------------------------------------------------

def main():
    marker = load_marker()
    path = "/updates?limit=100&timeout=10"
    if marker is not None:
        path += "&marker=%d" % marker
    res = max_call("GET", path)
    updates = res.get("updates") or []
    new_marker = res.get("marker")
    allowed = load_allowlist()
    counts = {"updates": len(updates), "start": 0, "decisions": 0, "replies": 0,
              "images": 0, "denied": 0, "errors": 0, "kv_failed": 0, "kv_dead": 0}
    for u in updates:
        item = classify(u)
        try:
            user_id = item["user_id"]
            is_allowed = isinstance(user_id, int) and user_id in allowed
            if not is_allowed:
                counts["denied"] += 1
                entry = {
                    "date": now_iso(),
                    "userId": user_id,
                    "userName": item["user_name"],
                    "chatId": item["chat_id"],
                    "chatType": item["chat_type"] or "",
                    "kind": item["kind"],
                }
                if item["payload"]:
                    entry["payload"] = item["payload"]
                append_json_line(ACCESS_LOG, entry)
                if item["chat_type"] in ("dialog", "private") and user_id:
                    send_message(user_id, "Доступ закрыт.")
                continue
            if item["kind"] == "start":
                counts["start"] += 1
                send_message(user_id, WELCOME,
                             open_app_keyboard("📋 Открыть контент"))
            # callback / other от разрешённого пользователя — ничего не делаем.
        except Exception as e:  # одно обновление не должно блокировать очередь
            counts["errors"] += 1
            print("update %s failed: %s" % (json.dumps(u, ensure_ascii=False)[:300], e),
                  file=sys.stderr)
    if isinstance(new_marker, int):
        save_marker(new_marker)
    try:
        kv_counts = process_kv_tasks(allowed)
        counts["decisions"] += kv_counts["decisions"]
        counts["replies"] += kv_counts["replies"]
        counts["images"] += kv_counts["images"]
        counts["kv_failed"] += kv_counts["failed"]
        counts["kv_dead"] += kv_counts["dead"]
    except Exception as e:  # задачи KV не должны ронять поллер
        print("process_kv_tasks failed: %s" % e, file=sys.stderr)
    try:
        check_vk_messages(allowed)
    except Exception as e:  # проверка сообщений ВК не должна ронять поллер
        print("check_vk_messages failed: %s" % e, file=sys.stderr)
    print("max-poller: updates=%d start=%d decisions=%d replies=%d images=%d denied=%d "
          "errors=%d kv_failed=%d kv_dead=%d marker=%s"
          % (counts["updates"], counts["start"], counts["decisions"],
             counts["replies"], counts["images"], counts["denied"], counts["errors"],
             counts["kv_failed"], counts["kv_dead"], new_marker))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
