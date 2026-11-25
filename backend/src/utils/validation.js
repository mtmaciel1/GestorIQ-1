const { failure, parseId } = require('./http');

function body(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw failure(400, 'Envie um objeto JSON.');
  return value;
}

function text(value, field, max, optional = false) {
  if (optional && (value === null || value === '')) return null;
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw failure(400, `${field} deve conter de 1 a ${max} caracteres.`);
  }
  return value.trim();
}

function email(value, optional = false) {
  const address = text(value, 'Email', 160, optional);
  if (address !== null && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) throw failure(400, 'Email inválido.');
  return address;
}

function quantity(value, field, min = 0) {
  if (!['string', 'number'].includes(typeof value) || !/^\d+$/.test(String(value)) ||
      Number(value) < min || Number(value) > 2147483647) {
    throw failure(400, `${field} deve ser um número inteiro entre ${min} e 2147483647.`);
  }
  return Number(value);
}

function money(value, field, optional = false) {
  if (optional && (value === null || value === '')) return null;
  if (!['string', 'number'].includes(typeof value) || !/^\d{1,10}(\.\d{1,2})?$/.test(String(value))) {
    throw failure(400, `${field} deve ser um valor positivo ou zero com até duas casas decimais.`);
  }
  return String(value);
}

function validate(payload, rules, required = []) {
  body(payload);
  const data = {};
  for (const [field, check] of Object.entries(rules)) {
    if (payload[field] !== undefined || required.includes(field)) data[field] = check(payload[field]);
  }
  return data;
}

function page(filter) {
  if (filter.page === undefined && filter.limit === undefined) return null;
  const current = parseId(filter.page ?? '1', 'Página');
  const limit = parseId(filter.limit ?? '25', 'Limite');
  if (limit > 100) throw failure(400, 'O limite máximo por página é 100.');
  return { page: current, limit, offset: (current - 1) * limit };
}

const range = (filter) => {
  const params = [];
  for (const field of ['from', 'to']) {
    const value = filter[field];
    if (value === undefined) { params.push(null); continue; }
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01' ||
        !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) {
      throw failure(400, 'Data inválida. Use AAAA-MM-DD.');
    }
    params.push(value);
  }
  if (params[0] && params[1] && params[0] > params[1]) throw failure(400, 'O início do período deve preceder o fim.');
  return params;
};

module.exports = { body, text, email, quantity, money, validate, page, range };
