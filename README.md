<h1 align="center">GestorIQ</h1>

<p align="center">Inventory management for products, suppliers, and stock operations.</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-19-149ECA">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-24-339933">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-17-336791">
  <img alt="Docker Compose" src="https://img.shields.io/badge/Docker-Compose-2496ED">
  <img alt="Terraform" src="https://img.shields.io/badge/Terraform-GCP_reference-844FBA">
</p>

GestorIQ began as a collaborative academic REST API. The application helps small inventory teams organize products, connect suppliers to SKUs, and see why a stock balance changed. The modernization adds a React workspace, an auditable stock ledger, role-based permissions, and verified local infrastructure on top of the existing Express and PostgreSQL project.

## What you can do

- Search, filter, sort, and manage products, categories, and suppliers.
- Track opening balances, entries, withdrawals, and adjustments with a responsible account, reason, and before/after balances.
- See low-stock, near-minimum, and out-of-stock indicators. Report on active inventory, movement activity, and value at acquisition cost for products with a recorded cost.
- Use administrator, operator, or viewer permissions. Administrators manage the catalog and users, operators record stock movements, and viewers consult inventory.
- Run the Portuguese interface on desktop, tablet, or mobile.

## Screenshots

The application captures use the isolated demo catalog. The repository did not include a verified GestorIQ logo or palette. The screenshots and banner use a temporary wordmark and palette.

| Dashboard | Product catalog |
| --- | --- |
| [![GestorIQ dashboard](docs/screenshots/dashboard.png)](docs/screenshots/dashboard.png) | [![GestorIQ product catalog](docs/screenshots/products.png)](docs/screenshots/products.png) |

[Sign-in screen](docs/screenshots/login.png) · [Mobile dashboard](docs/screenshots/dashboard-mobile.png) · [Product editor](docs/screenshots/product-form.png)

## Stack and structure

| Layer | Implementation |
| --- | --- |
| Frontend | React, Vite, React Router, Lucide, Recharts |
| API | Node.js, Express 5, JWT, pg |
| Data | PostgreSQL 17, versioned SQL migrations and parameterized queries |
| Optional cache | Redis 7, cache-aside overview summaries |
| Local runtime | Nginx, multi-stage Docker builds and Docker Compose |
| Validation | Node test runner, Playwright, ESLint, npm audit, GitHub Actions |
| Proposed cloud runtime | Firebase Hosting, Cloud Run, Cloud SQL, Artifact Registry, Secret Manager, Cloud Monitoring and optional Memorystore |

Nginx serves the React build and proxies same-origin API traffic to Express. PostgreSQL stores the catalog, the many-to-many product/supplier relationship, accounts, and movement history. Stock transactions lock the affected product row and commit balance and ledger together. Redis caches the shared overview for 45 seconds and stays outside the stock write path. See the [local system and transaction diagrams](docs/ARCHITECTURE.md), [database ERD](docs/DATABASE.md), and [API reference](docs/API_REFERENCE.md).

## Run with Docker Compose

Install Docker Desktop or Docker Engine with Compose. Copy `backend/.env.example` to `backend/.env`. On PowerShell use `Copy-Item backend/.env.example backend/.env`. Fill in a PostgreSQL password, a unique JWT secret of at least 32 bytes, an administrator email, and a strong administrator password of at least 12 characters.

```bash
docker compose --env-file backend/.env up --build --wait
docker compose --env-file backend/.env exec app node command.js seed-admin
```

Open `http://127.0.0.1:8080`. If you set `HTTP_PORT`, use the configured value. Probe paths are `/health` and `/ready`. Interactive Swagger for the original routes is available locally at `/api-docs`. The current contract is in the [API reference](docs/API_REFERENCE.md).

For a disposable demo database, set `ALLOW_DEMO_SEED=true` before starting Compose and run `docker compose --env-file backend/.env exec app node command.js seed` after the administrator is created. This command is idempotent for the demo SKUs. A fresh run without demo data starts with an empty catalog.

Existing Compose instances should keep the same project name, volume, database name, user, and password. A PostgreSQL volume retains its original credentials. Back up existing records, migrate a restored copy first, then bootstrap a dedicated admin or explicitly promote a trusted existing account with `node command.js seed-admin --promote-existing` inside the application container. That option resets the selected account’s password. Use `docker compose --env-file backend/.env down` to stop the local stack while retaining the database volume.

### Local development

With a disposable PostgreSQL instance listening locally, fill `backend/.env` with its connection settings and bootstrap identities. Redis is optional.

```bash
npm ci --prefix backend
npm ci --prefix frontend
cd backend
node command.js migrate
node command.js seed-admin
npm run dev
```

From the repository root in another terminal, run `npm run dev --prefix frontend` and use the URL printed by Vite. The dev server proxies `/api` to the API on port 3000 by default. Override the target using `API_PROXY_TARGET`.

### Environment variables

| Variables | Use |
| --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | PostgreSQL connection. Compose sets the internal host/port and uses the same credentials for both services. |
| `DB_SYNC`, `DB_POOL_MAX`, `INSTANCE_CONNECTION_NAME` | Auto-migration switch, connection pool limit, and future Cloud SQL private connector. |
| `JWT_SECRET`, `ALLOW_REGISTRATION` | Signing secret and optional viewer-only registration, disabled by default. |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ALLOW_DEMO_SEED` | Explicit setup commands. Remove the bootstrap password from the environment after initialization. |
| `PORT`, `HTTP_PORT`, `WEB_ORIGIN`, `TRUST_PROXY`, `API_DOCS` | API listener, local Nginx host port, exact cross-origin frontend URL, trusted proxy hops and Swagger visibility. |
| `REDIS_URL`, `REDIS_HOST`, `REDIS_PORT`, `REDIS_NAMESPACE` | Optional Redis connection and cache prefix. |
| `VITE_API_ORIGIN`, `API_PROXY_TARGET` | Separate production API origin and local Vite proxy target. |

## Security and testing

Express validates writes and enforces database-backed permissions. Passwords use salted asynchronous PBKDF2. The API checks JWT expiry and invalidates sessions when account passwords change. PostgreSQL rejects invalid balances and referential conflicts. Compose publishes only the loopback web port. The [engineering audit](docs/ENGINEERING_AUDIT.md) records the tracked legacy database snapshot and the recommended credential rotation.

Run the [verification commands](docs/TESTING.md) for lint, unit tests, API and Redis integration, Vite production build, browser tests, and Terraform validation. [GitHub Actions](.github/workflows/ci.yml) describes local-style CI checks for future pushes and pull requests.

## Cloud reference and status

GestorIQ’s Google Cloud infrastructure is defined as code for future deployment. Cloud resources have not been provisioned due to cost considerations. The application has been validated in an isolated local containerized environment.

The proposed frontend uses Firebase Hosting, and the API runs on Cloud Run with private access to Cloud SQL. Terraform defines separate development and production inputs. Firebase Hosting is configured separately through `firebase.json`. Start with the [GCP diagrams and manual release guide](docs/GCP_DEPLOYMENT.md), then review the [Terraform entry point](infra/terraform/README.md). The cloud runbook includes IAM, secret management, backups, monitoring, and cost considerations.

Roadmap priorities are original branding, tracked database snapshot remediation with the owner, and an authorized cloud rehearsal with backup restoration and connectivity checks. See the [portfolio demo](docs/PORTFOLIO_VISUAL_PROMPTS.md) for a short walkthrough and the [engineering report](docs/ENGINEERING_REPORT.md) for verified results and release prerequisites.

## Contributors and credits

The original project was developed by **Nicolas de Jesus Silva (Tech Lead)**, João Pedro Paulino Ferreira, Matheus Maciel de Paula, Renan Dias, and Yuri Sanches. The modernization is a subsequent portfolio phase. Git history records the original collaboration and contributor attribution.
