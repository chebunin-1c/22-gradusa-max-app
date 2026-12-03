#!/bin/bash
# Сторож поллера MAX-бота «Контент 22 градуса».
# Юниты systemd в /etc НЕ переживают замену машины, поэтому этот скрипт
# раз в 5 минут проверяет: активен ли таймер и свежий ли опрос
# (state-файл не старше 10 минут). Если нет — пересоздаёт службу,
# включает таймер и запускает опрос.
# Запуск: единый health-watchdog (cron health-watchdog).
STATE=/home/hatch/workspace/22-gradusa-content/ready/max-poller-state.json
if systemctl is-active --quiet max-poller.timer && [ -f "$STATE" ] && \
   [ $(( $(date +%s) - $(stat -c %Y "$STATE") )) -lt 600 ]; then
  exit 0
fi
bash /home/hatch/workspace/22-gradusa-content/max-app/setup-max-poller-service.sh >/dev/null 2>&1
systemctl enable --now max-poller.timer >/dev/null 2>&1 || true
systemctl start max-poller.service >/dev/null 2>&1 || true
echo "max-poller watchdog: restored at $(date -Is)"
