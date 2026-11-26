# Milestone 1: Foundation

**Goal:** four processes that start, talk to their dependencies, report health, and are tested in CI.
No domain logic yet. The point is a trustworthy skeleton: when something breaks in Milestone 2, you want
to know it isn't the plumbing.

**Exit criteria**
- [ ] `docker compose up -d postgres` → healthy.
- [ ] `make backend-run` → `curl localhost:8080/actuator/health` returns `{"status":"UP"}` including `db`.
- [ ] `make worker-run` → `curl localhost:8000/v1/health` returns the shape in `worker-protocol.md`.
- [ ] `make frontend-dev` → `localhost:5173` shows the app shell with nav and a live "Backend: UP" indicator.
- [ ] `make check` passes locally; all CI jobs green on GitHub.

Work through the tasks **in order**. After each task: share your diff for review; we move on only after you confirm.

---

## Task 1.1: Local environment and PostgreSQL (no code)

### Explain
- **Containers vs VMs.** A container is a process with isolated namespaces (filesystem, network, PIDs)
  sharing the host kernel. On macOS there's no Linux kernel, so Docker Desktop runs a lightweight Linux VM
  and containers run inside it. Consequence for us: containers can't see Apple's GPU (no MPS in Docker).
- **Volumes.** Container filesystems are ephemeral. `pgdata` is a named volume so the database survives
  `docker compose down` (but not `down -v`).
- **Port mapping** `5433:5432`: host port 5433 → container port 5432. Inside the compose network,
  other containers use `postgres:5432` (service name = DNS name).
- **Healthchecks.** "Container started" ≠ "Postgres accepting connections". `pg_isready` distinguishes them;
  `depends_on: condition: service_healthy` uses it.
- **12-factor config.** Secrets and environment-specific values come from environment variables (`.env`),
  never from committed files.

### Files
`.env` (you create from `.env.example`; git-ignored). Read: `docker-compose.yml`, `infrastructure/scripts/check-dev-env.sh`.

### Do
1. `cp .env.example .env`; set `POSTGRES_PASSWORD`, `SPRING_DATASOURCE_PASSWORD` (same value), and
   `WORKER_SHARED_SECRET` (`openssl rand -hex 32`).
2. `./infrastructure/scripts/check-dev-env.sh`.
3. Put JDK 21 on your PATH for this project: add `export JAVA_HOME=$(/usr/libexec/java_home -v 21)` to your
   shell profile (or use a per-directory tool). Your default `java` is 24/25; we target 21 (LTS).
4. `make db-up`, `docker compose ps` (wait for `healthy`), `make db-shell`, then `\l`, `\conninfo`, `\q`.

### Test / done when
`docker compose ps` shows postgres `healthy`; you can connect with psql on port 5433 from the host:
`psql -h localhost -p 5433 -U mlsl mlsl`.

### Questions to answer for yourself (we'll discuss in review)
1. What happens to data after `docker compose down`? After `down -v`?
2. Why would `localhost:5432` inside the backend *container* not reach Postgres?

---

## Task 1.2: Spring Boot application skeleton

### Explain
- **Inversion of control.** You don't construct services; Spring creates *beans* and injects them via
  constructors. `@SpringBootApplication` = `@Configuration` + `@EnableAutoConfiguration` + `@ComponentScan`
  (scans the package of the annotated class and below; this is why it sits in `com.mlsystemslab`).
- **Auto-configuration.** Because `spring-boot-starter-data-jpa` and the Postgres driver are on the classpath
  and `spring.datasource.*` is set, Boot builds a `DataSource` (HikariCP pool), `EntityManagerFactory`, and
  runs Flyway, all from configuration. Read `application.yml` and make sure you can explain every line.
- **Why inject a `Clock`?** `Instant.now()` hidden inside domain code makes time untestable ("mark
  FAILED after 30 s" requires waiting 30 s in a test). Injecting `Clock` lets tests use `Clock.fixed(...)`.
- **Type-safe configuration.** `@ConfigurationProperties` binds `mlsl.worker.*` into a Java **record**,
  validated at startup with `@Validated` + Bean Validation, so the app fails fast on bad config
  instead of failing on the first request.

### Files
- `backend/src/main/java/com/mlsystemslab/MlSystemsLabApplication.java`
- `backend/src/main/java/com/mlsystemslab/shared/config/ClockConfig.java`
- `backend/src/main/java/com/mlsystemslab/execution/client/WorkerProperties.java`

### Specify
- `MlSystemsLabApplication`: `@SpringBootApplication`, `@ConfigurationPropertiesScan`, `@EnableScheduling`
  (used in M2b); standard `main` delegating to `SpringApplication.run`.
- `ClockConfig`: `@Configuration` with one `@Bean Clock clock()` returning a UTC system clock.
- `WorkerProperties`: `@ConfigurationProperties(prefix = "mlsl.worker")`, `@Validated` record with
  `URI baseUrl` (`@NotNull`), `String sharedSecret` (`@NotBlank`), `Duration connectTimeout`,
  `Duration readTimeout` (both `@NotNull`). Spring converts `2s` → `Duration` for you.

### Test
- `MlSystemsLabApplicationTests`: a `@SpringBootTest` that only asserts the context loads.
- It needs a database. Write `support/PostgresIntegrationTest` as an **abstract base class** that declares a
  static Testcontainers `PostgreSQLContainer` (image `postgres:17-alpine`) annotated `@Container` and
  `@ServiceConnection`, with `@Testcontainers` on the class. `@ServiceConnection` makes Spring point the
  datasource at the container automatically; no URL wiring.
  (Testcontainers 2.x: the class lives in `org.testcontainers.postgresql`.)
- Write a second small test asserting `WorkerProperties` is bound with the values from `application.yml`.
- Run `cd backend && mvn verify` (Docker must be running).
- Manual: `make backend-run`, then `curl -s localhost:8080/actuator/health`. Then stop Postgres and curl
  again: what changes, and why?

### Done when
Tests pass; health shows `UP`; the app **fails to start** if you temporarily set `WORKER_SHARED_SECRET=""` (proves validation).

---

## Task 1.3: Worker skeleton (FastAPI)

### Explain
- **ASGI and Uvicorn.** FastAPI is an ASGI *application* (a callable); Uvicorn is the *server* that speaks
  HTTP and calls it. Same split as Servlet API vs Tomcat.
- **App factory.** `create_app(settings)` instead of a module-level global `app` lets tests build an app
  with test settings and avoids import-time side effects.
- **Settings.** `pydantic-settings` reads env vars into a typed, validated object, the Python twin of
  `@ConfigurationProperties`.
- **Structured logging.** One JSON object per line (`ts`, `level`, `logger`, `message`, extra fields).
  Machines can parse it; the same format will later flow into `experiment_logs`.
- **Device detection.** `torch.backends.mps.is_available()` vs `is_built()`. Record what's *available*, and
  later what a run *requested* vs *used*.

### Files
`worker/src/mlsl_worker/{__main__.py, core/config.py, core/logging.py, core/device.py, app/main.py, app/dependencies.py, app/routes/health.py}`
and `worker/tests/integration/test_api.py`, `worker/tests/conftest.py`.

### Specify
- `core/config.py`: `Settings(BaseSettings)` with `worker_port: int = 8000`, `backend_base_url: HttpUrl`,
  `worker_shared_secret: SecretStr`, `worker_max_concurrent_runs: int` (≥1, default 1),
  `artifact_root: Path`, `git_commit: str = "unknown"`. Env var names match `.env.example`. A cached
  `get_settings()`.
- `core/logging.py`: a `logging.Formatter` subclass emitting JSON; `configure_logging(level)` installs it on
  the root logger. Make Uvicorn's loggers use it too.
- `core/device.py`: `available_devices() -> list[str]` returning `["cpu"]` plus `"mps"` when available.
- `app/routes/health.py`: an `APIRouter` with `GET /v1/health` returning a Pydantic response model with
  the exact fields of `worker-protocol.md` §1 (camelCase on the wire; `activeRuns` = 0 for now).
- `app/main.py`: `create_app(settings: Settings | None = None) -> FastAPI`, includes routers, sets title/version.
- `app/dependencies.py`: `get_settings` dependency (so tests can override via `app.dependency_overrides`).
- `__main__.py`: configure logging, `uvicorn.run(create_app(), host="0.0.0.0", port=settings.worker_port)`.

### Test
- `conftest.py`: fixture building `Settings` explicitly (no reliance on your `.env`) and a `TestClient(create_app(settings))`.
- `test_api.py`: health returns 200; JSON keys are camelCase; `availableSlots == maxConcurrentRuns`; `"cpu" in devices`.
- Unit test for the JSON formatter: log a record with an extra field and `json.loads` the output.
- `make worker-test`, then `.venv/bin/ruff check src tests`, `.venv/bin/ruff format --check src tests` and `.venv/bin/mypy`; all must pass (CI runs them).
- Manual: `make worker-run` and `curl -s localhost:8000/v1/health | python -m json.tool`; also open `/docs`.

---

## Task 1.4: Frontend skeleton

### Explain
- **SPA + dev proxy.** The browser only ever talks to `localhost:5173`; Vite forwards `/api` and `/actuator`
  to `:8080` (`vite.config.ts`). Same origin, no CORS, and production (nginx) mirrors it.
- **Server state vs client state.** Data owned by the backend (experiments, health) is *server state*: cache it
  with TanStack Query (dedupe, refetch, retries, staleness), and don't copy it into `useState`. Client state
  (open panel, form inputs) stays local.
- **Routing.** React Router: a layout route (`AppShell` with `<Outlet/>`) wrapping child routes.
- **shadcn/ui is not a dependency.** `npx shadcn add button` *copies source code* into `src/components/ui/`
  that you then own. Per our agreement it generates code, so run it yourself when you decide you want a component.

### Files
`frontend/src/{utils/cn.ts, test/setup.ts, services/query-client.ts, services/http-client.ts, types/api.ts, router.tsx, main.tsx, App.tsx, components/layout/AppShell.tsx, pages/*.tsx}`

### Specify
- `utils/cn.ts`: export `cn(...inputs: ClassValue[])` → `twMerge(clsx(inputs))`.
- `test/setup.ts`: import `@testing-library/jest-dom/vitest`.
- `services/http-client.ts`: `getJson<T>(path, init?)`. On non-2xx, parse Problem Details if
  `content-type` is `application/problem+json` and throw an `ApiError` class carrying `status`, `title`,
  `detail`. On network failure throw a distinct error. No `any`.
- `services/query-client.ts`: export a `QueryClient` with sensible defaults (e.g. `retry: 1`,
  `refetchOnWindowFocus: false` for now).
- `types/api.ts`: `HealthResponse` type (`status: 'UP' | 'DOWN' | string`, optional `components`).
- `router.tsx`: `createBrowserRouter` with the route table in `file-map.md`; all pages can be placeholders
  rendering their title, except `DashboardPage`.
- `AppShell.tsx`: nav links (Dashboard, Papers, Experiments, Compare) + `<Outlet/>`, styled with Tailwind.
- `DashboardPage.tsx`: `useQuery` polling `/actuator/health` every 5 s; render UP/DOWN/unreachable states.
- `main.tsx`: `createRoot(...).render(<StrictMode><QueryClientProvider><RouterProvider/></…>)`, import `index.css`.

### Test
- One Vitest + Testing Library test: render `AppShell` inside a `MemoryRouter` and assert the nav links exist.
- One test for `http-client`: stub `fetch` (`vi.stubGlobal`) to return a problem+json 404 and assert `ApiError` fields.
- `make frontend-check` (lint, typecheck, test, build).
- Manual: with backend running, dashboard shows UP; stop backend, and within ~5 s it shows unreachable.

---

## Task 1.5: CI green and first commits

### Explain
CI is the referee: "works on my machine" isn't evidence. Our workflow runs four independent jobs; the
backend job uses Testcontainers on the GitHub runner's Docker. Benchmarks are excluded on purpose.

### Do
1. Make atomic commits per task (e.g. `feat(backend): application skeleton with health and config validation`).
   Conventional-commit prefixes: `feat`, `fix`, `docs`, `test`, `chore`, `refactor`.
2. Create a GitHub repository, push `main`, confirm all jobs are green. Fix anything red (common: a missing
   test file causing `pytest` exit code 5 "no tests collected"; the backend jar repackage needing a main class).
3. Optional: protect `main` so merging requires green CI; work on feature branches + PRs from now on, even solo,
   since the PR template's honesty checklist is useful later.

### Done when
All Milestone 1 exit criteria at the top of this document are ticked.

---

## What you will have learned
Containers/networking basics, Spring IoC/auto-config/config binding, Testcontainers, ASGI + app factories,
typed settings, structured logging, SPA proxying, server-state caching, CI as an executable spec.
