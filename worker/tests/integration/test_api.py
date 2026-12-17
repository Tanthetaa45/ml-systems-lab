"""HTTP-level tests through FastAPI's in-process TestClient (no real server or network).

WHAT THIS FILE IS FOR
    Checks that GET /v1/health and GET /v1/modules match docs/api/worker-protocol.md §1 exactly:
    status code,
    the camelCase key names the Java backend will read, and the capacity arithmetic.

WHERE IT SITS IN THE WORKFLOW
    make worker-test / CI -> pytest -> uses the `client` fixture from conftest.py.
    If someone renames a field, these tests fail before the backend ever sees the wrong JSON.

ON THE FRONTEND
    Nothing: test only.
"""

import pytest
from fastapi.testclient import TestClient

# Marks every test in this file as "integration" (pyproject.toml declares the marker).
pytestmark = pytest.mark.integration


def test_health_returns_200(client: TestClient) -> None:
    response = client.get("/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "UP"


def test_health_uses_camel_case_keys_from_protocol(client: TestClient) -> None:
    # The exact key set: catches both renamed and accidentally added/removed fields.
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
    # Values come from the test settings in conftest.py (max runs = 2, commit = "testsha").
    body = client.get("/v1/health").json()
    assert body["maxConcurrentRuns"] == 2
    assert body["activeRuns"] == 0
    assert body["availableSlots"] == body["maxConcurrentRuns"]
    assert body["gitCommit"] == "testsha"
    assert "cpu" in body["devices"]  # cpu is always available (mps depends on the machine)


# Pins the exact camelCase keys the Java WorkerClient will read (Step 2).
def test_modules_lists_the_dummy_with_camel_case_keys(client: TestClient) -> None:
    response = client.get("/v1/modules")
    assert response.status_code == 200
    modules = response.json()
    dummy = next(m for m in modules if m["moduleKey"] == "diagnostics.dummy")
    assert set(dummy) == {
        "moduleKey",
        "version",
        "paperSlug",
        "name",
        "description",
        "supportedDevices",
        "configSchema",
    }
    assert dummy["paperSlug"] is None
    assert dummy["configSchema"]["type"] == "object"
