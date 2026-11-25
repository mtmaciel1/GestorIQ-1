const { createClient } = require('redis');

const url = process.env.REDIS_URL || (process.env.REDIS_HOST
  ? `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT || 6379}` : undefined);
const client = url && createClient({
  url, disableOfflineQueue: true,
  socket: { connectTimeout: 1000, reconnectStrategy: (attempt) => Math.min(100 * 2 ** attempt, 5000) },
});
let lastLog = 0;
client?.on('error', (error) => {
  if (Date.now() - lastLog > 60_000) {
    console.warn(JSON.stringify({ event: 'redis_unavailable', code: error.code }));
    lastLog = Date.now();
  }
});

function start() {
  if (client && !client.isOpen) client.connect().catch(() => {});
}

function close() {
  if (client?.isOpen) client.destroy();
}

async function command(method, ...args) {
  if (!client?.isReady) return;
  const signal = AbortSignal.timeout(150);
  return client.withCommandOptions({ abortSignal: signal })[method](...args);
}

async function cached(key, load) {
  try {
    const value = await command('get', key);
    if (value) return JSON.parse(value);
  } catch {
    // Redis is optional. PostgreSQL supplies the current snapshot.
  }
  const value = await load();
  try { await command('set', key, JSON.stringify(value), { EX: 45 }); } catch { /* bounded fallback */ }
  return value;
}

module.exports = { start, close, cached };
