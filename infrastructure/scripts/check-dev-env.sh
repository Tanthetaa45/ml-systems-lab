#!/usr/bin/env bash
# Verifies the local toolchain matches what the project expects. Read-only; changes nothing.
set -u
ok()   { printf '  \033[32m✓\033[0m %s\n' "$1"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$1"; }

echo "Toolchain:"
if [ -x /usr/libexec/java_home ] && /usr/libexec/java_home -v 25 >/dev/null 2>&1; then
  ok "JDK 25 available at $(/usr/libexec/java_home -v 25)"
else
  warn "JDK 25 not found (backend targets Java 25)"
fi
[ -x backend/gradlew ] && ok "Gradle wrapper present (backend/gradlew; no Gradle install needed)" || warn "backend/gradlew missing"
command -v node    >/dev/null && ok "Node $(node -v)"                    || warn "Node missing"
command -v python3.12 >/dev/null && ok "$(python3.12 --version)"         || warn "python3.12 missing"
command -v docker  >/dev/null && ok "$(docker --version)"                || warn "Docker missing"
docker info >/dev/null 2>&1 && ok "Docker daemon running"                || warn "Docker daemon not running"

echo "Ports:"
for p in 5433 8080 8000 5173; do
  if lsof -nP -iTCP:$p -sTCP:LISTEN >/dev/null 2>&1; then warn "port $p in use"; else ok "port $p free"; fi
done
