# Northwind Lending — QA Automation Framework

A QA automation portfolio project for a fictional consumer lending platform. It covers UI, API, database, third-party integration and load testing, with CI and AI-assisted QA workflows.

> Personal portfolio project. Fictional application, not affiliated with any employer.

## Scope

| Area | Tooling | Status |
| --- | --- | --- |
| System under test (demo application) | Docker Compose, Express, PostgreSQL, mock credit bureau | Running (health endpoints) |
| UI tests | Playwright + TypeScript, Page Object Model | Planned |
| API tests | Playwright `request` fixture | Planned |
| Database validation | SQL assertions on API and UI results | Planned |
| Integration tests | Mock bureau → database → UI, OFAC rule | Planned |
| Parallel runs and reporting | Tags, sharding, HTML report, traces | Planned |
| CI | GitHub Actions, Jenkins (Docker) | Planned |
| Load testing | JMeter on collection and payment APIs | Planned |
| Test management | Azure DevOps Boards, Azure DevOps MCP | Planned |

## Documentation

Design notes, key concepts and review questions for each step live in [`docs/`](docs/).

## Getting started

Requirements: Docker Desktop. Node.js 22+ is only needed to run the app outside Docker.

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
