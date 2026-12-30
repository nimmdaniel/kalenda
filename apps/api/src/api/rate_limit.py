"""Simple in-memory rate limit for public booking POSTs (Epic 13)."""

from __future__ import annotations

import time
from collections import defaultdict

_WINDOW_SEC = 60
_MAX_PER_IP = 10

_hits: dict[str, list[float]] = defaultdict(list)


def check_rate_limit(client_ip: str) -> bool:
    """Return True if the request is allowed."""
    now = time.monotonic()
    window_start = now - _WINDOW_SEC
    bucket = _hits[client_ip]
    _hits[client_ip] = [t for t in bucket if t >= window_start]
    if len(_hits[client_ip]) >= _MAX_PER_IP:
        return False
    _hits[client_ip].append(now)
    return True


def reset_rate_limits_for_tests() -> None:
    _hits.clear()