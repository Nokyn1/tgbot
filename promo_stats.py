#!/usr/bin/env python3
"""
Скрипт для мониторинга использования промокодов
"""

from db import DB
from config import DB_PATH

def show_promo_stats():
    """Показывает статистику использования промокодов"""
    
    db = DB(DB_PATH)
    
    with db._conn() as c:
        # Общая статистика
        print("📊 СТАТИСТИКА ПРОМОКОДОВ")
        print("=" * 40)
        
        # Всего промокодов
        total = c.execute('SELECT COUNT(*) FROM promos').fetchone()[0]
        print(f"Всего промокодов в базе: {total}")
        
        # Свободные промокоды по типам
        free_result = c.execute('SELECT type, COUNT(*) FROM promos WHERE assigned_to IS NULL GROUP BY type').fetchall()
        print("\n🆓 Свободные промокоды:")
        for ptype, count in free_result:
            type_name = {
                'student': 'для первокурсников',
                'discount': 'для топ-5 недели'
            }.get(ptype, ptype)
            print(f"  • {type_name}: {count}")
        
        # Выданные промокоды по типам
        used_result = c.execute('SELECT type, COUNT(*) FROM promos WHERE assigned_to IS NOT NULL GROUP BY type').fetchall()
        if used_result:
            print("\n✅ Выданные промокоды:")
            for ptype, count in used_result:
                type_name = {
                    'student': 'первокурсникам',
                    'discount': 'за топ-5'
                }.get(ptype, ptype)
                print(f"  • {type_name}: {count}")
        
        # Последние выданные промокоды
        recent = c.execute('''
            SELECT code, type, assigned_to, ts 
            FROM promos 
            WHERE assigned_to IS NOT NULL 
            ORDER BY ts DESC 
            LIMIT 5
        ''').fetchall()
        
        if recent:
            print("\n🕒 Последние выданные промокоды:")
            for code, ptype, user_id, ts in recent:
                type_name = {
                    'student': 'студент',
                    'discount': 'топ-5'
                }.get(ptype, ptype)
                print(f"  • {code} ({type_name}) → User {user_id} в {ts}")

if __name__ == '__main__':
    show_promo_stats()
