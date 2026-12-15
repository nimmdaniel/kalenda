"""Idempotenter Demo-Katalog für einen Vitaltrainer bzw. Coach.

Einstieg: ``python -m api.seed`` aus ``apps/api`` (siehe ``make seed``).
Ein zweiter Lauf aktualisiert dieselben Zeilen und legt keine Duplikate an.
"""

import argparse
import asyncio
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import delete, or_, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db import dispose_engine, get_session_maker
from db.models.booking import Booking, EventType, Pageview, WaitlistEntry
from db.models.trainer import Trainer
from env.demo import env as demo_env

VIENNA = ZoneInfo("Europe/Vienna")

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


DANIEL_HOST_NAME = "Daniel Nimmrichter"


async def daniel_owned_slugs(session: AsyncSession) -> set[str]:
    """Slugs `make setup-daniel` owns. The demo seed must not rewrite or delete them."""
    trainers = (await session.execute(select(Trainer).where(Trainer.name == DANIEL_HOST_NAME))).scalars().all()
    ids = {str(row.id) for row in trainers}
    if not ids:
        return set()
    rows = (await session.execute(select(EventType))).scalars().all()
    owned: set[str] = set()
    for row in rows:
        if ids.intersection(row.assigned_trainer_ids or []):
            owned.add(row.slug)
    return owned


async def upsert_event_types(session: AsyncSession, trainer: Trainer) -> list[EventType]:
    windows = weekday_windows()
    trainer_ids = [str(trainer.id)]
    owned = await daniel_owned_slugs(session)
    stored: list[EventType] = []
    for spec in DEMO_EVENTS:
        if spec["slug"] in owned:
            print(f"Demo-Seed überspringt {spec['slug']} (gehört zum Host {DANIEL_HOST_NAME}).")
            continue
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


DEMO_BOOKINGS: list[dict] = [
    {
        "token": "demo-past-confirmed",
        "slug": "erstgespraech",
        "day_offset": -10,
        "hour": 9,
        "status": "confirmed",
        "guest_name": "Anna Berger",
        "guest_email": "anna.berger@example.com",
        "guest_phone": None,
        "notes": "Will nach der Babypause wieder einsteigen.",
        "answers": {"ziel": "Zwei Mal die Woche Kraft, ohne den Rücken zu überlasten."},
    },
    {
        "token": "demo-past-cancelled",
        "slug": "personal-training",
        "day_offset": -4,
        "hour": 15,
        "status": "cancelled",
        "guest_name": "Jonas Leitner",
        "guest_email": "jonas.leitner@example.com",
        "guest_phone": "+43 660 0000001",
        "notes": "Hat abgesagt, weil die Schicht sich verschoben hat.",
        "answers": {"fokus": "Knie nach dem Lauftraining."},
        "cancel_reason": "Schicht verschoben, meldet sich neu.",
    },
    {
        "token": "demo-future-a",
        "slug": "koerperanalyse",
        "day_offset": 3,
        "hour": 10,
        "status": "confirmed",
        "guest_name": "Sara Novak",
        "guest_email": "sara.novak@example.com",
        "guest_phone": None,
        "notes": "Kommt das erste Mal. Sitzt viel im Büro.",
        "answers": {"erfahrung": "Unregelmäßig"},
    },
    {
        "token": "demo-future-b",
        "slug": "personal-training",
        "day_offset": 8,
        "hour": 16,
        "status": "confirmed",
        "guest_name": "Emil Krainer",
        "guest_email": "emil.krainer@example.com",
        "guest_phone": "+43 664 0000002",
        "notes": "Zweite Stunde, Fokus Kreuzheben.",
        "answers": {"fokus": "Kreuzheben, Rücken gerade halten."},
    },
]


def slot_start(day_offset: int, hour: int) -> datetime:
    """Werktag in Europe/Vienna, dann UTC. Wochenende rutscht auf einen Werktag, Richtung bleibt."""
    target = datetime.now(VIENNA) + timedelta(days=day_offset)
    weekday = target.weekday()
    if weekday == 5:
        target += timedelta(days=-1 if day_offset < 0 else 2)
    elif weekday == 6:
        target += timedelta(days=-2 if day_offset < 0 else 1)
    local = datetime(target.year, target.month, target.day, hour, 0, tzinfo=VIENNA)
    return local.astimezone(timezone.utc)


async def seed_bookings(session: AsyncSession, trainer: Trainer) -> list[Booking]:
    owned = await daniel_owned_slugs(session)
    by_slug: dict[str, EventType] = {}
    for spec in DEMO_EVENTS:
        if spec["slug"] in owned:
            continue
        result = await session.execute(select(EventType).where(EventType.slug == spec["slug"]))
        row = result.scalar_one_or_none()
        if row is None:
            raise RuntimeError(f"Demo-Event-Type {spec['slug']} fehlt")
        by_slug[spec["slug"]] = row

    stored: list[Booking] = []
    now = datetime.now(timezone.utc)
    for spec in DEMO_BOOKINGS:
        event_type = by_slug.get(spec["slug"])
        if event_type is None:
            continue
        start = slot_start(spec["day_offset"], spec["hour"])
        end = start + timedelta(minutes=event_type.duration_minutes)
        result = await session.execute(select(Booking).where(Booking.cancel_token == spec["token"]))
        booking = result.scalar_one_or_none()
        if booking is None:
            booking = Booking(
                event_type_id=event_type.id,
                start=start,
                end=end,
                guest_name=spec["guest_name"],
                guest_email=spec["guest_email"],
                cancel_token=spec["token"],
            )
            session.add(booking)
        booking.event_type_id = event_type.id
        booking.start = start
        booking.end = end
        booking.guest_name = spec["guest_name"]
        booking.guest_email = spec["guest_email"]
        booking.guest_phone = spec["guest_phone"]
        booking.guest_timezone = "Europe/Vienna"
        booking.notes = spec["notes"]
        booking.answers = spec["answers"]
        booking.trainer_id = trainer.id
        booking.status = spec["status"]
        booking.payment_status = "none"
        if spec["status"] == "cancelled":
            cancelled_at = start + timedelta(hours=1)
            if cancelled_at >= now:
                cancelled_at = now - timedelta(minutes=1)
            booking.cancel_reason = spec["cancel_reason"]
            booking.cancelled_at = cancelled_at
        else:
            booking.cancel_reason = None
            booking.cancelled_at = None
        stored.append(booking)
    await session.flush()
    return stored


async def reset_demo(session: AsyncSession) -> bool:
    """Demo-Zeilen entfernen. Ohne DEMO_MODE: nichts anfassen, False zurückgeben."""
    if not demo_env.demo_mode:
        print("DEMO_MODE ist aus. Nichts gelöscht.")
        return False

    owned = await daniel_owned_slugs(session)
    slugs = [spec["slug"] for spec in DEMO_EVENTS if spec["slug"] not in owned]
    tokens = [spec["token"] for spec in DEMO_BOOKINGS]
    event_rows = (await session.execute(select(EventType).where(EventType.slug.in_(slugs)))).scalars().all()
    event_ids = [row.id for row in event_rows]

    booking_clauses = [Booking.cancel_token.in_(tokens)]
    if event_ids:
        booking_clauses.append(Booking.event_type_id.in_(event_ids))
    await session.execute(delete(Booking).where(or_(*booking_clauses)))

    if event_ids:
        await session.execute(delete(WaitlistEntry).where(WaitlistEntry.event_type_id.in_(event_ids)))
        await session.execute(delete(Pageview).where(Pageview.event_type_id.in_(event_ids)))
        await session.execute(delete(EventType).where(EventType.id.in_(event_ids)))

    trainer_rows = (await session.execute(select(Trainer).where(Trainer.email == DEMO_HOST_EMAIL))).scalars().all()
    trainer_ids = [row.id for row in trainer_rows]
    if trainer_ids:
        await session.execute(
            update(Booking).where(Booking.trainer_id.in_(trainer_ids)).values(trainer_id=None)
        )
        await session.execute(delete(Trainer).where(Trainer.id.in_(trainer_ids)))

    await session.flush()
    print("Demo-Daten gelöscht.")
    return True


async def seed_catalog(session: AsyncSession) -> Trainer:
    trainer = await upsert_host(session)
    await upsert_event_types(session, trainer)
    return trainer


async def run_seed(reset: bool = False) -> None:
    if demo_env.kalenda_production:
        print("KALENDA_PRODUCTION ist an. Demo-Seed läuft in Produktion nicht.")
        return
    try:
        async with get_session_maker()() as session:
            if reset:
                wiped = await reset_demo(session)
                if not wiped:
                    return
            trainer = await seed_catalog(session)
            bookings = await seed_bookings(session, trainer)
            await session.commit()
            slugs = ", ".join(spec["slug"] for spec in DEMO_EVENTS)
            tokens = ", ".join(booking.cancel_token for booking in bookings)
            print(f"Demo-Host {trainer.name} <{trainer.email}>")
            print(f"Event-Types: {slugs}")
            print(f"Buchungen: {tokens}")
    finally:
        await dispose_engine()


def main() -> None:
    parser = argparse.ArgumentParser(description="Demo-Daten für den Vitaltrainer-Host anlegen.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Nur mit DEMO_MODE: Demo-Zeilen löschen und neu schreiben. Sonst No-Op.",
    )
    args = parser.parse_args()
    asyncio.run(run_seed(reset=args.reset))


if __name__ == "__main__":
    main()
