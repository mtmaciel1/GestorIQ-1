# GestorIQ final engineering report

## Executive summary

The original collaborative project delivered an Express API, PostgreSQL catalog and Compose infrastructure. This update retains that stack and adds a complete inventory workspace for demonstrations. Product balances now have an auditable movement ledger. The application runs behind Nginx locally, and the repository includes a validated Terraform proposal for a future Google Cloud release.

## Initial findings

The original API accepted direct stock edits, had no movement history, and treated all authenticated callers as administrators. Startup could use known defaults, and Redis was running without an application client. The tracked repository also contains an academic PostgreSQL cluster snapshot. The snapshot was not opened, imported or modified. Review any potentially exposed credentials or data before redistributing the repository. [Engineering audit](ENGINEERING_AUDIT.md)

## Backend, database and Redis

The original Express routes and controller/service structure now validate inputs, authorize admin/operator/viewer operations, map data errors to JSON responses, and provide liveness and readiness probes. Legacy unpaged list calls still return arrays. Account bootstrap is explicit, and password changes revoke existing JWT sessions.

Four migrations retain the base tables and relationships, backfill unique SKUs, add low-stock and cost fields, and introduce the movement ledger and request IDs. PostgreSQL locks the relevant product row and commits balance and history together. Reports use numeric values for acquisition cost and count only products with known cost in the valuation. Redis caches a shared overview for 45 seconds. PostgreSQL advances its cache revision in the same transaction as catalog writes. Cache downtime falls back to PostgreSQL. [Database design](DATABASE.md) · [API reference](API_REFERENCE.md)

## Frontend

The Portuguese React workspace includes sign-in, a collapsible sidebar, mobile navigation, a product search, and pages for the dashboard, products, categories, suppliers, movements, reports and administrator-only user management. Forms and tables use real API responses. Dashboards show SKU counts, units, activity, category distribution and stock alerts. The logo and palette could not be located, so the UI uses a temporary wordmark and colors. [Portfolio demo and visual prompts](PORTFOLIO_VISUAL_PROMPTS.md)

## Cloud and infrastructure as code

Terraform defines a zonal or regional Cloud SQL instance with backups and PITR, a regional Direct VPC egress subnet with private services access, Cloud Run, Artifact Registry, a dedicated IAM service account, secret references and optional monitoring alerts. Optional Memorystore is off by default. Firebase Hosting has a separate static configuration and uses the Cloud Run API origin with exact CORS. Cloud Logging and Monitoring provide platform telemetry. [GCP deployment guide](GCP_DEPLOYMENT.md) · [Terraform module](../infra/terraform/README.md)

## Verification

Local checks passed for frontend and backend linting, npm security audits, four unit tests, the production Vite and Docker builds, four HTTP integration scenarios, one Redis suite, one legacy migration/rollback suite, and three Playwright tests against the production Compose stack. Browser tests covered 375, 390, 768, 1024, 1440 and 1920 px. The concurrency test submitted two competing withdrawals against a 10-unit stock balance and confirmed only one succeeded. A separate Compose smoke test verified Redis fallback, PostgreSQL readiness during downtime, and persisted data after restart. Terraform formatting, initialization without a backend, and validation passed using Terraform 1.13.5 and the locked Google provider. [Testing commands and results](TESTING.md)

## Files and release status

| Area | Main changes |
| --- | --- |
| API and SQL | [Express entry point](../backend/src/app.js), [migrations](../backend/src/config/migrations/), [services](../backend/src/services/), [backend tests](../backend/test/) |
| UI | [React source](../frontend/src/), [Playwright tests](../frontend/e2e/), [browser captures](screenshots/) |
| Local infrastructure | [Compose](../docker-compose.yml), [API image](../Dockerfile), [Nginx image](../nginx/Dockerfile), [Nginx configuration](../nginx/nginx.conf) |
| Cloud and CI | [Terraform](../infra/terraform/), [Firebase](../firebase.json), [GitHub Actions](../.github/workflows/ci.yml) |
| Portfolio and documentation | [README](../README.md), [architecture](ARCHITECTURE.md), [demo and prompts](PORTFOLIO_VISUAL_PROMPTS.md) |

The application is ready for a local demonstration. Before a production release, resolve the tracked snapshot with the owner, rehearse upgrades and restoration on approved data, supply original branding when available, and verify Cloud Run connectivity, IAM, CORS, monitoring and backup restore in an authorized environment. Terraform checks established configuration validity. Cloud resources remain unprovisioned. GitHub Actions records its checks and results separately.
