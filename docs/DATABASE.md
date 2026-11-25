# PostgreSQL design

## Entity relationship diagram

This describes the active schema. The original academic ERD is retained in [DER.jpeg](DER.jpeg).

```mermaid
erDiagram
  CATEGORIAS ||--o{ PRODUTOS : categorizes
  PRODUTOS ||--o{ PRODUTO_FORNECEDOR : has
  FORNECEDORES ||--o{ PRODUTO_FORNECEDOR : supplies
  PRODUTOS ||--o{ MOVIMENTACOES : records
  USUARIOS o|--o{ MOVIMENTACOES : performs

  USUARIOS {
    int id PK
    varchar nome
    varchar email UK
    text senha_hash
    text role
    int auth_version
    timestamp created_at
    timestamp updated_at
  }
  CATEGORIAS {
    int id PK
    varchar nome UK
    text descricao
    timestamp created_at
    timestamp updated_at
  }
  FORNECEDORES {
    int id PK
    varchar nome
    varchar cnpj UK
    varchar telefone
    varchar email
    timestamp created_at
    timestamp updated_at
  }
  PRODUTOS {
    int id PK
    varchar sku
    varchar nome
    text descricao
    numeric preco
    numeric custo_unitario
    int quantidade_estoque
    int estoque_minimo
    int categoria_id FK
    boolean ativo
    timestamp created_at
    timestamp updated_at
  }
  PRODUTO_FORNECEDOR {
    int produto_id PK, FK
    int fornecedor_id PK, FK
    timestamp created_at
  }
  MOVIMENTACOES {
    bigint id PK
    int produto_id FK
    int usuario_id FK
    text tipo
    int quantidade
    varchar motivo
    int saldo_anterior
    int saldo_atual
    timestamptz created_at
    uuid request_key
  }
  SCHEMA_MIGRATIONS {
    text version PK
    timestamptz applied_at
  }
  CATALOG_REVISION {
    boolean id PK
    bigint revision
    uuid epoch
  }
```

- Migrations run in a transaction with a database advisory lock. The baseline uses the original five table names and columns. Existing products get `SYS-<id>` SKUs. Existing stock remains the opening balance at migration, and historical quantities keep their original values. Existing accounts default to viewer. Promote a known existing administrator explicitly using the bootstrap CLI.
- PostgreSQL enforces case-insensitive SKU uniqueness with a functional B-tree index. API-generated `AUTO-<sequence>` identifiers are also unique. Base constraints protect unique category names, email and supplier identifiers. The join table uses a composite primary key. Category deletion uses `RESTRICT`. Supplier deletion is guarded against linked products by the API transaction. Product deletion through the API archives the record, and movements restrict physical deletion. A removed account leaves historical movements with a nullable actor.
- Monetary values use `numeric(12,2)`. PostgreSQL computes known-cost valuation and sends decimal text. The selling price is never substituted for cost. Stock and minimums are nonnegative 32-bit integers. The movement check verifies that each before/after balance agrees with its type.
- The movement service locks the product row with `FOR UPDATE`, computes balance from the locked row, and commits the ledger and balance together. The optional request UUID is scoped to the actor. Failed movements and supplier updates roll back in full.
- FK/filter indexes cover product category and supplier relationships. Movement indexes cover timestamp, product history and actor. Case-insensitive substring search scans the catalog; assess query plans before adding trigram indexes.
- The revision row changes with catalog writes in the same transaction. It is a shared write point for the small inventory workload. Revisit if concurrent writes become a measured bottleneck.

Apply a tested backup/restore procedure before touching a real database. For existing installations, use the original database name and volume. Rehearse the migrations against a restored copy and check schema versions, SKU backfill, authorization and record counts before upgrading. The tracked academic database snapshot is outside the runtime.
