# Предзаполним примерно 16 скидочных промокодов и 4 бесплатных билета
codes = []
for i in range(1,17):
    codes.append((f'DISC-{i:03d}', 'discount', 'Скидка для рейтинга'))
for i in range(1,5):
    codes.append((f'FREE-{i:02d}', 'free', 'Бесплатный билет (топ1)'))

# Используй DB.seed_promos(codes)