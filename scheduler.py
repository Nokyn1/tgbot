from apscheduler.schedulers.asyncio import AsyncIOScheduler
from datetime import datetime, timedelta
from db import DB
from config import WEEKLY_RESET_CRON, ADMIN_CHAT_ID

import pytz

scheduler = AsyncIOScheduler(timezone='UTC')


def start_scheduler(bot, db):
    """Start APScheduler and schedule weekly job.
    Pass bot and db to avoid circular imports.
    """

    async def weekly_job():
        # compute top-5 for past week
        since = datetime.utcnow() - timedelta(days=7)
        tops = db.weekly_top(since.isoformat())
        # tops: list of (user_id, best)
        # Assign promos: top1 -> free, top2-5 -> discount
        assigned = []
        if not tops:
            return
        # top1 - уведомляем о победе, промокод выдается вручную
        top1 = tops[0]
        user1 = top1[0]
        score1 = top1[1]
        await bot.send_message(user1, f'🏆 Поздравляем! Ты победитель недели с результатом {score1} очков! Твой приз будет выдан персонально администратором.')
        # Уведомляем админа о победителе
        await bot.send_message(ADMIN_CHAT_ID, f'🏆 ПОБЕДИТЕЛЬ НЕДЕЛИ: User {user1} с результатом {score1} очков. Выдай ему приз вручную!')

        # top2-5
        for t in tops[1:5]:
            uid = t[0]
            if not db.user_got_promo_game(uid):
                code = db.claim_free('discount', uid)
                if code:
                    db.set_user_got_promo_game(uid)
                    assigned.append((uid, code))
                    await bot.send_message(uid, f'🎉 Ты вошёл в топ-5! Лови свой промокод на скидку: {code}, помни, что срок его действия не вечен!')
            else:
                await bot.send_message(uid, 'Ты снова в топе! Но помни: промокод выдаётся только один раз')


        # Optionally notify admin chat with summary
        if assigned:
            text = 'Weekly ranking promo assignments:\n' + '\n'.join([f'{a[0]} -> {a[1]}' for a in assigned])
            await bot.send_message(ADMIN_CHAT_ID, text)

        # Обнуляем очки всем пользователям после рассылки промокодов
        db.reset_all_scores()

    # schedule weekly_job every Monday 00:00 UTC (WEEKLY_RESET_CRON currently unused)
    scheduler.add_job(weekly_job, 'cron', day_of_week='mon', hour=0, minute=0, timezone='UTC')
    scheduler.start()