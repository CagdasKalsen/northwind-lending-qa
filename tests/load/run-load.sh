#!/usr/bin/env bash
# Runs the API load test in non-GUI mode and writes an HTML dashboard.
# Run from anywhere; paths are resolved from the project root.
# Override the load with environment variables, e.g. THREADS=50 RAMPUP=30 ./tests/load/run-load.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

RESULTS="tests/load/results"
rm -rf "$RESULTS"
mkdir -p "$RESULTS"

jmeter -n \
  -t tests/load/api-load.jmx \
  -l "$RESULTS/results.jtl" \
  -e -o "$RESULTS/report" \
  -Jhost="${HOST:-localhost}" \
  -Jport="${PORT:-3000}" \
  -Jthreads="${THREADS:-20}" \
  -Jrampup="${RAMPUP:-10}" \
  -Jloops="${LOOPS:-5}" \
  -Jlog_level.jmeter=WARN

echo "Dashboard: $RESULTS/report/index.html"
