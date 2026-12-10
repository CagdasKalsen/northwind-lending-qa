#!/usr/bin/env bash
# Starts the lab Jenkins. Reads JENKINS_ADMIN_PASSWORD from ../.env.jenkins (git-ignored) on first use.
set -euo pipefail
cd "$(dirname "$0")"

ROOT="$(cd .. && pwd)"
ENV_FILE="$ROOT/.env.jenkins"

if [ ! -f "$ENV_FILE" ]; then
  umask 077
  printf 'JENKINS_ADMIN_PASSWORD=%s\n' "$(openssl rand -base64 18)" > "$ENV_FILE"
  echo "Created $ENV_FILE with a new admin password."
fi
set -a; . "$ENV_FILE"; set +a

export HOST_PROJECT_DIR="$ROOT"
mkdir -p "$ROOT/.jenkins-home"
docker compose up --build -d
echo "Jenkins: http://localhost:8081  (user: admin, password in $ENV_FILE)"
