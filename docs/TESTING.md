# Testing GestorIQ

## Static checks and unit tests

Run from the repository root with Node.js 24.

```bash
npm ci --prefix backend
npm ci --prefix frontend
npm run lint --prefix backend
npm run lint --prefix frontend
npm test --prefix backend
npm run build --prefix frontend
npm audit --prefix backend --audit-level=moderate
npm audit --prefix frontend --audit-level=moderate
```

The unit suite covers exact-money input, integer limits, dates, pagination, movement calculations, role checks and old and new password hashes.

## Disposable local integration environment

Create a private `.qa/compose.env` with `GESTORIQ_ENV_FILE=.qa/compose.env`, `HTTP_PORT=18769`, `DB_NAME=gestoriq_test`, `DB_USER=postgres`, and independently generated values for `DB_PASSWORD`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. Set `ALLOW_DEMO_SEED=true` for these tests. The example below uses Bash. In PowerShell, set `$env:TEST_API_URL='http://127.0.0.1:18769'` before running the Node test commands.

```bash
export TEST_API_URL=http://127.0.0.1:18769
docker compose --env-file .qa/compose.env -p gestoriq-ci config --quiet
docker compose --env-file .qa/compose.env -p gestoriq-ci up --build --wait
docker compose --env-file .qa/compose.env -p gestoriq-ci exec -T app node command.js seed-admin
docker compose --env-file .qa/compose.env -p gestoriq-ci exec -T app node command.js seed
node --env-file=.qa/compose.env --test backend/test/integration.test.js
docker run --rm --network gestoriq-ci_app-network -e TEST_REDIS_URL=redis://redis:6379 \
  --mount "type=bind,source=$PWD/backend/test,target=/app/test,readonly" \
  gestoriq-ci-app node --test test/cache.test.js
docker compose --env-file .qa/compose.env -p gestoriq-ci exec -T postgres createdb -U postgres gestoriq_legacy_test
docker run --rm --network gestoriq-ci_app-network --env-file .qa/compose.env \
  -e DB_NAME=gestoriq_legacy_test -e DB_HOST=postgres \
  --mount "type=bind,source=$PWD/backend/test,target=/app/test,readonly" \
  gestoriq-ci-app node --test test/migration.test.js
(cd frontend && npx playwright install chromium)
node --env-file=.qa/compose.env frontend/node_modules/@playwright/test/cli.js test --config frontend/playwright.config.js
```

The browser suite uses an isolated demo catalog for the responsive checks at 375, 390, 768, 1024, 1440 and 1920 px. It signs in, creates a category, a supplier and a product, changes the product, applies filters, records entries and withdrawals, verifies the dashboard and reloads the saved balance. It also checks viewer permissions and loading, empty and error recovery states. Set `PLAYWRIGHT_CHANNEL=chrome` to use installed Chrome and `CAPTURE_SCREENSHOTS=1` to write captures to `docs/screenshots/`. Use a fresh demo seed for portfolio images.

API integration includes authentication, third-party role enforcement, CRUD and search, duplicate SKU handling, supplier link rollback, movement retries, conflicting withdrawals, report invalidation and preserving history on archive. The migration test creates the original schema with synthetic rows, runs simultaneous migration attempts and verifies balance, SKU, account and relationship preservation. It also forces a ledger constraint failure after the balance update to check rollback. The Redis test checks fill, hits, TTL, expiry and fallback.

Stop a disposable test project with `docker compose --env-file .qa/compose.env -p gestoriq-ci down --volumes`. Verify the project name before using `--volumes`.

## Terraform validation

```bash
terraform -chdir=infra/terraform fmt -check -recursive
terraform -chdir=infra/terraform init -backend=false -input=false
terraform -chdir=infra/terraform validate
```

These checks work without Google Cloud credentials. They validate the infrastructure configuration and provider schema. The [CI workflow](../.github/workflows/ci.yml) runs the application and Terraform checks independently.

## Recorded local results

| Check | Result |
| --- | --- |
| npm lint, unit and audit commands above | Both linters passed. Four unit tests passed. Both npm audits reported zero vulnerabilities. |
| Vite dev server and production build | Vite started on loopback. The production build passed. Third-party modules emitted informational bundler warnings about unused client directives. |
| Compose config and startup | config --quiet passed. The final API and Nginx images built. Nginx, Express, PostgreSQL and Redis became healthy. |
| HTTP integration | Four scenarios passed. Stock 10 → 3 was confirmed. A second withdrawal of 5 failed. Two simultaneous withdrawals produced one success and one conflict. |
| Cache integration | Passed against real Redis for hits, misses, 45-second TTL, expiry and fallback. |
| Legacy migration and database rollback | Passed against a second PostgreSQL database created from the original five-table schema. Old rows and links were preserved. The balance was rolled back when ledger insertion failed. |
| Playwright on local Chrome | All three tests passed through production Nginx. Dashboard and products passed viewport checks at 375, 390, 768, 1024, 1440 and 1920 px. Five browser captures were reviewed. |
| Compose outage and recovery smoke | After stopping Redis, the same overview, catalog and movement history were served. After stopping PostgreSQL, liveness returned 200 and readiness returned 503. After restarting the services, readiness returned 200 and the stored records matched. |
| Terraform | fmt -recursive, fmt -check -recursive, init -backend=false -input=false, and validate passed using Terraform 1.13.5 and Google provider 7.46.2. Provider checksums are locked for Windows and Linux. |

The outage smoke used docker compose stop redis, docker compose stop postgres, and docker compose up --no-build --wait in a separate, seeded demo project. The production browser suite ran against the isolated test project. Screenshots came from the demo project and use only seeded catalog data. Design and overflow checks were run on Chrome. Other browser engines and an independent accessibility audit remain outside the verified results.

No cloud resources, credential-dependent plans or cloud deployments were run. The GitHub Actions workflow was parsed locally. GitHub Actions records its checks and results separately.
