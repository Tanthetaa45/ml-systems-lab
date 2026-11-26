#!/usr/bin/env bash
# DESTRUCTIVE: deletes the local Postgres volume (all experiments, metrics, logs). Artifacts on disk are kept.
set -euo pipefail
cd "$(dirname "$0")/../.."
read -r -p "Delete the local database volume? [y/N] " answer
[ "$answer" = "y" ] || { echo "aborted"; exit 1; }
docker compose down -v postgres
docker compose up -d postgres
echo "Fresh database started. Flyway will recreate the schema on next backend start."
