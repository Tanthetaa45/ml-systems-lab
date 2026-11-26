# ADR-0001: Modular monolith for the backend
**Status:** Accepted · **Date:** 2026-11-26

**Context.** The backend manages catalog, experiments, execution, telemetry and artifacts. One developer;
strong consistency between experiment state and ingested events matters.

**Decision.** One Spring Boot application, split into top-level packages per module (`catalog`,
`experiment`, `execution`, `telemetry`, `artifact`, `shared`). Modules call each other only through
`service` classes, never through another module's repositories or entities.

**Consequences.** + Single transaction across modules; one deploy; simple debugging.
− Boundaries are enforced by convention. Later we may add an ArchUnit test (or Spring Modulith's
`ApplicationModules.verify()`) to make violations fail the build.
