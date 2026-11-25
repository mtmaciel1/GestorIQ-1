const { query } = require('../config/database');
const { range } = require('../utils/validation');
const { cached } = require('./cache');
const { stockCondition } = require('./productService');

async function overview() {
  const { epoch, revision } = (await query('SELECT epoch, revision FROM catalog_revision')).rows[0];
  return cached(`gestoriq:v1:${process.env.REDIS_NAMESPACE || 'default'}:overview:${epoch}:${revision}`, async () => {
    const { rows } = await query(`WITH catalog AS (
      SELECT count(*)::int AS produtos, coalesce(sum(quantidade_estoque), 0)::text AS unidades,
        count(*) FILTER (WHERE ${stockCondition.low})::int AS baixo,
        count(*) FILTER (WHERE ${stockCondition.out})::int AS esgotado,
        count(*) FILTER (WHERE ${stockCondition.near})::int AS proximo,
        sum(quantidade_estoque * custo_unitario)::text AS valor_custo,
        count(custo_unitario)::int AS produtos_com_custo
      FROM produtos WHERE ativo
    )
    SELECT catalog.*, (SELECT count(*)::int FROM fornecedores) AS fornecedores,
      (SELECT coalesce(jsonb_agg(t), '[]') FROM (
        SELECT c.nome, count(*)::int AS produtos, sum(p.quantidade_estoque)::text AS unidades
        FROM produtos p JOIN categorias c ON c.id = p.categoria_id WHERE p.ativo
        GROUP BY c.id ORDER BY sum(p.quantidade_estoque) DESC, c.nome
      ) t) AS categorias,
      (SELECT coalesce(jsonb_agg(t), '[]') FROM (
        SELECT id, sku, nome, quantidade_estoque, estoque_minimo FROM produtos
        WHERE ativo AND quantidade_estoque <= estoque_minimo ORDER BY quantidade_estoque, nome, id LIMIT 8
      ) t) AS alertas,
      (SELECT coalesce(jsonb_agg(t), '[]') FROM (
        SELECT id, sku, nome, quantidade_estoque FROM produtos WHERE ativo
        ORDER BY quantidade_estoque DESC, nome, id LIMIT 8
      ) t) AS maiores_estoques
    FROM catalog`);
    return rows[0];
  });
}

async function activity(filter) {
  const [from, to] = range(filter);
  const { rows } = await query(`WITH dates AS (
      SELECT coalesce($1::date, coalesce($2::date, CURRENT_DATE) - 13) AS start_date,
             coalesce($2::date, CURRENT_DATE) AS end_date
    ), buckets AS (
      SELECT generate_series(greatest(start_date, end_date - 365), end_date, interval '1 day') AS day FROM dates
    ), totals AS (
      SELECT created_at::date AS day, sum(quantidade) FILTER (WHERE tipo = 'entrada') AS entradas,
        sum(quantidade) FILTER (WHERE tipo = 'saida') AS saidas, count(*) FILTER (WHERE tipo = 'ajuste') AS ajustes
      FROM movimentacoes, dates WHERE created_at >= greatest(start_date, end_date - 365)
        AND created_at < end_date + 1 GROUP BY created_at::date
    )
    SELECT to_char(buckets.day, 'YYYY-MM-DD') AS dia, coalesce(entradas, 0)::text AS entradas,
      coalesce(saidas, 0)::text AS saidas, coalesce(ajustes, 0)::text AS ajustes FROM buckets
      LEFT JOIN totals ON totals.day = buckets.day::date ORDER BY buckets.day`, [from, to]);
  return rows;
}

module.exports = { overview, activity };
