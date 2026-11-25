const { query, transaction } = require('../config/database');
const { hashPassword } = require('../utils/password');
const { text, email, validate } = require('../utils/validation');
const { failure } = require('../utils/http');
const { createCrudService } = require('./crudService');

const roles = ['admin', 'operator', 'viewer'];
const password = (value) => {
  if (typeof value !== 'string' || value.length < 12 || value.length > 128) {
    throw failure(400, 'A senha deve ter de 12 a 128 caracteres.');
  }
  return value;
};

const rules = {
  nome: (value) => text(value, 'Nome', 120), email, senha: password,
  role: (value) => {
    if (!roles.includes(value)) throw failure(400, 'Perfil inválido.');
    return value;
  },
};

const fields = 'id, nome, email, role, created_at, updated_at';
const users = createCrudService({
  table: 'usuarios', fields: ['nome', 'email', 'role'], search: ['nome', 'email'], sorts: { nome: 'nome' },
});

async function create(payload, allowRole = true) {
  const data = validate(payload, allowRole ? rules : { nome: rules.nome, email, senha: password }, ['nome', 'email', 'senha']);
  const result = await query(`INSERT INTO usuarios (nome, email, senha_hash, role) VALUES ($1, $2, $3, $4)
    RETURNING ${fields}`, [data.nome, data.email, await hashPassword(data.senha), data.role || 'viewer']);
  return result.rows[0];
}

async function lockAdminChanges(run, id) {
  await run('SELECT pg_advisory_xact_lock(371962602)');
  const { rows } = await run('SELECT role FROM usuarios WHERE id = $1', [id]);
  if (rows[0]?.role === 'admin') {
    const others = await run("SELECT 1 FROM usuarios WHERE role = 'admin' AND id <> $1 LIMIT 1", [id]);
    if (!others.rowCount) throw failure(409, 'Mantenha pelo menos um administrador ativo.');
  }
}

async function update(id, payload) {
  const data = validate(payload, rules);
  if (!Object.keys(data).length) throw failure(400, 'Nenhum campo válido informado.');
  if (data.senha !== undefined) {
    data.senha_hash = await hashPassword(data.senha);
    delete data.senha;
  }
  return transaction(async (client) => {
    const run = client.query.bind(client);
    if (data.role && data.role !== 'admin') await lockAdminChanges(run, id);
    const values = Object.values(data);
    const assignments = Object.keys(data).map((field, i) => `${field} = $${i + 1}`);
    if (data.senha_hash) assignments.push('auth_version = auth_version + 1');
    const { rows } = await run(`UPDATE usuarios SET ${assignments.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = $${values.push(id)} RETURNING ${fields}`, values);
    if (!rows.length) throw failure(404, 'Usuário não encontrado.');
    return rows[0];
  });
}

async function remove(id) {
  await transaction(async (client) => {
    const run = client.query.bind(client);
    await lockAdminChanges(run, id);
    await users.remove(id, run);
  });
}

async function bootstrap({ nome, email: address, senha }, promoteExisting) {
  const data = validate({ nome, email: address, senha }, rules, ['nome', 'email', 'senha']);
  return transaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(371962602)');
    const { rows } = await client.query('SELECT id, role FROM usuarios WHERE email = $1 FOR UPDATE', [data.email]);
    if (!rows.length) {
      await client.query("INSERT INTO usuarios (nome, email, senha_hash, role) VALUES ($1, $2, $3, 'admin')",
        [data.nome, data.email, await hashPassword(data.senha)]);
      return;
    }
    if (promoteExisting) {
      await client.query("UPDATE usuarios SET role = 'admin', senha_hash = $1, auth_version = auth_version + 1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
        [await hashPassword(data.senha), rows[0].id]);
      return;
    }
    if (rows[0].role !== 'admin') throw failure(409, 'A conta existe. Use --promote-existing para promovê-la e redefinir a senha.');
  });
}

module.exports = { ...users, create, update, remove, bootstrap };
