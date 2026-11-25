require('dotenv').config({ quiet: true });
const app = require('./app');
const { initializeDatabase, closeDatabase } = require('./config/database');
const cache = require('./services/cache');

async function start() {
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes.');
  }
  if (process.env.TRUST_PROXY && !/^[0-9]$/.test(process.env.TRUST_PROXY)) throw new Error('Invalid TRUST_PROXY hop count.');
  if (!process.env.DB_PASSWORD) throw new Error('DB_PASSWORD is required.');
  await initializeDatabase();
  cache.start();
  const port = Number(process.env.PORT || 3000);
  const server = app.listen(port, '0.0.0.0', () => console.log(JSON.stringify({ event: 'listening', port })));
  server.on('error', (error) => {
    console.error(JSON.stringify({ event: 'listen_error', code: error.code }));
    process.exit(1);
  });

  function shutdown() {
    const timer = setTimeout(() => process.exit(1), 8500);
    timer.unref();
    server.close(async () => {
      cache.close();
      await closeDatabase();
      clearTimeout(timer);
    });
  }

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

start().catch((error) => {
  console.error(JSON.stringify({ event: 'startup_failure', code: error.code, message: error.code ? undefined : error.message }));
  process.exit(1);
});
