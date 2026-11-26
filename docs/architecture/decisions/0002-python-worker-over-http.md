# ADR-0002: Research runs in a separate Python worker, over HTTP
**Status:** Accepted · **Date:** 2026-11-26

**Context.** Research code needs NumPy/PyTorch; orchestration is in Java.

**Options.** (a) Java shells out to `python script.py`; (b) gRPC; (c) HTTP/JSON with FastAPI; (d) message broker.

**Decision.** (c). The worker exposes `/v1/**` commands; the worker pushes events to `/internal/v1/**`.

**Why.** HTTP/JSON is debuggable with `curl`, both stacks have first-class support, and the payloads are
small. gRPC adds codegen and tooling for no measurable benefit at our message rates. A broker adds an
infrastructure component the problem doesn't need (see ADR-0003). Shelling out couples the backend to the
Python environment and makes the backend responsible for process supervision.

**Consequences.** Need idempotent, ordered event delivery (designed in `docs/api/worker-protocol.md`).
