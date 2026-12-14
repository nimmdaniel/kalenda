"""Square-crop and optimize uploaded logos."""

import io

from fastapi import HTTPException
from PIL import Image, UnidentifiedImageError

MAX_UPLOAD_BYTES = 2_500_000
OUTPUT_MAX_PX = 512
ALLOWED = {"image/png", "image/jpeg", "image/webp"}


def process_logo_upload(raw: bytes, content_type: str) -> tuple[bytes, str]:
    if content_type not in ALLOWED:
        raise HTTPException(status_code=422, detail="Nur PNG, JPEG oder WebP erlaubt (kein SVG).")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=422, detail="Bild ist zu groß (max. 2,5 MB).")
    try:
        img = Image.open(io.BytesIO(raw))
        img.load()
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=422, detail="Datei ist kein gültiges Bild.") from exc

    if img.mode in ("RGBA", "LA", "P"):
        background = Image.new("RGB", img.size, (255, 255, 255))
        if img.mode == "P":
            img = img.convert("RGBA")
        background.paste(img, mask=img.split()[-1] if img.mode in ("RGBA", "LA") else None)
        img = background
    else:
        img = img.convert("RGB")

    w, h = img.size
    side = min(w, h)
    left = (w - side) // 2
    top = (h - side) // 2
    img = img.crop((left, top, left + side, top + side))
    if img.width > OUTPUT_MAX_PX:
        img = img.resize((OUTPUT_MAX_PX, OUTPUT_MAX_PX), Image.Resampling.LANCZOS)

    buf = io.BytesIO()
    img.save(buf, format="WEBP", quality=85, method=6)
    return buf.getvalue(), "image/webp"