import os, hmac, hashlib
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from aiogram import Bot

from dotenv import load_dotenv, find_dotenv 
load_dotenv(find_dotenv())

# Import database
from db import DB

BOT_TOKEN = os.getenv("BOT_TOKEN")
SECRET = os.getenv("GAME_SECRET", "supersecret")

if not BOT_TOKEN:
    raise RuntimeError("BOT_TOKEN is required")

bot = Bot(BOT_TOKEN)
db = DB("./data/efir.db")  # Path to database file relative to project root
app = FastAPI(title="TG Game Web")

# Add CORS middleware for Telegram WebView
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://web.telegram.org", "https://t.me", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve static game files
app.mount("/game", StaticFiles(directory="./game", html=True), name="game")

# Middleware to bypass ngrok warning for Telegram
@app.middleware("http")
async def bypass_ngrok_warning(request: Request, call_next):
    # Add headers to bypass ngrok browser warning
    response = await call_next(request)
    response.headers["ngrok-skip-browser-warning"] = "true"
    response.headers["Access-Control-Allow-Origin"] = "*"
    return response




def _sign(uid: int, chat_id: int, message_id: int) -> str:
    params = f"uid={uid}&chat_id={chat_id}&message_id={message_id}"
    return hmac.new(SECRET.encode(), params.encode(), hashlib.sha256).hexdigest()




def _verify(uid: int, chat_id: int, message_id: int, sig: str) -> bool:
    calc = _sign(uid, chat_id, message_id)
    return hmac.compare_digest(calc, sig)




@app.get("/api/health")
async def health():
    return {"ok": True}




@app.post("/api/score")
async def submit_score(req: Request):
    data = await req.json()
    try:
        uid = int(data["uid"])  # Telegram user id
        chat_id = int(data["chat_id"])  # channel/group/chat where game message lives
        message_id = int(data["message_id"])  # game message id
        score = int(data["score"])  # new score
        sig = str(data["sig"])  # signature from bot
    except Exception:
        raise HTTPException(400, "Bad payload")


    if not _verify(uid, chat_id, message_id, sig):
        raise HTTPException(403, "Bad signature")


    if score < 0 or score > 2_000_000_000:
        raise HTTPException(400, "Unrealistic score")


    try:
        # Always save to our local database first
        db.record_score(uid, score)  # Record this score attempt
        new_best = db.update_best(uid, score)  # Update best score if needed
        
        print(f"Score {score} saved for user {uid}, new best: {new_best}")
        
        # Try to set the score in Telegram (may fail if game not sent properly)
        try:
            await bot.set_game_score(user_id=uid, score=score,
                chat_id=chat_id, message_id=message_id,
                force=False, disable_edit_message=False)
            print(f"Score also updated in Telegram for user {uid}")
        except Exception as telegram_error:
            print(f"Failed to update Telegram score (but local DB updated): {telegram_error}")
        
    except Exception as e:
        print(f"Error processing score: {e}")
        return JSONResponse({"ok": False, "error": str(e)})

    return {"ok": True, "best_score": new_best}