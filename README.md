# Northwind Lending — QA Automation Framework

A QA automation portfolio project for a fictional consumer lending platform. It covers UI, API, database, third-party integration and load testing, with CI and AI-assisted QA workflows.

> Personal learning project. Fictional application, not affiliated with any employer.

## What is in this repository

| Area | Tooling | Status |
| --- | --- | --- |
| Demo application (system under test) | Docker Compose, PostgreSQL, mock credit bureau | Day 1: skeleton running |
| UI tests | Playwright + TypeScript, Page Object Model | Planned (Day 2–4) |
| API tests | Playwright `request` fixture | Planned (Day 5) |
| Database validation | SQL assertions on API/UI results | Planned (Day 6) |
| Integration tests | Mock bureau → database → UI, OFAC rule | Planned (Day 7) |
| Parallel runs and reporting | Tags, sharding, HTML report, traces | Planned (Day 8) |
| CI | GitHub Actions, Jenkins (Docker) | Planned (Day 9) |
| Load testing | JMeter on collection and payment APIs | Planned (Day 11) |
| Test management | Azure DevOps Boards, Azure DevOps MCP | Planned (Day 12) |

## Documentation

Design notes, concepts and interview preparation for each step live in [`docs/`](docs/).

## Getting started

Requirements: Docker Desktop, Node.js 22+ (only needed to run the app outside Docker).

```bash
# Start the system under test (database, mock bureau, app)
docker compose up --build -d

# Check it is up
curl localhost:3000/health        # app
curl localhost:3000/health/db     # app can reach PostgreSQL
curl localhost:3001/health        # mock credit bureau

# Stop, or stop and wipe the database
docker compose down
docker compose down -v
```

Ports: app `3000`, mock bureau `3001`, PostgreSQL `5432` (user `northwind`, database `northwind`).

## Licence

To be decided before the first public release.
