# Google Cloud deployment strategy

**Proposed production architecture — Not provisioned.**

## Service architecture

```mermaid
flowchart LR
    Person["Browser"] -->|"HTTPS SPA assets"| Firebase["Firebase Hosting"]
    Person -->|"HTTPS · JWT Bearer"| Run["Cloud Run · Express"]
    Registry["Artifact Registry"] -->|"Digest-pinned API image"| Run
    IAM["IAM · dedicated API service account"] --> Run
    IAM -->|"Cloud SQL Client"| Sql
    IAM -->|"Secret-level accessor"| Secrets["Secret Manager"]
    Secrets -->|"Versioned runtime secrets"| Run
    Run -->|"Direct VPC egress · private IP"| Sql[("Cloud SQL for PostgreSQL")]
    Run -.->|"Optional private cache"| Redis[("Memorystore for Redis")]
    Run --> Logs["Cloud Logging"]
    Run --> Monitor["Cloud Monitoring"]
    Sql --> Monitor
```

## Network topology

**Proposed production architecture — Not provisioned.**

```mermaid
flowchart LR
    subgraph Public["Public HTTPS boundary"]
      UI["Firebase Hosting service"]
      API["Cloud Run HTTPS endpoint"]
    end
    subgraph VPC["Application VPC"]
      Subnet["Regional Direct VPC egress subnet"]
      PSA["Private services access"]
    end
    subgraph Managed["Private managed service endpoints"]
      DB[("Cloud SQL private IP")]
      Cache[("Optional Redis private IP")]
    end
    Web["Authenticated browser"] --> UI
    Web -->|"Authorization header and exact CORS origin"| API
    API --> Subnet
    Subnet --> PSA
    PSA -->|"Private TCP 3307 · connector TLS"| DB
    PSA -.->|"Private TCP 6379"| Cache
    API -->|"Service account IAM over HTTPS"| Control["Cloud SQL Admin API and Secret Manager"]
```

- **Firebase Hosting** serves static Vite assets with client-side routing. The production build uses `VITE_API_ORIGIN` with the Cloud Run HTTPS origin. The API verifies an exact `WEB_ORIGIN` for browser CORS and uses the existing JWT flow. Hosting rewrites are used for SPA routes only. This avoids coupling the release to a Hosting-to-Run rewrite, regional rewrite eligibility and CDN handling for authenticated endpoints. [Firebase Hosting and Cloud Run](https://firebase.google.com/docs/hosting/cloud-run)
- **Cloud Run** runs the Node container with liveness/readiness probes, graceful shutdown, concurrency 20 and a four-instance default cap. Each revision can use up to eight database connections per instance. Budget at least 32 connections for steady state plus rollout overlap, jobs, monitoring and operator sessions. The public API uses application authentication. Confirm organization policy permits Cloud Run invoker IAM to be disabled and test proxy-hop behavior before exposing login. [Cloud Run Direct VPC egress](https://docs.cloud.google.com/run/docs/configuring/vpc-direct-vpc)
- **Cloud SQL** keeps PostgreSQL 17, ACID transactions, backups, seven days of PITR and storage growth. Terraform uses a private IP and server connector TLS. Zonal operation is the default and regional HA is an optional production setting. Review restoration time, maintenance windows, public access controls and connection headroom before deployment. [Cloud SQL connectivity from Cloud Run](https://docs.cloud.google.com/sql/docs/postgres/connect-run)
- **Networking** uses one VPC, a regional subnet and private services access. Private-range egress carries connector traffic to Cloud SQL TCP 3307 and optional Redis TCP 6379. Google APIs use authenticated HTTPS. Keep the subnet private and restrict who may attach workloads or modify firewall policy. There is no Cloud NAT or external load balancer in this design. [Cloud SQL private services access](https://docs.cloud.google.com/sql/docs/postgres/configure-private-services-access)
- **Memorystore** is disabled in both example environments. Enable it only after measuring dashboard aggregation load. Optional Basic-tier Redis is private and carries cached aggregates only. PostgreSQL remains authoritative and the application falls back if cache checks fail. Reassess private-network trust, Redis authentication and in-transit encryption before activation.
- **Secret Manager and IAM** store password and JWT versions outside Terraform state. Cloud Run gets scoped Secret Manager access and Cloud SQL Client access through a dedicated runtime account. The database runtime login receives only application grants. Use a separate database owner role for schema migrations.
- **Artifact Registry, Cloud Logging and Cloud Monitoring** store immutable API builds and provide request logs and platform metrics. The optional Terraform policy aggregates Cloud Run 5xx responses. Monitor latency, request volume, instance restarts, SQL CPU/connections/disk, backup failures and cost. Send alerts to a real verified channel. Restrict log access and retention.

## Future manual release

1. Prepare authorized, billed GCP projects for the selected environments. Configure Terraform state and review a plan with the project owner. The example variables keep the API disabled during foundation setup.
2. Build the backend image from the repository root using `docker build -f Dockerfile backend`. Push it to the configured Artifact Registry and record its digest. For authorized CI release, use GitHub OIDC and Workload Identity Federation with environment protection and a dedicated publisher identity.
3. Create the SQL owner and restricted application login over an authorized private connection. Create Secret Manager versions for the runtime password and JWT signing secret outside Terraform. Apply migrations and bootstrap the first administrator using the container CLI from a private runner or an explicitly authorized one-off job. Do not pass bootstrap passwords in CLI arguments.
4. Enable the Cloud Run API in the environment inputs with the digest, exact Hosting origin and secret version numbers. Verify startup probes, connector TLS, restricted database grants and auth/stock smoke tests.
5. Build the frontend with the Cloud Run HTTPS origin set in `VITE_API_ORIGIN`. Set up the Firebase site in the corresponding project. Run a dedicated manual Firebase Hosting release using the root `firebase.json` and the intended Firebase project alias. Verify CORS, refresh on nested routes, JWT handling, rollback and monitoring.
6. Verify a database restore before accepting real inventory. Use additive migrations and roll back the app image independently when the schema contract allows it.

For example, after migrating the schema as its owner, grant the runtime SQL account the permissions below. Substitute the configured role if it differs.

```sql
GRANT CONNECT ON DATABASE gestoriq TO gestoriq_runtime;
GRANT USAGE ON SCHEMA public TO gestoriq_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON usuarios, categorias, fornecedores, produtos, produto_fornecedor TO gestoriq_runtime;
GRANT SELECT, INSERT ON movimentacoes TO gestoriq_runtime;
GRANT SELECT ON schema_migrations TO gestoriq_runtime;
GRANT SELECT, UPDATE ON catalog_revision TO gestoriq_runtime;
GRANT USAGE ON SEQUENCE usuarios_id_seq, categorias_id_seq, fornecedores_id_seq, produtos_id_seq,
    produtos_sku_seq, movimentacoes_id_seq TO gestoriq_runtime;
```

## Cost and readiness

Cloud SQL, provisioned storage, backups and regional replicas can generate ongoing costs even with no traffic. Optional Memorystore is provisioned continuously. Cloud Run charges for usage and network traffic. Firebase Hosting, Artifact Registry storage, logs, monitoring and data transfers can generate charges. Direct VPC egress avoids a continually provisioned connector. Set budgets and alerts and cap scaling before launch.

No Google Cloud resources were provisioned. Terraform formatting, initialization without a backend and provider schema validation are local checks. Real authorization, quota, regions, TLS, restore and rollout behavior require a future authorized deployment.
