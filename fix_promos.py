#!/usr/bin/env python3
"""
Скрипт для правильного перераспределения промокодов
Сохраняем все выданные промокоды, но исправляем распределение свободных
"""

from db import DB
from config import DB_PATH

def fix_promo_distribution():
    """Исправляет распределение промокодов"""
    
    db = DB(DB_PATH)
    
    with db._conn() as c:
        print("📊 ТЕКУЩЕЕ СОСТОЯНИЕ:")
        print("=" * 50)
        
        # Текущая статистика
        total = c.execute('SELECT COUNT(*) FROM promos').fetchone()[0]
        assigned = c.execute('SELECT COUNT(*) FROM promos WHERE assigned_to IS NOT NULL').fetchone()[0]
        free = c.execute('SELECT COUNT(*) FROM promos WHERE assigned_to IS NULL').fetchone()[0]
        
        print(f"Всего промокодов: {total}")
        print(f"Выдано: {assigned}")
        print(f"Свободных: {free}")
        
        # По типам (свободные)
        free_by_type = c.execute('SELECT type, COUNT(*) FROM promos WHERE assigned_to IS NULL GROUP BY type').fetchall()
        print("\nСвободные промокоды по типам:")
        for ptype, count in free_by_type:
            print(f"  {ptype}: {count}")
        
        print("\n🔧 ИСПРАВЛЕНИЕ РАСПРЕДЕЛЕНИЯ:")
        print("=" * 50)
        
        # 1. Убираем лишние промокоды (121 -> 101)
        print("1. Удаляем 20 лишних свободных промокодов...")
        # Удаляем лишние discount промокоды
        excess_discount = c.execute('SELECT code FROM promos WHERE type = "discount" AND assigned_to IS NULL LIMIT 20').fetchall()
        for (code,) in excess_discount:
            c.execute('DELETE FROM promos WHERE code = ?', (code,))
        print(f"   Удалено {len(excess_discount)} промокодов типа discount")
        
        # 2. Переводим все free в student
        print("2. Переводим промокоды типа 'free' в 'student'...")
        free_promos = c.execute('SELECT code FROM promos WHERE type = "free" AND assigned_to IS NULL').fetchall()
        for (code,) in free_promos:
            c.execute('UPDATE promos SET type = "student", note = "Промокод для первокурсника (исправлен)" WHERE code = ?', (code,))
        print(f"   Переведено {len(free_promos)} промокодов")
        
        # 3. Перераспределяем: нужно 85 для студентов, 16 для топ-5
        current_student = c.execute('SELECT COUNT(*) FROM promos WHERE type = "student" AND assigned_to IS NULL').fetchone()[0]
        current_discount = c.execute('SELECT COUNT(*) FROM promos WHERE type = "discount" AND assigned_to IS NULL').fetchone()[0]
        
        target_student = 85 - 43  # 42 свободных (43 уже выдано)
        target_discount = 16 - 3   # 13 свободных (3 уже выдано)
        
        print(f"3. Цель: {target_student} student, {target_discount} discount")
        print(f"   Сейчас: {current_student} student, {current_discount} discount")
        
        # Если нужно перераспределить
        if current_student > target_student:
            # Переводим лишние student в discount
            excess = current_student - target_student
            excess_codes = c.execute('SELECT code FROM promos WHERE type = "student" AND assigned_to IS NULL LIMIT ?', (excess,)).fetchall()
            for (code,) in excess_codes:
                c.execute('UPDATE promos SET type = "discount", note = "Промокод для топ-5 недели (перераспределен)" WHERE code = ?', (code,))
            print(f"   Переведено {len(excess_codes)} промокодов из student в discount")
        
        print("\n✅ РЕЗУЛЬТАТ:")
        print("=" * 50)
        
        # Финальная статистика
        final_total = c.execute('SELECT COUNT(*) FROM promos').fetchone()[0]
        final_assigned = c.execute('SELECT COUNT(*) FROM promos WHERE assigned_to IS NOT NULL').fetchone()[0]
        final_free = c.execute('SELECT COUNT(*) FROM promos WHERE assigned_to IS NULL').fetchone()[0]
        
        print(f"Всего промокодов: {final_total}")
        print(f"Выдано: {final_assigned}")
        print(f"Свободных: {final_free}")
        
        # По типам (все)
        all_by_type = c.execute('SELECT type, COUNT(*) FROM promos GROUP BY type').fetchall()
        print("\nВсе промокоды по типам:")
        for ptype, count in all_by_type:
            type_name = {"student": "Студенты", "discount": "Топ-5"}.get(ptype, ptype)
            print(f"  {type_name}: {count}")
        
        # По типам (свободные)
        free_final = c.execute('SELECT type, COUNT(*) FROM promos WHERE assigned_to IS NULL GROUP BY type').fetchall()
        print("\nСвободные промокоды по типам:")
        for ptype, count in free_final:
            type_name = {"student": "Студенты", "discount": "Топ-5"}.get(ptype, ptype)
            print(f"  {type_name}: {count}")

if __name__ == '__main__':
    fix_promo_distribution()