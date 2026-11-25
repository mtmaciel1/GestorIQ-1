const { readdir, readFile } = require('node:fs/promises');
const path = require('node:path');
const { Pool } = require('pg');
const { Connector, IpAddressTypes } = require('@google-cloud/cloud-sql-connector');

let connector;
let poolPromise;

async function openPool() {
  const instanceConnectionName = process.env.INSTANCE_CONNECTION_NAME;
  let connection = { host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 5432) };
  if (instanceConnectionName) {
    connector ||= new Connector();
    connection = await connector.getOptions({ instanceConnectionName, ipType: IpAddressTypes.PRIVATE });
  }
  const pool = new Pool({
    ...connection,
    database: process.env.DB_NAME || 'gestoriq',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    max: Number(process.env.DB_POOL_MAX || 8),
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    options: '-c timezone=UTC',
  });
  pool.on('error', (error) => console.error(JSON.stringify({ event: 'db_pool_error', code: error.code })));
  return pool;
}

function getPool() {
  poolPromise ||= openPool().catch((error) => {
    poolPromise = undefined;
    throw error;
  });
  return poolPromise;
}

async function closeDatabase() {
  try {
    if (poolPromise) await (await poolPromise).end();
  } finally {
    connector?.close();
  }
}

async function query(sql, params) {
  return (await getPool()).query(sql, params);
}

async function transaction(work) {
  const client = await (await getPool()).connect();
  let rollbackError;
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch (failure) { rollbackError = failure; }
    throw error;
  } finally {
    client.release(rollbackError);
  }
}

async function migrate() {
  const directory = path.join(__dirname, 'migrations');
  const files = (await readdir(directory)).filter((file) => /^\d+_.+\.sql$/.test(file)).sort();
  await transaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(371962601)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const { rows } = await client.query('SELECT version FROM schema_migrations');
    const applied = new Set(rows.map(({ version }) => version));
    for (const file of files) {
      if (applied.has(file)) continue;
      await client.query(await readFile(path.join(directory, file), 'utf8'));
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
    }
  });
}

async function initializeDatabase() {
  if (process.env.DB_SYNC !== 'false') await migrate();
}

module.exports = { closeDatabase, query, transaction, migrate, initializeDatabase };
