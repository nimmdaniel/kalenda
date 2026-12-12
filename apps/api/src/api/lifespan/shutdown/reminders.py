"""Stop the reminder scanner background task."""

import asyncio

from fastapi import FastAPI

# Before database.py's engine disposal (order -100), so the scanner never queries a disposed engine.
order = -50


async def shutdown(app: FastAPI) -> None:
    stop = getattr(app.state, "reminders_stop", None)
    task = getattr(app.state, "reminders_task", None)
    if stop is not None:
        stop.set()
    if task is not None:
        try:
            await asyncio.wait_for(task, timeout=10)
        except (asyncio.TimeoutError, asyncio.CancelledError):
            task.cancel()
