"""Shared fixtures for the generated API tests."""

import pytest
from api.routers.api.internal.health import draining
from env.telemetry import env as telemetry_env
from fastapi import FastAPI
from fastapi.testclient import TestClient
from mistralai_capabilities.fastapi.hooks import FastAPIHooks

telemetry_env.telemetry_enabled = False


def build_app(
    *,
    hooks: FastAPIHooks | None = None,
    routers: str = "api.routers",
    prefix: str = "",
) -> FastAPI:
    # Importing api.main constructs its module-level app, so do it only after telemetry is disabled.
    from api.main import create_app

    app = create_app(hooks=hooks if hooks is not None else FastAPIHooks.empty())
    if routers != "api.routers" or prefix:
        from mistralai_capabilities.fastapi.routing import create_api_router

        app.router.routes.clear()
        app.include_router(create_api_router(routers, prefix=prefix))
    app.dependency_overrides[draining] = lambda: False
    return app


@pytest.fixture
def client() -> TestClient:
    return TestClient(build_app())


class MetricReader:
    """Reads the metrics the process records, counting only what this test added."""

    def __init__(self, reader) -> None:
        self._reader = reader
        self._baseline = self._totals()

    def _data(self):
        data = self._reader.get_metrics_data()
        for resource in getattr(data, "resource_metrics", []) or []:
            for scope in resource.scope_metrics:
                yield from scope.metrics

    @staticmethod
    def _amount(point) -> float:
        return getattr(point, "count", None) if hasattr(point, "count") else point.value

    def _totals(self) -> dict:
        totals: dict = {}
        for metric in self._data():
            for point in metric.data.data_points:
                key = (metric.name, tuple(sorted((point.attributes or {}).items())))
                totals[key] = totals.get(key, 0) + self._amount(point)
        return totals

    def total(self, name: str, attributes: dict | None = None) -> float:
        wanted = (attributes or {}).items()
        now = self._totals()
        return sum(
            value - self._baseline.get((n, attrs), 0)
            for (n, attrs), value in now.items()
            if n == name and all(item in attrs for item in wanted)
        )

    def points(self, name: str, attributes: dict | None = None) -> list:
        wanted = (attributes or {}).items()
        return [
            point
            for metric in self._data()
            if metric.name == name
            for point in metric.data.data_points
            if all(point.attributes.get(k) == v for k, v in wanted)
        ]


_METRIC_READER = None


@pytest.fixture
def metric_reader() -> MetricReader:
    """One in-memory reader on the process's meter provider, set once because OpenTelemetry allows that."""
    global _METRIC_READER
    if _METRIC_READER is None:
        from opentelemetry import metrics
        from opentelemetry.sdk.metrics import MeterProvider
        from opentelemetry.sdk.metrics.export import InMemoryMetricReader

        _METRIC_READER = InMemoryMetricReader()
        metrics.set_meter_provider(MeterProvider(metric_readers=[_METRIC_READER]))
    return MetricReader(_METRIC_READER)
