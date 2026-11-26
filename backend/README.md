# Backend

Spring Boot 4 modular monolith (Java 25). Modules: `catalog`, `experiment`, `execution`, `telemetry`,
`artifact`, `shared`. See `docs/architecture/overview.md` §B.

```bash
export JAVA_HOME=$(/usr/libexec/java_home -v 25)
mvn spring-boot:run      # needs Postgres: make db-up
mvn verify               # unit + Testcontainers integration tests (Docker required)
```
