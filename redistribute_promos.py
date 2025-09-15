#!/usr/bin/env python3
"""
Скрипт для перераспределения промокодов:
Перемещаем 25 промокодов из типа 'discount' в тип 'student'
"""

from db import DB
from config import DB_PATH

def redistribute_promos():
    """Перемещает 25 промокодов из discount в student"""
    
    db = DB(DB_PATH)
    
    with db._conn() as c:
        # Проверяем текущее состояние
        current_stats = c.execute('SELECT type, COUNT(*) FROM promos WHERE assigned_to IS NULL GROUP BY type').fetchall()
        print("📊 Текущее распределение свободных промокодов:")
        for ptype, count in current_stats:
            type_name = "первокурсники" if ptype == "student" else "топ-5 недели"
            print(f"  • {type_name}: {count}")
        
        # Получаем 25 свободных промокодов типа discount
        discount_promos = c.execute(
            'SELECT code FROM promos WHERE type = "discount" AND assigned_to IS NULL LIMIT 25'
        ).fetchall()
        
        if len(discount_promos) < 25:
            print(f"❌ Недостаточно свободных промокодов типа 'discount'. Доступно: {len(discount_promos)}")
            return
        
        print(f"\n🔄 Перемещаем {len(discount_promos)} промокодов из 'discount' в 'student'...")
        
        # Обновляем тип промокодов
        for (code,) in discount_promos:
            c.execute('UPDATE promos SET type = "student", note = "Промокод для первокурсника (перераспределен)" WHERE code = ?', (code,))
        
        print("✅ Промокоды успешно перераспределены!")
        
        # Проверяем новое состояние
        new_stats = c.execute('SELECT type, COUNT(*) FROM promos WHERE assigned_to IS NULL GROUP BY type').fetchall()
        print("\n📊 Новое распределение свободных промокодов:")
        for ptype, count in new_stats:
            type_name = "первокурсники" if ptype == "student" else "топ-5 недели"
            print(f"  • {type_name}: {count}")

if __name__ == '__main__':
    redistribute_promos()