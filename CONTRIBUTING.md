# Contributing & Conventions

## Workflow
1. Branch from `main`: `feat/<area>-<topic>`, `fix/...`, `docs/...`.
2. Small commits, Conventional Commit messages: `feat(worker): add block allocator free list`.
3. `make check` before pushing. CI must be green to merge.

## Code standards
- **Java:** records for DTOs; constructor injection only; no field injection; entities never leave the service
  layer; `Clock` injected, never `Instant.now()` in domain code; `Optional` only as a return type.
- **Python:** type hints everywhere (`mypy --strict` passes); no global RNG (pass `numpy.random.Generator`);
  research code under `papers/` never imports `mlsl_worker.app` or `mlsl_worker.execution` internals.
- **TypeScript:** `strict`, no `any`; server state via TanStack Query only; no nested ternaries.
- **Tests:** every bug fix gets a regression test. Research modules need unit, correctness (vs. a reference
  or invariant) and benchmark tests (benchmarks marked and excluded from CI).

## Contracts
`docs/api/*.md` is the source of truth for wire formats. Change the doc in the same PR as the code.

## Measurement honesty
Every metric declares an evidence class. Never plot our CPU timings against paper GPU numbers on one axis.
