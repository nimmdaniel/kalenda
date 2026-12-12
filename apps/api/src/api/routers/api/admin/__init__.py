"""Admin API: manage event types. Bearer-token protected (fail closed when unset)."""

from fastapi import Depends, HTTPException, params
from starlette.requests import Request

from env.admin import env as admin_env

segment = "admin"


async def verify_admin_token(request: Request) -> None:
    if not admin_env.admin_token:
        raise HTTPException(status_code=503, detail="admin access not configured")
    auth = request.headers.get("Authorization", "")
    if auth != f"Bearer {admin_env.admin_token}":
        raise HTTPException(status_code=401, detail="invalid admin token")


dependencies: tuple[params.Depends, ...] = (Depends(verify_admin_token),)
