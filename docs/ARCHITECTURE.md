# GestorIQ architecture

GestorIQ tracks a product catalog, supplier relationships and auditable stock balances. The React application uses same-origin API requests under Docker Compose. Nginx serves the built SPA and reverse-proxies API traffic. Express routes enforce authentication and roles before controllers call services. SQL access is pooled and parameterized.

## Local system

```mermaid
flowchart LR
    User["Inventory operator"] --> Browser["Browser · React SPA"]
    Browser -->|"HTTP on 127.0.0.1:8080"| Nginx["Nginx · static assets and reverse proxy"]
    Nginx -->|"/api, /health, /ready"| Express["Express API"]
    subgraph Private["Private Compose application network"]
      Express -->|"Pooled SQL"| Postgres[("PostgreSQL · named volume")]
      Express -.->|"Optional report cache"| Redis[("Redis · in-memory cache")]
    end
```

The frontend is built in the Nginx image. Host traffic reaches only Nginx, bound to loopback. The API service is stateless. PostgreSQL stores accounts, catalog data, balances, movement history and migration versions in the existing named volume. Redis can restart or be disabled without affecting PostgreSQL writes. The version used for each cache lookup is read from PostgreSQL.

## Request and transaction flow

```mermaid
sequenceDiagram
    actor Staff
    participant UI as React
    participant API as Express
    participant DB as PostgreSQL
    Staff->>UI: Enter product, type, quantity and reason
    UI->>API: POST movement with Bearer token and request key
    API->>DB: Look up current user role and token version
    API->>API: Check write role and validate inputs
    API->>DB: BEGIN and lock product row FOR UPDATE
    API->>DB: Check idempotency key and calculate authoritative balance
    alt Valid and new movement
        API->>DB: Update balance and advance report cache revision
        API->>DB: Insert movement and COMMIT
        API-->>UI: Return movement and updated balance
    else Insufficient stock or failure
        API->>DB: ROLLBACK
        API-->>UI: Return a JSON error
    else Exact retry
        API->>DB: Read and return the recorded movement
        API-->>UI: Return prior movement and balance
    end
```

## CI and future release

```mermaid
flowchart LR
    GitHub["GitHub PR or main branch"] --> Checks["Dependency install · lint · audits · unit tests"]
    Checks --> Build["Vite production build"]
    Build --> Docker["Compose build and readiness"]
    Docker --> Tests["API · Redis · Playwright checks"]
    GitHub --> Terraform["Terraform fmt · init without backend · validate"]
    Tests -.-> Release["Future authorized manual release"]
    Terraform -.-> Release
```

See the [database design](DATABASE.md), [API contract](API_REFERENCE.md), and [Google Cloud proposal](GCP_DEPLOYMENT.md).
