const assert = require('node:assert/strict');
const test = require('node:test');
const { pbkdf2Sync } = require('node:crypto');
const { money, quantity, range, page } = require('../src/utils/validation');
const { hashPassword, verifyPassword } = require('../src/utils/password');
const { calculateStock } = require('../src/services/movementService');
const { authorize } = require('../src/middlewares/auth');

test('money, quantity, date and pagination validation', () => {
  assert.equal(money('1234.50', 'Custo'), '1234.50');
  assert.equal(money('', 'Custo', true), null);
  for (const value of ['0.001', '-1', '1e3', '10000000000.00', NaN, null]) assert.throws(() => money(value, 'Custo'));
  for (const value of ['', [], true, '1.5', -4, 2147483648]) assert.throws(() => quantity(value, 'Saldo'));
  assert.equal(quantity('0', 'Saldo'), 0);
  assert.deepEqual(range({ from: '2024-02-29', to: '2024-02-29' }), ['2024-02-29', '2024-02-29']);
  assert.throws(() => range({ from: '2025-02-29' }));
  assert.throws(() => range({ from: '2025-05-02', to: '2025-05-01' }));
  assert.deepEqual(page({ page: '3', limit: '10' }), { page: 3, limit: 10, offset: 20 });
  assert.throws(() => page({ limit: '101' }));
});

test('stock rules enforce whole units and the PostgreSQL integer range', () => {
  assert.equal(calculateStock(10, 'entrada', 5), 15);
  assert.equal(calculateStock(10, 'saida', 7), 3);
  assert.equal(calculateStock(10, 'ajuste', 0), 0);
  assert.throws(() => calculateStock(3, 'saida', 5), { statusCode: 409 });
  assert.throws(() => calculateStock(2147483647, 'entrada', 1), { statusCode: 409 });
  assert.throws(() => calculateStock(3, 'entrada', 0), { statusCode: 400 });
  assert.throws(() => calculateStock(3, 'outro', 3), { statusCode: 400 });
});

test('password verifier supports old and current PBKDF2 hashes and rejects malformed records', async () => {
  const password = 'local-test-password';
  const salt = '00'.repeat(16);
  const old = '120000:' + salt + ':' + pbkdf2Sync(password, salt, 120000, 64, 'sha512').toString('hex');
  const current = await hashPassword(password);
  assert.ok(await verifyPassword(password, old));
  assert.ok(await verifyPassword(password, current));
  assert.equal(await verifyPassword('wrong', current), false);
  assert.equal(await verifyPassword(password, '120000:invalid:ffff'), false);
});

test('authorization applies declared roles', () => {
  const allow = authorize('admin', 'operator');
  let called = false;
  allow({ user: { role: 'operator' } }, {}, () => { called = true; });
  assert.ok(called);
  assert.throws(() => allow({ user: { role: 'viewer' } }, {}, () => {}), { statusCode: 403 });
});
