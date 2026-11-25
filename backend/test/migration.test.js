const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const test = require('node:test');
const { closeDatabase, query, migrate, transaction } = require('../src/config/database');
const { record } = require('../src/services/movementService');

if (process.env.DB_NAME !== 'gestoriq_legacy_test') throw new Error('Use a clean gestoriq_legacy_test database.');

test('versioned migrations preserve the original catalog, stock and relationships', async () => {
  try {
    const base = await readFile(path.join(__dirname, '../src/config/migrations/001_base.sql'), 'utf8');
    await query(base);
    const category = (await query("INSERT INTO categorias (nome) VALUES ('Legacy') RETURNING id")).rows[0].id;
    const supplier = (await query("INSERT INTO fornecedores (nome, cnpj) VALUES ('Legacy', 'legacy-cnpj') RETURNING id")).rows[0].id;
    const user = (await query("INSERT INTO usuarios (nome, email, senha_hash) VALUES ('Legacy', 'old@example.test', 'legacy-bytes') RETURNING id")).rows[0].id;
    const product = (await query(`INSERT INTO produtos (nome, preco, categoria_id, quantidade_estoque)
      VALUES ('Legacy', '99.10', $1, 10) RETURNING id`, [category])).rows[0].id;
    await query('INSERT INTO produto_fornecedor (produto_id, fornecedor_id) VALUES ($1, $2)', [product, supplier]);
    await Promise.all([migrate(), migrate()]);
    const productRow = (await query('SELECT * FROM produtos WHERE id = $1', [product])).rows[0];
    assert.equal(productRow.quantidade_estoque, 10);
    assert.equal(productRow.sku, 'SYS-' + product);
    assert.equal(productRow.custo_unitario, null);
    assert.equal(productRow.preco, '99.10');
    assert.equal((await query('SELECT 1 FROM produto_fornecedor WHERE produto_id = $1 AND fornecedor_id = $2', [product, supplier])).rowCount, 1);
    const account = (await query('SELECT role, senha_hash FROM usuarios WHERE id = $1', [user])).rows[0];
    assert.deepEqual(account, { role: 'viewer', senha_hash: 'legacy-bytes' });
    assert.equal((await query('SELECT 1 FROM movimentacoes')).rowCount, 0);
    assert.equal((await query('SELECT 1 FROM schema_migrations')).rowCount, 4);

    await assert.rejects(transaction(async (client) => {
      const run = client.query.bind(client);
      const locked = (await run('SELECT * FROM produtos WHERE id = $1 FOR UPDATE', [product])).rows[0];
      await record(run, locked, user, { tipo: 'saida', quantidade: 2, motivo: '' });
    }), { code: '23514' });
    assert.equal((await query('SELECT quantidade_estoque FROM produtos WHERE id = $1', [product])).rows[0].quantidade_estoque, 10);
    assert.equal((await query('SELECT 1 FROM movimentacoes')).rowCount, 0);
  } finally {
    await closeDatabase();
  }
});
