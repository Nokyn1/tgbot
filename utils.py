import hmac, hashlib
from config import GAME_SECRET

def build_sig(uid:int, chat_id:int, message_id:int) -> str:
    params = f"uid={uid}&chat_id={chat_id}&message_id={message_id}"
    return hmac.new(GAME_SECRET.encode(), params.encode(), hashlib.sha256).hexdigest()