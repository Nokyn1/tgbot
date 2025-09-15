# Telegram HTML5 Game Bot Starter (Doodle Jump-like)


Проект: бот (aiogram v3), веб (FastAPI) и HTML5-игра (Phaser). Лидерборд через Telegram Games API.


## Шаги запуска
1) Создай `.env` (см. пример). `GAME_URL` укажи HTTPS (ngrok/домен).
2) `docker compose up --build`
3) Добавь бота админом канала из `CHANNEL_ID`.
4) В приватном чате с ботом: `/post_game` — опубликует сообщение с игрой.
5) Игроки жмут Play, играют, очки пишутся в Telegram-лидерборд. `/top` покажет топ.


## Частые проблемы
- Game URL должен быть HTTPS в BotFather и в переменных.
- CHANNEL_ID у канала выглядит как `-100...`.
- Если `/top` пуст — ещё никто не играл, либо нет последнего message_id (выполни `/post_game`).