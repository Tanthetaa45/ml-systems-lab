"""HTTP-level tests through FastAPI's in-process TestClient (no real server or network)."""

import pytest
from fastapi.testclient import TestClient

pytestmark = pytest.mark.integration


def test_health_returns_200(client: TestClient) -> None:
    response = client.get("/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "UP"


def test_health_uses_camel_case_keys_from_protocol(client: TestClient) -> None:
    body = client.get("/v1/health").json()
    assert set(body) == {
        "status",
        "workerVersion",
        "gitCommit",
        "maxConcurrentRuns",
        "activeRuns",
        "availableSlots",
        "devices",
    }


def test_health_reports_capacity_and_settings(client: TestClient) -> None:
    body = client.get("/v1/health").json()
    assert body["maxConcurrentRuns"] == 2
    assert body["activeRuns"] == 0
    assert body["availableSlots"] == body["maxConcurrentRuns"]
    assert body["gitCommit"] == "testsha"
    assert "cpu" in body["devices"]
