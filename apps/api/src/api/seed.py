"""Idempotenter Demo-Katalog für einen Vitaltrainer bzw. Coach.

Einstieg: ``python -m api.seed`` aus ``apps/api`` (siehe ``make seed``).
Ein zweiter Lauf aktualisiert dieselben Zeilen und legt keine Duplikate an.
"""

import asyncio

from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db import dispose_engine, get_session_maker
from db.models.booking import EventType
from db.models.trainer import Trainer

DEMO_HOST_NAME = "Mara Keller"
DEMO_HOST_EMAIL = "mara.keller@demo.kalenda.local"

# Montag = 0. Vormittag und Nachmittag, nur Werktage.
def weekday_windows() -> list[dict]:
    windows: list[dict] = []
    for day in range(5):
        windows.append({"day": day, "start": "08:00", "end": "12:00"})
        windows.append({"day": day, "start": "14:00", "end": "18:00"})
    return windows


DEMO_EVENTS: list[dict] = [
    {
        "slug": "erstgespraech",
        "title": "Erstgespräch",
        "description": (
            "Unverbindliches Kennenlernen: Ziele, Alltag und was ein Coaching bei dir ändern soll."
        ),
        "duration_minutes": 30,
        "buffer_minutes": 0,
        "price_cents": None,
        "collect_guest_phone": False,
        "min_lead_hours": 12,
        "max_bookings_per_day": 4,
        "video_link": "",
        "intake_fields": [
            {
                "key": "ziel",
                "label": "Was ist dein Hauptziel?",
                "type": "textarea",
                "required": True,
                "options": [],
            }
        ],
    },
    {
        "slug": "koerperanalyse",
        "title": "Körperanalyse und Trainingsplan",
        "description": (
            "Messung, Alltagsbelastung und ein Plan für die nächsten vier Wochen. "
            "Für Einsteiger und Wiedereinstieg."
        ),
        "duration_minutes": 45,
        "buffer_minutes": 15,
        "price_cents": 4900,
        "collect_guest_phone": False,
        "min_lead_hours": 24,
        "max_bookings_per_day": 3,
        "video_link": "",
        "intake_fields": [
            {
                "key": "erfahrung",
                "label": "Wie trainierst du gerade?",
                "type": "select",
                "required": True,
                "options": ["Gar nicht", "Unregelmäßig", "Zwei- bis dreimal pro Woche"],
            }
        ],
    },
    {
        "slug": "personal-training",
        "title": "Personal Training 60 Minuten",
        "description": (
            "1:1-Stunde vor Ort. Kraft, Beweglichkeit und eine Sache, die du diese Woche mitnimmst."
        ),
        "duration_minutes": 60,
        "buffer_minutes": 15,
        "price_cents": 8500,
        "collect_guest_phone": True,
        "min_lead_hours": 12,
        "max_bookings_per_day": 6,
        "video_link": "",
        "intake_fields": [
            {
                "key": "fokus",
                "label": "Worauf soll die Stunde liegen?",
                "type": "text",
                "required": False,
                "options": [],
            }
        ],
    },
]


async def upsert_host(session: AsyncSession) -> Trainer:
    result = await session.execute(select(Trainer).where(Trainer.email == DEMO_HOST_EMAIL))
    trainer = result.scalars().first()
    if trainer is None:
        trainer = Trainer(name=DEMO_HOST_NAME, email=DEMO_HOST_EMAIL, active=True)
        session.add(trainer)
        await session.flush()
    else:
        trainer.name = DEMO_HOST_NAME
        trainer.active = True
    return trainer


async def upsert_event_types(session: AsyncSession, trainer: Trainer) -> list[EventType]:
    windows = weekday_windows()
    trainer_ids = [str(trainer.id)]
    stored: list[EventType] = []
    for spec in DEMO_EVENTS:
        result = await session.execute(select(EventType).where(EventType.slug == spec["slug"]))
        row = result.scalar_one_or_none()
        if row is None:
            row = EventType(slug=spec["slug"], title=spec["title"])
            session.add(row)
        row.title = spec["title"]
        row.description = spec["description"]
        row.duration_minutes = spec["duration_minutes"]
        row.buffer_minutes = spec["buffer_minutes"]
        row.price_cents = spec["price_cents"]
        row.collect_guest_phone = spec["collect_guest_phone"]
        row.min_lead_hours = spec["min_lead_hours"]
        row.max_bookings_per_day = spec["max_bookings_per_day"]
        row.video_link = spec["video_link"]
        row.intake_fields = spec["intake_fields"]
        row.weekly_windows = windows
        row.assigned_trainer_ids = trainer_ids
        row.active = True
        stored.append(row)
    await session.flush()
    return stored


async def seed_catalog(session: AsyncSession) -> Trainer:
    trainer = await upsert_host(session)
    await upsert_event_types(session, trainer)
    return trainer


async def run_seed() -> None:
    try:
        async with get_session_maker()() as session:
            trainer = await seed_catalog(session)
            await session.commit()
            slugs = ", ".join(spec["slug"] for spec in DEMO_EVENTS)
            print(f"Demo-Host {trainer.name} <{trainer.email}>")
            print(f"Event-Types: {slugs}")
    finally:
        await dispose_engine()


def main() -> None:
    asyncio.run(run_seed())


if __name__ == "__main__":
    main()
