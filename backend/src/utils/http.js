function failure(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

function parseId(value, label = 'ID') {
  if (!['number', 'string'].includes(typeof value) || !/^\d+$/.test(String(value)) || Number(value) < 1 || Number(value) > 2147483647) {
    throw failure(400, `${label} inválido.`);
  }
  return Number(value);
}

function sendError(res, error) {
  const errors = {
    '23505': [409, error.constraint === 'produtos_sku_key' ? 'SKU já cadastrado.' : 'Registro já cadastrado.'],
    '23503': [409, 'A operação conflita com um registro relacionado.'],
    '23514': [400, 'Os dados violam uma regra do cadastro.'],
    '23502': [400, 'Preencha os campos obrigatórios.'],
    '22001': [400, 'Um dos campos excede o tamanho permitido.'],
    '22003': [400, 'Valor numérico fora do limite.'],
    '22P02': [400, 'Formato de dado inválido.'],
    '57014': [503, 'Banco de dados ocupado. Tente novamente.'],
    'ECONNREFUSED': [503, 'Banco de dados indisponível.'],
  };
  const [status, message] = errors[error.code] || (error.statusCode && error.statusCode < 500
    ? [error.statusCode, error.message] : [500, 'Erro interno do servidor.']);
  if (status === 500) console.error(JSON.stringify({ event: 'request_error', code: error.code, name: error.name }));
  return res.status(status).json({ error: message });
}

module.exports = { failure, parseId, sendError };
