"""ArtifactWriter: what it writes, what it announces, and which paths it refuses.

WHAT THIS FILE IS FOR
    Checks the event matches the bytes on disk (size, SHA-256), that no half-written file is left
    behind, and that a module can't write outside its run folder or over the manifest.

WHERE IT SITS IN THE WORKFLOW
    make worker-test / CI -> pytest, using a temp folder and a plain list instead of a pipe.

ON THE FRONTEND
    Nothing: test only.
"""

import hashlib
from pathlib import Path
from typing import Any

import pytest

from mlsl_worker.artifacts.writer import MANIFEST_NAME, ArtifactKind, ArtifactWriter

Event = tuple[str, dict[str, Any]]


def _writer(directory: Path, events: list[Event]) -> ArtifactWriter:
    return ArtifactWriter(directory, lambda t, d: events.append((t, d)), reserved=[MANIFEST_NAME])


def test_csv_is_written_and_announced_with_its_checksum(tmp_path: Path) -> None:
    events: list[Event] = []
    path = _writer(tmp_path, events).write_csv("raw/samples.csv", ["step", "ms"], [(0, 1.5)])
    content = path.read_bytes()
    assert content == b"step,ms\n0,1.5\n"
    assert events == [
        (
            "artifact",
            {
                "kind": "RAW_SAMPLES",
                "relativePath": "raw/samples.csv",
                "contentType": "text/csv",
                "sizeBytes": len(content),
                "sha256": hashlib.sha256(content).hexdigest(),
            },
        )
    ]
    assert [p.name for p in path.parent.iterdir()] == ["samples.csv"]  # no .part left behind


def test_register_announces_a_file_written_by_someone_else(tmp_path: Path) -> None:
    events: list[Event] = []
    (tmp_path / "loss.png").write_bytes(b"png")
    _writer(tmp_path, events).register("loss.png", kind=ArtifactKind.PLOT)
    assert events[0][1]["kind"] == "PLOT"
    assert events[0][1]["contentType"] == "image/png"


@pytest.mark.parametrize("name", ["", "/etc/passwd", "../other/x.csv", "a/../../x", MANIFEST_NAME])
def test_unsafe_or_reserved_names_are_refused(tmp_path: Path, name: str) -> None:
    events: list[Event] = []
    with pytest.raises(ValueError, match="artifact name"):
        _writer(tmp_path, events).write_text(name, "x")
    assert events == []


def test_symlink_out_of_the_folder_is_refused(tmp_path: Path) -> None:
    run = tmp_path / "run"
    run.mkdir()
    (run / "link").symlink_to(tmp_path)
    with pytest.raises(ValueError, match="leaves the run folder"):
        _writer(run, []).write_text("link/x.txt", "x")
