"""Optional Vercel Blob storage for branding logos (epic #16.4)."""

import uuid

import httpx
from env.blob import env as blob_env


class BlobNotConfigured(Exception):
    pass


async def put_logo_image(data: bytes, content_type: str) -> str:
    token = (blob_env.blob_read_write_token or "").strip()
    if not token:
        raise BlobNotConfigured()
    key = f"kalenda/branding/{uuid.uuid4().hex}.webp"
    async with httpx.AsyncClient(timeout=30.0) as client:
        res = await client.put(
            f"https://blob.vercel-storage.com/{key}",
            content=data,
            headers={
                "Authorization": f"Bearer {token}",
                "x-content-type": content_type,
                "x-add-random-suffix": "0",
            },
        )
        res.raise_for_status()
        body = res.json()
        url = body.get("url")
        if not isinstance(url, str) or not url:
            raise RuntimeError("blob upload returned no url")
        return url