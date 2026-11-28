# Backend

Spring Boot 4 modular monolith (Java 25). Modules: `catalog`, `experiment`, `execution`, `telemetry`,
`artifact`, `shared`. See `docs/architecture/overview.md` §B.

```bash
export JAVA_HOME=$(/usr/libexec/java_home -v 25)
./gradlew bootRun        # needs Postgres: make db-up (or `make backend-run`, which also loads .env)
./gradlew build          # compile, unit + Testcontainers integration tests (Docker required), jar
./gradlew test --tests '*ExperimentStatusTest'   # run one test class
```
