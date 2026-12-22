"""ArtifactWriter: the only way a run saves a file.

WHAT THIS FILE IS FOR
    Writes files inside ONE run's folder and announces each as an "artifact" event carrying its
    kind, size and SHA-256 checksum. Paths that would leave the folder are refused.

WHERE IT SITS IN THE WORKFLOW
    module.run() -> ctx.artifacts.write_csv("samples.csv", ...) -> <ARTIFACT_ROOT>/<id>/samples.csv
    + emit("artifact", {...}) -> supervisor -> backend -> artifacts row. Only metadata crosses
    HTTP: the backend reads the file itself from the shared artifacts folder.
    RunSupervisor uses the same class for manifest.json.

ON THE FRONTEND
    Each event becomes one row, with a download button, in the experiment's artifact list.
"""

import csv
import hashlib
import io
import json
import mimetypes
import os
from collections.abc import Iterable, Sequence
from enum import StrEnum
from pathlib import Path, PurePosixPath
from typing import Any

from mlsl_worker.metrics.recorder import EmitFn

MANIFEST_NAME = "manifest.json"


# Same values as the Java ArtifactKind enum and the CHECK constraint on artifacts.kind.
class ArtifactKind(StrEnum):
    MANIFEST = "MANIFEST"
    LOG = "LOG"
    METRICS_CSV = "METRICS_CSV"
    RAW_SAMPLES = "RAW_SAMPLES"
    PLOT = "PLOT"
    REPORT = "REPORT"
    OTHER = "OTHER"


class ArtifactWriter:
    # reserved: names this writer may not touch. The child's writer reserves manifest.json, so a
    # module cannot overwrite the record of its own run.
    def __init__(self, directory: Path, emit: EmitFn, reserved: Iterable[str] = ()) -> None:
        self._directory = directory
        self._emit = emit
        self._reserved = frozenset(reserved)

    def write_text(self, name: str, text: str, *, kind: ArtifactKind = ArtifactKind.OTHER) -> Path:
        return self.write_bytes(name, text.encode("utf-8"), kind=kind)

    def write_json(self, name: str, value: Any, *, kind: ArtifactKind = ArtifactKind.OTHER) -> Path:
        # allow_nan=False: NaN is not valid JSON; fail here, not in whoever reads the file.
        return self.write_text(name, json.dumps(value, indent=2, allow_nan=False) + "\n", kind=kind)

    def write_csv(
        self,
        name: str,
        header: Sequence[str],
        rows: Iterable[Sequence[Any]],
        *,
        kind: ArtifactKind = ArtifactKind.RAW_SAMPLES,
    ) -> Path:
        buffer = io.StringIO()
        writer = csv.writer(buffer, lineterminator="\n")
        writer.writerow(header)
        writer.writerows(rows)
        return self.write_text(name, buffer.getvalue(), kind=kind)

    def write_bytes(
        self, name: str, content: bytes, *, kind: ArtifactKind = ArtifactKind.OTHER
    ) -> Path:
        relative = self._checked(name)
        path = self._directory / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        # Write aside, then rename: a rename is atomic, so nobody ever reads a half-written file.
        partial = path.with_name(path.name + ".part")
        partial.write_bytes(content)
        os.replace(partial, path)
        self._announce(relative, kind, len(content), hashlib.sha256(content).hexdigest())
        return path

    # For files a library wrote itself (e.g. matplotlib's savefig into ctx.artifact_dir).
    def register(self, name: str, *, kind: ArtifactKind = ArtifactKind.OTHER) -> Path:
        relative = self._checked(name)
        path = self._directory / relative
        with path.open("rb") as file:
            digest = hashlib.file_digest(file, "sha256").hexdigest()  # reads in chunks
        self._announce(relative, kind, path.stat().st_size, digest)
        return path

    def _announce(self, relative: PurePosixPath, kind: ArtifactKind, size: int, sha: str) -> None:
        content_type, _ = mimetypes.guess_type(relative.name)
        self._emit(
            "artifact",
            {
                "kind": kind.value,
                "relativePath": str(relative),
                "contentType": content_type or "application/octet-stream",
                "sizeBytes": size,
                "sha256": sha,
            },
        )

    # Same rule as the database's ck_artifacts_safe_path, plus: no symlink out of the folder.
    def _checked(self, name: str) -> PurePosixPath:
        relative = PurePosixPath(name)
        if not relative.parts or relative.is_absolute() or ".." in relative.parts:
            raise ValueError(f"artifact name must be a path inside the run folder: {name!r}")
        if not (self._directory / relative).resolve().is_relative_to(self._directory.resolve()):
            raise ValueError(f"artifact name leaves the run folder: {name!r}")
        if str(relative) in self._reserved:
            raise ValueError(f"artifact name is reserved: {name!r}")
        return relative
