#!/usr/bin/env python3
"""Run the Kalenda smoke on the dedicated database on preview/master."""

import json
import os
from pathlib import Path
import shlex
import subprocess
import sys
from urllib.error import URLError
from urllib.parse import parse_qsl, quote, urlencode, urlsplit
from urllib.request import Request, urlopen

DATABASE = "kalenda_ordinatio_preview"
ROOT = Path(__file__).resolve().parent
SETTINGS = Path.home() / ".env/kalenda.env"


def main() -> None:
    settings = {}
    for line in SETTINGS.read_text().splitlines():
        if line.startswith("NEON_") and "=" in line:
            key, value = line.split("=", 1)
            tokens = shlex.split(value)
            if len(tokens) == 1:
                settings[key] = tokens[0]

    base = "https://console.neon.tech/api/v2/projects/" + quote(settings["NEON_PROJECT_ID"], safe="")
    branch_id = settings["NEON_BRANCH_ID"]

    def get(path: str) -> dict:
        req = Request(base + path, headers={"Authorization": "Bearer " + settings["NEON_API_KEY"]})
        with urlopen(req, timeout=15) as response:
            return json.load(response)

    branch = get("/branches/" + quote(branch_id, safe=""))["branch"]
    if branch["default"] or branch["name"] != "preview/master":
        raise SystemExit("Neon-Zweig muss preview/master sein.")

    query = urlencode({
        "branch_id": branch_id, "database_name": DATABASE,
        "role_name": settings["NEON_ROLE"], "pooled": "false",
    })
    uri = get("/connection_uri?" + query)["uri"]
    parsed = urlsplit(uri)
    if parsed.scheme not in ("postgres", "postgresql") or parsed.path != f"/{DATABASE}":
        raise SystemExit("Unerwartete Preview-Datenbank.")

    params = dict(parse_qsl(parsed.query))
    params["sslmode"] = "verify-full"
    environment = {**os.environ, "DATABASE_URL": parsed._replace(query=urlencode(params)).geturl()}
    prisma = Path("node_modules/.bin/prisma")
    config = "node_modules/@ordinatio/scheduling/prisma.config.ts"
    for operation in (["generate"], ["migrate", "deploy"]):
        subprocess.run([prisma, *operation, "--config", config], cwd=ROOT, env=environment, check=True)
    entries = {"--serve": "start-preview.mjs", "--seed": "seed-preview.mjs", "--gym-check": "gym-check/install.mjs"}
    entry = entries[sys.argv[1]] if len(sys.argv) > 1 else "smoke.mjs"
    subprocess.run(["node", entry], cwd=ROOT, env=environment, check=True)


if __name__ == "__main__":
    try:
        main()
    except (URLError, KeyError) as error:
        raise SystemExit(f"Neon-Preview nicht verfügbar ({type(error).__name__}).") from None
