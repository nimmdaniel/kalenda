"""Public read of instance branding (no slug) — e.g. branded 404."""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from api.branding_public import BrandingPublic, branding_to_public
from api.host_branding_repo import get_instance_branding

from ._session import get_session

router = APIRouter()


@router.get(
    "",
    operation_id="get_public_host_branding",
    summary="Host branding for guests (instance)",
)
async def get_public_branding(
    session: Annotated[AsyncSession, Depends(get_session)],
) -> BrandingPublic:
    row = await get_instance_branding(session)
    return branding_to_public(row)