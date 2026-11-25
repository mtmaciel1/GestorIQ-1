ALTER TABLE catalog_revision ADD COLUMN epoch uuid NOT NULL DEFAULT gen_random_uuid();
CREATE TRIGGER categoria_nome_revision AFTER UPDATE OF nome ON categorias
  FOR EACH STATEMENT EXECUTE FUNCTION bump_catalog_revision();

ALTER TABLE movimentacoes ADD COLUMN request_key uuid;
CREATE UNIQUE INDEX movimentacoes_request_key ON movimentacoes (usuario_id, request_key)
  WHERE request_key IS NOT NULL;
