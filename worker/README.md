# mlsl-worker

Python research execution service. See `docs/architecture/overview.md` §C and `docs/api/worker-protocol.md`.

```bash
make worker-venv          # from repo root: creates worker/.venv, installs deps + package (editable)
make worker-run           # python -m mlsl_worker on :8000
make worker-test          # pytest, excluding benchmarks
.venv/bin/pytest -m benchmark   # benchmarks: run on AC power, nothing else running
```
Layout uses `src/` so tests import the *installed* package, which catches packaging mistakes that a flat
layout hides.
