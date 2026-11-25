ALTER TABLE usuarios ADD COLUMN role text NOT NULL DEFAULT 'viewer'
  CHECK (role IN ('admin', 'operator', 'viewer'));

ALTER TABLE produtos ADD COLUMN sku varchar(64),
  ADD COLUMN estoque_minimo integer NOT NULL DEFAULT 0 CHECK (estoque_minimo >= 0),
  ADD COLUMN custo_unitario numeric(12,2) CHECK (custo_unitario >= 0 AND custo_unitario <> 'NaN'::numeric),
  ADD COLUMN ativo boolean NOT NULL DEFAULT true;

UPDATE produtos SET sku = 'SYS-' || id;
CREATE SEQUENCE IF NOT EXISTS produtos_sku_seq;
ALTER TABLE produtos ALTER COLUMN sku SET DEFAULT ('AUTO-' || nextval('produtos_sku_seq')),
  ALTER COLUMN sku SET NOT NULL;
CREATE UNIQUE INDEX produtos_sku_key ON produtos (upper(sku));
CREATE INDEX produtos_categoria_id_idx ON produtos (categoria_id);
CREATE INDEX produto_fornecedor_fornecedor_id_idx ON produto_fornecedor (fornecedor_id, produto_id);

CREATE TABLE movimentacoes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  produto_id integer NOT NULL REFERENCES produtos(id) ON DELETE RESTRICT,
  usuario_id integer REFERENCES usuarios(id) ON DELETE SET NULL,
  tipo text NOT NULL CHECK (tipo IN ('entrada', 'saida', 'ajuste')),
  quantidade integer NOT NULL CHECK (quantidade >= 0 AND (tipo = 'ajuste' OR quantidade > 0)),
  motivo varchar(240) NOT NULL CHECK (length(trim(motivo)) > 0),
  saldo_anterior integer NOT NULL CHECK (saldo_anterior >= 0),
  saldo_atual integer NOT NULL CHECK (saldo_atual >= 0),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  CHECK (CASE tipo
    WHEN 'entrada' THEN saldo_atual::bigint = saldo_anterior::bigint + quantidade
    WHEN 'saida' THEN saldo_atual::bigint = saldo_anterior::bigint - quantidade
    ELSE saldo_atual = quantidade END)
);
CREATE INDEX movimentacoes_created_at_idx ON movimentacoes (created_at DESC, id DESC);
CREATE INDEX movimentacoes_produto_idx ON movimentacoes (produto_id, created_at DESC, id DESC);
CREATE INDEX movimentacoes_usuario_idx ON movimentacoes (usuario_id);

CREATE TABLE catalog_revision (id boolean PRIMARY KEY DEFAULT true CHECK (id), revision bigint NOT NULL DEFAULT 0);
INSERT INTO catalog_revision DEFAULT VALUES;
CREATE FUNCTION bump_catalog_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE catalog_revision SET revision = revision + 1;
  RETURN NULL;
END
$$;
CREATE TRIGGER produtos_revision AFTER INSERT OR UPDATE OR DELETE ON produtos
  FOR EACH STATEMENT EXECUTE FUNCTION bump_catalog_revision();
CREATE TRIGGER fornecedores_revision AFTER INSERT OR DELETE ON fornecedores
  FOR EACH STATEMENT EXECUTE FUNCTION bump_catalog_revision();
