"""POST /v1/runs, GET /v1/runs/{id}, POST /v1/runs/{id}/cancel over HTTP (protocol §1).

WHAT THIS FILE IS FOR
    Checks the run endpoints exactly as the Java backend will call them: the token rule (401),
    camelCase key sets, and every status code (202 / 400 / 404 / 409 / 503).

WHERE IT SITS IN THE WORKFLOW
    make worker-test / CI -> pytest -> `client` fixture -> create_app(settings, run_manager).
    If someone renames a field or changes a code, these fail before the backend is affected.

ON THE FRONTEND
    Nothing: test only.
"""

from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from mlsl_worker.execution.run_manager import RunManager

pytestmark = pytest.mark.integration

TOKEN = {"X-Worker-Token": "test-secret"}  # matches conftest settings


def _body(**overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "experimentId": str(uuid4()),
        "moduleKey": "diagnostics.dummy",
        "moduleVersion": "0.1.0",
        "config": {"steps": 2, "step_seconds": 0},  # module config keys stay snake_case
        "workload": {"generator": "none", "params": {}},
        "seed": 7,
        "device": "cpu",
    }
    return body | overrides


def test_run_commands_require_the_worker_token(client: TestClient) -> None:
    assert client.post("/v1/runs", json=_body()).status_code == 401
    assert (
        client.post("/v1/runs", json=_body(), headers={"X-Worker-Token": "nope"}).status_code == 401
    )


def test_accepted_run_can_be_queried_until_it_succeeds(
    client: TestClient, run_manager: RunManager
) -> None:
    body = _body(config={"steps": 2, "step_seconds": 0})
    accepted = client.post("/v1/runs", json=body, headers=TOKEN)
    assert accepted.status_code == 202
    assert set(accepted.json()) == {"experimentId", "acceptedAt"}

    assert run_manager.wait(UUID(body["experimentId"]), timeout=30)
    status = client.get(f"/v1/runs/{body['experimentId']}", headers=TOKEN)
    assert status.status_code == 200
    assert set(status.json()) == {"experimentId", "state", "pid", "lastSeq", "exitCode"}
    assert status.json()["state"] == "SUCCEEDED"


@pytest.mark.parametrize(
    ("overrides", "expected_status"),
    [
        ({"moduleVersion": "9.9.9"}, 404),
        ({"config": {"steps": 0}}, 400),
        ({"device": "cuda"}, 400),
    ],
)
def test_rejections_use_protocol_status_codes(
    client: TestClient, overrides: dict[str, Any], expected_status: int
) -> None:
    response = client.post("/v1/runs", json=_body(**overrides), headers=TOKEN)
    assert response.status_code == expected_status


def test_invalid_config_lists_the_field(client: TestClient) -> None:
    response = client.post("/v1/runs", json=_body(config={"steps": 0}), headers=TOKEN)
    assert response.json()["errors"][0]["field"] == "steps"


def test_duplicate_dispatch_is_409_and_full_worker_is_503(client: TestClient) -> None:
    slow = {"steps": 1000, "step_seconds": 0.05}
    first = _body(config=slow)
    assert client.post("/v1/runs", json=first, headers=TOKEN).status_code == 202
    assert client.post("/v1/runs", json=first, headers=TOKEN).status_code == 409
    assert client.post("/v1/runs", json=_body(config=slow), headers=TOKEN).status_code == 202
    assert client.get("/v1/health").json()["availableSlots"] == 0
    assert client.post("/v1/runs", json=_body(), headers=TOKEN).status_code == 503


def test_cancel_and_unknown_ids(client: TestClient, run_manager: RunManager) -> None:
    body = _body(config={"steps": 1000, "step_seconds": 0.05})
    client.post("/v1/runs", json=body, headers=TOKEN)
    assert client.post(f"/v1/runs/{body['experimentId']}/cancel", headers=TOKEN).status_code == 202

    assert run_manager.wait(UUID(body["experimentId"]), timeout=10)
    assert (
        client.get(f"/v1/runs/{body['experimentId']}", headers=TOKEN).json()["state"] == "CANCELLED"
    )
    assert client.get(f"/v1/runs/{uuid4()}", headers=TOKEN).status_code == 404
    assert client.post(f"/v1/runs/{uuid4()}/cancel", headers=TOKEN).status_code == 404
