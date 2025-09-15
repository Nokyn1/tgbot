#!/usr/bin/env python3
"""
Скрипт для сравнения промокодов из файла с промокодами в базе данных
"""

from db import DB
from config import DB_PATH

def compare_promos():
    """Сравнивает промокоды из файла с промокодами в базе данных"""
    
    # Читаем промокоды из файла
    with open('promo.txt', 'r') as f:
        file_codes = set(line.strip() for line in f.readlines() if line.strip())
    
    print(f"📄 Промокодов в файле promo.txt: {len(file_codes)}")
    
    # Читаем промокоды из базы данных
    db = DB(DB_PATH)
    conn = db._conn()
    
    db_codes_result = conn.execute('SELECT code FROM promos').fetchall()
    db_codes = set(code[0] for code in db_codes_result)
    
    print(f"🗄️  Промокодов в базе данных: {len(db_codes)}")
    
    # Находим различия
    only_in_file = file_codes - db_codes
    only_in_db = db_codes - file_codes
    in_both = file_codes & db_codes
    
    print(f"🔄 Промокодов в обоих местах: {len(in_both)}")
    print(f"📄 Только в файле: {len(only_in_file)}")
    print(f"🗄️  Только в базе: {len(only_in_db)}")
    
    if only_in_file:
        print(f"\n📄 ПРОМОКОДЫ ТОЛЬКО В ФАЙЛЕ ({len(only_in_file)}):")
        for i, code in enumerate(sorted(only_in_file), 1):
            print(f"  {i:2d}. {code}")
    
    if only_in_db:
        print(f"\n🗄️  ПРОМОКОДЫ ТОЛЬКО В БАЗЕ ({len(only_in_db)}):")
        # Получаем дополнительную информацию о промокодах только в базе
        for i, code in enumerate(sorted(only_in_db), 1):
            info = conn.execute('SELECT type, assigned_to, ts, note FROM promos WHERE code = ?', (code,)).fetchone()
            if info:
                ptype, assigned_to, ts, note = info
                status = f"выдан User {assigned_to}" if assigned_to else "свободен"
                print(f"  {i:2d}. {code} ({ptype}, {status})")
                if note and len(note) < 50:
                    print(f"      {note}")
    
    # Проверяем дубликаты в файле
    file_codes_list = [line.strip() for line in open('promo.txt', 'r').readlines() if line.strip()]
    if len(file_codes_list) != len(file_codes):
        duplicates_in_file = len(file_codes_list) - len(file_codes)
        print(f"\n⚠️  В файле найдены дубликаты: {duplicates_in_file}")
    
    # Проверяем дубликаты в базе
    duplicate_check = conn.execute('SELECT code, COUNT(*) FROM promos GROUP BY code HAVING COUNT(*) > 1').fetchall()
    if duplicate_check:
        print(f"\n⚠️  В базе найдены дубликаты:")
        for code, count in duplicate_check:
            print(f"  {code}: {count} раз")
    
    conn.close()

if __name__ == '__main__':
    compare_promos()