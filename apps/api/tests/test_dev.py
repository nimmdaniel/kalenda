from pathlib import Path
from typing import Any

import httpx
import pytest
import uvicorn
from api import dev


def test_reload_watches_api_and_package_sources_but_no_tests(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    served: dict[str, Any] = {}
    monkeypatch.setattr(
        uvicorn, "run", lambda app, **options: served.update(app=app, **options)
    )

    dev.main()

    watched = [
        Path(path).relative_to(dev.ROOT).as_posix() for path in served["reload_dirs"]
    ]
    assert served["reload"] is True
    assert "apps/api/src" in watched
    assert "packages/py/env/src" in watched
    assert not any("tests" in Path(path).parts for path in watched)


def test_serves_on_loopback_unless_host_is_set(monkeypatch: pytest.MonkeyPatch) -> None:
    served: dict[str, Any] = {}
    monkeypatch.setattr(
        uvicorn, "run", lambda app, **options: served.update(app=app, **options)
    )
    monkeypatch.delenv("HOST", raising=False)

    dev.main()

    assert served["host"] == "127.0.0.1"


def test_neon_api_sets_database_url_before_launch(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = {
        "NEON_API_KEY": "test-key",
        "NEON_PROJECT_ID": "test-project",
        "NEON_BRANCH_ID": "br-test",
        "NEON_DATABASE": "testdb",
        "NEON_ROLE": "testrole",
    }
    for key in settings:
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setattr(dev, "dotenv_values", lambda *_args, **_kwargs: settings)
    monkeypatch.setenv("DATABASE_URL", "postgresql://localhost/docker")
    uri = "postgresql://testrole:password@example.neon.tech/testdb?sslmode=require"

    def request(url: str, **options: Any) -> httpx.Response:
        assert url == f"{dev.NEON_API_URL}/projects/test-project/connection_uri"
        assert options["params"]["branch_id"] == "br-test"
        assert options["headers"]["Authorization"] == "Bearer test-key"
        return httpx.Response(200, json={"uri": uri}, request=httpx.Request("GET", url))

    served: dict[str, str] = {}
    monkeypatch.setattr(dev.httpx, "get", request)
    monkeypatch.setattr(
        uvicorn,
        "run",
        lambda *_args, **_kwargs: served.update(url=dev.os.environ["DATABASE_URL"]),
    )

    dev.main(neon_api=True)

    assert served["url"] == uri


def test_neon_api_requires_explicit_branch(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("NEON_BRANCH_ID", raising=False)
    monkeypatch.setattr(dev, "dotenv_values", lambda *_args, **_kwargs: {})

    with pytest.raises(SystemExit, match="NEON_BRANCH_ID"):
        dev.neon_database_url()
