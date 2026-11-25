const jwt = require('jsonwebtoken');
const { query } = require('../config/database');
const { issuer } = require('../services/authService');
const { failure, parseId } = require('../utils/http');

async function authenticate(req, res, next) {
  const match = /^Bearer ([^ ]+)$/.exec(req.get('authorization') || '');
  if (!match) throw failure(401, 'Token ausente.');
  let token;
  let id;
  try {
    token = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'], issuer });
    id = parseId(token.sub);
  } catch {
    throw failure(401, 'Sessão inválida ou expirada.');
  }

  const { rows } = await query('SELECT id, nome, email, role, auth_version FROM usuarios WHERE id = $1', [id]);
  const user = rows[0];
  if (!user || user.auth_version !== token.version) throw failure(401, 'Sessão inválida ou expirada.');
  req.user = { id: user.id, nome: user.nome, email: user.email, role: user.role };
  next();
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) throw failure(403, 'Seu perfil não permite esta operação.');
    next();
  };
}

module.exports = { authenticate, authorize };
