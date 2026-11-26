# Developer convenience targets. Each target is a thin wrapper; read it before running.
.PHONY: help db-up db-down db-reset db-shell backend-run backend-test worker-venv worker-run worker-test frontend-install frontend-dev frontend-check check

help:
	@grep -E "^[a-z-]+:" Makefile | cut -d: -f1

db-up:
	docker compose up -d postgres
db-down:
	docker compose down
db-reset:
	./infrastructure/scripts/reset-database.sh
db-shell:
	docker compose exec postgres psql -U $${POSTGRES_USER:-mlsl} -d $${POSTGRES_DB:-mlsl}

# Export every variable in .env (if present) into the command's environment, and pin JDK 25 on macOS.
LOAD_ENV = set -a; [ -f .env ] && . ./.env; set +a
JDK25 = if [ -x /usr/libexec/java_home ]; then export JAVA_HOME=$$(/usr/libexec/java_home -v 25); fi

backend-run:
	$(LOAD_ENV); $(JDK25); cd backend && mvn spring-boot:run
backend-test:
	$(JDK25); cd backend && mvn -B verify

worker-venv:
	cd worker && python3.12 -m venv .venv && .venv/bin/pip install -U pip && .venv/bin/pip install -r requirements-dev.txt -e .
worker-run:
	cd worker && .venv/bin/python -m mlsl_worker
worker-test:
	cd worker && .venv/bin/pytest -m "not benchmark"

frontend-install:
	cd frontend && npm install
frontend-dev:
	cd frontend && npm run dev
frontend-check:
	cd frontend && npm run lint && npm run typecheck && npm run test && npm run build

check: backend-test worker-test frontend-check
