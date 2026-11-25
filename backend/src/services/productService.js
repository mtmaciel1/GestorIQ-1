const { query, transaction } = require('../config/database');
const { createCrudService } = require('./crudService');
const { failure, parseId } = require('../utils/http');
const { body, text, quantity, money } = require('../utils/validation');

const stockCondition = {
  out: 'quantidade_estoque = 0',
  low: 'quantidade_estoque > 0 AND quantidade_estoque <= estoque_minimo',
  near: 'quantidade_estoque > estoque_minimo AND quantidade_estoque::numeric <= ceil(estoque_minimo * 1.2)',
  healthy: 'quantidade_estoque::numeric > ceil(estoque_minimo * 1.2)',
};

const productCrud = createCrudService({
  table: 'produtos',
  fields: ['nome', 'descricao', 'preco', 'quantidade_estoque', 'categoria_id', 'sku', 'estoque_minimo', 'custo_unitario', 'ativo'],
  rules: {
    nome: (v) => text(v, 'Nome', 160), descricao: (v) => text(v, 'Descrição', 4000, true),
    preco: (v) => money(v, 'Preço'), categoria_id: (v) => parseId(v, 'Categoria'),
    sku: (v) => {
      const sku = text(v, 'SKU', 64).toUpperCase();
      if (!/^[A-Z0-9][A-Z0-9._-]*$/.test(sku) || /^(AUTO|SYS)-\d+$/.test(sku)) {
        throw failure(400, 'Use um SKU com letras, números, pontos, hífens ou sublinhados fora dos prefixos reservados.');
      }
      return sku;
    },
    estoque_minimo: (v) => quantity(v, 'Estoque mínimo'), custo_unitario: (v) => money(v, 'Custo', true),
    ativo: (v) => {
      if (typeof v !== 'boolean') throw failure(400, 'Status inválido.');
      return v;
    },
  },
  required: ['nome', 'preco', 'categoria_id'],
  search: ['nome', 'sku'],
  extra: '(SELECT nome FROM categorias WHERE id = produtos.categoria_id) AS categoria_nome',
  sorts: { nome: 'nome', sku: 'sku', quantidade: 'quantidade_estoque', preco: 'preco', criado: 'created_at' },
  filters: {
    categoria_id: (v, p) => `categoria_id = ${p(parseId(v, 'Categoria'))}`,
    fornecedor_id: (v, p) => `EXISTS (SELECT 1 FROM produto_fornecedor pf WHERE pf.produto_id = produtos.id AND pf.fornecedor_id = ${p(parseId(v, 'Fornecedor'))})`,
    estoque: (v) => {
      if (!Object.hasOwn(stockCondition, v)) throw failure(400, 'Filtro de estoque inválido.');
      return stockCondition[v];
    },
    ativo: (v, p) => {
      if (!['true', 'false'].includes(v)) throw failure(400, 'Filtro de status inválido.');
      return `ativo = ${p(v === 'true')}`;
    },
  },
});

async function replaceSuppliers(run, id, supplierIds) {
  if (!Array.isArray(supplierIds) || supplierIds.length > 100) throw failure(400, 'Selecione até 100 fornecedores.');
  const ids = [...new Set(supplierIds.map((value) => parseId(value, 'Fornecedor')))].sort((a, b) => a - b);
  await run('DELETE FROM produto_fornecedor WHERE produto_id = $1 AND fornecedor_id <> ALL($2::int[])', [id, ids]);
  await run(`INSERT INTO produto_fornecedor (produto_id, fornecedor_id)
    SELECT $1, id FROM unnest($2::int[]) id ON CONFLICT DO NOTHING`, [id, ids]);
}

async function create(payload, user) {
  body(payload);
  const opening = quantity(payload.quantidade_estoque ?? 0, 'Estoque inicial');
  return transaction(async (client) => {
    const run = client.query.bind(client);
    const product = await productCrud.create(payload, run);
    if (payload.fornecedor_ids !== undefined) await replaceSuppliers(run, product.id, payload.fornecedor_ids);
    if (opening) {
      const { record } = require('./movementService');
      await record(run, product, user.id, { tipo: 'entrada', quantidade: opening, motivo: 'Saldo inicial' }, true);
    }
    return productCrud.getById(product.id, run);
  });
}

async function update(id, payload) {
  body(payload);
  if (Object.hasOwn(payload, 'quantidade_estoque')) throw failure(400, 'Use movimentações para alterar o estoque.');
  return transaction(async (client) => {
    const run = client.query.bind(client);
    if (payload.fornecedor_ids !== undefined && Object.keys(payload).length === 1) {
      if (!(await run('SELECT id FROM produtos WHERE id = $1 FOR UPDATE', [id])).rowCount) {
        throw failure(404, 'Registro não encontrado.');
      }
    } else {
      await productCrud.update(id, payload, run);
    }
    if (payload.fornecedor_ids !== undefined) await replaceSuppliers(run, id, payload.fornecedor_ids);
    return productCrud.getById(id, run);
  });
}

async function remove(id) {
  await productCrud.update(id, { ativo: false });
}

async function listSuppliers(productId) {
  await productCrud.getById(productId);
  const { rows } = await query(`SELECT f.id, f.nome, f.cnpj, f.telefone, f.email, f.created_at, f.updated_at
    FROM fornecedores f JOIN produto_fornecedor pf ON pf.fornecedor_id = f.id
    WHERE pf.produto_id = $1 ORDER BY f.nome, f.id`, [productId]);
  return rows;
}

async function changeSupplier(productId, supplierId, removeLink) {
  return transaction(async (client) => {
    if (!(await client.query('SELECT id FROM produtos WHERE id = $1 FOR UPDATE', [productId])).rowCount) {
      throw failure(404, 'Produto não encontrado.');
    }
    const { rows } = await client.query(removeLink
      ? 'DELETE FROM produto_fornecedor WHERE produto_id = $1 AND fornecedor_id = $2 RETURNING produto_id'
      : 'INSERT INTO produto_fornecedor (produto_id, fornecedor_id) VALUES ($1, $2) RETURNING *',
    [productId, supplierId]);
    if (!rows.length) throw failure(404, 'Associação não encontrada.');
    return rows[0];
  });
}

module.exports = {
  ...productCrud, create, update, remove, listSuppliers,
  addSupplier: (id, supplier) => changeSupplier(id, supplier, false),
  removeSupplier: (id, supplier) => changeSupplier(id, supplier, true),
  stockCondition,
};
