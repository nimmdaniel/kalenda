"""Admin CRUD for trainers (epic #22, round-robin / multi-trainer).

A trainer optionally owns a calendar (``calcurse_data_dir`` and/or ``gcal_calendar_id``); when both
are empty the instance-wide calendar backend is used. Deleting deactivates, so existing bookings
keep their trainer reference.
"""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlmodel import select

from db.models.trainer import Trainer

from ..booking._session import get_session

router = APIRouter()


class TrainerIn(BaseModel):
    name: str = Field(min_length=1)
    email: EmailStr
    active: bool = True
    calcurse_data_dir: str = ""
    gcal_calendar_id: str = ""


class TrainerOut(TrainerIn):
    id: uuid.UUID


def _to_out(t: Trainer) -> TrainerOut:
    return TrainerOut(
        id=t.id, name=t.name, email=t.email, active=t.active,
        calcurse_data_dir=t.calcurse_data_dir, gcal_calendar_id=t.gcal_calendar_id,
    )


@router.get("", operation_id="admin_list_trainers", summary="List all trainers (incl. inactive)")
async def list_trainers(session: Annotated[AsyncSession, Depends(get_session)]) -> list[TrainerOut]:
    return [_to_out(t) for t in (await session.execute(select(Trainer))).scalars().all()]


@router.post("", operation_id="admin_create_trainer", summary="Create a trainer", status_code=201)
async def create_trainer(
    payload: TrainerIn,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> TrainerOut:
    existing = (await session.execute(select(Trainer).where(Trainer.email == payload.email))).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(status_code=409, detail=f"trainer with email {payload.email!r} already exists")
    trainer = Trainer(**payload.model_dump())
    session.add(trainer)
    await session.commit()
    return _to_out(trainer)


@router.patch("/{trainer_id}", operation_id="admin_update_trainer", summary="Update a trainer")
async def update_trainer(
    trainer_id: uuid.UUID,
    payload: TrainerIn,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> TrainerOut:
    trainer = (await session.execute(select(Trainer).where(Trainer.id == trainer_id))).scalar_one_or_none()
    if trainer is None:
        raise HTTPException(status_code=404, detail=f"unknown trainer {trainer_id!r}")
    for field, value in payload.model_dump().items():
        setattr(trainer, field, value)
    await session.commit()
    return _to_out(trainer)


@router.delete("/{trainer_id}", operation_id="admin_delete_trainer", summary="Deactivate a trainer (keeps bookings)")
async def delete_trainer(
    trainer_id: uuid.UUID,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> TrainerOut:
    trainer = (await session.execute(select(Trainer).where(Trainer.id == trainer_id))).scalar_one_or_none()
    if trainer is None:
        raise HTTPException(status_code=404, detail=f"unknown trainer {trainer_id!r}")
    trainer.active = False
    await session.commit()
    return _to_out(trainer)
