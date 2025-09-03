# bot/main.py
import hmac, hashlib, os
from aiogram import Bot, Dispatcher, types
from aiogram.filters import Command
from aiogram.utils.keyboard import InlineKeyboardBuilder

BOT_TOKEN = os.getenv("BOT_TOKEN")
GAME_SHORT_NAME = os.getenv("GAME_SHORT_NAME")        # из BotFather
GAME_URL = os.getenv("GAME_URL")                      # https://your-domain/game/index.html
SECRET = os.getenv("GAME_SECRET", "supersecret")      # общий секрет с веб-сервисом

bot = Bot(BOT_TOKEN, parse_mode="HTML")
dp = Dispatcher()

# Храни последнее сообщение игры по каналу (в памяти/БД)
last_game_message = {}  # {channel_id: message_id}

@dp.message(Command("post_game"))
async def post_game(msg: types.Message):
    # Используй в приватном чате: /post_game - бот отправит игру в канал, где он админ
    # Либо прямо командой в канале, если включишь для каналов
    channel_id = ...  # подставь id канала (например, из ENV или конфигурации)
    sent = await bot.send_game(chat_id=channel_id, game_short_name=GAME_SHORT_NAME)
    last_game_message[channel_id] = sent.message_id
    await msg.answer("Игра опубликована в канале!")

@dp.callback_query()
async def on_game_click(cq: types.CallbackQuery):
    if cq.game_short_name != GAME_SHORT_NAME:
        return await cq.answer("Wrong game!", show_alert=True)

    # Сообщение-носитель игры:
    m = cq.message
    params = f"uid={cq.from_user.id}&chat_id={m.chat.id}&message_id={m.message_id}"
    sig = hmac.new(SECRET.encode(), params.encode(), hashlib.sha256).hexdigest()
    url = f"{GAME_URL}?{params}&sig={sig}"

    await bot.answer_callback_query(cq.id, url=url)

@dp.message(Command("top"))
async def top(msg: types.Message):
    channel_id = ...  # тот же канал
    message_id = last_game_message.get(channel_id)
    if not message_id:
        return await msg.answer("Ещё нет поста с игрой.")

    # Нужен user_id, для которого запрашиваем таблицу (любой участник)
    user_id = msg.from_user.id
    hs = await bot.get_game_high_scores(user_id=user_id, chat_id=channel_id, message_id=message_id)

    lines = [f"🏆 Топ по последнему посту:"]
    for i, row in enumerate(hs, start=1):
        name = row.user.full_name
        lines.append(f"{i}. {name} — {row.score}")
    await msg.answer("\n".join(lines))

if __name__ == "__main__":
    import asyncio
    from aiogram import F
    from aiogram.fsm.storage.memory import MemoryStorage
    asyncio.run(dp.start_polling(bot))
