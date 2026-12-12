"""Start the reminder scanner (epic #18) as a background task, unless disabled."""

import asyncio

from fastapi import FastAPI

from env.reminders import env as reminders_env

# Run before the database shutdown hook disposes the engine: the scanner queries Postgres.
order = 100


async def startup(app: FastAPI) -> None:
    if not reminders_env.reminders_enabled:
        return
    stop = asyncio.Event()
    task = asyncio.create_task(_run(app, stop), name="kalenda-reminders")
    app.state.reminders_stop = stop
    app.state.reminders_task = task


async def _run(app: FastAPI, stop: asyncio.Event) -> None:
    from api import reminders

    await reminders.run_forever(stop)
