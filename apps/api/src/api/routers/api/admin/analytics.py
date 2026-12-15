"""Admin analytics (epic #20): booking counts by status, paid revenue, availability views, conversion.

Window defaults to the last 30 days. Conversion = confirmed bookings / availability views.
"""

from datetime import date, datetime, time, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import func, select

from db.models.booking import Booking, EventType, Pageview

from ..booking._session import get_session

router = APIRouter()


class EventTypeStats(BaseModel):
    slug: str
    title: str
    views: int
    confirmed: int
    cancelled: int
    no_show: int
    pending_payment: int
    revenue_cents_paid: int
    conversion: float  # confirmed / views, 0 when no views


class AnalyticsSummary(BaseModel):
    date_from: date
    date_to: date
    total_views: int
    total_confirmed: int
    total_cancelled: int
    total_no_show: int
    total_pending_payment: int
    revenue_cents_paid: int
    conversion: float
    per_event_type: list[EventTypeStats]


@router.get(
    "/summary",
    operation_id="admin_analytics_summary",
    summary="Booking/view counts and conversion for a date range (default: last 30 days)",
)
async def analytics_summary(
    session: Annotated[AsyncSession, Depends(get_session)],
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
) -> AnalyticsSummary:
    today = date.today()
    date_from = date_from or (today - timedelta(days=30))
    date_to = date_to or today
    start = datetime.combine(date_from, time.min, tzinfo=timezone.utc)
    end = datetime.combine(date_to + timedelta(days=1), time.min, tzinfo=timezone.utc)

    status_rows = (
        await session.execute(
            select(Booking.status, func.count()).where(Booking.start >= start, Booking.start < end).group_by(Booking.status)
        )
    ).all()
    counts = {r[0]: r[1] for r in status_rows}
    pending_total = (
        await session.execute(
            select(func.count())
            .select_from(Booking)
            .where(Booking.start >= start, Booking.start < end, Booking.payment_status == "pending")
        )
    ).scalar_one()
    revenue = (
        await session.execute(
            select(func.coalesce(func.sum(EventType.price_cents), 0))
            .select_from(Booking)
            .join(EventType, Booking.event_type_id == EventType.id)
            .where(Booking.start >= start, Booking.start < end, Booking.payment_status == "paid")
        )
    ).scalar_one()
    views_total = (
        await session.execute(
            select(func.count())
            .select_from(Pageview)
            .where(Pageview.kind == "availability_view", Pageview.created_at >= start, Pageview.created_at < end)
        )
    ).scalar_one()

    event_types = (await session.execute(select(EventType).order_by(EventType.slug))).scalars().all()
    per_type: list[EventTypeStats] = []
    for et in event_types:
        views = (
            await session.execute(
                select(func.count())
                .select_from(Pageview)
                .where(
                    Pageview.event_type_id == et.id,
                    Pageview.kind == "availability_view",
                    Pageview.created_at >= start,
                    Pageview.created_at < end,
                )
            )
        ).scalar_one()
        status_counts = {
            r[0]: r[1]
            for r in (
                await session.execute(
                    select(Booking.status, func.count())
                    .where(Booking.event_type_id == et.id, Booking.start >= start, Booking.start < end)
                    .group_by(Booking.status)
                )
            ).all()
        }
        pending = (
            await session.execute(
                select(func.count())
                .select_from(Booking)
                .where(
                    Booking.event_type_id == et.id,
                    Booking.start >= start,
                    Booking.start < end,
                    Booking.payment_status == "pending",
                )
            )
        ).scalar_one()
        revenue_et = (
            await session.execute(
                select(func.coalesce(func.sum(EventType.price_cents), 0))
                .select_from(Booking)
                .join(EventType, Booking.event_type_id == EventType.id)
                .where(
                    Booking.event_type_id == et.id,
                    Booking.start >= start,
                    Booking.start < end,
                    Booking.payment_status == "paid",
                )
            )
        ).scalar_one()
        confirmed = status_counts.get("confirmed", 0)
        per_type.append(
            EventTypeStats(
                slug=et.slug,
                title=et.title,
                views=int(views),
                confirmed=confirmed,
                cancelled=status_counts.get("cancelled", 0),
                no_show=status_counts.get("no_show", 0),
                pending_payment=int(pending),
                revenue_cents_paid=int(revenue_et or 0),
                conversion=round(confirmed / views, 4) if views else 0.0,
            )
        )

    confirmed_total = counts.get("confirmed", 0)
    return AnalyticsSummary(
        date_from=date_from,
        date_to=date_to,
        total_views=int(views_total),
        total_confirmed=confirmed_total,
        total_cancelled=counts.get("cancelled", 0),
        total_no_show=counts.get("no_show", 0),
        total_pending_payment=int(pending_total),
        revenue_cents_paid=int(revenue or 0),
        conversion=round(confirmed_total / views_total, 4) if views_total else 0.0,
        per_event_type=per_type,
    )


class CampaignConversion(BaseModel):
    campaign: str
    free_bookings: int
    converted: int


class FollowUpConversion(BaseModel):
    date_from: date
    date_to: date
    free_bookings: int
    converted: int
    by_campaign: list[CampaignConversion]


@router.get(
    "/follow-up",
    operation_id="admin_follow_up_conversion",
    summary="Free bookings that later became a paid booking for the same email",
)
async def follow_up_conversion(
    session: Annotated[AsyncSession, Depends(get_session)],
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
) -> FollowUpConversion:
    """A free booking converts when the same email later books any priced event type."""
    today = date.today()
    date_from = date_from or (today - timedelta(days=30))
    date_to = date_to or today
    start = datetime.combine(date_from, time.min, tzinfo=timezone.utc)
    end = datetime.combine(date_to + timedelta(days=1), time.min, tzinfo=timezone.utc)

    free_rows = (
        await session.execute(
            select(Booking.guest_email, Booking.created_at, Booking.answers)
            .join(EventType, Booking.event_type_id == EventType.id)
            .where(
                Booking.status == "confirmed",
                Booking.created_at >= start,
                Booking.created_at < end,
                or_(EventType.price_cents.is_(None), EventType.price_cents == 0),
            )
        )
    ).all()
    paid_rows = (
        await session.execute(
            select(Booking.guest_email, Booking.created_at)
            .join(EventType, Booking.event_type_id == EventType.id)
            .where(Booking.status == "confirmed", EventType.price_cents > 0)
        )
    ).all()
    paid_by_email: dict[str, list[datetime]] = {}
    for email, created in paid_rows:
        paid_by_email.setdefault(email.strip().lower(), []).append(created)

    buckets: dict[str, dict[str, int]] = {}
    converted_total = 0
    for email, created, answers in free_rows:
        campaign = ""
        if isinstance(answers, dict):
            campaign = str(answers.get("utm_campaign") or "").strip()
        campaign = campaign or "(ohne)"
        bucket = buckets.setdefault(campaign, {"free_bookings": 0, "converted": 0})
        bucket["free_bookings"] += 1
        later = paid_by_email.get(email.strip().lower(), [])
        if any(paid_at > created for paid_at in later):
            bucket["converted"] += 1
            converted_total += 1

    by_campaign = [
        CampaignConversion(campaign=name, free_bookings=row["free_bookings"], converted=row["converted"])
        for name, row in sorted(buckets.items(), key=lambda item: (-item[1]["converted"], item[0]))
    ]
    return FollowUpConversion(
        date_from=date_from,
        date_to=date_to,
        free_bookings=len(free_rows),
        converted=converted_total,
        by_campaign=by_campaign,
    )
