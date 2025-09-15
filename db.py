import sqlite3
from datetime import datetime
from typing import Optional, List, Tuple

class DB:
    def reset_all_scores(self):
        with self._conn() as c:
            c.execute('UPDATE users SET best_score=0')
            c.execute('DELETE FROM scores')
    def __init__(self, path: str):
        self.path = path
        self._init()

    def _conn(self):
        return sqlite3.connect(self.path, detect_types=sqlite3.PARSE_DECLTYPES)

    def _init(self):
        with self._conn() as c:
            c.execute('''
            CREATE TABLE IF NOT EXISTS users(
                user_id INTEGER PRIMARY KEY,
                username TEXT,
                full_name TEXT,
                best_score INTEGER DEFAULT 0,
                got_promo_game INTEGER DEFAULT 0,
                got_promo_student INTEGER DEFAULT 0
            )
            ''')

            c.execute('''
            CREATE TABLE IF NOT EXISTS scores(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                score INTEGER,
                ts TIMESTAMP
            )
            ''')

            c.execute('''
            CREATE TABLE IF NOT EXISTS photos(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                file_id TEXT,
                status TEXT DEFAULT 'pending',
                ts TIMESTAMP
            )
            ''')

            c.execute('''
            CREATE TABLE IF NOT EXISTS promos(
                code TEXT PRIMARY KEY,
                type TEXT,
                note TEXT,
                assigned_to INTEGER,
                used INTEGER DEFAULT 0,
                ts TIMESTAMP
            )
            ''')

    # Users
    def ensure_user(self, user_id:int, username:Optional[str], full_name:Optional[str]):
        with self._conn() as c:
            c.execute('INSERT OR IGNORE INTO users(user_id, username, full_name) VALUES(?,?,?)',
                      (user_id, username, full_name))
            c.execute('UPDATE users SET username=?, full_name=? WHERE user_id=?', (username, full_name, user_id))

    def update_best(self, user_id:int, score:int):
        with self._conn() as c:
            cur = c.execute('SELECT best_score FROM users WHERE user_id=?', (user_id,))
            row = cur.fetchone()
            if row is None:
                c.execute('INSERT INTO users(user_id, best_score) VALUES(?,?)', (user_id, score))
                return score
            prev = row[0] or 0
            if score > prev:
                c.execute('UPDATE users SET best_score=? WHERE user_id=?', (score, user_id))
            return max(prev, score)

    def record_score(self, user_id:int, score:int):
        ts = datetime.utcnow()
        with self._conn() as c:
            c.execute('INSERT INTO scores(user_id, score, ts) VALUES(?,?,?)', (user_id, score, ts))

    def get_user_best(self, user_id:int) -> int:
        with self._conn() as c:
            cur = c.execute('SELECT best_score FROM users WHERE user_id=?', (user_id,))
            row = cur.fetchone()
            return row[0] if row else 0

    # Weekly ranking: top best score within a time window
    def weekly_top(self, since_ts) -> List[Tuple[int,int]]:
        # returns list of tuples (user_id, best_score_in_period)
        with self._conn() as c:
            cur = c.execute('''
                SELECT s.user_id, MAX(s.score) as best
                FROM scores s
                WHERE s.ts >= ?
                GROUP BY s.user_id
                ORDER BY best DESC
                LIMIT 100
            ''', (since_ts,))
            return cur.fetchall()

    def add_photo(self, user_id:int, file_id:str):
        ts = datetime.utcnow()
        with self._conn() as c:
            cur = c.execute('INSERT INTO photos(user_id, file_id, ts) VALUES(?,?,?)', (user_id, file_id, ts))
            return cur.lastrowid

    def get_photo(self, photo_id:int):
        with self._conn() as c:
            cur = c.execute('SELECT id, user_id, file_id, status FROM photos WHERE id=?', (photo_id,))
            return cur.fetchone()

    def set_photo_status(self, photo_id:int, status:str):
        with self._conn() as c:
            c.execute('UPDATE photos SET status=? WHERE id=?', (status, photo_id))

    # Promos
    def seed_promos(self, codes: list):
        with self._conn() as c:
            for code, ptype, note in codes:
                try:
                    c.execute('INSERT INTO promos(code, type, note, assigned_to) VALUES(?,?,?,NULL)', (code, ptype, note))
                except Exception:
                    pass

    def assign_promo(self, code: str, user_id:int) -> bool:
        with self._conn() as c:
            cur = c.execute('SELECT assigned_to FROM promos WHERE code=?', (code,))
            row = cur.fetchone()
            if not row:
                return False
            if row[0] is not None:
                return False
            c.execute('UPDATE promos SET assigned_to=?, ts=? WHERE code=?', (user_id, datetime.utcnow(), code))
            return True

    def claim_free(self, ptype: str, user_id:int) -> Optional[str]:
        # find unassigned promo of type
        with self._conn() as c:
            cur = c.execute('SELECT code FROM promos WHERE type=? AND assigned_to IS NULL LIMIT 1', (ptype,))
            row = cur.fetchone()
            if not row:
                return None
            code = row[0]
            c.execute('UPDATE promos SET assigned_to=?, ts=? WHERE code=?', (user_id, datetime.utcnow(), code))
            return code

    def user_got_promo_game(self, user_id:int) -> bool:
        with self._conn() as c:
            cur = c.execute('SELECT got_promo_game FROM users WHERE user_id=?', (user_id,))
            row = cur.fetchone()
            return bool(row[0]) if row else False

    def set_user_got_promo_game(self, user_id:int):
        with self._conn() as c:
            c.execute('UPDATE users SET got_promo_game=1 WHERE user_id=?', (user_id,))

    def user_got_promo_student(self, user_id:int) -> bool:
        with self._conn() as c:
            cur = c.execute('SELECT got_promo_student FROM users WHERE user_id=?', (user_id,))
            row = cur.fetchone()
            return bool(row[0]) if row else False

    def set_user_got_promo_student(self, user_id:int):
        with self._conn() as c:
            c.execute('UPDATE users SET got_promo_student=1 WHERE user_id=?', (user_id,))

    def close(self):
        pass