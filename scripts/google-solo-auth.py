"""Obtain Kalenda's offline Google authorization via the desktop loopback flow."""

import base64
import hashlib
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import os
from pathlib import Path
import secrets
import shlex
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import urlopen
import webbrowser

SCOPES = (
    "https://www.googleapis.com/auth/calendar.freebusy",
    "https://www.googleapis.com/auth/calendar.events.owned",
    "https://www.googleapis.com/auth/gmail.send",
)


def authorize(client: dict) -> str:
    verifier = secrets.token_urlsafe(48)
    state = secrets.token_urlsafe(32)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
    callback = {}

    class Receiver(BaseHTTPRequestHandler):
        def do_GET(self):
            url = urlsplit(self.path)
            params = parse_qs(url.query)
            if url.path != "/oauth/callback" or not secrets.compare_digest(params.get("state", [""])[0], state):
                self.send_error(400)
                return
            callback.update(params)
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write("Zurück zu deinem Kalenda-Terminal.".encode())

        def log_message(self, _format, *_args):
            pass  # The callback URL contains the one-time authorization code.

    with HTTPServer(("127.0.0.1", 0), Receiver) as server:
        redirect = f"http://127.0.0.1:{server.server_port}/oauth/callback"
        query = urlencode({
            "client_id": client["client_id"], "redirect_uri": redirect, "response_type": "code",
            "scope": " ".join(SCOPES), "access_type": "offline", "prompt": "consent",
            "state": state, "code_challenge": challenge, "code_challenge_method": "S256",
        })
        url = "https://accounts.google.com/o/oauth2/v2/auth?" + query
        if not webbrowser.open(url):
            print("Öffne diese Google-Anmeldeseite im Browser:\n" + url, flush=True)
        print("Warte auf Google-Zustimmung im Browser …", flush=True)
        server.timeout = 1
        deadline = time.monotonic() + 300
        while not callback and time.monotonic() < deadline:
            server.handle_request()

    if "code" not in callback:
        raise SystemExit("Google-Freigabe abgebrochen, abgelehnt oder abgelaufen.")
    payload = urlencode({
        "client_id": client["client_id"], "client_secret": client["client_secret"],
        "grant_type": "authorization_code", "redirect_uri": redirect,
        "code": callback["code"][0], "code_verifier": verifier,
    }).encode()
    try:
        with urlopen("https://oauth2.googleapis.com/token", data=payload, timeout=15) as result:
            tokens = json.load(result)
    except HTTPError as error:
        raise SystemExit(f"Google hat den Token-Austausch abgelehnt (HTTP {error.code}).") from None
    except URLError:
        raise SystemExit("Google-Token-Endpunkt ist nicht erreichbar.") from None
    if not tokens.get("refresh_token") or not set(SCOPES).issubset(tokens.get("scope", "").split()):
        raise SystemExit("Google hat den Offline-Zugriff oder die angeforderten Berechtigungen nicht vollständig erteilt.")
    return tokens["refresh_token"]


def main():
    output = Path.home() / ".env/kalenda-google.env"
    if output.exists():
        raise SystemExit(f"OAuth-Datei existiert bereits: {output}")
    try:
        client = json.loads(Path(sys.argv[1]).read_text())["installed"]
        values = {key: client[key] for key in ("client_id", "client_secret")}
    except (OSError, ValueError, KeyError, TypeError):
        raise SystemExit("Lade den Desktop-OAuth-Client als JSON herunter und übergib dessen Pfad.") from None
    values["refresh_token"] = authorize(client)
    output.parent.mkdir(mode=0o700, exist_ok=True)
    os.umask(0o077)
    with output.open("x") as credentials:
        for key, value in values.items():
            credentials.write(f"KALENDA_GOOGLE_{key.upper()}={shlex.quote(value)}\n")
    print(f"Kalenda-OAuth gespeichert unter {output}")


if __name__ == "__main__":
    main()
