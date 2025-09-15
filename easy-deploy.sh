#!/bin/bash

# Простой скрипт развертывания бота

# НАСТРОЙКИ - ОБЯЗАТЕЛЬНО ИЗМЕНИТЕ!
SERVER_USER="root"              # пользователь на сервере
SERVER_HOST="94.183.235.40"    # IP адрес вашего сервера
BOT_TOKEN="7282951692:AAFsH80fqcGSFXCn_rfI1D0m9Mo8kY3kBio"      # токен вашего бота
OWNER_ID="-100475683667"     # ваш Telegram ID

echo "🚀 Развертывание Telegram бота..."

# Проверяем настройки
if [ "$SERVER_HOST" = "YOUR_SERVER_IP" ]; then
    echo "❌ Ошибка: Замените YOUR_SERVER_IP на реальный IP сервера!"
    exit 1
fi

if [ "$BOT_TOKEN" = "YOUR_BOT_TOKEN" ]; then
    echo "❌ Ошибка: Замените YOUR_BOT_TOKEN на реальный токен бота!"
    exit 1
fi

# Создаем архив
echo "📦 Создаем архив..."
tar -czf tgbot-deploy.tar.gz \
    --exclude='.git' \
    --exclude='__pycache__' \
    --exclude='*.pyc' \
    --exclude='.DS_Store' \
    *.py requirements.txt game/ web/ *.service *.sh

# Копируем на сервер
echo "📤 Копируем на сервер..."
scp tgbot-deploy.tar.gz $SERVER_USER@$SERVER_HOST:/tmp/

# Развертываем
echo "🔧 Устанавливаем на сервере..."
ssh $SERVER_USER@$SERVER_HOST << EOF
    # Переходим в рабочую директорию
    mkdir -p /opt/tgbot
    cd /opt/tgbot
    
    # Распаковываем
    tar -xzf /tmp/tgbot-deploy.tar.gz
    
    # Устанавливаем системные пакеты
    apt update
    apt install -y python3 python3-pip python3-venv nginx
    
    # Создаем виртуальное окружение
    python3 -m venv venv
    source venv/bin/activate
    pip install -r requirements.txt
    
    # Создаем config.py с вашими настройками
    cat > config.py << CONFIG_EOF
BOT_TOKEN = '$BOT_TOKEN'
OWNER_ID = $OWNER_ID
CHANNEL_ID = -1002534725566  # замените на ID вашего канала
ADMIN_CHAT_ID = -1002534725566  # замените на ID админского чата
GAME_SHORT_NAME = 'EFIR_Doodle'
GAME_URL = 'http://$SERVER_HOST/game/index.html'
CONFIG_EOF
    
    # Настраиваем права доступа
    chmod +x *.sh
    
    # Устанавливаем systemd сервисы
    cp tgbot.service /etc/systemd/system/
    cp tgbot-web.service /etc/systemd/system/
    
    # Настраиваем nginx
    cat > /etc/nginx/sites-available/tgbot << NGINX_EOF
server {
    listen 80;
    server_name $SERVER_HOST;
    
    location /game {
        alias /opt/tgbot/game;
        try_files \\\$uri \\\$uri/ /game/index.html;
    }
    
    location /api {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host \\\$host;
        proxy_set_header X-Real-IP \\\$remote_addr;
    }
}
NGINX_EOF
    
    ln -sf /etc/nginx/sites-available/tgbot /etc/nginx/sites-enabled/
    nginx -t && systemctl reload nginx
    
    # Запускаем сервисы
    systemctl daemon-reload
    systemctl enable tgbot tgbot-web
    systemctl start tgbot tgbot-web
    
    echo "✅ Бот установлен и запущен!"
EOF

# Очищаем
rm tgbot-deploy.tar.gz

echo ""
echo "🎉 Развертывание завершено!"
echo ""
echo "📋 Что дальше:"
echo "   1. Проверьте статус: ssh $SERVER_USER@$SERVER_HOST 'systemctl status tgbot'"
echo "   2. Посмотрите логи: ssh $SERVER_USER@$SERVER_HOST 'journalctl -u tgbot -f'"
echo "   3. Игра доступна по адресу: http://$SERVER_HOST/game"
echo "   4. API доступно по адресу: http://$SERVER_HOST/api"
echo ""
echo "🔧 Управление ботом на сервере:"
echo "   - Перезапуск: systemctl restart tgbot"
echo "   - Остановка: systemctl stop tgbot"
echo "   - Логи: journalctl -u tgbot -f"
