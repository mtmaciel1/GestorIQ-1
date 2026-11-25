const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const test = require('node:test');

const origin = process.env.TEST_API_URL;
if (!origin || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
  throw new Error('Provide TEST_API_URL and test administrator credentials for an isolated database.');
}
if (!['127.0.0.1', 'localhost'].includes(new URL(origin).hostname)) throw new Error('Use a loopback-only test deployment.');

async function request(path, { method = 'GET', body, token, key, expected = 200 } = {}) {
  const response = await fetch(origin + path, {
    method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }),
      ...(key && { 'Idempotency-Key': key }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, expected, method + ' ' + path);
  return response.status === 204 ? undefined : response.json();
}

const post = (path, body, config = {}) => request(path, { method: 'POST', body, expected: 201, ...config });
const put = (path, body, config = {}) => request(path, { method: 'PUT', body, ...config });
const remove = (path, config = {}) => request(path, { method: 'DELETE', expected: 204, ...config });
const login = (email, senha, expected = 200) => post('/api/auth/login', { email, senha }, { expected });

test('isolated inventory API', async (suite) => {
  const suffix = randomUUID().slice(0, 8);
  const productName = 'Integration product ' + suffix;
  let admin;
  let category;
  let supplier;
  let product;
  let operator;
  let viewer;

  await suite.test('health, login, private endpoints and account roles', async () => {
    assert.equal((await request('/health')).status, 'ok');
    assert.equal((await request('/ready')).status, 'ready');
    await request('/api/produtos', { expected: 401 });
    await request('/api/produtos', { token: 'invalid', expected: 401 });
    await login(process.env.ADMIN_EMAIL, 'incorrect-password', 401);
    admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
    assert.equal(admin.user.role, 'admin');
    assert.equal((await request('/api/auth/me', admin)).id, admin.user.id);
    await post('/api/auth/register', { role: 'admin' }, { expected: 403 });
    for (const role of ['operator', 'viewer']) {
      const email = role + '-' + suffix + '@example.test';
      const senha = randomUUID();
      const account = await post('/api/usuarios', { nome: role, email, senha, role }, admin);
      assert.equal(account.senha_hash, undefined);
      const credentials = { ...(await login(email, senha)), account };
      if (role === 'operator') operator = credentials;
      else viewer = credentials;
    }
    await request('/api/usuarios', { ...viewer, expected: 403 });
    await post('/api/categorias', { nome: 'Forbidden' }, { ...operator, expected: 403 });
    await post('/api/movimentacoes', {}, { ...viewer, expected: 403 });
  });

  await suite.test('catalog CRUD, search, relationships and rollback on invalid supplier', async () => {
    const name = 'Integration category ' + suffix;
    const supplierName = 'Integration supplier ' + suffix;
    category = await post('/api/categorias', { nome: name, descricao: 'Before edit' }, admin);
    await post('/api/categorias', { nome: name }, { ...admin, expected: 409 });
    assert.equal((await put('/api/categorias/' + category.id, { descricao: 'After edit' }, admin)).descricao, 'After edit');
    assert.equal((await request('/api/categorias?q=' + suffix, viewer)).length, 1);

    supplier = await post('/api/fornecedores', { nome: supplierName, cnpj: suffix, email: 'supplier@example.test' }, admin);
    await put('/api/fornecedores/' + supplier.id, { telefone: '112233' }, admin);
    assert.equal((await request('/api/fornecedores?q=' + suffix + '&page=1', viewer)).total, 1);
    await post('/api/fornecedores', { nome: supplierName, cnpj: suffix }, { ...admin, expected: 409 });

    const payload = { nome: productName, sku: 'TEST-' + suffix, preco: '22.00', estoque_minimo: 4,
      custo_unitario: '10.51', categoria_id: category.id, fornecedor_ids: [supplier.id], quantidade_estoque: 10 };
    await post('/api/produtos', { ...payload, fornecedor_ids: [2147483647] }, { ...admin, expected: 409 });
    assert.equal((await request('/api/produtos?q=' + suffix + '&page=1', admin)).total, 0);
    product = await post('/api/produtos', payload, admin);
    assert.equal(product.quantidade_estoque, 10);
    assert.equal(product.custo_unitario, '10.51');
    await post('/api/produtos', { ...payload, sku: payload.sku.toUpperCase() }, { ...admin, expected: 409 });
    await post('/api/produtos', { ...payload, preco: '5.555' }, { ...admin, expected: 400 });
    await put('/api/produtos/' + product.id, { quantidade_estoque: 2 }, { ...admin, expected: 400 });
    const found = await request(`/api/produtos?q=${suffix}&page=1&fornecedor_id=${supplier.id}&estoque=healthy&sort=nome`, viewer);
    assert.equal(found.items[0].id, product.id);
    assert.equal((await request('/api/produtos/' + product.id + '/fornecedores', viewer))[0].id, supplier.id);
    assert.equal((await request('/api/fornecedores/' + supplier.id + '/produtos', viewer))[0].id, product.id);
    assert.equal((await request('/api/categorias/' + category.id, viewer)).total_produtos, 1);
    await remove('/api/categorias/' + category.id, { ...admin, expected: 409 });
    await remove('/api/fornecedores/' + supplier.id, { ...admin, expected: 409 });
    await request('/api/produtos/2147483648', { ...admin, expected: 400 });
    await request('/api/produtos/2147483647', { ...admin, expected: 404 });
  });

  await suite.test('atomic stock changes, insufficient withdrawals, safe retries and concurrency', async () => {
    const inventory = '/api/movimentacoes';
    const balance = () => request('/api/produtos/' + product.id, viewer);
    const history = () => request(inventory + '?produto_id=' + product.id, viewer);
    const move = (tipo, quantidade, expected = 201, key) => post(inventory,
      { produto_id: product.id, tipo, quantidade, motivo: 'Integration operation' }, { ...operator, expected, key });

    const key = randomUUID();
    const accepted = await move('saida', 7, 201, key);
    assert.equal(accepted.saldo_atual, 3);
    assert.equal((await move('saida', 7, 201, key)).id, accepted.id);
    await move('saida', 5, 409);
    await move('entrada', '1.2', 400);
    assert.equal((await balance()).quantidade_estoque, 3);
    assert.equal((await history()).total, 2);

    const overview = await request('/api/relatorios/resumo', viewer);
    assert.ok(overview.alertas.some((item) => item.id === product.id) || overview.baixo > 0);
    assert.deepEqual(await request('/api/relatorios/resumo', viewer), overview);
    await move('ajuste', 10);
    const responses = await Promise.all([1, 2].map(() => fetch(origin + inventory, {
      method: 'POST', headers: { Authorization: 'Bearer ' + operator.token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ produto_id: product.id, tipo: 'saida', quantidade: 7, motivo: 'Concurrent withdrawal' }),
      signal: AbortSignal.timeout(10000),
    })));
    assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
    await Promise.all(responses.map((response) => response.json()));
    assert.equal((await balance()).quantidade_estoque, 3);
    assert.equal((await history()).total, 4);
    await move('entrada', 4);
    assert.equal((await balance()).quantidade_estoque, 7);
    const updated = await request('/api/relatorios/resumo', viewer);
    assert.equal(updated.baixo, overview.baixo - 1);
    assert.equal(BigInt(updated.unidades), BigInt(overview.unidades) + 4n);
    assert.ok((await request('/api/relatorios/atividade', viewer)).some((day) => Number(day.saidas) >= 14));
    assert.equal((await request(inventory + '?produto_id=' + product.id + '&tipo=saida', viewer)).total, 2);
  });

  await suite.test('archive preserves the ledger and account changes take effect', async () => {
    const path = '/api/produtos/' + product.id;
    await remove(path, admin);
    assert.equal((await request(path, viewer)).ativo, false);
    await post('/api/movimentacoes', { produto_id: product.id, tipo: 'entrada', quantidade: 1, motivo: 'Archived' }, { ...operator, expected: 409 });
    await put(path, { fornecedor_ids: [], ativo: true }, admin);
    await remove('/api/fornecedores/' + supplier.id, admin);
    const disposable = await post('/api/categorias', { nome: 'Disposable ' + suffix }, admin);
    await remove('/api/categorias/' + disposable.id, admin);
    await put('/api/usuarios/' + operator.account.id, { role: 'viewer' }, admin);
    await post('/api/movimentacoes', {}, { ...operator, expected: 403 });
    await put('/api/usuarios/' + viewer.account.id, { senha: randomUUID() }, admin);
    await request('/api/auth/me', { ...viewer, expected: 401 });
    await remove('/api/usuarios/' + operator.account.id, admin);
    assert.equal((await request('/api/movimentacoes?produto_id=' + product.id, admin)).total, 5);
    await remove('/api/usuarios/' + admin.user.id, { ...admin, expected: 409 });
  });
});
