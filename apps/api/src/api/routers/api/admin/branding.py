"""Admin host branding (epic #16)."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from api.blob_store import BlobNotConfigured, put_logo_image
from api.branding_public import BrandingPublic, branding_to_public
from api.branding_validate import BrandingValidationError, validate_branding_payload
from api.host_branding_repo import get_instance_branding, upsert_instance_branding
from api.logo_image import process_logo_upload

from ..booking._session import get_session

router = APIRouter()


class BrandingIn(BaseModel):
    display_name: str = ""
    subtitle: str = ""
    logo_url: str = ""
    accent_color: str = "#b8956c"
    privacy_url: str = ""
    imprint_url: str = ""
    footer_text: str = ""


@router.get(
    "",
    operation_id="admin_get_branding",
    summary="Instance host branding",
)
async def get_branding(session: Annotated[AsyncSession, Depends(get_session)]) -> BrandingPublic:
    row = await get_instance_branding(session)
    return branding_to_public(row)


@router.put(
    "",
    operation_id="admin_put_branding",
    summary="Save instance host branding",
)
async def put_branding(
    payload: BrandingIn,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> BrandingPublic:
    try:
        fields = validate_branding_payload(payload.model_dump())
    except BrandingValidationError as exc:
        raise HTTPException(
            status_code=422,
            detail=[{"loc": [k], "msg": v, "type": "value_error"} for k, v in exc.field_errors.items()],
        ) from exc
    row = await upsert_instance_branding(session, fields)
    return branding_to_public(row)


@router.post(
    "/logo",
    operation_id="admin_upload_branding_logo",
    summary="Upload and store a square logo image",
)
async def upload_logo(
    file: UploadFile,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> BrandingPublic:
    content_type = (file.content_type or "").split(";")[0].strip().lower()
    raw = await file.read()
    data, out_type = process_logo_upload(raw, content_type)
    try:
        url = await put_logo_image(data, out_type)
    except BlobNotConfigured as exc:
        raise HTTPException(
            status_code=503,
            detail="Logo-Speicher ist nicht konfiguriert (BLOB_READ_WRITE_TOKEN fehlt).",
        ) from exc
    row = await get_instance_branding(session)
    fields = validate_branding_payload(
        {
            "display_name": row.display_name if row else "",
            "subtitle": row.subtitle if row else "",
            "logo_url": url,
            "accent_color": row.accent_color if row else "#b8956c",
            "privacy_url": row.privacy_url if row else "",
            "imprint_url": row.imprint_url if row else "",
            "footer_text": row.footer_text if row else "",
        }
    )
    saved = await upsert_instance_branding(session, fields)
    return branding_to_public(saved)