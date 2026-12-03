#!/bin/bash
# Восстановление службы поллера MAX-бота после замены машины.
# Юнит и таймер в /etc НЕ переживают замену машины, поэтому этот скрипт
# пересоздаёт их из /home. Идемпотентен.
#
# Поллер (max-poller.py) опрашивает GET /updates раз в минуту, проверяет
# доступ по max-allowed-users.json и забирает решения из Cloudflare KV
# (ключи max-decision:* / max-reply:*), которые туда кладёт Worker.
# Прокси-переменные берутся из /home/hatch/.n8n/n8n.env (тот же файл, что
# у службы n8n; содержит пароль прокси — никогда не выводить в логи
# и не копировать в другие файлы). Сам токен бота нигде не хранится:
# max.py делает обмен суррогата с authd при каждом вызове.
#
# ВНИМАНИЕ: скрипт намеренно НЕ включает и НЕ запускает таймер.
# Таймер включается вручную, только когда: 1) в max-allowed-users.json
# внесён MAX user id Юрия (иначе бот ответит «Доступ закрыт» даже ему),
# 2) Worker-эндпоинты для решений готовы, 3) в max-poller.py подставлен
# MAX_APP_URL мини-приложения. Включение:
#   systemctl enable --now max-poller.timer
set -e
cat > /etc/systemd/system/max-poller.service <<'EOF'
[Unit]
Description=MAX bot poller for 22 gradusa content farm (approval loop)
After=network.target

[Service]
Type=oneshot
User=root
Environment=HOME=/home/hatch
EnvironmentFile=-/home/hatch/.n8n/n8n.env
ExecStart=/usr/bin/python3 /home/hatch/workspace/22-gradusa-content/max-app/max-poller.py
EOF
cat > /etc/systemd/system/max-poller.timer <<'EOF'
[Unit]
Description=Run MAX bot poller every minute

[Timer]
OnBootSec=1min
OnUnitActiveSec=1min
Unit=max-poller.service

[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload
systemctl reset-failed max-poller.service 2>/dev/null || true
echo "max-poller units created (timer NOT enabled — see header of this script)"
systemctl cat max-poller.service max-poller.timer --no-pager
echo "To enable when ready: systemctl enable --now max-poller.timer"
