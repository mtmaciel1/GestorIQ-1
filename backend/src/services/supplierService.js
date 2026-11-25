const { createCrudService } = require('./crudService');
const { query, transaction } = require('../config/database');
const { failure } = require('../utils/http');
const { text, email } = require('../utils/validation');

const suppliers = createCrudService({
  table: 'fornecedores',
  fields: ['nome', 'cnpj', 'telefone', 'email'],
  rules: {
    nome: (v) => text(v, 'Nome', 160), cnpj: (v) => text(v, 'CNPJ', 24),
    telefone: (v) => text(v, 'Telefone', 40, true), email: (v) => email(v, true),
  },
  required: ['nome', 'cnpj'],
  search: ['nome', 'cnpj', 'email'],
  extra: '(SELECT count(*)::int FROM produto_fornecedor WHERE fornecedor_id = fornecedores.id) AS total_produtos',
  sorts: { nome: 'nome' },
});

async function listProducts(id) {
  await suppliers.getById(id);
  const { rows } = await query(`SELECT p.id, p.sku, p.nome, p.ativo
    FROM produtos p JOIN produto_fornecedor pf ON p.id = pf.produto_id
    WHERE pf.fornecedor_id = $1 ORDER BY p.nome, p.id`, [id]);
  return rows;
}

async function remove(id) {
  await transaction(async (client) => {
    const run = client.query.bind(client);
    await run('SELECT revision FROM catalog_revision FOR UPDATE');
    await run('SELECT id FROM fornecedores WHERE id = $1 FOR UPDATE', [id]);
    if ((await run('SELECT 1 FROM produto_fornecedor WHERE fornecedor_id = $1 LIMIT 1', [id])).rowCount) {
      throw failure(409, 'Remova os vínculos com produtos antes de excluir o fornecedor.');
    }
    await suppliers.remove(id, run);
  });
}

module.exports = { ...suppliers, listProducts, remove };
