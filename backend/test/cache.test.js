const assert = require('node:assert/strict');
const test = require('node:test');
const { randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { createClient } = require('redis');

if (!process.env.TEST_REDIS_URL) throw new Error('Set TEST_REDIS_URL to an isolated Redis service.');
process.env.REDIS_URL = process.env.TEST_REDIS_URL;
const cache = require('../src/services/cache');

test('Redis caches a report, expires it and falls back when unavailable', async () => {
  const monitor = createClient({ url: process.env.TEST_REDIS_URL });
  monitor.on('error', () => {});
  await monitor.connect();
  const key = 'gestoriq:test:' + randomUUID();
  let calls = 0;
  const load = () => ++calls;
  try {
    cache.start();
    const until = Date.now() + 5000;
    while (!(await monitor.get(key)) && Date.now() < until) {
      await cache.cached(key, load);
      await delay(50);
    }
    const first = JSON.parse(await monitor.get(key));
    assert.ok(first > 0);
    assert.equal(await cache.cached(key, load), first);
    assert.equal(calls, first);
    assert.ok((await monitor.ttl(key)) > 0 && (await monitor.ttl(key)) <= 45);
    await monitor.expire(key, 1);
    await delay(1150);
    assert.equal(await cache.cached(key, load), first + 1);
    cache.close();
    assert.equal(await cache.cached(key, load), first + 2);
  } finally {
    cache.close();
    await monitor.del(key);
    monitor.destroy();
  }
});
