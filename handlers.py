from aiogram import Bot, types, F
from aiogram.types import ReplyKeyboardMarkup, KeyboardButton, InlineKeyboardButton, InlineKeyboardMarkup
from aiogram.utils.keyboard import ReplyKeyboardBuilder
from db import DB
from config import BOT_TOKEN, OWNER_ID, CHANNEL_ID, ADMIN_CHAT_ID, GAME_SHORT_NAME, GAME_URL
from utils import build_sig
from datetime import datetime, timedelta
from app_core import bot, dp, db, awaiting_photo
from aiogram.filters import Command

# Main menu keyboard (Reply keyboard) — build with ReplyKeyboardBuilder for aiogram v3
builder = ReplyKeyboardBuilder()
builder.row(KeyboardButton(text='🎮 Играть'))
builder.row(KeyboardButton(text='📈 Мой результат'), KeyboardButton(text='🏆 Рейтинг игроков'))
builder.row(KeyboardButton(text='🎓 Я первокурсник'))
builder.row(KeyboardButton(text='🎟 Купить билет'), KeyboardButton(text='ℹ️ Инфо про ЭFИР-бот'))
menu = builder.as_markup(resize_keyboard=True)

START_TEXT = (
    "Привет, это ЭFИР-бот! Здесь ты можешь сыграть в Doodle Jump, попасть в топ-5 и забрать промокод на скидку для билета на сваговую вечеринку «Prime Party». А если ты первокурсник, загрузить фото студенческого и получить спец-промокод!\n\n"
    "Снизу ты можешь видеть кнопки:\n 🎮 играть\n 📈 мой результат\n 🏆 рейтинг игроков\n 🎓 я первокурсник\n 🎟️ купить билет\n ℹ️ инфо про ЭFИР-бот\n\n Нажми на одну из них, чтобы узнать больше!"
)

@dp.message(Command("start"))
async def cmd_start(message: types.Message):
    user = message.from_user
    db.ensure_user(user.id, user.username, user.full_name)
    await message.answer(START_TEXT, reply_markup=menu)

@dp.message(F.text == '🎮 Играть')
async def play_btn(m: types.Message):
    # Send game message directly to user
    try:
        # Try to send game message first
        sent = await bot.send_game(chat_id=m.chat.id, game_short_name=GAME_SHORT_NAME)
        await m.answer('Игра готова! Нажми Play чтобы начать.')
        return
    except Exception as e:
        print(f"Failed to send game: {e}")
        # Fallback: send URL with signed params
        pass
    
    # Fallback: send URL with signed params
    uid = m.from_user.id
    chat_id = m.chat.id
    message_id = m.message_id
    sig = build_sig(uid, chat_id, message_id)
    url = f"{GAME_URL}?uid={uid}&chat_id={chat_id}&message_id={message_id}&sig={sig}"
    kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text='Играть', url=url)]])
    await m.answer('Нажми кнопку, чтобы открыть игру', reply_markup=kb)

@dp.message(F.text == '📈 Мой результат')
async def my_result(m: types.Message):
    uid = m.from_user.id
    best = db.get_user_best(uid)
    await m.answer(f"Твой лучший результат: {best}")

@dp.message(F.text == '🏆 Рейтинг игроков')
async def rating(m: types.Message):
    # show top-5 overall (by best_score) and top-5 weekly
    top_all = db.top_all(5) if hasattr(db, 'top_all') else []
    # we will compute weekly for last 7 days
    since = datetime.utcnow() - timedelta(days=7)
    weekly = db.weekly_top(since.isoformat())
    text = '<b>🏆 Топ-5 (неделя)</b>\n'
    for i, (user_id, best) in enumerate(weekly[:5], start=1):
        # We don't have username here, just id — try to use users table
        with db._conn() as c:
            cur = c.execute('SELECT username, full_name FROM users WHERE user_id=?', (user_id,))
            r = cur.fetchone()
            name = (r[0] or r[1]) if r else str(user_id)
        text += f"{i}. {name} — {best}\n"
    await m.answer(text, parse_mode='HTML')

@dp.message(F.text == '🎓 Я первокурсник')
async def student_start(m: types.Message):
    user_id = m.from_user.id
    
    # Проверяем, не получал ли уже промокод
    if db.user_got_promo_student(user_id):
        await m.answer('Ты уже получал промокод за студенческий! Один промокод на человека.')
        return
    
    await m.answer('Отправь фото своего студенческого 📸\nВажно: фото должно быть читаемым, чтобы было видно твоё имя и что это студенческий.')
    # set FSM-like: we store awaiting flag in simple in-memory map on main (or ask user to send photo next)
    # For simplicity, we'll mark user as expecting a photo via DB meta (or in-memory). We'll use in-memory here.
    awaiting_photo.add(m.from_user.id)

@dp.message(F.photo)
async def incoming_photo(m: types.Message):
    user_id = m.from_user.id
    if user_id not in awaiting_photo:
        return
    awaiting_photo.remove(user_id)
    # pick largest photo
    file_id = m.photo[-1].file_id
    pid = db.add_photo(user_id, file_id)
    # forward to admin chat with buttons
    kb = InlineKeyboardMarkup(inline_keyboard=[
        [InlineKeyboardButton(text='Выдать промокод', callback_data=f'approve_photo:{pid}'),
         InlineKeyboardButton(text='Отказать', callback_data=f'deny_photo:{pid}')]
    ])

    # fetch user's display name and username
    name = m.from_user.full_name
    username = m.from_user.username
    
    # Format user info: prefer @username, fallback to name and ID
    if username:
        user_info = f"@{username}"
    else:
        user_info = f"{name} (id={user_id})"
    
    caption = f'Новый студенческий #{pid} от {user_info}'
    await bot.send_photo(chat_id=ADMIN_CHAT_ID, photo=file_id, caption=caption, reply_markup=kb)
    await m.answer('Спасибо! Твой студенческий на проверке. Если всё ок — в течение часа вышлем тебе промокод.')

@dp.callback_query(lambda c: c.data and c.data.startswith('approve_photo:'))
async def approve_photo(cb: types.CallbackQuery):
    if cb.from_user.id == None:
        return
    # check if admin
    if cb.message.chat.id != ADMIN_CHAT_ID and cb.from_user.id != OWNER_ID:
        return await cb.answer('Только админы могут принимать решение.', show_alert=True)
    pid = int(cb.data.split(':',1)[1])
    row = db.get_photo(pid)
    if not row:
        return await cb.answer('Фото не найдено', show_alert=True)
    user_id = row[1]
    # Проверяем, не получал ли уже промокод за студенческий
    if db.user_got_promo_student(user_id):
        return await cb.answer('Этот пользователь уже получал промокод за студенческий', show_alert=True)
    
    # Выдаем промокод из базы данных
    code = db.claim_free('student', user_id)
    if not code:
        return await cb.answer('Нет свободных промокодов для студентов', show_alert=True)
    
    db.set_user_got_promo_student(user_id)
    db.set_photo_status(pid, 'approved')

    await bot.send_message(chat_id=user_id, text=f'🎟 Ты подтвердил, что первокурсник! Лови свой промокод: {code}. Помни, что срок его действия ограничен — успей им воспользоваться.')
    
    # Уведомляем админов о выданном промокоде
    await bot.send_message(chat_id=ADMIN_CHAT_ID, text=f'✅ Промокод выдан!\n\n👤 User {user_id}\n🎟 Промокод: {code}\n📸 Фото #{pid}')
    
    await cb.answer('Выдано')
    await cb.message.edit_reply_markup(None)

@dp.callback_query(lambda c: c.data and c.data.startswith('deny_photo:'))
async def deny_photo(cb: types.CallbackQuery):
    if cb.message.chat.id != ADMIN_CHAT_ID and cb.from_user.id != OWNER_ID:
        return await cb.answer('Только админы могут принимать решение.', show_alert=True)
    pid = int(cb.data.split(':',1)[1])
    row = db.get_photo(pid)
    if not row:
        return await cb.answer('Фото не найдено', show_alert=True)
    user_id = row[1]
    db.set_photo_status(pid, 'denied')
    await bot.send_message(chat_id=user_id, text='😕 К сожалению, твой студенческий не прошёл проверку. Попробуй загрузить другое фото.')
    await cb.answer('Отказано')
    await cb.message.edit_reply_markup(None)

@dp.message(F.text == '🎟 Купить билет')
async def buy_ticket(m: types.Message):
    # put actual Q-tickets link here
    link = 'https://spb.qtickets.events/184464-vecher-pervokursnika-prime-party'
    await m.answer(f'Купить билет можно здесь: {link}')

@dp.message(F.text == 'ℹ️ Инфо про ЭFИР-бот')
async def info(m: types.Message):
    await m.answer(
        'Я — СВАГА-бот. Здесь ты можешь играть в Doodle Jump, попасть в топ-5 и получить промокод. ' \
        'Если ты первокурсник — можешь загрузить студенческий и забрать свой спец-промокод.\n' \
        'Важно, что промокод за фото студенческого или за участие в игре пользователь может получить только 1 раз.\n\n' \
        '📅 Дата: 04 октября\n📍 Aurora, Пироговская наб., 5/2\n⏱ Начало: 23:50'
    )

# Handler for receiving score reports from game (if game posts to /api/score on web service, web service should call bot method or use bot.set_game_score)
# For our case, client posts to web/main.py which calls bot.set_game_score; additionally, we'll provide an endpoint in web to notify bot about new score if desired.

# Game callback handler
@dp.callback_query(lambda c: c.game_short_name == GAME_SHORT_NAME)
async def game_callback(cb: types.CallbackQuery):
    # When user clicks play button on game message
    uid = cb.from_user.id
    chat_id = cb.message.chat.id if cb.message else cb.from_user.id
    message_id = cb.message.message_id if cb.message else 0
    sig = build_sig(uid, chat_id, message_id)
    url = f"{GAME_URL}?uid={uid}&chat_id={chat_id}&message_id={message_id}&sig={sig}"
    await cb.answer(url=url)