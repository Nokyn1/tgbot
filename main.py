import asyncio
from aiogram import Bot, Dispatcher
from config import BOT_TOKEN
from scheduler import start_scheduler

# core objects moved to app_core to avoid circular imports
from app_core import bot, dp, db, awaiting_photo

# import handlers after core objects are ready
import handlers

async def main():
    # start scheduler
    start_scheduler(bot, db)
    # start polling with retry logic
    print('Bot starting...')
    
    max_retries = 3
    for attempt in range(max_retries):
        try:
            await dp.start_polling(bot)
            break
        except Exception as e:
            print(f"Attempt {attempt + 1} failed: {e}")
            if attempt < max_retries - 1:
                print("Retrying in 5 seconds...")
                await asyncio.sleep(5)
            else:
                print("All attempts failed. Please check your internet connection and Telegram access.")
                raise

if __name__ == '__main__':
    asyncio.run(main())