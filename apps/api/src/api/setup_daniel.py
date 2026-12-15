"""Idempotentes Host-Profil für Daniel. Kein Demo-Seed, keine Beispielbuchungen.

Aufruf: ``python -m api.setup_daniel`` aus ``apps/api`` (siehe ``make setup-daniel``).
Ein zweiter Lauf aktualisiert dieselben Zeilen. Wochenfenster und blockierte Tage,
die Daniel schon gespeichert hat, bleiben.
"""

import asyncio

from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db import dispose_engine, get_session_maker
from db.models.booking import EventType
from db.models.host_branding import HostBranding
from db.models.trainer import Trainer
from env.gcal import env as cal_env
from env.stripe import env as stripe_env

HOST_NAME = "Daniel Nimmrichter"
HOST_SUBTITLE = "Präventiver Vitaltrainer"
# TODO: Daniel bestätigt die Dauer von Gym-Check. 30 Minuten ist der Platzhalter.
HOST_TIMEZONE = "Europe/Vienna"

# Montag = 0. Nur beim ersten Anlegen. Danach pflegt Daniel die Fenster im Admin.
_DEFAULT_WINDOWS = [{"day": day, "start": "09:00", "end": "17:00"} for day in range(5)]

EVENT_TYPES: list[dict] = [
    {
        "slug": "erstgespraech",
        "title": "Kostenloses Erstgespräch",
        # Calendly „Digitales Erstgespräch (Advent)“: 20 Min, gratis, Zoom/Google Meet/Telefon.
        # Der Satz nennt 30 Minuten; die buchbare Dauer bleibt 20 (Epic 24).
        "description": (
            "In diesem 30-minütigen Zoom-Gespräch klären wir deine Ziele und Fragen "
            "rund um die Advent-Vitalpaket-Aktion."
        ),
        "duration_minutes": 20,
        "price_cents": None,
        "location_kind": "video",
        "location_text": "Zoom, Google Meet oder Telefon",
        "follow_up_slug": "coaching-one2one",
    },
    {
        "slug": "gym-check",
        "title": "Gym-Check",
        # Calendly „gratis Kennenlernen“: 30 Min, gratis. Titel bleibt Gym-Check.
        "description": (
            "Wir klären deine Ziele und Fragen rund um Fitness, Entspannung, Ernährung & Prävention."
        ),
        "duration_minutes": 30,
        "price_cents": None,
        "location_kind": "in_person",
        "location_text": "Vor Ort",
        "follow_up_slug": "coaching-one2one",
    },
    {
        "slug": "coaching-one2one",
        "title": "Coaching One2One",
        "description": "40 Minuten Coaching, eins zu eins. Der Preis ist eine Anzeige, die Zahlung läuft nicht über diese Seite.",
        "duration_minutes": 40,
        "price_cents": 8000,
        "location_kind": "in_person",
        "location_text": "Vor Ort",
    },
    {
        "slug": "personal-training",
        "title": "Personal Training",
        "description": "60 Minuten Training, eins zu eins. Der Preis ist eine Anzeige, die Zahlung läuft nicht über diese Seite.",
        "duration_minutes": 60,
        "price_cents": 12000,
        "location_kind": "in_person",
        "location_text": "Vor Ort",
    },
]


def host_email() -> str:
    configured = (cal_env.booking_notify_email or "").strip()
    return configured or "daniel@localhost"


async def upsert_host(session: AsyncSession) -> Trainer:
    result = await session.execute(select(Trainer).where(Trainer.name == HOST_NAME))
    trainer = result.scalars().first()
    email = host_email()
    if trainer is None and email != "daniel@localhost":
        result = await session.execute(select(Trainer).where(Trainer.email == email))
        trainer = result.scalars().first()
    if trainer is None:
        trainer = Trainer(name=HOST_NAME, email=email, active=True)
        session.add(trainer)
        await session.flush()
    else:
        trainer.name = HOST_NAME
        trainer.active = True
        if email != "daniel@localhost":
            trainer.email = email
    return trainer


async def upsert_branding(session: AsyncSession) -> None:
    result = await session.execute(select(HostBranding).where(HostBranding.trainer_id.is_(None)))
    row = result.scalar_one_or_none()
    if row is None:
        session.add(
            HostBranding(
                trainer_id=None,
                display_name=HOST_NAME,
                subtitle=HOST_SUBTITLE,
            )
        )
        return
    row.display_name = HOST_NAME
    row.subtitle = HOST_SUBTITLE


async def upsert_event_types(session: AsyncSession, trainer: Trainer) -> list[str]:
    trainer_ids = [str(trainer.id)]
    slugs: list[str] = []
    for spec in EVENT_TYPES:
        result = await session.execute(select(EventType).where(EventType.slug == spec["slug"]))
        row = result.scalar_one_or_none()
        created = row is None
        if row is None:
            row = EventType(
                slug=spec["slug"],
                title=spec["title"],
                weekly_windows=list(_DEFAULT_WINDOWS),
                buffer_minutes=0,
                min_lead_hours=0,
                intake_fields=[],
                active=True,
            )
            session.add(row)
        row.title = spec["title"]
        row.description = spec["description"]
        row.duration_minutes = spec["duration_minutes"]
        row.price_cents = spec["price_cents"]
        row.location_kind = spec["location_kind"]
        row.location_text = spec["location_text"]
        row.collect_guest_phone = False
        row.video_link = ""
        row.assigned_trainer_ids = trainer_ids
        if "follow_up_slug" in spec:
            row.follow_up_slug = spec["follow_up_slug"]
        if created:
            row.active = True
        slugs.append(spec["slug"])
    await session.flush()
    return slugs


async def run() -> None:
    email = host_email()
    try:
        async with get_session_maker()() as session:
            trainer = await upsert_host(session)
            await upsert_branding(session)
            slugs = await upsert_event_types(session, trainer)
            await session.commit()
        base = (stripe_env.app_base_url or "").rstrip("/")
        print(f"Host {HOST_NAME} — {HOST_SUBTITLE}")
        print(f"Zeitzone {HOST_TIMEZONE} (GCAL_TIMEZONE muss Europe/Vienna sein). Sprache: Deutsch.")
        print(f"E-Mail: {email}")
        if email == "daniel@localhost":
            print("BOOKING_NOTIFY_EMAIL ist leer. Setzen und make setup-daniel erneut ausführen.")
        print("Gym-Check dauert 30 Minuten als Platzhalter. Daniel bestätigt die Dauer.")
        for slug in slugs:
            path = f"/daniel/{slug}"
            print(base + path if base else path)
    finally:
        await dispose_engine()


def main() -> None:
    asyncio.run(run())


if __name__ == "__main__":
    main()
