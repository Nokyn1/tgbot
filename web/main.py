# web/main.py
import os, hmac, hashlib
from fastapi import FastAPI, Request, HTTPException
from fastapi.staticfiles import StaticFiles
from aiogram import Bot

BOT_TOKEN = os.getenv("BOT_TOKEN")
SECRET = os.getenv("GAME_SECRET", "supersecret")

bot = Bot(BOT_TOKEN)
app = FastAPI()

# Раздаём папку с игрой
app.mount("/game", StaticFiles(directory="game", html=True), name="game")

def verify(uid, chat_id, message_id, sig):
    params = f"uid={uid}&chat_id={chat_id}&message_id={message_id}"
    calc = hmac.new(SECRET.encode(), params.encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(calc, sig)

@app.post("/api/score")
async def submit_score(req: Request):
    data = await req.json()
    uid = int(data["uid"])
    chat_id = int(data["chat_id"])
    message_id = int(data["message_id"])
    sig = data["sig"]
    score = int(data["score"])

    if not verify(uid, chat_id, message_id, sig):
        raise HTTPException(403, "Bad signature")

    # Устанавливаем очки в Telegram
    await bot.set_game_score(user_id=uid, score=score, chat_id=chat_id, message_id=message_id, force=True)
    return {"ok": True}
