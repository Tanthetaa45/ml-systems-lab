# ADR-0003: PostgreSQL is the job queue (no Redis/Kafka)
**Status:** Accepted · **Date:** 2026-11-26

**Decision.** Queued experiments are rows with `status='QUEUED'`; the scheduler claims them with
`SELECT … FOR UPDATE SKIP LOCKED`. Throughput needed: a few jobs per minute. Postgres handles thousands per second.

**Why.** The experiment row *is* the job, so queue state and domain state can't diverge, and there is no
dual-write problem. `SKIP LOCKED` makes concurrent schedulers safe if we ever run two backend instances.

**Revisit when** we need fan-out to many heterogeneous workers or sub-second dispatch latency.
