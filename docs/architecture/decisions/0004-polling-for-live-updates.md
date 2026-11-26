# ADR-0004: Frontend polls for live updates
**Status:** Accepted · **Date:** 2026-11-26

**Decision.** TanStack Query `refetchInterval` (≈2 s) while an experiment is non-terminal; logs fetched
with an `afterSeq` cursor. No WebSockets/SSE initially.

**Why.** Stateless, cache-friendly, trivially correct after reconnects, zero extra server infrastructure.
Experiments last seconds to minutes, and a 2 s lag is acceptable.

**Revisit when** many concurrent viewers make polling load noticeable. SSE is the natural next step.
