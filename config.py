import os
from dotenv import load_dotenv
from pathlib import Path

# Явно указываем путь к .env файлу
env_path = Path(__file__).parent / '.env'

# Принудительно перезаписываем переменные из .env
load_dotenv(env_path, override=True)

BOT_TOKEN = os.getenv('BOT_TOKEN')
OWNER_ID = int(os.getenv('OWNER_ID', '0'))
CHANNEL_ID = int(os.getenv('CHANNEL_ID', '0'))
ADMIN_CHAT_ID = int(os.getenv('ADMIN_CHAT_ID', '0'))
GAME_SHORT_NAME = os.getenv('GAME_SHORT_NAME')
GAME_URL = os.getenv('GAME_URL')
GAME_SECRET = os.getenv('GAME_SECRET', 'secret')
DB_PATH = os.getenv('DB_PATH', './data/efir.db')
WEEKLY_RESET_CRON = os.getenv('WEEKLY_RESET_CRON', '0 0 * * 1')