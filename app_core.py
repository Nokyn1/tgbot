import os
from aiogram import Bot, Dispatcher
from aiogram.client.session.aiohttp import AiohttpSession
from db import DB
from config import BOT_TOKEN

# Create session with custom settings for better connection stability
session = AiohttpSession()

# Initialize core shared objects here to avoid circular imports
bot = Bot(BOT_TOKEN, session=session)
dp = Dispatcher()

# initialize DB (use path from config module)
db = DB(__import__('config').DB_PATH)

# seed promos (best-effort)
try:
    import promos_seed
    db.seed_promos(promos_seed.codes)
except Exception:
    pass

# simple in-memory set to track awaiting photo uploads
awaiting_photo = set()
