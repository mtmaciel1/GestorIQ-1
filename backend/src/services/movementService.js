const { query, transaction } = require('../config/database');
const { parseId, failure } = require('../utils/http');
const { body, text, quantity, page, range } = require('../utils/validation');

const types = ['entrada', 'saida', 'ajuste'];
function movementType(value) {
  if (!types.includes(value)) throw failure(400, 'Tipo de movimentação inválido.');
  return value;
}

function calculateStock(stock, type, units) {
  if (!types.includes(type)) throw failure(400, 'Tipo de movimentação inválido.');
  const value = quantity(units, 'Quantidade', type === 'ajuste' ? 0 : 1);
  const next = type === 'entrada' ? stock + value : type === 'saida' ? stock - value : value;
  if (next < 0) throw failure(409, 'Estoque insuficiente para esta saída.');
  if (next > 2147483647) throw failure(409, 'A operação excede o limite de estoque.');
  return next;
}

async function record(run, product, userId, movement, opening = false) {
  if (!product.ativo && !opening) throw failure(409, 'O produto está inativo.');
  const next = calculateStock(product.quantidade_estoque, movement.tipo, movement.quantidade);
  await run('UPDATE produtos SET quantidade_estoque = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [next, product.id]);
  const { rows } = await run(`INSERT INTO movimentacoes
    (produto_id, usuario_id, tipo, quantidade, motivo, saldo_anterior, saldo_atual, request_key)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
  [product.id, userId, movement.tipo, movement.quantidade, movement.motivo, product.quantidade_estoque, next, movement.requestKey ?? null]);
  return rows[0];
}

async function create(payload, user, requestKey) {
  body(payload);
  const productId = parseId(payload.produto_id, 'Produto');
  const tipo = movementType(payload.tipo);
  const quantidade = quantity(payload.quantidade, 'Quantidade', tipo === 'ajuste' ? 0 : 1);
  const motivo = text(payload.motivo, 'Motivo', 240);
  if (requestKey !== undefined && !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestKey)) {
    throw failure(400, 'Idempotency-Key deve ser um UUID.');
  }
  return transaction(async (client) => {
    const run = client.query.bind(client);
    const { rows } = await run('SELECT id, ativo, quantidade_estoque FROM produtos WHERE id = $1 FOR UPDATE', [productId]);
    if (!rows.length) throw failure(404, 'Produto não encontrado.');
    if (requestKey) {
      const existing = (await run('SELECT * FROM movimentacoes WHERE usuario_id = $1 AND request_key = $2',
        [user.id, requestKey])).rows[0];
      if (existing) {
        if (existing.produto_id !== productId || existing.tipo !== tipo ||
            existing.quantidade !== quantidade || existing.motivo !== motivo) {
          throw failure(409, 'Esta chave de requisição já pertence a outra movimentação.');
        }
        return existing;
      }
    }
    return record(run, rows[0], user.id, { tipo, quantidade, motivo, requestKey });
  });
}

async function list(filter) {
  const pagination = page({ page: filter.page ?? '1', limit: filter.limit });
  const [from, to] = range(filter);
  const params = [from, to, filter.tipo === undefined ? null : movementType(filter.tipo),
    filter.produto_id === undefined ? null : parseId(filter.produto_id, 'Produto')];
  const where = `WHERE ($1::date IS NULL OR m.created_at >= $1::date)
    AND ($2::date IS NULL OR m.created_at < $2::date + 1)
    AND ($3::text IS NULL OR m.tipo = $3) AND ($4::int IS NULL OR m.produto_id = $4)`;
  const total = await query(`SELECT count(*)::int AS total FROM movimentacoes m ${where}`, params);
  const { rows } = await query(`SELECT m.*, p.nome AS produto_nome, p.sku, u.nome AS usuario_nome
    FROM movimentacoes m JOIN produtos p ON p.id = m.produto_id LEFT JOIN usuarios u ON u.id = m.usuario_id
    ${where} ORDER BY m.created_at DESC, m.id DESC LIMIT $5 OFFSET $6`,
  [...params, pagination.limit, pagination.offset]);
  return { items: rows, page: pagination.page, limit: pagination.limit, total: total.rows[0].total };
}

module.exports = { calculateStock, create, list, record };
