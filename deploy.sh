#!/bin/bash

# Скрипт для развертывания бота на сервере

SERVER_USER="root"  # или ваш пользователь на сервере
SERVER_HOST="YOUR_SERVER_IP"  # замените на IP вашего сервера
SERVER_PATH="/opt/tgbot"  # путь на сервере где будет лежать бот

echo "🚀 Начинаем развертывание бота на сервере..."

# 1. Создаем архив с файлами проекта
echo "📦 Создаем архив..."
tar -czf tgbot.tar.gz \
    --exclude='.git' \
    --exclude='__pycache__' \
    --exclude='*.pyc' \
    --exclude='.DS_Store' \
    --exclude='node_modules' \
    *.py requirements.txt game/ web/ data/

# 2. Копируем архив на сервер
echo "📤 Копируем файлы на сервер..."
scp tgbot.tar.gz $SERVER_USER@$SERVER_HOST:/tmp/

# 3. Подключаемся к серверу и разворачиваем
echo "🔧 Разворачиваем на сервере..."
ssh $SERVER_USER@$SERVER_HOST << 'EOF'
    # Создаем директорию для бота
    mkdir -p /opt/tgbot
    cd /opt/tgbot
    
    # Распаковываем архив
    tar -xzf /tmp/tgbot.tar.gz
    
    # Обновляем систему и устанавливаем Python
    apt update
    apt install -y python3 python3-pip python3-venv nginx supervisor
    
    # Создаем виртуальное окружение
    python3 -m venv venv
    source venv/bin/activate
    
    # Устанавливаем зависимости
    pip install -r requirements.txt
    
    # Создаем конфигурационный файл для supervisor
    cat > /etc/supervisor/conf.d/tgbot.conf << 'SUPERVISOR_EOF'
[program:tgbot]
command=/opt/tgbot/venv/bin/python /opt/tgbot/main.py
directory=/opt/tgbot
user=root
autostart=true
autorestart=true
stderr_logfile=/var/log/tgbot_err.log
stdout_logfile=/var/log/tgbot_out.log
environment=PATH="/opt/tgbot/venv/bin"
SUPERVISOR_EOF

    # Создаем конфигурационный файл для nginx (для веб-части)
    cat > /etc/nginx/sites-available/tgbot << 'NGINX_EOF'
server {
    listen 80;
    server_name YOUR_DOMAIN_OR_IP;  # замените на ваш домен или IP
    
    location /game {
        alias /opt/tgbot/game;
        try_files $uri $uri/ /game/index.html;
    }
    
    location /api {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
NGINX_EOF
    
    # Активируем сайт
    ln -sf /etc/nginx/sites-available/tgbot /etc/nginx/sites-enabled/
    nginx -t && systemctl reload nginx
    
    # Перезапускаем supervisor
    supervisorctl reread
    supervisorctl update
    supervisorctl restart tgbot
    
    echo "✅ Бот успешно развернут!"
EOF

# 4. Очищаем временные файлы
rm tgbot.tar.gz

echo "🎉 Развертывание завершено!"
echo "📝 Не забудьте:"
echo "   1. Заменить YOUR_SERVER_IP на реальный IP сервера"
echo "   2. Настроить config.py с правильными токенами"
echo "   3. Проверить логи: ssh $SERVER_USER@$SERVER_HOST 'tail -f /var/log/tgbot_out.log'"
