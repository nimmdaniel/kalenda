"""Public booking API (Calendly-style): event types, availability, bookings.

Public by declaration — guests book without an account, so the access rule is empty like
``internal``'s. Paths hang off ``/api/booking``.
"""

from fastapi import params

segment = "booking"

# Empty is the declaration, not an omission: these paths are served without a caller.
dependencies: tuple[params.Depends, ...] = ()
