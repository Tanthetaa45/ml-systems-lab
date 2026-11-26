"""Compute-device discovery."""

import torch


def available_devices() -> list[str]:
    """Devices a run could use now: ``cpu`` always, ``mps`` only on Apple Silicon outside Docker.

    ``is_built()`` means PyTorch was compiled with MPS support; ``is_available()`` additionally
    requires a usable Metal device at runtime, which is what matters for scheduling.
    """
    devices = ["cpu"]
    if torch.backends.mps.is_available():
        devices.append("mps")
    return devices
