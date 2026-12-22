"""What code and what machine produced a run: the "provenance" half of the manifest.

WHAT THIS FILE IS FOR
    ProvenanceProbe looks up the git commit (and whether the worker's source has uncommitted
    changes), Python, CPU, memory, package versions, PyTorch settings and power source, and
    returns them as one immutable Provenance object.

WHERE IT SITS IN THE WORKFLOW
    RunManager.submit() -> ProvenanceProbe.capture(device) -> RunSupervisor puts it in BOTH the
    run.started event (experiments.git_commit / git_dirty / environment) and manifest.json, so the
    database and the file can never disagree.

ON THE FRONTEND
    The environment block and the "uncommitted code" warning on the experiment page.
"""

import os
import platform
import subprocess
from dataclasses import dataclass
from importlib import metadata
from pathlib import Path
from typing import Any

import psutil
import torch

from mlsl_worker import __version__

_PACKAGE_DIR = Path(__file__).resolve().parents[1]  # .../src/mlsl_worker: the code that runs
_PACKAGES = ("numpy", "scipy", "torch", "pydantic")  # versions that can change a result
# An explicit list, never all of os.environ: that would write secrets into the manifest.
_ENV_VARS = ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "PYTHONHASHSEED", "PYTORCH_ENABLE_MPS_FALLBACK")


@dataclass(frozen=True, slots=True)
class Provenance:
    git_commit: str
    git_dirty: bool | None  # None = could not be determined (e.g. no .git inside Docker)
    environment: dict[str, Any]


class ProvenanceProbe:
    # configured_commit: GIT_COMMIT from the settings, used when there is no git repository.
    def __init__(self, configured_commit: str = "unknown", source_dir: Path = _PACKAGE_DIR) -> None:
        self._configured_commit = configured_commit
        self._source_dir = source_dir

    def capture(self, device: str) -> Provenance:
        commit, dirty = self._git_state()
        return Provenance(commit, dirty, self._environment(device))

    # Asked per run, not once at start-up: you may commit or edit while the worker is running.
    def _git_state(self) -> tuple[str, bool | None]:
        commit = self._git("rev-parse", "HEAD")
        if commit is None:
            return self._configured_commit, None
        # "-- ." limits the check to the worker's source: editing the docs doesn't taint a result.
        changes = self._git("status", "--porcelain", "--", ".")
        return commit, None if changes is None else changes != ""

    def _git(self, *args: str) -> str | None:
        try:
            result = subprocess.run(
                ["git", *args],
                cwd=self._source_dir,
                capture_output=True,
                text=True,
                timeout=5,
                check=True,
            )
        except (OSError, subprocess.SubprocessError):  # git missing, not a repository, too slow
            return None
        return result.stdout.strip()

    def _environment(self, device: str) -> dict[str, Any]:
        return {
            "workerVersion": __version__,
            "python": platform.python_version(),
            "platform": platform.platform(),
            "machine": platform.machine(),
            "cpuModel": self._cpu_model(),
            "logicalCpus": psutil.cpu_count(),
            "memoryBytes": psutil.virtual_memory().total,
            "packages": {name: self._package_version(name) for name in _PACKAGES},
            "torch": {
                "numThreads": torch.get_num_threads(),
                "mpsAvailable": torch.backends.mps.is_available(),
            },
            "device": device,
            "envVars": {name: os.environ[name] for name in _ENV_VARS if name in os.environ},
            "powerSource": self._power_source(),
        }

    @staticmethod
    def _package_version(name: str) -> str | None:
        try:
            return metadata.version(name)
        except metadata.PackageNotFoundError:
            return None

    @staticmethod
    def _cpu_model() -> str:
        if platform.system() == "Darwin":
            try:
                result = subprocess.run(
                    ["/usr/sbin/sysctl", "-n", "machdep.cpu.brand_string"],
                    capture_output=True,
                    text=True,
                    timeout=5,
                    check=True,
                )
                return result.stdout.strip()  # "Apple M1"
            except (OSError, subprocess.SubprocessError):
                pass
        return platform.processor() or platform.machine()

    # Laptops slow down on battery, so a timing is only comparable if we know which it was.
    @staticmethod
    def _power_source() -> str:
        battery = psutil.sensors_battery()
        if battery is None:
            return "unknown"
        return "AC" if battery.power_plugged else "battery"
