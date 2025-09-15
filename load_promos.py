#!/usr/bin/env python3
"""
Скрипт для загрузки промокодов в базу данных
"""

from db import DB
from config import DB_PATH

def load_promocodes():
    """Загружает промокоды из promo.txt в базу данных"""
    
    # Читаем промокоды из файла
    with open('promo.txt', 'r') as f:
        codes = [line.strip() for line in f.readlines() if line.strip()]
    
    print(f"Найдено {len(codes)} промокодов")
    
    # Подключаемся к базе данных
    db = DB(DB_PATH)
    
    # Очищаем старые промокоды
    print("Очищаем старые промокоды...")
    with db._conn() as c:
        c.execute('DELETE FROM promos')
    
    # Распределяем промокоды:
    # Первые 60 - для первокурсников (за фото студбилета)
    # Остальные 40 - для топ-5 недели (кроме 1-го места)
    
    promocodes_to_add = []
    
    # Промокоды для первокурсников
    for i, code in enumerate(codes[:60]):
        promocodes_to_add.append((code, 'student', f'Промокод для первокурсника #{i+1}'))
    
    # Промокоды для топ-5 недели
    for i, code in enumerate(codes[60:]):
        promocodes_to_add.append((code, 'discount', f'Промокод для топ-5 недели #{i+1}'))
    
    print(f"Подготовлено к загрузке:")
    print(f"- {len([p for p in promocodes_to_add if p[1] == 'student'])} промокодов для первокурсников")
    print(f"- {len([p for p in promocodes_to_add if p[1] == 'discount'])} промокодов для топ-5")
    
    # Загружаем в базу данных
    db.seed_promos(promocodes_to_add)
    
    print("✅ Промокоды успешно загружены в базу данных!")
    
    # Проверяем результат
    with db._conn() as c:
        cur = c.execute('SELECT type, COUNT(*) FROM promos WHERE assigned_to IS NULL GROUP BY type')
        results = cur.fetchall()
        print("\nСтатистика свободных промокодов:")
        for ptype, count in results:
            type_name = "первокурсники" if ptype == "student" else "топ-5 недели"
            print(f"- {type_name}: {count} промокодов")

if __name__ == '__main__':
    load_promocodes()
