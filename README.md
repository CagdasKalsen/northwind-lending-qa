# Northwind Lending — QA Automation Framework

A QA automation portfolio project for a fictional consumer lending platform. It covers UI, API, database, third-party integration and load testing, with CI and AI-assisted QA workflows.

> Personal portfolio project. Fictional application, not affiliated with any employer.

## Scope

| Area | Tooling | What it covers |
| --- | --- | --- |
| System under test | Docker Compose, Express, PostgreSQL, mock credit bureau | Sign-in, loan applications, credit checks, payments, collections view |
| UI tests | Playwright + TypeScript, Page Object Model | Sign-in, application detail, credit results |
| API tests | Playwright `request` fixture | Auth (positive, negative, token), applications (shape, ownership, validation) |
| Database validation | SQL assertions on API and UI results | Stored values, defaults, row counts |
| Integration tests | Mock bureau → database → UI | Score rules, OFAC hit never auto-approves, bureau timeout |
| Parallel runs and reporting | Tags, sharding, HTML report, traces | `@smoke` subset, two-shard split, screenshots and traces on failure |
| CI | GitHub Actions, Jenkins (Docker) | Smoke on pull requests, full suite on push and nightly |
| Load testing | JMeter (non-GUI, HTML dashboard) | Sign-in and applications list, 20 virtual users |
| Test management | Azure DevOps Boards, Azure DevOps MCP | Planned |

## Getting started

Requirements: Docker Desktop and Node.js 22+. Playwright needs Chromium, installed below.

```bash
# 1. Start the system under test (database, mock bureau, app)
docker compose up --build -d

# 2. Check it is up
curl localhost:3000/health        # app
curl localhost:3000/health/db     # app can reach PostgreSQL
curl localhost:3001/health        # mock credit bureau

# 3. Install the test dependencies (from tests/)
cd tests
npm ci
npx playwright install --with-deps chromium

# 4. Run the tests
npm test                  # full suite
npm run test:smoke        # @smoke tests only
npm run test:report       # open the HTML report
```

Ports: app `3000`, mock bureau `3001`, PostgreSQL `5433` on the host (`5432` inside Docker). The database user and name are both `northwind`.

Stop the stack with `docker compose down`, or `docker compose down -v` to reset the database. Seed data loads only when the database volume is created. For an existing volume, load the seed files by hand (see `db/init/03-bureau-profiles.sql`).

### Demo accounts

Every demo customer signs in with `<firstname>@mail.com` and the password `Test1234`. Examples: `alex@mail.com` (several loans), `priya@mail.com` (one approved loan). The bureau test customers (`olive`, `marcus`, `ruth`, `tomas`, `ines`) each trigger a different credit outcome.

## Load test

```bash
./tests/load/run-load.sh                                  # 20 users, 5 loops
THREADS=50 RAMPUP=30 LOOPS=10 ./tests/load/run-load.sh    # heavier run
```

Requires JMeter (`brew install jmeter`). The dashboard is written to `tests/load/results/report/index.html`.

## CI

- `.github/workflows/tests.yml` (GitHub Actions): starts the stack, runs the smoke set on pull requests, runs the full suite on push to `main` and every night, and uploads the HTML report and failure traces.
- `Jenkinsfile` (Jenkins): the same flow for a Jenkins agent with Docker and Node.js 22. Nightly runs use the full suite.

## Project layout

```
app/              demo application (Express, server-rendered pages and a JSON API)
mock-bureau/      mock credit bureau with test profiles
db/init/          schema and seed data (run once, on an empty database volume)
tests/            Playwright suite: specs, page objects, API and database helpers, fixtures
tests/load/       JMeter test plan, test data and run script
.github/          GitHub Actions workflow
.claude/          Claude Code subagents and a Bash guard hook
```

## Licence

To be decided before the first public release.
