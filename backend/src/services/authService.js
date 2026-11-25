const jwt = require('jsonwebtoken');
const { query } = require('../config/database');
const { verifyPassword } = require('../utils/password');
const { body, email } = require('../utils/validation');
const { failure } = require('../utils/http');
const userService = require('./userService');

const issuer = 'gestoriq';
const dummyHash = '220000:' + '0'.repeat(32) + ':' + '0'.repeat(128);

async function login(payload) {
  body(payload);
  const address = email(payload.email);
  if (typeof payload.senha !== 'string' || !payload.senha || payload.senha.length > 128) {
    throw failure(400, 'Informe uma senha válida.');
  }
  const { rows } = await query('SELECT id, nome, email, role, senha_hash, auth_version FROM usuarios WHERE email = $1', [address]);
  const user = rows[0];
  const valid = await verifyPassword(payload.senha, user?.senha_hash || dummyHash);
  if (!user || !valid) throw failure(401, 'Credenciais inválidas.');

  const token = jwt.sign({ version: user.auth_version }, process.env.JWT_SECRET, {
    algorithm: 'HS256', subject: String(user.id), expiresIn: '8h', issuer,
  });
  return { token, user: { id: user.id, nome: user.nome, email: user.email, role: user.role } };
}

function register(payload) {
  if (process.env.ALLOW_REGISTRATION !== 'true') throw failure(403, 'Cadastro público desativado.');
  return userService.create(payload, false);
}

module.exports = { login, register, issuer };
