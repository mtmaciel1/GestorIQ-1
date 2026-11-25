#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
docker compose --env-file backend/.env up --build --wait
docker compose --env-file backend/.env exec app node command.js seed-admin
docker compose --env-file backend/.env ps
