"""Compute-device discovery.

WHAT THIS FILE IS FOR
    Reports which compute devices an experiment could use on this machine right now:
    always "cpu", plus "mps" (Apple's GPU via Metal) on Apple Silicon when running natively.
    Inside Docker on macOS there is no Metal access, so only "cpu" is reported there.

WHERE IT SITS IN THE WORKFLOW
    GET /v1/health -> "devices": ["cpu", "mps"]. In Milestone 2b the backend uses this to check
    that an experiment's requested device is actually available before dispatching it, and the
    manifest records the device requested vs. the device used.

ON THE FRONTEND (Milestone 4)
    Device choices in the New experiment form ("cpu" / "mps"), and the device shown on results.
"""

import torch


def available_devices() -> list[str]:
    """Devices a run could use now: ``cpu`` always, ``mps`` only on Apple Silicon outside Docker.

    ``is_built()`` means PyTorch was compiled with MPS support; ``is_available()`` additionally
    requires a usable Metal device at runtime, which is what matters for scheduling.
    """
    devices = ["cpu"]  # the CPU is always there
    if torch.backends.mps.is_available():
        devices.append("mps")
    return devices
