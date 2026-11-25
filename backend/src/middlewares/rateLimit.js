const { failure } = require('../utils/http');

function limitAuth(req, res, next) {
  const now = Date.now();
  if (now >= windowEnd) {
    clients.clear();
    windowEnd = now + 60_000;
  }
  const key = req.ip;
  const count = clients.get(key) || 0;
  if (count >= 12 || (!clients.has(key) && clients.size >= 10_000)) {
    res.set('Retry-After', String(Math.ceil((windowEnd - now) / 1000)));
    throw failure(429, 'Muitas tentativas. Aguarde antes de tentar novamente.');
  }
  clients.set(key, count + 1);
  next();
}

const clients = new Map();
let windowEnd = 0;
module.exports = limitAuth;
