"""Optional EspoCRM sync (epic #24 / issue #34).

Every call is best-effort: when EspoCRM is unreachable or returns an error the booking flow must
not fail, so all public functions swallow errors and log them. Disabled entirely when
``ESPOCRM_BASE_URL``/``ESPOCRM_API_KEY`` are not both set.
"""

import logging
from datetime import datetime

import httpx

from env.espocrm import env as espocrm_env

log = logging.getLogger("kalenda.espocrm")

_TIMEOUT = httpx.Timeout(5.0, connect=2.0)


def _split_name(name: str) -> tuple[str, str]:
    parts = name.strip().split(None, 1)
    return (parts[0], parts[1]) if len(parts) == 2 else (name.strip(), "")


def _client() -> httpx.AsyncClient:
    return httpx.AsyncClient(
        base_url=espocrm_env.espocrm_base_url.rstrip("/") + "/api/v1",
        headers={"Espo-API-Key": espocrm_env.espocrm_api_key},
        timeout=_TIMEOUT,
    )


async def _find_contact_id(client: httpx.AsyncClient, email: str) -> str | None:
    r = await client.get("/Contact", params={"where[0][emailAddress]": email, "maxSize": 1})
    r.raise_for_status()
    items = r.json().get("list") or []
    return items[0]["id"] if items else None


async def _create_contact(client: httpx.AsyncClient, name: str, email: str, notes: str) -> str:
    first, last = _split_name(name)
    r = await client.post(
        "/Contact",
        json={"firstName": first, "lastName": last, "emailAddress": email, "description": notes},
    )
    r.raise_for_status()
    return r.json()["id"]


async def sync_booking_created(
    *,
    guest_name: str,
    guest_email: str,
    event_title: str,
    start: datetime,
    price_cents: int | None,
    notes: str = "",
) -> None:
    """Upsert the guest as Contact and open an Opportunity for the booking."""
    if not espocrm_env.espocrm_enabled:
        return
    try:
        async with _client() as client:
            contact_id = await _find_contact_id(client, guest_email)
            if contact_id is None:
                contact_id = await _create_contact(client, guest_name, guest_email, notes)
            opp_name = f"{event_title} — {start:%d.%m.%Y %H:%M}"
            opp: dict = {
                "name": opp_name,
                "contactId": contact_id,
                "stage": "Closed Won" if price_cents else "Prospecting",
                "source": "kalenda",
                "description": notes,
            }
            if price_cents:
                opp["amount"] = price_cents / 100
            r = await client.post("/Opportunity", json=opp)
            r.raise_for_status()
    except Exception:
        log.exception("espocrm sync_booking_created failed for %s", guest_email)


async def sync_booking_cancelled(*, guest_email: str, event_title: str, start: datetime) -> None:
    """Close the matching open Opportunity as lost."""
    if not espocrm_env.espocrm_enabled:
        return
    try:
        async with _client() as client:
            contact_id = await _find_contact_id(client, guest_email)
            if contact_id is None:
                return
            opp_name = f"{event_title} — {start:%d.%m.%Y %H:%M}"
            r = await client.get(
                "/Opportunity",
                params={
                    "where[0][contactId]": contact_id,
                    "where[1][name]": opp_name,
                    "maxSize": 1,
                },
            )
            r.raise_for_status()
            items = r.json().get("list") or []
            if items:
                await client.put(f"/Opportunity/{items[0]['id']}", json={"stage": "Closed Lost"})
    except Exception:
        log.exception("espocrm sync_booking_cancelled failed for %s", guest_email)
