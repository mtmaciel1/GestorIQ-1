const { transaction } = require('../config/database');
const { record } = require('./movementService');
const { failure } = require('../utils/http');

const categories = ['Informática', 'Periféricos', 'Armazenamento', 'Redes', 'Acessórios'];
const suppliers = [
  ['Tech Solutions Brasil', '11.222.333/0001-44', 'contato@example.com'],
  ['Distribuição TI', '22.333.444/0001-55', 'vendas@example.com'],
  ['Hardware Inovador', '77.888.999/0001-00', 'equipe@example.com'],
  ['Conecta Equipamentos', '88.100.200/0001-15', 'contato@example.org'],
];
const products = [
  ['NT-101', 'Notebook Dell Inspiron 15', 0, '2780.00', '3499.90', 32, 8],
  ['NT-102', 'Notebook Lenovo IdeaPad', 0, '1820.00', '2299.90', 17, 6],
  ['PR-201', 'Mouse Logitech MX Master', 1, '275.00', '399.90', 6, 10],
  ['PR-202', 'Teclado Mecânico Gamer', 1, '155.00', '249.90', 46, 12],
  ['PR-203', 'Webcam Logitech C920', 1, '348.00', '449.90', 0, 5],
  ['AR-301', 'SSD Samsung 870 EVO 1 TB', 2, '295.00', '379.90', 58, 15],
  ['AR-302', 'SSD Kingston NV1 500 GB', 2, '190.00', '249.90', 10, 9],
  ['AR-303', 'Pendrive SanDisk 64 GB', 2, '39.00', '59.90', 152, 20],
  ['RE-401', 'Roteador ASUS Wi-Fi 6', 3, '419.00', '599.90', 4, 6],
  ['RE-402', 'Switch TP-Link 24 portas', 3, '356.00', '499.90', 23, 8],
  ['AC-501', 'Hub USB 7 portas', 4, '82.00', '129.90', 0, 10],
  ['AC-502', 'Cabo HDMI 2.1 de 3 m', 4, '43.00', '79.90', 102, 20],
  ['AC-503', 'Adaptador HDMI para VGA', 4, '35.00', '69.90', 65, 12],
  ['AC-504', 'Cabo USB-C de 1 m', 4, '25.00', '49.90', 130, 20],
];

async function seed() {
  if (process.env.ALLOW_DEMO_SEED !== 'true') throw failure(403, 'Enable ALLOW_DEMO_SEED only for a demo database.');
  await transaction(async (client) => {
    const run = client.query.bind(client);
    await run('SELECT pg_advisory_xact_lock(371962603)');
    const admin = (await run("SELECT id FROM usuarios WHERE email = $1 AND role = 'admin' FOR KEY SHARE", [process.env.ADMIN_EMAIL])).rows[0];
    if (!admin) throw failure(400, 'Run seed-admin before seeding demo stock.');
    const categoryIds = [];
    for (const name of categories) {
      await run('INSERT INTO categorias (nome) VALUES ($1) ON CONFLICT (nome) DO NOTHING', [name]);
      categoryIds.push((await run('SELECT id FROM categorias WHERE nome = $1', [name])).rows[0].id);
    }
    const supplierIds = [];
    for (const supplier of suppliers) {
      await run('INSERT INTO fornecedores (nome, cnpj, email) VALUES ($1,$2,$3) ON CONFLICT (cnpj) DO NOTHING', supplier);
      supplierIds.push((await run('SELECT id FROM fornecedores WHERE cnpj = $1', [supplier[1]])).rows[0].id);
    }
    for (const [code, name, category, cost, price, stock, minimum] of products) {
      const { rows: [product] } = await run(`INSERT INTO produtos
        (sku, nome, categoria_id, custo_unitario, preco, estoque_minimo) VALUES ($1,$2,$3,$4,$5,$6)
        ON CONFLICT (upper(sku)) DO NOTHING RETURNING *`, ['DEMO-' + code, name, categoryIds[category], cost, price, minimum]);
      if (!product) continue;
      await run('INSERT INTO produto_fornecedor (produto_id, fornecedor_id) VALUES ($1,$2)', [product.id, supplierIds[category % supplierIds.length]]);
      if (stock) await record(run, product, admin.id, { tipo: 'entrada', quantidade: stock, motivo: 'Saldo inicial de demonstração' });
    }
  });
}

module.exports = { seed };
