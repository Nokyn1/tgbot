# 🤖 Telegram Bot - Инструкция по развертыванию

## 🚀 Быстрый старт

### 1. Подготовка

1. **Получите данные вашего сервера:**
   - IP адрес сервера
   - Логин (обычно `root`)
   - Пароль или SSH ключ

2. **Получите данные бота:**
   - Токен бота от @BotFather
   - Ваш Telegram ID (можно узнать у @userinfobot)

### 2. Настройка скрипта развертывания

Откройте файл `easy-deploy.sh` и замените:

```bash
SERVER_USER="root"              # ваш пользователь на сервере
SERVER_HOST="YOUR_SERVER_IP"    # IP адрес сервера
BOT_TOKEN="YOUR_BOT_TOKEN"      # токен бота
OWNER_ID="YOUR_TELEGRAM_ID"     # ваш Telegram ID
```

### 3. Запуск развертывания

```bash
# Сделайте скрипт исполняемым
chmod +x easy-deploy.sh

# Запустите развертывание
./easy-deploy.sh
```

## 🔧 Управление ботом на сервере

### Подключение к серверу
```bash
ssh root@YOUR_SERVER_IP
```

### Команды управления
```bash
# Статус бота
systemctl status tgbot

# Перезапуск бота
systemctl restart tgbot

# Остановка бота
systemctl stop tgbot

# Запуск бота
systemctl start tgbot

# Логи бота в реальном времени
journalctl -u tgbot -f

# Логи веб-сервера
journalctl -u tgbot-web -f
```

### Обновление бота
```bash
# На вашем компьютере (после изменений в коде)
./easy-deploy.sh

# На сервере (перезапуск после обновления)
systemctl restart tgbot tgbot-web
```

## 📁 Структура на сервере

```
/opt/tgbot/
├── main.py              # основной файл бота
├── handlers.py          # обработчики команд
├── db.py               # работа с базой данных
├── config.py           # конфигурация (создается автоматически)
├── venv/               # виртуальное окружение Python
├── game/               # файлы игры
├── web/                # веб API
└── data/               # база данных SQLite
```

## 🌐 Доступ к сервисам

- **Игра:** `http://YOUR_SERVER_IP/game`
- **API:** `http://YOUR_SERVER_IP/api`
- **Бот:** работает в фоне

## 🔍 Диагностика проблем

### Бот не отвечает
```bash
# Проверьте статус
systemctl status tgbot

# Посмотрите логи
journalctl -u tgbot -n 50

# Перезапустите
systemctl restart tgbot
```

### Игра не загружается
```bash
# Проверьте nginx
systemctl status nginx

# Проверьте веб-сервер
systemctl status tgbot-web

# Посмотрите логи nginx
tail -f /var/log/nginx/error.log
```

### Проблемы с базой данных
```bash
# Проверьте файл базы данных
ls -la /opt/tgbot/data/

# Пересоздайте базу (ОСТОРОЖНО: удалит данные)
cd /opt/tgbot
rm -f data/efir.db
python3 -c "from db import DB; DB('data/efir.db')"
```

## 📝 Логи

### Основные логи
- **Бот:** `journalctl -u tgbot`
- **Веб-сервер:** `journalctl -u tgbot-web`
- **Nginx:** `/var/log/nginx/access.log`, `/var/log/nginx/error.log`

### Полезные команды для логов
```bash
# Последние 100 строк логов бота
journalctl -u tgbot -n 100

# Логи за последний час
journalctl -u tgbot --since "1 hour ago"

# Следить за логами в реальном времени
journalctl -u tgbot -f
```

## 🆘 Получение помощи

Если что-то не работает:

1. **Проверьте логи** с помощью команд выше
2. **Убедитесь, что все сервисы запущены:**
   ```bash
   systemctl status tgbot tgbot-web nginx
   ```
3. **Проверьте конфигурацию:**
   ```bash
   cat /opt/tgbot/config.py
   ```
