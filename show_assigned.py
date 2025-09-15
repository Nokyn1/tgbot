#!/usr/bin/env python3
"""
Скрипт для вывода всех выданных промокодов
"""

from db import DB
from config import DB_PATH

def show_assigned_promos():
    """Показывает все выданные промокоды с информацией о получателях"""
    
    db = DB(DB_PATH)
    conn = db._conn()

    # Получаем все выданные промокоды
    assigned_promos = conn.execute('SELECT code, type, assigned_to, ts, note FROM promos WHERE assigned_to IS NOT NULL ORDER BY ts DESC').fetchall()

    print("📋 ВСЕ ВЫДАННЫЕ ПРОМОКОДЫ:")
    print("=" * 60)

    if not assigned_promos:
        print("Нет выданных промокодов")
    else:
        for code, ptype, user_id, ts, note in assigned_promos:
            type_name = {
                'student': 'Студент',
                'discount': 'Топ-5', 
                'free': 'Бесплатный'
            }.get(ptype, ptype)
            
            print(f"Промокод: {code}")
            print(f"   Тип: {type_name}")
            print(f"   User ID: {user_id}")
            print(f"   Время: {ts}")
            if note:
                print(f"   Примечание: {note}")
            print()

    print(f"Всего выдано: {len(assigned_promos)} промокодов")
    
    # Также покажем статистику по типам
    type_stats = conn.execute('SELECT type, COUNT(*) FROM promos WHERE assigned_to IS NOT NULL GROUP BY type').fetchall()
    print("\nСтатистика выданных по типам:")
    for ptype, count in type_stats:
        type_name = {
            'student': 'Студенты',
            'discount': 'Топ-5', 
            'free': 'Бесплатные'
        }.get(ptype, ptype)
        print(f"  {type_name}: {count}")
    
    conn.close()

if __name__ == '__main__':
    show_assigned_promos()