#!/bin/bash

# Скрипт для запуска веб-сервера на продакшене

cd /opt/tgbot
source venv/bin/activate

# Запускаем веб-сервер на порту 8000
exec uvicorn web.main:app --host 0.0.0.0 --port 8000 --workers 1
