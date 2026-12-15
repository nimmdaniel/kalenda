"""Admin analytics (epic #20): booking counts by status, paid revenue, availability views, conversion.

Window defaults to the last 30 days. Conversion = confirmed bookings / availability views.
"""

from datetime import date, datetime, time, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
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
    coaching_open: int
    coaching_won: int
    coaching_rate: float  # won / (won + lost), 0 when no decisions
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

    coaching_rows = (
        await session.execute(
            select(Booking.coaching_status, func.count())
            .where(Booking.start >= start, Booking.start < end)
            .group_by(Booking.coaching_status)
        )
    ).all()
    coaching_counts = {r[0]: r[1] for r in coaching_rows}
    coaching_won = int(coaching_counts.get("won", 0))
    coaching_lost = int(coaching_counts.get("lost", 0))
    decided = coaching_won + coaching_lost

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
        coaching_open=int(coaching_counts.get("open", 0)),
        coaching_won=coaching_won,
        coaching_rate=round(coaching_won / decided, 4) if decided else 0.0,
        per_event_type=per_type,
    )
