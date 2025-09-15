#!/usr/bin/env python3
"""
Скрипт для проверки выданных промокодов за топ-5 с получением никнеймов
"""

from db import DB
from aiogram import Bot
from config import BOT_TOKEN, DB_PATH
import asyncio

async def check_top5_promos():
    """Проверяет выданные промокоды за топ-5 и получает информацию о пользователях"""
    
    db = DB(DB_PATH)
    bot = Bot(BOT_TOKEN)
    
    conn = db._conn()
    result = conn.execute('SELECT code, assigned_to, ts FROM promos WHERE type = "discount" AND assigned_to IS NOT NULL ORDER BY ts DESC').fetchall()
    
    print("📊 ПРОМОКОДЫ ЗА ТОП-5:")
    print("=" * 50)
    
    if not result:
        print("Пока никому не выдавались промокоды за топ-5")
        return
    
    for code, user_id, ts in result:
        try:
            user = await bot.get_chat(user_id)
            username = f"@{user.username}" if user.username else "без ника"
            first_name = user.first_name or ""
            last_name = user.last_name or ""
            full_name = f"{first_name} {last_name}".strip()
            
            print(f"🎟 {code}")
            print(f"   👤 User {user_id}")
            print(f"   📝 {username}")
            print(f"   👨‍💼 {full_name}")
            print(f"   🕒 {ts}")
            print()
        except Exception as e:
            print(f"🎟 {code}")
            print(f"   👤 User {user_id}")
            print(f"   ❌ Ошибка получения данных: {e}")
            print(f"   🕒 {ts}")
            print()
    
    conn.close()
    await bot.session.close()

if __name__ == '__main__':
    asyncio.run(check_top5_promos())