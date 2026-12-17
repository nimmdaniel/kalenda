"""Serve the API, reloading it when the code it serves changes."""

import os
from argparse import ArgumentParser
from pathlib import Path
from urllib.parse import quote, urlsplit

import httpx
import uvicorn
from dotenv import dotenv_values

# <app root>/apps/api/src/api/dev.py
ROOT = Path(__file__).resolve().parents[4]
NEON_API_URL = "https://console.neon.tech/api/v2"


def reload_dirs() -> list[str]:
    """The API's own sources and every workspace package's, never a `tests/` tree."""
    return [
        str(ROOT / "apps/api/src"),
        *sorted(str(src) for src in ROOT.glob("packages/py/*/src")),
    ]


def neon_database_url() -> str:
    settings_file = Path.home() / ".env/kalenda.env"
    settings = {**dotenv_values(settings_file, interpolate=False), **os.environ}
    required = (
        "NEON_API_KEY",
        "NEON_PROJECT_ID",
        "NEON_BRANCH_ID",
        "NEON_DATABASE",
        "NEON_ROLE",
    )
    missing = [name for name in required if not settings.get(name)]
    if missing:
        raise SystemExit(
            f"Neon configuration missing: {', '.join(missing)} ({settings_file})"
        )

    project = quote(settings["NEON_PROJECT_ID"] or "", safe="")
    params = {
        "branch_id": settings["NEON_BRANCH_ID"],
        "database_name": settings["NEON_DATABASE"],
        "role_name": settings["NEON_ROLE"],
        "pooled": "true",
    }
    try:
        response = httpx.get(
            f"{NEON_API_URL}/projects/{project}/connection_uri",
            headers={"Authorization": f"Bearer {settings['NEON_API_KEY']}"},
            params=params,
            timeout=10,
        )
        response.raise_for_status()
        document = response.json()
        uri = document.get("uri") if isinstance(document, dict) else None
        parsed = urlsplit(uri) if isinstance(uri, str) else None
    except httpx.HTTPStatusError as error:
        raise SystemExit(
            f"Neon API returned HTTP {error.response.status_code}."
        ) from None
    except (httpx.RequestError, ValueError):
        raise SystemExit(
            "Could not read the connection URL from the Neon API."
        ) from None

    if (
        not isinstance(uri, str)
        or not parsed
        or parsed.scheme not in {"postgresql", "postgres"}
        or not parsed.hostname
    ):
        raise SystemExit("Neon API did not return a Postgres connection URL.")
    return uri


def main(*, neon_api: bool = False) -> None:
    if neon_api:
        os.environ["DATABASE_URL"] = neon_database_url()
    uvicorn.run(
        "api.main:app",
        # Loopback unless told otherwise: on the host no gateway strips forged identity headers.
        host=os.environ.get("HOST", "127.0.0.1"),
        port=int(os.environ.get("PORT", "3000")),
        reload=True,
        reload_dirs=reload_dirs(),
        # An open chat stream otherwise keeps the old worker alive, and the API unanswered, forever.
        timeout_graceful_shutdown=3,
    )


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument(
        "--neon-api", action="store_true", help="Resolve DATABASE_URL via the Neon API."
    )
    main(neon_api=parser.parse_args().neon_api)
