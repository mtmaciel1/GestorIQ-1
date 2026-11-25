# API reference

Routes are relative to the application origin. The API accepts and returns JSON. Protected routes require `Authorization: Bearer <token>`. IDs are positive PostgreSQL integers except movement IDs, which are bigint strings. Money is returned as exact decimal text. Send decimal text for new values when possible.

| Method and path | Access | Contract |
| --- | --- | --- |
| POST /api/login or /api/auth/login | Public | `{email, senha}` → `{token, user}`. Eight-hour session. |
| GET /api/auth/me | Signed in | Current user and role. |
| POST /api/auth/register | Optional public registration | `{nome, email, senha}` creates a viewer. Disabled by default. |
| GET /api/produtos, /api/categorias, /api/fornecedores | Signed in | Lists; append /:id for details. |
| POST, PUT /api/{produtos,categorias,fornecedores} | Admin | POST collection creates; PUT /:id updates supplied fields. |
| DELETE /api/{produtos,categorias,fornecedores}/:id | Admin | Products are archived. Categories and suppliers require no linked products before deletion. |
| GET /api/produtos/:id/fornecedores, /api/fornecedores/:id/produtos | Signed in | Supplier and product relationships. |
| POST /api/produtos/:id/fornecedores | Admin | `{fornecedor_id}` adds a link. |
| DELETE /api/produtos/:id/fornecedores/:fornecedor_id | Admin | Removes a link. |
| GET /api/movimentacoes | Signed in | Paginated history with optional `from`, `to`, `tipo`, `produto_id`. |
| POST /api/movimentacoes | Admin, operator | `{produto_id, tipo, quantidade, motivo}` → movement and before/after balance. An optional UUID `Idempotency-Key` permits safe retry. |
| GET /api/relatorios/resumo | Signed in | Active catalog counts, units, alerts, category breakdown, largest stock balances and known-cost valuation. |
| GET /api/relatorios/atividade | Signed in | Daily entries, withdrawals and adjustment counts. Defaults to 14 UTC days and caps the window at 366 days. |
| GET, POST, PUT, DELETE /api/usuarios | Admin | Collection or /:id. Roles are admin, operator and viewer. |
| GET /health, /ready | Public operational probes | Process liveness and PostgreSQL schema readiness. |

For catalog and user lists, `page=1&limit=25` returns `{items,page,limit,total}` (limit ≤ 100). Calls omitting both pagination parameters retain the original array response. `q` searches names and, where relevant, SKU or supplier CNPJ/email. Sorts include `id` and `nome` across lists and `sku`, `quantidade`, `preco`, `criado` for products. `direction=asc|desc`. Product filters are `categoria_id`, `fornecedor_id`, `ativo=true|false` and `estoque=out|low|near|healthy`.

Products require `nome`, `preco`, and `categoria_id`. Optional fields are `sku`, `descricao`, `estoque_minimo`, `custo_unitario`, `ativo`, and `fornecedor_ids` (replaces all links atomically). `quantidade_estoque` is accepted on creation to record an opening movement. Subsequent stock changes go to the movement endpoint. `entrada` and `saida` require positive whole units. `ajuste` sets an absolute nonnegative balance. Dates use YYYY-MM-DD and include both endpoints in UTC.

Categories accept `nome` and `descricao`. Suppliers accept `nome`, `cnpj`, `email`, and `telefone`. Users accept `nome`, `email`, `senha`, and `role` on administrator-managed requests. Passwords and hashes are omitted from responses. Changing the password expires existing sessions.

Successful reads and updates use 200, creation uses 201, and deletion uses 204. Errors use `{error}` with 400 for invalid inputs, 401 for invalid sessions or credentials, 403 for permission issues, 404 for missing records, 409 for conflicts, and 429 for rate limits.
